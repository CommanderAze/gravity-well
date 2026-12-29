# Gravity Well — Sins of a Solar Empire II Map & Scenario Editor

**Developed by [Commander Aze](https://github.com/CommanderAze)**

**Gravity Well** is a fast, modern, standalone Windows map and scenario editor for **Sins of a Solar Empire II**.

It was built because creating, balancing, and packaging custom maps shouldn't require wrestling with clunky legacy tools, losing hours of work to missing undo/autosave, or manually zipping JSON files for [mod.io/g/sins2](https://mod.io/g/sins2). Huge credit to the Stardock & Ironclad dev team for building **SolarForge** and opening up the Sins 2 schemas and modding ecosystem — Gravity Well is a community-built alternative aimed at making mapmaking a little easier to jump into with a clean, modern UI.

## Preview

| Galaxy Editor & Tactical Overlays | Fair Random Galaxy Generator | 1-Click mod.io Export |
| :---: | :---: | :---: |
| ![Gravity Well Galaxy Console](docs/screenshots/01_galaxy_console.png) | ![Fair Random Galaxy Generator](docs/screenshots/02_fair_galaxy_generator.png) | ![mod.io Export Subsystem](docs/screenshots/03_modio_export.png) |

---

## Key Features

- **Zero-Friction Setup & Live Asset Loading** — Auto-detects Steam and Epic installations of *Sins of a Solar Empire II* and loads real in-game planet/star HUD textures, skyboxes, NPC factions, and official vanilla scenarios directly from your local game folder (no copyrighted game files are bundled in this repo).
- **Full Mod Support (MEM, Stargate Race 2, & mod.io Mods)** — Automatically scans `%LOCALAPPDATA%\sins2\mods\`, local `mod.io`, and `C:\Users\Public\mod.io\5762\mods\`. Enable any combination of installed mods (or browse custom folders) to merge mod planets, stars, NPCs, ability ranges, artifacts, icons, skyboxes, and scenarios live into the editor.
- **Fair Random Galaxy Generator** — Generate balanced, Sins 2-compatible maps for **2–10 players**, **1–6 stars**, **3–14 planets per player**, and **0–8 NPC factions** with shareable seeds, identical per-player biome/tier budgets, non-overlapping multi-star orbits, optional wormholes, and guaranteed **Advanced Start** parity.
- **Modern Click-and-Drag Canvas** — Drag planets straight from the bottom deck onto the canvas, box-select multiple wells, drag nodes with automatic child-system movement, hold `Shift` to place multiple wells in a row, draw jump lanes by clicking or dragging, hover-highlight to remove lanes or wells, and place paired wormholes that auto-link.
- **Nested Multi-Star & Orbital Hierarchy** — Build moons orbiting planets or satellite star systems orbiting a central star/black hole with color-coded orbital tracks, directional motion chevrons, a **Pick-on-Map** parent selector, and live orbital rotation simulation.
- **Tactical Overlays & Fairness Diagnostics** —
  - Toggle **PLAYERS** to spotlight all player-owned starting worlds.
  - Display real in-game **NPC Ability & Raid Ranges** parsed from `.player` entity definitions.
  - Inspect **1–4 Jump Hop Overlays**, a custom **Well-Range Ruler** (`10W` / `20W` / `30W`), **Homeworld Jump Distances**, and **Advanced Start Readiness (≤ 2 Normal Jumps)**.
- **Copy, Mirror & Rotational Symmetry** — Mirror entire sectors across X/Y axes or clone in 2-, 3-, 4-, or 6-way rotational symmetry (nodes, parent hierarchies, and jump lanes included), plus live symmetry placement axes.
- **1-Click Local Play, Map Packs & mod.io Export** —
  - **Export mod.io Ready `.ZIP`** — Generates a properly structured root-level `.zip` (no broken wrapper folder!) containing `.mod_meta_data` (`compatibility_version: 2`), `uniforms/scenario.uniforms`, `localized_text/en.localized_text`, an auto-rendered `800×775` `picture.png`, and `scenarios/<slug>.scenario`.
  - **Multi-Map Pack Builder** — Bundle multiple maps (snapshots from the editor and/or existing `.scenario` files from disk) into a single `mod.io` `.zip` upload or 1-click Local Mod install with automatically merged `uniforms/scenario.uniforms` and `localized_text/en.localized_text`.
  - **1-Click Drop-In Scenario** — Installs directly to `%LOCALAPPDATA%\sins2\drop_in_scenarios\` for instant singleplayer & auto-streaming multiplayer testing.
  - **1-Click Local Mod Install** — Installs directly to `%LOCALAPPDATA%\sins2\mods\` for testing under **Modding → Local**.
- **Built-in Autosave, Undo/Redo & Guided Walkthrough** — 60-step Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), automatic background autosave, hover tooltips across every control and planet, and an interactive 8-step **GUIDE** spotlight.

---

## Installation

### Option 1: Portable Windows App (Recommended — Easiest)

1. Go to the [**Releases**](https://github.com/CommanderAze/gravity-well/releases) page and download **`Gravity-Well-1.1.0-Portable.exe`** (or the latest version).
2. Double-click **`Gravity-Well-1.1.0-Portable.exe`** to launch — no installer, admin rights, or extra runtimes needed.
3. On startup, Gravity Well automatically detects your *Sins of a Solar Empire II* folder. If your game is in a custom location, click **`LOCATE`** in the top bar and select the folder containing `sins2.exe`.

> **Windows SmartScreen Note:** Because this is an unsigned indie community executable, Windows SmartScreen may show a warning on first run. Click **More info → Run anyway** (or build it yourself from source below).

### Option 2: Run or Build from Source

**Requirements:** [Node.js 20+](https://nodejs.org/) (LTS recommended) and Git.

```bash
# 1. Clone the repository
git clone https://github.com/CommanderAze/gravity-well.git
cd gravity-well

# 2. Install dependencies
npm install

# 3. Launch in desktop development mode (Vite + Electron)
npm run electron:dev
```

To build your own standalone portable `.exe` (output goes to `release/Gravity-Well-<version>-Portable.exe`):

```bash
npm run dist:portable
```

To build both the Windows NSIS installer and the portable `.exe`:

```bash
npm run dist
```

---

## Uploading Maps to mod.io

1. Click **`DIAGNOSTICS`** in the right panel and make sure there are zero blocking errors.
2. Switch to **`MAP CONFIG`** to set your map's Display Name, File/Mod ID, Version, Author, Description, Skybox, and optional custom `logo.png`.
3. Click **`EXPORT // MOD.IO`** in the top-right corner and choose **`Export mod.io Ready .ZIP`**.
4. Head to [https://mod.io/g/sins2](https://mod.io/g/sins2) → **Add Mod**, upload the exported `.zip` directly (do **not** re-zip it), and select the **Map / Scenario** and **`compatibility_version_2`** tags.

### About Sins 2 Advanced Start

In *Sins of a Solar Empire II*, **Advanced Start** is a pre-game lobby setting rather than a `.scenario` file toggle — custom maps support it automatically. However, Sins 2 auto-claims up to **3 unowned eligible planets within 2 normal jump lanes** of each player's homeworld (ignoring star lanes and wormhole lanes). Check the **Advanced Start Readiness** panel under **`DIAGNOSTICS`** to confirm every player starts on equal footing.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `V` | Select & Move mode |
| `L` | Jump Lane mode (click A→B or drag A→B) |
| `Shift + Click` (Place) | Place multiple gravity wells without returning to Select |
| `Space + Drag` / `Right-Drag` | Pan galaxy canvas |
| `Mouse Wheel` | Zoom in / out |
| `Left-Drag` (Empty Space) | Marquee box-select multiple nodes |
| `Shift + Click` (Node) | Add or remove node from multi-selection |
| `Ctrl + Z` / `Ctrl + Y` | Undo / Redo |
| `Ctrl + C` / `Ctrl + V` / `Ctrl + D` | Copy / Paste / Duplicate nodes & lanes |
| `Delete` / `Backspace` | Delete selected nodes |
| `Esc` | Return to Select mode / cancel active pick or wormhole pair |

---

## Project Structure

```text
├── electron/               # Electron main process, IPC bridge, Sins 2 & mod asset loader
├── scripts/                # Build helper scripts
├── src/
│   ├── components/         # Canvas viewport, bottom deck, inspector, modals, tutorial
│   ├── store/              # Zustand state, undo/redo, autosave, mirroring & symmetry
│   ├── types/              # Scenario & asset TypeScript types
│   └── utils/              # Canvas renderer, scenario/mod.io zip codec, validator, fair generator
└── .github/workflows/      # Automated build check & tagged GitHub Releases packaging
```

---

## Disclaimer & Legal

*Sins of a Solar Empire II* is a trademark of Stardock Entertainment and Ironclad Games. **Gravity Well** is an independent, fan-made modding tool created by **Commander Aze** and is not affiliated with or endorsed by Stardock or Ironclad Games. No official game assets, textures, or scenario files are included in this repository — all game art and metadata are read dynamically from the user's own legally installed copy of *Sins of a Solar Empire II*.

## License

Released under the [MIT License](LICENSE) — Copyright © 2026 [**Commander Aze**](https://github.com/CommanderAze).
