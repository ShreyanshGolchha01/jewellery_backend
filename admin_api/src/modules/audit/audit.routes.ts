import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '../../config/database';
import { sendSuccess } from '../../core/response';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { roleGuard } from '../../middlewares/role.middleware';
import { validateRequest } from '../../middlewares/validate.middleware';
import { listAuditLogsQuerySchema } from './audit.schemas';

interface AuditRow extends RowDataPacket {
  audit_id: number;
  admin_id: number | null;
  admin_name: string | null;
  admin_email: string | null;
  entity_type: string;
  entity_id: number | null;
  action: 'INSERT' | 'UPDATE' | 'DELETE' | 'PUBLISH' | 'UNPUBLISH' | 'LOGIN' | 'LOGOUT';
  before_json: string | null;
  after_json: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function parseJsonOrNull(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch (_error) {
    return value;
  }
}

export const auditRouter = Router();

auditRouter.use(authMiddleware);
auditRouter.use(roleGuard(['SUPER_ADMIN', 'SUPPORT']));

auditRouter.get('/', validateRequest(listAuditLogsQuerySchema, 'query'), async (req, res) => {
  const query = req.query as unknown as {
    page: number;
    pageSize: number;
    adminId?: number;
    entityType?: string;
    entityId?: number;
    action?: 'INSERT' | 'UPDATE' | 'DELETE' | 'PUBLISH' | 'UNPUBLISH' | 'LOGIN' | 'LOGOUT';
    fromDate?: string;
    toDate?: string;
  };

  const where: string[] = [];
  const params: unknown[] = [];

  if (query.adminId) {
    where.push('al.admin_id = ?');
    params.push(query.adminId);
  }

  if (query.entityType) {
    where.push('al.entity_type = ?');
    params.push(query.entityType);
  }

  if (query.entityId) {
    where.push('al.entity_id = ?');
    params.push(query.entityId);
  }

  if (query.action) {
    where.push('al.action = ?');
    params.push(query.action);
  }

  if (query.fromDate) {
    where.push('al.created_at >= ?');
    params.push(query.fromDate);
  }

  if (query.toDate) {
    where.push('al.created_at <= ?');
    params.push(query.toDate);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const [rows] = await db.query<AuditRow[]>(
    `SELECT
      al.audit_id,
      al.admin_id,
      a.full_name AS admin_name,
      a.email AS admin_email,
      al.entity_type,
      al.entity_id,
      al.action,
      al.before_json,
      al.after_json,
      al.ip_address,
      al.user_agent,
      al.created_at
     FROM audit_logs al
     LEFT JOIN admins a ON a.admin_id = al.admin_id
     ${whereClause}
     ORDER BY al.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, query.pageSize, (query.page - 1) * query.pageSize],
  );

  const [countRows] = await db.query<CountRow[]>(
    `SELECT COUNT(*) AS total
     FROM audit_logs al
     ${whereClause}`,
    params,
  );

  sendSuccess(
    res,
    rows.map((row) => ({
      auditId: row.audit_id,
      adminId: row.admin_id,
      adminName: row.admin_name,
      adminEmail: row.admin_email,
      entityType: row.entity_type,
      entityId: row.entity_id,
      action: row.action,
      before: parseJsonOrNull(row.before_json),
      after: parseJsonOrNull(row.after_json),
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      createdAt: row.created_at,
    })),
    'Audit logs fetched',
    {
      page: query.page,
      pageSize: query.pageSize,
      total: countRows[0]?.total ?? 0,
    },
  );
});
