import { timingSafeEqual } from 'node:crypto';

const ALLOWED_DOMAINS = [
  'localhost',
  '127.0.0.1',
  'ai-studio-inixa.vercel.app',
  'inixa.vercel.app',
  'vercel.app',
  'run.app',
  'aistudio.google.com',
];

function safeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function isRequestAuthorized(req: Request): { allowed: boolean; origin: string } {
  const origin = req.headers.get('origin') || req.headers.get('referer') || '';
  const requestHost = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .split(':')[0]
    .toLowerCase();

  let isOriginAllowed = !origin;
  if (origin) {
    try {
      const originHostname = new URL(origin).hostname.toLowerCase();
      isOriginAllowed =
        (!!requestHost && originHostname === requestHost) ||
        ALLOWED_DOMAINS.some(
          (domain) => originHostname === domain || originHostname.endsWith(`.${domain}`)
        );
    } catch {
      isOriginAllowed = false;
    }
  }

  const serverSecret = process.env.INIXA_PROXY_SECRET;
  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();
  const hasValidServerSecret = Boolean(serverSecret && bearerToken && safeEquals(bearerToken, serverSecret));

  return {
    allowed: isOriginAllowed || hasValidServerSecret,
    origin,
  };
}
