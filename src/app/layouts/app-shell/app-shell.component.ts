import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { EmployeeService } from '../../core/services/employee.service';
import { IconComponent, IconName } from '../../shared/components/icon/icon.component';
import { NotificationBellComponent } from '../../shared/components/notification-bell/notification-bell.component';
import { NotificationService } from '../../core/services/notification.service';
import { ThemeService } from '../../core/services/theme.service';

interface NavChild {
  label: string;
  icon: IconName;
  link: string;
}

interface NavItem {
  label: string;
  icon: IconName;
  link: string;
  exact: boolean;
  /** Placeholder pages that are not built yet. */
  soon?: boolean;
  /** Submenu, rendered as an expandable group. */
  children?: NavChild[];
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

  readonly theme = inject(ThemeService);
  readonly drawerOpen = signal(false);

  constructor() {
    // Keep the notification socket alive for the whole authenticated session.
    this.notifications.connect();

    // Landing directly on /organization/* should show the submenu expanded.
    effect(() => {
      if (this.url().startsWith('/organization')) {
        this.organizationOpen.set(true);
      }
    });
  }

  toggleOrganization(): void {
    this.organizationOpen.update((open) => !open);
  }

  readonly navItems: NavItem[] = [
    { label: 'Dashboard', icon: 'grid', link: '/dashboard', exact: true },
    { label: 'Employees', icon: 'users', link: '/employees', exact: false },
    {
      label: 'Organization',
      icon: 'sitemap',
      link: '',
      exact: false,
      children: [
        { label: 'Overview', icon: 'grid', link: '/organization/overview' },
        { label: 'Departments', icon: 'building', link: '/organization/departments' },
        { label: 'Groups', icon: 'layers', link: '/organization/groups' },
        { label: 'Job Positions', icon: 'briefcase', link: '/organization/positions' },
        { label: 'Organization Chart', icon: 'sitemap', link: '/organization/chart' },
      ],
    },
    { label: 'Components', icon: 'layers', link: '/components', exact: true },
    { label: 'Reports', icon: 'reports', link: '', exact: false, soon: true },
    { label: 'Settings', icon: 'settings', link: '', exact: false, soon: true },
  ];

  /** Organization submenu starts open when the URL is already inside it. */
  readonly organizationOpen = signal(this.router.url.startsWith('/organization'));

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
 *
 * Exported for the unit tests; it is pure, so it needs no TestBed.
 */
export function buildBreadcrumbs(url: string): Crumb[] {
  const path = url.split('?')[0].split('#')[0];
  const segments = path.split('/').filter((segment) => segment !== '');

  if (segments.length === 0) {
    return [{ label: 'Dashboard', link: null }];
  }

  if (segments[0] === 'dashboard') {
    return [{ label: 'Dashboard', link: null }];
  }

  if (segments[0] === 'organization') {
    return buildOrganizationCrumbs(segments);
  }

  if (segments[0] === 'components') {
    return [{ label: 'Components', link: null }];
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

/** `/organization/groups/grp-eng/edit` → Organization / Groups / Edit */
function buildOrganizationCrumbs(segments: string[]): Crumb[] {
  const root: Crumb = { label: 'Organization', link: '/organization/overview' };
  const [, section, id, action] = segments;

  if (!section) {
    return [{ label: 'Organization', link: null }];
  }

  const titles: Record<string, string> = {
    overview: 'Overview',
    departments: 'Departments',
    groups: 'Groups',
    positions: 'Job Positions',
    chart: 'Organization Chart',
  };

  const label = titles[section] ?? section;

  // Overview and chart have no sub-pages.
  if (!id) {
    return [{ ...root, link: section === 'overview' ? null : root.link }, { label, link: null }];
  }

  const crumbs: Crumb[] = [root, { label, link: `/organization/${section}` }];

  if (id === 'new') {
    return [...crumbs, { label: 'Add', link: null }];
  }

  if (action === 'edit') {
    return [...crumbs, { label: id, link: null }, { label: 'Edit', link: null }];
  }

  return [...crumbs, { label: id, link: null }];
}
