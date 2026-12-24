/* Kontrolli i shpejtë i dyqanit para publikimit: node scripts/smoke.mjs
 * Hap pamjet kryesore në 6 gjerësi dhe kalon rrugët që nuk duhet të prishen: kërkimi, shporta, konfigurimi PC,
 * lidhja e ndarë, porosia, terminet, lidhjet e CMS-it dhe versioni prezantues. Kërkon Playwright me Chromium.
 * Me AXE=/rruga/axe.min.js kontrollon edhe qasshmërinë e çdo pamjeje. */
import http from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let f = join(ROOT, u.replace(/^\/ITCOM/, '') || '/');
  if (!u.startsWith('/ITCOM') || !f.startsWith(ROOT)) { r.writeHead(404); return r.end(); }
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { r.writeHead(404, { 'content-type': TYPES['.html'] }); return r.end(readFileSync(join(ROOT, '404.html'))); }
  r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const B = `http://127.0.0.1:${server.address().port}/ITCOM/`;
const AXE = process.env.AXE ? readFileSync(process.env.AXE, 'utf8') : '';
const browser = await chromium.launch({ args: ['--disable-webgl'] });
let pass = 0; const fails = [];
const ok = (name, cond, info = '') => { if (cond) pass++; else fails.push(`${name}${info !== '' ? ` → ${typeof info === 'string' ? info : JSON.stringify(info)}` : ''}`); };
async function open(path = '', { width = 1440, height = 900, init } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(B)) p.errs.push(`${r.status()} ${r.url().replace(B, '')}`); });
  await p.goto(B + path, { waitUntil: 'networkidle' });
  return p;
}
const seed = () => { const parts = ITCOM.builder.presets[1].parts; ITCOM.addToCart('cp-9800x3d', 2, true); ITCOM.addToCart('lp-x1c12', 1, true); ITCOM.addPc({ name: 'PC provë', parts, color: 0, rgb: '#00d5ff', assembly: true }); };

/* ---------------------------------------------------------------- pamjet */
const VIEWS = ['', '#/kategoria/kartela-grafike', '#/kategoria/laptope-kompjutere', '#/kerko/kartele%20grafike', '#/ofertat', '#/kategorite', '#/koleksioni/gaming', 'p/cp-9800x3d/', 'p/lg-34wr50qk-b/', '#/shporta', '#/porosia', '#/servisi', '#/blog', '#info-contact', '#info-warranty', '#builder', '#/kategoria/nuk-ekziston'];
async function views(width) {
  const p = await open('', { width, height: width < 700 ? 844 : 900 });
  await p.evaluate(seed);
  if (AXE) await p.addScriptTag({ content: AXE });
  for (const v of VIEWS) {
    p.errs.length = 0;
    await p.goto(B + v, { waitUntil: 'networkidle' });
    if (v === '#builder' || v.startsWith('#info')) await p.waitForTimeout(150);
    const r = await p.evaluate(async () => {
      const step = innerHeight * 0.9; for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((f) => setTimeout(f, 12)); } scrollTo(0, 0);
      await Promise.race([Promise.all([...document.images].filter((i) => !i.complete && i.offsetParent).map((i) => new Promise((f) => { i.onload = i.onerror = f; }))), new Promise((f) => setTimeout(f, 2500))]);
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden],[inert]'); };
      const rgb = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.length < 4 || m[3] > 0.95 ? m.slice(0, 3) : null; };
      const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      // butona me tekst të padukshëm (tekst i bardhë mbi të bardhë)
      const dim = [...document.querySelectorAll('button, a.btn')].filter(vis).filter((e) => e.innerText.trim() && !e.disabled).filter((e) => { const s = getComputedStyle(e), a = rgb(s.color), b = rgb(s.backgroundColor); if (!a || !b) return false; const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) < 3; }).map((e) => e.innerText.trim().slice(0, 30));
      const bare = [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]), select, textarea')].filter(vis).filter((e) => parseFloat(getComputedStyle(e).borderRadius) === 0 && getComputedStyle(e).borderTopWidth !== '0px').map((e) => e.id || e.name);
      return { over: document.documentElement.scrollWidth - innerWidth, dim, bare, broken: [...document.images].filter((i) => i.complete && !i.naturalWidth && i.offsetParent).map((i) => i.getAttribute('src')) };
    });
    ok(`${width} ${v || 'ballina'} · gabime`, !p.errs.length, p.errs);
    ok(`${width} ${v || 'ballina'} · del anash`, r.over <= 0, r.over);
    ok(`${width} ${v || 'ballina'} · foto`, !r.broken.length, r.broken);
    ok(`${width} ${v || 'ballina'} · tekst butoni`, !r.dim.length, r.dim);
    ok(`${width} ${v || 'ballina'} · fusha pa stil`, !r.bare.length, r.bare);
    if (AXE) {
      await p.evaluate(AXE);
      const a = await p.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.map((x) => `${x.id}: ${x.nodes[0].target.join(' ')} (${x.nodes.length})`));
      ok(`${width} ${v || 'ballina'} · axe`, !a.length, a);
    }
  }
  await p.context().close();
}

