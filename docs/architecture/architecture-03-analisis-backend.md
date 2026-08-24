# Architecture-03: Analisis Backend (Go / app.go)

## Bagian
`backend`

## Berkas
`app.go` (651 baris), `main.go` (36 baris), `go.mod`

## Struktur
- `type App struct { ctx context.Context; db *sql.DB }`.
- `startup(ctx)` → `initDB()`.
- Method publik (capitalized) otomatis jadi binder Wails.

## Binder Method
`SendRequest`, `FetchModels`, `GetHistory`, `GetDashboardStats`, `GetProviders/SaveProvider/DeleteProvider`, `SavePreset/LoadPresets/DeletePreset`, `GetHttpLogs/ClearHttpLogs`.

## Format Request per Provider
- **Anthropic** (`app.go:137`): `model`, `system` top-level, `messages[]`, `max_tokens`, `stop_sequences`, header `x-api-key` + `anthropic-version`.
- **OpenAI/Gemini/custom** (`app.go:183`): `messages[]` (system+user), `stop`, `tools`, header `Authorization: Bearer`.

Catatan: Gemini diarahkan ke endpoint **OpenAI-compatible** (`/v1beta/openai/chat/completions`) di frontend, jadi backend pakai jalur yang sama dengan OpenAI.

## Error & Logging
- `maskToken()` (`app.go:387`) → key di-mask sebelum log.
- `log.Printf` untuk setiap request/payload/response-status.
- Error HTTP ≥400 → history status `HTTP_<code>`.

## Kekuatan
- `http.NewRequestWithContext(a.ctx)` → request dibatalkan saat app tutup (no leak).
- Masking token di semua log.
- Dua format provider (Anthropic vs OpenAI) dipisah eksplisit.

## Temuan Fungsional (link detail)
| Jenis | Kode | Detail |
|-------|------|--------|
| Timeout | `app.go:245,311` | `bug-01-tidak-ada-timeout-http.md` |
| SuccessRate int | `app.go:459` | `bug-02-success-rate-truncation.md` |
| Scan error diabaikan | `app.go:379-383,438-443,514-520` | `bug-03-error-scan-diabaikan.md` |
| Update hapus key | `app.go:524` | `bug-04-update-provider-hapus-key.md` |
| Race presets | `app.go:579,631` | `bug-05-presets-race-condition.md` |
| Key plaintext DB | `app.go:524` | `security-01-api-key-plaintext-db.md` |
| No migration | `app.go:54` | `feature-04-migration-db.md` |
| Retensi log | `app.go:364,424` | `feature-05-reten-logs.md` |
| PRAGMA SQLite | `app.go:38` | `feature-09-prasma-sqlite-wal.md` |
| Monolitik | `app.go` | `feature-03-refactor-app-go.md` |

## Rekomendasi Ringkas
- Tambah timeout client.
- Enkripsi key DB.
- Migration `user_version` + PRAGMA WAL.
- Refactor ke modul (repo + adapter).