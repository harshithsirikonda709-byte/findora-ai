import type { NextFunction, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AppConfig } from '../config.ts';
import { verifyToken } from '../utils/crypto.ts';

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  contactMode: string;
  role: string;
  isDemo: boolean;
  createdAt: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  contact_mode: string;
  role: string;
  is_demo: number;
  created_at: string;
}

function resolveUserFromRequest(
  req: Request,
  db: DatabaseSync,
  config: AppConfig
): AuthenticatedUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;

  const payload = verifyToken(token, config.jwtSecret);
  if (!payload) return null;

  const row = db
    .prepare(
      'SELECT id, email, display_name, contact_mode, role, is_demo, created_at FROM users WHERE id = ?'
    )
    .get(payload.sub) as UserRow | undefined;

  if (!row) return null;

  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    contactMode: row.contact_mode,
    role: row.role,
    isDemo: row.is_demo === 1,
    createdAt: row.created_at,
  };
}

export function requireAuth(db: DatabaseSync, config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = resolveUserFromRequest(req, db, config);
    if (!user) {
      res.status(401).json({
        error: 'Authentication required. Please sign in and provide a valid Bearer token.',
      });
      return;
    }
    req.user = user;
    next();
  };
}

export function optionalAuth(db: DatabaseSync, config: AppConfig) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = resolveUserFromRequest(req, db, config);
    if (user) {
      req.user = user;
    }
    next();
  };
}
