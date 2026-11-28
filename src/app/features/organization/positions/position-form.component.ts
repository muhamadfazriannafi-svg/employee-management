import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { JobPosition } from '../../../core/models/organization';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { SelectComponent } from '../../../shared/components/select/select.component';
import { OrganizationFormPage } from '../shared/organization-form-page';

@Component({
  selector: 'app-position-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, SelectComponent],
  templateUrl: '../shared/organization-form.html',
})
export class PositionFormComponent extends OrganizationFormPage {
  readonly kind = 'position' as const;
  readonly path = '/organization/positions';
  readonly resourceLabel = 'job position';
  readonly personLabel = '';

  protected async loadRecord(id: string): Promise<void> {
    try {
      const detail = await this.organization.findPosition(id);
      this.recordId.set(id);
      this.form.patchValue({
        name: detail.position.name,
        code: detail.position.code,
        description: detail.position.description,
        status: detail.position.status,
        departmentId: detail.position.departmentId,
        level: detail.position.level,
      });
      this.form.markAsPristine();
    } catch {
      this.toast.danger('Job position tidak ditemukan', `Data "${id}" tidak tersedia.`);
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
      status: JobPosition['status'];
      departmentId: string;
      level: JobPosition['level'];
    };

    if (id) {
      const updated = await this.organization.updatePosition(id, payload);
      return updated.name;
    }

    const created = await this.organization.createPosition(payload);
    return created.name;
  }
}
