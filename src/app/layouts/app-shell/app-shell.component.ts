import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { EmployeeService } from '../../core/services/employee.service';
import { IconComponent, IconName } from '../../shared/components/icon/icon.component';
import { NotificationBellComponent } from '../../shared/components/notification-bell/notification-bell.component';
import { NotificationService } from '../../core/services/notification.service';

interface NavItem {
  label: string;
  icon: IconName;
  link: string;
  exact: boolean;
  /** Placeholder pages that are not built yet. */
  soon?: boolean;
}

interface Crumb {
  label: string;
  /** `null` for the current (non-clickable) page. */
  link: string | null;
}

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, NotificationBellComponent],
  templateUrl: './app-shell.component.html',
})
export class AppShellComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly employeeService = inject(EmployeeService);
  private readonly notifications = inject(NotificationService);

  readonly drawerOpen = signal(false);

  constructor() {
    // Keep the notification socket alive for the whole authenticated session.
    this.notifications.connect();
  }

  readonly navItems: NavItem[] = [
    { label: 'Dashboard', icon: 'grid', link: '/dashboard', exact: true },
    { label: 'Employees', icon: 'users', link: '/employees', exact: false },
    { label: 'Groups', icon: 'groups', link: '', exact: false, soon: true },
    { label: 'Reports', icon: 'reports', link: '', exact: false, soon: true },
    { label: 'Settings', icon: 'settings', link: '', exact: false, soon: true },
  ];

  readonly user = this.auth.user;
  readonly employeeCount = this.employeeService.totalEmployees;

  /** Current URL, used to derive the breadcrumb. */
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  readonly breadcrumbs = computed<Crumb[]>(() => buildBreadcrumbs(this.url()));

  get initials(): string {
    const name = this.auth.displayName();
    return name
      .split(' ')
      .map((part) => part.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }

  toggleDrawer(): void {
    this.drawerOpen.update((open) => !open);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
  }

  logout(): void {
    void this.auth.logout().finally(() => this.router.navigate(['/login']));
  }
}

/**
 * Derives the breadcrumb trail from the active URL so each page shows its own
 * location instead of a hardcoded "Employees" label.
 */
function buildBreadcrumbs(url: string): Crumb[] {
  const path = url.split('?')[0].split('#')[0];
  const segments = path.split('/').filter((segment) => segment !== '');

  if (segments.length === 0) {
    return [{ label: 'Dashboard', link: null }];
  }

  if (segments[0] === 'dashboard') {
    return [{ label: 'Dashboard', link: null }];
  }

  if (segments[0] !== 'employees') {
    return [{ label: 'Dashboard', link: '/dashboard' }];
  }

  const crumbs: Crumb[] = [{ label: 'Employees', link: '/employees' }];
  const [, username, action] = segments;

  if (!username) {
    crumbs[0] = { label: 'Employees', link: null };
    return crumbs;
  }

  if (username === 'add') {
    return [...crumbs, { label: 'Add Employee', link: null }];
  }

  crumbs.push({ label: username, link: `/employees/${username}` });

  if (action === 'edit') {
    crumbs.push({ label: 'Edit', link: null });
    return crumbs;
  }

  // The record's own page: its username is the last (non-clickable) crumb.
  crumbs[crumbs.length - 1] = { label: username, link: null };
  return crumbs;
}
