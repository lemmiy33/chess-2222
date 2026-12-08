import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PieceFactory, COLOR_THEMES } from './pieceFactory.js';
import { AnimationManager } from './animations.js';

export const TILE_SIZE = 1.15;
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function squareToWorld(square) {
  const file = FILES.indexOf(square[0]);
  const rank = parseInt(square[1], 10); // 1..8
  const x = (file - 3.5) * TILE_SIZE;
  const z = (4.5 - rank) * TILE_SIZE; // rank 8 at -Z, rank 1 at +Z
  return new THREE.Vector3(x, 0, z);
}

export class TronScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks; // { onSquareClick, onSquareHover }
    this.themeKey = 'tron';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x02050c);
    this.scene.fog = new THREE.FogExp2(0x02050c, 0.022);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 160);
    this.camera.position.set(0, 10.5, 11.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Post-processing with UnrealBloomPass for crisp, controlled Tron neon glow
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.baseBloomStrength = 0.34;
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.28, 0.65);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    this.controls.minPolarAngle = 0.12;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 24;
    this.controls.target.set(0, 0.2, 0);

    // Smooth camera lerp target & live VFX settings
    this.cameraLerp = null;
    this.duelOrbit = null;
    this.shakeAmount = 0;
    this.vfxSettings = {
      duelEnabled: true,
      duelCamera: true,
      shakeEnabled: true,
    };
    this.customColors = { w: null, b: null };

    // Factories & managers
    this.pieceFactory = new PieceFactory(this.themeKey);
    this.animManager = new AnimationManager(this.scene);

    // State maps
    this.tileMeshes = new Map(); // square -> mesh
    this.pieceMeshes = new Map(); // square -> group
    this.highlightGroup = new THREE.Group();
    this.scene.add(this.highlightGroup);
    this.lastMoveGroup = new THREE.Group();
    this.scene.add(this.lastMoveGroup);

    this.hoverMesh = null;
    this.checkBeacon = null;
    this.themeAccentMaterials = [];
    this.dataDust = null;
    this.pylonRings = [];

    // Raycasting
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);
    this.pointerDownPos = { x: 0, y: 0 };
    this.hoveredSquare = null;

    this._setupLighting();
    this._buildEnvironment();
    this._buildBoard();
    this._buildHoverCursor();
    this._bindEvents();

    this.clock = new THREE.Clock();
    this._animate = this._animate.bind(this);
    this._rafId = requestAnimationFrame(this._animate);
  }

  _setupLighting() {
    const ambient = new THREE.AmbientLight(0x1a2a44, 1.3);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0x2266aa, 0x050814, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xdff6ff, 1.5);
    keyLight.position.set(7, 15, 9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 40;
    const d = 8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    this.scene.add(keyLight);

    // Colored Tron rim lights from White (Cyan) and Black (Solar) sides
    this.whiteSideLight = new THREE.PointLight(0x00f0ff, 12, 24, 1.6);
    this.whiteSideLight.position.set(0, 4.5, 8.5);
    this.scene.add(this.whiteSideLight);

    this.blackSideLight = new THREE.PointLight(0xff5500, 12, 24, 1.6);
    this.blackSideLight.position.set(0, 4.5, -8.5);
    this.scene.add(this.blackSideLight);
  }

  _buildEnvironment() {
    const theme = COLOR_THEMES[this.themeKey];

    // Infinite dark reflective cyber floor below board
    const floorGeo = new THREE.PlaneGeometry(160, 160);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x020611,
      metalness: 0.9,
      roughness: 0.22,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.35;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Glowing Tron Grid stretching toward the horizon
    this.floorGrid = new THREE.GridHelper(130, 80, theme.w.hex, 0x0b233a);
    this.floorGrid.position.y = -0.33;
    this.floorGrid.material.transparent = true;
    this.floorGrid.material.opacity = 0.45;
    this.scene.add(this.floorGrid);

    // Distant futuristic Tron arena monoliths / data towers
    const pylonBodyMat = new THREE.MeshStandardMaterial({
      color: 0x050b16,
      metalness: 0.85,
      roughness: 0.3,
    });

    const pylonCount = 16;
    for (let i = 0; i < pylonCount; i++) {
      const angle = (i / pylonCount) * Math.PI * 2 + 0.15;
      const dist = 24 + (i % 3) * 7;
      const height = 10 + ((i * 7) % 14);
      const width = 1.4 + (i % 2) * 0.9;

      const pylon = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, width),
        pylonBodyMat
      );
      body.position.y = height / 2 - 0.35;
      pylon.add(body);

      // Vertical neon strip on each monolith
      const isWhiteSide = Math.sin(angle) > 0;
      const stripMat = new THREE.MeshBasicMaterial({
        color: isWhiteSide ? theme.w.hex : theme.b.hex,
        toneMapped: false,
      });
      this.themeAccentMaterials.push({ mat: stripMat, side: isWhiteSide ? 'w' : 'b' });

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, height * 0.88, width + 0.04),
        stripMat
      );
      strip.position.y = height / 2 - 0.35;
      pylon.add(strip);

      // Floating glowing halo around tall monoliths
      if (i % 2 === 0) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(width * 0.95, 0.04, 8, 24),
          stripMat
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = height * 0.72;
        pylon.add(ring);
        this.pylonRings.push({ ring, baseY: height * 0.72, phase: i });
      }

      pylon.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      pylon.lookAt(0, 0, 0);
      this.scene.add(pylon);
    }

    // Floating ambient neon data motes
    const dustCount = 260;
    const positions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 46;
      positions[i * 3 + 1] = Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 46;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: theme.w.hex,
      size: 0.11,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dataDust = new THREE.Points(dustGeo, dustMat);
    this.themeAccentMaterials.push({ mat: dustMat, side: 'w' });
    this.scene.add(this.dataDust);
  }

  _buildBoard() {
    const theme = COLOR_THEMES[this.themeKey];
    const boardSpan = TILE_SIZE * 8;

    // Main sculpted dark obsidian platform beneath tiles
    const baseGeo = new THREE.BoxGeometry(boardSpan + 0.9, 0.34, boardSpan + 0.9);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x040914,
      metalness: 0.9,
      roughness: 0.2,
    });
    const basePlatform = new THREE.Mesh(baseGeo, baseMat);
    basePlatform.position.y = -0.19;
    basePlatform.receiveShadow = true;
    this.scene.add(basePlatform);

    // Outer glowing Tron border frame (4 neon bars)
    const frameWMat = new THREE.MeshBasicMaterial({ color: theme.w.hex, toneMapped: false });
    const frameBMat = new THREE.MeshBasicMaterial({ color: theme.b.hex, toneMapped: false });
    this.themeAccentMaterials.push({ mat: frameWMat, side: 'w' });
    this.themeAccentMaterials.push({ mat: frameBMat, side: 'b' });

    const half = boardSpan / 2 + 0.45;
    const barLen = boardSpan + 0.94;

    const southBar = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.06, 0.06), frameWMat);
    southBar.position.set(0, 0.0, half);
    const northBar = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.06, 0.06), frameBMat);
    northBar.position.set(0, 0.0, -half);
    const westBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, barLen), frameWMat);
    westBar.position.set(-half, 0.0, 0);
    const eastBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, barLen), frameBMat);
    eastBar.position.set(half, 0.0, 0);
    this.scene.add(southBar, northBar, westBar, eastBar);

    // 64 individual bevel-spaced tiles
    const tileGeo = new THREE.BoxGeometry(TILE_SIZE - 0.055, 0.06, TILE_SIZE - 0.055);

    this.lightTileMat = new THREE.MeshStandardMaterial({
      color: 0x0d2138,
      emissive: 0x072642,
      emissiveIntensity: 0.5,
      metalness: 0.72,
      roughness: 0.16,
    });

    this.darkTileMat = new THREE.MeshStandardMaterial({
      color: 0x040914,
      emissive: 0x020612,
      emissiveIntensity: 0.25,
      metalness: 0.88,
      roughness: 0.12,
    });

    for (let rank = 1; rank <= 8; rank++) {
      for (let fileIdx = 0; fileIdx < 8; fileIdx++) {
        const square = `${FILES[fileIdx]}${rank}`;
        const isLight = (fileIdx + rank) % 2 === 1;
        const tile = new THREE.Mesh(
          tileGeo,
          isLight ? this.lightTileMat : this.darkTileMat
        );
        const pos = squareToWorld(square);
        tile.position.set(pos.x, -0.03, pos.z);
        tile.receiveShadow = true;
        tile.userData = { square, isLight };
        this.scene.add(tile);
        this.tileMeshes.set(square, tile);
      }
    }

    // Glowing inner gridlines etched between the 64 tiles
    const linePoints = [];
    const start = -boardSpan / 2;
    const end = boardSpan / 2;
    for (let i = 0; i <= 8; i++) {
      const p = start + i * TILE_SIZE;
      linePoints.push(new THREE.Vector3(p, 0.005, start), new THREE.Vector3(p, 0.005, end));
      linePoints.push(new THREE.Vector3(start, 0.005, p), new THREE.Vector3(end, 0.005, p));
    }
    const gridGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
    const gridMat = new THREE.LineBasicMaterial({
      color: theme.w.hex,
      transparent: true,
      opacity: 0.55,
    });
    this.themeAccentMaterials.push({ mat: gridMat, side: 'w' });
    this.scene.add(new THREE.LineSegments(gridGeo, gridMat));

    // Coordinate labels along board edge (A-H, 1-8)
    this._addBoardCoordinates(boardSpan);
  }

  _createLabelMesh(text, colorCss) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.font = 'bold 34px "Orbitron", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colorCss;
    ctx.fillText(text, 32, 34);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), mat);
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  _addBoardCoordinates(boardSpan) {
    const offset = boardSpan / 2 + 0.24;
    for (let i = 0; i < 8; i++) {
      const coord = (i - 3.5) * TILE_SIZE;
      const fLabel = this._createLabelMesh(FILES[i].toUpperCase(), '#66e8ff');
      fLabel.position.set(coord, 0.015, offset);
      this.scene.add(fLabel);

      const rLabel = this._createLabelMesh(String(8 - i), '#66e8ff');
      rLabel.position.set(-offset, 0.015, coord);
      this.scene.add(rLabel);
    }
  }

  _buildHoverCursor() {
    const geo = new THREE.RingGeometry(TILE_SIZE * 0.39, TILE_SIZE * 0.45, 4);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      toneMapped: false,
    });
    this.hoverMesh = new THREE.Mesh(geo, mat);
    this.hoverMesh.rotation.x = -Math.PI / 2;
    this.hoverMesh.rotation.z = Math.PI / 4;
    this.hoverMesh.position.y = 0.025;
    this.hoverMesh.visible = false;
    this.scene.add(this.hoverMesh);
  }

  // Sync full board from chess.js board array
  syncBoard(boardArray) {
    for (const mesh of this.pieceMeshes.values()) {
      this.scene.remove(mesh);
    }
    this.pieceMeshes.clear();

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = boardArray[r][c];
        if (!cell) continue;
        const piece = this.pieceFactory.createPiece(cell.type, cell.color);
        const pos = squareToWorld(cell.square);
        piece.position.copy(pos);
        piece.userData.square = cell.square;
        this.scene.add(piece);
        this.pieceMeshes.set(cell.square, piece);
      }
    }
  }

  /**
   * Animate a move (normal glide, or 3.85s cinematic Tron Warrior duel on capture!)
   */
  animateMove(move, onComplete, sfxCallbacks = {}) {
    const movingPiece = this.pieceMeshes.get(move.from);
    if (!movingPiece) {
      if (onComplete) onComplete();
      return;
    }

    const theme = COLOR_THEMES[this.themeKey];
    const moverColorHex = this.customColors[move.color] ?? theme[move.color].hex;
    const moverDarkHex = theme[move.color].dark;

    // Determine captured piece square (handles en passant!)
    let capturedSquare = null;
    if (move.captured) {
      if (move.flags && move.flags.includes('e')) {
        capturedSquare = `${move.to[0]}${move.from[1]}`;
      } else {
        capturedSquare = move.to;
      }
    }

    const hasVictim = Boolean(capturedSquare && this.pieceMeshes.has(capturedSquare));
    const startPos = movingPiece.position.clone();
    const endPos = squareToWorld(move.to);

    if (hasVictim && this.vfxSettings.duelEnabled) {
      const victim = this.pieceMeshes.get(capturedSquare);
      const victimColorHex =
        this.customColors[victim.userData.color] ?? theme[victim.userData.color].hex;
      const victimPos = victim.position.clone();

      // Update map immediately so logic state stays consistent
      this.pieceMeshes.delete(move.from);
      this.pieceMeshes.delete(capturedSquare);
      this.pieceMeshes.set(move.to, movingPiece);
      movingPiece.userData.square = move.to;

      // Save camera & optionally zoom into a dramatic low-angle side shot of the duel!
      const savedCamPos = this.camera.position.clone();
      const savedTarget = this.controls.target.clone();
      const useDuelCam = this.vfxSettings.duelCamera;

      if (useDuelCam) {
        this.controls.enabled = false;
        const mid = new THREE.Vector3().addVectors(startPos, victimPos).multiplyScalar(0.5);
        const duelDir = new THREE.Vector3().subVectors(victimPos, startPos);
        duelDir.y = 0;
        if (duelDir.lengthSq() < 0.001) duelDir.set(0, 0, -1);
        duelDir.normalize();

        const side = new THREE.Vector3(-duelDir.z, 0, duelDir.x);
        const camOffset = new THREE.Vector3().subVectors(savedCamPos, mid);
        if (side.dot(camOffset) < 0) side.negate();

        const duelCamPos = mid
          .clone()
          .addScaledVector(side, 4.4)
          .addScaledVector(duelDir, -1.2)
          .add(new THREE.Vector3(0, 2.75, 0));
        const duelTarget = mid.clone().add(new THREE.Vector3(0, 0.85, 0));

        this.cameraLerp = {
          startPos: savedCamPos.clone(),
          endPos: duelCamPos,
          startTarget: savedTarget.clone(),
          endTarget: duelTarget,
          elapsed: 0,
          duration: 0.68,
        };
        // Smooth Tron cinema orbit around the clash once zoomed in!
        const offsetVec = new THREE.Vector3().subVectors(duelCamPos, duelTarget);
        this.duelOrbit = {
          active: true,
          center: duelTarget.clone(),
          radius: Math.hypot(offsetVec.x, offsetVec.z),
          height: offsetVec.y,
          angle: Math.atan2(offsetVec.z, offsetVec.x),
          speed: 0.34,
        };
      }

      this.animManager.startCaptureDuel({
        attackerMesh: movingPiece,
        victimMesh: victim,
        pieceType: move.piece,
        startPos,
        targetPos: endPos,
        attackerColorHex: moverColorHex,
        attackerDarkHex: moverDarkHex,
        onMorphStart: () => {
          if (sfxCallbacks.onMorphStart) sfxCallbacks.onMorphStart();
        },
        onFirstSlash: () => {
          if (sfxCallbacks.onFirstSlash) sfxCallbacks.onFirstSlash();
        },
        onFirstHit: () => {
          // Glancing clash sparks + subtle shake + Disc Wars metallic clang!
          this.animManager.spawnImpactSparks(victimPos, moverColorHex, 26, 24);
          this.animManager.spawnShockwave(victimPos, 0xffffff, 1.35, 0.3);
          this.triggerShake(0.16);
          if (sfxCallbacks.onFirstHit) sfxCallbacks.onFirstHit();
        },
        onFinisherSlash: () => {
          if (sfxCallbacks.onFinisherSlash) sfxCallbacks.onFinisherSlash();
        },
        onGlowPulse: (boost) => {
          this.setTempBloomBoost(boost);
        },
        onImpact: () => {
          this.scene.remove(victim);
          this.animManager.spawnImpactSparks(victimPos, moverColorHex, 68, 52);
          this.animManager.spawnDerezExplosion(victimPos, victimColorHex);
          this.animManager.spawnShockwave(victimPos, moverColorHex, 3.0, 0.68);
          this.triggerShake(0.38);
          if (sfxCallbacks.onImpact) sfxCallbacks.onImpact();
        },
        onMorphBack: () => {
          this.setTempBloomBoost(0);
          this.duelOrbit = null;
          if (sfxCallbacks.onMorphBack) sfxCallbacks.onMorphBack();
          if (useDuelCam) {
            this.cameraLerp = {
              startPos: this.camera.position.clone(),
              endPos: savedCamPos,
              startTarget: this.controls.target.clone(),
              endTarget: savedTarget,
              elapsed: 0,
              duration: 0.72,
            };
          }
        },
        onComplete: () => {
          this.setTempBloomBoost(0);
          this.duelOrbit = null;
          this.controls.enabled = true;
          if (move.promotion) {
            this.scene.remove(movingPiece);
            const promoted = this.pieceFactory.createPiece(move.promotion, move.color);
            promoted.position.copy(endPos);
            promoted.userData.square = move.to;
            this.scene.add(promoted);
            this.pieceMeshes.set(move.to, promoted);
            this.animManager.spawnShockwave(endPos, moverColorHex, 2.1, 0.55);
          }
          if (onComplete) onComplete();
        },
      });
      return;
    }

    // Fast capture fallback when Capture Duel Animation is toggled OFF
    if (hasVictim) {
      const victim = this.pieceMeshes.get(capturedSquare);
      const victimColorHex =
        this.customColors[victim.userData.color] ?? theme[victim.userData.color].hex;
      const victimPos = victim.position.clone();
      this.scene.remove(victim);
      this.pieceMeshes.delete(capturedSquare);
      this.animManager.spawnImpactSparks(victimPos, moverColorHex);
      this.animManager.spawnDerezExplosion(victimPos, victimColorHex);
      this.triggerShake(0.2);
      if (sfxCallbacks.onImpact) sfxCallbacks.onImpact();
    }

    // Standard non-capture move
    this.pieceMeshes.delete(move.from);
    this.pieceMeshes.set(move.to, movingPiece);
    movingPiece.userData.square = move.to;

    // Handle castling rook slide simultaneously
    if (move.flags && (move.flags.includes('k') || move.flags.includes('q'))) {
      const rank = move.color === 'w' ? '1' : '8';
      const rookFrom = move.flags.includes('k') ? `h${rank}` : `a${rank}`;
      const rookTo = move.flags.includes('k') ? `f${rank}` : `d${rank}`;
      const rookMesh = this.pieceMeshes.get(rookFrom);
      if (rookMesh) {
        this.pieceMeshes.delete(rookFrom);
        this.pieceMeshes.set(rookTo, rookMesh);
        rookMesh.userData.square = rookTo;
        this.animManager.animatePieceMove(
          rookMesh,
          rookMesh.position.clone(),
          squareToWorld(rookTo),
          { duration: 0.52, isKnight: false, colorHex: moverColorHex }
        );
      }
    }

    this.animManager.animatePieceMove(movingPiece, startPos, endPos, {
      duration: move.piece === 'n' ? 0.54 : 0.44,
      isKnight: move.piece === 'n',
      colorHex: moverColorHex,
      onComplete: () => {
        // Handle pawn promotion visual swap
        if (move.promotion) {
          this.scene.remove(movingPiece);
          const promoted = this.pieceFactory.createPiece(move.promotion, move.color);
          promoted.position.copy(endPos);
          promoted.userData.square = move.to;
          this.scene.add(promoted);
          this.pieceMeshes.set(move.to, promoted);
          this.animManager.spawnShockwave(endPos, moverColorHex, 2.1, 0.55);
        }
        if (onComplete) onComplete();
      },
    });
  }

  /**
   * Show selection & legal move holographic markers on the board
   */
  showMoveHighlights(selectedSquare, legalMoves) {
    this.clearHighlights();
    if (!selectedSquare) return;

    const theme = COLOR_THEMES[this.themeKey];
    const selPos = squareToWorld(selectedSquare);

    // Selected tile bright glowing frame
    const selGeo = new THREE.RingGeometry(TILE_SIZE * 0.38, TILE_SIZE * 0.48, 4);
    const selMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const selRing = new THREE.Mesh(selGeo, selMat);
    selRing.rotation.x = -Math.PI / 2;
    selRing.rotation.z = Math.PI / 4;
    selRing.position.set(selPos.x, 0.03, selPos.z);
    this.highlightGroup.add(selRing);

    for (const move of legalMoves) {
      const pos = squareToWorld(move.to);
      const isCapture = Boolean(move.captured);

      if (isCapture) {
        // Pulsing crimson/amber capture reticle
        const capGeo = new THREE.RingGeometry(0.32, 0.44, 24);
        const capMat = new THREE.MeshBasicMaterial({
          color: 0xff1e56,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
          toneMapped: false,
        });
        const capRing = new THREE.Mesh(capGeo, capMat);
        capRing.rotation.x = -Math.PI / 2;
        capRing.position.set(pos.x, 0.035, pos.z);
        capRing.userData.pulse = true;
        this.highlightGroup.add(capRing);
      } else {
        // Floating neon holographic move dot + ring
        const dotGeo = new THREE.CircleGeometry(0.14, 20);
        const dotMat = new THREE.MeshBasicMaterial({
          color: theme.w.hex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          toneMapped: false,
        });
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(pos.x, 0.032, pos.z);

        const outerGeo = new THREE.RingGeometry(0.22, 0.27, 24);
        const outerMat = new THREE.MeshBasicMaterial({
          color: theme.w.hex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.6,
          toneMapped: false,
        });
        const outer = new THREE.Mesh(outerGeo, outerMat);
        outer.rotation.x = -Math.PI / 2;
        outer.position.set(pos.x, 0.032, pos.z);
        outer.userData.pulse = true;

        this.highlightGroup.add(dot, outer);
      }
    }
  }

  clearHighlights() {
    while (this.highlightGroup.children.length > 0) {
      const child = this.highlightGroup.children[0];
      child.geometry?.dispose();
      child.material?.dispose();
      this.highlightGroup.remove(child);
    }
  }

  setLastMoveHighlight(from, to, colorSide) {
    while (this.lastMoveGroup.children.length > 0) {
      const child = this.lastMoveGroup.children[0];
      child.geometry?.dispose();
      child.material?.dispose();
      this.lastMoveGroup.remove(child);
    }
    if (!from || !to) return;

    const hex = COLOR_THEMES[this.themeKey][colorSide].hex;
    for (const sq of [from, to]) {
      const pos = squareToWorld(sq);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(TILE_SIZE - 0.1, TILE_SIZE - 0.1),
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(pos.x, 0.014, pos.z);
      this.lastMoveGroup.add(plane);
    }
  }

  setCheckSquare(square) {
    if (this.checkBeacon) {
      this.scene.remove(this.checkBeacon);
      this.checkBeacon.geometry.dispose();
      this.checkBeacon.material.dispose();
      this.checkBeacon = null;
    }
    if (!square) return;

    const pos = squareToWorld(square);
    const geo = new THREE.RingGeometry(0.36, 0.52, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff0033,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    this.checkBeacon = new THREE.Mesh(geo, mat);
    this.checkBeacon.rotation.x = -Math.PI / 2;
    this.checkBeacon.position.set(pos.x, 0.04, pos.z);
    this.scene.add(this.checkBeacon);
    this.animManager.spawnShockwave(pos, 0xff0033, 2.2, 0.6);
    this.triggerShake(0.14);
  }

  setTheme(themeKey) {
    if (!COLOR_THEMES[themeKey]) return;
    this.themeKey = themeKey;
    this.customColors = { w: null, b: null };
    const theme = COLOR_THEMES[themeKey];
    this.pieceFactory.setTheme(themeKey);

    this.whiteSideLight.color.setHex(theme.w.hex);
    this.blackSideLight.color.setHex(theme.b.hex);

    for (const item of this.themeAccentMaterials) {
      item.mat.color.setHex(theme[item.side].hex);
    }
  }

  setCustomTeamColor(side, hexNum) {
    this.customColors[side] = hexNum;
    this.pieceFactory.setCustomTeamColor(side, hexNum);
    if (side === 'w') this.whiteSideLight.color.setHex(hexNum);
    if (side === 'b') this.blackSideLight.color.setHex(hexNum);
    for (const item of this.themeAccentMaterials) {
      if (item.side === side) item.mat.color.setHex(hexNum);
    }
  }

  applyVfxSettings(cfg = {}) {
    if (cfg.bloom !== undefined) {
      this.baseBloomStrength = cfg.bloom;
      this.bloomPass.strength = cfg.bloom;
    }
    if (cfg.pieceGlow !== undefined) {
      this.pieceFactory.setPieceGlow(cfg.pieceGlow);
    }
    if (cfg.sparks !== undefined || cfg.duelSpeed !== undefined) {
      this.animManager.setVfxOptions({
        sparkMultiplier: cfg.sparks !== undefined ? cfg.sparks / 100 : undefined,
        duelSpeed: cfg.duelSpeed,
      });
    }
    if (cfg.duelEnabled !== undefined) this.vfxSettings.duelEnabled = cfg.duelEnabled;
    if (cfg.duelCamera !== undefined) this.vfxSettings.duelCamera = cfg.duelCamera;
    if (cfg.shakeEnabled !== undefined) this.vfxSettings.shakeEnabled = cfg.shakeEnabled;
    if (cfg.dustEnabled !== undefined && this.dataDust) {
      this.dataDust.visible = cfg.dustEnabled;
    }
  }

  setCameraPreset(preset) {
    const presets = {
      arena: { pos: new THREE.Vector3(0, 10.2, 11.0), target: new THREE.Vector3(0, 0.2, 0) },
      black: { pos: new THREE.Vector3(0, 10.2, -11.0), target: new THREE.Vector3(0, 0.2, 0) },
      top: { pos: new THREE.Vector3(0, 15.2, 0.01), target: new THREE.Vector3(0, 0, 0) },
      cinematic: { pos: new THREE.Vector3(9.5, 5.2, 9.5), target: new THREE.Vector3(0, 0.4, 0) },
    };
    const p = presets[preset] || presets.arena;
    this.cameraLerp = {
      startPos: this.camera.position.clone(),
      endPos: p.pos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: p.target.clone(),
      elapsed: 0,
      duration: 0.75,
    };
  }

  setTempBloomBoost(boost) {
    if (boost <= 0) {
      this.bloomPass.strength = this.baseBloomStrength;
      this.bloomPass.threshold = 0.65;
    } else {
      this.bloomPass.strength = Math.min(1.4, this.baseBloomStrength + boost * 0.62);
      this.bloomPass.threshold = Math.max(0.28, 0.65 - boost * 0.25);
    }
  }

  triggerShake(intensity = 0.15) {
    if (!this.vfxSettings.shakeEnabled) return;
    this.shakeAmount = Math.max(this.shakeAmount, intensity);
  }

  _getIntersectedSquare(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // Check pieces first so clicking the upper body of a piece selects its square cleanly
    const pieceList = Array.from(this.pieceMeshes.values());
    const pieceHits = this.raycaster.intersectObjects(pieceList, true);
    if (pieceHits.length > 0) {
      let obj = pieceHits[0].object;
      while (obj && !obj.userData.square) {
        obj = obj.parent;
      }
      if (obj && obj.userData.square) return obj.userData.square;
    }

    const tileList = Array.from(this.tileMeshes.values());
    const tileHits = this.raycaster.intersectObjects(tileList, false);
    if (tileHits.length > 0) {
      return tileHits[0].object.userData.square;
    }
    return null;
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onPointerMove = (e) => {
      const sq = this._getIntersectedSquare(e.clientX, e.clientY);
      if (sq !== this.hoveredSquare) {
        this.hoveredSquare = sq;
        if (sq) {
          const pos = squareToWorld(sq);
          this.hoverMesh.position.set(pos.x, 0.025, pos.z);
          this.hoverMesh.visible = true;
          dom.style.cursor = 'pointer';
        } else {
          this.hoverMesh.visible = false;
          dom.style.cursor = 'grab';
        }
        if (this.callbacks.onSquareHover) this.callbacks.onSquareHover(sq);
      }
    };

    this._onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    this._onPointerUp = (e) => {
      if (e.button !== 0) return;
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      // Ignore orbit drag gestures
      if (Math.hypot(dx, dy) > 6) return;

      const sq = this._getIntersectedSquare(e.clientX, e.clientY);
      if (sq && this.callbacks.onSquareClick) {
        this.callbacks.onSquareClick(sq);
      }
    };

    this._onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
    };

    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('resize', this._onResize);
  }

  _animate() {
    this._rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    // Smooth camera preset transition
    if (this.cameraLerp) {
      this.cameraLerp.elapsed += dt;
      const t = Math.min(1, this.cameraLerp.elapsed / this.cameraLerp.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.cameraLerp.startPos, this.cameraLerp.endPos, ease);
      this.controls.target.lerpVectors(this.cameraLerp.startTarget, this.cameraLerp.endTarget, ease);
      if (t >= 1) this.cameraLerp = null;
    } else if (this.duelOrbit && this.duelOrbit.active) {
      // Dynamic Tron cinema orbit sweep during the clash
      this.duelOrbit.angle += dt * this.duelOrbit.speed;
      this.camera.position.set(
        this.duelOrbit.center.x + Math.cos(this.duelOrbit.angle) * this.duelOrbit.radius,
        this.duelOrbit.center.y + this.duelOrbit.height,
        this.duelOrbit.center.z + Math.sin(this.duelOrbit.angle) * this.duelOrbit.radius
      );
      this.camera.lookAt(this.duelOrbit.center);
    }

    this.controls.update();

    // Subtle camera shake on capture/check
    if (this.shakeAmount > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount *= 0.86;
    }

    // Pulse move highlights & check beacon
    for (const child of this.highlightGroup.children) {
      if (child.userData.pulse) {
        const s = 1 + Math.sin(elapsed * 5.2) * 0.1;
        child.scale.set(s, s, 1);
      }
    }
    if (this.checkBeacon) {
      const s = 1 + Math.sin(elapsed * 8.5) * 0.14;
      this.checkBeacon.scale.set(s, s, 1);
    }

    // Animate ambient arena elements
    if (this.dataDust) {
      const posAttr = this.dataDust.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + dt * 0.35;
        if (y > 14) y = 0.2;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
      this.dataDust.rotation.y = elapsed * 0.02;
    }

    for (const pr of this.pylonRings) {
      pr.ring.position.y = pr.baseY + Math.sin(elapsed * 1.4 + pr.phase) * 0.6;
    }

    // Update piece animations, trails, shockwaves, and derez explosions
    this.animManager.update(dt, elapsed, this.pieceMeshes);

    this.composer.render();
  }
}
