import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '../../config/database';
import { AppError } from '../../core/errors';
import { sendSuccess } from '../../core/response';
import { validateRequest } from '../../middlewares/validate.middleware';
import {
  customerOfferQuerySchema,
  customerProductsQuerySchema,
  localeQuerySchema,
  productCodeParamSchema,
  shopCodeParamSchema,
} from './customer.schemas';

interface ShopRow extends RowDataPacket {
  shop_id: number;
  code: string;
  name: string;
  address_line1: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  primary_phone: string;
  secondary_phone: string | null;
  whatsapp: string | null;
  email: string | null;
  timezone: string;
  is_active: number;
}

interface BusinessHourRow extends RowDataPacket {
  weekday_no: number;
  open_time: string | null;
  close_time: string | null;
  is_closed: number;
}

interface OverrideRow extends RowDataPacket {
  mode: 'AUTO' | 'FORCE_OPEN' | 'FORCE_CLOSED';
}

interface RatePivotRow extends RowDataPacket {
  rate_type: 'LIVE' | 'SHOP';
  Gold22K: number | null;
  Gold24K: number | null;
  Silver: number | null;
  updated_at: string;
}

interface OfferRow extends RowDataPacket {
  offer_code: string;
  title: string;
  description: string;
  valid_until: string | null;
  valid_from: string | null;
  valid_to: string | null;
  image_url: string;
}

interface ProductRow extends RowDataPacket {
  product_id: number;
  product_code: string;
  name: string;
  image_url: string | null;
  weight_grams: number;
  description: string;
  category: string;
  metal_type: string;
  purity_label: string;
  is_featured: number;
  is_in_stock: number;
  name_default: string;
  description_default: string;
  name_hi: string | null;
  description_hi: string | null;
  estimated_price: number;
}

interface ProductImageRow extends RowDataPacket {
  image_url: string;
  is_primary: number;
  sort_order: number;
}

interface CountRow extends RowDataPacket {
  total: number;
}

interface NotificationRow extends RowDataPacket {
  notification_id: number;
  kind: 'general' | 'rate' | 'offer' | 'status';
  title: string;
  message: string;
  created_at: string;
}

function timeToMinutes(time: string): number {
  const [hoursPart, minutesPart] = time.split(':');
  const hours = Number(hoursPart ?? '0');
  const minutes = Number(minutesPart ?? '0');
  return hours * 60 + minutes;
}

async function getActiveShopByCode(shopCode: string) {
  const [rows] = await db.query<ShopRow[]>(
    `SELECT
      shop_id,
      code,
      name,
      address_line1,
      city,
      state,
      pincode,
      country,
      primary_phone,
      secondary_phone,
      whatsapp,
      email,
      timezone,
      is_active
     FROM shops
     WHERE code = ? AND is_active = 1
     LIMIT 1`,
    [shopCode],
  );

  return rows[0] ?? null;
}

export const customerRouter = Router();

customerRouter.get('/shops/:shopCode/profile', validateRequest(shopCodeParamSchema, 'params'), async (req, res) => {
  const { shopCode } = req.params as unknown as { shopCode: string };
  const shop = await getActiveShopByCode(shopCode);

  if (!shop) {
    throw new AppError('Shop not found');
  }

  sendSuccess(
    res,
    {
      shopId: shop.shop_id,
      code: shop.code,
      name: shop.name,
      address: `${shop.address_line1}, ${shop.city}, ${shop.state} ${shop.pincode}`,
      primaryPhone: shop.primary_phone,
      secondaryPhone: shop.secondary_phone,
      whatsapp: shop.whatsapp,
      email: shop.email,
      timezone: shop.timezone,
    },
    'Shop profile fetched',
  );
});

customerRouter.get('/shops/:shopCode/business-hours', validateRequest(shopCodeParamSchema, 'params'), async (req, res) => {
  const { shopCode } = req.params as unknown as { shopCode: string };
  const shop = await getActiveShopByCode(shopCode);

  if (!shop) {
    throw new AppError('Shop not found');
  }

  const [rows] = await db.query<BusinessHourRow[]>(
    `SELECT weekday_no, open_time, close_time, is_closed
     FROM shop_business_hours
     WHERE shop_id = ?
     ORDER BY weekday_no ASC`,
    [shop.shop_id],
  );

  sendSuccess(
    res,
    rows.map((row) => ({
      weekdayNo: row.weekday_no,
      openTime: row.open_time,
      closeTime: row.close_time,
      isClosed: row.is_closed === 1,
    })),
    'Business hours fetched',
  );
});

