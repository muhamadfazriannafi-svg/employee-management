# Employee Management — Backoffice

Mini project untuk **Technical Assessment Backoffice — Frontend (Angular)**, dengan
tambahan **BFF (Backend for Frontend)** supaya aplikasi tidak lagi menyimpan data di
browser.

Arsitekturnya sengaja dibuat dua lapis:

1. **Angular 22** — hanya UI: form, tabel, chart, routing, dan state tampilan.
2. **BFF Node.js** (`server/`) — pemilik data, sesi login, pencarian/sorting/paging,
   agregasi dashboard, export file, dan WebSocket notifikasi.

Data disimpan di **satu file JSON** (`.data/employees.json`). File itu adalah
"database" pengganti: seluruh akses data melewati satu interface repository, jadi
saat nanti mau dipindah ke backend asli (SQL/REST), hanya implementasi repository
yang ditukar — route, validasi, dan frontend tidak perlu berubah.

**Demo credential**

| Username | Password   |
| -------- | ---------- |
| `admin`  | `admin123` |

> Tidak ada kata terkait nama perusahaan pada repo ini. Seluruh data adalah dummy.

---

## 📄 Halaman

| #   | Halaman             | Route                                         |
| --- | ------------------- | --------------------------------------------- |
| 1   | Login               | `/login`                                      |
| 2   | Dashboard           | `/dashboard`                                  |
| 3   | Employee List       | `/employees`                                  |
| 4   | Add / Edit Employee | `/employees/add`, `/employees/:username/edit` |
| 5   | Employee Detail     | `/employees/:username`                        |

Setelah login, user diarahkan ke **Dashboard**. Route di dalam app shell dilindungi
`authGuard`; halaman login dilindungi `guestGuard` agar user yang sudah login tidak
kembali ke form login.

---

## ✨ Fitur

### 1. Login

- Input **username** & **password** dengan validasi required, tombol show/hide password.
- Login **fungsional**: kredensial diperiksa oleh BFF, bukan di browser.
- BFF mengirim cookie sesi `em_session` yang **HttpOnly + SameSite=Lax**, sehingga
  token tidak bisa dibaca/dipalsukan dari JavaScript.
- State loading saat submit dan pesan error dari server bila kredensial salah.
- **Remember me**: dicentang → cookie berlaku 7 hari; tidak dicentang → 8 jam
  (sesi tetap berakhir saat browser ditutup pada umumnya).
- Sesi dipulihkan saat aplikasi dibuka lewat `GET /api/auth/me` di `provideAppInitializer`,
  sebelum router menjalankan guard.
- Interceptor global: response `401` otomatis menghapus state login dan mengarahkan
  ke `/login`.
- Link **"Lupa password?"** memberi info lewat toast (tidak ada self-service reset).

### 2. Dashboard

Ringkasan kondisi karyawan. **Semua angka dihitung di server** (`GET /api/dashboard/summary`);
browser hanya merender. Chart dibuat dengan **SVG/CSS murni**, tanpa library chart:

- **4 KPI card**: Total Employees, Active Employees, Total Payroll, Average Salary.
- **Headcount per Group** — bar horizontal untuk 10 group.
- **Status Distribution** — donut chart Active / Probation / Inactive.
- **Salary Bands** — sebaran gaji per rentang.
- **Top 5 Highest Paid** — tabel karyawan dengan gaji tertinggi, nama dapat diklik
  menuju halaman detail.

### 3. Employee List

- **128 dummy employee** (requirement: minimal 100), 10 group, 3 status, di-seed
  otomatis oleh BFF saat file JSON pertama kali dibuat.
- **Searching 3 parameter dengan kombinasi AND**: `username` **AND** `group`
  **AND** `status`. Query diterjemahkan ke `?username=&groups=&status=` dan
  dieksekusi oleh repository di server.
  - Filter `group` berupa **multi-select** (checkbox) dengan search box di dalamnya.
  - Input username memakai debounce 300 ms.
