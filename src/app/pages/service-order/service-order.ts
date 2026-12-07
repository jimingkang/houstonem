import { Component, computed, inject, input } from '@angular/core';
import { ServiceRequestForm } from '../../shared/service-request-form';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SERVICES } from '../../data/site.data';
import { SERVICE_PRICING, quoteSampleCount } from '../../data/service-pricing';

@Component({
  selector: 'app-service-order',
  imports: [RouterLink, ServiceRequestForm],
  template: `
    <section class="container order-page">
      <a class="text-link" routerLink="/services">← All services</a>
      @if (service(); as entry) {
        <span class="eyebrow">Service request</span>
        <h1>{{ entry.title }}</h1>
        @if (price(); as rate) {
          @if (rate.startingUsd === null) {
            <p>This preparation is included with eligible SEM work and cannot be ordered separately.</p>
            <a class="btn btn-primary" routerLink="/services/sem">View SEM services ↗</a>
          } @else {
            <div class="layout">
              <div class="card summary">
                <h2>Request summary</h2>
                <p>{{ entry.summary }}</p>
                <dl><div><dt>Quantity</dt><dd>{{ quantity() }} {{ rate.unit === 'sample' ? 'specimen' : rate.unit }}{{ quantity() === 1 ? '' : 's' }}</dd></div>
                <div class="total"><dt>Price</dt><dd>To be confirmed by the lab</dd></div></dl>
                <p class="note">The lab reviews your request and confirms scope, turnaround and the price, which then appears in your Client Portal. No payment is collected now.</p>
                <a class="text-link" [routerLink]="['/services', entry.slug]">Review service details ↗</a>
              </div>
              <div class="card"><app-service-request-form [slug]="entry.slug" [quantity]="quantity()" /></div>
            </div>
          }
        }
      } @else { <h1>Service not found</h1><p>Choose a service from the catalog.</p> }
    </section>
  `,
  styles: `
    .order-page{padding-block:3rem 6rem;display:grid;gap:1.1rem}.order-page>.text-link{width:fit-content}.order-page h1{font-size:clamp(2rem,5vw,3.5rem)}.layout{display:grid;gap:1rem;align-items:start;margin-top:.75rem}.summary,.receipt{background:#edf3f3}.card h2{font-size:1.35rem}.card p{font-size:.9rem}.receipt .mono{overflow-wrap:anywhere}.card .btn{width:fit-content}.summary dl{margin:0}.summary dl>div{display:flex;justify-content:space-between;gap:.75rem;padding:.65rem 0;border-top:1px solid var(--line);font-size:.87rem}.summary dd{margin:0;text-align:right}.total{font-weight:650}.note{color:var(--muted)}.optional{font-weight:400;color:var(--muted)}form{display:grid;gap:1rem}label{display:grid;gap:.3rem;font-size:.85rem;font-weight:550}input:not([type=file]),textarea{width:100%;border:1px solid var(--line);border-radius:var(--radius);padding:.65rem;background:white;color:var(--ink);font:inherit}textarea{resize:vertical}.error{color:#8a3326}button:disabled{opacity:.55;cursor:default}@media(min-width:800px){.layout{grid-template-columns:minmax(0,1fr) minmax(0,1.2fr)}}
  `,
})
export class ServiceOrderPage {
  readonly slug = input.required<string>();
  private readonly route = inject(ActivatedRoute);
  protected readonly service = computed(() => SERVICES.find(entry => entry.slug === this.slug()));
  protected readonly price = computed(() => this.service() && SERVICE_PRICING[this.slug()]);
  protected readonly quantity = computed(() => this.price()?.unit === 'sample' ? quoteSampleCount(this.route.snapshot.queryParamMap.get('samples')) : 1);
}
