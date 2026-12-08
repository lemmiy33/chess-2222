import * as THREE from 'three';

function createMaterials(colorHex, darkHex) {
  const armorMat = new THREE.MeshStandardMaterial({
    color: darkHex,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.07,
    metalness: 0.9,
    roughness: 0.2,
    flatShading: true, // sharp sci-fi faceted highlights!
  });

  const darkUnderMat = new THREE.MeshStandardMaterial({
    color: 0x050912,
    metalness: 0.75,
    roughness: 0.35,
  });

  const neonMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 1.35,
    metalness: 0.15,
    roughness: 0.15,
    toneMapped: false,
  });

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 2.1,
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    color: darkHex,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.2,
    metalness: 0.45,
    roughness: 0.4,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });

  return { armorMat, darkUnderMat, neonMat, bladeMat, cloakMat };
}

function createExtrudedShape(points, depth, bevel = 0.025) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function addSlashArc(root, colorHex, y = 0.98, radiusInner = 0.68, radiusOuter = 1.48) {
  const slashGeo = new THREE.RingGeometry(
    radiusInner,
    radiusOuter,
    32,
    1,
    -Math.PI * 0.48,
    Math.PI * 0.96
  );
  const slashMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.position.set(0, y, 0.5);
  slashArc.rotation.x = Math.PI / 2 - 0.35;
  slashArc.visible = false;
  root.add(slashArc);
  return slashArc;
}

/**
 * Sculpted aerodynamic Tron helmet (sleek faceted dome + sharp chin guard + curved wrap visor)
 */
function buildSculptedHelmet(mats, narrow = false) {
  const head = new THREE.Group();
  const sx = narrow ? 0.88 : 1.0;

  // Sleek faceted aerodynamic skull shell
  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.145, 1), mats.armorMat);
  cranium.scale.set(0.86 * sx, 1.05, 1.08);
  cranium.position.y = 0.14;
  cranium.castShadow = true;
  head.add(cranium);

  // Sharp angled jaw / chin-guard wedge
  const jawGeo = createExtrudedShape(
    [
      [-0.095 * sx, 0.08],
      [0.095 * sx, 0.08],
      [0.055 * sx, -0.04],
      [0, -0.07],
      [-0.055 * sx, -0.04],
    ],
    0.16,
    0.015
  );
  const jaw = new THREE.Mesh(jawGeo, mats.armorMat);
  jaw.position.set(0, 0.06, 0.045);
  head.add(jaw);

  // Curved wrap-around glowing Tron visor
  const visorGeo = new THREE.CylinderGeometry(
    0.132 * sx,
    0.125 * sx,
    0.052,
    16,
    1,
    true,
    -Math.PI * 0.36,
    Math.PI * 0.72
  );
  const visor = new THREE.Mesh(visorGeo, mats.neonMat);
  visor.position.set(0, 0.145, 0.02);
  head.add(visor);

  return head;
}

/**
 * Tapered, articulated humanoid arm with shoulder orb, bicep, glowing elbow ring, and gauntleted forearm
 */
function buildSculptedArm(side, mats, thick = 1.0) {
  const arm = new THREE.Group();

  // Shoulder ball joint
  const shoulder = new THREE.Mesh(new THREE.OctahedronGeometry(0.075 * thick, 1), mats.darkUnderMat);
  arm.add(shoulder);

  // Upper arm tapered cylinder
  const upper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068 * thick, 0.054 * thick, 0.24, 8),
    mats.armorMat
  );
  upper.position.y = -0.12;
  upper.castShadow = true;
  arm.add(upper);

  // Glowing elbow energy ring
  const elbowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.056 * thick, 0.012, 8, 16),
    mats.neonMat
  );
  elbowRing.rotation.x = Math.PI / 2;
  elbowRing.position.y = -0.24;
  arm.add(elbowRing);

  // Sleek tapered armored gauntlet forearm
  const forearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062 * thick, 0.045 * thick, 0.23, 8),
    mats.armorMat
  );
  forearm.position.set(0, -0.35, 0.02);
  forearm.rotation.x = -0.14;
  forearm.castShadow = true;
  arm.add(forearm);

  // Sharp neon gauntlet fin along outer edge
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.22, 4), mats.neonMat);
  fin.position.set(side * 0.06 * thick, -0.35, 0.02);
  fin.rotation.z = side * -0.15;
  arm.add(fin);

  return arm;
}

/**
 * Tapered, articulated humanoid leg with thigh, sharp knee guard, tapered greave, and angled cyber boot
 */
