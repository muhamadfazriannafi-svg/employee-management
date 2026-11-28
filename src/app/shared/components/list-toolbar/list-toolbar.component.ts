import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';
import { SelectComponent } from '../select/select.component';

/**
 * Toolbar above a data table: search field, projected extra filters, page-size
 * picker and reset.
 *
 * The search box keeps its own value through a `model()` so typing stays
 * responsive while the page debounces the actual query. Extra filters (e.g. a
 * department dropdown) are projected and participate in the same flex row.
 */
@Component({
  selector: 'app-list-toolbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, SelectComponent],
  template: `
    <div class="p-4 border-b border-line flex flex-col xl:flex-row gap-3 xl:items-center">
      <div class="relative flex-1 min-w-[180px]">
        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none">
          <app-icon name="search" size="16" />
        </span>
        <input
          type="search"
          class="field pl-9"
          [placeholder]="searchPlaceholder()"
          [attr.aria-label]="searchAriaLabel()"
          [value]="searchValue()"
          (input)="onSearch($event)"
        />
      </div>

      <!-- "contents" keeps the projected filters in the parent flex row. -->
      <div class="contents">
        <ng-content />
      </div>

      <div class="flex items-center gap-2">
        <label class="flex items-center gap-2 text-[13px] text-muted whitespace-nowrap">
          Rows
          <div class="w-[76px]">
            <app-select
              ariaLabel="Jumlah data per halaman"
              [options]="pageSizeOptions()"
              [value]="size()"
              (valueChange)="sizeChange.emit(+$any($event))"
            />
          </div>
        </label>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          [disabled]="!canReset()"
          (click)="reset.emit()"
        >
          <app-icon name="reset" size="15" />
          Reset
        </button>
      </div>
    </div>
  `,
})
export class ListToolbarComponent {
  readonly searchValue = model('');
  readonly searchPlaceholder = input('Search…');
  readonly searchAriaLabel = input('Cari data');
  readonly size = input(10);
  readonly pageSizeOptions = input<readonly { value: number; label: string }[]>([
    { value: 5, label: '5' },
    { value: 10, label: '10' },
    { value: 25, label: '25' },
    { value: 50, label: '50' },
    { value: 100, label: '100' },
  ]);
  readonly canReset = input(false);

  readonly sizeChange = output<number>();
  readonly reset = output<void>();

  onSearch(event: Event): void {
    this.searchValue.set((event.target as HTMLInputElement).value);
  }
}
