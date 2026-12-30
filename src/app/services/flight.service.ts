import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { timeout } from 'rxjs';
import { API_CONFIG } from '../core/api.config';
import type { FlightInfoPayload } from '../models/flight-info';

@Injectable({ providedIn: 'root' })
export class FlightService {
  private readonly config = inject(API_CONFIG);
  private readonly http = inject(HttpClient);

  submit(data: FlightInfoPayload) {
    const { endpoint, headers } = this.config;
    return this.http.post(endpoint, data, { headers, responseType: 'text' }).pipe(timeout(20000));
  }
}
