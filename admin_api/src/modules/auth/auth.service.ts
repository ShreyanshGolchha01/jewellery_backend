import bcrypt from 'bcrypt';
import { StatusCodes } from 'http-status-codes';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '../../config/database';
import { env } from '../../config/env';
import { AppError } from '../../core/errors';
import { logAudit } from '../../core/audit';
import type { AdminRole, AuthUser } from './auth.types';

interface AdminRow extends RowDataPacket {
  admin_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  role: AdminRole;
  is_active: number;
}

interface JwtPayload {
  adminId: number;
  role: AdminRole;
  email: string;
  fullName: string;
  tokenType: 'access' | 'refresh';
}

interface TokenBundle {
  accessToken: string;
  refreshToken: string;
}

function buildTokenPayload(user: AuthUser, tokenType: 'access' | 'refresh'): JwtPayload {
  return {
    adminId: user.adminId,
    role: user.role,
    email: user.email,
    fullName: user.fullName,
    tokenType,
  };
}

function issueTokens(user: AuthUser): TokenBundle {
  const accessToken = jwt.sign(buildTokenPayload(user, 'access'), env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });

  const refreshToken = jwt.sign(buildTokenPayload(user, 'refresh'), env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });

  return { accessToken, refreshToken };
}

export async function login(email: string, password: string, reqMeta?: { ip?: string | null; userAgent?: string | null }) {
  const [rows] = await db.query<AdminRow[]>(
    `SELECT admin_id, full_name, email, phone, password_hash, role, is_active
     FROM admins
     WHERE email = ?
     LIMIT 1`,
    [email],
  );

  const admin = rows[0];

  if (!admin || admin.is_active !== 1) {
    throw new AppError('Invalid credentials', StatusCodes.UNAUTHORIZED, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, admin.password_hash);

  if (!isMatch) {
    throw new AppError('Invalid credentials', StatusCodes.UNAUTHORIZED, 'INVALID_CREDENTIALS');
  }

  await db.execute('UPDATE admins SET last_login_at = NOW() WHERE admin_id = ?', [admin.admin_id]);

  const user: AuthUser = {
    adminId: admin.admin_id,
    role: admin.role,
    email: admin.email,
    fullName: admin.full_name,
  };

  const tokens = issueTokens(user);

  await logAudit({
    adminId: admin.admin_id,
    entityType: 'admins',
    entityId: admin.admin_id,
    action: 'LOGIN',
    afterJson: { email: admin.email },
    ipAddress: reqMeta?.ip ?? null,
    userAgent: reqMeta?.userAgent ?? null,
  });

  return {
    admin: user,
    ...tokens,
  };
}

export async function refresh(refreshToken: string) {
  let payload: JwtPayload;

  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as JwtPayload;
  } catch (_error) {
    throw new AppError('Invalid refresh token', StatusCodes.UNAUTHORIZED, 'INVALID_REFRESH_TOKEN');
  }

  if (payload.tokenType !== 'refresh') {
    throw new AppError('Invalid refresh token type', StatusCodes.UNAUTHORIZED, 'INVALID_REFRESH_TOKEN');
  }

  const [rows] = await db.query<AdminRow[]>(
    `SELECT admin_id, full_name, email, role, is_active, phone, password_hash
     FROM admins
     WHERE admin_id = ?
     LIMIT 1`,
    [payload.adminId],
  );

  const admin = rows[0];

  if (!admin || admin.is_active !== 1) {
    throw new AppError('Admin is inactive', StatusCodes.UNAUTHORIZED, 'ADMIN_INACTIVE');
  }

  const user: AuthUser = {
    adminId: admin.admin_id,
    role: admin.role,
    email: admin.email,
    fullName: admin.full_name,
  };

  return {
    admin: user,
    ...issueTokens(user),
  };
}

export async function logout(user: AuthUser, reqMeta?: { ip?: string | null; userAgent?: string | null }): Promise<void> {
  await logAudit({
    adminId: user.adminId,
    entityType: 'admins',
    entityId: user.adminId,
    action: 'LOGOUT',
    afterJson: { email: user.email },
    ipAddress: reqMeta?.ip ?? null,
    userAgent: reqMeta?.userAgent ?? null,
  });
}
