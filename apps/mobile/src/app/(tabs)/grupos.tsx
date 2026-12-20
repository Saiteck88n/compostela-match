import { Redirect } from "expo-router";

/** Antigua pestaña Grupos: tus grupos están ahora en Chats → Grupos. */
export default function GruposTab() {
  return <Redirect href="/chats?ver=grupos" />;
}
