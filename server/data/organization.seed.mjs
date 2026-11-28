/**
 * Seed data for the Organization module.
 *
 * One company, five departments, ten groups and fifteen job positions. The ten
 * group names are the same ten names the Employee form offers, so every
 * employee's `group` string points at a real record here. That keeps the
 * assessment requirement ("10 dummy group names") and the organization
 * relationship in sync.
 *
 * This module intentionally does not import the employee seed: managers and
 * group leaders are picked from the generated employees by
 * `buildOrganizationSeed(...)`, which keeps the dependency one-directional.
 */

export const DEPARTMENTS = [
  {
    id: 'dept-eng',
    code: 'ENG',
    name: 'Engineering',
    description:
      'Bertanggung jawab atas pengembangan produk, kualitas rilis, dan arsitektur platform.',
    status: 'Active',
  },
  {
    id: 'dept-hrd',
    code: 'HRD',
    name: 'Human Resources',
    description: 'Mengelola rekrutmen, pengembangan karyawan, dan administrasi personalia.',
    status: 'Active',
  },
  {
    id: 'dept-fin',
    code: 'FIN',
    name: 'Finance',
    description: 'Mengatur perencanaan keuangan, pembukuan, pajak, dan kepatuhan legal.',
    status: 'Active',
  },
  {
    id: 'dept-mkt',
    code: 'MKT',
    name: 'Marketing',
    description: 'Menangani pemasaran digital, komunikasi merek, dan pertumbuhan penjualan.',
    status: 'Active',
  },
  {
    id: 'dept-ops',
    code: 'OPS',
    name: 'Operations',
    description: 'Memastikan proses operasional harian dan layanan pelanggan berjalan sesuai SLA.',
    status: 'Active',
  },
];

export const GROUPS = [
  {
    id: 'grp-eng',
    code: 'ENG-CORE',
    name: 'Engineering',
    departmentId: 'dept-eng',
    description: 'Tim inti platform yang menangani pengembangan fitur lintas produk.',
    status: 'Active',
  },
  {
    id: 'grp-prd',
    code: 'ENG-PROD',
    name: 'Product',
    departmentId: 'dept-eng',
    description: 'Menentukan arah produk, prioritas backlog, dan kebutuhan pengguna.',
    status: 'Active',
  },
  {
    id: 'grp-dsn',
    code: 'ENG-DSGN',
    name: 'Design',
    departmentId: 'dept-eng',
    description: 'Merancang pengalaman pengguna dan sistem desain antarmuka.',
    status: 'Active',
  },
  {
    id: 'grp-hrs',
    code: 'HRD-PPL',
    name: 'Human Resources',
    departmentId: 'dept-hrd',
    description: 'Rekrutmen, onboarding, dan program pengembangan karyawan.',
    status: 'Active',
  },
  {
    id: 'grp-fin',
    code: 'FIN-ACC',
    name: 'Finance',
    departmentId: 'dept-fin',
    description: 'Pembukuan, penggajian, dan pelaporan keuangan bulanan.',
    status: 'Active',
  },
  {
    id: 'grp-lgl',
    code: 'FIN-LEG',
    name: 'Legal',
    departmentId: 'dept-fin',
    description: 'Kontrak, kepatuhan, dan pendampingan hukum perusahaan.',
    status: 'Active',
  },
  {
    id: 'grp-mkt',
    code: 'MKT-BRND',
    name: 'Marketing',
    departmentId: 'dept-mkt',
    description: 'Kampanye digital, konten, dan komunikasi merek.',
    status: 'Active',
  },
  {
    id: 'grp-sls',
    code: 'MKT-SLS',
    name: 'Sales',
    departmentId: 'dept-mkt',
    description: 'Akuisisi pelanggan baru dan pengelolaan akun korporat.',
    status: 'Active',
  },
  {
    id: 'grp-ops',
    code: 'OPS-CORE',
    name: 'Operations',
    departmentId: 'dept-ops',
    description: 'Perencanaan proses, vendor, dan efisiensi operasional.',
    status: 'Active',
  },
  {
    id: 'grp-cst',
    code: 'OPS-CS',
    name: 'Customer Support',
    departmentId: 'dept-ops',
    description: 'Layanan pelanggan, penanganan tiket, dan kualitas respons.',
    status: 'Active',
  },
];

