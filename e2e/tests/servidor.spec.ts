import { expect, test, type Page } from "@playwright/test";
import { abrirAjuste, completarBienvenida, fechaDentroDe, fotoDePrueba, hoyEnEspana, irA, irASeccion } from "./ayudas";

// Modo servidor: la app contra un Supabase local. Los emails no salen a
// internet: los recoge Mailpit, el buzón de pruebas de Supabase.

const MAILPIT = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";

/** Espera el último código de 8 dígitos enviado a `email`. */
async function leerCodigo(email: string, despuesDe: number): Promise<string> {
  for (let intento = 0; intento < 30; intento++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages = [] } = (await r.json()) as { messages?: { ID: string; Created: string }[] };
    const nuevo = messages.find((m) => new Date(m.Created).getTime() >= despuesDe - 2000);
    if (nuevo) {
      const m = (await (await fetch(`${MAILPIT}/api/v1/message/${nuevo.ID}`)).json()) as {
        Subject: string;
        Text: string;
        HTML: string;
      };
      expect(m.Subject).toBe("Tu código de Yagora");
      const codigo = (m.Text || m.HTML).match(/\b(\d{8})\b/)?.[1];
      if (codigo) return codigo;
    }
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error(`No ha llegado el código a ${email}`);
}

async function entrar(page: Page, email: string) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByLabel("Email").fill(email);
  const enviadoEn = Date.now();
  await page.getByRole("button", { name: "Enviarme el código" }).click();
  await expect(page.getByText("Mira tu correo")).toBeVisible();
  await page.getByLabel("Código de verificación").fill(await leerCodigo(email, enviadoEn));
  await page.getByRole("button", { name: "Entrar" }).click();
}

const emailUnico = (prefijo: string) => `${prefijo}-${Date.now()}@test.compostela.local`;

test("un código incorrecto no deja entrar", async ({ page }) => {
  const email = emailUnico("codigo-malo");
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Enviarme el código" }).click();
  await page.getByLabel("Código de verificación").fill("00000000");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText(/El código no es correcto o ha caducado/)).toBeVisible();
  await expect(page).toHaveURL(/\/entrar$/);
});

test("una cuenta no puede usar sus datos libres como almacén", async () => {
  const url = process.env.E2E_SUPABASE_URL!;
  const pedir = (ruta: string, metodo: string, cuerpo: unknown, sesion?: string) =>
    fetch(`${url}/auth/v1/${ruta}`, {
      method: metodo,
      headers: {
        apikey: process.env.E2E_SUPABASE_KEY!,
        "Content-Type": "application/json",
        ...(sesion ? { Authorization: `Bearer ${sesion}` } : {}),
      },
      body: JSON.stringify(cuerpo),
    });
  const email = emailUnico("almacen");
  const enviadoEn = Date.now();
  expect((await pedir("otp", "POST", { email, create_user: true })).ok).toBe(true);
  const token = await leerCodigo(email, enviadoEn);
  const r = await pedir("verify", "POST", { type: "email", email, token });
  const { access_token: sesion } = (await r.json()) as { access_token: string };
  expect(sesion).toBeTruthy();
  expect((await pedir("user", "PUT", { data: { nota: "corta" } }, sesion)).ok).toBe(true);
  expect((await pedir("user", "PUT", { data: { relleno: "a".repeat(20_000) } }, sesion)).ok).toBe(false);
});

test("solo la cuenta de revisión de las tiendas entra con contraseña", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Email").fill(emailUnico("normal"));
  await expect(page.getByLabel("Contraseña")).toHaveCount(0);
  await page.getByLabel("Email").fill("revision@yagora.app");
  await expect(page.getByRole("button", { name: "Enviarme el código" })).toHaveCount(0);
  await page.getByLabel("Contraseña").fill("no-es-la-buena");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText(/No hemos podido entrar/)).toBeVisible();
  await expect(page).toHaveURL(/\/entrar$/);
});

