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
const funciones = new Set(readFileSync("funciones.txt", "utf8").split("\n").filter(Boolean));
// Borraría la cuenta a mitad del análisis.
funciones.delete("borrar_mi_cuenta");
const tablas = new Set(["bloqueos", "caminos_hechos", "consentimientos", "denuncias", "derechos", "interacciones", "perfil_fotos", "perfiles", "sellos"]);
api.host = new URL(url).host;
api.basePath = "/rest/v1";
api.schemes = ["http"];
for (const ruta of Object.keys(api.paths)) {
  const nombre = ruta.replace(/^\/(rpc\/)?/, "");
  if (!(ruta.startsWith("/rpc/") ? funciones : tablas).has(nombre)) delete api.paths[ruta];
  // Con GET y POST se ataca lo mismo dos veces.
  else if (ruta.startsWith("/rpc/")) delete api.paths[ruta].get;
}
// Ejemplos válidos: así el ataque llega hasta dentro de las funciones.
const texto = JSON.stringify(api, (_, v) =>
  v && typeof v === "object" && v.format === "uuid" ? { ...v, example: otra.id, default: otra.id } : v);
writeFileSync("informes/api.json", texto);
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
