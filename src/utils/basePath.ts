const rawBase = (import.meta.env.BASE_URL || '/').trim();

/** Normalized Vite base path with trailing slash (e.g. "/" locally or "/flowstudio/" on Netlify). */
export const APP_BASE_PATH = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

/** Resolve an app-relative API or asset URL against the active deployment base path. */
export function withBasePath(path: string): string {
  const clean = path.replace(/^\/+/, '');
  return `${APP_BASE_PATH}${clean}`;
}

/** Return full origin + base path without trailing slash (e.g. "https://vidcine.com/flowstudio"). */
export function getFullBaseUrl(): string {
  if (typeof window === 'undefined') return 'https://vidcine.com/flowstudio';
  const trimmedBase = APP_BASE_PATH.replace(/\/$/, '');
  return `${window.location.origin}${trimmedBase}`;
}
