/**
 * Dashboard aggregates, computed once on the server.
 *
 * The client used to recalculate these from the full employee array; now it
 * only receives the numbers it renders.
 */

const SALARY_BANDS = [
  { label: '< Rp 5 jt', min: 0, max: 5_000_000 },
  { label: 'Rp 5–10 jt', min: 5_000_000, max: 10_000_000 },
  { label: 'Rp 10–15 jt', min: 10_000_000, max: 15_000_000 },
  { label: '≥ Rp 15 jt', min: 15_000_000, max: Number.POSITIVE_INFINITY },
];

const STATUSES = ['Active', 'Probation', 'Inactive'];

export function buildSummary(employees) {
  const total = employees.length;
  const payroll = employees.reduce((sum, employee) => sum + employee.basicSalary, 0);
  const statusCount = (status) => employees.filter((item) => item.status === status).length;

  const groupCounts = new Map();
  for (const employee of employees) {
    groupCounts.set(employee.group, (groupCounts.get(employee.group) ?? 0) + 1);
  }

  return {
    total,
    active: statusCount('Active'),
    probation: statusCount('Probation'),
    inactive: statusCount('Inactive'),
    payroll,
    averageSalary: total === 0 ? 0 : Math.round(payroll / total),
    groupsCovered: groupCounts.size,
    groups: [...groupCounts.entries()].map(([group, count]) => ({ group, count })),
    statuses: STATUSES.map((status) => ({ status, count: statusCount(status) })),
    salaryBands: SALARY_BANDS.map((band) => ({
      label: band.label,
      count: employees.filter(
        (employee) => employee.basicSalary >= band.min && employee.basicSalary < band.max,
      ).length,
    })),
    topPaid: [...employees].sort((a, b) => b.basicSalary - a.basicSalary).slice(0, 5),
  };
}
