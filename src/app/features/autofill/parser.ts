export interface Match {
  flightNumber: string;
  route?: string;
  departure?: string; // YYYY-MM-DD or MM-DD when the year was omitted
  date?: string;
  time?: string;
}

// IATA BCBP fixed-width fields.
export function boardingPass(raw: string): Match[] {
  if (!/^M[1-4]/.test(raw)) return [];
  const result: Match[] = [];
  let pos = 30;
  for (let i = 0; i < Number(raw[1]); i++) {
    if (i) pos += 7; // Next leg's booking reference
    const leg = raw.slice(pos, pos + 30);
    const code = leg.slice(6, 9).trim();
    const number = leg.slice(9, 14).trim();
    if (!/^[A-Z]{6}/.test(leg) || !/^[A-Z0-9]{2,3}$/.test(code) ||
        !/^\d{1,5}[A-Z]?$/.test(number) || !/^\d{3}$/.test(leg.slice(14,17)) ||
        !/^[0-9A-F]{2}$/.test(leg.slice(28))) return [];
    result.push({ flightNumber: code + number.replace(/^0+(?=\d)/, ""), route: leg.slice(0,3) + ' → ' + leg.slice(3,6) });
    pos += 30 + parseInt(leg.slice(28), 16);
  }
  return result;
}

const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const monthName = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const calendar = new RegExp(String.raw`\b(?:20\d\d[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]20\d\d|(?:\d{1,2}(?:st|nd|rd|th)?[\s-]*MONTH|MONTH\.?[\s-]+\d{1,2}(?:st|nd|rd|th)?)[,\s-]*20\d\d)\b`.replaceAll('MONTH', monthName),'gi');

function localDay(value:string) {
  const parts = value.toLowerCase().match(/[a-z]{3,}|\d+/g)!;
  let [a,b,c] = parts.map(Number);
  if (Number.isNaN(a)) [a,b] = [b, months.indexOf(parts[0].slice(0,3))+1];
  else if (Number.isNaN(b)) b = months.indexOf(parts[1].slice(0,3))+1;
  else if (a >= 2000) [a,c] = [c,a];
  else if (b > 12) [a,b] = [b,a];
  else if (a <= 12 && a !== b) return; // Ambiguous day and month.
  const day = new Date(Date.UTC(c,b-1,a));
  if (day.getUTCMonth() === b-1 && day.getUTCDate() === a) return day.toISOString().slice(0,10);
}

function clockValues(text:string) {
  const times:string[] = [];
  const clock = /\b(\d{1,2})\s*[:：]\s*(\d\d)(?!\d)(?:\s*([ap])\.?\s*m\b\.?)?/gi;
  for (const [,h,m,period] of text.matchAll(clock)) {
    if (+m >= 60 || (period ? +h < 1 || +h > 12 : +h > 23)) continue;
    const hour = period ? +h % 12 + (/p/i.test(period) ? 12 : 0) : +h;
    times.push(String(hour).padStart(2,'0') + ':' + m);
  }
  return times;
}

function arrival(text:string, route?:string): Partial<Match> {
  const dates = new Set<string>();
  const times = new Set<string>();
  const labels = /\b(arr(?:ival|iv(?:e[sd]?|ing))?|sta|dep(?:art(?:s|ure|ing)?)?|std|boarding|gate|check-in|flight|duration|issued|layover|booking|baggage)\b/i;
  if (route && !/\b(?:arr(?:ival|iv(?:e[sd]?|ing))?|sta)\b/i.test(text)) {
    const [origin,destination] = route.split(' → ');
    const rows = text.split('\n');
    const to = rows.findIndex(row => row.trim().startsWith(destination + ' '));
    if (to > 0 && rows.slice(0,to).some(row => row.trim().startsWith(origin + ' '))) {
      text = 'Arrival ' + rows[to];
    }
  }
  const blocks = text.split(labels);
  for (let i=1; i<blocks.length; i+=2) {
    if (!/^(arr|sta)/i.test(blocks[i])) continue;
    const block = blocks[i+1].slice(0,150);
    const days = Array.from(block.matchAll(calendar), m => localDay(m[0]));
    const clocks = clockValues(block);
    const paired = i >= 3 && /^(dep|std)/i.test(blocks[i-2]) &&
      /^[\s:|/.-]*(?:date|time|date\s*&\s*time)?[\s:|/.-]*$/i.test(blocks[i-1]);
    if (paired) {
      if (days.length === 2 && days[1]) dates.add(days[1]);
      if (clocks.length === 2) times.add(clocks[1]);
      continue;
    }
    for (const day of days) if (day) dates.add(day);
    for (const time of clocks) times.add(time);
  }
  return {
    ...(dates.size === 1 && {date:[...dates][0]}),
    ...(times.size === 1 && {time:[...times][0]})
  };
}

function normalized(number:string) {
  return number.replace(/^(.{2})0+(?=\d)/,'$1');
}