- **Sorting** pada kolom Username, Name, Birth Date, dan Basic Salary (asc/desc),
  dilakukan server-side (`sort`, `dir`).
- **Paging** server-side (`page`, `size`) dengan pilihan 5 / 10 / 25 / 50 / 100.
- Tombol **Add Employee** → navigasi ke halaman form.
- Kolom **Action**:
  - **Edit** → notifikasi **kuning**, lalu membuka form dalam mode edit (ter-prefill).
  - **Delete** → notifikasi **merah**, dengan dialog konfirmasi sebelum data dihapus.
- Chip **"Filter aktif"** yang memperlihatkan kombinasi filter yang sedang berjalan.
- **Bulk delete**: checkbox per baris + checkbox header (pilih semua di halaman,
  status indeterminate). Saat ada pilihan, muncul toolbar **"N dipilih"** dengan
  tombol **Hapus terpilih** dan **Batal**; penghapusan melalui dialog konfirmasi.
  Seleksi otomatis direset saat filter/sort/halaman berubah.
- **Export Excel / CSV**: tombol **Export** di header halaman.
  - File dibuat dan dikirim oleh BFF (`GET /api/employees/export`), frontend hanya
    mengunduh blob dan memakai nama file dari `Content-Disposition`.
  - `.xlsx` asli (bukan HTML/CSV yang di-rename): header biru, salary numerik
    dengan format ribuan, autofilter, dan baris header dibekukan.
  - `.csv` standar RFC 4180 dengan BOM UTF-8, aman untuk Excel.
  - Mengexport **seluruh baris hasil filter aktif** (bukan hanya halaman yang
    terlihat), mengikuti urutan sorting di tabel.
  - Nama file berisi tanggal: `employees-2026-11-28.xlsx`.
  - Nilai teks yang berpotensi menjadi formula (`=`, `+`, `-`, `@`) dinetralkan.
- Responsive: tabel berubah menjadi **card list** di layar kecil.

### 4. Add / Edit Employee

- Seluruh atribut employee **mandatory** (9 field) — tombol Save baru aktif setelah
  seluruh form valid. Validasi yang sama diulang di server (422 + error per field),
  jadi request langsung ke API pun tetap aman.
- **Birth Date** memakai calendar picker custom:
  - tanggal setelah hari ini **disabled**, sehingga tidak bisa dipilih;
  - validasi tambahan `notFutureDateValidator` di level form;
  - navigasi bulan/tahun: klik judul kalender untuk pindah ke mode pilih bulan,
    klik lagi untuk mode pilih tahun (12 tahun per halaman).
- **Email** divalidasi formatnya (`Validators.email`, dicek ulang di server).
- **Basic Salary** hanya menerima angka dan otomatis diformat pemisah ribuan saat
  diketik.
- **Group** berupa dropdown dengan search box, berisi **10 dummy group**.
- **Status** berupa dropdown (Active / Inactive / Probation).
- Tombol **Save** menyimpan lewat `POST` / `PUT`, **Cancel** kembali ke Employee List.
- Route yang sama dipakai untuk **mode edit**; karena `username` adalah identitas
  record, **rename username cukup satu `PUT`** — server memindahkan record-nya.
- Username duplikat ditolak server dengan `409`.

### 5. Employee Detail

- Data diambil dari `GET /api/employees/:username`, jadi deep link tetap bekerja
  meskipun list belum pernah dibuka. Ada state loading dan state tidak ditemukan.
- Menampilkan seluruh atribut employee dengan formatting:
  - `birthDate` → `12 April 1996`
  - `basicSalary` → `Rp 12.500.000,00`
- Tombol **OK** kembali ke Employee List **tanpa menghilangkan** pencarian, filter,
  sorting, maupun halaman yang sedang aktif. Query list disimpan di
  `EmployeeService`, bukan di komponen.

