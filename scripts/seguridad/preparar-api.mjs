// Crea una cuenta normal en el Supabase local y deja en informes/ el mapa de la
// API (solo lo que alcanza esa cuenta) y las cabeceras de su sesión para ZAP.
import { readFileSync, writeFileSync } from "node:fs";

const e = JSON.parse(readFileSync("estado.json", "utf8"));
const url = e.API_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("Solo contra un Supabase local");
const publica = e.ANON_KEY ?? e.PUBLISHABLE_KEY;
const servicio = e.SERVICE_ROLE_KEY ?? e.SECRET_KEY;

async function pedir(ruta, clave, cuerpo, sesion = clave) {
  const r = await fetch(url + ruta, {
    method: cuerpo ? "POST" : "GET",
    headers: { apikey: clave, Authorization: `Bearer ${sesion}`, "Content-Type": "application/json" },
    body: cuerpo && JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${ruta}: ${r.status} ${texto}`);
  return texto ? JSON.parse(texto) : null;
}

async function cuenta(n) {
  const email = `zap${n}@test.local`;
  const password = crypto.randomUUID();
  const { id } = await pedir("/auth/v1/admin/users", servicio, { email, password, email_confirm: true });
  const { access_token: sesion } = await pedir("/auth/v1/token?grant_type=password", publica, { email, password });
  await pedir("/rest/v1/consentimientos", publica, { usuario_id: id, tipo: "terminos", version: "1", aceptado: true }, sesion);
  await pedir("/rest/v1/perfiles", publica, { id, usuario: `Zap${n}`, edad: 30, fecha_nacimiento: "1990-01-01", ruta_id: "frances", dias: 20 }, sesion);
  return { id, sesion };
}
const yo = await cuenta(1);
const otra = await cuenta(2);

const api = await pedir("/rest/v1/", servicio);
const lista = (fichero) => new Set(readFileSync(fichero, "utf8").split("\n").filter(Boolean));
const funciones = lista("funciones.txt");
const tablas = lista("tablas.txt");
// Borraría la cuenta a mitad del análisis.
funciones.delete("borrar_mi_cuenta");
api.host = new URL(url).host;
api.basePath = "/rest/v1";
api.schemes = ["http"];
for (const ruta of Object.keys(api.paths)) {
  const nombre = ruta.replace(/^\/(rpc\/)?/, "");
  if (!(ruta.startsWith("/rpc/") ? funciones : tablas).has(nombre)) delete api.paths[ruta];
  // Con GET y POST se ataca lo mismo dos veces.
  else if (ruta.startsWith("/rpc/")) delete api.paths[ruta].get;
}
// Valores válidos de cada tipo: así el ataque llega hasta dentro.
function ejemplo({ type, format = "", enum: opciones, items }) {
  if (opciones) return opciones[0];
  if (type === "array" || format.endsWith("[]")) return [ejemplo(items ?? { type: "string", format: format.replace("[]", "") })];
  if (format === "uuid") return otra.id;
  if (format === "date") return "2027-02-01";
  if (format.startsWith("timestamp")) return "2027-02-01T10:00:00Z";
  if (format.startsWith("json")) return {};
  if (type === "integer" || type === "number") return 1;
  if (type === "boolean") return true;
  return "hola";
}
const conEjemplo = (esquema) => ({
  ...esquema,
  example: Object.fromEntries(Object.entries(esquema.properties ?? {}).map(([n, p]) => [n, ejemplo(p)])),
});
for (const [n, d] of Object.entries(api.definitions)) api.definitions[n] = conEjemplo(d);
for (const [n, p] of Object.entries(api.parameters)) {
  if (!n.startsWith("rowFilter.")) continue;
  // El tipo de verdad está en la definición de la tabla, no en el filtro.
  const [, tabla, columna] = n.split(".");
  p.default = `eq.${ejemplo(api.definitions[tabla]?.properties?.[columna] ?? {})}`;
  p.type = "string";
  delete p.format;
}
// Sin select, order, limit…: con valores inventados la petición no es válida.
const SOBRAN = /\/(select|order|offset|limit|on_conflict|range|rangeUnit|prefer\w*|preferCount)$/i;
for (const metodos of Object.values(api.paths))
  for (const m of Object.values(metodos))
    if (m.parameters)
      m.parameters = m.parameters
        .filter((p) => !SOBRAN.test(p.$ref ?? "") && p.in !== "header")
        .map((p) => (p.in === "body" && p.schema?.properties ? { ...p, schema: conEjemplo(p.schema) } : p));
writeFileSync("informes/api.json", JSON.stringify(api));
const cabeceras = { apikey: publica, Authorization: `Bearer ${yo.sesion}` };
writeFileSync("informes/sesion.prop", Object.entries(cabeceras).flatMap(([n, v], i) => [
  `replacer.full_list(${i}).description=${n}`,
  `replacer.full_list(${i}).enabled=true`,
  `replacer.full_list(${i}).matchtype=REQ_HEADER`,
  `replacer.full_list(${i}).matchstr=${n}`,
  `replacer.full_list(${i}).regex=false`,
  `replacer.full_list(${i}).replacement=${v}`,
]).join("\n") + "\n");
console.log(`${Object.keys(api.paths).length} rutas para atacar`);
