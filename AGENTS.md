# Workspace Agent Instructions — LLM Tester

## Project Memory

Project ID: `LLM Tester`
Source directory: `D:\laragon\www\app\LLM Tester`

### Development Workflow

**Before coding:**
- For architectural, behavioral, or cross-file questions, search the codebase or review existing structures.
- For exact symbols, filenames, or literal strings, use `grep`, `glob`, atau membaca file langsung.

**After coding:**
- Ensure any new UI elements follow the existing Tailwind CSS design system in `frontend/src/main.ts`.
- Store durable architectural decisions and gotchas in this file atau pada dokumentasi yang sesuai.

## Gambaran Proyek

LLM Tester adalah aplikasi desktop berbasis Go dan Wails untuk menguji berbagai model LLM (Large Language Models) dari berbagai provider seperti OpenAI, Anthropic, Google (Gemini), dan custom endpoint. Aplikasi menyajikan antarmuka pengguna interaktif dan melacak riwayat permintaan serta metrik performa.

- `app.go` — Backend logika aplikasi, integrasi Wails, inisialisasi DB (dengan migrasi `PRAGMA user_version`), dan HTTP client untuk memanggil API LLM.
- `chat_request.go` — Penyusunan & pengiriman request chat untuk Tester dan Compare, termasuk penyesuaian parameter yang ditolak model (dibaca dari pesan error provider; **jangan** membuat daftar nama model).
- `stream.go` — Streaming Compare dan pembatalannya (`CancelStream`).
- `harness.go` — HTTP harness dev (loopback `127.0.0.1:34721`); membungkus method `App` sebagai JSON-RPC via refleksi agar browser eksternal tetap bisa memanggil backend. Hanya dikompilasi di mode dev (`//go:build !production`; `harness_prod.go` = no-op) karena mengekspos API key terdekripsi. Mati dengan env `LLM_DISABLE_HARNESS=1`.
- `frontend/` — Frontend berbasis Vanilla TypeScript dan Vite.
- `frontend/src/main.ts` — Entry point utama frontend, mengatur layout UI dengan Tailwind CSS dan logika interaksi DOM.
- `frontend/src/services/api.ts` — Adapter transport: memilih binder native `window.go` (di WebView2 asli) ATAU fallback HTTP harness (`fetch`) saat dibuka di browser eksternal.
- `frontend/wailsjs/` — Binding yang di-generate (jangan diedit manual; regenerate saat build).
- Data dan konfigurasi (database SQLite `llmtester.db` — tabel `history`, `providers`, `http_logs` — dan `presets.json`) disimpan pada user config directory OS (`~/.config/LLMTester/` atau `%APPDATA%\LLMTester\`). API key disimpan terenkripsi (AES-GCM, master key di OS keyring).

## Changelog Update (WAJIB & MUTLAK)

> **STRICT MANDATORY RULE**: Agen AI **HARUS SELALU** meng-update `CHANGELOG.md` secara otomatis **sebelum** mengakhiri giliran atau melaporkan bahwa perubahan, fitur baru, bug fix, atau refaktor yang berdampak telah selesai. **JANGAN MENUNGGU DIPERINGATKAN ATAU DITANYAKAN OLEH PENGGUNA.**

Setelah perubahan kode yang berdampak ke pengguna, update `CHANGELOG.md` dengan versi Semantic Versioning yang sesuai.

Format mengikuti Keep a Changelog:

```markdown
## [X.Y.Z] - YYYY-MM-DD
### Added / Changed / Fixed / Removed
- Deskripsi singkat perubahan
```

- **Patch** (`X.Y.Z`) — bug fix dan perbaikan minor tanpa fitur baru.
- **Minor** (`X.Y.0`) — fitur baru backward-compatible.
- **Major** (`X.0.0`) — perubahan breaking atau restrukturisasi arsitektur.

Entry changelog ditulis dalam Bahasa Indonesia, singkat namun informatif.

### Kapan Update Changelog

- Fitur atau halaman baru ditambahkan.
- Integrasi provider LLM baru ditambahkan/diubah.
- Perubahan pada interaksi database SQLite atau struktur tabel.
- UI/UX diperbarui atau komponen baru ditambahkan di frontend.

### Kapan TIDAK Update Changelog

- Refactor internal tanpa dampak perilaku.
- Update dependency lockfile saja.
- Tweak build internal tanpa dampak pengguna.
- Perubahan komentar, dokumentasi internal, format, atau lint saja.

## Tech Stack & Konvensi

| Lapisan | Teknologi |
|---------|-----------|
| Backend | Go, Wails, SQLite (`mattn/go-sqlite3`) |
| Frontend | Vanilla TypeScript, Vite, Tailwind CSS, Marked, DOMPurify |
| Database | SQLite |
| Penyimpanan | User Config Directory (JSON & `.db`) |

### Go & Wails Backend

- Ikuti `gofmt` dan penanganan error yang konsisten.
- Gunakan struct `App` untuk membungkus context dan koneksi database.
- Hindari hardcode path untuk penyimpanan data; selalu gunakan `os.UserConfigDir()`.
- HTTP client untuk LLM menggunakan `net/http` dengan context dari Wails untuk mencegah resource leak dan mengizinkan pembatalan.
- Provider kustom dan endpoint baru harus menangani format request standard (OpenAI-compatible) atau memiliki penanganan format spesifik (seperti Anthropic).

### Frontend

- Gunakan Tailwind CSS utility classes untuk styling. UI banyak menggunakan tema gelap (dark mode) dengan warna dominan seperti `#111111`, `#1a1c1c`, `#333333`, dan teks kontras.
- Tampilan **harus berfungsi tanpa internet**: Tailwind dikompilasi saat build (`frontend/tailwind.config.mjs`), font lewat `@fontsource-variable`. Jangan memuat skrip, font, atau CSS dari CDN. Nama class harus utuh di kode sumber agar ikut dikompilasi.
- Ikon memakai `icon('nama', ukuran)` dari `frontend/src/icons.ts`; satu SVG per ikon di `frontend/src/assets/icons` (viewBox 24, `currentColor`). Tombol berisi ikon saja wajib punya `title`. Untuk status sementara di tombol pakai `setButton`, lalu kembalikan `innerHTML` semula.
- DOM dimanipulasi secara langsung (Vanilla JS/TS), bukan dengan framework modern seperti React atau Vue.
- Interaksi dengan backend **selalu lewat adapter** `frontend/src/services/api.ts`, bukan impor panggilan langsung ke `wailsjs`. Adapter memilih transport (binder native vs HTTP harness).
- Navigasi halaman/tampilan diatur melalui state/classes CSS (`view.active`, `display: none/flex`).
- Nama model **jangan di-hardcode**. Daftar model selalu dari endpoint `/models` provider lewat `frontend/src/services/models.ts` (dengan cache). API key diambil lewat `resolveToken(provider)`, jangan membaca kolom token langsung untuk provider lain.
- Output markdown dari LLM **wajib disanitasi** dengan DOMPurify sebelum dimasukkan ke `innerHTML`.

### Data dan Runtime

- Skema database SQLite (`llmtester.db`) memiliki tabel `history`, `providers`, dan `http_logs`.
- Preset parameter disimpan secara terpisah dalam file `presets.json` di direktori yang sama dengan database.
- Migrasi schema dikelola lewat `PRAGMA user_version` (idempoten, lihat `runMigrations` di `app.go`). Saat menambah kolom/tabel, tambahkan revision baru di sana dan naikkan versi.
- Wajib membungkus pembacaan kolom nullable (`error`, `api_url`, body log, dsb.) dengan `sql.NullString` agar `Scan` tidak menolak baris bernilai `NULL`.

## Project Scope

- Pengembangan aktif mencakup backend Go (API client LLM, log metrics, manajemen SQLite) dan frontend Vite/TS.
- Aplikasi dikompilasi menjadi satu binary executable desktop oleh Wails.

## Web-based Debugging (akses dari browser / dilihat agent)

Aplikasi **aplikasi desktop (WebView2) tidak bisa "dilihat" agent** (agent hanya
bisa akses file & output command). Untuk debugging yang bisa diaudit agent, jalankan
mode web-based agar browser (memakai Playwright/Chrome DevTools) bisa membuka UI,
menekan tombol, dan membaca console/network/`window.go`.

Cara menjalankan (dari folder root):

```bash
npm run dev        # = wails dev
```

| Port | Peran |
|------|-------|
| `http://localhost:34115` | Disuntikkan binding `window.go` + backend nyata. **Gunakan utk debug di browser / agent.** |
| `http://localhost:5174` | Halaman Vite murni; tanpa `window.go` → adapter memakai harness. |
| `http://127.0.0.1:34721` | HTTP harness (JSON-RPC) — dipakai saat `window.go` tidak tersedia. |

Detail: `docs/browser-dev.md`.

### Catatan penting bagi agent

- Transport dipilih di `frontend/src/services/api.ts`: binder `window.go` HANYA
  dipakai saat jembatan webview asli ada (`chrome.webview` / `webkit.messageHandlers`).
  Jangan memakai `navigator.userAgent`: Wails hanya mengubah header request. Di browser
  eksternal, selalu memakai harness HTTP — stabil dan bebas race hydration.
  Jangan mengubah kembali ke impor `wailsjs` langsung tanpa lewat adapter.
- Error `TypeError ... (reading 'nodes')` di `wails/ipc.js` adalah noise internal
  Wails (race hydration) dan **bukan bug aplikasi**; fatal-bar sudah memfilter
  sumber yang berasal dari `wails/*`, `runtime.js`, `ipc.js`.
- Proses `wails dev`/`npm run dev` harus **berjalan** agar harness aktif. Setelah
  mulai, buka `http://localhost:34115` untuk interaksi penuh.

## Testing

Jalankan testing atau verifikasi build sebelum menyatakan pekerjaan selesai:

```bash
# Semua test Go (jika ada)
go test ./...

# Cek build frontend & Wails app
wails build
```

## Development Environment

```bash
# Jalankan Wails dalam mode dev (dari folder root; membuka web di :34115)
npm run dev

# setara dengan:
wails dev

# Build binary produksi
npm run build   # = wails build
```

## Rilis

- **`CHANGELOG.md` adalah satu-satunya sumber nomor versi** (`scripts/changelog.mjs`). Jangan menulis nomor versi di kode; di frontend pakai `__APP_VERSION__`. `productVersion` di `wails.json` disinkronkan oleh `npm run build:release`.
- **Push ke `main` dengan versi baru di `CHANGELOG.md` langsung membuat GitHub Release publik** (`.github/workflows/build.yml`). Jangan push tanpa persetujuan pengguna.
- Perubahan yang belum siap dirilis ditulis di bawah judul `## [Unreleased]`; judul itu diabaikan oleh rilis.
- Catatan rilis mencakup semua versi sejak rilis terakhir.

## Changelog Location

- File: `CHANGELOG.md`.
- Jika file belum ada, buat header `# Changelog` mengikuti format Keep a Changelog.
