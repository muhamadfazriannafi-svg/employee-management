import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EmployeeStatus } from '../../../core/models/employee';

const STYLES: Record<EmployeeStatus, { bg: string; text: string }> = {
  Active: { bg: '#ECFDF3', text: '#16A34A' },
  Inactive: { bg: '#F1F5F9', text: '#64748B' },
  Probation: { bg: '#FEF3C7', text: '#B45309' },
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
