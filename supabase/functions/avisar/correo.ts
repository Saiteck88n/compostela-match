// Correo a quien modera cuando entra una denuncia o una reclamación. No dice quién denuncia, a
// quién ni qué ha pasado: para eso hay que entrar en la app.
export type Novedad = "denuncia" | "reclamacion";
const ASUNTO: Record<Novedad, string> = {
  denuncia: "Yagora: hay una denuncia por revisar",
  reclamacion: "Yagora: hay una reclamación por revisar",
};

function textos(que: Novedad) {
  const lineas = [
    que === "denuncia" ? "Ha entrado una denuncia nueva en Yagora." : "Alguien ha reclamado una decisión de moderación.",
    "Entra en la app y abre Perfil → Moderación para revisarla.",
  ];
  const pie = "Recibes este correo porque moderas Yagora. Puedes apagarlo en Perfil → Moderación.";
  const enlace = "https://yagora.app/moderacion";
  return {
    text: `${lineas.join("\n\n")}\n\n${enlace}\n\n${pie}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1C2F42;max-width:480px">${
      lineas.map((l) => `<p>${l}</p>`).join("")
    }<p><a href="${enlace}" style="display:inline-block;background:#F0B92B;color:#1C2F42;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Abrir Moderación</a></p><p style="font-size:13px;color:#4A5B6B">${pie}</p></div>`,
  };
}

/** Uno por persona, para que nadie vea la dirección de otra. Devuelve cuántos han salido. */
export async function correoModeracion(
  que: Novedad,
  destinos: string[],
  fallo: (e: unknown) => void,
): Promise<number> {
  const clave = Deno.env.get("RESEND_API_KEY");
  const remitente = Deno.env.get("CORREO_REMITENTE");
  if (destinos.length === 0) return 0;
  if (!clave || !remitente) {
    fallo({ code: "sin_configurar" });
    return 0;
  }
  let enviados = 0;
  for (const to of destinos) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: remitente, to: [to], subject: ASUNTO[que], ...textos(que) }),
        signal: AbortSignal.timeout(10_000),
      });
      if (r.ok) enviados++;
      else fallo({ status: r.status });
    } catch (e) {
      fallo(e);
    }
  }
  return enviados;
}