function buildSculptedLeg(side, mats, thick = 1.0) {
  const leg = new THREE.Group();

  // Tapered armored thigh
  const thigh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088 * thick, 0.064 * thick, 0.32, 8),
    mats.armorMat
  );
  thigh.position.y = -0.16;
  thigh.castShadow = true;
  leg.add(thigh);

  // Sharp angled knee guard + neon trim
  const knee = new THREE.Mesh(new THREE.ConeGeometry(0.062 * thick, 0.12, 4), mats.armorMat);
  knee.rotation.x = Math.PI / 2;
  knee.position.set(0, -0.32, 0.065);
  leg.add(knee);

  const kneeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.064 * thick, 0.012, 8, 16),
    mats.neonMat
  );
  kneeRing.rotation.x = Math.PI / 2;
  kneeRing.position.y = -0.32;
  leg.add(kneeRing);

  // Tapered shin greave
  const shin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068 * thick, 0.048 * thick, 0.31, 8),
    mats.armorMat
  );
  shin.position.y = -0.48;
  shin.castShadow = true;
  leg.add(shin);

  // Sharp neon shin blade strip
  const shinStrip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.26, 0.03), mats.neonMat);
  shinStrip.position.set(0, -0.48, 0.062 * thick);
  leg.add(shinStrip);

  // Sleek angled cyber boot wedge
  const bootGeo = createExtrudedShape(
    [
      [-0.06, 0.04],
      [0.09, 0.04],
      [0.14, -0.04],
      [-0.08, -0.04],
    ],
    0.11 * thick,
    0.015
  );
  const boot = new THREE.Mesh(bootGeo, mats.armorMat);
  boot.rotation.y = Math.PI / 2;
  boot.position.set(0, -0.64, 0.04);
  leg.add(boot);

  return leg;
}

/**
 * Sculpted humanoid battle characters for Pawn, Rook, Bishop, Queen, King
 */
