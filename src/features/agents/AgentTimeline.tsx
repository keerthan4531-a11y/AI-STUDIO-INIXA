'use client';

import React, { useState } from 'react';
import {
  Globe,
  Terminal,
  FileText,
  BarChart,
  Download,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  BrainCircuit,
  Sparkles,
  Zap,
  ListChecks,
  RefreshCw,
  FileCode2,
} from 'lucide-react';
import { AgentStep, AgentArtifact } from '@/lib/mcp/types';
import { ThinkingAuraBar, BashToolRunner, NeuralOrb } from './AgentMotionStates';

interface AgentTimelineProps {
  steps: AgentStep[];
  artifacts?: AgentArtifact[];
  isStreaming?: boolean;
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
    const firstLine = args.code.split('\n')[0]?.trim() || '';
    return `${name} ${firstLine.slice(0, 38)}`;
  }
  return step.title || name;
}

export const AgentTimeline: React.FC<AgentTimelineProps> = ({
  steps,
  artifacts = [],
  isStreaming = false,
}) => {
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});

  const toggleStep = (id: string) => {
    setExpandedStepIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getStepIcon = (toolName?: string, type?: string) => {
    if (type === 'plan') return <ListChecks className="w-3.5 h-3.5 text-[#8491FF]" />;
    if (type === 'retry') return <RefreshCw className="w-3.5 h-3.5 text-amber-400" />;
    if (type === 'thought') return <BrainCircuit className="w-3.5 h-3.5 text-[#A5B0FF]" />;
    if (type === 'answer') return <Sparkles className="w-3.5 h-3.5 text-emerald-400" />;

    switch (toolName) {
      case 'web_search':
        return <Globe className="w-3.5 h-3.5 text-sky-400" />;
      case 'code_interpreter':
        return <Terminal className="w-3.5 h-3.5 text-amber-400" />;
      case 'fetch_web_page':
        return <FileText className="w-3.5 h-3.5 text-indigo-400" />;
      case 'data_visualizer':
        return <BarChart className="w-3.5 h-3.5 text-pink-400" />;
      case 'file_generator':
        return <Download className="w-3.5 h-3.5 text-emerald-400" />;
      case 'read_file':
      case 'write_file':
      case 'patch_file':
      case 'delete_file':
      case 'list_files':
        return <FileCode2 className="w-3.5 h-3.5 text-[#8491FF]" />;
      default:
        return <Zap className="w-3.5 h-3.5 text-[#A5B0FF]" />;
    }
  };

  if (!steps || steps.length === 0) {
    if (isStreaming) {
      return (
        <div className="mb-3">
          <ThinkingAuraBar
            phases={[
              'Reasoning through request',
              'Planning workspace edits',
              'Preparing tool actions',
            ]}
            active
          />
        </div>
      );
    }
    return null;
  }

  const visibleSteps = steps.filter((s) => s.type !== 'answer');
  if (visibleSteps.length === 0 && !isStreaming && artifacts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2 mb-3 w-full">
      <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[#8E95A5]">
        <div className="flex items-center gap-1.5">
          <NeuralOrb active={isStreaming} size="sm" />
          <span className={isStreaming ? 'shimmer-text-2027' : ''}>
            {isStreaming ? 'Executing trace' : 'Agent Execution Trace'}
          </span>
        </div>
        <span className="font-mono text-[10.5px] tabular-nums">{visibleSteps.length} steps</span>
      </div>

      <div className="space-y-1.5">
        {visibleSteps.map((step, idx) => {
          const isPlan = step.type === 'plan' && step.planItems && step.planItems.length > 0;
          const isToolCall = step.type === 'tool_call';
          const isExpanded = isPlan ? true : (expandedStepIds[step.id] ?? false);
          const hasDetails = Boolean(step.content || step.toolArgs || step.toolResult || isPlan);

          // 2027 Obsidian Terminal Runner for all Bash / Tool / File steps
          if (isToolCall) {
            const runnerStatus =
              step.status === 'running'
                ? 'running'
                : step.status === 'failed'
                  ? 'failed'
                  : 'completed';
            return (
              <BashToolRunner
                key={step.id || idx}
                toolName={step.toolName}
                title={step.title}
                commandPreview={buildCommandPreview(step)}
                status={runnerStatus}
                durationMs={step.durationMs}
                hasDetails={hasDetails}
                isExpanded={isExpanded}
                onToggle={() => toggleStep(step.id)}
              >
                <div className="px-3 pb-3 pt-2 text-xs space-y-2">
                  {step.toolArgs && Object.keys(step.toolArgs).length > 0 && (
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#8E95A5] mb-1">
                        Args
                      </div>
                      <pre className="p-2 rounded-lg bg-[#050608] border border-white/[0.05] overflow-x-auto text-cyan-200/85 text-[11px]">
                        {JSON.stringify(step.toolArgs, null, 2)}
                      </pre>
                    </div>
                  )}

                  {step.toolResult !== undefined && (
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#8E95A5] mb-1">
                        Stdout
                      </div>
                      <pre className="p-2 rounded-lg bg-[#050608] border border-white/[0.05] overflow-x-auto text-emerald-300/90 text-[11px] max-h-48 overflow-y-auto">
                        {JSON.stringify(step.toolResult, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </BashToolRunner>
            );
          }

          return (
            <div
              key={step.id || idx}
              className="rounded-xl bg-[#14161D]/90 border border-white/[0.06] overflow-hidden transition-colors hover:border-white/[0.11]"
            >
              <button
                type="button"
                onClick={() => hasDetails && !isPlan && toggleStep(step.id)}
                className={`w-full flex items-center justify-between p-2.5 text-left text-xs ${
                  hasDetails && !isPlan ? 'hover:bg-white/[0.03] cursor-pointer' : 'cursor-default'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-[#1B1E28] flex items-center justify-center shrink-0">
                    {step.type === 'thought' && step.status === 'running' ? (
                      <NeuralOrb active size="sm" />
                    ) : (
                      getStepIcon(step.toolName, step.type)
                    )}
                  </div>
                  <span
                    className={`font-medium truncate ${
                      step.status === 'running' && step.type === 'thought'
                        ? 'shimmer-text-2027'
                        : 'text-[#EAEAEA]'
                    }`}
                  >
                    {step.title}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-2">
                  {step.durationMs !== undefined && (
                    <span className="text-[10.5px] text-[#8E95A5] font-mono tabular-nums">
                      {step.durationMs}ms
                    </span>
                  )}

                  {step.status === 'running' && <NeuralOrb active size="sm" />}
                  {step.status === 'completed' && step.type !== 'retry' && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  {step.status === 'failed' && (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                  )}

                  {hasDetails && !isPlan && (
                    isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#8E95A5]" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#8E95A5]" />
                    )
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="px-3 pb-3 pt-1.5 border-t border-white/[0.05] text-xs space-y-2 bg-[#0F1117]">
                  {isPlan && (
                    <ul className="space-y-1.5">
                      {step.planItems!.map((item, pIdx) => (
                        <li key={pIdx} className="flex items-start gap-2 text-[#B6BCC8]">
                          <span className="font-mono text-[10.5px] text-[#8491FF] mt-0.5 tabular-nums">
                            {String(pIdx + 1).padStart(2, '0')}
                          </span>
                          <span className="leading-snug">{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {step.content && (
                    <div className="text-[#B6BCC8] leading-relaxed whitespace-pre-wrap text-xs bg-[#14161D] p-2.5 rounded-lg">
                      {step.content}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {isStreaming && steps.length > 0 && steps[steps.length - 1]?.status !== 'running' && (
        <ThinkingAuraBar
          compact
          active
          phases={['Analyzing tool output', 'Planning next edit', 'Finalizing changes']}
        />
      )}

      {artifacts.length > 0 && (
        <div className="mt-2.5 p-2.5 rounded-xl bg-[#14161D] border border-white/[0.06]">
          <div className="text-[11px] font-medium text-[#EAEAEA] mb-2 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Artifacts ({artifacts.length})</span>
          </div>
          <div className="space-y-1.5">
            {artifacts.map((art) => (
              <div
                key={art.id}
                className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#1B1E28] text-xs"
              >
                <div className="flex items-center gap-2 truncate">
                  <FileCode2 className="w-3.5 h-3.5 text-[#8491FF] shrink-0" />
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
                  className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#EAEAEA] text-[11px] font-medium transition-colors"
                >
                  Save
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
