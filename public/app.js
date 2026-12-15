import * as THREE from './assets/three.module.js';

/* ───────────── Utilidades ───────────── */
const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOTION = reduceMotion ? 0 : 1;
const GREEN = 0x1ed760;
const MOON_COLORS = [0xf472b6, 0xa78bfa, 0x34d399, 0x60a5fa, 0xfbbf24];

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ───────────── Renderer, escena y cámara ───────────── */
const stage = $('stage');
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 2000);
camera.position.set(0, 26, 60);

/* Sistema: la estrella (Alvaro) en el centro; cada planeta orbita alrededor. */
const system = new THREE.Group();
system.rotation.x = 0.08;
scene.add(system);
const ORBIT_R = 20;
const orbitPivot = new THREE.Group();
orbitPivot.rotation.y = 2.3;
system.add(orbitPivot);
const root = new THREE.Group(); // el planeta Spotify con sus lunas y barras
root.position.x = ORBIT_R;
root.rotation.z = 0.18;
orbitPivot.add(root);

/* ───────────── Fondo: estrellas y nebulosas ───────────── */
function makeStars(count, radius, size) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  const palette = [0xffffff, 0xe9d5ff, 0xf5b8ff, 0xbfd8ff].map((h) => new THREE.Color(h));
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const r = radius * (0.7 + Math.random() * 0.3);
    pos.set([r * s * Math.cos(a), r * u, r * s * Math.sin(a)], i * 3);
    const c = palette[(Math.random() * palette.length) | 0];
    col.set([c.r, c.g, c.b], i * 3);
    phase[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSize: { value: size * renderer.getPixelRatio() }, uTwinkle: { value: MOTION } },
    vertexShader: `
      attribute vec3 aColor; attribute float aPhase;
      uniform float uTime; uniform float uSize; uniform float uTwinkle;
      varying vec3 vC; varying float vA;
      void main() {
        vC = aColor;
        vA = 0.6 + 0.4 * sin(uTime * 1.4 + aPhase * 6.2831) * uTwinkle;
        gl_PointSize = uSize * (0.5 + aPhase * 0.9);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vC, a * vA);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(g, m);
}
const starsFar = makeStars(1400, 700, 2.4);
const starsNear = makeStars(260, 420, 4.2);
scene.add(starsFar, starsNear);

function glowTexture(inner, outer) {
  const s = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const x = cv.getContext('2d');
  const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const nebulas = [
  ['rgba(168,85,247,0.55)', 'rgba(168,85,247,0)', 520, [-210, 90, -520], 0.55],
  ['rgba(232,121,249,0.45)', 'rgba(232,121,249,0)', 420, [250, -120, -480], 0.5],
  ['rgba(76,29,149,0.7)', 'rgba(76,29,149,0)', 700, [30, 160, -620], 0.7],
  ['rgba(59,130,246,0.28)', 'rgba(59,130,246,0)', 380, [-290, -190, -450], 0.45],
].map(([a, b, size, p, o]) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(a, b), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o }));
  sp.scale.set(size, size, 1);
  sp.position.set(...p);
  scene.add(sp);
  return sp;
});

/* ───────────── Planeta Spotify: el logo hecho planeta ───────────── */
// Arcos del logo de Spotify (mismo path del SVG oficial, viewBox 168×168)
const SPOTIFY_PATH = 'm83.996 0.277c-46.249 0-83.743 37.493-83.743 83.742 0 46.251 37.494 83.741 83.743 83.741 46.254 0 83.744-37.49 83.744-83.741 0-46.246-37.49-83.738-83.745-83.738l0.001-0.004zm38.404 120.78c-1.5 2.46-4.72 3.24-7.18 1.73-19.662-12.01-44.414-14.73-73.564-8.07-2.809 0.64-5.609-1.12-6.249-3.93-0.643-2.81 1.11-5.61 3.926-6.25 31.9-7.291 59.263-4.15 81.337 9.34 2.46 1.51 3.24 4.72 1.73 7.18zm10.25-22.805c-1.89 3.075-5.91 4.045-8.98 2.155-22.51-13.839-56.823-17.846-83.448-9.764-3.453 1.043-7.1-0.903-8.148-4.35-1.04-3.453 0.907-7.093 4.354-8.143 30.413-9.228 68.222-4.758 94.072 11.127 3.07 1.89 4.04 5.91 2.15 8.976v-0.001zm0.88-23.744c-26.99-16.031-71.52-17.505-97.289-9.684-4.138 1.255-8.514-1.081-9.768-5.219-1.254-4.14 1.08-8.513 5.221-9.771 29.581-8.98 78.756-7.245 109.83 11.202 3.73 2.209 4.95 7.016 2.74 10.733-2.2 3.722-7.02 4.949-10.73 2.739z';

function spotifyArcs(size) {
  // Deja solo los arcos: disco oscuro menos el path (que es el círculo con los arcos recortados)
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const x = cv.getContext('2d');
  const k = size / 168;
  x.scale(k, k);
  x.fillStyle = '#0c0418';
  x.beginPath(); x.arc(84, 84, 83.9, 0, Math.PI * 2); x.fill();
  x.globalCompositeOperation = 'destination-out';
  x.fill(new Path2D(SPOTIFY_PATH));
  return cv;
}

function planetTexture() {
  const W = 2048, H = 1024;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  // Superficie verde con remolinos (ruido a baja resolución, luego escalado)
  const w = 512, h = 256;
  const small = document.createElement('canvas');
  small.width = w; small.height = h;
  const sctx = small.getContext('2d');
  const img = sctx.createImageData(w, h);
  const hash = (a, b) => {
    let n = Math.imul(a, 374761393) + Math.imul(b, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const vnoise = (px, py, P) => {
    const xi = Math.floor(px), yi = Math.floor(py), xf = px - xi, yf = py - yi;
    const x0 = ((xi % P) + P) % P, x1 = (x0 + 1) % P;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(x0, yi), b = hash(x1, yi), c = hash(x0, yi + 1), d = hash(x1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (px, py, P) => { let v = 0, amp = 0.5; for (let o = 0; o < 4; o++) { v += amp * vnoise(px, py, P); px *= 2; py *= 2; P *= 2; amp *= 0.5; } return v; };
  const dark = [0.03, 0.36, 0.17], mid = [0.12, 0.84, 0.38], light = [0.55, 0.97, 0.7];
  for (let y = 0; y < h; y++) {
    const lat = y / h;
    const pole = 0.6 + 0.4 * Math.sin(lat * Math.PI);
    for (let x = 0; x < w; x++) {
      const warp = fbm((x / w) * 5, lat * 2.5, 5);
      const t = 0.5 + 0.5 * Math.sin(lat * Math.PI * 7 + warp * 4.5) * 0.6 + (fbm((x / w) * 14, lat * 7, 14) - 0.5) * 0.7;
      const c = t < 0.5 ? dark.map((d0, i) => d0 + (mid[i] - d0) * (t / 0.5)) : mid.map((m0, i) => m0 + (light[i] - m0) * ((t - 0.5) / 0.5) * 0.45);
      const i = (y * w + x) * 4;
      img.data[i] = Math.min(255, c[0] * pole * 255);
      img.data[i + 1] = Math.min(255, c[1] * pole * 255);
      img.data[i + 2] = Math.min(255, c[2] * pole * 255);
      img.data[i + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, W, H);

  // Los arcos del logo, a escala real en el ecuador (5.69 px por grado en ambos ejes), por los dos lados
  const arcs = spotifyArcs(640);
  [0.25, 0.75].forEach((u) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
    ctx.drawImage(arcs, u * W - 320, H / 2 - 320 - 20);
    ctx.restore();
  });

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const planet = new THREE.Mesh(
  new THREE.SphereGeometry(2, 96, 64),
  new THREE.MeshStandardMaterial({ map: planetTexture(), roughness: 0.8, metalness: 0, emissive: 0x0b3a1c, emissiveIntensity: 0.5 }),
);
planet.userData = { kind: 'planet' };
root.add(planet);

const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(2.16, 64, 48),
  new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x3ef08a) } },
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uColor; varying vec3 vN; void main(){ float i = pow(clamp(0.74 - dot(vN, vec3(0.,0.,1.)), 0., 1.), 3.0); gl_FragColor = vec4(uColor, 1.0) * i * 1.8; }`,
    side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }),
);
root.add(atmosphere);

