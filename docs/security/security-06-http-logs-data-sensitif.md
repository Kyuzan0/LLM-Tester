# Security-06: http_logs Menyimpan Data Sensitif Penuh

## Bagian
`backend` — tabel `http_logs`

## Lokasi
- `app.go:398-407` — `insertHttpLog`
- Schema `http_logs` di `app.go:76-88`

## Kerentanan
Tabel menyimpan:
- `request_body` — berisi **prompt pengguna** (bisa data bisnis/rahasia).
- `response_body` — output LLM.
- `url` — endpoint (mungkin berisi query/token).
- Semua tanpa batas jumlah baris.

`request_headers` sudah di-mask untuk key token (aman), tapi konten request/response sensitif tetap plaintext di disk.

## Dampak
- Data pengguna tersimpan permanen di DB tanpa retensi/limit.
- Jika DB bocor, seluruh prompt + output terbaca.

## Perbaikan yang Disarankan
1. Batasi/rotasi jumlah baris (`http_logs` — mis. simpan N terakhir, hapus lebih lama).
2. Opsional: enkripsi kolom sensitif, atau simpan hanya ringkasan (mis. hanya status code, latency).
3. Beri toggle "capture log" yang bisa dimatikan user.

## Kriteria Verifikasi
- [ ] Terdapat batas retensi diterapkan.
- [ ] Data prompt dapat di-purging sesuai setting user.