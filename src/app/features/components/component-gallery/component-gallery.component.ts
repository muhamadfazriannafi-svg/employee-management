import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EMPLOYEE_GROUPS, EMPLOYEE_STATUSES } from '../../../core/models/employee';
import { ThemeService } from '../../../core/services/theme.service';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { ConfirmDialogComponent, ConfirmTone } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { DatePickerComponent } from '../../../shared/components/date-picker/date-picker.component';
import { DeleteDialogComponent } from '../../../shared/components/delete-dialog/delete-dialog.component';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent, IconName } from '../../../shared/components/icon/icon.component';
import { ListToolbarComponent } from '../../../shared/components/list-toolbar/list-toolbar.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SelectComponent, SelectOption } from '../../../shared/components/select/select.component';
import { SortHeaderComponent } from '../../../shared/components/sort-header/sort-header.component';
import { StatusChipComponent } from '../../../shared/components/status-chip/status-chip.component';
import { ToastService } from '../../../shared/components/toast/toast.component';

interface GallerySection {
  id: string;
  label: string;
  icon: IconName;
}

const ICONS: readonly IconName[] = [
  'users',
  'user',
  'grid',
  'groups',
  'reports',
  'settings',
  'logout',
  'menu',
  'bell',
  'search',
  'plus',
  'edit',
  'trash',
  'calendar',
  'eye',
  'check',
  'chevron-left',
  'chevron-right',
  'arrow-right',
  'close',
  'reset',
  'lock',
  'mail',
  'currency',
  'info',
  'alert',
  'download',
  'sheet',
  'file',
  'building',
  'briefcase',
  'sitemap',
  'chevron-down',
  'layers',
  'sun',
  'moon',
];

/** ISO `yyyy-MM-dd` for today, used as the datepicker's default upper bound. */
function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}

/**
 * Living catalogue of the design system used by the backoffice.
 *
 * Every demo is backed by a signal and every button does something (it either
 * changes local state or fires a toast), so this page doubles as a smoke test
 * for the shared components without touching real employee data.
 */
@Component({
  selector: 'app-component-gallery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    AvatarComponent,
    ConfirmDialogComponent,
    DatePickerComponent,
    DeleteDialogComponent,
    DrawerComponent,
    EmptyStateComponent,
    IconComponent,
    ListToolbarComponent,
    PaginationComponent,
    SelectComponent,
    SortHeaderComponent,
    StatusChipComponent,
  ],
  templateUrl: './component-gallery.component.html',
})
export class ComponentGalleryComponent {
  private readonly toast = inject(ToastService);
  private readonly document = inject(DOCUMENT);

  readonly theme = inject(ThemeService);

  readonly sections: readonly GallerySection[] = [
    { id: 'theme', label: 'Theme', icon: 'moon' },
    { id: 'cards', label: 'Cards', icon: 'grid' },
    { id: 'buttons', label: 'Buttons', icon: 'check' },
    { id: 'inputs', label: 'Inputs', icon: 'edit' },
    { id: 'numbers', label: 'Number Input', icon: 'currency' },
    { id: 'selects', label: 'Select', icon: 'chevron-down' },
    { id: 'datepicker', label: 'Date Picker', icon: 'calendar' },
    { id: 'feedback', label: 'Toast & Dialog', icon: 'bell' },
    { id: 'drawer', label: 'Drawer', icon: 'layers' },
    { id: 'tables', label: 'Table Pieces', icon: 'sitemap' },
    { id: 'identity', label: 'Avatar & Chips', icon: 'user' },
    { id: 'icons', label: 'Icons', icon: 'info' },
  ];

  readonly activeSection = signal('theme');
  readonly icons = ICONS;
  readonly statuses = EMPLOYEE_STATUSES;
  readonly groupOptions: readonly SelectOption[] = EMPLOYEE_GROUPS.map((group) => ({
    value: group,
    label: group,
  }));
  readonly statusOptions: readonly SelectOption[] = EMPLOYEE_STATUSES.map((status) => ({
    value: status,
    label: status,
  }));
  readonly departmentOptions: readonly SelectOption[] = [
    { value: 'dept-eng', label: 'Engineering' },
    { value: 'dept-fin', label: 'Finance' },
    { value: 'dept-hr', label: 'Human Resources' },
  ];
  readonly reassignOptions: readonly SelectOption[] = [
    { value: 'dept-eng', label: 'Engineering' },
    { value: 'dept-fin', label: 'Finance' },
  ];
  readonly maxDate = todayIso();

