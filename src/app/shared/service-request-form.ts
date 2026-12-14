import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SERVICES } from '../data/site.data';
import { SERVICE_PRICING, MAX_QUOTE_SAMPLES } from '../data/service-pricing';

const MAX_FILE_MB = 20;

/**
 * The service request form (with file attachments), used on the service order page and in the
 * dialog on each service page. Visitors without an account create one with the request.
 */
@Component({
  selector: 'app-service-request-form',
  imports: [FormsModule, RouterLink],
  template: `
    @if (service(); as entry) {
      @if (receipt(); as order) {
        <div class="receipt" role="status">
              <h2>Service request received</h2><p>{{ order.status }}</p>
              <p class="mono">{{ order.id }}</p>
              @if (account(); as created) { <p>Your Client Portal account is ready. Sign in any time with <strong>{{ created.email }}</strong> and the password you chose.</p> }<p>The lab will review your request and confirm the price in your Client Portal. Nothing is charged until you agree to it.</p>
              @if (uploadNote()) { <p [class.error]="uploadFailed()">{{ uploadNote() }}</p> }
              <a class="btn btn-primary" routerLink="/portal" (click)="done.emit()">View my requests ↗</a>
            </div>
      } @else {
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        @if (loading()) { <p role="status">Preparing your request…</p> }
        @else {
          <form #orderForm="ngForm" (ngSubmit)="submit()">
                    <h2>Tell us about your project</h2>
                    @if (newVisitor()) { <p class="note">We'll create your Client Portal account with these details. Sign in there to follow this request, order the service once we've sent your quote, and download reports. Already have an account? <a routerLink="/portal" [queryParams]="{ orderService: entry.slug, samples: quantity() }" (click)="done.emit()">Sign in first ↗</a></p>
                      <label>Your name<input name="name" autocomplete="name" maxlength="120" required [(ngModel)]="name" [disabled]="busy()"></label>
                      <label>Company (optional)<input name="company" autocomplete="organization" maxlength="160" [(ngModel)]="company" [disabled]="busy()"></label> }
                    <label>Contact email<input type="email" email name="email" autocomplete="email" maxlength="254" required [(ngModel)]="email" [disabled]="busy()"></label>
                    @if (newVisitor()) { <label>Create a password<input type="password" name="password" autocomplete="new-password" minlength="8" maxlength="256" required [(ngModel)]="password" [disabled]="busy()"></label> }
                    <label>Project and testing details<textarea name="notes" rows="5" minlength="10" maxlength="1500" required [(ngModel)]="notes" [disabled]="busy()" placeholder="Material, areas of interest, testing goals, and deadline"></textarea></label>
                    <label><span>Attach files <span class="optional">(optional)</span></span><input #picker type="file" name="files" multiple [accept]="accept" [disabled]="busy()" (change)="pickFiles(picker)"></label>
                    <p class="note">Project photos, drawings, data sheets or earlier results. Up to 5 files, {{ maxFileMb }} MB each: PDF, images, Word, Excel, PowerPoint, CSV, TXT or ZIP.</p>
                    @if (fileError()) { <p class="error" role="alert">{{ fileError() }}</p> }
                    <button class="btn btn-primary" type="submit" [disabled]="busy() || orderForm.invalid || notes.trim().length < 10 || !!fileError()">{{ busy() ? 'Submitting…' : 'Send my service request' }} ↗</button>
                  </form>
        }
      }
    }
  `,
  styles: `
    :host{display:block}.receipt .mono{overflow-wrap:anywhere}.receipt p{font-size:.9rem;margin-bottom:.6rem}h2{font-size:1.35rem}.note{color:var(--muted);font-size:.85rem}.optional{font-weight:400;color:var(--muted)}form{display:grid;gap:1rem}label{display:grid;gap:.3rem;font-size:.85rem;font-weight:550}input:not([type=file]),textarea{width:100%;border:1px solid var(--line);border-radius:var(--radius);padding:.65rem;background:white;color:var(--ink);font:inherit;box-sizing:border-box}textarea{resize:vertical}.error{color:#8a3326}.btn{width:fit-content}button:disabled{opacity:.55;cursor:default}
  `,
})
export class ServiceRequestForm {
  readonly slug = input.required<string>();
  readonly quantity = input(1);
  /** Emitted when the visitor follows a link out of the form (a dialog closes on it). */
  readonly done = output();
  protected readonly service = computed(() => SERVICES.find(entry => entry.slug === this.slug()));
  protected readonly price = computed(() => this.service() && SERVICE_PRICING[this.slug()]);
  protected readonly loading = signal(true);
  protected readonly newVisitor = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly receipt = signal<{id:string;status:string} | null>(null);
  protected readonly account = signal<{email:string;name:string} | null>(null);
  protected email = '';
  protected name = '';
  protected company = '';
  protected password = '';
  protected notes = '';
  protected readonly maxFileMb = MAX_FILE_MB;
  protected readonly accept = '.pdf,.jpg,.jpeg,.png,.gif,.webp,.tif,.tiff,.bmp,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip';
  protected readonly fileError = signal('');
  protected readonly uploadNote = signal('');
  protected readonly uploadFailed = signal(false);
  private files: File[] = [];
  private request: { signature: string; id: string } | undefined;

