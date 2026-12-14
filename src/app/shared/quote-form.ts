import { Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule, NgForm, NgModel } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SERVICES } from '../data/site.data';
import { MAX_QUOTE_SAMPLES, SERVICE_PRICING } from '../data/service-pricing';

/** Services a quote can be requested for (preparation-only services are excluded). */
const QUOTABLE = SERVICES.filter(service => SERVICE_PRICING[service.slug]?.startingUsd != null);

/** The visitor's example of a useful project description, shown in the empty text box. */
/** What a useful inquiry covers, each with example answers; shown as the box's placeholder and beside the attachments. */
export const PROJECT_GUIDE: readonly { label: string; examples: string }[] = [
  { label: 'Sample', examples: 'solids / polymer / metal tube / liquid / debris' },
  { label: 'Dimension', examples: '5"x10" piece / 100 gram powder / 5mL liquid / a few particles' },
  { label: 'Problem statement', examples: 'identification of material / failure analysis / SEM-EDS analysis' },
  { label: 'Analysis method (if known)', examples: 'ASTM E209 / ISO 16334' },
  { label: 'Turnaround Time', examples: '1 week / 2 days / 1day / same day' },
];

/** The visitor's example of a useful project description, shown in the empty text box. */
export const PROJECT_EXAMPLE = ['Example:', ...PROJECT_GUIDE.map(item => `${item.label}: ${item.examples}`)].join('\n');

export type ContactMethod = 'email' | 'phone';
const MAX_ATTACHMENTS = 10;
const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
const ACCEPTED_FILES = '.pdf,.jpg,.jpeg,.png,.gif,.webp,.tif,.tiff,.bmp,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip';

/**
 * The one project inquiry form, used in the home page dialog, on the Contact page and
 * for Client Portal registration. Visitors without an account can tick "create an
 * account" and choose a password, which creates their Client Portal account with the
 * inquiry. The lab picks the analysis; quoted services are ordered from the portal.
 */
