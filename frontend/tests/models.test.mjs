import test from 'node:test';
import assert from 'node:assert/strict';
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
const m = await import('../src/services/models.ts');

test('endpoint chat dan /models per format', () => {
  assert.equal(m.normalizeChatUrl('https://p/v1/', 'openai'), 'https://p/v1/chat/completions');
  assert.equal(m.normalizeChatUrl('https://p/v1', 'anthropic'), 'https://p/v1/messages');
  assert.equal(m.normalizeChatUrl('https://g/v1beta/openai/', 'google'), 'https://g/v1beta/openai/chat/completions');
  assert.equal(m.normalizeChatUrl('https://p/custom/path', 'openai'), 'https://p/custom/path');
  assert.equal(m.modelEndpointFrom(m.builtinProviders.anthropic.url, 'anthropic'), 'https://api.anthropic.com/v1/models?limit=1000');
  assert.equal(m.modelEndpointFrom(m.builtinProviders.google.url, 'google'), 'https://generativelanguage.googleapis.com/v1beta/openai/models');
  for (const u of ['http://l/v1', 'http://l/v1/', 'http://l/v1/models', 'http://l/v1/chat/completions']) assert.equal(m.modelEndpointFrom(u, 'openai'), 'http://l/v1/models');
});

test('daftar model: terbaru dulu, unik, prefix Gemini dibuang', () => {
  assert.deepEqual(m.parseModelList('{"data":[{"id":"lama","created":1},{"id":"baru","created":9},{"id":"lama","created":1}]}', 'openai'), ['baru', 'lama']);
  assert.deepEqual(m.parseModelList('{"data":[{"id":"a","created_at":"2025-01-01T00:00:00Z"},{"id":"b","created_at":"2026-01-01T00:00:00Z"}]}', 'anthropic'), ['b', 'a']);
  assert.deepEqual(m.parseModelList('{"data":[{"id":"models/g2"},{"id":"models/g1"}]}', 'google'), ['g2', 'g1']);
  assert.throws(() => m.parseModelList('{"error":1}', 'openai'), /tidak dikenali/);
  assert.throws(() => m.parseModelList('{"data":[]}', 'openai'), /kosong/);
});

test('cache terpisah per provider dan tahan data rusak', () => {
  m.saveModels('openai', ['x']); m.rememberModel('openai', 'x');
  assert.deepEqual([m.cachedModels('openai'), m.lastModel('openai'), m.cachedModels('anthropic')], [['x'], 'x', []]);
  store.set(m.MODEL_CACHE_PREFIX + 'google', '{rusak');
  assert.deepEqual(m.cachedModels('google'), []);
  m.forgetModels('openai');
  assert.equal(m.lastModel('openai'), '');
});
