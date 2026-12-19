# Pendientes — Alvaro CC

## Abiertos

- **ACC-001 · Playlists en el dashboard.** Pestaña *Playlists* en el planeta Spotify: cada playlist `ACC ·` con cuántas canciones, las agregadas esta semana y botón para abrirla en Spotify. Requiere que n8n escriba `public/data/playlists.json` (desde `spotify_buckets` + `spotify_liked` + `spotify_plays`).
- **ACC-002 · Playlists por contexto.** "Gym" (lo que suena durante los entrenos de Hevy, cruzando `played_at` con inicio/fin de cada entreno) y por hora del día. Necesita más historial.
- **ACC-003 · Análisis semanal con Claude.** Workflow semanal que manda un resumen (no datos crudos) a Claude para escribir datos curiosos en inglés para los cohetes, sobre todo cruces Spotify × Hevy. Guardar en `public/data/facts.json` y que `rocketFacts()` los mezcle con los calculados en el navegador. Medir costo en `claude_usage`.
- **ACC-004 · Importar historial extendido de Spotify** cuando llegue el correo (pedido el 14 dic 2026; datos de cuenta ≤5 días, extendido ≤30 días). Importar a `spotify_plays` para tener años de historia.
- **ACC-005 · Ajustar playlists.** "Static Hearts Alt Rock" tiene ~630 canciones: considerar partirla. 264 quedaron en "Por Revisar".
- **ACC-006 · Confirmar en vivo**: contraste de hologramas, pellizco/zoom en iPhone, cohetes y vista Entrenos.
- **ACC-007 · Planetas futuros.** Strava (API con suscripción, Single Player Mode), Garmin, lectura (Goodreads, Fable).
- **ACC-009 · Constelaciones con hora.** Ya hay horas exactas en las tres fuentes (`played_at` de Spotify, inicio de Hevy, `exercises[].start` y sueño de Health). Ideas: qué sonaba en el pico de pulso, sueño en días de gym vs. sin gym, pulso por minuto durante cada entreno (`heart-rate/dataPoints:rollUp` con `windowSize: 60s`, máx. 14 días).
- **ACC-010 · Confirmar en vivo la estación Health** (tarjetas, pestañas Sueño / Corazón / Actividad en iPhone, alerta de la Charge 6).
- **ACC-008 · Atajo de Hevy.** Confirmar *Show in Share Sheet* (Receive: Files) y *Add to Home Screen*.

## Cerrados

- Google Health (Fitbit) conectado: workflow diario, tablas, estación central en el agujero negro y Fitbit dentro de *Entrenos* de Hevy (19 dic 2026).

- Spotify Logger, Datos diarios, correo semanal, dashboard en Cloudflare con Access (14 dic 2026).
- Planeta Hevy + agujero negro + alerta + atajo iOS + vista Entrenos (14 dic 2026).
- Playlists `ACC ·` creadas y sincronizándose (14 dic 2026).
- Cohetes con astronauta (datos calculados en el navegador) (14 dic 2026).
