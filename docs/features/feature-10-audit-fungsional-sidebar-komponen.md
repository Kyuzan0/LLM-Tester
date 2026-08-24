# Feature-10: Audit Fungsional Sidebar & Komponen UI

## Bagian
`frontend` — seluruh komponen UI (audit per-elemen)

## Metode
Audit manual dari `frontend/src/main.ts` (1179 baris): tiap elemen/komponen dicek fungsionalitasnya — keberadaan event listener, `disabled`, `hidden`, dan status tampilan. Versi kode dianalisis: lihat `main.ts` terkini (setup per 2026).

## Status Singkatan
- ✅ FUNGSIONAL — punya binder/listener aktif & jalan
- ⚠ SEBAGIAN — jalan tapi ada kekurangan
- ⛔ NON-FUNGSIONAL — disabled/hidden/tidak ada handler

---

## 1. Sidebar (navigasi)

| Komponen | ID (data-view) | Status | Catatan |
|----------|----------------|--------|---------|
| Tester | `view-tester` | ✅ | View default, aktif saat startup |
| Dashboard | `view-dashboard` | ✅ | Memuat stat |
| Compare | — | ⛔ | `opacity-50 cursor-not-allowed`, `onclick="return false"`, tanpa `data-view` → tidak berpindah view |
| Providers | `view-providers` | ✅ | CRUD provider |
| History | `view-history` | ✅ | Tabel riwayat |
| Logs | `view-logs` | ✅ | Viewer HTTP log |
| Settings | — | ⛔ | `opacity-50 cursor-not-allowed`, tanpa `data-view` |
| User Profile (zona bawah) | — | ⛔ | `opacity-50 cursor-not-allowed`, statis |

Keterangan: navigasi aktif berjalan via loop `navLinks.forEach` (`main.ts:530`). Link Compare & Settings **tidak** punya atribut `data-view`, sehingga tidak ikut logic navigasi dan sengaja di-disable.

## 2. Header (Top App Bar)

| Komponen | Status | Catatan |
|----------|--------|---------|
| Logo tulisan "LLM Tester" | — | Statis (no action) |
| Search bar "Search prompts, history..." | ⛔ | `disabled`, `opacity-40`, `pointer-events-none` |
| Icon `account_tree` (Prompt Tree View) | ⛔ | button `disabled` |
| Icon `sensors` (Connection Monitor) | ⛔ | button `disabled` |
| Icon `notifications` | ⛔ | button `disabled` |

## 3. Tester View — Top Selection Bar

| Komponen | ID | Status | Catatan |
|----------|----|--------|---------|
| Dropdown Provider | `#provider` | ✅ | List default + custom_* (dari `loadProviders`) |
| Group URL (custom hanya) | `#url-group` | ✅ | Muncul saat provider `custom` |
| Input URL | `#url` | ✅ | |
| Dropdown Model | `#model-select` | ✅ | Diisi ulang sesuai provider |
| Group model custom | `#custom-model-group` | ✅ | Muncul saat `custom` |
| Input model custom | `#model-input` | ✅ | |
| Tombol Fetch | `#fetchModelsBtn` | ✅ | Panggil `FetchModels` |
| Dropdown hasil Fetch | `#fetched-models-select` | ✅ | |
| Dropdown Load Preset | `#preset-select` | ✅ | `populatePresets` + apply |
| Tombol Save Preset | `#savePresetBtn` | ✅ | |

## 4. Tester View — Panel Kiri (Input)

| Komponen | ID | Status | Catatan |
|----------|----|--------|---------|
| System Prompt textarea | `#systemPrompt` | ✅ | Nilainya dibaca saat kirim |
| Penghitung "42 tokens" | — | ⚠ | **HARDCODED** di `main.ts:148`, tidak update real-time |
| User Prompt textarea | `#userMessage` | ✅ | |
| Tombol "Add Message" | — | ⛔ | `class="hidden"` (invisible) |
| Textarea Tools (JSON) | `#toolsJSON` | ✅ | Opsional |
| Tombol Attach File | — | ⛔ | `class="hidden"` |
| Tombol Use Template | — | ⛔ | `class="hidden"` |
| Tombol Send Request | `#sendBtn` | ✅ | |

