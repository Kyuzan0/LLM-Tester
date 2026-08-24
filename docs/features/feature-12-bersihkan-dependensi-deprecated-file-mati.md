# Feature-12: Bersihkan Dependensi Deprecated & File Mati

## Bagian
`frontend` — dependency & aset tidak terpakai

## Status
Tech debt / cleanup

## Temuan

### 1. `@types/marked` deprecated
- **Lokasi**: `frontend/package.json:15` — `"@types/marked": "^5.0.2"`
- `marked@18` sudah membawa type-nya sendiri (bundled `.d.ts`). `@types/marked` adalah **stub deprecated** yang bisa bentrok dengan type resmi.
- **Fix**: hapus dari `devDependencies` dan `npm install`.

### 2. File mati / tidak direferensikan
| File | Alasan mati |
|------|-------------|
| `frontend/src/app.css` | Tidak pernah di-import di `main.ts`. CSS sisa template default Wails. |
| `frontend/src/assets/fonts/nunito-*.woff2` | Tidak direferensikan — UI pakai Inter + JetBrains Mono. |
| `frontend/src/assets/images/logo-universal.png` | Tidak dipakai di `index.html`/`main.ts`. |
| `frontend/src/style.css:1` `@import` Google Fonts | Duplikat deklarasi font (sudah di `index.html:12-13`); plus butuh internet. |
| `current_main.html` (root) | File leftover (kemungkinan UTF-16 artefak desain Stitch), isi beda dari `main.ts`. |

### 3. Lain-lain
- `go.mod:41` — komentar `replace` directive sisa pengembangan, sebaiknya dihapus.

## Referensi
- Terkait aset/bundling → `../features/feature-01-hilangkan-cdn-runtime.md`
- Struktur file stale → `../architecture/architecture-05-struktur-proyek.md`

## Kriteria Selesai
- [ ] `@types/marked` dihapus, `tsc` tetap sukses.
- [ ] File mati (`app.css`, font Nunito, logo, `current_main.html`, komentar replace) terhapus dari repo.
- [ ] Build lancar (`tsc && vite build`, `go build`).