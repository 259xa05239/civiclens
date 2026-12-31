import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

// Signing key lives strictly in server memory when SESSION_SECRET env var is unset
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getSigningSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SECRET;
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const revokedTokenHashes = new Set<string>();

function hashForRevocation(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasscodeHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(passcode, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function verifyPlaintextPasscode(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

interface AdminTokenPayload {
  role: 'admin';
  exp: number;
  jti: string;
}

export function issueAdminToken(): string {
  const payload: AdminTokenPayload = {
    role: 'admin',
    exp: Date.now() + TOKEN_TTL_MS,
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function revokeAdminToken(token: string): void {
  revokedTokenHashes.add(hashForRevocation(token));
}

function verifyAdminToken(token: string): boolean {
  if (revokedTokenHashes.has(hashForRevocation(token))) {
    return false;
  }
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;
  try {
    const expected = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return false;
    }
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as AdminTokenPayload;
    return payload.role === 'admin' && Boolean(payload.exp) && Date.now() <= payload.exp;
  } catch {
    return false;
  }
}

export interface AdminRequest extends Request {
  adminToken?: string;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

export function requireAdmin(req: AdminRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: 'Administrator sign-in is required.' });
    return;
  }
  req.adminToken = token;
  next();
}