scene.add(new THREE.AmbientLight(0x6d3fd1, 0.6));
const sunLight = new THREE.PointLight(0xffe6c7, 3.2, 0, 0); // la estrella ilumina todo el sistema
system.add(sunLight);

/* ───────────── La estrella ───────────── */
function sunTexture() {
  const W = 512, H = 256;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  x.fillStyle = '#ffd98a';
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    const px = Math.random() * W, py = Math.random() * H, r = 4 + Math.random() * 22;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    const hot = Math.random() < 0.5;
    g.addColorStop(0, hot ? 'rgba(255,250,225,0.55)' : 'rgba(255,120,80,0.35)');
    g.addColorStop(1, 'rgba(255,170,90,0)');
    x.fillStyle = g;
    x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const star = new THREE.Mesh(new THREE.SphereGeometry(3.2, 64, 48), new THREE.MeshBasicMaterial({ map: sunTexture() }));
system.add(star);
const coronas = [
  ['rgba(255,244,214,1)', 'rgba(255,200,120,0)', 13, 0.95],
  ['rgba(255,140,190,0.75)', 'rgba(232,121,249,0)', 24, 0.7],
  ['rgba(168,85,247,0.6)', 'rgba(168,85,247,0)', 46, 0.55],
].map(([a, b, size, o]) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(a, b), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o }));
  sp.scale.set(size, size, 1);
  sp.userData.base = size;
  system.add(sp);
  return sp;
});

