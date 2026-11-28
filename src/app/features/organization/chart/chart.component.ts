import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChartDepartment } from '../../../core/models/organization';
import { OrganizationService } from '../../../core/services/organization.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';

/**
 * Company → Department → Group → Employee tree.
 *
 * Departments start expanded and groups stay collapsed, so the first view is a
 * readable five-line structure instead of a 128-row wall. Each level can be
 * toggled independently, and `expandAll`/`collapseAll` switch the whole tree.
 */
@Component({
  selector: 'app-organization-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, AvatarComponent],
  templateUrl: './chart.component.html',
})
export class OrganizationChartComponent {
  private readonly organization = inject(OrganizationService);

  readonly chart = this.organization.chart;
  readonly loading = this.organization.chartLoading;
  readonly error = this.organization.chartError;

  readonly expandedDepartments = signal<ReadonlySet<string>>(new Set<string>());
  readonly expandedGroups = signal<ReadonlySet<string>>(new Set<string>());

  readonly departments = computed(() => this.chart()?.departments ?? []);

  readonly totalGroups = computed(() =>
    this.departments().reduce((sum, department) => sum + department.groups.length, 0),
  );

  readonly categoryCounts = computed(() => {
    const departments = this.departments();
    return {
      departments: departments.length,
      groups: departments.reduce((sum, department) => sum + department.groups.length, 0),
      employees: departments.reduce((sum, department) => sum + department.totalEmployees, 0),
    };
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    await this.organization.loadChart();
    const data = this.chart();
    if (data) {
      this.expandedDepartments.set(new Set(data.departments.map((department) => department.id)));
    }
  }

  isDepartmentOpen(id: string): boolean {
    return this.expandedDepartments().has(id);
  }

  isGroupOpen(id: string): boolean {
    return this.expandedGroups().has(id);
  }

  toggleDepartment(id: string): void {
    this.expandedDepartments.update((current) => toggle(current, id));
  }

  toggleGroup(id: string): void {
    this.expandedGroups.update((current) => toggle(current, id));
  }

  expandAll(): void {
    const data = this.chart();
    if (!data) {
      return;
    }
    this.expandedDepartments.set(new Set(data.departments.map((department) => department.id)));
    this.expandedGroups.set(
      new Set(
        data.departments.flatMap((department) =>
          department.groups.map((group) => group.id),
        ),
      ),
    );
  }

  collapseAll(): void {
    this.expandedDepartments.set(new Set<string>());
    this.expandedGroups.set(new Set<string>());
  }

  groupSummary(department: ChartDepartment): string {
    const count = department.groups.length;
    return `${count} group${count === 1 ? '' : 's'}`;
  }

  initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }
}

function toggle(current: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(current);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}
