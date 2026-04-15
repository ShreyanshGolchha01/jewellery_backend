import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes';
import { auditRouter } from '../modules/audit/audit.routes';
import { customerRouter } from '../modules/customer/customer.routes';
import { dashboardRouter } from '../modules/dashboard/dashboard.routes';
import { lookupsRouter } from '../modules/lookups/lookups.routes';
import { notificationsRouter } from '../modules/notifications/notifications.routes';
import { offersRouter } from '../modules/offers/offers.routes';
import { productsRouter } from '../modules/products/products.routes';
import { ratesRouter } from '../modules/rates/rates.routes';
import { shopsRouter } from '../modules/shops/shops.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ success: true, message: 'Jewellery Admin API is healthy' });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/lookups', lookupsRouter);
apiRouter.use('/products', productsRouter);
apiRouter.use('/offers', offersRouter);
apiRouter.use('/rates', ratesRouter);
apiRouter.use('/shops', shopsRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/audit-logs', auditRouter);
apiRouter.use('/public', customerRouter);
