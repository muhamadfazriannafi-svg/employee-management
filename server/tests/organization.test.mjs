import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { createBff } from '../app.mjs';

/** Boots an isolated BFF with throwaway employee + organization files. */
async function boot() {
  const dir = await mkdtemp(join(tmpdir(), 'org-test-'));
  const bff = createBff({
    dataFile: join(dir, 'employees.json'),
    organizationFile: join(dir, 'organization.json'),
    quiet: true,
  });
  const port = await bff.listen(0);
  const base = `http://127.0.0.1:${port}`;
  let cookie = '';

  async function request(path, options = {}) {
    const headers = { ...(options.headers ?? {}) };
    if (cookie) headers['cookie'] = cookie;
    if (options.body !== undefined) headers['content-type'] = 'application/json';

    const response = await fetch(`${base}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const setCookie = response.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];

    const type = response.headers.get('content-type') ?? '';
    const body = type.includes('application/json') ? await response.json() : null;
    return { status: response.status, body };
  }

  return {
    request,
    async login() {
      const result = await request('/api/auth/login', {
        method: 'POST',
        body: { username: 'admin', password: 'admin123' },
      });
      assert.equal(result.status, 200);
    },
    async close() {
      await bff.close();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

describe('Organization API', () => {
  let bff;

  before(async () => {
    bff = await boot();
    await bff.login();
  });
  after(async () => bff.close());

  test('requires a session', async () => {
    const anon = await boot();
    const { status } = await anon.request('/api/organization/summary');
    assert.equal(status, 401);
    await anon.close();
  });

  test('seeds 5 departments, 10 groups, 15 positions and 128 employees', async () => {
    const { status, body } = await bff.request('/api/organization/summary');
    assert.equal(status, 200);
    assert.equal(body.totalDepartments, 5);
    assert.equal(body.totalGroups, 10);
    assert.equal(body.totalPositions, 15);
    assert.equal(body.totalEmployees, 128);
    assert.equal(body.departments.length, 5);
    assert.equal(body.unassignedEmployees, 0);
  });

  test('option lists drive the employee form', async () => {
    const { body } = await bff.request('/api/organization/options');
    assert.equal(body.departments.length, 5);
    assert.equal(body.groups.length, 10);
    assert.equal(body.positions.length, 15);
    // Every position belongs to a department.
    for (const position of body.positions) {
      assert.ok(body.departments.some((department) => department.id === position.departmentId));
    }
    // Manager / leader pickers use the same employee list as the app.
    assert.ok(body.employees.length >= 100);
    assert.ok(body.employees.every((employee) => employee.id && employee.name));
  });

  test('department list supports search, pagination and derived counts', async () => {
    const all = await bff.request('/api/organization/departments?size=100');
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 5);

    const eng = all.body.rows.find((row) => row.code === 'ENG');
    assert.equal(eng.groupCount, 3);
    assert.ok(eng.employeeCount > 0);
    assert.ok(eng.manager?.username);

    const searched = await bff.request('/api/organization/departments?search=fin');
    assert.equal(searched.body.total, 1);
    assert.equal(searched.body.rows[0].name, 'Finance');

    const paged = await bff.request('/api/organization/departments?size=2&page=1');
    assert.equal(paged.body.rows.length, 2);
    assert.equal(paged.body.pageCount, 3);
  });

  test('department detail contains manager, groups and employees', async () => {
    const { status, body } = await bff.request('/api/organization/departments/dept-eng');
    assert.equal(status, 200);
    assert.equal(body.department.name, 'Engineering');
    assert.equal(body.groups.length, 3);
    assert.ok(body.totalEmployees > 0);
    assert.equal(body.employees.length, body.totalEmployees);
    assert.ok(body.employees.every((employee) => employee.position?.name));
  });

  test('creates, updates and deletes an empty department', async () => {
    const created = await bff.request('/api/organization/departments', {
      method: 'POST',
      body: {
        name: 'Research & Development',
        code: 'RND',
        description: 'Eksperimen produk baru.',
        status: 'Active',
        managerUsername: null,
      },
    });
    assert.equal(created.status, 201);
    const id = created.body.id;
    assert.equal(id, 'dept-research-development');

    const updated = await bff.request(`/api/organization/departments/${id}`, {
      method: 'PUT',
      body: { name: 'R&D Lab', code: 'RND', description: '', status: 'Inactive' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.name, 'R&D Lab');
    assert.equal(updated.body.status, 'Inactive');
    assert.ok(updated.body.updatedAt);

    const removed = await bff.request(`/api/organization/departments/${id}`, { method: 'DELETE' });
    assert.equal(removed.status, 200);
    assert.equal(removed.body.deleted, true);

    const missing = await bff.request(`/api/organization/departments/${id}`);
    assert.equal(missing.status, 404);
  });

  test('rejects duplicate codes and unknown references', async () => {
    const duplicate = await bff.request('/api/organization/groups', {
      method: 'POST',
      body: { name: 'Another team', code: 'ENG-CORE', departmentId: 'dept-eng' },
    });
    assert.equal(duplicate.status, 422);
    assert.match(duplicate.body.error.details.errors.code, /sudah digunakan/);

    const unknownDepartment = await bff.request('/api/organization/groups', {
      method: 'POST',
      body: { name: 'Ghost team', code: 'GHOST', departmentId: 'dept-nope' },
    });
    assert.equal(unknownDepartment.status, 422);
    assert.match(unknownDepartment.body.error.details.errors.departmentId, /tidak ditemukan/);

    const unknownManager = await bff.request('/api/organization/departments', {
      method: 'POST',
      body: { name: 'Ghost dept', code: 'GHOSTD', managerUsername: 'nobody.here' },
    });
    assert.equal(unknownManager.status, 422);
    assert.match(unknownManager.body.error.details.errors.managerUsername, /tidak ditemukan/);
  });

  test('refuses to delete a department that still has groups or employees', async () => {
    const { status, body } = await bff.request('/api/organization/departments/dept-eng', {
      method: 'DELETE',
    });
    assert.equal(status, 409);
    assert.equal(body.error.code, 'department_in_use');
    assert.equal(body.error.details.groups, 3);
    assert.ok(body.error.details.employees > 0);
  });

  test('reassigns groups and employees before deleting a department', async () => {
    const options = await bff.request('/api/organization/options');
    const target = options.body.departments.find((item) => item.id === 'dept-ops');

    const before = await bff.request('/api/organization/departments/dept-eng');
    const movedEmployees = before.body.totalEmployees;

    const { status, body } = await bff.request('/api/organization/departments/dept-eng', {
      method: 'DELETE',
      body: { reassignTo: target.id },
    });
    assert.equal(status, 200);
    assert.equal(body.movedGroups, 3);
    assert.equal(body.movedEmployees, movedEmployees);

    const after = await bff.request('/api/organization/options');
    assert.ok(!after.body.departments.some((item) => item.id === 'dept-eng'));
    assert.ok(after.body.groups.every((group) => group.departmentId !== 'dept-eng'));

    // Employees followed their groups into the target department.
    const chart = await bff.request('/api/organization/chart');
    const ops = chart.body.departments.find((department) => department.id === 'dept-ops');
    assert.ok(ops.totalEmployees >= movedEmployees);
  });

  test('renaming a group renames it on its employees', async () => {
    const options = await bff.request('/api/organization/options');
    const group = options.body.groups.find((item) => item.name === 'Legal');

    const { status } = await bff.request(`/api/organization/groups/${group.id}`, {
      method: 'PUT',
      body: {
        name: 'Legal & Compliance',
        code: group.code,
        departmentId: group.departmentId,
        description: group.description,
        status: group.status,
        leaderUsername: null,
      },
    });
    assert.equal(status, 200);

    const groupDetail = await bff.request(`/api/organization/groups/${group.id}`);
    assert.equal(groupDetail.body.group.name, 'Legal & Compliance');
    assert.ok(
      groupDetail.body.employees.every((employee) => employee.group === 'Legal & Compliance'),
    );
  });

  test('refuses to delete a group with employees, then reassigns them', async () => {
    const options = await bff.request('/api/organization/options');
    const source = options.body.groups.find((item) => item.name === 'Sales');
    const target = options.body.groups.find((item) => item.name === 'Marketing');

    const blocked = await bff.request(`/api/organization/groups/${source.id}`, {
      method: 'DELETE',
    });
    assert.equal(blocked.status, 409);
    assert.equal(blocked.body.error.code, 'group_in_use');

    const moved = await bff.request(`/api/organization/groups/${source.id}`, {
      method: 'DELETE',
      body: { reassignTo: target.id },
    });
    assert.equal(moved.status, 200);
    assert.ok(moved.body.movedEmployees > 0);

    const targetDetail = await bff.request(`/api/organization/groups/${target.id}`);
    assert.ok(targetDetail.body.employees.every((employee) => employee.group === 'Marketing'));
  });

  test('creates and blocks deleting a job position that is in use', async () => {
    const created = await bff.request('/api/organization/positions', {
      method: 'POST',
      body: {
        name: 'Data Analyst',
        code: 'DAT',
        level: 'Mid',
        departmentId: 'dept-fin',
        description: 'Analisis data keuangan.',
        status: 'Active',
      },
    });
    assert.equal(created.status, 201);

    const removed = await bff.request(`/api/organization/positions/${created.body.id}`, {
      method: 'DELETE',
    });
    assert.equal(removed.status, 200);

    const inUse = await bff.request('/api/organization/positions/pos-software-engineer', {
      method: 'DELETE',
    });
    assert.equal(inUse.status, 409);
    assert.equal(inUse.body.error.code, 'position_in_use');
    assert.ok(inUse.body.error.details.employees > 0);
  });

  test('reassigns employees before deleting a job position in use', async () => {
    const created = await bff.request('/api/organization/positions', {
      method: 'POST',
      body: {
        name: 'Finance Analyst',
        code: 'FAN',
        level: 'Mid',
        departmentId: 'dept-fin',
        description: 'Analisis anggaran.',
        status: 'Active',
      },
    });
    assert.equal(created.status, 201);

    const source = await bff.request('/api/organization/positions/pos-accountant');
    const affected = source.body.totalEmployees;
    assert.ok(affected > 0);

    const moved = await bff.request('/api/organization/positions/pos-accountant', {
      method: 'DELETE',
      body: { reassignTo: created.body.id },
    });
    assert.equal(moved.status, 200);
    assert.equal(moved.body.movedEmployees, affected);

    const target = await bff.request(`/api/organization/positions/${created.body.id}`);
    assert.equal(target.body.totalEmployees, affected);
    assert.ok(
      target.body.employees.every((employee) => employee.jobPositionId === created.body.id),
    );
  });

  test('chart exposes company → department → group → employee', async () => {
    const { status, body } = await bff.request('/api/organization/chart');
    assert.equal(status, 200);
    assert.equal(body.departments.length, 4); // Engineering was merged into Operations above.

    const department = body.departments.find((item) => item.groups.length > 0);
    assert.ok(department.manager?.username);
    const group = department.groups.find((item) => item.employees.length > 0);
    assert.ok(group.leader?.username);
    assert.ok(group.employees[0].position);
    assert.equal(
      body.departments.reduce(
        (sum, item) => sum + item.groups.reduce((inner, g) => inner + g.totalEmployees, 0),
        0,
      ),
      body.totalEmployees,
    );
  });

  test('recent changes feed the overview', async () => {
    const { body } = await bff.request('/api/organization/summary');
    assert.ok(Array.isArray(body.recent));
    assert.ok(body.recent.length > 0);
    assert.ok(body.recent.every((entry) => entry.kind && entry.name && entry.at));
    assert.ok(['department', 'group', 'position'].includes(body.recent[0].kind));
  });

  test('employee writes receive organization links', async () => {
    // Pick a live Finance position: earlier tests may have replaced some.
    const options = await bff.request('/api/organization/options');
    const position = options.body.positions.find((item) => item.departmentId === 'dept-fin');
    assert.ok(position);

    const created = await bff.request('/api/employees', {
      method: 'POST',
      body: {
        username: 'org.probe',
        firstName: 'Org',
        lastName: 'Probe',
        email: 'org.probe@company.co.id',
        birthDate: '1995-02-20',
        basicSalary: 9_000_000,
        status: 'Active',
        group: 'Finance',
        description: 'Probe employee for the organization module.',
        jobPositionId: position.id,
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.groupId, 'grp-fin');
    assert.equal(created.body.departmentId, 'dept-fin');
    assert.equal(created.body.jobPositionId, position.id);

    const removed = await bff.request('/api/employees/org.probe', { method: 'DELETE' });
    assert.equal(removed.status, 200);
  });

  test('unknown group is rejected now that groups are records', async () => {
    const { status, body } = await bff.request('/api/employees', {
      method: 'POST',
      body: {
        username: 'bad.group',
        firstName: 'Bad',
        lastName: 'Group',
        email: 'bad.group@company.co.id',
        birthDate: '1995-02-20',
        basicSalary: 1_000_000,
        status: 'Active',
        group: 'Not A Group',
        description: 'x',
      },
    });
    assert.equal(status, 422);
    assert.match(body.error.details.errors.group, /tidak dikenal/);
  });
});