/* ---------------------------------------------------------------- rrugët */
const flows = {
  async kërkimi() {
    const p = await open('#/kerko/kartele%20grafike');
    ok('kërkimi pa ë gjen kartelat', (await p.locator('#grid .pcard').count()) >= 12);
    await p.click('#pager .btn'); await p.waitForTimeout(200);
    ok('"Shfaq më shumë" shton produkte', (await p.locator('#grid .pcard').count()) > 12);
    await p.goto(B + '?q=thinkpad', { waitUntil: 'networkidle' });
    ok('?q= hap kërkimin', p.url().includes('#/kerko/thinkpad'), p.url());
    await p.goto(B + 'kategoria/laptope/', { waitUntil: 'networkidle' });
    ok('faqja statike e kategorisë hap katalogun', await p.evaluate(() => document.body.dataset.view === 'catalog'));
  },
  async porosia() {
    const p = await open(''); await p.evaluate(seed);
    await p.goto(B + '#/shporta', { waitUntil: 'networkidle' });
    ok('PC-ja mbetet një grup', (await p.locator('#viewCart .pcgroup').count()) === 1);
    ok('dërgesa zero shkruhet Falas', /Falas/.test(await p.locator('#sumShip').innerText()));
    const badge = await p.evaluate(() => { const a = document.querySelector('#cartCount').getBoundingClientRect(), b = document.querySelector('.hbtn--cart .hbtn__label').getBoundingClientRect(); return a.right <= b.left + 0.5; });
    ok('numri nuk e mbulon fjalën Shporta', badge);
    await p.click('#viewCart [data-pcremove]'); await p.waitForTimeout(150); await p.click('#toast button'); await p.waitForTimeout(150);
    ok('anulimi e kthen PC-në', (await p.locator('#viewCart .pcgroup').count()) === 1);
    await p.goto(B + '#/porosia', { waitUntil: 'networkidle' });
    await p.click('#checkoutForm button[type=submit]'); await p.waitForTimeout(150);
    ok('porosia pa të dhëna nuk kalon', await p.evaluate(() => document.body.dataset.view === 'checkout'));
    for (const [k, v] of Object.entries({ name: 'Test Klienti', email: 'test@example.com', phone: '+383 44 111 222', city: 'Prishtinë', address: 'Rruga 1' })) await p.fill(`#co-${k}`, v);
    await p.click('#checkoutForm button[type=submit]'); await p.waitForTimeout(400);
    ok('porosia arrin te konfirmimi', p.url().includes('#/konfirmimi/'), p.url());
    ok('shporta zbrazet', await p.evaluate(() => document.querySelector('#cartCount').hidden));
    ok('porosia · gabime', !p.errs.length, p.errs);
  },
  async konfiguruesi() {
    const p = await open('#builder');
    await p.click('[data-bpreset="g4k"]'); await p.waitForTimeout(100);
    ok('fokusi është brenda konfiguruesit', await p.evaluate(() => document.querySelector('#builder').contains(document.activeElement)));
    ok('pa WebGL shfaqet fotoja e konfigurimit', (await p.locator('#bLoading img').count()) === 1);
    await p.click('#bShare'); await p.waitForTimeout(150);
    const link = (await p.evaluate(() => navigator.clipboard.readText())).split('#')[1];
    const q = await open('#' + link, { width: 390, height: 844 });
    ok('lidhja e ndarë hap të njëjtin PC', (await q.locator('#bTotal b').innerText()) === (await p.locator('#bTotal b').innerText()));
    await p.click('#bAdd'); await p.waitForTimeout(150); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    ok('Escape e mbyll', await p.evaluate(() => document.querySelector('#builder').hidden && !document.querySelector('main').inert));
    ok('PC-ja u shtua', (await p.locator('#cartList .pcgroup').count()) === 1);
    // Butoni "Prapa" i telefonit e mbyll konfiguruesin dhe klienti mbetet te faqja nga erdhi; pastaj porosia vazhdon.
    const k = await open('#/kategoria/laptope', { width: 390, height: 844 });
    const seen = () => k.evaluate(() => ({ url: location.hash, builder: !document.querySelector('#builder').hidden, inert: document.querySelector('main').inert, h1: document.querySelector('#resultsTitle').textContent }));
    await k.evaluate(() => ITCOM.openBuilder()); await k.waitForTimeout(150);
    ok('konfiguruesi ka adresën e vet', (await seen()).url === '#builder', await seen());
    await k.goBack(); await k.waitForTimeout(200);
    const back = { url: '#/kategoria/laptope', builder: false, inert: false, h1: 'Laptopë' };
    ok('"Prapa" e mbyll konfiguruesin', JSON.stringify(await seen()) === JSON.stringify(back), await seen());
    await k.goForward(); await k.waitForTimeout(200); ok('"Para" e hap përsëri', (await seen()).builder, await seen());
    await k.click('#bClose'); await k.waitForTimeout(250);
    ok('"Dyqani" kthen te e njëjta faqe', JSON.stringify(await seen()) === JSON.stringify(back), await seen());
    await k.evaluate(() => ITCOM.openBuilder()); await k.click('[data-bpreset="g4k"]'); await k.waitForTimeout(150);
    ok('fotoja ndjek konfigurimin', (await k.locator('#bLoading img').getAttribute('src')).includes('g4k'), await k.locator('#bLoading img').getAttribute('src'));
    await k.click('#bAdd'); await k.waitForTimeout(150); await k.click('#toast button'); await k.waitForTimeout(350);
    ok('"Shiko shportën" hap shportën', await k.evaluate(() => document.querySelector('#cart').classList.contains('open') && document.querySelector('#builder').hidden && !document.querySelector('main').inert), await seen());
    ok('konfiguruesi · gabime', !p.errs.length && !q.errs.length && !k.errs.length, [...p.errs, ...q.errs, ...k.errs]);
  },
  async levizja() {
    // js/motion.js me animacione të ndezura: asgjë e fshehur në ekran, faqet ndërrohen, shporta numëron, "reduced motion" e fik.
    const live = async (path, o = {}) => { const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...o }); const q = await c.newPage(); q.errs = []; q.on('pageerror', (e) => q.errs.push(e.message)); await q.goto(B + path, { waitUntil: 'load' }); await q.waitForTimeout(700); return q; };
    const p = await live('');
    const hidden = () => p.evaluate(() => [...document.querySelectorAll('.rv')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight * .9; }).length);
    ok('lëvizja: asgjë e fshehur në ekranin e parë, poshtë presin', (await hidden()) === 0 && (await p.locator('.rv').count()) > 10);
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 50)); } });
    await p.waitForTimeout(900);
    ok('lëvizja: pas rrëshqitjes çdo gjë shihet', (await p.evaluate(() => [...document.querySelectorAll('.rv')].filter((e) => e.getBoundingClientRect().width).length)) === 0);
    await p.evaluate(() => document.querySelector('#hotSec').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(300);
    await p.click('#hotDeals .dcard__media'); await p.waitForSelector('#viewProduct:not([hidden]) .pp__buy .btn'); await p.waitForTimeout(800);
    ok('lëvizja: produkti hapet nga maja dhe kalimi pastrohet', await p.evaluate(() => scrollY === 0 && !document.documentElement.classList.contains('is-turning') && document.querySelector('.pp__main img').style.viewTransitionName === ''));
    await p.click('.pp__buy .btn'); await p.waitForTimeout(1200);
    ok('lëvizja: fotoja arrin te shporta dhe shuma është e saktë', (await p.locator('.fly').count()) === 0 && (await p.textContent('#cartTotalMini')) === (await p.evaluate(() => ITCOM.fmt(PRODUCTS.find((x) => location.pathname.includes(`/p/${x.id}/`)).price))));
    await p.evaluate(() => { for (const h of ['#/kategorite', '#/servisi', '#/ofertat', '#/kategoria/kartela-grafike']) location.hash = h; }); await p.waitForTimeout(900);
    ok('lëvizja: ndërrime të shpejta ndalen te faqja e fundit', (await p.textContent('#resultsTitle')) === 'Kartela grafike' && await p.isVisible('#viewCatalog'));
    await p.selectOption('#sort', 'price-asc'); await p.waitForTimeout(700); ok('lëvizja: renditja lë çdo kartë në vend', (await hidden()) === 0 && await p.evaluate(() => [...document.querySelectorAll('#grid .pcard')].every((x) => getComputedStyle(x).opacity === '1' || x.classList.contains('rv'))));
    ok('lëvizja: pa gabime', !p.errs.length, p.errs);
    const still = await live('', { reducedMotion: 'reduce' });
    ok('"reduced motion": asgjë nuk fshihet dhe nuk lëviz', await still.evaluate(() => !document.querySelector('.rv') && !document.getAnimations().length));
    const q = await open('#/kategoria/kasa'); await q.click('#grid .btn--quote'); await q.waitForSelector('dialog[open]');
    ok('Kërko ofertë në kartë hap formularin, jo produktin', q.url().endsWith('#/kategoria/kasa'));
  },
  async shfletimi() {
    // Kategoritë me foto, "Eksploro" i përzier, kërkimi pa rezultat, filtrat pa vlera zero, shporta dhe servisi.
    const loaded = (sel) => p.evaluate(async (q) => { const l = [...document.querySelectorAll(q)]; l.forEach((i) => { i.loading = 'eager'; }); await Promise.all(l.map((i) => i.decode().catch(() => 0))); return [l.length, l.filter((i) => !i.naturalWidth).length]; }, sel);
    const p = await open('');
    const strip = await loaded('.cat-strip .cat-card img');
    ok('shiriti i kategorive: 10 foto, të gjitha të ngarkuara', strip[0] === 10 && !strip[1], strip);
    ok('ikonat e shërbimeve janë të bardha', await p.evaluate(() => [...document.querySelectorAll('.svc__icon .icon')].every((i) => getComputedStyle(i).color === 'rgb(255, 255, 255)')));
    await p.evaluate(() => document.querySelector('#explore').scrollIntoView()); await p.waitForSelector('#explore .pcard');
    ok('Eksploro "Të gjitha" përzien kategoritë', await p.evaluate(() => new Set([...document.querySelectorAll('#explore .pcard [data-open], #explore .pcard a[href*="p/"]')].slice(0, 16).map((a) => PRODUCTS.find((x) => (a.dataset.open || a.getAttribute('href').split('/').filter(Boolean).pop()) === x.id)?.cat).filter(Boolean)).size >= 3));
    ok('kartat nuk përsërisin "E integruar"', !(await p.evaluate(() => [...document.querySelectorAll('.pcard')].some((c) => c.innerText.includes('E integruar')))));
    await p.click('#search');
    ok('kutia e kërkimit bosh propozon kategori dhe produkte', (await p.locator('#suggest .suggest__cats button').count()) === 6 && (await p.locator('#suggest .sg-item').count()) >= 2);
    await p.keyboard.press('Escape'); ok('Escape e mbyll', await p.locator('#suggest').isHidden());
    await p.click('#search'); await p.click('#suggest .suggest__cats button'); await p.waitForSelector('#grid .pcard');
    ok('kategoria nga kutia hap katalogun', (await p.locator('#resultsTitle').innerText()) === 'Laptopë');
    await p.goto(B + '#/produktet'); await p.waitForSelector('#grid .pcard');
    ok('filtrat: asnjë kategori me 0 produkte', (await p.locator('#facetHost .facet[data-fid="cat"] .check.is-zero').count()) === 0 && (await p.locator('#facetHost .facet[data-fid="cat"] .check').count()) > 10);
    await p.fill('#search', 'zzzz'); await p.keyboard.press('Enter'); await p.waitForSelector('#emptyMore .ctile');
    ok('kërkimi pa rezultat: 8 kategori dhe ofertat, pa filtra bosh', (await p.locator('#emptyMore .ctile').count()) === 8 && (await p.locator('#emptyMore .pcard').count()) === 4 && await p.locator('#filters').isHidden());
    await p.click('#emptyMore .ctile'); await p.waitForSelector('#grid .pcard');
    ok('pllaka çon te kategoria dhe filtrat kthehen', await p.locator('#filters').isVisible() && (await p.locator('#emptyMore').innerText()) === '');
    await p.goto(B + '#/kategorite'); await p.waitForSelector('.allcats .ctile');
    const tiles = await loaded('.allcats .ctile img');
    ok('të gjitha kategoritë: një foto për çdo kategori me produkte', tiles[0] >= 20 && !tiles[1] && tiles[0] === (await p.locator('.allcats .ctile').count()), tiles);
    ok('asnjë foto e prerë', await p.evaluate(() => [...document.querySelectorAll('.ctile .media')].every((m) => m.firstElementChild.getBoundingClientRect().height <= m.getBoundingClientRect().height + 1)));
    await p.goto(B + '#/shporta'); await p.waitForSelector('.browse .ctile'); ok('shporta bosh: kategori dhe oferta', (await p.locator('.more-deals .pcard').count()) === 4);
    await p.evaluate(() => ITCOM.addToCart('cp-9800x3d', 1, true)); await p.goto(B + '#/ofertat'); await p.goto(B + '#/shporta'); await p.waitForSelector('.more-deals .pcard');
    ok('oferta në shportë: pa produktin që është tashmë aty', !(await p.locator('.more-deals').innerHTML()).includes('cp-9800x3d'));
    ok('përmbledhja ka foto', (await p.locator('.sum__lines li.has-pic img').count()) === 1);
    await p.goto(B + '#/servisi'); await p.waitForSelector('.svc-card');
    ok('servisi: ikonë në çdo kartë dhe tre hapa', (await p.locator('.svc-card .svc-card__ic svg').count()) === (await p.locator('.svc-card').count()) && (await p.locator('.svc-steps li').count()) === 3);
    ok('shfletimi: pa gabime', !p.errs.length, p.errs);
    const m = await open('#/kategoria/kasa', { width: 390, height: 844 });
    ok('telefon: nënkategoritë në një rresht, e hapura në pamje', await m.evaluate(() => { const n = document.querySelector('#subNav'), r = n.querySelector('[aria-current]').getBoundingClientRect(); return n.getBoundingClientRect().height < 60 && r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }));
  },
  async rrjedhshmeria() {
    // Faqja e re hapet nga maja pa rrëshqitje, dhe shiriti i adresës në telefon (resize) nuk rindërton listën.
    const p = await open('#/kategoria/laptope', { width: 390, height: 844 });
    const at = await p.evaluate(async () => { const a = [...document.querySelectorAll('#grid a[href*="/p/"]')].filter((x) => x.offsetParent).pop(); a.scrollIntoView({ block: 'center', behavior: 'instant' }); const from = scrollY; a.click(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return { from, now: scrollY, path: location.pathname }; });
    ok('produkti hapet nga maja pa rrëshqitje', at.from > 300 && at.now === 0 && /\/p\//.test(at.path), at);
    await p.goBack(); await p.waitForTimeout(400);
    ok('kthimi ruan vendin në listë', Math.abs((await p.evaluate(() => scrollY)) - at.from) < 5, at);
    const n = await p.evaluate(async () => { let n = 0; const o = new MutationObserver((l) => { n += l.length; }); ['#quick', '#grid'].forEach((s) => o.observe(document.querySelector(s), { childList: true })); for (let i = 0; i < 5; i++) dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 80)); return n; });
    ok('resize nuk rindërton listën', n === 0, n);
    const blur = await p.evaluate(() => [...document.querySelectorAll('.header, .header *, .navbar, .bnav, .pp__bar')].filter((e) => !['none', ''].includes(getComputedStyle(e).backdropFilter)).map((e) => e.className));
    ok('shiritat fiksë pa turbullim', !blur.length, blur);
    ok('rrjedhshmëria · gabime', !p.errs.length, p.errs);
    await p.context().close();
  },
  async shpjegimi() {
    // "Çfarë ka brenda një PC?": pa 3D shpjegimi punon si tekst, pjesë pas pjese.
    const p = await open('');
    const card = p.locator('.bp .xcard'), text = async () => (await card.innerText()).replace(/\s+/g, ' ');
    ok('shpjegimi · fillimi', /brenda një PC/.test(await text()), await text());
    await card.locator('.xcard__go').click();
    const seen = new Set();
    for (let i = 1; i <= 8; i++) {
      const t = await text(); seen.add(await card.locator('.xcard__txt b').innerText());
      ok(`shpjegimi · pjesa ${i}`, t.startsWith(`${i} / 8`) && (await card.locator('.xcard__pick').innerText()).length > 3 && (await card.locator('.xcard__fact').innerText()).length > 5, t);
      ok(`shpjegimi · fokusi mbetet te shigjeta ${i}`, await p.evaluate(() => document.activeElement?.dataset?.xgo === '1'));
      if (i < 8) await p.keyboard.press('ArrowRight');
    }
    ok('shpjegimi · tetë pjesë të ndryshme', seen.size === 8, [...seen]);
    await card.locator('[data-xgo="1"]').click(); ok('shpjegimi · në fund kthehet te fillimi', /brenda një PC/.test(await text()), await text());
    await p.click('[data-bp="g4k"]'); await card.locator('.xcard__go').click();
    ok('shpjegimi ndjek konfigurimin', (await card.locator('.xcard__pick').innerText()) === (await p.locator('#bpParts b').first().innerText()), await text());
    const q = await open('#builder=pjeset', { width: 390, height: 844 });
    ok('lidhja e shpjegimit hap konfiguruesin', await q.evaluate(() => !document.querySelector('#builder').hidden && document.querySelector('.builder__stage .xcard').hidden));
    ok('shpjegimi · gabime', !p.errs.length && !q.errs.length, [...p.errs, ...q.errs]);
  },
  async terminet() {
    const p = await open('#/servisi');
    await p.click('#bookForm button[type=submit]'); await p.waitForTimeout(100);
    ok('termini kërkon emrin', (await p.locator('#bookForm').count()) === 1);
    await p.fill('#bk-name', 'Test Klienti'); await p.fill('#bk-phone', '+383 44 111 222'); await p.click('#bookForm button[type=submit]'); await p.waitForTimeout(250);
    ok('termini ruhet', (await p.locator('#bookDone').count()) === 1);
    ok('terminet · gabime', !p.errs.length, p.errs);
  },
  // Lidhjet që stafi zgjedh në CMS duhet të hapin faqe që ekzistojnë; rrjetet sociale dhe versioni prezantues vijnë nga CMS-i.
  async cms() {
    const src = readFileSync(join(ROOT, 'js/cms-data.js'), 'utf8');
    const patch = `(() => { const set = (hrefs, extra) => { let v; Object.defineProperty(window, 'CMS_DATA', { configurable: true, get: () => v, set: (d) => { const st = d.state; const base = st.placements[0]; st.placements = hrefs.map((h, i) => ({ ...base, id: 't' + i, order: i, slideType: 'launch', cta: { ...base.cta, href: h } })); Object.assign(st.settings, extra); v = d; } }); }; set(${JSON.stringify(['/produktet/laptope', '/koleksioni/gaming', '/faqe/warranty', '/produktet?akcija=1', '/keshilla', '/#rezervo', '/kontakt', '/produkt/lp-x1c12', '/klinika', 'javascript:alert(1)', 'https://example.com/x'])}, { demoMode: false, instagram: '@itcom.ks', linkedin: 'https://www.linkedin.com/company/itcom' }); })();`;
    const g = src.match(/window\.([A-Z_a-z]+)\s*=/)?.[1];
    const p = await open('', { init: patch.replaceAll('CMS_DATA', g) });
    const hrefs = await p.evaluate(() => window.CMS.slides.map((s) => s.href));
    ok('lidhjet e CMS-it', JSON.stringify(hrefs) === JSON.stringify(['#/kategoria/laptope', '#/koleksioni/gaming', '#info-warranty', '#/ofertat', '#/blog', '#/servisi', '#info-contact', 'p/lp-x1c12/', '#/produktet', '', 'https://example.com/x']), hrefs);
    ok('dyqani i hapur nuk ka shënim te fundi', (await p.locator('#demoFoot').count()) === 0);
    ok('rrjetet sociale nga CMS-i', (await p.evaluate(() => [...document.querySelectorAll('#footerSocial a')].map((a) => a.href).join(' '))) === 'https://www.instagram.com/itcom.ks https://www.linkedin.com/company/itcom');
    await p.goto(B + 'p/cp-9800x3d/', { waitUntil: 'networkidle' });
    ok('dyqani i hapur nuk tregon kartën pa u aktivizuar', (await p.locator('.paycard').count()) === 0);
    const d = await open('p/cp-9800x3d/');
    ok('versioni prezantues: një shënim te fundi, asnjë fjalë demo', (await d.locator('#demoFoot').count()) === 1 && !(await d.evaluate(() => /\bdemo|koncept|provë u ruajt/i.test(document.body.innerText))));
  },
};

const t0 = Date.now();
const jobs = [...[360, 390, 430, 768, 1024, 1440].map((w) => () => views(w)), ...Object.entries(flows).map(([n, f]) => () => f().catch((e) => ok(n, false, e.message.split('\n')[0])))];
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) { const j = jobs.shift(); try { await j(); } catch (e) { ok('pamjet', false, e.message.split('\n')[0]); } } }));
await browser.close(); server.close();
console.log(`${pass} kontrolle në rregull, ${fails.length} gabime (${Math.round((Date.now() - t0) / 1000)} s)`);
for (const f of fails) console.log('  ✗ ' + f);
process.exit(fails.length ? 1 : 0);
