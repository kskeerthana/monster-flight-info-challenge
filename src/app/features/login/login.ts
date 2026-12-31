import { Theme } from '../../shared/theme';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth';

type Mode = 'password' | 'reset' | 'link' | 'confirm';

@Component({
  imports: [ReactiveFormsModule, Theme],
  styles: `
    .password-field { position: relative; margin-top: 6px }
    .password-field input { margin: 0; padding-right: 50px }
    .password-field input::-ms-reveal { display: none }
    .password-field .eye {
      position: absolute; top: 50%; right: 2px; transform: translateY(-50%);
      display: grid; place-items: center; width: 44px; height: 44px;
      padding: 0; margin: 0; background: transparent; color: var(--muted);
    }
    .password-field .eye:hover { color: var(--accent); background: var(--mat-sys-secondary-container) }
    .alternative { margin-top: 10px; background: var(--field); color: inherit; border: 1px solid var(--line) }
    .alternative:hover { background: var(--mat-sys-secondary-container) }
    .forgot { text-align: right }
  `,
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
      <form [formGroup]="form" (ngSubmit)="submit()">
        <div class="row"><small>PASSENGER PORTAL</small><app-theme /></div>
        <h2>{{mode() === 'reset' ? 'Reset password' : 'Sign in'}}</h2>
        @if (automatic()) {
          <p role="status">Signing you in…</p>
        } @else {
          @if (mode() === 'reset') { <p>Enter your account email to request a reset link.</p> }
          @if (mode() === 'confirm') { <p>Confirm the email address that received this sign-in link.</p> }
          <label>Email address<input type="email" [readOnly]="busy() || sent()" autocomplete="email" formControlName="email" required></label>
          @if (mode() === 'confirm' || mode() === 'link') {
            @if (sent()) {
              <p role="status">Check your inbox and spam folder. Open the link in this browser to sign in automatically.</p>
              <button type="button" class="link" (click)="switchMode('link')">Try another email</button>
            } @else {
              <button [disabled]="busy()" [attr.aria-busy]="busy()">
                {{mode() === 'confirm' ? (busy() ? 'Signing in…' : 'Confirm email') : (busy() ? 'Sending…' : 'Send sign-in link')}}
              </button>
            }
            <button type="button" class="link back" [disabled]="busy()" (click)="switchMode('password')">Back to sign in</button>
          } @else if (mode() === 'reset') {
            @if (sent()) {
              <p role="status">If this email has an account, check your inbox and spam folder for a reset link.</p>
              <button type="button" class="link" (click)="switchMode('reset')">Try another email</button>
            } @else {
              <button [disabled]="busy()" [attr.aria-busy]="busy()" aria-live="polite">{{busy() ? 'Sending…' : 'Send reset link'}}</button>
            }
            <button type="button" class="link back" [disabled]="busy()" (click)="switchMode('password')">Back to sign in</button>
          } @else {
            <label for="password">Password</label>
            <div class="password-field">
              <input [readOnly]="busy()" [type]="visible() ? 'text' : 'password'" id="password" autocomplete="current-password" formControlName="password" required>
              <button type="button" class="eye" [disabled]="busy()" aria-controls="password"
                [attr.aria-label]="visible() ? 'Hide password' : 'Show password'"
                (mousedown)="$event.preventDefault()" (click)="visible.set(!visible())">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  @if (visible()) {
                    <path d="M3 3l18 18M9.5 5.3A11 11 0 0 1 12 5c6 0 10 7 10 7a20 20 0 0 1-3 3.8M6.3 6.3A19 19 0 0 0 2 12s4 7 10 7a10 10 0 0 0 5.7-1.7M10 10a3 3 0 0 0 4 4"/>
                  } @else {
                    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/>
                    <circle cx="12" cy="12" r="3"/>
                  }
                </svg>
              </button>
            </div>
            <div class="forgot">
              <button type="button" class="link" [disabled]="busy()" (click)="switchMode('reset')">Forgot password?</button>
            </div>
            <button [disabled]="busy()" [attr.aria-busy]="busy() && !googleBusy()" aria-live="polite">{{busy() && !googleBusy() ? 'Signing in…' : 'Sign in →'}}</button>
            <button type="button" class="alternative" [disabled]="busy()" [attr.aria-busy]="googleBusy()" (click)="login(true)">
              {{googleBusy() ? 'Opening Google…' : 'Continue with Google'}}
            </button>
            <button type="button" class="alternative" [disabled]="busy()" (click)="switchMode('link')">Email me a sign-in link</button>
          }
        }
        @if (error()) { <p role="alert">{{error()}}</p> }
      </form>
    </main>`
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });
  busy = signal(false);
  visible = signal(false);
  error = signal('');

  mode = signal<Mode>(this.auth.hasLoginLink ? 'confirm' : 'password');
  googleBusy = signal(false);
  sent = signal(false);

  automatic = signal(false);

  constructor() {
    const email = this.auth.takePendingEmail();
    if (email) void this.resumeLogin(email);
  }

  private async resumeLogin(email: string) {
    this.automatic.set(true);
    this.busy.set(true);
    try {
      await this.auth.completeLoginLink(email);
      await this.router.navigateByUrl('/flight', { replaceUrl: true });
    } catch {
      this.error.set('Automatic sign-in failed. Confirm your email or request a new link.');
      this.automatic.set(false);
      this.busy.set(false);
    }
  }

  switchMode(mode: Mode) {
    if (this.mode() === 'confirm') void this.router.navigateByUrl('/login', { replaceUrl: true });
    this.mode.set(mode);
    this.visible.set(false);
    this.sent.set(false);
    this.error.set('');
    this.form.controls.password.reset();
  }

  submit() {
    if (this.mode() === 'reset' || this.mode() === 'link') return this.sendLink();
    return this.login();
  }

  async sendLink() {
    if (this.busy() || this.sent()) return;
    const email = this.form.controls.email;
    if (email.invalid) return this.error.set('Enter a valid email address.');
    this.busy.set(true);
    this.error.set('');
    try {
      if (this.mode() === 'reset') await this.auth.resetPassword(email.value);
      else await this.auth.sendLoginLink(email.value);
      this.sent.set(true);
    } catch (err) {
      if (err instanceof Error && 'code' in err && err.code === 'auth/user-not-found') {
        this.sent.set(true);
      } else if (err instanceof Error && 'code' in err && err.code === 'auth/too-many-requests') {
        this.error.set('Too many requests. Wait a few minutes before trying again.');
      } else {
        this.error.set('Could not send the link. Please try again later.');
      }
    } finally {
      this.busy.set(false);
    }
  }

  async login(google = false) {
    if (this.busy()) return;
    const confirm = this.mode() === 'confirm';
    if (!google && this.form.controls.email.invalid) return this.error.set('Enter a valid email address.');
    if (!google && !confirm && this.form.invalid) return this.error.set('Enter your password.');
    this.googleBusy.set(google);
    const { email, password } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set('');
    try {
      if (google) await this.auth.googleLogin();
      else if (confirm) await this.auth.completeLoginLink(email);
      else await this.auth.login(email, password);
      await this.router.navigateByUrl('/flight', { replaceUrl: true });
    } catch {
      if (google) this.error.set('Google sign-in didn’t finish. Allow pop-ups and try again.');
      else if (confirm) this.error.set('Check the email address or request a new sign-in link.');
      else this.error.set('Sign-in failed. Check your credentials and connection, then try again.');
    } finally {
      this.googleBusy.set(false);
      this.busy.set(false);
    }
  }
}
