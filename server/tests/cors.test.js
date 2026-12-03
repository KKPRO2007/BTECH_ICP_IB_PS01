import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp, PREVIEW_ORIGIN } from '../src/app.js';

const app = createApp();

test('CORS allows the configured frontend and our own preview builds only', async () => {
  const ok = await request(app).get('/health').set('Origin', 'http://localhost:3000');
  assert.equal(ok.headers['access-control-allow-origin'], 'http://localhost:3000');

  assert.ok(PREVIEW_ORIGIN.test('https://gitfolio-ab12cd-kk-professionals-projects.vercel.app'));
  assert.ok(!PREVIEW_ORIGIN.test('https://evil-site.vercel.app'));
  assert.ok(!PREVIEW_ORIGIN.test('https://gitfolio-x-kk-professionals-projects.vercel.app.evil.com'));

  const evil = await request(app).get('/health').set('Origin', 'https://evil-site.vercel.app');
  assert.equal(evil.headers['access-control-allow-origin'], undefined);
});
