import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { isAppError } from '../core/errors';

export function errorMiddleware(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (isAppError(error)) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      code: error.code,
      details: error.details,
    });
    return;
  }

  const message = error instanceof Error ? error.message : 'Internal server error';
  res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
    success: false,
    message,
    code: 'INTERNAL_SERVER_ERROR',
  });
}
