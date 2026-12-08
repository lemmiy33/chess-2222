import * as THREE from 'three';
import { createTronWarrior } from './tronWarrior.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export class AnimationManager {
  constructor(scene) {
    this.scene = scene;
    this.moveAnims = [];
    this.duels = [];
    this.particles = [];
    this.sparks = [];
    this.flashLights = [];
    this.shockwaves = [];
    this.trails = [];

    this._shardGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this._sparkGeo = new THREE.OctahedronGeometry(0.06, 0);
    this._streakGeo = new THREE.CylinderGeometry(0.012, 0.004, 0.34, 5);
    this._streakGeo.rotateX(Math.PI / 2); // align length with +Z for lookAt(vel)

    this.vfxOptions = {
      sparkMultiplier: 1.0,
      duelSpeed: 1.0,
    };
  }

  _setWarriorGlow(warrior, boost, duel = null) {
    const { mats, auraLight, hitAura } = warrior.userData;
    const b = Math.max(0, boost);
    if (mats) {
      mats.armorMat.emissiveIntensity = 0.08 + b * 0.95;
      mats.neonMat.emissiveIntensity = 1.35 + b * 4.2;
      mats.bladeMat.emissiveIntensity = 2.1 + b * 6.0;
    }
    if (auraLight) {
      auraLight.intensity = b * 42;
    }
    if (hitAura) {
      hitAura.visible = b > 0.35;
      if (hitAura.visible) {
        hitAura.material.opacity = Math.min(0.42, (b - 0.35) * 0.36);
        hitAura.scale.setScalar(0.92 + b * 0.25);
      }
    }
    if (duel && duel.onGlowPulse) {
      duel.onGlowPulse(b);
    }
  }

  setVfxOptions(opts = {}) {
    if (opts.sparkMultiplier !== undefined) {
      this.vfxOptions.sparkMultiplier = Math.max(0, opts.sparkMultiplier);
    }
    if (opts.duelSpeed !== undefined) {
      this.vfxOptions.duelSpeed = Math.max(0.35, opts.duelSpeed);
    }
  }

  /**
   * 4.2-second epic Tron 2-hit combo capture duel:
   * 1) Dual-ring hologram morph into sculpted character (0.00 - 0.80s)
   * 2) High-speed dash + acrobatic leap/gallop (0.80 - 1.55s)
   * 3A) Strike 1: Guard-break horizontal slash + clash sparks + victim stagger (1.55 - 2.08s)
   * 3B) Strike 2: 360° spinning aerial finisher + micro hit-stop + full derez (2.08 - 2.95s)
   * 4) Heroic step onto conquered tile + weapon flourish (2.95 - 3.45s)
   * 5) Reverse hologram morph back into chess piece (3.45 - 4.20s)
   */
  startCaptureDuel({
    attackerMesh,
    victimMesh,
    pieceType,
    startPos,
    targetPos,
    attackerColorHex,
    attackerDarkHex,
    onMorphStart,
    onFirstSlash,
    onFirstHit,
    onFinisherSlash,
    onImpact,
    onGlowPulse,
    onMorphBack,
    onComplete,
  }) {
    const warrior = createTronWarrior(pieceType, attackerColorHex, attackerDarkHex);
    warrior.position.copy(startPos);
    warrior.scale.set(0.01, 0.01, 0.01);

    const dir = new THREE.Vector3().subVectors(targetPos, startPos);
    const dist = dir.length();
    dir.y = 0;
    if (dir.lengthSq() > 0.0001) dir.normalize();
    else dir.set(0, 0, -1);

    const strikeDist = Math.min(0.92, dist * 0.5);
    const strikePos = targetPos.clone().addScaledVector(dir, -strikeDist);
    const yaw = Math.atan2(dir.x, dir.z);
    warrior.rotation.y = yaw;
    this.scene.add(warrior);

    // Dual counter-moving holographic scan rings
    const scanRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.032, 10, 32),
      new THREE.MeshBasicMaterial({
        color: attackerColorHex,
        transparent: true,
        opacity: 0.9,
      })
    );
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.set(startPos.x, 0.1, startPos.z);
    this.scene.add(scanRing);

    const scanRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.02, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.75,
      })
    );
    scanRing2.rotation.x = Math.PI / 2;
    scanRing2.position.set(startPos.x, 1.8, startPos.z);
    this.scene.add(scanRing2);

    this.spawnShockwave(startPos, attackerColorHex, 1.7, 0.52);
    if (onMorphStart) onMorphStart();

    this.duels.push({
      attackerMesh,
      victimMesh,
      warrior,
      scanRing,
      scanRing2,
      startPos: startPos.clone(),
      strikePos,
      targetPos: targetPos.clone(),
      dir,
      yaw,
      attackerColorHex,
      isKnight: pieceType === 'n',
      elapsed: 0,
      hitStopTimer: 0,
      lastTrailTime: 0,
      firstSlashFired: false,
      firstHitFired: false,
      finisherSlashFired: false,
      impactFired: false,
      morphBackFired: false,
      onFirstSlash,
      onFirstHit,
      onFinisherSlash,
      onImpact,
      onGlowPulse,
      onMorphBack,
      onComplete,
    });
  }

  /**
   * Animate a chess piece gliding (or leaping if knight) from startPos to endPos,
   * leaving a Tron light-trail and triggering a landing shockwave.
   */
  animatePieceMove(pieceMesh, startPos, endPos, options = {}) {
    const {
      duration = 0.48,
      isKnight = false,
      colorHex = 0x00f0ff,
      onComplete = null,
    } = options;

    this.moveAnims.push({
      mesh: pieceMesh,
      start: startPos.clone(),
      end: endPos.clone(),
      elapsed: 0,
      duration,
      isKnight,
      colorHex,
      lastTrailTime: 0,
      onComplete,
    });
  }

  /**
   * Spawn a Tron "derez" voxel shatter explosion at a world position.
   */
  spawnDerezExplosion(position, colorHex) {
    const count = Math.round(38 * this.vfxOptions.sparkMultiplier);
    for (let i = 0; i < count; i++) {
      const isSpark = i % 3 === 0;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 1.0,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(isSpark ? this._sparkGeo : this._shardGeo, mat);

      const spread = 0.25;
      mesh.position.set(
        position.x + (Math.random() - 0.5) * spread,
        position.y + 0.25 + Math.random() * 0.9,
        position.z + (Math.random() - 0.5) * spread
      );

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 4.2;
      const vx = Math.cos(angle) * speed;
      const vz = Math.sin(angle) * speed;
      const vy = 2.2 + Math.random() * 4.4;

      const scale = 0.55 + Math.random() * 1.1;
      mesh.scale.setScalar(scale);

      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(vx, vy, vz),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        life: 0,
        maxLife: 0.75 + Math.random() * 0.65,
      });
    }

    // Dual shockwave burst
    this.spawnShockwave(position, colorHex, 2.4, 0.55);
    this.spawnShockwave(position, 0xffffff, 1.3, 0.35);
  }

  /**
   * Epic directional metallic/plasma hit-spark shower + blinding impact flash light!
   */
  spawnImpactSparks(position, colorHex, countBase = 64, flashPeak = 48) {
    const origin = new THREE.Vector3(position.x, position.y + 0.82, position.z);
    const sparkCount = Math.round(countBase * this.vfxOptions.sparkMultiplier);

    for (let i = 0; i < sparkCount; i++) {
      const isHotWhite = i % 3 !== 0;
      const mat = new THREE.MeshBasicMaterial({
        color: isHotWhite ? (i % 2 === 0 ? 0xffffff : 0xfff0cc) : colorHex,
        transparent: true,
        opacity: 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this._streakGeo, mat);
      mesh.position.copy(origin);

      const theta = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * Math.PI * 0.65;
      const speed = 4.8 + Math.random() * 8.4;

      const vel = new THREE.Vector3(
        Math.cos(theta) * Math.cos(elev) * speed,
        Math.sin(elev) * speed + 2.6,
        Math.sin(theta) * Math.cos(elev) * speed
      );

      const stretch = 0.75 + Math.random() * 1.15;
      mesh.scale.set(1, 1, stretch);
      mesh.lookAt(origin.clone().add(vel));

      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vel,
        life: 0,
        maxLife: 0.34 + Math.random() * 0.44,
      });
    }

    // Brief intense impact flash light illuminating the board & armor!
    const flash = new THREE.PointLight(0xffffff, flashPeak, 14, 1.4);
    flash.position.copy(origin);
    this.scene.add(flash);
    this.flashLights.push({
      light: flash,
      elapsed: 0,
      duration: 0.3,
      peak: flashPeak,
    });
  }

  /**
   * Spawn an expanding neon shockwave ring on the board surface.
   */
  spawnShockwave(position, colorHex, maxRadius = 1.35, duration = 0.45) {
    const geo = new THREE.RingGeometry(0.18, 0.27, 36);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(position.x, 0.04, position.z);
    this.scene.add(mesh);

    this.shockwaves.push({
      mesh,
      elapsed: 0,
      duration,
      maxRadius,
    });
  }

  _spawnTrailSegment(pos, colorHex) {
    const geo = new THREE.BoxGeometry(0.18, 0.32, 0.18);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.65,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, Math.max(0.16, pos.y + 0.16), pos.z);
    this.scene.add(mesh);
    this.trails.push({
      mesh,
      elapsed: 0,
      duration: 0.36,
    });
  }

  update(dt, elapsedTime, piecesMap) {
    // 1. Update piece movement animations
    for (let i = this.moveAnims.length - 1; i >= 0; i--) {
      const a = this.moveAnims[i];
      a.elapsed += dt;
      const t = Math.min(1, a.elapsed / a.duration);
      const ease = easeInOutCubic(t);

      const x = THREE.MathUtils.lerp(a.start.x, a.end.x, ease);
      const z = THREE.MathUtils.lerp(a.start.z, a.end.z, ease);
      const arcHeight = a.isKnight ? 1.55 : 0.42;
      const y = Math.sin(t * Math.PI) * arcHeight;

      a.mesh.position.set(x, y, z);

      // Spawn glowing light-trail segments
      if (a.elapsed - a.lastTrailTime > 0.025 && t < 0.92) {
        a.lastTrailTime = a.elapsed;
        this._spawnTrailSegment(a.mesh.position, a.colorHex);
      }

      if (t >= 1) {
        a.mesh.position.copy(a.end);
        this.spawnShockwave(a.end, a.colorHex, 1.15, 0.38);
        if (a.onComplete) a.onComplete();
        this.moveAnims.splice(i, 1);
      }
    }

    // 1b. Update epic 4.2s 2-hit combo capture duels (with micro hit-stop!)
    for (let i = this.duels.length - 1; i >= 0; i--) {
      const d = this.duels[i];

      // Cinema micro hit-stop freeze right on finisher impact!
      if (d.hitStopTimer > 0) {
        d.hitStopTimer -= dt;
        continue;
      }

      d.elapsed += dt * this.vfxOptions.duelSpeed;
      const t = d.elapsed;
      const { body, torso, leftArm, rightArm, leftLeg, rightLeg, slashArc, cape, horseLegs } =
        d.warrior.userData;

      if (t < 0.8) {
        // PHASE 1: Dual-ring hologram morph -> Sculpted Character + Weapon Ready
        const p = t / 0.8;
        const pieceScale = Math.max(0.001, 1 - easeInOutCubic(Math.min(1, p * 1.35)));
        d.attackerMesh.scale.setScalar(pieceScale);
        d.attackerMesh.visible = pieceScale > 0.02;

        const wScale = p < 0.22 ? 0.01 : easeOutBack(Math.min(1, (p - 0.22) / 0.78));
        d.warrior.scale.setScalar(Math.max(0.01, wScale));

        d.scanRing.visible = true;
        d.scanRing.position.set(d.startPos.x, 0.08 + p * 1.9, d.startPos.z);
        d.scanRing.material.opacity = Math.sin(p * Math.PI);

        d.scanRing2.visible = true;
        d.scanRing2.position.set(d.startPos.x, 1.95 - p * 1.85, d.startPos.z);
        d.scanRing2.material.opacity = Math.sin(p * Math.PI) * 0.8;

        rightArm.rotation.x = -0.45 * p;
        leftArm.rotation.x = -0.55 * p;
        this._setWarriorGlow(d.warrior, p * 0.25, d);
      } else if (t < 1.55) {
        // PHASE 2: Explosive dash + aerial vault/gallop with dense Tron light-trails
        d.attackerMesh.visible = false;
        d.scanRing.visible = false;
        d.scanRing2.visible = false;
        d.warrior.scale.setScalar(1);

        const p = (t - 0.8) / 0.75;
        const ease = easeInOutCubic(p);

        d.warrior.position.lerpVectors(d.startPos, d.strikePos, ease);
        const jumpHeight = d.isKnight ? 1.45 : 0.78;
        d.warrior.position.y = Math.sin(p * Math.PI) * jumpHeight;

        const stride = Math.sin(p * Math.PI * 6.0);
        if (horseLegs) {
          horseLegs[0].rotation.x = stride * 0.82;
          horseLegs[1].rotation.x = stride * 0.7 - 0.18;
          horseLegs[2].rotation.x = -stride * 0.82;
          horseLegs[3].rotation.x = -stride * 0.7 + 0.18;
          body.rotation.x = -Math.sin(p * Math.PI) * 0.24;
          rightArm.rotation.x = -0.95 - p * 0.85;
          leftArm.rotation.x = -0.65;
        } else {
          leftLeg.rotation.x = stride * 0.75;
          rightLeg.rotation.x = -stride * 0.75;
          leftArm.rotation.x = -0.6 - stride * 0.4;
          rightArm.rotation.x = -1.1 - p * 0.9;
          torso.rotation.x = 0.28;
          torso.rotation.y = -0.4 * p;
        }
        if (cape) {
          cape.rotation.x = 0.42 + Math.sin(p * Math.PI * 7) * 0.16;
        }

        if (t - d.lastTrailTime > 0.026) {
          d.lastTrailTime = t;
          this._spawnTrailSegment(d.warrior.position, d.attackerColorHex);
        }
        this._setWarriorGlow(d.warrior, 0.25 + p * 0.2, d);
      } else if (t < 2.08) {
        // PHASE 3A: Strike 1 — Fast Guard-Break Horizontal Slash + Sparks + Victim Stagger!
        const p = (t - 1.55) / 0.53;
        d.warrior.position.copy(d.strikePos);
        d.warrior.position.y = 0;

        if (!d.firstSlashFired && p >= 0.18) {
          d.firstSlashFired = true;
          if (d.onFirstSlash) d.onFirstSlash();
        }

        const s = Math.min(1, Math.max(0, (p - 0.15) / 0.55));
        const slashEase = easeInOutCubic(s);
        torso.rotation.y = -0.65 + slashEase * 1.35;
        torso.rotation.x = 0.14;
        rightArm.rotation.x = -1.4 + slashEase * 1.1;
        rightArm.rotation.z = -0.85 + slashEase * 1.65;
        if (cape) cape.rotation.x = 0.3 + slashEase * 0.25;

        // Horizontal sweeping slash ribbon
        slashArc.visible = s > 0.08 && s < 0.95;
        slashArc.scale.setScalar(1.0);
        slashArc.rotation.x = Math.PI / 2 - 0.12;
        slashArc.rotation.z = -1.35 + slashEase * 2.7;
        slashArc.material.opacity = Math.sin(s * Math.PI) * 0.9;

        if (!d.firstHitFired && s >= 0.45) {
          d.firstHitFired = true;
          if (d.onFirstHit) d.onFirstHit();
        }

        // Victim reels back dramatically from Strike 1!
        if (d.firstHitFired && d.victimMesh) {
          const hitP = Math.min(1, (p - 0.4) / 0.6);
          const recoil = Math.sin(hitP * Math.PI) * 0.28;
          d.victimMesh.rotation.z = -d.dir.x * recoil;
          d.victimMesh.rotation.x = d.dir.z * recoil;
        }
        // Surge glow bright on Strike 1 slash & clash!
        this._setWarriorGlow(d.warrior, 0.4 + Math.sin(s * Math.PI) * 0.9, d);
      } else if (t < 2.95) {
        // PHASE 3B: Strike 2 — 360° Spinning Aerial Finisher Execution!
        const p = (t - 2.08) / 0.87;
        d.warrior.position.copy(d.strikePos);

        if (p < 0.5) {
          // Dramatic leap + 360° spin coil (Horse rears sky-high!)
          const w = p / 0.5;
          const easeW = easeInOutCubic(w);
          d.warrior.position.y = Math.sin(w * Math.PI * 0.78) * (d.isKnight ? 0.55 : 0.95);

          if (horseLegs) {
            body.rotation.x = -easeW * 0.56;
            horseLegs[0].rotation.x = -easeW * 1.15;
            horseLegs[1].rotation.x = -easeW * 0.95;
            horseLegs[2].rotation.x = easeW * 0.35;
            horseLegs[3].rotation.x = easeW * 0.35;
          } else {
            // Full 360° heroic combat spin in mid-air!
            d.warrior.rotation.y = d.yaw + easeW * Math.PI * 2;
          }

          torso.rotation.y = -0.55 * easeW;
          torso.rotation.x = -0.22 * easeW;
          rightArm.rotation.x = -1.1 - easeW * 1.75; // raised high overhead!
          rightArm.rotation.z = -0.25 * easeW;
          slashArc.visible = false;
          if (cape) cape.rotation.x = 0.55 * easeW;
          // Power-up glow charge during 360° spin wind-up!
          this._setWarriorGlow(d.warrior, 0.45 + easeW * 0.7, d);
        } else {
          // Explosive Finisher Slam Strike!
          d.warrior.rotation.y = d.yaw;
          if (!d.finisherSlashFired) {
            d.finisherSlashFired = true;
            if (d.onFinisherSlash) d.onFinisherSlash();
          }

          const s = Math.min(1, (p - 0.5) / 0.32);
          const slashEase = easeInOutCubic(s);
          d.warrior.position.y = Math.max(0, (1 - slashEase) * (d.isKnight ? 0.35 : 0.65));

          if (horseLegs) {
            body.rotation.x = -0.56 + slashEase * 0.64;
            horseLegs[0].rotation.x = -1.15 + slashEase * 1.25;
            horseLegs[1].rotation.x = -0.95 + slashEase * 1.05;
          }

          torso.rotation.y = -0.55 + slashEase * 1.35;
          torso.rotation.x = -0.22 + slashEase * 0.6;
          rightArm.rotation.x = -2.85 + slashEase * 3.65;
          rightArm.rotation.z = -0.25 + slashEase * 0.65;
          if (cape) cape.rotation.x = 0.55 + slashEase * 0.3;

          // Huge glowing finisher slash arc!
          slashArc.visible = s > 0.05 && s < 0.96;
          slashArc.scale.setScalar(1.35);
          slashArc.rotation.x = Math.PI / 2 - 0.55;
          slashArc.rotation.z = -1.4 + slashEase * 2.8;
          slashArc.material.opacity = Math.sin(s * Math.PI);

          if (!d.impactFired && s >= 0.44) {
            d.impactFired = true;
            d.hitStopTimer = 0.085; // Crisp 85ms cinema hit-stop freeze!
            if (d.onImpact) d.onImpact();
          }
          // Overdrive plasma glow flare on finisher impact!
          this._setWarriorGlow(d.warrior, 0.85 + Math.sin(s * Math.PI) * 0.85, d);
        }
      } else if (t < 3.45) {
        // PHASE 4: Heroic step onto conquered square & weapon flourish
        slashArc.visible = false;
        d.warrior.rotation.y = d.yaw;
        const p = (t - 2.95) / 0.5;
        const ease = easeInOutCubic(p);

        d.warrior.position.lerpVectors(d.strikePos, d.targetPos, ease);
        d.warrior.position.y = Math.sin(p * Math.PI) * 0.16;
        body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, 0, ease);
        body.position.y = 0.72 * body.scale.y;
        torso.rotation.x = THREE.MathUtils.lerp(0.38, 0, ease);
        torso.rotation.y = THREE.MathUtils.lerp(0.8, 0, ease);
        rightArm.rotation.x = THREE.MathUtils.lerp(0.8, -0.45, ease);
        rightArm.rotation.z = THREE.MathUtils.lerp(0.4, 0.22, ease);
        leftArm.rotation.x = THREE.MathUtils.lerp(-0.55, -0.25, ease);
        if (horseLegs) {
          for (const hl of horseLegs) {
            hl.rotation.x = THREE.MathUtils.lerp(hl.rotation.x, 0, ease);
          }
        } else {
          leftLeg.rotation.x = THREE.MathUtils.lerp(-0.25, 0, ease);
          rightLeg.rotation.x = THREE.MathUtils.lerp(0.3, 0, ease);
        }
        if (cape) cape.rotation.x = THREE.MathUtils.lerp(cape.rotation.x, 0.12, ease);
        // Smooth cool-down from overdrive glow back to crisp stance
        this._setWarriorGlow(d.warrior, (1 - ease) * 0.75, d);
      } else if (t < 4.2) {
        // PHASE 5: Reverse dual-ring hologram morph back into chess piece!
        if (!d.morphBackFired) {
          d.morphBackFired = true;
          d.attackerMesh.position.copy(d.targetPos);
          d.attackerMesh.scale.setScalar(0.01);
          d.attackerMesh.visible = true;
          this.spawnShockwave(d.targetPos, d.attackerColorHex, 1.5, 0.45);
          if (d.onMorphBack) d.onMorphBack();
        }

        const p = (t - 3.45) / 0.75;
        const wScale = Math.max(0.001, 1 - easeInOutCubic(Math.min(1, p * 1.3)));
        d.warrior.scale.setScalar(wScale);
        d.warrior.visible = wScale > 0.02;

        const pieceScale = p < 0.2 ? 0.01 : easeOutBack(Math.min(1, (p - 0.2) / 0.8));
        d.attackerMesh.scale.setScalar(Math.max(0.01, pieceScale));

        d.scanRing.visible = true;
        d.scanRing.position.set(d.targetPos.x, 1.95 - p * 1.85, d.targetPos.z);
        d.scanRing.material.opacity = Math.sin(p * Math.PI);

        d.scanRing2.visible = true;
        d.scanRing2.position.set(d.targetPos.x, 0.1 + p * 1.85, d.targetPos.z);
        d.scanRing2.material.opacity = Math.sin(p * Math.PI) * 0.8;
      } else {
        // Clean up & finish!
        d.attackerMesh.position.copy(d.targetPos);
        d.attackerMesh.scale.setScalar(1);
        d.attackerMesh.visible = true;

        this.scene.remove(d.warrior);
        this.scene.remove(d.scanRing);
        this.scene.remove(d.scanRing2);
        d.scanRing.geometry.dispose();
        d.scanRing.material.dispose();
        d.scanRing2.geometry.dispose();
        d.scanRing2.material.dispose();

        const doneCb = d.onComplete;
        this.duels.splice(i, 1);
        if (doneCb) doneCb();
      }
    }

    // 2. Update light-trail segments
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const tr = this.trails[i];
      tr.elapsed += dt;
      const k = 1 - tr.elapsed / tr.duration;
      if (k <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        tr.mesh.material.dispose();
        this.trails.splice(i, 1);
      } else {
        tr.mesh.material.opacity = k * 0.6;
        tr.mesh.scale.set(k, k * 1.15, k);
      }
    }

    // 3. Update derez explosion particles with gravity & floor bounce
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      p.vel.y -= 13.5 * dt; // gravity
      p.mesh.position.addScaledVector(p.vel, dt);

      if (p.mesh.position.y < 0.06) {
        p.mesh.position.y = 0.06;
        p.vel.y = Math.abs(p.vel.y) * 0.45;
        p.vel.x *= 0.8;
        p.vel.z *= 0.8;
      }

      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;

      const remain = 1 - p.life / p.maxLife;
      p.mesh.material.opacity = remain;
      p.mesh.scale.setScalar(Math.max(0.01, remain));
    }

    // 3b. Update velocity-stretched hit sparks with floor ricochet
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this.scene.remove(sp.mesh);
        sp.mesh.material.dispose();
        this.sparks.splice(i, 1);
        continue;
      }

      sp.vel.y -= 16.0 * dt;
      sp.vel.multiplyScalar(0.975); // air drag
      sp.mesh.position.addScaledVector(sp.vel, dt);

      if (sp.mesh.position.y < 0.04) {
        sp.mesh.position.y = 0.04;
        sp.vel.y = Math.abs(sp.vel.y) * 0.52;
        sp.vel.x *= 0.82;
        sp.vel.z *= 0.82;
      }

      // Orient streak dynamically along flight velocity
      sp.mesh.lookAt(sp.mesh.position.clone().add(sp.vel));

      const remain = 1 - sp.life / sp.maxLife;
      sp.mesh.material.opacity = remain;
      sp.mesh.scale.set(remain, remain, Math.max(0.25, sp.vel.length() * 0.14));
    }

    // 3c. Update impact flash lights
    for (let i = this.flashLights.length - 1; i >= 0; i--) {
      const fl = this.flashLights[i];
      fl.elapsed += dt;
      const t = fl.elapsed / fl.duration;
      if (t >= 1) {
        this.scene.remove(fl.light);
        this.flashLights.splice(i, 1);
      } else {
        fl.light.intensity = fl.peak * Math.pow(1 - t, 2);
      }
    }

    // 4. Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.elapsed += dt;
      const t = sw.elapsed / sw.duration;
      if (t >= 1) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const s = 1 + t * (sw.maxRadius / 0.25);
        sw.mesh.scale.set(s, s, 1);
        sw.mesh.material.opacity = (1 - t) * 0.9;
      }
    }

    // 5. Idle levitation for floating energy finials/crystals on pieces
    if (piecesMap) {
      for (const piece of piecesMap.values()) {
        const { floatPart, phase } = piece.userData;
        if (floatPart) {
          if (floatPart.userData.origY === undefined) {
            floatPart.userData.origY = floatPart.position.y;
          }
          floatPart.position.y =
            floatPart.userData.origY + Math.sin(elapsedTime * 2.6 + phase) * 0.045;
          floatPart.rotation.y += dt * 1.1;
        }
      }
    }
  }

  isAnimating() {
    return this.moveAnims.length > 0 || this.duels.length > 0;
  }
}
