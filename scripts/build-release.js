const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const changelogPath = path.join(rootDir, 'CHANGELOG.md');
const buildBinDir = path.join(rootDir, 'build', 'bin');

// 1. Ekstrak versi dari CHANGELOG.md
const changelog = fs.readFileSync(changelogPath, 'utf8');
const match = changelog.match(/## \[([^\]]+)\]/);

if (!match || !match[1]) {
    console.error('❌ Gagal menemukan versi di CHANGELOG.md');
    process.exit(1);
}

const version = match[1];
console.log(`📦 Versi terbaru ditemukan: v${version}`);

// 2. Jalankan Wails build
console.log('🔨 Membangun aplikasi dengan Wails...');
try {
    execSync('wails build -tags native_webview2loader', { 
        cwd: rootDir, 
        stdio: 'inherit' 
    });
} catch (error) {
    console.error('❌ Wails build gagal!');
    process.exit(1);
}

// 3. Rename file hasil build
// Wails menghasilkan file tanpa ekstensi untuk Mac/Linux, dan .exe untuk Windows.
// Karena kita di Windows, nama default di wails.json adalah "llm_tester" (jadi llm_tester.exe)
const defaultName = 'llm_tester.exe';
const newName = `llm_tester_v${version}.exe`;

const oldPath = path.join(buildBinDir, defaultName);
const newPath = path.join(buildBinDir, newName);

if (fs.existsSync(oldPath)) {
    fs.renameSync(oldPath, newPath);
    console.log(`✅ Build sukses! File berhasil di-rename menjadi: ${newName}`);
} else {
    // Fallback jika ekstensi berbeda atau nama default berbeda
    console.warn(`⚠️ File ${defaultName} tidak ditemukan di build/bin/. Cek konfigurasi wails.json Anda.`);
}
