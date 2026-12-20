import { useMemo } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { CLAVE_CAPTCHA, ORIGEN_CAPTCHA, type PropsCaptcha } from "@/lib/captcha";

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
        onMessage={(e) => alResolver(e.nativeEvent.data || null)}
        style={{ backgroundColor: "transparent" }}
        scrollEnabled={false}
      />
    </View>
  );
}
