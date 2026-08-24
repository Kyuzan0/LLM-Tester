# Architecture-05: Struktur Proyek

## Bagian
Keseluruhan repo

## Layout

```
LLM Tester/
├── app.go                    Backend utama (651 baris)
├── main.go                   Bootstrap Wails
├── go.mod / go.sum           Dependensi Go
├── wails.json                Konfigurasi build Wails
├── CHANGELOG.md              Catatan versi
├── README.md                 Dokumentasi
├── AGENTS.md                 Instruksi workspace agent
├── current_main.html         ⚠ STALE fragment HTML (196 baris)
├── .gitignore                build/bin, node_modules, frontend/dist
│
├── frontend/
│   ├── index.html            Shell + Tailwind config + font CDN
│   ├── package.json          deps: marked; dev: typescript, vite
│   ├── tsconfig.json         TS strict
│   └── src/
│       ├── main.ts           Semua UI + logika (1179 baris)
│       ├── style.css         Style kustom + markdown
│       ├── app.css           ⚠ STALE, tak dipakai
│       ├── vite-env.d.ts
│       └── assets/fonts, images
│
├── wailsjs/                  Generated binder (JANGAN edit)
│   ├── go/main/App.d.ts|.js
│   ├── models.ts
│   └── runtime/
│
├── build/                    Aset build Wails
├── docs/                     Dokumentasi analisis
│   ├── bugs/                 bug-01..bug-06
│   ├── security/             security-01..security-06
│   ├── features/             feature-01..feature-09
│   ├── architecture/         architecture-01..architecture-06
│   └── recommendations/      roadmap-prioritas
│
└── stitch_screens/           Design mockups (UI referensi)
```

## Aset Tidak Terpakai / Stale

| File | Status | Keterangan |
|------|--------|------------|
| `current_main.html` | ⚠ STALE | Fragment lama view-tester (196 baris), beda isi dari `main.ts`. Artefak refactor manual. |
| `frontend/src/app.css` | ⚠ STALE | CSS template Wails default (`#logo`, `.input-box`) — elemen tak ada. Tidak di-import. |
| `frontend/src/assets/fonts/nunito-*.woff2` | ⚠ TIDAK DIPAKAI | UI pakai Inter + JetBrains (dari CDN). |
| `frontend/src/assets/images/logo-universal.png` | ⚠ TIDAK DIPAKAI | Logo tak direferensikan. |

## Build & Dependensi
- Frontend build: `tsc && vite build` (`package.json`).
- `tsconfig strict: true` + `noUnusedLocals` + `noUnusedParameters` → variabel unused gagal build.
- `go.mod` `go 1.25.0` — butuh toolchain ≥ 1.25.
- Mode dev: `wails dev` (dari root). Build binary: `wails build`. Test: `go test ./...` (saat ini tanpa test).