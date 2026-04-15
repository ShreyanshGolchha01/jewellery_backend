import { z } from 'zod';

export const shopCodeParamSchema = z.object({
  shopCode: z.string().min(1).max(40),
});

export const productCodeParamSchema = z.object({
  shopCode: z.string().min(1).max(40),
  productCode: z.string().min(1).max(40),
});

export const localeQuerySchema = z.object({
  locale: z.string().min(2).max(10).default('en'),
});

export const customerOfferQuerySchema = z.object({
  locale: z.string().min(2).max(10).default('en'),
});

export const customerProductsQuerySchema = z.object({
  locale: z.string().min(2).max(10).default('en'),
  q: z.string().max(120).optional(),
  categoryCode: z.string().max(60).optional(),
  metalCode: z.string().max(30).optional(),
  inStockOnly: z
    .enum(['0', '1'])
    .transform((value) => value === '1')
    .optional(),
  minWeight: z.coerce.number().positive().optional(),
  maxWeight: z.coerce.number().positive().optional(),
  minPrice: z.coerce.number().positive().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  sort: z.enum(['latest', 'price_low', 'price_high', 'popular']).default('latest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(12),
});
