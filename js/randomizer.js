/* ==================================================================
   randomizer.js — practice-run type draft with a slot-machine reveal.
   2–6 players, 6 types each. Even odds, or weighted by a real
   tournament bag (12 players × 6 draws = 72 balls).
   ================================================================== */
"use strict";

// Type counts from a 12-player tournament bag (72 balls total).
const DRAFT_BAG = {
  Water: 14, Normal: 8, Flying: 5, Grass: 5, Psychic: 4, Poison: 4, Rock: 4,
  Fire: 3, Ground: 3, Fighting: 3, Bug: 3, Electric: 3, Steel: 3, Dragon: 3, Dark: 3,
  Ghost: 2, Ice: 2,
};
const DRAFT_BAG_TOTAL = Object.values(DRAFT_BAG).reduce((a, b) => a + b, 0);
const TYPES_PER_PLAYER = 6;
const LS_RAND = "ptc.randomizer";

const randState = {
  count: 2, names: ["Me", "Player 2", "Player 3", "Player 4", "Player 5", "Player 6"],
  mode: "weighted", repeats: true, sound: true,
  results: null, spinning: false, skip: false,
};
(function loadRand() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_RAND) || "{}");
    if (s.count >= 2 && s.count <= 6) randState.count = s.count;
    if (Array.isArray(s.names)) s.names.slice(0, 6).forEach((n, i) => { if (typeof n === "string") randState.names[i] = n; });
    if (s.mode === "even" || s.mode === "weighted") randState.mode = s.mode;
    if (typeof s.repeats === "boolean") randState.repeats = s.repeats;
    if (typeof s.sound === "boolean") randState.sound = s.sound;
  } catch (e) { /* ignore */ }
})();
function saveRand() {
  const { count, names, mode, repeats, sound } = randState;
  try { localStorage.setItem(LS_RAND, JSON.stringify({ count, names, mode, repeats, sound })); } catch (e) {}
}
function playerName(i) { return (randState.names[i] || "").trim() || `Player ${i + 1}`; }

// ---------- drawing ----------
function typeOdds(mode) {
  return TYPES.map(t => ({ t, p: mode === "even" ? 1 / TYPES.length : (DRAFT_BAG[t] || 0) / DRAFT_BAG_TOTAL }));
}
function rand01() {
  if (window.crypto?.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }
  return Math.random();
}
function drawType(mode, exclude = []) {
  const pool = typeOdds(mode).filter(o => !exclude.includes(o.t));
  const total = pool.reduce((a, o) => a + o.p, 0);
  let r = rand01() * total;
  for (const o of pool) { r -= o.p; if (r < 0) return o.t; }
  return pool[pool.length - 1].t;
}
function drawAll() {
  const out = [];
  for (let i = 0; i < randState.count; i++) {
    const picks = [];
    for (let k = 0; k < TYPES_PER_PLAYER; k++) picks.push(drawType(randState.mode, randState.repeats ? [] : picks));
    out.push(picks);
  }
  return out;
}

