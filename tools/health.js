// Google Health (Fitbit) → filas de n8n → public/data/health.json
// healthRows: mismo código que el Code node "Armar Filas" en `MLB · Alvaro CC Health`.
// healthAggregate: mismo código que el Code node "Armar JSON Health". Si cambias uno, cambia el otro.

// Respuestas crudas de la API (rollups y listas) → filas por día y por ejercicio, solo desde `from` (YYYY-MM-DD).
function healthRows(responses, from) {
  const pad = (n) => String(n).padStart(2, '0');
  const civil = (c) => (c && c.year ? `${c.year}-${pad(c.month)}-${pad(c.day)}` : '');
  const offMs = (s) => (parseInt(s, 10) || -21600) * 1000;
  const localOf = (iso, off) => new Date(Date.parse(iso) + offMs(off));
  const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const hm = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  const num = (v) => (v === undefined || v === null || v === '' ? null : Number(v));

  const days = new Map();
  const day = (k) => {
    if (!days.has(k)) days.set(k, { date: k });
    return days.get(k);
  };
  const sleeps = new Map(); // por fecha de despertar
  const exercises = new Map();

  for (const r of responses) {
    if (!r) continue;
    for (const p of r.rollupDataPoints || []) {
      const k = civil(p.civilStartTime && p.civilStartTime.date);
      if (!k) continue;
      if (p.steps) day(k).steps = num(p.steps.countSum);
      if (p.distance) day(k).distance_m = Math.round(num(p.distance.millimetersSum) / 1000);
      if (p.activeZoneMinutes) {
        const a = p.activeZoneMinutes;
        day(k).azm = (num(a.sumInFatBurnHeartZone) || 0) + (num(a.sumInCardioHeartZone) || 0) + (num(a.sumInPeakHeartZone) || 0);
      }
    }
    for (const p of r.dataPoints || []) {
      if (p.dailyRestingHeartRate) {
        day(civil(p.dailyRestingHeartRate.date)).rhr = num(p.dailyRestingHeartRate.beatsPerMinute);
      } else if (p.dailyHeartRateVariability) {
        const v = num(p.dailyHeartRateVariability.averageHeartRateVariabilityMilliseconds);
        day(civil(p.dailyHeartRateVariability.date)).hrv = v === null ? null : Math.round(v * 10) / 10;
      } else if (p.vo2Max && p.vo2Max.sampleTime) {
        const t = p.vo2Max.sampleTime;
        const k = civil(t.civilTime && t.civilTime.date) || ymd(localOf(t.physicalTime, t.utcOffset));
        day(k).vo2 = Math.round(num(p.vo2Max.vo2Max) * 10) / 10;
      } else if (p.sleep && p.sleep.interval) {
        const s = p.sleep;
        const iv = s.interval;
        const end = localOf(iv.endTime, iv.endUtcOffset);
        const start = localOf(iv.startTime, iv.startUtcOffset);
        const k = ymd(end);
        const sum = s.summary || {};
        const st = {};
        (sum.stagesSummary || []).forEach((x) => { st[x.type] = num(x.minutes) || 0; });
        const asleep = num(sum.minutesAsleep) || 0;
        const e = sleeps.get(k) || { sleep_min: 0, deep_min: 0, rem_min: 0, light_min: 0, awake_min: 0, longest: 0, bed: '', wake: '' };
        e.sleep_min += asleep;
        e.deep_min += st.DEEP || 0;
        e.rem_min += st.REM || 0;
        e.light_min += (st.LIGHT || 0) + (st.ASLEEP || 0) + (st.RESTLESS || 0);
        e.awake_min += num(sum.minutesAwake) || st.AWAKE || 0;
        if (asleep > e.longest) { e.longest = asleep; e.bed = hm(start); e.wake = hm(end); }
        sleeps.set(k, e);
      } else if (p.exercise && p.exercise.interval) {
        const x = p.exercise;
        const m = x.metricsSummary || {};
        const id = String(p.name || '').split('/').pop() || x.interval.startTime;
        exercises.set(id, {
          ex_id: id,
          start: x.interval.startTime,
          end: x.interval.endTime,
          type: x.exerciseType || '',
          name: x.displayName || x.exerciseType || '',
          minutes: Math.round((parseInt(x.activeDuration, 10) || (Date.parse(x.interval.endTime) - Date.parse(x.interval.startTime)) / 1000) / 60),
          kcal: Math.round(num(m.caloriesKcal) || 0),
          avg_hr: num(m.averageHeartRateBeatsPerMinute),
          azm: num(m.activeZoneMinutes),
          steps: num(m.steps),
          distance_m: m.distanceMillimeters ? Math.round(num(m.distanceMillimeters) / 1000) : null,
        });
      }
    }
  }
  for (const [k, e] of sleeps) {
    const d = day(k);
    delete e.longest;
    Object.assign(d, e);
  }
  const dayRows = [...days.values()].filter((d) => d.date && d.date >= from).sort((a, b) => a.date.localeCompare(b.date));
  const exRows = [...exercises.values()].filter((x) => x.start.slice(0, 10) >= from).sort((a, b) => a.start.localeCompare(b.start));
  return { days: dayRows, exercises: exRows };
}

