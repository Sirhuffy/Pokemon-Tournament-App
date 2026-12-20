/* ==================================================================
   shell.js — header (game chip + HP-bar clock + search), bottom tabs,
   router, bottom sheets, settings, More menu and global search.
   ================================================================== */
"use strict";

// ============================ ICONS ============================
const ICON = {
  map:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/></svg>`,
  candy:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><path d="m7.5 9.5-4-2 1 4-1 4 4-2M16.5 14.5l4 2-1-4 1-4-4 2"/></svg>`,
  trade:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/></svg>`,
  trainer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="7.5" r="3.5"/><path d="M5 21c0-4 3-7 7-7s7 3 7 7"/></svg>`,
  calc:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01" stroke-linecap="round"/></svg>`,
  chart:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9.5h17M3.5 15h17M9.5 3.5v17M15 3.5v17"/></svg>`,
  shield:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6L12 3Z"/></svg>`,
  dna:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 3c0 6 10 6 10 12s-10 0-10 6M17 3c0 6-10 6-10 12"/><path d="M8.5 7h7M8.5 17h7"/></svg>`,
  bolt:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z"/></svg>`,
  scroll:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 4h11v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2h11"/><path d="M7 4a2 2 0 0 0-2 2v10M10 8h5M10 12h5"/></svg>`,
  bag:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>`,
  disc:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.5"/></svg>`,
  rules:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/></svg>`,
  trophy:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11M12 14v4M8 21h8M9.5 18h5"/></svg>`,
  dice:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/></svg>`,
  gear:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke-linecap="round"/></svg>`,
  search:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
  flag:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M5 21V4"/><path d="M5 4h11l-2 3.5 2 3.5H5"/></svg>`,
};

// ============================ PAGES & ROUTER ============================
const PAGES = {
  home:      { tab: "home",    title: "Home",            render: () => renderHomePage() },
  team:      { tab: "team",    title: "Team",            render: () => renderTeamPage() },
  runplan:   { tab: "runplan", title: "Run plan",        render: () => renderRunPlanPage() },
  pokedex:   { tab: "pokedex", title: "Pokédex",         render: () => renderPokedexPage() },
  maps:      { tab: "more",    title: "Maps",            icon: "map",     render: () => renderMapsPage() },
  candies:   { tab: "more",    title: "Rare Candies",    icon: "candy",   render: () => renderCandiesPage() },
  trades:    { tab: "more",    title: "In-game trades",  icon: "trade",   render: () => renderTradesPage() },
  trainers:  { tab: "more",    title: "Trainers",        icon: "trainer", render: () => renderTrainersPage() },
  dmgcalc:   { tab: "more",    title: "Damage calc",     icon: "calc",    render: () => renderDmgCalcPage() },
  weakness:  { tab: "more",    title: "Team coverage",   icon: "shield",  render: () => renderWeaknessPage() },
  typechart: { tab: "more",    title: "Type chart",      icon: "chart",   render: () => renderTypeChartPage() },
  ivcalc:    { tab: "more",    title: "IV / DV calc",    icon: "dna",     render: () => renderIVCalcPage() },
  evtrain:   { tab: "more",    title: "EV training",     icon: "bolt",    render: () => renderEVTrainPage() },
  moves:     { tab: "more",    title: "Moves",           icon: "scroll",  render: () => renderMovesPage() },
  items:     { tab: "more",    title: "Items",           icon: "bag",     render: () => renderItemsPage() },
  tms:       { tab: "more",    title: "TMs & tutors",    icon: "disc",    render: () => renderTMsPage() },
  rules:     { tab: "more",    title: "Rules",           icon: "rules",   render: () => renderRulesPage() },
  results:   { tab: "more",    title: "Results",         icon: "trophy",  render: () => renderResultsPage() },
  randomizer:{ tab: "more",    title: "Type randomizer", icon: "dice",    render: () => renderRandomizerPage() },
};

const MORE_GROUPS = [
  { label: "On the route", pages: ["maps", "candies", "trades", "trainers"] },
  { label: "Battle prep",  pages: ["dmgcalc", "weakness", "typechart", "ivcalc", "evtrain"] },
  { label: "Look up",      pages: ["moves", "items", "tms"] },
  { label: "Tournament",   pages: ["randomizer", "results", "rules"] },
];

