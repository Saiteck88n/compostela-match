# Integraciones de valoraciones (Google) y alojamientos (Booking.com) para la pestaña "Ruta"

> Propuesta del agente de integraciones. Fecha de consulta de todas las fuentes: **28/11/2026**, salvo que se indique otra.
> Esto no es asesoramiento jurídico: los términos de Google, Booking.com y los demás proveedores cambian con frecuencia. Antes de lanzar, conviene que el propietario relea las condiciones vigentes enlazadas.

## 0. Resumen ejecutivo

- **Hallazgo principal (cambia el planteamiento):** si la cuenta de facturación de Google Maps Platform tiene dirección en el Espacio Económico Europeo (lo previsible si el propietario está en España), se aplican desde el 8/07/2025 las **condiciones EEA**. Con ellas, el contenido de **Places API** (valoraciones, reseñas, precio, horarios, fotos) **solo puede usarse en 9 casos de uso tasados**, y ninguno cubre "recomendar restaurantes/alojamientos de una etapa del Camino". La excepción es **Places UI Kit** (componentes visuales de Google), a la que no se aplican esas restricciones. Por tanto, la vía correcta para mostrar valoraciones reales de Google es **Places UI Kit**, no llamar a Places API y pintar nosotros el rating.
- **No se puede cachear en Supabase el rating ni las reseñas de Google** (ni en condiciones globales ni EEA). Solo se puede guardar indefinidamente el `place_id`, y lat/lng durante 30 días como máximo.
- **Booking.com:** para un proyecto pequeño y nuevo, la única vía realista es el **Programa de Afiliados a través de CJ (Commission Junction), región "Spain and Portugal"**: enlaces, deeplinks, banners y widgets, con una comisión desde el **4 % de las estancias completadas**. La **Demand API** (precios, disponibilidad, puntuaciones vía API) exige ser *Managed Affiliate Partner* con contrato y gestor de cuenta, así que **no es viable a corto plazo**.
- **Albergues de peregrinos:** muchos no están en Booking ni bien en Google. La base debe ser un **catálogo propio** construido con **OpenStreetMap (ODbL)**, **registros oficiales de turismo con licencia abierta** (Navarra, Castilla y León…) y datos aportados o verificados por el equipo y los usuarios. **No se debe hacer scraping de Gronze**: sus condiciones prohíben el uso comercial de sus contenidos.
- **Coste estimado con Places UI Kit (nivel Essentials):** entre **0 y ~50 USD/mes con ~1.000 usuarios activos** y entre **~170 y ~470 USD/mes con ~10.000** (detalle en §4.4). Booking (afiliación) y OSM no cuestan dinero.

---

## 1. Google Places API (New)

### 1.1 Datos disponibles y endpoints

Places API (New) ofrece tres endpoints relevantes:

| Endpoint | Uso en esta app |
|---|---|
| **Text Search (New)** (`places:searchText`) | "albergue en Hornillos del Camino", "restaurante en Nájera". Ideal para descubrir lugares por localidad. |
| **Nearby Search (New)** (`places:searchNearby`) | Lugares en un radio alrededor de las coordenadas del fin de etapa, filtrados por tipo (`restaurant`, `hostel`, `hotel`, `tourist_attraction`…). |
| **Place Details (New)** (`places/{place_id}`) | Ficha de un lugar concreto cuyo `place_id` ya tenemos. |

Campos que interesan y **SKU que activan** (se cobra la SKU más alta de los campos pedidos):

| Campo | Place Details | Text Search | Nearby Search |
|---|---|---|---|
| `id` | Essentials (IDs Only) | Essentials (IDs Only) | Pro |
| `displayName`, `googleMapsUri`, `primaryType` | Pro | Pro | Pro |
| `formattedAddress`, `location`, `types` | Essentials | Pro | Pro |
| `photos` (referencias) | Essentials (IDs Only) | Pro | Pro |
| `rating`, `userRatingCount`, `priceLevel`, `priceRange`, `regularOpeningHours`, `websiteUri` | **Enterprise** | **Enterprise** | **Enterprise** |
| `reviews`, `editorialSummary` | **Enterprise + Atmosphere** | **Enterprise + Atmosphere** | **Enterprise + Atmosphere** |

Fuente: https://developers.google.com/maps/documentation/places/web-service/data-fields (consultado 28/11/2026). Las SKU por API: https://developers.google.com/maps/documentation/places/web-service/usage-and-billing (consultado 28/11/2026).

Conclusión práctica: **el rating ya es Enterprise**; no hay forma barata de obtenerlo vía API.

### 1.2 Precios y uso gratuito (USD, primer tramo 0–100.000 eventos/mes)

