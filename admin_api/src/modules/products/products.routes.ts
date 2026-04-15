import { Router } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db, withTransaction } from '../../config/database';
import { logAudit } from '../../core/audit';
import { AppError } from '../../core/errors';
import { sendSuccess } from '../../core/response';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleGuard } from '../../middlewares/role.middleware';
import { validateRequest } from '../../middlewares/validate.middleware';
import type { AdminRole } from '../auth/auth.types';
import {
  createProductSchema,
  featureProductSchema,
  imageReorderSchema,
  listProductsQuerySchema,
  productIdParamSchema,
  productImageCreateSchema,
  productImageIdParamSchema,
  productTranslationUpsertSchema,
  stockUpdateSchema,
  translationParamSchema,
  updateProductSchema,
} from './products.schemas';

const PRODUCT_WRITE_ROLES: AdminRole[] = ['SUPER_ADMIN', 'EDITOR'];

interface ProductRow extends RowDataPacket {
  product_id: number;
  shop_id: number;
  product_code: string;
  sku: string | null;
  category_id: number;
  category_code: string;
  category_name: string;
  metal_id: number;
  metal_code: string;
  metal_name: string;
  purity_label: string;
  weight_grams: number;
  name_default: string;
  description_default: string;
  locale_name: string | null;
  locale_description: string | null;
  hi_name: string | null;
  hi_description: string | null;
  is_featured: number;
  featured_rank: number;
  is_in_stock: number;
  stock_qty: number;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  image_url: string | null;
  estimated_price: number | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

interface ProductTranslationRow extends RowDataPacket {
  locale_code: string;
  name_translated: string;
  description_translated: string;
}

interface ProductImageRow extends RowDataPacket {
  product_image_id: number;
  image_url: string;
  storage_key: string | null;
  alt_text: string | null;
  sort_order: number;
  is_primary: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface ProductCountRow extends RowDataPacket {
  total: number;
}

function productSortClause(sortBy: string): string {
  const sortMap: Record<string, string> = {
    latest: 'p.product_id DESC',
    oldest: 'p.product_id ASC',
    featured: 'p.is_featured DESC, p.featured_rank ASC, p.product_id DESC',
    price_low: 'estimated_price ASC, p.product_id DESC',
    price_high: 'estimated_price DESC, p.product_id DESC',
    weight_low: 'p.weight_grams ASC, p.product_id DESC',
    weight_high: 'p.weight_grams DESC, p.product_id DESC',
  };

  return sortMap[sortBy] ?? sortMap.latest;
}

function mapProduct(row: ProductRow, translations: ProductTranslationRow[] = [], images: ProductImageRow[] = []) {
  const nameMap: Record<string, string> = { en: row.name_default };
  const descriptionMap: Record<string, string> = { en: row.description_default };

  for (const translation of translations) {
    nameMap[translation.locale_code] = translation.name_translated;
    descriptionMap[translation.locale_code] = translation.description_translated;
  }

  if (!nameMap.hi) {
    nameMap.hi = row.hi_name ?? row.name_default;
  }

  if (!descriptionMap.hi) {
    descriptionMap.hi = row.hi_description ?? row.description_default;
  }

  return {
    productId: row.product_id,
    id: row.product_code,
    code: row.product_code,
    sku: row.sku,
    shopId: row.shop_id,
    categoryId: row.category_id,
    categoryCode: row.category_code,
    category: row.category_name,
    metalId: row.metal_id,
    metalCode: row.metal_code,
    metalType: row.metal_name,
    purity: row.purity_label,
    weight: row.weight_grams,
    name: row.locale_name ?? row.name_default,
    description: row.locale_description ?? row.description_default,
    imageUrl: row.image_url,
    estimatedPrice: row.estimated_price,
    isFeatured: row.is_featured === 1,
    featuredRank: row.featured_rank,
    isInStock: row.is_in_stock === 1,
    stockQty: row.stock_qty,
    status: row.status,
    localizedNames: nameMap,
    localizedDescriptions: descriptionMap,
    images: images.map((image) => ({
      productImageId: image.product_image_id,
      imageUrl: image.image_url,
      storageKey: image.storage_key,
      altText: image.alt_text,
      sortOrder: image.sort_order,
      isPrimary: image.is_primary === 1,
      isActive: image.is_active === 1,
      createdAt: image.created_at,
      updatedAt: image.updated_at,
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
  };
}

async function getProductById(productId: number, localeCode: string) {
  const [rows] = await db.query<ProductRow[]>(
    `SELECT
      p.product_id,
      p.shop_id,
      p.product_code,
      p.sku,
      p.category_id,
      c.category_code,
      c.name_default AS category_name,
      p.metal_id,
      m.metal_code,
      m.metal_name,
      p.purity_label,
      p.weight_grams,
      p.name_default,
      p.description_default,
      pt_locale.name_translated AS locale_name,
      pt_locale.description_translated AS locale_description,
      pt_hi.name_translated AS hi_name,
      pt_hi.description_translated AS hi_description,
      p.is_featured,
      p.featured_rank,
      p.is_in_stock,
      p.stock_qty,
      p.status,
      img.image_url,
      ROUND((IFNULL(rc_live.rate_per_10g, 0) / 10) * p.weight_grams, 2) AS estimated_price,
      p.created_at,
      p.updated_at,
      p.published_at
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     JOIN metals m ON m.metal_id = p.metal_id
     LEFT JOIN product_translations pt_locale
       ON pt_locale.product_id = p.product_id
      AND pt_locale.locale_code = ?
     LEFT JOIN product_translations pt_hi
       ON pt_hi.product_id = p.product_id
      AND pt_hi.locale_code = 'hi'
     LEFT JOIN product_images img
       ON img.product_id = p.product_id
      AND img.is_primary = 1
      AND img.is_active = 1
     LEFT JOIN rate_cards_current rc_live
       ON rc_live.shop_id = p.shop_id
      AND rc_live.metal_id = p.metal_id
      AND rc_live.rate_type = 'LIVE'
     WHERE p.product_id = ?
     LIMIT 1`,
    [localeCode, productId],
  );

  const row = rows[0];

  if (!row) {
    return null;
  }

  const [translations] = await db.query<ProductTranslationRow[]>(
    `SELECT locale_code, name_translated, description_translated
     FROM product_translations
     WHERE product_id = ?`,
    [productId],
  );

  const [images] = await db.query<ProductImageRow[]>(
    `SELECT
      product_image_id,
      image_url,
      storage_key,
      alt_text,
      sort_order,
      is_primary,
      is_active,
      created_at,
      updated_at
     FROM product_images
     WHERE product_id = ?
     ORDER BY is_primary DESC, sort_order ASC, product_image_id ASC`,
    [productId],
  );

  return mapProduct(row, translations, images);
}

export const productsRouter = Router();

productsRouter.use(authMiddleware);

productsRouter.get('/', validateRequest(listProductsQuerySchema, 'query'), async (req, res) => {
  const query = req.query as unknown as {
    shopId: number;
    page: number;
    pageSize: number;
    locale: string;
    search?: string;
    categoryCode?: string;
    metalCode?: string;
    status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
    isFeatured?: boolean;
    isInStock?: boolean;
    sortBy: string;
  };

  const where: string[] = ['p.shop_id = ?'];
  const whereParams: unknown[] = [query.shopId];

  if (query.categoryCode) {
    where.push('c.category_code = ?');
    whereParams.push(query.categoryCode);
  }

  if (query.metalCode) {
    where.push('m.metal_code = ?');
    whereParams.push(query.metalCode);
  }

  if (query.status) {
    where.push('p.status = ?');
    whereParams.push(query.status);
  }

  if (typeof query.isFeatured === 'boolean') {
    where.push('p.is_featured = ?');
    whereParams.push(query.isFeatured ? 1 : 0);
  }

  if (typeof query.isInStock === 'boolean') {
    where.push('p.is_in_stock = ?');
    whereParams.push(query.isInStock ? 1 : 0);
  }

  if (query.search?.trim()) {
    const keyword = `%${query.search.trim()}%`;
    where.push(
      `(p.product_code LIKE ? OR p.name_default LIKE ? OR p.description_default LIKE ? OR c.name_default LIKE ? OR m.metal_name LIKE ? OR p.purity_label LIKE ? OR pt_locale.name_translated LIKE ? OR pt_locale.description_translated LIKE ?)`,
    );
    whereParams.push(keyword, keyword, keyword, keyword, keyword, keyword, keyword, keyword);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const sortClause = productSortClause(query.sortBy);

  const [rows] = await db.query<ProductRow[]>(
    `SELECT
      p.product_id,
      p.shop_id,
      p.product_code,
      p.sku,
      p.category_id,
      c.category_code,
      c.name_default AS category_name,
      p.metal_id,
      m.metal_code,
      m.metal_name,
      p.purity_label,
      p.weight_grams,
      p.name_default,
      p.description_default,
      pt_locale.name_translated AS locale_name,
      pt_locale.description_translated AS locale_description,
      pt_hi.name_translated AS hi_name,
      pt_hi.description_translated AS hi_description,
      p.is_featured,
      p.featured_rank,
      p.is_in_stock,
      p.stock_qty,
      p.status,
      img.image_url,
      ROUND((IFNULL(rc_live.rate_per_10g, 0) / 10) * p.weight_grams, 2) AS estimated_price,
      p.created_at,
      p.updated_at,
      p.published_at
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     JOIN metals m ON m.metal_id = p.metal_id
     LEFT JOIN product_translations pt_locale
       ON pt_locale.product_id = p.product_id
      AND pt_locale.locale_code = ?
     LEFT JOIN product_translations pt_hi
       ON pt_hi.product_id = p.product_id
      AND pt_hi.locale_code = 'hi'
     LEFT JOIN product_images img
       ON img.product_id = p.product_id
      AND img.is_primary = 1
      AND img.is_active = 1
     LEFT JOIN rate_cards_current rc_live
       ON rc_live.shop_id = p.shop_id
      AND rc_live.metal_id = p.metal_id
      AND rc_live.rate_type = 'LIVE'
     ${whereClause}
     ORDER BY ${sortClause}
     LIMIT ? OFFSET ?`,
    [query.locale, ...whereParams, query.pageSize, (query.page - 1) * query.pageSize],
  );

  const [countRows] = await db.query<ProductCountRow[]>(
    `SELECT COUNT(DISTINCT p.product_id) AS total
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     JOIN metals m ON m.metal_id = p.metal_id
     LEFT JOIN product_translations pt_locale
       ON pt_locale.product_id = p.product_id
      AND pt_locale.locale_code = ?
     ${whereClause}`,
    [query.locale, ...whereParams],
  );

  const data = rows.map((row) => mapProduct(row));
  sendSuccess(res, data, 'Products fetched', {
    page: query.page,
    pageSize: query.pageSize,
    total: countRows[0]?.total ?? 0,
  });
});

productsRouter.get('/:productId', validateRequest(productIdParamSchema, 'params'), async (req, res) => {
  const { productId } = req.params as unknown as { productId: number };
  const locale = typeof req.query.locale === 'string' ? req.query.locale : 'en';

  const product = await getProductById(productId, locale);

  if (!product) {
    throw new AppError('Product not found', StatusCodes.NOT_FOUND, 'PRODUCT_NOT_FOUND');
  }

  sendSuccess(res, product, 'Product fetched');
});

productsRouter.post('/', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(createProductSchema), async (req, res) => {
  const payload = req.body as {
    shopId: number;
    productCode: string;
    sku?: string | null;
    categoryId: number;
    metalId: number;
    purityLabel: string;
    weightGrams: number;
    nameDefault: string;
    descriptionDefault: string;
    isFeatured: boolean;
    featuredRank: number;
    isInStock: boolean;
    stockQty: number;
    status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
    publishedAt?: string | null;
    translationHi?: { nameTranslated: string; descriptionTranslated: string };
    images?: Array<{
      imageUrl: string;
      storageKey?: string | null;
      altText?: string | null;
      sortOrder: number;
      isPrimary: boolean;
      isActive: boolean;
    }>;
  };

  const productId = await withTransaction(async (connection) => {
    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO products (
        shop_id,
        product_code,
        sku,
        category_id,
        metal_id,
        purity_label,
        weight_grams,
        name_default,
        description_default,
        is_featured,
        featured_rank,
        is_in_stock,
        stock_qty,
        status,
        created_by,
        updated_by,
        published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        payload.shopId,
        payload.productCode,
        payload.sku ?? null,
        payload.categoryId,
        payload.metalId,
        payload.purityLabel,
        payload.weightGrams,
        payload.nameDefault,
        payload.descriptionDefault,
        payload.isFeatured ? 1 : 0,
        payload.featuredRank,
        payload.isInStock ? 1 : 0,
        payload.stockQty,
        payload.status,
        req.user!.adminId,
        req.user!.adminId,
        payload.publishedAt ?? null,
      ],
    );

    const newProductId = insertResult.insertId;

    if (payload.translationHi) {
      await connection.execute(
        `INSERT INTO product_translations (
          product_id,
          locale_code,
          name_translated,
          description_translated
        ) VALUES (?, 'hi', ?, ?)
        ON DUPLICATE KEY UPDATE
          name_translated = VALUES(name_translated),
          description_translated = VALUES(description_translated),
          updated_at = NOW()`,
        [newProductId, payload.translationHi.nameTranslated, payload.translationHi.descriptionTranslated],
      );
    }

    const images = payload.images ?? [];
    let primaryAssigned = false;

    for (let index = 0; index < images.length; index += 1) {
      const image = images[index];
      const shouldBePrimary = image.isPrimary || (!primaryAssigned && index === 0);

      await connection.execute(
        `INSERT INTO product_images (
          product_id,
          image_url,
          storage_key,
          alt_text,
          sort_order,
          is_primary,
          is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          newProductId,
          image.imageUrl,
          image.storageKey ?? null,
          image.altText ?? null,
          image.sortOrder,
          shouldBePrimary ? 1 : 0,
          image.isActive ? 1 : 0,
        ],
      );

      if (shouldBePrimary) {
        primaryAssigned = true;
      }
    }

    return newProductId;
  });

  const createdProduct = await getProductById(productId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'products',
    entityId: productId,
    action: 'INSERT',
    afterJson: createdProduct,
    req,
  });

  sendSuccess(res, createdProduct, 'Product created', undefined, StatusCodes.CREATED);
});

productsRouter.put('/:productId', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(productIdParamSchema, 'params'), validateRequest(updateProductSchema), async (req, res) => {
  const { productId } = req.params as unknown as { productId: number };
  const payload = req.body as {
    sku?: string | null;
    categoryId?: number;
    metalId?: number;
    purityLabel?: string;
    weightGrams?: number;
    nameDefault?: string;
    descriptionDefault?: string;
    isFeatured?: boolean;
    featuredRank?: number;
    isInStock?: boolean;
    stockQty?: number;
    status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
    publishedAt?: string | null;
    translationHi?: { nameTranslated: string; descriptionTranslated: string };
    images?: Array<{
      imageUrl: string;
      storageKey?: string | null;
      altText?: string | null;
      sortOrder: number;
      isPrimary: boolean;
      isActive: boolean;
    }>;
  };

  const before = await getProductById(productId, 'en');

  if (!before) {
    throw new AppError('Product not found', StatusCodes.NOT_FOUND, 'PRODUCT_NOT_FOUND');
  }

  await withTransaction(async (connection) => {
    const setClauses: string[] = [];
    const values: Array<string | number | null> = [];

    if (payload.sku !== undefined) {
      setClauses.push('sku = ?');
      values.push(payload.sku);
    }

    if (payload.categoryId !== undefined) {
      setClauses.push('category_id = ?');
      values.push(payload.categoryId);
    }

    if (payload.metalId !== undefined) {
      setClauses.push('metal_id = ?');
      values.push(payload.metalId);
    }

    if (payload.purityLabel !== undefined) {
      setClauses.push('purity_label = ?');
      values.push(payload.purityLabel);
    }

    if (payload.weightGrams !== undefined) {
      setClauses.push('weight_grams = ?');
      values.push(payload.weightGrams);
    }

    if (payload.nameDefault !== undefined) {
      setClauses.push('name_default = ?');
      values.push(payload.nameDefault);
    }

    if (payload.descriptionDefault !== undefined) {
      setClauses.push('description_default = ?');
      values.push(payload.descriptionDefault);
    }

    if (payload.isFeatured !== undefined) {
      setClauses.push('is_featured = ?');
      values.push(payload.isFeatured ? 1 : 0);
    }

    if (payload.featuredRank !== undefined) {
      setClauses.push('featured_rank = ?');
      values.push(payload.featuredRank);
    }

    if (payload.isInStock !== undefined) {
      setClauses.push('is_in_stock = ?');
      values.push(payload.isInStock ? 1 : 0);
    }

    if (payload.stockQty !== undefined) {
      setClauses.push('stock_qty = ?');
      values.push(payload.stockQty);
    }

    if (payload.status !== undefined) {
      setClauses.push('status = ?');
      values.push(payload.status);
    }

    if (payload.publishedAt !== undefined) {
      setClauses.push('published_at = ?');
      values.push(payload.publishedAt);
    }

    if (setClauses.length > 0) {
      setClauses.push('updated_by = ?');
      values.push(req.user!.adminId);
      values.push(productId);

      const [updateResult] = await connection.execute<ResultSetHeader>(
        `UPDATE products
         SET ${setClauses.join(', ')}, updated_at = NOW()
         WHERE product_id = ?`,
        values,
      );

      if (updateResult.affectedRows === 0) {
        throw new AppError('Product not found', StatusCodes.NOT_FOUND, 'PRODUCT_NOT_FOUND');
      }
    }

    if (payload.translationHi) {
      await connection.execute(
        `INSERT INTO product_translations (
          product_id,
          locale_code,
          name_translated,
          description_translated
        ) VALUES (?, 'hi', ?, ?)
        ON DUPLICATE KEY UPDATE
          name_translated = VALUES(name_translated),
          description_translated = VALUES(description_translated),
          updated_at = NOW()`,
        [productId, payload.translationHi.nameTranslated, payload.translationHi.descriptionTranslated],
      );
    }

    if (payload.images) {
      await connection.execute('DELETE FROM product_images WHERE product_id = ?', [productId]);

      let primaryAssigned = false;

      for (let index = 0; index < payload.images.length; index += 1) {
        const image = payload.images[index];
        const shouldBePrimary = image.isPrimary || (!primaryAssigned && index === 0);

        await connection.execute(
          `INSERT INTO product_images (
            product_id,
            image_url,
            storage_key,
            alt_text,
            sort_order,
            is_primary,
            is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            productId,
            image.imageUrl,
            image.storageKey ?? null,
            image.altText ?? null,
            image.sortOrder,
            shouldBePrimary ? 1 : 0,
            image.isActive ? 1 : 0,
          ],
        );

        if (shouldBePrimary) {
          primaryAssigned = true;
        }
      }
    }
  });

  const after = await getProductById(productId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'products',
    entityId: productId,
    action: 'UPDATE',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Product updated');
});

productsRouter.patch('/:productId/archive', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(productIdParamSchema, 'params'), async (req, res) => {
  const { productId } = req.params as unknown as { productId: number };

  const before = await getProductById(productId, 'en');

  if (!before) {
    throw new AppError('Product not found', StatusCodes.NOT_FOUND, 'PRODUCT_NOT_FOUND');
  }

  await db.execute(
    `UPDATE products
     SET status = 'ARCHIVED', updated_by = ?, updated_at = NOW()
     WHERE product_id = ?`,
    [req.user!.adminId, productId],
  );

  const after = await getProductById(productId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'products',
    entityId: productId,
    action: 'UNPUBLISH',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Product archived');
});

productsRouter.delete('/:productId', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(productIdParamSchema, 'params'), async (req, res) => {
  const { productId } = req.params as unknown as { productId: number };

  const before = await getProductById(productId, 'en');

  if (!before) {
    throw new AppError('Product not found', StatusCodes.NOT_FOUND, 'PRODUCT_NOT_FOUND');
  }

  await db.execute('DELETE FROM products WHERE product_id = ?', [productId]);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'products',
    entityId: productId,
    action: 'DELETE',
    beforeJson: before,
    req,
  });

  sendSuccess(res, { deleted: true }, 'Product deleted');
});

productsRouter.patch('/:productId/feature', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(productIdParamSchema, 'params'), validateRequest(featureProductSchema), async (req, res) => {
  const { productId } = req.params as unknown as { productId: number };
  const payload = req.body as { isFeatured: boolean; featuredRank: number };

  const before = await getProductById(productId, 'en');

  if (!before) {
    throw new AppError('Product not found', StatusCodes.NOT_FOUND, 'PRODUCT_NOT_FOUND');
  }

  await db.execute(
    `UPDATE products
     SET is_featured = ?, featured_rank = ?, updated_by = ?, updated_at = NOW()
     WHERE product_id = ?`,
    [payload.isFeatured ? 1 : 0, payload.isFeatured ? payload.featuredRank : 9999, req.user!.adminId, productId],
  );

  const after = await getProductById(productId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'products',
    entityId: productId,
    action: payload.isFeatured ? 'PUBLISH' : 'UNPUBLISH',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Product feature status updated');
});

productsRouter.patch('/:productId/stock', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(productIdParamSchema, 'params'), validateRequest(stockUpdateSchema), async (req, res) => {
  const { productId } = req.params as unknown as { productId: number };
  const payload = req.body as { stockQty: number; isInStock: boolean };

  const before = await getProductById(productId, 'en');

  if (!before) {
    throw new AppError('Product not found', StatusCodes.NOT_FOUND, 'PRODUCT_NOT_FOUND');
  }

  await db.execute(
    `UPDATE products
     SET stock_qty = ?, is_in_stock = ?, updated_by = ?, updated_at = NOW()
     WHERE product_id = ?`,
    [payload.stockQty, payload.isInStock ? 1 : 0, req.user!.adminId, productId],
  );

  const after = await getProductById(productId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'products',
    entityId: productId,
    action: 'UPDATE',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Product stock updated');
});

productsRouter.put('/:productId/translations/:localeCode', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(translationParamSchema, 'params'), validateRequest(productTranslationUpsertSchema), async (req, res) => {
  const { productId, localeCode } = req.params as unknown as { productId: number; localeCode: string };
  const payload = req.body as { nameTranslated: string; descriptionTranslated: string };

  const [productRows] = await db.query<RowDataPacket[]>('SELECT product_id FROM products WHERE product_id = ? LIMIT 1', [
    productId,
  ]);

  if (!productRows[0]) {
    throw new AppError('Product not found', StatusCodes.NOT_FOUND, 'PRODUCT_NOT_FOUND');
  }

  await db.execute(
    `INSERT INTO product_translations (
      product_id,
      locale_code,
      name_translated,
      description_translated
    ) VALUES (?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      name_translated = VALUES(name_translated),
      description_translated = VALUES(description_translated),
      updated_at = NOW()`,
    [productId, localeCode, payload.nameTranslated, payload.descriptionTranslated],
  );

  const after = await getProductById(productId, localeCode);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'product_translations',
    entityId: productId,
    action: 'UPDATE',
    afterJson: {
      localeCode,
      nameTranslated: payload.nameTranslated,
      descriptionTranslated: payload.descriptionTranslated,
    },
    req,
  });

  sendSuccess(res, after, 'Product translation updated');
});

productsRouter.get('/:productId/images', validateRequest(productIdParamSchema, 'params'), async (req, res) => {
  const { productId } = req.params as unknown as { productId: number };

  const [images] = await db.query<ProductImageRow[]>(
    `SELECT
      product_image_id,
      image_url,
      storage_key,
      alt_text,
      sort_order,
      is_primary,
      is_active,
      created_at,
      updated_at
     FROM product_images
     WHERE product_id = ?
     ORDER BY is_primary DESC, sort_order ASC, product_image_id ASC`,
    [productId],
  );

  sendSuccess(
    res,
    images.map((image) => ({
      productImageId: image.product_image_id,
      imageUrl: image.image_url,
      storageKey: image.storage_key,
      altText: image.alt_text,
      sortOrder: image.sort_order,
      isPrimary: image.is_primary === 1,
      isActive: image.is_active === 1,
      createdAt: image.created_at,
      updatedAt: image.updated_at,
    })),
    'Product images fetched',
  );
});

productsRouter.post('/:productId/images', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(productIdParamSchema, 'params'), validateRequest(productImageCreateSchema), async (req, res) => {
  const { productId } = req.params as unknown as { productId: number };
  const payload = req.body as {
    imageUrl: string;
    storageKey?: string | null;
    altText?: string | null;
    sortOrder: number;
    isPrimary: boolean;
    isActive: boolean;
  };

  const [productRows] = await db.query<RowDataPacket[]>('SELECT product_id FROM products WHERE product_id = ? LIMIT 1', [
    productId,
  ]);

  if (!productRows[0]) {
    throw new AppError('Product not found', StatusCodes.NOT_FOUND, 'PRODUCT_NOT_FOUND');
  }

  const imageId = await withTransaction(async (connection) => {
    if (payload.isPrimary) {
      await connection.execute('UPDATE product_images SET is_primary = 0 WHERE product_id = ?', [productId]);
    }

    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO product_images (
        product_id,
        image_url,
        storage_key,
        alt_text,
        sort_order,
        is_primary,
        is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        payload.imageUrl,
        payload.storageKey ?? null,
        payload.altText ?? null,
        payload.sortOrder,
        payload.isPrimary ? 1 : 0,
        payload.isActive ? 1 : 0,
      ],
    );

    const insertedImageId = insertResult.insertId;

    const [primaryRows] = await connection.query<RowDataPacket[]>(
      'SELECT product_image_id FROM product_images WHERE product_id = ? AND is_primary = 1 LIMIT 1',
      [productId],
    );

    if (!primaryRows[0]) {
      await connection.execute('UPDATE product_images SET is_primary = 1 WHERE product_image_id = ?', [insertedImageId]);
    }

    return insertedImageId;
  });

  const [rows] = await db.query<ProductImageRow[]>(
    `SELECT
      product_image_id,
      image_url,
      storage_key,
      alt_text,
      sort_order,
      is_primary,
      is_active,
      created_at,
      updated_at
     FROM product_images
     WHERE product_image_id = ?
     LIMIT 1`,
    [imageId],
  );

  const image = rows[0];

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'product_images',
    entityId: imageId,
    action: 'INSERT',
    afterJson: image,
    req,
  });

  sendSuccess(
    res,
    {
      productImageId: image.product_image_id,
      imageUrl: image.image_url,
      storageKey: image.storage_key,
      altText: image.alt_text,
      sortOrder: image.sort_order,
      isPrimary: image.is_primary === 1,
      isActive: image.is_active === 1,
      createdAt: image.created_at,
      updatedAt: image.updated_at,
    },
    'Product image added',
    undefined,
    StatusCodes.CREATED,
  );
});

productsRouter.put('/:productId/images/:imageId', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(productImageIdParamSchema, 'params'), validateRequest(productImageCreateSchema.partial()), async (req, res) => {
  const { productId, imageId } = req.params as unknown as { productId: number; imageId: number };
  const payload = req.body as {
    imageUrl?: string;
    storageKey?: string | null;
    altText?: string | null;
    sortOrder?: number;
    isPrimary?: boolean;
    isActive?: boolean;
  };

  const [imageRows] = await db.query<ProductImageRow[]>(
    `SELECT
      product_image_id,
      image_url,
      storage_key,
      alt_text,
      sort_order,
      is_primary,
      is_active,
      created_at,
      updated_at
     FROM product_images
     WHERE product_image_id = ? AND product_id = ?
     LIMIT 1`,
    [imageId, productId],
  );

  const before = imageRows[0];

  if (!before) {
    throw new AppError('Product image not found', StatusCodes.NOT_FOUND, 'IMAGE_NOT_FOUND');
  }

  await withTransaction(async (connection) => {
    if (payload.isPrimary === true) {
      await connection.execute('UPDATE product_images SET is_primary = 0 WHERE product_id = ?', [productId]);
    }

    const setClauses: string[] = [];
    const values: Array<string | number | null> = [];

    if (payload.imageUrl !== undefined) {
      setClauses.push('image_url = ?');
      values.push(payload.imageUrl);
    }

    if (payload.storageKey !== undefined) {
      setClauses.push('storage_key = ?');
      values.push(payload.storageKey);
    }

    if (payload.altText !== undefined) {
      setClauses.push('alt_text = ?');
      values.push(payload.altText);
    }

    if (payload.sortOrder !== undefined) {
      setClauses.push('sort_order = ?');
      values.push(payload.sortOrder);
    }

    if (payload.isPrimary !== undefined) {
      setClauses.push('is_primary = ?');
      values.push(payload.isPrimary ? 1 : 0);
    }

    if (payload.isActive !== undefined) {
      setClauses.push('is_active = ?');
      values.push(payload.isActive ? 1 : 0);
    }

    if (setClauses.length === 0) {
      return;
    }

    values.push(imageId, productId);

    await connection.execute(
      `UPDATE product_images
       SET ${setClauses.join(', ')}, updated_at = NOW()
       WHERE product_image_id = ? AND product_id = ?`,
      values,
    );

    const [primaryRows] = await connection.query<RowDataPacket[]>(
      'SELECT product_image_id FROM product_images WHERE product_id = ? AND is_primary = 1 LIMIT 1',
      [productId],
    );

    if (!primaryRows[0]) {
      await connection.execute(
        `UPDATE product_images
         SET is_primary = 1
         WHERE product_id = ?
         ORDER BY sort_order ASC, product_image_id ASC
         LIMIT 1`,
        [productId],
      );
    }
  });

  const [updatedRows] = await db.query<ProductImageRow[]>(
    `SELECT
      product_image_id,
      image_url,
      storage_key,
      alt_text,
      sort_order,
      is_primary,
      is_active,
      created_at,
      updated_at
     FROM product_images
     WHERE product_image_id = ?
     LIMIT 1`,
    [imageId],
  );

  const after = updatedRows[0];

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'product_images',
    entityId: imageId,
    action: 'UPDATE',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(
    res,
    {
      productImageId: after.product_image_id,
      imageUrl: after.image_url,
      storageKey: after.storage_key,
      altText: after.alt_text,
      sortOrder: after.sort_order,
      isPrimary: after.is_primary === 1,
      isActive: after.is_active === 1,
      createdAt: after.created_at,
      updatedAt: after.updated_at,
    },
    'Product image updated',
  );
});

productsRouter.patch('/:productId/images/reorder', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(productIdParamSchema, 'params'), validateRequest(imageReorderSchema), async (req, res) => {
  const { productId } = req.params as unknown as { productId: number };
  const payload = req.body as { images: Array<{ productImageId: number; sortOrder: number }> };

  await withTransaction(async (connection) => {
    for (const image of payload.images) {
      await connection.execute(
        `UPDATE product_images
         SET sort_order = ?, updated_at = NOW()
         WHERE product_id = ? AND product_image_id = ?`,
        [image.sortOrder, productId, image.productImageId],
      );
    }
  });

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'product_images',
    entityId: productId,
    action: 'UPDATE',
    afterJson: payload,
    req,
  });

