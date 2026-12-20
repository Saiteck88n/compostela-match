# Auditoría de seguridad de Yagora (20 de diciembre de 2026)

Revisión completa de la app (yagora.app), la web (www.yagora.app), la base de
datos de Supabase, las funciones `avisar` y `fotos`, el repositorio y lo que se
ve desde fuera. Complementa a [revision-prepublicacion.md](revision-prepublicacion.md).

**Veredicto:** no hay nada crítico ni fugas de datos personales. Hay dos
problemas **altos** de abuso de la moderación y unos pocos medios que conviene
cerrar antes del lanzamiento público.

## Comprobado en vivo

| Qué | Resultado |
|---|---|
| Acceso sin cuenta a 11 tablas | Todas «permiso denegado» |
| GraphQL | Desactivado |
| Almacenamiento público | Ningún bucket público |
| Realtime | Ninguna tabla publicada |
| Captcha en producción | Activo: sin token, Supabase rechaza pedir código |
| Cabeceras de yagora.app y www | HSTS, CSP, sin iframes, nosniff, permisos limitados |
| `.env`, `.git` en la web | No expuestos (devuelven la página normal) |
| `http://` sin «s» | **Carga sin redirigir** (ver «Lo que haces tú») |
| Secretos en el historial de git | Ninguno (237.000 líneas revisadas) |

## Alto

**A1. Tres cuentas nuevas pueden ocultar a cualquiera.** La regla «3 personas
distintas denuncian → se oculta» no exige antigüedad ni contacto previo, y se
puede denunciar escribiendo directamente en la tabla. Con 3 emails se hace
desaparecer a quien se quiera hasta que moderación lo revise.
*Arreglo:* que solo cuenten denunciantes con cuenta de más de 24 h y algún
contacto con la persona (decisión, mensaje o grupo común), y denunciar solo a
través de una función.

**A2. Una persona suspendida puede borrar su cuenta y volver con el mismo
email**, limpia. Además, al borrarse, desaparecen sus mensajes de los chats de
sus víctimas.
*Arreglo:* lista de huellas de email vetadas (no el email en claro) y copiar a
la denuncia los mensajes de quien tenga denuncias abiertas antes de borrarlo.
Requiere una línea en la política de privacidad.

## Medio

- **M1. Denuncia «posible menor»:** el límite diario se salta con peticiones en
  paralelo y «poder ver» no significa haber tenido contacto. *Arreglo:* candado
  por persona y exigir contacto previo.
- **M2. Sin límite de fotos por persona** en el almacenamiento: un script puede
  llenar el 1 GB gratis. *Arreglo:* máximo de ficheros por carpeta.
- **M3. Código de 6 dígitos** adivinable repartiendo intentos entre muchas IP
  (probabilidad baja, impacto alto). *Arreglo (panel de Supabase):* código de 8
  dígitos y caducidad de 5 minutos.

## Bajo

- WebView del captcha nativo: limitar la navegación a Cloudflare.
- Función `fotos`: cabeceras compartidas entre peticiones (fallos CORS raros).
- Selfie de verificación se puede cambiar después de enviarlo.
- Fecha de nacimiento opcional y edad escrita por el cliente (el mínimo de 18 se
  sigue aplicando).
- Otros límites saltables en paralelo: «caminar juntos» (50/día) y
  dispositivos de avisos (10).
- «Descargar mis datos» incompleto: faltan origen de grupo, propuestas de chat,
  pruebas de denuncias y detalle de quedadas.
- Restos del nombre antiguo (`compostela-match-mobile.vercel.app`, esquema
  `compostelamatch`): quitar cuando no queden APK antiguos; no borrar el
  proyecto de Vercel hasta entonces.
- El EXIF solo se quita en la app; comprobar una vez con una foto real del APK.
- Mapa de reserva de OpenStreetMap: ve la IP y la zona que se mira.
- `npm audit`: 7 moderadas sin arreglo publicado (iconos y Expo).
- Falta un test que vigile toda la base de datos (RLS en todo, nada para anon,
  `search_path` fijado).

## Lo que haces tú

1. Cloudflare → yagora.app → SSL/TLS → Edge Certificates → **Always Use HTTPS**.
2. Supabase → Authentication → (Email / OTP) → **longitud del código 8** y
   **caducidad 300 s**.

## Comprobado sin problemas

Email y fecha de nacimiento nunca llegan a otras personas; mensajes, grupos,
quedadas y fotos comprueban siempre quién llama; nadie puede nombrarse
moderador ni marcarse como bot; bloqueos y «solo mujeres» se aplican en todas
partes; funciones con JWT, entrada validada y sin SSRF; sesión nativa cifrada;
sin analítica ni datos personales en URLs o logs; GPS solo en el dispositivo;
CI con permisos mínimos y acciones fijadas.
