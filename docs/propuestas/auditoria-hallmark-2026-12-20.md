# Auditoría de diseño de www.yagora.app (reglas de Hallmark)

20/12/2026. Solo se revisó la portada en español, a 1280×800 y a 375×812.
Se aplicaron a mano las reglas publicadas de `hallmark audit` (Nutlope/hallmark
v2.0.0: SKILL.md, references/redesign.md y references/gates.md), sin instalar
ni ejecutar su código. No se ha cambiado nada.

Las reglas de Hallmark se clasifican así: **Floor** (obligatorias),
**Reflex** (se corrigen o se justifica por qué no) y **Finish** (detalles).
Las que contradicen nuestra marca a propósito se marcan como «decisión de marca».

## Resumen

La portada no parece generada: tiene identidad propia (la flecha pintada, la
cinta de pueblos, Anton gigante) y no usa clichés de IA (ni degradados, ni
emojis, ni cifras o testimonios inventados, ni «seamless/unlock»). Lo que más
pesa es que **en un portátil (1280×800) la primera pantalla no muestra la
frase explicativa ni el botón**: solo el titular y la flecha. En el móvil sí
se ve todo.

## Floor (obligatorias)

| # | Regla | Estado | Dónde | Arreglo | Profundidad |
|---|---|---|---|---|---|
| 44b | Titular, frase, botón y foco visual a la vista a 1280×800 sin desplazarse | **FALLA** | Portada, bloque principal | Titular algo más pequeño en escritorio y frase + botón «Sigue la flecha» al lado del titular, no debajo de la flecha | Pulido |
| 54 / 67 | Nada de «antetítulo» pequeño en mayúsculas espaciadas sobre el titular | **FALLA** (decisión de marca a revisar) | «EL CAMINO SE COMPARTE» | Quitarlo o integrarlo en el titular. Las etiquetas en mayúsculas de la app (Anton) son marca; esta, no aporta | Pulido |
| 58 | Como mucho ~80 palabras por pantalla | **FALLA** | «Cómo funciona» y «Camina acompañado» (120–170 palabras por ventana) | Recortar los textos de los 3 pasos y la lista de seguridad a una línea cada uno | Pulido |
| 63 | Flechas pegadas al texto del enlace y listas unidas con «·» | **FALLA** | «SIGUE LA FLECHA →», «ABRIR LA APP →», «Leer las normas… →»; cinta de pueblos con «·» | La cinta es un recurso gráfico (decisión de marca, se puede dejar). Quitar las «→» de los botones o dibujarlas como icono aparte | Pulido |
| 34 | `overflow-x: clip` en html y body | Aviso | Global | No hay desplazamiento lateral hoy, pero la cinta inclinada podría provocarlo: añadir `overflow-x: clip` | Pulido |
| 27 | Animaciones con alternativa de «reducir movimiento» | Correcto | — | No hay animaciones | — |
| 26a | Anillo de foco visible en lo pulsable | Correcto | — | — | — |
| 40 | Contraste de texto ≥ 4,5:1 | Correcto | — | Ningún texto por debajo | — |
| 46a / 19 / 30a / 2a | Nada inventado, sin palabras comodín, sin emojis-icono, sin degradados morados | Correcto | — | — | — |

## Reflex (corregir o justificar)

| # | Regla | Estado | Dónde | Comentario |
|---|---|---|---|---|
| 3 / 85 | Tres columnas iguales «1-2-3» de «Cómo funciona» | Reflejo | «Cómo funciona» | Es la estructura más típica de plantilla. Alternativa: un solo recorrido con capturas reales de la app |
| 65 | Look «papel crema + serif con cursiva» | Reflejo | «Camina acompañado, con tranquilidad» | Encaja con la marca (fondo crema), pero la serif cursiva es la única de la página: decidir si se queda |
| 38iii | Palabra o frase destacada en cursiva dentro de un titular | Aviso | Ídem | Igual que arriba |

## Finish (detalles)

- Correctos: `lang="es"`, título y descripción de la página, niveles de título
  sin saltos (H1 → H2 → H3).
- Mejorable: el título de la pestaña es solo «Yagora»; mejor «Yagora · Encuentra con quién hacer el Camino».

## Qué haría (por orden)

1. Rehacer el bloque principal en escritorio para que frase y botón se vean sin bajar.
2. Recortar textos de «Cómo funciona» y de la lista de seguridad.
3. Quitar el antetítulo y las «→» pegadas a los botones.
4. `overflow-x: clip` y título de pestaña más descriptivo.
5. Más adelante, sustituir el «1-2-3» por capturas reales de la app.

Todo es **pulido**, no hace falta rediseñar. Pendiente: auditar también las
páginas de rutas y de etapas, que son las que más tráfico de Google recibirán.
