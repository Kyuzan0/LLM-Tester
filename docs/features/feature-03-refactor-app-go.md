# Feature-03: Refactor app.go Menjadi Modul

## Bagian
`backend`

## Lokasi
- `app.go` (651 baris, monolitik)

## Status
Perbaikan / pemeliharaan

## Masalah
Semua concern (init DB, HTTP client LLM, format request per provider, CRUD provider, preset, log) berada di satu file. `SendRequest` ~170 baris dengan penggabungan format Anthropic/OpenAI.

## Solusi yang Disarankan

```
internal/
  db/           → init.go (pragmas), history_repo.go, httplog_repo.go, provider_repo.go
  llm/          → client.go (HTTP + timeout), openai.go, anthropic.go, google.go (adapter)
  preset/       → preset.go (CRUD + mutex)
  secure/       → encrypt.go (AES-GCM + DPAPI keyring)
```

`App` struct tetap sebagai facade untuk binder, setiap method mendelegasikan ke repositori/adapter.

## Keuntungan
- Separasi concern → testable dengan unit test.
- Menambah provider baru cukup tambah adapter LLM, tidak menyentuh `SendRequest`.
- Bullet option untuk menambah cache/menambah retry per adapter.

## Kriteria Selesai
- [ ] Build sukses (`go build ./...`, `go vet ./...`).
- [ ] Semua binder method lama tetap valid dengan behavior sama.