### Tambahan

- Sidebar responsive: tetap di viewport (sticky) di desktop, menjadi off-canvas
  drawer di mobile.
- Topbar sticky dengan breadcrumb dan counter jumlah employee dari server.
- Menu yang belum memiliki halaman (Groups, Reports, Settings) ditandai badge
  **"Soon"** dan tidak dapat diklik.
- Toast notification memakai `MatSnackBar` dengan warna berbeda:
  hijau (sukses), kuning (edit), merah (delete / error).

### 6. Notification Center (bell)

Bell di topbar menampilkan **activity log yang dipublikasikan server**:

- Badge jumlah belum dibaca (`9+` bila lebih dari 9).
- Panel berisi daftar aktivitas: tambah (hijau), edit (kuning), hapus (merah),
  export (info), lengkap dengan waktu relatif ("5 menit lalu") dan pesan.
- **Klik item** → menandai dibaca sekaligus membuka halaman employee terkait.
- Tombol **Tandai dibaca** (semua) dan **Hapus semua**, plus empty state.
- Indikator **Live / Offline** di header panel:
  - **Live** — tersambung ke `ws://<origin>/api/notifications`, aktivitas tersebar
    real-time ke semua tab, termasuk jumlah tab online.
  - **Offline** — socket tidak tersedia; aksi lokal tetap dicatat oleh klien dan
    bell tetap berfungsi tanpa error.
- Server menyimpan 50 aktivitas terakhir di memori dan mengirimkannya ke tab yang
  baru dibuka; entri yang sudah dibaca tidak pernah "kembali" menjadi unread.
- Reconnect otomatis (backoff 1s → 10s) dan saat tab kembali aktif.
- Tutup panel lewat klik di luar atau tombol `Esc`.

---

## 🧱 Tech Stack

| Layer     | Teknologi                                                          |
| --------- | ------------------------------------------------------------------ |
| Framework | Angular **22.3** — standalone components, signals, zoneless        |
| UI        | Angular Material 22.3 (snackbar) + **Tailwind CSS 3**              |
| Form      | Reactive Forms + custom validator                                  |
| State     | Angular **signals** (`signal`, `computed`, `input`) + `HttpClient` |
| BFF       | Node.js `node:http` (tanpa framework), ES modules                  |
| Data      | JSON file (`.data/employees.json`) via repository interface        |
| Realtime  | `ws` di server, `WebSocket` bawaan browser di klien — satu origin  |
| Language  | TypeScript 6 (frontend), JavaScript + JSDoc (server)               |
| Build     | `@angular/build` (esbuild + Vite dev server)                       |
| Test      | Vitest 5 (Angular) + `node:test` (BFF)                             |

Tidak ada library chart, date picker, state management, **atau spreadsheet**
tambahan — komponen `app-select`, `app-date-picker`, `app-confirm-dialog`, chart
dashboard, dan penulis `.xlsx`/`.csv` dibuat sendiri agar konsisten dan tetap ringan.

---

## 🏗️ Arsitektur

```
┌──────────────────────────┐        HTTP + cookie        ┌───────────────────────────┐
│  Angular 22 (browser)    │ ──────────────────────────► │  BFF  (Node, port 4300)   │
│  UI, form, chart         │ ◄────────────────────────── │  auth, query, summary,    │
│  state tampilan saja     │      WebSocket (/api/…)     │  export, notifications    │
└──────────────────────────┘                             └────────────┬──────────────┘
                                                                      │ repository
                                                                      ▼
                                                          ┌───────────────────────────┐
                                                          │ .data/employees.json      │
                                                          │ (bisa ditukar backend)    │
                                                          └───────────────────────────┘
```

### Kenapa BFF?

- **Kredensial tidak pernah ada di bundle.** Login divalidasi server, sesi berupa
  cookie HttpOnly.