  // Inputs
  readonly name = signal('');
  readonly email = signal('');
  readonly description = signal('');
  readonly salary = signal('Rp 0');
  readonly quantity = signal(1);

  // Selects
  readonly chosenGroup = signal<string | number | null>(null);
  readonly chosenStatus = signal<string | number | null>('Active');
  readonly chosenDepartments = signal<(string | number)[]>([]);

  // Datepicker (ControlValueAccessor via ngModel)
  readonly birthday = signal<string | null>(null);

  // Feedback
  readonly confirmOpen = signal(false);
  readonly confirmTone = signal<ConfirmTone>('danger');
  readonly deleteOpen = signal(false);
  readonly deleteBlocked = signal(false);
  readonly reassignTarget = signal('');

  // Drawer
  readonly drawerOpen = signal(false);

  // Table pieces
  readonly toolbarSearch = signal('');
  readonly toolbarSize = signal(10);
  readonly sortColumn = signal('name');
  readonly sortDir = signal<'asc' | 'desc'>('asc');
  readonly page = signal(2);
  readonly pageSize = signal(10);

  goTo(section: string): void {
    this.activeSection.set(section);
    this.document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  onSalaryInput(event: Event): void {
    const digits = (event.target as HTMLInputElement).value.replace(/\D/g, '');
    const formatted = digits ? `Rp ${new Intl.NumberFormat('id-ID').format(Number(digits))}` : '';
    this.salary.set(formatted);
    (event.target as HTMLInputElement).value = formatted;
  }

  onQuantityInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = Number(input.value.replace(/\D/g, ''));
    const next = Number.isFinite(value) ? Math.min(999, Math.max(1, value)) : 1;
    this.quantity.set(next);
    input.value = String(next);
  }

  stepQuantity(delta: number): void {
    this.quantity.update((value) => Math.min(999, Math.max(1, value + delta)));
  }

  showToast(tone: 'success' | 'warning' | 'danger' | 'info'): void {
    const copies = {
      success: ['Berhasil', 'Contoh notifikasi hijau untuk aksi yang berhasil.'],
      warning: ['Diperbarui', 'Contoh notifikasi kuning untuk aksi edit.'],
      danger: ['Dihapus', 'Contoh notifikasi merah untuk aksi hapus.'],
      info: ['Informasi', 'Contoh notifikasi biru untuk pesan netral.'],
    } as const;
    this.toast[tone](copies[tone][0], copies[tone][1]);
  }

  openConfirm(tone: ConfirmTone): void {
    this.confirmTone.set(tone);
    this.confirmOpen.set(true);
  }

  confirm(): void {
    this.confirmOpen.set(false);
    this.toast.success(
      'Contoh dikonfirmasi',
      `Dialog ${this.confirmTone() === 'danger' ? 'merah' : 'kuning'} telah dikonfirmasi.`,
    );
  }

  openDelete(blocked: boolean): void {
    this.deleteBlocked.set(blocked);
    this.reassignTarget.set('');
    this.deleteOpen.set(true);
  }

  confirmDelete(): void {
    if (this.deleteBlocked() && !this.reassignTarget()) {
      return;
    }
    const target = this.reassignOptions.find((option) => option.value === this.reassignTarget());
    this.deleteOpen.set(false);
    this.toast.danger(
      'Contoh dihapus',
      target ? `Data dipindahkan ke ${target.label} lalu dihapus.` : 'Data dihapus.',
    );
  }

  toggleSort(column: string): void {
    if (this.sortColumn() === column) {
      this.sortDir.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
      return;
    }
    this.sortColumn.set(column);
    this.sortDir.set('asc');
  }

  resetToolbar(): void {
    this.toolbarSearch.set('');
    this.toolbarSize.set(10);
    this.toast.info('Filter dibersihkan', 'Nilai pencarian dan ukuran halaman dikembalikan.');
  }

  emptyAction(): void {
    this.toolbarSearch.set('');
    this.toast.success('Contoh aksi', 'Tombol pada empty state berfungsi.');
  }

  saveDrawer(): void {
    this.drawerOpen.set(false);
    this.toast.success('Drawer disimpan', 'Tombol footer drawer berfungsi.');
  }
}
