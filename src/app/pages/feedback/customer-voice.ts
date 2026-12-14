import { Component } from '@angular/core';
import { CONTACT } from '../../data/site.data';

/**
 * Quotes from client emails kept in the lab's marketing Feedback folder, shown as on the
 * "Customer Voice" flyer. Clients are named by role only. Add new quotes to this list.
 */
export const CUSTOMER_VOICE = [
  { role: 'District Director of a Major Testing Laboratory', quote: 'YOU ARE THE BEST', tone: 'orange', style: 'shout' },
  { role: 'R&D Director of a Specialty Chemical Company', quote: 'Thank you for the input sir. Always appreciated.\nWish I would have discovered you guys years ago. This analysis is always helpful.', tone: 'green', style: '' },
  { role: 'General Manager of an International Cargo Company', subject: 'RE: Rubber analysis', quote: 'Wow! This is a very comprehensive report. I’ve seen some of your other work, but this is impressive.', tone: 'blue', style: 'mail' },
  { role: 'Chief Engineer of a Major Engineering and Materials Company', quote: 'Thank you. Very thorough report. I am impressed 😊', tone: 'purple', style: 'large' },
  { role: 'Quality Manager of a Major Pipe Manufacturer', quote: 'you are amazing, thank you!', tone: 'black', style: 'large' },
  { role: 'Client at an International Inspection & Testing Company', quote: 'just wanted to drop you a line and tell you how much i really appreciate your hard work sir. keep up the amazing work and im grateful to have you as a resource to help us.\nI hope you have a great weekend and im always here if you need anything sir\nThanks!', tone: 'teal', style: '' },
  { role: 'Client of a Metallurgical Analysis Project', quote: 'Thank you so much for the report. I’m extremely happy with it — you and your team did a great job, and I really appreciate all the work you put into it.\nI’m thinking of sending you another two samples next. I’ll give you a call tomorrow so we can arrange everything. I currently have about 10 samples I’d like to have analyzed, and I have another 10 on the way, so altogether I may have around 20 samples for you.\nThanks again, Mr,Shawn. I really appreciate your help and look forward to working with you on the rest of the samples.', tone: 'navy', style: '' },
  { role: 'Territory Manager of an Industrial Mechanical Seal Manufacturer', quote: 'This is an excellent report!\nThank you!', tone: 'red', style: 'large' },
  { role: 'Quality Engineer of a Major HVAC Manufacturer', quote: 'That is great information and research, providing a clear answer to our questions with all references!\nThank you very much for your quick response, time, and great support.\nI truly appreciate it!', tone: 'sky', style: '' },
  { role: 'Senior Reservoir Engineer of an International Testing & Inspection Company', quote: 'Thank you so much, Shawn. I appreciate all your support in our projects, and clients are happy with your data.', tone: 'gold', style: '' },
  { role: 'Principal of an Analytical Consulting Firm', quote: 'Thank you for your detailed report.\nYour work compares favorably to the Microscopy Section during my time at [a major oil company’s R&D center]. It is a pleasure working with you and your team.', tone: 'slate', style: '' },
  { role: 'Executive of a Metallurgy Consulting Group', quote: 'Wanted to let you all know that we really appreciate all your hard work and every outcome we have seen from your lab has helped us communicate metallurgy to our clients and vendors.\nI am very glad I found you.', tone: 'green', style: '' },
] as const;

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
