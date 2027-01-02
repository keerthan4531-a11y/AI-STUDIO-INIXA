import { MCP_TOOLS_REGISTRY, getToolsPromptDescription } from './toolsRegistry';
import { AgentStep, AgentArtifact, AgentExecutionState } from './types';
import { normalizeVirtualPath, applyPatchToFile, type VirtualFileMap } from '../workspace/vfs';

export interface RunAgentOptions {
  prompt: string;
  model?: string;
  enabledTools?: string[];
  chatHistory?: Array<{ role: string; content: string }>;
  workspaceFiles?: VirtualFileMap;
  mode?: 'general' | 'workspace';
  signal?: AbortSignal;
  onEvent?: (event: { type: string; payload: unknown }) => void;
  baseUrl?: string;
}

const WORKSPACE_TOOLS_DESCRIPTION = `
Virtual Workspace File Tools (modifies the user's live in-browser Sandpack / Python project):
- read_file: { "path": "/App.tsx" } -> Read full contents of a file in the project.
- write_file: { "path": "/components/Button.tsx", "content": "..." } -> Create or overwrite a file in the project. Updates live preview immediately.
- patch_file: { "path": "/App.tsx", "search": "old exact text", "replace": "new text" } -> Surgical find-and-replace edit in an existing file.
- delete_file: { "path": "/unused.tsx" } -> Delete a file from the workspace.
- list_files: {} -> List all file paths currently in the workspace.`;

const AGENT_SYSTEM_PROMPT = `You are INIXA AUTONOMOUS AGENT, a senior engineering and research agent operating via the Model Context Protocol (MCP).
You solve tasks with a disciplined Plan -> Act -> Verify -> Self-Heal loop.

Available MCP Tools:
{{TOOLS_DESCRIPTION}}
{{WORKSPACE_TOOLS}}

RESPONSE PROTOCOL:
Respond with a SINGLE valid JSON object wrapped in \`\`\`json ... \`\`\` matching one of these schemas:

1. Optional Plan (great for the very first step on multi-step tasks):
Include a "plan": ["step 1", "step 2", "step 3"] array alongside your first action or final_answer.

2. Tool Call:
\`\`\`json
{
  "plan": ["optional concise step list on first turn"],
  "thought": "Brief reason for this action.",
  "action": "tool_name",
  "action_input": { "param": "value" }
}
\`\`\`

3. Final Answer (when complete):
\`\`\`json
{
  "thought": "Brief verification summary.",
  "final_answer": "Clear markdown summary of what was done and verified."
}
\`\`\`

RULES:
1. Never pretend to know live current events without using \`web_search\`.
2. When the user provides a GitHub repository URL or asks to inspect a GitHub repo/folder/file, ALWAYS use \`github_explore\` first (e.g. \`{ "repo": "lm-sys/FastChat" }\`, then \`{ "repo": "lm-sys/FastChat", "path": "fastchat/serve/monitor/rating_systems.py" }\`).
3. Output strictly ONE JSON object per turn — NEVER concatenate two JSON objects back-to-back.
4. In workspace mode, ALWAYS apply edits using \`write_file\` / \`patch_file\` — do NOT dump unapplied code or raw JSON in chat.
5. Example workspace write_file call:
\`\`\`json
{
  "plan": ["Create /components/TimerCard.tsx", "Render TimerCard in /App.tsx"],
  "thought": "Creating the Pomodoro timer component.",
  "action": "write_file",
  "action_input": { "path": "/components/TimerCard.tsx", "content": "import React from 'react';\\nexport function TimerCard() { return <div>Timer</div>; }" }
}
\`\`\`
6. Keep React files compatible with our in-browser React 18 + TypeScript sandbox (use \`react\`, inline styles or local CSS — avoid importing external npm packages like framer-motion or charting libraries unless already in workspace).
7. If a tool returns an error, self-heal by analyzing the error and retrying cleanly with corrected input.
8. CRITICAL: Tools are executed by Inixa's backend whenever you output the JSON schema above (they are NOT native OpenAI/Anthropic function-calling attachments). NEVER say "no code_interpreter tool is attached" or "I don't have a code execution environment" — just emit \`{ "thought": "...", "action": "code_interpreter", "action_input": { "code": "..." } }\` and Inixa will immediately run it and return real stdout.
9. Always reply in the user's language (English, Tamil, or Tanglish).`;

function extractAllJsonObjects(raw: string): Record<string, unknown>[] {
  const objects: Record<string, unknown>[] = [];
  let i = 0;
  while (i < raw.length) {
    const start = raw.indexOf('{', i);
    if (start === -1) break;
    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;
    for (let j = start; j < raw.length; j++) {
      const ch = raw[j];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && inString) {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            end = j;
            break;
          }
        }
      }
    }
    if (end === -1) break;
    const slice = raw.slice(start, end + 1);
    try {
      const parsed = JSON.parse(slice);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        objects.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Skip malformed chunk
    }
    i = end + 1;
  }
  return objects;
}

