import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  EMPLOYEE_STATUSES,
  Employee,
  EmployeeStatus,
} from '../../../core/models/employee';
import { EmployeeService } from '../../../core/services/employee.service';
import { OrganizationService } from '../../../core/services/organization.service';
import { NotificationService } from '../../../core/services/notification.service';
import { apiErrorMessage } from '../../../core/api/api-error';
import { ToastService } from '../../../shared/components/toast/toast.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { DatePickerComponent } from '../../../shared/components/date-picker/date-picker.component';
import { SelectComponent, SelectOption } from '../../../shared/components/select/select.component';

/** yyyy-MM-dd for today, used as the datepicker max value. */
function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

@Component({
  selector: 'app-add-employee',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, DatePickerComponent, SelectComponent],
  templateUrl: './add-employee.component.html',
})
export class AddEmployeeComponent {
  private readonly fb = inject(FormBuilder);
  private readonly employeeService = inject(EmployeeService);
  private readonly organization = inject(OrganizationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly notifications = inject(NotificationService);

  /** Username of the record being edited; `null` means "create" mode. */
  readonly originalUsername = signal<string | null>(null);

  /** Editing is enabled when the route carries a `:username` param. */
  readonly editing = computed(() => this.originalUsername() !== null);

  readonly groups = this.organization.groupNames;
  readonly statuses = EMPLOYEE_STATUSES;
  readonly maxBirthDate = todayIso();

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.pattern(/^[a-z0-9._-]{3,}$/)]],
    firstName: ['', [Validators.required]],
    lastName: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    birthDate: ['', [Validators.required, this.notFutureDateValidator]],
    basicSalary: ['', [Validators.required, Validators.pattern(/^\d+$/)]],
    status: ['', [Validators.required]],
    group: ['', [Validators.required]],
    jobPositionId: [''],
    description: ['', [Validators.required]],
  });

  // --- Dropdown options for the shared <app-select> ---
  readonly groupOptions = computed<SelectOption[]>(() =>
    this.organization.groupNames().map((group) => ({ value: group, label: group })),
  );

  /** Mirrors the group control so `positionOptions` reacts to the selection. */
  private readonly selectedGroup = signal('');

  /** Positions of the selected group's department. */
  readonly positionOptions = computed<SelectOption[]>(() => {
    const groupName = this.selectedGroup();
    const group = this.organization.options().groups.find((item) => item.name === groupName);
    if (!group) {
      return [];
    }
    return this.organization
      .positionsOf(group.departmentId)
      .map((position) => ({ value: position.id, label: position.name }));
  });

  readonly statusOptions: SelectOption[] = EMPLOYEE_STATUSES.map((status) => ({
    value: status,
    label: status,
  }));

  readonly submitting = signal(false);
  /** `true` while the record to edit is being fetched from the BFF. */
  readonly loadingRecord = signal(false);

  /** Save is only enabled when every field is filled in and valid. */
  readonly canSubmit = signal(false);

  // --- Basic salary: numeric only, formatted with thousands separator while typing ---
  readonly salaryDisplay = signal('');

  constructor() {
    // Group names and job positions come from the Organization module, so the
    // employee form can only point at records that really exist.
    void this.organization.loadOptions();

    const username = this.route.snapshot.paramMap.get('username');
    if (username) {
      this.loadingRecord.set(true);
      void this.loadForEdit(username);
    }

    this.form.statusChanges.subscribe(() => this.canSubmit.set(this.form.valid));
    this.canSubmit.set(this.form.valid);

    // A position belongs to a department; switching group clears a position
    // that is no longer valid for the new department.
    this.form.controls.group.valueChanges.subscribe((groupName) => {
      this.selectedGroup.set(groupName);
      const allowed = this.positionOptions().map((option) => option.value);
      if (!allowed.includes(this.form.controls.jobPositionId.value)) {
        this.form.controls.jobPositionId.setValue('');
      }
    });
  }

  private async loadForEdit(username: string): Promise<void> {
    const employee = await this.employeeService.fetchEmployee(username);

    if (!employee) {
      this.toast.danger('Employee tidak ditemukan', `Data "${username}" tidak tersedia.`);
      void this.router.navigate(['/employees']);
      return;
    }

    this.originalUsername.set(employee.username);
    this.salaryDisplay.set(new Intl.NumberFormat('id-ID').format(employee.basicSalary));

    this.form.patchValue({
      username: employee.username,
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      birthDate: employee.birthDate,
      basicSalary: String(employee.basicSalary),
      status: employee.status,
      group: employee.group,
      jobPositionId: employee.jobPositionId ?? '',
      description: employee.description,
    });
    this.form.markAsPristine();
    this.canSubmit.set(this.form.valid);
    this.loadingRecord.set(false);
  }

  get username() {
    return this.form.controls.username;
  }
  get firstName() {
    return this.form.controls.firstName;
  }
  get lastName() {
    return this.form.controls.lastName;
  }
  get email() {
    return this.form.controls.email;
  }
  get birthDate() {
    return this.form.controls.birthDate;
  }
  get basicSalary() {
    return this.form.controls.basicSalary;
  }
  get status() {
    return this.form.controls.status;
  }
  get group() {
    return this.form.controls.group;
  }
  get jobPositionId() {
    return this.form.controls.jobPositionId;
  }
  get description() {
    return this.form.controls.description;
  }

  onSalaryInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');

    if (digits === '') {
      this.form.controls.basicSalary.setValue('');
      this.salaryDisplay.set('');
      return;
    }

    this.form.controls.basicSalary.setValue(String(Number(digits)));
    this.salaryDisplay.set(new Intl.NumberFormat('id-ID').format(Number(digits)));
  }

  async submit(): Promise<void> {
    if (this.submitting()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.danger('Form belum lengkap', 'Semua field wajib diisi dengan benar.');
      return;
    }

    const value = this.form.getRawValue();
    const employee: Employee = {
      username: value.username.trim().toLowerCase(),
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      email: value.email.trim().toLowerCase(),
      birthDate: value.birthDate,
      basicSalary: Number(value.basicSalary),
      status: value.status as EmployeeStatus,
      group: value.group,
      // Optional: the BFF resolves departmentId/groupId from the group, and
      // keeps this position only when it belongs to that department.
      jobPositionId: value.jobPositionId || null,
      description: value.description.trim(),
    };

    this.submitting.set(true);

    try {
      const editingUsername = this.originalUsername();

      if (editingUsername !== null) {
        // The BFF treats username as the identity: a rename is one PUT.
        await this.employeeService.update(editingUsername, employee);

        this.toast.warning(
          'Employee diperbarui',
          `Data "${employee.firstName} ${employee.lastName}" berhasil diubah.`,
        );
        this.notifications.notify({
          tone: 'warning',
          title: 'Employee diperbarui',
          message: `${employee.firstName} ${employee.lastName} (${employee.username})`,
          link: `/employees/${employee.username}`,
        });
        void this.router.navigate(['/employees']);
        return;
      }

      await this.employeeService.add(employee);
      this.toast.success(
        'Employee tersimpan',
        `${employee.firstName} ${employee.lastName} berhasil ditambahkan.`,
      );
      this.notifications.notify({
        tone: 'success',
        title: 'Employee ditambahkan',
        message: `${employee.firstName} ${employee.lastName} (${employee.username})`,
        link: `/employees/${employee.username}`,
      });
      // Returning to the list keeps its previous search state because list
      // state lives in the EmployeeService, not in the component.
      void this.router.navigate(['/employees']);
    } catch (error) {
      this.toast.danger('Gagal menyimpan', apiErrorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }

  cancel(): void {
    const editingUsername = this.originalUsername();
    if (editingUsername !== null) {
      this.router.navigate(['/employees', editingUsername]);
      return;
    }
    this.router.navigate(['/employees']);
  }

  private notFutureDateValidator(control: { value: string }): { notFutureDate: true } | null {
    if (!control.value) {
      return null;
    }
    return control.value > todayIso() ? { notFutureDate: true } : null;
  }
}
