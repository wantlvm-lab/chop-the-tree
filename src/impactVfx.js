import * as THREE from 'three';

/**
 * High-performance pooled 3D particle VFX for tree chopping:
 * - Chunky flying inner-wood chips (InstancedMesh, spin + bounce + settle on forest floor)
 * - Dark bark flakes bursting off the outer trunk rim
 * - Long jagged wood splinters bursting on severing snap
 * - Fluttering canopy leaves / pine needles shaken loose on every chop & exploding on ground crash
 * - Soft sunlit sawdust & earth-impact dust puffs
 */
export class ImpactVfx {
  constructor(scene, assets, isMobile = false) {
    this.scene = scene;
    this.assets = assets;
    this.isMobile = isMobile;

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._tmpPos = new THREE.Vector3();
    this._tmpVel = new THREE.Vector3();
    this._tmpScale = new THREE.Vector3();
    this._tmpCanopy = new THREE.Vector3();

    // 1. Pooled 3D wood chips & splinters (InstancedMesh)
    this.maxChips = isMobile ? 140 : 260;
    this.chipCursor = 0;
    const chipGeo = new THREE.BoxGeometry(1, 1, 1);
    // Taper into an organic faceted wood chip wedge
    const pos = chipGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 0) {
        pos.setX(i, pos.getX(i) * 0.55);
        pos.setZ(i, pos.getZ(i) * 0.65);
      }
    }
    chipGeo.computeVertexNormals();

    this.chipMesh = new THREE.InstancedMesh(
      chipGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.82,
        metalness: 0.0,
      }),
      this.maxChips
    );
    this.chipMesh.castShadow = !isMobile;
    this.chipMesh.receiveShadow = true;
    this.chipMesh.frustumCulled = false;
    this.scene.add(this.chipMesh);

    this.chips = Array.from({ length: this.maxChips }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      angVel: new THREE.Vector3(),
      scale: new THREE.Vector3(0.01, 0.01, 0.01),
      life: 0,
      maxLife: 1,
      bounced: false,
    }));
    // Hide unused instances initially
    for (let i = 0; i < this.maxChips; i++) {
      this._dummy.scale.set(0, 0, 0);
      this._dummy.updateMatrix();
      this.chipMesh.setMatrixAt(i, this._dummy.matrix);
      this.chipMesh.setColorAt(i, this._color.setHex(0xeed29c));
    }
    this.chipMesh.instanceMatrix.needsUpdate = true;

    // 2. Pooled fluttering falling canopy leaves / pine needles (InstancedMesh)
    this.maxLeaves = isMobile ? 120 : 220;
    this.leafCursor = 0;
    const leafGeo = new THREE.PlaneGeometry(0.16, 0.1);
    this.leafMesh = new THREE.InstancedMesh(
      leafGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.86,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
      this.maxLeaves
    );
    this.leafMesh.frustumCulled = false;
    this.scene.add(this.leafMesh);

    this.leaves = Array.from({ length: this.maxLeaves }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      phase: 0,
      scale: 1,
      life: 0,
      maxLife: 1,
    }));
    for (let i = 0; i < this.maxLeaves; i++) {
      this._dummy.scale.set(0, 0, 0);
      this._dummy.updateMatrix();
      this.leafMesh.setMatrixAt(i, this._dummy.matrix);
      this.leafMesh.setColorAt(i, this._color.setHex(0x558237));
    }
    this.leafMesh.instanceMatrix.needsUpdate = true;

    // 3. Soft sawdust & ground-crash dust sprites (lightweight billboards)
    this.puffs = [];
    const puffPool = isMobile ? 28 : 48;
    for (let i = 0; i < puffPool; i++) {
      const mat = new THREE.SpriteMaterial({
        map: assets.dustTexture,
        color: 0xf4e4c4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.puffs.push({
        sprite,
        active: false,
        vel: new THREE.Vector3(),
        startScale: 0.3,
        endScale: 1.5,
        maxOpacity: 0.5,
        life: 0,
        maxLife: 0.6,
      });
    }
    this.puffCursor = 0;

    // 4. Pooled glowing Crit / Sunforged / Celestial ember sparks (InstancedMesh)
    this.maxSparks = isMobile ? 56 : 84;
    this.sparkCursor = 0;
    this.sparkMesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.022, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      this.maxSparks
    );
    this.sparkMesh.frustumCulled = false;
    this.scene.add(this.sparkMesh);
    this.sparks = Array.from({ length: this.maxSparks }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 0.5,
      scale: 1,
    }));
    for (let i = 0; i < this.maxSparks; i++) {
      this._dummy.scale.set(0, 0, 0);
      this._dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this._dummy.matrix);
      this.sparkMesh.setColorAt(i, this._color.setHex(0xffd27a));
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Radiant ember / spark burst on Sweet-Spot Critical Cleaves or forged elemental axes!
   */
  spawnCritBurst(impactWorld, blowDir, colorHex = 0xffd272, intense = true) {
    const count = intense ? (this.isMobile ? 22 : 26) : (this.isMobile ? 10 : 11);
    const outX = -blowDir;
    for (let i = 0; i < count; i++) {
      const idx = this.sparkCursor;
      this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
      const s = this.sparks[idx];
      s.active = true;
      s.pos.set(
        impactWorld.x + (Math.random() - 0.5) * 0.14,
        impactWorld.y + (Math.random() - 0.5) * 0.14,
        impactWorld.z + 0.05
      );
      const spd = (2.8 + Math.random() * 4.5) * (intense ? 1.2 : 0.85);
      s.vel.set(
        (outX * 0.7 + (Math.random() - 0.5) * 1.4) * spd,
        1.2 + Math.random() * 3.4,
        (0.5 + Math.random() * 1.2) * spd * 0.55
      );
      s.life = 0;
      s.maxLife = 0.34 + Math.random() * 0.32;
      s.scale = (intense ? 1.0 : 0.7) * (0.7 + Math.random() * 0.8);

      this._color.setHex(colorHex);
      this._color.offsetHSL((Math.random() - 0.5) * 0.04, 0, (Math.random() - 0.5) * 0.14);
      this.sparkMesh.setColorAt(idx, this._color);
    }
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;

    // Bright impact flash halo right at the weak spot
    if (intense) {
      this._tmpPos.copy(impactWorld);
      this._tmpPos.z += 0.12;
      this._tmpVel.set(outX * 0.4, 0.4, 0.5);
      this._spawnPuff({
        pos: this._tmpPos,
        vel: this._tmpVel,
        startScale: 0.3,
        endScale: 1.5,
        maxOpacity: 0.78,
        colorHex,
        maxLife: 0.32,
      });
    }
  }

  _spawnChip({ pos, vel, scale, colorHex, maxLife = 3.2 }) {
    const idx = this.chipCursor;
    this.chipCursor = (this.chipCursor + 1) % this.maxChips;
    const c = this.chips[idx];
    c.active = true;
    c.pos.copy(pos);
    c.vel.copy(vel);
    c.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    c.angVel.set(
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18
    );
    c.scale.copy(scale);
    c.life = 0;
    c.maxLife = maxLife;
    c.bounced = false;

    this._color.setHex(colorHex);
    // Subtle organic wood tint variance per chip
    this._color.offsetHSL(0, (Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.12);
    this.chipMesh.setColorAt(idx, this._color);
    if (this.chipMesh.instanceColor) this.chipMesh.instanceColor.needsUpdate = true;
  }

  _spawnLeaf({ pos, vel, colorHex, scale = 1, maxLife = 4.2 }) {
    const idx = this.leafCursor;
    this.leafCursor = (this.leafCursor + 1) % this.maxLeaves;
    const l = this.leaves[idx];
    l.active = true;
    l.pos.copy(pos);
    l.vel.copy(vel);
    l.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    l.phase = Math.random() * Math.PI * 2;
    l.scale = scale;
    l.life = 0;
    l.maxLife = maxLife;

    this._color.setHex(colorHex);
    this._color.offsetHSL(0, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.12);
    this.leafMesh.setColorAt(idx, this._color);
    if (this.leafMesh.instanceColor) this.leafMesh.instanceColor.needsUpdate = true;
  }

  _spawnPuff({ pos, vel, startScale, endScale, maxOpacity, colorHex, maxLife }) {
    const p = this.puffs[this.puffCursor];
    this.puffCursor = (this.puffCursor + 1) % this.puffs.length;
    p.active = true;
    p.sprite.visible = true;
    p.sprite.position.copy(pos);
    p.sprite.material.color.setHex(colorHex);
    p.sprite.material.opacity = maxOpacity;
    p.sprite.scale.setScalar(startScale);
    p.vel.copy(vel);
    p.startScale = startScale;
    p.endScale = endScale;
    p.maxOpacity = maxOpacity;
    p.life = 0;
    p.maxLife = maxLife;
  }

  /**
   * Directional burst of wood chips / rock shards / iron shavings + sparks + shaken foliage!
   */
  spawnChopBurst(tree, chopInfo, isContinuousSaw = false) {
    const { impactWorld, blowDir, severed, radius, materialType = 'wood' } = chopInfo;
    const sp = tree.species;
    const sizeBoost = THREE.MathUtils.clamp(radius / 0.3, 0.65, 1.75);

    // Every iron chop showers welding sparks; stone chops flick sharp flint/quartz sparks!
    if (materialType === 'iron') {
      this.spawnCritBurst(impactWorld, blowDir, 0xffaa42, severed);
    } else if (materialType === 'stone') {
      this.spawnCritBurst(impactWorld, blowDir, 0xd4f4ff, severed);
    }

    // Continuous chainsaw runs at ~11-16 bites/s, so emit a tight lively stream per bite instead of flooding the pool!
    const baseChips = severed ? 36 : isContinuousSaw ? (this.isMobile ? 4 : 6) : 16;
    const chipCount = Math.round(baseChips * (isContinuousSaw ? Math.min(1.2, sizeBoost) : sizeBoost));
    const outX = -blowDir; // side of trunk that was cut open

    const tmpPos = this._tmpPos;
    const tmpVel = this._tmpVel;
    const tmpScale = this._tmpScale;

    for (let i = 0; i < chipCount; i++) {
      const isBark = i < chipCount * 0.28;
      const isLongSplinter = severed && i >= chipCount * 0.68;

      tmpPos.set(
        impactWorld.x + (Math.random() - 0.5) * 0.1,
        impactWorld.y + (Math.random() - 0.5) * 0.12,
        impactWorld.z + (Math.random() - 0.5) * 0.12
      );

      // Spray both outward from notch face AND forward-sideways along blade sweep
      const forwardSpray = Math.random() < 0.35;
      const dirX = forwardSpray
        ? blowDir * (0.4 + Math.random() * 0.8)
        : outX * (0.7 + Math.random() * 1.15);
      const speed = (2.1 + Math.random() * 3.4) * (severed ? 1.3 : 1.0);

      tmpVel.set(
        dirX * speed,
        1.1 + Math.random() * 2.8 + (severed ? 1.1 : 0),
        (0.35 + Math.random() * 1.15) * (Math.random() < 0.72 ? 1 : -0.6) * speed * 0.6
      );

      if (materialType === 'stone') {
        // Chunky angular granite shards & gravel chips
        const s = 0.026 + Math.random() * 0.036;
        tmpScale.set(s, s * (0.75 + Math.random() * 0.8), s * (0.7 + Math.random() * 0.6));
      } else if (materialType === 'iron') {
        // Sharp sheared metal flakes & thin steel shavings
        tmpScale.set(0.02 + Math.random() * 0.028, 0.05 + Math.random() * 0.06, 0.008 + Math.random() * 0.01);
      } else if (isLongSplinter) {
        tmpScale.set(0.018 + Math.random() * 0.016, 0.13 + Math.random() * 0.14, 0.012 + Math.random() * 0.012);
      } else if (isBark) {
        tmpScale.set(0.045 + Math.random() * 0.04, 0.055 + Math.random() * 0.045, 0.012 + Math.random() * 0.012);
      } else {
        tmpScale.set(0.025 + Math.random() * 0.032, 0.065 + Math.random() * 0.06, 0.016 + Math.random() * 0.018);
      }
      tmpScale.multiplyScalar(0.85 + sizeBoost * 0.25);

      this._spawnChip({
        pos: tmpPos,
        vel: tmpVel,
        scale: tmpScale,
        colorHex: isBark ? sp.barkChipColor : sp.chipColor,
        maxLife: 3.4 + Math.random() * 2.0,
      });
    }

    // Sawdust mist puffs erupting right from the bite
    const puffCount = severed ? 7 : isContinuousSaw ? 1 : 3;
    for (let i = 0; i < puffCount; i++) {
      tmpPos.set(
        impactWorld.x + (Math.random() - 0.5) * 0.14,
        impactWorld.y + (Math.random() - 0.5) * 0.1,
        impactWorld.z + 0.08
      );
      tmpVel.set(
        outX * (0.6 + Math.random() * 1.3),
        0.35 + Math.random() * 0.7,
        0.5 + Math.random() * 0.7
      );
      this._spawnPuff({
        pos: tmpPos,
        vel: tmpVel,
        startScale: 0.22 * sizeBoost,
        endScale: (severed ? 1.35 : 0.82) * sizeBoost,
        maxOpacity: severed ? 0.52 : 0.34,
        colorHex: sp.chipColor,
        maxLife: severed ? 0.75 : 0.52,
      });
    }

    // Shake loose fluttering canopy leaves / pine needles from high overhead!
    const baseLeaves = severed ? 24 : isContinuousSaw ? (this.isMobile ? 2 : 3) : 8;
    const leafCount = Math.round(baseLeaves * Math.min(1.5, sizeBoost));
    const canopyPt = this._tmpCanopy;
    for (let i = 0; i < leafCount; i++) {
      tree.getRandomCanopyWorldPoint(canopyPt);
      tmpVel.set(
        blowDir * (0.4 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.8,
        -0.4 - Math.random() * 0.8,
        (Math.random() - 0.5) * 0.9
      );
      const col = sp.leafColors[i % sp.leafColors.length];
      this._spawnLeaf({
        pos: canopyPt,
        vel: tmpVel,
        colorHex: col,
        scale: sp.canopyType === 'conifer' ? 0.55 + Math.random() * 0.35 : 0.85 + Math.random() * 0.55,
        maxLife: 3.6 + Math.random() * 2.0,
      });
    }
  }

  /**
   * Massive forest-floor crash burst when the felled tree slams onto the ground!
   */
  spawnGroundCrash(tree, crashPos, mass, fallDirXZ) {
    const sp = tree.species;
    const scale = THREE.MathUtils.clamp(mass, 0.7, 2.3);
    const tmpPos = new THREE.Vector3();
    const tmpVel = new THREE.Vector3();

    const matType = tree.materialType || 'wood';
    const cloudColor = matType === 'stone' ? 0xb4c0c4 : matType === 'iron' ? 0x70645c : 0xc9b796;

    // Iron pillars scatter sparks when crashing into the earth!
    if (matType === 'iron') {
      this.spawnCritBurst(crashPos, fallDirXZ.x >= 0 ? 1 : -1, 0xffaa42, true);
    }

    // Billowing ground dust & leaf litter clouds along the fallen trunk & crown
    const cloudCount = Math.round(11 * scale);
    for (let i = 0; i < cloudCount; i++) {
      const along = (Math.random() - 0.35) * tree.height * 0.48;
      const perp = (Math.random() - 0.5) * 2.4 * scale;
      tmpPos.set(
        crashPos.x + fallDirXZ.x * along - fallDirXZ.y * perp,
        0.22 + Math.random() * 0.45,
        crashPos.z + fallDirXZ.y * along + fallDirXZ.x * perp
      );
      tmpVel.set(
        (Math.random() - 0.5) * 2.2,
        0.9 + Math.random() * 1.9 * Math.sqrt(scale),
        (Math.random() - 0.5) * 2.2
      );
      this._spawnPuff({
        pos: tmpPos,
        vel: tmpVel,
        startScale: 0.75 * Math.sqrt(scale),
        endScale: (2.6 + Math.random() * 1.6) * Math.sqrt(scale),
        maxOpacity: 0.48,
        colorHex: cloudColor,
        maxLife: 1.05 + Math.random() * 0.55,
      });
    }

    // Explosive shower of detached leaves/needles bursting upward from crashed crown
    const leafBurst = Math.round(48 * Math.min(1.8, scale));
    for (let i = 0; i < leafBurst; i++) {
      const along = (Math.random() - 0.2) * tree.height * 0.45;
      const perp = (Math.random() - 0.5) * 3.2;
      tmpPos.set(
        crashPos.x + fallDirXZ.x * along - fallDirXZ.y * perp,
        0.35 + Math.random() * 1.2,
        crashPos.z + fallDirXZ.y * along + fallDirXZ.x * perp
      );
      tmpVel.set(
        (Math.random() - 0.5) * 4.5,
        2.2 + Math.random() * 4.2 * Math.sqrt(scale),
        (Math.random() - 0.5) * 4.5
      );
      const col = sp.leafColors[i % sp.leafColors.length];
      this._spawnLeaf({
        pos: tmpPos,
        vel: tmpVel,
        colorHex: col,
        scale: sp.canopyType === 'conifer' ? 0.65 + Math.random() * 0.4 : 0.95 + Math.random() * 0.65,
        maxLife: 3.0 + Math.random() * 2.2,
      });
    }

    // Small twig & dirt clods jumping off the forest floor
    const clodCount = Math.round(14 * scale);
    const tmpScale = new THREE.Vector3();
    for (let i = 0; i < clodCount; i++) {
      tmpPos.set(
        crashPos.x + (Math.random() - 0.5) * 3.0,
        0.18,
        crashPos.z + (Math.random() - 0.5) * 3.0
      );
      tmpVel.set(
        (Math.random() - 0.5) * 4.0,
        2.0 + Math.random() * 3.5,
        (Math.random() - 0.5) * 4.0
      );
      tmpScale.set(0.03 + Math.random() * 0.04, 0.03 + Math.random() * 0.08, 0.03 + Math.random() * 0.04);
      this._spawnChip({
        pos: tmpPos,
        vel: tmpVel,
        scale: tmpScale,
        colorHex: sp.barkChipColor,
        maxLife: 2.5,
      });
    }
  }

  update(dt, elapsed) {
    let chipsDirty = false;
    for (let i = 0; i < this.maxChips; i++) {
      const c = this.chips[i];
      if (!c.active) continue;
      chipsDirty = true;
      c.life += dt;
      if (c.life >= c.maxLife) {
        c.active = false;
        this._dummy.scale.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.chipMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      // Gravity & single realistic bounce on forest floor
      if (c.pos.y > 0.03 || c.vel.y > 0) {
        c.vel.y -= 14.5 * dt;
        c.pos.addScaledVector(c.vel, dt);
        c.rot.x += c.angVel.x * dt;
        c.rot.y += c.angVel.y * dt;
        c.rot.z += c.angVel.z * dt;

        if (c.pos.y <= 0.03) {
          c.pos.y = 0.03;
          if (!c.bounced && Math.abs(c.vel.y) > 1.2) {
            c.bounced = true;
            c.vel.y = -c.vel.y * 0.28;
            c.vel.x *= 0.45;
            c.vel.z *= 0.45;
            c.angVel.multiplyScalar(0.45);
          } else {
            c.vel.set(0, 0, 0);
            c.angVel.set(0, 0, 0);
          }
        }
      }

      const fade = c.life > c.maxLife - 0.5 ? (c.maxLife - c.life) / 0.5 : 1;
      this._dummy.position.copy(c.pos);
      this._dummy.rotation.copy(c.rot);
      this._dummy.scale.copy(c.scale).multiplyScalar(Math.max(0.001, fade));
      this._dummy.updateMatrix();
      this.chipMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (chipsDirty) this.chipMesh.instanceMatrix.needsUpdate = true;

    let leavesDirty = false;
    for (let i = 0; i < this.maxLeaves; i++) {
      const l = this.leaves[i];
      if (!l.active) continue;
      leavesDirty = true;
      l.life += dt;
      if (l.life >= l.maxLife) {
        l.active = false;
        this._dummy.scale.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.leafMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      if (l.pos.y > 0.04) {
        // Gentle fluttering leaf aerodynamics
        l.vel.y = THREE.MathUtils.damp(l.vel.y, -1.15, 2.8, dt);
        l.vel.x = THREE.MathUtils.damp(l.vel.x, Math.sin(elapsed * 3.1 + l.phase) * 0.85, 2.2, dt);
        l.vel.z = THREE.MathUtils.damp(l.vel.z, Math.cos(elapsed * 2.5 + l.phase) * 0.65, 2.2, dt);
        l.pos.addScaledVector(l.vel, dt);
        l.rot.x += dt * 2.6;
        l.rot.y += dt * 1.9;
        l.rot.z = Math.sin(elapsed * 4.5 + l.phase) * 0.9;
        if (l.pos.y < 0.04) {
          l.pos.y = 0.04;
          l.rot.x = -Math.PI * 0.5;
        }
      }

      const fade = l.life > l.maxLife - 0.6 ? (l.maxLife - l.life) / 0.6 : 1;
      this._dummy.position.copy(l.pos);
      this._dummy.rotation.copy(l.rot);
      this._dummy.scale.setScalar(l.scale * Math.max(0.001, fade));
      this._dummy.updateMatrix();
      this.leafMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (leavesDirty) this.leafMesh.instanceMatrix.needsUpdate = true;

    // Update soft sawdust / dust puffs
    for (const p of this.puffs) {
      if (!p.active) continue;
      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      p.vel.multiplyScalar(Math.exp(-2.8 * dt));
      p.sprite.position.addScaledVector(p.vel, dt);
      const s = THREE.MathUtils.lerp(p.startScale, p.endScale, 1 - Math.pow(1 - t, 2));
      p.sprite.scale.setScalar(s);
      p.sprite.material.opacity = p.maxOpacity * Math.pow(1 - t, 1.6);
    }

    // Update glowing crit / ember sparks
    let sparksDirty = false;
    for (let i = 0; i < this.maxSparks; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      sparksDirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this._dummy.scale.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      s.vel.y -= 9.5 * dt;
      s.pos.addScaledVector(s.vel, dt);
      const fade = 1 - s.life / s.maxLife;
      this._dummy.position.copy(s.pos);
      this._dummy.rotation.set(s.life * 9, s.life * 7, 0);
      this._dummy.scale.setScalar(s.scale * fade);
      this._dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (sparksDirty) this.sparkMesh.instanceMatrix.needsUpdate = true;
  }
}
