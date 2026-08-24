# Security-03: XSS pada Render Markdown Response

## Bagian
`frontend` — area Response

## Lokasi (beberapa jalur interpolasi mentah ke innerHTML)
- `main.ts:1064` — `markdownView.innerHTML = await marked.parse(content);` — **jalur utama (rendering response)**
- `main.ts:1008` — `markdownView.innerHTML = '<p class="error">API Error: ${result.error}</p>'` — isi `result.error` adalah **raw response body server**, bisa jahat jika endpoint custom.
- `main.ts:677-691` — item `provider`/`model`/`status` di-interpolasi mentah ke `innerHTML` tabel History.
- `main.ts:753` — pesan exception ke `innerHTML` pada log error.
- NB: `showLogDetail` (`main.ts:771-773`) **sudah benar** pakai `textContent` — jadikan contoh pola yang benar.

## Kerentanan
Response/payload LLM di-render ke `innerHTML` langsung. `marked` sejak v5 **tidak** melakukan sanitasi (opsi `sanitize` dihapus). Konten berasal dari provider — termasuk endpoint custom yang bisa dikontrol penyerang. Prompt injection juga bisa terjadi saat model merangkum halaman web berisi instruksi berbahaya.

Input berbahaya seperti:
```html
<img src=x onerror="alert(document.cookie)">
```
akan dieksekusi dalam konteks aplikasi (WebView2).

## Dampak
- Arbitrary JS execution dalam konteks aplikasi desktop.
- Lebih berbahaya di WebView2: konteks JS punya akses ke **seluruh binding Go** (`window.go.main.App.*`), termasuk `GetProviders()` yang mengembalikan **API key plaintext**.
- Bisa mencuri key, berinteraksi dengan binder, atau mengubah UI.

## Perbaikan yang Disarankan
1. **Jalur utama** — sanitasi output sebelum render:
   ```ts
   import DOMPurify from 'dompurify';
   markdownView.innerHTML = DOMPurify.sanitize(await marked.parse(content));
   ```
2. **Semua interpolasi mentah** — ganti `innerHTML` dengan `textContent` (untuk teks murni) atau lewat `DOMPurify.sanitize` bila perlu HTML. Beri perhatian ke `main.ts:677-691` (tabel History) dan `main.ts:1008` (error path).
3. Jangan pasang raw HTML ke `innerHTML` tanpa sanitasi untuk data yang berasal dari luar (provider/network).

## Kriteria Terverifikasi
- [ ] Response bermuatan `<img onerror>`/`<script>` dirender sebagai teks, bukan dieksekusi.
- [ ] Markdown normal (header, code, list) tetap tampil benar.
- [ ] Tidak ada lagi interpolasi mentah ke `innerHTML` untuk data tak terpercaya (review seluruh `main.ts`).