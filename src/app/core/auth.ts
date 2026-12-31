import { inject, Injectable, InjectionToken } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { initializeApp } from 'firebase/app';
import { Auth, getAuth, browserSessionPersistence, setPersistence,
  GoogleAuthProvider, signInWithPopup, isSignInWithEmailLink,
  sendSignInLinkToEmail, signInWithEmailLink,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';

export const AUTH = new InjectionToken<Auth>('Firebase Auth');

export async function initializeAuth() {
  const configLink = document.querySelector<HTMLLinkElement>('#firebase-config')!;
  const response = await fetch(configLink.href);
  if (!response.ok) throw new Error('Firebase configuration unavailable');
  const config = await response.json();
  if (!config.apiKey || !config.projectId) throw new Error('Invalid Firebase configuration');
  const auth = getAuth(initializeApp(config));
  await setPersistence(auth, browserSessionPersistence);
  await auth.authStateReady();
  return auth;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private auth = inject(AUTH);

  get signedIn() { return !!this.auth.currentUser; }

  login(email: string, password: string) {
    return signInWithEmailAndPassword(this.auth, email, password);
  }

  googleLogin() {
    return signInWithPopup(this.auth, new GoogleAuthProvider());
  }

  private readonly linkEmailKey = 'arrivio.pendingEmail';

  async sendLoginLink(email: string) {
    await sendSignInLinkToEmail(this.auth, email, {
      url: new URL('/login', location.origin).href,
      handleCodeInApp: true
    });
    try {
      localStorage.setItem(this.linkEmailKey, email);
    } catch {
      // Storage blocked. Ask for the email when the link opens.
    }
  }

  takePendingEmail() {
    if (!this.hasLoginLink) return null;
    try {
      const email = localStorage.getItem(this.linkEmailKey);
      localStorage.removeItem(this.linkEmailKey);
      return email;
    } catch {
      return null;
    }
  }

  get hasLoginLink() {
    return isSignInWithEmailLink(this.auth, location.href);
  }

  completeLoginLink(email: string) {
    return signInWithEmailLink(this.auth, email, location.href);
  }

  resetPassword(email: string) {
    return sendPasswordResetEmail(this.auth, email);
  }

  logout() { return signOut(this.auth); }

  onSignedOut(callback: () => void) {
    return onAuthStateChanged(this.auth, user => {
      if (!user) callback();
    });
  }
}

export const requireUser: CanActivateFn = () =>
  inject(AuthService).signedIn || inject(Router).parseUrl('/login');

export const requireGuest: CanActivateFn = () =>
  !inject(AuthService).signedIn || inject(Router).parseUrl('/flight');
