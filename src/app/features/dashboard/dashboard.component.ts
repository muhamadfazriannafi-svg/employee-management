import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EMPLOYEE_STATUSES, Employee, EmployeeStatus } from '../../core/models/employee';
import { DashboardService } from '../../core/services/dashboard.service';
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
  Active: 'var(--tone-active-text)',
  Probation: 'var(--tone-probation-text)',
  Inactive: 'var(--tone-neutral-text)',
};

const DONUT_RADIUS = 42;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, StatusChipComponent, IdrPipe],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent {
  private readonly dashboardService = inject(DashboardService);

  readonly loading = this.dashboardService.loading;
  readonly error = this.dashboardService.error;
  private readonly summary = this.dashboardService.summary;

  readonly groupsCovered = computed(() => this.summary()?.groupsCovered ?? 0);

  /** Used by the donut centre and the page header. */
  readonly totalEmployees = computed(() => this.summary()?.total ?? 0);

  constructor() {
    void this.dashboardService.load();
  }

  // --- KPI ---
  readonly kpis = computed<KpiCard[]>(() => {
    const summary = this.summary();
    const total = summary?.total ?? 0;
    const active = summary?.active ?? 0;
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
        value: this.compactCurrency(summary?.payroll ?? 0),
        hint: 'per bulan',
        icon: 'currency',
        tone: 'warning',
      },
      {
        label: 'Average Salary',
        value: this.compactCurrency(summary?.averageSalary ?? 0),
        hint: 'per employee / bulan',
        icon: 'reports',
        tone: 'neutral',
      },
    ];
  });

  // --- Headcount per group (horizontal bars) ---
  readonly groupBars = computed<BarItem[]>(() => {
    const counts = this.summary()?.groups ?? [];
    const max = Math.max(1, ...counts.map((item) => item.count));

    return [...counts]
      .sort((a, b) => b.count - a.count)
      .map((item) => ({
        label: item.group,
        count: item.count,
        percent: Math.round((item.count / max) * 100),
      }));
  });

  // --- Status distribution (donut) ---
  readonly statusSegments = computed<DonutSegment[]>(() => {
    const summary = this.summary();
    const counts = new Map((summary?.statuses ?? []).map((item) => [item.status, item.count]));
    const total = Math.max(1, summary?.total ?? 0);
    let consumed = 0;

    return EMPLOYEE_STATUSES.map((status) => {
      const count = counts.get(status) ?? 0;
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
    const summary = this.summary();
    const total = Math.max(1, summary?.total ?? 0);

    return (summary?.salaryBands ?? []).map((band) => ({
      label: band.label,
      count: band.count,
      percent: Math.round((band.count / total) * 100),
    }));
  });

  // --- Top paid employees ---
  readonly topPaid = computed<Employee[]>(() => this.summary()?.topPaid ?? []);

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