export const POSITIONS = [
  {
    id: 'pos-software-engineer',
    code: 'SE',
    name: 'Software Engineer',
    level: 'Mid',
    departmentId: 'dept-eng',
    description: 'Membangun dan memelihara fitur aplikasi.',
    status: 'Active',
  },
  {
    id: 'pos-senior-software-engineer',
    code: 'SSE',
    name: 'Senior Software Engineer',
    level: 'Senior',
    departmentId: 'dept-eng',
    description: 'Memimpin desain teknis dan mentoring engineer lain.',
    status: 'Active',
  },
  {
    id: 'pos-frontend-developer',
    code: 'FED',
    name: 'Frontend Developer',
    level: 'Mid',
    departmentId: 'dept-eng',
    description: 'Mengembangkan antarmuka web yang responsif dan aksesibel.',
    status: 'Active',
  },
  {
    id: 'pos-backend-developer',
    code: 'BED',
    name: 'Backend Developer',
    level: 'Mid',
    departmentId: 'dept-eng',
    description: 'Mengembangkan API, integrasi data, dan layanan internal.',
    status: 'Active',
  },
  {
    id: 'pos-qa-engineer',
    code: 'QAE',
    name: 'QA Engineer',
    level: 'Mid',
    departmentId: 'dept-eng',
    description: 'Menyusun skenario uji dan menjaga kualitas rilis.',
    status: 'Active',
  },
  {
    id: 'pos-product-manager',
    code: 'PM',
    name: 'Product Manager',
    level: 'Lead',
    departmentId: 'dept-eng',
    description: 'Menyelaraskan kebutuhan bisnis dengan roadmap produk.',
    status: 'Active',
  },
  {
    id: 'pos-ui-ux-designer',
    code: 'UXD',
    name: 'UI/UX Designer',
    level: 'Mid',
    departmentId: 'dept-eng',
    description: 'Merancang alur, wireframe, dan komponen antarmuka.',
    status: 'Active',
  },
  {
    id: 'pos-hr-staff',
    code: 'HRS',
    name: 'HR Staff',
    level: 'Junior',
    departmentId: 'dept-hrd',
    description: 'Mendukung administrasi personalia dan rekrutmen.',
    status: 'Active',
  },
  {
    id: 'pos-hr-manager',
    code: 'HRM',
    name: 'HR Manager',
    level: 'Lead',
    departmentId: 'dept-hrd',
    description: 'Mengelola strategi SDM dan kebijakan personalia.',
    status: 'Active',
  },
  {
    id: 'pos-finance-manager',
    code: 'FIM',
    name: 'Finance Manager',
    level: 'Lead',
    departmentId: 'dept-fin',
    description: 'Mengawasi anggaran, laporan keuangan, dan kontrol internal.',
    status: 'Active',
  },
  {
    id: 'pos-accountant',
    code: 'ACT',
    name: 'Accountant',
    level: 'Mid',
    departmentId: 'dept-fin',
    description: 'Menyusun jurnal, rekonsiliasi, dan laporan pajak.',
    status: 'Active',
  },
  {
    id: 'pos-legal-counsel',
    code: 'LGC',
    name: 'Legal Counsel',
    level: 'Senior',
    departmentId: 'dept-fin',
    description: 'Meninjau kontrak dan memastikan kepatuhan regulasi.',
    status: 'Active',
  },
  {
    id: 'pos-marketing-specialist',
    code: 'MKS',
    name: 'Marketing Specialist',
    level: 'Mid',
    departmentId: 'dept-mkt',
    description: 'Menjalankan kampanye digital dan mengukur performanya.',
    status: 'Active',
  },
  {
    id: 'pos-sales-executive',
    code: 'SLE',
    name: 'Sales Executive',
    level: 'Mid',
    departmentId: 'dept-mkt',
    description: 'Mengelola pipeline penjualan dan hubungan pelanggan.',
    status: 'Active',
  },
  {
    id: 'pos-customer-support-officer',
    code: 'CSO',
    name: 'Customer Support Officer',
    level: 'Junior',
    departmentId: 'dept-ops',
    description: 'Menangani pertanyaan pelanggan dan eskalasi tiket.',
    status: 'Active',
  },
];

export const ORGANIZATION_STATUSES = ['Active', 'Inactive'];
export const POSITION_LEVELS = ['Junior', 'Mid', 'Senior', 'Lead'];

