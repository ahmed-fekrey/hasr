import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('./dist/', import.meta.url).pathname;
const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml'
};

createServer(async (req, res) => {
    try {
        let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (path === '/' || path === '') path = '/index.html';
        const file = join(ROOT, normalize(path).replace(/^(\.\.[/\\])+/, ''));
        const s = await stat(file);
        if (!s.isFile()) throw new Error('not a file');
        const body = await readFile(file);
        res.writeHead(200, {
            'content-type': TYPES[extname(file)] || 'application/octet-stream',
            'cache-control': 'no-cache',
            'service-worker-allowed': '/'
        });
        res.end(body);
    } catch (e) {
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('not found');
    }
}).listen(8123, '127.0.0.1', () => console.log('serving on 8123'));
