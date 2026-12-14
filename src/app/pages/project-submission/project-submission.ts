import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTACT } from '../../data/site.data';
import { PageHeader } from '../../shared/page-header';

/** Sample delivery and shipping instructions, rebuilt from the lab's PDF guide. */
@Component({
  selector: 'app-project-submission-page',
  imports: [RouterLink, PageHeader],
  template: `
    <app-page-header
      eyebrow="Sample delivery"
      title="How to send your project"
      crumb="Project submission"
      lead="Sending your samples to Houston Electron Microscopy lab is straightforward. Follow the guidelines below so your samples arrive promptly and in good condition, whether you send them from within Houston or from other locations."
    >
      <div class="hero-actions">
        <a class="btn btn-primary" href="#from-houston">Sending from Houston</a>
        <a class="btn btn-outline" href="#outside-houston">Sending from outside Houston</a>
        <a class="btn btn-outline" [href]="pdfHref" download>Download PDF <span aria-hidden="true">↓</span></a>
      </div>
    </app-page-header>

    <section id="from-houston" class="section anchor">
      <div class="container two-col">
        <div class="stack">
          <span class="eyebrow">Within Houston</span>
          <h2 class="h2">Send samples from Houston</h2>
          <p class="intro">
            If you are located in Houston, you can deliver your samples directly to our laboratory or use local courier
            services. Here are the steps to follow:
          </p>
          <ol class="steps">
            @for (step of houstonSteps; track step.title; let i = $index) {
              <li>
                <span class="num mono">{{ (i + 1).toString().padStart(2, '0') }}</span>
                <div><h3>{{ step.title }}</h3><p>{{ step.text }}</p></div>
              </li>
            }
          </ol>
          <p class="note">
            <strong>Courier service.</strong> If you prefer, you can send samples via a local courier service such as
            FedEx or UPS. Please pack the samples in proper containers, including the safety data sheet (SDS) and a copy
            of your quote. You can also contact us for a pre-printed label. Make sure the courier follows the proper
            protocol for handling sensitive materials.
          </p>
        </div>
        <aside class="ship-card" aria-label="Drop-off address">
          <span class="eyebrow">Drop off at</span>
          <address>
            <strong>{{ contact.company }}</strong><br />
            Attn: {{ attn }}<br />
            {{ labAddress }}<br />{{ labCity }}
          </address>
          <dl class="facts">
            <div><dt>Phone</dt><dd><a class="text-link" [href]="contact.phoneHref">{{ contact.phone }}</a></dd></div>
            <div><dt>Operating hours</dt><dd>9 AM – 4:30 PM, business days</dd></div>
          </dl>
        </aside>
      </div>
    </section>

    <section id="outside-houston" class="section tinted anchor">
      <div class="container two-col">
        <div class="stack">
          <span class="eyebrow">Outside Houston &amp; international</span>
          <h2 class="h2">Send samples from outside of Houston</h2>
          <p class="intro">
            For our clients outside Houston, please follow these instructions so your samples are shipped correctly and
            arrive in good condition.
          </p>
          <ol class="steps">
            @for (step of outsideSteps; track step.title; let i = $index) {
              <li>
                <span class="num mono">{{ (i + 1).toString().padStart(2, '0') }}</span>
                <div>
                  <h3>{{ step.title }}</h3>
                  <p>
                    {{ step.text }}
                    @if (step.email) {
                      <a class="text-link inline" [href]="'mailto:' + step.email">{{ step.email }}</a>.
                    }
                  </p>
                </div>
              </li>
            }
          </ol>
        </div>
        <aside class="ship-card" aria-label="Shipping label address">
          <span class="eyebrow">Ship to</span>
          <address>
            <strong>{{ contact.company }}</strong><br />
            Attn: {{ attn }}<br />
            {{ labAddress }}<br />{{ labCity }}
          </address>
          <p class="muted">Need a shipping label from Houston EM? Call or email us to request one.</p>
          <a class="text-link" [href]="contact.phoneHref">{{ contact.phone }}</a>
          <a class="text-link" [href]="'mailto:' + contact.email">{{ contact.email }}</a>
        </aside>
      </div>
    </section>

    <section class="section" aria-labelledby="pdf-title">
      <div class="container pdf-row">
        <div>
          <h2 id="pdf-title">Prefer a printable copy?</h2>
          <p class="muted">The same instructions as a PDF, to print or include with your shipment.</p>
        </div>
        <a class="btn btn-outline" [href]="pdfHref" download>Download the PDF <span aria-hidden="true">↓</span></a>
      </div>
    </section>

    <section class="contact-band">
      <div class="container band">
        <div>
          <h2>Ready to send something?</h2>
          <p>Tell us about your project first. We will confirm the right analysis and a quote before anything ships.</p>
        </div>
        <a class="btn btn-light" routerLink="/contact">Inquiry about my project <span aria-hidden="true">↗</span></a>
      </div>
    </section>
  `,
  styles: `
    .hero-actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:.75rem}
    .anchor{scroll-margin-top:6rem}
    .two-col{display:grid;gap:2.5rem;align-items:start}
    @media(min-width:900px){.two-col{grid-template-columns:minmax(0,1fr) 22rem;gap:4rem}.ship-card{position:sticky;top:7rem}}
    .intro{color:var(--muted);max-width:62ch}
    .steps{list-style:none;margin:0;padding:0}
    .steps li{display:flex;gap:1.25rem;padding:1.1rem 0;border-top:1px solid var(--line)}
    .steps .num{color:var(--primary);font-size:.75rem;padding-top:.2rem}
    .steps h3{font-size:1.05rem}.steps p{color:var(--muted);font-size:.92rem;margin-top:.3rem}
    .text-link.inline{display:inline}
    .ship-card{display:flex;flex-direction:column;gap:.75rem;padding:1.5rem;background:#edf3f0;border:1px solid var(--line);border-radius:var(--radius)}
    address{font-style:normal;line-height:1.7}.muted{font-size:.85rem;color:var(--muted)}
    .facts{margin:0;display:grid;gap:.6rem}
    .facts dt{font-size:.7rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
    .facts dd{margin:.15rem 0 0;font-size:.92rem}
    .tinted{background:var(--surface);border-block:1px solid var(--line)}
    .note{padding:1rem 1.25rem;border-left:3px solid var(--primary);background:var(--primary-soft);font-size:.92rem}
    .pdf-row{display:flex;flex-wrap:wrap;gap:1.25rem;align-items:center;justify-content:space-between}
    .pdf-row h2{font-size:1.25rem;font-weight:500}.pdf-row .muted{margin-top:.35rem}
    .contact-band{background:#123e35;color:#fff;padding:3.5rem 0}
    .band{display:flex;flex-wrap:wrap;gap:1.5rem;align-items:center;justify-content:space-between}
    .band h2{font-size:clamp(1.6rem,3vw,2.2rem);font-weight:500}.band p{color:#c1d0ca;margin-top:.5rem;max-width:52ch}
    .btn-light{background:#d8e5c8;color:#173d33}
  `,
})
export class ProjectSubmissionPage {
  protected readonly contact = CONTACT;
  protected readonly pdfHref = '/docs/houston-em-sample-delivery-instructions.pdf';
  protected readonly attn = 'Dr. Shawn Liu';
  protected readonly labAddress = '12919 Southwest Fwy Ste 140';
  protected readonly labCity = 'Stafford, TX 77477-4114';

