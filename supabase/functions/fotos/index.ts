// Edge Function "fotos": URLs firmadas y de vida corta para las fotos de otros
// peregrinos ({ ids }), de los grupos ({ grupos }) y todas las de varias personas
// ({ galerias: ids }).
//
// Por qué existe: nadie puede leer ni firmar fotos ajenas directamente en
// Storage (ver migración 20261128150000). Esta función:
//   1. Pregunta a la base de datos, CON LOS PERMISOS DE QUIEN LLAMA, qué fotos
//      puede ver (fotos_visibles, fotos_grupos_visibles y galerias_visibles: perfiles visibles,
//      sin bloqueos, grupos de los que es miembro, etc.).
//   2. Solo para esas, firma URLs que caducan en 10 minutos.
// La clave de servicio la inyecta Supabase en el servidor; nunca sale de aquí.
import { createClient } from "npm:@supabase/supabase-js@2";

const VIDA_URL = 10 * 60;
const MAX_IDS = 50;
/** 50 UUID en JSON caben de sobra en 4 KB: más es abuso. */
const MAX_BYTES = 4096;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// CORS: la autenticación va en cabeceras (no cookies), así que el origen no
// da acceso a nada. Aceptamos las cabeceras que declare el navegador: el
// cliente de Supabase añade algunas propias que cambian entre versiones.
// Se crean en cada petición: una variable global compartida la pisarían
// peticiones simultáneas.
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

/**
 * Claves del proyecto. Supabase las expone con nombres distintos según la
 * versión: las clásicas (SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY) o las
 * nuevas en JSON (SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS).
 */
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
  const codigo = (detalle as { code?: string; status?: number } | undefined) ?? {};
  console.error(JSON.stringify({ funcion: "fotos", paso, codigo: codigo.code ?? codigo.status ?? null }));
}

Deno.serve(async (req) => {
  const cabeceras = cabecerasCors(req);
  const responder = (cuerpo: unknown, estado = 200) =>
    new Response(JSON.stringify(cuerpo), { status: estado, headers: cabeceras });
  if (req.method === "OPTIONS") return new Response(null, { headers: cabeceras });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);

  const autorizacion = req.headers.get("Authorization");
  if (!autorizacion) return responder({ error: "Sin sesión" }, 401);

  let ids: string[];
  let grupos: number[];
  let galerias: string[];
  try {
    const texto = await req.text();
    if (texto.length > MAX_BYTES) return responder({ error: "Petición demasiado grande" }, 413);
    const cuerpo = JSON.parse(texto);
    const pedidos = cuerpo?.ids ?? [];
    const pedidosGrupos = cuerpo?.grupos ?? [];
    const pedidasGalerias = cuerpo?.galerias ?? [];
    if (
      (cuerpo?.ids === undefined && cuerpo?.grupos === undefined && cuerpo?.galerias === undefined) ||
      !Array.isArray(pedidasGalerias) || pedidasGalerias.length > MAX_IDS ||
      !Array.isArray(pedidos) || pedidos.length > MAX_IDS ||
      !Array.isArray(pedidosGrupos) || pedidosGrupos.length > MAX_IDS
    ) {
      return responder({ error: "Petición no válida" }, 400);
    }
    ids = pedidos.filter((x: unknown) => typeof x === "string" && UUID.test(x));
    galerias = pedidasGalerias.filter((x: unknown) => typeof x === "string" && UUID.test(x));
    grupos = pedidosGrupos.filter((x: unknown) => Number.isSafeInteger(x) && (x as number) > 0);
  } catch {
    return responder({ error: "Petición no válida" }, 400);
  }
  if (ids.length === 0 && grupos.length === 0 && galerias.length === 0) return responder({ fotos: {}, grupos: {}, galerias: {} });
  ids = [...new Set(ids)];
  grupos = [...new Set(grupos)];
  galerias = [...new Set(galerias)];

  const url = Deno.env.get("SUPABASE_URL");
  const publica = clave("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEYS");
  const secreta = clave("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS");
  if (!url || !publica || !secreta) {
    registrar("configuracion");
    return responder({ error: "Servicio no disponible" }, 503);
  }

  // Cliente con la sesión de quien llama: la RLS y fotos_visibles deciden.
  const comoUsuario = createClient(url, publica, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  });
  type Fila = { id: string | number; foto_path: string };
  type FilaGaleria = { id: string; orden: number; foto_path: string };
  const nada = { data: [] as Fila[], error: null };
  const [personas, deGrupo, deGaleria] = await Promise.all([
    ids.length ? comoUsuario.rpc("fotos_visibles", { p_ids: ids }) : nada,
    grupos.length ? comoUsuario.rpc("fotos_grupos_visibles", { p_ids: grupos }) : nada,
    galerias.length ? comoUsuario.rpc("galerias_visibles", { p_ids: galerias }) : { data: [] as FilaGaleria[], error: null },
  ]);
  // Si fallan solo las de más, se siguen dando las principales.
  if (deGaleria.error) registrar("galerias_visibles", deGaleria.error);
  if (personas.error || deGrupo.error) {
    registrar(personas.error ? "fotos_visibles" : "fotos_grupos_visibles", personas.error ?? deGrupo.error);
    return responder({ error: "No autorizado" }, 403);
  }
  const filas = [
    ...((personas.data ?? []) as Fila[]).map((f) => ({ ...f, orden: 0, de: "fotos" as const })),
    ...((deGrupo.data ?? []) as Fila[]).map((f) => ({ ...f, orden: 0, de: "grupos" as const })),
    ...((deGaleria.data ?? []) as FilaGaleria[]).map((f) => ({ ...f, de: "galerias" as const })),
  ];
  if (!filas.length) return responder({ fotos: {}, grupos: {}, galerias: {} });

  // Solo ahora, y solo para lo permitido, se firma con la clave de servicio.
  const admin = createClient(url, secreta, {
    auth: { persistSession: false },
  });
  const { data: firmadas, error: errorFirma } = await admin.storage
    .from("fotos")
    .createSignedUrls(filas.map((f) => f.foto_path), VIDA_URL);
  if (errorFirma || !firmadas) {
    registrar("firmar", errorFirma);
    return responder({ error: "No se han podido preparar las fotos" }, 500);
  }

  // Solo devolvemos la ruta firmada (/storage/v1/object/sign/...?token=...):
  // dentro del servidor la URL base es interna y el navegador no la alcanza.
  // La app le antepone la dirección pública de Supabase que ya conoce.
  const salida = {
    fotos: {} as Record<string, string>,
    grupos: {} as Record<string, string>,
    galerias: {} as Record<string, Record<number, string>>,
  };
  filas.forEach((f, i) => {
    const firmada = firmadas[i];
    if (!firmada?.signedUrl || firmada.error) return;
    const u = new URL(firmada.signedUrl);
    const ruta = u.pathname + u.search;
    if (f.de === "galerias") (salida.galerias[f.id] ??= {})[f.orden] = ruta;
    else salida[f.de][f.id] = ruta;
  });
  return responder({ ...salida, caducan_en: VIDA_URL });
});
