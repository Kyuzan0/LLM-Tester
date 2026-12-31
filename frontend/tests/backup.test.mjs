import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, keepExistingHeaders, parseBackup, presetListFrom } from '../src/services/backup.ts';

const preset = { name: 'P', provider: 'openai', url: 'u', model: 'm', system_prompt: 's', temperature: 0, max_tokens: 50, top_p: 0.5, stop_sequences: 'x', tools_json: '[]' };
const provider = { id: 'prov_1', name: 'A', api_key: 'sk-rahasia', headers: '[{"key":"X-Api-Key","value":"hdr-rahasia"}]' };
const base = { version: '1', providers: [provider], presets: [preset], settings: { temperature: 1 }, compareSettings: { systemPrompt: 'cmp', maxTokens: 9 } };

test('export lalu import mengembalikan semua data', () => {
  const out = parseBackup(JSON.stringify(buildBackup({ ...base, includeSecrets: true })));
  assert.deepEqual(out, { providers: [provider], presets: [preset], skipped: 0, settings: base.settings, compareSettings: base.compareSettings });
});

test('export tanpa rahasia tidak memuat key maupun nilai header', () => {
  const text = JSON.stringify(buildBackup({ ...base, includeSecrets: false }));
  assert.ok(!text.includes('rahasia'));
  assert.ok(text.includes('X-Api-Key'));
  const restored = keepExistingHeaders(parseBackup(text).providers[0], provider);
  assert.equal(restored.headers, provider.headers);
});

test('backup lama: preset terbungkus terbaca, compareSettings keliru diabaikan', () => {
  const out = parseBackup(JSON.stringify({ providers: null, presets: { success: true, data: JSON.stringify([preset]), error: '' }, compareSettings: { temperature: 1, maxTokens: 5, topP: 1 } }));
  assert.deepEqual(out.presets, [preset]);
  assert.equal(out.compareSettings, null);
});

test('entri rusak dihitung dan nilai tak valid diberi default', () => {
  const out = parseBackup(JSON.stringify({ providers: [null, { name: 'tanpa id' }], presets: [{ name: 'ok', max_tokens: 10.7 }, { name: ' ' }, 3] }));
  assert.equal(out.skipped, 4);
  assert.equal(out.presets[0].max_tokens, 10);
});

test('kegagalan baca preset tidak dianggap kosong', () => {
  assert.throws(() => presetListFrom({ success: false, error: 'disk' }), /disk/);
  assert.deepEqual(presetListFrom({ success: true, data: 'null' }), []);
  assert.throws(() => parseBackup('[]'), /tidak valid/);
});
