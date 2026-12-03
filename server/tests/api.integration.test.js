import test, { after, before, beforeEach, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import {
  Event,
  Notification,
  Portfolio,
  Snapshot,
  Template,
  User,
} from '../src/models/index.js';
import { aiService } from '../src/services/ai.service.js';
import { startMemoryMongo } from './helpers/memoryMongo.js';

const app = createApp();
const PASSWORD = 'Secret@123';
let db;
let restoreAi;

before(async () => {
  db = await startMemoryMongo();
  // No real LLM calls from tests: AI answers instantly with a fixed result.
  const original = { describeProject: aiService.describeProject, writeBio: aiService.writeBio };
  aiService.describeProject = async (repo) => ({
    description: `${repo.name} description`,
    tags: ['Test'],
    tokens: 0,
    usedFallback: false,
  });
  aiService.writeBio = async () => ({ headline: 'Dev', bio: 'Bio', tokens: 0, usedFallback: false });
  restoreAi = () => Object.assign(aiService, original);
});
beforeEach(() => db.reset());
after(async () => {
  restoreAi();
  await db.stop();
});

let seq = 0;
async function createUser({ role = 'CREATOR', isActive = true } = {}) {
  seq += 1;
  const email = `user${seq}@test.dev`;
  const user = await User.create({
    name: `User ${seq}`,
    email,
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    role,
    isActive,
  });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
  return { user, token: res.body.data?.accessToken };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function createPortfolio(owner, extra = {}) {
  return Portfolio.create({
    ownerId: owner._id,
    githubUsername: `gh-${owner._id.toString().slice(-6)}`,
    status: 'READY',
    projects: [{ id: 'p1', repoId: 1, title: 'alpha', description: { value: 'A', isEdited: false } }],
    ...extra,
  });
}

describe('auth', () => {
  test('register -> login -> me, with a consistent envelope', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'New Person', email: 'New@Test.dev', password: PASSWORD });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.success, true);
    assert.equal(reg.body.data.user.email, 'new@test.dev');
    assert.equal(reg.body.data.user.passwordHash, undefined);

    const me = await request(app).get('/api/v1/auth/me').set(auth(reg.body.data.accessToken));
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.role, 'CREATOR');
  });

  test('duplicate email is 409, bad body is 400 with field details', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Dup', email: 'dup@test.dev', password: PASSWORD });
    const dup = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Dup', email: 'dup@test.dev', password: PASSWORD });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'EMAIL_EXISTS');

    const bad = await request(app).post('/api/v1/auth/register').send({ email: 'x' });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.code, 'VALIDATION_ERROR');
    assert.ok(bad.body.error.details.length > 0);
  });

  test('wrong password is 401 and an operator object never logs anyone in', async () => {
    await createUser();
    const wrong = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: `user${seq}@test.dev`, password: 'nope' });
    assert.equal(wrong.status, 401);

    const injection = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $ne: null }, password: PASSWORD });
    assert.equal(injection.status, 400);
  });

  test('protected routes need a valid token', async () => {
    assert.equal((await request(app).get('/api/v1/portfolios/me')).status, 401);
    const bad = await request(app).get('/api/v1/portfolios/me').set(auth('not-a-jwt'));
    assert.equal(bad.status, 401);
    assert.equal(bad.body.error.code, 'INVALID_TOKEN');
  });
});

describe('ownership and roles', () => {
  test("PATCH /portfolios/:id with another creator's token is 403", async () => {
    const a = await createUser();
    const b = await createUser();
    const portfolio = await createPortfolio(a.user);

    const res = await request(app)
      .patch(`/api/v1/portfolios/${portfolio._id}`)
      .set(auth(b.token))
      .send({ location: 'hijacked' });
    assert.equal(res.status, 403);
    assert.equal((await Portfolio.findById(portfolio._id)).location, '');

    const own = await request(app)
      .patch(`/api/v1/portfolios/${portfolio._id}`)
      .set(auth(a.token))
      .send({ location: 'Mathura' });
    assert.equal(own.status, 200);
    assert.equal(own.body.data.portfolio.location, 'Mathura');
  });

  test('a malformed id is 404, not a 500', async () => {
    const a = await createUser();
    const res = await request(app)
      .patch('/api/v1/portfolios/not-an-id')
      .set(auth(a.token))
      .send({ location: 'x' });
    assert.equal(res.status, 404);
  });

  test('creators get 403 on every admin endpoint', async () => {
    const creator = await createUser();
    for (const path of ['/admin/stats', '/admin/users', '/admin/quota/series', '/admin/templates']) {
      const res = await request(app).get(`/api/v1${path}`).set(auth(creator.token));
      assert.equal(res.status, 403, path);
    }
  });
});

