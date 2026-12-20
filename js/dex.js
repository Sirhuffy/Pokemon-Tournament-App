/* ==================================================================
   dex.js — Pokédex list (draft-aware) and the Pokémon detail page.
   ================================================================== */
"use strict";

const pokedexFilter = { query: "", type: "", sort: "bst", regionOnly: true, includeLegendary: false, draftOnly: true, limit: 60 };
const SORTS = { bst: "Total", speed: "Speed", attack: "Attack", spAttack: "Sp. Atk", defense: "Defense", spDefense: "Sp. Def", hp: "HP", number: "Dex #", name: "A–Z" };

function renderPokedexPage() {
  const f = pokedexFilter;
  const hasDraft = STATE.draftedTypes.length > 0;
  const html = `
    ${pageHead("Pokédex", escapeHtml(gameInfo().label))}
    <div class="search-wrap">${ICON.search}<input type="search" id="pokeSearch" placeholder="Search by name or number" value="${escapeHtml(f.query)}" autocomplete="off"></div>
    <div class="filters">
      ${hasDraft ? `<button class="fchip ${f.draftOnly ? "on" : ""}" id="fDraft">Fits my draft</button>` : ""}
      <select class="fchip" id="pokeSort" aria-label="Sort">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}" ${f.sort === k ? "selected" : ""}>Sort: ${v}</option>`).join("")}</select>
      <select class="fchip" id="pokeType" aria-label="Type"><option value="">Any type</option>${TYPES.map(t => `<option ${f.type === t ? "selected" : ""}>${t}</option>`).join("")}</select>
      <button class="fchip ${f.regionOnly ? "on" : ""}" id="fRegion">${hasCuratedAvailability() ? "Catchable here" : "This region"}</button>
      <button class="fchip ${f.includeLegendary ? "on" : ""}" id="fLegend">Legendaries</button>
    </div>
    ${hasDraft && f.draftOnly ? `<div class="draft-summary" style="margin-top:10px">${draftPills(STATE.draftedTypes, true)}</div>` : ""}
    <div id="pokeResults" style="margin-top:12px"></div>`;
  setContent(html);

  $("#pokeSearch").addEventListener("input", (e) => { f.query = e.target.value; f.limit = 60; updatePokedexResults(); });
  $("#pokeSort").addEventListener("change", (e) => { f.sort = e.target.value; updatePokedexResults(); });
  $("#pokeType").addEventListener("change", (e) => { f.type = e.target.value; updatePokedexResults(); });
  $("#fRegion").addEventListener("click", () => { f.regionOnly = !f.regionOnly; renderPokedexPage(); });
  $("#fLegend").addEventListener("click", () => { f.includeLegendary = !f.includeLegendary; renderPokedexPage(); });
  $("#fDraft")?.addEventListener("click", () => { f.draftOnly = !f.draftOnly; renderPokedexPage(); });
  updatePokedexResults();
}

function updatePokedexResults() {
  const f = pokedexFilter;
  const q = f.query.trim().toLowerCase();
  let res = DATA.pokemon.slice();
  if (f.regionOnly) res = res.filter(isInRegionalDex);
  if (!f.includeLegendary) res = res.filter(p => !isLegendary(p.name));
  if (f.draftOnly && STATE.draftedTypes.length) res = res.filter(isOnDraft);
  if (f.type) res = res.filter(p => p.types.includes(f.type));
  if (q) res = res.filter(p => displayName(p.name).toLowerCase().includes(q) || String(p.number) === q);

  const k = f.sort;
  if (k === "bst") res.sort((a, b) => bst(b) - bst(a));
  else if (k === "number") res.sort((a, b) => a.number - b.number);
  else if (k === "name") res.sort((a, b) => displayName(a.name).localeCompare(displayName(b.name)));
  else res.sort((a, b) => (b.baseStats[k] || 0) - (a.baseStats[k] || 0));

  const total = res.length;
  const shown = res.slice(0, f.limit);
  const out = $("#pokeResults");
  if (!total) {
    out.innerHTML = `<div class="empty"><div class="big">No Pokémon match</div>Try turning off a filter.</div>`;
    return;
  }
  out.innerHTML = `<p class="note tight">${total} Pokémon</p><div class="list">${shown.map(dexRow).join("")}</div>
    ${total > shown.length ? `<button class="btn btn-quiet btn-block" id="dexMore" style="margin-top:10px">Show ${Math.min(60, total - shown.length)} more</button>` : ""}`;

  $("#dexMore")?.addEventListener("click", () => { f.limit += 60; updatePokedexResults(); });
  $$("#pokeResults [data-mon]").forEach(r => r.addEventListener("click", (e) => {
    if (e.target.closest("[data-toggle]")) return;
    showPokemonDetail(r.dataset.mon);
  }));
  $$("#pokeResults [data-toggle]").forEach(b => b.addEventListener("click", () => {
    const n = b.dataset.toggle;
    if (STATE.team.includes(n)) removeFromTeam(n); else { addToTeam(n); updatePokedexResults(); }
  }));
}

function dexRow(p) {
  const onTeam = STATE.team.includes(p.name);
  const legend = isLegendary(p.name);
  const k = pokedexFilter.sort;
  const stat = (k === "bst" || k === "number" || k === "name") ? `<span class="num">${bst(p)}</span> total`
    : `<span class="num">${p.baseStats[k]}</span> ${SORTS[k]}`;
  return `<div class="item tap" data-mon="${escapeHtml(p.name)}">${spriteBox(p)}
    <div class="item-main">
      <div class="item-title">${escapeHtml(displayName(p.name))} <span class="faint num tiny">#${p.number}</span> ${legend ? `<span class="badge bad">Legend</span>` : ""}</div>
      <div class="item-sub">${typePills(p.types, true)} ${stat}</div>
    </div>
    <div class="item-trail">
      <button class="btn btn-round ${onTeam ? "btn-danger" : "btn-primary"}" data-toggle="${escapeHtml(p.name)}" ${legend && !onTeam ? "disabled" : ""}
        aria-label="${onTeam ? "Remove from" : "Add to"} team">${onTeam ? "−" : "+"}</button>
    </div>
  </div>`;
}

// ============================ DETAIL ============================
const detailState = { name: null, backPage: "pokedex" };
PAGES.detail = { tab: "pokedex", title: "Pokémon", render: () => renderPokemonDetail() };

function showPokemonDetail(name) {
  const p = findPokemon(name);
  if (!p) return;
  if (STATE.currentPage !== "detail") detailState.backPage = STATE.currentPage;
  detailState.name = p.name;
  PAGES.detail.tab = PAGES[detailState.backPage]?.tab || "pokedex";
  openPage("detail");
}

function renderPokemonDetail() {
  const p = IDX.pokemonByName[detailState.name];
  if (!p) return openPage("home");
  const name = p.name;
  const onTeam = STATE.team.includes(name);
  const legend = isLegendary(name);
  const stats = p.baseStats;
  const learnset = getLearnset(name);
  const encounters = getEncounters(name);

  const statColor = (v) => v >= 110 ? "var(--hp-hi)" : v >= 80 ? "#9bd45a" : v >= 55 ? "var(--hp-mid)" : "var(--hp-lo)";
  const statRows = [["hp", "HP"], ["attack", "Atk"], ["defense", "Def"], ["spAttack", "SpA"], ["spDefense", "SpD"], ["speed", "Spe"]]
    .map(([k, l]) => `<span class="lbl">${l}</span><span class="val">${stats[k]}</span>
      <span class="bar"><i style="width:${Math.min(100, stats[k] / 160 * 100).toFixed(0)}%; background:${statColor(stats[k])}"></i></span>`).join("");

  // Defensive matchups
  const groups = { 4: [], 2: [], 0.5: [], 0.25: [], 0: [] };
  TYPES.forEach(t => { const m = typeEff(t, p.types); if (groups[m]) groups[m].push(t); });
  const mu = [[4, "4×"], [2, "2×"], [0.5, "½×"], [0.25, "¼×"], [0, "0×"]].filter(([m]) => groups[m].length)
    .map(([m, l]) => `<span class="mult" style="color:${m > 1 ? "var(--bad)" : "var(--good)"}">${l}</span><div class="types">${typePills(groups[m], true)}</div>`).join("");

  // Encounters, de-duplicated by area + method
  const seen = new Set();
  const enc = encounters.filter(e => { const k = `${e.area}|${e.method}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const trade = (DATA.trades?.perGame?.[STATE.currentGame] || []).find(t => normKey(t.gives) === normKey(displayName(name)));

  const levelMoves = learnset.filter(m => m.level <= STATE.levelCap);
  const overCap = learnset.filter(m => m.level > STATE.levelCap);
  const moveItem = (move, tag) => {
    const md = getMoveData(move);
    return `<div class="item"><div class="item-main"><div class="item-title">${escapeHtml(move)} ${moveStatusBadge(moveStatus(move))}</div>
      <div class="item-sub">${tag || ""} ${md ? typePill(md.type, true) : ""} ${escapeHtml(moveLine(md))}</div></div></div>`;
  };

  const vg = gameInfo().learnsetKey;
  const tmIdx = {}; (DATA.machines?.perGame?.[vg] || []).forEach(t => { tmIdx[t.move] = t.tm; });
  const tms = (IDX.tmsByPokemon[name]?.[vg] || []).slice().sort((a, b) => (tmIdx[a] || "ZZ").localeCompare(tmIdx[b] || "ZZ"));
  const eggs = (IDX.eggByPokemon[name]?.[vg] || []).slice().sort();
  const tutorMoves = getTutorMoves(name);

  const html = `
    ${backButton(PAGES[detailState.backPage]?.title || "Back")}
    <div class="row-flex" style="align-items:flex-start; gap:14px; flex-wrap:nowrap">
      ${spriteBox(p, "lg")}
      <div class="grow">
        <div class="faint num">#${p.number}</div>
        <h1 class="page-title">${escapeHtml(displayName(name))}</h1>
        <div class="mon-types" style="margin-top:6px">${typePills(p.types)}</div>
        <div class="row-flex" style="margin-top:8px; gap:4px">
          ${legend ? `<span class="badge bad">Legendary — not for battle teams</span>` : ""}
          ${!isOnDraft(p) ? `<span class="badge warn">off-draft</span>` : ""}
          ${!isInRegionalDex(p) ? `<span class="badge">not catchable in ${escapeHtml(gameInfo().label)}</span>` : ""}
          ${(STATE.rules.tradeEvolutions?.pokemon || []).includes(name) ? `<span class="badge acc">trade evolution</span>` : ""}
        </div>
      </div>
    </div>
    <div class="btn-row" style="margin-top:14px">
      ${onTeam ? `<button class="btn btn-danger" id="teamBtn">Remove from team</button>`
               : `<button class="btn btn-primary" id="teamBtn" ${legend ? "disabled" : ""}>Add to team</button>`}
      <button class="btn btn-quiet" id="dmgBtn">Damage calc</button>
    </div>

    <div class="section-title">Base stats <span class="aside">total ${bst(p)}</span></div>
    <div class="panel"><div class="stat-bars">${statRows}</div></div>

    <div class="section-title">Takes damage</div>
    <div class="panel"><div class="matchups">${mu}</div></div>

    <div class="section-title">Where to get it</div>
    ${trade ? `<div class="banner info">In-game trade: ${escapeHtml(trade.npc || "NPC")} in ${escapeHtml(trade.location || "?")} wants ${escapeHtml(trade.wants)}.</div>` : ""}
    ${enc.length ? `<div class="list">${enc.map(e => `
      <button class="item" data-area="${escapeHtml(e.area || "")}"><div class="item-main">
        <div class="item-title">${escapeHtml(e.area || "Unknown area")}</div>
        <div class="item-sub">${escapeHtml(methodLabel(e.method))} · Lv ${escapeHtml(e.levels || "?")} · ${escapeHtml(e.rate || "?")}</div></div><span class="chev">›</span></button>`).join("")}</div>`
      : `<p class="note">No wild encounters in ${escapeHtml(gameInfo().label)} — evolve, trade or breed for it.</p>`}

    <div class="section-title">Level-up moves <span class="aside">by Lv ${STATE.levelCap}</span></div>
    ${levelMoves.length ? `<div class="list">${levelMoves.map(m => moveItem(m.move, `<span class="badge">Lv ${m.level}</span>`)).join("")}</div>` : `<p class="note">None under the cap.</p>`}

    ${tms.length ? `<details class="list" style="margin-top:12px"><summary class="item"><div class="item-main"><div class="item-title">TMs &amp; HMs it can learn</div><div class="item-sub">${tms.length} machines</div></div><span class="chev">›</span></summary>
      ${tms.map(m => moveItem(m, tmIdx[m] ? `<span class="badge">${escapeHtml(tmIdx[m])}</span>` : "")).join("")}</details>` : ""}
    ${tutorMoves.length ? `<details class="list" style="margin-top:12px"><summary class="item"><div class="item-main"><div class="item-title">Move tutor moves</div><div class="item-sub">${tutorMoves.length} in ${escapeHtml(gameInfo().label)}</div></div><span class="chev">›</span></summary>
      <p class="note" style="padding:0 12px">${escapeHtml(tutorNoteForGame())}</p>
      ${tutorMoves.map(t => moveItem(t.move, t.tutors.map(tu => `<span class="badge acc">${escapeHtml(tutorWhere(tu))}</span>`).join(" "))).join("")}</details>` : ""}
    ${eggs.length ? `<details class="list" style="margin-top:12px"><summary class="item"><div class="item-main"><div class="item-title">Egg moves</div><div class="item-sub">${eggs.length} · breeding only</div></div><span class="chev">›</span></summary>
      ${eggs.map(m => moveItem(m, `<span class="badge warn">egg</span>`)).join("")}</details>` : ""}
    ${overCap.length ? `<details class="list" style="margin-top:12px"><summary class="item"><div class="item-main"><div class="item-title">Above the level cap</div><div class="item-sub">${overCap.length} moves</div></div><span class="chev">›</span></summary>
      ${overCap.map(m => moveItem(m.move, `<span class="badge">Lv ${m.level}</span>`)).join("")}</details>` : ""}

    <button class="btn btn-quiet btn-block" id="ivBtn" style="margin-top:16px">Check its ${isGen2() ? "DVs" : "IVs"}</button>`;
  setContent(html);

  $("#backBtn").addEventListener("click", () => openPage(detailState.backPage || "pokedex"));
  $("#teamBtn").addEventListener("click", () => { if (onTeam) removeFromTeam(name); else { addToTeam(name); refreshPage(); } });
  $("#dmgBtn").addEventListener("click", () => { dmgCalcState.attacker = name; dmgCalcState.move = null; openPage("dmgcalc"); });
  $("#ivBtn").addEventListener("click", () => { ivCalcContext.pokemonName = name; openPage("ivcalc"); });
  $$("[data-area]").forEach(b => b.addEventListener("click", () => { if (b.dataset.area) { mapState.openArea = b.dataset.area; openPage("maps"); } }));
}
