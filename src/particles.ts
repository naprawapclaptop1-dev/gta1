import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

const MAX_SMOKE = 280;
const MAX_SPARKS = 360;
const MAX_SKIDS = 360;

interface SmokeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  scaleStart: number;
  scaleEnd: number;
  opacityStart: number;
  rot: number;
  spin: number;
  r: number;
  g: number;
  b: number;
  additive: boolean;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  width: number;
  stretch: number;
  r: number;
  g: number;
  b: number;
  bounces: number;
}

const _camRight = new THREE.Vector3(1, 0, 0);
const _camUp = new THREE.Vector3(0, 1, 0);
const _camPos = new THREE.Vector3();
const _tmpMat4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _tmpColor = new THREE.Color();

/**
 * Zero-GC GPU Instanced particle & skidmark engine:
 * - 1 draw call for soft volumetric tire drift smoke (billboarded in vertex shader)
 * - 1 draw call for additive glowing drift & nitro embers
 * - 1 draw call for velocity-stretched incandescent HDR sparks with asphalt bounce
 * - 1 draw call for fading asphalt tire skidmarks
 */
export class DriftParticleSystem {
  private scene: THREE.Scene;

  // Normal-blended billowing tire smoke
  private smokeGeo: THREE.PlaneGeometry;
  private smokeMat: THREE.ShaderMaterial;
  private smokeInst: THREE.InstancedMesh;
  private smokePosScaleData = new Float32Array(MAX_SMOKE * 4);
  private smokeColAlphaData = new Float32Array(MAX_SMOKE * 4);
  private smokeRotAgeData = new Float32Array(MAX_SMOKE * 2);
  private smokePosScaleAttr: THREE.InstancedBufferAttribute;
  private smokeColAlphaAttr: THREE.InstancedBufferAttribute;
  private smokeRotAgeAttr: THREE.InstancedBufferAttribute;

  // Additive glowing nitro / afterburner / burnout heat haze
  private flameGeo: THREE.PlaneGeometry;
  private flameMat: THREE.ShaderMaterial;
  private flameInst: THREE.InstancedMesh;
  private flamePosScaleData = new Float32Array(MAX_SMOKE * 4);
  private flameColAlphaData = new Float32Array(MAX_SMOKE * 4);
  private flameRotAgeData = new Float32Array(MAX_SMOKE * 2);
  private flamePosScaleAttr: THREE.InstancedBufferAttribute;
  private flameColAlphaAttr: THREE.InstancedBufferAttribute;
  private flameRotAgeAttr: THREE.InstancedBufferAttribute;

  private smokePool: SmokeParticle[] = [];
  private smokeCursor = 0;

  // Velocity-stretched glowing HDR drift & impact sparks
  private sparkGeo: THREE.PlaneGeometry;
  private sparkMat: THREE.ShaderMaterial;
  private sparkInst: THREE.InstancedMesh;
  private sparkPosSizeData = new Float32Array(MAX_SPARKS * 4);
  private sparkVelLenData = new Float32Array(MAX_SPARKS * 4);
  private sparkHeatData = new Float32Array(MAX_SPARKS * 4);
  private sparkPosSizeAttr: THREE.InstancedBufferAttribute;
  private sparkVelLenAttr: THREE.InstancedBufferAttribute;
  private sparkHeatAttr: THREE.InstancedBufferAttribute;
  private sparkPool: SparkParticle[] = [];
  private sparkCursor = 0;

  // Single draw-call asphalt tire skidmark ring buffer with smooth fade
  private skidGeo: THREE.PlaneGeometry;
  private skidMat: THREE.ShaderMaterial;
  private skidInst: THREE.InstancedMesh;
  private skidAges = new Float32Array(MAX_SKIDS);
  private skidAlphaData = new Float32Array(MAX_SKIDS);
  private skidAlphaAttr: THREE.InstancedBufferAttribute;
  private skidActive = new Uint8Array(MAX_SKIDS);
  private skidCursor = 0;

