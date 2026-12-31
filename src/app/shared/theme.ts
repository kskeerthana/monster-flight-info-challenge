import { Component, Injectable, inject, signal } from '@angular/core';

const themeKey = 'arrivio-theme';

@Injectable({ providedIn: 'root' })
class ThemePreference {
  private readonly selected = signal(document.documentElement.classList.contains('dark'));
  readonly dark = this.selected.asReadonly();

  constructor() {
    this.restore();
    window.addEventListener('storage', event => {
      if (event.key === themeKey || event.key === null) this.restore();
    });
    window.addEventListener('pageshow', () => this.restore());
  }

  private restore() {
    try {
      const value = localStorage.getItem(themeKey);
      if (value === 'dark' || value === 'light') this.apply(value === 'dark');
    } catch {
      // Keep the in-memory preference when storage is blocked.
    }
  }

  private apply(dark: boolean) {
    this.selected.set(dark);
    document.documentElement.classList.toggle('dark', dark);
  }

  toggle() {
    const dark = !this.dark();
    this.apply(dark);
    try {
      localStorage.setItem(themeKey, dark ? 'dark' : 'light');
    } catch {
      try { sessionStorage.setItem(themeKey, dark ? 'dark' : 'light'); } catch {}
    }
  }
}

@Component({
  selector: 'app-theme',
  template: `
    <button type="button" class="theme" (click)="preference.toggle()"
      [attr.aria-label]="dark() ? 'Use light mode' : 'Use dark mode'"
      [title]="dark() ? 'Use light mode' : 'Use dark mode'">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
        @if (dark()) {
          <circle cx="12" cy="12" r="4"/>
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>
        } @else {
          <path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/>
        }
      </svg>
    </button>`,
  styles: `
    :host { display: inline-flex }
    .theme { margin:0; border-radius:50%; width:40px; height:40px; padding:0;
      display:grid; place-items:center; background:var(--field); color:var(--accent) }
    .theme:hover { background:var(--mat-sys-secondary-container) }
  `
})
export class Theme {
  readonly preference = inject(ThemePreference);
  readonly dark = this.preference.dark;
}
