import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent, IconName } from '../icon/icon.component';

/** Consistent "nothing here" block for tables and cards. */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="flex flex-col items-center gap-3 py-14 px-4 text-center">
      <div class="w-12 h-12 rounded-full bg-slate-100 grid place-items-center text-faint">
        <app-icon [name]="icon()" size="22" />
      </div>
      <div>
        <p class="font-semibold text-ink">{{ title() }}</p>
        <p class="text-[13px] text-muted mt-1 max-w-[420px]">{{ message() }}</p>
      </div>
      @if (actionLabel()) {
        <button type="button" class="btn btn-ghost btn-sm" (click)="action.emit()">
          {{ actionLabel() }}
        </button>
      }
    </div>
  `,
})
export class EmptyStateComponent {
  readonly icon = input<IconName>('search');
  readonly title = input('Tidak ada data');
  readonly message = input('Coba ubah kata kunci atau reset filter.');
  readonly actionLabel = input<string | null>(null);

  readonly action = output<void>();
}
