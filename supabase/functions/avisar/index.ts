// Edge Function "avisar": notificaciones push (Web Push) de lo que pasa en la app.
//
// La app la llama, con la sesión de quien actúa, justo después de enviar un
// mensaje, pedir plaza en un grupo, aceptar a alguien, conectar, elegir a
// alguien o marcar «Hoy estoy en…» (estos dos, sin nombres). La función:
//   1. Saca el usuario de la sesión (nunca se fía de un id que venga en el cuerpo).
//   2. Pide a la base de datos (preparar_aviso) que compruebe que el hecho es
//      real, reciente y de ese usuario, y que aplique bloqueos, preferencias,
//      el límite por hora y la regla de no repetir.
//   3. Manda el aviso cifrado a cada dispositivo. El texto no incluye el
//      contenido del mensaje: solo «Mensaje nuevo de X».
// Con «denuncia» y «reclamacion» avisa a quienes moderan, por notificación y por correo, sin
// decir de quién ni sobre quién (preparar_aviso_denuncia, preparar_aviso_reclamacion).
// La clave de servicio y la clave VAPID privada viven solo en el servidor.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { correoModeracion, type Novedad } from "./correo.ts";
import { textoAviso, type TipoAviso } from "./textos.ts";

const MAX_BYTES = 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIPOS: TipoAviso[] = ["mensaje", "mensaje_grupo", "solicitud", "aceptado", "conexion", "etapa", "globo"];
/** Para quienes moderan. */
const NOVEDADES: Novedad[] = ["denuncia", "reclamacion"];
const esNovedad = (x: string): x is Novedad => (NOVEDADES as string[]).includes(x);
/** Avisos en los que quien llama no debe saber si se ha enviado algo. */
const ANONIMOS = ["etapa", "globo", "denuncia", "reclamacion"];

/** Solo servicios de push de los navegadores (igual que el check de la tabla). */
const SERVICIO_PUSH =
  /^https:\/\/(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)\//;

function cabecerasCors(req: Request): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      req.headers.get("Access-Control-Request-Headers") ??
      "authorization, apikey, content-type, x-client-info",
    "Access-Control-Max-Age": "600",
  };
}

/** Claves del proyecto (nombres clásicos o nuevos según la versión de Supabase). */
function clave(clasica: string, nueva: string): string | undefined {
  const directa = Deno.env.get(clasica);
  if (directa) return directa;
  const json = Deno.env.get(nueva);
  if (!json) return undefined;
  try {
    const mapa = JSON.parse(json) as Record<string, string>;
    return mapa.default ?? Object.values(mapa)[0];
  } catch {
    return undefined;
  }
}

/** Registro sin datos personales: solo qué paso falló. */
function registrar(paso: string, detalle?: unknown) {
  const codigo = (detalle as { code?: string; statusCode?: number; status?: number } | undefined) ?? {};
  console.error(JSON.stringify({
    funcion: "avisar",
    paso,
    codigo: codigo.code ?? codigo.statusCode ?? codigo.status ?? null,
  }));
}


type Dispositivo = { endpoint: string; p256dh: string; auth: string };
type Destino = Dispositivo & {
  idioma: string;
  de_id: string | null;
  de_nombre: string | null;
  grupo_nombre: string | null;
  grupo_id: number | null;
};

