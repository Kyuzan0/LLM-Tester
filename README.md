# LLM Tester

Aplikasi desktop untuk menguji berbagai model LLM (Large Language Models) dari
lebih dari satu provider: **OpenAI, Anthropic, Google (Gemini),** dan **Custom
endpoint** (OpenAI-compatible). Dibangun dengan **Go + Wails v2**, frontend
**Vanilla TypeScript + Vite + Tailwind CSS**, dan menyimpan riwayat serta metrik
performa ke **SQLite**.

## Fitur

- **Tester** — kirim prompt (system + user), atur parameter (temperature, max
  tokens, top-p, stop sequences, tools JSON) ke provider pilihan; tampilkan
  respons sebagai markdown/raw.
- **Dashboard** — total request, success rate, total token, dan average latency.
- **Providers** — CRUD endpoint custom + daftar model.
- **History** — riwayat 100 request terakhir.
- **HTTP Logs** — capture penuh request/response (API key dimask), panel detail.
- **Presets** — simpan/muat parameter lengkap (termasuk tools).
- Keamanan: API key terenkripsi tersimpan (AES-GCM + OS keyring), output
  markdown di-sanitasi (DOMPurify), kolomnullable ditangani `sql.NullString`.

## Persyaratan

- Go ≥ 1.25
- Node.js (untuk frontend Vite)
- Wails v2 CLI (`go install github.com/wailsapp/wails/v2/cmd/wails@latest`)

## Pengembangan (Live Development)

Jalankan dari **folder root** proyek:

```bash
npm run dev
```

Predapat menjalankan `wails dev` — menyalakan Vite (hot reload) + backend + HTTP
harness sekaligus. Kependekatan setara:

```bash
wails dev
```

### Akses web-based di browser (untuk debugging / dilihat agent)

Setelah `npm run dev`/`wails dev` berjalan, aplikasi bisa diakses:

| Port | Peran |
|------|-------|
| `http://localhost:34115` | Halaman dengan binding `window.go` tersedia + backend nyata. **Gunakan ini untuk debug di browser.** |
| `http://localhost:5174` | Halaman Vite murni (tanpa `window.go`); adapter memakai harness sebagai fallback. |
| `http://127.0.0.1:34721` | HTTP harness backend (JSON-RPC) — dipakai adapter saat `window.go` tidak ada. |

Buka `http://localhost:34115` di Chrome/Edge lalu di DevTools Console:

```js
(await window.go.main.App.GetHistory()).length
```

Detail lengkap: lihat `docs/browser-dev.md`.

> Catatan: frontend memikir transport via `frontend/src/services/api.ts`. Ia memakai
> binding native `window.go` di WebView2 asli, dan HTTP harness di browser eksternal.

### Hentikan harness (opsional)

Harness hanya membuka port loopback. Nonaktifkan dengan env saat menjalankan app:

```bash
set LLM_DISABLE_HARNESS=1
npm run dev
```

## Penyimpanan Data

Data disimpan di user config directory OS:

- Windows: `%APPDATA%\LLMTester\`
- Linux/macOS: `~/.config/LLMTester/`

Isinya:
- `llmtester.db` — SQLite (tabel `history`, `providers`, `http_logs`).
- `presets.json` — preset parameter.
- `storage-master-key-file` — kunci enkripsi fallback bila OS keyring tak tersedia.

Skema dimigrasi otomatis lewat `PRAGMA user_version` saat startup.

## Testing & Verifikasi

```bash
# Unit test Go (termasuk migrasi DB, konversi tools, masking)
go test ./...

# Lint/format
gofmt -l .
go vet ./...

# Build frontend
cd frontend && npm run build
```

## Build (Produksi)

```bash
npm run build        # alias: wails build
# atau
wails build
```

Hasil binary: `build/bin/llm_tester.exe`.

## Dokumentasi

Dokumen analisis & rencana ada di `docs/`:

- `browser-dev.md` — cara mengakses mode web-based di browser untuk debugging.
- `bugs/`, `security/`, `features/`, `architecture/`, `recommendations/` — temuan & rencana perbaikan.

Riwayat perubahan: `CHANGELOG.md`.