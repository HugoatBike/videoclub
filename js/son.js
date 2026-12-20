/* Les sons du vidéoclub, tous fabriqués ici : aucun fichier audio à charger.
   Son.basculer() coupe ou met le son, Son.jouer('prendre') déclenche un bruit,
   Son.ambiance({...}) règle le fond sonore selon l'endroit où l'on se trouve. */
const Son = (() => {
  let ctx = null, master = null, beds = null, noise = null, on = false;

  const makeNoise = () => {
    const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  };
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  const hiss = (to, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * 3); return s; };
  const tone = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };

  const build = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = gain(0, ctx.destination);
    noise = makeNoise();
    beds = { salle: gain(0, master), tubes: gain(0, master), neon: gain(0, master), pluie: gain(0, master), tele: gain(0, master) };
    hiss(filter('lowpass', 190, 0.4, gain(0.5, beds.salle)), 0.7); // ventilation
    tone('sawtooth', 100, filter('bandpass', 400, 2, gain(0.2, beds.tubes))); // tubes du plafond
    // Néon : le bourdonnement du transformateur et un souffle aigu
    const n = filter('lowpass', 900, 0.8, gain(0.3, beds.neon));
    tone('sawtooth', 100, n); tone('square', 200.6, gain(0.3, n));
    hiss(filter('bandpass', 5200, 3, gain(0.12, beds.neon)));
    // Pluie contre la vitrine : un fond sourd et un crépitement
    hiss(filter('lowpass', 750, 0.3, gain(0.5, beds.pluie)));
    hiss(filter('highpass', 2600, 0.3, gain(0.1, beds.pluie)), 0.8);
    tone('sine', 7800, gain(0.05, beds.tele)); // sifflement du tube cathodique
    hiss(filter('bandpass', 1400, 0.6, gain(0.1, beds.tele)));
  };

  // Un choc : bouffée de bruit filtré
  const hit = (t, f, q, vol, len) => {
    const g = gain(0, master), s = ctx.createBufferSource();
    s.buffer = noise; s.connect(filter('bandpass', f, q, g));
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    s.start(t, Math.random() * 3, len + 0.02);
  };
  // Une note qui s'éteint, avec éventuellement une glissade
  const note = (t, type, f, f2, vol, len) => {
    const g = gain(0, master), o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g); o.start(t); o.stop(t + len + 0.02);
  };
  const knock = (t, vol) => { note(t, 'sine', 170, 70, vol, 0.09); hit(t, 1900, 1.2, vol * 1.1, 0.045); };
  // Un moteur qui monte, tourne et s'arrête
  const motor = (t, f, len, vol) => {
    const g = gain(0, master), o = ctx.createOscillator();
    o.type = 'sawtooth'; o.connect(filter('lowpass', 700, 1, g));
    o.frequency.setValueAtTime(f * 0.5, t); o.frequency.linearRampToValueAtTime(f, t + 0.18);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.setValueAtTime(vol, t + len - 0.1); g.gain.linearRampToValueAtTime(0, t + len);
    o.start(t); o.stop(t + len);
  };

  const sounds = {
    prendre: (t) => { hit(t, 900, 0.8, 0.22, 0.12); knock(t + 0.03, 0.4); hit(t + 0.1, 3000, 1, 0.12, 0.05); },
    retourner: (t) => { hit(t, 700, 0.6, 0.12, 0.2); hit(t + 0.16, 2400, 1.5, 0.16, 0.04); },
    ranger: (t) => { hit(t + 0.05, 800, 0.7, 0.14, 0.2); knock(t + 0.26, 0.55); knock(t + 0.33, 0.22); },
    inserer: (t) => { hit(t, 1200, 0.7, 0.2, 0.3); knock(t + 0.32, 0.6); motor(t + 0.42, 95, 0.75, 0.16); knock(t + 1.15, 0.45); },
    ejecter: (t) => { knock(t, 0.4); motor(t + 0.05, 120, 0.45, 0.15); knock(t + 0.5, 0.55); },
    chaine: (t) => { hit(t, 2600, 0.4, 0.22, 0.28); knock(t, 0.3); },
    interrupteur: (t) => { hit(t, 3200, 2, 0.5, 0.03); note(t, 'sine', 240, 110, 0.35, 0.06); },
    sonnette: (t) => [[2093, 0.3, 1.9], [5640, 0.11, 0.9], [4190, 0.08, 1.3], [8900, 0.04, 0.4]].forEach(([f, v, l]) => note(t, 'sine', f, f * 0.999, v, l)),
  };

  const levels = {};
  const apply = () => { if (on) for (const k in beds) beds[k].gain.setTargetAtTime(levels[k] || 0, ctx.currentTime, 0.25); };

  return {
    get actif() { return on; },
    get contexte() { return ctx; },
    basculer() {
      if (!ctx) build();
      on = !on;
      ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.06);
      apply();
      return on;
    },
    jouer(name) { if (on && ctx.state === 'running') sounds[name](ctx.currentTime + 0.005); },
    ambiance(next) { Object.assign(levels, next); apply(); },
  };
})();

// Pas de bruit de fond quand l'onglet est caché
document.addEventListener('visibilitychange', () => {
  const c = Son.contexte;
  if (c && Son.actif) document.hidden ? c.suspend() : c.resume();
});
