/* ==================================================================
   results.js — yearly tournament log: game, draft, team, finish, winner.
   ================================================================== */
"use strict";

function renderResultsPage() {
  const list = STATE.results.slice().sort((a, b) => b.year - a.year || (b.createdAt || 0) - (a.createdAt || 0));
  let html = pageHead("Results", "Your tournament history, year by year", `<button class="btn btn-sm btn-primary" id="addResult">Log a year</button>`);

  if (!list.length) {
    html += `<div class="empty"><div class="big">No years logged yet</div>
      After a tournament, log your game, draft, team and finish here.<br>It pre-fills from your current team and draft.
      <br><button class="btn btn-primary" id="addResult2">Log ${new Date().getFullYear()}</button></div>`;
  } else {
    if (list.length >= 2) html += resultsSummary(list);
    html += list.map(resultCard).join("");
  }
  setContent(html);
  $("#addResult")?.addEventListener("click", () => openResultSheet());
  $("#addResult2")?.addEventListener("click", () => openResultSheet());
  $$("[data-edit-result]").forEach(b => b.addEventListener("click", () => openResultSheet(b.dataset.editResult)));
  $$("[data-mon]", $("#content")).forEach(b => b.addEventListener("click", () => showPokemonDetail(b.dataset.mon)));
}

