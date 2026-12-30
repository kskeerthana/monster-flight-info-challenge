import { Login } from './login';
import { Component, inject } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { onAuthStateChanged } from 'firebase/auth';
import { AUTH, initializeAuth, requireGuest, requireUser } from './auth';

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
    onAuthStateChanged(inject(AUTH), user => {
      if (!user && router.url.startsWith('/flight')) {
        void router.navigateByUrl('/login', { replaceUrl: true });
      }
    });
  }
}

initializeAuth().then(auth => bootstrapApplication(App, {
  providers: [
    { provide: AUTH, useValue: auth },
    provideHttpClient(),
    provideRouter([
      { path: 'login', canActivate: [requireGuest], component: Login },
      { path: 'flight', canActivate: [requireUser], loadComponent: () => import('./flight').then(m => m.Flight) },
      { path: '**', redirectTo: 'flight' }
    ])
  ]
})).catch(() => {
  launch.remove();
  document.querySelector('app-root')!.textContent =
    'Sign-in is unavailable. Check your connection and Firebase configuration, then reload.';
});