test("alta completa, sesión persistente, nombre fijo, salir y volver, exportar datos y borrar la cuenta", async ({ page }) => {
  const email = emailUnico("peregrino");
  const usuario = `peregrino_${Date.now() % 1_000_000}`;

  // 1. Entrar con código y completar el perfil (foto incluida).
  await entrar(page, email);
  await expect(page).toHaveURL(/\/bienvenida$/);
  await completarBienvenida(page, { usuario, legal: true });

  // 2. La sesión y el perfil sobreviven a una recarga: vienen del servidor.
  await page.reload();
  await expect(page.getByText(new RegExp(`${usuario}, 30`))).toBeVisible({ timeout: 20_000 });
  // La foto se sirve desde el bucket privado con una URL firmada y nombre aleatorio.
  await expect(page.getByRole("img", { name: `Foto de ${usuario}` })).toHaveAttribute(
    "src",
    /\/storage\/v1\/object\/sign\/fotos\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg\?token=/,
  );

  // 3. Un cambio en una pestaña se guarda solo en el servidor.
  await abrirAjuste(page, "Mi viaje");
  await page.getByRole("button", { name: "Bicicleta" }).first().click();
  await page.waitForTimeout(1500);
  await page.reload();
  await abrirAjuste(page, "Mi viaje");
  await expect(page.getByRole("button", { name: "Bicicleta" }).first()).toHaveAttribute("aria-selected", "true");

  // 3b. Las fotos se cambian; el nombre, no.
  await page.getByRole("button", { name: "Añadir o quitar fotos" }).click();
  await expect(page.getByText("FOTO PRINCIPAL", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Nombre de usuario")).toHaveCount(0);
  await page.getByRole("button", { name: "Cancelar" }).click();

  // 3c. Cerrar sesión y volver a entrar: el perfil sigue ahí.
  await abrirAjuste(page, "Tu cuenta");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/entrar$/, { timeout: 20_000 });
  await entrar(page, email);
  await expect(page).toHaveURL(/\/hoy$/, { timeout: 20_000 });
  await irA(page, "perfil");
  await expect(page.getByText(`${usuario}, 30`)).toBeVisible({ timeout: 20_000 });

  // 4. Derecho de acceso: descargar mis datos.
  await abrirAjuste(page, "Tu cuenta");
  const descarga = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar mis datos" }).click();
  const fichero = await descarga;
  const datos = JSON.parse(await (await fichero.createReadStream()).toArray().then((b) => Buffer.concat(b).toString()));
  expect(datos.perfil.usuario).toBe(usuario);
  expect(datos.cuenta.email).toBe(email);
  expect(datos.consentimientos.map((c: { tipo: string }) => c.tipo).sort()).toEqual(["privacidad", "terminos"]);

  // 5. Derecho de supresión: borrar la cuenta devuelve a la pantalla de entrar.
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Borrar mi cuenta" }).click();
  await expect(page).toHaveURL(/\/entrar$/, { timeout: 20_000 });

  // 6. Volver a entrar con el mismo email: la cuenta es nueva, sin perfil.
  await entrar(page, email);
  await expect(page).toHaveURL(/\/bienvenida$/);
});

test("el nombre de usuario no se puede repetir", async ({ browser }) => {
  const usuario = `repetido_${Date.now() % 1_000_000}`;
  const a = await browser.newPage();
  await entrar(a, emailUnico("primero"));
  await completarBienvenida(a, { usuario, legal: true });
  await a.close();

  const b = await browser.newPage();
  await entrar(b, emailUnico("segundo"));
  await expect(b).toHaveURL(/\/bienvenida$/);
  // Mismo nombre con otras mayúsculas: la base de datos lo rechaza.
  await expect(
    completarBienvenida(b, { usuario: usuario.toUpperCase(), legal: true }),
  ).rejects.toThrow();
  await expect(b.getByText(/Ese nombre de usuario .*ya está cogido/)).toBeVisible();
});

test("dos peregrinos se descubren, conectan y uno bloquea al otro", async ({ browser }) => {
  test.setTimeout(90_000); // es la más larga: dos personas, chat, quedada y despedida
  const nombreA = `alba_${Date.now() % 1_000_000}`;
  const nombreB = `bruno_${Date.now() % 1_000_000}`;

  // Alba y Bruno se registran: misma ruta, mismas fechas y mismo idioma.
  const a = await browser.newPage();
  await entrar(a, emailUnico("alba"));
  // Ruta propia de esta prueba: nadie más del CI se cruza con ellos.
  await completarBienvenida(a, { usuario: nombreA, legal: true, ruta: /Camino Inglés/ });
  const b = await browser.newPage();
  // Si algo falla con las fotos, que el informe del CI lo cuente.
  b.on("console", (m) => m.type() === "warning" && console.log(`[navegador] ${m.text()}`));
  b.on("requestfailed", (r) => r.url().includes("/functions/") && console.log(`[red] ${r.url()} ${r.failure()?.errorText}`));
  await entrar(b, emailUnico("bruno"));
  await completarBienvenida(b, { usuario: nombreB, legal: true, ruta: /Camino Inglés/ });

  // Bruno ve a Alba en Descubre con las razones de compatibilidad.
  await irA(b, "descubre");
  await expect(b.getByText(nombreA, { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(b.getByText(/Coincidís \d+ semanas?/)).toBeVisible();
  await expect(b.getByText(/Habláis español/)).toBeVisible();
  // A desconocidos solo se les muestra el tramo de edad.
  await expect(b.getByText("26-35 años")).toBeVisible();
  // La foto llega firmada por la Edge Function, con caducidad corta.
  await expect(b.getByRole("img", { name: `Foto de ${nombreA}` })).toHaveAttribute(
    "src",
    /\/storage\/v1\/object\/sign\/fotos\//,
  );
  await b.getByRole("button", { name: "Caminar juntos" }).click();

  // Alba tiene un globo sin nombre; al abrirlo sale Bruno, y elegirle conecta.
  await irA(a, "descubre");
  await a.getByRole("button", { name: "Quieren caminar contigo (1)" }).click({ timeout: 20_000 });
  await expect(a.getByText(nombreB)).toHaveCount(0);
  await a.getByRole("button", { name: "Abrir el globo 1" }).click({ force: true });
  await expect(a.getByText(`${nombreB} quiere caminar contigo.`)).toBeVisible({ timeout: 20_000 });
  await a.getByRole("button", { name: "Caminar juntos" }).click();
  // La conexión se celebra con su propia pantalla.
  await expect(a.getByText("¡Vais a caminar juntos!")).toBeVisible();
  await a.getByRole("button", { name: "Seguir descubriendo" }).click();
  await expect(a.getByLabel("1 conexión")).toBeVisible();

  // El contador lleva a Chats, donde entre conexiones sí se ve la edad exacta.
  await a.getByLabel("1 conexión").click();
  await expect(a).toHaveURL(/\/chats$/);
  await expect(a.getByText(`${nombreB}, 30`)).toBeVisible({ timeout: 20_000 });

  // Chat entre conexiones: Alba escribe, Bruno lo ve como nuevo y lo lee.
  const mensaje = "¡Hola! ¿Salimos juntos desde Ferrol?";
  await a.getByRole("button", { name: `Abrir chat con ${nombreB}` }).click();
  // Con el chat vacío se proponen ideas para empezar; una idea rellena el mensaje.
  // La lista va invertida: el texto tiene que acabar del derecho, ni boca abajo ni en espejo.
  const giro = await a.getByRole("button", { name: /¿Es tu primer Camino\?/ }).evaluate((e) => {
    let m = new DOMMatrix();
    for (let n: Element | null = e; n; n = n.parentElement) m = new DOMMatrix(getComputedStyle(n).transform).multiply(m);
    return [m.a, m.d];
  });
  expect(giro).toEqual([1, 1]);
  await a.getByRole("button", { name: /¿Es tu primer Camino\?/ }).click();
  await expect(a.getByLabel("Mensaje")).toHaveValue(/primer Camino/);
  await a.getByLabel("Mensaje").fill(mensaje);
  await a.getByRole("button", { name: "Enviar" }).click();
  await expect(a.getByText(mensaje, { exact: true })).toBeVisible();
  // El día va encima de los mensajes, para poder seguir la conversación.
  await expect(a.getByRole("heading", { name: "Hoy", exact: true })).toBeVisible();

  await b.reload();
  await irA(b, "chats");
  await b.getByRole("button", { name: `Abrir chat con ${nombreA}, 1 mensaje nuevo` }).click({ timeout: 20_000 });
  await expect(b.getByText(mensaje, { exact: true })).toBeVisible();
  // Alba ve que lo ha leído (la conversación se refresca sola).
  await expect(a.getByText(/· leído/)).toBeVisible({ timeout: 15_000 });

  // Tiempo real: con los dos chats abiertos, la respuesta llega sola y enseguida
  // (sin tiempo real tardaría hasta 30 segundos y esta prueba fallaría).
  const respuesta = "¡Claro! A las ocho en el puerto.";
  await b.getByLabel("Mensaje", { exact: true }).fill(respuesta);
  await b.getByRole("button", { name: "Enviar" }).click();
  await expect(a.getByText(respuesta, { exact: true })).toBeVisible({ timeout: 6_000 });

  // Un enlace se puede pulsar, pero antes de salir se avisa de a qué web lleva.
  await b.getByLabel("Mensaje", { exact: true }).fill("Mira https://www.example.com/albergue, está bien");
  await b.getByRole("button", { name: "Enviar" }).click();
  const enlace = a.getByRole("link", { name: "https://www.example.com/albergue", exact: true });
  // Dejarlo pulsado abre solo el menú del mensaje.
  await enlace.click({ timeout: 15_000, delay: 900 });
  await expect(a.getByRole("button", { name: "Copiar mensaje" })).toBeVisible();
  await expect(a.getByRole("heading", { name: "Enlace externo" })).toHaveCount(0);
  await a.getByRole("button", { name: "Cerrar", exact: true }).first().click({ position: { x: 20, y: 20 } });
  await expect(a.getByRole("button", { name: "Copiar mensaje" })).toHaveCount(0);
  await enlace.click();
  await expect(a.getByRole("heading", { name: "Enlace externo" })).toBeVisible();
  await expect(a.getByText("example.com", { exact: true })).toBeVisible();
  await a.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(a.getByRole("heading", { name: "Enlace externo" })).toHaveCount(0);
  await enlace.click();
  await a.context().route("https://www.example.com/**", (r) => r.fulfill({ contentType: "text/html", body: "ok" }));
  const [fuera] = await Promise.all([a.waitForEvent("popup"), a.getByRole("button", { name: "Abrir enlace" }).click()]);
  await expect(fuera).toHaveURL("https://www.example.com/albergue");
  await fuera.close();

  // Quedada: Alba propone, Bruno contesta y a Alba le sale el icono en Chats.
  const lugar = "Puerto de Ferrol";
  await a.getByRole("button", { name: "Proponer quedada" }).click();
  await a.getByLabel("Dónde quedáis").fill(lugar);
  await a.getByRole("button", { name: "Proponer", exact: true }).click();
  await expect(a.getByText(lugar, { exact: true })).toBeVisible({ timeout: 15_000 });
  await a.goto("/chats");
  await expect(a.getByRole("button", { name: `Abrir chat con ${nombreB}` })).toBeVisible({ timeout: 20_000 });
  await b.reload();
  await expect(b.getByText(lugar, { exact: true })).toBeVisible({ timeout: 20_000 });
  await b.getByText("Voy", { exact: true }).click();
  await expect(b.getByText(new RegExp(`Van: .*${nombreB}`))).toBeVisible({ timeout: 15_000 });
  await a.reload();
  await a.getByRole("button", { name: /1 respuesta nueva a una quedada/ }).click({ timeout: 20_000 });
  await expect(a.getByText(new RegExp(`Van: .*${nombreB}`))).toBeVisible({ timeout: 20_000 });
  // Cancelar pregunta «Sí» o «No»: con «No» sigue ahí; con «Sí» desaparece.
  await a.getByRole("button", { name: "Cancelar quedada" }).click();
  await a.getByRole("button", { name: "No", exact: true }).click();
  await expect(a.getByText(lugar, { exact: true })).toBeVisible();
  await a.getByRole("button", { name: "Cancelar quedada" }).click();
  await a.getByRole("button", { name: "Sí", exact: true }).click();
  await expect(a.getByText(lugar, { exact: true })).toHaveCount(0, { timeout: 15_000 });
  await a.goto("/chats");
  await expect(a.getByRole("button", { name: `Abrir chat con ${nombreB}` })).toBeVisible({ timeout: 20_000 });
  await expect(a.getByRole("button", { name: /respuesta nueva/ })).toHaveCount(0);

  // Dentro de la conversación, los tres puntos: deshacer, bloquear y denunciar.
  await a.getByRole("button", { name: `Abrir chat con ${nombreB}` }).click();
  // (La lista de chats, con sus propios botones, sigue montada detrás.)
  await expect(a.getByLabel("Mensaje", { exact: true })).toBeVisible({ timeout: 15_000 });
  const enChat = (name: string) => a.getByRole("button", { name, exact: true }).last();
  await enChat("Más opciones").click();
  await expect(enChat("Bloquear")).toBeVisible();
  await expect(enChat("Denunciar")).toBeVisible();
  a.once("dialog", (d) => d.accept());
  await enChat("Deshacer conexión").click();
  await expect(a).toHaveURL(/\/chats/, { timeout: 15_000 });
  await expect(a.getByRole("button", { name: `Abrir chat con ${nombreB}` })).toHaveCount(0, { timeout: 20_000 });

  // Quien ya has decidido no se repite: Alba no vuelve a salir en el mazo de Bruno
  // (puede haber gente de otras rutas, que ahora también se ve).
  await b.goto("/descubre");
  await expect(b.getByText(/peregrinos? más en tu ruta|No hay más peregrinos|Otra ruta/).first()).toBeVisible({ timeout: 20_000 });
  await expect(b.getByText(nombreA, { exact: true })).toHaveCount(0);
  await a.close();
  await b.close();
});

test("denunciar a alguien lo bloquea y no vuelve a aparecer", async ({ browser }) => {
  const nombreA = `carmen_${Date.now() % 1_000_000}`;
  const a = await browser.newPage();
  await entrar(a, emailUnico("carmen"));
  await completarBienvenida(a, { usuario: nombreA, legal: true, ruta: /Camino Primitivo/ });

  const b = await browser.newPage();
  await entrar(b, emailUnico("diego"));
  await completarBienvenida(b, { usuario: `diego_${Date.now() % 1_000_000}`, legal: true, ruta: /Camino Primitivo/ });
  await irA(b, "descubre");
  await expect(b.getByText(nombreA, { exact: true })).toBeVisible({ timeout: 20_000 });

  await b.getByRole("button", { name: "Más opciones: bloquear o denunciar" }).click();
  await b.getByRole("button", { name: "Denunciar", exact: true }).click();
  await expect(b.getByRole("button", { name: "Enviar denuncia" })).toBeDisabled();
  await b.getByRole("radio", { name: /Publicidad o estafa/ }).click();
  await b.getByLabel("Detalle de la denuncia").fill("Me ha ofrecido un tour de pago.");
  const aviso = b.waitForEvent("dialog");
  // Al denunciar se pide avisar a quien modera, sin decir nada de la denuncia.
  const peticion = b.waitForRequest((r) => r.url().includes("/functions/v1/avisar") && r.method() === "POST" && r.postDataJSON()?.tipo === "denuncia");
  await b.getByRole("button", { name: "Enviar denuncia" }).click();
  expect((await peticion).postDataJSON()).toEqual({ tipo: "denuncia" });
  const dialogo = await aviso;
  expect(dialogo.message()).toContain("Denuncia enviada");
  await dialogo.accept();

  // Denunciar también bloquea: Carmen no vuelve a aparecer.
  await b.reload();
  await irA(b, "descubre");
  await expect(b.getByText(nombreA, { exact: true })).toHaveCount(0, { timeout: 20_000 });

  // Quien denuncia ve cómo va, sin el nombre de la otra persona.
  await b.goto("/perfil");
  await abrirAjuste(b, "Privacidad y seguridad");
  await expect(b.getByText("TUS DENUNCIAS")).toBeVisible();
  await expect(b.getByText("Por revisar", { exact: true })).toBeVisible();

  // Quien queda oculto sabe por qué y puede reclamar. La medida se simula: aquí
  // ninguna cuenta tiene la antigüedad que hace falta para que se oculte sola.
  const medida = { id: 1, tipo: "perfil", motivo: "spam", estado: "provisional", desde: "2027-01-02", recurso_estado: null as string | null, respuesta: null };
  await a.route("**/rest/v1/rpc/mis_medidas", (r) => r.fulfill({ json: [medida] }));
  await a.route("**/rest/v1/rpc/reclamar_medida", async (r) => {
    expect(r.request().postDataJSON()).toEqual({ p_id: 1, p_texto: "No vendo nada." });
    medida.recurso_estado = "pendiente";
    await r.fulfill({ status: 204 });
  });
  await a.goto("/hoy");
  await expect(a.getByText("Tu perfil está oculto mientras lo revisamos")).toBeVisible();
  await expect(a.getByText(/Publicidad o estafa/)).toBeVisible();
  await a.getByRole("button", { name: "No estoy de acuerdo" }).click();
  await expect(a.getByRole("button", { name: "Enviar reclamación" })).toBeDisabled();
  await a.getByLabel("Tu reclamación").fill("No vendo nada.");
  await a.getByRole("button", { name: "Enviar reclamación" }).click();
  await expect(a.getByText(/Hemos recibido tu reclamación/)).toBeVisible();
  await expect(a.getByRole("button", { name: "No estoy de acuerdo" })).toHaveCount(0);
  await a.close();
  await b.close();
});

test("filtros de Descubre: el género solo encuentra a quien lo elige; y un grupo privado no se encuentra", async ({ browser }, info) => {
  test.setTimeout(90_000);
  const sufijo = Date.now() % 1_000_000;
  const vera = `vera_${sufijo}`;
  const grupo = `Privado ${sufijo}`;
  // Ruta solo de esta prueba (otra en el reintento).
  const ruta = info.retry ? /Camino Portugués Central/ : /Vía de la Plata/;

  // Vera elige salir al buscar mujeres y crea un grupo privado.
  const a = await browser.newPage();
  await entrar(a, emailUnico("vera"));
  await completarBienvenida(a, { usuario: vera, legal: true, ruta, genero: "Mujer" });
  // Descubre no pregunta nada: se elige en el perfil (ahí acaba la bienvenida).
  await abrirAjuste(a, "Privacidad y seguridad");
  const opcion = a.getByRole("radio", { name: /Salir al buscar por hombre o mujer/ });
  const guardado = a.waitForResponse((r) => r.url().includes("/rest/v1/perfiles") && r.request().method() === "PATCH" && r.ok());
  await opcion.click();
  await guardado;
  await expect(opcion).toBeChecked();
  await irASeccion(a, "descubre", "Grupos");
  await a.getByRole("button", { name: "Crear grupo" }).first().click();
  await a.getByLabel("Nombre del grupo").fill(grupo);
  await a.getByRole("button", { name: "Privado", exact: true }).click();
  await a.getByRole("button", { name: "Crear grupo privado" }).click();
  await expect(a.getByText("Grupo privado", { exact: true })).toBeVisible({ timeout: 20_000 });

  // Otra persona filtra.
  const b = await browser.newPage();
  await entrar(b, emailUnico("hugo"));
  await completarBienvenida(b, { usuario: `hugo_${sufijo}`, legal: true, ruta });
  await irA(b, "descubre");
  await expect(b.getByText(vera, { exact: true })).toBeVisible({ timeout: 20_000 });
  const filtrar = async (opcion: string, abrir: RegExp) => {
    await b.getByRole("button", { name: abrir }).click();
    await b.getByRole("button", { name: opcion, exact: true }).click();
    await b.getByRole("button", { name: "Ver resultados" }).click();
  };
  await filtrar("Mujeres", /^Filtros$/);
  await expect(b.getByText(vera, { exact: true })).toBeVisible({ timeout: 20_000 });
  // Edad de 18 a 25 (Vera tiene 30): la bola de la derecha baja cinco tramos.
  await b.getByRole("button", { name: /^Filtros \(1\)$/ }).click();
  const maxima = b.getByRole("slider", { name: "Edad máxima" });
  await maxima.focus();
  for (let i = 0; i < 5; i++) await maxima.press("ArrowLeft");
  await expect(b.getByText("De 18 a 25 años")).toBeVisible();
  // El ritmo admite varias opciones a la vez.
  await b.getByRole("button", { name: "Tranquilo", exact: true }).click();
  await b.getByRole("button", { name: "Moderado", exact: true }).click();
  await b.getByRole("button", { name: "Ver resultados" }).click();
  await expect(b.getByRole("button", { name: /^Filtros \(3\)$/ })).toBeVisible();
  await expect(b.getByText("No hay más peregrinos con estos filtros.")).toBeVisible({ timeout: 20_000 });
  await b.getByRole("button", { name: "Quitar filtros" }).click();
  await expect(b.getByText(vera, { exact: true })).toBeVisible({ timeout: 20_000 });

  // El grupo privado no sale en Descubre.
  await irASeccion(b, "descubre", "Grupos");
  await b.getByRole("button", { name: "Mi ruta" }).click();
  await expect(b.getByText("Buscar de nuevo")).toBeVisible({ timeout: 20_000 });
  await expect(b.getByText(grupo, { exact: true })).toHaveCount(0);
  await a.close();
  await b.close();
});

test("gente cerca: solo sale del móvil la zona, y una cuenta recién creada aún no puede", async ({ browser }) => {
  // Que dos personas se encuentren (cuentas de más de un día) se prueba en cerca_y_estado.test.sql.
  const page = await browser.newPage({ geolocation: { latitude: 42.7806, longitude: -7.4144 }, permissions: ["geolocation"] });
  await entrar(page, emailUnico("lara"));
  await completarBienvenida(page, { usuario: `lara_${Date.now() % 1_000_000}`, legal: true });
  await irA(page, "descubre");
  await page.getByRole("button", { name: /^Filtros$/ }).click();
  await page.getByRole("button", { name: "Gente cerca ahora", exact: true }).click();
  const peticion = page.waitForRequest((r) => r.url().includes("/rpc/marcar_cerca") && r.method() === "POST");
  // Sale dentro de un mes: antes de buscar se ofrece empezar hoy.
  page.once("dialog", (d) => {
    expect(d.message()).toContain("¿Empiezas hoy?");
    void d.accept();
  });
  const aviso = page.waitForEvent("dialog", (d) => !d.message().includes("¿Empiezas hoy?"));
  await page.getByRole("button", { name: "Ver resultados" }).click();
  const { p_ruta, p_zona, ...resto } = JSON.parse((await peticion).postData() ?? "{}");
  expect(p_ruta).toBe("frances");
  expect(Number.isInteger(p_zona)).toBe(true);
  expect(resto).toEqual({});
  const d = await aviso;
  expect(d.message()).toContain("Podrás buscar gente cerca un día después de crear tu cuenta.");
  await d.accept();
  await page.reload();
  await irA(page, "hoy");
  await expect(page.getByText(/^DÍA 1 DE/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Estoy en esta etapa" })).toBeVisible();
  await page.close();
});

test("varias fotos: se añade una más, otra persona la ve en Descubre y se quita", async ({ browser }, info) => {
  test.setTimeout(90_000);
  const sufijo = Date.now() % 1_000_000;
  // Ruta solo de esta prueba (otra en el reintento).
  const ruta = info.retry ? /Camino de Finisterre/ : /Camino del Norte/;
  const nombre = `olga_${sufijo}`;
  const a = await browser.newPage();
  await entrar(a, emailUnico("olga"));
  await completarBienvenida(a, { usuario: nombre, legal: true, ruta });
  await a.getByRole("button", { name: "Añadir o quitar fotos" }).click();
  const elegir = a.waitForEvent("filechooser");
  await a.getByRole("button", { name: "Añadir foto" }).click();
  await (await elegir).setFiles({ name: "otra.jpg", mimeType: "image/jpeg", buffer: await fotoDePrueba(a) });
  // Antes de subirla se puede descartar.
  await a.getByRole("button", { name: "Descartar" }).click({ timeout: 20_000 });
  await expect(a.getByRole("img", { name: "Foto elegida" })).toHaveCount(0);
  const otraVez = a.waitForEvent("filechooser");
  await a.getByRole("button", { name: "Añadir foto" }).click();
  await (await otraVez).setFiles({ name: "otra.jpg", mimeType: "image/jpeg", buffer: await fotoDePrueba(a) });
  await a.getByRole("button", { name: "Añadir", exact: true }).click({ timeout: 20_000 });
  await expect(a.getByRole("img", { name: "Tu foto 2" })).toBeVisible({ timeout: 20_000 });

  const b = await browser.newPage();
  await entrar(b, emailUnico("ines"));
  await completarBienvenida(b, { usuario: `ines_${sufijo}`, legal: true, ruta });
  await irA(b, "descubre");
  await expect(b.getByRole("img", { name: `Foto de ${nombre}, 1 de 2` })).toBeVisible({ timeout: 20_000 });
  await b.getByRole("button", { name: "Foto siguiente" }).click();
  await expect(b.getByRole("img", { name: `Foto de ${nombre}, 2 de 2` })).toHaveAttribute("src", /\/object\/sign\/fotos\//);

  a.once("dialog", (d) => void d.accept());
  await a.getByRole("button", { name: "Quitar la foto 2" }).click();
  await expect(a.getByRole("img", { name: "Tu foto 2" })).toHaveCount(0, { timeout: 20_000 });
  await a.close();
  await b.close();
});

test("un grupo real: crear, pedir plaza, aceptar y hablar en el chat del grupo", async ({ browser }, info) => {
  const sufijo = Date.now() % 1_000_000;
  const organiza = `carmen_${sufijo}`;
  const pide = `dani_${sufijo}`;
  const grupo = `Grupo ${sufijo}`;
  // Ruta solo de esta prueba; en el reintento, otra, para no ver el grupo del primer intento.
  const ruta = info.retry ? /Camino de Finisterre/ : /Camino de Invierno/;

  // Carmen crea un grupo en una ruta solo de esta prueba.
  const a = await browser.newPage();
  await entrar(a, emailUnico("carmen"));
  await completarBienvenida(a, { usuario: organiza, legal: true, ruta });
  // Se crea desde Descubre → Grupos y aparece en Chats → Grupos.
  await irASeccion(a, "descubre", "Grupos");
  // Con la lista vacía hay dos botones «Crear grupo» (cabecera y estado vacío): vale cualquiera.
  await a.getByRole("button", { name: "Crear grupo" }).first().click();
  await a.getByLabel("Nombre del grupo").fill(grupo);
  // La salida del grupo: la segunda de su ruta.
  await a.getByRole("button", { name: /^Desde dónde salís/ }).click();
  const salida = a.getByRole("radio", { name: / · \d+ km$/ }).nth(1);
  const pueblo = ((await salida.getAttribute("aria-label")) ?? (await salida.innerText())).split(" · ")[0].trim();
  await salida.click();
  await a.getByRole("button", { name: "Publicar grupo" }).click();
  await expect(a).toHaveURL(/\/chats\?ver=grupos$/);
  await expect(a.getByText(grupo, { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(a.getByText("1/4 plazas").first()).toBeVisible();

  // Dani lo encuentra en su ruta y pide plaza.
  const b = await browser.newPage();
  await entrar(b, emailUnico("dani"));
  await completarBienvenida(b, { usuario: pide, legal: true, ruta });
  await irASeccion(b, "descubre", "Grupos");
  // Un grupo cada vez, como las personas: el más nuevo de su ruta sale primero.
  await b.getByRole("button", { name: "Mi ruta" }).click();
  await expect(b.getByText(grupo, { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(b.getByText(new RegExp(` · desde ${pueblo}$`))).toBeVisible();
  await b.getByRole("button", { name: "Pedir plaza" }).click();
  // Se puede presentar antes de enviar la petición.
  await b.getByLabel("Preséntate a quien organiza").fill("Salgo de Ponferrada y voy tranquilo");
  await b.getByRole("button", { name: "Enviar petición" }).click();
  await expect(b.getByLabel("Preséntate a quien organiza")).toHaveCount(0, { timeout: 20_000 });
  // La solicitud pendiente se ve en Chats → Grupos.
  await irASeccion(b, "chats", "Grupos");
  await expect(b.getByText("Solicitud enviada")).toBeVisible({ timeout: 20_000 });

  // Carmen ve la solicitud y la acepta.
  await irA(a, "hoy"); // ir y volver refresca la lista de grupos
  await irASeccion(a, "chats", "Grupos");
  await a.getByRole("button", { name: "Solicitudes (1)" }).click();
  await expect(a.getByText(new RegExp(`${pide} · 26-35`))).toBeVisible();
  await expect(a.getByText("«Salgo de Ponferrada y voy tranquilo»")).toBeVisible();
  // Algo más para decidir: verificación, antigüedad y cómo hace el Camino.
  await expect(a.getByText("Sin verificar")).toBeVisible();
  await expect(a.getByText(/^En Yagora desde /)).toBeVisible();
  await expect(a.getByText("Su Camino", { exact: true })).toBeVisible();
  await a.getByRole("button", { name: "Aceptar" }).click();
  await expect(a.getByText("No quedan solicitudes por responder.")).toBeVisible();
  await a.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(a.getByText("2/4 plazas").first()).toBeVisible({ timeout: 20_000 });

  // Desde «Integrantes», Carmen cambia el nombre y las plazas; Dani está en la lista.
  await a.getByRole("button", { name: `Gestionar el grupo ${grupo}` }).click();
  await expect(a.getByText(pide, { exact: true })).toBeVisible();
  await expect(a.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
  await a.getByLabel("Nombre del grupo").fill(`${grupo} bis`);
  await a.getByRole("button", { name: "Sumar plazas" }).click();
  await a.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(a.getByText(`${grupo} bis · 2 de 5 plazas`)).toBeVisible({ timeout: 20_000 });
  await a.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(a.getByText("2/5 plazas").first()).toBeVisible();

  // Dani ya es miembro y escribe en el chat del grupo.
  await irA(b, "hoy"); // ir y volver refresca la lista de grupos
  await irASeccion(b, "chats", "Grupos");
  await b.getByRole("button", { name: /^Chat/ }).click();
  await expect(b.getByLabel("Mensaje")).toBeVisible({ timeout: 20_000 });
  await b.getByLabel("Mensaje").fill("¡Hola! ¿Salimos desde Ponferrada?");
  await b.getByRole("button", { name: "Enviar" }).click();
  await expect(b.getByText("¡Hola! ¿Salimos desde Ponferrada?")).toBeVisible();

  // Carmen tiene un mensaje nuevo y lo lee con el nombre de Dani.
  await irA(a, "hoy"); // ir y volver refresca la lista de grupos
  await irASeccion(a, "chats", "Grupos");
  await a.getByRole("button", { name: "Chat (1 nuevo)" }).click({ timeout: 20_000 });
  await expect(a.getByText("¡Hola! ¿Salimos desde Ponferrada?")).toBeVisible({ timeout: 20_000 });
  await expect(a.getByText(pide, { exact: true })).toBeVisible();
});

test("modo sin conexión (Pase del Camino): la app abre sin red con tu copia", async ({ page, context }) => {
  const usuario = `sinred_${Date.now() % 1_000_000}`;
  await entrar(page, emailUnico("sinred"));
  await expect(page).toHaveURL(/\/bienvenida$/);
  await completarBienvenida(page, { usuario, legal: true });

  // En la beta, todo el mundo tiene el Pase: se activa en el perfil (ya estamos en él).
  await abrirAjuste(page, "Pase del Camino");
  const listo = page.waitForEvent("dialog");
  await page.getByRole("button", { name: "Activar en este dispositivo" }).click();
  const aviso = await listo;
  expect(aviso.message()).toContain("Listo para ir sin cobertura");
  await aviso.accept();
  await expect(page.getByText(/Activado en este dispositivo \(\d+ archivos\)/)).toBeVisible();

  // Se guarda la copia de tus datos al cargar con red.
  await irA(page, "hoy");
  await page.reload();
  await expect(page.locator('a[role="tab"][href="/hoy"]')).toBeVisible({ timeout: 20_000 });

  // Sin red: la app abre igual, con tu ruta y el aviso de que no hay conexión.
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/^Sin conexión\. Ves lo último que guardaste/)).toBeVisible({ timeout: 20_000 });
  await irA(page, "guia");
  await expect(page.getByText(/qué llevar/i).first()).toBeVisible();

  // Con red otra vez, se puede quitar y se borra la copia.
  await context.setOffline(false);
  await irA(page, "perfil");
  await abrirAjuste(page, "Pase del Camino");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Quitar el modo sin conexión" }).click();
  await expect(page.getByRole("button", { name: "Activar en este dispositivo" })).toBeVisible();
  expect(await page.evaluate(() => caches.has("compostela-sin-conexion-v1"))).toBe(false);
});

/** La llamada a la Edge Function «avisar» (aviso push) que sale del navegador. */
const esAvisar = (url: string) => new URL(url).pathname === "/functions/v1/avisar";

test("aviso de actividad: marcar «Hoy estoy en…» llama a avisar con tipo etapa (y quitarla no)", async ({ browser }, info) => {
  const sufijo = Date.now() % 1_000_000;
  // Ruta solo de esta prueba; en el reintento, otra (los del primer intento siguen marcados).
  const ruta = info.retry ? /Camino del Norte/ : /Camino Portugués de la Costa/;
  const salida = hoyEnEspana(); // el viaje empieza hoy: se puede marcar la etapa

  /** Alta de un peregrino que ya está caminando hoy. */
  async function peregrino(nombre: string) {
    const p = await browser.newPage();
    await entrar(p, emailUnico(nombre));
    await completarBienvenida(p, { usuario: `${nombre}_${sufijo}`, legal: true, ruta, salida });
    // Cualquier diálogo (p. ej. «No se ha marcado») sería un fallo de la pantalla.
    const dialogos: string[] = [];
    p.on("dialog", (d) => {
      dialogos.push(d.message());
      d.dismiss().catch(() => {});
    });
    // Peticiones a «avisar» que salen del navegador (sin datos personales: solo el cuerpo).
    const llamadas: unknown[] = [];
    p.on("request", (r) => {
      if (esAvisar(r.url()) && r.method() === "POST") llamadas.push(r.postDataJSON());
    });
    return { p, dialogos, llamadas };
  }

  /** Pulsa «Estoy en esta etapa» en Hoy y devuelve la respuesta de «avisar». */
  async function marcarEnHoy(p: Page) {
    await irA(p, "hoy");
    const respuesta = p.waitForResponse((r) => esAvisar(r.url()) && r.request().method() === "POST", { timeout: 30_000 });
    await p.getByRole("button", { name: "Estoy en esta etapa" }).click();
    const r = await respuesta;
    expect(r.request().postDataJSON()).toEqual({ tipo: "etapa" });
    // La pantalla queda bien: etapa marcada y el botón ya no se puede repetir.
    await expect(p.getByRole("button", { name: "Ya estás en esta etapa" })).toBeVisible({ timeout: 20_000 });
    await expect(p.getByText("Marcada hoy")).toBeVisible();
    return r;
  }

  // 1. Ana marca su etapa con la función caída: la etapa se guarda igual y no sale ningún error.
  const ana = await peregrino("ana");
  await ana.p.route((u) => esAvisar(u.href), (r) =>
    r.request().method() === "POST"
      ? r.fulfill({
          status: 500,
          contentType: "application/json",
          headers: { "Access-Control-Allow-Origin": "*" },
          body: '{"error":"No se ha podido avisar"}',
        })
      : r.continue(),
  );
  const caida = await marcarEnHoy(ana.p);
  expect(caida.status()).toBe(500);
  expect(ana.dialogos).toEqual([]);

  // 2. Quitar la etapa (Ruta → «¿Dónde estás hoy?») no avisa a nadie; volver a marcarla, sí.
  await irA(ana.p, "ruta");
  await expect(ana.p.getByText(/^Hoy estás en: Etapa/)).toBeVisible({ timeout: 20_000 });
  const antes = ana.llamadas.length;
  await ana.p.getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(ana.p.getByRole("button", { name: "Estoy aquí hoy" })).toBeVisible({ timeout: 20_000 });
  await ana.p.waitForTimeout(1500);
  expect(ana.llamadas.length).toBe(antes);
  await ana.p.getByRole("button", { name: "Estoy aquí hoy" }).click();
  await expect(ana.p.getByText(/^Hoy estás en: Etapa/)).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => ana.llamadas.length).toBe(antes + 1);

  // Cambiarla en Ruta se ve en Hoy sin recargar la página.
  await ana.p.getByRole("button", { name: /^Etapa de hoy/ }).click();
  await ana.p.getByRole("radio", { name: /^Etapa 3:/ }).click();
  await ana.p.getByRole("button", { name: "Cambiar etapa" }).click();
  await expect(ana.p.getByText(/^Hoy estás en: Etapa 3:/)).toBeVisible();
  await irA(ana.p, "hoy");
  await expect(ana.p.getByText(/^ETAPA 3 DE/)).toBeVisible();
  await expect(ana.p.getByText("Marcada hoy")).toBeVisible();
  expect(ana.llamadas.at(-1)).toEqual({ tipo: "etapa" });
  expect(ana.dialogos).toEqual([]);
  await ana.p.unroute((u) => esAvisar(u.href));

  // 3. Blas y Celia se ponen en la misma etapa hoy: con el tercero ya hay
  //    3 personas y la función real (Supabase local) responde siempre igual,
  //    sin decir cuánta gente hay ni a quién se avisa.
  const blas = await peregrino("blas");
  const r2 = await marcarEnHoy(blas.p);
  expect(r2.status()).toBe(200);
  expect(await r2.json()).toEqual({ ok: true });

  const celia = await peregrino("celia");
  const r3 = await marcarEnHoy(celia.p);
  expect(r3.status()).toBe(200);
  expect(await r3.json()).toEqual({ ok: true });
  expect(blas.dialogos).toEqual([]);
  expect(celia.dialogos).toEqual([]);

  // 4. Volver a cargar no repite el aviso: la etapa ya está marcada.
  await celia.p.reload();
  await expect(celia.p.getByRole("button", { name: "Ya estás en esta etapa" })).toBeVisible({ timeout: 20_000 });
  expect(celia.llamadas).toEqual([{ tipo: "etapa" }]);

  await ana.p.close();
  await blas.p.close();
  await celia.p.close();
});

test("Ajustes → Avisos: el interruptor «Tu etapa» se guarda en el servidor", async ({ page }) => {
  // El navegador robot no puede suscribirse a un servicio de push real: se
  // simula que este dispositivo ya tiene los avisos activos. No se registra
  // ninguna suscripción en el servidor.
  await page.addInitScript(() => {
    const suscripcion = {
      endpoint: "https://fcm.googleapis.com/fcm/send/prueba-e2e",
      toJSON: () => ({ keys: {} }),
      unsubscribe: async () => true,
    };
    const registro = { pushManager: { getSubscription: async () => suscripcion } };
    navigator.serviceWorker.getRegistration = (async () => registro) as never;
    // Chromium sin pantalla deniega las notificaciones por defecto. «default»
    // (ni concedido ni denegado) basta para ver las preferencias y evita que la
    // app vuelva a registrar esta suscripción falsa al cambiar de idioma.
    Object.defineProperty(Notification, "permission", { get: () => "default" });
    if (!("PushManager" in window)) Object.defineProperty(window, "PushManager", { value: class {} });
  });
  await page.route("**/rest/v1/rpc/aviso_push_activo", (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: "true" }),
  );

  const usuario = `avisos_${Date.now() % 1_000_000}`;
  await entrar(page, emailUnico("avisos"));
  await completarBienvenida(page, { usuario, legal: true });

  // Ya estamos en el perfil: los avisos con sus preferencias.
  await abrirAjuste(page, "Avisos");
  await expect(page.getByText("Avisos activados en este móvil. Elige cuáles quieres:")).toBeVisible({ timeout: 20_000 });
  const tuEtapa = page.getByRole("radio", { name: /^Tu etapa/ });
  await expect(tuEtapa).toHaveAttribute("aria-checked", "true"); // activado por defecto

  const guardado = page.waitForRequest(
    (r) => new URL(r.url()).pathname === "/rest/v1/perfiles" && r.method() === "PATCH" && r.postDataJSON()?.aviso_actividad === false,
  );
  await tuEtapa.click();
  await expect(tuEtapa).toHaveAttribute("aria-checked", "false");
  const peticion = await guardado;
  // Solo cambia esta preferencia; las demás siguen como estaban.
  expect(peticion.postDataJSON()).toMatchObject({ aviso_actividad: false, aviso_mensajes: true, aviso_grupos: true, aviso_conexiones: true });
  await (await peticion.response())?.finished();

  // Tras recargar, viene del servidor: sigue apagado.
  await page.reload();
  await abrirAjuste(page, "Avisos");
  await expect(page.getByRole("radio", { name: /^Tu etapa/ })).toHaveAttribute("aria-checked", "false", { timeout: 20_000 });

  // Y se puede volver a encender.
  await page.getByRole("radio", { name: /^Tu etapa/ }).click();
  await expect(page.getByRole("radio", { name: /^Tu etapa/ })).toHaveAttribute("aria-checked", "true");
});

test("los avisos se ofrecen al entrar y, con «Ahora no», quedan a mano en Chats", async ({ page }) => {
  // Navegador simulado: permiso sin decidir hasta que se pulsa el botón.
  await page.addInitScript(() => {
    let permiso = localStorage.getItem("prueba:permiso") ?? "denied"; // durante el alta, sin ofertas
    let sus: unknown = null;
    const suscripcion = { endpoint: "https://fcm.googleapis.com/fcm/send/prueba-e2e", toJSON: () => ({ keys: { p256dh: "p", auth: "a" } }), unsubscribe: async () => true };
    const registro = { pushManager: { getSubscription: async () => sus, subscribe: async () => (sus = suscripcion) } };
    navigator.serviceWorker.getRegistration = (async () => registro) as never;
    navigator.serviceWorker.register = (async () => registro) as never;
    Object.defineProperty(navigator.serviceWorker, "ready", { get: async () => registro });
    Object.defineProperty(Notification, "permission", { get: () => permiso });
    Notification.requestPermission = (async () => (permiso = "granted")) as never;
    if (!("PushManager" in window)) Object.defineProperty(window, "PushManager", { value: class {} });
  });
  await page.route("**/rest/v1/rpc/aviso_push_activo", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "true" }));
  let registros = 0;
  await page.route("**/rest/v1/rpc/registrar_aviso_push", (r) => {
    registros++;
    return r.fulfill({ status: 204 });
  });

  await entrar(page, emailUnico("campana"));
  await completarBienvenida(page, { usuario: `campana_${Date.now() % 1_000_000}`, legal: true });
  await irA(page, "hoy");
  await page.evaluate(() => localStorage.setItem("prueba:permiso", "default"));
  await page.reload();
  await expect(page.getByText("¿Te avisamos?")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Ahora no" }).click();
  expect(registros).toBe(0);

  await irA(page, "chats");
  await expect(page.getByText("Tienes los avisos apagados: no sabrás cuándo te escriben.")).toBeVisible();
  await page.getByRole("button", { name: "Activar avisos" }).click();
  await expect(page.getByText("Tienes los avisos apagados: no sabrás cuándo te escriben.")).toHaveCount(0);
  expect(registros).toBe(1);
});

test("perfil oculto: Descubre lo dice y se puede volver a aparecer", async ({ page }) => {
  await entrar(page, emailUnico("oculta"));
  await completarBienvenida(page, { usuario: `oculta_${Date.now() % 1_000_000}`, legal: true });
  await abrirAjuste(page, "Privacidad y seguridad");
  await page.getByRole("radio", { name: /Mostrar mi perfil en Descubre/ }).click();
  await irA(page, "descubre");
  await expect(page.getByText(/^Estás oculto: nadie te ve/)).toBeVisible();
  await page.getByRole("button", { name: "Volver a aparecer en Descubre" }).click();
  await expect(page.getByText(/^Estás oculto: nadie te ve/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Gente del Camino")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/^Estás oculto: nadie te ve/)).toHaveCount(0);
});

test("preparar otro Camino: guarda el viaje anterior y deja la credencial en blanco", async ({ page }) => {
  await entrar(page, emailUnico("repite"));
  await completarBienvenida(page, {
    usuario: `repite_${Date.now() % 1_000_000}`,
    legal: true,
    ruta: /Camino Inglés/,
    salida: hoyEnEspana(),
  });
  // Marcar la última etapa la sella: ha llegado a Santiago.
  await irA(page, "ruta");
  await page.getByRole("button", { name: /^Etapa de hoy/ }).click();
  await page.getByRole("radio", { name: /Santiago/ }).last().click();
  // Se pregunta antes: si dice que no, no se marca.
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Estoy aquí hoy" }).click();
  await expect(page.getByText(/^Hoy estás en:/)).toHaveCount(0);
  page.once("dialog", (d) => {
    expect(d.message()).toContain("¿Has llegado a Santiago");
    void d.accept();
  });
  await page.getByRole("button", { name: "Estoy aquí hoy" }).click();
  await expect(page.getByText(/^Hoy estás en:/)).toBeVisible();
  await irA(page, "hoy");
  await expect(page.getByText(/¡Has llegado a/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Camino terminado", { exact: true })).toBeVisible();

  // Fue sin querer: se quita el sello y el viaje sigue en marcha, también al recargar.
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Aún no he llegado" }).click();
  await expect(page.getByText(/¡Has llegado a/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/^DÍA 1 DE/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/¡Has llegado a/)).toHaveCount(0);

  await irA(page, "ruta");
  await page.getByRole("button", { name: /^Etapa de hoy/ }).click();
  await page.getByRole("radio", { name: /Santiago/ }).last().click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Estoy aquí hoy" }).click();
  await expect(page.getByText(/^Hoy estás en:/)).toBeVisible();
  await irA(page, "hoy");
  await expect(page.getByText(/¡Has llegado a/)).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Preparar otro Camino" }).click();
  await page.getByLabel("Fecha de salida").fill(fechaDentroDe(60));
  await page.getByRole("button", { name: "Empezar a prepararlo" }).click();

  // Misma ruta: sin guardar el viaje aparte, el sello viejo contaría en el nuevo.
  await expect(page.getByText("Tu primera etapa", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/¡Has llegado a/)).toHaveCount(0);
  await expect(page.getByText("Tus Caminos", { exact: true })).toBeVisible();
  await expect(page.getByText(/1 etapas · \d+ km/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Tus Caminos", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/¡Has llegado a/)).toHaveCount(0);
});
