# Documentos legales de Yagora

Copias para nuestro archivo de cumplimiento (RGPD). **Los PDF no se suben al
repositorio** (es público y son documentos de terceros): están en
`.gitignore` y solo viven en este ordenador. Haz copia de seguridad de esta
carpeta (por ejemplo, en tu nube personal).

## Proveedores (encargados del tratamiento)

| Proveedor | Documento | Copia local | Fuente |
|---|---|---|---|
| Supabase (base de datos, fotos, acceso; UE, Irlanda) | Data Processing Addendum v2.1 (7 dic 2026). Va incluido en sus Términos de Servicio: **no hace falta firmarlo**. Incluye las cláusulas contractuales tipo de la UE (anexo 2) para transferencias fuera del EEE | `proveedores/supabase-dpa-2026-12-20.pdf` (guardado el 20/12/2026) | https://supabase.com/legal/customer-resources/data-processing-addendum |
| Supabase | Lista de subencargados (empresas que usa Supabase) | `proveedores/supabase-subencargados-2026-10-12.pdf` (versión del 12 oct 2026) | https://supabase.com/legal/customer-resources/subprocessor-list |
| Supabase | Transfer Impact Assessment (TIA) | Pendiente: descargarlo desde el panel (Organización → Legal Documents → View TIA in Trust Center) | Trust Center de Supabase |
| Cloudflare (web, dominio, analítica sin cookies) | Customer DPA (incluido en sus condiciones) | `proveedores/cloudflare-dpa-2026-12-20.pdf` | https://www.cloudflare.com/cloudflare-customer-dpa/ |
| Resend (emails con el código de acceso) | Data Processing Addendum (actualizado el 31 dic 2025) | `proveedores/resend-dpa-2026-12-20.pdf` | https://resend.com/legal/dpa |
| Expo (compilar la app y entregar actualizaciones; EE. UU.) | **DPA pendiente**: su documentación lo menciona, pero no está publicado; hay que pedírselo. Su política declara adhesión al Marco de Privacidad UE-EE. UU. (consultada el 25/12/2026) | Pendiente | https://expo.dev/privacy · https://docs.expo.dev/eas-update/store-privacy-declarations/ |

Cuando un proveedor publique una versión nueva, guarda la nueva con la fecha
en el nombre y no borres la anterior.
