# Feature-02: Refactor frontend/src/main.ts Menjadi Modul

## Bagian
`frontend`

## Lokasi
- `frontend/src/main.ts` (1179 baris, monolitik)

## Status
Perbaikan / pemeliharaan

## Masalah
Rendahkan satu file penampung: markup HTML (string template besar), seluruh DOM logic, view loader, event handler, dan helper digabung. Sulit di-test, di-debug, dan di-extend.

## Solusi yang Disarankan

```
frontend/src/
  main.ts            → bootstrap + navigasi saja
  views/
    tester.ts        → view Tester (param, kirim, response)
    dashboard.ts     → view Dashboard
    providers.ts     → view Providers
    history.ts       → view History
    logs.ts          → view Logs
  services/
    api.ts           → wrapper binding Wails
    preset.ts        → logic preset
  utils/
    token.ts         → resolveToken, normalizeKey, mask
    dom.ts           → helper getElement<casted>
    format.ts        → formatTokens, prettyBody, statusBadge
```

Setiap view: render + load + event listeners tersendiri. `main.ts` hanya menginisialisasi routes (data-view → loader).

## Keuntungan
- Testable (fungsi murni).
- Navigasi ditambah view baru tanpa mengubah file raksasa.
- Bug batch kecil bisa diisolasi.

## Kriteria Selesai
- [ ] `main.ts` < 200 baris (bootstrap + registrasi).
- [ ] Fungsionalitas semua view berjalan sama seperti sebelumnya.