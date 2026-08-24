# Bug-02: Success Rate Terpotong (Truncation)

## Bagian
`backend` — metric dashboard

## Lokasi
- `app.go:459` — struct `DashboardStats.SuccessRate int`
- `app.go:478-481` — perhitungan rate

## Gejala
- Success rate yang merupakan pecahan terpotong ke integer.
- Contoh: 99 dari 100 → `99%`, bukan `99.0%`; 1 dari 3 → `33%`, bukan `33.33%`.

## Akar Masalah
Field `success_rate` bertipe `int`:
```go
rate := int(float64(success) / float64(total) * 100)
```
Truncation melakukan pembulatan ke bawah (floor) tanpa pembulatan.

## Dampak
- Angka dashboard kurang akurat pada jumlah request kecil.
- Menyesatkan interpretasi performa.

## Perbaikan yang Disarankan
- Ubah tipe menjadi `float64` (atau simpan sebagai `float` 2 desimal).
- Frontend `main.ts:651` menampilkan `stats.success_rate + '%'` — sesuaikan format (`toFixed(1)`).

```go
type DashboardStats struct {
    SuccessRate float64 `json:"success_rate"`
    // ...
}
// ...
rate := float64(success) / float64(total) * 100.0
```

## Kriteria Terverifikasi
- [ ] Menampilkan nilai desimal (mis. `99.1%`) bukan terpotong.
- [ ] Frontend tidak `NaN` saat total = 0.