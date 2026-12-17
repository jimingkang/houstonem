import { Component, ViewEncapsulation, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Router } from '@angular/router';

/** One imported HEM capabilities page (public/capabilities/<source>.json). */
export interface RichPage {
  source: string;
  title: string;
  crumb: string;
  lede: string;
  facts: string;
  figure: string;
  heroExtra: string;
  sections: { id: string; title: string; nav: string; html: string }[];
  credit: string;
  /** Notice shown above the page, e.g. an open registration. */
  banner?: string;
  /** The page's own CSS, already scoped to .cap-rich .rich by the importer. */
  css?: string;
}

/**
 * Renders an imported capability page inside the site's capability layout: an
 * on-page menu, then the key facts and lead figure, then each section of the page.
 * The HTML is the lab's own content bundled with the site (not user input), so it is
 * trusted as is; inline SVG diagrams need that.
 */
@Component({
  selector: 'app-capability-rich',
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (page().css) { <div hidden [innerHTML]="cssHtml()"></div> }
    @if (page().banner) { <div class="cap-banner cap-rich" (click)="onClick($event)"><div class="rich" [innerHTML]="bannerHtml()"></div></div> }
    <div class="container doc cap-rich" (click)="onClick($event)">
      <nav class="on-page" aria-label="On this page">
        <p class="mono">ON THIS PAGE</p>
        <ol>
          @if (hasIntro()) { <li><a [href]="base() + '#overview'">{{ introLabel() }}</a></li> }
          @for (s of page().sections; track s.id) {
            <li><a [href]="base() + '#' + s.id">{{ s.nav }}</a></li>
          }
        </ol>
      </nav>

      <article class="body">
        @if (hasIntro()) {
          <section id="overview" class="sec">
            @if (page().crumb) { <span class="eyebrow">{{ page().crumb }}</span> }
            <h2 class="h2">{{ page().title }}</h2>
            @if (page().heroExtra) { <div class="rich" [innerHTML]="hero().heroExtra"></div> }
            @if (page().facts) { <div class="rich" [innerHTML]="hero().facts"></div> }
            @if (page().figure) { <div class="rich" [innerHTML]="hero().figure"></div> }
          </section>
        }
        @for (s of sections(); track s.id) {
          <section class="sec" [id]="s.id">
            <h2 class="h2">{{ s.title }}</h2>
            <div class="rich" [innerHTML]="s.html"></div>
          </section>
        }
        @if (page().credit) { <p class="credit">{{ page().credit }}</p> }
      </article>
    </div>
  `,
  styles: `
    .cap-rich.doc{display:grid;gap:2rem;padding-block:2.5rem 2rem}
    .cap-rich .on-page{display:none}
    @media(min-width:1024px){
      .cap-rich.doc{grid-template-columns:13rem minmax(0,1fr)}
      .cap-rich .on-page{display:block;position:sticky;top:7rem;align-self:start;border-left:2px solid var(--line);padding-left:1rem;max-height:calc(100vh - 8rem);overflow:auto}
    }
    .cap-rich .on-page p{font-size:.72rem;color:var(--muted);margin:0 0 .5rem}
    .cap-rich .on-page ol{list-style:none;margin:0;padding:0;display:grid;gap:.4rem}
    .cap-rich .on-page a{font-size:.85rem;color:var(--ink);text-decoration:none}.cap-rich .on-page a:hover{color:var(--primary)}
    .cap-rich .body{display:grid;gap:3rem;min-width:0;max-width:62rem}
    .cap-rich .sec{display:grid;gap:1rem;scroll-margin-top:7rem;min-width:0}
    .cap-rich .sec + .sec{padding-top:2.5rem;border-top:1px solid var(--line)}
    .cap-rich .credit{font-size:.8rem;color:var(--muted);margin:0}

    /* Content of the imported pages, restyled in the site's palette. */
    .cap-rich{--rule:var(--line);--blue:var(--primary);--bg:var(--surface);--mute:var(--muted);--band:var(--background);--card:var(--surface);--warn:#9a3412}
    .cap-banner .rich .banner{background:var(--deep);color:#fff;padding:14px max(5vw,16px);text-align:center;font-size:clamp(1.15rem,2.2vw,1.5rem);font-weight:600;line-height:1.3}
    .cap-banner .rich .banner small{display:block;font-size:.9rem;font-weight:400;opacity:.85;margin-top:4px}
    .cap-banner .rich .banner a{color:inherit}
    .cap-rich .rich{min-width:0;line-height:1.7}
    .cap-rich .rich *{min-width:0}
    .cap-rich .rich p{margin:0 0 1rem;max-width:75ch}
    .cap-rich .rich h3{font-size:1.2rem;margin:1.4rem 0 .6rem;line-height:1.3}
    .cap-rich .rich a{color:var(--primary)}
    .cap-rich .rich img,.cap-rich .rich svg{max-width:100%;height:auto;display:block}
    .cap-rich .rich svg{background:#fff}
    .cap-rich .rich svg text{font-family:var(--font-sans)}
    .cap-rich .rich figure{margin:0 0 1.4rem}
    .cap-rich .rich figure img,.cap-rich .rich figure svg{width:100%;border:1px solid var(--line);border-radius:var(--radius)}
    .cap-rich .rich img{width:100%}
    .cap-rich .rich figcaption{font-size:.82rem;color:var(--muted);margin-top:.5rem;line-height:1.55}
    .cap-rich .rich figcaption b{color:var(--ink)}
    .cap-rich .rich .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr));gap:clamp(1rem,3vw,2.25rem)}
    .cap-rich .rich .three{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr));gap:1.25rem}
    .cap-rich .rich .scroll{overflow-x:auto}
    .cap-rich .rich table{border-collapse:collapse;width:100%;font-size:.86rem;margin:0 0 1.1rem;background:var(--surface)}
    .cap-rich .rich th,.cap-rich .rich td{text-align:left;vertical-align:top;padding:.45rem .65rem;border-bottom:1px solid var(--line)}
    .cap-rich .rich th{font-weight:600;background:var(--primary-soft)}
    .cap-rich .rich td.n{font-variant-numeric:tabular-nums;white-space:nowrap}
    .cap-rich .rich ul.tight{margin:0 0 1rem;padding-left:1.2rem}.cap-rich .rich ul.tight li{margin:.25rem 0}
    .cap-rich .rich .facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.9rem}
    .cap-rich .rich .facts div{border-top:2px solid var(--primary);padding-top:.4rem}
    .cap-rich .rich .facts strong{display:block;font-size:1.35rem;font-weight:600;color:var(--deep);line-height:1.2}
    .cap-rich .rich .facts span{font-size:.82rem;color:var(--muted)}
    .cap-rich .rich .tag{display:inline-block;font-size:.78rem;color:var(--deep);background:var(--primary-soft);border-radius:999px;padding:.12rem .6rem;margin:0 .35rem .35rem 0}
    .cap-rich .rich .note{font-size:.84rem;color:var(--muted);border-left:3px solid var(--line);padding-left:.75rem}
    .cap-rich .rich .summary{background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--primary);padding:1rem 1.25rem;margin:0 0 1.5rem;border-radius:var(--radius)}
    .cap-rich .rich .summary h3{margin:0 0 .5rem;font-size:1.1rem}
    .cap-rich .rich .summary dl{display:grid;grid-template-columns:minmax(0,10rem) minmax(0,1fr);gap:.4rem 1.1rem;margin:0}
    .cap-rich .rich .summary dt{font-weight:600;color:var(--deep)}
    .cap-rich .rich .summary dd{margin:0}
    .cap-rich .rich .case{display:block;padding:1.5rem;margin:0 0 1.5rem;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);scroll-margin-top:7rem}
    .cap-rich .rich .case > h3{margin-top:0}
    .cap-rich .rich .case p b.k{color:var(--deep)}
    .cap-rich .rich .outcome{border-left:4px solid var(--primary);background:var(--primary-soft);padding:.65rem .9rem;margin:0 0 1rem;max-width:none}
    .cap-rich .rich ol.refs{font-size:.85rem;padding-inline-start:1.6em;margin:0}
    .cap-rich .rich ol.refs li{margin:.45em 0}
    .cap-rich .rich ol.refs a{word-break:break-word}
    .cap-rich .rich video{max-width:100%;height:auto;display:block;background:#000}
    @media(max-width:600px){
      .cap-rich .rich .summary dl{grid-template-columns:minmax(0,1fr)}
      .cap-rich .rich table{font-size:.8rem}
      .cap-rich .rich .stack thead{display:none}
      .cap-rich .rich .stack tr{display:grid;padding-block:.6rem;border-bottom:1px solid var(--line)}
      .cap-rich .rich .stack td{display:flow-root;border:0;padding:.2rem 0;padding-inline-start:8em}
      .cap-rich .rich .stack td::before{content:attr(data-l);float:inline-start;width:7.5em;margin-inline-start:-8em;color:var(--muted)}
      .cap-rich .rich .stack td:empty{display:none}
    }
    @media print{.cap-rich .on-page{display:none}.cap-rich.doc{display:block}.cap-rich .rich .case{break-inside:avoid-page}}
  `,
})
export class CapabilityRich {
  readonly page = input.required<RichPage>();
  /** Path of the page this is shown on, for the on-page links. */
  readonly base = input.required<string>();

  private readonly sanitizer = inject(DomSanitizer);
  private readonly router = inject(Router);

  protected readonly introLabel = computed(() => (this.page().sections.some((s) => s.nav.trim().toLowerCase() === 'overview') ? 'At a glance' : 'Overview'));
  protected readonly hasIntro = computed(() => !!(this.page().facts || this.page().figure || this.page().heroExtra));
  protected readonly cssHtml = computed(() => this.trust('<style>' + (this.page().css ?? '') + '</style>'));
  protected readonly bannerHtml = computed(() => this.trust(this.page().banner ?? ''));
  protected readonly hero = computed(() => {
    const p = this.page();
    return { heroExtra: this.trust(p.heroExtra), facts: this.trust(p.facts), figure: this.trust(p.figure) };
  });
  protected readonly sections = computed(() =>
    this.page().sections.map((s) => ({ ...s, html: this.trust(s.html) })),
  );

  protected trust(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  /** In-page and site links inside the imported HTML go through the router, not a full reload. */
  protected onClick(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const a = (event.target as HTMLElement).closest('a');
    const href = a?.getAttribute('href');
    if (!a || !href || a.target === '_blank') return;
    if (href.startsWith('#')) {
      event.preventDefault();
      this.scrollTo(href.slice(1));
      history.replaceState(null, '', this.base() + href);
      return;
    }
    if (!href.startsWith('/')) return;
    event.preventDefault();
    const [path, frag] = href.split('#');
    if (path === this.base()) {
      if (frag) { this.scrollTo(frag); history.replaceState(null, '', href); }
      return;
    }
    this.router.navigateByUrl(href).then(() => frag && setTimeout(() => this.scrollTo(frag), 300));
  }

  private scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
