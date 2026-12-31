# Changelog

Semua perubahan yang signifikan pada proyek ini akan didokumentasikan pada file ini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
dan proyek ini menganut [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.12.0] - 2026-12-30

### Added
- **Rilis Otomatis**: GitHub Actions menguji dan membangun aplikasi di setiap push dan pull request. Bila versi teratas di `CHANGELOG.md` belum pernah dirilis, GitHub Release dibuat otomatis dari branch `main`.
- **Installer Windows** (`llm_tester_vX.Y.Z_setup.exe`) selain exe portable, beserta `SHA256SUMS.txt`.
- Properti file exe kini memuat nama aplikasi dan versi yang benar.

### Changed
- Nomor versi di seluruh aplikasi kini berasal dari `CHANGELOG.md`, tidak lagi ditulis manual.

## [1.11.0] - 2026-12-30

### Added
- **Set Ikon Sendiri**: 45 ikon SVG bergaya seragam di `frontend/src/assets/icons`, dipakai di menu, tombol, judul bagian, metrik, dan status.
- **Status Berikon**: Tester, Compare, History, dan Logs membedakan berhasil, gagal, berjalan, dan dibatalkan lewat bentuk ikon, tidak hanya warna.
- **Tampilan Kosong yang Jelas** untuk Providers, History, Logs, dan Response, lengkap dengan petunjuk langkah berikutnya.
- **Dialog Hapus** kini memakai tombol merah, dan fokus awalnya di "Batal".

### Changed
- **Tampilan Tanpa Internet**: Tailwind, font, dan ikon kini ditanam di aplikasi, tidak lagi diunduh dari CDN.
- **Kartu Provider** menampilkan inisial, jumlah model, dan apakah API key tersimpan.
- **Ikon Aplikasi**: Tepi putih di luar kotak ikon dihapus agar bersih di taskbar.
- Teks merah dan tombol biru muda dibuat lebih kontras, dan fokus keyboard terlihat jelas.

### Fixed
- **Tampilan Rusak Saat Offline**: Ikon tidak lagi berubah menjadi tulisan dan tata letak tidak lagi hilang.
- **"42 tokens"** di System Prompt adalah teks tetap; diganti jumlah karakter sebenarnya.
- **Status "Ready" di Response** kini mengikuti status request, bukan teks tetap.
- Tombol History, Logs, dan hapus preset kembali ke label semula setelah dipakai.

### Security
- Aplikasi tidak lagi menjalankan skrip dari server luar (Tailwind CDN) di jendela yang memegang API key.

## [1.10.0] - 2026-12-30

### Added
- **Penyesuaian Parameter Otomatis**: Bila model menolak `temperature`, `top_p`, `max_tokens`, atau `stream_options`, request disesuaikan dan diulang, lalu parameter pengguna yang tidak dikirim diberitahukan di UI. Penyesuaian dibaca dari pesan error provider, bukan daftar nama model, dan diingat selama aplikasi berjalan.
- **Tombol Stop di Compare**: Membatalkan request yang sedang berjalan. Menutup panel, mengganti model, dan Clear juga membatalkan request panel tersebut.
- **Hapus API Key Provider**: Mengosongkan API key di form provider kini menghapus key tersimpan.

### Changed
- **Biaya Compare** memakai harga dari endpoint `/models` provider (mis. OpenRouter). Bila harga tidak tersedia, ditampilkan `—`, bukan `$0.0000`. Tabel harga bawaan dihapus.
- **Metrik**: Latensi dihitung sampai respons selesai diterima, dan tok/s hanya menghitung token keluaran. Angkanya bisa berbeda dari versi sebelumnya.
- `top_p` bernilai 1 (default) tidak lagi dikirim.
- Compare kini meminta konfirmasi untuk URL tanpa HTTPS, sama seperti Tester.

