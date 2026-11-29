import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const KEY = 'em-theme';

  function reset(): void {
    localStorage.removeItem(KEY);
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = '';
  }

  beforeEach(() => {
    reset();
    TestBed.configureTestingModule({});
  });

  afterEach(reset);

  it('starts in light mode without a stored preference', () => {
    const theme = TestBed.inject(ThemeService);
    expect(theme.isDark()).toBe(false);
    expect(theme.current()).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('applies the dark class and persists the preference on toggle', () => {
    const theme = TestBed.inject(ThemeService);

    theme.toggle();

    expect(theme.isDark()).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(localStorage.getItem(KEY)).toBe('dark');

    theme.toggle();

    expect(theme.isDark()).toBe(false);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(KEY)).toBe('light');
  });

  it('restores a stored dark preference', () => {
    localStorage.setItem(KEY, 'dark');

    const theme = TestBed.inject(ThemeService);

    expect(theme.isDark()).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('supports an explicit mode', () => {
    const theme = TestBed.inject(ThemeService);

    theme.set('dark');
    expect(theme.current()).toBe('dark');
    expect(localStorage.getItem(KEY)).toBe('dark');
  });
});
