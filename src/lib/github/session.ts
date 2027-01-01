import { NextRequest, NextResponse } from 'next/server';
import { sealToken, unsealToken } from './crypto';
import { isRequestAuthorized } from '../chat/origin';

export const GH_SESSION_COOKIE = 'inixa_gh_session';
export const GH_OAUTH_NONCE_COOKIE = 'inixa_gh_oauth_nonce';

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface GitHubSessionPayload {
  token: string;
  login: string;
  avatarUrl?: string;
  name?: string;
  connectedVia: 'oauth' | 'pat';
}

export function assertGitHubMutationOrigin(req: Request): { ok: boolean; origin: string } {
  const { allowed, origin } = isRequestAuthorized(req);
  return { ok: allowed, origin };
}

export function getAppBaseUrl(): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  return '';
}

export function isGitHubOAuthConfigured(): boolean {
  return Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() &&
      process.env.GITHUB_CLIENT_SECRET?.trim() &&
      getAppBaseUrl()
  );
}

export function setGitHubSessionCookie(res: NextResponse, payload: GitHubSessionPayload): void {
  const sealed = sealToken(JSON.stringify(payload));
  res.cookies.set(GH_SESSION_COOKIE, sealed, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearGitHubSessionCookie(res: NextResponse): void {
  res.cookies.set(GH_SESSION_COOKIE, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: 0,
  });
}

export function setOAuthNonceCookie(res: NextResponse, nonce: string): void {
  res.cookies.set(GH_OAUTH_NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/api/github/auth/callback',
    maxAge: 600,
  });
}

export function clearOAuthNonceCookie(res: NextResponse): void {
  res.cookies.set(GH_OAUTH_NONCE_COOKIE, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/api/github/auth/callback',
    maxAge: 0,
  });
}

export function readGitHubSession(req: NextRequest): GitHubSessionPayload | null {
  const raw = req.cookies.get(GH_SESSION_COOKIE)?.value;
  if (!raw) return null;
  const unsealed = unsealToken(raw);
  if (!unsealed) return null;
  try {
    const parsed = JSON.parse(unsealed) as GitHubSessionPayload;
    if (!parsed?.token || typeof parsed.token !== 'string' || !parsed.login) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
