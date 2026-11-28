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
import { exportFileName, toCsv, toXlsx } from './lib/export.mjs';
import { HttpError, readJson, sendError, sendJson } from './lib/http.mjs';
import { parseQuery } from './lib/query.mjs';
import { validateEmployee } from './lib/validation.mjs';
import { createNotificationHub } from './notifications.mjs';
import { createJsonEmployeeRepository } from './repositories/employee.repository.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const DIST_DIR = resolve(here, '..', 'dist', 'employee-management', 'browser');
const DEFAULT_DATA_FILE = resolve(here, '..', '.data', 'employees.json');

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
 * @param {string} [options.distDir] folder served as the SPA build
 * @param {boolean} [options.quiet]
 * @param {Date} [options.now] fixed clock for deterministic tests
 */
export function createBff({
  dataFile = process.env.BFF_DATA_FILE ?? DEFAULT_DATA_FILE,
  distDir = DIST_DIR,
  quiet = false,
  now = () => new Date(),
} = {}) {
  const repository = createJsonEmployeeRepository({ file: dataFile, seed: buildSeedEmployees() });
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

    // --- Employees ----------------------------------------------------------
    if (path === '/api/employees' && req.method === 'GET') {
      return sendJson(res, 200, await repository.list(parseQuery(url.searchParams)));
    }

    if (path === '/api/employees' && req.method === 'POST') {
      const body = await readJson(req);
      const { value, errors } = validateEmployee(body);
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

      const employee = await repository.create(value);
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
        const { value, errors } = validateEmployee(body);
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

        const employee = await repository.update(username, value);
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
    hub,
    auth,
    dataFile,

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