// Filas de las tablas health_days y health_exercises → JSON del planeta.
function healthAggregate(dayRows, exRows, nowMs = Date.now()) {
  const OFFSET = -6 * 3600 * 1000;
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESES_L = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const DIAS = [['L', 'Lunes'], ['M', 'Martes'], ['X', 'Miércoles'], ['J', 'Jueves'], ['V', 'Viernes'], ['S', 'Sábado'], ['D', 'Domingo']];
  const TIPOS = {
    STRENGTH_TRAINING: 'Pesas', WALKING: 'Caminata', RUNNING: 'Carrera', TREADMILL: 'Caminadora', OUTDOOR_RUN: 'Carrera',
    BIKING: 'Bici', CYCLING: 'Bici', SWIMMING: 'Natación', HIKING: 'Senderismo', YOGA: 'Yoga', ELLIPTICAL: 'Elíptica',
    WORKOUT: 'Entreno', HIIT: 'HIIT', SPORT: 'Deporte', TENNIS: 'Tenis', SOCCER: 'Fútbol', PADEL: 'Pádel',
  };
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const n = (v) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
  const avg = (xs) => { const v = xs.filter((x) => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const r1 = (v) => (v === null ? null : Math.round(v * 10) / 10);
  const r0 = (v) => (v === null ? null : Math.round(v));
  const clockMin = (s) => { if (!s) return null; const [h, m] = s.split(':').map(Number); return ((h * 60 + m - 18 * 60) + 1440) % 1440; }; // minutos desde las 18:00
  const clockStr = (v) => { if (v === null) return ''; const t = (Math.round(v) + 18 * 60) % 1440; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };
  const keysOf = (date) => {
    const d = new Date(`${date}T00:00:00Z`);
    const dow = (d.getUTCDay() + 6) % 7;
    const mon = new Date(d.getTime() - dow * 86400000);
    return { week: iso(mon), month: date.slice(0, 7), year: date.slice(0, 4), dow, dom: d.getUTCDate() - 1, mon: d.getUTCMonth() };
  };

  const days = dayRows
    .filter((r) => r && r.date)
    .map((r) => ({
      date: r.date, steps: n(r.steps), km: r.distance_m ? r1(r.distance_m / 1000) : null, azm: n(r.azm), rhr: n(r.rhr), hrv: n(r.hrv),
      sleep: n(r.sleep_min) || null, deep: n(r.deep_min), rem: n(r.rem_min), light: n(r.light_min), awake: n(r.awake_min),
      bed: r.bed || '', wake: r.wake || '', vo2: n(r.vo2),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const exercises = exRows
    .filter((x) => x && x.start)
    .map((x) => ({
      id: x.ex_id, start: x.start, end: x.end, type: x.type, name: TIPOS[x.type] || x.name || x.type,
      minutes: n(x.minutes) || 0, kcal: n(x.kcal) || 0, hr: n(x.avg_hr), azm: n(x.azm), steps: n(x.steps), km: x.distance_m ? r1(x.distance_m / 1000) : null,
      date: iso(new Date(Date.parse(x.start) + OFFSET)),
    }))
    .sort((a, b) => a.start.localeCompare(b.start));

  function period(kind, key, ds, xs) {
    let label, buckets;
    if (kind === 'week') {
      const s = new Date(`${key}T00:00:00Z`);
      const e = new Date(s.getTime() + 6 * 86400000);
      label = `${s.getUTCDate()} ${MESES[s.getUTCMonth()]} – ${e.getUTCDate()} ${MESES[e.getUTCMonth()]} ${e.getUTCFullYear()}`;
      buckets = DIAS.map(([short, long]) => ({ short, label: long, list: [] }));
      ds.forEach((d) => buckets[keysOf(d.date).dow].list.push(d));
    } else if (kind === 'month') {
      const [y, mo] = key.split('-').map(Number);
      const len = new Date(Date.UTC(y, mo, 0)).getUTCDate();
      label = `${MESES_L[mo - 1]} ${y}`;
      buckets = Array.from({ length: len }, (_, i) => ({ short: String(i + 1), label: `${i + 1} ${MESES[mo - 1]}`, list: [] }));
      ds.forEach((d) => buckets[keysOf(d.date).dom].list.push(d));
    } else {
      label = key;
      buckets = MESES_L.map((m, i) => ({ short: MESES[i], label: m, list: [] }));
      ds.forEach((d) => buckets[keysOf(d.date).mon].list.push(d));
    }
    const slept = ds.filter((d) => d.sleep);
    const sleepAvg = avg(slept.map((d) => d.sleep));
    const stageTot = slept.reduce((a, d) => a + (d.deep || 0) + (d.rem || 0) + (d.light || 0), 0);
    const types = new Map();
    xs.forEach((x) => {
      const t = types.get(x.name) || { name: x.name, count: 0, minutes: 0, kcal: 0 };
      t.count += 1; t.minutes += x.minutes; t.kcal += x.kcal;
      types.set(x.name, t);
    });
    const stepDays = ds.filter((d) => d.steps);
    return {
      key, label,
      days: ds.length,
      steps: stepDays.reduce((a, d) => a + d.steps, 0),
      avgSteps: r0(avg(stepDays.map((d) => d.steps))),
      km: r1(ds.reduce((a, d) => a + (d.km || 0), 0)),
      azm: ds.reduce((a, d) => a + (d.azm || 0), 0),
      sleepAvg: r0(sleepAvg),
      sleepNights: slept.length,
      deepPct: stageTot ? r0((100 * slept.reduce((a, d) => a + (d.deep || 0), 0)) / stageTot) : null,
      remPct: stageTot ? r0((100 * slept.reduce((a, d) => a + (d.rem || 0), 0)) / stageTot) : null,
      bedAvg: clockStr(avg(slept.map((d) => clockMin(d.bed)))),
      wakeAvg: clockStr(avg(slept.map((d) => clockMin(d.wake)))),
      rhr: r0(avg(ds.map((d) => d.rhr))),
      hrv: r1(avg(ds.map((d) => d.hrv))),
      exercises: xs.length,
      exMinutes: xs.reduce((a, x) => a + x.minutes, 0),
      topTypes: [...types.values()].sort((a, b) => b.count - a.count || b.minutes - a.minutes),
      sessions: xs.slice().reverse().slice(0, 25).map((x) => {
        const d = new Date(Date.parse(x.start) + OFFSET);
        return { label: `${DIAS[(d.getUTCDay() + 6) % 7][1].slice(0, 3)} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]} · ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`, name: x.name, minutes: x.minutes, kcal: x.kcal, hr: x.hr };
      }),
      // minutes = pasos (promedio por día en año) para reusar las barras del dashboard
      buckets: buckets.map((b) => {
        const st = b.list.filter((d) => d.steps);
        const sl = b.list.filter((d) => d.sleep);
        return {
          short: b.short, label: b.label,
          minutes: kind === 'year' ? (r0(avg(st.map((d) => d.steps))) || 0) : st.reduce((a, d) => a + d.steps, 0),
          sleep: r0(avg(sl.map((d) => d.sleep))) || 0,
          rhr: r0(avg(b.list.map((d) => d.rhr))),
        };
      }),
    };
  }

  const periods = {};
  for (const kind of ['week', 'month', 'year']) {
    const g = new Map();
    days.forEach((d) => { const k = keysOf(d.date)[kind]; if (!g.has(k)) g.set(k, { ds: [], xs: [] }); g.get(k).ds.push(d); });
    exercises.forEach((x) => { const k = keysOf(x.date)[kind]; if (!g.has(k)) g.set(k, { ds: [], xs: [] }); g.get(k).xs.push(x); });
    periods[kind] = [...g.keys()].sort().map((k) => period(kind, k, g.get(k).ds, g.get(k).xs));
  }

  const worn = days.filter((d) => d.rhr || d.sleep || d.hrv);
  return {
    updated: new Date(nowMs).toISOString(),
    today: iso(new Date(nowMs + OFFSET)),
    since: days.length ? keysOf(days[0].date).week : '',
    lastSync: worn.length ? worn[worn.length - 1].date : null,
    days,
    exercises,
    periods,
  };
}

if (typeof module !== 'undefined') module.exports = { healthRows, healthAggregate };