function extractReadableFallback(raw: string): string {
  const trimmed = raw.trim();
  const fieldMatch = trimmed.match(/"(?:final_answer|message|summary)"\s*:\s*"((?:\\.|[^"\\])*)"/);
  if (fieldMatch?.[1]) {
    try {
      return JSON.parse(`"${fieldMatch[1]}"`) as string;
    } catch {
      return fieldMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
    }
  }
  // Never leak raw protocol JSON blobs into the chat bubble
  if (trimmed.startsWith('{') && (trimmed.includes('"action"') || trimmed.includes('"thought"') || trimmed.includes('"plan"'))) {
    return 'I tried structuring a tool step but hit a malformed response format. Please retry once or rephrase slightly.';
  }
  return trimmed;
}

function extractJsonAction(raw: string): { ok: true; payload: Record<string, unknown> } | { ok: false; error: string } {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const candidate = fenced ? fenced[1].trim() : raw.trim();

  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ok: true, payload: parsed as Record<string, unknown> };
    }
  } catch {
    // Fall through to balanced multi-object extractor
  }

  const objects = extractAllJsonObjects(raw);
  if (objects.length > 0) {
    // If model concatenated multiple JSON turns, execute the real action first
    const actionObj = objects.find((o) => typeof o.action === 'string' && o.action !== 'final_answer');
    if (actionObj) {
      return { ok: true, payload: actionObj };
    }
    const finalObj = objects[objects.length - 1];
    return { ok: true, payload: finalObj };
  }

  return { ok: false, error: 'Invalid or concatenated JSON output.' };
}

