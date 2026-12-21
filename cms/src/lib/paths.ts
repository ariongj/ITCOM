// Base-path helpers. The app runs at the domain root (Vercel/Netlify, dev server) and under a sub-path on
// GitHub Pages (`/ITCOM/`). react-router <Link>/navigate() already add the base (router basename); use these
// helpers for RAW URLs only: <a href>, <iframe src>, window.open(), location.href, fetch() of public files.

/** Vite base with a trailing slash, e.g. "/" or "/ITCOM/". */
export const BASE = import.meta.env.BASE_URL || '/';

/** Router basename: the base without its trailing slash ("/" stays "/"). */
export const BASENAME = BASE === '/' ? '/' : BASE.replace(/\/+$/, '');

const isExternal = (p: string) => /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(p);

/** App path → URL under the deployment base: href('/admin/faktura/o_1001') → '/ITCOM/admin/faktura/o_1001'. */
export function href(path: string): string {
  if (!path || isExternal(path)) return path;
  const shop = itcomShopPath(path);
  if (shop !== null) return BASE + shop;
  if (BASE !== '/' && (path === BASENAME || path.startsWith(BASE))) return path; // already prefixed
  return BASE + path.replace(/^\/+/, '');
}

/** Public-folder file → URL under the base: asset('/images/hero/living.webp'). */
export function asset(path: string): string {
  return href(path);
}

/** Strip the base from a pathname (location.pathname → app path). */
export function appPath(pathname: string): string {
  if (BASE === '/' || !pathname.startsWith(BASENAME)) return pathname;
  return pathname.slice(BASENAME.length) || '/';
}

/**
 * ITCOM: the shop is the static site at the base. Products have real pages (p/<id>/), other views are hash routes
 * (#/blog/…, #/oferta/…, #/koleksioni/…, #/servisi) and info pages open as #info-<slug>. Storefront paths that the
 * CMS builds are translated here. Returns null for CMS paths (/admin…) and anything else.
 */
function itcomShopPath(path: string): string | null {
  const [p, query = ''] = path.split('?');
  const preview = /(^|&)preview=1/.test(query) ? '?preview=1' : '';
  let m: RegExpMatchArray | null;
  if ((m = p.match(/^\/produkt\/([^/]+)\/?$/))) return `p/${m[1]}/`;
  if ((m = p.match(/^\/faqe\/([^/]+)\/?$/))) return `#info-${m[1]}`;
  if ((m = p.match(/^\/oferta\/([^/]+)\/?$/))) return `${preview}#/oferta/${m[1]}`;
  if ((m = p.match(/^\/(?:keshilla|savjeti|blog)\/([^/]+)\/?$/))) return `${preview}#/blog/${m[1]}`;
  if (/^\/(?:keshilla|savjeti|blog)\/?$/.test(p)) return '#/blog';
  if ((m = p.match(/^\/(?:koleksioni|kolekcija|kolekcije)\/([^/]+)\/?$/))) return `${preview}#/koleksioni/${m[1]}`;
  if (/^\/(?:rezervo|sherbimet|servisi)\/?$/.test(p)) return '#/servisi';
  if (p === '/produktet' && /(^|&)akcija=1/.test(query)) return '#/ofertat';
  if ((m = p.match(/^\/produktet\/([^/]+)\/?$/))) return `#/kategoria/${m[1] === 'ram' ? 'memorie-ram' : m[1]}`;
  if (/^\/produktet\/?$/.test(p)) return '#/produktet';
  if (/^\/ofertat\/?$/.test(p)) return '#/ofertat';
  if (p === '/kontakt') return '#info-contact';
  if (p === '/rreth-nesh') return '#info-about';
  if (p === '/' || p === '/kerko') return '';
  return null;
}

/** Where the shop is served today, e.g. "ariongj.github.io/ITCOM" (a local copy shows the public address). */
const here = typeof location === 'undefined' || /^(localhost$|[\d.]+$|\[)/.test(location.hostname) ? 'ariongj.github.io' : location.host;
export const SITE_HOST = `${here}${BASENAME === '/' ? '' : BASENAME}`;
/** The address shown in previews: the shop's own domain once there is one, the current address until then. */
export const siteHost = (domain?: string) => (domain && !/\.example$/i.test(domain) ? domain : SITE_HOST);
