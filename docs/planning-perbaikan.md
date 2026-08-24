# Planning Pekerjaan Perbaikan

Dokumen perencanaan eksekusi perbaikan berdasarkan temuan di `docs/`. Tiap task menunjuk file detail + lokasi, entri CHANGELOG, dan kriteria terverifikasi.

Pembagian fase logis untuk meminimalkan risiko & tetap melakukan build/push stabil di tiap akhir fase.

---

## Fase A — Foundation & Dependensi

Lapisan dasar sebelum menyentuh logika. Menyiapkan tooling dan membersihkan file mati agar proses-test cepat.

**Status gating**: semua fase setelah ini harus lulus `tsc && vite build` dan `go build`.

| # | Task | File Detail / Lokasi | CHANGELOG label |
|---|------|----------------------|-----------------|
| A.1 | Hapus `@types/marked` (deprecated, tok bentrok dengan built-in `marked@18`) | `feature-12`, `package.json` | Changed |
| A.2 | Tambah `DOMPurify` sebagai dependency frontend | `security-03`, `package.json` | Added |
| A.3 | Hapus file mati: `app.css`, font Nunito, `logo-universal.png`, `current_main.html`, komentar `replace` di `go.mod:41` | `feature-12`, `architecture-05` | Changed (cleanup) |
| A.4 | Config SQLite PRAGMA: `journal_mode=WAL`, `busy_timeout`, `SetMaxOpenConns(1)` | `feature-09`, `app.go` `initDB` | Changed |

**Gate**: build + typecheck hijau. Commit.

---

## Fase B — Bug Fix Backend (Mark high-impact pertama)

Semua di `app.go`. Selesai satu fase backend karena banyak test unit kandidat (fungsi murni).

| # | Task | File Detail / Lokasi | CHANGELOG label |
|---|------|----------------------|-----------------|
| B.1 | Timeout HTTP client (`http.Client{Timeout}`) di `SendRequest` & `FetchModels` | `bug-01`, `app.go:245,311` | Fixed |
| B.2 | Parse token usage Anthropic (`input_tokens`/`output_tokens`) di backend | `bug-07`, `app.go:274-284` | Fixed |
| B.3 | Fix penyimpanan timestamp: simpan ISO-8601 dengan `Z` (atau epoch) per tabel | `bug-08`, `app.go:57` + `feature-04` | Fixed |
| B.4 | Pertahankan key lama saat update provider (`COALESCE(NULLIF(api_key,''),api_key)`) | `bug-04`, `app.go:524` | Fixed |
| B.5 | `db.Ping()` di startup + log error `os.MkdirAll`/`sql.Open` (bukan silent) | `bug-12`, `app.go:38-48` | Fixed |
| B.6 | Log error `rows.Scan` yang selama ini dibuang (`GetHistory`, `GetHttpLogs`, `GetProviders`) | `bug-03`, `app.go:379-383,438-443,514-520` | Fixed |
| B.7 | `FetchModels` dukung auth `x-api-key` untuk provider Anthropic | `bug-11`, `app.go:302-309` | Fixed |
| B.8 | Konversi tools OpenAI-format → Anthropic-format (`input_schema`) saat provider anthropic | `bug-14`, `app.go:139-181` | Fixed |
| B.9 | Migration schema DB via `PRAGMA user_version` (bertumpu pada B.3) | `feature-04`, `app.go` `initDB` | Changed |

**Gate**: `go test ./...` (unit test untuk maskToken, parse stop sequences, parser usage, derivasi URL models — lihat test-plan di bawah). Build. Commit.

---

## Fase C — Bug Fix Frontend

Perbaikan UI/perilaku di `main.ts`.

| # | Task | File Detail / Lokasi | CHANGELOG label |
|---|------|----------------------|-----------------|
| C.1 | Sanitasi output markdown + ganti semua interpolasi mentah → `textContent`/DOMPurify | `security-03`, `main.ts:677-691,753,1008,1064` | Fixed |
| C.2 | Restore ikon tombol Send via `innerHTML` (samakan pola Save Preset) | `bug-09`, `main.ts:989-990,1075-1076` | Fixed |
| C.3 | `.view.active { display: flex }` (fix layout blur saat load pertama) | `bug-10`, `style.css:10` | Fixed |
| C.4 | Validasi `maxTokens` kosong → fallback default (hindari NaN/null) | `bug-13`, `main.ts:973` | Fixed |
| C.5 | Fix parse timestamp frontend bila memilih opsi append `Z` (fase B.3 saja tidak cukup untuk data lama) | `bug-08`, `main.ts:678,731` | Fixed |
| C.6 | Sinkronisasi jalur model custom vs select (satu sumber kebenaran) | `bug-06`, `main.ts:945-950` | Fixed |
| C.7 | Sobat: komponen modal kustom ganti `prompt()`/`alert()`/`confirm()` untuk key & konfirmasi | `feature-06`, `security-05` | Changed |
| C.8 | Preset menyimpan & mengembalikan `toolsJSON` | `feature-13`, `main.ts:1085-1157` + `app.go:554` | Changed |

