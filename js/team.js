/* ==================================================================
   team.js — team builder, drafted types, coverage, saved builds,
   move picker sheet.
   ================================================================== */
"use strict";

function teamViolations() {
  const issues = [];
  for (const name of STATE.team) {
    if (isLegendary(name)) issues.push(`${displayName(name)} is a legendary, so it can't be on your battle team.`);
    for (const slot of getActiveMoves(name)) {
      if (slot && moveStatus(slot.move) === "banned") issues.push(`${displayName(name)} knows ${slot.move}, which is banned.`);
    }
  }
  return issues;
}

// ============================ TEAM PAGE ============================
function renderTeamPage() {
  const teamObjs = STATE.team.map(n => IDX.pokemonByName[n]).filter(Boolean);
  const issues = teamViolations();
  const offDraft = teamObjs.filter(p => !isOnDraft(p));

  let html = pageHead("Team", `${teamObjs.length}/6 · ${escapeHtml(gameInfo().label)} · level ${STATE.levelCap} cap`,
    teamObjs.length ? `<button class="btn btn-sm btn-quiet" id="shareTeamBtn">Share</button>` : "");

  html += `<div class="panel" style="padding:10px 12px">
    <div class="row-flex" style="justify-content:space-between">
      <div class="draft-summary">${STATE.draftedTypes.length ? draftPills(STATE.draftedTypes, true) : `<span class="muted">No drafted types set</span>`}</div>
      <button class="btn btn-sm btn-quiet" id="editDraftBtn">${STATE.draftedTypes.length ? "Edit draft" : "Set draft"}</button>
    </div></div>`;

  if (issues.length) html += `<div class="banner bad"><strong>Rule problems</strong><br>${issues.map(escapeHtml).join("<br>")}</div>`;
  if (offDraft.length && STATE.draftedTypes.length) {
    html += `<div class="banner warn">${offDraft.map(p => escapeHtml(displayName(p.name))).join(", ")} ${offDraft.length === 1 ? "isn't" : "aren't"} in your drafted types.</div>`;
  }

  if (!teamObjs.length) {
    html += `<div class="empty"><div class="big">No Pokémon yet</div>
      Pick from the Pokédex${STATE.draftedTypes.length ? " — it's already filtered to your draft" : ""}.
      <br><button class="btn btn-primary" id="addBtn">Add Pokémon</button></div>`;
  } else {
    html += `<div style="margin-top:12px">${teamObjs.map(renderMonCard).join("")}</div>`;
    if (teamObjs.length < 6) html += `<button class="btn btn-quiet btn-block" id="addBtn" style="margin-top:12px">Add Pokémon (${6 - teamObjs.length} open)</button>`;

    html += `<div class="section-title">Weak spots <span class="aside">weak − resist</span></div>
      ${renderWeaknessSummary(teamObjs)}
      <div class="section-title">Coverage <span class="aside">members hitting 2×</span></div>
      ${renderOffenseSummary(teamObjs)}`;
  }

  html += renderSavedTeamsSection();
  setContent(html);

  $("#addBtn")?.addEventListener("click", () => { pokedexFilter.draftOnly = STATE.draftedTypes.length > 0; openPage("pokedex"); });
  $("#shareTeamBtn")?.addEventListener("click", shareCurrentTeam);
  $("#editDraftBtn").addEventListener("click", openDraftSheet);
  $$(".mon-card [data-remove]").forEach(b => b.addEventListener("click", () => {
    if (confirm(`Remove ${displayName(b.dataset.remove)} from your team?`)) removeFromTeam(b.dataset.remove);
  }));
  $$(".mon-card [data-detail]").forEach(b => b.addEventListener("click", () => showPokemonDetail(b.dataset.detail)));
  $$(".move-btn").forEach(b => b.addEventListener("click", () => openMovePicker(b.dataset.pokemon, parseInt(b.dataset.slot, 10))));
  $$("[data-reset-moves]").forEach(b => b.addEventListener("click", () => {
    clearCustomMovesFor(b.dataset.resetMoves);
    toast(`${displayName(b.dataset.resetMoves)}'s moves reset to auto`);
    refreshPage();
  }));
  wireSavedTeams();
}

