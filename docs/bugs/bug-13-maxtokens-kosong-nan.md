# Bug-13: maxTokens Kosong Menghasilkan NaN

## Bagian
`frontend` — parameter Max Tokens

## Lokasi
- `main.ts:973` — `const maxTokens = parseInt(maxTokensEl.value);`

## Gejala
- Jika field "Max Tokens" dikosongkan, `parseInt('')` menghasilkan `NaN`.
- `NaN` di-encode ke JSON sebagai `null` → backend menerima `0`.
- Provider Anthropic menolak (wajib `max_tokens` > 0) dengan error yang kurang jelas.

## Akar Masalah
`parseInt` tidak menghasilkan fallback default; kosong → `NaN` → serialisasi jadi `null` → `0` di Go.

## Dampak
- Request gagal dengan error membingungkan saat Max Tokens dibiarkan kosong.
- UX buruk — tidak ada validasi di frontend.

## Perbaikan yang Disarankan
Validasi/fallback di frontend sebelum kirim:

```ts
const maxTokens = parseInt(maxTokensEl.value);
const validatedMax = Number.isFinite(maxTokens) && maxTokens > 0 ? maxTokens : 1024;
```
(atau tampilkan warning agar user mengisi nilai positif).

## Kriteria Terverifikasi
- [ ] Field Max Tokens kosong → menggunakan default atau pesan validasi.
- [ ] `NaN` tidak pernah terkirim via request.