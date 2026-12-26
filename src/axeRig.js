import * as THREE from 'three';

/**
 * First-person felling axe rig using the CC0 Poly Haven `wooden_axe_02` base model,
 * upgraded with 5 visually distinct forged tiers (Iron -> Mirror Steel -> Twin-Bit ->
 * Sunforged Gold -> Celestial Relic), dynamic swing speed scaling, and custom slash trails.
 */
export class FirstPersonAxe {
  constructor(camera, axeScene) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    // Inner holder: centers the grip pivot at (0,0,0), handle along +Y, cutting blade along +Z
    this.axeHolder = new THREE.Group();
    this.root.add(this.axeHolder);

    this.baseMeshes = [];
    this.tierOrnaments = new THREE.Group();
    this.axeHolder.add(this.tierOrnaments);

    if (axeScene) {
      const model = axeScene.clone(true);
      model.position.set(0, 0.25, 0);
      model.scale.setScalar(1.06);
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = true;
          if (obj.material) {
            // Clone material so tier visual upgrades never mutate shared source
            obj.material = obj.material.clone();
            obj.material.envMapIntensity = 1.25;
          }
          this.baseMeshes.push(obj);
        }
      });
      this.axeHolder.add(model);
    } else {
      this.axeHolder.add(this._buildFallbackAxe());
    }

    // Build reusable forged 3D attachments for evolved axe tiers (hidden until unlocked!)
    this._buildTierAttachments();

    // Subtle sunlit / elemental air-slash motion arc ribbon visible at peak swing velocity
    this.slashMat = new THREE.MeshBasicMaterial({
      color: 0xfff6e0,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const slashGeo = new THREE.RingGeometry(0.42, 0.64, 24, 1, -0.58, 1.16);
    this.slashMesh = new THREE.Mesh(slashGeo, this.slashMat);
    this.slashMesh.position.set(0, -0.08, -0.78);
    this.slashMesh.rotation.x = Math.PI * 0.46;
    this.camera.add(this.slashMesh);

    this._buildKeyPoses();

    // Animation state machine
    this.phase = 'idle'; // 'idle' | 'windup' | 'strike' | 'bite' | 'recover'
    this.phaseTime = 0;
    this.swingSide = 'right';
    this.swingHeightNorm = 0;
    this.swingSpeed = 1.0;
    this.restSide = 'right';
    this.biteDuration = 0.045;
    this.impactFired = false;
    this.onImpact = null;
    this.dragPreview = 0;
    this.walkBobPhase = 0;
    this.walkBobAmp = 0;
    this.forgePulse = 0;
    this.currentTierId = 'iron';

    this._curPos = new THREE.Vector3().copy(this.poses.idleRight.pos);
    this._curQuat = new THREE.Quaternion().copy(this.poses.idleRight.quat);
    this._startPos = new THREE.Vector3();
    this._startQuat = new THREE.Quaternion();
    this._targetPos = new THREE.Vector3();
    this._targetQuat = new THREE.Quaternion();
    this._elevQuat = new THREE.Quaternion();
    this._xAxis = new THREE.Vector3(1, 0, 0);

    this.root.position.copy(this._curPos);
    this.root.quaternion.copy(this._curQuat);
  }

  /**
   * Builds forged 3D visual upgrades mounted directly on the real Poly Haven axe handle & head:
   * - Steel collar & honed chrome blade bevel (Lv.2+)
   * - Twin-Bit symmetrical rear blade + leather grip wrap (Lv.3+)
   * - Molten gold forged edge runes & glowing heat core (Lv.4)
   * - Celestial emerald-gold crystalline great-axe halo blade (Lv.5)
   */
  _buildTierAttachments() {
    this.attachGroups = {};

    // Helper: sculpted curved axe blade wedge geometry
    const makeBladeWedge = (lengthZ, heightY, thickX) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, -heightY * 0.34);
      shape.quadraticCurveTo(lengthZ * 0.55, -heightY * 0.42, lengthZ, -heightY * 0.5);
      shape.quadraticCurveTo(lengthZ * 1.08, 0, lengthZ, heightY * 0.5);
      shape.quadraticCurveTo(lengthZ * 0.55, heightY * 0.42, 0, heightY * 0.34);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickX,
        bevelEnabled: true,
        bevelThickness: thickX * 0.45,
        bevelSize: 0.005,
        bevelSegments: 2,
      });
      geo.translate(0, 0, -thickX * 0.5);
      // Map shape +X -> blade +Z, extrusion Z -> blade thickness X
      geo.rotateY(-Math.PI * 0.5);
      return geo;
    };

    // Lv.2 Forged Steel: gleaming steel reinforcement collar + bright honed cutting bevel strip
    const gSteel = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe6eff5,
      metalness: 0.94,
      roughness: 0.16,
    });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.025, 0.068, 12), steelMat);
    collar.position.set(0, 0.555, 0.004);
    const edgeOverlay = new THREE.Mesh(makeBladeWedge(0.175, 0.15, 0.011), steelMat);
    edgeOverlay.position.set(0, 0.625, 0.012);
    gSteel.add(collar, edgeOverlay);
    gSteel.visible = false;
    this.tierOrnaments.add(gSteel);
    this.attachGroups.steel = gSteel;

    // Lv.3 Twin-Bit Lumber Axe: forged symmetrical rear blade + brass ferrule + dark leather wrap
    const gTwin = new THREE.Group();
    const twinSteel = new THREE.MeshStandardMaterial({
      color: 0xd9e1e8,
      metalness: 0.92,
      roughness: 0.2,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd8a848,
      metalness: 0.88,
      roughness: 0.24,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x3b2214,
      roughness: 0.88,
      metalness: 0.05,
    });
    const frontBit = new THREE.Mesh(makeBladeWedge(0.19, 0.168, 0.014), twinSteel);
    frontBit.position.set(0, 0.625, 0.008);
    const backBit = new THREE.Mesh(makeBladeWedge(0.17, 0.162, 0.014), twinSteel);
    backBit.rotation.y = Math.PI;
    backBit.position.set(0, 0.625, -0.004);
    const brassCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.027, 0.072, 12), brassMat);
    brassCollar.position.set(0, 0.552, 0.004);
    const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.24, 10), leatherMat);
    gripWrap.position.set(0, 0.16, 0);
    gTwin.add(frontBit, backBit, brassCollar, gripWrap);
    gTwin.visible = false;
    this.tierOrnaments.add(gTwin);
    this.attachGroups.twinbit = gTwin;

    // Lv.4 Sunforged Gold Axe: obsidian Damascus twin head with glowing molten gold edge seam!
    const gSun = new THREE.Group();
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x26242b,
      metalness: 0.9,
      roughness: 0.22,
    });
    const moltenGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffc44d,
      emissive: 0xff7b1c,
      emissiveIntensity: 0.85,
      metalness: 0.85,
      roughness: 0.18,
    });
    const sFront = new THREE.Mesh(makeBladeWedge(0.205, 0.185, 0.015), obsidianMat);
    sFront.position.set(0, 0.625, 0.008);
    const sBack = new THREE.Mesh(makeBladeWedge(0.18, 0.175, 0.015), obsidianMat);
    sBack.rotation.y = Math.PI;
    sBack.position.set(0, 0.625, -0.004);
    const sGoldFront = new THREE.Mesh(makeBladeWedge(0.214, 0.19, 0.005), moltenGoldMat);
    sGoldFront.position.set(0, 0.625, 0.012);
    const sGoldBack = new THREE.Mesh(makeBladeWedge(0.188, 0.18, 0.005), moltenGoldMat);
    sGoldBack.rotation.y = Math.PI;
    sGoldBack.position.set(0, 0.625, -0.008);
    const sCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.027, 0.085, 12), moltenGoldMat);
    sCollar.position.set(0, 0.55, 0.004);
    gSun.add(sFront, sBack, sGoldFront, sGoldBack, sCollar);
    gSun.visible = false;
    this.tierOrnaments.add(gSun);
    this.attachGroups.sunforged = gSun;

    // Lv.5 Celestial Relic Axe: gleaming white-gold & luminous emerald-crystal great-axe!
    const gCel = new THREE.Group();
    const celestialMetal = new THREE.MeshStandardMaterial({
      color: 0xf4e8c8,
      metalness: 0.94,
      roughness: 0.14,
    });
    const spiritCrystal = new THREE.MeshStandardMaterial({
      color: 0x7effdc,
      emissive: 0x26e8b4,
      emissiveIntensity: 1.15,
      metalness: 0.35,
      roughness: 0.15,
    });
    const cFront = new THREE.Mesh(makeBladeWedge(0.225, 0.21, 0.016), celestialMetal);
    cFront.position.set(0, 0.625, 0.008);
    const cBack = new THREE.Mesh(makeBladeWedge(0.2, 0.2, 0.016), celestialMetal);
    cBack.rotation.y = Math.PI;
    cBack.position.set(0, 0.625, -0.004);
    const cEdgeF = new THREE.Mesh(makeBladeWedge(0.236, 0.216, 0.006), spiritCrystal);
    cEdgeF.position.set(0, 0.625, 0.014);
    const cEdgeB = new THREE.Mesh(makeBladeWedge(0.21, 0.205, 0.006), spiritCrystal);
    cEdgeB.rotation.y = Math.PI;
    cEdgeB.position.set(0, 0.625, -0.01);
    const cGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), spiritCrystal);
    cGem.position.set(0, 0.625, 0.005);
    const cCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.028, 0.09, 12), celestialMetal);
    cCollar.position.set(0, 0.548, 0.004);
    gCel.add(cFront, cBack, cEdgeF, cEdgeB, cGem, cCollar);
    gCel.visible = false;
    this.tierOrnaments.add(gCel);
    this.attachGroups.celestial = gCel;
  }

  /**
   * Switches the visible 3D axe model, metallic luster, and swing trail to match the equipped tier!
   */
  applyTier(tier, celebrate = false) {
    this.currentTierId = tier.id;
    this.slashMat.color.setHex(tier.slashColor);

    for (const [key, grp] of Object.entries(this.attachGroups)) {
      grp.visible = key === tier.id;
    }

    // Subtle handle/head wood finish upgrade on the base Poly Haven model
    const tintByTier = {
      iron: 0xffffff,
      steel: 0xe8e0d6,
      twinbit: 0xd8c2a6,
      sunforged: 0xa68970,
      celestial: 0xd4e2dc,
    };
    const tint = tintByTier[tier.id] || 0xffffff;
    for (const m of this.baseMeshes) {
      if (m.material && m.material.color) {
        m.material.color.setHex(tint);
      }
    }

    if (celebrate) {
      this.forgePulse = 1.0;
    }
  }

  _makeSwingPose(posArr, yawY, pitchX, rollZ, bladeSide) {
    const qBase = new THREE.Quaternion();
    const qTip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI * 0.5);
    const bladeRoll = bladeSide === 'left' ? -Math.PI * 0.5 : Math.PI * 0.5;
    const qBlade = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), bladeRoll);
    qBase.multiplyQuaternions(qBlade, qTip);

    const qArm = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitchX, yawY, rollZ, 'YXZ'));
    const quat = new THREE.Quaternion().multiplyQuaternions(qArm, qBase);
    return { pos: new THREE.Vector3(...posArr), quat };
  }

  _buildKeyPoses() {
    const makeIdle = (sideSign) => {
      const pos = new THREE.Vector3(0.43 * sideSign, -0.5, -0.54);
      const qYaw = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        Math.PI + sideSign * 0.46
      );
      const qTilt = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-0.3, 0, sideSign * 0.16, 'XYZ')
      );
      const quat = new THREE.Quaternion().multiplyQuaternions(qTilt, qYaw);
      return { pos, quat };
    };

    this.poses = {
      idleRight: makeIdle(1),
      idleLeft: makeIdle(-1),
      leftWindup: this._makeSwingPose([-0.5, -0.26, -0.34], 1.18, -0.04, 0.18, 'left'),
      leftImpact: this._makeSwingPose([-0.06, -0.17, -0.58], 0.16, 0.04, 0.12, 'left'),
      leftFollow: this._makeSwingPose([0.14, -0.22, -0.46], -0.18, 0.06, 0.1, 'left'),
      rightWindup: this._makeSwingPose([0.5, -0.26, -0.34], -1.18, -0.04, -0.18, 'right'),
      rightImpact: this._makeSwingPose([0.06, -0.17, -0.58], -0.16, 0.04, -0.12, 'right'),
      rightFollow: this._makeSwingPose([-0.14, -0.22, -0.46], 0.18, 0.06, -0.1, 'right'),
    };
  }

  _buildFallbackAxe() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.022, 0.68, 10),
      new THREE.MeshStandardMaterial({ color: 0x9b6b3e, roughness: 0.8 })
    );
    handle.position.y = 0.34;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.11, 0.19),
      new THREE.MeshStandardMaterial({ color: 0x525860, metalness: 0.85, roughness: 0.35 })
    );
    head.position.set(0, 0.6, 0.06);
    g.add(handle, head);
    return g;
  }

  get isSwinging() {
    return this.phase !== 'idle';
  }

  get canAcceptBuffer() {
    return this.phase === 'bite' || this.phase === 'recover';
  }

  setDragPreview(normX) {
    this.dragPreview = THREE.MathUtils.clamp(normX, -1, 1);
  }

  setWalkBob(active, dt) {
    this.walkBobAmp = THREE.MathUtils.damp(this.walkBobAmp, active ? 1 : 0, 8, dt);
    if (this.walkBobAmp > 0.01) {
      this.walkBobPhase += dt * 9.5;
    }
  }

  startSwing(side, biteDuration = 0.046, heightNorm = 0, speedMult = 1.0, onImpact = null) {
    this.swingSide = side;
    this.swingHeightNorm = THREE.MathUtils.clamp(heightNorm, -1.0, 1.15);
    this.swingSpeed = THREE.MathUtils.clamp(speedMult, 0.85, 2.2);
    this.biteDuration = biteDuration;
    this.onImpact = onImpact;
    this.impactFired = false;
    this.phase = 'windup';
    this.phaseTime = 0;

    this._startPos.copy(this._curPos);
    this._startQuat.copy(this._curQuat);
  }

  _applyHeightOffset(basePose, portraitXScale, outPos, outQuat, applyXScale = false) {
    const hShiftY = this.swingHeightNorm * 0.21;
    outPos.set(
      applyXScale ? basePose.pos.x * portraitXScale : basePose.pos.x,
      basePose.pos.y + hShiftY,
      basePose.pos.z
    );
    this._elevQuat.setFromAxisAngle(this._xAxis, this.swingHeightNorm * 0.22);
    outQuat.multiplyQuaternions(this._elevQuat, basePose.quat);
  }

  update(dt, elapsed, isPortrait = false) {
    const portraitXScale = isPortrait ? 0.62 : 1.0;

    if (this.forgePulse > 0) {
      this.forgePulse = Math.max(0, this.forgePulse - dt * 2.2);
    }

    if (this.phase === 'idle') {
      const base = this.restSide === 'right' ? this.poses.idleRight : this.poses.idleLeft;
      const breathY = Math.sin(elapsed * 2.1) * 0.008;
      const breathX = Math.cos(elapsed * 1.05) * 0.006;

      const walkX = Math.sin(this.walkBobPhase) * 0.022 * this.walkBobAmp;
      const walkY = Math.abs(Math.cos(this.walkBobPhase)) * 0.026 * this.walkBobAmp;
      const dragShift = -this.dragPreview * 0.08;
      // Celebratory raise/heft when forging a new axe!
      const forgeLift = Math.sin(this.forgePulse * Math.PI) * 0.11;

      this._targetPos.set(
        base.pos.x * portraitXScale + breathX + walkX + dragShift,
        base.pos.y + breathY - walkY + forgeLift,
        base.pos.z - forgeLift * 0.35
      );
      this._targetQuat.copy(base.quat);

      if (Math.abs(this.dragPreview) > 0.02) {
        const qDrag = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(0, this.dragPreview * 0.22, -this.dragPreview * 0.14)
        );
        this._targetQuat.premultiply(qDrag);
      }

      const k = 1 - Math.exp(-12 * dt);
      this._curPos.lerp(this._targetPos, k);
      this._curQuat.slerp(this._targetQuat, k);
      this.slashMat.opacity = THREE.MathUtils.damp(this.slashMat.opacity, 0, 18, dt);
    } else if (this.phase === 'windup') {
      const dur = 0.082 / this.swingSpeed;
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / dur, 0, 1);
      const e = 1 - Math.pow(1 - t, 2.2);

      const w = this.swingSide === 'left' ? this.poses.leftWindup : this.poses.rightWindup;
      this._applyHeightOffset(w, portraitXScale, this._targetPos, this._targetQuat, true);
      this._curPos.lerpVectors(this._startPos, this._targetPos, e);
      this._curQuat.slerpQuaternions(this._startQuat, this._targetQuat, e);

      if (t >= 1) {
        this.phase = 'strike';
        this.phaseTime = 0;
        this._startPos.copy(this._curPos);
        this._startQuat.copy(this._curQuat);
      }
    } else if (this.phase === 'strike') {
      const dur = 0.082 / this.swingSpeed;
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / dur, 0, 1);
      const e = t * t * (2.6 - 1.6 * t);

      const imp = this.swingSide === 'left' ? this.poses.leftImpact : this.poses.rightImpact;
      this._applyHeightOffset(imp, portraitXScale, this._targetPos, this._targetQuat, false);
      this._curPos.lerpVectors(this._startPos, this._targetPos, Math.min(1, e));
      this._curQuat.slerpQuaternions(this._startQuat, this._targetQuat, Math.min(1, e));

      // Higher tier axes show slightly more luminous slash trails
      const tierBoost = this.currentTierId === 'celestial' ? 0.42 : this.currentTierId === 'sunforged' ? 0.36 : 0.24;
      this.slashMat.opacity = Math.sin(t * Math.PI) * tierBoost;
      this.slashMesh.position.y = -0.08 + this.swingHeightNorm * 0.21;
      this.slashMesh.rotation.z =
        this.swingSide === 'left' ? THREE.MathUtils.lerp(0.65, -0.35, t) : THREE.MathUtils.lerp(-0.65, 0.35, t);
      this.slashMesh.scale.x = this.swingSide === 'left' ? 1 : -1;

      if (t >= 1) {
        this.phase = 'bite';
        this.phaseTime = 0;
        this._startPos.copy(this._curPos);
        this._startQuat.copy(this._curQuat);
        if (!this.impactFired) {
          this.impactFired = true;
          if (this.onImpact) this.onImpact(this.swingSide);
        }
      }
    } else if (this.phase === 'bite') {
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / this.biteDuration, 0, 1);
      const decay = 1 - t;
      const vib = Math.sin(this.phaseTime * 210) * 0.011 * decay;
      const vibY = Math.cos(this.phaseTime * 170) * 0.006 * decay;

      const imp = this.swingSide === 'left' ? this.poses.leftImpact : this.poses.rightImpact;
      this._applyHeightOffset(imp, portraitXScale, this._targetPos, this._targetQuat, false);
      this._curPos.set(
        this._targetPos.x + vib,
        this._targetPos.y + vibY,
        this._targetPos.z + 0.014 * (1 - decay)
      );
      this._curQuat.copy(this._targetQuat);
      this.slashMat.opacity = THREE.MathUtils.damp(this.slashMat.opacity, 0, 26, dt);

      if (t >= 1) {
        this.phase = 'recover';
        this.phaseTime = 0;
        this._startPos.copy(this._curPos);
        this._startQuat.copy(this._curQuat);
        this.restSide = this.swingSide === 'left' ? 'right' : 'left';
      }
    } else if (this.phase === 'recover') {
      const dur = 0.21 / this.swingSpeed;
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / dur, 0, 1);
      const e = 1 - Math.pow(1 - t, 3);

      const rest = this.restSide === 'right' ? this.poses.idleRight : this.poses.idleLeft;
      this._targetPos.set(rest.pos.x * portraitXScale, rest.pos.y, rest.pos.z);

      const pullArc = Math.sin(t * Math.PI) * 0.075;
      const pullDir = this.swingSide === 'left' ? -1 : 1;

      this._curPos.lerpVectors(this._startPos, this._targetPos, e);
      this._curPos.x += pullDir * pullArc;
      this._curPos.z += pullArc * 0.85;
      this._curQuat.slerpQuaternions(this._startQuat, rest.quat, e);
      this.slashMat.opacity = THREE.MathUtils.damp(this.slashMat.opacity, 0, 22, dt);

      if (t >= 1) {
        this.phase = 'idle';
        this.phaseTime = 0;
      }
    }

    this.root.position.copy(this._curPos);
    this.root.quaternion.copy(this._curQuat);
  }
}
