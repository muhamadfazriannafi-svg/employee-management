import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  Department,
  DepartmentDetail,
  DepartmentRow,
  Group,
  GroupDetail,
  GroupRow,
  JobPosition,
  OrganizationChart,
  OrganizationKind,
  OrganizationOptions,
  OrganizationPage,
  OrganizationSummary,
  PositionDetail,
  PositionRow,
} from '../models/organization';

export interface TableQuery {
  search: string;
  status: string;
  departmentId: string;
  sort: string;
  dir: 'asc' | 'desc';
  page: number;
  size: number;
}

export const DEFAULT_TABLE_QUERY: TableQuery = {
  search: '',
  status: '',
  departmentId: '',
  sort: 'name',
  dir: 'asc',
  page: 0,
  size: 10,
};

const EMPTY_PAGE = <T>(): OrganizationPage<T> => ({
  rows: [],
  total: 0,
  page: 0,
  size: DEFAULT_TABLE_QUERY.size,
  pageCount: 1,
});

/**
 * Organization data.
 *
 * Three resources share the same query shape and the same table behaviour, so
 * one generic loader keeps them in sync. Each resource keeps its own query and
 * last response, which means navigating Departments → Groups → back restores
 * the previous filters (same idea as `EmployeeService`).
 */
@Injectable({ providedIn: 'root' })
export class OrganizationService {
  private readonly http = inject(HttpClient);

  private readonly queries = {
    department: signal<TableQuery>({ ...DEFAULT_TABLE_QUERY }),
    group: signal<TableQuery>({ ...DEFAULT_TABLE_QUERY }),
    position: signal<TableQuery>({ ...DEFAULT_TABLE_QUERY }),
  };

  private readonly tables = {
    department: signal<OrganizationPage<DepartmentRow>>(EMPTY_PAGE()),
    group: signal<OrganizationPage<GroupRow>>(EMPTY_PAGE()),
    position: signal<OrganizationPage<PositionRow>>(EMPTY_PAGE()),
  };

  private readonly loadings = {
    department: signal(false),
    group: signal(false),
    position: signal(false),
  };

  private readonly errors = {
    department: signal<string | null>(null),
    group: signal<string | null>(null),
    position: signal<string | null>(null),
  };

  /** Guards against an older response overwriting a newer one. */
  private requestIds = { department: 0, group: 0, position: 0 };

  private readonly optionsState = signal<OrganizationOptions>({
    departments: [],
    groups: [],
    positions: [],
    employees: [],
  });
  private optionsLoaded = false;

  private readonly summaryState = signal<OrganizationSummary | null>(null);
  private readonly summaryLoadingState = signal(false);
  private readonly summaryErrorState = signal<string | null>(null);

  private readonly chartState = signal<OrganizationChart | null>(null);
  private readonly chartLoadingState = signal(false);
  private readonly chartErrorState = signal<string | null>(null);

  // --- Read-only views ----------------------------------------------------

  readonly options = this.optionsState.asReadonly();

  readonly summary = this.summaryState.asReadonly();
  readonly summaryLoading = this.summaryLoadingState.asReadonly();
  readonly summaryError = this.summaryErrorState.asReadonly();

  readonly chart = this.chartState.asReadonly();
  readonly chartLoading = this.chartLoadingState.asReadonly();
  readonly chartError = this.chartErrorState.asReadonly();

  readonly departmentRows = this.tables.department.asReadonly();
  readonly groupRows = this.tables.group.asReadonly();
  readonly positionRows = this.tables.position.asReadonly();

  readonly departmentsLoading = this.loadings.department.asReadonly();
  readonly groupsLoading = this.loadings.group.asReadonly();
  readonly positionsLoading = this.loadings.position.asReadonly();

  readonly departmentsError = this.errors.department.asReadonly();
  readonly groupsError = this.errors.group.asReadonly();
  readonly positionsError = this.errors.position.asReadonly();

  readonly departmentQuery = this.queries.department.asReadonly();
  readonly groupQuery = this.queries.group.asReadonly();
  readonly positionQuery = this.queries.position.asReadonly();

  /** Every department, for the filter and form dropdowns. */
  readonly departmentSelectOptions = computed(() =>
    this.optionsState().departments.map((department) => ({
      value: department.id,
      label: `${department.name} (${department.code})`,
    })),
  );

