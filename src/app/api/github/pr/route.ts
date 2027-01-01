import { NextRequest, NextResponse } from 'next/server';
import {
  createBranchCommitAndPR,
  GitHubApiError,
  validateBranchName,
  validateRepoCoordinates,
} from '@/lib/github/client';
import { assertGitHubMutationOrigin, readGitHubSession } from '@/lib/github/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_CHANGED_FILES = 50;
const MAX_FILE_BYTES = 250_000;

interface IncomingChange {
  path?: unknown;
  content?: unknown;
}

export async function POST(req: NextRequest) {
  const originCheck = assertGitHubMutationOrigin(req);
  if (!originCheck.ok) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }

  const session = readGitHubSession(req);
  if (!session) {
    return NextResponse.json(
      { error: 'Connect your GitHub account first.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  let body: {
    owner?: unknown;
    repo?: unknown;
    baseBranch?: unknown;
    newBranch?: unknown;
    commitMessage?: unknown;
    prTitle?: unknown;
    prBody?: unknown;
    changes?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const owner = typeof body.owner === 'string' ? body.owner.trim() : '';
  const repo = typeof body.repo === 'string' ? body.repo.trim() : '';
  const baseBranch = typeof body.baseBranch === 'string' ? body.baseBranch.trim() : '';
  const newBranch = typeof body.newBranch === 'string' ? body.newBranch.trim() : '';
  const commitMessage =
    typeof body.commitMessage === 'string' && body.commitMessage.trim()
      ? body.commitMessage.trim()
      : 'feat: updates from Inixa Coding Workspace';
  const prTitle =
    typeof body.prTitle === 'string' && body.prTitle.trim() ? body.prTitle.trim() : commitMessage;
  const prBody =
    typeof body.prBody === 'string'
      ? body.prBody.slice(0, 8000)
      : 'Created via Inixa Coding Workspace after manual diff review.';

  if (!validateRepoCoordinates(owner, repo)) {
    return NextResponse.json({ error: 'Invalid repository owner or name.' }, { status: 400 });
  }
  if (!validateBranchName(baseBranch) || !validateBranchName(newBranch)) {
    return NextResponse.json({ error: 'Invalid branch name.' }, { status: 400 });
  }
  if (newBranch === baseBranch) {
    return NextResponse.json(
      { error: 'New branch name must differ from the base branch.' },
      { status: 400 }
    );
  }

  const rawChanges = Array.isArray(body.changes) ? (body.changes as IncomingChange[]) : [];
  if (rawChanges.length === 0) {
    return NextResponse.json({ error: 'No file changes supplied for Pull Request.' }, { status: 400 });
  }
  if (rawChanges.length > MAX_CHANGED_FILES) {
    return NextResponse.json(
      { error: `Too many changed files (max ${MAX_CHANGED_FILES} per PR).` },
      { status: 400 }
    );
  }

  const changes: Array<{ path: string; content: string | null }> = [];
  for (const item of rawChanges) {
    const filePath = typeof item?.path === 'string' ? item.path.trim() : '';
    if (!filePath) continue;
    if (item.content === null) {
      changes.push({ path: filePath, content: null });
    } else if (typeof item.content === 'string') {
      if (Buffer.byteLength(item.content, 'utf8') > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `File ${filePath} exceeds maximum size limit (250 KB).` },
          { status: 400 }
        );
      }
      changes.push({ path: filePath, content: item.content });
    } else {
      return NextResponse.json(
        { error: `Invalid content format for file ${filePath}.` },
        { status: 400 }
      );
    }
  }

  if (changes.length === 0) {
    return NextResponse.json({ error: 'No valid file changes to commit.' }, { status: 400 });
  }

  try {
    const result = await createBranchCommitAndPR(session.token, {
      owner,
      repo,
      baseBranch,
      newBranch,
      commitMessage,
      prTitle,
      prBody,
      changes,
    });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to create Pull Request on GitHub.' }, { status: 500 });
  }
}
