import { Component, computed, effect, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface ReportFolder { id: number; parent_id: number | null; name: string; created_at: string }
export interface ReportFile { id: number; folder_id: number | null; title: string; status: string; issued_at: string | null; filename: string | null; mime: string | null; size: number | null }
type Editing = { kind: 'folder' | 'file'; id: number; action: 'rename' | 'move' | 'delete' } | null;

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.gif,.webp,.tif,.tiff,.bmp,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip';
const MAX_FILE_MB = 25;
const MAX_FILES = 10;

/**
 * A file drive of one client's reports, in folders named after a service or project.
 * mode="admin": the lab creates folders, uploads, renames, moves and deletes for customerId.
 * mode="client": the signed-in client browses the same folders and downloads, read-only.
 */
@Component({
  selector: 'app-report-browser',
  imports: [FormsModule, NgTemplateOutlet],
  template: `
    <div class="drive" [class.dragging]="dragging()" (dragover)="dragOver($event)" (dragleave)="dragging.set(false)" (drop)="drop($event)">
      <div class="toolbar">
        <nav class="crumbs" aria-label="Folder path">
          <button type="button" (click)="open(null)" [attr.aria-current]="current() === null ? 'page' : null">{{ admin() ? 'All files' : 'My reports' }}</button>
          @for (folder of path(); track folder.id) { <span aria-hidden="true">›</span><button type="button" (click)="open(folder.id)" [attr.aria-current]="current() === folder.id ? 'page' : null">{{ folder.name }}</button> }
        </nav>
        <label class="find"><span class="sr-only">Search files</span><input type="search" placeholder="Search all files…" [ngModel]="query()" (ngModelChange)="query.set($event)"></label>
      </div>
      @if (admin()) {
        <div class="actions">
          <button type="button" class="btn btn-outline" (click)="creating.set(!creating())" [disabled]="busy()">＋ New folder</button>
          <label class="btn btn-primary upload" [class.disabled]="busy()">⤒ Upload files<input #picker type="file" multiple [accept]="accept" [disabled]="busy()" (change)="upload(picker.files); picker.value=''"></label>
          <small>Up to {{ maxFiles }} files at a time, {{ maxFileMb }} MB each: PDF, images, Word, Excel, PowerPoint, CSV, TXT or ZIP. You can also drag files here.</small>
        </div>
        @if (creating()) {
          <form class="inline" (ngSubmit)="createFolder()">
            <label>Folder name (service or project)<input name="folderName" [(ngModel)]="folderName" maxlength="150" required placeholder="e.g. SEM-EDX Analysis · Project 2026-014"></label>
            <button type="submit" class="btn btn-primary" [disabled]="busy() || !folderName.trim()">Create in {{ currentName() }}</button>
            <button type="button" class="text-link" (click)="creating.set(false)">Cancel</button>
          </form>
        }
      }
      @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (loading()) { <p class="empty" role="status">Loading files…</p> }
      @else {
        <div class="table-scroll"><table>
          <thead><tr><th scope="col">Name</th><th scope="col">Size</th><th scope="col">Date</th>@if (admin()) {<th scope="col"><span class="sr-only">Actions</span></th>}</tr></thead>
          <tbody>
            @if (!searching() && current() !== null) {
              <tr class="up"><td colspan="4"><button type="button" class="name" (click)="open(parentOf(current()))"><span class="icon" aria-hidden="true">↰</span>Up one level</button></td></tr>
            }
            @if (!searching()) {
              @for (folder of folders(); track folder.id) {
                <tr>
                  <td><button type="button" class="name" (click)="open(folder.id)"><span class="icon folder" aria-hidden="true"></span><strong>{{ folder.name }}</strong></button><small>{{ count(folder.id) }}</small></td>
                  <td>—</td><td>{{ folder.created_at.slice(0, 10) }}</td>
                  @if (admin()) { <td class="row-actions"><button type="button" (click)="edit('folder', folder.id, 'rename', folder.name)">Rename</button><button type="button" (click)="edit('folder', folder.id, 'move')">Move</button><button type="button" class="danger" (click)="edit('folder', folder.id, 'delete')">Delete</button></td> }
                </tr>
                @if (isEditing('folder', folder.id)) { <tr class="editor"><td colspan="4"><ng-container [ngTemplateOutlet]="editor" /></td></tr> }
              }
            }
            @for (file of visibleFiles(); track file.id) {
              <tr>
                <td><span class="name"><span class="icon" [attr.data-type]="typeOf(file)" aria-hidden="true">{{ typeOf(file) }}</span>
                  @if (file.filename && file.size) { <a [href]="downloadUrl(file)" [attr.download]="file.filename">{{ file.filename }}</a> } @else { <strong>{{ file.filename || file.title }}</strong> }</span>
                  @if (searching()) { <small>{{ folderPath(file.folder_id) }}</small> } @else if (file.status !== 'Ready') { <small>{{ file.status }}</small> }</td>
                <td>{{ size(file.size) }}</td><td>{{ file.issued_at || '—' }}</td>
                @if (admin()) { <td class="row-actions"><button type="button" (click)="edit('file', file.id, 'rename', file.filename || file.title)">Rename</button><button type="button" (click)="edit('file', file.id, 'move')">Move</button><button type="button" class="danger" (click)="edit('file', file.id, 'delete')">Delete</button></td> }
              </tr>
              @if (isEditing('file', file.id)) { <tr class="editor"><td colspan="4"><ng-container [ngTemplateOutlet]="editor" /></td></tr> }
            }
            @if (!visibleFiles().length && (searching() || !folders().length)) {
              <tr><td colspan="4" class="empty">{{ searching() ? 'No files match your search.' : admin() ? 'This folder is empty. Create a folder or upload files.' : current() === null ? 'Your reports will appear here when your laboratory publishes them.' : 'This folder is empty.' }}</td></tr>
            }
          </tbody>
        </table></div>
      }
      <ng-template #editor>
        @if (editing(); as job) {
          @if (job.action === 'rename') {
            <form class="inline" (ngSubmit)="rename()"><label>New name<input name="rename" [(ngModel)]="newName" maxlength="150" required></label>
              <button type="submit" class="btn btn-primary" [disabled]="busy() || !newName.trim()">Rename</button><button type="button" class="text-link" (click)="editing.set(null)">Cancel</button></form>
          } @else if (job.action === 'move') {
            <form class="inline" (ngSubmit)="move()"><label>Move to<select name="target" [(ngModel)]="target">
                <option value="root">{{ admin() ? 'All files' : 'My reports' }} (top level)</option>
                @for (option of moveTargets(); track option.id) { <option [value]="option.id">{{ option.label }}</option> }
              </select></label>
              <button type="submit" class="btn btn-primary" [disabled]="busy()">Move</button><button type="button" class="text-link" (click)="editing.set(null)">Cancel</button></form>
          } @else {
            <div class="inline confirm"><span>{{ job.kind === 'folder' ? 'Delete this folder, its subfolders and every file in them? The client will no longer see them.' : 'Delete this file? The client will no longer see it.' }}</span>
              <button type="button" class="btn btn-danger" [disabled]="busy()" (click)="remove()">Delete</button><button type="button" class="text-link" (click)="editing.set(null)">Cancel</button></div>
          }
        }
      </ng-template>
    </div>
  `,
  styles: `
    .drive{display:grid;gap:.75rem;position:relative;font-size:.88rem}.drive.dragging{outline:2px dashed var(--primary);outline-offset:6px}
    .toolbar{display:flex;justify-content:space-between;align-items:center;gap:.75rem;flex-wrap:wrap}
    .crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:.35rem;font-size:.9rem}.crumbs button{border:0;background:none;padding:.2rem 0;font:inherit;color:var(--primary);cursor:pointer;text-decoration:underline}.crumbs button[aria-current=page]{color:var(--ink);font-weight:600;text-decoration:none;cursor:default}.crumbs span{color:var(--muted)}
    .find{margin:0;min-width:12rem;max-width:18rem;flex:1}.find input{width:100%;padding:.5rem .6rem;border:1px solid var(--line);background:#fff;font:inherit;font-size:.82rem;color:var(--ink)}
    .actions{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}.actions small{color:var(--muted);font-size:.75rem;flex-basis:100%}.actions .btn{font-size:.82rem}
    .upload{position:relative;overflow:hidden;cursor:pointer;margin:0}.upload input{position:absolute;inset:0;opacity:0;cursor:pointer}.upload.disabled{opacity:.6;pointer-events:none}
    .inline{display:flex;align-items:flex-end;gap:.6rem;flex-wrap:wrap;padding:.6rem;background:#f6f9f6;border:1px solid var(--line)}.inline label{display:grid;gap:.2rem;font-size:.78rem;font-weight:600;margin:0;flex:1;min-width:14rem}.inline input,.inline select{width:100%;padding:.5rem;border:1px solid var(--line);background:#fff;font:inherit;color:var(--ink)}.inline .btn{font-size:.82rem}.confirm span{flex:1;min-width:14rem}
    .table-scroll{overflow:auto;border:1px solid var(--line)}table{border-collapse:collapse;width:100%;background:#fff;text-align:left}th{font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;background:#f4f7f7;color:var(--muted);font-weight:500;white-space:nowrap}td,th{padding:.6rem .75rem;border-bottom:1px solid var(--line);vertical-align:middle}td{overflow-wrap:anywhere}td:nth-child(2),td:nth-child(3){white-space:nowrap}td small{display:block;color:var(--muted);font-size:.72rem;margin:.15rem 0 0 2.1rem}
    .name{display:inline-flex;align-items:center;gap:.6rem;border:0;background:none;padding:0;font:inherit;color:var(--ink);cursor:pointer;text-align:left}.name a{color:var(--primary);font-weight:600}.name strong{font-weight:600}
    .icon{flex:none;display:inline-grid;place-items:center;width:1.5rem;height:1.8rem;border-radius:2px;background:#e8eef0;color:#40616a;font:700 .5rem var(--font-mono, monospace);text-transform:uppercase}.icon[data-type=pdf]{background:#fbe5e1;color:#b3261e}.icon[data-type=xls],.icon[data-type=csv]{background:#e2f1e6;color:#1f6b3a}.icon[data-type=doc]{background:#e3ebf8;color:#2b579a}.icon[data-type=img]{background:#f3ecdc;color:#7a5a12}
    .icon.folder{width:1.6rem;height:1.25rem;background:#e9b949;border-radius:2px 4px 4px 4px;position:relative}.icon.folder::before{content:'';position:absolute;left:0;top:-.25rem;width:.7rem;height:.3rem;background:#e9b949;border-radius:2px 2px 0 0}
    .up .name{color:var(--primary);font-size:.82rem}
    .row-actions{white-space:nowrap;text-align:right}.row-actions button{border:0;background:none;color:var(--primary);font:600 .75rem var(--font-sans, inherit);cursor:pointer;padding:.2rem .35rem}.row-actions .danger{color:#b3261e}
    .editor td{background:#fafcfb}.empty{color:var(--muted);padding:1.2rem .75rem}.notice{color:var(--primary);margin:0}.error{color:#8a3326;background:#fff0ed;padding:.6rem;margin:0}
    .text-link{border:0;background:none;font:inherit;cursor:pointer;padding:0;text-decoration:underline;color:var(--primary)}.btn-danger{background:#b3261e;color:#fff;border:1px solid #b3261e}
    @media(max-width:650px){.row-actions{white-space:normal}.find{max-width:none}}
  `,
})
export class ReportBrowser {
  readonly mode = input<'admin' | 'client'>('client');
  readonly customerId = input<number | null>(null);
  protected readonly admin = computed(() => this.mode() === 'admin');
  protected readonly accept = ACCEPT;
  protected readonly maxFileMb = MAX_FILE_MB;
  protected readonly maxFiles = MAX_FILES;

  protected readonly allFolders = signal<ReportFolder[]>([]);
  protected readonly allFiles = signal<ReportFile[]>([]);
  protected readonly current = signal<number | null>(null);
  protected readonly query = signal('');
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly creating = signal(false);
  protected readonly dragging = signal(false);
  protected readonly editing = signal<Editing>(null);
  protected folderName = '';
  protected newName = '';
  protected target = 'root';

  protected readonly searching = computed(() => this.query().trim().length > 0);
  protected readonly folders = computed(() => this.allFolders().filter(f => f.parent_id === this.current()));
  protected readonly visibleFiles = computed(() => {
    const query = this.query().trim().toLowerCase();
    if (query) return this.allFiles().filter(f => `${f.filename ?? ''} ${f.title} ${this.folderPath(f.folder_id)}`.toLowerCase().includes(query));
    return this.allFiles().filter(f => f.folder_id === this.current());
  });
  protected readonly path = computed(() => {
    const byId = new Map(this.allFolders().map(f => [f.id, f]));
    const chain: ReportFolder[] = [];
    for (let id = this.current(); id !== null && byId.has(id) && chain.length < 50; id = byId.get(id)!.parent_id) chain.unshift(byId.get(id)!);
    return chain;
  });
  protected readonly currentName = computed(() => this.path().at(-1)?.name ?? (this.admin() ? 'All files' : 'My reports'));

  constructor() {
    // Reload whenever the customer changes (admin) or once for the signed-in client.
    effect(() => {
      const id = this.customerId();
      if (this.admin() && !id) return;
      this.current.set(null);
      this.query.set('');
      this.editing.set(null);
      void this.load();
    });
  }

  private base() { return this.admin() ? `/api/admin/customers/${this.customerId()}` : '/api/reports'; }

  protected async load() {
    this.loading.set(true);
    try {
      const response = await fetch(this.base() + '/files');
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Unable to load the files.');
      const tree = await response.json();
      this.allFolders.set(tree.folders ?? []);
      this.allFiles.set(tree.files ?? []);
      // The folder that was open may have been deleted.
      if (this.current() !== null && !this.allFolders().some(f => f.id === this.current())) this.current.set(null);
      this.error.set('');
    } catch (error) { this.error.set(error instanceof Error ? error.message : 'Unable to load the files.'); }
    finally { this.loading.set(false); }
  }

  protected open(id: number | null) { this.current.set(id); this.query.set(''); this.editing.set(null); this.creating.set(false); }
  protected parentOf(id: number | null) { return this.allFolders().find(f => f.id === id)?.parent_id ?? null; }
  protected count(folderId: number) {
    const folders = this.allFolders().filter(f => f.parent_id === folderId).length, files = this.allFiles().filter(f => f.folder_id === folderId).length;
    const parts = [];
    if (folders) parts.push(`${folders} folder${folders === 1 ? '' : 's'}`);
    parts.push(`${files} file${files === 1 ? '' : 's'}`);
    return parts.join(', ');
  }
  protected folderPath(id: number | null): string {
    const byId = new Map(this.allFolders().map(f => [f.id, f]));
    const names: string[] = [];
    for (let at = id; at !== null && byId.has(at) && names.length < 50; at = byId.get(at)!.parent_id) names.unshift(byId.get(at)!.name);
    return [this.admin() ? 'All files' : 'My reports', ...names].join(' › ');
  }
  protected typeOf(file: ReportFile) {
    const ext = /\.([a-z0-9]+)$/i.exec(file.filename ?? '')?.[1].toLowerCase() ?? '';
    if (ext === 'pdf') return 'pdf';
    if (['xls', 'xlsx'].includes(ext)) return 'xls';
    if (ext === 'csv') return 'csv';
    if (['doc', 'docx'].includes(ext)) return 'doc';
    if (['ppt', 'pptx'].includes(ext)) return 'ppt';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'tif', 'tiff', 'bmp'].includes(ext)) return 'img';
    return ext.slice(0, 4) || 'file';
  }
  protected size(bytes: number | null) {
    if (!bytes) return '—';
    return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }
  protected downloadUrl(file: ReportFile) { return (this.admin() ? '/api/admin/reports/' : '/api/reports/') + file.id + '/download'; }

  protected isEditing(kind: 'folder' | 'file', id: number) { const job = this.editing(); return !!job && job.kind === kind && job.id === id; }
  protected edit(kind: 'folder' | 'file', id: number, action: 'rename' | 'move' | 'delete', name = '') {
    this.newName = name;
    const parent = kind === 'folder' ? this.parentOf(id) : this.allFiles().find(f => f.id === id)?.folder_id ?? null;
    this.target = parent === null ? 'root' : String(parent);
    this.editing.set(this.isEditing(kind, id) && this.editing()!.action === action ? null : { kind, id, action });
  }
  /** Every folder with its path; a folder cannot go into itself or its subfolders. */
  protected moveTargets() {
    const job = this.editing();
    const excluded = new Set<number>();
    if (job?.kind === 'folder') {
      const queue = [job.id];
      while (queue.length) { const id = queue.shift()!; excluded.add(id); queue.push(...this.allFolders().filter(f => f.parent_id === id).map(f => f.id)); }
    }
    return this.allFolders().filter(f => !excluded.has(f.id)).map(f => ({ id: f.id, label: this.folderPath(f.id) })).sort((a, b) => a.label.localeCompare(b.label));
  }

  private async send(path: string, body: FormData | object, success: string) {
    if (this.busy()) return false;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const upload = body instanceof FormData;
      const response = await fetch('/api/admin/' + path, { method: 'POST', headers: upload ? undefined : { 'Content-Type': 'application/json' }, body: upload ? body : JSON.stringify(body) });
      const result = await response.json().catch(() => ({}));
      if (response.status === 405) throw new Error('The server does not support this action yet. Restart the Node server so it runs the latest code, then try again.');
      if (!response.ok) throw new Error(result.error || 'Unable to save this change.');
      this.notice.set(success);
      await this.load();
      return true;
    } catch (error) { this.error.set(error instanceof Error ? error.message : 'Unable to save this change.'); return false; }
    finally { this.busy.set(false); }
  }

  protected async createFolder() {
    const name = this.folderName.trim();
    if (!name) return;
    if (await this.send(`customers/${this.customerId()}/folders`, { name, parent_id: this.current() }, `Folder "${name}" created.`)) { this.folderName = ''; this.creating.set(false); }
  }

  protected async upload(list: FileList | null | undefined) {
    const files = [...(list ?? [])];
    if (!files.length || !this.admin()) return;
    if (files.length > MAX_FILES) { this.notice.set(''); this.error.set(`Choose up to ${MAX_FILES} files at a time.`); return; }
    const large = files.find(file => file.size > MAX_FILE_MB * 1024 * 1024);
    if (large) { this.notice.set(''); this.error.set(`${large.name} is larger than ${MAX_FILE_MB} MB.`); return; }
    const body = new FormData();
    if (this.current() !== null) body.set('folder_id', String(this.current()));
    for (const file of files) body.append('files', file);
    await this.send(`customers/${this.customerId()}/files`, body, `${files.length} file${files.length === 1 ? '' : 's'} uploaded to ${this.currentName()}. The client can download ${files.length === 1 ? 'it' : 'them'} in the Client Portal.`);
  }

  protected dragOver(event: DragEvent) {
    if (!this.admin() || !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.dragging.set(true);
  }
  protected drop(event: DragEvent) {
    if (!this.admin()) return;
    event.preventDefault();
    this.dragging.set(false);
    void this.upload(event.dataTransfer?.files);
  }

  protected async rename() {
    const job = this.editing();
    if (!job || !this.newName.trim()) return;
    if (await this.send(`${job.kind === 'folder' ? 'folders' : 'reports'}/${job.id}/rename`, { name: this.newName.trim() }, 'Renamed.')) this.editing.set(null);
  }
  protected async move() {
    const job = this.editing();
    if (!job) return;
    const destination = this.target === 'root' ? null : Number(this.target);
    const body = job.kind === 'folder' ? { parent_id: destination } : { folder_id: destination };
    if (await this.send(`${job.kind === 'folder' ? 'folders' : 'reports'}/${job.id}/move`, body, `Moved to ${destination === null ? 'the top level' : this.folderPath(destination)}.`)) this.editing.set(null);
  }
  protected async remove() {
    const job = this.editing();
    if (!job) return;
    if (await this.send(`${job.kind === 'folder' ? 'folders' : 'reports'}/${job.id}/delete`, {}, job.kind === 'folder' ? 'Folder deleted.' : 'File deleted.')) this.editing.set(null);
  }
}