Deno.serve(async (req) => {
  const cabeceras = cabecerasCors(req);
  const responder = (cuerpo: unknown, estado = 200) =>
    new Response(JSON.stringify(cuerpo), { status: estado, headers: cabeceras });
  if (req.method === "OPTIONS") return new Response(null, { headers: cabeceras });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);

  const autorizacion = req.headers.get("Authorization");
  if (!autorizacion) return responder({ error: "Sin sesión" }, 401);

  let tipo: TipoAviso | Novedad;
  let ref: number | null = null;
  let otro: string | null = null;
  // No dicen quién es, y quien llama no debe poder saber si se ha enviado algo.
  let anonimo = false;
  try {
    const texto = await req.text();
    if (texto.length > MAX_BYTES) return responder({ error: "Petición demasiado grande" }, 413);
    const cuerpo = JSON.parse(texto);
    if (!NOVEDADES.includes(cuerpo?.tipo) && !TIPOS.includes(cuerpo?.tipo)) return responder({ error: "Petición no válida" }, 400);
    tipo = cuerpo.tipo;
    anonimo = ANONIMOS.includes(tipo);
    if (cuerpo.ref !== undefined) {
      if (!Number.isSafeInteger(cuerpo.ref) || cuerpo.ref <= 0) return responder({ error: "Petición no válida" }, 400);
      ref = cuerpo.ref;
    }
    if (cuerpo.otro !== undefined) {
      if (typeof cuerpo.otro !== "string" || !UUID.test(cuerpo.otro)) return responder({ error: "Petición no válida" }, 400);
      otro = cuerpo.otro;
    }
  } catch {
    return responder({ error: "Petición no válida" }, 400);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const publica = clave("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEYS");
  const secreta = clave("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS");
  const vapidPublica = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivada = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidSujeto = Deno.env.get("VAPID_SUBJECT");
  if (!url || !publica || !secreta) {
    registrar("configuracion");
    return responder({ error: "Servicio no disponible" }, 503);
  }
  // Sin claves VAPID los avisos están apagados: no es un error de quien llama.
  // Los anónimos responden igual que siempre (ver abajo): la app y quien
  // mire la red no deben poder distinguir un caso del otro.
  // Las denuncias siguen: también van por correo.
  const conPush = Boolean(vapidPublica && vapidPrivada && vapidSujeto);
  if (!conPush && !esNovedad(tipo)) {
    return responder(anonimo ? { ok: true } : { enviados: 0 });
  }

  // Quién llama, según su sesión.
  const comoUsuario = createClient(url, publica, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  });
  const { data: sesion, error: errorSesion } = await comoUsuario.auth.getUser();
  if (errorSesion || !sesion?.user) return responder({ error: "Sin sesión" }, 401);

  const userId = sesion.user.id;
  const admin = createClient(url, secreta, { auth: { persistSession: false } });

  /** Manda cada carga a su dispositivo y olvida los caducados. Devuelve cuántas han salido. */
  async function enviarPush(envios: { a: Dispositivo; carga: string; urgente?: boolean }[]): Promise<number> {
    if (!conPush || envios.length === 0) return 0;
    webpush.setVapidDetails(vapidSujeto!, vapidPublica!, vapidPrivada!);
    const caducados: string[] = [];
    let enviados = 0;
    await Promise.all(envios.filter((x) => SERVICIO_PUSH.test(x.a.endpoint)).map(async ({ a, carga, urgente }) => {
      try {
        await webpush.sendNotification(
          { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
          carga,
          { TTL: 60 * 60 * 12, urgency: urgente ? "high" : "normal", timeout: 10_000 },
        );
        enviados++;
      } catch (e) {
        const estado = (e as { statusCode?: number }).statusCode;
        if (estado === 404 || estado === 410) caducados.push(a.endpoint);
        else registrar("enviar", e);
      }
    }));
    if (caducados.length) {
      const { error: errorOlvidar } = await admin.rpc("olvidar_avisos_push", { p_endpoints: caducados });
      if (errorOlvidar) registrar("olvidar", errorOlvidar);
    }
    return enviados;
  }

  async function procesarNovedad(que: Novedad): Promise<number> {
    const { data, error } = await admin.rpc(`preparar_aviso_${que}`, { p_de: userId });
    if (error) {
      registrar(`preparar_aviso_${que}`, error);
      return -1;
    }
    if (!data) return 0;
    const d = data as { denuncias?: number[]; correos: string[]; dispositivos: Dispositivo[] };
    const carga = JSON.stringify({
      titulo: que === "denuncia" ? "Denuncia por revisar" : "Reclamación por revisar",
      cuerpo: que === "denuncia" ? "Hay una denuncia nueva. Ábrela en Moderación." : "Alguien ha reclamado. Ábrela en Moderación.",
      url: "/moderacion",
      etiqueta: que,
    });
    // Si uno de los dos caminos falla, el otro sigue.
    const [porPush, porCorreo] = (await Promise.allSettled([
      enviarPush(d.dispositivos.map((a) => ({ a, carga, urgente: true }))),
      correoModeracion(que, d.correos, (e) => registrar("correo", e)),
    ])).map((r) => {
      if (r.status === "fulfilled") return r.value;
      registrar(que, r.reason);
      return 0;
    });
    // Si no ha salido nada, que la siguiente lo vuelva a intentar.
    if (porPush + porCorreo === 0 && d.denuncias) {
      const { error: errorDeshacer } = await admin.rpc("deshacer_aviso_denuncia", { p_denuncias: d.denuncias });
      if (errorDeshacer) registrar("deshacer", errorDeshacer);
    }
    return porPush + porCorreo;
  }

  async function procesar(): Promise<number> {
    if (esNovedad(tipo)) return procesarNovedad(tipo);
    const clase = tipo;
    const { data, error } = await admin.rpc("preparar_aviso", {
      p_de: userId,
      p_tipo: tipo,
      p_ref: ref,
      p_otro: otro,
    });
    if (error) {
      registrar("preparar_aviso", error);
      return -1;
    }
    const destinos = (data ?? []) as Destino[];
    return enviarPush(destinos.map((d) => {
      const { titulo, cuerpo } = textoAviso(clase, d.idioma, d.de_nombre ?? "", d.grupo_nombre ?? "");
      const ruta = tipo === "mensaje" || tipo === "conexion" ? `/chat/${d.de_id}`
        : tipo === "etapa" ? "/mapa"
        : tipo === "globo" ? "/descubre"
        : d.grupo_id ? `/grupo/${d.grupo_id}` : "/grupos";
      // En los avisos anónimos la etiqueta no lleva a nadie (y sustituye al anterior).
      const etiqueta = anonimo ? tipo : `${tipo}:${d.grupo_id ?? d.de_nombre ?? ""}`;
      return { a: d, carga: JSON.stringify({ titulo, cuerpo, url: ruta, etiqueta }) };
    }));
  }

  // Avisos anónimos: la respuesta es siempre la misma y se envían en segundo
  // plano, para que ni el número ni el tiempo digan cuánta gente hay o si
  // la persona elegida te descartó.
  if (anonimo) {
    const tarea = procesar().catch((e) => {
      registrar(tipo, e);
      return 0;
    });
    const rt = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
    if (rt) rt.waitUntil(tarea);
    else await tarea;
    return responder({ ok: true });
  }

  const enviados = await procesar();
  if (enviados < 0) return responder({ error: "No se ha podido avisar" }, 500);
  // Sin el número: diría cuántos miembros tienen avisos y no te han bloqueado.
  return responder({ ok: true });
});