/* Etiquetas de texto en el espacio */
function label(text, color, scale) {
  const cv = document.createElement('canvas');
  const x = cv.getContext('2d');
  const font = '600 44px ui-monospace, Menlo, Consolas, monospace';
  x.font = font;
  const spaced = text.split('').join('\u2009');
  cv.width = Math.ceil(x.measureText(spaced).width) + 40;
  cv.height = 72;
  x.font = font;
  x.fillStyle = color;
  x.shadowColor = color;
  x.shadowBlur = 14;
  x.textBaseline = 'middle';
  x.fillText(spaced, 20, 36);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  sp.scale.set((cv.width / cv.height) * scale, scale, 1);
  return sp;
}
const sunLabel = label('ALVARO', '#ffe2a8', 1.6);
sunLabel.position.set(0, -5.4, 0);
system.add(sunLabel);
const planetLabel = label('SPOTIFY', '#1ed760', 1.4);
planetLabel.position.set(0, 3.6, 0);
root.add(planetLabel);

/* Órbitas: la de Spotify y dos vacías para los próximos planetas */
function ring(radius, color, opacity, dashed) {
  const pts = [];
  for (let k = 0; k <= 256; k++) {
    const t = (k / 256) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(t) * radius, 0, Math.sin(t) * radius));
  }
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const m = dashed
    ? new THREE.LineDashedMaterial({ color, transparent: true, opacity, dashSize: 0.8, gapSize: 0.9 })
    : new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const line = new THREE.Line(g, m);
  if (dashed) line.computeLineDistances();
  system.add(line);
  return line;
}
ring(ORBIT_R, 0x1ed760, 0.35, false);
ring(31, 0xa855f7, 0.28, true);
ring(41, 0xa855f7, 0.2, true);

/* ───────────── Datos → objetos 3D ───────────── */
const interactive = []; // mallas con las que se puede interactuar
const moons = [];       // { pivot, spin, mesh, speed, name }
const bars = [];
let selected = null;

function buildBars(byDay) {
  const max = Math.max(1, ...byDay.map((d) => d.minutes));
  byDay.forEach((d, i) => {
    if (!d.minutes) return;
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const h = 0.12 + (d.minutes / max) * 1.25;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 1, 0.17),
      new THREE.MeshStandardMaterial({ color: GREEN, emissive: GREEN, emissiveIntensity: 0.7, roughness: 0.4 }),
    );
    mesh.scale.y = h;
    mesh.position.copy(dir).multiplyScalar(2.02 + h / 2);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    mesh.userData = { kind: 'day', label: d.label, minutes: d.minutes };
    root.add(mesh);
    bars.push(mesh);
    interactive.push(mesh);
  });
}

