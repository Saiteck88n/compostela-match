# Compostela Match: revisión de producto y UX

Fecha: 28/11/2026. Alcance: `apps/mobile` (pantallas y componentes), `apps/web` (pestañas y Onboarding), `packages/core` (catálogos, datos, compatibilidad, validación) y `supabase/migrations/20261128120000_perfiles.sql`. La revisión se ha hecho leyendo el código, sin ejecutar la app. Los números de línea son aproximados.

---

## 1. Resumen

**Lo que funciona bien:** la base de privacidad es seria y poco habitual en una fase tan temprana. Hay RLS en todas las tablas, edad mínima 18 también en la base de datos, fotos sin EXIF, sin GPS, consentimiento expreso para el dato religioso (RGPD art. 9) y exportación y borrado de cuenta dentro de la app. El login por código es sencillo y no revela qué emails tienen cuenta. Los textos son cálidos y están escritos en el idioma del Camino ("Una caña en la plaza"). La regla de no inventar datos se aplica bien en las etapas ("en preparación").

**Los 3 problemas más graves:**
1. **El emparejamiento no tiene en cuenta las fechas ni los idiomas, y la proximidad por etapa es geográficamente falsa.** `compatPersona` y `compatGrupo` (`packages/core/src/data.ts` ~414-435) ignoran `fechaInicio` e `idiomas`. Además comparan `etapa ± 1` sobre los ids de 8 etapas no consecutivas: Burgos (4) y León (5) quedan "cerca" aunque los separan unos 180 km. La promesa central de la app ("a tu ritmo, por tu ruta y en tus fechas") no se cumple.
2. **Sin cobertura la app no sirve.** Si falla la carga del perfil, `index.tsx` (~21-34) muestra solo "Reintentar" y bloquea el acceso a todo, incluida la ruta. En el Camino real (Meseta, montaña lucense, Primitivo) la falta de cobertura es lo normal. Por otro lado, los cambios del perfil que fallan se pierden sin avisar: `perfil-store.tsx` ~148 hace `.catch(() => {})`.
3. **No hay ninguna herramienta de seguridad (bloquear, denunciar, moderar, normas) en una app que sirve para quedar con desconocidos.** Además, en Ruta se muestran negocios reales con valoraciones inventadas (`data.ts` ~280-393). Sin lo primero, Apple (1.2) y Google Play (UGC y Child Safety Standards) rechazarán la app. Lo segundo es un riesgo legal y de confianza que un aviso en cursiva no resuelve.

---

## 2. Problemas de UX por pantalla

Gravedad: **[A]** alta, **[M]** media, **[B]** baja.

### 2.1 Arranque y navegación (`app/_layout.tsx`, `app/index.tsx`, `app/(tabs)/_layout.tsx`)

| # | Problema | Dónde | Propuesta |
|---|---|---|---|
| U1 [A] | El error de carga bloquea toda la app. Sin red no puedes ni consultar tu ruta. | `index.tsx` ~21-34 | Guardar en caché en el dispositivo el último perfil del servidor (AsyncStorage, sin la foto firmada) y entrar en modo "sin conexión" con una banda visible: "Sin conexión, mostrando datos guardados". |
| U2 [M] | Tras el onboarding se aterriza en **Perfil**, que es la pestaña menos útil, y las pestañas empiezan por Perfil. El valor de la app está en Descubre. | `index.tsx` ~36; `(tabs)/_layout.tsx` ~8-13; web `page.tsx` ~21 | Orden: Descubre, Grupos, Ruta, Perfil. Aterrizar en Descubre. El primer día, mostrar una tarjeta de bienvenida que explique qué hacer. |
| U3 [M] | La cabecera de marca "EL CAMINO SE COMPARTE / Compostela Match" se repite arriba de **todas** las pantallas (~70 px). En Descubre empuja la tarjeta y los botones por debajo de la línea de pliegue en móviles pequeños. | `components/Pantalla.tsx` ~28, ~50-60 | Mostrarla solo en Entrar y Bienvenida (`conCabecera={false}` por defecto en las pestañas). |
| U4 [B] | Mientras carga se devuelve `null` (pantalla en blanco). La splash tapa casi todo, pero en web o con una red lenta se ve en blanco. | `index.tsx` ~18; `_layout.tsx` ~31 | Esqueleto o indicador con texto ("Cargando tu perfil…"). |
| U5 [M] | **Web y móvil son productos distintos.** La web sigue en fase 1: sin login, perfil en `localStorage`, sin consentimientos legales ni consentimiento sensible y sin exportar ni borrar la cuenta. La "BottomNav" está arriba. | `apps/web/src/app/page.tsx` ~49; `lib/perfil.ts` ~16; `Onboarding.tsx` ~654 | Que la web use el mismo flujo de Supabase que el móvil, o retirarla de producción hasta tenerlo (puede reutilizar `apps/mobile` con React Native Web, que ya se usa en `campo-fecha.web.tsx`). Mientras tanto, mostrar un aviso visible de "versión de prueba". |

