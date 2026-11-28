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

export type EmployeeGroup = (typeof EMPLOYEE_GROUPS)[number];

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
}

export type SortColumn = 'username' | 'name' | 'birthDate' | 'basicSalary';
export type SortDirection = 'asc' | 'desc';

export interface EmployeeQuery {
  username: string;
  /** Selected groups; empty means "all groups". */
  groups: EmployeeGroup[];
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
