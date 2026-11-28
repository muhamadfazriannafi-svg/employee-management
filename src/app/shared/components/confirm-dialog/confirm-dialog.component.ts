import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

export type ConfirmTone = 'danger' | 'warning';

/**
 * Small promise-free confirmation dialog.
 *
 * Rendered inline (with `[open]`) instead of using `MatDialog` so the list page
 * does not need an extra module/provider just to ask "are you sure?".
 */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 grid place-items-center p-4">
        <button
          type="button"
          class="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
          aria-label="Tutup dialog"
          (click)="cancelled.emit()"
        ></button>

        <div
          class="relative w-full max-w-[400px] bg-white rounded-xl2 border border-line shadow-pop p-5"
          role="alertdialog"
          aria-modal="true"
          [attr.aria-label]="title()"
        >
          <div class="flex items-start gap-3">
            <span
              class="w-9 h-9 rounded-full grid place-items-center shrink-0"
              [class]="toneClasses()"
            >
              <app-icon [name]="tone() === 'danger' ? 'trash' : 'edit'" size="17" />
            </span>
            <div class="min-w-0">
              <h2 class="text-[15px] font-semibold text-ink">{{ title() }}</h2>
              <p class="mt-1 text-[13px] leading-relaxed text-muted">{{ message() }}</p>
            </div>
          </div>

          <div class="mt-5 flex items-center justify-end gap-2">
            <button type="button" class="btn btn-ghost btn-sm" (click)="cancelled.emit()">
              Batal
            </button>
            <button
              type="button"
              class="btn btn-sm text-white"
              [class.btn-danger]="tone() === 'danger'"
              [class.btn-warning]="tone() === 'warning'"
              (click)="confirmed.emit()"
            >
              {{ confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input('Konfirmasi');
  readonly message = input('');
  readonly confirmLabel = input('Ya, lanjutkan');
  readonly tone = input<ConfirmTone>('danger');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  readonly toneClasses = computed(() =>
    this.tone() === 'danger' ? 'bg-[#FEF2F2] text-[#DC2626]' : 'bg-[#FEF3C7] text-[#B45309]',
  );
}
