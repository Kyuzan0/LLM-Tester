# Bug-12: Kegagalan Inisialisasi Database Silent

## Bagian
`backend` — `initDB` / startup

## Lokasi
- `app.go:45` — `os.MkdirAll(dir, 0755)` — **error diabaikan**
- `app.go:48` — `sql.Open("sqlite3", dbPath)`
- `app.go:90-93` — `db.Exec(createTableQuery)` error hanya di-`log.Printf`
- Tidak ada `db.Ping()` setelah open.

## Gejala
- Jika pembuatan direktori/DB gagal (izin, disk penuh, dll), `a.db` tetap `nil`, dan **semua fitur data diam-diam mengembalikan nilai kosong** tanpa pesan ke user (History kosong, Providers kosong, dsb.).

## Akar Masalah
- `os.MkdirAll` error discart (`app.go:45`).
- `sql.Open` tidak melakukan koneksi aktual — tanpa `db.Ping()`, koneksi salah baru ketahuan saat query pertama.
- `a.db` tidak pernah divalidasi → semua method cek `if a.db == nil { return empty }` dan fail-silent.

## Dampak
- User tidak tahu kalau fitur riwayat/provider mati karena masalah disk — tampak seperti data kosong.

## Perbaikan yang Disarankan
```go
if err := os.MkdirAll(dir, 0755); err != nil {
    log.Printf("gagal buat dir: %v", err)  // jangan diabaikan
    return
}
db, err := sql.Open("sqlite3", dbPath)
if err != nil { log.Printf(...); return }
if err := db.Ping(); err != nil { log.Printf(...); return }  // pastikan koneksi valid
```
- Tambahkan indikator ke UI bila DB gagal init (mis. alert/fatal bar), bukan fail-silent.

## Kriteria Terverifikasi
- [ ] Saat simulasi gagal buat dir, ada log error yang jelas.
- [ ] Hanya saat `db.Ping()` sukses, `a.db` di-set.
- [ ] User mendapat pesan bila DB tidak tersedia (bukan kosong diam-diam).