| SKU | Gratis al mes | Precio por 1.000 |
|---|---|---|
| Text Search Essentials (IDs Only) | Ilimitado | 0 $ |
| Text Search Pro | 5.000 | 32 $ |
| Text Search Enterprise | 1.000 | 35 $ |
| Text Search Enterprise + Atmosphere | 1.000 | 40 $ |
| Nearby Search Pro / Enterprise / +Atmosphere | 5.000 / 1.000 / 1.000 | 32 $ / 35 $ / 40 $ |
| Place Details Essentials (IDs Only) | Ilimitado | 0 $ |
| Place Details Essentials / Pro | 10.000 / 5.000 | 5 $ / 17 $ |
| Place Details Enterprise / +Atmosphere | 1.000 / 1.000 | 20 $ / 25 $ |
| Place Details Photos | 1.000 | 7 $ |
| **Places UI Kit Query (Essentials)** | **10.000** | **1 $** |
| Places UI Kit – Autocomplete por sesión | 10.000 | 10 $ |
| **Places UI Kit Pro** (elementos "Advanced") | **5.000** | **5 $** |

Fuente: https://developers.google.com/maps/billing-and-pricing/pricing (consultado 28/11/2026). Todos los precios en USD; el cupo gratuito es **por SKU y por mes**, sumando todos los proyectos de la misma cuenta de facturación; hay tramos con descuento por volumen. (Una fuente secundaria daba otros precios para UI Kit Pro; se toma como válida la página oficial).

### 1.3 Field masks para minimizar coste

Places API (New) **exige** la cabecera `X-Goog-FieldMask`. Reglas para este proyecto:

