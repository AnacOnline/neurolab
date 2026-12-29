/**
 * Resolve a static asset (model, WASM runtime) relative to the deployed page.
 *
 * Using document.baseURI keeps the app working from any sub-path, such as
 * https://<user>.github.io/neurolab/ — never hard-code a leading slash.
 */
export function assetUrl(path: string): string {
  const clean = path.replace(/^\/+/, '');
  return new URL(clean, document.baseURI).href;
}
