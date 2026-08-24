# Bug-01: Tidak Ada Timeout pada HTTP Client

## Bagian
`backend` — HTTP client di `app.go`

## Lokasi
- `app.go:245` — `client := &http.Client{}` (dalam `SendRequest`)
- `app.go:311` — `client := &http.Client{}` (dalam `FetchModels`)

## Gejala
- Request ke endpoint custom yang lambat/hang akan menggantung tanpa batas.
- Tombol "Send" di frontend tetap `disabled`/`Sending...` selamanya.
- Operation tidak pernah timeout, memblok thread UI.

## Akar Masalah
`http.Client{}` dibangun tanpa set field `Timeout`. Default-nya `0` = tidak ada batas waktu.

## Dampak
- Hang permanen saat endpoint tidak respons (mis. server down, firewall block, DNS hang).
- Pengalaman buruk & aplikasi seperti "beku".

## Perbaikan yang Disarankan
Tambahkan timeout pada client, atau gunakan context timeout:

```go
client := &http.Client{ Timeout: 60 * time.Second }
```

atau kombinasikan dengan context Wails:

```go
ctx, cancel := context.WithTimeout(a.ctx, 60*time.Second)
defer cancel()
req, _ := http.NewRequestWithContext(ctx, "POST", url, ...)
```

Terapkan ke dua fungsi (`SendRequest` dan `FetchModels`).

## Kriteria Terverifikasi
- [ ] Request ke endpoint hang berhenti dalam ≤ timeout.
- [ ] Frontend dapat mengembalikan tombol ke state normal setelah error.