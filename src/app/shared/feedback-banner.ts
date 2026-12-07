import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

/** Site-wide strip above the footer that invites clients to leave feedback. */
@Component({
  selector: 'app-feedback-banner',
  imports: [RouterLink],
  template: `
    @if (visible()) {
      <aside class="banner" aria-label="Client feedback">
        <div class="container inner">
          <p><span class="stars" aria-hidden="true">★★★★★</span> <strong>Worked with us?</strong> Tell us how your project went. It takes two minutes.</p>
          <a class="btn" routerLink="/feedback">Leave feedback</a>
        </div>
      </aside>
    }
  `,
  styles: `
    .banner { background: var(--primary-soft); border-top: 1px solid color-mix(in srgb, var(--primary) 22%, transparent); }
    .inner { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem 1.5rem; flex-wrap: wrap; padding-block: 1rem; }
    p { margin: 0; font-size: 0.9375rem; color: var(--ink); }
    .stars { color: #e0a100; letter-spacing: 0.05em; margin-right: 0.25rem; }
    .btn { display: inline-flex; padding: 0.55rem 1.2rem; background: var(--deep); color: #fff; border: 1px solid var(--deep); border-radius: var(--radius, 4px); font-size: 0.8125rem; font-weight: 600; text-decoration: none; white-space: nowrap; }
    .btn:hover, .btn:focus-visible { background: var(--primary); border-color: var(--primary); }
  `,
})
export class FeedbackBanner {
  // Hidden on the feedback form itself and on the staff-only admin page.
  private static readonly HIDDEN = /^\/(feedback|admin)(?:[/?#]|$)/;
  private readonly router = inject(Router);
  protected readonly visible = signal(!FeedbackBanner.HIDDEN.test(this.router.url));

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(e => this.visible.set(!FeedbackBanner.HIDDEN.test(e.urlAfterRedirects)));
  }
}
