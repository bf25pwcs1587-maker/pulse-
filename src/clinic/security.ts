import crypto from 'crypto';
import type { UserRole } from './clinicRules.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32);

function getSigningSecret(): Buffer {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) {
    return Buffer.from(configured, 'utf8');
  }
  return EPHEMERAL_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!/^[0-9a-f]{32}$/i.test(salt) || !/^[0-9a-f]{128}$/i.test(expectedHex)) {
    return false;
  }
  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

const VALID_ROLES = new Set<UserRole>(['PATIENT', 'NURSE', 'DOCTOR', 'ADMIN']);
const revokedTokenJtis = new Map<string, number>();

function pruneRevokedTokens(nowSec: number) {
  for (const [jti, exp] of revokedTokenJtis.entries()) {
    if (exp <= nowSec) {
      revokedTokenJtis.delete(jti);
    }
  }
}

export interface SessionClaims {
  jti: string;
  email: string;
  name: string;
  role: UserRole;
  patientId?: string;
  iat: number;
  exp: number;
}

export function signSessionToken(
  payload: Omit<SessionClaims, 'jti' | 'iat' | 'exp'>,
  ttlSeconds = 60 * 60 * 4
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const claims: SessionClaims = {
    ...payload,
    jti: crypto.randomBytes(12).toString('hex'),
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encodedBody = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedBody)
    .digest('base64url');
  return `${encodedBody}.${signature}`;
}

export function verifySessionToken(token: string): SessionClaims | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedBody, providedSig] = parts;
  if (!encodedBody || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedBody)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encodedBody, 'base64url').toString('utf8')) as SessionClaims;
    const nowSec = Math.floor(Date.now() / 1000);
    pruneRevokedTokens(nowSec);
    if (!parsed.exp || typeof parsed.exp !== 'number' || parsed.exp <= nowSec) return null;
    if (!parsed.jti || typeof parsed.jti !== 'string') return null;
    if (revokedTokenJtis.has(parsed.jti)) return null;
    if (!parsed.email || typeof parsed.email !== 'string') return null;
    if (!parsed.role || !VALID_ROLES.has(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string): boolean {
  const claims = verifySessionToken(token);
  if (!claims) return false;
  pruneRevokedTokens(Math.floor(Date.now() / 1000));
  revokedTokenJtis.set(claims.jti, claims.exp);
  return true;
}

export function sanitizeCsvCell(value: string | number): string {
  const raw = String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
