/* ==================================================================
   tools.js — Pokémon picker sheet, damage calc, IV/DV calc,
   team coverage, type chart (with matchup checker), EV training.
   ================================================================== */
"use strict";

// ============================ POKÉMON PICKER SHEET ============================
function openPokemonPicker(title, onPick) {
  const body = `<div class="search-wrap">${ICON.search}<input type="search" id="ppSearch" placeholder="Name or number" autocomplete="off"></div><div id="ppList" style="margin-top:10px"></div>`;
  openSheet({
    title, body, tall: true,
    onMount: (root) => {
      const draw = () => {
        const q = $("#ppSearch", root).value.trim().toLowerCase();
        const team = STATE.team.map(n => IDX.pokemonByName[n]).filter(Boolean);
        let all = DATA.pokemon.filter(p => !q || displayName(p.name).toLowerCase().includes(q) || String(p.number) === q);
        if (!q) all = all.filter(isInRegionalDex);
        const row = p => `<button class="item" data-pick="${escapeHtml(p.name)}">${spriteBox(p, "sm")}<div class="item-main">
          <div class="item-title">${escapeHtml(displayName(p.name))} <span class="faint num tiny">#${p.number}</span></div><div class="item-sub">${typePills(p.types, true)}</div></div></button>`;
        let html = "";
        if (team.length && !q) html += `<div class="section-title" style="margin-top:4px">Your team</div><div class="list">${team.map(row).join("")}</div><div class="section-title">Everything in ${escapeHtml(gameInfo().label)}</div>`;
        html += `<div class="list">${all.slice(0, 150).map(row).join("")}</div>`;
        $("#ppList", root).innerHTML = html;
        $$("[data-pick]", root).forEach(b => b.addEventListener("click", () => { closeSheet(); onPick(b.dataset.pick); }));
      };
      $("#ppSearch", root).addEventListener("input", draw);
      draw();
    },
  });
}
function pickerButton(id, name, placeholder) {
  const p = name && IDX.pokemonByName[name];
  return `<button class="item list" id="${id}" style="border:1px solid var(--line)">
    ${p ? spriteBox(p) : `<span class="sprite-box"></span>`}
    <div class="item-main"><div class="item-title">${p ? escapeHtml(displayName(p.name)) : `<span class="muted">${escapeHtml(placeholder)}</span>`}</div>
    ${p ? `<div class="item-sub">${typePills(p.types, true)}</div>` : ""}</div><span class="chev">›</span></button>`;
}

// ============================ DAMAGE CALC ============================
const TYPE_BOOST_ITEMS = {
  "Charcoal": "Fire", "Mystic Water": "Water", "Sea Incense": "Water", "Magnet": "Electric", "Miracle Seed": "Grass",
  "Never-Melt Ice": "Ice", "Black Belt": "Fighting", "Poison Barb": "Poison", "Soft Sand": "Ground", "Sharp Beak": "Flying",
  "Twisted Spoon": "Psychic", "Silver Powder": "Bug", "Hard Stone": "Rock", "Spell Tag": "Ghost", "Black Glasses": "Dark",
  "Metal Coat": "Steel", "Dragon Fang": "Dragon", "Silk Scarf": "Normal",
};
const dmgCalcState = { attacker: null, defender: null, move: null, item: "", weather: "none", status: "none", crit: false, atkLevel: null, defLevel: null };

function avgIV() { return isGen2() ? 8 : 16; }
// Stat at a level with average IVs/DVs, 0 EVs, neutral nature
function computeStat(base, statKey, level = STATE.levelCap) {
  const iv = avgIV();
  if (statKey === "hp") {
    return isGen2() ? Math.floor((base + iv) * 2 * level / 100) + level + 10
                    : Math.floor((2 * base + iv) * level / 100) + level + 10;
  }
  return isGen2() ? Math.floor((base + iv) * 2 * level / 100) + 5
                  : Math.floor((2 * base + iv) * level / 100) + 5;
}

