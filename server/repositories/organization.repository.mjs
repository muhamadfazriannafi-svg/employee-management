/**
 * Organization repository backed by a JSON file.
 *
 * Departments, groups and job positions live in one document because they are
 * edited together (moving groups between departments, reassigning employees on
 * delete). Keeping them in a single file lets a reassign + delete pair commit
 * in one write instead of leaving the data half-migrated.
 *
 * The exported factory is the seam of this module: routes only see the methods
 * below. Swapping the JSON file for SQL/HTTP means re-implementing this object
 * and changing the factory call in `server/app.mjs`.
 */

import { createJsonStore } from '../data/json-store.mjs';
import { backfillEmployeeLinks } from '../data/organization.seed.mjs';

/**
 * @typedef {object} Department
 * @property {string} id
 * @property {string} code
 * @property {string} name
 * @property {string} description
 * @property {'Active'|'Inactive'} status
 * @property {string|null} managerUsername
 * @property {string|null} createdAt
 * @property {string|null} updatedAt
 *
 * @typedef {object} Group
 * @property {string} id
 * @property {string} code
 * @property {string} name
 * @property {string} departmentId
 * @property {string} description
 * @property {'Active'|'Inactive'} status
 * @property {string|null} leaderUsername
 * @property {string|null} createdAt
 * @property {string|null} updatedAt
 *
 * @typedef {object} Position
 * @property {string} id
 * @property {string} code
 * @property {string} name
 * @property {string} level
 * @property {string} departmentId
 * @property {string} description
 * @property {'Active'|'Inactive'} status
 * @property {string|null} createdAt
 * @property {string|null} updatedAt
 */

const DEFAULT_PAGE_SIZE = 10;

/** Stable, URL-safe id from a readable label. */
export function slugify(value) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function compareText(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''));
}

/**
 * Filters + sorts + pages a list of records.
 *
 * @param {object[]} rows
 * @param {{search?: string, status?: string, departmentId?: string, sort?: string, dir?: string, page?: number, size?: number}} query
 * @param {string[]} searchFields
 */
function queryRows(rows, query, searchFields) {
  const search = (query.search ?? '').trim().toLowerCase();
  const status = (query.status ?? '').trim().toLowerCase();
  const departmentId = (query.departmentId ?? '').trim();
  const dir = query.dir === 'desc' ? -1 : 1;
  const sort = query.sort ?? searchFields[0];

  const filtered = rows.filter((row) => {
    const matchSearch =
      search === '' ||
      searchFields.some((field) => String(row[field] ?? '').toLowerCase().includes(search));
    const matchStatus = status === '' || String(row.status).toLowerCase() === status;
    const matchDepartment = departmentId === '' || row.departmentId === departmentId;
    return matchSearch && matchStatus && matchDepartment;
  });

  const sorted = [...filtered].sort((a, b) => compareText(a[sort], b[sort]) * dir);

  const size = Math.max(1, Number(query.size) || DEFAULT_PAGE_SIZE);
  const pageCount = Math.max(1, Math.ceil(sorted.length / size));
  const page = Math.min(Math.max(0, Number(query.page) || 0), pageCount - 1);

  return {
    rows: sorted.slice(page * size, page * size + size),
    total: sorted.length,
    page,
    size,
    pageCount,
  };
}

function displayName(employee) {
  return `${employee.firstName} ${employee.lastName}`;
}

/**
 * @param {object} options
 * @param {string} options.file JSON file that acts as the database
 * @param {{departments: object[], groups: object[], positions: object[]}} options.seed
 * @param {{listAll: (query: object) => Promise<object[]>}} options.employees read-only employee source
 * @param {() => Date} [options.now]
 */
