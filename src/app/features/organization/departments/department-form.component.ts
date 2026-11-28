import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Department } from '../../../core/models/organization';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { SelectComponent } from '../../../shared/components/select/select.component';
import { OrganizationFormPage } from '../shared/organization-form-page';

@Component({
  selector: 'app-department-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, SelectComponent],
  templateUrl: '../shared/organization-form.html',
})
export class DepartmentFormComponent extends OrganizationFormPage {
  readonly kind = 'department' as const;
  readonly path = '/organization/departments';
  readonly resourceLabel = 'department';
  readonly personLabel = 'Department Manager';

  protected async loadRecord(id: string): Promise<void> {
    try {
      const detail = await this.organization.findDepartment(id);
      this.recordId.set(id);
      this.form.patchValue({
        name: detail.department.name,
        code: detail.department.code,
        description: detail.department.description,
        status: detail.department.status,
        person: detail.department.managerUsername ?? '',
      });
      this.form.markAsPristine();
    } catch {
      this.toast.danger('Department tidak ditemukan', `Data "${id}" tidak tersedia.`);
      void this.router.navigate([this.path]);
    } finally {
      this.loadingRecord.set(false);
    }
  }

  protected async persist(value: Record<string, unknown>): Promise<string> {
    const id = this.recordId();
    const payload = value as {
      name: string;
      code: string;
      description: string;
      status: Department['status'];
      managerUsername: string | null;
    };

    if (id) {
      const updated = await this.organization.updateDepartment(id, payload);
      return updated.name;
    }

    const created = await this.organization.createDepartment(payload);
    return created.name;
  }
}
