import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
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

  readonly employee = computed(() => this.employeeService.findByUsername(this.username()));

  readonly initials = computed(() => {
    const current = this.employee();
    return current
      ? `${current.firstName.charAt(0)}${current.lastName.charAt(0)}`.toUpperCase()
      : '';
  });

  /**
   * Requirement: the OK button must return to the list with the previous search
   * intact. List state is kept in EmployeeService, so simply navigating back is
   * enough — the list restores its filters, sort and page from the service.
   */
  goBack(): void {
    this.router.navigate(['/employees']);
  }
}
