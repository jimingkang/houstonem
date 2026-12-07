import { Component, OnInit, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

type Column = { name: string; type: 'integer' | 'text' | 'blob'; primaryKey: boolean; auto: boolean; nullable: boolean; hasDefault: boolean; secret: boolean; editable: boolean };
type TableInfo = { name: string; canInsert: boolean; needsPassword: boolean; columns: Column[] };
type Row = Record<string, string | number | null>;
type Account = { id: number; email: string; name: string; company: string; isAdmin: boolean; portalAccount: boolean };
type AccountForm = { id: number | null; email: string; name: string; company: string; password: string; repeat: string; admin: boolean };
type Editor = { mode: 'insert' | 'update'; key: Row | null; values: Record<string, string>; original: Record<string, string>; password: string };

const LONG_TEXT = new Set(['project', 'notes', 'description', 'comments', 'shipping_address']);

/** Administrators view and change the site's database tables directly: a small phpMyAdmin for /admin/db. */
@Component({
  selector: 'app-database-page',
  imports: [FormsModule, RouterLink],
  template: `
    <section class="container dbadmin">
      <a class="text-link" routerLink="/admin">← Administration</a>
      <span class="eyebrow">Staff only</span>
      <h1>Accounts &amp; database</h1>
      @if (access() === 'anonymous') {
        <div class="card"><h2>Sign in required</h2><p>Sign in with a laboratory administrator account.</p><a class="btn btn-primary" routerLink="/portal">Go to sign in ↗</a></div>
      } @else if (access() === 'forbidden') {
        <div class="card"><h2>Administrator access required</h2><p>Your current account does not have access to the database.</p></div>
      } @else if (access() === 'pending') {
        <p role="status">{{ error() || 'Loading tables…' }}</p>
      } @else {
        <p class="muted">Changes here are saved straight to the live database. Password salts and hashes are hidden; use "Reset password" to set a new one.</p>
        <div class="layout">
          <nav class="tables" aria-label="Tables">
            <button type="button" class="accounts-tab" [attr.aria-pressed]="!selected()" (click)="openAccounts()">Accounts<small>sign-in &amp; admin</small></button>
            <span class="nav-label">Tables</span>
            @for (entry of tables(); track entry.name) {
              <button type="button" [attr.aria-pressed]="info()?.name === entry.name" (click)="open(entry.name)">{{ entry.name }}<small>{{ entry.rows }} rows</small></button>
            }
          </nav>
          <div class="main">
            @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
            @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
            @if (!selected()) {
              <div class="toolbar">
                <h2>Accounts</h2>
                <form class="search" (ngSubmit)="searchAccounts()">
                  <label><span class="sr-only">Search accounts</span><input name="accountQuery" type="search" [(ngModel)]="accountQuery" maxlength="120" placeholder="Search by email, name, company or ID"></label>
                  <button type="submit" class="btn btn-outline">Search</button>
                </form>
                <button type="button" class="btn btn-primary" (click)="newAccount()">New account</button>
              </div>
              @if (accountForm(); as form) {
                <form class="card editor" (ngSubmit)="saveAccount()">
                  <h3>{{ form.id === null ? 'New account' : 'Edit account #' + form.id }}</h3>
                  <div class="fields">
                    <label><span>Email <small>used to sign in</small></span><input name="accEmail" type="email" autocomplete="off" required [(ngModel)]="form.email"></label>
                    <label><span>Name</span><input name="accName" required [(ngModel)]="form.name"></label>
                    <label><span>Company <small>optional</small></span><input name="accCompany" [(ngModel)]="form.company"></label>
                    @if (form.id === null) {
                      <label><span>Password <small>at least 8 characters</small></span><input name="accPassword" type="password" autocomplete="new-password" [(ngModel)]="form.password"></label>
                      <label><span>Repeat password</span><input name="accRepeat" type="password" autocomplete="new-password" [(ngModel)]="form.repeat"></label>
                      <label class="check"><input name="accAdmin" type="checkbox" [(ngModel)]="form.admin"> Administrator</label>
                    }
                  </div>
                  <div class="row-actions">
                    <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ form.id === null ? 'Create account' : 'Save changes' }}</button>
                    <button type="button" class="btn btn-outline" (click)="accountForm.set(null)">Cancel</button>
                  </div>
                </form>
              }
              @if (passwordFor(); as target) {
                <form class="card editor" (ngSubmit)="resetPassword()">
                  <h3>Reset password for {{ target['email'] }} (#{{ target['id'] }})</h3>
                  <div class="fields">
                    <label><span>New password <small>at least 8 characters</small></span><input name="newPassword" type="password" autocomplete="new-password" [(ngModel)]="newPassword"></label>
                    <label><span>Repeat new password</span><input name="repeatPassword" type="password" autocomplete="new-password" [(ngModel)]="repeatPassword"></label>
                  </div>
                  <p class="muted">The account is signed out everywhere and must use the new password.</p>
                  <div class="row-actions">
                    <button type="submit" class="btn btn-primary" [disabled]="saving()">Set new password</button>
                    <button type="button" class="btn btn-outline" (click)="passwordFor.set(null)">Cancel</button>
                  </div>
                </form>
              }
              @if (loading()) { <p role="status">Loading accounts…</p> }
              @else if (error()) { <p class="error" role="alert">{{ error() }}</p> }
              @else {
                <p class="meta">{{ total() }} {{ total() === 1 ? 'account' : 'accounts' }}@if (appliedAccountQuery) { matching "{{ appliedAccountQuery }}" }</p>
                <div class="table-scroll"><table>
                  <thead><tr><th scope="col">ID</th><th scope="col">Email</th><th scope="col">Name</th><th scope="col">Company</th><th scope="col">Role</th><th scope="col">Actions</th></tr></thead>
                  <tbody>
                    @for (account of accounts(); track account.id) {
                      <tr>
                        <td>{{ account.id }}</td>
                        <td>{{ account.portalAccount ? account.email : 'No sign-in (quote contact)' }}</td>
                        <td>{{ account.name }}</td>
                        <td>{{ account.company || '—' }}</td>
                        <td>@if (account.isAdmin) { <strong>Administrator</strong> } @else { {{ account.portalAccount ? 'Client' : 'Quote contact' }} }</td>
                        <td class="actions">
                          @if (confirmDelete() === 'account-' + account.id) {
                            <span>Delete this account for good?</span>
                            <button type="button" class="btn btn-danger" [disabled]="saving()" (click)="deleteAccount(account)">Yes, delete</button>
                            <button type="button" class="btn btn-outline" (click)="confirmDelete.set(null)">Keep</button>
                          } @else {
                            <button type="button" class="text-link" (click)="editAccount(account)">Edit</button>
                            @if (account.portalAccount) { <button type="button" class="text-link" (click)="startPassword(account)">Reset password</button>
                              <button type="button" class="text-link" [disabled]="saving()" (click)="setAdmin(account, !account.isAdmin)">{{ account.isAdmin ? 'Remove admin' : 'Make admin' }}</button> }
                            <button type="button" class="text-link" (click)="confirmDelete.set('account-' + account.id)">Delete</button>
                          }
                        </td>
                      </tr>
                    } @empty { <tr><td colspan="6">No accounts.</td></tr> }
                  </tbody>
                </table></div>
                @if (pages() > 1) {
                  <div class="pagination"><button type="button" class="btn btn-outline" [disabled]="page() <= 1" (click)="loadAccounts(page() - 1)">Previous</button><span>Page {{ page() }} of {{ pages() }}</span><button type="button" class="btn btn-outline" [disabled]="page() >= pages()" (click)="loadAccounts(page() + 1)">Next</button></div>
                }
              }
            } @else {
              <div class="toolbar">
                <h2>{{ selected() }}</h2>
                <form class="search" (ngSubmit)="search()">
                  <label><span class="sr-only">Search {{ selected() }}</span><input name="query" type="search" [(ngModel)]="query" maxlength="120" placeholder="Search all columns"></label>
                  <button type="submit" class="btn btn-outline">Search</button>
                </form>
                @if (info()?.canInsert) { <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="startInsert()">Add row</button> }
              </div>

              @if (editor(); as edit) {
                <form class="card editor" (ngSubmit)="saveEditor()">
                  <h3>{{ edit.mode === 'insert' ? 'Add a row to ' + selected() : 'Edit row ' + keyLabel(edit.key) }}</h3>
                  <div class="fields">
                    @for (column of formColumns(); track column.name) {
                      <label [class.wide]="isLong(column, edit.values[column.name])">
                        <span>{{ column.name }} <small>{{ hint(column, edit.mode) }}</small></span>
                        @if (edit.mode === 'update' && !column.editable) {
                          <input [id]="'field-' + column.name" [value]="edit.values[column.name]" readonly>
                        } @else if (isLong(column, edit.values[column.name])) {
                          <textarea [id]="'field-' + column.name" [name]="column.name" rows="5" [(ngModel)]="edit.values[column.name]"></textarea>
                        } @else {
                          <input [id]="'field-' + column.name" [name]="column.name" [attr.inputmode]="column.type === 'integer' ? 'numeric' : null" [(ngModel)]="edit.values[column.name]">
                        }
                      </label>
                    }
                    @if (edit.mode === 'insert' && info()?.needsPassword) {
                      <label><span>password <small>at least 8 characters, stored as a scrypt hash</small></span><input name="password" type="password" autocomplete="new-password" [(ngModel)]="edit.password"></label>
                    }
                  </div>
                  <div class="row-actions">
                    <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ edit.mode === 'insert' ? 'Add row' : 'Save changes' }}</button>
                    <button type="button" class="btn btn-outline" (click)="editor.set(null)">Cancel</button>
                  </div>
                </form>
              }

              @if (passwordFor(); as target) {
                <form class="card editor" (ngSubmit)="resetPassword()">
                  <h3>Reset password for {{ target['email'] }} (#{{ target['id'] }})</h3>
                  <div class="fields">
                    <label><span>New password <small>at least 8 characters</small></span><input name="newPassword" type="password" autocomplete="new-password" [(ngModel)]="newPassword"></label>
                    <label><span>Repeat new password</span><input name="repeatPassword" type="password" autocomplete="new-password" [(ngModel)]="repeatPassword"></label>
                  </div>
                  <p class="muted">The customer is signed out everywhere and must use the new password.</p>
                  <div class="row-actions">
                    <button type="submit" class="btn btn-primary" [disabled]="saving()">Set new password</button>
                    <button type="button" class="btn btn-outline" (click)="passwordFor.set(null)">Cancel</button>
                  </div>
                </form>
              }

              @if (loading()) { <p role="status">Loading rows…</p> }
              @else if (error()) { <p class="error" role="alert">{{ error() }}</p> }
              @else if (info(); as table) {
                <p class="meta">{{ total() }} {{ total() === 1 ? 'row' : 'rows' }}@if (appliedQuery) { matching "{{ appliedQuery }}" } · double-click a cell to edit it</p>
                <div class="table-scroll"><table>
                  <thead><tr>
                    <th scope="col">Actions</th>
                    @for (column of table.columns; track column.name) {
                      <th scope="col" [attr.aria-sort]="sort() === column.name ? (dir() === 'asc' ? 'ascending' : 'descending') : null">
                        @if (!column.secret && column.type !== 'blob') {
                          <button type="button" class="sort" (click)="sortBy(column.name)">{{ column.name }}@if (sort() === column.name) { {{ dir() === 'asc' ? '▲' : '▼' }} }</button>
                        } @else { {{ column.name }} }
                        @if (column.primaryKey) { <small>key</small> }
                      </th>
                    }
                  </tr></thead>
                  <tbody>
                    @for (row of rows(); track keyLabel(row)) {
                      <tr>
                        <td class="actions">
                          @if (confirmDelete() === keyLabel(row)) {
                            <span>Delete for good?</span>
                            <button type="button" class="btn btn-danger" [disabled]="saving()" (click)="remove(row)">Yes, delete</button>
                            <button type="button" class="btn btn-outline" (click)="confirmDelete.set(null)">Keep</button>
                          } @else {
                            <button type="button" class="text-link" (click)="startEdit(row)">Edit</button>
                            <button type="button" class="text-link" (click)="confirmDelete.set(keyLabel(row))">Delete</button>
                            @if (table.needsPassword) { <button type="button" class="text-link" (click)="startPassword(row)">Reset password</button> }
                          }
                        </td>
                        @for (column of table.columns; track column.name) {
                          <td [class.null]="row[column.name] === null && !column.secret" [class.dim]="column.secret || column.type === 'blob'" [attr.title]="full(row, column)" (dblclick)="startEdit(row, column.name)">{{ display(row, column) }}</td>
                        }
                      </tr>
                    } @empty { <tr><td [attr.colspan]="table.columns.length + 1">No rows.</td></tr> }
                  </tbody>
                </table></div>
                @if (pages() > 1) {
                  <div class="pagination"><button type="button" class="btn btn-outline" [disabled]="page() <= 1" (click)="load(page() - 1)">Previous</button><span>Page {{ page() }} of {{ pages() }}</span><button type="button" class="btn btn-outline" [disabled]="page() >= pages()" (click)="load(page() + 1)">Next</button></div>
                }
              }
            }
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .dbadmin{padding-block:3rem 6rem;display:grid;gap:1rem}.dbadmin>.text-link{width:fit-content}.dbadmin h1{font-size:clamp(2rem,5vw,3.5rem)}
    .layout{display:grid;grid-template-columns:13rem minmax(0,1fr);gap:1.25rem;align-items:start}
    @media (max-width: 800px){.layout{grid-template-columns:1fr}.tables{flex-direction:row;flex-wrap:wrap}}
    .tables{display:flex;flex-direction:column;gap:.3rem}.tables button{display:flex;justify-content:space-between;gap:.6rem;padding:.5rem .7rem;background:var(--surface);border:1px solid var(--line);font:inherit;font-size:.85rem;color:var(--ink);cursor:pointer;text-align:left}
    .nav-label{font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:.7rem 0 .1rem}.accounts-tab{font-weight:600}.fields label.check{display:flex;align-items:center;gap:.5rem;align-self:end}.fields label.check input{width:auto}
    .tables button small{color:var(--muted);font-size:.72rem}.tables button[aria-pressed=true]{background:var(--primary);color:white}.tables button[aria-pressed=true] small{color:inherit}
    .main{display:grid;gap:.9rem;min-width:0}.toolbar{display:flex;align-items:center;gap:.8rem;flex-wrap:wrap}.toolbar h2{margin:0;font-size:1.4rem}
    .search{display:flex;gap:.5rem;flex:1;min-width:14rem}.search label{flex:1}.search input{width:100%;padding:.5rem;border:1px solid var(--line);background:white;color:var(--ink);font:inherit}
    .editor{display:grid;gap:.8rem}.editor h3{margin:0;font-size:1.1rem;overflow-wrap:anywhere}.fields{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr));gap:.7rem}
    .fields label{display:grid;gap:.25rem;font-size:.8rem;font-weight:600}.fields label.wide{grid-column:1/-1}.fields small{font-weight:400;color:var(--muted)}
    .fields input,.fields textarea{width:100%;padding:.5rem;border:1px solid var(--line);background:white;color:var(--ink);font:inherit;font-weight:400}.fields input[readonly]{background:#f1f3f2;color:var(--muted)}
    .row-actions,.pagination{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap}.pagination{justify-content:center}
    .table-scroll{overflow:auto;border:1px solid var(--line);max-height:70vh}table{border-collapse:collapse;text-align:left;width:100%;background:white;font-size:.8rem}
    th,td{padding:.45rem .6rem;border-bottom:1px solid var(--line);vertical-align:top}th{white-space:nowrap;background:#edf3ef;position:sticky;top:0;z-index:1}th small{display:inline;color:var(--muted);margin-left:.3rem;font-weight:400}
    td{max-width:22rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:cell}td.actions{white-space:nowrap;cursor:default;display:flex;gap:.6rem;align-items:center}td.null{color:var(--muted);font-style:italic}td.dim{color:var(--muted)}
    .sort{border:0;background:none;font:inherit;font-weight:600;cursor:pointer;padding:0;color:inherit}
    button.text-link{border:0;background:none;font:inherit;cursor:pointer;padding:0;text-decoration:underline}
    .btn-danger{background:#b3261e;color:#fff;border:1px solid #b3261e}.actions .btn{padding:.25rem .55rem;font-size:.75rem}
    .muted,.meta{color:var(--muted);font-size:.85rem}.notice{color:var(--primary)}.error{color:#8a3326}
  `,
})
export class DatabasePage implements OnInit {
  protected readonly access = signal<'pending' | 'allowed' | 'anonymous' | 'forbidden'>('pending');
  protected readonly tables = signal<{ name: string; rows: number }[]>([]);
  protected readonly selected = signal<string | null>(null);
  protected readonly info = signal<TableInfo | null>(null);
  protected readonly rows = signal<Row[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly pages = signal(1);
  protected readonly sort = signal<string | null>(null);
  protected readonly dir = signal<'asc' | 'desc'>('desc');
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  protected readonly editor = signal<Editor | null>(null);
  protected readonly passwordFor = signal<Row | null>(null);
  protected readonly confirmDelete = signal<string | null>(null);
  protected readonly formColumns = computed(() => (this.info()?.columns ?? []).filter(column => !column.secret && column.type !== 'blob'));
  protected readonly accounts = signal<Account[]>([]);
  protected readonly accountForm = signal<AccountForm | null>(null);
  protected accountQuery = '';
  protected appliedAccountQuery = '';
  protected query = '';
  protected appliedQuery = '';
  protected newPassword = '';
  protected repeatPassword = '';
  private request?: AbortController;

  ngOnInit() { void this.loadTables().then(() => { if (this.access() === 'allowed') void this.loadAccounts(1); }); }

  protected openAccounts() {
    this.selected.set(null);
    this.info.set(null);
    this.editor.set(null);
    this.accountForm.set(null);
    this.passwordFor.set(null);
    this.confirmDelete.set(null);
    this.notice.set('');
    this.actionError.set('');
    void this.loadAccounts(1);
  }

  protected searchAccounts() { this.appliedAccountQuery = this.accountQuery.trim(); void this.loadAccounts(1); }

  protected async loadAccounts(page: number) {
    this.request?.abort();
    const request = this.request = new AbortController();
    this.loading.set(true);
    this.error.set('');
    try {
      const params = new URLSearchParams({ page: String(page), q: this.appliedAccountQuery });
      const response = await fetch('/api/admin/db/accounts?' + params, { signal: request.signal });
      if (response.status === 401 || response.status === 403) { this.access.set(response.status === 401 ? 'anonymous' : 'forbidden'); return; }
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (request.signal.aborted) return;
      this.accounts.set(result.accounts);
      this.total.set(result.total);
      this.page.set(result.page);
      this.pages.set(Math.max(1, Math.ceil(result.total / result.pageSize)));
    } catch {
      if (!request.signal.aborted) this.error.set('Unable to load accounts. Please try again.');
    } finally { if (!request.signal.aborted) this.loading.set(false); }
  }

  protected newAccount() {
    this.passwordFor.set(null);
    this.actionError.set('');
    this.accountForm.set({ id: null, email: '', name: '', company: '', password: '', repeat: '', admin: false });
  }

  protected editAccount(account: Account) {
    this.passwordFor.set(null);
    this.actionError.set('');
    this.accountForm.set({ id: account.id, email: account.email, name: account.name, company: account.company, password: '', repeat: '', admin: account.isAdmin });
  }

  protected async saveAccount() {
    const form = this.accountForm();
    if (!form) return;
    const fields = { email: form.email, name: form.name, company: form.company };
    if (form.id === null) {
      if (form.password.length < 8) { this.actionError.set('Choose a password of at least 8 characters.'); return; }
      if (form.password !== form.repeat) { this.actionError.set('The two passwords do not match.'); return; }
      if (await this.postAccount('create', { ...fields, password: form.password, admin: form.admin }, 'Account created for ' + form.email.trim().toLowerCase() + '.')) this.accountForm.set(null);
    } else {
      const before = this.accounts().find(account => account.id === form.id);
      const changed = Object.fromEntries(Object.entries(fields).filter(([name, value]) => !before || value !== before[name as keyof typeof fields]));
      if (!Object.keys(changed).length) { this.accountForm.set(null); return; }
      if (await this.postAccount(form.id + '/update', changed, 'Account saved.')) this.accountForm.set(null);
    }
  }

  protected async setAdmin(account: Account, admin: boolean) {
    await this.postAccount(account.id + '/admin', { admin }, admin ? account.email + ' is now an administrator.' : account.email + ' is no longer an administrator.');
  }

  protected async deleteAccount(account: Account) {
    if (await this.postAccount(account.id + '/delete', {}, 'Account deleted.')) this.confirmDelete.set(null);
  }

  private postAccount(path: string, body: object, success: string) {
    return this.post('/api/admin/db/accounts/' + path, body, success, async () => {
      await this.loadAccounts(path === 'create' ? 1 : this.page());
      await this.loadTables();
    });
  }

  private async loadTables() {
    try {
      const response = await fetch('/api/admin/db/tables');
      if (response.status === 401 || response.status === 403) { this.access.set(response.status === 401 ? 'anonymous' : 'forbidden'); return; }
      if (!response.ok) throw new Error();
      this.tables.set((await response.json()).tables);
      this.access.set('allowed');
    } catch { this.error.set('Unable to load the tables. Restart the Node server if it still runs older code, then reload this page.'); }
  }

  protected open(name: string) {
    this.selected.set(name);
    this.info.set(null);
    this.accountForm.set(null);
    this.editor.set(null);
    this.passwordFor.set(null);
    this.confirmDelete.set(null);
    this.notice.set('');
    this.actionError.set('');
    this.sort.set(null);
    this.dir.set('desc');
    this.query = this.appliedQuery = '';
    void this.load(1);
  }

  protected search() { this.appliedQuery = this.query.trim(); void this.load(1); }

  protected sortBy(column: string) {
    if (this.sort() === column) this.dir.set(this.dir() === 'asc' ? 'desc' : 'asc');
    else { this.sort.set(column); this.dir.set('asc'); }
    void this.load(1);
  }

  protected async load(page: number) {
    const table = this.selected();
    if (!table) return;
    this.request?.abort();
    const request = this.request = new AbortController();
    const params = new URLSearchParams({ page: String(page), q: this.appliedQuery, dir: this.dir() });
    const sort = this.sort();
    if (sort) params.set('sort', sort);
    this.loading.set(true);
    this.error.set('');
    try {
      const response = await fetch('/api/admin/db/tables/' + table + '?' + params, { signal: request.signal });
      if (response.status === 401 || response.status === 403) { this.access.set(response.status === 401 ? 'anonymous' : 'forbidden'); return; }
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (request.signal.aborted) return;
      this.info.set(result.table);
      this.rows.set(result.rows);
      this.total.set(result.total);
      this.page.set(result.page);
      this.pages.set(Math.max(1, Math.ceil(result.total / result.pageSize)));
      this.tables.update(list => list.map(entry => entry.name === table && !this.appliedQuery ? { ...entry, rows: result.total } : entry));
    } catch {
      if (!request.signal.aborted) this.error.set('Unable to load this table. Please try again.');
    } finally { if (!request.signal.aborted) this.loading.set(false); }
  }

  private keyOf(row: Row): Row {
    return Object.fromEntries((this.info()?.columns ?? []).filter(column => column.primaryKey).map(column => [column.name, row[column.name]]));
  }

  protected keyLabel(row: Row | null): string {
    if (!row) return '';
    return (this.info()?.columns ?? []).filter(column => column.primaryKey).map(column => String(row[column.name])).join(' / ');
  }

  protected display(row: Row, column: Column): string {
    if (column.secret) return '•••••• hidden';
    const value = row[column.name];
    if (value === null || value === undefined) return 'NULL';
    if (column.type === 'blob') return 'file · ' + (Number(value) / 1024).toFixed(1) + ' KB';
    const text = String(value).replace(/\s+/g, ' ');
    return text.length > 80 ? text.slice(0, 80) + '…' : text;
  }

  protected full(row: Row, column: Column): string | null {
    const value = row[column.name];
    return column.secret || column.type === 'blob' || value === null ? null : String(value);
  }

  protected hint(column: Column, mode: Editor['mode']): string {
    if (mode === 'update' && column.primaryKey) return 'key · not editable';
    if (mode === 'insert' && column.auto) return 'leave blank for automatic';
    if (mode === 'insert' && column.hasDefault) return 'leave blank for the default';
    if (column.nullable) return 'blank = NULL';
    return column.type === 'integer' ? 'whole number' : '';
  }

  protected isLong(column: Column, value: string | undefined): boolean {
    return column.type === 'text' && (LONG_TEXT.has(column.name) || (value?.length ?? 0) > 80 || (value ?? '').includes('\n'));
  }

  protected startInsert() {
    const values = Object.fromEntries(this.formColumns().map(column => [column.name, '']));
    this.passwordFor.set(null);
    this.actionError.set('');
    this.editor.set({ mode: 'insert', key: null, values, original: { ...values }, password: '' });
  }

  protected startEdit(row: Row, focus?: string) {
    const values = Object.fromEntries(this.formColumns().map(column => [column.name, row[column.name] === null || row[column.name] === undefined ? '' : String(row[column.name])]));
    this.passwordFor.set(null);
    this.actionError.set('');
    this.editor.set({ mode: 'update', key: this.keyOf(row), values, original: { ...values }, password: '' });
    setTimeout(() => {
      const field = document.getElementById('field-' + (focus ?? ''));
      const form = document.querySelector('.editor');
      if (field instanceof HTMLElement && !field.hasAttribute('readonly')) field.focus();
      else form?.scrollIntoView({ block: 'nearest' });
    });
  }

  protected startPassword(row: Row | Account) {
    this.editor.set(null);
    this.actionError.set('');
    this.newPassword = this.repeatPassword = '';
    this.accountForm.set(null);
    this.passwordFor.set(row as Row);
  }

  protected async saveEditor() {
    const edit = this.editor();
    if (!edit) return;
    if (edit.mode === 'insert') {
      if (await this.post(this.tableUrl('insert'), { values: edit.values, password: edit.password }, 'Row added.', () => this.load(1))) this.editor.set(null);
      return;
    }
    const changed = Object.fromEntries(Object.entries(edit.values).filter(([name, value]) => value !== edit.original[name]));
    if (!Object.keys(changed).length) { this.editor.set(null); return; }
    if (await this.post(this.tableUrl('update'), { key: edit.key, values: changed }, 'Row saved.')) this.editor.set(null);
  }

  protected async resetPassword() {
    const target = this.passwordFor();
    if (!target) return;
    if (this.newPassword.length < 8) { this.actionError.set('Choose a password of at least 8 characters.'); return; }
    if (this.newPassword !== this.repeatPassword) { this.actionError.set('The two passwords do not match.'); return; }
    const done = 'Password set for ' + (target['email'] || 'account #' + target['id']) + '.';
    const saved = this.selected()
      ? await this.post(this.tableUrl('password'), { key: this.keyOf(target), password: this.newPassword }, done)
      : await this.postAccount(target['id'] + '/password', { password: this.newPassword }, done);
    if (saved) {
      this.passwordFor.set(null);
      this.newPassword = this.repeatPassword = '';
    }
  }

  protected async remove(row: Row) {
    if (await this.post(this.tableUrl('delete'), { key: this.keyOf(row) }, 'Row deleted.')) this.confirmDelete.set(null);
  }

  private tableUrl(action: string) { return '/api/admin/db/tables/' + this.selected() + '/' + action; }

  private async post(url: string, body: object, success: string, reload = () => this.load(this.page())): Promise<boolean> {
    if (this.saving()) return false;
    this.saving.set(true);
    this.actionError.set('');
    this.notice.set('');
    try {
      const response = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401 || response.status === 403) { this.access.set(response.status === 401 ? 'anonymous' : 'forbidden'); return false; }
      if (!response.ok) throw new Error(result.error || 'Unable to save this change.');
      this.notice.set(success);
      await reload();
      return true;
    } catch (error) {
      this.actionError.set(error instanceof Error ? error.message : 'Unable to save this change.');
      return false;
    } finally { this.saving.set(false); }
  }
}
