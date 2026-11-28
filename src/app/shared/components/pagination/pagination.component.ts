import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/** Pages 1..n shown as `0 1 … 4 5 6 … 9`, always including first and last. */
function buildPageWindow(current: number, pageCount: number): (number | 'ellipsis')[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index);
  }

  const pages: (number | 'ellipsis')[] = [0];
  const start = Math.max(1, current - 1);
  const end = Math.min(pageCount - 2, current + 1);

  if (start > 1) {
    pages.push('ellipsis');
  }
  for (let page = start; page <= end; page++) {
    pages.push(page);
  }
  if (end < pageCount - 2) {
    pages.push('ellipsis');
  }
  pages.push(pageCount - 1);

  return pages;
}

/**
 * Page footer shared by every table in the app.
 *
 * Owns only presentation: the parent keeps the page in its query state and
 * receives the requested page through `pageChange`.
 */
@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="px-4 py-3 flex items-center justify-between gap-3 border-t border-line flex-wrap">
      <p class="text-[12.5px] text-muted">
        Showing
        <b class="text-ink">{{ rangeStart() }}–{{ rangeEnd() }}</b>
        of <b class="text-ink">{{ total() }}</b> {{ label() }}
      </p>

      <div class="flex items-center gap-1">
        <button
          type="button"
          class="w-8 h-8 rounded-lg border border-line grid place-items-center text-muted disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
          aria-label="Halaman sebelumnya"
          [disabled]="page() === 0"
          (click)="pageChange.emit(page() - 1)"
        >
          <app-icon name="chevron-left" size="16" />
        </button>

        @for (item of window(); track $index) {
          @if (item === 'ellipsis') {
            <span class="text-faint text-[13px] px-1">…</span>
          } @else {
            <button
              type="button"
              class="page-btn"
              [class.active]="item === page()"
              [attr.aria-current]="item === page() ? 'page' : null"
              (click)="pageChange.emit(item)"
            >
              {{ item + 1 }}
            </button>
          }
        }

        <button
          type="button"
          class="w-8 h-8 rounded-lg border border-line grid place-items-center text-muted disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
          aria-label="Halaman berikutnya"
          [disabled]="page() >= pageCount() - 1"
          (click)="pageChange.emit(page() + 1)"
        >
          <app-icon name="chevron-right" size="16" />
        </button>
      </div>
    </div>
  `,
})
export class PaginationComponent {
  readonly page = input.required<number>();
  readonly pageCount = input.required<number>();
  readonly total = input.required<number>();
  readonly size = input.required<number>();
  /** Plural noun shown after the total, e.g. "departments". */
  readonly label = input('rows');

  readonly pageChange = output<number>();

  readonly window = computed(() => buildPageWindow(this.page(), this.pageCount()));

  readonly rangeStart = computed(() => (this.total() === 0 ? 0 : this.page() * this.size() + 1));

  readonly rangeEnd = computed(() =>
    Math.min(this.total(), (this.page() + 1) * this.size()),
  );
}
