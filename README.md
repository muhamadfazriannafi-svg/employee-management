# Employee Management — Backoffice Frontend

Mini project untuk **Technical Assessment Backoffice — Frontend (Angular)**.

Aplikasi backoffice employee management yang dibangun **full frontend** tanpa backend.
Seluruh data dummy disimpan di dalam aplikasi dan dipersist ke `localStorage`, sesuai
brief yang memperbolehkan data di-hardcode.

**Demo credential**

| Username | Password   |
| -------- | ---------- |
| `admin`  | `admin123` |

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

- Input **username** & **password** dengan validasi required.
- Tombol show/hide password.
- Login **fungsional** dengan credential hardcoded (lihat tabel di atas).
- State loading saat submit dan pesan error bila credential salah.
- Session disimpan di `localStorage`, dipulihkan saat halaman di-refresh.

### 2. Dashboard

Ringkasan kondisi karyawan, seluruh chart dibuat dengan **SVG/CSS murni**
(tanpa library chart tambahan):

- **4 KPI card**: Total Employees, Active Employees, Total Payroll, Average Salary.
- **Headcount per Group** — bar horizontal untuk 10 group.
- **Status Distribution** — donut chart Active / Probation / Inactive.
- **Salary Bands** — sebaran gaji per rentang.
- **Top 5 Highest Paid** — tabel karyawan dengan gaji tertinggi, nama dapat diklik
  menuju halaman detail.

### 3. Employee List

- **128 dummy employee** (requirement: minimal 100), 10 group, 3 status.
- **Searching 3 parameter dengan kombinasi AND**: `username` **AND** `group`
  **AND** `status`.
  - Filter `group` berupa **multi-select** (checkbox) dengan search box di dalamnya.
  - Input username memakai debounce 300 ms.
- **Sorting** pada kolom Username, Name, Birth Date, dan Basic Salary (asc/desc).
- **Paging** lengkap dengan pilihan jumlah data per halaman: 5 / 10 / 25 / 50 / 100.
- Tombol **Add Employee** → navigasi ke halaman form.
- Kolom **Action**:
  - **Edit** → notifikasi **kuning**, lalu membuka form dalam mode edit
    (data ter-prefill).
  - **Delete** → notifikasi **merah**, dengan dialog konfirmasi sebelum data
    benar-benar dihapus.
- Chip **"Filter aktif"** yang memperlihatkan kombinasi filter yang sedang berjalan.
- Responsive: tabel berubah menjadi **card list** di layar kecil.

### 4. Add / Edit Employee

- Seluruh atribut employee **mandatory** (9 field) — tombol Save baru aktif setelah
  seluruh form valid.
- **Birth Date** memakai calendar picker custom:
  - tanggal setelah hari ini **disabled**, sehingga tidak bisa dipilih;
  - validasi tambahan `notFutureDateValidator` di level form;
  - navigasi bulan/tahun: klik judul kalender untuk pindah ke mode pilih bulan,
    klik lagi untuk mode pilih tahun (12 tahun per halaman).
- **Email** divalidasi formatnya (`Validators.email`).
- **Basic Salary** hanya menerima angka dan otomatis diformat pemisah ribuan saat
  diketik.
- **Group** berupa dropdown dengan search box, berisi **10 dummy group**.
- **Status** berupa dropdown (Active / Inactive / Probation).
- Tombol **Save** menyimpan data, **Cancel** kembali ke Employee List.
- Route yang sama dipakai untuk **mode edit** (`/employees/:username/edit`); judul
  tombol berubah menjadi "Save Changes" dan Cancel kembali ke halaman detail.

### 5. Employee Detail

- Menampilkan seluruh atribut employee dengan formatting:
  - `birthDate` → `12 April 1996`
  - `basicSalary` → `Rp 12.500.000,00`
- Tombol **OK** kembali ke Employee List **tanpa menghilangkan** pencarian, filter,
  sorting, maupun halaman yang sedang aktif. State list disimpan di
  `EmployeeService`, bukan di komponen.

### Tambahan

- Sidebar responsive: tetap di viewport (sticky) di desktop, menjadi off-canvas
  drawer di mobile.
- Topbar sticky dengan breadcrumb.
- Menu yang belum memiliki halaman (Groups, Reports, Settings) ditandai badge
  **"Soon"** dan tidak dapat diklik.
- Toast notification memakai `MatSnackBar` dengan warna berbeda:
  hijau (sukses), kuning (edit), merah (delete / error).

---

## 🧱 Tech Stack

| Layer       | Teknologi                                                           |
| ----------- | ------------------------------------------------------------------- |
| Framework   | Angular **22.3** — standalone components, signals, zoneless         |
| UI          | Angular Material 22.3 (snackbar) + **Tailwind CSS 3**               |
| Form        | Reactive Forms + custom validator                                   |
| State       | Angular **signals** (`signal`, `computed`, `linkedSignal`, `input`) |
| Persistence | `localStorage`                                                      |
| Language    | TypeScript 6                                                        |
| Build       | `@angular/build` (esbuild + Vite dev server)                        |
| Test        | Vitest 5                                                            |

