# Compostela Match: usabilidad, interacción entre peregrinos y mercado

> Informe de producto y UX, 30/11/2026. Se ha leído el código de `apps/mobile/src`, `packages/core/src` y `supabase/migrations` sin ejecutar la app ni entrar en la versión publicada. Los números de línea corresponden al código actual.
> Este informe **completa** `docs/propuestas/competencia-y-premortem.md` (29/11) y `docs/propuestas/mejoras-producto.md` (28/11), sin repetirlos: cita lo que sigue abierto y añade lo nuevo.
> Las fuentes web se consultaron el 30/11/2026. Lo que no se ha podido comprobar va marcado como **no verificado**.

---

## 0. Resumen

**Lo que ya está bien resuelto desde los informes anteriores:** el chat solo se abre tras una conexión mutua; hay bloqueo y denuncia en las tarjetas, en conexiones, en los mensajes y en los grupos; existe el puente con WhatsApp para grupos; hay rompehielos en el chat vacío; Descubre muestra un recuento honesto («N en tu ruta · N en tus fechas»); se pide la fecha de nacimiento y no la edad; el asistente guarda un borrador; existen el interruptor de visibilidad y el de retirar el consentimiento religioso; y Ruta solo muestra el número de peregrinos por etapa cuando hay 3 o más (k ≥ 3).

**Los 5 problemas que más frenan hoy que la gente se hable y quede:**

1. **El primer minuto no lleva a nadie.** Al terminar el alta se aterriza en *Hoy* (`app/index.tsx:36`). Fuera de las fechas del viaje, *Hoy* enseña «Prepara tu Camino», un bloque vacío de «Cerca de ti hoy» y la credencial sin sellos (`(tabs)/hoy.tsx:197-205`). No hay ninguna invitación a Descubre ni a Grupos.
2. **Los callejones sin salida en los puntos de contacto.** Las personas de «Cerca de ti hoy» no se pueden tocar y aparecen sin foto (`hoy.tsx:186-195`). El estado vacío de Descubre no ofrece grupos ni un aviso de «avísame cuando llegue alguien» (`DescubreServidor.tsx:249-273`). La solicitud de plaza en un grupo no permite escribir un mensaje y quien organiza no ve la foto de quien la pide (`GruposServidor.tsx:246-251`, `:370-390`).
3. **No se puede corregir el perfil.** Con cuenta solo se editan nombre, foto, modo, ritmo, paradas, fecha y días. La descripción, los idiomas, la ruta, la etapa de inicio, el género y el motivo no se pueden cambiar (`app/perfil.tsx:168-176`). Los idiomas son justo lo que decide si dos personas pueden hablar («Sin idioma en común», `core/comunidad.ts:72`).
4. **Los avisos están escondidos y solo funcionan en la web.** Solo se pueden activar desde Perfil → Avisos (`perfil.tsx:280`). En la app nativa el estado es siempre «no disponible» (`lib/avisos-push.ts:61`). Tampoco se ofrecen en el momento clave, al dar el primer «Caminar juntos» o al pedir plaza. Sin avisos, la conexión mutua se descubre tarde y la conversación muere.
5. **Faltan las señales de confianza que el nicho pide.** No hay verificación con selfie, ni filtro «solo mujeres» (no aparece `genero` en el filtro de `descubrir_perfiles`, `supabase/migrations/20261129270000_descubre_todas_rutas.sql:28-87`), ni insignias de antigüedad o de «Camino completado». Mientras tanto, Bloquear y Denunciar están en primer plano en cada tarjeta (`DescubreServidor.tsx:340-351`), lo que transmite sensación de peligro sin ofrecer señales positivas.

**Mercado (novedades frente al informe del 29/11):** Wise Pilgrim anuncia para 2026 «Walk With Me» (círculos privados de ubicación, con códigos de un solo uso y caducidad) y «Camino Family». Eso cubre la parte de *después de conoceros*, no la de *encontrar* gente. Han aparecido apps nuevas de guía con funciones de seguridad o con un «pase» temporal (Camino Amigo, CaminoGO), pero ninguna empareja a desconocidos por ruta y fecha. El hueco sigue abierto; el competidor real sigue siendo Facebook (grupos grandes, uno de mujeres de 50 o más con unos 85.000 miembros, según una fuente secundaria **no verificada**).

---

## 1. Estado de las recomendaciones anteriores

| Recomendación previa | Estado en el código | Comentario |
|---|---|---|
| U2: aterrizar en el valor, no en Perfil | Parcial: ahora se aterriza en *Hoy* | *Hoy* tiene valor durante el viaje, pero antes del viaje (la mayoría de los usuarios en invierno) no lleva a ningún sitio. Ver F1 |
| U3: cabecera de marca solo en Entrar y Bienvenida | **Abierta** | `components/Pantalla.tsx:13` tiene `conCabecera = true` por defecto, y la cabecera (~70 px) sale en todas las pestañas. Empuja la tarjeta de Descubre hacia abajo en un iPhone SE o mini |
| U10: fecha de nacimiento | Hecha | `bienvenida.tsx:238-249` |
| U11: foto al final | **Abierta** | La foto sigue siendo lo primero del paso 1 (`bienvenida.tsx:180-224`) |
| U13: borrador | Hecha | `useBorrador` |
| U15: texto de transparencia | **Nueva incoherencia** | Ver F4 |
| U20: editar el perfil completo | Parcial | Ver F7 |
| U22: visibilidad | Hecha | `perfil.tsx:285-292` |
| U23: retirar el consentimiento | Hecha | `perfil.tsx:305-320` |
| Premortem 4: filtro «solo mujeres» y selfie | **Abierta** | Sin rastro en el código ni en las migraciones |
| Premortem 6: puente con WhatsApp | Hecha en grupos | No existe en el chat 1 a 1, y es mejor así (ver §3) |
| Premortem 1: «te avisamos cuando haya alguien» | **Abierta** | El estado vacío de Descubre solo dice «Vuelve en unos días» |

