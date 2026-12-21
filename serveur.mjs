// Le vidéoclub sur ton PC, avec le relais vers Letterboxd (comme functions/relay.js chez Cloudflare).
// Lancer :  node serveur.mjs   puis ouvrir http://localhost:8080   (autre port : node serveur.mjs 3000)
// Aucune dépendance : Node 18 ou plus suffit.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 8080);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

/* ---------- Le relais : mêmes règles que functions/relay.js ---------- */
const HOSTS = /^(letterboxd\.com|boxd\.it|[a-z]\.ltrbxd\.com)$/;
const UA = 'Videoclub (+https://github.com/HugoatBike)';
const allowed = (u) => u.protocol === 'https:' && HOSTS.test(u.hostname) && !u.username && !u.password && !u.port;
const ttl = (u) => /\/rss\/?$/.test(u.pathname) ? 0
  : u.hostname.endsWith('ltrbxd.com') || u.hostname === 'boxd.it' || u.pathname.startsWith('/film/') ? 7 * 86400 : 6 * 3600;
const cache = new Map(); // adresse > { body, type, finalUrl, until }

const refuse = (res, status, text) => { res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(text); };
const send = (res, status, body, type, finalUrl, hit) => {
  res.writeHead(status, {
    'Content-Type': type || 'application/octet-stream', 'X-Status': String(status), 'X-Final-Url': finalUrl, 'X-Cache': hit ? 'HIT' : 'MISS',
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "sandbox; default-src 'none'",
  });
  res.end(body);
};

async function relay(req, res, query) {
  const site = req.headers['sec-fetch-site'];
  const fromApp = site ? site === 'same-origin' : (() => { try { return new URL(req.headers.referer || '').host === req.headers.host; } catch { return false; } })();
  if (!fromApp) return refuse(res, 403, 'Réservé au vidéoclub.');
  let target;
  try { target = new URL(query.get('u') || ''); } catch { return refuse(res, 400, 'Adresse invalide.'); }
  if (!allowed(target)) return refuse(res, 400, 'Adresse refusée.');

  const kept = cache.get(target.href);
  if (kept && kept.until > Date.now()) return send(res, 200, kept.body, kept.type, kept.finalUrl, true);

  let r, url = target;
  try {
    for (let hop = 0; ; hop++) {
      r = await fetch(url.href, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }, redirect: 'manual' });
      const loc = r.status >= 300 && r.status < 400 && r.headers.get('location');
      if (!loc) break;
      if (hop >= 5) return refuse(res, 502, 'Trop de redirections.');
      url = new URL(loc, url);
      if (!allowed(url)) return refuse(res, 502, 'Redirection refusée.');
    }
  } catch { return refuse(res, 502, 'Letterboxd ne répond pas.'); }

  const body = Buffer.from(await r.arrayBuffer()), type = r.headers.get('content-type');
  const keep = Math.min(ttl(target), ttl(url));
  if (keep && r.status === 200) {
    cache.set(target.href, { body, type, finalUrl: url.href, until: Date.now() + keep * 1000 });
    if (cache.size > 3000) cache.delete(cache.keys().next().value);
  }
  send(res, r.status, body, type, url.href, false);
}

/* ---------- Les fichiers du site ---------- */
async function file(res, pathname) {
  let p = decodeURIComponent(pathname);
  if (p.endsWith('/')) p += 'index.html';
  const full = normalize(join(ROOT, p));
  if (!full.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep) || /[\\/]\./.test(p) || /serveur\.mjs$|[\\/]functions[\\/]/.test(full)) return refuse(res, 404, 'Introuvable.');
  try {
    const body = await readFile(full);
    res.writeHead(200, { 'Content-Type': TYPES[extname(full).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch { refuse(res, 404, 'Introuvable.'); }
}

createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(res, 405, 'Lecture seule.');
  if (u.pathname === '/relay') return relay(req, res, u.searchParams).catch(() => refuse(res, 500, 'Erreur du relais.'));
  file(res, u.pathname);
}).listen(PORT, '127.0.0.1', () => console.log(`Vidéoclub ouvert sur http://localhost:${PORT}`));
