import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Sortable table header cell. Presentation only: the parent owns the current
 * sort column/direction and decides what the next state is.
 */
@Component({
  selector: 'app-sort-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="inline-flex items-center gap-1 font-semibold text-[11px] uppercase tracking-wide whitespace-nowrap transition-colors"
      [class.text-ink]="active()"
      [class.text-faint]="!active()"
      [attr.aria-sort]="
        active() ? (dir() === 'asc' ? 'ascending' : 'descending') : 'none'
      "
      (click)="sort.emit(column())"
    >
      {{ label() }}
      <span class="text-[10px]" aria-hidden="true">
        {{ active() ? (dir() === 'asc' ? '↑' : '↓') : '↕' }}
      </span>
    </button>
  `,
})
export class SortHeaderComponent {
  readonly column = input.required<string>();
  readonly label = input.required<string>();
  readonly active = input(false);
  readonly dir = input<'asc' | 'desc'>('asc');

  readonly sort = output<string>();
}
