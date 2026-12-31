# Publicar Yagora en Google Play

Preparado el 25/12/2026. Decisión del propietario: **cuenta personal**, sabiendo
que Google Play enseña su nombre legal, su país y un correo. Más adelante se
puede pasar a cuenta de empresa (hace falta un número D-U-N-S y verificar la web).

Los formularios de Google cambian: antes de enviarlos hay que comparar estos
borradores con lo que pregunte Play Console ese día.

## Pasos

| # | Paso | Quién | Estado |
|---|---|---|---|
| 1 | Crear la cuenta personal, pagar 25 $ y verificar la identidad | Propietario | Hecho |
| 2 | Páginas de borrado de cuenta y protección de menores | Claude | Hecho |
| 3 | Acceso para el revisor: usuario y perfil creados, entrada probada | Claude + propietario | Hecho |
| 4 | Capturas y gráfico de cabecera (1024 × 500): carpeta `google-play/` | Claude | Hecho |
| 5 | Compilar la versión para la tienda (AAB, perfil `production`) | Claude, con permiso | Hecho (0.3.0, compilación 6, en prueba interna) |
| 6 | Añadir a `assetlinks.json` la huella de la firma de Google Play | Claude | Hecho |
| 7 | Avisos en Android con Firebase | Claude + propietario | Pendiente; no impide la prueba |
| 8 | Prueba cerrada: 12 personas o más, apuntadas 14 días seguidos | Propietario | Preparada con la 0.3.0; falta declarar el servicio en primer plano (vídeo), confirmar el estado de comerciante y enviarla |
| 9 | Pedir acceso a producción | Propietario | Pendiente |

La prueba abierta o la interna no cuentan para el paso 8. Quien está en la interna no recibe
la cerrada: primero tiene que salirse de la interna y luego apuntarse a la cerrada. Mejor captar 15-20
personas con Android, por si alguna se borra.

## Ficha

- **Nombre (máx. 30):** Yagora: Camino de Santiago
- **Nombre de desarrollador:** Yagora
- **Categoría:** Social. No es una app de citas y no se declara como tal.
- **Precio:** gratis, sin anuncios ni compras.
- **Correo público:** privacidad@yagora.app
- **Web:** https://www.yagora.app

Google Play busca en el nombre y las descripciones: por eso aparecen «peregrinos»,
«rutas», «etapas» y «planifica», en frases normales. Repetir palabras o poner listas
de búsquedas puede hacer que rechacen la ficha.

**Ojo:** el perfil de alturas, la medición de la etapa y los gastos del grupo están
desde la versión 0.3.0. No pegar estos textos hasta subir esa versión.

### Español

**Descripción breve (máx. 80):** Peregrinos, rutas y etapas: planifica tu Camino y encuentra con quién ir.

**Descripción completa:**

> ¿Vas a hacer el Camino de Santiago y te gustaría caminar acompañado? Yagora te
> ayuda a planificar tu ruta y a encontrar peregrinos y grupos que salen en tus
> mismas fechas y van a tu ritmo.
>
> PLANIFICA TU CAMINO
> • Las rutas principales, etapa a etapa: Camino Francés, Portugués, del Norte,
>   Primitivo, Inglés, Vía de la Plata y más.
> • Kilómetros, perfil de alturas, mapa y previsión del tiempo.
>
> ENCUENTRA CON QUIÉN CAMINAR
> • Descubre peregrinos y grupos de tu ruta, a pie o en bici.
> • Habla solo con quien también te haya elegido.
> • Propón quedadas y ved juntos quién se apunta.
> • Lleva las cuentas del grupo: quién ha pagado y cuánto le toca a cada uno.
>
> EN MARCHA
> • Mide tu etapa: tiempo, ritmo por kilómetro y lo que te falta.
> • Guarda tus sellos en tu credencial personal.
>
> TU PRIVACIDAD
> • Tu GPS solo se usa en el móvil: tu posición no se envía ni se guarda.
> • Nadie ve tu correo.
> • Puedes ocultarte, bloquear, denunciar y borrar tu cuenta cuando quieras.
>
> Solo para mayores de 18 años. Gratis y sin anuncios. La app está en fase de
> pruebas: tu opinión nos ayuda a mejorarla.
>
> Yagora es un proyecto independiente, sin relación con organismos oficiales del
> Camino de Santiago.

### Inglés

**Short description (max 80):** Pilgrims, routes and stages: plan your Camino and find someone to walk with.

**Full description:**

