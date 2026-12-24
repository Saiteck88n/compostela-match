# Yagora: revisión antes de publicar

> Empezada el 20/12/2026. Cada apartado termina con lo que **bloquea** el lanzamiento público y lo que no.
> Precios tomados de `docs/propuestas/costes-produccion-y-cobro.md` (4/12/2026): hay que confirmarlos en la web de cada servicio antes de pagar.

## 1. Costes

### Uso real hoy (20/12/2026)

| Medida | Valor |
|---|---|
| Usuarios registrados | 48 |
| Base de datos | 14 MB |
| Fotos guardadas | 6 (438 kB, unos 73 kB por foto) |

### Servicios, plan actual y primer límite

| Servicio | Para qué | Plan hoy | Coste hoy | Primer límite que se toca | ¿Cobra sin avisar? |
|---|---|---|---|---|---|
| Cloudflare (Workers estáticos) | Web y app web | Gratis | 0 | Ninguno práctico: los ficheros estáticos no cuentan en el límite gratuito | No: tarjeta virtual con tope y alerta de 1 $ |
| Cloudflare R2 | Fondo del mapa | Gratis | 0 | 10 millones de lecturas al mes (cientos de miles de vistas del mapa) | No |
| Cloudflare Email Routing | privacidad@yagora.app | Gratis | 0 | — | No |
| Dominio yagora.app | Marca | Pagado | 14,20 $/año | Renovar el 20/12/2027 (recordatorio puesto) | Sin renovación automática |
| Supabase | Datos, login, fotos, funciones | Free | 0 | **5 GB de tráfico de salida al mes**: unas 1.000-1.500 personas activas viendo perfiles con foto | No: en Free se corta, no se cobra |
| Resend | Correo del código | Free | 0 | **100 correos al día** (3.000 al mes) | No: se corta |
| Expo EAS | Compilar el APK | Free | 0 | 30 compilaciones al mes | No |
| Expo Push + Firebase | Avisos nativos | Aún no | 0 | Gratis sin límite práctico | No |
| MET Norway | Tiempo | Gratis | 0 | Uso razonable con User-Agent identificado | No |
| GitHub | Código y CI | Gratis | 0 | Repo público: minutos ilimitados | No |
| Google Play | Tienda Android | Aún no | 25 $ una vez | — | — |
| Apple | Tienda iOS | Aún no | 99 $/año | — | — |

**Hoy: 0 € al mes** (más el dominio, ya pagado).

### Qué se rompe primero si llega mucha gente

1. **Resend: 100 correos al día.** Cada alta y cada entrada en un móvil nuevo gasta un correo. Con un anuncio, el día 1 pasa de 100 y **la gente no puede entrar**. Arreglo: Resend Pro (20 $/mes, 50.000 correos) solo cuando haga falta, o pasarlo el día del anuncio.
2. **Supabase: 5 GB de salida al mes.** Las fotos de perfil son lo que más consume. Hacia 1.000-1.500 personas activas al mes se corta el servicio. Arreglo: Supabase Pro (25 $/mes, 250 GB) y miniaturas más pequeñas en las listas.
3. **Supabase Free no tiene copias diarias** y se pausa tras una semana sin uso. Ya era bloqueo en la revisión anterior.

### Escenarios

| Escenario | Usuarios activos al mes | Qué contratar | Coste al mes |
|---|---|---|---|
| Beta con amigos | < 300 | Nada | **0 €** |
| Lanzamiento pequeño | 300-5.000 | Supabase Pro | **~25 $** |
| Anuncio grande | 5.000-50.000 | Supabase Pro + Resend Pro | **~45 $** (más tráfico extra de Supabase a 0,09 $/GB si se pasa de 250 GB) |
| Tiendas | — | Google Play (una vez) y Apple (si se decide) | 25 $ + 99 $/año |

### Protección contra sustos

- Supabase Pro tiene el **tope de gasto activado** por defecto: si se pasa, se frena en vez de cobrar más. No hay que quitarlo.
- Cloudflare: tarjeta virtual con tope de 10 y alerta a 1 $.
- Resend y Expo en plan gratis: se cortan, no cobran.

### Bloquea el lanzamiento público

- [ ] Supabase Pro (25 $/mes): copias diarias y margen de tráfico. Decisión tuya.
- [ ] Plan para el correo del código el día del anuncio (Resend Pro o subir el límite antes).

### No bloquea

