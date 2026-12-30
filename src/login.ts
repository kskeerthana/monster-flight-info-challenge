import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { AUTH } from './auth';

@Component({
  imports: [ReactiveFormsModule],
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
      <form [formGroup]="form" (ngSubmit)="login()">
        <small>PASSENGER PORTAL</small>
        <h2>Sign in</h2>
        <label>Email address<input type="email" autocomplete="email" formControlName="email" required></label>
        <label>Password
          <input [type]="visible() ? 'text' : 'password'" autocomplete="current-password" formControlName="password" required>
        </label>
        <button type="button" class="link" (click)="visible.set(!visible())">{{visible() ? 'Hide' : 'Show'}} password</button>
        @if (error()) { <p role="alert">{{error()}}</p> }
        <button [disabled]="busy()">{{busy() ? 'Signing in…' : 'Sign in →'}}</button>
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
