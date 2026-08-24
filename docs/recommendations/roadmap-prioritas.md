# Roadmap & Prioritas Pengerjaan

Rangkuman temuan lintas-subfolder, diurutkan prioritas. Setiap item merujuk file detailnya.

## Prioritas P0 (Kritis — segera)

| # | Area | Item | File Detail |
|---|------|------|-------------|
| P0.1 | Security | Sanitasi markdown output + semua interpolasi mentah ke innerHTML (XSS) | `../security/security-03-xss-markdown-response.md` |
| P0.2 | Security | Enkripsi API key di DB `providers` | `../security/security-01-api-key-plaintext-db.md` |
| P0.3 | Security | Key tidak plaintext di localStorage | `../security/security-02-api-key-plaintext-localstorage.md` |
| P0.4 | Bug | Timeout HTTP client (mencegah hang) | `../bugs/bug-01-tidak-ada-timeout-http.md` |
| P0.5 | Bug | Token usage Anthropic tidak tercatat → Dashboard bias | `../bugs/bug-07-anthropic-token-usage-tidak-tercatat.md` |
| P0.6 | Bug | Timestamp UTC di-parse sebagai waktu lokal (+7 jam) | `../bugs/bug-08-timestamp-utc-diparse-lokal.md` |

## Prioritas P1 (Kualitas — next release)

| # | Area | Item | File Detail |
|---|------|------|-------------|
| P1.1 | Feature | Hilangkan CDN runtime (bundle lokal) | `../features/feature-01-hilangkan-cdn-runtime.md` |
| P1.2 | Feature | Refactor `main.ts` → modul per view | `../features/feature-02-refactor-main-ts.md` |
| P1.3 | Feature | Refactor `app.go` → repository + adapter | `../features/feature-03-refactor-app-go.md` |
| P1.4 | Feature | SQLite PRAGMA (WAL, busy_timeout) | `../features/feature-09-prasma-sqlite-wal.md` |
| P1.5 | Bug | Pertahankan key lama saat update provider | `../bugs/bug-04-update-provider-hapus-key.md` |
| P1.6 | Feature | Migration schema DB (termasuk fix timestamp) | `../features/feature-04-migration-db.md` |
| P1.7 | Bug | Ikon tombol Send hilang setelah request (`innerHTML` restore) | `../bugs/bug-09-ikon-tombol-send-hilang.md` |
| P1.8 | Bug | Layout blur saat load pertama (`.view.active` display flex) | `../bugs/bug-10-layout-display-block-vs-flex.md` |
| P1.9 | Bug | Kegagalan init DB silent → log error + `db.Ping()` | `../bugs/bug-12-inisialisasi-db-silent.md` |

## Prioritas P2 (Improvement)

| # | Area | Item | File Detail |
|---|------|------|-------------|
| P2.1 | Feature | Ganti `prompt()`/`alert()`/`confirm()` → modal | `../features/feature-06-ganti-prompt-dialog.md` |
| P2.2 | Feature | Standarisasi bahasa UI | `../features/feature-07-standarisasi-bahasa-ui.md` |
| P2.3 | Bug | Success rate truncation (float) | `../bugs/bug-02-success-rate-truncation.md` |
| P2.4 | Bug | Log error scan rows | `../bugs/bug-03-error-scan-diabaikan.md` |
| P2.5 | Feature | Retensi log + endpoint list ringkas (tanpa body) | `../features/feature-05-reten-logs.md` |
| P2.6 | Bug | Lock akses `presets.json` (race) | `../bugs/bug-05-presets-race-condition.md` |
| P2.7 | Security | Validasi scheme URL (https) | `../security/security-04-validasi-url-scheme.md` |
| P2.8 | Bug | Sinkronisasi duplikasi jalur model | `../bugs/bug-06-duplikasi-jalur-model.md` |
| P2.9 | Security | Retensi/purge data log sensitif | `../security/security-06-http-logs-data-sensitif.md` |
| P2.10 | Bug | `maxTokens` kosong → NaN → null (validasi) | `../bugs/bug-13-maxtokens-kosong-nan.md` |
| P2.11 | Bug | FetchModels tidak dukung auth Anthropic + derivasi URL rapuh | `../bugs/bug-11-fetchmodels-auth-anthropic-url.md` |
| P2.12 | Bug | Tools format Anthropic tidak dikonversi (HTTP 400) | `../bugs/bug-14-tools-format-anthropic.md` |
| P2.13 | Feature | Preset tidak menyimpan `toolsJSON` | `../features/feature-13-preset-tidak-simpan-toolsjson.md` |
| P2.14 | Feature | Bersihkan `@types/marked` deprecated + file mati | `../features/feature-12-bersihkan-dependensi-deprecated-file-mati.md` |

## Prioritas P3 (Roadmap fitur)

| # | Item | File Detail |
|---|------|-------------|
| P3.1 | Fitur TODO (search, tree view, compare, settings, reasoning effect, dsb.) | `../features/feature-08-fitur-todo-roadmap.md` |
| P3.2 | Input key via modal password (bukan prompt) | `../security/security-05-input-key-via-prompt.md` |
| P3.3 | Audit fungsional sidebar & komponen UI | `../features/feature-10-audit-fungsional-sidebar-komponen.md` |
| P3.4 | Daftar bagian yang masih non-fungsional | `../features/feature-11-bagian-tidak-berfungsi.md` |

## Struktur Modul Target (setelah refactor)

```
app.go                → composer/wiring saja
internal/
  db/                 → init (pragmas), repositori
  llm/                → adapter openai, anthropic, google, custom
  preset/             → presets.json CRUD + mutex
  secure/             → enkripsi key (AES-GCM + DPAPI/keyring)
frontend/src/
  views/              → tester, dashboard, providers, history, logs
  services/           → api, preset
  utils/              → token, dom, format
  main.ts             → bootstrap & navigasi
```

## Definition of Done

Setiap perubahan:
1. Update `CHANGELOG.md` sesuai aturan (Keep a Changelog / Semantic Versioning).
2. Lint & typecheck: `gofmt`, `go vet`, `tsc`.
3. Verifikasi build: `wails build`.
4. Test manual mode dev: `wails dev`.