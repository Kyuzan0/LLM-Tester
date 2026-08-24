# Bug-14: Tools JSON Format Anthropic Tidak Dikonversi

## Bagian
`backend` — payload tools

## Lokasi
- `app.go:179` — `Tools: rawTools` dikirim mentah untuk format Anthropic
- `main.ts:170` — input Tools JSON (format OpenAI)

## Gejala
- Saat user memasukkan tools dalam format OpenAI di textarea (`[{ "type":"function", "function":{ "name":"get_weather", "parameters": {...} } }]`) dan menggunakannya pada provider **Anthropic**, request gagal `HTTP 400`.
- Backend meneruskan tools mentah apa adanya (`main.ts:170` → `toolsJSON` → `app.go:139-181`) tanpa konversi format.

## Akar Masalah
- OpenAI-format: schema parameter di `function.parameters`.
- Anthropic-format: schema di top-level `input_schema` per tool, tanpa deduksi `function`:
  ```json
  [{ "name": "get_weather", "description": "...", "input_schema": {...} }]
  ```
Backend tidak melakukan transformasi antara dua format.

## Dampak
- Penggunaan fitur "tools" pada provider Anthropic selalu error bila memakai input format OpenAI.
- Tidak ada peringatan/konversi di UI.

## Perbaikan yang Disarankan
1. **Konversi otomatis di backend**: saat provider `anthropic`, transformasi `{type:function,function:{name,description,parameters}}` → `{name,description,input_schema:parameters}`.
2. Atau **validasi/sembunyikan field tools** untuk provider yang tidak didukung, dengan pesan jelas.
3. Tambahkan contoh format sesuai provider pada placeholder textarea.

## Kriteria Terverifikasi
- [ ] Tools OpenAI-format diterima tanpa error pada provider Anthropic (setelah transformasi).
- [ ] Tidak ada request 400 akibat mismatch format tools.