/**
 * Causal Trace & Reliability Telemetry Engine (OpenInference / Langfuse-inspired).
 * Tracks per-run spans, tool failures, self-heals, hallucinated tool calls,
 * user thumbs feedback, and smart latency/reliability-aware default routing.
 */

import type { AgentStep } from '@/lib/mcp/types';

export interface CausalSpan {
  id: string;
  kind: AgentStep['type'];
  label: string;
  offsetMs: number;
  durationMs: number;
  status: 'running' | 'completed' | 'failed';
  detail?: string;
}

export interface AgentRunTrace {
  id: string;
  modelId: string;
  modelLabel: string;
  mode: 'workspace' | 'arena' | 'general';
  stepsCount: number;
  toolCallsCount: number;
  toolErrorsCount: number;
  retriesCount: number;
  hallucinatedToolsCount: number;
  durationMs: number;
  feedback: 'up' | 'down' | null;
  timestamp: number;
  spans: CausalSpan[];
}

export interface ModelHealthStats {
  modelId: string;
  modelLabel: string;
  runs: number;
  avgLatencyMs: number;
  toolErrorRate: number; // 0..100
  hallucinationRate: number; // 0..100
  selfHealRate: number; // 0..100
  thumbsUpRate: number | null; // null if no votes yet
  healthScore: number; // 0..100 composite routing score
  status: 'optimal' | 'slow' | 'degraded' | 'insufficient';
}

export interface SmartRouteRecommendation {
  recommendedModelId: string;
  recommendedModelLabel: string;
  reason: string;
  shouldSwitch: boolean;
}

const STORAGE_KEY = 'inixa_agent_telemetry_v1';
const MAX_TRACES = 120;

export function buildTraceFromSteps(input: {
  id: string;
  modelId: string;
  modelLabel: string;
  mode: AgentRunTrace['mode'];
  steps: AgentStep[];
  retriesUsed?: number;
  durationMs: number;
  timestamp?: number;
}): AgentRunTrace {
  const { id, modelId, modelLabel, mode, steps, retriesUsed = 0, durationMs } = input;
  const nowTs = input.timestamp ?? 0;

  let cursor = 0;
  let toolCallsCount = 0;
  let toolErrorsCount = 0;
  let hallucinatedToolsCount = 0;
  let retryStepCount = 0;

  const spans: CausalSpan[] = steps.map((step, idx) => {
    const dur = Math.max(20, step.durationMs || Math.round(durationMs / Math.max(steps.length, 1)));
    const span: CausalSpan = {
      id: step.id || `span-${idx + 1}`,
      kind: step.type,
      label: step.toolName ? step.toolName : step.title || step.type,
      offsetMs: cursor,
      durationMs: dur,
      status: step.status,
      detail:
        step.toolResult && typeof step.toolResult === 'object' && 'error' in step.toolResult
          ? String((step.toolResult as { error?: unknown }).error || '')
          : step.content?.slice(0, 120),
    };
    cursor += dur;

    if (step.type === 'tool_call') {
      toolCallsCount += 1;
      if (step.status === 'failed') {
        toolErrorsCount += 1;
        const errText =
          step.toolResult && typeof step.toolResult === 'object' && 'error' in step.toolResult
            ? String((step.toolResult as { error?: unknown }).error || '')
            : '';
        if (/not registered|unknown tool|invalid tool/i.test(errText)) {
          hallucinatedToolsCount += 1;
        }
      }
    }
    if (step.type === 'retry') retryStepCount += 1;
    return span;
  });

  const safeDuration = Math.max(durationMs, cursor, 1);

  return {
    id,
    modelId,
    modelLabel,
    mode,
    stepsCount: steps.length,
    toolCallsCount,
    toolErrorsCount,
    retriesCount: Math.max(retriesUsed, retryStepCount),
    hallucinatedToolsCount,
    durationMs: safeDuration,
    feedback: null,
    timestamp: nowTs,
    spans,
  };
}

export function loadAgentTraces(): AgentRunTrace[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AgentRunTrace[]) : [];
  } catch {
    return [];
  }
}

export function saveAgentTraces(traces: AgentRunTrace[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(traces.slice(-MAX_TRACES)));
  } catch {
    // Ignore storage errors
  }
}

export function recordAgentTrace(trace: AgentRunTrace): void {
  const existing = loadAgentTraces();
  saveAgentTraces([...existing.filter((t) => t.id !== trace.id), trace]);
}

export function setTraceFeedback(traceId: string, feedback: 'up' | 'down' | null): AgentRunTrace[] {
  const existing = loadAgentTraces();
  const next = existing.map((t) => (t.id === traceId ? { ...t, feedback } : t));
  saveAgentTraces(next);
  return next;
}

