# Yagora: plan de lanzamiento, publicidad y arranque (2027)

Escrito el 21/12/2026. Parte de lo que ya está analizado en
`docs/propuestas/competencia-y-premortem.md` (datos del Camino y riesgos) y
`docs/lanzamiento/revision-prepublicacion.md` (costes y bloqueos técnicos).

**Situación hoy:** 6 usuarios reales (3 en el Francés, 1 en Norte, Plata e
Inglés), 42 bots de prueba, 8 grupos. La app funciona; lo que falta es gente.

---

## 1. El problema: «si entran 10 personas, no encuentran a nadie»

Es el riesgo número uno y el que ha matado a las apps anteriores del Camino.
Las cuentas (datos de 2025):

- El Francés recibe unos **1.090 peregrinos al día** en temporada (mayo-octubre).
- Con un 1 % de ellos en Yagora serían **~11 al día** en el Francés, y casi
  nadie en las rutas pequeñas o en invierno.
- 10 personas repartidas en 8 rutas y 12 meses = **nadie coincide con nadie**.

Pero hay una ventaja que hay que aprovechar: **la gente planifica el Camino con
meses de antelación.** Quien sale en junio lo prepara entre enero y mayo. No
hace falta coincidir *el mismo día y en la misma etapa*: basta con salir **la
misma semana y por la misma ruta**. Eso multiplica por 7 la densidad y da
meses para que se junten.

### Las 5 reglas para que 10 personas no vean la app vacía

1. **Concentrar.** Lanzar solo en el **Camino Francés** (y el Portugués como
   segundo). Las demás rutas siguen en la app, pero no se anuncian hasta que
   haya gente.
2. **Juntar por semana de salida, no por día.** Todo gira alrededor de
   «sales la semana del 7 de junio por el Francés».
3. **Grupos de salida automáticos** *(mejora nueva, la más importante)*. Para
   cada ruta y semana hay un grupo abierto: «Francés · salida 7-13 junio».
   Al poner tu fecha te lo ofrecemos con un toque. Así 10 personas no son 10
   perfiles sueltos: son 1 o 2 salas donde ya hay conversación.
4. **Recuento honesto, nunca gente inventada.** «3 peregrinos salen tu semana»
   aunque sean pocos. **Los 42 bots se retiran antes del lanzamiento público**
   (ver 4.1): nunca se presentan bots como personas.
5. **Que sirva aunque estés solo.** La Guía, la Ruta, Hoy, la credencial y el
   modo sin conexión ya son útiles sin nadie más. La publicidad vende primero
   eso: «Prepara tu Camino», y la compañía llega después.

### Cómo se ve con 10, 100 y 1.000 personas

| Usuarios | Qué ve alguien que entra | Qué hacemos |
|---|---|---|
| 10 | Su grupo de salida con 0-2 personas y la guía | Todo el esfuerzo en una ruta y 4-6 semanas concretas (mayo-junio) |
| 100 | 3-8 personas en su semana del Francés; grupos con conversación | Abrir el Portugués; embajadores en cada semana |
| 1.000 | Decenas por semana en el Francés; Descubre por etapa empieza a tener sentido | Abrir el resto de rutas; QR en albergues |

---

## 2. Calendario hasta el Año Santo 2027

2027 es **Año Santo Xacobeo**: el mejor año de la década. El pico es mayo-octubre
y la gente lo planifica desde enero. Hay que estar listos **antes de marzo**.

| Cuándo | Fase | Qué se hace | Meta |
|---|---|---|---|
| Dic 2026 - ene 2027 | **0. Preparar** | Mejoras de arranque (sección 3), quitar bots, dejar listo lo legal y la ficha de Google Play | App lista para gente de fuera |
| Feb - mar 2027 | **1. Beta cerrada** | 50-100 personas que salen en abril-junio, de asociaciones y foros. Hablar con ellas y corregir | 1 de cada 2 encuentra a alguien en su semana |
| Abr 2027 | **2. Lanzamiento** | Google Play, anuncio en foros y redes, nota de prensa a medios gallegos | 500 cuentas en el Francés |
| May - oct 2027 | **3. Temporada** | QR en albergues, moderación diaria, abrir rutas según demanda | Grupos con conversación cada semana |
| Nov 2027 - feb 2028 | **4. Aprender** | Qué funcionó, encuestas y preparar 2028 | Decidir si se cobra el Pase |

---

## 3. Mejoras de la app, por orden

### Imprescindibles antes de la beta (fase 0)

| # | Mejora | Por qué | Esfuerzo |
|---|---|---|---|
| A1 | **Grupos de salida automáticos** por ruta y semana, ofrecidos al poner la fecha | Es lo que resuelve el arranque | Medio |
| A3 | **Retirar los 42 bots** y los datos de prueba de producción (con tu visto bueno) | Honestidad; no confundir a los primeros | Bajo |
| A4 | **Compartir con un toque**: «Busco compañía para el Francés del 7 de junio, ¿te vienes?» con enlace a la app (WhatsApp, Instagram) | Cada usuario trae a otros | Bajo |
| A5 | **Botón «Envíanos tu opinión»** dentro de la app | En la beta hay que escuchar | Bajo |
| A6 | **Analítica sin cookies** (Cloudflare Web Analytics, gratis): cuánta gente entra, de qué canal | Saber qué publicidad funciona | Bajo |
| A7 | **Correos de inactividad** (aviso a los 23 meses, borrado a los 24) con baja simple | Ya está pendiente; necesario antes de tener muchos | Medio |

### Para el lanzamiento (fase 2)