---

## 2. Usabilidad: fricciones concretas por flujo

Gravedad: **[A]** alta, **[M]** media, **[B]** baja.

### 2.1 Alta y bienvenida

| # | Fricción | Dónde | Propuesta |
|---|---|---|---|
| F1 [A] | Tras «Empezar el Camino» se cae en *Hoy* sin un siguiente paso. Si faltan semanas para salir, todo lo social de *Hoy* está vacío por diseño | `app/index.tsx:36`; `hoy.tsx:99-108`, `:197-205` | En el primer día, una tarjeta «Tu primer paso» en *Hoy* con dos botones: «Ver quién sale en tus fechas (N)», que lleva a Descubre, y «Grupos de tu ruta». Si `recuento.coinciden` es 0, enseñar los grupos y un aviso de «avísame» (ver F10) |
| F2 [M] | El paso 1 abre con la foto obligatoria (la mayor fricción) antes de que el usuario vea ningún valor. Además, en la web de iPhone «Hacer foto» abre el selector de archivos del sistema, no la cámara directamente (**no verificado** en un dispositivo) | `bienvenida.tsx:180-224` | Pasar la foto al último paso o permitir entrar sin ella y no aparecer en Descubre hasta subirla. Sigue cumpliendo la regla de «sin cara no hay confianza» |
| F3 [M] | Hay 4 pasos y unas 17 preguntas antes de ver a nadie: madrugar, noche, sociabilidad, motivo y paradas son buenos para afinar, pero no hacen falta para empezar | `bienvenida.tsx:368-456` | Un alta mínima (foto, nombre, nacimiento, idiomas, ruta y fecha) y luego «Completa tu perfil para mejores coincidencias» con una barra de progreso en Perfil |
| F4 [M] | **Tres textos contradictorios sobre la edad.** La bienvenida dice «Los demás solo verán tu edad» (`:240`); el consentimiento dice «tramo de edad» (`:462`); Descubre dice «Si los dos elegís caminar juntos, os veréis la edad exacta» (`DescubreServidor.tsx:377`). Es un problema de confianza y de transparencia (RGPD art. 13) | Las tres líneas citadas | Un solo texto de origen en `core` («Antes de conectar ven tu tramo de edad; al conectar, tu edad»), con un test que lo compare con lo que devuelve `descubrir_perfiles` |
| F5 [B] | Instrucciones contradictorias para el nombre de usuario: en el alta, «Ej: peregrino_del_norte» con `autoCapitalize="none"`; al editar, «Puede llevar espacios y tildes. Ej: José Luis» | `bienvenida.tsx:230-232`; `EditarIdentidad.tsx:106-110` | Unificar con el criterio de la migración `nombre_con_espacios`: «Tu nombre o apodo, como quieras que te llamen en el Camino» |
| F6 [M] | Entrar: sigue sin haber cuenta atrás para reenviar el código ni aviso de mirar en Spam o Promociones. «Usar otro email o pedir otro código» junta dos acciones en un solo enlace | `entrar.tsx:63-66`, `:129-138` | Ya estaba propuesto (U6/U7). Es rápido y reduce abandonos en el paso con más pérdidas de cualquier alta por email |

### 2.2 Descubre → conexión → chat

