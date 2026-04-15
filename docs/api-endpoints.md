# API Endpoints (Admin + Customer-Ready)

Base URL: `/api/v1`

## Auth

- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/me`

## Dashboard

- `GET /dashboard/summary?shopId=:shopId`

## Lookups

- `GET /lookups/bootstrap`

## Products

- `GET /products`
- `GET /products/:productId`
- `POST /products`
- `PUT /products/:productId`
- `PATCH /products/:productId/archive`
- `DELETE /products/:productId`
- `PATCH /products/:productId/feature`
- `PATCH /products/:productId/stock`
- `PUT /products/:productId/translations/:localeCode`
- `GET /products/:productId/images`
- `POST /products/:productId/images`
- `PUT /products/:productId/images/:imageId`
- `PATCH /products/:productId/images/reorder`
- `DELETE /products/:productId/images/:imageId`

## Offers

- `GET /offers`
- `GET /offers/:offerId`
- `POST /offers`
- `PUT /offers/:offerId`
- `PATCH /offers/:offerId/active`
- `PUT /offers/:offerId/translations/:localeCode`
- `DELETE /offers/:offerId`

## Rates

- `GET /rates/current?shopId=:shopId`
- `POST /rates/update`
- `GET /rates/history`

## Shops

- `GET /shops/:shopId/profile`
- `PUT /shops/:shopId/profile`
- `GET /shops/:shopId/business-hours`
- `PUT /shops/:shopId/business-hours`
- `GET /shops/:shopId/status-override`
- `PUT /shops/:shopId/status-override/current`
- `GET /shops/:shopId/bank-accounts`
- `POST /shops/:shopId/bank-accounts`
- `PUT /shops/:shopId/bank-accounts/:bankId`
- `DELETE /shops/:shopId/bank-accounts/:bankId`

## Notifications

- `GET /notifications`
- `GET /notifications/:notificationId`
- `POST /notifications`
- `PUT /notifications/:notificationId`
- `PATCH /notifications/:notificationId/active`
- `PUT /notifications/:notificationId/translations/:localeCode`
- `DELETE /notifications/:notificationId`

## Audit Logs

- `GET /audit-logs`

## Customer App Compatible Read APIs

- `GET /public/shops/:shopCode/profile`
- `GET /public/shops/:shopCode/business-hours`
- `GET /public/shops/:shopCode/status`
- `GET /public/shops/:shopCode/rates`
- `GET /public/shops/:shopCode/offers`
- `GET /public/shops/:shopCode/products`
- `GET /public/shops/:shopCode/products/:productCode`
- `GET /public/shops/:shopCode/notifications`
