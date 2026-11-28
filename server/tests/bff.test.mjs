import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { createBff } from '../app.mjs';

/**
 * Boots an isolated BFF on a random port with a throwaway JSON file.
 *
 * @param {{ seedDist?: boolean }} [options] when true, a fake SPA build is
 *   written so static serving can be tested without running `ng build`.
 */
async function boot({ seedDist = false } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'bff-test-'));
  let distDir;

  if (seedDist) {
    distDir = join(dir, 'dist');
    await mkdir(join(distDir, 'assets'), { recursive: true });
    await writeFile(join(distDir, 'index.html'), '<!doctype html><title>SPA shell</title>');
    await writeFile(join(distDir, 'main-abc.js'), 'console.log("bundle");');
    await writeFile(join(distDir, 'assets', 'logo.svg'), '<svg></svg>');
  }

  const bff = createBff({ dataFile: join(dir, 'employees.json'), quiet: true, distDir });
  const port = await bff.listen(0);
  const base = `http://127.0.0.1:${port}`;

  /** Keeps the session cookie between requests, like a browser would. */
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
    const body = type.includes('application/json')
      ? await response.json()
      : new Uint8Array(await response.arrayBuffer());

    return { status: response.status, body, headers: response.headers };
  }

  return {
    base,
    /** Absolute path of the JSON file, so a second instance can reuse it. */
    dataFile: bff.dataFile,
    request,
    /** Raw fetch for static files, returning text so HTML can be asserted. */
    async text(path) {
      const response = await fetch(`${base}${path}`, { redirect: 'manual' });
      return {
        status: response.status,
        type: response.headers.get('content-type') ?? '',
        body: await response.text(),
      };
    },
    /**
     * Sends a literal request path, bypassing the client-side URL normalisation
     * that `fetch` performs. Needed to test path traversal handling.
     */
    rawStatus(rawPath) {
      return new Promise((resolvePromise, reject) => {
        const request = httpRequest(
          { host: '127.0.0.1', port, path: rawPath, method: 'GET' },
          (response) => {
            response.resume();
            response.on('end', () => resolvePromise(response.statusCode));
          },
        );
        request.on('error', reject);
        request.end();
      });
    },
    async login() {
      const result = await request('/api/auth/login', {
        method: 'POST',
        body: { username: 'admin', password: 'admin123', remember: true },
      });
      assert.equal(result.status, 200);
      return result;
    },
    async close() {
      await bff.close();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

describe('BFF auth', () => {
  let bff;
  before(async () => {
    bff = await boot();
  });
  after(async () => bff.close());

  test('rejects unauthenticated API calls', async () => {
    const { status } = await bff.request('/api/employees');
    assert.equal(status, 401);
  });

  test('rejects wrong credentials', async () => {
    const { status } = await bff.request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'salah' },
    });
    assert.equal(status, 401);
  });

  test('sets an HttpOnly session cookie on login', async () => {
    const { headers } = await bff.login();
    const cookie = headers.get('set-cookie');
    assert.match(cookie, /em_session=/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
  });

  test('returns the session user after login', async () => {
    await bff.login();
    const { status, body } = await bff.request('/api/auth/me');
    assert.equal(status, 200);
    assert.deepEqual(body.user, { username: 'admin', displayName: 'Admin User' });
  });

  test('logout clears the session', async () => {
    await bff.login();
    await bff.request('/api/auth/logout', { method: 'POST', body: {} });
    const { status } = await bff.request('/api/auth/me');
    assert.equal(status, 401);
  });
});

