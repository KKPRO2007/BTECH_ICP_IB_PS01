import { Router } from 'express';
import {
  register,
  login,
  me,
  githubAuthStart,
  githubAuthCallback,
} from '../controllers/auth.controller.js';
import {
  startGeneration,
  streamGeneration,
  previewGeneration,
} from '../controllers/generation.controller.js';
import {
  getMyPortfolio,
  downloadMyResumePdf,
  updateMyPortfolio,
  updatePortfolioById,
  syncMyPortfolio,
  publishMyPortfolio,
  unpublishMyPortfolio,
} from '../controllers/portfolio.controller.js';
import { suggestReadme } from '../controllers/readme.controller.js';
import {
  getMyAnalytics,
  downloadMyAnalyticsCsv,
} from '../controllers/analytics.controller.js';
import {
  getPublicPortfolio,
  downloadPublicResumePdf,
  recordPublicEvent,
  listPublicSlugs,
  listTemplates,
} from '../controllers/public.controller.js';
import {
  getAdminStats,
  getAdminQuota,
  getAdminGenerations,
  getAdminPortfolios,
  getAdminUsers,
  getAdminQuotaSeries,
  getAdminGenerationById,
  updateAdminUser,
  getAdminTemplates,
  updateAdminTemplate,
  takedownOrRestorePortfolio,
} from '../controllers/admin.controller.js';
import {
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../controllers/notification.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import {
  authLimiter,
  previewLimiter,
  generationLimiter,
} from '../middlewares/rateLimit.middleware.js';
import {
  registerSchema,
  loginSchema,
  usernameSchema,
  slugSchema,
  updatePortfolioSchema,
  publicEventSchema,
  adminPortfolioActionSchema,
  adminUserUpdateSchema,
  adminTemplateUpdateSchema,
} from '../validators/schemas.js';

const router = Router();

// Auth
router.post('/auth/register', authLimiter, validateBody(registerSchema), register);
router.post('/auth/login', authLimiter, validateBody(loginSchema), login);
router.get('/auth/github', githubAuthStart);
router.get('/auth/github/callback', githubAuthCallback);
router.get('/auth/me', requireAuth, me);

// Generations & Preview
router.post(
  '/generations',
  requireAuth,
  requireRole('CREATOR', 'ADMIN'),
  generationLimiter,
  validateBody(usernameSchema),
  startGeneration
);
router.get('/generations/:jobId/stream', requireAuth, streamGeneration);
router.post('/preview', previewLimiter, validateBody(usernameSchema), previewGeneration);

// Creator Portfolio
router.get('/portfolios/me', requireAuth, requireRole('CREATOR', 'ADMIN'), getMyPortfolio);
router.get('/portfolios/me/resume.pdf', requireAuth, requireRole('CREATOR', 'ADMIN'), downloadMyResumePdf);
router.patch(
  '/portfolios/me',
  requireAuth,
  requireRole('CREATOR', 'ADMIN'),
  validateBody(updatePortfolioSchema),
  updateMyPortfolio
);
router.patch(
  '/portfolios/:id',
  requireAuth,
  requireRole('CREATOR', 'ADMIN'),
  validateBody(updatePortfolioSchema),
  updatePortfolioById
);
router.post(
  '/portfolios/me/sync',
  requireAuth,
  requireRole('CREATOR', 'ADMIN'),
  syncMyPortfolio
);
router.post(
  '/portfolios/me/publish',
  requireAuth,
  requireRole('CREATOR', 'ADMIN'),
  validateBody(slugSchema.partial()),
  publishMyPortfolio
);
router.post(
  '/portfolios/me/unpublish',
  requireAuth,
  requireRole('CREATOR', 'ADMIN'),
  unpublishMyPortfolio
);
// AI-2: suggest an improved README for one of my projects
router.post(
  '/portfolios/me/projects/:projectId/readme',
  requireAuth,
  requireRole('CREATOR', 'ADMIN'),
  generationLimiter,
  suggestReadme
);
router.get(
  '/portfolios/me/analytics',
  requireAuth,
  requireRole('CREATOR', 'ADMIN'),
  getMyAnalytics
);
router.get(
  '/portfolios/me/analytics.csv',
  requireAuth,
  requireRole('CREATOR', 'ADMIN'),
  downloadMyAnalyticsCsv
);

// Notifications (owner-only: every query is scoped to req.user.id)
router.get('/notifications/me', requireAuth, listMyNotifications);
router.post('/notifications/me/read-all', requireAuth, markAllNotificationsRead);
router.patch('/notifications/:id/read', requireAuth, markNotificationRead);

// Public & Templates
router.get('/public/portfolios', listPublicSlugs);
router.get('/public/portfolios/:slug', getPublicPortfolio);
router.get('/public/portfolios/:slug/resume.pdf', downloadPublicResumePdf);
router.post(
  '/public/portfolios/:slug/events',
  validateBody(publicEventSchema),
  recordPublicEvent
);
router.get('/templates', listTemplates);

// Admin
router.get('/admin/stats', requireAuth, requireRole('ADMIN'), getAdminStats);
router.get('/admin/quota', requireAuth, requireRole('ADMIN'), getAdminQuota);
router.get('/admin/quota/series', requireAuth, requireRole('ADMIN'), getAdminQuotaSeries);
router.get('/admin/generations', requireAuth, requireRole('ADMIN'), getAdminGenerations);
router.get('/admin/generations/:id', requireAuth, requireRole('ADMIN'), getAdminGenerationById);
router.get('/admin/portfolios', requireAuth, requireRole('ADMIN'), getAdminPortfolios);
router.get('/admin/users', requireAuth, requireRole('ADMIN'), getAdminUsers);
router.patch(
  '/admin/users/:id',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(adminUserUpdateSchema),
  updateAdminUser
);
router.get('/admin/templates', requireAuth, requireRole('ADMIN'), getAdminTemplates);
router.patch(
  '/admin/templates/:key',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(adminTemplateUpdateSchema),
  updateAdminTemplate
);
router.patch(
  '/admin/portfolios/:id',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(adminPortfolioActionSchema),
  takedownOrRestorePortfolio
);

export default router;
