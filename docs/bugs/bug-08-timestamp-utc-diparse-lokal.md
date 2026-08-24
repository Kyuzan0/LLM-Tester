# Bug-08: Timestamp UTC Di-parse sebagai Waktu Lokal

## Bagian
`backend` + `frontend` — timestamp `history`/`http_logs`

## Lokasi
- `app.go:57` — schema kolom `timestamp DATETIME DEFAULT CURRENT_TIMESTAMP`
- `main.ts:678` — `new Date(item.timestamp)` (history)
- `main.ts:731` — `new Date(l.timestamp)` (http logs)

## Gejala
- Waktu yang tampil di History & Logs bergeser beberapa jam (mis. di WIB +7 jam) dari waktu sebenarnya.

## Akar Masalah
SQLite `CURRENT_TIMESTAMP` menghasilkan string UTC tanpa penanda zona: `"2026-08-21 06:12:00"` (bukan ISO, tanpa `Z`). `new Date("2026-08-21 06:12:00")` — JS memparse string non-ISO sebagai **waktu lokal**, sehingga menambah offset zona lagi → hasil tampil salah.

## Dampak
- Timestamp tampil salah di seluruh history/log.
- Urutan bisa terlihat menyesatkan relatif jam sebenarnya.

## Perbaikan yang Disarankan
Pilih salah satu:

1. **Simpan UTC ber-zona**: ubah default menjadi
   ```sql
   timestamp DATETIME DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
   ```
   → hasil `2026-08-21T06:12:00.000Z` (ISO) — JS `new Date()` memparse zona dengan benar.

2. **Simpan epoch (unix)**:
   ```sql
   timestamp INTEGER DEFAULT (strftime('%s','now'))
   ```
   lalu di frontend `new Date(ts*1000)`.

3. **Frontend append Z**: `new Date(item.timestamp + 'Z')` — fix cepat tanya perubahan DB.

Catatan: kolom timestamp pada tabel `history` & `http_logs` perlu migrasi (lihat `feature-04-migration-db.md`).

## Kriteria Terverifikasi
- [ ] Waktu tampil sesuai zona lokal user (tidak bergeser offset).
- [ ] Data lama & baru konsisten.