import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { GroupDetail, GroupRow } from '../../../core/models/organization';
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
  selector: 'app-groups',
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
  templateUrl: './groups.component.html',
})
export class GroupsComponent extends OrganizationTablePage<GroupRow> {
  private readonly org = inject(OrganizationService);
  private readonly route = inject(ActivatedRoute);

  readonly kind = 'group' as const;
  readonly path = '/organization/groups';
  readonly resourceLabel = 'group';

  readonly statusOptions: SelectOption[] = [
    { value: '', label: 'All status' },
    { value: 'Active', label: 'Active' },
    { value: 'Inactive', label: 'Inactive' },
  ];

  readonly detail = signal<GroupDetail | null>(null);

  readonly departmentFilterOptions = computed<readonly SelectOption[]>(() =>
    this.org.options().departments.map((department) => ({
      value: department.id,
      label: department.name,
    })),
  );

  /** Employees of a group can move to any other group. */
  readonly reassignOptions = computed<readonly SelectOption[]>(() => {
    const self = this.pendingDelete()?.id;
    return this.org
      .options()
      .groups.filter((group) => group.id !== self)
      .map((group) => ({ value: group.id, label: group.name }));
  });

  protected openFromRoute(): void {
    const open = this.route.snapshot.queryParamMap.get('open');
    if (open) {
      void this.openDrawer(open);
    }
  }

  protected async loadDetail(id: string): Promise<void> {
    this.detail.set(await this.org.findGroup(id));
  }

  protected async remove(id: string, reassignTo: string | null): Promise<void> {
    await this.org.deleteGroup(id, reassignTo);
  }

  requestDeleteRow(row: GroupRow): void {
    this.requestDelete({
      id: row.id,
      name: row.name,
      count: row.employeeCount,
      countLabel: `${row.employeeCount} employee`,
    });
  }
}
