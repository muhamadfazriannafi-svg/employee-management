/**
 * Seed data generator for the JSON store.
 *
 * The BFF owns the data, so the generator lives next to the store it feeds.
 * The algorithm is deterministic: every run produces the same 128 records.
 *
 * Each record also carries its organization links (`departmentId`,
 * `groupId`, `jobPositionId`). They are derived from the group name, so the
 * employee data and the organization data can never disagree.
 */

import { organizationLinksForGroup, positionForDepartment } from './organization.seed.mjs';

export const EMPLOYEE_GROUPS = [
  'Engineering',
  'Product',
  'Design',
  'Finance',
  'Human Resources',
  'Marketing',
  'Sales',
  'Operations',
  'Legal',
  'Customer Support',
];

export const EMPLOYEE_STATUSES = ['Active', 'Inactive', 'Probation'];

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

const STATUS_PATTERN = ['Active', 'Active', 'Active', 'Inactive', 'Active', 'Probation'];

const DESCRIPTION_TEMPLATES = [
  'Bergabung sejak awal tim dibentuk dan kini fokus pada pengembangan platform internal.',
  'Bertanggung jawab atas kualitas deliverable tim serta koordinasi lintas divisi.',
  'Menangani kebutuhan operasional harian dan memastikan proses berjalan sesuai SLA.',
  'Terlibat dalam inisiatif transformasi digital dan peningkatan efisiensi proses.',
  'Mengelola dokumentasi teknis serta menjadi penghubung dengan stakeholder utama.',
  'Berperan aktif dalam perencanaan kuartal dan evaluasi capaian tim.',
];

function pad(value, length = 2) {
  return String(value).padStart(length, '0');
}

/** @returns {Array<Record<string, string|number>>} */
export function buildSeedEmployees(count = 128) {
  const usedUsernames = new Map();
  const employees = [];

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

    const group = EMPLOYEE_GROUPS[i % EMPLOYEE_GROUPS.length];
    const links = organizationLinksForGroup(group);
    const position = links ? positionForDepartment(links.departmentId, i) : null;

    employees.push({
      username,
      firstName,
      lastName,
      email: `${username}@company.co.id`,
      birthDate: `${birthYear}-${pad(birthMonth)}-${pad(birthDay)}`,
      basicSalary: 5_800_000 + (i % 17) * 750_000 + (i % 5) * 125_000,
      status: STATUS_PATTERN[i % STATUS_PATTERN.length],
      group,
      departmentId: links?.departmentId ?? null,
      groupId: links?.groupId ?? null,
      jobPositionId: position?.id ?? null,
      description: DESCRIPTION_TEMPLATES[i % DESCRIPTION_TEMPLATES.length],
    });
  }

  return employees;
}