  readonly groupSelectOptions = computed(() =>
    this.optionsState().groups.map((group) => ({
      value: group.id,
      label: `${group.name} (${group.code})`,
    })),
  );

  readonly positionSelectOptions = computed(() =>
    this.optionsState().positions.map((position) => ({
      value: position.id,
      label: `${position.name} — ${position.level}`,
    })),
  );

  /** Employee picker for department manager / group leader fields. */
  readonly employeeSelectOptions = computed(() =>
    this.optionsState().employees.map((employee) => ({
      value: employee.id,
      label: `${employee.name} (${employee.group})`,
    })),
  );

  /** Groups of a department, for the group form's dependent pickers. */
  groupsOf(departmentId: string) {
    return this.optionsState().groups.filter((group) => group.departmentId === departmentId);
  }

  positionsOf(departmentId: string) {
    return this.optionsState().positions.filter(
      (position) => position.departmentId === departmentId,
    );
  }

  /** Group names for the Employee form; the assessment needs exactly these. */
  readonly groupNames = computed(() => this.optionsState().groups.map((group) => group.name));

  readonly departmentEmployeeOptions = computed(() =>
    this.optionsState().departments.map((department) => ({
      value: department.name,
      label: department.name,
    })),
  );

  // --- Queries ------------------------------------------------------------

  query$(kind: OrganizationKind) {
    return this.queries[kind].asReadonly();
  }

  rows$(kind: OrganizationKind) {
    return this.tables[kind].asReadonly();
  }

  loading$(kind: OrganizationKind) {
    return this.loadings[kind].asReadonly();
  }

  error$(kind: OrganizationKind) {
    return this.errors[kind].asReadonly();
  }

  updateQuery(kind: OrganizationKind, patch: Partial<TableQuery>): void {
    const current = this.queries[kind]();
    const resetsPage =
      'search' in patch ||
      'status' in patch ||
      'departmentId' in patch ||
      'size' in patch ||
      'sort' in patch ||
      'dir' in patch;
    const next: TableQuery = { ...current, ...patch, page: resetsPage ? 0 : (patch.page ?? current.page) };
    this.queries[kind].set(next);
  }

  resetQuery(kind: OrganizationKind): void {
    this.queries[kind].set({ ...DEFAULT_TABLE_QUERY, sort: kind === 'position' ? 'name' : 'name' });
  }

  toggleSort(kind: OrganizationKind, column: string): void {
    const current = this.queries[kind]();
    const dir: 'asc' | 'desc' = current.sort === column && current.dir === 'asc' ? 'desc' : 'asc';
    this.queries[kind].set({ ...current, sort: column, dir, page: 0 });
  }

  // --- Loaders ------------------------------------------------------------

  async loadTable(kind: OrganizationKind): Promise<void> {
    const query = this.queries[kind]();
    const id = ++this.requestIds[kind];
    this.loadings[kind].set(true);

    try {
      const params = new HttpParams()
        .set('search', query.search)
        .set('status', query.status)
        .set('departmentId', query.departmentId)
        .set('sort', query.sort)
        .set('dir', query.dir)
        .set('page', query.page)
        .set('size', query.size);

      const path =
        kind === 'department'
          ? '/api/organization/departments'
          : kind === 'group'
            ? '/api/organization/groups'
            : '/api/organization/positions';

      const page = await firstValueFrom(
        this.http.get<OrganizationPage<DepartmentRow | GroupRow | PositionRow>>(path, { params }),
      );

      if (id === this.requestIds[kind]) {
        // The three payloads are structurally different; the caller renders the
        // row type it asked for, so a single cast keeps the loader generic.
        this.tables[kind].set(page as never);
        this.errors[kind].set(null);
      }
    } catch {
      if (id === this.requestIds[kind]) {
        this.errors[kind].set('Gagal memuat data dari server.');
      }
    } finally {
      if (id === this.requestIds[kind]) {
        this.loadings[kind].set(false);
      }
    }
  }

  async loadOptions(force = false): Promise<OrganizationOptions> {
    if (this.optionsLoaded && !force) {
      return this.optionsState();
    }
    try {
      const options = await firstValueFrom(
        this.http.get<OrganizationOptions>('/api/organization/options'),
      );
      this.optionsState.set(options);
      this.optionsLoaded = true;
    } catch {
      // Keep the last good options; the page shows its own load error.
      this.optionsLoaded = false;
    }
    return this.optionsState();
  }

