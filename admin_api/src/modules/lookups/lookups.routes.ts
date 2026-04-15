import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '../../config/database';
import { sendSuccess } from '../../core/response';
import { authMiddleware } from '../../middlewares/auth.middleware';

interface ShopRow extends RowDataPacket {
  shop_id: number;
  code: string;
  name: string;
}

interface CategoryRow extends RowDataPacket {
  category_id: number;
  category_code: string;
  name_default: string;
  name_hi: string | null;
}

interface MetalRow extends RowDataPacket {
  metal_id: number;
  metal_code: string;
  metal_name: string;
  purity_label: string;
}

export const lookupsRouter = Router();

lookupsRouter.get('/bootstrap', authMiddleware, async (_req, res) => {
  const [shops] = await db.query<ShopRow[]>(
    'SELECT shop_id, code, name FROM shops WHERE is_active = 1 ORDER BY name ASC',
  );

  const [categories] = await db.query<CategoryRow[]>(
    `SELECT category_id, category_code, name_default, name_hi
     FROM categories
     WHERE is_active = 1
     ORDER BY sort_order ASC, category_id ASC`,
  );

  const [metals] = await db.query<MetalRow[]>(
    `SELECT metal_id, metal_code, metal_name, purity_label
     FROM metals
     WHERE is_active = 1
     ORDER BY sort_order ASC, metal_id ASC`,
  );

  sendSuccess(
    res,
    {
      shops,
      categories,
      metals,
    },
    'Lookups fetched',
  );
});
