/* Dessin des jaquettes. Chaque motif se dessine dans un carré de -1 à 1 :
   a = couleur du dessin, b = couleur du détail, f = couleur du fond. */
const Jaquettes = (() => {
  const PI = Math.PI, TAU = PI * 2;

  // Petits outils de dessin
  const tools = (g) => {
    const t = {
      disc(x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); },
      ring(x, y, r, w, c) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); },
      poly(p, c) { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); },
      line(p, w, c, cap = 'round') { g.strokeStyle = c; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); },
      box(x, y, w, h, c, r = 0) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); },
      path(d, c) { g.fillStyle = c; g.fill(new Path2D(d)); },
      turn(a, fn) { g.save(); g.rotate(a); fn(); g.restore(); },
      times(n, fn) { for (let i = 0; i < n; i++) fn(i, (i / n) * TAU); },
      star(x, y, r, c, n = 5, k = 0.42) {
        t.poly(Array.from({ length: n * 2 }, (_, i) => { const q = i % 2 ? r * k : r, a = -PI / 2 + (i * PI) / n; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), c);
      },
    };
    return t;
  };

  const MOTIFS = {
    sept: (t, a, b) => { t.line([[-0.6, -0.75], [0.6, -0.75], [-0.1, 0.85]], 0.3, a, 'butt'); t.line([[-0.75, 0.15], [0.75, -0.05]], 0.09, b); },
    pluie: (t, a, b) => { t.times(26, (i) => { const x = ((i * 0.37) % 2) - 1, y = ((i * 0.61) % 2) - 1; t.line([[x, y], [x - 0.08, y + 0.3]], 0.025, a); }); t.disc(0, -0.2, 0.15, b); t.line([[0, 0], [0, 0.45]], 0.24, b); t.line([[-0.7, -0.3], [0, 0.05], [0.7, -0.3]], 0.11, b); t.line([[0, 0.4], [-0.2, 0.95]], 0.12, b); t.line([[0, 0.4], [0.2, 0.95]], 0.12, b); },
    sabre: (t, a, b) => { t.disc(0.25, -0.25, 0.55, b); t.path('M-.85 .95 L.8 -.95 Q.7 -.55 -.6 .98Z', a); t.line([[-0.7, 0.55], [-0.36, 0.88]], 0.09, a); },
    brique: (t, a, b) => { t.box(-0.85, -0.2, 1.7, 0.95, a, 0.05); [-0.55, 0, 0.55].forEach((x) => t.box(x - 0.2, -0.42, 0.4, 0.26, a, 0.04)); t.box(-0.85, 0.2, 1.7, 0.1, b); },
    sourire: (t, a, b) => { t.disc(0, 0, 0.82, a); t.disc(-0.3, -0.2, 0.15, '#111'); t.disc(0.3, -0.2, 0.15, '#111'); t.path('M-.72 .05 Q0 .95 .72 .05 Q0 .55 -.72 .05Z', b); },
    couronne: (t, a, b) => { t.poly([[-0.8, 0.5], [-0.9, -0.4], [-0.45, 0.05], [0, -0.75], [0.45, 0.05], [0.9, -0.4], [0.8, 0.5]], a); t.box(-0.8, 0.58, 1.6, 0.16, a); t.disc(0, 0.22, 0.13, b); },
    anneau: (t, a, b) => { t.ring(0, 0, 0.62, 0.24, a); t.ring(0, 0, 0.66, 0.03, b); },
    valise: (t, a, b) => { t.poly([[-0.75, -0.1], [0.75, -0.1], [1, -0.95], [-1, -0.95]], b); t.box(-0.85, -0.1, 1.7, 0.95, a, 0.08); t.box(-0.12, 0.0, 0.24, 0.16, b); },
    maison: (t, a, b) => { t.poly([[-0.75, -0.15], [0, -0.9], [0.75, -0.15]], a); t.box(-0.55, -0.2, 1.1, 1.1, a); t.box(-0.95, 0.85, 1.9, 0.12, a); t.box(0.08, 0.0, 0.26, 0.34, b); },
    couteau: (t, a, b) => { t.turn(0.5, () => { t.path('M-.17 .25 L-.17 -.95 Q.3 -.6 .2 .25Z', a); t.box(-0.2, 0.28, 0.42, 0.09, b); t.box(-0.14, 0.4, 0.3, 0.6, b, 0.08); }); },
    coeur: (t, a) => t.path('M0 .85 C-1.3 -.05 -.85 -.85 -.4 -.8 C-.15 -.78 0 -.55 0 -.4 C0 -.55 .15 -.78 .4 -.8 C.85 -.85 1.3 -.05 0 .85Z', a),
    seringue: (t, a, b) => t.turn(0.6, () => { t.box(-0.2, -0.4, 0.4, 0.95, a); t.box(-0.13, -0.05, 0.26, 0.53, b); t.line([[0, -0.4], [0, -0.98]], 0.05, a); t.line([[0, 0.5], [0, 0.9]], 0.09, a); t.line([[-0.25, 0.92], [0.25, 0.92]], 0.1, a); }),
    dunes: (t, a, b) => { t.disc(0.15, -0.3, 0.6, b); t.path('M-1.4 .45 Q-.4 -.15 .2 .4 Q.8 .05 1.4 .35 L1.4 1.2 L-1.4 1.2Z', a); },
    griffes: (t, a, b) => { [-0.55, 0, 0.55].forEach((x) => t.path(`M${x + 0.3} -.95 Q${x + 0.1} 0 ${x - 0.35} .95 Q${x - 0.2} -.1 ${x + 0.3} -.95Z`, x ? a : b)); },
    escalier: (t, a, b) => { t.poly([[-1, 0.9], [-1, 0.6], [-0.6, 0.6], [-0.6, 0.25], [-0.2, 0.25], [-0.2, -0.1], [0.2, -0.1], [0.2, -0.45], [0.6, -0.45], [0.6, -0.8], [1, -0.8], [1, 0.9]], a); t.disc(-0.4, -0.35, 0.13, b); t.line([[-0.4, -0.15], [-0.4, 0.08]], 0.17, b); },
    volant: (t, a, b) => { t.ring(0, 0, 0.75, 0.16, a); t.times(3, (i, q) => t.line([[0, 0], [Math.sin(q) * 0.7, -Math.cos(q) * 0.7]], 0.13, a)); t.disc(0, 0, 0.24, b); },
    tambour: (t, a, b) => { t.disc(0, -0.05, 0.68, a); t.ring(0, -0.05, 0.74, 0.07, b); t.line([[-1, 0.95], [-0.1, 0]], 0.08, b); t.line([[1, 0.95], [0.1, 0]], 0.08, b); },
    toupie: (t, a, b) => { t.line([[0, -0.9], [0, -0.35]], 0.12, a); t.path('M-.7 -.3 Q0 -.5 .7 -.3 Q.6 .15 0 .9 Q-.6 .15 -.7 -.3Z', a); t.line([[-0.62, -0.1], [0.62, -0.1]], 0.07, b); },
    oeil: (t, a, b) => { t.path('M-1 0 Q0 -.95 1 0 Q0 .95 -1 0Z', b); t.disc(0, 0, 0.42, a); t.path('M0 -.4 Q.16 0 0 .4 Q-.16 0 0 -.4Z', b); },
    batte: (t, a, b) => t.turn(0.7, () => { t.path('M-.2 -.75 Q0 -1.05 .2 -.75 L.08 .75 L-.08 .75Z', a); t.box(-0.15, 0.75, 0.3, 0.12, a, 0.05); t.path('M-.19 -.6 Q0 -.3 .18 -.5 L.2 -.75 Q0 -1.05 -.2 -.75Z', b); }),
    fleur: (t, a, b) => { t.times(8, (i, q) => t.disc(Math.cos(q) * 0.58, Math.sin(q) * 0.58, 0.31, a)); t.disc(0, 0, 0.36, b); },
    tours: (t, a, b) => { t.disc(0, -0.15, 0.5, b); t.path('M-.75 1 L-.62 -.55 L-.75 -.95 L-.5 -.7 L-.25 -.95 L-.38 -.55 L-.25 1Z', a); t.path('M.3 1 L.4 -.3 L.25 -.75 L.5 -.5 L.75 -.75 L.6 -.3 L.7 1Z', a); },
    hache: (t, a, b) => t.turn(0.45, () => { t.line([[0.1, -0.85], [0.1, 0.95]], 0.13, a); t.path('M.2 -.85 L.2 -.35 Q-.25 -.3 -.7 .02 Q-.92 -.6 -.7 -1.1 Q-.25 -.88 .2 -.85Z', a); t.path('M-.7 .02 Q-.92 -.6 -.7 -1.1 Q-.58 -.6 -.5 -.1Z', b); }),
    savon: (t, a, b) => { t.turn(-0.15, () => t.box(-0.85, -0.45, 1.7, 0.95, a, 0.22)); t.disc(0.65, -0.65, 0.16, b); t.disc(0.3, -0.82, 0.09, b); t.disc(-0.75, 0.72, 0.12, b); },
    double: (t, a, b) => { t.disc(-0.3, 0, 0.58, a); t.disc(0.3, 0, 0.58, b); t.path('M0 -.5 A.58 .58 0 0 1 0 .5 A.58 .58 0 0 1 0 -.5Z', '#111'); },
    suspects: (t, a, b) => { [-0.7, -0.35, 0, 0.35].forEach((y) => t.line([[-1, y], [1, y]], 0.03, b)); t.times(5, (i) => { const x = -0.76 + i * 0.38, h = [0.1, 0, -0.12, 0.05, 0.14][i]; t.disc(x, -0.35 + h, 0.12, a); t.box(x - 0.15, -0.2 + h, 0.3, 1.2 - h, a, 0.08); }); },
    chauvesouris: (t, a) => t.path('M0 .62 Q-.12 .25 -.34 .38 Q-.46 .1 -.72 .2 Q-.75 -.15 -1 -.4 Q-.5 -.42 -.3 -.2 Q-.16 -.2 -.13 -.48 L-.05 -.34 L.05 -.34 L.13 -.48 Q.16 -.2 .3 -.2 Q.5 -.42 1 -.4 Q.75 -.15 .72 .2 Q.46 .1 .34 .38 Q.12 .25 0 .62Z', a),
    papillon: (t, a, b) => { t.path('M0 -.1 Q-.6 -.9 -1 -.5 Q-1 .05 -.1 .15 Q-.7 .35 -.55 .7 Q-.2 .8 0 .25 Q.2 .8 .55 .7 Q.7 .35 .1 .15 Q1 .05 1 -.5 Q.6 -.9 0 -.1Z', a); t.line([[0, -0.2], [0, 0.6]], 0.13, b); t.disc(-0.6, -0.3, 0.1, b); t.disc(0.6, -0.3, 0.1, b); },
    oeuf: (t, a, b) => { t.path('M0 -.9 C.6 -.9 .75 .85 0 .85 C-.75 .85 -.6 -.9 0 -.9Z', a); t.line([[0.04, -0.2], [-0.08, 0.1], [0.1, 0.3], [-0.03, 0.7]], 0.09, b); t.disc(0, 0.75, 0.09, b); },
    toile: (t, a, b) => { t.times(8, (i, q) => t.line([[0, 0], [Math.cos(q) * 1.05, Math.sin(q) * 1.05]], 0.035, a)); [0.3, 0.6, 0.92].forEach((r) => t.times(8, (i, q) => { const n = q + TAU / 8, m = q + TAU / 16; t.line([[Math.cos(q) * r, Math.sin(q) * r], [Math.cos(m) * r * 0.8, Math.sin(m) * r * 0.8], [Math.cos(n) * r, Math.sin(n) * r]], 0.035, a); })); t.disc(0, 0.05, 0.15, b); t.disc(0, -0.14, 0.09, b); },
    alliances: (t, a, b) => { t.ring(-0.3, 0.1, 0.48, 0.13, a); t.ring(0.3, 0.1, 0.48, 0.13, b); t.poly([[0.3, -0.45], [0.1, -0.7], [0.5, -0.7]], b); },
    vagues: (t, a, b) => { t.disc(0.35, -0.5, 0.32, b); [-0.05, 0.35, 0.75].forEach((y, k) => t.line(Array.from({ length: 41 }, (_, i) => [-1.1 + i * 0.055, y + Math.sin(i * 0.45 + k * 1.6) * 0.11]), 0.15, a)); },
    piece: (t, a, b) => { t.disc(0, 0, 0.8, a); t.path('M0 -.8 A.8 .8 0 0 1 0 .8Z', b); t.ring(0, 0, 0.62, 0.04, '#222'); t.line([[-0.3, -0.12], [-0.12, -0.12]], 0.1, '#222'); t.line([[0.14, -0.24], [0.34, 0]], 0.07, '#222'); t.line([[0.34, -0.24], [0.14, 0]], 0.07, '#222'); },
    palmier: (t, a, b) => { t.disc(0.25, -0.1, 0.58, a); t.path('M-.36 1 Q-.2 .2 -.32 -.4 L-.22 -.4 Q-.06 .2 -.14 1Z', b); t.times(6, (i) => { const q = -PI + (i * PI) / 5; t.turn(0, () => t.path(`M-.27 -.42 Q${-0.27 + Math.cos(q) * 0.45} ${-0.8 + Math.sin(q) * 0.15} ${-0.27 + Math.cos(q) * 0.75} ${-0.3 + Math.sin(q) * 0.4} Q${-0.27 + Math.cos(q) * 0.35} ${-0.55 + Math.sin(q) * 0.1} -.27 -.42Z`, b)); }); },
    crocs: (t, a, b) => { t.path('M-.95 -.35 Q0 .1 .95 -.35 L.95 .35 Q0 1 -.95 .35Z', b); t.times(7, (i) => { const x = -0.8 + i * 0.265; t.poly([[x - 0.13, -0.28 + (0.8 - Math.abs(x)) * 0.2], [x + 0.13, -0.28 + (0.8 - Math.abs(x)) * 0.2], [x, 0.22]], a); }); t.path('M-.95 -.95 Q-.4 -.85 -.15 -.4 Q-.75 -.4 -.95 -.95Z', a); t.path('M.95 -.95 Q.4 -.85 .15 -.4 Q.75 -.4 .95 -.95Z', a); },
    sapins: (t, a, b) => { [[-0.65, 0.1], [0.65, 0], [0, -0.3]].forEach(([x, y]) => { t.poly([[x, y - 0.6], [x + 0.32, y + 0.1], [x - 0.32, y + 0.1]], a); t.poly([[x, y - 0.25], [x + 0.42, y + 0.6], [x - 0.42, y + 0.6]], a); t.box(x - 0.05, y + 0.5, 0.1, 0.5, a); }); t.disc(0.45, -0.75, 0.15, b); },
    roue: (t, a, b) => { t.ring(0, 0, 0.75, 0.15, a); t.ring(0, 0, 0.56, 0.04, b); t.times(12, (i, q) => t.line([[0, 0], [Math.cos(q) * 0.7, Math.sin(q) * 0.7]], 0.03, a)); t.disc(0, 0, 0.16, b); },
    cible: (t, a, b) => { t.ring(0, 0, 0.68, 0.07, a); t.ring(0, 0, 0.36, 0.05, a); [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([x, y]) => t.line([[x * 0.5, y * 0.5], [x * 0.98, y * 0.98]], 0.07, a, 'butt')); t.disc(0, 0, 0.11, b); },
    hotel: (t, a, b) => { t.box(-0.9, -0.15, 1.8, 1.05, a); t.box(-0.38, -0.55, 0.76, 1.4, a); t.poly([[-0.38, -0.55], [0, -0.95], [0.38, -0.55]], a); t.times(5, (i) => [0, 0.32].forEach((y) => t.box(-0.74 + i * 0.33, y, 0.16, 0.2, b))); t.box(-0.12, 0.6, 0.24, 0.3, b); },
    ile: (t, a, b) => { t.path('M-1 .5 L-.5 .05 L-.2 .2 L.15 -.15 L.6 .2 L1 .5Z', a); t.box(0.06, -0.6, 0.18, 0.5, a); t.poly([[0.15, -0.66], [-1.1, -1], [-1.1, -0.35]], b); t.disc(0.15, -0.66, 0.13, b); t.line([[-1, 0.68], [1, 0.68]], 0.06, a); },
    chapeau: (t, a, b) => { t.box(-0.5, -0.8, 1, 1.15, a, 0.05); t.box(-0.5, 0.0, 1, 0.22, b); t.box(-0.95, 0.32, 1.9, 0.18, a, 0.09); },
    voiture: (t, a, b) => { t.path('M-1 .25 Q-.98 -.02 -.62 -.06 Q-.35 -.42 .08 -.42 Q.42 -.4 .6 -.06 Q.98 0 1 .28 L.95 .38 L-.95 .38Z', a); t.path('M-.42 -.08 Q-.25 -.31 0 -.31 L0 -.08Z', b); t.path('M.08 -.31 Q.32 -.3 .44 -.08 L.08 -.08Z', b); [-0.55, 0.55].forEach((x) => { t.disc(x, 0.38, 0.23, b); t.disc(x, 0.38, 0.1, a); }); },
    flocons: (t, a, b) => { [[0, -0.1, 0.65], [-0.75, 0.7, 0.25], [0.75, 0.65, 0.3], [0.8, -0.8, 0.2], [-0.75, -0.8, 0.22]].forEach(([x, y, r], k) => t.times(6, (i, q) => { const c = Math.cos(q), s = Math.sin(q); t.line([[x, y], [x + c * r, y + s * r]], r * 0.11, k ? b : a); t.line([[x + c * r * 0.6, y + s * r * 0.6], [x + Math.cos(q + 0.35) * r * 0.9, y + Math.sin(q + 0.35) * r * 0.9]], r * 0.09, k ? b : a); })); },
    croix: (t, a, b) => { t.line([[-0.7, -0.8], [0.7, 0.8]], 0.32, a, 'butt'); t.line([[0.7, -0.8], [-0.7, 0.8]], 0.32, a, 'butt'); t.line([[0.7, -0.8], [-0.7, 0.8]], 0.06, b, 'butt'); },
    citrouille: (t, a, b) => { t.box(-0.08, -0.85, 0.16, 0.35, b); [-0.45, 0.45, 0].forEach((x) => { t.path(`M${x} -.6 C${x + 0.6} -.6 ${x + 0.6} .8 ${x} .8 C${x - 0.6} .8 ${x - 0.6} -.6 ${x} -.6Z`, a); }); t.poly([[-0.5, 0], [-0.3, -0.32], [-0.12, 0]], b); t.poly([[0.5, 0], [0.3, -0.32], [0.12, 0]], b); t.poly([[-0.6, 0.2], [-0.3, 0.35], [-0.15, 0.22], [0, 0.35], [0.15, 0.22], [0.3, 0.35], [0.6, 0.2], [0.3, 0.6], [-0.3, 0.6]], b); },
    chemin: (t, a, b) => { t.path('M-.95 1 Q-.6 .3 .1 .15 Q.55 0 .1 -.2 Q-.1 -.32 .1 -.45 L.22 -.45 Q.12 -.32 .42 -.18 Q.95 .1 .4 .4 Q.1 .6 .1 1Z', a); t.disc(0.3, -0.7, 0.2, b); },
    arbre: (t, a, b) => { t.line([[-0.2, 1], [0.05, 0.4], [-0.1, 0], [0.15, -0.4]], 0.15, b); t.line([[0, 0.2], [0.5, -0.05]], 0.09, b); [[0.15, -0.6, 0.5], [-0.5, -0.2, 0.36], [0.62, -0.1, 0.34], [-0.15, -0.8, 0.3]].forEach(([x, y, r]) => t.path(`M${x - r} ${y} Q${x} ${y - r * 0.95} ${x + r} ${y} Q${x} ${y + r * 0.3} ${x - r} ${y}Z`, a)); },
    plume: (t, a, b) => t.turn(0.5, () => { t.path('M0 -1 Q.5 -.4 .22 .45 L0 .6 L-.22 .45 Q-.5 -.4 0 -1Z', a); t.line([[0, -0.75], [0, 1]], 0.045, b); }),
    labyrinthe: (t, a, b) => { [0.9, 0.62, 0.34].forEach((r, i) => { const k = i % 2 ? -1 : 1; t.line([[-0.14 * k, -r * k], [-r, -r * k], [-r, r * k], [r, r * k], [r, -r * k], [0.14 * k, -r * k]], 0.1, a, 'butt'); }); t.disc(0, 0, 0.12, b); },
    avion: (t, a, b) => { t.disc(0, 0, 0.85, b); t.turn(0.6, () => { t.path('M0 -.95 Q.14 -.75 .12 -.3 L.95 .1 L.95 .28 L.12 .15 L.08 .6 L.34 .8 L.34 .9 L0 .82 L-.34 .9 L-.34 .8 L-.08 .6 L-.12 .15 L-.95 .28 L-.95 .1 L-.12 -.3 Q-.14 -.75 0 -.95Z', a); }); },
    puzzle: (t, a, b) => { t.box(-0.65, -0.45, 1.1, 1.1, a); t.disc(-0.1, -0.6, 0.22, a); t.disc(0.6, 0.1, 0.22, a); t.disc(-0.1, 0.5, 0.22, b); t.disc(-0.5, 0.1, 0.22, b); },
    tourEiffel: (t, a, b) => { t.disc(0.45, -0.55, 0.28, b); t.path('M-.05 -.95 L.05 -.95 Q.1 .1 .62 .95 L.3 .95 Q.2 .6 0 .6 Q-.2 .6 -.3 .95 L-.62 .95 Q-.1 .1 -.05 -.95Z', a); t.box(-0.32, 0.28, 0.64, 0.08, a); t.box(-0.2, -0.12, 0.4, 0.07, a); },
    porte: (t, a, b) => { t.box(-0.55, -0.95, 1.1, 1.9, a); t.disc(0, -0.45, 0.17, b); t.path('M-.2 .95 L-.15 .3 L-.24 .2 Q-.28 -.25 0 -.25 Q.28 -.25 .24 .2 L.15 .3 L.2 .95Z', b); },
    bouclier: (t, a, b, f) => { t.disc(0, 0, 0.88, b); t.disc(0, 0, 0.68, a); t.disc(0, 0, 0.5, b); t.disc(0, 0, 0.34, f); t.star(0, 0, 0.32, a); },
    reacteur: (t, a, b) => { t.disc(0, 0, 0.8, a); t.disc(0, 0, 0.62, b); t.times(10, (i, q) => t.line([[Math.cos(q) * 0.5, Math.sin(q) * 0.5], [Math.cos(q) * 0.66, Math.sin(q) * 0.66]], 0.09, a, 'butt')); t.ring(0, 0, 0.34, 0.08, a); },
    engrenage: (t, a, b) => { t.times(10, (i, q) => t.line([[0, 0], [Math.cos(q) * 0.88, Math.sin(q) * 0.88]], 0.22, a, 'butt')); t.disc(0, 0, 0.66, a); t.disc(0, 0, 0.28, b); },
    ville: (t, a, b) => { [[-1, 0.0, 0.35], [-0.6, -0.5, 0.32], [-0.22, -0.15, 0.3], [0.15, -0.8, 0.34], [0.55, -0.25, 0.45]].forEach(([x, y, w]) => t.box(x, y, w, 1 - y, a)); t.disc(-0.45, -0.75, 0.16, b); t.times(5, (i) => t.box(0.22 + (i % 2) * 0.12, -0.6 + i * 0.22, 0.07, 0.09, b)); },
    bus: (t, a, b) => { t.box(-0.95, -0.45, 1.9, 0.9, a, 0.14); t.times(4, (i) => t.box(-0.8 + i * 0.41, -0.28, 0.32, 0.32, b, 0.03)); [-0.55, 0.55].forEach((x) => { t.disc(x, 0.47, 0.22, b); t.disc(x, 0.47, 0.09, a); }); },
    crane: (t, a, b) => { t.disc(0, -0.15, 0.72, a); t.box(-0.38, 0.35, 0.76, 0.5, a, 0.08); [-0.28, 0.28].forEach((x) => { t.line([[x - 0.14, -0.26], [x + 0.14, 0.04]], 0.1, b); t.line([[x + 0.14, -0.26], [x - 0.14, 0.04]], 0.1, b); }); t.line([[-0.3, 0.55], [0.3, 0.55]], 0.06, b); },
    flamme: (t, a, b) => { t.path('M.05 -1 Q.75 -.35 .62 .3 Q.5 .95 0 .95 Q-.6 .95 -.65 .3 Q-.66 -.1 -.32 -.4 Q-.25 -.1 -.08 -.15 Q.15 -.5 .05 -1Z', a); t.path('M.05 -.1 Q.4 .25 .33 .55 Q.25 .88 0 .88 Q-.32 .88 -.34 .55 Q-.3 .25 .05 -.1Z', b); },
    barres: (t, a, b) => { [[-0.85, 0.3, b], [-0.28, -0.2, a], [0.3, -0.85, '#3a9be8']].forEach(([x, y, c]) => t.box(x, y, 0.5, 0.9 - y, c, 0.08)); },
    blocs: (t, a, b) => { const s = (x, y, c) => t.box(-0.9 + x * 0.45, -0.9 + y * 0.45, 0.42, 0.42, c, 0.04); [[1, 0], [0, 1], [1, 1], [2, 1]].forEach(([x, y]) => s(x, y, a)); [[0, 2], [0, 3], [1, 3], [2, 3]].forEach(([x, y]) => s(x, y, b)); [[3, 0], [3, 1], [3, 2], [3, 3]].forEach(([x, y]) => s(x, y, '#58c8e8')); },
    glouton: (t, a, b) => { t.path('M-.25 0 L.32 -.42 A.7 .7 0 1 0 .32 .42Z', a); [0.35, 0.65, 0.95].forEach((x) => t.disc(x, 0, 0.08, b)); },
    etoile: (t, a, b) => { t.star(0, 0.05, 0.95, a, 5, 0.52); t.line([[-0.14, -0.1], [-0.14, 0.14]], 0.09, '#1a1a1a'); t.line([[0.14, -0.1], [0.14, 0.14]], 0.09, '#1a1a1a'); },
    triangles: (t, a) => [[0, -0.8], [-0.48, 0.02], [0.48, 0.02]].forEach(([x, y]) => t.poly([[x, y], [x + 0.46, y + 0.78], [x - 0.46, y + 0.78]], a)),
    ecran: (t, a, b, f) => { t.box(-0.95, -0.75, 1.9, 1.2, a, 0.08); t.box(-0.83, -0.63, 1.66, 0.96, f, 0.03); t.disc(0.4, -0.3, 0.17, b); t.poly([[-0.83, 0.33], [-0.3, -0.35], [0.05, 0.05], [0.25, -0.12], [0.75, 0.33]], a); t.box(-0.12, 0.45, 0.24, 0.3, a); t.box(-0.45, 0.72, 0.9, 0.12, a, 0.05); },
    cowboy: (t, a, b) => { t.disc(0, 0, 0.88, b); t.path('M-.98 .22 Q-.6 .42 -.42 .2 Q-.4 -.62 -.16 -.6 Q0 -.48 .16 -.6 Q.4 -.62 .42 .2 Q.6 .42 .98 .22 Q.6 .72 0 .66 Q-.6 .72 -.98 .22Z', a); t.line([[-0.39, 0.16], [0, 0.24], [0.39, 0.16]], 0.07, b); },
    anneaux: (t, a, b) => { t.ring(0, -0.3, 0.42, 0.08, a); t.ring(-0.28, 0.18, 0.42, 0.08, a); t.ring(0.28, 0.18, 0.42, 0.08, a); t.line([[0, -0.98], [0, 0.98]], 0.06, b); },
    fuji: (t, a, b) => { t.disc(0.3, -0.4, 0.42, b); t.path('M-1.1 .7 Q-.45 .35 -.2 -.4 L.2 -.4 Q.45 .35 1.1 .7Z', a); t.poly([[-0.2, -0.4], [0.2, -0.4], [0.33, -0.05], [0.16, 0.08], [0.04, -0.06], [-0.1, 0.1], [-0.32, -0.02]], '#fff'); },
    puce: (t, a, b) => { [-0.36, 0, 0.36].forEach((p) => { t.line([[p, -0.95], [p, 0.95]], 0.1, a, 'butt'); t.line([[-0.95, p], [0.95, p]], 0.1, a, 'butt'); }); t.box(-0.62, -0.62, 1.24, 1.24, a, 0.08); t.box(-0.3, -0.3, 0.6, 0.6, b, 0.04); },
    viking: (t, a, b) => { t.path('M-.6 .1 C-1.1 0 -1.05 -.6 -.8 -.95 C-.78 -.5 -.6 -.35 -.4 -.3Z', b); t.path('M.6 .1 C1.1 0 1.05 -.6 .8 -.95 C.78 -.5 .6 -.35 .4 -.3Z', b); t.path('M-.62 .3 Q-.62 -.65 0 -.65 Q.62 -.65 .62 .3Z', a); t.box(-0.7, 0.22, 1.4, 0.2, b); t.box(-0.1, 0.22, 0.2, 0.6, a, 0.05); },
    damier: (t, a, b) => { t.line([[-0.8, -0.9], [-0.8, 0.95]], 0.1, b); for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) t.box(-0.75 + x * 0.28, -0.85 + y * 0.28, 0.285, 0.285, (x + y) % 2 ? a : b); },
    choc: (t, a, b) => { t.star(0.25, -0.25, 0.78, b, 10, 0.6); t.turn(-0.22, () => MOTIFS.voiture(t, a, b)); },
    trentetrois: (t, a, b) => { t.ring(0, 0, 0.9, 0.05, b); [-0.36, 0.36].forEach((x) => t.line([[x - 0.24, -0.45], [x + 0.2, -0.45], [x - 0.04, -0.08], [x + 0.18, 0.04], [x + 0.2, 0.3], [x - 0.02, 0.46], [x - 0.26, 0.36]], 0.13, a)); },
    patte: (t, a, b) => { t.disc(0, 0, 0.95, b); t.path('M0 -.05 C.35 -.05 .6 .35 .45 .58 C.3 .75 .15 .6 0 .6 C-.15 .6 -.3 .75 -.45 .58 C-.6 .35 -.35 -.05 0 -.05Z', a); [[-0.55, -0.05], [-0.22, -0.42], [0.22, -0.42], [0.55, -0.05]].forEach(([x, y]) => t.disc(x, y, 0.17, a)); },
    banane: (t, a, b) => { t.path('M.5 -.9 L.68 -.82 Q.98 .5 -.1 .8 Q-.6 .9 -.95 .58 Q-.9 .42 -.75 .42 Q.45 .4 .5 -.9Z', a); t.path('M.46 -.98 L.7 -.9 L.69 -.7 L.5 -.76Z', b); t.disc(-0.88, 0.53, 0.09, b); },
    cerf: (t, a, b) => { t.disc(0, -0.05, 0.9, b); t.path('M-.2 0 L-.52 -.08 L-.28 .2 L-.15 .75 Q0 .92 .15 .75 L.28 .2 L.52 -.08 L.2 0Z', a); [-1, 1].forEach((k) => { t.line([[k * 0.14, 0.02], [k * 0.3, -0.35], [k * 0.62, -0.5], [k * 0.66, -0.85]], 0.075, a); t.line([[k * 0.3, -0.35], [k * 0.24, -0.78]], 0.07, a); t.line([[k * 0.6, -0.48], [k * 0.86, -0.42]], 0.06, a); }); },
    circuit: (t, a, b) => { const p = [[-0.7, 0.6], [-0.75, -0.3], [-0.35, -0.7], [0.05, -0.3], [0.45, -0.7], [0.8, -0.35], [0.5, 0.1], [0.75, 0.6], [-0.7, 0.6]]; t.line(p, 0.3, a); t.line(p, 0.04, b); t.box(-0.06, 0.43, 0.12, 0.34, b); },
    impact: (t, a, b) => { t.star(0, 0, 1, a, 11, 0.62); t.star(0, 0, 0.6, b, 9, 0.6); },
  };

  // Découpe un titre en lignes et choisit la plus grande taille qui tient
  const fitTitle = (g, text, w, h, max) => {
    const words = text.toUpperCase().replace(/ (?=[:\d])/g, '\u00a0').split(' ');
    for (let size = max; ; size *= 0.93) {
      g.font = `900 ${size}px Archivo, Arial Black, sans-serif`;
      const lines = [];
      for (const word of words) {
        const next = lines.length ? lines[lines.length - 1] + ' ' + word : word;
        if (lines.length && g.measureText(next).width <= w) lines[lines.length - 1] = next;
        else lines.push(word);
      }
      if (size < 8 || (lines.length * size * 0.95 <= h && lines.every((l) => g.measureText(l).width <= w))) return { size, lines };
    }
  };
  const wrap = (g, text, x, y, w, lh) => {
    let line = '';
    for (const word of text.split(' ')) {
      if (line && g.measureText(line + ' ' + word).width > w) { g.fillText(line, x, y); y += lh; line = word; } else line = line ? line + ' ' + word : word;
    }
    g.fillText(line, x, y);
    return y + lh;
  };
  const noteTexte = (n) => (n === null || n === undefined ? '' : (n % 1 ? (n > 1 ? Math.floor(n) : '') + '½' : String(n)));
  const heuresTexte = (h) => String(h).replace('.', ',') + ' h';
  const heart = (g, x, y, s, c) => { g.save(); g.translate(x, y); g.scale(s, s); tools(g).path('M0 .85 C-1.3 -.05 -.85 -.85 -.4 -.8 C-.15 -.78 0 -.55 0 -.4 C0 -.55 .15 -.78 .4 -.8 C.85 -.85 1.3 -.05 0 .85Z', c); g.restore(); };
  const starRow = (g, x, y, r, note, on, off) => {
    for (let i = 0; i < 5; i++) {
      const cx = x + r + i * r * 2.25;
      tools(g).star(cx, y, r, off);
      const part = Math.max(0, Math.min(1, note - i));
      if (part) { g.save(); g.beginPath(); g.rect(cx - r, y - r, r * 2 * part, r * 2); g.clip(); tools(g).star(cx, y, r, on); g.restore(); }
    }
  };
  const motif = (g, item, x, y, s) => {
    const [f, a, b] = item.teintes;
    g.save(); g.translate(x, y); g.scale(s, s);
    (MOTIFS[item.motif] || MOTIFS.etoile)(tools(g), a, b, f);
    g.restore();
  };
  // Encre ou crème, selon ce qui se lit le mieux sur le fond
  const readable = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) > 140 ? '#17171a' : '#fbf4e4';
  };

  const face = (g, w, h, item) => {
    const bg = item.teintes[0], ink = readable(bg);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = ink;
    if (item.jeu && item.image) { // vraie jaquette, avec le temps de jeu en gommette
      g.imageSmoothingQuality = 'high';
      g.drawImage(item.image, 0, 0, w, h);
      g.font = `900 ${w * 0.115}px Archivo, Arial Black, sans-serif`;
      const label = Math.round(item.heures) + ' h', tw = g.measureText(label).width + w * 0.09, bh = w * 0.165;
      tools(g).box(w - tw - w * 0.035, h - bh - w * 0.035, tw, bh, '#ffc61a', w * 0.02);
      g.fillStyle = '#17171a'; g.textBaseline = 'middle';
      g.fillText(label, w - tw + w * 0.01, h - bh / 2 - w * 0.028);
      return;
    }
    if (item.jeu) { // étiquette de cartouche, en largeur
      const { size, lines } = fitTitle(g, item.titre, w * 0.88, h * 0.36, h * 0.24);
      lines.forEach((l, i) => g.fillText(l, w * 0.06, h * 0.06 + size * (0.82 + i * 0.95)));
      motif(g, item, w * 0.5, h * 0.68, h * 0.27);
      if (item.heures) { // gommette : le temps de jeu
        g.font = `900 ${h * 0.085}px Archivo, Arial Black, sans-serif`;
        const label = Math.round(item.heures) + ' h', tw = g.measureText(label).width + h * 0.07;
        tools(g).box(w - tw - h * 0.03, h * 0.855, tw, h * 0.115, '#ffc61a', h * 0.02);
        g.fillStyle = '#17171a'; g.textBaseline = 'middle'; g.fillText(label, w - tw + h * 0.005, h * 0.918);
      }
      return;
    }
    if (item.image) { // vraie affiche, avec un bandeau en bas : titre et note
      const ph = w * 1.5, bh = h - ph, r = bh * 0.36, m = w * 0.05;
      g.imageSmoothingQuality = 'high';
      g.drawImage(item.image, 0, 0, w, ph);
      const tw = w - m * 2 - (item.note ? r * 2 + m : 0);
      const { size, lines } = fitTitle(g, item.titre, tw, bh * 0.8, bh * 0.4);
      lines.forEach((l, i) => g.fillText(l, m, ph + bh / 2 + size * (0.36 + (i - (lines.length - 1) / 2) * 0.95)));
      if (item.note) {
        tools(g).disc(w - m - r, ph + bh / 2, r, '#ffc61a');
        g.fillStyle = '#17171a'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `900 ${r * 1.05}px Archivo, Arial Black, sans-serif`;
        g.fillText(noteTexte(item.note), w - m - r, ph + bh / 2 + r * 0.06);
      }
      return;
    }
    const top = item.titre.length % 2;
    const { size, lines } = fitTitle(g, item.titre, w * 0.86, h * 0.29, h * 0.135);
    const y0 = top ? h * 0.045 : h * 0.945 - lines.length * size * 0.95;
    lines.forEach((l, i) => g.fillText(l, w * 0.07, y0 + size * (0.82 + i * 0.95)));
    motif(g, item, w * 0.5, top ? h * 0.64 : h * 0.34, w * 0.4);
    if (item.note) { // gommette de prix, avec la note
      const r = w * 0.135, x = w - r * 1.25, y = top ? h - r * 1.25 : r * 1.25;
      tools(g).disc(x, y, r, '#ffc61a');
      g.fillStyle = '#17171a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 ${r * 1.05}px Archivo, Arial Black, sans-serif`;
      g.fillText(noteTexte(item.note), x, y + r * 0.06);
    }
  };

  // Tranche de la boîte : sigle VHS en haut, titre couché
  const tranche = (g, w, h, item) => {
    const bg = item.teintes[0], ink = readable(bg);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f3eee0'; g.fillRect(w * 0.12, w * 0.2, w * 0.76, w * 0.46);
    g.fillStyle = '#17171a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 ${w * 0.34}px Archivo, Arial Black, sans-serif`;
    g.fillText('VHS', w / 2, w * 0.45, w * 0.68);
    g.save(); g.translate(w / 2, w); g.rotate(Math.PI / 2);
    g.fillStyle = ink; g.textAlign = 'left'; g.font = `800 ${w * 0.5}px Archivo, Arial, sans-serif`;
    g.fillText(item.titre.toUpperCase(), 0, 0, h - w * 1.3);
    g.restore();
  };

  const dos = (g, w, h, item) => {
    const m = w * 0.08;
    g.fillStyle = '#fbf4e4'; g.fillRect(0, 0, w, h);
    const bandH = item.jeu ? h * 0.2 : h * 0.3;
    g.fillStyle = item.teintes[0]; g.fillRect(0, 0, w, bandH);
    if (item.image) {
      g.save(); g.beginPath(); g.rect(0, 0, w, bandH); g.clip(); g.imageSmoothingQuality = 'high';
      g.drawImage(item.image, 0, -(w * 1.5 - bandH) * 0.35, w, w * 1.5);
      g.restore();
    } else motif(g, item, w / 2, bandH / 2, bandH * 0.38);
    g.fillStyle = '#17171a'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const { size, lines } = fitTitle(g, item.titre, w - m * 2, h * 0.2, w * 0.13);
    let y = bandH + m * 0.7;
    lines.forEach((l) => { y += size * 0.95; g.fillText(l, m, y - size * 0.1); });
    g.font = `500 ${w * 0.052}px Archivo, Arial, sans-serif`;
    y += w * 0.07;
    const credit = (item.jeu ? '' : item.real ? 'Un film de ' : '') + (item.real || '');
    if (item.lien) g.fillText('Fait par Hugo', m, y);
    else { if (credit) y = wrap(g, credit, m, y, w - m * 2, w * 0.065); if (item.annee) g.fillText(String(item.annee), m, y); }
    y += w * 0.13;
    if (item.note) {
      starRow(g, m, y, w * 0.062, item.note, '#e03a2a', '#e2d8c2');
      y += w * 0.15;
      if (item.coeur) {
        heart(g, m + w * 0.035, y - w * 0.018, w * 0.036, '#e03a2a');
        g.fillStyle = '#17171a'; g.font = `700 ${w * 0.055}px Archivo, Arial, sans-serif`;
        g.fillText('Coup de cœur', m + w * 0.1, y);
        y += w * 0.11;
      }
    } else if (item.heures) {
      g.font = `900 ${w * 0.125}px Archivo, Arial Black, sans-serif`; g.fillStyle = '#c4281c';
      g.fillText(heuresTexte(item.heures), m, y + w * 0.02);
      g.fillStyle = '#17171a'; g.font = `700 ${w * 0.05}px Archivo, Arial, sans-serif`;
      g.fillText(`N° ${item.rang} de mes jeux les plus joués`, m, y + w * 0.095); y += w * 0.18;
    } else if (!item.lien) { g.font = `700 ${w * 0.055}px Archivo, Arial, sans-serif`; g.fillText('Pas encore noté', m, y); y += w * 0.11; }
    if (item.avis) { g.fillStyle = '#17171a'; g.font = `500 ${w * 0.056}px Archivo, Arial, sans-serif`; wrap(g, item.avis, m, y, w - m * 2, w * 0.076); }
    // Étiquette de location et code-barres
    const bh = h * 0.07, by = h - m - bh;
    g.fillStyle = '#17171a';
    for (let x = m, i = item.titre.length; x < m + w * 0.3; i = (i * 7 + 3) % 11) { const b = w * 0.004 * (1 + (i % 3)); g.fillRect(x, by, b, bh); x += b + w * 0.007; }
    const tag = 'À RENDRE LUNDI';
    g.font = `800 ${w * 0.048}px Archivo, Arial, sans-serif`;
    const tw = g.measureText(tag).width + m;
    g.fillStyle = '#ffc61a'; g.fillRect(w - m - tw, by + bh * 0.15, tw, bh * 0.7);
    g.fillStyle = '#17171a'; g.textBaseline = 'middle'; g.fillText(tag, w - m - tw + m / 2, by + bh * 0.52);
  };

  return { face, dos, tranche, heuresTexte };
})();
