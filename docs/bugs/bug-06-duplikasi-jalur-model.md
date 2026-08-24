# Bug-06: Duplikasi Jalur Pemilihan Model (Custom vs Select)

## Bagian
`frontend` — Tester view

## Lokasi
- `main.ts:945-950` — `getSelectedModel()`
- `main.ts:822-863` — handler `providerEl` change

## Gejala
- Setuju, model custom (provider `custom`) diambil dari `#model-input`, sedangkan model pada provider preset/custom-tersimpan diambil dari `#model-select`.
- Ada dua jalur berbeda untuk nilai "model" tergantung nilai `providerEl`.

## Akar Masalah
```ts
function getSelectedModel(): string {
  if (providerEl.value === 'custom') {
    return modelInput.value;
  }
  return modelSelect.value;
}
```
Sementara pada kasus `custom_<id>` (custom tersimpan) nilai model ada di `modelSelect`, dan `custom<id>` (provider custom generik) di `model-input`.

## Dampak
- Konsistensi saat switch provider tidak dijamin; nilai yang tersimpan di preset (mis. berisi `custom_`) bisa menampilkan model di select yang tidak d sinked dengan `model-input`.
- Rentan salah mengambil nilai model saat toggle antar provider.

## Perbaikan yang Disarankan
- Buat satu sumber kebenaran nilai model yang di-set oleh satu fungsi `applyModel(model)` yang menangani elem mana yang tampil.
- Saat switch provider, selalu sinkronkan `#model-input` dan `#model-select`.

## Kriteria Terverifikasi
- [ ] Nilai model yang dikirim sesuai dengan model yang terlihat user.
- [ ] Toggle provider (custom ↔ tersimpan ↔ preset) tidak menghilangkan model terlbar.