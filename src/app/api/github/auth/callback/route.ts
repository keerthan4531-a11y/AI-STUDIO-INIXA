import { NextRequest, NextResponse } from 'next/server';
import { consumeOAuthState } from '@/lib/github/crypto';
import { getAuthenticatedUser, GitHubApiError } from '@/lib/github/client';
import {
  clearOAuthNonceCookie,
  getAppBaseUrl,
  GH_OAUTH_NONCE_COOKIE,
  isGitHubOAuthConfigured,
  setGitHubSessionCookie,
} from '@/lib/github/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeScriptJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function renderPopupResult(
  type: 'INIXA_GITHUB_AUTH_SUCCESS' | 'INIXA_GITHUB_AUTH_ERROR',
  message: string,
  status = 200
): NextResponse {
  const payload = safeScriptJson({ type, message });
  const heading = type === 'INIXA_GITHUB_AUTH_SUCCESS' ? 'GitHub Connected' : 'Connection Failed';
  const accent = type === 'INIXA_GITHUB_AUTH_SUCCESS' ? '#34d399' : '#f87171';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(heading)}</title>
  <style>
    body { margin:0; font-family: ui-sans-serif, system-ui, sans-serif; background:#0B0C10; color:#EAEAEA; display:flex; align-items:center; justify-content:center; min-height:100vh; }
    .card { background:#14161D; border:1px solid rgba(255,255,255,0.1); border-radius:16px; padding:24px 28px; max-width:360px; text-align:center; }
    h1 { font-size:16px; margin:0 0 8px; color:${accent}; }
    p { font-size:13px; color:#8E95A5; margin:0; line-height:1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(message)}</p>
  </div>
  <script>
    (function () {
      var data = ${payload};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(data, window.location.origin);
        }
      } catch (e) {}
      setTimeout(function () { window.close(); }, 300);
    })();
  </script>
</body>
</html>`;

  const res = new NextResponse(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
  clearOAuthNonceCookie(res);
  return res;
}

export async function GET(req: NextRequest) {
  if (!isGitHubOAuthConfigured()) {
    return renderPopupResult(
      'INIXA_GITHUB_AUTH_ERROR',
      'GitHub OAuth is not configured on the server.',
      400
    );
  }

  const { searchParams } = new URL(req.url);
  const errorParam = searchParams.get('error');
  const errorDesc = searchParams.get('error_description');
  if (errorParam) {
    return renderPopupResult(
      'INIXA_GITHUB_AUTH_ERROR',
      errorDesc || `GitHub authorization was cancelled (${errorParam}).`,
      400
    );
  }

  const code = searchParams.get('code')?.trim() || '';
  const state = searchParams.get('state')?.trim() || '';
  const nonceCookie = req.cookies.get(GH_OAUTH_NONCE_COOKIE)?.value || '';

  if (!code || !state) {
    return renderPopupResult(
      'INIXA_GITHUB_AUTH_ERROR',
      'Missing authorization code or state parameter.',
      400
    );
  }

  if (!consumeOAuthState(state, nonceCookie)) {
    return renderPopupResult(
      'INIXA_GITHUB_AUTH_ERROR',
      'OAuth verification failed or expired. Please try connecting again.',
      400
    );
  }

  try {
    const redirectUri = `${getAppBaseUrl()}/api/github/auth/callback`;
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID!.trim(),
        client_secret: process.env.GITHUB_CLIENT_SECRET!.trim(),
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      return renderPopupResult(
        'INIXA_GITHUB_AUTH_ERROR',
        `GitHub token exchange failed (HTTP ${tokenRes.status}).`,
        400
      );
    }

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenJson.access_token) {
      return renderPopupResult(
        'INIXA_GITHUB_AUTH_ERROR',
        tokenJson.error_description || tokenJson.error || 'No access token returned by GitHub.',
        400
      );
    }

    const user = await getAuthenticatedUser(tokenJson.access_token);
    const res = renderPopupResult(
      'INIXA_GITHUB_AUTH_SUCCESS',
      `Connected as @${user.login}. You can close this window.`,
      200
    );

    setGitHubSessionCookie(res, {
      token: tokenJson.access_token,
      login: user.login,
      name: user.name,
      avatarUrl: user.avatarUrl,
      connectedVia: 'oauth',
    });

    return res;
  } catch (err) {
    const message =
      err instanceof GitHubApiError
        ? err.message
        : err instanceof Error
          ? err.message
          : 'Unexpected error while finalizing GitHub OAuth.';
    return renderPopupResult('INIXA_GITHUB_AUTH_ERROR', message, 500);
  }
}
