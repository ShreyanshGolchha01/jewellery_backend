import { Router } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db, withTransaction } from '../../config/database';
import { logAudit } from '../../core/audit';
import { sendSuccess } from '../../core/response';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleGuard } from '../../middlewares/role.middleware';
import { validateRequest } from '../../middlewares/validate.middleware';
import type { AdminRole } from '../auth/auth.types';
import { listCurrentRatesQuerySchema, rateHistoryQuerySchema, updateRatesSchema } from './rates.schemas';

const RATE_WRITE_ROLES: AdminRole[] = ['SUPER_ADMIN', 'RATE_MANAGER'];

interface CurrentRateRow extends RowDataPacket {
  shop_id: number;
  metal_id: number;
  metal_code: string;
  metal_name: string;
  rate_type: 'LIVE' | 'SHOP';
  rate_per_10g: number;
  effective_at: string;
  updated_at: string;
}

interface PivotRateRow extends RowDataPacket {
  rate_type: 'LIVE' | 'SHOP';
  Gold22K: number | null;
  Gold24K: number | null;
  Silver: number | null;
  updated_at: string;
}

interface RateHistoryRow extends RowDataPacket {
  rate_history_id: number;
  shop_id: number;
  metal_id: number;
  metal_code: string;
  metal_name: string;
  rate_type: 'LIVE' | 'SHOP';
  old_rate_per_10g: number | null;
  new_rate_per_10g: number;
  change_note: string | null;
  changed_by: number | null;
  changed_at: string;
}

interface CountRow extends RowDataPacket {
  total: number;
}

export const ratesRouter = Router();

ratesRouter.use(authMiddleware);

ratesRouter.get('/current', validateRequest(listCurrentRatesQuerySchema, 'query'), async (req, res) => {
  const { shopId } = req.query as unknown as { shopId: number };

  const [rows] = await db.query<CurrentRateRow[]>(
    `SELECT
      rc.shop_id,
      rc.metal_id,
      m.metal_code,
      m.metal_name,
      rc.rate_type,
      rc.rate_per_10g,
      rc.effective_at,
      rc.updated_at
     FROM rate_cards_current rc
     JOIN metals m ON m.metal_id = rc.metal_id
     WHERE rc.shop_id = ?
     ORDER BY rc.rate_type ASC, m.sort_order ASC, m.metal_id ASC`,
    [shopId],
  );

  const [pivotRows] = await db.query<PivotRateRow[]>(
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
    [shopId],
  );

  sendSuccess(
    res,
    {
      rates: rows.map((row) => ({
        shopId: row.shop_id,
        metalId: row.metal_id,
        metalCode: row.metal_code,
        metalName: row.metal_name,
        rateType: row.rate_type,
        ratePer10g: row.rate_per_10g,
        effectiveAt: row.effective_at,
        updatedAt: row.updated_at,
      })),
      pivot: pivotRows,
    },
    'Current rates fetched',
  );
});