  protected pickFiles(picker: HTMLInputElement) {
    this.files = [...(picker.files ?? [])];
    const large = this.files.find(file => file.size > MAX_FILE_MB * 1024 * 1024);
    this.fileError.set(this.files.length > 5 ? 'Choose up to 5 files.' : large ? `${large.name} is larger than ${MAX_FILE_MB} MB.` : '');
  }

  /** Files go up once the request exists (and the visitor is signed in), using the portal's upload endpoint. */
  private async uploadFiles(orderId: string) {
    if (!this.files.length) return;
    const body = new FormData();
    for (const file of this.files) body.append('files', file);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/files`, { method: 'POST', body });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to upload the files.');
      this.uploadNote.set(`${this.files.length} file${this.files.length === 1 ? '' : 's'} attached.`);
      this.uploadFailed.set(false);
    } catch (error) {
      this.uploadNote.set(`${error instanceof Error ? error.message : 'Unable to upload the files.'} You can add them from the Client Portal.`);
      this.uploadFailed.set(true);
    }
    this.files = [];
  }

  async ngOnInit() {
    try {
      const response = await fetch('/api/session');
      const customer = response.ok ? (await response.json()).customer : null;
      if (customer) {
        this.newVisitor.set(false);
        if (!this.email) this.email = customer.email;
      }
    } catch { /* treat as a new visitor */ }
    finally { this.loading.set(false); }
  }

  protected async submit() {
    if (this.busy() || !this.price()?.startingUsd || this.receipt()) return;
    const details = { service: this.slug(), quantity: this.quantity(), email: this.email.trim(), notes: this.notes.trim() };
    if (details.notes.length < 10 || details.notes.length > 1500 || details.quantity > MAX_QUOTE_SAMPLES) return;
    const account = this.newVisitor() ? { name: this.name.trim(), company: this.company.trim(), password: this.password, createAccount: true } : {};
    if (this.newVisitor() && (!account.name || (account.password ?? '').length < 8)) return;
    const signature = JSON.stringify(details);
    if (this.request?.signature !== signature) this.request = { signature, id: crypto.randomUUID() };
    this.busy.set(true);
    this.error.set('');
    try {
      const response = await fetch('/api/service-orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...details, ...account, requestId: this.request.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to submit the order.');
      if (result.account) { this.account.set(result.account); this.newVisitor.set(false); this.password = ''; }
      await this.uploadFiles(result.order.id);
      this.receipt.set(result.order);
    } catch (error) { this.error.set(error instanceof Error ? error.message : 'Unable to submit the order.'); }
    finally { this.busy.set(false); }
  }

  clearSecret() { this.password = ''; }
}
