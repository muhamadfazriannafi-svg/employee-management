import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OrganizationService } from './organization.service';
import {
  DepartmentRow,
  GroupRow,
  OrganizationOptions,
  PositionRow,
} from '../models/organization';

function departmentRow(id: string, overrides: Partial<DepartmentRow> = {}): DepartmentRow {
  return {
    id,
    code: 'ENG',
    name: 'Engineering',
    description: 'Fixture department.',
    status: 'Active',
    managerUsername: null,
    manager: null,
    groupCount: 0,
    positionCount: 0,
    employeeCount: 0,
    ...overrides,
  };
}

function groupRow(id: string, overrides: Partial<GroupRow> = {}): GroupRow {
  return {
    id,
    code: 'BE',
    name: 'Backend',
    departmentId: 'dept-eng',
    description: 'Fixture group.',
    status: 'Active',
    leaderUsername: null,
    department: null,
    leader: null,
    employeeCount: 0,
    ...overrides,
  };
}

function positionRow(id: string, overrides: Partial<PositionRow> = {}): PositionRow {
  return {
    id,
    code: 'SE',
    name: 'Software Engineer',
    level: 'Mid',
    departmentId: 'dept-eng',
    description: 'Fixture position.',
    status: 'Active',
    department: null,
    employeeCount: 0,
    ...overrides,
  };
}

function page<T>(rows: T[]) {
  return { rows, total: rows.length, page: 0, size: 10, pageCount: 1 };
}

const OPTIONS: OrganizationOptions = {
  departments: [{ id: 'dept-eng', code: 'ENG', name: 'Engineering', status: 'Active' }],
  groups: [
    { id: 'grp-be', code: 'BE', name: 'Backend', departmentId: 'dept-eng', status: 'Active' },
  ],
  positions: [
    {
      id: 'pos-se',
      code: 'SE',
      name: 'Software Engineer',
      level: 'Mid',
      departmentId: 'dept-eng',
      status: 'Active',
    },
  ],
  employees: [
    { id: 'anisa', name: 'Anisa Permata', group: 'Backend', status: 'Active' },
  ],
};

