import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CONTACT } from '../../data/site.data';
import { PageHeader } from '../../shared/page-header';
import { CustomerVoice } from './customer-voice';

type PublicFeedback = { id: number; name: string; company: string; rating: number; comments: string; date: string };

/**
 * Client feedback form, plus up to 10 entries the lab has published. Only entries whose
 * authors agreed to be shown, and that an administrator published, appear here.
 */
@Component({
  selector: 'app-feedback-page',
  imports: [PageHeader, FormsModule, RouterLink, CustomerVoice],
  template: `
    <app-page-header
      eyebrow="Feedback"
      title="How was your experience with Houston Electron Microscopy?"
      lead="Tell us what went well and what we could do better. Your feedback goes straight to the lab team."
    />

    <app-customer-voice />

    <section class="giveaway-wrap" aria-labelledby="giveaway-title">
      <div class="container">
        <div class="giveaway">
          <span class="gift" aria-hidden="true">🎁</span>
          <div>
            <h2 id="giveaway-title">Leave your feedback to enter a drawing for a gift</h2>
            <p>Every client who sends feedback below is entered to win one of:</p>
            <ul>
              @for (gift of gifts; track gift) { <li>{{ gift }}</li> }
            </ul>
            <p class="fine">No purchase necessary. One entry per person. The winner is contacted at the email address they give in the form.</p>
          </div>
          <a class="btn btn-primary" href="#feedback-title" (click)="toForm($event)">Leave feedback</a>
        </div>
      </div>
    </section>

    @if (published().length) {
      <section class="section testimonials" aria-labelledby="clients-say">
        <div class="container">
          <span class="eyebrow">Client feedback</span>
          <h2 id="clients-say">What our clients say</h2>
          <div class="quotes">
            @for (entry of published(); track entry.id) {
              <figure class="card quote">
                <div class="rating" [attr.aria-label]="entry.rating + ' out of 5 stars'">{{ '★'.repeat(entry.rating) }}<span class="dim">{{ '★'.repeat(5 - entry.rating) }}</span></div>
                <blockquote>{{ entry.comments }}</blockquote>
                <figcaption><strong>{{ entry.name }}</strong>@if (entry.company) { · {{ entry.company }} }<small>{{ entry.date }}</small></figcaption>
              </figure>
            }
          </div>
        </div>
      </section>
    }

    <section class="section">
      <div class="container split">
        <div class="card form">
          @if (sent()) {
            <div class="receipt" role="status">
              <span class="eyebrow">Thank you</span>
              <h2>Feedback received</h2>
              <p>Thank you for taking the time to tell us about your experience. The lab team reads every response.</p>
              <a class="btn btn-outline" routerLink="/">Back to home</a>
            </div>
          } @else {
            <form #feedbackForm="ngForm" (ngSubmit)="submit(feedbackForm.invalid ?? true)" novalidate>
              <span class="eyebrow">Client feedback</span>
              <h2 id="feedback-title">Share your feedback</h2>
              <p class="note"><span class="req" aria-hidden="true">*</span> Required field</p>
              @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
              <div class="row">
                <label><span>Name <span class="req" aria-hidden="true">*</span></span><input name="name" autocomplete="name" maxlength="120" required [(ngModel)]="name" [disabled]="busy()"></label>
                <label><span>Company <span class="optional">(optional)</span></span><input name="company" autocomplete="organization" maxlength="160" [(ngModel)]="company" [disabled]="busy()"></label>
              </div>
              <label><span>Email <span class="req" aria-hidden="true">*</span></span><input type="email" email name="email" autocomplete="email" maxlength="254" required [(ngModel)]="email" [disabled]="busy()"></label>
              <fieldset>
                <legend>Overall rating <span class="req" aria-hidden="true">*</span></legend>
                <div class="stars" role="radiogroup" aria-required="true">
                  @for (value of ratings; track value) {
                    <label class="star" [class.on]="value <= rating()">
                      <input type="radio" name="rating" required [value]="value" [ngModel]="rating()" (ngModelChange)="rating.set($event)" [disabled]="busy()">
                      <span aria-hidden="true">★</span><span class="sr-only">{{ value }} out of 5</span>
                    </label>
                  }
                  <span class="rating-label">{{ rating() ? labels[rating() - 1] : 'Choose 1 to 5 stars' }}</span>
                </div>
              </fieldset>
              <label><span>Comments <span class="req" aria-hidden="true">*</span></span>
                <textarea name="comments" rows="6" maxlength="4000" required [(ngModel)]="comments" [disabled]="busy()" placeholder="What did we do well? What could we improve?"></textarea>
              </label>
              <label class="check"><input type="checkbox" name="allowPublic" [(ngModel)]="allowPublic" [disabled]="busy()"><span>Houston EM may show my feedback on this page, with my first name, last initial and company</span></label>
              <label class="trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off" [(ngModel)]="website"></label>
              <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Send feedback' }}</button>
            </form>
          }
        </div>

        <div class="stack">
          <div class="card">
            <span class="eyebrow">Need help with a project?</span>
            <p>For questions about an order, a report or a new project, contact the lab directly.</p>
            <p><a [href]="contact.phoneHref">{{ contact.phone }}</a><br><a [href]="'mailto:' + contact.email">{{ contact.email }}</a></p>
            <a class="btn btn-outline" routerLink="/contact">Inquiry about my project</a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .form { gap: 1.25rem; }
    form, .receipt { display: flex; flex-direction: column; gap: 1rem; }
    .row { display: grid; gap: 1rem; }
    @media (min-width: 640px) { .row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    label { display: flex; flex-direction: column; gap: 0.375rem; font-size: 0.875rem; font-weight: 500; }
    legend { padding: 0; font-size: 0.875rem; font-weight: 500; }
    fieldset { border: 0; padding: 0; margin: 0; }
    input:not([type='radio']), textarea {
      width: 100%; min-height: 2.75rem; padding: 0.625rem 0.75rem; border: 1px solid var(--line);
      border-radius: var(--radius); background: var(--background); color: var(--ink); font: 400 1rem/1.5 var(--font-sans);
    }
    input:focus, textarea:focus { outline: 2px solid var(--primary); outline-offset: 0; border-color: transparent; }
    .stars { display: flex; align-items: center; gap: 0.25rem; margin-top: 0.5rem; flex-wrap: wrap; }
    .star { position: relative; cursor: pointer; font-size: 2rem; line-height: 1; color: var(--line); }
    .star.on { color: #e0a100; }
    .star input { position: absolute; opacity: 0; width: 100%; height: 100%; margin: 0; cursor: pointer; }
    .star:has(input:focus-visible) { outline: 2px solid var(--primary); outline-offset: 2px; }
    .rating-label { margin-left: 0.5rem; font-size: 0.875rem; color: var(--muted); }
    .note, .optional { color: var(--muted); font-size: 0.8125rem; font-weight: 400; }
    .req { color: var(--primary); }
    .error { color: #8a3326; }
    .check { flex-direction: row; align-items: flex-start; gap: 0.6rem; font-weight: 400; }
    .check input { width: 1.1rem; height: 1.1rem; min-height: 0; margin-top: 0.15rem; flex: none; accent-color: var(--primary); }
    .giveaway-wrap { padding-block: 1.5rem 0; }
    .giveaway {
      display: grid; grid-template-columns: auto 1fr; gap: 1rem 1.25rem; align-items: start; padding: 1.5rem;
      background: var(--primary-soft); border: 1px dashed color-mix(in srgb, var(--primary) 45%, transparent); border-radius: var(--radius);
    }
    .giveaway .gift { font-size: 2.25rem; line-height: 1; }
    .giveaway h2 { margin: 0 0 0.4rem; font-size: clamp(1.2rem, 2.6vw, 1.5rem); }
    .giveaway p { margin: 0; color: var(--ink); }
    .giveaway ul { margin: 0.5rem 0; padding-left: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .giveaway li { padding: 0.35rem 0.8rem; background: #fff; border: 1px solid var(--line); border-radius: 999px; font-weight: 600; font-size: 0.9rem; }
    .giveaway li::before { content: counter(list-item, lower-alpha) ') '; color: var(--primary); }
    .giveaway .fine { font-size: 0.78rem; color: var(--muted); }
    .giveaway .btn { grid-column: 2; justify-self: start; }
    @media (min-width: 900px) { .giveaway { grid-template-columns: auto 1fr auto; align-items: center; } .giveaway .btn { grid-column: auto; } }
    .testimonials { padding-bottom: 0; }
    .testimonials h2 { margin: 0.5rem 0 1.5rem; font-size: clamp(1.5rem, 3vw, 2.125rem); }
    .quotes { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr)); }
    .quote { display: flex; flex-direction: column; gap: 0.75rem; margin: 0; overflow-wrap: anywhere; }
    .quote .rating { color: #e0a100; font-size: 1.1rem; letter-spacing: 0.05em; }
    .quote .dim { color: var(--line); }
    .quote blockquote { margin: 0; white-space: pre-line; color: var(--ink); flex: 1; }
    .quote figcaption { font-size: 0.875rem; color: var(--muted); }
    .quote figcaption strong { color: var(--ink); }
    .quote small { display: block; font-size: 0.75rem; }
    .trap { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
    .btn { align-self: flex-start; }
    .card p { color: var(--muted); }
    .card a:not(.btn) { color: var(--primary); text-decoration: none; }
  `,
})
export class FeedbackPage implements OnInit {
  protected readonly contact = CONTACT;
  protected readonly ratings = [1, 2, 3, 4, 5];
  protected readonly gifts = ['Oura Ring 5', 'HoneyBaked Ham holiday set', 'Houston EM logo t-shirt'];
  protected readonly labels = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  protected readonly rating = signal(0);
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');
  protected readonly published = signal<PublicFeedback[]>([]);
  protected allowPublic = false;
  protected name = '';
  protected company = '';
  protected email = '';
  protected comments = '';
  protected website = '';