function placeClass(n) { return n === 1 ? "p1" : n === 2 ? "p2" : n === 3 ? "p3" : ""; }
function ordinal(n) { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

function resultsSummary(list) {
  const placed = list.filter(r => r.place);
  const best = placed.length ? Math.min(...placed.map(r => r.place)) : null;
  const wins = placed.filter(r => r.place === 1).length;
  const counts = {};
  list.forEach(r => (r.team || []).forEach(n => counts[n] = (counts[n] || 0) + 1));
  const fav = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return `<div class="panel" style="margin-bottom:12px"><dl class="kv">
    <dt>Tournaments</dt><dd>${list.length}</dd>
    ${best ? `<dt>Best finish</dt><dd>${ordinal(best)}${wins ? ` · ${wins} win${wins === 1 ? "" : "s"}` : ""}</dd>` : ""}
    ${fav && fav[1] > 1 ? `<dt>Most used</dt><dd>${escapeHtml(displayName(fav[0]))} (${fav[1]}×)</dd>` : ""}
  </dl></div>`;
}

function resultCard(r) {
  const g = STATE.rules.games[r.game];
  return `<div class="panel">
    <div class="row-flex" style="justify-content:space-between; align-items:flex-start">
      <div><div class="result-year">${r.year}</div>
        <div class="muted tiny" style="margin-top:4px">${escapeHtml(g?.label || r.game || "")}${r.levelCap ? ` · Lv ${r.levelCap} cap` : ""}</div></div>
      <div class="row-flex">${r.place ? `<span class="place ${placeClass(r.place)}">${ordinal(r.place)}${r.players ? ` of ${r.players}` : ""}</span>` : ""}
        <button class="btn btn-sm btn-quiet" data-edit-result="${escapeHtml(r.id)}">Edit</button></div>
    </div>
    ${(r.team || []).length ? `<div class="row-flex" style="gap:2px; margin-top:10px">${r.team.map(n => `<button class="sprite-box" style="border:0;padding:0;cursor:pointer" data-mon="${escapeHtml(n)}" title="${escapeHtml(displayName(n))}">${spriteImg(n, 48)}</button>`).join("")}</div>` : ""}
    ${(r.drafted || []).length ? `<div class="draft-summary" style="margin-top:8px">${typePills(r.drafted, true)}</div>` : ""}
    ${r.time || r.winner ? `<dl class="kv" style="margin-top:10px">${r.time ? `<dt>Finished</dt><dd>${escapeHtml(r.time)}</dd>` : ""}${r.winner ? `<dt>Winner</dt><dd>${escapeHtml(r.winner)}</dd>` : ""}</dl>` : ""}
    ${r.notes ? `<p class="note" style="white-space:pre-wrap">${escapeHtml(r.notes)}</p>` : ""}
  </div>`;
}

function openResultSheet(id) {
  const existing = id ? STATE.results.find(r => r.id === id) : null;
  const r = existing || {
    year: new Date().getFullYear(), game: STATE.currentGame, levelCap: STATE.levelCap,
    team: [...STATE.team], drafted: [...STATE.draftedTypes], place: null, players: null, time: "", winner: "", notes: "",
  };
  const state = { team: [...(r.team || [])], drafted: [...(r.drafted || [])] };
  const gameOpts = Object.entries(STATE.rules.games).map(([k, g]) => `<option value="${k}" ${r.game === k ? "selected" : ""}>${escapeHtml(g.label)}</option>`).join("");

  const teamEditor = () => `<div class="row-flex" style="gap:4px">${state.team.map((n, i) => `
      <button class="sprite-box" style="border:0;padding:0;cursor:pointer;position:relative" data-drop="${i}" aria-label="Remove ${escapeHtml(displayName(n))}">${spriteImg(n, 48)}</button>`).join("")}
      ${state.team.length < 6 ? `<button class="sprite-box" style="border:1px dashed var(--line-2);cursor:pointer;font-weight:700;color:var(--faint)" id="rsAddMon" aria-label="Add a Pokémon">+</button>` : ""}
    </div><p class="note">${state.team.length ? "Tap a sprite to remove it." : "Add the six you finished with."}
      ${STATE.team.length ? ` <button class="btn btn-sm btn-quiet" id="rsUseTeam" style="margin-left:4px">Use my current team</button>` : ""}</p>`;

  const body = `
    <div class="field-grid">
      <label class="field"><span>Year</span><input type="number" id="rsYear" inputmode="numeric" value="${r.year}"></label>
      <label class="field"><span>Level cap</span><select id="rsCap">${[55, 60].map(c => `<option ${r.levelCap === c ? "selected" : ""}>${c}</option>`).join("")}</select></label>
      <label class="field full"><span>Game</span><select id="rsGame">${gameOpts}</select></label>
      <label class="field"><span>Your place</span><input type="number" id="rsPlace" inputmode="numeric" min="1" placeholder="e.g. 2" value="${r.place ?? ""}"></label>
      <label class="field"><span>Out of</span><input type="number" id="rsPlayers" inputmode="numeric" min="1" placeholder="players" value="${r.players ?? ""}"></label>
      <label class="field"><span>Finish time</span><input type="text" id="rsTime" placeholder="e.g. 16h 40m" value="${escapeHtml(r.time || "")}"></label>
      <label class="field"><span>Winner</span><input type="text" id="rsWinner" placeholder="Who won?" value="${escapeHtml(r.winner || "")}"></label>
    </div>
    <div class="section-title">Your team</div><div id="rsTeam">${teamEditor()}</div>
    <div class="section-title">Drafted types</div>
    <div class="draft-grid" id="rsDraft">${TYPES.map(t => `<button class="draft-chip type-${t} ${state.drafted.includes(t) ? "on" : "off"}" data-t="${t}">${t}</button>`).join("")}</div>
    <div class="section-title">Notes</div>
    <textarea id="rsNotes" placeholder="What worked, what didn't, the funniest moment…">${escapeHtml(r.notes || "")}</textarea>`;
  const foot = `<div class="btn-row">${existing ? `<button class="btn btn-danger" id="rsDelete">Delete</button>` : ""}<button class="btn btn-primary" id="rsSave">${existing ? "Save changes" : "Save year"}</button></div>`;

  openSheet({
    title: existing ? `Edit ${r.year}` : "Log a tournament", body, foot, tall: true,
    onMount: (root) => {
      const wireTeam = () => {
        $$("[data-drop]", root).forEach(b => b.addEventListener("click", () => { state.team.splice(parseInt(b.dataset.drop, 10), 1); redraw(); }));
        $("#rsUseTeam", root)?.addEventListener("click", () => { state.team = [...STATE.team]; redraw(); });
        $("#rsAddMon", root)?.addEventListener("click", () => pickInline(root));
      };
      const redraw = () => { $("#rsTeam", root).innerHTML = teamEditor(); wireTeam(); };
      wireTeam();
      $$("#rsDraft [data-t]", root).forEach(b => b.addEventListener("click", () => {
        const t = b.dataset.t, i = state.drafted.indexOf(t);
        if (i >= 0) state.drafted.splice(i, 1); else if (state.drafted.length < 6) state.drafted.push(t);
        b.classList.toggle("on", state.drafted.includes(t)); b.classList.toggle("off", !state.drafted.includes(t));
      }));
      // Lightweight inline search to add a Pokémon without leaving this sheet
      function pickInline(root) {
        const holder = $("#rsTeam", root);
        holder.insertAdjacentHTML("beforeend", `<div id="rsPick" style="margin-top:8px"><input type="search" id="rsPickQ" placeholder="Type a name" autocomplete="off"><div id="rsPickList" class="list" style="margin-top:6px"></div></div>`);
        const q = $("#rsPickQ", root);
        q.focus();
        q.addEventListener("input", () => {
          const s = q.value.trim().toLowerCase();
          const hits = s.length < 2 ? [] : DATA.pokemon.filter(p => displayName(p.name).toLowerCase().includes(s)).slice(0, 6);
          $("#rsPickList", root).innerHTML = hits.map(p => `<button class="item" data-add="${escapeHtml(p.name)}">${spriteBox(p, "sm")}<div class="item-main"><div class="item-title">${escapeHtml(displayName(p.name))}</div></div></button>`).join("");
          $$("#rsPickList [data-add]", root).forEach(b => b.addEventListener("click", () => {
            if (!state.team.includes(b.dataset.add) && state.team.length < 6) state.team.push(b.dataset.add);
            redraw();
          }));
        });
      }
      $("#rsSave", root).addEventListener("click", () => {
        const year = parseInt($("#rsYear", root).value, 10);
        if (!year || year < 1990 || year > 2100) return toast("Enter a valid year", "error");
        const num = (id) => { const v = parseInt($(id, root).value, 10); return Number.isFinite(v) && v > 0 ? v : null; };
        const entry = {
          id: existing?.id || `r${Date.now().toString(36)}`, createdAt: existing?.createdAt || Date.now(),
          year, game: $("#rsGame", root).value, levelCap: parseInt($("#rsCap", root).value, 10),
          place: num("#rsPlace"), players: num("#rsPlayers"),
          time: $("#rsTime", root).value.trim(), winner: $("#rsWinner", root).value.trim(),
          team: state.team.slice(0, 6), drafted: state.drafted.slice(0, 6), notes: $("#rsNotes", root).value.trim(),
        };
        if (existing) Object.assign(existing, entry); else STATE.results.push(entry);
        saveState(); closeSheet(); toast(existing ? "Saved" : `${year} logged`, "success"); refreshPage();
      });
      $("#rsDelete", root)?.addEventListener("click", () => {
        if (!confirm(`Delete the ${r.year} entry?`)) return;
        STATE.results = STATE.results.filter(x => x.id !== existing.id);
        saveState(); closeSheet(); refreshPage();
      });
    },
  });
}
