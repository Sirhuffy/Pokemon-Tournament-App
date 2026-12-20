/* ==================================================================
   reference.js — Moves, Items, TMs, Trainers, Rare Candies, Trades, Rules
   ================================================================== */
"use strict";

// ============================ MOVES ============================
const movesFilter = { query: "", type: null, status: "all" };
function renderMovesPage() {
  const f = movesFilter;
  setContent(`
    ${pageHead("Moves", `${DATA.moves.length} moves · Gen 3 physical/special split by type`)}
    <div class="search-wrap">${ICON.search}<input type="search" id="moveSearch" placeholder="Search moves" value="${escapeHtml(f.query)}" autocomplete="off"></div>
    <div class="filters">
      <select class="fchip" id="moveType" aria-label="Type"><option value="">Any type</option>${TYPES.map(t => `<option ${f.type === t ? "selected" : ""}>${t}</option>`).join("")}</select>
      ${[["all", "All"], ["ok", "Allowed"], ["banned", "Banned"], ["warn", "Caution"]].map(([k, l]) => `<button class="fchip ${f.status === k ? "on" : ""}" data-status="${k}">${l}</button>`).join("")}
    </div>
    <div id="moveResults" style="margin-top:12px"></div>`);
  $("#moveSearch").addEventListener("input", (e) => { f.query = e.target.value; updateMoveResults(); });
  $("#moveType").addEventListener("change", (e) => { f.type = e.target.value || null; updateMoveResults(); });
  $$("[data-status]").forEach(b => b.addEventListener("click", () => { f.status = b.dataset.status; renderMovesPage(); }));
  updateMoveResults();
}
function updateMoveResults() {
  const f = movesFilter, q = f.query.trim().toLowerCase();
  let res = DATA.moves.filter(m => (!q || m.name.toLowerCase().includes(q)) && (!f.type || m.type === f.type)
    && (f.status === "all" || moveStatus(m.name) === f.status)).sort((a, b) => a.name.localeCompare(b.name));
  const total = res.length;
  res = res.slice(0, 120);
  $("#moveResults").innerHTML = !total ? `<div class="empty"><div class="big">No moves match</div></div>` :
    `<div class="list">${res.map(m => `<div class="item"><div class="item-main">
      <div class="item-title">${escapeHtml(m.name)} ${moveStatusBadge(moveStatus(m.name))} ${IDX.tutorInfo[gameInfo().learnsetKey]?.[m.name] ? `<span class="badge acc">tutor</span>` : ""}</div>
      <div class="item-sub">${typePill(m.type, true)} ${escapeHtml(moveLine(m))}${m.pp ? ` · ${m.pp} PP` : ""}</div>
      ${m.effect ? `<div class="item-body">${escapeHtml(m.effect)}</div>` : ""}</div></div>`).join("")}</div>
    ${total > res.length ? `<p class="status">Showing 120 of ${total}. Search to narrow it down.</p>` : ""}`;
}

