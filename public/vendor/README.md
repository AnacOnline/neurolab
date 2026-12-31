# Pinned runtime assets

Runtime files copied from the exact npm package pinned in `package.json`
(`pyodide@314.0.8`). They are hosted locally so the app never downloads
executable WASM/JS or Python wheels from a CDN and keeps working behind strict
networks. Do not edit these files by hand.

Regenerate this folder after bumping `pyodide`:

```bash
npm run vendor:pyodide
```

The script copies the core runtime from `node_modules/pyodide`, copies the
OpenCV/NumPy wheels when present there or downloads them once from the official
Pyodide CDN, and verifies each wheel against the SHA-256 recorded in
`pyodide-lock.json`.

## Pyodide 314.0.8 — Python 3.14.2 (MPL-2.0)

ABI `pyemscripten_2026_0_wasm32` · Emscripten 5.0.3 · platform `emscripten_5_0_3`.

| File here | Copied from | Size (bytes) | SHA-256 |
| --- | --- | ---: | --- |
| `pyodide/pyodide.mjs` | `node_modules/pyodide/pyodide.mjs` | 17,758 | `1bb8cc14f9405aaa7cd4e00c12edd0a8539de9cc026618d6ee5a9663f367dc70` |
| `pyodide/pyodide.asm.mjs` | `node_modules/pyodide/pyodide.asm.mjs` | 1,250,259 | `22514b8be6980e28a02c8b1d6387ce8dfe666fc4edf8d547cff5dce29ff4d972` |
| `pyodide/pyodide.asm.wasm` | `node_modules/pyodide/pyodide.asm.wasm` | 9,597,892 | `e14d49ceca9b4a0e274ea918f3a898de2d3880b6e5573a6cfe1a2267ecc70329` |
| `pyodide/python_stdlib.zip` | `node_modules/pyodide/python_stdlib.zip` | 2,545,550 | `2bd3394a145bfbbe5bbc9d9d6ab9136abbb986c6fef6c142b3a2962227aa5c28` |
| `pyodide/pyodide-lock.json` | `node_modules/pyodide/pyodide-lock.json` | 119,077 | `5dc2fc119108bc148c7457dc86e7675b5c87e1cafd420b9c34c1eaef7b36c010` |

## Python wheels (Pyodide package index, same ABI)

| File here | Package | Size (bytes) | SHA-256 |
| --- | --- | ---: | --- |
| `pyodide/numpy-2.4.6-cp314-cp314-pyemscripten_2026_0_wasm32.whl` | numpy 2.4.6 (BSD-3-Clause) | 2,960,568 | `a292c1f5d7d8a2208cd5e94fc467604c131cabcd2fc14fed6eefde121e7fabdf` |
| `pyodide/opencv_python-4.11.0.86-cp314-cp314-pyemscripten_2026_0_wasm32.whl` | opencv-python 4.11.0.86 (Apache-2.0) | 10,675,764 | `469a8ba6758ec4e0bce12436da977a1db3a953e320927c3f55ca6233a5d20acf` |

`opencv-python` depends only on `numpy`; both wheels are listed in
`pyodide-lock.json` and loaded with `pyodide.loadPackage(['opencv-python'])`
inside the module worker. Pyodide fetches them from the vendored `indexURL`
(`vendor/pyodide/`), resolved relative to the deployed page by
`src/vision/workers/pyodide-worker.ts`.

Total size: about 25.9 MB (core runtime + wheels).

## Python application archive

`public/python/neurolab.zip` is **not** stored by hand: it is generated from
`python/neurolab/*.py` by `npm run export:python` (run automatically by
`predev` and `prebuild`). The worker extracts it into `/lib` inside Pyodide's
virtual filesystem, then imports `neurolab.api`. See
[`python/README.md`](../../python/README.md).

## How it loads at runtime

```text
worker (src/vision/workers/pyodide-worker.ts)
  └─ import(vendor/pyodide/pyodide.mjs) → loadPyodide({ indexURL })
       ├─ loadPackage(['opencv-python'])   → numpy + OpenCV wheels from vendor/pyodide/
       ├─ fetch(python/neurolab.zip)       → unpackArchive(..., '/lib')
       └─ fetch(models/*.onnx)             → FS.writeFile('/models/<file>')
```

No runtime asset is requested from another origin. Because the site is static
(GitHub Pages sends no COOP/COEP headers), OpenCV runs single-threaded.

## Refreshing

When bumping `pyodide` in `package.json`:

1. `npm install` the new exact version.
2. `npm run vendor:pyodide` (re-verifies wheel hashes against `pyodide-lock.json`).
3. Update the sizes and SHA-256 hashes in this file, `src/vision/models.ts`
   (`RUNTIME_VERSIONS`) and `docs/models-and-credits.md`.
4. Test all four pipelines in a browser (`npm run preview`).
