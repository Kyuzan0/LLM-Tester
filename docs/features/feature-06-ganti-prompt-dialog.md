# Feature-06: Ganti prompt()/alert()/confirm() dengan Modal Kustom

## Bagian
`frontend` — interaksi dialog

## Lokasi
- `main.ts:626` — `alert("Name required")`
- `main.ts:635,778` — `confirm(...)`
- `main.ts:874,891,913,957,979,984,985` — `alert`/`prompt`
- `main.ts:1082,1103,1106` — `prompt`/`alert`

## Status
Improvement UX

## Masalah
- `prompt()` untuk API key tidak di-mask & rentan (lihat security-05).
- `alert()`/`confirm()` bersifat blocking dan gaya browser default (tidak cocok tema UI custom).
- UI mix (Bahasa) di dalam dialog.

## Solusi yang Disarankan
Bangun komponen modal reusable:
- `ModalService.open({ title, message, inputType: 'password'|'text', actions })`
- Pakai satu overlay dengan styling Tailwind ketat sesuai tema dark app.
- Untuk konfirmasi → tombol; untuk input → `<input type=password>`.

Contoh:
```ts
const key = await ModalService.prompt('API Key', { type: 'password' });
const ok = await ModalService.confirm('Hapus provider ini?');
```

## Kriteria Selesai
- [ ] Tidak ada `prompt()`/`alert()`/`confirm()` tersisa di `main.ts`.
- [ ] Dialog konsisten dengan tema UI.