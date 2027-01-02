import type { Metadata } from "next";
import type { ReactNode } from "react";
import { type Idioma, IDIOMAS_LEGALES, soloEn, traductor } from "@/i18n";
import { CambiarCookies } from "@/components/BannerCookies";
import { PaginaLegal, textoResponsable, type Seccion } from "@/components/PaginaLegal";
import { ENTRADILLA_EN, SECCIONES_EN, seccionCookiesEn } from "./privacidad-en";

/** El texto legal está en español y en inglés; título y descripción, en todos los idiomas. */
export function metadatosPrivacidad(idioma: Idioma): Metadata {
  const t = traductor(idioma);
  return {
    title: t("Privacidad · Yagora"),
    description: t("Qué datos guarda Yagora, para qué, quién los ve y cómo borrarlos."),
    ...soloEn(IDIOMAS_LEGALES, idioma, "/privacidad"),
  };
}

// Cada punto describe lo que hace la app de verdad (ver supabase/migrations).
// Si cambia el comportamiento, se cambia aquí, en privacidad-en.tsx y la fecha
// de actualización.
export const SECCIONES: Seccion[] = [
  {
    titulo: "Quién es responsable",
    contenido: <p>{textoResponsable()}</p>,
  },
  {
    titulo: "Qué datos guardamos",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>Tu email, solo para enviarte el código de acceso. Nunca se muestra a nadie.</li>
        <li>
          Tu perfil: nombre de usuario, fecha de nacimiento (para comprobar que eres mayor de edad), tus fotos,
          descripción, idiomas, cómo caminas, ruta, fechas y paradas.
        </li>
        <li>
          Si eliges el motivo espiritual y das tu consentimiento expreso, tus creencias. Es un dato especialmente
          protegido: sin ese consentimiento no se guarda, y puedes retirarlo cuando quieras.
        </li>
        <li>Con quién has elegido caminar o a quién has pasado, tus conexiones, mensajes, grupos y los gastos que apuntéis en ellos.</li>
        <li>La etapa en la que dices estar hoy, si la marcas (solo ese día).</li>
        <li>
          Si activas «Gente cerca ahora», tu ruta y la zona aproximada en la que estás (6 horas), y cuántas veces has cambiado
          de zona en las últimas 24 horas, para evitar abusos.
        </li>
        <li>
          Tu credencial (etapas selladas y el día) y tus Caminos anteriores (ruta, fechas y etapas). Solo los ves tú. Los
          Caminos anteriores puedes borrarlos uno a uno; todo se borra con tu cuenta.
        </li>
        <li>Bloqueos y denuncias que hagas, y la copia de los mensajes o del nombre y la descripción del grupo denunciados. Si moderación oculta tu perfil o tus fotos: el motivo, la decisión y tu reclamación, hasta un año después de resolverse si se levanta; si no, mientras exista la cuenta (el texto de la reclamación, un año).</li>
        <li>
          Si pides verificar tu perfil: un selfie haciendo el gesto que te pedimos. Solo lo ves tú y las personas de
          moderación, que lo comparan a mano con tu foto (sin reconocimiento facial automático, así que no es un dato
          biométrico). Se borra al decidir; si nadie decide en 14 días, la solicitud caduca y el selfie se borra.
          Guardamos el gesto, el resultado (verificado o no) y las fechas.
        </li>
        <li>Qué aceptaste y cuándo (normas, términos y privacidad).</li>
      </ul>
    ),
  },
  {
    titulo: "Para qué y con qué base legal",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>
          Prestarte el servicio: mostrarte peregrinos y grupos compatibles, conectar y hablar. Base: el contrato
          que aceptas al registrarte (art. 6.1.b del RGPD).
        </li>
        <li>
          Mantener la comunidad segura: moderar denuncias, ocultar perfiles y evitar abusos. Base: nuestro
          interés legítimo y el de las demás personas usuarias (art. 6.1.f).
        </li>
        <li>Tus creencias, solo con tu consentimiento explícito (art. 9.2.a).</li>
        <li>
          Verificar tu perfil (voluntario): tu consentimiento (art. 6.1.a), que retiras cuando quieras borrando la
          cuenta o pidiéndolo; la marca se quita también al cambiar de foto.
        </li>
        <li>
          Buscar gente cerca (voluntario): tu consentimiento (art. 6.1.a), que das cada vez que lo activas y retiras con
          «Quitar» en Descubre.
        </li>
      </ul>
    ),
  },
  {
    titulo: "Quién ve qué",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>
          Quien aún no es tu conexión ve tu nombre de usuario, fotos, descripción, idiomas, cómo caminas, tu tramo
          de edad (no la edad exacta) y la semana en que empiezas (no el día).
        </li>
        <li>
          Si eliges «Caminar juntos» con alguien, esa persona puede ver tu perfil y que quieres caminar con ella, aunque no te haya
          elegido o te haya pasado. Si dice que no, no te lo contamos.
        </li>
        <li>
          Si alguien te denuncia, nuestro equipo de moderación puede ver las fotos de tu perfil, también las que tenías al denunciarte, mientras revisa la denuncia.
          Si es por contenido sexual o violento, las demás personas pueden dejar de ver tus fotos hasta que se revise.
        </li>
        <li>
          Las fotos que subiste y ya no usas las borra el equipo de moderación al revisar la cola, pasado un día. Para poder
          borrarlas tiene acceso a esos ficheros.
        </li>
        <li>
          Tu género no se enseña. Si es hombre o mujer, te preguntamos si quieres salir cuando alguien filtre por él en
          Descubre: solo sales si dices que sí, y quien te encuentre así sabrá cuál es. Lo cambias cuando quieras en tu perfil.
          También lo usamos para «Solo mujeres»: quien activa esa opción solo ve a mujeres, así que puede deducir que lo eres.
        </li>
        <li>Tus conexiones ven además tu edad y tus fechas. La conexión caduca 7 días después del viaje.</li>
        <li>
          Si pides plaza en un grupo, quien lo organiza ve además, mientras decide: tu ruta y desde dónde sales, qué paradas te
          gustan, dónde prefieres dormir, tu forma de ser, si madrugas, si tu perfil está verificado y desde qué mes estás en
          Yagora.
        </li>
        <li>
          En un grupo, sus miembros ven tu nombre y lo que escribes. La foto del grupo, si quien organiza pone una, solo la ven
          sus miembros (y nuestro equipo, si alguien denuncia el grupo). En «Gastos» ven también qué se ha apuntado, quién pagó y
          cuánto le toca a cada persona: son solo cuentas, sin datos bancarios ni movimientos de dinero. Se ve
          también quién apunta o quita un gasto. Si sales del grupo, tu nombre sigue en los gastos en los que estabas. Se borran con el
          grupo; si borras tu cuenta antes, se quitan tu nombre y lo que escribiste, y quedan solo los importes para que las cuentas de
          las demás personas sigan cuadrando.
        </li>
        <li>
          Si una conexión te invita a su grupo, solo entras si aceptas. Si dices que no, no se lo contamos. La invitación
          caduca a los 30 días y su registro se borra con el grupo.
        </li>
        <li>
          Nadie ve tu email. Tu posición tampoco: si pulsas «Dónde estoy» en el mapa o activas «Sellar sola al
          llegar», se usa solo en tu móvil para centrar el mapa, sugerirte la etapa o sellarla al llegar a su final. No
          la guardamos ni la enviamos: solo se guarda el número de etapa, como cuando la marcas a mano.
        </li>
        <li>
          Si usas «Empezar a caminar», tu móvil mide con su GPS la distancia, el tiempo y el ritmo hasta que pausas o terminas.
          En la app instalada sigue con la pantalla apagada, con un aviso a la vista si permites las notificaciones; en el navegador, solo con la página abierta.
          Tu posición no se guarda ni se envía: en el móvil quedan los kilómetros y los tiempos de tus últimas 60 caminatas,
          hasta que las borres, cierres sesión o borres la cuenta. En Android, si das el permiso, una ventana flotante enseña encima de
          otras apps tu etapa y el nombre de quien te ha escrito, nunca el texto. Con el bloqueo de la app puesto no salen nombres, y puedes quitarla cuando quieras.
        </li>
        <li>
          Si usas el filtro «Gente cerca ahora», tu móvil calcula con su GPS en qué zona de tu ruta estás (bloques de unas 3
          etapas) y nos envía solo la ruta y el número de zona, nunca tu posición. Quien también lo tenga activado en la misma
          zona puede encontrarte. No le decimos cuál es, pero puede deducir la zona aproximada en la que estás. Lo activas tú cada vez, se quita al quitar el filtro y deja
          de usarse a las 6 horas; después se borra.
        </li>
        <li>
          Si marcas «Hoy estoy en…», solo tus conexiones ven en qué etapa estás. El resto ve cuánta gente hay en
          cada etapa, sin nombres y solo si son 3 o más. Se borra al acabar el día.
        </li>
        <li>
          Si activas el «Modo sin conexión», se guarda en tu navegador una copia de la app y de tus datos (perfil, etapa
          de hoy, credencial y quedadas) para verlos sin cobertura. Esa copia no sale de tu dispositivo y se borra al
          quitar el modo o al cerrar sesión.
        </li>
        <li>
          Si activas el bloqueo de la app con huella, cara o PIN, los comprueba tu móvil. Nosotros no recibimos ni
          guardamos esos datos: la app solo sabe si el móvil te ha reconocido.
        </li>
        <li>Si bloqueas a alguien, dejáis de veros los dos.</li>
      </ul>
    ),
  },
  {
    titulo: "Lo que no hacemos",
    contenido: (
      <p>
        No vendemos ni cedemos tus datos, no hay publicidad y no usamos cookies de seguimiento ni rastreadores.
        Para saber cuántas visitas tiene esta web pública (no la app) usamos Cloudflare Web Analytics, que cuenta páginas vistas de forma
        agregada, sin cookies y sin identificarte. Las fotos se guardan sin datos de ubicación y las demás personas solo las ven mediante enlaces que caducan a los 10 minutos.
      </p>
    ),
  },
  {
    titulo: "Quién nos ayuda a prestarlo",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>Supabase: base de datos, fotos y acceso, en servidores de Irlanda (Unión Europea).</li>
        <li>Cloudflare: aloja la web y la versión web de la app, gestiona el dominio yagora.app, los protege de programas automáticos y mide las visitas de la web pública de forma agregada y sin cookies (Web Analytics).</li>
        <li>Resend: envía los emails con el código de acceso.</li>
        <li>Mapa: el fondo se descarga de OpenStreetMap o de nuestro almacenamiento en Cloudflare (UE/EE. UU.). Quien lo sirve recibe tu dirección IP y la zona del mapa que se ve (si pulsas «Dónde estoy» cerca de la ruta, la zona en la que estás), no tu posición exacta.</li>
        <li>
          Expo (650 Industries, EE. UU.), solo en la app para móvil: entrega las actualizaciones. Al abrir la app recibe
          tu dirección IP, un identificador aleatorio de esa instalación, el sistema y la versión, y, si una actualización
          falla, el error técnico. No recibe tu nombre, tu email ni tu perfil.
        </li>
        <li>
          MET Norway (Instituto Meteorológico de Noruega): da la previsión del tiempo de tu etapa. Solo recibe las coordenadas del pueblo donde termina
          la etapa, nunca las tuyas.
        </li>
        <li>
          Avisos (solo si los aceptas; te los ofrecemos al entrar y los apagas cuando quieras en Perfil → Avisos): el servicio de avisos de tu navegador (Google, Apple,
          Mozilla o Microsoft) entrega la notificación cifrada. Guardamos la dirección de ese servicio para tu
          dispositivo, sus claves públicas, el idioma y la fecha, hasta que desactives los avisos, cierres sesión o
          borres la cuenta. Si vuelves a entrar con tu cuenta en ese dispositivo y los tenías puestos, se activan de
          nuevo. El aviso dice quién te escribe o qué grupo, nunca el texto del mensaje, y puede verse
          en la pantalla de bloqueo.
        </li>
      </ul>
    ),
  },
  {
    titulo: "Datos fuera de la Unión Europea",
    contenido: (
      <p>
        La base de datos está en la Unión Europea. Algunos proveedores (Cloudflare, Resend, Expo y los servicios de avisos)
        son empresas de EE. UU. y pueden tratar datos allí. Lo hacen con las garantías que exige el RGPD: el Marco de
        Privacidad de Datos UE-EE. UU. o las cláusulas contractuales tipo de la Comisión Europea.
      </p>
    ),
  },
  {
    titulo: "Cuánto tiempo",
    contenido: (
      <ul className="list-disc pl-5 space-y-1">
        <li>
          Tu cuenta y tu perfil, hasta que los borres. Si pasas 6 meses sin abrir la app, tu perfil deja de mostrarse
          en Descubre hasta que vuelvas. Guardamos solo el día de tu última actividad, sin hora.
        </li>
        <li>
          Mensajes: se borran 30 días después de que termine la conexión y, en cualquier caso, a los 180 días.
        </li>
        <li>
          Grupos y su chat: se puede escribir hasta un mes después del fin del viaje y leer tres meses más; luego se borran. Los
          grupos sin fecha se borran un año después de crearse. Los mensajes, en cualquier caso, a los 180 días.
        </li>
        <li>
          Foto de un grupo: hasta que quien la puso la cambie o la quite. Si el grupo se cierra o cambia quien organiza, deja
          de verse al momento, y el fichero se borra cuando esa persona vuelve a abrir sus grupos o borra su cuenta, o en la
          limpieza de fotos que ya no se usan.
        </li>
        <li>
          Opiniones que nos envías desde la app («Envíanos tu opinión»): dos años, o hasta que borres tu cuenta. Solo
          las lee el equipo de Yagora. Base: nuestro interés legítimo en mejorar el servicio.
        </li>
        <li>
          Copias de mensajes y textos de grupos denunciados: un año después de resolver la denuncia, aunque quien los escribió haya
          borrado su cuenta. Si quien denuncia borra su cuenta y quedan fotos por revisar, la denuncia sigue sin su nombre ni su texto. Qué fotos se denunciaron: un año si no se retiraron; si se retiraron, mientras exista la cuenta, para que no se vuelvan a poner.
        </li>
        <li>
          Si una cuenta es suspendida por moderación, o se borra mientras está oculta, guardamos una huella irreversible de su email (no el email) para
          que no pueda volver a registrarse sin revisión. Base: nuestro interés legítimo en proteger la comunidad.
        </li>
      </ul>
    ),
  },
  {
    titulo: "Tus derechos",
    contenido: (
      <>
        <p>Desde la pestaña Perfil, en «Tu cuenta», puedes hacerlo tú en cualquier momento:</p>
        <ul className="list-disc pl-5 space-y-1 mt-1">
          <li>Descargar todos tus datos (acceso y portabilidad).</li>
          <li>Cambiar tu perfil (rectificación) u ocultarte de Descubre.</li>
          <li>Retirar el consentimiento sobre tus creencias.</li>
          <li>Borrar tu cuenta con todo su contenido (supresión).</li>
        </ul>
        <p className="mt-2">
          Para oponerte a un tratamiento o pedir su limitación, escribe a privacidad@yagora.app; respondemos en un mes como máximo. Si no te
          respondemos bien, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).
        </p>
      </>
    ),
  },
  {
    titulo: "Menores",
    contenido: <p>Yagora es solo para mayores de 18 años. La edad se comprueba con la fecha de nacimiento.</p>,
  },
];

