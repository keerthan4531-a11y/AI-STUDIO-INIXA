'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileCode2,
  FolderTree,
  Play,
  Square,
  Plus,
  Trash2,
  RotateCcw,
  Download,
  Terminal,
  Eye,
  Code2,
  ArrowUp,
  ChevronDown,
  CornerDownLeft,
  PanelLeft,
  CheckCircle2,
  AlertCircle,
  GitPullRequest,
  ExternalLink,
  X,
} from 'lucide-react';
import { cn } from '../../components/common/GlassCard';
import { AgentTimeline } from '../agents/AgentTimeline';
import type { AIModel } from '../../services/aiEngine';
import type { AgentStep, AgentArtifact } from '@/lib/mcp/types';
import {
  loadWorkspaceFiles,
  saveWorkspaceFiles,
  normalizeVirtualPath,
  STARTER_REACT_FILES,
  type VirtualFileMap,
} from '@/lib/workspace/vfs';
import { runPythonCode, type PythonRunResult } from '@/lib/workspace/pyodideRunner';
import { computeFileDiffs } from '@/lib/github/diff';
import DiffReviewCard, { type CreatedPullRequest } from '../github/DiffReviewCard';
import GitHubConnectPanel, {
  GitHubMark,
  type GitHubConnectedUser,
} from '../github/GitHubConnectPanel';
import { LocalLivePreview, type PreviewConsoleEntry } from './LocalLivePreview';
import { CausalTraceCard } from '../agents/CausalTraceCard';
import { ThinkingAuraBar } from '../agents/AgentMotionStates';
import {
  buildTraceFromSteps,
  recordAgentTrace,
  recommendSmartModel,
  type AgentRunTrace,
  type SmartRouteRecommendation,
} from '@/lib/arena/telemetry';

interface CodingWorkspaceProps {
  currentModel: AIModel;
  setShowModelSelector: (v: boolean) => void;
}

interface WorkspaceMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: AgentStep[];
  artifacts?: AgentArtifact[];
  retriesUsed?: number;
  durationMs?: number;
  trace?: AgentRunTrace;
}

type RightTab = 'preview' | 'code' | 'python' | 'console';

const QUICK_PROMPTS = [
  'Add a sleek Pomodoro timer component in /components/TimerCard.tsx and render it in /App.tsx',
  'Upgrade /App.tsx into a clean task board with add, toggle, and filter tabs',
  'Update /main.py to analyze a sample weekly sales dataset and print summary metrics',
];

