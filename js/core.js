/* ==================================================================
   Pokémon Tournament Companion — core.js
   State, data loading, persistence and shared helpers.
   Tournament rules: 18-hour fresh-start, level cap 55/60, no
   legendaries on battle teams, no accuracy-reducers, no OHKO,
   no non-damaging recovery. Covers GSC, RSE and FRLG.
   ================================================================== */
"use strict";

const APP_VERSION = "2.0";

// ============================ STATE ============================
const STATE = {
  rules: null,
  currentGame: "firered",
  levelCap: 60,
  currentPage: "home",
  team: [],            // pokemon names
  customMoves: {},     // { pokemonName: [slot0|null, …slot3] }
  runProgress: {},     // { gameKey: [trainerId, …] }
  savedTeams: {},      // { slotName: { game, levelCap, team, customMoves } }
  draftedTypes: [],    // up to 6 types drawn in the raffle / snake draft
  results: [],         // yearly tournament log [{ id, year, game, levelCap, place, players, time, winner, team, notes }]
};

// Raw data caches
const DATA = {
  pokemon: [], moves: [], learnsets: [], encounters: [], natures: [],
  items: [], machines: null, evYields: [], candies: null, trades: null,
  availability: null, eggMoves: [], trainers: [], tutors: null,
};

// O(1) lookups
const IDX = {
  pokemonByName: {}, movesByName: {}, movesByNorm: {}, learnsetsByName: {},
  encountersByName: {}, itemsByName: {}, tmsByPokemon: {}, evByPokemon: {}, eggByPokemon: {},
  tutorByPokemon: {}, tutorInfo: {}, // tutorInfo[versionGroup][move] = { location, cost, notes, postgame, once }
};

// Gen 2/3 type chart (no Fairy)
const TYPE_CHART = {
  Normal:   { weakTo: ["Fighting"], resists: [], immuneTo: ["Ghost"] },
  Fire:     { weakTo: ["Water","Ground","Rock"], resists: ["Fire","Grass","Ice","Bug","Steel"], immuneTo: [] },
  Water:    { weakTo: ["Electric","Grass"], resists: ["Fire","Water","Ice","Steel"], immuneTo: [] },
  Grass:    { weakTo: ["Fire","Ice","Poison","Flying","Bug"], resists: ["Water","Electric","Grass","Ground"], immuneTo: [] },
  Electric: { weakTo: ["Ground"], resists: ["Electric","Flying","Steel"], immuneTo: [] },
  Ice:      { weakTo: ["Fire","Fighting","Rock","Steel"], resists: ["Ice"], immuneTo: [] },
  Fighting: { weakTo: ["Flying","Psychic"], resists: ["Bug","Rock","Dark"], immuneTo: [] },
  Poison:   { weakTo: ["Ground","Psychic"], resists: ["Grass","Fighting","Poison","Bug"], immuneTo: [] },
  Ground:   { weakTo: ["Water","Grass","Ice"], resists: ["Poison","Rock"], immuneTo: ["Electric"] },
  Flying:   { weakTo: ["Electric","Ice","Rock"], resists: ["Grass","Fighting","Bug"], immuneTo: ["Ground"] },
  Psychic:  { weakTo: ["Bug","Ghost","Dark"], resists: ["Fighting","Psychic"], immuneTo: [] },
  Bug:      { weakTo: ["Fire","Flying","Rock"], resists: ["Grass","Fighting","Ground"], immuneTo: [] },
  Rock:     { weakTo: ["Water","Grass","Fighting","Ground","Steel"], resists: ["Normal","Fire","Poison","Flying"], immuneTo: [] },
  Ghost:    { weakTo: ["Ghost","Dark"], resists: ["Poison","Bug"], immuneTo: ["Normal","Fighting"] },
  Dragon:   { weakTo: ["Ice","Dragon"], resists: ["Fire","Water","Electric","Grass"], immuneTo: [] },
  Dark:     { weakTo: ["Fighting","Bug"], resists: ["Ghost","Dark"], immuneTo: ["Psychic"] },
  Steel:    { weakTo: ["Fire","Fighting","Ground"], resists: ["Normal","Grass","Ice","Flying","Psychic","Bug","Rock","Dragon","Steel"], immuneTo: ["Poison"] },
};
const TYPES = Object.keys(TYPE_CHART);

