import { expect, test } from "@playwright/test";
import { abrirAjuste, completarBienvenida, fechaDentroDe, irA, irASeccion, nacidoHace } from "./ayudas";

// Modo local: sin servidor, el perfil vive en el dispositivo.

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("un usuario nuevo empieza en la bienvenida", async ({ page }) => {
  await expect(page).toHaveURL(/\/bienvenida$/);
  await expect(page.getByText("Paso 1 de 4")).toBeVisible();
  await expect(page.getByText("Falta una foto, un nombre de usuario y tu fecha de nacimiento.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Siguiente" })).toBeDisabled();
});

test("no deja avanzar con datos inválidos", async ({ page }) => {
  await page.getByLabel("Nombre de usuario").fill("ab");
  await expect(page.getByText(/un nombre de usuario/)).toBeVisible();
  // Símbolos raros no valen (la base de datos lo rechazaría)...
  await page.getByLabel("Nombre de usuario").fill("ana/camino");
  await expect(page.getByText(/letras, números, espacios/)).toBeVisible();
  // ...pero un nombre compuesto con tilde, sí.
  await page.getByLabel("Nombre de usuario").fill("José Luis");
  await expect(page.getByText(/un nombre de usuario/)).toHaveCount(0);
  // Menores de 18, fuera.
  await page.getByLabel("Fecha de nacimiento").fill(nacidoHace(16));
  await expect(page.getByText(/fecha de nacimiento válida/)).toBeVisible();
  await page.getByLabel("Fecha de nacimiento").fill(nacidoHace(18));
  await expect(page.getByText(/fecha de nacimiento válida/)).toHaveCount(0);
});

test("el motivo religioso pide consentimiento explícito", async ({ page }) => {
  await completarBienvenidaHastaPaso3(page);
  await page.getByRole("button", { name: "Espiritual o religioso" }).click();
  await expect(page.getByText(/tu consentimiento para guardar el motivo religioso/)).toBeVisible();
  await page.getByRole("radio", { name: /Acepto que se guarde este dato/ }).click();
  await expect(page.getByText(/consentimiento para guardar/)).toHaveCount(0);
});