/** Lets the promise chain inside a loader finish. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('OrganizationService', () => {
  let service: OrganizationService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(OrganizationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads a table with the default query', async () => {
    const promise = service.loadTable('department');
    const req = http.expectOne((request) => request.url === '/api/organization/departments');

    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe('10');
    expect(req.request.params.get('sort')).toBe('name');
    expect(req.request.params.get('dir')).toBe('asc');

    req.flush(page([departmentRow('dept-eng')]));
    await promise;

    expect(service.departmentRows().rows).toHaveLength(1);
    expect(service.departmentsLoading()).toBe(false);
  });

  it('keeps a separate query and table per resource', async () => {
    service.updateQuery('group', { search: 'back' });
    service.updateQuery('position', { departmentId: 'dept-fin' });

    expect(service.groupQuery().search).toBe('back');
    expect(service.departmentQuery().search).toBe('');
    expect(service.positionQuery().departmentId).toBe('dept-fin');

    const groups = service.loadTable('group');
    const groupReq = http.expectOne((request) => request.url === '/api/organization/groups');
    expect(groupReq.request.params.get('search')).toBe('back');
    groupReq.flush(page([groupRow('grp-be')]));
    await groups;

    const positions = service.loadTable('position');
    const positionReq = http.expectOne(
      (request) => request.url === '/api/organization/positions',
    );
    expect(positionReq.request.params.get('departmentId')).toBe('dept-fin');
    positionReq.flush(page([positionRow('pos-se')]));
    await positions;

    expect(service.groupRows().rows[0].name).toBe('Backend');
    expect(service.positionRows().rows[0].name).toBe('Software Engineer');
  });

  it('resets paging when a filter changes and preserves page for paging', () => {
    service.updateQuery('department', { page: 2 });
    expect(service.departmentQuery().page).toBe(2);

    service.updateQuery('department', { page: 3 });
    expect(service.departmentQuery().page).toBe(3);

    service.updateQuery('department', { search: 'eng' });
    expect(service.departmentQuery().page).toBe(0);

    service.updateQuery('department', { page: 2, status: 'Active' });
    expect(service.departmentQuery().page).toBe(0);
  });

  it('toggles sorting on the same column and resets paging', () => {
    service.updateQuery('position', { page: 4 });

    service.toggleSort('position', 'level');
    expect(service.positionQuery().sort).toBe('level');
    expect(service.positionQuery().dir).toBe('asc');
    expect(service.positionQuery().page).toBe(0);

    service.toggleSort('position', 'level');
    expect(service.positionQuery().dir).toBe('desc');

    service.toggleSort('position', 'name');
    expect(service.positionQuery().sort).toBe('name');
    expect(service.positionQuery().dir).toBe('asc');
  });

  it('ignores a stale response that arrives after a newer one', async () => {
    const first = service.loadTable('department');
    const firstReq = http.expectOne((request) => request.url === '/api/organization/departments');

    const second = service.loadTable('department');
    const secondReq = http.expectOne((request) => request.url === '/api/organization/departments');

    // Newer response first, then the stale one.
    secondReq.flush(page([departmentRow('dept-new')]));
    await second;
    firstReq.flush(page([departmentRow('dept-stale')]));
    await first;

    expect(service.departmentRows().rows[0].id).toBe('dept-new');
  });

  it('caches options until a write forces a refresh', async () => {
    const loaded = service.loadOptions();
    http.expectOne('/api/organization/options').flush(OPTIONS);
    await loaded;

    expect(service.groupNames()).toEqual(['Backend']);
    expect(service.positionsOf('dept-eng').map((item) => item.id)).toEqual(['pos-se']);
    expect(service.employeeSelectOptions()[0].label).toContain('Anisa');

    // Cached: no second request.
    await service.loadOptions();
    http.expectNone('/api/organization/options');

    const forced = service.loadOptions(true);
    http.expectOne('/api/organization/options').flush(OPTIONS);
    await forced;
  });

  it('keeps the last good options when the request fails', async () => {
    const first = service.loadOptions();
    http.expectOne('/api/organization/options').flush(OPTIONS);
    await first;

    const second = service.loadOptions(true);
    http
      .expectOne('/api/organization/options')
      .flush({ error: { message: 'down' } }, { status: 500, statusText: 'Server Error' });
    await second;

    expect(service.groupNames()).toEqual(['Backend']);
  });

  it('sets a friendly error when the table request fails', async () => {
    const promise = service.loadTable('group');
    http
      .expectOne((request) => request.url === '/api/organization/groups')
      .flush({ error: { message: 'down' } }, { status: 500, statusText: 'Server Error' });
    await promise;

    expect(service.groupsError()).toBe('Gagal memuat data dari server.');
  });

  it('creates a department and refreshes table and options', async () => {
    const promise = service.createDepartment({ name: 'Finance', code: 'FIN' });

    const post = http.expectOne(
      (request) => request.url === '/api/organization/departments' && request.method === 'POST',
    );
    expect(post.request.body).toEqual({ name: 'Finance', code: 'FIN' });
    post.flush(departmentRow('dept-fin', { name: 'Finance', code: 'FIN' }));

    await settle();
    http
      .expectOne((request) => request.url === '/api/organization/departments')
      .flush(page([departmentRow('dept-fin')]));
    http.expectOne('/api/organization/options').flush(OPTIONS);

    await expect(promise).resolves.toMatchObject({ name: 'Finance' });
  });

  it('reassigns employees when deleting a job position', async () => {
    const promise = service.deletePosition('pos-old', 'pos-new');

    const del = http.expectOne(
      (request) =>
        request.url === '/api/organization/positions/pos-old' && request.method === 'DELETE',
    );
    expect(del.request.body).toEqual({ reassignTo: 'pos-new' });
    del.flush({ deleted: true, movedEmployees: 3 });

    await settle();
    http
      .expectOne((request) => request.url === '/api/organization/positions')
      .flush(page([]));
    http.expectOne('/api/organization/options').flush(OPTIONS);

    await expect(promise).resolves.toBeUndefined();
  });

  it('sends a null reassign target for a plain delete', async () => {
    const promise = service.deleteGroup('grp-old');

    const del = http.expectOne(
      (request) =>
        request.url === '/api/organization/groups/grp-old' && request.method === 'DELETE',
    );
    expect(del.request.body).toEqual({ reassignTo: null });
    del.flush({ deleted: true });

    await settle();
    http
      .expectOne((request) => request.url === '/api/organization/groups')
      .flush(page([]));
    http.expectOne('/api/organization/options').flush(OPTIONS);

    await promise;
  });

  it('loads summary and chart into their own signals', async () => {
    const summary = service.loadSummary();
    http.expectOne('/api/organization/summary').flush({
      totalDepartments: 5,
      totalGroups: 10,
      totalPositions: 15,
      totalEmployees: 128,
      activeDepartments: 5,
      activeGroups: 10,
      activePositions: 15,
      departments: [],
      unassignedEmployees: 0,
      recent: [],
    });
    await summary;

    expect(service.summary()?.totalEmployees).toBe(128);
    expect(service.summaryLoading()).toBe(false);

    const chart = service.loadChart();
    http.expectOne('/api/organization/chart').flush({
      company: 'Nusantara Digital',
      totalEmployees: 128,
      departments: [],
    });
    await chart;

    expect(service.chart()?.company).toBe('Nusantara Digital');
    expect(service.chartError()).toBeNull();
  });
});
