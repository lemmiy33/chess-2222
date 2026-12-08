<div align="center">

# ⚡ CHESS 2222 // NEON GRID ⚡

**A 3D Tron-inspired Neon PC Chess Game with Cinematic Capture Duels, Lightsaber Combat SFX & Live VFX Studio**

[![Three.js](https://img.shields.io/badge/Three.js-WebGL%20%2B%20Bloom-00f0ff?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Electron](https://img.shields.io/badge/Electron-Desktop%20PC-47848F?style=for-the-badge&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Web Audio](https://img.shields.io/badge/Web%20Audio-Procedural%20Synth-ff5500?style=for-the-badge)](#)

</div>

---

## ✨ Key Features

- 🌐 **3D Neon Tron Arena** — Reflective obsidian chessboard with etched coordinates, glowing gridlines, infinite Tron horizon grid, distant neon data monoliths, floating data dust, and real-time `UnrealBloomPass` post-processing.
- ♟️ **Custom 3D Cyber Pieces** — Procedurally sculpted Pawns, Rooks, Knights, Bishops, Queens, and Kings with glowing identity rings, translucent energy crystals, and floating animated crowns.
- ⚔️ **Epic 4.2s Capture Duel Animations** — Every capture triggers a dual-ring hologram morph into custom sharp-edged 3D battle characters:
  - 🛡️ **Pawn** → Tron Cyber Soldier with Identity Disc & Light-Baton
  - 🐎 **Knight** → Articulated 4-Legged Cyber-Horse & Mounted Cavalier Rider with Light-Lance
  - 🏰 **Rook** → Castle-Crowned Siege Juggernaut with War-Axe
  - ⛪ **Bishop** → Mitre-Crowned Cyber Templar with Plasma Crosier
  - 👑 **Queen** → Crowned Cyber Queen with Flowing Cape & Energy Sabre
  - ⚜️ **King** → Crowned Cyber King with Royal Cape & Light-Greatsword
  - 💥 Includes a **2-hit combo**, **360° spinning aerial finisher**, **micro hit-stop**, **68 directional sparks**, **derez voxel shatter**, **impact bloom surge**, and a **dynamic orbiting duel camera**.
- 🔊 **Procedural Synthwave & Lightsaber Audio** — Pure Web Audio API sound engine featuring an evolving dark-synth ambient drone pad plus **Star Wars Lightsaber** ignition (`SNAP-HISS!`), Doppler swings (`VWWOOOM!`), crackling clashes, and heavy finisher impacts.
- 🎛️ **In-Game VFX & UI Studio** — Live editor drawer (`VFX / UI`) to customize Bloom Glow, Piece Neon Glow, Spark Density, Duel Speed, HUD Glass Opacity, UI Scale, Panel Toggles, and custom Team 1 / Team 2 neon color pickers (auto-saved to `localStorage`).
- 🧠 **Full Chess Rules + Tactical AI** — Complete ruleset via `chess.js` (castling, en passant, pawn promotion modal, undo, move log, captured pieces), **Local 2-Player**, and **Alpha-Beta Minimax AI** (`Easy` / `Medium` / `Hard`).
- 🎨 **3 Neon Palettes & 4 Camera Views** — Switch live between **TRON** (`Cyan` vs `Solar`), **CYBER** (`Azure` vs `Magenta`), and **GRID** (`Emerald` vs `Plasma`), plus `3D`, `TOP`, `ANGLE`, and `FLIP` camera presets.

---

## 🎮 Controls

| Action | Input |
| :--- | :--- |
| 🎯 **Select / Move Piece** | `Left Click` |
| 🔄 **Orbit Camera** | `Right Drag` |
| 🔍 **Zoom In / Out** | `Mouse Scroll` |
| ⚙️ **Edit VFX & UI** | Click `VFX / UI` in the top HUD |

---

## 🚀 How to Run

### 🌐 Play in Browser (Instant)
```bash
npm install
npm run dev
```
Then open `http://localhost:5173` and click **ENTER THE GRID**.

### 🖥️ Launch as Native PC Desktop App (Electron)
If running Electron for the first time with npm 11+, approve the Electron install script once:
```bash
npm approve-scripts electron
npm run desktop
```

---

## 🗂️ Project Structure

```text
├── electron/
│   └── main.cjs              # 🖥️ Electron desktop window shell
├── src/
│   ├── audio/
│   │   └── synthAudio.js     # 🔊 Procedural synthwave & lightsaber SFX
│   ├── engine/
│   │   └── chessEngine.js    # ♟️ Chess rules & Alpha-Beta Minimax AI
│   ├── scene/
│   │   ├── animations.js     # 💥 2-hit duel sequencer, sparks & derez VFX
│   │   ├── pieceFactory.js   # ✨ 3D cyber chess pieces & neon palettes
│   │   ├── tronScene.js      # 🌐 Three.js arena, bloom & duel camera
│   │   └── tronWarrior.js    # ⚔️ Sculpted 3D battle characters & Cyber-Horse
│   ├── styles/
│   │   └── main.css          # 🎨 Neon glassmorphic HUD & Studio styles
│   └── main.js               # 🎮 App controller & VFX/UI Studio state
├── index.html                # 📄 Entry HTML & HUD markup
└── vite.config.js            # ⚡ Vite configuration
```
