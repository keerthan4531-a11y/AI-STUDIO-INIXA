import { normalizeVirtualPath } from '../workspace/vfs';

const GITHUB_API_BASE = 'https://api.github.com';
const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;
const SAFE_BRANCH_RE = /^[a-zA-Z0-9._/-]+$/;

export interface GitHubUserInfo {
  login: string;
  name: string;
  avatarUrl: string;
}

export interface GitHubRepoSummary {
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

export interface GitHubTreeEntry {
  path: string;
  type: 'blob' | 'tree';
  size?: number;
}

export class GitHubApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

export function validateRepoCoordinates(owner: string, repo: string): boolean {
  return (
    Boolean(owner && repo) &&
    SAFE_SEGMENT_RE.test(owner) &&
    SAFE_SEGMENT_RE.test(repo) &&
    owner !== '..' &&
    repo !== '..'
  );
}

export function validateBranchName(branch: string): boolean {
  if (!branch || !SAFE_BRANCH_RE.test(branch)) return false;
  if (branch.includes('..') || branch.startsWith('/') || branch.endsWith('/')) return false;
  return true;
}

async function ghFetch<T>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Inixa-AI-Studio',
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `GitHub API returned HTTP ${res.status}`;
    try {
      const errBody = (await res.json()) as { message?: string };
      if (errBody?.message) message = errBody.message;
    } catch {
      // Keep default message
    }
    throw new GitHubApiError(message, res.status);
  }

  return (await res.json()) as T;
}

export async function getAuthenticatedUser(token: string): Promise<GitHubUserInfo> {
  const data = await ghFetch<{ login: string; name?: string | null; avatar_url?: string }>('/user', token);
  return {
    login: data.login,
    name: data.name || data.login,
    avatarUrl: data.avatar_url || '',
  };
}

export async function listUserRepos(token: string, perPage = 40): Promise<GitHubRepoSummary[]> {
  const data = await ghFetch<
    Array<{
      id: number;
      name: string;
      full_name: string;
      owner: { login: string };
      private: boolean;
      default_branch: string;
      description: string | null;
      updated_at: string;
      language: string | null;
    }>
  >(`/user/repos?sort=updated&per_page=${Math.min(Math.max(perPage, 1), 100)}&affiliation=owner,collaborator`, token);

  return data.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    owner: r.owner.login,
    private: r.private,
    defaultBranch: r.default_branch,
    description: r.description || '',
    updatedAt: r.updated_at,
    language: r.language,
  }));
}

export async function listRepoBranches(
  token: string,
  owner: string,
  repo: string
): Promise<string[]> {
  if (!validateRepoCoordinates(owner, repo)) {
    throw new GitHubApiError('Invalid repository owner or name.', 400);
  }
  const data = await ghFetch<Array<{ name: string }>>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=40`,
    token
  );
  return data.map((b) => b.name);
}

const SKIP_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build', '.cache', 'coverage']);
const TEXT_EXTENSIONS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'json', 'css', 'scss', 'html', 'md', 'txt',
  'py', 'yml', 'yaml', 'toml', 'env', 'example', 'sql', 'sh', 'svg', 'xml', 'csv',
]);

export function isImportableFilePath(filePath: string): boolean {
  const segments = filePath.split('/').filter(Boolean);
  if (segments.some((s) => SKIP_DIRS.has(s))) return false;
  const filename = segments[segments.length - 1] || '';
  if (filename.toLowerCase().includes('lock')) return false;
  const ext = filename.includes('.') ? filename.split('.').pop()?.toLowerCase() || '' : '';
  return TEXT_EXTENSIONS.has(ext) || filename === 'Dockerfile' || filename === 'Makefile';
}

export async function getRepoTree(
  token: string,
  owner: string,
  repo: string,
  branch: string
): Promise<GitHubTreeEntry[]> {
  if (!validateRepoCoordinates(owner, repo) || !validateBranchName(branch)) {
    throw new GitHubApiError('Invalid repository or branch name.', 400);
  }
  const data = await ghFetch<{ tree?: Array<{ path: string; type: string; size?: number }> }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    token
  );
  return (data.tree || [])
    .filter((entry) => entry.type === 'blob' && isImportableFilePath(entry.path))
    .map((entry) => ({
      path: `/${entry.path}`,
      type: 'blob' as const,
      size: entry.size,
    }));
}

export async function getRepoFileContents(
  token: string,
  owner: string,
  repo: string,
  branch: string,
  paths: string[]
): Promise<Record<string, string>> {
  if (!validateRepoCoordinates(owner, repo) || !validateBranchName(branch)) {
    throw new GitHubApiError('Invalid repository or branch name.', 400);
  }
  const safePaths = paths
    .map((p) => normalizeVirtualPath(p))
    .filter((p): p is string => Boolean(p))
    .slice(0, 25);

  const results: Record<string, string> = {};
  await Promise.all(
    safePaths.map(async (virtualPath) => {
      const repoPath = virtualPath.slice(1);
      const encoded = repoPath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      try {
        const data = await ghFetch<{ content?: string; encoding?: string; size?: number }>(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encoded}?ref=${encodeURIComponent(branch)}`,
          token
        );
        if (data.size && data.size > 200_000) return;
        if (data.encoding === 'base64' && typeof data.content === 'string') {
          results[virtualPath] = Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
        }
      } catch {
        // Skip unreadable files
      }
    })
  );
  return results;
}

