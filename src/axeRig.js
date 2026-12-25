import * as THREE from 'three';

/**
 * First-person felling axe rig using the CC0 Poly Haven `wooden_axe_02` model.
 * Uses exact quaternion pose slerping so BOTH left->right and right->left horizontal swings
 * align the steel cutting edge cleanly along the horizontal strike arc into the trunk.
 */
export class FirstPersonAxe {
  constructor(camera, axeScene) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    // Inner holder: centers the grip pivot at (0,0,0), handle along +Y, cutting blade along +Z
    this.axeHolder = new THREE.Group();
    this.root.add(this.axeHolder);

    if (axeScene) {
      const model = axeScene.clone(true);
      model.position.set(0, 0.25, 0);
      model.scale.setScalar(1.06);
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = false; // viewmodel stays crisp without self-shadow acne
          obj.receiveShadow = true;
          if (obj.material) {
            obj.material.envMapIntensity = 1.15;
          }
        }
      });
      this.axeHolder.add(model);
    } else {
      this.axeHolder.add(this._buildFallbackAxe());
    }

    // Subtle sunlit air-slash motion arc ribbon visible only at peak swing velocity
    this.slashMat = new THREE.MeshBasicMaterial({
      color: 0xfff6e0,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const slashGeo = new THREE.RingGeometry(0.42, 0.62, 24, 1, -0.55, 1.1);
    this.slashMesh = new THREE.Mesh(slashGeo, this.slashMat);
    this.slashMesh.position.set(0, -0.08, -0.78);
    this.slashMesh.rotation.x = Math.PI * 0.46;
    this.camera.add(this.slashMesh);

    // Precompute exact quaternion poses for idle, left->right chop, and right->left chop
    this._buildKeyPoses();

    // Animation state machine
    this.phase = 'idle'; // 'idle' | 'windup' | 'strike' | 'bite' | 'recover'
    this.phaseTime = 0;
    this.swingSide = 'right'; // 'left' (L->R) or 'right' (R->L)
    this.swingHeightNorm = 0; // [-1..+1] vertical aim offset for arbitrary-height chopping
    this.restSide = 'right';
    this.biteDuration = 0.045;
    this.impactFired = false;
    this.onImpact = null;
    this.dragPreview = 0; // [-1..1] subtle live anticipation during touch drag
    this.walkBobPhase = 0;
    this.walkBobAmp = 0;

    // Reusable working pose objects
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
   * Builds orientation quaternion for horizontal swing:
   * Base model has handle along +Y and cutting blade along +Z.
   * qHorizontal('left'): shaft points -Z (forward), cutting blade points +X (rightward, L->R chop!)
   * qHorizontal('right'): shaft points -Z (forward), cutting blade points -X (leftward, R->L chop!)
   */
  _makeSwingPose(posArr, yawY, pitchX, rollZ, bladeSide) {
    const qBase = new THREE.Quaternion();
    // Step 1: tip shaft (+Y) forward to (-Z); blade (+Z) goes to (+Y)
    const qTip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI * 0.5);
    // Step 2: roll blade (+Y) horizontally toward +X (left->right) or -X (right->left)
    const bladeRoll = bladeSide === 'left' ? -Math.PI * 0.5 : Math.PI * 0.5;
    const qBlade = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), bladeRoll);
    qBase.multiplyQuaternions(qBlade, qTip);

    // Step 3: apply arm sweep yaw (around world Y), pitch (X), and slight organic cant (Z)
    const qArm = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitchX, yawY, rollZ, 'YXZ'));
    const quat = new THREE.Quaternion().multiplyQuaternions(qArm, qBase);
    return { pos: new THREE.Vector3(...posArr), quat };
  }

  _buildKeyPoses() {
    // Comfortable lumberjack idle stances positioned cleanly to lower-right / lower-left
    // so the center trunk and carved notches remain 100% unobstructed!
    const makeIdle = (sideSign) => {
      // sideSign = +1 (right ready), -1 (left ready)
      const pos = new THREE.Vector3(0.43 * sideSign, -0.5, -0.54);
      // Base blade (+Z) -> rotate Y so edge faces forward-inward toward trunk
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

      // LEFT -> RIGHT horizontal chop (carves LEFT side of trunk)
      leftWindup: this._makeSwingPose([-0.5, -0.26, -0.34], 1.18, -0.04, 0.18, 'left'),
      leftImpact: this._makeSwingPose([-0.06, -0.17, -0.58], 0.16, 0.04, 0.12, 'left'),
      leftFollow: this._makeSwingPose([0.14, -0.22, -0.46], -0.18, 0.06, 0.1, 'left'),

      // RIGHT -> LEFT horizontal chop (carves RIGHT side of trunk)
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

  /**
   * Triggers a crisp horizontal chop from `side` at vertical height `heightNorm` (-1 low .. +1 high):
   * side === 'left' -> swings Left-to-Right into left side of trunk
   * side === 'right' -> swings Right-to-Left into right side of trunk
   */
  startSwing(side, biteDuration = 0.046, heightNorm = 0, onImpact = null) {
    this.swingSide = side;
    this.swingHeightNorm = THREE.MathUtils.clamp(heightNorm, -1.0, 1.15);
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
    // Slightly adapt axe resting X offset on narrow portrait phones so axe always stays richly visible
    const portraitXScale = isPortrait ? 0.62 : 1.0;

    if (this.phase === 'idle') {
      const base = this.restSide === 'right' ? this.poses.idleRight : this.poses.idleLeft;
      const breathY = Math.sin(elapsed * 2.1) * 0.008;
      const breathX = Math.cos(elapsed * 1.05) * 0.006;

      // Subtle walking carry bob while moving between trees
      const walkX = Math.sin(this.walkBobPhase) * 0.022 * this.walkBobAmp;
      const walkY = Math.abs(Math.cos(this.walkBobPhase)) * 0.026 * this.walkBobAmp;

      // Live touch-drag cocking anticipation
      const dragShift = -this.dragPreview * 0.08;

      this._targetPos.set(
        base.pos.x * portraitXScale + breathX + walkX + dragShift,
        base.pos.y + breathY - walkY,
        base.pos.z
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
      const dur = 0.082;
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / dur, 0, 1);
      const e = 1 - Math.pow(1 - t, 2.2); // crisp athletic pull-back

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
      const dur = 0.082;
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / dur, 0, 1);
      // Explosive accelerating whip straight into the wood
      const e = t * t * (2.6 - 1.6 * t);

      const imp = this.swingSide === 'left' ? this.poses.leftImpact : this.poses.rightImpact;
      this._applyHeightOffset(imp, portraitXScale, this._targetPos, this._targetQuat, false);
      this._curPos.lerpVectors(this._startPos, this._targetPos, Math.min(1, e));
      this._curQuat.slerpQuaternions(this._startQuat, this._targetQuat, Math.min(1, e));

      // Subtle curved sunlit motion streak matching the exact chopping height
      const slashAlpha = Math.sin(t * Math.PI) * 0.24;
      this.slashMat.opacity = slashAlpha;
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
      // Hitstop freeze with fierce high-frequency wood-bite vibration through the axe handle!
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
        // Settle subtly toward the side the swing carried across to (natural rhythm!)
        this.restSide = this.swingSide === 'left' ? 'right' : 'left';
      }
    } else if (this.phase === 'recover') {
      const dur = 0.21;
      this.phaseTime += dt;
      const t = THREE.MathUtils.clamp(this.phaseTime / dur, 0, 1);
      // Smooth springy pull-out from wood back to ready stance
      const e = 1 - Math.pow(1 - t, 3);

      const rest = this.restSide === 'right' ? this.poses.idleRight : this.poses.idleLeft;
      this._targetPos.set(rest.pos.x * portraitXScale, rest.pos.y, rest.pos.z);

      // Slight outward yank arc in the first half so you feel pulling the embedded steel free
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
