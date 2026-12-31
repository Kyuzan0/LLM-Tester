// CHANGELOG.md adalah satu-satunya sumber nomor versi aplikasi: dipakai oleh
// tampilan (vite.config.mjs), metadata exe & installer, serta catatan rilis.
//
// CLI:
//   node scripts/changelog.mjs version             -> versi terbaru
//   node scripts/changelog.mjs notes [versi-lama]  -> catatan semua versi setelah versi-lama
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const changelogPath = new URL('../CHANGELOG.md', import.meta.url);

// parseChangelog mengembalikan daftar rilis, terbaru dulu. Judul tanpa nomor
// versi (mis. "Unreleased") dilewati, sehingga tidak pernah ikut dirilis.
export function parseChangelog(text) {
  return text.replace(/\r\n/g, '\n').split(/^## /m).slice(1).flatMap(section => {
    const m = section.match(/^\[(\d+\.\d+\.\d+)\][^\n]*\n/);
    return m ? [{ version: m[1], title: section.slice(0, m[0].length).trim(), body: section.slice(m[0].length).trim() }] : [];
  });
}

export function compareVersions(a, b) {
  const [x, y] = [a, b].map(v => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

export function latestVersion(text = readFileSync(changelogPath, 'utf8')) {
  const [latest] = parseChangelog(text);
  if (!latest) throw new Error('Tidak ada versi berformat "## [X.Y.Z]" di CHANGELOG.md');
  return latest.version;
}

// releaseNotes menggabungkan semua versi setelah rilis terakhir, karena tidak
// setiap versi di changelog pernah dirilis. Tanpa `since`, hanya versi terbaru.
export function releaseNotes(since, text = readFileSync(changelogPath, 'utf8')) {
  const all = parseChangelog(text);
  const picked = since ? all.filter(r => compareVersions(r.version, since) > 0) : all.slice(0, 1);
  if (picked.length <= 1) return (picked[0] ?? all[0]).body;
  return picked.map(r => `## ${r.title}\n\n${r.body}`).join('\n\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, arg] = process.argv.slice(2);
  if (command === 'version') console.log(latestVersion());
  else if (command === 'notes') console.log(releaseNotes(arg?.replace(/^v/, '')));
  else {
    console.error('Pemakaian: node scripts/changelog.mjs version | notes [versi-lama]');
    process.exit(1);
  }
}
