import { InjectionToken } from '@angular/core';

export interface ApiConfig {
  readonly endpoint: string;
  readonly headers: {
    readonly candidate: string;
    readonly token: string;
  };
}

export const API_CONFIG = new InjectionToken<ApiConfig>('Arrivio flight API');

export function createApiConfig(token: string): ApiConfig {
  return {
    endpoint: 'https://us-central1-crm-sdk.cloudfunctions.net/flightInfoChallenge',
    headers: { candidate: 'Keerthana Srinivasan', token }
  };
}
