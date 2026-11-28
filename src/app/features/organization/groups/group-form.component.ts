import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Group } from '../../../core/models/organization';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { SelectComponent } from '../../../shared/components/select/select.component';
import { OrganizationFormPage } from '../shared/organization-form-page';

@Component({
  selector: 'app-group-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, SelectComponent],
  templateUrl: '../shared/organization-form.html',
})
export class GroupFormComponent extends OrganizationFormPage {
  readonly kind = 'group' as const;
  readonly path = '/organization/groups';
  readonly resourceLabel = 'group';
  readonly personLabel = 'Group Leader';

  protected async loadRecord(id: string): Promise<void> {
    try {
      const detail = await this.organization.findGroup(id);
      this.recordId.set(id);
      this.form.patchValue({
        name: detail.group.name,
        code: detail.group.code,
        description: detail.group.description,
        status: detail.group.status,
        departmentId: detail.group.departmentId,
        person: detail.group.leaderUsername ?? '',
      });
      this.form.markAsPristine();
    } catch {
      this.toast.danger('Group tidak ditemukan', `Data "${id}" tidak tersedia.`);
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
      status: Group['status'];
      departmentId: string;
      leaderUsername: string | null;
    };

    if (id) {
      const updated = await this.organization.updateGroup(id, payload);
      return updated.name;
    }

    const created = await this.organization.createGroup(payload);
    return created.name;
  }
}
