interface RateLimitRecord {
  count: number;
  resetTime: number;
}

export interface RateLimitResult {
  allowed: boolean;
  ip: string;
  limit: number;
  remaining: number;
  resetTime: number;
  retryAfter: number;
}

const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_MAX_REQUESTS = 50;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

const rateLimitMap = new Map<string, RateLimitRecord>();
let lastCleanup = Date.now();

function cleanupStaleEntries(now: number): void {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, record] of rateLimitMap.entries()) {
    if (now > record.resetTime) {
      rateLimitMap.delete(key);
    }
  }
}

export function getClientIP(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-real-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown-ip'
  );
}

export function checkRateLimit(
  req: Request,
  deviceId: string,
  maxRequests = DEFAULT_MAX_REQUESTS,
  windowMs = DEFAULT_WINDOW_MS
): RateLimitResult {
  const now = Date.now();
  cleanupStaleEntries(now);

  const ip = getClientIP(req);
  const rateLimitKey = `${ip}-${deviceId}`;
  const existing = rateLimitMap.get(rateLimitKey);

  if (!existing || now > existing.resetTime) {
    const resetTime = now + windowMs;
    rateLimitMap.set(rateLimitKey, { count: 1, resetTime });
    return {
      allowed: true,
      ip,
      limit: maxRequests,
      remaining: maxRequests - 1,
      resetTime,
      retryAfter: 0,
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      ip,
      limit: maxRequests,
      remaining: 0,
      resetTime: existing.resetTime,
      retryAfter: Math.ceil((existing.resetTime - now) / 1000),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    ip,
    limit: maxRequests,
    remaining: maxRequests - existing.count,
    resetTime: existing.resetTime,
    retryAfter: 0,
  };
}
