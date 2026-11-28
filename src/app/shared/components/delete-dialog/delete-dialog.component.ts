import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../icon/icon.component';
import { SelectComponent, SelectOption } from '../select/select.component';

/**
 * Confirmation dialog for deleting an organization record.
 *
 * When the record still has children the delete is *blocked* until a target is
 * chosen: the dialog then asks where to move them, and the confirm button stays
 * disabled until a target is picked. That is the "explicitly reassign" rule from
 * the spec, expressed in the UI instead of only as an error message.
 */
@Component({
  selector: 'app-delete-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IconComponent, SelectComponent],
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
          class="relative w-full max-w-[440px] bg-white rounded-xl2 border border-line shadow-pop p-5"
          role="alertdialog"
          aria-modal="true"
          [attr.aria-label]="blocked() ? 'Pindahkan data lalu hapus' : 'Hapus data'"
        >
          <div class="flex items-start gap-3">
            <span class="w-9 h-9 rounded-full bg-[#FEF2F2] text-[#DC2626] grid place-items-center shrink-0">
              <app-icon name="trash" size="17" />
            </span>
            <div class="min-w-0">
              <h2 class="text-[15px] font-semibold text-ink">
                {{ blocked() ? 'Data masih digunakan' : title() }}
              </h2>
              <p class="mt-1 text-[13px] leading-relaxed text-muted">
                @if (blocked()) {
                  {{ message() }} Pilih {{ targetLabel() }} tujuan untuk memindahkan
                  {{ countLabel() }} terlebih dahulu. Data baru dihapus setelah semua
                  {{ countLabel() }} dipindahkan.
                } @else {
                  {{ message() }}
                }
              </p>
            </div>
          </div>

          @if (blocked()) {
            <div class="mt-4">
              <label class="label" for="reassign-target">{{ targetLabel() }} tujuan</label>
              <app-select
                id="reassign-target"
                [placeholder]="'Pilih ' + targetLabel()"
                searchPlaceholder="Cari…"
                [options]="reassignOptions()"
                [searchable]="true"
                [value]="target() || null"
                (valueChange)="targetChange.emit($any($event) ?? '')"
              />
              @if (reassignOptions().length === 0) {
                <p class="error-text">
                  Tidak ada {{ targetLabel() }} lain. Tambahkan satu terlebih dahulu.
                </p>
              }
            </div>
          }

          <div class="mt-5 flex items-center justify-end gap-2">
            <button type="button" class="btn btn-ghost btn-sm" (click)="cancelled.emit()">
              Batal
            </button>
            <button
              type="button"
              class="btn btn-danger btn-sm text-white"
              [disabled]="busy() || (blocked() && (target() === '' || reassignOptions().length === 0))"
              (click)="confirmed.emit()"
            >
              {{ busy() ? 'Memproses…' : blocked() ? 'Pindahkan & hapus' : confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class DeleteDialogComponent {
  readonly open = input(false);
  readonly title = input('Hapus data?');
  readonly message = input('');
  readonly confirmLabel = input('Ya, hapus');
  /** `true` when children exist, which turns the dialog into a reassign flow. */
  readonly blocked = input(false);
  readonly countLabel = input('data');
  readonly targetLabel = input('data');
  readonly target = input('');
  readonly reassignOptions = input<readonly SelectOption[]>([]);
  readonly busy = input(false);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  readonly targetChange = output<string>();
}
