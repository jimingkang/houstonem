import { Component } from '@angular/core';
import { QuoteDialog } from './quote-dialog';

/** The floating "Get started" button, pinned to the bottom of the page; it opens the project inquiry form. */
@Component({
  selector: 'app-get-started',
  imports: [QuoteDialog],
  template: `
    <button type="button" class="btn btn-primary get-started" (click)="quote.open()">Get started <span aria-hidden="true">↗</span></button>
    <app-quote-dialog #quote />
  `,
  styles: `
    .get-started{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:50;gap:14px;padding:14px 28px;border-radius:999px;box-shadow:0 12px 30px rgba(0,0,0,.22)}
    @media(max-width:560px){.get-started{bottom:76px}}
  `,
})
export class GetStarted {}
