# Feature-01: Hilangkan Ketergantungan CDN Runtime

## Bagian
`frontend` — asset loading

## Lokasi
- `frontend/index.html:9` — `<script src="https://cdn.tailwindcss.com...">`
- `frontend/index.html:12-13` — Google Fonts (Material Symbols, Inter, JetBrains Mono)
- `frontend/src/style.css:1` — `@import url('https://fonts.googleapis.com/...')`

## Status
Perbaikan / improvement

## Masalah
Aplikasi desktop Wails bergantung pada CDN saat runtime:
- `tailwindcss.com` — semua styling seperti jadi blank/non-styled saat offline.
- Google Fonts — fallback font saat offline (bukan crash).

## Solusi yang Disarankan
1. **Tailwind**: gunakan pipeline build lokal:
   - `npm i -D tailwindcss @tailwindcss/cli`
   - Buat CSS via build script (`tailwindcss -i ... -o dist/style.css`), tempel di `main.ts` import.
2. **Font**: unduh woff2 ke `frontend/src/assets/fonts/`, deklarasi `@font-face` lokal.
3. Pastikan `wails build` mem-bundle semua aset lokal.

## Referensi
- File aset font lama `nunito` sudah ada di `assets/fonts/` (belum dipakai) — bisa ditambah file Inter/JetBrains.

## Kriteria Selesai
- [ ] UI tetap tampil lengkap saat tidak ada internet.
- [ ] Tidak ada request eksternal di network tab saat app jalan offline.