function openPage(page) {
  if (!PAGES[page]) page = "home";
  closeSheet();
  STATE.currentPage = page;
  saveState();
  setActiveTab(PAGES[page].tab);
  window.scrollTo(0, 0);
  PAGES[page].render();
}
// Re-render the current page in place (keeps scroll position)
function refreshPage() {
  const y = window.scrollY;
  PAGES[STATE.currentPage]?.render();
  window.scrollTo(0, y);
}
function setActiveTab(tab) {
  $$("#tabbar button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
}

// Page header helper used by every page
function pageHead(title, sub = "", right = "") {
  return `<div class="page-head"><div class="grow"><h1 class="page-title">${escapeHtml(title)}</h1>${sub ? `<p class="page-sub">${sub}</p>` : ""}</div>${right}</div>`;
}
function backButton(label = "Back") {
  return `<button class="back-btn" id="backBtn">‹ ${escapeHtml(label)}</button>`;
}

// ============================ SHELL INIT ============================
function initShell() {
  applyTheme();
  updateGameChip();
  renderHeaderClock();
  setInterval(tick, 1000);

  $("#gameChip").addEventListener("click", openSettingsSheet);
  $("#hpClock").addEventListener("click", openClockSheet);
  $("#searchBtn").addEventListener("click", openSearchSheet);
  $("#tabbar").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-tab]");
    if (!b) return;
    if (b.dataset.tab === "more") return openMoreSheet();
    openPage(b.dataset.tab);
  });
  $("#mapFullscreenClose").addEventListener("click", closeFullscreenImage);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeFullscreenImage(); closeSheet(); }
  });

  openPage(STATE.currentPage);
}

function applyTheme() {
  document.body.dataset.gameFamily = gameInfo().family;
}
function updateGameChip() {
  $("#gameChipLabel").textContent = gameInfo().label;
  $("#gameChipCap").textContent = `Lv${STATE.levelCap}`;
}
function setGame(game) {
  if (!STATE.rules.games[game] || game === STATE.currentGame) return;
  STATE.currentGame = game;
  if (typeof mapState !== "undefined") mapState.openArea = null;
  applyTheme(); updateGameChip(); saveState();
}
function setLevelCap(cap) {
  STATE.levelCap = cap === 55 ? 55 : 60;
  updateGameChip(); saveState();
}

// ============================ TOURNAMENT CLOCK ============================
function getClockStart() {
  const v = parseInt(localStorage.getItem(LS_KEYS.clockStart) || "", 10);
  return Number.isFinite(v) ? v : null;
}
function getClockDurationMin() {
  const v = parseInt(localStorage.getItem(LS_KEYS.clockDuration) || "", 10);
  return Number.isFinite(v) && v > 0 ? v : DEFAULT_DURATION_MIN;
}
function setClockDurationMin(min) { localStorage.setItem(LS_KEYS.clockDuration, String(min > 0 ? min : DEFAULT_DURATION_MIN)); }
function startClock() { localStorage.setItem(LS_KEYS.clockStart, String(Date.now())); renderHeaderClock(); }
function resetClock() { localStorage.removeItem(LS_KEYS.clockStart); renderHeaderClock(); }

