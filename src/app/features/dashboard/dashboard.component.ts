import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EMPLOYEE_GROUPS, EMPLOYEE_STATUSES, EmployeeStatus } from '../../core/models/employee';
import { EmployeeService } from '../../core/services/employee.service';
import { IconComponent, IconName } from '../../shared/components/icon/icon.component';
import { StatusChipComponent } from '../../shared/components/status-chip/status-chip.component';
import { IdrPipe } from '../../shared/pipes/format.pipes';

interface KpiCard {
  label: string;
  value: string;
  hint: string;
  icon: IconName;
  tone: 'primary' | 'success' | 'warning' | 'neutral';
}

interface BarItem {
  label: string;
  count: number;
  /** 0–100, already normalised for rendering. */
  percent: number;
}

interface DonutSegment {
  label: string;
  count: number;
  percent: number;
  color: string;
  /** `stroke-dasharray` value, e.g. "31 69". */
  dash: string;
  /** `stroke-dashoffset` value. */
  offset: number;
}

interface SalaryBand {
  label: string;
  count: number;
  percent: number;
}

const STATUS_COLORS: Record<EmployeeStatus, string> = {
  Active: '#16A34A',
  Probation: '#D97706',
  Inactive: '#94A3B8',
};

const SALARY_BANDS = [
  { label: '< Rp 5 jt', max: 5_000_000 },
  { label: 'Rp 5–10 jt', max: 10_000_000 },
  { label: 'Rp 10–15 jt', max: 15_000_000 },
  { label: '≥ Rp 15 jt', max: Number.POSITIVE_INFINITY },
];

const DONUT_RADIUS = 42;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, StatusChipComponent, IdrPipe],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent {
  private readonly employeeService = inject(EmployeeService);

  readonly employees = this.employeeService.all;

  // --- KPI ---
  readonly kpis = computed<KpiCard[]>(() => {
    const list = this.employees();
    const total = list.length;
    const active = list.filter((item) => item.status === 'Active').length;
    const payroll = list.reduce((sum, item) => sum + item.basicSalary, 0);
    const average = total === 0 ? 0 : Math.round(payroll / total);
    const activePercent = total === 0 ? 0 : Math.round((active / total) * 100);

    return [
      {
        label: 'Total Employees',
        value: String(total),
        hint: `${this.groupsCovered()} group aktif`,
        icon: 'users',
        tone: 'primary',
      },
      {
        label: 'Active Employees',
        value: String(active),
        hint: `${activePercent}% dari total`,
        icon: 'check',
        tone: 'success',
      },
      {
        label: 'Total Payroll',
        value: this.compactCurrency(payroll),
        hint: 'per bulan',
        icon: 'currency',
        tone: 'warning',
      },
      {
        label: 'Average Salary',
        value: this.compactCurrency(average),
        hint: 'per employee / bulan',
        icon: 'reports',
        tone: 'neutral',
      },
    ];
  });

  readonly groupsCovered = computed(() => new Set(this.employees().map((item) => item.group)).size);

  // --- Headcount per group (horizontal bars) ---
  readonly groupBars = computed<BarItem[]>(() => {
    const list = this.employees();
    const counts = EMPLOYEE_GROUPS.map((group) => ({
      label: group,
      count: list.filter((item) => item.group === group).length,
    }));
    const max = Math.max(1, ...counts.map((item) => item.count));

    return counts
      .sort((a, b) => b.count - a.count)
      .map((item) => ({
        ...item,
        percent: Math.round((item.count / max) * 100),
      }));
  });

  // --- Status distribution (donut) ---
  readonly statusSegments = computed<DonutSegment[]>(() => {
    const list = this.employees();
    const total = Math.max(1, list.length);
    let consumed = 0;

    return EMPLOYEE_STATUSES.map((status) => {
      const count = list.filter((item) => item.status === status).length;
      const percent = Math.round((count / total) * 100);
      const length = (count / total) * DONUT_CIRCUMFERENCE;
      const segment: DonutSegment = {
        label: status,
        count,
        percent,
        color: STATUS_COLORS[status],
        dash: `${length} ${DONUT_CIRCUMFERENCE - length}`,
        offset: -consumed,
      };
      consumed += length;
      return segment;
    });
  });

  readonly donutRadius = DONUT_RADIUS;
  readonly donutCircumference = DONUT_CIRCUMFERENCE;

  // --- Salary bands ---
  readonly salaryBands = computed<SalaryBand[]>(() => {
    const list = this.employees();
    const total = Math.max(1, list.length);
    let previousMax = 0;

    return SALARY_BANDS.map((band) => {
      const count = list.filter(
        (item) => item.basicSalary >= previousMax && item.basicSalary < band.max,
      ).length;
      previousMax = band.max;

      return {
        label: band.label,
        count,
        percent: Math.round((count / total) * 100),
      };
    });
  });

  // --- Top paid employees ---
  readonly topPaid = computed(() =>
    [...this.employees()].sort((a, b) => b.basicSalary - a.basicSalary).slice(0, 5),
  );

  readonly toneClasses: Record<KpiCard['tone'], string> = {
    primary: 'bg-primary-50 text-primary',
    success: 'bg-[#ECFDF3] text-[#047857]',
    warning: 'bg-[#FEF3C7] text-[#B45309]',
    neutral: 'bg-slate-100 text-slate-600',
  };

  private compactCurrency(value: number): string {
    const million = value / 1_000_000;
    const formatted = new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(million);
    return `Rp ${formatted} jt`;
  }

  initials(firstName: string, lastName: string): string {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  }
}