function buildMoons(artists) {
  artists.slice(0, 5).forEach((a, i) => {
    const radius = 3.5 + i * 0.85;
    const tilt = new THREE.Group();
    tilt.rotation.x = (i % 2 ? 1 : -1) * (0.18 + i * 0.07);
    tilt.rotation.z = i * 0.35;
    const spin = new THREE.Group();
    spin.rotation.y = (i / 5) * Math.PI * 2 + 0.6;
    tilt.add(spin);

    const pts = [];
    for (let k = 0; k < 160; k++) {
      const t = (k / 160) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(t) * radius, 0, Math.sin(t) * radius));
    }
    const orbit = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.28 }));
    tilt.add(orbit);

    const size = 0.13 + Math.sqrt(a.plays) * 0.07;
    const color = MOON_COLORS[i % MOON_COLORS.length];
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 32, 24),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.55 }),
    );
    mesh.position.x = radius;
    mesh.userData = { kind: 'artist', name: a.name, plays: a.plays, base: size };
    spin.add(mesh);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    halo.scale.setScalar(size * 5);
    mesh.add(halo);

    root.add(tilt);
    moons.push({ spin, mesh, speed: 0.38 / Math.sqrt(i + 1.4), name: a.name });
    interactive.push(mesh);
  });
}

/* ───────────── HUD ───────────── */
let data = null;
let tab = 'songs';

function countUp(node, to) {
  if (!MOTION) { node.textContent = String(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min((t - t0) / 900, 1);
    node.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function row(rank, title, sub, value, pct, attrs = {}) {
  const li = el('li');
  li.append(el('span', 'n', String(rank).padStart(2, '0')));
  const t = el('span', 't', title);
  if (sub) t.append(el('span', 'u', sub));
  li.append(t, el('span', 'p', value));
  if (pct != null) { const b = el('i', 'bar'); b.style.width = `${Math.max(4, pct * 100)}%`; li.append(b); }
  Object.entries(attrs).forEach(([k, v]) => li.setAttribute(k, v));
  return li;
}

function renderRank() {
  const list = $('rank-list');
  list.replaceChildren();
  if (!data) return;
  if (tab === 'songs') {
    const max = Math.max(1, ...data.topSongs.map((s) => s.plays));
    data.topSongs.forEach((s, i) => list.append(row(i + 1, s.name, s.artist, `${s.plays} rep.`, s.plays / max)));
  } else if (tab === 'artists') {
    const max = Math.max(1, ...data.topArtists.map((a) => a.plays));
    data.topArtists.forEach((a, i) => {
      const li = row(i + 1, a.name, null, `${a.plays} rep.`, a.plays / max, { 'data-artist': a.name });
      if (a.name === selected) li.classList.add('sel');
      li.addEventListener('click', () => selectArtist(a.name === selected ? null : a.name));
      list.append(li);
    });
  } else {
    if (!data.pastWeeks.length) list.append(el('li', null, 'Aún no hay semanas anteriores registradas.'));
    data.pastWeeks.forEach((w, i) => list.append(row(i + 1, w.label, `${w.topSong.name} · ${plural(w.topSong.plays, 'rep.', 'rep.')}`, `${w.minutes} min`, null)));
  }
}

function renderFocus() {
  const box = $('focus');
  const a = data && selected ? data.topArtists.find((x) => x.name === selected) : null;
  box.hidden = !a;
  if (!a) return;
  $('focus-title').textContent = `${a.name} · ${a.plays} rep.`;
  const ul = $('focus-list');
  ul.replaceChildren();
  a.songs.forEach((s) => {
    const li = el('li', 'sub');
    li.append(el('span', 't', s.name), el('span', 'p', `${s.plays} rep.`));
    ul.append(li);
  });
}

function selectArtist(name) {
  selected = name;
  if (name && mode === 'system') setMode('planet');
  moons.forEach((m) => { m.mesh.userData.target = m.name === name ? 1.5 : 1; });
  if (name && tab !== 'artists') setTab('artists'); else renderRank();
  renderFocus();
}

function setTab(next) {
  tab = next;
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === next)));
  renderRank();
}
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