  async loadSummary(): Promise<void> {
    this.summaryLoadingState.set(true);
    try {
      this.summaryState.set(
        await firstValueFrom(this.http.get<OrganizationSummary>('/api/organization/summary')),
      );
      this.summaryErrorState.set(null);
    } catch {
      this.summaryErrorState.set('Gagal memuat ringkasan organisasi.');
    } finally {
      this.summaryLoadingState.set(false);
    }
  }

  async loadChart(): Promise<void> {
    this.chartLoadingState.set(true);
    try {
      this.chartState.set(
        await firstValueFrom(this.http.get<OrganizationChart>('/api/organization/chart')),
      );
      this.chartErrorState.set(null);
    } catch {
      this.chartErrorState.set('Gagal memuat organization chart.');
    } finally {
      this.chartLoadingState.set(false);
    }
  }

  // --- Details ------------------------------------------------------------

  findDepartment(id: string): Promise<DepartmentDetail> {
    return firstValueFrom(
      this.http.get<DepartmentDetail>(`/api/organization/departments/${encodeURIComponent(id)}`),
    );
  }

  findGroup(id: string): Promise<GroupDetail> {
    return firstValueFrom(
      this.http.get<GroupDetail>(`/api/organization/groups/${encodeURIComponent(id)}`),
    );
  }

  findPosition(id: string): Promise<PositionDetail> {
    return firstValueFrom(
      this.http.get<PositionDetail>(`/api/organization/positions/${encodeURIComponent(id)}`),
    );
  }

  // --- Writes -------------------------------------------------------------

  async createDepartment(payload: Partial<Department>): Promise<Department> {
    const created = await firstValueFrom(
      this.http.post<Department>('/api/organization/departments', payload),
    );
    await this.afterWrite('department');
    return created;
  }

  async updateDepartment(id: string, payload: Partial<Department>): Promise<Department> {
    const updated = await firstValueFrom(
      this.http.put<Department>(`/api/organization/departments/${encodeURIComponent(id)}`, payload),
    );
    await this.afterWrite('department');
    return updated;
  }

  async deleteDepartment(id: string, reassignTo: string | null = null): Promise<void> {
    await firstValueFrom(
      this.http.request('delete', `/api/organization/departments/${encodeURIComponent(id)}`, {
        body: { reassignTo },
      }),
    );
    await this.afterWrite('department');
  }

  async createGroup(payload: Partial<Group>): Promise<Group> {
    const created = await firstValueFrom(
      this.http.post<Group>('/api/organization/groups', payload),
    );
    await this.afterWrite('group');
    return created;
  }

  async updateGroup(id: string, payload: Partial<Group>): Promise<Group> {
    const updated = await firstValueFrom(
      this.http.put<Group>(`/api/organization/groups/${encodeURIComponent(id)}`, payload),
    );
    await this.afterWrite('group');
    return updated;
  }

  async deleteGroup(id: string, reassignTo: string | null = null): Promise<void> {
    await firstValueFrom(
      this.http.request('delete', `/api/organization/groups/${encodeURIComponent(id)}`, {
        body: { reassignTo },
      }),
    );
    await this.afterWrite('group');
  }

  async createPosition(payload: Partial<JobPosition>): Promise<JobPosition> {
    const created = await firstValueFrom(
      this.http.post<JobPosition>('/api/organization/positions', payload),
    );
    await this.afterWrite('position');
    return created;
  }

  async updatePosition(id: string, payload: Partial<JobPosition>): Promise<JobPosition> {
    const updated = await firstValueFrom(
      this.http.put<JobPosition>(
        `/api/organization/positions/${encodeURIComponent(id)}`,
        payload,
      ),
    );
    await this.afterWrite('position');
    return updated;
  }

  async deletePosition(id: string, reassignTo: string | null = null): Promise<void> {
    await firstValueFrom(
      this.http.request('delete', `/api/organization/positions/${encodeURIComponent(id)}`, {
        body: { reassignTo },
      }),
    );
    await this.afterWrite('position');
  }

  /** Refreshes the table plus the cached options, which every write can change. */
  private async afterWrite(kind: OrganizationKind): Promise<void> {
    await Promise.all([this.loadTable(kind), this.loadOptions(true)]);
  }
}
