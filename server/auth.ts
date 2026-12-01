import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { getDb } from './db.ts';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function safeSecretEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function getEnvOwnerPassword(): string | null {
  const p = process.env.OWNER_PASSWORD?.trim();
  return p && p.length > 0 ? p : null;
}

export function getOwnerSetupSecret(): string | null {
  const s = process.env.OWNER_SETUP_SECRET?.trim();
  return s && s.length >= 12 ? s : null;
}

export function validateStrongPassword(password: string): string | null {
  if (typeof password !== 'string') return 'Password is required.';
  if (password.length < 12) return 'Password must be at least 12 characters long.';
  if (password.length > 128) return 'Password must not exceed 128 characters.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
    return 'Password must include uppercase, lowercase, and at least one number or symbol.';
  }
  return null;
}

export function isOwnerConfigured(): {
  configured: boolean;
  envControlled: boolean;
  setupSecretConfigured: boolean;
  ownerEmail: string | null;
} {
  const db = getDb();
  const envPass = getEnvOwnerPassword();
  const setupSecret = getOwnerSetupSecret();
  const owner = db.prepare('SELECT id, email FROM owners LIMIT 1').get() as { id: number; email: string } | undefined;
  return {
    configured: Boolean(envPass || owner),
    envControlled: Boolean(envPass),
    setupSecretConfigured: Boolean(setupSecret),
    ownerEmail: owner?.email ?? null,
  };
}

export function createSessionForOwner(ownerId: number): { token: string; expiresAt: string } {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString();

  db.prepare('DELETE FROM owner_sessions WHERE expires_at <= ?').run(now.toISOString());
  db.prepare(`
    INSERT INTO owner_sessions (token_hash, owner_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, ownerId, expiresAt, now.toISOString());

  return { token: rawToken, expiresAt };
}

export interface AuthenticatedRequest extends Request {
  owner?: { id: number; email: string; name: string };
}

export function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Owner authentication required.' });
    return;
  }

  const rawToken = authHeader.slice('Bearer '.length).trim();
  if (!rawToken) {
    res.status(401).json({ error: 'Invalid session token.' });
    return;
  }

  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  const nowIso = new Date().toISOString();

  const row = db.prepare(`
    SELECT s.owner_id, s.expires_at, o.email, o.name
    FROM owner_sessions s
    JOIN owners o ON o.id = s.owner_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(tokenHash, nowIso) as { owner_id: number; expires_at: string; email: string; name: string } | undefined;

  if (!row) {
    res.status(401).json({ error: 'Session expired or unauthorized.' });
    return;
  }

  req.owner = { id: row.owner_id, email: row.email, name: row.name };
  next();
}

export function recordAudit(actor: string, action: string, entityType: string, entityId: string | number | null, details?: unknown): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO audit_logs (actor, action, entity_type, entity_id, details_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(actor, action, entityType, entityId !== null ? String(entityId) : null, details ? JSON.stringify(details) : null, new Date().toISOString());
}