  /** Signed-in clients get their name, company and email filled in. */
  async ngOnInit() {
    void this.loadPublished();
    try {
      const response = await fetch('/api/portal');
      if (!response.ok) return;
      const { customer } = await response.json();
      if (!this.name) this.name = customer?.name ?? '';
      if (!this.company) this.company = customer?.company ?? '';
      if (!this.email) this.email = customer?.email ?? '';
    } catch { /* Not signed in or offline: the form starts empty. */ }
  }

  protected toForm(event: Event) {
    event.preventDefault();
    document.getElementById('feedback-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    (document.querySelector('input[name=name]') as HTMLInputElement | null)?.focus({ preventScroll: true });
  }

  private async loadPublished() {
    try {
      const response = await fetch('/api/feedback');
      if (response.ok) this.published.set((await response.json()).feedback ?? []);
    } catch { /* Leave the list hidden. */ }
  }

  protected async submit(invalid: boolean) {
    if (this.busy()) return;
    if (invalid || !this.rating()) {
      this.error.set(!this.rating() ? 'Choose a rating from 1 to 5 stars.' : 'Fill in your name, a valid email and your comments.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: this.name, company: this.company, email: this.email, rating: this.rating(), comments: this.comments, allowPublic: this.allowPublic, website: this.website }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 404) throw new Error('Feedback is not available yet. Please try again later or email the lab.');
      if (!response.ok) throw new Error(result.error || 'Unable to send your feedback. Please try again.');
      this.sent.set(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      this.error.set(error instanceof Error && error.message !== 'Failed to fetch' ? error.message : 'Unable to send your feedback. Please try again.');
    } finally { this.busy.set(false); }
  }
}