describe('publishing', () => {
  test('a taken slug is 409 with three free suggestions', async () => {
    const a = await createUser();
    const b = await createUser();
    await createPortfolio(a.user, { slug: 'taken-name', status: 'PUBLISHED' });
    await createPortfolio(b.user);

    const res = await request(app)
      .post('/api/v1/portfolios/me/publish')
      .set(auth(b.token))
      .send({ slug: 'taken-name' });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'SLUG_TAKEN');
    assert.equal(res.body.error.details.length, 3);
  });

  test('unpublished portfolios are 404 publicly (never 403)', async () => {
    const a = await createUser();
    await createPortfolio(a.user, { slug: 'draft-only', status: 'READY' });
    const res = await request(app).get('/api/v1/public/portfolios/draft-only');
    assert.equal(res.status, 404);
  });
});

describe('admin moderation', () => {
  test('takedown needs a reason, hides the page and notifies the owner', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const owner = await createUser();
    const portfolio = await createPortfolio(owner.user, { slug: 'live-one', status: 'PUBLISHED' });

    const noReason = await request(app)
      .patch(`/api/v1/admin/portfolios/${portfolio._id}`)
      .set(auth(admin.token))
      .send({ action: 'TAKEDOWN' });
    assert.equal(noReason.status, 400);

    const down = await request(app)
      .patch(`/api/v1/admin/portfolios/${portfolio._id}`)
      .set(auth(admin.token))
      .send({ action: 'TAKEDOWN', reason: 'Impersonation report' });
    assert.equal(down.status, 200);
    assert.equal((await request(app).get('/api/v1/public/portfolios/live-one')).status, 404);

    const inbox = await request(app).get('/api/v1/notifications/me').set(auth(owner.token));
    assert.equal(inbox.body.data.unread, 1);
    assert.equal(inbox.body.data.items[0].type, 'PORTFOLIO_TAKEN_DOWN');
    assert.match(inbox.body.data.items[0].message, /Impersonation report/);

    const republish = await request(app).post('/api/v1/portfolios/me/publish').set(auth(owner.token));
    assert.equal(republish.status, 403);
  });

  test('restore works once and notifies; restoring again is 409', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const owner = await createUser();
    const portfolio = await createPortfolio(owner.user, { status: 'TAKEN_DOWN', takedownReason: 'x' });

    const first = await request(app)
      .patch(`/api/v1/admin/portfolios/${portfolio._id}`)
      .set(auth(admin.token))
      .send({ action: 'RESTORE' });
    assert.equal(first.status, 200);
    assert.equal(first.body.data.portfolio.status, 'READY');

    const again = await request(app)
      .patch(`/api/v1/admin/portfolios/${portfolio._id}`)
      .set(auth(admin.token))
      .send({ action: 'RESTORE' });
    assert.equal(again.status, 409);
    assert.equal(await Notification.countDocuments({ userId: owner.user._id }), 1);
  });

  test("users can only mark their own notifications read", async () => {
    const owner = await createUser();
    const other = await createUser();
    const note = await Notification.create({
      userId: owner.user._id,
      type: 'ACCOUNT_STATUS',
      title: 't',
      message: 'm',
    });
    const stolen = await request(app)
      .patch(`/api/v1/notifications/${note._id}/read`)
      .set(auth(other.token));
    assert.equal(stolen.status, 404);

    const mine = await request(app)
      .patch(`/api/v1/notifications/${note._id}/read`)
      .set(auth(owner.token));
    assert.equal(mine.status, 200);
    assert.ok(mine.body.data.notification.readAt);
  });

  test('deactivating a user locks their existing token out; admins cannot edit themselves', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const target = await createUser();

    const off = await request(app)
      .patch(`/api/v1/admin/users/${target.user._id}`)
      .set(auth(admin.token))
      .send({ isActive: false });
    assert.equal(off.status, 200);
    assert.equal((await request(app).get('/api/v1/auth/me').set(auth(target.token))).status, 401);

    const self = await request(app)
      .patch(`/api/v1/admin/users/${admin.user._id}`)
      .set(auth(admin.token))
      .send({ role: 'CREATOR' });
    assert.equal(self.status, 400);
    assert.equal(self.body.error.code, 'CANNOT_MODIFY_SELF');
  });

  test('disabled templates leave the public gallery but the last one cannot be disabled', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    await Template.create([
      { key: 'minimal', name: 'Minimal' },
      { key: 'bento', name: 'Bento' },
    ]);

    const hide = await request(app)
      .patch('/api/v1/admin/templates/bento')
      .set(auth(admin.token))
      .send({ isActive: false });
    assert.equal(hide.status, 200);
    const gallery = await request(app).get('/api/v1/templates');
    assert.deepEqual(gallery.body.data.items.map((t) => t.key), ['minimal']);

    const last = await request(app)
      .patch('/api/v1/admin/templates/minimal')
      .set(auth(admin.token))
      .send({ isActive: false });
    assert.equal(last.status, 409);
  });
});

