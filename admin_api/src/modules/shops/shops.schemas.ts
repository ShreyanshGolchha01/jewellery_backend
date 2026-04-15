import { z } from 'zod';

const timePattern = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

export const shopIdParamSchema = z.object({
  shopId: z.coerce.number().int().positive(),
});

export const updateShopProfileSchema = z.object({
  code: z.string().min(1).max(40).optional(),
  name: z.string().min(1).max(180).optional(),
  addressLine1: z.string().min(1).max(255).optional(),
  city: z.string().min(1).max(120).optional(),
  state: z.string().min(1).max(120).optional(),
  pincode: z.string().min(1).max(20).optional(),
  country: z.string().min(1).max(120).optional(),
  primaryPhone: z.string().min(1).max(20).optional(),
  secondaryPhone: z.string().max(20).optional().nullable(),
  whatsapp: z.string().max(20).optional().nullable(),
  email: z.string().email().max(190).optional().nullable(),
  timezone: z.string().min(1).max(64).optional(),
  isActive: z.boolean().optional(),
});

export const upsertBusinessHoursSchema = z.object({
  hours: z
    .array(
      z.object({
        weekdayNo: z.number().int().min(1).max(7),
        openTime: z.string().regex(timePattern).optional().nullable(),
        closeTime: z.string().regex(timePattern).optional().nullable(),
        isClosed: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(7),
});

export const overrideModeSchema = z.enum(['AUTO', 'FORCE_OPEN', 'FORCE_CLOSED']);

export const updateShopStatusOverrideSchema = z
  .object({
    mode: overrideModeSchema,
    note: z.string().max(255).optional().nullable(),
    startsAt: z.iso.datetime().optional().nullable(),
    endsAt: z.iso.datetime().optional().nullable(),
    isActive: z.boolean().default(true),
  })
  .refine((value) => {
    if (!value.startsAt || !value.endsAt) {
      return true;
    }

    return new Date(value.startsAt).getTime() <= new Date(value.endsAt).getTime();
  }, 'startsAt must be less than or equal to endsAt');

export const bankIdParamSchema = z.object({
  shopId: z.coerce.number().int().positive(),
  bankId: z.coerce.number().int().positive(),
});

export const createBankAccountSchema = z.object({
  bankName: z.string().min(1).max(180),
  accountHolder: z.string().min(1).max(180),
  accountNumber: z.string().min(1).max(50),
  ifscCode: z.string().min(1).max(20),
  upiId: z.string().max(120).optional().nullable(),
  isPrimary: z.boolean().default(true),
});

export const updateBankAccountSchema = createBankAccountSchema.partial();