| # | Mejora | Por qué |
|---|---|---|
| B1 | **Páginas web por ruta y mes** en yagora.app/www: «Compañía para el Camino Francés en junio 2027» | Google: la gente busca eso |
| B2 | **Ficha en Google Play** (25 $ una vez) con capturas y texto en 4 idiomas | Muchos Android no instalan APKs |
| B3 | **Revisión de traducciones** por nativos (inglés, italiano, alemán, portugués) | El 57 % es extranjero |
| B4 | **Embajadores**: peregrinos veteranos que «abren» cada semana de salida y animan el grupo | Que nadie llegue a una sala muda |

### Para la temporada (fase 3)

| # | Mejora | Por qué |
|---|---|---|
| C1 | **Cartel con QR** para albergues y oficinas del peregrino (PDF imprimible) | Captar a quien ya está caminando |
| C2 | **«Tu familia del Camino»** al llegar a Santiago: con quién compartiste etapas, y «recomiéndala» | Boca a boca para el año siguiente |
| C3 | **App de iPhone nativa** solo si hay demanda (99 $/año) | Hasta entonces, la web añadida a la pantalla de inicio |

---

## 4. Lo que hay que cerrar antes de abrir al público

1. **Bots fuera** (A3). Ahora mismo hay 42; ninguno puede quedar en el lanzamiento.
2. **Supabase Pro** (25 $/mes) cuando pasemos de ~300 usuarios: copias de
   seguridad diarias. *Decisión tuya.*
3. **Correo del código**: Resend gratis aguanta 100 correos al día. El día del
   anuncio puede no llegar → **Resend Pro** (20 $/mes) solo ese mes. *Decisión tuya.*
4. **Titular legal** de la política de privacidad (ahora «Miguel R.» y
   policy@yagora.app). Si creas una empresa, se cambia.
5. **Aceptar el DPA de Supabase** (pendiente, es un clic en su panel).
6. **Moderación**: ¿quién revisa denuncias cada día en verano? Hoy eres tú.
   Presupuesta 15-30 minutos al día.

---

## 5. Publicidad: primero gratis, luego probar con poco

El peregrino no está en Tinder ni en anuncios genéricos: está en **foros,
grupos de Facebook, asociaciones y albergues**. Ahí hay que estar.

### Gratis (lo principal)

| Canal | Qué hacer | Idioma |
|---|---|---|
| **Grupos de Facebook** del Camino («Camino de Santiago 2027», «Camino Francés», por país) | Publicar como persona, no como anuncio: «He hecho esta app para encontrar compañía por semana de salida; es gratis, sin anuncios. ¿Alguien sale en junio?» | ES, EN, IT, DE |
| **Foro caminodesantiago.me** y **r/CaminoDeSantiago** (Reddit) | Aportar y enlazar en hilos de «busco compañía»; respetar sus normas de autopromoción | EN |
| **Asociaciones de Amigos del Camino** (España, Italia, Alemania, EE. UU.: American Pilgrims) | Correo presentando la app y ofreciendo un grupo de salida para sus socios | Todos |
| **Albergues y oficinas del peregrino** (Saint-Jean-Pied-de-Port, Roncesvalles, Sarria, Oporto, Tui) | Cartel con QR (C1); pedir permiso antes | Todos |
| **Instagram / TikTok** | Vídeos cortos: «Salgo sola en junio y no conozco a nadie» → la app. Contactar con 5-10 creadores del Camino para que la prueben | ES, EN |
| **Prensa gallega** (La Voz de Galicia, El Correo Gallego, Faro de Vigo) y medios del Xacobeo | Nota de prensa en abril: «Una app gallega para no caminar solo en el Año Santo» | ES, GL |
| **Xacobeo 2027 / Xunta** | Presentar la app a las campañas de seguridad y a la convocatoria «O Teu Xacobeo» | ES, GL |

### De pago (solo cuando la beta funcione)

- **Prueba pequeña en Instagram/Facebook**: 100-200 €, dirigido a gente
  interesada en «Camino de Santiago» de Alemania, Italia, EE. UU. y España,
  entre febrero y abril. Medir cuántos se dan de alta por cada euro.
  *No se gasta nada sin tu visto bueno.*
- Nada de anuncios dentro de la app.

### El mensaje

- **Qué es:** «Encuentra con quién hacer el Camino: gente que sale tu misma
  semana por tu misma ruta».
- **Lo que tranquiliza:** gratis, sin anuncios, tu ubicación no sale de tu
  móvil, chat solo si los dos queréis, verificación con selfie, solo +18.
- **Lo que evitamos:** cualquier cosa que suene a app de ligar.

---

## 6. Cómo sabremos si funciona

Una sola cifra manda: **¿encuentra la gente a alguien de su semana?**

| Métrica | Meta en la beta | Meta en temporada |
|---|---|---|
| % de usuarios con al menos 1 persona o grupo en su semana y ruta | 50 % | 80 % |
| % que entra en un grupo de salida | 40 % | 50 % |
| % que escribe al menos un mensaje | 30 % | 40 % |
| Encuesta al volver: «¿Caminaste con alguien que conociste en Yagora?» | — | 25 % «sí» |

Se mide con datos agregados del servidor (recuentos, nunca qué hace cada
persona) y con la analítica sin cookies.

---

## 7. Decisiones tuyas

1. ~~¿Empezamos con A1?~~ Decidido (21/12/2026): sí, sin el «avísame» (descartado por el propietario).
2. ¿Retiramos los **42 bots** ahora o al empezar la beta en febrero?
3. ¿Concentramos el lanzamiento en el **Francés** (y Portugués después)?
4. ¿Presupuesto para la prueba de anuncios (100-200 €) y para Google Play (25 $)?
5. ¿Te encargas tú de escribir en los grupos de Facebook y foros, o preparo
   los textos y tú solo los publicas?
