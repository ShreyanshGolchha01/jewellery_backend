import { Router } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../../core/response';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { validateRequest } from '../../middlewares/validate.middleware';
import { getSummary } from './dashboard.service';

const summaryQuerySchema = z.object({
  shopId: z.coerce.number().int().positive(),
});

export const dashboardRouter = Router();

dashboardRouter.get('/summary', authMiddleware, validateRequest(summaryQuerySchema, 'query'), async (req, res) => {
  const { shopId } = req.query as unknown as { shopId: number };
  const summary = await getSummary(shopId);
  sendSuccess(res, summary, 'Dashboard summary fetched');
});
