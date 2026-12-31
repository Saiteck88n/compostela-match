// Capturas «en crudo» de la app para Google Play. La app es la real; el
// servidor está simulado aquí mismo: toda la gente, los grupos, los mensajes y
// el tiempo son INVENTADOS. No se conecta a la base de datos de Yagora.
//
// Desde e2e/ (ver LEEME.md):
//   node ../docs/lanzamiento/google-play/capturar.mjs <carpeta de salida> es|en
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const [salida, idioma = "es"] = process.argv.slice(2);
const en = idioma === "en";
const T = (es, ing) => (en ? ing : es);
const APP = "http://127.0.0.1:8091";
const SERVIDOR = "https://yagora-ejemplo.test";
mkdirSync(salida, { recursive: true });

// Un día de mayo cualquiera: el quinto del viaje.
const AHORA = new Date("2027-05-14T17:40:00+02:00");
const hace = (min) => new Date(AHORA.getTime() - min * 60e3).toISOString();
const YO = "00000000-0000-4000-8000-000000000001";
const uid = (n) => `00000000-0000-4000-8000-0000000000${n}`;

const perfil = {
  id: YO, usuario: "Alex", edad: 33, fecha_nacimiento: "1994-01-20", genero: "sin-decir", foto_path: null,
  descripcion: T("Salgo temprano y me gusta parar a comer donde huela bien.", "I set off early and stop to eat wherever it smells good."),
  idiomas: ["es", "en"], origen: "", modo: "pie", ritmo: "moderado", dias: 34, fecha_inicio: "2027-05-10",
  ruta_id: "frances", etapa: 1, alojamiento: "albergue", motivo: "desconectar", sociabilidad: "equilibrio",
  madrugar: "normal", noche: "cana", paradas: ["comer"], busca: "ambos", visible: true, confirmar_lectura: true,
  aviso_mensajes: true, aviso_grupos: true, aviso_conexiones: true, aviso_actividad: true, solo_mujeres: false,
};

const persona = (n, usuario, edad_tramo, descripcion, extra = {}) => ({
  id: uid(n), usuario, edad_tramo, descripcion, idiomas: ["es", "en"], modo: "pie", ritmo: "moderado", ruta_id: "frances",
  semana_inicio: "2027-05-10", paradas: ["comer"], busca: "ambos", semanas_coincidencia: 4, idiomas_comunes: ["es", "en"],
  puntuacion: 90, es_bot: false, ...extra,
});
const gente = [
  persona(14, "Nora", "26-35", T("Mi primer Camino. Madrugo, camino sin prisa y siempre encuentro la mejor tortilla del pueblo.", "My first Camino. Early starts, no rush, and I always find the best tortilla in town.")),
  persona(12, "Marco", "36-45", T("Me gusta caminar por la mañana y charlar por la tarde.", "I like to walk in the morning and chat in the afternoon."), { idiomas: ["it", "en"], idiomas_comunes: ["en"] }),
  persona(13, "Sofía", "26-35", T("Foto en cada mirador, café en cada pueblo.", "A photo at every viewpoint, a coffee in every village.")),
];
const miembros = [{ id: YO, usuario: "Alex", organiza: false }, { id: uid(11), usuario: "Elena", organiza: true }, { id: uid(12), usuario: "Marco", organiza: false }, { id: uid(13), usuario: "Sofía", organiza: false }];
const miGrupo = {
  id: 1, nombre: T("Sin prisa a Santiago", "Slow to Santiago"), descripcion: T("Salimos temprano y comemos juntos.", "Early starts and lunch together."), modo: "pie", ritmo: "moderado",
  ruta_id: "frances", fecha_inicio: "2027-05-10", plazas: 6, ocupadas: 4, estado: "miembro", soy_creador: false, vigente: true,
  solicitudes: 0, sin_leer: 0, miembros, enlace_whatsapp: null,
};
const grupo = (id, nombre, descripcion, ocupadas, plazas, extra = {}) => ({
  id, nombre, descripcion, modo: "pie", ritmo: "moderado", ruta_id: "frances", semana_inicio: "2027-05-10", plazas, ocupadas,
  semanas_coincidencia: 4, puntuacion: 90, ...extra,
});
const mg = (id, n, autor, es, ing, min) => ({ id, mio: n === 1, autor_id: n === 1 ? YO : uid(n), autor, texto: T(es, ing), creado_en: hace(min) });
const quedada = {
  id: 1, mia: false, creador: "Elena", lugar: T("Plaza de los Fueros, Estella", "Plaza de los Fueros, Estella"), cuando: "2027-05-14T20:00:00+02:00",
  nota: T("Cenamos algo juntos", "Dinner together"), mi_respuesta: true, van: ["Elena", "Alex", "Sofía"], no_pueden: 0,
};

