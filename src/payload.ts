export interface FlightInfoPayload {
  airline: string;
  arrivalDate: string;
  arrivalTime: string;
  flightNumber: string;
  numOfGuests: number;
  comments?: string;
}

export const endpoint = 'https://us-central1-crm-sdk.cloudfunctions.net/flightInfoChallenge';
export const headers = {
  candidate: 'Keerthana Srinivasan'
};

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
