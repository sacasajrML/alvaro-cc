# Bitácora — Alvaro CC

## 2026-12-14 — Arranque completo (un solo chat largo)

- Spotify: Logger cada 4 h a `spotify_plays`; `MLB · Alvaro CC Datos` publica `spotify.json` a diario; correo semanal los domingos 12:00.
- Sitio: Three.js, planeta Spotify con lunas-holograma, timeline semanas/meses/año, drag relativo a la pantalla, pellizco en mobile, `touch-action: none` (el scroll cancelaba el gesto). Hosting en Cloudflare Workers (`acc.metriclab.tech`) con Access.
- Hevy: no hay API gratis → CSV por atajo de iPhone a webhook n8n. Planeta Hevy, agujero negro central (Gargantua), alerta de datos viejos (>36 h). Vista *Entrenos* con comparación contra la última vez de la misma rutina.
- El planeta "fantasma" verde que tapaba la vista Hevy era Spotify pasando cerca de la cámara: ahora el otro planeta se oculta si está a <38 unidades.
- Playlists: 3,699 liked songs. Pedir géneros de 1,500 artistas a Spotify dio 429 → se descartó. Claude Haiku 5.5 propuso 13 playlists y clasificó todo por **~$0.04** (≈160k tokens in, 47k out). Se crearon 14 playlists privadas `ACC ·` (incluye "Por Revisar") y se sincronizan a diario.
- Cohetes: astronauta SVG sentado en la nave, viaja entre planetas en vista Sistema con datos en inglés.
- Contexto movido a `CLAUDE.md` + `docs/` para seguir en un chat nuevo.

## 2026-12-15 — Astronauta 3D

- El astronauta SVG pasó a 3D: cohete + astronauta hechos con formas de Three.js (toon shading + contorno), en un mini canvas WebGL que sigue la misma ruta en pantalla. Sin archivos ni servicios externos: corre en el navegador, costo cero.
- Mouse encima del cohete o la burbuja → va al 30% de velocidad (frena y acelera suave).
- El dato "volume up 166% vs last week" era de **Hevy** (kg levantados): comparaba 3 entrenos (7–13 dic) contra 1 (30 nov–6 dic). Ahora solo compara semanas completas y seguidas; da % solo si ambas tienen ≥2 entrenos, si no cuenta los entrenos sin %.