function buildHumanoidCharacter(pieceType, colorHex, darkHex) {
  const root = new THREE.Group();
  const mats = createMaterials(colorHex, darkHex);
  const { armorMat, darkUnderMat, neonMat, bladeMat, cloakMat } = mats;

  const isKing = pieceType === 'k';
  const isQueen = pieceType === 'q';
  const isRook = pieceType === 'r';
  const isBishop = pieceType === 'b';

  const scale = isKing ? 1.18 : isQueen ? 1.12 : isRook ? 1.14 : isBishop ? 1.06 : 0.98;
  const thick = isRook ? 1.24 : isKing ? 1.1 : isQueen ? 0.86 : 1.0;
  const shoulderX = isRook ? 0.34 : isKing ? 0.31 : isQueen ? 0.24 : 0.27;

  const body = new THREE.Group();
  body.position.y = 0.72 * scale;
  body.scale.setScalar(scale);
  root.add(body);

  // Sleek waist & armored tassets / battle-skirt
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * thick, 0.16 * thick, 0.16, 8),
    darkUnderMat
  );
  body.add(pelvis);

  const beltRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.155 * thick, 0.016, 8, 20),
    neonMat
  );
  beltRing.rotation.x = Math.PI / 2;
  beltRing.position.y = 0.06;
  body.add(beltRing);

  if (isQueen || isBishop) {
    // Flowing faceted cyber battle-robe
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.35, 0.66, 10, 1, true),
      cloakMat
    );
    skirt.position.y = -0.34;
    body.add(skirt);

    const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.016, 8, 24), neonMat);
    hemRing.rotation.x = Math.PI / 2;
    hemRing.position.y = -0.66;
    body.add(hemRing);
  }

  // Sculpted V-Tapered Armored Torso
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  body.add(torso);

  // Tapered athletic torso core (broad chest -> slim waist)
  const coreMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * thick, 0.135 * thick, 0.46, 8),
    armorMat
  );
  coreMesh.scale.set(1.12, 1, 0.72);
  coreMesh.position.y = 0.24;
  coreMesh.castShadow = true;
  torso.add(coreMesh);

  // Sharp beveled V-shaped cyber chest plate
  const chestPlateGeo = createExtrudedShape(
    [
      [-0.22 * thick, 0.2],
      [0.22 * thick, 0.2],
      [0.16 * thick, -0.04],
      [0, -0.18],
      [-0.16 * thick, -0.04],
    ],
    0.07,
    0.02
  );
  const chestPlate = new THREE.Mesh(chestPlateGeo, armorMat);
  chestPlate.position.set(0, 0.28, 0.11);
  torso.add(chestPlate);

  // Glowing Tron V-Chevron light circuit on chest
  for (const dir of [-1, 1]) {
    const chev = new THREE.Mesh(new THREE.BoxGeometry(0.17 * thick, 0.028, 0.025), neonMat);
    chev.position.set(dir * 0.075 * thick, 0.32, 0.165);
    chev.rotation.z = dir * 0.48;
    torso.add(chev);
  }

  // Back Identity Disc (Pawn) OR Swept Tapered Royal Energy Cape (King / Queen / Bishop)
  let cape = null;
  if (isKing || isQueen || isBishop) {
    cape = new THREE.Group();
    cape.position.set(0, 0.45, -0.13);

    const capeShape = new THREE.Shape();
    const topW = isKing ? 0.24 : 0.2;
    const botW = isKing ? 0.42 : 0.34;
    const len = isKing ? 1.02 : 0.92;
    capeShape.moveTo(-topW, 0);
    capeShape.lineTo(topW, 0);
    capeShape.lineTo(botW, -len);
    capeShape.lineTo(0, -len - 0.12); // sharp swallowtail point!
    capeShape.lineTo(-botW, -len);
    capeShape.closePath();

    const capeMesh = new THREE.Mesh(new THREE.ShapeGeometry(capeShape), cloakMat);
    capeMesh.rotation.x = 0.16;
    cape.add(capeMesh);
    torso.add(cape);
  } else {
    const backDisc = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 10, 24), neonMat);
    backDisc.position.set(0, 0.28, -0.16);
    torso.add(backDisc);
  }

  // Razor-Angled Swept Shoulder Pauldrons
  const pauldronGeo = createExtrudedShape(
    [
      [-0.12, 0.06],
      [0.06, 0.1],
      [0.16, -0.04],
      [0.04, -0.08],
      [-0.1, -0.04],
    ],
    0.18,
    0.02
  );
  for (const dir of [-1, 1]) {
    const pad = new THREE.Mesh(pauldronGeo, armorMat);
    pad.scale.set(dir * (isRook ? 1.25 : 1.0), isRook ? 1.2 : 1.0, 1.0);
    pad.position.set(dir * shoulderX, 0.44, 0);
    pad.rotation.z = dir * -0.18;
    torso.add(pad);

    const padBlade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.028), neonMat);
    padBlade.position.set(dir * (shoulderX + 0.02), 0.5, 0.09);
    padBlade.rotation.z = dir * -0.35;
    torso.add(padBlade);
  }

  // Sculpted Helmet + Role-Specific Crown
  const head = buildSculptedHelmet(mats, isQueen);
  head.position.y = 0.52;
  torso.add(head);

  if (isKing) {
    // Sharp Gothic-Tron Royal Crown + Energy Cross
    const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.02, 8, 24), neonMat);
    crownBand.rotation.x = Math.PI / 2;
    crownBand.position.y = 0.26;
    head.add(crownBand);

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.15, 4), neonMat);
      spike.position.set(Math.cos(a) * 0.125, 0.34, Math.sin(a) * 0.125);
      spike.rotation.z = -Math.cos(a) * 0.18;
      spike.rotation.x = Math.sin(a) * 0.18;
      head.add(spike);
    }
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.036), neonMat);
    crossV.position.y = 0.45;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.036), neonMat);
    crossH.position.y = 0.48;
    head.add(crossV, crossH);
  } else if (isQueen) {
    // Swept 6-Spire Radiant Tiara + Floating Apex Crystal
    const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 8, 24), neonMat);
    tiara.rotation.x = Math.PI / 2;
    tiara.position.y = 0.25;
    head.add(tiara);

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.18, 4), neonMat);
      spire.position.set(Math.cos(a) * 0.11, 0.34, Math.sin(a) * 0.11);
      spire.rotation.z = -Math.cos(a) * 0.25;
      spire.rotation.x = Math.sin(a) * 0.25;
      head.add(spire);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), bladeMat);
    gem.position.y = 0.46;
    head.add(gem);
  } else if (isBishop) {
    // Sculpted Tall Tapered Cyber Mitre
    const mitre = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 6), armorMat);
    mitre.position.y = 0.42;
    head.add(mitre);

    const mitreBand = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 8, 20), neonMat);
    mitreBand.position.y = 0.34;
    mitreBand.rotation.x = Math.PI / 2 + 0.48;
    head.add(mitreBand);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), neonMat);
    finial.position.y = 0.63;
    head.add(finial);
  } else if (isRook) {
    // Angular Fortress Battlement Helm Crest
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.12, 4), armorMat);
      spire.position.set(Math.cos(a) * 0.11, 0.29, Math.sin(a) * 0.11);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.04, 4), neonMat);
      cap.position.set(Math.cos(a) * 0.11, 0.37, Math.sin(a) * 0.11);
      head.add(spire, cap);
    }
  } else {
    // Sleek Swept-Back Recon Fin (Pawn Tron Soldier)
    const finGeo = createExtrudedShape(
      [
        [0, 0],
        [0.18, 0.02],
        [0.08, 0.1],
        [-0.12, 0.08],
      ],
      0.024,
      0.008
    );
    const fin = new THREE.Mesh(finGeo, neonMat);
    fin.rotation.y = Math.PI / 2;
    fin.position.set(0, 0.28, -0.02);
    head.add(fin);
  }

  // Sculpted Arms
  const leftArm = buildSculptedArm(-1, mats, thick);
  leftArm.position.set(-shoulderX, 0.4, 0);
  const rightArm = buildSculptedArm(1, mats, thick);
  rightArm.position.set(shoulderX, 0.4, 0);
  torso.add(leftArm, rightArm);

  // Off-hand Identity Disc / Energy Buckler
  if (!isRook && !isBishop) {
    const disc = new THREE.Mesh(
      new THREE.TorusGeometry(isKing ? 0.16 : 0.13, 0.02, 10, 24),
      neonMat
    );
    disc.position.set(0, -0.46, 0.1);
    disc.rotation.x = Math.PI / 2;
    leftArm.add(disc);
  }

  // Razor-Edged Cyber Weapon in Right Hand
  const weapon = new THREE.Group();
  weapon.position.set(0, -0.46, 0.08);
  weapon.rotation.x = Math.PI / 2;
  rightArm.add(weapon);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.26, 8), armorMat);
  weapon.add(hilt);

  if (isRook) {
    // Beveled Siege War-Axe / Energy Hammer
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.98, 8), armorMat);
    shaft.position.y = 0.49;
    const axeGeo = createExtrudedShape(
      [
        [-0.26, 0.14],
        [0.26, 0.14],
        [0.32, 0],
        [0.24, -0.14],
        [-0.24, -0.14],
        [-0.32, 0],
      ],
      0.06,
      0.018
    );
    const axeHead = new THREE.Mesh(axeGeo, armorMat);
    axeHead.position.y = 0.94;
    const axeEdge = new THREE.Mesh(axeGeo, bladeMat);
    axeEdge.scale.set(1.08, 1.08, 0.38);
    axeEdge.position.y = 0.94;
    weapon.add(shaft, axeHead, axeEdge);
  } else if (isBishop) {
    // Sharp Ceremonial Energy Crosier / Glaive
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.18, 8), armorMat);
    staff.position.y = 0.56;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), bladeMat);
    orb.position.y = 1.22;
    const prongs = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.018, 8, 20, Math.PI * 1.4),
      neonMat
    );
    prongs.position.y = 1.22;
    prongs.rotation.z = Math.PI * 0.8;
    weapon.add(staff, orb, prongs);
  } else {
    // Tapered Razor-Pointed Cyber Blade (Greatsword for King, Sabre for Queen, Baton-Blade for Pawn)
    const len = isKing ? 1.26 : isQueen ? 1.14 : 0.86;
    const bw = isKing ? 0.075 : isQueen ? 0.055 : 0.048;

    const guardGeo = createExtrudedShape(
      [
        [-bw * 2.4, 0.02],
        [0, 0.07],
        [bw * 2.4, 0.02],
        [0, -0.02],
      ],
      0.04,
      0.01
    );
    const guard = new THREE.Mesh(guardGeo, neonMat);
    guard.position.y = 0.14;

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-bw, 0);
    bladeShape.lineTo(bw, 0);
    bladeShape.lineTo(bw * 0.55, len * 0.82);
    bladeShape.lineTo(0, len); // razor point!
    bladeShape.lineTo(-bw * 0.55, len * 0.82);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 1,
    });
    bladeGeo.translate(0, 0.14, -0.007);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    weapon.add(guard, blade);
  }

  // Sculpted Legs
  const leftLeg = buildSculptedLeg(-1, mats, thick);
  leftLeg.position.set(-0.12 * thick, -0.04, 0);
  const rightLeg = buildSculptedLeg(1, mats, thick);
  rightLeg.position.set(0.12 * thick, -0.04, 0);
  body.add(leftLeg, rightLeg);

  const slashArc = addSlashArc(root, colorHex, 0.98 * scale, 0.68, 1.5 * scale);
  const auraLight = new THREE.PointLight(colorHex, 0, 9.5, 1.5);
  auraLight.position.set(0, 1.05 * scale, 0.35);
  root.add(auraLight);

  const hitAura = new THREE.Mesh(
    new THREE.SphereGeometry(0.92 * scale, 16, 12),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  hitAura.position.y = 0.98 * scale;
  hitAura.visible = false;
  root.add(hitAura);

  root.userData = {
    body,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weapon,
    slashArc,
    cape,
    horseLegs: null,
    mats,
    auraLight,
    hitAura,
  };

  return root;
}

