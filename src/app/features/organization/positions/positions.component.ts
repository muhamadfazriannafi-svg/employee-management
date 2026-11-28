import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PositionDetail, PositionRow } from '../../../core/models/organization';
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
  selector: 'app-positions',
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
  templateUrl: './positions.component.html',
})
export class PositionsComponent extends OrganizationTablePage<PositionRow> {
  private readonly org = inject(OrganizationService);
  private readonly route = inject(ActivatedRoute);

  readonly kind = 'position' as const;
  readonly path = '/organization/positions';
  readonly resourceLabel = 'job position';

  readonly statusOptions: SelectOption[] = [
    { value: '', label: 'All status' },
    { value: 'Active', label: 'Active' },
    { value: 'Inactive', label: 'Inactive' },
  ];

  readonly detail = signal<PositionDetail | null>(null);

  readonly departmentFilterOptions = computed<readonly SelectOption[]>(() =>
    this.org.options().departments.map((department) => ({
      value: department.id,
      label: department.name,
    })),
  );

  /** Employees using a position can be moved to a different position. */
  readonly reassignOptions = computed<readonly SelectOption[]>(() => {
    const self = this.pendingDelete()?.id;
    return this.org
      .options()
      .positions.filter((position) => position.id !== self)
      .map((position) => ({
        value: position.id,
        label: `${position.name} (${position.level})`,
      }));
  });

  protected openFromRoute(): void {
    const open = this.route.snapshot.queryParamMap.get('open');
    if (open) {
      void this.openDrawer(open);
    }
  }

  protected async loadDetail(id: string): Promise<void> {
    this.detail.set(await this.org.findPosition(id));
  }

  protected async remove(id: string, reassignTo: string | null): Promise<void> {
    await this.org.deletePosition(id, reassignTo);
  }

  requestDeleteRow(row: PositionRow): void {
    this.requestDelete({
      id: row.id,
      name: row.name,
      count: row.employeeCount,
      countLabel: `${row.employeeCount} employee`,
    });
  }

  levelTone(level: string): string {
    return (
      {
        Junior: 'bg-[#ECFDF3] text-[#047857]',
        Mid: 'bg-primary-50 text-primary',
        Senior: 'bg-[#F5F3FF] text-[#6D28D9]',
        Lead: 'bg-[#FEF3C7] text-[#B45309]',
      } as Record<string, string>
    )[level] ?? 'bg-slate-100 text-muted';
  }
}
