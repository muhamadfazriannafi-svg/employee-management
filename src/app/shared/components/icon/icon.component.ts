import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type IconName =
  | 'users'
  | 'user'
  | 'grid'
  | 'groups'
  | 'reports'
  | 'settings'
  | 'logout'
  | 'menu'
  | 'bell'
  | 'search'
  | 'plus'
  | 'edit'
  | 'trash'
  | 'calendar'
  | 'eye'
  | 'check'
  | 'chevron-left'
  | 'chevron-right'
  | 'arrow-right'
  | 'close'
  | 'reset'
  | 'lock'
  | 'mail'
  | 'currency'
  | 'info'
  | 'alert'
  | 'download'
  | 'sheet'
  | 'file'
  | 'building'
  | 'briefcase'
  | 'sitemap'
  | 'chevron-down'
  | 'layers'
  | 'sun'
  | 'moon';

/**
 * A single SVG primitive belonging to an icon.
 *
 * Icons are rendered as real SVG elements (via `@for`/`@switch`) instead of
 * `[innerHTML]`, because Angular's HTML sanitizer strips `path`, `circle`, and
 * `rect` tags, which would leave every icon empty.
 */
interface IconShape {
  kind: 'path' | 'circle' | 'rect';
  d?: string;
  cx?: string;
  cy?: string;
  r?: string;
  x?: string;
  y?: string;
  width?: string;
  height?: string;
  rx?: string;
}

