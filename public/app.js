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
const HEVY_R = 31;
const hevyPivot = new THREE.Group();
hevyPivot.rotation.y = 5.1;
system.add(hevyPivot);
const hevyRoot = new THREE.Group(); // el planeta Hevy con sus lunas y barras
hevyRoot.position.x = HEVY_R;
hevyRoot.rotation.z = -0.25;
hevyPivot.add(hevyRoot);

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
planet.userData.planet = 'spotify';

function hevyTexture() {
  const W = 1024, H = 512;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H);
  [[0, '#071a3a'], [0.25, '#0f3f86'], [0.5, '#1f7ae0'], [0.72, '#0f3f86'], [1, '#071a3a']].forEach(([o, c]) => g.addColorStop(o, c));
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
    const y = Math.random() * H, h = 2 + Math.random() * 18;
    x.fillStyle = `rgba(${150 + Math.random() * 100 | 0},${200 + Math.random() * 55 | 0},255,${0.04 + Math.random() * 0.12})`;
    x.fillRect(0, y, W, h);
  }
  for (let i = 0; i < 90; i++) {
    const cx = Math.random() * W, cy = H * (0.2 + Math.random() * 0.6), rx = 10 + Math.random() * 50;
    x.fillStyle = `rgba(200,235,255,${0.05 + Math.random() * 0.1})`;
    x.beginPath(); x.ellipse(cx, cy, rx, rx * 0.25, 0, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const hevyPlanet = new THREE.Mesh(
  new THREE.SphereGeometry(1.7, 64, 48),
  new THREE.MeshStandardMaterial({ map: hevyTexture(), roughness: 0.7, emissive: 0x0a2a5a, emissiveIntensity: 0.45 }),
);
hevyPlanet.userData = { kind: 'planet', planet: 'hevy' };
hevyRoot.add(hevyPlanet);
const hevyAtmo = new THREE.Mesh(new THREE.SphereGeometry(1.84, 64, 48), atmosphere.material.clone());
hevyAtmo.material.uniforms.uColor.value = new THREE.Color(0x4aa8ff);
hevyRoot.add(hevyAtmo);
const hevyRing = new THREE.Mesh(
  new THREE.RingGeometry(2.3, 3.3, 128),
  new THREE.MeshBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
);
hevyRing.rotation.x = -Math.PI / 2 + 0.35;
hevyRoot.add(hevyRing);

scene.add(new THREE.AmbientLight(0x6d3fd1, 0.6));
const sunLight = new THREE.PointLight(0xffd2a0, 3.2, 0, 0); // la estrella ilumina todo el sistema
system.add(sunLight);

/* ───────────── El centro: agujero negro (estilo Gargantua) ───────────── */
const BH_R = 2.6;
const DISK_IN = BH_R * 1.45, DISK_OUT = BH_R * 4.4;
const bhGroup = new THREE.Group();
system.add(bhGroup);
const BH_NOISE = `
  float bh_h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float bh_n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(bh_h(i), bh_h(i + vec2(1, 0)), f.x), mix(bh_h(i + vec2(0, 1)), bh_h(i + vec2(1, 1)), f.x), f.y); }
  float bh_f(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * bh_n(p); p *= 2.1; a *= 0.5; } return v; }
`;
// Horizonte de eventos: negro puro, tapa lo que está detrás
const horizon = new THREE.Mesh(new THREE.SphereGeometry(BH_R, 64, 48), new THREE.MeshBasicMaterial({ color: 0x000000 }));
bhGroup.add(horizon);
// Disco de acreción: más caliente adentro, gira más rápido cerca del centro, un lado más brillante (Doppler)
const diskMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uCam: { value: 0 } },
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform float uTime, uCam; varying vec2 vP;
    ${BH_NOISE}
    void main(){
      float r = length(vP); float a = atan(vP.y, vP.x);
      float t = clamp((r - ${DISK_IN.toFixed(3)}) / ${(DISK_OUT - DISK_IN).toFixed(3)}, 0.0, 1.0);
      float sw = a + uTime * (0.9 / (0.25 + t));
      float n = bh_f(vec2(sw * 3.0, r * 1.6));
      float streak = bh_f(vec2(sw * 9.0, r * 5.0));
      vec3 hot = vec3(1.0, 0.96, 0.88), mid = vec3(1.0, 0.6, 0.22), cool = vec3(0.62, 0.16, 0.42);
      vec3 col = mix(hot, mid, smoothstep(0.0, 0.35, t));
      col = mix(col, cool, smoothstep(0.35, 1.0, t));
      float inten = pow(1.0 - t, 1.5) * (0.45 + 0.8 * n + 0.35 * streak);
      float dop = 0.5 + 0.8 * (0.5 + 0.5 * sin(a - uCam));
      float alpha = clamp(inten * smoothstep(0.0, 0.03, t) * smoothstep(1.0, 0.7, t), 0.0, 1.0);
      gl_FragColor = vec4(col * inten * dop * 1.7 * alpha, alpha);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
const disk = new THREE.Mesh(new THREE.RingGeometry(DISK_IN, DISK_OUT, 256, 4), diskMat);
disk.rotation.x = -Math.PI / 2;
bhGroup.add(disk);
// Lente gravitacional: la parte de atrás del disco se ve doblada arriba y abajo del horizonte, más el anillo de fotones
const lensMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform float uTime; varying vec2 vUv;
    ${BH_NOISE}
    void main(){
      float S = ${(DISK_OUT * 0.75).toFixed(3)};
      vec2 p = (vUv - 0.5) * 2.0 * S;
      float r = length(p); float a = atan(p.y, p.x);
      float R = ${BH_R.toFixed(3)};
      float photon = exp(-pow((r - R * 1.06) / (R * 0.035), 2.0)) * 1.6;
      float t = clamp((r - R * 1.12) / (R * 1.6), 0.0, 1.0);
      float vert = 0.3 + 0.7 * pow(abs(sin(a)), 0.7);
      float n = bh_f(vec2((a + uTime * 0.5) * 4.0, r * 1.4));
      float lens = smoothstep(R * 1.08, R * 1.18, r) * pow(1.0 - t, 2.2) * vert * (0.55 + 0.6 * n);
      vec3 col = mix(vec3(1.0, 0.93, 0.8), vec3(1.0, 0.55, 0.2), t);
      float k = clamp(lens + photon, 0.0, 1.5);
      gl_FragColor = vec4(col * k, clamp(k, 0.0, 1.0));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const lens = new THREE.Mesh(new THREE.PlaneGeometry(DISK_OUT * 1.5, DISK_OUT * 1.5), lensMat);
bhGroup.add(lens);
const bhGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,150,70,0.45)', 'rgba(255,110,40,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
bhGlow.scale.set(34, 34, 1);
bhGroup.add(bhGlow);
// Estación central (Google Health): una esfera invisible para poder tocar el agujero negro
const bhHit = new THREE.Mesh(new THREE.SphereGeometry(BH_R * 2.2, 16, 12), new THREE.MeshBasicMaterial({ visible: false }));
bhHit.userData = { kind: 'planet', planet: 'health' };
bhGroup.add(bhHit);
const IDQ = new THREE.Quaternion();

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
const hevyLabel = label('HEVY', '#7cc4ff', 1.4);
hevyLabel.position.set(0, 3.4, 0);
hevyRoot.add(hevyLabel);
const healthLabel = label('HEALTH', '#f9a8d4', 1.4);
healthLabel.position.set(0, 5.2, 0);
system.add(healthLabel);

const PLANETS = {
  spotify: { root, mesh: planet, label: planetLabel, radius: 2, unit: 'min', name: 'Spotify', sub: 'PLANETA 01 SPOTIFY' },
  hevy: { root: hevyRoot, mesh: hevyPlanet, label: hevyLabel, radius: 1.7, unit: 'kg', name: 'Hevy', sub: 'PLANETA 02 HEVY' },
  // El agujero negro: barras de pie alrededor del disco, lunas más afuera y cámara más lejos
  health: { root: bhGroup, mesh: bhHit, label: healthLabel, radius: DISK_OUT + 0.6, unit: 'pasos', name: 'Health', sub: 'ESTACIÓN CENTRAL GOOGLE HEALTH', ring: true, moonR: DISK_OUT + 2.2, cam: 2.4 },
};
let active = 'spotify';
const P = () => PLANETS[active];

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
ring(HEVY_R, 0x4aa8ff, 0.35, false);
ring(41, 0xa855f7, 0.2, true);

/* ───────────── Datos → objetos 3D ───────────── */
const interactive = []; // mallas con las que se puede interactuar
const moons = [];       // { pivot, spin, mesh, speed, name }
const bars = [];
let selected = null;

function clearBars() {
  bars.forEach((b) => {
    if (b.parent) b.parent.remove(b);
    b.geometry.dispose();
    b.material.dispose();
    const k = interactive.indexOf(b);
    if (k >= 0) interactive.splice(k, 1);
  });
  bars.length = 0;
}

// Una barra por día (semana o mes) o por mes (año), alrededor del ecuador
function buildBars(buckets) {
  clearBars();
  const n = buckets.length;
  const max = Math.max(1, ...buckets.map((d) => d.minutes));
  if (P().ring) return; // Health: el agujero negro va limpio; los pasos están en la pestaña Actividad
  const w = n > 12 ? 0.08 : n > 7 ? 0.12 : 0.17;
  buckets.forEach((d, i) => {
    if (!d.minutes) return;
    const a = (i / n) * Math.PI * 2 + 0.3;
    const h = 0.12 + (d.minutes / max) * 1.25;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1, w),
      new THREE.MeshStandardMaterial({ color: GREEN, emissive: GREEN, emissiveIntensity: 0.7, roughness: 0.4 }),
    );
    mesh.scale.y = h;
    mesh.position.copy(dir).multiplyScalar(P().radius + 0.02 + h / 2);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    mesh.userData = { kind: 'day', label: d.label, minutes: d.minutes, unit: P().unit };
    P().root.add(mesh);
    bars.push(mesh);
    interactive.push(mesh);
  });
}

/* Lunas = artistas top. La luna se pinta con remolinos de los 3 colores de la foto;
   la foto flota encima como holograma. */
const NOISE_GLSL = `
  float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n3(p); p *= 2.03; a *= 0.5; } return v; }
`;

function moonMaterial(seed) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uC3: { value: new THREE.Color() },
      uTime: { value: 0 }, uSun: { value: new THREE.Vector3() }, uSel: { value: 0 }, uSeed: { value: seed },
    },
    vertexShader: `
      varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){
        vP = position;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uC1, uC2, uC3, uSun; uniform float uTime, uSel, uSeed;
      varying vec3 vP; varying vec3 vN; varying vec3 vW;
      ${NOISE_GLSL}
      void main(){
        vec3 p = normalize(vP) * 2.4 + uSeed * 7.0;
        vec3 q = vec3(fbm3(p + vec3(0.0, uTime * 0.06, 0.0)), fbm3(p + vec3(5.2, 1.3, 2.8) - uTime * 0.05), 0.0);
        float f = fbm3(p + 3.2 * q.xyx + vec3(0.0, 0.0, uTime * 0.04));
        vec3 col = mix(uC1, uC2, smoothstep(0.3, 0.62, f));
        col = mix(col, uC3, smoothstep(0.5, 0.78, f + (q.x - 0.5) * 0.6));
        vec3 N = normalize(vN);
        float d = max(dot(N, normalize(uSun - vW)), 0.0);
        float rim = pow(1.0 - max(dot(N, normalize(cameraPosition - vW)), 0.0), 3.0);
        vec3 c = col * (0.3 + 0.85 * d) + rim * mix(uC3, vec3(1.0), 0.35) * (0.45 + 0.6 * uSel);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function hologramMaterial(tint) {
  return new THREE.ShaderMaterial({
    uniforms: { uTex: { value: null }, uTint: { value: tint.clone() }, uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uTex; uniform vec3 uTint; uniform float uTime, uOpacity;
      varying vec2 vUv;
      float r1(float x){ return fract(sin(x) * 43758.5453); }
      void main(){
        vec2 uv = vUv;
        float burst = step(0.93, r1(floor(uTime * 6.0)));
        uv.x += burst * (r1(floor(uv.y * 32.0) + floor(uTime * 20.0)) - 0.5) * 0.07;
        // Trabajar en sRGB (como se ve la foto), subir contraste y volver a lineal
        vec3 sr = pow(texture2D(uTex, uv).rgb, vec3(1.0 / 2.2));
        float lum = dot(sr, vec3(0.299, 0.587, 0.114));
        sr = clamp((sr - 0.45) * 1.55 + 0.52, 0.0, 1.0);
        vec3 tintS = pow(uTint, vec3(1.0 / 2.2));
        vec3 holo = mix(sr, tintS * (0.25 + lum * 1.1), 0.15);
        float scan = 0.86 + 0.14 * sin(uv.y * 260.0 - uTime * 7.0);
        float band = 1.0 + 0.25 * smoothstep(0.0, 0.04, abs(fract(uv.y * 1.2 - uTime * 0.35) - 0.5) - 0.46);
        float d = length(vUv - 0.5);
        float mask = smoothstep(0.47, 0.43, d);
        float ring = smoothstep(0.43, 0.46, d) * smoothstep(0.5, 0.47, d);
        float vign = smoothstep(0.47, 0.25, d);                     // bordes un poco más oscuros
        float flick = 0.95 + 0.05 * sin(uTime * 23.0) * sin(uTime * 7.3);
        vec3 bg = vec3(0.03, 0.01, 0.08);
        vec3 cS = mix(bg, holo * scan * band, 0.75 + 0.25 * vign);
        vec3 c = pow(cS, vec3(2.2)) * mask + uTint * ring * 2.2;
        float a = clamp(mask * 0.97 + ring, 0.0, 1.0) * flick * uOpacity;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide,
  });
}

function setPalette(m, colors) {
  const [a, b, c] = colors;
  m.mat.uniforms.uC1.value.copy(a);
  m.mat.uniforms.uC2.value.copy(b);
  m.mat.uniforms.uC3.value.copy(c);
  m.halo.material.color.copy(c);
  m.holo.material.uniforms.uTint.value.copy(c).lerp(new THREE.Color(0x9ff5ff), 0.35);
}

function defaultPalette(hex) {
  const base = new THREE.Color(hex);
  return [base.clone().multiplyScalar(0.35), base.clone(), base.clone().lerp(new THREE.Color(0xffffff), 0.45)];
}

// 3 colores dominantes de la foto (k-means simple sobre una miniatura)
function paletteFromImage(img) {
  const S = 40;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, S, S);
  const px = x.getImageData(0, 0, S, S).data; // lanza error si la imagen no permite CORS
  const pts = [];
  for (let i = 0; i < px.length; i += 4) pts.push([px[i], px[i + 1], px[i + 2]]);
  const lum = (p) => p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114;
  pts.sort((p, q) => lum(p) - lum(q));
  let cs = [0.2, 0.5, 0.8].map((k) => pts[Math.floor(k * (pts.length - 1))].slice());
  let groups = [];
  for (let it = 0; it < 8; it++) {
    groups = cs.map(() => []);
    pts.forEach((p) => {
      let best = 0, bd = Infinity;
      cs.forEach((c, j) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; best = j; } });
      groups[best].push(p);
    });
    cs = groups.map((g, j) => (g.length ? [0, 1, 2].map((k) => g.reduce((acc, p) => acc + p[k], 0) / g.length) : cs[j]));
  }
  return cs
    .map((c, j) => ({ c, n: groups[j].length }))
    .sort((a, b) => lum(a.c) - lum(b.c)) // oscuro → claro, para que los remolinos tengan contraste
    .map(({ c }) => {
      const col = new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
      const hsl = {};
      col.getHSL(hsl);
      return col.setHSL(hsl.h, Math.min(1, hsl.s * 1.3 + 0.05), Math.min(0.72, Math.max(0.16, hsl.l)));
    });
}

const imageCache = new Map(); // url → Promise<{ palette, tex } | null>
function getImage(url) {
  if (!imageCache.has(url)) {
    imageCache.set(url, new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const palette = paletteFromImage(img);
          const tex = new THREE.Texture(img);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          resolve({ palette, tex });
        } catch (err) {
          console.warn('Sin colores de la foto (CORS):', err.message);
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    }));
  }
  return imageCache.get(url);
}

function loadArtistImage(m, url) {
  if (!url) return;
  getImage(url).then((r) => {
    if (!r || !moons.includes(m)) return;
    setPalette(m, r.palette);
    m.holo.material.uniforms.uTex.value = r.tex;
    m.hasPhoto = true;
  });
}

function clearMoons() {
  moons.forEach((m) => {
    if (m.tilt.parent) m.tilt.parent.remove(m.tilt);
    holoGroup.remove(m.holo);
    m.tilt.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    m.holo.geometry.dispose();
    m.holo.material.dispose();
    const k = interactive.indexOf(m.mesh);
    if (k >= 0) interactive.splice(k, 1);
  });
  moons.length = 0;
}

const holoGroup = new THREE.Group();
scene.add(holoGroup);

function buildMoons(artists) {
  clearMoons();
  artists.slice(0, 5).forEach((a, i) => {
    const radius = P().moonR ? P().moonR + i * 1.4 : 3.5 + i * 0.85;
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
    tilt.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.28 })));

    const size = (0.16 + Math.sqrt(a.plays) * 0.08) * (P().moonR ? 1.8 : 1);
    const mat = moonMaterial(i + 1);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 48, 32), mat);
    mesh.position.x = radius;
    mesh.userData = { kind: 'artist', name: a.name, plays: a.plays, base: size };
    spin.add(mesh);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.45 }));
    halo.scale.setScalar(size * 4.5);
    mesh.add(halo);

    const holo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hologramMaterial(new THREE.Color(0x9ff5ff)));
    holo.visible = false;
    holoGroup.add(holo);

    P().root.add(tilt);
    const m = { tilt, spin, mesh, mat, halo, holo, size, speed: 0.38 / Math.sqrt(i + 1.4), name: a.name, hasPhoto: false, show: 0 };
    setPalette(m, defaultPalette(MOON_COLORS[i % MOON_COLORS.length]));
    moons.push(m);
    interactive.push(mesh);
    loadArtistImage(m, a.image);
  });
}

/* ───────────── HUD ───────────── */
const dsets = {};  // JSON por planeta
let data = null;   // el JSON del planeta activo
let cur = null;    // el periodo que se está viendo
let gran = 'week'; // week | month | year
let tab = 'songs';
const KIND = { week: 'Semana', month: 'Mes', year: 'Año' };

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

function thumb(url, round) {
  const im = el('img', round ? 'th round' : 'th');
  im.alt = '';
  im.loading = 'lazy';
  im.referrerPolicy = 'no-referrer';
  const drop = () => { const li = im.parentElement; if (li && li.tagName === 'LI') li.classList.add('noimg'); im.remove(); };
  im.addEventListener('error', drop);
  if (url) im.src = url; else queueMicrotask(drop);
  return im;
}

function row(rank, title, sub, value, pct, attrs = {}, img = null) {
  const li = el('li');
  li.append(el('span', 'n', String(rank).padStart(2, '0')));
  if (img) li.append(img); else li.classList.add('noimg');
  const t = el('span', 't', title);
  if (sub) t.append(el('span', 'u', sub));
  li.append(t, el('span', 'p', value));
  if (pct != null) { const b = el('i', 'bar'); b.style.width = `${Math.max(4, pct * 100)}%`; li.append(b); }
  Object.entries(attrs).forEach(([k, v]) => li.setAttribute(k, v));
  return li;
}

const kg = (n) => `${Math.round(n).toLocaleString('es-HN')} kg`;

/* ───────────── Hevy: entrenos, comparación y progreso ───────────── */
let selW = null; // id del entreno abierto en la pestaña Entrenos (null = el más reciente del periodo)
const hevyWorkouts = () => (dsets.hevy && dsets.hevy.workouts) || [];
const fmt = (n) => String(Math.round(n * 10) / 10).replace(/\.0$/, '');
const topSet = (sets) => sets.reduce((b, x) => (!b || x[0] > b[0] || (x[0] === b[0] && (x[1] > b[1] || (x[1] === b[1] && (x[2] || 0) > (b[2] || 0)))) ? x : b), null);
const secTxt = (t) => (t >= 120 ? `${fmt(t / 60)} min` : `${t} s`);
const setTxt = (x) => (x[2] && !x[1] ? secTxt(x[2]) : x[0] ? `${fmt(x[0])} kg × ${x[1]}` : `${x[1]} reps`);
// Puntaje de una serie para ver progreso: 1RM estimado (Epley); sin peso, las reps; sin reps, los segundos
const score = (x) => (x[0] ? x[0] * (1 + x[1] / 30) : x[1] || x[2] || 0);

function workoutsIn(period) {
  if (!period) return [];
  const all = hevyWorkouts();
  if (gran === 'week') {
    const end = isoUTC(new Date(Date.parse(`${period.key}T00:00:00Z`) + 6 * 86400000));
    return all.filter((w) => w.date >= period.key && w.date <= end);
  }
  return all.filter((w) => w.date.startsWith(period.key));
}

function prevSame(w) {
  const all = hevyWorkouts();
  for (let i = all.indexOf(w) - 1; i >= 0; i--) if (all[i].title === w.title) return all[i];
  return null;
}

// Mejor puntaje por entreno de un ejercicio, hasta la fecha `upTo` (incluida)
function exHistory(name, upTo) {
  const out = [];
  for (const w of hevyWorkouts()) {
    if (upTo && w.id > upTo) break;
    const e = w.ex.find((x) => x.n === name);
    if (e) out.push(Math.max(...e.s.map(score)));
  }
  return out.slice(-12);
}

function spark(vals, w = 56, h = 18) {
  if (vals.length < 2) return null;
  const NS = 'http://www.w3.org/2000/svg';
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const pts = vals.map((v, i) => [2 + (i * (w - 4)) / (vals.length - 1), h - 3 - ((v - lo) / span) * (h - 6)]);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  svg.setAttribute('class', 'spark');
  const line = document.createElementNS(NS, 'polyline');
  line.setAttribute('points', pts.map((q) => q.join(',')).join(' '));
  svg.append(line);
  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('cx', pts[pts.length - 1][0]);
  dot.setAttribute('cy', pts[pts.length - 1][1]);
  dot.setAttribute('r', 2.2);
  svg.append(dot);
  return svg;
}

// Diferencia de la mejor serie contra la última vez de la misma rutina
function deltaOf(cur, prev) {
  if (!prev) return ['new', 'nuevo'];
  const a = topSet(cur), b = topSet(prev);
  const d = (x, unit) => `${x > 0 ? '▲ +' : '▼ −'}${unit === 's' ? secTxt(Math.abs(x)) : `${fmt(Math.abs(x))} ${unit === 'reps' && Math.abs(x) === 1 ? 'rep' : unit}`}`;
  if (Math.abs(a[0] - b[0]) > 0.01) return [a[0] > b[0] ? 'up' : 'down', d(a[0] - b[0], 'kg')];
  if (a[1] !== b[1]) return [a[1] > b[1] ? 'up' : 'down', d(a[1] - b[1], 'reps')];
  if ((a[2] || 0) !== (b[2] || 0)) return [a[2] > b[2] ? 'up' : 'down', d((a[2] || 0) - (b[2] || 0), 's')];
  const v = (sets) => sets.reduce((t, x) => t + x[0] * x[1], 0);
  const dv = v(cur) - v(prev);
  return Math.abs(dv) < 1 ? ['same', '='] : [dv > 0 ? 'up' : 'down', d(dv, 'kg vol.')];
}

function setsSummary(sets) {
  const same = sets.every((x) => x[0] === sets[0][0] && x[1] === sets[0][1] && (x[2] || 0) === (sets[0][2] || 0));
  return same ? `${sets.length} × ${setTxt(sets[0])}` : sets.map((x) => (x[2] && !x[1] ? secTxt(x[2]) : x[0] ? `${fmt(x[0])}×${x[1]}` : `${x[1]}`)).join(', ');
}

function renderWorkoutDetail(w, box) {
  const prev = prevSame(w);
  $('focus-title').textContent = `${w.title}, ${w.label}`;
  const ul = $('focus-list');
  ul.replaceChildren();
  const head = el('li', 'sub noimg');
  if (prev) {
    const pct = prev.vol ? Math.round(((w.vol - prev.vol) / prev.vol) * 100) : 0;
    head.append(el('span', 't', `vs. ${prev.label} (misma rutina)`), el('span', `p delta ${pct > 0 ? 'up' : pct < 0 ? 'down' : 'same'}`, `${kg(w.vol)} ${pct > 0 ? '▲' : pct < 0 ? '▼' : '='} ${Math.abs(pct)}%`));
  } else {
    head.append(el('span', 't', 'Primera vez que registras esta rutina'), el('span', 'p', kg(w.vol)));
  }
  ul.append(head);
  fitbitFor(w).forEach((x) => { // lo que midió la Charge 6 a la misma hora
    const li = el('li', 'sub noimg fit');
    li.title = `Charge 6, ${clock(x.start)} a ${clock(x.end)}${x.azm ? `, ${x.azm} min en zona` : ''}`;
    li.append(el('span', 't', `❤ ${x.name} ${clock(x.start)}`), el('span', 'p', [x.hr ? `${x.hr} lpm` : '', `${num(x.kcal)} kcal`].filter(Boolean).join(', ')));
    ul.append(li);
  });
  w.ex.forEach((e) => {
    const pe = prev && prev.ex.find((x) => x.n === e.n);
    const [cls, txt] = deltaOf(e.s, pe && pe.s);
    const li = el('li', 'ex');
    const left = el('span', 't', e.n);
    left.append(el('span', 'u', setsSummary(e.s)));
    const right = el('span', 'r');
    const sp = spark(exHistory(e.n, w.id));
    if (sp) right.append(sp);
    right.append(el('span', `delta ${cls}`, txt));
    li.append(left, right);
    ul.append(li);
  });
  box.hidden = false;
}

/* ───────────── Google Health (Fitbit): sueño, pulso, pasos y ejercicios ───────────── */
const OFF = -6 * 3600 * 1000;
const healthDays = () => (dsets.health && dsets.health.days) || [];
const healthEx = () => (dsets.health && dsets.health.exercises) || [];
const hm = (min) => (min ? `${Math.floor(min / 60)} h ${pad2(Math.round(min % 60))} min` : '—');
const num = (n) => Math.round(n).toLocaleString('es-HN');
const DIAS_C = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const dayLabel = (date) => { const d = new Date(`${date}T00:00:00Z`); return `${DIAS_C[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${MES[d.getUTCMonth()]}`; };
const clock = (iso) => { const d = new Date(Date.parse(iso) + OFF); return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`; };

function inPeriod(date, period) {
  if (!period) return false;
  if (gran === 'week') return date >= period.key && date <= isoUTC(new Date(Date.parse(`${period.key}T00:00:00Z`) + 6 * 86400000));
  return date.startsWith(period.key);
}

// Hevy da los detalles (ejercicios, series); la Charge 6 da el cuerpo (pulso, calorías). Se empatan por horario.
const hevySpan = (w) => { const s = Date.parse(`${w.id}:00Z`) - OFF; return [s, s + w.minutes * 60000]; };
const exSpan = (x) => [Date.parse(x.start), Date.parse(x.end)];
const overlaps = ([a, b], [c, d]) => Math.min(b, d) - Math.max(a, c) > 5 * 60000;
const fitbitFor = (w) => healthEx().filter((x) => overlaps(hevySpan(w), exSpan(x)));
const hevyFor = (x) => hevyWorkouts().find((w) => overlaps(hevySpan(w), exSpan(x)));

const moonList = (c) => (active === 'hevy'
  ? c.topExercises.map((e) => ({ name: e.name, plays: e.sets, image: '' }))
  : active === 'health' ? c.topTypes.map((t) => ({ name: t.name, plays: t.count, image: '' }))
  : c.topArtists);
const moonTab = () => (active === 'spotify' ? 'artists' : active === 'health' ? 'history' : 'songs');

function renderRank() {
  const list = $('rank-list');
  list.replaceChildren();
  if (!cur) return;
  const hv = active === 'hevy';
  const hl = active === 'health';
  document.body.classList.toggle('in-health', hl);
  list.hidden = hl;
  $('hview').hidden = !hl;
  if (hl) { renderHealthView(); return; }
  if (tab === 'songs' && hv) {
    const max = Math.max(1, ...cur.topExercises.map((e) => e.sets));
    cur.topExercises.forEach((e, i) => {
      const best = e.bestKg ? `${e.bestKg} kg × ${e.bestReps}` : `${e.bestReps} reps`;
      const li = row(i + 1, e.name, `Mejor: ${best}`, `${e.sets} series`, e.sets / max, { 'data-artist': e.name });
      if (e.name === selected) li.classList.add('sel');
      li.addEventListener('click', () => selectArtist(e.name === selected ? null : e.name));
      list.append(li);
    });
  } else if (tab === 'artists' && hv) {
    const ws = workoutsIn(cur).slice().reverse();
    const max = Math.max(1, ...ws.map((w) => w.vol));
    const open = selW || (ws[0] && ws[0].id);
    ws.forEach((w, i) => {
      const li = row(i + 1, w.title, `${w.label}, ${w.minutes} min, ${w.sets} series`, kg(w.vol), w.vol / max, { 'data-artist': '' });
      if (w.id === open) li.classList.add('sel');
      li.addEventListener('click', () => { selW = w.id; renderRank(); renderFocus(); });
      list.append(li);
    });
  } else if (tab === 'songs') {
    const max = Math.max(1, ...cur.topSongs.map((x) => x.plays));
    cur.topSongs.forEach((x, i) => list.append(row(i + 1, x.name, x.artist, `${x.plays} rep.`, x.plays / max, {}, thumb(x.cover))));
  } else if (tab === 'artists') {
    const max = Math.max(1, ...cur.topArtists.map((a) => a.plays));
    cur.topArtists.forEach((a, i) => {
      const li = row(i + 1, a.name, null, `${a.plays} rep.`, a.plays / max, { 'data-artist': a.name }, thumb(a.image, true));
      if (a.name === selected) li.classList.add('sel');
      li.addEventListener('click', () => selectArtist(a.name === selected ? null : a.name));
      list.append(li);
    });
  } else {
    const all = data.periods[gran].slice().reverse();
    const val = (p) => (hv ? p.volume : p.minutes);
    const max = Math.max(1, ...all.map(val));
    all.forEach((p, i) => {
      const sub = hv
        ? `${p.workouts} entrenos${p.topExercise ? `, más hecho: ${p.topExercise.name}` : ''}`
        : (p.topSong ? `${p.topSong.name}, ${p.topSong.plays} rep.` : '');
      const li = row(i + 1, p.label, sub, hv ? kg(p.volume) : `${p.minutes} min`, val(p) / max, { 'data-artist': '' }, hv ? null : thumb(p.topSong && p.topSong.cover));
      if (p.key === cur.key) li.classList.add('sel');
      li.addEventListener('click', () => selectPeriod(p.key));
      list.append(li);
    });
  }
}

/* ───────────── Estación Health: tarjetas y vistas por tema ───────────── */
const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => { const n = document.createElementNS(SVGNS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); return n; };
const STAGES = [ // orden fijo; paleta validada sobre el fondo oscuro
  ['deep', 'Profundo', '#7366f0'], ['light', 'Ligero', '#9a78e6'], ['rem', 'REM', '#1fa8c0'], ['awake', 'Despierto', '#db5c9c'],
];
const GOAL_STEPS = 10000;
const PREV_TXT = { week: 'la semana anterior', month: 'el mes anterior', year: 'el año anterior' };
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const hmShort = (min) => (min ? `${Math.floor(min / 60)} h ${pad2(Math.round(min % 60))}` : '');
const toMin = (t) => (t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null);
const fromNight = (t) => ((toMin(t) - 20 * 60 + 1440) % 1440); // minutos desde las 20:00
const periodDays = (p) => healthDays().filter((d) => inPeriod(d.date, p));
const shortDay = (date) => { const d = new Date(`${date}T00:00:00Z`); return `${DIAS_C[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()}`; };

// Las métricas de las tarjetas, por periodo. `better`: 1 = subir es bueno, -1 = bajar es bueno.
const HMETRICS = [
  { key: 'sleep', label: 'Sueño promedio', val: (p) => p.sleepAvg, show: (v) => hmShort(v), unit: '', dfmt: (x) => `${Math.round(Math.abs(x))} min`, better: 1, wide: true },
  { key: 'rhr', label: 'Pulso en reposo', val: (p) => p.rhr, show: (v) => String(Math.round(v)), unit: 'lpm', dfmt: (x) => `${Math.round(Math.abs(x))} lpm`, better: -1 },
  { key: 'hrv', label: 'HRV', val: (p) => p.hrv, show: (v) => String(Math.round(v)), unit: 'ms', dfmt: (x) => `${Math.round(Math.abs(x))} ms`, better: 1 },
  { key: 'steps', label: 'Pasos al día', val: (p) => p.avgSteps, show: (v) => num(v), unit: '', dfmt: null, better: 1 },
  { key: 'azm', label: 'Minutos en zona', val: (p) => p.azm, perDay: true, show: (v) => num(v), unit: 'min', dfmt: null, better: 1 },
];

function renderHealthCards(d) {
  const box = $('hcards');
  box.replaceChildren();
  const list = data.periods[gran];
  const i = list.indexOf(d);
  const prev = i > 0 ? list[i - 1] : null;
  const nd = (p) => Math.max(1, periodDays(p).filter((x) => x.steps || x.sleep).length);
  HMETRICS.forEach((m) => {
    const card = el('div', `card hc${m.wide ? ' wide' : ''}`);
    card.append(el('div', 'k', m.label));
    const v = m.val(d);
    const rowEl = el('div', 'hrow');
    const val = el('div', 'v', v ? m.show(v) : 'sin datos');
    if (v && m.unit) val.append(el('small', null, ` ${m.unit}`));
    rowEl.append(val);
    const hist = list.slice(Math.max(0, i - 7), i + 1).map(m.val).filter((x) => x);
    const sp = spark(hist, m.wide ? 120 : 64, m.wide ? 28 : 20);
    if (sp) rowEl.append(sp);
    card.append(rowEl);
    const pv = prev && m.val(prev);
    if (v && pv) {
      // Pasos y minutos en zona: en %, y los minutos se comparan por día (el periodo actual puede ir a medias)
      const a = m.perDay ? v / nd(d) : v, b = m.perDay ? pv / nd(prev) : pv;
      const diff = a - b;
      const txt = m.dfmt ? m.dfmt(diff) : `${Math.abs(Math.round((diff / b) * 100))}%`;
      const same = m.dfmt ? Math.round(Math.abs(diff)) === 0 : Math.abs(diff / b) < 0.01;
      const good = diff * m.better > 0;
      card.append(el('div', `delta ${same ? 'same' : good ? 'up' : 'down'}`, same ? '= igual' : `${diff > 0 ? '▲' : '▼'} ${txt}`));
    } else {
      card.append(el('div', 'delta same', prev ? 'sin comparación' : 'primer periodo'));
    }
    box.append(card);
  });
  box.append(el('p', 'hnote', `Flechas: cambio contra ${PREV_TXT[gran]}. Verde es mejor y naranja peor (el pulso en reposo mejora cuando baja).`));
}

function renderHealthView() {
  const box = $('hview');
  box.replaceChildren();
  if (!cur) return;
  if (tab === 'songs') healthSleep(box);
  else if (tab === 'artists') healthHeart(box);
  else healthActivity(box);
}

// Filas de la vista: días del periodo, o meses del año (promedios)
function healthRows() {
  const ds = periodDays(cur);
  if (gran !== 'year') return ds.map((d) => ({ ...d, label: shortDay(d.date) }));
  const out = [];
  for (let m = 0; m < 12; m++) {
    const key = `${cur.key}-${pad2(m + 1)}`;
    const xs = ds.filter((d) => d.date.startsWith(key));
    if (!xs.length) continue;
    const sl = xs.filter((d) => d.sleep);
    const mean = (f, arr = sl) => { const v = avg(arr.map(f).filter((x) => x != null)); return v == null ? null : Math.round(v); };
    const clk = (f) => { const v = mean((d) => (f(d) ? fromNight(f(d)) : null)); if (v == null) return ''; const t = (v + 20 * 60) % 1440; return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`; };
    out.push({
      date: key, label: MES[m], month: true,
      sleep: mean((d) => d.sleep), deep: mean((d) => d.deep), rem: mean((d) => d.rem), light: mean((d) => d.light), awake: mean((d) => d.awake),
      bed: clk((d) => d.bed), wake: clk((d) => d.wake),
      rhr: mean((d) => d.rhr, xs), hrv: mean((d) => d.hrv, xs), steps: mean((d) => d.steps, xs),
    });
  }
  return out;
}

function healthEmpty(box, txt) { box.append(el('p', 'hempty', txt)); }

/* Sueño: una barra por noche, de la hora de dormir a la de despertar (eje 8 PM a 12 PM). */
function healthSleep(box) {
  // Semana y mes: todas las noches del periodo, también las que la pulsera no midió. Año: un promedio por mes.
  const all = healthRows().filter((d) => gran !== 'year' || d.sleep).reverse();
  const rows = all.filter((d) => d.sleep);
  const lab = gran === 'week' ? 'la semana' : gran === 'month' ? 'el mes' : 'el año';
  const head = el('div', 'hhead');
  const stat = (k, v, s) => { const x = el('div', 'hstat'); x.append(el('span', 'k', k), el('b', null, v || 'sin datos')); if (s) x.append(el('span', 's', s)); return x; };
  const n = gran === 'year' ? `${rows.length} meses` : `${rows.length} de ${all.length}`;
  head.append(stat('Dormir', cur.bedAvg, 'hora promedio'), stat('Despertar', cur.wakeAvg, 'hora promedio'), stat('Noches', n, gran === 'year' ? 'con datos' : `en ${lab}`));
  box.append(head);
  if (!rows.length) { healthEmpty(box, 'Sin noches registradas en este periodo. Si la pulsera no ha sincronizado, abre la app de Fitbit.'); return; }
  const legend = el('div', 'legend');
  STAGES.forEach(([, name, col]) => { const s = el('span'); const i = el('i'); i.style.background = col; s.append(i, name); legend.append(s); });
  const sa = el('span'); sa.append(el('i', 'dash'), 'Tu promedio'); legend.append(sa);
  box.append(legend);
  // Eje ajustado al periodo: de la hora más temprana en que te dormiste a la más tarde en que despertaste (horas pares)
  const ends = rows.map((d) => { const a = fromNight(d.bed); let b = fromNight(d.wake); if (b < a) b = a + d.sleep; return [a, b]; });
  const t0 = Math.max(0, Math.floor(Math.min(...ends.map((e) => e[0])) / 120) * 120);
  const t1 = Math.min(18 * 60, Math.ceil(Math.max(...ends.map((e) => e[1])) / 120) * 120);
  const SPAN = Math.max(240, t1 - t0);
  const pos = (t) => `${(Math.max(0, Math.min(SPAN, fromNight(t) - t0)) / SPAN) * 100}%`;
  const axis = el('div', 'sl-axis');
  axis.append(el('span'));
  const ticks = el('div', 'ticks');
  const step = SPAN > 8 * 60 ? 240 : 120;
  for (let m = 0; m <= SPAN; m += step) {
    const h = (20 + (t0 + m) / 60) % 24;
    const sp = el('span', null, `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`);
    sp.style.left = `${(m / SPAN) * 100}%`;
    ticks.append(sp);
  }
  axis.append(ticks, el('span'));
  box.append(axis);
  box.style.setProperty('--step', `${(step / SPAN) * 100}%`);
  all.forEach((d) => {
    const r = el('button', 'sl-row');
    r.type = 'button';
    r.append(el('span', 'lb', d.label));
    const track = el('span', 'track');
    // Líneas punteadas de tu promedio, para comparar cada noche contra él
    [cur.bedAvg, cur.wakeAvg].forEach((t) => { if (!t) return; const m = el('span', 'avgm'); m.style.left = pos(t); track.append(m); });
    if (!d.sleep) {
      r.classList.add('none');
      track.append(el('span', 'nd', 'sin datos'));
      r.append(track, el('span', 'val', ''));
      box.append(r);
      return;
    }
    const a = Math.max(0, Math.min(SPAN, fromNight(d.bed) - t0));
    let b = fromNight(d.wake) - t0;
    if (b < a) b = a + d.sleep; // horario raro (siesta larga): dibuja la duración desde la hora de dormir
    b = Math.min(SPAN, b);
    const bar = el('span', 'bar');
    bar.style.left = `${(a / SPAN) * 100}%`;
    bar.style.width = `${Math.max(1.5, ((b - a) / SPAN) * 100)}%`;
    const has = STAGES.some(([k]) => d[k]);
    if (has) STAGES.forEach(([k, , col]) => { if (!d[k]) return; const seg = el('i'); seg.style.background = col; seg.style.flexGrow = d[k]; bar.append(seg); });
    else { const seg = el('i'); seg.style.background = '#9a78e6'; seg.style.flexGrow = 1; bar.append(seg); }
    track.append(bar);
    r.append(track, el('span', 'val', hmShort(d.sleep)));
    const detail = `${d.month ? 'Promedio del mes: te dormiste' : 'Te dormiste'} ${d.bed}, despertaste ${d.wake}${has ? `. ${STAGES.filter(([k]) => d[k]).map(([k, name]) => `${name} ${hmShort(d[k]) || `${d[k]} min`}`).join(', ')}` : ''}`;
    r.title = detail;
    const info = el('span', 'info', detail);
    info.hidden = true;
    r.append(info);
    r.addEventListener('click', () => { info.hidden = !info.hidden; r.classList.toggle('open', !info.hidden); });
    box.append(r);
  });
  box.append(el('p', 'hnote', `${gran === 'year' ? 'Cada fila es el promedio de un mes.' : 'Cada fila es una noche, con el día en que despertaste.'} La barra va de la hora en que te dormiste a la hora en que despertaste; las líneas punteadas son tu promedio de ${lab}. Los colores son la proporción de cada fase, no el orden en que pasaron. Toca una fila para ver el detalle.`));
}

/* Línea simple con su propio eje; toca un punto para ver su valor en el encabezado. */
function lineChart({ title, unit, rows, val, color, marks, better }) {
  const wrap = el('div', 'chart');
  const pts = rows.map((d, i) => ({ d, i, v: val(d) })).filter((p) => p.v != null);
  const mean = avg(pts.map((p) => p.v));
  const h = el('div', 'ch-head');
  const readout = el('span', 'ch-read', pts.length ? `promedio ${Math.round(mean)} ${unit}` : '');
  h.append(el('span', 'ch-title', title), readout);
  wrap.append(h);
  if (pts.length < 2) { wrap.append(el('p', 'hempty', pts.length ? `Un solo dato: ${Math.round(pts[0].v)} ${unit}` : 'Sin datos en este periodo')); return wrap; }
  const W = 300, H = 120, L = 30, R = 8, T = 10, B = 22;
  let lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v));
  const pad = Math.max(1, (hi - lo) * 0.15); lo = Math.floor(lo - pad); hi = Math.ceil(hi + pad);
  const n = rows.length;
  const x = (i) => L + (n === 1 ? 0 : (i * (W - L - R)) / (n - 1));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lc', role: 'img', 'aria-label': `${title}, promedio ${Math.round(mean)} ${unit}` });
  [lo, Math.round((lo + hi) / 2), hi].forEach((g) => {
    svg.append(svgEl('line', { x1: L, x2: W - R, y1: y(g), y2: y(g), class: 'grid' }));
    const t = svgEl('text', { x: L - 5, y: y(g) + 3, class: 'ax', 'text-anchor': 'end' }); t.textContent = g; svg.append(t);
  });
  const avgY = y(mean);
  svg.append(svgEl('line', { x1: L, x2: W - R, y1: avgY, y2: avgY, class: 'avg' }));
  // marcas de días de gym sobre el eje x
  if (marks) rows.forEach((d, i) => { if (marks.has(d.date)) svg.append(svgEl('rect', { x: x(i) - 3, y: H - B + 3, width: 6, height: 6, rx: 1.5, class: 'gym' })); });
  // la línea se corta donde falta un día
  let seg = [];
  const flush = () => { if (seg.length > 1) svg.append(svgEl('polyline', { points: seg.join(' '), class: 'ln', stroke: color })); seg = []; };
  rows.forEach((d, i) => { const v = val(d); if (v == null) flush(); else seg.push(`${x(i)},${y(v)}`); });
  flush();
  const first = rows[0], last = rows[n - 1];
  [[first, L, 'start'], [last, W - R, 'end']].forEach(([d, px, anc]) => { const t = svgEl('text', { x: px, y: H - 4, class: 'ax', 'text-anchor': anc }); t.textContent = d.label; svg.append(t); });
  const lastP = pts[pts.length - 1];
  pts.forEach((p) => {
    const isLast = p === lastP;
    svg.append(svgEl('circle', { cx: x(p.i), cy: y(p.v), r: isLast ? 3.5 : n > 16 ? 1.8 : 2.6, fill: color, class: 'pt' }));
    const hit = svgEl('circle', { cx: x(p.i), cy: y(p.v), r: 9, class: 'hit' });
    const tt = svgEl('title'); tt.textContent = `${p.d.label}: ${Math.round(p.v)} ${unit}`; hit.append(tt);
    const show = () => { readout.textContent = `${p.d.label}: ${Math.round(p.v)} ${unit}`; };
    hit.addEventListener('pointerenter', show);
    hit.addEventListener('click', show);
    svg.append(hit);
  });
  svg.addEventListener('pointerleave', () => { readout.textContent = `promedio ${Math.round(mean)} ${unit}`; });
  const lt = svgEl('text', { x: Math.min(x(lastP.i) + 6, W - R), y: y(lastP.v) - 7, class: 'lastv', 'text-anchor': x(lastP.i) > W - 40 ? 'end' : 'start' });
  lt.textContent = Math.round(lastP.v);
  svg.append(lt);
  wrap.append(svg);
  if (better) wrap.append(el('p', 'ch-note', better));
  return wrap;
}

/* Corazón: pulso en reposo y HRV, cada uno en su gráfica (escalas distintas, nunca doble eje). */
function healthHeart(box) {
  const rows = healthRows();
  const gym = gran === 'year' ? null : new Set(hevyWorkouts().map((w) => w.date));
  box.append(lineChart({ title: 'Pulso en reposo', unit: 'lpm', rows, val: (d) => d.rhr, color: '#f472b6', marks: gym, better: 'Más bajo suele ser mejor: el corazón trabaja menos.' }));
  box.append(lineChart({ title: 'HRV', unit: 'ms', rows, val: (d) => d.hrv, color: '#a78bfa', marks: gym, better: 'Más alto suele ser mejor: el cuerpo está recuperado.' }));
  if (gym) {
    const lg = el('div', 'legend');
    const s = el('span'); const i = el('i', 'sq'); s.append(i, 'Día de gym (Hevy)');
    const s2 = el('span'); const j = el('i', 'dash'); s2.append(j, 'Promedio del periodo');
    lg.append(s, s2);
    box.append(lg);
  }
}

/* Actividad: pasos por día contra la meta, y los ejercicios de la pulsera. */
function healthActivity(box) {
  const rows = healthRows();
  const wrap = el('div', 'chart');
  const h = el('div', 'ch-head');
  const base = cur.avgSteps ? `promedio ${num(cur.avgSteps)} al día` : '';
  const readout = el('span', 'ch-read', base);
  h.append(el('span', 'ch-title', gran === 'year' ? 'Pasos al día, por mes' : 'Pasos por día'), readout);
  wrap.append(h);
  if (rows.some((d) => d.steps)) {
    const W = 300, H = 130, L = 30, R = 8, T = 10, B = 22;
    const n = rows.length;
    const max = Math.max(GOAL_STEPS * 1.1, ...rows.map((d) => d.steps || 0));
    const bw = (W - L - R) / n;
    const y = (v) => T + (1 - v / max) * (H - T - B);
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lc', role: 'img', 'aria-label': `Pasos, ${base}` });
    [0, 5000, 10000, 15000, 20000].filter((g) => g <= max).forEach((g) => {
      svg.append(svgEl('line', { x1: L, x2: W - R, y1: y(g), y2: y(g), class: g === GOAL_STEPS ? 'goal' : 'grid' }));
      const t = svgEl('text', { x: L - 5, y: y(g) + 3, class: 'ax', 'text-anchor': 'end' }); t.textContent = g ? `${g / 1000}k` : '0'; svg.append(t);
    });
    rows.forEach((d, i) => {
      const v = d.steps || 0;
      const bx = L + i * bw + Math.min(1, bw * 0.15);
      const w = Math.max(1, bw - Math.min(2, bw * 0.3));
      if (v) svg.append(svgEl('rect', { x: bx, y: y(v), width: w, height: Math.max(1, y(0) - y(v)), rx: Math.min(3, w / 2), class: v >= GOAL_STEPS ? 'st goal-hit' : 'st' }));
      const hit = svgEl('rect', { x: L + i * bw, y: T, width: bw, height: H - T - B, class: 'hitr' });
      const tt = svgEl('title'); tt.textContent = `${d.label}: ${num(v)} pasos`; hit.append(tt);
      const show = () => { readout.textContent = `${d.label}: ${num(v)} pasos`; };
      hit.addEventListener('pointerenter', show);
      hit.addEventListener('click', show);
      svg.append(hit);
      if (n <= 12 || i % 5 === 0) { const t = svgEl('text', { x: L + i * bw + bw / 2, y: H - 6, class: 'ax', 'text-anchor': 'middle' }); t.textContent = gran === 'week' ? d.label.split(' ')[0] : gran === 'year' ? d.label : d.date.slice(8).replace(/^0/, ''); svg.append(t); }
    });
    svg.addEventListener('pointerleave', () => { readout.textContent = base; });
    wrap.append(svg);
    const hits = rows.filter((d) => d.steps >= GOAL_STEPS).length;
    wrap.append(el('p', 'ch-note', gran === 'year' ? 'La línea punteada es la meta de 10,000 pasos.' : `Llegaste a 10,000 pasos ${plural(hits, 'día', 'días')} de ${rows.length} (barras rosas). La línea punteada es la meta.`));
  } else wrap.append(el('p', 'hempty', 'Sin pasos en este periodo'));
  box.append(wrap);

  box.append(el('h3', 'hsub', gran === 'year' ? 'Ejercicios del año' : 'Ejercicios'));
  if (gran === 'year') { // un año tiene cientos: resumen por tipo
    cur.topTypes.forEach((t) => box.append(exCard(t.name, plural(t.count, 'sesión', 'sesiones'), [[hmShort(t.minutes) || `${t.minutes} min`, 'tiempo'], [num(t.kcal), 'kcal']], t.name)));
    if (!cur.topTypes.length) healthEmpty(box, 'Sin ejercicios este año');
    return;
  }
  const xs = healthEx().filter((x) => inPeriod(x.date, cur)).reverse();
  xs.forEach((x) => {
    const w = hevyFor(x);
    const stats = [[String(x.minutes), 'min'], [x.km ? fmt(x.km) : '', 'km'], [x.hr ? String(x.hr) : '', 'lpm'], [num(x.kcal), 'kcal']];
    box.append(exCard(x.name, `${dayLabel(x.date)}, ${clock(x.start)}`, stats, x.name, w && w.title));
  });
  if (!xs.length) healthEmpty(box, 'Sin ejercicios en este periodo');
}

function exCard(name, when, stats, type, routine) {
  const c = el('button', 'excard');
  c.type = 'button';
  if (type === selected) c.classList.add('sel');
  const l = el('span', 'exl');
  const t = el('span', 'exn', name);
  l.append(t);
  if (routine) l.append(el('span', 'pill', routine));
  l.append(el('span', 'exw', when));
  const r = el('span', 'exs');
  stats.forEach(([v, k]) => { const s = el('span', v ? 'xs' : 'xs off'); s.append(el('b', null, v || '0'), el('small', null, k)); r.append(s); });
  c.append(l, r);
  c.addEventListener('click', () => selectArtist(type === selected ? null : type));
  return c;
}

function renderFocus() {
  const box = $('focus');
  if (active === 'health') {
    const t = cur && selected ? cur.topTypes.find((x) => x.name === selected) : null;
    box.hidden = !t;
    if (!t) return;
    $('focus-title').textContent = `${t.name}, ${plural(t.count, 'sesión', 'sesiones')}`;
    const ul = $('focus-list');
    ul.replaceChildren();
    const xs = healthEx().filter((x) => x.name === t.name && inPeriod(x.date, cur));
    const hrs = xs.filter((x) => x.hr).map((x) => x.hr);
    const km = xs.reduce((a, x) => a + (x.km || 0), 0);
    [['Tiempo', hm(t.minutes)], ['Calorías', `${num(t.kcal)} kcal`], ['Pulso promedio', hrs.length ? `${Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length)} lpm` : '—'], ...(km ? [['Distancia', `${fmt(km)} km`]] : [])]
      .forEach(([k, v]) => { const li = el('li', 'sub noimg'); li.append(el('span', 't', k), el('span', 'p', v)); ul.append(li); });
    return;
  }
  if (active === 'hevy') {
    if (tab === 'artists') { // Entrenos: detalle del entreno abierto (por defecto, el más reciente del periodo)
      const ws = workoutsIn(cur);
      const w = ws.find((x) => x.id === selW) || ws[ws.length - 1];
      if (!w) { box.hidden = true; return; }
      renderWorkoutDetail(w, box);
      return;
    }
    const e = cur && selected ? cur.topExercises.find((x) => x.name === selected) : null;
    box.hidden = !e;
    if (!e) return;
    $('focus-title').textContent = `${e.name}, ${e.sets} series`;
    const ul = $('focus-list');
    ul.replaceChildren();
    [['Mejor serie', e.bestKg ? `${e.bestKg} kg × ${e.bestReps}` : `${e.bestReps} reps`], ['Reps totales', String(e.reps)], ['Volumen', kg(e.volume)], ['Entrenos', String(e.workouts)]]
      .forEach(([k, v]) => { const li = el('li', 'sub noimg'); li.append(el('span', 't', k), el('span', 'p', v)); ul.append(li); });
    const sp = spark(exHistory(e.name), 140, 28);
    if (sp) { const li = el('li', 'sub noimg'); li.append(el('span', 't', 'Progreso (mejor serie)'), sp); ul.append(li); }
    return;
  }
  const a = cur && selected ? cur.topArtists.find((x) => x.name === selected) : null;
  box.hidden = !a;
  if (!a) return;
  $('focus-title').textContent = `${a.name}, ${a.plays} rep.`;
  const ul = $('focus-list');
  ul.replaceChildren();
  a.songs.forEach((s) => {
    const li = el('li', 'sub');
    li.append(thumb(s.cover), el('span', 't', s.name), el('span', 'p', `${s.plays} rep.`));
    ul.append(li);
  });
}

function selectArtist(name) {
  selected = name;
  if (name && mode === 'system') setMode('planet');
  moons.forEach((m) => { m.mesh.userData.target = m.name === name ? 1.5 : 1; });
  if (name && tab !== moonTab()) setTab(moonTab()); else renderRank();
  renderFocus();
}

function setTab(next) {
  tab = next;
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === next)));
  renderRank();
  if (active !== 'spotify') renderFocus();
}
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

function fillHud(d) {
  $('period-kind').textContent = KIND[gran];
  $('week-label').textContent = d.label;
  const cov = $('v-song-cover');
  cov.replaceChildren();
  const hl = active === 'health';
  $('cards').hidden = hl;
  $('hcards').hidden = !hl;
  if (hl) {
    renderHealthCards(d);
  } else if (active === 'hevy') {
    $('k-minutes').textContent = 'Volumen (kg)';
    $('k-plays').textContent = 'Entrenos';
    $('k-artist').textContent = 'Ejercicio top';
    $('k-song').textContent = 'Último entreno';
    countUp($('v-minutes'), d.volume);
    $('v-plays').textContent = String(d.workouts);
    $('v-artist').textContent = d.topExercise ? d.topExercise.name : '—';
    const w = d.sessions[0];
    $('v-song').textContent = w ? w.title : '—';
    $('v-song-artist').textContent = w ? `${w.label}, ${w.minutes} min, ${w.sets} series` : '';
  } else {
    $('k-minutes').textContent = 'Minutos escuchados';
    $('k-plays').textContent = 'Reproducciones';
    $('k-artist').textContent = 'Artista top';
    $('k-song').textContent = 'Canción top';
    countUp($('v-minutes'), d.minutes);
    $('v-plays').textContent = String(d.plays);
    $('v-artist').textContent = d.topArtist ? d.topArtist.name : '—';
    $('v-song').textContent = d.topSong ? d.topSong.name : '—';
    if (d.topSong && d.topSong.cover) cov.append(thumb(d.topSong.cover));
    $('v-song-artist').textContent = d.topSong ? d.topSong.artist : '';
  }
  renderRank();
}

function setTabLabels() {
  const names = active === 'hevy' ? { songs: 'Ejercicios', artists: 'Entrenos', history: 'Historial' }
    : active === 'health' ? { songs: 'Sueño', artists: 'Corazón', history: 'Actividad' }
    : { songs: 'Canciones', artists: 'Artistas', history: 'Historial' };
  document.querySelectorAll('.tabs button').forEach((b) => { b.textContent = names[b.dataset.tab]; });
}

// Alerta: si Hevy lleva más de 36 h sin subir datos, ofrecer el atajo del iPhone
function updateAlert() {
  const box = $('alert');
  if (mode === 'planet' && active === 'health') { // la pulsera lleva más de 2 días sin sincronizar
    const ls = dsets.health && dsets.health.lastSync;
    const days = ls ? Math.floor((Date.parse(`${dsets.health.today}T00:00:00Z`) - Date.parse(`${ls}T00:00:00Z`)) / 86400000) : Infinity;
    box.hidden = days <= 2;
    $('alert-btn').hidden = true;
    if (days > 2) $('alert-text').textContent = ls ? `La Charge 6 no sincroniza desde el ${ls.slice(8)}/${ls.slice(5, 7)}. Abre la app de Fitbit` : 'Sin datos de la pulsera todavía';
    return;
  }
  $('alert-btn').hidden = false;
  const h = dsets.hevy ? (Date.now() - Date.parse(dsets.hevy.uploadedAt)) / 3600000 : Infinity;
  const show = mode === 'planet' && active === 'hevy' && h > 36;
  box.hidden = !show;
  if (!show) return;
  const lw = dsets.hevy && dsets.hevy.lastWorkout;
  const ago = h === Infinity ? 'nunca' : h < 48 ? 'ayer' : `hace ${Math.floor(h / 24)} días`;
  $('alert-text').textContent = `Hevy sin actualizar. Última subida ${ago}${lw ? `, último entreno ${lw.date.slice(8)}/${lw.date.slice(5, 7)}` : ''}`;
}

function setCredit() {
  const c = $('credit');
  c.replaceChildren();
  const a = el('a', null, { hevy: 'Hevy', health: 'Google Health (Fitbit)', spotify: 'Spotify' }[active]);
  a.href = { hevy: 'https://www.hevyapp.com', health: 'https://www.fitbit.com', spotify: 'https://open.spotify.com' }[active];
  a.target = '_blank';
  a.rel = 'noopener';
  let extra = '';
  if (data && data.since) {
    const s0 = new Date(`${data.since}T00:00:00Z`);
    extra = `. Historial desde la semana del ${s0.getUTCDate()} ${MES[s0.getUTCMonth()]} ${s0.getUTCFullYear()}`;
  }
  c.append('Datos de ', a, extra);
}

function enterPlanet(key) {
  if (!dsets[key]) return;
  if (active !== key || !cur) {
    active = key;
    data = dsets[key];
    selected = null;
    tab = key === 'hevy' ? 'artists' : 'songs'; // Hevy abre en Entrenos; Health en Sueño
    setTabLabels();
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    setGran(gran);
    setCredit();
  }
  setMode('planet');
}

/* ───────────── Timeline ───────────── */
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const pad2 = (n) => String(n).padStart(2, '0');
const isoUTC = (d) => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
let slots = [];

// Los periodos que muestra la barra: 12 semanas, 12 meses o 5 años hasta hoy
function slotsFor(g) {
  const L = new Date(Date.now() - 6 * 3600 * 1000);
  const today = new Date(Date.UTC(L.getUTCFullYear(), L.getUTCMonth(), L.getUTCDate()));
  const out = [];
  if (g === 'week') {
    const dow = (today.getUTCDay() + 6) % 7;
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - dow - i * 7));
      out.push({ key: isoUTC(d), short: `${d.getUTCDate()} ${MES[d.getUTCMonth()]}` });
    }
  } else if (g === 'month') {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1));
      out.push({ key: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`, short: d.getUTCMonth() === 0 ? String(d.getUTCFullYear()) : MES[d.getUTCMonth()] });
    }
  } else {
    for (let i = 4; i >= 0; i--) { const y = today.getUTCFullYear() - i; out.push({ key: String(y), short: String(y) }); }
  }
  const have = new Set(data.periods[g].map((p) => p.key));
  out.forEach((x) => { x.locked = !have.has(x.key); });
  return out;
}

