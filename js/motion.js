/* Lëvizja e dyqanit: seksionet hyjnë kur arrihen, fotot ndjekin kursorin, faqet ndërrohen butë, kartat rirenditen dhe
   produkti fluturon te shporta. Gjithçka me transform/opacity (pa rillogaritur faqosjen), një herë për çdo element dhe
   asnjëherë me "prefers-reduced-motion". Dyqani punon njësoj edhe pa këtë skedar: app.js e thërret si ITCOM.motion?.… */
(() => {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  const on = () => !calm.matches && !document.hidden && "animate" in Element.prototype;
  const SOFT = "cubic-bezier(.2,.8,.2,1)";
  const $ = (q, root = document) => root.querySelector(q);
  const inView = (r) => r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  let busy = false; // gjatë ndërrimit të faqes kartat nuk rirenditen veç e veç

  /* ---------------------------------------------------------------- hyrja gjatë rrëshqitjes
     Fshihen vetëm elementet që janë ende poshtë ekranit; ato që shihen tashmë nuk preken. */
  const ITEMS = ["#viewHome .home-sec__head", ".hot__head", ".cat-strip", ".hot__track", ".svc > li", ".pcard:not(.pcard--skeleton)", ".col-tile", ".col-card", ".post-card",
    ".browse .ctile", ".allcats__group", ".svc-card", ".svc-more > *", ".biz .kit-tile", ".biz__copy", ".pp__details > *", ".pp__angles-grid > *", ".col-why", ".helpstrip__inner"].join(",");
  const STRIP = ".cat-strip, .hot__track"; // shiritat hyjnë bashkë, që swipe anash të mos gjejë karta bosh
  const known = new WeakSet(), waiting = new Map(); // elementi → a është fshehur
  const parts = (el) => (el.matches(STRIP) ? [...el.children] : [el]);
  const show = (el) => { io.unobserve(el); waiting.delete(el); parts(el).forEach((x) => x.classList.remove("rv")); };
  const io = "IntersectionObserver" in window && new IntersectionObserver((list) => {
    const enter = [];
    for (const e of list) {
      const el = e.target, r = e.boundingClientRect;
      if (!waiting.has(el)) continue;
      if (e.isIntersecting) { if (waiting.get(el)) enter.push([r, el]); show(el); }
      else if (!r.width) continue; // faqja e vet është e mbyllur: pret
      else if (r.top >= (e.rootBounds?.bottom ?? innerHeight) && on()) { waiting.set(el, true); parts(el).forEach((x) => x.classList.add("rv")); }
      else if (!waiting.get(el)) show(el);
    }
    enter.sort((a, b) => a[0].top - b[0].top || a[0].left - b[0].left);
    enter.flatMap(([, el]) => parts(el)).forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(26px)" }, { opacity: 1, transform: "none" }],
      { duration: 520, delay: Math.min(i, 6) * 45, easing: SOFT, fill: "backwards" }));
  }, { rootMargin: "0px 0px -5% 0px" });
  const scan = () => {
    for (const el of waiting.keys()) if (!el.isConnected) { io.unobserve(el); waiting.delete(el); }
    document.querySelectorAll(ITEMS).forEach((el) => { if (!known.has(el)) { known.add(el); waiting.set(el, false); io.observe(el); } });
  };
  // Pas ndërrimit të faqes matet përsëri (elementet e një faqeje të mbyllur s'kishin madhësi).
  const recheck = () => { if (io) for (const el of waiting.keys()) { io.unobserve(el); io.observe(el); } };
  if (io) {
    let queued = 0;
    const later = () => { queued ||= requestAnimationFrame(() => { queued = 0; if (!calm.matches) scan(); }); };
    const start = () => { new MutationObserver(later).observe($("#main"), { childList: true, subtree: true }); later(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
    const all = () => [...waiting.keys()].forEach(show);
    addEventListener("beforeprint", all);
    calm.addEventListener?.("change", () => { if (calm.matches) all(); });
  }

  /* ---------------------------------------------------------------- ndërrimi i faqes
     Kalim i butë; fotoja e produktit shkon nga karta te faqja e produktit. Para/prapa e shfletuesit: vetëm zbehje. */
  let hit = null, turn = 0; // karta e fundit e klikuar
  document.addEventListener("click", (e) => { hit = { el: e.target.closest?.(".pcard, .dcard, .slide, .cmpt__item, .kit-tile, .cline, .pp"), at: performance.now() }; }, true);
  const cardPhoto = (id) => {
    const box = hit && performance.now() - hit.at < 1500 && hit.el?.isConnected ? hit.el : null;
    const img = box && [...box.querySelectorAll("img")].find((i) => !id || !i.dataset.pid || i.dataset.pid === id);
    return img && inView(img.getBoundingClientRect()) ? img : null;
  };
  const mainPhoto = () => { const i = $("#viewProduct:not([hidden]) .pp__main img"); return i && inView(i.getBoundingClientRect()) ? i : null; };
  function page(render, back = false) {
    const run = () => { busy = true; try { render(); } finally { busy = false; } recheck(); };
    if (!on()) return run();
    const covered = $("dialog[open], .drawer.open, #builder:not([hidden])");
    if (back || covered || !document.startViewTransition) {
      run();
      $("#main").animate([{ opacity: .3 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
      return;
    }
    const n = ++turn, root = document.documentElement;
    const from = location.pathname.includes("/p/") ? cardPhoto() : null;
    let to = null;
    root.classList.add("is-turning");
    if (from) from.style.viewTransitionName = "foto";
    const t = document.startViewTransition(async () => {
      if (from) from.style.viewTransitionName = "";
      run();
      to = from && mainPhoto();
      if (!to) return;
      to.style.viewTransitionName = "foto";
      await Promise.race([to.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 180))]); // fotoja e re gati, por pa pritur gjatë
    });
    const end = () => { if (to) to.style.viewTransitionName = ""; if (n === turn) root.classList.remove("is-turning"); };
    t.ready.catch(() => {});
    t.updateCallbackDone.catch((err) => console.error(err));
    t.finished.then(end, end);
  }

  /* ---------------------------------------------------------------- rirenditja e kartave
     const settle = before(kutia); … vizato …; settle?.() → kartat që mbeten rrëshqasin te vendi i ri, të rejat shfaqen butë. */
  const keyOf = (el) => el.dataset.id || $("[data-pid]", el)?.dataset.pid;
  function before(box) {
    if (busy || !box?.children.length || !on()) return null;
    const old = new Map([...box.children].map((el) => [keyOf(el), el.getBoundingClientRect()]));
    return (now = box) => {
      const list = [...now.children].map((el) => [el, el.getBoundingClientRect()]).filter(([, r]) => inView(r));
      let n = 0;
      for (const [el, r] of list) {
        const o = old.get(keyOf(el)), dx = o ? o.left - r.left : 0, dy = o ? o.top - r.top : 0;
        if (o && !dx && !dy) continue;
        if (o && Math.abs(dy) < innerHeight) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 420, easing: SOFT });
        else el.animate([{ opacity: .25, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: Math.min(n++, 8) * 30, easing: SOFT, fill: "backwards" });
      }
    };
  }

  /* ---------------------------------------------------------------- përgjigjet ndaj klikimit */
  const pop = (el, big = 1.32) => { if (el && on()) el.animate([{ transform: "scale(1)" }, { transform: `scale(${big})` }, { transform: "scale(.92)" }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" }); };
  // Fotoja e produktit fluturon te shporta që duket: lart, ose te shiriti poshtë në telefon.
  function fly(id) {
    if (!on()) return;
    const img = cardPhoto(id) || mainPhoto();
    const goal = ["#cartBtn", ".bnav__item[href='#/shporta']"].map((q) => $(q)?.closest("button, a")).find((el) => el && inView(el.getBoundingClientRect()) && getComputedStyle(el).visibility !== "hidden");
    if (!img || !goal) return;
    const a = img.getBoundingClientRect(), b = goal.getBoundingClientRect(), size = Math.min(a.width, a.height, 200);
    const x = a.left + (a.width - size) / 2, y = a.top + (a.height - size) / 2;
    const dx = b.left + b.width / 2 - x - size / 2, dy = b.top + b.height / 2 - y - size / 2;
    const ghost = Object.assign(new Image(), { src: img.currentSrc || img.src, alt: "", className: "fly" });
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
    document.body.append(ghost);
    const done = () => { ghost.remove(); pop(goal, 1.1); };
    const move = ghost.animate([
      { transform: "none", opacity: 1 },
      { transform: `translate(${dx * .45}px, ${dy * .45 - 60}px) scale(.62)`, opacity: 1, offset: .5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: .35 },
    ], { duration: 640, easing: "cubic-bezier(.45,.05,.4,1)" });
    move.onfinish = done;
    move.oncancel = () => ghost.remove();
  }
  // Shuma në krye numëron deri te vlera e re.
  const sums = new WeakMap();
  function count(el, to, text) {
    const old = sums.get(el);
    cancelAnimationFrame(old?.raf);
    const from = old?.now;
    const s = { now: to, raf: 0 };
    sums.set(el, s);
    if (from === undefined || from === to || !on()) { el.textContent = text(to); return; }
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 520));
      s.now = k < 1 ? from + (to - from) * (1 - (1 - k) ** 3) : to;
      el.textContent = text(s.now);
      if (k < 1) s.raf = requestAnimationFrame(step);
    };
    s.now = from;
    s.raf = requestAnimationFrame(step);
  }

  /* ---------------------------------------------------------------- ndjekja e kursorit (vetëm me maus) */
  const moving = new Map();
  let raf = 0, last = 0;
  function tick(t) {
    const k = 1 - .84 ** Math.min(4, (t - (last || t - 16)) / 16.7);
    last = t;
    let live = false;
    for (const [el, s] of moving) {
      s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
      const still = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) < .15;
      if (still) { s.x = s.tx; s.y = s.ty; }
      if (!el.isConnected || (still && !s.tx && !s.ty)) { el.style.translate = ""; moving.delete(el); continue; }
      el.style.translate = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`;
      live ||= !still;
    }
    raf = live ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  }
  function aim(el, x, y, jump) {
    const s = moving.get(el) || { x: jump ? x : 0, y: jump ? y : 0 };
    s.tx = x; s.ty = y;
    moving.set(el, s);
    raf ||= requestAnimationFrame(tick);
  }
  // [kutia, çfarë lëviz brenda saj, sa piksel]
  const LEAN = [
    [".pcard", ".pcard__media img", 5], [".dcard", ".dcard__media img", 5], [".cat-card", ".media img", 4], [".ctile", ".media img", 4], [".kit-tile", "img", 5],
    [".promo", "img", 9], [".slider", ".slide.is-active .slide__art img", 14], [".pp__gallery", ".pp__main img", 9], [".helpstrip__inner", ".helpstrip__grid b", 12], [".svc-build", "img", 9],
  ];
  const LIGHT = ".hot__inner, .helpstrip__inner"; // panelet e errëta: një dritë e butë ndjek kursorin
  let cur = null, lit = null, at = null, wait = 0;
  const leave = () => { if (cur) aim(cur.what, 0, 0); cur = null; };
  const dark = () => { lit?.classList.remove("is-lit"); lit = null; };
  function follow() {
    wait = 0;
    const { target, clientX, clientY } = at;
    const row = LEAN.find(([q]) => target.closest(q)), box = row && target.closest(row[0]);
    const what = box && $(row[1], box);
    if (cur && cur.what !== what) leave();
    if (what) {
      cur ||= { what };
      const r = box.getBoundingClientRect(), half = (p, a, b) => Math.max(-1, Math.min(1, ((p - a) / b - .5) * 2));
      aim(what, half(clientX, r.left, r.width) * row[2], half(clientY, r.top, r.height) * row[2]);
    }
    const panel = target.closest(LIGHT);
    if (lit && lit !== panel) dark();
    if (panel) {
      let glow = $(":scope > .glow", panel);
      if (!glow) { glow = document.createElement("i"); glow.className = "glow"; glow.setAttribute("aria-hidden", "true"); panel.prepend(glow); }
      const r = panel.getBoundingClientRect();
      aim(glow, clientX - r.left, clientY - r.top, lit !== panel);
      panel.classList.add("is-lit");
      lit = panel;
    }
  }
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !mouse.matches || !on() || !e.target.closest) return;
    at = e;
    wait ||= requestAnimationFrame(follow);
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => { leave(); dark(); });
  document.addEventListener("touchstart", () => {}, { passive: true }); // Safari në telefon: gjendja :active në butona dhe karta

  window.ITCOM = Object.assign(window.ITCOM || {}, { motion: { page, before, pop, fly, count } });
})();
