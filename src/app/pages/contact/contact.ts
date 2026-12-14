import { AfterViewInit, Component, inject, viewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { quoteSampleCount } from '../../data/service-pricing';
import { CONTACT } from '../../data/site.data';
import { PageHeader } from '../../shared/page-header';
import { QuoteForm } from '../../shared/quote-form';

@Component({
  selector: 'app-contact-page',
  imports: [PageHeader, QuoteForm],
  template: `
    <app-page-header
      eyebrow="Contact"
      title="Book a time to talk with a PhD expert about your project?"
      crumb="Contact"
      lead="Call today for a free consultation about your unique materials project. Turnaround is 1–5 days in most cases."
      [withAside]="true"
    >
      <div class="card lab-card" pageHeaderAside>
        <a class="booking" [href]="bookingUrl" target="_blank" rel="noopener">
          <svg class="booking-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="5" width="20" height="19" rx="3"/><path d="M3 11h20M8 3v4M18 3v4"/>
            <circle cx="24" cy="20" r="3.2" fill="currentColor" stroke="none"/><path d="M18.5 30c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5" fill="currentColor" stroke="none"/>
          </svg>
          <span>Book a time to e-meet with PhD Expert at HEM now!<small>Opens Microsoft Bookings in a new tab</small></span>
        </a>
        <span class="eyebrow">Lab</span>
        <dl class="info">
          <div>
            <dt>Phone</dt>
            <dd><a [href]="contact.phoneHref">{{ contact.phone }}</a></dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd><a [href]="'mailto:' + contact.email">{{ contact.email }}</a></dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>{{ contact.address }}<br />{{ contact.city }}</dd>
          </div>
        </dl>
      </div>
    </app-page-header>

    <section class="section">
      <div class="container">
        <div class="card form">
          <app-quote-form #quoteForm titleId="contact-quote-title" />
          <p class="muted alt">Prefer email? Write to <a [href]="'mailto:' + contact.email">{{ contact.email }}</a> or call {{ contact.phone }}.</p>
        </div>
      </div>
    </section>

    <section class="map-wrap container" aria-label="Map">
      <iframe
        [src]="mapUrl"
        title="Map showing Houston Electron Microscopy at 12919 Southwest Fwy, Suite 140"
        loading="lazy"
        referrerpolicy="no-referrer-when-downgrade"
      ></iframe>
    </section>
  `,
  styles: `
    .alt { margin-top: 18px; font-size: 13px; }
    .booking {
      display: flex;
      align-items: center;
      gap: 0.875rem;
      margin-bottom: 1.5rem;
      padding: 0.875rem 1rem;
      border-radius: var(--radius);
      background: var(--primary);
      color: #fff;
      font-weight: 600;
      line-height: 1.35;
      text-decoration: none;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
    }
    .booking:hover { text-decoration: none; filter: brightness(1.08); }
    .booking:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
    .booking small { display: block; margin-top: 0.2rem; font-size: 0.75rem; font-weight: 400; opacity: 0.85; }
    .booking-icon { width: 2.25rem; height: 2.25rem; flex: none; }
    .form {
      gap: 1.25rem;
      max-width: 56rem;
      margin-inline: auto;
    }
    .muted {
      color: var(--muted);
      font-size: 0.9375rem;
    }
    .row {
      display: grid;
      gap: 1.25rem;
    }
    @media (min-width: 640px) {
      .row {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
      font-size: 0.875rem;
      font-weight: 500;
    }
    input,
    select,
    textarea {
      width: 100%;
      min-height: 2.75rem;
      padding: 0.625rem 0.75rem;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      background: var(--background);
      color: var(--ink);
      font: 400 1rem/1.5 var(--font-sans);
    }
    input:focus,
    select:focus,
    textarea:focus {
      outline: 2px solid var(--primary);
      outline-offset: 0;
      border-color: transparent;
    }
    [aria-invalid='true'] {
      border-color: var(--ink);
      background: color-mix(in srgb, var(--accent) 12%, var(--surface));
    }
    .error {
      font-weight: 400;
      color: var(--ink);
    }
    .error::before {
      content: '! ';
      font-family: var(--font-mono);
      color: var(--primary);
    }
    .form .btn {
      align-self: flex-start;
    }
    .success {
      padding: 0.75rem 1rem;
      background: var(--primary-soft);
      border-radius: var(--radius);
      font-size: 0.9375rem;
    }
    .info {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin: 0;
    }
    dt {
      font: 400 0.6875rem/1 var(--font-mono);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 0.375rem;
    }
    dd {
      margin: 0;
      font-weight: 500;
    }
    a {
      text-decoration: none;
      color: var(--primary);
    }
    a:hover {
      text-decoration: underline;
    }
    .map-wrap {
      padding-bottom: 4rem;
    }
    iframe {
      display: block;
      width: 100%;
      height: 24rem;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      filter: grayscale(0.4);
    }
  `,
})
export class ContactPage implements AfterViewInit {
  /** The lab's Microsoft Bookings page for a video meeting with a PhD expert. */
  protected readonly bookingUrl = 'https://bookings.cloud.microsoft/bookwithme/user/2c3555a8ef4c4f98b809992502d3a565%40houstonem.com?anonymous&ismsaljsauthenabled';
  protected readonly contact = CONTACT;
  private readonly route = inject(ActivatedRoute);
  private readonly quoteForm = viewChild.required(QuoteForm);
  protected readonly mapUrl = inject(DomSanitizer).bypassSecurityTrustResourceUrl(
    `https://maps.google.com/maps?q=${encodeURIComponent(CONTACT.mapQuery)}&z=15&output=embed`,
  );

  /** Service pages link here with ?service=<slug>&samples=<n>; carry those into the form. */
  ngAfterViewInit() {
    const params = this.route.snapshot.queryParamMap;
    const service = params.get('service') ?? undefined;
    if (service) this.quoteForm().prefill({ service, samples: quoteSampleCount(params.get('samples')) });
  }
}
