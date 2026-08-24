# Feature-14: Compare Models (Multi-Model Side-by-Side)

## Bagian
`frontend` + `backend` — fitur baru

## Status
Direncanakan (desain selesai, belum diimplementasi)

## Ringkasan
Kolom "Compare" di sidebar saat ini non-fungsional (`main.ts:42-46`): ber-`opacity-50`,
`cursor-not-allowed`, `onclick="return false"`, tanpa `data-view`. Fitur ini mengaktifkannya
menjadi halaman untuk mengirim **1 prompt ke N model/provider secara berurutan (sequential)**
dan menampilkan hasil side-by-side dengan **stream token real** serta metrik per model.

Desain visual target tersedia sebagai mock statis di `stitch_screens/compare.html`
(belum dipakai runtime).

## Keputusan Desain (disepakati)

| Aspek | Keputusan |
|-------|-----------|
| Cara menjalankan model | **Sequential** — 1 model selesai (atau error) baru lanjut ke model berikutnya, bukan paralel |
| Tampilan status per panel | **Stream token real** (bukan placeholder non-stream) |
| Transport streaming | **Dua transport**: Wails Events (WebView2 asli) + SSE endpoint harness (browser dev) |
| Metrik footer | **TTFT**, **t/s** (estimasi), **cost** (estimasi via pricing map) |

### Rasional Sequential
- Menghindari concurrency pada SQLite (`db.SetMaxOpenConns(1)` di `app.go:217`).
- Menyederhanakan pembatalan & logging (history/log tiap request tetap urut).
- Catatan: roadmap awal (`feature-08:31`) menyebut "paralel", tetapi keputusan final adalah
  sequential atas permintaan pengguna. Total waktu = Σ latensi tiap model.

### Rasional Dua Transport Streaming
- `frontend/src/services/api.ts` memakai dua jalur: binder native `window.go` (WebView2)
  atau fetch HTTP harness (`127.0.0.1:34721`) saat dibuka di browser eksternal.
- `runtime.EventsEmit` hanya ada di WebView2, sehingga tanpa SSE harness fitur **tidak bisa
  didebug dari browser**, melanggar basis testing di `docs/browser-dev.md`.

## Kondisi Backend Saat Ini
- `SendRequest` (`app.go:384`) bersifat **blocking & non-streaming**: `Stream: false`
  (`app.go:504` Anthropic, `app.go:535` OpenAI), baca body penuh via `io.ReadAll`
  (`app.go:581`), lalu return `LLMResponse{Success, Data, Error}` (`app.go:334`).
- Tidak ada channel/event/endpoint untuk meneruskan potongan token ke frontend.
- `httpClient` (`app.go:183`) punya timeout 120s.
- Format payload per provider: Anthropic vs OpenAI-compatible (`architecture-06`).

## Desain Implementasi

### 1. Backend — method streaming baru

Tambah `CompareStream(panelID, provider, url, token, model, systemPrompt, messagesJSON,
temp, maxTokens, topP, toolsJSON, stopSequences)` yang:

1. Membuka request dengan `stream: true`.
2. Membaca body via `bufio.Scanner` (event-stream SSE).
3. Tiap chunk di-emit sebagai event `compare:<panelID>` (Wails Events) dan/atau di-push
   via SSE handler harness.
4. Saat selesai → emit `compare:<panelID>:done` berisi usage final + status.

**Dua format stream yang harus diparsing** (mirip `architecture-06`):
- OpenAI / Google(Gemini) / custom: `data: {"choices":[{"delta":{"content":"..."}}]}`
- Anthropic: `event: content_block_delta` + `data: {"delta":{"type":"text_delta","text":"..."}}`

Parser murni (`baris SSE` → `token`) wajib jadi fungsi terpisah agar bisa di-unit-test
(selaras `planning-perbaikan.md` Test Plan).

### 2. Backend/harness — SSE endpoint

