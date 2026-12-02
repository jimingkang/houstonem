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
      border: 2px solid var(--primary);
      flex: none;
      color: inherit;
      font: 600 calc(var(--mark-size, 2.5rem) * 0.375)/1 var(--font-mono);
      letter-spacing: -0.04em;
      box-shadow: inset 0 0 0 3px var(--surface), inset 0 0 0 4px var(--accent);
    }
    sup {
      font-size: calc(var(--mark-size, 2.5rem) * 0.25);
      color: var(--primary);
      margin-inline: 1px;
    }
  `,
})
export class BrandMark {}
