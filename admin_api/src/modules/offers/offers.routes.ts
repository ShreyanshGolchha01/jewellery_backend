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
  createOfferSchema,
  listOffersQuerySchema,
  offerIdParamSchema,
  offerTranslationSchema,
  toggleOfferSchema,
  translationParamSchema,
  updateOfferSchema,
} from './offers.schemas';

const OFFER_WRITE_ROLES: AdminRole[] = ['SUPER_ADMIN', 'EDITOR'];

interface OfferRow extends RowDataPacket {
  offer_id: number;
  shop_id: number;
  offer_code: string;
  title_default: string;
  description_default: string;
  validity_label_default: string | null;
  valid_from: string | null;
  valid_to: string | null;
  image_url: string;
  priority: number;
  is_active: number;
  title_locale: string | null;
  description_locale: string | null;
  validity_locale: string | null;
  title_hi: string | null;
  description_hi: string | null;
  validity_hi: string | null;
  created_at: string;
  updated_at: string;
}

interface OfferTranslationRow extends RowDataPacket {
  locale_code: string;
  title_translated: string;
  description_translated: string;
  validity_label_translated: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function sortClause(sortBy: string): string {
  const map: Record<string, string> = {
    priority: 'o.priority ASC, o.updated_at DESC',
    latest: 'o.offer_id DESC',
    oldest: 'o.offer_id ASC',
  };

  return map[sortBy] ?? map.priority;
}

function mapOffer(row: OfferRow, translations: OfferTranslationRow[] = []) {
  const titleMap: Record<string, string> = { en: row.title_default };
  const descriptionMap: Record<string, string> = { en: row.description_default };

  for (const translation of translations) {
    titleMap[translation.locale_code] = translation.title_translated;
    descriptionMap[translation.locale_code] = translation.description_translated;
  }

  if (!titleMap.hi) {
    titleMap.hi = row.title_hi ?? row.title_default;
  }

  if (!descriptionMap.hi) {
    descriptionMap.hi = row.description_hi ?? row.description_default;
  }

  return {
    offerId: row.offer_id,
    id: row.offer_code,
    code: row.offer_code,
    shopId: row.shop_id,
    title: row.title_locale ?? row.title_default,
    description: row.description_locale ?? row.description_default,
    validUntil: row.validity_locale ?? row.validity_label_default,
    validFrom: row.valid_from,
    validTo: row.valid_to,
    imageUrl: row.image_url,
    priority: row.priority,
    isActive: row.is_active === 1,
    localizedTitles: titleMap,
    localizedDescriptions: descriptionMap,
    validityLabels: {
      en: row.validity_label_default,
      hi: row.validity_hi ?? row.validity_label_default,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getOfferById(offerId: number, localeCode: string) {
  const [rows] = await db.query<OfferRow[]>(
    `SELECT
      o.offer_id,
      o.shop_id,
      o.offer_code,
      o.title_default,
      o.description_default,
      o.validity_label_default,
      o.valid_from,
      o.valid_to,
      o.image_url,
      o.priority,
      o.is_active,
      ot_locale.title_translated AS title_locale,
      ot_locale.description_translated AS description_locale,
      ot_locale.validity_label_translated AS validity_locale,
      ot_hi.title_translated AS title_hi,
      ot_hi.description_translated AS description_hi,
      ot_hi.validity_label_translated AS validity_hi,
      o.created_at,
      o.updated_at
     FROM offers o
     LEFT JOIN offer_translations ot_locale
       ON ot_locale.offer_id = o.offer_id
      AND ot_locale.locale_code = ?
     LEFT JOIN offer_translations ot_hi
       ON ot_hi.offer_id = o.offer_id
      AND ot_hi.locale_code = 'hi'
     WHERE o.offer_id = ?
     LIMIT 1`,
    [localeCode, offerId],
  );

  const row = rows[0];

  if (!row) {
    return null;
  }

  const [translations] = await db.query<OfferTranslationRow[]>(
    `SELECT locale_code, title_translated, description_translated, validity_label_translated
     FROM offer_translations
     WHERE offer_id = ?`,
    [offerId],
  );

  return mapOffer(row, translations);
}

export const offersRouter = Router();

offersRouter.use(authMiddleware);

offersRouter.get('/', validateRequest(listOffersQuerySchema, 'query'), async (req, res) => {
  const query = req.query as unknown as {
    shopId: number;
    page: number;
    pageSize: number;
    locale: string;
    isActive?: boolean;
    validOn?: string;
    search?: string;
    sortBy: string;
  };

  const where: string[] = ['o.shop_id = ?'];
  const whereParams: unknown[] = [query.shopId];

  if (typeof query.isActive === 'boolean') {
    where.push('o.is_active = ?');
    whereParams.push(query.isActive ? 1 : 0);
  }

  if (query.validOn) {
    where.push('(o.valid_from IS NULL OR o.valid_from <= ?)');
    where.push('(o.valid_to IS NULL OR o.valid_to >= ?)');
    whereParams.push(query.validOn, query.validOn);
  }

  if (query.search?.trim()) {
    const keyword = `%${query.search.trim()}%`;
    where.push(
      '(o.offer_code LIKE ? OR o.title_default LIKE ? OR o.description_default LIKE ? OR ot_locale.title_translated LIKE ? OR ot_locale.description_translated LIKE ?)',
    );
    whereParams.push(keyword, keyword, keyword, keyword, keyword);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const orderBy = sortClause(query.sortBy);

  const [rows] = await db.query<OfferRow[]>(
    `SELECT
      o.offer_id,
      o.shop_id,
      o.offer_code,
      o.title_default,
      o.description_default,
      o.validity_label_default,
      o.valid_from,
      o.valid_to,
      o.image_url,
      o.priority,
      o.is_active,
      ot_locale.title_translated AS title_locale,
      ot_locale.description_translated AS description_locale,
      ot_locale.validity_label_translated AS validity_locale,
      ot_hi.title_translated AS title_hi,
      ot_hi.description_translated AS description_hi,
      ot_hi.validity_label_translated AS validity_hi,
      o.created_at,
      o.updated_at
     FROM offers o
     LEFT JOIN offer_translations ot_locale
       ON ot_locale.offer_id = o.offer_id
      AND ot_locale.locale_code = ?
     LEFT JOIN offer_translations ot_hi
       ON ot_hi.offer_id = o.offer_id
      AND ot_hi.locale_code = 'hi'
     ${whereClause}
     ORDER BY ${orderBy}
     LIMIT ? OFFSET ?`,
    [query.locale, ...whereParams, query.pageSize, (query.page - 1) * query.pageSize],
  );

  const [countRows] = await db.query<CountRow[]>(
    `SELECT COUNT(DISTINCT o.offer_id) AS total
     FROM offers o
     LEFT JOIN offer_translations ot_locale
       ON ot_locale.offer_id = o.offer_id
      AND ot_locale.locale_code = ?
     ${whereClause}`,
    [query.locale, ...whereParams],
  );

  sendSuccess(
    res,
    rows.map((row) => mapOffer(row)),
    'Offers fetched',
    {
      page: query.page,
      pageSize: query.pageSize,
      total: countRows[0]?.total ?? 0,
    },
  );
});

offersRouter.get('/:offerId', validateRequest(offerIdParamSchema, 'params'), async (req, res) => {
  const { offerId } = req.params as unknown as { offerId: number };
  const locale = typeof req.query.locale === 'string' ? req.query.locale : 'en';

  const offer = await getOfferById(offerId, locale);

  if (!offer) {
    throw new AppError('Offer not found', StatusCodes.NOT_FOUND, 'OFFER_NOT_FOUND');
  }

  sendSuccess(res, offer, 'Offer fetched');
});

offersRouter.post('/', roleGuard(OFFER_WRITE_ROLES), validateRequest(createOfferSchema), async (req, res) => {
  const payload = req.body as {
    shopId: number;
    offerCode: string;
    titleDefault: string;
    descriptionDefault: string;
    validityLabelDefault?: string | null;
    validFrom?: string | null;
    validTo?: string | null;
    imageUrl: string;
    priority: number;
    isActive: boolean;
    translationHi?: {
      titleTranslated: string;
      descriptionTranslated: string;
      validityLabelTranslated?: string | null;
    };
  };

  const offerId = await withTransaction(async (connection) => {
    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO offers (
        shop_id,
        offer_code,
        title_default,
        description_default,
        validity_label_default,
        valid_from,
        valid_to,
        image_url,
        priority,
        is_active,
        created_by,
        updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        payload.shopId,
        payload.offerCode,
        payload.titleDefault,
        payload.descriptionDefault,
        payload.validityLabelDefault ?? null,
        payload.validFrom ?? null,
        payload.validTo ?? null,
        payload.imageUrl,
        payload.priority,
        payload.isActive ? 1 : 0,
        req.user!.adminId,
        req.user!.adminId,
      ],
    );

    const newOfferId = insertResult.insertId;

    if (payload.translationHi) {
      await connection.execute(
        `INSERT INTO offer_translations (
          offer_id,
          locale_code,
          title_translated,
          description_translated,
          validity_label_translated
        ) VALUES (?, 'hi', ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          title_translated = VALUES(title_translated),
          description_translated = VALUES(description_translated),
          validity_label_translated = VALUES(validity_label_translated),
          updated_at = NOW()`,
        [
          newOfferId,
          payload.translationHi.titleTranslated,
          payload.translationHi.descriptionTranslated,
          payload.translationHi.validityLabelTranslated ?? null,
        ],
      );
    }

    return newOfferId;
  });

  const created = await getOfferById(offerId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'offers',
    entityId: offerId,
    action: 'INSERT',
    afterJson: created,
    req,
  });

  sendSuccess(res, created, 'Offer created', undefined, StatusCodes.CREATED);
});

offersRouter.put('/:offerId', roleGuard(OFFER_WRITE_ROLES), validateRequest(offerIdParamSchema, 'params'), validateRequest(updateOfferSchema), async (req, res) => {
  const { offerId } = req.params as unknown as { offerId: number };
  const payload = req.body as {
    titleDefault?: string;
    descriptionDefault?: string;
    validityLabelDefault?: string | null;
    validFrom?: string | null;
    validTo?: string | null;
    imageUrl?: string;
    priority?: number;
    isActive?: boolean;
    translationHi?: {
      titleTranslated: string;
      descriptionTranslated: string;
      validityLabelTranslated?: string | null;
    };
  };

  const before = await getOfferById(offerId, 'en');

  if (!before) {
    throw new AppError('Offer not found', StatusCodes.NOT_FOUND, 'OFFER_NOT_FOUND');
  }

  await withTransaction(async (connection) => {
    const setClauses: string[] = [];
    const values: Array<string | number | null> = [];

    if (payload.titleDefault !== undefined) {
      setClauses.push('title_default = ?');
      values.push(payload.titleDefault);
    }

    if (payload.descriptionDefault !== undefined) {
      setClauses.push('description_default = ?');
      values.push(payload.descriptionDefault);
    }

    if (payload.validityLabelDefault !== undefined) {
      setClauses.push('validity_label_default = ?');
      values.push(payload.validityLabelDefault);
    }

    if (payload.validFrom !== undefined) {
      setClauses.push('valid_from = ?');
      values.push(payload.validFrom);
    }

    if (payload.validTo !== undefined) {
      setClauses.push('valid_to = ?');
      values.push(payload.validTo);
    }

    if (payload.imageUrl !== undefined) {
      setClauses.push('image_url = ?');
      values.push(payload.imageUrl);
    }

    if (payload.priority !== undefined) {
      setClauses.push('priority = ?');
      values.push(payload.priority);
    }

    if (payload.isActive !== undefined) {
      setClauses.push('is_active = ?');
      values.push(payload.isActive ? 1 : 0);
    }

    if (setClauses.length > 0) {
      setClauses.push('updated_by = ?');
      values.push(req.user!.adminId);
      values.push(offerId);

      const [updateResult] = await connection.execute<ResultSetHeader>(
        `UPDATE offers
         SET ${setClauses.join(', ')}, updated_at = NOW()
         WHERE offer_id = ?`,
        values,
      );

      if (updateResult.affectedRows === 0) {
        throw new AppError('Offer not found', StatusCodes.NOT_FOUND, 'OFFER_NOT_FOUND');
      }
    }

    if (payload.translationHi) {
      await connection.execute(
        `INSERT INTO offer_translations (
          offer_id,
          locale_code,
          title_translated,
          description_translated,
          validity_label_translated
        ) VALUES (?, 'hi', ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          title_translated = VALUES(title_translated),
          description_translated = VALUES(description_translated),
          validity_label_translated = VALUES(validity_label_translated),
          updated_at = NOW()`,
        [
          offerId,
          payload.translationHi.titleTranslated,
          payload.translationHi.descriptionTranslated,
          payload.translationHi.validityLabelTranslated ?? null,
        ],
      );
    }
  });

  const after = await getOfferById(offerId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'offers',
    entityId: offerId,
    action: 'UPDATE',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Offer updated');
});

offersRouter.patch('/:offerId/active', roleGuard(OFFER_WRITE_ROLES), validateRequest(offerIdParamSchema, 'params'), validateRequest(toggleOfferSchema), async (req, res) => {
  const { offerId } = req.params as unknown as { offerId: number };
  const { isActive } = req.body as { isActive: boolean };

  const before = await getOfferById(offerId, 'en');

  if (!before) {
    throw new AppError('Offer not found', StatusCodes.NOT_FOUND, 'OFFER_NOT_FOUND');
  }

  await db.execute(
    `UPDATE offers
     SET is_active = ?, updated_by = ?, updated_at = NOW()
     WHERE offer_id = ?`,
    [isActive ? 1 : 0, req.user!.adminId, offerId],
  );

  const after = await getOfferById(offerId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'offers',
    entityId: offerId,
    action: isActive ? 'PUBLISH' : 'UNPUBLISH',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Offer status updated');
});

offersRouter.put('/:offerId/translations/:localeCode', roleGuard(OFFER_WRITE_ROLES), validateRequest(translationParamSchema, 'params'), validateRequest(offerTranslationSchema.omit({ localeCode: true })), async (req, res) => {
  const { offerId, localeCode } = req.params as unknown as { offerId: number; localeCode: string };
  const payload = req.body as {
    titleTranslated: string;
    descriptionTranslated: string;
    validityLabelTranslated?: string | null;
  };

  const [offerRows] = await db.query<RowDataPacket[]>('SELECT offer_id FROM offers WHERE offer_id = ? LIMIT 1', [
    offerId,
  ]);

  if (!offerRows[0]) {
    throw new AppError('Offer not found', StatusCodes.NOT_FOUND, 'OFFER_NOT_FOUND');
  }

  await db.execute(
    `INSERT INTO offer_translations (
      offer_id,
      locale_code,
      title_translated,
      description_translated,
      validity_label_translated
    ) VALUES (?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      title_translated = VALUES(title_translated),
      description_translated = VALUES(description_translated),
      validity_label_translated = VALUES(validity_label_translated),
      updated_at = NOW()`,
    [offerId, localeCode, payload.titleTranslated, payload.descriptionTranslated, payload.validityLabelTranslated ?? null],
  );

  const after = await getOfferById(offerId, localeCode);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'offer_translations',
    entityId: offerId,
    action: 'UPDATE',
    afterJson: {
      localeCode,
      ...payload,
    },
    req,
  });

  sendSuccess(res, after, 'Offer translation updated');
});

offersRouter.delete('/:offerId', roleGuard(OFFER_WRITE_ROLES), validateRequest(offerIdParamSchema, 'params'), async (req, res) => {
  const { offerId } = req.params as unknown as { offerId: number };

  const before = await getOfferById(offerId, 'en');

  if (!before) {
    throw new AppError('Offer not found', StatusCodes.NOT_FOUND, 'OFFER_NOT_FOUND');
  }

  await db.execute('DELETE FROM offers WHERE offer_id = ?', [offerId]);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'offers',
    entityId: offerId,
    action: 'DELETE',
    beforeJson: before,
    req,
  });

  sendSuccess(res, { deleted: true }, 'Offer deleted');
});
