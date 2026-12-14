import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import {
  COMMUNITY_ITEMS,
  OUTREACH_INTRO,
  OUTREACH_SECTIONS,
  SEED_GALLERY,
  SEED_NEWS,
  STUDENT_ITEMS,
  SUMMER_PROGRAMS,
  OutreachItem,
} from '../../data/outreach';
import { CONTACT } from '../../data/site.data';

@Component({
  selector: 'app-outreach-page',
  imports: [RouterLink, NgTemplateOutlet],
  template: `
    <section class="hero">
      <div class="container">
        <span class="eyebrow">Houston Electron Microscopy / Outreach</span>
        <h1>{{ intro.title }}</h1>
        <p>{{ intro.lead }}</p>
        <nav class="jump" aria-label="Outreach sections">
          @for (s of sectionList; track s.id) {
            <a [href]="'/outreach#' + s.id" (click)="jump($event, s.id)">{{ s.title }}</a>
          }
        </nav>
      </div>
    </section>

    <!-- 1. Seed program -->
    <section class="sec" [id]="sections.seed.id" aria-labelledby="seed-title">
      <div class="container stack">
        <header class="sec-head">
          <span class="eyebrow">{{ sections.seed.eyebrow }}</span>
          <h2 id="seed-title">{{ sections.seed.title }}</h2>
          <p>{{ sections.seed.intro }}</p>
          @if (sections.seed.draft) { <p class="draft">[Draft: confirm] {{ sections.seed.draft }}</p> }
        </header>
        <ul class="news">
          @for (n of news; track $index) {
            <li>
              <article class="news-card">
                <img [src]="n.image.src" [alt]="n.image.alt" loading="lazy" width="600" height="380" />
                <div class="news-body">
                  <span class="date mono">{{ n.date }}</span>
                  <h3>{{ n.title }}</h3>
                  <p>{{ n.summary }}</p>
                  @if (n.placeholder) { <span class="ph">Placeholder: news and photo to come</span> }
                </div>
              </article>
            </li>
          }
        </ul>
        <h3 class="gallery-title">Photo gallery</h3>
        <ul class="gallery">
          @for (g of gallery; track $index) {
            <li>
              <a [href]="g.src" target="_blank" rel="noopener">
                <img [src]="g.src" [alt]="g.alt" loading="lazy" width="400" height="300" />
              </a>
              <span class="cap">{{ g.caption }}</span>
            </li>
          }
        </ul>
      </div>
    </section>

    <!-- 2. Students -->
    <section class="sec alt" [id]="sections.students.id" aria-labelledby="students-title">
      <div class="container stack">
        <header class="sec-head">
          <span class="eyebrow">{{ sections.students.eyebrow }}</span>
          <h2 id="students-title">{{ sections.students.title }}</h2>
          <p>{{ sections.students.intro }}</p>
          @if (sections.students.draft) { <p class="draft">[Draft: confirm] {{ sections.students.draft }}</p> }
        </header>
        <ng-container *ngTemplateOutlet="cards; context: { $implicit: students, cls: 'four' }" />
      </div>
    </section>

    <!-- 3. Summer programs -->
    <section class="sec" [id]="sections.summer.id" aria-labelledby="summer-title">
      <div class="container stack">
        <header class="sec-head">
          <span class="eyebrow">{{ sections.summer.eyebrow }}</span>
          <h2 id="summer-title">{{ sections.summer.title }}</h2>
          <p>{{ sections.summer.intro }}</p>
          @if (sections.summer.draft) { <p class="draft">[Draft: confirm] {{ sections.summer.draft }}</p> }
        </header>
        <ng-container *ngTemplateOutlet="cards; context: { $implicit: summer, cls: 'two' }" />
        <p class="apply">Interested in a summer program? Email <a [href]="'mailto:' + contact.email">{{ contact.email }}</a> or <a routerLink="/contact">contact the lab</a>.</p>
      </div>
    </section>

    <!-- 4. Community -->
    <section class="sec alt" [id]="sections.community.id" aria-labelledby="community-title">
      <div class="container stack">
        <header class="sec-head">
          <span class="eyebrow">{{ sections.community.eyebrow }}</span>
          <h2 id="community-title">{{ sections.community.title }}</h2>
          <p>{{ sections.community.intro }}</p>
          @if (sections.community.draft) { <p class="draft">[Draft: confirm] {{ sections.community.draft }}</p> }
        </header>
        <ng-container *ngTemplateOutlet="cards; context: { $implicit: community, cls: 'three' }" />
      </div>
    </section>

    <ng-template #cards let-items let-cls="cls">
      <ul class="cards" [class]="cls">
        @for (c of asItems(items); track $index) {
          <li class="card-item">
            <h3>{{ c.title }}</h3>
            <p>{{ c.text }}</p>
            @if (c.facts?.length) {
              <ul class="facts">@for (f of c.facts; track f) { <li>{{ f }}</li> }</ul>
            }
            @if (c.placeholder) { <span class="ph">Placeholder: confirm details</span> }
          </li>
        }
      </ul>
    </ng-template>
  `,
  styles: `
    .hero{background:#e9f1f2;border-bottom:1px solid var(--line);padding:clamp(2.5rem,6vw,4.5rem) 0}
    .hero h1{font-size:clamp(2.2rem,5vw,3.8rem);margin:1rem 0;line-height:1.05}
    .hero p{max-width:60ch;color:var(--muted)}
    .jump{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1.5rem}
    .jump a{padding:.45rem .9rem;border:1px solid var(--line);border-radius:999px;background:var(--surface);font-size:.85rem;color:var(--ink);text-decoration:none}
    .jump a:hover{border-color:var(--primary);color:var(--primary)}
    .sec{padding-block:3.5rem;scroll-margin-top:6rem}
    .sec.alt{background:var(--surface);border-block:1px solid var(--line)}
    .stack{display:grid;gap:1.5rem}
    .sec-head{display:grid;gap:.5rem;max-width:60rem}
    .sec-head h2{font-size:clamp(1.6rem,3.4vw,2.3rem)}
    .sec-head p{margin:0;color:var(--muted)}
    .draft{padding:.45rem .65rem;font-size:.82rem;color:#7a4b00 !important;background:#fff4d6;border:1px dashed #d9a400;border-radius:4px}
    .ph{display:inline-block;width:fit-content;font-size:.72rem;padding:.15rem .5rem;border-radius:999px;background:#fff4d6;color:#7a4b00;border:1px solid #e3c46a}
    ul{list-style:none;margin:0;padding:0}
    .news{display:grid;gap:1.25rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,18rem),1fr))}
    .news-card{height:100%;display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden}
    .news-card img{width:100%;aspect-ratio:16/10;height:auto;object-fit:cover;background:var(--ink)}
    .news-body{display:flex;flex-direction:column;gap:.45rem;padding:1rem 1.1rem 1.2rem;flex:1}
    .date{font-size:.72rem;text-transform:uppercase;color:var(--primary)}
    .news-body h3{font-size:1.1rem}.news-body p{margin:0;font-size:.9rem;color:var(--muted);flex:1}
    .gallery-title{font-size:1.15rem;margin-top:1rem}
    .gallery{display:grid;gap:.75rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,12rem),1fr))}
    .gallery li{display:grid;gap:.3rem}
    .gallery img{display:block;width:100%;aspect-ratio:4/3;height:auto;object-fit:cover;border-radius:var(--radius);background:var(--ink);transition:transform 150ms ease}
    .gallery a:hover img{transform:scale(1.02)}
    .cap{font-size:.72rem;color:var(--muted)}
    .cards{display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr))}
    .cards.two{grid-template-columns:repeat(auto-fill,minmax(min(100%,22rem),1fr))}
    .card-item{display:flex;flex-direction:column;gap:.55rem;padding:1.25rem;background:var(--background);border:1px solid var(--line);border-top:3px solid var(--primary);border-radius:var(--radius)}
    .sec:not(.alt) .card-item{background:var(--surface)}
    .card-item h3{font-size:1.1rem}.card-item p{margin:0;font-size:.9rem;color:var(--muted);flex:1}
    .facts{display:flex;flex-wrap:wrap;gap:.4rem}
    .facts li{font-size:.75rem;padding:.2rem .6rem;border-radius:999px;background:var(--primary-soft);color:var(--primary)}
    .apply{margin:0;font-size:.95rem}
    .apply a{color:var(--primary)}
  `,
})
export class OutreachPage {
  protected readonly intro = OUTREACH_INTRO;
  protected readonly sections = OUTREACH_SECTIONS;
  protected readonly sectionList = Object.values(OUTREACH_SECTIONS);
  protected readonly news = SEED_NEWS;
  protected readonly gallery = SEED_GALLERY;
  protected readonly students = STUDENT_ITEMS;
  protected readonly summer = SUMMER_PROGRAMS;
  protected readonly community = COMMUNITY_ITEMS;
  protected readonly contact = CONTACT;

  protected asItems(items: unknown): OutreachItem[] {
    return items as OutreachItem[];
  }

  protected jump(event: Event, id: string) {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', `/outreach#${id}`);
  }
}
