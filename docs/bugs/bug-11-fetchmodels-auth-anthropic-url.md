# Bug-11: FetchModels Tidak Mendukung Auth Anthropic & Derivas URL Rapuh

## Bagian
`backend` + `frontend` — `FetchModels`

## Lokasi
- `app.go:302-309` — `FetchModels` selalu set `Authorization: Bearer`
- `main.ts:883-886` — derivasi URL models di frontend

## Gejala / Masalah
1. **Auth**: `FetchModels` selalu mengirim `Authorization: Bearer <token>` (`app.go:304-307`). Endpoint bergaya Anthropic butuh header `x-api-key` + `anthropic-version`, jadi fetch model untuk provider Anthropic akan gagal auth.

2. **Derivasi URL**: frontend (`main.ts:883-885`) hanya mengganti `/chat/completions` → `/models`, atau append `/models`:
   ```ts
   let modelsUrl = urlEl.value.replace('/chat/completions', '/models');
   if (modelsUrl === urlEl.value && !modelsUrl.endsWith('/models')) {
     modelsUrl = modelsUrl.endsWith('/') ? modelsUrl + 'models' : modelsUrl + '/models';
   }
   ```
   Pola ini tidak menangani base URL lain (mis. path sudah `/v1/messages` Anthropic, atau URL tanpa suffix standar).

## Dampak
- Fetch model gagal untuk provider non-Bearer/auth Anthropic.
- URL derive bisa salah untuk struktur endpoint custom.

## Perbaikan yang Disarankan
- Di backend `FetchModels`, tambahkan param/branch provider: jika `anthropic`, set `x-api-key` + `anthropic-version`.
- Di frontend, jadikan logika kodari URL lebih fleksibel (tentukan dari `provider`/base, bukan replace string saja), atau simpan `models_url` eksplisit di konfigurasi provider.

## Kriteria Terverifikasi
- [ ] Fetch model untuk provider Anthropic berhasil (header benar).
- [ ] Derivas URL benar untuk berbagai varian base URL custom (paling tidak OpenAI & Anthropic).