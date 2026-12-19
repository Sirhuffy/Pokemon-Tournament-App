/* maps.js — region map, areas in route order, area detail */
"use strict";

// ============================ MAPS PAGE ============================
// Lazily-built index: encountersKey -> { areaName -> [ {pokemon, method, rate, levels} ] }
const AREA_INDEX = {};

// Per-family region map image (tap-to-zoom reference)
const REGION_MAP_BY_FAMILY = {
  gsc:  { src: "icons/maps/johto_kanto.png", label: "Johto / Kanto", note: null },
  frlg: { src: "icons/maps/johto_kanto.png", label: "Kanto",         note: "Same map as GSC — Kanto routes are identical." },
  rse:  { src: "icons/maps/hoenn.png",       label: "Hoenn",         note: "ORAS-era map (Gen 6). Routes 101–134 are identical to RSE; some post-game features (Battle Resort, Soaring) don't exist in Gen 3." },
};


const METHOD_LABELS = {
  "walk":               "Walk",
  "surf":               "Surf",
  "old-rod":            "Old Rod",
  "good-rod":           "Good Rod",
  "super-rod":          "Super Rod",
  "rock-smash":         "Rock Smash",
  "headbutt-low":       "Headbutt (low)",
  "headbutt-normal":    "Headbutt",
  "headbutt-high":      "Headbutt (high)",
  "gift":               "Gift",
  "gift-egg":           "Gift egg",
  "only-one":           "Static",
  "pokeflute":          "Poké Flute",
  "feebas-tile-fishing":"Feebas tile",
  "wailmer-pail":       "Wailmer Pail",
  "squirt-bottle":      "Squirt Bottle",
  "devon-scope":        "Devon Scope",
  "seaweed":            "Underwater",
  "roaming-grass":      "Roaming",
  "roaming-water":      "Roaming (water)",
  "colosseum-bonus-disc-jpn": "Colo bonus (JP)",
  "colosseum-bonus-disc-us":  "Colo bonus (US)",
  "pokemon-channel-pal":      "Pokémon Channel",
};
function methodLabel(m) { return METHOD_LABELS[m] || m; }

