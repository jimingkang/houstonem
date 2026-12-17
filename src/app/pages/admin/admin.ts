import { Component, OnInit, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { formatUsd } from '../../data/service-pricing';
import { ReportBrowser } from '../../shared/report-browser';

type Customer = { id: number; name: string; email: string; company: string; isAdmin: boolean; portalAccount: boolean; order_count: number; inquiry_count?: number; report_count?: number };
type ReportRow = { kind: 'folder' | 'file'; id: number; name: string; customer_id: number; issued_at: string | null; file_count?: number; subfolder_count?: number; status?: string; has_file?: boolean; customer_name: string; customer_email: string; customer_company: string };
type CustomerOption = { id: number; name: string; email: string; company: string };
type Order = {
  id: string; customer_id: number; customer_name: string; status: string; created_at: string; subtotal_cents: number;
  shipping_name: string; shipping_email: string; shipping_address: string; notes: string;
  items: { sku: string; name: string; quantity: number; unit: string | null; price_cents: number }[];
  files?: { id: number; filename: string; size: number; uploaded_by: string; created_at: string }[];
};

type Inquiry = { id: string; customer_id: number; status: string; contact_name: string; contact_email: string; company: string; phone: string; contact_method: string; project: string; order_id: string | null; created_at: string; files?: InquiryFile[] };
type InquiryFile = { id: number; filename: string; size: number; created_at: string };

type Feedback = { id: number; name: string; company: string; email: string; rating: number; comments: string; created_at: string; allow_public: boolean; published: boolean };

type CustomerProfile = {
  customer: Customer;
  subscriptions: { id:number; service:string; plan:string; status:string; renewal_date:string|null }[];
  reports: { id:number; title:string; sample_id:string; analysis:string; status:string; issued_at:string|null; has_file:number }[];
  orders: Pick<Order, 'id'|'status'|'created_at'|'subtotal_cents'|'items'>[];
  inquiries?: Pick<Inquiry, 'id'|'status'|'project'|'order_id'|'created_at'|'files'>[];
};

@Component({
  selector: 'app-admin-page',
  imports: [FormsModule, RouterLink, NgTemplateOutlet, ReportBrowser],
  template: `
    <section class="container admin">
      <a class="text-link" routerLink="/">← Laboratory website</a>
      <span class="eyebrow">Staff only</span>
      <div class="admin-head"><h1>Laboratory administration</h1>@if (access() === 'allowed') { <button class="btn btn-outline" type="button" [disabled]="signingOut()" (click)="signOut()">Sign out</button> }</div>
      @if (access() === 'anonymous') {
        <div class="card"><h2>Sign in required</h2><p>Sign in with a laboratory administrator account.</p><a class="btn btn-primary" routerLink="/portal">Go to sign in ↗</a></div>
      } @else if (access() === 'forbidden') {
        <div class="card"><h2>Administrator access required</h2><p>Your current account does not have access to this dashboard.</p></div>
      } @else {
        <nav aria-label="Administration sections" class="switcher">
          <button type="button" [attr.aria-pressed]="view() === 'customers'" (click)="switchTo('customers')">Customers</button>
          <button type="button" [attr.aria-pressed]="view() === 'inquiries'" (click)="switchTo('inquiries')">Inquiries</button>
          <button type="button" [attr.aria-pressed]="view() === 'reports'" (click)="switchTo('reports')">Reports</button>
          <button type="button" [attr.aria-pressed]="view() === 'feedback'" (click)="switchTo('feedback')">Feedback</button>
          <a class="db-link" routerLink="/admin/db">Accounts &amp; database ↗</a>
        </nav>
        @if (!profileCustomer()) { <form class="search" (ngSubmit)="search()">
          <label><span class="sr-only">Search {{ view() }}</span><input name="query" type="search" [(ngModel)]="query" maxlength="120" [placeholder]="view() === 'customers' ? 'Search by name, email or company' : view() === 'inquiries' ? 'Search by inquiry ID, contact, status or project' : view() === 'feedback' ? 'Search by name, company, email or comments' : view() === 'reports' ? 'Search by folder, file name or customer' : 'Search by service ID, contact or status'"></label>
          <button type="submit" class="btn btn-primary">Search</button>
        </form> }
        @if (customerFilter(); as customer) {
          <p class="filter">Services for {{ customer.name }} (#{{ customer.id }}) <button type="button" class="text-link" (click)="switchTo('orders')">Clear customer filter</button></p>
        }
        @if (database(); as db) { <p class="db-status">Database: {{ db.database.label }} · {{ db.counts.customers }} customers, {{ db.counts.reports }} reports, {{ db.counts.inquiries }} inquiries, {{ db.counts.feedback }} feedback</p> }
        @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
        @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        @else if (loading()) { <p role="status">Loading {{ view() }}…</p> }
        @else if (profile(); as record) {
          <button class="text-link" type="button" (click)="switchTo('customers')">← All customers</button>
          <div class="card"><span class="eyebrow">Customer record · #{{ record.customer.id }}</span><h2>{{ record.customer.name }}</h2>
            <p>{{ record.customer.portalAccount ? record.customer.email : 'Quote request only · no portal account' }} @if (record.customer.company) { · {{ record.customer.company }} }</p>
          </div>
          <section class="card"><h2>Reports</h2>
            <p class="muted">Folders named after a service or project. The customer sees the same folders in the Client Portal and can download every file.</p>
            <app-report-browser mode="admin" [customerId]="record.customer.id" />
          </section>
          <div class="record-grid">
            <section class="card"><h2>Inquiries ({{ record.inquiries?.length ?? 0 }})</h2>
              @for (inquiry of record.inquiries ?? []; track inquiry.id) {
                <article class="record-row"><strong>{{ inquiry.status }}</strong><small>{{ inquiry.id }} · {{ inquiry.created_at.slice(0, 10) }}</small><p class="notes">{{ inquiry.project }}</p>@if (inquiry.files?.length) { <ul class="inquiry-files">@for (file of inquiry.files; track file.id) { <li><a [href]="'/api/admin/inquiries/' + inquiry.id + '/files/' + file.id" [attr.download]="file.filename">{{ file.filename }}</a> · {{ (file.size / 1024 / 1024).toFixed(1) }} MB</li> }</ul> }</article>
              } @empty { <p>No inquiries.</p> }
              @if (record.inquiries?.length) { <button type="button" class="text-link" (click)="switchTo('inquiries')">Open inquiries ↗</button> }
            </section>
          </div>
        } @else {
          <p class="meta" role="status">{{ total() }} {{ view() === 'orders' ? 'services' : view() === 'feedback' ? (total() === 1 ? 'feedback entry' : 'feedback entries') : view() }} found@if (view() === 'feedback' && average() !== null) { · average rating {{ average()!.toFixed(1) }} / 5 }</p>
          @if (view() === 'customers') {
            <div class="table-scroll"><table>
              <thead><tr><th scope="col">Customer</th><th scope="col">Account email</th><th scope="col">Company</th><th scope="col">Type</th><th scope="col">Inquiries</th><th scope="col">Reports</th></tr></thead>
              <tbody>@for (customer of customers(); track customer.id) {
                <tr><td><button type="button" class="text-link" (click)="openCustomer(customer)" [attr.aria-label]="'View customer record for ' + customer.name">{{ customer.name }}</button><small>#{{ customer.id }}</small></td><td>{{ customer.portalAccount ? customer.email : 'No portal account' }}</td><td>{{ customer.company || '—' }}</td><td>{{ customer.isAdmin ? 'Administrator' : customer.portalAccount ? 'Client' : 'Quote contact' }}</td><td><button class="text-link" type="button" (click)="openCustomer(customer)">{{ customer.inquiry_count ?? 0 }} <span class="sr-only">inquiries for {{ customer.name }}</span>↗</button></td><td><button class="text-link" type="button" (click)="openCustomer(customer)">{{ customer.report_count ?? 0 }} <span class="sr-only">reports for {{ customer.name }}</span>↗</button></td></tr>
              } @empty { <tr><td colspan="6">No matching customers.</td></tr> }</tbody>
            </table></div>
          } @else if (view() === 'reports') {
            <section class="card files-card"><h2>Customer report files</h2>
              <label class="choose">Customer<select (change)="filesFolder.set(null); filesCustomer.set(+$any($event.target).value || null)">
                <option value="">Choose a customer to open their folders</option>
                @for (option of customerOptions(); track option.id) { <option [value]="option.id" [selected]="filesCustomer() === option.id">{{ option.name }}{{ option.company ? ' · ' + option.company : '' }}{{ option.email ? ' · ' + option.email : '' }} (#{{ option.id }})</option> }
              </select></label>
              @if (filesCustomer(); as customerId) { @for (key of [customerId + ':' + filesFolder()]; track key) { <app-report-browser mode="admin" [customerId]="customerId" [startFolder]="filesFolder()" /> } }
              @else { <p class="muted">Create folders named after a service or project, upload reports into them, and rename, move or delete files. The customer sees the same folders in the Client Portal.</p> }
            </section>
            <h2 class="all-files">All reports</h2>
            <p class="muted">One row per service or project folder (with everything inside it), plus files kept outside a folder.</p>
            <div class="table-scroll"><table>
              <thead><tr><th scope="col">Report</th><th scope="col">Customer</th><th scope="col">Contents</th><th scope="col">Latest</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
              <tbody>@for (report of reports(); track report.kind + report.id) {
                <tr><td>@if (report.kind === 'folder') { <button type="button" class="text-link folder-link" (click)="openReportFolder(report)">📁 {{ report.name }}</button> } @else { <strong>{{ report.name }}</strong><small>File outside a folder</small> }</td>
                  <td><button type="button" class="text-link" (click)="openReportCustomer(report)">{{ report.customer_name }}</button><small>{{ report.customer_company || report.customer_email || '#' + report.customer_id }}</small></td>
                  <td>@if (report.kind === 'folder') { {{ report.file_count }} file{{ report.file_count === 1 ? '' : 's' }}@if (report.subfolder_count) { <small>{{ report.subfolder_count }} subfolder{{ report.subfolder_count === 1 ? '' : 's' }}</small> } } @else { 1 file }</td>
                  <td>{{ report.issued_at || '—' }}</td>
                  <td>@if (report.kind === 'folder') { <a [href]="'/api/admin/customers/' + report.customer_id + '/folders/' + report.id + '/zip'">Download .zip</a> } @else if (report.has_file) { <a [href]="'/api/admin/reports/' + report.id + '/download'">Download</a> }</td></tr>
              } @empty { <tr><td colspan="5">No matching reports.</td></tr> }</tbody>
            </table></div>
          } @else if (view() === 'feedback') {
            @for (entry of feedback(); track entry.id) {
              <article class="card feedback">
                <div class="feedback-head"><span><strong>{{ entry.name }}</strong>@if (entry.company) { · {{ entry.company }} }<small><a [href]="'mailto:' + entry.email">{{ entry.email }}</a> · {{ entry.created_at.slice(0, 10) }}</small></span>
                  <span class="rating" [attr.aria-label]="entry.rating + ' out of 5'">{{ '★'.repeat(entry.rating) }}<span class="dim">{{ '★'.repeat(5 - entry.rating) }}</span></span></div>
                <p class="notes">{{ entry.comments }}</p>
                <p class="muted">@if (entry.published) { <strong>Shown on the Feedback page</strong> } @else if (entry.allow_public) { Client agreed to be shown on the website. Not published. } @else { Private: the client did not agree to be shown on the website. }</p>
                @if (entry.allow_public) { <button type="button" class="btn btn-outline publish" [disabled]="saving()" (click)="publishFeedback(entry.id, !entry.published)">{{ entry.published ? 'Remove from Feedback page' : 'Show on Feedback page' }}</button> }
                <div class="danger">@if (confirmDelete() === 'feedback-' + entry.id) { <span>Delete this feedback for good?</span><button type="button" class="btn btn-danger" [disabled]="saving()" (click)="remove('feedback', '' + entry.id)">Yes, delete</button><button type="button" class="btn btn-outline" (click)="confirmDelete.set(null)">Keep it</button> @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> } } @else { <button type="button" class="btn btn-outline" [disabled]="saving()" (click)="confirmDelete.set('feedback-' + entry.id)">Delete feedback</button> }</div>
              </article>
            } @empty { <p>No feedback yet.</p> }
          } @else if (view() === 'inquiries') {
            @for (inquiry of inquiries(); track inquiry.id) {
              <details class="order">
                <summary><span><strong>{{ inquiry.contact_name }}</strong><small>Project inquiry · {{ inquiry.id }}</small></span><span>{{ inquiry.status }}<small>{{ inquiry.created_at.slice(0, 10) }}</small></span></summary>
                <div class="details">
                  <dl><div><dt>Contact</dt><dd>{{ inquiry.contact_name }} · <a [href]="'mailto:' + inquiry.contact_email">{{ inquiry.contact_email }}</a>@if (inquiry.company) { · {{ inquiry.company }} }</dd></div>
                  <div><dt>Preferred contact</dt><dd><strong>{{ inquiry.contact_method === 'phone' ? 'Phone' : inquiry.contact_method === 'email' ? 'Email' : 'Not stated' }}</strong>@if (inquiry.phone) { · <a [href]="'tel:' + inquiry.phone">{{ inquiry.phone }}</a> }</dd></div>
                  <div><dt>Project</dt><dd class="notes">{{ inquiry.project }}</dd></div>
                  <div><dt>Attached files</dt><dd>@if (inquiry.files?.length) { <ul class="inquiry-files">@for (file of inquiry.files; track file.id) { <li><a [href]="'/api/admin/inquiries/' + inquiry.id + '/files/' + file.id" [attr.download]="file.filename">{{ file.filename }}</a> · {{ (file.size / 1024 / 1024).toFixed(1) }} MB</li> }</ul> }@if (!inquiry.files?.length) { None }</dd></div>
                  </dl>
                  @if (inquiry.status === 'Open') {
                    <button type="button" class="btn btn-outline" [disabled]="saving()" (click)="setInquiryStatus(inquiry.id, 'Closed')">Close inquiry</button>
                  } @else {
                    <button type="button" class="btn btn-outline" [disabled]="saving()" (click)="setInquiryStatus(inquiry.id, 'Open')">Reopen</button>
                  }
                  <div class="danger">@if (confirmDelete() === inquiry.id) { <span>Delete this inquiry for good?</span><button type="button" class="btn btn-danger" [disabled]="saving()" (click)="remove('inquiries', inquiry.id)">Yes, delete</button><button type="button" class="btn btn-outline" (click)="confirmDelete.set(null)">Keep it</button> @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> } } @else { <button type="button" class="btn btn-outline" [disabled]="saving()" (click)="confirmDelete.set(inquiry.id)">Delete inquiry</button> }</div>
                </div>
              </details>
            } @empty { <p>No matching inquiries.</p> }
          } @else {
            @for (order of orders(); track order.id) {
              <details class="order">
                <summary><span><strong>{{ order.customer_name }}</strong><small>{{ order.items.length ? 'Service' : 'Project inquiry' }} · {{ order.id }}</small></span><span class="head-right"><span>{{ order.status }}<small>{{ order.created_at.slice(0, 10) }} · {{ money(order.subtotal_cents / 100) }} USD</small></span><ng-container [ngTemplateOutlet]="deleteOrder" [ngTemplateOutletContext]="{ $implicit: order }"></ng-container></span></summary>
                <div class="details">
                  <dl><div><dt>Customer ID</dt><dd>#{{ order.customer_id }}</dd></div><div><dt>Order contact</dt><dd>{{ order.shipping_name }} · <a [href]="'mailto:' + order.shipping_email">{{ order.shipping_email }}</a></dd></div>
                  @if (order.shipping_address) { <div><dt>Shipping address</dt><dd>{{ order.shipping_address }}</dd></div> }
                  @if (contactPreference(order.notes); as contact) { <div><dt>Preferred contact</dt><dd><strong>{{ contact.method }}</strong>@if (contact.method === 'Phone' && contact.phone) { · <a [href]="'tel:' + contact.phone">{{ contact.phone }}</a> } @else if (contact.method === 'Email') { · <a [href]="'mailto:' + order.shipping_email">{{ order.shipping_email }}</a> } @else if (contact.phone) { · Phone {{ contact.phone }} }</dd></div> }
                  @if (order.notes) { <div><dt>Project and order notes</dt><dd class="notes">{{ order.notes }}</dd></div> }</dl>
                  <h2>Items</h2><ul>@for (item of order.items; track $index) { <li>{{ item.name }} × {{ item.quantity }} @if (item.unit) { ({{ item.unit === 'sample' ? 'specimen' : item.unit }}) }</li> } @empty { <li>General project inquiry: no service chosen yet.</li> }</ul>
                  <h2>Client files</h2>@if (clientFiles(order).length) { <ul>@for (file of clientFiles(order); track file.id) { <li><a [href]="'/api/admin/orders/' + order.id + '/files/' + file.id" [attr.download]="file.filename">{{ file.filename }}</a> · {{ (file.size / 1024 / 1024).toFixed(1) }} MB · {{ file.created_at.slice(0, 10) }}</li> }</ul> } @else { <p>No files uploaded.</p> }
                  <ng-container [ngTemplateOutlet]="orderStatus" [ngTemplateOutletContext]="{ $implicit: order, deleteInHeader: true }"></ng-container>
                </div>
              </details>
            } @empty { <p>No matching services.</p> }
          }
          @if (pages() > 1) {
            <div class="pagination"><button type="button" class="btn btn-outline" [disabled]="page() <= 1" (click)="load(page() - 1)">Previous</button><span>Page {{ page() }} of {{ pages() }}</span><button type="button" class="btn btn-outline" [disabled]="page() >= pages()" (click)="load(page() + 1)">Next</button></div>
          }
        }
      }
      <ng-template #deleteOrder let-order>
        <div class="danger" (click)="$event.stopPropagation()">@if (confirmDelete() === order.id) { <span>Delete this service for good?</span><button type="button" class="btn btn-danger" [disabled]="saving()" (click)="$event.preventDefault(); remove('orders', order.id)">Yes, delete</button><button type="button" class="btn btn-outline" (click)="$event.preventDefault(); confirmDelete.set(null)">Keep it</button> @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> } } @else { <button type="button" class="btn btn-outline" [disabled]="saving()" (click)="$event.preventDefault(); confirmDelete.set(order.id)">Delete service</button> }</div>
      </ng-template>
      <ng-template #orderStatus let-order let-deleteInHeader="deleteInHeader">
        @if (!priceEditable(order.status)) { <p class="muted">Price shown to the client: {{ money(order.subtotal_cents / 100) }} USD</p> }
        @if (nextStatuses(order.status).length) {
          <form class="status-form" (submit)="$event.preventDefault(); changeStatus(order.id, nextStatus.value, priceInput.value)">
            <label [hidden]="!priceEditable(order.status)">Price shown to the client (USD)<input #priceInput type="number" min="0" max="1000000" step="0.01" [value]="order.subtotal_cents / 100" (input)="priceInput.value !== '' && (nextStatus.value = 'Price set')"></label>
            <label>Update order status<select #nextStatus required>
              <option value="">Choose a status</option>
              @for (status of nextStatuses(order.status); track status) { <option [value]="status">{{ status }}</option> }
            </select></label>
            <button type="submit" class="btn btn-outline" [disabled]="saving()">Save status</button>
            @if (statusErrorFor() === order.id && actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
          </form>
        }
        @if (!deleteInHeader) { <ng-container [ngTemplateOutlet]="deleteOrder" [ngTemplateOutletContext]="{ $implicit: order }"></ng-container> }
        <div class="service-reports">
          <strong>Reports for this service</strong>
          @if (labFiles(order).length) { <ul>@for (file of labFiles(order); track file.id) { <li><a [href]="'/api/admin/orders/' + order.id + '/files/' + file.id" [attr.download]="file.filename">{{ file.filename }}</a> · {{ (file.size / 1024 / 1024).toFixed(1) }} MB · {{ file.created_at.slice(0, 10) }}</li> }</ul> } @else { <p class="muted">No report uploaded for this service yet.</p> }
          <form class="status-form" (submit)="$event.preventDefault(); uploadServiceReport(order.id, serviceReport)">
            <label>Upload report (PDF or other files, up to 5 at a time, 20 MB each)<input #serviceReport type="file" multiple required accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip"></label>
            <button type="submit" class="btn btn-outline" [disabled]="saving()">Upload report</button>
          </form>
        </div>
      </ng-template>
    </section>
  `,
  styles: `
    .db-status { font-size: .85rem; color: var(--muted, #555); margin: 0 0 .75rem; }
    .notes { white-space: pre-line; }
    .feedback { display: grid; gap: .6rem; overflow-wrap: anywhere; }
    .feedback-head { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
    .rating { color: #e0a100; font-size: 1.15rem; letter-spacing: .05em; white-space: nowrap; }
    .rating .dim { color: var(--line); }
    .feedback .publish { width: fit-content; }
    .service-reports { margin-top: 1rem; border: 1px solid var(--line); background: #f6f9f6; padding: .6rem; font-size: .85rem; }
    .service-reports ul { margin: .4rem 0 0; }
    .inquiry-files { margin: .3rem 0 0; padding-inline-start: 1.2rem; white-space: normal; }
    .muted { color: var(--muted); font-size: .85rem; }
    .files-card{display:grid;gap:.75rem}.choose{display:grid;gap:.2rem;font-size:.8rem;font-weight:600;max-width:36rem}.choose select{padding:.5rem;border:1px solid var(--line);background:white;color:var(--ink);font:inherit}.all-files{font-size:1.1rem;margin:1rem 0 0}.folder-link{font-weight:600;text-decoration:none!important;text-align:left}
    .order summary .head-right{display:flex;justify-content:flex-end;align-items:flex-start;gap:1rem;flex-wrap:wrap}.order summary .head-right .danger{margin-top:0;justify-content:flex-end;cursor:default}
    .danger { display: flex; gap: .6rem; align-items: center; flex-wrap: wrap; margin-top: .8rem; font-size: .85rem; }
    .btn-danger { background: #b3261e; color: #fff; border: 1px solid #b3261e; }
    .manage{border:1px solid var(--line);padding:.6rem;background:#f6f9f6}.manage summary{cursor:pointer;font-weight:600;font-size:.85rem}.manage form,.status-form{display:grid;gap:.55rem;margin-top:.65rem}.manage label,.status-form label{display:grid;gap:.2rem;font-size:.8rem}.manage input,.manage select,.status-form select,.status-form input{width:100%;padding:.5rem;border:1px solid var(--line);background:white;color:var(--ink);font:inherit}.manage .btn,.status-form .btn{justify-self:start}.notice{color:var(--primary)}
    .admin-head{display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap}.record-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:1rem;align-items:start}.record-row{border-top:1px solid var(--line);padding-top:.75rem;overflow-wrap:anywhere;font-size:.9rem}.record-row ul{padding-inline-start:1.25rem}.record-row a{font-size:.8rem}
    .admin{padding-block:3rem 6rem;display:grid;gap:1rem}.admin>.text-link,.card .btn{width:fit-content}.admin h1{font-size:clamp(2rem,5vw,3.5rem)}
    .switcher,.search,.pagination{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}.switcher button{padding:.6rem 1rem;background:var(--surface);border:1px solid var(--line);font:inherit;color:var(--ink);cursor:pointer}.switcher button[aria-pressed=true]{background:var(--primary);color:white}.switcher .db-link{padding:.6rem 1rem;border:1px dashed var(--primary);color:var(--primary);text-decoration:none}
    .search label{flex:1;min-width:12rem}.search input{width:100%;padding:.6rem;border:1px solid var(--line);background:white;color:var(--ink);font:inherit}.meta,.filter{font-size:.85rem;color:var(--muted)}
    .table-scroll{overflow:auto;border:1px solid var(--line)}table{border-collapse:collapse;text-align:left;width:100%;background:white;font-size:.86rem}th,td{padding:.8rem;border-bottom:1px solid var(--line)}th{white-space:nowrap;background:#edf3ef}small{display:block;color:var(--muted);font-size:.75rem}button.text-link{border:0;background:none;font:inherit;cursor:pointer;padding:0;text-decoration:underline}
    .order{border:1px solid var(--line);background:white}.order summary{display:grid;grid-template-columns:1fr 1fr;gap:1rem;padding:1rem;cursor:pointer;overflow-wrap:anywhere}.order summary::marker{content:''}.order summary strong::before{content:'＋ '}.order[open] summary strong::before{content:'− '}.order summary>span:last-child{text-align:right}.details{border-top:1px solid var(--line);padding:1rem;overflow-wrap:anywhere}.details dl{margin:0 0 1rem}.details dl>div{margin-bottom:.55rem}.details dt{font-weight:600}.details dd{margin:0;white-space:pre-wrap}.details h2{font-size:1.1rem}.details ul{padding-inline-start:1.2rem;margin-bottom:0}.pagination{justify-content:center}.error{color:#8a3326}
  `,
})
export class AdminPage implements OnInit {
  private readonly router = inject(Router);
  /** Reads the preferred contact method and phone that inquiry forms put at the top of the notes. */
  protected contactPreference(notes: string): { method: string; phone: string } | null {
    const method = /^Preferred contact method: (Email|Phone)$/m.exec(notes ?? '')?.[1] ?? '';
    const phone = /^Phone: (.+)$/m.exec(notes ?? '')?.[1]?.trim() ?? '';
    return method || phone ? { method: method || 'Not stated', phone } : null;
  }
  protected readonly saving = signal(false);
  protected readonly notice = signal('');
  protected readonly actionError = signal('');
  protected readonly fileChosen = signal(false);
  protected readonly signingOut = signal(false);
  protected readonly profileCustomer = signal<Customer | null>(null);
  protected readonly profile = signal<CustomerProfile | null>(null);
  protected readonly view = signal<'customers' | 'inquiries' | 'orders' | 'reports' | 'feedback'>('customers');
  protected readonly access = signal<'pending' | 'allowed' | 'anonymous' | 'forbidden'>('pending');
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly customers = signal<Customer[]>([]);
  protected readonly orders = signal<Order[]>([]);
  protected readonly inquiries = signal<Inquiry[]>([]);
  protected readonly reports = signal<ReportRow[]>([]);
  protected readonly customerOptions = signal<CustomerOption[]>([]);
  /** The customer whose report folders the Reports tab shows. */
  protected readonly filesCustomer = signal<number | null>(null);
  protected readonly filesFolder = signal<number | null>(null);
  protected readonly feedback = signal<Feedback[]>([]);
  protected readonly average = signal<number | null>(null);
  protected readonly customerFilter = signal<Customer | null>(null);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly pages = signal(1);
  protected readonly money = formatUsd;
  protected query = '';
  private appliedQuery = '';
  private request?: AbortController;

  /** Which database the live site uses, so staff can check it without reading server logs. */
  protected readonly database = signal<{ database: { label: string }; counts: { customers: number; reports: number; inquiries: number; feedback: number } } | null>(null);

  async ngOnInit() {
    // Check the sign-in first: a logged-out visitor sees the sign-in prompt without 401s in the console.
    try {
      const session = await fetch('/api/session');
      const customer = session.ok ? (await session.json()).customer : undefined;
      if (customer === null) { this.access.set('anonymous'); this.loading.set(false); return; }
      if (customer && !customer.isAdmin) { this.access.set('forbidden'); this.loading.set(false); return; }
    } catch { /* fall through: load() reports the problem */ }
    void this.load(1);
    void this.loadDatabase();
  }

  private async loadDatabase() {
    try {
      const response = await fetch('/api/admin/status');
      if (response.ok) this.database.set(await response.json());
    } catch { /* the dashboard works without it */ }
  }

  /** Opens that customer's folders at this report folder, above the list. */
  protected openReportFolder(report: ReportRow) {
    this.filesFolder.set(report.id);
    this.filesCustomer.set(report.customer_id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected openReportCustomer(report: ReportRow) {
    this.openCustomer({ id: report.customer_id, name: report.customer_name, email: report.customer_email, company: report.customer_company } as Customer);
  }

  private async loadCustomerOptions() {
    try {
      const response = await fetch('/api/admin/customer-options');
      if (response.ok) this.customerOptions.set((await response.json()).customers ?? []);
    } catch { /* the list stays empty; uploading from a customer record still works */ }
  }

  protected switchTo(view: 'customers' | 'inquiries' | 'orders' | 'reports' | 'feedback') {
    if (view === 'reports') void this.loadCustomerOptions();
    this.profileCustomer.set(null);
    this.profile.set(null);
    this.actionError.set('');
    this.notice.set('');
    this.view.set(view);
    this.customerFilter.set(null);
    this.query = this.appliedQuery = '';
    void this.load(1);
  }

  protected openCustomer(customer: Customer) {
    this.fileChosen.set(false);
    this.actionError.set('');
    this.notice.set('');
    this.profileCustomer.set(customer);
    this.profile.set(null);
    void this.load(1);
  }

  protected async signOut() {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    try {
      const result = await fetch('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!result.ok && result.status !== 401) throw new Error();
      this.request?.abort();
      this.customers.set([]);
      this.orders.set([]);
      this.profile.set(null);
      this.access.set('anonymous');
      await this.router.navigateByUrl('/portal', { replaceUrl: true });
    } catch { this.error.set('Unable to sign out. Please try again.'); }
    finally { this.signingOut.set(false); }
  }

  protected showOrders(customer: Customer) {
    this.profileCustomer.set(null);
    this.profile.set(null);
    this.view.set('orders');
    this.customerFilter.set(customer);
    this.query = this.appliedQuery = '';
    void this.load(1);
  }

  protected nextStatuses(status: string): readonly string[] {
    if (status === 'Awaiting lab confirmation' || status === 'Price set') return ['Price set', 'Confirmed - awaiting payment', 'Cancelled'];
    if (status === 'Confirmed - awaiting payment') return ['Fulfilled', 'Cancelled'];
    return [];
  }

  protected clientFiles(order: Pick<Order, 'files'>) {
    return (order.files ?? []).filter(file => file.uploaded_by !== 'lab');
  }

  protected labFiles(order: Pick<Order, 'files'>) {
    return (order.files ?? []).filter(file => file.uploaded_by === 'lab');
  }

  protected async uploadServiceReport(orderId: string, input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    if (!files.length) return;
    if (files.length > 5 || files.some(file => file.size > 20 * 1024 * 1024)) {
      this.notice.set('');
      this.actionError.set('Upload up to 5 files at a time, each no larger than 20 MB.');
      return;
    }
    const body = new FormData();
    for (const file of files) body.append('files', file);
    if (await this.save('orders/' + encodeURIComponent(orderId) + '/files', body, 'Report uploaded. The client can download it in this service.')) input.value = '';
  }

  protected priceEditable(status: string) { return status === 'Awaiting lab confirmation' || status === 'Price set'; }

  protected readonly confirmDelete = signal<string | null>(null);
  protected async remove(kind: 'orders' | 'inquiries' | 'feedback', id: string) {
    const done = { orders: 'Service deleted.', inquiries: 'Inquiry deleted.', feedback: 'Feedback deleted.' }[kind];
    if (await this.save(kind + '/' + encodeURIComponent(id) + '/delete', {}, done)) this.confirmDelete.set(null);
  }

  protected async publishFeedback(id: number, published: boolean) {
    await this.save('feedback/' + id + '/publish', { published }, published ? 'Feedback is now shown on the Feedback page (up to the 10 most recent).' : 'Feedback removed from the Feedback page.');
  }

  protected async setInquiryStatus(inquiryId: string, status: 'Open' | 'Closed') {
    await this.save('inquiries/' + encodeURIComponent(inquiryId) + '/status', { status }, status === 'Closed' ? 'Inquiry closed.' : 'Inquiry reopened.');
  }

  protected readonly statusErrorFor = signal<string | null>(null);
  protected async changeStatus(orderId: string, status: string, price = '') {
    if (!status) return;
    this.statusErrorFor.set(orderId);
    if (status === 'Price set') {
      // Saving a price is the "Price set" status: one request stores the price and moves the order there.
      const totalUsd = Number(price);
      if (price === '' || !Number.isFinite(totalUsd) || totalUsd < 0) {
        this.notice.set('');
        this.actionError.set('Enter the price shown to the client to set the status to Price set.');
        return;
      }
      await this.save('orders/' + encodeURIComponent(orderId) + '/price', { totalUsd }, 'Price set. The client now sees this price.');
      return;
    }
    await this.save('orders/' + encodeURIComponent(orderId) + '/status', { status }, 'Order status updated.');
  }

  private async save(path: string, body: FormData | object, success: string): Promise<boolean> {
    if (this.saving()) return false;
    this.saving.set(true);
    this.actionError.set('');
    this.notice.set('');
    try {
      const upload = body instanceof FormData;
      const response = await fetch('/api/admin/' + path, {
        method: 'POST',
        headers: upload ? undefined : { 'Content-Type': 'application/json' },
        body: upload ? body : JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401 || response.status === 403) await this.load(1);
      // 405 means the API does not know this action yet: the Node server is still running older code.
      if (response.status === 405) throw new Error('The server does not support this action yet. Restart the Node server so it runs the latest code, then try again.');
      if (!response.ok) throw new Error(result.error || 'Unable to save this change.');
      this.notice.set(success);
      await Promise.all([this.load(this.page()), this.loadDatabase()]);
      return true;
    } catch (error) { this.actionError.set(error instanceof Error ? error.message : 'Unable to save this change.'); return false; }
    finally { this.saving.set(false); }
  }

  protected search() {
    this.appliedQuery = this.query.trim();
    void this.load(1);
  }

  protected async load(page: number) {
    this.request?.abort();
    const request = this.request = new AbortController();
    const params = new URLSearchParams({ page: String(page), q: this.appliedQuery });
    const customer = this.customerFilter();
    if (customer) params.set('customerId', String(customer.id));
    this.loading.set(true);
    this.error.set('');
    this.customers.set([]);
    this.orders.set([]);
    this.inquiries.set([]);
    this.reports.set([]);
    this.feedback.set([]);
    this.profile.set(null);
    this.fileChosen.set(false);
    try {
      const profileCustomer = this.profileCustomer();
      const path = profileCustomer ? 'customers/' + profileCustomer.id : this.view() + '?' + params;
      const response = await fetch('/api/admin/' + path, { signal: request.signal });
      if (request.signal.aborted) return;
      if (response.status === 401 || response.status === 403) {
        this.access.set(response.status === 401 ? 'anonymous' : 'forbidden');
        return;
      }
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (request.signal.aborted) return;
      this.access.set('allowed');
      if (profileCustomer) { this.profile.set(result); return; }
      this.customers.set(result.customers || []);
      this.orders.set(result.orders || []);
      this.inquiries.set(result.inquiries || []);
      this.reports.set(result.reports || []);
      this.feedback.set(result.feedback || []);
      this.average.set(result.average ?? null);
      this.total.set(result.total);
      this.page.set(result.page);
      this.pages.set(Math.max(1, Math.ceil(result.total / result.pageSize)));
    } catch {
      if (!request.signal.aborted) this.error.set('Unable to load administration data. Please try again.');
    } finally { if (!request.signal.aborted) this.loading.set(false); }
  }
}
