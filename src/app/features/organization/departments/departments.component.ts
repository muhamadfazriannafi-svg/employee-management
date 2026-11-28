import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DepartmentDetail, DepartmentRow } from '../../../core/models/organization';
import { OrganizationService } from '../../../core/services/organization.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StatusChipComponent } from '../../../shared/components/status-chip/status-chip.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ListToolbarComponent } from '../../../shared/components/list-toolbar/list-toolbar.component';
import { SortHeaderComponent } from '../../../shared/components/sort-header/sort-header.component';
import { SelectComponent, SelectOption } from '../../../shared/components/select/select.component';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { DeleteDialogComponent } from '../../../shared/components/delete-dialog/delete-dialog.component';
import { IdrPipe } from '../../../shared/pipes/format.pipes';
import { OrganizationTablePage } from '../shared/organization-table-page';

@Component({
  selector: 'app-departments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    IconComponent,
    StatusChipComponent,
    PaginationComponent,
    EmptyStateComponent,
    ListToolbarComponent,
    SortHeaderComponent,
    SelectComponent,
    DrawerComponent,
    AvatarComponent,
    DeleteDialogComponent,
    IdrPipe,
  ],
  templateUrl: './departments.component.html',
})
export class DepartmentsComponent extends OrganizationTablePage<DepartmentRow> {
  private readonly org = inject(OrganizationService);
  private readonly route = inject(ActivatedRoute);

  readonly kind = 'department' as const;
  readonly path = '/organization/departments';
  readonly resourceLabel = 'department';

  readonly statusOptions: SelectOption[] = [
    { value: '', label: 'All status' },
    { value: 'Active', label: 'Active' },
    { value: 'Inactive', label: 'Inactive' },
  ];

  /** The drawer's content; `null` while it loads. */
  readonly detail = signal<DepartmentDetail | null>(null);

  /** A department can only be removed by moving its children elsewhere. */
  readonly reassignOptions = computed<readonly SelectOption[]>(() => {
    const self = this.pendingDelete()?.id;
    return this.org
      .options()
      .departments.filter((department) => department.id !== self)
      .map((department) => ({ value: department.id, label: department.name }));
  });

  readonly clickable = true;

  protected openFromRoute(): void {
    const open = this.route.snapshot.queryParamMap.get('open');
    if (open) {
      void this.openDrawer(open);
    }
  }

  protected async loadDetail(id: string): Promise<void> {
    this.detail.set(await this.org.findDepartment(id));
  }

  protected async remove(id: string, reassignTo: string | null): Promise<void> {
    await this.org.deleteDepartment(id, reassignTo);
  }

  /** Builds the drop-down filter of the table toolbar. */
  readonly departmentFilterOptions = computed<readonly SelectOption[]>(() =>
    this.org.options().departments.map((department) => ({
      value: department.id,
      label: department.name,
    })),
  );

  async requestDeleteRow(row: DepartmentRow): Promise<void> {
    this.requestDelete({
      id: row.id,
      name: row.name,
      count: row.groupCount + row.employeeCount,
      countLabel: `${row.groupCount} group dan ${row.employeeCount} employee`,
    });
  }
}
