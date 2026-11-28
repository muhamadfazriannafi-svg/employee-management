import { Pipe, PipeTransform } from '@angular/core';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

/**
 * "2026-11-28T09:41:00.000Z" -> "baru saja" / "5 menit lalu" / "3 hari lalu"
 *
 * Falls back to a short date for anything older than a week so old entries stay
 * readable. `now` can be injected to keep tests deterministic.
 */
@Pipe({ name: 'relativeTime' })
export class RelativeTimePipe implements PipeTransform {
  transform(value: string | Date | null | undefined, now: number = Date.now()): string {
    if (!value) {
      return '-';
    }

    const date = typeof value === 'string' ? new Date(value) : value;
    const time = date.getTime();
    if (Number.isNaN(time)) {
      return '-';
    }

    const seconds = Math.max(0, Math.round((now - time) / 1000));

    if (seconds < 45) {
      return 'baru saja';
    }
    if (seconds < 60 * 45) {
      return `${Math.max(1, Math.round(seconds / 60))} menit lalu`;
    }
    if (seconds < 60 * 60 * 24) {
      return `${Math.round(seconds / 3600)} jam lalu`;
    }
    if (seconds < 60 * 60 * 24 * 7) {
      return `${Math.round(seconds / 86400)} hari lalu`;
    }

    return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }
}
