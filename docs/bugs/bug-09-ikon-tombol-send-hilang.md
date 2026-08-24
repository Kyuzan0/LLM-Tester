# Bug-09: Ikon Tombol Send Hilang Setelah Request Pertama

## Bagian
`frontend` — tombol Send

## Lokasi
- `main.ts:989-990` — set `sendBtn.innerText = 'Sending...'`
- `main.ts:1075-1076` — `finally` kembalikan `innerText = 'Send Request'`

## Gejala
- Setelah request selesai, ikon panah (`<span class="material-symbols-outlined">send</span>`) di tombol Send **hilang permanen**.

## Akar Masalah
`innerText` menimpa seluruh isi button (termasuk elemen ikon `<span>`). Saat selesai, `finally` mengatur ulang hanya dengan teks `'Send Request'` — tanpa mengembalikan ikon.

```ts
sendBtn.innerText = 'Sending...';          // ikon <span> dihapus
// ...
} finally {
  sendBtn.innerText = 'Send Request';       // cost: ikon tidak kembali
}
```

## Dampak
- Tampilan tombol berubah setelah penggunaan pertama (ikon hilang).
- Inkonsisten dengan tombol lain (mis. Save Preset yang sudah benar mem-balikkan `innerHTML`).

## Perbaikan yang Disarankan
Samakan pola dengan `savePresetBtn` — gunakan `innerHTML` untuk state loading & restore:

```ts
sendBtn.innerHTML = 'Sending...';
// ...
sendBtn.innerHTML = 'Send Request <span class="material-symbols-outlined" style="font-size:16px">send</span>';
```

## Kriteria Terverifikasi
- [ ] Setelah request selesai, ikon panah muncul kembali di tombol Send.
- [ ] State "Sending..." mempertahankan layout tombol yang sama.