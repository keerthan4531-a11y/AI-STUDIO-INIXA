import { NextResponse } from 'next/server';
import { createOAuthState } from '@/lib/github/crypto';
import {
  getAppBaseUrl,
  isGitHubOAuthConfigured,
  setOAuthNonceCookie,
} from '@/lib/github/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isGitHubOAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          'GitHub OAuth is not configured yet. Set APP_URL, GITHUB_CLIENT_ID, and GITHUB_CLIENT_SECRET on the server, or connect using a Fine-Grained Personal Access Token.',
        oauthConfigured: false,
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const clientId = process.env.GITHUB_CLIENT_ID!.trim();
  const redirectUri = `${getAppBaseUrl()}/api/github/auth/callback`;
  const { state, nonce } = createOAuthState();

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'repo read:user',
    state,
    allow_signup: 'true',
  });

  const url = `https://github.com/login/oauth/authorize?${params.toString()}`;
  const res = NextResponse.json({ url }, { headers: { 'Cache-Control': 'no-store' } });
  setOAuthNonceCookie(res, nonce);
  return res;
}
