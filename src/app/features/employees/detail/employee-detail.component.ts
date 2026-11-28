import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Employee } from '../../../core/models/employee';
import { EmployeeService } from '../../../core/services/employee.service';
import { IdrPipe, LongDatePipe } from '../../../shared/pipes/format.pipes';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StatusChipComponent } from '../../../shared/components/status-chip/status-chip.component';

@Component({
  selector: 'app-employee-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, StatusChipComponent, IdrPipe, LongDatePipe],
  templateUrl: './employee-detail.component.html',
})
export class EmployeeDetailComponent {
  private readonly employeeService = inject(EmployeeService);
  private readonly router = inject(Router);

  /** Bound from the :username route parameter via withComponentInputBinding(). */
  readonly username = input.required<string>();

  private readonly employeeState = signal<Employee | null>(null);
  private readonly loadingState = signal(true);

  readonly employee = this.employeeState.asReadonly();
  readonly loading = this.loadingState.asReadonly();

  readonly initials = computed(() => {
    const current = this.employee();
    return current
      ? `${current.firstName.charAt(0)}${current.lastName.charAt(0)}`.toUpperCase()
      : '';
  });

  constructor() {
    // The record comes from the BFF so a deep link works without the list
    // having been visited first.
    effect(() => {
      const username = this.username();
      void this.load(username);
    });
  }

  private async load(username: string): Promise<void> {
    this.loadingState.set(true);
    this.employeeState.set(await this.employeeService.fetchEmployee(username));
    this.loadingState.set(false);
  }

  /**
   * Requirement: the OK button must return to the list with the previous search
   * intact. List state is kept in EmployeeService, so simply navigating back is
   * enough — the list restores its filters, sort and page from the service.
   */
  goBack(): void {
    void this.router.navigate(['/employees']);
  }
}