export interface CommitAndPROptions {
  owner: string;
  repo: string;
  baseBranch: string;
  newBranch: string;
  commitMessage: string;
  prTitle: string;
  prBody: string;
  changes: Array<{ path: string; content: string | null }>; // null = delete
}

export interface CommitAndPRResult {
  branch: string;
  commitSha: string;
  prNumber: number;
  prUrl: string;
}

export async function createBranchCommitAndPR(
  token: string,
  options: CommitAndPROptions
): Promise<CommitAndPRResult> {
  const { owner, repo, baseBranch, newBranch, commitMessage, prTitle, prBody, changes } = options;

  if (!validateRepoCoordinates(owner, repo)) {
    throw new GitHubApiError('Invalid repository owner or name.', 400);
  }
  if (!validateBranchName(baseBranch) || !validateBranchName(newBranch)) {
    throw new GitHubApiError('Invalid branch name.', 400);
  }
  if (changes.length === 0) {
    throw new GitHubApiError('No file changes to commit.', 400);
  }

  const basePath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  // 1. Get base branch ref SHA & commit tree SHA
  const baseRef = await ghFetch<{ object: { sha: string } }>(
    `${basePath}/git/ref/heads/${encodeURIComponent(baseBranch)}`,
    token
  );
  const baseCommitSha = baseRef.object.sha;
  const baseCommit = await ghFetch<{ tree: { sha: string } }>(
    `${basePath}/git/commits/${baseCommitSha}`,
    token
  );

  // 2. Build tree entries using Git Data API
  const treeItems: Array<{
    path: string;
    mode: '100644';
    type: 'blob';
    sha: string | null;
  }> = [];

  for (const change of changes) {
    const normalized = normalizeVirtualPath(change.path);
    if (!normalized) continue;
    const repoPath = normalized.slice(1);
    if (change.content === null) {
      treeItems.push({ path: repoPath, mode: '100644', type: 'blob', sha: null });
    } else {
      const blob = await ghFetch<{ sha: string }>(`${basePath}/git/blobs`, token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: change.content, encoding: 'utf-8' }),
      });
      treeItems.push({ path: repoPath, mode: '100644', type: 'blob', sha: blob.sha });
    }
  }

  if (treeItems.length === 0) {
    throw new GitHubApiError('No valid file changes after path validation.', 400);
  }

  // 3. Create new tree & commit
  const newTree = await ghFetch<{ sha: string }>(`${basePath}/git/trees`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base_tree: baseCommit.tree.sha, tree: treeItems }),
  });

  const newCommit = await ghFetch<{ sha: string }>(`${basePath}/git/commits`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: commitMessage.slice(0, 180) || 'feat: updates from Inixa Coding Workspace',
      tree: newTree.sha,
      parents: [baseCommitSha],
    }),
  });

  // 4. Create branch pointing to new commit
  await ghFetch(`${basePath}/git/refs`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ref: `refs/heads/${newBranch}`,
      sha: newCommit.sha,
    }),
  });

  // 5. Open Pull Request
  const pr = await ghFetch<{ number: number; html_url: string }>(`${basePath}/pulls`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: prTitle.slice(0, 160) || commitMessage.slice(0, 120) || 'Changes from Inixa Workspace',
      head: newBranch,
      base: baseBranch,
      body: prBody || 'Created via Inixa AI Studio Coding Workspace after manual diff approval.',
    }),
  });

  return {
    branch: newBranch,
    commitSha: newCommit.sha,
    prNumber: pr.number,
    prUrl: pr.html_url,
  };
}
