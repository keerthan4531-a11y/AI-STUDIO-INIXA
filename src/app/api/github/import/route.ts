import { NextRequest, NextResponse } from 'next/server';
import {
  getRepoFileContents,
  GitHubApiError,
  validateBranchName,
  validateRepoCoordinates,
} from '@/lib/github/client';
import { assertGitHubMutationOrigin, readGitHubSession } from '@/lib/github/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

  let body: { owner?: unknown; repo?: unknown; branch?: unknown; paths?: unknown };
  try {
    body = (await req.json()) as {
      owner?: unknown;
      repo?: unknown;
      branch?: unknown;
      paths?: unknown;
    };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const owner = typeof body.owner === 'string' ? body.owner.trim() : '';
  const repo = typeof body.repo === 'string' ? body.repo.trim() : '';
  const branch = typeof body.branch === 'string' ? body.branch.trim() : '';
  const rawPaths = Array.isArray(body.paths)
    ? body.paths.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    : [];

  if (!validateRepoCoordinates(owner, repo)) {
    return NextResponse.json({ error: 'Invalid repository owner or name.' }, { status: 400 });
  }
  if (!validateBranchName(branch)) {
    return NextResponse.json({ error: 'Invalid branch name.' }, { status: 400 });
  }
  if (rawPaths.length === 0) {
    return NextResponse.json({ error: 'Select at least one file to import.' }, { status: 400 });
  }

  try {
    const files = await getRepoFileContents(session.token, owner, repo, branch, rawPaths);
    const count = Object.keys(files).length;
    if (count === 0) {
      return NextResponse.json(
        { error: 'Selected files could not be read (binary or exceeding 200 KB).' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { owner, repo, branch, files, count },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to import files from GitHub.' }, { status: 500 });
  }
}
