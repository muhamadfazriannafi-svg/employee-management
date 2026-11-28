import { RelativeTimePipe } from './relative-time.pipe';

const NOW = new Date('2026-11-28T10:00:00.000Z').getTime();

function ago(ms: number): string {
  return new Date(NOW - ms).toISOString();
}

describe('RelativeTimePipe', () => {
  const pipe = new RelativeTimePipe();

  it('returns a dash for empty or invalid input', () => {
    expect(pipe.transform(null, NOW)).toBe('-');
    expect(pipe.transform('', NOW)).toBe('-');
    expect(pipe.transform('not-a-date', NOW)).toBe('-');
  });

  it('describes very recent times as "baru saja"', () => {
    expect(pipe.transform(ago(5_000), NOW)).toBe('baru saja');
  });

  it('switches to minutes, hours and days', () => {
    expect(pipe.transform(ago(5 * 60_000), NOW)).toBe('5 menit lalu');
    expect(pipe.transform(ago(3 * 3_600_000), NOW)).toBe('3 jam lalu');
    expect(pipe.transform(ago(2 * 86_400_000), NOW)).toBe('2 hari lalu');
  });

  it('falls back to a short date for anything older than a week', () => {
    expect(pipe.transform('2026-10-03T10:00:00.000Z', NOW)).toBe('3 Okt 2026');
  });
});
