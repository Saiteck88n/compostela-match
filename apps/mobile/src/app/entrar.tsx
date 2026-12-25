import { C, entraConContrasena, idiomaApp, tr } from "@compostela/core";
import { Redirect } from "expo-router";
import { ChevronLeft, ChevronRight, Mail } from "lucide-react-native";
import { useState } from "react";
import { Text, View } from "react-native";
import { Captcha } from "@/components/Captcha";
import { ConsejoInstalar } from "@/components/ConsejoInstalar";
import { Pantalla } from "@/components/Pantalla";
import { SelectorIdioma } from "@/components/SelectorIdioma";
import { Boton, Campo, Pregunta } from "@/components/ui";
import { CLAVE_CAPTCHA } from "@/lib/captcha";
import { t } from "@/lib/estilo";
import { useBorrador } from "@/lib/borrador";
import { usePerfil } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Supabase manda códigos de 8 dígitos; se aceptan también los de 6 de antes. */
const LARGO_CODIGO = 8;
const LARGO_MINIMO = 6;

/**
 * Entrar sin contraseña: te mandamos un código de 6 dígitos por email.
 * Sirve igual para crear cuenta que para volver a entrar.
 */
export default function Entrar() {
  const { sesion } = usePerfil();
  // Sobreviven a cambiar el idioma (que vuelve a pintar la app).
  const [email, setEmail] = useBorrador("entrar.email", "");
  const [codigo, setCodigo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [enviado, setEnviado] = useBorrador("entrar.enviado", false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  /** Token del captcha (de un solo uso) y contador para pedir uno nuevo. */
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [vueltaCaptcha, setVueltaCaptcha] = useState(0);
  const faltaCaptcha = !!CLAVE_CAPTCHA && !captcha;

  if (!supabase || sesion) return <Redirect href="/" />;
  const sb = supabase;
  const emailLimpio = email.trim().toLowerCase();
  const conContrasena = entraConContrasena(emailLimpio);

  async function pedirCodigo() {
    setError("");
    setOcupado(true);
    const { error: e } = await sb.auth.signInWithOtp({
      email: emailLimpio,
      options: { shouldCreateUser: true, captchaToken: captcha ?? undefined },
    });
    setOcupado(false);
    // El token ya se ha gastado: si hay que repetir, hará falta otro.
    if (CLAVE_CAPTCHA) {
      setCaptcha(null);
      setVueltaCaptcha((n) => n + 1);
    }
    // No distinguimos "no existe" de "sí existe": no revelamos qué emails
    // tienen cuenta. Solo avisamos de límites o fallos de red.
    if (e && e.status === 429) {
      setError(tr("Has pedido demasiados códigos. Espera unos minutos y vuelve a probar."));
      return;
    }
    if (e) {
      setError(tr("No hemos podido enviar el código. Revisa el email y tu conexión."));
      return;
    }
    setEnviado(true);
  }

  /** Solo la cuenta de prueba de las tiendas (ver packages/core/src/revision.ts). */
  async function entrarConContrasena() {
    setError("");
    setOcupado(true);
    const { error: e } = await sb.auth.signInWithPassword({
      email: emailLimpio,
      password: contrasena,
      options: { captchaToken: captcha ?? undefined },
    });
    setOcupado(false);
    if (CLAVE_CAPTCHA) {
      setCaptcha(null);
      setVueltaCaptcha((n) => n + 1);
    }
    if (e) setError(tr("No hemos podido entrar. Revisa el email y la contraseña."));
  }

  async function verificar() {
    setError("");
    setOcupado(true);
    const { error: e } = await sb.auth.verifyOtp({ email: emailLimpio, token: codigo, type: "email" });
    setOcupado(false);
    if (e) setError(tr("El código no es correcto o ha caducado. Pide uno nuevo si hace falta."));
    // Si va bien, el cambio de sesión nos lleva solo a la bienvenida o a la app.
  }

  return (
    <Pantalla>
      <SelectorIdioma />
      <ConsejoInstalar />
      <View style={{ gap: 24 }}>
        <View style={{ alignItems: "center", gap: 8 }}>
          <Mail size={28} color={C.sky} />
          <Text style={[t.titulo, { textAlign: "center" }]}>
            {enviado ? tr("Mira tu correo") : tr("Entra o crea tu cuenta")}
          </Text>
          <Text style={[t.ayuda, { textAlign: "center" }]}>
            {enviado
              ? tr("Te hemos mandado un código de {LARGO_CODIGO} dígitos a {emailLimpio}.", { LARGO_CODIGO, emailLimpio })
              : conContrasena
                ? emailLimpio
                : tr("Sin contraseñas: te mandamos un código al correo cada vez que entres.")}
          </Text>
        </View>

        {!enviado ? (
          <>
            <Pregunta titulo={tr("Tu email")}>
              <Campo
                value={email}
                onChangeText={setEmail}
                placeholder={tr("tu@email.com")}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                accessibilityLabel={tr("Email")}
                onSubmitEditing={() => EMAIL_VALIDO.test(emailLimpio) && !faltaCaptcha && !conContrasena && pedirCodigo()}
              />
            </Pregunta>
            {conContrasena && (
              <Pregunta titulo={tr("Contraseña")}>
                <Campo
                  value={contrasena}
                  onChangeText={setContrasena}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                  textContentType="password"
                  accessibilityLabel={tr("Contraseña")}
                />
              </Pregunta>
            )}
            {!!CLAVE_CAPTCHA && <Captcha key={vueltaCaptcha} idioma={idiomaApp()} alResolver={setCaptcha} />}
            <Boton
              iconDerecha={ChevronRight}
              onPress={conContrasena ? entrarConContrasena : pedirCodigo}
              disabled={ocupado || faltaCaptcha || !EMAIL_VALIDO.test(emailLimpio) || (conContrasena && !contrasena)}
            >
              {conContrasena
                ? ocupado
                  ? tr("Comprobando…")
                  : tr("Entrar")
                : ocupado
                  ? tr("Enviando…")
                  : tr("Enviarme el código")}
            </Boton>
          </>
        ) : (
          <>
            <Pregunta titulo={tr("Código")}>
              <Campo
                value={codigo}
                onChangeText={(v) => setCodigo(v.replace(/\D/g, "").slice(0, LARGO_CODIGO))}
                placeholder="12345678"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={LARGO_CODIGO}
                accessibilityLabel={tr("Código de verificación")}
                style={{ fontSize: 22, letterSpacing: 8, textAlign: "center" }}
              />
            </Pregunta>
            <Boton
              variante="oro"
              iconDerecha={ChevronRight}
              onPress={verificar}
              disabled={ocupado || (codigo.length !== LARGO_CODIGO && codigo.length !== LARGO_MINIMO)}
            >
              {ocupado ? tr("Comprobando…") : tr("Entrar")}
            </Boton>
            <Boton
              variante="texto"
              icon={ChevronLeft}
              onPress={() => {
                setEnviado(false);
                setCodigo("");
              }}
            >
              {tr("Usar otro email o pedir otro código")}
            </Boton>
          </>
        )}

        {error ? <Text style={[t.ayuda, { color: C.coral, textAlign: "center" }]}>{error}</Text> : null}

        <Text style={[t.ayuda, { textAlign: "center", fontSize: 13 }]}>
          {tr("Solo para mayores de 18 años. Tu email nunca se muestra a otros peregrinos.")}
        </Text>
      </View>
    </Pantalla>
  );
}
