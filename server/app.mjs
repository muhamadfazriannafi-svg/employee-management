/**
 * The BFF (Backend for Frontend).
 *
 * One Node process that owns everything the Angular app should not:
 * authentication, the employee data source, list querying, dashboard
 * aggregation, file export and the notification socket.
 *
 * Only this file knows the concrete repository. Swapping the JSON store for a
 * real backend means replacing `createJsonEmployeeRepository(...)` with an
 * implementation of the same interface (see `repositories/employee.repository.mjs`).
 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { clearCookie, createAuth, loginCookie, requireSession, sessionToken } from './auth.mjs';
import { buildSeedEmployees } from './data/employees.seed.mjs';
import { buildOrganizationSeed } from './data/organization.seed.mjs';
import { exportFileName, toCsv, toXlsx } from './lib/export.mjs';
import { HttpError, readJson, readOptionalJson, sendError, sendJson } from './lib/http.mjs';
import {
  parseReassign,
  validateOrganizationRecord,
} from './lib/organization-validation.mjs';
import { parseQuery } from './lib/query.mjs';
import { uniqueId } from './lib/unique-id.mjs';
import { validateEmployee } from './lib/validation.mjs';
import { createNotificationHub } from './notifications.mjs';
import { createJsonEmployeeRepository } from './repositories/employee.repository.mjs';
import {
  createJsonOrganizationRepository,
  slugify,
} from './repositories/organization.repository.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const DIST_DIR = resolve(here, '..', 'dist', 'employee-management', 'browser');
const DEFAULT_DATA_FILE = resolve(here, '..', '.data', 'employees.json');
const DEFAULT_ORGANIZATION_FILE = resolve(here, '..', '.data', 'organization.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/** Extensions served as files; anything else falls back to the SPA shell. */
const STATIC_EXTENSIONS = new Set(Object.keys(MIME_TYPES));

/**
 * @param {object} [options]
 * @param {string} [options.dataFile]
 * @param {string} [options.organizationFile]
 * @param {string} [options.distDir] folder served as the SPA build
 * @param {boolean} [options.quiet]
 * @param {Date} [options.now] fixed clock for deterministic tests
 */
