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
  success: {
    icon: 'check',
    bg: 'var(--tone-success-bg)',
    border: 'var(--tone-success-border)',
    text: 'var(--tone-success-text)',
    title: 'var(--tone-success-title)',
  },
  warning: {
    icon: 'edit',
    bg: 'var(--tone-warning-bg)',
    border: 'var(--tone-warning-border)',
    text: 'var(--tone-warning-text)',
    title: 'var(--tone-warning-title)',
  },
  danger: {
    icon: 'trash',
    bg: 'var(--tone-danger-bg)',
    border: 'var(--tone-danger-border)',
    text: 'var(--tone-danger-text)',
    title: 'var(--tone-danger-title)',
  },
  info: {
    icon: 'info',
    bg: 'var(--tone-info-bg)',
    border: 'var(--tone-info-border)',
    text: 'var(--tone-info-text)',
    title: 'var(--tone-info-title)',
  },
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
