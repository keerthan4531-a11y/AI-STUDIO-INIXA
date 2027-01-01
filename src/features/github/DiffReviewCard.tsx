'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  GitBranch,
  GitPullRequest,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  Minus,
  Trash2,
  FileCode2,
  AlertTriangle,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import type { FileDiffSummary } from '@/lib/github/diff';

export interface CreatedPullRequest {
  branch: string;
  commitSha: string;
  prNumber: number;
  prUrl: string;
}

interface DiffReviewCardProps {
  isOpen: boolean;
  onClose: () => void;
  owner: string;
  repo: string;
  baseBranch: string;
  diffs: FileDiffSummary[];
  defaultBranchSuffix: string;
  onApproved: (pr: CreatedPullRequest) => void;
}

const STATUS_BADGE: Record<FileDiffSummary['status'], { label: string; className: string }> = {
  added: {
    label: 'Added',
    className: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25',
  },
  modified: {
    label: 'Modified',
    className: 'bg-amber-500/15 text-amber-300 border border-amber-500/25',
  },
  deleted: {
    label: 'Deleted',
    className: 'bg-rose-500/15 text-rose-300 border border-rose-500/25',
  },
};

export default function DiffReviewCard({
  isOpen,
  onClose,
  owner,
  repo,
  baseBranch,
  diffs,
  defaultBranchSuffix,
  onApproved,
}: DiffReviewCardProps) {
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => {
    const first = diffs[0]?.path;
    return first ? new Set([first]) : new Set();
  });
  const [newBranch, setNewBranch] = useState(`inixa/changes-${defaultBranchSuffix}`);
  const [commitMessage, setCommitMessage] = useState(
    `feat: update ${diffs.length} file${diffs.length === 1 ? '' : 's'} via Inixa Workspace`
  );
  const [prTitle, setPrTitle] = useState(
    `Inixa Workspace updates (${diffs.length} file${diffs.length === 1 ? '' : 's'})`
  );
  const [prBody, setPrBody] = useState(
    `Proposed changes reviewed and approved in Inixa Coding Workspace.\n\nBase branch: \`${baseBranch}\`\nChanged files: ${diffs.map((d) => `\`${d.path}\``).join(', ')}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdPr, setCreatedPr] = useState<CreatedPullRequest | null>(null);

  const totals = useMemo(() => {
    let additions = 0;
    let deletions = 0;
    for (const d of diffs) {
      additions += d.additions;
      deletions += d.deletions;
    }
    return { additions, deletions };
  }, [diffs]);

  const toggleExpand = (path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleApproveAndCreatePR = async () => {
    if (diffs.length === 0 || submitting) return;
    setError(null);

    const trimmedBranch = newBranch.trim();
    if (!trimmedBranch || trimmedBranch === baseBranch) {
      setError('Choose a new branch name that differs from the base branch.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/github/pr', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner,
          repo,
          baseBranch,
          newBranch: trimmedBranch,
          commitMessage: commitMessage.trim(),
          prTitle: prTitle.trim(),
          prBody: prBody.trim(),
          changes: diffs.map((d) => ({
            path: d.path,
            content: d.status === 'deleted' ? null : d.newContent,
          })),
        }),
      });
      const data = (await res.json()) as CreatedPullRequest & { error?: string };
      if (!res.ok) {
        setError(data.error || `Failed to create Pull Request (HTTP ${res.status}).`);
        return;
      }
      setCreatedPr(data);
      onApproved(data);
    } catch {
      setError('Network error while contacting the GitHub PR endpoint.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 border-t-white/20 bg-[#14161D]/95 text-[#EAEAEA] shadow-2xl backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6D7CFF]/15 text-[#9AA6FF]">
                  <ShieldCheck className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-[15px] font-semibold tracking-tight text-[#EAEAEA]">
                    Review Diff &amp; Open Pull Request
                  </h2>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-[#8E95A5]">
                    <span>
                      {owner}/{repo}
                    </span>
                    <span className="text-white/20">/</span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-[#EAEAEA]">
                      <GitBranch className="h-3 w-3 text-[#8E95A5]" />
                      {baseBranch}
                    </span>
                    <span className="tabular-nums text-emerald-400">+{totals.additions}</span>
                    <span className="tabular-nums text-rose-400">-{totals.deletions}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#8E95A5] transition hover:bg-white/[0.08] hover:text-[#EAEAEA]"
                aria-label="Close diff review"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {createdPr ? (
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                      <GitPullRequest className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-emerald-200">
                        Pull Request #{createdPr.prNumber} Created
                      </h3>
                      <p className="mt-1 text-xs text-emerald-200/80">
                        Committed to branch{' '}
                        <span className="font-mono text-emerald-100">{createdPr.branch}</span> (
                        {createdPr.commitSha.slice(0, 7)}). Nothing was pushed to{' '}
                        <span className="font-mono">{baseBranch}</span>.
                      </p>
                      <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <a
                          href={createdPr.prUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-medium text-[#0B0C10] transition hover:bg-emerald-400"
                        >
                          Open on GitHub
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={onClose}
                          className="rounded-lg bg-white/[0.08] px-3.5 py-2 text-xs font-medium text-[#EAEAEA] transition hover:bg-white/[0.14]"
                        >
                          Back to Workspace
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Safety gate notice */}
                  <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#1B1E28]/80 px-3.5 py-2.5 text-xs text-[#8E95A5]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      Safety gate: Changes are committed strictly to a new branch and opened as a
                      Pull Request only after you click <strong className="text-[#EAEAEA]">Approve &amp; Open PR</strong>.
                    </span>
                  </div>

                  {/* PR metadata form */}
                  {diffs.length > 0 && (
                    <div className="grid gap-3 rounded-xl border border-white/[0.06] bg-[#1B1E28]/60 p-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#8E95A5]">
                          New Branch
                        </label>
                        <input
                          type="text"
                          value={newBranch}
                          onChange={(e) => setNewBranch(e.target.value)}
                          placeholder="inixa/changes-..."
                          className="w-full rounded-lg border border-white/[0.08] bg-[#0B0C10]/80 px-3 py-2 font-mono text-xs text-[#EAEAEA] placeholder:text-[#8E95A5]/60 focus:border-[#6D7CFF]/60 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#8E95A5]">
                          Commit Message
                        </label>
                        <input
                          type="text"
                          value={commitMessage}
                          onChange={(e) => setCommitMessage(e.target.value)}
                          className="w-full rounded-lg border border-white/[0.08] bg-[#0B0C10]/80 px-3 py-2 text-xs text-[#EAEAEA] placeholder:text-[#8E95A5]/60 focus:border-[#6D7CFF]/60 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#8E95A5]">
                          Pull Request Title
                        </label>
                        <input
                          type="text"
                          value={prTitle}
                          onChange={(e) => setPrTitle(e.target.value)}
                          className="w-full rounded-lg border border-white/[0.08] bg-[#0B0C10]/80 px-3 py-2 text-xs text-[#EAEAEA] focus:border-[#6D7CFF]/60 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#8E95A5]">
                          Description
                        </label>
                        <textarea
                          rows={2}
                          value={prBody}
                          onChange={(e) => setPrBody(e.target.value)}
                          className="w-full resize-none rounded-lg border border-white/[0.08] bg-[#0B0C10]/80 px-3 py-2 text-xs text-[#EAEAEA] focus:border-[#6D7CFF]/60 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* File diffs */}
                  {diffs.length === 0 ? (
                    <div className="rounded-xl border border-white/[0.06] bg-[#1B1E28]/50 px-4 py-10 text-center text-sm text-[#8E95A5]">
                      No local edits detected against{' '}
                      <span className="font-mono text-[#EAEAEA]">{baseBranch}</span> yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {diffs.map((diff) => {
                        const isExpanded = expandedPaths.has(diff.path);
                        const badge = STATUS_BADGE[diff.status];
                        return (
                          <div
                            key={diff.path}
                            className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0C10]/70"
                          >
                            <button
                              type="button"
                              onClick={() => toggleExpand(diff.path)}
                              className="flex w-full items-center justify-between gap-3 bg-[#1B1E28]/70 px-3.5 py-2.5 text-left transition hover:bg-[#1B1E28]"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                {isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8E95A5]" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8E95A5]" />
                                )}
                                {diff.status === 'deleted' ? (
                                  <Trash2 className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                                ) : (
                                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#8E95A5]" />
                                )}
                                <span className="truncate font-mono text-xs text-[#EAEAEA]">
                                  {diff.path}
                                </span>
                                <span
                                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] tabular-nums">
                                {diff.additions > 0 && (
                                  <span className="inline-flex items-center text-emerald-400">
                                    <Plus className="mr-0.5 h-3 w-3" />
                                    {diff.additions}
                                  </span>
                                )}
                                {diff.deletions > 0 && (
                                  <span className="inline-flex items-center text-rose-400">
                                    <Minus className="mr-0.5 h-3 w-3" />
                                    {diff.deletions}
                                  </span>
                                )}
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="max-h-72 overflow-auto border-t border-white/[0.06] font-mono text-[11px] leading-5">
                                {diff.lines.map((line, idx) => (
                                  <div
                                    key={`${diff.path}-${idx}`}
                                    className={`flex px-3 whitespace-pre ${
                                      line.type === 'add'
                                        ? 'bg-emerald-500/12 text-emerald-200'
                                        : line.type === 'remove'
                                          ? 'bg-rose-500/12 text-rose-200'
                                          : 'text-[#8E95A5]'
                                    }`}
                                  >
                                    <span className="w-9 shrink-0 select-none pr-2 text-right text-[#8E95A5]/50 tabular-nums">
                                      {line.oldLine ?? ''}
                                    </span>
                                    <span className="w-9 shrink-0 select-none pr-2 text-right text-[#8E95A5]/50 tabular-nums">
                                      {line.newLine ?? ''}
                                    </span>
                                    <span className="w-4 shrink-0 select-none">
                                      {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                                    </span>
                                    <span className="min-w-0 flex-1">{line.content || ' '}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {error && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                      {error}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            {!createdPr && (
              <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#14161D] px-5 py-3.5">
                <span className="text-xs text-[#8E95A5]">
                  {diffs.length} changed file{diffs.length === 1 ? '' : 's'}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={submitting}
                    className="rounded-lg bg-white/[0.06] px-4 py-2 text-xs font-medium text-[#EAEAEA] transition hover:bg-white/[0.12] disabled:opacity-50"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={handleApproveAndCreatePR}
                    disabled={submitting || diffs.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D7CFF] px-4 py-2 text-xs font-medium text-white shadow-lg shadow-[#6D7CFF]/20 transition hover:bg-[#5E6DF0] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Opening PR...
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Approve &amp; Open PR
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