function calculateDamage(attacker, defender, moveName, opts) {
  const md = getMoveData(moveName);
  if (!md || !md.power) return null;
  const cat = moveCategory(md);
  if (cat === "Status") return null;
  const aLv = opts.atkLevel || STATE.levelCap, dLv = opts.defLevel || STATE.levelCap;
  let atk = cat === "Physical" ? computeStat(attacker.baseStats.attack, "attack", aLv) : computeStat(attacker.baseStats.spAttack, "spAttack", aLv);
  const def = cat === "Physical" ? computeStat(defender.baseStats.defense, "defense", dLv) : computeStat(defender.baseStats.spDefense, "spDefense", dLv);
  const defenderHP = computeStat(defender.baseStats.hp, "hp", dLv);
  let burnApplied = false;
  if (opts.status === "burn" && cat === "Physical") { atk = Math.floor(atk / 2); burnApplied = true; }

  let dmg = Math.floor(Math.floor(Math.floor(2 * aLv / 5 + 2) * md.power * atk / def) / 50) + 2;
  if (opts.crit) dmg *= 2;
  const stab = attacker.types.includes(md.type) ? 1.5 : 1;
  dmg = Math.floor(dmg * stab);
  const eff = typeEff(md.type, defender.types);
  dmg = Math.floor(dmg * eff);
  let weatherMod = 1;
  if (opts.weather === "sun") weatherMod = md.type === "Fire" ? 1.5 : md.type === "Water" ? 0.5 : 1;
  else if (opts.weather === "rain") weatherMod = md.type === "Water" ? 1.5 : md.type === "Fire" ? 0.5 : 1;
  dmg = Math.floor(dmg * weatherMod);
  const itemMod = opts.item && TYPE_BOOST_ITEMS[opts.item] === md.type ? (isGen2() ? 1.1 : 1.2) : 1;
  dmg = Math.floor(dmg * itemMod);
  const min = Math.floor(dmg * 0.85), max = dmg;
  return { min, max, defenderHP, typeEff: eff, stab, weatherMod, itemMod, burnApplied,
    minPct: min / defenderHP * 100, maxPct: max / defenderHP * 100, category: cat };
}

function renderDmgCalcPage() {
  const s = dmgCalcState;
  if (!s.attacker && STATE.team.length) s.attacker = STATE.team[0];
  const boost = isGen2() ? 10 : 20;
  setContent(`
    ${pageHead("Damage calc", `Average ${isGen2() ? "DVs" : "IVs"}, no EVs, neutral nature`)}
    <div class="section-title" style="margin-top:6px">Attacker</div>
    ${pickerButton("dcAtk", s.attacker, "Pick the attacker")}
    <div class="field-grid" style="margin-top:8px">
      <label class="field"><span>Level</span><input type="number" id="dcAtkLv" inputmode="numeric" min="1" max="100" value="${s.atkLevel || STATE.levelCap}"></label>
      <label class="field"><span>Move</span><select id="dcMove"></select></label>
    </div>
    <div class="section-title">Defender</div>
    ${pickerButton("dcDef", s.defender, "Pick the defender")}
    <div class="field-grid" style="margin-top:8px">
      <label class="field"><span>Level</span><input type="number" id="dcDefLv" inputmode="numeric" min="1" max="100" value="${s.defLevel || STATE.levelCap}"></label>
      <label class="field"><span>Held item (attacker)</span><select id="dcItem"><option value="">None</option>
        ${Object.keys(TYPE_BOOST_ITEMS).sort().map(n => `<option value="${escapeHtml(n)}" ${s.item === n ? "selected" : ""}>${escapeHtml(n)} (+${boost}% ${TYPE_BOOST_ITEMS[n]})</option>`).join("")}</select></label>
    </div>
    <div class="filters" style="margin-top:12px">
      <button class="fchip ${s.crit ? "on" : ""}" id="dcCrit">Critical hit</button>
      <button class="fchip ${s.status === "burn" ? "on" : ""}" id="dcBurn">Attacker burned</button>
      <button class="fchip ${s.weather === "sun" ? "on" : ""}" data-weather="sun">Sun</button>
      <button class="fchip ${s.weather === "rain" ? "on" : ""}" data-weather="rain">Rain</button>
    </div>
    <div id="dcResult" style="margin-top:16px"></div>`);

  $("#dcAtk").addEventListener("click", () => openPokemonPicker("Attacker", n => { s.attacker = n; s.move = null; renderDmgCalcPage(); }));
  $("#dcDef").addEventListener("click", () => openPokemonPicker("Defender", n => { s.defender = n; renderDmgCalcPage(); }));
  $("#dcAtkLv").addEventListener("input", e => { s.atkLevel = parseInt(e.target.value, 10) || null; runDmgCalc(); });
  $("#dcDefLv").addEventListener("input", e => { s.defLevel = parseInt(e.target.value, 10) || null; runDmgCalc(); });
  $("#dcMove").addEventListener("change", e => { s.move = e.target.value || null; runDmgCalc(); });
  $("#dcItem").addEventListener("change", e => { s.item = e.target.value; runDmgCalc(); });
  $("#dcCrit").addEventListener("click", () => { s.crit = !s.crit; renderDmgCalcPage(); });
  $("#dcBurn").addEventListener("click", () => { s.status = s.status === "burn" ? "none" : "burn"; renderDmgCalcPage(); });
  $$("[data-weather]").forEach(b => b.addEventListener("click", () => { s.weather = s.weather === b.dataset.weather ? "none" : b.dataset.weather; renderDmgCalcPage(); }));
  refreshMoveDropdown();
  runDmgCalc();
}

