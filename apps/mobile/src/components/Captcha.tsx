import { useMemo } from "react";
import { Linking, View } from "react-native";
import { WebView } from "react-native-webview";
import { CLAVE_CAPTCHA, ORIGEN_CAPTCHA, type PropsCaptcha } from "@/lib/captcha";

/** El WebView solo carga la página del captcha y Cloudflare; el resto se abre fuera. */
const PERMITIDOS = ["about:blank", `${ORIGEN_CAPTCHA}/`, "https://challenges.cloudflare.com/"];
/** Un token de Turnstile: texto largo con letras, números, puntos, guiones y guiones bajos. */
const ES_TOKEN = /^[\w.\-]{20,4096}$/;

/**
 * Captcha de Turnstile en la app nativa: una página mínima dentro de un
 * WebView que devuelve el token con postMessage.
 */
export function Captcha({ alResolver, idioma }: PropsCaptcha) {
  const html = useMemo(
    () => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=listo&render=explicit" async defer></script>
<style>html,body{margin:0;background:transparent;display:flex;justify-content:center}</style></head>
<body><div id="c"></div><script>
function enviar(t){window.ReactNativeWebView.postMessage(t||"")}
function listo(){turnstile.render("#c",{sitekey:${JSON.stringify(CLAVE_CAPTCHA)},language:${JSON.stringify(idioma)},
callback:enviar,"expired-callback":function(){enviar("")},"error-callback":function(){enviar("")}})}
</script></body></html>`,
    [idioma],
  );
  return (
    <View style={{ height: 70 }}>
      <WebView
        source={{ html, baseUrl: ORIGEN_CAPTCHA }}
        originWhitelist={["https://*"]}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(r) => {
          if (PERMITIDOS.some((p) => r.url === p.replace(/\/$/, "") || r.url.startsWith(p))) return true;
          if (r.url.startsWith("https://")) Linking.openURL(r.url).catch(() => {});
          return false;
        }}
        onMessage={(e) => {
          const dato = e.nativeEvent.data;
          alResolver(ES_TOKEN.test(dato) ? dato : null);
        }}
        style={{ backgroundColor: "transparent" }}
        scrollEnabled={false}
      />
    </View>
  );
}
