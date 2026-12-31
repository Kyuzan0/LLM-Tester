import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareVersions, latestVersion, parseChangelog, releaseNotes } from '../../scripts/changelog.mjs';

const sample = '# Changelog\r\n\r\n## [Unreleased]\r\n- rahasia\r\n\r\n## [1.10.0] - 2026-01-02\r\n### Added\r\n- sepuluh\r\n\r\n## [1.9.0] - 2026-01-01\r\n- sembilan\r\n\r\n## [1.8.0] - 2025-01-01\r\n- delapan\r\n';

test('versi terbaru melewati Unreleased', () => {
  assert.equal(latestVersion(sample), '1.10.0');
  assert.throws(() => latestVersion('# kosong'), /Tidak ada versi/);
  assert.ok(compareVersions('1.10.0', '1.9.0') > 0);
});

test('catatan mencakup semua versi sejak rilis terakhir', () => {
  const notes = releaseNotes('1.8.0', sample);
  assert.match(notes, /sepuluh[\s\S]*sembilan/);
  assert.doesNotMatch(notes, /delapan|rahasia/);
  assert.equal(releaseNotes('1.9.0', sample), '### Added\n- sepuluh');
  assert.equal(releaseNotes(undefined, sample), '### Added\n- sepuluh');
});

test('changelog proyek terurut dan versinya tidak ditulis ulang di kode', () => {
  const versions = parseChangelog(readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8')).map(r => r.version);
  versions.slice(1).forEach((v, i) => assert.ok(compareVersions(versions[i], v) > 0, `${versions[i]} harus lebih baru dari ${v}`));
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.ok(!main.includes(versions[0]), 'pakai __APP_VERSION__');
});
