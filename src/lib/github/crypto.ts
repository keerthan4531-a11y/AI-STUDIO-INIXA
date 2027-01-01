import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

interface OAuthStateEntry {
  nonceHash: string;
  expiresAt: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_STATE_ENTRIES = 500;

declare global {
  var __inixaGhSecretKey: Buffer | undefined;
  var __inixaGhOAuthStates: Map<string, OAuthStateEntry> | undefined;
}

function getSecretKey(): Buffer {
  const configured = process.env.GITHUB_TOKEN_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return createHash('sha256').update(configured).digest();
  }
  if (!globalThis.__inixaGhSecretKey) {
    globalThis.__inixaGhSecretKey = randomBytes(32);
  }
  return globalThis.__inixaGhSecretKey;
}

function getStateStore(): Map<string, OAuthStateEntry> {
  if (!globalThis.__inixaGhOAuthStates) {
    globalThis.__inixaGhOAuthStates = new Map<string, OAuthStateEntry>();
  }
  return globalThis.__inixaGhOAuthStates;
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function safeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Encrypts a short string payload (e.g. GitHub access token) using AES-256-GCM.
 */
export function sealToken(payload: string): string {
  const key = getSecretKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

/**
 * Decrypts a sealed AES-256-GCM payload. Returns null if tampered or invalid.
 */
export function unsealToken(sealed: string): string | null {
  try {
    const parts = sealed.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const key = getSecretKey();
    const iv = Buffer.from(ivB64, 'base64url');
    const authTag = Buffer.from(tagB64, 'base64url');
    const data = Buffer.from(dataB64, 'base64url');
    if (iv.length !== 12 || authTag.length !== 16) return null;
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function createOAuthState(): { state: string; nonce: string } {
  const store = getStateStore();
  const now = Date.now();
  // Prune expired entries first
  for (const [k, entry] of store.entries()) {
    if (now > entry.expiresAt) store.delete(k);
  }
  while (store.size >= MAX_STATE_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
    else break;
  }

  const state = randomBytes(24).toString('base64url');
  const nonce = randomBytes(24).toString('base64url');
  store.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(state: string, nonceCookie: string): boolean {
  if (!state || !nonceCookie) return false;
  const store = getStateStore();
  const entry = store.get(state);
  store.delete(state); // Single-use strictly
  if (!entry) return false;
  if (Date.now() > entry.expiresAt) return false;
  return safeHexEqual(entry.nonceHash, sha256Hex(nonceCookie));
}
