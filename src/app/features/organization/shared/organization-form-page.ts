import { computed, Directive, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, FormControl, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  OrganizationKind,
  OrganizationOptions,
  ORGANIZATION_STATUSES,
  POSITION_LEVELS,
} from '../../../core/models/organization';
import { OrganizationService } from '../../../core/services/organization.service';
import { apiErrorMessage, apiFieldErrors } from '../../../core/api/api-error';
import { ToastService } from '../../../shared/components/toast/toast.component';
import { NotificationService } from '../../../core/services/notification.service';
import { SelectOption } from '../../../shared/components/select/select.component';

/** The union of fields a create form can hold, shared by the three entities. */
interface OrganizationForm {
  name: FormControl<string>;
  code: FormControl<string>;
  description: FormControl<string>;
  status: FormControl<string>;
  departmentId: FormControl<string>;
  level: FormControl<string>;
  person: FormControl<string>;
}

/**
 * Create / edit form for departments, groups and job positions.
 *
 * One form component for the three entities: the shared fields (name, code,
 * description, status) are always present, while `departmentId`, `level` and
 * `person` (manager or leader) are shown per kind. The BFF validates the same
 * rules again, so field errors returned by a 422 are mapped back onto the
 * controls.
 *
 * Decorated as an abstract directive with no template so Angular accepts the
 * `inject()` calls; the three form pages provide the actual templates.
 */
@Directive()
export abstract class OrganizationFormPage implements OnInit {
  protected readonly fb = inject(FormBuilder);
  protected readonly organization = inject(OrganizationService);
  protected readonly router = inject(Router);
  protected readonly route = inject(ActivatedRoute);
  protected readonly toast = inject(ToastService);
  protected readonly notifications = inject(NotificationService);

  abstract readonly kind: OrganizationKind;
  abstract readonly path: string;
  abstract readonly resourceLabel: string;
  /** Label of the manager/leader field, e.g. "Department Manager". */
  abstract readonly personLabel: string;

  readonly statuses = ORGANIZATION_STATUSES;
  readonly levels = POSITION_LEVELS;

  readonly form = this.fb.nonNullable.group<OrganizationForm>({
    name: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(2)]),
    code: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9._-]{1,15}$/),
    ]),
    description: this.fb.nonNullable.control(''),
    status: this.fb.nonNullable.control('Active', [Validators.required]),
    departmentId: this.fb.nonNullable.control(''),
    level: this.fb.nonNullable.control('Mid', [Validators.required]),
    person: this.fb.nonNullable.control(''),
  });

  /** Record id from the route; `null` means create mode. */
  readonly recordId = signal<string | null>(null);
  readonly editing = computed(() => this.recordId() !== null);

  readonly loadingRecord = signal(false);
  readonly submitting = signal(false);

  /** Field errors returned by the BFF, keyed by control name. */
  readonly serverErrors = signal<Record<string, string>>({});

  readonly options = this.organization.options;

  readonly statusOptions: SelectOption[] = ORGANIZATION_STATUSES.map((status) => ({
    value: status,
    label: status,
  }));

  readonly levelOptions: SelectOption[] = POSITION_LEVELS.map((level) => ({
    value: level,
    label: level,
  }));

  readonly departmentOptions = computed<readonly SelectOption[]>(() =>
    this.organization.departmentSelectOptions(),
  );

  readonly personOptions = computed<readonly SelectOption[]>(() =>
    this.organization.employeeSelectOptions(),
  );

  /** Label of the name field; job positions say "Position Name". */
  readonly nameFieldLabel = computed(() =>
    this.resourceLabel === 'job position' ? 'Position Name' : 'Name',
  );

  readonly showsPerson = computed(() => this.kind !== 'position');
  readonly showsLevel = computed(() => this.kind === 'position');
  readonly showsDepartment = computed(() => this.kind !== 'department');

  /** Name of the BFF field that reports errors for the manager/leader picker. */
  readonly personErrorKey = computed(() =>
    this.kind === 'department' ? 'managerUsername' : 'leaderUsername',
  );

  ngOnInit(): void {
    // A group or position must belong to a department. This runs here (not in
    // the constructor) because `kind` is set by the subclass after `super()`.
    if (this.showsDepartment()) {
      this.form.controls.departmentId.addValidators(Validators.required);
      this.form.controls.departmentId.updateValueAndValidity();
    }

    void this.organization.loadOptions().then((options) => this.afterOptions(options));

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadingRecord.set(true);
      void this.loadRecord(id);
    }
  }

  /** Hook for kind-specific option shaping. */
  protected afterOptions(options: OrganizationOptions): void {}

  /** Loads the record into the form. */
  protected abstract loadRecord(id: string): Promise<void>;

  /** Saves the payload, creating or updating depending on the route. */
  protected abstract persist(value: Record<string, unknown>): Promise<string>;

  get name() {
    return this.form.controls.name;
  }
  get code() {
    return this.form.controls.code;
  }
  get description() {
    return this.form.controls.description;
  }
  get status() {
    return this.form.controls.status;
  }
  get departmentId() {
    return this.form.controls.departmentId;
  }
  get level() {
    return this.form.controls.level;
  }
  get person() {
    return this.form.controls.person;
  }

  errorFor(control: string): string | null {
    return this.serverErrors()[control] ?? null;
  }

  async submit(): Promise<void> {
    if (this.submitting()) {
      return;
    }

    this.serverErrors.set({});

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.danger('Form belum lengkap', 'Lengkapi field yang wajib diisi terlebih dahulu.');
      return;
    }

    const raw = this.form.getRawValue();
    const payload: Record<string, unknown> = {
      name: raw.name.trim(),
      code: raw.code.trim().toUpperCase(),
      description: raw.description.trim(),
      status: raw.status,
    };

    if (this.showsDepartment()) {
      payload['departmentId'] = raw.departmentId;
    }
    if (this.showsLevel()) {
      payload['level'] = raw.level;
    }
    if (this.showsPerson()) {
      payload[this.kind === 'department' ? 'managerUsername' : 'leaderUsername'] =
        raw.person || null;
    }

    this.submitting.set(true);
    try {
      const name = await this.persist(payload);
      const editing = this.editing();

      this.toast.success(
        `${this.capitalize(this.resourceLabel)} ${editing ? 'diperbarui' : 'ditambahkan'}`,
        `"${raw.name.trim()}" berhasil disimpan.`,
      );
      this.notifications.notify({
        tone: editing ? 'warning' : 'success',
        title: `${this.capitalize(this.resourceLabel)} ${editing ? 'diperbarui' : 'ditambahkan'}`,
        message: name,
        link: this.path,
      });
      void this.router.navigate([this.path]);
    } catch (error) {
      const fields = apiFieldErrors(error);
      this.serverErrors.set(fields);

      if (Object.keys(fields).length > 0) {
        for (const [field, message] of Object.entries(fields)) {
          const control = this.form.get(field);
          control?.setErrors({ server: message });
          control?.markAsTouched();
        }
        this.toast.danger('Periksa kembali form', Object.values(fields)[0]);
      } else {
        this.toast.danger('Gagal menyimpan', apiErrorMessage(error));
      }
    } finally {
      this.submitting.set(false);
    }
  }

  cancel(): void {
    void this.router.navigate([this.path]);
  }

  private capitalize(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
}