function renderMonCard(p) {
  const slots = getActiveMoves(p.name);
  const stats = p.baseStats;
  const hasCustom = STATE.customMoves[p.name]?.some(s => s);
  const eggs = (IDX.eggByPokemon[p.name] || {})[gameInfo().learnsetKey] || [];
  const statCell = (k, lbl) => `<div class="${stats[k] >= 100 ? "hi" : stats[k] < 50 ? "lo" : ""}"><b>${stats[k]}</b><span>${lbl}</span></div>`;

  const moves = [0, 1, 2, 3].map(i => {
    const s = slots[i];
    if (!s) return `<button class="move-btn empty" data-pokemon="${escapeHtml(p.name)}" data-slot="${i}">+ Pick a move</button>`;
    const md = getMoveData(s.move);
    const st = moveStatus(s.move);
    const isTutor = s.level == null && isTutorMove(p.name, s.move) && !isTmMove(p.name, s.move);
    const isEgg = !isTutor && eggs.includes(s.move) && s.level == null;
    const flag = st === "banned" ? "flag-bad" : st === "warn" ? "flag-warn" : isTutor ? "flag-tutor" : isEgg ? "flag-egg" : "";
    const meta = md ? `${md.type}${md.power ? ` · ${md.power}` : ""}${s.level != null ? ` · Lv ${s.level}` : ""}` : "";
    return `<button class="move-btn ${flag} ${s.custom ? "custom" : ""}" style="--mt:var(--t-${md?.type || "x"})" data-pokemon="${escapeHtml(p.name)}" data-slot="${i}">
      <span class="mn">${escapeHtml(s.move)}</span><span class="mm">${escapeHtml(meta)}</span></button>`;
  }).join("");

  return `<div class="mon-card">
    <div class="mon-head">
      <button class="sprite-box" style="border:0;padding:0;cursor:pointer" data-detail="${escapeHtml(p.name)}" aria-label="Details for ${escapeHtml(displayName(p.name))}">${spriteImg(p, 48)}</button>
      <div class="grow">
        <div class="mon-name">${escapeHtml(displayName(p.name))} <span class="dexno">#${p.number}</span>
          ${isLegendary(p.name) ? `<span class="badge bad">Legendary</span>` : ""}
          ${!isOnDraft(p) ? `<span class="badge warn">off-draft</span>` : ""}</div>
        <div class="mon-types">${typePills(p.types, true)}</div>
      </div>
      <button class="btn btn-round btn-quiet" data-remove="${escapeHtml(p.name)}" aria-label="Remove ${escapeHtml(displayName(p.name))}">×</button>
    </div>
    <div class="mon-stats">${statCell("hp","HP")}${statCell("attack","Atk")}${statCell("defense","Def")}${statCell("spAttack","SpA")}${statCell("spDefense","SpD")}${statCell("speed","Spe")}</div>
    <div class="moves-grid">${moves}</div>
    <div class="mon-foot">
      <span class="muted tiny">Total ${bst(p)} · tap a move to change it</span>
      ${hasCustom ? `<button class="btn btn-sm btn-quiet" data-reset-moves="${escapeHtml(p.name)}">Auto moves</button>` : ""}
    </div>
  </div>`;
}

function addToTeam(name) {
  if (STATE.team.includes(name)) return toast(`${displayName(name)} is already on your team`);
  if (STATE.team.length >= 6) return toast("Your team is full (6 max)", "error");
  if (isLegendary(name)) return toast(`${displayName(name)} is a legendary — not allowed on battle teams`, "error");
  STATE.team.push(name);
  saveState();
  toast(`Added ${displayName(name)}`, "success");
}
function removeFromTeam(name) {
  STATE.team = STATE.team.filter(n => n !== name);
  delete STATE.customMoves[name];
  saveState();
  toast(`Removed ${displayName(name)}`);
  refreshPage();
}

