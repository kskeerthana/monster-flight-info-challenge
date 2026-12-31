import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { scheduledArrival, validQuery } from './arrival.mjs';

const key = defineSecret('AVIATIONSTACK_KEY');
export const flightSchedule = onCall({secrets:[key],maxInstances:2}, async ({auth,data}) => {
  if (!auth) throw new HttpsError('unauthenticated','Sign in to check a schedule.');
  if (!validQuery(data)) throw new HttpsError('invalid-argument','Check flight details.');
  const url = new URL('https://api.aviationstack.com/v1/flights');
  url.search = new URLSearchParams({
    access_key:key.value(), flight_iata:data.flight, flight_date:data.departure,
    dep_iata:data.origin, arr_iata:data.destination
  }).toString();
  try {
    const response = await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error'});
    if (!response.ok) throw new Error();
    const body = await response.json();
    if (!Array.isArray(body.data)) throw new Error();
    return scheduledArrival(body.data,data);
  } catch {
    throw new HttpsError('unavailable','Schedule unavailable.');
  }
});
