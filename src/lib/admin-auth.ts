import crypto from 'node:crypto';
import { and, count, eq, gt } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { adminCredentials, adminSessions } from '../db/schema.ts';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const HASH_KEY_LEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, HASH_KEY_LEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, expectedBuf.length);
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const key = crypto.randomBytes(32);
  const digestA = crypto.createHmac('sha256', key).update(a, 'utf8').digest();
  const digestB = crypto.createHmac('sha256', key).update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function getEnvAdminCredentials(): { username: string; password: string } | null {
  const username = (process.env['ADMIN_USERNAME'] ?? '').trim();
  const password = process.env['ADMIN_PASSWORD'] ?? '';
  if (username && password) {
    return { username, password };
  }
  return null;
}

export async function isPasswordLoginConfigured(): Promise<{
  passwordConfigured: boolean;
  envPasswordActive: boolean;
}> {
  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    return { passwordConfigured: true, envPasswordActive: true };
  }
  const rows = await db.select({ value: count() }).from(adminCredentials);
  return {
    passwordConfigured: (rows[0]?.value ?? 0) > 0,
    envPasswordActive: false,
  };
}

export async function createAdminSession(username: string): Promise<{ token: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(adminSessions).values({
    tokenHash,
    username,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function verifyAdminSession(rawToken: string): Promise<{ username: string } | null> {
  if (!rawToken || rawToken.length < 32 || rawToken.length > 256) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const rows = await db
    .select({ username: adminSessions.username })
    .from(adminSessions)
    .where(and(eq(adminSessions.tokenHash, tokenHash), gt(adminSessions.expiresAt, now)))
    .limit(1);

  return rows[0] ?? null;
}

export async function revokeAdminSession(rawToken: string): Promise<void> {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  await db.delete(adminSessions).where(eq(adminSessions.tokenHash, tokenHash));
}

export async function verifyAdminCredentials(usernameInput: string, passwordInput: string): Promise<string | null> {
  const username = usernameInput.trim();
  if (!username || !passwordInput) return null;

  // Environment-configured credentials always take priority over DB fallback hash
  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    const userOk = timingSafeStringEqual(username, envCreds.username);
    const passOk = timingSafeStringEqual(passwordInput, envCreds.password);
    return userOk && passOk ? envCreds.username : null;
  }

  const rows = await db
    .select({
      username: adminCredentials.username,
      passwordHash: adminCredentials.passwordHash,
    })
    .from(adminCredentials)
    .where(eq(adminCredentials.username, username))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  return verifyPasswordHash(passwordInput, row.passwordHash) ? row.username : null;
}
