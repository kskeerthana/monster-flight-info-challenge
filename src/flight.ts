import { Clock } from "./clock";
import { Airline } from "./airline";
import { token } from './challenge-token';
import { Component, Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { signOut } from 'firebase/auth';
import { finalize, timeout } from 'rxjs';
import { AUTH } from './auth';
import { endpoint, headers, payload, FlightInfoPayload } from './payload';

@Injectable({ providedIn: 'root' })
export class FlightService {
  private http = inject(HttpClient);

  submit(data: FlightInfoPayload) {
    return this.http.post(endpoint, data, { headers: { ...headers, token }, responseType: 'text' }).pipe(timeout(20000));
  }
}

@Component({
  imports: [ReactiveFormsModule, Airline, Clock],
  templateUrl: './flight.html'
})
export class Flight {
  private auth = inject(AUTH);
  private service = inject(FlightService);
  private untilDestroyed = takeUntilDestroyed<string>();
  busy = signal(false);
  error = signal('');
  receipt = signal<FlightInfoPayload | null>(null);
  form = inject(FormBuilder).nonNullable.group({
    airline: ['', [Validators.required, Validators.pattern(/\S/)]],
    flightNumber: ['', [Validators.required, Validators.pattern(/[a-z0-9]/i)]],
    arrivalDate: ['', Validators.required],
    arrivalTime: ['', Validators.required],
    numOfGuests: [1, [Validators.required, Validators.min(1), (c: AbstractControl) =>
      Number.isSafeInteger(c.value) ? null : { integer: true }]],
    comments: ['']
  });

  async logout() {
    try {
      await signOut(this.auth);
    } catch {
      this.error.set('Sign out failed. Please try again.');
    }
  }

  submit() {
    if (this.busy() || this.receipt()) return;
    this.form.markAllAsTouched();
    this.error.set('');
    if (this.form.invalid) return this.error.set('Please correct the highlighted fields.');
    if (!this.auth.currentUser) return this.error.set('Please sign in again.');
    const data = payload(this.form.getRawValue());
    this.busy.set(true);
    this.service.submit(data).pipe(
      this.untilDestroyed,
      finalize(() => this.busy.set(false))
    ).subscribe({
      next: () => {
        this.receipt.set(data);
        this.form.reset();
      },
      error: () => this.error.set('We couldn’t confirm submission. Your details are still here. Check your connection before trying again.')
    });
  }
}
