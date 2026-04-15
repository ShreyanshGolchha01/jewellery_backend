import bcrypt from 'bcrypt';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/database', () => ({
  db: {
    query: vi.fn(),
    execute: vi.fn(),
    getConnection: vi.fn(),
  },
  withTransaction: vi.fn(),
}));

vi.mock('../src/core/audit', () => ({
  logAudit: vi.fn(),
}));

import { db } from '../src/config/database';
import { createApp } from '../src/app';

const mockedDb = db as unknown as {
  query: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
};

describe('Auth API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('logs in successfully with valid credentials', async () => {
    const passwordHash = await bcrypt.hash('Admin@123', 10);

    mockedDb.query.mockResolvedValueOnce([
      [
        {
          admin_id: 1,
          full_name: 'Super Admin',
          email: 'admin@example.com',
          phone: null,
          password_hash: passwordHash,
          role: 'SUPER_ADMIN',
          is_active: 1,
        },
      ],
      [],
    ]);

    mockedDb.execute.mockResolvedValue([{}, []]);

    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'Admin@123',
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.admin.email).toBe('admin@example.com');
    expect(response.body.data.accessToken).toBeTypeOf('string');
    expect(response.body.data.refreshToken).toBeTypeOf('string');
  });

  it('rejects login for invalid credentials', async () => {
    mockedDb.query.mockResolvedValueOnce([[], []]);

    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'invalid@example.com',
      password: 'wrong-password',
    });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.code).toBe('INVALID_CREDENTIALS');
  });
});