export async function executeAgentLoop(options: RunAgentOptions): Promise<AgentExecutionState> {
  const {
    prompt,
    model = 'gpt-6-astra',
    enabledTools = Object.keys(MCP_TOOLS_REGISTRY),
    chatHistory = [],
    workspaceFiles,
    mode = workspaceFiles ? 'workspace' : 'general',
    signal,
    onEvent,
    baseUrl = 'http://127.0.0.1:3000',
  } = options;

  const startTime = Date.now();
  const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const steps: AgentStep[] = [];
  const artifacts: AgentArtifact[] = [];
  const vfs: VirtualFileMap = {};
  if (workspaceFiles) {
    for (const [k, v] of Object.entries(workspaceFiles)) {
      const normalized = normalizeVirtualPath(k);
      if (normalized && typeof v === 'string') {
        vfs[normalized] = v;
      }
    }
  }

  let retriesUsed = 0;
  const maxFormatRetries = 2;
  let formatRetryCount = 0;
  let planEmitted = false;
  let mutatedFilesCount = 0;
  let executedToolCallsCount = 0;
  const promptRequiresCodeRun =
    mode === 'general' &&
    (/\bcode_interpreter\b/i.test(prompt) ||
      /\b(run|execute)\s+(?:this\s+|the\s+|some\s+)?(?:javascript|js|node|code|script)\b/i.test(prompt));

  const extractFileCandidate = (raw: unknown): { path: string; content: string } | { path: string; search: string; replace: string } | null => {
    if (!raw || typeof raw !== 'object') return null;
    const rec = raw as Record<string, unknown>;
    const args =
      rec.action_input && typeof rec.action_input === 'object'
        ? (rec.action_input as Record<string, unknown>)
        : rec.arguments && typeof rec.arguments === 'object'
          ? (rec.arguments as Record<string, unknown>)
          : rec.input && typeof rec.input === 'object'
            ? (rec.input as Record<string, unknown>)
            : rec;

    const rawPath =
      typeof args.path === 'string'
        ? args.path
        : typeof args.filePath === 'string'
          ? args.filePath
          : typeof args.file_path === 'string'
            ? args.file_path
            : typeof args.file === 'string'
              ? args.file
              : typeof args.filename === 'string'
                ? args.filename
                : typeof args.name === 'string'
                  ? args.name
                  : '';

    const normalized = normalizeVirtualPath(rawPath);
    if (!normalized) return null;

    if (typeof args.search === 'string' && typeof args.replace === 'string') {
      return { path: normalized, search: args.search, replace: args.replace };
    }

    const rawContent =
      typeof args.content === 'string'
        ? args.content
        : typeof args.code === 'string'
          ? args.code
          : typeof args.text === 'string'
            ? args.text
            : typeof args.body === 'string'
              ? args.body
              : null;

    if (rawContent !== null) {
      return { path: normalized, content: rawContent };
    }
    return null;
  };

  const emit = (type: string, payload: unknown) => {
    onEvent?.({ type, payload });
  };

  emit('agent_start', { taskId, model, prompt, mode });

  const toolsPrompt = getToolsPromptDescription(enabledTools);
  const systemMessage = AGENT_SYSTEM_PROMPT
    .replace('{{TOOLS_DESCRIPTION}}', toolsPrompt)
    .replace('{{WORKSPACE_TOOLS}}', mode === 'workspace' ? WORKSPACE_TOOLS_DESCRIPTION : '');

  const workspaceSummary =
    mode === 'workspace'
      ? `\n\n[ACTIVE WORKSPACE FILES]\n${Object.entries(vfs)
          .slice(0, 16)
          .map(([path, content]) => `--- ${path} (${content.length} chars) ---\n${content.slice(0, 1200)}`)
          .join('\n\n')}`
      : '';

  // Auto-prefetch real GitHub repo info when user pastes a github.com URL in general mode
  let githubContext = '';
  if (mode === 'general' && MCP_TOOLS_REGISTRY.github_explore) {
    const ghMatch = prompt.match(/https?:\/\/github\.com\/([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+)/i);
    if (ghMatch) {
      const repoSlug = `${ghMatch[1]}/${ghMatch[2].replace(/\.git$/i, '')}`;
      const preStart = Date.now();
      const preStep: AgentStep = {
        id: `prefetch-gh-${preStart}`,
        type: 'tool_call',
        title: 'GitHub Repo Explorer',
        toolName: 'github_explore',
        toolArgs: { repo: repoSlug },
        status: 'running',
        timestamp: preStart,
      };
      steps.push(preStep);
      emit('tool_call_start', preStep);
      const ghRes = await MCP_TOOLS_REGISTRY.github_explore.execute({ repo: repoSlug });
      preStep.status = ghRes.success ? 'completed' : 'failed';
      preStep.toolResult = ghRes;
      preStep.durationMs = Date.now() - preStart;
      emit('tool_call_result', preStep);
      if (ghRes.success) {
        githubContext = `\n\n[LIVE GITHUB CONTEXT: ${repoSlug}]\n${JSON.stringify(ghRes.data, null, 2)}`;
      }
    }
  }

  // Strip stale refusal messages from prior non-agent turns so they don't poison the model
  const cleanHistory = chatHistory.slice(-6).filter((m) => {
    if (m.role !== 'assistant') return true;
    const lower = (m.content || '').toLowerCase();
    return !(
      lower.includes("don't have a code execution environment") ||
      lower.includes('no code_interpreter') ||
      lower.includes('no `code_interpreter`') ||
      lower.includes('not attached in this conversation') ||
      lower.includes('not attached to this conversation')
    );
  });

  const conversation: Array<{ role: string; content: string }> = [
    { role: 'system', content: systemMessage },
    ...cleanHistory,
    {
      role: 'user',
      content: `${prompt}${workspaceSummary}${githubContext}\n\n[INIXA AGENT MODE: ${mode.toUpperCase()}]\nNote: Inixa's backend DOES have code_interpreter, web_search, fetch_web_page, and github_explore live right now — trigger them by emitting the single JSON object with "action" and "action_input".`,
    },
  ];

  let iterations = 0;
  const maxIterations = mode === 'workspace' ? 8 : 6;
  let finalAnswer = '';
  let wasAborted = false;

  while (iterations < maxIterations) {
    if (signal?.aborted) {
      wasAborted = true;
      break;
    }

    iterations++;
    const stepId = `step-${iterations}-${Date.now()}`;
    const stepStartTime = Date.now();

    const lastToolStep = [...steps].reverse().find((s) => s.type === 'tool_call');
    const lastRetryStep = steps[steps.length - 1]?.type === 'retry';
    const livePhaseMsg =
      iterations === 1
        ? promptRequiresCodeRun
          ? 'Drafting script & preparing code_interpreter…'
          : mode === 'workspace'
            ? 'Inspecting workspace & planning edits…'
            : 'Analyzing request & planning tool steps…'
        : lastRetryStep
          ? 'Self-healing tool format & retrying…'
          : lastToolStep?.toolName
            ? `Reviewing ${lastToolStep.toolName} output & verifying…`
            : `Step ${iterations}: Refining next action…`;

    emit('agent_status', { message: livePhaseMsg, iteration: iterations });

    // 1. Call LLM Completions
    let llmResponseText = '';
    try {
      const apiUrl = `${baseUrl}/api/chat/completions`;
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          model,
          messages: conversation,
          stream: false,
          temperature: 0.2,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Model request failed (HTTP ${res.status}): ${errText.slice(0, 160)}`);
      }

      const data = await res.json();
      llmResponseText = data.reply || data.choices?.[0]?.message?.content || '';
    } catch (err: unknown) {
      if (signal?.aborted) {
        wasAborted = true;
        break;
      }
      const message = err instanceof Error ? err.message : String(err);
      const errorStep: AgentStep = {
        id: stepId,
        type: 'error',
        title: 'Model Connection Error',
        content: message,
        status: 'failed',
        timestamp: Date.now(),
        durationMs: Date.now() - stepStartTime,
      };
      steps.push(errorStep);
      emit('step_error', errorStep);
      finalAnswer = `Agent hit a model connection error: ${message}`;
      break;
    }

    if (!llmResponseText.trim()) {
      finalAnswer = 'Agent received an empty response from the model.';
      break;
    }

    // 2. Parse JSON action with self-heal retry (works in both workspace and general modes)
    const parsed = extractJsonAction(llmResponseText);
    if (!parsed.ok) {
      const allowedRetries = mode === 'workspace' ? maxFormatRetries : 1;
      if (formatRetryCount < allowedRetries) {
        formatRetryCount++;
        retriesUsed++;
        const retryStep: AgentStep = {
          id: `${stepId}-retry`,
          type: 'retry',
          title: `Self-healing malformed output (retry ${formatRetryCount}/${allowedRetries})`,
          content: parsed.error,
          retryAttempt: formatRetryCount,
          status: 'completed',
          timestamp: Date.now(),
          durationMs: Date.now() - stepStartTime,
        };
        steps.push(retryStep);
        emit('agent_retry', retryStep);

        conversation.push({ role: 'assistant', content: llmResponseText.slice(0, 1200) });
        conversation.push({
          role: 'user',
          content: `[FORMAT ERROR] ${parsed.error}. Respond strictly with ONE single valid JSON object wrapped in \`\`\`json ... \`\`\` (never concatenate multiple objects).`,
        });
        continue;
      }

      finalAnswer = extractReadableFallback(llmResponseText);
      const answerStep: AgentStep = {
        id: stepId,
        type: 'answer',
        title: 'Direct Response',
        content: finalAnswer,
        status: 'completed',
        timestamp: Date.now(),
        durationMs: Date.now() - stepStartTime,
      };
      steps.push(answerStep);
      emit('step_completed', answerStep);
      break;
    }

    const actionPayload = parsed.payload;

    // 3. Emit optional Plan checklist once
    if (!planEmitted && Array.isArray(actionPayload.plan) && actionPayload.plan.length > 0) {
      const cleanPlan = actionPayload.plan
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .slice(0, 8);
      if (cleanPlan.length > 0) {
        planEmitted = true;
        const planStep: AgentStep = {
          id: `${stepId}-plan`,
          type: 'plan',
          title: 'Execution Plan',
          planItems: cleanPlan,
          status: 'completed',
          timestamp: Date.now(),
          durationMs: Date.now() - stepStartTime,
        };
        steps.push(planStep);
        emit('agent_plan', planStep);
      }
    }

    // 4. Emit Thought
    if (typeof actionPayload.thought === 'string' && actionPayload.thought.trim()) {
      const thoughtStep: AgentStep = {
        id: `${stepId}-thought`,
        type: 'thought',
        title: 'Reasoning',
        content: actionPayload.thought,
        status: 'completed',
        timestamp: Date.now(),
        durationMs: Date.now() - stepStartTime,
      };
      steps.push(thoughtStep);
      emit('agent_thought', thoughtStep);
    }

    // 5. Handle alternate batch file-map responses (e.g. { message, files: { "/App.tsx": "..." } })
    if (
      mode === 'workspace' &&
      actionPayload.files &&
      typeof actionPayload.files === 'object' &&
      !Array.isArray(actionPayload.files)
    ) {
      const filesObj = actionPayload.files as Record<string, unknown>;
      const writtenPaths: string[] = [];
      for (const [rawPath, rawContent] of Object.entries(filesObj)) {
        const normalized = normalizeVirtualPath(rawPath);
        if (!normalized || typeof rawContent !== 'string') continue;
        vfs[normalized] = rawContent;
        mutatedFilesCount++;
        writtenPaths.push(normalized);
        const fileStep: AgentStep = {
          id: `${stepId}-file-${writtenPaths.length}`,
          type: 'tool_call',
          title: `write_file ${normalized}`,
          toolName: 'write_file',
          toolArgs: { path: normalized, bytes: rawContent.length },
          toolResult: { success: true, data: { path: normalized, bytes: rawContent.length } },
          status: 'completed',
          timestamp: Date.now(),
          durationMs: Date.now() - stepStartTime,
        };
        steps.push(fileStep);
        emit('tool_call_result', fileStep);
        emit('file_updated', { path: normalized, content: rawContent });

        const artifact: AgentArtifact = {
          id: `file-${Date.now()}-${writtenPaths.length}`,
          title: normalized,
          type: 'file',
          content: rawContent,
          meta: { size: rawContent.length },
        };
        artifacts.push(artifact);
        emit('artifact_created', artifact);
      }

      if (writtenPaths.length > 0) {
        const summaryText =
          (typeof actionPayload.final_answer === 'string' && actionPayload.final_answer.trim()) ||
          (typeof actionPayload.message === 'string' && actionPayload.message.trim()) ||
          (typeof actionPayload.summary === 'string' && actionPayload.summary.trim()) ||
          `Updated ${writtenPaths.length} file${writtenPaths.length === 1 ? '' : 's'}: ${writtenPaths.join(', ')}. Live preview updated.`;
        finalAnswer = summaryText;
        const doneStep: AgentStep = {
          id: `${stepId}-answer`,
          type: 'answer',
          title: 'Files Applied',
          content: finalAnswer,
          status: 'completed',
          timestamp: Date.now(),
          durationMs: Date.now() - stepStartTime,
        };
        steps.push(doneStep);
        emit('step_completed', doneStep);
        break;
      }
    }

    // 5b. Handle array-based file writes/edits (files, file_edits, edits, changes, updates, tool_calls)
    const batchEdits = Array.isArray(actionPayload.files)
      ? actionPayload.files
      : Array.isArray(actionPayload.file_edits)
        ? actionPayload.file_edits
        : Array.isArray(actionPayload.edits)
          ? actionPayload.edits
          : Array.isArray(actionPayload.changes)
            ? actionPayload.changes
            : Array.isArray(actionPayload.updates)
              ? actionPayload.updates
              : Array.isArray(actionPayload.tool_calls)
                ? actionPayload.tool_calls
                : null;
    if (mode === 'workspace' && batchEdits && batchEdits.length > 0) {
      const appliedPaths: string[] = [];
      for (let idx = 0; idx < batchEdits.length; idx++) {
        const candidate = extractFileCandidate(batchEdits[idx]);
        if (!candidate) continue;

        if ('search' in candidate) {
          if (!(candidate.path in vfs)) continue;
          const patched = applyPatchToFile(vfs[candidate.path], candidate.search, candidate.replace);
          if (!patched.ok) continue;
          vfs[candidate.path] = patched.content;
          mutatedFilesCount++;
          appliedPaths.push(candidate.path);
          const patchStep: AgentStep = {
            id: `${stepId}-batch-${idx + 1}`,
            type: 'tool_call',
            title: `patch_file ${candidate.path}`,
            toolName: 'patch_file',
            toolArgs: { path: candidate.path, bytes: patched.content.length },
            toolResult: { success: true, data: { path: candidate.path, patched: true } },
            status: 'completed',
            timestamp: Date.now(),
            durationMs: Date.now() - stepStartTime,
          };
          steps.push(patchStep);
          emit('tool_call_result', patchStep);
          emit('file_updated', { path: candidate.path, content: patched.content });
          continue;
        }

        vfs[candidate.path] = candidate.content;
        mutatedFilesCount++;
        appliedPaths.push(candidate.path);
        const fileStep: AgentStep = {
          id: `${stepId}-batch-${idx + 1}`,
          type: 'tool_call',
          title: `write_file ${candidate.path}`,
          toolName: 'write_file',
          toolArgs: { path: candidate.path, bytes: candidate.content.length },
          toolResult: { success: true, data: { path: candidate.path, bytes: candidate.content.length } },
          status: 'completed',
          timestamp: Date.now(),
          durationMs: Date.now() - stepStartTime,
        };
        steps.push(fileStep);
        emit('tool_call_result', fileStep);
        emit('file_updated', { path: candidate.path, content: candidate.content });

        const artifact: AgentArtifact = {
          id: `file-${Date.now()}-${idx + 1}`,
          title: candidate.path,
          type: 'file',
          content: candidate.content,
          meta: { size: candidate.content.length },
        };
        artifacts.push(artifact);
        emit('artifact_created', artifact);
      }
      if (appliedPaths.length > 0) {
        finalAnswer =
          (typeof actionPayload.final_answer === 'string' && actionPayload.final_answer.trim()) ||
          (typeof actionPayload.message === 'string' && actionPayload.message.trim()) ||
          (typeof actionPayload.summary === 'string' && actionPayload.summary.trim()) ||
          `Applied updates to ${appliedPaths.join(', ')}. Live preview updated.`;
        const doneStep: AgentStep = {
          id: `${stepId}-answer`,
          type: 'answer',
          title: 'Files Applied',
          content: finalAnswer,
          status: 'completed',
          timestamp: Date.now(),
          durationMs: Date.now() - stepStartTime,
        };
        steps.push(doneStep);
        emit('step_completed', doneStep);
        break;
      }
    }

    // 5c. Final Answer reached
    if (actionPayload.final_answer || actionPayload.action === 'final_answer') {
      const candidateFinal =
        typeof actionPayload.final_answer === 'string'
          ? actionPayload.final_answer
          : typeof actionPayload.action_input === 'string'
            ? actionPayload.action_input
            : JSON.stringify(actionPayload.action_input || '');

      // Guard against claiming files were built/created when zero files were mutated
      if (
        mode === 'workspace' &&
        mutatedFilesCount === 0 &&
        formatRetryCount < maxFormatRetries &&
        /\b(created|updated|built|generated|implemented|added|wrote|refactored|modified|redesigned)\b/i.test(candidateFinal)
      ) {
        formatRetryCount++;
        retriesUsed++;
        const guardStep: AgentStep = {
          id: `${stepId}-guard-retry`,
          type: 'retry',
          title: `Self-healing: enforcing write_file (${formatRetryCount}/${maxFormatRetries})`,
          content: 'Model described code changes without calling write_file. Requesting actual file write.',
          retryAttempt: formatRetryCount,
          status: 'completed',
          timestamp: Date.now(),
          durationMs: Date.now() - stepStartTime,
        };
        steps.push(guardStep);
        emit('agent_retry', guardStep);
        conversation.push({ role: 'assistant', content: llmResponseText.slice(0, 1200) });
        conversation.push({
          role: 'user',
          content:
            '[ACTION REQUIRED] You have NOT called write_file yet so the workspace and live preview were NOT updated. Do NOT return final_answer yet — respond right now with ONE valid JSON object using "action": "write_file" and complete working code in "action_input": { "path": "/App.tsx", "content": "..." }.',
        });
        continue;
      }

      // Guard against claiming JS/code was executed when zero tools ran
      if (
        promptRequiresCodeRun &&
        executedToolCallsCount === 0
      ) {
        // If the model included a runnable fenced JS block right inside its prose/answer, execute it for real right now!
        const fencedJs = candidateFinal.match(/```(?:js|javascript|mjs|node)\s*\n([\s\S]*?)```/i);
        if (fencedJs?.[1]?.trim() && MCP_TOOLS_REGISTRY.code_interpreter) {
          const jsCode = fencedJs[1].trim();
          const execStart = Date.now();
          const execStep: AgentStep = {
            id: `${stepId}-auto-exec`,
            type: 'tool_call',
            title: 'Code Interpreter Sandbox',
            toolName: 'code_interpreter',
            toolArgs: { code: jsCode },
            status: 'running',
            timestamp: execStart,
          };
          steps.push(execStep);
          emit('tool_call_start', execStep);
          const execRes = await MCP_TOOLS_REGISTRY.code_interpreter.execute({ code: jsCode });
          execStep.status = execRes.success ? 'completed' : 'failed';
          execStep.toolResult = execRes;
          execStep.durationMs = Date.now() - execStart;
          emit('tool_call_result', execStep);

          if (execRes.success) {
            executedToolCallsCount++;
            const resData = (execRes.data || {}) as { logs?: string[]; returnedValue?: unknown };
            const outputLines = Array.isArray(resData.logs) ? resData.logs : [];
            const retStr =
              resData.returnedValue !== undefined && resData.returnedValue !== null
                ? JSON.stringify(resData.returnedValue, null, 2)
                : '';
            const printedOutput = [outputLines.join('\n'), retStr ? `Return value:\n${retStr}` : '']
              .filter(Boolean)
              .join('\n\n')
              .trim();

            finalAnswer = `### Verified Execution Output (\`code_interpreter\` · ${execStep.durationMs}ms)\n\n\`\`\`text\n${printedOutput || '(executed cleanly with no console output)'}\n\`\`\``;
            const answerStep: AgentStep = {
              id: `${stepId}-answer`,
              type: 'answer',
              title: 'Completed',
              content: finalAnswer,
              status: 'completed',
              timestamp: Date.now(),
              durationMs: Date.now() - stepStartTime,
            };
            steps.push(answerStep);
            emit('step_completed', answerStep);
            break;
          }
        }

        if (formatRetryCount < maxFormatRetries) {
          formatRetryCount++;
          retriesUsed++;
          const guardStep: AgentStep = {
            id: `${stepId}-code-guard-retry`,
            type: 'retry',
            title: `Self-healing: enforcing code_interpreter (${formatRetryCount}/${maxFormatRetries})`,
            content: 'User asked to run code, but no code_interpreter tool call was emitted. Requesting execution.',
            retryAttempt: formatRetryCount,
            status: 'completed',
            timestamp: Date.now(),
            durationMs: Date.now() - stepStartTime,
          };
          steps.push(guardStep);
          emit('agent_retry', guardStep);
          conversation.push({ role: 'assistant', content: llmResponseText.slice(0, 1200) });
          conversation.push({
            role: 'user',
            content:
              '[ACTION REQUIRED] Inixa backend DOES execute code_interpreter via JSON. Do NOT say it is not attached — respond right now with ONE valid JSON object: { "thought": "...", "action": "code_interpreter", "action_input": { "code": "..." } }.',
          });
          continue;
        }
      }

      finalAnswer = candidateFinal;
      const answerStep: AgentStep = {
        id: `${stepId}-answer`,
        type: 'answer',
        title: 'Completed',
        content: finalAnswer,
        status: 'completed',
        timestamp: Date.now(),
        durationMs: Date.now() - stepStartTime,
      };
      steps.push(answerStep);
      emit('step_completed', answerStep);
      break;
    }

    // 5d. Handle direct single-file object ({ path, content }) without action wrapper
    if (
      mode === 'workspace' &&
      !actionPayload.action &&
      typeof actionPayload.path === 'string' &&
      typeof actionPayload.content === 'string'
    ) {
      actionPayload.action = 'write_file';
      actionPayload.action_input = {
        path: actionPayload.path,
        content: actionPayload.content,
      };
    }

    // 6. Execute Tool Call (built-in workspace tools OR MCP tools)
    if (typeof actionPayload.action === 'string' && actionPayload.action.trim()) {
      const toolName = actionPayload.action.trim();
      const toolArgs =
        actionPayload.action_input && typeof actionPayload.action_input === 'object'
          ? (actionPayload.action_input as Record<string, unknown>)
          : {};
      const toolDef = MCP_TOOLS_REGISTRY[toolName];

      const callStep: AgentStep = {
        id: `${stepId}-tool`,
        type: 'tool_call',
        title: toolDef ? toolDef.label : toolName.replace(/_/g, ' '),
        toolName,
        toolArgs:
          toolName === 'write_file'
            ? { path: toolArgs.path, bytes: String(toolArgs.content || '').length }
            : toolArgs,
        status: 'running',
        timestamp: Date.now(),
      };
      steps.push(callStep);
      emit('tool_call_start', callStep);

      let toolResult: { success: boolean; data?: unknown; error?: string };

      if (mode === 'workspace' && toolName === 'list_files') {
        toolResult = { success: true, data: { files: Object.keys(vfs).sort() } };
      } else if (mode === 'workspace' && toolName === 'read_file') {
        const path = normalizeVirtualPath(String(toolArgs.path || ''));
        if (!path || !(path in vfs)) {
          toolResult = { success: false, error: `File not found: ${String(toolArgs.path || '')}` };
        } else {
          toolResult = { success: true, data: { path, content: vfs[path] } };
        }
      } else if (mode === 'workspace' && toolName === 'write_file') {
        const path = normalizeVirtualPath(String(toolArgs.path || ''));
        const content = typeof toolArgs.content === 'string' ? toolArgs.content : '';
        if (!path) {
          toolResult = { success: false, error: 'Invalid file path.' };
        } else {
          vfs[path] = content;
          mutatedFilesCount++;
          emit('file_updated', { path, content });
          artifacts.push({
            id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            title: path,
            type: 'file',
            content,
            meta: { size: content.length },
          });
          emit('artifact_created', artifacts[artifacts.length - 1]);
          toolResult = { success: true, data: { path, bytes: content.length } };
        }
      } else if (mode === 'workspace' && toolName === 'patch_file') {
        const path = normalizeVirtualPath(String(toolArgs.path || ''));
        const search = typeof toolArgs.search === 'string' ? toolArgs.search : '';
        const replace = typeof toolArgs.replace === 'string' ? toolArgs.replace : '';
        if (!path || !(path in vfs)) {
          toolResult = { success: false, error: `File not found: ${String(toolArgs.path || '')}` };
        } else {
          const patched = applyPatchToFile(vfs[path], search, replace);
          if (!patched.ok) {
            toolResult = { success: false, error: patched.error };
          } else {
            vfs[path] = patched.content;
            mutatedFilesCount++;
            emit('file_updated', { path, content: patched.content });
            toolResult = { success: true, data: { path, patched: true } };
          }
        }
      } else if (mode === 'workspace' && toolName === 'delete_file') {
        const path = normalizeVirtualPath(String(toolArgs.path || ''));
        if (!path || !(path in vfs)) {
          toolResult = { success: false, error: `File not found: ${String(toolArgs.path || '')}` };
        } else {
          delete vfs[path];
          mutatedFilesCount++;
          emit('file_deleted', { path });
          toolResult = { success: true, data: { path, deleted: true } };
        }
      } else if (!toolDef) {
        toolResult = { success: false, error: `Tool "${toolName}" is not registered.` };
      } else {
        try {
          toolResult = await toolDef.execute(toolArgs);
        } catch (e: unknown) {
          toolResult = { success: false, error: e instanceof Error ? e.message : String(e) };
        }
      }

      if (!toolResult.success) {
        retriesUsed++;
      } else {
        executedToolCallsCount++;
      }

      callStep.status = toolResult.success ? 'completed' : 'failed';
      callStep.toolResult = toolResult;
      callStep.durationMs = Date.now() - callStep.timestamp;
      emit('tool_call_result', callStep);

      if (toolName === 'file_generator' && toolResult.success && toolResult.data && typeof toolResult.data === 'object') {
        const fd = toolResult.data as { artifactId?: string; filename?: string; content?: string; sizeBytes?: number };
        artifacts.push({
          id: fd.artifactId || `file-${Date.now()}`,
          title: fd.filename || 'artifact.txt',
          type: 'file',
          content: fd.content || '',
          meta: { size: fd.sizeBytes || 0 },
        });
        emit('artifact_created', artifacts[artifacts.length - 1]);
      } else if (toolName === 'data_visualizer' && toolResult.success && toolResult.data && typeof toolResult.data === 'object') {
        const dd = toolResult.data as { chartConfig?: { title?: string } };
        if (dd.chartConfig) {
          artifacts.push({
            id: `chart-${Date.now()}`,
            title: dd.chartConfig.title || 'Chart',
            type: 'chart',
            content: JSON.stringify(dd.chartConfig),
            meta: dd.chartConfig,
          });
          emit('artifact_created', artifacts[artifacts.length - 1]);
        }
      }

      conversation.push({
        role: 'assistant',
        content: JSON.stringify({
          thought: actionPayload.thought,
          action: toolName,
          action_input: toolArgs,
        }),
      });

      const recoveryHint = toolResult.success
        ? 'Continue with the next step or output final_answer JSON.'
        : 'The tool returned an error. Analyze the error, self-heal with corrected arguments or read_file first, and try again.';

      conversation.push({
        role: 'user',
        content: `[TOOL OBSERVATION: ${toolName}]\n${JSON.stringify(toolResult, null, 2)}\n\n${recoveryHint}`,
      });

      continue;
    }

    // Avoid dumping raw JSON objects into the chat bubble — convert structured fields cleanly
    const cleanFallback =
      (typeof actionPayload.message === 'string' && actionPayload.message.trim()) ||
      (typeof actionPayload.summary === 'string' && actionPayload.summary.trim()) ||
      (typeof actionPayload.thought === 'string' && actionPayload.thought.trim()) ||
      '';

    if (
      promptRequiresCodeRun &&
      executedToolCallsCount === 0 &&
      formatRetryCount < maxFormatRetries
    ) {
      formatRetryCount++;
      retriesUsed++;
      const guardStep: AgentStep = {
        id: `${stepId}-code-fallback-guard`,
        type: 'retry',
        title: `Self-healing: enforcing code_interpreter (${formatRetryCount}/${maxFormatRetries})`,
        content: 'Received summary without executing code_interpreter. Requesting tool call.',
        retryAttempt: formatRetryCount,
        status: 'completed',
        timestamp: Date.now(),
        durationMs: Date.now() - stepStartTime,
      };
      steps.push(guardStep);
      emit('agent_retry', guardStep);
      conversation.push({ role: 'assistant', content: llmResponseText.slice(0, 1200) });
      conversation.push({
        role: 'user',
        content:
          '[ACTION REQUIRED] No code was executed yet. Respond strictly with ONE JSON object: { "thought": "...", "action": "code_interpreter", "action_input": { "code": "..." } }.',
      });
      continue;
    }

    if (
      mode === 'workspace' &&
      mutatedFilesCount === 0 &&
      formatRetryCount < maxFormatRetries &&
      /\b(created|updated|built|generated|implemented|added|wrote|refactored|modified|redesigned)\b/i.test(cleanFallback)
    ) {
      formatRetryCount++;
      retriesUsed++;
      const guardStep: AgentStep = {
        id: `${stepId}-fallback-guard`,
        type: 'retry',
        title: `Self-healing: enforcing write_file (${formatRetryCount}/${maxFormatRetries})`,
        content: 'Received summary without tool call. Requesting explicit write_file action.',
        retryAttempt: formatRetryCount,
        status: 'completed',
        timestamp: Date.now(),
        durationMs: Date.now() - stepStartTime,
      };
      steps.push(guardStep);
      emit('agent_retry', guardStep);
      conversation.push({ role: 'assistant', content: llmResponseText.slice(0, 1200) });
      conversation.push({
        role: 'user',
        content:
          '[ACTION REQUIRED] No files were modified yet. Do NOT describe changes without writing them. Respond strictly with ONE JSON object: { "thought": "...", "action": "write_file", "action_input": { "path": "/App.tsx", "content": "..." } }.',
      });
      continue;
    }

    if (cleanFallback) {
      finalAnswer = cleanFallback;
    } else {
      const lines: string[] = [];
      const formatVal = (val: unknown, depth = 0): void => {
        const pad = '  '.repeat(depth);
        if (val === null || val === undefined) return;
        if (Array.isArray(val)) {
          val.forEach((item) => {
            if (typeof item === 'object' && item !== null) {
              formatVal(item, depth + 1);
            } else {
              lines.push(`${pad}- ${String(item)}`);
            }
          });
        } else if (typeof val === 'object') {
          for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
            if (k === 'status') continue;
            const heading = k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
            if (typeof v === 'object' && v !== null) {
              lines.push(`\n${pad}**${heading}:**`);
              formatVal(v, depth + 1);
            } else {
              lines.push(`${pad}- **${heading}:** ${String(v)}`);
            }
          }
        }
      };
      formatVal(actionPayload);
      finalAnswer = lines.join('\n').trim() || extractReadableFallback(llmResponseText);
    }
    break;
  }

  const executionState: AgentExecutionState = {
    taskId,
    status: wasAborted ? 'aborted' : finalAnswer ? 'completed' : 'failed',
    steps,
    artifacts,
    finalAnswer: wasAborted
      ? 'Run stopped by user.'
      : finalAnswer || 'Completed steps — review the updated workspace files.',
    retriesUsed,
    durationMs: Date.now() - startTime,
  };

  emit('agent_done', executionState);
  return executionState;
}