Tambah handler di `harness.go`, mis. `GET /api/compare/stream?...` yang:
- Menerima parameter sama dengan `CompareStream`.
- Memakai `http.Flusher` untuk push chunk `data: ...\n\n`.
- Dikonsumsi frontend via `fetch` + `response.body.getReader()`.

### 3. Frontend — view `view-compare`

- Clone struktur `view-tester` menjadi `view-compare` di `main.ts`.
- Unblock link sidebar: beri `data-view="view-compare"`, hapus `opacity-50`,
  `cursor-not-allowed`, `onclick="return false"`.
- Grid panel responsif `grid-cols-1 lg:grid-cols-3` (sesuai mock).
- Tiap slot menyimpan `(provider, url, model, token)` sendiri; token via `resolveToken`.
- Tombol **Run All**, **Parameters**, **Add Model**, dan **close** tiap panel.

### 4. Frontend — adapter transport (`api.ts`)

Tambah fungsi `compareStream(panelID, ...args, onChunk)` yang memilih:
- Binder native → `Binder.CompareStream(...)` + `window.runtime.EventsOn`.
- Harness → `fetch` SSE endpoint + reader.
Pemanggil (`main.ts`) hanya menerima callback `onChunk(delta)` dan `onDone(usage)`.

### 5. Frontend — metrik & pricing

- **TTFT** = `performance.now()` dari kirim → chunk pertama.
- **t/s** = `usage.totalTokens / durasi streaming` (durasi diukur dari chunk pertama,
  bukan latency total, supaya akurat).
- **cost** = `(inputTokens/1000 * inRate) + (outputTokens/1000 * outRate)` dari pricing map.

Pricing map statis (dolar per 1K token) untuk model OpenAI/Anthropic publik; model tanpa
data harga tampil `—`.

Token usage terpisah (input vs output) tersedia di `result.data` raw:
- OpenAI: `usage.prompt_tokens` / `usage.completion_tokens`
- Anthropic: `usage.input_tokens` / `usage.output_tokens`

Catatan: `app.go:598-625` sudah mem-parse usage ini di sisi Go (internal untuk `history`),
tetapi tidak mengembalikannya ke `LLMResponse` → perlu dipastikan payload final `:done`
menyertakan `usage` agar frontend tidak perlu urai ulang.

## Rencana Eksekusi Inkremental

1. **Fondasi** — ekstrak `extractContent/extractUsage` dari `main.ts:1361-1398`, tambah
   `view-compare` statis, unblock sidebar. Commit stabil.
2. **Backend stream OpenAI** — `CompareStream` (Wails Events) + SSE harness untuk format
   OpenAI-compatible dulu. Verifikasi di browser harness.
3. **Format Anthropic** — parser SSE kedua + unit test parser murni.
4. **Frontend grid & run sequential** — hubungkan transport, efek typewriter, status panel.
5. **Metrik** — pricing map, TTFT, t/s, cost.

## Risiko

| Risiko | Mitigasi |
|--------|----------|
| Parser SSE 2 format (Anthropic `content_block_delta` vs OpenAI `choices.delta`) paling rawan bug | Fungsi parser murni + unit test (`go test`) |
| Transport ganda (Events vs SSE) beda perilaku | Abstraksi adapter tunggal di `api.ts`; uji kedua jalur |
| DB `SetMaxOpenConns(1)` | Logging hanya saat stream selesai (bukan per chunk) + sequential |
| Pembatalan request | Pakai `a.ctx`; batalkan stream yang tidak selesai |

## Kriteria Selesai
- [ ] Link sidebar "Compare" aktif dan membuka `view-compare`.
- [ ] Kirim 1 prompt ke N model secara berurutan (sequential).
- [ ] Streaming token real muncul per panel (WebView2 dan browser harness).
- [ ] Footer tiap panel menampilkan TTFT, t/s, dan cost (atau `—` bila tak tersedia).
- [ ] Output markdown tersanitasi DOMPurify (anti-XSS).
- [ ] `go test ./...` dan `wails build` lulus.
- [ ] Entri `## [X.Y.Z]` ditambahkan di CHANGELOG.