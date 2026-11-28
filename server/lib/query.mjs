/**
 * Filtering, sorting and paging for the employee list.
 *
 * Shared by the JSON repository and the HTTP layer so the client and the BFF
 * always agree on what "filtered" means. When the JSON store is replaced by a
 * real backend, that backend implements the same rules (usually in SQL).
 */

export const SORT_COLUMNS = ['username', 'name', 'birthDate', 'basicSalary'];
export const SORT_DIRECTIONS = ['asc', 'desc'];

export const DEFAULT_QUERY = {
  username: '',
  groups: [],
  status: '',
  sort: 'username',
  dir: 'asc',
  page: 0,
  size: 10,
};

/** Parses `?groups=Engineering,Sales&page=2` into the internal query shape. */
export function parseQuery(searchParams) {
  const groups = (searchParams.get('groups') ?? '')
    .split(',')
    .map((group) => group.trim())
    .filter(Boolean);

  const sort = SORT_COLUMNS.includes(searchParams.get('sort'))
    ? searchParams.get('sort')
    : 'username';
  const dir = SORT_DIRECTIONS.includes(searchParams.get('dir')) ? searchParams.get('dir') : 'asc';
  const page = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
  const size = Math.min(
    200,
    Math.max(1, Number.parseInt(searchParams.get('size') ?? '10', 10) || 10),
  );

  return {
    username: (searchParams.get('username') ?? '').trim(),
    groups,
    status: (searchParams.get('status') ?? '').trim(),
    sort,
    dir,
    page,
    size,
  };
}

function compare(a, b, column, dir) {
  const factor = dir === 'desc' ? -1 : 1;

  switch (column) {
    case 'name':
      return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`) * factor;
    case 'birthDate':
      return a.birthDate.localeCompare(b.birthDate) * factor;
    case 'basicSalary':
      return (a.basicSalary - b.basicSalary) * factor;
    case 'username':
    default:
      return a.username.localeCompare(b.username) * factor;
  }
}

/**
 * Filters + sorts every matching employee. No paging.
 *
 * Every field is optional so the same function can be reused by other modules
 * (e.g. the Organization module just wants "all employees").
 *
 * Requirement: at least two search parameters combined with AND.
 */
export function applyQuery(employees, query = {}) {
  const username = (query.username ?? '').trim().toLowerCase();
  const groups = new Set(query.groups ?? []);
  const status = (query.status ?? '').trim().toLowerCase();
  const sort = query.sort ?? 'username';
  const dir = query.dir ?? 'asc';

  const filtered = employees.filter((employee) => {
    const matchUsername = username === '' || employee.username.toLowerCase().includes(username);
    const matchGroup = groups.size === 0 || groups.has(employee.group);
    const matchStatus = status === '' || employee.status.toLowerCase() === status;
    return matchUsername && matchGroup && matchStatus;
  });

  return [...filtered].sort((a, b) => compare(a, b, sort, dir));
}

/** Wraps the sorted rows into the page envelope the client expects. */
export function paginate(rows, query) {
  const size = Math.max(1, query.size);
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(Math.max(0, query.page), pageCount - 1);
  const start = page * size;

  return {
    rows: rows.slice(start, start + size),
    total: rows.length,
    page,
    size,
    pageCount,
  };
}