export function getModelHealthStats(traces?: AgentRunTrace[]): ModelHealthStats[] {
  const list = traces ?? loadAgentTraces();
  const grouped = new Map<
    string,
    {
      label: string;
      runs: number;
      latencySum: number;
      toolCalls: number;
      toolErrors: number;
      hallucinations: number;
      retries: number;
      upVotes: number;
      totalVotes: number;
    }
  >();

  for (const t of list) {
    let g = grouped.get(t.modelId);
    if (!g) {
      g = {
        label: t.modelLabel,
        runs: 0,
        latencySum: 0,
        toolCalls: 0,
        toolErrors: 0,
        hallucinations: 0,
        retries: 0,
        upVotes: 0,
        totalVotes: 0,
      };
      grouped.set(t.modelId, g);
    }
    g.runs += 1;
    g.latencySum += t.durationMs;
    g.toolCalls += t.toolCallsCount;
    g.toolErrors += t.toolErrorsCount;
    g.hallucinations += t.hallucinatedToolsCount;
    g.retries += t.retriesCount;
    if (t.feedback === 'up') {
      g.upVotes += 1;
      g.totalVotes += 1;
    } else if (t.feedback === 'down') {
      g.totalVotes += 1;
    }
  }

  return Array.from(grouped.entries())
    .map(([modelId, g]) => {
      const avgLatencyMs = Math.round(g.latencySum / Math.max(g.runs, 1));
      const toolErrorRate =
        g.toolCalls > 0 ? Math.round((g.toolErrors / g.toolCalls) * 100) : 0;
      const hallucinationRate =
        g.toolCalls > 0 ? Math.round((g.hallucinations / g.toolCalls) * 100) : 0;
      const selfHealRate = Math.round((g.retries / Math.max(g.runs, 1)) * 100);
      const thumbsUpRate = g.totalVotes > 0 ? Math.round((g.upVotes / g.totalVotes) * 100) : null;

      // Composite health score: penalizes tool errors, hallucinations, and high latency
      const latencyPenalty = Math.min(35, Math.max(0, (avgLatencyMs - 4000) / 800));
      const errorPenalty = Math.min(40, toolErrorRate * 0.6 + hallucinationRate * 1.1);
      const feedbackAdjust = thumbsUpRate !== null ? (thumbsUpRate - 50) * 0.3 : 0;
      const healthScore = Math.max(
        5,
        Math.min(100, Math.round(92 - latencyPenalty - errorPenalty + feedbackAdjust))
      );

      let status: ModelHealthStats['status'] = 'optimal';
      if (g.runs < 1) status = 'insufficient';
      else if (toolErrorRate >= 35 || hallucinationRate >= 15 || (thumbsUpRate !== null && thumbsUpRate < 40)) {
        status = 'degraded';
      } else if (avgLatencyMs > 18000) {
        status = 'slow';
      }

      return {
        modelId,
        modelLabel: g.label,
        runs: g.runs,
        avgLatencyMs,
        toolErrorRate,
        hallucinationRate,
        selfHealRate,
        thumbsUpRate,
        healthScore,
        status,
      };
    })
    .sort((a, b) => b.healthScore - a.healthScore);
}

export function recommendSmartModel(
  currentModelId: string,
  stats?: ModelHealthStats[]
): SmartRouteRecommendation | null {
  const list = stats ?? getModelHealthStats();
  if (list.length === 0) return null;

  const best = list[0];
  const current = list.find((s) => s.modelId === currentModelId);
  if (!best || best.runs < 1) return null;

  if (current && current.status === 'degraded' && best.modelId !== current.modelId && best.healthScore >= current.healthScore + 12) {
    return {
      recommendedModelId: best.modelId,
      recommendedModelLabel: best.modelLabel,
      reason: `${current.modelLabel} showed ${current.toolErrorRate}% tool error / ${current.hallucinationRate}% hallucination rate. Switch to ${best.modelLabel} (health ${best.healthScore}/100).`,
      shouldSwitch: true,
    };
  }

  if (current && current.status === 'slow' && best.modelId !== current.modelId && best.avgLatencyMs < current.avgLatencyMs * 0.65) {
    return {
      recommendedModelId: best.modelId,
      recommendedModelLabel: best.modelLabel,
      reason: `${best.modelLabel} averages ${(best.avgLatencyMs / 1000).toFixed(1)}s vs ${(current.avgLatencyMs / 1000).toFixed(1)}s on ${current.modelLabel}.`,
      shouldSwitch: true,
    };
  }

  return {
    recommendedModelId: best.modelId,
    recommendedModelLabel: best.modelLabel,
    reason: `Top reliability: ${best.modelLabel} (health ${best.healthScore}/100, avg ${(best.avgLatencyMs / 1000).toFixed(1)}s).`,
    shouldSwitch: false,
  };
}

export function resetTelemetryStats(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
