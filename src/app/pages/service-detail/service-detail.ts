import { Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { SERVICES } from '../../data/site.data';
import { SERVICE_EXPERTISE } from '../../data/service-expertise';
import { SERVICE_PRICING } from '../../data/service-pricing';
import { PageHeader } from '../../shared/page-header';
import { SemFrame } from '../../shared/sem-frame';
import { CtaBand } from '../../shared/cta-band';
import { NotFoundPage } from '../not-found/not-found';
import { GetStarted } from '../../shared/get-started';
import { ClientQuote, SERVICE_QUOTE } from '../../shared/client-quote';

@Component({
  selector: 'app-service-detail-page',
  imports: [RouterLink, PageHeader, SemFrame, CtaBand, NotFoundPage, GetStarted, ClientQuote],
  template: `
    @if (service(); as s) {
      <app-get-started />
      <app-page-header
        [eyebrow]="'Service · ' + s.short"
        [title]="s.title"
        [lead]="s.summary"
        [parent]="{ label: 'Services', link: '/services' }"
      />

      <section class="section">
        <div class="container detail-layout">
          <div class="stack">
            <div class="prose">
              @for (p of s.body; track $index) {
                <p>{{ p }}</p>
              }
            </div>
            <ul class="chips">
              @for (h of s.highlights; track h) {
                <li class="mono">{{ h }}</li>
              }
            </ul>
            @if (pricing(); as price) {
              <dl class="specs">
                <div><dt>What to send</dt><dd>{{ price.sample }}</dd></div>
                <div><dt>What you receive</dt><dd>{{ price.deliverable }}</dd></div>
                <div><dt>Turnaround</dt><dd>Confirmed by the lab once the project and scope are reviewed.</dd></div>
              </dl>
            }
            <app-sem-frame [image]="s.image" [priority]="true" sizes="(min-width: 1024px) 60vw, 100vw" />
          </div>
          @if (expertise(); as x) {
            <section class="expert" aria-labelledby="overview-title">
              <span class="eyebrow">The science</span>
              <h2 id="overview-title" class="h2">Understanding {{ s.short }}</h2>
              <div class="prose">
                @for (p of x.overview; track $index) {
                  <p>{{ p }}</p>
                }
              </div>
            </section>

            <section class="expert" aria-labelledby="range-title">
              <span class="eyebrow">What HEM brings</span>
              <h2 id="range-title" class="h2">Our {{ s.short }} capabilities</h2>
              <p class="prose">{{ x.expertiseIntro }}</p>
              <dl class="range">
                @for (r of x.specs; track r.term) {
                  <div>
                    <dt>{{ r.term }}</dt>
                    <dd>{{ r.value }}@if (r.draft) { <span class="draft">[Draft: confirm] {{ r.draft }}</span> }</dd>
                  </div>
                }
              </dl>
            </section>

            <section class="expert" aria-labelledby="cases-title">
              <span class="eyebrow">Project examples</span>
              <h2 id="cases-title" class="h2">How HEM helped</h2>
              @for (c of x.cases; track c.title) {
                <article class="case">
                  <h3>{{ c.title }}</h3>
                  @if (c.image; as im) {
                    <figure class="case-figure">
                      <img [src]="im.src" [alt]="im.alt" [width]="im.width" [height]="im.height" loading="lazy" decoding="async" />
                      <figcaption>{{ im.caption }}</figcaption>
                    </figure>
                  }
                  @if (c.table; as t) {
                    <div class="table-wrap">
                      <table>
                        <caption>{{ t.caption }}</caption>
                        <thead><tr>@for (h of t.columns; track $index) { <th scope="col">{{ h }}</th> }</tr></thead>
                        <tbody>
                          @for (row of t.rows; track $index) {
                            <tr>@for (cell of row; track $index) { <td>{{ cell }}</td> }</tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                  <p>{{ c.text }}</p>
                  @if (c.draft) { <p class="draft">[Draft: confirm] {{ c.draft }}</p> }
                </article>
              }
            </section>
          }
        </div>
      </section>

      <section class="section related" aria-labelledby="related-title">
        <div class="container stack">
          <h2 id="related-title" class="h2">Related services</h2>
          <ul class="related-list">
            @for (r of related(); track r.slug) {
              <li>
                <a [routerLink]="['/services', r.slug]" class="card">
                  <span class="mono code">{{ r.short }}</span>
                  <span class="title">{{ r.title }}</span>
                  <span class="summary">{{ r.summary }}</span>
                </a>
              </li>
            }
          </ul>
        </div>
      </section>

      <app-client-quote [index]="quoteIndex()" />

      <app-cta-band />
    } @else {
      <app-not-found-page />
    }
  `,
  styles: `
    .detail-layout{display:grid;gap:2rem;align-items:start}
    .detail-layout{max-width:56rem;margin-inline:auto;padding-bottom:5rem}
    .expert{display:grid;gap:1rem;padding-top:2.5rem;border-top:1px solid var(--line)}
    .range{margin:0;border-top:1px solid var(--line)}.range>div{display:grid;gap:.25rem;padding:.75rem 0;border-bottom:1px solid var(--line)}
    @media(min-width:640px){.range>div{grid-template-columns:12rem 1fr;gap:1.5rem}}
    .range dt{font-weight:600;font-size:.9rem}.range dd{margin:0;color:var(--muted);font-size:.92rem}
    .case{display:grid;gap:.85rem;padding:1.5rem;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius)}
    .case h3{font-size:1.2rem;margin:0}.case p{margin:0;line-height:1.6}
    .case-figure{margin:0}.case-figure img{display:block;width:100%;height:auto;background:var(--ink);border-radius:var(--radius)}
    .case-figure figcaption{margin-top:.45rem;font-size:.8rem;color:var(--muted)}
    .table-wrap{overflow-x:auto}
    .case table{width:100%;border-collapse:collapse;font-size:.85rem;font-variant-numeric:tabular-nums}
    .case caption{text-align:left;font-size:.8rem;color:var(--muted);padding-bottom:.4rem}
    .case th,.case td{padding:.45rem .6rem;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
    .case th{font-weight:600;background:var(--primary-soft)}
    .draft{display:block;margin-top:.35rem;padding:.4rem .6rem;font-size:.8rem;color:#7a4b00;background:#fff4d6;border:1px dashed #d9a400;border-radius:4px}
    p.draft{margin:0}
    .specs{margin:0;border-top:1px solid var(--line)}.specs>div{padding:.9rem 0;border-bottom:1px solid var(--line)}.specs dt{font-weight:600;font-size:.9rem}.specs dd{margin:.2rem 0 0;color:var(--muted);font-size:.88rem}
    .quote-card{display:grid;gap:.8rem;padding:1.5rem;background:#edf3f3;border:1px solid var(--line);border-radius:var(--radius)}.quote-card h2{font-size:1.55rem}.quote-price{font-size:1.75rem;font-weight:650;line-height:1.2}.quote-price small{font-size:.76rem;font-weight:400;color:var(--muted)}.muted{font-size:.8rem;color:var(--muted)}.quantity{display:grid;gap:.35rem;font-size:.85rem}.quantity input{width:100%;min-height:2.6rem;padding:.5rem;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit}.estimate{display:flex;justify-content:space-between;gap:.75rem;border-block:1px solid var(--line);padding:.75rem 0;font-size:.9rem}.quote-card .btn{margin-top:.3rem}
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .chips li {
      padding: 0.375rem 0.75rem;
      font-size: 0.8125rem;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 999px;
    }
    .related {
      background: var(--surface);
      border-block: 1px solid var(--line);
    }
    .related-list {
      display: grid;
      gap: 1rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    @media (min-width: 768px) {
      .related-list {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    .related .card {
      height: 100%;
      gap: 0.5rem;
      background: var(--background);
      text-decoration: none;
      transition: border-color 150ms ease;
    }
    .related .card:hover {
      border-color: var(--primary);
    }
    .code {
      font-size: 0.75rem;
      text-transform: uppercase;
      color: var(--primary);
    }
    .title {
      font-weight: 600;
      font-size: 1.0625rem;
    }
    .summary {
      font-size: 0.9375rem;
      color: var(--muted);
    }
  `,
})
export class ServiceDetailPage {

  readonly slug = input.required<string>();

  protected readonly service = computed(() => SERVICES.find((s) => s.slug === this.slug()));
  protected readonly pricing = computed(() => SERVICE_PRICING[this.slug()]);
  protected readonly expertise = computed(() => SERVICE_EXPERTISE[this.slug()]);
  protected readonly quoteIndex = computed(() => SERVICE_QUOTE[this.slug()] ?? 1);
  protected readonly related = computed(() => {
    const index = SERVICES.findIndex((s) => s.slug === this.slug());
    return [1, 2, 3].map((offset) => SERVICES[(index + offset) % SERVICES.length]);
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const s = this.service();
      title.setTitle(`${s ? s.title : 'Service not found'} | Houston Electron Microscopy`);
    });
  }
}
