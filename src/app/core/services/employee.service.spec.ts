import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EmployeeService } from './employee.service';
import { Employee } from '../models/employee';

function makeEmployee(username: string, overrides: Partial<Employee> = {}): Employee {
  return {
    username,
    firstName: 'Test',
    lastName: 'User',
    email: `${username}@company.co.id`,
    birthDate: '1996-04-12',
    basicSalary: 10_000_000,
    status: 'Active',
    group: 'Engineering',
    description: 'Fixture record.',
    ...overrides,
  };
}

/** Builds the envelope the BFF returns from `GET /api/employees`. */
function page(rows: Employee[], total = rows.length, totalEmployees = 128) {
  return { rows, total, totalEmployees, page: 0, size: 10, pageCount: 1 };
}

/** Lets the promise chain inside `load()` finish. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('EmployeeService', () => {
  let service: EmployeeService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(EmployeeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Answers the request fired by the constructor effect. */
  async function flushInitial(body = page([makeEmployee('anisa.prakoso')])) {
    TestBed.tick();
    http.expectOne((request) => request.url === '/api/employees').flush(body);
    await settle();
  }

  /** Answers the request triggered by a query change. */
  async function flushQuery(body = page([])) {
    TestBed.tick();
    http.expectOne((request) => request.url === '/api/employees').flush(body);
    await settle();
  }

  it('requests the first page on startup with the default query', async () => {
    TestBed.tick();
    const req = http.expectOne((request) => request.url === '/api/employees');

    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe('10');
    expect(req.request.params.get('sort')).toBe('username');
    expect(req.request.params.get('dir')).toBe('asc');

    req.flush(page([makeEmployee('anisa.prakoso')]));
    await settle();
  });

  it('exposes the totals sent by the server', async () => {
    await flushInitial(page([makeEmployee('a')], 42, 128));

    expect(service.result().total).toBe(42);
    expect(service.totalEmployees()).toBe(128);
    expect(service.filteredCount()).toBe(42);
  });

  it('sends the filters as query parameters', async () => {
    await flushInitial();

    service.updateQuery({ username: 'anisa', groups: ['Engineering', 'Design'], status: 'Active' });
    TestBed.tick();

    const req = http.expectOne((request) => request.url === '/api/employees');
    expect(req.request.params.get('username')).toBe('anisa');
    expect(req.request.params.get('groups')).toBe('Engineering,Design');
    expect(req.request.params.get('status')).toBe('Active');
    // Changing a filter always resets paging.
    expect(req.request.params.get('page')).toBe('0');

    req.flush(page([]));
    await settle();
  });

  it('resets the page when the page size changes', async () => {
    await flushInitial();

    service.updateQuery({ page: 3 });
    TestBed.tick();
    const paging = http.expectOne((request) => request.url === '/api/employees');
    expect(paging.request.params.get('page')).toBe('3');
    paging.flush(page([]));
    await settle();

    service.updateQuery({ size: 25 });
    TestBed.tick();
    const resized = http.expectOne((request) => request.url === '/api/employees');
    expect(resized.request.params.get('size')).toBe('25');
    expect(resized.request.params.get('page')).toBe('0');
    resized.flush(page([]));
    await settle();
  });

  it('toggles the sort direction for the same column', async () => {
    await flushInitial();

    service.toggleSort('basicSalary');
    TestBed.tick();
    let req = http.expectOne((request) => request.url === '/api/employees');
    expect(req.request.params.get('sort')).toBe('basicSalary');
    expect(req.request.params.get('dir')).toBe('asc');
    req.flush(page([]));
    await settle();

    service.updateQuery({ page: 0 });
    service.toggleSort('basicSalary');
    TestBed.tick();
    req = http.expectOne((request) => request.url === '/api/employees');
    expect(req.request.params.get('dir')).toBe('desc');
    req.flush(page([]));
    await settle();
  });

  it('counts active filters', async () => {
    await flushInitial();
    expect(service.activeFilterCount()).toBe(0);

    service.updateQuery({ username: 'anisa', status: 'Active' });
    await flushQuery();

    expect(service.activeFilterCount()).toBe(2);
  });

  it('creates a record through the BFF and reloads the page', async () => {
    await flushInitial();

    const employee = makeEmployee('budi.santoso');
    const promise = service.add(employee);

    const post = http.expectOne(
      (request) => request.url === '/api/employees' && request.method === 'POST',
    );
    expect(post.request.body).toEqual(employee);
    post.flush(employee);

    await settle();
    await flushQuery(page([employee]));

    await expect(promise).resolves.toEqual(employee);
  });

  it('sends the full payload on update, including a renamed username', async () => {
    await flushInitial();

    const employee = makeEmployee('budi.baru');
    const promise = service.update('budi.santoso', employee);

    const put = http.expectOne(
      (request) => request.url === '/api/employees/budi.santoso' && request.method === 'PUT',
    );
    expect(put.request.body).toEqual(employee);
    put.flush(employee);

    await settle();
    await flushQuery(page([employee]));

    await expect(promise).resolves.toEqual(employee);
  });

  it('bulk deletes through one endpoint and returns the removed count', async () => {
    await flushInitial();

    const promise = service.removeMany(['a.one', 'b.two']);

    const post = http.expectOne('/api/employees/bulk-delete');
    expect(post.request.body).toEqual({ usernames: ['a.one', 'b.two'] });
    post.flush({ removed: 2 });

    await settle();
    await flushQuery(page([]));

    await expect(promise).resolves.toBe(2);
  });

  it('skips the request when bulk delete has no targets', async () => {
    await flushInitial();

    await expect(service.removeMany([])).resolves.toBe(0);
    http.expectNone('/api/employees/bulk-delete');
  });

  it('builds export params without paging', async () => {
    await flushInitial();

    service.updateQuery({ groups: ['Legal'], status: 'Active' });
    await flushQuery();

    const params = service.exportParams();
    expect(params.get('groups')).toBe('Legal');
    expect(params.get('status')).toBe('Active');
    expect(params.has('page')).toBe(false);
  });

  it('reports a friendly error when the server fails', async () => {
    TestBed.tick();
    http
      .expectOne((request) => request.url === '/api/employees')
      .flush({ error: { message: 'down' } }, { status: 500, statusText: 'Server Error' });

    await settle();
    expect(service.error()).toBe('Gagal memuat data employee dari server.');
  });
});
