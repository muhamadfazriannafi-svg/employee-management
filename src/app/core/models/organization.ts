/**
 * Organization module models.
 *
 * The three entities mirror the BFF payloads one-to-one. Aggregated lists
 * (`DepartmentRow`, `GroupRow`, `PositionRow`) are what the tables render: they
 * carry the resolved manager/leader and the derived counts, so the UI never has
 * to join data itself.
 */

export type OrganizationStatus = 'Active' | 'Inactive';
export const ORGANIZATION_STATUSES: readonly OrganizationStatus[] = ['Active', 'Inactive'];

export type PositionLevel = 'Junior' | 'Mid' | 'Senior' | 'Lead';
export const POSITION_LEVELS: readonly PositionLevel[] = ['Junior', 'Mid', 'Senior', 'Lead'];

/** Minimal employee reference used by manager/leader columns. */
export interface EmployeeRef {
  username: string;
  firstName: string;
  lastName: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  description: string;
  status: OrganizationStatus;
  managerUsername: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Group {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  description: string;
  status: OrganizationStatus;
  leaderUsername: string | null;
}

export interface JobPosition {
  id: string;
  code: string;
  name: string;
  level: PositionLevel;
  departmentId: string;
  description: string;
  status: OrganizationStatus;
}

// --- Table rows ------------------------------------------------------------

export interface DepartmentRow extends Department {
  manager: EmployeeRef | null;
  groupCount: number;
  positionCount: number;
  employeeCount: number;
}

export interface GroupRow extends Group {
  department: { id: string; name: string; code: string } | null;
  leader: EmployeeRef | null;
  employeeCount: number;
}

export interface PositionRow extends JobPosition {
  department: { id: string; name: string; code: string } | null;
  employeeCount: number;
}

// --- Detail payloads ------------------------------------------------------

export interface PositionRef {
  id: string;
  name: string;
  level: string;
}

export interface EmployeeSummary {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  group: string;
  status: string;
  basicSalary: number;
  jobPositionId: string | null;
  position?: PositionRef | null;
}

export interface DepartmentDetail {
  department: Department & { manager: EmployeeRef | null };
  groups: (Group & { leader: EmployeeRef | null; employeeCount: number })[];
  employees: EmployeeSummary[];
  totalEmployees: number;
}

export interface GroupDetail {
  group: Group & {
    department: { id: string; name: string; code: string } | null;
    leader: EmployeeRef | null;
  };
  employees: EmployeeSummary[];
  totalEmployees: number;
}

export interface PositionDetail {
  position: JobPosition & {
    department: { id: string; name: string; code: string } | null;
  };
  employees: EmployeeSummary[];
  totalEmployees: number;
}

// --- Overview -------------------------------------------------------------

export interface DepartmentDistribution {
  id: string;
  name: string;
  code: string;
  status: OrganizationStatus;
  manager: EmployeeRef | null;
  groupCount: number;
  positionCount: number;
  employeeCount: number;
}

export interface RecentChange {
  kind: 'department' | 'group' | 'position';
  id: string;
  name: string;
  code: string;
  status: OrganizationStatus;
  at: string;
  created: boolean;
}

export interface OrganizationSummary {
  totalDepartments: number;
  totalGroups: number;
  totalPositions: number;
  totalEmployees: number;
  activeDepartments: number;
  activeGroups: number;
  activePositions: number;
  departments: DepartmentDistribution[];
  unassignedEmployees: number;
  recent: RecentChange[];
}

// --- Chart ----------------------------------------------------------------

export interface ChartEmployee {
  username: string;
  firstName: string;
  lastName: string;
  status: string;
  position: string | null;
}

export interface ChartGroup {
  id: string;
  name: string;
  code: string;
  status: OrganizationStatus;
  leader: EmployeeRef | null;
  totalEmployees: number;
  employees: ChartEmployee[];
}

export interface ChartDepartment {
  id: string;
  name: string;
  code: string;
  status: OrganizationStatus;
  manager: EmployeeRef | null;
  totalEmployees: number;
  groups: ChartGroup[];
}

export interface OrganizationChart {
  company: string;
  totalEmployees: number;
  departments: ChartDepartment[];
}

// --- Form options ---------------------------------------------------------

export interface OptionRow {
  id: string;
  code: string;
  name: string;
  status: OrganizationStatus;
}

export interface OrganizationOptions {
  departments: OptionRow[];
  groups: (OptionRow & { departmentId: string })[];
  positions: (OptionRow & { level: string; departmentId: string })[];
  /** Employee picker for department manager / group leader. */
  employees: { id: string; name: string; group: string; status: OrganizationStatus }[];
}

export type OrganizationKind = 'department' | 'group' | 'position';

/** Paged envelope shared by the three list endpoints. */
export interface OrganizationPage<T> {
  rows: T[];
  total: number;
  page: number;
  size: number;
  pageCount: number;
}

export const DEPARTMENT_SORTS = ['name', 'code', 'status'] as const;
export const GROUP_SORTS = ['name', 'code', 'status'] as const;
export const POSITION_SORTS = ['name', 'code', 'level', 'status'] as const;