- **Filter/sort/paging di server**, jadi data 128+ baris tidak perlu dikirim semua
  ke browser dan aturan query hanya ditulis sekali.
- **Export dibuat server**, sehingga file selalu konsisten dengan data terkini dan
  tidak membebani browser.
- **Notifikasi dipublikasikan server**, jadi semua tab melihat aktivitas yang sama
  tanpa harus saling mengirim pesan.
- **Satu origin** di dev maupun produksi: tidak ada CORS, cookie first-party.

### Seam untuk mengganti JSON dengan backend asli

Seluruh akses data melewati `server/repositories/employee.repository.mjs`:

```js
const repository = createJsonEmployeeRepository({ file, seed });

// dipakai route:
await repository.list(query); // { rows, total, totalEmployees, page, size, pageCount }
await repository.listAll(query); // semua baris hasil filter (export)
await repository.find(username);
await repository.create(employee);
await repository.update(username, employee);
await repository.remove(username);
await repository.removeMany(usernames);
await repository.summary(); // agregat dashboard
await repository.reset();
```

Untuk pindah ke backend asli, buat implementasi baru dengan method yang sama
(misalnya `createSqlEmployeeRepository({ pool })` atau pemanggilan HTTP ke service
lain), lalu ganti satu baris di `server/app.mjs`:

```js
// const repository = createJsonEmployeeRepository({ file: dataFile, seed: buildSeedEmployees() });
const repository = createSqlEmployeeRepository({ connectionString: process.env.DATABASE_URL });
```

Yang **tidak perlu berubah**: seluruh route di `server/app.mjs`, validasi
(`server/lib/validation.mjs`), format export, kontrak API, dan semua kode Angular.
File JSON juga bisa dihapus setelah migrasi.

### Kontrak API

Semua endpoint (kecuali login) memerlukan cookie sesi. Error selalu berbentuk:

```jsonc
{ "error": { "code": "validation_failed", "message": "…", "details": { "errors": {} } } }
```

| Method   | Endpoint                     | Keterangan                                                          |
| -------- | ---------------------------- | ------------------------------------------------------------------- |
| `POST`   | `/api/auth/login`            | `{ username, password, remember }` → set cookie sesi                |
| `GET`    | `/api/auth/me`               | User aktif, atau `401`                                              |
| `POST`   | `/api/auth/logout`           | Hapus sesi + clear cookie                                           |
| `GET`    | `/api/employees`             | List: `username`, `groups`, `status`, `sort`, `dir`, `page`, `size` |
| `POST`   | `/api/employees`             | Tambah employee (`201`, `409`, `422`)                               |
| `GET`    | `/api/employees/:username`   | Detail satu employee (`404` bila tidak ada)                         |
| `PUT`    | `/api/employees/:username`   | Update penuh, termasuk rename username                              |
| `DELETE` | `/api/employees/:username`   | Hapus satu employee                                                 |
| `POST`   | `/api/employees/bulk-delete` | `{ usernames: [] }` → `{ removed }`                                 |
| `POST`   | `/api/employees/reset`       | Kembalikan data ke seed                                             |
| `GET`    | `/api/employees/export`      | `format=csv\|xlsx` + filter yang sama, tanpa paging                 |
| `GET`    | `/api/dashboard/summary`     | Agregat KPI, per group, per status, salary band, top 5              |
| `WS`     | `/api/notifications`         | Feed aktivitas realtime + presence                                  |

Response list:

```jsonc
{
  "rows": [/* employee */],
  "total": 42, // baris yang cocok dengan filter
  "totalEmployees": 128, // seluruh data (untuk counter & label export)
  "page": 0,
  "size": 10,
  "pageCount": 5,
}
```

Protokol WebSocket:

```jsonc
// server → client
{ "type": "hello", "clientId": "…", "online": 2, "history": [ /* 50 item terakhir */ ] }
{ "type": "notification", "item": { "id", "at", "tone", "title", "message", "link" } }
{ "type": "presence", "online": 2 }
```

