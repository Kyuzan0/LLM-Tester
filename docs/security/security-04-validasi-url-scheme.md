# Security-04: Tidak Ada Validasi Skema URL Endpoint

## Bagian
`frontend` + `backend` — endpoint input

## Lokasi
- `main.ts:964-969` — auto-fix URL custom `/v1` → `/v1/chat/completions`
- `app.go:224` — `http.NewRequestWithContext` pakai URL langsung

## Kerentanan
URL endpoint diambil dari input user / preset / provider, lalu dipakai langsung untuk HTTP request. Tidak ada validasi bahwa:
1. Skema `https://` (bukan `http://` jelas).
2. Tidak mengandung query yang membocorkan token.

## Dampak
- User bisa men-set endpoint `http://` non-encrypted → API key dikirimkan sebagai plaintext di jaringan.
- URL yang salah bisa diarahkan ke server penyerang (mis. typo domain).

## Perbaikan yang Disarankan
- Validasi scheme saat menerima URL: hanya izinkan `https://` (atau `http://localhost`/`127.0.0.1` untuk local dev).
- Parsing `url.Parse` dan konfirmasi `Scheme` + tidak ada userinfo (token).
- Opsional: peringatan saat scheme bukan https.

## Kriteria Terverifikasi
- [ ] Blok/promar peringatan saat endpoint bukan https.
- [ ] Key tidak pernah dikirim ke URL non-encrypted.