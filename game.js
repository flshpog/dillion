(() => {
"use strict";
const PROMPTS = window.DILLION_PROMPTS;
const $ = (id) => document.getElementById(id);
const app = $("app");

/* ───────── tiers ───────── */
const TIERS = [
  { name: "PLANKTON", pts: 10,  hex: "#8fa3c4", emoji: ":white_large_square:", flavor: ["The first thing everyone thinks of.", "Shallow water. Very popular."] },
  { name: "SCHOOLER", pts: 30,  hex: "#4de3ff", emoji: ":blue_square:", flavor: ["Swimming with the school.", "Solid. A few of you got this one."] },
  { name: "RARE",     pts: 60,  hex: "#ff5252", emoji: ":red_square:", flavor: ["Now we're getting somewhere.", "Not many of you knew that one."] },
  { name: "DEEP CUT", pts: 85,  hex: "#9d7bff", emoji: ":purple_square:", flavor: ["Okay, who even knows that?", "Seriously deep. The pressure's rising."] },
  { name: "DILLION",  pts: 100, hex: "#ffd166", emoji: ":yellow_square:", flavor: ["One in a dillion.", "Trench dweller. Absolutely unhinged."] },
];
const MISS = { name: "OUT OF AIR", hex: "#5d739c", emoji: ":black_large_square:" };
const BANDS = [
  { min: 0,   max: 150,  t: 0, line: "Plankton. Plenty of ocean left down there." },
  { min: 151, max: 250,  t: 1, line: "Schooler. Swimming with the school." },
  { min: 251, max: 350,  t: 2, line: "Rare. Below the thermocline. Nice." },
  { min: 351, max: 449,  t: 3, line: "Deep cut. Seriously deep dive." },
  { min: 450, max: 9999, t: 4, line: "One in a dillion. Trench dweller. Absurd." },
];
const SCALE = 2;         // px per metre (matches the 100m = 200px ruler)
const SECONDS = 25;

/* pixel icons */
const ICONS = [
  ["........", "..x...x.", "...x....", "x.....x.", "....x...", "..x...x.", "........", "........"],
  ["........", "..xxx...", ".xxxxx.x", "xxxxxxxx", ".xxxxx.x", "..xxx...", "........", "........"],
  ["...xx...", "..xxxx..", "..xxxx..", "..xxxx..", ".x.xx.x.", "..x..x..", ".x....x.", "x......x"],
  ["..x.....", ".xx.....", "xxxxxxx.", "xxxxxxxx", "xxxxxxxx", "x.x.x.xx", ".xxxxxx.", "........"],
  ["...xx...", "..xxxx..", "..xxxx..", "..xxxx..", "..xxxx..", "..xxxx..", "..xxxx..", "...xx..."],
];
function iconSVG(map, color, size) {
  const h = map.length, w = map[0].length;
  let r = "";
  map.forEach((row, y) => [...row].forEach((c, x) => { if (c === "x") r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }));
  return `<svg viewBox="0 0 ${w} ${h}" width="${size}" height="${size}" fill="${color}" shape-rendering="crispEdges">${r}</svg>`;
}
const tierIcon = (t, size) => t < 0 ? iconSVG(["........", "..xxxx..", ".x....x.", ".x.xx.x.", ".x....x.", "..xxxx..", "........", "........"], MISS.hex, size) : iconSVG(ICONS[t], TIERS[t].hex, size);

/* pickle mascot + boat */
const PICKLE = ["...dddd...", "..dggggd..", ".dggggggd.", ".dgeggegd.", ".dgpggpgd.", ".dggggggd.", ".dgGggGgd.", ".dggggggd.", ".dgggGggd.", ".dggggggd.", ".dgGggggd.", ".dggggggd.", "..dggggd..", "..dggggd..", "...dddd..."];
const PAL = { d: "#2b6f2c", g: "#6fcf55", G: "#3f9a3a", e: "#ffffff", p: "#0b1526" };
function pickleSVG() {
  let r = "";
  PICKLE.forEach((row, y) => [...row].forEach((c, x) => { if (PAL[c]) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${PAL[c]}"/>`; }));
  return `<svg viewBox="0 0 10 15" width="100%" height="100%" shape-rendering="crispEdges">${r}</svg>`;
}
$("pickle").innerHTML = pickleSVG();
$("boat").innerHTML = `<svg viewBox="0 0 64 32" width="100%" height="100%" shape-rendering="crispEdges">
<rect x="31" y="2" width="2" height="22" fill="#0b1526"/><rect x="22" y="3" width="9" height="5" fill="#ff5d8f"/><rect x="20" y="4" width="2" height="3" fill="#ff5d8f"/>
<rect x="24" y="16" width="16" height="9" fill="#0b1526"/><rect x="28" y="18" width="4" height="4" fill="#4a6a8a"/><rect x="42" y="20" width="14" height="5" fill="#0b1526"/>
<rect x="2" y="25" width="58" height="3" fill="#0b1526"/><rect x="6" y="28" width="50" height="3" fill="#0b1526"/><rect x="0" y="24" width="4" height="2" fill="#0b1526"/></svg>`;

/* ───────── world / scene ───────── */
const world = $("world"), ticksEl = $("ticks"), youEl = $("you");
let H = innerHeight, youY = Math.round(H * 0.26);
const homeDepth = () => -Math.round((H * 0.27) / SCALE);   // on the home screen the sea sits lower
function layout() {
  H = innerHeight; youY = Math.round(H * 0.26);
  document.documentElement.style.setProperty("--surf", youY + "px");
  youEl.style.top = (youY - 8) + "px";
  setDepth(app.dataset.screen === "home" ? homeDepth() : depth);
}
const ZONES = [[150, "light starts to fade"], [320, "sunlight gives up around here"], [650, "the twilight zone"], [1000, "THE MIDNIGHT ZONE"], [1600, "anglerfish country"],
  [2400, "the water is 2°C and pitch black"], [3000, "THE ABYSSAL ZONE"], [3800, "nothing but flat silt for miles"], [5000, "deeper than most subs survive"],
  [6000, "THE HADAL ZONE"], [6800, "the trench floor. nowhere left to sink."]];
$("zones").innerHTML = ZONES.map(([m, t]) => `<div class="zone" style="top:${m * SCALE}px">── ${t} ──</div>`).join("");
(function seedScene() {
  const f = $("fishes"); let h = "";
  for (let i = 0; i < 150; i++) {
    const top = 120 + Math.random() * 13800, dur = 30 + Math.random() * 70, dl = -Math.random() * dur, sc = 0.7 + Math.random() * 1.1;
    h += `<i class="fish" style="top:${top}px;width:${Math.round(22 * sc)}px;height:${Math.round(10 * sc)}px;animation-duration:${dur}s;animation-delay:${dl}s"></i>`;
  }
  f.innerHTML = h;
  let b = "";
  for (let i = 0; i < 16; i++) { const s = 3 + Math.random() * 7; b += `<i class="bub" style="left:${Math.random() * 100}%;width:${s}px;height:${s}px;animation-duration:${7 + Math.random() * 9}s;animation-delay:${-Math.random() * 12}s"></i>`; }
  $("bubbles").innerHTML = b;
})();

let depth = 0, tween = null;
function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
function setDepth(d) {
  depth = d;
  world.style.transform = `translateY(${-d * SCALE}px)`;
  $("depth-v").textContent = fmt(Math.max(0, d)) + "m";
  let h = "";
  const lo = Math.max(0, Math.floor((d - youY / SCALE) / 100) * 100), hi = d + (H - youY) / SCALE;
  for (let m = lo; m <= hi && m <= 7400; m += 100) {
    const y = youY + (m - d) * SCALE;
    h += `<div class="tick maj" style="top:${y}px"><b>${m ? "-" + fmt(m) + "m" : "0m"}</b></div>`;
    for (let k = 1; k < 5; k++) { const yy = y + (k * 20) * SCALE; if (m + k * 20 <= hi) h += `<div class="tick" style="top:${yy}px"></div>`; }
  }
  ticksEl.innerHTML = h;
}
function tweenDepth(to, ms, done) {
  if (tween) cancelAnimationFrame(tween);
  const from = depth, t0 = performance.now();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || ms <= 0) { setDepth(to); done && done(); return; }
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    setDepth(from + (to - from) * e);
    if (k < 1) tween = requestAnimationFrame(step); else { tween = null; done && done(); }
  };
  tween = requestAnimationFrame(step);
}
addEventListener("resize", layout);

/* ───────── answer matching ───────── */
const deburr = (s) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
const spaced = (s) => deburr(String(s)).toLowerCase().replace(/['’`]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const compact = (s) => spaced(s).replace(/ /g, "");
function variants(p, s) {
  const sp = spaced(s), out = [sp.replace(/ /g, "")];
  if (sp.startsWith("the ")) out.push(sp.slice(4).replace(/ /g, ""));
  if (p._strip) { const st = sp.replace(p._strip, ""); if (st !== sp) { out.push(st.replace(/ /g, "")); } }
  return [...new Set(out.filter(Boolean))];
}
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur[j] = v; if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
const allow = (L) => L <= 3 ? 0 : L <= 7 ? 1 : L <= 13 ? 2 : 3;
function indexPrompt(p) {
  if (p._idx) return;
  p._strip = p.strip ? new RegExp(p.strip, "i") : null;
  p._idx = new Map(); p._keys = [];
  for (const a of p.answers) {
    for (const nm of [a.n, ...a.a]) for (const k of variants(p, nm)) { if (!p._idx.has(k)) { p._idx.set(k, a); p._keys.push(k); } }
  }
  p._block = (p.block || []).map(compact);
  p._reject = (p.reject || []).map((r) => ({ keys: r.names.map(compact), msg: r.msg }));
}
function resolve(p, q) {
  indexPrompt(p);
  const vs = variants(p, q);
  if (!vs.length) return { type: "none" };
  for (const v of vs) if (p._block.includes(v)) return { type: "none" };
  for (const v of vs) { const a = p._idx.get(v); if (a) return { type: "ok", a }; }
  for (const r of p._reject) for (const v of vs) for (const k of r.keys) if (lev(v, k, 1) <= 1 && v.length > 3) return { type: "reject", msg: r.msg };
  const q0 = vs[0], max = allow(q0.length);
  if (!max) return { type: "none" };
  let best = max + 1, hits = new Set();
  for (const k of p._keys) {
    if (k[0] !== q0[0]) continue;
    const d = lev(q0, k, max);
    if (d < best) { best = d; hits = new Set([p._idx.get(k)]); } else if (d === best && d <= max) hits.add(p._idx.get(k));
  }
  if (best <= max && hits.size === 1) return { type: "ok", a: [...hits][0] };
  return { type: "none" };
}

/* ───────── state / storage ───────── */
const KEY = "dillion-v1";
let store = { played: 0, total: 0, best: 0, streak: 0, lastDay: "", last: null };
try { Object.assign(store, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
const saveStore = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };
const dayStr = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

let G = null, timerId = null, secsLeft = SECONDS, tEnd = 0;
function show(screen) { app.dataset.screen = screen; }
function homeStat() {
  $("home-stat").textContent = store.played ? `STREAK ${store.streak} · PLAYED ${store.played} · BEST ${store.best}` : "";
}

function pipsRender() {
  let h = "";
  for (let i = 0; i < 7; i++) {
    const r = G.rounds[i];
    const style = r ? `style="background:${r.t < 0 ? MISS.hex : TIERS[r.t].hex};border-color:#fff5"` : "";
    h += `<i class="${i === G.i && !r ? "cur" : ""}" ${style}></i>`;
  }
  $("pips").innerHTML = h;
  $("pips-label").textContent = G.done ? "DIVE COMPLETE" : `PROMPT ${G.i + 1} OF 7`;
}

function startDive() {
  G = { i: 0, score: 0, rounds: [], done: false };
  $("score-v").textContent = "0";
  tweenDepth(0, depth < 0 ? 1100 : 0);
  showPrompt();
}

function showPrompt() {
  const p = PROMPTS[G.i];
  indexPrompt(p);
  $("rnd").textContent = `PROMPT ${G.i + 1} OF 7`;
  $("prompt").textContent = p.text;
  $("hint").textContent = p.hint ? `▼ ${p.hint} ▼` : "▼ rarer answers sink deeper ▼";
  $("answer").value = ""; $("msg").className = "msg"; $("msg").textContent = "";
  pipsRender(); show("play");
  const c = $("card"); c.style.animation = "none"; void c.offsetWidth; c.style.animation = "";
  startTimer();
  setTimeout(() => $("answer").focus(), 60);
}

function startTimer() {
  clearInterval(timerId);
  tEnd = performance.now() + SECONDS * 1000;
  const tick = () => {
    const left = Math.max(0, (tEnd - performance.now()) / 1000);
    secsLeft = left;
    $("secs").textContent = Math.ceil(left);
    $("ring").style.strokeDashoffset = String(119.4 * (1 - left / SECONDS));
    $("drain").style.width = (left / SECONDS * 100) + "%";
    $("dock").classList.toggle("hot", left <= 8);
    if (left <= 0) { clearInterval(timerId); finishRound(null); }
  };
  tick(); timerId = setInterval(tick, 200);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function flash(text) {
  const m = $("msg"); m.textContent = text; m.className = "msg on";
  clearTimeout(flash.t); flash.t = setTimeout(() => (m.className = "msg"), 2600);
  const inp = $("answer"); inp.classList.remove("shake"); void inp.offsetWidth; inp.classList.add("shake");
}

function submit() {
  if (app.dataset.screen !== "play") return;
  const q = $("answer").value.trim();
  if (!q) return;
  const r = resolve(PROMPTS[G.i], q);
  if (r.type === "ok") return finishRound(r.a, q);
  const shown = q.length > 28 ? q.slice(0, 27) + "…" : q;
  flash(r.type === "reject" ? `"${shown}": ${r.msg}` : `"${shown}": no echo. try again`);
  $("answer").select();
}

function finishRound(ans) {
  clearInterval(timerId);
  const miss = !ans;
  const t = miss ? -1 : ans.t, pts = miss ? 0 : TIERS[t].pts;
  G.rounds.push({ t, pts, name: miss ? "" : ans.n, p: G.i });
  G.score += pts;
  const last = G.i === 6;
  const col = miss ? MISS.hex : TIERS[t].hex;
  $("l-icon").innerHTML = tierIcon(t, 64); $("l-icon").style.color = col;
  $("l-tier").textContent = miss ? MISS.name : TIERS[t].name; $("l-tier").style.color = col;
  $("l-ans").textContent = miss ? "no answer" : `“${ans.n}”`;
  $("l-pts").innerHTML = miss ? `<span style="color:${col}">+0 PTS</span> · no sink` : `<span style="color:${col}">+${pts} PTS</span> · sink ${fmt(pts * 10)}m`;
  const fl = miss ? "The air ran out. Nothing came back." : TIERS[t].flavor[Math.floor(Math.random() * TIERS[t].flavor.length)];
  $("l-sub").textContent = fl;
  $("next").textContent = last ? "SURFACE ▲" : "DESCEND ▼";
  pipsRender(); show("landed");
  const from = depth;
  tweenDepth(from + pts * 10, 1800);
  countTo($("score-v"), G.score - pts, G.score, 900);
}
function countTo(el, a, b, ms) {
  const t0 = performance.now();
  const f = (n) => { const k = Math.min(1, (n - t0) / ms); el.textContent = String(Math.round(a + (b - a) * k)); if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

function next() {
  if (G.i >= 6) return finishDive();
  G.i++; showPrompt();
}

function finishDive() {
  G.done = true;
  const today = dayStr();
  if (store.lastDay !== today) {
    const y = new Date(); y.setDate(y.getDate() - 1);
    store.streak = store.lastDay === dayStr(y) ? store.streak + 1 : 1;
    store.lastDay = today;
  }
  store.played++; store.total += G.score; store.best = Math.max(store.best, G.score);
  store.last = { score: G.score, depth: Math.round(depth), rounds: G.rounds, n: store.played };
  saveStore();
  pipsRender(); renderResults(store.last); show("results");
  $("results").scrollTop = 0;
}

/* ───────── results ───────── */
let lastRes = null;
function renderResults(res) {
  lastRes = res;
  $("r-score").textContent = res.score;
  $("r-depth").textContent = "-" + fmt(res.rounds.reduce((s, r) => s + r.pts * 10, 0)) + "m";
  const band = BANDS.find((b) => res.score >= b.min && res.score <= b.max) || BANDS[0];
  $("r-verdict").textContent = band.line;
  $("r-bearing").innerHTML = BANDS.map((b) => {
    const rng = b.max > 1000 ? `${b.min}+` : `${b.min}-${b.max}`;
    return `<li class="${b === band ? "me" : ""}">${tierIcon(b.t, 14)}<b style="color:${TIERS[b.t].hex}">${rng}</b><span>${b.line}</span></li>`;
  }).join("");
  // dive log chart
  const X = (i) => 56 + i * 52, Y0 = 26, sc = 130 / 1000;
  let c = `<g stroke="#7d93b838" stroke-dasharray="3 3" stroke-width="1">`;
  for (let k = 0; k <= 4; k++) { const y = Y0 + k * 32.5; c += `<line x1="40" x2="410" y1="${y}" y2="${y}"/>`; }
  c += `</g><g fill="#4a6188" font-family="VT323,monospace" font-size="11">`;
  for (let k = 0; k <= 4; k++) c += `<text x="2" y="${Y0 + k * 32.5 + 4}">${k ? "-" + k * 250 : "0m"}</text>`;
  c += `</g>`;
  res.rounds.forEach((r, i) => {
    const col = r.t < 0 ? MISS.hex : TIERS[r.t].hex, y = Y0 + r.pts * 10 * sc;
    c += `<line x1="${X(i)}" x2="${X(i)}" y1="${Y0}" y2="${y}" stroke="${col}" stroke-opacity=".6"/><rect x="${X(i) - 4}" y="${y - 4}" width="8" height="8" fill="${col}"/>`;
    c += `<text x="${X(i)}" y="178" fill="#4a6188" font-family="VT323,monospace" font-size="13" text-anchor="middle">${i + 1}</text>`;
  });
  $("r-chart").innerHTML = c;
  // the catch
  $("r-catch").innerHTML = res.rounds.map((r, i) => {
    const col = r.t < 0 ? MISS.hex : TIERS[r.t].hex;
    return `<div class="round" data-i="${i}"><button><span class="n">${i + 1}</span><span class="ic">${tierIcon(r.t, 18)}</span><span class="q">${esc(PROMPTS[i].text)}</span><span class="a">${r.name ? esc(r.name) : "—"}</span><span class="p" style="color:${col}">${r.pts}</span></button><div class="all"></div></div>`;
  }).join("");
  $("r-log").innerHTML = `STREAK ${store.streak} · PLAYED ${store.played} · AVG ${store.played ? Math.round(store.total / store.played) : 0} · BEST ${store.best}`;
}

$("r-catch").addEventListener("click", (e) => {
  const btn = e.target.closest(".round > button"); if (!btn) return;
  const row = btn.parentElement, open = row.classList.toggle("open");
  if (open && !row.dataset.built) { row.dataset.built = "1"; buildAll(row, +row.dataset.i); }
});
function buildAll(row, i) {
  const p = PROMPTS[i], mine = lastRes.rounds[i].name;
  const counts = [0, 0, 0, 0, 0]; p.answers.forEach((a) => counts[a.t]++);
  const box = row.querySelector(".all");
  box.innerHTML = `<div class="chips"></div><input class="search" placeholder="Search all answers…" aria-label="Search all answers"><div class="list"></div>`;
  const chips = box.querySelector(".chips"), list = box.querySelector(".list"), search = box.querySelector(".search");
  let filter = -1;
  const sorted = [...p.answers].sort((a, b) => b.t - a.t || a.n.localeCompare(b.n));
  const draw = () => {
    const q = spaced(search.value);
    const rows = sorted.filter((a) => (filter < 0 || a.t === filter) && (!q || spaced(a.n).includes(q) || a.a.some((x) => spaced(x).includes(q))));
    list.innerHTML = rows.map((a) => `<div class="${a.n === mine ? "you" : ""}"><span>${tierIcon(a.t, 12)} ${esc(a.n)}</span><small style="color:${TIERS[a.t].hex}">+${TIERS[a.t].pts}</small></div>`).join("") || `<div><span>nothing down there</span></div>`;
  };
  const mk = () => {
    chips.innerHTML = `<button class="chip ${filter < 0 ? "on" : ""}" data-f="-1">All ${p.answers.length}</button>` +
      [4, 3, 2, 1, 0].filter((t) => counts[t]).map((t) => `<button class="chip ${filter === t ? "on" : ""}" data-f="${t}" style="${filter === t ? "" : `color:${TIERS[t].hex};border-color:${TIERS[t].hex}66`}">${TIERS[t].name.split(" ")[0]} ${counts[t]}</button>`).join("");
  };
  chips.addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; filter = +b.dataset.f; mk(); draw(); });
  search.addEventListener("input", draw);
  mk(); draw();
}

function shareText() {
  const r = lastRes;
  return `Dillion #${r.n || store.played || 1} :cucumber:  
${r.score}
${r.rounds.map((x) => (x.t < 0 ? MISS.emoji : TIERS[x.t].emoji)).join("")}
https://dillion.fishpog.lol`;
}
async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); return true; } catch (e) {}
  const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} ta.remove(); return ok;
}
function flashBtn(btn, text) { const o = btn.dataset.o || btn.textContent; btn.dataset.o = o; btn.textContent = text; setTimeout(() => (btn.textContent = o), 1500); }
$("copy").addEventListener("click", async () => flashBtn($("copy"), (await copyText(shareText())) ? "COPIED!" : "COPY FAILED"));
$("share").addEventListener("click", async () => {
  if (navigator.share) { try { await navigator.share({ text: shareText() }); return; } catch (e) { if (e.name === "AbortError") return; } }
  flashBtn($("share"), (await copyText(shareText())) ? "COPIED_" : "FAILED_");
});
$("again").addEventListener("click", () => { document.querySelectorAll(".round").forEach((r) => { r.classList.remove("open"); delete r.dataset.built; }); startDive(); });

/* ───────── wiring ───────── */
$("begin").addEventListener("click", startDive);
$("dive").addEventListener("click", submit);
$("answer").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); submit(); } });
$("next").addEventListener("click", next);
const menu = $("menu");
$("menu-btn").addEventListener("click", () => menu.showModal());
$("menu-x").addEventListener("click", () => menu.close());
menu.addEventListener("click", (e) => { if (e.target === menu) menu.close(); });
menu.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => {
  menu.close();
  if (b.dataset.go === "home") { clearInterval(timerId); tweenDepth(homeDepth(), 0); homeStat(); show("home"); }
  else if (store.last) { clearInterval(timerId); renderResults(store.last); tweenDepth(store.last.depth, 0); show("results"); }
}));
addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.repeat && app.dataset.screen === "landed" && !menu.open) next();
});

layout(); setDepth(homeDepth()); homeStat();
})();
