# Costes, paso a producción y plan para cobrar

> Revisión del 4/12/2026. Los precios salen de las páginas oficiales y de guías de terceros consultadas ese día. **Hay que confirmarlos en la web de cada servicio antes de contratar**: cambian a menudo y algunas fuentes no coincidían (lo marco con «confirmar»). No es asesoramiento fiscal ni legal: para el alta y los impuestos, mejor un gestor.

## 1. Resumen en una línea por servicio

| Servicio | Para qué lo usamos | Hoy | ¿Sirve si cobramos? | Qué hacer | Coste mensual aprox. |
|---|---|---|---|---|---|
| **Vercel** (Hobby) | Publicar la app web y la web | Gratis | **No.** Hobby es solo para uso personal no comercial; cualquier uso comercial exige Pro | Pasar a Pro **o** mover la app a Cloudflare Pages (su plan gratis permite uso comercial; confirmar) | 0 – 20 $ |
| **Supabase** (Free) | Base de datos, login, fotos, funciones | Gratis | Técnicamente sí, pero **pausa el proyecto tras 1 semana sin actividad** y no hay copias de seguridad diarias | Pasar a Pro **antes de abrir al público**, se cobre o no: perder datos es peor que 25 $ | 25 $ |
| **Email de códigos** (Gmail SMTP según nuestras notas; la política de privacidad dice Resend: **comprobar en Supabase → Auth → SMTP**) | Enviar el código de acceso | Gratis | **No conviene.** Una cuenta personal de Gmail tiene límite diario (~500), va a spam con facilidad y no está pensada para envíos de una app | Dominio propio + proveedor transaccional (Resend: 3.000/mes y 100/día gratis; Pro 20 $ por 50.000). Subir el límite de Supabase (por defecto 30 altas/hora con SMTP propio) | 0 – 20 $ |
| **Mapa** (tile.openstreetmap.org) | Fondo del mapa | Gratis | **No.** La política de OSM prohíbe el uso intensivo sin permiso y descargar zonas para usarlas sin red; pueden bloquearnos sin avisar | Proveedor de mapas: Stadia (gratis no comercial; Starter 20 $ comercial) o MapTiler (Flex ~25–30 $, confirmar). Alternativa casi gratis: Protomaps (PMTiles) en almacenamiento propio | 0 – 30 $ |
| **Tiempo** (Open-Meteo hasta el 4/12; **ya cambiado a MET Norway**) | Previsión de la etapa | Gratis | Open-Meteo **no**: Sus condiciones dicen que una app con suscripciones es uso comercial y necesita plan de pago (Standard ~29 $/mes, confirmar) | Cambiar a **MET Norway** (api.met.no): gratuito, global, licencia abierta con atribución (confirmar en su FAQ que permite uso comercial) y exige identificarse en el User-Agent | 0 – 29 $ |
| **Avisos web** (VAPID) | Notificaciones del navegador | Gratis | Sí | Nada | 0 |
| **Firebase** (FCM) | Notificaciones de la app nativa | Aún no | Sí (gratis) | Lo crea el usuario cuando hagamos la app nativa | 0 |
| **Expo EAS** | Compilar la app nativa | Aún no | Sí: Free da 30 compilaciones/mes (15 de iOS) | Free al principio; Starter (19 $) solo si hace falta | 0 – 19 $ |
| **Apple Developer** | Publicar en App Store | Aún no | Obligatorio para iOS | Cuenta de pago anual | 99 $/año (~8 $/mes) |
| **Google Play** | Publicar en Android | Aún no | Obligatorio para Android | Pago único | 25 $ una vez |
| **GitHub** | Código y CI | Gratis | Sí. El repo es **público**: minutos de CI ilimitados. Si se hace privado, 2.000 min/mes gratis | Valorar hacerlo privado antes de cobrar (la lógica de negocio queda a la vista) | 0 – 4 $ |
| **Dominio** | Marca, emails, enlaces | No hay | Necesario | Lo compra el usuario cuando elija nombre | ~1 – 2 $ |
| **Traducción del chat en servidor** (opcional) | Traducir en móviles sin traductor integrado | No hay | Sí | Google Cloud Translation: 500.000 caracteres/mes gratis, luego 20 $ por millón. Solo si el usuario crea la cuenta | 0 – 10 $ |
| **Wikipedia / Gronze / Xunta** | Textos y enlaces de la Guía | Gratis | Sí, con atribución (Wikipedia es CC BY-SA) | Mantener la atribución | 0 |

## 2. Tres escenarios

| Escenario | Qué incluye | Coste fijo aprox. |
|---|---|---|
| **A. Beta como ahora** (sin cobrar, pocos usuarios) | Todo gratis. Riesgos: pausa de Supabase, sin copias, email por Gmail | **0 €/mes** |
| **B. Producción seria sin cobrar** (abrir al público) | Supabase Pro + dominio + email transaccional gratis + MET Norway. Vercel/OSM siguen valiendo mientras **no haya ingresos ni anuncios** (confirmar con Vercel si una beta gratuita de un proyecto que piensa cobrar cuenta como comercial) | **~27 $/mes** |
| **C. Cobrando** | B + Vercel Pro (o Cloudflare gratis) + mapa comercial + Apple + posible email de pago | **~75 – 100 $/mes** (≈ 70 – 90 €) |

**Punto de equilibrio orientativo** (escenario C, ~85 $/mes): con un Pase a **6,99 €** que deja limpio ~5 € (tras IVA ~21 % y comisión), harían falta **~17 pases al mes**. A 4,99 €, unos 25. Por suscripción mensual de 2,99 €, unas 35 personas activas.

