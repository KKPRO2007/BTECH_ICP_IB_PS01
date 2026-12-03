import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import { env } from './config/env.js';
import apiRouter from './routes/index.js';
import docsRouter from './docs/docs.routes.js';
import {
  notFoundHandler,
  errorHandler,
} from './middlewares/error.middleware.js';

// Preview builds of the web project, e.g. gitfolio-ab12cd-kk-professionals-projects.vercel.app
export const PREVIEW_ORIGIN = /^https:\/\/gitfolio-[a-z0-9-]+-kk-professionals-projects\.vercel\.app$/;

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.clientUrl
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        // Only our own frontend: CLIENT_URL (comma-separated) plus this
        // project's Vercel preview deployments - not every *.vercel.app site.
        if (allowedOrigins.includes(origin) || PREVIEW_ORIGIN.test(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  // Strip keys starting with '$' or containing '.' from body/query/params so a
  // request like { "email": { "$ne": null } } cannot become a Mongo operator.
  app.use(mongoSanitize({ replaceWith: '_' }));

  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        service: 'gitfolio-api',
        timestamp: new Date().toISOString(),
      },
    });
  });

  // Swagger UI at /api/v1/docs, raw spec at /api/v1/openapi.json
  app.use('/api/v1', docsRouter);
  app.use('/api/v1', apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
