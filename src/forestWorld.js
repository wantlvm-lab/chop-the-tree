import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Endless sunlit woodland clearing along the -Z forest trail.
 * Recycles flanking trees, ferns, mossy boulders, sun shafts, and ground seamlessly
 * as the player strides from one chopped tree to the next.
 */
export class ForestWorld {
  constructor(scene, assets, isMobile = false) {
    this.scene = scene;
    this.assets = assets;
    this.isMobile = isMobile;
    this.decorItems = [];
    this.bgTrees = [];
    this.shafts = [];
    this.swayTrees = [];
    this.motes = null;
    this.moteData = [];
    this.targetBiome = null;
    this.forestTheme = 'wood';
    this.rockMat = null;
    this._sunOffset = new THREE.Vector3(16, 26, -12);
    this._tmpSunPos = new THREE.Vector3();
    this._tmpColor = new THREE.Color();

    this._setupAtmosphere();
    this._setupLights();
    this._setupGround();
    this._setupSurroundingForest();
    this._setupSunShaftsAndMotes();
  }

  _setupAtmosphere() {
    this.scene.background = new THREE.Color(0xc8dec8);
    this.scene.fog = new THREE.FogExp2(0xc4d8c0, 0.029);

    if (this.assets.hdri) {
      this.scene.environment = this.assets.hdri;
      this.scene.environmentIntensity = 0.9;
      this.scene.environmentRotation.y = 0.65;
    }

    // Golden-twilight sky dome (expanded radius so 76m Erdtree never clips!)
    const skyGeo = new THREE.SphereGeometry(260, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x5a97cc) },
        uMid: { value: new THREE.Color(0xb6d6cc) },
        uHorizon: { value: new THREE.Color(0xd2e0c6) },
        uSunDir: { value: new THREE.Vector3(0.48, 0.66, -0.58).normalize() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.25, h));
          col = mix(col, uTop, smoothstep(0.22, 0.85, h));
          float sunDot = max(dot(normalize(vDir), uSunDir), 0.0);
          col += vec3(1.0, 0.93, 0.75) * pow(sunDot, 16.0) * 0.45;
          col += vec3(1.0, 0.97, 0.88) * pow(sunDot, 180.0) * 0.85;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);
  }

  _setupLights() {
    // Primary warm morning sun casting crisp shadows across the trunk & notch
    this.sunLight = new THREE.DirectionalLight(0xfff1d2, 2.75);
    this.sunLight.position.set(16, 26, -12);
    this.sunLight.castShadow = true;
    // Crisp 1024 shadow map on mobile (4x lower GPU heat over tight 14m hero frustum!) vs 2048 on desktop
    const shadowRes = this.isMobile ? 1024 : 2048;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    const sc = this.sunLight.shadow.camera;
    const frust = this.isMobile ? 14 : 16;
    sc.left = -frust;
    sc.right = frust;
    sc.top = frust + 2;
    sc.bottom = -frust;
    sc.near = 2;
    sc.far = 65;
    this.sunLight.shadow.bias = -0.0003;
    this.sunLight.shadow.normalBias = 0.028;
    this.sunLight.shadow.radius = 2.4;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool sky / warm mossy earth hemisphere bounce (prevents dark undersides!)
    this.hemiLight = new THREE.HemisphereLight(0xd2eeff, 0x6f7c4f, 1.08);
    this.scene.add(this.hemiLight);

    // Subtle warm woodland rim/fill light from front-left so the carved notch always reads sharply
    this.fillLight = new THREE.DirectionalLight(0xeef5ff, 0.72);
    this.fillLight.position.set(-10, 9, 12);
    this.scene.add(this.fillLight);
  }

  _setupGround() {
    const floorSize = 110;
    const segs = this.isMobile ? 44 : 72;
    const geo = new THREE.PlaneGeometry(floorSize, floorSize, segs, segs);
    geo.rotateX(-Math.PI / 2);

    // Subtle natural woodland contour: flat trail down x=0, soft mossy rise outside |x| > 3.5
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const colPath = new THREE.Color(0x9a886b);
    const colMoss = new THREE.Color(0x6d8253);
    const colDeep = new THREE.Color(0x52643d);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const bank = THREE.MathUtils.smoothstep(Math.abs(x), 3.0, 15.0);
      const hill =
        bank * (0.55 + 0.5 * Math.sin(x * 0.22) * Math.cos(z * 0.14)) +
        Math.sin(x * 0.65 + z * 0.45) * 0.06 * bank;
      pos.setY(i, hill);

      const trailMix = THREE.MathUtils.smoothstep(Math.abs(x), 1.4, 5.2);
      tmp.copy(colPath).lerp(colMoss, trailMix);
      if (bank > 0.5) tmp.lerp(colDeep, (bank - 0.5) * 0.6);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const ff = this.assets.forestFloor;
    const mat = new THREE.MeshStandardMaterial({
      map: ff.map,
      normalMap: ff.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: ff.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
      vertexColors: true,
    });

    // Two tiled ground slabs that leapfrog along -Z so terrain never ends and textures don't slide!
    this.groundSlabs = [];
    for (let i = 0; i < 2; i++) {
      const slab = new THREE.Mesh(geo, mat);
      slab.receiveShadow = true;
      slab.position.z = -i * floorSize;
      this.scene.add(slab);
      this.groundSlabs.push(slab);
    }
    this.slabSize = floorSize;
  }

  _setupSurroundingForest() {
    const barkMatPine = this.assets.barkMaterials.pine;
    const barkMatBirch = this.assets.barkMaterials.birch;
    const barkMatCedar = this.assets.barkMaterials.cedar;
    const barkMatOak = this.assets.barkMaterials.oak;

    const { pine: fPine, cedar: fCedar, birch: fBirch, oak: fOak, maple: fMaple } =
      this.assets.foliageMaterials;
    const frondGeo = this.assets.foliageGeos.coniferFrond;
    const leafGeo = this.assets.foliageGeos.broadleafCluster;

    this.rockMat = new THREE.MeshStandardMaterial({
      color: 0x6f7668,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true,
    });
    const rockMat = this.rockMat;

    // Build 8 richly detailed reusable botanical forest tree prototypes (ZERO green cones or spheres!)
    const mat4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const eul = new THREE.Euler();

    const makeBotanicalBgProto = (kind, seed) => {
      const trunkParts = [];
      const leafParts = [];
      const h = kind === 'conifer' ? 12.5 + (seed % 5) * 1.4 : 10.5 + (seed % 4) * 1.2;
      const r = 0.24 + (seed % 4) * 0.05;

      const mainTrunk = new THREE.CylinderGeometry(r * 0.34, r * 1.15, h * (kind === 'conifer' ? 0.96 : 0.72), 7);
      mainTrunk.translate(0, h * (kind === 'conifer' ? 0.48 : 0.36), 0);
      trunkParts.push(mainTrunk);

      const pushFoliage = (base, px, py, pz, rx, ry, rz, sx, sy, sz) => {
        const g = base.clone();
        eul.set(rx, ry, rz, 'YXZ');
        q.setFromEuler(eul);
        pos.set(px, py, pz);
        scl.set(sx, sy, sz);
        mat4.compose(pos, q, scl);
        g.applyMatrix4(mat4);
        leafParts.push(g);
      };

      if (kind === 'conifer') {
        const tiers = 6;
        for (let t = 0; t < tiers; t++) {
          const frac = t / (tiers - 1);
          const y = h * (0.4 + frac * 0.54);
          const count = Math.max(3, Math.round(5.5 - frac * 2.2));
          const spread = (2.25 - frac * 1.45) * (0.9 + (seed % 3) * 0.1);
          for (let b = 0; b < count; b++) {
            const ang = (b / count) * Math.PI * 2 + t * 1.1 + seed;
            pushFoliage(
              frondGeo,
              Math.cos(ang) * r * 0.4,
              y,
              -Math.sin(ang) * r * 0.4,
              0,
              ang,
              -0.1 * (1 - frac),
              spread,
              spread * 0.9,
              spread
            );
          }
        }
        // Spire tip fronds
        for (let k = 0; k < 3; k++) {
          pushFoliage(frondGeo, 0, h * 0.92, 0, 0, k * 2.1 + seed, 0.95, 1.0, 1.0, 1.0);
        }
      } else {
        // Broadleaf / Birch / Maple with natural woody limbs & botanical leaf bough clusters
        const limbs = 5;
        for (let i = 0; i < limbs; i++) {
          const ang = (i / limbs) * Math.PI * 2 + seed * 0.8;
          const startY = h * (0.5 + (i % 2) * 0.09);
          const len = 2.4 + (i % 3) * 0.55;
          const tilt = 0.5 + (i % 2) * 0.16;

          const limb = new THREE.CylinderGeometry(r * 0.14, r * 0.4, len, 5);
          limb.translate(0, len * 0.5, 0);
          eul.set(0, ang, -tilt, 'YXZ');
          q.setFromEuler(eul);
          mat4.compose(new THREE.Vector3(0, startY, 0), q, new THREE.Vector3(1, 1, 1));
          limb.applyMatrix4(mat4);
          trunkParts.push(limb);

          const tip = new THREE.Vector3(0, len, 0).applyQuaternion(q);
          for (let c = 0; c < 3; c++) {
            const cs = 1.9 + ((i + c + seed) % 4) * 0.28;
            const ca = ang + c * 2.1;
            pushFoliage(
              leafGeo,
              tip.x + Math.cos(ca) * 0.65,
              startY + tip.y + (c - 1) * 0.45,
              tip.z - Math.sin(ca) * 0.65,
              (c - 1) * 0.22,
              ca,
              (i % 2 ? 1 : -1) * 0.18,
              cs,
              cs * 0.9,
              cs
            );
          }
        }
        // Top crown clusters
        for (let k = 0; k < 3; k++) {
          const cs = 2.25;
          pushFoliage(
            leafGeo,
            Math.cos(k * 2.1) * 0.7,
            h * 0.86 + k * 0.25,
            -Math.sin(k * 2.1) * 0.7,
            0.15,
            k * 2.1 + seed,
            0,
            cs,
            cs * 0.9,
            cs
          );
        }
      }

      const barkGeo = BufferGeometryUtils.mergeGeometries(trunkParts, false);
      trunkParts.forEach((g) => g.dispose());
      const folGeo = BufferGeometryUtils.mergeGeometries(leafParts, false);
      leafParts.forEach((g) => g.dispose());

      const barkMat =
        kind === 'birch'
          ? barkMatBirch
          : kind === 'oak'
            ? barkMatOak
            : kind === 'maple'
              ? barkMatBirch
              : seed % 2 === 0
                ? barkMatPine
                : barkMatCedar;
      const folMat =
        kind === 'birch'
          ? fBirch
          : kind === 'oak'
            ? fOak
            : kind === 'maple'
              ? fMaple
              : seed % 2 === 0
                ? fPine
                : fCedar;

      return { barkGeo, folGeo, barkMat, folMat };
    };

    const bgProtos = [
      makeBotanicalBgProto('conifer', 1),
      makeBotanicalBgProto('conifer', 2),
      makeBotanicalBgProto('conifer', 3),
      makeBotanicalBgProto('oak', 4),
      makeBotanicalBgProto('birch', 5),
      makeBotanicalBgProto('maple', 6),
    ];

    const spanZ = 95;
    this.forestSpanZ = spanZ;

    // Dense woodland framing with zero wasteful alpha-tested background shadow passes on mobile!
    const bgTreeCount = this.isMobile ? 42 : 68;
    for (let i = 0; i < bgTreeCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (4.4 + ((i * 23) % 24) * 1.05);
      const z = 14 - (i / bgTreeCount) * spanZ + Math.sin(i * 3.1) * 1.4;

      const proto = bgProtos[i % bgProtos.length];
      const tree = new THREE.Group();
      const barkMesh = new THREE.Mesh(proto.barkGeo, proto.barkMat);
      barkMesh.castShadow = !this.isMobile;
      barkMesh.receiveShadow = true;
      const folMesh = new THREE.Mesh(proto.folGeo, proto.folMat);
      folMesh.castShadow = !this.isMobile;
      folMesh.receiveShadow = true;
      tree.add(barkMesh, folMesh);

      const sc = 0.85 + ((i * 11) % 10) * 0.045;
      tree.scale.set(sc, sc * (0.92 + (i % 4) * 0.06), sc);
      tree.position.set(x, this._groundY(x, z) - 0.14, z);
      tree.rotation.y = (i * 1.618) % (Math.PI * 2);
      this.scene.add(tree);
      const bgEntry = {
        obj: tree,
        x,
        baseZ: z,
        barkMesh,
        folMesh,
        origBarkMat: proto.barkMat,
        origFolMat: proto.folMat,
        variant: i,
        theme: 'wood',
      };
      this.decorItems.push(bgEntry);
      this.bgTrees.push(bgEntry);
      this.swayTrees.push({ obj: tree, phase: i * 0.73, amp: 0.007 + (i % 4) * 0.0025 });
    }

    // Lush CC0 Poly Haven fern clumps lining the clearing edges (receive shadows; skip alpha-tested castShadow on mobile)
    if (this.assets.fernPrototypes.length > 0) {
      const fernCount = this.isMobile ? 22 : 40;
      for (let i = 0; i < fernCount; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (2.2 + ((i * 19) % 11) * 0.65);
        const z = 10 - (i / fernCount) * spanZ;
        const proto = this.assets.fernPrototypes[i % this.assets.fernPrototypes.length];
        const fern = proto.clone(true);
        if (this.isMobile) {
          fern.traverse((o) => {
            if (o.isMesh) o.castShadow = false;
          });
        }
        const s = 1.05 + ((i * 7) % 10) * 0.08;
        fern.scale.setScalar(s);
        fern.position.set(x, this._groundY(x, z) - 0.04, z);
        fern.rotation.y = i * 2.1;
        this.scene.add(fern);
        this.decorItems.push({ obj: fern, x, baseZ: z });
      }
    }

    // Mossy woodland rocks & boulders
    const rockGeo = new THREE.DodecahedronGeometry(0.55, 1);
    const rockCount = this.isMobile ? 12 : 18;
    for (let i = 0; i < rockCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (2.7 + ((i * 13) % 10) * 0.85);
      const z = 8 - (i / rockCount) * spanZ;
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.scale.set(
        0.7 + (i % 4) * 0.45,
        0.45 + (i % 3) * 0.25,
        0.75 + ((i + 2) % 4) * 0.35
      );
      rock.position.set(x, this._groundY(x, z) + 0.04, z);
      rock.rotation.set(i * 0.4, i * 1.1, i * 0.3);
      rock.castShadow = !this.isMobile;
      rock.receiveShadow = true;
      this.scene.add(rock);
      this.decorItems.push({ obj: rock, x, baseZ: z });
    }
  }

  _setupSunShaftsAndMotes() {
    // Soft diagonal morning light shafts filtering through canopy
    this.shaftMat = new THREE.MeshBasicMaterial({
      color: 0xfff5d4,
      transparent: true,
      opacity: 0.042,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shaftGeo = new THREE.PlaneGeometry(3.2, 24);
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(shaftGeo, this.shaftMat);
      m.position.set(-4 + (i % 3) * 4.2, 9.5, -5 - i * 8);
      m.rotation.set(0.18, 0.35, -0.34);
      this.scene.add(m);
      this.shafts.push({ mesh: m, offsetZ: -5 - i * 8, baseX: m.position.x });
    }

    // Floating sunlit pollen/dust motes
    const count = this.isMobile ? 55 : 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const mx = (Math.random() - 0.5) * 14;
      const my = 0.5 + Math.random() * 6.0;
      const mz = -Math.random() * 24 + 4;
      positions[i * 3] = mx;
      positions[i * 3 + 1] = my;
      positions[i * 3 + 2] = mz;
      this.moteData.push({
        baseX: mx,
        baseY: my,
        relZ: mz,
        phase: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.55,
      });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xfff3cc,
      map: this.assets.dustTexture,
      size: 0.12,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.motes = new THREE.Points(moteGeo, moteMat);
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
  }

  _groundY(x, z) {
    const bank = THREE.MathUtils.smoothstep(Math.abs(x), 3.0, 15.0);
    return (
      bank * (0.55 + 0.5 * Math.sin(x * 0.22) * Math.cos(z * 0.14)) +
      Math.sin(x * 0.65 + z * 0.45) * 0.06 * bank
    );
  }

  _applyThemeToBgTree(bt, theme) {
    if (!bt || bt.theme === theme) return;
    bt.theme = theme;
    const bm = this.assets.barkMaterials;
    const fm = this.assets.foliageMaterials;
    const v = bt.variant;
    if (theme === 'stone') {
      const k = v % 5 === 0 ? 'stone_quartz' : v % 2 === 0 ? 'stone_granite' : 'stone_basalt';
      bt.barkMesh.material = bm[k];
      bt.folMesh.material = fm[k];
    } else if (theme === 'iron') {
      const k = v % 5 === 0 ? 'iron_forge' : v % 2 === 0 ? 'iron_cast' : 'iron_steel';
      bt.barkMesh.material = bm[k];
      bt.folMesh.material = fm[k];
    } else if (theme === 'world_tree') {
      // Sacred twilight woods flanking the clearing while the ONE Golden Erdtree towers alone in center!
      bt.barkMesh.material = v % 3 === 0 ? bm.world_tree : bm.redwood;
      bt.folMesh.material = v % 2 === 0 ? fm.world_tree : fm.maple;
    } else if (theme === 'spirit') {
      if (v % 2 === 0) {
        bt.barkMesh.material = bm.spirit;
        bt.folMesh.material = fm.spirit;
      } else {
        bt.barkMesh.material = bt.origBarkMat;
        bt.folMesh.material = bt.origFolMat;
      }
    } else {
      bt.barkMesh.material = bt.origBarkMat;
      bt.folMesh.material = bt.origFolMat;
    }
  }

  /**
   * Smoothly transitions sky, fog, sun angle, lighting, god rays, boulders, and flanking forest
   * into Wood / Stone / Iron / Spirit themes!
   */
  setBiome(biome, immediate = false) {
    this.targetBiome = biome;
    const nextTheme = biome?.forestTheme || 'wood';
    this.forestTheme = nextTheme;
    if (immediate && biome) {
      this._blendBiome(1.0);
      for (const bt of this.bgTrees) {
        this._applyThemeToBgTree(bt, nextTheme);
      }
    } else {
      // Morph trees farther ahead in the mist immediately so approaching the new biome feels magical!
      const refZ = this.skyDome ? this.skyDome.position.z : 0;
      for (const bt of this.bgTrees) {
        if (bt.obj.position.z < refZ - 14) {
          this._applyThemeToBgTree(bt, nextTheme);
        }
      }
    }
  }

  _blendBiome(k) {
    const b = this.targetBiome;
    if (!b) return;
    const u = this.skyDome.material.uniforms;
    u.uTop.value.lerp(this._tmpColor.setHex(b.skyTop), k);
    u.uMid.value.lerp(this._tmpColor.setHex(b.skyMid), k);
    u.uHorizon.value.lerp(this._tmpColor.setHex(b.skyHorizon), k);

    this.scene.background.lerp(this._tmpColor.setHex(b.fogColor), k);
    this.scene.fog.color.lerp(this._tmpColor.setHex(b.fogColor), k);
    this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, b.fogDensity, k);

    this.sunLight.color.lerp(this._tmpColor.setHex(b.sunColor), k);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, b.sunIntensity, k);
    this._tmpSunPos.set(b.sunPos[0], b.sunPos[1], b.sunPos[2]);
    this._sunOffset.lerp(this._tmpSunPos, k);
    u.uSunDir.value.copy(this._sunOffset).normalize();

    this.hemiLight.color.lerp(this._tmpColor.setHex(b.hemiSky), k);
    this.hemiLight.groundColor.lerp(this._tmpColor.setHex(b.hemiGround), k);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, b.hemiIntensity, k);

    this.fillLight.color.lerp(this._tmpColor.setHex(b.fillColor), k);
    this.fillLight.intensity = THREE.MathUtils.lerp(this.fillLight.intensity, b.fillIntensity, k);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(
      this.scene.environmentIntensity,
      b.envIntensity,
      k
    );

    if (this.shaftMat) {
      this.shaftMat.color.lerp(this._tmpColor.setHex(b.shaftColor), k);
      this.shaftMat.opacity = THREE.MathUtils.lerp(this.shaftMat.opacity, b.shaftOpacity, k);
    }
    if (this.motes) {
      this.motes.material.color.lerp(this._tmpColor.setHex(b.moteColor), k);
    }
    if (this.rockMat) {
      const targetMetal = b.forestTheme === 'iron' ? 0.82 : b.forestTheme === 'stone' ? 0.14 : 0.04;
      const targetRough = b.forestTheme === 'iron' ? 0.42 : 0.9;
      const targetRockCol =
        b.forestTheme === 'iron' ? 0x5c646d : b.forestTheme === 'stone' ? 0x8b9599 : 0x6f7668;
      this.rockMat.color.lerp(this._tmpColor.setHex(targetRockCol), k);
      this.rockMat.metalness = THREE.MathUtils.lerp(this.rockMat.metalness, targetMetal, k);
      this.rockMat.roughness = THREE.MathUtils.lerp(this.rockMat.roughness, targetRough, k);
    }
  }

  update(playerZ, elapsed, dt = 0.016) {
    if (this.targetBiome) {
      this._blendBiome(1 - Math.exp(-1.15 * dt));
    }

    // Keep sky dome & directional sun shadow frustum centered on player's active clearing
    this.skyDome.position.set(0, 0, playerZ);
    this.sunLight.position.set(this._sunOffset.x, this._sunOffset.y, playerZ + this._sunOffset.z);
    this.sunLight.target.position.set(0, 1.0, playerZ - 3.0);
    this.sunLight.target.updateMatrixWorld();

    // Leapfrog ground slabs along -Z with zero texture sliding
    for (const slab of this.groundSlabs) {
      if (slab.position.z - playerZ > this.slabSize * 0.72) {
        slab.position.z -= this.slabSize * 2;
      }
    }

    // Recycle flanking trees, ferns, and boulders smoothly ahead of camera
    const behindCutoff = playerZ + 14;
    for (const item of this.decorItems) {
      if (item.obj.position.z > behindCutoff) {
        item.obj.position.z -= this.forestSpanZ;
        if (item.barkMesh) {
          this._applyThemeToBgTree(item, this.forestTheme);
        }
      }
    }

    // Gentle forest wind sway on surrounding canopy
    for (const st of this.swayTrees) {
      st.obj.rotation.z = Math.sin(elapsed * 0.9 + st.phase) * st.amp;
      st.obj.rotation.x = Math.cos(elapsed * 0.65 + st.phase) * st.amp * 0.6;
    }

    // Keep sunlit shafts drifting ahead in the clearing
    for (const s of this.shafts) {
      s.mesh.position.z = playerZ + s.offsetZ;
      s.mesh.position.x = s.baseX + Math.sin(elapsed * 0.35 + s.offsetZ) * 0.3;
    }

    // Animate sunlit forest pollen motes around player
    if (this.motes) {
      const pos = this.motes.geometry.attributes.position;
      for (let i = 0; i < this.moteData.length; i++) {
        const m = this.moteData[i];
        pos.setXYZ(
          i,
          m.baseX + Math.sin(elapsed * m.speed + m.phase) * 0.45,
          m.baseY + Math.cos(elapsed * m.speed * 0.7 + m.phase) * 0.28,
          playerZ + m.relZ
        );
      }
      pos.needsUpdate = true;
    }
  }
}
