"use client";
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Swords,
  ChevronDown,
  Trophy,
  Timer,
  ThumbsUp,
  Equal,
  Crown,
  ArrowUp,
  ArrowLeftRight,
  Search,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { cn } from '../../components/common/GlassCard';
import { MessageContent } from './MessageContent';
import { aiChat, AI_MODELS, type AIModel } from '../../services/aiEngine';
import { vibrate } from '../../utils/helpers';
import { AgentArenaMode } from '../arena/AgentArenaMode';
import { ArenaLeaderboard } from '../arena/ArenaLeaderboard';

interface BattleRound {
  prompt: string;
  responseA: string;
  responseB: string;
  errorA?: boolean;
  errorB?: boolean;
  modelA: AIModel;
  modelB: AIModel;
  timeA: number;
  timeB: number;
  winner?: 'a' | 'b' | 'tie' | null;
}

function ModelPicker({
  model,
  onSelect,
  side,
}: {
  model: AIModel;
  onSelect: (m: AIModel) => void;
  side: 'a' | 'b';
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const isA = side === 'a';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return AI_MODELS;
    return AI_MODELS.filter(
      (m) =>
        m.label.toLowerCase().includes(q) ||
        m.modelStr.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setSearch('');
          vibrate(12);
        }}
        className={cn(
          'flex items-center gap-2 h-9 px-3 rounded-lg text-[12.5px] font-medium transition-colors border whitespace-nowrap',
          isA
            ? 'bg-[#6D7CFF]/12 border-[#6D7CFF]/30 text-[#E2E5FF] hover:bg-[#6D7CFF]/20'
            : 'bg-[#15151B] border-white/[0.1] text-[#E2E2EC] hover:bg-white/[0.06]'
        )}
      >
        <span
          className={cn(
            'w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-semibold shrink-0',
            isA
              ? 'bg-[#6D7CFF] text-[#09090C]'
              : 'bg-white/[0.12] text-[#F4F4F6]'
          )}
        >
          {isA ? 'A' : 'B'}
        </span>
        <span className="truncate max-w-[110px] sm:max-w-[155px]">
          {model.label.split(' (')[0]}
        </span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-[90]" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              className={cn(
                'absolute top-full mt-2 w-[272px] max-w-[calc(100vw-2rem)] surface-refractive rounded-xl z-[100] overflow-hidden flex flex-col max-h-[340px]',
                isA ? 'left-0' : 'right-0 sm:left-auto sm:right-0'
              )}
            >
              <div className="flex items-center gap-2 px-3 h-10 border-b border-white/[0.07] shrink-0">
                <Search className="w-3.5 h-3.5 text-[#6E6E82] shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search model ${side.toUpperCase()}...`}
                  className="flex-1 bg-transparent text-[12.5px] text-[#F4F4F6] placeholder:text-[#6E6E82] focus:outline-none"
                />
              </div>
              <div className="overflow-y-auto p-1.5 space-y-0.5 hide-scrollbar">
                {filtered.length === 0 ? (
                  <p className="py-6 text-center text-[12px] text-[#6E6E82]">
                    No matching models
                  </p>
                ) : (
                  filtered.map((m) => {
                    const selected = m.id === model.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onSelect(m);
                          setOpen(false);
                          vibrate(10);
                        }}
                        className={cn(
                          'w-full flex flex-col px-2.5 py-2 rounded-lg text-left transition-colors',
                          selected
                            ? 'bg-[#6D7CFF]/15 text-[#F4F4F6]'
                            : 'text-[#C8C8DA] hover:bg-white/[0.05] hover:text-[#F4F4F6]'
                        )}
                      >
                        <span className="text-[12.5px] font-medium truncate">
                          {m.label}
                        </span>
                        <span className="text-[11px] text-[#6E6E82] font-mono truncate">
                          {m.modelStr}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function ResponseCard({
  content,
  model,
  time,
  side,
  isWinner,
  isStreaming,
  isError,
}: {
  content: string;
  model: AIModel;
  time: number;
  side: 'a' | 'b';
  isWinner: boolean;
  isStreaming: boolean;
  isError?: boolean;
}) {
  const isA = side === 'a';
  return (
    <div
      className={cn(
        'surface-glass rounded-2xl overflow-hidden transition-colors flex flex-col h-full',
        isWinner
          ? 'border-[#34D399]/40'
          : isError
            ? 'border-[#FB7185]/35'
            : 'border-white/[0.08]'
      )}
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.07] bg-white/[0.015]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={cn(
              'w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-semibold shrink-0',
              isA
                ? 'bg-[#6D7CFF]/18 text-[#A5B0FF] border border-[#6D7CFF]/30'
                : 'bg-white/[0.08] text-[#E2E2EC] border border-white/[0.12]'
            )}
          >
            {isA ? 'A' : 'B'}
          </span>
          <span className="text-[13px] font-medium text-[#F4F4F6] truncate">
            {model.label.split(' (')[0]}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-[12px] font-mono tabular-nums text-[#A1A1B5]">
          {isWinner && (
            <span className="flex items-center gap-1 text-[#34D399] font-sans font-medium">
              <Crown className="w-3.5 h-3.5" /> Winner
            </span>
          )}
          {time > 0 && (
            <span className="flex items-center gap-1 text-[#6E6E82]">
              <Timer className="w-3.5 h-3.5" />
              {(time / 1000).toFixed(1)}s
            </span>
          )}
          {isStreaming && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8491FF]" />}
        </div>
      </div>

      <div className="p-4 sm:p-5 flex-1 min-h-[120px] max-h-[480px] overflow-y-auto hide-scrollbar">
        {content ? (
          isError ? (
            <div className="flex items-start gap-2.5 text-[13px] text-[#FECDD3] bg-[#FB7185]/10 border border-[#FB7185]/25 rounded-xl p-3.5">
              <AlertCircle className="w-4 h-4 text-[#FB7185] shrink-0 mt-0.5" />
              <span className="break-words">{content}</span>
            </div>
          ) : (
            <div className="text-[13.5px]">
              <MessageContent content={content} isCodex={false} onOpenArtifact={() => {}} />
              {isStreaming && (
                <motion.span
                  animate={{ opacity: [1, 0] }}
                  transition={{ duration: 0.5, repeat: Infinity }}
                  className="inline-block w-[2px] h-4 ml-0.5 align-middle bg-[#8491FF]"
                />
              )}
            </div>
          )
        ) : (
          <div className="flex items-center justify-center gap-2.5 py-10 text-[13px] text-[#6E6E82]">
            <Loader2 className="w-4 h-4 animate-spin text-[#8491FF]" />
            <span>Generating response...</span>
          </div>
        )}
      </div>
    </div>
  );
}

const getNowMs = () => (typeof performance !== 'undefined' ? performance.now() : 0);

const STARTER_PROMPTS = [
  'Compare REST vs GraphQL for a mobile app backend',
  'Explain quantum entanglement in 3 simple analogies',
  'Write a clean TypeScript debounce hook with cleanup',
];

export function DualLLMChat({
  currentModel,
}: {
  currentModel: AIModel;
  setShowModelSelector: (v: boolean) => void;
}) {
  const [modelA, setModelA] = useState<AIModel>(() => {
    return (
      AI_MODELS.find((m) => m.id === currentModel?.id) ||
      AI_MODELS.find((m) => m.id === 'gpt-6-astra') ||
      AI_MODELS[0]
    );
  });
  const [modelB, setModelB] = useState<AIModel>(() => {
    const pick =
      AI_MODELS.find((m) => m.id === 'onesearch-claude-sonnet-4-5') ||
      AI_MODELS.find((m) => m.id !== (currentModel?.id || AI_MODELS[0]?.id)) ||
      AI_MODELS[0];
    return pick;
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamA, setStreamA] = useState('');
  const [streamB, setStreamB] = useState('');
  const [doneA, setDoneA] = useState(false);
  const [doneB, setDoneB] = useState(false);
  const [rounds, setRounds] = useState<BattleRound[]>([]);
  const [mobileTab, setMobileTab] = useState<'a' | 'b'>('a');
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [arenaMode, setArenaMode] = useState<'agent' | 'text' | 'leaderboard'>('agent');
  const [statsTick, setStatsTick] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: loading ? 'auto' : 'smooth' });
  }, [rounds.length, streamA, streamB, loading]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
    }
  }, [input]);

  const handleSwapModels = () => {
    vibrate(15);
    setModelA(modelB);
    setModelB(modelA);
  };

  const handleSend = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || loading) return;
    vibrate(25);
    setInput('');
    setLoading(true);
    setStreamA('');
    setStreamB('');
    setDoneA(false);
    setDoneB(false);

    const msgs = [{ role: 'user', content: text }];
    const startTime = getNowMs();
    let resultA = '';
    let resultB = '';
    let errorA = false;
    let errorB = false;
    let timeA = 0;
    let timeB = 0;

    const pA = aiChat(
      msgs,
      (chunk) => {
        setStreamA(chunk.replace(/<think>[\s\S]*?<\/think>/g, '').trimStart());
      },
      modelA
    )
      .then((r) => {
        resultA = r.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
        timeA = Math.round(getNowMs() - startTime);
        setDoneA(true);
      })
      .catch((err: unknown) => {
        errorA = true;
        resultA = err instanceof Error ? err.message : 'Model failed to respond.';
        timeA = Math.round(getNowMs() - startTime);
        setDoneA(true);
      });

    const pB = aiChat(
      msgs,
      (chunk) => {
        setStreamB(chunk.replace(/<think>[\s\S]*?<\/think>/g, '').trimStart());
      },
      modelB
    )
      .then((r) => {
        resultB = r.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
        timeB = Math.round(getNowMs() - startTime);
        setDoneB(true);
      })
      .catch((err: unknown) => {
        errorB = true;
        resultB = err instanceof Error ? err.message : 'Model failed to respond.';
        timeB = Math.round(getNowMs() - startTime);
        setDoneB(true);
      });

    await Promise.allSettled([pA, pB]);
    setRounds((prev) => [
      ...prev,
      { prompt: text, responseA: resultA, responseB: resultB, errorA, errorB, modelA, modelB, timeA, timeB, winner: null },
    ]);
    setStreamA('');
    setStreamB('');
    setLoading(false);
  };

  const vote = (ri: number, w: 'a' | 'b' | 'tie') => {
    vibrate(30);
    if (w === 'a') setScoreA((s) => s + 1);
    else if (w === 'b') setScoreB((s) => s + 1);
    setRounds((prev) => prev.map((r, i) => (i === ri ? { ...r, winner: w } : r)));
  };

  const isLanding = rounds.length === 0 && !loading;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Toolbar header */}
      <div className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-white/[0.065] bg-[#09090C]/80 backdrop-blur-xl z-20">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
              <Swords className="w-4 h-4 text-[#A5B0FF]" />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold text-[#F4F4F6] tracking-tight">
                Model Arena
              </h1>
              <p className="text-[12px] text-[#6E6E82] tabular-nums">
                Side-by-side comparison
                {(scoreA > 0 || scoreB > 0) && (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="text-[#A5B0FF] font-mono">A {scoreA}</span>
                    <span className="mx-1 text-[#6E6E82]">–</span>
                    <span className="text-[#E2E2EC] font-mono">B {scoreB}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Arena Mode Segmented Switcher */}
            <div className="flex items-center p-0.5 rounded-full bg-[#14161D] border border-white/[0.08]">
              {(
                [
                  { id: 'agent', label: 'Agent Arena' },
                  { id: 'text', label: 'Text Battle' },
                  { id: 'leaderboard', label: 'Leaderboard' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setArenaMode(tab.id)}
                  className={cn(
                    'px-3 py-1 rounded-full text-[11.5px] font-medium transition-colors whitespace-nowrap',
                    arenaMode === tab.id
                      ? 'bg-[#6D7CFF] text-white'
                      : 'text-[#8E95A5] hover:text-[#EAEAEA]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {arenaMode === 'text' && (
              <>
                <ModelPicker model={modelA} onSelect={setModelA} side="a" />
                <button
                  type="button"
                  onClick={handleSwapModels}
                  title="Swap models"
                  aria-label="Swap models"
                  className="w-8 h-8 rounded-lg border border-white/[0.09] bg-[#15151B] hover:bg-white/[0.08] text-[#A1A1B5] hover:text-[#F4F4F6] flex items-center justify-center transition-colors"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                </button>
                <ModelPicker model={modelB} onSelect={setModelB} side="b" />
              </>
            )}
          </div>
        </div>
      </div>

      {arenaMode === 'agent' ? (
        <div className="flex-1 overflow-y-auto hide-scrollbar px-4 sm:px-6 py-5">
          <AgentArenaMode
            currentModel={currentModel}
            onStatsUpdated={() => setStatsTick((t) => t + 1)}
          />
        </div>
      ) : arenaMode === 'leaderboard' ? (
        <div className="flex-1 overflow-y-auto hide-scrollbar px-4 sm:px-6 py-5">
          <ArenaLeaderboard refreshKey={statsTick} />
        </div>
      ) : (
        <>
      {/* Main arena area */}
      <div className="flex-1 overflow-y-auto hide-scrollbar px-4 sm:px-6 py-6">
        <div className="max-w-6xl mx-auto space-y-8">
          {isLanding && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col items-center justify-center text-center py-14 sm:py-20 space-y-4"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/30 flex items-center justify-center shadow-[0_12px_32px_-12px_rgba(109,124,255,0.45)]">
                <Swords className="w-5 h-5 text-[#A5B0FF]" />
              </div>
              <h2 className="text-[clamp(1.75rem,3.4vw,2.5rem)] font-semibold tracking-[-0.025em] text-gradient-landing [text-wrap:balance]">
                Compare two models live
              </h2>
              <p className="text-[14.5px] text-[#A1A1B5] max-w-md leading-relaxed">
                Send a single prompt to both models simultaneously, inspect speed and quality, and pick the winner.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 w-full max-w-3xl">
                {STARTER_PROMPTS.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleSend(s)}
                    className="surface-glass hover:border-[#6D7CFF]/35 rounded-xl p-3.5 text-left text-[13px] text-[#C8C8DA] hover:text-[#F4F4F6] transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {rounds.map((round, ri) => (
            <motion.div
              key={ri}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="flex justify-end">
                <div className="max-w-[85%] sm:max-w-[70%] surface-glass border-[#6D7CFF]/25 text-[#F4F4F6] px-4 py-3 rounded-2xl rounded-br-md text-[14px]">
                  {round.prompt}
                </div>
              </div>

              {/* Mobile switcher */}
              <div className="flex sm:hidden gap-1.5 p-1 bg-[#0E0E12] rounded-xl border border-white/[0.07]">
                {(['a', 'b'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setMobileTab(s)}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-[12px] font-medium transition-colors truncate px-2',
                      mobileTab === s
                        ? 'bg-[#6D7CFF]/18 text-[#F4F4F6]'
                        : 'text-[#A1A1B5]'
                    )}
                  >
                    {s.toUpperCase()} · {(s === 'a' ? round.modelA : round.modelB).label.split(' ')[0]}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                <div className={cn(mobileTab !== 'a' && 'hidden sm:block')}>
                  <ResponseCard
                    content={round.responseA}
                    model={round.modelA}
                    time={round.timeA}
                    side="a"
                    isWinner={round.winner === 'a'}
                    isStreaming={false}
                    isError={round.errorA}
                  />
                </div>
                <div className={cn(mobileTab !== 'b' && 'hidden sm:block')}>
                  <ResponseCard
                    content={round.responseB}
                    model={round.modelB}
                    time={round.timeB}
                    side="b"
                    isWinner={round.winner === 'b'}
                    isStreaming={false}
                    isError={round.errorB}
                  />
                </div>
              </div>

              {round.winner === null ? (
                <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                  {[
                    { w: 'a' as const, label: 'Model A wins' },
                    { w: 'tie' as const, label: 'Tie' },
                    { w: 'b' as const, label: 'Model B wins' },
                  ].map((v) => (
                    <button
                      key={v.w}
                      type="button"
                      onClick={() => vote(ri, v.w)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12.5px] font-medium surface-glass hover:border-[#6D7CFF]/35 text-[#E2E2EC] hover:text-white transition-colors"
                    >
                      {v.w === 'tie' ? <Equal className="w-3.5 h-3.5" /> : <ThumbsUp className="w-3.5 h-3.5" />}
                      {v.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-center gap-1.5 text-[12.5px] text-[#A1A1B5]">
                  {round.winner === 'tie' ? (
                    <>
                      <Equal className="w-3.5 h-3.5" /> Marked as a tie
                    </>
                  ) : (
                    <>
                      <Trophy className="w-3.5 h-3.5 text-[#34D399]" />
                      <span>
                        {round.winner === 'a' ? round.modelA.label : round.modelB.label} won this round
                      </span>
                    </>
                  )}
                </div>
              )}
            </motion.div>
          ))}

          {loading && (
            <div className="space-y-3">
              <div className="flex sm:hidden gap-1.5 p-1 bg-[#0E0E12] rounded-xl border border-white/[0.07]">
                {(['a', 'b'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setMobileTab(s)}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-[12px] font-medium transition-colors truncate px-2',
                      mobileTab === s ? 'bg-[#6D7CFF]/18 text-[#F4F4F6]' : 'text-[#A1A1B5]'
                    )}
                  >
                    {s.toUpperCase()} · {(s === 'a' ? doneA : doneB) ? 'Done' : 'Streaming'}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                <div className={cn(mobileTab !== 'a' && 'hidden sm:block')}>
                  <ResponseCard content={streamA} model={modelA} time={0} side="a" isWinner={false} isStreaming={!doneA} />
                </div>
                <div className={cn(mobileTab !== 'b' && 'hidden sm:block')}>
                  <ResponseCard content={streamB} model={modelB} time={0} side="b" isWinner={false} isStreaming={!doneB} />
                </div>
              </div>
            </div>
          )}

          <div ref={endRef} className="h-12" />
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-white/[0.065] bg-[#09090C]/90 backdrop-blur-xl px-4 sm:px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <div className="surface-refractive iris-ring rounded-2xl flex items-end gap-2 p-2 transition-all duration-150">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Send a prompt to both models..."
              rows={1}
              className="flex-1 bg-transparent px-3 py-2 text-[14.5px] text-[#F4F4F6] placeholder:text-[#6E6E82] focus:outline-none resize-none hide-scrollbar min-h-[42px]"
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={loading || !input.trim()}
              aria-label="Run comparison"
              className={cn(
                'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors',
                input.trim() && !loading
                  ? 'bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C]'
                  : 'bg-white/[0.06] text-[#6E6E82]'
              )}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" strokeWidth={2.4} />}
            </button>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
