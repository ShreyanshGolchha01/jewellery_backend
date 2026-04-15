# Jewellery Admin System Monorepo

Production-ready admin system for managing the existing jewellery customer app data, built with schema compatibility as a strict rule.

## Monorepo Layout

- `admin_api` - Node.js + TypeScript + Express + MySQL backend
- `admin_app` - Flutter admin app (Provider + GoRouter + Dio)
- `docs` - setup notes, API contracts, seed SQL

## Architecture Plan (Implemented)

### Backend (`admin_api`)

- Feature modules under `src/modules`:
  - `auth`, `dashboard`, `lookups`, `products`, `offers`, `rates`, `shops`, `notifications`, `audit`, `customer`
- Security and quality:
  - JWT auth middleware
  - RBAC role guard middleware
  - Zod request validation middleware
  - Centralized error middleware
  - Audit log writes for mutating actions
- Data layer:
  - `mysql2/promise` pool and transaction utility
  - SQL strictly aligned to existing tables and column names

### Flutter Admin (`admin_app`)

- Feature-first clean architecture by module:
  - `features/auth`, `dashboard`, `products`, `offers`, `rates`, `shops`, `notifications`, `audit`
- App core:
  - `core/network` Dio client
  - `core/navigation` GoRouter
  - `core/widgets` reusable components
  - `core/theme` non-generic branded UI theme
- UX requirements covered:
  - Responsive shell (drawer + navigation rail)
  - Debounced product search
  - Loading/empty/error states
  - Confirmation dialogs
  - Snackbar feedback

## Database Compatibility

- Existing table names and schema are preserved exactly.
- No table rename or incompatible schema change performed.
- No migration is required for this implementation.

## Roles and Access

- `SUPER_ADMIN`: full access
- `EDITOR`: products, offers, notifications
- `RATE_MANAGER`: rates and shop status/business hours
- `SUPPORT`: view + notifications + audit view

## Local Setup

### 1) Backend install and run

```bash
cd admin_api
npm install
cp .env.example .env
npm run dev
```

Backend quality commands:

```bash
npm run typecheck
npm test
```

### 2) Flutter admin install and run

```bash
cd admin_app
flutter pub get
cp .env.example .env
flutter run -d chrome
```

Flutter quality commands:

```bash
flutter analyze
flutter test
```

### 3) Database env setup

Edit `admin_api/.env`:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=jewellery_db
JWT_ACCESS_SECRET=replace_with_long_access_secret
JWT_REFRESH_SECRET=replace_with_long_refresh_secret
```

Edit `admin_app/.env`:

```env
API_BASE_URL=http://localhost:4000/api/v1
DEFAULT_SHOP_ID=1
```

## Seed Admin Login (Local)

- SQL file: `docs/seed_admin.sql`
- Default local credentials:
  - Email: `admin@jewellery.local`
  - Password: `Admin@123`

## Test Coverage Included

- Backend:
  - Auth login endpoint test
  - Product create/update endpoint tests
- Flutter:
  - Login form widget validation test
  - Product form widget validation test

## Known Limitations

- Bank account number is stored as plain text as per existing schema size constraints. App-layer encryption can be added with a controlled migration strategy.
- Product image storage is URL-based; external media storage integration (S3/Cloudinary upload workflow) is expected in deployment.
- Refresh token revocation list is not persisted in DB in this version.
