import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { validateRequest } from '../../middlewares/validate.middleware';
import { loginHandler, logoutHandler, meHandler, refreshHandler } from './auth.controller';
import { loginSchema, refreshTokenSchema } from './auth.schemas';

export const authRouter = Router();

authRouter.post('/login', validateRequest(loginSchema), loginHandler);
authRouter.post('/refresh', validateRequest(refreshTokenSchema), refreshHandler);
authRouter.post('/logout', authMiddleware, logoutHandler);
authRouter.get('/me', authMiddleware, meHandler);
