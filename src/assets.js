import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Loads CC0 Poly Haven assets (HDRI, axe model, fern models, PBR bark/floor maps),
 * photographic/botanical 1024px alpha-cutout leaf & pine-needle bough PBR sets,
 * and synthesizes concentric heartwood ring textures.
 */
export async function loadGameAssets(renderer, callbacks = null) {
  const onHdriReady = typeof callbacks === 'function' ? callbacks : callbacks?.onHdriReady || null;
  const onAxeReady = typeof callbacks === 'object' && callbacks ? callbacks.onAxeReady || null : null;
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const hdrLoader = new HDRLoader();

  const pendingPromises = [];
  const withTimeout = (promise, ms) =>
    Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);

  // Prioritize the lightweight hero CC0 axe model FIRST (with 1 automatic retry) before firing 26 texture fetches!
  let axeSceneResolved = null;
  const loadAxeUrl = './assets/models/wooden_axe_02/wooden_axe_02.gltf';
  const axePromise = gltfLoader
    .loadAsync(loadAxeUrl)
    .catch(() => gltfLoader.loadAsync(loadAxeUrl))
    .then((gltf) => {
      if (gltf && gltf.scene) {
        axeSceneResolved = gltf.scene;
        if (typeof onAxeReady === 'function') onAxeReady(gltf.scene);
      }
      return gltf;
    })
    .catch(() => null);

  const fernPromise = gltfLoader
    .loadAsync('./assets/models/fern_02/fern_02.gltf')
    .catch(() => null);

  const loadTex = (url, isColor, repeatX = 1, repeatY = 1, clamp = false) => {
    const clones = [];
    let settled = false;
    let resolveFn;
    const done = new Promise((res) => {
      resolveFn = res;
    });
    const finish = () => {
      if (settled) return;
      settled = true;
      resolveFn(tex);
    };
    const tex = texLoader.load(
      url,
      () => {
        tex.needsUpdate = true;
        for (const c of clones) {
          c.source = tex.source;
          c.needsUpdate = true;
        }
        finish();
      },
      undefined,
      () => finish()
    );
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    if (!clamp) tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAniso;
    tex._trackClone = (c) => clones.push(c);
    pendingPromises.push(done);
    return tex;
  };

  const loadPbrSet = (folder, rx = 1, ry = 1, hasMetal = false) => ({
    map: loadTex(`./assets/textures/${folder}/diff.jpg`, true, rx, ry),
    normalMap: loadTex(`./assets/textures/${folder}/nor.jpg`, false, rx, ry),
    roughnessMap: loadTex(`./assets/textures/${folder}/rough.jpg`, false, rx, ry),
    metalnessMap: hasMetal ? loadTex(`./assets/textures/${folder}/metal.jpg`, false, rx, ry) : null,
  });

  const clonePbrSet = (src, rx, ry) => {
    const cloneOne = (t) => {
      if (!t) return null;
      const c = t.clone();
      c.repeat.set(rx, ry);
      c.needsUpdate = true;
      if (t._trackClone) t._trackClone(c);
      return c;
    };
    return {
      map: cloneOne(src.map),
      normalMap: cloneOne(src.normalMap),
      roughnessMap: cloneOne(src.roughnessMap),
      metalnessMap: cloneOne(src.metalnessMap),
    };
  };

  const loadBoughSet = (name) => ({
    map: loadTex(`./assets/textures/foliage/${name}_diff.png`, true, 1, 1, true),
    normalMap: loadTex(`./assets/textures/foliage/${name}_nor.jpg`, false, 1, 1, true),
  });

  // Start all PBR texture fetches immediately (non-rejecting, progressively streamable)
  const pineBark = loadPbrSet('pine_bark', 1.6, 3.2);
  const platanusBark = loadPbrSet('bark_platanus', 1.5, 2.8);
  const cedarBark = loadPbrSet('chinese_cedar_bark', 1.8, 3.6);
  const worldTreeBark = clonePbrSet(cedarBark, 7.5, 16.0);
  const stoneRock = loadPbrSet('stone_rock', 1.8, 3.6);
  const ironMetal = loadPbrSet('iron_metal', 1.6, 3.2, true);
  const forestFloor = loadPbrSet('forest_leaves_02', 14, 14);
  const coniferBough = loadBoughSet('conifer_bough');
  const oakBough = loadBoughSet('oak_bough');
  const birchBough = loadBoughSet('birch_bough');
  const mapleBough = loadBoughSet('maple_bough');

  // Stream the 1.7MB HDRI asynchronously in the background so it NEVER delays opening the game!
  let hdri = null;
  const hdriPromise = hdrLoader
    .loadAsync('./assets/hdri/forest_clearing_1k.hdr')
    .then((env) => {
      if (!env) return null;
      env.mapping = THREE.EquirectangularReflectionMapping;
      hdri = env;
      if (typeof onHdriReady === 'function') onHdriReady(env);
      return env;
    })
    .catch(() => null);

  // Give hero axe model generous 7s priority wait (+ hot-swap callback if even slower!); cap other textures at 4.5s
  const [axeGltf, fernGltf] = await Promise.all([
    withTimeout(axePromise, 7000),
    withTimeout(fernPromise, 5000),
    withTimeout(Promise.all(pendingPromises), 4500),
    withTimeout(hdriPromise, 1200),
  ]);
  const axeSceneFinal = axeGltf ? axeGltf.scene : axeSceneResolved;

  // Extract individual fern clumps normalized to local origin
  const fernPrototypes = [];
  if (fernGltf) {
    fernGltf.scene.updateMatrixWorld(true);
    fernGltf.scene.children.forEach((child) => {
      const clone = child.clone(true);
      clone.position.set(0, 0, 0);
      clone.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material) {
            obj.material.side = THREE.DoubleSide;
            if (obj.material.alphaTest === 0) obj.material.alphaTest = 0.35;
          }
        }
      });
      fernPrototypes.push(clone);
    });
  }

  // Shared PBR bark materials per species (wood + CC0 stone + CC0 forged iron)
  const makeBarkMat = (
    set,
    tintHex,
    normalScale = 1.15,
    roughness = 0.92,
    metalness = 0.0,
    emissiveHex = 0x000000,
    emissiveIntensity = 0
  ) => {
    const opts = {
      color: new THREE.Color(tintHex),
      map: set.map,
      normalMap: set.normalMap,
      normalScale: new THREE.Vector2(normalScale, normalScale),
      roughnessMap: set.roughnessMap,
      roughness,
      metalness,
      emissive: new THREE.Color(emissiveHex),
      emissiveIntensity,
    };
    if (set.metalnessMap && metalness > 0) {
      opts.metalnessMap = set.metalnessMap;
    }
    return new THREE.MeshStandardMaterial(opts);
  };

  // Shared uniform driving gentle GPU wind flutter & World Tree golden grace pulse
  const foliageWindUniform = { value: 0 };

  const barkMaterials = {
    pine: makeBarkMat(pineBark, 0xd8c9b8, 1.35, 0.94),
    oak: makeBarkMat(pineBark, 0x9b8c7c, 1.5, 0.95),
    birch: makeBarkMat(platanusBark, 0xf2ece2, 0.85, 0.86),
    maple: makeBarkMat(platanusBark, 0xb8ad9e, 1.0, 0.9),
    cedar: makeBarkMat(cedarBark, 0xd4a486, 1.4, 0.92),
    redwood: makeBarkMat(cedarBark, 0xb97c5b, 1.55, 0.93),
    spirit: makeBarkMat(cedarBark, 0x4b5c66, 1.65, 0.88),
    // Stone forest trunks (CC0 Poly Haven cliff_side rock)
    stone_granite: makeBarkMat(stoneRock, 0xd8dfe3, 1.75, 0.9, 0.05),
    stone_basalt: makeBarkMat(stoneRock, 0x727f82, 1.9, 0.86, 0.09),
    stone_quartz: makeBarkMat(stoneRock, 0xe8eef0, 1.65, 0.76, 0.14, 0x163842, 0.24),
    // Iron forest trunks (CC0 Poly Haven metal_plate with real metalnessMap!)
    iron_cast: makeBarkMat(ironMetal, 0x9aa4ae, 1.5, 0.54, 0.88),
    iron_steel: makeBarkMat(ironMetal, 0xd4e2ee, 1.35, 0.36, 0.96),
    iron_forge: makeBarkMat(ironMetal, 0x7c726d, 1.65, 0.44, 0.92, 0x5c1a04, 0.34),
    // Colossal Golden Erdtree / Yggdrasil sculpted bark with shader-driven glowing golden veins & rim luminescence!
    world_tree: makeWorldTreeBarkMat(worldTreeBark, foliageWindUniform),
  };

  const makeFoliageMat = (
    set,
    tintHex,
    emissiveHex,
    roughness = 0.74,
    metalness = 0.0,
    windScale = 1.0,
    emissiveIntensity = 0.16
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tintHex),
      map: set.map,
      normalMap: set.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness,
      metalness,
      emissive: new THREE.Color(emissiveHex),
      emissiveIntensity,
    });
    if (windScale > 0.01) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = foliageWindUniform;
        shader.uniforms.uWindScale = { value: windScale };
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
             uniform float uWindTime;
             uniform float uWindScale;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             float flutterMask = clamp(uv.y, 0.0, 1.0) * uWindScale;
             vec4 wPos = modelMatrix * vec4(transformed, 1.0);
             float gust = sin(uWindTime * 2.1 + wPos.x * 0.75 + wPos.z * 0.55 + wPos.y * 0.35);
             float ripple = cos(uWindTime * 4.3 + wPos.x * 1.9 - wPos.z * 1.4);
             transformed.x += (gust * 0.055 + ripple * 0.018) * flutterMask;
             transformed.y += (ripple * 0.022) * flutterMask;
             transformed.z += (gust * 0.04) * flutterMask;`
          );
      };
    }
    return mat;
  };

  const foliageMaterials = {
    pine: makeFoliageMat(coniferBough, 0xdde8d6, 0x264824, 0.76),
    cedar: makeFoliageMat(coniferBough, 0xc8dcc4, 0x1e3c20, 0.78),
    redwood: makeFoliageMat(coniferBough, 0xbfd4b8, 0x1a381d, 0.78),
    oak: makeFoliageMat(oakBough, 0xe8f0da, 0x2b4a1c, 0.7),
    birch: makeFoliageMat(birchBough, 0xf2f7e2, 0x3f6422, 0.66),
    maple: makeFoliageMat(mapleBough, 0xffeede, 0x6b2c10, 0.68),
    spirit: makeFoliageMat(birchBough, 0x9ef7e6, 0x249e8a, 0.62),
    // Petrified Stone & Quartz-Moss canopies (rigid mineral boughs, cool slate-jade & crystal sheen)
    stone_granite: makeFoliageMat(oakBough, 0xa8b8b4, 0x2f3b39, 0.84, 0.12, 0.14, 0.14),
    stone_basalt: makeFoliageMat(coniferBough, 0x7b8f8b, 0x1f2d2c, 0.82, 0.16, 0.12, 0.14),
    stone_quartz: makeFoliageMat(birchBough, 0xc6eef2, 0x398c99, 0.54, 0.22, 0.18, 0.28),
    // Forged Iron & Tempered Steel blade-canopies (real high metalness HDRI glints!)
    iron_cast: makeFoliageMat(coniferBough, 0x9eb0be, 0x26323d, 0.36, 0.86, 0.16, 0.14),
    iron_steel: makeFoliageMat(oakBough, 0xd2e2f0, 0x3a4c5e, 0.26, 0.92, 0.18, 0.16),
    iron_forge: makeFoliageMat(coniferBough, 0xd8a884, 0x9c3d0c, 0.32, 0.84, 0.16, 0.34),
    // Radiant Elden Ring Golden Erdtree luminous leaf boughs
    world_tree: makeFoliageMat(birchBough, 0xffe47a, 0xff9e14, 0.44, 0.08, 0.75, 0.78),
  };

  // Reusable 3D arched crossed-frond botanical cluster geometries (zero flat squares, zero green balls!)
  const foliageGeos = {
    coniferFrond: createCurvedConiferFrondGeo(),
    broadleafCluster: createCurvedBroadleafClusterGeo(),
  };

  // Synthesize crisp fresh inner heartwood materials (concentric growth rings + fibrous wood grain)
  const heartwoodMaterials = {
    pine: createHeartwoodMaterial({
      sapwood: '#f0d8a8',
      heartwood: '#d9a464',
      ringDark: '#a56e35',
      cambium: '#5f4024',
      aniso: maxAniso,
    }),
    birch: createHeartwoodMaterial({
      sapwood: '#f7ead0',
      heartwood: '#e8cfa0',
      ringDark: '#bfa06e',
      cambium: '#735b3d',
      aniso: maxAniso,
    }),
    oak: createHeartwoodMaterial({
      sapwood: '#e7cf9e',
      heartwood: '#ba884e',
      ringDark: '#7a5024',
      cambium: '#4c341d',
      aniso: maxAniso,
    }),
    maple: createHeartwoodMaterial({
      sapwood: '#f3dec0',
      heartwood: '#d9a774',
      ringDark: '#9e683b',
      cambium: '#5e3d24',
      aniso: maxAniso,
    }),
    cedar: createHeartwoodMaterial({
      sapwood: '#f2d9b1',
      heartwood: '#c76f43',
      ringDark: '#873d1f',
      cambium: '#4f2817',
      aniso: maxAniso,
    }),
    redwood: createHeartwoodMaterial({
      sapwood: '#efd3a8',
      heartwood: '#b04e32',
      ringDark: '#6e2716',
      cambium: '#421e14',
      aniso: maxAniso,
    }),
    spirit: createHeartwoodMaterial({
      sapwood: '#a8f7e4',
      heartwood: '#ffd98a',
      ringDark: '#238a7c',
      cambium: '#1f323b',
      aniso: maxAniso,
      emissiveHex: 0x1f6b5e,
      emissiveIntensity: 0.42,
    }),
    // Fractured mineral/crystal interior cross-sections for Stone Forest trees
    stone_granite: createHeartwoodMaterial({
      sapwood: '#cfd6da',
      heartwood: '#9ea8ae',
      ringDark: '#697278',
      cambium: '#4b5257',
      aniso: maxAniso,
      roughness: 0.82,
      metalness: 0.08,
      style: 'stone',
    }),
    stone_basalt: createHeartwoodMaterial({
      sapwood: '#7e888e',
      heartwood: '#505960',
      ringDark: '#2f363c',
      cambium: '#22282d',
      aniso: maxAniso,
      roughness: 0.78,
      metalness: 0.14,
      emissiveHex: 0x262010,
      emissiveIntensity: 0.22,
      style: 'stone',
    }),
    stone_quartz: createHeartwoodMaterial({
      sapwood: '#dff5f8',
      heartwood: '#8fd2de',
      ringDark: '#4f8c9c',
      cambium: '#576870',
      aniso: maxAniso,
      roughness: 0.44,
      metalness: 0.24,
      emissiveHex: 0x1e5c6b,
      emissiveIntensity: 0.45,
      style: 'stone',
    }),
    // Gleaming freshly sheared raw steel / molten-core interiors for Iron Forest trees
    iron_cast: createHeartwoodMaterial({
      sapwood: '#d8e3ec',
      heartwood: '#a8b6c4',
      ringDark: '#5b6773',
      cambium: '#3a4148',
      aniso: maxAniso,
      roughness: 0.26,
      metalness: 0.92,
      style: 'iron',
    }),
    iron_steel: createHeartwoodMaterial({
      sapwood: '#eef5fc',
      heartwood: '#c4d4e4',
      ringDark: '#6f8194',
      cambium: '#4b5661',
      aniso: maxAniso,
      roughness: 0.18,
      metalness: 0.96,
      style: 'iron',
    }),
    iron_forge: createHeartwoodMaterial({
      sapwood: '#ffd49c',
      heartwood: '#ff7d26',
      ringDark: '#7a2c0e',
      cambium: '#36302e',
      aniso: maxAniso,
      roughness: 0.24,
      metalness: 0.84,
      emissiveHex: 0xd94e0c,
      emissiveIntensity: 0.85,
      style: 'iron',
    }),
    // Blinding liquid-gold Erdtree astral rings exposed inside the V-notch
    world_tree: createHeartwoodMaterial({
      sapwood: '#fff8cf',
      heartwood: '#ffc63e',
      ringDark: '#ba6b10',
      cambium: '#6e4514',
      aniso: maxAniso,
      roughness: 0.44,
      metalness: 0.24,
      emissiveHex: 0xffa824,
      emissiveIntensity: 1.05,
      style: 'wood',
    }),
  };

  const dustTexture = createSoftDustTexture();

  return {
    hdri,
    axeScene: axeSceneFinal,
    fernPrototypes,
    forestFloor,
    barkMaterials,
    foliageMaterials,
    foliageGeos,
    foliageWindUniform,
    heartwoodMaterials,
    dustTexture,
  };
}

/**
 * Gravity-arched, crossed 2-card 3D conifer pine/cedar bough frond.
 * Base anchored at (0,0,0), sweeps outward along +X while drooping slightly along -Y.
 */
function createCurvedConiferFrondGeo() {
  const parts = [];
  const makeCard = (rollAngle, liftY) => {
    const g = new THREE.PlaneGeometry(1.0, 1.35, 2, 2);
    // Anchor base at y=0, tip at y=1.35, then bend & sweep outward along +X
    g.translate(0, 0.675, 0);
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i); // lateral [-0.5..0.5]
      const ly = pos.getY(i); // length [0..1.35]
      const t = ly / 1.35;
      // Natural gentle upward cup laterally + graceful gravity droop along bough length
      const archZ = -t * t * 0.28 + (lx * lx) * 0.16;
      pos.setXYZ(i, lx, ly, archZ);
    }
    g.computeVertexNormals();
    // Tilt so stem runs from (0,0,0) outward along +X (with slight upward crown lift)
    g.rotateZ(-Math.PI * 0.44);
    g.rotateX(rollAngle);
    g.translate(0, liftY, 0);
    // Blend vertex normals slightly upward so sunlit needles wrap smoothly without dark harsh faces
    for (let i = 0; i < norm.count; i++) {
      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);
      const v = new THREE.Vector3(nx * 0.55, ny * 0.55 + 0.72, nz * 0.55).normalize();
      norm.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  };

  parts.push(makeCard(0.32, 0));
  parts.push(makeCard(-0.36, 0.04));
  // One horizontal wide layered needle fan card across the top
  const flat = makeCard(Math.PI * 0.5, 0.06);
  parts.push(flat);

  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * 3-card curved, crossed 3D botanical leaf-branchlet cluster with volumetric outward normals.
 * Looks full, organic, and richly backlit from every viewing angle (zero paper-flat look!).
 */
function createCurvedBroadleafClusterGeo() {
  const parts = [];
  const angles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];

  for (let k = 0; k < angles.length; k++) {
    const g = new THREE.PlaneGeometry(1.15, 1.15, 2, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      // Gentle dome curvature so each leafy sprig cups outward naturally
      const z = -(x * x + y * y) * 0.24;
      pos.setXYZ(i, x, y, z);
    }
    g.rotateX(0.28 * (k % 2 === 0 ? 1 : -1));
    g.rotateY(angles[k]);
    g.rotateZ((k - 1) * 0.22);

    // Spherical crown-outward normals so sunlight wraps naturally across the whole leaf cluster!
    g.computeVertexNormals();
    const norm = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3(pos.getX(i), pos.getY(i) + 0.45, pos.getZ(i)).normalize();
      norm.setXYZ(i, v.x, v.y, v.z);
    }
    parts.push(g);
  }

  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Procedural 512x512 inner wood cross-section & cut-plane PBR material:
 * realistic annual growth rings, subtle radial cracks/rays, fibrous texture, and cambium edge.
 */
function createHeartwoodMaterial({
  sapwood,
  heartwood,
  ringDark,
  cambium,
  aniso,
  roughness = 0.78,
  metalness = 0.0,
  emissiveHex = 0x000000,
  emissiveIntensity = 0,
  style = 'wood',
}) {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const cSap = new THREE.Color(sapwood);
  const cHeart = new THREE.Color(heartwood);
  const cRing = new THREE.Color(ringDark);
  const cCamb = new THREE.Color(cambium);
  const tmp = new THREE.Color();

  const img = ctx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const d = img.data;
  const bd = bImg.data;

  const p1 = 1.7, p2 = 3.1, p3 = 5.3;

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1;
      const rRaw = Math.hypot(nx, ny);
      const ang = Math.atan2(ny, nx);

      const wobble =
        0.025 * Math.sin(ang * 3 + p1) +
        0.015 * Math.cos(ang * 5 - p2) +
        0.008 * Math.sin(ang * 9 + p3);
      const r = rRaw + wobble;

      const heartMix = THREE.MathUtils.smoothstep(r, 0.25, 0.78);
      tmp.copy(cHeart).lerp(cSap, heartMix);

      const ringPhase = (r * (style === 'stone' ? 9.5 : 19.5) + r * r * 6.0) * Math.PI * 2;
      const ringWave =
        style === 'stone'
          ? Math.pow(0.5 + 0.5 * Math.sin(ringPhase + Math.sin(nx * 18) * 1.4), 2.2)
          : Math.pow(0.5 + 0.5 * Math.sin(ringPhase), 3.6);
      tmp.lerp(cRing, ringWave * (style === 'iron' ? 0.3 : 0.44));

      const ray =
        style === 'stone'
          ? Math.pow(Math.abs(Math.sin(nx * 24 + ny * 19 + Math.sin(r * 16))), 8) * 0.24
          : Math.pow(Math.abs(Math.sin(ang * 38 + Math.sin(r * 12) * 0.6)), 10) * 0.14;
      const fiberNoise =
        style === 'stone'
          ? (Math.sin(nx * 85 + ny * 62) * Math.cos(ny * 74 - nx * 48)) * 0.095
          : style === 'iron'
            ? Math.sin(nx * 190 + ny * 12) * 0.035
            : (Math.sin(nx * 140 + Math.sin(ny * 18) * 2.4) * 0.5 +
                Math.cos(ny * 95 + nx * 35) * 0.5) *
              0.045;
      const chisel = Math.sin(ny * 28 + nx * 5) * (style === 'iron' ? 0.042 : 0.025);

      tmp.offsetHSL(0, 0, fiberNoise + chisel - ray * 0.4);

      const edgeMix = THREE.MathUtils.smoothstep(r, 0.9, 1.02);
      tmp.lerp(cCamb, edgeMix * 0.72);

      const idx = (y * size + x) * 4;
      d[idx] = Math.min(255, Math.max(0, Math.round(tmp.r * 255)));
      d[idx + 1] = Math.min(255, Math.max(0, Math.round(tmp.g * 255)));
      d[idx + 2] = Math.min(255, Math.max(0, Math.round(tmp.b * 255)));
      d[idx + 3] = 255;

      const h = 128 + ringWave * 38 + fiberNoise * 420 + chisel * 560 - ray * 50;
      const bv = Math.min(255, Math.max(0, Math.round(h)));
      bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
      bd[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = aniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = aniso;

  return new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: style === 'stone' ? 0.036 : style === 'iron' ? 0.016 : 0.022,
    roughness,
    metalness,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(emissiveHex),
    emissiveIntensity,
  });
}

/**
 * Custom Elden Ring Erdtree × Marvel Yggdrasil golden trunk material:
 * Deep sculptural bronze-gold bark fissures infused with flowing liquid-gold energy veins
 * and translucent golden Fresnel rim backlight — zero overlapping cylinder/tube artifacts!
 */
function makeWorldTreeBarkMat(set, timeUniform) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc79546),
    map: set.map,
    normalMap: set.normalMap,
    normalScale: new THREE.Vector2(2.4, 2.4),
    roughnessMap: set.roughnessMap,
    roughness: 0.62,
    metalness: 0.28,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uErdTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vErdLocalPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vErdLocalPos = position;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uErdTime;
         varying vec3 vErdLocalPos;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float ang = atan(vErdLocalPos.z, vErdLocalPos.x);
         float y = vErdLocalPos.y;
         // Intertwining helical golden Yggdrasil / Erdtree energy channels along the braided bark!
         float braidA = sin(ang * 7.0 + y * 0.28 + sin(y * 0.65) * 0.45);
         float braidB = sin(ang * 11.0 - y * 0.22 + cos(y * 0.45) * 0.4);
         float veinA = smoothstep(0.76, 0.99, braidA);
         float veinB = smoothstep(0.82, 0.995, braidB);
         float fineBark = smoothstep(0.65, 0.98, sin(ang * 34.0 + y * 0.9 + sin(y * 2.1) * 0.8));
         // Living upward pulse of golden grace flowing from roots to celestial crown
         float pulse = 0.72 + 0.28 * sin(y * 0.45 - uErdTime * 1.9 + ang * 2.0);
         // Translucent golden Erdtree Fresnel rim backlight!
         vec3 viewDir = normalize(vViewPosition);
         float rim = pow(1.0 - clamp(abs(dot(normalize(normal), viewDir)), 0.0, 1.0), 2.1);
         float heightGlow = smoothstep(2.0, 38.0, y);

         vec3 goldDeep = vec3(0.72, 0.36, 0.04);
         vec3 goldBright = vec3(1.0, 0.82, 0.32);
         vec3 goldCore = vec3(1.0, 0.96, 0.72);

         // Darken deep bark troughs slightly for crisp sculptural contrast
         diffuseColor.rgb *= mix(0.62, 1.18, 0.5 + 0.5 * braidA);

         vec3 erdGlow = goldDeep * (0.28 + heightGlow * 0.35);
         erdGlow += goldBright * (veinA * 0.85 + veinB * 0.62 + fineBark * 0.22) * pulse;
         erdGlow += goldCore * rim * (0.65 + heightGlow * 0.75);
         totalEmissiveRadiance += erdGlow;`
      );
  };
  return mat;
}

function createSoftDustTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 248, 232, 0.92)');
  g.addColorStop(0.45, 'rgba(235, 218, 185, 0.46)');
  g.addColorStop(1, 'rgba(220, 200, 168, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
