import { Component } from '@angular/core';

@Component({
  selector: 'app-brand-mark',
  template: `<span class="mark" aria-hidden="true">e<sup>−</sup>m</span>`,
  styles: `
    .mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--mark-size, 2.5rem);
      height: var(--mark-size, 2.5rem);
      border-radius: 50%;
      border: 2px solid var(--accent);
      flex: none;
      color: inherit;
      font: italic 700 calc(var(--mark-size, 2.5rem) * 0.4)/1 var(--font-motto);
      letter-spacing: -0.02em;
      box-shadow: inset 0 0 0 3px var(--surface), inset 0 0 0 4.5px var(--primary);
    }
    sup {
      font-size: calc(var(--mark-size, 2.5rem) * 0.25);
      color: var(--primary);
      margin-inline: 1px;
    }
  `,
})
export class BrandMark {}