function refreshMoveDropdown() {
  const sel = $("#dcMove");
  const s = dmgCalcState;
  if (!s.attacker) { sel.innerHTML = `<option value="">Pick an attacker first</option>`; return; }
  const all = getAllAvailableMoves(s.attacker);
  const active = getActiveMoves(s.attacker).filter(Boolean).map(m => m.move);
  const dmgOnly = (list) => list.map(m => m.move || m).filter(n => getMoveData(n)?.power);
  const groups = [
    ["Current moves", STATE.team.includes(s.attacker) ? dmgOnly(active) : []],
    ["Level-up", dmgOnly(all.legal)], ["TMs & HMs", dmgOnly(all.tms)], ["Move tutors", dmgOnly(all.tutors || [])], ["Egg moves", dmgOnly(all.eggs || [])], ["Above cap", dmgOnly(all.overCap)],
  ].filter(g => g[1].length);
  sel.innerHTML = `<option value="">Pick a move</option>` + groups.map(([l, items]) =>
    `<optgroup label="${l}">${items.map(n => { const md = getMoveData(n); return `<option value="${escapeHtml(n)}">${escapeHtml(n)} — ${md.type} ${md.power}</option>`; }).join("")}</optgroup>`).join("");
  if (!s.move) {
    // Default to the hardest-hitting option (power × STAB) in the first group
    const A = IDX.pokemonByName[s.attacker];
    const score = n => { const md = getMoveData(n); return (md?.power || 0) * (A?.types.includes(md?.type) ? 1.5 : 1); };
    s.move = (groups[0]?.[1] || []).slice().sort((a, b) => score(b) - score(a))[0] || null;
  }
  if (s.move) sel.value = s.move;
}

