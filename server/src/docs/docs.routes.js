import { Router } from 'express';
import { buildOpenApiSpec } from './openapi.js';

// Pinned Swagger UI build from a CDN: nothing to bundle into the serverless
// function, and an exact version so the page never changes underneath us.
const SWAGGER_UI = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14';

const spec = buildOpenApiSpec('/api/v1');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>GitFolio API Docs</title>
  <link rel="stylesheet" href="${SWAGGER_UI}/swagger-ui.css" />
  <style>body { margin: 0; background: #fafafa; } .topbar { display: none; }</style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${SWAGGER_UI}/swagger-ui-bundle.js" crossorigin></script>
  <script src="./docs/init.js"></script>
</body>
</html>`;

// Kept in its own file so the page needs no inline script.
const initScript = `window.ui = SwaggerUIBundle({
  url: './openapi.json',
  dom_id: '#swagger-ui',
  deepLinking: true,
  persistAuthorization: true,
  tryItOutEnabled: true,
});`;

/** Relax the helmet CSP for the docs page only: allow the pinned CDN. */
function docsCsp(_req, res, next) {
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "img-src 'self' data: https:",
      "connect-src 'self'",
    ].join('; ')
  );
  next();
}

const router = Router();
router.get('/openapi.json', (_req, res) => res.json(spec));
router.get('/docs', docsCsp, (_req, res) => res.type('html').send(html));
router.get('/docs/init.js', (_req, res) => res.type('application/javascript').send(initScript));

export default router;
