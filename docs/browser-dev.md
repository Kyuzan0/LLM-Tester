# Development di Browser (Web-based Debug untuk Agent)

Tujuan: membuat aplikasi LLM Tester dapat diakses dari browser eksternal agar
visual/agent (via Chrome DevTools / Playwright) bisa melihat UI, menekan tombol,
menangkap console/network, dan memanggil backend — yang tidak mungkin dilakukan
terhadap window WebView2.

## Menjalankan

Jalankan dari **folder root** proyek:

```bash
npm run dev        # = wails dev (Vite + binding :34115 + harness :34721)
```

## Skenario &
Port dev yang aktif saat `wails dev` berjalan:

| Port | Pemilik | Peran |
|------|---------|-------|
| `5174` | Vite (Wails dev) | Halaman frontend murni; **tidak** berisi `window.go`. |
| `34115` | Wails dev runtime | Halaman yang **disuntikkan binding** `window.go` (bisa dipanggil dari browser). |
| `34721` | HTTP harness (`app.go`/`harness.go`) | RPC fallback `fetch`, dipakai bila `window.go` tidak ada. |

## Cara 1 — Wails binding di browser (paling utama)
`wails dev` mencetak:
```
To develop in the browser and call your bound Go methods from Javascript,
navigate to: http://localhost:34115
```
Buka `http://localhost:34115` di Chrome/Edge. `window.go.main.App.*` tersedia,
backend nyata aktif. UI terisi data asli.

Verifikasi di Console:
```js
typeof window.go.main.App            // "object"
(await window.go.main.App.GetHistory()).length
```

## Cara 2 — HTTP harness (fallback saat binding tidak ada)
Jika dibuka port Vite murni (`5174`), `window.go` tidak ada. Frontend memakai
adapter `frontend/src/services/api.ts` yang otomatis memilih transport:

- WebView asli (ada `chrome.webview` / `webkit.messageHandlers`) → binder native.
- Browser eksternal, termasuk `:34115` → `fetch('http://127.0.0.1:34721/api/rpc', { method, args })`.

Harness membungkus method `App` via refleksi (`harness.go`, `callAppMethod`).
Hanya mendengarkan loopback dan tidak dikompilasi ke build produksi
(tag `production`). Nonaktifkan saat dev dengan env:
```
LLM_DISABLE_HARNESS=1
```

## Cara agent memakai
1. Pastikan `wails dev` berjalan (harness + binding aktif).
2. Buka `http://localhost:34115` via browser tools (Playwright/Chrome DevTools).
3. Klik/navigasi, baca console & network, panggil `window.go.main.App.*` untuk
   menemukan masalah.
4. Ubah kode, `wails dev` akan hot-reload; ulangi.

Tidak perlu mecoba screenshot WebView (tak bisa diakses agent).

## Catatan kunci
- `startHarnessServer` sengaja tidak diekspor, sehingga bukan binding Wails;
  server distart di `startup`.
- Produksi tidak terpengaruh: `harness.go` hanya dikompilasi tanpa tag
  `production`, dan `harness_prod.go` menggantikannya dengan fungsi kosong.