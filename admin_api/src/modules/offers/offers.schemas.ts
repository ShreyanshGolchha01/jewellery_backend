import { z } from 'zod';

export const offerTranslationSchema = z.object({
  localeCode: z.string().min(2).max(10),
  titleTranslated: z.string().min(1).max(180),
  descriptionTranslated: z.string().min(1),
  validityLabelTranslated: z.string().max(120).optional().nullable(),
});

export const createOfferSchema = z.object({
  shopId: z.number().int().positive(),
  offerCode: z.string().min(1).max(50),
  titleDefault: z.string().min(1).max(180),
  descriptionDefault: z.string().min(1),
  validityLabelDefault: z.string().max(120).optional().nullable(),
  validFrom: z.iso.date().optional().nullable(),
  validTo: z.iso.date().optional().nullable(),
  imageUrl: z.string().url().max(500),
  priority: z.number().int().min(1).default(100),
  isActive: z.boolean().default(true),
  translationHi: z
    .object({
      titleTranslated: z.string().min(1).max(180),
      descriptionTranslated: z.string().min(1),
      validityLabelTranslated: z.string().max(120).optional().nullable(),
    })
    .optional(),
});

export const updateOfferSchema = createOfferSchema
  .omit({
    shopId: true,
    offerCode: true,
  })
  .partial();

export const listOffersQuerySchema = z.object({
  shopId: z.coerce.number().int().positive(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  locale: z.string().min(2).max(10).default('en'),
  isActive: z
    .enum(['0', '1'])
    .transform((value) => value === '1')
    .optional(),
  validOn: z.iso.date().optional(),
  search: z.string().max(120).optional(),
  sortBy: z.enum(['priority', 'latest', 'oldest']).default('priority'),
});

export const offerIdParamSchema = z.object({
  offerId: z.coerce.number().int().positive(),
});

export const translationParamSchema = z.object({
  offerId: z.coerce.number().int().positive(),
  localeCode: z.string().min(2).max(10),
});

export const toggleOfferSchema = z.object({
  isActive: z.boolean(),
});
