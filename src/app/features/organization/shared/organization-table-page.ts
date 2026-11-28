import { computed, Directive, inject, signal, OnInit, Signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  OrganizationKind,
  OrganizationPage,
} from '../../../core/models/organization';
import { OrganizationService } from '../../../core/services/organization.service';
import { apiErrorCode, apiErrorMessage } from '../../../core/api/api-error';
import { ToastService } from '../../../shared/components/toast/toast.component';
import { NotificationService } from '../../../core/services/notification.service';
import { SelectOption } from '../../../shared/components/select/select.component';

/** What a delete request needs to know before it can be confirmed. */
export interface DeleteCandidate {
  id: string;
  name: string;
  /** Child records (groups + employees, or employees) still attached. */
  count: number;
  /** Human-readable description of what `count` refers to. */
  countLabel: string;
}

/**
 * Shared behaviour of the three organization tables (departments, groups and
 * job positions).
 *
 * They differ only in columns, form fields and what a delete does, so paging,
 * search, sorting, the detail drawer and the guarded delete live here. The
 * query itself lives in `OrganizationService`, which is what makes the filters
 * survive navigation to the form and back.
 *
 * Decorated as an abstract directive with no template: the three pages extend
 * it, and Angular needs the decorator because the class uses `inject()`.
 */
@Directive()
export abstract class OrganizationTablePage<TRow> implements OnInit {
  protected readonly organization = inject(OrganizationService);
  protected readonly router = inject(Router);
  protected readonly toast = inject(ToastService);
  protected readonly notifications = inject(NotificationService);

  abstract readonly kind: OrganizationKind;
  /** List route, also used for breadcrumbs and post-save navigation. */
  abstract readonly path: string;
  /** Singular noun, e.g. "department". */
  abstract readonly resourceLabel: string;

  readonly pageSizeOptions = [
    { value: 5, label: '5' },
    { value: 10, label: '10' },
    { value: 25, label: '25' },
    { value: 50, label: '50' },
    { value: 100, label: '100' },
  ];

  readonly searchInput = signal('');
  private readonly searchChanges = new Subject<string>();

  readonly query = computed(() => this.organization.query$(this.kind)());
  readonly loading = computed(() => this.organization.loading$(this.kind)());
  readonly error = computed(() => this.organization.error$(this.kind)());
  readonly table = computed(
    () => this.organization.rows$(this.kind)() as OrganizationPage<TRow>,
  );

  readonly activeFilterCount = computed(() => {
    const query = this.query();
    return [
      query.search.trim() !== '',
      query.status !== '',
      query.departmentId !== '',
    ].filter(Boolean).length;
  });

  readonly canReset = computed(
    () => this.activeFilterCount() > 0 || this.query().size !== 10,
  );

  // --- Detail drawer ------------------------------------------------------

  readonly drawerOpen = signal(false);
  readonly drawerLoading = signal(false);

  // --- Delete -------------------------------------------------------------

  readonly pendingDelete = signal<DeleteCandidate | null>(null);
  readonly reassignTarget = signal('');
  readonly deleting = signal(false);

  readonly deleteOpen = computed(() => this.pendingDelete() !== null);
  readonly deleteBlocked = computed(() => (this.pendingDelete()?.count ?? 0) > 0);

  readonly deleteTitle = computed(() =>
    this.deleteBlocked() ? 'Data masih digunakan' : `Hapus ${this.resourceLabel}?`,
  );

  readonly deleteMessage = computed(() => {
    const pending = this.pendingDelete();
    if (!pending) {
      return '';
    }
    return this.deleteBlocked()
      ? `"${pending.name}" masih memiliki ${pending.countLabel}.`
      : `"${pending.name}" akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`;
  });

