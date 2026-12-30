import type { FlightInfoPayload } from '../models/flight-info';

// Keep the destination's calendar day and wall-clock time intact.
export function localArrival(date: Date, time: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    arrivalDate: [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-'),
    arrivalTime: pad(time.getHours()) + ':' + pad(time.getMinutes())
  };
}

export function payload(input: FlightInfoPayload): FlightInfoPayload {
  const comments = input.comments?.trim();
  return {
    airline: input.airline.trim(),
    flightNumber: input.flightNumber.trim(),
    arrivalDate: input.arrivalDate,
    arrivalTime: input.arrivalTime,
    numOfGuests: input.numOfGuests,
    ...(comments ? { comments } : {})
  };
}
