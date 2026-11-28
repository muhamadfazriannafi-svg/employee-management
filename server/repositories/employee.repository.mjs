/**
 * Employee repository backed by a JSON file.
 *
 * The exported factory satisfies a small, explicit interface (see the JSDoc
 * below). That interface is the seam of this BFF: to move to a real backend,
 * implement the same methods on top of SQL/HTTP and swap the factory call in
 * `server/app.mjs`. Routes and services never touch the file system directly.
 */

import { applyQuery, paginate } from '../lib/query.mjs';
import { buildSummary } from '../lib/summary.mjs';
import { createJsonStore } from '../data/json-store.mjs';

/**
 * @typedef {object} Employee
 * @property {string} username
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} email
 * @property {string} birthDate
 * @property {number} basicSalary
 * @property {string} status
 * @property {string} group
 * @property {string} description
 */

/**
 * @typedef {object} EmployeeRepository
 * @property {(query: object) => Promise<{rows: Employee[], total: number, totalEmployees: number, page: number, size: number, pageCount: number}>} list one page, filtered + sorted by the repository
 * @property {(query: object) => Promise<Employee[]>} listAll every match, unpaged (used by export)
 * @property {(username: string) => Promise<Employee | null>} find
 * @property {(employee: Employee) => Promise<Employee>} create
 * @property {(username: string, employee: Employee) => Promise<Employee | null>} update
 * @property {(username: string) => Promise<boolean>} remove
 * @property {(usernames: string[]) => Promise<number>} removeMany
 * @property {() => Promise<object>} summary dashboard aggregates
 * @property {() => Promise<void>} reset
 */

/**
 * @param {object} options
 * @param {string} options.file JSON file that acts as the database
 * @param {Employee[]} options.seed first-run data
 * @returns {EmployeeRepository}
 */
export function createJsonEmployeeRepository({ file, seed }) {
  const store = createJsonStore({ file, initial: () => seed.map((employee) => ({ ...employee })) });

  return {
    async list(query) {
      const employees = await store.read();
      return { ...paginate(applyQuery(employees, query), query), totalEmployees: employees.length };
    },

    async listAll(query) {
      return applyQuery(await store.read(), query);
    },

    async find(username) {
      const employees = await store.read();
      return employees.find((employee) => employee.username === username) ?? null;
    },

    async create(employee) {
      await store.update((employees) => [employee, ...employees]);
      return employee;
    },

    async update(username, employee) {
      let updated = null;

      await store.update((employees) =>
        employees.map((current) => {
          if (current.username !== username) {
            return current;
          }
          updated = { ...current, ...employee };
          return updated;
        }),
      );

      return updated;
    },

    async remove(username) {
      let removed = false;

      await store.update((employees) => {
        const next = employees.filter((employee) => employee.username !== username);
        removed = next.length !== employees.length;
        return next;
      });

      return removed;
    },

    async removeMany(usernames) {
      const targets = new Set(usernames);
      let removed = 0;

      await store.update((employees) => {
        const next = employees.filter((employee) => !targets.has(employee.username));
        removed = employees.length - next.length;
        return next;
      });

      return removed;
    },

    async summary() {
      return buildSummary(await store.read());
    },

    async reset() {
      await store.update(() => seed.map((employee) => ({ ...employee })));
    },
  };
}