- Descubrimiento (solo backend/administración): `X-Goog-FieldMask: places.id` en Text Search → SKU *IDs Only*, **gratis e ilimitado**.
- Refresco de `place_id` antiguos: Place Details con `fields=id` → *IDs Only*, gratis. Google recomienda refrescar los `place_id` de más de 12 meses (https://developers.google.com/maps/documentation/places/web-service/place-id, consultado 28/11/2026).
- **No pedir nunca** `reviews` ni `editorialSummary` salvo necesidad (Atmosphere).
- Con Places UI Kit el precio **no depende de los campos** que muestre el componente, sino de cada instanciación del componente (https://developers.google.com/maps/documentation/javascript/places-ui-kit/overview, consultado 28/11/2026).

### 1.4 Condiciones de uso (lo más importante)

#### a) Qué condiciones aplican

Google tiene **dos juegos de condiciones**: globales y **EEA**. Las EEA aplican desde el **8/07/2025** a proyectos vinculados a una cuenta de facturación con dirección en el EEE (proyectos creados después de esa fecha o modificados después). Fuente: https://developers.google.com/maps/comms/eea/places (consultado 28/11/2026). Un proyecto nuevo de un titular español caerá casi seguro en las **condiciones EEA**.

#### b) Condiciones EEA para Places API (Legacy y New)

Texto vigente de las *Google Maps Platform EEA Service Specific Terms*, sección 15 ("Última modificación: 28 de octubre de 2026"), https://cloud.google.com/terms/maps-platform/eea/maps-service-terms (consultado 28/11/2026):

- **15.1 "No Use With any Map"**: salvo lat/lng y `place_id`, el contenido de Places API no puede usarse "con ningún mapa" (en, junto a, o visualmente asociado a un mapa, ni enlazado a un mapa).
- **15.2 Permitted Use**: salvo lat/lng y `place_id`, el contenido de Places API **solo** puede usarse para los *Places API EEA Permitted Uses*.
- **15.3**: las restricciones 15.1 y 15.2 **no se aplican a Places UI Kit**.
- **15.4 Caching**: lat/lng se pueden cachear **hasta 30 días naturales consecutivos**; después hay que borrarlos.
- **Sección 3 (Google ID Caching)**: se puede cachear `place_id` de Places API.
- **16.1 (Places UI Kit)**: prohibido quitar, alterar u ocultar la atribución, enlaces a términos o avisos de Google. **16.2**: lat/lng del UI Kit, máximo 30 días.

Los **9 usos permitidos** (https://cloud.google.com/terms/maps-platform/eea-places-api-permitted-uses, "Última modificación: 4 de junio de 2025", consultado 28/11/2026), en resumen: (1) búsqueda/autocompletado de direcciones; (2) información de las tiendas u oficinas **propias** del cliente; (3) CRM de equipos comerciales; (4) asociar notas o recordatorios a lugares en apps de productividad; (5) puntos de interés cercanos a un **inmueble en venta o alquiler**; (6) lugar relacionado con una transacción financiera; (7) lugares como objetivos dentro de un **juego**; (8) etiquetar o compartir un lugar en publicaciones de una **red social**; (9) contexto de ubicación para domótica o IoT.

**Ninguno cubre un listado de recomendaciones con valoración por localidad.** El caso (8) (compartir un lugar en una publicación social) podría encajar con una función futura de "compartir dónde estoy cenando" en el chat o el match, pero no con la pestaña Ruta. **Conclusión: en la UE, mostrar en la pestaña Ruta rating, precio y horarios obtenidos vía Places API con nuestra propia UI no está permitido; con Places UI Kit sí.**

#### c) Condiciones globales (por si la facturación no fuese EEA)

De https://developers.google.com/maps/documentation/places/web-service/policies (consultado 28/11/2026):
- `place_id` se puede almacenar **indefinidamente**.
- lat/lng se pueden cachear **hasta 30 días**.
- El resto del contenido (nombre, dirección, **reseñas, rating**…) **no** se puede copiar ni almacenar salvo permiso expreso en los Service Specific Terms.
- Fuera del EEE se mantiene la restricción general de no usar contenido de Google con mapas que no sean de Google (las condiciones EEA la eliminaron, según https://developers.google.com/maps/comms/eea/places). No se ha podido leer el texto de las condiciones globales vigente porque la página se carga con JavaScript; queda **sin confirmar** el texto literal.

**En ningún caso** se puede guardar en una tabla de Supabase el rating o las reseñas de Google para servirlos después. La "caché" permitida es solo de `place_id` (y lat/lng 30 días).

#### d) ¿Hay que mostrar un mapa de Google?

- **EEA:** no; al contrario, el contenido de Places API **no puede** ir con ningún mapa. Places UI Kit sí puede usarse con cualquier mapa o sin mapa (https://developers.google.com/maps/comms/eea/places). La app actualmente **no usa mapas** (no hay `react-native-maps`, MapLibre, etc. en el repo), lo cual simplifica.
- **Global:** se puede mostrar contenido de Places sin mapa, con la atribución correspondiente; si se muestra sobre un mapa, ha de ser de Google.

#### e) Atribución obligatoria

De https://developers.google.com/maps/documentation/places/web-service/policies (consultado 28/11/2026):
- Logo de **Google Maps** siempre que se pueda (16–19 dp de alto, sin modificar); si no hay espacio, el texto "Google Maps" en Roboto 400, 12–16 sp, color blanco, #1F1F1F o #5E5E5E, sin traducir (`translate="no"`).
- **Reseñas y fotos: siempre se acredita al autor** (avatar, nombre y enlace al perfil si hay espacio).
- El usuario debe poder **ver la fuente en Google Maps** (`googleMapsUri` / `googleMapsLinks`).
- Con Places UI Kit la atribución la pinta el propio componente y **no se puede quitar ni tapar** (EEA 16.1).
- Hay que dejar claro qué contenido es de Google y cuál no cuando se mezcla con otras fuentes (sección general de las condiciones EEA).

#### f) Apps móviles

Places UI Kit existe para **Android, iOS y JavaScript** (https://developers.google.com/maps/documentation/javascript/places-ui-kit/overview). No hay SDK oficial para React Native/Expo (**no encontrado**). Opciones:
1. **Web (Next.js):** usar directamente los Web Components de UI Kit (`gmp-place-details-compact`, Place Search…).
2. **Expo:** (a) una pantalla con `react-native-webview` que cargue una página propia en el dominio de Vercel con los Web Components; o (b) un módulo nativo propio con Expo Modules que envuelva el UI Kit de Android/iOS (requiere *development build*, más trabajo). Recomiendo (a) para empezar y (b) si el rendimiento o la UX lo justifican. **Sin confirmar:** si Google pone pegas a cargar UI Kit en un WebView; conviene revisarlo con su soporte antes del lanzamiento.

El elemento Place Details (y su versión compacta) puede mostrar **rating, nivel de precio, horarios, web, teléfono, reseñas, fotos y atribución**; el compacto muestra una sola foto. La versión estándar se factura en Essentials y la "Advanced" en Pro (https://developers.google.com/maps/documentation/javascript/places-ui-kit/place-details, consultado 28/11/2026). No se ha confirmado si muestra el número de reseñas.

#### g) Protección de la API key

De https://developers.google.com/maps/api-security-best-practices (consultado 28/11/2026):
- **Una clave por app y por plataforma**, y proyectos separados para uso de cliente y de servidor.
- **Clave de servidor** (Edge Function de Supabase): restringida a **Places API (New)** únicamente. La restricción por IP no es práctica en Supabase Edge Functions (IP de salida no fija; **sin confirmar** que Supabase ofrezca IP estática en el plan del proyecto). Por eso: clave guardada como *secret* de Supabase (`supabase secrets set`), nunca en el repo ni en `EXPO_PUBLIC_*`, con restricción de API y **cuotas diarias** en Google Cloud Console.
- **Clave de cliente** (UI Kit en web/WebView): es inevitablemente pública; restringirla por **HTTP referrer** al dominio de Vercel (y `localhost` solo en la clave de desarrollo), y por API (Maps JavaScript API + Places API (New)).
- Si se usa el SDK nativo de UI Kit: claves restringidas por **package name + SHA-1** (Android) y **bundle id** (iOS).
- Google advierte de que el titular es responsable económico del abuso de claves sin restringir. Configurar **alertas de presupuesto** de Cloud Billing y **cuotas por día** en cada API (la página de seguridad no habla de presupuestos; es práctica estándar de Google Cloud).

---

## 2. Booking.com

### 2.1 Programa de Afiliados (vía CJ) – la vía viable

- Desde 2025 el alta se hace a través de redes de afiliación: la página oficial dice "Select your region and complete your registration with CJ" (https://www.booking.com/affiliate-program/v2/index.html, consultado 28/11/2026). En mayo de 2025 Booking.com dio de baja a miles de afiliados pequeños y los derivó a redes como CJ y Awin (https://skift.com/2025/05/30/why-booking-com-cut-thousands-of-affiliate-partners-and-what-comes-next/, consultado 28/11/2026). Una fuente secundaria afirma que el programa de Awin terminó el 30/06/2026 (**sin confirmar** con fuente oficial).
- Página de CJ con región **"Spain and Portugal"**: https://www.cj.com/en-gb/publisher/partners/booking.com (consultado 28/11/2026). Datos de sus FAQ:
  - **Comisión:** "starts at 4% for completed accommodation stays"; 6 % alquiler de coches, 4 % atracciones, 2 €/£ por vuelo, 4 % taxis; puede variar según rendimiento y volumen. Se cobra por **estancia completada** (no por reserva).
  - **Herramientas:** enlaces simples y avanzados, **deeplinks**, banners, **widgets/search box**.
  - **Requisitos:** web, blog o perfil social activo; **no aceptan publishers solo con redes sociales** (la web Next.js de Compostela Match cumple). Restricciones de cashback/cupones en algunos países; **no se pueden anunciar códigos de descuento de Booking**.
  - **Seguimiento:** "session based": se paga si la reserva se completa en el mismo navegador tras el clic. Booking afirma poder rastrear compras en su app móvil, pero **no está documentado públicamente cómo** funciona desde una app de terceros; hay que confirmarlo dentro de CJ.
  - Umbral de pago, condiciones de marca y política de deeplinks en apps: **solo visibles dentro de la plataforma CJ** (no confirmados).
- **Marca:** las condiciones de partner remiten a unas *Booking.com Brand Standards* que se entregan al socio; no se pueden copiar el aspecto de Booking.com ni insinuar respaldo. No se ha podido leer el texto vigente (está en el área de socios).
- **Qué se puede mostrar:** con la afiliación **no hay API de datos**: no obtenemos precios, disponibilidad ni puntuación de Booking. Lo correcto es un botón "Ver alojamientos en Booking.com" por localidad (deeplink a resultados de búsqueda de esa localidad y fechas de la etapa) y, en la web, el widget/search box oficial. **No copiar a mano** puntuaciones ni precios de Booking en nuestra base.
- **Transparencia:** indicar en la UI que es un enlace de afiliado (buena práctica y exigible por la normativa de publicidad; confirmar el texto concreto con las condiciones de CJ).

### 2.2 Demand API – no viable a corto plazo

Requisitos oficiales (https://developers.booking.com/demand/docs/getting-started/prerequisites, consultado 28/11/2026): estar registrado como **Managed Affiliate Partner**; acceso a **Partner Centre**, que da el **Account Manager** de Booking tras firmar contrato; generar allí API key y `X-Affiliate-Id`. No hay alta autoservicio ni se publican umbrales de tráfico. La versión 3.1 está en mantenimiento y la 3.2 Beta es solo para socios piloto. Con esto, un proyecto nuevo sin volumen **no tiene acceso realista**; se puede plantear cuando la afiliación por CJ genere reservas y haya un gestor de cuenta. Las reglas de visualización y caché de la Demand API **no se han podido consultar** (están tras el acceso).

---

## 3. Alternativas y complementos específicos del Camino

### 3.1 Albergues de peregrinos

Muchos albergues municipales, parroquiales y de donativo **no están en Booking** y en Google aparecen con fichas incompletas. Además, la Xunta tiene su **Red pública de albergues Xacobeo** con reservas en https://alberguesxacobeo.gal (según nota de prensa de la Xunta: https://www.xunta.gal/notas-de-prensa/-/nova/020081/ocupacion-nos-albergues-rede-publica-xacobeo-medra-3-2-supera-261-000-noites, consultado 28/11/2026; la red registró 261.073 pernoctaciones en los once primeros meses de 2025). Recomendación: **catálogo propio de albergues** en Supabase, con estas fuentes:

| Fuente | Qué aporta | Licencia / condiciones |
|---|---|---|
| **OpenStreetMap** vía Overpass (`tourism=hostel`, `tourism=hotel`, `tourism=guest_house`, `amenity=restaurant/cafe/bar`, `tourism=attraction`) | Nombre, coordenadas, a veces web/teléfono/horario | **ODbL**: atribución "© OpenStreetMap contributors" y enlace a https://www.openstreetmap.org/copyright; si se publica una base de datos derivada, va con la misma licencia (https://www.openstreetmap.org/copyright, consultado 28/11/2026). Instancia pública Overpass: **máx. 10.000 consultas/día y 1 GB/día**, recomiendan dividir entre 100 para uso habitual (https://wiki.openstreetmap.org/wiki/Overpass_API, consultado 28/11/2026). Con ~150 localidades y un refresco semanal desde un job es irrelevante. **Nunca** llamar a Overpass desde la app de cada usuario. |
| **Navarra – Registro de Turismo** | Dataset "Albergues turísticos en activo del Registro de Turismo de Navarra" (JSON/XLSX/XML…; última actualización 30/04/2025) | https://datos.gob.es/es/catalogo/a15002917-albergues-turisticos-en-activo-del-registro-de-turismo-de-navarra1 (consultado 28/11/2026). Licencia **no confirmada** en la búsqueda; revisar la ficha. |
| **Castilla y León – datos abiertos** | Registros de turismo (viviendas de uso turístico, turismo rural, etc.) en CSV, **CC BY 4.0**, actualización diaria | https://datos.gob.es/es/catalogo/a07002862-registro-de-viviendas-de-uso-turistico1 (consultado 28/11/2026). Falta confirmar si hay un dataset específico de albergues. |
| **Galicia (Xunta / Turismo de Galicia)** | Red Xacobeo y registro de empresas turísticas | **No se ha encontrado** un dataset abierto de albergues en abertos.xunta.gal. Propuesta: escribir a la S.A. de Xestión do Plan Xacobeo pidiendo listado y permiso de uso. |
| **Oficina del Peregrino (Santiago)** | Estadísticas de peregrinos | **No se ha encontrado** API pública ni datos de alojamientos reutilizables. |
| **Aportaciones propias y de usuarios** | Precio real (donativo, 10–15 €…), plazas, apertura de temporada, verificación | Contenido propio: se puede almacenar y es lo que da valor diferencial. |

**Gronze: no.** Sus condiciones dicen que los contenidos son solo para "uso personal, privado y no lucrativo" y que "Queda prohibida la utilización de los contenidos, su reproducción, comunicación y/o distribución con fines comerciales o lucrativos"; otros usos requieren consentimiento previo por escrito (https://www.gronze.com/legal/condiciones-uso y https://www.gronze.com/legal/condiciones-uso/maps, consultados 28/11/2026). No mencionan el scraping de forma expresa, pero extraer su base de datos para una app con monetización (afiliación) es un uso comercial no autorizado, y además podría vulnerar el derecho *sui generis* sobre bases de datos. **No hacer scraping de Gronze** (ni de Booking, Google, Tripadvisor o Hostelworld). Si interesa, se puede proponer a Gronze un acuerdo o enlazar a su ficha.

### 3.2 Otros proveedores

| Proveedor | Precio | Condiciones clave | Encaje |
|---|---|---|---|
| **Hostelworld** (afiliación vía Partnerize) | Gratis; CPA. Ventana de 30 días, última atribución. Porcentaje **no publicado oficialmente** (fuentes secundarias: ~18–22 % del depósito, sin confirmar) | API "case by case" previa solicitud a affiliates@hostelworld.com. https://partners.hostelworld.com/faqs y https://partners.hostelworld.com/solutions (consultados 28/11/2026) | Bueno para albergues privados del Camino. Botón "Ver en Hostelworld". |
| **Tripadvisor Content API** | 5.000 llamadas/mes gratis; tarjeta obligatoria; después pago por uso decreciente (tabla en el panel) | **Solo se puede cachear `location_id`**; el resto, ni caché, ni almacenamiento, ni indexado. Atribución obligatoria con logo y "burbujas". https://tripadvisor-content-api.readme.io/reference/faq y https://tripadvisor-content-api.readme.io/reference/caching-policy (consultados 28/11/2026) | Alternativa a Google para restaurantes y ocio: rating, hasta 5 reseñas y fotos. Las mismas limitaciones de caché, con 5.000 llamadas gratis. Requisitos de visualización: **no leídos completos**. |
| **Foursquare Places API** | Pro: 0–500 gratis, luego 15 $/1.000 (12 $ y 9 $ en tramos altos); Premium (fotos, tips y campos premium): 18,75 $/1.000. https://foursquare.com/pricing/ (consultado 28/11/2026) | No se confirmó qué campos (rating, precio) son Premium ni sus reglas de caché/atribución | Cobertura menor que Google en pueblos pequeños; útil como plan B. |
| **OpenStreetMap** | Gratis | ODbL (ver arriba). Sin valoraciones | Base del catálogo propio. |

---

## 4. Arquitectura recomendada

### 4.1 Principios

1. **Nuestro catálogo** (Supabase, UE) es la fuente principal de *qué* lugares hay en cada localidad: nombre, tipo, coordenadas, precio en €/€€/€€€ **propio**, notas para peregrinos y fuente (OSM, registro oficial, equipo).
2. **Google solo aporta la valoración en vivo**, pintada por **Places UI Kit** a partir de un `place_id` guardado. Nunca guardamos rating, reseñas ni horarios de Google.
3. **Booking/Hostelworld solo como enlaces** de afiliado (deeplinks), sin datos copiados.

### 4.2 Esquema de datos (propuesta, no implementado)

```
localidades(id, nombre, ruta_id, lat, lng)                 -- propias
lugares(id, localidad_id, nombre, categoria, tipo,
        precio_nivel smallint check (1..3),               -- € / €€ / €€€ propio
        precio_texto,                                     -- "Donativo", "12 €"
        fuente, fuente_licencia, osm_id,
        google_place_id, google_place_id_actualizado_en,  -- permitido guardar
        booking_url, hostelworld_url, verificado_en)
```

- **No** hay columnas `rating`, `num_resenas` ni `horario` procedentes de Google. Si en el futuro hay valoraciones **propias** de usuarios de la app, van en otra tabla y se etiquetan como "Valoración de peregrinos de Compostela Match", nunca mezcladas con la de Google.
- Si se guardan lat/lng obtenidas de Google, deben borrarse o sustituirse a los 30 días: mejor usar siempre las coordenadas de OSM o del registro oficial.

### 4.3 Dónde se llama a cada API

| Pieza | Dónde | Detalle |
|---|---|---|
| Descubrir `place_id` | **Supabase Edge Function** `google-place-match` (solo rol admin o cron) | Text Search con `X-Goog-FieldMask: places.id` (gratis) usando "nombre + localidad"; un humano valida la coincidencia. Clave de servidor en `supabase secrets`. |
| Refrescar `place_id` (>12 meses) | Edge Function programada (pg_cron) | Place Details `fields=id` (gratis). |
| Importar OSM | Edge Function o script programado (semanal) | Overpass por *bbox* de cada localidad; guarda `osm_id`; atribución ODbL. |
| Mostrar valoración Google | **Cliente**: web Next.js con Web Components de UI Kit; app Expo mediante WebView de una página `/embed/lugar/[placeId]` del dominio de Vercel (o módulo nativo después) | Clave de cliente restringida por referrer al dominio de Vercel. **Carga diferida:** solo se instancia cuando el usuario abre la ficha o la sección, para no pagar por scroll. |
| Booking / Hostelworld | Cliente | Deeplink construido en el servidor (Edge Function o columna) con el `aid` de CJ / ID de Partnerize; abre el navegador del sistema (`expo-web-browser` o `Linking`). |

### 4.4 Precios €/€€/€€€

- La pestaña muestra el **nivel propio** (`precio_nivel`), con criterios públicos: € = albergue público, parroquial o de donativo, o menú del peregrino ≤15 €; €€ = albergue privado u hostal, restaurante 15–30 €; €€€ = hotel o restaurante >30 €. Los umbrales los decide el propietario.
- El `priceLevel` de Google **solo** aparece dentro del componente de UI Kit, nunca copiado a nuestra tabla.
- Los precios de Booking no se muestran (no tenemos API); se muestra "Ver precios en Booking.com".

### 4.5 Atribuciones en la UI

- Bloque de Google: lo pinta el UI Kit (logo de Google Maps, autores de reseñas y fotos, enlace a Google Maps). No taparlo ni recortarlo con CSS.
- Lugares de OSM: pie "Datos de lugares © OpenStreetMap contributors (ODbL)" con enlace, en la pestaña Ruta y en "Acerca de".
- Registros oficiales CC BY: "Fuente: Gobierno de Navarra / Junta de Castilla y León" en "Acerca de / Fuentes".
- Enlaces de afiliado: etiqueta "Enlace de afiliado" junto al botón de Booking/Hostelworld.
- **Retirar el aviso actual** (datos inventados atribuidos a negocios reales, `ruta.tsx` línea ~78) **solo** cuando se hayan quitado de `packages/core/src/data.ts` todos los ratings inventados. Mientras tanto, recomiendo quitar ya los ratings inventados de negocios con nombre real.

### 4.6 Coste mensual estimado

Supuestos (explícitos y discutibles):
- Un usuario activo mensual abre de media **20 fichas de etapa al mes** (no todos están caminando a la vez).
- Cada ficha tiene 3 secciones (Alojamiento, Restaurantes, Ocio). Dos escenarios: **A** = se cargan las 3 secciones con UI Kit (3 eventos por ficha); **B** = carga diferida, de media **1 sección** abierta por ficha (1 evento).
- Camino Francés: 33 localidades; otras rutas (Portugués, Norte, Primitivo, Inglés…): ~120 más. El número de localidades **no** afecta al coste de UI Kit (se paga por visualización); solo afecta al trabajo de catálogo.
- Tramos de UI Kit Query (Essentials): 1 $ por 1.000 hasta 100.000 eventos; 0,80 $ de 100.000 a 500.000; 0,60 $ de 500.000 a 1.000.000 (precios de tramos citados por fuente secundaria a partir de la tabla oficial; **verificar** en la página de precios).

| Escenario | ~1.000 usuarios activos | ~10.000 usuarios activos |
|---|---|---|
| UI Kit Essentials, B (1 evento/ficha) | 20.000 eventos → 10.000 gratis → **~10 $/mes** | 200.000 → 90 $ + 80 $ = **~170 $/mes** |
| UI Kit Essentials, A (3 eventos/ficha) | 60.000 → **~50 $/mes** | 600.000 → 90 $ + 320 $ + 60 $ = **~470 $/mes** |
| UI Kit Pro (Advanced), A | 60.000 − 5.000 gratis → **~275 $/mes** | 600.000 → **~2.400 $/mes** (tramos de 5/4/3 $ por 1.000, sin verificar) |
| *Referencia: Places API Text Search Enterprise, A (no permitido en EEA para este uso)* | 59.000 × 35 $/1.000 = **~2.065 $/mes** | hasta **~21.000 $/mes** (cota superior con precio del primer tramo) |
| Edge Functions de descubrimiento y refresco de `place_id` | 0 $ (SKU IDs Only) | 0 $ |
| Overpass / OSM, afiliación Booking/Hostelworld | 0 $ | 0 $ |
| Supabase Edge Functions | Dentro del plan actual (no estimado aquí) | Ídem |

Recomendación de coste: **Essentials + carga diferida**, con alertas de presupuesto a 25 $ y 200 $ y cuota diaria máxima en la API. Con ~1.000 usuarios activos puede salir **gratis o casi**.

---

## 5. Qué hace cada parte

### 5.1 El propietario (no puede hacerlo el equipo)

1. **Google Cloud:** crear (o usar) la cuenta de Google Cloud, crear el proyecto, **dar de alta la facturación con tarjeta** y aceptar los Términos de Google Maps Platform (EEA si la dirección de facturación está en España). Configurar **alertas de presupuesto**. Decidir si se acepta el modelo "UI Kit" (valoraciones en vivo, no almacenadas).
2. **Booking.com:** registrarse como *publisher* en **CJ**, programa Booking.com **Spain and Portugal**, con la web de Compostela Match como fuente de tráfico; aceptar las condiciones de CJ y del programa; dar los datos fiscales y bancarios para cobrar (lo hace él en CJ). Pedir a CJ por escrito si está permitido el uso de deeplinks desde una **app móvil** y cómo se rastrea.
3. **Hostelworld (opcional):** alta en Partnerize y, si interesa, pedir acceso a API a affiliates@hostelworld.com.
4. **Tripadvisor (opcional, plan B):** solo si se decide usarlo; requiere tarjeta.
5. **Contactos institucionales (opcional, alto valor):** escribir a la S.A. de Xestión do Plan Xacobeo (Xunta) y a otras administraciones pidiendo el listado de albergues públicos y permiso de reutilización; valorar un acuerdo con Gronze si se quiere su información.
6. **Decisiones de producto:** umbrales de €/€€/€€€; texto legal de afiliación; política de valoraciones propias de usuarios.
7. **Revisión legal** de privacidad y cookies: UI Kit en la web o el WebView carga recursos de Google (cookies y terceros) y hay que reflejarlo en la política de privacidad y el banner de consentimiento de la web.

### 5.2 El equipo de desarrollo (sin cuentas de pago)

- Esquema `localidades` y `lugares` en Supabase, migraciones y RLS.
- Importador OSM (Overpass) y de datasets abiertos (Navarra, Castilla y León) con licencia y fuente por registro.
- Edge Functions `google-place-match` (IDs Only) y `google-place-refresh`, con la clave como *secret* (la clave la crea el propietario o se la delega al equipo como miembro del proyecto de Google Cloud).
- Página `/embed/lugar/[placeId]` en Next.js con UI Kit, y su WebView en Expo; carga diferida.
- Generador de deeplinks de Booking/Hostelworld (parametrizable con el ID de afiliado).
- Actualizar la UI de la pestaña Ruta: precio propio, bloque de Google, atribuciones y etiqueta de afiliado; quitar los ratings inventados de `data.ts`.

---

## 6. Recomendación final: plan por fases

**Fase 0 – Higiene (ya, 0 €).** Quitar de `RECOMENDACIONES` los ratings inventados atribuidos a negocios reales (o sustituir los nombres por genéricos) y mantener el aviso. Diseñar el esquema `lugares`.

**Fase 1 – Catálogo propio + Booking por afiliación (2–3 semanas, 0 €).** Importar OSM y los registros abiertos para las 33 localidades del Francés; revisión manual; €/€€/€€€ propios. El propietario se da de alta en CJ y se añade el botón "Ver alojamientos en Booking.com" por localidad (y Hostelworld si se aprueba). Atribuciones OSM.

**Fase 2 – Valoraciones de Google con Places UI Kit (1–2 semanas, ~0–50 $/mes con 1.000 usuarios activos).** El propietario activa la facturación. El equipo empareja `place_id` (gratis), crea el embed de UI Kit con carga diferida, configura las claves restringidas y las alertas. Prueba piloto en la web primero y luego en Expo mediante WebView. Validar con Google (soporte o gestor) que el uso en WebView es aceptable.

**Fase 3 – Escalado (cuando haya tracción).** Extender el catálogo a otras rutas (~120 localidades). Valoraciones propias de peregrinos (contenido nuestro, almacenable). Si la afiliación genera volumen, solicitar a Booking el paso a Managed Affiliate Partner para la **Demand API**. Valorar el módulo nativo de UI Kit si el WebView se queda corto.

**Lo que NO hay que hacer:** llamar a Places API desde la app con la clave dentro del bundle; guardar rating o reseñas de Google en Supabase; pintar el rating de Places API con UI propia mientras se facture en el EEE; hacer scraping de Gronze, Booking, Google o Tripadvisor; copiar a mano puntuaciones de Booking.

---

### Fuentes (todas consultadas el 28/11/2026)

- Google – Campos y SKU: https://developers.google.com/maps/documentation/places/web-service/data-fields
- Google – SKU de Places API (New): https://developers.google.com/maps/documentation/places/web-service/usage-and-billing
- Google – Lista de precios: https://developers.google.com/maps/billing-and-pricing/pricing
- Google – Políticas de Places (caché, atribución): https://developers.google.com/maps/documentation/places/web-service/policies
- Google – Place IDs: https://developers.google.com/maps/documentation/places/web-service/place-id
- Google – Ajustes EEA de Places: https://developers.google.com/maps/comms/eea/places
- Google – EEA Service Specific Terms (últ. mod. 28/10/2026): https://cloud.google.com/terms/maps-platform/eea/maps-service-terms
- Google – EEA Places API Permitted Uses (últ. mod. 4/06/2025): https://cloud.google.com/terms/maps-platform/eea-places-api-permitted-uses
- Google – Places UI Kit (JS): https://developers.google.com/maps/documentation/javascript/places-ui-kit/overview y https://developers.google.com/maps/documentation/javascript/places-ui-kit/place-details
- Google – Seguridad de API keys: https://developers.google.com/maps/api-security-best-practices
- Booking.com – Programa de afiliados: https://www.booking.com/affiliate-program/v2/index.html
- CJ – Booking.com para publishers: https://www.cj.com/en-gb/publisher/partners/booking.com
- Booking.com – Demand API, requisitos: https://developers.booking.com/demand/docs/getting-started/prerequisites
- Skift – Recorte de afiliados (30/05/2025): https://skift.com/2025/05/30/why-booking-com-cut-thousands-of-affiliate-partners-and-what-comes-next/
- Hostelworld Partners: https://partners.hostelworld.com/faqs y https://partners.hostelworld.com/solutions
- Tripadvisor Content API: https://tripadvisor-content-api.readme.io/reference/faq y https://tripadvisor-content-api.readme.io/reference/caching-policy
- Foursquare – Precios: https://foursquare.com/pricing/
- OpenStreetMap – Copyright/ODbL: https://www.openstreetmap.org/copyright
- Overpass API – Límites: https://wiki.openstreetmap.org/wiki/Overpass_API
- Navarra – Albergues del Registro de Turismo: https://datos.gob.es/es/catalogo/a15002917-albergues-turisticos-en-activo-del-registro-de-turismo-de-navarra1
- Castilla y León – Registro de turismo (CC BY 4.0): https://datos.gob.es/es/catalogo/a07002862-registro-de-viviendas-de-uso-turistico1
- Xunta – Red pública de albergues (nota de prensa): https://www.xunta.gal/notas-de-prensa/-/nova/020081/ocupacion-nos-albergues-rede-publica-xacobeo-medra-3-2-supera-261-000-noites
- Gronze – Condiciones de uso: https://www.gronze.com/legal/condiciones-uso y https://www.gronze.com/legal/condiciones-uso/maps

**No confirmado en esta investigación:** texto literal vigente de las condiciones globales (no EEA) de Google; si UI Kit muestra el número de reseñas; aceptación de UI Kit dentro de un WebView; tramos de precio de UI Kit por encima de 100.000 eventos; condiciones de marca, de pago y de uso en apps del programa de Booking en CJ; reglas de visualización de la Demand API; licencia del dataset de Navarra; existencia de un dataset abierto de albergues en Galicia; API de la Oficina del Peregrino; porcentaje oficial de Hostelworld; campos Premium de Foursquare.
