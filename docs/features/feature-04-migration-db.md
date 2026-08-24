# Feature-04: Migration Schema Database

## Bagian
`backend` — SQLite

## Lokasi
- `app.go:54-88` — `CREATE TABLE IF NOT EXISTS` di `initDB`

## Status
Perbaikan / pemeliharaan

## Masalah
Schema dibuat dengan `CREATE TABLE IF NOT EXISTS` tanpa kontrol versi. Ketika versi baru butuh kolom/tabel tambahan pada DB lama, statement `IF NOT EXISTS` tidak menambah kolom → query gagal di runtime (mis. kolom tak ketemu).

## Solusi yang Disarankan
Gunakan pragma versi `user_version`:

```go
db.Exec(`PRAGMA journal_mode=WAL`)
var v int
db.QueryRow(`PRAGMA user_version`).Scan(&v)
if v < 1 {
    db.Exec(`CREATE TABLE IF NOT EXISTS history (... )`)
    db.Exec(`PRAGMA user_version = 1`)
}
if v < 2 {
    db.Exec(`ALTER TABLE history ADD COLUMN duration_ms INTEGER`)
    db.Exec(`PRAGMA user_version = 2`)
}
// dst.
```

- Setiap migrasi idempoten, increment `user_version`.
- Simpan daftar migrasi sebagai slice function agar jelas urutannya.

## Keuntungan
- Upgrade versi lama lancar tanpa data ilang.
- Menambah kolom future aman.

## Kriteria Selesai
- [ ] DB lama (minor versi sebelumnya) terbuka lalu dimigrasi otomatis tanpa error.
- [ ] Baris data lama tetap utuh setelah migrasi.