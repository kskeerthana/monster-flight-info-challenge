import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scheduledArrival,validQuery} from '../schedule/arrival.mjs';

const query = {flight:'B6608',origin:'LAS',destination:'FLL',departure:'2026-12-27'};
const row = {flight:{iata:'B6608'},departure:{iata:'LAS'},flight_date:query.departure,
  arrival:{iata:'FLL',timezone:'America/New_York',scheduled:'2026-12-28T05:20:00Z'}};

test('schedule requires a full valid departure date',()=>{
  assert.ok(validQuery(query));
  for (const departure of ['12-27','2027-02-29','']) assert.ok(!validQuery({...query,departure}));
});
test('converts a synthetic overnight arrival to local time',()=>{
  assert.deepEqual(scheduledArrival([row],query),{date:'2026-12-28',time:'00:20'});
});
test('rejects cancelled, ambiguous and unrelated flights',()=>{
  assert.equal(scheduledArrival([row,row],query),null);
  assert.equal(scheduledArrival([{...row,flight_status:'cancelled'}],query),null);
  assert.equal(scheduledArrival([row],{...query,destination:'JFK'}),null);
});
