'use client';

import React, { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  ThumbsUp,
  ThumbsDown,
  Wrench,
  RefreshCw,
  Clock,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { cn } from '@/components/common/GlassCard';
import { setTraceFeedback, type AgentRunTrace } from '@/lib/arena/telemetry';

interface CausalTraceCardProps {
  trace: AgentRunTrace;
  compact?: boolean;
  onFeedbackChange?: (feedback: 'up' | 'down' | null) => void;
}

const SPAN_BAR_COLORS: Record<AgentRunTrace['spans'][number]['kind'], string> = {
  plan: 'bg-sky-400/80',
  thought: 'bg-indigo-400/75',
  tool_call: 'bg-[#6D7CFF]',
  tool_result: 'bg-emerald-400/80',
  retry: 'bg-amber-400',
  answer: 'bg-emerald-400',
  error: 'bg-rose-400',
};

export function CausalTraceCard({
  trace,
  compact = false,
  onFeedbackChange,
}: CausalTraceCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(trace.feedback);

  const handleVote = (value: 'up' | 'down') => {
    const next = feedback === value ? null : value;
    setFeedback(next);
    setTraceFeedback(trace.id, next);
    onFeedbackChange?.(next);
  };

  const totalMs = Math.max(trace.durationMs, 1);

  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#14161D]/90 overflow-hidden">
      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3 text-[#8E95A5] font-mono tabular-nums">
          <span className="inline-flex items-center gap-1 text-[#EAEAEA]/90">
            <Layers className="w-3 h-3 text-[#8E95A5]" />
            {trace.stepsCount} step{trace.stepsCount === 1 ? '' : 's'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Wrench className="w-3 h-3 text-[#9AA6FF]" />
            {trace.toolCallsCount} tool{trace.toolCallsCount === 1 ? '' : 's'}
          </span>
          {trace.retriesCount > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-300">
              <RefreshCw className="w-3 h-3" />
              {trace.retriesCount} heal{trace.retriesCount === 1 ? '' : 's'}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-[#8E95A5]" />
            {(trace.durationMs / 1000).toFixed(1)}s
          </span>
          {trace.hallucinatedToolsCount > 0 && (
            <span className="inline-flex items-center gap-1 text-rose-300">
              <AlertTriangle className="w-3 h-3" />
              {trace.hallucinatedToolsCount} hallucinated
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleVote('up')}
            aria-label="Thumbs up"
            className={cn(
              'p-1.5 rounded-lg transition-colors',
              feedback === 'up'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-[#8E95A5] hover:bg-white/[0.06] hover:text-[#EAEAEA]'
            )}
          >
            <ThumbsUp className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => handleVote('down')}
            aria-label="Thumbs down"
            className={cn(
              'p-1.5 rounded-lg transition-colors',
              feedback === 'down'
                ? 'bg-rose-500/20 text-rose-300'
                : 'text-[#8E95A5] hover:bg-white/[0.06] hover:text-[#EAEAEA]'
            )}
          >
            <ThumbsDown className="w-3 h-3" />
          </button>
          {!compact && trace.spans.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="ml-1 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-sans text-[#8E95A5] hover:bg-white/[0.06] hover:text-[#EAEAEA] transition-colors"
            >
              <Activity className="w-3 h-3" />
              Trace
              {expanded ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          )}
          {compact && trace.spans.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              aria-label="Toggle causal trace waterfall"
              className="p-1.5 rounded-lg text-[#8E95A5] hover:bg-white/[0.06] hover:text-[#EAEAEA] transition-colors"
            >
              <Activity className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Causal Span Waterfall */}
      {expanded && trace.spans.length > 0 && (
        <div className="border-t border-white/[0.06] bg-[#0E1016] px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8E95A5]/70">
            <span>Causal span timeline</span>
            <span>0ms → {totalMs}ms</span>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {trace.spans.map((span) => {
              const leftPct = Math.min(92, (span.offsetMs / totalMs) * 100);
              const widthPct = Math.max(4, Math.min(100 - leftPct, (span.durationMs / totalMs) * 100));
              const barColor =
                span.status === 'failed'
                  ? 'bg-rose-400'
                  : SPAN_BAR_COLORS[span.kind] || 'bg-[#6D7CFF]';
              return (
                <div key={span.id} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="truncate font-mono text-[#EAEAEA]/85">
                      <span className="text-[#8E95A5] mr-1.5">{span.kind}</span>
                      {span.label}
                    </span>
                    <span className="shrink-0 font-mono text-[#8E95A5] tabular-nums">
                      {span.durationMs}ms
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.05] overflow-hidden relative">
                    <div
                      className={cn('h-full rounded-full', barColor)}
                      style={{ marginLeft: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  {span.detail && (
                    <div className="truncate text-[10px] text-[#8E95A5]/80 font-mono pl-1">
                      {span.detail}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
