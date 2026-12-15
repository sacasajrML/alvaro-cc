/*
 * Agregación de reproducciones → data/spotify.json
 *
 * La misma función se usa en dos lugares:
 *   - tools/build-demo.mjs (pruebas locales)
 *   - el Code node "Armar JSON" del workflow de n8n (se copia tal cual el cuerpo de aggregate)
 *
 * Entrada: filas de la tabla spotify_plays de n8n
 *   { played_at, track_id, track_name, artists, primary_artist, artist_id, duration_ms, cover_url }
 * Hora local: Tegucigalpa, UTC-6 fijo (Honduras no usa horario de verano).
 */
function aggregate(rows, artistImages = {}, nowMs = Date.now()) {
  const OFFSET = -6 * 3600 * 1000;
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESES_L = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const DIAS = [['L', 'Lunes'], ['M', 'Martes'], ['X', 'Miércoles'], ['J', 'Jueves'], ['V', 'Viernes'], ['S', 'Sábado'], ['D', 'Domingo']];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const local = (ms) => new Date(ms + OFFSET); // usar getUTC* sobre esta fecha = hora de Tegucigalpa

  const plays = [];
  const seen = new Set();
  for (const r of rows) {
    if (!r || !r.played_at || seen.has(r.played_at)) continue;
    seen.add(r.played_at);
    const d = local(Date.parse(r.played_at));
    const dow = (d.getUTCDay() + 6) % 7; // 0 = lunes
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow));
    plays.push({
      week: iso(monday),
      month: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`,
      year: String(d.getUTCFullYear()),
      dow,
      dom: d.getUTCDate() - 1,
      mon: d.getUTCMonth(),
      name: r.track_name,
      artist: r.primary_artist,
      artistId: r.artist_id || '',
      cover: r.cover_url || '',
      ms: Number(r.duration_ms) || 0,
    });
  }

  function topSongs(ps, limit) {
    const m = new Map();
    for (const p of ps) {
      const k = `${p.name}\u0000${p.artist}`;
      const e = m.get(k) || { name: p.name, artist: p.artist, plays: 0, cover: p.cover };
      e.plays += 1;
      if (!e.cover && p.cover) e.cover = p.cover;
      m.set(k, e);
    }
    return [...m.values()].sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name)).slice(0, limit);
  }

  function topArtists(ps, limit) {
    const m = new Map();
    for (const p of ps) {
      const e = m.get(p.artist) || { name: p.artist, id: p.artistId, plays: 0, list: [] };
      e.plays += 1;
      e.list.push(p);
      m.set(p.artist, e);
    }
    return [...m.values()]
      .sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name))
      .slice(0, limit)
      .map((e) => {
        const songs = topSongs(e.list, 5).map((s) => ({ name: s.name, plays: s.plays, cover: s.cover }));
        return { name: e.name, id: e.id, plays: e.plays, image: artistImages[e.id] || (songs[0] && songs[0].cover) || '', songs };
      });
  }

  function period(kind, key, ps) {
    let label, buckets;
    if (kind === 'week') {
      const s = new Date(`${key}T00:00:00Z`);
      const e = new Date(s.getTime() + 6 * 86400000);
      label = `${s.getUTCDate()} ${MESES[s.getUTCMonth()]} – ${e.getUTCDate()} ${MESES[e.getUTCMonth()]} ${e.getUTCFullYear()}`;
      buckets = DIAS.map(([short, long]) => ({ short, label: long, minutes: 0 }));
      ps.forEach((p) => { buckets[p.dow].minutes += p.ms; });
    } else if (kind === 'month') {
      const [y, mo] = key.split('-').map(Number);
      const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
      label = `${MESES_L[mo - 1]} ${y}`;
      buckets = Array.from({ length: days }, (_, i) => ({ short: String(i + 1), label: `${i + 1} ${MESES[mo - 1]}`, minutes: 0 }));
      ps.forEach((p) => { buckets[p.dom].minutes += p.ms; });
    } else {
      label = key;
      buckets = MESES_L.map((m, i) => ({ short: MESES[i], label: m, minutes: 0 }));
      ps.forEach((p) => { buckets[p.mon].minutes += p.ms; });
    }
    buckets.forEach((b) => { b.minutes = Math.round(b.minutes / 60000); });
    const songs = topSongs(ps, 25);
    const artists = topArtists(ps, 25);
    return {
      key,
      label,
      minutes: Math.round(ps.reduce((a, p) => a + p.ms, 0) / 60000),
      plays: ps.length,
      topSong: songs[0] || null,
      topArtist: artists[0] || null,
      topSongs: songs,
      topArtists: artists,
      buckets,
    };
  }

  const periods = {};
  for (const kind of ['week', 'month', 'year']) {
    const groups = new Map();
    for (const p of plays) {
      const k = p[kind];
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(p);
    }
    periods[kind] = [...groups.keys()].sort().map((k) => period(kind, k, groups.get(k)));
  }

  const first = plays.reduce((m, p) => (m && m < p.week ? m : p.week), '');
  return {
    updated: new Date(nowMs).toISOString(),
    today: iso(local(nowMs)),
    since: first,
    totalPlays: plays.length,
    periods,
  };
}

if (typeof module !== 'undefined') module.exports = { aggregate };