const LOCK_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none"/></svg>';

function renderTimeline() {
  slots = slotsFor(gran);
  const track = $('tl-track');
  track.replaceChildren();
  slots.forEach((x, i) => {
    const b = el('div', `slot${x.locked ? ' locked' : ''}${cur && x.key === cur.key ? ' sel' : ''}`);
    b.dataset.i = String(i);
    b.title = x.locked ? 'Sin datos todavía' : x.short;
    const mark = el('span', 'mark');
    if (x.locked) mark.innerHTML = LOCK_SVG; else mark.append(el('i'));
    b.append(mark, el('span', 'lbl', x.short));
    track.append(b);
  });
  const i = slots.findIndex((x) => cur && x.key === cur.key);
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', String(slots.length - 1));
  track.setAttribute('aria-valuenow', String(i));
  track.setAttribute('aria-valuetext', cur ? cur.label : '');
  $('tl-label').textContent = cur ? cur.label : '';
  const open = slots.filter((x) => !x.locked).length;
  $('tl-note').textContent = open < slots.length ? `${slots.length - open} bloqueados, se abren conforme se llena el historial` : '';
  document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.gran === gran)));
}

function selectPeriod(key) {
  const p = data.periods[gran].find((x) => x.key === key);
  if (!p || (cur && cur.key === key && cur.label === p.label)) return;
  cur = p;
  selW = null;
  if (selected && !moonList(cur).slice(0, 5).some((a) => a.name === selected)) selected = null;
  buildBars(cur.buckets);
  buildMoons(moonList(cur));
  moons.forEach((m) => { m.mesh.userData.target = m.name === selected ? 1.5 : 1; });
  fillHud(cur);
  renderFocus();
  renderTimeline();
}

