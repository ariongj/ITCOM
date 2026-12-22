/* ITCOM — modeli 3D i PC‑së për ndërtuesin (three.js).
 *
 * createViewer(el)  → pamje interaktive me rrotullim (OrbitControls)
 * buildPart(kind, b) → modele të veçanta për fotot e katalogut
 *
 * Njësitë janë në centimetra. Kasa: thellësia sipas x (përpara = +x),
 * lartësia sipas y, gjerësia sipas z (paneli i xhamit = +z).
 */
import * as THREE from "./vendor/three.module.min.js";
import { OrbitControls } from "./vendor/addons/OrbitControls.js";
import { RoundedBoxGeometry } from "./vendor/addons/RoundedBoxGeometry.js";
import { RoomEnvironment } from "./vendor/addons/RoomEnvironment.js";
import { Reflector } from "./vendor/addons/objects/Reflector.js";
import { EffectComposer } from "./vendor/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "./vendor/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "./vendor/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "./vendor/addons/postprocessing/OutputPass.js";
import { GTAOPass } from "./vendor/addons/postprocessing/GTAOPass.js";

/* ------------------------------------------------------------------ helpers */
// E njëjta formë ndërtohet një herë dhe ripërdoret (kornizat e ventilatorëve, kapakët, vidat…).
const shapes = new Map();
const shape = (key, make) => { let g = shapes.get(key); if (!g) { shapes.set(key, (g = make())); g.userData.shared = true; } return g; };
const RB = (w, h, d, r = 0.3, s = 3) => shape(`b${w},${h},${d},${r},${s}`, () => new RoundedBoxGeometry(w, h, d, s, Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))));
const CYL = (rt, rb, h, seg = 48, open = false) => shape(`c${rt},${rb},${h},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
const col = (c) => new THREE.Color(c);
const isLight = (c) => { const hsl = {}; col(c).getHSL(hsl); return hsl.l > 0.55; };
const shade = (c, amt) => { const k = col(c); const hsl = {}; k.getHSL(hsl); k.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amt))); return k; };

const M = {
  metal: (c, rough = 0.35, metal = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal }),
  plastic: (c, rough = 0.55) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0.05 }),
  // emissive is pushed well above 1 so only real lights cross the bloom threshold
  glow: (c, i = 2.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i * 1.8, roughness: 0.4 }),
  pcb: (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.15 }),
};

function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Finned heatsink: a base plate with fins rising towards +z. Fins run along y ("y") or x ("x").
function finSink(parent, w, h, d, mat, x, y, z, along = "y", pitch = 0.42) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  add(g, RB(w, h, d * 0.35, 0.12, 1), mat, 0, 0, d * 0.175);
  const span = along === "y" ? w : h;
  const n = Math.max(2, Math.floor(span / pitch));
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(along === "y" ? 0.14 : w, along === "y" ? h : 0.14, d * 0.66), mat, n);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const o = -span / 2 + (i + 0.5) * (span / n);
    m4.makeTranslation(along === "y" ? o : 0, along === "y" ? 0 : o, d * 0.66);
    fins.setMatrixAt(i, m4);
  }
  g.add(fins);
  return g;
}

// Braided sleeve: a flat ribbon of strands following a curve; `spread` is the ribbon direction.
const sleeveTex = {};
function sleeveMat(color) {
  const t = (sleeveTex[color] ||= canvasTex(32, 64, (c, w, h) => {
    c.fillStyle = color; c.fillRect(0, 0, w, h);
    c.strokeStyle = isLight(color) ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.12)"; c.lineWidth = 3;
    for (let y = -w; y < h + w; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + w); c.stroke(); }
  }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, metalness: 0.05 });
}
function cable(parent, pts, strands, spread, color, r = 0.17) {
  const mat = sleeveMat(color);
  const dir = spread.clone().normalize();
  for (let i = 0; i < strands; i++) {
    const off = dir.clone().multiplyScalar((i - (strands - 1) / 2) * r * 2.15);
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => p.clone().add(off)));
    const m = add(parent, new THREE.TubeGeometry(curve, 36, r, 8, false), mat);
    m.material.map.repeat.set(1, 30);
  }
}


/* ------------------------------------------------------------------ bashkimi i rrjetave
   Një pjesë përbëhet nga dhjetëra forma të vogla. Ato që nuk lëvizin veç e veç dhe kanë materialin e njëjtë
   bashkohen në një rrjetë të vetme: pamja është e njëjta, por kartela grafike merr shumë më pak thirrje për kuadër. */
const matKey = (m) => [m.color.getHex(), m.roughness, m.metalness, m.emissive.getHex(), m.emissiveIntensity, m.map?.uuid, m.emissiveMap?.uuid, m.side, m.userData.env].join("|");
const canMerge = (o) => o.isMesh && !o.children.length && !o.userData.slot && o.material.type === "MeshStandardMaterial" && !o.material.transparent && !o.material.alphaMap;
function mergeInto(list, inverse) {
  const jobs = [], m4 = new THREE.Matrix4(), inst = new THREE.Matrix4();
  let verts = 0, tris = 0;
  for (const o of list) {
    const base = new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld);
    for (let i = 0, n = o.isInstancedMesh ? o.count : 1; i < n; i++) {
      if (o.isInstancedMesh) { o.getMatrixAt(i, inst); m4.multiplyMatrices(base, inst); } else m4.copy(base);
      jobs.push([o.geometry, m4.clone()]);
      verts += o.geometry.attributes.position.count;
      tris += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
    }
  }
  const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), uv = new Float32Array(verts * 2), idx = new Uint32Array(tris);
  const v = new THREE.Vector3(), n3 = new THREE.Matrix3();
  let at = 0, k = 0;
  for (const [g, m] of jobs) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, count = P.count;
    n3.getNormalMatrix(m);
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, (at + i) * 3);
      v.fromBufferAttribute(N, i).applyNormalMatrix(n3).toArray(nor, (at + i) * 3);
      if (U) { uv[(at + i) * 2] = U.getX(i); uv[(at + i) * 2 + 1] = U.getY(i); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[k++] = at + g.index.getX(i);
    else for (let i = 0; i < count; i++) idx[k++] = at + i;
    at += count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
// `unit` lëviz si një trup i vetëm; rotorët e ventilatorëve janë trupa më vete.
function compact(unit) {
  unit.updateWorldMatrix(true, true);
  const inverse = unit.matrixWorld.clone().invert(), groups = new Map(), rotors = [];
  (function walk(o) {
    for (const c of o.children) {
      if (c.userData.spin) { rotors.push(c); continue; }
      if (canMerge(c)) { const key = matKey(c.material); (groups.get(key) || groups.set(key, []).get(key)).push(c); }
      walk(c);
    }
  })(unit);
  for (const list of groups.values()) {
    if (list.length < 2 && !list[0].isInstancedMesh) continue;
    const merged = new THREE.Mesh(mergeInto(list, inverse), list[0].material);
    list.forEach((o) => o.removeFromParent());
    unit.add(merged);
  }
  rotors.forEach(compact);
}

/* ------------------------------------------------------------------ fan */
// One swept blade from the hub (r0) to the tip (r1): a thin curved surface, wider and flatter towards the tip.
function bladeGeo(r0, r1, depth) {
  const U = 7, V = 4, pos = [], idx = [];
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
    const u = i / U, v = j / V;
    const rad = r0 + (r1 - r0) * u;
    const th = 0.8 * u + (v - 0.5) * 2 * (0.2 + 0.1 * u);
    pos.push(rad * Math.cos(th), rad * Math.sin(th), (v - 0.5) * depth * (0.62 - 0.22 * u));
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// A fan facing +z, centred at the origin. size in cm (12 / 14).
function fan(size = 12, { frame = "#16171a", blades = "#1d1f23", rgb = null, depth = 2.5 } = {}) {
  const g = new THREE.Group();
  const r = size * 0.46;
  const frameMat = M.plastic(frame, 0.6);
  // square frame: four sides with a round opening look
  const t = size * 0.08;
  add(g, RB(size, t, depth, 0.4), frameMat, 0, size / 2 - t / 2, 0);
  add(g, RB(size, t, depth, 0.4), frameMat, 0, -size / 2 + t / 2, 0);
  add(g, RB(t, size, depth, 0.4), frameMat, size / 2 - t / 2, 0, 0);
  add(g, RB(t, size, depth, 0.4), frameMat, -size / 2 + t / 2, 0, 0);
  const shroud = add(g, CYL(r + 0.25, r + 0.25, depth * 0.95, 64, true), new THREE.MeshStandardMaterial({ color: frame, roughness: 0.6, side: THREE.DoubleSide }));
  shroud.rotation.x = Math.PI / 2;
  // corner fill so the frame reads as one piece
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(g, RB(size * 0.2, size * 0.2, depth, 0.2), frameMat, sx * size * 0.4, sy * size * 0.4, 0);
  // rotor: seven swept blades; on RGB fans the frosted blades carry the light
  const rotor = new THREE.Group();
  g.add(rotor);
  const bladeMat = rgb
    ? new THREE.MeshStandardMaterial({ color: rgb, emissive: rgb, emissiveIntensity: 0.3, roughness: 0.5, metalness: 0, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: shade(blades, isLight(blades) ? -0.04 : 0.07), roughness: 0.42, metalness: 0.1, side: THREE.DoubleSide });
  const geo = bladeGeo(r * 0.3, r * 0.97, depth * 0.8);
  const n = 7;
  for (let i = 0; i < n; i++) { const b = new THREE.Mesh(geo, bladeMat); b.rotation.z = (i / n) * Math.PI * 2; rotor.add(b); }
  add(rotor, CYL(r * 0.33, r * 0.33, depth * 0.8, 32), M.plastic(shade(blades, 0.06), 0.4)).rotation.x = Math.PI / 2;
  add(rotor, CYL(r * 0.22, r * 0.22, 0.05, 32), M.metal("#3a3d44", 0.3, 0.7), 0, 0, depth * 0.41).rotation.x = Math.PI / 2;
  rotor.userData.spin = true; // the viewer that shows this fan turns it
  // RGB ring on the front edge; without RGB a satin rim keeps the fan readable against a dark case
  if (!rgb) add(g, new THREE.TorusGeometry(r + 0.15, 0.12, 8, 72), M.metal(isLight(frame) ? "#b9bdc6" : "#5a5f69", 0.35, 0.6), 0, 0, depth / 2);
  if (rgb) {
    add(g, new THREE.TorusGeometry(r + 0.15, 0.2, 10, 72), M.glow(rgb, 2.6), 0, 0, depth / 2);
    add(g, CYL(r * 0.2, r * 0.2, 0.06, 24), M.glow(rgb, 1.2), 0, 0, depth * 0.42).rotation.x = Math.PI / 2;
  }
  g.userData.rotor = rotor;
  return g;
}

/* ------------------------------------------------------------------ motherboard (local: centred, z = 0 at the back of the PCB, components towards +z) */
const MB_W = 24.4, MB_H = 30.5;
const fx = (x) => x - MB_W / 2;
const fy = (y) => MB_H / 2 - y;
export const SOCKET = { x: fx(13), y: fy(9.5) };
export const PCIE_Y = fy(19.5);

function motherboard(spec = {}) {
  const g = new THREE.Group();
  const pcbCol = spec.color || "#1b1c1f";
  const acc = spec.accent || "#5b5f68";
  const light = isLight(pcbCol);
  // PCB with printed markings (no fake traces: real boards look calm from a distance)
  const print = canvasTex(512, 640, (c, w, h) => {
    c.fillStyle = pcbCol; c.fillRect(0, 0, w, h);
    const ink = light ? "rgba(0,0,0,.28)" : "rgba(255,255,255,.28)";
    c.fillStyle = ink; c.font = "bold 13px Arial";
    const k = w / MB_W;
    for (const [t, x, y] of [["PCIE_1", 1, 18.9], ["PCIE_2", 1, 26.4], ["M2_1", 3, 16.3], ["M2_2", 3, 23.9], ["DDR5_A1", 18, 1.6], ["CPU_FAN", 15.5, 2.8], ["ATX_24P", 22.2, 9.9]]) c.fillText(t, x * k, y * k);
    c.font = "bold 30px Arial"; c.fillText(spec.label || "", 1.2 * k, 29.6 * k);
    c.fillStyle = light ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.08)";
    for (let i = 0; i < 26; i++) c.fillRect((14 + (i % 13) * 0.55) * k, (12.5 + Math.floor(i / 13) * 0.5) * k, 3, 3); // SMD pads
  });
  add(g, RB(MB_W, MB_H, 0.18, 0.1, 1), new THREE.MeshStandardMaterial({ map: print, roughness: 0.78, metalness: 0.1 }), 0, 0, 0.09);
  const accMat = M.metal(acc, 0.38, 0.75);
  const darkMat = M.metal(light ? "#d9dce1" : "#141518", 0.45, 0.5);
  const black = M.plastic(light ? "#e4e6ea" : "#0d0e10", 0.55);
  // rear I/O cover with an accent line
  add(g, RB(3.4, 13, 3.6, 0.4), darkMat, fx(1.7), fy(6.5), 1.9);
  add(g, RB(0.2, 11.5, 0.2, 0.05, 1), accMat, fx(3.45), fy(6.5), 3.3);
  // VRM: chokes under finned heatsinks
  const choke = M.metal("#6d7178", 0.4, 0.8);
  for (let i = 0; i < 10; i++) add(g, RB(0.8, 0.8, 0.6, 0.08, 1), choke, fx(5.2 + i * 0.95), fy(4.4), 0.48);
  for (let i = 0; i < 8; i++) add(g, RB(0.8, 0.8, 0.6, 0.08, 1), choke, fx(7.4), fy(5.8 + i * 0.95), 0.48);
  finSink(g, 10.5, 2.8, 2.6, accMat, fx(9.6), fy(2.2), 0.2, "y");
  finSink(g, 2.6, 9, 2.6, accMat, fx(5.3), fy(8.9), 0.2, "x");
  for (let i = 0; i < 6; i++) add(g, CYL(0.28, 0.28, 0.9, 16), M.metal("#2b2d31", 0.3, 0.9), fx(9.4 + i * 0.7), fy(5.4), 0.6).rotation.x = Math.PI / 2;
  // CPU socket with retention frame
  add(g, RB(5.6, 5.6, 0.3, 0.15, 1), M.metal("#9ea3ab", 0.3, 0.9), SOCKET.x, SOCKET.y, 0.35);
  add(g, RB(4.2, 4.2, 0.5, 0.1), M.plastic("#15171b", 0.6), SOCKET.x, SOCKET.y, 0.28);
  const pins = canvasTex(128, 128, (c, w, h) => { c.fillStyle = "#1b1d22"; c.fillRect(0, 0, w, h); c.fillStyle = "#b08d3e"; for (let y = 6; y < h; y += 8) for (let x = 6; x < w; x += 8) if (Math.abs(x - 64) > 18 || Math.abs(y - 64) > 18) c.fillRect(x, y, 3, 3); });
  add(g, new THREE.PlaneGeometry(3.8, 3.8), new THREE.MeshStandardMaterial({ map: pins, roughness: 0.5, metalness: 0.4 }), SOCKET.x, SOCKET.y, 0.54);
  add(g, RB(0.2, 5, 0.2, 0.05, 1), M.metal("#c6cad1", 0.25, 0.9), SOCKET.x + 3.1, SOCKET.y, 0.5);
  // RAM slots with latches
  for (let i = 0; i < 4; i++) {
    const x = fx(18.6 + i * 0.95);
    add(g, RB(0.55, 13.3, 0.7, 0.05, 1), darkMat, x, fy(8.8), 0.55);
    for (const y of [fy(2.0), fy(15.6)]) add(g, RB(0.6, 0.5, 1.1, 0.05, 1), black, x, y, 0.75);
  }
  // power connectors: 24-pin and 8-pin EPS
  add(g, RB(1, 5.2, 1.3, 0.1, 1), black, fx(23.5), fy(13), 0.85);
  add(g, RB(2.2, 1, 1.2, 0.1, 1), black, fx(2.4), fy(0.9), 0.8);
  // PCIe: armoured main slot, plain second slot
  add(g, RB(8.9, 0.75, 1, 0.08, 1), M.metal(light ? "#d0d3d8" : "#8c9199", 0.25, 0.9), fx(1 + 4.45), fy(19.5), 0.6);
  add(g, RB(8.9, 0.7, 0.9, 0.08, 1), darkMat, fx(1 + 4.45), fy(27), 0.55);
  // M.2 heatsinks with grooves, chipset cover with a badge
  for (const y of [17.2, 24.8]) {
    const hs = add(g, RB(11, 1.7, 0.5, 0.15), y < 20 ? accMat.clone() : accMat, fx(8.5), fy(y), 0.45);
    if (y < 20) hs.userData.slot = "ssd";
    for (let k = 0; k < 3; k++) add(g, RB(10.4, 0.08, 0.06, 0.02, 1), darkMat, fx(8.5), fy(y) - 0.45 + k * 0.45, 0.72);
  }
  add(g, RB(5.6, 5.2, 1, 0.3), accMat, fx(18.5), fy(24.5), 0.65);
  const badge = canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#0d0e10"; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 6, 0, 7); c.fill(); c.strokeStyle = acc; c.lineWidth = 8; c.stroke(); c.fillStyle = "#e8e9ec"; c.font = "bold 46px Arial"; c.textAlign = "center"; c.fillText((spec.label || "").split(" ").pop() || "", w / 2, h / 2 + 16); });
  add(g, new THREE.CircleGeometry(1.8, 48), new THREE.MeshStandardMaterial({ map: badge, roughness: 0.3, metalness: 0.4 }), fx(18.5), fy(24.5), 1.16);
  // front‑panel headers + SATA
  for (let i = 0; i < 4; i++) add(g, RB(1.4, 0.6, 0.6, 0.05, 1), black, fx(12 + i * 2.2), fy(29.8), 0.4);
  for (let i = 0; i < 2; i++) add(g, RB(0.6, 1.2, 0.8, 0.05, 1), black, fx(23.7), fy(20 + i * 1.5), 0.5);
  return g;
}

/* ------------------------------------------------------------------ RAM (local to the motherboard) */
function ramSticks(spec = {}, rgb) {
  const g = new THREE.Group();
  const c = spec.color || "#1d1e22";
  const body = M.metal(c, 0.42, 0.65);
  const edge = M.metal(shade(c, isLight(c) ? -0.12 : 0.1), 0.3, 0.8);
  const ink = isLight(c) ? "#1b1e24" : "#eef1f6";
  const print = canvasTex(1024, 252, (k, w, h) => {
    k.fillStyle = c; k.fillRect(0, 0, w, h); k.strokeStyle = isLight(c) ? "rgb(0 0 0 / .14)" : "rgb(255 255 255 / .16)"; k.lineWidth = 5;
    for (let n = 0; n < 5; n++) { k.beginPath(); k.moveTo(w - 330 + n * 62, h - 24); k.lineTo(w - 230 + n * 62, 24); k.stroke(); }
    k.fillStyle = ink; k.font = "bold 104px Arial"; k.textBaseline = "middle"; k.fillText(spec.type || "RAM", 56, h / 2 + 4);
  });
  const side = new THREE.MeshStandardMaterial({ map: print, roughness: 0.45, metalness: 0.35 });
  for (const i of [1, 3]) {
    const x = fx(18.6 + i * 0.95);
    add(g, RB(0.18, 13.3, 3.4, 0.05, 1), M.pcb("#0f3d24"), x, fy(8.8), 2.5);                      // module PCB
    for (const s of [-1, 1]) add(g, RB(0.2, 13.3, 3.6, 0.08, 1), body, x + s * 0.24, fy(8.8), 2.7); // heat spreaders
    add(g, new THREE.PlaneGeometry(12.6, 3.1), side, x + 0.345, fy(8.8), 2.7).rotation.set(0, Math.PI / 2, Math.PI / 2); // shihet kur memoria del nga PC-ja
    add(g, RB(0.75, 13.3, 0.35, 0.1, 1), edge, x, fy(8.8), 4.45);                                   // top rail
    if (spec.rgb) add(g, RB(0.6, 12.9, 0.55, 0.12, 1), M.glow(rgb || "#ffffff", rgb ? 2.2 : 1), x, fy(8.8), 4.85);
  }
  return g;
}

/* ------------------------------------------------------------------ CPU coolers (local: origin at the socket, extending towards +z) */
function airCooler(spec = {}, rgb) {
  const g = new THREE.Group();
  const h = (spec.height || 160) / 10;
  const towers = spec.towers || 2;
  const finMat = M.metal(spec.color || "#b8bcc4", 0.32, 0.85);
  const tw = 4.6, gap = 2.9;
  const fanSize = 14;
  const xs = towers === 2 ? [-(tw / 2 + gap / 2), tw / 2 + gap / 2] : [0];
  add(g, RB(4.2, 4.2, 2, 0.2), M.metal("#c9a46a", 0.3, 0.95), 0, 0, 1); // copper base
  for (const x of xs) {
    const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(tw, 0.08, h - 3), finMat, 44);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 44; i++) { m4.makeTranslation(x, -7.2 + i * 0.33, 2.5 + (h - 3) / 2); fins.setMatrixAt(i, m4); }
    g.add(fins);
    add(g, RB(tw + 0.15, 0.5, h - 2.9, 0.15), M.metal(spec.display ? "#141518" : spec.color || "#b8bcc4", 0.3, 0.8), x, 7.4, 2.5 + (h - 3) / 2);
    for (let p = 0; p < 3; p++) add(g, CYL(0.3, 0.3, 15.5, 16), M.metal("#d8dbe0", 0.2, 1), x - 1.2 + p * 1.2, 0, 4 + p * 2.8);
  }
  // fans: centre + front, facing +x
  const fanOpts = { frame: spec.fan === "#8b5a3c" ? "#c9b49a" : spec.fan || "#16171a", blades: spec.fan || "#1d1f23", rgb: spec.rgb ? rgb : null, depth: 2.5 };
  const fpos = towers === 2 ? [0, tw + gap / 2 + 1.5] : [tw / 2 + 1.4];
  for (const x of fpos) {
    const f = fan(fanSize, fanOpts);
    f.rotation.y = Math.PI / 2;
    f.position.set(x, 0, 2.5 + (h - 3) / 2);
    g.add(f);
  }
  if (spec.display) {
    const tex = canvasTex(256, 64, (c, w, hh) => { c.fillStyle = "#000"; c.fillRect(0, 0, w, hh); c.fillStyle = rgb || "#7fe0ff"; c.font = "bold 46px Arial"; c.textAlign = "center"; c.fillText("47°C", w / 2, 48); });
    add(g, new THREE.PlaneGeometry(4.2, 1.1), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.2 }), xs[1], 7.67, 2.5 + (h - 3) / 2 + 3).rotation.x = -Math.PI / 2;
    if (rgb) add(g, RB(tw * 2 + gap + 0.3, 0.25, 0.25, 0.1, 1), M.glow(rgb, 2.4), 0, 7.6, h - 0.3);
  }
  return g;
}

function pumpHead(spec = {}, rgb) {
  const g = new THREE.Group();
  add(g, CYL(3.4, 3.4, 3.2, 64), M.plastic("#141518", 0.35), 0, 0, 1.8).rotation.x = Math.PI / 2;
  add(g, new THREE.TorusGeometry(3.25, 0.2, 10, 64), M.glow(rgb || "#9aa0aa", rgb ? 2.6 : 0.4), 0, 0, 3.35);
  const face = spec.lcd
    ? canvasTex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, "#1a1d2e"); gr.addColorStop(1, "#05060a"); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = rgb || "#ffffff"; c.font = "bold 70px Arial"; c.textAlign = "center"; c.fillText("38°", w / 2, h / 2 + 10); c.font = "bold 26px Arial"; c.fillStyle = "#ffffff"; c.fillText("ITCOM", w / 2, h / 2 + 56); })
    : canvasTex(256, 256, (c, w, h) => { for (let i = 8; i > 0; i--) { c.beginPath(); c.arc(w / 2, h / 2, i * 15, 0, Math.PI * 2); c.fillStyle = i % 2 ? (rgb || "#555") : "#07080b"; c.globalAlpha = 0.25 + i * 0.06; c.fill(); } });
  face.center.set(0.5, 0.5); face.rotation = Math.PI / 2;
  const disc = add(g, CYL(2.95, 2.95, 0.1, 64), new THREE.MeshStandardMaterial({ map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.9, roughness: 0.15 }), 0, 0, 3.42);
  disc.rotation.x = Math.PI / 2;
  return g;
}

function radiator(size = 360, spec = {}, rgb) {
  const g = new THREE.Group(); // along x, fans hanging below (−y)
  const n = Math.round(size / 120) || 2;
  const fs = size === 280 ? 14 : 12;
  const len = n * fs + 3.2;
  add(g, RB(len, 2.7, fs + 0.6, 0.2), M.metal("#141518", 0.5, 0.4), 0, 0, 0);
  const fins = canvasTex(512, 64, (c, w, h) => { c.fillStyle = "#101114"; c.fillRect(0, 0, w, h); c.strokeStyle = "#2a2c31"; for (let x = 0; x < w; x += 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 2, h); c.stroke(); } });
  add(g, new THREE.PlaneGeometry(len - 3, fs), new THREE.MeshStandardMaterial({ map: fins, roughness: 0.7 }), 0, -1.36, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < n; i++) {
    const f = fan(fs, { rgb, frame: "#141518", blades: "#1b1c20" });
    f.rotation.x = Math.PI / 2;
    f.position.set(-len / 2 + 1.6 + fs / 2 + i * fs, -2.7, 0);
    g.add(f);
  }
  g.userData.len = len;
  return g;
}

/* ------------------------------------------------------------------ GPU (local: x from bracket 0 → length, y from top 0 down, z from board 0 out) */
function graphicsCard(spec = {}, rgb) {
  const g = new THREE.Group();
  const L = (spec.len || 260) / 10;
  const th = (spec.slots || 2) * 2;
  const shroudCol = spec.color || "#202226";
  const light = isLight(shroudCol);
  const shroud = M.plastic(shroudCol, 0.42);
  const trim = M.metal(light ? "#c9ccd2" : "#3b3e45", 0.3, 0.85);
  const ft = L * 0.24; // flow-through section at the end: fins visible
  const body = L - ft;
  // shroud
  add(g, RB(body, th - 0.8, 12, 0.6), shroud, body / 2, -th / 2 - 0.2, 6.4);
  // outer (glass-facing) face: sculpted trim panel + dark slot
  add(g, RB(body - 2, th * 0.5, 0.3, 0.12, 1), trim, body / 2 + 0.4, -th * 0.42, 12.45);
  add(g, RB(body - 4, 0.18, 0.12, 0.05, 1), M.plastic("#050506"), body / 2 + 0.6, -th * 0.72, 12.5);
  if (rgb || light) add(g, RB(L * 0.42, 0.28, 0.12, 0.05, 1), M.glow(rgb || "#ffffff", rgb ? 2 : 0.8), body * 0.6, -th * 0.18, 12.62);
  const logo = canvasTex(512, 96, (c, w, h) => { c.fillStyle = light ? "#2a2c31" : "#e8e9ec"; c.font = "bold 58px Arial"; c.fillText(spec.label || "GEFORCE RTX", 10, 70); });
  add(g, new THREE.PlaneGeometry(L * 0.34, L * 0.34 * 96 / 512), new THREE.MeshStandardMaterial({ map: logo, transparent: true }), L * 0.21, -th * 0.42, 12.62);
  // flow-through: fin stack between top and bottom frames
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, th - 1.4, 11.4), M.metal("#b9bec6", 0.3, 0.9), Math.floor(ft / 0.32));
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < fins.count; i++) { m4.makeTranslation(body + 0.2 + i * 0.32, -th / 2 - 0.2, 6.4); fins.setMatrixAt(i, m4); }
  g.add(fins);
  add(g, RB(ft, 0.5, 12, 0.2, 1), shroud, body + ft / 2, -th + 0.45, 6.4);
  add(g, RB(0.6, th - 0.8, 12, 0.2, 1), shroud, L - 0.3, -th / 2 - 0.2, 6.4);
  // backplate (top) with vents over the flow-through
  add(g, RB(L, 0.3, 12, 0.15, 1), M.metal(light ? "#d7dade" : "#1f2125", 0.35, 0.85), L / 2, 0.1, 6.4);
  for (let i = 0; i < 6; i++) add(g, RB(0.35, 0.06, 9, 0.03, 1), M.plastic("#050506"), body + 0.8 + i * (ft - 1.6) / 5, 0.27, 6.4);
  // PCIe bracket with vents
  add(g, RB(0.15, th + 1.2, 12.8, 0.05, 1), M.metal("#43474e", 0.4, 0.85), -0.1, -th / 2 + 0.3, 6.4);
  // fans underneath
  const n = spec.fans || 2;
  const fs = Math.min(9.6, (L - 2) / n - 0.4);
  for (let i = 0; i < n; i++) {
    const f = fan(fs, { frame: shroudCol, blades: light ? "#e9eaee" : "#1a1b1f", depth: 1.2 });
    f.rotation.x = Math.PI / 2;
    f.position.set(1 + (L - 2) * (i + 0.5) / n, -th + 0.1, 6.4);
    g.add(f);
  }
  // 16-pin power socket on the outer edge
  add(g, RB(2.2, 1, 0.9, 0.1, 1), M.plastic("#0b0c0e"), body * 0.7, -0.75, 12.5);
  g.userData.power = new THREE.Vector3(body * 0.7, -0.75, 13);
  return g;
}

/* ------------------------------------------------------------------ PSU (catalogue model) */
function powerSupply(spec = {}) {
  const g = new THREE.Group();
  add(g, RB(15, 8.6, 14, 0.4), M.metal("#16171a", 0.55, 0.5), 0, 4.3, 0);
  add(g, CYL(6.6, 6.6, 0.12, 64), M.plastic("#0b0c0e", 0.7), 0, 8.66, 0);
  add(g, CYL(1.6, 1.6, 0.2, 32), M.plastic("#202226", 0.5), 0, 8.72, 0);
  for (let i = 1; i <= 5; i++) add(g, new THREE.TorusGeometry(i * 1.3, 0.07, 6, 64), M.metal("#3a3d44", 0.4, 0.8), 0, 8.8, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) add(g, RB(13, 0.12, 0.12, 0.05, 1), M.metal("#3a3d44", 0.4, 0.8), 0, 8.82, 0).rotation.y = (i * Math.PI) / 4;
  const label = canvasTex(512, 300, (c, w, h) => { c.fillStyle = "#1c1d21"; c.fillRect(0, 0, w, h); c.fillStyle = "#e8e9ec"; c.font = "bold 120px Arial"; c.fillText(`${spec.watt || 750}W`, 30, 150); c.fillStyle = "#c9a227"; c.font = "bold 44px Arial"; c.fillText("80 PLUS GOLD", 34, 230); });
  add(g, new THREE.PlaneGeometry(12, 7), new THREE.MeshStandardMaterial({ map: label, roughness: 0.5 }), 0, 4.3, 7.01);
  for (let i = 0; i < 6; i++) add(g, RB(1.6, 0.9, 0.3, 0.1, 1), M.plastic("#050506"), 7.6, 6.5 - (i % 3) * 1.6, -4 + Math.floor(i / 3) * 3).rotation.y = Math.PI / 2;
  return g;
}

/* ------------------------------------------------------------------ case */
export const CASE = { W: 23, H: 47, D: 45 };

function caseShell(spec = {}, color = "#16171a", rgb, { withFans = true } = {}) {
  const { W, H, D } = CASE;
  const g = new THREE.Group();
  const light = isLight(color);
  // satin aluminium for dark cases, powder‑coated steel for light ones
  // A black case reads as graphite under studio light: a touch lighter than the paint chip, with a clear sheen on the edges.
  const shell = light ? M.metal(shade(color, -0.14), 0.5, 0.1) : M.metal(shade(color, 0.012), 0.46, 0.5);
  shell.userData.env = light ? 1 : 1.25;
  const inner = light ? M.metal(shade(color, -0.2), 0.6, 0.1) : M.metal("#101115", 0.62, 0.3);
  const t = 0.5;
  add(g, RB(D, H, t, 0.2), inner, 0, H / 2, -W / 2 + t / 2);               // back
  add(g, RB(D, t, W, 0.25), shell, 0, H - t / 2, 0);                      // top
  add(g, RB(D, t, W, 0.25), shell, 0, t / 2, 0);                          // bottom
  add(g, RB(t, H, W, 0.25), shell, -D / 2 + t / 2, H / 2, 0);             // rear
  const front = spec.front || "mesh";
  if (front === "glass") {
    // O11: tall angled feet in the case colour, the panoramic glass "floats"
    for (const [x, z] of [[-D / 2 + 3.5, -W / 2 + 2.6], [-D / 2 + 3.5, W / 2 - 2.6], [D / 2 - 3.5, -W / 2 + 2.6], [D / 2 - 3.5, W / 2 - 2.6]]) {
      const foot = add(g, RB(5, 2.4, 3.6, 0.5), shell, x, -1, z);
      foot.scale.set(1, 1, 1);
    }
  } else if (front === "perf") {
    // H5 Flow: two slim rails
    for (const z of [-W / 2 + 2.6, W / 2 - 2.6]) add(g, RB(D - 4, 0.9, 2.4, 0.4), M.plastic("#0c0d0f"), 0, -0.45, z);
  } else {
    for (const [x, z] of [[-D / 2 + 3, -W / 2 + 3], [-D / 2 + 3, W / 2 - 3], [D / 2 - 3, -W / 2 + 3], [D / 2 - 3, W / 2 - 3]]) add(g, RB(4, 1.2, 3, 0.4), M.plastic("#0c0d0f"), x, -0.5, z);
  }
  // top dust filter
  const mesh = canvasTex(256, 256, (c, w, h) => { c.fillStyle = light ? "#c8cbd1" : "#0b0c0e"; c.fillRect(0, 0, w, h); c.fillStyle = light ? "#eef0f3" : "#202226"; for (let y = 0; y < h; y += 10) for (let x = (y / 10) % 2 ? 5 : 0; x < w; x += 10) { c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill(); } });
  mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping; mesh.repeat.set(4, 2);
  add(g, new THREE.PlaneGeometry(D - 8, W - 6), new THREE.MeshStandardMaterial({ map: mesh, roughness: 0.8 }), 0, H + 0.01, 0).rotation.x = -Math.PI / 2;
  // rear I/O area + expansion slots
  add(g, RB(0.2, 15, 6, 0.1), M.plastic("#0b0c0e"), -D / 2 - 0.02, H - 11, -W / 2 + 6);

  // front panel
  if (front === "glass") {
    // panoramic: front glass meets the side glass at a thin corner, no front pillar
    add(g, RB(0.4, H - 1, W - 0.6, 0.1), glassMat(light), D / 2 - 0.2, H / 2, 0);
    add(g, RB(1, H, 1, 0.2), shell, D / 2 - 0.5, H / 2, -W / 2 + 0.5);
    add(g, RB(0.35, H, 0.35, 0.1), shell, D / 2 - 0.2, H / 2, W / 2 - 0.2);
    // top I/O strip on the front edge
    add(g, RB(6, 0.25, 2.2, 0.1), M.plastic(light ? "#cfd2d8" : "#0b0c0e"), D / 2 - 5, H + 0.05, -W / 2 + 3);
  } else if (front === "wood") {
    add(g, RB(1.2, H, W, 0.3), shell, D / 2 - 0.6, H / 2, 0);
    const woodTex = canvasTex(64, 512, (c, w, h) => { c.fillStyle = "#6b4426"; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(40,20,8,${0.15 + Math.random() * 0.25})`; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); const x = Math.random() * w; c.moveTo(x, 0); c.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); c.stroke(); } });
    const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65 });
    for (let i = 0; i < 13; i++) add(g, RB(1.2, H - 3, 1.1, 0.25, 2), wood, D / 2 + 0.4, H / 2, -W / 2 + 1.6 + i * ((W - 3.2) / 12));
  } else if (front === "mesh") {
    // Corsair 4000D Airflow: an open front frame with a real see-through triangular mesh (the intake fans show behind it),
    // framed by chamfered side strips.
    for (const y of [1.2, H - 1.2]) add(g, RB(1.4, 2.4, W, 0.4), shell, D / 2 - 0.7, y, 0);
    for (const z of [-W / 2 + 1.5, W / 2 - 1.5]) add(g, RB(1.4, H, 3, 0.4), shell, D / 2 - 0.7, H / 2, z);
    const holes = canvasTex(256, 512, (c, w, h) => {
      c.fillStyle = "#ffffff"; c.fillRect(0, 0, w, h); c.fillStyle = "#000000";
      const s = 14, hh = s * 0.866;
      for (let row = 0, y = 0; y < h + hh; row++, y += hh) for (let x = -s; x < w + s; x += s) {
        const o = row % 2 ? s / 2 : 0;
        c.beginPath(); c.moveTo(x + o + 0.5, y + hh - 1.5); c.lineTo(x + o + s / 2 - 1, y + 1); c.lineTo(x + o + s - 2.5, y + hh - 1.5); c.closePath(); c.fill();
      }
    });
    holes.colorSpace = THREE.NoColorSpace;
    holes.wrapS = holes.wrapT = THREE.RepeatWrapping; holes.repeat.set(1.7, 1.7);
    const meshMat = new THREE.MeshStandardMaterial({ color: light ? "#e3e6ea" : "#23262b", alphaMap: holes, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide });
    add(g, new THREE.PlaneGeometry(W - 5.6, H - 4.4), meshMat, D / 2 + 0.72, H / 2, 0).rotation.y = Math.PI / 2;
    for (const y of [2.5, H - 2.5]) add(g, RB(0.5, 0.5, W - 5.4, 0.15, 1), shell, D / 2 + 0.55, y, 0);
    for (const z of [-W / 2 + 1.3, W / 2 - 1.3]) add(g, RB(1.6, H - 2.4, 1.6, 0.5), shell, D / 2 + 0.1, H / 2, z).rotation.y = z > 0 ? -0.5 : 0.5;
  } else {
    // NZXT H5 Flow: a clean solid face with a perforated intake strip down the side edge
    add(g, RB(1.4, H, W, 0.4), shell, D / 2 - 0.7, H / 2, 0);
    const pat = canvasTex(64, 512, (c, w, h) => {
      c.fillStyle = light ? "#d2d5da" : "#0e0f11"; c.fillRect(0, 0, w, h); c.fillStyle = light ? "#f6f7f9" : "#2a2c31";
      for (let y = 12; y < h - 12; y += 9) for (let x = 8; x < w - 4; x += 9) { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
    });
    add(g, new THREE.PlaneGeometry(4.2, H - 5), new THREE.MeshStandardMaterial({ map: pat, roughness: 0.7, metalness: 0.2 }), D / 2 + 0.02, H / 2, W / 2 - 3).rotation.y = Math.PI / 2;
    // logo plate
    const logo = canvasTex(256, 64, (c, w, h) => { c.fillStyle = light ? "rgba(0,0,0,.45)" : "rgba(255,255,255,.55)"; c.font = "bold 40px Arial"; c.fillText("ITCOM", 18, 46); });
    add(g, new THREE.PlaneGeometry(5, 1.25), new THREE.MeshStandardMaterial({ map: logo, transparent: true }), D / 2 + 0.03, 3.4, -W / 2 + 6).rotation.y = Math.PI / 2;
  }
  // glass side panel + frame
  add(g, RB(D - 0.6, H - 0.6, 0.35, 0.15, 1), glassMat(light), 0, H / 2, W / 2 - 0.2);
  for (const [w, h, x, y] of [[D, 0.9, 0, H - 0.45], [D, 0.9, 0, 0.45], [0.9, H, -D / 2 + 0.45, H / 2], [0.9, H, D / 2 - 0.45, H / 2]]) add(g, RB(w, h, 0.5, 0.15, 1), shell, x, y, W / 2 - 0.25);

  // PSU shroud
  add(g, RB(D - 1, 10, W - 1.2, 0.3), shell, 0, 5, -0.4);
  const shroudLabel = canvasTex(512, 96, (c, w, h) => { c.fillStyle = light ? "rgba(0,0,0,.35)" : "rgba(255,255,255,.35)"; c.font = "bold 54px Arial"; c.fillText("ITCOM", 8, 66); });
  add(g, new THREE.PlaneGeometry(9, 1.7), new THREE.MeshStandardMaterial({ map: shroudLabel, transparent: true }), D / 2 - 9, 5, W / 2 - 0.97);
  // PSU vents and the wattage of the chosen power supply, towards the rear of the shroud
  for (let i = 0; i < 9; i++) add(g, RB(0.32, 5.4, 0.12, 0.1, 1), M.plastic(light ? "#b9bdc4" : "#050506", 0.7), -D / 2 + 5 + i * 0.95, 5, W / 2 - 0.98);
  if (spec.psuWatt) {
    const wl = canvasTex(256, 96, (c, w, h) => { c.fillStyle = light ? "rgba(0,0,0,.5)" : "rgba(255,255,255,.55)"; c.font = "bold 50px Arial"; c.fillText(`${spec.psuWatt} W`, 6, 64); });
    add(g, new THREE.PlaneGeometry(4.6, 1.7), new THREE.MeshStandardMaterial({ map: wl, transparent: true }), -D / 2 + 17, 5, W / 2 - 0.97);
  }
  // cable grommets
  for (const y of [15, 24, 33]) add(g, RB(1, 4, 0.2, 0.4, 2), M.plastic("#08090a"), 5.2, y, -W / 2 + 0.62);

  if (withFans) {
    const fanCol = light ? "#e9eaee" : "#141518";
    const blade = light ? "#f4f5f7" : "#1b1c20";
    const rear = fan(12, { frame: fanCol, blades: blade, rgb });
    rear.rotation.y = Math.PI / 2; rear.position.set(-D / 2 + 1.8, H - 10, -1.5); g.add(rear);
    // front intake: three fans behind the 4000D mesh, two behind the H5 face
    const frontYs = front === "mesh" ? [16.5, 28.5, 40.5] : front === "glass" ? [] : [22.5, 34.5];
    for (const y of frontYs) {
      const f = fan(12, { frame: fanCol, blades: blade, rgb });
      f.rotation.y = -Math.PI / 2; f.position.set(D / 2 - 2.6, y, 0); g.add(f);
    }
    if (front === "perf") {
      // H5 Flow signature: a 120 mm fan angled on the shroud, blowing at the graphics card
      const f = fan(12, { frame: fanCol, blades: blade, rgb });
      f.rotation.set(-Math.PI / 2 + 0.42, 0, 0); f.position.set(D / 2 - 9, 11, 2.5); g.add(f);
    }
    if (front === "glass") {
      // O11 side bracket: two fans standing next to the motherboard, seen through both glass panels
      for (const y of [18.6, 30.6]) { const f = fan(12, { frame: fanCol, blades: blade, rgb }); f.rotation.y = -Math.PI / 2; f.position.set(D / 2 - 4.2, y, 0); g.add(f); }
    }
    // three 120 mm fans centred on the shroud, inside the front glass (D/2 = 22.5)
    if (front === "glass") for (const x of [-13, 0, 13]) { const f = fan(12, { frame: fanCol, blades: blade, rgb }); f.rotation.x = -Math.PI / 2; f.position.set(x, 10.6, 3); g.add(f); }
  }
  return g;
}

