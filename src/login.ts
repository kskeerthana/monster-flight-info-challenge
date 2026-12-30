import { Theme } from './theme';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { AUTH } from './auth';

@Component({
  imports: [ReactiveFormsModule, Theme],
  template: `
    <main class="login">
      <aside>
        <strong>✈ Arrivio</strong>
        <h1>Ready for<br>arrival.</h1>
        <p>Share your flight details before you land.</p>
        <svg viewBox="0 0 400 210" aria-hidden="true">
          <circle cx="280" cy="110" r="76" fill="#ffcd87"/>
          <path d="M0 180 Q90 65 180 140 T400 90 V210 H0" fill="#85bbcf"/>
          <path d="M0 165 Q80 120 180 176 T400 130 V210 H0" fill="#36798d"/>
          <path d="M18 123 Q135 155 242 47" stroke="white" stroke-width="2" stroke-dasharray="6 7" fill="none"/>
          <path transform="translate(247 47) rotate(-39)" fill="white" d="M0 0L-8 -16H-2L8 -4H30L13 -39H21L48 -4H64Q82 0 64 4H48L21 39H13L30 4H8L-2 16H-8Z"/>
        </svg>
      </aside>
      <form [formGroup]="form" (ngSubmit)="resetMode() ? resetPassword() : login()">
        <div class="row"><small>PASSENGER PORTAL</small><app-theme /></div>
        <h2>{{resetMode() ? 'Reset password' : 'Sign in'}}</h2>
        @if (resetMode()) { <p>Enter your account email to request a reset link.</p> }
        <label>Email address<input type="email" [readOnly]="busy() || sent()" autocomplete="email" formControlName="email" required></label>
        @if (resetMode()) {
          @if (sent()) {
            <p role="status">If this email has an account, check your inbox and spam folder for a reset link.</p>
            <button type="button" class="link" (click)="switchMode(true)">Try another email</button>
          } @else {
            <button [disabled]="busy()" [attr.aria-busy]="busy()" aria-live="polite">{{busy() ? 'Sending…' : 'Send reset link'}}</button>
          }
          <button type="button" class="link back" [disabled]="busy()" (click)="switchMode(false)">Back to sign in</button>
        } @else {
          <label>Password
            <input [readOnly]="busy()" [type]="visible() ? 'text' : 'password'" id="password" autocomplete="current-password" formControlName="password" required>
          </label>
          <div class="row">
            <button type="button" class="link" [disabled]="busy()" aria-controls="password" (click)="visible.set(!visible())">{{visible() ? 'Hide' : 'Show'}} password</button>
            <button type="button" class="link" [disabled]="busy()" (click)="switchMode(true)">Forgot password?</button>
          </div>
          <button [disabled]="busy()" [attr.aria-busy]="busy()" aria-live="polite">{{busy() ? 'Signing in…' : 'Sign in →'}}</button>
        }
        @if (error()) { <p role="alert">{{error()}}</p> }
      </form>
    </main>`
})
export class Login {
  private auth = inject(AUTH);
  private router = inject(Router);
  form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });
  busy = signal(false);
  visible = signal(false);
  error = signal('');

  resetMode = signal(false);
  sent = signal(false);

  switchMode(reset: boolean) {
    this.resetMode.set(reset);
    this.visible.set(false);
    this.sent.set(false);
    this.error.set('');
    this.form.controls.password.reset();
  }

  async resetPassword() {
    if (this.busy() || this.sent()) return;
    const email = this.form.controls.email;
    if (email.invalid) return this.error.set('Enter a valid email address.');
    this.busy.set(true);
    this.error.set('');
    try {
      await sendPasswordResetEmail(this.auth, email.value);
      this.sent.set(true);
    } catch (err) {
      if (err instanceof Error && 'code' in err && err.code === 'auth/user-not-found') {
        this.sent.set(true);
      } else if (err instanceof Error && 'code' in err && err.code === 'auth/too-many-requests') {
        this.error.set('Too many requests. Wait a few minutes before trying again.');
      } else {
        this.error.set('Could not request a reset link. Please try again later.');
      }
    } finally {
      this.busy.set(false);
    }
  }

  async login() {
    if (this.busy()) return;
    if (this.form.invalid) return this.error.set('Enter a valid email and password.');
    const { email, password } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set('');
    try {
      await signInWithEmailAndPassword(this.auth, email, password);
      await this.router.navigateByUrl('/flight', { replaceUrl: true });
    } catch {
      this.error.set('Sign-in failed. Check your credentials and connection, then try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
