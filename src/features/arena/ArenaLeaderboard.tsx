'use client';

import React, { useMemo, useState } from 'react';
import {
  Trophy,
  Activity,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/components/common/GlassCard';
import { getArenaLeaderboard, resetArenaStats } from '@/lib/arena/elo';
import { getModelHealthStats, resetTelemetryStats } from '@/lib/arena/telemetry';

interface ArenaLeaderboardProps {
  refreshKey: number;
  onSelectRecommendedModel?: (modelId: string) => void;
}

const STATUS_STYLES = {
  optimal: {
    label: 'Optimal',
    className: 'bg-emerald-500/15 text-emerald-300',
    icon: CheckCircle2,
  },
  slow: {
    label: 'Slow',
    className: 'bg-amber-500/15 text-amber-300',
    icon: Clock,
  },
  degraded: {
    label: 'Unreliable',
    className: 'bg-rose-500/15 text-rose-300',
    icon: AlertTriangle,
  },
  insufficient: {
    label: 'Pending',
    className: 'bg-white/[0.06] text-[#8E95A5]',
    icon: Activity,
  },
} as const;

export function ArenaLeaderboard({
  refreshKey,
  onSelectRecommendedModel,
}: ArenaLeaderboardProps) {
  const [localResetTick, setLocalResetTick] = useState(0);

  const eloRows = useMemo(
    () => getArenaLeaderboard(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshKey, localResetTick]
  );

  const healthRows = useMemo(
    () => getModelHealthStats(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshKey, localResetTick]
  );

  const topHealthy = healthRows[0] || null;

  const handleReset = () => {
    resetArenaStats();
    resetTelemetryStats();
    setLocalResetTick((t) => t + 1);
  };

  return (
    <div className="max-w-5xl mx-auto w-full space-y-6 pb-8">
      {/* Smart Routing Recommendation Banner */}
      {topHealthy && (
        <div className="rounded-2xl border border-[#6D7CFF]/25 bg-[#14161D]/90 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#6D7CFF]/15 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#A5B0FF]" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-[#EAEAEA]">
                Smart Default Routing: {topHealthy.modelLabel}
              </div>
              <p className="text-[12px] text-[#8E95A5] mt-0.5">
                Health {topHealthy.healthScore}/100 · Avg {(topHealthy.avgLatencyMs / 1000).toFixed(1)}s · Tool error rate {topHealthy.toolErrorRate}% across {topHealthy.runs} run{topHealthy.runs === 1 ? '' : 's'}.
              </p>
            </div>
          </div>
          {onSelectRecommendedModel && (
            <button
              type="button"
              onClick={() => onSelectRecommendedModel(topHealthy.modelId)}
              className="rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] px-3.5 py-2 text-xs font-medium text-white transition-colors shrink-0"
            >
              Use as Default
            </button>
          )}
        </div>
      )}

      {/* Elo & Bradley-Terry Leaderboard */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#14161D]/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h2 className="text-[14px] font-semibold text-[#EAEAEA]">
              Agent Arena Leaderboard (Bradley-Terry + Elo)
            </h2>
          </div>
          {(eloRows.length > 0 || healthRows.length > 0) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] px-2.5 py-1.5 text-[11px] text-[#8E95A5] hover:text-[#EAEAEA] transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Reset local stats
            </button>
          )}
        </div>

        {eloRows.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-[#8E95A5]">
            No Agent Arena votes yet. Run a side-by-side battle and cast a blind vote to rank models by Bradley-Terry &amp; Elo score.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0E1016] text-[10.5px] uppercase tracking-wider text-[#8E95A5]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Rank</th>
                  <th className="px-4 py-2.5 font-medium">Model</th>
                  <th className="px-4 py-2.5 font-medium text-right">BT Score</th>
                  <th className="px-4 py-2.5 font-medium text-right">Elo</th>
                  <th className="px-4 py-2.5 font-medium text-right">W / L / T</th>
                  <th className="px-4 py-2.5 font-medium text-right">Win %</th>
                  <th className="px-5 py-2.5 font-medium text-right">Avg Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] font-mono tabular-nums">
                {eloRows.map((row, idx) => (
                  <tr key={row.modelId} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3 text-[#8E95A5]">#{idx + 1}</td>
                    <td className="px-4 py-3 font-sans font-medium text-[#EAEAEA]">
                      {row.modelLabel}
                    </td>
                    <td className="px-4 py-3 text-right text-[#A5B0FF] font-semibold">
                      {row.btScore}
                    </td>
                    <td className="px-4 py-3 text-right text-[#EAEAEA]">{row.elo}</td>
                    <td className="px-4 py-3 text-right text-[#8E95A5]">
                      {row.wins}/{row.losses}/{row.ties}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-300">{row.winRate}%</td>
                    <td className="px-5 py-3 text-right text-[#8E95A5]">
                      {row.avgLatencyMs > 0 ? `${(row.avgLatencyMs / 1000).toFixed(1)}s` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Model Reliability & Causal Trace Health */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#14161D]/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#9AA6FF]" />
          <h2 className="text-[14px] font-semibold text-[#EAEAEA]">
            Agent Reliability &amp; Tool Health
          </h2>
        </div>

        {healthRows.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-[#8E95A5]">
            Run tasks in Coding Workspace or Agent Arena to collect causal span latency, tool error rates, hallucinations, and feedback metrics.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0E1016] text-[10.5px] uppercase tracking-wider text-[#8E95A5]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Model</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium text-right">Health</th>
                  <th className="px-4 py-2.5 font-medium text-right">Runs</th>
                  <th className="px-4 py-2.5 font-medium text-right">Tool Err</th>
                  <th className="px-4 py-2.5 font-medium text-right">Halluc.</th>
                  <th className="px-4 py-2.5 font-medium text-right">Thumbs Up</th>
                  <th className="px-5 py-2.5 font-medium text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] font-mono tabular-nums">
                {healthRows.map((row) => {
                  const st = STATUS_STYLES[row.status];
                  const Icon = st.icon;
                  return (
                    <tr key={row.modelId} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3 font-sans font-medium text-[#EAEAEA]">
                        {row.modelLabel}
                      </td>
                      <td className="px-4 py-3 font-sans">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-medium',
                            st.className
                          )}
                        >
                          <Icon className="w-3 h-3" />
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#EAEAEA]">
                        {row.healthScore}
                      </td>
                      <td className="px-4 py-3 text-right text-[#8E95A5]">{row.runs}</td>
                      <td
                        className={cn(
                          'px-4 py-3 text-right',
                          row.toolErrorRate > 25 ? 'text-rose-300' : 'text-[#8E95A5]'
                        )}
                      >
                        {row.toolErrorRate}%
                      </td>
                      <td
                        className={cn(
                          'px-4 py-3 text-right',
                          row.hallucinationRate > 0 ? 'text-rose-300' : 'text-[#8E95A5]'
                        )}
                      >
                        {row.hallucinationRate}%
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-300">
                        {row.thumbsUpRate !== null ? `${row.thumbsUpRate}%` : '—'}
                      </td>
                      <td className="px-5 py-3 text-right text-[#8E95A5]">
                        {(row.avgLatencyMs / 1000).toFixed(1)}s
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
