import test from 'node:test';
import assert from 'node:assert/strict';
import { boardingPass, ticket } from '../src/app/features/autofill/parser.ts';

import { carrierCodes } from '../src/app/features/flight/carriers.ts';

const leg = 'ABC123 JFKSEADL 0042 123Y001A00001100';
const pass = 'M1' + 'SAMPLE/USER'.padEnd(20) + 'E' + leg;

test('reads BCBP without copying personal data or departure day', () => {
  assert.deepEqual(boardingPass(pass), [{route:'JFK → SEA',flightNumber:'DL42'}]);
});
test('skips variable fields between segments', () => {
  const multi = pass.replace('M1','M2').slice(0,-2)+'03XYZ'+leg.replace('JFKSEA','SEASFO');
  assert.deepEqual(boardingPass(multi).map(m => m.route),['JFK → SEA','SEA → SFO']);
});
test('ignores links and malformed codes', () => {
  for (const data of ['https://example.org', pass.slice(0,40), 'M1']) assert.deepEqual(boardingPass(data), []);
});
test('ignores departure values and invalid calendar dates', () => {
  assert.deepEqual(ticket('Flight DL 42 Departure 2027-05-01 19:10 Arrival date 2027-02-30'),[{flightNumber:'DL42',departure:'2027-05-01'}]);
});
test('reads destination date and local time', () => {
  assert.deepEqual(ticket('Flight: DL 42 Arrival: 2027-05-02 1:05 PM'),
    [{flightNumber:'DL42',date:'2027-05-02',time:'13:05'}]);
});

test('keeps overnight arrivals separate from departure and boarding', () => {
  assert.deepEqual(ticket('Flt No. BA-17 Departure Dec 31, 2027 23:30 ARR. LHR\n1 Jan 2028 7:05 a.m. Boarding 22:50'),
    [{flightNumber:'BA17',departure:'2027-12-31',date:'2028-01-01',time:'07:05'}]);
});
test('recognizes local dates and times in either order', () => {
  for (const day of ['February 29th, 2028','29FEB2028','29-Feb-2028','2028/02/29','29/02/2028','02/29/2028']) {
    assert.deepEqual(ticket('Flight AA21 Arrives 12:07AM '+day),
      [{flightNumber:'AA21',date:'2028-02-29',time:'00:07'}], day);
  }
});
test('leaves ambiguous, incomplete and conflicting values for review', () => {
  for (const detail of ['03/04/2027','29 February 2027','Dec 31','24:00','13:05 PM','12:00 or 13:00','2027-02-01 2027-02-02']) {
    assert.deepEqual(ticket('Flight AA21 Arrival '+detail),[{flightNumber:'AA21'}],detail);
  }
});
test('keeps each connecting flight with its own destination time', () => {
  assert.deepEqual(ticket('Flight DL42 ARR 12:00 pm 2 May 2027 Flight AS 220 Dep 14:20 Arrival 17:50'),[
    {flightNumber:'DL42',date:'2027-05-02',time:'12:00'},
    {flightNumber:'AS220',time:'17:50'}
  ]);
});
test('combines barcode and matching printed flight even with different padding', () => {
  assert.deepEqual(ticket('Flight DL42 STA 19:10 15 Sep 2027',[pass]),
    [{flightNumber:'DL42',route:'JFK → SEA',date:'2027-09-15',time:'19:10'}]);
  assert.deepEqual(ticket('Flight DL43 STA 19:10 15 Sep 2027',[pass]),boardingPass(pass));
});

test('reads the arrival column of a two-column overnight itinerary', () => {
  assert.deepEqual(ticket('DL 245\nDeparture | Arrival\n31 Dec 2027   1 Jan 2028\n22:20   07:05'),
    [{flightNumber:'DL245',date:'2028-01-01',time:'07:05'}]);
  assert.deepEqual(ticket('Flight DL245 Departure Arrival 31 Dec 2027 22:20'),[{flightNumber:'DL245'}]);
});
test('matches separate airport rows to the destination in a barcode', () => {
  assert.deepEqual(ticket('JFK 14 Mar 2027 21:55\nSEA 15 Mar 2027 00:35',[pass]),
    [{flightNumber:'DL42',route:'JFK → SEA',date:'2027-03-15',time:'00:35'}]);
});
test('supports arriving, compact clock labels and dotted AM/PM times', () => {
  assert.deepEqual(ticket('Flight BA22 Arriving 15 March 2027 7.50 p.m.'),
    [{flightNumber:'BA22',date:'2027-03-15',time:'19:50'}]);
  assert.deepEqual(ticket('Flight DL42 Arrival time: 0715 hrs'),[{flightNumber:'DL42',time:'07:15'}]);
});

test('wallet headings and padded barcode numbers agree without guessing an arrival or year', () => {
  const raw = pass.replace('DL 0042','B6 0608').replace('JFKSEA','LASFLL');
  const text = 'JetBlue « B6 608\nDeparture Gate\nDec 27 D1';
  assert.deepEqual(ticket(text),[{flightNumber:'B6608',departure:'12-27'}]);
  assert.deepEqual(ticket(text,[raw]),[{flightNumber:'B6608',route:'LAS → FLL',departure:'12-27'}]);
});

test('interleaved boarding-pass columns and repeated stubs produce one flight', () => {
  const text = 'AIR INDIA ECONOMY\nBOM TO IDR Al1891\nFLT NO.    GATE    BOARDING\nSEAT  AI1891  07:10';
  assert.deepEqual(ticket(text,[],carrierCodes), [{flightNumber:'AI1891'}]);
});
test('corrects OCR only for an airline printed on the ticket', () => {
  assert.deepEqual(ticket('Air India\nAl1891',[],carrierCodes),[{flightNumber:'AI1891'}]);
  assert.deepEqual(ticket('Al1891',[],carrierCodes),[]);
  assert.deepEqual(ticket('Air India\nSEAT 20F\nGATE 41A\nETK 123456789',[],carrierCodes),[]);
  assert.deepEqual(ticket('United Airlines\nUA 234',[],carrierCodes),[{flightNumber:'UA234'}]);
});
test('keeps distinct arrival dates for a repeated flight number', () => {
  const text = 'Flight AI1891 Arrival 2027-01-15 Flight AI1891 Arrival 2027-02-13';
  assert.deepEqual(ticket(text,[],carrierCodes).map(m=>m.date),['2027-01-15','2027-02-13']);
});
