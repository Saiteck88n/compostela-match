---
title: "Compostela Match: ¿lista para usuarios reales?"
template: production-readiness
version: 1.0.0
status: final
created: "2026-12-20"
updated: "2026-12-20"
sources:
  - supabase/config.jsonc
  - supabase/migrations/
  - supabase/functions/avisar/index.ts
  - supabase/functions/fotos/index.ts
  - .github/workflows/ci.yml
  - .github/workflows/latido.yml
  - docs/propuestas/costes-produccion-y-cobro.md
  - "Supabase (proyecto qtwcerlrlpclmcxzzhzs): asesores de seguridad y rendimiento, y recuentos, 20/12/2026"
---

# Compostela Match: ¿lista para usuarios reales?

## Table of Contents

- [Summary](#summary): veredicto y los tres riesgos principales
- [Service and criticality](#service-and-criticality): qué se lanza y qué pasa si cae
- [Dependency and failure modes](#dependency-and-failure-modes): dependencias y cómo falla cada una
- [Capacity and scaling limits](#capacity-and-scaling-limits): techo de usuarios y primer cuello de botella
- [Observability and alerting](#observability-and-alerting): cómo nos enteramos de un fallo
- [Recovery and security hygiene](#recovery-and-security-hygiene): copias, vuelta atrás y secretos
- [Launch blockers and verdict](#launch-blockers-and-verdict): lo que hay que cerrar antes de anunciar
- [Open questions](#open-questions)

## Summary
**Veredicto: Conditional Go.** Vale para la beta cerrada actual. **No** se debe anunciar al público hasta cerrar los cinco bloqueos de la tabla final. El anuncio será a un público muy amplio, así que la capacidad pesa tanto como la seguridad.

- **Nivel del servicio:** bajo-medio. Si cae, nadie pierde dinero ni queda en peligro: la app no es de emergencias, y «Avisar a casa» abre WhatsApp o SMS del propio móvil. Pero guarda datos personales (perfiles, chats, selfies de verificación), así que **perder o filtrar datos** es el riesgo serio, no la caída.
- **Riesgo 1 · Copias de seguridad:** el plan gratuito de Supabase no tiene copias diarias. Un error o un borrado no tiene vuelta atrás. Confirmado: el proyecto sigue en el plan Free.
- **Riesgo 2 · Nadie se entera si algo falla:** no hay ningún registro de errores de la app ni alertas. Los fallos solo se ven si un usuario se queja.
- **Riesgo 3 · Correo del código de acceso:** si sale por un Gmail personal, tiene un tope diario y cae en spam. Sin correo no entra nadie nuevo. No se sabe si sale por Gmail o por Resend. Hay que comprobarlo en Supabase → Auth → SMTP; se cierre como se cierre, el arreglo es el mismo.
- **Responsable de firmar:** el dueño del proyecto (única persona del equipo).

## Service and criticality
**Qué se lanza:**
- **App** (`apps/mobile`, Expo SDK 58), publicada como web estática en Vercel: https://compostela-match-mobile.vercel.app
- **Web pública** (`apps/web`, Next 16): portada, caminos y etapas, normas y privacidad. https://compostela-match.vercel.app
- **Supabase** (eu-west-1, Postgres 17): inicio de sesión por código, perfiles, Descubre, chat, grupos, quedadas, verificación con selfie, avisos push y moderación.

**Estado medido el 20/12/2026:** 48 cuentas, 41 mensajes, 1 suscripción push y una base de datos de 14 MB con 0,45 MB de fotos. Ninguna alta ni inicio de sesión en los últimos 7 días.

**Qué pasa si falla:**

| Qué falla | Qué nota el peregrino | Gravedad |
|---|---|---|
| Caída de la app o de Supabase unas horas | No ve Descubre ni el chat. «Hoy» y la guía siguen funcionando en el móvil sin cuenta | Baja |
| Pérdida de datos (sin copia) | Pierde perfil, conexiones y chats | **Alta** |
| Filtración (selfies, chats, etapa del día) | Riesgo para su privacidad y su seguridad física en el Camino | **Crítica** |
| No llega el correo con el código | No puede entrar ni darse de alta | Media |

**Objetivos acordados:**
- **Disponibilidad:** 99,5 % al mes en la temporada del Camino (de abril a octubre), unas 3,6 horas de caída al mes. Fuera de temporada no hay objetivo.
- **Pérdida de datos aceptable:** como mucho 24 horas, que es lo que da la copia diaria de Supabase Pro.
- **Tiempo para volver a funcionar:** menos de 1 día.
- **Guardia:** una sola persona, en horario normal, sin turnos. Encaja con el nivel del servicio.

## Dependency and failure modes
```mermaid
flowchart LR
  U[Móvil del peregrino] -->|estática| V[Vercel: app y web]
  U -->|API con su sesión| S[(Supabase: Postgres + Auth + Storage)]
  U --> M[MET Norway: tiempo]
  U --> O[OSM / PMTiles: mapa]
  S -->|código de acceso| E[SMTP: correo]
  S --> F[Función avisar]
  F --> P[Servicios push de Google, Apple y Mozilla]
  GH[GitHub Actions: latido diario] --> S
  classDef ext fill:#FBEFC2,stroke:#7A5C00
  class M,O,E,P ext
```

Si fallan el tiempo, el mapa o los avisos push, solo se pierde ese trozo de pantalla. Las únicas dependencias imprescindibles son Supabase y el correo.

| Fallo | Estado | Qué pasa hoy (evidencia) | Qué hacer |
|---|---|---|---|
| El servicio del tiempo tarda o se cuelga | pass | `TiempoEtapa.tsx` corta la petición con `AbortController` | — |
| El mapa propio no responde | pass | `fondo-mapa.ts` espera 5 s y vuelve solo a OSM | — |
| Supabase tarda o se cuelga | gap | Las llamadas del cliente no tienen tiempo máximo y la pantalla puede quedarse cargando | Poner un tiempo máximo y un mensaje de «sin conexión» en las pantallas con red |
| Un servicio push se cuelga | gap | `avisar` espera todos los envíos con `Promise.all` y ninguno tiene tiempo máximo | Poner unos 10 s por envío |
| Supabase gratuito se pausa tras 7 días sin uso | pass (provisional) | `latido.yml` consulta la base de datos cada día. Sin altas en 7 días, es lo único que la mantiene despierta | Desaparece al pasar a Pro |
| Avalancha de altas o de códigos (bots) | gap | Límite de 30 inicios de sesión cada 5 minutos por dirección IP y sin captcha. Turnstile sigue pendiente | Activar Turnstile en Supabase Auth |
| Correo de código: tope diario o spam | unverified | Depende de que sea Gmail o Resend | Dominio propio y Resend |
| Spam en chats y grupos | pass | `enviar_mensaje`: 20 por minuto y 300 por día. Igual en grupos. Avisos: 60 por hora. Denuncias: tope en 24 h | — |
| Un usuario lee datos ajenos | pass (con nota) | Las 12 tablas sensibles tienen RLS sin políticas, así que solo se accede por funciones que comprueban la sesión. Las de moderación comprueban `es_moderador` | Ver la nota sobre las 54 funciones en la sección de recuperación y seguridad |
| Migración a medias o despliegue desfasado | pass | El CI aplica las migraciones a un Supabase local y pasa las pruebas pgTAP y E2E antes de fusionar | — |
| Crecimiento sin límite de datos | pass | 4 tareas programadas purgan mensajes, grupos, avisos y quedadas. 0 fallos en 14 días | — |
| Clave VAPID o claves de Supabase caducan o se filtran | unverified | Están en los secretos de Supabase y de GitHub. No hay un procedimiento escrito para rotarlas | Escribir en una página cómo rotar cada clave |
| Un paquete nuevo rompe la compilación | gap (visto hoy) | Expo publicó parches y `expo-doctor` hizo fallar el CI de todas las ramas | Arreglado en el PR 64. Valorar Dependabot o Renovate semanal |
| Caída de Vercel o de su región | n/a | La app es estática. La alternativa ya estudiada es Cloudflare Pages | — |

## Capacity and scaling limits
- **Uso esperado:** un anuncio a un público muy amplio, sin cifra todavía. Lo prudente es preparar **miles de altas en el primer día** y picos por la tarde, al terminar la etapa. `[ASSUMPTION: miles de altas en 24 h; ajustar cuando haya plan de difusión]`
- **Techo medido:** no hay ninguna prueba de carga, así que el techo real es **unverified**.
- **Primer cuello de botella ante un pico 10 veces mayor:**
  1. **El correo del código.** Gmail admite unos 500 al día. Por defecto, Supabase con SMTP propio admite 30 altas por hora en producción. Una mención en un foro de peregrinos lo supera en minutos.
  2. **Las conexiones de Postgres.** La instancia gratuita tiene `max_connections = 60` (medido). Con el pooler de Supabase da para cientos de usuarios a la vez, porque las consultas son pequeñas.
- **Qué protege hoy:** los límites por usuario de mensajes y avisos, `max_rows = 200` en la API y los límites de altas por IP de Supabase Auth. Falta el captcha.
- **Recomendación:** con un anuncio tan amplio, sí hace falta una **prueba de carga pequeña** antes de anunciar. Se haría contra un proyecto de prueba, nunca contra el real, simulando unos 500 usuarios a la vez en Descubre y el chat. Así se mide el techo real y se ve si la instancia Pro básica basta o hay que subir de tamaño. También hay que subir el límite de correo, que es lo primero que se rompe.

## Observability and alerting
| Qué | Estado | Evidencia |
|---|---|---|
| Errores de la app en el móvil del usuario | gap | No hay Sentry ni nada parecido. Un error en pantalla no lo ve nadie |
| Registros de las funciones | pass | `avisar` y `fotos` registran el paso y el código de error en JSON, sin datos personales |
| Tareas programadas de la base de datos | pass | Se pueden consultar en `cron.job_run_details`, pero nadie avisa si fallan |
| Latido diario | parcial | Si falla, GitHub manda un correo al dueño del repositorio. No hay una alerta propia |
| Alertas que afecten al usuario (no puede entrar, el chat no envía) | gap | No hay ninguna |
| Página de estado o guía de qué hacer ante un fallo | gap | No hay ninguna |

**Lo mínimo que propongo, sin servicios nuevos de pago:**
- Usar Sentry en su plan gratuito para los errores de la app, con datos personales desactivados (`sendDefaultPii: false`) y sin enviar textos ni ubicación.
- Comprobar cada día, en el mismo workflow del latido, que no hay tareas programadas fallidas en las últimas 24 horas.
- Escribir una guía de una página: qué mirar si «no llega el código» y qué mirar si «no carga».

## Recovery and security hygiene
| Qué | Estado | Evidencia |
|---|---|---|
| Copia de seguridad diaria | gap | El plan Free no la tiene (ver el documento de costes) Confirmado: sigue en Free. |
| Restauración probada | unverified | Nunca se ha restaurado una copia |
| Volver a la versión anterior de la app o la web | pass | En Vercel se vuelve a cualquier publicación anterior con un clic. El estilo tiene su interruptor (`*_TEMA=clasico`) |
| Volver atrás una migración | gap | Las migraciones solo avanzan. Sin copia, un error en una migración no tiene vuelta atrás |
| Interruptor para apagar funciones | parcial | Existe el del estilo. No hay uno para apagar Descubre o el chat si hay abuso |
| Secretos | pass | No hay ninguno en el repositorio (lo comprueba el CI). Las claves privadas viven en los secretos de Supabase y GitHub. Las funciones exigen JWT |
| Mínimo privilegio | pass (con nota) | El asesor marca 54 funciones `SECURITY DEFINER` que puede ejecutar un usuario con sesión. Es el diseño elegido: todo el acceso pasa por ellas. Las de moderación comprueban `es_moderador` (revisado) |
| Protección contra contraseñas filtradas | n/a | El asesor la marca, pero el acceso es por código al correo, sin contraseña |
| Datos personales | pass | El GPS no sale del móvil. Las fotos van sin EXIF. Las selfies se borran tras resolver la verificación. Se puede exportar y borrar la cuenta |

**Nota sobre las 54 funciones.** El riesgo no está en que existan, sino en que una nueva se olvide de comprobar la sesión. Propuesta: una prueba pgTAP que recorra todas las funciones `SECURITY DEFINER` y falle si alguna no menciona `auth.uid()` y no está en una lista de excepciones.

## Launch blockers and verdict
| Problema | Gravedad | ¿Bloquea anunciar? | Responsable | Cómo se cierra |
|---|---|---|---|---|
| Sin copia diaria ni restauración probada | Alta | **Sí** | Tú (pago) y Winston (prueba de restauración) | Supabase Pro (25 $ al mes) y restaurar una vez en un proyecto de prueba |
| Correo de código por Gmail, con tope y spam | Alta | **Sí** | Tú (dominio y cuenta) y Winston (configuración) | Dominio propio, Resend y subir el límite de correos por hora en Auth |
| Sin captcha en el alta | Media | **Sí** | Winston | Turnstile en el formulario y en Supabase Auth (gratis) |
| Nadie se entera de los errores | Media | **Sí** | Winston (tú creas la cuenta) | Sentry gratuito sin datos personales y una comprobación diaria de las tareas programadas |
| Llamadas a Supabase sin tiempo máximo | Media | No | Winston | Tiempo máximo y mensaje de «sin conexión» |
| Envíos push sin tiempo máximo | Baja | No | Winston | Unos 10 s por envío en `avisar` |
| Ninguna prueba vigila las funciones sin comprobación de sesión | Media | No | Winston | Prueba pgTAP automática |
| Sin guía ante fallos ni rotación de claves escrita | Baja | No | Winston | Una página en `docs/` |
| Paquetes de Expo desfasados que rompen el CI | Baja | No | Winston | PR 64 ahora y Dependabot después |
| Techo de usuarios sin medir ante un anuncio masivo | Alta | **Sí** | Winston | Prueba de carga de unos 500 usuarios a la vez en un proyecto de prueba y ajustar el tamaño de la instancia |
| Vercel Hobby no admite uso comercial | Media | Solo antes de cobrar | Tú | Vercel Pro o Cloudflare Pages |

**Veredicto: Conditional Go.**
- Para la beta actual, con pocos usuarios invitados, se puede seguir como está.
- Para anunciarla al público hay que cerrar antes los cinco bloqueos: copias, correo, captcha, aviso de errores y prueba de carga.
- Coste aproximado: unos 27 $ al mes más el dominio, y algo más si la prueba de carga pide una instancia mayor. El resto es trabajo mío, de dos a tres días.

## Open questions

1. **Proveedor del correo del código (Gmail o Resend).** Responsable: tú. Se mira en Supabase → Auth → SMTP. No bloquea: el arreglo es el mismo en los dos casos.
2. **Tamaño del anuncio.** Responsable: tú. Cuando haya plan de difusión, con una cifra aproximada y una fecha, se ajusta la prueba de carga.