function fillHud(d) {
  $('week-label').textContent = d.weekLabel;
  countUp($('v-minutes'), d.minutes);
  $('v-plays').textContent = String(d.plays);
  $('v-artist').textContent = d.topArtist ? d.topArtist.name : '—';
  $('v-song').textContent = d.topSong ? d.topSong.name : '—';
  $('v-song-artist').textContent = d.topSong ? d.topSong.artist : '';
  $('source').textContent = d.source || '';
  renderRank();
}

/* ───────────── Interacción ───────────── */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(9, 9);
const tip = $('tip');
let hovered = null;
let dragging = false;
let moved = 0;
let last = { x: 0, y: 0 };
let vel = { x: 0, y: 0 };
const mouse = { x: 0, y: 0 };

function pick(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  pointer.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(mode === 'system' ? [planet] : interactive, false)[0];
  return hit ? hit.object : null;
}

function showTip(obj, x, y) {
  tip.replaceChildren();
  const u = obj.userData;
  if (u.kind === 'planet') {
    tip.append(el('b', null, 'Planeta Spotify'), el('span', null, data ? `${data.minutes} min esta semana · toca para entrar` : 'toca para entrar'));
  } else if (u.kind === 'artist') {
    tip.append(el('b', null, u.name), el('span', null, `${plural(u.plays, 'reproducción', 'reproducciones')} esta semana`));
  } else {
    tip.append(el('b', null, u.label), el('span', null, `${u.minutes} min`));
  }
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
  tip.hidden = false;
}

canvas.addEventListener('pointerdown', (e) => {
  dragging = true; moved = 0;
  last = { x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = (e.clientY / innerHeight) * 2 - 1;
  if (dragging) {
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    moved += Math.abs(dx) + Math.abs(dy);
    vel.x = dx * 0.005; vel.y = dy * 0.003;
    const target = mode === 'system' ? system : root;
    target.rotation.y += vel.x;
    target.rotation.x = Math.max(mode === 'system' ? -0.25 : -0.7, Math.min(mode === 'system' ? 0.6 : 0.7, target.rotation.x + vel.y));
    last = { x: e.clientX, y: e.clientY };
    tip.hidden = true;
    $('hint').classList.add('gone');
    return;
  }
  hovered = e.pointerType === 'mouse' ? pick(e.clientX, e.clientY) : null;
  canvas.classList.toggle('pointing', !!hovered);
  if (hovered) showTip(hovered, e.clientX, e.clientY); else tip.hidden = true;
});
canvas.addEventListener('pointerup', (e) => {
  dragging = false;
  canvas.classList.remove('dragging');
  if (moved < 6) {
    const obj = pick(e.clientX, e.clientY);
    if (obj && obj.userData.kind === 'planet') { tip.hidden = true; setMode('planet'); }
    else if (obj && obj.userData.kind === 'artist') selectArtist(obj.userData.name === selected ? null : obj.userData.name);
    else if (obj) showTip(obj, e.clientX, e.clientY);
    else if (selected) selectArtist(null);
  }
});
canvas.addEventListener('pointerleave', () => { tip.hidden = true; hovered = null; });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (mode === 'system') sysZoom = Math.min(1.6, Math.max(0.55, sysZoom + e.deltaY * 0.0008));
  else baseZ = Math.min(18, Math.max(7, baseZ + e.deltaY * 0.01));
}, { passive: false });

/* ───────────── Tamaño y bucle ───────────── */
let baseZ = 12;
let sysDist = 62;
let sysZoom = 1;
let mode = 'system';
const camLook = new THREE.Vector3();
const want = new THREE.Vector3();
const wantLook = new THREE.Vector3();
const planetPos = new THREE.Vector3();

