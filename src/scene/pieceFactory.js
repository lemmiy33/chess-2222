import * as THREE from 'three';

export const COLOR_THEMES = {
  tron: {
    name: 'TRON LEGACY',
    w: { hex: 0x00f0ff, css: '#00f0ff', dark: 0x041520, accent: 0x66ffff, label: 'CYAN' },
    b: { hex: 0xff5500, css: '#ff5500', dark: 0x200a03, accent: 0xffaa44, label: 'SOLAR' },
    grid: 0x0088aa,
  },
  cyber: {
    name: 'NEO TOKYO',
    w: { hex: 0x00e5ff, css: '#00e5ff', dark: 0x041422, accent: 0x88ffff, label: 'AZURE' },
    b: { hex: 0xff007f, css: '#ff007f', dark: 0x220416, accent: 0xff66b2, label: 'MAGENTA' },
    grid: 0x5522aa,
  },
  grid: {
    name: 'HYPER GRID',
    w: { hex: 0x00ff99, css: '#00ff99', dark: 0x041e14, accent: 0x88ffcc, label: 'EMERALD' },
    b: { hex: 0xb829ff, css: '#b829ff', dark: 0x180424, accent: 0xdd88ff, label: 'PLASMA' },
    grid: 0x00aa66,
  },
};

export class PieceFactory {
  constructor(themeKey = 'tron') {
    this.themeKey = themeKey;
    this.materials = { w: {}, b: {} };
    this.buildMaterials();
  }

  getTheme() {
    return COLOR_THEMES[this.themeKey] || COLOR_THEMES.tron;
  }

  buildMaterials() {
    const theme = this.getTheme();
    for (const side of ['w', 'b']) {
      const cfg = theme[side];
      // Obsidian dark metallic body with subtle team-colored rim sheen
      this.materials[side].body = new THREE.MeshStandardMaterial({
        color: cfg.dark,
        emissive: new THREE.Color(cfg.hex),
        emissiveIntensity: 0.06,
        metalness: 0.85,
        roughness: 0.22,
      });

      // Crisp neon emissive strips / rings / cores (controlled bloom)
      this.materials[side].neon = new THREE.MeshStandardMaterial({
        color: cfg.hex,
        emissive: new THREE.Color(cfg.hex),
        emissiveIntensity: 1.05,
        metalness: 0.15,
        roughness: 0.18,
      });

      // Translucent cyber glass / energy crystal
      this.materials[side].crystal = new THREE.MeshPhysicalMaterial({
        color: cfg.hex,
        emissive: new THREE.Color(cfg.hex),
        emissiveIntensity: 0.35,
        metalness: 0.12,
        roughness: 0.08,
        transmission: 0.45,
        transparent: true,
        opacity: 0.85,
      });
    }
  }

  setTheme(themeKey) {
    if (!COLOR_THEMES[themeKey]) return;
    this.themeKey = themeKey;
    const theme = this.getTheme();
    for (const side of ['w', 'b']) {
      this.setCustomTeamColor(side, theme[side].hex, theme[side].dark);
    }
  }

  setCustomTeamColor(side, hex, darkHex = null) {
    const mats = this.materials[side];
    if (!mats) return;
    if (darkHex !== null) {
      mats.body.color.setHex(darkHex);
    }
    mats.body.emissive.setHex(hex);
    mats.neon.color.setHex(hex);
    mats.neon.emissive.setHex(hex);
    mats.crystal.color.setHex(hex);
    mats.crystal.emissive.setHex(hex);
  }

  setPieceGlow(neonIntensity) {
    const clamped = Math.max(0.1, Number(neonIntensity) || 1.05);
    for (const side of ['w', 'b']) {
      this.materials[side].neon.emissiveIntensity = clamped;
      this.materials[side].crystal.emissiveIntensity = clamped * 0.33;
      this.materials[side].body.emissiveIntensity = Math.min(0.16, clamped * 0.06);
    }
  }

