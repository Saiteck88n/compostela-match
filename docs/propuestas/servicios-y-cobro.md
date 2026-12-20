# Servicios del proyecto y qué cambiar para cobrar

> Revisión del 20/12/2026 (Winston, arquitectura). Complementa [costes-produccion-y-cobro.md](costes-produccion-y-cobro.md) y [modelo-standard-premium.md](modelo-standard-premium.md). Lo marcado «confirmar» no está comprobado en la fuente oficial.

## 1. Cómo se conecta todo

```mermaid
flowchart TD
  GH[GitHub: código, CI, CodeQL, latido] -->|al fusionar| V[Vercel: web y app web]
  GH -.->|a mano| EAS[Expo EAS: compila Android e iOS]
  U((Peregrino)) --> V
  U --> APP[App nativa]
  EAS --> APP
  U --> S[(Supabase: datos, cuentas, fotos, avisos)]
  APP --> S
  U --> M[MET Norway: tiempo]
  U --> O[Mapa: OSM hoy, PMTiles en R2 preparado]
  U --> X[WhatsApp, SMS, Google Maps: se abren en el móvil]
  S --> E[Correo del código: Gmail o Resend, confirmar]
  S --> P[Servicios push de Google, Apple y Mozilla]
```

## 2. Inventario

| Servicio | Para qué | Plan y coste hoy |
|---|---|---|
| GitHub | Código, CI, análisis de seguridad, latido diario de Supabase | Gratis |
| Vercel | Publicar `apps/web` y la app web (`apps/mobile`) | Hobby, gratis |
| Supabase (eu-west-1) | Postgres, Auth por código, Storage, funciones `avisar` y `fotos`, pg_cron | Free, gratis |
| Expo EAS | Compilar la app nativa, firma de Android, variables públicas | Gratis (30 compilaciones al mes) |
| Correo del código | Enviar el código de acceso | Gmail o Resend, confirmar en Supabase → Auth → SMTP |
| MET Norway | Previsión de la etapa | Gratis, con atribución |
| OpenStreetMap | Mapa de fondo | Servidor público |
| Protomaps + Cloudflare R2 | Mapa propio (preparado, sin encender) | Tarjeta virtual con tope de 10 € y alerta de 1 $ |
| Avisos push (VAPID) | Avisos en el navegador | Gratis |
| Enlaces externos | WhatsApp, Google Maps, Gronze, Wikipedia, Booking, Oficina del Peregrino | Gratis: solo enlaces |
| Librerías | Expo, React Native, Next, Leaflet, fuentes de Google | Licencias abiertas |

Solo para desarrollar (no forman parte del producto): Claude, BMad y Expo Go.

## 3. Qué hacer con cada uno al cobrar

**Se quedan:**
- **Supabase**: pasar a Pro (25 $ al mes), que ya bloquea el anuncio.
- **Expo EAS, GitHub y las librerías**: sin cambios.
- **MET Norway**: uso comercial con atribución, que ya se muestra (confirmar en su FAQ).
- **Enlaces**: enlazar está permitido. De Gronze no se copia contenido (sus condiciones prohíben el uso comercial). Si la Guía copia textos de Wikipedia, revisar la atribución y la licencia CC BY-SA.

**Cambian antes de cobrar:**

| Servicio | Problema | Cambio | Coste |
|---|---|---|---|
| Vercel Hobby | No permite uso comercial | Cloudflare Pages (la app web es estática y la cuenta ya existe) o Vercel Pro | 0 $ (o 20 $ al mes) |
| Mapa de OSM | Su política no permite apps con mucho uso | Encender el mapa propio (PMTiles en R2). Falta el dominio | Céntimos al mes |
| Correo por Gmail | Tope diario, spam, no es para empresas | Resend con dominio propio | 0–20 $ al mes |
| Cobros | No existen | Ver la sección 4 | Comisión por venta |

**Se añaden:** dominio propio (10–15 € al año), Sentry gratuito sin datos personales, Turnstile (captcha gratuito) y contadores propios en Supabase en lugar de analítica de terceros.

## 4. Cómo cobrar

Modelo acordado: **«Pase del Camino»**, pago único por viaje (4,99–9,99 €, hipótesis), sin anuncios y sin cobrar nunca por la seguridad ni por el contacto básico.

- **Dentro de las apps, Apple y Google obligan a usar su sistema de pago** para desbloquear funciones digitales. Se quedan el 15 % con facturación menor de un millón al año. Esto cambia el plan anterior de empezar por la web.
- **RevenueCat** para los cobros de Apple y Google:
  - Gestiona los dos en un solo sitio.
  - Avisa por webhook a Supabase, que escribe la tabla `derechos` diseñada en el modelo Premium.
  - Gratis hasta unos 2.500 $ de ingresos al mes (confirmar).
- **En la web**, un Merchant of Record (Paddle o Lemon Squeezy) mejor que Stripe a secas: se encarga del IVA de cada país de la UE. Cobra alrededor del 5 % (confirmar).
- **Requisito previo:** alta fiscal (autónomo o sociedad). Las tiendas piden los datos fiscales.
- **Ingreso sin cobrar al peregrino:** afiliación de Booking (desde el 4 % de las estancias completadas). Ver [integraciones-google-booking.md](integraciones-google-booking.md).

## 5. Coste fijo aproximado cobrando

Supabase Pro (25 $) + dominio + Cloudflare (0 $) + Resend (0–20 $) + Apple (99 $ al año) + Google Play (25 $ una vez). Son unos **30–50 $ al mes**, más las comisiones de cada venta.
