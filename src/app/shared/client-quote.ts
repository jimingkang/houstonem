import { Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CUSTOMER_VOICE } from '../data/customer-voice';

/**
 * Which Customer Voice quote (index into CUSTOMER_VOICE) each service page shows,
 * matched to the kind of work the client wrote about where one fits.
 */
export const SERVICE_QUOTE: Record<string, number> = {
  sem: 10, eds: 0, 'failure-analysis': 4, corrosion: 8, coatings: 5, 'pdc-analysis': 6,
  'particle-analysis': 7, contamination: 1, 'core-samples': 9, metallography: 11,
  'microstructural-analysis': 3, microhardness: 6, xrd: 2, 'gold-sputtering': 0,
  'micro-ftir': 2, 'elemental-mapping': 7, 'combined-characterization': 10,
};

/**
 * One client quote from the Customer Voice board as a one-line strip inside a page's
 * content: label, the quote cut to one line, role and a link. It wraps only on narrow screens.
 * Set [wrapped]="false" when the page already provides the container.
 */
@Component({
  selector: 'app-client-quote',
  imports: [RouterLink, NgTemplateOutlet],
  template: `
    @if (voice(); as v) {
      @if (wrapped()) {
        <section class="container wrap"><ng-container *ngTemplateOutlet="strip; context: { $implicit: v }" /></section>
      } @else {
        <ng-container *ngTemplateOutlet="strip; context: { $implicit: v }" />
      }
    }
    <ng-template #strip let-v>
      <aside class="voice" aria-label="Client feedback">
        <span class="label">Client feedback</span>
        <q class="text" [attr.title]="v.quote">{{ short() }}</q>
        <span class="who" [attr.title]="v.role">— {{ v.role }}</span>
        <a routerLink="/feedback" class="more">More client voices →</a>
      </aside>
    </ng-template>
  `,
  styles: `
    :host { display: block; }
    .wrap { padding-block: 1.25rem; }
    .voice {
      display: flex; align-items: baseline; gap: .4rem 1rem; max-width: 72rem; margin-inline: auto; padding: .6rem 1rem;
      background: var(--surface); border: 1px solid var(--line); border-left: 4px solid var(--accent); border-radius: var(--radius);
      font-size: .9rem; line-height: 1.4; white-space: nowrap;
    }
    .label { font: 600 .68rem/1 var(--font-mono, monospace); letter-spacing: .08em; text-transform: uppercase; color: var(--primary); flex: none; }
    .text { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-style: italic; color: var(--ink); }
    .who { flex: 0 0 auto; max-width: 26rem; overflow: hidden; text-overflow: ellipsis; font-size: .82rem; font-weight: 600; color: var(--muted); }
    .more { flex: none; font-size: .82rem; font-weight: 600; color: var(--primary); text-decoration: none; }
    .more:hover { text-decoration: underline; }
    @media (max-width: 760px) {
      .voice { flex-wrap: wrap; white-space: normal; }
      .text { flex-basis: 100%; order: 1; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
      .who { order: 2; flex-basis: 100%; }
      .more { order: 3; }
    }
  `,
})
export class ClientQuote {
  /** Index into CUSTOMER_VOICE. */
  readonly index = input.required<number>();
  readonly wrapped = input(true);
  protected readonly voice = computed(() => CUSTOMER_VOICE[this.index()] ?? CUSTOMER_VOICE[0]);
  protected readonly short = computed(() => this.voice().quote.replace(/\s*\n\s*/g, ' '));
}