function setMode(next) {
  mode = next;
  vel.x = vel.y = 0;
  document.querySelectorAll('.mod[data-mode]').forEach((b) => {
    const on = b.dataset.mode === next;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
  document.body.classList.toggle('mode-system', next === 'system');
  $('brand-sub').textContent = next === 'system' ? 'SISTEMA ALVARO' : 'PLANETA 01 — SPOTIFY';
  const hint = $('hint');
  hint.classList.remove('gone');
  hint.textContent = next === 'system' ? 'Toca el planeta Spotify para entrar' : 'Arrastra para girar · toca una luna o una barra';
  if (next === 'system' && selected) selectArtist(null);
}
document.querySelectorAll('.mod[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode === 'planet') setMode('system'); });
setMode('system');

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  baseZ = camera.aspect < 0.8 ? 17 : camera.aspect < 1.2 ? 14.5 : 12;
  sysDist = camera.aspect < 0.8 ? 96 : camera.aspect < 1.2 ? 80 : 62;
  camera.updateProjectionMatrix();
  starsFar.material.uniforms.uSize.value = 2.4 * renderer.getPixelRatio();
  starsNear.material.uniforms.uSize.value = 4.2 * renderer.getPixelRatio();
}
new ResizeObserver(resize).observe(stage);
resize();

let lastT = performance.now();
let elapsed = 0;
let raf = 0;
function frame() {
  raf = requestAnimationFrame(frame);
  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  elapsed += dt;
  const t = elapsed;

  orbitPivot.rotation.y += dt * 0.035 * MOTION; // Spotify da la vuelta a la estrella
  star.rotation.y += dt * 0.05 * MOTION;
  coronas.forEach((c, i) => { const k = 1 + Math.sin(t * (0.8 + i * 0.3)) * 0.04 * MOTION; c.scale.set(c.userData.base * k, c.userData.base * k, 1); });
  planetLabel.material.opacity += ((mode === 'system' ? 1 : 0) - planetLabel.material.opacity) * 0.08;
  planetLabel.visible = mode === 'system';
  sunLabel.material.opacity += ((mode === 'system' ? 1 : 0.25) - sunLabel.material.opacity) * 0.08;
  planet.rotation.y += dt * 0.07 * MOTION;
  bars.forEach((b) => { b.visible = mode === 'planet'; });
  atmosphere.rotation.y = planet.rotation.y;
  starsFar.rotation.y += dt * 0.004 * MOTION;
  starsNear.rotation.y -= dt * 0.007 * MOTION;
  starsFar.material.uniforms.uTime.value = t;
  starsNear.material.uniforms.uTime.value = t;
  nebulas.forEach((n, i) => { n.material.opacity += Math.sin(t * 0.2 + i) * 0.0004 * MOTION; });

  if (!dragging) {
    (mode === 'system' ? system : root).rotation.y += vel.x; // inercia
    vel.x *= 0.94; vel.y *= 0.9;
    root.rotation.y += dt * 0.025 * MOTION;
  }
  root.getWorldPosition(planetPos);
  if (mode === 'system') {
    const d = sysDist * sysZoom;
    want.set(mouse.x * 2 * MOTION, d * 0.42 - mouse.y * 2 * MOTION, d);
    wantLook.set(0, 0, 0);
  } else {
    want.set(planetPos.x + mouse.x * 0.7 * MOTION, planetPos.y + 1.4 - mouse.y * 0.5 * MOTION, planetPos.z + baseZ);
    wantLook.copy(planetPos);
  }
  const k = MOTION ? 0.06 : 1;
  camera.position.lerp(want, k);
  camLook.lerp(wantLook, MOTION ? 0.1 : 1);
  camera.lookAt(camLook);

  moons.forEach((m) => {
    m.spin.rotation.y += dt * m.speed * MOTION;
    const target = m.mesh.userData.target || 1;
    const s = m.mesh.scale.x + (target - m.mesh.scale.x) * 0.12;
    m.mesh.scale.setScalar(s);
  });
  bars.forEach((b, i) => { b.material.emissiveIntensity = 0.55 + Math.sin(t * 2 + i) * 0.15 * MOTION; });

  renderer.render(scene, camera);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelAnimationFrame(raf);
  else { lastT = performance.now(); frame(); }
});

/* ───────────── Arranque ───────────── */
async function boot() {
  const status = $('status');
  try {
    const res = await fetch('./data/spotify.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch (err) {
    status.textContent = 'Sin señal: no pude cargar los datos de Spotify';
    status.hidden = false;
    console.error(err);
    frame();
    return;
  }
  buildBars(data.byDay);
  buildMoons(data.topArtists);
  fillHud(data);
  frame();
  window.__ready = true;
}
boot();
