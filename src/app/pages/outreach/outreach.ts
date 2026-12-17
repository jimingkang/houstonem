import { Component, signal } from '@angular/core';
import { PageHeader } from '../../shared/page-header';
import { CtaBand } from '../../shared/cta-band';
import { CapabilityRich, RichPage } from '../capabilities/capability-rich';

/**
 * Outreach: the "Community outreach" page from the HEM capabilities folder
 * (public/capabilities/outreach.json, made by scripts/capabilities-import.py),
 * shown in the same layout as the capability pages.
 */
@Component({
  selector: 'app-outreach-page',
  imports: [PageHeader, CtaBand, CapabilityRich],
  template: `
    <app-page-header eyebrow="Houston Electron Microscopy · Outreach" [title]="page()?.title || 'Community outreach'" [lead]="page()?.lede || ''" />
    @if (page(); as p) {
      <app-capability-rich [page]="p" base="/outreach" />
    } @else if (failed()) {
      <div class="container state"><p>This page could not be loaded. Please reload, or contact us.</p></div>
    } @else {
      <div class="container state"><p>Loading…</p></div>
    }
    <app-cta-band />
  `,
  styles: `.state{padding:3rem 0;color:var(--muted)}`,
})
export class OutreachPage {
  protected readonly page = signal<RichPage | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    fetch('/capabilities/outreach.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((p: RichPage) => {
        this.page.set(p);
        const id = location.hash.slice(1);
        if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 60);
      })
      .catch(() => this.failed.set(true));
  }
}
