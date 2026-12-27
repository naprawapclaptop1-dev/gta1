import * as THREE from 'three';
import type { CityLayout } from './city';

const MAX_BLDG_SHAFTS = 64;
const MAX_PALM_SHAFTS = 56;
const DUST_COUNT = 380;

// Reusable module-scope math helpers (zero per-frame GC)
const _up = new THREE.Vector3(0, 1, 0);
const _rayDir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _topColor = new THREE.Color();
const _botColor = new THREE.Color();
const _colGoldenTop = new THREE.Color(0xffcf6e);
const _colGoldenBot = new THREE.Color(0xff5a8a);
const _colDayTop = new THREE.Color(0xfff4de);
const _colDayBot = new THREE.Color(0xd6e8ff);
const _colDuskTop = new THREE.Color(0xff8c5a);
const _colDuskBot = new THREE.Color(0xc83e9e);
const _colFogMix = new THREE.Color(0xd6cfc8);

/**
 * Build a crossed 3-plane star beam geometry anchored at top (y = 0) extending downward to y = -1.
 * Three intersecting planes at 0°, 60°, and 120° keep shafts volumetric and seamless from every camera angle.
 */
function buildStarBeamGeometry(topWidth: number, botWidth: number, planes = 3): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let p = 0; p < planes; p++) {
    const ang = (p / planes) * Math.PI;
    const cx = Math.cos(ang);
    const cz = Math.sin(ang);
    const nx = -cz;
    const nz = cx;

    const base = p * 4;
    const hwTop = topWidth * 0.5;
    const hwBot = botWidth * 0.5;

    // 0: bottom-left, 1: bottom-right, 2: top-left, 3: top-right
    positions.push(
      -cx * hwBot, -1, -cz * hwBot,
      cx * hwBot, -1, cz * hwBot,
      -cx * hwTop, 0, -cz * hwTop,
      cx * hwTop, 0, cz * hwTop,
    );
    for (let k = 0; k < 4; k++) {
      normals.push(nx, 0, nz);
    }
    uvs.push(
      0, 0,
      1, 0,
      0, 1,
      1, 1,
    );
    indices.push(
      base, base + 1, base + 2,
      base + 1, base + 3, base + 2,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createShaftShaderMaterial(isPalm: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uTopColor: { value: new THREE.Color(0xffc978) },
      uBotColor: { value: new THREE.Color(0xff8e68) },
      uCamPos: { value: new THREE.Vector3() },
      uIsPalm: { value: isPalm ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aScale;
      varying vec2 vUv;
      varying float vSeed;
      varying float vCamDist;
      varying float vFacing;

      uniform vec3 uCamPos;

      void main() {
        vUv = uv;
        vSeed = aSeed;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 toCam = uCamPos - worldPos.xyz;
        vCamDist = length(toCam);
        vec3 viewDir = toCam / max(vCamDist, 0.001);

        mat3 nMat = mat3(modelMatrix) * mat3(instanceMatrix);
        vec3 worldNormal = normalize(nMat * normal);
        vFacing = abs(dot(worldNormal, viewDir));

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uTopColor;
      uniform vec3 uBotColor;
      uniform float uIsPalm;

      varying vec2 vUv;
      varying float vSeed;
      varying float vCamDist;
      varying float vFacing;

      float hash(float n) { return fract(sin(n) * 43758.5453); }

      void main() {
        if (uIntensity < 0.002) discard;

        // Soft bell-curve horizontal cross-section (zero hard plane edges)
        float edge = sin(vUv.x * 3.14159265);
        float radial = pow(max(edge, 0.0), uIsPalm > 0.5 ? 2.1 : 1.75);

        // Smooth top sky entry & ground mist dissipation
        float topFade = smoothstep(1.0, 0.66, vUv.y);
        float botFade = smoothstep(0.0, uIsPalm > 0.5 ? 0.28 : 0.22, vUv.y);
        float vGrad = topFade * botFade * (0.45 + 0.55 * vUv.y);

        // Architectural / palm-frond shadow striations creating distinct light streaks
        float streakFreq = uIsPalm > 0.5 ? 15.0 : 9.0;
        float sway = uIsPalm > 0.5 ? sin(uTime * 0.68 + vSeed * 19.0) * 0.45 : uTime * 0.03;
        float s1 = 0.5 + 0.5 * sin(vUv.x * streakFreq + vSeed * 13.7 + sway);
        float s2 = 0.5 + 0.5 * sin(vUv.x * (streakFreq * 1.93) - vSeed * 7.3 - sway * 0.7);
        float striations = uIsPalm > 0.5
          ? mix(0.28, 1.0, pow(s1 * 0.65 + s2 * 0.35, 1.5))
          : mix(0.38, 1.0, pow(s1 * 0.7 + s2 * 0.3, 1.25));

        // Subtle drifting tropical haze & humidity pockets along the beam axis
        float drift = 0.82 + 0.18 * sin(vUv.y * 8.5 - uTime * 0.35 + vSeed * 21.0);
        float mist = 0.88 + 0.12 * cos(vUv.y * 14.0 + vUv.x * 5.0 - uTime * 0.22);

        // Soft fade when viewing edge-on, too close to camera, or very far on horizon
        float facingFade = smoothstep(0.08, 0.52, vFacing);
        float nearFade = smoothstep(uIsPalm > 0.5 ? 3.5 : 8.0, uIsPalm > 0.5 ? 12.0 : 28.0, vCamDist);
        float farFade = 1.0 - smoothstep(uIsPalm > 0.5 ? 105.0 : 225.0, uIsPalm > 0.5 ? 165.0 : 340.0, vCamDist);

        float alpha = radial * vGrad * striations * drift * mist * facingFade * nearFade * farFade * uIntensity;
        if (alpha < 0.001) discard;

        vec3 col = mix(uBotColor, uTopColor, smoothstep(0.15, 0.92, vUv.y));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * World-space volumetric sun shafts streaming through city building gaps and palm canopies,
 * paired with camera-wrapped sunlit atmospheric dust/pollen motes (only 3 GPU draw calls total).
 */
export class VolumetricAtmosphere {
  public readonly group = new THREE.Group();

  private city: CityLayout;
  private bldgGeo: THREE.BufferGeometry;
  private bldgMat: THREE.ShaderMaterial;
  private bldgMesh: THREE.InstancedMesh;

  private palmGeo: THREE.BufferGeometry;
  private palmMat: THREE.ShaderMaterial;
  private palmMesh: THREE.InstancedMesh;

  private dustGeo: THREE.BufferGeometry;
  private dustMat: THREE.ShaderMaterial;
  private dustPoints: THREE.Points;

  private lastGridCenterX = Infinity;
  private lastGridCenterZ = Infinity;
  private lastPalmCenterX = Infinity;
  private lastPalmCenterZ = Infinity;

  private activeBldgAnchors: Array<{ x: number; z: number; topY: number; width: number; seed: number }> = [];
  private activePalmAnchors: Array<{ x: number; y: number; z: number; scale: number; seed: number }> = [];
  private lastSunKey = '';

  constructor(city: CityLayout) {
    this.city = city;
    this.group.name = 'VolumetricAtmosphere';

    // 1. Building-Gap Architectural Sun Shafts (1 InstancedMesh draw call)
    this.bldgGeo = buildStarBeamGeometry(1.0, 1.85, 3);
    const bldgSeeds = new Float32Array(MAX_BLDG_SHAFTS);
    const bldgScales = new Float32Array(MAX_BLDG_SHAFTS);
    for (let i = 0; i < MAX_BLDG_SHAFTS; i++) {
      bldgSeeds[i] = (i * 0.6180339887) % 1;
      bldgScales[i] = 0.85 + ((i * 0.37) % 0.35);
    }
    this.bldgGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(bldgSeeds, 1));
    this.bldgGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(bldgScales, 1));

    this.bldgMat = createShaftShaderMaterial(false);
    this.bldgMesh = new THREE.InstancedMesh(this.bldgGeo, this.bldgMat, MAX_BLDG_SHAFTS);
    this.bldgMesh.frustumCulled = false;
    this.bldgMesh.renderOrder = 2;
    this.bldgMesh.count = 0;
    this.group.add(this.bldgMesh);

    // 2. Palm-Canopy Dappled Sunbeams (1 InstancedMesh draw call)
    this.palmGeo = buildStarBeamGeometry(1.0, 2.35, 3);
    const palmSeeds = new Float32Array(MAX_PALM_SHAFTS);
    const palmScales = new Float32Array(MAX_PALM_SHAFTS);
    for (let i = 0; i < MAX_PALM_SHAFTS; i++) {
      palmSeeds[i] = (i * 0.75487766) % 1;
      palmScales[i] = 0.9 + ((i * 0.29) % 0.25);
    }
    this.palmGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(palmSeeds, 1));
    this.palmGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(palmScales, 1));

    this.palmMat = createShaftShaderMaterial(true);
    this.palmMesh = new THREE.InstancedMesh(this.palmGeo, this.palmMat, MAX_PALM_SHAFTS);
    this.palmMesh.frustumCulled = false;
    this.palmMesh.renderOrder = 3;
    this.palmMesh.count = 0;
    this.group.add(this.palmMesh);

    // 3. Camera-wrapped floating sunlit atmospheric dust/pollen motes (1 Points draw call)
    this.dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSeed = new Float32Array(DUST_COUNT);
    const dustSize = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
      const h1 = Math.sin(i * 12.9898 + 1.2) * 43758.5453;
      const h2 = Math.sin(i * 78.233 + 3.4) * 43758.5453;
      const h3 = Math.sin(i * 39.425 + 5.7) * 43758.5453;
      dustPos[i * 3 + 0] = (h1 - Math.floor(h1));
      dustPos[i * 3 + 1] = (h2 - Math.floor(h2));
      dustPos[i * 3 + 2] = (h3 - Math.floor(h3));
      dustSeed[i] = (i * 0.6180339) % 1;
      dustSize[i] = 1.6 + ((i * 0.43) % 2.4);
    }
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
    this.dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));

    this.dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uCamPos: { value: new THREE.Vector3() },
        uColor: { value: new THREE.Color(0xffd28c) },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        attribute float aSize;
        uniform float uTime;
        uniform vec3 uCamPos;
        varying float vAlpha;

        void main() {
          vec3 box = vec3(64.0, 22.0, 64.0);
          vec3 base = position * box;
          // Gentle lazy drift in warm breeze
          base.x += sin(uTime * 0.28 + aSeed * 19.0) * 1.8 + uTime * 0.55;
          base.y += sin(uTime * 0.42 + aSeed * 31.0) * 1.2 + uTime * 0.16;
          base.z += cos(uTime * 0.24 + aSeed * 13.0) * 1.8 + uTime * 0.32;

          // Wrap seamlessly around camera box so motes stay dense wherever the player drives
          vec3 wrapped = mod(base - (uCamPos - vec3(32.0, 2.0, 32.0)), box) + (uCamPos - vec3(32.0, 2.0, 32.0));
          wrapped.y = max(0.8, wrapped.y);

          vec4 mvPos = modelViewMatrix * vec4(wrapped, 1.0);
          float dist = max(1.0, -mvPos.z);
          gl_PointSize = clamp(aSize * (150.0 / dist), 1.5, 5.8);

          float twinkle = 0.55 + 0.45 * sin(uTime * (1.4 + aSeed * 1.9) + aSeed * 41.0);
          float distFade = smoothstep(2.0, 8.0, dist) * (1.0 - smoothstep(28.0, 46.0, dist));
          float hFade = smoothstep(0.8, 2.8, wrapped.y);
          vAlpha = twinkle * distFade * hFade;

          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uIntensity;
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.08, d);
          float a = glow * glow * vAlpha * uIntensity;
          if (a < 0.002) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });

    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.renderOrder = 4;
    this.group.add(this.dustPoints);
  }

  private refreshBuildingAnchors(fx: number, fz: number) {
    this.lastGridCenterX = fx;
    this.lastGridCenterZ = fz;
    const rc = this.city.roadCenters;
    if (!rc || rc.length === 0) return;

    const candidates: Array<{ x: number; z: number; distSq: number; seed: number }> = [];
    for (let i = 0; i < rc.length; i++) {
      const rx = rc[i];
      if (Math.abs(rx - fx) > 215) continue;
      for (let j = 0; j < rc.length; j++) {
        const rz = rc[j];
        if (Math.abs(rz - fz) > 215) continue;
        // Skip alternating intersections in far distance while preserving dense downtown corridors
        const dx = rx - fx;
        const dz = rz - fz;
        const distSq = dx * dx + dz * dz;
        if (distSq > 225 * 225) continue;
        const seed = Math.abs(Math.sin(rx * 0.071 + rz * 0.113) * 43758.5453) % 1;
        candidates.push({ x: rx, z: rz, distSq, seed });
      }
    }
    candidates.sort((a, b) => a.distSq - b.distSq);

    this.activeBldgAnchors.length = 0;
    const count = Math.min(MAX_BLDG_SHAFTS, candidates.length);
    for (let i = 0; i < count; i++) {
      const c = candidates[i];
      // Slight street-corridor offset so beams slice cleanly between opposing building facades
      const ox = (c.seed - 0.5) * 9.0;
      const oz = (((c.seed * 7.3) % 1) - 0.5) * 9.0;
      this.activeBldgAnchors.push({
        x: c.x + ox,
        z: c.z + oz,
        topY: 42 + c.seed * 26,
        width: 11.5 + c.seed * 9.5,
        seed: c.seed,
      });
    }
  }

  private refreshPalmAnchors(fx: number, fz: number) {
    this.lastPalmCenterX = fx;
    this.lastPalmCenterZ = fz;
    const palms = this.city.palmPositions;
    if (!palms || palms.length === 0) return;

    const maxDistSq = 150 * 150;
    const candidates: Array<{ x: number; y: number; z: number; scale: number; distSq: number; seed: number }> = [];
    for (let i = 0; i < palms.length; i++) {
      const p = palms[i];
      const dx = p.x - fx;
      const dz = p.z - fz;
      const distSq = dx * dx + dz * dz;
      if (distSq > maxDistSq) continue;
      candidates.push({
        x: p.x,
        y: p.y,
        z: p.z,
        scale: p.scale,
        distSq,
        seed: (i * 0.6180339) % 1,
      });
    }
    candidates.sort((a, b) => a.distSq - b.distSq);

    this.activePalmAnchors.length = 0;
    const count = Math.min(MAX_PALM_SHAFTS, candidates.length);
    for (let i = 0; i < count; i++) {
      const c = candidates[i];
      this.activePalmAnchors.push({
        x: c.x,
        y: c.y,
        z: c.z,
        scale: c.scale,
        seed: c.seed,
      });
    }
  }

  public update(
    elapsed: number,
    sunDir: THREE.Vector3,
    camPos: THREE.Vector3,
    followPos: THREE.Vector3,
    nightFactor: number,
    rainIntensity: number,
    fogIntensity: number,
  ) {
    // Only visible during daylight / golden hour / dawn / dusk (fades cleanly to zero at deep night & heavy storm)
    const elevMask = THREE.MathUtils.smoothstep(sunDir.y, -0.02, 0.14);
    const nightFade = 1 - THREE.MathUtils.smoothstep(nightFactor, 0.42, 0.80);
    const rainFade = 1 - rainIntensity * 0.72;
    const fogScatterBoost = 1 + fogIntensity * 0.35;
    const goldenPeak = Math.exp(-Math.pow((sunDir.y - 0.16) / 0.24, 2));

    const bldgIntensity =
      elevMask * nightFade * rainFade * fogScatterBoost * (0.032 + goldenPeak * 0.072);
    const palmIntensity =
      elevMask * nightFade * rainFade * fogScatterBoost * (0.038 + goldenPeak * 0.082);
    const dustIntensity =
      elevMask * nightFade * rainFade * (0.18 + goldenPeak * 0.38);

    const visible = bldgIntensity > 0.002;
    this.group.visible = visible;
    if (!visible) return;

    // Color palette synchronized to sun elevation (crisp sunlit gold midday -> rich amber-coral golden hour)
    const duskMix = THREE.MathUtils.smoothstep(nightFactor, 0.18, 0.56);
    _topColor.copy(_colDayTop).lerp(_colGoldenTop, goldenPeak).lerp(_colDuskTop, duskMix * 0.55);
    _botColor.copy(_colDayBot).lerp(_colGoldenBot, goldenPeak).lerp(_colDuskBot, duskMix * 0.65);
    if (fogIntensity > 0.05) {
      _topColor.lerp(_colFogMix, fogIntensity * 0.35);
      _botColor.lerp(_colFogMix, fogIntensity * 0.35);
    }

    this.bldgMat.uniforms.uTime.value = elapsed;
    this.bldgMat.uniforms.uIntensity.value = bldgIntensity;
    this.bldgMat.uniforms.uTopColor.value.copy(_topColor);
    this.bldgMat.uniforms.uBotColor.value.copy(_botColor);
    this.bldgMat.uniforms.uCamPos.value.copy(camPos);

    this.palmMat.uniforms.uTime.value = elapsed;
    this.palmMat.uniforms.uIntensity.value = palmIntensity;
    this.palmMat.uniforms.uTopColor.value.copy(_topColor);
    this.palmMat.uniforms.uBotColor.value.copy(_botColor);
    this.palmMat.uniforms.uCamPos.value.copy(camPos);

    this.dustMat.uniforms.uTime.value = elapsed;
    this.dustMat.uniforms.uIntensity.value = dustIntensity;
    this.dustMat.uniforms.uCamPos.value.copy(camPos);
    this.dustMat.uniforms.uColor.value.copy(_topColor);

    // Refresh anchor lists only when the player moves significantly
    let bldgDirty = false;
    if (Math.hypot(followPos.x - this.lastGridCenterX, followPos.z - this.lastGridCenterZ) > 36) {
      this.refreshBuildingAnchors(followPos.x, followPos.z);
      bldgDirty = true;
    }

    let palmDirty = false;
    if (Math.hypot(followPos.x - this.lastPalmCenterX, followPos.z - this.lastPalmCenterZ) > 20) {
      this.refreshPalmAnchors(followPos.x, followPos.z);
      palmDirty = true;
    }

    // Clamp beam vertical slope so shafts stay diagonal & grounded even right at horizon sunset
    const sunYClamped = Math.max(0.22, sunDir.y);
    _rayDir.set(sunDir.x, sunYClamped, sunDir.z).normalize();
    const sunKey = `${Math.round(_rayDir.x * 120)}:${Math.round(_rayDir.y * 120)}:${Math.round(_rayDir.z * 120)}`;
    const sunChanged = sunKey !== this.lastSunKey;
    if (sunChanged) this.lastSunKey = sunKey;

    if (bldgDirty || sunChanged) {
      // Geometry extends from y=0 down to y=-1, so align +Y with sunDir (pointing toward the sun!)
      _quat.setFromUnitVectors(_up, _rayDir);
      const count = this.activeBldgAnchors.length;
      for (let i = 0; i < count; i++) {
        const a = this.activeBldgAnchors[i];
        // Ray length along slope so shaft hits street level smoothly
        const length = Math.min(185, a.topY / _rayDir.y);
        _pos.set(a.x, a.topY, a.z);
        _scale.set(a.width * 1.18, length, a.width * 1.18);
        _mat4.compose(_pos, _quat, _scale);
        this.bldgMesh.setMatrixAt(i, _mat4);
      }
      this.bldgMesh.count = count;
      this.bldgMesh.instanceMatrix.needsUpdate = true;
    }

    if (palmDirty || sunChanged) {
      _quat.setFromUnitVectors(_up, _rayDir);
      const count = this.activePalmAnchors.length;
      for (let i = 0; i < count; i++) {
        const p = this.activePalmAnchors[i];
        const crownY = p.y + p.scale * 9.0;
        const length = Math.min(46, (crownY + 1.0) / _rayDir.y);
        const w = 3.8 * p.scale;
        _pos.set(p.x, crownY, p.z);
        _scale.set(w, length, w);
        _mat4.compose(_pos, _quat, _scale);
        this.palmMesh.setMatrixAt(i, _mat4);
      }
      this.palmMesh.count = count;
      this.palmMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose() {
    this.bldgGeo.dispose();
    this.bldgMat.dispose();
    this.palmGeo.dispose();
    this.palmMat.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.group.parent?.remove(this.group);
  }
}