// ---------- page ----------
function renderRandomizerPage() {
  const s = randState;
  const odds = typeOdds(s.mode).sort((a, b) => b.p - a.p);
  setContent(`
    ${pageHead("Type randomizer", `Practice draft · ${s.count} players · ${TYPES_PER_PLAYER} types each`)}
    <div class="slot-stage panel" id="slotStage">
      <div class="slot-marquee"><span>${s.mode === "even" ? "Even odds" : "Weighted bag"}</span><span id="slotStatus">${s.results ? "Results are in" : "Ready"}</span></div>
      ${Array.from({ length: s.count }, (_, i) => `
        <div class="slot-player" data-player="${i}">
          <div class="slot-name" id="slotName${i}">${escapeHtml(playerName(i))}</div>
          <div class="slot-reels">${Array.from({ length: TYPES_PER_PLAYER }, (_, k) => {
            const t = s.results?.[i]?.[k];
            return `<div class="reel"><div class="reel-strip" id="reel-${i}-${k}">${t ? reelTile(t) : `<div class="reel-tile blank">?</div>`}</div></div>`;
          }).join("")}</div>
        </div>`).join("")}
    </div>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn btn-primary slot-go" id="spinBtn">${s.results ? "Spin again" : "Spin the types"}</button>
    </div>
    <div id="randResults">${s.results ? resultsBlock() : ""}</div>

    <div class="section-title">Players</div>
    <div class="panel">
      <div class="row-flex" style="justify-content:space-between">
        <strong>How many?</strong>
        <div class="stepper">
          <button class="btn btn-round btn-quiet" id="pMinus" aria-label="One fewer player" ${s.count <= 2 ? "disabled" : ""}>−</button>
          <span class="num stepper-val">${s.count}</span>
          <button class="btn btn-round btn-quiet" id="pPlus" aria-label="One more player" ${s.count >= 6 ? "disabled" : ""}>+</button>
        </div>
      </div>
      <div class="field-grid" style="margin-top:12px">
        ${Array.from({ length: s.count }, (_, i) => `<label class="field"><span>Player ${i + 1}</span>
          <input type="text" data-name="${i}" value="${escapeHtml(s.names[i] || "")}" placeholder="Player ${i + 1}" maxlength="16" autocomplete="off"></label>`).join("")}
      </div>
    </div>

    <div class="section-title">Odds</div>
    <div class="seg" id="modeSeg">
      <button data-mode="even" class="${s.mode === "even" ? "on" : ""}">Even</button>
      <button data-mode="weighted" class="${s.mode === "weighted" ? "on" : ""}">Weighted</button>
    </div>
    <p class="note">${s.mode === "even"
      ? `Every type has the same 1-in-${TYPES.length} chance (${(100 / TYPES.length).toFixed(1)}%) on each draw.`
      : `Each draw follows the mix in your 12-player tournament bag (${DRAFT_BAG_TOTAL} balls), so the odds are the same for 2 or 6 players.`}</p>
    <div class="filters" style="margin-top:4px">
      <button class="fchip ${s.repeats ? "on" : ""}" id="repeatsChip">Repeats allowed</button>
      <button class="fchip ${s.sound ? "on" : ""}" id="soundChip">Sound</button>
    </div>
    <p class="note">${s.repeats ? "A player can draw the same type more than once, like the real bag." : "Each player gets 6 different types."}</p>
    <div class="list" style="margin-top:6px">${odds.map(o => `
      <div class="item odds-row">${typePill(o.t, true)}
        <span class="odds-bar"><i style="width:${(o.p / odds[0].p * 100).toFixed(1)}%"></i></span>
        <span class="num odds-pct">${(o.p * 100).toFixed(1)}%</span></div>`).join("")}</div>
  `);
  wireRandomizer();
}

function reelTile(t) { return `<div class="reel-tile type-${t}">${t}</div>`; }

function resultsBlock() {
  const s = randState;
  return `<div class="section-title">Teams</div><div class="list">${s.results.map((picks, i) => `
    <div class="item"><div class="item-main">
      <div class="item-title">${escapeHtml(playerName(i))}</div>
      <div class="draft-summary" style="margin-top:4px">${draftPills(picks, true)}</div></div>
      ${i === 0 ? `<button class="btn btn-sm btn-quiet" id="useMine">Use as my draft</button>` : ""}
    </div>`).join("")}</div>
    <button class="btn btn-quiet btn-block" id="copyRand" style="margin-top:8px">Copy as text</button>`;
}

function wireRandomizer() {
  const s = randState;
  $("#spinBtn").addEventListener("click", () => { if (s.spinning) { s.skip = true; return; } runSpin(); });
  $("#pMinus").addEventListener("click", () => { if (s.count > 2) { s.count--; s.results = null; saveRand(); renderRandomizerPage(); } });
  $("#pPlus").addEventListener("click", () => { if (s.count < 6) { s.count++; s.results = null; saveRand(); renderRandomizerPage(); } });
  $$("[data-name]").forEach(inp => inp.addEventListener("input", () => {
    const i = parseInt(inp.dataset.name, 10);
    s.names[i] = inp.value; saveRand();
    const lbl = $(`#slotName${i}`); if (lbl) lbl.textContent = playerName(i);
  }));
  $$("#modeSeg [data-mode]").forEach(b => b.addEventListener("click", () => { s.mode = b.dataset.mode; saveRand(); refreshPage(); }));
  $("#repeatsChip").addEventListener("click", () => { s.repeats = !s.repeats; saveRand(); refreshPage(); });
  $("#soundChip").addEventListener("click", () => { s.sound = !s.sound; saveRand(); refreshPage(); });
  wireRandResults();
}
function wireRandResults() {
  const s = randState;
  $("#useMine")?.addEventListener("click", () => {
    STATE.draftedTypes = s.results[0].slice(0, 6); saveState();
    toast(`Set ${playerName(0)}'s types as your draft`, "success");
  });
  $("#copyRand")?.addEventListener("click", () => {
    const text = `Practice draft (${s.mode === "even" ? "even odds" : "weighted"})\n` +
      s.results.map((p, i) => `${playerName(i)}: ${p.join(", ")}`).join("\n");
    copyText(text, "Teams copied");
  });
}

