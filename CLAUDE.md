# Compostela Match: guía para agentes

Monorepo con npm workspaces. Lee también el `AGENTS.md` de cada app antes de tocarla:
`apps/web/AGENTS.md` (Next.js 16, con cambios de API) y `apps/mobile/AGENTS.md`
(Expo SDK 58: consulta la documentación de esa versión, no la de memoria).

## Reglas del proyecto

- **La lógica va en `packages/core`.** Tipos, catálogos, cálculos y validaciones no
  viven en componentes. El núcleo no puede importar React, React Native ni librerías
  de iconos: los iconos son claves (`IconoPoi`) y cada app los pinta.
- **Nada de datos inventados presentados como reales.** Si un dato no está
  verificado, se dice ("en preparación", "datos de ejemplo").
- **Edad mínima 18.** No se baja nunca; es protección de menores.
- **Privacidad por defecto.** Ubicación aproximada (etapa), nunca GPS. Fotos sin EXIF.
  Ningún dato personal en logs, URLs ni analítica.
- **Secretos fuera del repo.** Van en GitHub Secrets, EAS o Vercel; `.env*` está ignorado.
- Textos de la interfaz y comentarios en **español**.

## Antes de dar algo por terminado

```bash
npm test && npm run typecheck && npm run lint
npm run build -w @compostela/web
cd apps/mobile && npx expo-doctor && npm run bundle:check
```

## Trabajo con Git

Cada fase en su rama y su pull request; `main` solo recibe merges con el CI en verde.