function setGran(g) {
  gran = g;
  cur = null;
  const list = data.periods[g];
  if (list.length) selectPeriod(list[list.length - 1].key);
}

function stepPeriod(dir) {
  let i = slots.findIndex((x) => cur && x.key === cur.key);
  for (i += dir; i >= 0 && i < slots.length; i += dir) {
    if (!slots[i].locked) { selectPeriod(slots[i].key); return; }
  }
}

function slotAt(clientX) {
  const r = $('tl-track').getBoundingClientRect();
  return Math.max(0, Math.min(slots.length - 1, Math.floor(((clientX - r.left) / r.width) * slots.length)));
}

{
  const track = $('tl-track');
  let scrub = false;
  const go = (e) => { const x = slots[slotAt(e.clientX)]; if (x && !x.locked) selectPeriod(x.key); };
  track.addEventListener('pointerdown', (e) => { scrub = true; track.setPointerCapture(e.pointerId); track.classList.add('scrub'); go(e); });
  track.addEventListener('pointermove', (e) => { if (scrub) go(e); });
  const end = () => { scrub = false; track.classList.remove('scrub'); };
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', end);
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepPeriod(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepPeriod(1); }
  });
  $('tl-prev').addEventListener('click', () => stepPeriod(-1));
  $('tl-next').addEventListener('click', () => stepPeriod(1));
  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => setGran(b.dataset.gran)));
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