### 2.2 Entrar (`app/entrar.tsx`)

| # | Problema | Dónde | Propuesta |
|---|---|---|---|
| U6 [M] | No hay cuenta atrás para reenviar el código, y "Usar otro email o pedir otro código" mezcla dos acciones en un enlace de 12,5 px. | ~123-132 | Dos acciones: "Reenviar código (0:45)" con temporizador y "Cambiar email". |
| U7 [M] | No se dice dónde mirar ("revisa spam / promociones") ni cuánto dura el código. Con muchos peregrinos internacionales usando Gmail, el correo suele acabar en Promociones. | ~69-73 | Texto: "Si no llega en 1 minuto, mira en Spam o Promociones. El código caduca en X minutos". |
| U8 [M] | Los errores no se anuncian al lector de pantalla. | ~136 | `accessibilityLiveRegion="polite"` (Android) y `AccessibilityInfo.announceForAccessibility` (iOS). |
| U9 [B] | No hay enlace a Términos ni Privacidad antes de crear la cuenta, y el aviso de 18+ va en 11,5 px. | ~138-140 | Enlaces visibles y texto a 13 px como mínimo. |

### 2.3 Bienvenida, el asistente en 4 pasos (`app/bienvenida.tsx`; web `Onboarding.tsx`)

| # | Problema | Dónde | Propuesta |
|---|---|---|---|
| U10 [A] | **La edad viene rellenada con 30** y se declara con un contador +/-. Se puede pulsar "Siguiente" sin mirarla. Es una barrera de edad débil y genera datos falsos. | `catalogos.ts` ~112 (`edad: 30`); `bienvenida.tsx` ~226-236 | Pedir la **fecha de nacimiento** sin valor por defecto, calcular la edad en el servidor (`check` sobre `fecha_nacimiento <= now() - 18 years`) y mostrar solo la edad. Así la edad se actualiza sola. Ver §4.1. |
| U11 [M] | El paso 1 empieza por una **foto obligatoria**, que es la mayor fricción, antes de que el usuario haya visto ningún valor. | ~166-212 | Mover la foto al final ("Último paso: tu cara") o permitir completarla después, sin aparecer en Descubre hasta tenerla. Así se mantiene la regla de confianza sin perder usuarios en el primer minuto. |
| U12 [M] | "Falta una foto y un nombre de usuario y una edad válida y al menos un idioma." Une las faltas con "y" repetido y solo aparece abajo, lejos del campo. | ~121-125 | Lista natural ("una foto, un nombre y un idioma") y marca en cada campo que falta. El botón sigue activo y, al pulsarlo, hace scroll al primer campo pendiente. |
| U13 [M] | Si la app se cierra (llamada, cambio de app para mirar el email), se pierde el borrador del asistente. | estado local ~57-66 | Guardar el borrador en AsyncStorage en cada paso, sin la foto. |
| U14 [M] | El consentimiento legal se presenta como `OpcionCard` con rol **radio** y no enlaza a los textos legales. | ~449-454; `ui.tsx` ~98 | Componente `Casilla` con `accessibilityRole="checkbox"` y enlaces a Términos y Privacidad. |
| U15 [A] | **El texto de transparencia no coincide con lo que se publica.** Dice que otros ven "nombre de usuario, edad, foto, descripción, idiomas, ruta y la semana", pero `descubrir_perfiles()` también devuelve modo, ritmo, **etapa**, paradas y busca. | `bienvenida.tsx` ~451; migración ~227-255 | Generar el texto desde una constante de `core` compartida con la migración (o con un test que lo compare) para que no se desincronicen (RGPD art. 13). |
| U16 [M] | "Dónde empiezas" ofrece solo 8 orígenes del Francés. Quien empieza en Sarria (el inicio más habitual para la Compostela) sí está, pero quien empieza en Ponferrada, O Cebreiro o Astorga no. | ~330-344; `data.ts` ~268-277 | Hasta tener todas las etapas, permitir texto libre normalizado o una lista completa de localidades. Ver §3.2. |
| U17 [B] | Se piden "Días disponibles", pero no se avisa si no alcanzan para la ruta ("Tienes 20 días y a tu ritmo necesitas 34: ¿empiezas más adelante?"). | ~314-328 | Aviso con una sugerencia de punto de inicio. |
| U18 [B] | El campo de fecha no muestra el año, y `formatFecha` devuelve "12 sept". Al planificar para el año siguiente es ambiguo. | `data.ts` ~443-452 | Añadir el año cuando no sea el año en curso. |
| U19 [B] | El "motivo" religioso pide consentimiento, pero no se dice en el momento que se puede elegir otro motivo para no darlo. | ~368-377 | Una línea: "Si prefieres no guardarlo, elige otro motivo". |

### 2.4 Perfil (`app/(tabs)/perfil.tsx`; web `PerfilTab.tsx`)