- Miniaturas de fotos más ligeras en las listas (ahorra tráfico).

## 2. Funcionamiento real

### Cómo se ha probado

- **20 recorridos automáticos** en cada PR (`e2e/`), contra un Supabase local con login por código real:
  alta, código incorrecto, sesión, nombre repetido, descubrir y conectar, bloquear, denunciar, grupos con chat, modo sin conexión, avisos, idiomas, fotos grandes y datos inválidos.
- **App publicada** (yagora.app, tamaño móvil, 20/12/2026): Hoy, Ruta con mapa, Descubre, Chats, Grupos, Guía y Perfil abren sin errores en la consola. Los enlaces a privacidad y términos van a www.yagora.app.

### Hallazgos

| Hallazgo | Gravedad | ¿Bloquea? | Arreglo |
|---|---|---|---|
| **Datos de prueba en producción**: 42 de los 48 perfiles son bots, más grupos y mensajes de prueba («miguel test», «Sevilla grupo»…) | Alta | **Sí** | Antes del anuncio: quitar los bots de Descubre en producción y borrar los grupos y mensajes de prueba (con tu visto bueno, uno a uno) |
| Descubre y Guía se ven **en blanco 1-3 s** la primera vez, mientras se descarga su código | Media | No | Mostrar un indicador de carga en vez de la pantalla vacía |
| El APK nuevo (app.yagora) **no se ha probado en un móvil real** | Media | **Sí, antes de las tiendas** | Instalarlo en tu Android y repetir: entrar con código, abrir un enlace de invitación de yagora.app |
| Avisos nativos aún no conectados (Firebase pendiente) | Media | Solo para las tiendas | Fase de Firebase |

## 3. Seguridad y accesos indebidos

### Cómo se ha revisado

- Producción (20/12/2026): las tablas de `public` tienen RLS; `anon` no tiene permisos; los buckets `fotos` y `verificaciones` son privados; las funciones `security definer` fijan `search_path` y ninguna la puede ejecutar `anon`; las funciones de moderación comprueban el rol.
- Revisión completa del repo por el revisor de seguridad: 27 migraciones, edge functions, cliente, cabeceras, enlaces profundos, CI y `npm audit`.

### Hallazgos

| # | Hallazgo | Gravedad | ¿Bloquea? | Estado |
|---|---|---|---|---|
| 1 | Borrar y recrear el perfil anulaba la suspensión de moderación y reiniciaba límites | Alta | ~~Sí~~ | **Arreglado** en PR 79 y aplicado en producción el 20/12/2026 |
| 2 | Una sola denuncia «menor» oculta a cualquiera al instante, aunque quien denuncia no la haya visto nunca | Alta | Recomendable antes de abrir | Pendiente: exigir que se hayan podido ver, antigüedad mínima y como mucho 2 al día |
| 3 | Sin captcha en el alta: cuentas falsas en masa | Media | Recomendable antes de abrir | Pendiente: Turnstile (gratis) |
| 4 | «Solo mujeres» confía en el género declarado desde el alta | Media | No | Decisión de producto: exigir perfil verificado o esperar 30 días |
| 5 | Con varias cuentas falsas se puede situar a alguien a ±1 etapa | Baja | No | Mejora con el captcha y la antigüedad mínima |
| 6 | El umbral de 3 de «peregrinos por etapa» se puede rodear con 2 cuentas propias | Baja | No | Pendiente |
| 7 | CSP con `unsafe-inline` | Baja | No | Pendiente |
| 8 | `npm audit`: 7 moderadas, ninguna alta | Baja | No | Esperar versiones nuevas de Expo y lucide |
| 9 | `avisar` decía cuántos avisos enviaba | Baja | No | **Arreglado** en PR 79 |
| 10 | Envíos push sin tiempo máximo | Baja | No | **Arreglado** en PR 79 |
| 11 | Fotos y selfies que pueden quedar huérfanos en Storage | Baja | No | Pendiente: limpieza programada |
| 12 | Borrar tus «juntos» reinicia su límite diario | Baja | No | Pendiente |
| 13 | Restos de `app.compostelamatch` y `localhost` en enlaces | Info | No | Quitar cuando no queden APK antiguos |
| 14 | Moderación podía resolver denuncias contra sí misma | Info | No | **Arreglado** en PR 79 |

### Comprobado y correcto