// Smoked tempered glass: dark tint, sharp reflections.
function glassMat(light = false) {
  return new THREE.MeshPhysicalMaterial({ color: light ? "#e6ebf2" : "#566173", transparent: true, opacity: light ? 0.05 : 0.045, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.1, depthWrite: false });
}

// Procesori: baza e gjelbër, mbulesa metalike dhe emri i modelit (lexohet kur PC-ja hapet pjesë-pjesë).
function processor(label = "") {
  const g = new THREE.Group();
  add(g, RB(4.2, 4.2, 0.2, 0.12, 1), M.pcb("#1f5a3c"), 0, 0, -0.12);
  add(g, RB(3.7, 3.7, 0.3, 0.16), M.metal("#c9ccd2", 0.25, 0.95), 0, 0, 0.05);
  const words = String(label).split(" ").filter(Boolean);
  if (words.length) {
    const t = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = "#12151b"; c.textAlign = "center"; c.font = "bold 50px Arial";
      const rows = [words.slice(0, -1).join(" "), words.slice(-1)[0]].filter(Boolean);
      rows.forEach((x, i) => c.fillText(x, w / 2, h / 2 + 16 + (i - (rows.length - 1) / 2) * 56, w - 24));
    });
    add(g, new THREE.PlaneGeometry(3.3, 3.3), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7 }), 0, 0, 0.21);
  }
  return g;
}