  constructor() {
    this.searchChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => {
        this.organization.updateQuery(this.kind, { search: value });
        this.organization.loadTable(this.kind);
      });
  }

  ngOnInit(): void {
    void this.organization.loadOptions().then(() => this.afterOptions());
    void this.organization.loadTable(this.kind);
    this.openFromRoute();
  }

  /** Hook for pages that derive extra state from the options payload. */
  protected afterOptions(): void {}

  /** `?open=<id>` lets the organization chart deep-link into a detail drawer. */
  protected abstract openFromRoute(): void;

  /** Loads the row that fills the drawer; the page stores it in its own signal. */
  protected abstract loadDetail(id: string): Promise<void>;

  /** Performs the delete, optionally moving children to `reassignTo` first. */
  protected abstract remove(id: string, reassignTo: string | null): Promise<void>;

  /** Targets offered when a delete has to move children. */
  abstract readonly reassignOptions: Signal<readonly SelectOption[]>;

  // --- Table interactions -------------------------------------------------

  onSearch(value: string): void {
    this.searchInput.set(value);
    this.searchChanges.next(value.trim());
  }

  onSort(column: string): void {
    this.organization.toggleSort(this.kind, column);
    void this.organization.loadTable(this.kind);
  }

  onSizeChange(size: number): void {
    this.organization.updateQuery(this.kind, { size });
    void this.organization.loadTable(this.kind);
  }

  onStatusChange(status: string): void {
    this.organization.updateQuery(this.kind, { status });
    void this.organization.loadTable(this.kind);
  }

  onDepartmentFilter(departmentId: string): void {
    this.organization.updateQuery(this.kind, { departmentId });
    void this.organization.loadTable(this.kind);
  }

  goToPage(page: number): void {
    const { pageCount, page: current } = this.table();
    if (page < 0 || page >= pageCount || page === current) {
      return;
    }
    this.organization.updateQuery(this.kind, { page });
    void this.organization.loadTable(this.kind);
  }

  resetFilters(): void {
    this.searchInput.set('');
    this.searchChanges.next('');
    this.organization.resetQuery(this.kind);
    void this.organization.loadTable(this.kind);
  }

  sortIcon(column: string): 'asc' | 'desc' {
    return this.query().sort === column ? this.query().dir : 'asc';
  }

  isSorted(column: string): boolean {
    return this.query().sort === column;
  }

  // --- Drawer -------------------------------------------------------------

  async openDrawer(id: string): Promise<void> {
    this.drawerOpen.set(true);
    this.drawerLoading.set(true);
    try {
      await this.loadDetail(id);
    } catch {
      this.drawerOpen.set(false);
      this.toast.danger('Gagal memuat detail', 'Data tidak dapat diambil dari server.');
    } finally {
      this.drawerLoading.set(false);
    }
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
  }

  add(): void {
    void this.router.navigate([this.path, 'new']);
  }

  edit(id: string): void {
    // Yellow notification for an edit action, matching the Employee module.
    this.toast.warning(`Edit ${this.resourceLabel}`, `Membuka form edit "${id}".`);
    void this.router.navigate([this.path, id, 'edit']);
  }

  // --- Delete -------------------------------------------------------------

  requestDelete(candidate: DeleteCandidate): void {
    this.pendingDelete.set(candidate);
    this.reassignTarget.set('');
  }

  cancelDelete(): void {
    this.pendingDelete.set(null);
    this.reassignTarget.set('');
  }

  async confirmDelete(): Promise<void> {
    const pending = this.pendingDelete();
    if (!pending || this.deleting()) {
      return;
    }

    const blocked = pending.count > 0;
    if (blocked && this.reassignTarget() === '') {
      return;
    }

    this.deleting.set(true);
    try {
      await this.remove(pending.id, blocked ? this.reassignTarget() : null);

      const target = blocked
        ? this.reassignOptions().find(
            (option) => String(option.value) === this.reassignTarget(),
          )
        : null;

      this.pendingDelete.set(null);
      this.reassignTarget.set('');
      // Red notification, after the record is really gone.
      this.toast.danger(
        `Delete ${this.resourceLabel}`,
        target
          ? `"${pending.name}" dihapus, ${pending.countLabel} dipindahkan ke ${target.label}.`
          : `"${pending.name}" berhasil dihapus.`,
      );
      this.notifications.notify({
        tone: 'danger',
        title: `${this.capitalize(this.resourceLabel)} dihapus`,
        message: pending.name,
      });
    } catch (error) {
      this.pendingDelete.set(null);
      this.reassignTarget.set('');

      // A 409 here means the data changed between rendering the row and the
      // delete (someone else added a child). Refresh so the counts match.
      if (apiErrorCode(error)?.endsWith('_in_use')) {
        await this.organization.loadTable(this.kind);
      }
      this.toast.danger('Gagal menghapus', apiErrorMessage(error));
    } finally {
      this.deleting.set(false);
    }
  }

  private capitalize(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
}
