import { computed, Injectable, signal } from '@angular/core';
import { buildDummyEmployees } from '../data/employees.seed';
import {
  DEFAULT_EMPLOYEE_QUERY,
  Employee,
  EmployeeQuery,
  SortColumn,
  SortDirection,
} from '../models/employee';

const STORAGE_KEY = 'em.employees.v1';

export interface EmployeeListResult {
  rows: Employee[];
  total: number;
  page: number;
  size: number;
  pageCount: number;
}

/**
 * Single source of truth for employee data.
 *
 * Data lives in a signal and is persisted to localStorage so that records added
 * through the form survive a page refresh. List state (search / sort / paging)
 * is kept here as well, which is what allows the detail page's "OK" button to
 * return to a list that still has its previous filters applied.
 */
@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly employees = signal<Employee[]>(this.restore());
  private readonly query = signal<EmployeeQuery>({ ...DEFAULT_EMPLOYEE_QUERY });

  readonly all = this.employees.asReadonly();
  readonly currentQuery = this.query.asReadonly();
  readonly totalEmployees = computed(() => this.employees().length);

  readonly result = computed<EmployeeListResult>(() =>
    this.buildResult(this.employees(), this.query()),
  );

  readonly activeFilterCount = computed(() => {
    const q = this.query();
    const filters = [q.username.trim() !== '', q.status.trim() !== '', q.groups.length > 0];
    return filters.filter(Boolean).length;
  });

  findByUsername(username: string): Employee | undefined {
    return this.employees().find((employee) => employee.username === username);
  }

  /** Merge partial changes into the current list query. */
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

  add(employee: Employee): void {
    const exists = this.employees().some((item) => item.username === employee.username);
    if (exists) {
      throw new Error(`Username "${employee.username}" sudah digunakan.`);
    }
    this.employees.set([employee, ...this.employees()]);
    this.persist();
  }

  update(username: string, patch: Partial<Employee>): void {
    this.employees.set(
      this.employees().map((item) => (item.username === username ? { ...item, ...patch } : item)),
    );
    this.persist();
  }

  remove(username: string): void {
    this.employees.set(this.employees().filter((item) => item.username !== username));
    this.persist();
  }

  /** Removes several records at once, persisting only once. */
  removeMany(usernames: readonly string[]): number {
    if (usernames.length === 0) {
      return 0;
    }

    const targets = new Set(usernames);
    const before = this.employees().length;
    const remaining = this.employees().filter((item) => !targets.has(item.username));

    if (remaining.length === before) {
      return 0;
    }

    this.employees.set(remaining);
    this.persist();
    return before - remaining.length;
  }

  /** Restore the seeded data set (useful after playing with the demo). */
  resetData(): void {
    this.employees.set(buildDummyEmployees());
    this.resetQuery();
    this.persist();
  }

  private buildResult(employees: Employee[], query: EmployeeQuery): EmployeeListResult {
    const username = query.username.trim().toLowerCase();
    const groups = new Set(query.groups);
    const status = query.status.trim().toLowerCase();

    // Requirement: at least two search parameters combined with AND.
    const filtered = employees.filter((employee) => {
      const matchUsername = username === '' || employee.username.toLowerCase().includes(username);
      const matchGroup = groups.size === 0 || groups.has(employee.group);
      const matchStatus = status === '' || employee.status.toLowerCase() === status;
      return matchUsername && matchGroup && matchStatus;
    });

    const sorted = [...filtered].sort((a, b) => compare(a, b, query.sort, query.dir));

    const size = Math.max(1, query.size);
    const pageCount = Math.max(1, Math.ceil(sorted.length / size));
    const page = Math.min(Math.max(0, query.page), pageCount - 1);
    const start = page * size;

    return {
      rows: sorted.slice(start, start + size),
      total: sorted.length,
      page,
      size,
      pageCount,
    };
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.employees()));
    } catch {
      /* storage full or unavailable — keep working in memory */
    }
  }

  private restore(): Employee[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return buildDummyEmployees();
      }
      const parsed = JSON.parse(raw) as Employee[];
      // Keep an intentionally emptied list empty instead of re-seeding it,
      // otherwise deletions would "come back" after a refresh.
      return Array.isArray(parsed) ? parsed : buildDummyEmployees();
    } catch {
      return buildDummyEmployees();
    }
  }
}

function compare(a: Employee, b: Employee, column: SortColumn, dir: SortDirection): number {
  const factor = dir === 'asc' ? 1 : -1;

  switch (column) {
    case 'username':
      return a.username.localeCompare(b.username) * factor;
    case 'name':
      return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`) * factor;
    case 'birthDate':
      return a.birthDate.localeCompare(b.birthDate) * factor;
    case 'basicSalary':
      return (a.basicSalary - b.basicSalary) * factor;
    default:
      return 0;
  }
}
