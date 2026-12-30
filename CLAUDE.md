# Yagora: guía para agentes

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
- **Privacidad por defecto.** Ubicación aproximada (etapa): el GPS solo se usa en el dispositivo (mapa, sugerir etapa, calcular la zona) y nunca se envía ni se guarda. Solo si la persona activa «Gente cerca ahora» se envía el número de zona (3 etapas), 6 horas como mucho. Fotos sin EXIF.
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

## Equipo de agentes (`.claude/agents/`)

| Agente | Cuándo usarlo |
|---|---|
| `probador-ux` | Tras cambiar pantallas o flujos: ejecuta `npm run test:e2e` y explora la app como un peregrino. |
| `producto` | Para priorizar mejoras o preparar una fase. Escribe en `docs/propuestas/`. |
| `seguridad` | Antes de fusionar cambios en base de datos, auth, datos personales o integraciones. |

Las pruebas E2E (`e2e/`) usan Playwright sobre el destino web de Expo. En el CI se
ejecutan también contra un Supabase local con Mailpit (login por código real).