// ============================ ITEMS ============================
const itemsFilter = { query: "", category: "", availableOnly: true };
function renderItemsPage() {
  if (!DATA.items.length) { setContent(pageHead("Items") + `<div class="empty"><div class="big">No item data</div></div>`); return; }
  const f = itemsFilter;
  const cats = [...new Set(DATA.items.map(i => i.category))].sort();
  setContent(`
    ${pageHead("Items", escapeHtml(gameInfo().label))}
    <div class="search-wrap">${ICON.search}<input type="search" id="itemSearch" placeholder="Search items" value="${escapeHtml(f.query)}" autocomplete="off"></div>
    <div class="filters">
      <button class="fchip ${f.availableOnly ? "on" : ""}" id="itemAvail">In this game</button>
      <select class="fchip" id="itemCat" aria-label="Category"><option value="">Any category</option>${cats.map(c => `<option value="${escapeHtml(c)}" ${f.category === c ? "selected" : ""}>${escapeHtml(c.replace(/-/g, " "))}</option>`).join("")}</select>
    </div>
    <div id="itemResults" style="margin-top:12px"></div>`);
  $("#itemSearch").addEventListener("input", e => { f.query = e.target.value; updateItemsList(); });
  $("#itemCat").addEventListener("change", e => { f.category = e.target.value; updateItemsList(); });
  $("#itemAvail").addEventListener("click", () => { f.availableOnly = !f.availableOnly; renderItemsPage(); });
  updateItemsList();
}
function updateItemsList() {
  const f = itemsFilter, game = STATE.currentGame, q = f.query.trim().toLowerCase();
  let res = DATA.items.filter(i => (!f.availableOnly || i.perGame?.[game]?.available) && (!f.category || i.category === f.category)
    && (!q || i.name.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
  const total = res.length;
  res = res.slice(0, 120);
  $("#itemResults").innerHTML = !total ? `<div class="empty"><div class="big">No items match</div></div>` :
    `<div class="list">${res.map(i => {
      const pg = i.perGame?.[game];
      const held = (pg?.heldBy || []).slice(0, 4).map(h => `${displayName(h.pokemon)}${h.rarity ? ` (${h.rarity}%)` : ""}`).join(", ");
      return `<div class="item"><div class="item-main">
        <div class="item-title">${escapeHtml(i.name)} <span class="badge">${escapeHtml(i.category.replace(/-/g, " "))}</span></div>
        <div class="item-body">${escapeHtml(pg?.flavor || i.shortEffect || i.effect || "")}</div>
        ${held ? `<div class="item-sub">Wild ones may hold it: ${escapeHtml(held)}</div>` : ""}</div></div>`;
    }).join("")}</div>
    ${total > res.length ? `<p class="status">Showing 120 of ${total}. Search to narrow it down.</p>` : ""}`;
}

// ============================ TMs / HMs ============================
const tmsFilter = { query: "", view: "tms" };
function renderTMsPage() {
  const vg = gameInfo().learnsetKey;
  const tms = (DATA.machines?.perGame?.[vg] || []).slice().sort((a, b) => {
    const hm = s => (s.tm || "").startsWith("HM") ? 1 : 0, n = s => parseInt((s.tm || "").slice(2), 10) || 0;
    return hm(a) - hm(b) || n(a) - n(b);
  });
  const tutors = DATA.tutors?.tutors?.[vg] || [];
  const view = tmsFilter.view;
  setContent(`
    ${pageHead("TMs & tutors", `${escapeHtml(gameInfo().label)} · ${tms.length} machines · ${tutors.length} tutor moves`)}
    <div class="seg" id="tmView">
      <button data-view="tms" class="${view === "tms" ? "on" : ""}">TMs &amp; HMs</button>
      <button data-view="tutors" class="${view === "tutors" ? "on" : ""}">Move tutors</button>
    </div>
    <div class="search-wrap" style="margin-top:10px">${ICON.search}<input type="search" id="tmSearch" placeholder="${view === "tms" ? "Number or move, e.g. 24 or Thunderbolt" : "Move or place, e.g. Swords Dance"}" value="${escapeHtml(tmsFilter.query)}" autocomplete="off"></div>
    ${view === "tutors" && tutorNoteForGame() ? `<p class="note">${escapeHtml(tutorNoteForGame())}</p>` : ""}
    <div id="tmResults" style="margin-top:12px"></div>`);

  const teamUsers = (move, idx) => STATE.team.filter(n => (idx[n]?.[vg] || []).includes(move));
  const usersLine = (users) => users.length ? `<div class="item-sub">Your team: ${users.map(n => escapeHtml(displayName(n))).join(", ")}</div>` : "";
  const draw = () => {
    const q = tmsFilter.query.trim().toLowerCase();
    const out = $("#tmResults");
    if (view === "tms") {
      const res = q ? tms.filter(t => t.tm.toLowerCase().includes(q) || t.move.toLowerCase().includes(q)) : tms;
      out.innerHTML = !res.length ? `<div class="empty"><div class="big">No machines match</div></div>` :
        `<div class="list">${res.map(t => {
          const md = getMoveData(t.move);
          return `<div class="item"><span class="num" style="min-width:44px; color:var(--accent)">${escapeHtml(t.tm)}</span><div class="item-main">
            <div class="item-title">${escapeHtml(t.move)} ${moveStatusBadge(moveStatus(t.move))}</div>
            <div class="item-sub">${md ? typePill(md.type, true) : ""} ${escapeHtml(moveLine(md))}</div>
            ${usersLine(teamUsers(t.move, IDX.tmsByPokemon))}</div></div>`;
        }).join("")}</div>`;
      return;
    }
    if (!tutors.length) {
      out.innerHTML = `<div class="empty"><div class="big">No move tutors in ${escapeHtml(gameInfo().label)}</div>
        ${gameInfo().family === "gsc" ? "Crystal is the only Gen 2 game with tutors." : "Emerald, FireRed and LeafGreen have tutors; Ruby and Sapphire don't."}</div>`;
      return;
    }
    const res = q ? tutors.filter(t => t.move.toLowerCase().includes(q) || t.location.toLowerCase().includes(q)) : tutors;
    out.innerHTML = !res.length ? `<div class="empty"><div class="big">No tutors match</div></div>` :
      `<div class="list">${res.map(t => {
        const md = getMoveData(t.move);
        return `<div class="item"><div class="item-main">
          <div class="item-title">${escapeHtml(t.move)} ${moveStatusBadge(moveStatus(t.move))}</div>
          <div class="item-sub">${md ? typePill(md.type, true) : ""} ${escapeHtml(moveLine(md))}</div>
          <div class="item-sub"><span class="badge acc">${escapeHtml(tutorWhere(t))}</span>${t.once ? ` <span class="badge">once</span>` : ""}${t.notes ? ` ${escapeHtml(t.notes)}` : ""}</div>
          ${usersLine(teamUsers(t.move, IDX.tutorByPokemon))}</div></div>`;
      }).join("")}</div>`;
  };
  $$("#tmView [data-view]").forEach(b => b.addEventListener("click", () => { tmsFilter.view = b.dataset.view; tmsFilter.query = ""; renderTMsPage(); }));
  $("#tmSearch").addEventListener("input", (e) => { tmsFilter.query = e.target.value; draw(); });
  draw();
}

// ============================ TRAINERS ============================
let trainerFocus = null; // trainer id to open (from search)
function renderTrainersPage() {
  const bosses = getBossesForGame();
  if (!bosses.length) { setContent(pageHead("Trainers") + `<div class="empty"><div class="big">No trainer data for this game yet</div></div>`); return; }
  let html = pageHead("Trainers", `${escapeHtml(gameInfo().label)} · gym leaders, Elite Four and Champion`);
  let lastRole = null;
  for (const t of bosses) {
    if (t.role !== lastRole) {
      if (lastRole) html += `</div>`;
      html += `<div class="section-title">${escapeHtml(t.role === "Gym Leader" ? "Gym Leaders" : t.role)}</div><div class="list">`;
      lastRole = t.role;
    }
    const r = rosterFor(t);
    html += `<details id="tr-${escapeHtml(t.id)}" ${trainerFocus === t.id ? "open" : ""}>
      <summary class="item"><div class="item-main">
        <div class="item-title">${escapeHtml(t.name)} ${t.specialty ? typePill(t.specialty, true) : ""}</div>
        <div class="item-sub">${escapeHtml(t.location || "")}${t.badge ? ` · ${escapeHtml(t.badge)}` : ""}</div>
        <div class="mini-sprites">${r.team.map(p => spriteImg(p.species, 32)).join("")}</div>
      </div><span class="chev">›</span></summary>
      <div class="detail-body">
        ${r.team.map(p => trainerMonHtml(p, true)).join("")}
        <p class="note">${[r.moneyReward ? `Reward ¥${r.moneyReward}` : "", r.tmReward || ""].filter(Boolean).map(escapeHtml).join(" · ")}
          ${t.source ? ` · <a href="${escapeHtml(t.source)}" target="_blank" rel="noopener">Bulbapedia</a>` : ""}</p>
      </div></details>`;
  }
  html += `</div>`;
  setContent(html);
  $$("[data-mon]", $("#content")).forEach(b => b.addEventListener("click", () => showPokemonDetail(b.dataset.mon)));
  if (trainerFocus) { $(`#tr-${CSS.escape(trainerFocus)}`)?.scrollIntoView({ block: "center" }); trainerFocus = null; }
}

// ============================ RARE CANDIES ============================
function renderCandiesPage() {
  if (!DATA.candies) { setContent(pageHead("Rare Candies") + `<div class="empty"><div class="big">No Rare Candy data</div></div>`); return; }
  const list = DATA.candies.perGame?.[STATE.currentGame] || [];
  const fam = gameInfo().family;
  const tip = fam === "frlg" ? "A Meowth with Pickup finds more as you go."
    : fam === "rse" ? (STATE.currentGame === "emerald"
      ? "A Zigzagoon with Pickup finds more — in Emerald it needs to be Lv 21+ before Rare Candies show up."
      : "A Zigzagoon with Pickup finds more as you go.") : "";
  let html = pageHead("Rare Candies", `${escapeHtml(gameInfo().label)} · ${list.length} spots in route order`);
  if (tip) html += `<div class="banner info">${escapeHtml(tip)}</div>`;
  if (!list.length) html += `<div class="empty"><div class="big">No spots logged for this game yet</div></div>`;
  else html += `<div class="list">${list.map((c, i) => {
    const imgs = Array.isArray(c.images) ? c.images : [];
    const main = `<span class="num" style="min-width:22px; color:var(--accent)">${i + 1}</span><div class="item-main">
      <div class="item-title">${escapeHtml(c.location)} ${c.method ? `<span class="badge">${escapeHtml(c.method)}</span>` : ""}</div>
      ${c.area || c.notes ? `<div class="item-sub">${escapeHtml([c.area, c.notes].filter(Boolean).join(" — "))}</div>` : ""}</div>`;
    return imgs.length
      ? `<details><summary class="item">${main}<span class="chev">›</span></summary><div class="detail-body"><div class="candy-imgs">${imgs.map(im =>
          `<img src="${escapeHtml(im.src)}" alt="Rare Candy spot in ${escapeHtml(c.location)}" loading="lazy" data-full="${escapeHtml(im.src)}">`).join("")}</div></div></details>`
      : `<div class="item">${main}</div>`;
  }).join("")}</div>`;
  setContent(html);
  $$("[data-full]").forEach(img => img.addEventListener("click", () => openFullscreenImage(img.dataset.full)));
}

// ============================ TRADES ============================
function renderTradesPage() {
  if (!DATA.trades) { setContent(pageHead("In-game trades") + `<div class="empty"><div class="big">No trade data</div></div>`); return; }
  const list = DATA.trades.perGame?.[STATE.currentGame] || [];
  let html = pageHead("In-game trades", `${escapeHtml(gameInfo().label)} · traded Pokémon gain 1.5× experience`);
  if (!list.length) html += `<div class="empty"><div class="big">No trades logged for this game yet</div></div>`;
  else html += `<div class="list">${list.map(t => {
    const gives = findPokemon(t.gives);
    return `<button class="item" ${gives ? `data-mon="${escapeHtml(gives.name)}"` : ""}>${spriteBox(t.gives)}<div class="item-main">
      <div class="item-title">${escapeHtml(t.gives || "?")} ${t.givesNickname ? `<span class="badge">“${escapeHtml(t.givesNickname)}”</span>` : ""} ${t.nature ? `<span class="badge">${escapeHtml(t.nature)}</span>` : ""}</div>
      <div class="item-sub">Give ${escapeHtml(t.wants || "?")} · ${escapeHtml(t.location || "?")}</div>
      ${t.heldItem ? `<div class="item-sub">Holds ${escapeHtml(t.heldItem)}</div>` : ""}
      ${t.notes ? `<div class="item-body">${escapeHtml(t.notes)}</div>` : ""}</div>${gives ? `<span class="chev">›</span>` : ""}</button>`;
  }).join("")}</div>`;
  setContent(html);
  $$("[data-mon]").forEach(b => b.addEventListener("click", () => showPokemonDetail(b.dataset.mon)));
}

// ============================ RULES ============================
function renderRulesPage() {
  const r = STATE.rules;
  const chips = (moves) => `<div class="row-flex" style="gap:6px; margin-top:8px">${moves.map(m => {
    const md = getMoveData(m);
    return `<span class="tmove">${md ? typePill(md.type, true) : ""}${escapeHtml(m)}</span>`;
  }).join("")}</div>`;
  const block = (title, cat, kind) => `<div class="panel ${kind === "bad" ? "" : ""}">
    <div class="row-flex" style="justify-content:space-between"><strong>${escapeHtml(title)}</strong>${kind === "bad" ? `<span class="badge bad">banned</span>` : kind === "warn" ? `<span class="badge warn">check with group</span>` : `<span class="badge good">allowed</span>`}</div>
    <p class="note">${escapeHtml(cat.rule)}</p>${chips(cat.moves)}</div>`;
  setContent(`
    ${pageHead("Rules", "Checked automatically on your team")}
    <div class="list">
      <div class="item"><div class="item-main"><div class="item-title">18 hours on a fresh cartridge</div><div class="item-sub">No outside help</div></div></div>
      <div class="item"><div class="item-main"><div class="item-title">Level cap ${STATE.levelCap}</div><div class="item-sub">Change it in Game &amp; settings</div></div></div>
      <div class="item"><div class="item-main"><div class="item-title">Trade evolutions with a partner are fine</div>
        <div class="item-sub">${escapeHtml((r.tradeEvolutions?.pokemon || []).map(displayName).join(", "))}</div></div></div>
    </div>

    <div class="section-title">Legendaries <span class="aside">fine for progress, not for the battle team</span></div>
    <div class="row-flex" style="gap:4px">${r.legendaries.map(n => `<button class="sprite-box sm" style="border:0;padding:0;cursor:pointer" data-mon="${escapeHtml(n)}" title="${escapeHtml(displayName(n))}">${spriteImg(n, 36)}</button>`).join("")}</div>

    <div class="section-title">Moves</div>
    <div>
      ${block("Accuracy reducers", r.bannedMoves.accuracyReducers, "bad")}
      ${block("One-hit KO", r.bannedMoves.ohko, "bad")}
      ${block("Recovery without damage", r.bannedMoves.nonDamagingRecovery, "bad")}
      ${block("Damaging moves that lower accuracy", r.warnMoves.damagingAccuracyReducers, "warn")}
      ${block("Recovery through damage", r.warnMoves.drainAndPainSplit, "ok")}
    </div>`);
  $$("[data-mon]").forEach(b => b.addEventListener("click", () => showPokemonDetail(b.dataset.mon)));
}