### Fixed
- **Error di Tengah Stream** tidak lagi dicatat sebagai SUCCESS.
- **Server Tanpa Dukungan Streaming**: Balasan JSON utuh kini ditampilkan di Compare.
- **Jawaban Anthropic Terpotong** karena batas token kini ditandai.
- **Endpoint Tanpa API Key** (mis. Ollama) bisa dipakai di Tester.
- **Riwayat Compare**: Giliran yang gagal tidak lagi ikut terkirim di giliran berikutnya, dan potongan stream lama tidak masuk ke percakapan baru. Prompt dikembalikan bila semua panel gagal.
- **Preset Rusak**: `presets.json` yang rusak dilaporkan dan dicadangkan, bukan ditimpa.
- **Migrasi Database Terputus** kini bisa dilanjutkan dan dijalankan dalam transaksi.
- **Status Tester** tidak lagi tertahan di "Fetching..." saat respons bukan JSON atau batas putaran tool tercapai.
- **Tool Calling Anthropic**: Tool tanpa argumen, tool paralel, dan teks sebelum tool call dikirim ulang dengan benar.
- **Tool Contoh**: Cuaca menerima `location`/`celsius`/`fahrenheit`; kalkulator menangani `1,000`, `.5`, dan `2^-1`.

## [1.9.0] - 2026-12-30

### Added
- **Daftar Model Langsung dari Provider**: Model OpenAI, Anthropic, dan Gemini tidak lagi di-hardcode. Daftar diambil dari endpoint `/models` masing-masing provider saat API key diisi (sekali per sesi) atau lewat tombol refresh di Tester dan Compare, lalu disimpan agar tersedia saat aplikasi dibuka kembali. Provider kustom juga bisa di-refresh; daftar pilihan pengguna tetap dipertahankan.
- **Model Terakhir Diingat** per provider.

### Changed
- **API Key per Provider**: Key yang diketik berlaku hanya untuk provider yang sedang dipilih. Compare meminta key provider bawaan yang belum diisi.
- **URL Preset**: Preset mengikuti URL provider yang tersimpan sekarang. Preset dengan provider yang sudah dihapus dimuat sebagai Custom Provider.

### Fixed
- **Provider Tester Berubah Sendiri**: Membuka halaman Providers tidak lagi mengembalikan pilihan ke OpenAI.
- **Provider Kustom Format Anthropic**: Base URL `/v1` kini menjadi `/v1/messages`, Fetch Models memakai `/v1/models`, dan jawabannya tampil di Tester.
- **Model yang Diketik Diabaikan** setelah memuat preset untuk provider tanpa daftar model.
- **Hapus Preset**: Kegagalan dari backend kini benar-benar ditampilkan di UI.

### Security
- **API Key Terkirim ke Provider Lain**: Compare, Custom Provider, dan pemuatan preset tidak lagi memakai key milik provider lain.

## [1.8.0] - 2026-12-30

### Added
- **Opsi Export Rahasia**: Checkbox "Sertakan API key dan nilai custom header" pada Export Data.

### Changed
- **Export Tanpa API Key secara Default**: File backup tidak lagi memuat API key dan nilai custom header kecuali opsi di atas dicentang. Import file tersebut mempertahankan rahasia provider yang sudah tersimpan.

### Fixed
- **Import Tidak Memulihkan Preset**: Preset kini benar-benar dipulihkan, termasuk dari file backup versi lama, dan jumlah entri yang gagal dilaporkan.
- **Pengaturan Compare di Backup**: Export kini menyimpan System Prompt dan Max Tokens milik Compare, bukan Default Parameters. Nilai keliru di backup lama diabaikan.
- **"Hapus Semua Data" Tidak Tuntas**: Preset dan API key peninggalan versi lama kini ikut terhapus, proses tidak lagi berhenti saat tidak ada provider, dan kegagalan ditampilkan.
- **Hapus Preset**: Kegagalan menulis file preset kini dilaporkan, bukan dianggap sukses.

### Security
- **Vite dan source-map-js** (alat dev) diperbarui untuk menutup advisory tingkat *critical* dan *high*.

## [1.7.1] - 2026-12-30

### Fixed
- **Custom Headers Provider Tidak Terkirim**: Header kustom kini benar-benar dikirim pada `SendRequest`, `FetchModels`, dan streaming Compare. Sebelumnya header dicari memakai nama tampilan provider, bukan ID-nya, sehingga selalu kosong.
- **Aplikasi Desktop Memakai Harness HTTP**: Deteksi WebView asli kini memeriksa jembatan `chrome.webview`/`webkit.messageHandlers`, bukan `navigator.userAgent` yang tidak pernah memuat "wails". Aplikasi desktop kini memakai binding native Wails.
- **API Key Hilang saat Keyring Gagal Dibaca**: Kunci enkripsi di keyring OS tidak lagi ditimpa kunci baru ketika keyring gagal dibaca. Dekripsi mencoba kunci keyring dan kunci file fallback, dan key yang belum bisa dibuka ditampilkan kosong (nilai di DB tetap utuh).
- **Kegagalan Simpan Provider**: Form provider dan Import kini melaporkan kegagalan penyimpanan, tidak lagi tampak berhasil.

