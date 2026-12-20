/* Matières du vidéoclub : toutes les textures sont calculées au chargement
   (couleur, relief et brillance), il n'y a aucune image à télécharger. */
const Matieres = (() => {
  const N = 512;
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // Bruit raccordable, de 0 à 1 ; fx et fy : nombre de motifs en largeur et en hauteur
  const noise = (fx, fy, octaves, seed) => {
    const out = new Float32Array(N * N), rand = rng(seed);
    let amp = 1, total = 0;
    for (let o = 0; o < octaves; o++, amp *= 0.5, fx *= 2, fy *= 2) {
      const cx = Math.min(fx, N), cy = Math.min(fy, N), grid = Float32Array.from({ length: cx * cy }, rand);
      total += amp;
      for (let y = 0; y < N; y++) {
        const gy = (y / N) * cy, y0 = gy | 0, y1 = (y0 + 1) % cy;
        let ty = gy - y0; ty = ty * ty * (3 - 2 * ty);
        for (let x = 0; x < N; x++) {
          const gx = (x / N) * cx, x0 = gx | 0, x1 = (x0 + 1) % cx;
          let tx = gx - x0; tx = tx * tx * (3 - 2 * tx);
          const a = grid[y0 * cx + x0], b = grid[y0 * cx + x1], c = grid[y1 * cx + x0], d = grid[y1 * cx + x1];
          out[y * N + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
        }
      }
    }
    for (let i = 0; i < out.length; i++) out[i] /= total;
    return out;
  };
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (v) => Math.max(0, Math.min(1, v));

  const finish = (c, color) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // Calcule une texture pixel par pixel ; base : canevas de départ facultatif
  const pixels = (fn, color, base) => {
    const c = base || document.createElement('canvas');
    if (!base) c.width = c.height = N;
    const g = c.getContext('2d'), im = g.getImageData(0, 0, N, N), d = im.data;
    for (let i = 0; i < N * N; i++) {
      const v = fn(i, i % N, (i / N) | 0, d);
      if (typeof v === 'number') d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v * 255;
      else { d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; }
      d[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return finish(c, color);
  };

  const large = noise(3, 3, 5, 11), fine = noise(96, 96, 3, 23), grain = noise(2, 56, 4, 37), pores = noise(10, 220, 2, 41), medium = noise(14, 14, 4, 53);

  // tile : taille du motif, en unités de la scène
  const material = (o, tile) => { const m = new THREE.MeshStandardMaterial(o); m.userData.tile = tile; return m; };

  const wood = (light, dark, rough = 0.5) => {
    const a = rgb(light), b = rgb(dark);
    return material({
      map: pixels((i) => mix(a, b, clamp((grain[i] - 0.3) * 1.9 + (pores[i] > 0.66 ? 0.22 : 0) + (large[i] - 0.5) * 0.35)), true),
      bumpMap: pixels((i) => 1 - grain[i] * 0.6 - (pores[i] > 0.66 ? 0.35 : 0)), bumpScale: 0.6,
      roughnessMap: pixels((i) => 0.65 + grain[i] * 0.3 + (medium[i] - 0.5) * 0.3), roughness: rough,
    }, 3.2);
  };
  // Panneau de fond rainuré ; une tuile = une hauteur d'étagère, ombrée en haut et en bas
  const slats = () => {
    const a = rgb('#d8c6a2'), b = rgb('#b99f74'), groove = (y) => { const p = (y % 73) / 73; return p < 0.075 ? 1 : 0; };
    return new THREE.MeshStandardMaterial({
      map: pixels((i, x, y) => {
        const v = y / N, shade = 0.36 + 0.64 * clamp(v / 0.34) ** 0.7, foot = 0.62 + 0.38 * clamp((1 - v) / 0.12);
        return mix([0, 0, 0], mix(a, b, clamp(grain[i] * 1.1 - 0.15)), (groove(y) ? 0.3 : 1) * shade * foot);
      }, true),
      bumpMap: pixels((i, x, y) => (groove(y) ? 0 : 0.85 + grain[i] * 0.1)), bumpScale: 3, roughness: 0.7,
    });
  };
  const plaster = (hex) => {
    const c = rgb(hex);
    return material({
      map: pixels((i) => c.map((k) => k * (0.8 + large[i] * 0.28 + (fine[i] - 0.5) * 0.16)), true),
      bumpMap: pixels((i) => medium[i] * 0.45 + fine[i] * 0.55), bumpScale: 1.1, roughness: 0.86,
    }, 4);
  };
  const carpet = () => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), rand = rng(7);
    g.fillStyle = '#1d2350'; g.fillRect(0, 0, N, N);
    g.lineCap = 'round';
    const cs = ['#c9473c', '#cf9d26', '#2c8a80', '#b9b29f', '#6d4a96'];
    for (let i = 0; i < 46; i++) {
      const px = rand() * N, py = rand() * N, a = rand() * 6.28, k = i % 3, w = 6 + rand() * 3;
      g.strokeStyle = g.fillStyle = cs[i % 5];
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { // le motif se raccorde aux bords
        g.save(); g.translate(px + ox, py + oy); g.rotate(a); g.lineWidth = w; g.beginPath();
        if (k === 0) { g.moveTo(-18, 0); g.quadraticCurveTo(-9, -16, 0, 0); g.quadraticCurveTo(9, 16, 18, 0); g.stroke(); }
        else if (k === 1) { g.moveTo(0, -10); g.lineTo(10, 8); g.lineTo(-10, 8); g.closePath(); g.fill(); }
        else { g.arc(0, 0, 6, 0, 7); g.fill(); }
        g.restore();
      }
    }
    const dust = [96, 88, 78];
    return material({
      map: pixels((i, x, y, d) => {
        const tuft = 0.5 + fine[i] * 0.95 + (((x >> 1) + (y >> 1)) % 2 ? 0.07 : -0.07);
        const p = mix([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], dust, clamp(large[i] * 0.9 - 0.28)); // poussière et usure
        return p.map((k) => Math.min(255, k * tuft));
      }, true, c),
      bumpMap: pixels((i) => fine[i]), bumpScale: 5, roughness: 1,
    }, 4);
  };
  // Dalle de faux plafond, avec ses trous et son rail métallique
  const ceiling = () => {
    const rail = (x, y) => x < 9 || y < 9, a = rgb('#cfc8b6');
    const hole = (i) => fine[i] > 0.67;
    return material({
      map: pixels((i, x, y) => (rail(x, y) ? [196, 194, 188] : a.map((k) => k * ((hole(i) ? 0.5 : 0.94) + (large[i] - 0.5) * 0.2) * (x < 16 || y < 16 ? 0.7 : 1))), true),
      bumpMap: pixels((i, x, y) => (rail(x, y) ? 1 : hole(i) ? 0.1 : 0.7)), bumpScale: 2.5, roughness: 0.95,
    }, 2.17);
  };
  const laminate = (hex, rough = 0.32) => { // stratifié rayé par les années
    const c = rgb(hex), rand = rng(5), k = document.createElement('canvas'); k.width = k.height = N;
    const g = k.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 70; i++) { const x = rand() * N, y = rand() * N, a = rand() * 6.28, l = 12 + rand() * 90; g.strokeStyle = `rgba(255,255,255,${0.1 + rand() * 0.4})`; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const s = g.getImageData(0, 0, N, N).data;
    return material({
      map: pixels((i) => mix(c.map((v) => v * (0.88 + large[i] * 0.22)), [235, 220, 205], (s[i * 4] / 255) * 0.3), true),
      roughnessMap: pixels((i) => clamp(0.55 + medium[i] * 0.5 + (s[i * 4] / 255) * 0.5)), roughness: rough * 1.4,
    }, 3);
  };
  // Traces de doigts et plis : pour le plastique des jaquettes
  const smudge = pixels((i) => clamp(0.78 + (medium[i] - 0.5) * 0.32 + (large[i] - 0.5) * 0.2));
  const creases = pixels((i) => large[i] * 0.8 + grain[i] * 0.06);
  const grit = pixels((i) => fine[i]);
  grit.repeat.set(3, 3);

  // Coordonnées de texture à l'échelle de la scène ; le fil du bois suit la longueur
  const fitUV = (geo, tile, ox, oy, oz) => {
    geo.computeBoundingBox();
    const b = geo.boundingBox, upright = b.max.y - b.min.y > Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 1.05;
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + ox, y = p.getY(i) + oy, z = p.getZ(i) + oz, nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      let u = nx > 0.5 ? z : x, v = ny > 0.5 ? z : y;
      if (upright) [u, v] = [v, u];
      uv.setXY(i, u / tile, v / tile);
    }
  };

  // Ce que les surfaces brillantes reflètent : un magasin sombre et ses néons au plafond
  const reflections = (renderer) => {
    const s = new THREE.Scene();
    const add = (geo, color, k, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.x = rx; s.add(m); };
    add(new THREE.BoxGeometry(44, 14, 40), '#5a5148', 0.55, 0, 2, 8);
    add(new THREE.PlaneGeometry(44, 40), '#1d2350', 0.5, 0, -4.9, 8, Math.PI / 2);
    for (let x = -18; x <= 18; x += 6) for (let z = -6; z <= 24; z += 6) add(new THREE.PlaneGeometry(3.6, 1.1), '#fff6e6', 8, x, 8.8, z, Math.PI / 2);
    add(new THREE.PlaneGeometry(9, 2.4), '#ff4a3d', 3, 0, 6, -11.5);
    add(new THREE.PlaneGeometry(40, 4), '#c08a4a', 0.5, 0, 0, 27);
    const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture;
    p.dispose();
    return t;
  };

  return { wood, slats, plaster, carpet, ceiling, laminate, smudge, creases, grit, fitUV, reflections, rng };
})();
