/* ==================================================================
   randomizer.js — practice-run type draft with a slot-machine reveal.
   2–12 players, 6 types each. Three draw modes:
     even     — every type equally likely on every draw
     weighted — league odds; the ball goes back in after each draw
     bag      — league bag; balls stay out, so each type has a limited count
   League numbers come from a 12-player tournament (12 × 6 = 72 balls).
   ================================================================== */
"use strict";

// Type counts from a 12-player tournament bag (72 balls total).
const DRAFT_BAG = {
  Water: 14, Normal: 8, Flying: 5, Grass: 5, Psychic: 4, Poison: 4, Rock: 4,
  Fire: 3, Ground: 3, Fighting: 3, Bug: 3, Electric: 3, Steel: 3, Dragon: 3, Dark: 3,
  Ghost: 2, Ice: 2,
};
const DRAFT_BAG_TOTAL = Object.values(DRAFT_BAG).reduce((a, b) => a + b, 0);
const DRAFT_BAG_PLAYERS = 12;
const TYPES_PER_PLAYER = 6;
const RAND_MIN = 2, RAND_MAX = 12;
const LS_RAND = "ptc.randomizer";

const DRAW_MODES = {
  even:     { label: "Even odds",  short: "Even",       marquee: "Even odds" },
  weighted: { label: "Weighted",   short: "Weighted",   marquee: "Weighted · balls go back" },
  bag:      { label: "League bag", short: "League bag", marquee: "League bag · balls stay out" },
};

const randState = {
  count: 2, names: Array.from({ length: RAND_MAX }, (_, i) => i === 0 ? "Me" : `Player ${i + 1}`),
  mode: "bag", repeats: true, sound: true,
  results: null, leftover: null, spinning: false, skip: false,
};
(function loadRand() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_RAND) || "{}");
    if (s.count >= RAND_MIN && s.count <= RAND_MAX) randState.count = s.count;
    if (Array.isArray(s.names)) s.names.slice(0, RAND_MAX).forEach((n, i) => { if (typeof n === "string") randState.names[i] = n; });
    if (DRAW_MODES[s.mode]) randState.mode = s.mode;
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
function rand01() {
  if (window.crypto?.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }
  return Math.random();
}
// Per-draw odds for the "even" and "weighted" modes
function typeOdds(mode) {
  return TYPES.map(t => ({ t, p: mode === "even" ? 1 / TYPES.length : (DRAFT_BAG[t] || 0) / DRAFT_BAG_TOTAL }));
}
// League bag sized for `players`: the 12-player bag scaled down, rounding each
// type up so there are always at least players × 6 balls. 12 players = the exact bag.
function leagueBag(players) {
  const bag = {};
  for (const t of TYPES) bag[t] = Math.ceil((DRAFT_BAG[t] || 0) * players / DRAFT_BAG_PLAYERS);
  return bag;
}
function bagTotal(bag) { return Object.values(bag).reduce((a, b) => a + b, 0); }

// Pick one type from weights { type: weight }, skipping excluded types when possible
function pickWeighted(weights, exclude) {
  let pool = Object.entries(weights).filter(([t, w]) => w > 0 && !exclude.includes(t));
  if (!pool.length) pool = Object.entries(weights).filter(([, w]) => w > 0); // nothing new left: allow a repeat
  const total = pool.reduce((a, [, w]) => a + w, 0);
  let r = rand01() * total;
  for (const [t, w] of pool) { r -= w; if (r < 0) return t; }
  return pool[pool.length - 1][0];
}

// Returns { results: [[6 types] per player], leftover: bag | null }
function drawAll() {
  const s = randState;
  const results = Array.from({ length: s.count }, () => []);
  if (s.mode === "bag") {
    if (s.repeats) return bagDraw(s.count, false);
    // Repeats off: re-draw until nobody has a repeat. If the bag makes that
    // impossible (12 players can't split 14 Water balls without a double), keep
    // the draw with the fewest repeats.
    let best = null;
    for (let attempt = 0; attempt < 400; attempt++) {
      const d = bagDraw(s.count, true);
      d.repeats = d.results.reduce((a, r) => a + (r.length - new Set(r).size), 0);
      if (!best || d.repeats < best.repeats) best = d;
      if (best.repeats === 0) break;
    }
    return best;
  }
  const weights = Object.fromEntries(typeOdds(s.mode).map(o => [o.t, o.p]));
  for (let i = 0; i < s.count; i++)
    for (let k = 0; k < TYPES_PER_PLAYER; k++) results[i].push(pickWeighted(weights, s.repeats ? [] : results[i]));
  return { results, leftover: null };
}