// Rough gameplay-progression order for map areas, per encounters key. Each entry
// is a lowercased substring; an area is ranked by the first entry it matches.
// Route numbers are matched with a non-digit boundary so "route 1" ≠ "route 10".
// Anything not matched (post-game / optional / event areas) sorts to the bottom.
const AREA_ORDER = {
  gsc: [
    "new bark town","johto route 29","cherrygrove","johto route 30","johto route 31",
    "violet city","sprout tower","johto route 32","ruins of alph","union cave","johto route 33",
    "azalea town","slowpoke well","ilex forest","johto route 34","goldenrod city",
    "johto route 35","national park","johto route 36","johto route 37","ecruteak city",
    "burned tower","bell tower","johto route 38","johto route 39","olivine city",
    "johto sea route 40","johto sea route 41","cianwood city","johto route 42","mt mortar",
    "johto route 43","lake of rage","team rocket hq","johto route 44","ice path",
    "blackthorn city","dragons den","johto route 45","johto route 46","dark cave","tohjo falls",
    "kanto route 26","kanto route 27","kanto route 28","mt silver",
    "pallet town","viridian city","kanto route 1","kanto route 2","kanto route 3","mt moon",
    "kanto route 4","cerulean city","kanto route 24","kanto route 25","kanto route 5","kanto route 6",
    "vermilion city","kanto route 7","kanto route 8","kanto route 9","kanto route 10","rock tunnel",
    "kanto route 11","kanto route 12","kanto route 13","kanto route 14","kanto route 15",
    "kanto route 16","kanto route 17","kanto route 18","fuchsia city",
    "kanto sea route 19","kanto sea route 20","cinnabar island","kanto sea route 21",
    "celadon city","diglett","kanto route 22","kanto victory road",
  ],
  rse: [
    "littleroot town","hoenn route 101","hoenn route 103","hoenn route 102","petalburg city",
    "hoenn route 104","petalburg woods","rustboro city","hoenn route 116","rusturf tunnel",
    "hoenn route 105","hoenn route 106","granite cave","dewford town","hoenn route 107",
    "hoenn route 108","hoenn route 109","slateport city","hoenn route 110","hoenn route 117",
    "hoenn route 111","mirage tower","hoenn route 112","fiery path","hoenn route 113","hoenn route 114",
    "meteor falls","hoenn route 115","jagged pass","lavaridge town","hoenn route 118","hoenn route 119",
    "hoenn route 120","hoenn route 121","safari zone","hoenn route 122","mt pyre","hoenn route 123",
    "team aqua hideout","team magma hideout","magma hideout","hoenn route 124","mossdeep city",
    "hoenn route 125","shoal cave","hoenn route 126","hoenn route 127","hoenn route 128",
    "seafloor cavern","sootopolis city","cave of origin","hoenn route 129","hoenn route 130",
    "hoenn route 131","hoenn route 132","hoenn route 133","hoenn route 134","new mauville",
    "abandoned ship","hoenn victory road","ever grande city","hoenn battle frontier","hoenn pokecenter",
    "sky pillar","desert ruins","ancient tomb","island cave","marine cave","terra cave",
    "artisan cave","desert underpass","mirage island","southern island","faraway island",
    "birth island","navel rock","liberty garden","altering cave",
  ],
  frlg: [
    "pallet town","kanto route 1","viridian city","kanto route 22","kanto route 2","viridian forest",
    "kanto route 3","mt moon","kanto route 4","cerulean city","kanto route 24","kanto route 25",
    "kanto route 5","kanto route 6","vermilion city","ss anne","kanto route 11","diglett",
    "kanto route 9","kanto route 10","rock tunnel","kanto route 8","kanto route 7","celadon city",
    "kanto route 16","kanto route 17","kanto route 18","fuchsia city","safari zone","kanto route 15",
    "kanto route 14","kanto route 13","kanto route 12","pokemon tower","saffron city",
    "kanto sea route 19","kanto sea route 20","seafoam islands","cinnabar island","pokemon mansion",
    "kanto sea route 21","kanto route 23","kanto victory road","cerulean cave","power plant",
    "one island","kindle road","mt ember","treasure beach","cape brink","bond bridge","berry forest",
    "four island","icefall cave","five island","five isle meadow","memorial pillar","resort gorgeous",
    "water labyrinth","lost cave","outcast island","green path","water path","ruin valley","pattern bush",
    "trainer tower","sevault canyon","tanoby ruins","canyon entrance","monean chamber","liptoo chamber",
    "weepth chamber","dilford chamber","scufib chamber","rixy chamber","viapos chamber",
    "three isle port","altering cave","birth island","navel rock",
  ],
};
const AREA_ORDER_RE = {}; // compiled regex cache, keyed by game

function areaFloorRank(s) {
  if (s.includes("entrance")) return 0;
  if (s.includes("outside")) return 1;
  let m = s.match(/b(\d+)f/);
  if (m) return 300 + parseInt(m[1], 10);
  m = s.match(/(\d+)f/);
  if (m) return 100 + parseInt(m[1], 10);
  if (/(summit|roof|apex|\btop\b)/.test(s)) return 900;
  return 50;
}

