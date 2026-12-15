"""Genera public/data/spotify.json a partir de la salida del nodo Recently Played de n8n.

Uso: python3 -I tools/build_spotify_json.py <salida_n8n.json> public/data/spotify.json
Misma lógica que el correo semanal: semana lunes-domingo en hora de Tegucigalpa (UTC-6).
"""
import json, sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

TZ = timezone(timedelta(hours=-6))
DAYS = [("L", "Lunes"), ("M", "Martes"), ("X", "Miércoles"), ("J", "Jueves"), ("V", "Viernes"), ("S", "Sábado"), ("D", "Domingo")]
MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]


def label(start):
    end = start + timedelta(days=6)
    return f"{start.day} {MESES[start.month - 1]} – {end.day} {MESES[end.month - 1]}"


def cover_of(track):
    imgs = (track.get("album") or {}).get("images") or []
    pick = next((i for i in imgs if i.get("width") == 300), imgs[0] if imgs else None)
    return pick["url"] if pick else ""


def main(src, dst):
    raw = json.load(open(src, encoding="utf-8"))
    items = raw[0]["items"] if isinstance(raw, list) else raw["items"]
    plays = []
    for it in items:
        t = it["track"]
        local = datetime.fromisoformat(it["played_at"].replace("Z", "+00:00")).astimezone(TZ)
        monday = (local - timedelta(days=local.weekday())).date()
        plays.append({
            "week": monday,
            "weekday": local.weekday(),
            "track_id": t["id"],
            "name": t["name"],
            "artist": t["artists"][0]["name"],
            "ms": t.get("duration_ms") or 0,
            "cover": cover_of(t),
            "artist_id": t["artists"][0]["id"],
        })

    weeks = defaultdict(list)
    for p in plays:
        weeks[p["week"]].append(p)
    current = max(weeks)

    def top_songs(ps):
        c = Counter((p["name"], p["artist"]) for p in ps)
        covers = {(p["name"], p["artist"]): p["cover"] for p in ps}
        return [{"name": k[0], "artist": k[1], "plays": n, "cover": covers[k]} for k, n in sorted(c.items(), key=lambda kv: (-kv[1], kv[0][0]))]

    cur = weeks[current]
    songs = top_songs(cur)
    art = Counter(p["artist"] for p in cur).most_common()
    by_day = [0.0] * 7
    for p in cur:
        by_day[p["weekday"]] += p["ms"] / 60000

    top_artists = []
    for name, n in art[:10]:
        mine = top_songs([p for p in cur if p["artist"] == name])[:5]
        # Foto del artista: la llena el workflow con /artists; mientras tanto, la portada de su canción top
        top_artists.append({"name": name, "plays": n, "image": mine[0]["cover"] if mine else "",
                            "songs": [{"name": s["name"], "plays": s["plays"], "cover": s["cover"]} for s in mine]})

    past = []
    for wk in sorted((w for w in weeks if w < current), reverse=True)[:4]:
        ps = weeks[wk]
        s = top_songs(ps)[0]
        past.append({"label": label(wk), "minutes": round(sum(p["ms"] for p in ps) / 60000), "topSong": {"name": s["name"], "plays": s["plays"]}})

    out = {
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "Últimas 50 reproducciones (demo)",
        "weekLabel": label(current),
        "minutes": round(sum(by_day)),
        "plays": len(cur),
        "topArtist": top_artists[0] if top_artists else None,
        "topSong": songs[0] if songs else None,
        "topSongs": songs[:10],
        "topArtists": top_artists,
        "byDay": [{"day": d[0], "label": d[1], "minutes": round(m)} for d, m in zip(DAYS, by_day)],
        "pastWeeks": past,
    }
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(f"semana {out['weekLabel']}: {out['plays']} reproducciones, {out['minutes']} min; pasadas: {len(past)}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