export function createBff({
  dataFile = process.env.BFF_DATA_FILE ?? DEFAULT_DATA_FILE,
  organizationFile = process.env.BFF_ORGANIZATION_FILE ?? DEFAULT_ORGANIZATION_FILE,
  distDir = DIST_DIR,
  quiet = false,
  now = () => new Date(),
} = {}) {
  const seedEmployees = buildSeedEmployees();
  const repository = createJsonEmployeeRepository({ file: dataFile, seed: seedEmployees });
  const organization = createJsonOrganizationRepository({
    file: organizationFile,
    seed: buildOrganizationSeed(seedEmployees),
    employees: repository,
    now,
  });
  const auth = createAuth();
  const log = quiet ? () => {} : (message) => console.log(`[bff] ${message}`);

  const server = createServer((req, res) => {
    handle(req, res).catch((error) => sendError(res, error));
  });

  const hub = createNotificationHub({ server });

  async function handle(req, res) {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const path = url.pathname;

    if (!path.startsWith('/api/')) {
      return serveStatic(req, res, path);
    }

    // --- Auth ---------------------------------------------------------------
    if (path === '/api/auth/login' && req.method === 'POST') {
      const body = await readJson(req);
      const result = auth.login(body.username, body.password, body.remember === true);
      log(`login: ${result.user.username}`);
      return sendJson(
        res,
        200,
        { user: result.user },
        { 'Set-Cookie': loginCookie(result.token, result.maxAge) },
      );
    }

    if (path === '/api/auth/me' && req.method === 'GET') {
      const user = requireSession(auth, req);
      return sendJson(res, 200, { user });
    }

    if (path === '/api/auth/logout' && req.method === 'POST') {
      auth.logout(sessionToken(req));
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearCookie() });
    }

    // Everything below needs a session.
    requireSession(auth, req);

    // --- Dashboard ----------------------------------------------------------
    if (path === '/api/dashboard/summary' && req.method === 'GET') {
      return sendJson(res, 200, await repository.summary());
    }

    // --- Organization -------------------------------------------------------
    if (path.startsWith('/api/organization')) {
      return handleOrganization(req, res, url, path);
    }

    // --- Employees ----------------------------------------------------------
    if (path === '/api/employees' && req.method === 'GET') {
      return sendJson(res, 200, await repository.list(parseQuery(url.searchParams)));
    }

    if (path === '/api/employees' && req.method === 'POST') {
      const body = await readJson(req);
      const orgOptions = await organization.options();
      const { value, errors } = validateEmployee(body, {
        groups: orgOptions.groups.map((group) => group.name),
      });
      if (!value) {
        throw new HttpError(422, 'validation_failed', 'Data employee tidak valid.', { errors });
      }
      if (await repository.find(value.username)) {
        throw new HttpError(
          409,
          'duplicate_username',
          `Username "${value.username}" sudah digunakan.`,
        );
      }

      const links = await organization.resolveEmployeeLinks({
        group: value.group,
        jobPositionId: body.jobPositionId,
      });

      const employee = await repository.create({ ...value, ...links });
      hub.publish({
        tone: 'success',
        title: 'Employee ditambahkan',
        message: `${employee.firstName} ${employee.lastName} (${employee.username})`,
        link: `/employees/${employee.username}`,
      });
      log(`create: ${employee.username}`);
      return sendJson(res, 201, employee);
    }

    if (path === '/api/employees/bulk-delete' && req.method === 'POST') {
      const body = await readJson(req);
      const usernames = Array.isArray(body.usernames)
        ? body.usernames.filter((item) => typeof item === 'string')
        : [];
      const removed = await repository.removeMany(usernames);
      if (removed > 0) {
        hub.publish({
          tone: 'danger',
          title: `${removed} employee dihapus`,
          message: 'Dihapus melalui bulk action di Employee List.',
        });
      }
      log(`bulk delete: ${removed}`);
      return sendJson(res, 200, { removed });
    }

    if (path === '/api/employees/reset' && req.method === 'POST') {
      await repository.reset();
      await organization.reset();
      log('data reset to seed');
      return sendJson(res, 200, { reset: true });
    }

    // Export must be matched before the `/:username` route.
    if (path === '/api/employees/export' && req.method === 'GET') {
      const format = url.searchParams.get('format');
      if (format !== 'csv' && format !== 'xlsx') {
        throw new HttpError(400, 'invalid_format', 'Format export harus "csv" atau "xlsx".');
      }

      const query = parseQuery(url.searchParams);
      // Every matching row, not just the visible page.
      const rows = await repository.listAll(query);
      const fileName = exportFileName(format, now());

      const payload =
        format === 'csv' ? Buffer.from(toCsv(rows), 'utf8') : Buffer.from(toXlsx(rows, now()));

      hub.publish({
        tone: 'info',
        title: `Export ${format === 'csv' ? 'CSV' : 'Excel'}`,
        message: `${rows.length} employee diexport ke file ${format.toUpperCase()}.`,
      });
      log(`export ${format}: ${rows.length} rows`);

      res.writeHead(200, {
        'Content-Type':
          format === 'csv'
            ? 'text/csv; charset=utf-8'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Length': payload.length,
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(payload);
    }

    const employeePath = path.startsWith('/api/employees/')
      ? decodeURIComponent(path.slice('/api/employees/'.length))
      : null;

    if (employeePath && !employeePath.includes('/')) {
      const username = employeePath;

      if (req.method === 'GET') {
        const employee = await repository.find(username);
        if (!employee) {
          throw new HttpError(404, 'not_found', `Employee "${username}" tidak ditemukan.`);
        }
        return sendJson(res, 200, employee);
      }

      if (req.method === 'PUT') {
        const body = await readJson(req);
        const orgOptions = await organization.options();
        const { value, errors } = validateEmployee(body, {
          groups: orgOptions.groups.map((group) => group.name),
        });
        if (!value) {
          throw new HttpError(422, 'validation_failed', 'Data employee tidak valid.', { errors });
        }

        const current = await repository.find(username);
        if (!current) {
          throw new HttpError(404, 'not_found', `Employee "${username}" tidak ditemukan.`);
        }

        if (value.username !== username && (await repository.find(value.username))) {
          throw new HttpError(
            409,
            'duplicate_username',
            `Username "${value.username}" sudah digunakan.`,
          );
        }

        // Keep the organization links in step with the (possibly new) group.
        const links = await organization.resolveEmployeeLinks({
          group: value.group,
          jobPositionId: body.jobPositionId ?? current.jobPositionId ?? null,
        });

        const employee = await repository.update(username, { ...value, ...links });
        hub.publish({
          tone: 'warning',
          title: 'Employee diperbarui',
          message: `${employee.firstName} ${employee.lastName} (${employee.username})`,
          link: `/employees/${employee.username}`,
        });
        log(`update: ${username}${username === value.username ? '' : ` -> ${value.username}`}`);
        return sendJson(res, 200, employee);
      }

      if (req.method === 'DELETE') {
        const current = await repository.find(username);
        if (!current) {
          throw new HttpError(404, 'not_found', `Employee "${username}" tidak ditemukan.`);
        }

        await repository.remove(username);
        hub.publish({
          tone: 'danger',
          title: 'Employee dihapus',
          message: `${current.firstName} ${current.lastName} (${current.username})`,
        });
        log(`delete: ${username}`);
        return sendJson(res, 200, { removed: true, employee: current });
      }
    }

    throw new HttpError(404, 'not_found', 'Endpoint tidak ditemukan.');
  }

  /**
   * Routes for the Organization module: overview, three CRUD resources and the
   * chart. Kept separate from the employee routes because it has its own
   * validation, its own "in use" rules and its own notification messages.
   */
  async function handleOrganization(req, res, url, path) {
    const search = url.searchParams;

    const listQuery = (extraSortFields = ['name']) => ({
      search: search.get('search') ?? '',
      status: search.get('status') ?? '',
      departmentId: search.get('departmentId') ?? '',
      sort: search.get('sort') ?? extraSortFields[0],
      dir: search.get('dir') ?? 'asc',
      page: Number.parseInt(search.get('page') ?? '0', 10) || 0,
      size: Number.parseInt(search.get('size') ?? '10', 10) || 10,
    });

    if (path === '/api/organization/summary' && req.method === 'GET') {
      const [summary, recent] = await Promise.all([
        organization.summary(),
        organization.recentChanges(),
      ]);
      return sendJson(res, 200, { ...summary, recent: recent.rows });
    }

    if (path === '/api/organization/chart' && req.method === 'GET') {
      return sendJson(res, 200, await organization.chart());
    }

    if (path === '/api/organization/options' && req.method === 'GET') {
      return sendJson(res, 200, await organization.options());
    }

    // --- Departments --------------------------------------------------------
    if (path === '/api/organization/departments' && req.method === 'GET') {
      return sendJson(res, 200, await organization.listDepartments(listQuery()));
    }

    if (path === '/api/organization/departments' && req.method === 'POST') {
      const options = await organization.options();
      const body = await readJson(req);
      const { value, errors } = validateOrganizationRecord(body, {
        kind: 'department',
        takenCodes: new Set(options.departments.map((item) => item.code)),
        employeeUsernames: await employeeUsernames(),
      });
      if (!value) {
        throw new HttpError(422, 'validation_failed', 'Data department tidak valid.', { errors });
      }

      const created = await organization.createDepartment({
        ...value,
        id: uniqueId('dept', value.name, options.departments.map((item) => item.id)),
      });
      hub.publish({
        tone: 'success',
        title: 'Department ditambahkan',
        message: `${created.name} (${created.code})`,
        link: '/organization/departments',
      });
      log(`org: create department ${created.id}`);
      return sendJson(res, 201, created);
    }

    if (path.startsWith('/api/organization/departments/')) {
      const id = decodeURIComponent(path.slice('/api/organization/departments/'.length));
      const options = await organization.options();
      const existing = options.departments.find((item) => item.id === id);

      if (req.method === 'GET') {
        const detail = await organization.findDepartment(id);
        if (!detail) {
          throw new HttpError(404, 'not_found', `Department "${id}" tidak ditemukan.`);
        }
        return sendJson(res, 200, detail);
      }

      if (req.method === 'PUT') {
        if (!existing) {
          throw new HttpError(404, 'not_found', `Department "${id}" tidak ditemukan.`);
        }
        const body = await readJson(req);
        const { value, errors } = validateOrganizationRecord(body, {
          kind: 'department',
          takenCodes: new Set(
            options.departments.filter((item) => item.id !== id).map((item) => item.code),
          ),
          employeeUsernames: await employeeUsernames(),
        });
        if (!value) {
          throw new HttpError(422, 'validation_failed', 'Data department tidak valid.', { errors });
        }

        const updated = await organization.updateDepartment(id, value);
        hub.publish({
          tone: 'warning',
          title: 'Department diperbarui',
          message: `${updated.name} (${updated.code})`,
          link: '/organization/departments',
        });
        log(`org: update department ${id}`);
        return sendJson(res, 200, updated);
      }

      if (req.method === 'DELETE') {
        if (!existing) {
          throw new HttpError(404, 'not_found', `Department "${id}" tidak ditemukan.`);
        }
        const { reassignTo } = parseReassign(await readOptionalJson(req));

        if (reassignTo !== null) {
          const target = options.departments.find((item) => item.id === reassignTo);
          if (!target || target.id === id) {
            throw new HttpError(
              422,
              'invalid_reassign_target',
              'Department tujuan reassign tidak valid.',
            );
          }
        }

        let result;
        try {
          result = await organization.deleteDepartment(id, { reassignTo });
        } catch (error) {
          if (error.message === 'department_in_use') {
            throw new HttpError(
              409,
              'department_in_use',
              `Department "${existing.name}" masih memiliki ${error.details.groups} group dan ${error.details.employees} employee. Pilih department tujuan untuk memindahkannya.`,
              error.details,
            );
          }
          throw error;
        }

        hub.publish({
          tone: 'danger',
          title: 'Department dihapus',
          message:
            result.movedGroups + result.movedEmployees > 0
              ? `${existing.name} dihapus, ${result.movedGroups} group dan ${result.movedEmployees} employee dipindahkan.`
              : `${existing.name} (${existing.code})`,
        });
        log(`org: delete department ${id}`);
        return sendJson(res, 200, result);
      }
    }

    // --- Groups -------------------------------------------------------------
    if (path === '/api/organization/groups' && req.method === 'GET') {
      return sendJson(res, 200, await organization.listGroups(listQuery()));
    }

    if (path === '/api/organization/groups' && req.method === 'POST') {
      const options = await organization.options();
      const body = await readJson(req);
      const { value, errors } = validateOrganizationRecord(body, {
        kind: 'group',
        takenCodes: new Set(options.groups.map((item) => item.code)),
        departmentIds: new Set(options.departments.map((item) => item.id)),
        employeeUsernames: await employeeUsernames(),
      });
      if (!value) {
        throw new HttpError(422, 'validation_failed', 'Data group tidak valid.', { errors });
      }

      const created = await organization.createGroup({
        ...value,
        id: uniqueId('grp', value.name, options.groups.map((item) => item.id)),
      });
      hub.publish({
        tone: 'success',
        title: 'Group ditambahkan',
        message: `${created.name} (${created.code})`,
        link: '/organization/groups',
      });
      log(`org: create group ${created.id}`);
      return sendJson(res, 201, created);
    }

    if (path.startsWith('/api/organization/groups/')) {
      const id = decodeURIComponent(path.slice('/api/organization/groups/'.length));
      const options = await organization.options();
      const existing = options.groups.find((item) => item.id === id);

      if (req.method === 'GET') {
        const detail = await organization.findGroup(id);
        if (!detail) {
          throw new HttpError(404, 'not_found', `Group "${id}" tidak ditemukan.`);
        }
        return sendJson(res, 200, detail);
      }

      if (req.method === 'PUT') {
        if (!existing) {
          throw new HttpError(404, 'not_found', `Group "${id}" tidak ditemukan.`);
        }
        const body = await readJson(req);
        const { value, errors } = validateOrganizationRecord(body, {
          kind: 'group',
          takenCodes: new Set(options.groups.filter((item) => item.id !== id).map((item) => item.code)),
          departmentIds: new Set(options.departments.map((item) => item.id)),
          employeeUsernames: await employeeUsernames(),
        });
        if (!value) {
          throw new HttpError(422, 'validation_failed', 'Data group tidak valid.', { errors });
        }

        const updated = await organization.updateGroup(id, value);

        // A renamed group, or one moved to another department, has to update
        // its members: `employee.group` is a denormalised copy of the group
        // name, and `departmentId` must follow the group.
        let moved = 0;
        const renamed = updated.name !== existing.name;
        const movedDepartment = updated.departmentId !== existing.departmentId;

        if (renamed || movedDepartment) {
          const members = await repository.listAll({ groups: [existing.name] });
          for (const employee of members) {
            await repository.update(employee.username, {
              ...employee,
              group: updated.name,
              groupId: updated.id,
              departmentId: updated.departmentId,
            });
            moved += 1;
          }
        }

        hub.publish({
          tone: 'warning',
          title: 'Group diperbarui',
          message:
            moved > 0
              ? `${updated.name} diperbarui, ${moved} employee ikut disesuaikan.`
              : `${updated.name} (${updated.code})`,
          link: '/organization/groups',
        });
        log(`org: update group ${id}`);
        return sendJson(res, 200, updated);
      }

      if (req.method === 'DELETE') {
        if (!existing) {
          throw new HttpError(404, 'not_found', `Group "${id}" tidak ditemukan.`);
        }
        const { reassignTo } = parseReassign(await readOptionalJson(req));

        if (reassignTo !== null) {
          const target = options.groups.find((item) => item.id === reassignTo);
          if (!target || target.id === id) {
            throw new HttpError(422, 'invalid_reassign_target', 'Group tujuan reassign tidak valid.');
          }
        }

        let result;
        try {
          result = await organization.deleteGroup(id, { reassignTo });
        } catch (error) {
          if (error.message === 'group_in_use') {
            throw new HttpError(
              409,
              'group_in_use',
              `Group "${existing.name}" masih memiliki ${error.details.employees} employee. Pilih group tujuan untuk memindahkannya.`,
              error.details,
            );
          }
          throw error;
        }

        hub.publish({
          tone: 'danger',
          title: 'Group dihapus',
          message:
            result.movedEmployees > 0
              ? `${existing.name} dihapus, ${result.movedEmployees} employee dipindahkan.`
              : `${existing.name} (${existing.code})`,
        });
        log(`org: delete group ${id}`);
        return sendJson(res, 200, result);
      }
    }

    // --- Positions ----------------------------------------------------------
    if (path === '/api/organization/positions' && req.method === 'GET') {
      return sendJson(res, 200, await organization.listPositions(listQuery()));
    }

    if (path === '/api/organization/positions' && req.method === 'POST') {
      const options = await organization.options();
      const body = await readJson(req);
      const { value, errors } = validateOrganizationRecord(body, {
        kind: 'position',
        takenCodes: new Set(options.positions.map((item) => item.code)),
        departmentIds: new Set(options.departments.map((item) => item.id)),
      });
      if (!value) {
        throw new HttpError(422, 'validation_failed', 'Data job position tidak valid.', { errors });
      }

      const created = await organization.createPosition({
        ...value,
        id: uniqueId('pos', value.name, options.positions.map((item) => item.id)),
      });
      hub.publish({
        tone: 'success',
        title: 'Job position ditambahkan',
        message: `${created.name} (${created.code})`,
        link: '/organization/positions',
      });
      log(`org: create position ${created.id}`);
      return sendJson(res, 201, created);
    }

    if (path.startsWith('/api/organization/positions/')) {
      const id = decodeURIComponent(path.slice('/api/organization/positions/'.length));
      const options = await organization.options();
      const existing = options.positions.find((item) => item.id === id);

      if (req.method === 'GET') {
        const detail = await organization.findPositionDetail(id);
        if (!detail) {
          throw new HttpError(404, 'not_found', `Job position "${id}" tidak ditemukan.`);
        }
        return sendJson(res, 200, detail);
      }

      if (req.method === 'PUT') {
        if (!existing) {
          throw new HttpError(404, 'not_found', `Job position "${id}" tidak ditemukan.`);
        }
        const body = await readJson(req);
        const { value, errors } = validateOrganizationRecord(body, {
          kind: 'position',
          takenCodes: new Set(
            options.positions.filter((item) => item.id !== id).map((item) => item.code),
          ),
          departmentIds: new Set(options.departments.map((item) => item.id)),
        });
        if (!value) {
          throw new HttpError(422, 'validation_failed', 'Data job position tidak valid.', { errors });
        }

        const updated = await organization.updatePosition(id, value);
        hub.publish({
          tone: 'warning',
          title: 'Job position diperbarui',
          message: `${updated.name} (${updated.code})`,
          link: '/organization/positions',
        });
        log(`org: update position ${id}`);
        return sendJson(res, 200, updated);
      }

      if (req.method === 'DELETE') {
        if (!existing) {
          throw new HttpError(404, 'not_found', `Job position "${id}" tidak ditemukan.`);
        }

        const { reassignTo } = parseReassign(await readOptionalJson(req));

        if (reassignTo !== null) {
          const target = options.positions.find((item) => item.id === reassignTo);
          if (!target || target.id === id) {
            throw new HttpError(422, 'invalid_reassign_target', 'Job position tujuan tidak valid.');
          }
        }

        let result;
        try {
          result = await organization.deletePosition(id, { reassignTo });
        } catch (error) {
          if (error.message === 'position_in_use') {
            throw new HttpError(
              409,
              'position_in_use',
              `Job position "${existing.name}" masih dipakai oleh ${error.details.employees} employee. Pilih job position tujuan untuk memindahkannya.`,
              error.details,
            );
          }
          throw error;
        }

        hub.publish({
          tone: 'danger',
          title: 'Job position dihapus',
          message:
            result.movedEmployees > 0
              ? `${existing.name} dihapus, ${result.movedEmployees} employee dipindahkan.`
              : `${existing.name} (${existing.code})`,
        });
        log(`org: delete position ${id}`);
        return sendJson(res, 200, result);
      }
    }

    throw new HttpError(404, 'not_found', 'Endpoint organization tidak ditemukan.');
  }

  /** Usernames of every employee, for the manager/leader dropdowns. */
  async function employeeUsernames() {
    const employees = await repository.listAll({});
    return new Set(employees.map((employee) => employee.username));
  }

  async function serveStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      throw new HttpError(405, 'method_not_allowed', 'Method tidak diizinkan.');
    }

    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const root = resolve(distDir);
    const candidate = normalize(join(root, relative));

    // Prevent path traversal outside the build output.
    if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) {
      throw new HttpError(404, 'not_found', 'File tidak ditemukan.');
    }

    let file = candidate;
    let body;

    try {
      body = await readFile(file);
    } catch {
      // SPA fallback: unknown routes render the Angular shell. A route segment
      // may still look like a filename (`/employees/e2e.probe`), so only known
      // asset extensions are treated as missing files.
      if (STATIC_EXTENSIONS.has(extname(relative).toLowerCase())) {
        throw new HttpError(404, 'not_found', 'File tidak ditemukan.');
      }
      file = join(root, 'index.html');
      try {
        body = await readFile(file);
      } catch {
        return sendJson(res, 200, {
          name: 'employee-management-bff',
          hint: 'Jalankan `npm start` untuk dev (Angular + BFF), atau `npm run build` lalu start ulang untuk mode produksi.',
        });
      }
    }

    res.writeHead(200, {
      'Content-Type': MIME_TYPES[extname(file)] ?? 'application/octet-stream',
      'Content-Length': body.length,
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  return {
    server,
    repository,
    organization,
    hub,
    auth,
    dataFile,
    organizationFile,

    /** Starts listening; resolves with the effective port (0 = random). */
    listen(port = 4201, host = '127.0.0.1') {
      return new Promise((resolvePromise, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          server.off('error', reject);
          const address = server.address();
          resolvePromise(typeof address === 'object' && address ? address.port : port);
        });
      });
    },

    /** Detaches the WebSocket listeners, then closes the HTTP server. */
    async close() {
      await hub.close();
      await new Promise((resolvePromise) => server.close(() => resolvePromise()));
    },
  };
}

