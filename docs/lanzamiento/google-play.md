# Publicar Yagora en Google Play

Preparado el 25/12/2026. Decisión del propietario: **cuenta personal**, sabiendo
que Google Play enseña su nombre legal, su país y un correo. Más adelante se
puede pasar a cuenta de empresa (hace falta un número D-U-N-S y verificar la web).

Los formularios de Google cambian: antes de enviarlos hay que comparar estos
borradores con lo que pregunte Play Console ese día.

## Pasos

| # | Paso | Quién | Estado |
|---|---|---|---|
| 1 | Crear la cuenta personal, pagar 25 $ y verificar la identidad | Propietario | Pendiente |
| 2 | Páginas de borrado de cuenta y protección de menores | Claude | Hecho |
| 3 | Acceso para el revisor de Google (hoy se entra con un código por correo) | Claude + propietario | Pendiente |
| 4 | Capturas y gráfico de cabecera (1024 × 500) | Claude | Pendiente |
| 5 | Compilar la versión para la tienda (AAB, perfil `production`) | Claude, con permiso | Pendiente |
| 6 | Añadir a `assetlinks.json` la huella de la firma de Google Play y quitar de `app.json` el dominio antiguo de Vercel | Claude | Pendiente |
| 7 | Avisos en Android con Firebase | Claude + propietario | Pendiente; no impide la prueba |
| 8 | Prueba cerrada: 12 personas o más, apuntadas 14 días seguidos | Propietario | Pendiente |
| 9 | Pedir acceso a producción | Propietario | Pendiente |

La prueba abierta o la interna no cuentan para el paso 8. Mejor captar 15-20
personas con Android, por si alguna se borra.

## Ficha

- **Nombre (máx. 30):** Yagora: Camino de Santiago
- **Nombre de desarrollador:** Yagora
- **Categoría:** Social. No es una app de citas y no se declara como tal.
- **Precio:** gratis, sin anuncios ni compras.
- **Correo público:** privacidad@yagora.app
- **Web:** https://www.yagora.app

### Español

**Descripción breve (máx. 80):** Encuentra con quién hacer el Camino: gente y grupos de tu ruta y tus fechas.

**Descripción completa:**

> ¿Vas a hacer el Camino de Santiago y te gustaría caminar acompañado? Yagora te
> ayuda a encontrar personas y grupos que hacen tu misma ruta, en las mismas
> fechas y a tu ritmo.
>
> • Descubre peregrinos y grupos compatibles contigo.
> • Habla solo con quien también te haya elegido.
> • Propón quedadas y ved juntos quién se apunta.
> • Marca tu etapa y guarda tus sellos en tu credencial personal.
> • Consulta tu ruta, el mapa y la previsión del tiempo.
>
> TU PRIVACIDAD
> • Tu GPS solo se usa en el móvil: no se envía ni se guarda.
> • Nadie ve tu correo.
> • Puedes ocultarte, bloquear, denunciar y borrar tu cuenta cuando quieras.
>
> Solo para mayores de 18 años. Gratis y sin anuncios. La app está en fase de
> pruebas: tu opinión nos ayuda a mejorarla.
>
> Yagora es un proyecto independiente, sin relación con organismos oficiales del
> Camino de Santiago.

### Inglés

**Short description (max 80):** Find company for the Camino: people and groups on your route and dates.

**Full description:**

> Walking the Camino de Santiago and would like some company? Yagora helps you
> find people and groups on your route, on the same dates and at your pace.
>
> • Discover pilgrims and groups that match you.
> • Chat only with people who chose you too.
> • Suggest meetups and see who is joining.
> • Mark your stage and collect stamps in your personal credential.
> • Check your route, the map and the weather forecast.
>
> YOUR PRIVACY
> • Your GPS is only used on your phone: it is never sent or stored.
> • Nobody sees your email.
> • Hide, block, report or delete your account whenever you like.
>
> Adults only (18+). Free, with no ads. The app is in testing: your feedback helps
> us improve it.
>
> Yagora is an independent project, not affiliated with any official Camino de
> Santiago body.

