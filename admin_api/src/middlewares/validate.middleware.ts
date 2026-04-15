import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { z } from 'zod';
import { AppError } from '../core/errors';

type Source = 'body' | 'query' | 'params';

export function validateRequest<T>(schema: z.ZodType<T>, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parseResult = schema.safeParse(req[source]);

    if (!parseResult.success) {
      throw new AppError('Validation failed', StatusCodes.BAD_REQUEST, 'VALIDATION_ERROR', parseResult.error.flatten());
    }

    (req as Request)[source] = parseResult.data as Request[Source];
    next();
  };
}
