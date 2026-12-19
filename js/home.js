/* ==================================================================
   home.js — the "glance" screen.
   Before the clock starts: draft → candidates → team.
   Once it's running: time left, next boss + your answers, team.
   ================================================================== */
"use strict";

const homeState = { pickSort: "speed" };

function renderHomePage() {
  const cs = clockState();
  const html = cs.running ? homeLive(cs) : homePrep(cs);
  setContent(html);
  wireHome();
}

// ---------- prep mode ----------
function homePrep(cs) {
  return `
    ${pageHead("Ready to run", `${escapeHtml(gameInfo().label)} · level ${STATE.levelCap} cap`)}
    <div class="panel clock-hero">
      <div class="big num">${fmtClock(cs.totalMs)}</div>
      <div class="hpbar"><div class="hpbar-fill" style="width:100%"></div></div>
      <div class="btn-row" style="margin-top:4px">
        <button class="btn btn-quiet" id="homeClockLen">Change length</button>
        <button class="btn btn-primary" id="homeStart">Start the clock</button>
      </div>
    </div>

    <div class="section-title">Your drafted types <span class="aside">${STATE.draftedTypes.length}/6</span></div>
    ${renderDraftEditor()}

    ${STATE.draftedTypes.length ? homeCandidates() : ""}

    <div class="section-title">Your team <button class="aside" data-page="team">Edit</button></div>
    ${teamStripHtml()}

    <div class="section-title">Plan the route</div>
    <div class="tiles">
      ${homeTile("runplan", ICON.flag, "Run plan", `${getBossesForGame().length} bosses`)}
      ${homeTile("candies", ICON.candy, "Rare Candies", `${(DATA.candies?.perGame?.[STATE.currentGame] || []).length} spots`)}
      ${homeTile("trades", ICON.trade, "Trades", `${(DATA.trades?.perGame?.[STATE.currentGame] || []).length} in this game`)}
      ${homeTile("maps", ICON.map, "Maps", "Wild Pokémon by area")}
      ${homeTile("rules", ICON.rules, "Rules", "Bans & level cap")}
      ${homeTile("results", ICON.trophy, "Results", STATE.results.length ? `${STATE.results.length} year${STATE.results.length === 1 ? "" : "s"} logged` : "Log each year")}
    </div>`;
}

// Strongest obtainable, non-legendary Pokémon that fit the draft
function draftCandidates(sortKey = "speed") {
  return DATA.pokemon
    .filter(p => isInRegionalDex(p) && !isLegendary(p.name) && isOnDraft(p))
    .sort((a, b) => sortKey === "speed"
      ? b.baseStats.speed - a.baseStats.speed || bst(b) - bst(a)
      : bst(b) - bst(a));
}
function homeCandidates() {
  const list = draftCandidates(homeState.pickSort);
  const top = list.slice(0, 8);
  return `
    <div class="section-title">Best fits for your draft <span class="aside">${list.length} options</span></div>
    <div class="seg" id="pickSort" style="margin-bottom:10px">
      <button data-sort="speed" class="${homeState.pickSort === "speed" ? "on" : ""}">Fastest</button>
      <button data-sort="bst" class="${homeState.pickSort === "bst" ? "on" : ""}">Highest total</button>
    </div>
    <div class="list">${top.map(p => candidateRow(p)).join("")}</div>
    <button class="btn btn-quiet btn-block" style="margin-top:8px" id="seeAllDraft">See all ${list.length} in the Pokédex</button>`;
}
function candidateRow(p) {
  const onTeam = STATE.team.includes(p.name);
  const stat = homeState.pickSort === "speed" ? `<span class="num">${p.baseStats.speed}</span> Spe` : `<span class="num">${bst(p)}</span> total`;
  return `<div class="item tap" data-mon="${escapeHtml(p.name)}">${spriteBox(p)}
    <div class="item-main"><div class="item-title">${escapeHtml(displayName(p.name))}</div>
      <div class="item-sub">${typePills(p.types, true)} ${stat}</div></div>
    <div class="item-trail">${onTeam
      ? `<button class="btn btn-sm btn-quiet" data-remove="${escapeHtml(p.name)}" aria-label="Remove from team">On team</button>`
      : `<button class="btn btn-sm btn-primary" data-add="${escapeHtml(p.name)}" aria-label="Add to team">Add</button>`}</div>
  </div>`;
}

// ---------- live mode ----------
function homeLive(cs) {
  const bosses = getBossesForGame();
  const done = getRunProgress();
  const next = bosses.find(b => !done.includes(b.id));
  return `
    <div class="panel clock-hero">
      <div class="big num" id="homeBig">${fmtClock(cs.remainingMs)}</div>
      <div class="hpbar"><div class="${hpFillClass(cs)}" id="homeFill" style="width:${(cs.frac * 100).toFixed(2)}%"></div></div>
      <div class="pace" id="homePace">${escapeHtml(runPaceText())}</div>
    </div>

    ${next ? nextBossPanel(next) : `
      <div class="panel accent" style="margin-top:12px; text-align:center">
        <div class="page-title" style="font-size:22px">Champion beaten</div>
        <p class="note">Every boss for ${escapeHtml(gameInfo().label)} is checked off. Log how it went in Results.</p>
        <button class="btn btn-primary" data-page="results">Open results</button>
      </div>`}

    <div class="section-title">Your team <button class="aside" data-page="team">Edit</button></div>
    ${teamStripHtml()}

    <div class="section-title">Quick look</div>
    <div class="tiles">
      ${homeTile("candies", ICON.candy, "Rare Candies", "In route order")}
      ${homeTile("trades", ICON.trade, "Trades", "1.5× exp")}
      ${homeTile("maps", ICON.map, "Maps", "What's on this route")}
      ${homeTile("dmgcalc", ICON.calc, "Damage calc", "At your level cap")}
      ${homeTile("typechart", ICON.chart, "Type chart", "")}
      ${homeTile("runplan", ICON.flag, "Run plan", "All bosses")}
    </div>

    ${STATE.draftedTypes.length ? `<div class="section-title">Drafted types</div><div class="draft-summary">${draftPills(STATE.draftedTypes)}</div>` : ""}`;
}

