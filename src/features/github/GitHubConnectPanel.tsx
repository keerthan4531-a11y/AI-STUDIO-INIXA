'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  KeyRound,
  LogOut,
  Search,
  Lock,
  Globe,
  GitBranch,
  FolderGit2,
  FileCode2,
  Loader2,
  Check,
  Download,
  Copy,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import type { VirtualFileMap } from '@/lib/workspace/vfs';

export function GitHubMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

export interface GitHubConnectedUser {
  login: string;
  name: string;
  avatarUrl: string;
  connectedVia: 'oauth' | 'pat';
}

interface RepoItem {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  private: boolean;
  defaultBranch: string;
  description: string;
  updatedAt: string;
  language: string | null;
}

interface TreeEntry {
  path: string;
  type: 'blob' | 'tree';
  size?: number;
}

interface GitHubConnectPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onStatusChange: (user: GitHubConnectedUser | null) => void;
  onImportRepo: (payload: {
    owner: string;
    repo: string;
    branch: string;
    files: VirtualFileMap;
  }) => void;
}

const MAX_AUTO_SELECT = 12;

export default function GitHubConnectPanel({
  isOpen,
  onClose,
  onStatusChange,
  onImportRepo,
}: GitHubConnectPanelProps) {
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [user, setUser] = useState<GitHubConnectedUser | null>(null);
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [callbackPath, setCallbackPath] = useState('/api/github/auth/callback');
  const [callbackCopied, setCallbackCopied] = useState(false);

  const [patInput, setPatInput] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedRepo, setSelectedRepo] = useState<RepoItem | null>(null);
  const [branches, setBranches] = useState<string[]>([]);
  const [selectedBranch, setSelectedBranch] = useState('');
  const [tree, setTree] = useState<TreeEntry[]>([]);
  const [loadingTree, setLoadingTree] = useState(false);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [importing, setImporting] = useState(false);

  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPopupPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const loadRepos = useCallback(async () => {
    setLoadingRepos(true);
    setError(null);
    try {
      const res = await fetch('/api/github/repos', { credentials: 'include' });
      const data = (await res.json()) as { repos?: RepoItem[]; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not load repositories.');
        return;
      }
      setRepos(data.repos || []);
    } catch {
      setError('Network error while loading repositories.');
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    setError(null);
    try {
      const res = await fetch('/api/github/status', { credentials: 'include' });
      const data = (await res.json()) as {
        connected: boolean;
        user: GitHubConnectedUser | null;
        oauthConfigured: boolean;
        callbackPath?: string;
      };
      setOauthConfigured(Boolean(data.oauthConfigured));
      if (data.callbackPath) setCallbackPath(data.callbackPath);
      const nextUser = data.connected ? data.user : null;
      setUser(nextUser);
      onStatusChange(nextUser);
      if (nextUser) {
        void loadRepos();
      } else {
        setRepos([]);
        setSelectedRepo(null);
      }
    } catch {
      setError('Could not check GitHub connection status.');
    } finally {
      setLoadingStatus(false);
    }
  }, [loadRepos, onStatusChange]);

  useEffect(() => {
    if (!isOpen) {
      stopPopupPoll();
      return;
    }
    const timer = setTimeout(() => {
      void loadStatus();
    }, 0);
    return () => clearTimeout(timer);
  }, [isOpen, loadStatus, stopPopupPoll]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      const payload = event.data as { type?: string; message?: string } | null;
      if (!payload?.type) return;

      if (payload.type === 'INIXA_GITHUB_AUTH_SUCCESS') {
        stopPopupPoll();
        popupRef.current = null;
        void loadStatus();
      } else if (payload.type === 'INIXA_GITHUB_AUTH_ERROR') {
        stopPopupPoll();
        popupRef.current = null;
        setError(payload.message || 'GitHub OAuth failed.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      stopPopupPoll();
    };
  }, [loadStatus, stopPopupPoll]);

  const handleOAuthPopup = async () => {
    setError(null);
    setConnecting(true);
    try {
      const res = await fetch('/api/github/auth/url', { credentials: 'include' });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || 'OAuth URL could not be generated.');
        return;
      }
      const popup = window.open(
        data.url,
        'inixa-github-oauth',
        'width=560,height=700,menubar=no,toolbar=no,status=no'
      );
      if (!popup) {
        setError('Popup was blocked by your browser. Allow popups or use a Personal Access Token.');
        return;
      }
      popupRef.current = popup;
      stopPopupPoll();
      pollRef.current = setInterval(() => {
        if (!popupRef.current || popupRef.current.closed) {
          stopPopupPoll();
          popupRef.current = null;
          void loadStatus();
        }
      }, 600);
    } catch {
      setError('Failed to start GitHub OAuth flow.');
    } finally {
      setConnecting(false);
    }
  };

  const handlePatConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = patInput.trim();
    if (!token) return;
    setError(null);
    setConnecting(true);
    try {
      const res = await fetch('/api/github/connect', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as { user?: GitHubConnectedUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || 'Failed to connect with this token.');
        return;
      }
      setPatInput('');
      setUser(data.user);
      onStatusChange(data.user);
      void loadRepos();
    } catch {
      setError('Network error while verifying token.');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setError(null);
    try {
      await fetch('/api/github/connect', {
        method: 'DELETE',
        credentials: 'include',
      });
      setUser(null);
      setRepos([]);
      setSelectedRepo(null);
      setTree([]);
      setSelectedPaths(new Set());
      onStatusChange(null);
    } catch {
      setError('Could not disconnect GitHub session.');
    }
  };

  const fetchRepoTree = async (repo: RepoItem, branch?: string) => {
    setLoadingTree(true);
    setError(null);
    setSelectedRepo(repo);
    try {
      const query = new URLSearchParams({ owner: repo.owner, repo: repo.name });
      if (branch) query.set('branch', branch);
      const res = await fetch(`/api/github/repos?${query.toString()}`, {
        credentials: 'include',
      });
      const data = (await res.json()) as {
        branch?: string;
        branches?: string[];
        tree?: TreeEntry[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Failed to read repository tree.');
        return;
      }
      const nextBranch = data.branch || repo.defaultBranch;
      const nextTree = data.tree || [];
      setBranches(data.branches || [nextBranch]);
      setSelectedBranch(nextBranch);
      setTree(nextTree);

      // Auto-select priority entry files up to MAX_AUTO_SELECT
      const priority = nextTree
        .filter((f) => {
          const p = f.path.toLowerCase();
          return (
            p === '/package.json' ||
            p === '/index.html' ||
            p === '/app.tsx' ||
            p === '/src/app.tsx' ||
            p === '/src/main.tsx' ||
            p === '/src/index.tsx' ||
            p === '/readme.md' ||
            p.endsWith('.tsx') ||
            p.endsWith('.ts') ||
            p.endsWith('.js') ||
            p.endsWith('.jsx') ||
            p.endsWith('.css')
          );
        })
        .slice(0, MAX_AUTO_SELECT)
        .map((f) => f.path);

      setSelectedPaths(
        new Set(priority.length > 0 ? priority : nextTree.slice(0, MAX_AUTO_SELECT).map((f) => f.path))
      );
    } catch {
      setError('Network error while reading repository files.');
    } finally {
      setLoadingTree(false);
    }
  };

  const toggleFileSelection = (path: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else if (next.size < 25) next.add(path);
      return next;
    });
  };

  const handleImport = async () => {
    if (!selectedRepo || selectedPaths.size === 0 || importing) return;
    setError(null);
    setImporting(true);
    try {
      const res = await fetch('/api/github/import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner: selectedRepo.owner,
          repo: selectedRepo.name,
          branch: selectedBranch,
          paths: Array.from(selectedPaths),
        }),
      });
      const data = (await res.json()) as {
        owner: string;
        repo: string;
        branch: string;
        files: VirtualFileMap;
        error?: string;
      };
      if (!res.ok || !data.files) {
        setError(data.error || 'Could not import selected files.');
        return;
      }
      onImportRepo({
        owner: data.owner,
        repo: data.repo,
        branch: data.branch,
        files: data.files,
      });
      onClose();
    } catch {
      setError('Network error while importing repository files.');
    } finally {
      setImporting(false);
    }
  };

  const filteredRepos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter(
      (r) => r.fullName.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)
    );
  }, [repos, searchQuery]);

  const fullCallbackUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${callbackPath}` : callbackPath;

  const copyCallback = () => {
    void navigator.clipboard?.writeText(fullCallbackUrl);
    setCallbackCopied(true);
    setTimeout(() => setCallbackCopied(false), 1800);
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
            className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 border-t-white/20 bg-[#14161D]/95 text-[#EAEAEA] shadow-2xl backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.08] text-[#EAEAEA]">
                  <GitHubMark className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-[15px] font-semibold tracking-tight">GitHub Connect</h2>
                  <p className="text-xs text-[#8E95A5]">
                    {user
                      ? `Signed in as @${user.login} (${user.connectedVia === 'oauth' ? 'OAuth' : 'Token'}) · Sealed HttpOnly cookie`
                      : 'Tokens are AES-256-GCM encrypted server-side — never stored in browser storage.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {user && (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-xs text-[#8E95A5] transition hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Disconnect
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#8E95A5] transition hover:bg-white/[0.08] hover:text-[#EAEAEA]"
                  aria-label="Close GitHub panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {loadingStatus ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#8E95A5]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking GitHub session...
                </div>
              ) : !user ? (
                <div className="space-y-4">
                  {/* Primary instant path: Personal Access Token */}
                  <form
                    onSubmit={handlePatConnect}
                    className="space-y-3 rounded-xl border border-[#6D7CFF]/30 bg-[#1B1E28]/80 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-[#9AA6FF]" />
                        <h3 className="text-sm font-medium text-[#EAEAEA]">
                          Quick Connect with GitHub Token
                        </h3>
                        <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                          Instant
                        </span>
                      </div>
                      <a
                        href="https://github.com/settings/tokens/new?scopes=repo,read:user&description=Inixa%20Coding%20Workspace"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#6D7CFF]/15 px-2.5 py-1 text-[11px] font-medium text-[#C5CDFF] transition hover:bg-[#6D7CFF]/25"
                      >
                        Create token on GitHub
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <p className="text-xs leading-relaxed text-[#8E95A5]">
                      1. Click <strong className="text-[#EAEAEA]">Create token on GitHub</strong> (scopes{' '}
                      <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[#EAEAEA]">repo</code> &amp;{' '}
                      <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[#EAEAEA]">read:user</code> pre-filled).
                      2. Paste the generated <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[#EAEAEA]">ghp_</code> or{' '}
                      <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[#EAEAEA]">github_pat_</code> token below.
                      It is encrypted server-side into an HttpOnly cookie.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={patInput}
                        onChange={(e) => setPatInput(e.target.value)}
                        placeholder="ghp_... or github_pat_..."
                        autoComplete="off"
                        className="flex-1 rounded-lg border border-white/[0.1] bg-[#0B0C10]/85 px-3 py-2 font-mono text-xs text-[#EAEAEA] placeholder:text-[#8E95A5]/60 focus:border-[#6D7CFF]/60 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!patInput.trim() || connecting}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#6D7CFF] px-4 py-2 text-xs font-medium text-white shadow-sm shadow-[#6D7CFF]/20 transition hover:bg-[#5E6DF0] disabled:opacity-40"
                      >
                        {connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                        Connect
                      </button>
                    </div>
                  </form>

                  {/* OAuth Popup section */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#1B1E28]/55 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-medium text-[#EAEAEA]">
                          One-Click GitHub OAuth Popup
                        </h3>
                        <p className="mt-0.5 text-xs text-[#8E95A5]">
                          {oauthConfigured
                            ? 'Opens a secure GitHub authorization popup with CSRF protection.'
                            : 'OAuth requires GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET in server Secrets (APP_URL is ready).'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleOAuthPopup}
                        disabled={!oauthConfigured || connecting}
                        className="inline-flex items-center gap-2 rounded-lg bg-white/[0.1] px-3.5 py-2 text-xs font-medium text-[#EAEAEA] transition hover:bg-white/[0.16] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <GitHubMark className="h-3.5 w-3.5" />
                        {oauthConfigured ? 'Authorize GitHub' : 'OAuth Not Configured'}
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-[#0B0C10]/70 px-3 py-2 text-[11px]">
                      <span className="truncate font-mono text-[#8E95A5]">
                        Callback: {fullCallbackUrl}
                      </span>
                      <button
                        type="button"
                        onClick={copyCallback}
                        className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[#EAEAEA] transition hover:bg-white/[0.08]"
                      >
                        {callbackCopied ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : selectedRepo ? (
                /* Repo file picker */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRepo(null);
                          setTree([]);
                          setSelectedPaths(new Set());
                        }}
                        className="rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-xs text-[#8E95A5] transition hover:bg-white/[0.12] hover:text-[#EAEAEA]"
                      >
                        ← Repos
                      </button>
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#EAEAEA]">
                        <FolderGit2 className="h-4 w-4 text-[#9AA6FF]" />
                        {selectedRepo.fullName}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <GitBranch className="h-3.5 w-3.5 text-[#8E95A5]" />
                      <select
                        value={selectedBranch}
                        onChange={(e) => void fetchRepoTree(selectedRepo, e.target.value)}
                        className="rounded-lg border border-white/[0.08] bg-[#0B0C10] px-2.5 py-1.5 font-mono text-xs text-[#EAEAEA] focus:border-[#6D7CFF]/60 focus:outline-none"
                      >
                        {branches.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {loadingTree ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#8E95A5]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Reading repository file tree...
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-xs text-[#8E95A5]">
                        <span>
                          Select up to 25 text files to load into the sandbox ({selectedPaths.size}{' '}
                          selected)
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedPaths(new Set())}
                          className="text-[#8E95A5] hover:text-[#EAEAEA]"
                        >
                          Clear
                        </button>
                      </div>

                      <div className="max-h-72 overflow-y-auto rounded-xl border border-white/[0.08] bg-[#0B0C10]/70">
                        {tree.length === 0 ? (
                          <div className="px-4 py-8 text-center text-xs text-[#8E95A5]">
                            No importable text files found in this branch.
                          </div>
                        ) : (
                          tree.map((entry) => {
                            const checked = selectedPaths.has(entry.path);
                            return (
                              <button
                                key={entry.path}
                                type="button"
                                onClick={() => toggleFileSelection(entry.path)}
                                className={`flex w-full items-center justify-between border-b border-white/[0.04] px-3.5 py-2 text-left text-xs transition last:border-b-0 ${
                                  checked
                                    ? 'bg-[#6D7CFF]/15 text-[#EAEAEA]'
                                    : 'text-[#8E95A5] hover:bg-white/[0.04] hover:text-[#EAEAEA]'
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2.5">
                                  <span
                                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                      checked
                                        ? 'border-[#6D7CFF] bg-[#6D7CFF] text-white'
                                        : 'border-white/20 bg-transparent'
                                    }`}
                                  >
                                    {checked && <Check className="h-3 w-3" />}
                                  </span>
                                  <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-70" />
                                  <span className="truncate font-mono">{entry.path}</span>
                                </span>
                                {typeof entry.size === 'number' && (
                                  <span className="ml-3 shrink-0 font-mono text-[10px] text-[#8E95A5]/70 tabular-nums">
                                    {(entry.size / 1024).toFixed(1)} KB
                                  </span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleImport}
                          disabled={selectedPaths.size === 0 || importing}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D7CFF] px-4 py-2 text-xs font-medium text-white shadow-lg shadow-[#6D7CFF]/20 transition hover:bg-[#5E6DF0] disabled:opacity-40"
                        >
                          {importing ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Importing...
                            </>
                          ) : (
                            <>
                              <Download className="h-3.5 w-3.5" />
                              Import {selectedPaths.size} File{selectedPaths.size === 1 ? '' : 's'}
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                /* Repo list */
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E95A5]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search repositories..."
                      className="w-full rounded-xl border border-white/[0.08] bg-[#0B0C10]/80 py-2 pl-9 pr-3 text-xs text-[#EAEAEA] placeholder:text-[#8E95A5]/60 focus:border-[#6D7CFF]/60 focus:outline-none"
                    />
                  </div>

                  {loadingRepos ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#8E95A5]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading repositories...
                    </div>
                  ) : filteredRepos.length === 0 ? (
                    <div className="rounded-xl border border-white/[0.06] bg-[#1B1E28]/50 px-4 py-10 text-center text-xs text-[#8E95A5]">
                      No repositories found.
                    </div>
                  ) : (
                    <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                      {filteredRepos.map((repo) => (
                        <button
                          key={repo.id}
                          type="button"
                          onClick={() => void fetchRepoTree(repo)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#1B1E28]/60 px-3.5 py-3 text-left transition hover:border-[#6D7CFF]/40 hover:bg-[#1B1E28]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              {repo.private ? (
                                <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400/80" />
                              ) : (
                                <Globe className="h-3.5 w-3.5 shrink-0 text-[#8E95A5]" />
                              )}
                              <span className="truncate text-xs font-medium text-[#EAEAEA]">
                                {repo.fullName}
                              </span>
                              {repo.language && (
                                <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-[#8E95A5]">
                                  {repo.language}
                                </span>
                              )}
                            </div>
                            {repo.description && (
                              <p className="mt-1 truncate text-[11px] text-[#8E95A5]">
                                {repo.description}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 rounded-md bg-white/[0.06] px-2 py-1 font-mono text-[10px] text-[#8E95A5]">
                            {repo.defaultBranch}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