export function createJsonOrganizationRepository({ file, seed, employees, now = () => new Date() }) {
  const store = createJsonStore({
    file,
    initial: () => JSON.parse(JSON.stringify(seed)),
  });

  const stamp = () => now().toISOString();

  /** Reads the org data plus the employee list in one go. */
  async function snapshot() {
    const [data, employeeRows] = await Promise.all([store.read(), employees.listAll({})]);
    return { data, employeeRows };
  }

  // --- Aggregations --------------------------------------------------------

  function countEmployees(employeeRows, predicate) {
    return employeeRows.filter(predicate).length;
  }

  function employeeBrief(employee) {
    return {
      username: employee.username,
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      group: employee.group,
      status: employee.status,
      basicSalary: employee.basicSalary,
      jobPositionId: employee.jobPositionId ?? null,
    };
  }

  return {
    // --- Departments -------------------------------------------------------

    async listDepartments(query = {}) {
      const { data, employeeRows } = await snapshot();
      const page = queryRows(data.departments, query, ['name', 'code', 'status']);
      const groupCounts = new Map();
      for (const group of data.groups) {
        groupCounts.set(group.departmentId, (groupCounts.get(group.departmentId) ?? 0) + 1);
      }

      return {
        ...page,
        rows: page.rows.map((department) => ({
          ...department,
          manager: findEmployee(employeeRows, department.managerUsername),
          groupCount: groupCounts.get(department.id) ?? 0,
          positionCount: data.positions.filter(
            (position) => position.departmentId === department.id,
          ).length,
          employeeCount: countEmployees(
            employeeRows,
            (employee) => employee.departmentId === department.id,
          ),
        })),
      };
    },

    async findDepartment(id) {
      const { data, employeeRows } = await snapshot();
      const department = data.departments.find((item) => item.id === id);
      if (!department) {
        return null;
      }

      const groups = data.groups
        .filter((group) => group.departmentId === id)
        .map((group) => ({
          ...group,
          leader: findEmployee(employeeRows, group.leaderUsername),
          employeeCount: countEmployees(employeeRows, (employee) => employee.groupId === group.id),
        }));

      const members = employeeRows
        .filter((employee) => employee.departmentId === id)
        .map((employee) => ({
          ...employeeBrief(employee),
          position: findPosition(data.positions, employee.jobPositionId),
        }));

      return {
        department: {
          ...department,
          manager: findEmployee(employeeRows, department.managerUsername),
        },
        groups,
        employees: members,
        totalEmployees: members.length,
      };
    },

    async createDepartment(input) {
      let created = null;
      await store.update((data) => {
        created = { ...input, id: input.id ?? slugify(input.name), createdAt: stamp(), updatedAt: null };
        return { ...data, departments: [...data.departments, created] };
      });
      return created;
    },

    async updateDepartment(id, input) {
      let updated = null;
      await store.update((data) => ({
        ...data,
        departments: data.departments.map((department) => {
          if (department.id !== id) {
            return department;
          }
          updated = { ...department, ...input, updatedAt: stamp() };
          return updated;
        }),
      }));
      return updated;
    },

    /**
     * Deletes a department. When it still has groups or employees the caller
     * must pass a target department; members and child groups move there first
     * and the write happens once.
     *
     * @returns {Promise<{deleted: boolean, movedGroups: number, movedEmployees: number}>}
     */
    async deleteDepartment(id, { reassignTo = null } = {}) {
      const { data, employeeRows } = await snapshot();
      const department = data.departments.find((item) => item.id === id);
      if (!department) {
        return { deleted: false, movedGroups: 0, movedEmployees: 0 };
      }

      const childGroups = data.groups.filter((group) => group.departmentId === id);
      const members = employeeRows.filter((employee) => employee.departmentId === id);
      const needsReassign = childGroups.length > 0 || members.length > 0;

      if (needsReassign && !reassignTo) {
        const error = new Error('department_in_use');
        error.details = {
          groups: childGroups.length,
          employees: members.length,
          groupIds: childGroups.map((group) => group.id),
        };
        throw error;
      }

      let movedGroups = 0;
      let movedEmployees = 0;

      await store.update((current) => {
        const groups = current.groups.map((group) => {
          if (group.departmentId !== id) {
            return group;
          }
          movedGroups += 1;
          return { ...group, departmentId: reassignTo, updatedAt: stamp() };
        });

        // Positions keep their own department; orphaned ones are moved too so
        // they do not point at a department that no longer exists.
        const positions = current.positions.map((position) =>
          position.departmentId === id
            ? { ...position, departmentId: reassignTo, updatedAt: stamp() }
            : position,
        );

        return {
          departments: current.departments.filter((item) => item.id !== id),
          groups,
          positions,
        };
      });

      if (needsReassign) {
        movedEmployees = await moveEmployees(
          (employee) => employee.departmentId === id,
          (employee, next) => {
            const group = next.groups.find((item) => item.id === employee.groupId);
            if (group && group.departmentId === reassignTo) {
              return { departmentId: reassignTo };
            }
            const fallback = next.groups.find((item) => item.departmentId === reassignTo);
            return {
              departmentId: reassignTo,
              groupId: fallback?.id ?? null,
              group: fallback?.name ?? employee.group,
              jobPositionId: null,
            };
          },
        );
      }

      return { deleted: true, movedGroups, movedEmployees };
    },

    // --- Groups ------------------------------------------------------------

    async listGroups(query = {}) {
      const { data, employeeRows } = await snapshot();
      const page = queryRows(data.groups, query, ['name', 'code', 'status']);
      const departmentById = new Map(data.departments.map((item) => [item.id, item]));

      return {
        ...page,
        rows: page.rows.map((group) => ({
          ...group,
          department: departmentById.get(group.departmentId) ?? null,
          leader: findEmployee(employeeRows, group.leaderUsername),
          employeeCount: countEmployees(employeeRows, (employee) => employee.groupId === group.id),
        })),
      };
    },

    async findGroup(id) {
      const { data, employeeRows } = await snapshot();
      const group = data.groups.find((item) => item.id === id);
      if (!group) {
        return null;
      }

      const members = employeeRows
        .filter((employee) => employee.groupId === id)
        .map((employee) => ({
          ...employeeBrief(employee),
          position: findPosition(data.positions, employee.jobPositionId),
        }));

      return {
        group: {
          ...group,
          department: data.departments.find((item) => item.id === group.departmentId) ?? null,
          leader: findEmployee(employeeRows, group.leaderUsername),
        },
        employees: members,
        totalEmployees: members.length,
      };
    },

    async createGroup(input) {
      let created = null;
      await store.update((data) => {
        created = { ...input, id: input.id ?? slugify(input.name), createdAt: stamp(), updatedAt: null };
        return { ...data, groups: [...data.groups, created] };
      });
      return created;
    },

    async updateGroup(id, input) {
      let updated = null;
      await store.update((data) => ({
        ...data,
        groups: data.groups.map((group) => {
          if (group.id !== id) {
            return group;
          }
          updated = { ...group, ...input, updatedAt: stamp() };
          return updated;
        }),
      }));
      return updated;
    },

    async deleteGroup(id, { reassignTo = null } = {}) {
      const { data } = await snapshot();
      const group = data.groups.find((item) => item.id === id);
      if (!group) {
        return { deleted: false, movedEmployees: 0 };
      }

      const members = (await employees.listAll({})).filter((employee) => employee.groupId === id);
      if (members.length > 0 && !reassignTo) {
        const error = new Error('group_in_use');
        error.details = { employees: members.length, groupId: id };
        throw error;
      }

      await store.update((current) => ({
        ...current,
        groups: current.groups.filter((item) => item.id !== id),
      }));

      let movedEmployees = 0;
      if (members.length > 0) {
        movedEmployees = await moveEmployees(
          (employee) => employee.groupId === id,
          (employee, next) => {
            const target = next.groups.find((item) => item.id === reassignTo);
            return {
              groupId: target?.id ?? null,
              group: target?.name ?? employee.group,
              departmentId: target?.departmentId ?? employee.departmentId,
            };
          },
        );
      }

      return { deleted: true, movedEmployees };
    },

    // --- Positions ---------------------------------------------------------

    async listPositions(query = {}) {
      const { data, employeeRows } = await snapshot();
      const page = queryRows(data.positions, query, ['name', 'code', 'level', 'status']);
      const departmentById = new Map(data.departments.map((item) => [item.id, item]));
      const usage = new Map();
      for (const employee of employeeRows) {
        if (employee.jobPositionId) {
          usage.set(employee.jobPositionId, (usage.get(employee.jobPositionId) ?? 0) + 1);
        }
      }

      return {
        ...page,
        rows: page.rows.map((position) => ({
          ...position,
          department: departmentById.get(position.departmentId) ?? null,
          employeeCount: usage.get(position.id) ?? 0,
        })),
      };
    },

    async findPositionDetail(id) {
      const { data, employeeRows } = await snapshot();
      const position = data.positions.find((item) => item.id === id);
      if (!position) {
        return null;
      }

      const members = employeeRows
        .filter((employee) => employee.jobPositionId === id)
        .map(employeeBrief);

      return {
        position: {
          ...position,
          department: data.departments.find((item) => item.id === position.departmentId) ?? null,
        },
        employees: members,
        totalEmployees: members.length,
      };
    },

    async createPosition(input) {
      let created = null;
      await store.update((data) => {
        created = { ...input, id: input.id ?? slugify(input.name), createdAt: stamp(), updatedAt: null };
        return { ...data, positions: [...data.positions, created] };
      });
      return created;
    },

    async updatePosition(id, input) {
      let updated = null;
      await store.update((data) => ({
        ...data,
        positions: data.positions.map((position) => {
          if (position.id !== id) {
            return position;
          }
          updated = { ...position, ...input, updatedAt: stamp() };
          return updated;
        }),
      }));
      return updated;
    },

    /**
     * Deletes a job position. Positions are reusable by many employees, so a
     * position in use is blocked unless the caller names a replacement; those
     * employees are moved in the same call.
     *
     * @returns {Promise<{deleted: boolean, movedEmployees: number}>}
     */
    async deletePosition(id, { reassignTo = null } = {}) {
      const { data, employeeRows } = await snapshot();
      const position = data.positions.find((item) => item.id === id);
      if (!position) {
        return { deleted: false, movedEmployees: 0 };
      }

      const assigned = employeeRows.filter((employee) => employee.jobPositionId === id);
      if (assigned.length > 0 && !reassignTo) {
        const error = new Error('position_in_use');
        error.details = { employees: assigned.length, positionId: id };
        throw error;
      }

      await store.update((current) => ({
        ...current,
        positions: current.positions.filter((item) => item.id !== id),
      }));

      let movedEmployees = 0;
      if (assigned.length > 0) {
        movedEmployees = await moveEmployees(
          (employee) => employee.jobPositionId === id,
          () => ({ jobPositionId: reassignTo }),
        );
      }

      return { deleted: true, movedEmployees };
    },

    // --- Lookups for forms -------------------------------------------------

    /** Flat lists used by the forms, without aggregations. */
    async options() {
      const { data, employeeRows } = await snapshot();
      return {
        departments: data.departments.map(({ id, code, name, status }) => ({
          id,
          code,
          name,
          status,
        })),
        groups: data.groups.map(({ id, code, name, departmentId, status }) => ({
          id,
          code,
          name,
          departmentId,
          status,
        })),
        positions: data.positions.map(({ id, code, name, level, departmentId, status }) => ({
          id,
          code,
          name,
          level,
          departmentId,
          status,
        })),
        // Manager / leader pickers. A name plus username is enough to choose.
        employees: employeeRows
          .map((employee) => ({
            id: employee.username,
            name: displayName(employee),
            group: employee.group,
            status: employee.status,
          }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      };
    },

    /**
     * Re-assigns every group name coming from the Organization module where the
     * group exists, so employee writes cannot point at a deleted record.
     *
     * @param {{group: string, jobPositionId?: string|null}} employee
     */
    async resolveEmployeeLinks(employee) {
      const data = await store.read();
      const group = data.groups.find((item) => item.name === employee.group) ?? null;
      const position = employee.jobPositionId
        ? data.positions.find((item) => item.id === employee.jobPositionId) ?? null
        : null;

      return {
        groupId: group?.id ?? null,
        departmentId: group?.departmentId ?? null,
        jobPositionId: position?.id ?? null,
      };
    },

    // --- Overview ----------------------------------------------------------

    async summary() {
      const { data, employeeRows } = await snapshot();
      const groupCounts = new Map();
      for (const group of data.groups) {
        groupCounts.set(group.departmentId, (groupCounts.get(group.departmentId) ?? 0) + 1);
      }
      const positionCounts = new Map();
      for (const position of data.positions) {
        positionCounts.set(position.departmentId, (positionCounts.get(position.departmentId) ?? 0) + 1);
      }

      return {
        totalDepartments: data.departments.length,
        totalGroups: data.groups.length,
        totalPositions: data.positions.length,
        totalEmployees: employeeRows.length,
        activeDepartments: data.departments.filter((item) => item.status === 'Active').length,
        activeGroups: data.groups.filter((item) => item.status === 'Active').length,
        activePositions: data.positions.filter((item) => item.status === 'Active').length,
        departments: data.departments
          .map((department) => ({
            id: department.id,
            name: department.name,
            code: department.code,
            status: department.status,
            manager: findEmployee(employeeRows, department.managerUsername),
            groupCount: groupCounts.get(department.id) ?? 0,
            positionCount: positionCounts.get(department.id) ?? 0,
            employeeCount: countEmployees(
              employeeRows,
              (employee) => employee.departmentId === department.id,
            ),
          }))
          .sort((a, b) => b.employeeCount - a.employeeCount),
        unassignedEmployees: countEmployees(employeeRows, (employee) => !employee.departmentId),
      };
    },

    /** Recently created or updated organization records, newest first. */
    async recentChanges(limit = 6) {
      const data = await store.read();
      const entries = [
        ...data.departments.map((item) => ({ kind: 'department', item })),
        ...data.groups.map((item) => ({ kind: 'group', item })),
        ...data.positions.map((item) => ({ kind: 'position', item })),
      ]
        .map(({ kind, item }) => ({
          kind,
          id: item.id,
          name: item.name,
          code: item.code,
          status: item.status,
          at: item.updatedAt ?? item.createdAt ?? null,
          created: item.updatedAt === null || item.updatedAt === undefined,
        }))
        .filter((entry) => entry.at !== null)
        .sort((a, b) => String(b.at).localeCompare(String(a.at)));

      return {
        rows: entries.slice(0, limit),
        /** Seed data has no timestamps yet; the UI shows an empty state then. */
        total: entries.length,
      };
    },

    // --- Chart -------------------------------------------------------------

    /**
     * Builds the Company → Department → Group → Employee tree in one pass.
     *
     * Empty departments/groups are kept so the chart can show them as empty
     * nodes instead of silently dropping them.
     */
    async chart() {
      const { data, employeeRows } = await snapshot();
      const positionById = new Map(data.positions.map((item) => [item.id, item]));
      const employeesByGroup = new Map();

      for (const employee of employeeRows) {
        if (!employee.groupId) {
          continue;
        }
        const list = employeesByGroup.get(employee.groupId) ?? [];
        list.push(employee);
        employeesByGroup.set(employee.groupId, list);
      }

      const byName = (a, b) => displayName(a).localeCompare(displayName(b));

      return {
        company: 'Employee Management',
        totalEmployees: employeeRows.length,
        departments: data.departments.map((department) => {
          const groups = data.groups
            .filter((group) => group.departmentId === department.id)
            .map((group) => {
              const members = (employeesByGroup.get(group.id) ?? []).sort(byName);
              return {
                id: group.id,
                name: group.name,
                code: group.code,
                status: group.status,
                leader: findEmployee(employeeRows, group.leaderUsername),
                totalEmployees: members.length,
                employees: members.map((employee) => ({
                  username: employee.username,
                  firstName: employee.firstName,
                  lastName: employee.lastName,
                  status: employee.status,
                  position: positionById.get(employee.jobPositionId)?.name ?? null,
                })),
              };
            });

          return {
            id: department.id,
            name: department.name,
            code: department.code,
            status: department.status,
            manager: findEmployee(employeeRows, department.managerUsername),
            totalEmployees: groups.reduce((sum, group) => sum + group.totalEmployees, 0),
            groups,
          };
        }),
      };
    },

    async reset() {
      await store.update(() => JSON.parse(JSON.stringify(seed)));
    },
  };

  // --- Helpers that need the store ----------------------------------------

  /**
   * Applies an employee update through the employee repository.
   *
   * @param {(employee: object) => boolean} predicate which employees move
   * @param {(employee: object, org: object) => object} patch
   * @returns {Promise<number>} number of employees moved
   */
  async function moveEmployees(predicate, patch) {
    const [data, employeeRows] = await Promise.all([store.read(), employees.listAll({})]);
    const targets = employeeRows.filter(predicate);

    for (const employee of targets) {
      await employees.update(employee.username, { ...employee, ...patch(employee, data) });
    }

    return targets.length;
  }
}

function findEmployee(employees, username) {
  if (!username) {
    return null;
  }
  const found = employees.find((employee) => employee.username === username);
  return found
    ? { username: found.username, firstName: found.firstName, lastName: found.lastName }
    : null;
}

function findPosition(positions, id) {
  if (!id) {
    return null;
  }
  const found = positions.find((position) => position.id === id);
  return found ? { id: found.id, name: found.name, level: found.level } : null;
}