| # | Problema | Dónde | Propuesta |
|---|---|---|---|
| U20 [A] | **Con cuenta no se puede editar** foto, nombre, descripción, idiomas, fecha de salida, motivo, género, origen ni hábitos. En modo servidor no hay ni "Rehacer". Cambiar la fecha de salida, lo que más cambia antes de un Camino, es imposible. | ~78-212 | Pantalla "Editar perfil" que reutilice los pasos del asistente, con un botón Guardar explícito y validación compartida. |
| U21 [A] | El autoguardado falla sin avisar, y un cambio pendiente durante 600 ms se pierde si se cierra la app. | `perfil-store.tsx` ~137-153 | Estado "Guardando… / Guardado / No se ha guardado, reintentar" y cola de reintentos persistente (ver §3.3). |
| U22 [M] | No hay control de **visibilidad**, aunque la columna `visible` existe. Tampoco hay una opción para "pausar" ni para "ya terminé el Camino". | migración (columna `visible`); falta en la UI | Interruptor "Mostrarme en Descubre" y estados Planificando / En el Camino / Terminado. |
| U23 [M] | `retirarConsentimientoSensible` existe pero no hay ningún botón que lo use. El texto promete "puedes retirarlo cuando quieras". | `perfil-remoto.ts` ~99; `bienvenida.tsx` ~372 | Añadir "Privacidad y consentimientos" en Perfil. |
| U24 [M] | "Borrar mi cuenta" tiene el mismo estilo que "Cerrar sesión" (texto gris de 12,5 px). Además, la exportación en móvil comparte el JSON como **texto plano** vía `Share`, lo que puede dejarlo en un chat. | ~189-206, ~71 | Estilo destructivo propio (coral) y separado. Exportar a un fichero `.json` con `expo-sharing` y avisar de que contiene datos personales. |
| U25 [M] | La URL firmada de la foto caduca en 1 h. Con la app abierta (o en segundo plano) más tiempo, la foto aparece rota en Perfil. | `perfil-remoto.ts` ~23 | Renovar la URL al volver a primer plano (`AppState`) o al fallar `onError` de `Image`. Usar `expo-image` con caché. |
| U26 [B] | Se usa un icono de mapa (`MapPin`) para la **fecha** de salida. | ~99 | Icono `Calendar`, como en Grupos. |
| U27 [M] | Web: los días estimados se calculan siempre con `TOTAL_KM` (780) y el texto dice "Camino Francés" fijo, sea cual sea la ruta. "Rehacer perfil" borra sin confirmar. | web `PerfilTab.tsx` ~64, ~166, ~231 | Usar `ruta.km` y `ruta.nombre` como en el móvil, y pedir confirmación. |

### 2.5 Ruta (`app/(tabs)/ruta.tsx`; web `RutaTab.tsx`)

| # | Problema | Dónde | Propuesta |
|---|---|---|---|
| U28 [A] | **Negocios reales con precio y valoración inventados.** El propio comentario lo admite: "atribuidos a negocios reales". Un aviso de 11 px en cursiva no evita una reclamación de un hotel que aparece con 4,0 ni el daño a la confianza. Choca con la regla del proyecto "Nada de datos inventados presentados como reales". | ruta ~47-86; `data.ts` ~280-393; web `RutaTab.tsx` ~151 | **Quitar** las estrellas y los precios ya, o el bloque entero. Si se mantiene algo, que sea solo el nombre con "Lista orientativa, sin verificar". En fase 4, sustituirlo por fuentes abiertas (ver §3.2). |
| U29 [M] | Las etiquetas dicen "≈ 33 etapas", pero solo hay 8 "destacadas" no consecutivas (Pamplona→Puente la Reina va seguida de Logroño→Nájera). "León → Astorga 49 km" y "Arzúa → Santiago 39 km" no son etapas habituales. Un peregrino lo nota enseguida y deja de confiar. | ~117, ~151; `data.ts` ~268-277 | Llamar a la sección "Tramos de ejemplo" y explicarlo, o cargar las 33 etapas completas del Francés (ver §3.2). |
| U30 [M] | La etapa que "encaja con tu ritmo" se indica **solo con el color** del borde dorado, sin leyenda. Además la regla `km <= ritmo + 10` marca 33 km como apto para quien va tranquilo (16 km/día). | ~158-167 | Insignia de texto ("A tu ritmo" o "Larga para ti, divídela en…") y una regla más realista (≤ ritmo + 3 km). |
| U31 [M] | Cambiar la ruta desde aquí cambia el **perfil público y el emparejamiento** sin avisar, como si fuera un simple filtro de consulta. | ~107-111 | Separar "Explorar otra ruta" (solo vista) de "Cambiar mi ruta" (con confirmación). |
| U32 [B] | El acordeón no se puede pulsar en las tarjetas de ruta que no tienen recomendaciones, y la pestaña Dormir/Comer/Ocio usa texto de 12 px. | ~182-194, ~65-69 | Ocultar el desplegable si no hay datos y subir a 14 px. |

