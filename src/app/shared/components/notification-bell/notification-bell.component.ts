import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AppNotification, NotificationTone } from '../../../core/models/notification';
import { NotificationService } from '../../../core/services/notification.service';
import { IconComponent, IconName } from '../icon/icon.component';
import { RelativeTimePipe } from '../../pipes/relative-time.pipe';

const TONE_STYLE: Record<NotificationTone, { icon: IconName; bg: string; text: string }> = {
  success: { icon: 'check', bg: 'var(--tone-success-bg)', text: 'var(--tone-success-title)' },
  warning: { icon: 'edit', bg: 'var(--tone-warning-bg)', text: 'var(--tone-warning-title)' },
  danger: { icon: 'trash', bg: 'var(--tone-danger-bg)', text: 'var(--tone-danger-title)' },
  info: { icon: 'info', bg: 'var(--tone-info-bg)', text: 'var(--tone-info-title)' },
};

/**
 * Topbar notification center.
 *
 * Reads the shared activity log from `NotificationService`; the WebSocket
 * relay only decides *how fast* an entry arrives, never whether the UI works.
 */
@Component({
  selector: 'app-notification-bell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, RelativeTimePipe],
  host: { class: 'block' },
  template: `
    <div class="relative">
      <button
        type="button"
        class="icon-btn border border-line text-muted hover:bg-slate-50 relative"
        [attr.aria-label]="
          unread() > 0 ? 'Notifikasi, ' + unread() + ' belum dibaca' : 'Notifikasi'
        "
        [attr.aria-expanded]="open()"
        aria-haspopup="dialog"
        (click)="toggle()"
      >
        <app-icon name="bell" size="17" />
        @if (unread() > 0) {
          <span
            class="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-danger text-white text-[10px] font-bold leading-[17px] text-center"
            aria-hidden="true"
          >
            {{ unread() > 9 ? '9+' : unread() }}
          </span>
        }
      </button>

      @if (open()) {
        <button
          type="button"
          class="fixed inset-0 z-40 cursor-default"
          aria-hidden="true"
          tabindex="-1"
          (click)="close()"
        ></button>

        <div
          class="absolute right-0 mt-2 z-50 w-[350px] max-w-[calc(100vw-32px)] bg-white border border-line rounded-xl2 shadow-pop overflow-hidden"
          role="dialog"
          aria-label="Notification center"
          (keydown.escape)="close()"
        >
          <div class="px-4 py-3 border-b border-line flex items-start gap-2">
            <div class="min-w-0 flex-1">
              <p class="text-[13.5px] font-semibold text-ink">Notifikasi</p>
              <p class="text-[11.5px] text-muted flex items-center gap-1.5 mt-0.5">
                <span
                  class="w-1.5 h-1.5 rounded-full"
                  [class.bg-success]="live()"
                  [class.bg-faint]="!live()"
                  aria-hidden="true"
                ></span>
                <span>{{ live() ? 'Live' : 'Offline' }}</span>
                @if (live() && online() > 1) {
                  <span class="text-faint">· {{ online() }} tab</span>
                }
              </p>
            </div>
            @if (unread() > 0) {
              <button
                type="button"
                class="text-[12px] font-medium text-primary hover:underline shrink-0"
                (click)="markAllRead()"
              >
                Tandai dibaca
              </button>
            }
          </div>

          <ul class="max-h-[320px] overflow-auto scroll-thin" role="list">
            @for (item of items(); track item.id) {
              <li>
                <button
                  type="button"
                  class="w-full text-left px-4 py-3 flex items-start gap-2.5 hover:bg-slate-50 transition-colors"
                  [class.bg-primary-50]="!item.read"
                  (click)="openItem(item)"
                >
                  <span
                    class="w-7 h-7 rounded-full grid place-items-center shrink-0 mt-0.5"
                    [style.background]="styleOf(item).bg"
                    [style.color]="styleOf(item).text"
                  >
                    <app-icon [name]="styleOf(item).icon" size="14" />
                  </span>

                  <span class="min-w-0 flex-1">
                    <span class="flex items-start gap-2">
                      <span class="text-[13px] font-medium text-ink break-words flex-1">
                        {{ item.title }}
                      </span>
                      @if (!item.read) {
                        <span
                          class="w-1.5 h-1.5 rounded-full bg-primary shrink-0 mt-1.5"
                          aria-label="Belum dibaca"
                        ></span>
                      }
                    </span>
                    @if (item.message) {
                      <span class="block text-[12px] text-muted mt-0.5 break-words">
                        {{ item.message }}
                      </span>
                    }
                    <span class="block text-[11px] text-faint mt-1" [title]="item.at">
                      {{ item.at | relativeTime }}
                    </span>
                  </span>
                </button>
              </li>
            } @empty {
              <li class="px-4 py-8 text-center">
                <span
                  class="inline-grid place-items-center w-10 h-10 rounded-full bg-slate-100 text-faint"
                >
                  <app-icon name="bell" size="18" />
                </span>
                <p class="text-[13px] text-muted mt-2">Belum ada notifikasi.</p>
              </li>
            }
          </ul>

          @if (items().length > 0) {
            <div class="px-4 py-2.5 border-t border-line text-right">
              <button
                type="button"
                class="text-[12px] font-medium text-muted hover:text-danger"
                (click)="clearAll()"
              >
                Hapus semua
              </button>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class NotificationBellComponent {
  private readonly service = inject(NotificationService);
  private readonly router = inject(Router);

  readonly open = signal(false);

  readonly items = this.service.notifications;
  readonly unread = this.service.unreadCount;
  readonly live = computed(() => this.service.connection() === 'live');
  readonly online = this.service.online;

  toggle(): void {
    if (this.open()) {
      this.close();
      return;
    }
    this.open.set(true);
    this.service.connect();
  }

  close(): void {
    this.open.set(false);
  }

  markAllRead(): void {
    this.service.markAllRead();
  }

  clearAll(): void {
    this.service.clear();
  }

  styleOf(item: AppNotification) {
    return TONE_STYLE[item.tone] ?? TONE_STYLE.info;
  }

  openItem(item: AppNotification): void {
    this.service.markRead(item.id);
    if (item.link) {
      this.close();
      this.router.navigateByUrl(item.link);
    }
  }
}
