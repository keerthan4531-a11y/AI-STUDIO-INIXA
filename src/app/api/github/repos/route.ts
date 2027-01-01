import { NextRequest, NextResponse } from 'next/server';
import {
  getRepoTree,
  GitHubApiError,
  listRepoBranches,
  listUserRepos,
  validateBranchName,
  validateRepoCoordinates,
} from '@/lib/github/client';
import { readGitHubSession } from '@/lib/github/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = readGitHubSession(req);
  if (!session) {
    return NextResponse.json(
      { error: 'Connect your GitHub account first.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const { searchParams } = new URL(req.url);
  const owner = searchParams.get('owner')?.trim() || '';
  const repo = searchParams.get('repo')?.trim() || '';
  const requestedBranch = searchParams.get('branch')?.trim() || '';

  try {
    if (owner && repo) {
      if (!validateRepoCoordinates(owner, repo)) {
        return NextResponse.json({ error: 'Invalid repository owner or name.' }, { status: 400 });
      }
      const branches = await listRepoBranches(session.token, owner, repo);
      const selectedBranch =
        requestedBranch && validateBranchName(requestedBranch)
          ? requestedBranch
          : branches.includes('main')
            ? 'main'
            : branches[0] || 'main';

      let tree: Awaited<ReturnType<typeof getRepoTree>> = [];
      if (branches.length > 0 && validateBranchName(selectedBranch)) {
        tree = await getRepoTree(session.token, owner, repo, selectedBranch);
      }

      return NextResponse.json(
        { owner, repo, branch: selectedBranch, branches, tree },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const repos = await listUserRepos(session.token);
    return NextResponse.json({ repos }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load GitHub repositories.' }, { status: 500 });
  }
}