customerRouter.get('/shops/:shopCode/status', validateRequest(shopCodeParamSchema, 'params'), async (req, res) => {
  const { shopCode } = req.params as unknown as { shopCode: string };
  const shop = await getActiveShopByCode(shopCode);

  if (!shop) {
    throw new AppError('Shop not found');
  }

  const [overrideRows] = await db.query<OverrideRow[]>(
    `SELECT mode
     FROM shop_status_override
     WHERE shop_id = ?
       AND is_active = 1
       AND (starts_at IS NULL OR starts_at <= NOW())
       AND (ends_at IS NULL OR ends_at >= NOW())
     ORDER BY updated_at DESC
     LIMIT 1`,
    [shop.shop_id],
  );

  const [todayRows] = await db.query<BusinessHourRow[]>(
    `SELECT weekday_no, open_time, close_time, is_closed
     FROM shop_business_hours
     WHERE shop_id = ?
       AND weekday_no = (WEEKDAY(NOW()) + 1)
     LIMIT 1`,
    [shop.shop_id],
  );

  const overrideMode = overrideRows[0]?.mode ?? 'AUTO';
  const today = todayRows[0];
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  let isOpenNow = false;

  if (overrideMode === 'FORCE_OPEN') {
    isOpenNow = true;
  } else if (overrideMode === 'FORCE_CLOSED') {
    isOpenNow = false;
  } else if (!today || today.is_closed === 1 || !today.open_time || !today.close_time) {
    isOpenNow = false;
  } else {
    const openMinutes = timeToMinutes(today.open_time);
    const closeMinutes = timeToMinutes(today.close_time);

    if (closeMinutes > openMinutes) {
      isOpenNow = nowMinutes >= openMinutes && nowMinutes <= closeMinutes;
    } else {
      isOpenNow = nowMinutes >= openMinutes || nowMinutes <= closeMinutes;
    }
  }

  sendSuccess(
    res,
    {
      isOpenNow,
      openTime: today?.open_time ?? null,
      closeTime: today?.close_time ?? null,
      overrideMode,
    },
    'Shop status fetched',
  );
});

customerRouter.get('/shops/:shopCode/rates', validateRequest(shopCodeParamSchema, 'params'), async (req, res) => {
  const { shopCode } = req.params as unknown as { shopCode: string };
  const shop = await getActiveShopByCode(shopCode);

  if (!shop) {
    throw new AppError('Shop not found');
  }

  const [rows] = await db.query<RatePivotRow[]>(
    `SELECT
      rc.rate_type,
      MAX(CASE WHEN m.metal_code = 'Gold22K' THEN rc.rate_per_10g END) AS Gold22K,
      MAX(CASE WHEN m.metal_code = 'Gold24K' THEN rc.rate_per_10g END) AS Gold24K,
      MAX(CASE WHEN m.metal_code = 'Silver' THEN rc.rate_per_10g END) AS Silver,
      MAX(rc.updated_at) AS updated_at
     FROM rate_cards_current rc
     JOIN metals m ON m.metal_id = rc.metal_id
     WHERE rc.shop_id = ?
     GROUP BY rc.rate_type`,
    [shop.shop_id],
  );

  sendSuccess(res, rows, 'Current rates fetched');
});

customerRouter.get('/shops/:shopCode/offers', validateRequest(shopCodeParamSchema, 'params'), validateRequest(customerOfferQuerySchema, 'query'), async (req, res) => {
  const { shopCode } = req.params as unknown as { shopCode: string };
  const { locale } = req.query as unknown as { locale: string };

  const shop = await getActiveShopByCode(shopCode);

  if (!shop) {
    throw new AppError('Shop not found');
  }

  const [rows] = await db.query<OfferRow[]>(
    `SELECT
      o.offer_code,
      COALESCE(ot.title_translated, o.title_default) AS title,
      COALESCE(ot.description_translated, o.description_default) AS description,
      COALESCE(ot.validity_label_translated, o.validity_label_default) AS valid_until,
      o.valid_from,
      o.valid_to,
      o.image_url
     FROM offers o
     LEFT JOIN offer_translations ot
       ON ot.offer_id = o.offer_id
      AND ot.locale_code = ?
     WHERE o.shop_id = ?
       AND o.is_active = 1
       AND (o.valid_from IS NULL OR o.valid_from <= CURDATE())
       AND (o.valid_to IS NULL OR o.valid_to >= CURDATE())
     ORDER BY o.priority ASC, o.updated_at DESC`,
    [locale, shop.shop_id],
  );

  sendSuccess(
    res,
    rows.map((row) => ({
      id: row.offer_code,
      code: row.offer_code,
      title: row.title,
      description: row.description,
      validUntil: row.valid_until,
      validFrom: row.valid_from,
      validTo: row.valid_to,
      imageUrl: row.image_url,
    })),
    'Active offers fetched',
  );
});

