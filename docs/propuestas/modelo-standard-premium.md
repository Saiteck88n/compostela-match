# Compostela Match: modelo Standard y Premium

> Propuesta del 3/12/2026. Parte de `competencia-y-premortem.md` (§3, modelos de negocio). Los precios son **hipótesis a validar**, no datos de mercado.

## 1. Principios (no negociables)

1. **Nunca de pago lo que da seguridad**: bloquear, denunciar, «solo mujeres», límite de mensajes, verificación (cuando exista) y avisos de mensajes. Una app de seguridad con la seguridad de pago pierde la confianza.
2. **Nunca de pago el contacto básico**: descubrir, conectar, escribir, grupos y quedadas. Si limitamos el contacto en un mercado pequeño, la red se vacía (riesgo nº 1 del premortem).
3. **Nunca «pagar para salir más» en Descubre**: el orden lo decide la compatibilidad, no el dinero.
4. **Sin anuncios.**
5. **Pago por viaje, no suscripción eterna**: el peregrino usa la app 1–5 semanas. Una suscripción mensual que se olvida genera quejas (Komoot, Wikiloc, Meetup). Mejor un **«Pase del Camino»** que dura el viaje.

## 2. Qué es Standard (gratis, siempre)

| Área | Incluye |
|---|---|
| Perfil | Perfil completo, foto, idiomas, «Sobre ti», visibilidad |
| Gente | Descubre sin límite, «Caminar juntos», conexiones, chat 1 a 1 |
| Grupos | Pedir plaza, chat de grupo, crear 1 grupo a la vez, WhatsApp del grupo |
| Quedar | Proponer quedadas, «Voy / No puedo» |
| Camino | Hoy, etapa del día, tiempo, Ruta, Mapa vivo básico, Guía (qué llevar / visitar / consejos) |
| Credencial | Sellos en la app, sellado automático al llegar |
| Seguridad | Todo (ver principio 1) |
| Avisos | Mensajes, grupos, conexiones |

## 3. Qué podría ser Premium («Pase del Camino»)

Criterio: comodidad, recuerdo y planificación; **nunca** poder sobre otras personas.

| Función | Por qué vale dinero | Esfuerzo | Riesgo de «app de citas» |
|---|---|---|---|
| **Modo sin conexión**: etapas, mapa del tramo, Guía y tu credencial descargados | En la Meseta y en O Cebreiro no hay cobertura; es lo que más se paga en apps del Camino (Wise Pilgrim cobra por rutas offline) | M-L | Ninguno |
| **Diario y credencial para recordar**: notas y fotos por etapa, PDF/póster de tu credencial con km y fechas, «Mi Camino en números» | Recuerdo emocional al llegar a Santiago; se comparte | M | Ninguno |
| **Planificador de etapas personalizado**: partir etapas a tu ritmo, días de descanso, alojamiento por noche | Ahorra horas de planificación | M | Ninguno |
| **Filtros avanzados en Descubre**: mismo idioma, mismas fechas exactas, mismo ritmo, solo verificados | Ahorra tiempo; útil con mucha gente en temporada alta | S | Bajo si no hay filtro por físico o edad fina |
| **Grupos ampliados**: organizar varios grupos, grupos de hasta 15, grupo privado con enlace de invitación (familia, amigos) | Para quien organiza | S | Ninguno |
| **Avisos de afinidad**: «alguien de tu idioma y ritmo empieza mañana en tu etapa» (máx. 1 al día) | Encontrar compañía en el momento justo | S | Bajo |
| **Compartir mi Camino con casa**: enlace privado para familia con la etapa del día (no GPS) | Tranquilidad para familias. **Ojo**: es seguridad → valorar que sea gratis | S | Ninguno |

**No recomiendo** como Premium: «ver quién te ha dado Caminar juntos» (es la mecánica clásica de las apps de citas y empuja esa imagen) ni «más tarjetas al día».

## 4. Precio (hipótesis a validar)

- **Pase del Camino**: pago único que dura tu viaje (fecha de salida + días + 15). Referencia del sector: guías offline por pocos euros (Wise Pilgrim, 4,99 $ todo, según nuestro informe del 29/11). Rango a probar: **4,99 € – 9,99 €**.
- **Donación voluntaria** («invita a un café al proyecto»), siempre disponible.
- Opcional más adelante: **pase anual** para quien hace varios Caminos o tramos.
- Comisiones: si se cobra dentro de las apps de iOS/Android, Apple y Google se quedan una parte (en general entre el 15 % y el 30 %). En la web, una pasarela como Stripe cobra bastante menos. Empezar por la web.

## 5. Cómo validarlo antes de cobrar (sin coste)

1. **Prueba de interés («puerta falsa»)**: un botón «Pase del Camino — próximamente» en Perfil con las 3 funciones estrella y «Avísame cuando esté». Se cuenta cuántos lo pulsan (sin datos personales, solo un contador agregado).
2. **Encuesta de 1 pregunta** a quien termine el Camino: «¿Qué habrías pagado por…?».
3. Lanzar **primero el modo sin conexión** como primera función Premium: es la que más valor tiene y no toca a otras personas.

## 6. Cómo se construye (técnico)

- Tabla `derechos` en el servidor (`usuario_id`, `plan`, `valido_hasta`, `origen`), sin escritura desde el cliente: solo la escribe el webhook de pagos con clave de servicio.
- Función `tiene_premium(u)` usada **en el servidor** por las funciones que limitan (p. ej. nº de grupos), nunca solo en la app.
- En la app, `usePlan()` para enseñar u ocultar, y una pantalla «Pase del Camino».
- Pasarela: Stripe Checkout en la web (necesita cuenta del propietario, datos fiscales y forma jurídica). Las tiendas de apps, cuando haya app nativa.
- Legal: condiciones de venta, derecho de desistimiento (contenido digital), facturación e IVA. Actualizar «Cómo nos financiamos» y la política de privacidad.

## 7. Decisiones del propietario (3/12/2026)

- **Modelo: suscripción** (no pase por viaje). Para que no sea «la suscripción que se olvida», se propone mensual con aviso antes de renovar y baja en un toque.
- **Se empieza por el modo sin conexión** como primera función Premium. Durante la beta es gratis para todos (`premium_en_beta()`); para cobrar se cambia a `false`.
- **«Compartir mi Camino con casa»: Premium.**
- Pendiente: cuenta de Stripe, forma jurídica y datos fiscales (los pone el propietario). Al cobrar: incluir `derechos` en «Descargar mis datos».

### Preguntas originales

1. ¿Modelo: **pase por viaje** (recomendado), suscripción o solo donación?
2. ¿Empezamos por la **prueba de interés** (sin cobrar) o directamente por el modo sin conexión?
3. ¿«Compartir mi Camino con casa», gratis (seguridad) o Premium?
4. Cuando se quiera cobrar: cuenta de Stripe, forma jurídica y datos fiscales (los pone el propietario).
