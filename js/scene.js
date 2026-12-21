/* Le vidéoclub en 3D. Le défilement de la page promène la caméra :
   entrée > mur de films (en longueur) > comptoir > jeux. */
(() => {
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;

  /* ---------- Rangement : les films par note, les jeux par temps de jeu ---------- */
  const groups = [
    ['5 étoiles', (n) => n === 5], ['4½', (n) => n === 4.5], ['4 étoiles', (n) => n === 4], ['3½', (n) => n === 3.5],
    ['3 étoiles', (n) => n === 3], ['2½ et moins', (n) => n !== null && n < 3], ['À noter', (n) => n === null],
  ].map(([nom, test]) => ({ nom, items: FILMS.filter((f) => test(f.note)) })).filter((b) => b.items.length);

  const parHeures = [...JEUX].sort((a, b) => (b.heures || 0) - (a.heures || 0));
  parHeures.forEach((j, i) => { j.jeu = true; j.rang = i + 1; });
  const gameGroups = [['100 h et plus', 100, 1e9], ['50 à 100 h', 50, 100], ['30 à 50 h', 30, 50], ['Moins de 30 h', 0, 30]]
    .map(([nom, min, max]) => ({ nom, items: parHeures.filter((j) => (j.heures || 0) >= min && (j.heures || 0) < max) })).filter((b) => b.items.length);

  /* ---------- Listes HTML : clavier, lecteurs d'écran, et secours sans 3D ---------- */
  const describe = (it) => [
    it.titre, it.real && (it.lien ? 'fait par Hugo' : it.real), it.annee,
    it.note ? `${String(it.note).replace('.', ',')} étoiles sur 5` : it.heures ? `${Jaquettes.heuresTexte(it.heures)} de jeu` : it.lien ? '' : 'pas encore noté', it.coeur && 'coup de cœur', it.avis,
  ].filter(Boolean).join(', ');
  const api = {}; // rempli par la partie 3D
  const list = (sel, items) => items.forEach((it) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.textContent = describe(it);
    b.addEventListener('click', () => api.open && api.open(it));
    b.addEventListener('focus', () => api.reach && b.matches(':focus-visible') && api.reach(it));
    it.bouton = b;
    li.append(b); $(sel).append(li);
  });
  list('#liste-films', groups.flatMap((b) => b.items));
  list('#liste-maison', MAISON);
  list('#liste-jeux', parHeures);

  const canvas = $('#scene');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) { canvas.remove(); return; }
  root.classList.add('gl');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const MUR = '#17594f', MEUBLE = '#f3ead6', JAUNE = '#ffc61a', NOIR = '#17171a', NEON = '#ff4a3d';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0f2e2b');
  scene.environment = Matieres.reflections(renderer);
  scene.environmentIntensity = 0.62;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 120);
  const hemi = new THREE.HemisphereLight('#fff3e2', '#5a5050', 1.0);
  scene.add(camera, hemi);
  const sun = new THREE.DirectionalLight('#fff0d9', 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13, near: 1, far: 50 });
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 6;
  scene.add(sun, sun.target);

  /* La nuit : les plafonniers éteints, il reste les enseignes, la télé, le néon,
     et la lumière de la rue qui traverse la vitrine mouillée. */
  const glow = new THREE.PointLight('#ffb45e', 0, 26, 1); // les enseignes
  const lamp = new THREE.PointLight('#fff1dd', 0, 0, 0); // éclaire la boîte qu'on tient
  lamp.position.set(0.6, 0.8, 0.2); camera.add(lamp);
  const PANE = 5.2, street = new THREE.SpotLight('#9fb9e6', 0, 0, 0.74, 0.5, 0); // PANE : largeur d'une vitre
  scene.add(glow, street, street.target);
  const drops = Array.from({ length: 170 }, (_, i) => ({ x: (i * 0.6180339) % 1, y: (i * 0.7548776) % 1, s: 0.8 + ((i * 7) % 5) * 0.3, v: i % 4 ? 0 : 0.05 + (i % 7) * 0.02 }));
  const wet = document.createElement('canvas');
  wet.width = 1024; wet.height = 512;
  const wetCtx = wet.getContext('2d'), wetMap = new THREE.CanvasTexture(wet);
  wetMap.colorSpace = THREE.SRGBColorSpace;
  // Largeur couverte par le faisceau au niveau du mur, pour que le motif retombe sur lui-même
  const STREET_Z = 30, SPAN = 2 * Math.tan(0.74) * Math.hypot(STREET_Z, 7);
  const drawRain = (time) => {
    const g = wetCtx, W = wet.width, H = wet.height, p = (PANE / SPAN) * W;
    g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H);
    for (let k = -6; k <= 6; k++) {
      const x = W / 2 + (k - 0.5) * p + 5, w = p - 10;
      const s = g.createLinearGradient(0, H * 0.3, 0, H * 0.68);
      s.addColorStop(0, '#5d6f8f'); s.addColorStop(0.55, '#93a3bd'); s.addColorStop(1, '#c99a62');
      g.fillStyle = s; g.fillRect(x, H * 0.3, w, H * 0.38);
      g.save(); g.beginPath(); g.rect(x, H * 0.3, w, H * 0.38); g.clip();
      for (const d of drops) {
        const y = H * (0.28 + 0.42 * ((d.y + time * d.v) % 1)), X = x + d.x * w;
        g.fillStyle = 'rgba(8,12,22,.3)';
        if (d.v) g.fillRect(X - 0.5, y - 16, 1, 16);
        g.beginPath(); g.ellipse(X, y, d.s, d.s * 1.3, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(240,246,255,.75)'; g.fillRect(X - 0.6, y + d.s * 0.5, 1.4, 1.4);
      }
      g.restore();
    }
    wetMap.needsUpdate = true;
  };
  drawRain(0);
  street.map = wetMap;
  street.shadow.mapSize.set(512, 512);

  const mat = (color, roughness = 0.6, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const mesh = (geo, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
    if (m.userData.tile) Matieres.fitUV(geo, m.userData.tile, x, y, z);
    parent.add(o);
    return o;
  };
  const flat = (...a) => { const o = mesh(...a); o.castShadow = false; return o; };
  const block = (w, h, d, m, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
  const redraws = [], signs = [];
  const texture = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.paint = () => { draw(g, w, h); t.needsUpdate = true; };
    t.paint();
    return t;
  };
  const sign = (text, w, h, bg = JAUNE, ink = NOIR, k = 0.62, lit = 0) => {
    const t = texture(Math.round((w / h) * 128), 128, (g, W, H) => {
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      if (lit) { // deux tubes derrière le plastique, plus sombre vers les bords
        const s = g.createLinearGradient(0, 0, 0, H);
        [[0, 0.34], [0.28, 0], [0.5, 0.1], [0.72, 0], [1, 0.38]].forEach(([p, a]) => s.addColorStop(p, `rgba(120,50,0,${a})`));
        g.fillStyle = s; g.fillRect(0, 0, W, H);
        for (const [a, b] of [[0, H], [W, W - H]]) { const e = g.createLinearGradient(a, 0, b, 0); e.addColorStop(0, 'rgba(110,45,0,.45)'); e.addColorStop(1, 'rgba(110,45,0,0)'); g.fillStyle = e; g.fillRect(Math.min(a, b), 0, H, H); }
      }
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 ${H * k}px Archivo, Arial Black, sans-serif`;
      g.fillText(text, W / 2, H * 0.54, W * 0.9);
    });
    redraws.push(t);
    const m = mat('#ffffff', lit ? 0.28 : 0.5, { map: t, ...(lit && { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: lit }) });
    if (lit) signs.push(m);
    return m;
  };

  /* ---------- Les boîtes ---------- */
  const tapes = [];
  const VW = 1.05, VH = 1.9, VD = 0.27, CW = 1.24, CH = 1.5, CD = 0.26;
  const plastic = mat('#141416', 0.42, { roughnessMap: Matieres.smudge }), grey = mat('#8f8b82', 0.62, { bumpMap: Matieres.grit, bumpScale: 0.25 }), recess = mat('#4b4842', 0.7);
  const spineGeo = new THREE.PlaneGeometry(VD - 0.035, VH - 0.05), rand = Matieres.rng(90);
  const tapeGeo = new THREE.RoundedBoxGeometry(VW, VH, VD, 3, 0.022);
  const coverGeo = new THREE.PlaneGeometry(VW - 0.03, VH - 0.03);
  const cartGeo = (() => {
    const s = new THREE.Shape(), w = CW / 2, h = CH / 2;
    s.moveTo(-w, -h + 0.2); s.lineTo(-w + 0.1, -h + 0.2); s.lineTo(-w + 0.1, -h); s.lineTo(w - 0.1, -h); s.lineTo(w - 0.1, -h + 0.2); s.lineTo(w, -h + 0.2);
    s.lineTo(w, h - 0.18); s.quadraticCurveTo(w, h, w - 0.18, h); s.lineTo(-w + 0.18, h); s.quadraticCurveTo(-w, h, -w, h - 0.18);
    const g = new THREE.ExtrudeGeometry(s, { depth: CD - 0.04, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 8 });
    return g.translate(0, 0, -(CD - 0.04) / 2);
  })();
  // Étiquette carrée pour un dessin, haute pour une vraie jaquette
  const labelGeo = new THREE.PlaneGeometry(1.0, 1.0), tallGeo = new THREE.PlaneGeometry(0.9, 1.35), cartBackGeo = new THREE.PlaneGeometry(1.08, 1.22);

  // size : boîte agrandie (comptoir)
  const addTape = (item, x, base, z, size = 1) => {
    const g = new THREE.Group(), h = item.jeu ? CH : VH, d = item.jeu ? CD : VD;
    mesh(item.jeu ? cartGeo : tapeGeo, item.jeu ? grey : plastic, 0, 0, 0, g);
    const tall = item.jeu && AFFICHES[item.titre];
    const t = texture(...(tall ? [300, 450] : item.jeu ? [320, 320] : [256, 464]), (c, W, H) => Jaquettes.face(c, W, H, item));
    redraws.push(t);
    const cover = flat(tall ? tallGeo : item.jeu ? labelGeo : coverGeo, mat('#ffffff', 0.46, { map: t, roughnessMap: Matieres.smudge, bumpMap: Matieres.creases, bumpScale: item.jeu ? 0.4 : 1.6 }), 0, tall ? 0.02 : item.jeu ? 0.1 : 0, d / 2 + 0.002, g);
    if (item.jeu) flat(new THREE.PlaneGeometry(tall ? 0.95 : 1.05, tall ? 1.4 : 1.05), recess, 0, tall ? 0.02 : 0.1, d / 2 + 0.001, g);
    else { // la tranche, des deux côtés
      const st = texture(64, 464, (c, W, H) => Jaquettes.tranche(c, W, H, item));
      redraws.push(st);
      const sm = mat('#ffffff', 0.46, { map: st, roughnessMap: Matieres.smudge });
      for (const k of [-1, 1]) flat(spineGeo, sm, k * (VW / 2 + 0.002), 0, 0, g).rotation.y = (k * Math.PI) / 2;
    }
    g.position.set(x + (size > 1 ? 0 : (rand() - 0.5) * 0.07), base + (h * size) / 2, z + (size > 1 ? 0 : (rand() - 0.5) * 0.08));
    g.scale.setScalar(size);
    // Personne ne range des cassettes au millimètre près
    g.rotation.set(-0.06, (rand() - 0.5) * (size > 1 ? 0.2 : 0.13), size > 1 ? 0 : (rand() - 0.5) * 0.016);
    scene.add(g);
    const tape = { item, g, cover, tall, size, home: g.position.clone(), homeQ: g.quaternion.clone(), out: 0, h, w: item.jeu ? CW : VW, d };
    g.traverse((o) => { o.userData.tape = tape; });
    tapes.push(tape);
  };

  /* ---------- Les rayons ---------- */
  const laminate = Matieres.wood('#bf9a6c', '#80603f'), back = Matieres.slats(), edge = mat('#d9a21a', 0.3), kick = mat('#121214', 0.45, { roughnessMap: Matieres.smudge });
  const ROWS = 3, ROW_H = 2.2, BASE = 1.15, DEPTH = 0.75, TOP = BASE + ROWS * ROW_H;
  const rentedGeo = new THREE.PlaneGeometry(0.8, 0.3);
  const rented = sign('LOUÉ', 0.8, 0.3, '#fbf4e4', '#c4281c');
  const bay = (nom, items, x0, pitch) => {
    const cols = Math.ceil(items.length / ROWS), w = cols * pitch + 0.2, cx = x0 + w / 2;
    block(w, TOP, 0.06, laminate, cx, TOP / 2, 0.03);
    for (let r = 0; r < ROWS; r++) {
      const p = new THREE.PlaneGeometry(w - 0.1, ROW_H - 0.08), uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (w / 2.6));
      flat(p, back, cx, BASE + (r + 0.5) * ROW_H - 0.04, 0.066);
    }
    block(w, BASE - 0.1, DEPTH, laminate, cx, BASE / 2 + 0.05, DEPTH / 2);
    block(w, 0.12, DEPTH + 0.02, kick, cx, 0.06, DEPTH / 2);
    for (let r = 0; r <= ROWS; r++) {
      block(w, 0.08, DEPTH, laminate, cx, BASE + r * ROW_H - 0.04, DEPTH / 2);
      if (r < ROWS) block(w, 0.1, 0.03, edge, cx, BASE + r * ROW_H - 0.04, DEPTH + 0.015);
    }
    for (const x of [x0, x0 + w]) block(0.1, TOP + 0.02, DEPTH + 0.04, laminate, x, TOP / 2, DEPTH / 2 + 0.02);
    block(w, 0.75, 0.16, kick, cx, TOP + 0.42, DEPTH - 0.1);
    flat(new THREE.PlaneGeometry(w - 0.1, 0.65), sign(nom.toUpperCase(), w - 0.1, 0.65, JAUNE, NOIR, 0.62, 0.42), cx, TOP + 0.42, DEPTH - 0.015);
    for (let i = 0; i < cols * ROWS; i++) {
      // Les premiers de la liste vont sur l'étagère du haut
      const col = i % cols, row = ROWS - 1 - Math.floor(i / cols), x = x0 + 0.1 + (col + 0.5) * pitch, y = BASE + row * ROW_H;
      if (items[i]) addTape(items[i], x, y, 0.42);
      else flat(rentedGeo, rented, x, y + 0.17, 0.5);
    }
    return { x0, x1: x0 + w, w };
  };

  let x = 0;
  for (const b of groups) { Object.assign(b, bay(b.nom, b.items, x, 1.27)); x = b.x1; }
  const films = { x0: 0, x1: x };

  // Lettres peintes directement sur le comptoir
  const paint = (text, w, h) => {
    const t = texture(Math.round((w / h) * 160), 160, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#f6ead0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${H * 0.8}px Archivo, Arial Black, sans-serif`; g.fillText(text, W / 2, H * 0.54, W * 0.96); });
    redraws.push(t);
    return mat('#ffffff', 0.5, { map: t, transparent: true, depthWrite: false });
  };

  // Le comptoir de Hugo
  const counter = { cx: x + 4.6 };
  block(6, 2.5, 1.5, Matieres.laminate('#b3241a'), counter.cx, 1.25, 1);
  const steel = mat('#c9ccd0', 0.24, { metalness: 1 });
  block(6.32, 0.05, 1.82, steel, counter.cx, 2.49, 1);
  block(6.04, 0.22, 1.54, mat('#121214', 0.5), counter.cx, 0.11, 1);
  block(6.02, 0.04, 1.52, steel, counter.cx, 0.25, 1);
  block(6.3, 0.16, 1.8, laminate, counter.cx, 2.58, 1);
  flat(new THREE.PlaneGeometry(4.6, 0.8), paint('FAIT MAISON', 4.6, 0.8), counter.cx, 1.35, 1.752);
  addTape(MAISON[0], counter.cx - 1.05, 2.66, 1.15, 1.7);
  addTape(MAISON[1], counter.cx + 1.3, 2.66, 1.15, 1.6);

  // Une pile de retours et la sonnette
  ['#7c2a22', '#20303c', '#c9b98a', '#26262b'].forEach((c, i) => {
    const o = mesh(new THREE.RoundedBoxGeometry(1.05, 0.2, 0.6, 3, 0.02), mat(c, 0.42, { roughnessMap: Matieres.smudge }), counter.cx - 2.5 + (rand() - 0.5) * 0.1, 2.76 + i * 0.2, 1.0);
    o.rotation.y = (rand() - 0.5) * 0.3;
    flat(new THREE.PlaneGeometry(0.62, 0.11), mat('#efe7d2', 0.8), 0, 0, 0.301, o);
  });
  const brass = mat('#e0c070', 0.16, { metalness: 1 });
  mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.07, 40), mat('#151517', 0.4), counter.cx + 2.72, 2.695, 1.45);
  const bell = mesh(new THREE.SphereGeometry(0.23, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), brass, counter.cx + 2.72, 2.74, 1.45);
  const plunger = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 16), brass, counter.cx + 2.72, 3, 1.45);
  const bellZone = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.6, 0.75), new THREE.MeshBasicMaterial()); // zone à cliquer, plus large
  bellZone.position.set(counter.cx + 2.72, 2.9, 1.45); bellZone.visible = false; scene.add(bellZone);
  for (const o of [bell, plunger, bellZone]) o.userData.bell = true;

  // L'interrupteur, sur le mur derrière le comptoir
  const switchBox = new THREE.Group();
  switchBox.position.set(counter.cx + 3.15, 4.6, 0.04); scene.add(switchBox);
  mesh(new THREE.RoundedBoxGeometry(0.46, 0.66, 0.06, 3, 0.025), mat('#e9e2cf', 0.4), 0, 0, 0, switchBox);
  const rocker = mesh(new THREE.RoundedBoxGeometry(0.22, 0.36, 0.08, 3, 0.02), mat('#f7f2e4', 0.3), 0, 0, 0.04, switchBox);
  switchBox.traverse((o) => { o.userData.light = true; });

  const games = { x0: counter.cx + 4.6 };
  x = games.x0;
  for (const b of gameGroups) { Object.assign(b, bay(b.nom, b.items, x, 1.5)); x = b.x1; }
  games.x1 = x;

  /* ---------- Le magasin ---------- */
  const L = -24, R = games.x1 + 24, WALL_H = 13.6, ROOM = 46, CX = (L + R) / 2;
  mesh(new THREE.PlaneGeometry(R - L, WALL_H), Matieres.plaster(MUR), CX, WALL_H / 2, 0);
  block(R - L, 0.35, 0.08, Matieres.laminate('#d79f1c'), CX, 9.05, 0.04);
  block(R - L, 0.5, 0.07, kick, CX, 0.25, 0.035);
  // Pénombre le long du plafond et du sol
  const dusk = texture(4, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const s = g.createLinearGradient(0, 0, 0, H);
    [[0, 0.62], [0.16, 0.16], [0.4, 0], [0.72, 0.04], [1, 0.5]].forEach(([p, a]) => s.addColorStop(p, `rgba(6,10,9,${a})`));
    g.fillStyle = s; g.fillRect(0, 0, W, H);
  });
  flat(new THREE.PlaneGeometry(R - L, WALL_H), new THREE.MeshBasicMaterial({ map: dusk, transparent: true, depthWrite: false }), CX, WALL_H / 2, 0.02);
  mesh(new THREE.PlaneGeometry(R - L, ROOM), Matieres.carpet(), CX, 0, ROOM / 2).rotation.x = -Math.PI / 2;
  flat(new THREE.PlaneGeometry(R - L, ROOM), Matieres.ceiling(), CX, WALL_H, ROOM / 2).rotation.x = Math.PI / 2;
  // Luminaires : deux tubes derrière un diffuseur, dans un cadre en métal
  const diffuser = texture(256, 64, (g, W, H) => {
    g.fillStyle = '#b9ab8c'; g.fillRect(0, 0, W, H);
    for (const y of [0.3, 0.7]) { const s = g.createLinearGradient(0, H * (y - 0.24), 0, H * (y + 0.24)); s.addColorStop(0, 'rgba(255,248,228,0)'); s.addColorStop(0.5, '#fffaf0'); s.addColorStop(1, 'rgba(255,248,228,0)'); g.fillStyle = s; g.fillRect(6, H * (y - 0.24), W - 12, H * 0.48); }
    g.strokeStyle = 'rgba(90,80,60,.16)'; g.lineWidth = 1;
    for (let i = 0; i < W; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); }
  });
  const tube = new THREE.PlaneGeometry(4.1, 1.95), tubeMat = new THREE.MeshBasicMaterial({ map: diffuser, color: new THREE.Color(1.9, 1.8, 1.6) });
  const rim = new THREE.BoxGeometry(4.34, 0.1, 2.17), rimMat = mat('#b9b6ae', 0.4, { metalness: 0.6 });
  for (let px = L + 6; px < R; px += 6.5) for (let pz = 3; pz < ROOM; pz += 5) {
    const o = new THREE.Mesh(tube, tubeMat); o.position.set(px, WALL_H - 0.09, pz); o.rotation.x = Math.PI / 2;
    const f = new THREE.Mesh(rim, rimMat); f.position.set(px, WALL_H - 0.03, pz); scene.add(o, f);
  }

  /* ---------- L'enseigne au néon ---------- */
  const NX = 8.2, neon = new THREE.Group(), tubes = [];
  neon.position.set(NX, 11.2, 0.35);
  scene.add(neon);
  {
    const P = (fn) => { const p = new THREE.Path(); fn(p); return p; };
    const w = 0.78, h = 1.15, r = w, PI = Math.PI, GAP = 2.35;
    const strokes = [
      [P((p) => { p.moveTo(-w, -h); p.lineTo(-w, h); }), P((p) => { p.moveTo(w, -h); p.lineTo(w, h); }), P((p) => { p.moveTo(-w, 0); p.lineTo(w, 0); })],
      [P((p) => { p.moveTo(-w, h); p.lineTo(-w, -h + r); p.absarc(0, -h + r, r, PI, PI * 2, false); p.lineTo(w, h); })],
      [P((p) => { p.absarc(0, h - r, r, 0.35, PI, false); p.lineTo(-w, -h + r); p.absarc(0, -h + r, r, PI, PI * 2, false); p.lineTo(w, -0.05); p.lineTo(0.1, -0.05); })],
      [P((p) => { p.absarc(0, h - r, r, 0, PI, false); p.lineTo(-w, -h + r); p.absarc(0, -h + r, r, PI, PI * 2, false); p.lineTo(w, h - r); })],
    ];
    const bracket = mat('#1b1b1e', 0.4), white = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.1, 1.7) });
    strokes.forEach((paths, i) => {
      const ox = (i - 1.5) * GAP, m = new THREE.MeshBasicMaterial({ color: NEON });
      paths.forEach((p) => {
        const curve = new THREE.CatmullRomCurve3(p.getSpacedPoints(90).map((q) => new THREE.Vector3(q.x, q.y, 0)), false, 'centripetal');
        const o = new THREE.Mesh(new THREE.TubeGeometry(curve, 180, 0.1, 12), m);
        const core = new THREE.Mesh(new THREE.TubeGeometry(curve, 180, 0.045, 8), white);
        o.position.x = core.position.x = ox; core.position.z = 0.075;
        neon.add(o, core);
        tubes.push({ i, o, core });
      });
      for (const y of [-0.3, 0.3]) block(0.08, 0.08, 0.35, bracket, ox - w, y, -0.18, neon);
    });
    // Câble et transformateur
    const wire = new THREE.CatmullRomCurve3([[3.9, -1.1], [4.5, -1.35], [4.9, -0.7], [5.3, 0.4], [5.3, 2.4]].map(([a, b]) => new THREE.Vector3(a, b, -0.26)));
    mesh(new THREE.TubeGeometry(wire, 50, 0.03, 8), bracket, 0, 0, 0, neon);
    block(0.85, 0.5, 0.24, bracket, 5.3, 0.35, -0.2, neon);
    // Halo sur le mur
    const halo = texture(1024, 512, (g, W, H) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.filter = 'blur(26px)'; g.strokeStyle = NEON; g.lineWidth = 30; g.lineCap = 'round';
      const s = W / 14;
      strokes.forEach((paths, i) => paths.forEach((p) => {
        g.beginPath();
        p.getSpacedPoints(60).forEach((q, k) => { const X = W / 2 + ((i - 1.5) * GAP + q.x) * s, Y = H / 2 - q.y * s; k ? g.lineTo(X, Y) : g.moveTo(X, Y); });
        g.stroke(); g.stroke();
      }));
      g.filter = 'none';
    });
    neon.halo = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: halo, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    neon.halo.position.z = -0.25;
    neon.light = new THREE.PointLight(NEON, 0, 14, 1.4);
    neon.light.position.set(0, 0.2, 1.7);
    neon.add(neon.halo, neon.light);
  }

  /* ---------- La télé ---------- */
  const tv = new THREE.Group();
  tv.position.set(-2.3, 0, 1.2); tv.rotation.y = 0.22;
  scene.add(tv);
  block(2.5, 2.9, 1.4, Matieres.wood('#6d452a', '#38200f', 0.45), 0, 1.45, 0, tv);
  block(2.2, 0.72, 0.02, mat('#0b0908', 0.9), 0, 2.3, 0.701, tv);
  block(1.9, 0.42, 0.1, mat('#1a1a1d', 0.35), 0, 2.17, 0.74, tv); // magnétoscope
  block(0.95, 0.13, 0.02, mat('#060607', 0.2), -0.3, 2.22, 0.795, tv);
  const clock = texture(128, 48, (g, W, H) => { g.fillStyle = '#04100b'; g.fillRect(0, 0, W, H); g.fillStyle = '#4dffb0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 36px Consolas, monospace'; g.fillText('12:00', W / 2, H / 2 + 2); });
  flat(new THREE.PlaneGeometry(0.4, 0.15), new THREE.MeshBasicMaterial({ map: clock }), 0.62, 2.2, 0.796, tv);
  mesh(new THREE.RoundedBoxGeometry(2.6, 2.1, 1.5, 4, 0.12), mat('#1c1b1c', 0.55, { bumpMap: Matieres.grit, bumpScale: 0.8 }), 0, 3.95, 0, tv);
  mesh(new THREE.RoundedBoxGeometry(2.3, 1.72, 0.1, 4, 0.05), mat('#0a0a0b', 0.25), 0, 4.0, 0.74, tv);
  for (let i = 0; i < 3; i++) { const b = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 20), mat('#5c5a56', 0.4), 0.7 + i * 0.16, 3.02, 0.77, tv); b.rotation.x = Math.PI / 2; }
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.2) })); led.position.set(-1.05, 3.02, 0.762); tv.add(led);
  let channel = 0, tvMode = null; // tvMode : une bande-annonce est en cours
  const screen = texture(320, 240, () => {});
  const sctx = screen.image.getContext('2d');
  const two = (n) => String(Math.floor(n) % 60).padStart(2, '0');
  const drawTv = (time) => {
    const g = sctx, W = 320, H = 240, c = channel % 3;
    if (tvMode) {
      g.fillStyle = '#1f35c9'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 30px Archivo, Arial, sans-serif';
      g.fillText(tvMode.stage > 1 ? tvMode.t.item.titre.toUpperCase() : 'INSÉREZ LA CASSETTE', W / 2, 130, 280);
      g.textAlign = 'left'; g.font = '700 20px Archivo, Arial, sans-serif';
      g.fillText(tvMode.stage > 1 ? 'LECTURE' : 'ARRÊT', 18, 34);
    } else if (c === 0) {
      g.fillStyle = '#1f35c9'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.textAlign = 'center';
      g.font = '800 38px Archivo, Arial, sans-serif';
      g.fillText('SOYEZ SYMPA,', W / 2, 108, 290); g.fillText('REMBOBINEZ', W / 2, 152, 290);
      g.textAlign = 'left'; g.font = '700 20px Archivo, Arial, sans-serif';
      g.fillText('LECTURE', 18, 34); g.fillText(`00:${two(time / 60)}:${two(time)}`, 18, 222);
    } else if (c === 1) ['#eee', '#f2d21f', '#38c8d8', '#3abf4a', '#d84ac0', '#d8352a', '#2a48d8'].forEach((k, i) => { g.fillStyle = k; g.fillRect((i * W) / 7, 0, W / 7 + 1, H); });
    else for (let y = 0; y < H; y += 6) for (let i = 0; i < W; i += 6) { const v = (Math.random() * 190) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i, y, 6, 6); }
    // Balayage et coins sombres du tube cathodique
    g.fillStyle = 'rgba(0,0,0,.24)';
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    const roll = (time * 55) % (H + 80) - 80;
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, roll, W, 46);
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, W * 0.62);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.72)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    screen.needsUpdate = true;
  };
  const bulge = new THREE.PlaneGeometry(2.02, 1.5, 24, 18);
  for (let i = 0, p = bulge.attributes.position; i < p.count; i++) p.setZ(i, -0.06 * (p.getX(i) ** 2 + p.getY(i) ** 2));
  bulge.computeVertexNormals();
  flat(bulge, new THREE.MeshBasicMaterial({ map: screen, color: new THREE.Color(1.35, 1.35, 1.45) }), 0, 4.0, 0.875, tv);
  flat(bulge, mat('#000000', 0.3, { transparent: true, opacity: 0.16, depthWrite: false }), 0, 4.0, 0.88, tv).receiveShadow = false;
  const tvGlow = new THREE.PointLight('#6f86ff', 9, 7, 1.6);
  tvGlow.position.set(0, 3.9, 1.8); tv.add(tvGlow);

  /* ---------- Affiches encadrées ---------- */
  const frames = [];
  const hang = (titre, x) => {
    block(2.62, 3.82, 0.1, mat('#151517', 0.3, { metalness: 0.4 }), x, 5.35, 0.06);
    const m = mat('#d8d0c0', 0.4, { roughnessMap: Matieres.smudge });
    flat(new THREE.PlaneGeometry(2.4, 3.6), m, x, 5.35, 0.112);
    frames.push([titre, m]);
  };
  [['Pulp Fiction', -6.1], ['Alien', -9.4], ['Psychose', -12.7], ['The Dark Knight', games.x1 + 2.5], ['Seven', games.x1 + 5.8], ['Fight Club', games.x1 + 9.1]].forEach(([t, x]) => hang(t, x));
  tv.traverse((o) => { o.userData.tv = true; });

  /* ---------- Halo autour des lumières, sur les machines qui suivent ---------- */
  let composer = null, slow = 0, quality = 2;
  if (innerWidth > 900 && renderer.capabilities.isWebGL2) {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new THREE.EffectComposer(renderer, target);
    composer.addPass(new THREE.RenderPass(scene, camera));
    composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(512, 512), 0.34, 0.75, 1.02));
    composer.addPass(new THREE.OutputPass());
  }

  /* ---------- Cadrage et promenade ---------- */
  const { clamp, lerp, degToRad } = THREE.MathUtils;
  const TAN = Math.tan(degToRad(35 / 2));
  let BAR = 60; // place prise en haut : la barre, et sur petit écran les réglages dessous
  let W = 1, H = 1, keys = [];
  // Cadre une zone du mur entre la barre du haut et le panneau du bas
  const frameOn = (cx, cy, w, h, panel) => {
    const view = Math.max((h * H) / (H - BAR - panel), (w * H) / W); // hauteur visible au niveau du mur
    return { x: cx, y: cy - (view * (panel - BAR)) / (2 * H), z: view / 2 / TAN + DEPTH, width: (view * W) / H };
  };
  const top = (s) => $(s).offsetTop;
  const resize = () => {
    W = root.clientWidth; H = canvas.clientHeight;
    BAR = W < 900 ? 104 : 60;
    const ratio = Math.min(devicePixelRatio, quality);
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    if (composer) { composer.setPixelRatio(ratio); composer.setSize(W, H); }
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const panel = (s) => $(s + ' .panel').offsetHeight + 28;
    const wide = W / H > 1.1;
    const hero = frameOn(NX, wide ? 7.4 : 7.2, wide ? 15 : 10.4, wide ? 11 : 12.4, panel('#accueil') * (wide ? 0.75 : 1));
    // Les murs sont longs : leur section s'étire pour qu'on les longe à vitesse naturelle
    const along = (sel, wall) => {
      // Tout le mur tient à l'écran : pas besoin des raccourcis
      const tabs = $(sel + ' .rayons');
      tabs.hidden = false;
      tabs.hidden = frameOn(0, 4.75, 4, 8.2, panel(sel)).width >= wall.x1 - wall.x0;
      const f = frameOn(0, 4.75, 4, 8.2, panel(sel)), mid = (wall.x0 + wall.x1) / 2;
      const a = { ...f, x: Math.min(wall.x0 + f.width / 2 - 0.5, mid) }, b = { ...f, x: Math.max(wall.x1 - f.width / 2 + 0.5, mid) };
      const walk = ((b.x - a.x) / f.width) * Math.min(W, 900) * 1.1;
      $(sel).style.height = H + walk + 'px';
      return { a, b, walk };
    };
    const f = along('#films', films), j = along('#jeux', games);
    const m = frameOn(counter.cx, 3.35, 6.8, 7.6, panel('#maison'));
    keys = [[0, hero], [top('#films'), f.a], [top('#films') + f.walk, f.b], [top('#maison'), m], [top('#jeux'), j.a], [top('#jeux') + j.walk, j.b]];
  };
  const pose = (y) => {
    let i = 0;
    while (i < keys.length - 2 && y >= keys[i + 1][0]) i++;
    const [y0, a] = keys[i], [y1, b] = keys[i + 1];
    let t = clamp((y - y0) / (y1 - y0 || 1), 0, 1);
    if (i !== 1 && i !== 4) t = t * t * (3 - 2 * t);
    return [lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t) + (i === 2 || i === 3 ? Math.sin(t * Math.PI) * 2.5 : 0)];
  };
  // Le rayon « en cours » glisse du bord gauche (début du mur) au bord droit (fin du mur)
  // k : 1 pour le mur de films, 4 pour celui des jeux (voir keys)
  const scrollToBay = (b, wall, k) => keys[k][0] + ((b.x0 + b.w / 2 - wall.x0) / (wall.x1 - wall.x0)) * (keys[k + 1][0] - keys[k][0]);
  const scrollFor = (px, k) => { // défilement qui met l'abscisse px au centre de l'écran
    const [y0, a] = keys[k], [y1, b] = keys[k + 1];
    return y0 + clamp((px - a.x) / (b.x - a.x || 1), 0, 1) * (y1 - y0);
  };

  // Raccourcis vers les rayons, dans les panneaux
  const aisles = [[groups, films, 1, '#rayons'], [gameGroups, games, 4, '#rayons-jeux']];
  aisles.forEach(([bays, wall, k, sel]) => bays.forEach((b) => {
    b.btn = document.createElement('button');
    b.btn.type = 'button'; b.btn.textContent = b.nom;
    b.btn.addEventListener('click', () => scrollTo({ top: scrollToBay(b, wall, k), behavior: calm.matches ? 'auto' : 'smooth' }));
    $(sel).append(b.btn);
  }));
  addEventListener('load', () => resize());

  /* ---------- Prendre une boîte ---------- */
  const viewer = $('#visionneuse'), link = $('#lien');
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: '#0b1a1c', transparent: true, opacity: 0, depthWrite: false }));
  veil.renderOrder = 5; veil.visible = false;
  camera.add(veil);
  let held = null, side = 1, spin = 0, openedAt = 0, opener = null, hover = null, pointing = false;
  const tapeOf = (item) => tapes.find((t) => t.item === item);
  const flip = () => { side = side ? 0 : 1; Son.jouer('retourner'); };
  const trailer = $('#bande'), youtube = $('#youtube'), glass = $('#ecran'), turn = $('#retourner'), shelve = $('#ranger');
  const online = /^https?:$/.test(location.protocol); // YouTube refuse d'être intégré à une page ouverte depuis le disque
  const close = (refocus = true) => {
    if (!held && !tvMode) return;
    if (tvMode) { // éjecter : la cassette ressort et retourne en rayon
      tvMode.t.g.visible = tvMode.t.away = true;
      Son.jouer('ejecter');
      tvMode = null; glass.hidden = true; glass.replaceChildren(); drawTv(performance.now() / 1000);
    } else Son.jouer('ranger');
    held = null; viewer.hidden = true; $('#annonce').textContent = '';
    if (refocus && opener) opener.focus({ preventScroll: true });
  };
  api.reach = (item) => { // au clavier : on amène la boîte à l'écran
    if (held || tvMode) return;
    hover = tapeOf(item);
    scrollTo({ top: MAISON.includes(item) ? top('#maison') : scrollFor(hover.home.x, item.jeu ? 4 : 1), behavior: 'auto' });
  };
  api.open = (item) => {
    const t = tapeOf(item);
    if (held === t) return flip();
    close(false);
    if (!t.back) {
      const tex = texture(...(item.jeu ? [640, 723] : [620, 1130]), (g, w, h) => Jaquettes.dos(g, w, h, item));
      t.back = flat(item.jeu ? cartBackGeo : coverGeo, mat('#ffffff', 0.5, { map: tex }), 0, 0, -t.d / 2 - 0.002, t.g);
      t.back.rotation.y = Math.PI;
      t.back.userData.tape = t;
      // Jaquette redessinée en grand, pour rester nette de près
      const big = texture(...(t.tall ? [700, 1050] : item.jeu ? [720, 720] : [620, 1124]), (g, w, h) => Jaquettes.face(g, w, h, item));
      t.cover.material.map.dispose();
      t.cover.material.map = big;
    }
    held = t; hover = null; side = 1; spin = 0; openedAt = scrollY;
    opener = document.activeElement === item.bouton ? item.bouton : null;
    viewer.hidden = false;
    Son.jouer('prendre');
    turn.hidden = false; youtube.hidden = true; shelve.textContent = 'Remettre en rayon';
    const id = BANDES[item.titre];
    trailer.hidden = !id || !!item.jeu;
    if (id) trailer.href = youtube.href = 'https://www.youtube.com/watch?v=' + id;
    $('#annonce').textContent = describe(item);
    link.hidden = !item.lien;
    if (item.lien) link.href = item.lien;
    if (opener) $('#retourner').focus();
  };
  trailer.addEventListener('click', (e) => {
    if (!online || e.ctrlKey || e.metaKey || e.shiftKey) return; // le lien s'ouvre normalement
    e.preventDefault();
    tvMode = { t: held, stage: 0, at: performance.now() };
    held = null;
    turn.hidden = trailer.hidden = true; youtube.hidden = false; shelve.textContent = 'Éjecter';
    shelve.focus({ preventScroll: true });
    $('#annonce').textContent = 'Bande-annonce de ' + tvMode.t.item.titre;
    drawTv(performance.now() / 1000);
  });
  const roll = () => { // lance la vidéo dans l'écran de la télé
    const v = document.createElement('iframe');
    v.src = 'https://www.youtube-nocookie.com/embed/' + BANDES[tvMode.t.item.titre] + '?autoplay=1&playsinline=1&rel=0&hl=fr';
    v.title = 'Bande-annonce de ' + tvMode.t.item.titre;
    v.allow = 'autoplay; encrypted-media; fullscreen'; v.allowFullscreen = true;
    v.referrerPolicy = 'strict-origin-when-cross-origin';
    glass.replaceChildren(v); glass.hidden = false;
  };

  /* ---------- Lumière et son ---------- */
  let night = 0, dark = 0, rung = -1e9, rainAt = 0, soundAt = 0; // night : voulu, dark : en cours
  const lightBtn = $('#lumiere'), soundBtn = $('#son');
  $('.reglages').hidden = false;
  const toggleLight = () => {
    night = night ? 0 : 1;
    lightBtn.textContent = night ? 'Allumer la lumière' : 'Éteindre la lumière';
    rocker.rotation.x = night ? 0.2 : -0.2;
    Son.jouer('interrupteur');
  };
  rocker.rotation.x = -0.2;
  lightBtn.addEventListener('click', toggleLight);
  soundBtn.addEventListener('click', () => { soundBtn.textContent = Son.basculer() ? 'Couper le son' : 'Mettre le son'; soundAt = 0; });
  const DAY_SKY = new THREE.Color('#0f2e2b'), NIGHT_SKY = new THREE.Color('#05080c');
  const applyLight = () => {
    const d = dark, day = 1 - d;
    hemi.intensity = lerp(1.0, 0.1, d);
    sun.intensity = 2.2 * day;
    scene.environmentIntensity = lerp(0.62, 0.07, d);
    scene.background.lerpColors(DAY_SKY, NIGHT_SKY, d);
    tubeMat.color.setRGB(1.9, 1.8, 1.6).multiplyScalar(lerp(1, 0.035, d));
    signs.forEach((m) => { m.emissiveIntensity = lerp(0.42, 0.52, d); });
    glow.intensity = 9 * d; street.intensity = 2.4 * d;
  };

  turn.addEventListener('click', flip);
  shelve.addEventListener('click', () => close());
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  addEventListener('scroll', () => { if ((held || tvMode) && Math.abs(scrollY - openedAt) > 120) close(false); }, { passive: true });

  /* ---------- Souris et doigt ---------- */
  const mouse = new THREE.Vector2(), ray = new THREE.Raycaster();
  const toScreen = (e) => new THREE.Vector2((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2);
  const onUi = (e) => e.target.closest && e.target.closest('a, button, .panel, .nav');
  const pick = (e) => {
    ray.setFromCamera(toScreen(e), camera);
    const hit = ray.intersectObjects([...tapes.map((t) => t.g), tv, bell, plunger, bellZone, switchBox])[0];
    return hit ? hit.object.userData : {};
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointing = true;
    mouse.copy(toScreen(e));
    const ui = onUi(e), u = ui ? {} : pick(e);
    hover = held || tvMode ? null : u.tape || null;
    document.body.style.cursor = !ui && !tvMode && (u.tape || u.tv || u.bell || u.light || held) ? 'pointer' : '';
  });
  addEventListener('click', (e) => {
    if (onUi(e)) return;
    if (tvMode) return;
    const u = pick(e);
    if (held) return u.tape === held ? flip() : close();
    if (u.tape) api.open(u.tape.item);
    else if (u.tv) { channel++; Son.jouer('chaine'); drawTv(performance.now() / 1000); }
    else if (u.bell) { rung = performance.now(); Son.jouer('sonnette'); }
    else if (u.light) toggleLight();
  });

  /* ---------- Animation ---------- */
  const look = new THREE.Vector2(), target = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion(), yaw = new THREE.Quaternion();
  const start = performance.now();
  // Face à la télé : d'abord l'écran et le magnétoscope, puis l'écran seul
  let tvK = 0, zoomK = 0, shown = -1;
  const here = new THREE.Vector3(), tvPos = new THREE.Vector3(), corner = new THREE.Vector3();
  const tvPose = () => {
    const bar = viewer.offsetHeight + 12, f = (cy, w, h) => {
      const view = Math.max((h * H) / (H - BAR - bar), (w * H) / W);
      return [cy - (view * (bar - BAR)) / (2 * H), 0.83 + view / 2 / TAN];
    };
    const a = f(3.25, 3, 4.3), b = f(4, 2.2, 1.75);
    return tv.localToWorld(tvPos.set(0, lerp(a[0], b[0], zoomK), lerp(a[1], b[1], zoomK)));
  };
  const placeGlass = () => {
    const at = (x, y) => { tv.localToWorld(corner.set(x, y, 0.83)).project(camera); return [((corner.x + 1) / 2) * W, ((1 - corner.y) / 2) * H]; };
    const [x0, y0] = at(-1.01, 4.75), [x1, y1] = at(1.01, 3.25);
    Object.assign(glass.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
  };
  let last = start, tvAt = 0;
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.1), still = calm.matches;
    last = now;
    const ease = (k) => (still ? 1 : 1 - Math.exp(-k * dt));
    let motion = 0;

    if (pointing && !still) look.lerp(mouse, ease(4));
    tvK += ((tvMode ? 1 : 0) - tvK) * ease(3.2);
    zoomK += ((tvMode && tvMode.stage > 1 ? 1 : 0) - zoomK) * ease(3.2);
    if (tvMode && tvK > 0.9995) tvK = 1;
    if (tvMode && zoomK > 0.9995) zoomK = 1;
    camera.position.set(...pose(scrollY));
    camera.position.x += look.x * 0.35; camera.position.y += look.y * 0.15;
    camera.rotation.set(look.y * 0.012, -look.x * 0.025, 0);
    if (tvK > 0.001) { camera.position.lerp(tvPose(), tvK); camera.quaternion.slerp(tv.quaternion, tvK); }
    camera.updateMatrixWorld();
    const cx = camera.position.x;
    sun.position.set(cx - 3.5, 19, 15); sun.target.position.set(cx, 3.5, 0);

    // Le néon s'allume lettre par lettre
    const hum = still ? 1 : 1 + Math.sin(now * 0.021) * 0.02 + Math.sin(now * 0.0017) * 0.03; // léger grésillement
    const lit = still ? 9 : (now - start) / 260 - 1;
    tubes.forEach(({ i, o, core }) => { const on = lit > i; o.material.color.set(on ? NEON : '#3c2020').multiplyScalar(on ? 2.1 * hum : 1); core.visible = on; });
    // Les plafonniers : baissés pendant une bande-annonce, éteints la nuit
    const wanted = Math.max(night, tvMode && tvMode.stage > 1 ? 0.6 : 0);
    dark += (wanted - dark) * ease(wanted > dark ? 7 : 3.5);
    if (Math.abs(wanted - dark) < 0.002) dark = wanted;
    if (dark !== shown) { shown = dark; applyLight(); }
    if (dark > 0) {
      glow.position.set(cx, 8.6, 7.5);
      const px = Math.round(cx / PANE) * PANE; // avance d'une vitre à la fois : le motif ne bouge pas
      street.position.set(px - 4, 12, STREET_Z); street.target.position.set(px, 5, 0);
      if (!still && now - rainAt > 80) { rainAt = now; drawRain(now / 1000); }
    }
    lamp.intensity += ((held ? 1.5 * dark : 0) - lamp.intensity) * ease(8);
    plunger.position.y = 3 - 0.045 * Math.max(0, 1 - (now - rung) / 160);
    if (Son.actif && now - soundAt > 200) {
      soundAt = now;
      const near = (px, reach) => Math.max(0, 1 - Math.abs(cx - px) / reach) ** 2, quiet = tvMode && tvMode.stage > 1 ? 0.12 : 1;
      Son.ambiance({ salle: 0.3 * quiet, tubes: 0.05 * (1 - dark) * quiet, neon: 0.13 * near(NX, 16) * quiet, pluie: 0.32 * night * quiet, tele: 0.1 * near(-2.3, 9) * quiet });
    }
    neon.halo.material.opacity = clamp(lit / 4, 0, 1) * lerp(0.5, 0.75, dark) * hum;
    neon.light.intensity = clamp(lit / 4, 0, 1) * lerp(26, 17, dark) * hum;

    if (now - tvAt > 120 && (!still || !tvAt) && cx < 24) { tvAt = now; drawTv(now / 1000); }

    spin += ((side ? Math.PI : 0) - spin) * ease(9);
    if (tvMode) { // la cassette va jusqu'au magnétoscope, puis y entre
      const { t } = tvMode, since = now - tvMode.at, g = t.g;
      if (tvMode.stage < 2) {
        tv.localToWorld(target.set(-0.3, 2.22, tvMode.stage ? -0.25 : 2.3));
        q.copy(tv.quaternion).multiply(yaw.setFromAxisAngle(here.set(1, 0, 0), -Math.PI / 2 + (tvMode.stage ? 0 : 0.5)));
        g.position.lerp(target, ease(tvMode.stage ? 5 : 4.5)); g.quaternion.slerp(q, ease(7));
        g.scale.lerp(here.set(0.84, 0.84, 0.42), ease(5));
        const left = g.position.distanceTo(target);
        if (tvMode.stage === 0 && left < 0.12 && tvK > 0.97) { tvMode.stage = 1; tvMode.at = now; Son.jouer('inserer'); }
        else if (tvMode.stage === 1 && left < 0.25 && (still || since > 900)) { tvMode.stage = 2; tvMode.at = now; g.visible = false; t.away = true; drawTv(now / 1000); }
      } else if (tvMode.stage === 2 && zoomK > 0.995 && (still || since > 1100)) { tvMode.stage = 3; roll(); }
      if (tvMode.stage === 3) placeGlass();
      motion += 1 - zoomK;
    }
    for (const t of tapes) {
      if (tvMode && t === tvMode.t) continue;
      if (t === held) {
        const bar = viewer.offsetHeight + 16, free = (H - BAR - bar) / H;
        const d = Math.max((t.h * t.size) / (2 * TAN * free * 0.94), (t.w * t.size) / (2 * TAN * camera.aspect * 0.8));
        target.set(0, (TAN * d * (bar - BAR)) / H, -d).applyMatrix4(camera.matrixWorld);
        veil.position.z = -d - t.h * t.size * 0.75;
        yaw.setFromAxisAngle(Y, spin + look.x * 0.28);
        q.copy(camera.quaternion).multiply(yaw);
        t.g.position.lerp(target, ease(8)); t.g.quaternion.slerp(q, ease(12));
        motion += t.g.position.distanceTo(target) + Math.abs(spin - (side ? Math.PI : 0));
        t.away = true;
        continue;
      }
      const to = t === hover ? 1 : 0;
      if (!t.away && Math.abs(t.out - to) < 0.001) continue;
      t.out += (to - t.out) * ease(12);
      target.copy(t.home); target.z += t.out * 0.45; target.y += t.out * 0.06;
      yaw.setFromAxisAngle(Y, -t.out * 0.3);
      q.copy(t.homeQ).multiply(yaw);
      if (t.away) {
        t.g.position.lerp(target, ease(9)); t.g.quaternion.slerp(q, ease(9)); t.g.scale.lerp(here.setScalar(t.size), ease(9));
        const left = t.g.position.distanceTo(target);
        motion += left;
        if (left < 0.004) { t.away = false; t.g.scale.setScalar(t.size); }
      } else { t.g.position.copy(target); t.g.quaternion.copy(q); motion += Math.abs(t.out - to); }
    }
    const v = veil.material;
    v.opacity += ((held ? 0.78 : 0) - v.opacity) * ease(8);
    veil.visible = v.opacity > 0.01;

    // Rayon en cours, surligné dans le panneau
    aisles.forEach(([bays, wall, k]) => {
      const seen = wall.x0 + clamp((scrollY - keys[k][0]) / (keys[k + 1][0] - keys[k][0] || 1), 0, 0.999) * (wall.x1 - wall.x0);
      bays.forEach((b) => b.btn.toggleAttribute('data-ici', seen >= b.x0 && seen < b.x1));
    });

    if (composer) composer.render(); else renderer.render(scene, camera);
    // Si l'image saccade, on allège : moins de pixels, puis plus de halo
    slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && (quality > 1 || composer)) {
      slow = 0;
      if (quality > 1 && devicePixelRatio > 1) quality = 1; else { quality = 1; composer = null; }
      resize();
    }
    root.dataset.tele = tvMode ? tvMode.stage : '';
    root.dataset.mouvement = motion > 0.02 || dark !== wanted || lit < 5 ? 'oui' : 'non';
  };

  resize();
  addEventListener('resize', resize);
  const posters = [...FILMS, ...JEUX].filter((f) => AFFICHES[f.titre]).map((f) => {
    const img = new Image();
    img.src = AFFICHES[f.titre];
    return img.decode().then(() => { f.image = img; }).catch(() => {});
  });
  Promise.all([document.fonts.load('900 60px Archivo').catch(() => {}), ...posters]).then(() => { redraws.forEach((t) => t.paint());
    frames.forEach(([titre, m]) => {
      const f = FILMS.find((i) => i.titre === titre);
      if (!f || !f.image) return;
      m.map = texture(420, 630, (g, w, h) => { g.imageSmoothingQuality = 'high'; g.drawImage(f.image, 0, 0, w, h); });
      m.color.set('#ffffff'); m.needsUpdate = true;
    }); resize(); root.dataset.affiches = [...FILMS, ...JEUX].filter((f) => f.image).length; });
  // Pour letterboxd.js : une affiche arrivée après l'ouverture vient se poser sur sa boîte
  window.Scene = { repeindre: () => redraws.forEach((t) => t.paint()) };
  renderer.setAnimationLoop(frame);
})();
