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
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
