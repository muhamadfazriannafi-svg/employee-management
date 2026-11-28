import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from '../icon/icon.component';

export interface SelectOption {
  value: string | number;
  label: string;
}

/**
 * Styled dropdown with optional search box.
 *
 * Replaces the native `<select>` so the option list matches the design system
 * instead of the OS-rendered menu. Supports single choice and, with
 * `[multiple]="true"`, multi choice (checkbox list that stays open while
 * toggling). Implements `ControlValueAccessor` so it can be used with
 * `formControlName` as well as `[(ngModel)]`.
 */
@Component({
  selector: 'app-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectComponent), multi: true },
  ],
  host: { class: 'block' },
  template: `
    <div class="relative">
      <button
        type="button"
        class="field flex items-center justify-between gap-2 text-left"
        [class.field-invalid]="invalid()"
        [class.text-faint]="!selectedLabel()"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-expanded]="open()"
        aria-haspopup="listbox"
        [disabled]="disabled()"
        (click)="toggle()"
        (blur)="touch()"
      >
        <span class="truncate">{{ selectedLabel() || placeholder() }}</span>
        <app-icon name="chevron-right" size="15" class="rotate-90 text-faint shrink-0" />
      </button>

      @if (open()) {
        <button
          type="button"
          class="fixed inset-0 z-20 cursor-default"
          aria-hidden="true"
          tabindex="-1"
          (click)="close()"
        ></button>

        <div
          class="absolute z-30 left-0 right-0 mt-1.5 bg-white border border-line rounded-xl2 shadow-pop overflow-hidden"
        >
          @if (searchable()) {
            <div class="p-2 border-b border-line">
              <div class="relative">
                <span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint">
                  <app-icon name="search" size="14" />
                </span>
                <input
                  type="text"
                  class="w-full h-9 rounded-lg border border-line pl-8 pr-2 text-[13px] outline-none focus:border-primary"
                  [placeholder]="searchPlaceholder()"
                  [value]="search()"
                  (input)="onSearch($any($event.target).value)"
                />
              </div>
            </div>
          }

          <ul
            class="py-1 text-[13.5px] max-h-[220px] overflow-auto scroll-thin"
            role="listbox"
            [attr.aria-multiselectable]="multiple() ? 'true' : null"
          >
            @for (option of filteredOptions(); track option.value) {
              <li role="option" [attr.aria-selected]="isSelected(option)">
                <button
                  type="button"
                  class="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-slate-50"
                  [class.bg-primary-50]="!multiple() && isSelected(option)"
                  [class.text-primary]="!multiple() && isSelected(option)"
                  [class.font-medium]="isSelected(option)"
                  (click)="choose(option)"
                >
                  @if (multiple()) {
                    <span
                      class="w-4 h-4 rounded border grid place-items-center shrink-0 transition-colors"
                      [class.border-primary]="isSelected(option)"
                      [class.bg-primary]="isSelected(option)"
                      [class.border-line]="!isSelected(option)"
                    >
                      @if (isSelected(option)) {
                        <app-icon name="check" size="11" class="text-white" />
                      }
                    </span>
                  } @else if (isSelected(option)) {
                    <app-icon name="check" size="14" />
                  }
                  {{ option.label }}
                </button>
              </li>
            } @empty {
              <li class="px-3 py-3 text-[13px] text-muted">Tidak ada hasil.</li>
            }
          </ul>

          @if (multiple()) {
            <div class="px-2 py-2 border-t border-line flex items-center justify-between gap-2">
              <button
                type="button"
                class="text-[12.5px] font-medium text-muted hover:text-ink disabled:opacity-40"
                [disabled]="internalValues().length === 0"
                (click)="clearValues()"
              >
                Bersihkan
              </button>
              <button
                type="button"
                class="text-[12.5px] font-semibold text-primary hover:underline"
                (click)="close()"
              >
                Selesai
              </button>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class SelectComponent implements ControlValueAccessor {
  readonly options = input<readonly SelectOption[]>([]);
  readonly placeholder = input('Pilih opsi');
  readonly ariaLabel = input<string | null>(null);
  readonly searchable = input(false);
  readonly searchPlaceholder = input('Cari…');
  readonly invalid = input(false);

  /** Two-way value binding (`[value]` / `(valueChange)`) for signal-based usage. */
  readonly value = input<string | number | null>(null);
  readonly valueChange = output<string | number | null>();

  /** Enables checkbox mode where several values can be selected. */
  readonly multiple = input(false);

  /** Two-way selection binding used when `[multiple]="true"`. */
  readonly values = input<readonly (string | number)[]>([]);
  readonly valuesChange = output<(string | number)[]>();

  /** Keeps the internal selection in sync with the `value` input. */
  readonly internalValue = linkedSignal<string | number | null>(() => this.value());
  /** Keeps the internal multi-selection in sync with the `values` input. */
  readonly internalValues = linkedSignal<(string | number)[]>(() => [...this.values()]);

  readonly open = signal(false);
  readonly search = signal('');
  readonly disabled = signal(false);

  private onChange: (value: string | number | null | (string | number)[]) => void = () => {};
  private onTouched: () => void = () => {};

  readonly selectedLabel = computed(() => {
    if (this.multiple()) {
      const selected = this.internalValues();
      if (selected.length === 0) {
        return '';
      }
      if (selected.length === 1) {
        return this.labelFor(selected[0]);
      }
      return `${selected.length} dipilih`;
    }

    const current = this.internalValue();
    return current === null ? '' : this.labelFor(current);
  });

  readonly filteredOptions = computed(() => {
    const term = this.search().trim().toLowerCase();
    if (term === '') {
      return this.options();
    }
    return this.options().filter((option) => option.label.toLowerCase().includes(term));
  });

  // --- ControlValueAccessor ---
  writeValue(value: string | number | null | (string | number)[]): void {
    if (Array.isArray(value)) {
      this.internalValues.set([...value]);
      return;
    }
    this.internalValue.set(value);
  }

  registerOnChange(fn: (value: string | number | null | (string | number)[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  // --- Template API ---
  isSelected(option: SelectOption): boolean {
    return this.multiple()
      ? this.internalValues().includes(option.value)
      : this.internalValue() === option.value;
  }

  toggle(): void {
    this.open.update((open) => !open);
    if (!this.open()) {
      this.search.set('');
    }
  }

  close(): void {
    this.open.set(false);
    this.search.set('');
    this.touch();
  }

  touch(): void {
    this.onTouched();
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  choose(option: SelectOption): void {
    if (this.multiple()) {
      const current = this.internalValues();
      const next = current.includes(option.value)
        ? current.filter((value) => value !== option.value)
        : [...current, option.value];
      // Keep the panel open so several groups can be picked in one go.
      this.internalValues.set(next);
      this.valuesChange.emit(next);
      this.onChange(next);
      return;
    }

    this.internalValue.set(option.value);
    this.onChange(option.value);
    this.valueChange.emit(option.value);
    this.close();
  }

  clearValues(): void {
    this.internalValues.set([]);
    this.valuesChange.emit([]);
    this.onChange([]);
    this.touch();
  }

  private labelFor(value: string | number): string {
    return this.options().find((option) => option.value === value)?.label ?? '';
  }
}
