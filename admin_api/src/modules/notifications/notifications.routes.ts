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
  createNotificationSchema,
  listNotificationsQuerySchema,
  notificationIdParamSchema,
  toggleActiveSchema,
  translationParamSchema,
  updateNotificationSchema,
  upsertNotificationTranslationSchema,
} from './notifications.schemas';

const NOTIFICATION_WRITE_ROLES: AdminRole[] = ['SUPER_ADMIN', 'EDITOR', 'SUPPORT'];

interface NotificationRow extends RowDataPacket {
  notification_id: number;
  shop_id: number;
  kind: 'general' | 'rate' | 'offer' | 'status';
  title_default: string;
  message_default: string;
  is_active: number;
  title_locale: string | null;
  message_locale: string | null;
  title_hi: string | null;
  message_hi: string | null;
  created_by: number | null;
  created_at: string;
}

interface TranslationRow extends RowDataPacket {
  locale_code: string;
  title_translated: string;
  message_translated: string;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function mapNotification(row: NotificationRow, translations: TranslationRow[] = []) {
  const titleMap: Record<string, string> = { en: row.title_default };
  const messageMap: Record<string, string> = { en: row.message_default };

  for (const translation of translations) {
    titleMap[translation.locale_code] = translation.title_translated;
    messageMap[translation.locale_code] = translation.message_translated;
  }

  if (!titleMap.hi) {
    titleMap.hi = row.title_hi ?? row.title_default;
  }

  if (!messageMap.hi) {
    messageMap.hi = row.message_hi ?? row.message_default;
  }

  return {
    notificationId: row.notification_id,
    id: row.notification_id,
    shopId: row.shop_id,
    kind: row.kind,
    title: row.title_locale ?? row.title_default,
    message: row.message_locale ?? row.message_default,
    isActive: row.is_active === 1,
    localizedTitles: titleMap,
    localizedMessages: messageMap,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

async function getNotificationById(notificationId: number, localeCode: string) {
  const [rows] = await db.query<NotificationRow[]>(
    `SELECT
      n.notification_id,
      n.shop_id,
      n.kind,
      n.title_default,
      n.message_default,
      n.is_active,
      nt_locale.title_translated AS title_locale,
      nt_locale.message_translated AS message_locale,
      nt_hi.title_translated AS title_hi,
      nt_hi.message_translated AS message_hi,
      n.created_by,
      n.created_at
     FROM app_notifications n
     LEFT JOIN notification_translations nt_locale
       ON nt_locale.notification_id = n.notification_id
      AND nt_locale.locale_code = ?
     LEFT JOIN notification_translations nt_hi
       ON nt_hi.notification_id = n.notification_id
      AND nt_hi.locale_code = 'hi'
     WHERE n.notification_id = ?
     LIMIT 1`,
    [localeCode, notificationId],
  );

  const row = rows[0];

  if (!row) {
    return null;
  }

  const [translations] = await db.query<TranslationRow[]>(
    `SELECT locale_code, title_translated, message_translated
     FROM notification_translations
     WHERE notification_id = ?`,
    [notificationId],
  );

  return mapNotification(row, translations);
}

export const notificationsRouter = Router();

notificationsRouter.use(authMiddleware);

notificationsRouter.get('/', validateRequest(listNotificationsQuerySchema, 'query'), async (req, res) => {
  const query = req.query as unknown as {
    shopId: number;
    page: number;
    pageSize: number;
    locale: string;
    kind?: 'general' | 'rate' | 'offer' | 'status';
    isActive?: boolean;
    search?: string;
  };

  const where: string[] = ['n.shop_id = ?'];
  const params: unknown[] = [query.shopId];

  if (query.kind) {
    where.push('n.kind = ?');
    params.push(query.kind);
  }

  if (typeof query.isActive === 'boolean') {
    where.push('n.is_active = ?');
    params.push(query.isActive ? 1 : 0);
  }

  if (query.search?.trim()) {
    const keyword = `%${query.search.trim()}%`;
    where.push(
      '(n.title_default LIKE ? OR n.message_default LIKE ? OR nt_locale.title_translated LIKE ? OR nt_locale.message_translated LIKE ?)',
    );
    params.push(keyword, keyword, keyword, keyword);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const [rows] = await db.query<NotificationRow[]>(
    `SELECT
      n.notification_id,
      n.shop_id,
      n.kind,
      n.title_default,
      n.message_default,
      n.is_active,
      nt_locale.title_translated AS title_locale,
      nt_locale.message_translated AS message_locale,
      nt_hi.title_translated AS title_hi,
      nt_hi.message_translated AS message_hi,
      n.created_by,
      n.created_at
     FROM app_notifications n
     LEFT JOIN notification_translations nt_locale
       ON nt_locale.notification_id = n.notification_id
      AND nt_locale.locale_code = ?
     LEFT JOIN notification_translations nt_hi
       ON nt_hi.notification_id = n.notification_id
      AND nt_hi.locale_code = 'hi'
     ${whereClause}
     ORDER BY n.created_at DESC
     LIMIT ? OFFSET ?`,
    [query.locale, ...params, query.pageSize, (query.page - 1) * query.pageSize],
  );

  const [countRows] = await db.query<CountRow[]>(
    `SELECT COUNT(DISTINCT n.notification_id) AS total
     FROM app_notifications n
     LEFT JOIN notification_translations nt_locale
       ON nt_locale.notification_id = n.notification_id
      AND nt_locale.locale_code = ?
     ${whereClause}`,
    [query.locale, ...params],
  );

  sendSuccess(
    res,
    rows.map((row) => mapNotification(row)),
    'Notifications fetched',
    {
      page: query.page,
      pageSize: query.pageSize,
      total: countRows[0]?.total ?? 0,
    },
  );
});

notificationsRouter.get('/:notificationId', validateRequest(notificationIdParamSchema, 'params'), async (req, res) => {
  const { notificationId } = req.params as unknown as { notificationId: number };
  const locale = typeof req.query.locale === 'string' ? req.query.locale : 'en';

  const notification = await getNotificationById(notificationId, locale);

  if (!notification) {
    throw new AppError('Notification not found', StatusCodes.NOT_FOUND, 'NOTIFICATION_NOT_FOUND');
  }

  sendSuccess(res, notification, 'Notification fetched');
});

notificationsRouter.post('/', roleGuard(NOTIFICATION_WRITE_ROLES), validateRequest(createNotificationSchema), async (req, res) => {
  const payload = req.body as {
    shopId: number;
    kind: 'general' | 'rate' | 'offer' | 'status';
    titleDefault: string;
    messageDefault: string;
    isActive: boolean;
    translationHi?: {
      titleTranslated: string;
      messageTranslated: string;
    };
  };

  const notificationId = await withTransaction(async (connection) => {
    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO app_notifications (
        shop_id,
        kind,
        title_default,
        message_default,
        is_active,
        created_by
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        payload.shopId,
        payload.kind,
        payload.titleDefault,
        payload.messageDefault,
        payload.isActive ? 1 : 0,
        req.user!.adminId,
      ],
    );

    const newNotificationId = insertResult.insertId;

    if (payload.translationHi) {
      await connection.execute(
        `INSERT INTO notification_translations (
          notification_id,
          locale_code,
          title_translated,
          message_translated
        ) VALUES (?, 'hi', ?, ?)
        ON DUPLICATE KEY UPDATE
          title_translated = VALUES(title_translated),
          message_translated = VALUES(message_translated)`,
        [newNotificationId, payload.translationHi.titleTranslated, payload.translationHi.messageTranslated],
      );
    }

    return newNotificationId;
  });

  const created = await getNotificationById(notificationId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'app_notifications',
    entityId: notificationId,
    action: 'INSERT',
    afterJson: created,
    req,
  });

  sendSuccess(res, created, 'Notification created', undefined, StatusCodes.CREATED);
});

notificationsRouter.put('/:notificationId', roleGuard(NOTIFICATION_WRITE_ROLES), validateRequest(notificationIdParamSchema, 'params'), validateRequest(updateNotificationSchema), async (req, res) => {
  const { notificationId } = req.params as unknown as { notificationId: number };
  const payload = req.body as {
    kind?: 'general' | 'rate' | 'offer' | 'status';
    titleDefault?: string;
    messageDefault?: string;
    isActive?: boolean;
    translationHi?: {
      titleTranslated: string;
      messageTranslated: string;
    };
  };

  const before = await getNotificationById(notificationId, 'en');

  if (!before) {
    throw new AppError('Notification not found', StatusCodes.NOT_FOUND, 'NOTIFICATION_NOT_FOUND');
  }

  await withTransaction(async (connection) => {
    const setClauses: string[] = [];
    const values: Array<string | number | null> = [];

    if (payload.kind !== undefined) {
      setClauses.push('kind = ?');
      values.push(payload.kind);
    }

    if (payload.titleDefault !== undefined) {
      setClauses.push('title_default = ?');
      values.push(payload.titleDefault);
    }

    if (payload.messageDefault !== undefined) {
      setClauses.push('message_default = ?');
      values.push(payload.messageDefault);
    }

    if (payload.isActive !== undefined) {
      setClauses.push('is_active = ?');
      values.push(payload.isActive ? 1 : 0);
    }

    if (setClauses.length > 0) {
      values.push(notificationId);
      await connection.execute(`UPDATE app_notifications SET ${setClauses.join(', ')} WHERE notification_id = ?`, values);
    }

    if (payload.translationHi) {
      await connection.execute(
        `INSERT INTO notification_translations (
          notification_id,
          locale_code,
          title_translated,
          message_translated
        ) VALUES (?, 'hi', ?, ?)
        ON DUPLICATE KEY UPDATE
          title_translated = VALUES(title_translated),
          message_translated = VALUES(message_translated)`,
        [notificationId, payload.translationHi.titleTranslated, payload.translationHi.messageTranslated],
      );
    }
  });

  const after = await getNotificationById(notificationId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'app_notifications',
    entityId: notificationId,
    action: 'UPDATE',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Notification updated');
});

notificationsRouter.patch('/:notificationId/active', roleGuard(NOTIFICATION_WRITE_ROLES), validateRequest(notificationIdParamSchema, 'params'), validateRequest(toggleActiveSchema), async (req, res) => {
  const { notificationId } = req.params as unknown as { notificationId: number };
  const { isActive } = req.body as { isActive: boolean };

  const before = await getNotificationById(notificationId, 'en');

  if (!before) {
    throw new AppError('Notification not found', StatusCodes.NOT_FOUND, 'NOTIFICATION_NOT_FOUND');
  }

  await db.execute('UPDATE app_notifications SET is_active = ? WHERE notification_id = ?', [
    isActive ? 1 : 0,
    notificationId,
  ]);

  const after = await getNotificationById(notificationId, 'en');

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'app_notifications',
    entityId: notificationId,
    action: isActive ? 'PUBLISH' : 'UNPUBLISH',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Notification status updated');
});

notificationsRouter.put('/:notificationId/translations/:localeCode', roleGuard(NOTIFICATION_WRITE_ROLES), validateRequest(translationParamSchema, 'params'), validateRequest(upsertNotificationTranslationSchema), async (req, res) => {
  const { notificationId, localeCode } = req.params as unknown as { notificationId: number; localeCode: string };
  const payload = req.body as { titleTranslated: string; messageTranslated: string };

  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT notification_id FROM app_notifications WHERE notification_id = ? LIMIT 1',
    [notificationId],
  );

  if (!rows[0]) {
    throw new AppError('Notification not found', StatusCodes.NOT_FOUND, 'NOTIFICATION_NOT_FOUND');
  }

  await db.execute(
    `INSERT INTO notification_translations (
      notification_id,
      locale_code,
      title_translated,
      message_translated
    ) VALUES (?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      title_translated = VALUES(title_translated),
      message_translated = VALUES(message_translated)`,
    [notificationId, localeCode, payload.titleTranslated, payload.messageTranslated],
  );

  const after = await getNotificationById(notificationId, localeCode);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'notification_translations',
    entityId: notificationId,
    action: 'UPDATE',
    afterJson: {
      localeCode,
      ...payload,
    },
    req,
  });

  sendSuccess(res, after, 'Notification translation updated');
});

notificationsRouter.delete('/:notificationId', roleGuard(NOTIFICATION_WRITE_ROLES), validateRequest(notificationIdParamSchema, 'params'), async (req, res) => {
  const { notificationId } = req.params as unknown as { notificationId: number };

  const before = await getNotificationById(notificationId, 'en');

  if (!before) {
    throw new AppError('Notification not found', StatusCodes.NOT_FOUND, 'NOTIFICATION_NOT_FOUND');
  }

  await db.execute('DELETE FROM app_notifications WHERE notification_id = ?', [notificationId]);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'app_notifications',
    entityId: notificationId,
    action: 'DELETE',
    beforeJson: before,
    req,
  });

  sendSuccess(res, { deleted: true }, 'Notification deleted');
});