function runDmgCalc() {
  const out = $("#dcResult");
  if (!out) return;
  const s = dmgCalcState;
  if (!s.attacker || !s.defender || !s.move) { out.innerHTML = `<div class="empty">Pick an attacker, a move and a defender.</div>`; return; }
  const A = IDX.pokemonByName[s.attacker], D = IDX.pokemonByName[s.defender];
  const r = calculateDamage(A, D, s.move, s);
  if (!r) { out.innerHTML = `<div class="banner warn">${escapeHtml(s.move)} doesn't do direct damage.</div>`; return; }
  const left = Math.max(0, 100 - r.maxPct);
  const lvl = left > 50 ? "" : left > 20 ? "mid" : "lo";
  const hits = (dmg) => dmg > 0 ? Math.ceil(r.defenderHP / dmg) : "—";
  const effText = r.typeEff === 0 ? "No effect" : r.typeEff > 1 ? `Super effective (${r.typeEff}×)` : r.typeEff < 1 ? `Not very effective (${multLabel(r.typeEff)})` : "Neutral";
  out.innerHTML = `<div class="panel accent dmg-result">
    <div class="muted tiny">${escapeHtml(displayName(s.attacker))} · ${escapeHtml(s.move)} → ${escapeHtml(displayName(s.defender))}</div>
    <div class="range" style="margin-top:6px">${r.minPct.toFixed(0)}–${r.maxPct.toFixed(0)}%</div>
    <div class="hpbar"><div class="hpbar-fill ${lvl} ${left <= 0 ? "out" : ""}" style="width:${left.toFixed(1)}%"></div></div>
    <dl class="kv">
      <dt>Damage</dt><dd>${r.min}–${r.max} of ${r.defenderHP} HP</dd>
      <dt>Knock out in</dt><dd>${hits(r.max) === 1 ? "1 hit" : `${hits(r.max)}–${hits(r.min)} hits`}</dd>
      <dt>Type</dt><dd>${effText}</dd>
      <dt>Modifiers</dt><dd>${[r.stab > 1 ? "STAB" : "", r.itemMod > 1 ? "Item" : "", r.weatherMod !== 1 ? `Weather ×${r.weatherMod}` : "", s.crit ? "Crit" : "", r.burnApplied ? "Burn" : ""].filter(Boolean).join(", ") || "None"}</dd>
    </dl></div>`;
}

