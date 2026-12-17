import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ALL_CAPABILITIES, CAPABILITY_CATEGORIES, CAPABILITY_GROUP_LIST, CAPABILITY_VOICE, Capability, CapabilityCategory } from '../../data/capabilities';
import { CAPABILITY_SOURCES, CATEGORY_OVERVIEWS } from '../../data/capability-sources';
import { CapabilityRich, RichPage } from './capability-rich';
import { CUSTOMER_VOICE } from '../../data/customer-voice';
import { CAPABILITY_DETAILS } from '../../data/capability-details';
import { SERVICES } from '../../data/site.data';
import { PageHeader } from '../../shared/page-header';
import { CtaBand } from '../../shared/cta-band';
import { ClientQuote } from '../../shared/client-quote';
import { NotFoundPage } from '../not-found/not-found';

@Component({
  selector: 'app-capability-detail-page',
  imports: [RouterLink, PageHeader, CtaBand, NotFoundPage, ClientQuote, CapabilityRich],
  template: `
    @if (capability(); as t) {
      <app-page-header
        [eyebrow]="'Capabilities · ' + t.category.name"
        [title]="t.name"
        [lead]="rich()?.lede || t.summary"
      >
        <span class="head-tags">
          <a routerLink="/capabilities" [fragment]="t.category.slug" class="back">← All capabilities</a>
          @if (t.partner) { <span class="tag partner">Partner service: provided through HEM’s partner laboratory</span> }
        </span>
      </app-page-header>

      <app-client-quote [index]="voiceIndex()" />

      @if (source()) {
        @if (rich(); as r) {
          <app-capability-rich [page]="r" [base]="'/capabilities/' + t.slug" />
        } @else if (loadFailed()) {
          <section class="container summary-only"><p>This page could not be loaded. Please refresh, or contact the lab.</p></section>
        } @else {
          <section class="container summary-only" aria-busy="true"><p class="loading">Loading…</p></section>
        }
      } @else if (detail(); as d) {
        <div class="container doc">
          <nav class="on-page" aria-label="On this page">
            <p class="mono">ON THIS PAGE</p>
            <ol>
              <li><a [href]="anchor('overview')" (click)="jump($event, 'overview')">Overview</a></li>
              <li><a [href]="anchor('standards')" (click)="jump($event, 'standards')">Standard methods</a></li>
              <li><a [href]="anchor('samples')" (click)="jump($event, 'samples')">Sample types</a></li>
              <li><a [href]="anchor('materials')" (click)="jump($event, 'materials')">Industry materials</a></li>
              <li><a [href]="anchor('equipment')" (click)="jump($event, 'equipment')">HEM equipment</a></li>
              <li><a [href]="anchor('cases')" (click)="jump($event, 'cases')">Case examples</a></li>
            </ol>
          </nav>

          <article class="body">
            <section id="overview" class="sec" aria-labelledby="overview-title">
              <span class="eyebrow">Introduction and summary</span>
              <h2 id="overview-title" class="h2">What {{ t.short }} is and how it works</h2>
              <div class="prose">
                @for (p of d.intro.slice(0, 2); track $index) { <p>{{ p }}</p> }
              </div>
              @for (f of d.figures; track f.src) {
                <figure class="figure">
                  <img [src]="f.src" [alt]="f.alt" [width]="f.width" [height]="f.height" loading="lazy" decoding="async" />
                  <figcaption>{{ f.caption }}</figcaption>
                </figure>
              }
              <div class="prose">
                @for (p of d.intro.slice(2); track $index) { <p>{{ p }}</p> }
              </div>
              <div class="key">
                <h3>What {{ t.short }} tells you</h3>
                <ul>@for (k of d.keyPoints; track k) { <li>{{ k }}</li> }</ul>
              </div>
              @if (d.infoTable; as it) {
                <div class="table-wrap">
                  <table>
                    <caption>{{ it.caption }}</caption>
                    <thead><tr>@for (h of it.columns; track $index) { <th scope="col">{{ h }}</th> }</tr></thead>
                    <tbody>@for (row of it.rows; track $index) { <tr>@for (cell of row; track $index) { <td>{{ cell }}</td> }</tr> }</tbody>
                  </table>
                  @if (it.note) { <p class="table-note">{{ it.note }}</p> }
                </div>
              }
            </section>

            <section id="standards" class="sec" aria-labelledby="standards-title">
              <span class="eyebrow">Applicable industry methods</span>
              <h2 id="standards-title" class="h2">Standard methods</h2>
              <div class="table-wrap">
                <table class="standards">
                  <thead><tr><th scope="col">Standard</th><th scope="col">Scope</th></tr></thead>
                  <tbody>@for (s of d.standards; track s.code) { <tr><td class="code">{{ s.code }}</td><td>{{ s.title }}</td></tr> }</tbody>
                </table>
              </div>
              @if (d.standardsNote) { <p class="table-note">{{ d.standardsNote }}</p> }
              <p class="table-note">Titles are abbreviated. The method and revision used are agreed with the client for each project.</p>
            </section>

            <section id="samples" class="sec" aria-labelledby="samples-title">
              <span class="eyebrow">Example sample types</span>
              <h2 id="samples-title" class="h2">Typical samples</h2>
              <ul class="samples">@for (s of d.sampleTypes; track s) { <li>{{ s }}</li> }</ul>
            </section>

            <section id="materials" class="sec" aria-labelledby="materials-title">
              <span class="eyebrow">Example industry materials</span>
              <h2 id="materials-title" class="h2">Materials, grades and trade names</h2>
              <div class="table-wrap">
                <table>
                  <thead><tr><th scope="col">Material group</th><th scope="col">Examples</th></tr></thead>
                  <tbody>@for (m of d.materials; track m.group) { <tr><td class="code">{{ m.group }}</td><td>{{ m.examples }}</td></tr> }</tbody>
                </table>
              </div>
              <p class="table-note">Trade names belong to their owners and are listed only as examples of materials commonly analyzed.</p>
            </section>

            <section id="equipment" class="sec" aria-labelledby="equipment-title">
              <span class="eyebrow">HEM equipment</span>
              <h2 id="equipment-title" class="h2">How HEM runs {{ t.short }}</h2>
              <p class="prose">{{ d.equipment }}</p>
              @if (d.equipmentDraft) { <p class="draft">[Draft: confirm] {{ d.equipmentDraft }}</p> }
            </section>

            <section id="cases" class="sec" aria-labelledby="cases-title">
              <span class="eyebrow">Case examples</span>
              <h2 id="cases-title" class="h2">From HEM projects</h2>
              @for (c of d.cases; track c.title) {
                <article class="case">
                  <h3>{{ c.title }}</h3>
                  @if (c.image; as im) {
                    <figure class="case-figure">
                      <img [src]="im.src" [alt]="im.alt" [width]="im.width" [height]="im.height" loading="lazy" decoding="async" />
                      <figcaption>{{ im.caption }}</figcaption>
                    </figure>
                  }
                  @if (c.table; as tb) {
                    <div class="table-wrap">
                      <table>
                        <caption>{{ tb.caption }}</caption>
                        <thead><tr>@for (h of tb.columns; track $index) { <th scope="col">{{ h }}</th> }</tr></thead>
                        <tbody>@for (row of tb.rows; track $index) { <tr>@for (cell of row; track $index) { <td>{{ cell }}</td> }</tr> }</tbody>
                      </table>
                    </div>
                  }
                  <p>{{ c.text }}</p>
                  @if (c.draft) { <p class="draft">[Draft: confirm] {{ c.draft }}</p> }
                </article>
              }
              @if (d.casesDraft) { <p class="draft">[Draft: confirm] {{ d.casesDraft }}</p> }
            </section>
          </article>
        </div>
      } @else {
        <section class="container summary-only">
          <div class="prose">
            <p>A detailed page for this technique, with standard methods, sample types, materials, HEM’s equipment and case examples, is being prepared. In the meantime, contact the lab to discuss your samples and the scope of testing.</p>
          </div>
          <p class="draft">[Draft: confirm] Detailed write-up to come.</p>
        </section>
      }

      <section class="related" aria-labelledby="related-title">
        <div class="container">
          <h2 id="related-title" class="h2">More in {{ t.category.name }}</h2>
          <ul>
            @for (r of related(); track r.slug) {
              <li><a [routerLink]="['/capabilities', r.slug]"><span class="mono">{{ r.short }}</span>{{ r.name }}</a></li>
            }
          </ul>
        </div>
      </section>

      <app-cta-band />
    } @else {
      <app-not-found-page />
    }

  `,
  styles: `
    .head-tags{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem}
    .back{font-size:.85rem;color:var(--primary);text-decoration:none}.back:hover{text-decoration:underline}
    .tag.partner{font-size:.75rem;padding:.2rem .6rem;border-radius:999px;background:#fff4d6;color:#7a4b00;border:1px solid #e3c46a}
    .doc{display:grid;gap:2rem;padding-block:2.5rem 2rem}
    .on-page{display:none}
    @media(min-width:1024px){
      .doc{grid-template-columns:13rem minmax(0,1fr)}
      .on-page{display:block;position:sticky;top:7rem;align-self:start;border-left:2px solid var(--line);padding-left:1rem}
    }
    .on-page p{font-size:.72rem;color:var(--muted);margin:0 0 .5rem}
    .on-page ol{list-style:none;margin:0;padding:0;display:grid;gap:.4rem}
    .on-page a{font-size:.85rem;color:var(--ink);text-decoration:none}.on-page a:hover{color:var(--primary)}
    .body{display:grid;gap:3rem;max-width:52rem}
    .sec{display:grid;gap:1rem;scroll-margin-top:7rem}
    .sec + .sec{padding-top:2.5rem;border-top:1px solid var(--line)}
    .prose p{margin:0 0 1rem;line-height:1.7}.prose p:last-child{margin-bottom:0}
    .figure{margin:.5rem 0}
    .figure img{display:block;width:100%;height:auto;background:#fff;border:1px solid var(--line);border-radius:var(--radius)}
    .figure figcaption,.case-figure figcaption{margin-top:.45rem;font-size:.8rem;color:var(--muted)}
    .key{padding:1.1rem 1.3rem;background:var(--primary-soft);border-left:4px solid var(--primary);border-radius:var(--radius)}
    .key h3{font-size:1rem;margin:0 0 .5rem}.key ul{margin:0;padding-left:1.2rem;display:grid;gap:.3rem;font-size:.95rem}
    .table-wrap{overflow-x:auto}
    table{width:100%;border-collapse:collapse;font-size:.88rem;font-variant-numeric:tabular-nums;background:var(--surface)}
    caption{text-align:left;font-size:.85rem;font-weight:600;padding-bottom:.5rem}
    th,td{padding:.55rem .7rem;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
    th{font-weight:600;background:var(--primary-soft)}
    td.code{font-weight:600;white-space:nowrap}
    @media(max-width:640px){td.code{white-space:normal}}
    .table-note{font-size:.8rem;color:var(--muted);margin:.25rem 0 0}
    .samples{display:grid;gap:.5rem;margin:0;padding:0;list-style:none;grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr))}
    .samples li{padding:.6rem .8rem;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);font-size:.9rem}
    .case{display:grid;gap:.85rem;padding:1.5rem;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius)}
    .case h3{font-size:1.2rem;margin:0}.case p{margin:0;line-height:1.6}
    .case-figure{margin:0}.case-figure img{display:block;width:100%;height:auto;background:var(--ink);border-radius:var(--radius)}
    .case table{font-size:.85rem}
    .draft{display:block;margin:0;padding:.45rem .65rem;font-size:.82rem;color:#7a4b00;background:#fff4d6;border:1px dashed #d9a400;border-radius:4px}
    .summary-only{display:grid;gap:1rem;max-width:52rem;padding-block:2.5rem 2rem}
    .loading{color:var(--muted);min-height:40vh}
    .related{background:var(--surface);border-block:1px solid var(--line);padding-block:2.5rem;margin-top:2rem}
    .related ul{list-style:none;margin:1rem 0 0;padding:0;display:grid;gap:.6rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))}
    .related a{display:flex;flex-direction:column;gap:.2rem;padding:.8rem 1rem;border:1px solid var(--line);border-radius:var(--radius);background:var(--background);text-decoration:none;color:var(--ink);font-size:.92rem}
    .related a:hover{border-color:var(--primary)}
    .related .mono{font-size:.7rem;text-transform:uppercase;color:var(--primary)}
    @media print{.on-page,.related,app-cta-band{display:none}.doc{display:block}}
  `,
})
export class CapabilityDetailPage {
  readonly slug = input.required<string>();

