// Service worker de Yagora: avisos push y, si la persona lo activa
// (Premium «Modo sin conexión»), una copia de la app para abrirla sin red.
// Sin el modo activado no guarda nada ni intercepta peticiones. Con él, la
// página siempre se pide primero a la red (un despliegue nuevo se ve al
// momento) y solo si no hay red se usa la copia. Nunca guarda llamadas al
// servidor de datos ni nada de otro dominio.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const CACHE = "compostela-sin-conexion-v1";
/** Ficheros de la app que se pueden guardar (los de /_expo/static llevan huella: no cambian). */
const guardable = (u) =>
  u.origin === self.location.origin &&
  (u.pathname === "/" ||
    u.pathname === "/index.html" ||
    u.pathname === "/manifest.webmanifest" ||
    /^\/icono-\d+\.png$/.test(u.pathname) ||
    u.pathname === "/favicon.ico" ||
    u.pathname.startsWith("/_expo/static/") ||
    u.pathname.startsWith("/assets/"));
const inmutable = (u) => u.pathname.startsWith("/_expo/static/");
const tipo = (r) => (r.headers.get("content-type") || "").toLowerCase();
/**
 * ¿Se puede guardar esta respuesta? Solo respuestas propias, sin redirección,
 * que no pidan no guardarse; la página «/» tiene que ser HTML y el resto NO
 * (si el hosting devuelve index.html para un fichero que no existe, no se
 * guarda como si fuera el código).
 */
function respuestaGuardable(r, esPagina) {
  if (!r || !r.ok || r.type !== "basic" || r.redirected) return false;
  if (/no-store/i.test(r.headers.get("cache-control") || "")) return false;
  return esPagina
    ? tipo(r).startsWith("text/html")
    : !tipo(r).startsWith("text/html");
}
/** Marca de «modo activo» (se puede borrar sin carreras con caches.open). */
const MARCA = "/__compostela_sin_conexion__";
async function activo() {
  if (!(await caches.has(CACHE))) return null;
  const cache = await caches.open(CACHE);
  return (await cache.match(MARCA)) ? cache : null;
}

self.addEventListener("message", (e) => {
  // Solo manda la propia app.
  if (e.origin !== self.location.origin) return;
  const d = e.data || {};
  const puerto = e.ports && e.ports[0];
  const responder = (r) => puerto && puerto.postMessage(r);
  if (d.tipo === "guardar" && Array.isArray(d.urls)) {
    e.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE);
        let n = 0;
        let fallos = 0;
        const vistas = new Set();
        // Lista completa de la versión publicada (la genera el despliegue).
        let todos = [];
        try {
          const r = await fetch("/sin-conexion.json", { cache: "no-store" });
          const lista = r.ok && tipo(r).includes("json") ? await r.json() : [];
          if (Array.isArray(lista))
            todos = lista.filter((x) => typeof x === "string");
        } catch {
          /* sin lista: solo lo que ha cargado la página */
        }
        const urls = [...new Set(["/", ...todos, ...d.urls])].slice(0, 400);
        for (const bruta of urls) {
          let u;
          try {
            u = new URL(bruta, self.location.origin);
          } catch {
            continue;
          }
          if (!guardable(u)) continue;
          try {
            const esPagina = u.pathname === "/" || u.pathname === "/index.html";
            const clave0 = esPagina
              ? "/"
              : new URL(u.pathname, self.location.origin).href;
            // El código con huella no cambia: si ya está, no se vuelve a bajar.
            if (!esPagina && inmutable(u) && (await cache.match(clave0))) {
              vistas.add(clave0);
              n++;
              continue;
            }
            const r = await fetch(esPagina ? "/" : u.pathname, {
              cache: "reload",
            });
            if (respuestaGuardable(r, esPagina)) {
              const clave = esPagina
                ? "/"
                : new URL(u.pathname, self.location.origin).href;
              await cache.put(clave, r);
              vistas.add(clave);
              n++;
            } else fallos++;
          } catch {
            fallos++; /* sin red: se guarda lo que se pueda */
          }
        }
        if (vistas.has("/")) {
          await cache.put(MARCA, new Response("1"));
          // Fuera el código de versiones anteriores, solo si se ha bajado
          // la versión completa (si falló algo, se conserva lo que había).
          if (todos.length && !fallos)
            for (const req of await cache.keys()) {
              const u = new URL(req.url);
              if (inmutable(u) && !vistas.has(u.href)) await cache.delete(req);
            }
        }
        responder({ ok: vistas.has("/"), n });
      })(),
    );
  } else if (d.tipo === "borrar") {
    e.waitUntil(caches.delete(CACHE).then(() => responder({ ok: true })));
  } else if (d.tipo === "estado") {
    e.waitUntil(
      (async () => {
        const cache = await activo();
        responder({ n: cache ? (await cache.keys()).length - 1 : 0 });
      })(),
    );
  }
});

/** La red, pero sin esperar más de `ms` (en la montaña la cobertura va y viene). */
function redConLimite(req, ms) {
  return new Promise((ok, mal) => {
    const t = setTimeout(() => mal(new Error("lento")), ms);
    fetch(req).then(
      (r) => {
        clearTimeout(t);
        ok(r);
      },
      (err) => {
        clearTimeout(t);
        mal(err);
      },
    );
  });
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  const navegacion = req.mode === "navigate";
  if (!navegacion && !guardable(u)) return;
  e.respondWith(
    (async () => {
      // Sin el modo activado (no hay copia), como si no existiera el worker.
      const cache = await activo();
      if (!cache) return fetch(req);
      if (inmutable(u)) {
        const guardada = await cache.match(req);
        if (guardada) return guardada;
      }
      try {
        const r = await redConLimite(req, navegacion ? 6000 : 15000);
        // Las páginas no se guardan al navegar (solo «/» al activar el modo);
        // el código nuevo, sí, para que la copia siga al día tras un despliegue.
        if (!navegacion && respuestaGuardable(r, false)) {
          const copia = r.clone();
          e.waitUntil(cache.put(req, copia).catch(() => {}));
        }
        return r;
      } catch (err) {
        const guardada = await cache.match(navegacion ? "/" : req);
        if (guardada) return guardada;
        throw err;
      }
    })(),
  );
});

const rutaPropia = (u) =>
  typeof u === "string" &&
  u.startsWith("/") &&
  !u.startsWith("//") &&
  !u.startsWith("/\\");

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = {};
  }
  const titulo = typeof d.titulo === "string" ? d.titulo : "Yagora";
  e.waitUntil(
    self.registration.showNotification(titulo, {
      body: typeof d.cuerpo === "string" ? d.cuerpo : "",
      icon: "/icono-192.png",
      badge: "/icono-192.png",
      tag: typeof d.etiqueta === "string" ? d.etiqueta : undefined,
      renotify: true,
      // Solo rutas de la propia app («/x», nunca «//otro.sitio»).
      data: { url: rutaPropia(d.url) ? d.url : "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  let url = new URL(e.notification.data?.url || "/", self.location.origin);
  if (url.origin !== self.location.origin)
    url = new URL("/", self.location.origin);
  const destino = url.href;
  e.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const v of ventanas) {
        if (new URL(v.url).origin === self.location.origin && "focus" in v) {
          await v.focus();
          if ("navigate" in v) await v.navigate(destino).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(destino);
    })(),
  );
});
