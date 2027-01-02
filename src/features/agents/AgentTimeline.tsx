'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Globe,
  Terminal,
  FileText,
  BarChart,
  Download,
  Check,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Zap,
  ListChecks,
  RotateCw,
  FileCode2,
} from 'lucide-react';
import { AgentStep, AgentArtifact } from '@/lib/mcp/types';
import { ThinkingAuraBar, BashToolRunner, NeuralOrb } from './AgentMotionStates';

interface AgentTimelineProps {
  steps: AgentStep[];
  artifacts?: AgentArtifact[];
  isStreaming?: boolean;
  liveStatus?: string;
}

function buildCommandPreview(step: AgentStep): string {
  const name = step.toolName || 'exec';
  const args = step.toolArgs;
  if (!args || typeof args !== 'object') return step.title || name;

  if (typeof args.path === 'string' && args.path) {
    if (name === 'write_file' && typeof args.bytes === 'number') {
      return `${name} ${args.path} (${args.bytes}b)`;
    }
    return `${name} ${args.path}`;
  }
  if (typeof args.repo === 'string' && args.repo) {
    const sub = typeof args.path === 'string' && args.path ? `/${args.path}` : '';
    return `${name} ${args.repo}${sub}`;
  }
  if (typeof args.query === 'string' && args.query) {
    return `${name} "${args.query.slice(0, 42)}"`;
  }
  if (typeof args.url === 'string' && args.url) {
    return `${name} ${args.url.slice(0, 46)}`;
  }
  if (typeof args.command === 'string' && args.command) {
    return args.command.slice(0, 54);
  }
  if (typeof args.code === 'string' && args.code) {
    const firstLine = args.code.split('\n').find((l) => l.trim().length > 0)?.trim() || '';
    return `${name} ${firstLine.slice(0, 44)}`;
  }
  return step.title || name;
}

