import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

// CSS variables let the same avatar adapt to light and dark mode.
const TONES = [
  { bg: 'var(--avatar-1-bg)', text: 'var(--avatar-1-text)' },
  { bg: 'var(--avatar-2-bg)', text: 'var(--avatar-2-text)' },
  { bg: 'var(--avatar-3-bg)', text: 'var(--avatar-3-text)' },
  { bg: 'var(--avatar-4-bg)', text: 'var(--avatar-4-text)' },
  { bg: 'var(--avatar-5-bg)', text: 'var(--avatar-5-text)' },
  { bg: 'var(--avatar-6-bg)', text: 'var(--avatar-6-text)' },
];

/** Initial-based avatar. Keeps a person recognisable without storing photos. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-grid place-items-center rounded-full font-semibold shrink-0"
      [style.width.px]="pixels()"
      [style.height.px]="pixels()"
      [style.font-size.px]="fontSize()"
      [style.background]="tone().bg"
      [style.color]="tone().text"
      [attr.aria-hidden]="true"
      >{{ initials() }}</span
    >
  `,
})
export class AvatarComponent {
  readonly name = input.required<string>();
  readonly size = input<'xs' | 'sm' | 'md' | 'lg'>('sm');

  readonly initials = computed(() =>
    this.name()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase() || '?',
  );

  readonly pixels = computed(
    () => ({ xs: 24, sm: 30, md: 36, lg: 44 })[this.size()],
  );

  readonly fontSize = computed(() => Math.round(this.pixels() * 0.38));

  /** Stable colour per name, so the same person always looks the same. */
  readonly tone = computed(() => {
    let hash = 0;
    for (const character of this.name()) {
      hash = (hash * 31 + character.charCodeAt(0)) % 997;
    }
    return TONES[hash % TONES.length];
  });
}
