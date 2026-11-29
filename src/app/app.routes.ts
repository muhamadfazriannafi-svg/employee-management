import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Sign in · Employee Management',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layouts/app-shell/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard · Employee Management',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'components',
        title: 'Components · Employee Management',
        loadComponent: () =>
          import('./features/components/component-gallery/component-gallery.component').then(
            (m) => m.ComponentGalleryComponent,
          ),
      },
      {
        path: 'employees',
        title: 'Employees · Employee Management',
        loadComponent: () =>
          import('./features/employees/list/employee-list.component').then(
            (m) => m.EmployeeListComponent,
          ),
      },
      {
        path: 'employees/add',
        title: 'Add Employee · Employee Management',
        loadComponent: () =>
          import('./features/employees/add/add-employee.component').then(
            (m) => m.AddEmployeeComponent,
          ),
      },
      {
        path: 'employees/:username/edit',
        title: 'Edit Employee · Employee Management',
        loadComponent: () =>
          import('./features/employees/add/add-employee.component').then(
            (m) => m.AddEmployeeComponent,
          ),
      },
      {
        path: 'employees/:username',
        title: 'Employee Detail · Employee Management',
        loadComponent: () =>
          import('./features/employees/detail/employee-detail.component').then(
            (m) => m.EmployeeDetailComponent,
          ),
      },
      {
        path: 'organization',
        children: [
          {
            path: '',
            pathMatch: 'full',
            redirectTo: 'overview',
          },
          {
            path: 'overview',
            title: 'Organization Overview · Employee Management',
            loadComponent: () =>
              import('./features/organization/overview/overview.component').then(
                (m) => m.OrganizationOverviewComponent,
              ),
          },
          {
            path: 'departments',
            title: 'Departments · Employee Management',
            loadComponent: () =>
              import('./features/organization/departments/departments.component').then(
                (m) => m.DepartmentsComponent,
              ),
          },
          {
            path: 'departments/new',
            title: 'Add Department · Employee Management',
            loadComponent: () =>
              import(
                './features/organization/departments/department-form.component'
              ).then((m) => m.DepartmentFormComponent),
          },
          {
            path: 'departments/:id/edit',
            title: 'Edit Department · Employee Management',
            loadComponent: () =>
              import(
                './features/organization/departments/department-form.component'
              ).then((m) => m.DepartmentFormComponent),
          },
          {
            path: 'groups',
            title: 'Groups · Employee Management',
            loadComponent: () =>
              import('./features/organization/groups/groups.component').then(
                (m) => m.GroupsComponent,
              ),
          },
          {
            path: 'groups/new',
            title: 'Add Group · Employee Management',
            loadComponent: () =>
              import('./features/organization/groups/group-form.component').then(
                (m) => m.GroupFormComponent,
              ),
          },
          {
            path: 'groups/:id/edit',
            title: 'Edit Group · Employee Management',
            loadComponent: () =>
              import('./features/organization/groups/group-form.component').then(
                (m) => m.GroupFormComponent,
              ),
          },
          {
            path: 'positions',
            title: 'Job Positions · Employee Management',
            loadComponent: () =>
              import('./features/organization/positions/positions.component').then(
                (m) => m.PositionsComponent,
              ),
          },
          {
            path: 'positions/new',
            title: 'Add Job Position · Employee Management',
            loadComponent: () =>
              import(
                './features/organization/positions/position-form.component'
              ).then((m) => m.PositionFormComponent),
          },
          {
            path: 'positions/:id/edit',
            title: 'Edit Job Position · Employee Management',
            loadComponent: () =>
              import(
                './features/organization/positions/position-form.component'
              ).then((m) => m.PositionFormComponent),
          },
          {
            path: 'chart',
            title: 'Organization Chart · Employee Management',
            loadComponent: () =>
              import('./features/organization/chart/chart.component').then(
                (m) => m.OrganizationChartComponent,
              ),
          },
        ],
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