Nadie puede leer el email, la fecha exacta de nacimiento, las fechas de quien no es conexión, los mensajes, denuncias, selfies ni consentimientos de otros. Nadie puede hacerse moderador, verificado, premium ni bot. Chat solo entre conexiones y con límites. Edad mínima 18 aplicada en el servidor. No se puede averiguar si un email existe. Sin secretos en el repo ni en el cliente. Sesión cifrada en el móvil. Cabeceras HSTS, CSP y anti-iframe. CI con Actions fijadas, gitleaks y CodeQL.

## 4. Privacidad y legal (RGPD, LOPDGDD, LSSI y DSA)

> No es asesoramiento jurídico. Antes del anuncio público conviene que una gestoría o consultora RGPD revise los textos (suele costar 100-200 €).

| Requisito | Estado | ¿Bloquea? | Qué falta |
|---|---|---|---|
| Política de privacidad (art. 13 RGPD) | Publicada el 20/12/2026: datos, finalidades, bases legales, quién ve qué, encargados, transferencias, plazos y derechos | — | Que «Miguel R.» identifique lo bastante al responsable (decisión tuya; ver abajo) |
| Contacto para derechos | privacidad@yagora.app funciona (Email Routing → tu correo) | — | — |
| Derechos en la app | Descargar datos, rectificar, retirar consentimiento y borrar cuenta, todo desde Perfil | — | — |
| Datos especiales (creencias, art. 9) | Solo con consentimiento explícito, guardado en `consentimientos` y retirable | — | — |
| Menores | +18 con fecha de nacimiento; un posible menor denunciado se oculta al momento | — | — |
| Cookies | Solo una de seguridad (`cf_clearance`, de Cloudflare, 1 año) y almacenamiento técnico; ninguna opcional. Desde el 24/12/2026, www tiene banner Aceptar/Rechazar y apartado en Privacidad, por si se añade algo | — | Antes de añadir un servicio opcional: ver `packages/core/src/cookies.ts` |
| **Registro de actividades de tratamiento (art. 30)** | No existía | **Sí** | Obligatorio porque se tratan datos especiales. Borrador en `docs/lanzamiento/registro-tratamiento.md`; es un documento interno, no se publica |
| **Contratos de encargado (art. 28)** | Cloudflare y Resend los incluyen en sus condiciones | **Sí** | Supabase: aceptar su DPA en el panel (Organization → Legal documents). Lo haces tú |
| Evaluación de impacto (EIPD, art. 35) | No hecha | No para la beta | Recomendable antes de crecer: datos de creencias + emparejar desconocidos. Una página basta |
| Brechas de seguridad (art. 33) | Sin procedimiento escrito | No | Una página: avisar a la AEPD en 72 h si hay fuga |
| Términos de uso | Publicados: uso, moderación, encuentros, baja, ley española | — | — |
| Ley de Servicios Digitales (DSA) | Hay denuncias y moderación | No para la beta | Punto de contacto único (privacidad@ vale) y explicar a quien se oculta el motivo de la decisión |
| Textos legales en otros idiomas | Solo en español, con aviso traducido | No en España; **sí** si se anuncia fuera | Traducir privacidad y términos |
| Aviso legal LSSI (NIF, dirección) | No hace falta mientras sea gratis y sin anuncios | Solo al cobrar | Al crear la empresa o empezar a cobrar |

### Decisiones tuyas

- **Responsable «Miguel R.»**: aceptable para la beta. Para el anuncio público, la ley pide identificar al responsable; con iniciales es discutible.
- **Aceptar el DPA de Supabase** en su panel (5 minutos, gratis).

## 5. Veredicto

**Beta con amigos: sí.** **Anuncio público: todavía no.** Falta:

| Qué | Quién | Coste |
|---|---|---|
| ~~Aplicar el arreglo de seguridad (PR 79) en producción~~ (hecho) | Yo | 0 |
| Limitar la denuncia «menor» (hallazgo 2) y poner captcha (hallazgo 3) | Yo | 0 |
| Quitar bots y datos de prueba de producción | Yo, con tu visto bueno | 0 |
| Probar el APK nuevo en tu móvil | Tú | 0 |
| Supabase Pro: copias diarias | Tú | 25 $/mes |
| Aceptar el DPA de Supabase | Tú | 0 |
| Registro de tratamiento: revisar el borrador | Tú | 0 |
| Plan para el correo del código el día del anuncio | Tú decides | 0-20 $/mes |
| Responsable con nombre completo (o empresa) | Tú decides | 0 |
