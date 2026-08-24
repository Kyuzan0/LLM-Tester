# Bug-03: Error Scan Baris Diabaikan Tanpa Log

## Bagian
`backend` — query ke SQLite

## Lokasi
- `app.go:379-383` — `GetHistory` (pola `if err == nil { append }`)
- `app.go:438-443` — `GetHttpLogs`
- `app.go:514-520` — `GetProviders`

## Gejala
- Baris yang gagal `rows.Scan` dibuang secara diam-diam; call site tidak tahu ada data hilang.
- Tidak ada logging untuk baris corrupt/berbeda skema.

## Akar Masalah
Pola umum di ketiga fungsi:
```go
err := rows.Scan(&item.ID, ...)
if err == nil {
    history = append(history, item)
}
```
Error dioper ke `_` / tidak dicetak.

## Dampak
- Data hilang tanpa jejak saat skema DB berubah (mis. migrasi kolom).
- Debugging sulit — butuh alasan kenapa tabel tampil kosong sebagian.

## Perbaikan yang Disarankan
Catat error scan, dan pilihan: skip baris sambil `log.Printf` atau hentikan kueri.

```go
err := rows.Scan(&item.ID, ...)
if err != nil {
    log.Printf("scan row %d: %v", item.ID, err)
    continue
}
```

## Kriteria Terverifikasi
- [ ] Log menampilkan peringatan saat scan gagal, bukan diam.
- [ ] Data valid tetap ditampilkan.