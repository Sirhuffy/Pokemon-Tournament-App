/* ==================================================================
   run.js — Run plan: badge track, boss checklist with sprites and
   your best answers, candies & trades in route order.
   ================================================================== */
"use strict";

const ROLE_ORDER = { "Gym Leader": 0, "Elite Four": 1, "Champion": 2, "Rival": 3 };

function getRunProgress() {
  const g = STATE.currentGame;
  if (!Array.isArray(STATE.runProgress[g])) STATE.runProgress[g] = [];
  return STATE.runProgress[g];
}

// Gym Leaders (in order) → Elite Four → Champion for the current game
function getBossesForGame() {
  const game = STATE.currentGame;
  return DATA.trainers
    .filter(t => t.rosters?.some(r => r.games.includes(game)))
    .sort((a, b) => ((ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9)) || ((a.order ?? 99) - (b.order ?? 99)));
}
function rosterFor(t) { return t.rosters.find(r => r.games.includes(STATE.currentGame)); }

function runPaceText() {
  const start = getClockStart();
  const bosses = getBossesForGame();
  const done = getRunProgress();
  const gyms = bosses.filter(b => b.role === "Gym Leader");
  const badges = gyms.filter(g => done.includes(g.id)).length;
  if (!start) return `${badges}/${gyms.length} badges`;
  const elapsed = Date.now() - start;
  let s = `${fmtHM(elapsed)} in · ${badges}/${gyms.length} badges`;
  const cleared = bosses.filter(b => done.includes(b.id)).length;
  if (cleared > 0 && cleared < bosses.length) {
    const per = elapsed / cleared;
    const remaining = bosses.length - cleared;
    s += ` · ~${fmtHM(per)} per boss`;
    const cs = clockState();
    if (cs.running) s += per * remaining > cs.remainingMs ? " · behind pace" : " · on pace";
  }
  return s;
}

function updateRunProgressUI() {
  const pace = $("#runPace");
  if (pace) pace.textContent = runPaceText();
}

function renderRunPlanPage() {
  const game = STATE.currentGame;
  const bosses = getBossesForGame();
  if (!bosses.length) {
    setContent(pageHead("Run plan") + `<div class="empty"><div class="big">No trainer data for ${escapeHtml(gameInfo().label)} yet</div></div>`);
    return;
  }
  const done = getRunProgress();
  const gyms = bosses.filter(t => t.role === "Gym Leader");
  const nextId = bosses.find(b => !done.includes(b.id))?.id;

  let html = pageHead("Run plan", `${escapeHtml(gameInfo().label)} · level ${STATE.levelCap} cap`,
    done.length ? `<button class="btn btn-sm btn-quiet" id="runResetBtn">Reset</button>` : "");

  html += `<div class="panel">
    <div class="badge-track">${gyms.map(g => `<span class="${done.includes(g.id) ? "on" : ""}" title="${escapeHtml(g.badge || g.name)}"></span>`).join("")}</div>
    <div class="note" id="runPace" style="margin-bottom:0">${escapeHtml(runPaceText())}</div>
  </div>
  <p class="note">Tap the circle when you beat a boss. Tap the row to see their team and your best answer to each Pokémon.</p>`;

  let lastRole = null;
  for (const t of bosses) {
    if (t.role !== lastRole) {
      if (lastRole) html += `</div>`;
      html += `<div class="section-title">${escapeHtml(t.role === "Gym Leader" ? "Gym Leaders" : t.role)}</div><div class="list">`;
      lastRole = t.role;
    }
    html += bossRow(t, done.includes(t.id), t.id === nextId);
  }
  html += `</div>`;

  const candies = DATA.candies?.perGame?.[game] || [];
  const trades = DATA.trades?.perGame?.[game] || [];
  if (candies.length) {
    html += `<div class="section-title">Rare Candies <button class="aside" data-page="candies">Photos</button></div>
      <div class="list">${candies.map(c => `<div class="item"><div class="item-main">
        <div class="item-title">${escapeHtml(c.location)}</div>
        ${c.area || c.notes ? `<div class="item-sub">${escapeHtml([c.area, c.notes].filter(Boolean).join(" — "))}</div>` : ""}</div></div>`).join("")}</div>`;
  }
  if (trades.length) {
    html += `<div class="section-title">In-game trades <span class="aside">1.5× exp</span></div>
      <div class="list">${trades.map(t => `<div class="item">${spriteBox(t.gives, "sm")}<div class="item-main">
        <div class="item-title">${escapeHtml(t.gives)} <span class="faint">for</span> ${escapeHtml(t.wants)}</div>
        <div class="item-sub">${escapeHtml(t.location || "")}</div></div></div>`).join("")}</div>`;
  }

  setContent(html);

  $("#runResetBtn")?.addEventListener("click", () => {
    if (confirm(`Reset run progress for ${gameInfo().label}? This clears every boss checkmark.`)) {
      STATE.runProgress[game] = []; saveState(); refreshPage();
    }
  });
  $$("[data-page]", $("#content")).forEach(b => b.addEventListener("click", () => openPage(b.dataset.page)));
  $$(".boss-check").forEach(btn => btn.addEventListener("click", (e) => {
    e.preventDefault(); e.stopPropagation();
    const id = btn.dataset.boss, prog = getRunProgress(), i = prog.indexOf(id);
    if (i < 0) prog.push(id); else prog.splice(i, 1);
    saveState(); refreshPage();
  }));
  $$("[data-mon]", $("#content")).forEach(b => b.addEventListener("click", () => showPokemonDetail(b.dataset.mon)));
}