// ============================ IV / DV CALC ============================
const ivCalcContext = { pokemonName: null };
function renderIVCalcPage() {
  const g2 = isGen2();
  const name = ivCalcContext.pokemonName || STATE.team[0] || null;
  ivCalcContext.pokemonName = name;
  const statInput = (id, lbl) => `<label class="field"><span>${lbl}</span><input type="number" id="${id}" inputmode="numeric"></label>`;
  setContent(`
    ${pageHead(g2 ? "DV calc" : "IV calc", g2 ? "Gen 2 DVs run 0–15; HP is worked out from the others." : "Gen 3 IVs run 0–31; pick the nature for accurate results.")}
    ${pickerButton("ivPick", name, "Pick a Pokémon")}
    <div class="field-grid" style="margin-top:10px">
      <label class="field"><span>Level</span><input type="number" id="ivLevel" inputmode="numeric" min="1" max="100" placeholder="e.g. 32"></label>
      ${g2 ? `<label class="field"><span>Gender</span><select id="ivGender"><option value="">Unknown</option><option value="male">Male</option><option value="female">Female</option></select></label>`
           : `<label class="field"><span>Nature</span><select id="ivNature"><option value="">Neutral / unknown</option>${DATA.natures.map(n => `<option value="${escapeHtml(n.name)}">${escapeHtml(n.name)}${n.increased ? ` (+${STAT_LABELS[n.increased] || n.increased} −${STAT_LABELS[n.decreased] || n.decreased})` : ""}</option>`).join("")}</select></label>`}
      ${statInput("ivHP", "HP")}${statInput("ivAttack", "Attack")}${statInput("ivDefense", "Defense")}${statInput("ivSpeed", "Speed")}
      ${statInput("ivSpAttack", g2 ? "Special" : "Sp. Atk")}${g2 ? "" : statInput("ivSpDefense", "Sp. Def")}
    </div>
    <button class="btn btn-primary btn-block" id="ivRunBtn" style="margin-top:12px">Work out ${g2 ? "DVs" : "IVs"}</button>
    <div id="ivResult"></div>`);
  $("#ivPick").addEventListener("click", () => openPokemonPicker("Which Pokémon?", n => { ivCalcContext.pokemonName = n; renderIVCalcPage(); }));
  $("#ivRunBtn").addEventListener("click", runIVCalc);
}
function runIVCalc() {
  const g2 = isGen2();
  const p = IDX.pokemonByName[ivCalcContext.pokemonName];
  if (!p) return toast("Pick a Pokémon first", "error");
  const level = parseInt($("#ivLevel").value, 10);
  if (!level || level < 1 || level > 100) return toast("Enter its level (1–100)", "error");
  const v = id => parseInt($(id)?.value, 10);
  const obs = { hp: v("#ivHP"), attack: v("#ivAttack"), defense: v("#ivDefense"), speed: v("#ivSpeed"), spAttack: v("#ivSpAttack"), spDefense: g2 ? null : v("#ivSpDefense") };
  let res;
  if (g2) { const g = $("#ivGender").value; res = calcGen2DVs(p, level, obs, g || null); }
  else { const n = $("#ivNature").value; res = calcGen3IVs(p, level, obs, n ? DATA.natures.find(x => x.name === n) : null); }
  renderIVResult(res, g2);
}
function calcGen3IVs(p, level, obs, nature) {
  const out = {};
  for (const stat of ["hp", "attack", "defense", "speed", "spAttack", "spDefense"]) {
    if (!Number.isFinite(obs[stat])) { out[stat] = null; continue; }
    const matches = [];
    for (let iv = 0; iv <= 31; iv++) {
      let calc;
      if (stat === "hp") calc = Math.floor(((p.baseStats.hp * 2 + iv) * level) / 100) + level + 10;
      else {
        let mod = 1;
        if (nature) { if (nature.increased === stat) mod = 1.1; if (nature.decreased === stat) mod = 0.9; }
        calc = Math.floor((Math.floor(((p.baseStats[stat] * 2 + iv) * level) / 100) + 5) * mod);
      }
      if (calc === obs[stat]) matches.push(iv);
    }
    out[stat] = matches;
  }
  return out;
}
function calcGen2DVs(p, level, obs, gender) {
  const out = {};
  for (const stat of ["attack", "defense", "speed", "spAttack"]) {
    if (!Number.isFinite(obs[stat])) { out[stat] = null; continue; }
    const matches = [];
    for (let dv = 0; dv <= 15; dv++) {
      if (stat === "attack" && gender === "male" && dv < 8) continue;
      if (stat === "attack" && gender === "female" && dv > 7) continue;
      const calc = Math.floor(((p.baseStats[stat] + dv) * 2 * level) / 100) + 5;
      if (calc === obs[stat]) matches.push(dv);
    }
    out[stat] = matches;
  }
  const hp = new Set();
  if (out.attack && out.defense && out.speed && out.spAttack) {
    for (const a of out.attack) for (const d of out.defense) for (const s of out.speed) for (const sp of out.spAttack)
      hp.add(((a & 1) << 3) | ((d & 1) << 2) | ((s & 1) << 1) | (sp & 1));
  }
  out.hp = [...hp].sort((a, b) => a - b);
  if (Number.isFinite(obs.hp) && out.hp.length) {
    const ok = out.hp.filter(h => Math.floor(((p.baseStats.hp + h) * 2 * level) / 100) + level + 10 === obs.hp);
    if (ok.length) out.hp = ok;
  }
  return out;
}
function renderIVResult(result, g2) {
  const max = g2 ? 15 : 31;
  const order = g2 ? ["hp", "attack", "defense", "speed", "spAttack"] : ["hp", "attack", "defense", "speed", "spAttack", "spDefense"];
  const label = k => g2 && k === "spAttack" ? "Special" : STAT_LABELS[k];
  $("#ivResult").innerHTML = `<div class="section-title">Possible ${g2 ? "DVs" : "IVs"}</div><div class="panel"><div class="stat-bars">${order.map(k => {
    const v = result[k];
    if (!v) return `<span class="lbl">${label(k)}</span><span class="val faint">—</span><span class="muted tiny">not entered</span>`;
    if (!v.length) return `<span class="lbl">${label(k)}</span><span class="val" style="color:var(--bad)">?</span><span class="tiny" style="color:var(--bad)">No match — check the numbers</span>`;
    const lo = Math.min(...v), hi = Math.max(...v);
    const pct = (lo + hi) / 2 / max;
    return `<span class="lbl">${label(k)}</span><span class="val">${lo === hi ? lo : `${lo}–${hi}`}</span>
      <span class="bar"><i style="width:${(pct * 100).toFixed(0)}%; background:${pct > .66 ? "var(--hp-hi)" : pct > .33 ? "var(--hp-mid)" : "var(--hp-lo)"}"></i></span>`;
  }).join("")}</div></div>`;
}

