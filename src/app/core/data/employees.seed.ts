import { Employee, EmployeeGroup, EmployeeStatus, EMPLOYEE_GROUPS } from '../models/employee';

/**
 * Deterministic dummy data set.
 *
 * The brief asks for "setidaknya 100 dummy data", so we generate 128 records
 * without any external dependency. Keeping the generator deterministic means
 * every reload shows the same list (good for demos and reviews).
 */

const FIRST_NAMES = [
  'Anisa',
  'Budi',
  'Citra',
  'Dimas',
  'Eka',
  'Fajar',
  'Gita',
  'Hadi',
  'Indah',
  'Joko',
  'Kartika',
  'Lukman',
  'Maya',
  'Nanda',
  'Oka',
  'Putri',
  'Rangga',
  'Sari',
  'Taufik',
  'Umi',
  'Vino',
  'Wulan',
  'Yoga',
  'Zahra',
];

const LAST_NAMES = [
  'Permata',
  'Santoso',
  'Dewi',
  'Prakoso',
  'Wulandari',
  'Nugroho',
  'Lestari',
  'Kusuma',
  'Safitri',
  'Wibowo',
  'Handayani',
  'Saputra',
  'Anggraini',
  'Hidayat',
  'Maulana',
  'Ramadhani',
  'Firmansyah',
  'Utami',
  'Setiawan',
  'Rahmawati',
  'Prasetyo',
  'Oktaviani',
  'Siregar',
  'Halim',
];

const STATUS_PATTERN: EmployeeStatus[] = [
  'Active',
  'Active',
  'Active',
  'Inactive',
  'Active',
  'Probation',
];

const DESCRIPTION_TEMPLATES = [
  'Bergabung sejak awal tim dibentuk dan kini fokus pada pengembangan platform internal.',
  'Bertanggung jawab atas kualitas deliverable tim serta koordinasi lintas divisi.',
  'Menangani kebutuhan operasional harian dan memastikan proses berjalan sesuai SLA.',
  'Terlibat dalam inisiatif transformasi digital dan peningkatan efisiensi proses.',
  'Mengelola dokumentasi teknis serta menjadi penghubung dengan stakeholder utama.',
  'Berperan aktif dalam perencanaan kuartal dan evaluasi capaian tim.',
];

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

export function buildDummyEmployees(count = 128): Employee[] {
  const usedUsernames = new Map<string, number>();
  const employees: Employee[] = [];

  for (let i = 0; i < count; i++) {
    const firstName = FIRST_NAMES[i % FIRST_NAMES.length];
    const lastName = LAST_NAMES[(i * 5 + 3) % LAST_NAMES.length];

    const baseUsername = `${firstName}.${lastName}`.toLowerCase();
    const seen = (usedUsernames.get(baseUsername) ?? 0) + 1;
    usedUsernames.set(baseUsername, seen);
    const username = seen === 1 ? baseUsername : `${baseUsername}${seen}`;

    const birthYear = 1978 + (i % 22);
    const birthMonth = (i % 12) + 1;
    const birthDay = (i % 27) + 1;

    const group = EMPLOYEE_GROUPS[i % EMPLOYEE_GROUPS.length] as EmployeeGroup;
    const status = STATUS_PATTERN[i % STATUS_PATTERN.length];

    employees.push({
      username,
      firstName,
      lastName,
      email: `${username}@company.co.id`,
      birthDate: `${birthYear}-${pad(birthMonth)}-${pad(birthDay)}`,
      basicSalary: 5_800_000 + (i % 17) * 750_000 + (i % 5) * 125_000,
      status,
      group,
      description: DESCRIPTION_TEMPLATES[i % DESCRIPTION_TEMPLATES.length],
    });
  }

  return employees;
}
