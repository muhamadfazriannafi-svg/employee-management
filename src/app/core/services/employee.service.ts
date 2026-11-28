import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DEFAULT_EMPLOYEE_QUERY,
  Employee,
  EmployeeQuery,
  SortColumn,
  SortDirection,
} from '../models/employee';

/** Page envelope returned by `GET /api/employees`. */
export interface EmployeeListResult {
  rows: Employee[];
  /** Rows matching the active filters. */
  total: number;
  /** Rows in the whole data set, regardless of filters. */
  totalEmployees: number;
  page: number;
  size: number;
  pageCount: number;
}

const EMPTY_RESULT: EmployeeListResult = {
  rows: [],
  total: 0,
  totalEmployees: 0,
  page: 0,
  size: DEFAULT_EMPLOYEE_QUERY.size,
  pageCount: 1,
};

/**
 * Employee data and list state.
 *
 * Data lives in the BFF; this service keeps only the query (so the list keeps
 * its filters when the detail page navigates back) and the last response.
 * Filtering, sorting and paging happen on the server: one query change = one
 * request.
 */
@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly http = inject(HttpClient);

  private readonly query = signal<EmployeeQuery>({ ...DEFAULT_EMPLOYEE_QUERY });
  private readonly resultState = signal<EmployeeListResult>(EMPTY_RESULT);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);

  /** Guards against an older response overwriting a newer one. */
  private requestId = 0;

  readonly currentQuery = this.query.asReadonly();
  readonly result = this.resultState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();

  /** Number of rows matching the active filters (from the last response). */
  readonly filteredCount = computed(() => this.resultState().total);

  /** Size of the whole data set, for the shell badge and KPI cards. */
  readonly totalEmployees = computed(() => this.resultState().totalEmployees);

  readonly activeFilterCount = computed(() => {
    const q = this.query();
    const filters = [q.username.trim() !== '', q.status.trim() !== '', q.groups.length > 0];
    return filters.filter(Boolean).length;
  });

  constructor() {
    effect(() => {
      const query = this.query();
      void this.load(query);
    });
  }

  updateQuery(patch: Partial<EmployeeQuery>): void {
    const next = { ...this.query(), ...patch };
    // Any filter/size change invalidates the current page offset.
    const resetsPage =
      'username' in patch || 'groups' in patch || 'status' in patch || 'size' in patch;
    this.query.set({ ...next, page: resetsPage ? 0 : next.page });
  }

  resetQuery(): void {
    this.query.set({ ...DEFAULT_EMPLOYEE_QUERY });
  }

  toggleSort(column: SortColumn): void {
    const current = this.query();
    const dir: SortDirection =
      current.sort === column ? (current.dir === 'asc' ? 'desc' : 'asc') : 'asc';
    this.query.set({ ...current, sort: column, dir, page: 0 });
  }

  /** Loads the record from the current page cache, then from the BFF. */
  async fetchEmployee(username: string): Promise<Employee | null> {
    const cached = this.resultState().rows.find((item) => item.username === username);
    if (cached) {
      return cached;
    }

    try {
      return await firstValueFrom(
        this.http.get<Employee>(`/api/employees/${encodeURIComponent(username)}`),
      );
    } catch {
      return null;
    }
  }

  /** Reloads the current page (e.g. after a mutation). */
  async refresh(): Promise<void> {
    await this.load(this.query());
  }

  /** @throws Error with the BFF message (e.g. duplicate username). */
  async add(employee: Employee): Promise<Employee> {
    const created = await firstValueFrom(this.http.post<Employee>('/api/employees', employee));
    await this.refresh();
    return created;
  }

  /** @throws Error with the BFF message. */
  async update(username: string, employee: Employee): Promise<Employee> {
    const updated = await firstValueFrom(
      this.http.put<Employee>(`/api/employees/${encodeURIComponent(username)}`, employee),
    );
    await this.refresh();
    return updated;
  }

  async remove(username: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/employees/${encodeURIComponent(username)}`));
    await this.refresh();
  }

  /** Removes several records at once through the BFF bulk endpoint. */
  async removeMany(usernames: readonly string[]): Promise<number> {
    if (usernames.length === 0) {
      return 0;
    }

    const { removed } = await firstValueFrom(
      this.http.post<{ removed: number }>('/api/employees/bulk-delete', {
        usernames: [...usernames],
      }),
    );

    await this.refresh();
    return removed;
  }

  /** Restores the seeded data set (useful after playing with the demo). */
  async resetData(): Promise<void> {
    await firstValueFrom(this.http.post('/api/employees/reset', {}));
    this.resetQuery();
    await this.refresh();
  }

  /** Builds the query string used by the export download. */
  exportParams(): HttpParams {
    const query = this.query();
    return new HttpParams()
      .set('username', query.username)
      .set('groups', query.groups.join(','))
      .set('status', query.status)
      .set('sort', query.sort)
      .set('dir', query.dir);
  }

  private async load(query: EmployeeQuery): Promise<void> {
    const id = ++this.requestId;
    this.loadingState.set(true);

    try {
      const params = new HttpParams()
        .set('username', query.username)
        .set('groups', query.groups.join(','))
        .set('status', query.status)
        .set('sort', query.sort)
        .set('dir', query.dir)
        .set('page', query.page)
        .set('size', query.size);

      const result = await firstValueFrom(
        this.http.get<EmployeeListResult>('/api/employees', { params }),
      );

      if (id === this.requestId) {
        this.resultState.set(result);
        this.errorState.set(null);
      }
    } catch {
      if (id === this.requestId) {
        this.errorState.set('Gagal memuat data employee dari server.');
      }
    } finally {
      if (id === this.requestId) {
        this.loadingState.set(false);
      }
    }
  }
}
