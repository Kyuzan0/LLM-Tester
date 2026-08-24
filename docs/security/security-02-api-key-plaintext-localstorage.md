# Security-02: API Key Plaintext pada localStorage

## Bagian
`frontend` — status penyimpanan key

## Lokasi
- `main.ts:814` — set `localStorage['apikey_<provider>']`
- `main.ts:829` — set `apikey_custom`
- `main.ts:853` — set `apikey_<provider>`
- `main.ts:892,959,961` — set pada prompt/fetch

## Kerentanan
API key disimpan plaintext di `localStorage` WebView2:
```ts
localStorage.setItem('apikey_' + providerVal, t);
```

## Dampak
- Storage browser lokal tidak dienkripsi; mudah dibaca dari disk oleh tool/pengguna lain.
- Key ikut tercopy bersama data WebView pengguna.
- Tanpa expiry/session-bound, key bertahan permanen.

## Perbaikan yang Disarankan
1. Simpan key di memori saja (variabel JS) selama sesi; jangan persist ke disk.
2. Atau minta key dari backend via binder yang membaca key aman (DB terenkripsi / OS keyring).
3. Jika harus di localStorage: usahakan sesi dan clear bila logout.

## Kriteria Terverifikasi
- [ ] Tidak ada `api_key` terbaca plaintext pada `localStorage` setelah fitur diterapkan.
- [ ] Key tetap tersedia saat session aktif untuk kirim request.