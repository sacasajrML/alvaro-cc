// Genera public/data/spotify.json desde la salida del nodo "Recently Played" de n8n (solo para pruebas).
// Uso: node tools/build-demo.mjs <salida_n8n.json> public/data/spotify.json
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { aggregate } = require('./aggregate.js');

const [src, dst] = process.argv.slice(2);
const raw = JSON.parse(readFileSync(src, 'utf8'));
const items = Array.isArray(raw) ? raw[0].items : raw.items;

// Misma forma que las filas de la tabla spotify_plays
const rows = items.map((it) => {
  const t = it.track;
  const imgs = (t.album && t.album.images) || [];
  const cover = (imgs.find((i) => i.width === 300) || imgs[0] || {}).url || '';
  return {
    played_at: it.played_at,
    track_id: t.id,
    track_name: t.name,
    artists: t.artists.map((a) => a.name).join(', '),
    primary_artist: t.artists[0].name,
    artist_id: t.artists[0].id,
    duration_ms: t.duration_ms,
    cover_url: cover,
  };
});

const out = aggregate(rows);
writeFileSync(dst, JSON.stringify(out, null, 1));
for (const k of ['week', 'month', 'year']) {
  console.log(k, out.periods[k].map((p) => `${p.key} (${p.plays} rep, ${p.minutes} min)`).join(' | '));
}
