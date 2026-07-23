import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Renderer de Electron: solo bundlea src/ + index.html.
// El main process y el preload se compilan aparte (ver electron/tsconfig.json)
// porque corren en Node/Electron, no en el navegador.
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: {
    port: 5180,
    strictPort: true,
  },
  build: {
    outDir: "dist",
  },
});