// ============================ INIT ============================
window.addEventListener("DOMContentLoaded", initApp);

async function initApp() {
  try {
    const files = ["tournament-rules", "pokemon-core", "moves", "learnsets", "encounters", "natures", "items",
      "machines", "ev-yields", "rare-candies", "in-game-trades", "pokedex-availability", "egg-moves", "trainers", "tutor-moves"];
    const required = new Set(["tournament-rules", "pokemon-core", "moves", "learnsets"]);
    const res = await Promise.all(files.map(f => fetchJSON(`data/${f}.json`, required.has(f))));
    const [rulesRes, pokemonRes, movesRes, learnsetsRes, encountersRes, naturesRes, itemsRes,
      machinesRes, evRes, candiesRes, tradesRes, availRes, eggRes, trainersRes, tutorRes] = res;

    STATE.rules       = rulesRes;
    DATA.pokemon      = pokemonRes || [];
    DATA.moves        = movesRes || [];
    // Fairy didn't exist in Gen 2/3 — Charm, Sweet Kiss and Moonlight were Normal.
    DATA.moves.forEach(m => { if (m.type === "Fairy") m.type = "Normal"; });
    DATA.learnsets    = learnsetsRes || [];
    DATA.encounters   = encountersRes || [];
    DATA.natures      = naturesRes || [];
    DATA.items        = Array.isArray(itemsRes) ? itemsRes : [];
    DATA.machines     = (machinesRes && machinesRes.perGame) ? machinesRes : null;
    DATA.evYields     = Array.isArray(evRes) ? evRes : [];
    DATA.candies      = (candiesRes && candiesRes.perGame) ? candiesRes : null;
    DATA.trades       = (tradesRes && tradesRes.perGame) ? tradesRes : null;
    DATA.availability = (availRes && availRes.perGame) ? availRes : null;
    DATA.eggMoves     = Array.isArray(eggRes) ? eggRes : [];
    DATA.tutors       = (tutorRes && tutorRes.tutors) ? tutorRes : null;
    DATA.trainers     = (trainersRes && Array.isArray(trainersRes.trainers)) ? trainersRes.trainers : [];

    DATA.pokemon.forEach(p    => IDX.pokemonByName[p.name] = p);
    DATA.moves.forEach(m      => { IDX.movesByName[m.name] = m; IDX.movesByNorm[normKey(m.name)] = m.name; });
    DATA.learnsets.forEach(l  => IDX.learnsetsByName[l.pokemon] = l);
    DATA.encounters.forEach(e => IDX.encountersByName[e.pokemon] = e);
    DATA.items.forEach(it     => IDX.itemsByName[it.name] = it);
    if (DATA.machines && Array.isArray(DATA.machines.compatibility)) {
      // machines.json spells compound names differently ("Mr Mime" vs "Mr-mime"); key by the core name.
      const coreByNorm = {};
      DATA.pokemon.forEach(p => { coreByNorm[normKey(p.name)] = p.name; });
      DATA.machines.compatibility.forEach(c => {
        IDX.tmsByPokemon[coreByNorm[normKey(c.pokemon)] || c.pokemon] = c.tms;
      });
    }
    DATA.evYields.forEach(e => IDX.evByPokemon[e.pokemon] = e.yield);
    DATA.eggMoves.forEach(e => IDX.eggByPokemon[e.pokemon] = e.eggMoves);
    if (DATA.tutors) {
      DATA.tutors.pokemon.forEach(e => IDX.tutorByPokemon[e.pokemon] = e.tutorMoves);
      // Emerald lists some moves at two tutors (Hoenn + Battle Frontier); keep both, Hoenn first
      for (const [vg, rows] of Object.entries(DATA.tutors.tutors)) {
        IDX.tutorInfo[vg] = {};
        rows.forEach(r => (IDX.tutorInfo[vg][r.move] = IDX.tutorInfo[vg][r.move] || []).push(r));
      }
    }

    loadSavedState();
    maybeImportSharedTeam();
    initShell();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("service-worker.js").catch(() => {});
    }
  } catch (err) {
    console.error("Init failed:", err);
    document.getElementById("content").innerHTML =
      `<div class="empty"><div class="big">The app couldn't load its data</div>
        <p>Check your connection and reopen the app.</p>
        <p class="tiny faint">${escapeHtml(err.message || String(err))}</p></div>`;
  }
}