// Gira un objeto según la pantalla: horizontal = eje vertical del mundo, vertical = eje "derecha" de la cámara.
// Así el contenido sigue al dedo sin importar en qué punto de la órbita va el planeta.
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _ax = new THREE.Vector3();
function rotateByScreen(obj, ax, ay) {
  obj.parent.getWorldQuaternion(_q).invert();
  if (ax) { _ax.set(0, 1, 0).applyQuaternion(_q); obj.quaternion.premultiply(_qa.setFromAxisAngle(_ax, ax)); }
  if (ay) { _ax.set(1, 0, 0).applyQuaternion(camera.quaternion).applyQuaternion(_q); obj.quaternion.premultiply(_qa.setFromAxisAngle(_ax, ay)); }
}

function pick(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  pointer.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(mode === 'system' ? [planet, hevyPlanet, bhHit] : interactive, false)[0];
  return hit ? hit.object : null;
}

function showTip(obj, x, y) {
  tip.replaceChildren();
  const u = obj.userData;
  if (u.kind === 'planet') {
    tip.append(el('b', null, u.planet === 'health' ? 'Estación Health' : `Planeta ${PLANETS[u.planet].name}`), el('span', null, u.planet === 'health' ? 'Sueño, pulso y pasos. Toca para entrar' : 'toca para entrar'));
  } else if (u.kind === 'artist') {
    const per = active === 'hevy' ? plural(u.plays, 'serie', 'series') : active === 'health' ? plural(u.plays, 'sesión', 'sesiones') : plural(u.plays, 'reproducción', 'reproducciones');
    tip.append(el('b', null, u.name), el('span', null, `${per} en este periodo`));
  } else {
    const v = u.unit === 'kg' ? kg(u.minutes) : u.unit === 'pasos' ? `${num(u.minutes)} pasos${gran === 'year' ? ' al día' : ''}` : `${u.minutes} min`;
    tip.append(el('b', null, u.label), el('span', null, v));
  }
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
  tip.hidden = false;
}