const ICONS: Record<IconName, readonly IconShape[]> = {
  users: [
    { kind: 'path', d: 'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2' },
    { kind: 'circle', cx: '10', cy: '7', r: '4' },
    { kind: 'path', d: 'M21 21v-2a4 4 0 0 0-3-3.9' },
    { kind: 'path', d: 'M17.5 3.5a4 4 0 0 1 0 7' },
  ],
  user: [
    { kind: 'path', d: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2' },
    { kind: 'circle', cx: '12', cy: '7', r: '4' },
  ],
  grid: [
    { kind: 'rect', x: '3', y: '3', width: '7', height: '7', rx: '1.5' },
    { kind: 'rect', x: '14', y: '3', width: '7', height: '7', rx: '1.5' },
    { kind: 'rect', x: '3', y: '14', width: '7', height: '7', rx: '1.5' },
    { kind: 'rect', x: '14', y: '14', width: '7', height: '7', rx: '1.5' },
  ],
  groups: [{ kind: 'path', d: 'M12 2l9 5v10l-9 5-9-5V7z' }],
  reports: [
    { kind: 'path', d: 'M3 3v18h18' },
    { kind: 'path', d: 'M7 15l4-5 3 3 5-7' },
  ],
  settings: [
    { kind: 'circle', cx: '12', cy: '12', r: '3' },
    {
      kind: 'path',
      d: 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    },
  ],
  logout: [
    { kind: 'path', d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4' },
    { kind: 'path', d: 'M16 17l5-5-5-5' },
    { kind: 'path', d: 'M21 12H9' },
  ],
  menu: [{ kind: 'path', d: 'M3 6h18M3 12h18M3 18h18' }],
  bell: [
    { kind: 'path', d: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h12c0-2-3-2-3-9' },
    { kind: 'path', d: 'M13.7 21a2 2 0 0 1-3.4 0' },
  ],
  search: [
    { kind: 'circle', cx: '11', cy: '11', r: '7' },
    { kind: 'path', d: 'M20 20l-3.5-3.5' },
  ],
  plus: [{ kind: 'path', d: 'M12 5v14M5 12h14' }],
  edit: [
    { kind: 'path', d: 'M4 20h4l10-10-4-4z' },
    { kind: 'path', d: 'M13.5 6.5l4 4' },
  ],
  trash: [{ kind: 'path', d: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6' }],
  calendar: [
    { kind: 'rect', x: '3', y: '5', width: '18', height: '16', rx: '2' },
    { kind: 'path', d: 'M16 3v4M8 3v4M3 11h18' },
  ],
  eye: [
    { kind: 'path', d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z' },
    { kind: 'circle', cx: '12', cy: '12', r: '3' },
  ],
  check: [{ kind: 'path', d: 'M20 6L9 17l-5-5' }],
  'chevron-left': [{ kind: 'path', d: 'M15 18l-6-6 6-6' }],
  'chevron-right': [{ kind: 'path', d: 'M9 18l6-6-6-6' }],
  'arrow-right': [{ kind: 'path', d: 'M5 12h14M13 6l6 6-6 6' }],
  close: [{ kind: 'path', d: 'M18 6L6 18M6 6l12 12' }],
  reset: [
    { kind: 'path', d: 'M3 12a9 9 0 1 0 18 0' },
    { kind: 'path', d: 'M3 12V6M21 12v6' },
  ],
  lock: [
    { kind: 'rect', x: '4', y: '10', width: '16', height: '11', rx: '2' },
    { kind: 'path', d: 'M8 10V7a4 4 0 0 1 8 0v3' },
  ],
  mail: [
    { kind: 'rect', x: '2', y: '4', width: '20', height: '16', rx: '2' },
    { kind: 'path', d: 'm3 7 9 6 9-6' },
  ],
  currency: [
    { kind: 'circle', cx: '12', cy: '12', r: '9' },
    { kind: 'path', d: 'M12 7v10M9.5 9.5h5M9.5 14.5h5' },
  ],
  info: [
    { kind: 'circle', cx: '12', cy: '12', r: '9' },
    { kind: 'path', d: 'M12 8h.01M11 12h1v4' },
  ],
  alert: [
    { kind: 'path', d: 'M12 8v5M12 17h.01' },
    {
      kind: 'path',
      d: 'M10.3 3.9 2.4 18a1 1 0 0 1 .9 1.5h17.4a1 1 0 0 1 .9-1.5L13.7 3.9a2 2 0 0 0-3.4 0',
    },
  ],
  download: [
    { kind: 'path', d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' },
    { kind: 'path', d: 'M7 10l5 5 5-5M12 15V3' },
  ],
  sheet: [
    { kind: 'rect', x: '3', y: '3', width: '18', height: '18', rx: '2' },
    { kind: 'path', d: 'M3 9h18M3 15h18M9 3v18M15 3v18' },
  ],
  file: [
    { kind: 'path', d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' },
    { kind: 'path', d: 'M14 2v6h6M9 13h6M9 17h6' },
  ],
  building: [
    { kind: 'rect', x: '4', y: '3', width: '16', height: '18', rx: '1.5' },
    { kind: 'path', d: 'M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3' },
  ],
  briefcase: [
    { kind: 'rect', x: '3', y: '7', width: '18', height: '13', rx: '2' },
    { kind: 'path', d: 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18' },
  ],
  sitemap: [
    { kind: 'rect', x: '9', y: '2', width: '6', height: '5', rx: '1' },
    { kind: 'rect', x: '2', y: '17', width: '6', height: '5', rx: '1' },
    { kind: 'rect', x: '16', y: '17', width: '6', height: '5', rx: '1' },
    { kind: 'path', d: 'M12 7v4M5 17v-3h14v3' },
  ],
  'chevron-down': [{ kind: 'path', d: 'm6 9 6 6 6-6' }],
  layers: [
    { kind: 'path', d: 'm12 2 9 5-9 5-9-5z' },
    { kind: 'path', d: 'm3 12 9 5 9-5M3 17l9 5 9-5' },
  ],
  sun: [
    { kind: 'circle', cx: '12', cy: '12', r: '4' },
    {
      kind: 'path',
      d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41',
    },
  ],
  moon: [{ kind: 'path', d: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' }],
};

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      [attr.stroke-width]="strokeWidth()"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      @for (shape of shapes(); track $index) {
        @switch (shape.kind) {
          @case ('path') {
            <path [attr.d]="shape.d" />
          }
          @case ('circle') {
            <circle [attr.cx]="shape.cx" [attr.cy]="shape.cy" [attr.r]="shape.r" />
          }
          @case ('rect') {
            <rect
              [attr.x]="shape.x"
              [attr.y]="shape.y"
              [attr.width]="shape.width"
              [attr.height]="shape.height"
              [attr.rx]="shape.rx"
            />
          }
        }
      }
    </svg>
  `,
  host: { class: 'inline-flex shrink-0' },
})
export class IconComponent {
  readonly name = input.required<IconName>();
  /** Accepts numbers from TS or string literals from templates. */
  readonly size = input<number | string>(18);
  readonly strokeWidth = input(2);

  readonly shapes = computed(() => ICONS[this.name()] ?? []);
}
