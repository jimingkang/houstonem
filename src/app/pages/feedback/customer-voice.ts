import { Component } from '@angular/core';
import { CONTACT } from '../../data/site.data';

import { CUSTOMER_VOICE } from '../../data/customer-voice';

@Component({
  selector: 'app-customer-voice',
  template: `
    <section class="voice" aria-labelledby="customer-voice-title">
      <div class="container">
        <div class="board">
          <h2 id="customer-voice-title">Customer Voice <span class="dash" aria-hidden="true">–</span> <em class="motto">{{ motto }}</em></h2>
          <ol>
            @for (item of quotes; track item.role; let odd = $odd) {
              <li [class.right]="odd" [attr.data-tone]="item.tone">
                <p class="role">{{ item.role }}</p>
                <blockquote [class]="item.style">
                  @if ('subject' in item) { <p class="subject"><strong>Subject:</strong> {{ item.subject }}</p> }
                  <p>{{ item.quote }}</p>
                </blockquote>
              </li>
            }
          </ol>
        </div>
      </div>
    </section>
  `,
  styles: `
    .voice { padding-block: 3rem 1rem; }
    .board {
      position: relative; padding: 0 1.5rem 2rem; background: #fff; border: 1px solid var(--line);
      border-top: 6px solid #2f5fa7; box-shadow: 0 10px 30px rgb(0 0 0 / 6%); overflow: hidden;
    }
    .board::after {
      content: 'Excellence in Service'; position: absolute; right: -1rem; bottom: 0.5rem; font: 800 clamp(2.5rem, 8vw, 5.5rem)/1 var(--font-sans);
      color: rgb(47 95 167 / 5%); white-space: nowrap; pointer-events: none; transform: rotate(-6deg);
    }
    h2 {
      margin: 0 0 2rem; padding: 1.25rem 0 0.6rem; border-bottom: 3px solid #2f5fa7;
      color: #23548f; font-size: clamp(1.6rem, 4vw, 2.4rem); font-weight: 700; letter-spacing: -0.01em;
    }
    h2 .dash { font-size: 0.55em; color: var(--ink); margin-inline: 0.15em 0.3em; }
    h2 em.motto { font-size: 0.6em; text-transform: none; }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.75rem; position: relative; z-index: 1; }
    li { display: flex; flex-direction: column; align-items: flex-start; gap: 0.6rem; max-width: 44rem; }
    li.right { align-items: flex-end; margin-left: auto; text-align: right; }
    .role { margin: 0; font-weight: 700; font-size: 0.95rem; color: var(--tone); }
    blockquote {
      margin: 0; padding: 0.8rem 1.1rem; background: #fff; text-align: left; color: #1b1b1b;
      border: 2px solid color-mix(in srgb, var(--tone) 55%, transparent);
      box-shadow: 0 0 0 4px color-mix(in srgb, var(--tone) 14%, transparent), 0 0 18px color-mix(in srgb, var(--tone) 35%, transparent);
      font-family: Calibri, 'Segoe UI', var(--font-sans); font-size: 1.1rem; line-height: 1.45;
    }
    blockquote p { margin: 0; white-space: pre-line; }
    blockquote p + p { margin-top: 0.4rem; }
    blockquote.shout { color: #e0262a; font-size: clamp(1.5rem, 4vw, 2rem); font-family: Arial, var(--font-sans); }
    blockquote.mail { font-size: 0.95rem; }
    blockquote.mail p:last-child { color: #d0661e; font-weight: 700; }
    .subject { color: #1b1b1b; }
    blockquote.large { font-size: clamp(1.3rem, 3.4vw, 1.75rem); }
    li[data-tone='orange'] { --tone: #e07b2a; }
    li[data-tone='green'] { --tone: #3a7d32; }
    li[data-tone='blue'] { --tone: #2f6a9a; }
    li[data-tone='purple'] { --tone: #a0329b; }
    li[data-tone='black'] { --tone: #222; }
    li[data-tone='teal'] { --tone: #0f7c7c; }
    li[data-tone='navy'] { --tone: #23548f; }
    li[data-tone='red'] { --tone: #b3261e; }
    li[data-tone='sky'] { --tone: #1f8fd1; }
    li[data-tone='gold'] { --tone: #b07d00; }
    li[data-tone='slate'] { --tone: #4a5a6a; }
    li[data-tone='purple'] blockquote { border-color: #e07b2a; }
    li[data-tone='black'] blockquote { border-color: #9aa0a6; box-shadow: 0 0 14px rgb(0 0 0 / 30%); }
  `,
})
export class CustomerVoice {
  protected readonly quotes = CUSTOMER_VOICE;
  protected readonly motto = CONTACT.tagline;
}