**Gate**: `tsc && vite build`. Test manual via `wails dev`: kirim request OpenAPI+Anthropic, cek ikon, layout, timestamp, modal. Commit.

---

## Fase D — Security Hardening

Ketergantungan pada Fase A (DOMPurify sudah terpasang) & C.

| # | Task | File Detail / Lokasi | CHANGELOG label |
|---|------|----------------------|-----------------|
| D.1 | Enkripsi API key di DB (AES-GCM, key dari DPAPI/keyring) — tambah kolom atau encrypt at rest | `security-01`, `app.go SaveProvider` | Changed |
| D.2 | Jangan persist key plaintext di `localStorage` — simpan di memori sesi / ambil dari backend terenkripsi | `security-02`, `main.ts:814-961` | Changed |
| D.3 | Validasi scheme URL `https://` (peringatan saat bukan https) | `security-04`, `main.ts:964-969` | Fixed |
| D.4 | Kebijakan retensi + endpoint list ringkas `GetHttpLogs` tanpa body + `GetHttpLogDetail(id)` | `security-06`, `feature-05`, `app.go:424` | Changed |
| D.5 | Hapus log prefix token 8 char di stdout (`app.go:127-130`) | (review §2.5), `app.go:127` | Fixed |

**Gate**: review DB tidak ada key plaintext. Commit.

---

## Fase E — Refactor & Kualitas

Restrukturisasi tanpa ubah perilaku. Dikerjakan terakhir agar tidak mencampur bug-fix dengan refactor.

| # | Task | File Detail / Lokasi | CHANGELOG label |
|---|------|----------------------|-----------------|
| E.1 | Refactor `main.ts` → modul per view/services/utils | `feature-02`, `frontend/src/` | Changed |
| E.2 | Refactor `app.go` → `internal/db`, `internal/llm`, `internal/preset`, `internal/secure` | `feature-03` | Changed |
| E.3 | Retensi otomatis untuk `history` & `http_logs` (cleanup batch, jika belum di D.4 opsional) | `feature-05` | Changed |
| E.4 | Ganti `SuccessRate` ke float (1 desimal display) | `bug-02`, `app.go:459`, `main.ts:651` | Fixed |
| E.5 | Lock akses `presets.json` (mutex + atomic write) | `bug-05`, `app.go preset` | Fixed |
| E.6 | Standarisasi bahasa UI (Indonesia) via dictionary | `feature-07` | Changed |
| E.7 | Hilangkan CDN runtime: build Tailwind lokal + self-host font | `feature-01`, `index.html`, `package.json` | Changed |

**Gate**: build + seluruh test. Verifikasi fitur utama end-to-end.

---

## Fase F — Roadmap Fitur (opsional, lanjutan)

Implementasi placeholder yang masih non-fungsional, jika user menginginkan.

| # | Task | File Detail |
|---|------|-------------|
| F.1 | Search prompt history (butuh method backend `SearchHistory`) | `feature-08`, `feature-11` |
| F.2 | Compare Models (request paralel 1 prompt → N model) | `feature-08`, `architecture-06` |
| F.3 | Settings view | `feature-08` |
| F.4 | Reasoning Effort (o1/o3) | `feature-08`, `bug-14` terkait format |
| F.5 | Profile / Prompt Tree / Notification / Attach file | `feature-08`, `feature-11` |

---

## Test Plan (unit test joint dengan refactor)

Target fungsi murni yang mudah dites (mulai Fase B):

| Fungsi | File asal | Saran lokasi test Go |
|--------|-----------|----------------------|
| `maskToken` | `app.go:387` | `internal/` atau `app_test.go` |
| Parsing stop sequences (split/trim) | `app.go:156-194` | pindah ke helper + test |
| Parser usage (OpenAI + Anthropic) | `app.go:274-284` | dijadikan fungsi murni + test |
| Derivas URL models | `main.ts:883-885` | test TS (vitest) atau pindah helper |

---

## Kriteria Build Final

1. `go vet ./...` & `gofmt -l .` → 0 warning.
2. `go test ./...` → pass (ada test).
3. `cd frontend && npm run build` → sukses (tsc strict).
4. `wails build` → binary sukses.
5. `wails dev` → fitur utama bekerja.

## Note Awal — Persiapan EKSEKUSI

Eksekusi dimulai dari **Fase A** lalu lanjut ke **Fase B** dst. Hentikan antar fase di titik commit yang stabil. Semua merujuk CHANGELOG: update entri `[Unreleased]` atau naikkan versi per semantik sesuai daftar label di atas.