ratesRouter.post('/update', roleGuard(RATE_WRITE_ROLES), validateRequest(updateRatesSchema), async (req, res) => {
  const payload = req.body as {
    shopId: number;
    rateType: 'LIVE' | 'SHOP';
    changeNote?: string | null;
    updates: Array<{ metalId: number; newRatePer10g: number }>;
  };

  await withTransaction(async (connection) => {
    for (const item of payload.updates) {
      const [oldRows] = await connection.query<RowDataPacket[]>(
        `SELECT rate_per_10g
         FROM rate_cards_current
         WHERE shop_id = ? AND metal_id = ? AND rate_type = ?
         FOR UPDATE`,
        [payload.shopId, item.metalId, payload.rateType],
      );

      const oldRate = oldRows[0]?.rate_per_10g ?? null;

      if (oldRows[0]) {
        await connection.execute<ResultSetHeader>(
          `UPDATE rate_cards_current
           SET rate_per_10g = ?, effective_at = NOW(), updated_by = ?, updated_at = NOW()
           WHERE shop_id = ? AND metal_id = ? AND rate_type = ?`,
          [item.newRatePer10g, req.user!.adminId, payload.shopId, item.metalId, payload.rateType],
        );
      } else {
        await connection.execute<ResultSetHeader>(
          `INSERT INTO rate_cards_current (
            shop_id,
            metal_id,
            rate_type,
            rate_per_10g,
            effective_at,
            updated_by
          ) VALUES (?, ?, ?, ?, NOW(), ?)`,
          [payload.shopId, item.metalId, payload.rateType, item.newRatePer10g, req.user!.adminId],
        );
      }

      await connection.execute<ResultSetHeader>(
        `INSERT INTO rates_history (
          shop_id,
          metal_id,
          rate_type,
          old_rate_per_10g,
          new_rate_per_10g,
          change_note,
          changed_by,
          changed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          payload.shopId,
          item.metalId,
          payload.rateType,
          oldRate,
          item.newRatePer10g,
          payload.changeNote ?? 'Manual admin update',
          req.user!.adminId,
        ],
      );
    }
  });

  const [currentRates] = await db.query<CurrentRateRow[]>(
    `SELECT
      rc.shop_id,
      rc.metal_id,
      m.metal_code,
      m.metal_name,
      rc.rate_type,
      rc.rate_per_10g,
      rc.effective_at,
      rc.updated_at
     FROM rate_cards_current rc
     JOIN metals m ON m.metal_id = rc.metal_id
     WHERE rc.shop_id = ?
     ORDER BY rc.rate_type ASC, m.sort_order ASC, m.metal_id ASC`,
    [payload.shopId],
  );

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'rate_cards_current',
    entityId: payload.shopId,
    action: 'UPDATE',
    afterJson: {
      rateType: payload.rateType,
      updates: payload.updates,
      changeNote: payload.changeNote,
    },
    req,
  });

  sendSuccess(
    res,
    {
      updated: true,
      rates: currentRates.map((row) => ({
        shopId: row.shop_id,
        metalId: row.metal_id,
        metalCode: row.metal_code,
        metalName: row.metal_name,
        rateType: row.rate_type,
        ratePer10g: row.rate_per_10g,
        effectiveAt: row.effective_at,
        updatedAt: row.updated_at,
      })),
    },
    'Rates updated successfully',
  );
});

ratesRouter.get('/history', validateRequest(rateHistoryQuerySchema, 'query'), async (req, res) => {
  const query = req.query as unknown as {
    shopId: number;
    metalId?: number;
    rateType?: 'LIVE' | 'SHOP';
    page: number;
    pageSize: number;
  };

  const where: string[] = ['rh.shop_id = ?'];
  const params: unknown[] = [query.shopId];

  if (query.metalId) {
    where.push('rh.metal_id = ?');
    params.push(query.metalId);
  }

  if (query.rateType) {
    where.push('rh.rate_type = ?');
    params.push(query.rateType);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const [rows] = await db.query<RateHistoryRow[]>(
    `SELECT
      rh.rate_history_id,
      rh.shop_id,
      rh.metal_id,
      m.metal_code,
      m.metal_name,
      rh.rate_type,
      rh.old_rate_per_10g,
      rh.new_rate_per_10g,
      rh.change_note,
      rh.changed_by,
      rh.changed_at
     FROM rates_history rh
     JOIN metals m ON m.metal_id = rh.metal_id
     ${whereClause}
     ORDER BY rh.changed_at DESC
     LIMIT ? OFFSET ?`,
    [...params, query.pageSize, (query.page - 1) * query.pageSize],
  );

  const [countRows] = await db.query<CountRow[]>(
    `SELECT COUNT(*) AS total
     FROM rates_history rh
     ${whereClause}`,
    params,
  );

  sendSuccess(
    res,
    rows.map((row) => ({
      rateHistoryId: row.rate_history_id,
      shopId: row.shop_id,
      metalId: row.metal_id,
      metalCode: row.metal_code,
      metalName: row.metal_name,
      rateType: row.rate_type,
      oldRatePer10g: row.old_rate_per_10g,
      newRatePer10g: row.new_rate_per_10g,
      changeNote: row.change_note,
      changedBy: row.changed_by,
      changedAt: row.changed_at,
    })),
    'Rate history fetched',
    {
      page: query.page,
      pageSize: query.pageSize,
      total: countRows[0]?.total ?? 0,
    },
  );
});
