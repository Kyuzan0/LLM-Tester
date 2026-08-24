# Feature-09: Tambahkan SQLite PRAGMA (WAL & Busy Timeout)

## Bagian
`backend` — inisialisasi SQLite

## Lokasi
- `app.go:38-95` — `initDB`

## Status
Perbaikan / pemeliharaan

## Masalah
DB dibuka tanpa pragma khusus. Pada kondisi:
- Akses baca+tulis bersamaan (dashboard load saat log masuk),
- write dari beberapa event,
SQLite default dapat mengembalikan `database is locked` atau lambat.

## Solusi yang Disarankan
Saat membuka koneksi, jalankan:
```go
db, _ := sql.Open("sqlite3", dbPath)
db.SetMaxOpenConns(1)          // hindari multi-goroutine race di SQLite file
db.Exec(`PRAGMA journal_mode=WAL;`)
db.Exec(`PRAGMA busy_timeout=5000;`)
db.Exec(`PRAGMA synchronous=NORMAL;`)
```

- `journal_mode=WAL` — memungkinkan pembaca bersamaan dengan penulis, tulis lebih cepat.
- `busy_timeout` — menunggu saat lock daripada langsung error.
- `SetMaxOpenConns(1)` — menghindari "SQLite database is locked" karena mattn/go-sqlite3 perlu akses serial cukup.

## Kriteria Selesai
- [ ] Tidak ada error `database is locked` saat aktivitas tinggi.
- [ ] Akses dashboard + kirim request bersamaan tidak crash.