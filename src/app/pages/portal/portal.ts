import { Component, signal, OnInit, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SERVICES } from '../../data/site.data';
import { QuoteForm } from '../../shared/quote-form';
import { QuoteDialog } from '../../shared/quote-dialog';
import { MAX_QUOTE_SAMPLES, quoteSampleCount, SERVICE_PRICING } from '../../data/service-pricing';
interface OrderFile { id: number; filename: string; size: number; uploaded_by: 'customer' | 'lab'; created_at: string }
const MAX_FILE_MB = 20;
interface PortalData {
  customer: { name: string; company: string; email: string; isAdmin?: boolean };
  orders: {id:string;status:string;created_at:string;notes:string;quoted_total?:number|null;items:{name:string;sku:string;quantity:number;demo:number;unit?:string|null}[];files:OrderFile[]}[];
  inquiries?: { id: string; status: string; company: string; phone: string; contact_method: string; project: string; order_id: string | null; created_at: string }[];
  subscriptions: { id: number; service: string; plan: string; status: string; renewal_date: string | null }[];
  reports: { id: number; title: string; sample_id: string; analysis: string; status: string; issued_at: string | null; filename: string | null }[];
}
@Component({
  selector: 'app-client-portal', imports: [FormsModule, RouterLink, QuoteForm, QuoteDialog],
  template: `
    <section class="portal"><div class="container">
      @if (loading()) { <div class="loading" role="status">Loading your client workspace…</div> }
      @else if (!data()) {
        <div class="login-layout"><div class="intro"><span class="eyebrow">HOUSTON ELECTRON MICROSCOPY / CLIENT PORTAL</span><h1>Your science.<br>Your insights.<br><em>One secure place.</em></h1><p>Access your laboratory services and analysis reports, whenever your work calls for them.</p><div class="benefit">01 <span>Your subscribed analytical services</span></div><div class="benefit">02 <span>Reports and project references in one place</span></div><div class="benefit">03 <span>Direct access to your laboratory team</span></div><small>New to Houston EM? <button type="button" class="link-button" (click)="registering.set(true)">Register with a quote request</button></small></div>
        <form class="login-card" (ngSubmit)="login()"><span class="eyebrow">CLIENT ACCESS</span><h2>Welcome back.</h2><p>Sign in with your laboratory client account.</p><label for="email">Email or username</label><input id="email" name="email" type="text" autocomplete="username" required [(ngModel)]="email" placeholder="you@company.com or username"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="256" [(ngModel)]="password" placeholder="Enter your password">
        @if (error()) {<p class="error" role="alert">{{error()}}</p>}
        <button class="btn btn-primary" type="submit" [disabled]="busy()">{{busy() ? 'Signing in…' : 'Sign in to your workspace'}} <span>→</span></button><div class="login-note">No account yet? <button type="button" class="link-button" (click)="registering.set(true)">Register here</button><br>Account or password assistance? <a href="mailto:LAB@houstonem.com">Contact LAB&#64;houstonem.com</a></div></form></div>
        @if (registering()) {
          <section class="register card-like" aria-label="Register">
            <p class="register-intro">Register by sending your first quote request. We'll create your Client Portal account with it, and you can sign in any time to follow the quote and order the service.</p>
            <app-quote-form titleId="register-title" [requireAccount]="true" [presetService]="returnService" [presetSamples]="returnSamples" (accountCreated)="registered()" />
          </section>
        }
      } @else { @if (data(); as portal) {
        <div class="dashboard-head"><div><span class="eyebrow">CLIENT WORKSPACE</span><h1>Welcome, {{portal.customer.name}}.</h1><p>@if (portal.customer.company) {{{portal.customer.company}} · }{{portal.customer.email}}</p></div><button type="button" class="btn btn-outline" (click)="logout()" [disabled]="busy()">Sign out ↗</button></div>
        @if (returnService && !justRegistered()) { <a class="btn btn-primary" [routerLink]="['/services', returnService, 'order']" [queryParams]="{ samples: returnSamples }">Continue your quote request ↗</a> }
        @if(error()){<p class="error" role="alert">{{error()}}</p>}
        <div class="stats"><div><span>Services</span><strong>{{serviceCount()}}</strong></div><div><span>Available reports</span><strong>{{readyReports()}}</strong></div><div><span>Laboratory support</span><a href="mailto:LAB@houstonem.com">Contact your expert ↗</a></div></div>
        <div class="workspace">
        <section class="reports"><div class="reports-head"><div><span class="eyebrow">DOCUMENT LIBRARY</span><h2>Analysis reports</h2></div><label class="search"><span class="sr-only">Search reports</span><input type="search" placeholder="Search title, project or analysis…" [(ngModel)]="query"></label></div><div class="table-scroll"><table><thead><tr><th>Report / project</th><th>Analysis</th><th>Date</th><th>Status</th><th><span class="sr-only">Download</span></th></tr></thead><tbody>@for(report of filteredReports(); track report.id){<tr><td><strong>{{report.title}}</strong><small>{{report.sample_id}}</small></td><td>{{report.analysis}}</td><td>{{report.issued_at || '—'}}</td><td><span class="status" [class.pending]="report.status!=='Ready'">{{report.status}}</span></td><td>@if(report.status==='Ready' && report.filename){<button class="download" [disabled]="downloading()===report.id" (click)="download(report.id, report.filename)">{{downloading()===report.id ? 'Downloading…' : 'PDF ↓'}}</button>} @else {<span>—</span>}</td></tr>} @empty {<tr><td colspan="5" class="empty">{{query ? 'No reports match your search.' : 'Your reports will appear here when your laboratory publishes them.'}}</td></tr>}</tbody></table></div></section></div>
        <section class="orders"><div class="reports-head"><div><span class="eyebrow">LABORATORY SERVICES</span><h2>My inquiries &amp; services</h2></div><div class="order-actions"><button type="button" class="btn btn-primary" (click)="inquiry.open()">Inquiry about my project ↗</button><a class="btn btn-outline" routerLink="/services">Choose a service ↗</a></div></div><p class="order-note">Send an inquiry about your project, or add a service yourself from the catalog. The lab discusses each inquiry with you; once the service and price are agreed, it appears here as a service with its price.</p>
        @for(inquiry of separateInquiries(); track inquiry.id){<article class="order"><div><span class="badges"><span class="kind inquiry">Project inquiry</span><span class="status pending">{{ inquiry.status === 'Open' ? 'Under discussion' : 'Closed' }}</span></span><small>{{inquiry.created_at.slice(0,10)}}</small></div><code>{{inquiry.id}}</code>
          <p class="notes inquiry-text">{{ inquiry.project }}</p>
          @if(inquiry.status === 'Open'){
            <p class="inquiry-note">The lab will {{ inquiry.contact_method === 'phone' ? 'call' : 'email' }} you to discuss the analysis and price. If you already know the service you need, choose it here.</p>
            <form class="choose-service" #pick="ngForm" (ngSubmit)="chooseService(inquiry.id, pick)">
              <label>Service<select name="service" ngModel required><option value="" disabled selected>Choose a service</option>@for(entry of quotable; track entry.slug){<option [value]="entry.slug">{{ entry.title }}</option>}</select></label>
              <label class="qty">Quantity<input name="quantity" type="number" min="1" [max]="maxSamples" step="1" [ngModel]="1" required></label>
              <button type="submit" class="btn btn-outline" [disabled]="pick.invalid || choosing() === inquiry.id">{{ choosing() === inquiry.id ? 'Adding…' : 'Add this service' }} ↗</button>
            </form>
            @if(chooseError() && chooseErrorFor === inquiry.id){<p class="error" role="alert">{{ chooseError() }}</p>}
          }
        </article>}
        @for(order of portal.orders;track order.id){<article class="order"><div><span class="badges"><span class="kind" [class.inquiry]="!order.items.length">{{ order.items.length ? 'Service' : 'Project inquiry' }}</span><span class="status pending">{{order.status}}</span></span><small>{{order.created_at.slice(0,10)}}</small></div><code>{{order.id}}</code>@if(inquiryFor(order.id); as from){<div class="from-inquiry"><span class="kind inquiry">Your project inquiry</span> <code>{{ from.id }}</code><p class="notes inquiry-text">{{ from.project }}</p></div>}@if(order.items.length){<ul>@for(item of order.items;track $index){<li><span>{{item.name}} × {{item.quantity}} @if(item.unit){<small>{{ item.unit === 'sample' ? 'specimen' : item.unit }}{{ item.quantity === 1 ? '' : 's' }}</small>} @if(item.demo){<small>Demo item</small>}</span></li>}</ul>} @else {<p class="inquiry-note">Your project inquiry: the lab will recommend the analysis.</p>}<div class="order-total"><span>Price</span><strong>{{ order.quoted_total != null ? '$' + order.quoted_total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' USD' : 'To be confirmed by the lab' }}</strong></div>
          <button type="button" class="toggle" [attr.aria-expanded]="openOrder() === order.id" (click)="openOrder.set(openOrder() === order.id ? null : order.id)">{{ openOrder() === order.id ? 'Hide details' : 'Details & files' }} ({{ order.files.length }} {{ order.files.length === 1 ? 'file' : 'files' }})</button>
          @if(openOrder() === order.id){
            <div class="order-detail">
              @for(item of order.items;track $index){
                @if(service(item.sku); as svc){
                  <section><h3>{{ svc.title }}</h3><p>{{ svc.summary }}</p>
                    @if(pricing(item.sku); as price){<dl><div><dt>What to send</dt><dd>{{ price.sample }}</dd></div><div><dt>What you receive</dt><dd>{{ price.deliverable }}</dd></div></dl>}
                    <a class="text-link" [routerLink]="['/services', svc.slug]">View service page ↗</a></section>
                }
              }
              @if(order.notes){<section><h3>Your request</h3><p class="notes">{{ order.notes }}</p></section>}
              <section><h3>Files</h3>
                @if(order.files.length){<ul class="files">@for(file of order.files;track file.id){<li><a [href]="'/api/orders/' + order.id + '/files/' + file.id" [attr.download]="file.filename">{{ file.filename }}</a><small>{{ fileSize(file.size) }} · {{ file.uploaded_by === 'lab' ? 'From the lab' : 'Uploaded by you' }} · {{ file.created_at.slice(0,10) }}</small></li>}</ul>}
                @else {<p class="hint">No files yet.</p>}
                @if(order.status !== 'Cancelled'){
                  <label class="upload">Add project photos, drawings, data sheets or earlier results
                    <input #picker type="file" multiple [accept]="accept" [disabled]="uploading() === order.id" (change)="upload(order.id, picker)">
                  </label>
                  <p class="hint">Up to 5 files at a time, {{ maxFileMb }} MB each. PDF, images, Word, Excel, PowerPoint, CSV, TXT or ZIP.</p>
                  @if(uploading() === order.id){<p class="hint" role="status">Uploading…</p>}
                  @if(uploadError() && uploadErrorFor === order.id){<p class="error" role="alert">{{ uploadError() }}</p>}
                }
              </section>
            </div>
          }
        </article>}@empty{@if(!(portal.inquiries ?? []).length){<p class="empty">No inquiries or services yet. Start with an <button type="button" class="link-button" (click)="inquiry.open()">inquiry about your project</button> or <a routerLink="/services">choose a service</a>.</p>}}</section>
        <app-quote-dialog #inquiry (closed)="load()" />
      }}
    </div></section>
  `,
  styles: `
    .badges{display:inline-flex;gap:8px;flex-wrap:wrap;align-items:center}.kind{display:inline-block;padding:4px 8px;font-size:10px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;border-radius:3px;background:#245c62;color:#fff}.kind.inquiry{background:#e6f1f2;color:#245c62;border:1px solid #245c62}.from-inquiry{margin:12px 0;padding:12px 14px;background:#f3f7f7;border-left:3px solid #245c62}.from-inquiry code{font-size:11px}.choose-service{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin:8px 0}.choose-service label{display:grid;gap:4px;font-size:12px;font-weight:600}.choose-service select,.choose-service input{padding:8px 10px;border:1px solid var(--line);font:inherit;font-size:13px;background:#fff}.choose-service .qty input{width:80px}.inquiry-text{font-size:13px;margin:10px 0;white-space:pre-line}.inquiry-note{font-size:13px;color:var(--muted);margin:10px 0}
    .order-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.order-actions .btn{font-size:13px}
    .login-card .link-button,.link-button{display:inline;width:auto;min-height:0;margin:0;border:0;background:none;padding:0;font:inherit;color:var(--primary);text-decoration:underline;cursor:pointer}.register{margin-top:50px;max-width:680px;padding:36px;background:white;border:1px solid var(--line)}.register-intro{font-size:14px;color:var(--muted);margin-bottom:20px;line-height:1.7}
    .orders{margin-top:30px;padding:25px;background:white;border:1px solid var(--line)}.orders .text-link{font-size:12px}.order-note{font-size:12px;color:var(--muted);margin-bottom:25px}.order{padding:22px 0;border-top:1px solid var(--line)}.order>div:first-child{display:flex;align-items:center;justify-content:space-between;gap:10px}.order small{font-size:10px;color:var(--muted)}.order code{display:block;font-size:10px;margin:12px 0;overflow-wrap:anywhere}.order ul{padding:0;list-style:none;font-size:12px}.order li{display:flex;justify-content:space-between;gap:20px;margin-bottom:8px}.order li small{margin-left:8px}.order li strong{font-weight:500;white-space:nowrap}.order-total{display:flex;justify-content:space-between;gap:20px;font-size:12px;padding-top:15px;border-top:1px solid var(--line)}.toggle{margin-top:14px;border:1px solid var(--line);background:#f4f7f7;color:var(--primary);font:600 12px var(--font-sans);padding:8px 12px;border-radius:3px;cursor:pointer}.order-detail{display:grid;gap:18px;margin-top:16px;padding:18px;background:#f8fafa;border:1px solid var(--line)}.order-detail h3{font-size:14px;margin:0 0 6px}.order-detail p{font-size:12px;color:var(--muted);line-height:1.6;margin:0 0 8px}.order-detail dl{margin:0 0 8px;font-size:12px}.order-detail dl div{padding:6px 0;border-top:1px solid var(--line)}.order-detail dt{font-weight:600}.order-detail dd{margin:2px 0 0;color:var(--muted)}.order-detail .text-link{font-size:12px}.notes{white-space:pre-wrap}.files{padding:0;margin:0 0 10px;list-style:none;display:grid;gap:8px}.order .files li{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;justify-content:flex-start;margin:0}.files a{color:var(--primary);font-weight:600;overflow-wrap:anywhere}.order .files small{margin:0}.upload{font-weight:600;font-size:12px;margin:10px 0 6px}.upload input{padding:9px;font-size:12px;background:#fff}.hint{font-size:11px!important}
    .portal{background:#eff3f3;padding:65px 0;min-height:75vh}.login-layout{display:grid;grid-template-columns:1.2fr 1fr;gap:100px;align-items:center}.intro h1{font-size:58px;line-height:1.12;margin:25px 0;font-weight:500;letter-spacing:-.05em}.intro em{font-style:normal;color:#4c8187}.intro>p{color:var(--muted);max-width:410px;font-size:16px;margin-bottom:30px}.benefit{display:flex;gap:23px;padding:16px 0;border-top:1px solid var(--line);font:11px var(--font-mono);color:var(--primary);max-width:410px}.benefit span{font:14px var(--font-sans);color:var(--ink)}.intro>small{display:block;margin-top:25px;color:var(--muted)}.login-card{padding:40px;background:white;border:1px solid var(--line);box-shadow:0 20px 60px #0f3c4108}.login-card h2{font-size:32px;margin:16px 0 10px}.login-card>p{font-size:13px;color:var(--muted);margin-bottom:26px}label{display:block;font-size:12px;font-weight:600;margin:18px 0 8px}input{width:100%;padding:13px;border:1px solid #c7d4d5;border-radius:3px;font:14px var(--font-sans);background:#fff;color:var(--ink)}.login-card button{width:100%;justify-content:space-between;margin-top:25px;min-height:48px}.login-note{margin-top:25px;border-top:1px solid var(--line);padding-top:20px;font-size:12px;color:var(--muted)}.error{background:#fff0ed;color:#9d3224!important;padding:12px;font-size:13px;margin:15px 0!important}.dashboard-head{display:flex;justify-content:space-between;align-items:center;gap:20px}.dashboard-head h1{font-size:38px;margin:12px 0}.dashboard-head p{font-size:13px;color:var(--muted)}.stats{display:grid;grid-template-columns:1fr 1fr 1.3fr;margin:35px 0;background:var(--deep);color:white}.stats>div{padding:25px;border-right:1px solid #ffffff25}.stats span{display:block;font-size:11px;color:#c8d8da}.stats strong{display:block;font-size:35px;font-weight:500}.stats a{display:block;margin-top:15px;font-size:17px}.workspace{display:grid;grid-template-columns:minmax(0,1fr);gap:30px}aside,.reports{background:white;border:1px solid var(--line);padding:25px}h2{font-size:23px;margin:10px 0 25px}.subscription{padding:18px 0;border-top:1px solid var(--line)}.subscription h3{font-size:16px;margin:12px 0 6px}.subscription p{font-size:13px;color:var(--muted)}.subscription small{font-size:11px;color:var(--muted)}aside>.text-link{font-size:12px;margin-top:20px}.status{display:inline-block;padding:4px 8px;background:#e6f1f2;color:#245c62;font-size:10px;border-radius:3px;white-space:nowrap}.status.pending{background:#fff0d6;color:#795311}.reports-head{display:flex;align-items:center;justify-content:space-between;gap:20px}.search{margin:0;max-width:260px}.search input{font-size:12px}.table-scroll{overflow:auto}table{border-collapse:collapse;width:100%;text-align:left;font-size:12px}th{font-size:10px;text-transform:uppercase;letter-spacing:.04em;background:#f4f7f7;color:var(--muted);font-weight:500}td,th{padding:16px 12px;border-bottom:1px solid var(--line)}td strong{display:block;font-size:13px}td small{display:block;color:var(--muted);margin-top:5px}.download{background:none;border:0;color:var(--primary);font:600 12px var(--font-sans);cursor:pointer;white-space:nowrap}.empty{padding:25px 0;color:var(--muted);font-size:13px}.loading{text-align:center;padding:80px}button:disabled{opacity:.6;cursor:wait}@media(max-width:1000px){.login-layout{gap:40px}.intro h1{font-size:45px}.workspace{grid-template-columns:1fr}.reports-head{flex-wrap:wrap}}@media(max-width:650px){.portal{padding:35px 0}.login-layout{grid-template-columns:1fr}.intro h1{font-size:40px}.login-card{padding:25px}.stats{grid-template-columns:1fr 1fr}.stats>div:last-child{grid-column:1/-1;border-top:1px solid #ffffff25}.dashboard-head{align-items:start}.dashboard-head h1{font-size:28px}.dashboard-head .btn{font-size:11px;white-space:nowrap}.reports{padding:15px}.search{max-width:100%;width:100%;margin-bottom:20px}}
  `,
})
export class PortalPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly returnService = SERVICES.find(service => service.slug === this.route.snapshot.queryParamMap.get('orderService'))?.slug;
  protected readonly returnSamples = quoteSampleCount(this.route.snapshot.queryParamMap.get('samples'));
  /** Shows the shared quote form in registration mode; ?register=1 opens it directly. */
  protected readonly registering = signal(this.route.snapshot.queryParamMap.get('register') === '1');
  protected readonly loading=signal(true); protected readonly busy=signal(false); protected readonly error=signal('');
  protected readonly data=signal<PortalData|null>(null); protected readonly downloading=signal<number|null>(null);
  protected email=''; protected password=''; protected query='';
  /** The quote form created the account and signed the visitor in: show their workspace. */
  protected readonly justRegistered = signal(false);
  protected async registered(){ this.justRegistered.set(true); await this.load(); }
  async ngOnInit(){try{await this.load();}finally{this.loading.set(false);}}
  protected async load(){try{const res=await fetch('/api/portal');if(res.status===401){this.data.set(null);return;}if(!res.ok)throw Error();const portal: PortalData=await res.json();if(portal.customer.isAdmin){await this.router.navigateByUrl('/admin',{replaceUrl:true});return;}this.data.set(portal);}catch{this.error.set('Unable to connect to the laboratory. Please try again shortly.');}}
  protected async login(){if(this.busy())return;this.busy.set(true);this.error.set('');try{const res=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:this.email,password:this.password})});const result=await res.json();if(!res.ok){this.error.set(result.error);return;}this.password='';await this.load();}catch{this.error.set('Unable to sign in. Please try again shortly.');}finally{this.busy.set(false);}}
  protected async logout(){this.busy.set(true);this.error.set('');try{const res=await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!res.ok&&res.status!==401)throw Error();this.data.set(null);this.query='';}catch{this.error.set('Unable to sign out. Please try again.');}finally{this.busy.set(false);}}
  protected readonly openOrder=signal<string|null>(null); protected readonly uploading=signal<string|null>(null); protected readonly uploadError=signal(''); protected uploadErrorFor='';
  protected readonly maxFileMb=MAX_FILE_MB; protected readonly accept='.pdf,.jpg,.jpeg,.png,.gif,.webp,.tif,.tiff,.bmp,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip';
  protected service(slug:string){return SERVICES.find(service=>service.slug===slug);}
  protected pricing(slug:string){return SERVICE_PRICING[slug];}
  protected fileSize(bytes:number){return bytes<1024*1024?`${Math.max(1,Math.round(bytes/1024))} KB`:`${(bytes/1024/1024).toFixed(1)} MB`;}
  protected async upload(orderId:string,picker:HTMLInputElement){const files=[...(picker.files||[])];if(!files.length)return;this.uploadErrorFor=orderId;this.uploadError.set('');
    if(files.length>5){this.uploadError.set('Choose up to 5 files at a time.');picker.value='';return;}
    const large=files.find(file=>file.size>MAX_FILE_MB*1024*1024);if(large){this.uploadError.set(`${large.name} is larger than ${MAX_FILE_MB} MB.`);picker.value='';return;}
    const body=new FormData();for(const file of files)body.append('files',file);this.uploading.set(orderId);
    try{const res=await fetch(`/api/orders/${encodeURIComponent(orderId)}/files`,{method:'POST',body});if(res.status===401){this.data.set(null);this.error.set('Your session expired. Please sign in again.');return;}const result=await res.json().catch(()=>({}));if(!res.ok){this.uploadError.set(result.error||'Unable to upload the files.');return;}await this.load();}
    catch{this.uploadError.set('Unable to upload the files. Please try again.');}finally{this.uploading.set(null);picker.value='';}}
  protected readonly quotable = SERVICES.filter(entry => SERVICE_PRICING[entry.slug]?.startingUsd != null);
  protected readonly maxSamples = MAX_QUOTE_SAMPLES;
  protected readonly choosing = signal<string | null>(null);
  protected readonly chooseError = signal('');
  protected chooseErrorFor = '';
  /** Inquiries that have not become a service are listed on their own; the rest sit on top of their service. */
  /** Only real services count: an inquiry (even one saved as an order before inquiries had their own place) does not. */
  protected serviceCount() { return (this.data()?.orders ?? []).filter(order => order.items.length).length; }
  protected separateInquiries() { return (this.data()?.inquiries ?? []).filter(inquiry => !inquiry.order_id); }
  protected inquiryFor(orderId: string) { return this.data()?.inquiries?.find(inquiry => inquiry.order_id === orderId); }
  protected async chooseService(inquiryId: string, form: NgForm) {
    if (form.invalid || this.choosing()) return;
    this.choosing.set(inquiryId); this.chooseError.set(''); this.chooseErrorFor = inquiryId;
    try {
      const res = await fetch(`/api/inquiries/${encodeURIComponent(inquiryId)}/service`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ service: form.value.service, quantity: Number(form.value.quantity) }) });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) { this.chooseError.set(result.error || 'Unable to add the service.'); return; }
      await this.load();
    } catch { this.chooseError.set('Unable to add the service. Please try again.'); }
    finally { this.choosing.set(null); }
  }
  protected readyReports(){return this.data()?.reports.filter(r=>r.status==='Ready'&&r.filename).length || 0;}
  protected filteredReports(){const query=this.query.trim().toLowerCase();return this.data()?.reports.filter(r=>`${r.title} ${r.sample_id} ${r.analysis}`.toLowerCase().includes(query)) || [];}
  protected async download(id:number,filename:string){this.downloading.set(id);this.error.set('');try{const res=await fetch(`/api/reports/${id}/download`);if(res.status===401){this.data.set(null);this.error.set('Your session expired. Please sign in again.');return;}if(!res.ok)throw Error();const url=URL.createObjectURL(await res.blob());const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{this.error.set('Unable to download this report. Please try again or contact the lab.');}finally{this.downloading.set(null);}}
}
