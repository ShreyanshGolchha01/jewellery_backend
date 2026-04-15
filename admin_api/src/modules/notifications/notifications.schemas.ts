import { z } from 'zod';

export const notificationKindSchema = z.enum(['general', 'rate', 'offer', 'status']);

export const createNotificationSchema = z.object({
  shopId: z.number().int().positive(),
  kind: notificationKindSchema.default('general'),
  titleDefault: z.string().min(1).max(180),
  messageDefault: z.string().min(1),
  isActive: z.boolean().default(true),
  translationHi: z
    .object({
      titleTranslated: z.string().min(1).max(180),
      messageTranslated: z.string().min(1),
    })
    .optional(),
});

export const updateNotificationSchema = createNotificationSchema
  .omit({
    shopId: true,
  })
  .partial();

export const listNotificationsQuerySchema = z.object({
  shopId: z.coerce.number().int().positive(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  locale: z.string().min(2).max(10).default('en'),
  kind: notificationKindSchema.optional(),
  isActive: z
    .enum(['0', '1'])
    .transform((value) => value === '1')
    .optional(),
  search: z.string().max(120).optional(),
});

export const notificationIdParamSchema = z.object({
  notificationId: z.coerce.number().int().positive(),
});

export const translationParamSchema = z.object({
  notificationId: z.coerce.number().int().positive(),
  localeCode: z.string().min(2).max(10),
});

export const upsertNotificationTranslationSchema = z.object({
  titleTranslated: z.string().min(1).max(180),
  messageTranslated: z.string().min(1),
});

export const toggleActiveSchema = z.object({
  isActive: z.boolean(),
});
