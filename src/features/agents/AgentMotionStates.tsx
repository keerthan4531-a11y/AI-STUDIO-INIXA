'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';

/**
 * 2027 Orbital Neural Halo + Liquid Shimmer Thinking Indicator
 * Uses GPU-composited transform/opacity/background-position only.
 * Zero Date.now()/Math.random() calls during render for strict React purity.
 */
interface ThinkingAuraBarProps {
  label?: string;
  sublabel?: string;
  phases?: string[];
  active?: boolean;
  showTimer?: boolean;
  compact?: boolean;
  children?: React.ReactNode;
}

const DEFAULT_PHASES = [
  'Reasoning through context',
  'Planning execution path',
  'Synthesizing response',
];

export const NeuralOrb: React.FC<{ active?: boolean; size?: 'sm' | 'md' }> = ({
  active = true,
  size = 'md',
}) => {
  const outer = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const core = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';

  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${outer}`} aria-hidden="true">
      {active ? (
        <>
          <span
            className="absolute inset-0 rounded-full neural-halo-spin"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0deg, rgba(109,124,255,0.95) 95deg, rgba(165,176,255,0.35) 170deg, transparent 220deg)',
              WebkitMask:
                'radial-gradient(farthest-side, transparent calc(100% - 1.75px), #000 calc(100% - 1.25px))',
              mask:
                'radial-gradient(farthest-side, transparent calc(100% - 1.75px), #000 calc(100% - 1.25px))',
            }}
          />
          <span
            className="absolute inset-[3px] rounded-full neural-halo-spin-reverse opacity-70"
            style={{
              background:
                'conic-gradient(from 180deg, transparent 0deg, rgba(125,211,252,0.85) 100deg, transparent 200deg)',
              WebkitMask:
                'radial-gradient(farthest-side, transparent calc(100% - 1.2px), #000 calc(100% - 0.8px))',
              mask:
                'radial-gradient(farthest-side, transparent calc(100% - 1.2px), #000 calc(100% - 0.8px))',
            }}
          />
          <span
            className={`${core} rounded-full bg-[#A5B0FF] neural-core-pulse shadow-[0_0_10px_rgba(109,124,255,0.85)]`}
          />
        </>
      ) : (
        <span className={`${core} rounded-full bg-[#6D7CFF]/60`} />
      )}
    </span>
  );
};

