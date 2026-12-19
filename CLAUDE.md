# CLAUDE.md — Alvaro CC

Contexto para Claude. Leer esto primero, luego `docs/pendientes.md` y las últimas 2–3 entradas de `docs/bitacora.md`.

## Qué es

Dashboard personal de métricas de vida de Álvaro Jr. (cofundador de MetricLab). Tema espacial, morado, Three.js.
Cada fuente de datos es un **planeta** que orbita un **agujero negro** central (estilo Gargantua):

- **Planeta 01 — Spotify** (verde, logo planetizado). Lunas = top artistas con foto en holograma y swirls de 3 colores de la foto.
- **Planeta 02 — Hevy** (azul, gimnasio). Lunas = top ejercicios. Abre en la pestaña *Entrenos*: compara cada entreno con la última vez de la misma rutina (por nombre) y muestra mini líneas de progreso (1RM estimado).
- **Estación central — Google Health** (el agujero negro, rosa). Tocarlo abre la estación de la Fitbit Charge 6. Izquierda: una tarjeta por métrica (sueño promedio, pulso en reposo, HRV, pasos al día, minutos en zona) con cambio contra el periodo anterior y mini tendencia. Derecha: pestañas *Sueño* (una barra por noche de la hora de dormir a la de despertar, color por fase), *Corazón* (pulso en reposo y HRV en gráficas separadas, días de gym marcados) y *Actividad* (pasos por día con meta de 10k y tarjetas de ejercicios). Sin barras 3D: el agujero negro va limpio; lunas = tipos de ejercicio. Los ejercicios de la pulsera se empatan por horario con los entrenos de Hevy (Hevy = detalles, Fitbit = pulso/kcal): salen en la vista *Entrenos* y en *Actividad*. Alerta si la pulsera lleva >2 días sin sincronizar.
- **Diseño**: cada planeta es una estación con vista hecha para su tipo de datos. Nada de separadores "·" ni em dashes en textos: comas, columnas o líneas aparte.
- **Cohetes**: en vista *Sistema*, cada 22–32 s un astronauta 3D cartoon (formas de Three.js en un canvas propio, sin modelos externos) montado en un cohete viaja entre planetas y cuenta un dato en **inglés** (tocarlo lo pausa; con el mouse encima va al 30%). La comparación semanal del gym solo usa semanas completas y seguidas, y da % solo si ambas tienen ≥2 entrenos. Hoy los datos se calculan en el navegador (`rocketFacts()` en `app.js`).
- Timeline arriba: Semanas (12) / Meses (12) / Año (5); periodos sin datos aparecen bloqueados.

URL: **https://acc.metriclab.tech** (Cloudflare Workers + Cloudflare Access; solo entra alvaro.jr@metriclab.tech con PIN por correo).

## Cómo trabajar con Álvaro

- Todo en **español** (él escribe en spanglish). Los textos de los cohetes y los nombres de playlists pueden ir en inglés/spanglish.
- Una recomendación clara con su porqué. Simplicidad, causa raíz, no diagnosticar sin datos.
- Él hace los pasos de dashboards (Cloudflare, Spotify, iPhone) a mano: dale pasos cortos. No uses automatización de navegador salvo que la pida.
- **Secretos nunca en el chat ni en el repo**: tokens y keys van directo a credenciales de n8n.
- Recarga dura en Safari: **Cmd+Option+R** (Cmd+Shift+R es modo lector).

## Repo

| Ruta | Qué es |
|---|---|
| `public/index.html`, `style.css`, `app.js` | El sitio (ES module, ~1500 líneas en `app.js`). |
| `public/assets/three.*.js` | Three.js r187 local (sin CDN). |
| `public/data/spotify.json` | Lo escribe n8n cada día (`MLB · Alvaro CC Datos`). |
| `public/data/hevy.json` | Lo escribe n8n al recibir el CSV de Hevy (`MLB · Alvaro CC Hevy`). Incluye `workouts[]` con series por ejercicio. |
| `tools/aggregate.js` | Agregación de Spotify. **Mismo código** que el Code node "Armar JSON" en n8n: si cambias uno, cambia el otro. |
| `public/data/health.json` | Lo escribe n8n cada día (`MLB · Alvaro CC Health`). Incluye `days[]` (por día) y `exercises[]` (con hora UTC). |
| `tools/health.js` | `healthRows` y `healthAggregate`: **mismo código** que los Code nodes "Armar Filas" y "Armar JSON Health". |
| `tools/hevy.js` | Agregación del CSV de Hevy. **Mismo código** que el Code node "Armar JSON Hevy". |
| `wrangler.jsonc`, `public/_headers` | Cloudflare Workers (assets estáticos), noindex, no-cache. |

Publicar = `git push` a `main` → Workers Builds despliega solo (1–2 min). Antes de push: `git pull --rebase origin main` (n8n también hace commits de datos).
Probar sintaxis: `cp public/app.js /tmp/chk.mjs && node --check /tmp/chk.mjs`. Las fotos de Spotify (`i.scdn.co`) no cargan en el sandbox; es normal.

## n8n (n8n.metriclab.tech, proyecto personal)