test("recorrido completo: bienvenida, pestañas, conectar y crear grupo", async ({ page }) => {
  await completarBienvenida(page, { usuario: "probador_local", legal: false });

  // El perfil se conserva al recargar.
  await page.reload();
  await expect(page.getByText(/probador_local, 30/)).toBeVisible();

  // Los cambios en el perfil se guardan solos y sobreviven a una recarga.
  await abrirAjuste(page, "Mi viaje");
  const bici = page.getByRole("button", { name: "Bicicleta" }).first();
  await bici.click();
  await expect(bici).toHaveAttribute("aria-selected", "true");
  await page.reload();
  await abrirAjuste(page, "Mi viaje");
  await expect(page.getByRole("button", { name: "Bicicleta" }).first()).toHaveAttribute("aria-selected", "true");

  // Las pestañas de abajo muestran su texto entero (en móvil se llegaba a cortar).
  await irA(page, "hoy");
  // La pantalla de inicio: tu etapa, quién camina cerca y tu credencial.
  // En bici, el primer día junta tres etapas de a pie.
  await expect(page.getByText("Saint-Jean-Pied-de-Port → Pamplona").first()).toBeVisible();
  await expect(page.getByText("Tu credencial", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  for (const nombre of ["Hoy", "Ruta", "Descubre", "Chats", "Guía"]) {
    const caja = await page.getByRole("tab").filter({ hasText: nombre }).getByText(nombre, { exact: true }).boundingBox();
    expect(caja?.height ?? 0, `texto de la pestaña ${nombre}`).toBeGreaterThanOrEqual(13);
  }

  // Ruta.
  await irA(page, "ruta");
  // En bici las etapas se juntan por días y se explica el mínimo de 200 km.
  await expect(page.getByText(/^Tus \d+ días en bici desde Saint-Jean-Pied-de-Port$/)).toBeVisible();
  await expect(page.getByText(/Para la Compostela en bici hacen falta 200 km/).last()).toBeVisible();
  await page.getByRole("link", { name: /Consejos para hacerlo en bici/ }).click();
  await expect(page.getByText("En bici, 200 km para la Compostela")).toBeVisible();
  await irA(page, "ruta");
  // Mapa del recorrido (OpenStreetMap) y aviso de que la ubicación no sale del móvil.
  // (La pestaña Hoy tiene su propio mapa pequeño: aquí miramos el de Ruta, el último.)
  const mapa = page.getByRole("region", { name: "Mapa del recorrido" }).last();
  await expect(mapa).toBeVisible();
  await expect(mapa.locator(".leaflet-interactive").first()).toBeVisible();
  // Ruta y salida se eligen juntas, las dos antes del mapa.
  const alturaDe = async (l: import("@playwright/test").Locator) => (await l.filter({ visible: true }).first().boundingBox())!.y;
  const yRuta = await alturaDe(page.getByRole("button", { name: /^Tu ruta/ }));
  const ySalida = await alturaDe(page.getByRole("button", { name: /^Desde dónde empiezas/ }));
  expect(yRuta).toBeLessThan(ySalida);
  expect(ySalida).toBeLessThan(await alturaDe(mapa));
  await expect(page.getByText(/no se guarda ni se comparte/).last()).toBeVisible();
  await page.getByRole("button", { name: /Dónde dormir y comer en Pamplona/ }).click();
  // Solo enlaces a búsquedas reales: ninguna valoración ni precio inventado.
  await expect(page.getByRole("link", { name: /Albergues en Pamplona, abre Google Maps/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Hoteles y hostales en Pamplona, abre Booking/ })).toBeVisible();
  await expect(page.getByText(/Datos de ejemplo|valoraciones y precios/)).toHaveCount(0);

  // Descubre: "Caminar juntos" suma una conexión y pasa a la siguiente tarjeta.
  await irA(page, "descubre");
  await expect(page.getByText("Elena, 29")).toBeVisible();
  await page.getByRole("button", { name: "Caminar juntos" }).click();
  await expect(page.getByLabel("1 conexión")).toBeVisible();
  await expect(page.getByText("Marco, 34")).toBeVisible();

  // Grupos (Chats → Grupos): crear uno.
  await irASeccion(page, "chats", "Grupos");
  await page.getByRole("button", { name: "Crear grupo" }).click();
  await expect(page.getByRole("button", { name: "Publicar grupo" })).toBeDisabled();
  await page.getByLabel("Nombre del grupo").fill("Meseta tranquila");
  // Qué Camino y desde dónde: lo ve quien busca grupo.
  await page.getByRole("button", { name: /^Desde dónde salís/ }).click();
  await page.getByRole("radio", { name: /^Sarria · 114 km/ }).click();
  await page.getByRole("button", { name: "Publicar grupo" }).click();
  await expect(page.getByText("Meseta tranquila")).toBeVisible();
  await expect(page.getByText("Camino Francés · desde Sarria")).toBeVisible();
});

test("si sales desde Sarria, tu Camino empieza en tu etapa 1", async ({ page }) => {
  await completarBienvenida(page, { usuario: "gallega", legal: false });
  await irA(page, "ruta");
  await expect(page.getByText("Las 33 etapas")).toBeVisible();
  await page.getByRole("button", { name: /^Desde dónde empiezas/ }).filter({ visible: true }).click();
  await page.getByRole("radio", { name: /^Sarria · 114 km/ }).click();
  await expect(page.getByText("Tus 5 etapas desde Sarria")).toBeVisible();
  await expect(page.getByLabel(/^Etapa 1(,|$)/)).toBeVisible();
  await expect(page.getByLabel(/^Etapa 6(,|$)/)).toHaveCount(0);
  // Hoy: la primera es la tuya, y la credencial no enseña las que no haces.
  await irA(page, "hoy");
  await expect(page.getByText("ETAPA 1 DE 5")).toBeVisible();
  await expect(page.getByText(/^0 de 5 etapas/)).toBeVisible();
  await expect(page.getByLabel(/: sin sellar$/)).toHaveCount(5);
});

async function completarBienvenidaHastaPaso3(page: import("@playwright/test").Page) {
  const elegir = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Elegir foto" }).click();
  const foto = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    c.getContext("2d")!.fillRect(0, 0, 64, 64);
    return c.toDataURL("image/jpeg");
  });
  await (await elegir).setFiles({ name: "f.jpg", mimeType: "image/jpeg", buffer: Buffer.from(foto.split(",")[1], "base64") });
  await page.getByLabel("Nombre de usuario").fill("probador");
  await page.getByLabel("Fecha de nacimiento").fill(nacidoHace(40));
  await page.getByRole("button", { name: "Siguiente" }).click();
  // La fecha de salida es opcional: se puede entrar solo a mirar.
  await expect(page.getByText(/Puedes entrar solo a mirar/)).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText("Cómo eres", { exact: true })).toBeVisible();
}

