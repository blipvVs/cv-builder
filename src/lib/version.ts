/**
 * The release version shown to people, taken from `package.json` at build time
 * (see `vite.config.ts`). It is deliberately not a git SHA: the version says
 * which product build this is, and the exact commit lives in the deployment
 * record instead.
 */
declare const __APP_VERSION__: string

export const APP_VERSION =
  typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0-dev'

export const APP_VERSION_LABEL = `v${APP_VERSION}`
