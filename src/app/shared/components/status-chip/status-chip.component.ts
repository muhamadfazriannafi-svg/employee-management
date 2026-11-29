import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EmployeeStatus } from '../../../core/models/employee';

const STYLES: Record<EmployeeStatus, { bg: string; text: string }> = {
  Active: { bg: 'var(--tone-active-bg)', text: 'var(--tone-active-text)' },
  Inactive: { bg: 'var(--tone-neutral-bg)', text: 'var(--tone-neutral-text)' },
  Probation: { bg: 'var(--tone-probation-bg)', text: 'var(--tone-probation-text)' },
};

@Component({
  selector: 'app-status-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="chip" [style.background]="style().bg" [style.color]="style().text">
      <span class="chip-dot"></span>{{ status() }}
    </span>
  `,
})
export class StatusChipComponent {
  readonly status = input.required<EmployeeStatus>();

  readonly style = computed(() => STYLES[this.status()] ?? STYLES.Inactive);
}
