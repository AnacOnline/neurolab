/**
 * Vendor the pinned Pyodide runtime and its OpenCV / NumPy wheels into
 * public/vendor/pyodide so the static site serves every runtime asset
 * same-origin, with no CDN at runtime.
 *
 *   npm run vendor:pyodide
 *
 * Core runtime files come from the installed npm package (node_modules/pyodide).
 * The wheel files are not shipped in the npm tarball: they are copied from
 * node_modules/pyodide when present (where the Pyodide Node loader caches them)
 * or downloaded once from the official Pyodide CDN and verified against the
 * SHA-256 recorded in pyodide-lock.json. Run this after bumping the pyodide
 * devDependency; commit the resulting files.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(root, 'node_modules', 'pyodide');
const targetDir = path.join(root, 'public', 'vendor', 'pyodide');

if (!existsSync(sourceDir)) {
  console.error('node_modules/pyodide is missing. Run "npm install" first.');
  process.exit(1);
}

/** Runtime files loaded by Pyodide itself plus the wheels required by our Python code. */
const CORE_FILES = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
const REQUESTED_PACKAGES = ['opencv-python', 'numpy'];

const lock = JSON.parse(readFileSync(path.join(sourceDir, 'pyodide-lock.json'), 'utf8'));
const pyodideVersion = JSON.parse(readFileSync(path.join(sourceDir, 'package.json'), 'utf8')).version;
const cdnBase = `https://cdn.jsdelivr.net/pyodide/v${pyodideVersion}/full/`;

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function resolvePackage(name, collected) {
  if (collected.has(name)) return;
  const info = lock.packages?.[name];
  if (!info) {
    console.error(`Package "${name}" is not listed in pyodide-lock.json.`);
    process.exit(1);
  }
  for (const dependency of info.depends ?? []) {
    resolvePackage(dependency, collected);
  }
  collected.add(name);
}

const packages = new Set();
for (const name of REQUESTED_PACKAGES) resolvePackage(name, packages);

rmSync(targetDir, { recursive: true, force: true });
mkdirSync(targetDir, { recursive: true });

let totalBytes = 0;
for (const file of CORE_FILES) {
  const source = path.join(sourceDir, file);
  if (!existsSync(source)) {
    console.error(`Missing Pyodide core file: ${file}`);
    process.exit(1);
  }
  copyFileSync(source, path.join(targetDir, file));
  totalBytes += statSync(source).size;
}

for (const name of packages) {
  const info = lock.packages[name];
  const file = info.file_name;
  let bytes = null;
  const cached = path.join(sourceDir, file);
  if (existsSync(cached)) {
    bytes = readFileSync(cached);
  } else {
    console.log(`downloading ${file}…`);
    const response = await fetch(`${cdnBase}${file}`);
    if (!response.ok) {
      console.error(`Failed to download ${file} from ${cdnBase} (HTTP ${response.status}).`);
      process.exit(1);
    }
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (info.sha256 && sha256(bytes) !== info.sha256) {
    console.error(`SHA-256 mismatch for ${file} (expected ${info.sha256}).`);
    process.exit(1);
  }
  writeFileSync(path.join(targetDir, file), bytes);
  totalBytes += bytes.length;
}

console.log(
  `vendor:pyodide → public/vendor/pyodide (${CORE_FILES.length + packages.size} files, ${(totalBytes / 1024 / 1024).toFixed(1)} MB) · Pyodide ${pyodideVersion} · Python ${lock.info?.python ?? '?'}`,
);
