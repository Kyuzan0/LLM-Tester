# Feature-11: Daftar Bagian yang Masih Tidak Berfungsi

## Bagian
`frontend` — komponen non-fungsional / statis

## Ringkasan
Semua komponen di bawah ini tampil di UI tetapi **tidak fungsional** (disabled, hidden, atau tidak ada event handler). Disusun per zona.

---

## 1. Sidebar

### Compare Models
- **Lokasi**: `main.ts:45-48`
- **Status**: ⛔ Disabled
- **Deskripsi**: Link "Compare" ber-opacity 50%, `cursor-not-allowed`, `onclick="return false"`, tidak punya `data-view`.
- **Yang dibutuhkan**: Implement fitur membandingkan 1 prompt ke N model side-by-side. Perlu refactor agar bisa kirim request paralel & tampilkan perbedaan response.

### Settings
- **Lokasi**: `main.ts:65-68`
- **Status**: ⛔ Disabled
- **Deskripsi**: Link "Settings" ber-opacity 50%, `cursor-not-allowed`, tanpa `data-view`.
- **Yang dibutuhkan**: Halaman settings (theme, default params, proxy config). Belum ada view placeholder di HTML.

### User Profile (zona bawah sidebar)
- **Lokasi**: `main.ts:71-79`
- **Status**: ⛔ Disabled
- **Deskripsi**: Blok avatar + nama + "Professional Suite", `opacity-50 cursor-not-allowed`.
- **Yang dibutuhkan**: Manajemen profil/workspace, atau minimal komponen interaktif.

## 2. Header (Top App Bar)

### Search Bar
- **Lokasi**: `main.ts:11-17`
- **Status**: ⛔ Disabled
- **Deskripsi**: Input `disabled`, `pointer-events-none`, `opacity-40`.
- **Catatan**: Backend `GetHistory` cuma `LIMIT 100` tanpa parameter search — perlu method baru `SearchHistory(query)`.

### Icon Prompt Tree View (`account_tree`)
- **Lokasi**: `main.ts:20-22`
- **Status**: ⛔ Disabled (`disabled` attr)

### Icon Connection Monitor (`sensors`)
- **Lokasi**: `main.ts:23-25`
- **Status**: ⛔ Disabled

### Icon Notifications
- **Lokasi**: `main.ts:26-28`
- **Status**: ⛔ Disabled. Badge "relative" disiapkan tapi tak ada badge logic.

## 3. Tester — Panel Kiri

### Tombol "Add Message"
- **Lokasi**: `main.ts:161-163`
- **Status**: ⛔ Hidden (`class="hidden"`)
- **Deskripsi**: Untuk multi-turn message; belum diimplementasi.

### Tombol Attach File
- **Lokasi**: `main.ts:175-177`
- **Status**: ⛔ Hidden

### Tombol Use Template
- **Lokasi**: `main.ts:178-180`
- **Status**: ⛔ Hidden

## 4. Tester — Parameters

### Reasoning Effort (Low/Medium/High)
- **Lokasi**: `main.ts:265-275`
- **Status**: ⛔ Disabled (`disabled` buttons, `opacity-40`)
- **Deskripsi**: Map ke `reasoning_effort` param (o1/o3 series). TODO.
- **Catatan**: Field `ChatRequest` di Go belum punya `reasoning_effort`.

## 5. Footer

### Link API Docs / Support / Release Notes
- **Lokasi**: `main.ts:465-468`
- **Status**: ⛔ Disabled (`opacity-40 cursor-not-allowed`, bukan `<a>`)
- **Deskripsi**: Semua `<span class="cursor-not-allowed">`, tanpa navigasi.

## 6. Komponen Statis (bukan disabled tapi tidak hidup)

### Penghitung Token System Prompt "42 tokens"
- **Lokasi**: `main.ts:148`
- **Status**: ⚠ Hardcoded string "42 tokens", tidak di-update saat user mengetik/merubah prompt.
- **Saran**: Hitung token real-time (estimasi) atau hapus.

### Indikator Status Response "Ready"
- **Lokasi**: `main.ts:198`
- **Status**: ⚠ Text "● Ready" statis; tidak berubah jadi "Sending", "Error", dsb. (Padahal ada logika status phone di metric strip footer).
- **Saran**: Sinkronkan dengan state request (Sending/Ready/Error).

### Badge Versi "v1.0.0"
- **Lokasi**: `main.ts:469`
- **Status**: ⚠ Hardcoded; tidak sinkron dgn CHANGELOG terakhir (yang sudah pernah rilis 1.1.0).

---

## Ringkasan Non-Fungsional

| Zona | Jumlah item non-fungsional |
|------|---------------------------|
| Sidebar | 3 |
| Header | 4 |
| Tester panel kiri | 3 |
| Parameters | 1 |
| Footer links | 3 |
| **TOTAL non-fungsional** | **14** |

| Komponen statis (hardcoded) | Jumlah |
|------------------------------|--------|
| Token count System Prompt | 1 |
| Indikator status Ready | 1 |
| Badge versi | 1 |
| **TOTAL statis** | **3** |

## Prioritas Rekomendasi
- Non-fungsional yang paling berdampak: **Compare** & **Settings** (janji navbar paling terlihat).
- Statis yang menyesatkan: **badge versi** (klaim 1.0.0 padahal CHANGELOG sudah 1.1.0) dan **token count** (angka fiktif).
- Non-fungsional minor yang mungkin diburu setelah refactor: Add Message, Attach file, Template.

## Referensi
- Roadmap lengkap → `../recommendations/roadmap-prioritas.md`
- Todo list fitur → `../features/feature-08-fitur-todo-roadmap.md`