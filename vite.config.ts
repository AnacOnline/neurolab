import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  // Relative base + HashRouter keep the static build portable under /neurolab/ on GitHub Pages.
  // Pyodide, the Python archive and the ONNX models are served from public/ at runtime,
  // so the application bundle only contains the React UI and the worker bridge.
  base: './',
  build: {
    chunkSizeWarningLimit: 750,
  },
});
