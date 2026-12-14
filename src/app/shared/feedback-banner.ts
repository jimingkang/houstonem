import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { CUSTOMER_VOICE } from '../data/customer-voice';

/** Shortest quotes read best in a one-line strip; long ones are trimmed to their first sentence. */
const BANNER_QUOTES = CUSTOMER_VOICE.map(({ role, quote }) => {
  const first = quote.split('\n')[0].trim();
  const text = first.length > 150 ? first.replace(/^(.{20,150}?[.!?])\s.*$/s, '$1') : first;
  return { role, text: text.length > 160 ? text.slice(0, 157).trimEnd() + '…' : text };
});

/**
 * Site-wide strip above the footer: a rotating client quote from the Customer Voice board,
 * plus an invitation to leave feedback and enter the gift drawing.
 */
@Component({
  selector: 'app-feedback-banner',
  imports: [RouterLink],
  template: `
    @if (visible()) {
      <aside class="banner" aria-label="Client feedback" (mouseenter)="paused = true" (mouseleave)="paused = false" (focusin)="paused = true" (focusout)="paused = false">
        <div class="container inner">
          <figure class="quote">
            <span class="mark" aria-hidden="true">“</span>
            <div>
              <blockquote>{{ current().text }}</blockquote>
              <figcaption>— {{ current().role }}</figcaption>
            </div>
          </figure>
          <div class="cta">
            <p><span class="stars" aria-hidden="true">★★★★★</span> <strong>Worked with us?</strong> Leave feedback and enter our gift drawing.</p>
            <div class="links">
              <a class="btn" routerLink="/feedback">Leave feedback</a>
              <a class="more" routerLink="/feedback">Read more client voices →</a>
            </div>
          </div>
        </div>
      </aside>
    }
  `,
  styles: `
    .banner { background: var(--primary-soft); border-top: 1px solid color-mix(in srgb, var(--primary) 22%, transparent); }
    .inner { display: grid; gap: 1rem 2.5rem; padding-block: 1.5rem; align-items: center; }
    @media (min-width: 900px) { .inner { grid-template-columns: minmax(0, 1fr) auto; } }
    .quote { display: flex; gap: 0.75rem; margin: 0; min-height: 4.5rem; align-items: flex-start; }
    .mark { font: 700 3rem/0.8 Georgia, serif; color: var(--primary); }
    blockquote { margin: 0; font-size: 1.05rem; font-style: italic; color: var(--ink); animation: fade 500ms ease; }
    figcaption { margin-top: 0.35rem; font-size: 0.8125rem; font-weight: 600; color: var(--muted); }
    .cta p { margin: 0 0 0.6rem; font-size: 0.9rem; color: var(--ink); }
    .stars { color: #e0a100; letter-spacing: 0.05em; margin-right: 0.25rem; }
    .links { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .btn { display: inline-flex; padding: 0.55rem 1.2rem; background: var(--deep); color: #fff; border: 1px solid var(--deep); border-radius: var(--radius, 4px); font-size: 0.8125rem; font-weight: 600; text-decoration: none; white-space: nowrap; }
    .btn:hover, .btn:focus-visible { background: var(--primary); border-color: var(--primary); }
    .more { font-size: 0.8125rem; font-weight: 600; color: var(--primary); text-decoration: none; }
    .more:hover { text-decoration: underline; }
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { blockquote { animation: none; } }
  `,
})
export class FeedbackBanner {
  // Hidden on the feedback page (it has the full board) and on the client and staff areas.
  private static readonly HIDDEN = /^\/(feedback|admin|portal)(?:[/?#]|$)/;
  private readonly router = inject(Router);
  protected readonly visible = signal(!FeedbackBanner.HIDDEN.test(this.router.url));
  private readonly index = signal(Math.floor(Math.random() * BANNER_QUOTES.length));
  protected readonly current = () => BANNER_QUOTES[this.index()];
  protected paused = false;

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(e => this.visible.set(!FeedbackBanner.HIDDEN.test(e.urlAfterRedirects)));
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced && BANNER_QUOTES.length > 1) {
      const timer = setInterval(() => { if (!this.paused && this.visible()) this.index.update(i => (i + 1) % BANNER_QUOTES.length); }, 8000);
      inject(DestroyRef).onDestroy(() => clearInterval(timer));
    }
  }
}
