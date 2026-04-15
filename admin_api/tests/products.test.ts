import jwt from 'jsonwebtoken';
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

import { db, withTransaction } from '../src/config/database';
import { createApp } from '../src/app';

const mockedDb = db as unknown as {
  query: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
};

const mockedWithTransaction = withTransaction as unknown as ReturnType<typeof vi.fn>;

const productRow = {
  product_id: 101,
  shop_id: 1,
  product_code: 'P101',
  sku: 'SKU-P101',
  category_id: 1,
  category_code: 'RINGS',
  category_name: 'Rings',
  metal_id: 1,
  metal_code: 'Gold22K',
  metal_name: 'Gold',
  purity_label: '22K',
  weight_grams: 5.5,
  name_default: 'Elegant Ring',
  description_default: 'Premium ring',
  locale_name: 'Elegant Ring',
  locale_description: 'Premium ring',
  hi_name: 'एलिगेंट रिंग',
  hi_description: 'प्रिमियम रिंग',
  is_featured: 1,
  featured_rank: 2,
  is_in_stock: 1,
  stock_qty: 12,
  status: 'ACTIVE',
  image_url: 'https://example.com/p101.jpg',
  estimated_price: 38000,
  created_at: '2026-04-15 00:00:00',
  updated_at: '2026-04-15 00:00:00',
  published_at: null,
};

const imageRow = {
  product_image_id: 900,
  image_url: 'https://example.com/p101.jpg',
  storage_key: null,
  alt_text: 'ring',
  sort_order: 1,
  is_primary: 1,
  is_active: 1,
  created_at: '2026-04-15 00:00:00',
  updated_at: '2026-04-15 00:00:00',
};

const translationRow = {
  locale_code: 'hi',
  name_translated: 'एलिगेंट रिंग',
  description_translated: 'प्रिमियम रिंग',
};

function getAccessToken() {
  return jwt.sign(
    {
      adminId: 1,
      role: 'EDITOR',
      email: 'editor@example.com',
      fullName: 'Editor Admin',
      tokenType: 'access',
    },
    process.env.JWT_ACCESS_SECRET!,
    {
      expiresIn: '1h',
    },
  );
}

describe('Products API', () => {
  const app = createApp();
  const token = getAccessToken();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a product successfully', async () => {
    mockedWithTransaction.mockResolvedValueOnce(101);

    mockedDb.query
      .mockResolvedValueOnce([[productRow], []])
      .mockResolvedValueOnce([[translationRow], []])
      .mockResolvedValueOnce([[imageRow], []]);

    const response = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        shopId: 1,
        productCode: 'P101',
        sku: 'SKU-P101',
        categoryId: 1,
        metalId: 1,
        purityLabel: '22K',
        weightGrams: 5.5,
        nameDefault: 'Elegant Ring',
        descriptionDefault: 'Premium ring',
        isFeatured: true,
        featuredRank: 2,
        isInStock: true,
        stockQty: 12,
        status: 'ACTIVE',
        translationHi: {
          nameTranslated: 'एलिगेंट रिंग',
          descriptionTranslated: 'प्रिमियम रिंग',
        },
        images: [
          {
            imageUrl: 'https://example.com/p101.jpg',
            sortOrder: 1,
            isPrimary: true,
            isActive: true,
          },
        ],
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.code).toBe('P101');
    expect(response.body.data.localizedNames.hi).toBe('एलिगेंट रिंग');
    expect(mockedWithTransaction).toHaveBeenCalledTimes(1);
  });

  it('updates a product successfully', async () => {
    mockedWithTransaction.mockResolvedValueOnce(undefined);

    mockedDb.query
      .mockResolvedValueOnce([[productRow], []])
      .mockResolvedValueOnce([[translationRow], []])
      .mockResolvedValueOnce([[imageRow], []])
      .mockResolvedValueOnce([
        [
          {
            ...productRow,
            name_default: 'Updated Ring',
            locale_name: 'Updated Ring',
          },
        ],
        [],
      ])
      .mockResolvedValueOnce([[translationRow], []])
      .mockResolvedValueOnce([[imageRow], []]);

    const response = await request(app)
      .put('/api/v1/products/101')
      .set('Authorization', `Bearer ${token}`)
      .send({
        nameDefault: 'Updated Ring',
        isInStock: false,
        stockQty: 0,
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.name).toBe('Updated Ring');
    expect(mockedWithTransaction).toHaveBeenCalledTimes(1);
  });
});