describe('BFF employees', () => {
  let bff;
  before(async () => {
    bff = await boot();
    await bff.login();
  });
  after(async () => bff.close());

  test('lists a page with the total for the whole data set', async () => {
    const { status, body } = await bff.request('/api/employees?page=0&size=10');
    assert.equal(status, 200);
    assert.equal(body.rows.length, 10);
    assert.equal(body.total, 128);
    assert.equal(body.totalEmployees, 128);
    assert.equal(body.pageCount, 13);
  });

  test('combines two search parameters with AND', async () => {
    const { body } = await bff.request(
      '/api/employees?username=anisa&groups=Engineering&status=Active&size=100',
    );

    assert.ok(body.total > 0);
    assert.ok(body.total < 128);
    for (const row of body.rows) {
      assert.match(row.username, /anisa/);
      assert.equal(row.group, 'Engineering');
      assert.equal(row.status, 'Active');
    }
  });

  test('sorts by salary descending', async () => {
    const { body } = await bff.request('/api/employees?sort=basicSalary&dir=desc&size=5');
    const salaries = body.rows.map((row) => row.basicSalary);
    assert.deepEqual(
      salaries,
      [...salaries].sort((a, b) => b - a),
    );
  });

  test('creates, reads, updates and deletes a record', async () => {
    const employee = {
      username: 'test.user',
      firstName: 'Test',
      lastName: 'User',
      email: 'test.user@company.co.id',
      birthDate: '1996-04-12',
      basicSalary: 12500000,
      status: 'Active',
      group: 'Engineering',
      description: 'Dibuat oleh test.',
    };

    const created = await bff.request('/api/employees', { method: 'POST', body: employee });
    assert.equal(created.status, 201);
    assert.equal(created.body.username, 'test.user');

    const read = await bff.request('/api/employees/test.user');
    assert.equal(read.status, 200);
    assert.equal(read.body.firstName, 'Test');

    const updated = await bff.request('/api/employees/test.user', {
      method: 'PUT',
      body: { ...employee, firstName: 'Diubah' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.firstName, 'Diubah');

    const removed = await bff.request('/api/employees/test.user', { method: 'DELETE' });
    assert.equal(removed.status, 200);
    assert.equal((await bff.request('/api/employees/test.user')).status, 404);
  });

  test('rejects a duplicate username with 409', async () => {
    const { body } = await bff.request('/api/employees?size=1');
    const existing = body.rows[0];

    const { status } = await bff.request('/api/employees', {
      method: 'POST',
      body: { ...existing },
    });
    assert.equal(status, 409);
  });

  test('validates the payload before writing', async () => {
    const { status, body } = await bff.request('/api/employees', {
      method: 'POST',
      body: { username: 'x', email: 'nope', birthDate: '2999-01-01', basicSalary: -5 },
    });

    assert.equal(status, 422);
    assert.equal(body.error.code, 'validation_failed');
    assert.ok(body.error.details.errors.email);
    assert.ok(body.error.details.errors.birthDate);
  });

  test('persists data to the JSON file across restarts', async () => {
    const created = await bff.request('/api/employees', {
      method: 'POST',
      body: {
        username: 'persist.one',
        firstName: 'Persist',
        lastName: 'One',
        email: 'persist.one@company.co.id',
        birthDate: '1990-01-01',
        basicSalary: 1000,
        status: 'Active',
        group: 'Legal',
        description: 'Uji persistensi.',
      },
    });
    assert.equal(created.status, 201);
    assert.ok(bff.dataFile, 'the test must know which JSON file is used');

    // Second instance reading the same JSON file, like a server restart.
    const bff2 = createBff({ dataFile: bff.dataFile, quiet: true });
    const port = await bff2.listen(0);

    try {
      const login = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password: 'admin123' }),
      });
      const cookie = login.headers.get('set-cookie').split(';')[0];

      const response = await fetch(`http://127.0.0.1:${port}/api/employees/persist.one`, {
        headers: { cookie },
      });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).firstName, 'Persist');
    } finally {
      await bff2.close();
    }
  });

  test('bulk delete removes several records at once', async () => {
    const { body } = await bff.request('/api/employees?size=3');
    const usernames = body.rows.map((row) => row.username);

    const { status, body: result } = await bff.request('/api/employees/bulk-delete', {
      method: 'POST',
      body: { usernames },
    });

    assert.equal(status, 200);
    assert.equal(result.removed, 3);

    for (const username of usernames) {
      assert.equal((await bff.request(`/api/employees/${username}`)).status, 404);
    }
  });
});