// Disku M.2: pllaka e hollë me çipa, kontaktet dhe etiketa. Në PC rri nën ftohësin e pllakës amë.
function m2Drive(label = "") {
  const g = new THREE.Group();
  add(g, RB(8, 2.2, 0.12, 0.04, 1), M.pcb("#12161d"), 0, 0, 0);
  add(g, RB(0.5, 1.9, 0.13, 0.02, 1), M.plastic("#8f7028", 0.7), -3.8, 0, 0);
  for (const [x, w] of [[-2.5, 1.3], [-0.6, 1.8], [2.4, 2.4]]) add(g, RB(w, 1.5, 0.16, 0.04, 1), M.plastic("#0a0b0e", 0.4), x, 0, 0.12);
  const t = canvasTex(1024, 256, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, w, 0); bg.addColorStop(0, "#16191f"); bg.addColorStop(1, "#2a303b"); c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = "#4b93ff"; c.fillRect(0, 0, 14, h);
    c.fillStyle = "#f2f4f8"; c.font = "bold 92px Arial"; c.fillText(label || "SSD", 48, 124, w - 90);
    c.fillStyle = "#aeb6c4"; c.font = "bold 52px Arial"; c.fillText("M.2 NVMe SSD", 48, 204);
  });
  add(g, RB(5.9, 1.7, 0.05, 0.02, 1), M.plastic("#16191f", 0.5), 0.9, 0, 0.22);
  add(g, new THREE.PlaneGeometry(5.8, 1.6), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }), 0.9, 0, 0.25);
  return g;
}

