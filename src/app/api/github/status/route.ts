import { NextRequest, NextResponse } from 'next/server';
import { isGitHubOAuthConfigured, readGitHubSession } from '@/lib/github/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = readGitHubSession(req);
  const oauthConfigured = isGitHubOAuthConfigured();

  if (!session) {
    return NextResponse.json(
      {
        connected: false,
        user: null,
        oauthConfigured,
        callbackPath: '/api/github/auth/callback',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      connected: true,
      user: {
        login: session.login,
        name: session.name || session.login,
        avatarUrl: session.avatarUrl || '',
        connectedVia: session.connectedVia,
      },
      oauthConfigured,
      callbackPath: '/api/github/auth/callback',
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