Notifikasi aktivitas dibuat oleh server saat create/update/delete/bulk-delete/export,
sehingga tidak ada duplikasi antara klien dan server.

---

## 🚀 Cara Menjalankan

### Environment

| Kebutuhan | Versi                                          |
| --------- | ---------------------------------------------- |
| Node.js   | **≥ 20.19** (disarankan 22 LTS)                |
| npm       | ≥ 10                                           |
| Browser   | Chrome / Edge / Firefox / Safari versi terbaru |

```bash
node -v
npm -v
```

### Instalasi & dev

```bash
git clone <url-repo>
cd employee-management
npm install
npm start
```

Buka **http://localhost:4200**, lalu login dengan `admin` / `admin123`.

`npm start` menjalankan dua proses sekaligus:

| Proses     | Port   | Fungsi                                                |
| ---------- | ------ | ----------------------------------------------------- |
| BFF        | `4300` | API, sesi, JSON store, export, WebSocket notifikasi   |
| `ng serve` | `4200` | aplikasi Angular; `/api` dan WebSocket diproxy ke BFF |

`ng serve` memakai `proxy.conf.json`, jadi browser hanya melihat **satu origin**
(`http://localhost:4200`) — sama seperti produksi.

Untuk mencoba real-time, buka aplikasi di **dua tab**, lalu tambah/edit/hapus
employee di salah satu tab — badge bell di tab lain langsung berubah tanpa refresh.

### Mode produksi (satu proses)

```bash
npm run build     # hasil ke dist/employee-management/browser
npm run start:bff # BFF menyajikan API + file statis di http://localhost:4300
```

### Troubleshooting

**`404 Cannot POST /api/auth/login`**

Pesan ini datang dari **dev server Angular**, bukan dari BFF — artinya request
`/api/...` tidak diproxy. Biasanya karena `ng serve` yang sedang berjalan sudah
hidup sebelum `proxy.conf.json` ada. Hentikan proses itu (Ctrl+C) lalu jalankan
ulang `npm start`. Pastikan juga membuka URL yang dicetak oleh `npm start`
(default `http://localhost:4200`) dan tidak ada `ng serve` lain yang menempati
port tersebut.

**`Port 4300 is already in use`**

Sudah ada BFF lain di port itu. `npm start` akan memakai BFF yang sudah berjalan
dan tetap menyalakan `ng serve`, jadi aplikasi tetap bisa dipakai. Untuk memakai
BFF baru, hentikan proses lama atau jalankan dengan port lain:

```bash
BFF_PORT=4400 npm start
```

### Script

```bash
npm start                   # BFF + ng serve (http://localhost:4200)
npm start -- --port 4210    # idem, aplikasi di port lain (BFF tetap 4300)
npm run start:bff           # hanya BFF (API + dist/, http://localhost:4300)
npm run start:web           # hanya ng serve (butuh BFF terpisah untuk data)
npm run build               # production build Angular
npm test                    # unit test Angular (Vitest, watch mode)
npm test -- --watch=false   # unit test Angular sekali jalan
npm run test:server         # integration test BFF (node:test)
npm run watch               # build development dengan watch mode
```

### Environment variable (opsional)

| Variable        | Default                 | Fungsi                  |
| --------------- | ----------------------- | ----------------------- |
| `BFF_PORT`      | `4300`                  | Port BFF                |
| `BFF_DATA_FILE` | `.data/employees.json`  | Lokasi file JSON        |
| `BFF_URL`       | `http://127.0.0.1:4300` | Target proxy `ng serve` |

Contoh:

```bash
BFF_DATA_FILE=./tmp/demo.json npm run start:bff
```

### Catatan data

