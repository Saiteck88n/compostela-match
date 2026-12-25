# Imágenes de la ficha de Google Play

En `es/` e `en/`, listas para subir a Play Console:

- `1-personas` … `6-credencial`: capturas de móvil, 1080 × 1920, en ese orden.
- `portada`: gráfico de funciones, 1024 × 500.
- El icono de 512 × 512 es `apps/mobile/public/icono-512.png`.

Las pantallas son las de la app real, pero la gente, los grupos, los mensajes y el
tiempo son **inventados** (cada imagen lo dice al pie). El servidor está simulado en
`capturar.mjs`: no se conecta a la base de datos de Yagora. No hay fotos de personas.

Las capturas se hacen con la versión web. Antes de elegir una pantalla hay que mirar
que en Android sea igual: **el mapa no lo es** (en Android se abre Google Maps), así
que no puede salir. Tampoco los avisos ni el modo sin conexión, que son solo de la web.

La Guía no sale porque en inglés su contenido aún está en español.

## Volver a hacerlas

Si cambia el diseño de la app. Desde `e2e/`:

```bash
export EXPO_PUBLIC_SUPABASE_URL=https://yagora-ejemplo.test EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=ejemplo EXPO_PUBLIC_TURNSTILE_SITE_KEY=
npm run --prefix ../apps/mobile export:web -- --output-dir ../../e2e/.web-servidor --clear
node servir.mjs .web-servidor 8091 &
node ../docs/lanzamiento/google-play/capturar.mjs .web-servidor/crudos-es es
node ../docs/lanzamiento/google-play/componer.mjs .web-servidor/crudos-es es
# Y lo mismo con «en».
```
