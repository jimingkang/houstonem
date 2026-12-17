import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CAPABILITY_CATEGORIES, CAPABILITY_GROUP_LIST } from '../../data/capabilities';
import { CAPABILITY_DETAILS } from '../../data/capability-details';
import { CAPABILITY_SOURCES, CATEGORY_OVERVIEWS } from '../../data/capability-sources';
import { CtaBand } from '../../shared/cta-band';

@Component({
  selector: 'app-capabilities-page',
  imports: [RouterLink, CtaBand],
  template: `
    <section class="cap-hero">
      <div class="container">
        <span class="eyebrow">Houston Electron Microscopy / Capabilities</span>
        <h1>Analytical capabilities</h1>
        <p>
          {{ total }} techniques in {{ categories.length }} categories, from electron microscopy and spectroscopy to
          mechanical testing and failure investigation. Each technique page covers how it works, the standard
          methods that apply, typical samples and materials, HEM’s equipment and project examples.
        </p>
        <label class="search">
          <span class="sr-only">Search capabilities</span>
          <input type="search" placeholder="Search techniques, e.g. SEM, FTIR, hardness…" [value]="query()" (input)="query.set($any($event.target).value)" />
        </label>
      </div>
    </section>

    <div class="container layout">
      <nav class="toc" aria-label="Capability categories">
        <p class="mono">CATEGORIES</p>
        <ol>
          @for (c of filtered(); track c.slug; let i = $index) {
            @if (startsGroup(i)) { <li class="toc-group"><a [href]="'/capabilities#' + c.group" (click)="jump($event, c.group!)">{{ groupName(c.group) }}</a></li> }
            <li [class.in-group]="c.group"><a [href]="'/capabilities#' + c.slug" (click)="jump($event, c.slug)">{{ c.name }} <span>{{ c.items.length }}</span></a></li>
          }
        </ol>
      </nav>

      <div class="groups">
        @for (c of filtered(); track c.slug; let i = $index) {
          @if (startsGroup(i)) {
            <section class="group-head" [id]="c.group">
              <h2>{{ groupName(c.group) }}</h2>
              @if (overviews[c.group!]) {
                <p>{{ overviews[c.group!].summary }}</p>
                <a class="overview-link" [routerLink]="['/capabilities', c.group]">Read the {{ groupName(c.group).toLowerCase() }} overview →</a>
              }
            </section>
          }
          <section class="group" [id]="c.slug" [attr.aria-labelledby]="c.slug + '-title'">
            <header>
              <h2 [id]="c.slug + '-title'">{{ c.name }}</h2>
              @if (overviews[c.slug]) { <a class="overview-link" [routerLink]="['/capabilities', c.slug]">Read the {{ c.name.toLowerCase() }} overview →</a> }
              @if (c.note) { <p class="note">{{ c.note }}</p> }
              <p>{{ c.description }}</p>
            </header>
            <ul class="cards">
              @for (t of c.items; track t.slug) {
                <li class="card-item">
                  <span class="mono short">{{ t.short }}</span>
                  <h3><a [routerLink]="['/capabilities', t.slug]">{{ t.name }}</a></h3>
                  <p>{{ t.summary }}</p>
                  <span class="tags">
                    @if (details[t.slug]) { <span class="tag full">Full write-up</span> }
                    @if (t.partner) { <span class="tag partner">Partner service</span> }
                  </span>
                </li>
              }
            </ul>
          </section>
        } @empty {
          <p class="empty">No technique matches “{{ query() }}”. <button type="button" class="link" (click)="query.set('')">Show all</button></p>
        }

      </div>
    </div>

    <app-cta-band />
  `,
  styles: `
    .cap-hero{background:#e9f1f2;border-bottom:1px solid var(--line);padding:clamp(2.5rem,6vw,4.5rem) 0}
    .cap-hero h1{font-size:clamp(2.2rem,5vw,3.8rem);margin:1rem 0;line-height:1.05}
    .cap-hero p{max-width:62ch;color:var(--muted)}
    .search{display:block;max-width:34rem;margin-top:1.5rem}
    .search input{width:100%;min-height:3rem;padding:.6rem .85rem;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);color:var(--ink);font:inherit}
    .layout{display:grid;gap:2rem;padding-block:2.5rem 1rem}
    .toc{display:none}
    @media(min-width:960px){
      .layout{grid-template-columns:16rem minmax(0,1fr)}
      .toc{display:block;position:sticky;top:7rem;align-self:start;border:1px solid var(--line);background:var(--surface);padding:.75rem}
    }
    .toc p{font-size:.72rem;color:var(--muted);padding:.4rem .5rem;margin:0}
    .toc ol{list-style:none;margin:0;padding:0}
    .toc a{display:flex;justify-content:space-between;gap:.5rem;padding:.5rem;font-size:.85rem;color:var(--ink);text-decoration:none}
    .toc a:hover{background:#e9f1f2}.toc a span{color:var(--muted)}
    .groups{display:grid;gap:3rem}
    .group{scroll-margin-top:7rem}
    .group header{display:grid;gap:.35rem;margin-bottom:1.1rem;padding-bottom:.8rem;border-bottom:2px solid var(--primary)}
    .group h2{font-size:clamp(1.4rem,3vw,1.9rem)}
    .overview-link{font-size:.88rem;color:var(--primary);text-decoration:none;width:fit-content}.overview-link:hover{text-decoration:underline}
    .group header p{margin:0;color:var(--muted);max-width:70ch}
    .group header .note{font-style:italic;font-size:.9rem}
    .cards{list-style:none;margin:0;padding:0;display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,16.5rem),1fr))}
    .group-head{display:flex;flex-direction:column;gap:.5rem;padding:1.2rem 0 .2rem;border-top:3px solid var(--primary);scroll-margin-top:6rem}
    .group-head h2{font-size:1.6rem}.group-head p{margin:0;color:var(--muted);max-width:60rem}
    .toc .toc-group a{font-weight:600;margin-top:.6rem}.toc .in-group a{padding-left:1.4rem}
    .card-item{position:relative;display:flex;flex-direction:column;gap:.45rem;padding:1.1rem;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);transition:border-color 150ms ease}
    .card-item:hover{border-color:var(--primary)}
    .short{font-size:.7rem;text-transform:uppercase;color:var(--primary)}
    .card-item h3{font-size:1.05rem;line-height:1.3}
    .card-item h3 a{text-decoration:none;color:var(--ink)}
    .card-item h3 a::after{content:'';position:absolute;inset:0}
    .card-item p{margin:0;font-size:.85rem;color:var(--muted);flex:1}
    .tags{display:flex;flex-wrap:wrap;gap:.35rem}
    .tag{font-size:.7rem;padding:.15rem .5rem;border-radius:999px;border:1px solid var(--line)}
    .tag.full{background:var(--primary-soft);color:var(--primary);border-color:color-mix(in srgb,var(--primary) 30%,transparent)}
    .tag.partner{background:#fff4d6;color:#7a4b00;border-color:#e3c46a}
    .draft{padding:.5rem .7rem;font-size:.85rem;color:#7a4b00;background:#fff4d6;border:1px dashed #d9a400;border-radius:4px;margin:0}
    .empty{color:var(--muted)}.link{border:0;background:none;color:var(--primary);text-decoration:underline;cursor:pointer;font:inherit;padding:0}
  `,
})
export class CapabilitiesPage {
  protected readonly categories = CAPABILITY_CATEGORIES;
  protected readonly details: Record<string, unknown> = { ...CAPABILITY_DETAILS, ...CAPABILITY_SOURCES };
  protected readonly overviews = CATEGORY_OVERVIEWS;
  protected startsGroup(i: number) {
    const list = this.filtered();
    return !!list[i].group && (i === 0 || list[i - 1].group !== list[i].group);
  }
  protected groupName(slug?: string) {
    return CAPABILITY_GROUP_LIST.find((g) => g.slug === slug)?.name ?? '';
  }
  protected readonly total = CAPABILITY_CATEGORIES.reduce((n, c) => n + c.items.length, 0);
  protected readonly query = signal('');
  protected readonly filtered = computed(() => {
    const terms = this.query().toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return this.categories;
    return this.categories
      .map((c) => ({
        ...c,
        items: c.items.filter((t) => {
          const text = [t.name, t.short, t.summary, c.name].join(' ').toLowerCase();
          return terms.every((term) => text.includes(term));
        }),
      }))
      .filter((c) => c.items.length);
  });

  constructor() {
    // Links such as the footer's /capabilities#<category> land below the sticky header.
    const fragment = signal<string | null>(null);
    inject(ActivatedRoute).fragment.pipe(takeUntilDestroyed()).subscribe((f) => {
      fragment.set(f);
      if (f) setTimeout(() => this.scrollTo(f), 50);
    });
    afterNextRender(() => {
      const f = fragment();
      if (f) setTimeout(() => this.scrollTo(f), 50);
    });
  }

  private scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }

  protected jump(event: Event, id: string) {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', `/capabilities#${id}`);
  }
}
