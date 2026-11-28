import { TestBed } from '@angular/core/testing';
import { NotificationService } from './notification.service';
import { AppNotification } from '../models/notification';

/**
 * The feed is owned by the BFF now, so these tests cover the client half:
 * merging server history, deduplication, read state and the offline fallback.
 */
describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(NotificationService);
  });

  afterEach(() => service.disconnect());

  /** Simulates a `hello` frame from the BFF. */
  function replayHistory(items: AppNotification[]): void {
    const internals = service as unknown as {
      handleMessage: (event: MessageEvent<string>) => void;
    };
    internals.handleMessage(
      new MessageEvent('message', {
        data: JSON.stringify({ type: 'hello', clientId: 'c1', online: 1, history: items }),
      }),
    );
  }

  function serverItem(overrides: Partial<AppNotification> = {}): AppNotification {
    return {
      id: 'server-1',
      at: new Date().toISOString(),
      tone: 'success',
      title: 'Employee ditambahkan',
      read: false,
      ...overrides,
    };
  }

  it('starts empty until the server sends history', () => {
    expect(service.notifications()).toEqual([]);
    expect(service.unreadCount()).toBe(0);
  });

  it('loads history from the server hello frame', () => {
    replayHistory([serverItem(), serverItem({ id: 'server-2', tone: 'danger' })]);

    expect(service.notifications().length).toBe(2);
    expect(service.unreadCount()).toBe(2);
  });

  it('keeps a single copy when the same notification arrives twice', () => {
    replayHistory([serverItem()]);
    replayHistory([serverItem()]);

    expect(service.notifications().length).toBe(1);
  });

  it('never resets the read flag with a history replay', () => {
    replayHistory([serverItem()]);
    service.markAllRead();
    expect(service.unreadCount()).toBe(0);

    replayHistory([serverItem({ read: false })]);
    expect(service.unreadCount()).toBe(0);
  });

  it('markRead() only clears the targeted entry', () => {
    replayHistory([serverItem(), serverItem({ id: 'server-2' })]);

    service.markRead('server-1');

    const target = service.notifications().find((item) => item.id === 'server-1');
    expect(target?.read).toBe(true);
    expect(service.unreadCount()).toBe(1);
  });

  it('clear() empties the log', () => {
    replayHistory([serverItem()]);
    service.clear();

    expect(service.notifications()).toEqual([]);
  });

  it('records a local entry while offline', () => {
    expect(service.connection()).toBe('offline');

    service.notify({ tone: 'info', title: 'Export CSV' });

    expect(service.notifications()[0].title).toBe('Export CSV');
    expect(service.unreadCount()).toBe(1);
  });

  it('ignores local notify() once the socket is live, to avoid duplicates', () => {
    replayHistory([serverItem()]);

    const internals = service as unknown as { handleOpen: () => void };
    internals.handleOpen();
    expect(service.connection()).toBe('live');

    service.notify({ tone: 'info', title: 'Duplikat' });

    expect(service.notifications().length).toBe(1);
  });
});