// ============================ DRAFTED TYPES ============================
// A draft is a list of up to 6 type draws; the same type can be drawn twice.
// Tap a type to add it (or remove every copy of it); the small + adds another copy.
function draftCount(list, t) { return list.filter(x => x === t).length; }

function renderDraftGrid(list, gridId) {
  const full = list.length >= 6;
  return `<div class="draft-grid" id="${gridId}">${TYPES.map(t => {
    const n = draftCount(list, t);
    return `<div class="draft-cell">
      <button class="draft-chip type-${t} ${n ? "on" : "off"}" data-type="${t}" aria-pressed="${n > 0}"
        aria-label="${t}${n ? `, drafted ${n === 1 ? "once" : n + " times"}. Tap to remove` : ". Tap to add"}">${t}${n > 1 ? ` <span class="draft-count">×${n}</span>` : ""}</button>
      ${n && !full ? `<button class="draft-plus" data-plus="${t}" aria-label="Add another ${t}">+</button>` : ""}
    </div>`;
  }).join("")}</div>`;
}
// Wires a draft grid; `list` is mutated in place, then onChange() runs.
function wireDraftGrid(root, gridId, list, onChange) {
  const add = (t) => {
    if (list.length >= 6) return toast("That's 6 draws — remove a type first", "error");
    list.push(t); onChange();
  };
  $$(`#${gridId} .draft-chip`, root).forEach(btn => btn.addEventListener("click", () => {
    const t = btn.dataset.type;
    if (draftCount(list, t)) { for (let i = list.length - 1; i >= 0; i--) if (list[i] === t) list.splice(i, 1); onChange(); }
    else add(t);
  }));
  $$(`#${gridId} .draft-plus`, root).forEach(btn => btn.addEventListener("click", (e) => { e.stopPropagation(); add(btn.dataset.plus); }));
}
// Draft shown as pills, grouping repeats ("Fire ×2")
function draftPills(list, sm = false) {
  const seen = [];
  (list || []).forEach(t => { if (!seen.includes(t)) seen.push(t); });
  return seen.map(t => { const n = draftCount(list, t);
    return `<span class="type type-${escapeHtml(t)}${sm ? " sm" : ""}">${escapeHtml(t)}${n > 1 ? ` ×${n}` : ""}</span>`; }).join("");
}

function renderDraftEditor() {
  const sel = STATE.draftedTypes;
  return `${renderDraftGrid(sel, "draftGrid")}
    <div class="row-flex" style="justify-content:space-between; margin-top:8px">
      <span class="note" style="margin:0">${sel.length ? "Tap + if you drew a type twice. Tap the type itself to remove it." : "Tap the types you drew (up to 6)."}</span>
      ${sel.length ? `<button class="btn btn-sm btn-quiet" id="draftClear">Clear</button>` : ""}
    </div>`;
}
function wireDraftEditor(onChange, root = document) {
  wireDraftGrid(root, "draftGrid", STATE.draftedTypes, () => { saveState(); onChange(); });
  $("#draftClear", root)?.addEventListener("click", () => { STATE.draftedTypes = []; saveState(); onChange(); });
}
function openDraftSheet() {
  const mount = (root) => {
    $(".sheet-body", root).innerHTML = renderDraftEditor();
    wireDraftEditor(() => mount(root), root);
  };
  openSheet({ title: "Drafted types", body: "", foot: `<button class="btn btn-primary btn-block" data-close>Done</button>`,
    onMount: mount, onClose: () => refreshPage() });
}

