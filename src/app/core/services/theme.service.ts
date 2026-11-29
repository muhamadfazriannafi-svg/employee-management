import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'em-theme';

/**
 * Owns the active colour scheme for the whole app.
 *
 * The `dark` class lives on `<html>` so it also covers pages outside the app
 * shell (login) and the Material snackbar overlay. `index.html` applies the
 * stored value before first paint to avoid a light flash; this service simply
 * keeps that DOM state and the stored preference in sync afterwards.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly mode = signal<ThemeMode>(this.readStoredMode());

  readonly isDark = computed(() => this.mode() === 'dark');
  readonly current = this.mode.asReadonly();

  constructor() {
    this.apply(this.mode());
  }

  toggle(): void {
    this.mode.update((mode) => (mode === 'dark' ? 'light' : 'dark'));
    this.apply(this.mode());
  }

  set(mode: ThemeMode): void {
    this.mode.set(mode);
    this.apply(mode);
  }

  private readStoredMode(): ThemeMode {
    try {
      return this.document.defaultView?.localStorage.getItem(STORAGE_KEY) === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  }

  private apply(mode: ThemeMode): void {
    const root = this.document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    root.style.colorScheme = mode;
    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Storage can be disabled (private mode, sandboxed iframe); the class
      // still applies for the current session.
    }
  }
}