/* ------------------------------------------------------------------ full PC */
const sleeve = (b) => (isLight(b.caseColor || "#16171a") ? "#e9eaee" : "#17181b");
// b = { case, caseColor, mb, cpu, ram, gpu, cooler, psu, rgb }  (each a BUILD spec object, possibly null)
export function assemble(b) {
  const { W, H, D } = CASE;
  const root = new THREE.Group();
  const rgb = b.rgb || null;
  const cs = b.case || { front: "mesh" };
  const shellGroup = caseShell({ ...cs, psuWatt: b.psu?.watt }, b.caseColor || "#16171a", rgb);
  root.add(shellGroup);
  // Për konfiguruesin: ku ndodhet çdo pjesë (kamera afrohet aty) dhe cilat objekte e përbëjnë (theksohen kur zgjidhen).
  const parts = { case: [shellGroup] }, anchors = {};
  const wires = new THREE.Group(); // kabllot e brendshme: fshihen kur pjesët largohen nga njëra-tjetra
  root.add(wires);

  const zb = -W / 2 + 1.4;
  const mbX = -D / 2 + 2.2 + MB_W / 2;
  const mbY = H - 3.2 - MB_H / 2;
  if (b.mb) {
    const mb = motherboard(b.mb);
    mb.position.set(mbX, mbY, zb);
    root.add(mb);
    parts.mb = [mb]; anchors.mb = new THREE.Vector3(mbX, mbY, zb + 1);
    parts.ssd = mb.children.filter((o) => o.userData.slot === "ssd"); anchors.ssd = new THREE.Vector3(mbX + fx(8.5), mbY + fy(17.2), zb + 1);
    if (b.ram) { const r = ramSticks(b.ram, rgb); r.position.copy(mb.position); root.add(r); parts.ram = [r]; anchors.ram = new THREE.Vector3(mbX + fx(19.5), mbY + fy(8.8), zb + 3); }
  }
  const sock = new THREE.Vector3(mbX + SOCKET.x, mbY + SOCKET.y, zb + 0.7);
  if (b.cpu) { const c = processor(b.cpuLabel); c.position.copy(sock); root.add(c); parts.cpu = [c]; anchors.cpu = sock.clone(); }
  if (b.cooler) {
    if (b.cooler.kind === "aio") {
      const pump = pumpHead(b.cooler, rgb);
      pump.position.copy(sock); root.add(pump);
      parts.cooler = [pump]; anchors.cooler = new THREE.Vector3(sock.x + 7, sock.y + 5, 3);
      const rad = radiator(b.cooler.rad, b.cooler, rgb);
      rad.position.set(D / 2 - 3.5 - rad.userData.len / 2, H - 2.3, 2.2);
      root.add(rad);
      parts.cooler.push(rad);
      const end = new THREE.Vector3(rad.position.x - rad.userData.len / 2 + 1.6, H - 3.6, 2.2);
      for (const dz of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sock.x + 3, sock.y + 1.2 * dz, sock.z + 2),
          new THREE.Vector3(sock.x + 6, sock.y + 3 + dz, sock.z + 5),
          new THREE.Vector3(end.x + 2, end.y - 4, end.z + dz * 1.2),
          new THREE.Vector3(end.x, end.y, end.z + dz * 1.2),
        ]);
        parts.cooler.push(add(root, new THREE.TubeGeometry(curve, 40, 0.55, 12, false), M.plastic("#0e0f11", 0.7)));
      }
    } else {
      const c = airCooler(b.cooler, rgb);
      c.position.copy(sock); root.add(c);
      parts.cooler = [c]; anchors.cooler = new THREE.Vector3(sock.x, sock.y, sock.z + 8);
    }
  }
  if (b.gpu) {
    const gpu = graphicsCard({ ...b.gpu, label: b.gpuLabel }, rgb);
    gpu.position.set(-D / 2 + 1.2, mbY + PCIE_Y + 0.3, zb + 0.5);
    root.add(gpu);
    parts.gpu = [gpu]; anchors.gpu = new THREE.Vector3(gpu.position.x + (b.gpu.len || 260) / 20, gpu.position.y - (b.gpu.slots || 2), zb + 9);
    if (b.psu) {
      const p = gpu.userData.power.clone().add(gpu.position);
      if (cs.front === "glass") {
        // fans on the shroud (O11 style): the cable goes back through a grommet in the motherboard tray, below the board
        const tz = -W / 2 + 0.62;
        cable(wires, [p, new THREE.Vector3(p.x, p.y + 0.3, p.z + 2.2), new THREE.Vector3(p.x + 1.5, 13.2, p.z + 0.6), new THREE.Vector3(p.x + 2.5, 12.3, tz + 0.1)], 6, new THREE.Vector3(1, 0, 0), sleeve(b), 0.15);
        add(wires, RB(3.4, 1.3, 0.24, 0.3, 2), M.plastic("#07080a", 0.8), p.x + 2.5, 12.3, tz);
      } else {
        cable(wires, [p, new THREE.Vector3(p.x, p.y + 0.3, p.z + 2.2), new THREE.Vector3(p.x + 1.5, 13.5, p.z + 1.2), new THREE.Vector3(p.x + 2.5, 9.4, zb + 3.5)], 6, new THREE.Vector3(1, 0, 0), sleeve(b), 0.15);
        // rubber grommet in the PSU shroud where the cable goes through
        add(wires, RB(3.4, 0.24, 1.6, 0.1, 2), M.plastic("#07080a", 0.8), p.x + 2.5, 10.05, zb + 3.5);
      }
    }
  }
  if (b.mb && b.psu) {
    const s24 = new THREE.Vector3(mbX + fx(23.5) + 0.6, mbY + fy(13), zb + 0.9);
    cable(wires, [new THREE.Vector3(5.6, 24, zb), new THREE.Vector3(6.6, 25.5, zb + 2.6), new THREE.Vector3(6.4, s24.y, zb + 2.4), new THREE.Vector3(s24.x + 0.3, s24.y, s24.z)], 12, new THREE.Vector3(0, 1, 0), sleeve(b), 0.19);
    const eps = new THREE.Vector3(mbX + fx(2.4), mbY + fy(0.9) + 0.6, zb + 0.9);
    cable(wires, [new THREE.Vector3(eps.x - 1, H - 1.2, zb + 0.2), new THREE.Vector3(eps.x - 0.5, H - 1.6, zb + 1.8), new THREE.Vector3(eps.x, eps.y + 0.8, zb + 1.4), eps], 8, new THREE.Vector3(1, 0, 0), sleeve(b), 0.13);
  }
  anchors.psu = new THREE.Vector3(-D / 2 + 13, 6, W / 2);
  if (b.psu) {
    // Furnizimi rri i fshehur nën mbulesë dhe duket vetëm kur PC-ja hapet pjesë-pjesë.
    const psu = powerSupply(b.psu);
    psu.position.set(-D / 2 + 9.5, 0.8, 0); psu.visible = false;
    root.add(psu); parts.psu = [psu];
  }
  const drive = b.ssd && parts.mb ? m2Drive(b.ssdLabel) : null;
  if (drive) { drive.position.set(mbX + fx(8.5), mbY + fy(17.2), zb + 0.9); drive.visible = false; root.add(drive); }
  const lightCase = isLight(b.caseColor || "#16171a");
  // Neutral light inside the case (the top panel shades the key light): parts keep their own colours.
  const inside = new THREE.PointLight(0xfff4e8, lightCase ? 6 : 24, 64, 1.6);
  inside.position.set(8, H - 7, W / 2 - 2.5);
  root.add(inside);
  if (rgb) {
    // RGB is an accent: it tints the interior without flooding it
    const glowLight = new THREE.PointLight(rgb, lightCase ? 6 : 20, 55, 1.6);
    glowLight.position.set(0, 24, 3);
    root.add(glowLight);
  }
  root.children.forEach((c) => { if (!c.isMesh) compact(c); });
  root.userData.parts = parts;
  root.userData.anchors = anchors;
  root.userData.wires = wires;
  root.userData.open = openPlan({ ...parts, ssd: drive ? [drive] : [] });
  return root;
}