test("cambiar el idioma de la app desde el perfil", async ({ page }) => {
  await completarBienvenida(page, { usuario: "probador_idioma", legal: false });
  await abrirAjuste(page, "Idioma de la app");
  await page.getByRole("button", { name: "English" }).click();
  // El grupo sigue abierto al cambiar de idioma.
  await expect(page.getByRole("button", { name: "App language", exact: true })).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Back" }).first().click();
  await expect(page.getByRole("tab", { name: /Discover/ })).toBeVisible();
  await page.getByRole("button", { name: "Your profile" }).first().click();
  await expect(page).toHaveURL(/\/perfil$/);
  // Se recuerda al recargar.
  await page.reload();
  await abrirAjuste(page, "App language");
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page.getByRole("button", { name: "Idioma de la app", exact: true })).toBeVisible();
});

test("el perfil se puede corregir: descripción e idiomas", async ({ page }) => {
  await completarBienvenida(page, { usuario: "probador_sobre_ti", legal: false });
  await expect(page).toHaveURL(/\/perfil$/);
  await abrirAjuste(page, "Sobre ti");
  await page.getByLabel("Tu descripción").fill("Camino despacio y paro en cada fuente.");
  await page.getByRole("button", { name: "Guardar descripción" }).click();
  await page.getByRole("button", { name: "Inglés" }).click();
  await page.reload();
  await expect(page.getByText("Camino despacio y paro en cada fuente.").first()).toBeVisible();
  await abrirAjuste(page, "Sobre ti");
  await expect(page.getByRole("button", { name: "Inglés" })).toHaveAttribute("aria-selected", "true");
});

test.describe("navegador en coreano", () => {
  test.use({ locale: "ko-KR" });
  test("la app sale en el idioma del dispositivo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("1단계", { exact: false })).toBeVisible();
  });
});

test("guía: la mochila se recuerda y se ve qué visitar en tu ruta", async ({ page }) => {
  await completarBienvenida(page, { usuario: "probador_guia", legal: false });
  await irA(page, "guia");
  await expect(page.getByText("Mochila lista")).toBeVisible();
  const credencial = page.getByRole("checkbox", { name: "Credencial del peregrino" });
  await credencial.click();
  await expect(credencial).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Credencial del peregrino" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("tab", { name: "Qué visitar" }).click();
  await expect(page.getByText("Real Colegiata de Santa María")).toBeVisible();
  await page.getByRole("tab", { name: "Consejos" }).click();
  await expect(page.getByText("Consigue la credencial antes de salir")).toBeVisible();
});

test("acepta fotos muy grandes (móviles de muchos megapíxeles)", async ({ page }) => {
  await expect(page.getByText("Quién eres", { exact: true })).toBeVisible();
  const grande = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 4000;
    c.height = 6000;
    const x = c.getContext("2d")!;
    x.fillStyle = "#2E6B4F";
    x.fillRect(0, 0, 4000, 6000);
    return c.toDataURL("image/jpeg", 0.8);
  });
  const elegir = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Elegir foto" }).click();
  await (await elegir).setFiles({ name: "grande.jpg", mimeType: "image/jpeg", buffer: Buffer.from(grande.split(",")[1], "base64") });
  await expect(page.getByLabel("Tu foto de perfil")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/No se pudo procesar/)).toHaveCount(0);
});