// ============================ TEAM COVERAGE ============================
function renderWeaknessPage() {
  const team = STATE.team.map(n => IDX.pokemonByName[n]).filter(Boolean);
  if (!team.length) { setContent(pageHead("Team coverage") + `<div class="empty"><div class="big">No team yet</div>Add Pokémon to see your weak spots.<br><button class="btn btn-primary" data-go-dex>Open the Pokédex</button></div>`);
    $("[data-go-dex]").addEventListener("click", () => openPage("pokedex")); return; }
  const rows = TYPES.map(t => ({ t, weak: team.filter(p => typeEff(t, p.types) >= 2), resist: team.filter(p => { const m = typeEff(t, p.types); return m < 1; }) }))
    .filter(r => r.weak.length).sort((a, b) => (b.weak.length - b.resist.length) - (a.weak.length - a.resist.length));
  setContent(`
    ${pageHead("Team coverage", `${team.length} Pokémon · current moves`)}
    <div class="section-title" style="margin-top:6px">Weak spots</div>${renderWeaknessSummary(team)}
    <div class="section-title">Who's weak to what</div>
    <div class="list">${rows.map(r => `<div class="item">${typePill(r.t)}<div class="item-main">
      <div class="mini-sprites">${r.weak.map(p => spriteImg(p, 32)).join("")}</div></div>
      <span class="item-trail tiny">${r.resist.length ? `${r.resist.length} resist` : `<span style="color:var(--bad)">nobody resists</span>`}</span></div>`).join("")}</div>
    <div class="section-title">Super-effective coverage</div>${renderOffenseSummary(team)}`);
}

// ============================ TYPE CHART ============================
const typeCheck = { def: [] };
function renderTypeChartPage() {
  const n = TYPES.length;
  let grid = `<div class="tchart" style="grid-template-columns:auto repeat(${n}, 26px)"><div></div>${TYPES.map(t => `<span class="type h type-${t}">${t.slice(0, 3)}</span>`).join("")}`;
  for (const atk of TYPES) {
    grid += `<span class="type r type-${atk}">${atk.slice(0, 4)}</span>`;
    for (const def of TYPES) {
      const m = typeEff(atk, [def]);
      grid += `<span class="c ${m === 0 ? "x0" : m === 2 ? "x2" : m === 0.5 ? "x05" : ""}">${m === 0 ? "0" : m === 2 ? "2" : m === 0.5 ? "½" : ""}</span>`;
    }
  }
  grid += `</div>`;
  setContent(`
    ${pageHead("Type chart", "Gen 2–3 · no Fairy type")}
    <div class="section-title" style="margin-top:6px">Check a defender <span class="aside">pick 1 or 2 types</span></div>
    <div class="draft-grid" id="tcPick">${TYPES.map(t => `<button class="draft-chip type-${t} ${typeCheck.def.includes(t) ? "on" : "off"}" data-t="${t}">${t}</button>`).join("")}</div>
    <div id="tcOut" style="margin-top:12px"></div>
    <div class="section-title">Full chart <span class="aside">row attacks column</span></div>
    <div class="tchart-wrap">${grid}</div>`);
  $$("#tcPick [data-t]").forEach(b => b.addEventListener("click", () => {
    const t = b.dataset.t, i = typeCheck.def.indexOf(t);
    if (i >= 0) typeCheck.def.splice(i, 1); else { typeCheck.def.push(t); if (typeCheck.def.length > 2) typeCheck.def.shift(); }
    renderTypeChartPage();
  }));
  if (typeCheck.def.length) {
    const groups = {};
    TYPES.forEach(a => { const m = typeEff(a, typeCheck.def); (groups[m] = groups[m] || []).push(a); });
    $("#tcOut").innerHTML = `<div class="panel"><div class="muted tiny" style="margin-bottom:8px">Attacks against ${typeCheck.def.join(" / ")}</div><div class="matchups">${
      [4, 2, 0.5, 0.25, 0].filter(m => groups[m]).map(m => `<span class="mult" style="color:${m > 1 ? "var(--good)" : "var(--bad)"}">${multLabel(m)}</span><div class="types">${typePills(groups[m], true)}</div>`).join("")}</div></div>`;
  }
}