## Direcciones que pide Google

| Campo | Dirección |
|---|---|
| Política de privacidad | https://www.yagora.app/privacidad |
| Borrado de cuenta | https://www.yagora.app/borrar-cuenta (inglés: `/en/borrar-cuenta`) |
| Normas contra el abuso de menores | https://www.yagora.app/en/proteccion-menores |
| Contacto de protección de menores | privacidad@yagora.app |

La política de privacidad solo está en español: conviene traducirla al menos al
inglés antes de la revisión.

## Borrador: seguridad de los datos

- ¿Recoge datos? Sí. ¿Se cifran al enviarse? Sí. ¿Se pueden borrar? Sí.
- ¿Se comparten con terceros? No. Supabase, Cloudflare y Resend son proveedores
  que tratan los datos por encargo nuestro.

| Dato | ¿Obligatorio? | Para qué |
|---|---|---|
| Correo | Sí | Gestión de la cuenta |
| Nombre de usuario e identificador | Sí | Funcionamiento de la app |
| Fecha de nacimiento, idiomas, ruta y fechas («otra información») | Sí | Funcionamiento, edad mínima |
| Creencias religiosas (solo si elige motivo espiritual y consiente) | No | Personalización |
| Fotos (perfil y selfie de verificación) | Revisar al rellenar | Funcionamiento, seguridad |
| Mensajes dentro de la app | No | Funcionamiento, seguridad |
| Opiniones enviadas desde la app | No | Mejorar la app |
| Ubicación | **No se recoge**: el GPS no sale del móvil | — |

## Borrador: contenido de la app

- **Edad:** solo mayores de 18 años. No dirigida a menores.
- **Clasificación:** hay interacción entre usuarios y mensajes; no se comparte la
  ubicación exacta.
- **Contenido de usuarios:** se puede denunciar y bloquear; lo revisa una persona.
- **Normas contra el abuso de menores:** sí, con las direcciones de arriba. Al
  marcarlo, el propietario se compromete a avisar a las autoridades si aparece un caso.
- **Anuncios:** no.

## Acceso del revisor

Google pide un acceso que funcione siempre, sin depender de un código que llega a
un buzón. Propuesta: una única cuenta de prueba con contraseña, marcada como
cuenta de prueba y oculta en Descubre. La contraseña la crea el propietario y va
solo en Supabase y en Play Console, nunca en el repositorio. Toca el inicio de
sesión, así que irá en su propio cambio con revisión del agente `seguridad`.

## Marca «Yagora»

Búsqueda orientativa en TMview el 25/12/2026. No es un informe jurídico.

- **Idénticas:** solo dos entre los 30 primeros resultados, ninguna en vigor
  (Argentina, clase 5, vencida; Portugal, clase 37, finalizada).
- **Que contienen «yagora»** (oficinas de España, UE y OMPI): tres, todas de la
  UE y registradas, y todas incluyen la clase 9 (programas y apps):

| Marca | Clases | Titular | Número |
|---|---|---|---|
| myagora | 9, 35 | Gaia Investments Private Limited | 018477279 |
| DYAGORA | 9, 10, 28 | DYAGORA | 019268818 |
| myAgora by Novaschool | 9, 38, 41, 42 | Escuela de Alto Rendimiento Novaschool, S.L. | 018475967 |

- También hay muchas marcas «Agora» registradas en el mundo.

Riesgo: sus titulares podrían oponerse, sobre todo en la clase 9. Conviene que lo
valore un agente de marcas antes de pagar tasas o imprimir en cantidad.

Fuentes: [prueba cerrada](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en),
[datos públicos](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en),
[cambiar a empresa](https://support.google.com/googleplay/android-developer/answer/16260648?hl=en),
[borrado de cuentas](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en),
[protección de menores](https://support.google.com/googleplay/android-developer/answer/14747720?hl=en).