  sendSuccess(res, { reordered: true }, 'Product images reordered');
});

productsRouter.delete('/:productId/images/:imageId', roleGuard(PRODUCT_WRITE_ROLES), validateRequest(productImageIdParamSchema, 'params'), async (req, res) => {
  const { productId, imageId } = req.params as unknown as { productId: number; imageId: number };

  const [imageRows] = await db.query<ProductImageRow[]>(
    `SELECT
      product_image_id,
      image_url,
      storage_key,
      alt_text,
      sort_order,
      is_primary,
      is_active,
      created_at,
      updated_at
     FROM product_images
     WHERE product_id = ? AND product_image_id = ?
     LIMIT 1`,
    [productId, imageId],
  );

  const before = imageRows[0];

  if (!before) {
    throw new AppError('Product image not found', StatusCodes.NOT_FOUND, 'IMAGE_NOT_FOUND');
  }

  await withTransaction(async (connection) => {
    await connection.execute('DELETE FROM product_images WHERE product_id = ? AND product_image_id = ?', [
      productId,
      imageId,
    ]);

    if (before.is_primary === 1) {
      await connection.execute(
        `UPDATE product_images
         SET is_primary = 1
         WHERE product_id = ?
         ORDER BY sort_order ASC, product_image_id ASC
         LIMIT 1`,
        [productId],
      );
    }
  });

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'product_images',
    entityId: imageId,
    action: 'DELETE',
    beforeJson: before,
    req,
  });

  sendSuccess(res, { deleted: true }, 'Product image deleted');
});
