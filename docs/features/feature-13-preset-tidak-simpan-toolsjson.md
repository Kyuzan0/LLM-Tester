# Feature-13: Preset Tidak Menyimpan toolsJSON

## Bagian
`frontend` + `backend` — fitur preset

## Lokasi
- `main.ts:1085-1095` — `SavePreset` mengumpulkan param, **tidak termasuk** `toolsJSON`
- Struct `Preset` di `app.go:554-564` — `tools` belum ada
- `main.ts:1127-1157` — load preset tidak mengaplikasikan tools

## Status
Fitur tidak lengkap / enhancement

## Masalah
Dari semua parameter tester yang bisa disimpan ke preset (provider, url, model, system prompt, temperature, max tokens, top P, stop sequences), **Tools (JSON) tidak ikut tersimpan**. Preset yang disimpan lalu di-load tidak mengembalikan nilai tools.

## Dampak
- User harus menyetel tools manual setiap memakai preset yang berisi tool.
- Preset tidak "utuh" sebagai snapshot parameter penuh.

## Perbaikan yang Disarankan
1. Tambah field `tools_json` ke struct `Preset` (`app.go:554-564`):
   ```go
   ToolsJSON string `json:"tools_json"`
   ```
2. `SavePreset` (`main.ts:1095`) sertakan `toolsJSONEl.value`.
3. Saat load preset (`main.ts:1152-1157`), set `toolsJSONEl.value = p.tools_json || ''`.

## Kriteria Selesai
- [ ] Preset menyertakan & mengembalikan nilai Tools JSON secara utuh.
- [ ] Load preset mengisi textarea Tools sesuai snapshot.