function areaSpineRank(name, gameKey) {
  const spine = AREA_ORDER[gameKey] || [];
  if (!AREA_ORDER_RE[gameKey]) {
    AREA_ORDER_RE[gameKey] = spine.map(e =>
      new RegExp(e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:\\D|$)"));
  }
  const res = AREA_ORDER_RE[gameKey];
  const lower = name.toLowerCase();
  for (let i = 0; i < res.length; i++) if (res[i].test(lower)) return i;
  return spine.length; // unmatched → bottom
}

function sortAreasByProgression(names, gameKey) {
  const rank = {};
  for (const n of names) rank[n] = { s: areaSpineRank(n, gameKey), f: areaFloorRank(n.toLowerCase()) };
  return names.slice().sort((a, b) =>
    rank[a].s - rank[b].s || rank[a].f - rank[b].f || a.localeCompare(b));
}

function buildAreaIndex(encountersKey) {
  if (AREA_INDEX[encountersKey]) return AREA_INDEX[encountersKey];
  const areas = {};
  // Dedup on a row basis: gen-2 morning/day/night entries are stored as
  // duplicates with identical fields, so a Set on the stringified row
  // collapses them.
  for (const entry of DATA.encounters) {
    const locs = entry.games?.[encountersKey];
    if (!locs || !locs.length) continue;
    const seenForThisPokemon = {};
    for (const loc of locs) {
      const area = loc.area || "Unknown area";
      const key = `${loc.method}|${loc.rate}|${loc.levels}|${area}`;
      if (seenForThisPokemon[key]) continue;
      seenForThisPokemon[key] = true;
      (areas[area] = areas[area] || []).push({
        pokemon: entry.pokemon,
        method: loc.method,
        rate: loc.rate,
        levels: loc.levels,
      });
    }
  }
  AREA_INDEX[encountersKey] = areas;
  return areas;
}


/* ---- Maps page ---- */
let mapState = { query: "", openArea: null, methodFilter: "" };

function regionMapHtml() {
  const m = REGION_MAP_BY_FAMILY[gameInfo().family];
  if (!m) return "";
  return `<div class="map-thumb" id="mapThumb" data-src="${escapeHtml(m.src)}" role="button" aria-label="Open the ${escapeHtml(m.label)} map">
      <img src="${escapeHtml(m.src)}" alt="${escapeHtml(m.label)} region map" loading="lazy"><span>${escapeHtml(m.label)} map — tap to zoom</span></div>
    ${m.note ? `<p class="note">${escapeHtml(m.note)}</p>` : ""}`;
}

function renderMapsPage() {
  const key = gameInfo().encountersKey;
  const areas = buildAreaIndex(key);
  if (mapState.openArea) return renderAreaDetail(mapState.openArea, areas);
  const areaNames = sortAreasByProgression(Object.keys(areas), key);
  const methods = [...new Set(Object.values(areas).flat().map(r => r.method))].sort((a, b) => methodLabel(a).localeCompare(methodLabel(b)));

  setContent(`
    ${pageHead("Maps", `${escapeHtml(gameInfo().label)} · ${areaNames.length} areas in route order`)}
    ${regionMapHtml()}
    <div class="search-wrap" style="margin-top:12px">${ICON.search}<input type="search" id="mapSearch" placeholder="Search areas, e.g. Route 32 or Mt. Moon" value="${escapeHtml(mapState.query)}" autocomplete="off"></div>
    <div class="filters">
      <select class="fchip" id="methodFilter" aria-label="Encounter method"><option value="">Any method</option>
        ${methods.map(m => `<option value="${escapeHtml(m)}" ${mapState.methodFilter === m ? "selected" : ""}>${escapeHtml(methodLabel(m))}</option>`).join("")}</select>
    </div>
    <div id="areaList" style="margin-top:12px"></div>`);

  $("#mapThumb")?.addEventListener("click", (e) => openFullscreenImage(e.currentTarget.dataset.src));
  $("#mapSearch").addEventListener("input", (e) => { mapState.query = e.target.value; drawAreaList(); });
  $("#methodFilter").addEventListener("change", (e) => { mapState.methodFilter = e.target.value; drawAreaList(); });
  drawAreaList();

  function drawAreaList() {
    const q = mapState.query.trim().toLowerCase();
    const mf = mapState.methodFilter;
    let list = areaNames;
    if (q) list = list.filter(a => a.toLowerCase().includes(q));
    if (mf) list = list.filter(a => areas[a].some(r => r.method === mf));
    const out = $("#areaList");
    if (!list.length) { out.innerHTML = `<div class="empty"><div class="big">No areas match</div></div>`; return; }
    out.innerHTML = `<div class="list">${list.map(a => {
      const recs = mf ? areas[a].filter(r => r.method === mf) : areas[a];
      const mons = [...new Set(recs.map(r => r.pokemon))];
      return `<button class="item" data-area="${escapeHtml(a)}"><div class="item-main">
        <div class="item-title">${escapeHtml(a)} ${areaCandies(a).length ? `<span class="badge acc">Rare Candy</span>` : ""}</div>
        <div class="mini-sprites">${mons.slice(0, 7).map(n => spriteImg(n, 32)).join("")}${mons.length > 7 ? `<span class="faint tiny" style="align-self:center; margin-left:8px">+${mons.length - 7}</span>` : ""}</div>
      </div><span class="chev">›</span></button>`;
    }).join("")}</div>`;
    $$("#areaList [data-area]").forEach(b => b.addEventListener("click", () => { mapState.openArea = b.dataset.area; window.scrollTo(0, 0); renderMapsPage(); }));
  }
}

// Rare Candy entries whose location matches this area name
function areaCandies(area) {
  const list = DATA.candies?.perGame?.[STATE.currentGame] || [];
  const a = normKey(area.replace(/^(kanto|johto|hoenn)\s+/i, ""));
  return list.filter(c => {
    const l = normKey(c.location);
    return l && (a === l || a.startsWith(l) && !/^\d/.test(a.slice(l.length)));
  });
}

function renderAreaDetail(areaName, areas) {
  const records = areas[areaName] || [];
  const byMethod = {};
  records.forEach(r => (byMethod[r.method] = byMethod[r.method] || []).push(r));
  const methodOrder = Object.keys(byMethod).sort((a, b) => a === "walk" ? -1 : b === "walk" ? 1 : methodLabel(a).localeCompare(methodLabel(b)));
  const candies = areaCandies(areaName);

  let html = `${backButton("Maps")}
    ${pageHead(areaName, `${escapeHtml(gameInfo().label)} · ${new Set(records.map(r => r.pokemon)).size} Pokémon`)}`;
  if (candies.length) {
    html += `<div class="banner info"><strong>Rare Candy here:</strong> ${candies.map(c => escapeHtml([c.area, c.notes].filter(Boolean).join(" — ") || c.location)).join("; ")}</div>`;
    const imgs = candies.flatMap(c => c.images || []);
    if (imgs.length) html += `<div class="candy-imgs">${imgs.map(i => `<img src="${escapeHtml(i.src)}" alt="Rare Candy location in ${escapeHtml(areaName)}" loading="lazy" data-full="${escapeHtml(i.src)}">`).join("")}</div>`;
  }
  for (const method of methodOrder) {
    // One row per Pokémon: merge level bands into a range and add up their rates
    const merged = {};
    for (const r of byMethod[method]) {
      const m = merged[r.pokemon] || (merged[r.pokemon] = { pokemon: r.pokemon, lo: Infinity, hi: -Infinity, pct: 0, other: [] });
      const lv = String(r.levels || "").match(/\d+/g)?.map(Number) || [];
      lv.forEach(n => { m.lo = Math.min(m.lo, n); m.hi = Math.max(m.hi, n); });
      const pc = parseFloat(r.rate);
      if (Number.isFinite(pc) && /%/.test(r.rate || "")) m.pct += pc; else if (r.rate) m.other.push(r.rate);
    }
    const rows = Object.values(merged).map(m => ({
      pokemon: m.pokemon,
      levels: Number.isFinite(m.lo) ? (m.lo === m.hi ? `${m.lo}` : `${m.lo}–${m.hi}`) : "?",
      rate: m.pct ? `${Math.min(100, Math.round(m.pct * 10) / 10)}%` : (m.other[0] || "?"),
      sortRate: m.pct,
    })).sort((a, b) => b.sortRate - a.sortRate || a.pokemon.localeCompare(b.pokemon));
    html += `<div class="section-title">${escapeHtml(methodLabel(method))}</div><div class="list">${rows.map(r => {
      const p = IDX.pokemonByName[r.pokemon];
      return `<button class="item" data-mon="${escapeHtml(r.pokemon)}">${spriteBox(r.pokemon)}
        <div class="item-main"><div class="item-title">${escapeHtml(displayName(r.pokemon))} ${isLegendary(r.pokemon) ? `<span class="badge bad">Legend</span>` : ""} ${p && STATE.draftedTypes.length && isOnDraft(p) ? `<span class="badge good">on draft</span>` : ""}</div>
        <div class="item-sub">${typePills(p?.types, true)} Lv ${escapeHtml(r.levels || "?")} · ${escapeHtml(r.rate || "?")}</div></div>
        <span class="chev">›</span></button>`;
    }).join("")}</div>`;
  }
  setContent(html);
  $("#backBtn").addEventListener("click", () => { mapState.openArea = null; renderMapsPage(); });
  $$("[data-mon]").forEach(b => b.addEventListener("click", () => showPokemonDetail(b.dataset.mon)));
  $$("[data-full]").forEach(i => i.addEventListener("click", () => openFullscreenImage(i.dataset.full)));
}