- File JSON dibuat otomatis (di-seed 128 employee) saat BFF pertama kali dijalankan.
- `.data/` masuk `.gitignore`, jadi data lokal tidak ikut ter-commit.
- Menghapus file tersebut (atau `POST /api/employees/reset`) mengembalikan data ke
  kondisi awal.
- Penulisan file memakai **tmp + rename (atomic)** dan antrian serial, sehingga dua
  request bersamaan tidak merusak isi file.
- Tidak ada key di `localStorage`/`sessionStorage`; identitas login murni cookie.

---

## 📁 Struktur Project

```
server/                                  # BFF
├─ index.mjs                             # entry `npm run start:bff`
├─ app.mjs                               # route HTTP, static serving, wiring repository
├─ auth.mjs                              # sesi in-memory + cookie HttpOnly
├─ notifications.mjs                     # WebSocket hub + history + presence
├─ data/
│  ├─ employees.seed.mjs                 # generator 128 dummy employee
│  └─ json-store.mjs                     # baca/tulis JSON (atomic + antrian)
├─ lib/
│  ├─ query.mjs                          # parse query, filter AND, sort, paging
│  ├─ validation.mjs                     # aturan validasi payload employee
│  ├─ summary.mjs                        # agregat dashboard
│  ├─ export.mjs                         # kolom CSV/XLSX + nama file
│  ├─ xlsx.mjs                           # penulis workbook .xlsx
│  ├─ zip.mjs                            # penulis ZIP (store) untuk xlsx
│  └─ http.mjs                           # helper JSON/cookie/error
├─ repositories/
│  └─ employee.repository.mjs            # ★ SEAM: interface data (JSON sekarang)
└─ tests/bff.test.mjs                    # integration test (node:test)

tools/
└─ dev.mjs                               # `npm start`: BFF + ng serve

proxy.conf.json                          # /api (+ ws) → BFF

src/
├─ app/
│  ├─ core/
│  │  ├─ api/api-error.ts               # mapping error BFF → pesan UI
│  │  ├─ guards/auth.guard.ts           # authGuard & guestGuard
│  │  ├─ models/
│  │  │  ├─ employee.ts                 # tipe, 10 group, 3 status, query model
│  │  │  └─ notification.ts             # tipe notifikasi + protokol WebSocket
│  │  └─ services/
│  │     ├─ auth.service.ts             # sesi via /api/auth
│  │     ├─ employee.service.ts         # query state + CRUD via HTTP
│  │     ├─ dashboard.service.ts        # agregat dari /api/dashboard/summary
│  │     ├─ employee-export.service.ts  # download blob dari /api/employees/export
│  │     └─ notification.service.ts     # feed WebSocket + fallback offline
│  ├─ features/
│  │  ├─ auth/login/                    # halaman login
│  │  ├─ dashboard/                     # KPI + chart + top paid
│  │  └─ employees/
│  │     ├─ list/                       # tabel, filter, sorting, paging, bulk delete
│  │     ├─ add/                        # form add + mode edit
│  │     └─ detail/                     # detail + formatting
│  ├─ layouts/app-shell/                # sidebar + topbar + drawer mobile
│  ├─ shared/
│  │  ├─ components/
│  │  │  ├─ confirm-dialog/             # dialog konfirmasi delete
│  │  │  ├─ date-picker/                # calendar picker custom
│  │  │  ├─ icon/                       # icon set SVG
│  │  │  ├─ notification-bell/          # bell + badge + panel notifikasi
│  │  │  ├─ select/                     # dropdown single & multi + search
│  │  │  ├─ status-chip/                # chip status berwarna
│  │  │  └─ toast/                      # snackbar hijau/kuning/merah
│  │  └─ pipes/
│  │     ├─ format.pipes.ts             # Rupiah & tanggal panjang
│  │     └─ relative-time.pipe.ts       # "5 menit lalu"
│  ├─ app.config.ts                     # HttpClient, interceptor 401, session initializer
│  ├─ app.routes.ts
│  └─ app.ts
├─ index.html
├─ main.ts
└─ styles.scss                          # design tokens + Tailwind layers
```

