import { API_CONFIG, createApiConfig } from './app/core/api.config';
import { token } from './challenge-token';
import { Login } from './app/features/login/login';
import { Component, inject } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { AUTH, AuthService, initializeAuth, requireGuest, requireUser } from './app/core/auth';

const launch = document.getElementById('launch')!;
launch.classList.add('restoring');
launch.setAttribute('aria-label', 'Restoring your session');

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet (activate)="ready()" />'
})
class App {
  ready() {
    if (!launch.isConnected) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      launch.remove();
      return;
    }
    launch.style.pointerEvents = 'none';
    launch.animate([{ opacity: 1 }, { opacity: 0 }], 160).onfinish = () => launch.remove();
  }

  constructor() {
    const router = inject(Router);
    inject(AuthService).onSignedOut(() => {
      if (router.url.startsWith('/flight')) {
        void router.navigateByUrl('/login', { replaceUrl: true });
      }
    });
  }
}

initializeAuth().then(auth => bootstrapApplication(App, {
  providers: [
    { provide: AUTH, useValue: auth },
    { provide: API_CONFIG, useValue: createApiConfig(token) },
    provideHttpClient(),
    provideRouter([
      { path: 'login', canActivate: [requireGuest], component: Login },
      { path: 'flight', canActivate: [requireUser], loadComponent: () => import('./app/features/flight/flight').then(m => m.Flight) },
      { path: '**', redirectTo: 'flight' }
    ])
  ]
})).catch(() => {
  launch.remove();
  document.querySelector('app-root')!.textContent =
    'Sign-in is unavailable. Check your connection and Firebase configuration, then reload.';
});