## 5. Tester View — Area Response

| Komponen | ID | Status | Catatan |
|----------|----|--------|---------|
| Indikator status "Ready" (dot) | — | ⚠ | Statis (hardcoded text), tidak ikut state kirim/error |
| Tab Render | `markdown-view` | ✅ | `.tab` → `.resp-panel` |
| Tab Raw | `json-view` | ✅ | |
| Panel Markdown | `#markdown-view` | ✅ | render marked |
| Panel JSON | `#json-code` | ✅ | |

## 6. Tester View — Parameters Sidebar (kanan)

| Komponen | ID | Status | Catatan |
|----------|----|--------|---------|
| Input Bearer Token | `#token` | ✅ | `type=password` |
| Slider Temperature | `#temp` + `#temp-val` | ✅ | live update label |
| Input Max Tokens | `#maxTokens` | ✅ | |
| Slider Top P | `#topP` + `#topP-val` | ✅ | |
| Reasoning Effort (Low/Med/High) | — | ⛔ | `disabled`, `opacity-40` |
| Input Stop Sequences | `#stopSequences` | ✅ | 'active' badge, di-parse backend |

## 7. Footer (Metrics Strip)

| Komponen | ID | Status | Catatan |
|----------|----|--------|---------|
| Metric tokens | `#metric-tokens` | ✅ | Di-set saat request selesai |
| Metric latency | `#metric-latency` | ✅ | Di-set saat request selesai |
| Metric status | `#metric-status` | ✅ | Di-set saat request selesai |
| Link "API Docs" | — | ⛔ | `opacity-40 cursor-not-allowed` |
| Link "Support" | — | ⛔ | `opacity-40 cursor-not-allowed` |
| Link "Release Notes" | — | ⛔ | `opacity-40 cursor-not-allowed` |
| Badge versi "v1.0.0" | — | ⚠ | Hardcoded string, tidak sinkron dgn CHANGELOG/latest |

## 8. View Lain (Dashboard / Providers / History / Logs)

| View | Status | Catatan |
|------|--------|---------|
| Dashboard 4 kartu stat | ✅ | `loadDashboard` |
| Providers — daftar + editor + Add/Save/Delete | ✅ | `loadProviders`, listener lengkap |
| History — tabel 100 baris | ✅ | `loadHistory` |
| Logs — list + detail + Refresh + Clear | ✅ | `loadLogs`, `showLogDetail` |

## Ringkasan Audit

| Kategori | ✅ Fungsional | ⚠ Sebagian | ⛔ Non-fungsional |
|----------|--------------|-----------|------------------|
| Sidebar | 5 | 0 | 3 (Compare, Settings, Profile) |
| Header | 0 | 0 | 4 (Search + 3 icon) |
| Tester top bar | 10 | 0 | 0 |
| Tester panel kiri | 3 | 1 (tokens count) | 3 (Add Msg, Attach, Template) |
| Response | 4 | 1 (indikator status) | 0 |
| Parameters | 5 | 0 | 1 (Reasoning Effort) |
| Footer | 3 | 1 (badge versi) | 3 (links) |
| View lain | 4 (seluruh) | 0 | 0 |

Detail tiap item non-fungsional → lihat `feature-11-bagian-tidak-berfungsi.md`.

## Referensi Kode
- Navigasi: `main.ts:530-564`
- Loader view: `main.ts:558-561`
- Handler tombol: `main.ts:610-782`
- Provider/parameters: `main.ts:785-925`
- Send/Preset: `main.ts:953-1157`
- Startup: `main.ts:1160-1172`