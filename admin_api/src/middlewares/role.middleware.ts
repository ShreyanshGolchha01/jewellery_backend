import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { AppError } from '../core/errors';
import type { AdminRole } from '../modules/auth/auth.types';

export function roleGuard(allowedRoles: AdminRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError('Unauthorized', StatusCodes.UNAUTHORIZED, 'UNAUTHORIZED');
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError('Forbidden', StatusCodes.FORBIDDEN, 'FORBIDDEN');
    }

    next();
  };
}
