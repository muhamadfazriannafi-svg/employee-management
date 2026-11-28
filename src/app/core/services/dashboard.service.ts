import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Employee } from '../models/employee';

export interface GroupCount {
  group: string;
  count: number;
}

export interface StatusCount {
  status: string;
  count: number;
}

export interface SalaryBandCount {
  label: string;
  count: number;
}

/** Payload of `GET /api/dashboard/summary`. */
export interface DashboardSummary {
  total: number;
  active: number;
  probation: number;
  inactive: number;
  payroll: number;
  averageSalary: number;
  groupsCovered: number;
  groups: GroupCount[];
  statuses: StatusCount[];
  salaryBands: SalaryBandCount[];
  topPaid: Employee[];
}

/**
 * Dashboard aggregates come from the BFF, not from the full employee list.
 * The browser only renders numbers it was given.
 */
@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  private readonly data = signal<DashboardSummary | null>(null);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);

  readonly summary = this.data.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();

  async load(): Promise<void> {
    this.loadingState.set(true);
    try {
      const summary = await firstValueFrom(
        this.http.get<DashboardSummary>('/api/dashboard/summary'),
      );
      this.data.set(summary);
      this.errorState.set(null);
    } catch {
      this.errorState.set('Gagal memuat ringkasan dashboard.');
    } finally {
      this.loadingState.set(false);
    }
  }
}