---

## ✅ Testing

```bash
npm run test:server          # 23 integration test BFF
npm test -- --watch=false    # 31 unit test Angular
npm run build                # memastikan bundle produksi tetap valid
```

**BFF** (`server/tests/bff.test.mjs`, `node:test`) menguji auth & cookie, penolakan
request tanpa sesi, filter AND, sorting, CRUD penuh, duplicate `409`, validasi `422`,
persistensi lintas restart, bulk delete, agregat dashboard, export CSV/XLSX
(termasuk magic bytes ZIP dan penolakan format tidak dikenal), serta static serving:
SPA fallback untuk route bertitik (`/employees/anisa.prakoso`), `404` untuk aset yang
tidak ada, dan penolakan path traversal.

**Angular** (Vitest + `HttpTestingController`) menguji kontrak HTTP tiap service:
query params, rename via `PUT`, bulk delete, export params, sesi/`401`, serta
penggabungan riwayat notifikasi dari WebSocket tanpa duplikasi.

---

## 🎨 Design

Style: **Clean Corporate SaaS** — dominan putih, biru korporat `#1B4DB1`, banyak
whitespace, fokus pada keterbacaan data tabel.

- Responsive penuh: sidebar → drawer di mobile, tabel → card list, form 2 kolom → 1 kolom.
- Aksesibilitas: `aria-label` pada icon button, `aria-sort` pada header tabel,
  `aria-multiselectable` pada dropdown multi, fokus ring, kontras teks AA.
- Warna notifikasi mengikuti requirement: **edit = kuning**, **delete = merah**.
- Bell menampilkan badge angka dan indikator Live/Offline dengan `aria-label` yang
  menyebut jumlah notifikasi belum dibaca.

---

## 📝 Catatan Implementasi

- **Searching AND**: `username`, `group`, dan `status` digabung dengan AND di
  `server/lib/query.mjs`. Di dalam filter `group` (multi-select), beberapa group
  digabung dengan OR, lalu di-AND-kan dengan filter lainnya.
- **State list tidak hilang**: query (search, filter, sort, page, size) disimpan di
  `EmployeeService`, jadi kembali dari Detail mengembalikan tampilan list yang sama
  tanpa request ulang yang mengubah urutan.
- **Race guard**: setiap perubahan query menaikkan `requestId`; response yang datang
  terlambat diabaikan supaya tabel tidak "berkedip" ke hasil lama.
- **Edit & Delete fungsional**: brief meminta tombol action dengan notifikasi
  berwarna. Implementasi ini mempertahankan notifikasi tersebut (kuning/merah)
  sekaligus membuat aksinya benar-benar bekerja di server.
- **Persistensi**: perubahan ditulis ke `.data/employees.json`; data bertahan setelah
  server restart dan terlihat sama dari semua browser/tab.
- **Custom controls**: `app-select` dan `app-date-picker` menggantikan kontrol native
  agar tampilan konsisten dengan design system dan aturan bisnis (mis. tanggal
  maksimal hari ini) dapat ditegakkan.
- **Export tanpa library**: `.xlsx` adalah arsip ZIP berisi XML OOXML. `zip.mjs`
  menulis header ZIP + CRC32 sendiri, lalu `xlsx.mjs` menyusun
  `[Content_Types].xml`, relasi, workbook, styles, dan worksheet. Hasilnya file
  Excel asli (bisa dibuka tanpa dialog repair) tanpa dependency runtime tambahan.
- **Cakupan export** adalah seluruh baris yang lolos filter dan sorting
  (`repository.listAll`), bukan hanya halaman aktif.
- **Validasi dua lapis**: form Angular untuk UX, `server/lib/validation.mjs` untuk
  keamanan — payload yang dikirim langsung ke API tetap ditolak dengan `422`.