// { running, remainingMs, totalMs, frac, level: hi|mid|lo|out }
function clockState() {
  const start = getClockStart();
  const totalMs = getClockDurationMin() * 60000;
  if (!start) return { running: false, remainingMs: totalMs, totalMs, frac: 1, level: "hi", elapsedMs: 0 };
  const elapsedMs = Date.now() - start;
  const remainingMs = Math.max(0, totalMs - elapsedMs);
  const frac = remainingMs / totalMs;
  const level = remainingMs <= 0 ? "out" : frac > 0.5 ? "hi" : frac > 0.2 ? "mid" : "lo";
  return { running: true, remainingMs, totalMs, frac, level, elapsedMs };
}
function fmtClock(ms) {
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
function hpFillClass(cs) { return `hpbar-fill ${cs.level === "hi" ? "" : cs.level}`; }

function renderHeaderClock() {
  const cs = clockState();
  lastClockLevel = cs.running ? cs.level : null;
  $("#hpClock").innerHTML = `
    <div class="hpclock-top">
      <span class="hpclock-label">${cs.running ? (cs.level === "out" ? "Time's up" : "Time left") : "Clock"}</span>
      <span class="hpclock-time ${cs.running ? "" : "idle"}" id="hdrTime">${cs.running ? fmtClock(cs.remainingMs) : "Tap to start"}</span>
    </div>
    <div class="hpbar"><div class="${hpFillClass(cs)}" id="hdrFill" style="width:${(cs.frac * 100).toFixed(2)}%"></div></div>`;
}
let lastClockLevel = null;
function tick() {
  const cs = clockState();
  if (cs.running) {
    const t = $("#hdrTime"), f = $("#hdrFill");
    if (t) t.textContent = fmtClock(cs.remainingMs);
    if (f) { f.className = hpFillClass(cs); f.style.width = (cs.frac * 100).toFixed(2) + "%"; }
    if (cs.level !== lastClockLevel) renderHeaderClock();
  }
  if (typeof onClockTick === "function") onClockTick(cs);
}

function openClockSheet() {
  const cs = clockState();
  const durMin = getClockDurationMin();
  const body = `
    <div class="clock-hero panel">
      <div class="big" id="sheetClockBig">${fmtClock(cs.running ? cs.remainingMs : cs.totalMs)}</div>
      <div class="hpbar"><div class="${hpFillClass(cs)}" style="width:${(cs.frac * 100).toFixed(2)}%"></div></div>
      <div class="pace">${cs.running ? `${fmtHM(cs.elapsedMs)} played · started ${new Date(getClockStart()).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "Not started"}</div>
    </div>
    <div class="dur-row">
      <input type="number" id="durH" min="0" max="99" inputmode="numeric" value="${Math.floor(durMin / 60)}" aria-label="Hours"> h
      <input type="number" id="durM" min="0" max="59" inputmode="numeric" value="${durMin % 60}" aria-label="Minutes"> m
    </div>
    <p class="note" style="text-align:center">Run length. Changing it while the clock runs adjusts the time left.</p>`;
  const foot = cs.running
    ? `<div class="btn-row"><button class="btn btn-danger" id="clkReset">Reset clock</button><button class="btn btn-primary" id="clkDone">Done</button></div>`
    : `<button class="btn btn-primary btn-block" id="clkStart">Start the clock</button>`;
  openSheet({
    title: "Tournament clock", body, foot,
    onMount: (root) => {
      const readDur = () => {
        let h = parseInt($("#durH", root).value, 10); if (!Number.isFinite(h) || h < 0) h = 0;
        let m = parseInt($("#durM", root).value, 10); if (!Number.isFinite(m) || m < 0) m = 0;
        return Math.min(99 * 60 + 59, h * 60 + Math.min(59, m));
      };
      $$("#durH, #durM", root).forEach(i => i.addEventListener("input", () => { setClockDurationMin(readDur()); renderHeaderClock(); }));
      $("#clkStart", root)?.addEventListener("click", () => { setClockDurationMin(readDur()); startClock(); closeSheet(); toast("Clock started — good luck!", "success"); refreshPage(); });
      $("#clkDone", root)?.addEventListener("click", closeSheet);
      $("#clkReset", root)?.addEventListener("click", () => {
        if (confirm("Reset the tournament clock? This clears your start time.")) { resetClock(); closeSheet(); refreshPage(); }
      });
    },
  });
}

// ============================ SHEETS ============================
let activeSheet = null;
function openSheet({ title, body, foot = "", tall = false, onMount, onClose }) {
  closeSheet();
  const root = document.getElementById("sheetRoot");
  const overlay = document.createElement("div");
  overlay.className = "sheet-overlay";
  overlay.innerHTML = `
    <div class="sheet ${tall ? "tall" : ""}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="sheet-grip"></div>
      <div class="sheet-head"><h2 class="sheet-title">${escapeHtml(title)}</h2>
        <button class="icon-btn" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <div class="sheet-body">${body}</div>
      ${foot ? `<div class="sheet-foot">${foot}</div>` : ""}
    </div>`;
  overlay.addEventListener("click", (e) => { if (e.target === overlay || e.target.closest("[data-close]")) closeSheet(); });
  root.appendChild(overlay);
  document.body.style.overflow = "hidden";
  activeSheet = { overlay, onClose };
  if (onMount) onMount(overlay);
  return overlay;
}
function closeSheet() {
  if (!activeSheet) return;
  const { overlay, onClose } = activeSheet;
  activeSheet = null;
  overlay.remove();
  document.body.style.overflow = "";
  if (onClose) onClose();
}

// ============================ MORE MENU ============================
function openMoreSheet() {
  const body = MORE_GROUPS.map(g => `
    <div class="more-group"><h4>${escapeHtml(g.label)}</h4>
      <div class="tiles">${g.pages.map(p => `
        <button class="tile" data-page="${p}">${ICON[PAGES[p].icon] || ""}<span>${escapeHtml(PAGES[p].title)}</span></button>`).join("")}
      </div></div>`).join("") + `
    <div class="more-group"><h4>App</h4><div class="tiles">
      <button class="tile" id="moreSettings">${ICON.gear}<span>Game &amp; settings</span></button>
    </div></div>`;
  openSheet({
    title: "More", body,
    onMount: (root) => {
      $$("[data-page]", root).forEach(b => b.addEventListener("click", () => openPage(b.dataset.page)));
      $("#moreSettings", root).addEventListener("click", openSettingsSheet);
    },
  });
}

// ============================ SETTINGS ============================
function openSettingsSheet() {
  const fams = STATE.rules.gameFamilies;
  const gameRows = Object.entries(fams).map(([key, f]) => `
    <label class="field"><span>${escapeHtml(f.label)}</span>
      <div class="seg" data-fam="${key}">${f.members.map(g =>
        `<button data-game="${g}" class="${g === STATE.currentGame ? "on" : ""}">${escapeHtml(STATE.rules.games[g].label)}</button>`).join("")}</div>
    </label>`).join("");
  const body = `
    <div class="stack">${gameRows}</div>
    <div class="section-title">Level cap</div>
    <div class="seg" id="capSeg">${[55, 60].map(c => `<button data-cap="${c}" class="${STATE.levelCap === c ? "on" : ""}">Level ${c}</button>`).join("")}</div>

    <div class="section-title">Backup</div>
    <p class="note tight">Teams, drafts, results and run progress live only on this phone. Save a backup before switching phones or clearing Safari data.</p>
    <div class="btn-row">
      <button class="btn btn-quiet" id="bkExport">Copy backup</button>
      <button class="btn btn-quiet" id="bkImport">Restore backup</button>
    </div>
    <div id="bkArea" hidden style="margin-top:10px">
      <textarea id="bkText" placeholder="Paste a backup here…"></textarea>
      <button class="btn btn-primary btn-block" id="bkApply" style="margin-top:8px">Restore from pasted backup</button>
    </div>

    <div class="section-title">About</div>
    <p class="note tight">Version ${APP_VERSION}. Sprites © Nintendo / Game Freak via PokéAPI. Data mostly from PokéAPI and Bulbapedia.</p>
    <button class="btn btn-quiet btn-block" id="appUpdate">Check for app update</button>`;
  openSheet({
    title: "Game & settings", body,
    onMount: (root) => {
      $$("[data-game]", root).forEach(b => b.addEventListener("click", () => {
        setGame(b.dataset.game);
        $$("[data-game]", root).forEach(x => x.classList.toggle("on", x.dataset.game === STATE.currentGame));
        refreshPage();
      }));
      $$("[data-cap]", root).forEach(b => b.addEventListener("click", () => {
        setLevelCap(parseInt(b.dataset.cap, 10));
        $$("[data-cap]", root).forEach(x => x.classList.toggle("on", parseInt(x.dataset.cap, 10) === STATE.levelCap));
        refreshPage();
      }));
      $("#bkExport", root).addEventListener("click", () => copyText(exportBackup(), "Backup copied — paste it into Notes to keep it safe."));
      $("#bkImport", root).addEventListener("click", () => { $("#bkArea", root).hidden = false; $("#bkText", root).focus(); });
      $("#bkApply", root).addEventListener("click", () => {
        try {
          importBackup($("#bkText", root).value.trim());
          toast("Backup restored", "success");
          setTimeout(() => location.reload(), 600);
        } catch (e) { toast(e.message || "That backup couldn't be read", "error"); }
      });
      $("#appUpdate", root).addEventListener("click", async () => {
        try {
          const reg = await navigator.serviceWorker?.getRegistration();
          if (reg) await reg.update();
        } catch (e) { /* ignore */ }
        location.reload();
      });
    },
  });
}

function copyText(text, okMsg) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => toast(okMsg, "success"), () => prompt("Copy this:", text));
  } else {
    prompt("Copy this:", text);
  }
}

// ============================ GLOBAL SEARCH ============================
function openSearchSheet() {
  const body = `
    <div class="search-wrap">${ICON.search}<input type="search" id="gsInput" placeholder="Pokémon, move, item, place, trainer…" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div>
    <div class="search-results" id="gsResults"><p class="note" style="margin-top:14px">Searches ${escapeHtml(gameInfo().label)}: Pokémon, moves, items, map areas and gym/E4 trainers.</p></div>`;
  openSheet({
    title: "Search", body, tall: true,
    onMount: (root) => {
      const input = $("#gsInput", root);
      input.addEventListener("input", () => renderSearchResults(input.value, $("#gsResults", root)));
      setTimeout(() => input.focus(), 60);
    },
  });
}

function renderSearchResults(qRaw, out) {
  const q = qRaw.trim().toLowerCase();
  if (q.length < 2) { out.innerHTML = `<p class="note" style="margin-top:14px">Type at least two letters.</p>`; return; }
  const hit = (s) => String(s).toLowerCase().includes(q);
  const rank = (s) => String(s).toLowerCase().startsWith(q) ? 0 : 1;
  const byRank = (key) => (a, b) => rank(key(a)) - rank(key(b)) || key(a).localeCompare(key(b));

  const mons = DATA.pokemon.filter(p => hit(displayName(p.name)) || String(p.number) === q)
    .sort(byRank(p => displayName(p.name))).slice(0, 8);
  const moves = DATA.moves.filter(m => hit(m.name)).sort(byRank(m => m.name)).slice(0, 6);
  const game = STATE.currentGame;
  const items = DATA.items.filter(i => hit(i.name) && i.perGame?.[game]?.available).sort(byRank(i => i.name)).slice(0, 5);
  const areaIdx = buildAreaIndex(gameInfo().encountersKey);
  const areas = Object.keys(areaIdx).filter(hit).sort(byRank(a => a)).slice(0, 5);
  const trainers = getBossesForGame().filter(t => hit(t.name) || hit(t.location || "") || hit(t.specialty || "")).slice(0, 5);

  let html = "";
  if (mons.length) html += `<h4>Pokémon</h4><div class="list">${mons.map(p => `
    <button class="item" data-go="mon" data-v="${escapeHtml(p.name)}">${spriteBox(p, "sm")}
      <div class="item-main"><div class="item-title">${escapeHtml(displayName(p.name))} <span class="faint num tiny">#${p.number}</span></div>
      <div class="item-sub">${typePills(p.types, true)}${isInRegionalDex(p) ? "" : `<span class="faint">not in ${escapeHtml(gameInfo().label)}</span>`}</div></div>
      <span class="chev">›</span></button>`).join("")}</div>`;
  if (trainers.length) html += `<h4>Trainers</h4><div class="list">${trainers.map(t => `
    <button class="item" data-go="trainer" data-v="${escapeHtml(t.id)}"><div class="item-main">
      <div class="item-title">${escapeHtml(t.name)} ${t.specialty ? typePill(t.specialty, true) : ""}</div>
      <div class="item-sub">${escapeHtml(t.role)} · ${escapeHtml(t.location || "")}</div></div><span class="chev">›</span></button>`).join("")}</div>`;
  if (moves.length) html += `<h4>Moves</h4><div class="list">${moves.map(m => `
    <button class="item" data-go="move" data-v="${escapeHtml(m.name)}"><div class="item-main">
      <div class="item-title">${escapeHtml(m.name)} ${moveStatusBadge(moveStatus(m.name))}</div>
      <div class="item-sub">${typePill(m.type, true)} ${escapeHtml(moveLine(m))}</div></div><span class="chev">›</span></button>`).join("")}</div>`;
  if (areas.length) html += `<h4>Places</h4><div class="list">${areas.map(a => `
    <button class="item" data-go="area" data-v="${escapeHtml(a)}"><div class="item-main">
      <div class="item-title">${escapeHtml(a)}</div><div class="item-sub">${new Set(areaIdx[a].map(r => r.pokemon)).size} Pokémon</div></div><span class="chev">›</span></button>`).join("")}</div>`;
  if (items.length) html += `<h4>Items</h4><div class="list">${items.map(i => `
    <button class="item" data-go="item" data-v="${escapeHtml(i.name)}"><div class="item-main">
      <div class="item-title">${escapeHtml(i.name)}</div><div class="item-sub">${escapeHtml(i.perGame?.[game]?.flavor || i.shortEffect || "")}</div></div><span class="chev">›</span></button>`).join("")}</div>`;
  out.innerHTML = html || `<div class="empty"><div class="big">Nothing found</div>Try a shorter word, like “surf” or “moon”.</div>`;

  $$("[data-go]", out).forEach(b => b.addEventListener("click", () => {
    const v = b.dataset.v;
    switch (b.dataset.go) {
      case "mon": closeSheet(); showPokemonDetail(v); break;
      case "move": movesFilter.query = v; movesFilter.type = null; movesFilter.status = "all"; openPage("moves"); break;
      case "item": itemsFilter.query = v; itemsFilter.category = ""; openPage("items"); break;
      case "area": mapState.openArea = v; openPage("maps"); break;
      case "trainer": trainerFocus = v; openPage("trainers"); break;
    }
  }));
}

// ============================ FULLSCREEN IMAGE ============================
function openFullscreenImage(src) {
  const overlay = $("#mapFullscreen"), img = $("#mapFullscreenImg");
  img.onload = () => {
    const vw = window.innerWidth;
    img.style.width = vw + "px";
    img.style.height = (vw * img.naturalHeight / img.naturalWidth) + "px";
  };
  img.src = src;
  overlay.scrollLeft = 0; overlay.scrollTop = 0;
  overlay.hidden = false;
  document.body.style.overflow = "hidden";
}
function closeFullscreenImage() {
  const overlay = $("#mapFullscreen");
  if (overlay.hidden) return;
  overlay.hidden = true;
  document.body.style.overflow = "";
}

// ============================ SHARE LINKS ============================
function shareCurrentTeam() {
  if (!STATE.team.length) return toast("Your team is empty", "error");
  let encoded;
  try {
    const payload = { g: STATE.currentGame, lc: STATE.levelCap, t: STATE.team, cm: STATE.customMoves || {} };
    encoded = btoa(encodeURIComponent(JSON.stringify(payload)));
  } catch (e) { return toast("Couldn't build a share link", "error"); }
  copyText(location.href.split("#")[0] + "#team=" + encoded, "Share link copied");
}
function maybeImportSharedTeam() {
  const m = (location.hash || "").match(/team=([^&]+)/);
  if (!m) return;
  let payload;
  try { payload = JSON.parse(decodeURIComponent(atob(m[1]))); } catch (e) { return; }
  try { history.replaceState(null, "", location.href.split("#")[0]); } catch (e) {}
  const names = Array.isArray(payload.t) ? payload.t.filter(n => IDX.pokemonByName[n]) : [];
  if (!names.length) return;
  const gLabel = STATE.rules.games[payload.g]?.label || payload.g;
  if (confirm(`Import shared team?\n${names.length} Pokémon for ${gLabel} (Lv ${payload.lc} cap).\nThis replaces your current team.`)) {
    if (payload.g && STATE.rules.games[payload.g]) STATE.currentGame = payload.g;
    STATE.levelCap = (payload.lc === 55 ? 55 : 60);
    STATE.team = names.slice(0, 6);
    STATE.customMoves = (payload.cm && typeof payload.cm === "object") ? payload.cm : {};
    STATE.currentPage = "team";
    saveState();
  }
}