// Dedos activos: con uno se gira, con dos se hace zoom (pellizco)
const pointers = new Map();
let pinch = null;
const pinchDist = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
canvas.addEventListener('pointerdown', (e) => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ya no está activo */ }
  if (pointers.size === 1) {
    dragging = true; moved = 0;
    last = { x: e.clientX, y: e.clientY };
    canvas.classList.add('dragging');
  } else if (pointers.size === 2) {
    dragging = false; moved = 999; vel.x = vel.y = 0; // un pellizco nunca cuenta como toque
    pinch = { d0: pinchDist(), sys: sysZoom, base: baseZ };
  }
});
canvas.addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = (e.clientY / innerHeight) * 2 - 1;
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size >= 2) {
    const f = pinch.d0 / pinchDist(); // dedos más separados = cámara más cerca
    if (mode === 'system') sysZoom = Math.min(1.6, Math.max(0.55, pinch.sys * f));
    else baseZ = Math.min(18, Math.max(7, pinch.base * f));
    tip.hidden = true;
    $('hint').classList.add('gone');
    return;
  }
  if (dragging) {
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    moved += Math.abs(dx) + Math.abs(dy);
    vel.x = dx * 0.005; vel.y = dy * 0.004;
    if (mode === 'system') {
      system.rotation.y += vel.x;
      system.rotation.x = Math.max(-0.25, Math.min(0.6, system.rotation.x + vel.y));
    } else {
      rotateByScreen(P().root, vel.x, vel.y);
    }
    last = { x: e.clientX, y: e.clientY };
    tip.hidden = true;
    $('hint').classList.add('gone');
    return;
  }
  hovered = e.pointerType === 'mouse' ? pick(e.clientX, e.clientY) : null;
  canvas.classList.toggle('pointing', !!hovered);
  if (hovered) showTip(hovered, e.clientX, e.clientY); else tip.hidden = true;
});
function endPointer(e, tap) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (pointers.size > 0) return;
  dragging = false;
  canvas.classList.remove('dragging');
  if (tap && moved < 6) {
    const obj = pick(e.clientX, e.clientY);
    if (obj && obj.userData.kind === 'planet') { tip.hidden = true; enterPlanet(obj.userData.planet); }
    else if (obj && obj.userData.kind === 'artist') selectArtist(obj.userData.name === selected ? null : obj.userData.name);
    else if (obj) showTip(obj, e.clientX, e.clientY);
    else if (selected) selectArtist(null);
  }
}
canvas.addEventListener('pointerup', (e) => endPointer(e, true));
// Si el navegador le quita el gesto (scroll, llamada, etc.) no se debe quedar "agarrado"
canvas.addEventListener('pointercancel', (e) => endPointer(e, false));
canvas.addEventListener('lostpointercapture', (e) => { if (pointers.has(e.pointerId)) endPointer(e, false); });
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
const _pp = new THREE.Vector3();