function bossRow(t, isDone, isNext) {
  const roster = rosterFor(t);
  const top = Math.max(...roster.team.map(p => p.level));
  return `<details class="${isDone ? "boss-done" : ""} ${isNext ? "boss-next" : ""}" ${isNext ? "open" : ""}>
    <summary class="item">
      <button class="boss-check ${isDone ? "on" : ""}" data-boss="${escapeHtml(t.id)}" aria-label="${isDone ? "Unmark" : "Mark"} ${escapeHtml(t.name)} beaten">${isDone ? "✓" : ""}</button>
      <div class="item-main">
        <div class="item-title">${escapeHtml(t.name)} ${t.specialty ? typePill(t.specialty, true) : ""} ${isNext ? `<span class="badge acc">next</span>` : ""}</div>
        <div class="item-sub">${escapeHtml(t.location || "")} · up to Lv <span class="num">${top}</span></div>
        <div class="mini-sprites">${roster.team.map(p => spriteImg(p.species, 32)).join("")}</div>
      </div>
      <span class="chev">›</span>
    </summary>
    <div class="detail-body">${roster.team.map(p => trainerMonHtml(p, true)).join("")}
      ${roster.tmReward || roster.moneyReward ? `<p class="note">Reward: ${[roster.moneyReward ? `¥${roster.moneyReward}` : "", roster.tmReward || ""].filter(Boolean).map(escapeHtml).join(" · ")}</p>` : ""}
    </div>
  </details>`;
}

// One opposing Pokémon: sprite, level, types, moves, and (optionally) your best answer
function trainerMonHtml(p, withAnswer) {
  const mon = findPokemon(p.species);
  const moves = (p.moves || []).map(m => {
    const md = getMoveData(m);
    return `<span class="tmove">${md ? typePill(md.type, true) : ""}${escapeHtml(canonMove(m))}${md?.power ? ` <span class="faint">${md.power}</span>` : ""}</span>`;
  }).join("");
  let ans = "";
  if (withAnswer && STATE.team.length) {
    const a = bestAnswer(p.species);
    ans = a && a.eff > 0
      ? `<div class="answer">Best answer: ${escapeHtml(displayName(a.pokemon))} with ${escapeHtml(a.move)}${a.eff !== 1 ? ` (${multLabel(a.eff)})` : ""}</div>`
      : `<div class="answer faint">Nothing on your team hits this hard.</div>`;
  }
  return `<div class="trainer-mon">
    <button class="sprite-box" style="border:0;padding:0;cursor:pointer" data-mon="${escapeHtml(mon?.name || p.species)}" aria-label="${escapeHtml(p.species)} details">${spriteImg(p.species, 48)}</button>
    <div class="grow">
      <div class="item-title">${escapeHtml(displayName(mon?.name || p.species))} <span class="num muted">Lv ${p.level}</span> ${typePills(mon?.types, true)}</div>
      ${p.heldItem ? `<div class="item-sub">Holds ${escapeHtml(p.heldItem)}</div>` : ""}
      ${moves ? `<div class="trainer-moves">${moves}</div>` : ""}
      ${ans}
    </div>
  </div>`;
}
