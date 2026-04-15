import { z } from 'zod';

export const productStatusSchema = z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']);

export const productTranslationSchema = z.object({
  localeCode: z.string().min(2).max(10),
  nameTranslated: z.string().min(1).max(180),
  descriptionTranslated: z.string().min(1),
});

export const productImageCreateSchema = z.object({
  imageUrl: z.string().url().max(500),
  storageKey: z.string().max(300).optional().nullable(),
  altText: z.string().max(255).optional().nullable(),
  sortOrder: z.number().int().min(1).default(1),
  isPrimary: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const createProductSchema = z.object({
  shopId: z.number().int().positive(),
  productCode: z.string().min(1).max(40),
  sku: z.string().max(80).optional().nullable(),
  categoryId: z.number().int().positive(),
  metalId: z.number().int().positive(),
  purityLabel: z.string().min(1).max(40),
  weightGrams: z.number().positive(),
  nameDefault: z.string().min(1).max(180),
  descriptionDefault: z.string().min(1),
  isFeatured: z.boolean().default(false),
  featuredRank: z.number().int().min(1).default(9999),
  isInStock: z.boolean().default(true),
  stockQty: z.number().int().min(0).default(0),
  status: productStatusSchema.default('ACTIVE'),
  publishedAt: z.iso.datetime().optional().nullable(),
  translationHi: z
    .object({
      nameTranslated: z.string().min(1).max(180),
      descriptionTranslated: z.string().min(1),
    })
    .optional(),
  images: z.array(productImageCreateSchema).optional().default([]),
});

export const updateProductSchema = createProductSchema
  .omit({
    shopId: true,
    productCode: true,
  })
  .partial();

export const listProductsQuerySchema = z.object({
  shopId: z.coerce.number().int().positive(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  locale: z.string().min(2).max(10).default('en'),
  search: z.string().max(120).optional(),
  categoryCode: z.string().max(60).optional(),
  metalCode: z.string().max(30).optional(),
  status: productStatusSchema.optional(),
  isFeatured: z
    .enum(['0', '1'])
    .transform((value) => value === '1')
    .optional(),
  isInStock: z
    .enum(['0', '1'])
    .transform((value) => value === '1')
    .optional(),
  sortBy: z
    .enum(['latest', 'oldest', 'featured', 'price_low', 'price_high', 'weight_low', 'weight_high'])
    .default('latest'),
});

export const productIdParamSchema = z.object({
  productId: z.coerce.number().int().positive(),
});

export const productImageIdParamSchema = z.object({
  productId: z.coerce.number().int().positive(),
  imageId: z.coerce.number().int().positive(),
});

export const featureProductSchema = z.object({
  isFeatured: z.boolean(),
  featuredRank: z.number().int().min(1).default(9999),
});

export const stockUpdateSchema = z.object({
  stockQty: z.number().int().min(0),
  isInStock: z.boolean(),
});

export const productTranslationUpsertSchema = z.object({
  nameTranslated: z.string().min(1).max(180),
  descriptionTranslated: z.string().min(1),
});

export const translationParamSchema = z.object({
  productId: z.coerce.number().int().positive(),
  localeCode: z.string().min(2).max(10),
});

export const imageReorderSchema = z.object({
  images: z.array(
    z.object({
      productImageId: z.number().int().positive(),
      sortOrder: z.number().int().min(1),
    }),
  ),
});
