import { Component } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { INDUSTRIES, SERVICES } from '../../data/site.data';
import { PageHeader } from '../../shared/page-header';
import { QuoteDialog } from '../../shared/quote-dialog';
import { GetStarted } from '../../shared/get-started';
import { CtaBand } from '../../shared/cta-band';
import { ClientQuote } from '../../shared/client-quote';

import { ALL_CAPABILITIES } from '../../data/capabilities';
import { capabilityLink } from '../../data/service-links';

const CAPABILITY_SHORT = new Map(ALL_CAPABILITIES.map((c) => [c.slug, c.short]));

/** HEM supports a product through its whole life cycle; each stage links to the capabilities used there. */
const LIFECYCLE = [
  { stage: 'Design', line: 'Material selection, prototype characterization and benchmarking against competitor parts.', links: ['sem', 'ftir', 'xrd'] },
  { stage: 'Procurement', line: 'Incoming material and supplier verification: composition, grade and microstructure checked against specification.', links: ['eds', 'spark-oes', 'metallography'] },
  { stage: 'Production', line: 'Process support: coating thickness, welds, heat treatment and contamination on the line.', links: ['coating-analysis', 'hardness-metals', 'contaminant-analysis'] },
  { stage: 'Quality', line: 'Specification conformance, lot-to-lot comparison and nonconformance investigations.', links: ['quality-investigations', 'sem-eds-particle', 'tensile-metals'] },
  { stage: 'Technical services', line: 'Expert support for your customers and field teams: corrosion, deposits and data they can act on.', links: ['corrosion-analysis', 'geological-core-analysis', 'forensic-litigation'] },
  { stage: 'Post-mortem analysis', line: 'When a part fails in service: fracture, corrosion and contamination evidence traced to a root cause.', links: ['metallurgical-failure-analysis', 'polymer-failure-analysis', 'corrosion-analysis'] },
];

const SERVICE_NAMES = new Map(SERVICES.map(service => [service.slug, service.title]));

