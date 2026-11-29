import { buildBreadcrumbs } from './app-shell.component';

const labels = (url: string) => buildBreadcrumbs(url).map((crumb) => crumb.label);
const links = (url: string) => buildBreadcrumbs(url).map((crumb) => crumb.link);

describe('buildBreadcrumbs', () => {
  it('shows a single Dashboard crumb at the root', () => {
    expect(buildBreadcrumbs('/')).toEqual([{ label: 'Dashboard', link: null }]);
    expect(buildBreadcrumbs('/dashboard')).toEqual([{ label: 'Dashboard', link: null }]);
  });

  it('shows the employee trails', () => {
    expect(labels('/employees')).toEqual(['Employees']);
    expect(links('/employees')).toEqual([null]);
    expect(labels('/employees/add')).toEqual(['Employees', 'Add Employee']);
    expect(labels('/employees/anisa.permata')).toEqual(['Employees', 'anisa.permata']);
    expect(labels('/employees/anisa.permata/edit')).toEqual([
      'Employees',
      'anisa.permata',
      'Edit',
    ]);
  });

  it('shows the organization roots', () => {
    expect(labels('/organization')).toEqual(['Organization']);
    expect(labels('/organization/overview')).toEqual(['Organization', 'Overview']);
    // Overview is a section of its own: neither crumb navigates elsewhere.
    expect(links('/organization/overview')).toEqual([null, null]);
    expect(links('/organization/chart')).toEqual(['/organization/overview', null]);
    expect(labels('/organization/departments')).toEqual(['Organization', 'Departments']);
    expect(labels('/organization/groups')).toEqual(['Organization', 'Groups']);
    expect(labels('/organization/positions')).toEqual(['Organization', 'Job Positions']);
    expect(labels('/organization/chart')).toEqual(['Organization', 'Organization Chart']);
  });

  it('shows organization sub-pages below their list', () => {
    expect(labels('/organization/groups/new')).toEqual(['Organization', 'Groups', 'Add']);
    expect(labels('/organization/positions/pos-se/edit')).toEqual([
      'Organization',
      'Job Positions',
      'pos-se',
      'Edit',
    ]);
    expect(links('/organization/departments/dept-eng/edit')).toEqual([
      '/organization/overview',
      '/organization/departments',
      null,
      null,
    ]);
  });

  it('shows the component gallery crumb', () => {
    expect(buildBreadcrumbs('/components')).toEqual([{ label: 'Components', link: null }]);
  });

  it('ignores query strings and unknown sections', () => {
    expect(labels('/organization/departments?open=dept-eng')).toEqual([
      'Organization',
      'Departments',
    ]);
    expect(labels('/employees/anisa.permata?tab=detail')).toEqual([
      'Employees',
      'anisa.permata',
    ]);
    expect(labels('/reports')).toEqual(['Dashboard']);
  });
});
