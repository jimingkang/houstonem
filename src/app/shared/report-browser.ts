import { Component, computed, effect, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface ReportFolder { id: number; parent_id: number | null; name: string; created_at: string }
export interface ReportFile { id: number; folder_id: number | null; title: string; status: string; issued_at: string | null; filename: string | null; mime: string | null; size: number | null }
type Editing = { kind: 'folder' | 'file'; id: number; action: 'rename' | 'move' | 'delete' } | null;

const MB = 1024 * 1024;
/** Files and bytes sent in one request; larger uploads go in several batches. */
const BATCH_FILES = 5;
const BATCH_BYTES = 30 * 1024 * 1024;
/** Programs are not accepted; every other file type is (the server checks the same list). */
const BLOCKED = new Set(['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'ps1', 'vbs', 'js', 'mjs', 'jar', 'sh', 'app', 'dmg', 'pkg', 'php', 'lnk']);
type Upload = { file: File; path: string };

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
        <div class="tools">@if (allFiles().length) {<a class="zip" [href]="zipUrl(current())" [attr.download]="currentName() + '.zip'">⤓ {{ current() === null ? 'Download all' : 'Download this folder' }} (.zip)</a>}
        <label class="find"><span class="sr-only">Search files</span><input type="search" placeholder="Search all files…" [ngModel]="query()" (ngModelChange)="query.set($event)"></label></div>
      </div>
      @if (admin()) {
        <div class="actions">
          <button type="button" class="btn btn-outline" (click)="creating.set(!creating())" [disabled]="busy()">＋ New folder</button>
          <div class="upload-menu">
            <button type="button" class="btn btn-primary" [attr.aria-expanded]="uploadMenu()" (click)="uploadMenu.set(!uploadMenu())" [disabled]="busy()">⤒ Upload ▾</button>
            @if (uploadMenu()) {
              <div class="menu" role="menu">
                <label role="menuitem">Files…<input #picker type="file" multiple [disabled]="busy()" (change)="uploadMenu.set(false); uploadFiles(picker.files); picker.value=''"></label>
                <label role="menuitem">A folder, with its subfolders…<input #folderPicker type="file" webkitdirectory multiple [disabled]="busy()" (change)="uploadMenu.set(false); uploadFiles(folderPicker.files, true); folderPicker.value=''"></label>
              </div>
            }
          </div>
          <small>Any report or data file up to {{ maxFileMb() }} MB (PDF, images, Office, CSV, ZIP, instrument data…), at most {{ maxUploadMb() }} MB per upload. Folders keep their subfolders.</small>
          <p class="dropzone" aria-hidden="true">{{ dragging() ? 'Drop to upload to ' + currentName() : 'Or drag files or folders here to upload them to ' + currentName() }}</p>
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
      @if (error()) { <div class="error" role="alert">{{ error() }}
        @if (failures().length) { <ul class="failures">@for (failure of failures(); track $index) { <li><strong>{{ failure.name }}</strong> · {{ failure.error }}</li> }</ul> }</div> }
      @if (loading()) { <p class="empty" role="status">Loading files…</p> }
      @else {
        <div class="table-scroll"><table>
          <thead><tr><th scope="col">Name</th><th scope="col">Size</th><th scope="col">Date</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            @if (!searching() && current() !== null) {
              <tr class="up"><td colspan="4"><button type="button" class="name" (click)="open(parentOf(current()))"><span class="icon" aria-hidden="true">↰</span>Up one level</button></td></tr>
            }
            @if (!searching()) {
              @for (folder of folders(); track folder.id) {
                <tr>
                  <td><button type="button" class="name" (click)="open(folder.id)"><span class="icon folder" aria-hidden="true"></span><strong>{{ folder.name }}</strong></button><small>{{ count(folder.id) }}</small></td>
                  <td>—</td><td>{{ folder.created_at.slice(0, 10) }}</td>
                  <td class="row-actions"><a [href]="zipUrl(folder.id)" [attr.download]="folder.name + '.zip'">Download .zip</a>@if (admin()) {<button type="button" (click)="edit('folder', folder.id, 'rename', folder.name)">Rename</button><button type="button" (click)="edit('folder', folder.id, 'move')">Move</button><button type="button" class="danger" (click)="edit('folder', folder.id, 'delete')">Delete</button>}</td>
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
                <td class="row-actions">@if (file.filename && file.size) {<a [href]="downloadUrl(file)" [attr.download]="file.filename">Download</a>}@if (admin()) {<button type="button" (click)="edit('file', file.id, 'rename', file.filename || file.title)">Rename</button><button type="button" (click)="edit('file', file.id, 'move')">Move</button><button type="button" class="danger" (click)="edit('file', file.id, 'delete')">Delete</button>}</td>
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
    .actions{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}.actions small{color:var(--muted);font-size:.75rem;flex-basis:100%}.actions .btn{font-size:.82rem}.dropzone{flex-basis:100%;margin:0;padding:.9rem;border:2px dashed var(--line);text-align:center;color:var(--muted);font-size:.82rem;background:#fafcfb}.dragging .dropzone{border-color:var(--primary);color:var(--primary);background:#eef7f7}
    .upload-menu{position:relative}.menu{position:absolute;z-index:5;top:calc(100% + .25rem);left:0;min-width:16rem;background:#fff;border:1px solid var(--line);box-shadow:0 10px 30px #06343a1f;display:grid}.menu label{position:relative;overflow:hidden;display:block;margin:0;padding:.65rem .8rem;font-size:.82rem;font-weight:600;cursor:pointer;color:var(--ink)}.menu label:hover{background:#eef7f7}.menu input{position:absolute;inset:0;opacity:0;cursor:pointer}
    .inline{display:flex;align-items:flex-end;gap:.6rem;flex-wrap:wrap;padding:.6rem;background:#f6f9f6;border:1px solid var(--line)}.inline label{display:grid;gap:.2rem;font-size:.78rem;font-weight:600;margin:0;flex:1;min-width:14rem}.inline input,.inline select{width:100%;padding:.5rem;border:1px solid var(--line);background:#fff;font:inherit;color:var(--ink)}.inline .btn{font-size:.82rem}.confirm span{flex:1;min-width:14rem}
    .table-scroll{overflow:auto;border:1px solid var(--line)}table{border-collapse:collapse;width:100%;background:#fff;text-align:left}th{font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;background:#f4f7f7;color:var(--muted);font-weight:500;white-space:nowrap}td,th{padding:.6rem .75rem;border-bottom:1px solid var(--line);vertical-align:middle}td{overflow-wrap:anywhere}td:nth-child(2),td:nth-child(3){white-space:nowrap}td small{display:block;color:var(--muted);font-size:.72rem;margin:.15rem 0 0 2.1rem}
    .name{display:inline-flex;align-items:center;gap:.6rem;border:0;background:none;padding:0;font:inherit;color:var(--ink);cursor:pointer;text-align:left}.name a{color:var(--primary);font-weight:600}.name strong{font-weight:600}
    .icon{flex:none;display:inline-grid;place-items:center;width:1.5rem;height:1.8rem;border-radius:2px;background:#e8eef0;color:#40616a;font:700 .5rem var(--font-mono, monospace);text-transform:uppercase}.icon[data-type=pdf]{background:#fbe5e1;color:#b3261e}.icon[data-type=xls],.icon[data-type=csv]{background:#e2f1e6;color:#1f6b3a}.icon[data-type=doc]{background:#e3ebf8;color:#2b579a}.icon[data-type=img]{background:#f3ecdc;color:#7a5a12}
    .icon.folder{width:1.6rem;height:1.25rem;background:#e9b949;border-radius:2px 4px 4px 4px;position:relative}.icon.folder::before{content:'';position:absolute;left:0;top:-.25rem;width:.7rem;height:.3rem;background:#e9b949;border-radius:2px 2px 0 0}
    .up .name{color:var(--primary);font-size:.82rem}
    .row-actions{white-space:nowrap;text-align:right}.row-actions button{border:0;background:none;color:var(--primary);font:600 .75rem var(--font-sans, inherit);cursor:pointer;padding:.2rem .35rem}.row-actions .danger{color:#b3261e}.row-actions a{color:var(--primary);font:600 .75rem var(--font-sans, inherit);padding:.2rem .35rem;text-decoration:none}.tools{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap;flex:1;justify-content:flex-end}.zip{font-size:.82rem;font-weight:600;color:var(--primary);white-space:nowrap}
    .editor td{background:#fafcfb}.empty{color:var(--muted);padding:1.2rem .75rem}.notice{color:var(--primary);margin:0}.failures{margin:.4rem 0 0;padding-left:1.1rem;max-height:12rem;overflow:auto;font-size:.8rem}.error{color:#8a3326;background:#fff0ed;padding:.6rem;margin:0}
    .text-link{border:0;background:none;font:inherit;cursor:pointer;padding:0;text-decoration:underline;color:var(--primary)}.btn-danger{background:#b3261e;color:#fff;border:1px solid #b3261e}
    @media(max-width:650px){.row-actions{white-space:normal}.find{max-width:none}}
  `,
})
export class ReportBrowser {
  readonly mode = input<'admin' | 'client'>('client');
  readonly customerId = input<number | null>(null);
  /** The folder to open first (admin "All reports" list). */
  readonly startFolder = input<number | null>(null);
  protected readonly admin = computed(() => this.mode() === 'admin');
  /** Limits the server reports: largest file and largest upload (one selection or drop). */
  protected readonly maxFileMb = signal(20);
  protected readonly maxUploadMb = signal(500);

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
  protected readonly uploadMenu = signal(false);
  /** Files of the last upload that did not arrive, each with the reason. */
  protected readonly failures = signal<{ name: string; error: string }[]>([]);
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
      this.current.set(this.startFolder());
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
      if (tree.limits) { this.maxFileMb.set(Math.floor(tree.limits.fileBytes / MB)); this.maxUploadMb.set(Math.floor(tree.limits.uploadBytes / MB)); }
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
  /** A folder (null: everything) as one .zip with its subfolders. */
  protected zipUrl(folderId: number | null) {
    const id = folderId === null ? 'root' : folderId;
    return this.admin() ? `/api/admin/customers/${this.customerId()}/folders/${id}/zip` : `/api/reports/folders/${id}/zip`;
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
    this.failures.set([]);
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

  /** Files from a picker; from the folder picker each keeps its folder path ("Project A/Images"). */
  protected uploadFiles(list: FileList | null | undefined, folders = false) {
    const files = [...(list ?? [])];
    void this.upload(files.map(file => ({ file, path: folders ? (file.webkitRelativePath || '').split('/').slice(0, -1).join('/') : '' })));
  }

  protected async upload(items: Upload[]) {
    if (!items.length || !this.admin() || this.busy()) return;
    // Hidden system files (.DS_Store, Thumbs.db) and unsupported or oversized files are skipped and listed.
    const skipped: { name: string; error: string }[] = [];
    const accepted = items.filter(({ file, path }) => {
      const ext = /\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1].toLowerCase() ?? '';
      if (file.name.startsWith('.') || /^thumbs\.db$|^desktop\.ini$/i.test(file.name)) return false;
      const name = (item: File) => path ? `${path}/${item.name}` : item.webkitRelativePath || item.name;
      if (BLOCKED.has(ext)) { skipped.push({ name: name(file), error: 'Skipped: this file type is not accepted.' }); return false; }
      if (file.size < 1) { skipped.push({ name: name(file), error: 'Skipped: the file is empty.' }); return false; }
      if (file.size > this.maxFileMb() * MB) { skipped.push({ name: name(file), error: `Skipped: ${(file.size / MB).toFixed(1)} MB, over the ${this.maxFileMb()} MB limit per file.` }); return false; }
      return true;
    });
    this.error.set('');
    this.notice.set('');
    this.failures.set([]);
    if (!accepted.length) { this.error.set(skipped.length ? 'No files uploaded:' : 'No files to upload.'); this.failures.set(skipped); return; }
    const total = accepted.reduce((sum, { file }) => sum + file.size, 0);
    if (total > this.maxUploadMb() * MB) { this.error.set(`This upload is ${(total / MB).toFixed(0)} MB. One upload can total at most ${this.maxUploadMb()} MB: choose fewer files or a smaller folder and upload the rest separately.`); return; }
    const uploadId = crypto.randomUUID?.() ?? String(Date.now()) + Math.random();
    const batches: Upload[][] = [];
    let batch: Upload[] = [], bytes = 0;
    for (const item of accepted) {
      if (batch.length && (batch.length >= BATCH_FILES || bytes + item.file.size > BATCH_BYTES)) { batches.push(batch); batch = []; bytes = 0; }
      batch.push(item); bytes += item.file.size;
    }
    batches.push(batch);
    const where = this.currentName();
    const withFolders = accepted.some(item => item.path);
    const failures: { name: string; error: string }[] = [...skipped];
    const send = async (group: Upload[]) => {
      const body = new FormData();
      if (this.current() !== null) body.set('folder_id', String(this.current()));
      body.set('upload_id', uploadId);
      body.set('upload_total', String(total));
      for (const { file } of group) body.append('files', file, file.name);
      if (withFolders) for (const { path } of group) body.append('paths', path);
      const response = await fetch(`/api/admin/customers/${this.customerId()}/files`, { method: 'POST', body });
      const result = await response.json().catch(() => ({}));
      if (response.status === 405) throw new Error('The server does not support this action yet. Restart the Node server so it runs the latest code, then try again.');
      if (response.status === 401 || response.status === 403) throw new Error('Your session expired. Sign in again, then upload the rest.');
      return { ok: response.ok || Array.isArray(result.failed), result };
    };
    this.busy.set(true);
    this.failures.set([]);
    let done = 0, sent = 0;
    try {
      for (const group of batches) {
        this.notice.set(`Uploading ${sent + 1}–${sent + group.length} of ${accepted.length} files…`);
        let reply: { ok: boolean; result: any } | null = null;
        try { reply = await send(group); } catch (error) { if (error instanceof Error && /session|server does not support/.test(error.message)) throw error; }
        if (reply?.ok) {
          done += reply.result.uploaded?.length ?? 0;
          for (const failure of reply.result.failed ?? []) failures.push({ name: group[failure.index]?.path ? `${group[failure.index].path}/${failure.name}` : failure.name, error: failure.error });
        } else {
          // The request itself failed (connection, timeout, server error): send its files one by one so the rest still arrive.
          for (const item of group) {
            const single = await send([item]).catch(() => null);
            if (single?.ok && single.result.uploaded?.length) done++;
            else failures.push({ name: item.path ? `${item.path}/${item.file.name}` : item.file.name, error: single?.result?.failed?.[0]?.error || single?.result?.error || 'The upload did not reach the server.' });
          }
        }
        sent += group.length;
      }
      this.notice.set(`${done} of ${accepted.length + skipped.length} file${accepted.length + skipped.length === 1 ? '' : 's'} uploaded to ${where}${withFolders ? ', with their folders' : ''}.${done ? ` The client can download ${done === 1 ? 'it' : 'them'} in the Client Portal.` : ''}`);
      if (failures.length) this.error.set(`${failures.length} file${failures.length === 1 ? ' was' : 's were'} not uploaded:`);
      this.failures.set(failures);
    } catch (error) { this.notice.set(done ? `${done} files uploaded before the upload stopped.` : ''); this.error.set(error instanceof Error ? error.message : 'Unable to upload the files.'); this.failures.set(failures); }
    finally {
      this.busy.set(false);
      // Reloading the list keeps the upload's message and the list of files that did not arrive.
      const message = this.error();
      await this.load();
      if (message) this.error.set(message);
    }
  }

  protected dragOver(event: DragEvent) {
    if (!this.admin() || !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.dragging.set(true);
  }
  /** Dropped files and folders; folders are read recursively and keep their structure. */
  protected async drop(event: DragEvent) {
    if (!this.admin()) return;
    event.preventDefault();
    this.dragging.set(false);
    const entries = [...(event.dataTransfer?.items ?? [])].map(item => item.webkitGetAsEntry?.()).filter((entry): entry is FileSystemEntry => !!entry);
    if (!entries.length) { this.uploadFiles(event.dataTransfer?.files); return; }
    const items: Upload[] = [];
    const walk = async (entry: FileSystemEntry, path: string): Promise<void> => {
      if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
        items.push({ file, path });
      } else if (entry.isDirectory) {
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        const inside = path ? `${path}/${entry.name}` : entry.name;
        // readEntries returns the folder in chunks until it returns an empty list.
        for (;;) {
          const chunk = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
          if (!chunk.length) break;
          for (const child of chunk) await walk(child, inside);
        }
      }
    };
    try { for (const entry of entries) await walk(entry, ''); }
    catch { this.error.set('Unable to read the dropped folder.'); return; }
    await this.upload(items);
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
