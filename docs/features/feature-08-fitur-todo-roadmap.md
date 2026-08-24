# Feature-08: Fitur yang Masih TODO (Roadmap)

## Bagian
`frontend` — fitur direncanakan

## Status
Fitur masa depan (belum dimplementasi)

## Referensi di Kode
- `main.ts:11,18-20` — header: search prompt, prompt tree view, connection monitor, notifications
- `main.ts:45-48,65-68` — sidebar: Compare Models, Settings
- `main.ts:161-182` — tombol Add Message / Attach file / Use template (hidden)
- `main.ts:264-275` — Reasoning Effort (o1/o3), disabled

## Daftar Fitur yang Akan Datang

| Fitur | Lokasi TODO | Prioritas |
|-------|-------------|-----------|
| Search prompt history | header input disabled | P3 |
| Prompt Tree View | icon account_tree | P3 |
| Connection Monitor | icon sensors | P3 |
| Notifications | icon notifications | P3 |
| Compare Models | sidebar (side-by-side) | P3 |
| App Settings (theme, proxy, default params) | sidebar | P3 |
| Reasoning Effort (o1/o3) | parameter disabled | P3 |
| Add Message (multi-turn) | tombol hidden | P2 |
| Attach file / Use template | tombol hidden | P3 |

## Catatan Implementasi
- Search history butuh method backend baru (`SearchHistory(query)`) — sekarang `GetHistory` cuma LIMIT 100 tanpa filter.
- Compare butuh refactor agar bisa kirim 1 prompt ke N provider paralel.
- Reasoning Effort perlu kolom baru di `ChatRequest` dan maps ke param `reasoning_effort`/variasi per model.

## Kriteria Selesai
- [ ] Menambahkan entri `## [X.Y.Z]` di CHANGELOG saat tiap fitur rilis.