customerRouter.get('/shops/:shopCode/products', validateRequest(shopCodeParamSchema, 'params'), validateRequest(customerProductsQuerySchema, 'query'), async (req, res) => {
  const { shopCode } = req.params as unknown as { shopCode: string };
  const query = req.query as unknown as {
    locale: string;
    q?: string;
    categoryCode?: string;
    metalCode?: string;
    inStockOnly?: boolean;
    minWeight?: number;
    maxWeight?: number;
    minPrice?: number;
    maxPrice?: number;
    sort: 'latest' | 'price_low' | 'price_high' | 'popular';
    page: number;
    pageSize: number;
  };

  const shop = await getActiveShopByCode(shopCode);

  if (!shop) {
    throw new AppError('Shop not found');
  }

  const where: string[] = [
    'p.shop_id = ?',
    "p.status = 'ACTIVE'",
  ];
  const params: unknown[] = [shop.shop_id];

  if (query.categoryCode) {
    where.push('c.category_code = ?');
    params.push(query.categoryCode);
  }

  if (query.metalCode) {
    where.push('m.metal_code = ?');
    params.push(query.metalCode);
  }

  if (query.inStockOnly === true) {
    where.push('p.is_in_stock = 1');
  }

  if (query.minWeight !== undefined) {
    where.push('p.weight_grams >= ?');
    params.push(query.minWeight);
  }

  if (query.maxWeight !== undefined) {
    where.push('p.weight_grams <= ?');
    params.push(query.maxWeight);
  }

  if (query.minPrice !== undefined) {
    where.push('((IFNULL(rc_live.rate_per_10g, 0) / 10) * p.weight_grams) >= ?');
    params.push(query.minPrice);
  }

  if (query.maxPrice !== undefined) {
    where.push('((IFNULL(rc_live.rate_per_10g, 0) / 10) * p.weight_grams) <= ?');
    params.push(query.maxPrice);
  }

  if (query.q?.trim()) {
    const keyword = `%${query.q.trim()}%`;
    where.push(
      '(p.name_default LIKE ? OR p.description_default LIKE ? OR pt.name_translated LIKE ? OR pt.description_translated LIKE ? OR c.name_default LIKE ? OR m.metal_name LIKE ? OR p.purity_label LIKE ?)',
    );
    params.push(keyword, keyword, keyword, keyword, keyword, keyword, keyword);
  }

  const sortClause =
    query.sort === 'price_low'
      ? 'estimated_price ASC, p.product_id DESC'
      : query.sort === 'price_high'
        ? 'estimated_price DESC, p.product_id DESC'
        : query.sort === 'popular'
          ? 'p.is_featured DESC, p.featured_rank ASC, p.product_id DESC'
          : 'p.product_id DESC';

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const [rows] = await db.query<ProductRow[]>(
    `SELECT
      p.product_id,
      p.product_code,
      COALESCE(pt.name_translated, p.name_default) AS name,
      img.image_url,
      p.weight_grams,
      COALESCE(pt.description_translated, p.description_default) AS description,
      c.name_default AS category,
      m.metal_name AS metal_type,
      p.purity_label,
      p.is_featured,
      p.is_in_stock,
      p.name_default,
      p.description_default,
      pt_hi.name_translated AS name_hi,
      pt_hi.description_translated AS description_hi,
      ROUND((IFNULL(rc_live.rate_per_10g, 0) / 10) * p.weight_grams, 2) AS estimated_price
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     JOIN metals m ON m.metal_id = p.metal_id
     LEFT JOIN product_translations pt
       ON pt.product_id = p.product_id
      AND pt.locale_code = ?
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
    [query.locale, ...params, query.pageSize, (query.page - 1) * query.pageSize],
  );

  const [countRows] = await db.query<CountRow[]>(
    `SELECT COUNT(DISTINCT p.product_id) AS total
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     JOIN metals m ON m.metal_id = p.metal_id
     LEFT JOIN product_translations pt
       ON pt.product_id = p.product_id
      AND pt.locale_code = ?
     LEFT JOIN rate_cards_current rc_live
       ON rc_live.shop_id = p.shop_id
      AND rc_live.metal_id = p.metal_id
      AND rc_live.rate_type = 'LIVE'
     ${whereClause}`,
    [query.locale, ...params],
  );

  sendSuccess(
    res,
    rows.map((row) => ({
      id: row.product_code,
      code: row.product_code,
      name: row.name,
      imageUrl: row.image_url,
      weight: row.weight_grams,
      description: row.description,
      category: row.category,
      metalType: row.metal_type,
      purity: row.purity_label,
      isFeatured: row.is_featured === 1,
      isInStock: row.is_in_stock === 1,
      estimatedPrice: row.estimated_price,
      localizedNames: {
        en: row.name_default,
        hi: row.name_hi ?? row.name_default,
      },
      localizedDescriptions: {
        en: row.description_default,
        hi: row.description_hi ?? row.description_default,
      },
    })),
    'Products fetched',
    {
      page: query.page,
      pageSize: query.pageSize,
      total: countRows[0]?.total ?? 0,
    },
  );
});

customerRouter.get('/shops/:shopCode/products/:productCode', validateRequest(productCodeParamSchema, 'params'), validateRequest(localeQuerySchema, 'query'), async (req, res) => {
  const { shopCode, productCode } = req.params as unknown as { shopCode: string; productCode: string };
  const { locale } = req.query as unknown as { locale: string };

  const shop = await getActiveShopByCode(shopCode);

  if (!shop) {
    throw new AppError('Shop not found');
  }

  const [rows] = await db.query<ProductRow[]>(
    `SELECT
      p.product_id,
      p.product_code,
      COALESCE(pt.name_translated, p.name_default) AS name,
      NULL AS image_url,
      p.weight_grams,
      COALESCE(pt.description_translated, p.description_default) AS description,
      c.name_default AS category,
      m.metal_name AS metal_type,
      p.purity_label,
      p.is_featured,
      p.is_in_stock,
      p.name_default,
      p.description_default,
      pt_hi.name_translated AS name_hi,
      pt_hi.description_translated AS description_hi,
      ROUND((IFNULL(rc_live.rate_per_10g, 0) / 10) * p.weight_grams, 2) AS estimated_price
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     JOIN metals m ON m.metal_id = p.metal_id
     LEFT JOIN product_translations pt
       ON pt.product_id = p.product_id
      AND pt.locale_code = ?
     LEFT JOIN product_translations pt_hi
       ON pt_hi.product_id = p.product_id
      AND pt_hi.locale_code = 'hi'
     LEFT JOIN rate_cards_current rc_live
       ON rc_live.shop_id = p.shop_id
      AND rc_live.metal_id = p.metal_id
      AND rc_live.rate_type = 'LIVE'
     WHERE p.shop_id = ?
       AND p.product_code = ?
       AND p.status = 'ACTIVE'
     LIMIT 1`,
    [locale, shop.shop_id, productCode],
  );

  const product = rows[0];

  if (!product) {
    throw new AppError('Product not found');
  }

  const [images] = await db.query<ProductImageRow[]>(
    `SELECT image_url, is_primary, sort_order
     FROM product_images
     WHERE product_id = ?
       AND is_active = 1
     ORDER BY is_primary DESC, sort_order ASC, product_image_id ASC`,
    [product.product_id],
  );

  sendSuccess(
    res,
    {
      id: product.product_code,
      code: product.product_code,
      name: product.name,
      description: product.description,
      weight: product.weight_grams,
      metalType: product.metal_type,
      purity: product.purity_label,
      isInStock: product.is_in_stock === 1,
      estimatedPrice: product.estimated_price,
      localizedNames: {
        en: product.name_default,
        hi: product.name_hi ?? product.name_default,
      },
      localizedDescriptions: {
        en: product.description_default,
        hi: product.description_hi ?? product.description_default,
      },
      images: images.map((image) => ({
        imageUrl: image.image_url,
        isPrimary: image.is_primary === 1,
        sortOrder: image.sort_order,
      })),
    },
    'Product detail fetched',
  );
});

customerRouter.get('/shops/:shopCode/notifications', validateRequest(shopCodeParamSchema, 'params'), validateRequest(localeQuerySchema, 'query'), async (req, res) => {
  const { shopCode } = req.params as unknown as { shopCode: string };
  const { locale } = req.query as unknown as { locale: string };

  const shop = await getActiveShopByCode(shopCode);

  if (!shop) {
    throw new AppError('Shop not found');
  }

  const [rows] = await db.query<NotificationRow[]>(
    `SELECT
      n.notification_id,
      n.kind,
      COALESCE(nt.title_translated, n.title_default) AS title,
      COALESCE(nt.message_translated, n.message_default) AS message,
      n.created_at
     FROM app_notifications n
     LEFT JOIN notification_translations nt
       ON nt.notification_id = n.notification_id
      AND nt.locale_code = ?
     WHERE n.shop_id = ?
       AND n.is_active = 1
     ORDER BY n.created_at DESC`,
    [locale, shop.shop_id],
  );

  sendSuccess(
    res,
    rows.map((row) => ({
      notificationId: row.notification_id,
      kind: row.kind,
      title: row.title,
      message: row.message,
      createdAt: row.created_at,
    })),
    'Notifications fetched',
  );
});
