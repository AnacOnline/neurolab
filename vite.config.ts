import { fileURLToPath } from 'node:url';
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
  base: './',
  resolve: {
    alias: {
      // Use the ORT build that loads its WASM runtime from ort.env.wasm.wasmPaths
      // (public/vendor/ort) instead of emitting a second 28 MB copy into dist/assets.
      'onnxruntime-web': fileURLToPath(new URL('./node_modules/onnxruntime-web/dist/ort.min.mjs', import.meta.url)),
    },
  },
  build: {
    // MediaPipe Tasks Vision is ~500 kB minified and loaded up front with the engine.
    chunkSizeWarningLimit: 750,
  },
});
