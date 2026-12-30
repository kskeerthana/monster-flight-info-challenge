import test from 'node:test';
import assert from 'node:assert/strict';
import { Injector } from '@angular/core';
import { API_CONFIG, createApiConfig } from '../src/app/core/api.config.ts';
import { localArrival, payload } from '../src/app/utils/flight-payload.ts';

const trip = { airline: 'Delta', flightNumber: '0012', arrivalDate: '2027-02-01',
  arrivalTime: '00:05', numOfGuests: 2 };

test('keeps local arrival values, numeric guests and leading zeros', () => {
  assert.deepEqual(payload({...trip, airline:' Delta ', flightNumber:' 0012 '}), trip);
});
test('excludes blank comments', () => {
  assert.deepEqual(payload({...trip, comments:'  '}), trip);
});
test('includes entered comments', () => {
  assert.equal(payload({...trip, comments:' Two bags '}).comments, 'Two bags');
});
test('uses the challenge endpoint and candidate header', () => {
  const { endpoint, headers } = createApiConfig('test-token');
  assert.equal(headers.token, 'test-token');
  assert.equal(endpoint, 'https://us-central1-crm-sdk.cloudfunctions.net/flightInfoChallenge');
  assert.ok(headers.candidate.trim());
});

test('formats the selected calendar day and minutes without a UTC conversion', () => {
  assert.deepEqual(localArrival(new Date(2027, 0, 1), new Date(2026, 11, 31, 0, 7)), {
    arrivalDate: '2027-01-01', arrivalTime: '00:07'
  });
});

test('allows an isolated injector to override the flight API configuration', () => {
  const config = { endpoint: '/test', headers: { candidate: 'Reviewer', token: 'fake' } };
  const injector = Injector.create({ providers: [{ provide: API_CONFIG, useValue: config }] });
  assert.equal(injector.get(API_CONFIG), config);
  injector.destroy();
});
