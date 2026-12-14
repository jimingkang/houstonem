// Development: one Node server on http://localhost:3000 serves both the site and /api, like `npm start`.
// Angular rebuilds the site into .dev-dist on every change; reload the browser to see it.
import { spawn } from 'node:child_process';
const run = (cmd, args, env = {}) => spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, ...env } });
const port = process.env.PORT || '3000';
const web = run('npx', ['ng', 'build', '--watch', '--configuration', 'development', '--output-path', '.dev-dist']);
const api = run(process.execPath, ['server/index.mjs'], { NODE_ENV: 'development', PORT: port, HOST: '127.0.0.1', STATIC_DIR: '.dev-dist/browser', STATIC_NO_CACHE: '1' });
const stop = () => { api.kill(); web.kill(); };
for (const child of [api, web]) child.on('exit', code => { stop(); process.exitCode = code ?? 0; });
process.on('SIGINT', stop); process.on('SIGTERM', stop);
