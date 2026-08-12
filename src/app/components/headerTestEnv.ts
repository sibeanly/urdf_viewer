// Test-only environment setup for Header.test.tsx. Must be imported before the
// uiStore module evaluates (this is why Header.test.tsx imports it first).
//
// The rebrand (Task 4) made Chinese the app's default language. uiStore seeds its
// initial `lang` from getSystemLang(), which reads localStorage in browser-like
// environments and otherwise returns 'zh'. zustand v5's useStore exposes that
// creation-time state as the React 19 SSR server snapshot (getInitialState), so
// renderToStaticMarkup in Header.test would render Chinese labels no matter what
// setState does afterward. Seeding the globals here makes getSystemLang() return
// 'en', keeping the English aria-label assertions deterministic.
const storage = new Map<string, string>([['language', 'en']]);
const localStorageShim = { getItem: (key: string) => storage.get(key) ?? null };

const g = globalThis as { window?: unknown; localStorage?: unknown };
if (typeof g.window === 'undefined') {
  g.window = { localStorage: localStorageShim };
}
if (typeof g.localStorage === 'undefined') {
  g.localStorage = localStorageShim;
}
