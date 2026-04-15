import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { AppError } from '../core/errors';

export function notFoundMiddleware(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError('Route not found', StatusCodes.NOT_FOUND, 'NOT_FOUND'));
}
