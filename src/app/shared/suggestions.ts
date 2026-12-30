import { Component, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

function searchKey(value: string) {
  return value.normalize('NFD').replace(/[\p{M}ʻ’']/gu, '').trim().toLowerCase();
}

@Component({
  selector: 'app-suggestions',
  imports: [ReactiveFormsModule],
  template: `
    <label [for]="fieldId()">{{label()}}</label>
    <input #field [id]="fieldId()" role="combobox" [formControl]="control()" required
      autocomplete="off" [placeholder]="placeholder()" aria-autocomplete="list"
      [attr.aria-expanded]="open()" [attr.aria-controls]="open() ? fieldId() + '-list' : null"
      [attr.aria-activedescendant]="open() && active() >= 0 ? fieldId() + '-' + active() : null"
      (input)="show(field.value)" (click)="show(field.value)" (blur)="open.set(false)"
      (keydown)="navigate($event)">
    <button class="link" type="button" [attr.aria-label]="browse()" tabindex="-1"
      [attr.aria-expanded]="open()" (mousedown)="$event.preventDefault()"
      (click)="field.focus(); open() && !query() ? open.set(false) : show('')">⌄</button>
    @if (open()) {
      <ul [id]="fieldId() + '-list'" role="listbox" [attr.aria-label]="label()" (scroll)="scroll($event)"  (mousedown)="$event.preventDefault()">
        @for (name of matches().slice(0, limit()); track name; let i = $index) {
          <li role="option" [id]="fieldId() + '-' + i" [attr.aria-selected]="active() === i"
            (click)="select(name)">{{name}}</li>
        } @empty {
          <li role="presentation">{{empty()}}</li>
        }
      </ul>
    }
    @if (control().touched && control().invalid) { <em>{{error()}}</em> }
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
export class Suggestions {
  fieldId = input.required<string>();
  label = input.required<string>();
  placeholder = input.required<string>();
  browse = input.required<string>();
  empty = input.required<string>();
  error = input.required<string>();
  options = input.required<string[]>();
  limit = signal(150);
  control = input.required<FormControl<string>>();
  open = signal(false);
  active = signal(-1);
  query = signal('');
  matches = computed(() => {
    const query = this.query().replace(/\s/g, '');
    return query ? this.options().filter(name => searchKey(name).replace(/\s/g, '').includes(query)) : this.options();
  });

  scroll(event: Event) {
    const list = event.target as HTMLElement;
    if (list.scrollTop + list.clientHeight >= list.scrollHeight - 80 && this.limit() < this.matches().length) {
      this.limit.update(n => n + 80);
    }
  }

  show(value: string) {
    this.limit.set(150);
    this.query.set(searchKey(value));
    this.active.set(-1);
    this.open.set(true);
    document.getElementById(this.fieldId() + '-list')?.scrollTo(0, 0);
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
    this.limit.update(n => Math.max(n, index + 1));
    this.active.set(index);
    requestAnimationFrame(() => document.getElementById(this.fieldId() + '-' + index)?.scrollIntoView({block:'nearest'}));
  }
}
