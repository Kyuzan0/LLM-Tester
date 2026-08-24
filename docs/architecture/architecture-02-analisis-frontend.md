# Architecture-02: Analisis Frontend

## Bagian
`frontend`

## Berkas
`frontend/src/main.ts` (1179 baris), `frontend/index.html`, `frontend/src/style.css`, `frontend/src/app.css`

## Pendekatan
Vanilla TypeScript murni. Seluruh markup UI hardcode sebagai satu template literal besar di `main.ts:5` lalu di-inject ke `#app!`. Interaksi via `getElementById` + `addEventListener`. Navigasi SPA via class `.view` + `.nav-link[data-view]`.

## Komponen UI (dalam 1 file)

| View | ID | Status |
|------|----|--------|
| Tester | `view-tester` | FUNGSIONAL |
| Dashboard | `view-dashboard` | FUNGSIONAL |
| Providers | `view-providers` | FUNGSIONAL |
| History | `view-history` | FUNGSIONAL |
| Logs | `view-logs` | FUNGSIONAL |
| Compare | — | disabled "Coming Soon" |
| Settings | — | disabled "Coming Soon" |

## Binding Wails Dipakai
`SendRequest`, `FetchModels`, `SavePreset/ConLoadPresets/DeletePreset`, `GetHistory`, `GetDashboardStats`, `GetProviders/SaveProvider/DeleteProvider`, `GetHttpLogs/ClearHttpLogs`.

## Logika Penting
- `resolveToken()` (`main.ts:805`) — prioritas key: DB provider → input → localStorage → prompt. Normalisasi `Bearer `.
- `providerDefaults` (`main.ts:785`) — registry URL+model preset.
- Select provider (`main.ts:822`) — tampilkan/hide URL & model input.
- `FetchModels` (`main.ts:872`) — derive URL `/models` dari URL chat.
- Parsing response (`main.ts:1038`) — Anthropic `content[].type` vs OpenAI `choices`.
- Preset (`main.ts:1113`) — populate dropdown + apply.

## Kekuatan
- Fatal error bar (`main.ts:511`) — visible diagnostics, tidak blank.
- Key token di-mask di log (via backend `maskToken`).
- Field token `type=password`.

## Temuan Fungsional (link ke detail)
| Jenis | Kode | Detail |
|-------|------|--------|
| XSS | `main.ts:1064` | `security-03-xss-markdown-response.md` |
| Prompt untuk key | `main.ts:891,957` | `security-05-input-key-via-prompt.md` |
| Key localStorage | `main.ts:814,829,853,961` | `security-02-api-key-plaintext-localstorage.md` |
| CDN runtime | `index.html:9,12-13` | `feature-01-hilangkan-cdn-runtime.md` |
| Monolitik | `main.ts` | `feature-02-refactor-main-ts.md` |
| Duplikasi model | `main.ts:945` | `bug-06-duplikasi-jalur-model.md` |
| Dialog | `main.ts` (banyak) | `feature-06-ganti-prompt-dialog.md` |
| Bahasa campur | `main.ts` | `feature-07-standarisasi-bahasa-ui.md` |
| Todo | `main.ts:11-20,45-68,264-275` | `feature-08-fitur-todo-roadmap.md` |

## Rekomendasi Ringkas
- Bundle asset lokal (Tailwind CLI + font lokal).
- Refactor modul & tambah sanitasi markdown.
- Ganti dialog browser + standarisasi bahasa.