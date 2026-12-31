import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { count, eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifyAdminSession } from '../lib/admin-auth.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  authMethod?: 'password' | 'firebase';
  ownerAccount?: {
    id: number;
    uid: string;
    email: string;
    displayName: string;
    role: string;
  };
}

export async function syncUserAccount(decoded: DecodedIdToken) {
  const email = (decoded.email ?? '').trim().toLowerCase();
  const displayName = (decoded.name ?? '').trim();
  const configuredOwnerEmail = (process.env['OWNER_EMAIL'] ?? '').trim().toLowerCase();

  try {
    const existingRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, decoded.uid))
      .limit(1);

    const existing = existingRows[0];
    const shouldForceOwner = Boolean(configuredOwnerEmail && email === configuredOwnerEmail);

    if (existing) {
      const nextRole = shouldForceOwner ? 'owner' : existing.role;
      const [updated] = await db
        .update(users)
        .set({
          email: email || existing.email,
          displayName: displayName || existing.displayName,
          role: nextRole,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, decoded.uid))
        .returning();
      return updated;
    }

    const [inserted] = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        displayName,
        role: shouldForceOwner ? 'owner' : 'guest',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName,
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted;
  } catch (error) {
    console.error('Database user sync failed:', error);
    throw new Error('Authentication service unavailable. Please try again.', { cause: error });
  }
}

export async function hasAnyOwner(): Promise<boolean> {
  try {
    const configuredOwnerEmail = (process.env['OWNER_EMAIL'] ?? '').trim().toLowerCase();
    if (configuredOwnerEmail) {
      return true;
    }
    const result = await db
      .select({ value: count() })
      .from(users)
      .where(eq(users.role, 'owner'));
    return (result[0]?.value ?? 0) > 0;
  } catch (error) {
    console.error('Owner existence check failed:', error);
    throw new Error('Authentication service unavailable.', { cause: error });
  }
}

export const requireFirebaseAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.authMethod = 'firebase';
    const synced = await syncUserAccount(decoded);
    req.ownerAccount = synced;
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const requireOwner = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  // 1. Check PostgreSQL-backed admin username/password session token first
  try {
    const session = await verifyAdminSession(token);
    if (session) {
      req.authMethod = 'password';
      req.ownerAccount = {
        id: 0,
        uid: `admin:${session.username}`,
        email: `${session.username}@hillnestresort.local`,
        displayName: session.username,
        role: 'owner',
      };
      next();
      return;
    }
  } catch (error) {
    console.error('Admin session verification failed:', error);
    res.status(500).json({ error: 'Authentication service unavailable.' });
    return;
  }

  // 2. Fallback to Firebase ID token verification for Google-authenticated owners
  await requireFirebaseAuth(req, res, () => {
    if (!req.ownerAccount || req.ownerAccount.role !== 'owner') {
      res.status(403).json({
        error: 'Access denied. Only authorized Hill Nest Resort owners can access this resource.',
      });
      return;
    }
    next();
  });
};