// ============================ EV TRAINING ============================
const evState = { stat: "speed" };
const STAT_LABELS = { hp: "HP", attack: "Attack", defense: "Defense", spAttack: "Sp. Atk", spDefense: "Sp. Def", speed: "Speed" };
function renderEVTrainPage() {
  if (!DATA.evYields.length) { setContent(pageHead("EV training") + `<div class="empty"><div class="big">No EV data</div></div>`); return; }
  setContent(`
    ${pageHead("EV training", `${escapeHtml(gameInfo().label)} · best wild Pokémon to battle`)}
    ${isGen2() ? `<div class="banner info">Gen 2 uses stat experience instead of EVs. Every battle still counts, so these are still the best targets.</div>` : ""}
    <div class="filters">${Object.entries(STAT_LABELS).map(([k, v]) => `<button class="fchip ${evState.stat === k ? "on" : ""}" data-stat="${k}">${v}</button>`).join("")}</div>
    <div id="evResults" style="margin-top:12px"></div>`);
  $$("[data-stat]").forEach(b => b.addEventListener("click", () => { evState.stat = b.dataset.stat; renderEVTrainPage(); }));
  updateEVResults();
}
function updateEVResults() {
  const stat = evState.stat, key = gameInfo().encountersKey;
  const spots = [];
  DATA.evYields.filter(e => (e.yield?.[stat] || 0) > 0).forEach(y => {
    const seen = new Set();
    for (const loc of IDX.encountersByName[y.pokemon]?.games?.[key] || []) {
      if (loc.method !== "walk" && loc.method !== "surf" && !loc.method.includes("rod")) continue;
      const k = `${loc.area}|${loc.method}`;
      if (seen.has(k)) continue;
      seen.add(k);
      spots.push({ pokemon: y.pokemon, area: loc.area, method: loc.method, rate: loc.rate, levels: loc.levels,
        yieldVal: y.yield[stat], score: y.yield[stat] * (parseFloat(loc.rate) || 0) });
    }
  });
  spots.sort((a, b) => b.score - a.score);
  const top = spots.slice(0, 30);
  $("#evResults").innerHTML = !top.length ? `<div class="empty"><div class="big">No good spots found</div></div>` :
    `<div class="list">${top.map(s => `<button class="item" data-area="${escapeHtml(s.area)}">${spriteBox(s.pokemon)}<div class="item-main">
      <div class="item-title">${escapeHtml(displayName(s.pokemon))} <span class="badge acc">+${s.yieldVal} ${STAT_LABELS[stat]}</span></div>
      <div class="item-sub">${escapeHtml(s.area)} · ${escapeHtml(methodLabel(s.method))} · ${escapeHtml(s.rate)} · Lv ${escapeHtml(s.levels || "?")}</div></div><span class="chev">›</span></button>`).join("")}</div>`;
  $$("#evResults [data-area]").forEach(b => b.addEventListener("click", () => { mapState.openArea = b.dataset.area; openPage("maps"); }));
}
