import { defineConfig } from "vite";
import pkg from "./package.json";

// Tauri expects the development server on a fixed port, and its own
// messages to stay on the screen.
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
