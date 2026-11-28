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

describe('EmployeeService', () => {
  let service: EmployeeService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(EmployeeService);
  });

  afterEach(() => localStorage.clear());

  it('seeds at least 100 employees', () => {
    expect(service.totalEmployees()).toBeGreaterThanOrEqual(100);
  });

  it('update() changes the stored record and keeps the username identity', () => {
    const target = service.all()[0];
    service.update(target.username, { firstName: 'Zaskia', basicSalary: 15_000_000 });

    const updated = service.findByUsername(target.username);
    expect(updated?.firstName).toBe('Zaskia');
    expect(updated?.basicSalary).toBe(15_000_000);
    expect(service.findByUsername(target.username)?.email).toBe(target.email);
  });

  it('remove() actually deletes the record', () => {
    const target = service.all()[0];
    const before = service.totalEmployees();

    service.remove(target.username);

    expect(service.totalEmployees()).toBe(before - 1);
    expect(service.findByUsername(target.username)).toBeUndefined();
  });

  it('removeMany() deletes several records in a single pass', () => {
    const [first, second] = service.all();
    const before = service.totalEmployees();

    const removed = service.removeMany([first.username, second.username]);

    expect(removed).toBe(2);
    expect(service.totalEmployees()).toBe(before - 2);
    expect(service.findByUsername(first.username)).toBeUndefined();
    expect(service.findByUsername(second.username)).toBeUndefined();
  });

  it('removeMany() ignores unknown usernames', () => {
    const before = service.totalEmployees();
    expect(service.removeMany(['tidak.ada'])).toBe(0);
    expect(service.totalEmployees()).toBe(before);
  });

  it('persists changes to localStorage', () => {
    const target = service.all()[0];
    service.update(target.username, { lastName: 'Diperbarui' });

    const stored = JSON.parse(localStorage.getItem('em.employees.v1') ?? '[]') as Employee[];
    expect(stored.find((item) => item.username === target.username)?.lastName).toBe('Diperbarui');
  });

  it('combines search parameters with AND', () => {
    service.updateQuery({ username: 'anisa', groups: ['Engineering'], status: '' });
    const rows = service.result().rows;

    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.username).toContain('anisa');
      expect(row.group).toBe('Engineering');
    }
  });

  it('filters by several groups at once (OR within groups, AND with other filters)', () => {
    service.updateQuery({ username: '', groups: ['Engineering', 'Design'], status: '' });

    const total = service.result().total;
    const engineering = service.all().filter((e) => e.group === 'Engineering').length;
    const design = service.all().filter((e) => e.group === 'Design').length;

    // Selecting two groups returns the sum of both, proving it is multi-select.
    expect(total).toBe(engineering + design);

    service.updateQuery({ status: 'Active' });
    for (const row of service.result().rows) {
      expect(['Engineering', 'Design']).toContain(row.group);
      expect(row.status).toBe('Active');
    }
  });

  it('treats an empty group selection as "all groups"', () => {
    service.updateQuery({ username: '', groups: [], status: '' });
    expect(service.result().total).toBe(service.totalEmployees());
    expect(service.activeFilterCount()).toBe(0);
  });
});