function setMode(next) {
  mode = next;
  vel.x = vel.y = 0;
  document.querySelectorAll('.mod[data-mode], .mod[data-planet]').forEach((b) => {
    const on = b.dataset.mode ? next === 'system' : next === 'planet' && b.dataset.planet === active;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
  document.body.classList.toggle('mode-system', next === 'system');
  $('brand-sub').textContent = next === 'system' ? 'SISTEMA ALVARO' : P().sub;
  const hint = $('hint');
  hint.classList.remove('gone');
  hint.textContent = next === 'system' ? 'Toca un planeta o el agujero negro para entrar' : (active === 'health' ? 'Toca una luna para ver ese ejercicio' : 'Arrastra para girar, toca una luna o una barra');
  if (next === 'system' && selected) selectArtist(null);
  updateAlert();
}
document.querySelectorAll('.mod[data-mode]').forEach((b) => b.addEventListener('click', () => setMode('system')));
document.querySelectorAll('.mod[data-planet]').forEach((b) => b.addEventListener('click', () => enterPlanet(b.dataset.planet)));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode === 'planet') setMode('system'); });
setMode('system');

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  baseZ = camera.aspect < 0.8 ? 17 : camera.aspect < 1.2 ? 14.5 : 12;
  sysDist = camera.aspect < 0.8 ? 135 : camera.aspect < 1.2 ? 105 : 84;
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

  orbitPivot.rotation.y += dt * 0.035 * MOTION; // Spotify da la vuelta al agujero negro
  hevyPivot.rotation.y += dt * 0.022 * MOTION;  // Hevy, más lejos y más lento
  hevyPlanet.rotation.y += dt * 0.09 * MOTION;
  hevyAtmo.rotation.y = hevyPlanet.rotation.y;
  diskMat.uniforms.uTime.value = t * MOTION;
  lensMat.uniforms.uTime.value = t * MOTION;
  // En la vista Health el agujero negro gira con el dedo; fuera de ella vuelve a su lugar
  if (mode === 'system' || active !== 'health') bhGroup.quaternion.slerp(IDQ, MOTION ? 0.05 : 1);
  bhGroup.getWorldQuaternion(_q).invert();
  lens.quaternion.copy(_q).multiply(camera.quaternion); // la lente siempre de frente
  _ax.copy(camera.position).applyQuaternion(_q);
  diskMat.uniforms.uCam.value = Math.atan2(_ax.z, _ax.x);
  [planetLabel, hevyLabel, healthLabel].forEach((l) => { l.visible = mode === 'system'; });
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
    if (mode === 'system') system.rotation.y += vel.x; // inercia
    else rotateByScreen(P().root, vel.x, vel.y);
    vel.x *= 0.94; vel.y *= 0.9;
    rotateByScreen(P().root, dt * 0.025 * MOTION, 0);
  }
  P().root.getWorldPosition(planetPos);
  if (mode === 'system') {
    const d = sysDist * sysZoom;
    want.set(mouse.x * 2 * MOTION, d * 0.42 - mouse.y * 2 * MOTION, d);
    wantLook.set(0, 0, 0);
  } else {
    const c = P().cam || 1; // Health se ve desde más lejos y un poco desde arriba
    want.set(planetPos.x + mouse.x * 0.7 * c * MOTION, planetPos.y + 1.4 + (c - 1) * baseZ * 0.4 - mouse.y * 0.5 * c * MOTION, planetPos.z + baseZ * c);
    wantLook.copy(planetPos);
  }
  const k = MOTION ? 0.06 : 1;
  camera.position.lerp(want, k);
  camLook.lerp(wantLook, MOTION ? 0.1 : 1);
  camera.lookAt(camLook);

  // El otro planeta se oculta si la cámara pasa cerca de él (si no, tapa la pantalla)
  [['spotify', orbitPivot, root], ['hevy', hevyPivot, hevyRoot]].forEach(([key, pivot, node]) => {
    node.getWorldPosition(_pp);
    pivot.visible = !(mode === 'planet' && key !== active && camera.position.distanceTo(_pp) < (active === 'health' ? 14 : 38));
  });

  moons.forEach((m) => {
    m.spin.rotation.y += dt * m.speed * MOTION;
    const target = m.mesh.userData.target || 1;
    const sc = m.mesh.scale.x + (target - m.mesh.scale.x) * 0.12;
    m.mesh.scale.setScalar(sc);
    m.mat.uniforms.uTime.value = t * MOTION;
    m.mat.uniforms.uSel.value = target > 1 ? 1 : 0;
    m.mat.uniforms.uSun.value.set(0, 0, 0).applyMatrix4(system.matrixWorld);
    // Holograma: solo dentro del planeta y solo si cargó la foto
    const focus = selected === m.name || hovered === m.mesh;
    const want = mode === 'planet' && m.hasPhoto ? (focus ? 1 : 0.88) : 0;
    m.show += (want - m.show) * 0.1;
    m.holo.visible = m.show > 0.02;
    if (m.holo.visible) {
      m.mesh.getWorldPosition(m.holo.position);
      const hs = (focus ? 1.6 : 1.0) * (0.7 + m.size * 1.6);
      m.holo.position.y += m.size * sc + hs * 0.62;
      m.holo.scale.set(hs, hs, 1);
      m.holo.quaternion.copy(camera.quaternion);
      m.holo.material.uniforms.uTime.value = t;
      m.holo.material.uniforms.uOpacity.value = m.show;
    }
  });
  bars.forEach((b, i) => { b.material.emissiveIntensity = 0.55 + Math.sin(t * 2 + i) * 0.15 * MOTION; });

  renderer.render(scene, camera);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelAnimationFrame(raf);
  else { lastT = performance.now(); frame(); }
});