@Component({
  selector: 'app-quote-form',
  imports: [FormsModule, RouterLink],
  template: `
    @if (receipt(); as order) {
      <div class="receipt" role="status">
        <span class="eyebrow">PROJECT INQUIRY</span>
        <h2 [id]="titleId()">Inquiry received</h2>
        <p class="mono ref">{{ order.id }}</p>
        @if (account(); as created) {
          <p>Your Client Portal account is ready. Sign in any time with <strong>{{ created.email }}</strong> and the password you chose.</p>
        }
        @if (signedIn()) {
          <p>The lab will review your project and {{ contactMethod() === 'phone' ? 'call you' : 'email you' }} with a quote. Once it's confirmed, sign in to the Client Portal to order the service.</p>
          <a class="btn btn-primary" routerLink="/portal" (click)="done.emit()">View my inquiries ↗</a>
        } @else {
          <p>The lab will review your project and {{ contactMethod() === 'phone' ? 'call you at ' + phone().trim() : 'email you at ' + email() }}. To order a service after that, you'll need a Client Portal account: tick "Create a Client Portal account" on your next inquiry, or ask the lab to set one up for you.</p>
        }
      </div>
    } @else {
      <form #quoteForm="ngForm" [class.submitted]="submitted()" (ngSubmit)="submit(quoteForm)">
        <span class="eyebrow">PROJECT INQUIRY</span>
        <h2 [id]="titleId()">Inquiry about my project</h2>
        <p class="note"><span class="req" aria-hidden="true">*</span> Required field</p>
        <div class="row">
            <label class="grow"><span>First name <span class="req" aria-hidden="true">*</span></span><input name="firstName" #firstNameField="ngModel" autocomplete="given-name" maxlength="60" required [(ngModel)]="firstName" [disabled]="busy()">@if (show(firstNameField)) { <small class="field-error">Enter your first name.</small> }</label>
            <label class="grow"><span>Middle name <span class="optional">(optional)</span></span><input name="middleName" autocomplete="additional-name" maxlength="60" [(ngModel)]="middleName" [disabled]="busy()"></label>
            <label class="grow"><span>Last name <span class="req" aria-hidden="true">*</span></span><input name="lastName" #lastNameField="ngModel" autocomplete="family-name" maxlength="60" required [(ngModel)]="lastName" [disabled]="busy()">@if (show(lastNameField)) { <small class="field-error">Enter your last name.</small> }</label>
          </div>
        <label><span>Company name <span class="optional">(if applicable)</span></span><input name="company" autocomplete="organization" maxlength="160" [(ngModel)]="company" [disabled]="busy()"></label>
        <div class="row">
          <label class="grow"><span>Email <span class="req" aria-hidden="true">*</span></span><input type="email" email name="email" #emailField="ngModel" autocomplete="email" maxlength="254" required [ngModel]="email()" (ngModelChange)="email.set($event)" [disabled]="busy()">@if (show(emailField)) { <small class="field-error">{{ emailField.errors?.['required'] ? 'Enter your email.' : 'Enter a valid email address, like name@company.com.' }}</small> }</label>
          <label class="grow"><span>Phone @if (contactMethod() === 'phone') { <span class="req" aria-hidden="true">*</span> } @else { <span class="optional">(optional)</span> }</span><input type="tel" name="phone" autocomplete="tel" maxlength="40" [required]="contactMethod() === 'phone'" #phoneField="ngModel" [ngModel]="phone()" (ngModelChange)="phone.set($event)" [disabled]="busy()">@if (show(phoneField)) { <small class="field-error">Enter a phone number so the lab can call you.</small> }</label>
        </div>
        <fieldset class="contact-method">
          <legend>Preferred contact method <span class="req" aria-hidden="true">*</span></legend>
          <div class="choices" role="radiogroup" aria-required="true">
            @for (option of contactOptions; track option.value) {
              <label class="choice"><input type="radio" name="contactMethod" required [value]="option.value" [ngModel]="contactMethod()" (ngModelChange)="contactMethod.set($event)" [disabled]="busy()"><span>{{ option.label }}</span></label>
            }
          </div>
          @if (submitted() && !contactMethod()) { <small class="field-error">Choose Email or Phone.</small> }
        </fieldset>
        @if (presetLine(); as preset) { <p class="note">Service: {{ preset }}</p> }
        <label><span>Tell us about your project <span class="req" aria-hidden="true">*</span> <span class="optional">(press Space in the empty box to start from the example)</span></span>
          <textarea name="project" rows="6" maxlength="1400" required [attr.aria-invalid]="projectProblem() ? true : null" [ngModel]="project()" (ngModelChange)="project.set($event)" [disabled]="busy()" [placeholder]="projectExample" (keydown)="useExample($event)"></textarea>
          @if (projectProblem(); as problem) { <small class="field-error">{{ problem }}</small> }
        </label>
        <div class="attach">
          <label class="attach-pick"><span>Attach files <span class="optional">(optional · sample photos, drawings, data sheets · up to {{ maxFiles }} files, 20 MB in total)</span></span>
            <span class="guide-intro">Your description and attachments help the lab most when they cover:</span>
            <dl class="guide">@for (item of projectGuide; track item.label) { <div><dt>{{ item.label }}</dt><dd>{{ item.examples }}</dd></div> }</dl>
            <input #filePicker type="file" multiple [accept]="acceptedFiles" (change)="addFiles(filePicker)" [disabled]="busy()">
          </label>
          @if (files().length) {
            <ul class="attached">
              @for (file of files(); track $index) {
                <li><span>{{ file.name }}</span><small>{{ fileSize(file.size) }}</small><button type="button" class="remove" (click)="removeFile($index)" [disabled]="busy()" [attr.aria-label]="'Remove ' + file.name">×</button></li>
              }
            </ul>
            <small class="note">Total {{ fileSize(totalBytes()) }} of 20 MB</small>
          }
          @if (fileProblem()) { <small class="field-error">{{ fileProblem() }}</small> }
        </div>
        @if (newVisitor()) {
          @if (!requireAccount()) {
            <label class="check"><input type="checkbox" name="createAccount" [ngModel]="createAccount()" (ngModelChange)="createAccount.set($event)" [disabled]="busy()"><span>Create a Client Portal account to follow this inquiry, order the service once it's quoted, and download reports</span></label>
          }
          @if (wantsAccount()) {
            <label><span>Create a password <span class="req" aria-hidden="true">*</span></span><input type="password" name="password" #passwordField="ngModel" autocomplete="new-password" minlength="8" maxlength="256" required [(ngModel)]="password" [disabled]="busy()">@if (show(passwordField)) { <small class="field-error">Choose a password of at least 8 characters.</small> }</label>
          }
          @if (!requireAccount()) { <p class="note">Already a client? <a routerLink="/portal" (click)="done.emit()">Sign in first</a>.</p> }
        }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Sending…' : requireAccount() ? 'Register and send my inquiry' : 'Send my inquiry' }} ↗</button>
      </form>
    }
  `,
  styles: `
    :host { display: block; }
    h2 { font-size: 26px; font-weight: 500; margin: 10px 0 18px; }
    form { display: grid; gap: 14px; }
    label { display: grid; gap: 6px; font-size: 12px; font-weight: 600; }
    .check { display: flex; gap: 10px; align-items: flex-start; font-weight: 500; line-height: 1.5; cursor: pointer; }
    .check input { width: auto; margin-top: 2px; }
    .optional { font-weight: 400; color: var(--muted); }
    .req { color: #c62828; font-weight: 700; }
    fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 8px; }
    legend { font-size: 12px; font-weight: 600; padding: 0; margin-bottom: 8px; }
    .choices { display: flex; gap: 12px; flex-wrap: wrap; }
    .choice { display: inline-flex; align-items: center; gap: 10px; padding: 10px 14px; border: 1px solid var(--line); border-radius: 3px; background: #fff; font-size: 14px; font-weight: 500; cursor: pointer; }
    .choice:has(input:checked) { border-color: var(--ink); }
    .choice input { appearance: none; -webkit-appearance: none; width: 18px; height: 18px; margin: 0; padding: 0; border: 2px solid var(--ink); border-radius: 2px; background: #fff; display: grid; place-content: center; cursor: pointer; flex: none; }
    .choice input::before { content: ""; width: 10px; height: 10px; background: var(--ink); transform: scale(0); transition: transform .1s ease-in-out; }
    .choice input:checked::before { transform: scale(1); }
    .choice input:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
    input, select, textarea { font: inherit; font-weight: 400; font-size: 14px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 3px; background: #fff; width: 100%; box-sizing: border-box; color: var(--ink); }
    textarea { resize: vertical; }
    .row { display: flex; gap: 12px; }
    .grow { flex: 1; min-width: 0; }
    .note { font-size: 12px; color: var(--muted); margin: 0; line-height: 1.6; }
    .error { color: #b3261e; font-size: 13px; margin: 0; padding: 10px 12px; background: #fdecea; border: 1px solid #f3c1bc; border-radius: 3px; }
    .attach { display: grid; gap: 8px; }
    .guide-intro { font-weight: 400; color: var(--muted); }
    .guide { margin: 0 0 4px; display: grid; gap: 4px; padding: 10px 12px; background: #f4f7f7; border: 1px solid var(--line); border-radius: 3px; font-weight: 400; }
    .guide div { display: grid; grid-template-columns: 11rem 1fr; gap: 10px; }
    .guide dt { font-weight: 600; }
    .guide dd { margin: 0; color: var(--muted); }
    @media (max-width: 560px) { .guide div { grid-template-columns: 1fr; gap: 0; } }
    .attach-pick input { padding: 8px; background: #fff; }
    .attached { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
    .attached li { display: flex; align-items: center; gap: 10px; font-size: 13px; padding: 6px 10px; border: 1px solid var(--line); border-radius: 3px; background: #fff; }
    .attached li span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .attached small { color: var(--muted); white-space: nowrap; }
    .remove { border: 0; background: none; font-size: 18px; line-height: 1; cursor: pointer; color: var(--muted); padding: 0 4px; }
    .field-error { color: #b3261e; font-size: 12px; font-weight: 500; }
    input.ng-invalid.ng-touched, form.submitted input.ng-invalid, textarea[aria-invalid=true] { border-color: #b3261e; }
    .ref { font-size: 12px; margin-bottom: 14px; overflow-wrap: anywhere; }
    .receipt p { line-height: 1.7; margin-bottom: 12px; }
    button[type=submit] { justify-self: start; }
    @media (max-width: 560px) { .row { flex-direction: column; } textarea[name=project] { min-height: 250px; } }
  `,
})
export class QuoteForm {
  readonly titleId = input('quote-title');
  /** Registration mode (Client Portal sign-up): the account is always created, no checkbox. */
  readonly requireAccount = input(false);
  /** Service and specimen count the visitor came from, e.g. a service page; sent with the inquiry. */
  readonly presetService = input<string | undefined>(undefined);
  readonly presetSamples = input<number | undefined>(undefined);
  /** Emitted after the inquiry created the visitor's account and signed them in. */
  readonly accountCreated = output();
  /** Emitted when the visitor follows a link out of the form (the dialog closes on it). */
  readonly done = output();
  protected readonly projectExample = PROJECT_EXAMPLE;
  protected readonly projectGuide = PROJECT_GUIDE;
  protected readonly maxFiles = MAX_ATTACHMENTS;
  protected readonly acceptedFiles = ACCEPTED_FILES;
  /** Files attached to the inquiry: sent with it, up to 20 MB in total. */
  protected readonly files = signal<File[]>([]);
  protected readonly totalBytes = computed(() => this.files().reduce((sum, file) => sum + file.size, 0));
  protected readonly fileProblem = computed(() =>
    this.files().length > MAX_ATTACHMENTS ? `Attach up to ${MAX_ATTACHMENTS} files.`
    : this.totalBytes() > MAX_ATTACHMENT_BYTES ? `The files add up to ${(this.totalBytes() / 1024 / 1024).toFixed(2)} MB, over the 20 MB limit. Remove some files or send smaller ones.` : '');
  protected readonly contactOptions: { value: ContactMethod; label: string }[] = [{ value: 'email', label: 'Email' }, { value: 'phone', label: 'Phone' }];
  protected readonly newVisitor = signal(true);
  protected readonly createAccount = signal(false);
  /** True when the inquiry belongs to a signed-in account (existing or just created). */
  protected readonly signedIn = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  /** Set by the first submit attempt: from then on every invalid field shows its message. */
  protected readonly submitted = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly receipt = signal<{ id: string; status: string } | null>(null);
  protected readonly account = signal<{ email: string } | null>(null);
  protected readonly project = signal('');
  protected readonly contactMethod = signal<ContactMethod | ''>('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  /** A service carried over from a service page; none for a general project inquiry. */
  private readonly service = signal<{ slug: string; quantity: number } | null>(null);
  protected readonly presetLine = computed(() => {
    const preset = this.service();
    const entry = preset && QUOTABLE.find(item => item.slug === preset.slug);
    if (!preset || !entry) return '';
    return SERVICE_PRICING[entry.slug]?.unit === 'sample' ? `${entry.title} × ${preset.quantity} specimen${preset.quantity === 1 ? '' : 's'}` : entry.title;
  });
  protected firstName = '';
  protected middleName = '';
  protected lastName = '';
  protected company = '';
  protected password = '';
  private request: { signature: string; id: string } | undefined;

  constructor() { void this.refreshSession(); }

  ngOnInit() {
    const service = this.presetService();
    if (service) this.prefill({ service, samples: this.presetSamples() });
  }

  /** Space in the empty project box fills in the example as editable text, ready to adapt. */
  protected useExample(event: KeyboardEvent) {
    if (event.key !== ' ' || event.isComposing || this.project() !== '') return;
    event.preventDefault();
    const box = event.target as HTMLTextAreaElement;
    const template = PROJECT_EXAMPLE.split('\n').slice(1).join('\n');
    this.project.set(template);
    box.value = template;
    // Select the first answer (after "Sample: ") so typing replaces it.
    const start = template.indexOf(': ') + 2;
    box.setSelectionRange(start, template.indexOf('\n'));
  }

  protected addFiles(picker: HTMLInputElement) {
    const picked = [...(picker.files ?? [])];
    picker.value = '';
    const known = new Set(this.files().map(file => file.name + file.size));
    this.files.update(files => [...files, ...picked.filter(file => !known.has(file.name + file.size))]);
  }

  protected removeFile(index: number) { this.files.update(files => files.filter((_, i) => i !== index)); }

  protected fileSize(bytes: number) {
    return bytes >= 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  protected show(field: NgModel) { return !!field.invalid && (!!field.touched || this.submitted()); }

  protected readonly projectProblem = computed(() => {
    if (!this.submitted()) return '';
    const length = this.project().trim().length;
    return !length ? 'Tell us about your project.' : length < 10 ? `Add a little more detail (at least 10 characters; you have ${length}).` : '';
  });

  protected wantsAccount() { return this.requireAccount() || this.createAccount(); }

  /**
   * Pre-fills the form: text typed in the home page bar starts the project description,
   * and a service page link carries its service and specimen count.
   */
  prefill({ analysis, material, service, samples }: { analysis?: string; material?: string; service?: string; samples?: number }) {
    if (this.receipt()) { this.receipt.set(null); this.project.set(''); this.request = undefined; this.submitted.set(false); }
    this.error.set('');
    const start = [material?.trim(), analysis?.trim()].filter(Boolean).join(' — ');
    if (start && !this.project().trim()) this.project.set(start);
    if (service && QUOTABLE.some(entry => entry.slug === service)) {
      const max = SERVICE_PRICING[service]?.unit === 'sample' ? MAX_QUOTE_SAMPLES : 1;
      this.service.set({ slug: service, quantity: Math.min(Math.max(Math.trunc(samples || 1), 1), max) });
    }
    void this.refreshSession();
  }

  private async refreshSession() {
    try {
      const response = await fetch('/api/session');
      const customer = response.ok ? (await response.json()).customer : null;
      if (customer) {
        this.newVisitor.set(false);
        this.signedIn.set(true);
        if (!this.email()) this.email.set(customer.email);
        this.fillName(customer.name ?? '', customer.company ?? '');
      } else { this.newVisitor.set(true); this.signedIn.set(false); }
    } catch { this.newVisitor.set(true); this.signedIn.set(false); }
  }

  /** Starts a signed-in client's name and company from their account; they can still edit them. */
  private fillName(full: string, company: string) {
    if (!this.firstName && !this.middleName && !this.lastName) {
      const words = full.trim().split(/\s+/).filter(Boolean);
      if (words.length >= 2) {
        this.firstName = words[0];
        this.lastName = words[words.length - 1];
        this.middleName = words.slice(1, -1).join(' ');
      } else if (words.length === 1) this.firstName = words[0];
    }
    if (!this.company) this.company = company;
  }

  clearSecret() { this.password = ''; }

  protected async submit(form: NgForm) {
    if (this.busy()) return;
    this.submitted.set(true);
    if (form.invalid || !this.contactMethod() || this.project().trim().length < 10 || this.fileProblem()) {
      this.error.set('Please fix the fields marked in red.');
      // Bring the first problem into view: the dialog may be scrolled past it.
      setTimeout(() => {
        const message = this.host.nativeElement.querySelector<HTMLElement>('.field-error');
        const first = message?.closest('label, fieldset, .attach')?.querySelector<HTMLElement>('input, textarea');
        first?.focus();
        (first ?? message)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
      return;
    }
    const preset = this.service();
    const details = {
      ...(preset ? { service: preset.slug, quantity: preset.quantity } : {}),
      email: this.email().trim(),
      phone: this.phone().trim(),
      contactMethod: this.contactMethod(),
      notes: this.project().trim(),
    };
    const contact = { firstName: this.firstName.trim(), middleName: this.middleName.trim(), lastName: this.lastName.trim(), company: this.company.trim() };
    const account = this.newVisitor() ? { ...contact, createAccount: this.wantsAccount(), ...(this.wantsAccount() ? { password: this.password } : {}) } : contact;
    const signature = JSON.stringify([details, this.files().map(file => file.name + ":" + file.size)]);
    if (this.request?.signature !== signature) this.request = { signature, id: crypto.randomUUID() };
    this.busy.set(true);
    this.error.set('');
    try {
      const payload = JSON.stringify({ ...details, ...account, requestId: this.request.id });
      let response: Response;
      if (this.files().length) {
        // With attachments the form goes as multipart: the fields as JSON, then the files.
        const body = new FormData();
        body.set('payload', payload);
        for (const file of this.files()) body.append('files', file);
        response = await fetch('/api/service-orders', { method: 'POST', body });
      } else {
        response = await fetch('/api/service-orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload });
      }
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to send your inquiry. Please try again.');
      this.receipt.set(result.inquiry ?? result.order);
      this.account.set(result.account ?? null);
      if (result.account) { this.newVisitor.set(false); this.signedIn.set(true); this.accountCreated.emit(); }
      this.password = '';
      this.files.set([]);
    } catch (error) {
      this.error.set(error instanceof Error && error.message !== 'Failed to fetch' ? error.message : 'Unable to send your inquiry. Check your connection and try again.');
      setTimeout(() => this.host.nativeElement.querySelector('.error')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    }
    finally { this.busy.set(false); }
  }
}
