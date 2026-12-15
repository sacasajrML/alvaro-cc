/*
 * Hevy CSV (Export Workouts) → data/hevy.json
 * La misma función se pega en el Code node del workflow "MLB · Alvaro CC Hevy".
 * Fechas del CSV en hora local: "13 Dec 2026, 09:55".
 */
function hevyAggregate(csvText, uploadedAtMs = Date.now()) {
  const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESES_L = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const DIAS = [['L', 'Lunes'], ['M', 'Martes'], ['X', 'Miércoles'], ['J', 'Jueves'], ['V', 'Viernes'], ['S', 'Sábado'], ['D', 'Domingo']];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

  // CSV con comillas
  const rows = [];
  let row = [], f = '', q = false;
  const text = String(csvText).replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = rows.shift() || [];
  const idx = Object.fromEntries(head.map((h, i) => [h.trim(), i]));
  const get = (r, k) => (idx[k] == null ? '' : r[idx[k]] || '');

  // "13 Dec 2026, 09:55" → fecha "local" guardada como UTC
  const parseDate = (s) => {
    const m = /(\d{1,2}) (\w{3}) (\d{4}),? (\d{1,2}):(\d{2})/.exec(s);
    return m ? new Date(Date.UTC(+m[3], MON[m[2]], +m[1], +m[4], +m[5])) : null;
  };

  const workouts = new Map();
  for (const r of rows) {
    if (r.length < 5) continue;
    const start = parseDate(get(r, 'start_time'));
    if (!start) continue;
    const key = `${get(r, 'start_time')}|${get(r, 'title')}`;
    let w = workouts.get(key);
    if (!w) {
      const end = parseDate(get(r, 'end_time'));
      w = { start, title: get(r, 'title'), minutes: end ? Math.max(0, Math.round((end - start) / 60000)) : 0, sets: [] };
      workouts.set(key, w);
    }
    if (get(r, 'set_type') === 'warmup') continue;
    const kg = parseFloat(get(r, 'weight_kg')) || 0;
    const reps = parseInt(get(r, 'reps'), 10) || 0;
    const secs = parseInt(get(r, 'duration_seconds'), 10) || 0;
    w.sets.push({ ex: get(r, 'exercise_title'), kg, reps, vol: kg * reps, secs });
  }

  const list = [...workouts.values()].sort((a, b) => a.start - b.start);
  const keys = (d) => {
    const dow = (d.getUTCDay() + 6) % 7;
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow));
    return { week: iso(monday), month: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`, year: String(d.getUTCFullYear()), dow, dom: d.getUTCDate() - 1, mon: d.getUTCMonth() };
  };

  function period(kind, key, ws) {
    let label, buckets;
    if (kind === 'week') {
      const s = new Date(`${key}T00:00:00Z`);
      const e = new Date(s.getTime() + 6 * 86400000);
      label = `${s.getUTCDate()} ${MESES[s.getUTCMonth()]} – ${e.getUTCDate()} ${MESES[e.getUTCMonth()]} ${e.getUTCFullYear()}`;
      buckets = DIAS.map(([short, long]) => ({ short, label: long, minutes: 0, volume: 0 }));
    } else if (kind === 'month') {
      const [y, mo] = key.split('-').map(Number);
      const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
      label = `${MESES_L[mo - 1]} ${y}`;
      buckets = Array.from({ length: days }, (_, i) => ({ short: String(i + 1), label: `${i + 1} ${MESES[mo - 1]}`, minutes: 0, volume: 0 }));
    } else {
      label = key;
      buckets = MESES_L.map((m, i) => ({ short: MESES[i], label: m, minutes: 0, volume: 0 }));
    }
    const ex = new Map();
    let sets = 0, reps = 0, volume = 0, minutes = 0;
    for (const w of ws) {
      const k = keys(w.start);
      const b = buckets[kind === 'week' ? k.dow : kind === 'month' ? k.dom : k.mon];
      const wv = w.sets.reduce((a, s) => a + s.vol, 0);
      b.minutes += w.minutes;
      b.volume += wv;
      minutes += w.minutes;
      volume += wv;
      sets += w.sets.length;
      const seen = new Set();
      for (const s of w.sets) {
        reps += s.reps;
        const e = ex.get(s.ex) || { name: s.ex, sets: 0, reps: 0, volume: 0, workouts: 0, bestKg: 0, bestReps: 0 };
        e.sets += 1;
        e.reps += s.reps;
        e.volume += s.vol;
        if (s.kg > e.bestKg || (s.kg === e.bestKg && s.reps > e.bestReps)) { e.bestKg = s.kg; e.bestReps = s.reps; }
        if (!seen.has(s.ex)) { e.workouts += 1; seen.add(s.ex); }
        ex.set(s.ex, e);
      }
    }
    buckets.forEach((b) => { b.volume = Math.round(b.volume); });
    const topExercises = [...ex.values()]
      .sort((a, b) => b.sets - a.sets || b.volume - a.volume)
      .slice(0, 25)
      .map((e) => ({ ...e, volume: Math.round(e.volume) }));
    const sessions = ws.slice().reverse().map((w) => {
      const d = w.start;
      return {
        label: `${DIAS[(d.getUTCDay() + 6) % 7][1].slice(0, 3)} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`,
        title: w.title,
        minutes: w.minutes,
        sets: w.sets.length,
        volume: Math.round(w.sets.reduce((a, s) => a + s.vol, 0)),
      };
    });
    return {
      key, label, workouts: ws.length, sets, reps, minutes, volume: Math.round(volume),
      topExercise: topExercises[0] || null, topExercises, sessions,
      buckets: buckets.map((b) => ({ short: b.short, label: b.label, minutes: b.volume, raw: b.minutes })),
    };
  }

  const periods = {};
  for (const kind of ['week', 'month', 'year']) {
    const g = new Map();
    for (const w of list) {
      const k = keys(w.start)[kind];
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(w);
    }
    periods[kind] = [...g.keys()].sort().map((k) => period(kind, k, g.get(k)));
  }

  // Detalle de cada entreno (cronológico): ejercicios en orden y sus series [kg, reps(, segundos)]
  const workoutsOut = list.map((w) => {
    const by = new Map();
    for (const st of w.sets) {
      let e = by.get(st.ex);
      if (!e) { e = { n: st.ex, s: [] }; by.set(st.ex, e); }
      e.s.push(st.secs ? [st.kg, st.reps, st.secs] : [st.kg, st.reps]);
    }
    const d = w.start;
    return {
      id: `${iso(d)}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
      date: iso(d),
      label: `${DIAS[(d.getUTCDay() + 6) % 7][1].slice(0, 3)} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`,
      title: w.title,
      minutes: w.minutes,
      sets: w.sets.length,
      vol: Math.round(w.sets.reduce((a, st) => a + st.vol, 0)),
      ex: [...by.values()],
    };
  });

  const OFFSET = -6 * 3600 * 1000;
  const today = iso(new Date(uploadedAtMs + OFFSET));
  const last = list[list.length - 1];
  return {
    updated: new Date(uploadedAtMs).toISOString(),
    uploadedAt: new Date(uploadedAtMs).toISOString(),
    today,
    since: list.length ? keys(list[0].start).week : '',
    lastWorkout: last ? { date: iso(last.start), title: last.title } : null,
    totalWorkouts: list.length,
    workouts: workoutsOut,
    periods,
  };
}

if (typeof module !== 'undefined') module.exports = { hevyAggregate };
