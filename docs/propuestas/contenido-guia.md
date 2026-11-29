# Contenido de guía: qué llevar, qué visitar y consejos

Datos en `contenido-guia.json` (recopilados y verificados el 29 de noviembre de 2026). Es una
propuesta de contenido: todavía no está conectada a la app.

## Estructura

| Sección | Elementos | Campos |
|---|---|---|
| `que_llevar` | 60 | `id`, `nombre`, `categoria`, `imprescindible`, `nota`, `fuente` |
| `que_visitar` | 86 (9 rutas) | `id`, `ruta`, `nombre`, `localidad`, `tipo`, `descripcion`, `lat`, `lon`, `fuente`, `tramo` (opcional) |
| `consejos` | 15 | `id`, `titulo`, `texto`, `fuente` |

Categorías de `que_llevar`: `documentos`, `mochila`, `calzado`, `ropa`, `descanso`,
`botiquin_pies`, `higiene`, `tecnologia`, `agua_comida`, `extras_invierno`, `extras_verano` y `bici`.

Lugares por ruta: francés 12, portugués 12, norte 12, plata 12, portugués de la costa 10,
primitivo 9, invierno 7, inglés 6 y Finisterre 6.

## Fuentes

- **Equipaje:** guía de material de [Gronze](https://www.gronze.com/camino-de-santiago/material-equipamiento)
  y sus subpáginas (mochila, calzado, ropa, botiquín), además de su página de
  [problemas físicos](https://www.gronze.com/camino-de-santiago/problemas-fisicos) para los pies y las ampollas.
  Para la credencial, la [Oficina del Peregrino](https://oficinadelperegrino.com/peregrinacion/la-credencial/).
  Para la Tarjeta Sanitaria Europea, [administracion.gob.es](https://administracion.gob.es/tu-espacio-europeo/derechos-obligaciones/ciudadanos/asistencia-sanitaria/estancia-tse).
  Para la bici, [Pilgrim](https://www.pilgrim.es/camino-de-santiago-en-bici/) (equipamiento) y la
  [DGT](https://www.dgt.es/muevete-con-seguridad/viaja-seguro/en-bicicleta) (casco, luces y prenda reflectante).
- **Consejos:** la Oficina del Peregrino (requisitos de la Compostela, sellos, registro y
  Certificado de Distancia), Gronze, la Xunta (112), Sacyl (900 222 000), administracion.gob.es,
  Correos (transporte de mochilas) y fichas de albergues de alberguescaminosantiago.com.
- **Lugares:** cada lugar enlaza su artículo de Wikipedia (en español, gallego o portugués),
  del que salen las coordenadas (`lat`/`lon`) y los datos básicos. El monasterio de Oseira
  enlaza la etapa de Gronze que describe la variante.

## Criterios

- **Nada sin verificar.** Si no se pudo confirmar un dato, el elemento no se incluyó. Ejemplos:
  el puente de Ponte de Lima (no encontré coordenadas propias del puente), el castillo de
  Quiroga y el monasterio de Moreruela (no tengo claro que esté en el trazado). No hay horarios
  ni precios de entradas porque cambian y no se han verificado.
- **Descripciones propias**, de 140 caracteres como máximo, escritas a partir de las fuentes y no copiadas.
- **Asociación con etapas.** 77 de los 86 lugares tienen como `localidad` un `from` o `to` de
  `packages/core/src/etapas.ts` para esa ruta. Los otros 9 están entre dos localidades (por
  ejemplo, la Cruz de Ferro, Itálica, Cáparra o Ponte Maceira) y llevan `tramo: {from, to}`
  con los nombres exactos de la etapa.
- **Lugares compartidos.** Un lugar que está en varias rutas se repite en cada una con su propio
  `id` (`<ruta>-<lugar>`): la catedral de Santiago, la Sé do Porto, la Peregrina, O Pedrón y el castillo de Ponferrada.
- **`imprescindible`** sigue lo que la fuente presenta como básico. Lo que la fuente llama
  opcional o útil va como `false`.

## Avisos

- La Tarjeta Sanitaria Europea solo sirve a residentes en la UE, el EEE o Suiza. Quien venga
  de otros países necesita un seguro de viaje (no está en el JSON porque no se verificó con una fuente oficial).
- Algunas normas cambian: precios de albergues, rutas del servicio de mochilas de Correos y
  normativa de tráfico para ciclistas (reforma de la DGT de 2026). Conviene revisarlas antes de cada temporada.
- Hay fuentes comerciales (alberguescaminosantiago.com, Pilgrim, Correos). Solo se usan para
  datos prácticos que coinciden con otras fuentes o que describen su propio servicio.