// One League-bag draft. Like the real ceremony, everyone draws one ball per round.
function bagDraw(players, avoidRepeats) {
  const bag = leagueBag(players);
  const results = Array.from({ length: players }, () => []);
  for (let round = 0; round < TYPES_PER_PLAYER; round++) {
    for (let i = 0; i < players; i++) {
      const t = pickWeighted(bag, avoidRepeats ? results[i] : []);
      bag[t]--;
      results[i].push(t);
    }
  }
  return { results, leftover: bag };
}

// ---------- page ----------
function renderRandomizerPage() {
  const s = randState;
  const compact = s.count > 6;
  setContent(`
    ${pageHead("Type randomizer", `Practice draft · ${s.count} players · ${TYPES_PER_PLAYER} types each`)}
    <div class="slot-stage panel ${compact ? "compact" : ""}" id="slotStage">
      <div class="slot-marquee"><span>${escapeHtml(DRAW_MODES[s.mode].marquee)}</span><span id="slotStatus">${s.results ? "Results are in" : "Ready"}</span></div>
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
          <button class="btn btn-round btn-quiet" id="pMinus" aria-label="One fewer player" ${s.count <= RAND_MIN ? "disabled" : ""}>−</button>
          <span class="num stepper-val">${s.count}</span>
          <button class="btn btn-round btn-quiet" id="pPlus" aria-label="One more player" ${s.count >= RAND_MAX ? "disabled" : ""}>+</button>
        </div>
      </div>
      <div class="field-grid" style="margin-top:12px">
        ${Array.from({ length: s.count }, (_, i) => `<label class="field"><span>Player ${i + 1}</span>
          <input type="text" data-name="${i}" value="${escapeHtml(s.names[i] || "")}" placeholder="Player ${i + 1}" maxlength="16" autocomplete="off"></label>`).join("")}
      </div>
    </div>

    <div class="section-title">How types are drawn</div>
    <div class="seg" id="modeSeg">${Object.entries(DRAW_MODES).map(([k, m]) =>
      `<button data-mode="${k}" class="${s.mode === k ? "on" : ""}">${escapeHtml(m.short)}</button>`).join("")}</div>
    ${oddsPanel()}
    <div class="filters" style="margin-top:10px">
      <button class="fchip ${s.repeats ? "on" : ""}" id="repeatsChip">Repeats allowed</button>
      <button class="fchip ${s.sound ? "on" : ""}" id="soundChip">Sound</button>
    </div>
    <p class="note">${s.repeats ? "A player can draw the same type more than once, like the real bag." : "Each player gets 6 different types" + (s.mode === "bag" ? (s.count === DRAFT_BAG_PLAYERS ? ". With 12 players every ball is drawn and there are 14 Water, so two doubles can't be avoided." : ".") : ".")}</p>
  `);
  wireRandomizer();
}

function oddsPanel() {
  const s = randState;
  if (s.mode === "bag") {
    const bag = leagueBag(s.count);
    const total = bagTotal(bag), need = s.count * TYPES_PER_PLAYER;
    const rows = Object.entries(bag).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const max = rows[0][1];
    return `<p class="note">Balls stay out once drawn, so each type is capped like on tournament night.
      ${s.count === DRAFT_BAG_PLAYERS
        ? `With 12 players the bag is exactly your league bag: all ${total} balls get drawn.`
        : `For ${s.count} players the 12-player bag is scaled down (rounded up): ${total} balls, ${need} get drawn.`}</p>
      <div class="list" style="margin-top:6px">${rows.map(([t, n]) => `
        <div class="item odds-row">${typePill(t, true)}
          <span class="odds-bar"><i style="width:${(n / max * 100).toFixed(1)}%"></i></span>
          <span class="num odds-pct">${n} ${n === 1 ? "ball" : "balls"}</span></div>`).join("")}</div>`;
  }
  const odds = typeOdds(s.mode).sort((a, b) => b.p - a.p);
  return `<p class="note">${s.mode === "even"
      ? `Every type has the same 1-in-${TYPES.length} chance (${(100 / TYPES.length).toFixed(1)}%) on every draw.`
      : `Every draw uses your league odds and the ball goes back in, so the chances never change during the draft.`}</p>
    <div class="list" style="margin-top:6px">${odds.map(o => `
      <div class="item odds-row">${typePill(o.t, true)}
        <span class="odds-bar"><i style="width:${(o.p / odds[0].p * 100).toFixed(1)}%"></i></span>
        <span class="num odds-pct">${(o.p * 100).toFixed(1)}%</span></div>`).join("")}</div>`;
}

