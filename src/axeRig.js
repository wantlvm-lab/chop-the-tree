import * as THREE from 'three';

/**
 * First-person felling axe rig using the CC0 Poly Haven `wooden_axe_02` base model,
 * upgraded with 5 visually distinct forged tiers (Iron -> Mirror Steel -> Twin-Bit ->
 * Sunforged Gold -> Celestial Relic), dynamic swing speed scaling, and custom slash trails.
 */
export class FirstPersonAxe {
  constructor(camera, axeScene, metalBarMat = null) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    // Inner holder: centers the grip pivot at (0,0,0), handle along +Y, cutting blade along +Z
    this.axeHolder = new THREE.Group();
    this.root.add(this.axeHolder);

    this.baseMeshes = [];
    this.baseModelGroup = null;
    this._lastTierObj = null;
    this.tierOrnaments = new THREE.Group();
    this.axeHolder.add(this.tierOrnaments);

    this.setBaseModel(axeScene);

    // Build reusable forged 3D attachments for evolved axe tiers (hidden until unlocked!)
    this._buildTierAttachments();

    // Build detailed animated PBR Heavy Timber Chainsaw (ultimate tier!)
    this.isChainsaw = false;
    this.chainsawSawing = false;
    this.chainsawSide = 'right';
    this.chainsawHeightNorm = 0;
    this.chainPhase = 0;
    this.chainSpeed = 4.2;
    this._chainDummy = new THREE.Object3D();
    this.chainsawGroup = this._buildChainsawModel(metalBarMat);
    this.chainsawGroup.visible = false;
    this.root.add(this.chainsawGroup);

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
   * Builds a multi-part first-person forestry Chainsaw oriented with:
   * - Engine housing at origin, steel guide bar pointing straight forward along -Z
   * - Real animated 28-tooth InstancedMesh saw chain revolving around the guide bar!
   */
  _buildChainsawModel(metalBarMat) {
    const g = new THREE.Group();

    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xe85216,
      roughness: 0.38,
      metalness: 0.14,
    });
    const darkBodyMat = new THREE.MeshStandardMaterial({
      color: 0x22252a,
      roughness: 0.72,
      metalness: 0.22,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x181a1d,
      roughness: 0.9,
      metalness: 0.05,
    });
    const aluMat = new THREE.MeshStandardMaterial({
      color: 0xd0d8e0,
      roughness: 0.28,
      metalness: 0.9,
    });
    const exhaustMat = new THREE.MeshStandardMaterial({
      color: 0x6f757c,
      roughness: 0.42,
      metalness: 0.86,
    });
    const barMat = metalBarMat
      ? metalBarMat.clone()
      : new THREE.MeshStandardMaterial({ color: 0xcbd5df, metalness: 0.92, roughness: 0.26 });
    if (barMat.color) barMat.color.setHex(0xd8e2ec);

    // 1. Main sculpted 2-stroke engine housing
    const bodyMain = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.135, 0.24), orangeMat);
    bodyMain.position.set(0, 0.02, 0.02);
    const topHood = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.055, 0.175), orangeMat);
    topHood.position.set(0, 0.105, 0.0);
    topHood.rotation.x = 0.08;
    const baseChassis = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.042, 0.27), darkBodyMat);
    baseChassis.position.set(0, -0.058, 0.03);
    g.add(bodyMain, topHood, baseChassis);

    // 2. Side starter housing + louver cooling vents + pull-cord T-handle
    const starterPlate = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.12, 0.155), darkBodyMat);
    starterPlate.position.set(-0.078, 0.015, 0.03);
    g.add(starterPlate);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.075, 0.014), orangeMat);
      rib.position.set(-0.09, 0.015, -0.015 + i * 0.03);
      g.add(rib);
    }
    const pullGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.062, 8), rubberMat);
    pullGrip.rotation.x = Math.PI * 0.5;
    pullGrip.position.set(-0.102, 0.045, 0.08);
    g.add(pullGrip);

    // 3. Clutch cover (right side) & steel muffler exhaust (front-right)
    const clutchCover = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.11, 0.16), orangeMat);
    clutchCover.position.set(0.078, 0.01, -0.015);
    const muffler = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.075, 0.085), exhaustMat);
    muffler.position.set(0.045, 0.025, -0.125);
    const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 10), rubberMat);
    fuelCap.rotation.z = Math.PI * 0.5;
    fuelCap.position.set(-0.078, -0.032, 0.12);
    g.add(clutchCover, muffler, fuelCap);

    // 4. Curved aluminum wrap-around top/side handlebar
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.082, -0.052, 0.04),
      new THREE.Vector3(-0.115, 0.04, -0.01),
      new THREE.Vector3(-0.085, 0.175, -0.04),
      new THREE.Vector3(0.01, 0.185, -0.045),
      new THREE.Vector3(0.082, 0.145, -0.03),
      new THREE.Vector3(0.084, -0.045, 0.0),
    ]);
    const frontHandle = new THREE.Mesh(new THREE.TubeGeometry(barCurve, 22, 0.0125, 8, false), aluMat);
    const topRubber = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.11, 10), rubberMat);
    topRubber.rotation.z = Math.PI * 0.5;
    topRubber.position.set(-0.01, 0.182, -0.043);
    g.add(frontHandle, topRubber);

    // 5. Rear throttle grip & hand guard + bright orange trigger
    const rearTop = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.165), rubberMat);
    rearTop.position.set(0, 0.045, 0.21);
    const rearBack = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.026), darkBodyMat);
    rearBack.position.set(0, -0.01, 0.285);
    const rearBottom = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.02, 0.17), darkBodyMat);
    rearBottom.position.set(0, -0.06, 0.21);
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.024), orangeMat);
    trigger.position.set(0, 0.018, 0.185);
    trigger.rotation.x = 0.35;
    g.add(rearTop, rearBack, rearBottom, trigger);

    // 6. Forward safety chain-brake shield (compact so it never obstructs the cut sightline)
    const brakeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.068, 0.013), rubberMat);
    brakeGuard.position.set(0, 0.122, -0.105);
    brakeGuard.rotation.x = -0.35;
    g.add(brakeGuard);

    // 7. Spiked steel bucking dogs (bite into tree bark)
    for (let i = 0; i < 4; i++) {
      const dog = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.038, 4), aluMat);
      dog.rotation.x = -Math.PI * 0.5;
      dog.position.set(0.056, -0.038 + i * 0.026, -0.132);
      g.add(dog);
    }

    // 8. Long sleek brushed-steel Guide Bar extending straight forward along -Z
    this.chainBarLen = 0.68;
    this.chainBarR = 0.036;
    this.chainBarX = 0.044;
    this.chainBarY = 0.005;
    this.chainBarZStart = -0.1;

    const barShape = new THREE.Shape();
    const L = this.chainBarLen;
    const R = this.chainBarR;
    barShape.moveTo(0, -R);
    barShape.lineTo(L, -R * 0.86);
    barShape.absarc(L, 0, R * 0.86, -Math.PI * 0.5, Math.PI * 0.5, false);
    barShape.lineTo(0, R);
    barShape.closePath();

    const barGeo = new THREE.ExtrudeGeometry(barShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 1,
    });
    barGeo.translate(0, 0, -0.004);
    // Map shape +X -> -Z (forward), shape +Y -> +Y, extrusion Z -> X thickness
    barGeo.rotateY(Math.PI * 0.5);
    const guideBar = new THREE.Mesh(barGeo, barMat);
    guideBar.position.set(this.chainBarX, this.chainBarY, this.chainBarZStart);
    g.add(guideBar);

    // Decorative orange safety stripe along guide bar + sprocket rivet at nose
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.016, L * 0.62), orangeMat);
    stripe.position.set(this.chainBarX, this.chainBarY, this.chainBarZStart - L * 0.48);
    const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 12), exhaustMat);
    sprocket.rotation.z = Math.PI * 0.5;
    sprocket.position.set(this.chainBarX, this.chainBarY, this.chainBarZStart - L);
    g.add(stripe, sprocket);

    // 9. 28 Live Animated Steel Cutter Teeth revolving around the guide bar perimeter!
    this.chainToothCount = 28;
    const toothGeo = new THREE.BoxGeometry(0.015, 0.02, 0.026);
    const toothMat = new THREE.MeshStandardMaterial({
      color: 0xe6eff8,
      metalness: 0.96,
      roughness: 0.16,
    });
    this.chainTeethMesh = new THREE.InstancedMesh(toothGeo, toothMat, this.chainToothCount);
    this.chainTeethMesh.frustumCulled = false;
    g.add(this.chainTeethMesh);
    this._updateChainTeeth();

    // Compact FPS scale so the orange engine sits cleanly in the lower corner while the bar reaches the trunk!
    g.scale.setScalar(0.76);
    return g;
  }

  _updateChainTeeth() {
    if (!this.chainTeethMesh) return;
    const L = this.chainBarLen;
    const R = this.chainBarR + 0.007;
    const halfArc = Math.PI * R;
    const perim = 2 * L + 2 * halfArc;

    for (let i = 0; i < this.chainToothCount; i++) {
      let s = ((i / this.chainToothCount + this.chainPhase) % 1 + 1) % 1;
      let d = s * perim;
      let localZ = 0;
      let localY = 0;
      let pitch = 0;

      if (d < L) {
        // Top straight moving forward toward nose (-Z)
        localZ = -d;
        localY = R;
        pitch = 0;
      } else if (d < L + halfArc) {
        // Nose sprocket semicircle
        const a = Math.PI * 0.5 - ((d - L) / halfArc) * Math.PI;
        localZ = -L - Math.cos(a) * R;
        localY = Math.sin(a) * R;
        pitch = -(Math.PI * 0.5 - a);
      } else if (d < 2 * L + halfArc) {
        // Bottom straight returning toward engine (+Z)
        const u = d - (L + halfArc);
        localZ = -(L - u);
        localY = -R;
        pitch = Math.PI;
      } else {
        // Rear clutch semicircle
        const a = -Math.PI * 0.5 - ((d - (2 * L + halfArc)) / halfArc) * Math.PI;
        localZ = -Math.cos(a) * R;
        localY = Math.sin(a) * R;
        pitch = -(Math.PI * 0.5 - a);
      }

      this._chainDummy.position.set(
        this.chainBarX,
        this.chainBarY + localY,
        this.chainBarZStart + localZ
      );
      this._chainDummy.rotation.set(pitch, 0, 0);
      // Alternate left/right cutter raker offset for authentic saw-chain bite look
      this._chainDummy.scale.set(i % 2 === 0 ? 1.05 : 0.85, i % 2 === 0 ? 1.1 : 0.72, 1);
      this._chainDummy.updateMatrix();
      this.chainTeethMesh.setMatrixAt(i, this._chainDummy.matrix);
    }
    this.chainTeethMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Mounts or hot-swaps the full sculpted CC0 Poly Haven `wooden_axe_02` model
   * (so slow networks NEVER get stuck with the boxy fallback axe!).
   */
  setBaseModel(axeScene) {
    if (this.baseModelGroup) {
      this.axeHolder.remove(this.baseModelGroup);
      this.baseModelGroup.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.geometry && this._isFallbackModel) obj.geometry.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) m.dispose();
          }
        }
      });
      this.baseModelGroup = null;
      this.baseMeshes.length = 0;
    }

    if (axeScene) {
      const model = axeScene.clone(true);
      model.position.set(0, 0.25, 0);
      model.scale.setScalar(1.06);
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = true;
          if (obj.material) {
            obj.material = obj.material.clone();
            obj.material.envMapIntensity = 1.25;
          }
          this.baseMeshes.push(obj);
        }
      });
      this._isFallbackModel = false;
      this.baseModelGroup = model;
      this.axeHolder.add(model);
      if (this._lastTierObj) this.applyTier(this._lastTierObj, false);
    } else {
      this._isFallbackModel = true;
      this.baseModelGroup = this._buildFallbackAxe();
      this.axeHolder.add(this.baseModelGroup);
    }
  }

  /**
   * Switches the visible 3D tool (Evolving Axes OR Heavy Timber Chainsaw) & trail color!
   */
  applyTier(tier, celebrate = false) {
    this._lastTierObj = tier;
    this.currentTierId = tier.id;
    this.isChainsaw = Boolean(tier.isChainsaw);
    this.slashMat.color.setHex(tier.slashColor);

    this.axeHolder.visible = !this.isChainsaw;
    this.chainsawGroup.visible = this.isChainsaw;
    if (!this.isChainsaw) {
      this.chainsawSawing = false;
      for (const [key, grp] of Object.entries(this.attachGroups)) {
        grp.visible = key === tier.id;
      }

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
    } else {
      this.phase = 'idle';
      this.phaseTime = 0;
      this.chainSpeed = 16;
    }

    if (celebrate) {
      this.forgePulse = 1.0;
    }
  }

  /**
   * Engages or releases continuous horizontal chainsaw cutting right inside the trunk notch!
   */
  setChainsawSawing(active, side = 'right', heightNorm = 0) {
    this.chainsawSawing = Boolean(active && this.isChainsaw);
    if (this.chainsawSawing) {
      this.chainsawSide = side;
      this.chainsawHeightNorm = THREE.MathUtils.clamp(heightNorm, -1.0, 1.15);
      this.restSide = side;
      this.phase = 'idle';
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

      // Chainsaw FPS poses: held ALREADY horizontally ready so engaging throttle is a pure forward push-in (NEVER an axe swing!)
      csIdleRight: {
        pos: new THREE.Vector3(0.42, -0.32, -0.36),
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, 0.34, -1.06, 'YXZ')),
      },
      csIdleLeft: {
        pos: new THREE.Vector3(-0.42, -0.32, -0.36),
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, -0.34, 1.06, 'YXZ')),
      },
      csSawRight: {
        pos: new THREE.Vector3(0.36, -0.26, -0.52),
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0.43, -1.2, 'YXZ')),
      },
      csSawLeft: {
        pos: new THREE.Vector3(-0.36, -0.26, -0.52),
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, -0.43, 1.2, 'YXZ')),
      },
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
    if (this.isChainsaw) return;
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
    const hShiftY = this.swingHeightNorm * (this.isChainsaw ? 0.11 : 0.21);
    const xScale = this.isChainsaw ? (portraitXScale < 1 ? 0.72 : 1.0) : portraitXScale;
    outPos.set(
      applyXScale ? basePose.pos.x * xScale : basePose.pos.x,
      basePose.pos.y + hShiftY,
      basePose.pos.z
    );
    this._elevQuat.setFromAxisAngle(this._xAxis, this.swingHeightNorm * (this.isChainsaw ? 0.17 : 0.22));
    outQuat.multiplyQuaternions(this._elevQuat, basePose.quat);
  }

  update(dt, elapsed, isPortrait = false) {
    const portraitXScale = isPortrait ? 0.62 : 1.0;
    const csXScale = isPortrait ? 0.72 : 1.0;

    if (this.forgePulse > 0) {
      this.forgePulse = Math.max(0, this.forgePulse - dt * 2.2);
    }

    // Live animated steel saw-chain teeth (idles smoothly, blurs at full throttle when cutting!)
    if (this.isChainsaw) {
      const targetSpd = this.chainsawSawing || this.phase === 'strike' || this.phase === 'bite' ? 30.0 : 3.2;
      this.chainSpeed = THREE.MathUtils.damp(this.chainSpeed, targetSpd, 10, dt);
      this.chainPhase = (this.chainPhase + dt * this.chainSpeed * 0.25) % 1;
      this._updateChainTeeth();
    }

    // Continuous Chainsaw Sawing pose: pure forward push-in + high-RPM vibration (dips smoothly underneath when switching sides!)
    if (this.isChainsaw && this.chainsawSawing) {
      const base = this.chainsawSide === 'left' ? this.poses.csSawLeft : this.poses.csSawRight;
      const hShiftY = this.chainsawHeightNorm * 0.11;
      const vibX = Math.sin(elapsed * 265) * 0.0055;
      const vibY = Math.cos(elapsed * 225) * 0.0048;
      const pushZ = Math.sin(elapsed * 28) * 0.014;
      const targetX = base.pos.x * csXScale;
      const crossDipY = Math.min(0.14, Math.abs(this._curPos.x - targetX) * 0.35);

      this._targetPos.set(
        targetX + vibX,
        base.pos.y + hShiftY - crossDipY + vibY,
        base.pos.z + pushZ
      );
      this._elevQuat.setFromAxisAngle(this._xAxis, this.chainsawHeightNorm * 0.17);
      this._targetQuat.multiplyQuaternions(this._elevQuat, base.quat);

      const k = 1 - Math.exp(-18 * dt);
      this._curPos.lerp(this._targetPos, k);
      this._curQuat.slerp(this._targetQuat, k);
      this.slashMat.opacity = 0;

      this.root.position.copy(this._curPos);
      this.root.quaternion.copy(this._curQuat);
      return;
    }

    if (this.phase === 'idle') {
      const base = this.isChainsaw
        ? this.restSide === 'right'
          ? this.poses.csIdleRight
          : this.poses.csIdleLeft
        : this.restSide === 'right'
          ? this.poses.idleRight
          : this.poses.idleLeft;
      const xScale = this.isChainsaw ? csXScale : portraitXScale;
      const breathY = Math.sin(elapsed * 2.1) * 0.008;
      const breathX = Math.cos(elapsed * 1.05) * 0.006;
      const engineIdleVib = this.isChainsaw ? Math.sin(elapsed * 92) * 0.0022 : 0;

      const walkX = Math.sin(this.walkBobPhase) * 0.022 * this.walkBobAmp;
      const walkY = Math.abs(Math.cos(this.walkBobPhase)) * 0.026 * this.walkBobAmp;
      const dragShift = -this.dragPreview * 0.08;
      // Celebratory raise/heft when forging a new axe or revving up the Chainsaw!
      const forgeLift = Math.sin(this.forgePulse * Math.PI) * 0.11;

      this._targetPos.set(
        base.pos.x * xScale + breathX + walkX + dragShift + engineIdleVib,
        base.pos.y + breathY - walkY + forgeLift + engineIdleVib * 0.7,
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
      const dur = (this.isChainsaw ? 0.055 : 0.082) / this.swingSpeed;
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / dur, 0, 1);
      const e = 1 - Math.pow(1 - t, 2.2);

      const w = this.isChainsaw
        ? this.swingSide === 'left'
          ? this.poses.csWindLeft
          : this.poses.csWindRight
        : this.swingSide === 'left'
          ? this.poses.leftWindup
          : this.poses.rightWindup;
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
      const dur = (this.isChainsaw ? 0.068 : 0.082) / this.swingSpeed;
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / dur, 0, 1);
      const e = t * t * (2.6 - 1.6 * t);

      const imp = this.isChainsaw
        ? this.swingSide === 'left'
          ? this.poses.csSawLeft
          : this.poses.csSawRight
        : this.swingSide === 'left'
          ? this.poses.leftImpact
          : this.poses.rightImpact;
      this._applyHeightOffset(imp, portraitXScale, this._targetPos, this._targetQuat, this.isChainsaw);
      this._curPos.lerpVectors(this._startPos, this._targetPos, Math.min(1, e));
      this._curQuat.slerpQuaternions(this._startQuat, this._targetQuat, Math.min(1, e));

      // Higher tier axes show slightly more luminous slash trails
      const tierBoost = this.isChainsaw
        ? 0.28
        : this.currentTierId === 'celestial'
          ? 0.42
          : this.currentTierId === 'sunforged'
            ? 0.36
            : 0.24;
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
      const biteDur = this.isChainsaw ? 0.095 : this.biteDuration;
      const t = THREE.MathUtils.clamp(this.phaseTime / biteDur, 0, 1);
      const decay = 1 - t;
      const vib = Math.sin(this.phaseTime * (this.isChainsaw ? 270 : 210)) * (this.isChainsaw ? 0.013 : 0.011) * (this.isChainsaw ? 1 : decay);
      const vibY = Math.cos(this.phaseTime * (this.isChainsaw ? 220 : 170)) * 0.007 * (this.isChainsaw ? 1 : decay);

      const imp = this.isChainsaw
        ? this.swingSide === 'left'
          ? this.poses.csSawLeft
          : this.poses.csSawRight
        : this.swingSide === 'left'
          ? this.poses.leftImpact
          : this.poses.rightImpact;
      this._applyHeightOffset(imp, portraitXScale, this._targetPos, this._targetQuat, this.isChainsaw);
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
        this.restSide = this.isChainsaw ? this.swingSide : this.swingSide === 'left' ? 'right' : 'left';
      }
    } else if (this.phase === 'recover') {
      const dur = (this.isChainsaw ? 0.14 : 0.21) / this.swingSpeed;
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / dur, 0, 1);
      const e = 1 - Math.pow(1 - t, 3);

      const rest = this.isChainsaw
        ? this.restSide === 'right'
          ? this.poses.csIdleRight
          : this.poses.csIdleLeft
        : this.restSide === 'right'
          ? this.poses.idleRight
          : this.poses.idleLeft;
      const restXScale = this.isChainsaw ? csXScale : portraitXScale;
      this._targetPos.set(rest.pos.x * restXScale, rest.pos.y, rest.pos.z);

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
