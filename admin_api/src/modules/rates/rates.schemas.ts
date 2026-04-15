import { z } from 'zod';

export const rateTypeSchema = z.enum(['LIVE', 'SHOP']);

export const listCurrentRatesQuerySchema = z.object({
  shopId: z.coerce.number().int().positive(),
});

export const updateRatesSchema = z.object({
  shopId: z.number().int().positive(),
  rateType: rateTypeSchema,
  changeNote: z.string().max(255).optional().nullable(),
  updates: z
    .array(
      z.object({
        metalId: z.number().int().positive(),
        newRatePer10g: z.number().positive(),
      }),
    )
    .min(1),
});

export const rateHistoryQuerySchema = z.object({
  shopId: z.coerce.number().int().positive(),
  metalId: z.coerce.number().int().positive().optional(),
  rateType: rateTypeSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
