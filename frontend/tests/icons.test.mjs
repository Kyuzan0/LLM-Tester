import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const main = read('src/main.ts');
const icons = readdirSync(new URL('src/assets/icons/', root)).map(f => f.replace('.svg', ''));

test('setiap ikon yang dipakai tersedia, dan tidak ada yang menganggur', () => {
  const literals = new Set([...main.matchAll(/'([a-z][a-z-]*)'/g)].map(m => m[1]));
  const direct = [...main.matchAll(/(?:\bicon|emptyState|setButton)\((?:\w+, )?'([a-z-]+)'/g)].map(m => m[1]);
  assert.ok(direct.length > 50);
  for (const name of direct) assert.ok(icons.includes(name), `ikon "${name}" tidak ada`);
  for (const name of icons) assert.ok(literals.has(name), `ikon "${name}" tidak dipakai`);
});

test('ikon seragam dan aman ditanam', () => {
  for (const name of icons) {
    const svg = read(`src/assets/icons/${name}.svg`);
    assert.match(svg, /^<svg [^>]*viewBox="0 0 24 24"[^>]*stroke="currentColor"/, name);
    assert.doesNotMatch(svg, /<script|\son\w+=|href=/i, name);
  }
});

test('tampilan tidak memuat aset dari internet', () => {
  for (const f of ['index.html', 'src/style.css', 'tailwind.config.mjs']) assert.doesNotMatch(read(f), /https?:\/\//, f);
  assert.doesNotMatch(main, /material-symbols|<script src|<link /);
});