// ============================ COVERAGE ============================
function renderWeaknessSummary(teamObjs) {
  const cells = TYPES.map(atk => {
    let weak = 0, resist = 0;
    teamObjs.forEach(p => { const m = typeEff(atk, p.types); if (m >= 2) weak++; else if (m < 1) resist++; });
    return { atk, weak, resist, net: weak - resist };
  }).sort((a, b) => b.net - a.net || b.weak - a.weak);
  return `<div class="cov-grid">${cells.map(c => `
    <div class="cov-cell ${c.net >= 2 ? "bad" : c.net < 0 ? "good" : c.net === 0 ? "zero" : ""}" title="${c.weak} weak, ${c.resist} resist">
      ${typePill(c.atk, true)}<span class="v">${c.net > 0 ? "+" + c.net : c.net}</span></div>`).join("")}</div>
    <p class="note">Positive numbers mean more of your team is weak to that type than resists it.</p>`;
}
function renderOffenseSummary(teamObjs) {
  const cover = Object.fromEntries(TYPES.map(t => [t, 0]));
  teamObjs.forEach(p => {
    const moveTypes = new Set();
    getActiveMoves(p.name).forEach(s => { const md = s && getMoveData(s.move); if (md && md.power) moveTypes.add(md.type); });
    TYPES.forEach(def => { if ([...moveTypes].some(t => typeEff(t, [def]) >= 2)) cover[def]++; });
  });
  const sorted = Object.entries(cover).sort((a, b) => a[1] - b[1]);
  return `<div class="cov-grid">${sorted.map(([t, c]) => `
    <div class="cov-cell ${c === 0 ? "bad" : c >= 2 ? "good" : ""}">${typePill(t, true)}<span class="v">${c}</span></div>`).join("")}</div>
    <p class="note">Based on each member's current four moves. Red means nobody hits that type super-effectively.</p>`;
}

// ============================ SAVED BUILDS ============================
function renderSavedTeamsSection() {
  const slots = Object.entries(STATE.savedTeams);
  return `<div class="section-title">Saved builds</div>
    <div class="row-flex">
      <input type="text" id="saveTeamName" placeholder="Name this build" autocomplete="off" maxlength="40" class="grow" style="flex:1">
      <button class="btn btn-primary" id="saveTeamBtn">Save</button>
    </div>
    ${slots.length ? `<div class="list" style="margin-top:10px">${slots.map(([name, d]) => `
      <div class="item">
        <div class="mini-sprites">${(d.team || []).slice(0, 6).map(n => spriteImg(n, 32)).join("")}</div>
        <div class="item-main"><div class="item-title">${escapeHtml(name)}</div>
          <div class="item-sub">${escapeHtml(STATE.rules.games[d.game]?.label || d.game)} · Lv ${d.levelCap}</div></div>
        <div class="item-trail">
          <button class="btn btn-sm btn-quiet" data-load="${escapeHtml(name)}">Load</button>
          <button class="btn btn-sm btn-danger" data-del="${escapeHtml(name)}" aria-label="Delete ${escapeHtml(name)}">×</button>
        </div></div>`).join("")}</div>`
      : `<p class="note">Save your current team to keep a few plans ready for whatever types you draw.</p>`}`;
}
function wireSavedTeams() {
  $("#saveTeamBtn")?.addEventListener("click", () => {
    const name = ($("#saveTeamName")?.value || "").trim();
    if (!name) return toast("Name the build first", "error");
    if (!STATE.team.length) return toast("Your team is empty", "error");
    STATE.savedTeams[name] = { game: STATE.currentGame, levelCap: STATE.levelCap, team: [...STATE.team],
      customMoves: JSON.parse(JSON.stringify(STATE.customMoves || {})) };
    saveState(); toast(`Saved "${name}"`, "success"); refreshPage();
  });
  $$("[data-load]").forEach(b => b.addEventListener("click", () => loadSavedTeam(b.dataset.load)));
  $$("[data-del]").forEach(b => b.addEventListener("click", () => {
    if (confirm(`Delete saved build "${b.dataset.del}"?`)) { delete STATE.savedTeams[b.dataset.del]; saveState(); refreshPage(); }
  }));
}
function loadSavedTeam(name) {
  const d = STATE.savedTeams[name];
  if (!d) return;
  if (STATE.team.length && !confirm(`Load "${name}"? This replaces your current team.`)) return;
  if (d.game && STATE.rules.games[d.game]) setGame(d.game);
  setLevelCap(d.levelCap === 55 ? 55 : 60);
  STATE.team = (d.team || []).filter(n => IDX.pokemonByName[n]);
  STATE.customMoves = (d.customMoves && typeof d.customMoves === "object") ? d.customMoves : {};
  saveState(); toast(`Loaded "${name}"`, "success"); refreshPage();
}