async function fetchJSON(url, required) {
  try {
    const res = await fetch(url, { cache: "no-cache" });
    if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
    const text = await res.text();
    if (!text.trim()) return null;
    return JSON.parse(text);
  } catch (e) {
    if (required) throw e;
    console.warn(`Optional data file ${url} unavailable:`, e.message);
    return null;
  }
}

// ============================ PERSISTENCE ============================
const LS_KEYS = {
  team: "ptc.team", game: "ptc.game", levelCap: "ptc.levelCap",
  page: "ptc.page", customMoves: "ptc.customMoves",
  clockStart: "ptc.clockStart", clockDuration: "ptc.clockDuration",
  runProgress: "ptc.runProgress", savedTeams: "ptc.savedTeams",
  draftedTypes: "ptc.draftedTypes", results: "ptc.results",
};
const DEFAULT_DURATION_MIN = 18 * 60;

function saveState() {
  try {
    localStorage.setItem(LS_KEYS.team, JSON.stringify(STATE.team));
    localStorage.setItem(LS_KEYS.game, STATE.currentGame);
    localStorage.setItem(LS_KEYS.levelCap, String(STATE.levelCap));
    localStorage.setItem(LS_KEYS.page, STATE.currentPage);
    localStorage.setItem(LS_KEYS.customMoves, JSON.stringify(STATE.customMoves));
    localStorage.setItem(LS_KEYS.runProgress, JSON.stringify(STATE.runProgress));
    localStorage.setItem(LS_KEYS.savedTeams, JSON.stringify(STATE.savedTeams));
    localStorage.setItem(LS_KEYS.draftedTypes, JSON.stringify(STATE.draftedTypes));
    localStorage.setItem(LS_KEYS.results, JSON.stringify(STATE.results));
  } catch (e) { /* storage unavailable */ }
}

function loadSavedState() {
  try {
    const team = JSON.parse(localStorage.getItem(LS_KEYS.team) || "[]");
    if (Array.isArray(team)) {
      STATE.team = team.map(t => typeof t === "string" ? t : t?.name).filter(n => n && IDX.pokemonByName[n]).slice(0, 6);
    }
    const g = localStorage.getItem(LS_KEYS.game);
    if (g && STATE.rules.games[g]) STATE.currentGame = g;
    const lc = parseInt(localStorage.getItem(LS_KEYS.levelCap), 10);
    if (lc === 55 || lc === 60) STATE.levelCap = lc;
    const pg = localStorage.getItem(LS_KEYS.page);
    if (pg) STATE.currentPage = pg;
    const cm = JSON.parse(localStorage.getItem(LS_KEYS.customMoves) || "{}");
    if (cm && typeof cm === "object") STATE.customMoves = cm;
    const rp = JSON.parse(localStorage.getItem(LS_KEYS.runProgress) || "{}");
    if (rp && typeof rp === "object") STATE.runProgress = rp;
    const st = JSON.parse(localStorage.getItem(LS_KEYS.savedTeams) || "{}");
    if (st && typeof st === "object") STATE.savedTeams = st;
    const dt = JSON.parse(localStorage.getItem(LS_KEYS.draftedTypes) || "[]");
    if (Array.isArray(dt)) STATE.draftedTypes = dt.filter(t => TYPE_CHART[t]).slice(0, 6);
    const rs = JSON.parse(localStorage.getItem(LS_KEYS.results) || "[]");
    if (Array.isArray(rs)) STATE.results = rs;
  } catch (e) { /* ignore */ }
}

// Full backup of every ptc.* key (teams, drafts, results, clock…)
function exportBackup() {
  const out = { app: "ptc", version: APP_VERSION, exportedAt: new Date().toISOString(), data: {} };
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("ptc.")) out.data[k] = localStorage.getItem(k);
  }
  return JSON.stringify(out);
}
function importBackup(text) {
  const obj = JSON.parse(text);
  if (!obj || obj.app !== "ptc" || typeof obj.data !== "object") throw new Error("That isn't a backup from this app.");
  for (const [k, v] of Object.entries(obj.data)) {
    if (k.startsWith("ptc.") && typeof v === "string") localStorage.setItem(k, v);
  }
}

