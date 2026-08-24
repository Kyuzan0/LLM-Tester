# Architecture-01: Penjelasan Arsitektur Umum

## Bagian
Keseluruhan sistem

## Ringkasan
LLM Tester adalah aplikasi desktop **single-binary** berbasis **Go + Wails v2**. Backend Go dibungkus Wails, frontend dibundle ke binary via `embed.FS`. Tidak ada server eksternal — komunikasi frontend↔backend lewat binder method yang otomatis di-generate ke `frontend/wailsjs/`.

## Lapisan Teknologi

| Lapisan | Teknologi | Catatan |
|---------|-----------|---------|
| Runtime desktop | Wails v2.15.0 + WebView2 | `go.mod` |
| Backend | Go 1.25, `net/http`, `mattn/go-sqlite3` | `app.go` |
| Frontend | Vanilla TypeScript, Vite, Tailwind (CDN), Marked | `frontend/src/main.ts` |
| Database | SQLite (`llmtester.db`) | 3 tabel |
| Config | JSON (`presets.json`) | preset parameter |

## Alur Bootstrap
1. `main.go` → `wails.Run()`: set window 1024x768, embed `frontend/dist`.
2. `app.startup(ctx)` → simpan context + `initDB()`.
3. Frontend `index.html` load `main.ts` → render UI via innerHTML → bind binder `../wailsjs/go/main/App`.
4. Startup async frontend: `loadProviders()` + `populatePresets()`.

## Alur Kirim Request
```
Frontend main.ts
  ├─ resolveToken()  → prioritas: DB provider → input → localStorage → prompt()
  ├─ SendRequest(provider,url,token,model,systemPrompt,userMessage,temp,maxTokens,topP,toolsJSON,stopSequences)
  └─ Go App.SendRequest
       ├─ Format payload per provider (anthropic vs openai/gemini/custom)
       ├─ http.NewRequestWithContext(a.ctx) → client.Do()
       ├─ Catat http_logs (key di-mask)
       ├─ Parse usage → token
       └─ Catat history (SUCCESS/error)
```

## Keputusan Arsitektural
- Token dikirim sebagai argumen binder (backend tidak tahu sumber; frontend resolve key).
- Tidak ada migration engine DB — schema `CREATE TABLE IF NOT EXISTS`.
- Key custom provider plaintext di DB & localStorage.
- Tailwind + Google Fonts dimuat dari CDN (butuh internet).

## Peta Berkas Utama
| File | Peran |
|------|-------|
| `main.go` | Bootstrap Wails |
| `app.go` (651 baris) | Semua binder method + logika |
| `frontend/src/main.ts` (1179 baris) | Seluruh UI & interaksi |
| `frontend/src/style.css` | Style kustom + markdown |
| `frontend/index.html` | Shell, Tailwind config, font |
| `wails.json` | Konfigurasi build Wails |

## Dokumen Terkait
- Detail backend → `architecture-03-analisis-backend.md`
- Detail frontend → `architecture-02-analisis-frontend.md`
- Detail penyimpanan → `architecture-04-penyimpanan-data.md`
- Layout folder → `architecture-05-struktur-proyek.md`
- Format request provider → `architecture-06-format-request-provider.md`