  createPiece(type, color) {
    const group = new THREE.Group();
    const mats = this.materials[color];

    // Shared sleek hexagonal/circular neon base disc
    const baseFoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.4, 0.1, 24),
      mats.body
    );
    baseFoot.position.y = 0.05;
    baseFoot.castShadow = true;
    baseFoot.receiveShadow = true;
    group.add(baseFoot);

    // Base glowing neon identity ring (Tron identity disc vibe!)
    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.37, 0.022, 12, 32),
      mats.neon
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.09;
    group.add(baseRing);

    let floatPart = null;

    switch (type) {
      case 'p':
        floatPart = this._buildPawn(group, mats);
        break;
      case 'r':
        floatPart = this._buildRook(group, mats);
        break;
      case 'n':
        floatPart = this._buildKnight(group, mats, color);
        break;
      case 'b':
        floatPart = this._buildBishop(group, mats);
        break;
      case 'q':
        floatPart = this._buildQueen(group, mats);
        break;
      case 'k':
        floatPart = this._buildKing(group, mats);
        break;
    }

    group.userData = {
      type,
      color,
      floatPart,
      baseY: 0,
      phase: Math.random() * Math.PI * 2,
    };

    return group;
  }

  _addRing(group, y, radius, tube, mat) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, tube, 10, 28),
      mat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
    return ring;
  }

  _buildPawn(group, mats) {
    const pts = [
      new THREE.Vector2(0.0, 0.1),
      new THREE.Vector2(0.3, 0.1),
      new THREE.Vector2(0.24, 0.28),
      new THREE.Vector2(0.14, 0.58),
      new THREE.Vector2(0.2, 0.66),
      new THREE.Vector2(0.12, 0.72),
      new THREE.Vector2(0.0, 0.72),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), mats.body);
    body.castShadow = true;
    group.add(body);

    this._addRing(group, 0.65, 0.19, 0.018, mats.neon);

    // Floating cyber crystal orb head
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), mats.crystal);
    head.position.y = 0.92;
    head.castShadow = true;
    group.add(head);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), mats.neon);
    core.position.y = 0.92;
    group.add(core);

    const floatGroup = new THREE.Group();
    floatGroup.position.y = 0.92;
    head.position.y = 0;
    core.position.y = 0;
    floatGroup.add(head, core);
    group.add(floatGroup);
    return floatGroup;
  }

  _buildRook(group, mats) {
    // Sleek octagonal cyber tower
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.3, 0.85, 8),
      mats.body
    );
    tower.position.y = 0.52;
    tower.castShadow = true;
    group.add(tower);

    // Central glowing vertical energy core visible through crown
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.92, 12),
      mats.neon
    );
    core.position.y = 0.66;
    group.add(core);

    // Crown platform
    const crownBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.24, 0.12, 8),
      mats.body
    );
    crownBase.position.y = 0.98;
    group.add(crownBase);

    this._addRing(group, 0.94, 0.27, 0.02, mats.neon);

    // 4 sharp neon-trimmed battlements
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const merlon = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.22, 0.14),
        mats.body
      );
      merlon.position.set(Math.cos(angle) * 0.21, 1.13, Math.sin(angle) * 0.21);
      merlon.rotation.y = -angle;
      merlon.castShadow = true;
      group.add(merlon);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.145, 0.03, 0.145),
        mats.neon
      );
      trim.position.set(Math.cos(angle) * 0.21, 1.24, Math.sin(angle) * 0.21);
      trim.rotation.y = -angle;
      group.add(trim);
    }

    return null;
  }

  _buildKnight(group, mats, color) {
    // Pedestal collar
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.32, 0.25, 16),
      mats.body
    );
    ped.position.y = 0.22;
    ped.castShadow = true;
    group.add(ped);
    this._addRing(group, 0.32, 0.25, 0.018, mats.neon);

    // Sculpted futuristic angular cyber-knight silhouette
    const shape = new THREE.Shape();
    shape.moveTo(-0.18, 0.0);
    shape.lineTo(0.22, 0.0);
    shape.lineTo(0.16, 0.36);
    shape.lineTo(0.28, 0.56); // chest forward
    shape.lineTo(0.32, 0.66); // snout bottom
    shape.lineTo(0.22, 0.78); // snout tip
    shape.lineTo(0.05, 0.84); // forehead
    shape.lineTo(-0.02, 0.98); // cyber ear tip
    shape.lineTo(-0.14, 0.86); // back of head
    shape.lineTo(-0.26, 0.54); // arched mane
    shape.lineTo(-0.24, 0.22);
    shape.closePath();

    const extrudeSettings = {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.028,
      bevelSegments: 2,
    };

    const headGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    headGeo.center();

    const headMesh = new THREE.Mesh(headGeo, mats.body);
    headMesh.position.y = 0.78;
    headMesh.castShadow = true;

    // Face forward toward the opponent
    const knightHolder = new THREE.Group();
    knightHolder.add(headMesh);

    // Glowing neon visor strip across head
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.25), mats.neon);
    visor.position.set(0.12, 0.98, 0);
    visor.rotation.z = -0.35;
    knightHolder.add(visor);

    // Glowing neon cyber-mane ridge along the back
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.06), mats.neon);
    mane.position.set(-0.21, 0.76, 0);
    mane.rotation.z = -0.22;
    knightHolder.add(mane);

    // Orient knight: white faces -Z (toward rank 8), black faces +Z (toward rank 1)
    knightHolder.rotation.y = color === 'w' ? Math.PI / 2 : -Math.PI / 2;
    group.add(knightHolder);

    return null;
  }

  _buildBishop(group, mats) {
    const pts = [
      new THREE.Vector2(0.0, 0.1),
      new THREE.Vector2(0.32, 0.1),
      new THREE.Vector2(0.24, 0.35),
      new THREE.Vector2(0.15, 0.75),
      new THREE.Vector2(0.23, 0.95),
      new THREE.Vector2(0.18, 1.18),
      new THREE.Vector2(0.06, 1.32),
      new THREE.Vector2(0.0, 1.34),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), mats.body);
    body.castShadow = true;
    group.add(body);

    this._addRing(group, 0.76, 0.18, 0.018, mats.neon);

    // Glowing slanted mitre energy band
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.02, 10, 28),
      mats.neon
    );
    band.position.y = 1.04;
    band.rotation.x = Math.PI / 2 + 0.45;
    group.add(band);

    // Levitating diamond crystal finial
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mats.neon);
    finial.scale.set(0.85, 1.45, 0.85);
    finial.position.y = 1.48;
    group.add(finial);
    return finial;
  }

  _buildQueen(group, mats) {
    const pts = [
      new THREE.Vector2(0.0, 0.1),
      new THREE.Vector2(0.35, 0.1),
      new THREE.Vector2(0.27, 0.35),
      new THREE.Vector2(0.16, 0.82),
      new THREE.Vector2(0.24, 1.02),
      new THREE.Vector2(0.18, 1.18),
      new THREE.Vector2(0.29, 1.38),
      new THREE.Vector2(0.22, 1.42),
      new THREE.Vector2(0.0, 1.38),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mats.body);
    body.castShadow = true;
    group.add(body);

    this._addRing(group, 0.84, 0.19, 0.02, mats.neon);
    this._addRing(group, 1.36, 0.28, 0.022, mats.neon);

    // 6 laser-crown spires
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.045, 0.24, 6),
        mats.neon
      );
      spire.position.set(Math.cos(a) * 0.24, 1.5, Math.sin(a) * 0.24);
      spire.rotation.z = -Math.cos(a) * 0.18;
      spire.rotation.x = Math.sin(a) * 0.18;
      group.add(spire);
    }

    // Floating apex energy crystal
    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), mats.crystal);
    crownGem.position.y = 1.66;
    const innerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), mats.neon);
    innerGem.position.y = 0;
    crownGem.add(innerGem);
    group.add(crownGem);
    return crownGem;
  }

  _buildKing(group, mats) {
    const pts = [
      new THREE.Vector2(0.0, 0.1),
      new THREE.Vector2(0.37, 0.1),
      new THREE.Vector2(0.29, 0.38),
      new THREE.Vector2(0.18, 0.9),
      new THREE.Vector2(0.27, 1.12),
      new THREE.Vector2(0.21, 1.26),
      new THREE.Vector2(0.31, 1.48),
      new THREE.Vector2(0.18, 1.56),
      new THREE.Vector2(0.0, 1.56),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mats.body);
    body.castShadow = true;
    group.add(body);

    this._addRing(group, 0.92, 0.21, 0.022, mats.neon);
    this._addRing(group, 1.46, 0.31, 0.024, mats.neon);

    // Floating neon Energy Cross crown
    const crossGroup = new THREE.Group();
    crossGroup.position.y = 1.8;

    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), mats.neon);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.08), mats.neon);
    hBar.position.y = 0.06;
    crossGroup.add(vBar, hBar);

    group.add(crossGroup);
    return crossGroup;
  }
}
