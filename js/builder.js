/* ITCOM — Ndërtuesi i PC‑së: zgjedhja e pjesëve, përputhshmëria dhe pamja 3D. */
(() => {
  "use strict";
  const A = window.ITCOM;
  const SPECS = window.BUILD_SPECS || {};
  if (!A) return;
  const { $, $$, fmt, esc, svg, byId } = A;

  const SLOTS = [
    { key: "cpu", label: "Procesori", icon: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>' },
    { key: "mb", label: "Pllaka amë", icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="5" height="5"/><path d="M15 7h2M15 10h2M7 15h10M7 18h6"/>' },
    { key: "ram", label: "Memoria RAM", icon: '<rect x="2" y="7" width="20" height="9" rx="1"/><path d="M6 16v3M10 16v3M14 16v3M18 16v3M6 10h2M11 10h2M16 10h2"/>' },
    { key: "gpu", label: "Kartela grafike", icon: '<rect x="2" y="6" width="20" height="11" rx="1.5"/><circle cx="9" cy="11.5" r="3"/><circle cx="16" cy="11.5" r="3"/><path d="M5 17v2h8"/>' },
    { key: "cooler", label: "Ftohësi", icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 10c0-3 2-5 4-5M14 12c3 0 5 2 5 4M12 14c0 3-2 5-4 5M10 12c-3 0-5-2-5-4"/>' },
    { key: "ssd", label: "Disku SSD", icon: '<rect x="2" y="8" width="20" height="8" rx="1"/><path d="M5 12h8M18 11v2"/>' },
    { key: "psu", label: "Furnizimi me rrymë", icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="10" cy="12" r="4"/><path d="M17 9v6M13 2l-2 4h3l-2 4"/>' },
    { key: "case", label: "Kasa", icon: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M9 6h6M9 9h6"/><circle cx="12" cy="17" r="1"/>' },
  ];
  const RGB = [[null, "Pa RGB"], ["#00d5ff", "Cian"], ["#2f6bff", "Blu"], ["#b04dff", "Vjollcë"], ["#ff3b9a", "Rozë"], ["#ff3b3b", "E kuqe"], ["#ffb020", "Portokalli"], ["#2fe07a", "Jeshile"], ["#ffffff", "E bardhë"]];
  const COLOR_NAMES = { "#16171a": "E zezë", "#e9eaee": "E bardhë", "#2c2e33": "Qymyr", "#e4e2dc": "E bardhë shkumës" };
  const PRESETS = [
    { key: "g1080", name: "Gaming 1080p", note: "Lojëra të shpejta me buxhet të arsyeshëm", rgb: "#2f6bff", color: 0,
      parts: { cpu: "cp-9600x", mb: "mb-tufb650", ram: "cp-veng32", gpu: "cp-4060dual", cooler: "cl-ak620d", ssd: "st-sn850x1", psu: "ps-rm750e", case: "cs-h5flow" } },
    { key: "g1440", name: "Gaming 1440p", note: "Ekuilibri më i mirë mes çmimit dhe performancës", rgb: "#00d5ff", color: 0,
      parts: { cpu: "cp-7800x3d", mb: "mb-b650tomahawk", ram: "cp-furyb32", gpu: "cp-4070s", cooler: "cl-lf3-360", ssd: "st-990pro2", psu: "ps-rm750e", case: "cs-4000d" } },
    { key: "g4k", name: "4K dhe krijues", note: "Për lojëra 4K, video dhe 3D", rgb: "#b04dff", color: 1,
      parts: { cpu: "cp-9800x3d", mb: "mb-b650tomahawk", ram: "cp-tz5rgb32", gpu: "cp-5080fe", cooler: "cl-lf3-360", ssd: "st-990pro2", psu: "ps-focusgx1000", case: "cs-o11evo" } },
  ];

  // Where pc3d.js lives: next to this file, or in js/ when this script is bundled inline.
  const BASE = document.currentScript && document.currentScript.src ? new URL(".", document.currentScript.src).href : new URL("js/", location.href).href;
  const VER = document.currentScript?.src ? new URL(document.currentScript.src).search : ""; // i njëjti version për modelin 3D (scripts/build-pages.mjs)
  const spec = (id) => (id ? SPECS[id] : null);
  const options = (slot) => Object.keys(SPECS).filter((id) => SPECS[id].slot === slot && byId[id]);
  const draft = A.saved.get("builder", null);
  // Parts saved earlier may no longer be sold: fall back to the default build for those slots.
  const validParts = (parts) => Object.fromEntries(Object.entries(PRESETS[1].parts).map(([k, v]) => [k, parts?.[k] && SPECS[parts[k]] && byId[parts[k]] ? parts[k] : v]));
  let st = draft && draft.parts ? { ...draft, parts: validParts(draft.parts) } : { parts: { ...PRESETS[1].parts }, color: 0, rgb: PRESETS[1].rgb, assembly: true, open: "cpu" };
  const persist = () => A.saved.set("builder", st);

  /* ------------------------------------------------------------ rules */
  const watts = (parts) => (spec(parts.cpu)?.tdp || 0) + (spec(parts.gpu)?.tdp || 0) + 75;
  const recommendedPsu = (w) => Math.ceil((w * 1.4) / 50) * 50;

  function problems(parts) {
    const out = [];
    const cpu = spec(parts.cpu), mb = spec(parts.mb), ram = spec(parts.ram), gpu = spec(parts.gpu), cl = spec(parts.cooler), cs = spec(parts.case), psu = spec(parts.psu);
    for (const s of SLOTS) if (!parts[s.key]) out.push({ lvl: "missing", pair: [s.key], text: `Zgjidhni ${s.label.toLowerCase()}` });
    if (cpu && mb && cpu.socket !== mb.socket) out.push({ lvl: "error", pair: ["cpu", "mb"], text: `Procesori (${cpu.socket}) nuk përputhet me pllakën amë (${mb.socket}).` });
    if (ram && mb && ram.type !== mb.ram) out.push({ lvl: "error", pair: ["ram", "mb"], text: `Pllaka amë pranon vetëm ${mb.ram}.` });
    if (gpu && cs && gpu.len > cs.gpuMax) out.push({ lvl: "error", pair: ["gpu", "case"], text: `Kartela grafike (${gpu.len} mm) nuk hyn në kasë (maks. ${cs.gpuMax} mm).` });
    if (cl && cs && cl.kind === "air" && cl.height > cs.coolerMax) out.push({ lvl: "error", pair: ["cooler", "case"], text: `Ftohësi (${cl.height} mm) është më i lartë se kasa lejon (${cs.coolerMax} mm).` });
    if (cl && cs && cl.kind === "aio" && !cs.rads.includes(cl.rad)) out.push({ lvl: "error", pair: ["cooler", "case"], text: `Kasa nuk mban radiator ${cl.rad} mm (deri në ${Math.max(...cs.rads)} mm).` });
    const w = watts(parts);
    if (psu && (cpu || gpu)) {
      if (psu.watt < w * 1.2) out.push({ lvl: "error", pair: ["psu", "gpu", "cpu"], text: `Furnizimi ${psu.watt} W është i dobët për rreth ${w} W konsum. Rekomandohet ${recommendedPsu(w)} W.` });
      else if (psu.watt < w * 1.4) out.push({ lvl: "warn", pair: ["psu"], text: `Funksionon, por rekomandohet ${recommendedPsu(w)} W për rezervë dhe zhurmë më të ulët.` });
    }
    if (cpu && cl && cpu.tdp > 200 && cl.kind === "aio" && cl.rad < 360) out.push({ lvl: "warn", pair: ["cooler"], text: "Për këtë procesor rekomandohet ftohje me lëng 360 mm." });
    return out;
  }
  const errors = (parts) => problems(parts).filter((p) => p.lvl === "error");

  // Why a candidate clashes with the current selection (null if it fits).
  function conflict(slot, id) {
    const e = errors({ ...st.parts, [slot]: id }).find((p) => p.pair.includes(slot));
    return e ? e.text : null;
  }
  // Only a power supply that is too weak is blocked; other clashes are fixed automatically.
  const blocked = (slot, id) => slot === "psu" && !!conflict(slot, id);

  // After a change, find the parts that no longer fit and the closest replacements, keeping the
  // customer's latest choice. Nothing changes until the customer confirms (planFix only proposes).
  function planFix(parts, changed) {
    const next = { ...parts }, swaps = [];
    for (let pass = 0; pass < 5; pass++) {
      let fixed = false;
      for (const p of errors(next)) {
        const target = p.pair[0] === "psu" ? (changed === "psu" ? null : "psu") : p.pair.find((k) => k !== changed);
        if (!target) continue;
        const cur = byId[next[target]];
        const ok = options(target)
          .filter((id) => !errors({ ...next, [target]: id }).some((q) => q.pair.includes(target)))
          .sort((x, y) => target === "psu" ? byId[x].price - byId[y].price : Math.abs(byId[x].price - (cur?.price || 0)) - Math.abs(byId[y].price - (cur?.price || 0)));
        if (ok[0] && ok[0] !== next[target]) {
          const prev = swaps.find((w) => w.slot === target);
          if (prev) prev.to = ok[0]; else swaps.push({ slot: target, from: next[target], to: ok[0], why: p.text });
          next[target] = ok[0];
          fixed = true;
          break;
        }
      }
      if (!fixed) break;
    }
    return { parts: next, swaps };
  }

  const total = () => Object.values(st.parts).reduce((s, id) => s + (byId[id]?.price || 0), 0) + (st.assembly ? byId["srv-assembly"]?.price || 0 : 0);

  /* ------------------------------------------------------------ render */
  const root = $("#builder");
  function shortSpecs(p) { return p.specs.slice(0, 2).join(" · "); }

  function renderPresets() {
    $("#bPresets").innerHTML = PRESETS.map((p) => `<button type="button" class="bpreset" data-bpreset="${p.key}" title="${esc(p.note)}">${esc(p.name)}</button>`).join("");
  }

  function renderSteps() {
    const probs = problems(st.parts);
    $("#bSteps").innerHTML = SLOTS.map((s, i) => {
      const id = st.parts[s.key];
      const p = byId[id];
      const bad = probs.some((q) => q.lvl === "error" && q.pair.includes(s.key));
      const open = st.open === s.key;
      const opts = options(s.key).sort((a, b) => byId[a].price - byId[b].price);
      return `<section class="bstep ${open ? "is-open" : ""} ${bad ? "has-error" : ""}">
        <button type="button" class="bstep__head" data-bslot="${s.key}" aria-expanded="${open}">
          <span class="bstep__icon">${svg(s.icon)}</span>
          <span class="bstep__label"><small>${i + 1}. ${esc(s.label)}</small><b>${p ? esc(p.name) : "Zgjidhni"}</b></span>
          <span class="bstep__price">${p ? fmt(p.price) : ""}</span>
          ${svg('<path d="m6 9 6 6 6-6"/>', "icon bstep__chev")}
        </button>
        ${open ? `<div class="bstep__body">${opts.map((oid) => {
          const o = byId[oid];
          const why = oid === id ? null : conflict(s.key, oid);
          const stop = why && blocked(s.key, oid);
          const delta = p && oid !== id ? o.price - p.price : 0;
          // Raundi 07: emri në dy rreshta, specifikimet, pastaj gjendja (e zgjedhur / diferenca nga zgjedhja / konflikti); çmimi në kolonën e vet.
          const state = oid === id
            ? `<small class="bopt__state sel">${svg('<path d="M20 6 9 17l-5-5"/>')} E zgjedhur</small>`
            : delta ? `<small class="bopt__state ${delta > 0 ? "up" : "down"}">${delta > 0 ? "+" : "−"}${fmt(Math.abs(delta))} nga zgjedhja</small>` : "";
          return `<button type="button" class="bopt ${oid === id ? "is-sel" : ""} ${stop ? "is-bad" : why ? "is-warn" : ""}" data-bpick="${s.key}|${oid}" ${stop ? 'aria-disabled="true"' : ""} ${oid === id ? 'aria-current="true"' : ""}>
            ${A.media(o, "", false, "thumb")}
            <span class="bopt__info"><b>${esc(o.name)}</b><small>${esc(shortSpecs(o))}</small>${state}${why ? `<em>${esc(why)}${stop ? "" : " Do t’ju propozojmë pjesët që përputhen."}</em>` : ""}</span>
            <span class="bopt__price"><b>${fmt(o.price)}</b></span>
          </button>`;
        }).join("")}</div>` : ""}
      </section>`;
    }).join("");
  }

  function renderLook() {
    const cs = spec(st.parts.case);
    const colors = cs?.colors || ["#16171a"];
    if (st.color >= colors.length) st.color = 0;
    $("#bColors").innerHTML = colors.map((c, i) => `<button type="button" class="swatch ${i === st.color ? "is-sel" : ""}" style="--sw:${c}" data-bcolor="${i}" aria-label="Kasa ${esc(COLOR_NAMES[c] || c)}" aria-pressed="${i === st.color}"></button>`).join("");
    $("#bRgb").innerHTML = RGB.map(([c, n]) => `<button type="button" class="swatch ${c ? "" : "swatch--off"} ${c === st.rgb ? "is-sel" : ""}" style="--sw:${c || "transparent"}" data-brgb="${c || ""}" aria-label="Ndriçimi: ${n}" aria-pressed="${c === st.rgb}" title="${n}"></button>`).join("");
    $("#bLookLabel").textContent = `${COLOR_NAMES[colors[st.color]] || ""} · ${RGB.find(([c]) => c === st.rgb)?.[1] || "Pa RGB"}`;
  }

  function renderSummary() {
    const probs = problems(st.parts);
    const errs = probs.filter((p) => p.lvl === "error"), warns = probs.filter((p) => p.lvl === "warn"), missing = probs.filter((p) => p.lvl === "missing");
    const w = watts(st.parts), psu = spec(st.parts.psu);
    const pct = psu ? Math.min(100, (w / psu.watt) * 100) : 0;
    $("#bChecks").innerHTML = errs.length || missing.length
      ? [...errs, ...missing].map((p) => `<li class="bad">${svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>')}${esc(p.text)}</li>`).join("")
      : `<li class="ok">${svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>')}Të gjitha pjesët përputhen</li>` + warns.map((p) => `<li class="warn">${svg('<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>')}${esc(p.text)}</li>`).join("");
    $("#bPower").innerHTML = `<div class="bpower__row"><span>Konsumi i vlerësuar</span><b>${w} W${psu ? ` / ${psu.watt} W` : ""}</b></div><div class="bpower__bar"><i style="width:${pct}%" class="${pct > 83 ? "hot" : pct > 71 ? "warm" : ""}"></i></div>`;
    const asm = byId["srv-assembly"];
    $("#bAssembly").innerHTML = asm ? `<label class="check"><input type="checkbox" id="bAsm" ${st.assembly ? "checked" : ""} /> <span>Montim dhe testim profesional <b>+${fmt(asm.price)}</b></span></label>` : "";
    const inst = window.STORE.installments;
    $("#bTotal").innerHTML = `<small>Totali</small><b>${fmt(total())}</b>${inst > 0 ? `<span>ose ${inst} × ${fmt(total() / inst)} në muaj</span>` : ""}`;
    $("#bAdd").disabled = errs.length > 0 || missing.length > 0;
  }

  /* ------------------------------------------------------------ PC-ja e hapur: çfarë bën çdo pjesë */
  const WHAT = {
    cpu: "Truri i PC-së. Bën llogaritjet e çdo programi dhe loje.",
    mb: "Lidh të gjitha pjesët. Soketi i saj përcakton cilët procesorë përputhen.",
    ram: "Memoria e punës. Sa më e madhe, aq më shumë programe rrinë hapur njëherësh.",
    gpu: "Krijon pamjen në ekran. Është pjesa që ndikon më shumë te lojërat.",
    cooler: "Ia largon nxehtësinë procesorit, që të punojë shpejt dhe në qetësi.",
    ssd: "Ruan sistemin, lojërat dhe skedarët, edhe kur PC-ja është e fikur.",
    psu: "I jep rrymë çdo pjese. Duhet të ketë rezervë mbi konsumin.",
    case: "I mban të gjitha dhe lë ajrin e freskët të kalojë nëpër to.",
  };
  // Një fakt për pjesën e zgjedhur, vetëm nga specifikat që përdor kontrolli i përputhshmërisë.
  function factOf(slot, parts) {
    const s = spec(parts[slot]), cs = spec(parts.case) || {}, mb = spec(parts.mb) || {};
    if (!s) return "";
    if (slot === "cpu") return `Soketi ${s.socket} · deri ${s.tdp} W`;
    if (slot === "mb") return `Soketi ${s.socket} · memorie ${s.ram}`;
    if (slot === "ram") return `${s.type}${mb.ram ? ` · pllaka amë kërkon ${mb.ram}` : ""}`;
    if (slot === "gpu") return `${s.len} mm e gjatë${cs.gpuMax ? ` · kasa pranon deri ${cs.gpuMax} mm` : ""}`;
    if (slot === "cooler") return s.kind === "aio" ? `Me ujë · radiator ${s.rad} mm${cs.rads ? ` · kasa pranon ${cs.rads.join(", ")} mm` : ""}` : `Me ajër · ${s.height} mm i lartë${cs.coolerMax ? ` · kasa pranon deri ${cs.coolerMax} mm` : ""}`;
    if (slot === "ssd") return "Vendoset direkt në pllakën amë, pa kabllo";
    if (slot === "psu") return `Ky PC përdor rreth ${watts(parts)} W nga ${s.watt} W`;
    return s.gpuMax ? `Kartela grafike deri ${s.gpuMax} mm · ftohës deri ${s.coolerMax} mm` : "";
  }
  /* Etiketat mbi model dhe karta shpjeguese; e njëjta në ballinë dhe në konfigurues.
     o = { stage, canvas, btn?, always?, viewer(), parts(), onToggle?(on), change?(slot) }
     always: karta rri gjithmonë nën model (ballina) dhe punon edhe pa 3D. */
  function explainer(o) {
    const tags = document.createElement("div"), card = document.createElement("div");
    tags.className = "xtags"; card.className = "xcard"; tags.hidden = true; card.hidden = !o.always;
    o.canvas.append(tags); o.stage.append(card);
    let on = false, cur = null, boxes = null;
    const arrow = (d) => svg(d < 0 ? '<path d="m15 18-6-6 6-6"/>' : '<path d="m9 18 6-6-6-6"/>');
    const list = () => SLOTS.filter((s) => o.parts()[s.key] && byId[o.parts()[s.key]]);
    function renderTags() {
      tags.innerHTML = list().map((s, i) => `<button type="button" class="xtag" data-x="${s.key}" aria-pressed="${s.key === cur}"${cur && s.key !== cur ? " hidden" : ""}><i>${i + 1}</i><span>${s.label}</span></button>`).join("");
      boxes = null;
      place();
    }
    function renderCard() {
      const all = list(), i = all.findIndex((s) => s.key === cur);
      const layers = svg('<path d="M12 2 3 7l9 5 9-5-9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>');
      if (i < 0) {
        const intro = o.always && !on;
        card.innerHTML = `<div class="xcard__txt">${intro ? `<b>Çfarë ka brenda një PC?</b><p>${all.length} pjesë. Hape dhe shiko çfarë bën secila.</p>` : `<b>${all.length} pjesë, një PC</b><p>Prek një pjesë për të parë çfarë bën, ose shihi me radhë.</p>`}</div>
          <div class="xcard__names">${all.map((s, n) => `<button type="button" data-x="${s.key}"><i>${n + 1}</i>${s.label}</button>`).join("")}</div>
          <div class="xcard__nav">${intro && o.viewer() ? `<button type="button" class="xcard__go" data-xopen="1">${layers}Shiko brenda</button>` : `<button type="button" class="xcard__go" data-xgo="1">Nis shpjegimin ${arrow(1)}</button>${o.always && on ? `<button type="button" class="xcard__all" data-xopen="0">Montoje</button>` : ""}`}</div>`;
        return;
      }
      const s = all[i], p = byId[o.parts()[s.key]], fact = factOf(s.key, o.parts());
      card.innerHTML = `<div class="xcard__txt" aria-live="polite"><small>${i + 1} / ${all.length}</small><b>${s.label}</b><p>${WHAT[s.key]}</p></div><div class="xcard__sel"><p class="xcard__pick">${esc(p.name)}</p>${fact ? `<p class="xcard__fact">${esc(fact)}</p>` : ""}</div>
        <div class="xcard__nav"><button type="button" class="xcard__btn" data-xgo="-1" aria-label="Pjesa e mëparshme">${arrow(-1)}</button><button type="button" class="xcard__btn" data-xgo="1" aria-label="Pjesa tjetër">${arrow(1)}</button><button type="button" class="xcard__all" data-xall>Të gjitha</button>${o.change ? `<button type="button" class="xcard__all" data-xchange="${s.key}">Ndrysho</button>` : ""}</div>`;
    }
    function place() {
      const v = o.viewer();
      if (!on || !v) return;
      const at = v.places();
      // gjerësitë maten një herë, jo në çdo kuadër
      if (!boxes) { const w = tags.clientWidth; boxes = { w, list: [...tags.children].map((b) => ({ b, slot: b.dataset.x, half: b.offsetWidth / 2 + 6, last: "" })) }; }
      for (const t of boxes.list) {
        const a = at[t.slot];
        if (!a || (cur && t.slot !== cur)) continue;
        const to = `translate(${Math.max(t.half, Math.min(boxes.w - t.half, a.x)).toFixed(1)}px, ${a.y.toFixed(1)}px) translate(-50%, -50%)`;
        if (to !== t.last) t.b.style.transform = t.last = to;
      }
    }
    if ("ResizeObserver" in window) new ResizeObserver(() => { boxes = null; }).observe(tags);
    function select(slot, focusCard) {
      if (!on && !o.always) return;
      cur = slot; if (on) renderTags(); renderCard();
      const v = on ? o.viewer() : null; v?.focus(slot); if (slot) v?.highlight(slot, 1400);
      if (focusCard) card.querySelector("[data-xgo='1']")?.focus({ preventScroll: true });
    }
    const step = (d) => { const all = list(), i = all.findIndex((s) => s.key === cur); const n = i + d; select(i < 0 ? (d > 0 ? all[0].key : all[all.length - 1].key) : n < 0 || n >= all.length ? null : all[n].key, true); };
    function set(v, ms) {
      const vw = o.viewer();
      if (v === on || (v && !vw)) return;
      on = v; cur = null;
      vw?.setOpen(on, ms);
      if (vw) vw.onDraw = on ? place : null;
      o.stage.classList.toggle("is-open", on);
      if (o.btn) { o.btn.setAttribute("aria-pressed", on); o.btn.querySelector("span").textContent = on ? "Montoje" : "Shiko brenda"; }
      tags.hidden = !on; card.hidden = !on && !o.always;
      if (on) renderTags();
      renderCard();
      o.onToggle?.(on);
    }
    tags.addEventListener("click", (e) => { const b = e.target.closest("[data-x]"); if (b) select(b.dataset.x === cur ? null : b.dataset.x, true); });
    card.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.x) { if (!on) set(true); select(b.dataset.x, true); }
      else if (b.dataset.xopen) { set(b.dataset.xopen === "1"); card.querySelector(".xcard__go")?.focus({ preventScroll: true }); }
      else if (b.dataset.xgo) step(Number(b.dataset.xgo));
      else if ("xall" in b.dataset) select(null, true);
      else if (b.dataset.xchange) o.change(b.dataset.xchange);
    });
    // Shigjetat ← → kalojnë pjesët edhe nga tastiera (p.sh. gjatë një prezantimi).
    const key = (e) => {
      if ((!on && !cur) || (e.key !== "ArrowRight" && e.key !== "ArrowLeft") || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1);
    };
    o.btn?.addEventListener("click", () => set(!on));
    if (o.always) renderCard();
    return { set, select, step, key, get on() { return on; }, get cur() { return cur; }, refresh() { if (cur && !list().some((s) => s.key === cur)) cur = null; if (on) renderTags(); if (on || o.always) renderCard(); } };
  }

  /* ------------------------------------------------------------ 3D */
  let explain = null;
  let viewer = null, loading = null, pending = false;
  function sceneOf(s) {
    const b = { rgb: s.rgb };
    for (const sl of SLOTS) if (s.parts[sl.key]) b[sl.key] = spec(s.parts[sl.key]);
    const cs = spec(s.parts.case);
    b.caseColor = cs?.colors?.[s.color || 0] || "#16171a";
    const gp = byId[s.parts.gpu];
    b.cpuLabel = (byId[s.parts.cpu]?.name || "").replace(/^(AMD|Intel)\s+/i, "");
    b.ssdLabel = (byId[s.parts.ssd]?.name || "").replace(/^(Samsung|WD_BLACK|WD|Western Digital|Kingston|Crucial)\s+/i, "");
    b.gpuLabel = gp ? (/radeon/i.test(gp.name) ? "RADEON" : "GEFORCE RTX") : "";
    return b;
  }
  const scene = () => sceneOf(st);
  // Gjatë ndërrimit pamja e mëparshme zbehet me një shënim të shkurtër, që të mos ngatërrohet me zgjedhjen e re.
  let updTimer = 0, afterBuild = null;
  let failed = false; // 3D nuk u hap në këtë pajisje
  function update3d(after) {
    if (failed) return fallbackPoster();
    if (after) afterBuild = after;
    if (!viewer || pending) return;
    pending = true;
    const stage = root.querySelector(".builder__stage");
    const t0 = performance.now();
    stage.classList.add("is-updating");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      pending = false;
      try { viewer.setBuild(scene()); explain?.refresh(); } catch (e) { console.error(e); }
      const f = afterBuild; afterBuild = null;
      try { f && f(); } catch (e) { console.error(e); }
      clearTimeout(updTimer);
      updTimer = setTimeout(() => stage.classList.remove("is-updating"), Math.max(0, 260 - (performance.now() - t0)));
    }));
  }
  // Fotoja e renderuar e konfigurimit me të njëjtën kasë dhe ngjyrë (gjatë ngarkimit ose kur 3D nuk hapet).
  function posterFigure(caption, cls = "") {
    const ref = PRESETS.find((p) => p.parts.case === st.parts.case && (p.color || 0) === (st.color || 0));
    if (!ref) return "";
    return `<figure class="builder__poster ${cls}"><img src="assets/builds/${ref.key}-720.webp" alt="Pamje orientuese e PC-së në kasën ${esc(byId[st.parts.case]?.name || "")}" width="720" height="600" /><figcaption>${caption}</figcaption></figure>`;
  }
  // Pa WebGL: fotoja e konfigurimit me të njëjtën kasë (render i të njëjtit model), me emrin e saktë; lista mbetet funksionale.
  function fallbackPoster() {
    root.classList.add("no-3d"); // rrotullimi dhe pamja e plotë nuk kanë kuptim për një foto
    const caseName = byId[st.parts.case]?.name || "";
    const ref = PRESETS.find((p) => p.parts.case === st.parts.case && (p.color || 0) === (st.color || 0)) || PRESETS.find((p) => p.parts.case === st.parts.case);
    $("#bLoading").innerHTML = ref
      ? `<figure class="builder__poster"><img src="assets/builds/${ref.key}-720.webp" alt="Pamje orientuese e PC-së në kasën ${esc(caseName)}" width="720" height="600" /><figcaption>Pamje orientuese · ${esc(caseName)}. Pamja 3D nuk ngarkohet në këtë pajisje; konfigurimi funksionon njësoj.</figcaption></figure>`
      : "Pamja 3D nuk mund të ngarkohet në këtë pajisje. Mund ta ndërtoni PC‑në edhe pa të.";
  }
  function load3d() {
    if (loading) return loading;
    $("#bLoading").innerHTML = posterFigure("Duke ngarkuar modelin 3D…", "is-loading") || "Duke ngarkuar modelin 3D…";
    $("#bLoading").hidden = false;
    loading = import(BASE + "pc3d.js" + VER).then((mod) => {
      viewer = mod.createViewer($("#bCanvas"), { onFirstFrame: () => { $("#bLoading").hidden = true; } });
      viewer.setBuild(scene());
      viewer.setAutoRotate($("#bSpin").getAttribute("aria-pressed") === "true");
      return viewer.warm();
    }).catch((err) => {
      console.error(err);
      failed = true;
      fallbackPoster();
    });
    return loading;
  }

  function renderAll(after) {
    renderSteps();
    renderLook();
    renderSummary();
    update3d(after);
    persist();
  }
  // Kamera afrohet te pjesa dhe pjesa theksohet shkurt (kur hapet hapi ose ndërrohet pjesa).
  const showPart = (slot) => { if (!viewer) return; if (explain?.on) return explain.select(slot); viewer.focus(slot); viewer.highlight(slot); };

  /* ------------------------------------------------------------ lidhja e ndarë e konfigurimit */
  // Kompakt dhe e lexueshme: pjesët sipas rendit të hapave, pastaj ngjyra e kasës, RGB-ja dhe montimi.
  const encodeBuild = (s) => [SLOTS.map((x) => s.parts[x.key] || "").join(","), s.color || 0, s.rgb ? s.rgb.slice(1) : "", s.assembly ? 1 : 0].join("~");
  function decodeBuild(code) {
    const [ids = "", color = "0", rgb = "", asm = "1"] = decodeURIComponent(code || "").split("~");
    const list = ids.split(",");
    const parts = {}, missing = [];
    SLOTS.forEach((s, i) => { const id = list[i]; if (id && SPECS[id] && SPECS[id].slot === s.key && byId[id]) parts[s.key] = id; else missing.push(s.label); });
    return { parts, color: Math.max(0, parseInt(color, 10) || 0), rgb: /^[0-9a-f]{6}$/i.test(rgb) ? "#" + rgb.toLowerCase() : null, assembly: asm !== "0", missing };
  }
  const shareUrl = () => `${(window.STORE && window.STORE.siteUrl) || location.origin + location.pathname}#builder=${encodeBuild(st)}`;
  async function shareBuild() {
    const url = shareUrl();
    const text = `PC‑ja ime në ITCOM · ${fmt(total())}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "Konfigurim PC · ITCOM", text, url }); return; }
      await navigator.clipboard.writeText(url);
      A.toast("Lidhja e konfigurimit u kopjua. Kushdo që e hap sheh të njëjtat pjesë, ngjyra dhe çmimet aktuale.");
    } catch (e) {
      if (e && e.name === "AbortError") return;
      window.prompt("Kopjoni lidhjen e konfigurimit:", url);
    }
  }
  function askTeam() {
    const lines = SLOTS.filter((s) => st.parts[s.key]).map((s) => `• ${s.label}: ${byId[st.parts[s.key]].name} (${st.parts[s.key].toUpperCase()}) – ${fmt(byId[st.parts[s.key]].price)}`);
    if (st.assembly && byId["srv-assembly"]) lines.push(`• Montim dhe testim – ${fmt(byId["srv-assembly"].price)}`);
    const look = $("#bLookLabel").textContent;
    A.openRequest({
      title: "Pyet ekipin për këtë PC",
      intro: "Lista e pjesëve është shtuar te mesazhi. Shkruaj si do ta përdorësh PC‑në ose çfarë do të ndryshoje; ekipi ITCOM të kthen përgjigje, zakonisht brenda ditës së punës.",
      message: `Konfigurimi im (${look}):\n${lines.join("\n")}\nTotali: ${fmt(total())}\n${shareUrl()}\n\nPyetja ime: `,
      tags: ["konfigurues", "pc"],
    });
  }

  /* ------------------------------------------------------------ open / close */
  // Konfiguruesi është dialog në ekran të plotë: faqja pas tij bëhet inerte (Tab nuk del jashtë) dhe fokusi kthehet aty ku ishte.
  const KEEP = new Set(["builder", "modal", "toast", "announce", "cart", "overlay"]);
  let opener = null;
  const setBackground = (off) => [...document.body.children].forEach((el) => { if (!KEEP.has(el.id) && el.tagName !== "SCRIPT") el.inert = off; });
  function open(saved) {
    // Nga një lidhje e ndarë: pjesët që nuk shiten më zëvendësohen me konfigurimin bazë dhe klienti njoftohet.
    const tour = saved?.code === "pjeset"; // #builder=pjeset: hapet direkt me shpjegimin e pjesëve
    if (tour) saved = null;
    if (saved && saved.code) {
      const d = decodeBuild(saved.code);
      saved = { parts: validParts(d.parts), color: d.color, rgb: d.rgb, assembly: d.assembly };
      if (d.missing.length && d.missing.length < SLOTS.length) setTimeout(() => A.toast(`Disa pjesë nuk janë më në katalog dhe u zëvendësuan: ${esc(d.missing.join(", "))}`), 400);
    }
    // Nga faqja e produktit: "Provoje në konfigurues" vendos këtë pjesë në konfigurimin aktual ("cpu:cp-7800x3d").
    if (saved && saved.part) {
      const [slot, id] = String(saved.part).split(":");
      if (SPECS[id] && SPECS[id].slot === slot && byId[id]) { st = { ...st, parts: { ...st.parts, [slot]: id }, open: slot }; persist(); }
      saved = null;
    }
    if (saved && saved.parts) st = { ...st, parts: validParts(saved.parts), color: saved.color || 0, rgb: saved.rgb ?? st.rgb, assembly: saved.assembly ?? st.assembly };
    A.closeModal();
    if (root.hidden) opener = document.activeElement;
    root.hidden = false;
    setBackground(true);
    document.body.classList.add("builder-open");
    // Konfiguruesi ka hyrjen e vet në histori: butoni "Prapa" i telefonit e mbyll dhe faqja mbetet aty ku ishte.
    if (location.hash !== "#builder") {
      const url = location.pathname + location.search + "#builder";
      try { if (location.hash.startsWith("#builder=")) history.replaceState(history.state, "", url); else history.pushState({ builder: 1 }, "", url); } catch { /* ignore */ }
    }
    renderPresets();
    renderAll();
    load3d().then(() => { viewer?.resume(); update3d(); if (tour) setTimeout(() => { if (!root.hidden) explain.set(true); }, 900); });
    $("#bClose").focus();
    requestAnimationFrame(() => { if (!root.hidden && !root.contains(document.activeElement)) $("#bClose").focus(); });
  }
  // hide(): vetëm pamja. close(): edhe adresa, duke u kthyer te faqja nga erdhi klienti; `after` thirret pasi të jetë kthyer.
  function hide() {
    if (root.hidden) return;
    explain?.set(false, 0);
    root.classList.remove("is-full");
    $("#bFull").setAttribute("aria-pressed", "false");
    $("#bFull span").textContent = "Pamje e plotë";
    root.hidden = true;
    setBackground(false);
    document.body.classList.remove("builder-open");
    if (opener && opener.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    opener = null;
    viewer?.pause();
  }
  function close(after) {
    hide();
    if (location.hash === "#builder" && history.state?.builder) {
      if (after) window.addEventListener("popstate", () => setTimeout(after, 0), { once: true });
      history.back();
      return;
    }
    if (location.hash === "#builder") { try { history.replaceState(null, "", location.pathname + location.search); } catch { /* ignore */ } }
    after?.();
  }
  const isBuilderUrl = () => location.hash === "#builder" || location.hash.startsWith("#builder=");
  ["popstate", "hashchange"].forEach((ev) => window.addEventListener(ev, () => { if (!isBuilderUrl()) hide(); }));
  A.openBuilder = open;
  A.hideBuilder = hide;
  // Kur fokusi bie në faqe (p.sh. pas rindërtimit të pamjes pas konfiguruesit), kthehet te butoni "Dyqani".
  root.addEventListener("focusout", (e) => {
    if (root.hidden || (e.relatedTarget && root.contains(e.relatedTarget))) return;
    setTimeout(() => { if (!root.hidden && (document.activeElement === document.body || !document.activeElement)) $("#bClose").focus({ preventScroll: true }); }, 0);
  });
  A.builder = { presets: PRESETS, sceneOf };

  /* ------------------------------------------------------------ pamja 3D në ballinë
     Konfigurime të gatshme si çipe, pjesët dhe çmimi; modeli 3D ngarkohet vetëm kur seksioni afrohet në ekran,
     ndalet kur del nga ekrani ose kur hapet konfiguruesi; pa WebGL mbetet fotoja. */
  (function landingPreview() {
    const stage = $("#bpStage");
    if (!stage) return;
    const presets = PRESETS.filter((p) => Object.values(p.parts).every((id) => byId[id] && SPECS[id]));
    if (!presets.length) return;
    let cur = presets.find((p) => p.key === "g1440") || presets[0];
    let pv = null, started = false, visible = false, ready = false;
    const sync = () => { if (!ready) return; if (visible && root.hidden) pv.resume(); else pv.pause(); }; // vizatohet vetëm kur shihet
    const poster = $("#bpPoster");
    const posterFor = (p) => { if (!poster) return; const f = `assets/builds/${p.key}`; poster.srcset = `${f}-720.webp 720w, ${f}-1200.webp 1200w`; poster.src = `${f}-1200.webp`; };
    const fmtEur = (n) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
    const LABEL = Object.fromEntries(SLOTS.map((s) => [s.key, s.label]));
    function paint() {
      $("#bpPresets").innerHTML = presets.map((p) => `<button type="button" class="bp__chip" data-bp="${p.key}" aria-pressed="${p === cur}">${p.name}</button>`).join("");
      const keys = ["cpu", "gpu", "ram", "ssd", "case"].filter((k) => cur.parts[k]);
      $("#bpParts").innerHTML = keys.map((k) => `<li><small>${LABEL[k] || k}</small><b>${byId[cur.parts[k]].name}</b></li>`).join("");
      const total = Object.values(cur.parts).reduce((s, id) => s + (byId[id]?.price || 0), 0);
      $("#bpTotal").textContent = fmtEur(total);
      $("#bpNote").textContent = cur.note || "";
      stage.setAttribute("aria-label", `Pamje 3D e PC-së: ${cur.name}`);
      if (pv) pv.setBuild(sceneOf(cur));
      if (!ready) posterFor(cur); else if (!visible) pv.renderOnce();
      inside.refresh();
    }
    const webgl = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } })();
    // "Shiko brenda": PC-ja hapet pjesë-pjesë, me emrat dhe shpjegimin e secilës. Herën e parë që shihet, hapet vetë.
    const inside = explainer({ stage, canvas: $("#bpCanvas"), always: true, viewer: () => (ready ? pv : null), parts: () => cur.parts, onToggle: (on) => { touched = true; pv?.setAutoRotate(!on); } });
    stage.addEventListener("keydown", inside.key);
    let touched = false, auto = 0;
    const autoOpen = () => {
      clearTimeout(auto);
      if (touched || !ready || !visible || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      auto = setTimeout(() => { const b = $("#bpCanvas").getBoundingClientRect(); if (!touched && visible && root.hidden && Math.min(b.bottom, innerHeight) - Math.max(b.top, 0) > b.height * 0.7) inside.set(true, 2200); }, 1600);
    };
    stage.addEventListener("pointerdown", () => { touched = true; }, { once: true });
    addEventListener("scroll", () => { if (!touched) autoOpen(); }, { passive: true });
    // Modeli i gjallë zëvendëson foton e të njëjtit konfigurim pa u vënë re (i njëjti kënd dhe kuadër).
    function start() {
      if (started || !webgl) return;
      started = true;
      if (visible) stage.classList.add("is-loading");
      const calm = () => new Promise((ok) => (window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 300 }) : setTimeout(ok, 30))); // hapat ndahen, që rrëshqitja e faqes të mos ngecë
      import(BASE + "pc3d.js" + VER).then(async (mod) => {
        await calm();
        pv = mod.createViewer($("#bpCanvas"), { preview: true, onFirstFrame: () => { stage.classList.remove("is-loading"); stage.classList.add("is-live"); inside.refresh(); autoOpen(); } });
        pv.pause();
        await calm();
        pv.setBuild(sceneOf(cur));
        pv.setAutoRotate(true);
        await pv.warm();
        await calm();
        ready = true;
        if (visible && root.hidden) sync(); else pv.renderOnce();
      }).catch(() => { stage.classList.remove("is-loading"); });
    }
    // Ngarkohet kur faqja është e qetë pas hapjes (ose më herët, nëse seksioni afrohet), jo vetëm kur arrihet aty.
    const conn = navigator.connection || {};
    const light = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "");
    if (!light) addEventListener("load", () => (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(start, { timeout: 4000 }), { once: true });
    // Dy vëzhgues: njëri ngarkon modelin para se seksioni të arrijë (600 px), tjetri e vizaton vetëm kur shihet vërtet.
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) start(); }), { rootMargin: "600px 0px" }).observe(stage);
      new IntersectionObserver((es) => es.forEach((e) => {
        visible = e.isIntersecting;
        sync();
        autoOpen();
      })).observe(stage);
    } else { visible = true; start(); }
    $("#bpPresets").addEventListener("click", (e) => {
      const b = e.target.closest("[data-bp]");
      if (!b) return;
      cur = presets.find((p) => p.key === b.dataset.bp) || cur;
      paint();
    });
    $("#bpOpen").addEventListener("click", () => { pv?.pause(); open({ parts: { ...cur.parts }, color: cur.color || 0, rgb: cur.rgb }); });
    // Kur mbyllet konfiguruesi, pamja në ballinë vazhdon nëse është në ekran.
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["hidden"] });
    paint();
  })();
  A.closeBuilder = close;

  /* ------------------------------------------------------------ actions */
  function pick(slot, id) {
    if (blocked(slot, id)) { A.toast("Ky furnizim është shumë i dobët për këtë konfigurim."); return; }
    const plan = planFix({ ...st.parts, [slot]: id }, slot);
    if (plan.swaps.length) { confirmSwaps(slot, id, plan); return; }
    commit(slot, id, plan.parts);
  }

  function commit(slot, id, parts) {
    st.parts = parts;
    if (slot === "case") st.color = 0;
    const i = SLOTS.findIndex((s) => s.key === slot);
    st.open = SLOTS[i + 1]?.key || null;
    renderAll(() => showPart(slot));
    root.querySelector(`[data-bslot="${slot}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  // Raporti V09: para se të ndryshojmë pjesë të tjera, tregojmë çfarë ndryshon dhe diferencën në çmim.
  function confirmSwaps(slot, id, plan) {
    const label = (k) => SLOTS.find((s) => s.key === k).label;
    const before = total();
    const after = Object.values(plan.parts).reduce((s, x) => s + (byId[x]?.price || 0), 0) + (st.assembly ? byId["srv-assembly"]?.price || 0 : 0);
    const diff = after - before;
    const signed = (d) => (d > 0 ? "+" : d < 0 ? "−" : "") + fmt(Math.abs(d));
    A.openModal(`
      <div class="bconfirm">
        <h2>Duhet të ndryshojmë ${plan.swaps.length === 1 ? "një pjesë" : `${plan.swaps.length} pjesë`}</h2>
        <p class="muted">Me <b>${esc(byId[id].name)}</b> si ${esc(label(slot).toLowerCase())}, këto pjesë nuk përputhen më. Ky është propozimi ynë:</p>
        <ul class="bconfirm__list">${plan.swaps.map((w) => {
          const d = (byId[w.to]?.price || 0) - (byId[w.from]?.price || 0);
          return `<li>
            <small>${esc(label(w.slot))}</small>
            <span class="bconfirm__from">${w.from ? esc(byId[w.from].name) : "—"}</span>
            <span class="bconfirm__to">${svg('<path d="M5 12h14M13 6l6 6-6 6"/>')}${esc(byId[w.to].name)}</span>
            <b class="${d > 0 ? "up" : d < 0 ? "down" : ""}">${signed(d)}</b>
            <em>${esc(w.why)}</em>
          </li>`;
        }).join("")}</ul>
        <dl class="bconfirm__total"><dt>Totali tani</dt><dd>${fmt(before)}</dd><dt>Totali pas ndryshimit</dt><dd><b>${fmt(after)}</b> <span class="${diff > 0 ? "up" : diff < 0 ? "down" : ""}">(${signed(diff)})</span></dd></dl>
        <div class="bconfirm__actions">
          <button type="button" class="btn btn--cta btn--lg" id="bcYes">Po, ndrysho pjesët</button>
          <button type="button" class="btn btn--ghost btn--lg" id="bcNo">Mbaj zgjedhjen e mëparshme</button>
        </div>
      </div>`, "modal--info");
    $("#bcYes").focus();
    $("#bcYes").addEventListener("click", () => {
      A.closeModal();
      commit(slot, id, plan.parts);
      A.toast(`U ndryshuan: ${esc(plan.swaps.map((w) => `${label(w.slot)} → ${byId[w.to].name}`).join(" · "))}`);
    });
    $("#bcNo").addEventListener("click", () => A.closeModal());
  }

  // Shporta e mban PC-në si një konfigurim me listën e saktë të pjesëve (Raundi 07, f. 20).
  function addAllToCart() {
    if (errors(st.parts).length) return;
    const preset = PRESETS.find((p) => SLOTS.every((s) => p.parts[s.key] === st.parts[s.key]));
    const pc = A.addPc({ name: preset ? `PC ${preset.name}` : undefined, parts: { ...st.parts }, color: st.color, rgb: st.rgb, assembly: st.assembly });
    if (!pc) return;
    A.toast(`PC‑ja u shtua në shportë si një konfigurim — ${fmt(total())}`, { label: "Shiko shportën", fn: () => close(() => A.openCart()) });
  }

  function thumbnail() {
    if (explain?.on) explain.set(false, 0);
    try {
      viewer?.renderOnce(); // fotoja merret nga kuadri i sapovizatuar
      const src = $("#bCanvas canvas");
      if (!src) return null;
      const c = document.createElement("canvas");
      const w = 320, h = Math.round((src.height / src.width) * w) || 220;
      c.width = w; c.height = h;
      const g = c.getContext("2d");
      g.fillStyle = "#f1f3f6"; g.fillRect(0, 0, w, h);
      g.drawImage(src, 0, 0, w, h);
      return c.toDataURL("image/jpeg", 0.72);
    } catch { return null; }
  }

  function saveBuild() {
    A.account.require("Hyni ose krijoni llogari për të ruajtur konfigurimin tuaj.", () => {
      const n = (A.account.user()?.builds?.length || 0) + 1;
      A.openModal(`
        <form class="bsave" id="bSaveForm">
          <h2>Ruaj konfigurimin</h2>
          <p class="muted">Do ta gjeni te “Llogaria ime”, gati për t'u hapur ose porositur më vonë.</p>
          <label class="field" for="bSaveName">Emri i konfigurimit<input id="bSaveName" type="text" value="PC‑ja ime ${n}" maxlength="40" /></label>
          <div class="bsave__row"><span>${SLOTS.filter((s) => st.parts[s.key]).length} pjesë</span><b>${fmt(total())}</b></div>
          <button class="btn btn--cta btn--block btn--lg" type="submit">Ruaj</button>
        </form>`, "modal--info");
      $("#bSaveName").select();
      $("#bSaveForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const name = $("#bSaveName").value.trim() || `PC‑ja ime ${n}`;
        A.account.saveBuild({ id: Date.now().toString(36), name, parts: { ...st.parts }, color: st.color, rgb: st.rgb, assembly: st.assembly, total: total(), date: Date.now(), thumb: thumbnail() });
        A.closeModal();
        A.toast(`U ruajt: <b>${esc(name)}</b>`, { label: "Llogaria ime", fn: () => A.openAccount() });
      });
    });
  }

  root.addEventListener("click", (e) => {
    const t = e.target.closest("[data-bslot],[data-bpick],[data-bpreset],[data-bcolor],[data-brgb]");
    if (!t) return;
    const d = t.dataset;
    if (d.bslot) { st.open = st.open === d.bslot ? null : d.bslot; renderSteps(); persist(); if (st.open) showPart(st.open); }
    else if (d.bpick) { const [slot, id] = d.bpick.split("|"); pick(slot, id); }
    else if (d.bpreset) { const p = PRESETS.find((x) => x.key === d.bpreset); st.parts = { ...p.parts }; st.rgb = p.rgb; st.color = p.color; st.open = null; renderAll(() => (explain?.on ? explain.select(null) : viewer?.focus(null))); A.toast(`U ngarkua konfigurimi “${esc(p.name)}”`); }
    else if (d.bcolor) { st.color = Number(d.bcolor); renderLook(); update3d(); persist(); }
    else if ("brgb" in d) { st.rgb = d.brgb || null; renderLook(); update3d(); persist(); }
  });
  root.addEventListener("change", (e) => { if (e.target.id === "bAsm") { st.assembly = e.target.checked; renderSummary(); persist(); } });
  $("#bClose").addEventListener("click", () => close());
  $("#bAdd").addEventListener("click", addAllToCart);
  $("#bSave").addEventListener("click", saveBuild);
  $("#bShare").addEventListener("click", shareBuild);
  $("#bAsk").addEventListener("click", askTeam);
  explain = explainer({
    stage: root.querySelector(".builder__stage"), canvas: $("#bCanvas"), btn: $("#bOpenPc"),
    viewer: () => viewer, parts: () => st.parts,
    onToggle: (on) => { if (on) { $("#bSpin").setAttribute("aria-pressed", "false"); viewer?.setAutoRotate(false); } },
    change: (slot) => {
      if (root.classList.contains("is-full")) setFull(false);
      if (innerWidth <= 760) explain.set(false); // në telefon lista e pjesëve ka nevojë për vendin
      st.open = slot; renderSteps(); persist();
      const head = root.querySelector(`[data-bslot="${slot}"]`);
      head?.scrollIntoView({ block: "nearest", behavior: "smooth" }); head?.focus({ preventScroll: true });
    },
  });
  root.addEventListener("keydown", explain.key);
  $("#bReset").addEventListener("click", () => (explain.on ? explain.select(null) : viewer?.resetView()));
  // Pamje e plotë: lista fshihet dhe modeli merr gjithë hapësirën; Escape ose i njëjti buton e kthen.
  const setFull = (on) => {
    root.classList.toggle("is-full", on);
    $("#bFull").setAttribute("aria-pressed", on);
    $("#bFull span").textContent = on ? "Mbyll pamjen e plotë" : "Pamje e plotë";
  };
  $("#bFull").addEventListener("click", () => setFull(!root.classList.contains("is-full")));
  $("#bSpin").addEventListener("click", (e) => {
    const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
    e.currentTarget.setAttribute("aria-pressed", on);
    viewer?.setAutoRotate(on);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || root.hidden || document.querySelector("#modal[open]")) return;
    if (root.classList.contains("is-full")) setFull(false); else close();
  });

  if (location.hash === "#builder") open();
  else if (location.hash.startsWith("#builder=")) open({ code: location.hash.slice(9) });
})();
