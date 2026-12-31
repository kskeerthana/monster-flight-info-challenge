import { Component, computed, ElementRef, OnDestroy, output, signal, viewChild } from '@angular/core';
import { airlines, airlineCode } from '../flight/carriers';
import { boardingPass, type Match } from './parser';
import { scanner, documentMatches } from './reader';

export type Choice = Match & { airline?:string; scheduled?:boolean };

@Component({
  selector:'app-autofill',
  host: {'(document:visibilitychange)': 'onVisibility()', '(window:pagehide)': 'cancel()'},
  template: `
    <input hidden #file type="file" accept="image/png,image/jpeg,application/pdf"
      (change)="upload(file.files?.[0]); file.value=''">
    <input hidden #photo type="file" accept="image/*" capture="environment"
      (change)="upload(photo.files?.[0]); photo.value=''">
    <div class="box" (dragover)="$event.preventDefault()" (drop)="drop($event)">
      <b>Smart autofill</b>
      <video #video muted playsinline [hidden]="!camera()" aria-label="Boarding pass camera"></video>
      @if (choices().length) {
        <p>Choose a flight to replace the fields shown. Check the arrival details before submitting.</p>
        @if (incomplete()) {
          <p>Missing arrival details? Upload an itinerary showing the arrival date and time, or enter them below.</p>
        }
        @for (item of choices(); track $index) {
          @if (item.departure) {
            <p>Departure · {{departureLabel(item.departure)}}</p>
          }
          <button type="button" (click)="apply.emit(item); cancel()">
            Use {{item.airline}} {{item.flightNumber}} {{item.route}}
            <span>{{item.scheduled ? "Scheduled arrival" : "Arrival"}} · {{item.date || 'Date not found'}} · {{item.time || 'Time not found'}}</span>
          </button>
          @if (scheduleEnabled && item.route && (!item.date || !item.time)) {
            <details>
              <summary>Find scheduled arrival for {{item.flightNumber}}</summary>
              <label>Confirm departure date, including year
                <input #day type="date" [value]="item.departure?.length === 10 ? item.departure : ''" required>
              </label>
              <p>Only the flight number, route and departure date will be shared with Aviationstack.</p>
              <button type="button" [disabled]="working()" (click)="lookup(item,day.value)">Check schedule</button>
            </details>
          }
        }
      }
      <p aria-live="polite">{{message()}}</p>
      <div class="buttons">
        @if (working() || choices().length) {
          <button type="button" (click)="cancel()">Cancel</button>
        } @else {
          <button type="button" [attr.aria-expanded]="showModes()" aria-controls="scan-modes"
            (click)="showModes.set(!showModes())">Scan pass</button>
        }
        <button type="button" (click)="showModes.set(false); file.click()">Upload ticket/boarding pass</button>
      </div>
      <div id="scan-modes" [hidden]="!showModes()" role="group" aria-label="Scan options">
        <button type="button" (click)="scan()">Scan barcode
          <span>Read the airline and flight number</span>
        </button>
        <button type="button" (click)="photo.click()">Capture ticket
          <span>Photograph the full ticket for arrival details</span>
        </button>
      </div>
      <p>Drop a JPG, PNG or PDF here · 10 MB max · First 3 pages · Processed on this device</p>
    </div>`,
  styles: [`
    .box {border:1px dashed var(--line);background:var(--field);padding:16px;border-radius:14px;margin-bottom:22px}
    .buttons {display:grid;grid-template-columns:2fr 3fr;gap:10px}
    .buttons button {min-width:0;overflow-wrap:anywhere}
    button {margin:8px 0 0;padding:10px 6px;font-size:14px}
    .buttons button:last-child {background:transparent;color:var(--accent);border:1px solid var(--accent)}
    p {font-size:13px;margin:8px 0 0}
    span {display:block;font-size:13px;font-weight:400}
    input[type="file"][hidden] {display:none}
    #scan-modes button {text-align:left;background:transparent;color:var(--accent);border:1px solid var(--line);padding-inline:12px}
    #scan-modes span {color:var(--muted)}
    summary {cursor:pointer;color:var(--accent);padding:10px 0}
    p:empty {display:none}
    video {width:100%;max-height:40vh;margin-top:10px;background:#102636;border-radius:10px}
  `]
})
export class Autofill implements OnDestroy {
  apply = output<Choice>();
  choices = signal<Choice[]>([]);
  incomplete = computed(() => this.choices().some(item => !item.date || !item.time));
  message = signal('');
  showModes = signal(false);
  camera = signal(false);
  working = signal(false);
  video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private stream?: MediaStream;
  private operation?: AbortController;

