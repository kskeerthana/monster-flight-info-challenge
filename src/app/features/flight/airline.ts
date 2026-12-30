import { Component, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

const mainAirlines = [
  'Aer Lingus', 'Aeromexico', 'Air Canada', 'Air China', 'Air France', 'Air India',
  'Air New Zealand', 'AirAsia', 'Alaska Airlines', 'Allegiant Air', 'All Nippon Airways',
  'American Airlines', 'Austrian Airlines', 'Avianca', 'British Airways', 'Cathay Pacific',
  'China Airlines', 'China Eastern Airlines', 'China Southern Airlines', 'Copa Airlines',
  'Delta Air Lines', 'easyJet', 'Emirates', 'Ethiopian Airlines', 'Etihad Airways',
  'EVA Air', 'Finnair', 'Frontier Airlines', 'Hawaiian Airlines', 'Iberia', 'Icelandair',
  'IndiGo', 'Japan Airlines', 'JetBlue', 'KLM', 'Korean Air', 'LATAM Airlines',
  'Lufthansa', 'Malaysia Airlines', 'Philippine Airlines', 'Qantas', 'Qatar Airways',
  'Ryanair', 'Scandinavian Airlines', 'Singapore Airlines', 'Southwest Airlines',
  'Spirit Airlines', 'Sun Country Airlines', 'Swiss International Air Lines',
  'TAP Air Portugal', 'Thai Airways', 'Turkish Airlines', 'United Airlines',
  'Virgin Atlantic', 'Virgin Australia', 'Vueling', 'WestJet', 'Wizz Air'
];

// Include the passenger-facing brands as well as the operating airlines.
const usCarriersAndBrands = [
  'Advanced Air', 'Aero', 'Air Excursions', 'Air Flamenco',
  'Air New England', 'Air Unlimited', 'Air Wisconsin', 'Airgate Aviation',
  'Alaska Seaplanes', 'Aleutian Airways', 'American Eagle', 'Arctic Legacy Aviation', 'Avelo Airlines',
  'Aztec Airways', 'Bering Air', 'Block Island Airlines', 'Boutique Air', 'Breeze Airways',
  'Cape Air', 'CommuteAir', 'Contour Airlines', 'Delta Connection', 'Denver Air Connection',
  'Endeavor Air', 'Envoy Air', 'Everts Air', 'Fly The Whale',
  'Gem Air', 'GoJet Airlines', 'Grand Canyon Airlines', 'Grand Canyon Scenic Airlines',
  'Grant Aviation', 'Griffing Flying Service', 'Horizon Air', 'Island Airways',
  'Island Air Service', 'JSX', 'Kenai Aviation', 'Kenmore Air', 'Kenmore Air Express',
  'Key Lime Air', 'Lānaʻi Air', 'Makers Air', 'Mesa Airlines',
  'Micronesia Air Connection Services', 'Mokulele Airlines', 'Nantucket Airlines',
  'New England Airlines', 'Northwest Sky Ferry', 'Pacific Air Charters',
  'Penobscot Island Air', 'Piedmont Airlines', 'Prinair', 'PSA Airlines',
  'Reeve Air Alaska', 'Reliant Air', 'Republic Airways', 'San Juan Airlines',
  'Seaflight', 'Servant Air', 'SkyWest Airlines', 'SkyWest Charter',
  'Southern Airways Express', 'Star Marianas Air', 'Surf Air', 'Taos Air', 'Tanana Air Service', 'Taquan Air',
  'Tradewind Aviation', 'Tropic Ocean Airways', 'United Express', 'Utah Airways',
  'Vieques Air Link', "Warbelow's Air Ventures", 'West Isle Air', 'Wright Air Service'
];

const airlines = [...mainAirlines, ...usCarriersAndBrands].sort((a, b) => a.localeCompare(b, 'en'));

function searchKey(value: string) {
  return value.normalize('NFD').replace(/[\p{M}ʻ’']/gu, '').trim().toLowerCase();
}

@Component({
  selector: 'app-airline',
  imports: [ReactiveFormsModule],
  template: `
    <label for="airline">Airline</label>
    <input #field id="airline" role="combobox" [formControl]="control()" required
      autocomplete="off" placeholder="Type or select an airline" aria-autocomplete="list"
      [attr.aria-expanded]="open()" [attr.aria-controls]="open() ? 'airlines' : null"
      [attr.aria-activedescendant]="open() && active() >= 0 ? 'airline-' + active() : null"
      (input)="show(field.value)" (click)="show(field.value)" (blur)="open.set(false)"
      (keydown)="navigate($event)">
    <button class="link" type="button" aria-label="Browse all airlines" tabindex="-1"
      [attr.aria-expanded]="open()" (mousedown)="$event.preventDefault()"
      (click)="field.focus(); open() && !query() ? open.set(false) : show('')">⌄</button>
    @if (open()) {
      <ul id="airlines" role="listbox" aria-label="Airlines" (mousedown)="$event.preventDefault()">
        @for (name of matches(); track name; let i = $index) {
          <li role="option" [id]="'airline-' + i" [attr.aria-selected]="active() === i"
            (click)="select(name)">{{name}}</li>
        } @empty {
          <li role="presentation">You can use the name you typed.</li>
        }
      </ul>
    }
    @if (control().touched && control().invalid) { <em>Enter an airline.</em> }
  `,
  styles: `
    :host { display:block; position:relative; min-width:0; align-self:start }
    input { padding-right:42px }
    button.link { position:absolute; right:0; top:27px; width:44px; height:48px; font-size:22px }
    ul { position:absolute; z-index:2; width:100%; margin:4px 0; padding:4px; list-style:none;
      background:var(--field); border:1px solid var(--line); border-radius:10px; max-height:220px;
      overflow:auto; box-shadow:0 10px 30px #112f4920 }
    li { padding:9px; font-size:15px; border-radius:6px }
    [role=option] { cursor:pointer }
    [role=option]:hover, [aria-selected=true] { background:var(--mat-sys-secondary-container); color:var(--accent) }
  `
})
export class Airline {
  control = input.required<FormControl<string>>();
  open = signal(false);
  active = signal(-1);
  query = signal('');
  matches = computed(() => airlines.filter(name => searchKey(name).includes(this.query())));

  show(value: string) {
    this.query.set(searchKey(value));
    this.active.set(-1);
    this.open.set(true);
    document.getElementById('airlines')?.scrollTo(0, 0);
  }

  select(name: string) {
    this.control().setValue(name);
    this.control().markAsDirty();
    this.open.set(false);
  }

  navigate(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'Escape') this.open.set(false);
    if (event.key === 'Enter' && this.open() && this.active() >= 0) {
      event.preventDefault();
      this.select(this.matches()[this.active()]);
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!this.open()) this.show('');
    const count = this.matches().length;
    if (!count) return;
    const down = event.key === 'ArrowDown';
    const index = this.active() < 0 ? (down ? 0 : count - 1)
      : (this.active() + (down ? 1 : -1) + count) % count;
    this.active.set(index);
    requestAnimationFrame(() => document.getElementById('airline-' + index)?.scrollIntoView({block:'nearest'}));
  }
}
