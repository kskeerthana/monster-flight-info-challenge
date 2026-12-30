import { Theme } from '../../shared/theme';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { Airline } from "./airline";
import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth';
import type { FlightInfoPayload } from '../../models/flight-info';
import { FlightService } from '../../services/flight.service';
import { localArrival, payload } from '../../utils/flight-payload';

@Component({
  imports: [Theme, ReactiveFormsModule, Airline, MatDatepickerModule, MatTimepickerModule],
  providers: [provideNativeDateAdapter()],
  templateUrl: './flight.html'
})
export class Flight {
  private auth = inject(AuthService);
  private service = inject(FlightService);
  private untilDestroyed = takeUntilDestroyed<string>();
  busy = signal(false);
  error = signal('');
  receipt = signal<FlightInfoPayload | null>(null);
  form = inject(FormBuilder).nonNullable.group({
    airline: ['', [Validators.required, Validators.pattern(/\S/)]],
    flightNumber: ['', [Validators.required, Validators.pattern(/[a-z0-9]/i)]],
    arrivalDate: [null as Date | null, Validators.required],
    arrivalTime: [null as Date | null, Validators.required],
    numOfGuests: [1, [Validators.required, Validators.min(1), (c: AbstractControl) =>
      Number.isSafeInteger(c.value) ? null : { integer: true }]],
    comments: ['']
  });

  adjustGuests(delta: number) {
    const guests = this.form.controls.numOfGuests;
    const next = guests.value + delta;
    if (next > Number.MAX_SAFE_INTEGER) return;
    guests.setValue(Number.isSafeInteger(next) ? Math.max(1, next) : 1);
    guests.markAsDirty();
    guests.markAsTouched();
  }

  async logout() {
    try {
      await this.auth.logout();
    } catch {
      this.error.set('Sign out failed. Please try again.');
    }
  }

  submit() {
    if (this.busy() || this.receipt()) return;
    this.form.markAllAsTouched();
    this.error.set('');
    if (this.form.invalid) return this.error.set('Please correct the highlighted fields.');
    if (!this.auth.signedIn) return this.error.set('Please sign in again.');
    const { arrivalDate, arrivalTime, ...details } = this.form.getRawValue();
    if (!arrivalDate || !arrivalTime) return;
    const data = payload({ ...details, ...localArrival(arrivalDate, arrivalTime) });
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