> Walking the Camino de Santiago and would like some company? Yagora helps you
> plan your route and find pilgrims and groups leaving on your dates and walking
> at your pace.
>
> PLAN YOUR CAMINO
> • The main routes, stage by stage: French Way, Portuguese Way, Northern Way,
>   Primitive Way, English Way, Vía de la Plata and more.
> • Distances, elevation profile, map and weather forecast.
>
> FIND SOMEONE TO WALK WITH
> • Discover pilgrims and groups on your route, on foot or by bike.
> • Chat only with people who chose you too.
> • Suggest meetups and see who is joining.
> • Keep the group's accounts: who paid and each person's share.
>
> ON THE WAY
> • Track your stage: time, pace per kilometre and distance to go.
> • Collect stamps in your personal credential.
>
> YOUR PRIVACY
> • Your GPS is only used on your phone: your position is never sent or stored.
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
| Política de privacidad | https://www.yagora.app/privacidad (inglés: `/en/privacidad`) |
| Borrado de cuenta | https://www.yagora.app/borrar-cuenta (inglés: `/en/borrar-cuenta`) |
| Normas contra el abuso de menores | https://www.yagora.app/en/proteccion-menores |
| Contacto de protección de menores | privacidad@yagora.app |

La política de privacidad y los términos (`/terminos`, `/en/terminos`) están en
español e inglés; en caso de duda vale el español.

## Borrador: seguridad de los datos

- ¿Recoge datos? Sí. ¿Se cifran al enviarse? Sí. ¿Se pueden borrar? Sí.
- ¿Se comparten con terceros? Solo la **ubicación aproximada**: OpenStreetMap sirve el
  fondo del mapa, no trabaja por encargo nuestro y ve la zona que se mira. Lo demás,
  no: Supabase, Cloudflare, Resend y Expo tratan los datos por encargo nuestro.

| Dato | Casilla de Google | ¿Obligatorio? | Para qué |
|---|---|---|---|
| Correo | Información personal → Correo | Sí | Gestión de la cuenta |
| Nombre de usuario | Información personal → Nombre | Sí | Funcionamiento |
| Nombre de usuario e identificador | Información personal → ID de usuario | Sí | Funcionamiento |
| Fecha de nacimiento, idiomas | Información personal → Otra información | Sí | Funcionamiento, edad mínima |
| Género y de dónde eres | Información personal → Otra información | No | Funcionamiento |
| Creencias (solo si elige motivo espiritual y consiente) | Información personal → Creencias políticas o religiosas | No | Personalización |
| Foto de perfil y selfie de verificación | Fotos y vídeos → Fotos | Sí (el selfie, no) | Funcionamiento, seguridad |
| Mensajes | Mensajes → Otros mensajes en la app | No | Funcionamiento, seguridad |
| Descripción, grupos, quedadas y opiniones | Actividad → Otro contenido generado por el usuario | Sí (la descripción) | Funcionamiento |
| Conexiones, bloqueos, sellos y día de la última visita | Actividad → Interacciones con la app | Sí | Funcionamiento, seguridad |
| Etapa marcada a mano («¿Dónde estás hoy?») y zona de la ruta calculada con el GPS («Gente cerca ahora», 6 horas) | Ubicación → **Aproximada** | No | Funcionamiento |
| Identificador aleatorio de la instalación (Expo, para las actualizaciones) | ID de dispositivo o de otro tipo | Sí | Funcionamiento, estadísticas |
| Error técnico si falla una actualización (Expo) | Información y rendimiento de la app → Registros de fallos | Sí | Estadísticas |
| Posición exacta del GPS | **No se declara**: no sale del móvil | — | — |

**La etapa como ubicación aproximada:** Google la define como la ubicación de la
persona en una zona de 3 km² o más, y no aclara si cuenta la que alguien marca a
mano. Como guardamos en qué tramo está hoy, la declaramos: es lo más prudente.
Ubicación **precisa: no**.

**Aviso de uso de la ubicación:** la app pide el permiso solo al pulsar «Dónde estoy»
en el mapa, al activar «Sellar sola al llegar» al buscar «Gente cerca ahora» o al pulsar «Empezar a caminar». No hay permiso
de ubicación en segundo plano. Al centrar el mapa en ti se descarga el fondo de esa
zona, así que el servidor del mapa ve la zona, no tu posición: queda cubierto por la
ubicación aproximada.

**Ventana flotante (desde la 0.3.0):** la app usa el permiso «Mostrar sobre otras
apps» (`SYSTEM_ALERT_WINDOW`) para enseñar la etapa en marcha y quién ha escrito.
Lo da cada persona en los Ajustes de Android y se puede quitar. Solo sale con la
etapa corriendo, no lleva publicidad y no enseña el texto de los mensajes.

**Servicio en primer plano (desde la 0.3.0):** «Empezar a caminar» usa
`FOREGROUND_SERVICE_LOCATION`. En Contenido de la app → Permisos de servicio en primer
plano hay que declararlo: tipo **Ubicación**, uso «seguimiento de una actividad que inicia
la persona» (mide distancia, tiempo y ritmo de la etapa). Google pide un vídeo corto:
abrir Hoy, pulsar «Empezar a caminar», enseñar el aviso fijo con la app en segundo plano
y pulsar «Terminar». La posición no se guarda ni sale del móvil.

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
un buzón. La dirección `revision@yagora.app` (y solo ella) entra con contraseña.

1. El propietario crea el usuario en Supabase: Authentication → Users → Add user,
   con esa dirección, una contraseña larga y única, y «Auto Confirm User».
