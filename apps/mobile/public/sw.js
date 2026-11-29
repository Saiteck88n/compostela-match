// Service worker de Compostela Match: SOLO avisos push.
// No guarda nada en caché ni intercepta peticiones (así un despliegue nuevo
// se ve al momento).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const rutaPropia = (u) =>
  typeof u === "string" && u.startsWith("/") && !u.startsWith("//") && !u.startsWith("/\\");

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = {};
  }
  const titulo = typeof d.titulo === "string" ? d.titulo : "Compostela Match";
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
  if (url.origin !== self.location.origin) url = new URL("/", self.location.origin);
  const destino = url.href;
  e.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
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
