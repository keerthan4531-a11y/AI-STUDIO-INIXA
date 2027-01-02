'use client';

import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Swords,
  ArrowUp,
  Square,
  Eye,
  Code2,
  EyeOff,
  Trophy,
  Scale,
  Shuffle,
  Loader2,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/components/common/GlassCard';
import { AI_MODELS, type AIModel } from '@/services/aiEngine';
import type { AgentStep, AgentArtifact } from '@/lib/mcp/types';
import {
  STARTER_REACT_FILES,
  normalizeVirtualPath,
  type VirtualFileMap,
} from '@/lib/workspace/vfs';
import { AgentTimeline } from '@/features/agents/AgentTimeline';
import { CausalTraceCard } from '@/features/agents/CausalTraceCard';
import { LocalLivePreview } from '@/features/workspace/LocalLivePreview';
import {
  recordArenaVote,
  type ArenaWinner,
} from '@/lib/arena/elo';
import {
  buildTraceFromSteps,
  recordAgentTrace,
  type AgentRunTrace,
} from '@/lib/arena/telemetry';

interface AgentArenaModeProps {
  currentModel: AIModel;
  onStatsUpdated: () => void;
}

interface LaneState {
  model: AIModel;
  status: 'idle' | 'running' | 'completed' | 'error' | 'aborted';
  statusText: string;
  steps: AgentStep[];
  artifacts: AgentArtifact[];
  files: VirtualFileMap;
  finalAnswer: string;
  durationMs: number;
  retriesUsed: number;
  viewTab: 'preview' | 'code';
  reloadKey: number;
  trace: AgentRunTrace | null;
}

const ARENA_PROMPTS = [
  'Build a sleek Pomodoro focus timer card in /components/TimerCard.tsx and render it in /App.tsx',
  'Replace /App.tsx with a modern habit tracker with add, toggle streak, and completion progress bar',
  'Create a responsive tip & split bill calculator inside /App.tsx with dark Liquid Glass styling',
];

function createEmptyLane(model: AIModel): LaneState {
  return {
    model,
    status: 'idle',
    statusText: '',
    steps: [],
    artifacts: [],
    files: { ...STARTER_REACT_FILES },
    finalAnswer: '',
    durationMs: 0,
    retriesUsed: 0,
    viewTab: 'preview',
    reloadKey: 0,
    trace: null,
  };
}

function getDefaultPair(): [AIModel, AIModel] {
  const first =
    AI_MODELS.find((m) => m.id === 'gpt-6-astra') || AI_MODELS[0];
  const second =
    AI_MODELS.find((m) => m.id === 'onesearch-claude-sonnet-4-5' && m.id !== first.id) ||
    AI_MODELS.find((m) => m.id === 'gai-deepseek-v4-flash' && m.id !== first.id) ||
    AI_MODELS.find((m) => m.id !== first.id && m.id !== 'oxalpha-stealth') ||
    AI_MODELS[0];
  return [first, second];
}