describe('BFF dashboard & export', () => {
  let bff;
  before(async () => {
    bff = await boot();
    await bff.login();
  });
  after(async () => bff.close());

  test('summarises the data set on the server', async () => {
    const { status, body } = await bff.request('/api/dashboard/summary');

    assert.equal(status, 200);
    assert.equal(body.total, 128);
    assert.equal(body.active + body.probation + body.inactive, 128);
    assert.equal(body.groupsCovered, 10);
    assert.equal(body.topPaid.length, 5);
    assert.equal(
      body.salaryBands.reduce((sum, band) => sum + band.count, 0),
      128,
    );
  });

  test('exports CSV with a BOM, header and all filtered rows', async () => {
    const { status, body, headers } = await bff.request(
      '/api/employees/export?format=csv&groups=Engineering',
    );

    assert.equal(status, 200);
    assert.match(headers.get('content-type'), /text\/csv/);
    assert.match(headers.get('content-disposition'), /employees-\d{4}-\d{2}-\d{2}\.csv/);

    const text = new TextDecoder().decode(body);
    const lines = text
      .replace(/^\uFEFF/, '')
      .trim()
      .split('\r\n');
    assert.equal(
      lines[0],
      'Username,First Name,Last Name,Email,Birth Date,Basic Salary,Status,Group,Description',
    );
    // 128 employees spread over 10 groups, so Engineering has a full page worth.
    assert.ok(lines.length > 10);
    assert.ok(lines.slice(1).every((line) => line.includes(',Engineering,')));
  });

  test('exports a real xlsx archive', async () => {
    const { status, body, headers } = await bff.request('/api/employees/export?format=xlsx');

    assert.equal(status, 200);
    assert.match(
      headers.get('content-type'),
      /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/,
    );

    // ZIP magic "PK\x03\x04".
    assert.equal(body[0], 0x50);
    assert.equal(body[1], 0x4b);
    assert.equal(body[2], 0x03);
    assert.equal(body[3], 0x04);
  });

  test('rejects an unknown export format', async () => {
    const { status } = await bff.request('/api/employees/export?format=pdf');
    assert.equal(status, 400);
  });
});

describe('BFF static serving', () => {
  let bff;
  before(async () => {
    bff = await boot({ seedDist: true });
  });
  after(async () => bff.close());

  test('serves the SPA shell at /', async () => {
    const { status, type, body } = await bff.text('/');
    assert.equal(status, 200);
    assert.match(type, /text\/html/);
    assert.match(body, /SPA shell/);
  });

  test('serves real assets with the right content type', async () => {
    const script = await bff.text('/main-abc.js');
    assert.equal(script.status, 200);
    assert.match(script.type, /text\/javascript/);

    const asset = await bff.text('/assets/logo.svg');
    assert.equal(asset.status, 200);
    assert.match(asset.type, /image\/svg\+xml/);
  });

  test('falls back to the SPA shell for client routes containing a dot', async () => {
    // `anisa.prakoso` looks like it has an extension; the route must still work.
    const { status, type, body } = await bff.text('/employees/anisa.prakoso');
    assert.equal(status, 200);
    assert.match(type, /text\/html/);
    assert.match(body, /SPA shell/);
  });

  test('returns 404 for a missing asset instead of the SPA shell', async () => {
    const { status } = await bff.text('/missing-chunk.js');
    assert.equal(status, 404);
  });

  test('refuses path traversal', async () => {
    // Sent literally, because `fetch` would normalise `..` away client-side.
    assert.equal(await bff.rawStatus('/../package.json'), 404);
    assert.equal(await bff.rawStatus('/assets/../../package.json'), 404);
  });
});

describe('BFF startup', () => {
  test('reports a busy port instead of crashing on the WebSocket hub', async () => {
    const { createServer } = await import('node:http');
    const blocker = createServer();
    await new Promise((resolvePromise) => blocker.listen(0, '127.0.0.1', resolvePromise));
    const { port } = /** @type {import('node:net').AddressInfo} */ (blocker.address());

    const dir = await mkdtemp(join(tmpdir(), 'bff-busy-'));
    const bff = createBff({ dataFile: join(dir, 'employees.json'), quiet: true });

    try {
      // `ws` used to re-emit the HTTP server's EADDRINUSE as an unhandled
      // `error` event, which killed the process before this rejection returned.
      await assert.rejects(bff.listen(port), { code: 'EADDRINUSE' });
    } finally {
      await new Promise((resolvePromise) => blocker.close(resolvePromise));
      await bff.close().catch(() => {});
      await rm(dir, { recursive: true, force: true });
    }
  });
});
