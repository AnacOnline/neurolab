# Pinned runtime assets

Runtime files copied from the exact npm packages pinned in `package.json`. They
are hosted locally so the app never downloads executable WASM/JS from a CDN and
keeps working behind strict networks. Do not edit these files by hand.

## MediaPipe Tasks Vision 1.5.0 (Apache-2.0)

Source package: `@mediapipe/tasks-vision@1.5.0`, folder `wasm/`.

| File here | Copied from | Size (bytes) | SHA-256 |
| --- | --- | ---: | --- |
| `mediapipe/vision_wasm_internal.js` | `node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js` | 345,233 | `67b4ad679449712b3711f2979a580f893980e05e6ccec74c89149094387ed8b4` |
| `mediapipe/vision_wasm_internal.wasm` | `node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm` | 13,793,926 | `19a52123f13011bc106556d5c40f5deda922e01220ebb9acca9b2c7292bd0122` |
| `mediapipe/LICENSE` | `node_modules/@mediapipe/tasks-vision/LICENSE` | 12,331 | `8707eef0533987efc5b155d64761eeb6e20793f50b9bd1a68dad1cf4719d0ed8` |

`FilesetResolver.forVisionTasks()` is pointed at `vendor/mediapipe` through
`src/vision/mediapipe.ts`.

## ONNX Runtime Web 1.31.1 (MIT)

Source package: `onnxruntime-web@1.31.1`, folder `dist/`.

| File here | Copied from | Size (bytes) | SHA-256 |
| --- | --- | ---: | --- |
| `ort/ort-wasm-simd-threaded.jsep.mjs` | `node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.mjs` | 47,250 | `7838b4b2e77d6f1a739cd0de800e7f18a089328b365e6af4d416a88a94fd7fd3` |
| `ort/ort-wasm-simd-threaded.jsep.wasm` | `node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm` | 29,520,971 | `5ab8361783822d02a57d1e97cf2514bceb451a628f2b29ae0d7b6e618201ff8f` |

The Web Worker sets `ort.env.wasm.wasmPaths` to `vendor/ort/` (resolved relative
to the deployed page) so the `onnxruntime-web` bundle loads the matching JSEP
(WASM + WebGPU) files from this folder.

## Refreshing

When bumping `@mediapipe/tasks-vision` or `onnxruntime-web`:

1. `npm install` the new exact version.
2. Copy the matching files from `node_modules/.../wasm/` and `node_modules/onnxruntime-web/dist/`.
3. Recompute and update the sizes and SHA-256 hashes in this file.
4. Check that `src/vision/mediapipe.ts` and `src/vision/workers/object-worker.ts`
   still point to the right file names, then test all four models in a browser.
