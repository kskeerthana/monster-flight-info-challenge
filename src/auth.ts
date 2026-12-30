import { inject, InjectionToken } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { initializeApp } from 'firebase/app';
import { Auth, getAuth, browserSessionPersistence, setPersistence } from 'firebase/auth';

export const AUTH = new InjectionToken<Auth>('Firebase Auth');

export async function initializeAuth() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const response = await fetch(local ? '/firebase.json' : '/__/firebase/init.json');
  if (!response.ok) throw new Error('Firebase configuration unavailable');
  const config = await response.json();
  if (!config.apiKey || !config.projectId) throw new Error('Invalid Firebase configuration');
  const auth = getAuth(initializeApp(config));
  await setPersistence(auth, browserSessionPersistence);
  await auth.authStateReady();
  return auth;
}

export const requireUser: CanActivateFn = () =>
  !!inject(AUTH).currentUser || inject(Router).parseUrl('/login');

export const requireGuest: CanActivateFn = () =>
  !inject(AUTH).currentUser || inject(Router).parseUrl('/flight');