### 2.6 Descubre (`app/(tabs)/descubre.tsx`; web `DescubreTab.tsx`)

| # | Problema | Dónde | Propuesta |
|---|---|---|---|
| U33 [A] | El mazo **no se filtra ni se ordena** por ruta, fechas ni compatibilidad. Diego (Portugués de la Costa) y "Paso a Paso" (Primitivo) aparecen a un usuario del Francés. | ~112-113; `data.ts` ~395-408 | Filtrar en el servidor por ruta y por una ventana de fechas (±7 días a la misma altura del Camino) y ordenar por la puntuación. |
| U34 [A] | El 72 % no tiene ninguna explicación. El usuario no sabe por qué. Además la puntuación parte de un mínimo de 18-20 %, así que nadie baja de ahí. | ~96-104; `data.ts` ~414-435 | Mostrar razones ("Misma ruta · Salís la misma semana · Habláis inglés · Mismo ritmo") en lugar de, o junto a, el porcentaje. |
| U35 [A] | Corazón y "Conectar" con deslizamiento estilo Tinder transmiten una **app de citas**. Esto ahuyenta a parte del público (mujeres que caminan solas, gente mayor, peregrinos religiosos) y Apple lo revisa con la 4.3(b) (spam de apps de citas). | ~232-249 | Lenguaje de compañía: "Caminar juntos" o "Saludar" con icono de bastón o concha, y "Ahora no". Considerar una lista de tarjetas con filtros en lugar del deslizamiento. |
| U36 [M] | No se puede abrir el perfil completo, deshacer un "pasar" por error ni denunciar o bloquear desde la tarjeta. | — | Pulsar la tarjeta abre el detalle con un menú "⋯" (Denunciar, Bloquear). Botón "Deshacer" durante 5 s. |
| U37 [M] | La altura fija de 380 px corta la descripción con textos largos (240 caracteres) o con la **fuente grande** del sistema, y la tarjeta no tiene scroll. | ~178; web ~104 | Altura mínima en lugar de fija y `numberOfLines` con "Ver más". |
| U38 [M] | Las "conexiones" (contador del corazón) se pierden al cambiar de pestaña y no llevan a ningún sitio. El estado vacío ("No hay más peregrinos") no ofrece ninguna acción. | ~114, ~153-156, ~179-186 | Bandeja "Tus conexiones". El estado vacío ofrece ampliar fechas, cambiar a Grupos o activar un aviso cuando haya gente nueva. |
| U39 [M] | Descubre muestra un círculo de color con la inicial, mientras la app exige foto real. Es incoherente y con datos reales será un problema. | ~58-60 | Pintar `foto_path` con una URL firmada y un marcador de posición mientras carga. |
| U40 [M] | Web: no hay gestos, el selector de modo no indica qué opción está seleccionada (`aria-pressed`) y la puntuación no tiene etiqueta accesible. | web `DescubreTab.tsx` ~73-100, ~285-317 | `role="tablist"`/`aria-selected`, y `aria-label` en la barra. |

### 2.7 Grupos (`app/(tabs)/grupos.tsx`; web `GruposTab.tsx`)

| # | Problema | Dónde | Propuesta |
|---|---|---|---|
| U41 [A] | Los grupos se crean **solo en memoria**: se pierden al cerrar la app, y "Publicar grupo" da a entender que otros lo verán. | ~26, ~30-49 | Mientras no haya backend, cambiar el botón por "Guardar borrador (solo tú lo ves)" o desactivar la creación con "Próximamente". |
| U42 [M] | El estado vacío dice "búscalos en Descubre → Grupos", pero dar "Conectar" a un grupo en Descubre no lo añade a "Tus grupos". | ~124; descubre ~131 | Conectar con un grupo envía una solicitud que aparece aquí como "Pendiente". |
| U43 [M] | "Publicar grupo" aparece desactivado sin decir por qué. La fecha es opcional para un grupo que se define por sus fechas. Los campos no tienen etiqueta visible, solo placeholder. | ~70-116; `validacion.ts` ~536-543 | Fecha obligatoria, etiquetas visibles y mensaje de lo que falta, igual que en el asistente. |
| U44 [B] | El organizador aparece como avatar de color "A" en lugar de con su foto. | ~44 | Usar la foto del perfil. |

### 2.8 Transversal: accesibilidad, componentes y rendimiento percibido

