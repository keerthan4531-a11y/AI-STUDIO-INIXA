"use client";
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, ChevronDown, ChevronRight } from 'lucide-react';
import { NeuralOrb } from '../agents/AgentMotionStates';

interface DeepThinkPanelProps {
  thinkingContent: string;
  isThinking: boolean;
  modelName: string;
}

export function DeepThinkPanel({ thinkingContent, isThinking, modelName }: DeepThinkPanelProps) {
  const [userExpanded, setUserExpanded] = useState<boolean | null>(null);
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    if (!isThinking) return;
    const id = setInterval(() => {
      setTicks((t) => t + 1);
    }, 100);
    return () => clearInterval(id);
  }, [isThinking]);

  const expanded = userExpanded ?? isThinking;
  const elapsedSec = (ticks / 10).toFixed(1);
  const cleanPreview = thinkingContent
    ? thinkingContent.replace(/<[^>]*>?/gm, '').split('\n').find((l) => l.trim().length > 0)?.slice(0, 64)
    : '';
  const shortModel = modelName ? modelName.split(' (')[0] : 'Model';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="relative mb-3 overflow-hidden rounded-2xl bg-[#11131A]/90 border border-white/[0.07] border-t-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
    >
      {isThinking && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-8 left-4 h-16 w-48 rounded-full bg-[#6D7CFF]/15 blur-2xl"
        />
      )}

      <button
        type="button"
        onClick={() => setUserExpanded(!expanded)}
        className="relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.025] transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <NeuralOrb active={isThinking} size="md" />
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={
                isThinking
                  ? 'text-[12.5px] font-medium shimmer-text-2027 whitespace-nowrap'
                  : 'text-[12.5px] font-medium text-[#B6BCC8] whitespace-nowrap'
              }
            >
              {isThinking ? `Thinking · ${shortModel}` : `Thought process`}
            </span>
            {!expanded && cleanPreview && (
              <span className="hidden sm:inline text-[11.5px] text-[#8E95A5] truncate max-w-[260px]">
                — {cleanPreview}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {ticks > 0 && (
            <span className="font-mono text-[10.5px] text-[#8E95A5] tabular-nums bg-white/[0.03] px-2 py-0.5 rounded-full border border-white/[0.05]">
              {elapsedSec}s
            </span>
          )}
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-[#8E95A5]" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[#8E95A5]" />
          )}
        </div>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-white/[0.05] bg-[#0C0E14]"
          >
            <div className="px-3.5 py-2.5 text-[12px] leading-relaxed text-[#B6BCC8] whitespace-pre-wrap max-h-56 overflow-y-auto scrollbar-thin">
              {thinkingContent ? (
                <>
                  {thinkingContent}
                  {isThinking && (
                    <span className="inline-block w-[6px] h-3.5 ml-1 bg-[#8491FF] align-middle rounded-[1px] terminal-cursor-blink" />
                  )}
                </>
              ) : (
                <span className="shimmer-text-2027 text-[12px]">
                  Initializing reasoning trace…
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// Deep Think toggle button for the input area
export function DeepThinkToggle({
  enabled,
  onToggle,
  visible,
}: {
  enabled: boolean;
  onToggle: () => void;
  visible: boolean;
}) {
  if (!visible) return null;

  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      onClick={onToggle}
      className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all border ${
        enabled
          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.15)]'
          : 'bg-white/[0.03] border-white/10 text-white/30 hover:text-white/60 hover:bg-white/[0.06]'
      }`}
    >
      <Brain className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">Deep Think</span>
    </motion.button>
  );
}

// Check if a model supports deep thinking
export function isDeepThinkModel(modelId: string): boolean {
  const deepThinkIds = [
    'llm7-o1-preview',
    'llm7-gemini31-deep',
    'poll-deepseek-v3',
    'llm7-deepseek-v3',
    'puter-glm-51',
    'auto-kimi-k2.5',
    'auto-smart-chat',
  ];

  const id = modelId.toLowerCase();

  return (
    deepThinkIds.includes(modelId) ||
    id.includes('deepthink') ||
    id.includes('o1') ||
    id.includes('reasoning') ||
    id.includes('deepseek') ||
    id.includes('qwen') ||
    id.includes('kimi') ||
    id.includes('glm') ||
    id.includes('gemma') ||
    id.includes('thinking') ||
    id.includes('devstral') ||
    id.includes('nemotron') ||
    id.includes('bunny') ||
    id.includes('spacebunny') ||
    id.includes('poolside') ||
    id.includes('laguna') ||
    id.includes('oxalpha') ||
    id.includes('ox-alpha')
  );
}
