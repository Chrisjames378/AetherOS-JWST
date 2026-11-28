import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.js';
import type { DecodedIdToken } from 'firebase-admin/auth';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

type TokenVerifier = (token: string) => Promise<DecodedIdToken>;

/** Dependency-injected verifier keeps authentication behaviour testable without Firebase credentials. */
export function createRequireAuth(verifyIdToken: TokenVerifier) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: Missing token' });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized: Missing token' });
    }

    try {
      req.user = await verifyIdToken(token);
      return next();
    } catch {
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }
  };
}

export const requireAuth = createRequireAuth((token) => adminAuth.verifyIdToken(token));