### Security
- **Harness Dihapus dari Build Produksi**: Endpoint loopback `127.0.0.1:34721`, yang dapat mengembalikan API key terdekripsi ke proses lokal lain, kini hanya ada di mode dev.
- **API Key Tidak Pernah Disimpan Plaintext**: Penyimpanan provider dibatalkan bila enkripsi gagal; sebelumnya key disimpan apa adanya.
- **XSS pada Teks Dinamis**: Nama preset, provider/model di daftar log, dan skema tools kini di-escape sebelum dirender.
- **DOMPurify** diperbarui untuk menutup advisory tingkat *high*.

## [1.7.0] - 2026-08-24

### Added
- **Menu Select Preset Flyout**: Mengembalikan tampilan submenu Select Preset ke posisi samping kiri (`flyout`) seperti semula dengan perbaikan stabilitas (jembatan transparan tanpa gap padding + timeout debounce 250ms dan toggle klik) sehingga submenu tidak lagi hilang/menutup sendiri saat kursor mouse bergerak ke samping.
- **Model Picker Modal di Provider (gaya Kilo Code)**: Tombol "Fetch Models" diganti "+ Add Model" yang membuka modal terpisah — daftar model hasil endpoint dengan pencarian, Select all/Deselect all, penghitung "N models found", dan konfirmasi batch "Add N model(s)" + Cancel. Pilihan hanya di-commit ke form saat Add ditekan.
- **Kartu Model (gaya Kilo Code)**: Setiap model ditampilkan sebagai kartu baris terpisah dengan field ID, Name, toggle Reasoning/Image, dan tombol Delete. Data tersimpan sebagai JSON array di kolom `models` DB (migrasi v5 mental path dari comma-separated lama). Sedangkan "Toggle reasoning for all" / "Toggle image for all" mengatur semua model sekaligus.
- **Manual Add Model**: Input "atau ketik ID model..." + tombol Add untuk menambah model tanpa fetch endpoint. Dedup otomatis berdasarkan ID case-insensitive.
- **Custom Headers Provider**: Section "Headers (optional)" berisi pasangan key-value (+ Add header / hapus per baris) pada form provider. Tersimpan sebagai JSON di kolom `headers` (migrasi DB v4) dan diterapkan backend pada semua request provider custom (SendRequest, FetchModels, streaming) setelah auth standar sehingga bisa meng-override Authorization; nilai termask di http_logs.
- **Pencarian Model di Provider**: Menambahkan kotak pencarian pada daftar checkbox model (hasil Fetch Models) untuk memfilter model secara cepat tanpa menghapus pilihan yang sudah dicentang.
- **Metrik tok/s di Footer Tester**: Menampilkan estimasi token per detik (`xx.x tok/s`) di strip metrics bawah pada hasil request, dihitung dari total token dibagi durasi respons.
- **Kolom tok/s di History**: Menambahkan kolom "tok/s" pada tabel Request History, dihitung dari total token dibagi latensi tiap baris.
- **Blok Kode Compare + Tombol Copy**: Respons Compare kini memisahkan source code dari teks biasa. Blok kode fenced (``` ``` ```) maupun dokumen HTML mentah (`<!DOCTYPE html>...`) dirender sebagai kartu kode terpisah dengan label bahasa dan tombol Copy/Tersalin, sehingga mudah di-copy-paste tanpa tercampur kalimat.
- **System Prompt & Max Tokens di Compare**: Menambahkan field "System Prompt (opsional)" dan input "Max Tokens" pada header halaman Compare. Sebelumnya system prompt kosong dan max_tokens terkunci 1024 sehingga respons panjang (mis. kode landing page) terpotong di tengah. Default Max Tokens kini 4096.
- **Persistensi Pengaturan Compare**: System Prompt dan Max Tokens di halaman Compare kini tersimpan otomatis (localStorage) setiap kali diubah dan dimuat kembali saat aplikasi dibuka, sehingga tidak lagi kosong saat restart.
- **Halaman Settings**: Tambahkan halaman Settings dengan 4 section:
  - **Default Parameters**: Atur Temperature, Max Tokens, Top P, Stop Sequences, dan System Prompt default secara persisten (localStorage). Nilai diterapkan otomatis saat Tester dibuka.
  - **Export/Import Data**: Backup dan pulihkan provider, preset, settings, dan Compare settings ke file JSON.
  - **Data Management**: Clear history, HTTP logs, atau semua data (providers + presets + settings) dalam satu halaman dengan konfirmasi.
  - **About**: Versi app, framework, dan platform info.

### Fixed
- **Respons Terpotong Tertandai "Completed"**: Backend streaming kini meneruskan `finish_reason` provider ke frontend. Panel Compare kini membedakan selesai-utuh vs terpotong: `finish_reason=length` ditampilkan "Terpotong: batas output model tercapai (naikkan Max Tokens)", dan respons dengan blok kode tak tertutup / `<html>` tanpa penutup ditampilkan "Kemungkinan terpotong" — model free yang memotong output lebih rendah dari permintaan tidak lagi tampak selesai normal.
- **Provider: Input Model Kosong saat Fetch & Ketikan Manual Hilang**: Menulis ulang sinkronisasi model provider — entri yang diketik manual di kolom "Supported Models" kini dijaga (tidak lagi tertimpa kosong oleh checkbox saat Save/fetch), dan tombol "Fetch Models" mempertahankan pilihan lama dengan menggabungkan hasil fetch tanpa auto-centang, sehingga isi input tidak terhapus.
- **Compare Stuck saat Pindah Halaman**: State streaming (teks terakumulasi & status panel) dipindah dari DOM ke model `CompareSlot`, dan `loadProviders` kini menyegarkan dropdown provider panel Compare secara surgical tanpa membangun ulang grid. Berpindah halaman di tengah run tidak lagi menghapus teks/mengganti status jadi "Idle"; stream berjalan sampai selesai dan jawaban tetap tersimpan ke riwayat percakapan.
- **Compare Menggantung "Running..."**: Jalur binder Wails Events kini di-hardening — registrasi event & pemanggilan CompareStream dibungkus try/catch, dan watchdog 120 detik melepas jalur binder dengan pesan error bila tidak ada data sama sekali (sebelumnya Promise tidak pernah resolve sehingga UI mentok "Running..." dan panel balik ke Idle). Jalur SSE juga kini melaporkan error bila koneksi berakhir tanpa sinyal "done".
- **Stream Compare Terpotong di Menit ke-2**: Request streaming kini memakai HTTP client terpisah tanpa `Client.Timeout` global (yang membatasi total waktu baca body 120 detik), diganti `ResponseHeaderTimeout` 60 detik. Stream kode panjang tidak lagi gagal "context deadline exceeded" di tengah generasi; endpoint mati tetap gagal cepat saat menunggu header.
- **Log Stream "(empty)"**: Response body log HTTP untuk request streaming kini menyimpan isi aktual — prioritas teks utuh, lalu `delta.reasoning_content` (model penalaran), terakhir cuplikan baris mentah (maks ±64KB) untuk diagnostik. Baris JSON telanjang dari proxy non-SSE kini diproses sebagai data (sebelumnya dibuang diam-diam sehingga log tampak kosong). Pembatalan stream dicatat berstatus `CANCELED` (bukan `SUCCESS`) dan latensi kini mencakup durasi stream penuh.
- **Harness Security (Critical)**: Endpoint HTTP harness loopback (`/api/rpc` & `/api/compare/stream`) kini memvalidasi header `Origin`/`Host` — hanya asal loopback (`localhost`/`127.0.0.1`) dan Wails dev yang diizinkan. Origin asing ditolak `403` dan tidak bisa membaca respons (CORS). Mencegah situs web jahat membaca API key terdekripsi atau menghapus data via harness.
- **Format Provider Custom (Critical)**: Perbaiki bug di mana kolom `format` tidak ada sehingga semua provider custom (Anthropic/Google) selalu dikirim sebagai OpenAI. Menambahkan migrasi DB `v3` (`ALTER TABLE providers ADD COLUMN format`), field `Provider.Format`, dan sinkronisasi read/write di `GetProviders`/`SaveProvider`. Provider custom kini dihormati formatnya.
- **Load Logs di Mode Web**: Menghapus guard yang salah yang memblokir halaman Logs bila binder `window.go` tidak tersedia; kini memakai adapter transport (harness) seperti fitur lainnya.
- **Dashboard Statistik**: Membungkus `SUM`/`AVG` dengan `COALESCE` agar tidak gagal ketika tabel history kosong.
- **Compare 404 pada base URL `/v1`**: Menambahkan normalisasi URL chat (`/v1` → `/v1/chat/completions`) pada fitur Compare, konsisten dengan auto-fix di Tester, sehingga provider custom yang menyimpan base `/v1` tidak lagi gagal `404 Not found`.

### Changed
- **Window Dapat Di-resize**: Menonaktifkan `DisableResize` dan menurunkan batas minimum (900×600) sehingga jendela bisa diperbesar/diperkecil (sebelumnya terkunci 1300×800).
- **Ekspresi Kalkulator Aman**: Mengganti `eval()` pada tool `calculator` dengan parser aritmetika sandbox yang hanya menerima angka & operator `+ - * / % ^`. Presedensi unary-minus vs pangkat kini mengikuti konvensi matematika (`-2^2 === -(2^2)`).
- **Fetch Models Tidak Auto-Pilih**: Menghapus auto-centang semua model saat tombol "Fetch Models" ditekan; kini tidak ada model yang dipilih otomatis dan pengguna bebas mencentang model yang diinginkan.

### Security
- **Kalkulator Tool**: `eval()` pada ekspresi kalkulator diganti parser aman — tidak ada lagi eksekusi kode arbitrer dari input pengguna.

## [1.6.1] - 2026-08-24

### Fixed
- **Select All / Select None di halaman Providers**: Memperbaiki tombol "Select None" yang sebelumnya langsung kembali mencentang semua model. Guard otomatis-centang dipindah dari render ke handler fetch; kini Select All, Select None, dan centang/batal per-model bekerja benar dan tersinkron ke field "Supported Models".

## [1.6.0] - 2026-08-24

### Added
- **Fetch & Select Models di Halaman Providers**: Menambahkan tombol "Fetch Models" pada formulir provider yang mengambil daftar model dari endpoint `/models` dan menampilkannya sebagai **daftar checkbox**. Pengguna dapat **memilih model yang ingin ditambahkan** dan **membatalkan centang untuk menghapus** model dari daftar, dilengkapi tombol "Select All" / "Select None". Pilihan disinkronkan ke field "Supported Models" (comma-separated) dan tersimpan bersama provider.
- Menampilkan field model sebagai **input teks** pada panel Compare ketika provider kustom tidak memiliki daftar model, sehingga model tetap bisa diketik manual.

### Changed
- **Perapian Layout Compare**: Panel model sejajar kiri (tanpa indentasi), responsive memakai breakpoint `md` agar tampilan kiri-kanan aktif pada lebar window default aplikasi.

## [1.5.0] - 2026-08-23

### Added
- **Compare Models**: Mengaktifkan halaman Compare (sebelumnya non-fungsional) yang mengirim 1 prompt ke beberapa model/provider secara berurutan (sequential) dan menampilkan hasil side-by-side. Mendukung pemilihan provider+model per panel, tambah/hapus panel, serta status streaming per panel.
- **Streaming Token Real**: Streaming output LLM per panel memakai dua transport — Wails Events (WebView2 asli) dan endpoint SSE harness (`/api/compare/stream`) untuk mode browser dev. Backend menambahkan `CompareStream` dan parser SSE yang mendukung format OpenAI-compatible maupun Anthropic.
- **Metrik Per Panel**: Menampilkan Time To First Token (TTFT), estimasi tokens/detik, dan estimasi biaya (pricing map untuk beberapa model umum; model tanpa harga tampil "—") pada footer tiap panel.

### Changed
- **Refactor Parsing Response**: Mengekstrak logika parsing respons LLM menjadi helper `extractContent` dan `extractUsage` agar dipakai ulang di Tester dan Compare.

## [1.4.2] - 2026-08-22

### Added
- **Delete & Clear History**: Menambahkan tombol dan fungsi untuk menghapus riwayat request secara individu (per baris) serta menghapus seluruh riwayat sekaligus (*Clear History*) di halaman Request History lengkap dengan dialog konfirmasi keamanan.
- **Custom Application Icon**: Membuat dan menyematkan icon resmi aplikasi bertema AI Brain Circuit & Prompt ke file *binary* Windows (`build/windows/icon.ico` & `build/appicon.png`) dalam berbagai layer resolusi (16px hingga 256px).

### Changed
- **Window Size & Boundary Constraints**: Menentukan ukuran default window aplikasi menjadi `1300x800` dan batas minimum resize window (`MinWidth: 1300, MinHeight: 800`) di konfigurasi runtime Wails (`main.go`), serta menonaktifkan fitur resize window (`DisableResize: true`). Hal ini memastikan UI tidak pernah terhimpit di bawah batas ergonomis. Selain itu, lebar kolom input URL dan Model di-adjust menjadi lebih ramping dan padding *dropdown* select (`pl-2.5 pr-7`) diperbaiki agar teks tidak bertumpuk/menabrak ikon panah dropdown (*chevron*).
- **Compact Single-Row Header Toolbar**: Mengatur ulang seluruh toolbar atas pada Tester view agar tampil rapat dan berada pada satu baris horizontal tanpa wrapping yang memotong tata letak saat ukuran window berubah.
- **Unified Preset Popover Menu**: Menggabungkan tombol Load Preset dan Save Preset menjadi satu tombol icon dropdown (folder) yang bersih dan hemat ruang dengan fitur Select Preset, Save Current as Preset, dan Delete Preset.
- **Icon-Only Drawer Params Button**: Mengubah tombol parameter drawer menjadi icon-only dengan tooltip.

## [1.4.1] - 2026-08-22

### Changed
- **UI/UX Layout Refactoring**: Merombak total shell aplikasi dan tata letak seluruh halaman utama agar responsif di berbagai ukuran window desktop (Windows Desktop). Mengganti struktur hardcoded dan fixed width menjadi sistem berbasis Flexbox dan Grid yang fluid. Komponen seperti Sidebar, TopAppBar, dan container utama kini dapat beradaptasi secara elegan tanpa *overflow* saat window diperkecil atau diperbesar.
- **Responsive Settings Sidebar**: Panel Settings (parameter LLM) di Tester view kini menjadi responsif, menyesuaikan diri secara vertikal di layar kecil dan kembali menjadi sidebar lengket (*sticky*) di ukuran layar desktop besar.

### Removed
- **Dashboard**: Menghapus fitur Dashboard dari antarmuka karena dirasa kurang diperlukan, menyederhanakan navigasi.

### Fixed
- **Custom Provider Name di Log/History**: Memperbaiki masalah di mana provider kustom yang disimpan di sistem selalu dicatat dalam log dan riwayat permintaan dengan ID internalnya (seperti `custom_prov_123456`) alih-alih nama aslinya (seperti `My Provider`). Backend sekarang akan menukar ID tersebut dengan nama yang benar (secara *human-readable*) tepat sebelum mencatat log maupun riwayat.
## [1.4.0] - 2026-08-22

### Added
- **Format Payload Kustom**: Menambahkan dropdown "API Format" di halaman Providers untuk mengatur format payload (OpenAI Compatible, Anthropic Compatible, Google Gemini Compatible) untuk custom provider. Backend kini akan mengirim JSON dengan struktur dan autentikasi yang benar sesuai dengan jenis endpoint yang digunakan (bukan selalu ber-fallback ke OpenAI). Migrasi SQLite (V3) dilakukan otomatis untuk mendukung fitur ini.
- **Dynamic Tool Calls UI**: Mengubah antarmuka Tools (JSON) menjadi form visual dinamis. Pengguna kini dapat memilih tool (seperti *get_current_weather*, *calculator*, dll) dari dropdown, mengisi parameter (termasuk *dropdown* untuk nilai Enum), dan mengeksekusinya tanpa perlu menulis JSON schema secara manual. Aplikasi secara cerdas akan menyusun argumen, membangun prompt yang relevan, dan memvalidasi input mandatory. Toggle ke mode *Advanced (JSON)* tetap tersedia bagi pengguna tingkat lanjut.

## [1.3.1] - 2026-08-22
### Fixed
- Bug kritis pada struktur HTML di frontend (`main.ts`) di mana hilangnya tag penutup `</div>` untuk `#view-tester` menyebabkan halaman lain (Dashboard, History, Logs) masuk ke dalamnya. Ini menjadi penyebab utama kenapa halaman Logs dan lainnya tidak terlihat (blank) saat berpindah tab.
- Bug di mana halaman HTTP Logs (dan History) tidak menampilkan data sama sekali karena error `rows.Scan` saat bertemu dengan kolom `provider`, `model`, `url`, atau `method` yang bernilai `NULL` di database SQLite. Pemindaian kini sepenuhnya aman menggunakan `sql.NullString`.
- Bug di mana Wails dev mode gagal berjalan (`go-sqlite3 requires cgo to work`) di mesin tanpa compiler C (CGO disabled). Backend sekarang menggunakan driver SQLite murni-Go (`modernc.org/sqlite`) yang tidak memerlukan CGO, sehingga bisa dijalankan di mana saja tanpa persyaratan gcc.
- Bug UI di mana dropdown opsi Model menghilang atau mengecil menjadi kosong saat memilih Provider Custom yang belum mengatur daftar model. Aplikasi kini secara otomatis memunculkan input teks (*fallback*) agar pengguna bisa mengetik nama model secara manual.
- Bug di mana pengiriman *request* menggunakan Provider Custom tersimpan (yang base URL-nya berakhiran `/v1`) selalu gagal dengan HTTP 404 Not Found. Aplikasi kini secara otomatis menambahkan `/chat/completions` pada akhir URL untuk semua Provider Custom, tidak hanya provider *One-off Custom*.

## [1.3.0] - 2026-08-22

### Added
- **Akses web-based untuk development**: aplikasi bisa dibuka di browser eksternal dan tetap memanggil backend nyata.
  - Dukungan bawaan Wails: buka `http://localhost:34115` → `window.go.main.App.*` tersedia di browser.
  - HTTP harness baru (`harness.go`): bagian backend di-loopback `127.0.0.1:34721` yang membungkus method `App` sebagai JSON-RPC (`POST /api/rpc`) via refleksi. Dapat dimatikan dengan env `LLM_DISABLE_HARNESS=1`.
- Adapter frontend `frontend/src/services/api.ts`: memilih transport secara otomatis — binder `window.go` bila ada, atau `fetch` ke harness bila dibuka pada port tanpa binding (mis. port Vite murni).
- Dokumentasi `docs/browser-dev.md` berisi tata cara akses dev di browser untuk agent debug.
- Script dev umum di root: `package.json` baru — `npm run dev` menjalankan `wails dev` (Vite + binding `:34115` + harness `:34721`), plus `npm run browser` untuk membuka URL di browser.

### Changed
- Seluruh pemanggilan binding di `main.ts` dialihkan melalui `services/api.ts` (nama tetap sama, hanya transport yang dikabstraksi), sehingga berfungsi baik di WebView2 maupun browser.

### Fixed
- Adapter transport kini **prefer harness HTTP (`rpc`)** di browser eksternal; binder hanya dipakai pada WebView2 asli (deteksi user-agent `wails`). Menghindari race hydration `window.go` yang sempat menyebabkan `Cannot read properties of null (reading 'forEach')` saat memuat provider di browser.
- `loadProviders` defensif terhadap respons non-array (tidak lagi crash `forEach` pada `null`).
- Fatal-error bar memfilter error internal Wails (`wails/*`, `runtime.js`, `ipc.js`) sehingga race hydration internal tidak lagi menampilkan alarm palsu saat debugging di browser.
- Tidak ada perubahan perilaku backend; transport frontend kini berlapis dan siap untuk mode web-based debugging.

## [1.2.0] - 2026-08-22

### Added
- Inisialisasi struktur proyek desktop berbasis Go dan Wails.
- Integrasi SQLite untuk menyimpan riwayat request dan daftar custom provider.
- Penyimpanan lokal untuk Preset Parameter (`presets.json`).
- Antarmuka frontend menggunakan Vanilla TypeScript, Vite, dan Tailwind CSS.
- Fitur "Tester" utama untuk mengeksekusi prompt ke berbagai provider (OpenAI, Anthropic, Google, dll).
- Parsing model dan parameter (Max Tokens, Top P, Temperature, Stop Sequences).
- Fitur Dashboard untuk melihat metrik total request, success rate, dan penggunaan token.
- Halaman Manajemen Provider untuk menambah/menghapus provider custom.
- Halaman History untuk melihat log riwayat permintaan LLM.
- Enkripsi API key saat disimpan di database (`providers`) menggunakan AES-256-GCM dengan master key di OS keyring (fallback ke file mode 0600). Key lama plaintext tetap terbaca.
- Preset kini menyimpan dan mengembalikan `tools_json`.
- Endpoint baru `GetHttpLogDetail(id)` untuk mengambil body log per baris; daftar `GetHttpLogs` menjadi ringan tanpa body.
- Modal kustom pengganti `window.prompt/alert/confirm` dan peringatan saat URL endpoint tidak memakai HTTPS.
- Pragma SQLite WAL + busy_timeout + `SetMaxOpenConns(1)` untuk stabilitas akses bersamaan.

### Changed
- Dependensi: hapus `@types/marked` (deprecated), tambah `dompurify`, `github.com/zalando/go-keyring`.
- `FetchModels` kini menerima parameter `provider` untuk dukungan autentikasi `x-api-key` (Anthropic).
- Timestamp disimpan sebagai ISO-8601 UTC berpenanda `Z` via migrasi schema (`PRAGMA user_version`).
- Success rate dashboard kini float (tampil 1 desimal).
- API key tidak lagi ditulis ke `localStorage` (tetap dibaca untuk kompatibilitas data lama).
- HTTP client memakai timeout 120 detik.
- Retensi otomatis `history` (≤1000) dan `http_logs` (≤500).
- `SaveProvider` mempertahankan key lama bila field key dikosongkan saat update.
- Penghapusan aset mati (`app.css`, font Nunito, logo, `current_main.html`, komentar `replace` di `go.mod`).

### Fixed
- Bug tab Render/Raw: selector `.view` bentrok antara view halaman dan panel respons — kini pakai class terpisah `.resp-panel` sehingga konten tidak hilang saat pindah tab.
- API key tidak terkirim saat memilih custom provider tersimpan tanpa key di DB: fallback berantai (DB → input → localStorage → prompt) via `resolveToken()`.
- Normalisasi API key: trim spasi dan strip prefix `Bearer ` di frontend maupun backend (`SendRequest`, `FetchModels`).
- Token usage pada provider Anthropic kini tercatat (`input_tokens`/`output_tokens`) — Dashboard/History tidak lagi undercount.
- Waktu yang tampil di History/HTTP Logs tidak bergeser di zona waktu.
- Ikon tombol "Send" tidak hilang setelah request pertama.
- Layout workspace tidak blur saat aplikasi pertama kali dibuka (`.view.active` kini `display:flex`).
- Nilai kosong pada Max Tokens tidak lagi terkirim sebagai `NaN`/`0`.
- Error pada `rows.Scan` di beberapa query kini di-log (tidak lagi dibuang diam-diam).
- Inisialisasi DB tidak lagi gagal senyap (`db.Ping` + log error).
- Injeksi umum `innerHTML` pada History sudah di-escape dan seluruh output markdown/error di-sanitasi (DOMPurify) untuk mencegah XSS.
- Konversi format tools OpenAI → Anthropic (`input_schema`) untuk menghindari HTTP 400.
- Race condition pada `presets.json` diatasi dengan mutex + atomic write (rename).
- Kolom nullable (mis. `error` di history, `api_url/api_key/models` di providers, body di http_logs) kini di-scan dengan `sql.NullString` — baris dengan nilai `NULL` tidak lagi ditolak sehingga History, Providers, dan detail Log tidak tampak kosong meskipun datanya ada.
- Menambah unit test (`migrate_test.go`) untuk migrasi schema, konversi tools Anthropic, dan masking token.

## [1.1.0] - 2026-08-21

### Added
- Halaman HTTP Logs: capture request/response (headers, body, status, latency) ke tabel `http_logs`, viewer dua panel dengan badge status, pretty-print JSON, dan tombol Clear/Refresh. API key di-mask otomatis.
- Dropdown "Load Preset" di top bar Tester: memuat dan menerapkan seluruh parameter tersimpan (provider, URL, model, system prompt, temperature, max tokens, top P, stop sequences) ke form.

### Fixed
- Bug tab Render/Raw: selector `.view` bentrok antara view halaman dan panel respons — kini pakai class terpisah `.resp-panel` sehingga konten tidak hilang saat pindah tab.
- API key tidak terkirim saat memilih custom provider tersimpan tanpa key di DB: fallback berantai (DB → input → localStorage → prompt) via `resolveToken()`.
- Normalisasi API key: trim spasi dan strip prefix `Bearer ` di frontend maupun backend (`SendRequest`, `FetchModels`).
