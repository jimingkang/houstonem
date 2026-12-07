import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { CONTACT, NAV } from '../data/site.data';
import { BrandMark } from '../shared/brand-mark';

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, BrandMark],
  template: `
    <div class="utility">
      <div class="container utility-inner">
        <em class="motto utility-motto">Focus. See. Solve.</em>
        <div class="utility-links">
          <a [href]="contact.phoneHref">{{ contact.phone }}</a>
          <a [href]="'mailto:' + contact.email">{{ contact.email }}</a>
        </div>
      </div>
    </div>

    <header class="bar">
      <div class="container bar-inner">
        <a routerLink="/" class="brand" aria-label="Houston Electron Microscopy home">
          <app-brand-mark />
          <span class="brand-text">
            <strong>Houston Electron Microscopy</strong>
            <span class="mono brand-sub">Advanced Materials Analysis and Industrial Consulting Laboratory</span>
          </span>
        </a>

        <button
          type="button"
          class="menu-toggle"
          [attr.aria-expanded]="open()"
          aria-controls="primary-nav"
          (click)="open.set(!open())"
        >
          <span class="sr-only">{{ open() ? 'Close menu' : 'Open menu' }}</span>
          <span class="bars" [class.is-open]="open()" aria-hidden="true"><i></i><i></i><i></i></span>
        </button>

        <nav id="primary-nav" class="nav" [class.is-open]="open()" aria-label="Primary">
          <ul>
            @for (item of nav; track item.link) {
              <li>
                <a
                  [routerLink]="item.link"
                  routerLinkActive="active"
                  [routerLinkActiveOptions]="{ exact: item.link === '/' }"
                  ariaCurrentWhenActive="page"
                  >{{ item.label }}</a
                >
              </li>
            }
            <li><a class="portal-link" routerLink="/portal" routerLinkActive="active" ariaCurrentWhenActive="page">Client Portal ↗</a></li>
          </ul>
          <a class="btn contact-btn" routerLink="/contact" routerLinkActive="is-current" ariaCurrentWhenActive="page">Contact</a>
        </nav>
      </div>
    </header>
  `,
  styles: `
    .nav ul a.portal-link { font-weight: 600; color: var(--ink); }
    .contact-btn { display: inline-flex; align-items: center; justify-content: center; padding: 0.6rem 1.3rem; background: var(--deep); color: #fff; border: 1px solid var(--deep); border-radius: var(--radius, 4px); font-size: 0.8125rem; font-weight: 600; text-decoration: none; white-space: nowrap; width: fit-content; }
    .contact-btn:hover, .contact-btn:focus-visible, .contact-btn.is-current { background: var(--primary); border-color: var(--primary); color: #fff; }
    .utility {
      background: var(--ink);
      color: color-mix(in srgb, var(--on-ink) 78%, var(--ink));
      font-size: 0.8125rem;
    }
    .utility-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      min-height: 2.25rem;
    }
    .utility-inner > .utility-motto {
      display: none;
      font-size: 0.875rem;
      color: var(--accent);
    }
    .utility-links {
      display: flex;
      gap: 1.25rem;
      margin-inline: auto;
    }
    .utility a {
      color: var(--on-ink);
      text-decoration: none;
    }
    .utility a:hover {
      text-decoration: underline;
    }
    @media (min-width: 640px) {
      .utility-inner > .utility-motto {
        display: inline;
      }
      .utility-links {
        margin-inline: 0;
      }
    }

    .bar {
      position: sticky;
      top: 0;
      z-index: 40;
      background: color-mix(in srgb, var(--surface) 92%, transparent);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--line);
    }
    .bar-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
      min-height: 5.5rem;
    }
    .brand {
      --mark-size: 3rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 0;
      text-decoration: none;
    }
    .brand-text {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }
    .brand-text strong {
      font-size: 20px;
      font-weight: 600;
      line-height: 1.1;
      letter-spacing: -0.01em;
    }
    .brand {
      min-width: 0;
    }
    .brand-text {
      min-width: 0;
    }
    .brand-text .mono {
      margin-top: 0.25rem;
      font-size: 0.6875rem;
      color: var(--muted);
      letter-spacing: 0.02em;
      line-height: 1.3;
      max-width: 17rem;
      margin-top: 0.125rem;
    }
    @media (max-width: 479px) {
      .brand-text strong {
        font-size: 18px;
      }
      .brand-text .mono {
        font-size: 0.625rem;
        max-width: 13.5rem;
      }
    }
    @media (max-width: 359px) {
      .brand {
        --mark-size: 2.5rem;
        gap: 0.5rem;
      }
      .brand-text strong {
        font-size: 18px;
      }
      .brand-text .mono {
        font-size: 0.625rem;
      }
    }
    @media (min-width: 640px) {
      .brand {
        --mark-size: 3.75rem;
        gap: 1rem;
      }
      .brand-text strong {
        font-size: 25px;
      }
      .brand-text .mono {
        font-size: 0.8125rem;
      }
    }

    .menu-toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.75rem;
      height: 2.75rem;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      background: var(--surface);
      cursor: pointer;
    }
    .bars {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 18px;
    }
    .bars i {
      display: block;
      height: 2px;
      background: var(--ink);
      transition: transform 200ms ease, opacity 200ms ease;
    }
    .bars.is-open i:nth-child(1) {
      transform: translateY(6px) rotate(45deg);
    }
    .bars.is-open i:nth-child(2) {
      opacity: 0;
    }
    .bars.is-open i:nth-child(3) {
      transform: translateY(-6px) rotate(-45deg);
    }

    .nav {
      display: none;
      position: absolute;
      inset: 100% 0 auto 0;
      flex-direction: column;
      gap: 1rem;
      padding: 1rem 1.25rem 1.5rem;
      background: var(--surface);
      border-bottom: 1px solid var(--line);
    }
    .nav.is-open {
      display: flex;
    }
    .nav ul {
      display: flex;
      flex-direction: column;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .nav ul a {
      display: block;
      padding: 0.75rem 0;
      border-bottom: 1px solid var(--line);
      font-weight: 500;
      text-decoration: none;
    }
    .nav ul a.active {
      color: var(--primary);
    }

    @media (min-width: 1200px) {
      .menu-toggle {
        display: none;
      }
      .nav,
      .nav.is-open {
        position: static;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 1rem;
        padding: 0;
        background: none;
        border: 0;
      }
      .nav ul {
        flex-direction: row;
        gap: 0.25rem;
      }
      .nav ul a {
        position: relative;
        padding: 0.5rem 0.4rem;
        border: 0;
        font-size: 0.8125rem;
        color: var(--muted);
        white-space: nowrap;
      }
      .nav ul a:hover {
        color: var(--ink);
      }
      .nav ul a.active {
        color: var(--ink);
      }
      .nav ul a.active::after {
        content: '';
        position: absolute;
        left: 0.625rem;
        right: 0.625rem;
        bottom: -0.875rem;
        height: 2px;
        background: var(--primary);
      }
    }
  `,
})
export class SiteHeader {
  // About, SEM/EDX and Micro FT-IR stay reachable from the footer and page links,
  // but are left out of the header tabs.
  private static readonly HIDDEN = new Set(['/about', '/sem-edx', '/micro-ftir']);
  // Contact is the button after Client Portal, so it is left out of the list.
  protected readonly nav = NAV.filter(item => !SiteHeader.HIDDEN.has(item.link) && item.link !== '/contact');
  protected readonly contact = CONTACT;
  protected readonly open = signal(false);

  constructor() {
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.open.set(false));
  }
}
