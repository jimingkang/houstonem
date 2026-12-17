import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addCustomer } from './db.mjs';
import { backends } from './test-backends.mjs';
import { createPortalServer } from './index.mjs';

for (const backend of backends) test('the lab files reports in folders per client; each client browses and downloads only their own' + ` (${backend.name})`, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hem-report-files-'));
  const db = await backend.open(dir);
  const client = await addCustomer(db, 'client@example.com', 'client-password-123', 'Client', 'Client Inc');
  const other = await addCustomer(db, 'other@example.com', 'other-password-123', 'Other', 'Other Inc');
  const staff = await addCustomer(db, 'admin@example.com', 'admin-password-123', 'Lab', 'HEM');
  await db.prepare('INSERT INTO administrators VALUES (?)').run(staff);
  // A report uploaded before folders existed.
  await db.prepare('INSERT INTO reports(customer_id,title,sample_id,analysis,status,issued_at,filename,mime,content) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(client, 'Old report', 'P-1', 'SEM', 'Ready', '2026-01-02', 'old.pdf', 'application/pdf', Buffer.from('%PDF-old'));
  const server = createPortalServer(db);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const signIn = async (email, password) => {
    const response = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';')[0];
  };
  const get = async (path, cookie) => fetch(base + path, { headers: { Cookie: cookie } });
  const post = (path, cookie, body) => fetch(base + path, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const upload = (customerId, cookie, folderId, files, paths = []) => {
    const body = new FormData();
    if (folderId !== null) body.set('folder_id', String(folderId));
    for (const [name, content] of files) body.append('files', new Blob([content]), name);
    for (const path of paths) body.append('paths', path);
    return fetch(`${base}/api/admin/customers/${customerId}/files`, { method: 'POST', headers: { Cookie: cookie }, body });
  };
  try {
    const admin = await signIn('admin@example.com', 'admin-password-123');
    const buyer = await signIn('client@example.com', 'client-password-123');

    // Folders named after a service or project, nested.
    const sem = await (await post(`/api/admin/customers/${client}/folders`, admin, { name: 'SEM-EDX Analysis' })).json();
    assert.ok(sem.id);
    assert.equal((await post(`/api/admin/customers/${client}/folders`, admin, { name: 'sem-edx analysis' })).status, 409);
    const batch = await (await post(`/api/admin/customers/${client}/folders`, admin, { name: 'Batch 7', parent_id: sem.id })).json();
    const ftir = await (await post(`/api/admin/customers/${client}/folders`, admin, { name: '项目 FTIR' })).json();
    assert.equal((await post(`/api/admin/customers/${other}/folders`, admin, { name: 'X', parent_id: sem.id })).status, 404, 'parent of another client');
    assert.equal((await post(`/api/admin/customers/${client}/folders`, buyer, { name: 'Mine' })).status, 403);

    // Uploads: several files, PDF and other types; duplicates get a new name.
    const first = await upload(client, admin, sem.id, [['Report.pdf', '%PDF-1.4 a'], ['data.xlsx', 'xlsx-bytes']]);
    assert.equal(first.status, 201);
    const second = await (await upload(client, admin, sem.id, [['Report.pdf', '%PDF-1.4 b']])).json();
    assert.equal(second.uploaded[0].filename, 'Report (2).pdf');
    assert.equal((await upload(client, admin, sem.id, [['fake.pdf', 'not a pdf']])).status, 400);
    assert.equal((await upload(client, admin, sem.id, [['run.exe', 'MZ']])).status, 400);
    assert.equal((await upload(client, admin, 999999, [['a.pdf', '%PDF-']])).status, 404);
    assert.equal((await upload(client, buyer, sem.id, [['a.pdf', '%PDF-']])).status, 403);
    const chinese = await (await upload(client, admin, ftir.id, [['光谱报告.pdf', '%PDF-1.4 c']])).json();

    // A whole local folder: subfolders are created (or reused) under the current folder.
    // Files next to subfolders land in the uploaded folder itself; lab data types and names without an extension are kept.
    const tree0 = await upload(client, admin, sem.id, [['a.pdf', '%PDF-1.4 x'], ['b.csv', '1,2'], ['c.png', 'png'], ['Run 1/spectrum.SPX', 'spx'], ['README', 'notes']], ['Run 1', 'Run 1/Data', 'batch 7', 'Run 1', 'Run 1']);
    assert.equal(tree0.status, 201);
    const made = await tree0.json();
    assert.equal(made.folders, 2, 'Run 1 and Run 1/Data are new; "batch 7" reuses Batch 7');
    assert.equal(made.uploaded[2].folder_id, batch.id);
    assert.deepEqual(made.uploaded.map(f => f.filename), ['a.pdf', 'b.csv', 'c.png', 'spectrum.spx', 'README']);
    assert.equal(made.uploaded[3].folder_id, made.uploaded[0].folder_id, 'same level as the Data subfolder');
    const page = await (await upload(client, admin, sem.id, [['index.html', '<script>alert(1)</script>']])).json();
    const pageDownload = await get(`/api/reports/${page.uploaded[0].id}/download`, buyer);
    assert.equal(pageDownload.headers.get('content-type'), 'application/octet-stream', 'web pages download, never render');
    assert.match(pageDownload.headers.get('content-disposition'), /^attachment;/);
    assert.equal((await post(`/api/admin/reports/${page.uploaded[0].id}/delete`, admin, {})).status, 200);
    const spx = await get(`/api/admin/reports/${made.uploaded[3].id}/download`, admin);
    assert.equal(await spx.text(), 'spx');
    assert.equal((await upload(client, admin, sem.id, [['x.pdf', '%PDF-']], ['../up'])).status, 400);
    for (const id of made.uploaded.map(f => f.id)) assert.equal((await post(`/api/admin/reports/${id}/delete`, admin, {})).status, 200, 'single files delete');
    const runs = (await (await get(`/api/admin/customers/${client}/files`, admin)).json()).folders.filter(f => f.name.startsWith('Run 1') || f.name === 'Data');
    for (const folder of runs.filter(f => f.name === 'Run 1')) assert.equal((await post(`/api/admin/folders/${folder.id}/delete`, admin, {})).status, 200);

    // Large files are stored in pieces and come back whole, alone or in a .zip.
    const big = Buffer.alloc(9 * 1024 * 1024 + 123, 7); big.write('%PDF-1.7', 0);
    const bigUpload = await (await upload(client, admin, ftir.id, [['Big scan.pdf', big]])).json();
    const bigId = bigUpload.uploaded[0].id;
    assert.ok(Number((await db.prepare('SELECT count(*) AS n FROM report_chunks WHERE report_id=?').get(bigId)).n) >= 3);
    assert.ok(Buffer.from(await (await get(`/api/admin/reports/${bigId}/download`, admin)).arrayBuffer()).equals(big));
    assert.equal((await (await get(`/api/admin/customers/${client}/files`, admin)).json()).files.find(f => f.id === bigId).size, big.length);
    const bigZip = Buffer.from(await (await get(`/api/admin/customers/${client}/folders/${ftir.id}/zip`, admin)).arrayBuffer());
    assert.ok(bigZip.length > 1000 && bigZip.includes(Buffer.from('项目 FTIR/Big scan.pdf')));
    assert.equal((await post(`/api/admin/reports/${bigId}/delete`, admin, {})).status, 200);
    assert.equal(Number((await db.prepare('SELECT count(*) AS n FROM report_chunks WHERE report_id=?').get(bigId)).n), 0);
    // One upload totals at most 500 MB, however many requests it takes.
    const declared = new FormData(); declared.set('upload_total', String(501 * 1024 * 1024)); declared.append('files', new Blob(['%PDF-']), 'x.pdf');
    assert.equal((await fetch(`${base}/api/admin/customers/${client}/files`, { method: 'POST', headers: { Cookie: admin }, body: declared })).status, 413);
    const limits = (await (await get(`/api/admin/customers/${client}/files`, admin)).json()).limits;
    assert.deepEqual(limits, { fileBytes: 20 * 1024 * 1024, uploadBytes: 500 * 1024 * 1024 });

    // Rename keeps the type, move checks the destination, folders cannot move into themselves.
    const tree = await (await get(`/api/admin/customers/${client}/files`, admin)).json();
    assert.deepEqual(tree.folders.map(f => [f.name, f.parent_id]).sort(), [['Batch 7', sem.id], ['SEM-EDX Analysis', null], ['项目 FTIR', null]].sort());
    const old = tree.files.find(f => f.filename === 'old.pdf');
    assert.equal(old.folder_id, null, 'earlier reports stay at the top level');
    const xlsx = tree.files.find(f => f.filename === 'data.xlsx');
    assert.equal(xlsx.size, 10);
    assert.equal((await (await post(`/api/admin/reports/${xlsx.id}/rename`, admin, { name: 'Raw data' })).json()).filename, 'Raw data.xlsx');
    assert.equal((await post(`/api/admin/reports/${old.id}/move`, admin, { folder_id: batch.id })).status, 200);
    const otherFolder = await (await post(`/api/admin/customers/${other}/folders`, admin, { name: 'Other project' })).json();
    assert.equal((await post(`/api/admin/reports/${old.id}/move`, admin, { folder_id: otherFolder.id })).status, 404, 'no moving into another client');
    assert.equal((await post(`/api/admin/folders/${sem.id}/move`, admin, { parent_id: batch.id })).status, 400);
    assert.equal((await post(`/api/admin/folders/${batch.id}/rename`, admin, { name: 'Batch 7 – final' })).status, 200);

    // Reports count by folder: SEM-EDX Analysis and 项目 FTIR, nothing loose at the top level (old.pdf moved into Batch 7).
    assert.equal((await (await get('/api/portal', buyer)).json()).report_count, 2);
    const listed = await (await get('/api/admin/customers?q=client%40example.com', admin)).json();
    assert.equal(listed.customers[0].report_count, 2);

    // The admin list shows folders, not every file: SEM-EDX Analysis (with Batch 7) and 项目 FTIR.
    const listing = await (await get(`/api/admin/reports?customerId=${client}`, admin)).json();
    assert.deepEqual(listing.reports.map(r => [r.kind, r.name, r.file_count, r.subfolder_count]).sort(), [['folder', 'SEM-EDX Analysis', 4, 1], ['folder', '项目 FTIR', 1, 0]]);
    assert.equal((await (await get(`/api/admin/reports?customerId=${client}&q=old.pdf`, admin)).json()).reports[0].name, 'SEM-EDX Analysis', 'search finds a folder by a file inside it');

    // The client sees the same tree, read-only, and downloads only their own files.
    const mine = await (await get('/api/reports/files', buyer)).json();
    assert.equal(mine.folders.length, 3);
    assert.deepEqual(mine.files.map(f => f.filename).sort(), ['Raw data.xlsx', 'Report (2).pdf', 'Report.pdf', 'old.pdf', '光谱报告.pdf'].sort());
    const download = await get(`/api/reports/${chinese.uploaded[0].id}/download`, buyer);
    assert.equal(download.status, 200);
    assert.equal(download.headers.get('content-type'), 'application/pdf');
    assert.match(download.headers.get('content-disposition'), /filename\*=UTF-8''%E5%85%89/);
    assert.equal(await download.text(), '%PDF-1.4 c');
    // A whole folder downloads as a .zip with its subfolders; another client gets "not found".
    const zipped = await get(`/api/reports/folders/${sem.id}/zip`, buyer);
    assert.equal(zipped.status, 200);
    assert.equal(zipped.headers.get('content-type'), 'application/zip');
    const zipBytes = Buffer.from(await zipped.arrayBuffer());
    assert.equal(zipBytes.subarray(0, 4).toString('hex'), '504b0304');
    for (const name of ['SEM-EDX Analysis/Report.pdf', 'SEM-EDX Analysis/Batch 7 – final/old.pdf']) assert.ok(zipBytes.includes(Buffer.from(name)), name);
    if (process.env.ZIP_OUT) (await import('node:fs')).writeFileSync(process.env.ZIP_OUT, zipBytes);
    assert.equal((await get(`/api/reports/folders/root/zip`, buyer)).status, 200);
    assert.equal((await get(`/api/admin/customers/${client}/folders/${sem.id}/zip`, admin)).status, 200);
    const outsider = await signIn('other@example.com', 'other-password-123');
    assert.equal((await get(`/api/reports/folders/${sem.id}/zip`, outsider)).status, 404);
    assert.equal((await get(`/api/admin/customers/${client}/folders/${sem.id}/zip`, buyer)).status, 403);
    assert.equal((await get(`/api/reports/${chinese.uploaded[0].id}/download`, outsider)).status, 404);
    assert.deepEqual((await (await get('/api/reports/files', outsider)).json()).files, []);
    assert.equal((await get(`/api/admin/customers/${client}/files`, buyer)).status, 403);
    assert.equal((await post(`/api/admin/reports/${old.id}/delete`, buyer, {})).status, 403);
    assert.equal((await get('/api/reports/files', '')).status, 401);

    // Deleting a folder removes its subfolders and their files.
    const removed = await (await post(`/api/admin/folders/${sem.id}/delete`, admin, {})).json();
    assert.deepEqual([removed.folders, removed.files], [2, 4]);
    const after = await (await get(`/api/admin/customers/${client}/files`, admin)).json();
    assert.deepEqual(after.folders.map(f => f.name), ['项目 FTIR']);
    assert.deepEqual(after.files.map(f => f.filename), ['光谱报告.pdf']);
    assert.equal((await post(`/api/admin/reports/${chinese.uploaded[0].id}/delete`, admin, {})).status, 200);
    assert.deepEqual((await (await get('/api/reports/files', buyer)).json()).files, []);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
