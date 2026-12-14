import { Component, computed, input } from '@angular/core';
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

/** One client quote from the Customer Voice board, placed inside a page's content. */
@Component({
  selector: 'app-client-quote',
  imports: [RouterLink],
  template: `
    @if (voice(); as v) {
      <section class="container wrap">
        <aside class="voice" aria-label="Client feedback">
          <span class="eyebrow">Client feedback</span>
          <blockquote><p>{{ v.quote }}</p></blockquote>
          <p class="who">— {{ v.role }}</p>
          <a routerLink="/feedback" class="more">More client voices →</a>
        </aside>
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .wrap { padding-block: 2rem; }
    .voice { display: grid; gap: .6rem; max-width: 56rem; margin-inline: auto; padding: 1.5rem 1.6rem; background: var(--surface); border: 1px solid var(--line); border-left: 4px solid var(--accent); border-radius: var(--radius); }
    blockquote { margin: 0; font-size: 1.1rem; line-height: 1.55; font-style: italic; color: var(--ink); }
    blockquote p { margin: 0; white-space: pre-line; }
    blockquote p::before { content: '“'; } blockquote p::after { content: '”'; }
    .who { margin: 0; font-size: .88rem; font-weight: 600; color: var(--primary); }
    .more { font-size: .85rem; color: var(--primary); text-decoration: none; width: fit-content; }
    .more:hover { text-decoration: underline; }
  `,
})
export class ClientQuote {
  /** Index into CUSTOMER_VOICE. */
  readonly index = input.required<number>();
  protected readonly voice = computed(() => CUSTOMER_VOICE[this.index()] ?? CUSTOMER_VOICE[0]);
}