  protected readonly houstonSteps = [
    {
      title: 'Preparation',
      text: 'Make sure your samples are properly contained in leak-proof containers. Label each sample clearly with your name, contact information and any relevant sample identifiers.',
    },
    {
      title: 'Documentation',
      text: 'Include a sheet with complete information about the samples and the testing you need.',
    },
    {
      title: 'Drop-off',
      text: 'Samples can be dropped off at our laboratory during business hours, 9 AM to 4:30 PM.',
    },
  ];

  protected readonly outsideSteps: { title: string; text: string; email?: string }[] = [
    {
      title: 'Label request',
      text: 'You can print a shipping label using your own courier account or shipping company. If you need a shipping label from Houston EM, call us at 281-888-4261 or email LAB@houstonem.com to request one.',
    },
    {
      title: 'Packaging',
      text: 'Use industry-standard shipping containers for your samples (UPS is preferred over FedEx). Seal each container securely and insulate it if necessary to keep the samples intact during transit.',
    },
    {
      title: 'Labeling',
      text: 'Attach the label to your package, clearly showing our destination address (see the ship-to card).',
    },
    {
      title: 'Drop-off',
      text: 'Drop your labeled package at the nearest UPS store or any other courier location you prefer.',
    },
    {
      title: 'Shipping confirmation',
      text: 'Once your package has shipped, send us the tracking number by email to',
      email: 'shawn.liu@houstonem.com',
    },
    {
      title: 'Customs and regulations',
      text: 'International clients: fill out all customs forms accurately to prevent delays, and include all documentation needed to comply with both export and import regulations.',
    },
  ];
}