Tidak ada library chart, date picker, atau state management tambahan — komponen
`app-select`, `app-date-picker`, `app-confirm-dialog`, dan chart dashboard dibuat
sendiri agar konsisten dengan design system.

---

## 🚀 Cara Menjalankan

### Environment

| Kebutuhan | Versi                                          |
| --------- | ---------------------------------------------- |
| Node.js   | **≥ 20.19** (disarankan 22 LTS)                |
| npm       | ≥ 10                                           |
| Browser   | Chrome / Edge / Firefox / Safari versi terbaru |

Cek versi Node:

```bash
node -v
npm -v
```

### Instalasi

```bash
# 1. clone repo
git clone <url-repo>
cd employee-management

# 2. install dependency
npm install

# 3. jalankan dev server
npm start
```

Buka **http://localhost:4200**, lalu login dengan `admin` / `admin123`.

### Script lain

```bash
npm start        # dev server (http://localhost:4200)
npm run build    # production build ke dist/employee-management/browser
npm test         # unit test (Vitest, watch mode)
npm test -- --watch=false   # unit test sekali jalan
npm run watch    # build development dengan watch mode
```

### Catatan

- Tidak perlu environment variable, API key, atau database.
- Data di-seed otomatis (128 employee) saat aplikasi pertama kali dibuka.
- Key `localStorage` yang dipakai:
  - `em.employees.v1` — data employee
  - `em.session.v1` — session login
- Menghapus kedua key tersebut (DevTools → Application → Local Storage) akan
  mengembalikan aplikasi ke kondisi awal.
- Data bersifat lokal per browser; tidak ada network request ke backend.

---

## 📁 Struktur Project

```
src/
├─ app/
│  ├─ core/
│  │  ├─ data/employees.seed.ts        # generator 128 dummy employee
│  │  ├─ guards/auth.guard.ts          # authGuard & guestGuard
│  │  ├─ models/employee.ts            # tipe, 10 group, 3 status, query model
│  │  └─ services/
│  │     ├─ auth.service.ts            # login/logout, session signal
│  │     └─ employee.service.ts        # CRUD + search/sort/paging (signals)
│  ├─ features/
│  │  ├─ auth/login/                   # halaman login
│  │  ├─ dashboard/                    # KPI + chart + top paid
│  │  └─ employees/
│  │     ├─ list/                      # tabel, filter, sorting, paging, delete
│  │     ├─ add/                        # form add + mode edit
│  │     └─ detail/                    # detail + formatting
│  ├─ layouts/app-shell/               # sidebar + topbar + drawer mobile
│  ├─ shared/
│  │  ├─ components/
│  │  │  ├─ confirm-dialog/            # dialog konfirmasi delete
│  │  │  ├─ date-picker/               # calendar picker custom
│  │  │  ├─ icon/                      # icon set SVG
│  │  │  ├─ select/                    # dropdown single & multi + search
│  │  │  ├─ status-chip/               # chip status berwarna
│  │  │  └─ toast/                     # snackbar hijau/kuning/merah
│  │  └─ pipes/format.pipes.ts         # Rupiah & tanggal panjang
│  ├─ app.config.ts
│  ├─ app.routes.ts
│  └─ app.ts
├─ index.html
├─ main.ts
└─ styles.scss                          # design tokens + Tailwind layers
```

---

## 🎨 Design

Style: **Clean Corporate SaaS** — dominan putih, biru korporat `#1B4DB1`, banyak
whitespace, fokus pada keterbacaan data tabel.

- Responsive penuh: sidebar → drawer di mobile, tabel → card list, form 2 kolom → 1 kolom.
- Aksesibilitas: `aria-label` pada icon button, `aria-sort` pada header tabel,
  `aria-multiselectable` pada dropdown multi, fokus ring, kontras teks AA.
- Warna notifikasi mengikuti requirement: **edit = kuning**, **delete = merah**.

---

## 📝 Catatan Implementasi

- **Searching AND**: filter `username`, `group`, dan `status` digabung dengan logika
  AND — semua kondisi harus terpenuhi. Di dalam filter `group` (multi-select),
  beberapa group digabung dengan OR, lalu di-AND-kan dengan filter lainnya.
- **State list tidak hilang**: query pencarian, filter, sorting, dan halaman aktif
  disimpan pada `EmployeeService` (bukan di komponen), sehingga kembali dari Detail
  mengembalikan tampilan list yang sama.
- **Edit & Delete fungsional**: brief meminta tombol action sebagai dummy dengan
  notifikasi berwarna. Implementasi ini mempertahankan notifikasi tersebut
  (kuning/merah) sekaligus membuat aksinya benar-benar bekerja — edit membuka form
  ter-prefill, delete meminta konfirmasi lalu menghapus data secara permanen.
- **Persistensi**: perubahan data disimpan ke `localStorage` sehingga tetap ada
  setelah refresh. Daftar yang sengaja dikosongkan tetap kosong (tidak di-seed ulang).
- **Custom controls**: `app-select` dan `app-date-picker` menggantikan kontrol native
  agar tampilan konsisten dengan design system dan aturan bisnis (mis. tanggal maksimal
  hari ini) dapat ditegakkan.
