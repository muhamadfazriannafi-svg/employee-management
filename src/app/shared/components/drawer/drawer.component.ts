import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/**
 * Right-side detail drawer.
 *
 * Used by the Organization module so a department/group/position can be
 * inspected without losing the table's filters and scroll position. Rendered
 * inline (no CDK overlay) to match the existing `ConfirmDialogComponent`.
 */
@Component({
  selector: 'app-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50">
        <button
          type="button"
          class="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
          aria-label="Tutup panel"
          (click)="closed.emit()"
        ></button>

        <aside
          class="absolute inset-y-0 right-0 w-full max-w-[560px] bg-white shadow-pop flex flex-col"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="title()"
        >
          <header class="h-16 shrink-0 px-5 flex items-center gap-3 border-b border-line">
            <div class="min-w-0">
              <h2 class="text-[15px] font-semibold text-ink truncate">{{ title() }}</h2>
              @if (subtitle()) {
                <p class="text-[12px] text-muted truncate">{{ subtitle() }}</p>
              }
            </div>
            <button
              type="button"
              class="ml-auto icon-btn text-muted hover:bg-slate-50"
              aria-label="Tutup panel"
              (click)="closed.emit()"
            >
              <app-icon name="close" size="17" />
            </button>
          </header>

          <div class="flex-1 min-h-0 overflow-y-auto scroll-thin p-5">
            <ng-content />
          </div>

          @if (hasFooter()) {
            <footer class="shrink-0 px-5 py-3 border-t border-line flex justify-end gap-2">
              <ng-content select="[drawer-footer]" />
            </footer>
          }
        </aside>
      </div>
    }
  `,
})
export class DrawerComponent {
  readonly open = input(false);
  readonly title = input('');
  readonly subtitle = input('');
  readonly hasFooter = input(false);

  readonly closed = output<void>();
}
