import { Pipe, PipeTransform } from '@angular/core';

/** 12500000 -> "Rp 12.500.000,00" */
@Pipe({ name: 'idr' })
export class IdrPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return '-';
    }
    return `Rp ${new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)}`;
  }
}

/** "1996-04-12" -> "12 April 1996" */
@Pipe({ name: 'longDate' })
export class LongDatePipe implements PipeTransform {
  private static readonly MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];

  transform(value: string | Date | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date = typeof value === 'string' ? new Date(`${value}T00:00:00`) : value;
    if (Number.isNaN(date.getTime())) {
      return '-';
    }

    return `${date.getDate()} ${LongDatePipe.MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }
}
