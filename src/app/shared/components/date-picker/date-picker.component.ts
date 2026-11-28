import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from '../icon/icon.component';

interface CalendarCell {
  iso: string;
  day: number;
  inMonth: boolean;
  today: boolean;
  selected: boolean;
  disabled: boolean;
}

interface MonthCell {
  value: number;
  label: string;
  selected: boolean;
  disabled: boolean;
}

interface YearCell {
  value: number;
  selected: boolean;
  disabled: boolean;
}

type PickerMode = 'days' | 'months' | 'years';

/** Years shown per page in the year grid. */
const YEAR_PAGE_SIZE = 12;

/** Earliest year the picker allows (covers realistic birth dates). */
const MIN_YEAR = 1900;

const MONTHS = [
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

/** Monday-first weekday headers. */
const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function toIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIso(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}

/**
 * Styled calendar popover used for the Birth Date field.
 *
 * Replaces the native `<input type="date">` so the picker matches the design
 * system, and enforces the "no future date" rule by disabling those cells.
 */
@Component({
  selector: 'app-date-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DatePickerComponent), multi: true },
  ],
  host: {
    class: 'block',
    '(document:keydown.escape)': 'close()',
  },
  template: `
    <div class="relative">
      <button
        type="button"
        class="field pr-10 text-left"
        [class.field-invalid]="invalid()"
        [class.text-faint]="!display()"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-expanded]="open()"
        aria-haspopup="dialog"
        [disabled]="disabled()"
        (click)="toggle()"
        (blur)="touch()"
      >
        {{ display() || placeholder() }}
      </button>

      <span class="absolute right-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none">
        <app-icon name="calendar" size="16" />
      </span>

      @if (open()) {
        <button
          type="button"
          class="fixed inset-0 z-20 cursor-default"
          aria-hidden="true"
          tabindex="-1"
          (click)="close()"
        ></button>

        <div
          class="absolute z-30 left-0 mt-1.5 w-[300px] max-w-[calc(100vw-32px)] bg-white border border-line rounded-xl2 shadow-pop p-3"
          role="dialog"
          [attr.aria-label]="ariaLabel()"
        >
          <div class="flex items-center justify-between mb-2">
            <button
              type="button"
              class="icon-btn text-muted hover:bg-slate-50 disabled:opacity-40"
              [attr.aria-label]="prevLabel()"
              [disabled]="prevDisabled()"
              (click)="moveBackward()"
            >
              <app-icon name="chevron-left" size="16" />
            </button>

            <button
              type="button"
              class="flex items-center gap-1 px-2 py-1 rounded-lg text-[13.5px] font-semibold text-ink hover:bg-slate-50"
              [attr.aria-label]="headerLabel() + ', ganti bulan atau tahun'"
              (click)="cycleMode()"
            >
              {{ headerLabel() }}
              <app-icon
                name="chevron-right"
                size="12"
                class="text-faint transition-transform"
                [class.-rotate-90]="pickerMode() === 'years'"
                [class.rotate-90]="pickerMode() !== 'years'"
              />
            </button>

            <button
              type="button"
              class="icon-btn text-muted hover:bg-slate-50 disabled:opacity-40"
              [attr.aria-label]="nextLabel()"
              [disabled]="nextDisabled()"
              (click)="moveForward()"
            >
              <app-icon name="chevron-right" size="16" />
            </button>
          </div>

          @if (pickerMode() === 'days') {
            <div class="grid grid-cols-7 mb-1">
              @for (day of weekdays; track day) {
                <span class="h-8 grid place-items-center text-[11px] font-semibold text-faint">
                  {{ day }}
                </span>
              }
            </div>

            <div class="grid grid-cols-7 gap-0.5">
              @for (cell of cells(); track cell.iso) {
                <button
                  type="button"
                  class="h-8 rounded-lg text-[12.5px] tabular-nums transition-colors"
                  [class.text-faint]="!cell.inMonth"
                  [class.text-slate-300]="!cell.inMonth && !cell.selected"
                  [class.text-ink]="cell.inMonth && !cell.selected"
                  [class.bg-primary]="cell.selected"
                  [class.text-white]="cell.selected"
                  [class.font-semibold]="cell.selected || cell.today"
                  [class.text-primary]="cell.today && !cell.selected"
                  [class.ring-1]="cell.today && !cell.selected"
                  [class.ring-inset]="cell.today && !cell.selected"
                  [class.ring-primary]="cell.today && !cell.selected"
                  [class.hover:bg-slate-100]="!cell.selected && !cell.disabled"
                  [class.opacity-40]="cell.disabled"
                  [class.cursor-not-allowed]="cell.disabled"
                  [disabled]="cell.disabled"
                  (click)="pick(cell)"
                >
                  {{ cell.day }}
                </button>
              }
            </div>
          } @else if (pickerMode() === 'months') {
            <div class="grid grid-cols-3 gap-1 pb-1">
              @for (month of monthCells(); track month.value) {
                <button
                  type="button"
                  class="h-9 rounded-lg text-[12.5px] transition-colors"
                  [class.bg-primary]="month.selected"
                  [class.text-white]="month.selected"
                  [class.font-semibold]="month.selected"
                  [class.text-ink]="!month.selected"
                  [class.hover:bg-slate-100]="!month.selected && !month.disabled"
                  [class.opacity-40]="month.disabled"
                  [class.cursor-not-allowed]="month.disabled"
                  [disabled]="month.disabled"
                  (click)="pickMonth(month.value)"
                >
                  {{ month.label }}
                </button>
              }
            </div>
          } @else {
            <div class="grid grid-cols-3 gap-1 pb-1">
              @for (year of yearCells(); track year.value) {
                <button
                  type="button"
                  class="h-9 rounded-lg text-[12.5px] tabular-nums transition-colors"
                  [class.bg-primary]="year.selected"
                  [class.text-white]="year.selected"
                  [class.font-semibold]="year.selected"
                  [class.text-ink]="!year.selected"
                  [class.hover:bg-slate-100]="!year.selected && !year.disabled"
                  [class.opacity-40]="year.disabled"
                  [class.cursor-not-allowed]="year.disabled"
                  [disabled]="year.disabled"
                  (click)="pickYear(year.value)"
                >
                  {{ year.value }}
                </button>
              }
            </div>
          }

          <div class="mt-2 pt-2 border-t border-line flex items-center justify-between">
            <button
              type="button"
              class="text-[12.5px] font-medium text-primary hover:underline disabled:opacity-40"
              [disabled]="!canPickToday()"
              (click)="pickToday()"
            >
              Hari ini
            </button>
            <button
              type="button"
              class="text-[12.5px] font-medium text-muted hover:text-ink"
              (click)="clear()"
            >
              Bersihkan
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class DatePickerComponent implements ControlValueAccessor {
  readonly placeholder = input('Pilih tanggal');
  readonly ariaLabel = input<string | null>(null);
  readonly invalid = input(false);
  /** Latest selectable date, ISO `yyyy-MM-dd`. Defaults to today. */
  readonly max = input(toIso(new Date()));

  readonly value = signal<string | null>(null);
  readonly open = signal(false);
  readonly disabled = signal(false);
  readonly viewMonth = signal(startOfMonth(new Date()));

  /** Which panel is shown: day grid, month grid, or year grid. */
  readonly pickerMode = signal<PickerMode>('days');
  /** First year of the 12-year page shown in the year grid. */
  readonly yearPageStart = signal(alignYearPage(new Date().getFullYear()));

  readonly weekdays = WEEKDAYS;

  private onChange: (value: string | null) => void = () => {};
  private onTouched: () => void = () => {};

  readonly display = computed(() => {
    const iso = this.value();
    if (!iso) {
      return '';
    }
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parseIso(iso));
  });

  readonly maxYear = computed(() => Number(this.max().slice(0, 4)));

  readonly monthLabel = computed(() => {
    const view = this.viewMonth();
    return `${MONTHS[view.getMonth()]} ${view.getFullYear()}`;
  });

  readonly headerLabel = computed(() => {
    const mode = this.pickerMode();
    if (mode === 'years') {
      const start = this.yearPageStart();
      return `${start} – ${start + YEAR_PAGE_SIZE - 1}`;
    }
    if (mode === 'months') {
      return String(this.viewMonth().getFullYear());
    }
    return this.monthLabel();
  });

  readonly prevLabel = computed(() => {
    const mode = this.pickerMode();
    if (mode === 'years') {
      return '12 tahun sebelumnya';
    }
    return mode === 'months' ? 'Tahun sebelumnya' : 'Bulan sebelumnya';
  });

  readonly nextLabel = computed(() => {
    const mode = this.pickerMode();
    if (mode === 'years') {
      return '12 tahun berikutnya';
    }
    return mode === 'months' ? 'Tahun berikutnya' : 'Bulan berikutnya';
  });

  readonly prevDisabled = computed(() => {
    const mode = this.pickerMode();
    if (mode === 'years') {
      return this.yearPageStart() <= MIN_YEAR;
    }
    if (mode === 'months') {
      return this.viewMonth().getFullYear() <= MIN_YEAR;
    }
    return false;
  });

  readonly nextDisabled = computed(() => {
    const mode = this.pickerMode();
    const maxYear = this.maxYear();
    if (mode === 'years') {
      return this.yearPageStart() + YEAR_PAGE_SIZE - 1 >= maxYear;
    }
    if (mode === 'months') {
      return this.viewMonth().getFullYear() >= maxYear;
    }
    return this.nextMonthDisabled();
  });

  readonly monthCells = computed<MonthCell[]>(() => {
    const year = this.viewMonth().getFullYear();
    const view = this.viewMonth();
    const selectedIso = this.value();
    const selected = selectedIso ? parseIso(selectedIso) : null;
    const maxIso = this.max();

    return MONTHS.map((label, index) => ({
      value: index,
      label: label.slice(0, 3),
      selected:
        selected !== null && selected.getFullYear() === year && selected.getMonth() === index,
      disabled: toIso(new Date(year, index, 1)) > maxIso,
    }));
  });

  readonly yearCells = computed<YearCell[]>(() => {
    const start = this.yearPageStart();
    const view = this.viewMonth();
    const selectedIso = this.value();
    const selected = selectedIso ? parseIso(selectedIso) : null;
    const maxYear = this.maxYear();

    return Array.from({ length: YEAR_PAGE_SIZE }, (_, index) => {
      const value = start + index;
      return {
        value,
        selected: selected !== null && selected.getFullYear() === value,
        disabled: value > maxYear,
      };
    });
  });

  readonly cells = computed<CalendarCell[]>(() => {
    const view = this.viewMonth();
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    // Monday-first offset.
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - offset);

    const maxIso = this.max();
    const selectedIso = this.value();
    const todayIso = toIso(new Date());

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const iso = toIso(date);

      return {
        iso,
        day: date.getDate(),
        inMonth: date.getMonth() === view.getMonth(),
        today: iso === todayIso,
        selected: iso === selectedIso,
        disabled: iso > maxIso,
      };
    });
  });

  readonly nextMonthDisabled = computed(() => {
    const view = this.viewMonth();
    const nextMonthStart = new Date(view.getFullYear(), view.getMonth() + 1, 1);
    return toIso(nextMonthStart) > this.max();
  });

  readonly canPickToday = computed(() => toIso(new Date()) <= this.max());

  // --- ControlValueAccessor ---
  writeValue(value: string | null): void {
    this.value.set(value || null);
    if (value) {
      this.viewMonth.set(startOfMonth(parseIso(value)));
    }
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  // --- Template API ---
  toggle(): void {
    this.open.update((open) => !open);
    if (this.open()) {
      const current = this.value();
      const base = startOfMonth(current ? parseIso(current) : new Date());
      this.viewMonth.set(base);
      this.yearPageStart.set(alignYearPage(base.getFullYear()));
      this.pickerMode.set('days');
    }
  }

  close(): void {
    if (!this.open()) {
      return;
    }
    this.open.set(false);
    this.touch();
  }

  touch(): void {
    this.onTouched();
  }

  /** Header click cycles: days → months → years → days. */
  cycleMode(): void {
    const mode = this.pickerMode();
    if (mode === 'days') {
      this.pickerMode.set('months');
      return;
    }
    if (mode === 'months') {
      this.yearPageStart.set(alignYearPage(this.viewMonth().getFullYear()));
      this.pickerMode.set('years');
      return;
    }
    this.pickerMode.set('days');
  }

  /** Back arrow: one month, one year, or one 12-year page depending on mode. */
  moveBackward(): void {
    if (this.prevDisabled()) {
      return;
    }
    if (this.pickerMode() === 'years') {
      this.yearPageStart.update((start) => Math.max(MIN_YEAR, start - YEAR_PAGE_SIZE));
      return;
    }
    this.moveMonth(this.pickerMode() === 'months' ? -12 : -1);
  }

  /** Forward arrow: one month, one year, or one 12-year page depending on mode. */
  moveForward(): void {
    if (this.nextDisabled()) {
      return;
    }
    if (this.pickerMode() === 'years') {
      this.yearPageStart.update((start) => start + YEAR_PAGE_SIZE);
      return;
    }
    this.moveMonth(this.pickerMode() === 'months' ? 12 : 1);
  }

  moveMonth(delta: number): void {
    const view = this.viewMonth();
    this.viewMonth.set(new Date(view.getFullYear(), view.getMonth() + delta, 1));
  }

  pickMonth(month: number): void {
    const view = this.viewMonth();
    this.viewMonth.set(new Date(view.getFullYear(), month, 1));
    this.pickerMode.set('days');
  }

  pickYear(year: number): void {
    const view = this.viewMonth();
    this.viewMonth.set(new Date(year, view.getMonth(), 1));
    this.pickerMode.set('months');
  }

  pick(cell: CalendarCell): void {
    if (cell.disabled) {
      return;
    }
    this.value.set(cell.iso);
    this.onChange(cell.iso);
    this.open.set(false);
    this.touch();
  }

  pickToday(): void {
    const today = new Date();
    const iso = toIso(today);
    if (iso > this.max()) {
      return;
    }
    this.value.set(iso);
    this.viewMonth.set(startOfMonth(today));
    this.onChange(iso);
    this.open.set(false);
    this.touch();
  }

  clear(): void {
    this.value.set(null);
    this.onChange(null);
    this.open.set(false);
    this.touch();
  }
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** Snaps a year to the first year of its 12-year grid page. */
function alignYearPage(year: number): number {
  return Math.floor(year / YEAR_PAGE_SIZE) * YEAR_PAGE_SIZE;
}
