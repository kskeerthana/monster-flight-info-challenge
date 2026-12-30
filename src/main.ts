import { Component, inject } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { onAuthStateChanged } from 'firebase/auth';
import { AUTH, initializeAuth, requireGuest, requireUser } from './auth';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />'
})
class App {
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
      { path: 'login', canActivate: [requireGuest], loadComponent: () => import('./login').then(m => m.Login) },
      { path: 'flight', canActivate: [requireUser], loadComponent: () => import('./flight').then(m => m.Flight) },
      { path: '**', redirectTo: 'flight' }
    ])
  ]
})).catch(() => {
  document.querySelector('app-root')!.textContent =
    'Sign-in is unavailable. Check your connection and Firebase configuration, then reload.';
});
