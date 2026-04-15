import type { Request } from 'express';
import { db } from '../config/database';

interface AuditInput {
  adminId?: number | null;
  entityType: string;
  entityId?: number | null;
  action: 'INSERT' | 'UPDATE' | 'DELETE' | 'PUBLISH' | 'UNPUBLISH' | 'LOGIN' | 'LOGOUT';
  beforeJson?: unknown;
  afterJson?: unknown;
  req?: Request;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function logAudit(input: AuditInput): Promise<void> {
  const ipAddress = input.ipAddress ?? input.req?.ip ?? null;
  const userAgent = input.userAgent ?? input.req?.get('user-agent') ?? null;

  await db.execute(
    `INSERT INTO audit_logs (
      admin_id,
      entity_type,
      entity_id,
      action,
      before_json,
      after_json,
      ip_address,
      user_agent
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.adminId ?? null,
      input.entityType,
      input.entityId ?? null,
      input.action,
      input.beforeJson ? JSON.stringify(input.beforeJson) : null,
      input.afterJson ? JSON.stringify(input.afterJson) : null,
      ipAddress,
      userAgent,
    ],
  );
}
