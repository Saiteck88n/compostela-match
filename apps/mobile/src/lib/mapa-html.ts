import { C, rotuloPunto, tr, type Modo, type PuntoRuta } from "@compostela/core";
import { CSS_PEREGRINOS, SVG_PEREGRINO, TAMANO_PEREGRINOS } from "./icono-peregrinos";
import { LEAFLET_CSS, LEAFLET_JS } from "./leaflet-incrustado";

/**
 * Página del mapa para la app nativa (se pinta en un WebView). Es la misma
 * idea que MapaRuta.web.tsx: la ruta, sus etapas y, si hay, cuántos peregrinos
 * hay hoy en cada una. Leaflet va dentro: de fuera solo llegan las imágenes
 * del fondo, y la política de seguridad de la página no permite nada más.
 */
export type DatosMapa = {
  puntos: PuntoRuta[];
  /** Etapa de salida (los puntos ya vienen desde ahí). */
  desde?: number;
  modo?: Modo;
  destacada: number | null;
  recuentos: [number, number][];
  teselas: string;
  atribucion: string;
};

/** JSON que se puede meter dentro de un <script> sin que nada lo cierre. */
function json(valor: unknown): string {
  return JSON.stringify(valor)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Leaflet pinta los textos de las etiquetas como HTML: se escapan para que sean solo texto. */
function texto(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Origen desde el que se permiten las imágenes («https://servidor», con comodín si usa {s}). */
export function origenTeselas(plantilla: string): string {
  const m = /^https:\/\/([^/]+)\//.exec(plantilla);
  if (!m) throw new Error("La dirección de las teselas tiene que empezar por https://");
  return `https://${m[1].replace("{s}", "*")}`;
}

export function htmlMapa({ puntos, desde = 1, modo = "pie", destacada, recuentos, teselas, atribucion }: DatosMapa): string {
  const ultimo = puntos.length - 1;
  const marcas = puntos.map((p, i) => {
    const es = destacada != null && p.orden === destacada;
    return {
      ll: [p.lat, p.lon],
      radio: es ? 7 : i === 0 || i === ultimo ? 6 : 3.5,
      grosor: es ? 2 : 1.5,
      relleno: es ? C.gold : C.blanco,
      texto: texto(rotuloPunto(p, desde, modo)),
    };
  });
  const burbujas = recuentos.flatMap(([etapa, n]) => {
    const fin = puntos.find((p) => p.orden === etapa);
    const ini = puntos.find((p) => p.orden === etapa - 1) ?? fin;
    if (!fin || !ini || etapa < desde) return [];
    const cuantos = n >= 50 ? "50+" : String(n);
    return [
      {
        ll: [(ini.lat + fin.lat) / 2, (ini.lon + fin.lon) / 2],
        n: cuantos,
        texto: texto(tr("{etapa}: {n} peregrinos hoy", { etapa: `${ini.nombre} → ${fin.nombre}`, n: cuantos })),
      },
    ];
  });
  const datos = {
    marcas,
    burbujas,
    teselas,
    atribucion,
    icono: SVG_PEREGRINO,
    tamano: TAMANO_PEREGRINOS,
    linea: C.trazoMapa,
    oro: C.gold,
    sobreOro: C.onGold,
    aqui: texto(tr("Estás aquí")),
  };
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: ${origenTeselas(teselas)}">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>${LEAFLET_CSS}
html,body,#m{margin:0;height:100%;background:${C.cardSoft}}
.n{${CSS_PEREGRINOS}}</style>
</head><body><div id="m"></div><script>${LEAFLET_JS}</script><script>
(function(){
var d=${json(datos)};
var m=L.map("m",{zoomSnap:.25});
var recorrido=d.marcas.map(function(p){return p.ll});
var linea=L.polyline(recorrido,{color:d.linea,weight:7}).addTo(m);
L.polyline(recorrido,{color:d.oro,weight:4}).addTo(m);
d.marcas.forEach(function(p){
L.circleMarker(p.ll,{radius:p.radio,color:d.linea,weight:p.grosor,fillColor:p.relleno,fillOpacity:1}).bindTooltip(p.texto).addTo(m)});
d.burbujas.forEach(function(b){
L.marker(b.ll,{icon:L.divIcon({className:"",html:'<div class="n">'+d.icono+b.n+"</div>",iconSize:d.tamano,iconAnchor:[d.tamano[0]/2,d.tamano[1]/2]}),keyboard:false}).bindTooltip(b.texto).addTo(m)});
function encajar(){m.fitBounds(linea.getBounds(),{padding:[10,10]})}
encajar();
L.tileLayer(d.teselas,{maxZoom:18,attribution:d.atribucion}).addTo(m);
var yo=null,movido=false;
m.on("dragstart",function(){movido=true});
window.addEventListener("resize",function(){m.invalidateSize();if(!movido&&!yo)encajar()});
window.situar=function(lat,lon){
if(yo)yo.remove();
yo=L.circleMarker([lat,lon],{radius:8,color:d.sobreOro,weight:3,fillColor:d.oro,fillOpacity:1}).bindTooltip(d.aqui).addTo(m);
m.setView([lat,lon],11)};
})();
</script></body></html>`;
}