/** The ten group names offered by the Employee form, in display order. */
export const EMPLOYEE_GROUP_NAMES = GROUPS.map((group) => group.name);

const GROUP_BY_NAME = new Map(GROUPS.map((group) => [group.name, group]));
const DEPARTMENT_BY_ID = new Map(DEPARTMENTS.map((department) => [department.id, department]));

/** Positions grouped per department, in seed order. */
const POSITIONS_BY_DEPARTMENT = DEPARTMENTS.map((department) => ({
  departmentId: department.id,
  positions: POSITIONS.filter((position) => position.departmentId === department.id),
}));

/**
 * Resolves the organization links for an employee from its group name.
 *
 * @param {string} groupName
 * @returns {{ groupId: string, departmentId: string } | null}
 */
export function organizationLinksForGroup(groupName) {
  const group = GROUP_BY_NAME.get(groupName);
  if (!group) {
    return null;
  }
  return { groupId: group.id, departmentId: group.departmentId };
}

/** @param {string} code */
export function departmentByCode(code) {
  return DEPARTMENTS.find((department) => department.code === code) ?? null;
}

/**
 * Picks a position that belongs to the employee's department.
 *
 * @param {string} departmentId
 * @param {number} index stable employee index, so the seed stays deterministic
 */
export function positionForDepartment(departmentId, index) {
  const entry = POSITIONS_BY_DEPARTMENT.find((item) => item.departmentId === departmentId);
  if (!entry || entry.positions.length === 0) {
    return null;
  }
  return entry.positions[index % entry.positions.length];
}

/**
 * Completes the seed with references to real employees (managers and leaders)
 * and with timestamps, so the overview's "Recent Changes" panel has data on a
 * fresh install. Timestamps are relative to boot time and staggered per record.
 *
 * @param {Array<{username: string, group: string, basicSalary: number}>} employees
 * @param {Date} [now]
 */
export function buildOrganizationSeed(employees, now = new Date()) {
  const base = now.getTime();
  const hoursAgo = (hours) => new Date(base - hours * 3_600_000).toISOString();

  const bestIn = (predicate) =>
    employees
      .filter(predicate)
      .reduce(
        (best, employee) => (best === null || employee.basicSalary > best.basicSalary ? employee : best),
        /** @type {null | {username: string, group: string, basicSalary: number}} */ (null),
      )?.username ?? null;

  const groupIdsByDepartment = new Map();
  for (const group of GROUPS) {
    const list = groupIdsByDepartment.get(group.departmentId) ?? [];
    list.push(group.id);
    groupIdsByDepartment.set(group.departmentId, list);
  }

  return {
    departments: DEPARTMENTS.map((department, index) => ({
      ...department,
      managerUsername:
        bestIn((employee) => {
          const links = organizationLinksForGroup(employee.group);
          return links?.departmentId === department.id;
        }) ?? null,
      createdAt: hoursAgo(2 + index * 5),
      updatedAt: null,
    })),
    groups: GROUPS.map((group, index) => ({
      ...group,
      leaderUsername: bestIn((employee) => employee.group === group.name) ?? null,
      createdAt: hoursAgo(30 + index * 6),
      updatedAt: null,
    })),
    positions: POSITIONS.map((position, index) => ({
      ...position,
      createdAt: hoursAgo(100 + index * 8),
      updatedAt: null,
    })),
  };
}

/**
 * Backfills organization links on employees that predate this module.
 *
 * @template {{group: string, groupId?: string, departmentId?: string, jobPositionId?: string}} T
 * @param {T[]} employees
 * @returns {{ employees: T[], changed: number }}
 */
export function backfillEmployeeLinks(employees) {
  let changed = 0;
  let index = 0;

  const next = employees.map((employee) => {
    const links = organizationLinksForGroup(employee.group);
    if (!links) {
      index += 1;
      return employee;
    }

    if (employee.groupId === links.groupId && employee.departmentId === links.departmentId &&
        employee.jobPositionId) {
      index += 1;
      return employee;
    }

    const position = positionForDepartment(links.departmentId, index);
    index += 1;
    changed += 1;
    return {
      ...employee,
      groupId: links.groupId,
      departmentId: links.departmentId,
      jobPositionId: employee.jobPositionId ?? position?.id ?? null,
    };
  });

  return { employees: next, changed };
}

export { DEPARTMENT_BY_ID, GROUP_BY_NAME };