describe('analytics', () => {
  test('range totals, unique visitors and CSV export', async () => {
    const owner = await createUser();
    const portfolio = await createPortfolio(owner.user);
    const day = 86400000;
    await Event.create([
      { portfolioId: portfolio._id, type: 'VIEW', visitorHash: 'a', referrer: 'github.com' },
      { portfolioId: portfolio._id, type: 'VIEW', visitorHash: 'a', referrer: 'github.com', at: new Date(Date.now() - day) },
      { portfolioId: portfolio._id, type: 'VIEW', visitorHash: 'b', referrer: 'direct' },
      { portfolioId: portfolio._id, type: 'RESUME_DOWNLOAD', visitorHash: 'a' },
      { portfolioId: portfolio._id, type: 'PROJECT_CLICK', visitorHash: 'b', projectId: 'p1' },
      // outside a 7-day window
      { portfolioId: portfolio._id, type: 'VIEW', visitorHash: 'c', at: new Date(Date.now() - 20 * day) },
    ]);

    const week = await request(app).get('/api/v1/portfolios/me/analytics?days=7').set(auth(owner.token));
    assert.equal(week.status, 200);
    assert.deepEqual(week.body.data.totals, {
      views: 3,
      resumeDownloads: 1,
      projectClicks: 1,
      uniqueVisitors: 2,
      downloadRate: 33.3,
    });
    assert.equal(week.body.data.topProjects[0].title, 'alpha');
    assert.equal(week.body.data.viewsSeries.length, 8);

    const csv = await request(app).get('/api/v1/portfolios/me/analytics.csv?days=7').set(auth(owner.token));
    assert.equal(csv.status, 200);
    assert.match(csv.headers['content-type'], /text\/csv/);
    assert.match(csv.text, /^date,views,resume_downloads,project_clicks/);
  });
});

describe('visitor preview', () => {
  test('served from the cached snapshot with 0 GitHub calls, then limited to 3/hour', async () => {
    await Snapshot.create({
      githubUsername: 'cached-dev',
      profile: { name: 'Cached Dev' },
      repos: [
        { id: 1, name: 'one', stars: 5, size: 10, pushedAt: new Date() },
        { id: 2, name: 'two', stars: 1, size: 10, pushedAt: new Date() },
      ],
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });

    const statuses = [];
    for (let i = 0; i < 4; i++) {
      const res = await request(app).post('/api/v1/preview').send({ username: 'cached-dev' });
      statuses.push(res.status);
      if (i === 0) {
        assert.equal(res.body.data.meta.githubCalls, 0);
        assert.equal(res.body.data.meta.cacheHits, 1);
      }
    }
    assert.deepEqual(statuses, [200, 200, 200, 429]);
  });
});

test('unknown routes return the JSON error envelope', async () => {
  const res = await request(app).get('/api/v1/nope');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, 'NOT_FOUND');
});
