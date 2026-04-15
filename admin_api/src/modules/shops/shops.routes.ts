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
  bankIdParamSchema,
  createBankAccountSchema,
  shopIdParamSchema,
  updateBankAccountSchema,
  updateShopProfileSchema,
  updateShopStatusOverrideSchema,
  upsertBusinessHoursSchema,
} from './shops.schemas';

const SHOP_ADMIN_ROLES: AdminRole[] = ['SUPER_ADMIN'];
const SHOP_RATE_ROLES: AdminRole[] = ['SUPER_ADMIN', 'RATE_MANAGER'];

interface ShopProfileRow extends RowDataPacket {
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
  created_at: string;
  updated_at: string;
}

interface BusinessHourRow extends RowDataPacket {
  shop_hour_id: number;
  shop_id: number;
  weekday_no: number;
  open_time: string | null;
  close_time: string | null;
  is_closed: number;
  updated_by: number | null;
  updated_at: string;
}

interface OverrideRow extends RowDataPacket {
  override_id: number;
  shop_id: number;
  mode: 'AUTO' | 'FORCE_OPEN' | 'FORCE_CLOSED';
  note: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: number;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
}

interface BankAccountRow extends RowDataPacket {
  bank_id: number;
  shop_id: number;
  bank_name: string;
  account_holder: string;
  account_number: string;
  ifsc_code: string;
  upi_id: string | null;
  is_primary: number;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
}

