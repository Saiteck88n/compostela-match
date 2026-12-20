# Auditoría de diseño: app y páginas de rutas (reglas de Hallmark)

20/12/2026. Continuación de [auditoria-hallmark-2026-12-20.md](auditoria-hallmark-2026-12-20.md),
que revisaba la portada. Se aplicaron a mano las reglas publicadas de `hallmark audit`
(Nutlope/hallmark v2.0.0), sin instalar su código. No se ha cambiado nada.

- **Web**: `/caminos`, `/caminos/frances`, una etapa (`/caminos/frances/3-zubiri-pamplona`)
  y un mes (`/caminos/frances/mes/2027-04`), a 1280×800.
- **App**: versión de navegador en modo local (sin servidor, con datos de ejemplo),
  a 375×812: bienvenida, Hoy, Ruta, Descubre, Chats y Guía. La app instalada
  (APK) usa las mismas pantallas.

Las reglas de Hallmark están pensadas para webs de presentación; en la app solo se
aplican las que tienen sentido en una app de móvil.

## Páginas de rutas, etapas y meses (web)

### Lo bueno
Textos claros y verificables, sin datos inventados (el 45,7 % cita la Oficina del
Peregrino; las fechas de llegada dicen «cálculo orientativo»). Títulos de pestaña
descriptivos, buenos para Google. Las páginas de mes son las más completas.

### Lo que señala

| Prioridad | Regla | Dónde | Qué pasa | Arreglo |
|---|---|---|---|---|
| 1 | Página fina (77, 79) | Etapas | Cada etapa solo tiene título, km y el recuadro de la app: el resto de la pantalla queda vacío. Google suele valorar poco estas páginas | Añadir lo que ya tenemos en la app: perfil de la etapa (desnivel si lo hay), qué ver en la guía, dónde dormir (enlaces a búsquedas, sin precios inventados) y las etapas vecinas |
| 2 | Llamada a la acción escondida | Ruta (Francés) | El recuadro «¿Con quién hacer el Camino Francés?» está al final, tras 33 etapas (unas 3 pantallas) | Un recuadro corto arriba, bajo la descripción, y dejar el de abajo |
| 3 | Dos estilos distintos | Portada frente a rutas | La portada es oscura con la flecha; las rutas son crema, sin logo ni cabecera | Usar la misma cabecera (símbolo + YAGORA) en todas las páginas |
| 4 | Antetítulo en mayúsculas espaciadas (54/67) | Etapas: «ETAPA 3 DE 33» | Mismo caso que en la portada | Integrarlo en el título: «Etapa 3 · Zubiri → Pamplona» |
| 5 | Datos unidos con «·» (63) | Listado y ruta: «Desde X · 764 km · 33 etapas» | Recurso de plantilla | Mejor como chips o en dos líneas, como en la app |
| 6 | Tarjetas iguales en rejilla (3) | `/caminos` | Ocho tarjetas idénticas | Aceptable para un listado; más adelante, un mapa con las rutas |

## App (móvil)

### Lo bueno
Dice claramente cuando algo son «Datos de ejemplo». El tiempo cita su fuente
(MET Norway). En Ruta se avisa de que la ubicación no se guarda ni se comparte.
Nada se sale por los lados y los botones tienen buen tamaño para el dedo.

### Lo que señala

| Prioridad | Regla | Dónde | Qué pasa | Arreglo |
|---|---|---|---|---|
| 1 | Cabecera que ocupa mucho | Todas las pestañas | «EL CAMINO SE COMPARTE» + «Yagora» ocupan casi una cuarta parte de la pantalla del móvil en cada pestaña, y no usan el logo nuevo | Cabecera baja: símbolo + YAGORA a la izquierda y la foto a la derecha, en una sola línea |
| 2 | Botones tapados | Descubre | Los botones «No» y «Caminar juntos» quedan medio pegados a la barra de pestañas | Dejar la tarjeta más baja (ahora tiene mucho blanco vacío) y subir los botones |
| 3 | Antetítulos repetidos (54/67) | «FALTAN 30 DÍAS», «DESCUBRE», «TU RUTA», «EL RECORRIDO», «COMPATIBILIDAD» | Mayúsculas espaciadas encima de casi cada título. Como estilo de la marca puede quedarse, pero «DESCUBRE» encima de «Encuentra tu compañía» repite la pestaña | Quitar los que repiten la pestaña; dejar los que dan un dato («Faltan 30 días») |
| 4 | Texto muy pequeño (75) | «Previsión: MET Norway» (10,5 px) | Por debajo del mínimo legible | Subirlo a 12 px |
| 5 | Pantalla vacía | Chats sin conversaciones | Mensaje correcto, pero tres cuartas partes de la pantalla quedan vacías | Aceptable; se podría añadir un consejo corto de seguridad para el primer encuentro |

## Qué haría (por orden)

1. **App**: cabecera baja con el logo nuevo y botones de Descubre sin tapar
   (necesita APK nuevo para Android).
2. **Web**: llamada a la acción arriba en las páginas de ruta y misma cabecera en todas.
3. **Web**: dar contenido a las páginas de etapa (la mayor mejora para Google, más trabajo).
4. Detalles: antetítulos que repiten, «·» en los datos, letra de 10,5 px.

## Resultado del comprobador automático de Hallmark (`sloplint`)

Se descargó su código (Nutlope/hallmark, commit 04977e1, licencia MIT) en una carpeta
temporal y se ejecutó solo `sloplint.mjs`. No tiene dependencias, solo lee archivos y
no envía nada a internet. No se instaló su «hook» ni se cambió la configuración de
Claude. El modo con navegador (`--render`) no se ejecutó porque necesita instalar
puppeteer-core.

**Web** (`apps/web/src`, tras la PR 100): 13 FAIL, 1 REFLEX, 2 WARN.
- Coincide con lo visto a mano: «→» pegada al enlace y raya «–» en las etapas
  (`vistas/Etapa.tsx`), cursiva dentro del título «con tranquilidad» (`PortadaFlecha.tsx`).
- Colores sueltos fuera de los tokens (`#fff`, `#3A3833`…): 7 casos, de orden interno.
- `PortadaClasica.tsx` (tema antiguo que no se usa) acumula 5 avisos: se puede borrar.
- «Sin sello de Hallmark en el CSS»: no aplica, es su marca propia.

**App** (`apps/mobile/src`): 24 FAIL, 6 REFLEX.
- 19 son `#fff` escrito a mano en vez de un color de la paleta: orden interno, no se nota.
- «Sin estilo :focus-visible / :active» en 5 pantallas: es una regla de webs con CSS. En
  React Native los botones ya cambian al pulsarlos; habría que comprobar con teclado que
  se ve el foco en la versión de navegador.

En resumen, el comprobador no encuentra nada grave que no estuviera ya en el informe; su
aportación útil es el tema antiguo sin usar y la limpieza de colores sueltos.
