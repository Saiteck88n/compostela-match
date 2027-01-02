# Registro de actividades de tratamiento (art. 30 RGPD)

> Documento interno. No se publica. Revisar cuando cambie lo que hace la app.
> Última revisión: 30/12/2026.

**Responsable:** Miguel R. · Contacto: privacidad@yagora.app
**Delegado de protección de datos:** no designado (no obligatorio).

## 1. Cuentas y perfiles

| Campo | Contenido |
|---|---|
| Finalidad | Prestar el servicio: cuenta, perfil y emparejamiento con peregrinos y grupos |
| Base legal | Contrato (art. 6.1.b) |
| Interesados | Personas usuarias mayores de 18 años |
| Datos | Email, nombre de usuario, fecha de nacimiento, fotos (hasta 4), descripción, idiomas, género (opcional; se usa en «Solo mujeres» y, si la persona lo elige, para encontrarla al filtrar), ruta, fechas, ritmo, paradas, preferencias. A quién se elige o se pasa en Descubre: la persona elegida puede ver quién la eligió |
| Categorías especiales | Creencias (motivo espiritual), solo con consentimiento explícito (art. 9.2.a) |
| Destinatarios | Otras personas usuarias, según lo descrito en la política («Quién ve qué») |
| Encargados | Supabase (UE, Irlanda), Cloudflare, Resend |
| Transferencias | EE. UU. (Cloudflare, Resend): Marco de Privacidad UE-EE. UU. o cláusulas contractuales tipo |
| Plazo | Hasta que la persona borre su cuenta |
| Seguridad | RLS en todas las tablas, acceso solo por funciones con comprobación de sesión, buckets privados con enlaces de 10 min, fotos sin EXIF, TLS y HSTS, sin contraseñas (código por correo) |

## 2. Mensajes, grupos y quedadas

| Campo | Contenido |
|---|---|
| Finalidad | Comunicación entre conexiones y miembros de grupos |
| Base legal | Contrato (art. 6.1.b) |
| Datos | Texto de los mensajes, grupos (nombre, descripción y foto, sin EXIF), invitaciones a grupos, gastos del grupo (concepto, importe, quién paga, reparto y quién lo apunta o lo quita; sin datos bancarios; si se borra la cuenta, quedan los importes sin nombre ni texto hasta que se borra el grupo), solicitudes, quedadas y lecturas. Avisos en tiempo real: solo a quién van, de qué tipo son y la hora |
| Destinatarios | Solo los participantes de cada conversación o grupo |
| Plazo | Mensajes: 30 días tras terminar la conexión y 180 como máximo. Grupos: caducan un mes tras el viaje y se borran tres meses después (sin fecha, un año después de crearse); las solicitudes sin responder, al caducar. Avisos en tiempo real: unos 3 días (los purga Supabase) o al borrar la cuenta |

## 3. Moderación y seguridad

| Campo | Contenido |
|---|---|
| Finalidad | Atender denuncias, ocultar perfiles, evitar abusos y proteger a menores |
| Base legal | Interés legítimo (art. 6.1.f) |
| Datos | Denuncias, bloqueos, copia de los mensajes denunciados, decisiones de moderación y su motivo, reclamaciones y respuestas. Aviso a quien modera (notificación y correo): solo cuántas hay, sin nombres ni contenido |
| Destinatarios | Personas moderadoras. Su correo lo usa Resend para enviarles el aviso; lo pueden apagar en Moderación |
| Plazo | Copias de mensajes denunciados: un año tras resolver. Medidas levantadas y texto de las reclamaciones: un año tras resolver; las demás, mientras exista la cuenta |

## 4. Verificación de perfil (voluntaria)

| Campo | Contenido |
|---|---|
| Finalidad | Comprobar que la foto es de quien usa la cuenta |
| Base legal | Consentimiento (art. 6.1.a) |
| Datos | Selfie con un gesto, resultado y fechas. Comparación manual, sin reconocimiento facial: no es dato biométrico |
| Destinatarios | Personas moderadoras |
| Plazo | Selfie: se borra al decidir o a los 14 días |

## 5. Ubicación aproximada («Hoy estoy en…»)

| Campo | Contenido |
|---|---|
| Finalidad | Mostrar a las conexiones en qué etapa estás hoy |
| Base legal | Contrato (art. 6.1.b), a petición de la persona |
| Datos | Número de etapa del día. «Gente cerca ahora» (se activa cada vez, base: consentimiento, art. 6.1.a): ruta y número de zona (bloques de 3 etapas), calculados en el móvil, y cambios de zona en 24 horas. El GPS se usa solo en el dispositivo y nunca se envía |
| Destinatarios | Etapa: conexiones. Cerca: quien también lo activa en la misma zona puede encontrar a la persona y deducir la zona aproximada |
| Plazo | Etapa: se borra al acabar el día. Cerca: deja de usarse a las 6 horas y se borra en la hora siguiente; el contador, a las 24 horas |

## 6. Avisos (notificaciones)

| Campo | Contenido |
|---|---|
| Finalidad | Avisar de mensajes, solicitudes y actividad |
| Base legal | Consentimiento (se pide al entrar, en Chats o en Perfil → Avisos; se retira en Perfil → Avisos) |
| Datos | Dirección del servicio de avisos del dispositivo, claves públicas, idioma y fecha |
| Encargados | Servicios de avisos del navegador (Google, Apple, Mozilla, Microsoft). En la app nativa: Expo y Firebase (pendiente) |
| Plazo | Hasta desactivar avisos, cerrar sesión o borrar la cuenta |

## 7. Atención de derechos y consultas

| Campo | Contenido |
|---|---|
| Finalidad | Responder a solicitudes enviadas a privacidad@yagora.app |
| Base legal | Obligación legal (art. 6.1.c) |
| Datos | Email y contenido del mensaje |
| Encargados | Cloudflare (Email Routing, reenvía sin guardar) y el proveedor de correo del responsable |
| Plazo | Lo necesario para atender la solicitud y acreditarlo |

## 8. Actualizaciones de la app para móvil

| Campo | Contenido |
|---|---|
| Finalidad | Entregar correcciones y mejoras a la app instalada |
| Base legal | Contrato (art. 6.1.b): mantener el servicio en funcionamiento |
| Datos | Dirección IP, identificador aleatorio de la instalación, sistema y versión, y error técnico si una actualización falla |
| Encargados | Expo (650 Industries, EE. UU.). DPA pendiente de pedir |
| Transferencias | EE. UU.: Marco de Privacidad UE-EE. UU., según su política |
| Plazo | Expo borra los textos de error a los 3 días; no publica el plazo del resto |