  readonly scheduleEnabled = document.querySelector('meta[name="flight-schedule"]')?.getAttribute('content') === 'enabled';

  departureLabel(day:string) {
    if (day.length === 10) return day;
    const date = new Date('2000-' + day + 'T12:00:00');
    return date.toLocaleDateString('en-US',{month:'long',day:'numeric'}) + ' (year missing)';
  }

  async lookup(item:Choice, departure:string) {
    if (this.working() || !item.route) return;
    if (!departure || (item.departure && !departure.endsWith(item.departure))) {
      this.message.set('Choose a departure date matching the ticket.');
      return;
    }
    const [origin,destination] = item.route.split(' → ');
    const operation = this.operation = new AbortController();
    this.working.set(true);
    this.message.set('Checking schedule…');
    try {
      const {getFunctions, httpsCallable} = await import('firebase/functions');
      if (operation.signal.aborted) return;
      const query = {flight:item.flightNumber, origin, destination, departure};
      const request = httpsCallable<typeof query, {date:string;time:string}|null>(
        getFunctions(), 'flightSchedule', {timeout:12000});
      const {data} = await request(query);
      if (operation.signal.aborted) return;
      if (!data || (item.date && data.date !== item.date) || (item.time && data.time !== item.time)) {
        this.message.set('No matching schedule. Please verify the arrival details manually.');
        return;
      }
      this.choices.update(list => list.map(row => row === item ? {...row,...data,departure,scheduled:true} : row));
      this.message.set('Review the scheduled arrival before selecting your flight.');
    } catch {
      if (!operation.signal.aborted) this.message.set('Schedule unavailable. You can still enter arrival details manually.');
    } finally {
      if (!operation.signal.aborted) this.working.set(false);
    }
  }

  private start() {
    this.cancel();
    this.working.set(true);
    this.operation = new AbortController();
    return this.operation.signal;
  }

  cancel() {
    this.showModes.set(false);
    this.operation?.abort();
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = undefined;
    if (this.camera()) this.video().nativeElement.srcObject = null;
    this.working.set(false);
    this.camera.set(false);
    this.message.set('');
    this.choices.set([]);
  }

  ngOnDestroy() {
    this.operation?.abort();
    this.stream?.getTracks().forEach(track => track.stop());
  }
  onVisibility() { if (document.hidden && this.camera()) this.cancel(); }

  private finish(matches:Match[]) {
    this.cancel();
    this.choices.set(matches.map(item => ({
      ...item, airline:airlines.find(name => airlineCode(name) === item.flightNumber.slice(0,2) && /^\d/.test(item.flightNumber.slice(2)))
    })));
    if (!matches.length) this.message.set('No flight recognized. Try a clearer ticket or enter details below.');
  }

  async scan() {
    const signal = this.start();
    this.camera.set(true);
    this.message.set('Allow camera access and center the entire barcode.');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});
      if (signal.aborted) return stream.getTracks().forEach(track => track.stop());
      this.stream = stream;
      const video = this.video().nativeElement;
      video.srcObject = stream;
      await video.play();
      const read = await scanner();
      const until = Date.now() + 30000;
      while (!signal.aborted && Date.now() < until) {
        const codes = await read(video);
        if (signal.aborted) return;
        const matches = codes.flatMap(boardingPass);
        if (matches.length) return this.finish(matches);
        if (codes.length) this.message.set('That code was not recognized. Try the airline boarding pass barcode.');
        await new Promise(resolve => setTimeout(resolve,250));
      }
      if (!signal.aborted) this.finish([]);
    } catch {
      if (signal.aborted) return;
      this.cancel();
      this.message.set('Camera scan unavailable. Check camera permission or upload a screenshot.');
    }
  }

  drop(event:DragEvent) {
    event.preventDefault();
    void this.upload(event.dataTransfer?.files[0]);
  }

  async upload(file?:File) {
    if (!file) return;
    const signal = this.start();
    this.message.set('Reading ticket…');
    try {
      const matches = await documentMatches(file, signal);
      if (!signal.aborted) this.finish(matches);
    } catch {
      if (signal.aborted) return;
      this.cancel();
      this.message.set('Couldn’t read this file. Try an unlocked PDF, PNG or JPG up to 10 MB.');
    }
  }
}
