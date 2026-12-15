# Alvaro · Life Metrics

Dashboard personal con tema espacial. Cada fuente de datos es un planeta; el primero es Spotify.

- `public/` — el sitio (Three.js local en `assets/`, sin CDN).
- `public/data/spotify.json` — datos del planeta de Spotify. Lo escribe n8n (ver abajo).
- `tools/build_spotify_json.py` — genera el JSON a mano desde la salida del nodo *Recently Played* (solo para pruebas).
- Publicación: Cloudflare Workers Builds conectado a este repo; cada push a `main` se publica solo.

## Datos
`MLB · Spotify Logger` guarda las reproducciones en la tabla `spotify_plays` de n8n cada 4 h.
Un workflow calcula la semana (lunes–domingo, hora de Tegucigalpa) y actualiza `public/data/spotify.json`.
