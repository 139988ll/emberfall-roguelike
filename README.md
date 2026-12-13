[![badge](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/139988ll/emberfall-roguelike/rank.svg)
![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/139988ll/emberfall-roguelike/reward.svg)
[Bounty on make.fun](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

# Emberfall — Roguelike Deckbuilder

A complete, offline, single-file browser roguelike deckbuilder in the spirit of Slay the Spire.
No build step, no dependencies, no network: just open `index.html` in any modern browser.

## How to play

1. **Pick a hero** — Ser Aldric (balanced knight), Vex the Rogue (poison/flurry), or Lyra the Pyromancer (draw/energy). Each has a unique starting deck and relic.
2. **Climb the map** — 12 floors of branching nodes: ⚔️ Battle, 💀 Elite (guards a relic), 🛒 Shop, 🔥 Rest, ❓ Event, and the 🐲 Ember Dragon boss at the top.
3. **Fight with cards** — 3 Energy per turn, draw 5, hand limit 10, discard reshuffles. Enemy intent is always shown, so block when it matters.
4. **Build your deck** — after each victory draft 1 of 3 cards (36 unique cards: attacks, skills, powers; common/uncommon/rare). Buy cards/relics/healing/card-removal in shops, rest or meditate at campfires, gamble on events.
5. **Status effects** — Strength, Weak (−25% attack), Vulnerable (+50% damage taken), Poison (ticks each turn), Block.
6. **Relics** — 10 passive artifacts (extra energy, thorns, more gold, bigger drafts…).
7. **Win or die** — kill the Ember Dragon (135 HP) or fall trying; full run summary and one-click restart.

## Contents

- 3 playable characters with distinct decks
- 36 unique cards, 9 enemy types (5 normal, 3 elites, 1 boss) with scripted intent patterns
- 10 relics, 4 random events, shop economy, campfire choices
- Animated combat feedback (lunges, shakes, floating damage), battle log, responsive layout

## Tech

Single `index.html` with inline CSS/JS (~45 KB). Works fully offline from `file://`.

## Controls & Seeds

- Fixed 1280×720 stage (scales down to fit smaller windows, minimum design size 1024×640), runs offline in a desktop browser — just open `index.html`.
- Seeded runs: open `index.html?seed=emberfall` — the same seed always produces the same map, enemies, rewards and shuffles. Without a seed, one is generated and written into the URL so the run can be shared/replayed.
- Keyboard: `1`–`9`, `0` play the corresponding card in hand (also selects characters/nodes/rewards), `E` ends the turn, `Enter` confirms (ends turn in battle, otherwise activates the primary button).
- HUD always shows HP, Gold, Floor, Deck size, Seed, Energy, Turn, and Draw/Discard/Exhaust pile counts.