/* ------------------------------------------------------------------ PC-ja e hapur pjesë-pjesë */
// Ku shkon qendra e çdo pjese kur PC-ja hapet (cm), kur niset (0–1), si kthehet nga shikuesi (rrotullim x, y) dhe sa zmadhohet.
const OPEN_AT = {
  case: { at: [-22, 23.5, -24], delay: 0, turn: [0, -0.42] },
  gpu: { at: [18, 9.5, 24], delay: 0.04, turn: [-1.2, 0.12] },
  cooler: { at: [-21, 66, 4], delay: 0.1, turn: [-0.3, 0] },
  psu: { at: [-20, 5.6, 26], delay: 0.12, turn: [0, 0.22] },
  ram: { at: [39.5, 47, 14], delay: 0.16, turn: [0, -0.95] },
  cpu: { at: [5.5, 62.5, 16], delay: 0.2, turn: [-0.12, 0.3], grow: 1.75 },
  ssd: { at: [39.5, 28, 16], delay: 0.24, turn: [-0.2, 0.28], grow: 1.7 },
  mb: { at: [18, 41, 0], delay: 0.28 },
};
// Etiketa qëndron nën pjesën (cm nën qendrën e saj), që të mos e mbulojë.
const TAG_AT = { case: 2, mb: -17.8, cpu: -6.4, ram: -9.2, ssd: -3.8, gpu: -9, psu: -7, cooler: -10.5 };
const OPEN_BOX = { w: 94, h: 88, center: new THREE.Vector3(0, 33.5, 0) };
function openPlan(parts) {
  const plan = {};
  const box = new THREE.Box3(), c = new THREE.Vector3();
  for (const slot of Object.keys(OPEN_AT)) {
    const objs = (parts[slot] || []).filter(Boolean);
    if (!objs.length) continue;
    box.makeEmpty();
    objs.forEach((o) => { o.updateWorldMatrix(true, true); box.expandByObject(o); });
    box.getCenter(c);
    const { at, delay, turn = [0, 0], grow = 1 } = OPEN_AT[slot];
    plan[slot] = { objs, base: objs.map((o) => o.position.clone()), quat: objs.map((o) => o.quaternion.clone()), center: c.clone(), off: new THREE.Vector3(...at).sub(c), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], 0)), grow, delay };
  }
  return plan;
}