// ============================ HELPERS ============================
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}
function setContent(html) {
  const el = document.getElementById("content");
  el.innerHTML = html;
}
function normKey(s) { return String(s || "").toLowerCase().replace(/♀/g, "f").replace(/♂/g, "m").replace(/[^a-z0-9]/g, ""); }

// Display names for the few compound species stored with hyphens
const DISPLAY_NAMES = {
  "Mr-mime": "Mr. Mime", "Nidoran-f": "Nidoran♀", "Nidoran-m": "Nidoran♂",
  "Ho-oh": "Ho-Oh", "Deoxys-normal": "Deoxys", "Farfetchd": "Farfetch'd",
};
function displayName(name) { return DISPLAY_NAMES[name] || name; }
function findPokemon(name) {
  if (IDX.pokemonByName[name]) return IDX.pokemonByName[name];
  const k = normKey(name);
  return DATA.pokemon.find(p => normKey(p.name) === k || normKey(displayName(p.name)) === k) || null;
}

// Sprites are bundled per game family (Crystal / FRLG / Emerald art)
function spriteSrc(nameOrMon) {
  const p = typeof nameOrMon === "string" ? findPokemon(nameOrMon) : nameOrMon;
  if (!p) return "";
  let fam = gameInfo().family;
  if (fam === "gsc" && p.number > 251) fam = "rse";
  return `icons/sprites/${fam}/${p.number}.png`;
}
function spriteImg(nameOrMon, size = 48) {
  const src = spriteSrc(nameOrMon);
  if (!src) return `<span style="width:${size}px;height:${size}px;display:inline-block"></span>`;
  return `<img class="sprite" src="${src}" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`;
}
function spriteBox(nameOrMon, cls = "") {
  return `<span class="sprite-box ${cls}">${spriteImg(nameOrMon, cls === "lg" ? 112 : cls === "sm" ? 36 : 48)}</span>`;
}

function typePill(t, sm = false) { return `<span class="type type-${escapeHtml(t)}${sm ? " sm" : ""}">${escapeHtml(t)}</span>`; }
function typePills(types, sm = false) { return (types || []).map(t => typePill(t, sm)).join(""); }

// Effectiveness of an attacking type against a list of defending types
function typeEff(atkType, defTypes) {
  let m = 1;
  for (const d of defTypes || []) {
    const c = TYPE_CHART[d];
    if (!c) continue;
    if (c.immuneTo.includes(atkType)) m *= 0;
    else if (c.weakTo.includes(atkType)) m *= 2;
    else if (c.resists.includes(atkType)) m *= 0.5;
  }
  return m;
}
function multLabel(m) { return m === 0.25 ? "¼×" : m === 0.5 ? "½×" : `${m}×`; }

