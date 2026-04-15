import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { sendSuccess } from '../../core/response';
import * as authService from './auth.service';

export async function loginHandler(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email: string; password: string };

  const result = await authService.login(email, password, {
    ip: req.ip,
    userAgent: req.get('user-agent') ?? undefined,
  });

  sendSuccess(res, result, 'Login successful', undefined, StatusCodes.OK);
}

export async function refreshHandler(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body as { refreshToken: string };
  const result = await authService.refresh(refreshToken);
  sendSuccess(res, result, 'Token refreshed');
}

export async function meHandler(req: Request, res: Response): Promise<void> {
  sendSuccess(res, req.user!, 'Profile fetched');
}

export async function logoutHandler(req: Request, res: Response): Promise<void> {
  await authService.logout(req.user!, {
    ip: req.ip,
    userAgent: req.get('user-agent') ?? undefined,
  });

  sendSuccess(res, { loggedOut: true }, 'Logout successful');
}