export const AgentTimeline: React.FC<AgentTimelineProps> = ({
  steps,
  artifacts = [],
  isStreaming = false,
  liveStatus,
}) => {
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});
  const [isGroupCollapsed, setIsGroupCollapsed] = useState(false);

  const toggleStep = (id: string, currentlyExpanded: boolean) => {
    setExpandedStepIds((prev) => ({ ...prev, [id]: !currentlyExpanded }));
  };

  const getGlyph = (toolName?: string, type?: string) => {
    if (type === 'plan') return <ListChecks className="w-3.5 h-3.5 text-[#9AA6FF]" strokeWidth={1.85} />;
    if (type === 'retry') return <RotateCw className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.9} />;
    if (type === 'thought') return <Sparkles className="w-3.5 h-3.5 text-[#A5B0FF]" strokeWidth={1.85} />;

    switch (toolName) {
      case 'web_search':
        return <Globe className="w-3.5 h-3.5 text-sky-400" strokeWidth={1.85} />;
      case 'code_interpreter':
        return <Terminal className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.85} />;
      case 'fetch_web_page':
        return <FileText className="w-3.5 h-3.5 text-indigo-400" strokeWidth={1.85} />;
      case 'data_visualizer':
        return <BarChart className="w-3.5 h-3.5 text-pink-400" strokeWidth={1.85} />;
      case 'file_generator':
        return <Download className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.85} />;
      case 'read_file':
      case 'write_file':
      case 'patch_file':
      case 'delete_file':
      case 'list_files':
        return <FileCode2 className="w-3.5 h-3.5 text-[#9AA6FF]" strokeWidth={1.85} />;
      default:
        return <Zap className="w-3.5 h-3.5 text-[#A5B0FF]" strokeWidth={1.85} />;
    }
  };

  const visibleSteps = (steps || []).filter((s) => s.type !== 'answer');
  const totalToolMs = visibleSteps
    .filter((s) => s.type === 'tool_call')
    .reduce((acc, s) => acc + (s.durationMs || 0), 0);

  if (visibleSteps.length === 0) {
    if (isStreaming) {
      return (
        <div className="mb-3 w-full">
          <ThinkingAuraBar
            label={liveStatus || undefined}
            phases={[
              'Reasoning through request',
              'Drafting execution plan',
              'Preparing tool actions',
            ]}
            active
            showTimer
          />
        </div>
      );
    }
    return null;
  }

  return (
    <div className="mb-3 w-full rounded-2xl bg-[#101218]/75 border border-white/[0.06] overflow-hidden">
      {/* Compact Claude-style Header Row */}
      <button
        type="button"
        onClick={() => !isStreaming && setIsGroupCollapsed((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
          isStreaming ? 'cursor-default' : 'hover:bg-white/[0.03] cursor-pointer'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <NeuralOrb active={isStreaming} size="sm" />
          <span
            className={`text-[12px] font-medium truncate ${
              isStreaming ? 'shimmer-text-2027' : 'text-[#B6BCC8]'
            }`}
          >
            {isStreaming
              ? liveStatus || 'Executing live trace…'
              : `Completed ${visibleSteps.length} step${visibleSteps.length === 1 ? '' : 's'}`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isStreaming && totalToolMs > 0 && (
            <span className="hidden sm:inline font-mono text-[10.5px] text-[#8E95A5] tabular-nums">
              {totalToolMs}ms tools
            </span>
          )}
          <span className="font-mono text-[10.5px] text-[#8E95A5] tabular-nums">
            {visibleSteps.length}
          </span>
          {!isStreaming && (
            isGroupCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5 text-[#8E95A5]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[#8E95A5]" />
            )
          )}
        </div>
      </button>

      {/* Vertical Hairline Timeline Thread */}
      <AnimatePresence initial={false}>
        {(!isGroupCollapsed || isStreaming) && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-white/[0.05] px-2.5 sm:px-3 py-2.5"
          >
            <div className="relative pl-3 border-l border-white/[0.08] space-y-2">
              {visibleSteps.map((step, idx) => {
                const isPlan = step.type === 'plan' && step.planItems && step.planItems.length > 0;
                const isToolCall = step.type === 'tool_call';
                const isRunningStep = step.status === 'running';
                // Auto-expand currently running step or plan so users see real-time work immediately
                const isExpanded =
                  step.id in expandedStepIds
                    ? expandedStepIds[step.id]
                    : isPlan || isRunningStep;
                const hasDetails = Boolean(step.content || step.toolArgs || step.toolResult || isPlan);

                if (isToolCall) {
                  const runnerStatus = isRunningStep
                    ? 'running'
                    : step.status === 'failed'
                      ? 'failed'
                      : 'completed';
                  return (
                    <div key={step.id || idx} className="relative">
                      {/* Minimal thread dot */}
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[16px] top-3 h-2 w-2 rounded-full ${
                          isRunningStep
                            ? 'bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.85)]'
                            : step.status === 'failed'
                              ? 'bg-rose-400'
                              : 'bg-emerald-400'
                        }`}
                      />
                      <BashToolRunner
                        toolName={step.toolName}
                        title={step.title}
                        commandPreview={buildCommandPreview(step)}
                        status={runnerStatus}
                        durationMs={step.durationMs}
                        hasDetails={hasDetails}
                        isExpanded={isExpanded}
                        onToggle={() => toggleStep(step.id, isExpanded)}
                      >
                        <div className="px-2.5 sm:px-3 pb-2.5 pt-2 text-xs space-y-2">
                          {step.toolArgs && Object.keys(step.toolArgs).length > 0 && (
                            <div>
                              <div className="text-[10px] font-mono uppercase tracking-wider text-[#8E95A5] mb-1">
                                Input
                              </div>
                              <pre className="p-2 rounded-lg bg-[#050608] border border-white/[0.05] overflow-x-auto text-cyan-200/85 text-[10.5px] sm:text-[11px] max-h-40">
                                {JSON.stringify(step.toolArgs, null, 2)}
                              </pre>
                            </div>
                          )}

                          {step.toolResult !== undefined && (
                            <div>
                              <div className="text-[10px] font-mono uppercase tracking-wider text-[#8E95A5] mb-1">
                                Output
                              </div>
                              <pre className="p-2 rounded-lg bg-[#050608] border border-white/[0.05] overflow-x-auto text-emerald-300/90 text-[10.5px] sm:text-[11px] max-h-48">
                                {JSON.stringify(step.toolResult, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      </BashToolRunner>
                    </div>
                  );
                }

                return (
                  <div key={step.id || idx} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[15.5px] top-2.5 h-1.5 w-1.5 rounded-full ${
                        step.type === 'retry'
                          ? 'bg-amber-400'
                          : step.status === 'failed'
                            ? 'bg-rose-400'
                            : 'bg-[#8491FF]/80'
                      }`}
                    />
                    <div className="rounded-xl transition-colors hover:bg-white/[0.025]">
                      <button
                        type="button"
                        onClick={() => hasDetails && !isPlan && toggleStep(step.id, isExpanded)}
                        className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left ${
                          hasDetails && !isPlan ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 flex items-center justify-center">
                            {isRunningStep ? (
                              <NeuralOrb active size="sm" />
                            ) : (
                              getGlyph(step.toolName, step.type)
                            )}
                          </span>
                          <span
                            className={`text-[12px] font-medium truncate ${
                              isRunningStep ? 'shimmer-text-2027' : 'text-[#DFE3EC]'
                            }`}
                          >
                            {step.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {step.durationMs !== undefined && (
                            <span className="text-[10.5px] text-[#8E95A5] font-mono tabular-nums">
                              {step.durationMs}ms
                            </span>
                          )}
                          {step.status === 'completed' && step.type !== 'retry' && (
                            <Check className="w-3 h-3 text-emerald-400" strokeWidth={2.6} />
                          )}
                          {step.status === 'failed' && (
                            <AlertCircle className="w-3 h-3 text-rose-400" />
                          )}
                          {hasDetails && !isPlan && (
                            isExpanded ? (
                              <ChevronDown className="w-3 h-3 text-[#8E95A5]" />
                            ) : (
                              <ChevronRight className="w-3 h-3 text-[#8E95A5]" />
                            )
                          )}
                        </div>
                      </button>

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                            className="overflow-hidden"
                          >
                            <div className="pl-6 pr-2 pb-2 pt-0.5 text-[11.5px] space-y-1.5">
                              {isPlan && (
                                <ul className="space-y-1">
                                  {step.planItems!.map((item, pIdx) => (
                                    <li key={pIdx} className="flex items-start gap-2 text-[#B6BCC8]">
                                      <span className="font-mono text-[10px] text-[#8491FF] mt-0.5 tabular-nums">
                                        {String(pIdx + 1).padStart(2, '0')}
                                      </span>
                                      <span className="leading-snug">{item}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {step.content && (
                                <p className="text-[#9FA6B5] leading-relaxed whitespace-pre-wrap">
                                  {step.content}
                                </p>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                );
              })}

              {/* Always-visible Claude-style live active step row while streaming */}
              {isStreaming && (
                <div className="relative pt-0.5">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[16px] top-2.5 h-2 w-2 rounded-full bg-[#8491FF] shadow-[0_0_8px_rgba(109,124,255,0.9)] animate-pulse"
                  />
                  <div className="px-2 py-1">
                    <ThinkingAuraBar
                      compact
                      active
                      label={liveStatus || undefined}
                      phases={[
                        'Analyzing tool output',
                        'Verifying results',
                        'Composing next step',
                      ]}
                      showTimer
                    />
                  </div>
                </div>
              )}
            </div>

            {artifacts.length > 0 && (
              <div className="mt-2.5 pt-2.5 border-t border-white/[0.05] space-y-1.5">
                <div className="text-[11px] font-medium text-[#B6BCC8] flex items-center gap-1.5 px-1">
                  <Download className="w-3 h-3 text-emerald-400" />
                  <span>Artifacts ({artifacts.length})</span>
                </div>
                {artifacts.map((art) => (
                  <div
                    key={art.id}
                    className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#161922] text-xs gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileCode2 className="w-3.5 h-3.5 text-[#9AA6FF] shrink-0" />
                      <span className="text-[#EAEAEA] font-medium truncate">{art.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([art.content], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = art.title.split('/').pop() || 'artifact.txt';
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="shrink-0 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#EAEAEA] text-[11px] font-medium transition-colors"
                    >
                      Save
                    </button>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