/* ───────────── Cohetes: un astronauta 3D viaja entre planetas contando un dato ───────────── */
// Modelo hecho con formas de Three.js (sin archivos externos): cohete acostado y un astronauta montado encima.
const ROCKET_PX = 150;
const rocketEl = document.createElement('div');
rocketEl.className = 'rocket';
rocketEl.hidden = true;
const rCanvas = document.createElement('canvas');
rocketEl.append(rCanvas);
const bubble = document.createElement('div');
bubble.className = 'bubble';
bubble.hidden = true;
document.body.append(rocketEl, bubble);

const rRenderer = new THREE.WebGLRenderer({ canvas: rCanvas, antialias: true, alpha: true });
rRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
rRenderer.setSize(ROCKET_PX, ROCKET_PX);
rRenderer.outputColorSpace = THREE.SRGBColorSpace;
const rScene = new THREE.Scene();
const rCam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
rCam.position.set(0, 1.2, 11);
rCam.lookAt(0, 0.7, 0);
rScene.add(new THREE.HemisphereLight(0xffffff, 0x4c1d95, 1.4));
const rKey = new THREE.DirectionalLight(0xffffff, 2.2);
rKey.position.set(-3, 5, 6);
rScene.add(rKey);
const rRim = new THREE.DirectionalLight(0xe879f9, 2.5);
rRim.position.set(2, 1, -6);
rScene.add(rRim);

// Sombreado cartoon de 3 tonos + contorno morado oscuro
const toonGrad = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]), 3, 1);
toonGrad.minFilter = toonGrad.magFilter = THREE.NearestFilter;
toonGrad.needsUpdate = true;
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonGrad, ...extra });
const INK = new THREE.MeshBasicMaterial({ color: 0x2a1458, side: THREE.BackSide });
function part(geo, mat, parent, pos, rot, outline = 0.06) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (outline) {
    const o = new THREE.Mesh(geo, INK);
    o.scale.setScalar(1 + outline);
    m.add(o);
  }
  parent.add(m);
  return m;
}
// Extremidad tipo cápsula que va del punto a al punto b
const _up = new THREE.Vector3(0, 1, 0);
function limb(parent, a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const m = part(new THREE.CapsuleGeometry(r, len, 6, 12), mat, parent, null, null, 0.12);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(_up, B.clone().sub(A).normalize());
  return m;
}

const WHITE = toon(0xf7f3ff), LILAC = toon(0xc4b5fd), PURPLE = toon(0xa855f7), MAGENTA = toon(0xe879f9), DARK = toon(0x3b1d7a);
const craft = new THREE.Group();   // gira hacia donde viaja
const body3d = new THREE.Group();  // se mece un poco para que se note que es 3D
craft.add(body3d);
rScene.add(craft);

// Cohete: acostado, con la punta hacia +X
const ship = new THREE.Group();
ship.rotation.z = -Math.PI / 2;
body3d.add(ship);
const prof = [[0, -1.5], [0.5, -1.5], [0.68, -1.0], [0.74, -0.2], [0.66, 0.6], [0.5, 1.05]].map(([x, y]) => new THREE.Vector2(x, y));
part(new THREE.LatheGeometry(prof, 32), WHITE, ship, null, null, 0.05);
part(new THREE.ConeGeometry(0.5, 0.75, 32), MAGENTA, ship, [0, 1.42, 0], null, 0.06);
part(new THREE.CylinderGeometry(0.36, 0.46, 0.3, 24), DARK, ship, [0, -1.62, 0], null, 0.06);
part(new THREE.TorusGeometry(0.75, 0.07, 10, 32), PURPLE, ship, [0, -0.2, 0], [Math.PI / 2, 0, 0], 0);
for (let i = 0; i < 3; i++) {
  const fin = new THREE.Group();
  fin.rotation.y = (i / 3) * Math.PI * 2 + Math.PI / 2;
  ship.add(fin);
  part(new THREE.BoxGeometry(0.1, 0.7, 0.55), PURPLE, fin, [0, -1.15, 0.85], [0.35, 0, 0], 0.12);
}
// Ventana mirando a la cámara
const win = part(new THREE.SphereGeometry(0.24, 20, 14), new THREE.MeshStandardMaterial({ color: 0x7cc4ff, emissive: 0x1e3a8a, emissiveIntensity: 0.6, roughness: 0.2 }), ship, [0, 0.35, 0.6], null, 0);
win.scale.z = 0.45;
part(new THREE.TorusGeometry(0.25, 0.05, 8, 24), PURPLE, ship, [0, 0.35, 0.63], null, 0);
// Fuego
const flame = new THREE.Group();
flame.position.y = -1.78;
ship.add(flame);
const fOut = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.0, 16), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9 }));
fOut.rotation.x = Math.PI; fOut.position.y = -0.5;
const fIn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.6, 16), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
fIn.rotation.x = Math.PI; fIn.position.y = -0.3;
flame.add(fOut, fIn);

// Astronauta montado encima, mirando a la cámara y un poco hacia adelante
const astro = new THREE.Group();
astro.position.set(-0.45, 0.6, 0);
astro.rotation.y = 0.5;
astro.scale.setScalar(1.3);
body3d.add(astro);
part(new THREE.CapsuleGeometry(0.3, 0.32, 8, 16), WHITE, astro, [0, 0.55, 0], [0, 0, -0.12], 0.08);
part(new THREE.BoxGeometry(0.46, 0.55, 0.26), LILAC, astro, [-0.05, 0.6, -0.36], [0, 0, -0.12], 0.08);
part(new THREE.BoxGeometry(0.2, 0.12, 0.04), MAGENTA, astro, [0.05, 0.68, 0.29], null, 0); // parche en el pecho
// Casco
const head = new THREE.Group();
head.position.set(0.05, 1.22, 0);
astro.add(head);
part(new THREE.SphereGeometry(0.42, 24, 18), WHITE, head, null, null, 0.05);
const visor = part(new THREE.SphereGeometry(0.3, 24, 18), new THREE.MeshStandardMaterial({ color: 0x2b1366, metalness: 0.6, roughness: 0.15, emissive: 0x2a0a5e, emissiveIntensity: 0.4 }), head, [0.06, 0.02, 0.3], null, 0);
visor.scale.set(1, 0.8, 0.6);
part(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), head, [-0.02, 0.12, 0.48], null, 0);
part(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), DARK, head, [-0.1, 0.5, -0.05], [0, 0, 0.2], 0);
part(new THREE.SphereGeometry(0.08, 12, 10), MAGENTA, head, [-0.13, 0.66, -0.05], null, 0.1);
// Piernas a cada lado del cohete, botas moradas
for (const s of [1, -1]) {
  limb(astro, [0.05, 0.28, 0.2 * s], [0.42, 0.12, 0.62 * s], 0.14, WHITE);
  limb(astro, [0.42, 0.12, 0.62 * s], [0.48, -0.42, 0.72 * s], 0.13, WHITE);
  part(new THREE.SphereGeometry(0.17, 14, 10), PURPLE, astro, [0.55, -0.55, 0.72 * s], null, 0.1).scale.set(1.3, 0.8, 0.9);
}
// Brazo que se agarra del cohete
limb(astro, [0.05, 0.78, -0.3], [0.45, 0.25, -0.45], 0.11, WHITE);
part(new THREE.SphereGeometry(0.12, 12, 10), PURPLE, astro, [0.48, 0.2, -0.46], null, 0.1);
// Brazo que saluda (gira desde el hombro)
const shoulder = new THREE.Group();
shoulder.position.set(0.05, 0.8, 0.32);
astro.add(shoulder);
limb(shoulder, [0, 0, 0], [0.2, 0.5, 0.12], 0.11, WHITE);
part(new THREE.SphereGeometry(0.12, 12, 10), PURPLE, shoulder, [0.22, 0.6, 0.13], null, 0.1);

craft.scale.setScalar(0.88);
let heading = 0, facing = 0;
function drawRocket(now, dx, dy, speed) {
  const tt = now / 1000;
  // Hacia dónde va: derecha (facing 0) o izquierda (facing π); inclinación según la curva
  const goingLeft = dx < 0;
  const tilt = Math.max(-0.55, Math.min(0.55, goingLeft ? Math.atan2(-dy, -dx) : Math.atan2(-dy, dx)));
  heading += (tilt * 0.7 - heading) * 0.08;
  facing += ((goingLeft ? Math.PI : 0) - facing) * 0.12;
  craft.rotation.set(0, facing, heading);
  body3d.rotation.y = Math.sin(tt * 0.9) * 0.4 * MOTION;
  body3d.rotation.x = Math.sin(tt * 1.3) * 0.08 * MOTION;
  shoulder.rotation.x = (-0.2 + Math.sin(tt * 5 * speed) * 0.45) * MOTION;
  shoulder.rotation.z = Math.sin(tt * 5 * speed + 1) * 0.2 * MOTION;
  head.rotation.y = Math.sin(tt * 0.7) * 0.25 * MOTION;
  const f = 0.85 + Math.sin(tt * 38) * 0.15 * MOTION;
  flame.scale.set(f, (0.7 + 0.5 * speed) * f, f);
  rRenderer.render(rScene, rCam);
}

const fmtK = (n) => Math.round(n).toLocaleString('en-US');

// Lunes (YYYY-MM-DD, hora local) de la semana de una fecha
function mondayKey(d) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`;
}
const DAY = 864e5;

// Comparación semanal del gym: solo semanas completas y seguidas, con datos suficientes en las dos
function weekCompareFact(wk) {
  const thisWeek = mondayKey(new Date());
  const done = wk.filter((w) => w.key < thisWeek);
  const cur = done[done.length - 1], prev = done[done.length - 2];
  if (!cur || !prev || !cur.volume || !prev.volume) return null;
  const lastWeek = mondayKey(new Date(Date.now() - 7 * DAY));
  if (cur.key !== lastWeek) return null; // la última semana con datos ya es vieja
  if (new Date(cur.key) - new Date(prev.key) !== 7 * DAY) return null; // hubo una semana sin entrenos entre medio
  if (cur.workouts >= 2 && prev.workouts >= 2) {
    const d = Math.round(((cur.volume - prev.volume) / prev.volume) * 100);
    if (Math.abs(d) < 5) return `Last week you lifted ${fmtK(cur.volume)} kg, same as the week before. Steady orbit. 🛰️`;
    return d > 0
      ? `Last week you lifted ${fmtK(cur.volume)} kg in ${cur.workouts} workouts, ${d}% more than the week before. Somebody's been eating their space food. 🚀`
      : `Last week you lifted ${fmtK(cur.volume)} kg, ${-d}% less than the week before. Recovery week? Even astronauts float sometimes. 🛰️`;
  }
  if (cur.workouts > prev.workouts) return `Last week: ${cur.workouts} workouts and ${fmtK(cur.volume)} kg lifted. The week before, just ${plural(prev.workouts, 'workout', 'workouts')}. Welcome back to orbit. 🚀`;
  return null;
}

