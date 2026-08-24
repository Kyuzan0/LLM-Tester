# Bug-05: Race Condition pada presets.json

## Bagian
`backend` — preset management

## Lokasi
- `app.go:579-612` — `SavePreset`
- `app.go:631-650` — `DeletePreset`

## Gejala
- Dua panggilan concurrent (mis. double-click Save, atau Save + Delete cepat) dapat menimpa data preset.

## Akar Masalah
Operasi **baca-seluruh → modifikasi → tulis-seluruh** pada file `presets.json` tanpa lock (mutex) atau atomic write:

```go
data, _ := os.ReadFile(path)
json.Unmarshal(data, &presets)
// ... modify slice ...
os.WriteFile(path, jsonData, 0644)
```

## Dampak
- Preset hilang / sebagian tertimpa ketika dua operasi menulis bersamaan (read-modify-write race).
- File bisa korup jika proses crash di tengah write (tulis non-atomic).

## Perbaikan yang Disarankan
1. Tambahkan `sync.Mutex` (`a.presetMu`) yang melindungi baca-tulis.
2. Gunakan atomic write (tulis ke file temp lalu `os.Rename`).
3. Atau pindahkan preset ke tabel SQLite yang lebih aman.

## Kriteria Terverifikasi
- [ ] 2 panggilan paralel (Simulate via goroutine / double tap) tidak kehilangan data.
- [ ] File utuh setelah crash simulasi (atomic rename).