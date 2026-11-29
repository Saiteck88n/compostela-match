import { Redirect } from "expo-router";

/** Una dirección que no existe lleva al inicio (sin la página técnica de expo-router). */
export default function NoEncontrada() {
  return <Redirect href="/" />;
}
