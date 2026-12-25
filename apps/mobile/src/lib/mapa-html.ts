import { C, tr, type PuntoRuta } from "@compostela/core";
import { LEAFLET_CSS, LEAFLET_JS } from "./leaflet-incrustado";

/**
 * Página del mapa para la app nativa (se pinta en un WebView). Es la misma
 * idea que MapaRuta.web.tsx: la ruta, sus etapas y, si hay, cuántos peregrinos
 * hay hoy en cada una. Leaflet va dentro: de fuera solo llegan las imágenes
 * del fondo, y la política de seguridad de la página no permite nada más.
 */
export type DatosMapa = {
  puntos: PuntoRuta[];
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

export function htmlMapa({ puntos, destacada, recuentos, teselas, atribucion }: DatosMapa): string {
  const ultimo = puntos.length - 1;
  const marcas = puntos.map((p) => {
    const es = destacada != null && p.orden === destacada;
    return {
      ll: [p.lat, p.lon],
      radio: es ? 7 : p.orden === 0 || p.orden === ultimo ? 6 : 3.5,
      grosor: es ? 2 : 1.5,
      relleno: es ? C.gold : C.blanco,
      texto: texto(
        p.orden === 0
          ? tr("Salida: {nombre}", { nombre: p.nombre })
          : tr("Etapa {orden}: {nombre}", { orden: p.orden, nombre: p.nombre }),
      ),
    };
  });
  const burbujas = recuentos.flatMap(([etapa, n]) => {
    const fin = puntos.find((p) => p.orden === etapa);
    const ini = puntos.find((p) => p.orden === etapa - 1) ?? fin;
    if (!fin || !ini) return [];
    const cuantos = n >= 50 ? "50+" : String(n);
    return [
      {
        ll: [(ini.lat + fin.lat) / 2, (ini.lon + fin.lon) / 2],
        n: cuantos,
        texto: texto(tr("Etapa {orden}: {n} peregrinos hoy", { orden: etapa, n: cuantos })),
      },
    ];
  });
  const datos = {
    marcas,
    burbujas,
    teselas,
    atribucion,
    linea: C.sky,
    oro: C.gold,
    sobreOro: C.onGold,
    aqui: texto(tr("Estás aquí")),
  };
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: ${origenTeselas(teselas)}">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>${LEAFLET_CSS}
html,body,#m{margin:0;height:100%;background:${C.cardSoft}}
.n{width:max-content;min-width:30px;height:30px;padding:0 6px;box-sizing:border-box;border-radius:15px;background:${C.coral};color:${C.blanco};border:3px solid ${C.blanco};font:700 13px/24px system-ui,sans-serif;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.25)}</style>
</head><body><div id="m"></div><script>${LEAFLET_JS}</script><script>
(function(){
var d=${json(datos)};
var m=L.map("m",{zoomSnap:.25});
var linea=L.polyline(d.marcas.map(function(p){return p.ll}),{color:d.linea,weight:4,opacity:.85}).addTo(m);
d.marcas.forEach(function(p){
L.circleMarker(p.ll,{radius:p.radio,color:d.linea,weight:p.grosor,fillColor:p.relleno,fillOpacity:1}).bindTooltip(p.texto).addTo(m)});
d.burbujas.forEach(function(b){
L.marker(b.ll,{icon:L.divIcon({className:"",html:'<div class="n">'+b.n+"</div>",iconSize:[30,30],iconAnchor:[15,15]}),keyboard:false}).bindTooltip(b.texto).addTo(m)});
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