| # | Problema | Dónde | Propuesta |
|---|---|---|---|
| U45 [M] | Los `Chip` de selección múltiple (idiomas, paradas) tienen rol `button` con `selected`. El lector de pantalla no anuncia que son casillas. | `components/ui.tsx` ~61-62 | `accessibilityRole="checkbox"` + `checked` en los de selección múltiple y `radio` en los de selección única, dentro de un `radiogroup`. |
| U46 [M] | Muchos textos están entre 11 y 12,5 px (etiquetas, ayudas, botón "texto"). Con un público que incluye muchos mayores de 50, al sol y con prisa, cuesta leerlos. | `ui.tsx` ~154, ~201; ruta ~34-41; descubre ~98-99 | Mínimo de 13 px para ayudas y 14 px para acciones, y probar con la fuente del sistema al 200 %. |
| U47 [B] | El botón "Cerrar" del modal `Selector` no tiene etiqueta que indique de qué. El `CampoNumero` agrupa la etiqueta en una `View` sin rol `adjustable`. | `ui.tsx` ~273-275; `campos.tsx` ~83-86 | `accessibilityRole="adjustable"` con `accessibilityActions` increment/decrement. |
| U48 [B] | `userInterfaceStyle: "light"` fijo. Muchos peregrinos usan el móvil de madrugada en albergues a oscuras, así que un modo oscuro molestaría menos a los demás. | `app.json` ~9 | Tema oscuro en la fase 5. |
| U49 [B] | No hay háptica al conectar o pasar, ni feedback de "guardado" en Perfil. | — | `expo-haptics` ligera y un toast "Guardado". |
| U50 [B] | Las fotos se manejan como data URL base64 en memoria (unos 60-100 KB) y se pasan por todo el estado del perfil, que en web se serializa entero en `localStorage` en cada cambio. | `foto.ts` ~64-70; web `page.tsx` ~25-27 | Guardar un `uri` de fichero o blob y subir directamente. En web, separar la foto de la clave del perfil. |

---

## 3. Mejoras de funcionalidad

Pensadas para las tres fases del peregrino: **antes** (planificar y buscar compañía), **durante** (caminar, encontrarse, avisar) y **después** (recuerdos, comunidad, volver).

### 3.1 Emparejamiento que cumpla la promesa (antes y durante)

- **F1. Compatibilidad por solapamiento espacio-temporal.** Para cada usuario, estimar su posición en el día *d* = inicio + d × km/día de su ritmo, sobre los km acumulados de la ruta. La compatibilidad principal es el número de días en que dos personas están a menos de ~10 km una de otra. Va en `packages/core` (función pura y testeable) y, en la fase 3, en una función SQL. Sustituye el `|etapa - etapa| <= 1` actual.
- **F2. Idioma común como condición necesaria** (o con mucho peso). Sin idioma común no se puede caminar charlando.
- **F3. Razones legibles en lugar del porcentaje** (U34), generadas en `core`.
- **F4. Preferencias de compañía:** rango de edad, "solo mujeres" o "solo grupos mixtos", a pie o en bici. Es una petición muy frecuente de peregrinas que caminan solas y reduce mucho los contactos no deseados. La preferencia se aplica en los dos sentidos: solo ves a quien también quiere verte.
- **F5. Estado del peregrino:** Planificando / En el Camino (etapa de hoy, actualizada a mano en 1 toque) / Terminado. Durante el Camino, la etapa de hoy sustituye a la estimación. Nunca GPS (regla del proyecto).

### 3.2 Contenido del Camino fiable

- **F6. Etapas reales y completas de todas las rutas** en `packages/core` (o una tabla `etapas`), con localidad de inicio y fin, km, desnivel y servicios básicos. Fuente con licencia abierta: OpenStreetMap (relaciones `route=hiking` del Camino, ODbL, con atribución) y las etapas oficiales del Xacobeo de la Xunta para el tramo gallego. Hay que revisar el uso y la licencia de cada fuente. Empezar por el Francés (33 etapas) y por Sarria→Santiago, que es lo más usado.
- **F7. Albergues desde una fuente con licencia** (OSM `tourism=hostel` + `pilgrim`, o acuerdos con las asociaciones de amigos del Camino), **sin valoraciones inventadas**. Mostrar plazas, si es municipal o privado y "verificado el dd/mm".
- **F8. Etapas adaptables:** "Divide esta etapa" sugiere un final intermedio según tu ritmo. Es útil para el tramo León→Astorga del ejemplo.
- **F9. Avisos de ruta curados** (cierres, desvíos, calor extremo de AEMET en la Meseta y la Vía de la Plata, nieve en O Cebreiro), con fecha y fuente.

### 3.3 Uso sin cobertura (durante)

- **F10. Modo sin conexión de verdad:** guardar en el dispositivo el perfil, la ruta, las etapas y la lista de conexiones y miembros de los grupos, junto con los últimos mensajes. Los mensajes enviados sin cobertura quedan "Pendientes" y se envían al recuperarla (cola persistente). Indicar siempre la antigüedad de los datos ("actualizado hace 3 h").
- **F11. Peso y batería:** descargar el paquete de la ruta una vez (unos cientos de KB, sin mapas raster) y que no haya trabajo en segundo plano salvo las notificaciones.
- **F12. Tarjeta de contacto sin conexión:** tras un "match", la opción de intercambiar voluntariamente un alias de WhatsApp o Telegram dentro de la app, para no depender de ella con poca cobertura. Siempre por decisión de los dos, nunca automático.

### 3.4 Comunicación y encuentro (fase 3)

