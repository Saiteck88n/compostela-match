# Perfiles de altura de las etapas

Cómo se generó `packages/core/src/perfiles-datos.ts` (30-12-2026). Los guiones se
ejecutan a mano, en una carpeta temporal con las etapas exportadas a `etapas.json`;
no forman parte de la app.

1. `1-trazados.py` y `1b-tramos-sueltos.py`: descargan de OpenStreetMap (Overpass) los
   Caminos señalizados.
2. `2-recorrido.py`: busca el recorrido entre los finales de cada etapa y compara su
   longitud con los km de la app. Con variantes, `VIA` obliga a pasar por la que
   describe la app (Orisson y Lepoeder en la primera etapa del Francés).
3. `3-alturas.mjs`: mide la altura cada 50 m y suma subidas y bajadas de 10 m o más.

**Si el recorrido se aparta más de un 15 % de los km de la etapa, no hay perfil**: la app
dice que está en preparación. Faltan: Costa 1, Norte 7 y 12, Plata 28 y 37, Invierno 1 y 12.

Licencias: recorrido © colaboradores de OpenStreetMap (ODbL; el fichero generado también
se ofrece bajo ODbL). Alturas: Mapzen Terrain Tiles; datos de Copernicus financiados por la
Unión Europea (EU-DEM) y SRTM/GMTED2010 por cortesía del U.S. Geological Survey.
