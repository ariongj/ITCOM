/* ITCOM — dyqani online (JavaScript i thjeshtë, pa build). */
(() => {
  "use strict";

  const S = window.STORE;
  const CATS = window.CATEGORIES;
  const FACETS = window.FACETS;
  const PRODUCTS = window.PRODUCTS;
  // Çmimi i vjetër shfaqet vetëm kur është më i lartë se çmimi aktual (raporti R03, f. 17); produktet me ofertë nuk kanë zbritje.
  PRODUCTS.forEach((p) => { if (p.old !== undefined && !(p.price > 0 && Number(p.old) > p.price && !p.quote)) delete p.old; });
  // Version prezantues: një shënim i vetëm te fundi i faqes (STORE.demo = false kur dyqani hapet për blerësit).
  const DEMO = window.STORE.demo !== false;
  if (!DEMO) document.getElementById("demoFoot")?.remove();
  const byId = Object.fromEntries([...PRODUCTS, ...(window.BUILDER_PARTS || []), ...(window.SERVICES || [])].map((p) => [p.id, p]));

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const group = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  // Format shqip: 1.199,00 €
  const fmt = (n) => { const [i, d] = Math.abs(n).toFixed(2).split("."); return `${n < 0 ? "−" : ""}${group(i)},${d} €`; };
  const fmt0 = (n) => `${group(String(Math.round(n)))} €`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const discount = (p) => (p.old ? Math.round((1 - p.price / p.old) * 100) : 0);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const slugify = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const catSlug = (c) => slugify(c);
  const catFromSlug = (slug) => window.CATEGORIES.find((c) => catSlug(c.id) === slug)?.id;
  // Rrënja e dyqanit (p.sh. /ITCOM/). Çdo produkt ka adresën e vet: /ITCOM/p/<id>/ (faqe statike, e indeksueshme).
  const BASE = new URL(document.baseURI).pathname;
  const productHref = (id) => `${BASE}p/${encodeURIComponent(id)}/`;
  // Faqet statike të kategorive (/ITCOM/kategoria/<slug>/) hapen si katalogu përkatës.
  const pathCategory = () => { const m = location.pathname.slice(BASE.length).match(/^kategoria\/([^/]+)\/?$/); return m ? decodeURIComponent(m[1]) : null; };
  const pathProduct = () => { const m = location.pathname.slice(BASE.length).match(/^p\/([^/]+)\/?$/); return m ? decodeURIComponent(m[1]) : null; };
  // Navigimi mes pamjeve (ballina, katalogu, produkti, shporta, porosia) bëhet me hash, që Back të punojë.
  // Navigim brenda dyqanit: adresat #/… në rrënjë, faqet e produkteve me adresën e tyre (pa ringarkim).
  const Motion = window.ITCOM?.motion; // js/motion.js; mungon ose pushon pa e prishur dyqanin
  const turnPage = (render, back) => (Motion ? Motion.page(render, back) : render());
  const go = (target) => {
    const next = target.startsWith("#") ? BASE + target : target;
    if (next === location.pathname + location.hash) route();
    else if (target.startsWith("#") && location.pathname === BASE) location.hash = target;
    else { history.pushState(null, "", next); turnPage(() => { route(); $("#main").focus({ preventScroll: true }); }); }
  };
  const announce = (text) => { const el = document.getElementById("announce"); if (el) { el.textContent = ""; setTimeout(() => { el.textContent = text; }, 30); } };

  // Ruajtja në shfletues mund të mos jetë e disponueshme; dyqani punon edhe pa të.
  const saved = {
    get(key, fallback) { try { const v = localStorage.getItem("itcom:" + key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem("itcom:" + key, JSON.stringify(value)); } catch { /* ignore */ } },
  };

  /* ================================================================ ikonat */
  const ICON = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
    desktop: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10 6h4M10 9h4"/><circle cx="12" cy="17" r="1"/>',
    monitor: '<rect x="2" y="3" width="20" height="13" rx="1.5"/><path d="M8 21h8M12 16v5"/>',
    tablet: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M11 18h2"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r="1"/>',
    storage: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    gpu: '<rect x="2" y="6" width="20" height="11" rx="1.5"/><circle cx="9" cy="11.5" r="3"/><circle cx="16" cy="11.5" r="3"/><path d="M5 17v2h8"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    printer: '<path d="M6 9V2h12v7"/><rect x="2" y="9" width="20" height="9" rx="2"/><path d="M6 14h12v8H6z"/>',
    server: '<rect x="3" y="3" width="18" height="7" rx="1.5"/><rect x="3" y="14" width="18" height="7" rx="1.5"/><path d="M7 6.5h.01M7 17.5h.01"/>',
    bag: '<path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    truck: '<path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    store: '<path d="M3 9 4.5 3h15L21 9M3 9v12h18V9M3 9h18M9 21v-6h6v6"/>',
    compare: '<path d="M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7"/>',
  };
  const svg = (paths, cls = "icon") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const catIcon = (id) => ICON[CATS.find((c) => c.id === id)?.icon] || ICON.grid;
  // Ikonat Lucide (js/icons.js): një familje, kontur 1,8 px.
  const LU = window.LUCIDE || {};
  const lucide = (name, cls = "icon") => (LU[name] ? svg(LU[name], cls) : "");

  /* ================================================================ arkitektura e katalogut (grupe → nënkategori) */
  // Nga CMS-i (menuja "Kategoritë") ose struktura bazë te js/categories.js. Çdo nënkategori ka destinacion:
  // katalogun kur ka produkte, ose faqen e saj me kërkesë për ofertë kur ende nuk ka.
  const GROUPS = (window.CMS?.categoryGroups || window.CATEGORY_GROUPS || []).map((g) => ({
    ...g,
    // Nënkategoria lidhet me kategorinë e dyqanit me të njëjtin emër (ose me `cat` të dhënë shprehimisht).
    subs: g.subs.map((x) => {
      const cat = x.cat || (PRODUCTS.some((p) => p.cat === x.name) ? x.name : undefined);
      return { ...x, cat, count: cat ? PRODUCTS.filter((p) => p.cat === cat).length : 0 };
    }),
  }));
  GROUPS.forEach((g) => { g.cats = g.subs.filter((x) => x.count).map((x) => x.cat); g.count = g.subs.reduce((n, x) => n + x.count, 0); });
  const groupBySlug = (slug) => GROUPS.find((g) => g.slug === slug);
  const subBySlug = (slug) => { for (const g of GROUPS) { const x = g.subs.find((y) => y.slug === slug); if (x) return { g, x }; } return null; };
  const groupOfCat = (cat) => GROUPS.find((g) => g.cats.includes(cat));
  // Nënkategoria me produkte hap katalogun e kategorisë së dyqanit; pa produkte, faqen e saj me kërkesë.
  const subHref = (x) => `#/kategoria/${x.cat ? catSlug(x.cat) : x.slug}`;

  /* ================================================================ ndihmës për produktet */
  const imgSrc = (p) => p.img || `assets/products/${p.id}.webp`;
  // Fotot e produkteve kanë versione 480 dhe 720 px (scripts/build-thumbs.py): srcset + sizes, që kartat dhe telefoni
  // të mos shkarkojnë foton 1000–1200 px (Raundi 04, f. 24). Fotot nga CMS-i me adresë tjetër mbeten siç janë.
  const THUMB_RE = /^(assets\/products\/(?:photo\/dark\/|photo\/|real\/)?)([^/]+\.webp)$/;
  const srcsetOf = (src) => { const m = THUMB_RE.exec(src || ""); return m ? `${m[1]}480/${m[2]} 480w, ${m[1]}720/${m[2]} 720w, ${src} 1000w` : ""; };
  const SIZES = {
    card: "(max-width: 479px) 112px, (max-width: 760px) 46vw, (max-width: 1100px) 30vw, 280px",
    main: "(max-width: 1024px) 92vw, 600px",
    deal: "(max-width: 760px) 300px, 320px",
    thumb: "96px",
  };
  const imgAttrs = (src, sizes = "card") => { const set = srcsetOf(src); return set ? `srcset="${esc(set)}" sizes="${SIZES[sizes] || sizes}"` : ""; };
  const media = (p, cls = "", eager = false, sizes = "card") =>
    `<div class="media ${cls}"><img src="${esc(imgSrc(p))}" ${imgAttrs(imgSrc(p), sizes)} alt="${esc(p.name)}" data-pid="${p.id}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" /></div>`;
  // Nëse një foto mungon, shfaqet vizatimi i produktit.
  document.addEventListener("error", (e) => {
    const el = e.target;
    if (el.tagName === "IMG" && el.dataset.pid && byId[el.dataset.pid]) el.outerHTML = window.productArt(byId[el.dataset.pid]);
  }, true);

  const LOGOS = window.BRAND_LOGOS || {};
  const logoSvg = (name, cls = "") => (LOGOS[name] ? `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${LOGOS[name].path}"/></svg>` : "");
  // Logo me ngjyrën zyrtare dhe kutinë e saktë të vizatimit (brezi i markave): madhësi optike e balancuar, gjerësia max 3,4×lartësia.
  const logoColor = (name) => {
    const l = LOGOS[name];
    if (!l) return `<span class="wordmark">${esc(name)}</span>`;
    const [, , w, h] = (l.vb || "0 0 24 24").split(" ").map(Number);
    const ratio = w / h;
    const H = ratio > 3.4 ? 3.4 / ratio : ratio > 1.6 ? 0.75 : 0.95;
    return `<svg class="blogo" viewBox="${l.vb || "0 0 24 24"}" style="height:${(H).toFixed(3)}em;width:${(H * ratio).toFixed(3)}em" aria-hidden="true"><path fill="${l.hex}" d="${l.path}"/></svg>`;
  };
  const brandMark = (name) => `<span class="bmark ${LOGOS[name] ? "" : "bmark--text"}">${logoSvg(name)}<span>${esc(name)}</span></span>`;


  // Fotoja e një kategorie: produkti i zgjedhur te CATEGORY_FACES, ndryshe i pari me sfond të bardhë.
  const faceOf = (cat) => {
    const list = PRODUCTS.filter((p) => p.cat === cat), want = (window.CATEGORY_FACES || {})[cat];
    return (want && list.find((p) => p.id.startsWith(want))) || list.find((p) => !/\/dark\//.test(imgSrc(p))) || list[0];
  };
  const catPic = (cat) => { const p = faceOf(cat); return p ? `<span class="media" aria-hidden="true"><img src="${esc(imgSrc(p))}" ${imgAttrs(imgSrc(p), "thumb")} alt="" data-pid="${p.id}" loading="lazy" decoding="async" /></span>` : ""; };
  const catTile = (x) => `<li><a class="ctile" href="${subHref(x)}">${catPic(x.cat)}<span><b>${esc(x.name)}</b><small>${plural(x.count, "produkt", "produkte")}</small></span></a></li>`;

  // Produkt pa çmim të ITCOM ende (paketa me foto reale): shitet me ofertë, jo nga shporta.
  const isQuote = (p) => !!p.quote || !(p.price > 0);
  const stockLabel = (p) => {
    if (isQuote(p)) return '<span class="stock stock--quote">Me porosi · çmimi me kërkesë</span>';
    if (!p.stock) return '<span class="stock stock--out">Jashtë stokut</span>';
    if (p.stock <= 5) return `<span class="stock stock--low">Vetëm ${p.stock} copë në stok</span>`;
    return '<span class="stock stock--in">Në stok</span>';
  };

  const priceHTML = (p) => (isQuote(p) ? `<span class="price price--quote">Çmimi me kërkesë</span>` :
    `<span class="price ${p.old ? "price--sale" : ""}">${fmt(p.price)}</span>${p.old ? `<span class="price-old">${fmt(p.old)}</span>` : ""}`);
  const priceText = (p) => (isQuote(p) ? "Çmimi me kërkesë" : fmt(p.price));

  const inst = (p) => `ose ${S.installments} × ${fmt(p.price / S.installments)} në muaj`;

  const facetDef = (cat, key) => (FACETS[cat] || []).find((f) => f.key === key);
  const fmtVal = (cat, key, v) => { const d = facetDef(cat, key); return d && d.fmt ? d.fmt(Number(v)) : String(v); };

  function keySpecs(p) {
    return (FACETS[p.cat] || [])
      .filter((f) => p.attrs[f.key] !== undefined && !["Pa Wi‑Fi", "Jo"].includes(p.attrs[f.key]) && !(p.cat === "Laptopë" && f.key === "type"))
      .filter((f) => p.cat !== "Laptopë" || f.key !== "gpu" || (p.attrs.gpu !== "E integruar" && !String(p.attrs.cpu || "").includes(p.attrs.gpu))) // në kartë vetëm kur thotë diçka
      .map((f) => (f.key === "usbc" ? "USB‑C" : f.key === "poe" ? "PoE" : f.fmt ? f.fmt(p.attrs[f.key]) : p.attrs[f.key]))
      .slice(0, 4);
  }

  /* ================================================================ kërkimi
     Pa shenja (ë→e, ç→c), shkronjat ndahen nga numrat ("rtx4070" = "RTX 4070", "32gb" = "32 GB"),
     sinonime shqip/anglisht, gabime të vogla shtypi dhe renditje sipas përshtatjes (emri > marka > kategoria > specifikat). */
  const fold = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const words = (s) => fold(s).replace(/([a-z])(\d)/g, "$1 $2").replace(/(\d)([a-z])/g, "$1 $2").split(/[^a-z0-9]+/).filter(Boolean);
  const tokens = (q) => words(q);
  const SYN = {
    laptop: ["laptope", "notebook"], laptope: ["laptop"], notebook: ["laptope", "laptop"], kompjuter: ["pc", "desktop"], pc: ["kompjuter", "desktop"],
    gpu: ["grafike", "geforce", "radeon", "rtx"], grafike: ["gpu"], videokarte: ["grafike"], kartele: ["kartela"], kartela: ["kartele"],
    cpu: ["procesor", "procesore", "ryzen", "core"], procesor: ["procesore", "cpu"], procesore: ["procesor", "cpu"],
    ram: ["memorie", "ddr"], memorie: ["ram"], memoria: ["ram", "memorie"],
    mouse: ["maus"], maus: ["mouse"], mi: ["maus"], keyboard: ["tastiera", "tastiere"], tastiere: ["tastiera"], tastiera: ["tastiere"],
    headphones: ["kufje"], headset: ["kufje"], kufje: ["headset", "headphones"], degjuese: ["kufje"],
    monitor: ["monitore"], monitore: ["monitor"], ekran: ["monitor", "monitore", "ekrani"],
    printer: ["printere", "multifunksionale"], printere: ["printer"], shtypes: ["printer", "printere"],
    router: ["routere", "ruter"], ruter: ["router", "routere"], wifi: ["wi", "fi"], switch: ["switch"],
    phone: ["telefona", "telefon"], telefon: ["telefona"], celular: ["telefona"], tablet: ["tablete"], tablete: ["tablet"],
    disk: ["ssd", "hdd", "disqe"], ssd: ["disk"], kase: ["kasa"], case: ["kasa"], psu: ["furnizues"], napajanje: ["furnizues"],
    ftohes: ["ftohje", "cooler"], cooler: ["ftohje", "ftohes"], kamera: ["kamere"], webcam: ["kamere", "webcam"],
    karikues: ["charger"], charger: ["karikues"], kabell: ["kabllo"], kabllo: ["kabell", "cable"], cable: ["kabllo"],
  };
  // Indeksi: çdo fjalë me peshën e fushës ku gjendet (emri 5, marka 4, kategoria 3, kodi 2, specifikat 1).
  const searchIndex = Object.fromEntries(PRODUCTS.map((p) => {
    const m = new Map();
    const add = (text, w) => words(text).forEach((x) => { if ((m.get(x) || 0) < w) m.set(x, w); });
    add(p.name, 5); add(p.brand, 4); add(p.cat, 3); add(p.id, 2);
    (p.specs || []).forEach((s) => add(s, 1));
    Object.values(p.attrs || {}).forEach((v) => add(v, 1));
    return [p.id, { m, name: fold(p.name) }];
  }));
  // Qëllimi i kërkimit: kur një fjalë (ose sinonimi i saj) emërton një kategori, produktet e asaj kategorie dalin të parat
  // ("gpu" → kartela grafike, "ram" → memorie RAM), edhe kur emri i një laptopi përmend "GPU".
  const CAT_WORDS = Object.fromEntries([...new Set(PRODUCTS.map((p) => p.cat))].map((c) => [c, new Set(words(c))]));
  const intentCats = (q) => {
    const out = new Set();
    for (const t of tokens(q)) for (const c of [t, ...(SYN[t] || [])]) for (const [cat, ws] of Object.entries(CAT_WORDS)) if (ws.has(c) && !/^\d+$/.test(c)) out.add(cat);
    return out;
  };
  const VOCAB = [...new Set(Object.values(searchIndex).flatMap((x) => [...x.m.keys()]).filter((w) => w.length >= 3 && !/^\d+$/.test(w)))];
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  // Sa mirë përputhet një fjalë e kërkimit me produktin: e plotë > fillim fjale > brenda fjale > gabim i vogël shtypi.
  function tokenScore(idx, t) {
    let best = 0;
    for (const c of [t, ...(SYN[t] || [])]) {
      const num = /^\d+$/.test(c);
      for (const [w, weight] of idx.m) {
        let s = 0;
        if (w === c) s = 3;
        else if (w.startsWith(c) && (c.length >= 2 || num)) s = num ? 1.5 : 2;
        else if (!num && c.length >= 4 && w.includes(c)) s = 1;
        else if (!num && c.length >= 5 && !/\d/.test(w) && lev(w, c, c.length >= 8 ? 2 : 1) <= (c.length >= 8 ? 2 : 1)) s = 0.6;
        if (c !== t) s *= 0.8;
        if (s * weight > best) best = s * weight;
      }
    }
    return best;
  }
  let scoreCache = { q: null, m: new Map(), cats: new Set() };
  function searchScore(p, q) {
    if (scoreCache.q !== q) scoreCache = { q, m: new Map(), cats: intentCats(q) };
    if (scoreCache.m.has(p.id)) return scoreCache.m.get(p.id);
    const idx = searchIndex[p.id];
    const ts = tokens(q);
    let total = 0;
    if (!idx || !ts.length) total = 0;
    else {
      for (const t of ts) { const s = tokenScore(idx, t); if (!s) { total = 0; break; } total += s; }
      if (total) {
        const fq = fold(q).trim();
        if (idx.name.startsWith(fq)) total += 8; else if (idx.name.includes(fq)) total += 4;
        if (scoreCache.cats.has(p.cat)) total += 12;
        if (p.stock > 0 && !isQuote(p)) total += 0.5;
      }
    }
    scoreCache.m.set(p.id, total);
    return total;
  }
  const textMatch = (p, q) => searchScore(p, q) > 0;
  // "A ke parasysh …?": fjala më e afërt nga markat, kategoritë dhe emrat e produkteve.
  function didYouMean(q) {
    const out = tokens(q).map((t) => {
      if (/^\d+$/.test(t) || VOCAB.includes(t) || SYN[t]) return t;
      let best = null, bd = 9;
      const max = t.length >= 7 ? 2 : 1;
      for (const w of VOCAB) { const d = lev(t, w, max); if (d < bd || (d === bd && best && w.length < best.length)) { bd = d; best = w; } }
      return bd <= max ? best : null;
    });
    if (out.some((x) => !x)) return "";
    const s = out.join(" ");
    return s !== tokens(q).join(" ") ? s : "";
  }

  function deliveryDate(workdays) {
    const d = new Date();
    let n = 0;
    while (n < workdays) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) n++; }
    // Emrat shqip të ditëve dhe muajve, pa u mbështetur te të dhënat e shfletuesit.
    const days = ["e diel", "e hënë", "e martë", "e mërkurë", "e enjte", "e premte", "e shtunë"];
    const months = ["janar", "shkurt", "mars", "prill", "maj", "qershor", "korrik", "gusht", "shtator", "tetor", "nëntor", "dhjetor"];
    return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
  }

  /* ================================================================ gjendja */
  const catMax = (cat) => Math.ceil(Math.max(...PRODUCTS.filter((p) => cat === "All" || p.cat === cat).map((p) => p.price)) / 50) * 50;
  const blankFilters = (cat = "All") => ({ q: "", cat, brands: new Set(), f: {}, min: 0, max: catMax(cat), inStock: false, onSale: false, freeShip: false, priced: false, col: null, grp: null });
  // Koleksionet nga CMS-i (Produktet → Koleksionet): grupe produktesh me adresën e vet (#/koleksioni/<slug>).
  const COLLECTIONS = window.CMS?.collections || [];
  const colBySlug = (slug) => COLLECTIONS.find((c) => c.slug === slug);
  // Raundi 04, f. 13: 6 produkte në telefon, pastaj +6; desktop 12 + 12.
  const perPage = () => (matchMedia("(max-width: 760px)").matches ? 6 : 12);
  const state = Object.assign(blankFilters(), { sort: "featured", per: perPage(), page: 1 });
  const closedFacets = new Set(saved.get("closedFacets", []));
  const expandedFacets = new Set();

  let cart = saved.get("cart", []).filter((l) => byId[l.id] && byId[l.id].stock > 0);
  // Konfigurimet PC nga ndërtuesi: pjesët mbeten rreshta të veçantë (çmimi, stoku, zbritjet), të shënuar me `pc`,
  // dhe shfaqen si një grup me listën e saktë të pjesëve.
  let pcs = saved.get("pcs", {});
  cart = cart.filter((l) => !l.pc || pcs[l.pc]);
  for (const k of Object.keys(pcs)) if (!cart.some((l) => l.pc === k)) delete pcs[k];
  let wish = new Set(saved.get("wish", []).filter((id) => byId[id]));
  let compare = saved.get("cmp", []).filter((id) => byId[id]);
  let recent = saved.get("recent", []).filter((id) => byId[id]);
  const cartQty = (id) => cart.reduce((n, l) => n + (l.id === id ? l.qty : 0), 0);

  /* ================================================================ filtrimi */
  function matches(p, skip = "") {
    if (skip !== "cat" && state.cat !== "All" && p.cat !== state.cat) return false;
    if (state.col && !state.col.productIds.includes(p.id)) return false;
    if (state.grp && !state.grp.cats.includes(p.cat)) return false;
    if (skip !== "brand" && state.brands.size && !state.brands.has(p.brand)) return false;
    if (skip !== "price" && (p.price < state.min || p.price > state.max)) return false;
    if (skip !== "inStock" && state.inStock && !p.stock) return false;
    if (skip !== "onSale" && state.onSale && !p.old) return false;
    if (skip !== "freeShip" && state.freeShip && !(!isQuote(p) && p.price >= S.freeShippingFrom)) return false;
    if (skip !== "priced" && state.priced && isQuote(p)) return false;
    for (const [k, set] of Object.entries(state.f)) {
      if (!set.size || skip === "f:" + k) continue;
      const v = p.attrs[k];
      if (v === undefined || !set.has(String(v))) return false;
    }
    if (state.q && !textMatch(p, state.q)) return false;
    return true;
  }

  const CAT_ORDER = (p) => window.CATEGORIES.findIndex((c) => c.id === p.cat);
  const SORTS = {
    featured: (a, b) => isQuote(a) - isQuote(b) || (b.stock > 0) - (a.stock > 0) || (b.old ? 1 : 0) - (a.old ? 1 : 0) || CAT_ORDER(a) - CAT_ORDER(b) || b.price - a.price,
    "price-asc": (a, b) => isQuote(a) - isQuote(b) || a.price - b.price,
    "price-desc": (a, b) => isQuote(a) - isQuote(b) || b.price - a.price,
    discount: (a, b) => discount(b) - discount(a) || b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name, "sq"),
  };

  const priceActive = () => state.min > 0 || state.max < catMax(state.cat);

  function activeFilters() {
    const out = [];
    if (state.col) out.push(["col", "Koleksioni", state.col.title]);
    if (state.grp) out.push(["grp", "Grupi", state.grp.name]);
    if (state.q) out.push(["q", "Kërkimi", `“${state.q}”`]);
    if (state.cat !== "All") out.push(["cat", "Kategoria", state.cat]);
    state.brands.forEach((b) => out.push(["brand:" + b, "Brendi", b]));
    for (const [k, set] of Object.entries(state.f)) {
      const label = facetDef(state.cat, k)?.label || k;
      set.forEach((v) => out.push([`f:${k}:${v}`, label, fmtVal(state.cat, k, v)]));
    }
    if (priceActive()) out.push(["price", "Çmimi", `${fmt0(state.min)} – ${fmt0(state.max)}`]);
    if (state.inStock) out.push(["inStock", "", "Në stok"]);
    if (state.onSale) out.push(["onSale", "", "Në zbritje"]);
    if (state.freeShip) out.push(["freeShip", "", "Dërgesë falas"]);
    if (state.priced) out.push(["priced", "", "Me çmim"]);
    return out;
  }

  function removeFilter(key) {
    if (key === "q") { state.q = ""; $("#search").value = ""; }
    else if (key === "cat") return setCat("All");
    else if (key === "col") { state.col = null; state.page = 1; return goCatalog(); }
    else if (key === "grp") { state.grp = null; state.page = 1; return goCatalog(); }
    else if (key.startsWith("brand:")) state.brands.delete(key.slice(6));
    else if (key.startsWith("f:")) { const [, k, ...v] = key.split(":"); state.f[k]?.delete(v.join(":")); }
    else if (key === "price") { state.min = 0; state.max = catMax(state.cat); }
    else state[key] = false;
    state.page = 1;
    render();
  }

  function resetFilters(cat = "All") {
    const keep = { sort: state.sort, per: state.per };
    Object.assign(state, blankFilters(cat), keep, { page: 1 });
    $("#search").value = "";
  }

  function setCat(cat) {
    state.cat = cat;
    state.f = {};
    const brands = new Set(PRODUCTS.filter((p) => cat === "All" || p.cat === cat).map((p) => p.brand));
    state.brands.forEach((b) => brands.has(b) || state.brands.delete(b));
    state.min = 0;
    state.max = catMax(cat);
    state.page = 1;
    render();
  }

  /* ================================================================ filtrat (paneli anësor) */
  function facetGroup(fid, title, body, active = 0) {
    return `<details class="facet" data-fid="${esc(fid)}" ${closedFacets.has(fid) ? "" : "open"}>
      <summary>${esc(title)}${active ? `<span class="pill">${active}</span>` : ""}</summary>
      <div class="facet__body">${body}</div></details>`;
  }

  function checkList(fid, items, limit = 6) {
    const more = expandedFacets.has(fid);
    const rows = items.map((it, i) => `
      <label class="check ${it.count || it.checked ? "" : "is-zero"}" data-label="${esc(String(it.label).toLowerCase())}" data-rank="${i}" ${!more && i >= limit && !it.checked ? "hidden" : ""}>
        <input type="checkbox" data-fk="${esc(it.fk)}" ${it.checked ? "checked" : ""} ${!it.count && !it.checked ? "disabled" : ""} />
        <span>${it.html || esc(it.label)}</span><span class="count">${it.count}</span>
      </label>`).join("");
    const btn = items.length > limit ? `<button type="button" class="link-btn facet__more" data-more="${esc(fid)}">${more ? "Shfaq më pak" : `Shfaq të gjitha (${items.length})`}</button>` : "";
    return rows + btn;
  }

  const PRESETS = [[0, 200], [200, 500], [500, 1000], [1000, 2000], [2000, Infinity]];

  function renderFacets() {
    const focusKey = document.activeElement?.dataset?.fk;
    const pool = PRODUCTS.filter((p) => state.cat === "All" || p.cat === state.cat);
    const groups = [];

    if (state.cat === "All") {
      const items = CATS.map((c) => ({ fk: "cat:" + c.id, label: c.id, count: PRODUCTS.filter((p) => p.cat === c.id && matches(p, "cat")).length, checked: false })).filter((x) => x.count);
      if (items.length) groups.push(facetGroup("cat", "Kategoria", checkList("cat", items, 10)));
    }

    const max = catMax(state.cat);
    const presets = PRESETS.filter(([a]) => a < max).map(([a, b]) => {
      const hi = Math.min(b, max);
      const label = a === 0 ? `Deri në ${fmt0(b)}` : b === Infinity || b >= max ? `Mbi ${fmt0(a)}` : `${group(String(a))}–${fmt0(b)}`;
      return `<button type="button" data-preset="${a}-${hi}" aria-pressed="${state.min === a && state.max === hi}">${label}</button>`;
    }).join("");
    // Kategori vetëm me produkte me ofertë: pa filtër çmimi (nuk ka çmime për të filtruar).
    if (max > 0) groups.push(facetGroup("price", "Çmimi", `
      <div class="price-inputs">
        <label><input type="number" id="pmin" inputmode="numeric" min="0" max="${max}" value="${state.min}" aria-label="Çmimi minimal në euro" /></label>
        <span class="muted">–</span>
        <label><input type="number" id="pmax" inputmode="numeric" min="0" max="${max}" value="${state.max}" aria-label="Çmimi maksimal në euro" /></label>
      </div>
      <div class="dual">
        <div class="dual__track"></div><div class="dual__fill" id="dualFill"></div>
        <input type="range" id="rmin" min="0" max="${max}" step="10" value="${state.min}" aria-label="Çmimi minimal" />
        <input type="range" id="rmax" min="0" max="${max}" step="10" value="${state.max}" aria-label="Çmimi maksimal" />
      </div>
      <div class="presets">${presets}</div>`, priceActive() ? 1 : 0));

    const brands = [...new Set(pool.map((p) => p.brand))].sort((a, b) => a.localeCompare(b));
    const brandItems = brands.map((b) => ({ fk: "brand:" + b, label: b, html: brandMark(b), count: PRODUCTS.filter((p) => p.brand === b && matches(p, "brand")).length, checked: state.brands.has(b) })).filter((x) => x.count || x.checked);
    if (brandItems.length)
    groups.push(facetGroup("brand", "Brendi",
      (brandItems.length > 8 ? `<input type="search" class="facet__search" data-bsearch placeholder="Kërko ndër ${brandItems.length} marka" aria-label="Kërko markat" />` : "") + checkList("brand", brandItems, 8),
      state.brands.size));

    if (state.cat !== "All") {
      for (const def of FACETS[state.cat] || []) {
        const values = [...new Set(pool.map((p) => p.attrs[def.key]).filter((v) => v !== undefined))]
          .sort((a, b) => (def.num ? a - b : String(a).localeCompare(String(b), "sq", { numeric: true })));
        if (values.length < 2) continue;
        const sel = state.f[def.key] || new Set();
        const items = values.map((v) => ({
          fk: `f:${def.key}:${v}`,
          label: def.fmt ? def.fmt(v) : v,
          count: PRODUCTS.filter((p) => String(p.attrs[def.key]) === String(v) && matches(p, "f:" + def.key)).length,
          checked: sel.has(String(v)),
        }));
        groups.push(facetGroup("f:" + def.key, def.label, checkList("f:" + def.key, items), sel.size));
      }
    }

    const inStockCount = PRODUCTS.filter((p) => p.stock && matches(p, "inStock")).length;
    const saleCount = PRODUCTS.filter((p) => p.old && matches(p, "onSale")).length;
    groups.push(facetGroup("avail", "Disponueshmëria", checkList("avail", [
      { fk: "inStock", label: "Në stok", count: inStockCount, checked: state.inStock },
      { fk: "onSale", label: "Në zbritje", count: saleCount, checked: state.onSale },
    ]), (state.inStock ? 1 : 0) + (state.onSale ? 1 : 0)));


    $("#facetHost").innerHTML = groups.join("");
    syncDual();
    if (focusKey) $(`[data-fk="${CSS.escape(focusKey)}"]`)?.focus();
  }

  function syncDual() {
    const max = catMax(state.cat);
    const fill = $("#dualFill");
    if (!fill) return;
    fill.style.left = (state.min / max) * 100 + "%";
    fill.style.right = 100 - (state.max / max) * 100 + "%";
  }

  /* ================================================================ rezultatet */
  const addLabel = (p, inCart) => (isQuote(p) ? "Kërko ofertë" : !p.stock ? "Jashtë stokut" : inCart ? "Në shportë" : "Shto në shportë");
  // Butoni i kartës: shporta, ose kërkesa për ofertë kur çmimi i ITCOM ende nuk është caktuar.
  const cardCta = (p, inCart, cls = "btn btn--cta btn--block add") => (isQuote(p)
    ? `<button type="button" class="${cls.replace(" add", "")} btn--quote" data-quote="${p.id}" aria-label="Kërko ofertë: ${esc(p.name)}">Kërko ofertë</button>`
    : !(p.stock > 0) ? `<button type="button" class="${cls.replace(" add", "")} btn--notify" data-notify="${p.id}" aria-label="Më njofto kur vjen: ${esc(p.name)}">Më njofto kur vjen</button>`
    : `<button type="button" class="${cls} ${inCart ? "added" : ""}" data-add="${p.id}" aria-label="${esc(addLabel(p, inCart))}: ${esc(p.name)}">${addLabel(p, inCart)}</button>`);
  // Etiketa vetëm kur ka arsye reale: zbritje e vërtetë ose produkt i ri.
  const cardTag = (p, pick) => {
    const d = discount(p);
    if (d) return `<span class="ptag ptag--sale">−${d}%</span>`;
    if (pick) return `<span class="ptag">Përzgjedhje ITCOM</span>`;
    if (p.badge && p.badge !== "Më i shituri") return `<span class="ptag">${esc(p.badge)}</span>`;
    return "";
  };
  const shortSpecs = (p) => keySpecs(p).slice(0, 3).join(" · ") || p.specs.slice(0, 2).join(" · ");

  // Emër i shkurtër në kartë (Raundi 04, f. 5 dhe 13): markë + model; emri i plotë dhe SKU-ja mbeten në faqen e produktit.
  function shortName(p) {
    let s = p.name.split(/\s+[-–|/]\s+/)[0].replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (s.length > 42 && s.includes(", ")) s = s.split(", ")[0];
    if (s.length < 8) return p.name;
    const pack = /\b(PIB|WOF|Box)\b/i.test(p.name) ? " (Box)" : /\b(OEM|Tray)\b/i.test(p.name) ? " (OEM)" : "";
    return s + (s.includes(pack.trim()) ? "" : pack);
  }
  // Mënyrat e pagesës që ITCOM ka konfirmuar (CMS → Cilësimet); asnjë metodë e sajuar (Raundi 04, f. 21).
  const PAY_METHODS = [
    ["cod", "Pagesë në dorëzim", "me para në dorë te korrieri"],
    ["card", "Pagesë me kartë", "Visa ose Mastercard; lidhjen ose terminalin e pagesës e konfirmon ekipi"],
    ["bank", "Transfertë bankare", "faturë pro‑forma me email; porosia niset pas pagesës"],
  ];
  const payMethods = () => PAY_METHODS.filter(([k]) => S.payments?.[k]);
  // Logot e kartave (Visa: Simple Icons, CC0; Mastercard: dy rrathët në ngjyrat zyrtare). Markat u përkasin pronarëve.
  const CARD_LOGOS = `<span class="cards"><svg class="cards__mc" viewBox="0 0 38 24" role="img" aria-label="Mastercard"><circle cx="13" cy="12" r="10" fill="#EB001B"/><circle cx="25" cy="12" r="10" fill="#F79E1B"/><path d="M19 4a10 10 0 0 1 0 16 10 10 0 0 1 0-16z" fill="#FF5F00"/></svg><svg class="cards__visa" viewBox="0 8.124 24 7.751" role="img" aria-label="Visa"><path fill="#1A1F71" d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"/></svg></span>`;
  // Një fjali për pagesën kudo në dyqan: vetëm mënyrat e aktivizuara në CMS, përndryshe konfirmimi me telefon.
  const payLine = () => (payMethods().length ? `Mënyrat e pagesës: ${payMethods().map(([, t]) => t.toLowerCase()).join(", ")}.` : "Mënyrën e pagesës e konfirmojmë me telefon; asnjë pagesë nuk merret online.");
  const cardOn = () => !!S.payments?.card;
  const cardBlock = () => !cardOn() && !DEMO ? "" : `<div class="paycard">
      <span class="paycard__label">Pagesë me kartë</span>
      <div class="paycard__row">${CARD_LOGOS}<p>${cardOn() ? "Visa dhe Mastercard pranohen. Mënyrën e pagesës e zgjidh në porosi." : "Visa dhe Mastercard. Aktivizohet me lidhjen e bankës."}</p></div>
    </div>`;
  // Kësti mujor në kartë: vetëm për produkte me çmim nga 200 € e lart.
  const INST_FROM = 200;
  // Pamja listë: specifikimet kryesore të modelit (nga filtrat e kategorisë), të fshehura në pamjen rrjetë.
  function listSpecs(p) {
    const rows = (FACETS[p.cat] || []).filter((f) => p.attrs[f.key] !== undefined && p.attrs[f.key] !== "").slice(0, 6);
    return rows.length ? `<dl class="pcard__more">${rows.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(fmtVal(p.cat, f.key, p.attrs[f.key]))}</dd></div>`).join("")}</dl>` : "";
  }

  function card(p, opts = {}) {
    const w = wish.has(p.id), inCart = cartQty(p.id) > 0, cmp = compare.includes(p.id);
    const ship = p.price >= S.freeShippingFrom ? "Dërgesë falas" : `Dërgesë ${fmt(S.shippingFee)}`;
    return `
      <article class="pcard" data-id="${p.id}">
        <div class="pcard__top">
          ${cardTag(p, opts.pick)}
          <span class="pcard__icons">
            <button type="button" class="pcard__icon ${cmp ? "is-on" : ""}" data-cmp="${p.id}" aria-pressed="${cmp}" aria-label="${cmp ? "Hiq nga krahasimi" : "Shto për krahasim"}: ${esc(p.name)}">${svg(ICON.compare)}</button>
            <button type="button" class="pcard__icon ${w ? "is-active" : ""}" data-wish="${p.id}" aria-pressed="${w}" aria-label="${w ? "Hiq nga" : "Ruaj te"} të ruajturat: ${esc(p.name)}">${svg(ICON.heart)}</button>
          </span>
        </div>
        <a class="pcard__media" href="${productHref(p.id)}" tabindex="-1" aria-hidden="true">${media(p)}</a>
        <div class="pcard__body">
          <span class="pcard__brand">${esc(p.brand)}</span>
          <h3 class="pcard__title"><a href="${productHref(p.id)}" ${shortName(p) !== p.name ? `title="${esc(p.name)}"` : ""}>${esc(shortName(p))}</a></h3>
          <p class="pcard__specs">${esc(shortSpecs(p))}</p>
          ${listSpecs(p)}
          <div class="pcard__buy">
            <div class="pcard__price">${priceHTML(p)}</div>
            ${!isQuote(p) && S.installments && p.price >= INST_FROM ? `<p class="pcard__inst">ose ${S.installments} × ${fmt(p.price / S.installments)} në muaj</p>` : ""}
            <p class="pcard__stock">${stockLabel(p)}${p.stock && !isQuote(p) ? `<span class="pcard__ship">${ship}</span>` : ""}</p>
            ${cardCta(p, inCart)}
          </div>
        </div>
      </article>`;
  }
  const skeleton = (n) => Array.from({ length: n }, () => `<div class="pcard pcard--skeleton" aria-hidden="true"><div class="sk sk--img"></div><div class="sk sk--line"></div><div class="sk sk--line sk--short"></div><div class="sk sk--btn"></div></div>`).join("");

  // Nënkategoritë e grupit (ose të grupit ku bën pjesë kategoria) si lidhje të shpejta mbi rezultatet.
  function renderSubNav() {
    const g = state.grp || (state.cat !== "All" && !state.col && !state.q ? groupOfCat(state.cat) : null);
    const nav = $("#subNav");
    nav.hidden = !g;
    if (!g) { nav.innerHTML = ""; return; }
    nav.innerHTML = g.subs.map((x) => {
      const on = x.cat && x.cat === state.cat;
      return `<a href="${subHref(x)}" class="subnav__item ${x.count ? "" : "is-empty"}" ${on ? 'aria-current="page"' : ""}>${esc(x.name)}${x.count ? ` <small>${x.count}</small>` : ""}</a>`;
    }).join("");
    // Në telefon rreshti rrëshqet: kategoria e hapur vjen në pamje.
    const cur = nav.querySelector('[aria-current="page"]');
    if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - 16;
  }
  // Faqja e koleksionit: hyrje me foto, pastaj produktet, pastaj shpjegimi i përzgjedhjes dhe ndihma.
  function renderColBlocks() {
    const c = state.col;
    $("#colHero").hidden = !c;
    $("#colWhy").hidden = !c || !c.guide;
    $(".catalog__head h1").classList.toggle("sr-only", !!c);
    if (!c) { $("#colHero").innerHTML = ""; $("#colWhy").innerHTML = ""; return; }
    $("#colHero").innerHTML = `
      <div class="col-hero__copy">
        <span class="eyebrow">Koleksioni</span>
        <h2>${esc(c.title)}</h2>
        ${c.tagline ? `<p class="col-hero__tag">${esc(c.tagline)}</p>` : ""}
        ${c.description ? `<p>${esc(c.description)}</p>` : ""}
      </div>
      ${c.image ? `<div class="col-hero__img ${/assets\/photos\//.test(c.image) ? "is-photo" : ""}"><img src="${esc(c.image)}" alt="" /></div>` : ""}`;
    $("#colWhy").innerHTML = c.guide ? `
      <div><h2>Si i zgjodhëm</h2>${window.CMS?.md ? CMS.md(c.guide) : `<p>${esc(c.guide)}</p>`}</div>
      <div class="col-ask"><h3>Nuk je i sigurt?</h3><p>Trego si do ta përdorësh dhe ekipi të sugjeron konfigurimin.</p><button type="button" class="btn btn--primary" data-ask-col="${esc(c.slug)}">Pyet ekipin</button></div>` : "";
  }

  /* Rreshti i filtrave të shpejtë, pllakat sipas llojit, pamja rrjetë/listë dhe "Shikuar së fundi". */
  const QUICK = [
    ["inStock", "Në stok", (p) => p.stock > 0 && !isQuote(p)],
    ["onSale", "Në zbritje", (p) => !!p.old],
    ["freeShip", "Dërgesë falas", (p) => !isQuote(p) && p.price >= S.freeShippingFrom],
    ["priced", "Me çmim", (p) => !isQuote(p)],
  ];
  // Nën 480 px pamja listë është e rekomanduara (f. 13); zgjedhja e personit ruhet dhe ka përparësi.
  let viewPref = ["list", "grid"].includes(saved.get("viewMode", "")) ? saved.get("viewMode", "") : "";
  const viewModeNow = () => viewPref || (matchMedia("(max-width: 479.98px)").matches ? "list" : "grid");
  function renderQuick() {
    $("#quick").innerHTML = QUICK.map(([k, label, test]) => {
      const n = PRODUCTS.filter((p) => matches(p, k) && test(p)).length;
      const on = !!state[k];
      if (!n && !on) return ""; // asnjë produkt: butoni nuk do të bënte gjë
      return `<button type="button" class="quick__btn" data-quick="${k}" aria-pressed="${on}">${esc(label)} <small>${n}</small></button>`;
    }).join("");
    $$("[data-view-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.viewMode === viewModeNow())));
    $("#grid").classList.toggle("pgrid--list", viewModeNow() === "list");
  }
  function renderTiles() {
    const host = $("#typeTiles");
    const def = state.cat !== "All" && !state.q && !state.col ? facetDef(state.cat, "type") : null;
    const values = def ? [...new Set(PRODUCTS.filter((p) => p.cat === state.cat && p.attrs.type).map((p) => String(p.attrs.type)))] : [];
    host.hidden = values.length < 2;
    if (host.hidden) { host.innerHTML = ""; return; }
    const sel = state.f.type || new Set();
    host.innerHTML = `<ul>${values.map((v) => {
      const items = PRODUCTS.filter((p) => matches(p, "f:type") && String(p.attrs.type) === v).sort(SORTS.featured);
      const pic = items[0] || PRODUCTS.find((p) => p.cat === state.cat && String(p.attrs.type) === v);
      const on = sel.has(v);
      return `<li><button type="button" class="tile" data-tile="${esc(v)}" aria-pressed="${on}" ${!items.length && !on ? "disabled" : ""}>${media(pic, "", false, "thumb")}<b>${esc(v)}</b><small>${plural(items.length, "produkt", "produkte")}</small></button></li>`;
    }).join("")}</ul>`;
  }
  const recentChip = (x) => `<li><a class="cmpt__item" href="${productHref(x.id)}">${media(x, "", false, "thumb")}<span><b>${esc(shortName(x))}</b><small>${isQuote(x) ? "Çmimi me kërkesë" : fmt(x.price)}</small></span></a></li>`;
  function recentHTML(exclude = "") {
    const list = recent.filter((id) => id !== exclude && PRODUCTS.some((p) => p.id === id)).slice(0, 8).map((id) => byId[id]);
    if (!list.length) return "";
    const tid = `recentTitle-${exclude || "cat"}`;
    return `<section class="recent" aria-labelledby="${tid}"><div class="recent__head"><h2 id="${tid}">${lucide("history")}Shikuar së fundi</h2><button type="button" class="link-btn" data-recent-clear>Pastro listën</button></div><ul>${list.map(recentChip).join("")}</ul></section>`;
  }

  // Kategoritë me më shumë produkte dhe ofertat aktive: për kërkimin pa rezultat dhe shportën bosh.
  const topCats = (n) => GROUPS.flatMap((g) => g.subs).filter((x) => x.count && x.cat).sort((a, b) => b.count - a.count).slice(0, n);
  const dealsRow = (title, skip = []) => { const l = hotDeals().filter((p) => !skip.includes(p.id)).slice(0, 4); return l.length > 1 ? `<section class="more-deals"><div class="home-sec__head"><h2 class="home-sec__title">${title}</h2><a class="home-sec__link" href="#/ofertat">Të gjitha</a></div><div class="pgrid">${l.map((p) => card(p)).join("")}</div></section>` : ""; };
  const browseHTML = (skip) => `<section class="browse"><div class="home-sec__head"><h2 class="home-sec__title">Shfleto sipas kategorisë</h2><a class="home-sec__link" href="#/kategorite">Të gjitha</a></div><ul class="ctiles">${topCats(8).map(catTile).join("")}</ul></section>${dealsRow("Në ofertë tani", skip)}`;

  function renderResults() {
    const grid = $("#grid"), settle = view === "catalog" ? Motion?.before(grid) : null;
    try {
      const byRelevance = (a, b) => searchScore(b, state.q) - searchScore(a, state.q) || SORTS.featured(a, b);
      const list = PRODUCTS.filter((p) => matches(p)).sort(state.q && state.sort === "featured" ? byRelevance : SORTS[state.sort]);
      state.per = perPage();
      const pages = Math.max(1, Math.ceil(list.length / state.per));
      state.page = Math.min(state.page, pages);
      // "Shiko më shumë" (Raundi 03, f. 14): faqet shtohen poshtë njëra-tjetrës; filtrat mbeten aktivë.
      const slice = list.slice(0, state.page * state.per);
      $("#loadError").hidden = true;
      grid.innerHTML = slice.map((p) => card(p)).join("");
      renderQuick();
      renderTiles();
      $("#recentSec").innerHTML = recentHTML();
      $("#empty").hidden = list.length > 0;
      // Kërkim pa asnjë rezultat (jo nga filtrat): në vend të filtrave bosh, rrugë për të vazhduar.
      const dead = !list.length && !!state.q && activeFilters().length === 1;
      $("#viewCatalog").classList.toggle("is-dead", dead);
      $("#emptyMore").innerHTML = dead ? browseHTML() : "";
      $("#emptyText").textContent = dead ? "Provo një fjalë më të shkurtër, markën ose modelin." : "Pastro filtrat ose ndrysho termin e kërkimit.";
      $("#emptyReset").textContent = dead ? "Shiko të gjitha produktet" : "Pastro filtrat";
      const dym = !list.length && state.q ? didYouMean(state.q) : "";
      const hint = $("#emptyHint");
      if (hint) hint.innerHTML = dym ?`A ke parasysh <button type="button" class="link-btn" data-dym="${esc(dym)}">“${esc(dym)}”</button>?` : "";

      const title = state.col ? state.col.title : state.grp ? state.grp.name : state.q ? `Rezultatet për “${state.q}”` : state.onSale && state.cat === "All" ? "Ofertat" : state.cat === "All" ? "Të gjitha produktet" : state.cat;
      $("#resultsDesc").hidden = true;
      renderSubNav();
      renderColBlocks();
      const cb = (window.CMS?.banners || []).find((b) => b.position === "catalog");
      $("#catBanner").hidden = !cb || !!state.col;
      $("#catBanner").innerHTML = cb ? bannerHTML(cb, "banner--catalog") : "";
      $("#resultsTitle").textContent = title;
      const countText = plural(list.length, "produkt", "produkte");
      $("#resultsCount").textContent = countText;
      if (view === "catalog") document.title = `${title} · ITCOM`;

      const crumbs = [`<a href="#/">Ballina</a>`];
      const grpOf = state.cat !== "All" ? groupOfCat(state.cat) : null;
      if (state.col) crumbs.push(`<a href="#/produktet">Produktet</a>`, `<span aria-current="page">${esc(state.col.title)}</span>`);
      else if (state.grp) crumbs.push(`<a href="#/kategorite">Kategoritë</a>`, `<span aria-current="page">${esc(state.grp.name)}</span>`);
      else if (state.cat !== "All") crumbs.push(grpOf ? `<a href="#/kategoria/${grpOf.slug}">${esc(grpOf.name)}</a>` : `<a href="#/produktet">Produktet</a>`, `<span aria-current="page">${esc(state.cat)}</span>`);
      else crumbs.push(`<span aria-current="page">${state.q ? "Kërkimi" : state.onSale ? "Ofertat" : "Produktet"}</span>`);
      $("#crumbs").innerHTML = crumbs.join('<span aria-hidden="true">/</span>');

      const act = activeFilters();
      $("#chips").innerHTML = act.map(([k, label, val]) =>
        `<button type="button" class="chip" data-chip="${esc(k)}" aria-label="Hiq filtrin ${esc(label)} ${esc(val)}">${label ? `<b>${esc(label)}:</b>` : ""} ${esc(val)}${svg(ICON.x)}</button>`).join("") +
        (act.length > 1 ? `<button type="button" class="chip chip--clear" data-chip="all">Pastro të gjitha</button>` : "");
      const pill = $("#filterCount");
      pill.textContent = act.length;
      pill.hidden = !act.length;

      const pager = $("#pager");
      pager.innerHTML = slice.length < list.length
        ? `<button type="button" class="btn btn--cta btn--lg" data-page="${state.page + 1}">Shfaq më shumë</button><p class="muted">${slice.length} nga ${list.length} produkte</p>`
        : list.length > state.per ? `<p class="muted">Të gjitha produktet u shfaqën (${list.length}).</p>` : "";
      $("#sort").value = state.sort;
      $("#applyFilters").textContent = `Shfaq ${plural(list.length, "rezultat", "rezultate")}`;
      settle?.();
    } catch (err) {
      console.error(err);
      grid.innerHTML = "";
      $("#empty").hidden = true;
      $("#loadError").hidden = false;
    }
  }

  // Shënon lidhjen aktive në shiritin e kategorive (grupi ose kategoria ku jemi).
  function renderCatNav() {
    const g = state.grp || (state.cat !== "All" ? groupOfCat(state.cat) : null);
    const here = view === "catalog" && g ? `#/kategoria/${g.slug}` : view === "catalog" && state.onSale && !state.q ? "#/ofertat" : "";
    $$("#navLinks a").forEach((a) => { if (a.getAttribute("href") === here) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  }

  function render() {
    renderCatNav();
    renderFacets();
    renderResults();
  }

  // Hap katalogun për gjendjen aktuale të filtrave (kategoria është pjesë e URL-së).
  const goCatalog = () => go(state.col ? `#/koleksioni/${state.col.slug}` : state.grp ? `#/kategoria/${state.grp.slug}` : state.q ? `#/kerko/${encodeURIComponent(state.q)}` : state.cat !== "All" ? `#/kategoria/${catSlug(state.cat)}` : state.onSale ? "#/ofertat" : "#/produktet");

  /* ================================================================ ballina */
  // Hero: një artikull në plan të parë. Nga CMS-i (Online Store → Slajdet) kur ka; ndryshe këto.
  // Tre gjuhë vizuale (f. 04): produkt (model, konfigurim, çmim → produkti), prezantim (pa çmim → seria),
  // koleksion (foto ambienti → koleksioni). Ofertat vijnë nga CMS-i me kushtet dhe afatin e tyre.
  const SLIDES = [
    { type: "product", id: "lp-mba13m4", label: "Laptopë / Përzgjedhja ITCOM", title: "Më shumë mundësi. Më pak peshë.", text: "MacBook Air 13\" M4 · 16 GB · 256 GB" },
    { type: "launch", label: "Në fokus / Gjenerata RTX 50", title: "Fuqia merr një dimension të ri.", text: "Zbulo GeForce RTX 5090.", cta: "Eksploro serinë RTX 50", href: "#/kategoria/kartela-grafike?series=RTX%2050", img: "assets/products/photo/dark/cp-5090fe.webp", caption: "GeForce RTX 5090 · Founders Edition" },
    { type: "collection", label: "Koleksioni Gaming", title: "Nga konfigurimi te loja jote.", text: "Kartela grafike, procesorë X3D dhe PC të montuara te ne.", cta: "Shiko koleksionin", href: "#/koleksioni/gaming", img: "assets/photos/gaming-1600.webp" },
  ];
  if (window.CMS?.slides) SLIDES.splice(0, SLIDES.length, ...window.CMS.slides);
  // Raundi 05 (f. 6–7): 5 sekonda për baner; një kohëmatës i vetëm llogarit edhe progresin e vijës edhe ndërrimin.
  let slide = 0, slidePaused = false, hoverHold = false, focusHold = false;
  let elapsed = 0, lastTs = 0;
  const SLIDE_MS = 5000;
  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function slideHTML(s, i) {
    const pos = `role="group" aria-roledescription="artikull" aria-label="${i + 1} nga ${SLIDES.length}"`;
    const lazy = i ? 'loading="lazy"' : 'fetchpriority="high"';
    const p = byId[s.id];
    const type = s.type || (p ? "product" : "launch");
    if (type === "product" && p) {
      return `<div class="slide slide--product" ${pos}>
        <div class="slide__copy">
          <span class="eyebrow">${esc(s.label || p.cat)}</span>
          <h2>${esc(s.title || p.name)}</h2>
          <p class="slide__spec">${esc(s.text || shortSpecs(p))}</p>
          <div class="slide__price">${priceHTML(p)}</div>
          <a class="btn btn--cta" href="${productHref(p.id)}">${esc(s.cta || "Shiko produktin")}</a>
        </div>
        <a class="slide__art" href="${productHref(p.id)}" tabindex="-1" aria-hidden="true"><img src="${esc(s.img || imgSrc(p))}" ${imgAttrs(s.img || imgSrc(p), "(max-width: 760px) 62vw, 520px")} alt="" data-pid="${p.id}" ${lazy} /></a>
      </div>`;
    }
    const href = s.href && !/^\/(produkt|faqe)\//.test(s.href) ? s.href : p ? productHref(p.id) : "#/";
    const img = s.img || (p ? imgSrc(p) : "");
    return `<div class="slide slide--${type === "product" ? "launch" : esc(type)}" ${pos}>
      <div class="slide__copy">
        ${s.label ? `<span class="eyebrow">${esc(s.label)}</span>` : ""}
        <h2>${esc(s.title)}</h2>
        ${s.text ? `<p class="slide__spec">${esc(s.text)}</p>` : ""}
        ${type === "offer" && s.ends ? `<p class="slide__terms">Vlen deri më ${fmtDay(s.ends)}${s.code ? ` · kodi <b>${esc(s.code)}</b>` : ""}</p>` : ""}
        <a class="btn btn--cta" href="${esc(href)}">${esc(s.cta || "Shiko")}</a>
      </div>
      ${img ? `<a class="slide__art" href="${esc(href)}" tabindex="-1" aria-hidden="true"><img src="${esc(img)}" alt="" ${lazy} />${s.caption ? `<small class="slide__caption">${esc(s.caption)}</small>` : ""}</a>` : ""}
    </div>`;
  }

  function renderHero() {
    $("#slides").innerHTML = SLIDES.map(slideHTML).join("");
    $("#dots").innerHTML = SLIDES.map((s, i) => `<button type="button" role="tab" data-slide="${i}" aria-label="Shfaq: ${esc(s.title || byId[s.id]?.name || "")}"><span class="dot__bar"><i></i></span></button>`).join("");
    $("#slider").classList.toggle("is-single", SLIDES.length < 2);
    goSlide(0);

    // Dy bokset (Raundi 05, f. 8): njëri për fuqinë (kartela grafike, crop i kontrolluar në sfond të errët),
    // tjetri për punën (foto reale ambienti, overlay blu); madhësi të barabarta.
    $("#promos").innerHTML = `
      <a class="promo promo--gpu" href="#/kategoria/${catSlug("Kartela grafike")}">
        <span class="promo__art" aria-hidden="true"><img src="assets/products/photo/dark/480/cp-5080fe.webp" srcset="assets/products/photo/dark/480/cp-5080fe.webp 480w, assets/products/photo/dark/720/cp-5080fe.webp 720w" sizes="(max-width: 760px) 50vw, 320px" alt="" loading="lazy" decoding="async" /></span>
        <span class="eyebrow">Kartela grafike</span>
        <span class="promo__title">Fuqia që zgjedh ti.</span>
        <span class="promo__link">Gjej kartelën tënde ${lucide("arrow-right")}</span>
      </a>
      <button type="button" class="promo promo--biz" data-business>
        <span class="promo__photo" aria-hidden="true"><img src="assets/photos/workspace-800.webp" alt="" loading="lazy" decoding="async" /></span>
        <span class="promo__chip">ITCOM Business</span>
        <span class="promo__title">Pajise ekipin. Thjeshto punën.</span>
        <span class="promo__link">Kërko ofertë për biznes ${lucide("headset")}</span>
      </button>`;
  }

  function goSlide(i) {
    const next = (i + SLIDES.length) % SLIDES.length;
    if (next !== slide) $("#slider").classList.add("has-moved"); // slajdi i parë shfaqet menjëherë, të tjerët hyjnë me radhë
    slide = next;
    // Kalim i butë me zbehje dhe zhvendosje të lehtë; slajdet janë në të njëjtën qelizë, pa kërcim lartësie.
    $$("#slides .slide").forEach((el, j) => { el.classList.toggle("is-active", j === slide); el.inert = j !== slide; });
    $$("#dots button").forEach((b, j) => b.setAttribute("aria-selected", j === slide));
    elapsed = 0;
    paintProgress();
  }
  // Ndërrimi manual (vija, shigjeta, swipe) rinis kohën e slajdit të ri.
  function autoSlide() { elapsed = 0; paintProgress(); }
  let slideSeen = true; // jashtë ekranit banerët presin
  const slideRunning = () => SLIDES.length > 1 && view === "home" && slideSeen && !slidePaused && !hoverHold && !focusHold && !document.hidden && !reducedMotion();
  function paintProgress() {
    const p = Math.min(1, elapsed / SLIDE_MS);
    $$("#dots .dot__bar i").forEach((bar, j) => { bar.style.transform = `scaleX(${j === slide ? (reducedMotion() ? 1 : p) : 0})`; });
  }
  function slideTick(ts) {
    const dt = lastTs ? Math.min(ts - lastTs, 100) : 0;
    lastTs = ts;
    if (slideRunning()) {
      elapsed += dt;
      if (elapsed >= SLIDE_MS) goSlide(slide + 1);
      else paintProgress();
      requestAnimationFrame(slideTick);
    } else { lastTs = 0; setTimeout(() => requestAnimationFrame(slideTick), 200); } // në pushim nuk zgjohet në çdo kuadër
  }
  // Kontroll pauze për tastierë dhe lexues ekrani (WCAG 2.2.2): nuk shfaqet në kompozim, duket vetëm kur merr fokus.
  function syncPause() {
    const b = $("#slidePause");
    b.hidden = SLIDES.length < 2 || reducedMotion();
    b.setAttribute("aria-pressed", slidePaused);
    $("#slider").classList.toggle("is-still", slidePaused);
    b.setAttribute("aria-label", slidePaused ? "Vazhdo rrotullimin e banerëve" : "Ndalo rrotullimin e banerëve");
    b.innerHTML = lucide(slidePaused ? "play" : "pause");
  }

  // Përzgjedhja e kuratuar në ballinë: nga CMS-i (produktet "featured"), ndryshe këto.
  const PICKS = ["lp-mba13m4", "lp-proartp16", "cp-4070s", "cp-7800x3d"];
  const SERVICES_STRIP = [
    ["Dërgesa", "Afati sipas porosisë", "delivery", "truck"],
    ["Garancia", "Kushtet e produktit", "warranty", "shield-check"],
    ["Pagesa", "Opsionet e dyqanit", "installments", "credit-card"],
    ["Mbështetja", "Ndihmë nga ekipi", "contact", "headset"],
  ];

  // Shiriti i kategorive (f. 08): lëviz anash me swipe ose shigjeta, me tregues progresi; pa scroll të faqes.
  /* Hot Deals (Raundi 03, f. 08): nga të dhënat, jo nga etiketa. Kualifikohen: çmim pozitiv, çmimi i vjetër më i madh,
     produkt në stok. Renditja: përqindja e plotë (zbritëse), pastaj kursimi në euro, pastaj kodi. Deri në 4; nëse ka
     vetëm dy, shfaqen vetëm dy. Pa oferta aktive: "Produkte të përzgjedhura". */
  const TODAY = new Date().toISOString().slice(0, 10);
  const HOT_MAX = 12;
  const hotDeals = () => PRODUCTS
    .filter((p) => !isQuote(p) && p.price > 0 && p.old > p.price && p.stock > 0 && !p.dealExclude && !(p.dealUntil && p.dealUntil < TODAY))
    .map((p) => ({ p, pin: p.dealPin > 0 ? p.dealPin : 1e9, pct: ((p.old - p.price) / p.old) * 100, save: p.old - p.price, fresh: p.fresh || 0 }))
    .sort((a, b) => a.pin - b.pin || b.pct - a.pct || b.save - a.save || b.fresh - a.fresh || a.p.id.localeCompare(b.p.id))
    .slice(0, HOT_MAX)
    .map((x) => x.p);
  let HOT = [];
  // Karta e ofertës: foto e madhe, emri në dy rreshta, çmimi, çmimi i mëparshëm dhe kursimi nga të dhënat, një CTA.
  function dealCard(p) {
    const w = wish.has(p.id);
    const d = p.old > p.price;
    return `<li class="dcard">
      <div class="dcard__top"><span class="dcard__tags">${d ? `<span class="dcard__pct">−${discount(p)}%</span>` : `<span class="dcard__pct dcard__pct--pick">Përzgjedhje</span>`}</span>
        <button type="button" class="pcard__icon ${w ? "is-active" : ""}" data-wish="${p.id}" aria-pressed="${w}" aria-label="${w ? "Hiq nga" : "Ruaj te"} të ruajturat: ${esc(p.name)}">${svg(ICON.heart)}</button></div>
      <a class="dcard__media" href="${productHref(p.id)}" tabindex="-1" aria-hidden="true">${media(p, "", false, "deal")}</a>
      <div class="dcard__body">
        <span class="dcard__brand">${esc(p.brand)}</span>
        <h3 class="dcard__title"><a href="${productHref(p.id)}">${esc(shortName(p))}</a></h3>
        <p class="dcard__specs">${esc(shortSpecs(p))}</p>
        <div class="dcard__price"><b>${fmt(p.price)}</b>${d ? `<span><s>${fmt(p.old)}</s> Kursen ${fmt(p.old - p.price)}</span>` : ""}</div>
        <p class="dcard__stock">${stockLabel(p)}</p>
        <a class="btn btn--cta btn--block dcard__cta" href="${productHref(p.id)}">Shiko produktin</a>
      </div>
    </li>`;
  }
  function renderHotDeals() {
    HOT = hotDeals();
    const deals = HOT.length > 0;
    const cmsPicks = window.CMS?.featured?.filter((id) => byId[id] && PRODUCTS.includes(byId[id]));
    const list = deals ? HOT : (cmsPicks?.length ? cmsPicks : PICKS).map((id) => byId[id]).filter((p) => p && !isQuote(p)).slice(0, 4);
    $("#hotEyebrow").textContent = deals ? "Oferta të përzgjedhura" : "Përzgjedhja e ekipit";
    $("#hotTitle").innerHTML = deals ? `Hot Deals<span aria-hidden="true">.</span>` : "Produkte të përzgjedhura";
    $("#hotSub").textContent = deals ? "Më shumë vlerë. Më pak kërkim." : "Produkte që ekipi ITCOM rekomandon.";
    $("#hotAll").hidden = !deals;
    const sec = $("#hotSec");
    // Me 1–2 oferta: karta më të gjera, pa përsëritur produkte për të mbushur boshllëkun (f. 11, A).
    sec.classList.toggle("hot--wide", list.length <= 2);
    sec.dataset.count = list.length;
    $("#hotDeals").innerHTML = list.map(dealCard).join("");
    const note = $("#hotNote");
    note.hidden = !deals || HOT.length >= 8;
    note.textContent = !deals ? "" : `${plural(HOT.length, "ofertë aktive", "oferta aktive")} sipas çmimit dhe stokut aktual.`;
    syncHot();
  }
  // Rrëshqitja në telefon: scroll-snap manual, butona të mëparshme/tjetra, pa rrotullim automatik.
  // Një thirrje për kuadër, sado ngjarje të vijnë (rrëshqitje, ndryshim madhësie).
  const perFrame = (fn) => { let id = 0; return () => { id ||= requestAnimationFrame(() => { id = 0; fn(); }); }; };
  const syncHot = perFrame(() => {
    const t = $("#hotDeals"), left = t.scrollLeft, max = t.scrollWidth - t.clientWidth;
    $("#hotPrev").disabled = left <= 2;
    $("#hotNext").disabled = left >= max - 2;
    $("#hotSec").classList.toggle("hot--static", max <= 2);
  });

  /* Brezi i markave (Raundi 04, f. 15–17): logo me ngjyra nga e djathta në të majtë, cikël i vazhdueshëm me track të dyfishuar,
     pauzë në hover/fokus dhe me buton; kopja është aria-hidden; reduced-motion = listë statike; jashtë ekranit nuk lëviz. */
  function renderBrandBand() {
    const count = {};
    PRODUCTS.forEach((p) => { count[p.brand] = (count[p.brand] || 0) + 1; });
    const brands = Object.keys(count).sort((a, b) => (LOGOS[b] ? 1 : 0) - (LOGOS[a] ? 1 : 0) || count[b] - count[a] || a.localeCompare(b));
    const item = (b, copy) => copy
      ? `<li aria-hidden="true"><span class="bb__item">${logoColor(b)}</span></li>`
      : `<li><button type="button" class="bb__item" data-brand="${esc(b)}" aria-label="${esc(b)}: ${plural(count[b], "produkt", "produkte")}" title="${esc(b)}">${logoColor(b)}</button></li>`;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const track = $("#brandTrack");
    track.innerHTML = brands.map((b) => item(b)).join("") + (reduce ? "" : brands.map((b) => item(b, true)).join(""));
    const band = $("#brandBand");
    band.classList.toggle("is-static", reduce);
    $("#brandPause").hidden = reduce;
    if (!reduce) requestAnimationFrame(() => track.style.setProperty("--bb-dur", `${Math.round(track.scrollWidth / 2 / 25)}s`));
  }

  /* Eksploro produktet (f. 09–11): 12 produkte (4 × 3), "Shiko më shumë" shton 12 të tjera pa lëvizur faqen,
     filtrat e shpejtë e kthejnë listën në fillim; Hot Deals nuk përsëriten kur ka mjaft produkte. */
  const exploreStep = perPage;
  const EXPLORE_TABS = [
    ["all", "Të gjitha", null],
    ["laptops", "Laptopë", ["laptope-kompjutere"]],
    ["components", "Komponentë", ["komponente-pc"]],
    ["accessories", "Aksesorë", ["periferike-gaming", "audio-video", "aksesore-energji", "monitore-imazh"]],
  ];
  const explore = { tab: "all", shown: exploreStep() };
  function exploreList() {
    const tab = EXPLORE_TABS.find((t) => t[0] === explore.tab);
    const cats = tab[2] ? new Set(tab[2].flatMap((slug) => groupBySlug(slug)?.cats || [])) : null;
    let list = PRODUCTS.filter((p) => !cats || cats.has(p.cat)).sort(SORTS.featured);
    const noHot = list.filter((p) => !HOT.includes(p));
    if (noHot.length >= exploreStep()) list = noHot;
    // "Të gjitha": nga një produkt për kategori me radhë (së pari ata me çmim), jo vetëm laptopë.
    if (!cats) {
      const turn = new Map(), rank = new Map(list.map((p) => { const k = `${isQuote(p)}${p.cat}`, n = turn.get(k) || 0; turn.set(k, n + 1); return [p, n]; }));
      list = [...list].sort((a, b) => isQuote(a) - isQuote(b) || rank.get(a) - rank.get(b)); // renditja është e qëndrueshme: brenda radhës mbetet rendi i dyqanit
    }
    return list;
  }
  function renderExplore(reset = false) {
    if (reset) explore.shown = exploreStep();
    $("#exploreTabs").innerHTML = EXPLORE_TABS.map(([k, label]) => `<button type="button" class="explore-tab" data-explore="${k}" aria-pressed="${explore.tab === k}">${label}</button>`).join("");
    const list = exploreList();
    const grid = $("#explore"), settle = Motion?.before(grid);
    const have = grid.children.length;
    const show = list.slice(0, explore.shown);
    // Shtojmë vetëm kartat e reja: faqja mbetet ku ishte dhe fokusi nuk humbet.
    if (!reset && have && have < show.length) grid.insertAdjacentHTML("beforeend", show.slice(have).map((p) => card(p)).join(""));
    else grid.innerHTML = show.map((p) => card(p)).join("");
    const done = show.length >= list.length;
    const more = $("#exploreMore");
    more.hidden = done;
    more.disabled = false;
    more.textContent = "Shiko më shumë produkte";
    $("#exploreCount").textContent = done ? (list.length > exploreStep() ? `Të gjitha produktet u shfaqën (${list.length}).` : plural(list.length, "produkt", "produkte")) : `${show.length} nga ${list.length} produkte`;
    settle?.();
  }

  function renderStrip() {
    const items = window.CATEGORY_STRIP || GROUPS.map((g) => ({ name: g.nav || g.name, icon: g.icon, href: `#/kategoria/${g.slug}` }));
    const countOf = (href) => {
      const slug = href.replace("#/kategoria/", "");
      const g = groupBySlug(slug);
      return g ? g.count : subBySlug(slug)?.x.count || 0;
    };
    $("#catStrip").innerHTML = items.map((it) => {
      const n = countOf(it.href), slug = it.href.replace("#/kategoria/", "");
      const cat = it.face || subBySlug(slug)?.x.cat || groupBySlug(slug)?.cats[0];
      return `<li><a class="cat-card" href="${esc(it.href)}">${(n && catPic(cat)) || `<span class="media">${lucide(it.icon || "layers")}</span>`}<b>${esc(it.name)}</b><small>${n ? plural(n, "produkt", "produkte") : "Me kërkesë"}</small></a></li>`;
    }).join("");
    $("#stripPrev").innerHTML = lucide("chevron-left");
    $("#stripNext").innerHTML = lucide("chevron-right");
    syncStrip();
  }
  const syncStrip = perFrame(() => {
    // së pari lexohen madhësitë, pastaj shkruhet: faqosja llogaritet vetëm një herë
    const el = $("#catStrip"), view = el.clientWidth, full = el.scrollWidth, left = el.scrollLeft;
    const max = full - view, share = (view / full) * 100, at = max > 0 ? left / max : 1;
    $("#stripBar").style.width = `${Math.max(12, Math.min(100, share + at * (100 - share)))}%`;
    $("#stripPrev").disabled = left <= 2;
    $("#stripNext").disabled = left >= max - 2;
    $(".strip-nav").classList.toggle("is-static", max <= 2);
  });

  function renderHome() {
    const brandCount = {};
    PRODUCTS.forEach((p) => { brandCount[p.brand] = (brandCount[p.brand] || 0) + 1; });
    const brands = Object.entries(brandCount).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    $("#searchCat").innerHTML = `<option value="All">Të gjitha</option>` + CATS.map((c) => `<option value="${esc(c.id)}">${esc(c.id)}</option>`).join("");

    $("#services").innerHTML = SERVICES_STRIP.map(([t, sub, info, icon]) =>
      `<li><button type="button" data-info="${info}"><span class="svc__icon">${lucide(icon)}</span><span><b>${t}</b><small>${sub}</small></span></button></li>`).join("");
    renderStrip();

    renderHotDeals();
    renderExplore(true);

    renderBrandBand();
    $("#year").textContent = new Date().getFullYear();
  }

  function addRecent(id) {
    recent = [id, ...recent.filter((x) => x !== id)].slice(0, 10);
    saved.set("recent", recent);
  }

  /* ================================================================ menyja e kategorive */
  // Mega-menuja (f. 07): grupet me nënkategoritë; në telefon si accordion.
  function renderMega() {
    const MAX = 6;
    const subLink = (x) => `<li><a href="${subHref(x)}">${esc(x.name)}</a>${x.count ? ` <small>${x.count}</small>` : ""}</li>`;
    $("#megaInner").innerHTML = `
      <div class="mega__grid">${GROUPS.map((g) => `
        <section class="mega__group">
          <h3><a href="#/kategoria/${g.slug}">${lucide(g.icon || "layers")}<span>${esc(g.name)}</span></a></h3>
          <ul>${g.subs.slice(0, MAX).map(subLink).join("")}</ul>
          ${g.subs.length > MAX ? `<a class="mega__all" href="#/kategoria/${g.slug}">Shiko të gjitha (${g.subs.length})</a>` : ""}
        </section>`).join("")}
      </div>
      <div class="mega__acc">${GROUPS.map((g) => `
        <details class="mega__item">
          <summary>${lucide(g.icon || "layers")}<span>${esc(g.name)}</span>${lucide("chevron-down", "icon mega__chev")}</summary>
          <ul><li><a href="#/kategoria/${g.slug}"><b>Të gjitha: ${esc(g.name)}</b></a></li>${g.subs.map(subLink).join("")}</ul>
        </details>`).join("")}
      </div>
      <a class="mega__allcats" href="#/kategorite">Shiko të gjitha kategoritë</a>`;
  }
  function toggleMega(open, focus = false) {
    const btn = $("#megaBtn");
    const was = btn.getAttribute("aria-expanded") === "true";
    const on = open ?? !was;
    btn.setAttribute("aria-expanded", on);
    $("#menuBtnM")?.setAttribute("aria-expanded", String(on));
    $("#mega").hidden = !on;
    if (on && focus) $("#mega a, #mega summary")?.focus();
    if (!on && was && focus) btn.focus();
  }

  /* ================================================================ sugjerimet e kërkimit */
  let sgActive = -1;
  function highlight(text, q) {
    const ts = tokens(q).filter((t) => t.length > 1);
    if (!ts.length) return esc(text);
    const chars = [...text];
    const folded = chars.map((c) => fold(c));
    if (folded.some((c) => c.length !== 1)) return esc(text);
    const f = folded.join("");
    const on = new Array(chars.length).fill(false);
    for (const t of ts) { let i = f.indexOf(t); while (i >= 0) { for (let k = i; k < i + t.length; k++) on[k] = true; i = f.indexOf(t, i + t.length); } }
    let out = "", open = false;
    chars.forEach((c, i) => { if (on[i] && !open) { out += "<mark>"; open = true; } if (!on[i] && open) { out += "</mark>"; open = false; } out += esc(c); });
    return out + (open ? "</mark>" : "");
  }
  const sgItem = (p, q) => `<button type="button" class="sg-item" role="option" data-open="${p.id}">${media(p, "", false, "thumb")}<span><b>${q ? highlight(p.name, q) : esc(p.name)}</b><small>${esc(p.cat)} · ${stockLabel(p).replace(/<[^>]+>/g, "")}</small></span>${isQuote(p) ? `<span class="price price--quote">Me kërkesë</span>` : `<span class="price ${p.old ? "price--sale" : ""}">${fmt(p.price)}</span>`}</button>`;
  function renderSuggest() {
    const q = $("#search").value.trim();
    const box = $("#suggest");
    sgActive = -1;
    if (!q) {
      const seen = recent.map((id) => byId[id]).filter((p) => p && PRODUCTS.includes(p)).slice(0, 4), deals = hotDeals().slice(0, 4), list = seen.length ? seen : deals;
      box.innerHTML = `<div class="suggest__label">Kategoritë</div><div class="suggest__cats">${topCats(6).map((x) => `<button type="button" data-sgcat="${esc(x.cat)}">${esc(x.name)} (${x.count})</button>`).join("")}</div>
        ${list.length ? `<div class="suggest__label">${seen.length ? "Shikuar së fundi" : "Në ofertë"}</div>${list.map((p) => sgItem(p, "")).join("")}` : ""}`;
      box.hidden = false;
      return;
    }
    const hits = PRODUCTS.filter((p) => textMatch(p, q)).sort((a, b) => searchScore(b, q) - searchScore(a, q));
    const cats = {};
    hits.forEach((p) => { cats[p.cat] = (cats[p.cat] || 0) + 1; });
    box.innerHTML = hits.length
      ? `${Object.keys(cats).length > 1 ? `<div class="suggest__label">Kategoritë</div><div class="suggest__cats">${Object.entries(cats).map(([c, n]) => `<button type="button" data-sgcat="${esc(c)}">${esc(c)} (${n})</button>`).join("")}</div>` : ""}
         <div class="suggest__label">Produktet</div>
         ${hits.slice(0, 6).map((p) => sgItem(p, q)).join("")}
         <button type="button" class="suggest__all" data-sgall>Shiko të gjitha rezultatet (${hits.length}) për “${esc(q)}”</button>`
      : `<div class="suggest__none">Nuk u gjet asnjë produkt për “${esc(q)}”.${didYouMean(q) ? ` A ke parasysh <button type="button" class="link-btn" data-dym="${esc(didYouMean(q))}">“${esc(didYouMean(q))}”</button>?` : " Provo një markë, model ose specifikë, p.sh. “Wi‑Fi 7” ose “32 GB”."}</div>`;
    box.hidden = false;
  }
  function hideSuggest() { $("#suggest").hidden = true; }
  function applySearch(q, cat = "All") {
    clearTimeout(sgTimer);
    resetFilters(cat);
    state.q = q.trim();
    $("#search").value = state.q;
    hideSuggest();
    $("#search").blur();
    goCatalog();
  }

  /* ================================================================ shporta */
  const saveCart = () => { saved.set("cart", cart); saved.set("pcs", pcs); };

  function addToCart(id, qty = 1, quiet = false) {
    const p = byId[id];
    if (!p || !p.stock || isQuote(p)) return false;
    const line = cart.find((l) => l.id === id && !l.pc);
    const cur = line ? line.qty : 0;
    const next = Math.min(p.stock - (cartQty(id) - cur), cur + qty);
    if (next === cur) { toast(`Në stok kemi vetëm ${p.stock} copë nga ky produkt`); return false; }
    if (line) line.qty = next; else cart.push({ id, qty: next });
    if (!quiet) Motion?.fly(id);
    saveCart();
    renderCart();
    refreshCards();
    bump("#cartCount");
    if (!quiet) { toast(`U shtua në shportë: <b>${esc(p.name)}</b>`, { label: "Shiko shportën", fn: () => go("#/shporta") }); announce(`${p.name} u shtua në shportë`); }
    return true;
  }

  function setQty(id, qty) {
    const line = cart.find((l) => l.id === id && !l.pc);
    if (!line) return;
    if (qty <= 0) return removeLine(id);
    line.qty = Math.min(qty, byId[id].stock - (cartQty(id) - line.qty));
    saveCart();
    renderCart();
  }

  function removeLine(id) {
    const idx = cart.findIndex((l) => l.id === id && !l.pc);
    if (idx < 0) return;
    const [removed] = cart.splice(idx, 1);
    saveCart();
    renderCart();
    refreshCards();
    toast(`U hoq: ${esc(byId[id].name)}`, { label: "Anulo", fn: () => { cart.splice(idx, 0, removed); saveCart(); renderCart(); refreshCards(); } });
  }

  /* ---- konfigurimet PC në shportë */
  const SLOT_NAMES = { cpu: "Procesori", mb: "Pllaka amë", ram: "Memoria RAM", gpu: "Kartela grafike", cooler: "Ftohësi", ssd: "Disku SSD", psu: "Furnizimi me rrymë", case: "Kasa", asm: "Montimi dhe testimi" };
  function addPc(cfg) {
    const ids = [...Object.values(cfg.parts || {}), ...(cfg.assembly && byId["srv-assembly"] ? ["srv-assembly"] : [])];
    const short = ids.find((id) => !byId[id] || isQuote(byId[id]) || cartQty(id) + 1 > byId[id].stock);
    if (short) { toast(`Nuk u shtua: ${esc(byId[short]?.name || short)} nuk ka mjaftueshëm në stok`); return null; }
    const pc = "pc" + Date.now().toString(36);
    pcs[pc] = { name: cfg.name || `PC‑ja ${Object.keys(pcs).length + 1}`, parts: { ...cfg.parts }, color: cfg.color || 0, rgb: cfg.rgb ?? null, assembly: !!cfg.assembly };
    ids.forEach((id) => cart.push({ id, qty: 1, pc }));
    saveCart();
    renderCart();
    refreshCards();
    bump("#cartCount");
    announce(`${pcs[pc].name} u shtua në shportë`);
    return pc;
  }
  function setPcQty(pc, n) {
    const ls = cart.filter((l) => l.pc === pc);
    if (!ls.length) return;
    if (n <= 0) return removePc(pc);
    const over = ls.find((l) => cartQty(l.id) - l.qty + n > byId[l.id].stock);
    if (over) { toast(`Në stok kemi vetëm ${byId[over.id].stock} copë nga ${esc(byId[over.id].name)}`); return; }
    ls.forEach((l) => { l.qty = n; });
    saveCart();
    renderCart();
  }
  function removePc(pc) {
    const before = cart.slice(), meta = pcs[pc];
    cart = cart.filter((l) => l.pc !== pc);
    delete pcs[pc];
    saveCart();
    renderCart();
    refreshCards();
    toast(`U hoq konfigurimi: ${esc(meta?.name || "PC")}`, { label: "Anulo", fn: () => { cart = before; pcs[pc] = meta; saveCart(); renderCart(); refreshCards(); } });
  }
  // Rreshtat e zakonshëm një nga një; rreshtat e një PC-je bashkë, në vendin ku u shtuan.
  function cartBlocks() {
    const out = [], seen = new Set();
    for (const l of cart) {
      if (!l.pc) out.push({ line: l });
      else if (!seen.has(l.pc)) { seen.add(l.pc); out.push({ pc: l.pc, lines: cart.filter((x) => x.pc === l.pc) }); }
    }
    return out;
  }
  const pcName = (l) => (l.pc ? pcs[l.pc]?.name || "PC" : "");
  function pcBlock(b, page = false) {
    const meta = pcs[b.pc] || { parts: {} };
    const n = b.lines[0].qty;
    const sum = b.lines.reduce((s, l) => s + byId[l.id].price * l.qty, 0);
    const caseP = byId[meta.parts.case];
    const slotOf = (id) => Object.keys(meta.parts).find((k) => meta.parts[k] === id) || (id === "srv-assembly" ? "asm" : "");
    const parts = b.lines.map((l) => `<li><small>${SLOT_NAMES[slotOf(l.id)] || ""}</small><span>${esc(byId[l.id].name)}</span><b class="num">${fmt(byId[l.id].price)}</b></li>`).join("");
    return `<li class="pcgroup${page ? " pcgroup--page" : ""}">
      <div class="pcgroup__head">
        ${caseP ? `<span class="pcgroup__img">${media(caseP, "", false, "thumb")}</span>` : ""}
        <div class="pcgroup__title"><small>Konfigurim PC · ${plural(b.lines.length, "artikull", "artikuj")}</small><${page ? "h2" : "h3"}>${esc(meta.name)}</${page ? "h2" : "h3"}><span class="muted">${fmt(sum / n)} / PC</span></div>
        <b class="num pcgroup__sum">${fmt(sum)}</b>
      </div>
      <details class="pcgroup__parts"${page ? " open" : ""}><summary>Pjesët e konfigurimit</summary><ul>${parts}</ul></details>
      <div class="pcgroup__ctl">
        <div class="qty" role="group" aria-label="Numri i PC-ve: ${esc(meta.name)}">
          <button type="button" data-pcqty="${b.pc}" data-d="-1" aria-label="Zvogëlo numrin e PC-ve">−</button>
          <span>${n}</span>
          <button type="button" data-pcqty="${b.pc}" data-d="1" aria-label="Rrit numrin e PC-ve">+</button>
        </div>
        <button type="button" class="link-btn" data-pcopen="${b.pc}">Hap në konfigurues</button>
        <button type="button" class="link-btn" data-pcremove="${b.pc}">Hiq</button>
      </div>
    </li>`;
  }

  // Kodi i zbritjes që klienti ka shkruar (ruhet në shfletues derisa ta heqë ose ta përdorë).
  let promo = saved.get("promo", "");
  function totals(delivery = "standard") {
    const items = cart.reduce((n, l) => n + l.qty, 0);
    const subtotal = cart.reduce((s, l) => s + byId[l.id].price * l.qty, 0);
    const savings = cart.reduce((s, l) => s + ((byId[l.id].old || byId[l.id].price) - byId[l.id].price) * l.qty, 0);
    let shipping = subtotal >= S.freeShippingFrom ? 0 : S.shippingFee;
    if (delivery === "express") shipping += S.expressFee;
    if (delivery === "pickup") shipping = 0;
    // Zbritjet e CMS-it (automatike dhe me kod): mbi produktet, mbi porosinë dhe mbi dërgesën.
    const pr = window.CMS?.priceCart ? CMS.priceCart(cart.map((l) => ({ id: l.id, price: byId[l.id].price, qty: l.qty })), { code: promo, shipping }) : null;
    const discount = pr ? pr.products + pr.order : 0;
    const shippingBefore = shipping;
    shipping = Math.max(0, shipping - (pr ? pr.shipping : 0));
    const total = Math.max(0, subtotal - discount) + shipping;
    return {
      items, subtotal, savings, shipping, shippingBefore, total, vat: total - total / (1 + S.vatRate),
      discount, applied: pr ? pr.applied : [], code: pr?.codeOk ? promo : "", codeError: promo && pr ? pr.codeError : "",
    };
  }
  // Kursimi nga çmimet e ofertës është tashmë brenda çmimit: shfaqet si shënim, jo si rresht që zbritet nga totali.
  const savingsNote = (t) => (t.savings > 0 ? `<dd class="sum__note">Përfshirë kursimin nga ofertat: ${fmt(t.savings)}</dd>` : "");
  const discountRows = (t) => t.applied.map((a) => `<dt>${esc(a.title)}${a.code ? ` <span class="code-tag">${esc(a.code)}</span>` : ""}</dt><dd class="save">−${fmt(a.amount)}</dd>`).join("");
  const hasDiscounts = () => !!window.CMS?.discounts?.length;

  const totalsHTML = (t) => `
    <dt>Nëntotali (${plural(t.items, "artikull", "artikuj")})</dt><dd>${fmt(t.subtotal)}</dd>
    
    ${discountRows(t)}
    <dt>Dërgesa</dt><dd>${t.shipping === 0 ? "Falas" : fmt(t.shipping)}</dd>
    <dt>Përfshirë TVSH ${Math.round(S.vatRate * 100)}%</dt><dd>${fmt(t.vat)}</dd>
    <dt class="grand">Totali</dt><dd class="grand">${fmt(t.total)}</dd>
    ${savingsNote(t)}`;

  function renderCart() {
    const t = totals();
    $("#cart").classList.toggle("is-empty", !cart.length);
    const count = $("#cartCount");
    count.textContent = t.items;
    count.hidden = !t.items;
    const sum = $("#cartTotalMini");
    if (Motion) Motion.count(sum, t.subtotal, fmt); else sum.textContent = fmt(t.subtotal);
    const settle = Motion?.before($("#cartList"));

    const left = S.freeShippingFrom - t.subtotal;
    $("#shipMeter").innerHTML = (left > 0 ? `Shto edhe <b>${fmt(left)}</b> për dërgesë falas` : "<strong>Dërgesa jote është falas</strong>") +
      `<div class="bar"><i style="width:${Math.min(100, (t.subtotal / S.freeShippingFrom) * 100)}%"></i></div>`;

    $("#cartList").innerHTML = cartBlocks().map((b) => {
      if (b.pc) return pcBlock(b);
      const l = b.line;
      const p = byId[l.id];
      return `<li class="cart-item">
        ${media(p, "", false, "thumb")}
        <div>
          <h3 class="cart-item__name">${esc(p.name)}</h3>
          <span class="muted">${fmt(p.price)} / copë</span>
          <div class="qty" role="group" aria-label="Sasia">
            <button type="button" data-qty="${p.id}" data-d="-1" aria-label="Zvogëlo sasinë">−</button>
            <span>${l.qty}</span>
            <button type="button" data-qty="${p.id}" data-d="1" ${l.qty >= p.stock ? "disabled" : ""} aria-label="Rrit sasinë">+</button>
          </div>
        </div>
        <div class="cart-item__right"><b class="num">${fmt(p.price * l.qty)}</b><button type="button" class="remove" data-remove="${p.id}">Hiq</button></div>
      </li>`;
    }).join("");
    $("#cartTotals").innerHTML = totalsHTML(t);
    settle?.();
    if (view === "cart") { const move = Motion?.before($(".cline-list")); renderCartPage(); const now = $(".cline-list"); if (now) move?.(now); }
    else if (view === "checkout" && !cart.length) go("#/shporta");
  }

  // Përditëson butonat në kartat e dukshme pa i rindërtuar.
  function refreshCards() {
    $$(".add[data-add]").forEach((b) => {
      const p = byId[b.dataset.add];
      const inCart = cartQty(p.id) > 0;
      b.classList.toggle("added", inCart);
      b.innerHTML = `${svg(inCart ? ICON.check : ICON.cart)}${addLabel(p, inCart)}`;
    });
    $$("[data-cmp]").forEach((b) => {
      const on = compare.includes(b.dataset.cmp);
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on);
      b.setAttribute("aria-label", on ? "Hiq nga krahasimi" : "Shto për krahasim");
    });
  }

  /* ================================================================ paneli dhe dritaret */
  const overlay = $("#overlay");
  let lastFocus = null;
  function syncOverlay() { overlay.hidden = !($("#cart").classList.contains("open") || $("#filters").classList.contains("open")); }
  function openCart() {
    closeModal();
    lastFocus = document.activeElement;
    $("#cart").classList.add("open");
    $("#cart").setAttribute("aria-hidden", "false");
    syncOverlay();
    $("#cart [data-close]").focus();
  }
  function closeCart() {
    if (!$("#cart").classList.contains("open")) return;
    $("#cart").classList.remove("open");
    $("#cart").setAttribute("aria-hidden", "true");
    syncOverlay();
    lastFocus?.focus?.();
  }
  function openFilters() { $("#filters").classList.add("open"); syncOverlay(); }
  function closeFilters() { $("#filters").classList.remove("open"); syncOverlay(); }

  const modal = $("#modal");
  function openModal(html, cls = "") {
    $("#modalBody").innerHTML = html;
    modal.className = "modal " + cls;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  function closeModal() { if (modal.open) modal.close(); }

  /* ================================================================ pamjet dhe adresat */
  // #/ ballina · #/kategoria/laptope · #/produktet · #/ofertat · #/kerko/<fjala> · #/p/<id> · #/shporta · #/porosia
  // #builder dhe #info-<faqja> hapen sipër pamjes aktuale.
  let view = "";
  let infoBack = "";
  const VIEWS = { home: "#viewHome", catalog: "#viewCatalog", product: "#viewProduct", cart: "#viewCart", checkout: "#viewCheckout", done: "#viewDone", page: "#viewPage" };
  const META_DESC = $('meta[name="description"]')?.getAttribute("content") || "";
  // Kur personi kthehet nga produkti te katalogu: ruhen filtri, renditja, produktet e ngarkuara dhe pozicioni (f. 13).
  let catMemory = null;
  let catKey = "";
  let fromHistory = false;
  function showView(name, title, desc) {
    // Adresa e katalogut ruhet kur katalogu shfaqet: kur hapet produkti, adresa e faqes ka ndryshuar tashmë.
    if (view === "catalog" && name !== "catalog") catMemory = { key: catKey, y: window.scrollY, page: state.page };
    if (name === "catalog" && location.pathname === BASE) catKey = location.hash;
    const changed = view !== name;
    view = name;
    for (const [k, sel] of Object.entries(VIEWS)) $(sel).hidden = k !== name;
    $("#business").hidden = name !== "home";
    $("#brandBand").hidden = name !== "home";
    $("#helpStrip").hidden = name === "home";
    $$(".bnav__item[data-bnav]").forEach((x) => x.toggleAttribute("aria-current", x.dataset.bnav === name));
    $$(".bnav__item[aria-current]").forEach((x) => x.setAttribute("aria-current", "page"));
    document.body.dataset.view = name;
    document.title = title || "ITCOM — Laptopë, procesorë dhe kartela grafike";
    $('meta[name="description"]')?.setAttribute("content", desc || META_DESC);
    const canonical = name === "product" ? location.href.split("#")[0] : name === "home" ? S.siteUrl : "";
    $('link[rel="canonical"]')?.setAttribute("href", canonical ? canonical.replace(location.origin + BASE, S.siteUrl) : S.siteUrl);
    renderCatNav();
    return changed;
  }
  let routed = "";
  const productId = (key) => (byId[key] ? key : window.CMS?.slugToId?.[key]);
  function route() {
    let h = decodeURIComponent(location.hash.slice(1));
    const pid = productId(pathProduct() || "");
    // /ITCOM/kategoria/<slug>/ → #/kategoria/<slug>; /ITCOM/?q=… (kërkimi nga motorët e kërkimit) → #/kerko/…
    const pcat = !h ? pathCategory() : null;
    const qParam = !h && location.pathname === BASE ? new URLSearchParams(location.search).get("q") : null;
    if (pcat) { history.replaceState(null, "", `${BASE}#/kategoria/${encodeURIComponent(pcat)}`); h = `/kategoria/${pcat}`; }
    else if (qParam) { history.replaceState(null, "", `${BASE}#/kerko/${encodeURIComponent(qParam)}`); h = `/kerko/${qParam}`; }
    // Adresat #/… i përkasin rrënjës; nga një faqe produkti e pastrojmë adresën.
    if (location.pathname !== BASE && h.startsWith("/")) history.replaceState(null, "", BASE + location.hash);
    else if (location.pathname !== BASE && !pid) history.replaceState(null, "", BASE + location.hash);
    else if (pid && !h) h = "/p/" + pid;
    routed = location.pathname + location.hash;
    const under = () => { if (!view) { if (pid) renderProduct(pid); else showView("home"); } };
    closeCart(); closeFilters(); hideSuggest(); toggleMega(false);
    if (h !== "builder" && !h.startsWith("builder=")) window.ITCOM.hideBuilder?.();
    if (h === "builder") { under(); window.ITCOM.openBuilder?.(); return; }
    // Lidhje e ndarë e një konfigurimi: #builder=<pjesët>~<ngjyra>~<rgb>~<montimi>
    if (h.startsWith("builder=")) { under(); window.ITCOM.openBuilder?.({ code: h.slice(8) }); return; }
    if (h.startsWith("info-")) { under(); infoBack = infoBack || location.pathname + (pid ? "" : "#/"); openInfo(h.slice(5), true); return; }
    // Lidhjet e vjetra #lp-x1c12 → #/p/lp-x1c12
    const legacy = productId(h);
    if (legacy) { history.replaceState(null, "", productHref(legacy)); return route(); }
    closeModal();
    const [hPath, hQuery = ""] = h.split("?");
    const query = [...new URLSearchParams(hQuery)];
    const parts = hPath.replace(/^\//, "").split("/");
    const scrollTop = () => { window.scrollTo({ top: 0, behavior: "instant" }); }; // faqja e re hapet nga maja, pa rrëshqitje
    if (parts[0] === "p" && productId(parts[1])) {
      const id = productId(parts[1]);
      if (location.pathname !== productHref(id)) history.replaceState(null, "", productHref(id));
      routed = location.pathname;
      renderProduct(id); scrollTop(); return;
    }
    if (parts[0] === "kategoria" && catFromSlug(parts[1])) {
      const cat = catFromSlug(parts[1]);
      if (state.cat !== cat || state.q || state.onSale || state.col || state.grp || query.length) resetFilters(cat);
      // Lidhje me filtër, p.sh. #/kategoria/kartela-grafike?series=RTX%2050 (banerët e prezantimit)
      for (const [k, v] of query) if ((FACETS[cat] || []).some((f) => f.key === k)) state.f[k] = new Set([v]);
      showView("catalog"); render(); scrollTop(); return;
    }
    if (parts[0] === "kategoria" && groupBySlug(parts[1])) {
      const g = groupBySlug(parts[1]);
      if (!g.cats.length) { renderOnRequest(g); scrollTop(); return; }
      if (state.grp !== g || state.cat !== "All" || state.q || state.onSale || state.col) { resetFilters(); state.grp = g; }
      showView("catalog"); render(); scrollTop(); return;
    }
    if (parts[0] === "kategoria" && subBySlug(parts[1])) {
      const { g, x } = subBySlug(parts[1]);
      if (x.cat) { history.replaceState(null, "", BASE + `#/kategoria/${catSlug(x.cat)}`); routed = location.pathname + location.hash; return route(); }
      renderOnRequest(g, x); scrollTop(); return;
    }
    if (parts[0] === "kategorite") { renderAllCategories(); scrollTop(); return; }
    if (parts[0] === "produktet") { if (state.cat !== "All" || state.q || state.onSale || state.col || state.grp) resetFilters(); showView("catalog"); render(); scrollTop(); return; }
    if (parts[0] === "ofertat") { if (!state.onSale || state.cat !== "All" || state.q || state.col || state.grp) { resetFilters(); state.onSale = true; state.sort = "discount"; } showView("catalog"); render(); scrollTop(); return; }
    if (parts[0] === "kerko") {
      const q = parts.slice(1).join("/");
      if (state.q !== q) { resetFilters(state.q ? state.cat : "All"); state.q = q; $("#search").value = q; }
      showView("catalog"); $("#grid").innerHTML = skeleton(8);
      requestAnimationFrame(() => render()); scrollTop(); return;
    }
    if (parts[0] === "koleksioni") {
      const c = colBySlug(parts[1]);
      if (!c) { notFound("Koleksioni nuk u gjet", "#/produktet", "Shiko produktet"); scrollTop(); return; }
      if (state.col !== c) { resetFilters(); state.col = c; }
      showView("catalog"); render(); scrollTop(); return;
    }
    if (parts[0] === "oferta") { renderOffer(parts[1]); scrollTop(); return; }
    if (parts[0] === "lista") { renderSharedList(parts.slice(1).join("/")); scrollTop(); return; }
    if (parts[0] === "blog") { if (parts[1]) renderPost(parts[1]); else renderBlog(); scrollTop(); return; }
    if (parts[0] === "servisi") { renderServices(parts[1] || ""); scrollTop(); return; }
    if (parts[0] === "shporta") { renderCartPage(); scrollTop(); return; }
    if (parts[0] === "porosia") { if (!cart.length) { history.replaceState(null, "", BASE + "#/shporta"); renderCartPage(); } else renderCheckout(); scrollTop(); return; }
    if (parts[0] === "konfirmimi") { renderDone(parts[1]); scrollTop(); return; }
    showView("home"); scrollTop();
  }
  // Ndryshimet e adresës (para/prapa, #…): një herë për çdo adresë, edhe kur shfletuesi njofton dy herë.
  const onNav = () => {
    if (location.pathname + location.hash === routed) return;
    const h = location.hash, page = !h || h.startsWith("#/"); // #info-… dhe #builder hapen mbi faqen që shihet
    routed = location.pathname + h; // vizatimi mund të fillojë një kuadër më vonë: adresa trajtohet vetëm një herë
    const back = fromHistory && catMemory && location.pathname === BASE && location.hash === catMemory.key;
    const draw = () => {
      if (back) state.page = Math.max(state.page, catMemory.page || 1);
      route();
      $("#main").focus({ preventScroll: true });
      if (back && view === "catalog") {
        renderResults();
        // Kthim i menjëhershëm te pozicioni i ruajtur (pa animacionin e scroll-it të butë të faqes).
        const y = catMemory.y;
        const root = document.documentElement;
        root.style.scrollBehavior = "auto";
        window.scrollTo(0, y);
        requestAnimationFrame(() => { window.scrollTo(0, y); root.style.scrollBehavior = ""; });
      }
    };
    if (page) turnPage(draw, fromHistory); else draw();
  };
  window.addEventListener("hashchange", onNav);
  window.addEventListener("popstate", () => { fromHistory = true; try { onNav(); } finally { fromHistory = false; } });
  // Lidhjet e dyqanit hapen pa ringarkim; Ctrl/Cmd+klik ose skeda e re punojnë si lidhje të zakonshme.
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a || a.target || a.hasAttribute("download") || a.hasAttribute("data-builder")) return;
    const url = new URL(a.href);
    if (url.origin !== location.origin) return;
    const inShop = url.pathname === BASE ? url.hash.startsWith("#/") : url.pathname.startsWith(BASE + "p/");
    if (inShop) { e.preventDefault(); go(url.pathname === BASE ? url.hash : url.pathname); return; }
    // Lidhje brenda faqes (p.sh. "Kalo te përmbajtja") kur adresa e faqes nuk është rrënja.
    if (url.pathname === BASE && url.hash.length > 1 && location.pathname !== BASE) {
      const t = document.getElementById(url.hash.slice(1));
      if (t) { e.preventDefault(); t.focus({ preventScroll: true }); t.scrollIntoView(); }
    }
  });

  // Faqet informuese kanë lidhjen e vet (#info-delivery); kur mbyllen, kthehemi te pamja ku ishim.
  modal.addEventListener("close", () => {
    if (location.hash.startsWith("#info-")) { history.replaceState(null, "", infoBack || BASE + "#/"); infoBack = ""; routed = location.pathname + location.hash; }
  });

  /* ================================================================ faqet informuese */
  // Numri në js/products.js është shembull derisa ta vendosë dyqani (ose CMS-i); nuk e shfaqim si të vërtetë.
  const realPhone = () => S.phone && S.phone !== "+383 44 000 000";
  const INFO = {
    delivery: {
      title: "Dërgesa",
      html: () => `
        <p class="lead">Dërgojmë në gjithë Kosovën, zakonisht brenda 24–48 orëve në ditë pune.</p>
        <div class="info__facts">
          <div><b>${fmt(S.shippingFee)}</b><span>Dërgesë standarde</span></div>
          <div><b>Falas</b><span>Për porosi mbi ${fmt0(S.freeShippingFrom)}</span></div>
          <div><b>+${fmt(S.expressFee)}</b><span>Dërgesë e shpejtë, ditën tjetër të punës</span></div>
          <div><b>Falas</b><span>Marrje në dyqan</span></div>
        </div>
        <h3>Si funksionon</h3>
        <ul>
          <li>Pas porosisë të kontaktojmë në telefon për ta konfirmuar.</li>
          <li>Korrieri të telefonon para se të vijë te adresa jote.</li>
          <li>${payLine()}</li>
          <li>Kontrollo paketimin para se ta pranosh. Nëse është i dëmtuar, mos e prano dhe na lajmëro.</li>
        </ul>`,
    },
    returns: {
      title: "Kthimi i produkteve",
      html: () => `
        <p class="lead">Mund ta ktheni produktin brenda 14 ditëve nga pranimi, pa pasur nevojë të jepni arsye.</p>
        <h3>Kushtet</h3>
        <ul>
          <li>Produkti duhet të jetë i paprekur, me të gjitha pjesët dhe me paketimin origjinal.</li>
          <li>Bashkëngjitni faturën ose numrin e porosisë.</li>
          <li>Softueri dhe licencat e aktivizuara, si dhe produktet e hapura për arsye higjienike, nuk kthehen.</li>
        </ul>
        <h3>Hapat</h3>
        <ul>
          <li>Na kontakto dhe na jep numrin e porosisë.</li>
          <li>Sillni produktin në dyqan ose ne organizojmë marrjen e tij.</li>
          <li>Pas kontrollit, paratë kthehen brenda 14 ditëve me të njëjtën mënyrë pagese.</li>
        </ul>`,
    },
    warranty: {
      title: "Garancia dhe servisi",
      html: () => `
        <p class="lead">Çdo produkt vjen me garanci 24‑mujore. Disa prodhues ofrojnë edhe më gjatë, dhe kjo shënohet te specifikimet.</p>
        <h3>Çfarë mbulon garancia</h3>
        <ul>
          <li>Defektet e fabrikës dhe prishjet gjatë përdorimit normal.</li>
          <li>Riparimin ose zëvendësimin e pjesës, pa pagesë.</li>
        </ul>
        <h3>Çfarë nuk mbulon</h3>
        <ul>
          <li>Dëmtimet fizike, nga lëngjet ose nga rryma.</li>
          <li>Ndërhyrjet nga servise të paautorizuara.</li>
          <li>Konsumin normal, si bateritë pas ciklit të tyre të jetës.</li>
        </ul>
        <h3>Si të aplikosh</h3>
        <ul><li>Sill produktin me faturën ose fletën e garancisë, ose na kontakto që ta marrim ne.</li></ul>`,
    },
    installments: {
      title: "Pagesat",
      html: () => `
        <p class="lead">Asnjë pagesë nuk merret online. ${payMethods().length ? "Zgjidh mënyrën e pagesës kur përfundon porosinë." : "Mënyrën e pagesës e konfirmojmë me telefon kur të kontaktojmë për porosinë."}</p>
        ${payMethods().length ? `<ul>${payMethods().map(([, t, sub]) => `<li><b>${t}</b> — ${sub}.</li>`).join("")}
          ${S.installments ? `<li><b>Me këste</b> — deri në ${S.installments} muaj. Kushtet e sakta varen nga banka dhe konfirmohen para dërgesës.</li>` : ""}
        </ul>` : `<p>Shfaqim vetëm mënyrat e pagesës që janë konfirmuar dhe punojnë realisht, me kostot dhe kushtet e tyre.</p>`}
        <p>Çmimet përfshijnë TVSH ${Math.round(S.vatRate * 100)}%. Për kompani lëshojmë faturë me TVSH.</p>`,
    },
    contact: {
      title: "Kontakti",
      html: () => `
        <p class="lead">Jemi këtu për pyetje rreth produkteve, porosive ose ofertave për biznese.</p>
        <div class="info__contact">
          ${realPhone() ? `<div>${svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>')}<span>Telefoni <b>${esc(S.phone)}</b></span></div>` : ""}
          <button type="button" class="btn btn--primary" data-business>Na shkruaj</button>
          ${S.whatsapp ? `<a href="https://wa.me/${esc(S.whatsapp)}" target="_blank" rel="noopener">${svg('<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.5A8.4 8.4 0 1 1 21 11.5z"/>')}<span>Shkruaj në WhatsApp</span></a>` : ""}
          ${S.email ? `<div>${svg('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>')}<span>Email <b>${esc(S.email)}</b></span></div>` : ""}
        </div>`,
    },
    about: {
      title: "Rreth ITCOM",
      html: () => `
        <p class="lead">ITCOM ofron pajisje IT për biznese dhe shtëpi: laptopë, procesorë dhe kartela grafike nga markat më të njohura, si dhe konfigurime PC të ndërtuara sipas porosisë.</p>
        <p>Zgjedhim produktet me kujdes, i përshkruajmë me specifika të sakta dhe ju ndihmojmë të gjeni pajisjen e duhur, qoftë për një student apo për një zyrë të tërë.</p>`,
    },
    business: {
      title: "Llogari biznesi",
      html: () => `
        <p class="lead">Për kompani, institucione dhe shkolla që blejnë rregullisht.</p>
        <ul>
          <li>Çmime për sasi dhe oferta të personalizuara.</li>
          <li>Faturë me TVSH; kushtet e pagesës caktohen me ofertën.</li>
          <li>Konfigurim i pajisjeve, instalim në vend dhe mirëmbajtje.</li>
          <li>Një person kontakti për të gjitha porositë tuaja.</li>
        </ul>
        <p>Kërkoni ofertë te seksioni ITCOM Business në fund të faqes, ose na kontaktoni në telefon.</p>`,
    },
    careers: {
      title: "Karriera",
      html: () => `<p class="lead">Aktualisht nuk kemi pozita të hapura.</p><p>Nëse dëshironi të punoni me ne në shitje, servis ose logjistikë, na kontaktoni dhe do t'ju njoftojmë kur të hapet një pozitë.</p>`,
    },
    terms: {
      title: "Kushtet e blerjes",
      html: () => `
        <p class="lead">Këto kushte vlejnë për çdo porosi në dyqanin online të ITCOM.</p>
        <h3>Porosia</h3>
        <ul>
          <li>Porosia konsiderohet e pranuar pasi ekipi ITCOM ju kontakton dhe e konfirmon disponueshmërinë dhe çmimin.</li>
          <li>Çmimet janë në euro dhe përfshijnë TVSH. Kostoja e dërgesës shfaqet para se ta dërgoni porosinë.</li>
          <li>Fotot tregojnë modelin; ngjyra dhe konfigurimi i saktë verifikohen sipas kodit të artikullit.</li>
        </ul>
        <h3>Dërgesa dhe pagesa</h3>
        <ul>
          <li>Dërgojmë në gjithë Kosovën, zakonisht brenda 1–2 ditëve pune. Ose merreni falas në dyqan.</li>
          <li>${payLine()} Nuk ruajmë të dhëna kartelash.</li>
        </ul>
        <h3>Kthimi dhe garancia</h3>
        <ul>
          <li>Kthim brenda 14 ditëve nga pranimi, për produkte të paprekura në paketimin origjinal.</li>
          <li>Garanci 24 muaj për defektet e fabrikës, sipas kushteve te faqja “Garancia dhe servisi”.</li>
        </ul>`,
    },
    privacy: {
      title: "Politika e privatësisë",
      html: () => `
        <p class="lead">Mbledhim vetëm të dhënat që na duhen për të përpunuar dhe dërguar porosinë tuaj.</p>
        <ul>
          <li>Emrin, telefonin, email‑in dhe adresën i përdorim vetëm për porosinë dhe komunikimin me ju.</li>
          <li>Nuk i shesim dhe nuk i ndajmë të dhënat tuaja me palë të treta, përveç korrierit që dërgon porosinë.</li>
          <li>Shporta, lista e dëshirave dhe produktet e shikuara ruhen vetëm në shfletuesin tuaj.</li>
          <li>Mund të kërkoni në çdo kohë që të dhënat tuaja të fshihen.</li>
        </ul>`,
    },
  };

  // Faqet e redaktuara në CMS zëvendësojnë tekstet e mësipërme (sipas slug-ut: returns, warranty, about …).
  for (const [slug, pg] of Object.entries(window.CMS?.pages || {})) INFO[slug] = { title: pg.title, html: () => pg.html };

  function openInfo(key, fromRoute = false) {
    const page = INFO[key];
    if (!page) return;
    toggleMega(false);
    if (!fromRoute && !location.hash.startsWith("#info-")) infoBack = location.pathname + (location.hash || (location.pathname === BASE ? "#/" : ""));
    const nav = ["delivery", "installments", "returns", "warranty", "terms", "contact"];
    openModal(`
      <article class="info">
        <span class="eyebrow">ITCOM</span>
        <h2>${esc(page.title)}</h2>
        ${page.html()}
        <nav class="info__nav" aria-label="Faqe të tjera">${nav.map((k) => `<button type="button" data-info="${k}" ${k === key ? 'aria-current="page"' : ""}>${esc(INFO[k].title)}</button>`).join("")}</nav>
      </article>`, "modal--info");
    history.replaceState(null, "", location.pathname + "#info-" + key);
    routed = location.pathname + location.hash;
  }

  /* ================================================================ faqja e produktit */
  const gallery = (p) => (p.imgs && p.imgs.length ? p.imgs : [imgSrc(p)]);

  // Detajet e produktit (Raundi 02, f. 11–12): konfigurimi në një vështrim, specifikime në grupe,
  // përshkrim i strukturuar, dërgesa sipas qytetit. Vlerat që mungojnë thuhen hapur (“Sipas konfigurimit”).
  const GLANCE = {
    "Laptopë": [["cpu", "Procesori", "cpu"], ["ram", "Memoria", "memory-stick", " RAM"], ["storage", "Ruajtja", "hard-drive", " SSD"], ["screen", "Ekrani", "monitor"]],
    "Procesorë": [["cores", "Bërthamat", "cpu"], ["socket", "Soketi", "layers"], ["series", "Seria", "gauge"]],
    "Kartela grafike": [["chip", "Çipi", "cpu"], ["vram", "Memoria", "memory-stick", " GDDR"], ["series", "Seria", "gauge"]],
    "Monitorë": [["size", "Madhësia", "monitor"], ["res", "Rezolucioni", "layers"], ["hz", "Frekuenca", "gauge"], ["panel", "Paneli", "sparkles"]],
    "PC gaming": [["cpu", "Procesori", "cpu"], ["gpu", "Kartela grafike", "layers"], ["ram", "Memoria", "memory-stick", " RAM"], ["storage", "Ruajtja", "hard-drive", " SSD"]],
    "Pllaka amë": [["socket", "Soketi", "cpu"], ["chipset", "Çipseti", "layers"], ["form", "Formati", "pc-case"]],
    "Memorie RAM": [["ddr", "Lloji", "memory-stick"], ["cap", "Kapaciteti", "layers"], ["form", "Forma", "gauge"]],
    "SSD": [["cap", "Kapaciteti", "hard-drive"], ["iface", "Ndërfaqja", "gauge"], ["form", "Formati", "layers"]],
  };
  const SPEC_GROUPS = [
    ["Performanca", ["cpu", "ram", "storage", "gpu", "cores", "chip", "vram", "series"]],
    ["Ekrani, sistemi dhe platforma", ["screen", "os", "type", "socket"]],
  ];
  function glanceHTML(p) {
    // Kategoritë pa skemë të veçantë: deri në 4 atributet e para që ka produkti.
    const rows = GLANCE[p.cat] || (FACETS[p.cat] || []).filter((f) => p.attrs[f.key] !== undefined).slice(0, 4).map((f) => [f.key, f.label, "layers"]);
    if (rows.length < 2) return "";
    return `<h3 class="pp__h">Konfigurimi në një vështrim</h3>
      <ul class="glance">${rows.map(([k, label, icon, suffix = ""]) => {
        const v = p.attrs[k];
        const val = v === undefined ? "Sipas konfigurimit" : fmtVal(p.cat, k, v) + (suffix && !/GDDR/.test(suffix) ? suffix : "");
        return `<li>${lucide(icon)}<small>${label}</small><b ${v === undefined ? 'class="is-unknown"' : ""}>${esc(val)}</b></li>`;
      }).join("")}</ul>`;
  }
  // Të ngjashme: e njëjta kategori, çmim i afërt (në përqindje), i njëjti lloj, soket ose seri; ato pa stok ose pa çmim në fund.
  function similar(p, n = 4) {
    const far = (x) => {
      let d = isQuote(p) ? 0 : isQuote(x) ? 3 : Math.abs(Math.log(x.price / p.price)) * 2;
      for (const k of ["type", "socket", "series", "chip", "screen", "size"]) if (p.attrs[k] !== undefined && String(p.attrs[k]) === String(x.attrs[k])) d -= 0.35;
      return d + (!isQuote(x) && !(x.stock > 0) ? 1 : 0);
    };
    return PRODUCTS.filter((x) => x.cat === p.cat && x.id !== p.id).map((x) => [far(x), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
  }
  function specGroupsHTML(p) {
    const facets = FACETS[p.cat] || [];
    const used = new Set();
    const row = ([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${Array.isArray(v) ? `<ul class="spec-list">${v.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : esc(v)}</td></tr>`;
    const groups = SPEC_GROUPS.map(([title, keys]) => {
      const rows = keys.map((k) => facets.find((f) => f.key === k)).filter((f) => f && p.attrs[f.key] !== undefined).map((f) => { used.add(f.key); return [f.label, fmtVal(p.cat, f.key, p.attrs[f.key])]; });
      return [title, rows];
    });
    // Atributet e tjera të kategorisë (monitorë, rrjet, periferikë …) në një grup të vetin.
    const rest = facets.filter((f) => !used.has(f.key) && p.attrs[f.key] !== undefined).map((f) => [f.label, fmtVal(p.cat, f.key, p.attrs[f.key])]);
    if (rest.length) groups.push(["Karakteristikat", rest]);
    const missing = p.cat === "Laptopë" ? ["ram", "storage"].filter((k) => p.attrs[k] === undefined) : [];
    groups.push(["Modeli dhe garancia", [
      ["Modeli", p.name], ["Brendi", p.brand], ["Kodi i artikullit", p.id.toUpperCase()],
      ...missing.map((k) => [facets.find((f) => f.key === k)?.label || k, "Sipas konfigurimit · verifikohet sipas kodit të artikullit"]),
      ["Garancia", isQuote(p) ? "Konfirmohet me ofertën" : "24 muaj"],
    ]]);
    if (p.specs.length) groups.push(["Veçoritë nga prodhuesi", [["Pikat kryesore", p.specs]]]);
    const html = groups.filter(([, rows]) => rows.length).map(([title, rows]) =>
      `<tbody><tr class="spec-group"><th colspan="2" scope="colgroup">${esc(title)}</th></tr>${rows.map(row).join("")}</tbody>`).join("");
    const total = groups.reduce((n, [, r]) => n + r.length, 0);
    return `<table class="spec-table spec-table--grouped ${total > 12 ? "is-collapsed" : ""}" id="specTable">${html}</table>
      ${total > 12 ? `<button type="button" class="link-btn spec-more" id="specMore" aria-controls="specTable" aria-expanded="false">Shfaq të gjitha specifikimet (${total})</button>` : ""}`;
  }
  function shipCalc(p, city) {
    if (isQuote(p)) return `Kostoja dhe afati${city ? ` për ${esc(city)}` : ""} konfirmohen me ofertën · marrje falas në dyqan`;
    const zone = (window.STORE.zones || []).find((z) => z.cities?.includes(city));
    const fee = p.price >= S.freeShippingFrom ? 0 : zone?.fee ?? S.shippingFee;
    const days = zone?.days || "1–2";
    return `<b>${fee ? fmt(fee) : "Falas"}</b> · ${days} ditë pune${city ? ` në ${esc(city)}` : ""} · marrje falas në dyqan`;
  }

  /* Përputhshmëria (raporti R03, f. 17): kontrollohet sipas të dhënave të modelit (soketi, lloji i memories,
   * fuqia, gjatësia), jo sipas emrit. Kur një e dhënë mungon, thuhet hapur që konfirmohet sipas kodit të artikullit. */
  const BSPEC = window.BUILD_SPECS || {};
  const SOCKET_RAM = { AM5: "DDR5", LGA1851: "DDR5", AM4: "DDR4" };
  const KIND_BY_CAT = { "Procesorë": "cpu", "Pllaka amë": "mb", "Memorie RAM": "ram", "Kartela grafike": "gpu", "Furnizues rryme": "psu", "Kasa": "case", "Ftohje & ventilatorë": "cooler" };
  const CPU_BUDGET = 120; // W, një procesor tipik desktop për llogaritjen e furnizimit
  const psuFor = (gpuTdp) => Math.ceil(((gpuTdp + CPU_BUDGET + 75) * 1.4) / 50) * 50;
  function partInfo(p) {
    const sp = BSPEC[p.id] || {};
    const a = p.attrs || {};
    const kind = KIND_BY_CAT[p.cat] || sp.slot || "";
    const i = { kind, sp };
    if (kind === "cpu") { i.socket = a.socket || sp.socket; i.tdp = sp.tdp; i.ddr = SOCKET_RAM[i.socket]; }
    if (kind === "mb") { i.socket = a.socket || sp.socket; i.ddr = a.ddr || sp.ram; i.form = a.form; }
    if (kind === "ram") { i.ddr = a.ddr || sp.type; i.form = a.form || "DIMM"; }
    if (kind === "gpu") { i.tdp = sp.tdp; i.len = sp.len; }
    if (kind === "psu") { i.watt = a.watt || sp.watt; }
    if (kind === "case") { i.gpuMax = sp.gpuMax; i.coolerMax = sp.coolerMax; i.rads = sp.rads; i.form = a.form; }
    if (kind === "cooler") { const r = /(\d{3})\s?mm AIO/i.exec(p.name); i.rad = sp.rad || (r ? +r[1] : 0); i.height = sp.height; }
    return i;
  }
  const PART_INFO = {};
  const infoOf = (p) => (PART_INFO[p.id] ||= partInfo(p));
  const partsOf = (kind) => PRODUCTS.filter((x) => infoOf(x).kind === kind);

  function compatHTML(p) {
    const me = infoOf(p);
    if (!me.kind) return "";
    const rows = [];
    const groups = [];
    const note = (t) => rows.push([null, t]);
    const unknown = "Konfirmohet sipas kodit të artikullit";
    const group = (title, list, href) => { if (list.length) groups.push({ title, list, href }); };
    if (me.kind === "cpu") {
      rows.push(["Soketi", me.socket || unknown], ["Memoria", me.socket === "SP5" ? "DDR5 RDIMM (server)" : me.ddr || unknown]);
      if (me.tdp) rows.push(["Konsumi (TDP)", `${me.tdp} W`]);
      if (me.socket === "SP5") note("Procesor serveri: kërkon pllakë amë SP5 dhe memorie të regjistruar (RDIMM). Konfigurimin e plotë e konfirmon ekipi me ofertë.");
      else if (me.socket) {
        group(`Pllaka amë ${me.socket}`, partsOf("mb").filter((x) => infoOf(x).socket === me.socket), `#/kategoria/pllaka-ame?socket=${encodeURIComponent(me.socket)}`);
        if (me.ddr) group(`Memorie ${me.ddr} për desktop`, partsOf("ram").filter((x) => infoOf(x).ddr === me.ddr && infoOf(x).form === "DIMM"), `#/kategoria/memorie-ram?ddr=${me.ddr}`);
      }
    } else if (me.kind === "mb") {
      rows.push(["Soketi", me.socket || unknown], ["Memoria", me.ddr ? `${me.ddr} DIMM` : unknown]);
      if (me.form) rows.push(["Formati", me.form]);
      if (!me.ddr && me.socket === "LGA1700") note("Pllakat LGA1700 vijnë në version DDR4 ose DDR5: lloji i memories konfirmohet sipas kodit të saktë të modelit.");
      if (me.socket) group(`Procesorë ${me.socket}`, partsOf("cpu").filter((x) => infoOf(x).socket === me.socket), `#/kategoria/procesore?socket=${encodeURIComponent(me.socket)}`);
      if (me.ddr) group(`Memorie ${me.ddr}`, partsOf("ram").filter((x) => infoOf(x).ddr === me.ddr && infoOf(x).form === "DIMM"), `#/kategoria/memorie-ram?ddr=${me.ddr}`);
    } else if (me.kind === "ram") {
      rows.push(["Lloji", me.ddr || unknown], ["Forma", me.form === "SO-DIMM" ? "SO-DIMM (laptopë, mini PC)" : "DIMM (PC desktop)"]);
      if (me.form === "SO-DIMM") note("Memorie për laptopë dhe mini PC. Nuk hyn në pllakat amë desktop; kontrollo llojin dhe shpejtësinë që pranon pajisja jote.");
      else if (me.ddr) {
        group(`Pllaka amë me ${me.ddr}`, partsOf("mb").filter((x) => infoOf(x).ddr === me.ddr), `#/kategoria/pllaka-ame?ddr=${me.ddr}`);
        group("Procesorë për këtë memorie", partsOf("cpu").filter((x) => infoOf(x).ddr === me.ddr));
      }
    } else if (me.kind === "gpu") {
      if (me.tdp) {
        const need = psuFor(me.tdp);
        rows.push(["Konsumi", `${me.tdp} W`], ["Gjatësia", `${me.len} mm`], ["Furnizimi i rekomanduar", `${need} W ose më shumë`]);
        note(`Llogaritur me një procesor deri në ${CPU_BUDGET} W dhe 40% rezervë, si në konfiguruesin 3D.`);
        group(`Furnizues ${need} W ose më shumë`, partsOf("psu").filter((x) => infoOf(x).watt >= need), "#/kategoria/furnizues-rryme");
      } else {
        rows.push(["Konsumi dhe gjatësia", unknown]);
        note("Para porosisë, ekipi kontrollon furnizimin dhe vendin në kasë sipas modelit të saktë.");
      }
    } else if (me.kind === "psu") {
      if (me.watt) rows.push(["Fuqia", `${me.watt} W`]);
      if (me.watt && me.watt < 300) note("Furnizim për NAS dhe mini PC, jo për PC me kartelë grafike.");
      else if (me.watt) {
        const maxGpu = Math.floor(me.watt / 1.4 - CPU_BUDGET - 75);
        rows.push(["Kartela grafike deri në", `rreth ${maxGpu} W konsum`]);
        group("Kartela grafike që mban", partsOf("gpu").filter((x) => infoOf(x).tdp && psuFor(infoOf(x).tdp) <= me.watt), "#/kategoria/kartela-grafike");
      }
    } else if (me.kind === "case") {
      if (me.gpuMax) {
        rows.push(["Kartela grafike deri në", `${me.gpuMax} mm`], ["Ftohës ajri deri në", `${me.coolerMax} mm`], ["Radiator", me.rads.map((r) => `${r} mm`).join(", ")]);
        group("Kartela grafike që hyjnë", partsOf("gpu").filter((x) => infoOf(x).len && infoOf(x).len <= me.gpuMax));
      } else {
        if (me.form) rows.push(["Formati", me.form]);
        rows.push(["Përmasat e lejuara", unknown]);
      }
    } else if (me.kind === "cooler") {
      if (me.rad) rows.push(["Lloji", `Ftohje me lëng, radiator ${me.rad} mm`]);
      rows.push(["Soketet", (p.attrs && p.attrs.socket) || unknown]);
      if (me.rad) note(`Kontrollo që kasa të mbajë radiator ${me.rad} mm në pjesën e përparme ose sipër.`);
    }
    const slot = BSPEC[p.id]?.slot;
    const chip = (x) => `<li><a class="cmpt__item" href="${productHref(x.id)}">${media(x, "", false, "thumb")}<span><b>${esc(shortName(x))}</b><small>${isQuote(x) ? "Çmimi me kërkesë" : fmt(x.price)}</small></span></a></li>`;
    return `<section class="cmpt" aria-labelledby="cmptTitle">
      <div class="cmpt__head"><h2 id="cmptTitle">${lucide("puzzle")}Përputhshmëria</h2>${slot ? `<a class="btn btn--ghost" href="#builder" data-builder data-part="${slot}:${p.id}">${lucide("box")}Provoje në konfiguruesin 3D</a>` : ""}</div>
      <dl class="cmpt__rows">${rows.filter((r) => r[0]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      ${rows.filter((r) => !r[0]).map(([, t]) => `<p class="cmpt__note">${lucide("info")}${esc(t)}</p>`).join("")}
      ${groups.map((g) => `<div class="cmpt__group"><h3>${esc(g.title)} <small>${plural(g.list.length, "produkt", "produkte")}</small>${g.href ? ` <a href="${g.href}">Shiko në katalog</a>` : ""}</h3><ul>${g.list.slice(0, 4).map(chip).join("")}</ul></div>`).join("")}
    </section>`;
  }

  /* Një SKU për variant: variantet e të njëjtit model (paketimi, ngjyra) lidhen me njëri-tjetrin. */
  const VAR_COLOR = /\b(e zez[eë]|zez[eë]|e bardh[eë]|bardh[eë]|e verdh[eë]|black|white|silver|gr[ae]y|blue|pink|gold|graphite|midnight|starlight)\b/gi;
  const VAR_PACK = /\b(oem|pib\/wof|pib|wof|box|tray)\b/gi;
  const variantKey = (p) => `${p.brand}|${p.cat}|${slugify(p.name.replace(VAR_COLOR, "").replace(VAR_PACK, "").replace(/\([^)]*\)/g, ""))}`;
  const variantLabel = (p) => {
    const pack = /pib|wof|box/i.test(p.name) ? "Box (në kuti shitjeje)" : /\boem|tray\b/i.test(p.name) ? "OEM (pa kuti)" : "";
    const col = (p.name.match(VAR_COLOR) || [])[0];
    return [pack, col && col[0].toUpperCase() + col.slice(1)].filter(Boolean).join(" · ") || p.id.toUpperCase();
  };
  function variantsHTML(p) {
    const k = variantKey(p);
    const sib = PRODUCTS.filter((x) => x.id !== p.id && variantKey(x) === k);
    if (!sib.length) return "";
    const all = [p, ...sib].sort((a, b) => a.id.localeCompare(b.id));
    return `<div class="pp__variants"><span>Variantet</span><ul>${all.map((x) => x.id === p.id
      ? `<li><span class="vchip is-on" aria-current="true">${esc(variantLabel(x))}</span></li>`
      : `<li><a class="vchip" href="${productHref(x.id)}">${esc(variantLabel(x))}</a></li>`).join("")}</ul></div>`;
  }

  function renderProduct(id) {
    const p = byId[id];
    if (!p) return;
    addRecent(id);
    const d = discount(p);
    const imgs = gallery(p);
    const related = similar(p);
    const w = wish.has(p.id), cmp = compare.includes(p.id);
    const inShop = PRODUCTS.includes(p);
    const crumbs = [`<a href="#/">Ballina</a>`, inShop ? `<a href="#/kategoria/${catSlug(p.cat)}">${esc(p.cat)}</a>` : "", `<span aria-current="page">${esc(p.name)}</span>`].filter(Boolean);
    const ship = p.price >= S.freeShippingFrom ? "Dërgesë falas" : `Dërgesa ${fmt(S.shippingFee)} · falas mbi ${fmt0(S.freeShippingFrom)}`;
    const quote = isQuote(p);
    // Me çmim, por pa stok: gjendje e veçantë me kërkesë disponueshmërie (Raundi 04, f. 20).
    const soldOut = !quote && !(p.stock > 0);
    showView("product", `${p.name} · ITCOM`, quote ? `${p.name}: ${shortSpecs(p)}. Kërko ofertë nga ITCOM për çmimin dhe afatin.` : `${p.name}: ${shortSpecs(p)}. ${fmt(p.price)} me TVSH, garanci 24 muaj, dërgesë në gjithë Kosovën.`);
    $("#viewProduct").innerHTML = `
      <nav class="crumbs" aria-label="Navigimi">${crumbs.join('<span aria-hidden="true">/</span>')}</nav>
      <div class="pp">
        <div class="pp__head" aria-hidden="true"><span class="eyebrow">${esc(p.brand)} / ${esc(p.cat)}</span><p class="pp__head-title">${esc(p.name)}</p><p class="pp__sub">${esc(shortSpecs(p))}</p></div>
        <div class="pp__gallery">
          <div class="pp__main" id="ppMain">${media(p, "", true, "main")}</div>
          <p class="pp__caption">Foto nga prodhuesi · varianti përfundimtar verifikohet sipas kodit të artikullit</p>
          ${imgs.length > 1 ? `<div class="pp__thumbs" role="tablist" aria-label="Fotot e produktit">${imgs.map((src, i) => `<button type="button" role="tab" data-thumb="${i}" aria-selected="${i === 0}" aria-label="Foto ${i + 1}"><img src="${esc(src)}" ${imgAttrs(src, "thumb")} alt="" loading="lazy" /></button>`).join("")}</div>` : ""}
        </div>
        <div class="pp__info">
          <div class="pp__actions">
            <button type="button" class="link-btn ${cmp ? "is-on" : ""}" data-cmp="${p.id}" aria-pressed="${cmp}">${svg(ICON.compare)}Krahaso</button>
            <button type="button" class="link-btn ${w ? "is-active" : ""}" data-wish="${p.id}" aria-pressed="${w}">${svg(ICON.heart)}Ruaj</button>
          </div>
          <span class="eyebrow">${esc(p.brand)} / ${esc(p.cat)}</span>
          <h1>${esc(p.name)}</h1>
          <p class="pp__sub">${esc(shortSpecs(p))}</p>
          <p class="pp__sku">Kodi i artikullit: <span class="mono">${esc(p.id.toUpperCase())}</span></p>
          <div class="pp__price">${priceHTML(p)}${d ? `<span class="pp__save">Kursen ${fmt(p.old - p.price)}</span>` : ""}</div>
          ${quote ? `<p class="pp__vat">Çmimi, stoku dhe afati i dorëzimit konfirmohen nga ekipi ITCOM me ofertë, zakonisht brenda ditës së punës.</p>` : `<p class="pp__vat">Çmimi përfshin TVSH ${Math.round(S.vatRate * 100)}%${S.installments ? ` · ose ${S.installments} × ${fmt(p.price / S.installments)} në muaj` : ""}</p>`}
          <div class="pp__stock">${stockLabel(p)}<span>${quote ? "Produkt me porosi nga furnitori" : p.stock ? `Porosit sot, arrin <b>${deliveryDate(2)}</b> · marrje falas në dyqan` : "Aktualisht pa stok · të njoftojmë kur vjen ose të tregojmë afatin"}</span></div>
          ${variantsHTML(p)}
          <div class="pp__buy">
            ${quote ? `<button type="button" class="btn btn--cta btn--lg" data-quote="${p.id}">Kërko ofertë</button>` : soldOut ? `<button type="button" class="btn btn--cta btn--lg btn--notify" data-notify="${p.id}">Më njofto kur vjen</button>` : `<button type="button" class="btn btn--cta btn--lg" id="ppAdd">Shto në shportë</button>
            <div class="qty qty--lg" role="group" aria-label="Sasia">
              <button type="button" id="ppMinus" aria-label="Zvogëlo sasinë">−</button>
              <span id="ppQty" aria-live="polite">1</span>
              <button type="button" id="ppPlus" aria-label="Rrit sasinë">+</button>
            </div>`}
          </div>
          <button type="button" class="btn btn--ghost btn--block pp__ask" data-ask="${p.id}">${lucide("headset")}Pyet për këtë produkt</button>
          <ul class="pp__terms">
            <li><span class="pp__term-ic">${lucide("truck")}</span><button type="button" data-info="delivery">Dërgesa</button><span>${quote ? "Konfirmohet me ofertën" : ship}</span></li>
            <li><span class="pp__term-ic">${lucide("shield-check")}</span><button type="button" data-info="warranty">Garancia</button><span>${quote ? "Konfirmohet me ofertën" : "24 muaj · kthim brenda 14 ditëve"}</span></li>
          </ul>
          ${quote ? "" : cardBlock()}
        </div>
      </div>
      <div class="pp__details">
        <h2 class="sr-only">Detajet e produktit</h2>
        <div class="pp__tabs">
          <div class="tabs" role="tablist" aria-label="Detajet e produktit">
            <button type="button" role="tab" id="tab-specs" aria-selected="true" aria-controls="tabSpecs" data-tab="specs">Specifikimet</button>
            <button type="button" role="tab" id="tab-about" aria-selected="false" aria-controls="tabAbout" data-tab="about" tabindex="-1">Përshkrimi</button>
            <button type="button" role="tab" id="tab-ship" aria-selected="false" aria-controls="tabShip" data-tab="ship" tabindex="-1">Dërgesa &amp; garancia</button>
          </div>
<h3 class="acc-h"><button type="button" class="acc__btn" data-acc="specs" aria-controls="tabSpecs" aria-expanded="true">Specifikimet<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></h3>
          <div id="tabSpecs" role="tabpanel" aria-labelledby="tab-specs" data-pane="specs" tabindex="0">
            ${glanceHTML(p)}
            ${specGroupsHTML(p)}
          </div>
<h3 class="acc-h"><button type="button" class="acc__btn" data-acc="about" aria-controls="tabAbout" aria-expanded="false">Përshkrimi<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></h3>
          <div id="tabAbout" role="tabpanel" aria-labelledby="tab-about" data-pane="about" tabindex="0" hidden>
            <h3 class="pp__h">${esc(p.name)}</h3>
            ${p.desc ? `<p class="pp__desc">${esc(p.desc)}</p>` : ""}
            ${p.specs.length ? `<h4 class="pp__h4">Pikat kryesore</h4><ul class="pp__points">${p.specs.slice(0, 3).map((x) => `<li>${lucide("sparkles")}<span>${esc(x)}</span></li>`).join("")}</ul>` : ""}
            <p class="pp__note">Foto dhe të dhëna nga prodhuesi. Varianti, ngjyra dhe përmbajtja e paketës verifikohen sipas kodit të artikullit para dërgesës.</p>
          </div>
<h3 class="acc-h"><button type="button" class="acc__btn" data-acc="ship" aria-controls="tabShip" aria-expanded="false">Dërgesa &amp; garancia<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></h3>
          <div id="tabShip" role="tabpanel" aria-labelledby="tab-ship" data-pane="ship" tabindex="0" hidden>
            <div class="ship-grid">
              <section>
                <h3 class="pp__h4">${lucide("truck")}Dërgesa</h3>
                <label class="field" for="shipCity">Zgjidh qytetin
                  <select id="shipCity">${(S.zones || []).flatMap((z) => z.cities || []).map((c) => `<option ${c === "Prishtinë" ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
                </label>
                <p class="ship-out" id="shipOut" aria-live="polite">${shipCalc(p, "Prishtinë")}</p>
                <p class="muted">Dërgesë e shpejtë +${fmt(S.expressFee)} · ditën tjetër të punës.</p>
              </section>
              <section>
                <h3 class="pp__h4">${lucide("shield-check")}Garancia</h3>
                <p>${quote ? "Kohëzgjatja e garancisë konfirmohet me ofertën, sipas prodhuesit dhe furnitorit." : "24 muaj për defektet e fabrikës."} Kthim brenda 14 ditëve për produkte të paprekura në paketimin origjinal.</p>
                <button type="button" class="link-btn" data-info="warranty">Kushtet e garancisë</button>
              </section>
              <section>
                <h3 class="pp__h4">${lucide("headset")}Mbështetja</h3>
                <p>Pyet ekipin para blerjes ose për instalimin.</p>
                <button type="button" class="link-btn" data-ask="${p.id}">Pyet ekipin</button>
              </section>
            </div>
          </div>
        </div>
        <section class="pp__help pp__before" aria-label="Para se të porosisësh">
          <h2>Para se të porosisësh</h2>
          <dl>
            <dt>${lucide("truck")}Dërgesa</dt><dd>${quote ? "Kostoja dhe afati konfirmohen me ofertën." : `${p.price >= S.freeShippingFrom ? "Falas" : fmt(S.shippingFee)} · afati sipas adresës, zakonisht 1–2 ditë pune.`}</dd>
            <dt>${lucide("shield-check")}Garancia</dt><dd>${quote ? "Kohëzgjatja dhe kushtet konfirmohen me ofertën." : `24 muaj · kushtet sipas kodit ${esc(p.id.toUpperCase())}.`}</dd>
            <dt>${lucide("circle-help")}Ke një pyetje?</dt><dd>Ekipi të ndihmon të zgjedhësh variantin e duhur.</dd>
          </dl>
          <button type="button" class="btn btn--cta btn--block" ${quote ? `data-quote="${p.id}">Kërko ofertë` : `data-ask="${p.id}">Pyet për produktin`}</button>
        </section>
      </div>
      ${compatHTML(p)}
      ${imgs.length > 1 ? `<section class="pp__angles"><h2>E njëjta pajisje. Nga kënde të ndryshme.</h2><div class="pp__angles-grid">${imgs.slice(1).map((src) => `<div class="media"><img src="${esc(src)}" alt="${esc(p.name)}" loading="lazy" /></div>`).join("")}</div></section>` : ""}
      ${related.length ? `<section class="home-sec"><div class="home-sec__head"><h2 class="home-sec__title">Produkte të ngjashme</h2>${inShop ? `<a class="home-sec__link" href="#/kategoria/${catSlug(p.cat)}">Të gjitha</a>` : ""}</div><div class="pgrid">${related.map((x) => card(x)).join("")}</div></section>` : ""}
      ${recentHTML(p.id)}
      <div class="pp__bar" aria-hidden="true"><b>${priceText(p)}</b>${quote ? `<button type="button" class="btn btn--cta" data-quote="${p.id}" tabindex="-1">Kërko ofertë</button>` : soldOut ? `<button type="button" class="btn btn--cta btn--notify" data-notify="${p.id}" tabindex="-1">Më njofto kur vjen</button>` : `<button type="button" class="btn btn--cta" data-add="${p.id}" tabindex="-1">Shto në shportë</button>`}</div>`;

    if (!quote && !soldOut) {
      let qty = 1;
      const room = () => Math.max(1, p.stock - cartQty(p.id));
      const sync = () => { $("#ppQty").textContent = qty; $("#ppMinus").disabled = qty <= 1; $("#ppPlus").disabled = qty >= room(); };
      sync();
      $("#ppMinus").onclick = () => { qty = Math.max(1, qty - 1); sync(); };
      $("#ppPlus").onclick = () => { qty = Math.min(room(), qty + 1); sync(); };
      $("#ppAdd").onclick = () => { if (addToCart(p.id, qty)) { qty = 1; sync(); } };
    }
    const root = $("#viewProduct");
    const tabs = $$("[data-tab]", root);
    // Desktop: tabe. Telefon (Raundi 04, f. 22): seksione accordion, specifikimet të hapura, disa mund të jenë të hapura njëkohësisht.
    const phone = matchMedia("(max-width: 760px)");
    const accOpen = { specs: true, about: false, ship: false };
    let current = tabs[0];
    const syncPanes = () => {
      $$("[data-pane]", root).forEach((pane) => { pane.hidden = phone.matches ? !accOpen[pane.dataset.pane] : pane.dataset.pane !== current.dataset.tab; });
      $$("[data-acc]", root).forEach((b) => b.setAttribute("aria-expanded", String(!!accOpen[b.dataset.acc])));
    };
    const pick = (t, focus) => {
      current = t;
      tabs.forEach((x) => { x.setAttribute("aria-selected", x === t); x.tabIndex = x === t ? 0 : -1; });
      syncPanes();
      if (focus) t.focus();
    };
    $$("[data-acc]", root).forEach((b) => b.addEventListener("click", () => { accOpen[b.dataset.acc] = !accOpen[b.dataset.acc]; syncPanes(); }));
    phone.addEventListener?.("change", syncPanes);
    syncPanes();
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => pick(t));
      // Tabet e aksesueshme: shigjetat, Home dhe End lëvizin mes tyre.
      t.addEventListener("keydown", (e) => {
        const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (k === undefined) return;
        e.preventDefault();
        pick(tabs[(k + tabs.length) % tabs.length], true);
      });
    });
    $("#specMore")?.addEventListener("click", (e) => {
      const open = $("#specTable").classList.toggle("is-collapsed") === false;
      e.currentTarget.setAttribute("aria-expanded", open);
      const b = e.currentTarget;
      b.dataset.label ||= b.textContent;
      b.textContent = open ? "Shfaq më pak" : b.dataset.label;
    });
    $("#shipCity")?.addEventListener("change", (e) => { $("#shipOut").innerHTML = shipCalc(p, e.target.value); });
    $$("[data-thumb]", root).forEach((t) => t.addEventListener("click", () => {
      $$("[data-thumb]", root).forEach((x) => x.setAttribute("aria-selected", x === t));
      const main = $("#ppMain img");
      const src = imgs[Number(t.dataset.thumb)];
      const set = srcsetOf(src);
      if (set) main.srcset = set; else main.removeAttribute("srcset");
      main.src = src;
    }));
  }

  /* ================================================================ forma: pyetje dhe oferta për biznes */
  function openForm({ title, intro, fields, submit, onSubmit }) {
    openModal(`
      <form class="lead-form" id="leadForm" novalidate>
        <h2>${title}</h2>
        <div class="muted form-intro">${intro}</div>
        <div class="form-grid">${fields.map((f) => `
          <label class="field ${f.full ? "full" : ""}" for="lf-${f.id}"><span>${f.label}${f.optional ? ' <span class="muted">(opsionale)</span>' : ""}</span>
            ${f.type === "textarea" ? `<textarea id="lf-${f.id}" name="${f.id}" rows="4">${esc(f.value || "")}</textarea>` : `<input id="lf-${f.id}" name="${f.id}" type="${f.type || "text"}" value="${esc(f.value || "")}" ${f.attrs || ""} />`}
            <span class="err"></span>
          </label>`).join("")}</div>
        <button class="btn btn--cta btn--lg" type="submit">${submit}</button>
      </form>`, "modal--info");
    const form = $("#leadForm");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let bad = null;
      for (const f of fields) {
        const el = form.elements[f.id];
        const v = el.value.trim();
        let err = "";
        if (!f.optional && !v) err = "Plotësojeni këtë fushë";
        else if (v && f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) err = "Shkruaj një email të vlefshëm";
        else if (v && f.type === "tel" && v.replace(/\D/g, "").length < 8) err = "Shkruaj një numër me të paktën 8 shifra";
        el.closest(".field").classList.toggle("invalid", !!err);
        el.closest(".field").querySelector(".err").textContent = err;
        if (err && !bad) bad = el;
      }
      if (bad) { bad.focus(); return; }
      onSubmit(Object.fromEntries(fields.map((f) => [f.id, form.elements[f.id].value.trim()])));
    });
    form.elements[fields[0].id].focus();
  }
  const me = () => Account.user();
  // Kërkesë e lirë (kategori pa produkte online, koleksion): shkon në inbox të CMS-it.
  // Përmbledhja e produktit në formular: emri, SKU-ja dhe varianti shkojnë automatikisht me kërkesën (Raundi 04, f. 20).
  const variantOf = (p) => { const k = variantKey(p); return PRODUCTS.some((x) => x.id !== p.id && variantKey(x) === k) ? variantLabel(p) : ""; };
  const productSummary = (p) => `<div class="req-item">${media(p, "", false, "thumb")}<div><b>${esc(p.name)}</b><small>Kodi: <span class="mono">${esc(p.id.toUpperCase())}</span>${variantOf(p) ? ` · Varianti: ${esc(variantOf(p))}` : ""}</small></div></div>`;
  function openNotify(p) {
    openForm({
      title: "Më njofto kur vjen",
      intro: `${productSummary(p)}Produkti nuk është në stok tani. Të njoftojmë kur të vijë ose të tregojmë afatin e furnizimit; pa detyrim blerjeje.`,
      submit: "Dërgo kërkesën",
      fields: [
        { id: "name", label: "Emri", value: me()?.name, attrs: 'autocomplete="name"' },
        { id: "phone", label: "Telefoni", type: "tel", attrs: 'autocomplete="tel"' },
        { id: "email", label: "Email-i", type: "email", optional: true, value: me()?.email, attrs: 'autocomplete="email"' },
      ],
      onSubmit: (v) => {
        const ok = window.CMS?.saveInquiry({ type: "contact", name: v.name, phone: v.phone, email: v.email, productId: p.id, message: `Kërkesë disponueshmërie: ${p.name} (${p.id.toUpperCase()})${variantOf(p) ? `, varianti ${variantOf(p)}` : ""}`, tags: ["njoftim-stoku"] });
        closeModal();
        toast(ok ? "Faleminderit! Të njoftojmë kur produkti të jetë në stok." : "Kërkesa nuk u dërgua. Provo përsëri.");
      },
    });
  }
  function openRequest({ title, intro, message = "", type = "quote", tags = [] }) {
    openForm({
      title, intro, submit: "Dërgo kërkesën",
      fields: [
        { id: "name", label: "Emri", value: me()?.name, attrs: 'autocomplete="name"' },
        { id: "phone", label: "Telefoni", type: "tel", attrs: 'autocomplete="tel"' },
        { id: "email", label: "Email-i", type: "email", optional: true, value: me()?.email, attrs: 'autocomplete="email"' },
        { id: "message", label: "Çfarë të duhet?", type: "textarea", full: true, value: message },
      ],
      onSubmit: (v) => {
        const ok = window.CMS?.saveInquiry({ type, name: v.name, phone: v.phone, email: v.email, message: v.message, tags });
        closeModal();
        toast(ok ? "Faleminderit! Kërkesa u dërgua — ekipi të kthen përgjigje." : "Kërkesa nuk u dërgua. Provo përsëri.");
      },
    });
  }
  function openAsk(id) {
    const p = byId[id];
    openForm({
      title: "Pyet për produktin",
      intro: `${esc(p.name)} · ${esc(p.id.toUpperCase())}. Ekipi ITCOM të përgjigjet brenda ditës së punës.`,
      submit: "Dërgo pyetjen",
      fields: [
        { id: "name", label: "Emri", value: me()?.name, attrs: 'autocomplete="name"' },
        { id: "phone", label: "Telefoni", type: "tel", attrs: 'autocomplete="tel"' },
        { id: "email", label: "Email-i", type: "email", optional: true, value: me()?.email, attrs: 'autocomplete="email"' },
        { id: "message", label: "Pyetja jote", type: "textarea", full: true, value: p.cat === "Laptopë" ? "Do ta përdor për: " : "" },
      ],
      onSubmit: (v) => {
        const ok = window.CMS?.saveInquiry({ type: "contact", name: v.name, phone: v.phone, email: v.email, message: v.message, productId: p.id, tags: ["pyetje-produkti"] });
        closeModal();
        toast(ok ? "Faleminderit! Pyetja u dërgua — do të të kontaktojmë së shpejti." : "Pyetja nuk u dërgua. Na telefono ose provo përsëri.");
      },
    });
  }
  function openBusiness() {
    const items = cart.length ? cart.map((l) => `${l.qty} × ${byId[l.id].name}${l.pc ? ` [${pcName(l)}]` : ""}`).join("\n") : "";
    openForm({
      title: "Kërko ofertë për biznes",
      intro: "Trego çfarë i duhet kompanisë. Ofertën me çmime për sasi, faturë me TVSH dhe afatet ta dërgojmë brenda një dite pune.",
      submit: "Dërgo kërkesën",
      fields: [
        { id: "company", label: "Kompania", attrs: 'autocomplete="organization"' },
        { id: "name", label: "Personi i kontaktit", value: me()?.name, attrs: 'autocomplete="name"' },
        { id: "email", label: "Email-i i punës", type: "email", value: me()?.email, attrs: 'autocomplete="email"' },
        { id: "phone", label: "Telefoni", type: "tel", attrs: 'autocomplete="tel"' },
        { id: "message", label: "Çfarë të duhet", type: "textarea", full: true, value: items ? `Artikujt nga shporta:\n${items}\n\n` : "" },
      ],
      onSubmit: (v) => {
        const ok = window.CMS?.saveInquiry({ type: "quote", company: v.company, name: v.name, email: v.email, phone: v.phone, message: v.message, tags: ["b2b"] });
        closeModal();
        toast(ok ? "Faleminderit! Kërkesa për ofertë u dërgua — ekipi ITCOM të kontakton brenda një dite pune." : "Kërkesa nuk u dërgua. Na telefono ose provo përsëri.");
      },
    });
  }

  /* ================================================================ krahasimi */
  function toggleCompare(id) {
    const p = byId[id];
    if (compare.includes(id)) compare = compare.filter((x) => x !== id);
    else if (compare.length && byId[compare[0]].cat !== p.cat) {
      toast("Mund të krahasosh vetëm produkte nga e njëjta kategori", { label: "Fillo krahasim të ri", fn: () => { compare = [id]; saveCompare(); } });
      return;
    } else if (compare.length >= 4) { toast("Mund të krahasosh deri në 4 produkte"); return; }
    else compare.push(id);
    saveCompare();
  }
  function saveCompare() { saved.set("cmp", compare); renderTray(); refreshCards(); }

  function renderTray() {
    $("#cmpTray").hidden = !compare.length;
    document.body.classList.toggle("has-tray", compare.length > 0);
    const c = $("#cmpCount");
    c.textContent = compare.length;
    c.hidden = !compare.length;
    $("#cmpItems").innerHTML = compare.map((id) => {
      const p = byId[id];
      return `<div class="cmp-chip">${media(p, "", false, "thumb")}<span>${esc(p.name)}</span><button type="button" data-uncmp="${id}" aria-label="Hiq ${esc(p.name)} nga krahasimi">${svg(ICON.x)}</button></div>`;
    }).join("") + Array.from({ length: 4 - compare.length }, () => `<div class="cmp-slot">Shto një produkt</div>`).join("");
    $("#cmpOpen").textContent = `Krahaso (${compare.length})`;
    $("#cmpOpen").disabled = compare.length < 2;
  }

  function openCompare(onlyDiff = false) {
    if (compare.length < 2) { toast("Zgjidh të paktën dy produkte për krahasim"); return; }
    const ps = compare.map((id) => byId[id]);
    const cat = ps[0].cat;
    const minPrice = Math.min(...ps.filter((p) => !isQuote(p)).map((p) => p.price));
    const groups = [
      ["Bazat", [
        ["Çmimi", ps.map((p) => `<span class="${!isQuote(p) && p.price === minPrice ? "best" : ""}">${priceText(p)}</span>`), ps.map((p) => p.price)],
        ["Disponueshmëria", ps.map(stockLabel), ps.map((p) => (p.stock ? (p.stock <= 5 ? 1 : 2) : 0))],
        ["Brendi", ps.map((p) => esc(p.brand)), ps.map((p) => p.brand)],
      ]],
      ["Specifikimet", (FACETS[cat] || []).map((f) => [f.label, ps.map((p) => (p.attrs[f.key] === undefined ? "—" : esc(f.fmt ? f.fmt(p.attrs[f.key]) : p.attrs[f.key]))), ps.map((p) => String(p.attrs[f.key]))])],
      ["Veçoritë dhe garancia", [
        ["Veçoritë kryesore", ps.map((p) => p.specs.map(esc).join("<br>")), ps.map((p) => p.specs.join())],
        ["Garancia", ps.map(() => "24 muaj"), ps.map(() => "24")],
      ]],
    ];
    const body = groups.map(([title, rows]) => {
      const html = rows.map(([label, cells, raw]) => {
        const diff = new Set(raw).size > 1;
        if (onlyDiff && !diff) return "";
        return `<tr class="${diff ? "diff" : ""}"><th scope="row">${label}</th>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
      }).join("");
      return html ? `<tbody><tr class="cmp__group"><th colspan="${ps.length + 1}" scope="colgroup">${title}</th></tr>${html}</tbody>` : "";
    }).join("");
    openModal(`
      <div class="cmp">
        <h2>Krahasimi: ${esc(cat)}</h2>
        <div class="cmp__opts"><label class="check"><input type="checkbox" id="cmpDiff" ${onlyDiff ? "checked" : ""} /> Shfaq vetëm dallimet</label><span>Rreshtat me sfond ndryshojnë mes produkteve.</span></div>
        <div class="cmp__scroll" tabindex="0" aria-label="Tabela e krahasimit">
          <table>
            <thead><tr><td></td>${ps.map((p) => `<th scope="col"><div class="cmp-head">${media(p)}<a href="${productHref(p.id)}" data-close-modal>${esc(p.name)}</a><b>${priceText(p)}</b><div class="row">${isQuote(p) ? `<button type="button" class="btn btn--cta" data-quote="${p.id}">Kërko ofertë</button>` : `<button type="button" class="btn btn--cta" data-add="${p.id}" ${p.stock ? "" : "disabled"}>Shto në shportë</button>`}<button type="button" class="link-btn" data-uncmp="${p.id}" data-reopen>Hiq</button></div></div></th>`).join("")}</tr></thead>
            ${body}
          </table>
        </div>
      </div>`, "modal--compare");
    $("#cmpDiff").onchange = (e) => openCompare(e.target.checked);
  }

  /* ================================================================ lista e dëshirave */
  function toggleWish(id) {
    if (wish.has(id)) wish.delete(id); else { wish.add(id); $$(`[data-wish="${id}"] .icon`).forEach((i) => Motion?.pop(i)); }
    saved.set("wish", [...wish]);
    renderWishCount();
    $$(`[data-wish="${id}"]`).forEach((b) => {
      const on = wish.has(id);
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on);
      b.setAttribute("aria-label", `${on ? "Hiq nga" : "Shto në"} listën e dëshirave`);
    });
    toast(wish.has(id) ? `U ruajt në listën e dëshirave: <b>${esc(byId[id].name)}</b>` : "U hoq nga lista e dëshirave");
  }
  function renderWishCount() { const el = $("#wishCount"); el.textContent = wish.size; el.hidden = !wish.size; }
  // Lista e ruajtur: mund të ndahet me lidhje (#/lista/…) ose të dërgohet si kërkesë oferte (p.sh. për ekipin ose kompaninë).
  const listHref = (ids) => `${location.origin}${BASE}#/lista/${ids.map(encodeURIComponent).join(",")}`;
  function openWishlist() {
    const items = PRODUCTS.filter((p) => wish.has(p.id));
    openModal(`<div class="wishlist"><h2>Lista e dëshirave</h2>${items.length
      ? `<div class="wishlist__actions"><button type="button" class="btn btn--cta" data-wish-quote>${lucide("headset")}Kërko ofertë për listën</button><button type="button" class="btn btn--ghost" data-wish-share>${lucide("layers")}Kopjo lidhjen e listës</button></div>
         <div class="grid">${items.map(card).join("")}</div>`
      : `<div class="empty">${svg(ICON.heart, "icon icon--xl")}<h3>Ende nuk ke ruajtur asgjë</h3><p class="muted">Prekni zemrën te çdo produkt për ta ruajtur këtu.</p></div>`}</div>`, "modal--wish");
  }

  function wishQuote(ids) {
    const items = ids.map((id) => byId[id]).filter(Boolean);
    closeModal();
    openForm({
      title: "Kërko ofertë për listën",
      intro: `${plural(items.length, "produkt", "produkte")} nga lista jote. Ndrysho sasitë në shënim; ekipi ITCOM të kthen ofertën me çmime, disponueshmëri dhe afate, zakonisht brenda ditës së punës.`,
      submit: "Dërgo kërkesën",
      fields: [
        { id: "company", label: "Kompania", optional: true, attrs: 'autocomplete="organization"' },
        { id: "name", label: "Emri", value: me()?.name, attrs: 'autocomplete="name"' },
        { id: "phone", label: "Telefoni", type: "tel", attrs: 'autocomplete="tel"' },
        { id: "email", label: "Email-i", type: "email", optional: true, value: me()?.email, attrs: 'autocomplete="email"' },
        { id: "message", label: "Artikujt dhe sasitë", type: "textarea", full: true, value: items.map((p) => `1 × ${p.name} (${p.id.toUpperCase()})`).join("\n") },
      ],
      onSubmit: (v) => {
        const ok = window.CMS?.saveInquiry({ type: "quote", company: v.company, name: v.name, phone: v.phone, email: v.email, message: v.message, tags: ["lista-e-ruajtur"] });
        closeModal();
        toast(ok ? "Faleminderit! Kërkesa për ofertë u dërgua." : "Kërkesa nuk u dërgua. Provo përsëri.");
      },
    });
  }
  async function wishShare(ids) {
    const url = listHref(ids);
    try { await navigator.clipboard.writeText(url); toast("Lidhja e listës u kopjua"); }
    catch { window.prompt("Kopjo lidhjen e listës:", url); }
  }
  // Faqja e një liste të ndarë (#/lista/id1,id2,…): produktet, "Ruaj të gjitha" dhe kërkesa për ofertë.
  function renderSharedList(raw) {
    const ids = [...new Set(decodeURIComponent(raw || "").split(",").map((x) => x.trim()).filter((id) => PRODUCTS.some((p) => p.id === id)))].slice(0, 40);
    showView("page", "Lista e ndarë · ITCOM", "Një listë produktesh e ndarë nga një klient i ITCOM.");
    $("#viewPage").innerHTML = `
      ${crumbsHTML([["Ballina", "#/"], ["Lista e ndarë"]])}
      <h1 class="page-title">Lista e ndarë</h1>
      ${ids.length ? `<p class="muted page-sub">${plural(ids.length, "produkt", "produkte")} · çmimet dhe stoku sipas të dhënave aktuale të dyqanit.</p>
        <div class="wishlist__actions"><button type="button" class="btn btn--cta" data-list-save="${esc(ids.join(","))}">${svg(ICON.heart)}Ruaj të gjitha te lista ime</button><button type="button" class="btn btn--ghost" data-list-quote="${esc(ids.join(","))}">${lucide("headset")}Kërko ofertë për këtë listë</button></div>
        <div class="pgrid pgrid--catalog">${ids.map((id) => card(byId[id])).join("")}</div>`
      : `<div class="state"><h2>Lista është bosh ose produktet nuk janë më në dyqan</h2><a class="btn btn--primary" href="#/produktet">Shiko produktet</a></div>`}`;
  }

  /* ================================================================ shporta, porosia, konfirmimi */
  const steps = (n) => `<ol class="steps" aria-label="Hapat e blerjes">${["Shporta", "Të dhënat", "Konfirmimi"].map((t, i) => `<li ${i + 1 === n ? 'aria-current="step"' : ""} class="${i + 1 < n ? "is-done" : ""}">${t}</li>`).join("")}</ol>`;
  const summaryHTML = (t, cta) => `
    <aside class="sum" aria-label="Përmbledhja">
      <h2>Përmbledhja</h2>
      <ul class="sum__lines">${cartBlocks().map((b) => {
        // Një PC nga konfiguruesi = një rresht me numrin e pjesëve; pjesët janë në shportë dhe në porosi.
        if (b.pc) { const n = b.lines[0].qty; return `<li><span>${n} × ${esc(pcs[b.pc]?.name || "PC")}<small class="sum__sku">Konfigurim PC · ${b.lines.length} pjesë</small></span><span class="num">${fmt(b.lines.reduce((s, l) => s + byId[l.id].price * l.qty, 0))}</span></li>`; }
        const l = b.line, p = byId[l.id]; const v = PRODUCTS.includes(p) ? variantOf(p) : "";
        return `<li class="has-pic">${media(p, "", false, "thumb")}<span>${l.qty} × ${esc(p.name)}<small class="sum__sku">${esc(p.id.toUpperCase())}${v ? ` · ${esc(v)}` : ""}</small></span><span class="num">${fmt(p.price * l.qty)}</span></li>`;
      }).join("")}</ul>
      <div id="promoSlot">${promoHTML(t)}</div>
      <dl class="sum__totals" id="sumRows">${sumRows(t)}</dl>
      <p class="sum__vat" id="sumVat">Përfshirë TVSH ${Math.round(S.vatRate * 100)}% (${fmt(t.vat)}).</p>
      ${cta}
    </aside>`;
  const sumRows = (t) => `
        <dt>Nëntotali</dt><dd>${fmt(t.subtotal)}</dd>
        
        ${discountRows(t)}
        <dt>Dërgesa</dt><dd id="sumShip">${t.shipping === 0 ? "Falas" : fmt(t.shipping)}</dd>
        <dt class="grand">Totali</dt><dd class="grand" id="sumTotal">${fmt(t.total)}</dd>
        ${savingsNote(t)}`;
  // Kutia e kodit të zbritjes: shfaqet vetëm kur CMS-i ka të paktën një zbritje me kod.
  const promoHTML = (t) => !window.CMS?.discounts?.some((d) => d.method === "code") ? "" : `
      <div class="promo-box">
        ${t.code
          ? `<p class="promo-box__ok">${svg(ICON.check)}<span>Kodi <b>${esc(t.code)}</b> u aplikua</span><button type="button" class="link-btn" data-promo-remove>Hiq</button></p>`
          : `<label for="promoCode">Kodi i zbritjes</label>
             <div class="promo-box__row"><input id="promoCode" type="text" value="${esc(promo)}" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="promoMsg" ${t.codeError ? 'aria-invalid="true"' : ""} /><button type="button" class="btn btn--ghost" id="promoApply">Apliko</button></div>`}
        <p class="promo-box__msg" id="promoMsg" aria-live="polite">${t.codeError ? esc(t.codeError) : ""}</p>
      </div>`;
  // Rifreskon përmbledhjen pa e rindërtuar formularin e porosisë (fushat dhe zgjedhjet mbeten).
  function refreshSummary() {
    if (view === "cart") { renderCartPage(); return; }
    if (view !== "checkout") return;
    const form = $("#checkoutForm");
    const t = totals(form?.delivery?.value || "standard");
    $("#promoSlot").innerHTML = promoHTML(t);
    $("#sumRows").innerHTML = sumRows(t);
    $("#sumVat").textContent = `Përfshirë TVSH ${Math.round(S.vatRate * 100)}% (${fmt(t.vat)}).`;
  }
  function applyPromo(code) {
    promo = String(code || "").trim().toUpperCase();
    saved.set("promo", promo);
    renderCart();
    refreshSummary();
    const t = totals();
    if (promo) announce(t.code ? `Kodi ${promo} u aplikua` : t.codeError);
    (t.code ? $("[data-promo-remove]") : $("#promoCode"))?.focus();
  }

  function renderCartPage() {
    showView("cart", "Shporta · ITCOM");
    const t = totals();
    const left = S.freeShippingFrom - t.subtotal;
    $("#viewCart").innerHTML = `
      ${steps(1)}
      <h1>Shporta jote</h1>
      <p class="muted page-sub">Kostot dhe të dhënat kryesore në një vend.</p>
      ${cart.length ? `
      <div class="flow">
        <div class="flow__main">
          ${left > 0 ? `<p class="ship-note">Shto edhe <b>${fmt(left)}</b> për dërgesë falas.</p>` : `<p class="ship-note ship-note--ok">Dërgesa jote është falas.</p>`}
          <ul class="cline-list">${cartBlocks().map((b) => {
            if (b.pc) return pcBlock(b, true);
            const l = b.line;
            const p = byId[l.id];
            return `<li class="cline">
              <a href="${productHref(p.id)}" class="cline__img" tabindex="-1" aria-hidden="true">${media(p, "", false, "thumb")}</a>
              <div class="cline__info">
                <h2><a href="${productHref(p.id)}">${esc(p.name)}</a></h2>
                <p class="muted">${esc(shortSpecs(p))}</p>
                <b class="cline__price">${fmt(p.price * l.qty)}</b>
                ${l.qty > 1 ? `<small class="muted">${fmt(p.price)} / copë</small>` : ""}
              </div>
              <div class="cline__ctl">
                <div class="qty" role="group" aria-label="Sasia për ${esc(p.name)}">
                  <button type="button" data-qty="${p.id}" data-d="-1" aria-label="Zvogëlo sasinë">−</button>
                  <span>${l.qty}</span>
                  <button type="button" data-qty="${p.id}" data-d="1" ${l.qty >= p.stock ? "disabled" : ""} aria-label="Rrit sasinë">+</button>
                </div>
                <button type="button" class="link-btn" data-remove="${p.id}">Hiq</button>
              </div>
            </li>`;
          }).join("")}</ul>
          <a class="link-back" href="#/produktet">← Kthehu te produktet</a>
        </div>
        ${summaryHTML(t, `<a class="btn btn--cta btn--block btn--lg" href="#/porosia">Vazhdo te porosia</a>`)}
      </div>
      ${dealsRow("Edhe këto janë në ofertë", cart.map((l) => l.id))}` : `
      <div class="state">
        ${svg(ICON.bag, "icon icon--xl")}
        <h2>Shporta jote është bosh</h2>
        <p class="muted">Shfleto kategoritë ose kërko një model.</p>
        <a class="btn btn--primary" href="#/produktet">Shiko produktet</a>
      </div>
      ${browseHTML()}`}`;
  }

  function renderCheckout() {
    showView("checkout", "Përfundo porosinë · ITCOM");
    const u = Account.user();
    const draft = Object.assign(u ? { name: u.name, email: u.email } : {}, saved.get("checkout", {}));
    const f = (id, label, type = "text", extra = "", cls = "", optional = false) => `
      <label class="field ${cls}" for="co-${id}"><span>${label}${optional ? ' <span class="muted">(opsionale)</span>' : ""}</span>
        <input id="co-${id}" name="${id}" type="${type}" value="${esc(draft[id] || "")}" ${extra} />
        <span class="err" id="co-${id}-err"></span>
      </label>`;
    const t0 = totals();
    $("#viewCheckout").innerHTML = `
      ${steps(2)}
      <h1>Përfundo porosinë</h1>
      <p class="muted page-sub">Vetëm të dhënat që duhen për dërgesën. Pagesa nuk kryhet online.</p>
      <form class="flow" id="checkoutForm" novalidate>
        <div class="flow__main">
          <section class="card-box">
            <div class="card-box__head"><h2>${u ? `Porosit si ${esc(u.name.split(" ")[0])}` : "Vazhdo si vizitor"}</h2>${u ? "" : '<button type="button" class="link-btn" data-account>Hyr në llogari</button>'}</div>
            <p class="muted">Llogaria mbetet opsionale.</p>
            <div class="form-grid">
              ${f("name", "Emri dhe mbiemri", "text", 'autocomplete="name"')}
              ${f("email", "Email-i", "email", 'autocomplete="email"')}
              ${f("phone", "Telefoni", "tel", 'autocomplete="tel" placeholder="+383 4x xxx xxx"')}
              ${f("city", "Qyteti", "text", 'autocomplete="address-level2"')}
              ${f("address", "Rruga dhe numri", "text", 'autocomplete="street-address"', "full")}
              ${f("company", "Kompania", "text", 'autocomplete="organization"', "", true)}
              ${f("zip", "Kodi postar", "text", 'autocomplete="postal-code" inputmode="numeric"', "", true)}
            </div>
          </section>
          <section class="card-box">
            <h2>Pagesa dhe dërgesa</h2>
            <fieldset class="options">
              <legend>Dërgesa</legend>
              <label class="option"><input type="radio" name="delivery" value="standard" checked /><span>Dërgesë standarde<small>Arrin ${deliveryDate(2)}</small></span><b id="dStd"></b></label>
              <label class="option"><input type="radio" name="delivery" value="express" /><span>Dërgesë e shpejtë<small>Arrin ${deliveryDate(1)}</small></span><b id="dExp"></b></label>
              <label class="option"><input type="radio" name="delivery" value="pickup" /><span>Marrje në dyqan<small>Gati për 2 orë</small></span><b>Falas</b></label>
            </fieldset>
            <fieldset class="options">
              <legend>Pagesa</legend>
              ${payMethods().length ? payMethods().map(([k, t, sub], i) => `<label class="option"><input type="radio" name="pay" value="${k}" ${i ? "" : "checked"} /><span>${t}<small>${sub[0].toUpperCase() + sub.slice(1)}</small></span>${k === "card" ? CARD_LOGOS : ""}</label>`).join("") : `<input type="hidden" name="pay" value="confirm" /><p class="options__note">Mënyrën e pagesës e konfirmojmë me telefon kur të kontaktojmë për porosinë. Shfaqim vetëm metodat e konfirmuara.</p>`}
              ${cardOn() || !DEMO ? "" : `<div class="paycard paycard--muted">${CARD_LOGOS}<p>Visa dhe Mastercard aktivizohen me lidhjen e bankës. Të dhënat e kartës nuk kërkohen në këtë faqe.</p></div>`}
              ${S.installments && payMethods().length ? `<label class="option"><input type="radio" name="pay" value="inst" /><span>Me këste mujore<small>Deri në ${S.installments} muaj · kushtet i konfirmon ekipi para dërgesës</small></span></label>` : ""}
            </fieldset>
          </section>
        </div>
        ${summaryHTML(t0, `<button class="btn btn--cta btn--block btn--lg" type="submit" value="site">Dërgo porosinë</button>
          ${S.whatsapp ? `<button class="btn btn--wa btn--block btn--lg" type="submit" value="wa">Porosit me WhatsApp</button>` : ""}
          <p class="sum__note">Pas porosisë të telefonojmë për konfirmim. Asnjë pagesë nuk merret online.</p>
          ${demoNote()}
          <a class="link-back" href="#/shporta">← Kthehu te shporta</a>`)}
      </form>`;

    const form = $("#checkoutForm");
    const delivery = () => form.delivery.value;
    const update = () => {
      $("#sumRows").innerHTML = sumRows(totals(delivery()));
      const base = totals("standard").shipping;
      $("#dStd").textContent = base === 0 ? "Falas" : fmt(base);
      $("#dExp").textContent = fmt(base + S.expressFee);
    };
    update();
    form.addEventListener("change", update);
    form.addEventListener("input", (e) => {
      if (!e.target.name || e.target.type === "radio") return;
      const d = saved.get("checkout", {});
      d[e.target.name] = e.target.value;
      saved.set("checkout", d);
      const field = e.target.closest(".field");
      if (field?.classList.contains("invalid")) { field.classList.remove("invalid"); e.target.removeAttribute("aria-invalid"); }
    });

    const rules = {
      name: (v) => v.trim().length >= 2 || "Shkruaj emrin dhe mbiemrin",
      email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || "Shkruaj një email të vlefshëm, p.sh. emri@kompania.com",
      phone: (v) => v.replace(/\D/g, "").length >= 8 || "Shkruaj një numër telefoni me të paktën 8 shifra",
      city: (v) => v.trim().length >= 2 || "Shkruaj qytetin",
      address: (v) => delivery() === "pickup" || v.trim().length >= 4 || "Shkruaj rrugën dhe numrin",
      zip: (v) => !v.trim() || /^[A-Za-z0-9 -]{3,10}$/.test(v.trim()) || "Kodi postar duket i pasaktë, p.sh. 10000",
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let firstBad = null;
      for (const [name, check] of Object.entries(rules)) {
        const input = form.elements[name];
        const res = check(input.value);
        const field = input.closest(".field");
        field.classList.toggle("invalid", res !== true);
        field.querySelector(".err").textContent = res === true ? "" : res;
        if (res === true) input.removeAttribute("aria-invalid"); else { input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", `co-${name}-err`); }
        if (res !== true && !firstBad) firstBad = input;
      }
      if (firstBad) { firstBad.focus(); announce("Plotëso fushat e shënuara"); return; }
      const t = totals(delivery());
      const fields = Object.fromEntries(["name", "company", "phone", "email", "address", "city", "zip"].map((k) => [k, form.elements[k]?.value.trim() || ""]));
      if (promo && !t.code) { $("#promoCode")?.focus(); announce("Kodi i zbritjes nuk vlen. Hiqeni ose ndryshojeni."); return; }
      if (e.submitter?.value === "wa" && S.whatsapp) {
        // Porosia dërgohet si mesazh WhatsApp te dyqani; shporta mbetet derisa klienti ta konfirmojë.
        const payLabel = { cod: "Pagesë në dorëzim", card: "Me kartelë te korrieri", inst: "Me këste mujore", bank: "Transfertë bankare", confirm: "Pagesa konfirmohet me telefon" }[form.elements.pay.value];
        const delLabel = { standard: "Dërgesë standarde", express: "Dërgesë e shpejtë", pickup: "Marrje në dyqan" }[delivery()];
        const lines = [
          "Përshëndetje ITCOM, dua të porosis:",
          ...cart.map((l) => `• ${l.qty} × ${byId[l.id].name} (${byId[l.id].id.toUpperCase()}) – ${fmt(byId[l.id].price * l.qty)}${l.pc ? ` [${pcName(l)}]` : ""}`),
          ...(t.applied.length ? [`Zbritje: ${t.applied.map((a) => `${a.title}${a.code ? ` (${a.code})` : ""} −${fmt(a.amount)}`).join(", ")}`] : []),
          `Totali: ${fmt(t.total)} (${delLabel}, ${payLabel})`,
          "",
          `Emri: ${fields.name}${fields.company ? ` (${fields.company})` : ""}`,
          `Telefoni: ${fields.phone}`,
          `Email: ${fields.email}`,
          `Adresa: ${fields.address}, ${fields.zip} ${fields.city}`,
        ];
        window.open(`https://wa.me/${S.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
        toast("U hap WhatsApp me porosinë tënde. Dërgoje mesazhin për ta përfunduar.");
        return;
      }
      const number = window.CMS?.saveOrder({ lines: cart.map((l) => ({ product: byId[l.id], qty: l.qty, ...(l.pc ? { pc: pcName(l) } : {}) })), form: fields, totals: t, delivery: delivery(), pay: form.elements.pay.value })
        || "ITC-" + Date.now().toString(36).toUpperCase().slice(-6);
      try { sessionStorage.setItem("itcom:last-order", JSON.stringify({ number, total: t.total, email: fields.email, items: cartBlocks().map((b) => (b.pc ? `${b.lines[0].qty} × ${pcName(b.lines[0])} (konfigurim me ${b.lines.length} pjesë)` : `${b.line.qty} × ${byId[b.line.id].name}`)), delivery: delivery() })); } catch { /* ignore */ }
      cart = [];
      pcs = {};
      promo = "";
      saved.set("promo", "");
      saveCart();
      renderCart();
      refreshCards();
      go(`#/konfirmimi/${encodeURIComponent(number)}`);
    });
  }


  // Pa kanal porosish (CMS → Publikimi) dhe pa WhatsApp, kërkesa ruhet vetëm në këtë shfletues: një rresht i qetë e thotë.
  const demoNote = () => (window.CMS?.hasChannel?.() || S.whatsapp || window.CMS?.source === "local" ? "" :
    `<p class="muted sum__note" data-local>Version prezantues: kërkesa ruhet në këtë shfletues.</p>`);

  /* ================================================================ nga CMS-i: menutë, njoftimet, koleksionet, fushatat, blogu, servisi */
  const MONTHS = ["janar", "shkurt", "mars", "prill", "maj", "qershor", "korrik", "gusht", "shtator", "tetor", "nëntor", "dhjetor"];
  const fmtDay = (iso) => { const d = new Date(iso); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
  // Një lidhje menuje: #builder hap konfiguruesin, #info-… faqet informuese, #business formularin për biznes.
  const menuLink = (it, cls = "") => {
    const h = it.href || "";
    if (h === "#builder") return `<a class="${cls}" href="#builder" data-builder>${esc(it.label)}</a>`;
    if (h === "#business") return `<button type="button" class="${cls}" data-business>${esc(it.label)}</button>`;
    if (h.startsWith("#info-")) return `<button type="button" class="${cls}" data-info="${esc(h.slice(6))}">${esc(it.label)}</button>`;
    if (!h) return `<span class="${cls}">${esc(it.label)}</span>`;
    return `<a class="${cls}" href="${esc(h)}">${esc(it.label)}</a>`;
  };
  // Raundi 07: ikonat sociale të një familjeje me emër të lexueshëm; pa adresë → vetëm ikona, jo lidhje bosh.
  function renderSocial() {
    const el = $("#footerSocial");
    if (!el) return;
    const soc = S.social || {};
    const NAMES = [["instagram", "Instagram"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"]];
    const items = NAMES.filter(([k]) => soc[k] || S.demo);
    el.hidden = !items.length;
    el.innerHTML = items.map(([k, n]) => soc[k]
      ? `<li><a href="${esc(soc[k])}" target="_blank" rel="noopener">${lucide(k)}<span>${n}</span></a></li>`
      : `<li><span class="is-plain">${lucide(k)}<span>${n}</span></span></li>`).join("");
  }
  renderSocial();

  function renderMenus() {
    const m = window.CMS?.menus;
    if (m?.main?.length) $("#navLinks").innerHTML = m.main.map((it) => menuLink(it, "navbar__link")).join("");
    // Në telefon lidhjet e kokës fshihen: i shtojmë edhe te paneli "Kategoritë".
    const main = m?.main?.length ? m.main : [{ label: "Ndërto PC", href: "#builder" }, { label: "Ofertat", href: "#/ofertat" }];
    $("#mega").insertAdjacentHTML("beforeend", `<div class="container mega__links">${main.map((it) => menuLink(it)).join("")}</div>`);
    if (m?.footer?.length) {
      const cols = $$(".footer__grid > div").slice(1);
      cols.forEach((c) => c.remove());
      $(".footer__grid").insertAdjacentHTML("beforeend", m.footer.slice(0, 4).map((col) =>
        `<div><h2>${esc(col.label)}</h2><ul>${col.children.map((it) => `<li>${menuLink(it)}</li>`).join("")}</ul></div>`).join(""));
    }
    footerAccordion();
  }
  // Footer në telefon (Raundi 04, f. 23): grupet e lidhjeve si accordion; në desktop mbeten të hapura.
  function footerAccordion() {
    $$(".footer__grid > div:not(.footer__acc)").forEach((col, i) => {
      const h = col.querySelector("h2");
      const list = col.querySelector("ul");
      if (!h || !list) return;
      list.id ||= `footGrp${i}-${Math.random().toString(36).slice(2, 6)}`;
      h.innerHTML = `<button type="button" class="footer__toggle" aria-controls="${list.id}">${esc(h.textContent)}${svg('<path d="m6 9 6 6 6-6"/>')}</button>`;
      col.classList.add("footer__acc");
    });
    syncFooter();
  }
  function syncFooter() {
    const small = matchMedia("(max-width: 760px)").matches;
    $$(".footer__acc").forEach((col) => col.querySelector(".footer__toggle").setAttribute("aria-expanded", String(!small || col.classList.contains("is-open"))));
  }
  function renderAnnouncements() {
    const list = window.CMS?.announcements || [];
    const bar = $("#announceBar");
    bar.hidden = !list.length;
    bar.innerHTML = list.length ? `<div class="container announce-bar__inner">${list.slice(0, 3).map((a) => (a.href ? menuLink({ label: a.text, href: a.href }) : `<span>${esc(a.text)}</span>`)).join('<span aria-hidden="true">·</span>')}</div>` : "";
  }
  const bannerHTML = (b, cls) => `
    <a class="banner ${cls}" href="${esc(b.href || "#/ofertat")}">
      ${b.image ? `<span class="banner__img"><img src="${esc(b.image)}" alt="" loading="lazy" /></span>` : ""}
      <span class="banner__copy">${b.eyebrow ? `<span class="eyebrow">${esc(b.eyebrow)}</span>` : ""}<b>${esc(b.title)}</b>${b.text ? `<span>${esc(b.text)}</span>` : ""}<span class="banner__cta">${esc(b.cta || "Shiko")}</span></span>
    </a>`;
  const postCard = (p) => `
    <article class="post-card">
      <a class="post-card__img" href="#/blog/${esc(p.slug)}" tabindex="-1" aria-hidden="true">${p.cover ? `<img src="${esc(p.cover)}" alt="" loading="lazy" />` : ""}</a>
      <div class="post-card__body">
        <span class="eyebrow">${esc(p.tag || "Këshilla")} · ${p.minutes} min lexim</span>
        <h3><a href="#/blog/${esc(p.slug)}">${esc(p.title)}</a></h3>
        <p>${esc(p.excerpt)}</p>
      </div>
    </article>`;
  function renderCmsHome() {
    const cols = COLLECTIONS.filter((c) => c.productIds.length);
    $("#colSec").hidden = !cols.length;
    // Koleksionet si hyrje kompakte (Raundi 03, f. 10): ikonë, emri, një rresht; fotot e mëdha mbeten te faqja e koleksionit.
    const COL_ICON = { "per-studente": "laptop", "per-krijues": "monitor", gaming: "cpu", "per-biznes": "pc-case" };
    $("#colTiles").innerHTML = cols.slice(0, 4).map((c) => `<a class="col-chip" href="#/koleksioni/${esc(c.slug)}">
        ${lucide(COL_ICON[c.slug] || "layers")}<span><b>${esc(c.title)}</b>${c.tagline ? `<small>${esc(c.tagline)}</small>` : ""}</span>
      </a>`).join("");
    const hb = (window.CMS?.banners || []).find((b) => b.position === "home-banner");
    $("#homeBanner").hidden = !hb;
    $("#homeBanner").innerHTML = hb ? bannerHTML(hb, "banner--home") : "";
    const posts = window.CMS?.posts || [];
    $("#blogSec").hidden = !posts.length;
    $("#blogPosts").innerHTML = posts.slice(0, 3).map(postCard).join("");
  }


  /* ================================================================ kategoritë: faqja e grupit pa produkte, të gjitha kategoritë */
  function renderOnRequest(g, x) {
    const name = x ? x.name : g.name;
    const builder = x ? x.builder : g.subs.some((y) => y.builder);
    showView("page", `${name} · ITCOM`, `${name} nga ITCOM: na trego çfarë të duhet dhe ekipi të kthen përgjigje me disponueshmëri dhe çmim.`);
    const siblings = g.subs.filter((y) => !x || y !== x);
    $("#viewPage").innerHTML = `
      ${crumbsHTML([["Ballina", "#/"], ["Kategoritë", "#/kategorite"], ...(x ? [[g.name, `#/kategoria/${g.slug}`]] : []), [name]])}
      <section class="onreq">
        <span class="onreq__icon">${lucide(g.icon || "layers")}</span>
        <div>
          <h1 class="page-title">${esc(name)}</h1>
          <p>Produktet e kësaj kategorie ende nuk janë në katalogun online. Na trego modelin ose nevojën dhe ekipi ITCOM të kthen përgjigje me disponueshmëri dhe çmim.</p>
          <div class="onreq__cta">
            <button type="button" class="btn btn--cta" data-request="${esc(x ? x.slug : g.slug)}">Kërko ofertë</button>
            ${builder ? `<a class="btn btn--ghost" href="#builder" data-builder>Zgjidhe në konfiguruesin 3D</a>` : ""}
          </div>
        </div>
      </section>
      ${siblings.length ? `<h2 class="onreq__more">${x ? `Edhe në ${esc(g.name)}` : "Nënkategoritë"}</h2>
      <nav class="subnav subnav--page" aria-label="${esc(g.name)}">${siblings.map((y) => `<a class="subnav__item ${y.count ? "" : "is-empty"}" href="${subHref(y)}">${esc(y.name)}${y.count ? ` <small>${y.count}</small>` : ""}</a>`).join("")}</nav>` : ""}
      <h2 class="onreq__more">Kategoritë me produkte</h2>
      <nav class="subnav subnav--page" aria-label="Kategoritë me produkte">${GROUPS.flatMap((y) => y.subs).filter((y) => y.count).map((y) => `<a class="subnav__item" href="${subHref(y)}">${esc(y.name)} <small>${y.count}</small></a>`).join("")}</nav>`;
  }
  function renderAllCategories() {
    showView("page", "Të gjitha kategoritë · ITCOM", "Laptopë, kompjuterë, komponentë PC, monitorë, periferikë, audio, rrjet, printim, telefona dhe aksesorë.");
    $("#viewPage").innerHTML = `
      ${crumbsHTML([["Ballina", "#/"], ["Kategoritë"]])}
      <h1 class="page-title">Të gjitha kategoritë</h1>
      <p class="muted page-sub">${plural(PRODUCTS.length, "produkt", "produkte")} në ${GROUPS.length} grupe. Çfarë nuk është online, e porosit me kërkesë.</p>
      <div class="allcats">${GROUPS.map((g) => {
        const have = g.subs.filter((x) => x.count), ask = g.subs.filter((x) => !x.count);
        return `
        <section class="allcats__group">
          <div class="allcats__head">
            <h2><a href="#/kategoria/${g.slug}">${lucide(g.icon || "layers")}<span>${esc(g.name)}</span></a></h2>
            ${g.count ? `<a class="home-sec__link" href="#/kategoria/${g.slug}" aria-label="Shiko ${esc(g.name)}">${plural(g.count, "produkt", "produkte")}</a>` : ""}
          </div>
          ${have.length ? `<ul class="ctiles">${have.map(catTile).join("")}</ul>` : ""}
          ${ask.length ? `<p class="allcats__ask"><span>Me kërkesë:</span> ${ask.map((x) => `<a href="${subHref(x)}">${esc(x.name)}</a>`).join("")}</p>` : ""}
        </section>`;
      }).join("")}
      </div>`;
  }

  function notFound(title, back = "#/", label = "Kthehu te ballina") {
    showView("page", `${title} · ITCOM`);
    $("#viewPage").innerHTML = `<div class="state"><h1>${esc(title)}</h1><p class="muted">Faqja mund të jetë hequr ose lidhja është e vjetër.</p><a class="btn btn--primary" href="${back}">${label}</a></div>`;
  }
  const crumbsHTML = (items) => `<nav class="crumbs" aria-label="Navigimi">${items.map(([label, href]) => (href ? `<a href="${href}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`)).join('<span aria-hidden="true">/</span>')}</nav>`;

  // Faqja e një fushate (Marketingu → Ofertat në CMS)
  function renderOffer(slug) {
    const o = (window.CMS?.offers || []).find((x) => x.slug === slug);
    if (!o) return notFound("Oferta nuk u gjet", "#/ofertat", "Shiko ofertat");
    const items = o.productIds.map((id) => byId[id]).filter(Boolean);
    showView("page", `${o.name} · ITCOM`, o.text);
    $("#viewPage").innerHTML = `
      ${crumbsHTML([["Ballina", "#/"], ["Ofertat", "#/ofertat"], [o.name]])}
      <section class="offer-hero">
        <div class="offer-hero__copy">
          ${o.badge ? `<span class="ptag ptag--sale">${esc(o.badge)}</span>` : ""}
          <h1>${esc(o.title)}</h1>
          <p>${esc(o.text)}</p>
          ${o.code ? `<p class="offer-code">Kodi <code>${esc(o.code)}</code> <button type="button" class="link-btn" data-copy="${esc(o.code)}">Kopjo</button></p>` : ""}
          ${o.endsAt ? `<p class="muted">Vlen deri më ${fmtDay(o.endsAt)}.</p>` : ""}
        </div>
        ${o.image ? `<div class="offer-hero__img"><img src="${esc(o.image)}" alt="" /></div>` : ""}
      </section>
      ${items.length ? `<div class="pgrid pgrid--catalog">${items.map((p) => card(p)).join("")}</div>` : ""}`;
  }

  // Blogu: lista dhe artikulli
  function renderBlog() {
    const posts = window.CMS?.posts || [];
    showView("page", "Këshilla para blerjes · ITCOM", "Udhëzues praktikë nga ekipi ITCOM për laptopë, procesorë, kartela grafike dhe ndërtimin e PC‑së.");
    $("#viewPage").innerHTML = `
      ${crumbsHTML([["Ballina", "#/"], ["Këshilla"]])}
      <h1 class="page-title">Këshilla para blerjes</h1>
      <h2 class="sr-only">Artikujt</h2>
      <p class="muted page-sub">Udhëzues të shkurtër nga ekipi ITCOM.</p>
      ${posts.length ? `<div class="post-grid">${posts.map(postCard).join("")}</div>` : `<div class="state"><h2>Ende pa artikuj</h2></div>`}`;
  }
  function renderPost(slug) {
    const posts = window.CMS?.posts || [];
    const p = posts.find((x) => x.slug === slug);
    if (!p) return notFound("Artikulli nuk u gjet", "#/blog", "Të gjitha këshillat");
    showView("page", `${p.title} · ITCOM`, p.excerpt);
    const more = posts.filter((x) => x !== p).slice(0, 2);
    $("#viewPage").innerHTML = `
      ${crumbsHTML([["Ballina", "#/"], ["Këshilla", "#/blog"], [p.title]])}
      <article class="post">
        <header class="post__head">
          <span class="eyebrow">${esc(p.tag || "Këshilla")} · ${p.minutes} min lexim${p.draft ? " · DRAFT" : ""}</span>
          <h1>${esc(p.title)}</h1>
          <p class="post__lead">${esc(p.excerpt)}</p>
          <p class="muted">${esc(p.author)} · ${fmtDay(p.date)}</p>
        </header>
        ${p.cover ? `<div class="post__cover"><img src="${esc(p.cover)}" alt="" /></div>` : ""}
        <div class="post__body prose">${p.html}</div>
      </article>
      ${more.length ? `<section class="home-sec"><div class="home-sec__head"><h2 class="home-sec__title">Lexo edhe</h2></div><div class="post-grid">${more.map(postCard).join("")}</div></section>` : ""}`;
  }

  // Servisi: shërbimet dhe rezervimi i terminit (CMS → Terminet)
  const SVC_ICONS = [[/montim/, "pc-case"], [/diagnostik/, "gauge"], [/pastrim|mirembajtje/, "sparkles"], [/biznes|konsult/, "headset"]];
  function renderServices(pre = "") {
    const list = window.CMS?.services || [];
    showView("page", "Servisi dhe terminet · ITCOM", "Montim PC, diagnostikim, pastrim dhe konsulta për biznese. Rezervo një termin, ekipi të telefonon për ta konfirmuar.");
    if (!list.length) {
      $("#viewPage").innerHTML = `${crumbsHTML([["Ballina", "#/"], ["Servisi"]])}<h1 class="page-title">Servisi</h1><div class="state"><p>Për servis dhe montim na shkruaj dhe të kontaktojmë.</p><button type="button" class="btn btn--primary" data-info="contact">Kontakti</button></div>`;
      return;
    }
    const priceText = (sv) => (sv.price === 0 ? "Falas" : sv.price ? fmt(sv.price) : "Çmimi pas diagnostikimit");
    // Dita e parë e hapur nga nesër (e diela mbyllur); data lokale, jo UTC.
    const first = new Date();
    do first.setDate(first.getDate() + 1); while (first.getDay() === 0);
    const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const tomorrow = ymd(new Date(Date.now() + 86400000));
    const firstOpen = ymd(first);
    const times = [];
    for (let m = 9 * 60; m <= 18 * 60; m += 30) times.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
    $("#viewPage").innerHTML = `
      ${crumbsHTML([["Ballina", "#/"], ["Servisi"]])}
      <h1 class="page-title">Servisi dhe terminet</h1>
      <p class="muted page-sub">${esc(window.CMS?.hours || "")}${window.CMS?.hours ? " · " : ""}Rezervo online; ekipi të telefonon për ta konfirmuar terminin.</p>
      <div class="svc-layout">
        <ul class="svc-cards">${list.map((sv) => `
          <li class="svc-card">
            <span class="svc-card__ic">${lucide(SVC_ICONS.find(([re]) => re.test(fold(sv.name)))?.[1] || "calendar-check")}</span>
            <h2>${esc(sv.name)}</h2>
            <p>${esc(sv.description)}</p>
            <p class="svc-card__meta"><span>${sv.duration} min${sv.onsite ? " · te ti" : " · në dyqan"}</span><b>${priceText(sv)}</b></p>
            <button type="button" class="btn btn--ghost" data-book="${esc(sv.id)}">Rezervo</button>
          </li>`).join("")}
        </ul>
        <div class="svc-more">
          <section class="card-box" aria-labelledby="svcHow">
            <h2 id="svcHow">Si funksionon</h2>
            <ol class="svc-steps">
              <li><b>Zgjidh shërbimin</b><span>Plotëso datën, orën dhe numrin e telefonit.</span></li>
              <li><b>Ekipi të telefonon</b><span>Konfirmojmë terminin dhe çfarë duhet të sjellësh.</span></li>
              <li><b>Sill pajisjen</b><span>Punën e nisim pasi ta dish çmimin.</span></li>
            </ol>
          </section>
          <a class="svc-build" href="#builder">
            <img src="assets/builds/g1440-720.webp" alt="" width="720" height="600" loading="lazy" decoding="async" />
            <span><b>Po ndërton një PC?</b><small>Zgjidh pjesët në 3D dhe shto montimin te porosia.</small></span>${lucide("arrow-right")}
          </a>
        </div>
        <form class="card-box booking" id="bookForm" novalidate>
          <h2>Rezervo një termin</h2>
          <label class="field" for="bk-service">Shërbimi
            <select id="bk-service" name="service">${list.map((sv) => `<option value="${esc(sv.id)}" ${sv.id === pre ? "selected" : ""}>${esc(sv.name)}</option>`).join("")}</select>
          </label>
          <div class="form-grid">
            <label class="field" for="bk-date">Data<input id="bk-date" name="date" type="date" min="${tomorrow}" value="${firstOpen}" /><span class="err" id="bk-date-err"></span></label>
            <label class="field" for="bk-time">Ora<select id="bk-time" name="time">${times.map((t) => `<option ${t === "10:00" ? "selected" : ""}>${t}</option>`).join("")}</select></label>
            <label class="field" for="bk-name">Emri dhe mbiemri<input id="bk-name" name="name" type="text" autocomplete="name" /><span class="err" id="bk-name-err"></span></label>
            <label class="field" for="bk-phone">Telefoni<input id="bk-phone" name="phone" type="tel" autocomplete="tel" placeholder="+383 4x xxx xxx" /><span class="err" id="bk-phone-err"></span></label>
            <label class="field full" for="bk-email"><span>Email-i <span class="muted">(opsionale)</span></span><input id="bk-email" name="email" type="email" autocomplete="email" /><span class="err" id="bk-email-err"></span></label>
            <label class="field full" for="bk-address" id="bkAddressField" hidden>Adresa ku vijmë<input id="bk-address" name="address" type="text" autocomplete="street-address" /><span class="err" id="bk-address-err"></span></label>
            <label class="field full" for="bk-note"><span>Shënim <span class="muted">(opsionale)</span></span><textarea id="bk-note" name="note" rows="3" placeholder="P.sh. modeli i pajisjes dhe çfarë problemi ka"></textarea></label>
          </div>
          <button class="btn btn--cta btn--lg" type="submit">Dërgo kërkesën</button>
          <p class="muted sum__note">Termini është i rezervuar pasi ekipi të telefonon për konfirmim.</p>
          ${demoNote()}
        </form>
      </div>`;
    const form = $("#bookForm");
    const svcOf = () => list.find((x) => x.id === form.service.value);
    const syncAddr = () => { $("#bkAddressField").hidden = !svcOf()?.onsite; };
    syncAddr();
    form.service.addEventListener("change", syncAddr);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const sv = svcOf();
      const v = (k) => form.elements[k].value.trim();
      const day = new Date(`${v("date")}T00:00`);
      const rules = {
        date: () => (!v("date") || isNaN(day) ? "Zgjidh datën" : v("date") < tomorrow ? "Zgjidh një datë nga nesër e tutje" : day.getDay() === 0 ? "Të dielën jemi mbyllur" : true),
        name: () => v("name").length >= 2 || "Shkruaj emrin dhe mbiemrin",
        phone: () => v("phone").replace(/\D/g, "").length >= 8 || "Shkruaj një numër me të paktën 8 shifra",
        email: () => !v("email") || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email")) || "Shkruaj një email të vlefshëm",
        address: () => !sv?.onsite || v("address").length >= 4 || "Shkruaj adresën",
      };
      let bad = null;
      for (const [k, check] of Object.entries(rules)) {
        const res = check();
        const el = form.elements[k];
        el.closest(".field").classList.toggle("invalid", res !== true);
        $(`#bk-${k}-err`).textContent = res === true ? "" : res;
        if (res === true) el.removeAttribute("aria-invalid"); else { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", `bk-${k}-err`); if (!bad) bad = el; }
      }
      if (bad) { bad.focus(); announce("Plotëso fushat e shënuara"); return; }
      const start = new Date(`${v("date")}T${v("time")}:00`);
      const id = window.CMS.saveBooking({ serviceId: sv.id, serviceName: sv.name, duration: sv.duration, onsite: sv.onsite, start: start.toISOString(), name: v("name"), phone: v("phone"), email: v("email"), address: v("address"), note: v("note") });
      if (!id) { toast("Kërkesa nuk u dërgua. Provo përsëri ose na telefono."); return; }
      form.outerHTML = `<div class="card-box booking booking--done" tabindex="-1" id="bookDone">
        <div class="done__icon">${svg(ICON.check)}</div>
        <h2>${demoNote() ? "Kërkesa u regjistrua" : "Kërkesa u dërgua"}</h2>
        <p><b>${esc(sv.name)}</b><br>${fmtDay(start.toISOString())}, ora ${v("time")}</p>
        ${demoNote() || `<p class="muted">Të telefonojmë në ${esc(v("phone"))} për ta konfirmuar terminin.</p>`}
        <a class="btn btn--primary" href="#/">Kthehu te dyqani</a>
      </div>`;
      $("#bookDone").focus();
      announce("Kërkesa për termin u dërgua");
    });
  }

  function renderDone(number) {
    let o = null;
    try { o = JSON.parse(sessionStorage.getItem("itcom:last-order") || "null"); } catch { /* ignore */ }
    // Pa kanal porosish kërkesa nuk i arrin askujt: e themi qartë, në vend të një konfirmimi të rremë.
    const note = demoNote();
    const title = note ? "Porosia u regjistrua" : "Porosia u pranua";
    showView("done", `${title} · ITCOM`);
    $("#viewDone").innerHTML = `
      ${steps(3)}
      <div class="done">
        <div class="done__icon">${svg(ICON.check)}</div>
        <h1>${title}</h1>
        <p class="muted">Numri i porosisë</p>
        <code class="done__no">${esc(number || o?.number || "")}</code>
        ${o ? `<ul class="done__items">${o.items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul><p>Totali <b>${fmt(o.total)}</b>${o.delivery === "pickup" ? " · marrje në dyqan" : ""}.</p>` : ""}
        ${note}
        <ol class="done__next">
          <li>Të telefonojmë brenda ditës së punës për ta konfirmuar porosinë.</li>
          <li>${o?.delivery === "pickup" ? "Të lajmërojmë kur porosia të jetë gati në dyqan." : "Korrieri të telefonon para se të vijë te adresa jote."}</li>
          <li>${payLine()}</li>
        </ol>
        <a class="btn btn--primary btn--lg" href="#/">Vazhdo blerjen</a>
      </div>`;
  }

  /* ================================================================ njoftimet */
  let toastTimer;
  function toast(html, action) {
    const el = $("#toast");
    el.innerHTML = `<span>${html}</span>` + (action ? `<button type="button">${action.label}</button>` : "");
    if (action) el.querySelector("button").onclick = () => { el.classList.remove("show"); action.fn(); };
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 4000);
  }
  function bump(sel) { const el = $(sel); el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }

  /* ================================================================ llogaria */
  // Llogaritë ruhen në këtë shfletues (pa server). Fjalëkalimi ruhet vetëm si hash SHA‑256.
  const Account = (() => {
    let users = saved.get("users", {});
    let session = saved.get("session", null);
    let after = null;
    const persist = () => { saved.set("users", users); saved.set("session", session); renderAccountBtn(); };
    async function hash(email, pw) {
      const data = `${email.toLowerCase()}|${pw}`;
      try {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
        return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
      } catch { let h = 0; for (const ch of data) h = (h * 31 + ch.charCodeAt(0)) | 0; return "x" + h; }
    }
    const user = () => (session && users[session]) || null;
    return {
      user,
      builds: () => user()?.builds || [],
      async register(name, email, pw) {
        email = email.trim().toLowerCase();
        if (name.trim().length < 2) return "Shkruaj emrin tënd.";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Shkruaj një email të vlefshëm, p.sh. emri@shembull.com.";
        if (pw.length < 6) return "Fjalëkalimi duhet të ketë të paktën 6 karaktere.";
        if (users[email]) return "Ky email ka tashmë llogari. Hyr me të.";
        users[email] = { name: name.trim(), email, hash: await hash(email, pw), builds: [], created: Date.now() };
        session = email; persist(); return null;
      },
      async login(email, pw) {
        email = email.trim().toLowerCase();
        const u = users[email];
        if (!u || u.hash !== (await hash(email, pw))) return "Email‑i ose fjalëkalimi nuk është i saktë.";
        session = email; persist(); return null;
      },
      logout() { session = null; persist(); },
      saveBuild(b) { const u = user(); if (!u) return false; u.builds = [b, ...(u.builds || [])].slice(0, 20); persist(); return true; },
      deleteBuild(id) { const u = user(); if (!u) return; u.builds = (u.builds || []).filter((b) => b.id !== id); persist(); },
      require(msg, cb) { if (user()) cb(); else { after = cb; openAccount(msg); } },
      takeAfter() { const f = after; after = null; return f; },
    };
  })();

  function renderAccountBtn() {
    const u = Account.user();
    const lbl = $("#accountLabel");
    if (lbl) lbl.innerHTML = u ? `<small>Përshëndetje,</small><b>${esc(u.name.split(" ")[0])}</b>` : `<small>Llogaria</small><b>Hyr</b>`;
  }

  function openAccount(msg = "") {
    const u = Account.user();
    if (u) {
      const builds = Account.builds();
      openModal(`
        <div class="acct">
          <div class="acct__head"><span class="acct__avatar">${esc(u.name.charAt(0).toUpperCase())}</span><div><h2>${esc(u.name)}</h2><span class="muted">${esc(u.email)}</span></div><button type="button" class="btn btn--ghost" id="acctLogout">Dil</button></div>
          <div class="acct__section"><h3>Konfigurimet e mia të PC‑së</h3><button type="button" class="btn btn--cta" data-builder>${svg('<path d="M12 5v14M5 12h14"/>')}Ndërto PC të re</button></div>
          ${builds.length ? `<div class="acct__builds">${builds.map((b) => `
            <article class="bcard">
              <div class="bcard__img">${b.thumb ? `<img src="${b.thumb}" alt="" />` : svg('<rect x="6" y="2" width="12" height="20" rx="2"/>', "icon icon--xl")}</div>
              <div class="bcard__body"><b>${esc(b.name)}</b><small>${new Date(b.date).toLocaleDateString(S.locale)} · ${Object.keys(b.parts).length} pjesë</small>
                <ul>${Object.values(b.parts).slice(0, 4).map((id) => byId[id] ? `<li>${esc(byId[id].name)}</li>` : "").join("")}</ul>
                <span class="price">${fmt(b.total)}</span></div>
              <div class="bcard__actions">
                <button type="button" class="btn btn--primary" data-build-open="${b.id}">Hap në ndërtues</button>
                <button type="button" class="btn btn--cta" data-build-cart="${b.id}">${svg(ICON.cart)}Shto në shportë</button>
                <button type="button" class="link-btn" data-build-del="${b.id}">Fshi</button>
              </div>
            </article>`).join("")}</div>`
            : `<div class="empty">${svg('<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M9 6h6M9 9h6"/>', "icon icon--xl")}<h3>Ende nuk ke konfigurime të ruajtura</h3><p class="muted">Ndërto PC‑në tënde në 3D dhe ruaje këtu për më vonë.</p></div>`}
          <p class="acct__note muted">Të dhënat e llogarisë ruhen vetëm në këtë shfletues.</p>
        </div>`, "modal--account");
      $("#acctLogout").onclick = () => { Account.logout(); closeModal(); toast("Dolët nga llogaria."); };
      return;
    }
    const form = (mode) => `
      <form class="auth__form" data-mode="${mode}" novalidate>
        ${mode === "register" ? `<label class="field" for="auName">Emri dhe mbiemri<input id="auName" type="text" autocomplete="name" /></label>` : ""}
        <label class="field" for="auEmail">Email‑i<input id="auEmail" type="email" autocomplete="email" /></label>
        <label class="field" for="auPw">Fjalëkalimi<input id="auPw" type="password" autocomplete="${mode === "register" ? "new-password" : "current-password"}" /></label>
        <p class="auth__err" id="auErr" role="alert"></p>
        <button class="btn btn--cta btn--block btn--lg" type="submit">${mode === "register" ? "Krijo llogarinë" : "Hyr"}</button>
      </form>`;
    const show = (mode) => {
      openModal(`
        <div class="auth">
          <h2>${mode === "register" ? "Krijo llogari" : "Hyr në llogari"}</h2>
          ${msg ? `<p class="auth__msg">${esc(msg)}</p>` : ""}
          <div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="${mode === "login"}" data-auth="login">Hyr</button><button type="button" role="tab" aria-selected="${mode === "register"}" data-auth="register">Krijo llogari</button></div>
          ${form(mode)}
          <p class="muted acct__note">Me llogari i ruan konfigurimet e PC‑së dhe e plotëson porosinë më shpejt. Llogaria ruhet vetëm në këtë shfletues.</p>
        </div>`, "modal--info");
      $$("[data-auth]", modal).forEach((b) => b.addEventListener("click", () => show(b.dataset.auth)));
      const f = $(".auth__form", modal);
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const err = mode === "register" ? await Account.register($("#auName").value, $("#auEmail").value, $("#auPw").value) : await Account.login($("#auEmail").value, $("#auPw").value);
        if (err) { $("#auErr").textContent = err; return; }
        closeModal();
        toast(`Mirë se erdhët, <b>${esc(Account.user().name.split(" ")[0])}</b>!`);
        Account.takeAfter()?.();
      });
      (mode === "register" ? $("#auName") : $("#auEmail")).focus();
    };
    show("login");
  }

  // API për ndërtuesin e PC‑së (js/builder.js)
  window.ITCOM = Object.assign(window.ITCOM || {}, {
    $, $$, fmt, fmt0, esc, svg, ICON, byId, media, imgSrc, brandMark, saved, toast,
    openModal, closeModal, openCart, addToCart, addPc, openAccount, openRequest,
    account: Account,
  });

  /* ================================================================ ngjarjet */
  document.addEventListener("click", (e) => {
    if (e.target.closest("#promoApply")) { applyPromo($("#promoCode").value); return; }
    if (e.target.closest("[data-help]")) {
      openRequest({ title: "Na trego çfarë të duhet", intro: "Shkruaj si do ta përdorësh pajisjen dhe buxhetin e përafërt. Ekipi ITCOM të sugjeron zgjedhjen, zakonisht brenda ditës së punës.", type: "contact", tags: ["ndihme-zgjedhje"] });
      return;
    }
    if (e.target.closest("[data-wish-quote]")) { wishQuote([...wish].filter((id) => PRODUCTS.some((p) => p.id === id))); return; }
    if (e.target.closest("[data-wish-share]")) { wishShare([...wish].filter((id) => PRODUCTS.some((p) => p.id === id))); return; }
    const ls = e.target.closest("[data-list-save]");
    if (ls) { ls.dataset.listSave.split(",").forEach((id) => wish.add(id)); saved.set("wish", [...wish]); renderWishCount(); refreshCards(); toast("Produktet u ruajtën te lista jote"); return; }
    const lq = e.target.closest("[data-list-quote]");
    if (lq) { wishQuote(lq.dataset.listQuote.split(",")); return; }
    const dym = e.target.closest("[data-dym]");
    if (dym) { applySearch(dym.dataset.dym); return; }
    const notifyBtn = e.target.closest("[data-notify]");
    if (notifyBtn) { const p = byId[notifyBtn.dataset.notify]; if (p) { closeModal(); openNotify(p); } return; }
    const quoteBtn = e.target.closest("[data-quote]");
    if (quoteBtn) {
      const p = byId[quoteBtn.dataset.quote];
      if (!p) return;
      closeModal();
      openForm({
        title: "Kërko ofertë",
        intro: `${productSummary(p)}Ekipi ITCOM të kthen përgjigje me çmimin, disponueshmërinë dhe afatin, zakonisht brenda ditës së punës.`,
        submit: "Dërgo kërkesën",
        fields: [
          { id: "name", label: "Emri", value: me()?.name, attrs: 'autocomplete="name"' },
          { id: "phone", label: "Telefoni", type: "tel", attrs: 'autocomplete="tel"' },
          { id: "email", label: "Email-i", type: "email", optional: true, value: me()?.email, attrs: 'autocomplete="email"' },
          { id: "qty", label: "Sasia", type: "number", value: "1", attrs: 'min="1" inputmode="numeric"' },
          { id: "message", label: "Shënim", type: "textarea", full: true, optional: true },
        ],
        onSubmit: (v) => {
          const ok = window.CMS?.saveInquiry({ type: "quote", name: v.name, phone: v.phone, email: v.email, productId: p.id, message: `Kërkesë për ofertë: ${v.qty || 1} × ${p.name} (${p.id.toUpperCase()})${variantOf(p) ? `, varianti ${variantOf(p)}` : ""}${v.message ? `\n${v.message}` : ""}`, tags: ["oferte-produkti"] });
          closeModal();
          toast(ok ? "Faleminderit! Kërkesa për ofertë u dërgua." : "Kërkesa nuk u dërgua. Provo përsëri.");
        },
      });
      return;
    }
    const ex = e.target.closest("[data-explore]");
    if (ex) { explore.tab = ex.dataset.explore; renderExplore(true); return; }
    if (e.target.closest("#exploreMore")) {
      const b = $("#exploreMore");
      if (b.disabled) return;
      b.disabled = true;
      b.textContent = "Duke ngarkuar…";
      const before = $("#explore").children.length;
      requestAnimationFrame(() => {
        try {
          explore.shown += exploreStep();
          renderExplore();
          $("#explore").children[before]?.querySelector(".pcard__title a")?.focus({ preventScroll: true });
          announce($("#exploreCount").textContent);
        } catch (err) {
          console.error(err);
          b.disabled = false;
          b.textContent = "Provo përsëri";
        }
      });
      return;
    }
    const req = e.target.closest("[data-request]");
    if (req) {
      const hit = groupBySlug(req.dataset.request) || subBySlug(req.dataset.request)?.x;
      openRequest({ title: `Kërko ofertë: ${hit?.name || "produkt"}`, intro: "Shkruaj modelin, sasinë ose përdorimin. Ekipi ITCOM të kthen përgjigje me disponueshmëri dhe çmim.", message: "", tags: ["kategori", req.dataset.request] });
      return;
    }
    const askCol = e.target.closest("[data-ask-col]");
    if (askCol) {
      const c = colBySlug(askCol.dataset.askCol);
      openRequest({ title: "Pyet ekipin", intro: `Koleksioni ${esc(c?.title || "")}: trego si do ta përdorësh pajisjen dhe buxhetin.`, type: "contact", message: "Do ta përdor për: ", tags: ["koleksion", askCol.dataset.askCol] });
      return;
    }
    const book = e.target.closest("[data-book]");
    if (book) { const sel = $("#bk-service"); if (sel) { sel.value = book.dataset.book; sel.dispatchEvent(new Event("change")); $("#bookForm").scrollIntoView({ behavior: "smooth", block: "start" }); $("#bk-date").focus({ preventScroll: true }); } return; }
    const copy = e.target.closest("[data-copy]");
    if (copy) { navigator.clipboard?.writeText(copy.dataset.copy).then(() => toast(`U kopjua kodi <b>${esc(copy.dataset.copy)}</b>`), () => {}); return; }
    if (e.target.closest("[data-promo-remove]")) { applyPromo(""); return; }
    const t = e.target.closest("[data-add],[data-open],[data-wish],[data-cmp],[data-qty],[data-remove],[data-cat],[data-chip],[data-page],[data-brand],[data-mega],[data-slide],[data-uncmp],[data-sgall],[data-sgcat],[data-close],[data-close-modal],[data-info],[data-slide-dir],[data-builder],[data-business],[data-ask],[data-account],[data-build-open],[data-build-cart],[data-build-del],[data-pcqty],[data-pcremove],[data-pcopen]");
    if (!e.target.closest(".search")) hideSuggest();
    if (!e.target.closest("#mega, #megaBtn, #menuBtnM")) toggleMega(false);
    if (!t) return;
    const d = t.dataset;
    if (d.add) addToCart(d.add);
    else if (d.wish) toggleWish(d.wish);
    else if (d.cmp) toggleCompare(d.cmp);
    else if (d.open) go(productHref(d.open));
    else if (d.pcqty) setPcQty(d.pcqty, (cart.find((l) => l.pc === d.pcqty)?.qty || 0) + Number(d.d));
    else if (d.pcremove) removePc(d.pcremove);
    else if (d.pcopen) { const m = pcs[d.pcopen]; if (m) { closeCart(); window.ITCOM.openBuilder?.({ parts: { ...m.parts }, color: m.color, rgb: m.rgb, assembly: m.assembly }); } }
    else if (d.qty) setQty(d.qty, (cart.find((l) => l.id === d.qty && !l.pc)?.qty || 0) + Number(d.d));
    else if (d.remove) removeLine(d.remove);
    else if (d.uncmp) { compare = compare.filter((x) => x !== d.uncmp); saveCompare(); if ("reopen" in d) compare.length >= 2 ? openCompare() : closeModal(); }
    else if (d.cat) { closeModal(); toggleMega(false); resetFilters(d.cat); go(`#/kategoria/${catSlug(d.cat)}`); }
    else if (d.mega) { const [c, k, v] = d.mega.split("|"); toggleMega(false); resetFilters(c); state.f[k] = new Set([v]); go(`#/kategoria/${catSlug(c)}`); }
    else if (d.brand) { closeModal(); resetFilters(); state.brands.add(d.brand); go("#/produktet"); }
    else if (d.chip) { if (d.chip === "all") { const q = state.q; resetFilters(state.cat); state.q = q; render(); } else removeFilter(d.chip); }
    else if (d.page) {
      // Shtojmë produktet poshtë pa e çuar vizitorin në fillim; fokusi kalon te i pari i ri.
      const before = $("#grid").children.length;
      state.page = Number(d.page);
      renderResults();
      $("#grid").children[before]?.querySelector(".pcard__title a")?.focus({ preventScroll: true });
      announce($("#pager p")?.textContent || "");
    }
    else if (d.slide) { goSlide(Number(d.slide)); autoSlide(); }
    else if ("sgall" in d) applySearch($("#search").value);
    else if (d.sgcat) applySearch($("#search").value, d.sgcat);
    else if (d.info) openInfo(d.info);
    else if ("builder" in d) { e.preventDefault(); closeModal(); toggleMega(false); window.ITCOM.openBuilder?.(d.part ? { part: d.part } : undefined); }
    else if ("business" in d) openBusiness();
    else if (d.ask) openAsk(d.ask);
    else if ("account" in d) openAccount();
    else if (d.buildOpen) { const b = Account.builds().find((x) => x.id === d.buildOpen); if (b) window.ITCOM.openBuilder?.(b); }
    else if (d.buildCart) { const b = Account.builds().find((x) => x.id === d.buildCart); if (b) { let n = 0; for (const id of [...Object.values(b.parts), ...(b.assembly ? ["srv-assembly"] : [])]) if (addToCart(id, 1, true)) n++; closeModal(); toast(`U shtuan ${n} artikuj nga “${esc(b.name)}”`, { label: "Shiko shportën", fn: () => go("#/shporta") }); } }
    else if (d.buildDel) { Account.deleteBuild(d.buildDel); openAccount(); }
    else if (d.slideDir) { goSlide(slide + Number(d.slideDir)); autoSlide(); }
    else if ("close" in d) closeCart();
    else if ("closeModal" in d) closeModal();
  });

  // Filtrat e shpejtë, pllakat, pamja rrjetë/listë, "Shikuar së fundi"
  document.addEventListener("click", (e) => {
    const q = e.target.closest("[data-quick]");
    if (q) { const k = q.dataset.quick; state[k] = !state[k]; state.page = 1; render(); $(`[data-quick="${k}"]`)?.focus(); return; }
    const t = e.target.closest("[data-tile]");
    if (t) {
      const v = t.dataset.tile;
      const cur = state.f.type || new Set();
      state.f.type = cur.size === 1 && cur.has(v) ? new Set() : new Set([v]);
      state.page = 1; render(); $(`[data-tile="${CSS.escape(v)}"]`)?.focus(); return;
    }
    const m = e.target.closest("[data-view-mode]");
    if (m) { const settle = Motion?.before($("#grid")); viewPref = m.dataset.viewMode; saved.set("viewMode", viewPref); renderQuick(); settle?.(); announce(viewPref === "list" ? "Pamja listë" : "Pamja rrjetë"); return; }
    if (e.target.closest("[data-recent-clear]")) { recent = []; saved.set("recent", recent); $$(".recent").forEach((x) => { x.hidden = true; }); }
  });

  // Filtrat
  const host = $("#facetHost");
  host.addEventListener("change", (e) => {
    const fk = e.target.dataset.fk;
    if (!fk) return;
    const on = e.target.checked;
    if (fk.startsWith("cat:")) return setCat(on ? fk.slice(4) : "All");
    if (fk.startsWith("brand:")) { const b = fk.slice(6); on ? state.brands.add(b) : state.brands.delete(b); }
    else if (fk.startsWith("f:")) {
      const [, k, ...rest] = fk.split(":");
      const v = rest.join(":");
      (state.f[k] ||= new Set());
      on ? state.f[k].add(v) : state.f[k].delete(v);
    }
    else state[fk] = on;
    state.page = 1;
    render();
  });
  host.addEventListener("click", (e) => {
    const more = e.target.closest("[data-more]");
    if (more) { const id = more.dataset.more; expandedFacets.has(id) ? expandedFacets.delete(id) : expandedFacets.add(id); renderFacets(); return; }
    const pre = e.target.closest("[data-preset]");
    if (pre) {
      const [a, b] = pre.dataset.preset.split("-").map(Number);
      const same = state.min === a && state.max === b;
      state.min = same ? 0 : a;
      state.max = same ? catMax(state.cat) : b;
      state.page = 1;
      render();
    }
  });
  host.addEventListener("toggle", (e) => {
    const fid = e.target.dataset?.fid;
    if (!fid) return;
    e.target.open ? closedFacets.delete(fid) : closedFacets.add(fid);
    saved.set("closedFacets", [...closedFacets]);
  }, true);
  host.addEventListener("input", (e) => {
    if ("bsearch" in e.target.dataset) {
      const q = e.target.value.trim().toLowerCase();
      $$('[data-fid="brand"] .check', host).forEach((l) => {
        const cb = l.querySelector("input");
        l.hidden = q ? !l.dataset.label.includes(q) : Number(l.dataset.rank) >= 8 && !expandedFacets.has("brand") && !cb.checked;
      });
      return;
    }
    if (e.target.id === "rmin" || e.target.id === "rmax") {
      let lo = Number($("#rmin").value), hi = Number($("#rmax").value);
      if (lo > hi) { if (e.target.id === "rmin") lo = hi; else hi = lo; e.target.value = e.target.id === "rmin" ? lo : hi; }
      state.min = lo; state.max = hi; state.page = 1;
      $("#pmin").value = lo; $("#pmax").value = hi;
      syncDual();
      renderResults();
    }
  });
  host.addEventListener("change", (e) => {
    const id = e.target.id;
    if (id === "rmin" || id === "rmax") { renderFacets(); return; }
    if (id === "pmin" || id === "pmax") {
      const max = catMax(state.cat);
      let lo = Math.max(0, Math.round(Number($("#pmin").value) || 0));
      let hi = Math.min(max, Math.round(Number($("#pmax").value) || max));
      if (lo > hi) [lo, hi] = [hi, lo];
      state.min = lo; state.max = hi; state.page = 1;
      render();
    }
  });

  $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; state.page = 1; renderResults(); });
  const clearFilters = () => { const q = state.q; resetFilters(state.cat); state.q = q; $("#search").value = q; render(); };
  $("#resetFilters").addEventListener("click", clearFilters);
  $("#emptyReset").addEventListener("click", clearFilters);
  $("#retryResults").addEventListener("click", render);
  $("#openFilters").addEventListener("click", openFilters);
  $("#closeFilters").addEventListener("click", closeFilters);
  $("#applyFilters").addEventListener("click", () => { closeFilters(); $("#viewCatalog").scrollIntoView({ block: "start" }); });
  $("#cartBtn").addEventListener("click", openCart);
  $("#wishlistBtn").addEventListener("click", openWishlist);
  $("#accountBtn").addEventListener("click", () => openAccount());
  $("#compareBtn").addEventListener("click", () => openCompare());
  $("#cmpOpen").addEventListener("click", () => openCompare());
  $("#cmpClear").addEventListener("click", () => { compare = []; saveCompare(); });
  $("#checkoutBtn").addEventListener("click", () => go("#/porosia"));
  $("#cartPageBtn").addEventListener("click", () => go("#/shporta"));
  // Klik me tastierë (Enter/Hapësirë) e çon fokusin brenda menusë; Escape e mbyll dhe e kthen te butoni.
  $("#megaBtn").addEventListener("click", (e) => toggleMega(undefined, e.detail === 0));
  $("#mega").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); toggleMega(false, true); } });
  overlay.addEventListener("click", () => { closeCart(); closeFilters(); });
  modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });

  // Kutia e kërkimit
  const search = $("#search");
  let sgTimer;
  search.addEventListener("input", () => { clearTimeout(sgTimer); sgTimer = setTimeout(renderSuggest, 80); });
  search.addEventListener("focus", renderSuggest);
  search.addEventListener("click", () => { if ($("#suggest").hidden) renderSuggest(); });
  // Me Tab jashtë kutisë së kërkimit propozimet mbyllen.
  search.closest(".search").addEventListener("focusout", (e) => { if (e.relatedTarget && !e.relatedTarget.closest(".search")) hideSuggest(); });
  search.addEventListener("keydown", (e) => {
    const items = $$("#suggest .sg-item, #suggest .suggest__all");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if ($("#suggest").hidden || !items.length) return;
      e.preventDefault();
      sgActive = (sgActive + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items.forEach((it, i) => it.classList.toggle("is-active", i === sgActive));
      items[sgActive].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (sgActive >= 0 && items[sgActive]) items[sgActive].click();
      else applySearch(search.value, $("#searchCat").value);
    } else if (e.key === "Escape") { hideSuggest(); }
  });
  $("#searchBtn").addEventListener("click", () => applySearch(search.value, $("#searchCat").value));

  // Sllajderi: ndalon kur miu është sipër; rrëshqitje me gisht
  const slider = $("#slider");
  $("#slidePause").addEventListener("click", () => { slidePaused = !slidePaused; syncPause(); });
  syncPause();
  // Hover ose fokus e ndal lëvizjen për lexim; pas largimit progresi vazhdon nga aty ku mbeti.
  slider.addEventListener("mouseenter", () => { hoverHold = true; slider.classList.add("is-paused"); });
  slider.addEventListener("mouseleave", () => { hoverHold = false; slider.classList.remove("is-paused"); });
  slider.addEventListener("focusin", () => { focusHold = true; });
  slider.addEventListener("focusout", (e) => { if (!slider.contains(e.relatedTarget)) focusHold = false; });
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { slideSeen = es[es.length - 1].isIntersecting; slider.classList.toggle("is-off", !slideSeen); }).observe(slider);
  requestAnimationFrame(slideTick);
  // Shiriti i kategorive
  const strip = $("#catStrip");
  strip.addEventListener("scroll", syncStrip, { passive: true });
  window.addEventListener("resize", () => syncStrip());
  $("#stripPrev").addEventListener("click", () => strip.scrollBy({ left: -strip.clientWidth * 0.85, behavior: reducedMotion() ? "auto" : "smooth" }));
  $("#stripNext").addEventListener("click", () => strip.scrollBy({ left: strip.clientWidth * 0.85, behavior: reducedMotion() ? "auto" : "smooth" }));
  // Raundi 07: tërheqje me mouse (prek dhe trackpad e kanë vetë); klikimi pas tërheqjes nuk hap kategorinë.
  (function dragScroll(el) {
    let x0 = 0, s0 = 0, down = false, moved = false;
    el.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.button !== 0) return; down = true; moved = false; x0 = e.clientX; s0 = el.scrollLeft; });
    el.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 6) { moved = true; el.classList.add("is-dragging"); try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
      if (moved) el.scrollLeft = s0 - dx;
    });
    const end = () => { down = false; el.classList.remove("is-dragging"); };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    el.addEventListener("dragstart", (e) => e.preventDefault());
  })(strip);

  // Telefoni (Raundi 04, f. 23): navigimi i poshtëm vetëm në ballinë dhe katalog; numrat ndjekin shportën dhe të ruajturat.
  const mirror = (from, to) => { const a = $(from), b = $(to); if (!a || !b) return; const sync = () => { b.textContent = a.textContent; b.hidden = a.hidden; }; sync(); new MutationObserver(sync).observe(a, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] }); };
  mirror("#cartCount", "#bnavCart");
  mirror("#wishCount", "#bnavWish");
  $("#bnavWishBtn").addEventListener("click", openWishlist);
  $("#menuBtnM").addEventListener("click", () => { const on = $("#megaBtn").getAttribute("aria-expanded") !== "true"; toggleMega(on, on); });
  // Header kompakt gjatë scroll-it në telefon: mbetet vetëm kërkimi (rreth 64 px); kthehet i plotë afër fillimit.
  let compact = false;
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    const next = compact ? y > 60 : y > 180;
    if (next !== compact) {
      compact = next;
      // Sa duhet të ngjitet header-i që të mbetet vetëm kërkimi: nga maja e header-it te fusha e kërkimit (pa ndryshuar faqen).
      if (compact) document.documentElement.style.setProperty("--hdr-shift", `${Math.max(0, Math.round($(".search").getBoundingClientRect().top - $(".header").getBoundingClientRect().top - 8))}px`);
      document.body.classList.toggle("hdr-compact", compact);
    }
  }, { passive: true });
  // Footer: grupet e lidhjeve bëhen accordion në telefon.
  const smallScreen = matchMedia("(max-width: 760px)");
  footerAccordion();
  smallScreen.addEventListener?.("change", () => { syncFooter(); renderQuick(); });
  matchMedia("(max-width: 479.98px)").addEventListener?.("change", () => { if (!viewPref) renderQuick(); }); // jo në çdo "resize": shiriti i adresës në telefon e shkakton gjatë rrëshqitjes
  $(".footer").addEventListener("click", (e) => {
    const b = e.target.closest(".footer__toggle");
    if (!b || !smallScreen.matches) return;
    b.closest(".footer__acc").classList.toggle("is-open");
    syncFooter();
  });

  // Hot Deals: butonat e mëparshme/tjetra lëvizin një kartë; pa animacion me reduced-motion.
  const hotTrack = $("#hotDeals");
  const hotStep = () => (hotTrack.querySelector(".dcard")?.getBoundingClientRect().width || 300) + 12;
  $("#hotPrev").addEventListener("click", () => hotTrack.scrollBy({ left: -hotStep(), behavior: reducedMotion() ? "auto" : "smooth" }));
  $("#hotNext").addEventListener("click", () => hotTrack.scrollBy({ left: hotStep(), behavior: reducedMotion() ? "auto" : "smooth" }));
  hotTrack.addEventListener("scroll", () => syncHot(), { passive: true });
  window.addEventListener("resize", () => syncHot());

  // Brezi i markave: pauzë me buton (ruhet), në hover/fokus me CSS; jashtë ekranit animacioni ndalet.
  const band = $("#brandBand");
  const setBandPaused = (on) => {
    band.classList.toggle("is-paused", on);
    $("#brandPause").setAttribute("aria-pressed", String(on));
    $("#brandPause").textContent = on ? "Vazhdo lëvizjen" : "Pauzo lëvizjen";
  };
  setBandPaused(saved.get("brandPaused", false));
  $("#brandPause").addEventListener("click", () => { const on = !band.classList.contains("is-paused"); setBandPaused(on); saved.set("brandPaused", on); });
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => es.forEach((e) => band.classList.toggle("is-off", !e.isIntersecting))).observe(band);
  band.addEventListener("focusin", (e) => { if (e.target.closest(".bb__item")) band.classList.add("is-manual"); });
  band.addEventListener("focusout", (e) => { if (!band.contains(e.relatedTarget)) band.classList.remove("is-manual"); });
  let sx = null, swiped = false;
  slider.addEventListener("pointerdown", (e) => { sx = e.clientX; swiped = false; });
  slider.addEventListener("pointerup", (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 50) { swiped = true; goSlide(slide + (dx < 0 ? 1 : -1)); autoSlide(); }
  });
  // Rrëshqitja nuk duhet të llogaritet edhe si klik mbi produkt.
  slider.addEventListener("click", (e) => { if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; } }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.id === "promoCode") { e.preventDefault(); applyPromo(e.target.value); return; }
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    if (e.key === "/" && !typing && !modal.open) { e.preventDefault(); search.focus(); }
    if (e.key === "Escape") { closeCart(); closeFilters(); toggleMega(false); hideSuggest(); }
    if (e.key === "Escape" && document.activeElement?.closest("#slider")) { slidePaused = true; syncPause(); }
  });

  /* ================================================================ nisja */
  renderHero();
  autoSlide();
  renderHome();
  renderCmsHome();
  renderMenus();
  renderAnnouncements();
  renderMega();
  renderCart();
  renderWishCount();
  renderAccountBtn();
  renderTray();

  // Të dhëna të strukturuara për motorët e kërkimit (Google).
  try {
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "ItemList",
      itemListElement: PRODUCTS.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Product", name: p.name, sku: p.id.toUpperCase(), brand: { "@type": "Brand", name: p.brand },
          description: p.desc, category: p.cat, url: `${S.siteUrl}p/${p.id}/`, image: new URL(imgSrc(p), S.siteUrl).href,
          ...(isQuote(p) ? {} : { offers: { "@type": "Offer", price: p.price.toFixed(2), priceCurrency: S.currency, availability: p.stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } }),
        },
      })),
    });
    document.head.appendChild(ld);
  } catch { /* ignore */ }

  // Lidhje e drejtpërdrejtë: #/p/lp-x1c12, #/kategoria/laptope, #info-delivery …
  route();
})();
