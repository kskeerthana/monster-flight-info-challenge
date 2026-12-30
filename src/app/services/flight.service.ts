import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { timeout } from 'rxjs';
import { token } from '../../challenge-token';
import { endpoint, headers } from '../core/api.config';
import type { FlightInfoPayload } from '../models/flight-info';

@Injectable({ providedIn: 'root' })
export class FlightService {
  private http = inject(HttpClient);

  submit(data: FlightInfoPayload) {
    return this.http.post(endpoint, data, { headers: { ...headers, token }, responseType: 'text' }).pipe(timeout(20000));
  }
}