| # | Fricción | Dónde | Propuesta |
|---|---|---|---|
| F7 [A] | No se pueden editar los idiomas, la descripción, la ruta, la etapa de inicio ni el género. Para cambiar de ruta (algo habitual mientras se planifica) solo queda borrar la cuenta | `perfil.tsx:168-176`, `:269-276` (en modo servidor no existe «Rehacer») | Pantalla «Editar perfil» que reutilice los pasos del asistente (ya están en `bienvenida.tsx`) con un botón Guardar explícito |
| F8 [M] | Bloquear y Denunciar aparecen en cada tarjeta como botones de texto a la vista: ocupan espacio, se pueden pulsar sin querer y dan sensación de peligro | `DescubreServidor.tsx:340-351` | Moverlos a un menú «⋯» arriba a la derecha de la tarjeta (como en Chats, «Más opciones», `ConexionesServidor.tsx:236-268`) |
| F9 [M] | La tarjeta prioriza el texto: foto de 72 px y descripción opcional. Una tarjeta sin descripción solo muestra etiquetas, y la decisión se vuelve arbitraria | `DescubreServidor.tsx:280-285`, `:338` | Foto más grande (al menos 120 px, o a lo ancho con el nombre encima); si no hay descripción, «Aún no se ha presentado», y animar a escribirla desde Perfil |
| F10 [A] | Estado vacío pobre: «No hay más peregrinos por ahora. Vuelve en unos días». No ofrece grupos, ni «avísame», ni ampliar la ventana de fechas, ni un enlace directo al interruptor de visibilidad que menciona | `DescubreServidor.tsx:249-273` | Tres salidas: (1) «Avísame cuando alguien salga en mis fechas» (aviso push nuevo, `tipo: "nuevo_en_fechas"`); (2) «Ver grupos de tu ruta»; (3) «Invitar a alguien», que ya existe en `InvitarAmigos.tsx` |
| F11 [M] | Solo se puede deshacer el último «Pasar» y desaparece al cambiar de pestaña. «Volver a ver a quien pasé» resetea todo sin decir cuántos son | `DescubreServidor.tsx:157-172`, `:260-273` | Aceptable para una primera versión. Basta con «Volver a ver a N peregrinos que pasaste» |
| F12 [M] | El modal de conexión lleva a un chat vacío. Los rompehielos son buenos, pero no se apoyan en el perfil del otro: ni su descripción, ni sus paradas, ni su etapa de hoy | `core/comunidad.ts:85-117` | Añadir una idea basada en las paradas en común («¿Paramos a comer en Portomarín?») y en `etapa_hoy` si existe. Coste bajo |
| F13 [M] | **Chat: rendimiento percibido.** El envío espera al servidor y luego recarga entera la conversación (`chat/[id].tsx:98-111`). El refresco se hace cada 4 s sondeando el servidor (`:31-32`, `:91`) y en grupos igual (`grupo/[id].tsx:32`, `:85`). En zonas rurales con poca cobertura eso supone retrasos visibles y gasto de batería y datos | Ficheros citados | Envío optimista (la burbuja aparece en el acto con «enviando…» y un botón de reintentar si falla) y Supabase Realtime en lugar del sondeo, o un sondeo que se espacie (4 s → 15 s → 60 s) cuando no hay actividad |
| F14 [M] | Chat: no hay cabecera con la foto ni acceso al perfil del otro, ni menú de bloquear o denunciar persona. Solo se puede denunciar con una pulsación larga sobre un mensaje, algo difícil de descubrir | `chat/[id].tsx:141-146`, `:177` | Tocar el nombre abre una ficha (foto, descripción, fechas, etapa de hoy) con «Bloquear» y «Denunciar». Ese también es el sitio natural para «Compartir mi etapa de hoy» y «Quedar en…» (§3) |
| F15 [B] | La lista de Chats no enseña el último mensaje ni la hora; con 5 conexiones o más no se sabe qué conversación sigue viva | `ConexionesServidor.tsx:193-216` | Añadir una línea con el último mensaje (o «Aún no habéis hablado: ¡saluda!») y la hora relativa |
| F16 [B] | La conversación carga los últimos 50 mensajes sin paginar, aunque la función ya acepta `p_antes_de` | `chat-remoto.ts:38`; migración `20261129140000_chat.sql:126` | `onEndReached` en la lista invertida para cargar los anteriores |

### 2.3 Grupos

| # | Fricción | Dónde | Propuesta |
|---|---|---|---|
| F17 [A] | «Pedir plaza» no permite un mensaje de presentación, y quien organiza revisa la solicitud sin la foto de quien la pide (solo nombre, tramo de edad, ritmo y descripción). Aceptar a un desconocido sin cara es justo lo que se pretende evitar | `GruposServidor.tsx:242-254`, `:370-390` | Un campo opcional «Preséntate (140 caracteres)» y la foto en la solicitud (con `fotosDe`, ya disponible) |
| F18 [M] | El formulario de grupo no tiene punto de encuentro ni etapa de inicio. Solo pide nombre, descripción, modo, ritmo, fecha y plazas | `FormGrupo.tsx:34-72` | Añadir «Empezamos en» (selector de etapa) y «Punto de encuentro» (texto libre que solo ven los miembros). Ver §3.4 |
| F19 [M] | La pestaña mezcla «Tus grupos», «Grupos con plazas en tu ruta» y «En otras rutas». Con pocos grupos en la ruta propia, los de otras rutas parecen relleno | `GruposServidor.tsx:339-356` | Ordenar por coincidencia de semanas y plegar «Otras rutas» por defecto |
| F20 [B] | «Solicitud enviada» y casi todas las confirmaciones usan `window.alert` en la web (`lib/dialogos.ts:11-13`). En el iPhone con la app instalada se ve como un aviso del sistema que bloquea la pantalla | `lib/dialogos.ts` | Un aviso breve dentro de la app (un componente) para las confirmaciones no destructivas; `confirm` solo para lo que borra |

### 2.4 Hoy y mapa

