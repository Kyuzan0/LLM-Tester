# Planning: Compare Models (feature-14)

Rencana pengerjaan fitur Compare Models. Desain lengkap lihat
`docs/features/feature-14-compare-models.md`.

## Keputusan Desain
- **Sequential** (1 model selesai → lanjut berikutnya).
- **Stream token real** via dua transport: Wails Events + SSE harness.
- **Metrik**: TTFT, t/s (estimasi), cost (pricing map).

---

## Task 1 — Fondasi Frontend

Ekstrak helper parsing respons + tambah view statis + unblock sidebar.

- [ ] Ekstrak `extractContent(parsed, provider)` dan `extractUsage(parsed, provider)`
      dari logika inline di `main.ts:1361-1398` menjadi fungsi helper.
- [ ] Tambah markup `view-compare` (clone pola `view-tester`) ke `main.ts`.
- [ ] Unblock link sidebar Compare (`main.ts:42-46`): beri `data-view="view-compare"`,
      hapus `opacity-50`, `cursor-not-allowed`, `onclick="return false"`.
- [ ] Verifikasi navigasi pindah ke `view-compare` tanpa error console.

**Gate**: `tsc && vite build` hijau. Commit.

**Ref**: `feature-14` §"Desain Implementasi" 1 & 3.

---

## Task 2 — Backend Stream (format OpenAI-compatible)

- [ ] Tambah method `CompareStream(...)` di `app.go` yang buka request `stream:true`,
      baca SSE via `bufio.Scanner`, emit event `compare:<panelID>` per chunk.
- [ ] Buat parser murni `parseStreamChunk(line, provider) → (token, ok)` terpisah
      (agar bisa di-unit-test).
- [ ] Tambah SSE endpoint harness di `harness.go` (`GET /api/compare/stream`).
- [ ] Emit event final `compare:<panelID>:done` berisi usage + status.

**Gate**: `go test ./...` (unit test parser) + `go build`. Verifikasi chunk muncul via
harness di browser dev (`http://localhost:34115`). Commit.

**Ref**: `feature-14` §1 & §2.

---

## Task 3 — Backend Stream (format Anthropic)

- [ ] Perluas `parseStreamChunk` untuk format Anthropic
      (`content_block_delta` / `delta.type == "text_delta"`).
- [ ] Tambah unit test untuk format Anthropic (termasuk `tool_use`/`message_start`).

**Gate**: `go test ./...`. Commit.

**Ref**: `feature-14` §1 (catatan dua format stream), `architecture-06`.

---

## Task 4 — Frontend Adapter Transport (`api.ts`)

- [ ] Tambah `compareStream(panelID, provider, url, token, model, systemPrompt,
      messagesJSON, temp, maxTokens, topP, toolsJSON, stopSequences, onChunk, onDone)`
      di `frontend/src/services/api.ts`.
- [ ] Jalur binder native: `Binder.CompareStream(...)` + `window.runtime.EventsOn`.
- [ ] Jalur harness: `fetch` SSE endpoint + `response.body.getReader()`.
- [ ] Pastikan kedua jalur memanggil callback `onChunk`/`onDone` identik.

**Gate**: `tsc && vite build`. Uji kedua jalur (WebView2 & browser harness). Commit.

**Ref**: `feature-14` §4.

---

## Task 5 — Frontend Grid & Run Sequential

- [ ] Render slot model dari `providerDefaults` + providers DB (`getProviders`).
- [ ] Implementasi **Run All** sequential: loop `for` `await` tiap slot.
- [ ] Efek typewriter + render markdown tersanitasi DOMPurify per panel.
- [ ] Status panel: Pending → Streaming → Completed/Error; tombol close per panel.
- [ ] Tombol **Add Model** menambah slot.

**Gate**: `tsc && vite build`. Uji manual kirim prompt ke 2+ model. Commit.

**Ref**: `feature-14` §3.

---

## Task 6 — Metrik & Pricing

- [ ] Tambah pricing map statis (OpenAI/Anthropic, $ per 1K token).
- [ ] Hitung TTFT, t/s, cost per panel dari stream + usage final.
- [ ] Render footer metrik (`bolt`/`speed`/`payments`) pada tiap panel.

**Gate**: `tsc && vite build` + `wails build`. Commit.

**Ref**: `feature-14` §5.

---

## Task 7 — Finalisasi & Rilis

- [ ] `go vet ./...` & `gofmt -l .` bersih.
- [ ] `go test ./...` pass.
- [ ] `wails build` sukses.
- [ ] Update `CHANGELOG.md` (entri `## [1.5.0]` — fitur baru backward-compatible).
- [ ] Pastikan semua kriteria selesai `feature-14` tercentang.

---

## Urutan & Ketergantungan

```
Task 1 (fondasi) ──────────────► Task 4 (adapter) ──► Task 5 (grid/run) ──► Task 6 (metrik)
        │                                                                    ▲
        └─► Task 2 (stream OpenAI) ──► Task 3 (stream Anthropic) ────────────┘
```

Task 1, 2, 3 bisa dikerjakan paralel; Task 4 bergantung pada 2+3 (harus ada endpoint/event
untuk dikonsumsi); Task 5 & 6 berurutan.

## Kriteria Build Final
1. `go vet ./...` & `gofmt -l .` → 0 warning.
2. `go test ./...` → pass.
3. `cd frontend && npm run build` → sukses.
4. `wails build` → binary sukses.
5. `wails dev` → fitur compare bekerja (stream, sequential, metrik).