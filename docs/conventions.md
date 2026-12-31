# Conventions

## Language and tooling

- **TypeScript strict** everywhere in `src/`. Avoid `any`; prefer explicit domain types in `src/vision/types.ts`.
- **React 19** function components and hooks only. No class components.
- **Vite** for dev/build, **ESLint** (`npm run lint`) must pass, `tsc -b` must pass before every commit.
- No runtime backend and no external AI APIs. Python (the vision core) runs entirely in the browser via Pyodide inside a Web Worker; there is no server-side Python.

## Code style

- Keep code **basic-to-intermediate and readable**: small files, clear names, short functions, comments that explain *why* rather than *what*.
- One responsibility per module:
  - `vision/` is framework-agnostic (no React imports) and contains no ML logic: camera, worker bridge, scheduling, rendering, settings.
  - `python/neurolab/` owns all detection, tracking, gesture and posture logic; Python files stay readable, typed with annotations and free of browser-specific code (they only receive JPEG bytes + JSON).
  - React components never call models or the worker directly — they consume hooks/engine snapshots.
  - Views in `features/<view>/` compose reusable parts from `components/`.
- File naming:
  - React components: `PascalCase.tsx` (e.g. `CameraStage.tsx`).
  - Modules/utilities: `kebab-case.ts` (e.g. `vision-engine.ts`, `pyodide-worker.ts`). Hooks: `camelCase.ts` with a `use` prefix (e.g. `useVision.ts`).
  - Python modules: `snake_case.py` (e.g. `handpose.py`, `pipeline.py`). Build scripts: `kebab-case.mjs` under `scripts/`.
  - Styles: lowercase hyphenated files (`tokens.css`, `components.css`).
- Prefer named exports for utilities and reusable components.
- Reuse before you duplicate: if two views need the same widget, move it to `components/ui/` or `components/vision/`; if two labs need the same engine code, it belongs in `src/vision/` or a `shared/` folder.

## Settings and state

- All user preferences live in one typed `VisionSettings` object with defaults, loaded/saved through `vision/storage.ts` (localStorage key `neurolab.ai-vision.settings.v1`) and sanitised/clamped on every load.
- The camera session and engine live in a single `VisionProvider` at app level so the camera keeps running while navigating between views. Components read snapshots through `useVision()` / `useSettings()` — never by importing the engine singleton directly.
- Theme is applied with `data-theme="dark" | "light"` on `<html>`; all surfaces and overlays use the CSS custom properties from `styles/tokens.css`.
- Privacy-sensitive optional data (future local face profiles) must be explicitly opt-in and stored only in IndexedDB.

## Documentation

- Every folder has a `README.md`: purpose, contents, status, links.
- When a feature changes behaviour, update the matching README and `docs/`.
- Model or library additions must be recorded in `docs/models-and-credits.md` with source, version and license.

## Git workflow

- Branches:
  - `main` — stable, deployable via GitHub Pages.
  - `feature/<name>` — development branches (current: `feature/developement-v2`; v1 lives on `feature/developement`).
- Commit messages follow **Conventional Commits**:
  - `docs(computer-vision/face-detection): add lab documentation`
  - `feat(vision): add hand landmark detector`
  - `feat(ui): add reusable stat card`
  - `fix(camera): handle camera disconnect`
  - `chore(deploy): add GitHub Pages workflow`
- Each folder was introduced with its own documented commit. Keep commits focused; commit and push regularly on feature branches.

## Assets

- Model weights, the packed Python package and WASM/Python runtimes are hosted locally under `public/models/`, `public/python/` and `public/vendor/`, version-pinned, with source and license noted.
- `public/python/neurolab.zip` and `public/vendor/pyodide/` are generated artifacts: never edit them by hand — change `python/neurolab/` then run `npm run export:python`, or run `npm run vendor:pyodide` after bumping `pyodide`.
- Never hard-code absolute root paths (`/models/...`); resolve with `assetUrl()` so GitHub Pages sub-paths keep working.
