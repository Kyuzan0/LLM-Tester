# Bug-10: Layout Workspace Blur Saat Pertama Load (display block vs flex)

## Bagian
`frontend` — CSS `.view` dan navigasi

## Lokasi
- `frontend/src/style.css:6-12` — `.view { display:none } .view.active { display:block }`
- `main.ts:552-555` — navigasi mengeset `targetView.style.display = 'flex'`

## Gejala
- Saat app pertama dibuka (view Tester ditandai `active` di HTML), `.view.active { display:block }` berlaku.
- Dalam mode `block`, skeletal `.flex-1` pada workspace tidak bekerja → tinggi panel mengikuti konten, bukan viewport.
- Karena `body overflow-hidden` (`index.html:124`), konten berlebihan bisa **meluber terpotong / tidak scroll**.

## Akar Masalah
Kontra antara CSS `.view.active { display:block }` (upstream/awal) vs JS navigasi yang mengeset `display:flex` (`main.ts:554`), plus semua view memang `flex-col`.

## Dampak
- Potensi konten terpotong/overflow pada load awal, sampai user melakukan navigasi pertama (yang memicu `display:flex`).

## Perbaikan yang Disarankan
Jadikan `.view.active` sebagai `flex` agar konsisten dengan seluruh markup:

```css
.view.active { display: flex; }
```
(Lihat semua view menggunakan `flex-col h-full w-full`.)

## Kriteria Verifikasi
- [ ] Pada load pertama, panel kiri/kanan mengisi tinggi viewport (bukan mengikuti isi).
- [ ] Konten panjang bisa discroll, tidak terpotong.
- [ ] Verifikasi visual pada `wails dev`.