function nextBossPanel(t) {
  const roster = t.rosters.find(r => r.games.includes(STATE.currentGame));
  const top = Math.max(...roster.team.map(p => p.level));
  return `
    <div class="panel accent next-boss" style="margin-top:12px">
      <div class="row-flex" style="justify-content:space-between; margin-bottom:8px">
        <span class="badge acc">Next up · ${escapeHtml(t.role)}</span>
        <span class="muted tiny">highest Lv <span class="num">${top}</span></span>
      </div>
      <div class="who"><div class="grow">
        <div class="nm">${escapeHtml(t.name)}</div>
        <div class="item-sub">${t.specialty ? typePill(t.specialty, true) : ""} ${escapeHtml(t.location || "")}</div>
      </div></div>
      <div class="roster">${roster.team.map(p => {
        const ans = bestAnswer(p.species);
        return `<div class="roster-mon">
          ${spriteImg(p.species, 56)}
          <div class="nm">${escapeHtml(displayName(p.species))}</div>
          <div class="lv">Lv ${p.level}</div>
          ${STATE.team.length ? (ans && ans.eff > 0
            ? `<div class="ans">${escapeHtml(displayName(ans.pokemon))}: ${escapeHtml(ans.move)}${ans.eff !== 1 ? ` (${multLabel(ans.eff)})` : ""}</div>`
            : `<div class="ans none">No good answer</div>`) : ""}
        </div>`;
      }).join("")}</div>
      ${STATE.team.length ? `<p class="note">Answers pick the hardest-hitting move on your team, from type, STAB and attack stat.</p>` : `<p class="note">Add your team to see which of your Pokémon answers each of theirs.</p>`}
      <div class="btn-row" style="margin-top:8px">
        <button class="btn btn-quiet" data-page="runplan">Full run plan</button>
        <button class="btn btn-primary" id="homeClearBoss" data-boss="${escapeHtml(t.id)}">Mark ${escapeHtml(t.name)} beaten</button>
      </div>
    </div>`;
}

// ---------- shared bits ----------
function homeTile(page, icon, label, sub) {
  return `<button class="tile" data-page="${page}">${icon}<span>${escapeHtml(label)}${sub ? `<span class="sub">${escapeHtml(sub)}</span>` : ""}</span></button>`;
}
function teamStripHtml() {
  const tiles = [];
  for (let i = 0; i < 6; i++) {
    const name = STATE.team[i];
    const p = name && IDX.pokemonByName[name];
    if (!p) { tiles.push(`<button class="team-tile empty" data-page="pokedex">+ Add</button>`); continue; }
    tiles.push(`<button class="team-tile ${isOnDraft(p) ? "" : "off"}" data-mon="${escapeHtml(p.name)}">
      ${spriteImg(p, 64)}<div class="nm">${escapeHtml(displayName(p.name))}</div>
      <div class="tp">${typePills(p.types, true)}</div></button>`);
  }
  return `<div class="team-strip">${tiles.join("")}</div>`;
}

function wireHome() {
  const c = $("#content");
  $$("[data-page]", c).forEach(b => b.addEventListener("click", () => openPage(b.dataset.page)));
  $$("[data-mon]", c).forEach(b => b.addEventListener("click", (e) => {
    if (e.target.closest("[data-add],[data-remove]")) return;
    showPokemonDetail(b.dataset.mon);
  }));
  $$("[data-add]", c).forEach(b => b.addEventListener("click", () => { addToTeam(b.dataset.add); refreshPage(); }));
  $$("[data-remove]", c).forEach(b => b.addEventListener("click", () => { removeFromTeam(b.dataset.remove); }));
  $("#homeStart")?.addEventListener("click", () => { startClock(); toast("Clock started — good luck!", "success"); refreshPage(); });
  $("#homeClockLen")?.addEventListener("click", openClockSheet);
  $("#seeAllDraft")?.addEventListener("click", () => { pokedexFilter.draftOnly = true; pokedexFilter.sort = homeState.pickSort; openPage("pokedex"); });
  $$("#pickSort button").forEach(b => b.addEventListener("click", () => { homeState.pickSort = b.dataset.sort; refreshPage(); }));
  $("#homeClearBoss")?.addEventListener("click", (e) => {
    const id = e.currentTarget.dataset.boss;
    const prog = getRunProgress();
    if (!prog.includes(id)) prog.push(id);
    saveState();
    toast("Boss cleared", "success");
    refreshPage();
  });
  wireDraftEditor(() => refreshPage());
}

// Live clock refresh for the home hero (called from shell tick)
function onClockTick(cs) {
  if (STATE.currentPage === "home") {
    const big = $("#homeBig");
    if (big) {
      big.textContent = fmtClock(cs.remainingMs);
      const f = $("#homeFill");
      if (f) { f.className = hpFillClass(cs); f.style.width = (cs.frac * 100).toFixed(2) + "%"; }
      const pace = $("#homePace");
      if (pace && cs.remainingMs % 60000 < 1000) pace.textContent = runPaceText();
    }
  } else if (STATE.currentPage === "runplan") {
    updateRunProgressUI();
  }
}