| # | Fricción | Dónde | Propuesta |
|---|---|---|---|
| F21 [A] | Las personas de «Cerca de ti hoy» no se pueden tocar y salen con una inicial aunque tengan foto | `hoy.tsx:184-196` | Tocar abre su tarjeta de Descubre (o el chat si ya sois conexión). Usar `fotosDe` |
| F22 [M] | *Hoy* llama a `cargarDescubrir` completo (hasta 50 tarjetas) solo para quedarse con 3 de `cerca_hoy` (`hoy.tsx:67-69`), además de otras 3 llamadas. Y no recarga al volver a la pestaña (usa `useEffect`, no `useFocusEffect`) | `hoy.tsx:58-76` | Una función ligera `cerca_hoy(limite 3)` en el servidor y `useFocusEffect`. Además, deslizar hacia abajo para recargar: no hay `RefreshControl` en toda la app |
| F23 [M] | El botón «Estoy en esta etapa» marca la etapa *sugerida* por el calendario (`hoy.tsx:79-81`, `:155`). Quien va un día por detrás tiene que ir a Ruta → `HoyEstoy` (selector) para corregirla. Son dos sitios distintos para la misma acción | `hoy.tsx:154-157`; `ruta.tsx:134` | En *Hoy*, «Estoy en esta etapa» y al lado «¿Otra?» con el selector de `HoyEstoy` |
| F24 [B] | La credencial pinta los sellos como círculos con un número; no se pueden tocar ni compartir | `hoy.tsx:242-268` | Tarjeta para compartir («He sellado 12 etapas del Francés») en `InvitarAmigos`: crecimiento gratis y sin datos personales |

### 2.5 Avisos

| # | Fricción | Dónde | Propuesta |
|---|---|---|---|
| F25 [A] | Solo se activan desde Perfil, al final de la pantalla | `perfil.tsx:280`; `AjustesAvisos.tsx` | Pedir permiso **en el momento**: tras el primer «Caminar juntos» («¿Te avisamos cuando te elija?»), al pedir plaza y al enviar el primer mensaje. En el iPhone sin instalar, mostrar ahí mismo los pasos de «Añadir a pantalla de inicio» (el texto ya existe en `AjustesAvisos.tsx:69-75`) |
| F26 [A] | La app nativa no tiene avisos (`avisos-push.ts:61`, «no-disponible»). Si se publica en las tiendas así, el chat no funcionará en la práctica | `lib/avisos-push.ts` | `expo-notifications` + la misma función `avisar` en el servidor, con un canal más (Expo Push) |
| F27 [M] | Faltan los avisos que crean actividad: «alguien nuevo sale en tus fechas», «hay un grupo nuevo en tu ruta» y «mañana sales: 3 peregrinos empiezan en tu etapa» | `avisos-push.ts:155-160` (solo 5 tipos) | Añadirlos con un límite (como mucho 1 al día) y su interruptor en `AjustesAvisos` |

### 2.6 Accesibilidad, iPhone y rendimiento

- **Texto pequeño:** hay 24 usos de `fontSize` de 11 a 11,5 en ayudas y avisos legales (`grep` en `src`), entre ellos el consejo de seguridad de Chats (`ConexionesServidor.tsx:272`) y la explicación del gesto de deslizar (`DescubreServidor.tsx:375`). Con un público del que algo más del 39 % tiene entre 46 y 65 años (dato del informe del 29/11), el mínimo debería ser 13 y respetar el tamaño de letra del sistema.
- **Deslizar:** existen los botones equivalentes con `accessibilityLabel` (`DescubreServidor.tsx:356-373`), bien. Falta `accessibilityActions` en la tarjeta para VoiceOver.
- **Lista invertida en la web:** `FlatList inverted` (`chat/[id].tsx:151`) tiene problemas conocidos con la rueda del ratón y el desplazamiento en algunos navegadores (**no verificado** en esta app). Conviene probarlo en Safari de iOS y en Chrome de escritorio.
- **Teclado en el iPhone (web):** `KeyboardAvoidingView` solo actúa en iOS nativo (`Pantalla.tsx:26`, `chat/[id].tsx:148`). En Safari, la barra de escribir puede quedar tapada por el teclado o «saltar». Probar con `visualViewport` o `position: sticky` (**no verificado** en un dispositivo).
- **Pantalla en blanco al arrancar:** `index.tsx:18` y `_layout.tsx:70` devuelven `null` mientras se carga (ya señalado en U4). En la web, sin pantalla de arranque nativa, se ve en blanco con una red lenta.
- **Sin conexión:** sigue abierto U1. `index.tsx:21-34` bloquea toda la app si falla la carga del perfil. En la Meseta o en O Cebreiro es lo normal.

---

## 3. Interacción entre usuarios: qué falta para que se hablen y queden

### 3.1 Embudo actual y dónde se rompe

```
Alta → (Hoy vacío) → Descubre → «Caminar juntos» → [espera sin aviso] → conexión → chat vacío → ¿WhatsApp? → ¿quedar?
         ^F1               ^F10 vacío                ^F25/F26                   ^F12          ^sin herramienta para quedar
```

La app es buena en *permitir* el contacto y en *protegerlo*, pero floja en *provocarlo* y en *cerrarlo*: no hay un motivo para volver cada día ni una forma estructurada de quedar.

### 3.2 Rompehielos y motivos para hablar

