# Feature-05: Kebijakan Retensi Log & History

## Bagian
`backend` — tabel `http_logs` & `history`

## Lokasi
- `app.go:364` — `GetHistory` (LIMIT 100)
- `app.go:424` — `GetHttpLogs` (LIMIT 200)
- `app.go:338` — `logHistory`
- `app.go:398` — `insertHttpLog`

## Status
Perbaikan / pemeliharaan

## Masalah
- `http_logs` menyimpan setiap request/response penuh (termasuk prompt & output) tanpa batas baris → DB membengkak.
- `history` juga tumbuh tanpa batas (hanya query yang di-limit, bukan penyimpanan).
- **Payload**: `GetHttpLogs` (`app.go:424`) mengembalikan **200 baris lengkap dengan body** (`request_body` + `response_body`) dalam satu query → bisa **mencapai MB per query**, memperlambat load view Logs dan memakai memori.

## Solusi yang Disarankan
1. **Sanitasi batch** — setelah insert, hapus baris lama melebihi limit:
   ```sql
   DELETE FROM http_logs WHERE id NOT IN (
     SELECT id FROM http_logs ORDER BY id DESC LIMIT 200
   )
   ```
   (Lakukan sekali di `insertHttpLog`, atau runtime cleanup terjadwal.)
2. Batas `history` (mis. simpan 1000).
3. Beri setting user untuk ukuran retensi (via `presets.json` atau tabel config).
4. **Endpoint list ringkas + detail by id**: pisah query menjadi:
   - `GetHttpLogs()` → daftar **tanpa body** (id, timestamp, provider, method, url, status, latency).
   - `GetHttpLogDetail(id)` → ambil body hanya untuk satu baris saat user klik detal.
   Ini memotong transfer MB menjadi kecil (bandingkan dengan `frontend/feature-*` pola two-pane).
5. Opsional: kompresi/truncate body di DB bila penyimpanan tetap perlu penuh.

## Kriteria Selesai
- [ ] Jumlah baris `http_logs`/`history` tidak melebihi nilai konfigurasi.
- [ ] Tidak ada disk bloat setelah banyak request.
- [ ] Load view Logs tidak mengangkut MB body dalam satu query (pakai list + detail by id).