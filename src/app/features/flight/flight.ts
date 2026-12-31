import { Autofill, type Choice } from '../autofill/autofill';
import { Theme } from '../../shared/theme';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { Suggestions } from '../../shared/suggestions';
import { airlines, airlineCode } from './carriers';
import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth';
import type { FlightInfoPayload } from '../../models/flight-info';
import { FlightService } from '../../services/flight.service';
import { localArrival, payload } from '../../utils/flight-payload';

@Component({
  imports: [Autofill, Theme, ReactiveFormsModule, Suggestions, MatDatepickerModule, MatTimepickerModule],
  providers: [provideNativeDateAdapter()],
  templateUrl: './flight.html'
})
export class Flight {
  private auth = inject(AuthService);
  private service = inject(FlightService);
  private untilDestroyed = takeUntilDestroyed<string>();
  busy = signal(false);
  readonly autofilled = signal(false);
  error = signal('');
  receipt = signal<FlightInfoPayload | null>(null);
  readonly airlines = airlines;
  readonly code = signal('');
  private readonly catalog = signal<Record<string, number[]>>({});
  readonly numbers = computed(() => {
    const code = this.code();
    return (this.catalog()[code] ?? []).map(n => code + n);
  });

  form = inject(FormBuilder).nonNullable.group({
    airline: ['', [Validators.required, Validators.pattern(/\S/)]],
    flightNumber: ['', [Validators.required, Validators.pattern(/\d/),
      (c: AbstractControl) => this.code() && c.value.trim().toUpperCase() === this.code() ? { incomplete: true } : null]],
    arrivalDate: [null as Date | null, Validators.required],
    arrivalTime: [null as Date | null, Validators.required],
    numOfGuests: [1, [Validators.required, Validators.min(1), (c: AbstractControl) =>
      Number.isSafeInteger(c.value) ? null : { integer: true }]],
    comments: ['']
  });

  constructor() {
    const { airline, flightNumber } = this.form.controls;
    flightNumber.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.autofilled.set(false));
    airline.valueChanges.pipe(takeUntilDestroyed()).subscribe(name => {
      const next = airlineCode(name);
      const previous = this.code();
      if (previous === next) return;
      this.code.set(next);
      const value = flightNumber.value.trim();
      const suffix = previous && value.toUpperCase().startsWith(previous)
        ? value.slice(previous.length).trim() : value;
      flightNumber.setValue(/^\d*$/.test(suffix) ? next + suffix : value);
    });
    this.service.flightNumbers().pipe(takeUntilDestroyed()).subscribe({
      next: data => this.catalog.set(data),
      error: () => this.catalog.set({})
    });
  }

  applyMatch(match: Choice) {
    const { airline, flightNumber, arrivalDate, arrivalTime } = this.form.controls;
    if (match.airline) airline.setValue(match.airline);
    flightNumber.setValue(match.flightNumber);
    if (match.date) {
      const [year, month, day] = match.date.split('-').map(Number);
      arrivalDate.setValue(new Date(year, month - 1, day));
    }
    if (match.time) {
      const [hour, minute] = match.time.split(':').map(Number);
      arrivalTime.setValue(new Date(2000, 0, 1, hour, minute));
    }
    this.autofilled.set(true);
    this.form.markAsDirty();
    this.error.set('');
  }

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
