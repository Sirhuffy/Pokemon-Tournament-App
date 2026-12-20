# Pokémon Tournament Companion

A phone-first web app for our yearly Pokémon tournament (GSC, RSE and FRLG). It's
hosted on GitHub Pages. Open the link on an iPhone and use **Share → Add to Home
Screen** to install it like an app. Everything works offline once it has loaded.

## What's in it

- **Home** — before the run: drafted types, the best Pokémon for that draft, and your team.
  During the run: time left (HP-bar clock), the next boss with your best answer to each of their Pokémon.
- **Team** — six team cards with move pickers, rule checks, weak spots and coverage, saved builds, share links.
- **Run** — badge track, every gym leader / Elite Four / Champion with rosters, Rare Candies and trades in route order.
- **Dex** — filter to "fits my draft", catchable in this game, sort by speed or total.
- **More** — maps, Rare Candies (with photos), trades, trainers, damage calc, coverage, type chart,
  IV/DV calc, EV training, moves, items, TMs, rules, and the yearly results log.
- **Search** (magnifier, top right) — Pokémon, moves, items, map areas and trainers at once.

## Project layout

```
index.html          app shell (header, tab bar)
style.css           all styling
js/core.js          state, data loading, saving, shared helpers
js/shell.js         header clock, tabs, router, sheets, settings, search
js/home.js          Home screen
js/team.js          Team page, drafted types, move picker
js/run.js           Run plan
js/dex.js           Pokédex + Pokémon detail
js/maps.js          Maps and area pages
js/reference.js     Moves, items, TMs, trainers, candies, trades, rules
js/tools.js         Damage calc, IV/DV calc, coverage, type chart, EV training
js/results.js       Yearly results log
data/*.json         game data (built by the Python scripts in tools/, kept locally)
                    tutor-moves.json: move tutors per game (Crystal, FRLG, Emerald kept separate)
icons/sprites/      Crystal, FRLG and Emerald sprites (via PokéAPI)
fonts/              Pixelify Sans (letters) + Atkinson Hyperlegible and its Mono (body text and all digits), SIL Open Font License
service-worker.js   offline cache
```

## After any change

Bump `CACHE_VERSION` in `service-worker.js` (e.g. `ptc-v11` → `ptc-v12`) so installed
copies pick up the new version. In the app, **Game & settings → Check for app update** reloads it.

Each person's teams, drafts, results and run progress are stored on their own phone.
Use **Game & settings → Copy backup** to keep a copy.