@Component({
  selector: 'app-industries-page',
  imports: [NgOptimizedImage, RouterLink, PageHeader, QuoteDialog, CtaBand, GetStarted, ClientQuote],
  template: `
    <app-page-header
      eyebrow="Industries we serve"
      title="Materials analysis for every industry"
      crumb="Industries"
      lead="From drilling tools to medical implants, the questions are similar: what is this made of, what went wrong, and does it meet spec. Here is how our SEM/EDS, Micro FT-IR and related services answer them in each industry."
    />

    <app-client-quote [index]="9" />

    <section class="lifecycle" aria-labelledby="lifecycle-title">
      <div class="container">
        <span class="eyebrow">Across the product life cycle</span>
        <h2 id="lifecycle-title">From design to post-mortem, one lab for every stage</h2>
        <p class="lc-lead">HEM’s services cover the full life cycle of a product: from design, through procurement, production and quality, to technical services and post-mortem analysis when something fails in the field. The same instruments and the same scientists follow your material from the first prototype to the last failed part, so every answer builds on the one before.</p>
        <ol class="stages">
          @for (s of lifecycle; track s.stage; let i = $index) {
            <li>
              <span class="dot mono" aria-hidden="true">{{ i + 1 }}</span>
              <h3>{{ s.stage }}</h3>
              <p>{{ s.line }}</p>
              <ul aria-label="Capabilities used">
                @for (slug of s.links; track slug) {
                  <li><a [routerLink]="['/capabilities', slug]">{{ capabilityShort(slug) }}</a></li>
                }
              </ul>
            </li>
          }
        </ol>
      </div>
    </section>

    <nav class="container jump" aria-label="Industries on this page">
      @for (industry of industries; track industry.slug) {
        <a [href]="'#' + industry.slug" class="chip">{{ industry.name }}</a>
      }
    </nav>

    <section class="section">
      <div class="container list">
        @for (industry of industries; track industry.slug; let i = $index) {
          <article class="industry" [id]="industry.slug" [class.flip]="i % 2 === 1">
            <div class="photo">
              <img [ngSrc]="industry.image.src" [alt]="industry.image.alt" fill [style.object-fit]="industry.image.fit ?? null" sizes="(min-width: 900px) 45vw, 100vw" [priority]="i === 0" />
            </div>
            <div class="text">
              <span class="mono num">{{ (i + 1).toString().padStart(2, '0') }}</span>
              <h2>{{ industry.name }}</h2>
              <p class="summary">{{ industry.summary }}</p>
              <h3>Typical applications</h3>
              <ul class="apps">
                @for (app of industry.applications; track app) { <li>{{ app }}</li> }
              </ul>
              <ul class="services" aria-label="Related services">
                @for (slug of industry.services; track slug) {
                  <li><a [routerLink]="capabilityLink(slug)" class="mono">{{ serviceName(slug) }}</a></li>
                }
              </ul>
              <button type="button" class="btn btn-primary" (click)="quote.open()">Get Started ↗</button>
            </div>
          </article>
        }
      </div>
    </section>

    <app-quote-dialog #quote />
    <app-get-started />
    <app-cta-band />
  `,
  styles: `
    .lifecycle { padding-block: 3rem 1rem; }
    .lifecycle h2 { font-size: clamp(1.5rem, 3.2vw, 2.2rem); margin: .6rem 0 .8rem; max-width: 30ch; }
    .lc-lead { color: var(--muted); max-width: 70ch; margin: 0 0 2rem; }
    .stages { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.25rem; counter-reset: s; }
    .stages > li { position: relative; display: grid; gap: .45rem; align-content: start; padding: 0 0 0 3.25rem; }
    .stages > li::before { content: ''; position: absolute; left: 1.05rem; top: 2.4rem; bottom: -1.25rem; width: 2px; background: color-mix(in srgb, var(--primary) 35%, transparent); }
    .stages > li:last-child::before { display: none; }
    .dot { position: absolute; left: 0; top: 0; display: grid; place-items: center; width: 2.2rem; height: 2.2rem; border-radius: 50%; background: var(--primary); color: #fff; font-weight: 700; font-size: .95rem; }
    .stages > li:last-child .dot { background: var(--deep); }
    .stages h3 { font-size: 1.05rem; margin: .35rem 0 0; }
    .stages p { margin: 0; font-size: .88rem; color: var(--muted); }
    .stages ul { list-style: none; margin: .2rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: .35rem; }
    .stages ul a { display: inline-block; padding: .2rem .55rem; border: 1px solid var(--line); border-radius: 999px; font-size: .72rem; color: var(--primary); background: var(--surface); text-decoration: none; }
    .stages ul a:hover { border-color: var(--primary); }
    @media (min-width: 1000px) {
      .stages { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 1rem; }
      .stages > li { padding: 3.2rem 0 0; }
      .stages > li::before { left: 2.4rem; right: -1rem; top: 1.05rem; bottom: auto; width: auto; height: 2px; }
      .dot { top: 0; }
    }
    .jump { display: flex; flex-wrap: wrap; gap: .5rem; padding-block: 1.5rem 0; }
    .chip { padding: .45rem .85rem; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); color: var(--ink); font-size: .85rem; text-decoration: none; }
    .chip:hover { border-color: var(--primary); color: var(--primary); }
    .list { display: grid; gap: 4rem; }
    .industry { display: grid; gap: 1.5rem; align-items: center; scroll-margin-top: 6rem; }
    @media (min-width: 900px) {
      .industry { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 3rem; }
      .industry.flip .photo { order: 2; }
    }
    .photo { position: relative; aspect-ratio: 4 / 3; overflow: hidden; border-radius: var(--radius); background: var(--ink); }
    .photo img { object-fit: cover; }
    .text { display: grid; gap: .8rem; justify-items: start; }
    .num { font-size: .75rem; color: var(--primary); letter-spacing: .08em; }
    .text h2 { font-size: clamp(1.6rem, 3vw, 2.1rem); margin: 0; }
    .summary { color: var(--muted); margin: 0; }
    .text h3 { font-size: .8rem; text-transform: uppercase; letter-spacing: .08em; margin: .4rem 0 0; }
    .apps { margin: 0; padding-left: 1.1rem; display: grid; gap: .35rem; }
    .services { display: flex; flex-wrap: wrap; gap: .4rem; margin: .3rem 0; padding: 0; list-style: none; }
    .services a { display: inline-block; padding: .3rem .65rem; border: 1px solid var(--line); border-radius: 999px; font-size: .75rem; color: var(--primary); text-decoration: none; background: var(--surface); }
    .services a:hover { border-color: var(--primary); }
  `,
})
export class IndustriesPage {
  protected readonly capabilityLink = capabilityLink;
  protected readonly industries = INDUSTRIES;
  protected readonly lifecycle = LIFECYCLE;
  protected capabilityShort(slug: string) { return CAPABILITY_SHORT.get(slug) ?? slug; }
  protected serviceName(slug: string) { return SERVICE_NAMES.get(slug) ?? slug; }
}