Todos con prefijo `MLB · ` y error workflow `COM · Error Handler` (`hNwxJXgPI6xBsmln`). Zona horaria America/Tegucigalpa.

| Workflow | ID | Qué hace |
|---|---|---|
| MLB · Spotify Logger | `eVRski6Rx24zOhAe` | Cada 4 h: Recently Played → tabla `spotify_plays`. |
| MLB · Alvaro CC Datos | `l6i9q9nZlgEU77CK` | Diario 06:00: agrega `spotify_plays` + fotos de artistas → commit `spotify.json`. |
| MLB · Spotify Resumen Semanal | `ksj90n2idhaAcJj2` | Domingo 12:00: correo con el resumen de la semana. |
| MLB · Alvaro CC Hevy | `atjj4vi4EgXv0Jmm` | Webhook POST (la URL está en el nodo; no la pongas en docs): recibe el CSV del atajo de iPhone → commit `hevy.json`. |
| MLB · Alvaro CC Playlists | `E2H0emFrZVzo9jtx` | Diario 05:30: liked songs nuevas → tabla `spotify_liked`; Claude (Haiku 5.5, sin thinking) las clasifica en las playlists de `spotify_buckets`. Trigger manual *Cargar Todo* = biblioteca completa. Registra tokens en `claude_usage`. |
| MLB · Alvaro CC Health | `OjarBY6wabGOIGyo` | Diario 06:15: Google Health API (últimos 10 días) → tablas `health_days` / `health_exercises` → commit `health.json`. Trigger manual *Cargar Todo* = 400 días. |
| MLB · Alvaro CC Playlists Sync | `InM8L8xiTEOuIxVq` | Diario 06:00: crea en Spotify las playlists `ACC · …` que falten y les agrega (arriba) las canciones clasificadas no sincronizadas. Nunca borra. |

Todos los workflows de este proyecto están en el folder `Alvaro-CC` de n8n.

Tablas de n8n: `health_days` (`ATnck3d8XrATDP5q`: date, steps, distance_m, azm, rhr, hrv, sleep_min, deep/rem/light/awake_min, bed, wake, vo2), `health_exercises` (`ULaO9EstZvUmLv7H`: ex_id, start, end, type, name, minutes, kcal, avg_hr, azm, steps, distance_m), `spotify_plays` (`om0fQEvRSVUbbFd1`), `spotify_liked` (`LqDdBxtFJG9600cM`: track_id, name, artists, album, year, added_at, bucket, synced), `spotify_buckets` (`dlGJk4dM7qJIjMRs`: bucket_key, name, description, playlist_id; 13 playlists + `unsorted` = "Por Revisar"), `claude_usage` (`FxuzwjgNrmaoJgED`).

Credenciales (por nombre): `Spotify Credentials` (OAuth2 genérico; scopes `user-read-recently-played user-library-read playlist-read-private playlist-modify-private`), `GitHub alvaro-cc` (token fine-grained, solo este repo), `Anthropic Alvaro CC`, `Alvaro.Jr Gmail`, `Google Health` (Google OAuth2; proyecto de Google Cloud "Alvaro CC", app *In production* sin verificar, scopes `googlehealth.*.readonly`: activity_and_fitness, health_metrics_and_measurements, sleep, location, mindfulness, ecg).

## Gotchas aprendidos

- Spotify (app Personal / dev mode): límite bajo. Pedir 1,500 artistas seguidos da 429 y bloquea un rato. Pausas de 1.5–2 s y lotes pequeños. **No hay géneros masivos**: por eso clasifica Claude.
- Endpoints 2026: crear playlist `POST /v1/me/playlists`; agregar `POST /v1/playlists/{id}/items` (máx. 100 URIs). `/tracks` ya no existe.
- Recently Played solo da 50 reproducciones: el historial se construye desde el 14 dic 2026. Historial extendido pedido a Spotify el 14 dic (llega en ≤30 días).
- Claude Haiku 5.5 piensa por defecto: con `max_tokens` bajo se come todo en thinking. Mandar `thinking: {type: 'disabled'}` para tareas simples.
- En n8n, un nodo que devuelve 0 items detiene la rama: los Code nodes devuelven un item marcador y un IF decide.
- Google Health API (`health.googleapis.com/v4`, sucesor de la Fitbit Web API): rollups diarios (`:dailyRollUp`) máx. 90 días por pedido (14 para AZM/calorías/pulso); listas en páginas de 25, más recientes primero. `total-calories` no acepta `list`. El sueño trae siestas: hasta ~4 sesiones por día. Sin scope `profile`, `/profile` da 403. Los pasos mezclan iPhone (HealthKit) y pulsera; el rollup ya los reconcilia. Historial disponible desde dic 2025.
- Hevy no tiene API gratis (Pro). Flujo: Hevy → Export Workouts (CSV) → compartir al atajo iOS **"Hevy a Alvaro CC"** → webhook. La exportación falla desde iPhone Mirroring; hacerlo en el teléfono. La alerta naranja del planeta Hevy aparece si el último upload tiene >36 h y abre el atajo.