## 3. Lo que cambia en cuanto cobremos (lista de comprobación)

1. **Vercel**: Hobby deja de valer → Pro (20 $/mes, incluye 20 $ de uso) o Cloudflare Pages. La app web es estática (`output: "single"`), se puede mover sin tocar código.
2. **Open-Meteo**: ya no se usa (cambiado a MET Norway el 4/12).
3. **Mapa OSM**: deja de valer → proveedor con licencia comercial. La URL de las teselas ya sale de `EXPO_PUBLIC_TESELAS` (y su atribución de `EXPO_PUBLIC_TESELAS_ATRIBUCION`): basta con cambiarla en Vercel y volver a publicar.
4. **Supabase Pro** (si no se hizo antes).
5. **Email** desde dominio propio.
6. **Alta fiscal**: actividad económica (autónomo o sociedad). Vender servicios digitales a particulares de la UE lleva IVA del país del comprador (ventanilla única OSS).
7. **Pasarela**:
   - **Web**: Stripe (~1,5 % + 0,25 € con tarjetas europeas; más con tarjetas de fuera, confirmar). Alternativa más cómoda: un **«vendedor registrado» (Merchant of Record)** como Paddle o Lemon Squeezy, que cobra ~5 % + 0,50 $ pero **se encarga del IVA de todos los países** y de las facturas. Con poco volumen compensa.
   - **iOS / Android**: si se vende el Premium **dentro** de la app nativa, Apple y Google obligan a usar su sistema de pago y se quedan normalmente un 15 % (programa de pequeñas empresas y suscripciones; confirmar). Lo que se compre en la web vale también en la app, porque el derecho está en nuestro servidor (tabla `derechos`).
8. **Legal**: aviso legal (LSSI) con los datos del titular, condiciones de venta y desistimiento (14 días, con excepción si el contenido digital se usa al momento y el comprador lo acepta), política de privacidad con todos los encargados del tratamiento (Supabase, Vercel/Cloudflare, proveedor de email, de mapas y de pagos).
9. **Técnico ya preparado**: la tabla `derechos` solo la escribe el servidor; falta el webhook del proveedor de pagos (función con JWT del proveedor verificado por firma) y apagar `premium_en_beta()`.

## 4. Paso a producción (orden recomendado)

1. **Hecho el 4/12**: el tiempo ya viene de MET Norway y la URL del mapa sale de `EXPO_PUBLIC_TESELAS` (si no está, se usa OSM).
   **Mapa propio (preparado)**: con `EXPO_PUBLIC_PMTILES` (URL de un recorte PMTiles de Protomaps en Cloudflare R2, servido por nuestro dominio con caché y límite de peticiones) la app dibuja nuestro mapa; si falla o la ruta se sale del recorte, vuelve sola a OSM. Gasto acotado con alerta de 1 $ y tarjeta virtual de 10 €.
2. **Antes de anunciar la app**: Supabase Pro (25 $), dominio, email transaccional con el dominio, nombre definitivo, política de privacidad con el responsable. *(Las cuentas las crea el usuario.)*
3. **Copias y monitorización**: con Pro hay copia diaria; añadir aviso si fallan las funciones (registros de Supabase) y una página de estado simple.
4. **App nativa**: expo.dev + Firebase + Apple (99 $/año) + Google (25 $).
5. **Antes de cobrar**: alta fiscal, pasarela (recomiendo Merchant of Record al principio), Vercel Pro o Cloudflare, mapa comercial, condiciones de venta.
6. **Primer cobro**: webhook → `derechos`; `premium_en_beta()` pasa a `false` con una fecha anunciada a los usuarios con antelación.

## 5. Decisiones que tomar (del usuario)

- ¿Vercel Pro (20 $, cero cambios) o Cloudflare Pages (gratis, una tarde de trabajo)?
- ¿Stripe directo (más barato, el IVA lo gestionas tú) o Merchant of Record (más caro, sin papeleo de IVA)?
- ¿Traducción del chat también en móvil (Google Cloud Translation, casi gratis a este volumen, pero los mensajes pasan por Google) o solo en el dispositivo (gratis y privado, pero hoy solo en Chrome/Edge de escritorio)?

## Fuentes (consultadas el 4/12/2026)

- Vercel: [Hobby](https://vercel.com/docs/plans/hobby), [uso justo](https://vercel.com/docs/limits/fair-use-guidelines), [Pro](https://vercel.com/docs/plans/pro-plan)
- Supabase: [precios](https://supabase.com/pricing), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [lista de producción](https://supabase.com/docs/guides/deployment/going-into-prod)
- OSM: [política de teselas](https://operations.osmfoundation.org/policies/tiles/)
- Open-Meteo: [condiciones](https://open-meteo.com/en/terms), [precios](https://open-meteo.com/en/pricing)
- MET Norway: [condiciones](https://docs.api.met.no/doc/TermsOfService), [FAQ](https://docs.api.met.no/doc/FAQ)
- Stadia: [precios](https://stadiamaps.com/pricing/); MapTiler: [planes](https://www.maptiler.com/cloud/plans)
- Resend: [precios](https://resend.com/pricing)
- Expo: [planes](https://docs.expo.dev/billing/plans/)
- Stripe: [precios](https://stripe.com/pricing)
- Google Cloud Translation: [precios](https://cloud.google.com/translate/pricing)
- Chrome: [Translator API](https://developer.chrome.com/docs/ai/translator-api)
