export const EMPLOYEE_GROUPS = [
  'Engineering',
  'Product',
  'Design',
  'Finance',
  'Human Resources',
  'Marketing',
  'Sales',
  'Operations',
  'Legal',
  'Customer Support',
] as const;

/**
 * Group names are data now (Organization module), so the union is kept only as
 * the default seed list. The employee form loads the live names from the BFF.
 */
export type EmployeeGroup = string;

export const EMPLOYEE_STATUSES = ['Active', 'Inactive', 'Probation'] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export interface Employee {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  /** ISO date string: yyyy-MM-dd */
  birthDate: string;
  basicSalary: number;
  status: EmployeeStatus;
  group: EmployeeGroup;
  description: string;
  /**
   * Organization links, filled by the BFF from `group`. Optional so the
   * assessment fields above stay the only required ones.
   */
  departmentId?: string | null;
  groupId?: string | null;
  jobPositionId?: string | null;
}

export type SortColumn = 'username' | 'name' | 'birthDate' | 'basicSalary';
export type SortDirection = 'asc' | 'desc';

export interface EmployeeQuery {
  username: string;
  /** Selected groups; empty means "all groups". */
  groups: string[];
  status: string;
  sort: SortColumn;
  dir: SortDirection;
  page: number;
  size: number;
}

export const DEFAULT_EMPLOYEE_QUERY: EmployeeQuery = {
  username: '',
  groups: [],
  status: '',
  sort: 'username',
  dir: 'asc',
  page: 0,
  size: 10,
};