export function AgentArenaMode({
  currentModel,
  onStatsUpdated,
}: AgentArenaModeProps) {
  const [defaultA, defaultB] = getDefaultPair();
  const [modelAId, setModelAId] = useState(defaultA.id);
  const [modelBId, setModelBId] = useState(defaultB.id);
  const [blindMode, setBlindMode] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [activePrompt, setActivePrompt] = useState('');

  const [laneA, setLaneA] = useState<LaneState>(() => createEmptyLane(defaultA));
  const [laneB, setLaneB] = useState<LaneState>(() => createEmptyLane(defaultB));

  const [voteResult, setVoteResult] = useState<{
    winner: ArenaWinner;
    deltaA: number;
    deltaB: number;
    newEloA: number;
    newEloB: number;
  } | null>(null);

  const abortARef = useRef<AbortController | null>(null);
  const abortBRef = useRef<AbortController | null>(null);
  const runSeqRef = useRef(0);
  const pairCursorRef = useRef(0);

  const selectedModelA = AI_MODELS.find((m) => m.id === modelAId) || currentModel;
  const selectedModelB =
    AI_MODELS.find((m) => m.id === modelBId) ||
    AI_MODELS.find((m) => m.id !== selectedModelA.id) ||
    currentModel;

  const isAnyRunning = laneA.status === 'running' || laneB.status === 'running';
  const isRevealed = !blindMode || voteResult !== null;
  const canVote =
    activePrompt.length > 0 &&
    !isAnyRunning &&
    voteResult === null &&
    laneA.status !== 'idle' &&
    laneB.status !== 'idle';

  const runSingleLane = async (
    side: 'a' | 'b',
    model: AIModel,
    taskPrompt: string,
    controller: AbortController,
    runId: number
  ) => {
    const updateLane = (updater: (prev: LaneState) => LaneState) => {
      if (side === 'a') setLaneA(updater);
      else setLaneB(updater);
    };

    const initialFiles: VirtualFileMap = { ...STARTER_REACT_FILES };
    updateLane(() => ({
      ...createEmptyLane(model),
      status: 'running',
      statusText: 'Planning steps…',
      files: initialFiles,
      reloadKey: runId,
    }));

    const stepAcc: AgentStep[] = [];
    const artifactAcc: AgentArtifact[] = [];
    let filesAcc: VirtualFileMap = { ...initialFiles };
    let finalText = '';
    let retriesUsed = 0;
    let durationMs = 0;
    let hadError = false;

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: taskPrompt,
          model: model.modelStr || model.id,
          mode: 'workspace',
          workspaceFiles: initialFiles,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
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
              updateLane((prev) => ({ ...prev, statusText: String(payload.message) }));
            } else if (
              eventType === 'agent_plan' ||
              eventType === 'agent_thought' ||
              eventType === 'agent_retry' ||
              eventType === 'tool_call_start' ||
              eventType === 'tool_call_result' ||
              eventType === 'step_completed' ||
              eventType === 'step_error'
            ) {
              const step = payload as AgentStep;
              const idx = stepAcc.findIndex((s) => s.id === step.id);
              if (idx >= 0) stepAcc[idx] = step;
              else stepAcc.push(step);
              updateLane((prev) => ({ ...prev, steps: [...stepAcc] }));
            } else if (eventType === 'file_updated' && payload?.path) {
              const norm = normalizeVirtualPath(String(payload.path));
              if (norm && typeof payload.content === 'string') {
                filesAcc = { ...filesAcc, [norm]: payload.content };
                updateLane((prev) => ({
                  ...prev,
                  files: filesAcc,
                  reloadKey: prev.reloadKey + 1,
                }));
              }
            } else if (eventType === 'file_deleted' && payload?.path) {
              const norm = normalizeVirtualPath(String(payload.path));
              if (norm) {
                const next = { ...filesAcc };
                delete next[norm];
                filesAcc = next;
                updateLane((prev) => ({
                  ...prev,
                  files: filesAcc,
                  reloadKey: prev.reloadKey + 1,
                }));
              }
            } else if (eventType === 'artifact_created' && payload?.id) {
              artifactAcc.push(payload as AgentArtifact);
              updateLane((prev) => ({ ...prev, artifacts: [...artifactAcc] }));
            } else if (eventType === 'agent_done') {
              finalText = String(payload?.finalAnswer || '');
              retriesUsed = Number(payload?.retriesUsed || 0);
              durationMs = Number(payload?.durationMs || 0);
            } else if (eventType === 'agent_error') {
              hadError = true;
              finalText = String(payload?.error || 'Agent execution error');
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }

      const trace = buildTraceFromSteps({
        id: `arena-${runId}-${side}`,
        modelId: model.id,
        modelLabel: model.label.split(' (')[0],
        mode: 'arena',
        steps: stepAcc,
        retriesUsed,
        durationMs: durationMs || stepAcc.reduce((sum, s) => sum + (s.durationMs || 0), 0),
        timestamp: runId,
      });
      recordAgentTrace(trace);
      onStatsUpdated();

      updateLane((prev) => ({
        ...prev,
        status: hadError ? 'error' : 'completed',
        statusText: '',
        finalAnswer: finalText || 'Updated workspace preview.',
        durationMs: trace.durationMs,
        retriesUsed,
        trace,
        reloadKey: prev.reloadKey + 1,
      }));
    } catch (err) {
      if (controller.signal.aborted) {
        updateLane((prev) => ({
          ...prev,
          status: 'aborted',
          statusText: '',
          finalAnswer: 'Stopped by user.',
        }));
      } else {
        updateLane((prev) => ({
          ...prev,
          status: 'error',
          statusText: '',
          finalAnswer: err instanceof Error ? err.message : 'Agent lane failed.',
        }));
      }
    }
  };

  const handleStartBattle = (taskText: string) => {
    const trimmed = taskText.trim();
    if (!trimmed) return;

    abortARef.current?.abort();
    abortBRef.current?.abort();

    runSeqRef.current += 1;
    const runId = runSeqRef.current;

    // In blind mode, randomly swap sides deterministically via parity so users can't guess A vs B
    const shouldSwap = blindMode && runId % 2 === 0;
    const actualA = shouldSwap ? selectedModelB : selectedModelA;
    const actualB = shouldSwap ? selectedModelA : selectedModelB;

    setActivePrompt(trimmed);
    setPrompt('');
    setVoteResult(null);

    const ctrlA = new AbortController();
    const ctrlB = new AbortController();
    abortARef.current = ctrlA;
    abortBRef.current = ctrlB;

    void Promise.allSettled([
      runSingleLane('a', actualA, trimmed, ctrlA, runId),
      runSingleLane('b', actualB, trimmed, ctrlB, runId),
    ]);
  };

  const handleStopAll = () => {
    abortARef.current?.abort();
    abortBRef.current?.abort();
  };

  const handleShufflePair = () => {
    if (AI_MODELS.length < 2) return;
    pairCursorRef.current = (pairCursorRef.current + 1) % AI_MODELS.length;
    const first = AI_MODELS[pairCursorRef.current];
    const second = AI_MODELS[(pairCursorRef.current + 2) % AI_MODELS.length];
    setModelAId(first.id);
    setModelBId(second.id === first.id ? AI_MODELS[(pairCursorRef.current + 1) % AI_MODELS.length].id : second.id);
  };

  const handleCastVote = (winner: ArenaWinner) => {
    if (!canVote) return;
    const res = recordArenaVote({
      modelAId: laneA.model.id,
      modelALabel: laneA.model.label.split(' (')[0],
      modelBId: laneB.model.id,
      modelBLabel: laneB.model.label.split(' (')[0],
      winner,
      prompt: activePrompt,
      latencyAMs: laneA.durationMs,
      latencyBMs: laneB.durationMs,
    });
    setVoteResult({
      winner,
      deltaA: res.deltaA,
      deltaB: res.deltaB,
      newEloA: res.newEloA,
      newEloB: res.newEloB,
    });
    onStatsUpdated();
  };

  const renderLane = (side: 'a' | 'b', lane: LaneState, setLane: React.Dispatch<React.SetStateAction<LaneState>>) => {
    const label = isRevealed
      ? lane.model.label.split(' (')[0]
      : side === 'a'
        ? 'Assistant A (Blind)'
        : 'Assistant B (Blind)';
    const isWinner =
      voteResult?.winner === side || voteResult?.winner === 'tie';
    const eloDelta = side === 'a' ? voteResult?.deltaA : voteResult?.deltaB;
    const newElo = side === 'a' ? voteResult?.newEloA : voteResult?.newEloB;

    return (
      <div
        className={cn(
          'flex flex-col rounded-2xl border overflow-hidden bg-[#11131A]/90 min-h-[540px]',
          voteResult && voteResult.winner === side
            ? 'border-emerald-500/45 shadow-lg shadow-emerald-500/10'
            : 'border-white/[0.08]'
        )}
      >
        {/* Lane Header */}
        <div className="h-11 px-3.5 border-b border-white/[0.06] bg-[#14161D]/90 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={cn(
                'w-2 h-2 rounded-full shrink-0',
                lane.status === 'running'
                  ? 'bg-[#6D7CFF] animate-pulse'
                  : lane.status === 'completed'
                    ? 'bg-emerald-400'
                    : lane.status === 'error'
                      ? 'bg-rose-400'
                      : 'bg-white/20'
              )}
            />
            <span className="truncate text-[13px] font-semibold text-[#EAEAEA]">{label}</span>
            {voteResult && typeof eloDelta === 'number' && (
              <span
                className={cn(
                  'shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums',
                  eloDelta >= 0
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-rose-500/15 text-rose-300'
                )}
              >
                {eloDelta >= 0 ? `+${eloDelta}` : eloDelta} ({newElo})
              </span>
            )}
            {isWinner && voteResult?.winner === side && (
              <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setLane((p) => ({ ...p, viewTab: 'preview' }))}
              className={cn(
                'px-2 py-1 rounded-md text-[11px] flex items-center gap-1 transition-colors',
                lane.viewTab === 'preview'
                  ? 'bg-[#6D7CFF]/20 text-[#C5CDFF]'
                  : 'text-[#8E95A5] hover:text-[#EAEAEA]'
              )}
            >
              <Eye className="w-3 h-3" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => setLane((p) => ({ ...p, viewTab: 'code' }))}
              className={cn(
                'px-2 py-1 rounded-md text-[11px] flex items-center gap-1 transition-colors',
                lane.viewTab === 'code'
                  ? 'bg-[#6D7CFF]/20 text-[#C5CDFF]'
                  : 'text-[#8E95A5] hover:text-[#EAEAEA]'
              )}
            >
              <Code2 className="w-3 h-3" />
              Steps
            </button>
          </div>
        </div>

        {/* Lane Content */}
        <div className="flex-1 min-h-0 flex flex-col">
          {lane.status === 'idle' ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-[#8E95A5]">
              <Sparkles className="w-5 h-5 text-[#6D7CFF]/60 mb-2" />
              Waiting for an autonomous task
            </div>
          ) : lane.viewTab === 'preview' ? (
            <div className="flex-1 min-h-[340px] flex flex-col">
              <div className="flex-1 min-h-[300px]">
                <LocalLivePreview files={lane.files} reloadKey={lane.reloadKey} />
              </div>
              {lane.status === 'running' && (
                <div className="px-3 py-1.5 border-t border-white/[0.05] bg-[#14161D] flex items-center gap-2 text-[11px] text-[#A5B0FF]">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span className="truncate">{lane.statusText || 'Running autonomous loop…'}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 max-h-[380px]">
              <AgentTimeline
                steps={lane.steps}
                artifacts={lane.artifacts}
                isStreaming={lane.status === 'running'}
              />
              {lane.finalAnswer && (
                <div className="rounded-xl bg-[#14161D] px-3 py-2.5 text-xs text-[#EAEAEA] leading-relaxed whitespace-pre-wrap">
                  {lane.finalAnswer}
                </div>
              )}
            </div>
          )}

          {/* Phase 4 Causal Trace Metrics Card */}
          {lane.trace && (
            <div className="p-2.5 border-t border-white/[0.06] bg-[#0B0C10]/70">
              <CausalTraceCard
                trace={lane.trace}
                compact
                onFeedbackChange={() => onStatsUpdated()}
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4 pb-8">
      {/* Control Bar */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#14161D]/85 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={modelAId}
            onChange={(e) => setModelAId(e.target.value)}
            disabled={isAnyRunning}
            aria-label="Select Challenger A"
            className="rounded-lg border border-white/[0.08] bg-[#0B0C10] px-2.5 py-1.5 text-xs text-[#EAEAEA] focus:border-[#6D7CFF] focus:outline-none"
          >
            {AI_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label.split(' (')[0]}
              </option>
            ))}
          </select>
          <span className="text-[11px] font-mono text-[#8E95A5]">vs</span>
          <select
            value={modelBId}
            onChange={(e) => setModelBId(e.target.value)}
            disabled={isAnyRunning}
            aria-label="Select Challenger B"
            className="rounded-lg border border-white/[0.08] bg-[#0B0C10] px-2.5 py-1.5 text-xs text-[#EAEAEA] focus:border-[#6D7CFF] focus:outline-none"
          >
            {AI_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label.split(' (')[0]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleShufflePair}
            disabled={isAnyRunning}
            title="Shuffle model pair"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] flex items-center justify-center text-[#8E95A5] hover:text-[#EAEAEA] transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setBlindMode((b) => !b)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors border',
            blindMode
              ? 'bg-[#6D7CFF]/15 border-[#6D7CFF]/35 text-[#C5CDFF]'
              : 'bg-white/[0.04] border-white/[0.08] text-[#8E95A5]'
          )}
        >
          <EyeOff className="w-3.5 h-3.5" />
          Blind Vote: {blindMode ? 'On' : 'Off'}
        </button>
      </div>

      {/* Starter Prompt Pills */}
      {!activePrompt && !isAnyRunning && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {ARENA_PROMPTS.map((qp) => (
            <button
              key={qp}
              type="button"
              onClick={() => handleStartBattle(qp)}
              className="rounded-xl border border-white/[0.07] bg-[#14161D]/80 hover:bg-[#1B1E28] hover:border-[#6D7CFF]/40 p-3.5 text-left text-xs text-[#B6BCC8] hover:text-[#EAEAEA] transition-colors"
            >
              {qp}
            </button>
          ))}
        </div>
      )}

      {/* Dual Autonomous Lanes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderLane('a', laneA, setLaneA)}
        {renderLane('b', laneB, setLaneB)}
      </div>

      {/* Blind Vote Bar */}
      {(canVote || voteResult) && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-[#6D7CFF]/30 bg-[#14161D]/95 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          {voteResult ? (
            <div className="flex items-center gap-2.5 text-sm text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>
                Vote recorded &amp; revealed:{' '}
                <strong>{laneA.model.label.split(' (')[0]}</strong> vs{' '}
                <strong>{laneB.model.label.split(' (')[0]}</strong> — Winner:{' '}
                <strong>
                  {voteResult.winner === 'tie'
                    ? 'Tie'
                    : voteResult.winner === 'a'
                      ? laneA.model.label.split(' (')[0]
                      : laneB.model.label.split(' (')[0]}
                </strong>
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-xs text-[#8E95A5]">
                <Swords className="w-4 h-4 text-[#A5B0FF]" />
                <span>Which autonomous build is better? Voting reveals both models &amp; updates Elo rankings.</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCastVote('a')}
                  className="rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] px-3.5 py-2 text-xs font-medium text-white transition-colors"
                >
                  A is Better
                </button>
                <button
                  type="button"
                  onClick={() => handleCastVote('tie')}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] px-3.5 py-2 text-xs font-medium text-[#EAEAEA] transition-colors"
                >
                  <Scale className="w-3.5 h-3.5" />
                  Tie
                </button>
                <button
                  type="button"
                  onClick={() => handleCastVote('b')}
                  className="rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] px-3.5 py-2 text-xs font-medium text-white transition-colors"
                >
                  B is Better
                </button>
              </div>
            </>
          )}
        </motion.div>
      )}

      {/* Battle Prompt Input */}
      <div className="liquid-glass composer-focus rounded-2xl p-2 flex items-end gap-2">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleStartBattle(prompt);
            }
          }}
          placeholder="Give both autonomous agents the same coding task…"
          rows={1}
          className="flex-1 resize-none bg-transparent text-[13.5px] text-[#EAEAEA] placeholder:text-[#8E95A5] px-2.5 py-1.5 max-h-24 focus:outline-none"
        />
        {isAnyRunning ? (
          <button
            type="button"
            onClick={handleStopAll}
            className="h-8 px-3 rounded-full bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Square className="w-3 h-3 fill-current" />
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleStartBattle(prompt)}
            disabled={!prompt.trim()}
            aria-label="Run Agent Arena battle"
            className="w-8 h-8 rounded-full bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-35 text-[#0B0C10] flex items-center justify-center shrink-0 transition-colors"
          >
            <ArrowUp className="w-4 h-4" strokeWidth={2.4} />
          </button>
        )}
      </div>
    </div>
  );
}
