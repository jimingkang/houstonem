import { Component, DestroyRef, inject, signal } from '@angular/core';

interface Slide { src: string; alt: string; }

/** Full-width banner carousel. Banners are shown whole (never cropped) at their natural 1600×398 ratio. */
@Component({
  selector: 'app-lab-carousel',
  template: `
    <section class="carousel" aria-roledescription="carousel" aria-label="Houston Electron Microscopy laboratory"
      (mouseenter)="hovered.set(true)" (mouseleave)="hovered.set(false)"
      (focusin)="focused.set(true)" (focusout)="focused.set(false)" (keydown)="onKey($event)">
      <div class="viewport" (touchstart)="touchX = $event.touches[0].clientX" (touchend)="onSwipe($event)">
        @for (slide of slides; track slide.src; let i = $index) {
          <div class="slide" [class.active]="i === index()" role="group" aria-roledescription="slide"
            [attr.aria-label]="(i + 1) + ' of ' + slides.length" [attr.aria-hidden]="i !== index()" [inert]="i !== index()">
            <img [src]="slide.src" [alt]="slide.alt" width="1600" height="398" loading="lazy">
          </div>
        }
        <button type="button" class="arrow prev" (click)="prev()" aria-label="Previous slide">‹</button>
        <button type="button" class="arrow next" (click)="next()" aria-label="Next slide">›</button>
      </div>
      <div class="bar container">
        <span class="label">YOUR MATERIALS. OUR FULL ATTENTION.</span>
        <div class="controls">
          <button type="button" class="bar-arrow" (click)="prev()" aria-label="Previous slide">‹</button>
          <div class="dots">
            @for (slide of slides; track slide.src; let i = $index) {
              <button type="button" class="dot" [class.active]="i === index()" (click)="go(i)"
                [attr.aria-label]="'Show slide ' + (i + 1) + ' of ' + slides.length" [attr.aria-current]="i === index() ? 'true' : null"></button>
            }
          </div>
          <button type="button" class="bar-arrow" (click)="next()" aria-label="Next slide">›</button>
          <button type="button" class="pause" (click)="paused.set(!paused())"
            [attr.aria-label]="paused() ? 'Start automatic slide show' : 'Stop automatic slide show'">{{ paused() ? '▶' : '❚❚' }}</button>
        </div>
      </div>
      <p class="sr-only" aria-live="polite">Slide {{ index() + 1 }} of {{ slides.length }}</p>
    </section>
  `,
  styles: `
    :host{display:block}
    .viewport{max-width:1920px;margin-inline:auto}
    .viewport{position:relative;aspect-ratio:1600/398;background:#152c2f;overflow:hidden}
    .slide{position:absolute;inset:0;opacity:0;transition:opacity .7s ease;pointer-events:none}
    .slide.active{opacity:1;pointer-events:auto}
    .slide img{display:block;width:100%;height:100%;object-fit:contain}
    .arrow{position:absolute;top:50%;transform:translateY(-50%);z-index:1;display:grid;place-items:center;width:40px;height:40px;border:0;border-radius:50%;background:#0f3c41b3;color:#fff;font-size:26px;line-height:1;cursor:pointer;opacity:0;transition:opacity .2s,background .2s}
    .viewport:hover .arrow{opacity:.85}
    .arrow:hover,.arrow:focus-visible{opacity:1;background:#0f3c41}
    .arrow:focus-visible,.bar-arrow:focus-visible,.dot:focus-visible,.pause:focus-visible{outline:2px solid var(--primary);outline-offset:2px}
    .prev{left:12px}.next{right:12px}
    .bar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-top:14px}
    .label{font:9px var(--font-mono);letter-spacing:.06em;color:var(--muted)}
    .controls{display:flex;align-items:center;gap:12px}
    .dots{display:flex;gap:4px}
    .dot{width:24px;height:24px;border:0;padding:0;background:none;cursor:pointer;display:grid;place-items:center}
    .dot::before{content:"";width:9px;height:9px;border-radius:50%;background:#b7c9cb;transition:background .2s,transform .2s}
    .dot.active::before{background:var(--primary);transform:scale(1.25)}
    .pause{width:28px;height:28px;border:1px solid var(--line);border-radius:50%;background:#fff;color:var(--ink);font-size:9px;cursor:pointer}
    .bar-arrow{display:none;width:28px;height:28px;border:1px solid var(--line);border-radius:50%;background:#fff;color:var(--ink);font-size:18px;line-height:1;cursor:pointer;place-items:center;padding:0 0 2px}
    .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
    @media(hover:none),(max-width:700px){.arrow{display:none}.bar-arrow{display:grid}}
    @media(max-width:700px){.bar{gap:10px}.controls{gap:6px}.label{font-size:8px}}@media(max-width:480px){.label{display:none}.bar{justify-content:center}}
    @media(prefers-reduced-motion:reduce){.slide{transition:none}}
  `,
})
export class LabCarousel {
  protected readonly slides: Slide[] = [
    { src: '/images/banner-remote.jpg', alt: 'Your SEM/EDS Department: the Thermo Scientific SEM workstation at Houston Electron Microscopy, with remote viewing and conference sessions' },
    { src: '/images/banner-sem-eds.jpg', alt: 'SEM/EDS analysis: fractography, deposit, particle, PDC leach depth, corrosion and coatings analysis' },
    { src: '/images/banner-xray-mapping.jpg', alt: 'Always-on X-ray mapping for the best EDS analysis: SEM images overlaid with O, Al, Si, S and Fe element maps' },
  ];
  protected readonly index = signal(0);
  protected readonly paused = signal(typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);

  constructor() {
    const timer = setInterval(() => {
      if (!this.paused() && !this.hovered() && !this.focused() && !document.hidden) this.next();
    }, 6000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected go(i: number) { this.index.set((i + this.slides.length) % this.slides.length); }
  protected next() { this.go(this.index() + 1); }
  protected prev() { this.go(this.index() - 1); }
  protected touchX = 0;
  protected onSwipe(e: TouchEvent) {
    const dx = e.changedTouches[0].clientX - this.touchX;
    if (Math.abs(dx) > 40) dx < 0 ? this.next() : this.prev();
  }
  protected onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') { this.next(); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { this.prev(); e.preventDefault(); }
  }
}