export const ThinkingAuraBar: React.FC<ThinkingAuraBarProps> = ({
  label,
  sublabel,
  phases = DEFAULT_PHASES,
  active = true,
  showTimer = true,
  compact = false,
  children,
}) => {
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      setTicks((t) => t + 1);
    }, 100);
    return () => clearInterval(id);
  }, [active]);

  const elapsedSec = (ticks / 10).toFixed(1);
  const phaseIndex = Math.floor(ticks / 28) % phases.length;
  const displayLabel = label || phases[phaseIndex];

  if (compact) {
    return (
      <div className="inline-flex items-center gap-2">
        <NeuralOrb active={active} size="sm" />
        <span className={active ? 'text-[12.5px] font-medium shimmer-text-2027' : 'text-[12.5px] text-[#8E95A5]'}>
          {displayLabel}
        </span>
        {showTimer && active && (
          <span className="font-mono text-[10.5px] text-[#8E95A5]/80 tabular-nums">
            {elapsedSec}s
          </span>
        )}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden rounded-2xl bg-[#11131A]/90 border border-white/[0.07] border-t-white/[0.13] px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
    >
      {/* Subtle ambient top iris glow */}
      {active && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-8 left-6 h-16 w-48 rounded-full bg-[#6D7CFF]/15 blur-2xl"
        />
      )}

      <div className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <NeuralOrb active={active} size="md" />
          <div className="min-w-0 flex flex-col">
            <AnimatePresence mode="wait">
              <motion.span
                key={displayLabel}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className={
                  active
                    ? 'text-[12.5px] font-medium tracking-[-0.01em] shimmer-text-2027 truncate'
                    : 'text-[12.5px] font-medium text-[#B6BCC8] truncate'
                }
              >
                {displayLabel}
              </motion.span>
            </AnimatePresence>
            {sublabel && (
              <span className="text-[11px] text-[#8E95A5] truncate mt-0.5">{sublabel}</span>
            )}
          </div>
        </div>

        {showTimer && (
          <span className="shrink-0 font-mono text-[10.5px] text-[#8E95A5] tabular-nums bg-white/[0.03] px-2 py-0.5 rounded-full border border-white/[0.05]">
            {elapsedSec}s
          </span>
        )}
      </div>

      {children && <div className="relative mt-2.5 pt-2.5 border-t border-white/[0.05]">{children}</div>}
    </motion.div>
  );
};

/**
 * 2027 Obsidian Terminal / Bash & Tool Execution Runner
 * Visually distinct from ThinkingAuraBar: monospace prompt, emerald/cyan scanline sweep,
 * crisp blinking block cursor, and animated bottom progress rail.
 */
interface BashToolRunnerProps {
  toolName?: string;
  title: string;
  commandPreview: string;
  status: 'running' | 'completed' | 'failed';
  durationMs?: number;
  hasDetails?: boolean;
  isExpanded?: boolean;
  onToggle?: () => void;
  children?: React.ReactNode;
}

export const BashToolRunner: React.FC<BashToolRunnerProps> = ({
  toolName,
  title,
  commandPreview,
  status,
  durationMs,
  hasDetails = false,
  isExpanded = false,
  onToggle,
  children,
}) => {
  const isRunning = status === 'running';
  const isFailed = status === 'failed';
  const isFileTool =
    toolName === 'write_file' ||
    toolName === 'patch_file' ||
    toolName === 'read_file' ||
    toolName === 'delete_file' ||
    toolName === 'list_files';

  const promptColor = isFailed
    ? 'text-rose-400'
    : isRunning
      ? 'text-cyan-300'
      : isFileTool
        ? 'text-[#8491FF]'
        : 'text-emerald-400';

  const railGradient = isFailed
    ? 'from-transparent via-rose-400/70 to-transparent'
    : isFileTool
      ? 'from-transparent via-[#6D7CFF]/85 to-transparent'
      : 'from-transparent via-emerald-400/80 to-transparent';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={`relative overflow-hidden rounded-xl border transition-colors ${
        isRunning
          ? 'bg-[#0C0F14] border-cyan-400/25 border-t-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_8px_24px_-12px_rgba(34,211,238,0.22)]'
          : isFailed
            ? 'bg-[#120D10] border-rose-500/25'
            : 'bg-[#0D1016] border-white/[0.07] hover:border-white/[0.13]'
      }`}
    >
      {/* Translucent scanline sweep beam while executing */}
      {isRunning && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 terminal-scanline bg-gradient-to-r from-transparent via-cyan-400/[0.09] to-transparent"
        />
      )}

      <button
        type="button"
        onClick={() => hasDetails && onToggle?.()}
        className={`relative w-full flex items-center justify-between gap-2 px-3 py-2 text-left ${
          hasDetails ? 'cursor-pointer hover:bg-white/[0.025]' : 'cursor-default'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 font-mono text-[11.5px]">
          <span className={`shrink-0 font-semibold select-none ${promptColor}`}>
            {isFileTool ? '>' : '$'}
          </span>
          <span className="truncate text-[#E6E9F0]">{commandPreview || title}</span>
          {isRunning && (
            <span
              aria-hidden="true"
              className="inline-block h-3.5 w-[7px] bg-cyan-300/90 terminal-cursor-blink shrink-0 rounded-[1px]"
            />
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {durationMs !== undefined && !isRunning && (
            <span className="font-mono text-[10px] text-[#8E95A5] tabular-nums">
              {durationMs}ms
            </span>
          )}

          {isRunning ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300/90">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-ping" />
              run
            </span>
          ) : isFailed ? (
            <span className="w-4 h-4 rounded-full bg-rose-500/15 flex items-center justify-center">
              <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
            </span>
          ) : (
            <span className="w-4 h-4 rounded-full bg-emerald-500/15 flex items-center justify-center">
              <Check className="w-2.5 h-2.5 text-emerald-400" strokeWidth={2.8} />
            </span>
          )}

          {hasDetails && (
            isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#8E95A5]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#8E95A5]" />
            )
          )}
        </div>
      </button>

      {/* Bottom animated execution rail while running */}
      {isRunning && (
        <div className="relative h-[1.5px] w-full overflow-hidden bg-white/[0.04]">
          <div className={`h-full w-1/2 terminal-rail-slide bg-gradient-to-r ${railGradient}`} />
        </div>
      )}

      <AnimatePresence initial={false}>
        {isExpanded && children && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-white/[0.06] bg-[#090B0F]"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