/* ------------------------------------------------------------------ catalogue parts */
export function buildPart(kind, spec = {}, rgb = null) {
  if (kind === "case") return caseShell(spec, spec.colors ? spec.colors[0] : "#16171a", rgb);
  if (kind === "mb") { const g = motherboard(spec); g.rotation.x = -1.2; return g; }
  if (kind === "psu") return powerSupply(spec);
  if (kind === "cooler") {
    if (spec.kind === "aio") {
      const g = new THREE.Group();
      const rad = radiator(spec.rad, spec, rgb);
      rad.rotation.z = Math.PI / 2; rad.rotation.y = -0.3; rad.position.set(0, rad.userData.len / 2 + 1, 0);
      g.add(rad);
      const pump = pumpHead(spec, rgb);
      pump.position.set(9, 3.4, 6); pump.rotation.x = -0.9;
      g.add(pump);
      return g;
    }
    const g = airCooler(spec, rgb);
    g.rotation.x = -Math.PI / 2;
    return g;
  }
  if (kind === "pc") return assemble(spec);
  return new THREE.Group();
}

/* ------------------------------------------------------------------ viewer */
// Dark product studio: graded backdrop, glossy reflective floor, key + rim lights,
// and bloom so RGB lighting glows like it does in a real build.
export function createViewer(container, opts = {}) {
  // preview: pamja e lehtë në ballinë (pa zmadhim me rrotën e miut, pa AO, scroll vertikal i lirë në telefon)
  const preview = !!opts.preview;
  // Ballina: kamera largohet kur kutia është më e ngushtë se 1.2:1, që kasa të mos pritet anash
  // (i njëjti kuadër si fotot statike assets/builds/*.webp, që shfaqen para modelit).
  const FIT_ASPECT = 1.2;
  const small = preview || (container.clientWidth || innerWidth) < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }); // skajet i zbut composer-i (MSAA 4×)
  renderer.debug.checkShaderErrors = false; // leximi i raporteve të gabimeve e ngrin faqen gjatë ngarkimit
  const maxRatio = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
  renderer.setPixelRatio(maxRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // hijet rillogariten vetëm kur ndryshon ose lëviz diçka (needsUpdate)
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const backdrop = canvasTex(1024, 1024, (c, w, h) => {
    const g = c.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, w * 0.75);
    g.addColorStop(0, "#36415a"); g.addColorStop(0.42, "#1a2132"); g.addColorStop(1, "#080a11");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  scene.background = backdrop;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  // Key from the glass side and not too high, so it reaches into the case; a front kicker lights the front panel.
  const key = new THREE.DirectionalLight(0xffffff, 2.5); key.position.set(55, 72, 100);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 40, far: 220 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04; key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight(0x9db8ff, 2.6); rim.position.set(-70, 60, -60);
  const fill = new THREE.HemisphereLight(0xdfe6ff, 0x10131a, 0.4);
  const kicker = new THREE.DirectionalLight(0xcfdcff, 1.1); kicker.position.set(100, 34, 18);
  // Drita e përparme ndizet vetëm kur PC-ja hapet: pjesët dalin nga kasa dhe duhet të lexohen të gjitha.
  const table = new THREE.DirectionalLight(0xf2f5ff, 0); table.position.set(-30, 50, 120);
  scene.add(key, rim, fill, kicker, table);

  // glossy floor: a real reflection, faded into the backdrop at the edges
  const mirror = new Reflector(new THREE.CircleGeometry(160, 64), {
    textureWidth: Math.round((container.clientWidth || 800) * 0.6),
    textureHeight: Math.round((container.clientHeight || 600) * 0.6),
    color: 0x5a6274, // a soft mirror: the reflection hints at the floor instead of doubling the PC
  });
  // Pasqyrimi vizatohet më së shumti një herë për kuadër, dhe më rrallë kur kamera rri (vetëm ventilatorët lëvizin).
  let mirrorDue = true;
  const reflect = mirror.onBeforeRender;
  mirror.onBeforeRender = (...a) => { if (mirrorDue) { mirrorDue = false; reflect(...a); } };
  mirror.rotation.x = -Math.PI / 2; mirror.position.y = -1.15;
  scene.add(mirror);
  const veilTex = canvasTex(512, 512, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    // a pool of light under the PC that falls off into the backdrop
    g.addColorStop(0, "rgba(40,50,72,.5)"); g.addColorStop(0.2, "rgba(26,33,50,.72)"); g.addColorStop(0.5, "rgba(13,16,26,.94)"); g.addColorStop(0.8, "rgba(8,10,17,1)"); g.addColorStop(1, "rgba(8,10,17,1)");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  const veil = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshBasicMaterial({ map: veilTex, transparent: true, depthWrite: false }));
  veil.rotation.x = -Math.PI / 2; veil.position.y = -1.1;
  scene.add(veil);
  const contactTex = canvasTex(256, 256, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, "rgba(0,0,0,.75)"); g.addColorStop(0.7, "rgba(0,0,0,.25)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(64, 40), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = -1.05;
  scene.add(contact);

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 42;
  controls.maxDistance = preview ? 400 : 170;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.autoRotateSpeed = preview ? 0.5 : 0.8;
  if (preview) { controls.enableZoom = false; renderer.domElement.style.touchAction = "pan-y"; }
  const HOME = new THREE.Vector3(58, 46, 108), TARGET = new THREE.Vector3(0, 21, 0);
  let fit = 1;
  const homePos = () => HOME.clone().sub(TARGET).multiplyScalar(fit).add(TARGET);
  const home = () => { tween = null; camera.position.copy(homePos()); controls.target.copy(TARGET); controls.update(); };
  // Lëvizje e butë e kamerës rreth modelit (jo përmes tij): interpolim i këndeve dhe i largësisë.
  let tween = null;
  function flyTo(pos, target, ms = 700) {
    if (reduce) { camera.position.copy(pos); controls.target.copy(target); controls.update(); return; }
    const s0 = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const s1 = new THREE.Spherical().setFromVector3(pos.clone().sub(target));
    let dth = s1.theta - s0.theta;
    if (dth > Math.PI) dth -= Math.PI * 2; else if (dth < -Math.PI) dth += Math.PI * 2;
    tween = { s0, s1, dth, t0: controls.target.clone(), t1: target.clone(), start: performance.now(), ms };
  }
  let dragging = false, lastInput = -1e9;
  controls.addEventListener("start", () => { tween = null; dragging = true; });
  controls.addEventListener("end", () => { dragging = false; lastInput = performance.now(); });
  // Kamera për çdo hap: drejtimi nga pjesa (x = para, y = lart, z = xhami) dhe largësia.
  const FOCUS = { cpu: [0.42, 0.3, 1, 60], mb: [0.3, 0.2, 1, 88], ram: [0.75, 0.3, 1, 58], gpu: [0.34, 0.1, 1, 70], cooler: [0.36, 0.3, 1, 78], ssd: [0.25, 0.26, 1, 54], psu: [0.3, 0.16, 1, 84] };
  /* Hapja pjesë-pjesë: `open` shkon nga 0 (e montuar) te 1 (e hapur); çdo pjesë niset pak pas tjetrës. */
  let open = 0, openTween = null;
  const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const partOpen = (delay) => easeIO(Math.min(1, Math.max(0, (open - delay) / 0.7)));
  const tmp = new THREE.Vector3(), turn = new THREE.Quaternion();
  function applyOpen() {
    const u = pc?.userData;
    if (!u?.open) return;
    renderer.shadowMap.needsUpdate = true;
    u.wires.visible = open < 0.03;
    if (ao) ao.enabled = LEVELS[level].ao && open < 0.03; // hijet e buta AO lënë një katror të zi në dysheme kur pjesët janë larg njëra-tjetrës
    for (const pl of Object.values(u.open)) {
      const k = partOpen(pl.delay), size = 1 + (pl.grow - 1) * k;
      tmp.copy(pl.off).multiplyScalar(k);
      turn.identity().slerp(pl.turn, k);
      // çdo objekt rrotullohet dhe zmadhohet rreth qendrës së pjesës, pastaj zhvendoset
      pl.objs.forEach((o, i) => {
        o.position.copy(pl.base[i]).sub(pl.center).multiplyScalar(size).applyQuaternion(turn).add(pl.center).add(tmp);
        o.quaternion.copy(turn).multiply(pl.quat[i]);
        o.scale.setScalar(size);
      });
    }
    table.intensity = 1.35 * open; fill.intensity = 0.4 + 0.55 * open;
    for (const k of ["psu", "ssd"]) if (u.open[k]) u.open[k].objs[0].visible = open > u.open[k].delay; // brenda PC-së rrinë të fshehura
  }
  // Qendra e një pjese në gjendjen e hapur (për etiketat dhe kamerën).
  const openAnchor = (slot, out = new THREE.Vector3()) => { const pl = pc?.userData.open?.[slot]; return pl ? out.copy(pl.center).addScaledVector(pl.off, partOpen(pl.delay)) : null; };
  function openCam() {
    const t = Math.tan((camera.fov * Math.PI) / 360);
    const d = Math.max(OPEN_BOX.h / (2 * t), OPEN_BOX.w / (2 * t * camera.aspect)) + 14;
    return new THREE.Vector3(0.1, 0.13, 1).normalize().multiplyScalar(d).add(OPEN_BOX.center);
  }
  function setOpen(on, ms = 1500) {
    const to = on ? 1 : 0;
    openSlot = null;
    controls.maxDistance = on || preview ? 400 : 170;
    controls.minDistance = on ? 24 : 42;
    const sh = key.shadow.camera, r = on ? 70 : 40;
    if (sh.right !== r) { Object.assign(sh, { left: -r, right: r, top: r + (on ? 20 : 0), bottom: -r }); sh.updateProjectionMatrix(); }
    if (reduce || !ms) { open = to; openTween = null; applyOpen(); } else openTween = { from: open, to, start: performance.now(), ms };
    if (on) flyTo(openCam(), OPEN_BOX.center, ms || 1); else flyTo(homePos(), TARGET, ms || 1);
  }
  const OPEN_NEAR = { case: 128, mb: 92, gpu: 82, cooler: 100, psu: 66, ram: 54, cpu: 44, ssd: 52 };
  let openSlot = null;
  // Kamera e gjendjes së hapur: e gjithë pamja ose vetëm pjesa e zgjedhur.
  function openView() {
    const pl = openSlot && pc?.userData.open?.[openSlot];
    if (!pl) return [openCam(), OPEN_BOX.center];
    const t = pl.center.clone().add(pl.off), k = Math.max(1, 1.15 / camera.aspect) * (30 / camera.fov);
    return [t.clone().add(new THREE.Vector3(0.28, 0.2, 1).normalize().multiplyScalar(OPEN_NEAR[openSlot] * k)), t];
  }
  function focus(slot) {
    if (openTween?.to || (open > 0.5 && !openTween)) { openSlot = slot; flyTo(...openView(), 900); return; }
    const a = pc?.userData.anchors?.[slot], f = FOCUS[slot];
    if (!a || !f) { flyTo(homePos(), TARGET); return; }
    const k = Math.max(1, 1.05 / camera.aspect) * 1.25 * (30 / camera.fov); // pjesa në qendër, me kontekst përreth; kuti e ngushtë: pak më larg
    flyTo(a.clone().add(new THREE.Vector3(f[0], f[1], f[2]).normalize().multiplyScalar(f[3] * k)), a);
  }
  // Theksim i shkurtër i pjesës së zgjedhur (drita blu ngrihet dhe shuhet).
  let pulse = null;
  function highlight(slot, ms = 1100) {
    endPulse();
    const objs = (api.isOpen && pc?.userData.open?.[slot]?.objs) || pc?.userData.parts?.[slot];
    if (!objs || slot === "case") return;
    const mats = new Set();
    objs.forEach((o) => o.traverse((n) => { const m = n.material; if (n.isMesh && m && m.emissive && m.emissive.getHex() === 0 && !m.transparent) mats.add(m); }));
    if (mats.size) pulse = { mats: [...mats], start: performance.now(), ms };
  }
  function endPulse() { if (pulse) pulse.mats.forEach((m) => m.emissive.setRGB(0, 0, 0)); pulse = null; }
  camera.position.copy(homePos()); controls.target.copy(TARGET); controls.update();

  let composer = null, bloom = null, ao = null, output = null;
  try {
    // multisampled target: the composer otherwise loses the canvas anti-aliasing
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    if (!small) {
      // contact shadows where parts meet; see-through materials are left out of the AO depth pass
      ao = new GTAOPass(scene, camera, 1, 1, undefined, { radius: 2.2, distanceExponent: 1.4, thickness: 1.5, scale: 1, samples: 12 });
      ao.blendIntensity = 0.85;
      const hide = ao.overrideVisibility.bind(ao);
      ao.overrideVisibility = () => { hide(); scene.traverse((o) => { if (o.isMesh && (o.material.transparent || o.userData.noAO)) o.visible = false; }); };
      composer.addPass(ao);
    }
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.34, 0.32, 2.2);
    composer.addPass(bloom);
    composer.addPass((output = new OutputPass()));
  } catch (e) { composer = null; }

  let pc = null, spin = [], retired = [];
  function disposeTree(o) {
    o.traverse((n) => {
      if (n.geometry && !n.geometry.userData.shared) n.geometry.dispose();
      if (n.material) [].concat(n.material).forEach((m) => { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); if (m.alphaMap) m.alphaMap.dispose(); m.dispose(); });
    });
  }
  function setBuild(b) {
    endPulse();
    // PC-ja e vjetër lirohet pasi të jetë vizatuar e reja: kështu programet e kartelës grafike ripërdoren, jo rikompilohen.
    const next = assemble(b);
    if (pc) { scene.remove(pc); retired.push(pc); }
    pc = next;
    renderer.shadowMap.needsUpdate = true; mirrorDue = true;
    const light = isLight(b.caseColor || "#16171a");
    if (bloom) bloom.strength = light ? 0.2 : 0.34;
    renderer.toneMappingExposure = light ? 0.86 : 1.08; // white cases need less exposure to keep their detail
    spin = [];
    pc.traverse((o) => {
      if (o.userData.spin) spin.push(o);
      if (!o.isMesh) return;
      const m = o.material;
      o.castShadow = !m.transparent && !(m.emissiveIntensity > 1);
      o.receiveShadow = !m.transparent;
      if (!m.transparent) m.envMapIntensity = (m.userData.env || 1) * (light ? 0.4 : 0.6); // deep blacks, clear case edges, less glare on white
    });
    scene.add(pc);
    if (open) applyOpen();
  }

  let width = 0, height = 0;
  /* Cilësia përshtatet vetë me pajisjen: nëse kuadrot vonohen, së pari hiqen hijet e buta, pastaj ulet pak rezolucioni. */
  const LEVELS = [{ ao: true, k: 1 }, { ao: false, k: 1 }, { ao: false, k: 0.8 }, { ao: false, k: 0.64 }, { ao: false, k: 0.5 }];
  const ratioAt = (l) => Math.min(maxRatio, Math.max(maxRatio >= 1.5 ? 1 : 0.75, maxRatio * LEVELS[l].k)); // në ekrane të imta kurrë nën 1, që modeli të mos duket i trashë
  const memo = preview ? "itcom-3d-p" : "itcom-3d";
  let level = small ? 1 : 0;
  if (opts.quality !== "max") try { level = Math.min(LEVELS.length - 1, Math.max(level, Number(sessionStorage.getItem(memo)) || 0)); } catch { /* pa memorie */ }
  function setLevel(l) {
    level = l;
    if (ao) ao.enabled = LEVELS[l].ao && open < 0.03;
    if (renderer.getPixelRatio() !== ratioAt(l)) {
      renderer.setPixelRatio(ratioAt(l));
      if (composer) composer.setPixelRatio(ratioAt(l));
    }
    try { sessionStorage.setItem(memo, l); } catch { /* pa memorie */ }
  }
  const meter = { t: [], from: 0, before: 0, start: 0, tries: 0, off: opts.quality === "max" };
  function measure(now, gap) {
    if (meter.off || document.hidden) return;
    if (!meter.from) meter.from = now;
    meter.t.push(gap);
    if (meter.t.length < 30 && (now - meter.from < 1500 || meter.t.length < 6)) return;
    const mid = meter.t.sort((a, b) => a - b)[meter.t.length >> 1];
    meter.t = []; meter.from = 0;
    if (meter.before && mid > meter.before * 0.9) {
      // ulja nuk ndihmoi (p.sh. ekrani është 30 Hz për kursim baterie): kthehet cilësia
      if (++meter.tries > 1) { setLevel(meter.start); meter.off = true; return; }
    } else meter.tries = 0;
    let l = level + 1;
    while (l < LEVELS.length && ratioAt(l) === ratioAt(level) && !(LEVELS[level].ao && ao)) l++;
    if (mid <= 23 || l >= LEVELS.length) { meter.before = 0; return; } // mbi ~43 kuadro/s: mjaft e rrjedhshme
    if (!meter.before) meter.start = level;
    meter.before = mid;
    setLevel(l);
  }
  function resize() {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    if (w === width && h === height) return;
    width = w; height = h;
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = !preview && w < 520 ? 38 : 30;
    camera.updateProjectionMatrix();
    const ms = preview ? 0.45 : 0.6; // pasqyrimi i dyshemesë: më i lehtë në ballinë
    mirror.getRenderTarget().setSize(Math.max(1, Math.round(w * ms)), Math.max(1, Math.round(h * ms)));
    if (preview) {
      const k = Math.max(1, FIT_ASPECT / camera.aspect);
      if (k !== fit && !open && !openTween) { camera.position.sub(controls.target).multiplyScalar(k / fit).add(controls.target); fit = k; controls.update(); }
      else fit = k;
    }
    if (openTween?.to || (open && !openTween)) {
      const [p, t] = openView();
      if (tween) flyTo(p, t, 700); else { camera.position.copy(p); controls.target.copy(t); controls.update(); }
    }
    mirrorDue = true;
    if (frames && !hold) draw(); // pa kuadër bosh pas ndryshimit të madhësisë
  }
  let running = true, last = performance.now(), ticked = last, frames = 0, hold = false;
  const ro = new ResizeObserver(resize);
  resize();
  setLevel(level);
  ro.observe(container);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function draw(dt) {
    controls.update(dt);
    if (composer) composer.render(); else renderer.render(scene, camera);
    if (retired.length) { retired.forEach(disposeTree); retired = []; }
    if (!frames++ && opts.onFirstFrame) opts.onFirstFrame();
    if (api.onDraw) api.onDraw();
  }
  // Vendi i çdo pjese në ekran (px brenda pamjes), për etiketat HTML.
  function places() {
    const w = width, h = height, out = {};
    for (const slot of Object.keys(pc?.userData.open || {})) {
      const v = openAnchor(slot); v.y += TAG_AT[slot]; v.project(camera);
      out[slot] = { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, in: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
    }
    return out;
  }
  function loop(now) {
    raf = running ? requestAnimationFrame(loop) : 0;
    if (!running) return;
    const gap = now - ticked; ticked = now;
    if (hold) return;
    // Lëvizjet (hapja, kamera, gishti ose mausi) shkojnë me shpejtësinë e plotë të ekranit; kur sillen vetëm ventilatorët mjaftojnë ~30 kuadro/s.
    const moving = !!(openTween || tween || pulse || dragging || now - lastInput < 900 || (controls.autoRotate && !coarse));
    if (!moving && now - last < 30) return;
    if (moving) measure(now, gap);
    if (moving || ++still % 4 === 0) mirrorDue = true;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!reduce) spin.forEach((r) => { r.rotation.z += dt * 9; });
    if (openTween) {
      const k = Math.min(1, (now - openTween.start) / openTween.ms);
      open = openTween.from + (openTween.to - openTween.from) * k;
      if (k >= 1) openTween = null;
      applyOpen();
    }
    if (tween) {
      const k = Math.min(1, (now - tween.start) / tween.ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const sp = new THREE.Spherical(tween.s0.radius + (tween.s1.radius - tween.s0.radius) * e, tween.s0.phi + (tween.s1.phi - tween.s0.phi) * e, tween.s0.theta + tween.dth * e);
      controls.target.lerpVectors(tween.t0, tween.t1, e);
      camera.position.setFromSpherical(sp).add(controls.target);
      if (k >= 1) tween = null;
    }
    if (pulse) {
      const k = Math.max(0, (now - pulse.start) / pulse.ms);
      if (k >= 1) endPulse();
      else { const v = Math.sin(k * Math.PI) * 0.26; pulse.mats.forEach((m) => m.emissive.setRGB(0.05 * v, 0.42 * v, 1.0 * v)); }
    }
    draw(dt);
  }
  const coarse = matchMedia("(pointer: coarse)").matches;
  let still = 0, raf = 0;
  // Përgatit programet e kartelës grafike (modeli dhe efektet) pa e ngrirë faqen; ndërkohë mbetet fotoja e konfigurimit.
  async function warm() {
    if (!renderer.compileAsync || !pc) return;
    const rest = () => new Promise((ok) => setTimeout(ok, 8)); // faqja merr frymë mes hapave
    const compile = (what) => {
      const before = renderer.getRenderTarget();
      if (composer) renderer.setRenderTarget(composer.renderTarget1); // programet varen nga vendi ku vizatohet
      try { return renderer.compileAsync(what, camera); } finally { renderer.setRenderTarget(before); }
    };
    hold = true;
    try {
      const effects = new THREE.Scene(), quad = new THREE.PlaneGeometry(1, 1);
      const mats = [bloom?.materialHighPassFilter, ...(bloom?.separableBlurMaterials || []), bloom?.compositeMaterial, bloom?.blendMaterial];
      if (ao?.enabled) mats.push(ao.normalMaterial, ao.gtaoMaterial, ao.pdMaterial, ao.copyMaterial, ao.blendMaterial);
      mats.forEach((m) => { if (m) effects.add(new THREE.Mesh(quad, m)); });
      const jobs = [compile(scene)];
      await rest();
      jobs.push(compile(effects));
      await Promise.race([Promise.all(jobs), new Promise((ok) => setTimeout(ok, 8000))]);
      // pa përpilim paralel në shfletues, pritja ndahet: një program për hap, jo të gjithë brenda kuadrit të parë
      const settle = async () => { for (const p of [...renderer.info.programs]) { await rest(); p.getUniforms(); } };
      await settle();
      quad.dispose();
      if (composer) {
        // ngjyrat përfundimtare dhe hijet: një vizatim 1×1 px, që kuadri i parë i vërtetë të gjejë gjithçka gati
        output.renderToScreen = true; output.render(renderer, null, composer.renderTarget2);
        await rest();
        const dot = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
        mirrorDue = false; renderer.shadowMap.needsUpdate = true;
        renderer.setRenderTarget(dot); renderer.render(scene, camera); renderer.setRenderTarget(null);
        dot.dispose(); mirrorDue = true;
        await settle();
      }
    } catch (e) { renderer.setRenderTarget(null); console.warn("3D: përgatitja u kapërcye", e); }
    hold = false; last = ticked = performance.now();
  }
  const api = {
    onDraw: null,
    setBuild,
    setOpen,
    places,
    get isOpen() { return openTween ? openTween.to === 1 : open > 0.5; },
    setAutoRotate(v) { controls.autoRotate = !!v && !reduce; },
    resetView: () => (api.isOpen ? focus(null) : flyTo(homePos(), TARGET)),
    homeNow: home,
    focus,
    highlight,
    snapshot: (type = "image/jpeg", q = 0.85) => { mirrorDue = true; draw(); return renderer.domElement.toDataURL(type, q); },
    warm,
    get level() { return level; },
    // one frame without starting the loop: compiles the shaders while the model is still off screen
    renderOnce: () => { mirrorDue = true; draw(); },
    pause() { running = false; cancelAnimationFrame(raf); raf = 0; },
    resume() { if (!running) { running = true; last = ticked = performance.now(); meter.t = []; meter.from = 0; raf = requestAnimationFrame(loop); } },
    dispose() { api.pause(); ro.disconnect(); controls.dispose(); if (pc) disposeTree(pc); composer?.dispose?.(); renderer.dispose(); renderer.domElement.remove(); },
  };
  raf = requestAnimationFrame(loop);
  return api;
}