export function CodingWorkspace({
  currentModel,
  setShowModelSelector,
}: CodingWorkspaceProps) {
  const [files, setFiles] = useState<VirtualFileMap>(() => loadWorkspaceFiles());
  const [activeFile, setActiveFile] = useState<string>('/App.tsx');
  const [rightTab, setRightTab] = useState<RightTab>('preview');
  const [mobilePane, setMobilePane] = useState<'agent' | 'sandbox'>('agent');
  const [showFileTree, setShowFileTree] = useState(true);
  const [newFileName, setNewFileName] = useState('');
  const [creatingFile, setCreatingFile] = useState(false);
  const [sandpackVersion, setSandpackVersion] = useState(0);

  // Agent state
  const [prompt, setPrompt] = useState('');
  const [redirectText, setRedirectText] = useState('');
  const [messages, setMessages] = useState<WorkspaceMessage[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [liveSteps, setLiveSteps] = useState<AgentStep[]>([]);
  const [liveArtifacts, setLiveArtifacts] = useState<AgentArtifact[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const msgSeqRef = useRef(0);

  // Python (Pyodide) state
  const [pyStatus, setPyStatus] = useState('');
  const [pyRunning, setPyRunning] = useState(false);
  const [pyResult, setPyResult] = useState<PythonRunResult | null>(null);

  // GitHub Phase 2 state
  const [ghUser, setGhUser] = useState<GitHubConnectedUser | null>(null);
  const [ghRepo, setGhRepo] = useState<{ owner: string; repo: string; branch: string } | null>(null);
  const [ghBaseline, setGhBaseline] = useState<VirtualFileMap | null>(null);
  const [showGhPanel, setShowGhPanel] = useState(false);
  const [showDiffModal, setShowDiffModal] = useState(false);
  const [diffSuffix, setDiffSuffix] = useState('v1');
  const [createdPr, setCreatedPr] = useState<CreatedPullRequest | null>(null);
  const diffSeqRef = useRef(0);

  // Persist VFS automatically
  useEffect(() => {
    saveWorkspaceFiles(files);
  }, [files]);

  // Hydrate GitHub session status silently on mount
  useEffect(() => {
    let active = true;
    fetch('/api/github/status', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { connected?: boolean; user?: GitHubConnectedUser | null } | null) => {
        if (active && data?.connected && data.user) {
          setGhUser(data.user);
        }
      })
      .catch(() => {
        // Ignore silent status check errors
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveSteps]);

  // Local Live Preview Console state
  const [consoleEntries, setConsoleEntries] = useState<PreviewConsoleEntry[]>([]);
  const [smartHint, setSmartHint] = useState<SmartRouteRecommendation | null>(null);
  const handleConsoleEntry = useCallback((entry: PreviewConsoleEntry) => {
    setConsoleEntries((prev) => [...prev.slice(-199), entry]);
  }, []);
  const handleClearConsole = useCallback(() => {
    setConsoleEntries([]);
  }, []);

  const sortedPaths = useMemo(() => Object.keys(files).sort(), [files]);
  const pendingDiffs = useMemo(
    () => (ghBaseline ? computeFileDiffs(ghBaseline, files) : []),
    [ghBaseline, files]
  );

  const handleUpdateFileContent = (path: string, content: string) => {
    setFiles((prev) => ({ ...prev, [path]: content }));
  };

  const handleCreateFile = () => {
    const normalized = normalizeVirtualPath(newFileName);
    if (!normalized) return;
    if (!(normalized in files)) {
      const initial = normalized.endsWith('.py')
        ? '# Python script\nprint("Hello from Inixa Python!")\n'
        : normalized.endsWith('.css')
          ? '/* Custom styles */\n'
          : '// New file\n';
      setFiles((prev) => ({ ...prev, [normalized]: initial }));
      setSandpackVersion((v) => v + 1);
    }
    setActiveFile(normalized);
    if (normalized.endsWith('.py')) setRightTab('python');
    else setRightTab('code');
    setNewFileName('');
    setCreatingFile(false);
  };

  const handleDeleteFile = (path: string) => {
    if (Object.keys(files).length <= 1) return;
    setFiles((prev) => {
      const next = { ...prev };
      delete next[path];
      return next;
    });
    if (activeFile === path) {
      const remaining = sortedPaths.filter((p) => p !== path);
      setActiveFile(remaining[0] || '/App.tsx');
    }
    setSandpackVersion((v) => v + 1);
  };

  const handleResetWorkspace = () => {
    setFiles({ ...STARTER_REACT_FILES });
    setActiveFile('/App.tsx');
    setSandpackVersion((v) => v + 1);
    setPyResult(null);
    setGhRepo(null);
    setGhBaseline(null);
    setCreatedPr(null);
  };

  const handleImportGitHubRepo = (payload: {
    owner: string;
    repo: string;
    branch: string;
    files: VirtualFileMap;
  }) => {
    const importedPaths = Object.keys(payload.files).sort();
    setFiles({ ...payload.files });
    setGhBaseline({ ...payload.files });
    setGhRepo({ owner: payload.owner, repo: payload.repo, branch: payload.branch });
    setCreatedPr(null);
    const preferred =
      importedPaths.find((p) => p === '/App.tsx' || p === '/src/App.tsx') ||
      importedPaths.find((p) => p.endsWith('.tsx') || p.endsWith('.ts') || p.endsWith('.py')) ||
      importedPaths[0] ||
      '/App.tsx';
    setActiveFile(preferred);
    setRightTab(preferred.endsWith('.py') ? 'python' : 'code');
    setSandpackVersion((v) => v + 1);
  };

  const handleOpenDiffReview = () => {
    diffSeqRef.current += 1;
    setDiffSuffix(`patch-${diffSeqRef.current}`);
    setShowDiffModal(true);
  };

  const handlePullRequestCreated = (pr: CreatedPullRequest) => {
    setCreatedPr(pr);
    setGhBaseline({ ...files });
  };

  const handleExportWorkspace = () => {
    const blob = new Blob([JSON.stringify(files, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inixa-workspace.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStopAgent = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setStatusText('');
  };

  const runAgent = async (textToRun: string) => {
    const trimmed = textToRun.trim();
    if (!trimmed) return;

    // Abort previous run if redirecting mid-task
    if (abortRef.current) {
      abortRef.current.abort();
    }

    const controller = new AbortController();
    abortRef.current = controller;

    msgSeqRef.current += 1;
    const userMsg: WorkspaceMessage = {
      id: `u-${msgSeqRef.current}`,
      role: 'user',
      content: trimmed,
    };

    const historyForApi = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setPrompt('');
    setRedirectText('');
    setIsRunning(true);
    setStatusText('Planning steps…');
    setLiveSteps([]);
    setLiveArtifacts([]);

    const stepAcc: AgentStep[] = [];
    const artifactAcc: AgentArtifact[] = [];
    let finalText = '';
    let retriesUsed = 0;
    let durationMs = 0;
    let didMutateWebFile = false;

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: trimmed,
          model: currentModel.modelStr || currentModel.id,
          mode: 'workspace',
          workspaceFiles: files,
          chatHistory: historyForApi,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Agent endpoint returned HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() || '';

        for (const block of blocks) {
          const lines = block.split('\n');
          let eventType = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventType = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (!dataLine) continue;

          try {
            const payload = JSON.parse(dataLine);

            if (eventType === 'agent_status' && payload?.message) {
              setStatusText(String(payload.message));
            } else if (
              eventType === 'agent_plan' ||
              eventType === 'agent_thought' ||
              eventType === 'agent_retry' ||
              eventType === 'tool_call_start' ||
              eventType === 'step_completed' ||
              eventType === 'step_error'
            ) {
              const step = payload as AgentStep;
              const existingIdx = stepAcc.findIndex((s) => s.id === step.id);
              if (existingIdx >= 0) stepAcc[existingIdx] = step;
              else stepAcc.push(step);
              setLiveSteps([...stepAcc]);
            } else if (eventType === 'tool_call_result') {
              const step = payload as AgentStep;
              const existingIdx = stepAcc.findIndex((s) => s.id === step.id);
              if (existingIdx >= 0) stepAcc[existingIdx] = step;
              else stepAcc.push(step);
              setLiveSteps([...stepAcc]);
            } else if (eventType === 'file_updated' && payload?.path) {
              const norm = normalizeVirtualPath(String(payload.path));
              if (norm && typeof payload.content === 'string') {
                setFiles((prev) => ({ ...prev, [norm]: payload.content }));
                setActiveFile(norm);
                if (norm.endsWith('.py')) {
                  setRightTab('python');
                } else {
                  didMutateWebFile = true;
                }
              }
            } else if (eventType === 'file_deleted' && payload?.path) {
              const norm = normalizeVirtualPath(String(payload.path));
              if (norm) {
                setFiles((prev) => {
                  const next = { ...prev };
                  delete next[norm];
                  return next;
                });
                didMutateWebFile = true;
              }
            } else if (eventType === 'artifact_created' && payload?.id) {
              artifactAcc.push(payload as AgentArtifact);
              setLiveArtifacts([...artifactAcc]);
            } else if (eventType === 'agent_done') {
              finalText = String(payload?.finalAnswer || '');
              retriesUsed = Number(payload?.retriesUsed || 0);
              durationMs = Number(payload?.durationMs || 0);
            } else if (eventType === 'agent_error') {
              finalText = `Agent error: ${String(payload?.error || 'Unknown error')}`;
            }
          } catch {
            // Skip malformed SSE payload
          }
        }
      }

      if (didMutateWebFile) {
        setSandpackVersion((v) => v + 1);
        setRightTab('preview');
      }

      msgSeqRef.current += 1;
      const traceId = `ws-${msgSeqRef.current}`;
      const runTrace = buildTraceFromSteps({
        id: traceId,
        modelId: currentModel.id,
        modelLabel: currentModel.label.split(' (')[0],
        mode: 'workspace',
        steps: stepAcc,
        retriesUsed,
        durationMs: durationMs || stepAcc.reduce((sum, s) => sum + (s.durationMs || 0), 0),
        timestamp: msgSeqRef.current,
      });
      recordAgentTrace(runTrace);
      const rec = recommendSmartModel(currentModel.id);
      if (rec?.shouldSwitch) setSmartHint(rec);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${msgSeqRef.current}`,
          role: 'assistant',
          content: finalText || 'Workspace updated — inspect the live preview on the right.',
          steps: [...stepAcc],
          artifacts: [...artifactAcc],
          retriesUsed,
          durationMs: runTrace.durationMs,
          trace: runTrace,
        },
      ]);
    } catch (err: unknown) {
      msgSeqRef.current += 1;
      const errId = `a-${msgSeqRef.current}`;
      if (controller.signal.aborted) {
        setMessages((prev) => [
          ...prev,
          {
            id: errId,
            role: 'assistant',
            content: 'Run stopped mid-task. Ready for your redirected prompt.',
            steps: [...stepAcc],
          },
        ]);
      } else {
        const message = err instanceof Error ? err.message : String(err);
        setMessages((prev) => [
          ...prev,
          {
            id: errId,
            role: 'assistant',
            content: `Agent failed: ${message}`,
            steps: [...stepAcc],
          },
        ]);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsRunning(false);
        setStatusText('');
        setLiveSteps([]);
        setLiveArtifacts([]);
      }
    }
  };

  const handleRunPython = async () => {
    const pyPath = activeFile.endsWith('.py')
      ? activeFile
      : sortedPaths.find((p) => p.endsWith('.py')) || '/main.py';
    const code = files[pyPath] || '';
    if (!code.trim()) return;
    setActiveFile(pyPath);
    setRightTab('python');
    setPyRunning(true);
    setPyResult(null);
    const result = await runPythonCode(code, (msg) => setPyStatus(msg));
    setPyResult(result);
    setPyStatus('');
    setPyRunning(false);
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#0B0C10] text-[#EAEAEA] overflow-hidden">
      {/* Top Studio Bar */}
      <div className="h-14 px-4 flex items-center justify-between gap-3 border-b border-white/[0.06] bg-[#0B0C10]/85 backdrop-blur-xl shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#6D7CFF]/15 flex items-center justify-center shrink-0">
            <Terminal className="w-4 h-4 text-[#A5B0FF]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-[14px] font-semibold tracking-tight text-[#EAEAEA] truncate">
              Coding Workspace
            </h1>
            <p className="text-[11px] text-[#8E95A5] truncate hidden sm:block">
              Virtual FS · Instant Local Preview · Browser Python (Pyodide)
            </p>
          </div>
        </div>

        {/* Mobile pane toggle */}
        <div className="flex lg:hidden items-center p-0.5 rounded-full bg-[#14161D]">
          <button
            type="button"
            onClick={() => setMobilePane('agent')}
            className={cn(
              'px-3 py-1 rounded-full text-[12px] font-medium transition-colors',
              mobilePane === 'agent' ? 'bg-[#6D7CFF] text-[#0B0C10]' : 'text-[#8E95A5]'
            )}
          >
            Agent
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('sandbox')}
            className={cn(
              'px-3 py-1 rounded-full text-[12px] font-medium transition-colors',
              mobilePane === 'sandbox' ? 'bg-[#6D7CFF] text-[#0B0C10]' : 'text-[#8E95A5]'
            )}
          >
            Sandbox
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowGhPanel(true)}
            className={cn(
              'h-8 px-2.5 sm:px-3 rounded-full border text-[12px] font-medium flex items-center gap-1.5 transition-colors',
              ghRepo
                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/20'
                : ghUser
                  ? 'bg-[#14161D] border-white/[0.1] text-[#EAEAEA] hover:bg-[#1B1E28]'
                  : 'bg-[#14161D] border-white/[0.07] text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-[#1B1E28]'
            )}
            title={ghRepo ? `Linked: ${ghRepo.owner}/${ghRepo.repo} (${ghRepo.branch})` : 'Connect GitHub'}
          >
            <GitHubMark className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline truncate max-w-[140px]">
              {ghRepo ? `${ghRepo.owner}/${ghRepo.repo}` : ghUser ? `@${ghUser.login}` : 'GitHub'}
            </span>
          </button>

          {ghRepo && (
            <button
              type="button"
              onClick={handleOpenDiffReview}
              className={cn(
                'h-8 px-2.5 sm:px-3 rounded-full text-[12px] font-medium flex items-center gap-1.5 transition-colors',
                pendingDiffs.length > 0
                  ? 'bg-[#6D7CFF] hover:bg-[#8491FF] text-white shadow-sm shadow-[#6D7CFF]/25'
                  : 'bg-[#14161D] hover:bg-[#1B1E28] border border-white/[0.07] text-[#8E95A5]'
              )}
              title="Review changes and open a Pull Request"
            >
              <GitPullRequest className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Diff &amp; PR</span>
              {pendingDiffs.length > 0 && (
                <span className="ml-0.5 rounded-full bg-black/25 px-1.5 py-0.2 text-[10px] font-mono tabular-nums">
                  {pendingDiffs.length}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowModelSelector(true)}
            className="hidden sm:flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#14161D] hover:bg-[#1B1E28] border border-white/[0.07] text-[12px] font-medium text-[#EAEAEA] transition-colors"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#6D7CFF]" />
            <span className="truncate max-w-[150px]">{currentModel.label.split(' (')[0]}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E95A5]" />
          </button>
          <button
            type="button"
            onClick={handleExportWorkspace}
            title="Download workspace JSON"
            aria-label="Download workspace JSON"
            className="w-8 h-8 rounded-lg bg-[#14161D] hover:bg-[#1B1E28] flex items-center justify-center text-[#8E95A5] hover:text-[#EAEAEA] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetWorkspace}
            title="Reset starter files"
            aria-label="Reset starter files"
            className="w-8 h-8 rounded-lg bg-[#14161D] hover:bg-[#1B1E28] flex items-center justify-center text-[#8E95A5] hover:text-[#EAEAEA] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Created Pull Request Banner */}
      {createdPr && (
        <div className="px-4 py-2 border-b border-emerald-500/20 bg-emerald-500/10 flex items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-emerald-200">
            <GitPullRequest className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span className="truncate">
              Pull Request <strong className="font-mono">#{createdPr.prNumber}</strong> opened on branch{' '}
              <span className="font-mono text-emerald-100">{createdPr.branch}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={createdPr.prUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 px-2.5 py-1 text-[11px] font-medium text-emerald-100 transition-colors"
            >
              View PR #{createdPr.prNumber}
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => setCreatedPr(null)}
              aria-label="Dismiss PR banner"
              className="p-1 rounded text-emerald-300/70 hover:text-emerald-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Smart Routing Recommendation Banner (Phase 4) */}
      {smartHint?.shouldSwitch && (
        <div className="px-4 py-2 border-b border-amber-500/20 bg-amber-500/10 flex items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-amber-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span className="truncate">{smartHint.reason}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowModelSelector(true)}
              className="rounded-md bg-amber-500/20 hover:bg-amber-500/30 px-2.5 py-1 text-[11px] font-medium text-amber-100 transition-colors"
            >
              Switch Model
            </button>
            <button
              type="button"
              onClick={() => setSmartHint(null)}
              aria-label="Dismiss routing suggestion"
              className="p-1 rounded text-amber-300/70 hover:text-amber-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Split View */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT: Autonomous Agent Copilot */}
        <section
          className={cn(
            'flex-col min-h-0 border-r border-white/[0.06] bg-[#0B0C10]',
            mobilePane === 'agent' ? 'flex w-full' : 'hidden',
            'lg:flex lg:w-[38%] lg:min-w-[340px] lg:max-w-[460px]'
          )}
        >
          <div className="flex-1 overflow-y-auto hide-scrollbar p-4 space-y-4">
            {messages.length === 0 && !isRunning && (
              <div className="space-y-4 py-4">
                <div>
                  <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#EAEAEA]">
                    Build & iterate autonomously
                  </h2>
                  <p className="text-[13px] text-[#8E95A5] mt-1 leading-relaxed">
                    The agent creates a plan, edits your virtual files, self-heals errors, and updates the live preview automatically.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#8E95A5]">Try a task</div>
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => runAgent(qp)}
                      className="w-full text-left px-3 py-2.5 rounded-xl bg-[#14161D] hover:bg-[#1B1E28] border border-white/[0.05] hover:border-[#6D7CFF]/35 text-[12.5px] text-[#B6BCC8] hover:text-[#EAEAEA] transition-colors"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className="space-y-2">
                {msg.role === 'user' ? (
                  <div className="flex justify-end">
                    <div className="max-w-[90%] px-3.5 py-2.5 rounded-2xl rounded-br-md bg-[#1B1E28] text-[13px] text-[#EAEAEA] leading-relaxed">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {msg.steps && msg.steps.length > 0 && (
                      <AgentTimeline steps={msg.steps} artifacts={msg.artifacts} />
                    )}
                    <div className="px-3.5 py-3 rounded-2xl bg-[#14161D] text-[13px] text-[#EAEAEA] leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </div>
                    {msg.trace ? (
                      <CausalTraceCard
                        trace={msg.trace}
                        onFeedbackChange={() => {
                          const rec = recommendSmartModel(currentModel.id);
                          setSmartHint(rec?.shouldSwitch ? rec : null);
                        }}
                      />
                    ) : (msg.durationMs || msg.retriesUsed) ? (
                      <div className="flex items-center gap-3 px-1 text-[10.5px] font-mono text-[#8E95A5] tabular-nums">
                        {msg.durationMs ? <span>{(msg.durationMs / 1000).toFixed(1)}s</span> : null}
                        {msg.retriesUsed ? (
                          <span className="text-amber-400">
                            {msg.retriesUsed} self-heal{msg.retriesUsed > 1 ? 's' : ''}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ))}

            {isRunning && (
              <div className="space-y-2">
                {liveSteps.length > 0 && (
                  <div className="px-1">
                    <ThinkingAuraBar
                      compact
                      active
                      label={statusText || 'Running agent'}
                      showTimer
                    />
                  </div>
                )}
                <AgentTimeline steps={liveSteps} artifacts={liveArtifacts} isStreaming />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Agent Composer / Mid-Run Steerability Bar */}
          <div className="p-3 border-t border-white/[0.06] shrink-0">
            <AnimatePresence mode="wait">
              {isRunning ? (
                <motion.div
                  key="steer"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className="liquid-glass rounded-2xl p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      value={redirectText}
                      onChange={(e) => setRedirectText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && redirectText.trim()) {
                          runAgent(redirectText);
                        }
                      }}
                      placeholder="Steer or redirect mid-run…"
                      className="flex-1 bg-transparent text-[13px] text-[#EAEAEA] placeholder:text-[#8E95A5] px-2 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => redirectText.trim() && runAgent(redirectText)}
                      disabled={!redirectText.trim()}
                      className="h-8 px-3 rounded-full bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-[#0B0C10] text-[12px] font-semibold flex items-center gap-1 transition-colors"
                    >
                      <CornerDownLeft className="w-3.5 h-3.5" />
                      Redirect
                    </button>
                    <button
                      type="button"
                      onClick={handleStopAgent}
                      className="h-8 px-3 rounded-full bg-[#FB7185]/20 hover:bg-[#FB7185]/30 text-[#FECDD3] text-[12px] font-medium flex items-center gap-1 transition-colors"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Stop
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="compose"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className="liquid-glass composer-focus rounded-2xl p-2 flex items-end gap-2"
                >
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        runAgent(prompt);
                      }
                    }}
                    placeholder="Ask agent to edit files or run tasks…"
                    rows={1}
                    className="flex-1 resize-none bg-transparent text-[13.5px] text-[#EAEAEA] placeholder:text-[#8E95A5] px-2 py-1.5 max-h-28 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => runAgent(prompt)}
                    disabled={!prompt.trim()}
                    aria-label="Run agent"
                    className="w-8 h-8 rounded-full bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-35 text-[#0B0C10] flex items-center justify-center shrink-0 transition-colors"
                  >
                    <ArrowUp className="w-4 h-4" strokeWidth={2.4} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* RIGHT: Virtual File Tree + Live Sandpack / Code / Python Sandbox */}
        <section
          className={cn(
            'flex-1 flex-col min-w-0 min-h-0 bg-[#0E1016]',
            mobilePane === 'sandbox' ? 'flex' : 'hidden',
            'lg:flex'
          )}
        >
          {/* Sandbox Tab Header */}
          <div className="h-11 px-3 flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[#14161D]/70 shrink-0">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => setShowFileTree((prev) => !prev)}
                aria-label="Toggle file tree"
                className={cn(
                  'w-7 h-7 rounded-lg flex items-center justify-center transition-colors mr-1',
                  showFileTree
                    ? 'bg-white/[0.08] text-[#EAEAEA]'
                    : 'text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.05]'
                )}
              >
                <PanelLeft className="w-3.5 h-3.5" />
              </button>

              {(
                [
                  { id: 'preview', label: 'Preview', icon: Eye },
                  { id: 'code', label: 'Code', icon: Code2 },
                  { id: 'python', label: 'Python', icon: Play },
                  { id: 'console', label: 'Console', icon: Terminal },
                ] as const
              ).map((tab) => {
                const active = rightTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRightTab(tab.id)}
                    className={cn(
                      'h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-[12px] font-medium transition-colors whitespace-nowrap',
                      active
                        ? 'bg-[#6D7CFF]/18 text-[#C5CDFF]'
                        : 'text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.05]'
                    )}
                  >
                    <tab.icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden md:inline font-mono text-[11px] text-[#8E95A5] truncate max-w-[160px]">
                {activeFile}
              </span>
              {rightTab === 'python' && (
                <button
                  type="button"
                  onClick={handleRunPython}
                  disabled={pyRunning}
                  className="h-7 px-3 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-50 text-emerald-300 text-[11.5px] font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Play className="w-3 h-3 fill-current" />
                  {pyRunning ? 'Running…' : 'Run Python'}
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Virtual File Tree */}
            {showFileTree && (
              <div className="w-48 sm:w-52 shrink-0 border-r border-white/[0.06] bg-[#111319] flex flex-col min-h-0">
                <div className="px-3 py-2 flex items-center justify-between border-b border-white/[0.05]">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#8E95A5]">
                    <FolderTree className="w-3.5 h-3.5" />
                    Files ({sortedPaths.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setCreatingFile((prev) => !prev)}
                    aria-label="New file"
                    className="p-1 rounded hover:bg-white/[0.07] text-[#8E95A5] hover:text-[#EAEAEA] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {creatingFile && (
                  <div className="p-2 border-b border-white/[0.05] flex gap-1">
                    <input
                      autoFocus
                      value={newFileName}
                      onChange={(e) => setNewFileName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCreateFile();
                        if (e.key === 'Escape') setCreatingFile(false);
                      }}
                      placeholder="/utils.ts"
                      className="flex-1 min-w-0 bg-[#1B1E28] rounded-md px-2 py-1 text-[11.5px] text-[#EAEAEA] placeholder:text-[#8E95A5] focus:outline-none focus:ring-1 focus:ring-[#6D7CFF]"
                    />
                  </div>
                )}

                <div className="flex-1 overflow-y-auto hide-scrollbar p-1.5 space-y-0.5">
                  {sortedPaths.map((path) => {
                    const isActive = path === activeFile;
                    const isPy = path.endsWith('.py');
                    return (
                      <div key={path} className="group flex items-center relative">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFile(path);
                            if (isPy) setRightTab('python');
                            else if (rightTab === 'python') setRightTab('code');
                          }}
                          className={cn(
                            'w-full flex items-center gap-2 px-2 py-1.5 pr-7 rounded-lg text-[12px] font-mono text-left truncate transition-colors',
                            isActive
                              ? 'bg-[#6D7CFF]/15 text-[#EAEAEA]'
                              : 'text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.04]'
                          )}
                        >
                          <FileCode2
                            className={cn(
                              'w-3.5 h-3.5 shrink-0',
                              isPy ? 'text-emerald-400' : isActive ? 'text-[#8491FF]' : 'text-[#8E95A5]'
                            )}
                          />
                          <span className="truncate">{path.slice(1)}</span>
                        </button>
                        {sortedPaths.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteFile(path)}
                            aria-label={`Delete ${path}`}
                            className="absolute right-1 p-1 rounded opacity-0 group-hover:opacity-100 text-[#8E95A5] hover:text-[#FB7185] transition-all"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Right Main Panel */}
            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
              <div className={cn('flex-1 min-h-0 w-full', rightTab === 'preview' ? 'flex flex-col' : 'hidden')}>
                <LocalLivePreview
                  files={files}
                  reloadKey={sandpackVersion}
                  onConsoleEntry={handleConsoleEntry}
                  onClearConsole={handleClearConsole}
                />
              </div>

              {rightTab === 'console' && (
                <div className="flex-1 min-h-0 flex flex-col bg-[#0B0C10]">
                  <div className="h-9 px-3.5 border-b border-white/[0.06] bg-[#14161D]/80 flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 font-medium text-[#8E95A5]">
                      <Terminal className="w-3.5 h-3.5" />
                      Preview Console ({consoleEntries.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleClearConsole}
                      className="text-[#8E95A5] hover:text-[#EAEAEA] transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3.5 font-mono text-[12px] space-y-1.5">
                    {consoleEntries.length === 0 ? (
                      <div className="text-[#8E95A5]">
                        No console logs yet. Logs and runtime errors from the live preview appear here automatically.
                      </div>
                    ) : (
                      consoleEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className={cn(
                            'rounded-md px-2.5 py-1.5 whitespace-pre-wrap break-words',
                            entry.level === 'error'
                              ? 'bg-rose-500/12 text-rose-200 border border-rose-500/20'
                              : entry.level === 'warn'
                                ? 'bg-amber-500/12 text-amber-200 border border-amber-500/20'
                                : 'bg-white/[0.03] text-[#EAEAEA]'
                          )}
                        >
                          <span className="mr-2 text-[10px] uppercase opacity-60">{entry.level}</span>
                          {entry.message}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {rightTab === 'code' && (
                <div className="flex-1 min-h-0 flex flex-col bg-[#0B0C10]">
                  <div className="px-4 py-2 text-[11px] font-mono text-[#8E95A5] border-b border-white/[0.05] flex items-center justify-between">
                    <span>{activeFile}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSandpackVersion((v) => v + 1);
                        setRightTab('preview');
                      }}
                      className="text-[#8491FF] hover:text-[#A5B0FF] font-sans font-medium"
                    >
                      Apply to Preview →
                    </button>
                  </div>
                  <textarea
                    value={files[activeFile] ?? ''}
                    onChange={(e) => handleUpdateFileContent(activeFile, e.target.value)}
                    spellCheck={false}
                    className="flex-1 w-full bg-[#0B0C10] text-[#EAEAEA] font-mono text-[13px] leading-relaxed p-4 focus:outline-none resize-none"
                  />
                </div>
              )}

              {rightTab === 'python' && (
                <div className="flex-1 min-h-0 flex flex-col bg-[#0B0C10]">
                  <textarea
                    value={files[activeFile.endsWith('.py') ? activeFile : '/main.py'] ?? ''}
                    onChange={(e) => {
                      const target = activeFile.endsWith('.py') ? activeFile : '/main.py';
                      handleUpdateFileContent(target, e.target.value);
                    }}
                    spellCheck={false}
                    className="flex-1 min-h-[180px] w-full bg-[#0B0C10] text-[#EAEAEA] font-mono text-[13px] leading-relaxed p-4 focus:outline-none resize-none"
                  />
                  <div className="h-44 shrink-0 border-t border-white/[0.06] bg-[#111319] flex flex-col">
                    <div className="px-3.5 py-2 border-b border-white/[0.05] flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#8E95A5] flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5" />
                        Python Output (Pyodide WASM)
                      </span>
                      {pyResult && (
                        <span className="font-mono text-[10.5px] flex items-center gap-1 tabular-nums">
                          {pyResult.success ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                          )}
                          {pyResult.durationMs}ms
                        </span>
                      )}
                    </div>
                    <div className="flex-1 overflow-y-auto p-3.5 font-mono text-[12px] space-y-2">
                      {pyRunning && (
                        <div className="text-[#A5B0FF]">{pyStatus || 'Running Python…'}</div>
                      )}
                      {!pyRunning && !pyResult && (
                        <div className="text-[#8E95A5]">
                          Click &ldquo;Run Python&rdquo; to execute locally in your browser via Pyodide WebAssembly ($0 server cost).
                        </div>
                      )}
                      {pyResult?.stdout && (
                        <pre className="text-emerald-300 whitespace-pre-wrap">{pyResult.stdout}</pre>
                      )}
                      {pyResult?.stderr && (
                        <pre className="text-rose-300 whitespace-pre-wrap">{pyResult.stderr}</pre>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* GitHub Connect Panel */}
      <GitHubConnectPanel
        isOpen={showGhPanel}
        onClose={() => setShowGhPanel(false)}
        onStatusChange={(u) => setGhUser(u)}
        onImportRepo={handleImportGitHubRepo}
      />

      {/* Safety-Gated Diff Review & Pull Request Modal */}
      {showDiffModal && ghRepo && (
        <DiffReviewCard
          isOpen={showDiffModal}
          onClose={() => setShowDiffModal(false)}
          owner={ghRepo.owner}
          repo={ghRepo.repo}
          baseBranch={ghRepo.branch}
          diffs={pendingDiffs}
          defaultBranchSuffix={diffSuffix}
          onApproved={handlePullRequestCreated}
        />
      )}
    </div>
  );
}
