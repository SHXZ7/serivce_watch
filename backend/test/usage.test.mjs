import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createDashboard, normalizeUsage } from '../usage.mjs';

const input = JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url), 'utf8'));

test('cleans the supplied anomalies while preserving request and failure counts', () => {
  const { rows, quality } = normalizeUsage(input);
  assert.equal(rows.length, 240);
  assert.equal(new Set(rows.map(row => row.service)).size, 8);
  assert.deepEqual(quality, { duplicates: 1, renamedServices: 1, missingLatency: 2, invalidCost: 1 });
  const sample = rows.find(row => row.date === '2026-10-09' && row.service === 'search');
  assert.equal(sample.cost_usd, null);
  assert.equal(sample.requests, 273809);
  assert.equal(sample.errors, 1695);
});

test('filters inclusively, weights rates by requests, and compares complete weeks', () => {
  const get = createDashboard(input);
  const result = get({ service: 'search', from: '2026-10-09', to: '2026-10-10' });
  const expected = input.filter(row => row.service === 'search' &&
    ['2026-10-09', '2026-10-10'].includes(row.date));
  const requests = expected[0].requests + expected[1].requests;
  const errors = expected[0].errors + expected[1].errors;
  assert.deepEqual(result.totals, { requests, errors, rate: errors / requests });
  assert.equal(result.daily.length, 2);
  assert.equal(result.insight, null);
  assert.equal(get().insight.service, 'search');
  assert.equal((get().insight.delta * 100).toFixed(2), '1.85');
  assert.throws(() => get({ service: 'missing' }), /Unknown service/);
  assert.throws(() => get({ from: '2026-10-20', to: '2026-10-01' }), /date range/);
});
