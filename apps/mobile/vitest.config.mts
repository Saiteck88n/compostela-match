import { defineConfig } from "vitest/config";

// Solo para lógica pura (sin React Native). La interfaz se prueba con Maestro.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