  protected readonly capability = computed<(Capability & { category: CapabilityCategory }) | undefined>(() => {
    const slug = this.slug();
    const item = ALL_CAPABILITIES.find((c) => c.slug === slug);
    if (item) return item;
    // A group slug (e.g. frontier-materials) shows the group's overview; its categories are the related pages.
    const group = CAPABILITY_GROUP_LIST.find((g) => g.slug === slug);
    if (group && CATEGORY_OVERVIEWS[slug]) {
      const items = group.categories.map((c) => ({ slug: c.slug, short: 'Overview', name: c.name, summary: c.description }));
      return { slug, short: 'Overview', name: group.name, summary: CATEGORY_OVERVIEWS[slug].summary,
        category: { slug, name: group.name, description: '', items } };
    }
    // A category slug shows that category's overview page.
    const category = CAPABILITY_CATEGORIES.find((c) => c.slug === slug);
    const overview = CATEGORY_OVERVIEWS[slug];
    if (!category || !overview) return undefined;
    return { slug, short: 'Overview', name: category.name, summary: overview.summary, category };
  });
  /** The imported HEM capabilities page shown for this slug, if any. */
  protected readonly source = computed(() => CAPABILITY_SOURCES[this.slug()]?.source ?? CATEGORY_OVERVIEWS[this.slug()]?.source);
  protected readonly rich = signal<RichPage | null>(null);
  protected readonly loadFailed = signal(false);
  protected readonly detail = computed(() => CAPABILITY_DETAILS[this.slug()]);
  protected readonly service = computed(() => {
    const slug = this.capability()?.service;
    return slug ? SERVICES.find((s) => s.slug === slug) : undefined;
  });
  protected readonly voiceIndex = computed(() => {
    const slug = this.slug();
    const i = CAPABILITY_VOICE[slug] ?? ALL_CAPABILITIES.findIndex((c) => c.slug === slug);
    return Math.max(0, i) % CUSTOMER_VOICE.length;
  });
  protected readonly related = computed(() => {
    const t = this.capability();
    if (!t) return [];
    const items: { slug: string; short: string; name: string }[] = t.category.items.filter((i) => i.slug !== t.slug);
    if (CATEGORY_OVERVIEWS[t.category.slug] && t.slug !== t.category.slug) {
      items.unshift({ slug: t.category.slug, short: 'Overview', name: t.category.name + ' overview' });
    }
    return items;
  });

  constructor() {
    effect((onCleanup) => {
      const src = this.source();
      this.rich.set(null);
      this.loadFailed.set(false);
      if (!src) return;
      let live = true;
      onCleanup(() => (live = false));
      fetch(`/capabilities/${src}.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((page: RichPage) => {
          if (!live) return;
          this.rich.set(page);
          const id = location.hash.slice(1);
          if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 60);
        })
        .catch(() => live && this.loadFailed.set(true));
    });
    const title = inject(Title);
    effect(() => {
      const t = this.capability();
      title.setTitle(`${t ? t.name : 'Capability not found'} | Houston Electron Microscopy`);
    });
  }

  protected anchor(id: string) {
    return `/capabilities/${this.slug()}#${id}`;
  }

  protected jump(event: Event, id: string) {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', this.anchor(id));
  }
}