let toastTimer = null;
function toast(msg, kind = "") {
  const el = document.getElementById("toast");
  el.className = "toast " + kind + " show";
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

function gameInfo() { return STATE.rules.games[STATE.currentGame]; }
function isGen2() { return gameInfo().family === "gsc"; }

function getLearnset(name) {
  const entry = IDX.learnsetsByName[name];
  if (!entry) return [];
  return entry.learnset[gameInfo().learnsetKey] || [];
}
function getEncounters(name) {
  const entry = IDX.encountersByName[name];
  if (!entry) return [];
  return entry.games?.[gameInfo().encountersKey] || [];
}
function isLegendary(name) { return STATE.rules.legendaries.includes(name); }

// Canonical move name (trainer data spells some moves differently)
const MOVE_ALIASES = { "faintattack": "Feint Attack", "hijumpkick": "High Jump Kick" };
function canonMove(name) {
  if (IDX.movesByName[name]) return name;
  const k = normKey(name);
  return IDX.movesByNorm[k] || MOVE_ALIASES[k] || name;
}
function getMoveData(name) { return IDX.movesByName[canonMove(name)] || null; }

// "banned" | "warn" | "ok"
function moveStatus(moveName) {
  const n = canonMove(moveName);
  for (const cat of Object.values(STATE.rules.bannedMoves)) if (cat.moves.includes(n)) return "banned";
  for (const cat of Object.values(STATE.rules.warnMoves)) if (cat.moves.includes(n)) return "warn";
  return "ok";
}
function moveStatusBadge(status, okToo = false) {
  return status === "banned" ? `<span class="badge bad">banned</span>` :
         status === "warn"   ? `<span class="badge warn">caution</span>` :
         okToo ? `<span class="badge good">allowed</span>` : "";
}

// Gen 1-3 physical/special split is by type
const PHYSICAL_TYPES = new Set(["Normal","Fighting","Flying","Poison","Ground","Rock","Bug","Ghost","Steel"]);
function moveCategory(md) {
  if (!md || !md.power || md.category === "Status") return "Status";
  return PHYSICAL_TYPES.has(md.type) ? "Physical" : "Special";
}
function moveLine(md) {
  if (!md) return "";
  const cat = moveCategory(md);
  return `${cat}${md.power ? ` · ${md.power} pow` : ""}${md.accuracy ? ` · ${md.accuracy}%` : ""}`;
}

// Obtainability: curated list from pokedex-availability.json, else dex range
function isInRegionalDex(pokemon) {
  const list = DATA.availability?.perGame?.[STATE.currentGame];
  if (Array.isArray(list)) return list.includes(pokemon.name);
  return gameInfo().family === "gsc" ? pokemon.number <= 251 : pokemon.number <= 386;
}
function hasCuratedAvailability() { return Array.isArray(DATA.availability?.perGame?.[STATE.currentGame]); }

function bst(p) { return Object.values(p.baseStats).reduce((a, b) => a + b, 0); }

// True if the Pokémon has at least one drafted type (or no draft set)
function isOnDraft(pokemon) {
  const sel = STATE.draftedTypes || [];
  if (!sel.length) return true;
  return (pokemon.types || []).some(t => sel.includes(t));
}

function scoreMove(md, p) {
  let score = 0;
  if (md) {
    score += md.power || 0;
    if (md.power && p && p.types.includes(md.type)) score += 30;
    if (!md.power) score += 5;
  }
  return score;
}

function bestLegalMoves(pokemonName, count = 4) {
  const seen = new Set();
  const p = IDX.pokemonByName[pokemonName];
  const moves = [];
  for (const m of getLearnset(pokemonName)) {
    if (m.level > STATE.levelCap || seen.has(m.move)) continue;
    seen.add(m.move);
    if (moveStatus(m.move) === "banned") continue;
    moves.push({ ...m, score: scoreMove(getMoveData(m.move), p) });
  }
  return moves.sort((a, b) => b.score - a.score).slice(0, count);
}

// The 4 moves shown for a team member: custom picks first, auto-fill the rest.
function getActiveMoves(pokemonName) {
  const slots = STATE.customMoves[pokemonName] || [null, null, null, null];
  const used = new Set(slots.filter(Boolean));
  const p = IDX.pokemonByName[pokemonName];
  const learnset = getLearnset(pokemonName);
  const seen = new Set();
  const candidates = [];
  for (const m of learnset) {
    if (m.level > STATE.levelCap || seen.has(m.move)) continue;
    seen.add(m.move);
    if (moveStatus(m.move) === "banned" || used.has(m.move)) continue;
    candidates.push({ ...m, score: scoreMove(getMoveData(m.move), p) });
  }
  candidates.sort((a, b) => b.score - a.score);
  const result = [];
  let autoIdx = 0;
  for (let i = 0; i < 4; i++) {
    if (slots[i]) {
      const learn = learnset.find(m => m.move === slots[i]);
      result.push({ move: slots[i], level: learn ? learn.level : null, custom: true });
    } else if (autoIdx < candidates.length) {
      result.push({ ...candidates[autoIdx++], custom: false });
    } else {
      result.push(null);
    }
  }
  return result;
}

// Every move a Pokémon can have in the current game, grouped for the picker.
function getAllAvailableMoves(pokemonName) {
  const cap = STATE.levelCap;
  const vg = gameInfo().learnsetKey;
  const seenLevel = new Set();
  const legal = [], overCapAll = [];
  for (const m of getLearnset(pokemonName)) {
    if (seenLevel.has(m.move)) continue;
    seenLevel.add(m.move);
    (m.level <= cap ? legal : overCapAll).push(m);
  }
  legal.sort((a, b) => a.level - b.level || a.move.localeCompare(b.move));
  // `taken` = moves already offered by an earlier (easier) source
  const taken = new Set(legal.map(m => m.move));

  let tms = [];
  if (DATA.machines) {
    const compat = IDX.tmsByPokemon[pokemonName];
    if (compat && compat[vg]) {
      const tmIndex = {};
      (DATA.machines.perGame[vg] || []).forEach(t => { tmIndex[t.move] = t.tm; });
      tms = compat[vg].filter(n => !taken.has(n)).map(n => ({ move: n, tm: tmIndex[n] || null }))
        .sort((a, b) => a.move.localeCompare(b.move));
      tms.forEach(t => taken.add(t.move));
    }
  }
  const tutors = getTutorMoves(pokemonName).filter(t => !taken.has(t.move));
  tutors.forEach(t => taken.add(t.move));

  let eggs = [];
  const eggCompat = IDX.eggByPokemon[pokemonName];
  if (eggCompat) {
    eggs = (eggCompat[vg] || []).filter(n => !taken.has(n)).map(n => ({ move: n, eggOnly: true }));
    eggs.forEach(e => taken.add(e.move));
  }
  // Above-cap level-up moves, minus any a TM, tutor or egg can already teach
  const overCap = overCapAll.filter(m => !taken.has(m.move)).sort((a, b) => a.level - b.level);
  return { legal, overCap, tms, tutors, eggs };
}

// Move tutor moves this Pokémon can learn in the current game, with where to find the tutor
function getTutorMoves(pokemonName) {
  const vg = gameInfo().learnsetKey;
  const list = IDX.tutorByPokemon[pokemonName]?.[vg] || [];
  return list.map(move => ({ move, tutors: IDX.tutorInfo[vg]?.[move] || [] }))
    .sort((a, b) => a.move.localeCompare(b.move));
}
function isTmMove(pokemonName, move) {
  return (IDX.tmsByPokemon[pokemonName]?.[gameInfo().learnsetKey] || []).includes(move);
}
function isTutorMove(pokemonName, move) {
  return (IDX.tutorByPokemon[pokemonName]?.[gameInfo().learnsetKey] || []).includes(move);
}
// "Seven Island · post-game" / "Battle Frontier · 48 BP · post-game"
function tutorWhere(t) {
  return [t.location, t.cost, t.postgame ? "post-game" : ""].filter(Boolean).join(" · ");
}
function tutorNoteForGame() {
  const fam = gameInfo().family;
  if (STATE.currentGame === "crystal") return "Bill's dad at the Goldenrod Game Corner teaches these on Wednesdays and Saturdays after the Hall of Fame, for 4,000 coins each.";
  if (fam === "frlg") return "Each tutor teaches its move only once per save file, so choose carefully.";
  if (STATE.currentGame === "emerald") return "Hoenn tutors teach their move only once. Battle Frontier tutors cost Battle Points, can teach again, and open after the Hall of Fame.";
  return "";
}

function setCustomMove(pokemonName, slotIdx, moveName) {
  if (!STATE.customMoves[pokemonName]) STATE.customMoves[pokemonName] = [null, null, null, null];
  STATE.customMoves[pokemonName][slotIdx] = moveName;
  saveState();
}
function clearCustomMovesFor(pokemonName) { delete STATE.customMoves[pokemonName]; saveState(); }

// Best answer from the current team against a defending species:
// highest (power × STAB × effectiveness × attacking stat) among each member's active moves.
function bestAnswer(defenderName) {
  const def = findPokemon(defenderName);
  if (!def || !STATE.team.length) return null;
  let best = null;
  for (const name of STATE.team) {
    const atk = IDX.pokemonByName[name];
    if (!atk) continue;
    for (const slot of getActiveMoves(name)) {
      if (!slot) continue;
      const md = getMoveData(slot.move);
      if (!md || !md.power) continue;
      const eff = typeEff(md.type, def.types);
      const stab = atk.types.includes(md.type) ? 1.5 : 1;
      const stat = moveCategory(md) === "Physical" ? atk.baseStats.attack : atk.baseStats.spAttack;
      const score = md.power * stab * eff * stat;
      if (!best || score > best.score) best = { pokemon: name, move: slot.move, eff, score };
    }
  }
  return best;
}

// Rough relative-time helper for small labels
function fmtHM(ms) {
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}
