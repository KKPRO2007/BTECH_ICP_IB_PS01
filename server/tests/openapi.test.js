import test from 'node:test';
import assert from 'node:assert/strict';
import apiRouter from '../src/routes/index.js';
import { buildOpenApiSpec } from '../src/docs/openapi.js';

/** Every "METHOD /path" registered on the Express router, in OpenAPI {param} form. */
function registeredRoutes() {
  const routes = [];
  for (const layer of apiRouter.stack) {
    if (!layer.route) continue;
    const path = layer.route.path.replace(/:(\w+)/g, '{$1}');
    for (const method of Object.keys(layer.route.methods)) {
      routes.push(`${method.toUpperCase()} ${path}`);
    }
  }
  return routes.sort();
}

function documentedRoutes() {
  const { paths } = buildOpenApiSpec();
  return Object.entries(paths)
    .flatMap(([path, ops]) => Object.keys(ops).map((m) => `${m.toUpperCase()} ${path}`))
    .sort();
}

test('every API route is documented in the OpenAPI spec and vice versa', () => {
  const registered = registeredRoutes();
  const documented = documentedRoutes();
  const undocumented = registered.filter((r) => !documented.includes(r));
  const stale = documented.filter((r) => !registered.includes(r));
  assert.deepEqual(undocumented, [], `undocumented routes: ${undocumented.join(', ')}`);
  assert.deepEqual(stale, [], `documented but not registered: ${stale.join(', ')}`);
});

test('every $ref in the spec points at a defined schema', () => {
  const spec = buildOpenApiSpec();
  const refs = JSON.stringify(spec).match(/#\/components\/schemas\/\w+/g) || [];
  for (const r of new Set(refs)) {
    const name = r.split('/').pop();
    assert.ok(spec.components.schemas[name], `missing schema ${name}`);
  }
});

test('protected routes declare bearer auth, public ones do not', () => {
  const { paths } = buildOpenApiSpec();
  assert.ok(paths['/admin/stats'].get.security, 'admin routes need auth');
  assert.ok(paths['/portfolios/me'].patch.security, 'creator routes need auth');
  assert.equal(paths['/public/portfolios/{slug}'].get.security, undefined);
  assert.equal(paths['/preview'].post.security, undefined);
});