/** `boton`: el de cambiar la elección, en el idioma de la página. */
export function seccionCookies(boton: ReactNode): Seccion {
  return {
    id: "cookies",
    titulo: "Cookies y datos en tu dispositivo",
    contenido: (
      <>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Cookie necesaria: «cf_clearance», de Cloudflare. Distingue a las personas de los programas automáticos que
            atacan webs. Se pone en www.yagora.app y en yagora.app y dura hasta un año. Es
            estrictamente necesaria para la seguridad, así que no hace falta pedir permiso (art. 22.2 de la LSSI). Base: nuestro interés legítimo en proteger el servicio (art. 6.1.f del RGPD).
          </li>
          <li>
            Cookies opcionales (medir visitas con cookies, publicidad): ninguna. Si algún día añadimos alguna, la
            explicaremos aquí, te preguntaremos de nuevo y solo la usaremos si la aceptas.
          </li>
          <li>
            Tu respuesta al aviso de cookies: se guarda solo en tu navegador durante un año, para no preguntarte en cada
            visita.
          </li>
          <li>
            En la app se guarda en tu dispositivo lo necesario para que funcione: tu sesión (hasta que la cierres), el
            idioma, la lista de la mochila, los avisos que ya has visto, tus ajustes y, si entras con un enlace de
            invitación, su código (sirve durante un día). Si activas el «Modo sin conexión», también una copia de la app y
            de tus datos (ver «Quién ve qué»). Lo que no tiene plazo se queda hasta que lo borres.
          </li>
          <li>
            La app para móvil guarda además un identificador aleatorio de esa instalación, que usa Expo para entregar las
            actualizaciones. Se queda hasta que borres los datos de la app o la desinstales.
          </li>
          <li>
            Al pedir el código de acceso, Cloudflare Turnstile comprueba que no eres un programa automático. Para ello
            recibe datos técnicos de tu navegador y tu dirección IP.
          </li>
        </ul>
        <p className="mt-2">
          Puedes borrar todo esto cuando quieras desde los ajustes de tu navegador (o borrando los datos de la app, si la tienes
          instalada); tendrás que volver a entrar en la app.
        </p>
        {boton}
      </>
    ),
  };
}

export function Privacidad({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  const en = idioma === "en";
  const boton = (
    <span lang={idioma}>
      <CambiarCookies texto={t("Cambiar mi elección de cookies")} />
    </span>
  );
  const secciones = en ? SECCIONES_EN : SECCIONES;
  // Justo después de «Lo que no hacemos» (las dos versiones llevan el mismo orden).
  const corte = SECCIONES.findIndex((s) => s.titulo === "Lo que no hacemos") + 1;
  return (
    <PaginaLegal
      idioma={idioma}
      ruta="/privacidad"
      titulo={t("Privacidad")}
      idiomaTexto={en ? "en" : "es"}
      entradilla={
        en ? (
          ENTRADILLA_EN
        ) : (
          <p>
            Contamos de forma clara qué datos guarda Yagora, para qué y cómo controlarlos. Si algo no se
            entiende, escríbenos.
          </p>
        )
      }
      secciones={[...secciones.slice(0, corte), en ? seccionCookiesEn(boton) : seccionCookies(boton), ...secciones.slice(corte)]}
      actualizacion={new Date(Date.UTC(2026, 11, 30))}
    />
  );
}
