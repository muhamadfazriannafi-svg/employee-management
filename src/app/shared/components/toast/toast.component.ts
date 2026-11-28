import { ChangeDetectionStrategy, Component, Injectable, computed, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';
import { IconComponent, IconName } from '../icon/icon.component';

export type ToastTone = 'success' | 'warning' | 'danger' | 'info';

interface ToastConfig {
  icon: IconName;
  bg: string;
  border: string;
  text: string;
  title: string;
}

const TONES: Record<ToastTone, ToastConfig> = {
  success: { icon: 'check', bg: '#ECFDF3', border: '#A7F3D0', text: '#065F46', title: '#047857' },
  warning: { icon: 'edit', bg: '#FEF3C7', border: '#FDE68A', text: '#92400E', title: '#92400E' },
  danger: { icon: 'trash', bg: '#FEF2F2', border: '#FECACA', text: '#991B1B', title: '#991B1B' },
  info: { icon: 'info', bg: '#EEF3FC', border: '#C7D7F7', text: '#1B4DB1', title: '#17419A' },
};

export interface ToastData {
  tone: ToastTone;
  title: string;
  message?: string;
}

@Component({
  selector: 'app-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div
      class="flex items-start gap-3 w-[340px] max-w-[calc(100vw-32px)] rounded-xl2 p-3.5 shadow-pop border"
      [style.background]="config().bg"
      [style.border-color]="config().border"
      [style.color]="config().text"
      role="status"
    >
      <app-icon [name]="config().icon" size="18" class="mt-0.5" />

      <div class="flex-1 min-w-0">
        <p class="text-[13px] font-semibold" [style.color]="config().title">{{ data.title }}</p>
        @if (data.message) {
          <p class="text-[12px] mt-0.5 opacity-80 break-words">{{ data.message }}</p>
        }
      </div>

      <button
        type="button"
        class="opacity-60 hover:opacity-100"
        (click)="dismiss()"
        aria-label="Tutup notifikasi"
      >
        <app-icon name="close" size="16" />
      </button>
    </div>
  `,
})
export class ToastComponent {
  /** Injected via `MAT_SNACK_BAR_DATA` — snackbars don't bind component inputs. */
  readonly data = inject<ToastData>(MAT_SNACK_BAR_DATA);
  private readonly snackBar = inject(MatSnackBar);

  readonly config = computed(() => TONES[this.data.tone] ?? TONES.info);

  dismiss(): void {
    this.snackBar.dismiss();
  }
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);

  success(title: string, message?: string): void {
    this.show({ tone: 'success', title, message });
  }

  /** Used by the "edit" action — yellow notification. */
  warning(title: string, message?: string): void {
    this.show({ tone: 'warning', title, message });
  }

  /** Used by the "delete" action — red notification. */
  danger(title: string, message?: string): void {
    this.show({ tone: 'danger', title, message });
  }

  info(title: string, message?: string): void {
    this.show({ tone: 'info', title, message });
  }

  private show(data: ToastData): void {
    this.snackBar.openFromComponent(ToastComponent, {
      data,
      duration: 3500,
      horizontalPosition: 'end',
      verticalPosition: 'bottom',
      panelClass: 'snack-shell',
    });
  }
}