async function getShopProfile(shopId: number) {
  const [rows] = await db.query<ShopProfileRow[]>(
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
      is_active,
      created_at,
      updated_at
     FROM shops
     WHERE shop_id = ?
     LIMIT 1`,
    [shopId],
  );

  const row = rows[0];

  if (!row) {
    return null;
  }

  return {
    shopId: row.shop_id,
    code: row.code,
    name: row.name,
    addressLine1: row.address_line1,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    country: row.country,
    primaryPhone: row.primary_phone,
    secondaryPhone: row.secondary_phone,
    whatsapp: row.whatsapp,
    email: row.email,
    timezone: row.timezone,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getBusinessHours(shopId: number) {
  const [rows] = await db.query<BusinessHourRow[]>(
    `SELECT
      shop_hour_id,
      shop_id,
      weekday_no,
      open_time,
      close_time,
      is_closed,
      updated_by,
      updated_at
     FROM shop_business_hours
     WHERE shop_id = ?
     ORDER BY weekday_no ASC`,
    [shopId],
  );

  return rows.map((row) => ({
    shopHourId: row.shop_hour_id,
    shopId: row.shop_id,
    weekdayNo: row.weekday_no,
    openTime: row.open_time,
    closeTime: row.close_time,
    isClosed: row.is_closed === 1,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  }));
}

async function getStatusOverride(shopId: number) {
  const [rows] = await db.query<OverrideRow[]>(
    `SELECT
      override_id,
      shop_id,
      mode,
      note,
      starts_at,
      ends_at,
      is_active,
      updated_by,
      created_at,
      updated_at
     FROM shop_status_override
     WHERE shop_id = ?
     ORDER BY is_active DESC, updated_at DESC
     LIMIT 5`,
    [shopId],
  );

  return rows.map((row) => ({
    overrideId: row.override_id,
    shopId: row.shop_id,
    mode: row.mode,
    note: row.note,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    isActive: row.is_active === 1,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

async function getBankAccounts(shopId: number) {
  const [rows] = await db.query<BankAccountRow[]>(
    `SELECT
      bank_id,
      shop_id,
      bank_name,
      account_holder,
      account_number,
      ifsc_code,
      upi_id,
      is_primary,
      updated_by,
      created_at,
      updated_at
     FROM bank_accounts
     WHERE shop_id = ?
     ORDER BY is_primary DESC, bank_id ASC`,
    [shopId],
  );

  return rows.map((row) => ({
    bankId: row.bank_id,
    shopId: row.shop_id,
    bankName: row.bank_name,
    accountHolder: row.account_holder,
    accountNumber: row.account_number,
    ifscCode: row.ifsc_code,
    upiId: row.upi_id,
    isPrimary: row.is_primary === 1,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export const shopsRouter = Router();

shopsRouter.use(authMiddleware);

shopsRouter.get('/:shopId/profile', validateRequest(shopIdParamSchema, 'params'), async (req, res) => {
  const { shopId } = req.params as unknown as { shopId: number };
  const profile = await getShopProfile(shopId);

  if (!profile) {
    throw new AppError('Shop not found', StatusCodes.NOT_FOUND, 'SHOP_NOT_FOUND');
  }

  sendSuccess(res, profile, 'Shop profile fetched');
});

shopsRouter.put('/:shopId/profile', roleGuard(SHOP_ADMIN_ROLES), validateRequest(shopIdParamSchema, 'params'), validateRequest(updateShopProfileSchema), async (req, res) => {
  const { shopId } = req.params as unknown as { shopId: number };
  const payload = req.body as {
    code?: string;
    name?: string;
    addressLine1?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
    primaryPhone?: string;
    secondaryPhone?: string | null;
    whatsapp?: string | null;
    email?: string | null;
    timezone?: string;
    isActive?: boolean;
  };

  const before = await getShopProfile(shopId);

  if (!before) {
    throw new AppError('Shop not found', StatusCodes.NOT_FOUND, 'SHOP_NOT_FOUND');
  }

  const setClauses: string[] = [];
  const values: Array<string | number | null> = [];

  if (payload.code !== undefined) {
    setClauses.push('code = ?');
    values.push(payload.code);
  }

  if (payload.name !== undefined) {
    setClauses.push('name = ?');
    values.push(payload.name);
  }

  if (payload.addressLine1 !== undefined) {
    setClauses.push('address_line1 = ?');
    values.push(payload.addressLine1);
  }

  if (payload.city !== undefined) {
    setClauses.push('city = ?');
    values.push(payload.city);
  }

  if (payload.state !== undefined) {
    setClauses.push('state = ?');
    values.push(payload.state);
  }

  if (payload.pincode !== undefined) {
    setClauses.push('pincode = ?');
    values.push(payload.pincode);
  }

  if (payload.country !== undefined) {
    setClauses.push('country = ?');
    values.push(payload.country);
  }

  if (payload.primaryPhone !== undefined) {
    setClauses.push('primary_phone = ?');
    values.push(payload.primaryPhone);
  }

  if (payload.secondaryPhone !== undefined) {
    setClauses.push('secondary_phone = ?');
    values.push(payload.secondaryPhone);
  }

  if (payload.whatsapp !== undefined) {
    setClauses.push('whatsapp = ?');
    values.push(payload.whatsapp);
  }

  if (payload.email !== undefined) {
    setClauses.push('email = ?');
    values.push(payload.email);
  }

  if (payload.timezone !== undefined) {
    setClauses.push('timezone = ?');
    values.push(payload.timezone);
  }

  if (payload.isActive !== undefined) {
    setClauses.push('is_active = ?');
    values.push(payload.isActive ? 1 : 0);
  }

  if (setClauses.length > 0) {
    values.push(shopId);
    await db.execute(`UPDATE shops SET ${setClauses.join(', ')}, updated_at = NOW() WHERE shop_id = ?`, values);
  }

  const after = await getShopProfile(shopId);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'shops',
    entityId: shopId,
    action: 'UPDATE',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Shop profile updated');
});

shopsRouter.get('/:shopId/business-hours', validateRequest(shopIdParamSchema, 'params'), async (req, res) => {
  const { shopId } = req.params as unknown as { shopId: number };
  const hours = await getBusinessHours(shopId);
  sendSuccess(res, hours, 'Business hours fetched');
});

shopsRouter.put('/:shopId/business-hours', roleGuard(SHOP_RATE_ROLES), validateRequest(shopIdParamSchema, 'params'), validateRequest(upsertBusinessHoursSchema), async (req, res) => {
  const { shopId } = req.params as unknown as { shopId: number };
  const payload = req.body as {
    hours: Array<{
      weekdayNo: number;
      openTime?: string | null;
      closeTime?: string | null;
      isClosed: boolean;
    }>;
  };

  const before = await getBusinessHours(shopId);

  await withTransaction(async (connection) => {
    for (const hour of payload.hours) {
      await connection.execute<ResultSetHeader>(
        `INSERT INTO shop_business_hours (
          shop_id,
          weekday_no,
          open_time,
          close_time,
          is_closed,
          updated_by
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          open_time = VALUES(open_time),
          close_time = VALUES(close_time),
          is_closed = VALUES(is_closed),
          updated_by = VALUES(updated_by),
          updated_at = NOW()`,
        [
          shopId,
          hour.weekdayNo,
          hour.openTime ?? null,
          hour.closeTime ?? null,
          hour.isClosed ? 1 : 0,
          req.user!.adminId,
        ],
      );
    }
  });

  const after = await getBusinessHours(shopId);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'shop_business_hours',
    entityId: shopId,
    action: 'UPDATE',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Business hours updated');
});

shopsRouter.get('/:shopId/status-override', validateRequest(shopIdParamSchema, 'params'), async (req, res) => {
  const { shopId } = req.params as unknown as { shopId: number };
  const overrides = await getStatusOverride(shopId);
  sendSuccess(res, overrides, 'Shop status override fetched');
});

shopsRouter.put('/:shopId/status-override/current', roleGuard(SHOP_RATE_ROLES), validateRequest(shopIdParamSchema, 'params'), validateRequest(updateShopStatusOverrideSchema), async (req, res) => {
  const { shopId } = req.params as unknown as { shopId: number };
  const payload = req.body as {
    mode: 'AUTO' | 'FORCE_OPEN' | 'FORCE_CLOSED';
    note?: string | null;
    startsAt?: string | null;
    endsAt?: string | null;
    isActive: boolean;
  };

  const before = await getStatusOverride(shopId);

  let overrideId = 0;

  await withTransaction(async (connection) => {
    await connection.execute(
      `UPDATE shop_status_override
       SET is_active = 0, updated_by = ?, updated_at = NOW()
       WHERE shop_id = ? AND is_active = 1`,
      [req.user!.adminId, shopId],
    );

    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO shop_status_override (
        shop_id,
        mode,
        note,
        starts_at,
        ends_at,
        is_active,
        updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        shopId,
        payload.mode,
        payload.note ?? null,
        payload.startsAt ?? null,
        payload.endsAt ?? null,
        payload.isActive ? 1 : 0,
        req.user!.adminId,
      ],
    );

    overrideId = insertResult.insertId;
  });

  const after = await getStatusOverride(shopId);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'shop_status_override',
    entityId: overrideId,
    action: 'UPDATE',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Shop status override updated');
});

shopsRouter.get('/:shopId/bank-accounts', validateRequest(shopIdParamSchema, 'params'), async (req, res) => {
  const { shopId } = req.params as unknown as { shopId: number };
  const bankAccounts = await getBankAccounts(shopId);
  sendSuccess(res, bankAccounts, 'Bank accounts fetched');
});

shopsRouter.post('/:shopId/bank-accounts', roleGuard(SHOP_ADMIN_ROLES), validateRequest(shopIdParamSchema, 'params'), validateRequest(createBankAccountSchema), async (req, res) => {
  const { shopId } = req.params as unknown as { shopId: number };
  const payload = req.body as {
    bankName: string;
    accountHolder: string;
    accountNumber: string;
    ifscCode: string;
    upiId?: string | null;
    isPrimary: boolean;
  };

  let bankId = 0;

  await withTransaction(async (connection) => {
    if (payload.isPrimary) {
      await connection.execute('UPDATE bank_accounts SET is_primary = 0 WHERE shop_id = ?', [shopId]);
    }

    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO bank_accounts (
        shop_id,
        bank_name,
        account_holder,
        account_number,
        ifsc_code,
        upi_id,
        is_primary,
        updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        shopId,
        payload.bankName,
        payload.accountHolder,
        payload.accountNumber,
        payload.ifscCode,
        payload.upiId ?? null,
        payload.isPrimary ? 1 : 0,
        req.user!.adminId,
      ],
    );

    bankId = insertResult.insertId;

    const [primaryRows] = await connection.query<RowDataPacket[]>(
      'SELECT bank_id FROM bank_accounts WHERE shop_id = ? AND is_primary = 1 LIMIT 1',
      [shopId],
    );

    if (!primaryRows[0]) {
      await connection.execute('UPDATE bank_accounts SET is_primary = 1 WHERE bank_id = ?', [bankId]);
    }
  });

  const accounts = await getBankAccounts(shopId);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'bank_accounts',
    entityId: bankId,
    action: 'INSERT',
    afterJson: accounts.find((item) => item.bankId === bankId),
    req,
  });

  sendSuccess(res, accounts.find((item) => item.bankId === bankId), 'Bank account created', undefined, StatusCodes.CREATED);
});

shopsRouter.put('/:shopId/bank-accounts/:bankId', roleGuard(SHOP_ADMIN_ROLES), validateRequest(bankIdParamSchema, 'params'), validateRequest(updateBankAccountSchema), async (req, res) => {
  const { shopId, bankId } = req.params as unknown as { shopId: number; bankId: number };
  const payload = req.body as {
    bankName?: string;
    accountHolder?: string;
    accountNumber?: string;
    ifscCode?: string;
    upiId?: string | null;
    isPrimary?: boolean;
  };

  const beforeList = await getBankAccounts(shopId);
  const before = beforeList.find((item) => item.bankId === bankId);

  if (!before) {
    throw new AppError('Bank account not found', StatusCodes.NOT_FOUND, 'BANK_ACCOUNT_NOT_FOUND');
  }

  await withTransaction(async (connection) => {
    if (payload.isPrimary === true) {
      await connection.execute('UPDATE bank_accounts SET is_primary = 0 WHERE shop_id = ?', [shopId]);
    }

    const setClauses: string[] = [];
    const values: Array<string | number | null> = [];

    if (payload.bankName !== undefined) {
      setClauses.push('bank_name = ?');
      values.push(payload.bankName);
    }

    if (payload.accountHolder !== undefined) {
      setClauses.push('account_holder = ?');
      values.push(payload.accountHolder);
    }

    if (payload.accountNumber !== undefined) {
      setClauses.push('account_number = ?');
      values.push(payload.accountNumber);
    }

    if (payload.ifscCode !== undefined) {
      setClauses.push('ifsc_code = ?');
      values.push(payload.ifscCode);
    }

    if (payload.upiId !== undefined) {
      setClauses.push('upi_id = ?');
      values.push(payload.upiId);
    }

    if (payload.isPrimary !== undefined) {
      setClauses.push('is_primary = ?');
      values.push(payload.isPrimary ? 1 : 0);
    }

    if (setClauses.length > 0) {
      setClauses.push('updated_by = ?');
      values.push(req.user!.adminId);
      values.push(bankId, shopId);

      await connection.execute(
        `UPDATE bank_accounts
         SET ${setClauses.join(', ')}, updated_at = NOW()
         WHERE bank_id = ? AND shop_id = ?`,
        values,
      );
    }

    const [primaryRows] = await connection.query<RowDataPacket[]>(
      'SELECT bank_id FROM bank_accounts WHERE shop_id = ? AND is_primary = 1 LIMIT 1',
      [shopId],
    );

    if (!primaryRows[0]) {
      await connection.execute('UPDATE bank_accounts SET is_primary = 1 WHERE bank_id = ?', [bankId]);
    }
  });

  const afterList = await getBankAccounts(shopId);
  const after = afterList.find((item) => item.bankId === bankId);

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'bank_accounts',
    entityId: bankId,
    action: 'UPDATE',
    beforeJson: before,
    afterJson: after,
    req,
  });

  sendSuccess(res, after, 'Bank account updated');
});

shopsRouter.delete('/:shopId/bank-accounts/:bankId', roleGuard(SHOP_ADMIN_ROLES), validateRequest(bankIdParamSchema, 'params'), async (req, res) => {
  const { shopId, bankId } = req.params as unknown as { shopId: number; bankId: number };

  const beforeList = await getBankAccounts(shopId);
  const before = beforeList.find((item) => item.bankId === bankId);

  if (!before) {
    throw new AppError('Bank account not found', StatusCodes.NOT_FOUND, 'BANK_ACCOUNT_NOT_FOUND');
  }

  await withTransaction(async (connection) => {
    await connection.execute('DELETE FROM bank_accounts WHERE bank_id = ? AND shop_id = ?', [bankId, shopId]);

    if (before.isPrimary) {
      await connection.execute(
        `UPDATE bank_accounts
         SET is_primary = 1
         WHERE shop_id = ?
         ORDER BY bank_id ASC
         LIMIT 1`,
        [shopId],
      );
    }
  });

  await logAudit({
    adminId: req.user!.adminId,
    entityType: 'bank_accounts',
    entityId: bankId,
    action: 'DELETE',
    beforeJson: before,
    req,
  });

  sendSuccess(res, { deleted: true }, 'Bank account deleted');
});
