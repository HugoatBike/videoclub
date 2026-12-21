/* LETTERBOXD : le rayon des films se remplit avec ton compte Letterboxd, comme dans letterboxd-stats.

   - Pseudo + « ↻ Actualiser » : lit ton flux RSS public (les 50 dernières entrées du journal :
     notes, critiques, cœurs, affiches). Il est relu à chaque ouverture du vidéoclub.
   - « Importer l'export » : le .zip de Letterboxd (Réglages > Data > Export), pour tout l'historique.
     Le flux RSS s'ajoute ensuite par-dessus.
   - Les vraies affiches viennent de Letterboxd et sont gardées dans le navigateur.
   - Les bandes-annonces aussi : celle que la page du film sur Letterboxd montre (YouTube).

   Un navigateur n'a pas le droit de lire Letterboxd depuis un autre site : tout passe par le relais
   /relay (functions/relay.js chez Cloudflare Pages, ou serveur.mjs sur le PC).
   Un film déjà présent dans collection.js garde son titre français, son dessin et sa bande-annonce. */
const Letterboxd = (() => {
  const CLE = 'videoclub.letterboxd';
  const ORIGINE = FILMS.slice();

  /* ---------- Lire un .zip sans bibliothèque ---------- */
  const inflate = async (bytes) => {
    const ds = new DecompressionStream('deflate-raw');
    const out = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(out).arrayBuffer());
  };
  const unzip = async (buf) => {
    const v = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
    let e = buf.byteLength - 22; // fin du répertoire central
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Ce fichier n’est pas un .zip lisible.');
    const n = v.getUint16(e + 10, true);
    let p = v.getUint32(e + 16, true);
    const files = {};
    for (let i = 0; i < n; i++) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      const off = v.getUint32(p + 42, true), name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!/\.csv$/i.test(name)) continue;
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
      const raw = u8.subarray(start, start + size);
      files[name.replace(/\\/g, '/').toLowerCase()] = dec.decode(method === 8 ? await inflate(raw) : raw);
    }
    return files;
  };

  /* ---------- CSV (guillemets et retours à la ligne compris) ---------- */
  const csv = (text) => {
    const rows = [];
    let row = [], f = '', q = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    const [head, ...body] = rows.filter((r) => r.some((x) => x !== ''));
    if (!head) return [];
    return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])));
  };

  /* ---------- Faire correspondre avec le catalogue existant ---------- */
  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
  const cle = (titre, annee) => norm(titre) + '|' + annee;
  // Titre Letterboxd (en anglais) > titre du catalogue, quand ils diffèrent
  const VO = {
    'Les Évadés': 'The Shawshank Redemption', 'Lego Batman, le film': 'The Lego Batman Movie',
    'Le Retour du roi': 'The Lord of the Rings: The Return of the King', 'La Communauté de l’anneau': 'The Lord of the Rings: The Fellowship of the Ring',
    'Les Deux Tours': 'The Lord of the Rings: The Two Towers', 'Psychose': 'Psycho', 'Psychose II': 'Psycho II',
    'Dune : deuxième partie': 'Dune: Part Two', 'Batman contre le fantôme masqué': 'Batman: Mask of the Phantasm',
    'Le Silence des agneaux': 'The Silence of the Lambs', 'Avatar : la voie de l’eau': 'Avatar: The Way of Water',
    'Avatar : de feu et de cendres': 'Avatar: Fire and Ash', 'Intouchables': 'The Intouchables', 'Le Prestige': 'The Prestige',
    'Kill Bill : volume 1': 'Kill Bill: Vol. 1', 'Usual Suspects': 'The Usual Suspects', 'Julie (en 12 chapitres)': 'The Worst Person in the World',
    'Dunkerque': 'Dunkirk', 'Mademoiselle': 'The Handmaiden', 'Le Labyrinthe': 'The Maze Runner', 'Aviator': 'The Aviator',
    'Un Indien dans la ville': 'Little Indian, Big City', 'Captain America : First Avenger': 'Captain America: The First Avenger',
    'Batman v Superman': 'Batman v Superman: Dawn of Justice', 'X-Men 2': 'X2', 'Fast and Furious': 'The Fast and the Furious',
    'Fast and Furious: Tokyo Drift': 'The Fast and the Furious: Tokyo Drift', 'Once Upon a Time… in Hollywood': 'Once Upon a Time... in Hollywood',
    'Batman: The Long Halloween, 1': 'Batman: The Long Halloween, Part One', 'Batman: The Long Halloween, 2': 'Batman: The Long Halloween, Part Two',
    'Godzilla vs Kong': 'Godzilla vs. Kong', 'Seven': 'Se7en',
  };
  const connus = new Map();
  ORIGINE.forEach((f) => {
    connus.set(cle(f.titre, f.annee), f);
    if (VO[f.titre]) connus.set(cle(VO[f.titre], f.annee), f);
  });

  /* ---------- Jaquette dessinée pour un film inconnu ---------- */
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const INDICES = [
    [/spider/, 'toile'], [/batman|dark knight/, 'chauvesouris'], [/maze|labyrinth/, 'labyrinthe'], [/speed|fast|furious|cars?\b|drive|race|racing/, 'voiture'],
    [/now you see me|magic|prestige|illusion/, 'chapeau'], [/truman|show|tv|television/, 'ecran'], [/uncharted|treasure|pirate|island/, 'ile'],
    [/star|galax|space/, 'etoile'], [/love|heart|romance/, 'coeur'], [/fire|ash|burn/, 'flamme'], [/sea|ocean|water|wave/, 'vagues'],
    [/king|queen|crown|throne/, 'couronne'], [/ring/, 'anneau'], [/dead|death|skull|zombie/, 'crane'], [/halloween|pumpkin/, 'citrouille'],
    [/city|town|street/, 'ville'], [/plane|flight|air/, 'avion'], [/war|soldier/, 'bouclier'], [/house|home/, 'maison'], [/forest|wood|tree/, 'sapins'],
  ];
  const MOTIFS = ['sept', 'pluie', 'couronne', 'anneau', 'valise', 'maison', 'coeur', 'dunes', 'escalier', 'toupie', 'oeil', 'fleur', 'double', 'papillon',
    'vagues', 'piece', 'sapins', 'roue', 'cible', 'ile', 'chapeau', 'flocons', 'chemin', 'arbre', 'plume', 'puzzle', 'porte', 'engrenage', 'ville', 'flamme', 'etoile', 'triangles'];
  const habille = (titre, annee) => {
    const h = hash(titre + annee), t = norm(titre), indice = INDICES.find(([re]) => re.test(t));
    const modele = ORIGINE[h % ORIGINE.length]; // des couleurs qui vont bien ensemble, prises sur une autre boîte
    return { motif: indice ? indice[1] : MOTIFS[(h >>> 8) % MOTIFS.length], teintes: modele.teintes.slice() };
  };


  /* ---------- Les films vus : une fiche par film ---------- */
  // { k, titre, annee, note, vu, avis, avisDate, coeur, lien (page Letterboxd), affiche (adresse de l'image) }
  const court = (s, n = 230) => { s = s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
  const fiche = (fiches, titre, annee) => {
    if (!titre) return null;
    const k = cle(titre, annee);
    if (!fiches[k]) fiches[k] = { k, titre, annee, note: null, vu: '' };
    return fiches[k];
  };
  const depuisExport = (files) => {
    const pick = (nom) => {
      const k = Object.keys(files).find((p) => p === nom || p.endsWith('/' + nom));
      return k ? csv(files[k]) : [];
    };
    const vus = pick('watched.csv'), notes = pick('ratings.csv'), critiques = pick('reviews.csv'), journal = pick('diary.csv'), aimes = pick('likes/films.csv');
    if (!vus.length && !notes.length) throw new Error('Pas de watched.csv ni de ratings.csv dans ce fichier : est-ce bien l’export Letterboxd ?');
    const fiches = {};
    const f = (r) => fiche(fiches, r.Name, Number(r.Year) || null);
    // L'adresse de watched.csv et ratings.csv mène à la page du film (celles du journal mènent à l'entrée)
    vus.forEach((r) => { const x = f(r); if (x) { x.lien = r['Letterboxd URI'] || x.lien; if (r.Date > x.vu) x.vu = r.Date; } });
    notes.forEach((r) => { const x = f(r); if (x) { if (r.Rating) x.note = Number(r.Rating); x.lien = x.lien || r['Letterboxd URI']; } });
    journal.forEach((r) => { const x = f(r); if (x && r['Watched Date'] > x.vu) x.vu = r['Watched Date']; });
    critiques.forEach((r) => {
      const x = f(r), d = r['Watched Date'] || r.Date || '';
      if (x && r.Review && (!x.avisDate || d >= x.avisDate)) { x.avis = court(r.Review); x.avisDate = d; }
      if (x && d > x.vu) x.vu = d;
    });
    aimes.forEach((r) => { const x = fiches[cle(r.Name, Number(r.Year) || null)]; if (x) x.coeur = true; });
    return fiches;
  };

  /* ---------- Le flux RSS : les 50 dernières entrées du journal (comme letterboxd-stats) ---------- */
  const lireRSS = (xml) => {
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.querySelector('parsererror')) throw new Error('Flux RSS illisible.');
    const tag = (it, t) => { const e = it.getElementsByTagName(t)[0]; return e ? e.textContent.trim() : ''; };
    return [...doc.getElementsByTagName('item')].map((it) => {
      const guid = tag(it, 'guid');
      if (!/letterboxd-(watch|review)-/.test(guid)) return null; // pas les listes
      const slug = (tag(it, 'link').match(/\/film\/([^/]+)\//) || [])[1];
      const html = new DOMParser().parseFromString(tag(it, 'description'), 'text/html');
      const img = html.querySelector('img');
      if (img) img.closest('p')?.remove();
      const texte = [...html.querySelectorAll('p')].map((p) => p.textContent.trim())
        .filter((t) => t && !/^Watched on /.test(t) && !/^This review may contain spoilers/i.test(t)).join(' ');
      return {
        titre: tag(it, 'letterboxd:filmTitle'), annee: Number(tag(it, 'letterboxd:filmYear')) || null,
        vu: tag(it, 'letterboxd:watchedDate'), note: Number(tag(it, 'letterboxd:memberRating')) || null,
        coeur: tag(it, 'letterboxd:memberLike') === 'Yes',
        avis: /review/.test(guid) && texte ? court(texte) : null,
        lien: slug ? `https://letterboxd.com/film/${slug}/` : null,
        affiche: img ? img.getAttribute('src') : null,
      };
    }).filter((e) => e && e.titre && e.vu);
  };
  // Ajoute les entrées du flux aux fiches ; renvoie le nombre de fiches nouvelles ou changées
  const fusionner = (fiches, entrees) => {
    let n = 0;
    for (const e of entrees) {
      const avant = JSON.stringify(fiches[cle(e.titre, e.annee)] || null);
      const x = fiche(fiches, e.titre, e.annee);
      if (e.note && (e.vu >= x.vu || x.note === null)) x.note = e.note;
      if (e.coeur) x.coeur = true;
      if (e.avis && (!x.avisDate || e.vu >= x.avisDate)) { x.avis = e.avis; x.avisDate = e.vu; }
      if (e.vu > x.vu) x.vu = e.vu;
      if (e.lien) x.lien = e.lien;
      if (e.affiche) x.affiche = e.affiche;
      if (JSON.stringify(x) !== avant) n++;
    }
    return n;
  };

  /* ---------- Des fiches aux boîtes du rayon ---------- */
  // Seulement les données : la scène ajoute ensuite l'image chargée et le bouton
  const CHAMPS = ['titre', 'annee', 'real', 'note', 'coeur', 'avis', 'motif', 'teintes'];
  const propre = (f) => Object.fromEntries(CHAMPS.filter((c) => f[c] !== undefined).map((c) => [c, f[c]]));
  const versRayon = (fiches) => Object.values(fiches)
    .sort((a, b) => (b.note ?? -1) - (a.note ?? -1) || b.vu.localeCompare(a.vu))
    .map((f) => {
      const base = connus.get(f.k);
      const item = base ? { ...propre(base), note: f.note } : { titre: f.titre, annee: f.annee, note: f.note, ...habille(f.titre, f.annee) };
      // Letterboxd a le dernier mot sur le cœur et l'avis
      item.coeur = !!f.coeur;
      if (f.avis) item.avis = f.avis; else delete item.avis;
      if (item.note !== null && !(item.note >= 0.5 && item.note <= 5)) item.note = null;
      item.lb = f.k;
      return item;
    });

  /* ---------- Le relais (functions/relay.js en ligne, serveur.mjs sur le PC) ---------- */
  class SansRelais extends Error {}
  // Sur GitHub Pages (fichiers seulement), on emprunte le relais du site publié sur Cloudflare
  const RELAIS = location.hostname.endsWith('github.io') ? 'https://videoclub.lbx-test-relais.workers.dev/relay' : 'relay';
  const relais = async (url, type = 'text') => {
    let r;
    try { r = await fetch(RELAIS + '?u=' + encodeURIComponent(url)); } catch (e) { throw new SansRelais(); }
    const status = Number(r.headers.get('x-status'));
    if (!status) throw new SansRelais(); // pas de relais ici (site statique, fichier ouvert depuis le disque…)
    if (status === 404) { const e = new Error('Introuvable sur Letterboxd.'); e.introuvable = true; throw e; }
    if (status !== 200) throw new Error('Letterboxd a répondu ' + status + '.');
    return type === 'blob' ? r.blob() : r.text();
  };
  const MSG_RELAIS = 'Le relais vers Letterboxd n’est pas disponible ici : lance « node serveur.mjs » sur ton PC, ou héberge le site sur Cloudflare Pages (dossier functions).';

  /* ---------- Les affiches, gardées dans le navigateur (IndexedDB) ---------- */
  const base = (() => {
    let p;
    const ouvrir = () => p || (p = new Promise((ok, ko) => {
      const r = indexedDB.open('videoclub', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('affiches');
      r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
    }));
    const tx = (mode, fn) => ouvrir().then((db) => new Promise((ok, ko) => {
      const t = db.transaction('affiches', mode), q = fn(t.objectStore('affiches'));
      t.oncomplete = () => ok(q && q.result); t.onerror = () => ko(t.error);
    }));
    return {
      tout: async () => { const [k, v] = await Promise.all([tx('readonly', (s) => s.getAllKeys()), tx('readonly', (s) => s.getAll())]); return Object.fromEntries(k.map((x, i) => [x, v[i]])); },
      mettre: (k, v) => tx('readwrite', (s) => s.put(v, k)),
      vider: () => tx('readwrite', (s) => s.clear()),
    };
  })();
  let affiches = {};
  // La page d'un film sur Letterboxd : son affiche et sa bande-annonce (identifiant YouTube, '' s'il n'y en a pas)
  const lus = new Map(); // une seule lecture par page et par visite
  const pageFilm = (f) => {
    if (!lus.has(f.lien)) lus.set(f.lien, relais(f.lien).then((page) => {
      const ld = page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      let affiche = null;
      try { affiche = JSON.parse(ld[1].replace(/\/\*\s*<!\[CDATA\[\s*\*\//, '').replace(/\/\*\s*\]\]>\s*\*\//, '')).image || null; } catch (e) { /* pas d'affiche */ }
      const yt = page.match(/youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=)([\w-]{11})/);
      return { affiche, bande: yt ? yt[1] : '' };
    }).catch((e) => { lus.delete(f.lien); throw e; }));
    return lus.get(f.lien).then((p) => {
      f.bande = p.bande; f.bandeQuand = Date.now();
      if (p.bande && !BANDES[titreRayon(f)]) BANDES[titreRayon(f)] = p.bande; // le bouton apparaît tout de suite
      return p;
    });
  };
  // Cherche l'affiche d'un film : celle du flux RSS, sinon celle de sa page Letterboxd
  const chercherAffiche = async (f) => {
    let url = f.affiche;
    if (!url) {
      if (!f.lien) return null;
      url = (await pageFilm(f)).affiche;
      if (!url) return null;
      f.affiche = url;
    }
    const img = await createImageBitmap(await relais(url, 'blob'));
    const c = document.createElement('canvas');
    c.width = 340; c.height = 510;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/webp', 0.86);
    await base.mettre(f.k, data);
    affiches[f.k] = data;
    return data;
  };
  // Les films qui n'ont encore aucune vraie image
  const sansAffiche = (fiches) => Object.values(fiches).filter((f) => {
    const connu = connus.get(f.k);
    return !affiches[f.k] && !(connu && AFFICHES[connu.titre]);
  });

  /* ---------- Les bandes-annonces ---------- */
  // Le titre d'un film dans le rayon (celui du catalogue s'il y est, en français)
  const titreRayon = (f) => (connus.get(f.k) || f).titre;
  const MOIS = 30 * 86400000;
  // Les films dont on ne connaît pas encore la bande-annonce (ceux sans bande-annonce sur Letterboxd sont revus chaque mois)
  const sansBande = (fiches) => Object.values(fiches).filter((f) => f.lien && !BANDES[titreRayon(f)]
    && (f.bande === undefined || (f.bande === '' && Date.now() - (f.bandeQuand || 0) > MOIS)));
  const poserBandes = (fiches) => Object.values(fiches).forEach((f) => { if (f.bande && !BANDES[titreRayon(f)]) BANDES[titreRayon(f)] = f.bande; });
  const chercherBandes = async (liste, suivi) => {
    let fait = 0, i = 0;
    const ouvrier = async () => {
      while (i < liste.length) {
        const f = liste[i++];
        try { await pageFilm(f); } catch (e) { if (e instanceof SansRelais) throw e; }
        fait++;
        if (fait % 10 === 0) sauve();
        suivi && suivi.avance && suivi.avance(fait, liste.length);
      }
    };
    await Promise.all([ouvrier(), ouvrier(), ouvrier()]);
  };

  const chercherAffiches = async (liste, suivi) => {
    let fait = 0, trouve = 0, i = 0;
    const ouvrier = async () => {
      while (i < liste.length) {
        const f = liste[i++];
        try { if (await chercherAffiche(f)) { trouve++; suivi && suivi.une && suivi.une(f); } } catch (e) { if (e instanceof SansRelais) throw e; }
        fait++;
        suivi && suivi.avance && suivi.avance(fait, liste.length);
      }
    };
    await Promise.all([ouvrier(), ouvrier(), ouvrier()]);
    return trouve;
  };

  /* ---------- Mémoire du navigateur ---------- */
  const CLE_V2 = 'videoclub.letterboxd.v2';
  localStorage.removeItem(CLE); // ancienne version de l'import
  const charge = () => { try { return JSON.parse(localStorage.getItem(CLE_V2)); } catch (e) { return null; } };
  const sauve = () => localStorage.setItem(CLE_V2, JSON.stringify(etat));
  // etat : { pseudo, fiches, source, synchro (date), quand (date de l'export) }
  let etat = charge() || { pseudo: '', fiches: {} };
  if (!etat.fiches) etat.fiches = {};
  const actif = () => Object.keys(etat.fiches).length > 0;

  const synchroRSS = async () => {
    const xml = await relais(`https://letterboxd.com/${etat.pseudo}/rss/`).catch((e) => {
      if (e.introuvable) throw new Error(`Aucun compte Letterboxd « ${etat.pseudo} ».`);
      throw e;
    });
    const n = fusionner(etat.fiches, lireRSS(xml));
    etat.synchro = Date.now();
    sauve();
    return n;
  };

  /* ---------- Le panneau ---------- */
  const $ = (s) => document.querySelector(s);
  const input = $('#lb-fichier'), pseudo = $('#lb-pseudo'), maj = $('#lb-actualiser'), reset = $('#lb-origine'), etatEl = $('#lb-etat'), barre = $('#lb-barre');
  const dire = (t, erreur) => { etatEl.textContent = t; etatEl.classList.toggle('erreur', !!erreur); };
  const progres = (fait, total) => { barre.hidden = !total || fait >= total; barre.firstElementChild.style.width = (total ? (100 * fait) / total : 0) + '%'; };
  const heure = (t) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const jour = (t) => new Date(t).toLocaleDateString('fr-FR');
  const resume = () => {
    if (!actif()) return dire('Tape ton pseudo Letterboxd et Actualiser, ou importe ton export (.zip) pour tout ton historique.');
    const n = Object.keys(etat.fiches).length, parts = [`${n} film${n > 1 ? 's' : ''}`];
    if (etat.source) parts.push(`export du ${jour(etat.quand)}`);
    if (etat.synchro && etat.pseudo) parts.push(`synchronisé avec ${etat.pseudo} à ${heure(etat.synchro)}`);
    dire(parts.join(' · ') + '.');
  };
  pseudo.value = etat.pseudo || '';
  reset.hidden = !actif();
  const lirePseudo = () => {
    const v = pseudo.value.trim().replace(/^@/, ''), m = v.match(/letterboxd\.com\/([^/?#]+)/i);
    return (m ? m[1] : v).toLowerCase();
  };
  const recharger = () => { location.hash = '#films'; location.reload(); };
  let occupe = false;

  // ↻ Actualiser : relit le flux RSS, cherche les affiches manquantes, puis reconstruit le magasin
  const actualiser = async () => {
    if (occupe) return;
    const p = lirePseudo();
    if (p && !/^[a-z0-9_]{2,30}$/.test(p)) return dire('Ce pseudo ne ressemble pas à un pseudo Letterboxd.', true);
    if (!p && !actif()) { pseudo.focus(); return dire('Tape ton pseudo Letterboxd (ou importe ton export .zip).', true); }
    occupe = maj.disabled = true;
    let change = 0;
    try {
      if (p !== etat.pseudo) { etat.pseudo = p; sauve(); }
      if (p) { dire('Lecture du flux Letterboxd…'); change += await synchroRSS(); }
      const manque = sansAffiche(etat.fiches);
      if (manque.length) {
        dire(`Affiches : 0 / ${manque.length}`);
        change += await chercherAffiches(manque, { avance: (f, t) => { dire(`Affiches : ${f} / ${t}`); progres(f, t); } });
        sauve();
      }
      if (change || reset.hidden) { dire('C’est à jour, on remplit les rayons…'); recharger(); }
      else { resume(); dire(etatEl.textContent.replace(/\.$/, '') + ' · rien de nouveau.'); }
    } catch (e) {
      dire(e instanceof SansRelais ? MSG_RELAIS : e.message || 'La synchronisation a échoué.', true);
    } finally { occupe = maj.disabled = false; progres(0, 0); }
  };
  maj.addEventListener('click', actualiser);
  pseudo.addEventListener('keydown', (e) => { if (e.key === 'Enter') actualiser(); });

  // Importer l'export : tout l'historique, puis le flux RSS par-dessus
  const importer = async (liste) => {
    const fichiers = [...liste].filter((f) => /\.(zip|csv)$/i.test(f.name));
    if (!fichiers.length) return dire('Il faut le .zip exporté par Letterboxd (ou ses fichiers .csv).', true);
    try {
      dire('Lecture de l’export…');
      const files = {};
      for (const fi of fichiers) {
        if (/\.zip$/i.test(fi.name)) Object.assign(files, await unzip(await fi.arrayBuffer()));
        else files[(fi.webkitRelativePath || fi.name).toLowerCase().replace(/\\/g, '/')] = await fi.text();
      }
      if (files['films.csv'] && !Object.keys(files).some((k) => k.endsWith('likes/films.csv'))) files['likes/films.csv'] = files['films.csv'];
      const fiches = depuisExport(files);
      // le pseudo est dans profile.csv
      const profil = Object.keys(files).find((k) => k.endsWith('profile.csv'));
      const nom = profil && (csv(files[profil])[0] || {}).Username;
      if (nom && !lirePseudo()) pseudo.value = nom.toLowerCase();
      etat.fiches = fiches; etat.source = fichiers.map((f) => f.name).join(', '); etat.quand = Date.now();
      sauve();
      reset.hidden = false;
      await actualiser();
    } catch (e) { dire(e.message || 'Impossible de lire ce fichier.', true); }
  };
  $('#lb-choisir').addEventListener('click', () => input.click());
  input.addEventListener('change', () => { importer(input.files); input.value = ''; });
  const zone = $('#lb-zone').closest('.panel');
  zone.addEventListener('dragover', (e) => { e.preventDefault(); $('#lb-zone').classList.add('survol'); });
  zone.addEventListener('dragleave', (e) => { if (!zone.contains(e.relatedTarget)) $('#lb-zone').classList.remove('survol'); });
  zone.addEventListener('drop', (e) => { e.preventDefault(); $('#lb-zone').classList.remove('survol'); importer(e.dataTransfer.files); });
  reset.addEventListener('click', async () => {
    localStorage.removeItem(CLE_V2);
    try { await base.vider(); } catch (e) { /* rien à vider */ }
    recharger();
  });

  /* ---------- Au chargement ---------- */
  // Comme letterboxd-stats : on relit le flux à chaque ouverture, puis on ouvre le magasin.
  const attendre = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms))]);
  const demarrer = async () => {
    // les autres scripts (affiches, jaquettes…) doivent être là avant la scène
    if (document.readyState === 'loading') await new Promise((ok) => document.addEventListener('DOMContentLoaded', ok, { once: true }));
    resume();
    try { affiches = await attendre(base.tout(), 1500) || {}; } catch (e) { affiches = {}; }
    if (etat.pseudo) {
      dire('Lecture du flux Letterboxd…');
      try { await attendre(synchroRSS(), 5000); } catch (e) { /* hors ligne ou sans relais : on garde ce qu'on a */ }
      resume();
    }
    if (actif()) {
      FILMS.splice(0, FILMS.length, ...versRayon(etat.fiches));
      FILMS.forEach((f) => { if (f.lb && affiches[f.lb]) AFFICHES[f.titre] = affiches[f.lb]; });
      poserBandes(etat.fiches);
    }
  };
  // La scène se construit avec le rayon à jour (et quoi qu'il arrive à l'import)
  const lancer = () => {
    const s = document.createElement('script');
    s.src = 'js/scene.js';
    s.onload = () => complete();
    document.body.append(s);
  };
  // Après l'ouverture : les affiches qui manquent arrivent sur les boîtes au fur et à mesure, puis les bandes-annonces
  const complete = async () => {
    if (!actif() || occupe) return;
    const manque = sansAffiche(etat.fiches);
    if (!manque.length && !sansBande(etat.fiches).length) return;
    occupe = true;
    try {
      if (manque.length) dire(`Affiches : 0 / ${manque.length}`);
      if (manque.length) await chercherAffiches(manque, {
        avance: (f, t) => { dire(`Affiches : ${f} / ${t}`); progres(f, t); },
        une: (fi) => {
          const item = FILMS.find((x) => x.lb === fi.k), img = new Image();
          if (!item) return;
          img.src = AFFICHES[item.titre] = affiches[fi.k];
          img.decode().then(() => { item.image = img; window.Scene && Scene.repeindre(); }).catch(() => {});
        },
      });
      sauve();
      const bandes = sansBande(etat.fiches);
      if (bandes.length) {
        dire(`Bandes-annonces : 0 / ${bandes.length}`);
        await chercherBandes(bandes, { avance: (f, t) => { dire(`Bandes-annonces : ${f} / ${t}`); progres(f, t); } });
        sauve();
      }
      resume();
    } catch (e) {
      sauve();
      resume();
      if (e instanceof SansRelais) dire(MSG_RELAIS, true);
    } finally { occupe = false; progres(0, 0); }
  };
  demarrer().catch(() => {}).finally(lancer);

  return { csv, unzip, lireRSS, depuisExport, versRayon };
})();
