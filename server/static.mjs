import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.xml': 'application/xml',
};

// Serves the built Angular site; unknown paths fall back to index.html so client-side routes work on reload.
export function createStaticHandler(directory = resolve('dist/houston-em'), { noCache = false } = {}) {
  const root = resolve(directory);
  const index = join(root, 'index.html');
  return (req, res, pathname) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
    if (!existsSync(index)) { res.writeHead(503, { 'Content-Type': 'text/plain' }); return res.end('Site not built. Run npm run build.'); }
    let file;
    try { file = resolve(root, '.' + decodeURIComponent(pathname)); } catch { res.writeHead(400); return res.end(); }
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(404); return res.end(); }
    let stat = existsSync(file) && statSync(file);
    if (stat && stat.isDirectory()) { file = join(file, 'index.html'); stat = existsSync(file) && statSync(file); }
    const isAsset = !!stat && stat.isFile();
    if (!isAsset) {
      // A missing file with an extension is a real 404; anything else is an app route.
      if (extname(pathname)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found.'); }
      file = index; stat = statSync(index);
    }
    const hashed = /-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(file);
    const headers = {
      'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': noCache || file === index ? 'no-cache' : hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
      'Accept-Ranges': 'bytes',
    };
    // Byte ranges, so videos can seek (Safari will not play a video without them).
    const range = file !== index && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      let start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
      let end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        return res.end();
      }
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') return res.end();
      return createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...headers, 'Content-Length': stat.size });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  };
}
