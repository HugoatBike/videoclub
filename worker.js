// Point d'entrée Cloudflare Workers : sert les fichiers du site et branche /relay sur functions/relay.js
// (le même relais que sur Cloudflare Pages ou avec « node serveur.mjs »).
import { onRequestGet } from './functions/relay.js';

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname === '/relay') {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Lecture seule.', { status: 405 });
      return onRequestGet({ request, waitUntil: (p) => ctx.waitUntil(p) });
    }
    return env.ASSETS.fetch(request);
  },
};
