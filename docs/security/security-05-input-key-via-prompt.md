# Security-05: Input API Key via prompt() Browser

## Bagian
`frontend` — input API Key

## Lokasi
- `main.ts:891-892` — prompt API key saat `FetchModels`
- `main.ts:957-959` — prompt API key saat kirim request

## Kerentanan
Saat key tidak ditemukan, frontend meminta via `prompt()`:
```ts
const v = prompt(`API Key kosong. Masukkan API Key untuk ${provider}:`);
```
`prompt()`:
- Input tidak di-mask (bukan `type=password`).
- Rentan key-logger / screen-capture (WebView2 window).

## Dampak
- Key terlihat jelas di layar saat ketik.
- Ter-capture oleh keylogger/recorder lebih mudah daripada field password.

## Perbaikan yang Disarankan
- Ganti `prompt()` dengan modal kustom berisi `<input type="password">`.
- Simpan key di memori (lihat security-02) dan jangan perlihatkan di bilah.

## Kriteria Verifikasi
- [ ] Tidak ada penggunaan `prompt()` untuk key.
- [ ] Input key selalu di-mask sebagai password dalam modal.