/**
 * Knight ('n'): Sculpted Aerodynamic Cyber-Horse + Mounted Tron Cavalier Rider
 */
function buildKnightRider(colorHex, darkHex) {
  const root = new THREE.Group();
  const mats = createMaterials(colorHex, darkHex);
  const { armorMat, darkUnderMat, neonMat, bladeMat, cloakMat } = mats;

  const body = new THREE.Group();
  body.position.y = 0.72;
  root.add(body);

  // --- SCULPTED CYBER HORSE ---
  // Contoured muscular barrel (tapered horizontal cylinder + beveled chest & rump armor)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.86, 10), armorMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.95, 1, 1.05);
  barrel.position.set(0, 0.04, 0);
  barrel.castShadow = true;
  body.add(barrel);

  // Sculpted armored chest prow & hindquarters
  const chestSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), armorMat);
  chestSphere.scale.set(0.92, 1.0, 1.1);
  chestSphere.position.set(0, 0.06, 0.36);
  body.add(chestSphere);

  const rumpSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 1), armorMat);
  rumpSphere.scale.set(0.92, 0.96, 1.15);
  rumpSphere.position.set(0, 0.05, -0.36);
  body.add(rumpSphere);

  // Sleek glowing flank light-cycle energy rails
  for (const dir of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.82, 6), neonMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(dir * 0.21, 0.08, 0);
    body.add(rail);
  }

  // Muscular Tapered Arched Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.175, 0.56, 8), armorMat);
  neck.position.set(0, 0.34, 0.42);
  neck.rotation.x = 0.42;
  neck.castShadow = true;
  body.add(neck);

  // Razor-Sharp Segmented Neon Cyber Mane
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 4), neonMat);
    fin.position.set(0, 0.28 + i * 0.11, 0.26 + i * 0.055);
    fin.rotation.x = -0.6;
    body.add(fin);
  }

  // Sculpted Angular Cyber-Horse Head (extruded sharp equine profile!)
  const headGeo = createExtrudedShape(
    [
      [-0.16, 0.12],
      [0.06, 0.16],
      [0.28, -0.02], // sharp muzzle
      [0.24, -0.1],
      [0.02, -0.08],
      [-0.14, -0.02],
    ],
    0.16,
    0.022
  );
  const horseHead = new THREE.Mesh(headGeo, armorMat);
  horseHead.rotation.y = -Math.PI / 2;
  horseHead.position.set(0, 0.58, 0.62);
  horseHead.castShadow = true;
  body.add(horseHead);

  // Glowing equine optic visor & swept cyber ears
  const horseVisor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.04, 0.14), neonMat);
  horseVisor.position.set(0, 0.62, 0.64);
  horseVisor.rotation.x = 0.28;
  body.add(horseVisor);

  for (const dir of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 4), neonMat);
    ear.position.set(dir * 0.065, 0.74, 0.49);
    ear.rotation.x = -0.25;
    body.add(ear);
  }

  // Sweeping Neon Energy Tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.52, 5), neonMat);
  tail.position.set(0, -0.06, -0.58);
  tail.rotation.x = -2.55;
  body.add(tail);

  // 4 Articulated Tapered Cyber-Horse Legs with Glowing Fetlock Rings
  const makeHorseLeg = (x, z) => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.08, z);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.34, 8), armorMat);
    upper.position.y = -0.17;
    upper.castShadow = true;
    leg.add(upper);

    const joint = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 1), darkUnderMat);
    joint.position.y = -0.34;
    leg.add(joint);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.036, 0.28, 8), armorMat);
    lower.position.y = -0.48;
    leg.add(lower);

    const fetlock = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 8, 16), neonMat);
    fetlock.rotation.x = Math.PI / 2;
    fetlock.position.y = -0.58;
    leg.add(fetlock);

    const hoof = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.09, 6), armorMat);
    hoof.position.y = -0.62;
    leg.add(hoof);

    body.add(leg);
    return leg;
  };

  const horseLegs = [
    makeHorseLeg(-0.15, 0.35),
    makeHorseLeg(0.15, 0.35),
    makeHorseLeg(-0.15, -0.35),
    makeHorseLeg(0.15, -0.35),
  ];

  // --- MOUNTED SCULPTED TRON CAVALIER RIDER ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.24, -0.04);
  body.add(torso);

  const riderCore = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.11, 0.38, 8), armorMat);
  riderCore.scale.set(1.1, 1, 0.72);
  riderCore.position.y = 0.2;
  riderCore.castShadow = true;
  torso.add(riderCore);

  for (const dir of [-1, 1]) {
    const chev = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.022), neonMat);
    chev.position.set(dir * 0.06, 0.26, 0.125);
    chev.rotation.z = dir * 0.45;
    torso.add(chev);
  }

  // Swept Cavalier Cape
  const cape = new THREE.Group();
  cape.position.set(0, 0.38, -0.11);
  const capeShape = new THREE.Shape();
  capeShape.moveTo(-0.16, 0);
  capeShape.lineTo(0.16, 0);
  capeShape.lineTo(0.28, -0.68);
  capeShape.lineTo(0, -0.78);
  capeShape.lineTo(-0.28, -0.68);
  capeShape.closePath();
  const capeMesh = new THREE.Mesh(new THREE.ShapeGeometry(capeShape), cloakMat);
  capeMesh.rotation.x = 0.34;
  cape.add(capeMesh);
  torso.add(cape);

  // Sculpted Rider Helmet with Swept Razor Plume
  const head = buildSculptedHelmet(mats, true);
  head.scale.setScalar(0.86);
  head.position.y = 0.41;
  torso.add(head);

  const plumeGeo = createExtrudedShape(
    [
      [0, 0],
      [0.18, 0.02],
      [0.12, 0.14],
      [-0.14, 0.12],
    ],
    0.02,
    0.008
  );
  const plume = new THREE.Mesh(plumeGeo, neonMat);
  plume.rotation.y = Math.PI / 2;
  plume.position.set(0, 0.28, -0.04);
  head.add(plume);

  // Sculpted Rider Arms
  const leftArm = buildSculptedArm(-1, mats, 0.82);
  leftArm.position.set(-0.22, 0.34, 0);
  const rightArm = buildSculptedArm(1, mats, 0.82);
  rightArm.position.set(0.22, 0.34, 0);
  torso.add(leftArm, rightArm);

  // Razor-Tipped Cavalier Light-Lance
  const weapon = new THREE.Group();
  weapon.position.set(0, -0.38, 0.08);
  weapon.rotation.x = Math.PI / 2;
  rightArm.add(weapon);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.24, 8), armorMat);
  const coneGuard = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.2, 6), neonMat);
  coneGuard.position.y = 0.18;
  const lance = new THREE.Mesh(new THREE.ConeGeometry(0.052, 1.32, 6), bladeMat);
  lance.position.y = 0.9;
  weapon.add(hilt, coneGuard, lance);

  // Rider Legs gripping saddle
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.22, 0.04, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.22, 0.04, 0);
  for (const leg of [leftLeg, rightLeg]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.34, 8), armorMat);
    l.position.y = -0.16;
    leg.add(l);
    torso.add(leg);
  }

  const slashArc = addSlashArc(root, colorHex, 1.18, 0.72, 1.6);
  const auraLight = new THREE.PointLight(colorHex, 0, 10.5, 1.5);
  auraLight.position.set(0, 1.2, 0.45);
  root.add(auraLight);

  const hitAura = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 16, 12),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  hitAura.position.y = 1.05;
  hitAura.visible = false;
  root.add(hitAura);

  root.userData = {
    body,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weapon,
    slashArc,
    cape,
    horseLegs,
    mats,
    auraLight,
    hitAura,
  };

  return root;
}

export function createTronWarrior(pieceType, colorHex, darkHex) {
  if (pieceType === 'n') {
    return buildKnightRider(colorHex, darkHex);
  }
  return buildHumanoidCharacter(pieceType, colorHex, darkHex);
}
