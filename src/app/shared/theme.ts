import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-theme',
  template: `
    <button type="button" class="theme" (click)="toggle()"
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
  dark = signal(document.documentElement.classList.contains('dark'));
  toggle() {
    const dark = document.documentElement.classList.toggle('dark');
    this.dark.set(dark);
    try { localStorage.setItem('arrivio-theme', dark ? 'dark' : 'light'); }
    catch { /* Theme still applies when browser storage is disabled. */ }
  }
}
