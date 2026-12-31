// Membuat berkas rilis di build/bin: exe portable, installer, dan checksum.
//   node scripts/build-release.mjs              installer dilewati bila NSIS tidak ada
//   node scripts/build-release.mjs --installer  gagal bila NSIS tidak ada (dipakai CI)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { latestVersion } from './changelog.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const bin = join(root, 'build', 'bin');
const version = latestVersion();

function findNsis() {
  const candidates = [process.env.NSIS_HOME, 'C:\\Program Files (x86)\\NSIS', 'C:\\Program Files\\NSIS'];
  return candidates.find(dir => dir && existsSync(join(dir, 'makensis.exe')));
}

// Versi di properti exe dan installer berasal dari wails.json.
const configPath = join(root, 'wails.json');
const config = readFileSync(configPath, 'utf8');
const synced = config.replace(/("productVersion":\s*")[^"]*"/, `$1${version}"`);
if (JSON.parse(synced).info?.productVersion !== version) throw new Error('info.productVersion tidak ditemukan di wails.json');
if (synced !== config) writeFileSync(configPath, synced);

const nsis = findNsis();
if (!nsis && process.argv.includes('--installer')) throw new Error('NSIS tidak ditemukan. Pasang dengan: winget install NSIS.NSIS');

// Hapus keluaran lama agar tidak ada berkas basi yang ikut dirilis.
const outputs = { 'llm_tester.exe': `llm_tester_v${version}.exe` };
if (nsis) outputs['llm_tester-amd64-installer.exe'] = `llm_tester_v${version}_setup.exe`;
for (const name of [...Object.keys(outputs), ...Object.values(outputs)]) rmSync(join(bin, name), { force: true });

console.log(`Membangun v${version}${nsis ? ' + installer' : ' (tanpa installer: NSIS tidak ada)'}`);
execFileSync('wails', ['build', '-platform', 'windows/amd64', '-tags', 'native_webview2loader', '-trimpath', ...(nsis ? ['-nsis'] : [])], {
  cwd: root,
  stdio: 'inherit',
  env: nsis ? { ...process.env, PATH: `${nsis};${process.env.PATH}` } : process.env,
});

const sums = Object.entries(outputs).map(([from, to]) => {
  renameSync(join(bin, from), join(bin, to));
  return `${createHash('sha256').update(readFileSync(join(bin, to))).digest('hex')}  ${to}\n`;
});
writeFileSync(join(bin, 'SHA256SUMS.txt'), sums.join(''));
console.log(`Selesai:\n${sums.join('')}`);
