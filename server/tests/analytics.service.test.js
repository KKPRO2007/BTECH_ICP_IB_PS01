import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyticsToCsv,
  fillDailySeries,
  parseRangeDays,
  percentChange,
} from '../src/services/analytics.service.js';

test('parseRangeDays only accepts 7, 30 or 90 and defaults to 30', () => {
  assert.equal(parseRangeDays('7'), 7);
  assert.equal(parseRangeDays(90), 90);
  assert.equal(parseRangeDays('365'), 30);
  assert.equal(parseRangeDays(undefined), 30);
});

test('fillDailySeries returns one entry per day and zero-fills missing days', () => {
  const now = new Date('2026-12-03T12:00:00Z');
  const since = new Date('2026-11-30T12:00:00Z');
  const series = fillDailySeries(
    [{ date: '2026-12-01', views: 4, downloads: 1, clicks: 2 }],
    since,
    now
  );
  assert.deepEqual(
    series.map((d) => d.date),
    ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']
  );
  assert.equal(series[1].views, 4);
  assert.equal(series[2].views, 0);
});

test('percentChange handles growth, decline and an empty previous period', () => {
  assert.equal(percentChange(15, 10), 50);
  assert.equal(percentChange(5, 10), -50);
  assert.equal(percentChange(0, 0), 0);
  assert.equal(percentChange(7, 0), null); // nothing to compare against
});

test('analyticsToCsv writes a daily table and a referrer table, quoting unsafe cells', () => {
  const csv = analyticsToCsv({
    viewsSeries: [{ date: '2026-12-01', views: 3, downloads: 1, clicks: 0 }],
    referrers: [{ referrer: 'news, "weekly"', count: 2 }],
  });
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 'date,views,resume_downloads,project_clicks');
  assert.equal(lines[1], '2026-12-01,3,1,0');
  assert.equal(lines[3], 'referrer,views');
  assert.equal(lines[4], '"news, ""weekly""",2');
});
