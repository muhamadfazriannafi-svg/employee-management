import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPLOYEE_STATUSES,
  Employee,
  EmployeeGroup,
  SortColumn,
} from '../../../core/models/employee';
import { EmployeeService } from '../../../core/services/employee.service';
import { OrganizationService } from '../../../core/services/organization.service';
import { NotificationService } from '../../../core/services/notification.service';
import {
  EmployeeExportService,
  ExportFormat,
} from '../../../core/services/employee-export.service';
import { ToastService } from '../../../shared/components/toast/toast.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StatusChipComponent } from '../../../shared/components/status-chip/status-chip.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SelectComponent, SelectOption } from '../../../shared/components/select/select.component';
import { IdrPipe, LongDatePipe } from '../../../shared/pipes/format.pipes';

@Component({
  selector: 'app-employee-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    IconComponent,
    StatusChipComponent,
    ConfirmDialogComponent,
    SelectComponent,
    IdrPipe,
    LongDatePipe,
  ],
  templateUrl: './employee-list.component.html',
})
export class EmployeeListComponent {
  private readonly employeeService = inject(EmployeeService);
  private readonly organization = inject(OrganizationService);
  private readonly toast = inject(ToastService);
  private readonly notifications = inject(NotificationService);
  private readonly exporter = inject(EmployeeExportService);
  private readonly router = inject(Router);

  private readonly usernameChanges = new Subject<string>();

  readonly groups = this.organization.groupNames;
  readonly statuses = EMPLOYEE_STATUSES;
  readonly pageSizeOptions = [5, 10, 25, 50, 100];

  readonly groupOptions = computed<SelectOption[]>(() =>
    this.organization.groupNames().map((group) => ({ value: group, label: group })),
  );

  readonly statusOptions: SelectOption[] = [
    { value: '', label: 'All status' },
    ...EMPLOYEE_STATUSES.map((status) => ({ value: status, label: status })),
  ];

  readonly pageSizeSelectOptions: SelectOption[] = this.pageSizeOptions.map((size) => ({
    value: size,
    label: String(size),
  }));

  readonly result = this.employeeService.result;
  readonly query = this.employeeService.currentQuery;
  readonly totalEmployees = this.employeeService.totalEmployees;
  readonly activeFilterCount = this.employeeService.activeFilterCount;

  /** Local signal only to keep the text input responsive while debouncing. */
  readonly usernameInput = signal(this.employeeService.currentQuery().username);

  readonly pageWindow = computed(() =>
    buildPageWindow(this.result().page, this.result().pageCount),
  );

  readonly rangeStart = computed(() =>
    this.result().total === 0 ? 0 : this.result().page * this.result().size + 1,
  );

  readonly rangeEnd = computed(() =>
    Math.min(this.result().total, (this.result().page + 1) * this.result().size),
  );

  readonly sortColumn = computed(() => this.query().sort);
  readonly sortDirection = computed(() => this.query().dir);

  // --- Export ---
  readonly exportMenuOpen = signal(false);
  /** Rows the export will contain: everything matching the active filters. */
  readonly exportCount = computed(() => this.employeeService.filteredCount());
  readonly exportScopeLabel = computed(() =>
    this.activeFilterCount() > 0
      ? `${this.exportCount()} baris sesuai filter`
      : `${this.exportCount()} baris (semua data)`,
  );

  // --- Delete confirmation state (single row or bulk) ---
  readonly pendingDelete = signal<{ usernames: string[]; message: string } | null>(null);
  readonly deleteOpen = computed(() => this.pendingDelete() !== null);
  readonly deleteTitle = computed(() => {
    const pending = this.pendingDelete();
    return pending && pending.usernames.length > 1 ? 'Hapus employee terpilih?' : 'Hapus employee?';
  });
  readonly deleteMessage = computed(() => this.pendingDelete()?.message ?? '');

  // --- Bulk selection (scoped to the rows currently visible) ---
  readonly selection = signal<ReadonlySet<string>>(new Set<string>());
  readonly selectedCount = computed(() => this.selection().size);
  readonly allOnPageSelected = computed(() => {
    const rows = this.result().rows;
    return rows.length > 0 && rows.every((row) => this.selection().has(row.username));
  });
  readonly someOnPageSelected = computed(() => {
    const rows = this.result().rows;
    return !this.allOnPageSelected() && rows.some((row) => this.selection().has(row.username));
  });

  constructor() {
    // The group filter is data from the Organization module.
    void this.organization.loadOptions();

    this.usernameChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => this.employeeService.updateQuery({ username: value }));

