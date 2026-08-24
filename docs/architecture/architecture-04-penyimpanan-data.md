# Architecture-04: Penyimpanan Data

## Bagian
`data` — SQLite + JSON

## Ringkasan
Dua mekanisme penyimpanan:
1. **SQLite** — `llmtester.db`
2. **JSON** — `presets.json`

Keduanya di *user config dir* OS: `os.UserConfigDir()` + `/LLMTester/` → Windows: `%APPDATA%\LLMTester\`.

## Database SQLite
Dibuat `initDB()` (`app.go:38`), `CREATE TABLE IF NOT EXISTS` — tanpa migration engine.

### Tabel `history`
Riwayat request. Kolom: id, timestamp, provider, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, status, error.
Fungsi: `logHistory`, `GetHistory` (LIMIT 100).

### Tabel `providers`
Provider custom. Kolom: id (PK, `prov_<ts>`), name, api_url, api_key, models.
Fungsi: `GetProviders`, `SaveProvider` (upsert), `DeleteProvider`.

### Tabel `http_logs`
Capture request/response penuh. Kolom: id, timestamp, provider, method, url, status_code, latency_ms, request_headers, request_body, response_body.
Fungsi: `insertHttpLog`, `GetHttpLogs` (LIMIT 200), `ClearHttpLogs`.

## File `presets.json`
Array `Preset`: name, provider, url, model, system_prompt, temperature, max_tokens, top_p, stop_sequences.
Bukan di DB — file JSON.
Fungsi: `SavePreset`, `LoadPresets`, `DeletePreset`.

## Kekuatan
- Schema sederhana, mudah dipahami untuk skala kecil.
- Header token di-mask di `http_logs`.

## Temuan (link detail)
| Jenis | Item | Detail |
|-------|------|--------|
| Key plaintext DB | `providers.api_key` | `security-01-api-key-plaintext-db.md` |
| Sudah sync pemblokiran | `presets.json` read-modify-write | `bug-05-presets-race-condition.md` |
| Update key terhapus | upsert timpa key | `bug-04-update-provider-hapus-key.md` |
| No migration | `IF NOT EXISTS` | `feature-04-migration-db.md` |
| Retensi log | tak ada batas | `feature-05-reten-logs.md` |
| PRAGMA | tak ada WAL/busy | `feature-09-prasma-sqlite-wal.md` |
| Data sensitif | prompt + response disimpan | `security-06-http-logs-data-sensitif.md` |
| Error scan | rows scan diabaikan | `bug-03-error-scan-diabaikan.md` |

## Rekomendasi
- PRAGMA WAL + retensi.
- Enkripsi key + pertahankan key lama pada update.
- Migration `user_version`.
- Lock presets.