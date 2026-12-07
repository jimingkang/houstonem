import { Component } from '@angular/core';

/** Houston e⁻m logo (logo.fw.png, 90×69). Sits on a light chip so it also reads on the dark footer. */
@Component({
  selector: 'app-brand-mark',
  template: `<img class="mark" src="/images/logo.png" alt="" width="90" height="69" aria-hidden="true" />`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
    .mark {
      display: block;
      height: var(--mark-size, 2.5rem);
      width: auto;
      box-sizing: content-box;
      padding: 2px 4px;
      background: #fff;
      border-radius: 6px;
    }
  `,
})
export class BrandMark {}