- **F13. Chat 1 a 1 y de grupo** solo entre personas que se han aceptado mutuamente, con mensajes predefinidos traducibles ("¿Salimos a las 7 desde la plaza?", "Llego en 30 min").
- **F14. Traducción en línea de mensajes y descripciones** (es/en/de/it/fr/pt). Más de la mitad de los peregrinos son extranjeros: la Oficina del Peregrino publica las estadísticas de procedencia en [oficinadelperegrino.com/estadisticas](https://oficinadelperegrino.com/estadisticas/). Además, **localizar la interfaz** al inglés como mínimo (i18n con claves en `core`; hoy todos los textos están en el código).
- **F15. Propuesta de "quedada"** con punto público, hora y etapa (no domicilio ni albergue exacto), visible para las dos partes, que se puede cancelar.

### 3.5 Credencial, sellos y después del Camino

- **F16. Diario de sellos:** foto del sello del día con fecha y localidad (sin EXIF), y un recordatorio de que en los últimos 100 km (200 en bici) se necesitan dos sellos al día para la Compostela (requisito de la [Oficina del Peregrino](https://oficinadelperegrino.com/peregrinacion/la-compostela/)). Hay que dejar claro que **no sustituye a la credencial oficial en papel**.
- **F17. Contador personal** de km y etapas hechas, con la etapa de hoy marcada a mano.
- **F18. Después:** "Terminado" convierte el perfil en un recuerdo (no visible en Descubre) y permite mantener el contacto con los compañeros, valorar la experiencia de forma privada para mejorar el emparejamiento y ofrecerse como "veterano" que responde dudas.

### 3.6 Avisos

- **F19. Notificaciones útiles y con límite:** "3 peregrinos compatibles salen tu semana desde Sarria", "Tu grupo sale mañana a las 7:00", respuesta a solicitud. Configurables por tipo, sin datos personales en el texto de la notificación (se ve en la pantalla bloqueada) y con horario de silencio por defecto de 22 a 6 h (albergues).

---

## 4. Seguridad y confianza

### 4.1 Protección de menores

- **S1. Fecha de nacimiento sin valor por defecto** (U10), con cálculo y `check` en el servidor. Si alguien declara menos de 18 años, bloquear el reintento en ese dispositivo durante 24 h, para que no corrija la fecha hasta pasar el filtro.
- **S2. Señales de edad de la plataforma:** en iOS, la [Declared Age Range API](https://developer.apple.com/documentation/declaredagerange) (el usuario decide si comparte su rango de edad). Apple indica que una app 18+ puede necesitarla donde la ley exija verificar la edad ([Apple, age assurance](https://developer.apple.com/jp/support/age-assurance/)). En Google Play, la política de contenido y funciones restringidos por edad exige a las apps de citas o emparejamiento activar **Restrict Minor Access** en Play Console ([Google Play, Age-Restricted Content](https://support.google.com/googleplay/android-developer/answer/16838200)). Habrá que decidir y documentar si Compostela Match se declara "Social" o "Dating". En cualquier caso, el emparejamiento entre adultos desconocidos hace prudente aplicar el bloqueo.
- **S3. Clasificación por edad 18+** en App Store Connect (cuestionario actualizado con las categorías 4+/9+/13+/16+/18+, [Apple](https://developer.apple.com/news/?id=ks775ehf)) y en IARC/Play.
- **S4. Denuncia específica "Puede ser menor de edad"** con prioridad máxima en moderación: el perfil queda oculto de forma preventiva mientras se revisa.
- **S5. Estándares de seguridad infantil (CSAE) publicados** en una web pública, un punto de contacto designado y un procedimiento de retirada y comunicación a las autoridades. Es obligatorio en Google Play para apps sociales y de citas ([Child Safety Standards](https://support.google.com/googleplay/android-developer/answer/14747720)).

### 4.2 Acoso y contenido

- **S6. Bloquear** (inmediato, mutuo, silencioso: el bloqueado deja de ver al otro en Descubre, chat y grupos, sin notificación) y **Denunciar** (motivo, texto opcional, adjunto automático de los mensajes relevantes) desde el perfil, la tarjeta, el chat y el grupo. Tablas `bloqueos` y `denuncias` con RLS, de modo que un usuario solo ve las suyas.
- **S7. Moderación previa a publicar:** filtro de palabras e insultos multilingüe en nombre, descripción y nombre de grupo, revisión automática de la foto (desnudos, menores, foto sin cara) y revisión humana para lo dudoso. Límite de mensajes a personas que no han respondido (anti-spam): por ejemplo, un primer mensaje y esperar respuesta.
- **S8. Panel interno de moderación** con cola, tiempos de respuesta y registro de decisiones. La DSA exige un mecanismo de notificación y acción y comunicar al afectado los motivos de las restricciones ([Reglamento (UE) 2022/2065, arts. 16 y 17](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32022R2065)).
- **S9. Normas de la comunidad** que el usuario acepta antes de publicar contenido (lo exige Google Play UGC) y que se pueden consultar desde Perfil.

### 4.3 Encuentros en persona

- **S10. Consejos de seguridad en el primer chat y antes de una quedada:** quedad en sitios públicos (plaza, bar, salida de la etapa), contad a alguien con quién caminas y no compartas el albergue exacto el primer día.
- **S11. "Avisar a alguien de confianza":** compartir por enlace o SMS con un contacto externo el plan del día (etapa, compañero y hora prevista de llegada). Lo genera el propio usuario y caduca al día siguiente. Recordar el **112** y la app oficial **AlertCops** del Ministerio del Interior, que incluye avisos a las fuerzas de seguridad y una función para compartir la ubicación con contactos ([alertcops.ses.mir.es](https://alertcops.ses.mir.es/mialertcops/)).
- **S12. Verificación de perfil** con insignia: un selfie con un gesto aleatorio comparado con la foto del perfil (proveedor con tratamiento en la UE y borrado del selfie tras verificar). Opción de mostrar solo perfiles verificados. Debe ser opcional y sin documento de identidad en las primeras fases.

### 4.4 Ubicación

- **S13. Mantener "nunca GPS"** (la app ya bloquea los permisos en `app.json`). La posición pública debe ser **más gruesa** que la etapa exacta en los perfiles que no han conectado contigo: mostrar "tramo León-Astorga" o "a unos 2 días de ti", y la etapa exacta solo a las conexiones aceptadas. Hoy `descubrir_perfiles()` expone `etapa` a cualquier usuario autenticado (migración ~249-250).
- **S14. Sin fecha exacta ni etapa exacta del día en tiempo real** para quien no es conexión. Así se evita que alguien pueda esperar a una persona en un punto concreto.

### 4.5 Requisitos de las tiendas para contenido generado por usuarios

| Requisito | Apple App Store | Google Play | Estado actual |
|---|---|---|---|
| Filtrar contenido inaceptable antes de publicarse | 1.2 | UGC: moderación "robusta, efectiva y continua" | Falta |
| Denunciar contenido y usuarios dentro de la app, con respuesta a tiempo | 1.2 | UGC | Falta |
| Bloquear usuarios | 1.2 | UGC (obligatorio con mensajes 1 a 1) | Falta |
| Contacto publicado | 1.2 | Child Safety: mecanismo de feedback dentro de la app | Falta |
| Términos que definan y prohíban el contenido inaceptable, aceptados antes de publicar | (Términos) | UGC | Casilla sin enlace (U14) |
| Borrado de cuenta dentro de la app | 5.1.1(v) | Política de datos de usuario + **enlace web** para pedir el borrado sin la app, declarado en Data safety | En la app sí; falta la web |
| Estándares CSAE públicos y punto de contacto | — | Child Safety Standards (Social/Dating) | Falta |
| Bloqueo de menores | Clasificación 18+; Declared Age Range donde lo exija la ley | Restrict Minor Access (citas o emparejamiento) | Solo autodeclaración |
| No ser "una app de citas más" | 4.3(b) | — | Riesgo por el diseño de U35 |

Fuentes: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (1.2, 4.3(b), 5.1.1(v)); [Google Play, User Generated Content](https://support.google.com/googleplay/android-developer/answer/9876937); [Google Play, Child Safety Standards](https://support.google.com/googleplay/android-developer/answer/14747720); [Google Play, eliminación de cuenta](https://support.google.com/googleplay/android-developer/answer/13327111); [Google Play, contenido restringido por edad](https://support.google.com/googleplay/android-developer/answer/16838200). Consultadas el 28/11/2026. Conviene revisar el texto vigente antes de cada envío.

---

## 5. Tabla priorizada

Impacto: A alto, M medio, B bajo. Esfuerzo: S (≤ 2 días), M (≤ 2 semanas), L (> 2 semanas).

| ID | Propuesta | Impacto | Esfuerzo | Fase |
|---|---|---|---|---|
| U28 | Quitar valoraciones y precios inventados de negocios reales | A | S | 3 |
| U15 | Alinear el texto de transparencia con `descubrir_perfiles()` | A | S | 3 |
| U10 / S1 | Fecha de nacimiento sin valor por defecto + check en el servidor | A | S | 3 |
| U21 | Estado de guardado visible y reintentos (no perder cambios) | A | S | 3 |
| U41 | Grupos: no "publicar" en memoria; borrador o "Próximamente" | A | S | 3 |
| U20 | Editar perfil completo con cuenta | A | M | 3 |
| F1 / F2 | Compatibilidad por solapamiento de fechas y km + idioma común | A | M | 3 |
| U33 | Filtrar y ordenar Descubre en el servidor por ruta, fechas y puntuación | A | M | 3 |
| U34 / F3 | Razones legibles de compatibilidad | A | S | 3 |
| S6 | Bloquear y denunciar en perfil, tarjeta, chat y grupo | A | M | 3 |
| S7 / S8 | Moderación previa (texto y foto) + panel y registro (DSA) | A | L | 3 |
| S9 / U14 | Normas de la comunidad y términos con enlace, casilla accesible | A | S | 3 |
| S5 | Estándares CSAE públicos + punto de contacto | A | S | 3 |
| S2 / S3 | Restrict Minor Access, Declared Age Range y clasificación 18+ | A | S | 3 |
| — | Página web de solicitud de borrado de cuenta (Play) | A | S | 3 |
| S13 / S14 | Ubicación más gruesa para quien no es conexión | A | S | 3 |
| F13 | Chat 1 a 1 y de grupo entre conexiones mutuas | A | L | 3 |
| U35 | Lenguaje y gesto de compañía, no de citas | A | S | 3 |
| U1 / F10 | Modo sin conexión: caché local y cola de envíos | A | M | 4 |
| U5 | Web con el mismo backend y consentimientos (o retirar) | A | M | 3 |
| F6 | Etapas completas y reales (Francés primero, luego el resto) | A | L | 4 |
| F14 | Interfaz en inglés + traducción de mensajes | A | L | 4 |
| S10 / S11 | Consejos de seguridad + "avisar a alguien de confianza" + 112/AlertCops | A | S | 4 |
| F4 | Preferencias de compañía (edad, solo mujeres) en los dos sentidos | A | M | 4 |
| S12 | Verificación de perfil con selfie | M | L | 5 |
| S4 | Denuncia "posible menor" con ocultación preventiva | A | S | 3 |
| U11 | Foto al final del asistente o completable después | M | S | 3 |
| U2 | Orden de pestañas y aterrizaje en Descubre | M | S | 3 |
| U3 | Cabecera de marca solo en Entrar y Bienvenida | M | S | 3 |
| U6 / U7 / U8 | Login: reenviar con temporizador, aviso de spam, errores accesibles | M | S | 3 |
| U12 / U13 | Faltas junto al campo + borrador del asistente | M | S | 3 |
| U22 / F5 | Visibilidad y estado Planificando / En el Camino / Terminado | M | M | 4 |
| U23 | Retirar el consentimiento sensible desde Perfil | M | S | 3 |
| U24 | Borrar cuenta destacada; exportar a fichero | M | S | 3 |
| U25 | Renovar la URL firmada de la foto | M | S | 3 |
| U27 | Web: km y nombre de ruta correctos; confirmar al borrar | M | S | 3 |
| U29 / U30 | Etapas: nombrar bien los "tramos de ejemplo"; insignia de ritmo en texto | M | S | 3 |
| U31 | Separar explorar otra ruta de cambiar mi ruta | M | S | 4 |
| U36 / U38 | Detalle de perfil, deshacer, bandeja de conexiones, estado vacío con acción | M | M | 3 |
| U37 / U46 | Tarjetas flexibles y tipografía mínima de 13-14 px, fuente grande | M | S | 3 |
| U39 / U44 | Fotos reales en Descubre y Grupos | M | S | 3 |
| U42 / U43 | Solicitudes de grupo "Pendiente"; validación con mensajes | M | M | 3 |
| U45 / U47 / U40 | Roles accesibles (checkbox, radio, adjustable, tabs web) | M | S | 3 |
| F15 | Propuesta de quedada en un punto público | M | M | 4 |
| F12 | Intercambio voluntario de contacto externo | M | S | 4 |
| F19 | Notificaciones útiles con horario de silencio | M | M | 4 |
| F7 | Albergues desde una fuente con licencia, sin valoraciones | M | L | 5 |
| F8 | Dividir etapa según ritmo | M | M | 5 |
| F9 | Avisos de ruta (cierres, calor, nieve) | M | M | 5 |
| F11 | Paquete de ruta ligero sin conexión | M | M | 4 |
| U16 / U17 | Inicio en cualquier localidad; aviso de días insuficientes | M | S | 4 |
| F16 / F17 | Diario de sellos y contador personal | M | M | 5 |
| F18 | Después del Camino: recuerdo, contactos y veteranos | M | M | 6 |
| U18 / U19 / U26 | Año en fechas, texto alternativo al motivo religioso, icono de calendario | B | S | 3 |
| U4 | Indicador de carga en lugar de pantalla en blanco | B | S | 3 |
| U32 / U49 | Acordeón sin datos oculto; háptica y toast de guardado | B | S | 4 |
| U48 | Modo oscuro | B | M | 5 |
| U50 | Fotos como fichero en lugar de base64 en el estado | B | S | 4 |

**Orden recomendado para la fase 3:** primero lo que es un riesgo legal o de tienda y se resuelve en días (U28, U15, S1, S5, S2/S3, S9, borrado web, S13). Después, lo que da sentido al producto (F1-F3, U33, U20) y, en paralelo, la infraestructura de seguridad (S6-S8) antes de abrir el chat (F13). El modo sin conexión (U1/F10) debería llegar antes de la primera temporada alta (abril-mayo).
