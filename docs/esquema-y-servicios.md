# Yagora: esquema y servicios

Actualizado el 20/12/2026. Mantener al día cada vez que nos demos de alta en
algo, cambiemos de plan o cerremos una cuenta.

## Estado

**En producción como web.** Cualquiera puede usarla sin descargar nada:

- **App:** https://yagora.app. En el móvil se abre en el navegador y se puede
  «Añadir a pantalla de inicio» (iPhone: Safari → Compartir; Android: Chrome →
  menú), y queda como una app más, con icono y avisos.
- **Web pública:** https://www.yagora.app. Presenta la app, tiene guías por ruta,
  etapa y mes (2.394 páginas en 9 idiomas) y los textos legales.
- **Aún no está en las tiendas.** En Android hay un APK de prueba (EAS) que se
  instala a mano. Faltan la ficha de Google Play (25 $ una vez) y, si hay
  demanda, la App Store (99 $/año).
- **Fase:** antes de la beta. Hay 6 usuarios reales y 0 bots (retirados el
  20/12/2026). La beta con 20-50 peregrinos se prevé para febrero-marzo de 2027,
  y el lanzamiento público para abril de 2027 (ver
  [plan de lanzamiento](lanzamiento/plan-lanzamiento-2027.md)).

## Esquema

```mermaid
flowchart LR
  subgraph Usuarios
    M[Móvil / ordenador<br/>navegador o app instalada]
    G[Google y buscadores]
  end

  subgraph Cloudflare
    D[Dominio yagora.app<br/>Registrar]
    A[App web<br/>Worker yagora-app<br/>yagora.app]
    W[Web pública<br/>Worker yagora-web<br/>www.yagora.app]
    T[Turnstile<br/>captcha del acceso]
    WA[Web Analytics<br/>solo www, sin cookies]
    BF[Bot Fight Mode]
  end

  subgraph Supabase_UE[Supabase · Irlanda eu-west-1]
    AU[Auth<br/>código por email]
    DB[(Postgres<br/>RLS + RPC + pg_cron)]
    ST[Storage<br/>fotos sin EXIF]
    EF[Edge Functions<br/>avisar · fotos]
    RT[Realtime<br/>avisos sin contenido]
  end

  R[Resend<br/>emails del código]
  P[Servicios de avisos<br/>Web Push del navegador]
  MET[MET Norway<br/>tiempo de la etapa]
  OSM[Teselas del mapa]
  GH[GitHub<br/>código + CI]
  GSC[Google Search Console]

  M --> D --> A & W
  G --> W
  GSC -. lee sitemap .-> W
  A --> AU & DB & ST & EF
  DB -- toque --> RT -- canal privado --> A
  A --> T
  AU --> R
  EF --> P --> M
  A --> MET & OSM
  W -.-> WA
  GH -- push a main --> A & W
  GH -- db push --> DB
```

- **GPS:** solo se usa en el dispositivo. La posición nunca se envía ni se guarda; solo el número de etapa y, si se activa «Gente cerca ahora», la zona (bloques de 3 etapas, 6 horas).
- **Todo el código** está en `Saiteck88n/compostela-match`. Cada cambio va por PR, y CI ejecuta lint, tipos, tests, pgTAP, E2E, CodeQL, la búsqueda de secretos y las dependencias.
- **Despliegue:** Cloudflare Workers Builds compila y publica las dos webs en cada push a `main` (unos 5 min). Las migraciones de base de datos se aplican con `supabase db push` antes de fusionar.

## Servicios y cuentas

Quién da de alta y paga: siempre el propietario. Las claves secretas viven
solo en el servicio o en los secretos de Supabase o GitHub, nunca en el
repositorio.

| Servicio | Para qué | Plan / coste | Alta / estado | Notas |
|---|---|---|---|---|
| **Cloudflare Registrar** | Dominio yagora.app | ~precio de coste/año | Comprado; **caduca el 20/12/2027, sin renovación automática** | Recordatorio programado el 20/11/2027 |
| **Cloudflare Workers** | Alojar `yagora-app` (app) y `yagora-web` (www) | Gratis | En uso | URLs workers.dev desactivadas; límite de gasto: nunca pasar del gratuito |
| **Cloudflare Turnstile** | Captcha al pedir el código de acceso | Gratis | En uso | La clave pública está en el código; la secreta solo en Supabase |
| **Cloudflare Web Analytics** | Visitas de www, sin cookies | Gratis | Activada el 20/12/2026 | La app (yagora.app) lo bloquea por CSP: sus rutas llevan ids de personas |
| **Cloudflare Bot Fight Mode** | Frenar robots maliciosos | Gratis | Activado el 20/12/2026 | Google entra sin problema (sitemap «Correcto»). Pone la cookie `cf_clearance` (1 año), explicada en Privacidad |
| **Supabase** | Base de datos, acceso, fotos, funciones | Free | En uso (proyecto `qtwcerlrlpclmcxzzhzs`, UE) | Pasar a **Pro (25 $/mes)** hacia los 300 usuarios (copias diarias). DPA incluido en sus términos; asistente de IA **desactivado** |
| **Resend** | Emails con el código de acceso | Free (100/día) | En uso | El día del anuncio puede hacer falta Pro (20 $/mes) ese mes |
| **GitHub** | Código, PR y CI | Free | En uso (repo **público**) | No subir nunca secretos ni documentos de terceros |
| **Google Search Console** | Que Google indexe www | Gratis | Dominio verificado el 20/12/2026; sitemap enviado: **2.394 páginas, «Correcto»** | Revisar «Páginas» y «Rendimiento» |
| **Expo / EAS** | Compilar la app nativa y enviarle actualizaciones (EAS Update) | Free | Cuenta `saiteck`, proyecto `@saiteck/compostela-match` | Actualizaciones gratis hasta 1.000 usuarios al mes, sin cobro por exceso. Ver [actualizaciones](lanzamiento/actualizaciones.md) |
| **Firebase** | Avisos en la app nativa (futuro) | Free | Cuenta creada, **sin usar todavía** | Hará falta al publicar en Google Play |
| **Google Play Console** | Publicar en Android | 25 $ una vez | **Pendiente** (lo crea el propietario) | |
| **Apple Developer** | Publicar en iPhone | 99 $/año | **No**: solo si hay demanda | Mientras, la web en la pantalla de inicio |
| **MET Norway** | Previsión del tiempo de la etapa | Gratis, sin cuenta | En uso | Solo recibe coordenadas del pueblo de final de etapa |
| **Teselas del mapa** | Fondo del mapa | Gratis | En uso | Copia en Cloudflare y, si falla, OpenStreetMap |
| **Vercel** | Hosting antiguo | Hobby | **Ya no se usa: borrar los proyectos** | |
| **Correos @yagora.app** | `privacidad@`, `policy@` (en la política y en los DPA) | — | Por confirmar que reciben bien | Probar enviando un correo a cada uno |

Documentos legales de los proveedores (DPA, subencargados): ver [docs/legal](legal/LEEME.md).

## Seguimiento

- **Informe semanal** (lunes a las 9:00, tarea programada «yagora-informe-semanal»). Recoge:
  - las cifras de uso agregadas de Supabase (nunca nombres ni emails);
  - si las webs y el sitemap responden;
  - las visitas de Cloudflare Web Analytics y los datos de Google Search Console, si la sesión está abierta en el navegador de la app.
- **Los informes se guardan en `informes/`**, solo en local, sin subir a GitHub.
