# Bug-04: Update Provider Menghapus API Key

## Bagian
`backend` — `providers` table

## Lokasi
- `app.go:524-537` — `SaveProvider`

## Gejala
- Saat user mengedit provider dan menyimpan dengan field API key **kosong**, key lama di DB ikut tertimpa kosong.

## Akar Masalah
Upsert menimpa semua kolom, termasuk `api_key`:
```sql
INSERT INTO providers (id, name, api_url, api_key, models)
VALUES (?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  name=excluded.name, api_url=excluded.api_url,
  api_key=excluded.api_key, models=excluded.models
```
Frontend `main.ts:602-624` selalu mengirim `prov-key.value` — kosong jika field password tidak diisi ulang saat edit.

## Dampak
- Key terhapus tak sengaja → request berikutnya gagal auth.
- User harus memasukkan ulang key setiap edit provider.

## Perbaikan yang Disarankan
Pertahankan key lama bila field kosong. Salah satu opsi:

1. **Backend**: dalam query, gunakan `api_key=COALESCE(NULLIF(excluded.api_key,''), api_key)`.
2. **Frontend**: placeholder key dengan masker, dan hanya kirim key saat berubah (tandai dengan flag).

## Kriteria Terverifikasi
- [ ] Edit nama/URL provider tanpa isi key → key lama tetap bertahan.
- [ ] Isi key baru → key diperbarui.