test("el idioma se puede cambiar varias veces desde la bienvenida", async ({ page }) => {
  await expect(page.getByText("Quién eres", { exact: true })).toBeVisible();
  // Lo ya rellenado no se pierde al cambiar de idioma.
  await page.getByLabel("Nombre de usuario").fill("probador_borrador");
  await page.getByRole("button", { name: /Idioma de la app/ }).click();
  await page.getByText("English", { exact: true }).last().click();
  await expect(page.getByText("Who you are", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Username")).toHaveValue("probador_borrador");
  // Antes, al reabrir la lista, las opciones de arriba (Español) ya no salían.
  await page.getByRole("button", { name: /App language/ }).click();
  await page.getByText("Español", { exact: true }).last().click();
  await expect(page.getByText("Quién eres", { exact: true })).toBeVisible();
});

test("los campos de texto miden 16 px o más (si no, el iPhone amplía la página)", async ({ page }) => {
  await expect(page.getByText("Quién eres", { exact: true })).toBeVisible();
  const tamanos = await page.locator("input, textarea").evaluateAll((els) =>
    els.map((e) => parseFloat(getComputedStyle(e).fontSize)),
  );
  expect(tamanos.length).toBeGreaterThan(0);
  for (const t of tamanos) expect(t).toBeGreaterThanOrEqual(16);
});

test("días disponibles: marcas pulsables y «más de 20» con ajuste", async ({ page }) => {
  await completarBienvenida(page, { usuario: "probador_dias", legal: false });
  await expect(page).toHaveURL(/\/perfil$/);
  await abrirAjuste(page, "Mi viaje");
  await page.getByRole("button", { name: "5 días", exact: true }).click();
  await expect(page.getByText("5 días", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Más de 20 días" }).click();
  // Al elegir «más de 20» aparece el contador para afinar (21 a 45 días).
  await expect(page.getByRole("button", { name: "Sumar días" })).toBeVisible();
  await page.getByRole("button", { name: "Sumar días" }).click();
  await page.getByRole("button", { name: "Más de 20 días" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/dias.png" });
  await page.getByRole("button", { name: "1 día", exact: true }).click();
  await expect(page.getByText("1 día", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Sumar días" })).toHaveCount(0);
});

test("al terminar el viaje se puede preparar otro Camino", async ({ page }) => {
  await completarBienvenida(page, { usuario: "repite_camino", legal: false });
  // Como si el viaje hubiera sido hace meses.
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) {
      const v = localStorage.getItem(k) ?? "";
      if (!v.includes('"fechaInicio"')) continue;
      localStorage.setItem(k, JSON.stringify({ ...JSON.parse(v), fechaInicio: "2026-05-01", dias: 10, visible: false }));
    }
  });
  await page.reload();
  await irA(page, "hoy");
  await expect(page.getByText("Camino terminado", { exact: true })).toBeVisible();
  await expect(page.getByText("Tu primer paso", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Preparar otro Camino" }).click();
  await page.getByRole("radio", { name: /^Camino Portugués/ }).first().click();
  await page.getByLabel("Fecha de salida").fill(fechaDentroDe(40));
  await page.getByRole("radio", { name: /Volver a aparecer en Descubre/ }).click();
  await page.screenshot({ path: "test-results/otro-camino.png", fullPage: true });
  await page.getByRole("button", { name: "Empezar a prepararlo" }).click();

  await expect(page.getByText("Tu primera etapa", { exact: true })).toBeVisible();
  await expect(page.getByText(/FALTAN (39|40|41) DÍAS/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Preparar otro Camino" })).toHaveCount(0);
});

test("sin estar de viaje se puede medir el ritmo con el cronómetro, y «Mi Camino empieza hoy» pone el viaje en marcha", async ({ page }) => {
  await completarBienvenida(page, { usuario: "sale_antes", legal: false });
  await irA(page, "hoy");
  await expect(page.getByText(/FALTAN \d+ DÍAS/)).toBeVisible();
  await expect(page.getByText("Mide tu ritmo", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Iniciar cronómetro" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Avisar a casa: estoy bien" })).toBeVisible();
  await page.screenshot({ path: "test-results/antes-de-salir.png", fullPage: true });

  // Sin estar de viaje no hay etapa ni kilómetros por delante.
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: 40.4, longitude: -3.7 });
  await page.getByRole("button", { name: "Iniciar cronómetro" }).click();
  await expect(page.getByText("Caminata", { exact: true })).toBeVisible();
  await expect(page.getByText("faltan (aprox.)")).toHaveCount(0);
  await page.screenshot({ path: "test-results/mide-tu-ritmo.png", fullPage: true });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Terminar" }).click();
  await expect(page.getByRole("button", { name: "Iniciar cronómetro" })).toBeVisible();

  // Si dice que no, no cambia nada.
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Mi Camino empieza hoy" }).click();
  await expect(page.getByText(/FALTAN \d+ DÍAS/)).toBeVisible();

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Mi Camino empieza hoy" }).click();
  await expect(page.getByText(/^DÍA 1 DE/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Mi Camino empieza hoy" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Iniciar cronómetro" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Avisar a casa: estoy bien" })).toHaveCount(1);
});

const FONDO_OSCURO = "rgb(18, 23, 28)";
const FONDO_CLARO = "rgb(243, 240, 232)";

test("colores: se elige claro u oscuro en el perfil y se recuerda", async ({ page }) => {
  await completarBienvenida(page, { usuario: "noctambula", legal: false });
  await expect(page.locator("body")).toHaveCSS("background-color", FONDO_CLARO);
  await abrirAjuste(page, "Colores de la app");
  await page.getByRole("button", { name: "Oscuro", exact: true }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", FONDO_OSCURO);
  await expect(page.getByText(/noctambula, 30/)).toBeVisible();
  await expect(page.getByText(/noctambula, 30/)).toHaveCSS("color", "rgb(241, 236, 225)");
  await page.reload();
  await abrirAjuste(page, "Colores de la app");
  await expect(page.getByRole("button", { name: "Oscuro", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Claro", exact: true }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", FONDO_CLARO);
});

test.describe("móvil en modo oscuro", () => {
  test.use({ colorScheme: "dark" });
  test("la app sale en oscuro sin tocar nada", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Quién eres", { exact: true })).toBeVisible();
    await expect(page.locator("body")).toHaveCSS("background-color", FONDO_OSCURO);
  });
});

test("si al publicar se mezclan dos versiones, la app se recarga sola una vez", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Quién eres", { exact: true })).toBeVisible();
  const fallar = () => page.evaluate(() => void setTimeout(() => { throw new Error('Requiring unknown module "789".'); }, 0));
  const recarga = page.waitForEvent("load");
  await fallar();
  await recarga;
  await expect(page.getByText("Quién eres", { exact: true })).toBeVisible();
  // Si el fallo sigue, no entra en bucle: la segunda vez no se recarga.
  await page.evaluate(() => void ((window as unknown as { marca: boolean }).marca = true));
  await fallar();
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => (window as unknown as { marca?: boolean }).marca)).toBe(true);
});

test("«Dónde estoy»: cerca centra el mapa, lejos dice la distancia y sin permiso avisa", async ({ page, context }) => {
  await completarBienvenida(page, { usuario: "gps", legal: false });
  await irA(page, "ruta");
  // Las pestañas ya visitadas siguen detrás, inertes: se elige el botón de esta.
  const donde = page.getByRole("button", { name: "Dónde estoy" }).and(page.locator(":not([inert] *)"));
  // Sin permiso (el navegador de pruebas lo niega por defecto).
  await donde.click();
  await expect(page.getByText(/^No se ha podido saber dónde estás/)).toBeVisible();
  // En Madrid: lejos de la ruta.
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 40.42, longitude: -3.7 });
  await donde.click();
  await expect(page.getByText(/^Estás a unos \d+ km de la ruta/)).toBeVisible();
  // En Sarria: en plena ruta.
  await context.setGeolocation({ latitude: 42.78, longitude: -7.41 });
  await donde.click();
  await expect(page.getByText(/^Estás a unos \d+ km de Sarria/)).toBeVisible();
  await expect(page.locator(".leaflet-container:not([inert] *) path[stroke='#17395A']")).toBeInViewport();
});
