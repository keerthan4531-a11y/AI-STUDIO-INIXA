import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser, GitHubApiError } from '@/lib/github/client';
import {
  assertGitHubMutationOrigin,
  clearGitHubSessionCookie,
  setGitHubSessionCookie,
} from '@/lib/github/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const originCheck = assertGitHubMutationOrigin(req);
  if (!originCheck.ok) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }

  let body: { token?: unknown };
  try {
    body = (await req.json()) as { token?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const rawToken = typeof body.token === 'string' ? body.token.trim() : '';
  if (!rawToken || rawToken.length < 16 || rawToken.length > 300) {
    return NextResponse.json(
      { error: 'Please provide a valid GitHub Personal Access Token.' },
      { status: 400 }
    );
  }

  try {
    const user = await getAuthenticatedUser(rawToken);
    const res = NextResponse.json(
      {
        connected: true,
        user: {
          login: user.login,
          name: user.name,
          avatarUrl: user.avatarUrl,
          connectedVia: 'pat' as const,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
    setGitHubSessionCookie(res, {
      token: rawToken,
      login: user.login,
      name: user.name,
      avatarUrl: user.avatarUrl,
      connectedVia: 'pat',
    });
    return res;
  } catch (err) {
    const status = err instanceof GitHubApiError && err.status === 401 ? 401 : 400;
    const message =
      err instanceof GitHubApiError
        ? status === 401
          ? 'GitHub rejected this token. Check that it is valid and has not expired.'
          : err.message
        : 'Could not verify token with GitHub.';
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(req: NextRequest) {
  const originCheck = assertGitHubMutationOrigin(req);
  if (!originCheck.ok) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }

  const res = NextResponse.json(
    { connected: false, user: null },
    { headers: { 'Cache-Control': 'no-store' } }
  );
  clearGitHubSessionCookie(res);
  return res;
}