  constructor(scene: THREE.Scene, textures: ProceduralTextures) {
    this.scene = scene;

    // 1. Smoke & additive exhaust pools
    const makeSmokeShader = (additive: boolean) =>
      new THREE.ShaderMaterial({
        uniforms: {
          tMap: { value: additive ? textures.glowSprite : textures.smokeSprite },
          uCamRight: { value: new THREE.Vector3(1, 0, 0) },
          uCamUp: { value: new THREE.Vector3(0, 1, 0) },
          uAmbientTint: { value: new THREE.Color(1, 1, 1) },
        },
        vertexShader: /* glsl */ `
          attribute vec4 aPosScale;
          attribute vec4 aColAlpha;
          attribute vec2 aRotAge;
          uniform vec3 uCamRight;
          uniform vec3 uCamUp;
          varying vec2 vUv;
          varying vec4 vColAlpha;
          varying float vAge;
          void main() {
            vUv = uv;
            vColAlpha = aColAlpha;
            vAge = aRotAge.y;
            float sc = aPosScale.w;
            if (sc <= 0.001 || aColAlpha.a <= 0.002) {
              gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
              return;
            }
            float c = cos(aRotAge.x);
            float s = sin(aRotAge.x);
            vec2 rotated = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * sc;
            vec3 worldPos = aPosScale.xyz + uCamRight * rotated.x + uCamUp * rotated.y;
            gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D tMap;
          uniform vec3 uAmbientTint;
          varying vec2 vUv;
          varying vec4 vColAlpha;
          varying float vAge;
          void main() {
            vec4 tex = texture2D(tMap, vUv);
            // Soft wispy radial dissipation as smoke expands
            vec2 p = vUv * 2.0 - 1.0;
            float radial = length(p);
            float wisp = 0.86 + 0.14 * sin(vUv.x * 13.0 + vAge * 4.0) * cos(vUv.y * 11.0 - vAge * 3.0);
            float dissolve = smoothstep(1.0, max(0.05, 1.0 - vAge * 0.58), radial * wisp);
            float alpha = tex.a * vColAlpha.a * dissolve;
            if (alpha <= 0.004) discard;
            vec3 col = tex.rgb * vColAlpha.rgb * uAmbientTint;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        toneMapped: !additive,
      });

    this.smokeGeo = new THREE.PlaneGeometry(1, 1);
    this.smokePosScaleAttr = new THREE.InstancedBufferAttribute(this.smokePosScaleData, 4);
    this.smokePosScaleAttr.setUsage(THREE.DynamicDrawUsage);
    this.smokeColAlphaAttr = new THREE.InstancedBufferAttribute(this.smokeColAlphaData, 4);
    this.smokeColAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.smokeRotAgeAttr = new THREE.InstancedBufferAttribute(this.smokeRotAgeData, 2);
    this.smokeRotAgeAttr.setUsage(THREE.DynamicDrawUsage);
    this.smokeGeo.setAttribute('aPosScale', this.smokePosScaleAttr);
    this.smokeGeo.setAttribute('aColAlpha', this.smokeColAlphaAttr);
    this.smokeGeo.setAttribute('aRotAge', this.smokeRotAgeAttr);

    this.smokeMat = makeSmokeShader(false);
    this.smokeInst = new THREE.InstancedMesh(this.smokeGeo, this.smokeMat, MAX_SMOKE);
    this.smokeInst.frustumCulled = false;
    this.smokeInst.renderOrder = 6;
    this.smokeInst.count = MAX_SMOKE;
    this.scene.add(this.smokeInst);

    this.flameGeo = new THREE.PlaneGeometry(1, 1);
    this.flamePosScaleAttr = new THREE.InstancedBufferAttribute(this.flamePosScaleData, 4);
    this.flamePosScaleAttr.setUsage(THREE.DynamicDrawUsage);
    this.flameColAlphaAttr = new THREE.InstancedBufferAttribute(this.flameColAlphaData, 4);
    this.flameColAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.flameRotAgeAttr = new THREE.InstancedBufferAttribute(this.flameRotAgeData, 2);
    this.flameRotAgeAttr.setUsage(THREE.DynamicDrawUsage);
    this.flameGeo.setAttribute('aPosScale', this.flamePosScaleAttr);
    this.flameGeo.setAttribute('aColAlpha', this.flameColAlphaAttr);
    this.flameGeo.setAttribute('aRotAge', this.flameRotAgeAttr);

    this.flameMat = makeSmokeShader(true);
    this.flameInst = new THREE.InstancedMesh(this.flameGeo, this.flameMat, MAX_SMOKE);
    this.flameInst.frustumCulled = false;
    this.flameInst.renderOrder = 7;
    this.flameInst.count = MAX_SMOKE;
    this.scene.add(this.flameInst);

    for (let i = 0; i < MAX_SMOKE; i++) {
      this.smokePool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 1,
        scaleStart: 0.5,
        scaleEnd: 1.5,
        opacityStart: 0.5,
        rot: 0,
        spin: 0,
        r: 1,
        g: 1,
        b: 1,
        additive: false,
      });
    }

    // 2. Velocity-stretched incandescent HDR drift & collision sparks (1 draw call)
    this.sparkGeo = new THREE.PlaneGeometry(1, 1);
    this.sparkPosSizeAttr = new THREE.InstancedBufferAttribute(this.sparkPosSizeData, 4);
    this.sparkPosSizeAttr.setUsage(THREE.DynamicDrawUsage);
    this.sparkVelLenAttr = new THREE.InstancedBufferAttribute(this.sparkVelLenData, 4);
    this.sparkVelLenAttr.setUsage(THREE.DynamicDrawUsage);
    this.sparkHeatAttr = new THREE.InstancedBufferAttribute(this.sparkHeatData, 4);
    this.sparkHeatAttr.setUsage(THREE.DynamicDrawUsage);
    this.sparkGeo.setAttribute('aPosSize', this.sparkPosSizeAttr);
    this.sparkGeo.setAttribute('aVelLen', this.sparkVelLenAttr);
    this.sparkGeo.setAttribute('aHeat', this.sparkHeatAttr);

    this.sparkMat = new THREE.ShaderMaterial({
      uniforms: {
        uCamPos: { value: new THREE.Vector3() },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aPosSize;
        attribute vec4 aVelLen;
        attribute vec4 aHeat;
        uniform vec3 uCamPos;
        varying vec2 vUv;
        varying vec4 vHeat;
        void main() {
          vUv = uv;
          vHeat = aHeat;
          float width = aPosSize.w;
          if (width <= 0.0005 || aHeat.a <= 0.005) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }
          vec3 center = aPosSize.xyz;
          vec3 vel = aVelLen.xyz;
          float speed = length(vel);
          vec3 dir = speed > 0.05 ? vel / speed : vec3(0.0, 1.0, 0.0);
          vec3 toCam = normalize(uCamPos - center);
          vec3 side = cross(dir, toCam);
          float sLen = length(side);
          side = sLen > 0.001 ? side / sLen : vec3(1.0, 0.0, 0.0);
          float streakLen = max(width * 2.2, min(1.55, speed * aVelLen.w));
          vec3 worldPos = center + side * (position.x * width) + dir * (position.y * streakLen);
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec4 vHeat;
        void main() {
          float dx = abs(vUv.x - 0.5) * 2.0;
          float dy = abs(vUv.y - 0.5) * 2.0;
          // Razor-hot head tapering cleanly into an incandescent tail
          float radial = dx * dx + dy * dy * 0.85;
          if (radial > 1.0) discard;
          float core = exp(-dx * dx * 6.5) * smoothstep(1.0, 0.0, dy);
          float hotTip = exp(-pow(vUv.y - 0.72, 2.0) * 10.0) * exp(-dx * dx * 4.5);
          float intensity = (core * 1.45 + hotTip * 1.35) * vHeat.a;
          if (intensity <= 0.01) discard;
          // Boost HDR output (>1.5) so multi-pass neon bloom wraps sparks in warm fire glow!
          vec3 hotColor = mix(vHeat.rgb, vec3(1.85, 1.72, 1.35), clamp(hotTip * 0.72, 0.0, 1.0));
          gl_FragColor = vec4(hotColor * (1.35 + intensity * 1.65), clamp(intensity, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.sparkInst = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, MAX_SPARKS);
    this.sparkInst.frustumCulled = false;
    this.sparkInst.renderOrder = 8;
    this.sparkInst.count = MAX_SPARKS;
    this.scene.add(this.sparkInst);

    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparkPool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.4,
        width: 0.05,
        stretch: 0.045,
        r: 1,
        g: 0.8,
        b: 0.3,
        bounces: 0,
      });
    }

    // 3. Single draw-call persistent tire skidmark pool
    this.skidGeo = new THREE.PlaneGeometry(0.35, 1.15).rotateX(-Math.PI / 2);
    this.skidAlphaAttr = new THREE.InstancedBufferAttribute(this.skidAlphaData, 1);
    this.skidAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.skidGeo.setAttribute('aSkidAlpha', this.skidAlphaAttr);

    this.skidMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float aSkidAlpha;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vUv = uv;
          vAlpha = aSkidAlpha;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.01) discard;
          // Twin tire-tread rubber ribs with feathered edges
          float edgeX = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
          float tread = 0.78 + 0.22 * cos((vUv.x - 0.5) * 18.0);
          float edgeY = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
          float a = vAlpha * edgeX * edgeY * tread;
          if (a <= 0.01) discard;
          gl_FragColor = vec4(0.04, 0.045, 0.055, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

    this.skidInst = new THREE.InstancedMesh(this.skidGeo, this.skidMat, MAX_SKIDS);
    this.skidInst.frustumCulled = false;
    this.skidInst.renderOrder = 2;
    this.skidInst.count = MAX_SKIDS;
    _tmpMat4.makeTranslation(0, -40, 0);
    for (let i = 0; i < MAX_SKIDS; i++) {
      this.skidInst.setMatrixAt(i, _tmpMat4);
      this.skidAlphaData[i] = 0;
    }
    this.skidInst.instanceMatrix.needsUpdate = true;
    this.scene.add(this.skidInst);
  }

  public spawnSmoke(
    x: number,
    y: number,
    z: number,
    colorHex = 0xe8eaef,
    scale = 0.8,
    vx = (Math.random() - 0.5) * 1.8,
    vy = 1.1 + Math.random() * 1.0,
    vz = (Math.random() - 0.5) * 1.8,
    additive = false,
    maxAge = 0.65 + Math.random() * 0.35,
    opacity = 0.55,
  ) {
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % MAX_SMOKE;
    _tmpColor.setHex(colorHex);
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.maxAge = maxAge;
    p.scaleStart = scale;
    p.scaleEnd = scale * (additive ? 2.15 : 3.25);
    p.opacityStart = opacity;
    p.rot = Math.random() * Math.PI * 2;
    p.spin = (Math.random() - 0.5) * 2.4;
    p.r = _tmpColor.r;
    p.g = _tmpColor.g;
    p.b = _tmpColor.b;
    p.additive = additive;
  }

  /** High-detail tire drift plume reacting to slip velocity, direction & road turbulence */
  public spawnDriftSmokePlume(
    x: number,
    y: number,
    z: number,
    outVx: number,
    outVz: number,
    intensity: number,
    isBurnout = false,
  ) {
    const scale = THREE.MathUtils.lerp(0.62, 1.18, intensity) * (0.85 + Math.random() * 0.38);
    const shade = isBurnout ? 0xcfd6e2 : 0xeef2f7;
    this.spawnSmoke(
      x + (Math.random() - 0.5) * 0.28,
      y + Math.random() * 0.14,
      z + (Math.random() - 0.5) * 0.28,
      shade,
      scale,
      outVx + (Math.random() - 0.5) * 2.1,
      0.85 + intensity * 1.15 + Math.random() * 0.75,
      outVz + (Math.random() - 0.5) * 2.1,
      false,
      0.72 + intensity * 0.42 + Math.random() * 0.26,
      THREE.MathUtils.clamp(0.36 + intensity * 0.30, 0.25, 0.68),
    );
  }

  public spawnSparks(
    x: number,
    y: number,
    z: number,
    count = 6,
    baseVx = 0,
    baseVy = 2.6,
    baseVz = 0,
    spread = 11.0,
    colorA = 0xfff099,
    colorB = 0xff7b1c,
  ) {
    for (let i = 0; i < count; i++) {
      const sp = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
      _tmpColor.setHex(i % 3 === 0 ? colorA : colorB);
      sp.active = true;
      sp.x = x;
      sp.y = y;
      sp.z = z;
      sp.vx = baseVx + (Math.random() - 0.5) * spread;
      sp.vy = baseVy + Math.random() * 4.8;
      sp.vz = baseVz + (Math.random() - 0.5) * spread;
      sp.age = 0;
      sp.maxAge = 0.28 + Math.random() * 0.30;
      sp.width = 0.042 + Math.random() * 0.038;
      sp.stretch = 0.038 + Math.random() * 0.025;
      sp.r = _tmpColor.r;
      sp.g = _tmpColor.g;
      sp.b = _tmpColor.b;
      sp.bounces = 0;
    }
  }

  /** Streams incandescent drift & rim-scrape sparks shooting cleanly backward-outward along tire slip */
  public spawnDriftSparks(
    x: number,
    y: number,
    z: number,
    trailVx: number,
    trailVz: number,
    intensity: number,
    count = 3,
    isNitroFlame = false,
  ) {
    const colA = isNitroFlame ? 0x9ef6ff : 0xfff4ad;
    const colB = isNitroFlame ? 0x24b8ff : 0xff6e1a;
    for (let i = 0; i < count; i++) {
      const sp = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
      _tmpColor.setHex(i % 2 === 0 ? colA : colB);
      sp.active = true;
      sp.x = x + (Math.random() - 0.5) * 0.18;
      sp.y = y + Math.random() * 0.08;
      sp.z = z + (Math.random() - 0.5) * 0.18;
      sp.vx = trailVx * (0.75 + Math.random() * 0.48) + (Math.random() - 0.5) * 4.6;
      sp.vy = 1.4 + intensity * 2.8 + Math.random() * 3.2;
      sp.vz = trailVz * (0.75 + Math.random() * 0.48) + (Math.random() - 0.5) * 4.6;
      sp.age = 0;
      sp.maxAge = 0.24 + Math.random() * 0.28;
      sp.width = 0.036 + intensity * 0.026;
      sp.stretch = 0.044 + intensity * 0.024;
      sp.r = _tmpColor.r;
      sp.g = _tmpColor.g;
      sp.b = _tmpColor.b;
      sp.bounces = 0;
    }
  }

  /** Weapon-specific GPU-instanced particle muzzle flash (forward spark lance, side gas vents, powder smoke & RPG backblast) */
  public spawnMuzzleBurst(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    kind: 'pistol' | 'smg' | 'rifle' | 'shotgun' | 'rpg',
  ) {
    // Build orthonormal right vector perpendicular to fire direction
    const len = Math.hypot(dx, dy, dz) || 1;
    const fx = dx / len;
    const fy = dy / len;
    const fz = dz / len;
    let rx = fz;
    let rz = -fx;
    const rLen = Math.hypot(rx, rz);
    if (rLen > 0.001) {
      rx /= rLen;
      rz /= rLen;
    } else {
      rx = 1;
      rz = 0;
    }

    const pushSpark = (
      sx: number,
      sy: number,
      sz: number,
      vx: number,
      vy: number,
      vz: number,
      colHex: number,
      maxAge: number,
      width: number,
      stretch: number,
    ) => {
      const sp = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
      _tmpColor.setHex(colHex);
      sp.active = true;
      sp.x = sx;
      sp.y = sy;
      sp.z = sz;
      sp.vx = vx;
      sp.vy = vy;
      sp.vz = vz;
      sp.age = 0;
      sp.maxAge = maxAge;
      sp.width = width;
      sp.stretch = stretch;
      sp.r = _tmpColor.r;
      sp.g = _tmpColor.g;
      sp.b = _tmpColor.b;
      sp.bounces = 1; // keep muzzle sparks airy without noisy floor bounces
    };

    if (kind === 'rpg') {
      // Forward ignition fireball + fiery sparks
      for (let i = 0; i < 20; i++) {
        const spd = 8 + Math.random() * 14;
        const spread = 5.8;
        pushSpark(
          x + fx * 0.12,
          y + fy * 0.12,
          z + fz * 0.12,
          fx * spd + (Math.random() - 0.5) * spread,
          fy * spd + (Math.random() - 0.5) * spread + 0.6,
          fz * spd + (Math.random() - 0.5) * spread,
          i % 3 === 0 ? 0xfff6b8 : i % 2 === 0 ? 0xff9b28 : 0xff4316,
          0.14 + Math.random() * 0.14,
          0.075 + Math.random() * 0.055,
          0.052,
        );
      }
      // Massive rear backblast cone shooting opposite the launcher tube
      const bx = x - fx * 1.45;
      const by = y - fy * 1.45;
      const bz = z - fz * 1.45;
      for (let i = 0; i < 22; i++) {
        const spd = 12 + Math.random() * 16;
        const spread = 7.4;
        pushSpark(
          bx,
          by,
          bz,
          -fx * spd + (Math.random() - 0.5) * spread,
          -fy * spd + (Math.random() - 0.5) * spread + 0.8,
          -fz * spd + (Math.random() - 0.5) * spread,
          i % 2 === 0 ? 0xffcf6a : 0xff5a1f,
          0.22 + Math.random() * 0.22,
          0.068 + Math.random() * 0.05,
          0.048,
        );
      }
      this.spawnSmoke(x + fx * 0.3, y + fy * 0.3, z + fz * 0.3, 0xffaa44, 0.72, fx * 6, 1.4, fz * 6, true, 0.24, 0.78);
      this.spawnSmoke(bx, by, bz, 0xdfe4ee, 0.95, -fx * 8, 1.8, -fz * 8, false, 0.95, 0.65);
      this.spawnSmoke(bx - fx * 0.6, by, bz - fz * 0.6, 0xffb366, 0.78, -fx * 10, 1.2, -fz * 10, true, 0.26, 0.72);
      return;
    }

    if (kind === 'rifle') {
      // Crisp supersonic forward jet + twin angled muzzle-brake side gas jets
      for (let i = 0; i < 12; i++) {
        const spd = 14 + Math.random() * 14;
        const spread = 3.2;
        pushSpark(
          x + fx * 0.08,
          y + fy * 0.08,
          z + fz * 0.08,
          fx * spd + (Math.random() - 0.5) * spread,
          fy * spd + (Math.random() - 0.5) * spread,
          fz * spd + (Math.random() - 0.5) * spread,
          i % 2 === 0 ? 0xfff3b0 : 0xffa630,
          0.075 + Math.random() * 0.065,
          0.052 + Math.random() * 0.025,
          0.048,
        );
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const sSpd = 9 + Math.random() * 7;
          pushSpark(
            x,
            y,
            z,
            (rx * side * 0.85 + fx * 0.25) * sSpd + (Math.random() - 0.5) * 1.8,
            (Math.random() - 0.5) * 2.2,
            (rz * side * 0.85 + fz * 0.25) * sSpd + (Math.random() - 0.5) * 1.8,
            0xffd97a,
            0.06 + Math.random() * 0.04,
            0.042,
            0.042,
          );
        }
      }
      this.spawnSmoke(x + fx * 0.16, y + fy * 0.16, z + fz * 0.16, 0xffd27a, 0.34, fx * 4.5, 0.9, fz * 4.5, true, 0.12, 0.72);
      this.spawnSmoke(x + fx * 0.28, y + fy * 0.28, z + fz * 0.28, 0xe8edf5, 0.32, fx * 2.2, 1.4, fz * 2.2, false, 0.42, 0.38);
      return;
    }

    if (kind === 'shotgun') {
      for (let i = 0; i < 18; i++) {
        const spd = 9 + Math.random() * 11;
        const spread = 6.8;
        pushSpark(
          x + fx * 0.1,
          y + fy * 0.1,
          z + fz * 0.1,
          fx * spd + (Math.random() - 0.5) * spread,
          fy * spd + (Math.random() - 0.5) * spread,
          fz * spd + (Math.random() - 0.5) * spread,
          i % 3 === 0 ? 0xfff5c0 : 0xff6e24,
          0.11 + Math.random() * 0.09,
          0.062 + Math.random() * 0.032,
          0.046,
        );
      }
      this.spawnSmoke(x + fx * 0.22, y + fy * 0.22, z + fz * 0.22, 0xff9e4a, 0.58, fx * 4.8, 1.1, fz * 4.8, true, 0.16, 0.78);
      this.spawnSmoke(x + fx * 0.35, y + fy * 0.35, z + fz * 0.35, 0xd8dfe8, 0.68, fx * 2.5, 1.6, fz * 2.5, false, 0.65, 0.52);
      return;
    }

    // Pistol / SMG rapid bright spark cone
    const count = kind === 'smg' ? 9 : 7;
    const baseSpd = kind === 'smg' ? 12 : 10;
    for (let i = 0; i < count; i++) {
      const spd = baseSpd + Math.random() * 8;
      const spread = kind === 'smg' ? 3.8 : 2.8;
      pushSpark(
        x + fx * 0.06,
        y + fy * 0.06,
        z + fz * 0.06,
        fx * spd + (Math.random() - 0.5) * spread,
        fy * spd + (Math.random() - 0.5) * spread,
        fz * spd + (Math.random() - 0.5) * spread,
        i % 2 === 0 ? 0xfff2ad : 0xffb347,
        0.055 + Math.random() * 0.055,
        kind === 'smg' ? 0.04 : 0.045,
        0.04,
      );
    }
    this.spawnSmoke(x + fx * 0.14, y + fy * 0.14, z + fz * 0.14, 0xffd578, kind === 'smg' ? 0.26 : 0.28, fx * 3.4, 0.75, fz * 3.4, true, 0.09, 0.66);
  }

  public spawnSkidmark(x: number, z: number, yaw: number, intensity = 0.6) {
    const idx = this.skidCursor;
    this.skidCursor = (this.skidCursor + 1) % MAX_SKIDS;
    _tmpPos.set(x, 0.032, z);
    _tmpQuat.setFromAxisAngle(_upAxis, yaw);
    _tmpScale.set(1.0, 1.0, 1.0);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    this.skidInst.setMatrixAt(idx, _tmpMat4);
    this.skidInst.instanceMatrix.needsUpdate = true;
    this.skidActive[idx] = 1;
    this.skidAges[idx] = 0;
    this.skidAlphaData[idx] = THREE.MathUtils.clamp(0.32 + intensity * 0.36, 0.28, 0.65);
    this.skidAlphaAttr.needsUpdate = true;
  }

  public update(dt: number, camera: THREE.Camera | null, nightFactor: number, rainIntensity: number) {
    if (camera) {
      _camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      _camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
      camera.getWorldPosition(_camPos);
      (this.smokeMat.uniforms.uCamRight.value as THREE.Vector3).copy(_camRight);
      (this.smokeMat.uniforms.uCamUp.value as THREE.Vector3).copy(_camUp);
      (this.flameMat.uniforms.uCamRight.value as THREE.Vector3).copy(_camRight);
      (this.flameMat.uniforms.uCamUp.value as THREE.Vector3).copy(_camUp);
      (this.sparkMat.uniforms.uCamPos.value as THREE.Vector3).copy(_camPos);
    }

    // Subtly adapt smoke albedo to dusk/night ambient light so drift smoke doesn't glow unnaturally white at midnight
    const ambientBright = THREE.MathUtils.lerp(1.0, 0.56, nightFactor) * (1.0 - rainIntensity * 0.14);
    (this.smokeMat.uniforms.uAmbientTint.value as THREE.Color).setRGB(
      ambientBright * (1.0 + (1 - nightFactor) * 0.04),
      ambientBright * 0.99,
      ambientBright * (1.0 + nightFactor * 0.14),
    );

    const smokeDrag = Math.exp(-2.35 * dt);
    let smokeDirty = false;
    let flameDirty = false;

    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = this.smokePool[i];
      const o4 = i * 4;
      const o2 = i * 2;
      if (!p.active) {
        if (this.smokePosScaleData[o4 + 3] > 0) {
          this.smokePosScaleData[o4 + 3] = 0;
          this.smokeColAlphaData[o4 + 3] = 0;
          smokeDirty = true;
        }
        if (this.flamePosScaleData[o4 + 3] > 0) {
          this.flamePosScaleData[o4 + 3] = 0;
          this.flameColAlphaData[o4 + 3] = 0;
          flameDirty = true;
        }
        continue;
      }

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.smokePosScaleData[o4 + 3] = 0;
        this.smokeColAlphaData[o4 + 3] = 0;
        this.flamePosScaleData[o4 + 3] = 0;
        this.flameColAlphaData[o4 + 3] = 0;
        smokeDirty = true;
        flameDirty = true;
        continue;
      }

      p.vx *= smokeDrag;
      p.vz *= smokeDrag;
      p.vy += (p.additive ? 2.4 : 1.15) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;

      const t = p.age / p.maxAge;
      const easeOut = 1 - (1 - t) * (1 - t);
      const sc = THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, easeOut);
      // Smooth envelope: rapid rise + long natural fade
      const fadeIn = Math.min(1, t * 7.5);
      const fadeOut = Math.pow(1 - t, p.additive ? 1.55 : 1.25);
      const alpha = p.opacityStart * fadeIn * fadeOut;

      if (p.additive) {
        this.flamePosScaleData[o4] = p.x;
        this.flamePosScaleData[o4 + 1] = p.y;
        this.flamePosScaleData[o4 + 2] = p.z;
        this.flamePosScaleData[o4 + 3] = sc;
        this.flameColAlphaData[o4] = p.r;
        this.flameColAlphaData[o4 + 1] = p.g;
        this.flameColAlphaData[o4 + 2] = p.b;
        this.flameColAlphaData[o4 + 3] = alpha;
        this.flameRotAgeData[o2] = p.rot;
        this.flameRotAgeData[o2 + 1] = t;
        if (this.smokePosScaleData[o4 + 3] > 0) {
          this.smokePosScaleData[o4 + 3] = 0;
          smokeDirty = true;
        }
        flameDirty = true;
      } else {
        this.smokePosScaleData[o4] = p.x;
        this.smokePosScaleData[o4 + 1] = p.y;
        this.smokePosScaleData[o4 + 2] = p.z;
        this.smokePosScaleData[o4 + 3] = sc;
        this.smokeColAlphaData[o4] = p.r;
        this.smokeColAlphaData[o4 + 1] = p.g;
        this.smokeColAlphaData[o4 + 2] = p.b;
        this.smokeColAlphaData[o4 + 3] = alpha;
        this.smokeRotAgeData[o2] = p.rot;
        this.smokeRotAgeData[o2 + 1] = t;
        if (this.flamePosScaleData[o4 + 3] > 0) {
          this.flamePosScaleData[o4 + 3] = 0;
          flameDirty = true;
        }
        smokeDirty = true;
      }
    }

    if (smokeDirty) {
      this.smokePosScaleAttr.needsUpdate = true;
      this.smokeColAlphaAttr.needsUpdate = true;
      this.smokeRotAgeAttr.needsUpdate = true;
    }
    if (flameDirty) {
      this.flamePosScaleAttr.needsUpdate = true;
      this.flameColAlphaAttr.needsUpdate = true;
      this.flameRotAgeAttr.needsUpdate = true;
    }

    // Update glowing velocity-stretched sparks with real asphalt bounce physics
    let sparkDirty = false;
    const sparkDrag = Math.exp(-1.45 * dt);
    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = this.sparkPool[i];
      const o4 = i * 4;
      if (!sp.active) {
        if (this.sparkPosSizeData[o4 + 3] > 0) {
          this.sparkPosSizeData[o4 + 3] = 0;
          this.sparkHeatData[o4 + 3] = 0;
          sparkDirty = true;
        }
        continue;
      }
      sp.age += dt;
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        this.sparkPosSizeData[o4 + 3] = 0;
        this.sparkHeatData[o4 + 3] = 0;
        sparkDirty = true;
        continue;
      }

      sp.vy -= 21.5 * dt;
      sp.vx *= sparkDrag;
      sp.vz *= sparkDrag;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;

      // Asphalt ricochet bounce with tangential scatter!
      if (sp.y <= 0.045 && sp.vy < 0) {
        sp.y = 0.045;
        if (sp.bounces < 2 && Math.abs(sp.vy) > 1.2) {
          sp.vy = -sp.vy * (0.38 + Math.random() * 0.2);
          sp.vx = sp.vx * 0.72 + (Math.random() - 0.5) * 2.4;
          sp.vz = sp.vz * 0.72 + (Math.random() - 0.5) * 2.4;
          sp.bounces++;
        } else {
          sp.vy = 0;
          sp.vx *= 0.85;
          sp.vz *= 0.85;
        }
      }

      const t = sp.age / sp.maxAge;
      const lifeFade = Math.pow(1 - t, 1.35);
      // Cool sparks slightly from white-gold -> fiery amber -> deep red
      const coolG = sp.g * (1 - t * 0.45);
      const coolB = sp.b * (1 - t * 0.78);

      this.sparkPosSizeData[o4] = sp.x;
      this.sparkPosSizeData[o4 + 1] = sp.y;
      this.sparkPosSizeData[o4 + 2] = sp.z;
      this.sparkPosSizeData[o4 + 3] = sp.width * (1 - t * 0.45);
      this.sparkVelLenData[o4] = sp.vx;
      this.sparkVelLenData[o4 + 1] = sp.vy;
      this.sparkVelLenData[o4 + 2] = sp.vz;
      this.sparkVelLenData[o4 + 3] = sp.stretch;
      this.sparkHeatData[o4] = sp.r;
      this.sparkHeatData[o4 + 1] = coolG;
      this.sparkHeatData[o4 + 2] = coolB;
      this.sparkHeatData[o4 + 3] = lifeFade;
      sparkDirty = true;
    }
    if (sparkDirty) {
      this.sparkPosSizeAttr.needsUpdate = true;
      this.sparkVelLenAttr.needsUpdate = true;
      this.sparkHeatAttr.needsUpdate = true;
    }

    // Gradually fade older skidmarks after 14s so the ring buffer stays silky clean
    let skidDirty = false;
    for (let i = 0; i < MAX_SKIDS; i++) {
      if (!this.skidActive[i]) continue;
      this.skidAges[i] += dt;
      if (this.skidAges[i] > 14.0) {
        this.skidAlphaData[i] = Math.max(0, this.skidAlphaData[i] - dt * 0.14);
        if (this.skidAlphaData[i] <= 0.005) {
          this.skidAlphaData[i] = 0;
          this.skidActive[i] = 0;
        }
        skidDirty = true;
      }
    }
    if (skidDirty) {
      this.skidAlphaAttr.needsUpdate = true;
    }
  }

  public clear() {
    for (const p of this.smokePool) p.active = false;
    for (const s of this.sparkPool) s.active = false;
    this.smokePosScaleData.fill(0);
    this.smokeColAlphaData.fill(0);
    this.flamePosScaleData.fill(0);
    this.flameColAlphaData.fill(0);
    this.sparkPosSizeData.fill(0);
    this.sparkHeatData.fill(0);
    this.skidActive.fill(0);
    this.skidAlphaData.fill(0);
    this.smokePosScaleAttr.needsUpdate = true;
    this.flamePosScaleAttr.needsUpdate = true;
    this.sparkPosSizeAttr.needsUpdate = true;
    this.skidAlphaAttr.needsUpdate = true;
  }

  public dispose() {
    this.scene.remove(this.smokeInst);
    this.scene.remove(this.flameInst);
    this.scene.remove(this.sparkInst);
    this.scene.remove(this.skidInst);
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
    this.flameGeo.dispose();
    this.flameMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
  }
}
