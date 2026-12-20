# Yagora

App para encontrar compañía compatible en el Camino de Santiago: personas y grupos
que caminan a tu ritmo, por tu ruta y en tus fechas. Disponible para **Android e
iOS** (Expo / React Native) y en **web** (Next.js).

## Estructura

```
apps/
  mobile/   App móvil Android + iOS (Expo SDK 58, Expo Router)
  web/      Versión web (Next.js 16), desplegada en Vercel
packages/
  core/     Lógica compartida: tipos, catálogos, rutas y etapas, compatibilidad,
            validación y paleta. Sin dependencias de interfaz.
```

Todo lo que no sea interfaz va en `packages/core`, así web y móvil se comportan
igual y la lógica se prueba una sola vez.

## Requisitos

- Node 22 o superior
- Para probar en el móvil: la app **Expo Go** (Android / iOS) o un *development build*

## Uso

```bash
npm install            # instala todo el monorepo

npm run dev:web        # web en http://localhost:3000
npm run dev:mobile     # app móvil: escanea el QR con Expo Go

npm test               # tests de todos los paquetes
npm run typecheck      # tipos de todos los paquetes
npm run lint           # lint de todos los paquetes
```

Para instalar dependencias en la app móvil usa siempre `npx expo install <paquete>`
dentro de `apps/mobile`: elige la versión compatible con el SDK de Expo.

## Calidad y seguridad (CI)

Cada pull request pasa por GitHub Actions:

| Comprobación | Qué hace |
|---|---|
| Web y núcleo | lint, tipos, tests y build de producción |
| Móvil | lint, tipos, tests, `expo-doctor` y compilación del bundle de Android e iOS |
| Dependencias | `npm audit` de producción, falla con vulnerabilidades altas o críticas |
| Secretos | gitleaks busca claves o contraseñas en el código y el historial |
| CodeQL | análisis estático de seguridad, también semanal |

Las Actions van fijadas a un commit concreto y Dependabot las mantiene al día.
Las dependencias que fija el SDK de Expo se actualizan juntas al cambiar de SDK.

## Privacidad

- La app es para **mayores de 18 años** (se valida en el cliente y se validará también
  en el servidor).
- Las fotos de perfil se recortan, se reducen a 512 px y se vuelven a codificar, sin
  metadatos EXIF (ni GPS, ni modelo de móvil).
- La app móvil bloquea explícitamente los permisos de ubicación y micrófono.
- Mientras no haya backend, el perfil solo se guarda en el dispositivo.

## Despliegue

- **Webs:** Cloudflare Workers Builds publica `apps/mobile` (la app, https://yagora.app)
  y `apps/web` (la web pública, https://www.yagora.app) en cada push a `main`.
- **Base de datos:** migraciones con `supabase db push` antes de fusionar.
- **Móvil nativo:** EAS Build (`apps/mobile/eas.json`); las tiendas, pendientes.
- Esquema completo y registro de servicios: [docs/esquema-y-servicios.md](docs/esquema-y-servicios.md).