// ---------- the spin ----------
const REEL_TILE_H = 46;
async function runSpin() {
  const s = randState;
  s.results = drawAll();          // decide everything first; the animation only reveals it
  s.spinning = true; s.skip = false;
  const btn = $("#spinBtn");
  btn.textContent = "Skip to the end";
  $("#randResults").innerHTML = "";
  $("#slotStatus").textContent = "Spinning…";
  $("#slotStage").scrollIntoView({ block: "start", behavior: "smooth" });
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  audioInit();

  // Every reel starts blurring at once for the big pull…
  for (let i = 0; i < s.count; i++) for (let k = 0; k < TYPES_PER_PLAYER; k++) prepReel(i, k);
  await slotWait(reduce ? 0 : 250);

  // …then players are revealed one at a time, reels stopping left to right.
  for (let i = 0; i < s.count; i++) {
    const row = $(`.slot-player[data-player="${i}"]`);
    row?.classList.add("live");
    $("#slotStatus").textContent = `${playerName(i)}…`;
    const fast = s.skip || reduce;
    await Promise.all(s.results[i].map((t, k) => stopReel(i, k, t, fast ? 0 : 350 + k * 140)));
    row?.classList.remove("live");
    row?.classList.add("done");
    if (!fast) { reelChime(); await slotWait(200); }
  }
  s.spinning = false;
  $("#slotStatus").textContent = "Results are in";
  btn.textContent = "Spin again";
  $("#randResults").innerHTML = resultsBlock();
  wireRandResults();
}

// Fill a reel with a long random strip and start it scrolling endlessly.
function prepReel(i, k) {
  const strip = $(`#reel-${i}-${k}`);
  if (!strip) return;
  const tiles = Array.from({ length: 18 }, () => reelTile(TYPES[Math.floor(Math.random() * TYPES.length)])).join("");
  strip.innerHTML = tiles + tiles;
  strip.style.transition = "none";
  strip.style.transform = "translateY(0)";
  strip.classList.add("spinning");
  strip.parentElement.classList.remove("landed");
}
// After `delay` ms, swap in a strip ending on the final type and ease it to a stop.
function stopReel(i, k, finalType, delay) {
  return new Promise(resolve => {
    const strip = $(`#reel-${i}-${k}`);
    if (!strip) return resolve();
    const land = () => {
      strip.classList.remove("spinning");
      strip.parentElement.classList.add("landed");
      reelTick(k);
      resolve();
    };
    const go = () => {
      const n = 14;
      strip.classList.remove("spinning");
      strip.innerHTML = Array.from({ length: n }, () => reelTile(TYPES[Math.floor(Math.random() * TYPES.length)])).join("") + reelTile(finalType);
      strip.style.transition = "none";
      strip.style.transform = "translateY(0)";
      if (delay === 0 || randState.skip) {
        strip.style.transform = `translateY(-${n * REEL_TILE_H}px)`;
        return land();
      }
      void strip.offsetHeight; // commit the start position
      strip.style.transition = `transform 700ms cubic-bezier(.15,.85,.25,1.08)`;
      strip.style.transform = `translateY(-${n * REEL_TILE_H}px)`;
      strip.addEventListener("transitionend", land, { once: true });
      setTimeout(() => { if (strip.classList.contains("spinning") === false && !strip.parentElement.classList.contains("landed")) land(); }, 950);
    };
    if (delay === 0 || randState.skip) return go();
    // Allow "skip" to cut the wait short
    const started = Date.now();
    const poll = () => { if (randState.skip || Date.now() - started >= delay) go(); else requestAnimationFrame(poll); };
    requestAnimationFrame(poll);
  });
}
function slotWait(ms) {
  return new Promise(r => {
    const started = Date.now();
    const poll = () => { if (randState.skip || Date.now() - started >= ms) r(); else requestAnimationFrame(poll); };
    requestAnimationFrame(poll);
  });
}

// ---------- tiny sounds (Web Audio, no files) ----------
let audioCtx = null;
function audioInit() {
  if (!randState.sound) return;
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume?.(); } catch (e) { audioCtx = null; }
}
function slotBeep(freq, dur, type = "square", vol = 0.05) {
  if (!randState.sound || !audioCtx || randState.skip) return;
  const t0 = audioCtx.currentTime;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(audioCtx.destination);
  o.start(t0); o.stop(t0 + dur);
}
function reelTick(k) { slotBeep(520 + k * 70, 0.07); }
function reelChime() { slotBeep(784, 0.12, "triangle", 0.07); setTimeout(() => slotBeep(1046, 0.18, "triangle", 0.07), 110); }
