import { db } from '../../config/database';
import type { RowDataPacket } from 'mysql2/promise';

interface CountRow extends RowDataPacket {
  total: number;
}

interface RateRow extends RowDataPacket {
  metal_code: string;
  rate_type: 'LIVE' | 'SHOP';
  rate_per_10g: number;
  updated_at: string;
}

export async function getSummary(shopId: number) {
  const [[totalProducts]] = await db.query<CountRow[]>(
    'SELECT COUNT(*) AS total FROM products WHERE shop_id = ?',
    [shopId],
  );

  const [[inStockProducts]] = await db.query<CountRow[]>(
    `SELECT COUNT(*) AS total
     FROM products
     WHERE shop_id = ? AND is_in_stock = 1 AND status <> 'ARCHIVED'`,
    [shopId],
  );

  const [[featuredProducts]] = await db.query<CountRow[]>(
    `SELECT COUNT(*) AS total
     FROM products
     WHERE shop_id = ? AND is_featured = 1 AND status <> 'ARCHIVED'`,
    [shopId],
  );

  const [[activeOffers]] = await db.query<CountRow[]>(
    `SELECT COUNT(*) AS total
     FROM offers
     WHERE shop_id = ?
       AND is_active = 1
       AND (valid_from IS NULL OR valid_from <= CURDATE())
       AND (valid_to IS NULL OR valid_to >= CURDATE())`,
    [shopId],
  );

  const [latestRates] = await db.query<RateRow[]>(
    `SELECT m.metal_code, rc.rate_type, rc.rate_per_10g, rc.updated_at
     FROM rate_cards_current rc
     JOIN metals m ON m.metal_id = rc.metal_id
     WHERE rc.shop_id = ?
     ORDER BY m.sort_order ASC, rc.rate_type ASC`,
    [shopId],
  );

  return {
    totalProducts: totalProducts?.total ?? 0,
    inStockProducts: inStockProducts?.total ?? 0,
    featuredProducts: featuredProducts?.total ?? 0,
    activeOffers: activeOffers?.total ?? 0,
    latestRates,
  };
}