const RPC = {
  mi_etapa_hoy: 5,
  peregrinos_hoy_por_etapa: [{ etapa: 4, cuantos: 3 }, { etapa: 5, cuantos: 5 }, { etapa: 6, cuantos: 4 }],
  descubrir_perfiles: gente,
  recuento_ruta: [{ en_ruta: 20, coinciden: 10 }],
  mis_conexiones: gente.slice(1).map((g, i) => ({ ...g, edad: 31 + i * 7, fecha_inicio: "2027-05-10", dias: 33, conectados_desde: hace(5000), etapa_hoy: 5 })),
  mis_grupos: [miGrupo],
  descubrir_grupos: [
    grupo(2, T("Café y a caminar", "Coffee, then walk"), T("Salimos con el desayuno hecho y paramos a comer sin mirar el reloj.", "We set off after breakfast and never rush lunch."), 3, 5),
    grupo(3, T("Rumbo a la Meseta", "Meseta bound"), T("Etapas tranquilas y charla por la tarde.", "Easy stages and a chat in the evening."), 2, 6, { ritmo: "tranquilo" }),
  ],
  conversacion_grupo: [
    mg(6, 13, "Sofía", "Apuntadme. Llego en media hora.", "Count me in. I'll be there in half an hour.", 6),
    mg(5, 1, "Alex", "¡Voy! ¿Reservo mesa para cuatro?", "I'm in! Shall I book a table for four?", 12),
    mg(4, 11, "Elena", "Ya estoy en Estella. ¿Cenamos juntos esta noche?", "I'm in Estella already. Dinner together tonight?", 20),
  ],
  quedadas_de: [quedada],
  mis_quedadas: [{ id: 1, lugar: quedada.lugar, cuando: quedada.cuando, con_id: null, con: null, grupo_id: 1, grupo: miGrupo.nombre }],
  ultimos_mensajes: [], sin_leer: [], respuestas_sin_ver: [], solicitudes_chat: [], soy_moderador: false,
};
const TABLAS = { perfiles: perfil, sellos: [1, 2, 3, 4, 5].map((etapa) => ({ etapa })) };
const horas = Array.from({ length: 24 }, (_, h) => ({
  time: new Date(Date.UTC(2027, 4, 14, h)).toISOString(),
  data: { instant: { details: { air_temperature: 11 + 10 * Math.sin((Math.PI * Math.max(0, h - 5)) / 18) } }, next_1_hours: { summary: { symbol_code: "fair_day" }, details: { probability_of_precipitation: 5 } } },
}));

const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const caduca = Math.floor(AHORA.getTime() / 1000) + 86400 * 30;
const usuario = { id: YO, aud: "authenticated", role: "authenticated", email: "alex@example.com", app_metadata: {}, user_metadata: {}, created_at: hace(9e4) };
const sesion = {
  access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: YO, role: "authenticated", exp: caduca })}.${b64("ejemplo")}`,
  refresh_token: "ejemplo", token_type: "bearer", expires_in: 86400 * 30, expires_at: caduca, user: usuario,
};

const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({
  viewport: { width: 400, height: 720 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true,
  locale: T("es-ES", "en-GB"), timezoneId: "Europe/Madrid", serviceWorkers: "block",
});
await ctx.addInitScript((s) => localStorage.setItem("sb-yagora-ejemplo-auth-token", s), JSON.stringify(sesion));
await ctx.route("https://api.met.no/**", (r) => r.fulfill({ json: { properties: { timeseries: horas } }, headers: cors }));
const sinSimular = new Set();
await ctx.route(`${SERVIDOR}/**`, (r) => {
  const req = r.request();
  if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
  const ruta = new URL(req.url()).pathname;
  const responder = (json) => r.fulfill({ json, headers: cors });
  if (ruta.startsWith("/auth/v1/user")) return responder(usuario);
  if (ruta.startsWith("/functions/v1/fotos")) return responder({ fotos: {} });
  const rpc = ruta.match(/^\/rest\/v1\/rpc\/(\w+)/)?.[1];
  if (rpc && rpc in RPC) return responder(RPC[rpc]);
  const tabla = ruta.match(/^\/rest\/v1\/(\w+)/)?.[1];
  if (tabla in TABLAS) return responder(TABLAS[tabla]);
  sinSimular.add(ruta);
  return responder(rpc ? null : []);
});

const p = await ctx.newPage();
p.setDefaultTimeout(12_000);
await p.clock.install({ time: AHORA });
async function captura(nombre, ruta, antes) {
  await p.goto(APP + ruta);
  await p.waitForTimeout(2200);
  if (antes) { await antes(); await p.waitForTimeout(2000); }
  await p.screenshot({ path: join(salida, `${nombre}.png`) });
  console.log(idioma, nombre, p.url());
}
const subir = (texto) => () => p.getByText(texto, { exact: true }).filter({ visible: true }).first().evaluate((e) => {
  e.scrollIntoView({ block: "start" });
  // Aire por encima del título.
  let c = e.parentElement;
  while (c && c.scrollHeight <= c.clientHeight + 1) c = c.parentElement;
  c?.scrollBy(0, -20);
});

// El aviso de activar notificaciones sale una vez y taparía la primera captura.
await captura("1-personas", "/descubre", () => p.getByText(T("Ahora no", "Not now"), { exact: true }).click({ timeout: 4000 }));
await captura("2-chat", "/grupo/1");
await captura("3-hoy", "/hoy");
await captura("4-grupos", "/descubre?ver=grupos");
await captura("5-etapas", "/ruta", subir(T("Las 33 etapas", "The 33 stages")));
await captura("6-credencial", "/hoy", subir(T("Tu credencial", "Your credential")));
if (sinSimular.size) console.log("Sin simular:", [...sinSimular].join(", "));
await b.close();
