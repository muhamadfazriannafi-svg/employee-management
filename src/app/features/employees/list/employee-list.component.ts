import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPLOYEE_GROUPS,
  EMPLOYEE_STATUSES,
  Employee,
  EmployeeGroup,
  SortColumn,
} from '../../../core/models/employee';
import { EmployeeService } from '../../../core/services/employee.service';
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
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  private readonly usernameChanges = new Subject<string>();

  readonly groups = EMPLOYEE_GROUPS;
  readonly statuses = EMPLOYEE_STATUSES;
  readonly pageSizeOptions = [5, 10, 25, 50, 100];

  readonly groupOptions: SelectOption[] = EMPLOYEE_GROUPS.map((group) => ({
    value: group,
    label: group,
  }));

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

  // --- Delete confirmation state ---
  readonly deleteTarget = signal<Employee | null>(null);
  readonly deleteOpen = computed(() => this.deleteTarget() !== null);
  readonly deleteMessage = computed(() => {
    const target = this.deleteTarget();
    return target
      ? `Data "${target.firstName} ${target.lastName}" (${target.username}) akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
      : '';
  });

  constructor() {
    this.usernameChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => this.employeeService.updateQuery({ username: value }));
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

  editEmployee(username: string): void {
    // Yellow notification for the edit action, then open the prefilled form.
    this.toast.warning('Edit employee', `Membuka mode edit untuk "${username}".`);
    this.router.navigate(['/employees', username, 'edit']);
  }

  /** Opens the confirmation dialog. Deleting only happens after confirmation. */
  requestDelete(employee: Employee): void {
    this.deleteTarget.set(employee);
  }

  cancelDelete(): void {
    this.deleteTarget.set(null);
  }

  /** Red notification for the delete action, after the record is actually removed. */
  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) {
      return;
    }

    this.employeeService.remove(target.username);
    this.deleteTarget.set(null);
    this.toast.danger(
      'Delete employee',
      `Data "${target.firstName} ${target.lastName}" berhasil dihapus.`,
    );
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