// ============================ MOVE PICKER ============================
function openMovePicker(pokemonName, slot) {
  const body = `
    <div class="search-wrap">${ICON.search}<input type="search" id="mpSearch" placeholder="Search moves" autocomplete="off"></div>
    <div id="mpBody" style="margin-top:6px"></div>`;
  const foot = `<button class="btn btn-quiet btn-block" id="mpAuto">Let the app pick this slot</button>`;
  openSheet({
    title: `${displayName(pokemonName)} — move ${slot + 1}`, body, foot, tall: true,
    onMount: (root) => {
      const draw = () => drawMovePicker(root, pokemonName, slot, $("#mpSearch", root).value);
      $("#mpSearch", root).addEventListener("input", draw);
      $("#mpAuto", root).addEventListener("click", () => {
        setCustomMove(pokemonName, slot, null); closeSheet(); toast("Slot set to auto"); refreshPage();
      });
      draw();
    },
  });
}
function drawMovePicker(root, pokemon, slot, query) {
  const all = getAllAvailableMoves(pokemon);
  const custom = STATE.customMoves[pokemon] || [];
  const taken = new Set(getActiveMoves(pokemon).map((s, i) => i !== slot && s ? s.move : null).filter(Boolean));
  const q = query.trim().toLowerCase();
  const match = (m) => !q || m.toLowerCase().includes(q);
  const row = (move, tag) => {
    const md = getMoveData(move);
    const st = moveStatus(move);
    return `<button class="item" data-move="${escapeHtml(move)}" ${taken.has(move) ? `style="opacity:.5"` : ""}>
      <div class="item-main"><div class="item-title">${escapeHtml(move)} ${moveStatusBadge(st)} ${tag || ""}</div>
        <div class="item-sub">${md ? typePill(md.type, true) : ""} ${escapeHtml(moveLine(md))}${taken.has(move) ? " · already on this Pokémon" : ""}</div></div>
    </button>`;
  };
  const group = (title, note, rows) => rows.length ? `<div class="section-title" style="margin-top:16px">${title}</div>${note ? `<p class="note tight">${note}</p>` : ""}<div class="list">${rows.join("")}</div>` : "";
  let html = "";
  html += group(`Level-up, by Lv ${STATE.levelCap}`, "", all.legal.filter(m => match(m.move)).map(m => row(m.move, `<span class="badge">Lv ${m.level}</span>`)));
  html += group("TMs & HMs", "", all.tms.filter(t => match(t.move)).map(t => row(t.move, t.tm ? `<span class="badge">${escapeHtml(t.tm)}</span>` : "")));
  html += group("Move tutors", tutorNoteForGame(), (all.tutors || []).filter(t => match(t.move)).map(t =>
    row(t.move, t.tutors.map(tu => `<span class="badge acc">${escapeHtml(tutorWhere(tu))}</span>`).join(" "))));
  html += group("Egg moves", "Breeding only. An egg costs roughly 30 minutes of the clock.", (all.eggs || []).filter(e => match(e.move)).map(e => row(e.move, `<span class="badge warn">egg</span>`)));
  html += group("Above the level cap", "", all.overCap.filter(m => match(m.move)).map(m => row(m.move, `<span class="badge">Lv ${m.level}</span>`)));
  const body = $("#mpBody", root);
  body.innerHTML = html || `<div class="empty"><div class="big">No moves match</div></div>`;
  $$("[data-move]", body).forEach(b => b.addEventListener("click", () => {
    setCustomMove(pokemon, slot, b.dataset.move);
    closeSheet(); toast(`${displayName(pokemon)} now knows ${b.dataset.move}`, "success"); refreshPage();
  }));
}
