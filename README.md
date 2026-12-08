# CHESS 2222 // NEON GRID

A 3D Tron-inspired neon PC chess game built with **Three.js (WebGL + UnrealBloomPass)**, **chess.js**, **Web Audio API procedural synthwave**, **Vite**, and **Electron**.

## Features
- **3D Neon Tron Arena**: Reflective obsidian chessboard, glowing gridlines, infinite Tron horizon grid, distant neon data monoliths, floating data dust, and real-time `UnrealBloomPass` post-processing.
- **Custom 3D Cyber Pieces**: Sculpted Pawns, Rooks, Knights, Bishops, Queens, and Kings with glowing identity rings, translucent energy crystals, and floating animated crowns.
- **Animations & VFX**:
  - Smooth hover-glide movement with Tron light-trails (and high cyber-vault arcs for Knights)
  - Voxel **Derez Shatter Explosion** with physics floor bounce on capture
  - Expanding neon shockwave rings, check hazard beacons, and impact screen shake
- **Procedural Synthwave Audio**: Real-time Web Audio API dark-synth ambient drone pad, laser glide moves, sub-bass derez capture shatters, check alerts, and victory fanfare.
- **Full Chess Rules + AI**: Castling, en passant, pawn promotion modal, undo, move log, captured pieces tracker, Local 2-Player mode, and Alpha-Beta Minimax AI (Easy / Medium / Hard).
- **3 Neon Palettes & 4 Camera Presets**: Switch live between **TRON** (Cyan vs Solar), **CYBER** (Azure vs Magenta), and **GRID** (Emerald vs Plasma), plus 3D Arena / Top-Down / Cinematic / Flip camera views.

## How to Run

### Play in Browser (Instant)
```bash
npm run dev
```
Then open `http://localhost:5173`.

### Launch as Native PC Desktop App (Electron)
If running Electron for the first time with npm 11+, approve the Electron install script once:
```bash
npm rebuild electron
npm run desktop
```