    // Filtering, sorting, paging or deleting changes the visible rows; drop any
    // selection that is no longer on screen so the toolbar never acts on
    // invisible records.
    effect(() => {
      const visible = new Set(this.result().rows.map((row) => row.username));
      this.selection.update((current) => {
        const next = new Set([...current].filter((username) => visible.has(username)));
        return next.size === current.size ? current : next;
      });
    });
  }

  onUsernameInput(value: string): void {
    this.usernameInput.set(value);
    this.usernameChanges.next(value.trim());
  }

  onGroupsChange(values: (string | number)[]): void {
    this.employeeService.updateQuery({ groups: values as EmployeeGroup[] });
  }

  onStatusChange(value: string): void {
    this.employeeService.updateQuery({ status: value });
  }

  onPageSizeChange(value: string): void {
    this.employeeService.updateQuery({ size: Number(value) });
  }

  onSort(column: SortColumn): void {
    this.employeeService.toggleSort(column);
  }

  goToPage(page: number): void {
    const { pageCount } = this.result();
    if (page < 0 || page >= pageCount || page === this.result().page) {
      return;
    }
    this.employeeService.updateQuery({ page });
  }

  resetFilters(): void {
    this.usernameInput.set('');
    this.usernameChanges.next('');
    this.employeeService.resetQuery();
  }

  openDetail(username: string): void {
    this.router.navigate(['/employees', username]);
  }

  addEmployee(): void {
    this.router.navigate(['/employees/add']);
  }

  toggleExportMenu(): void {
    this.exportMenuOpen.update((open) => !open);
  }

  closeExportMenu(): void {
    this.exportMenuOpen.set(false);
  }

  /**
   * Exports every row matching the current filters (not just the visible page),
   * in the same order the table shows them. The BFF builds and streams the file.
   */
  async exportEmployees(format: ExportFormat): Promise<void> {
    this.exportMenuOpen.set(false);

    const count = this.exportCount();
    if (count === 0) {
      this.toast.info('Tidak ada data', 'Tidak ada employee yang cocok dengan filter saat ini.');
      return;
    }

    try {
      const filename = await this.exporter.export(format, this.employeeService.exportParams());
      const label = format === 'csv' ? 'CSV' : 'Excel';

      this.toast.success(
        `Export ${label} berhasil`,
        `${count} employee diunduh sebagai ${filename}.`,
      );
      // The BFF publishes the export activity; this is only the offline fallback.
      this.notifications.notify({
        tone: 'info',
        title: `Export ${label}`,
        message: `${count} employee diexport ke file ${format.toUpperCase()}.`,
      });
    } catch {
      this.toast.danger('Export gagal', 'File tidak dapat dibuat. Coba lagi.');
    }
  }

  editEmployee(username: string): void {
    // Yellow notification for the edit action, then open the prefilled form.
    this.toast.warning('Edit employee', `Membuka mode edit untuk "${username}".`);
    this.router.navigate(['/employees', username, 'edit']);
  }

  /** Opens the confirmation dialog. Deleting only happens after confirmation. */
  requestDelete(employee: Employee): void {
    this.pendingDelete.set({
      usernames: [employee.username],
      message: `Data "${employee.firstName} ${employee.lastName}" (${employee.username}) akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
    });
  }

  cancelDelete(): void {
    this.pendingDelete.set(null);
  }

  /** Red notification for the delete action, after the record is actually removed. */
  async confirmDelete(): Promise<void> {
    const pending = this.pendingDelete();
    if (!pending) {
      return;
    }

    try {
      if (pending.usernames.length === 1) {
        const username = pending.usernames[0];
        const target = this.result().rows.find((row) => row.username === username);
        const label = target ? `${target.firstName} ${target.lastName}` : username;

        await this.employeeService.remove(username);
        this.pendingDelete.set(null);
        this.toast.danger('Delete employee', `Data "${label}" berhasil dihapus.`);
        this.notifications.notify({
          tone: 'danger',
          title: 'Employee dihapus',
          message: `${label} (${username})`,
        });
        return;
      }

      const removed = await this.employeeService.removeMany(pending.usernames);
      this.pendingDelete.set(null);
      this.selection.set(new Set<string>());
      this.toast.danger('Delete employee', `${removed} data employee berhasil dihapus.`);
      this.notifications.notify({
        tone: 'danger',
        title: `${removed} employee dihapus`,
        message: 'Dihapus melalui bulk action di Employee List.',
      });
    } catch {
      this.pendingDelete.set(null);
      this.toast.danger('Gagal menghapus', 'Data employee tidak dapat dihapus. Coba lagi.');
    }
  }

  // --- Bulk selection handlers ---

  isSelected(username: string): boolean {
    return this.selection().has(username);
  }

  toggleRow(username: string): void {
    this.selection.update((current) => {
      const next = new Set(current);
      if (next.has(username)) {
        next.delete(username);
      } else {
        next.add(username);
      }
      return next;
    });
  }

  /** Header checkbox: select every row on the current page, or clear them. */
  toggleAllOnPage(checked: boolean): void {
    const rows = this.result().rows.map((row) => row.username);
    this.selection.update((current) => {
      const next = new Set(current);
      for (const username of rows) {
        if (checked) {
          next.add(username);
        } else {
          next.delete(username);
        }
      }
      return next;
    });
  }

  clearSelection(): void {
    this.selection.set(new Set<string>());
  }

  requestBulkDelete(): void {
    const usernames = [...this.selection()];
    if (usernames.length === 0) {
      return;
    }

    this.pendingDelete.set({
      usernames,
      message: `${usernames.length} employee terpilih akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
    });
  }

  ariaSort(column: SortColumn): 'ascending' | 'descending' | 'none' {
    if (this.sortColumn() !== column) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  sortIcon(column: SortColumn): string {
    if (this.sortColumn() !== column) {
      return '↕';
    }
    return this.sortDirection() === 'asc' ? '↑' : '↓';
  }

  initials(firstName: string, lastName: string): string {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  }
}

function buildPageWindow(current: number, pageCount: number): (number | 'ellipsis')[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index);
  }

  const pages: (number | 'ellipsis')[] = [0];
  const start = Math.max(1, current - 1);
  const end = Math.min(pageCount - 2, current + 1);

  if (start > 1) {
    pages.push('ellipsis');
  }
  for (let page = start; page <= end; page++) {
    pages.push(page);
  }
  if (end < pageCount - 2) {
    pages.push('ellipsis');
  }
  pages.push(pageCount - 1);

  return pages;
}