| Idea | Por qué | Esfuerzo |
|---|---|---|
| **Pregunta del día por etapa** en el chat de grupo y en *Hoy* («¿Dónde coméis hoy en Palas de Rei?») | Da tema a quien no sabe qué decir; encaja con «paradas favoritas» | S |
| **Rompehielos con el perfil del otro** (paradas, etapa de hoy, idioma en común) | Hoy solo usan fecha y modo (`comunidad.ts:85-117`) | S |
| **Reacciones rápidas** a los mensajes (👍 🙏 😂 ✅) | Bajan la barrera de responder entre idiomas distintos; un «✅» basta para confirmar una quedada | M (tabla `reacciones` con RLS) |
| **Traducción de mensajes** con un toque | El 57 % de los peregrinos es extranjero (informe del 29/11). «Sin idioma en común» es hoy una etiqueta roja que frena la conexión | M-L (coste de API, privacidad: enviar solo al pulsar) |
| **Fotos en el chat** | Habitual en cualquier mensajería, pero en un chat entre desconocidos es un riesgo (contenido sexual no pedido). Si se añade: solo tras N mensajes por ambos lados, borrosas hasta tocar, sin EXIF y denunciables | M-L |

### 3.3 Confianza, verificación y reputación

| Señal | Situación | Propuesta |
|---|---|---|
| Verificación con selfie | No existe | Fase 2. Insignia «Foto verificada». Bumble BFF exige selfie a todos sus *matches* según su ficha ([App Store](https://apps.apple.com/app/id1478573199)); GAFFL ofrece una insignia gratuita con varios pasos ([App Store](https://apps.apple.com/us/app/id1470182395)). Coste de proveedor: decisión del propietario |
| Señales positivas baratas | No existen | «En la app desde nov. 2026», «Perfil completo», «Ha caminado con 3 peregrinos», «Camino completado» (con los sellos). Se calculan en el servidor sin datos nuevos |
| Reputación entre personas | No existe | **No** poner estrellas ni reseñas a personas: es una fuente de acoso y de represalias. Mejor una confirmación privada de un toque tras quedar («¿Caminasteis juntos? Sí / No / Hubo un problema»): alimenta «Ha caminado con N» y abre la vía de denuncia en el momento justo |
| Bots de prueba | Bien etiquetados (`DescubreServidor.tsx:41-49`) | Retirarlos o esconderlos tras un interruptor antes de la beta pública: un mazo con bots resta credibilidad |

### 3.4 Quedar en un punto (la pieza que falta)

Hoy la quedada se negocia por texto libre o se va a WhatsApp. Propuesta: **«Proponer quedada»** dentro del chat 1 a 1 y del chat de grupo, con etapa, sitio (lista de lugares de la etapa que ya existe en `lugaresDeEtapa`, o texto libre), hora y botón «Voy» o «No puedo». Se muestra como una tarjeta en el chat y en *Hoy* («Mañana 7:00, iglesia de Sarria, con Ana»). Ventajas:

- Convierte la conversación en un encuentro, que es la métrica de éxito propuesta en el premortem.
- Permite la confirmación posterior de §3.3.
- Encaja con el consejo de seguridad que ya da la app («quedad en un sitio público», `chat/[id].tsx:159`): la lista de sitios puede marcar los lugares públicos.

### 3.5 Seguridad para mujeres (pendiente desde el premortem)

1. **Filtro «Mostrarme solo a mujeres / ver solo mujeres»** en los dos sentidos, aplicado en el servidor en `descubrir_perfiles` y en `descubrir_grupos` (grupos «solo mujeres»). Hoy el género se guarda (`20261128120000_perfiles.sql:41-42`) pero no se usa.
2. **Compartir mi día con alguien de confianza** fuera de la app, con un enlace revocable y precisión de etapa, nunca GPS. Es lo que hacen Camino Amigo («Family Safety Links», nivel ciudad, revocable; [App Store](https://apps.apple.com/app/id6775412892)) y Wise Pilgrim («Family at Home»). Encaja con «tu ubicación nunca sale del dispositivo» porque solo se comparte la etapa marcada.
3. **Botón de ayuda** visible en el chat y en *Hoy*: 112, AlertCops y el teléfono de la campaña oficial correspondiente. El consejo de seguridad ya existe en texto; falta la acción.
4. **Límite de mensajes sin respuesta:** el chat permite 20 por minuto y 300 al día (`20261129140000_chat.sql:110-113`), pero no limita los mensajes seguidos sin respuesta. Con 3 mensajes sin respuesta, bloquear hasta que la otra persona conteste. Es la defensa clásica contra la insistencia.

### 3.6 Eventos y albergues

- **«Esta noche en…»**: un tablón por localidad de llegada con planes abiertos (cena compartida en el albergue, misa del peregrino, una caña en la plaza), creados por usuarios, que caducan a medianoche y a los que uno se apunta. Es la mecánica de Timeleft, cenas en grupos pequeños con sitio y chat moderado ([blog de Timeleft](https://timeleft.com/blog/safety-starts-before-the-dinner/)), adaptada al Camino y sin cobrar. Pone el **grupo por delante del 1 a 1**, lo que aleja la sensación de app de citas.
- **Albergues como punto de encuentro**, no como negocio: «¿En qué albergue duermes hoy?» (opcional, solo visible para conexiones y grupos). Ojo: es un dato de ubicación precisa durante la noche. Solo con conexiones mutuas, se borra a medianoche y nunca en el mapa público.
- **Llegada a Santiago:** el Camino Society Ireland abre un espacio de acogida en la Oficina del Peregrino de abril a octubre de 2026 ([Camino Companions](https://www.caminosociety.ie/camino-companions)). Una función «Llego a Santiago el…» con un punto de encuentro allí cierra la experiencia (premortem 10) y es una alianza natural.

### 3.7 Dinámicas que pueden fallar

| Riesgo | Cómo se manifestaría en esta app | Mitigación concreta |
|---|---|---|
| **Mercado vacío** | Estado vacío de Descubre (F10) en la mayoría de sesiones fuera del Francés y de mayo a octubre | «Avísame», grupos y «Esta noche en…» como alternativas; recuento honesto ya hecho; ampliar la ventana de fechas y mostrarla («±7 días») |
| **Deslizar = ligar** | La mecánica, el modal «¡Vais a caminar juntos!» y el 1 a 1 por delante | Pestañas con *Grupos* antes que *Descubre*; tarjeta con la foto más pequeña que el texto del Camino (ya es así); filtro de género; evitar corazones (ya se evitan) |
| **Spam y ganchos comerciales** | Agencias o albergues que se cuelan como peregrinos | El límite diario de «Caminar juntos» ya existe (`20261129120000_descubrir_real.sql:303`); añadir la detección de enlaces y teléfonos en el primer mensaje, con un aviso a quien lo recibe |
| **Acoso** | Insistencia tras una conexión; mensajes sexuales | §3.5.4 y la ocultación preventiva tras 2-3 denuncias (premortem 7) |
| **Fuga a WhatsApp el primer día** | Se pide el teléfono en el primer mensaje | No es un fracaso si se ha quedado; medir los encuentros (§3.4). Pero avisar: «Compartir tu número da acceso a tu foto y tu estado de WhatsApp» |
| **Grupos fantasma** | Grupos creados y abandonados que ocupan la lista | Caducar los grupos sin actividad en 14 días y mostrar «Activo hace 2 días» |

---

## 4. Mercado: novedades frente al informe del 29/11

El informe anterior ya cubre Buen Camino, Wise Pilgrim, Camino Ninja, Gronze, las apps oficiales, Pilgrim, Simply Camino, el foro, Facebook, Tinder, Bumble BFF, Couchsurfing, Meetup, Tourlina, Fairytrail, Backpackr, Wanderlog, Komoot, Wikiloc y AllTrails. Aquí solo va lo nuevo o lo que cambia.

| App o canal | Qué hace bien | Qué le falta | Qué copiar o en qué diferenciarnos | Fuente |
|---|---|---|---|---|
| **Wise Pilgrim (2026): «Walk With Me», «Camino Family», «Family at Home»** | Ubicación en círculos privados («up to three at a time»), invitaciones con código de un solo uso, verificar a cada persona que se une, caducidad con temporizador, solo la última posición («never a trail»), cifrada en el móvil. 4,5 sobre 5 con 147 valoraciones; 4,99 $ | Solo entre gente que ya se conoce: no ayuda a encontrar compañía | **Es nuestra pieza de «después».** No competir con su mapa de amigos; sí copiar la caducidad y las invitaciones de un solo uso en la función de compartir el día (§3.5.2). Diferenciación: nosotros *presentamos* a la gente | [App Store, Wise Pilgrim Francés](https://apps.apple.com/us/app/wise-pilgrim-camino-franc%C3%A9s/id535960556) |
| **Camino Amigo** (Studio Amigo) | «Family Safety Links» a nivel ciudad, revocables; pasaporte digital con sellos, diario y certificado; 9 idiomas; pagos únicos (4,99 $ y 7,99 $) | Nada social; 3 valoraciones | El enlace de seguridad a nivel de ciudad o etapa es fácil de copiar y encaja con nuestra privacidad. Su credencial y su certificado compiten con nuestra credencial: la nuestra debe ser *social* («sellos compartidos con…») | [App Store](https://apps.apple.com/app/id6775412892) |
| **CaminoGO** (DANSHAN) | Planificador con IA (traducir menús por foto), diario privado; **pase temporal**: 7 días por 2,99 $ y 30 días por 9,99 $ | Sin funciones sociales descritas; sin valoraciones suficientes | Confirma que un **pase por viaje** se está probando en el nicho, como alternativa a la suscripción (el informe del 29/11 lo apuntaba como opción posterior). No hay datos de conversión | [App Store](https://apps.apple.com/app/id6793363980) |
| **Camino Love: St. James Way** (Jakobsweg-Zentrale GmbH) | Pese al nombre, es planificación y alojamiento, con fotos de sellos y reseñas de otros peregrinos; 3,5 sobre 5 con 6 valoraciones | No es social ni de citas | Es la misma empresa que figura como propietaria de Camino Ninja según el informe anterior. Señal de que hay un operador comercial agrupando apps del Camino (**no verificado** más allá de las fichas) | [App Store](https://apps.apple.com/app/id1594550198) |
| **CaminoMap** (caminomap.app) | Mapa donde marcar tu ubicación, ver a otros peregrinos, encontrar compañía y reencontrarte con gente | No explica la precisión de la ubicación ni si es de pago (enlaza a una política de reembolsos) | Es el competidor conceptual más cercano. Nuestra diferencia debe ser la privacidad por diseño (etapa, no punto) y la seguridad. Su nivel de uso es **no verificado** | [caminomap.app](https://caminomap.app) |
| **Camino Nomad** | Su ficha dice que ayuda a conectar con otros peregrinos, además de planificación y mapas offline (según el resumen del buscador) | No se pudo abrir la ficha (error 404) | **No verificado** | [App Store](https://apps.apple.com/bt/app/camino-nomad/id6448754719) |
| **Camino Forum (app)** | Versión móvil del foro: «started in 2004 with over 60.000 questions» | Formato foro | Canal de reputación y captación, no rival | [App Store](https://apps.apple.com/app/id6444295396) |
| **Grupos de Facebook** | Siguen siendo el sitio para publicar «salgo tal día por tal ruta», según agencias ([Santiago Ways](https://santiagoways.com/en/people-to-do-the-camino-de-santiago/)). Hay grupos segmentados (por ejemplo, uno de mujeres de 50 o más, con unos 85.000 miembros según [Follow the Camino](https://followthecamino.com/?p=208606), **no verificado**) | Sin filtro por fecha ni etapa, sin seguridad | **Segmentar como ellos**: grupos o filtros «mujeres», «más de 50», «primer Camino». Captar donde está la gente: publicar en esos grupos resultados útiles (recuentos por semana), sin spam |
| **Apps de compañeros de senderismo** (TrailMates, FriendHike, Hiking Buddies, climbUnity) | Emparejan por actividad, nivel y **ritmo** | Ninguna con valoraciones suficientes o reseñas independientes | El problema de densidad es universal en el nicho. FriendHike observa en su propio blog que quien aparece de golpe tras meses de ausencia encuentra menos compañía (promocional, **no verificado**) | [TrailMates](https://apps.apple.com/us/app/-/id6760877043), [FriendHike](https://alternativeto.net/software/friendhike/about/), [Hiking Buddies](https://apps.apple.com/us/app/hiking-buddies/id1559310375), [climbUnity](https://apps.apple.com/sk/app/climbunity/id1573491875) |
| **Travel Buddy / GAFFL** | GAFFL: verificación en varios pasos con insignia gratuita (redes, teléfono, documento según su web) | Travel Buddy: quejas de verificación por teléfono que no funciona y soporte inaccesible (agregador con muestra mínima); GAFFL: un reseñador dice que se parece a un sitio de ligues de vacaciones | **Lección:** la verificación tiene que funcionar o es peor que no tenerla; y la ambigüedad amistad/ligue llega a las reseñas | [Travel Buddy, reseñas](https://justuseapp.com/en/app/1336926442/travel-buddy-meet-book-trips/reviews), [GAFFL](https://apps.apple.com/us/app/id1470182395), [Phocuswire](https://www.phocuswire.com/Startup-Stage-Gaffl) |
| **Timeleft** | Encuentros en grupos pequeños con sitio verificado y chat moderado antes del encuentro; se ha ampliado a cafés y paseos | Quejas de cancelaciones y cobros (Trustpilot); suscripción | Copiar el **formato de grupo pequeño con hora y sitio** («Esta noche en…», §3.6). No copiar el cobro | [Timeleft, seguridad](https://timeleft.com/blog/safety-starts-before-the-dinner/), [Trustpilot](https://uk.trustpilot.com/review/timeleft.com?page=6) |
| **Bumble BFF** (actualización) | Todo gratis según su ficha; selfie verificada para todos sus *matches*; grupos | El descubrimiento de grupos se retrasó a febrero de 2026 | Refuerza dos cosas: la amistad compite gratis, y la selfie se ha vuelto la norma del sector | [App Store](https://apps.apple.com/app/id1478573199), [TechCrunch](https://techcrunch.com/2025/09/18/bumble-bffs-revamped-app-is-here-focusing-on-friend-groups-and-community-building) |

**Conclusiones de mercado:**

1. **Nadie combina el emparejamiento por ruta y fecha con seguridad.** Las apps nuevas de 2026 se centran en la guía, la IA y la seguridad familiar.
2. **La seguridad familiar (compartir con casa) se está volviendo estándar** en las guías (Wise Pilgrim, Camino Amigo). Si no la tenemos, pareceremos menos seguros que una guía.
3. **El formato de grupo pequeño con hora y sitio** (Timeleft, Bumble BFF Groups) es lo que mejor esquiva la etiqueta de «app de ligar».
4. **Modelo:** aparece el «pase por viaje» (CaminoGO) junto al pago único (Wise Pilgrim, Camino Amigo). Ninguno cobra por contactar: confirma la recomendación del 29/11.

---

## 5. Priorización: 15 mejoras por impacto y esfuerzo

Esfuerzo: **S** = menos de 1 día (rápida), **M** = 2-5 días, **L** = más de 1 semana. Impacto: A, M o B.

| # | Mejora | Impacto | Esfuerzo | ¿Rápida? | Resuelve |
|---|---|---|---|---|---|
| 1 | **Estados vacíos que llevan a algún sitio:** tarjeta «Tu primer paso» en *Hoy*, salidas en Descubre vacío (grupos, invitar) y «Cerca de ti hoy» tocable con foto | A | S | **Sí** | F1, F10 (parte), F21 |
| 2 | **Pedir los avisos en el momento** (primer «Caminar juntos», pedir plaza, primer mensaje), con los pasos del iPhone | A | S | **Sí** | F25 |
| 3 | **Unificar los textos de edad y nombre** y subir a 13 px las ayudas de seguridad y legales | M | S | **Sí** | F4, F5, §2.6 |
| 4 | **Bloquear y Denunciar a un menú «⋯»**, y quitar la cabecera de marca de las pestañas | M | S | **Sí** | F8, U3 |
| 5 | **Presentación y foto en la solicitud de plaza de un grupo** | A | S | **Sí** | F17 |
| 6 | **Rompehielos con el perfil del otro** y último mensaje en la lista de Chats | M | S | **Sí** | F12, F15 |
| 7 | **Editar perfil completo** (idiomas, descripción, ruta, etapa, género) | A | M | No | F7 |
| 8 | **Filtro «solo mujeres»** en los dos sentidos (personas y grupos) y límite de 3 mensajes sin respuesta | A | M | No | §3.5.1, §3.5.4 |
| 9 | **Chat más rápido:** envío optimista + Realtime (o sondeo que se espacia) + paginación | M-A | M | No | F13, F16 |
| 10 | **«Proponer quedada»** en chats y grupos, con tarjeta en *Hoy* y confirmación posterior | A | M | No | §3.4, §3.3 |
| 11 | **Avisos de actividad:** «alguien nuevo en tus fechas», «grupo nuevo en tu ruta» (como mucho 1 al día) | A | M | No | F10, F27, premortem 1 |
| 12 | **Alta mínima** (foto al final y preguntas de afinidad después) | M | M | No | F2, F3 |
| 13 | **Compartir mi día con casa** (enlace revocable a nivel de etapa, con caducidad) y botón de ayuda (112/AlertCops) | M-A | M | No | §3.5.2-3 |
| 14 | **«Esta noche en…»**: planes abiertos por localidad que caducan a medianoche | A | L | No | §3.6, sensación de app de citas |
| 15 | **Avisos nativos** (`expo-notifications`) antes de publicar en las tiendas; verificación con selfie en una segunda fase | A | L | No | F26, §3.3 |

**Orden sugerido:** las seis rápidas (1-6) en un solo bloque de unos 3-4 días; después 7, 8 y 10, que son las que cambian la confianza y el encuentro real; 11 y 13 antes de la beta de primavera; 14 y 15 antes del lanzamiento de mayo de 2027.

**Cómo medirlo (sin datos personales):** % de altas que llegan a Descubre en la primera sesión (1); % de conexiones con un mensaje en 24 h (2, 6, 9); % de solicitudes de grupo aceptadas (5); quedadas propuestas y confirmadas por cada 100 conexiones (10); % de mujeres activas y denuncias por cada 1.000 usuarios (8, 13).

---

## 6. Qué no se ha podido verificar

- El comportamiento real en el iPhone (cámara en la web, teclado en el chat, `FlatList` invertida en Safari): no se ha ejecutado la app ni se ha entrado en la versión publicada.
- La ficha de Camino Nomad (error 404 en dos tiendas) y el foro caminodesantiago.me (403): solo se conocen por los resúmenes del buscador.
- No se ha encontrado la comunidad «Camigas» citada en el informe del 29/11 como app o web propia; solo consta como fuente de The Guardian.
- El tamaño real de los grupos de Facebook y el uso de CaminoMap.
- Los años de las últimas actualizaciones en algunas fichas de App Store (solo muestran día y mes).
- Las afirmaciones de seguridad de GAFFL, Timeleft, Wise Pilgrim y Camino Amigo son de las propias empresas.

## 7. Fuentes (consultadas el 30/11/2026)

- Wise Pilgrim Camino Francés: https://apps.apple.com/us/app/wise-pilgrim-camino-franc%C3%A9s/id535960556
- Camino Amigo: https://apps.apple.com/app/id6775412892
- CaminoGO: https://apps.apple.com/app/id6793363980
- Camino Love: St. James Way: https://apps.apple.com/app/id1594550198
- CaminoMap: https://caminomap.app
- Camino Nomad: https://apps.apple.com/bt/app/camino-nomad/id6448754719
- Camino Forum: https://apps.apple.com/app/id6444295396
- Camino Society Ireland, Camino Companions: https://www.caminosociety.ie/camino-companions
- Santiago Ways, compañeros para el Camino: https://santiagoways.com/en/people-to-do-the-camino-de-santiago/
- Follow the Camino, comunidades: https://followthecamino.com/?p=208606
- TrailMates: https://apps.apple.com/us/app/-/id6760877043 · FriendHike: https://alternativeto.net/software/friendhike/about/ · Hiking Buddies: https://apps.apple.com/us/app/hiking-buddies/id1559310375 · climbUnity: https://apps.apple.com/sk/app/climbunity/id1573491875
- Travel Buddy (reseñas): https://justuseapp.com/en/app/1336926442/travel-buddy-meet-book-trips/reviews
- GAFFL: https://apps.apple.com/us/app/id1470182395 · https://www.phocuswire.com/Startup-Stage-Gaffl
- Timeleft: https://timeleft.com/blog/safety-starts-before-the-dinner/ · https://uk.trustpilot.com/review/timeleft.com?page=6
- Bumble BFF: https://apps.apple.com/app/id1478573199 · https://techcrunch.com/2025/09/18/bumble-bffs-revamped-app-is-here-focusing-on-friend-groups-and-community-building
