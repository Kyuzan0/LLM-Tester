# Feature-07: Standarisasi Bahasa UI

## Bagian
`frontend` — text UI

## Lokasi
Campuran di seluruh `main.ts`:
- Indonesia: `"Ketik model custom"`, `"Pilih Model"`, `"wajib diisi"`, `"Silakan masukkan API Key"`, `"Nama preset:"`, `"Hapus semua HTTP logs?"`, dll.
- Inggris: `"Send Request"`, `"Load Preset"`, `"URList custom provider"`, `"Loading..."`, dll.
- Campur dalam satu kalimat juga (mis. label "API URL" + placeholder english + error Indonesian).

## Status
Improvement (kualitas)

## Masalah
Pengalaman pengguna tidak konsisten/inconsistent.

## Solusi yang Disarankan
1. Pilih 1 bahasa utama (rekomendasi: **Indonesia**, sesuai basis pengguna dan error yang sudah dominan Indonesia).
2. Pindahkan semua string user-facing ke modul `i18n.ts`/dictionary.
3. Class nama / keyword teknis (provider, model) tetap tetap.
4. Default tempat menampilkan `(empty)` belum konsisten — samakan formatter.

## Kriteria Selesai
- [ ] Tidak ada string UI campur tanpa standar (semua lewat dictionary).
- [ ] Konsisten antara view & dialog.