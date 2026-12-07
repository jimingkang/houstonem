// Builds a zip to upload to cPanel "Setup Node.js App" hosting (GoDaddy):
//   npm run package:godaddy                 -> build/houstonem-godaddy.zip
//   npm run package:godaddy -- --out ~/Downloads/houstonem-godaddy.zip
// The zip holds the built site (dist/), the server, app.cjs (the startup file) and a
// package.json with only the runtime dependencies. No node_modules (cPanel installs
// them with "Run NPM Install"), no .env files, no tests and no database files.
// Run `npm run build` first if the Angular site changed; this uses dist/ as it is.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '..');
const { values: args } = parseArgs({ options: { out: { type: 'string' } } });
const out = resolve((args.out || 'build/houstonem-godaddy.zip').replace(/^~(?=\/)/, homedir()));
const stage = join(root, 'build', 'godaddy');

if (!existsSync(join(root, 'dist/houston-em/index.html'))) throw new Error('dist/houston-em is missing. Run npm run build first.');
rmSync(stage, { recursive: true, force: true });
mkdirSync(join(stage, 'server'), { recursive: true });

cpSync(join(root, 'dist/houston-em'), join(stage, 'dist/houston-em'), { recursive: true });
cpSync(join(root, 'app.cjs'), join(stage, 'app.cjs'));
cpSync(join(root, 'DEPLOY-GODADDY.md'), join(stage, 'DEPLOY-GODADDY.md'));

// Server modules without tests, test helpers or the development launcher. The server
// reads two data files from the Angular source; they ship as plain JavaScript so the
// host's Node.js needs no TypeScript support.
const skip = name => name.endsWith('.test.mjs') || ['test-backends.mjs', 'dev.mjs'].includes(name);
const dataFiles = new Set();
for (const name of readdirSync(join(root, 'server')).filter(n => n.endsWith('.mjs') && !skip(n))) {
  const source = readFileSync(join(root, 'server', name), 'utf8')
    .replace(/(['"])(\.\.\/src\/app\/data\/[\w.-]+)\.ts\1/g, (_, quote, path) => { dataFiles.add(path + '.ts'); return `${quote}${path}.mjs${quote}`; });
  writeFileSync(join(stage, 'server', name), source);
}
for (const path of dataFiles) {
  const typescript = readFileSync(join(root, 'server', path), 'utf8');
  if (/^\s*import\s/m.test(typescript)) throw new Error(`${path} imports other files; add them to the package script.`);
  const target = join(stage, 'server', path.replace(/\.ts$/, '.mjs'));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, stripTypeScriptTypes(typescript));
}

// Runtime dependencies only, so cPanel's "Run NPM Install" skips the Angular build tools.
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const runtime = { ...pkg, scripts: { start: 'node app.cjs', 'db:init': 'node server/db-init.mjs', 'portal:manage': 'node server/manage.mjs' } };
// The Angular libraries are already compiled into dist/; the server needs only its drivers.
runtime.dependencies = Object.fromEntries(['mysql2', 'pg'].map(name => [name, pkg.dependencies[name]]));
delete runtime.devDependencies; delete runtime.packageManager;
runtime.engines = { node: '>=22.13' }; // node:sqlite without a flag; the package needs no TypeScript support
writeFileSync(join(stage, 'package.json'), JSON.stringify(runtime, null, 2) + '\n');
cpSync(join(root, 'package-lock.json'), join(stage, 'package-lock.json')); // pins versions; npm drops the dev-only entries

mkdirSync(dirname(out), { recursive: true });
rmSync(out, { force: true });
execFileSync('zip', ['-r', '-q', '-X', out, '.'], { cwd: stage });
rmSync(stage, { recursive: true, force: true });
console.log(`Wrote ${out}`);
