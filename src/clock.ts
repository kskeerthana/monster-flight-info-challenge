import { Component, input } from '@angular/core';
import { FormControl } from '@angular/forms';

@Component({
  selector: 'app-clock',
  templateUrl: './clock.html',
  styleUrl: './clock.scss'
})
export class Clock {
  control = input.required<FormControl<string>>();
  hour = '12';
  minute = '00';
  pm = false;
  minutes = false;
  ticks = Array.from({length: 12}, (_, i) => ({
    hour: String(i || 12),
    minute: String(i * 5).padStart(2, '0'),
    x: 50 + 40 * Math.sin(i * Math.PI / 6),
    y: 50 - 40 * Math.cos(i * Math.PI / 6)
  }));

  get display() {
    if (!this.control().value) return 'Select time';
    const [h, m] = this.control().value.split(':');
    return (+h % 12 || 12) + ':' + m + (+h >= 12 ? ' PM' : ' AM');
  }

  prepare(event: Event, trigger: HTMLElement, panel: HTMLElement) {
    if ((event as ToggleEvent).newState === 'closed') {
      this.control().markAsTouched();
      return;
    }
    const [h, m] = (this.control().value || '12:00').split(':');
    this.hour = String(+h % 12 || 12);
    this.minute = m;
    this.pm = +h >= 12;
    this.minutes = false;
    requestAnimationFrame(() => {
      panel.scrollTop = 0;
      this.position(trigger, panel);
    });
  }

  position(trigger: HTMLElement, panel: HTMLElement) {
    if (!panel.matches(':popover-open')) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const below = window.innerHeight - rect.bottom - 2 * gap;
    const above = rect.top - 2 * gap;
    const flip = below < panel.scrollHeight + 2 && above > below;
    panel.style.maxHeight = Math.max(0, flip ? above : below) + 'px';
    panel.style.top = (flip ? rect.top - panel.offsetHeight - gap : rect.bottom + gap) + 'px';
    panel.style.left = Math.max(gap, Math.min(rect.left, window.innerWidth - panel.offsetWidth - gap)) + 'px';
  }

  get valid() {
    return /^(0?[1-9]|1[012])$/.test(this.hour) && /^[0-5]?\d$/.test(this.minute);
  }

  get angle() {
    return this.minutes ? +this.minute * 6 : +this.hour * 30;
  }

  choose(tick: typeof this.ticks[number]) {
    if (this.minutes) this.minute = tick.minute;
    else {
      this.hour = tick.hour;
      this.minutes = true;
    }
  }

  save(dialog: HTMLElement) {
    if (!this.valid) return;
    const hours = +this.hour % 12 + (this.pm ? 12 : 0);
    this.control().setValue(String(hours).padStart(2, '0') + ':' + this.minute.padStart(2, '0'));
    this.control().markAsDirty();
    dialog.hidePopover();
  }
}
