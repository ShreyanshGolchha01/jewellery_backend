import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../core/errors';
import type { AuthUser } from '../modules/auth/auth.types';

interface TokenPayload {
  adminId: number;
  role: AuthUser['role'];
  email: string;
  fullName: string;
  tokenType: 'access' | 'refresh';
  iat?: number;
  exp?: number;
}

export function authMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    throw new AppError('Missing bearer token', StatusCodes.UNAUTHORIZED, 'UNAUTHORIZED');
  }

  const token = authHeader.slice('Bearer '.length);

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as TokenPayload;

    if (payload.tokenType !== 'access') {
      throw new AppError('Invalid token type', StatusCodes.UNAUTHORIZED, 'UNAUTHORIZED');
    }

    req.user = {
      adminId: payload.adminId,
      role: payload.role,
      email: payload.email,
      fullName: payload.fullName,
    };
    next();
  } catch (_error) {
    throw new AppError('Invalid or expired token', StatusCodes.UNAUTHORIZED, 'UNAUTHORIZED');
  }
}