function rocketFacts() {
  const out = [];
  const hv = dsets.hevy, sp = dsets.spotify;
  if (hv && hv.periods) {
    const yr = hv.periods.year[hv.periods.year.length - 1];
    if (yr && yr.volume) {
      out.push({ from: 'hevy', to: 'spotify', text: `You've lifted ${fmtK(yr.volume)} kg in ${yr.key}. That's about ${fmtK(yr.volume / 5000)} elephants. 🐘 They're impressed.` });
      out.push({ from: 'hevy', to: 'spotify', text: `${yr.workouts} workouts in ${yr.key}: ${fmtK(yr.minutes / 60)} hours in the gym. That's ${fmt(yr.minutes / 1440)} full days of nonstop lifting. No wonder the rocket feels lighter. 🏋️` });
    }
    const wf = weekCompareFact(hv.periods.week);
    if (wf) out.push({ from: 'hevy', to: 'spotify', text: wf });
    const ws = hv.workouts || [];
    if (ws.length) {
      const cnt = {};
      ws.forEach((w) => w.ex.forEach((e) => { cnt[e.n] = (cnt[e.n] || 0) + e.s.length; }));
      const fav = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
      if (fav) out.push({ from: 'hevy', to: 'spotify', text: `All-time favorite: ${fav[0]}, ${fmtK(fav[1])} sets. At this point it's a relationship. 💜` });
      let best = null;
      ws.forEach((w) => w.ex.forEach((e) => e.s.forEach((x) => { if (!best || x[0] > best.kg) best = { kg: x[0], reps: x[1], ex: e.n, date: w.label }; })));
      if (best && best.kg) out.push({ from: 'hevy', to: 'spotify', text: `Heaviest set on record: ${fmt(best.kg)} kg × ${best.reps} on ${best.ex}. In zero gravity that's nothing. Down there? Respect.` });
      const days = {};
      ws.forEach((w) => { days[w.label.slice(0, 3)] = (days[w.label.slice(0, 3)] || 0) + 1; });
      const EN = { Lun: 'Mondays', Mar: 'Tuesdays', 'Mié': 'Wednesdays', Jue: 'Thursdays', Vie: 'Fridays', 'Sáb': 'Saturdays', Dom: 'Sundays' };
      const top = Object.entries(days).sort((a, b) => b[1] - a[1])[0];
      if (top && EN[top[0]]) out.push({ from: 'hevy', to: 'spotify', text: `Your gym day of choice: ${EN[top[0]]} (${top[1]} workouts). Mission control has noted it.` });
    }
  }
  if (sp && sp.periods) {
    const cw = sp.periods.week[sp.periods.week.length - 1];
    if (cw && cw.topArtist) out.push({ from: 'spotify', to: 'hevy', text: `${cw.topArtist.name} is your most played artist this week (${cw.topArtist.plays} plays). The whole crew knows the lyrics now. 🎧` });
    if (cw && cw.topSong) out.push({ from: 'spotify', to: 'hevy', text: `"${cw.topSong.name}" on repeat: ${cw.topSong.plays} times this week. Still not tired of it? Me neither.` });
    if (cw && cw.minutes) out.push({ from: 'spotify', to: 'hevy', text: `${fmtK(cw.minutes)} minutes of music this week. That's ${fmt(cw.minutes / 90)} rocket launches worth of soundtrack.` });
  }
  if (sp && hv && sp.periods && hv.periods) {
    const sw = sp.periods.week[sp.periods.week.length - 1];
    const hw = hv.periods.week.find((w) => sw && w.key === sw.key);
    if (sw && hw && hw.workouts) out.push({ from: 'spotify', to: 'hevy', text: `Cross-check: ${hw.workouts} workouts and ${fmtK(sw.minutes)} min of music this week. That's ${fmtK(sw.minutes / hw.workouts)} minutes of soundtrack per workout. 🎶💪` });
  }
  const he = dsets.health;
  if (he && he.periods) {
    const to = Math.random() < 0.5 ? 'spotify' : 'hevy';
    // Última semana con al menos 3 noches medidas (si la pulsera no se usó, no inventamos)
    const wk = he.periods.week.slice().reverse().find((w) => w.sleepNights >= 3);
    if (wk) out.push({ from: 'health', to, text: `Week of ${wk.label.split(' –')[0]}: ${Math.floor(wk.sleepAvg / 60)}h ${pad2(wk.sleepAvg % 60)}m of sleep per night, lights out around ${wk.bedAvg}. ${wk.sleepAvg < 420 ? 'Mission control prescribes more pillow time. 😴' : 'A well-rested astronaut. 🌙'}` });
    const runs = he.exercises.filter((x) => x.km && /RUN/.test(x.type));
    const best = runs.reduce((b, x) => (!b || x.km > b.km ? x : b), null);
    if (best && best.km >= 5) out.push({ from: 'health', to, text: `Longest run on record: ${fmt(best.km)} km in ${Math.floor(best.minutes / 60)}h ${pad2(best.minutes % 60)}m, heart at ${best.hr} bpm. Even Gargantua felt that one. 🏃` });
    const ms = he.periods.month.filter((m) => m.rhr);
    if (ms.length >= 3) {
      const a = ms[0], z = ms[ms.length - 1];
      if (a.rhr !== z.rhr) out.push({ from: 'health', to, text: `Resting heart rate: ${a.rhr} bpm in ${a.label.split(' ')[0]} → ${z.rhr} bpm in ${z.label.split(' ')[0]}. ${z.rhr < a.rhr ? 'The engine is getting more efficient. 💓' : 'Engine running a bit hotter lately. Rest days count too.'}` });
    }
    const gym = hevyWorkouts().map((w) => fitbitFor(w).find((x) => x.type === 'STRENGTH_TRAINING' && x.hr)).filter(Boolean);
    if (gym.length >= 3) out.push({ from: 'health', to: 'hevy', text: `Constellation: across ${gym.length} Hevy workouts your heart averaged ${Math.round(gym.reduce((t, x) => t + x.hr, 0) / gym.length)} bpm and burned ${fmtK(gym.reduce((t, x) => t + x.kcal, 0))} kcal. ✨` });
  }
  return out;
}

let trip = null;
let factIdx = 0;
let factOrder = [];
let nextTripAt = performance.now() + 6000;
let hoverRocket = false;
let speed = 1, lastRT = performance.now();
const HOVER_SPEED = 0.3; // con el mouse encima va a 30%
const _wp = new THREE.Vector3();
function screenOf(obj) {
  obj.getWorldPosition(_wp).project(camera);
  const r = canvas.getBoundingClientRect();
  return { x: r.left + ((_wp.x + 1) / 2) * r.width, y: r.top + ((1 - _wp.y) / 2) * r.height, behind: _wp.z > 1 };
}
const ROOT_OF = { spotify: root, hevy: hevyRoot, health: bhGroup };

function launch() {
  const facts = rocketFacts();
  if (!facts.length) return;
  if (!factOrder.length || factIdx >= factOrder.length) { factOrder = facts.map((_, i) => i).sort(() => Math.random() - 0.5); factIdx = 0; }
  const f = facts[factOrder[factIdx++ % facts.length]] || facts[0];
  const flip = Math.random() < 0.5;
  trip = { from: flip ? f.to : f.from, to: flip ? f.from : f.to, text: f.text, p: 0, dur: 7000, pinned: false, said: false };
  bubble.hidden = true;
  rocketEl.hidden = false;
}

function rocketLoop(now) {
  requestAnimationFrame(rocketLoop);
  const dt = Math.min(100, now - lastRT);
  lastRT = now;
  const show = mode === 'system' && !document.hidden;
  if (!show) { rocketEl.hidden = true; bubble.hidden = true; if (trip && !trip.pinned) trip = null; return; }
  if (!trip) { if (now > nextTripAt) launch(); return; }
  // Frena suave al pasar el mouse y acelera suave al salir
  const target = trip.pinned ? 0 : hoverRocket ? HOVER_SPEED : 1;
  speed += (target - speed) * Math.min(1, dt / 180);
  trip.p = Math.min(1, trip.p + (dt / trip.dur) * speed);
  const t = trip.p;
  const a = screenOf(ROOT_OF[trip.from]), b = screenOf(ROOT_OF[trip.to]);
  const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  // Curva por arriba de los dos planetas
  const cx = (a.x + b.x) / 2, cy = Math.min(a.y, b.y) - Math.max(90, Math.abs(a.x - b.x) * 0.35);
  const x = (1 - e) * (1 - e) * a.x + 2 * (1 - e) * e * cx + e * e * b.x;
  const y = (1 - e) * (1 - e) * a.y + 2 * (1 - e) * e * cy + e * e * b.y;
  const dx = 2 * (1 - e) * (cx - a.x) + 2 * e * (b.x - cx), dy = 2 * (1 - e) * (cy - a.y) + 2 * e * (b.y - cy);
  const bob = Math.sin(now / 260) * 3 * MOTION;
  rocketEl.style.transform = `translate(${x - ROCKET_PX / 2}px, ${y - ROCKET_PX / 2 + bob}px)`;
  rocketEl.style.opacity = String(trip.pinned ? 1 : Math.min(1, t * 8, (1 - t) * 8));
  drawRocket(now, dx, dy, Math.max(0.25, speed));
  // Habla a la mitad del viaje
  if (t > 0.18 && !trip.said) { trip.said = true; bubble.textContent = trip.text; bubble.hidden = false; }
  if (!bubble.hidden) {
    const bw = bubble.offsetWidth || 240;
    bubble.style.transform = `translate(${Math.max(8, Math.min(innerWidth - bw - 8, x - bw / 2))}px, ${Math.max(8, y - 72 - bubble.offsetHeight)}px)`;
    if (t > 0.9 && !trip.pinned) bubble.classList.add('out'); else bubble.classList.remove('out');
  }
  if (t >= 1 && !trip.pinned) {
    trip = null;
    rocketEl.hidden = true;
    bubble.hidden = true;
    hoverRocket = false;
    speed = 1;
    nextTripAt = now + 22000 + Math.random() * 10000;
  }
}
// Tocar al astronauta lo detiene para leer con calma; otro toque lo deja seguir
function togglePin() {
  if (!trip) return;
  trip.pinned = !trip.pinned;
  if (trip.pinned) { trip.said = true; bubble.textContent = trip.text; bubble.hidden = false; }
  bubble.classList.toggle('pinned', trip.pinned);
}
rocketEl.addEventListener('click', togglePin);
bubble.addEventListener('click', togglePin);
for (const n of [rocketEl, bubble]) {
  n.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hoverRocket = true; });
  n.addEventListener('pointerleave', () => { hoverRocket = false; });
}
window.__launchRocket = () => { nextTripAt = 0; trip = null; };
requestAnimationFrame(rocketLoop);

/* ───────────── Arranque ───────────── */
async function boot() {
  const status = $('status');
  const load = async (f) => { try { const r = await fetch(`./data/${f}.json`, { cache: 'no-cache' }); return r.ok ? r.json() : null; } catch (e) { return null; } };
  const [sp, hv, he] = await Promise.all([load('spotify'), load('hevy'), load('health')]);
  if (sp) dsets.spotify = sp;
  if (hv) dsets.hevy = hv;
  if (he && he.days && he.days.length) dsets.health = he;
  if (!sp && !hv) {
    status.textContent = 'Sin señal: no pude cargar los datos';
    status.hidden = false;
    frame();
    return;
  }
  active = sp ? 'spotify' : 'hevy';
  data = dsets[active];
  setTabLabels();
  setGran('week');
  setCredit();
  setMode('system');
  frame();
  window.__ready = true;
  window.__cc = { root, camera, system, THREE };
}
boot();
