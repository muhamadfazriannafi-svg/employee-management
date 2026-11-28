import { TestBed } from '@angular/core/testing';
import { NotificationService } from './notification.service';
import { AppNotification } from '../models/notification';

const STORAGE_KEY = 'em.notifications.v1';

function storedItems(): AppNotification[] {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as AppNotification[];
}

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(NotificationService);
  });

  afterEach(() => {
    service.disconnect();
    localStorage.clear();
  });

  it('starts with one unread welcome entry', () => {
    expect(service.notifications().length).toBe(1);
    expect(service.unreadCount()).toBe(1);
  });

  it('notify() adds an unread entry and persists it', () => {
    service.notify({ tone: 'success', title: 'Employee ditambahkan', message: 'Budi' });

    expect(service.notifications().length).toBe(2);
    expect(service.unreadCount()).toBe(2);
    expect(storedItems().length).toBe(2);
    expect(service.notifications()[0].title).toBe('Employee ditambahkan');
  });

  it('markRead() only clears the targeted entry', () => {
    service.notify({ tone: 'info', title: 'A' });
    service.notify({ tone: 'info', title: 'B' });

    const target = service.notifications()[0];
    service.markRead(target.id);

    const after = service.notifications().find((item) => item.id === target.id);
    expect(after?.read).toBe(true);
    expect(service.unreadCount()).toBe(2);
  });

  it('markAllRead() clears the badge', () => {
    service.notify({ tone: 'danger', title: 'C' });
    service.markAllRead();

    expect(service.unreadCount()).toBe(0);
  });

  it('clear() empties the log and keeps it empty after a restore', () => {
    service.clear();
    expect(service.notifications()).toEqual([]);
    expect(storedItems()).toEqual([]);

    const restored = new NotificationService();
    expect(restored.notifications().length).toBe(0);
  });

  it('restores persisted entries and dedupes by id', () => {
    service.notify({ tone: 'warning', title: 'Employee diperbarui' });
    const saved = storedItems();

    const restored = new NotificationService();
    expect(restored.notifications().length).toBe(saved.length);
    expect(
      restored
        .notifications()
        .map((item) => item.id)
        .sort(),
    ).toEqual(saved.map((item) => item.id).sort());
  });

  it('stays offline and keeps working without a WebSocket server', () => {
    expect(service.connection()).toBe('offline');
    expect(() => service.notify({ tone: 'info', title: 'Offline entry' })).not.toThrow();
    expect(service.notifications()[0].title).toBe('Offline entry');
  });
});
