import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const TONES = [
  { bg: '#EEF3FC', text: '#1B4DB1' },
  { bg: '#ECFDF3', text: '#047857' },
  { bg: '#FEF3C7', text: '#B45309' },
  { bg: '#F5F3FF', text: '#6D28D9' },
  { bg: '#FDF2F8', text: '#BE185D' },
  { bg: '#ECFEFF', text: '#0E7490' },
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
