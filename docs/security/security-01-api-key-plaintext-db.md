# Security-01: API Key Plaintext pada Database

## Bagian
`backend` — tabel `providers`

## Lokasi
- `app.go:524-536` — `SaveProvider`

## Kerentanan
`providers.api_key` disimpan sebagai teks biasa tanpa enkripsi:
```go
query := `INSERT INTO providers (id, name, api_url, api_key, models) VALUES (?, ?, ?, ?, ?) ...`
```

## Dampak
- Siapa pun dengan akses ke `%APPDATA%\LLMTester\llmtester.db` dapat membaca semua API key.
- Key provider (OpenAI/Anthropic/Gemini/custom) bernilai uang/biaya — kompromi berarti biaya tak terkendali atau penyalahgunaan.

## Perbaikan yang Disarankan
1. Enkripsi key sebelum simpan, mis. AES-256-GCM, dengan kunci turunan dari sistem/secret:
   - Windows: gunakan **DPAPI** (`CryptProtectData`) — hanya dapat didekripsi oleh user yang sama.
   - Atau gunakan OS keyring (Windows Credential Manager) via binder Go.
2. Jangan pernah menyimpan plaintext; simpan nonce + ciphertext + salt.

## Kriteria Terverifikasi
- [ ] Membaca `llmtester.db` tidak memperlihatkan key dalam bentuk teks asli.
- [ ] Key tetap bisa digunakan app setelah restart (dekripsi sukses).