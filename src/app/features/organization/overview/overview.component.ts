import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrganizationService } from '../../../core/services/organization.service';
import { IconComponent, IconName } from '../../../shared/components/icon/icon.component';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { RelativeTimePipe } from '../../../shared/pipes/relative-time.pipe';

interface SummaryCard {
  label: string;
  value: number;
  hint: string;
  icon: IconName;
  link: string;
  tone: string;
}

interface DistributionBar {
  id: string;
  name: string;
  code: string;
  count: number;
  percent: number;
  manager: string | null;
  groupCount: number;
  positionCount: number;
}

/**
 * Landing page of the Organization module.
 *
 * Everything is derived from `/api/organization/summary` (counts, per-department
 * headcount, recent activity), so the page stays in sync with the data the
 * three CRUD pages edit. Nothing is hardcoded.
 */
@Component({
  selector: 'app-organization-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    IconComponent,
    EmptyStateComponent,
    RelativeTimePipe,
  ],
  templateUrl: './overview.component.html',
})
export class OrganizationOverviewComponent {
  private readonly organization = inject(OrganizationService);

  readonly summary = this.organization.summary;
  readonly loading = this.organization.summaryLoading;
  readonly error = this.organization.summaryError;

  readonly cards = computed<SummaryCard[]>(() => {
    const summary = this.summary();
    return [
      {
        label: 'Departments',
        value: summary?.totalDepartments ?? 0,
        hint: `${summary?.activeDepartments ?? 0} aktif`,
        icon: 'building',
        link: '/organization/departments',
        tone: 'bg-primary-50 text-primary',
      },
      {
        label: 'Groups',
        value: summary?.totalGroups ?? 0,
        hint: `${summary?.activeGroups ?? 0} aktif`,
        icon: 'layers',
        link: '/organization/groups',
        tone: 'bg-[#ECFDF3] text-[#047857]',
      },
      {
        label: 'Job Positions',
        value: summary?.totalPositions ?? 0,
        hint: `${summary?.activePositions ?? 0} aktif`,
        icon: 'briefcase',
        link: '/organization/positions',
        tone: 'bg-[#F5F3FF] text-[#6D28D9]',
      },
      {
        label: 'Employees',
        value: summary?.totalEmployees ?? 0,
        hint: `${summary?.unassignedEmployees ?? 0} tanpa department`,
        icon: 'users',
        link: '/employees',
        tone: 'bg-[#FEF3C7] text-[#B45309]',
      },
    ];
  });

  /** Department distribution as a horizontal bar chart. */
  readonly distribution = computed<DistributionBar[]>(() => {
    const departments = this.summary()?.departments ?? [];
    const total = departments.reduce((sum, item) => sum + item.employeeCount, 0);

    return departments.map((department) => ({
      id: department.id,
      name: department.name,
      code: department.code,
      count: department.employeeCount,
      percent: total === 0 ? 0 : Math.round((department.employeeCount / total) * 100),
      manager: department.manager
        ? `${department.manager.firstName} ${department.manager.lastName}`
        : null,
      groupCount: department.groupCount,
      positionCount: department.positionCount,
    }));
  });

  readonly recent = computed(() => this.summary()?.recent ?? []);

  readonly largestDepartment = computed(() => this.distribution()[0] ?? null);

  readonly spanOfControl = computed(() => {
    const summary = this.summary();
    if (!summary || summary.totalGroups === 0) {
      return 0;
    }
    return Math.round((summary.totalEmployees / summary.totalGroups) * 10) / 10;
  });

  /** Deep link into the right table for a recent-change entry. */
  linkFor(kind: 'department' | 'group' | 'position'): string {
    if (kind === 'department') {
      return '/organization/departments';
    }
    return kind === 'group' ? '/organization/groups' : '/organization/positions';
  }

  labelFor(kind: 'department' | 'group' | 'position'): string {
    return kind === 'department' ? 'Department' : kind === 'group' ? 'Group' : 'Job position';
  }

  constructor() {
    void this.organization.loadSummary();
  }

  reload(): void {
    void this.organization.loadSummary();
  }
}