2. Entra una vez en la app con esa cuenta y crea el perfil. El nombre y la
   descripción tienen que decir que es una cuenta de prueba de Yagora.
3. Pone la dirección y la contraseña en Play Console → Contenido de la aplicación →
   Acceso a la aplicación, con instrucciones en inglés.

Precauciones (revisión de seguridad del 25/12/2026):

- La dirección es pública: si Supabase dice que **ya existe, hay que borrar ese
  usuario y crearlo de nuevo; nunca confirmarlo**, porque puede ser de otra persona.
- Contraseña aleatoria de 24 caracteres o más. Quien la tenga puede cambiarla.
- `revision@yagora.app` solo debe llegar al buzón del propietario.
- Nunca hacerla moderadora ni marcarla como bot, y sin datos ni fotos de nadie real.
- Visible en Descubre: si está oculta, el revisor no ve a nadie.
- El revisor puede borrarla al probar esa función: comprobar que entra antes de
  cada envío y, si no existe, repetir los pasos 1 y 2.

Instrucciones para pegar en Play Console (la contraseña se escribe solo allí):

> Yagora signs people in with a one-time code sent by email. This review account uses
> a password instead, so no inbox is needed.
>
> 1. Open the app and go to the sign-in screen.
> 2. Type the email revision@yagora.app. A password field appears.
> 3. Type the password and wait for the automatic anti-bot check to finish.
> 4. Tap "Sign in" ("Entrar" in Spanish).
>
> The profile is already created. Every feature is free. People can be
> reported and blocked from Discover and from the connections list, and messages by
> long-pressing them. Account deletion is in Profile >
> "Delete my account"; please avoid deleting this account, as it is needed for future
> reviews.

La contraseña nunca va al repositorio ni a un chat. Tras cada revisión se puede
cambiar en Supabase, pero entonces también hay que cambiarla en Play Console.

## Novedades de la versión (máx. 500)

**Español:** Novedades: mide tu etapa también con la pantalla apagada (tiempo, distancia
y ritmo) y tenla a la vista en una ventana flotante. Mira quién quiere caminar contigo,
con más fotos por perfil. Filtra por quién está cerca o ya ha empezado. Los grupos
tienen fechas, filtros y cuentas compartidas. Añadimos el perfil de alturas de las
etapas, el modo oscuro y colores nuevos. ¡Cuéntanos qué falla!

**English:** What's new: track your stage even with the screen off (time, distance and
pace) and keep it in view in a floating window. See who wants to walk with you, with
more photos per profile. Filter by who is nearby or already walking. Groups now have
dates, filters and shared expenses. We also added stage elevation profiles, dark mode
and new colours. Tell us what breaks!

## Invitación a la prueba cerrada

Para enviar cuando la prueba exista. El enlace lo da Play Console, y antes hay que
añadir allí el correo de Google de cada persona. Quien recluta debe tener su permiso.

> ¡Hola! Estoy preparando Yagora, una app gratuita para encontrar con quién hacer el
> Camino de Santiago, y necesito gente con móvil Android que la pruebe antes de
> publicarla. ¿Me ayudas?
>
> 1. Dime el correo de Google que usas en el móvil (el de Google Play).
> 2. Te paso un enlace: ábrelo y pulsa para ser probador.
> 3. Instala la app desde Google Play y úsala de vez en cuando.
>
> Importante: Google pide que sigas apuntado **14 días seguidos**, así que no te
> borres antes. Es solo para mayores de 18 años. Si algo falla o no se entiende,
> cuéntamelo: eso es lo que más ayuda.

**Para quien ya está en la prueba interna** (cuando Google apruebe la cerrada):

> ¡Hola! Yagora pasa a la prueba que Google nos exige antes de publicarla, y necesito
> que te cambies. Es un minuto, con el mismo correo de Google que usas en el móvil:
>
> 1. Abre este enlace y pulsa para **dejar** el programa de prueba: [ENLACE DE LA INTERNA]
> 2. Abre este otro y pulsa para **ser probador**: [ENLACE DE LA CERRADA]
> 3. Actualiza o instala Yagora desde Google Play.
>
> Importante: no te salgas en **14 días seguidos** y úsala de vez en cuando. Si algo
> falla o no se entiende, cuéntamelo. ¡Gracias!

Al pedir el paso a producción, Google pregunta cómo fue la prueba. Conviene ir
apuntando qué dijo la gente y qué se cambió.

## Cuenta de desarrollador

Para verificar una cuenta personal hace falta un **móvil Android físico** (Android
10 o posterior, sin rootear) con la app Google Play Console, y un documento de
identidad que coincida con el perfil de pagos.

Fuentes: [prueba cerrada](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en),
[datos públicos](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en),
[cambiar a empresa](https://support.google.com/googleplay/android-developer/answer/16260648?hl=en),
[borrado de cuentas](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en),
[protección de menores](https://support.google.com/googleplay/android-developer/answer/14747720?hl=en).