function reelTile(t) { return `<div class="reel-tile type-${t}">${t}</div>`; }

function resultsBlock() {
  const s = randState;
  const left = s.leftover ? Object.entries(s.leftover).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]) : [];
  return `<div class="section-title">Teams</div><div class="list">${s.results.map((picks, i) => `
    <div class="item"><div class="item-main">
      <div class="item-title">${escapeHtml(playerName(i))}</div>
      <div class="draft-summary" style="margin-top:4px">${draftPills(picks, true)}</div></div>
      ${i === 0 ? `<button class="btn btn-sm btn-quiet" id="useMine">Use as my draft</button>` : ""}
    </div>`).join("")}</div>
    ${s.leftover ? `<p class="note">${left.length
      ? `Left in the bag: ${left.map(([t, n]) => `${t}${n > 1 ? ` ×${n}` : ""}`).join(", ")}.`
      : "Every ball in the bag was drawn."}</p>` : ""}
    <button class="btn btn-quiet btn-block" id="copyRand" style="margin-top:8px">Copy as text</button>`;
}

function wireRandomizer() {
  const s = randState;
  $("#spinBtn").addEventListener("click", () => { if (s.spinning) { s.skip = true; return; } runSpin(); });
  const setCount = (n) => { if (s.spinning) return; s.count = n; s.results = null; s.leftover = null; saveRand(); renderRandomizerPage(); };
  $("#pMinus").addEventListener("click", () => { if (s.count > RAND_MIN) setCount(s.count - 1); });
  $("#pPlus").addEventListener("click", () => { if (s.count < RAND_MAX) setCount(s.count + 1); });
  $$("[data-name]").forEach(inp => inp.addEventListener("input", () => {
    const i = parseInt(inp.dataset.name, 10);
    s.names[i] = inp.value; saveRand();
    const lbl = $(`#slotName${i}`); if (lbl) lbl.textContent = playerName(i);
  }));
  $$("#modeSeg [data-mode]").forEach(b => b.addEventListener("click", () => { if (s.spinning) return; s.mode = b.dataset.mode; saveRand(); refreshPage(); }));
  $("#repeatsChip").addEventListener("click", () => { if (s.spinning) return; s.repeats = !s.repeats; saveRand(); refreshPage(); });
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
    const text = `Practice draft (${DRAW_MODES[s.mode].label})\n` +
      s.results.map((p, i) => `${playerName(i)}: ${p.join(", ")}`).join("\n");
    copyText(text, "Teams copied");
  });
}

// ---------- the spin ----------
// Reel size and pacing: 7–12 players use smaller, quicker reels so all rows fit on screen.
function reelTileH() { return randState.count > 6 ? 36 : 46; }
function reelPace() {
  return randState.count > 6
    ? { first: 200, stagger: 80, travel: 500, pause: 90 }
    : { first: 350, stagger: 140, travel: 700, pause: 200 };
}
async function runSpin() {
  const s = randState;
  const drawn = drawAll();        // decide everything first; the animation only reveals it
  s.results = drawn.results; s.leftover = drawn.leftover;
  const pace = reelPace();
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
    await Promise.all(s.results[i].map((t, k) => stopReel(i, k, t, fast ? 0 : pace.first + k * pace.stagger, pace.travel)));
    row?.classList.remove("live");
    row?.classList.add("done");
    if (!fast) { reelChime(); await slotWait(pace.pause); }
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
function stopReel(i, k, finalType, delay, travel = 700) {
  return new Promise(resolve => {
    const strip = $(`#reel-${i}-${k}`);
    if (!strip) return resolve();
    const H = reelTileH();
    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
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
        strip.style.transform = `translateY(-${n * H}px)`;
        return land();
      }
      void strip.offsetHeight; // commit the start position
      strip.style.transition = `transform ${travel}ms cubic-bezier(.15,.85,.25,1.08)`;
      strip.style.transform = `translateY(-${n * H}px)`;
      strip.addEventListener("transitionend", land, { once: true });
      setTimeout(land, travel + 250); // safety net if transitionend never fires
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