function departure(text:string): Partial<Match> {
  const header = /\b(?:departure|departs?|departing|dep)\b/i.exec(text);
  if (!header) return {};
  const block = text.slice(header.index+header[0].length,header.index+100)
    .split(/\b(?:arr\w*|boarding|flight|sta|issued|return)\b/i)[0];
  const full = block.match(calendar);
  if (full) {
    const day = full.length === 1 && localDay(full[0]);
    return day ? {departure:day} : {};
  }
  const partial = /\b(?:([a-z]{3,9})\s+(\d{1,2})|(\d{1,2})\s*([a-z]{3,9}))\b/gi;
  for (const m of block.matchAll(partial)) {
    const name=m[1] ?? m[4];
    if (!new RegExp('^'+monthName+'$','i').test(name)) continue;
    const day=localDay((m[2] ?? m[3])+' '+name+' 2000');
    if (day) return {departure:day.slice(5)};
  }
  return {};
}

// OCR can interleave several columns between a printed FLT NO. and its value.
// Restrict unlabelled flight numbers and character corrections to named airlines.
function printedCarriers(text:string, directory:ReadonlyMap<string,string>) {
  const words = (s:string) => s.toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
  const page = ' ' + words(text) + ' ';
  const codes = new Set<string>();
  for (const [name,code] of directory) {
    if (code.length === 2 && page.includes(' ' + words(name) + ' ')) codes.add(code);
  }
  return codes;
}

function resolveCode(raw:string, codes:Set<string>) {
  const code = raw.toUpperCase();
  if (codes.has(code)) return code;
  const shape = (s:string) => s.replace(/[IL1]/g,'1').replace(/[O0]/g,'0');
  const possible = [...codes].filter(candidate => shape(candidate) === shape(code));
  return possible.length === 1 ? possible[0] : undefined;
}

export function ticket(raw:string, barcodes:string[] = [], directory:ReadonlyMap<string,string> = new Map()): Match[] {
  const text = raw.normalize('NFKC').replace(/[–—]/g,'-')
    .replace(/\b((?:arrival|arr|sta)(?:\s+time)?[\s:.]+)([01]\d|2[0-3])([0-5]\d)\s*(?:hrs?|h)\b/gi,'$1$2:$3')
    .replace(/\b(\d{1,2})\.(\d\d)\s*([ap]\.?m)\b/gi,'$1:$2 $3');
  const legs = barcodes.flatMap(boardingPass);
  const codes = printedCarriers(text,directory);
  const labels = [...text.matchAll(/\b(?:flight|flt)(?:\s*(?:number|no\.?))?[:#\s-]+([A-Z][A-Z0-9]|\d[A-Z])[\s-]*(\d{1,4}[A-Z]?)\b/gi)];
  if (!labels.length) {
    labels.push(...text.matchAll(/^[ \t]*[A-Za-z][A-Za-z .&'-]{1,45}[\t ]+[•·«»|:*—-][ \t]*([A-Z][A-Z0-9]|\d[A-Z])[ \t-]*(\d{1,4}[A-Z]?)[ \t]*$/gm));
  }
  if (!labels.length && codes.size) {
    for (const candidate of text.matchAll(/\b([A-Za-z0-9]{2})[ \t-]*(\d{1,4}[A-Za-z]?)\b/g)) {
      if (/[A-Za-z]/.test(candidate[1]) && resolveCode(candidate[1],codes)) labels.push(candidate);
    }
  }
  if (!labels.length && !legs.length && /\b(?:arriv\w*|arr|sta)\b/i.test(text)) {
    labels.push(...text.matchAll(/^[ \t]*([A-Z]{2}|\d[A-Z])[ -]?(\d{1,4}[A-Z]?)[ \t]*$/gm));
  }
  const parsed = labels.map((label,i) => ({
    flightNumber:(resolveCode(label[1],codes) ?? label[1].toUpperCase()) + label[2].toUpperCase(),
    ...arrival(labels.length === 1 ? text : text.slice(label.index!+label[0].length,labels[i+1]?.index))
  }));
  // The detachable stub often repeats the main pass. Keep distinct itineraries.
  const matches = [...new Map(parsed.map(m => [JSON.stringify(m),m])).values()];
  const hint = matches.length <= 1 && legs.length <= 1 ? departure(text) : {};
  if (!legs.length) return matches.map(match => ({...match,...hint}));
  return legs.map(leg => {
    const same = (m:Match) => normalized(m.flightNumber) === normalized(leg.flightNumber);
    if (legs.filter(same).length > 1) return leg;
    const printed = matches.filter(same);
    if (printed.length === 1) return {
      ...(matches.length === 1 && legs.length === 1 ? arrival(text,leg.route) : {}),
      ...printed[0], ...leg, ...hint
    };
    if (!matches.length && legs.length === 1) return {...leg,...hint,...arrival(text,leg.route)};
    return leg;
  });
}
