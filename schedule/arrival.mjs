export function validQuery(data) {
  if (!data || !['flight','origin','destination','departure'].every(k => typeof data[k] === 'string')) return false;
  const {flight, origin, destination, departure} = data;
  const day = new Date(departure);
  return /^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(flight) && /^[A-Z]{3}$/.test(origin) &&
    /^[A-Z]{3}$/.test(destination) && /^20\d\d-\d\d-\d\d$/.test(departure) &&
    Number.isFinite(+day) && day.toISOString().startsWith(departure);
}

export function scheduledArrival(rows, query) {
  const matches = rows.filter(row =>
    row.flight?.iata === query.flight && row.flight_date === query.departure &&
    row.departure?.iata === query.origin && row.arrival?.iata === query.destination &&
    row.flight_status !== 'cancelled' && row.flight_status !== 'diverted');
  if (matches.length !== 1) return null;
  const {scheduled, timezone} = matches[0].arrival;
  if (!timezone || !/(?:Z|[+-]\d\d:\d\d)$/.test(scheduled)) return null;
  const instant = new Date(scheduled);
  if (!Number.isFinite(+instant)) return null;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  }).formatToParts(instant);
  const {year,month,day,hour,minute} = Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return {date:year+'-'+month+'-'+day,time:hour+':'+minute};
}
