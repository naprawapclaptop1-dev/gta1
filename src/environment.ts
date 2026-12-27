import * as THREE from 'three';
import type { CityLayout } from './city';
import { carPaintSunDir, vehicleEnvUniforms } from './models';

export type WeatherKind = 'clear' | 'fog' | 'rain' | 'storm';

export interface EnvironmentState {
  timeOfDay: number; // 0..24
  timeLabel: string; // "HH:MM PHASE"
  weather: WeatherKind;
  weatherLabel: string;
  nightFactor: number; // 0..1 (1 = deep night)
  lampLevel: number; // 0..1 (street lamps & neon ignition factor)
  rainIntensity: number; // 0..1
  fogIntensity: number; // 0..1
  lightningFlash: number; // 0..1
}

interface SkyKeyframe {
  hour: number;
  top: THREE.Color;
  mid: THREE.Color;
  low: THREE.Color;
  horizon: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  exposure: number;
  night: number;
}

const KEYFRAMES: SkyKeyframe[] = [
  {
    hour: 0,
    top: new THREE.Color(0x030716),
    mid: new THREE.Color(0x08132d),
    low: new THREE.Color(0x112042),
    horizon: new THREE.Color(0x1b2d4f),
    sunColor: new THREE.Color(0x88b4ff),
    sunIntensity: 0.72,
    hemiSky: new THREE.Color(0x28457a),
    hemiGround: new THREE.Color(0x0f121c),
    hemiIntensity: 0.34,
    rimColor: new THREE.Color(0x3a64b0),
    rimIntensity: 0.55,
    fogColor: new THREE.Color(0x0b1222),
    fogDensity: 0.00145,
    exposure: 0.98,
    night: 1.0,
  },
  {
    hour: 4.75,
    top: new THREE.Color(0x0a1736),
    mid: new THREE.Color(0x20325d),
    low: new THREE.Color(0x5a4668),
    horizon: new THREE.Color(0x9e6372),
    sunColor: new THREE.Color(0xffb48a),
    sunIntensity: 1.1,
    hemiSky: new THREE.Color(0x4a66a0),
    hemiGround: new THREE.Color(0x1d1a24),
    hemiIntensity: 0.44,
    rimColor: new THREE.Color(0x5d82cf),
    rimIntensity: 0.58,
    fogColor: new THREE.Color(0x463a4d),
    fogDensity: 0.0022,
    exposure: 0.95,
    night: 0.72,
  },
  {
    hour: 6.25,
    top: new THREE.Color(0x26549a),
    mid: new THREE.Color(0x6d82ba),
    low: new THREE.Color(0xf29674),
    horizon: new THREE.Color(0xffcca0),
    sunColor: new THREE.Color(0xffd2a8),
    sunIntensity: 1.45,
    hemiSky: new THREE.Color(0x88b4e6),
    hemiGround: new THREE.Color(0x2d2428),
    hemiIntensity: 0.48,
    rimColor: new THREE.Color(0x6bb4e8),
    rimIntensity: 0.36,
    fogColor: new THREE.Color(0x987b82),
    fogDensity: 0.0011,
    exposure: 0.86,
    night: 0.22,
  },
  {
    hour: 9.0,
    top: new THREE.Color(0x1b62c4),
    mid: new THREE.Color(0x4f9ee8),
    low: new THREE.Color(0x9cd6f8),
    horizon: new THREE.Color(0xdcf0ff),
    sunColor: new THREE.Color(0xfff1dc),
    sunIntensity: 1.95,
    hemiSky: new THREE.Color(0x96c4ee),
    hemiGround: new THREE.Color(0x3a3734),
    hemiIntensity: 0.56,
    rimColor: new THREE.Color(0x68bcf0),
    rimIntensity: 0.34,
    fogColor: new THREE.Color(0x9ebcd4),
    fogDensity: 0.00072,
    exposure: 0.84,
    night: 0.0,
  },
  {
    hour: 12.5,
    top: new THREE.Color(0x145ec4),
    mid: new THREE.Color(0x429ce8),
    low: new THREE.Color(0x92d2f8),
    horizon: new THREE.Color(0xddf2ff),
    sunColor: new THREE.Color(0xfff6e8),
    sunIntensity: 2.1,
    hemiSky: new THREE.Color(0x9ec8f2),
    hemiGround: new THREE.Color(0x3e3b38),
    hemiIntensity: 0.6,
    rimColor: new THREE.Color(0x6cc4f4),
    rimIntensity: 0.32,
    fogColor: new THREE.Color(0xa0bed6),
    fogDensity: 0.00062,
    exposure: 0.82,
    night: 0.0,
  },
  {
    hour: 15.5,
    top: new THREE.Color(0x194da8),
    mid: new THREE.Color(0x477ec9),
    low: new THREE.Color(0xc59f96),
    horizon: new THREE.Color(0xedc094),
    sunColor: new THREE.Color(0xffd6a4),
    sunIntensity: 2.22,
    hemiSky: new THREE.Color(0x8cb4ea),
    hemiGround: new THREE.Color(0x3a2e32),
    hemiIntensity: 0.56,
    rimColor: new THREE.Color(0x52c2ec),
    rimIntensity: 0.44,
    fogColor: new THREE.Color(0xb49690),
    fogDensity: 0.00066,
    exposure: 0.86,
    night: 0.04,
  },
  {
    hour: 17.5,
    top: new THREE.Color(0x1a1e62),
    mid: new THREE.Color(0x823674),
    low: new THREE.Color(0xe36252),
    horizon: new THREE.Color(0xf8a65a),
    sunColor: new THREE.Color(0xffc27e),
    sunIntensity: 2.15,
    hemiSky: new THREE.Color(0x8f74ca),
    hemiGround: new THREE.Color(0x3d2430),
    hemiIntensity: 0.56,
    rimColor: new THREE.Color(0x42c4f0),
    rimIntensity: 0.52,
    fogColor: new THREE.Color(0xa16678),
    fogDensity: 0.00066,
    exposure: 0.89,
    night: 0.18,
  },
  {
    hour: 18.35,
    top: new THREE.Color(0x13154d),
    mid: new THREE.Color(0x6b2868),
    low: new THREE.Color(0xc94664),
    horizon: new THREE.Color(0xe28150),
    sunColor: new THREE.Color(0xffa168),
    sunIntensity: 1.78,
    hemiSky: new THREE.Color(0x7056b8),
    hemiGround: new THREE.Color(0x321c2c),
    hemiIntensity: 0.50,
    rimColor: new THREE.Color(0x3eb0ec),
    rimIntensity: 0.50,
    fogColor: new THREE.Color(0x7a4560),
    fogDensity: 0.00074,
    exposure: 0.91,
    night: 0.38,
  },
  {
    hour: 19.3,
    top: new THREE.Color(0x0b1536),
    mid: new THREE.Color(0x2e2a60),
    low: new THREE.Color(0x883c68),
    horizon: new THREE.Color(0xc25a64),
    sunColor: new THREE.Color(0xff9c82),
    sunIntensity: 1.1,
    hemiSky: new THREE.Color(0x4e5ca0),
    hemiGround: new THREE.Color(0x1e1624),
    hemiIntensity: 0.42,
    rimColor: new THREE.Color(0x5278cc),
    rimIntensity: 0.44,
    fogColor: new THREE.Color(0x2e2036),
    fogDensity: 0.00095,
    exposure: 0.9,
    night: 0.64,
  },
  {
    hour: 21.5,
    top: new THREE.Color(0x04091c),
    mid: new THREE.Color(0x0c1838),
    low: new THREE.Color(0x192546),
    horizon: new THREE.Color(0x242c4c),
    sunColor: new THREE.Color(0x84aeff),
    sunIntensity: 0.72,
    hemiSky: new THREE.Color(0x2c4780),
    hemiGround: new THREE.Color(0x10131e),
    hemiIntensity: 0.34,
    rimColor: new THREE.Color(0x446ac0),
    rimIntensity: 0.46,
    fogColor: new THREE.Color(0x0e1526),
    fogDensity: 0.0012,
    exposure: 0.92,
    night: 0.96,
  },
  {
    hour: 24,
    top: new THREE.Color(0x030716),
    mid: new THREE.Color(0x08132d),
    low: new THREE.Color(0x112042),
    horizon: new THREE.Color(0x1b2d4f),
    sunColor: new THREE.Color(0x88b4ff),
    sunIntensity: 0.68,
    hemiSky: new THREE.Color(0x28457a),
    hemiGround: new THREE.Color(0x0f121c),
    hemiIntensity: 0.32,
    rimColor: new THREE.Color(0x3a64b0),
    rimIntensity: 0.44,
    fogColor: new THREE.Color(0x0b1222),
    fogDensity: 0.00125,
    exposure: 0.92,
    night: 1.0,
  },
];

const WEATHER_ORDER: WeatherKind[] = ['clear', 'fog', 'rain', 'storm'];
const WEATHER_LABELS: Record<WeatherKind, string> = {
  clear: 'POGODNIE',
  fog: 'MGŁA',
  rain: 'DESZCZ',
  storm: 'BURZA TROPIKALNA',
};

const STORM_FOG_COLOR = new THREE.Color(0x283649);
const MIST_FOG_COLOR = new THREE.Color(0x9cb0c2);
const DRY_ASPHALT_COLOR = new THREE.Color(0x1e232c);
const WET_ASPHALT_COLOR = new THREE.Color(0x0a0f17);
const _tmpCol = new THREE.Color();
const _tmpMat4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();

interface RippleState {
  x: number;
  z: number;
  age: number;
  life: number;
  maxScale: number;
}

export class EnvironmentController {
  private city: CityLayout;
  private scene: THREE.Scene;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private renderer: THREE.WebGLRenderer | null;

  private rainGroup: THREE.Group;
  private rainLines: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private rainCount = 2800;
  private rainBox = 64;
  private rainHeight = 32;

  // Low-altitude wind-driven tropical rain spray & road mist splash sheet (single draw call)
  private sprayCount = 460;
  private sprayPoints: THREE.Points;
  private sprayGeo: THREE.BufferGeometry;
  private sprayMat: THREE.ShaderMaterial;
  private sprayPositions: Float32Array;
  private spraySeeds: Float32Array;
  private sprayBox = 58;

  // Single draw-call expanding concentric puddle ripple pool around the player
  private rippleCount = 170;
  private rippleMesh: THREE.InstancedMesh;
  private rippleGeo: THREE.PlaneGeometry;
  private rippleMat: THREE.ShaderMaterial;
  private rippleAlphas: Float32Array;
  private rippleAlphaAttr: THREE.InstancedBufferAttribute;
  private ripples: RippleState[] = [];

  // 3D procedural forked lightning bolt with double-strobe flash envelope & sheet lightning
  private lightningGroup: THREE.Group;
  private lightningCore: THREE.LineSegments;
  private lightningGlow: THREE.LineSegments;
  private lightningCoreMat: THREE.LineBasicMaterial;
  private lightningGlowMat: THREE.LineBasicMaterial;
  private lightningAge = 99;
  private lightningDuration = 0.48;
  private lightningAnchorX = 0;
  private lightningAnchorZ = 0;
  private sheetTimer = 2.4;
  private sheetFlash = 0;
  private followStrikePending = false;
  private followStrikeTimer = 0;

  private timeOfDay = 17.5; // Vibrant tropical Florida golden-hour start
  private daySpeed = 24 / 360; // Smooth 6-minute 24h cycle so golden hour lingers naturally
  private autoTime = true;
  private elapsed = 0;

  private weather: WeatherKind = 'clear';
  private weatherTimer = 55;
  private rainIntensity = 0;
  private fogIntensity = 0;
  private stormDark = 0;
  private nightFactor = 0.16;
  private lampLevel = 0.12;

  private lightningTimer = 8;
  private lightningFlash = 0;
  private onThunder?: (proximity?: number) => void;
  private onWeatherChange?: (weather: WeatherKind, label: string) => void;

  constructor(
    scene: THREE.Scene,
    city: CityLayout,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight,
    renderer: THREE.WebGLRenderer | null,
    onThunder?: (proximity?: number) => void,
    onWeatherChange?: (weather: WeatherKind, label: string) => void,
  ) {
    this.scene = scene;
    this.city = city;
    this.sunLight = sunLight;
    this.hemiLight = hemiLight;
    this.rimLight = rimLight;
    this.renderer = renderer;
    this.onThunder = onThunder;
    this.onWeatherChange = onWeatherChange;

    // Single draw-call slanted wind-swept torrential raindrop streaks around player
    this.rainGroup = new THREE.Group();
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      this.resetDrop(i, true);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xc2dfff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainGroup.add(this.rainLines);
    this.scene.add(this.rainGroup);

    // Wind-driven road mist & splash spray hovering over wet asphalt during tropical downpours
    this.sprayPositions = new Float32Array(this.sprayCount * 3);
    this.spraySeeds = new Float32Array(this.sprayCount);
    for (let i = 0; i < this.sprayCount; i++) {
      this.sprayPositions[i * 3] = (Math.random() - 0.5) * this.sprayBox;
      this.sprayPositions[i * 3 + 1] = 0.14 + Math.random() * 1.9;
      this.sprayPositions[i * 3 + 2] = (Math.random() - 0.5) * this.sprayBox;
      this.spraySeeds[i] = Math.random();
    }
    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPositions, 3));
    this.sprayGeo.setAttribute('aSeed', new THREE.BufferAttribute(this.spraySeeds, 1));
    this.sprayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(0x9fb8d4) },
        uTime: { value: 0 },
        uPointScale: { value: 110.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uPointScale;
        varying float vAlpha;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(2.5, -mvPosition.z);
          float sz = (0.95 + aSeed * 1.45) * uPointScale / dist;
          gl_PointSize = clamp(sz, 2.0, 56.0);
          float pulse = 0.65 + 0.35 * sin(uTime * 1.8 + aSeed * 18.0);
          float hFade = 1.0 - smoothstep(0.4, 2.2, position.y);
          float dFade = smoothstep(2.5, 9.0, dist) * (1.0 - smoothstep(20.0, 34.0, dist));
          vAlpha = pulse * mix(0.42, 1.0, hFade) * dFade;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vAlpha;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float soft = (1.0 - r * r);
          float a = soft * soft * vAlpha * uOpacity;
          if (a < 0.005) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });
    this.sprayPoints = new THREE.Points(this.sprayGeo, this.sprayMat);
    this.sprayPoints.frustumCulled = false;
    this.sprayPoints.renderOrder = 2;
    this.sprayPoints.visible = false;
    this.rainGroup.add(this.sprayPoints);

    // 90 expanding concentric puddle ripple rings around player (single draw call)
    this.rippleGeo = new THREE.PlaneGeometry(1, 1);
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.rippleAlphas = new Float32Array(this.rippleCount);
    this.rippleAlphaAttr = new THREE.InstancedBufferAttribute(this.rippleAlphas, 1);
    this.rippleGeo.setAttribute('aAlpha', this.rippleAlphaAttr);

    this.rippleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      uniforms: {
        uColor: { value: new THREE.Color(0xaed4ff) },
        uOpacity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vUv = uv;
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float d = length(p);
          if (d > 1.0 || vAlpha <= 0.005) discard;
          // Crisp outer wave crest + softer trailing concentric inner ring
          float outerRing = smoothstep(0.98, 0.87, d) * smoothstep(0.68, 0.84, d);
          float innerRing = smoothstep(0.60, 0.50, d) * smoothstep(0.36, 0.48, d) * 0.52;
          float ring = outerRing + innerRing;
          if (ring <= 0.004) discard;
          gl_FragColor = vec4(uColor, ring * vAlpha * uOpacity);
        }
      `,
    });

    this.rippleMesh = new THREE.InstancedMesh(this.rippleGeo, this.rippleMat, this.rippleCount);
    this.rippleMesh.frustumCulled = false;
    this.rippleMesh.renderOrder = 3;
    this.rippleMesh.visible = false;
    for (let i = 0; i < this.rippleCount; i++) {
      this.ripples.push({
        x: (Math.random() - 0.5) * 56,
        z: (Math.random() - 0.5) * 56,
        age: Math.random() * 0.85,
        life: 0.42 + Math.random() * 0.38,
        maxScale: 0.48 + Math.random() * 0.72,
      });
      this.rippleAlphas[i] = 0;
      _tmpMat4.makeTranslation(0, -10, 0);
      this.rippleMesh.setMatrixAt(i, _tmpMat4);
    }
    this.rippleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.rippleMesh);

    // 3D forked lightning bolt (bright white core + layered additive cyan-blue glow)
    this.lightningGroup = new THREE.Group();
    this.lightningGroup.visible = false;
    const emptyBoltGeo = new THREE.BufferGeometry();
    emptyBoltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
    this.lightningCoreMat = new THREE.LineBasicMaterial({
      color: 0xf4f9ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.lightningGlowMat = new THREE.LineBasicMaterial({
      color: 0x6cb8ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.lightningCore = new THREE.LineSegments(emptyBoltGeo, this.lightningCoreMat);
    this.lightningCore.frustumCulled = false;
    this.lightningGlow = new THREE.LineSegments(emptyBoltGeo.clone(), this.lightningGlowMat);
    this.lightningGlow.frustumCulled = false;
    this.lightningGroup.add(this.lightningGlow);
    this.lightningGroup.add(this.lightningCore);
    this.scene.add(this.lightningGroup);
  }

  private resetDrop(i: number, randomY = false, windTilt = 0.24, lenScale = 1.0) {
    const idx = i * 6;
    const x = (Math.random() - 0.5) * this.rainBox;
    const z = (Math.random() - 0.5) * this.rainBox;
    const y = randomY ? Math.random() * this.rainHeight : this.rainHeight + Math.random() * 7;
    const streakLen = (1.55 + Math.random() * 1.15) * lenScale;
    this.rainPositions[idx] = x;
    this.rainPositions[idx + 1] = y;
    this.rainPositions[idx + 2] = z;
    this.rainPositions[idx + 3] = x + windTilt * streakLen;
    this.rainPositions[idx + 4] = y - streakLen;
    this.rainPositions[idx + 5] = z + windTilt * 0.45 * streakLen;
  }

  private spawnLightningBolt(followPos: THREE.Vector3, isFollowUp = false) {
    const angle = Math.random() * Math.PI * 2;
    const dist = isFollowUp ? 115 + Math.random() * 85 : 95 + Math.random() * 130;
    const proximity = THREE.MathUtils.clamp(1 - (dist - 95) / 135, 0.22, 1.0);
    this.lightningAnchorX = followPos.x + Math.cos(angle) * dist;
    this.lightningAnchorZ = followPos.z + Math.sin(angle) * dist;
    this.lightningGroup.position.set(this.lightningAnchorX, 0, this.lightningAnchorZ);

    const verts: number[] = [];
    const buildBranch = (
      x0: number,
      y0: number,
      z0: number,
      yEnd: number,
      steps: number,
      jitter: number,
      depth: number,
    ) => {
      let cx = x0;
      let cy = y0;
      let cz = z0;
      const dy = (y0 - yEnd) / steps;
      for (let s = 0; s < steps; s++) {
        const nx = cx + (Math.random() - 0.5) * jitter;
        const ny = cy - dy;
        const nz = cz + (Math.random() - 0.5) * jitter;
        verts.push(cx, cy, cz, nx, ny, nz);

        // Occasional jagged side fork branching outward toward the horizon
        if (depth < 2 && s > 1 && s < steps - 1 && Math.random() < (depth === 0 ? 0.42 : 0.25)) {
          const forkLen = Math.max(18, (ny - yEnd) * (0.4 + Math.random() * 0.36));
          const forkDrift = (Math.random() - 0.5) * jitter * 4.1;
          const fx = nx + forkDrift;
          const fz = nz + (Math.random() - 0.5) * jitter * 3.1;
          verts.push(nx, ny, nz, fx, ny - forkLen * 0.35, fz);
          buildBranch(fx, ny - forkLen * 0.35, fz, ny - forkLen, 4, jitter * 0.72, depth + 1);
        }

        cx = nx;
        cy = ny;
        cz = nz;
      }
    };

    // Main dramatic cloud-to-ground strike
    buildBranch(0, 158, 0, 2, 17, 14.2, 0);
    // 38% chance of a dramatic twin parallel bolt for intense tropical storm bursts
    if (Math.random() < 0.38) {
      const twinX = (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 26);
      const twinZ = (Math.random() - 0.5) * 24;
      buildBranch(twinX, 156, twinZ, 4, 15, 11.8, 0);
    }

    // Core bolt geometry
    const coreArr = new Float32Array(verts);
    this.lightningCore.geometry.dispose();
    const coreGeo = new THREE.BufferGeometry();
    coreGeo.setAttribute('position', new THREE.BufferAttribute(coreArr, 3));
    this.lightningCore.geometry = coreGeo;

    // 4 slightly offset parallel glow passes so bolt reads thick & electric despite WebGL linewidth=1
    const offsets: [number, number][] = [
      [-1.15, 0.35],
      [1.15, -0.35],
      [0.25, 1.2],
      [-0.3, -1.1],
    ];
    const glowArr = new Float32Array(verts.length * offsets.length);
    for (let o = 0; o < offsets.length; o++) {
      const [ox, oz] = offsets[o];
      const base = o * verts.length;
      for (let i = 0; i < verts.length; i += 3) {
        glowArr[base + i] = verts[i] + ox;
        glowArr[base + i + 1] = verts[i + 1];
        glowArr[base + i + 2] = verts[i + 2] + oz;
      }
    }
    this.lightningGlow.geometry.dispose();
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute('position', new THREE.BufferAttribute(glowArr, 3));
    this.lightningGlow.geometry = glowGeo;

    this.lightningAge = 0;
    this.lightningGroup.visible = true;
    this.onThunder?.(proximity);

    // Occasional rapid secondary strike echoing across the skyline
    if (!isFollowUp && Math.random() < 0.32) {
      this.followStrikePending = true;
      this.followStrikeTimer = 0.85 + Math.random() * 1.15;
    }
  }

  public setWeather(weather: WeatherKind, notify = false): WeatherKind {
    this.weather = weather;
    this.weatherTimer = weather === 'storm' ? 68 : 58;
    if (weather === 'storm') {
      // Trigger dramatic first storm bolt shortly after switching into tropical thunderstorm
      this.lightningTimer = 0.45;
      this.sheetTimer = 1.8;
    } else {
      this.followStrikePending = false;
    }
    if (notify) {
      this.onWeatherChange?.(this.weather, WEATHER_LABELS[this.weather]);
    }
    return this.weather;
  }

  public cycleWeather(notify = false): WeatherKind {
    const nextIdx = (WEATHER_ORDER.indexOf(this.weather) + 1) % WEATHER_ORDER.length;
    return this.setWeather(WEATHER_ORDER[nextIdx], notify);
  }

  public skipTimePreset(): number {
    const presets = [6.25, 12.5, 17.5, 22.5];
    let next = presets[0];
    for (const h of presets) {
      if (h > this.timeOfDay + 0.6) {
        next = h;
        break;
      }
    }
    this.timeOfDay = next;
    return this.timeOfDay;
  }

  public update(dt: number, followPos: THREE.Vector3) {
    this.elapsed += dt;
    if (this.autoTime) {
      this.timeOfDay = (this.timeOfDay + dt * this.daySpeed) % 24;
    }

    // Periodic dynamic weather shift (announces when rolling into a new phase)
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.cycleWeather(true);
      this.weatherTimer = this.weather === 'storm' ? 58 + Math.random() * 28 : 48 + Math.random() * 34;
    }

    // Smooth weather blend targets
    const targetRain = this.weather === 'rain' ? 0.66 : this.weather === 'storm' ? 1.0 : 0.0;
    const targetFog = this.weather === 'fog' ? 1.0 : this.weather === 'storm' ? 0.62 : this.weather === 'rain' ? 0.28 : 0.0;
    const targetStorm = this.weather === 'storm' ? 1.0 : this.weather === 'rain' ? 0.44 : this.weather === 'fog' ? 0.30 : 0.0;

    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, targetRain, 1.35, dt);
    this.fogIntensity = THREE.MathUtils.damp(this.fogIntensity, targetFog, 1.05, dt);
    this.stormDark = THREE.MathUtils.damp(this.stormDark, targetStorm, 1.15, dt);

    // Procedural forked lightning strikes + cloud-to-cloud sheet lightning during tropical storms
    let boltFlash = 0;
    if (this.weather === 'storm') {
      if (this.followStrikePending) {
        this.followStrikeTimer -= dt;
        if (this.followStrikeTimer <= 0) {
          this.followStrikePending = false;
          this.spawnLightningBolt(followPos, true);
        }
      }
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.spawnLightningBolt(followPos, false);
        this.lightningTimer = 4.2 + Math.random() * 6.4;
      }
      this.sheetTimer -= dt;
      if (this.sheetTimer <= 0) {
        this.sheetFlash = 0.28 + Math.random() * 0.22;
        this.sheetTimer = 2.0 + Math.random() * 3.1;
      }
    } else {
      this.followStrikePending = false;
    }
    this.sheetFlash = THREE.MathUtils.damp(this.sheetFlash, 0, 5.2, dt);

    if (this.lightningAge < this.lightningDuration) {
      this.lightningAge += dt;
      const p = this.lightningAge / this.lightningDuration;
      let env = 0;
      if (p < 0.11) {
        env = 1.0;
      } else if (p < 0.24) {
        env = 0.16;
      } else if (p < 0.40) {
        env = 0.88 * (1 - ((p - 0.24) / 0.16) * 0.16);
      } else {
        const tail = Math.max(0, 1 - (p - 0.40) / 0.60);
        env = tail * tail * 0.72;
      }
      boltFlash = env;
      this.lightningCoreMat.opacity = Math.min(1, env * 1.18);
      this.lightningGlowMat.opacity = Math.min(0.95, env * 0.92);
      this.lightningGroup.visible = env > 0.02;
    } else {
      this.lightningGroup.visible = false;
    }
    const targetFlash = Math.max(boltFlash, this.sheetFlash);
    this.lightningFlash = targetFlash > this.lightningFlash
      ? targetFlash
      : THREE.MathUtils.damp(this.lightningFlash, targetFlash, 10.5, dt);

    // Interpolate lighting keyframes for current timeOfDay
    let k0 = KEYFRAMES[0];
    let k1 = KEYFRAMES[1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (this.timeOfDay >= KEYFRAMES[i].hour && this.timeOfDay <= KEYFRAMES[i + 1].hour) {
        k0 = KEYFRAMES[i];
        k1 = KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.hour - k0.hour);
    const t = THREE.MathUtils.clamp((this.timeOfDay - k0.hour) / span, 0, 1);

    const su = this.city.skyUniforms;
    su.uTime.value = this.elapsed;
    su.topColor.value.copy(k0.top).lerp(k1.top, t);
    su.midColor.value.copy(k0.mid).lerp(k1.mid, t);
    su.lowColor.value.copy(k0.low).lerp(k1.low, t);
    su.horizonColor.value.copy(k0.horizon).lerp(k1.horizon, t);
    if (this.stormDark > 0.01) {
      _tmpCol.setHex(0x283242);
      su.topColor.value.lerp(_tmpCol, this.stormDark * 0.65);
      su.midColor.value.lerp(_tmpCol, this.stormDark * 0.6);
      su.lowColor.value.lerp(STORM_FOG_COLOR, this.stormDark * 0.58);
      su.horizonColor.value.lerp(this.weather === 'fog' ? MIST_FOG_COLOR : STORM_FOG_COLOR, this.stormDark * 0.68);
    }

    // Realistic sun/moon orbital angle — slightly lower grazing arc during golden hour for long, dramatic shadows!
    const sunAngle = ((this.timeOfDay - 6) / 12) * Math.PI;
    const sunX = Math.cos(sunAngle) * 68;
    const sinSun = Math.sin(sunAngle);
    const sunRawY = sinSun * (sinSun > 0 ? 64 : 78);
    const sunZ = -60;
    su.sunDir.value.set(sunX, sunRawY, sunZ).normalize();
    carPaintSunDir.value.copy(su.sunDir.value);

    this.nightFactor = THREE.MathUtils.lerp(k0.night, k1.night, t);
    this.scene.environmentIntensity =
      THREE.MathUtils.lerp(0.95, 0.72, this.nightFactor) + this.lightningFlash * 0.42;

    vehicleEnvUniforms.uSkyZenith.value.copy(su.topColor.value).lerp(su.midColor.value, 0.35);
    vehicleEnvUniforms.uSkyHorizon.value.copy(su.horizonColor.value).lerp(su.lowColor.value, 0.28);
    vehicleEnvUniforms.uGroundBounce.value.copy(k0.hemiGround).lerp(k1.hemiGround, t);
    vehicleEnvUniforms.uSunColor.value.copy(k0.sunColor).lerp(k1.sunColor, t);
    vehicleEnvUniforms.uRainWet.value = this.rainIntensity;
    vehicleEnvUniforms.uLightning.value = this.lightningFlash;
    vehicleEnvUniforms.uNight.value = this.nightFactor;
    vehicleEnvUniforms.uTime.value = this.elapsed;

    const lightY = sunRawY > 11 ? sunRawY : Math.max(26, Math.abs(sunRawY) * 0.85);
    const lightX = sunRawY > 11 ? sunX : -sunX * 0.65;

    // Texel-snap shadow frustum target in light-view basis so soft shadows never shimmer when driving
    const sCam = this.sunLight.shadow.camera;
    const frustumW = sCam.right - sCam.left;
    const texelWorld = frustumW / Math.max(1, this.sunLight.shadow.mapSize.x);
    _tmpPos.set(lightX, lightY, sunZ).normalize();
    // Light right & up axes in world space (worldUp = (0,1,0))
    const rx = _tmpPos.z;
    const rz = -_tmpPos.x;
    const rLen = Math.hypot(rx, rz) || 1;
    const rightX = rx / rLen;
    const rightZ = rz / rLen;
    // Project followPos onto right & forward axes on XZ plane and quantize to whole shadow texels
    const fwdX = -rightZ;
    const fwdZ = rightX;
    const projR = Math.round((followPos.x * rightX + followPos.z * rightZ) / texelWorld) * texelWorld;
    const projF = Math.round((followPos.x * fwdX + followPos.z * fwdZ) / texelWorld) * texelWorld;
    const snapX = rightX * projR + fwdX * projF;
    const snapZ = rightZ * projR + fwdZ * projF;

    this.sunLight.position.set(snapX + lightX, lightY, snapZ + sunZ);
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();

    const sunDim = 1.0 - this.stormDark * 0.56;
    this.sunLight.color.copy(k0.sunColor).lerp(k1.sunColor, t);
    if (this.lightningFlash > 0.04) {
      _tmpCol.setHex(0x98ccff);
      this.sunLight.color.lerp(_tmpCol, Math.min(0.88, this.lightningFlash * 0.95));
    }
    this.sunLight.intensity =
      THREE.MathUtils.lerp(k0.sunIntensity, k1.sunIntensity, t) * 0.82 * sunDim + this.lightningFlash * 2.8;

    this.hemiLight.color.copy(k0.hemiSky).lerp(k1.hemiSky, t);
    if (this.lightningFlash > 0.04) {
      _tmpCol.setHex(0x6ea6e8);
      this.hemiLight.color.lerp(_tmpCol, Math.min(0.75, this.lightningFlash * 0.8));
    }
    this.hemiLight.groundColor.copy(k0.hemiGround).lerp(k1.hemiGround, t);
    this.hemiLight.intensity =
      THREE.MathUtils.lerp(k0.hemiIntensity, k1.hemiIntensity, t) * 0.88 * (1 - this.stormDark * 0.28) +
      this.lightningFlash * 1.05;

    this.rimLight.color.copy(k0.rimColor).lerp(k1.rimColor, t);
    this.rimLight.intensity = THREE.MathUtils.lerp(k0.rimIntensity, k1.rimIntensity, t);

    // Sky cloud & star controls
    su.cloudOpacity.value = THREE.MathUtils.lerp(0.55, 0.92, this.stormDark);
    su.cloudDark.value = this.stormDark;
    su.starIntensity.value = THREE.MathUtils.clamp((this.nightFactor - 0.32) / 0.68, 0, 1);
    su.lightningFlash.value = this.lightningFlash;

    // Live ocean & shoreline surf GLSL uniforms synchronized with dynamic sun, sky & time
    const wu = this.city.waterUniforms;
    wu.uTime.value = this.elapsed;
    wu.uSunDir.value.copy(su.sunDir.value);
    wu.uNight.value = this.nightFactor;
    wu.uSkyTop.value.copy(su.topColor.value);
    wu.uSkyHorizon.value.copy(su.horizonColor.value);
    const fu = this.city.foamUniforms;
    fu.uTime.value = this.elapsed;
    fu.uNight.value = this.nightFactor;

    // Horizon-matched atmospheric fog with warm Florida golden-hour humidity scattering
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.copy(k0.fogColor).lerp(k1.fogColor, t);
      if (this.fogIntensity > 0.01) {
        fog.color.lerp(this.weather === 'fog' ? MIST_FOG_COLOR : STORM_FOG_COLOR, this.fogIntensity * 0.72);
      }
      const goldenHazeWindow =
        THREE.MathUtils.smoothstep(this.timeOfDay, 15.6, 17.2) *
        (1 - THREE.MathUtils.smoothstep(this.timeOfDay, 18.8, 20.4));
      const baseDens = THREE.MathUtils.lerp(k0.fogDensity, k1.fogDensity, t);
      fog.density =
        baseDens * (0.31 + goldenHazeWindow * 0.12) +
        this.fogIntensity * 0.0052 +
        this.rainIntensity * 0.0012;
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(fog.color);
      }
    }

    if (this.renderer) {
      this.renderer.toneMappingExposure =
        THREE.MathUtils.lerp(k0.exposure, k1.exposure, t) * (0.94 - this.stormDark * 0.05) +
        this.lightningFlash * 0.13;
    }

    // Coastal humid damp sheen at golden hour + deep mirror-like wet roads during tropical rain & thunderstorms (no whiteout glare)
    const sunsetDampBoost =
      THREE.MathUtils.smoothstep(this.timeOfDay, 15.6, 17.1) *
      (1 - THREE.MathUtils.smoothstep(this.timeOfDay, 20.8, 22.8));
    const effectiveWet = Math.max(this.rainIntensity, sunsetDampBoost * 0.46);
    this.city.asphaltMat.color.copy(DRY_ASPHALT_COLOR).lerp(WET_ASPHALT_COLOR, 0.34 + effectiveWet * 0.66);
    this.city.asphaltMat.roughness = THREE.MathUtils.lerp(0.64, 0.14, effectiveWet);
    this.city.asphaltMat.metalness = THREE.MathUtils.lerp(0.10, 0.40, effectiveWet);
    this.city.asphaltMat.clearcoat = THREE.MathUtils.lerp(0.12, 0.85, effectiveWet);
    this.city.asphaltMat.clearcoatRoughness = THREE.MathUtils.lerp(0.38, 0.05, effectiveWet);
    this.city.asphaltMat.normalScale.setScalar(THREE.MathUtils.lerp(0.58, 0.24, effectiveWet));
    this.city.asphaltMat.envMapIntensity =
      THREE.MathUtils.lerp(0.56, 1.24, effectiveWet) + this.lightningFlash * 0.36;
    this.city.asphaltMat.bumpScale = THREE.MathUtils.lerp(0.22, 0.08, effectiveWet);

    this.city.puddleMat.opacity = THREE.MathUtils.lerp(0.62, 0.94, effectiveWet);
    this.city.puddleMat.roughness = THREE.MathUtils.lerp(0.04, 0.012, effectiveWet);
    this.city.puddleMat.metalness = THREE.MathUtils.lerp(0.62, 0.90, effectiveWet);
    this.city.puddleMat.clearcoat = THREE.MathUtils.lerp(0.75, 1.0, effectiveWet);
    this.city.puddleMat.clearcoatRoughness = THREE.MathUtils.lerp(0.05, 0.012, effectiveWet);
    this.city.puddleMat.envMapIntensity =
      THREE.MathUtils.lerp(1.05, 1.72, effectiveWet) + this.lightningFlash * 0.50;
    this.city.puddleMat.bumpScale = THREE.MathUtils.lerp(0.045, 0.165, this.rainIntensity);
    this.city.puddleRimMat.opacity = THREE.MathUtils.lerp(0.28, 0.54, effectiveWet);

    // Smooth early golden-hour / dusk / night / storm ignition for warm street lamps, layered halos, volumetric cones, windows, and neon signs
    const sunsetHaloWindow =
      THREE.MathUtils.smoothstep(this.timeOfDay, 15.8, 17.3) *
      (1 - THREE.MathUtils.smoothstep(this.timeOfDay, 20.6, 22.2));
    this.lampLevel = THREE.MathUtils.smoothstep(Math.max(this.nightFactor, this.stormDark * 0.78), 0.10, 0.44);
    const haloGlow = Math.max(this.lampLevel, sunsetHaloWindow * 0.56);
    const mistBoost = 1.0 + this.rainIntensity * 0.48 + this.stormDark * 0.28;

    this.city.lampHaloMat.opacity = Math.min(0.74, haloGlow * 0.68);
    this.city.lampOuterHaloMat.opacity = Math.min(0.44, haloGlow * 0.30 * mistBoost);
    this.city.lampPoolMat.opacity = THREE.MathUtils.lerp(0.06, 0.68, Math.max(this.lampLevel, sunsetHaloWindow * 0.48));

    // Volumetric downward light shafts (gentle golden mist at dusk, unmistakable beams at night & rainstorms)
    this.city.lampConeUniforms.uOpacity.value = Math.min(0.30, haloGlow * 0.18 * mistBoost);
    this.city.lampConeUniforms.uTime.value = this.elapsed;
    this.city.lampConeUniforms.uRain.value = this.rainIntensity;
    this.city.lampConeUniforms.uNight.value = this.nightFactor;

    // Live wet boulevard asphalt & puddle reflection uniforms
    this.city.wetRoadUniforms.uWetness.value = Math.max(effectiveWet, sunsetHaloWindow * 0.38);
    this.city.wetRoadUniforms.uLampGlow.value = Math.max(haloGlow, sunsetHaloWindow * 0.68);
    this.city.puddleUniforms.uEffectiveWet.value = Math.max(effectiveWet, sunsetHaloWindow * 0.42);
    this.city.puddleUniforms.uLampGlow.value = Math.max(haloGlow, sunsetHaloWindow * 0.72);

    for (const entry of this.city.lampEmissiveMats) {
      entry.mat.emissiveIntensity = THREE.MathUtils.lerp(0.32, entry.base * 1.15, haloGlow);
    }

    const neonMult = THREE.MathUtils.lerp(0.95, 2.95, Math.max(this.lampLevel, this.stormDark * 0.8, sunsetHaloWindow * 0.78));
    for (const entry of this.city.neonEmissiveMats) {
      const shimmer = this.lampLevel > 0.15 || sunsetHaloWindow > 0.2 ? 1 + 0.06 * Math.sin(this.elapsed * 3.1 + entry.phase) : 1;
      entry.mat.emissiveIntensity = entry.base * neonMult * shimmer;
    }

    // Drive animated Vice City Ocean Drive neon glow shaders (tubes, storefronts, wet sidewalk pools)
    this.city.oceanNeonUniforms.uTime.value = this.elapsed;
    this.city.oceanNeonUniforms.uNight.value = THREE.MathUtils.clamp(
      Math.max(this.lampLevel, this.stormDark * 0.82, sunsetHaloWindow * 0.84),
      0.52,
      1.0,
    );
    this.city.oceanNeonUniforms.uRain.value = Math.min(
      1.0,
      Math.max(this.rainIntensity, sunsetDampBoost * 0.48) + this.lightningFlash * 0.24,
    );

    const winMult = THREE.MathUtils.lerp(0.24, 1.52, Math.max(this.nightFactor, this.stormDark * 0.72));
    for (const entry of this.city.windowEmissiveMats) {
      entry.mat.emissiveIntensity = entry.base * winMult;
    }

    // Animate single draw-call wind-swept torrential tropical rain + low-altitude road mist spray
    this.rainGroup.position.set(followPos.x, 0, followPos.z);
    if (this.rainIntensity > 0.03) {
      this.rainLines.visible = true;
      this.rainMat.opacity = Math.min(0.84, this.rainIntensity * (0.58 + this.stormDark * 0.16) + this.lightningFlash * 0.14);
      this.rainMat.color.setHex(0xb8d9ff).lerp(_tmpCol.setHex(0xeef6ff), this.lightningFlash * 0.75);
      const squall = 0.82 + 0.28 * Math.sin(this.elapsed * 0.48) + 0.16 * Math.sin(this.elapsed * 1.24);
      const fallSpeed = 34 + this.rainIntensity * 22 + (this.weather === 'storm' ? 6 : 0);
      const driftX = (this.weather === 'storm' ? 10.6 : 3.6) * squall;
      const driftZ = (this.weather === 'storm' ? 4.4 : 1.4) * squall;
      const windTilt = (this.weather === 'storm' ? 0.36 : 0.18) * squall;
      const lenScale = this.weather === 'storm' ? 1.24 : 0.96;
      const activeCount = Math.floor(this.rainCount * (0.34 + 0.66 * this.rainIntensity));
      for (let i = 0; i < this.rainCount; i++) {
        if (i > activeCount) {
          this.rainPositions[i * 6 + 1] = -20;
          this.rainPositions[i * 6 + 4] = -20;
          continue;
        }
        const idx = i * 6;
        this.rainPositions[idx + 1] -= fallSpeed * dt;
        this.rainPositions[idx + 4] -= fallSpeed * dt;
        this.rainPositions[idx] += driftX * dt;
        this.rainPositions[idx + 3] += driftX * dt;
        this.rainPositions[idx + 2] += driftZ * dt;
        this.rainPositions[idx + 5] += driftZ * dt;
        if (this.rainPositions[idx + 4] < 0) {
          this.resetDrop(i, false, windTilt, lenScale);
        }
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      // Drifting low-altitude rain spray & road mist billowing across soaked asphalt
      this.sprayPoints.visible = this.rainIntensity > 0.22;
      if (this.sprayPoints.visible) {
        const sU = this.sprayMat.uniforms;
        sU.uTime.value = this.elapsed;
        sU.uOpacity.value = THREE.MathUtils.clamp((this.rainIntensity - 0.22) / 0.78, 0, 1) * (0.14 + this.stormDark * 0.11);
        (sU.uColor.value as THREE.Color).setHex(0x88a8cc).lerp(_tmpCol.setHex(0xd4e8ff), this.lightningFlash * 0.65);
        const halfSpray = this.sprayBox * 0.5;
        for (let i = 0; i < this.sprayCount; i++) {
          const i3 = i * 3;
          const sp = 0.75 + this.spraySeeds[i] * 0.65;
          this.sprayPositions[i3] += driftX * 0.65 * sp * dt;
          this.sprayPositions[i3 + 2] += driftZ * 0.65 * sp * dt;
          this.sprayPositions[i3 + 1] += Math.sin(this.elapsed * 2.1 + this.spraySeeds[i] * 14) * 0.28 * dt;
          if (this.sprayPositions[i3] > halfSpray) this.sprayPositions[i3] -= this.sprayBox;
          if (this.sprayPositions[i3] < -halfSpray) this.sprayPositions[i3] += this.sprayBox;
          if (this.sprayPositions[i3 + 2] > halfSpray) this.sprayPositions[i3 + 2] -= this.sprayBox;
          if (this.sprayPositions[i3 + 2] < -halfSpray) this.sprayPositions[i3 + 2] += this.sprayBox;
          this.sprayPositions[i3 + 1] = THREE.MathUtils.clamp(this.sprayPositions[i3 + 1], 0.12, 2.15);
        }
        (this.sprayGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    } else {
      this.rainLines.visible = false;
      this.sprayPoints.visible = false;
    }

    // Animate 170 expanding concentric puddle ripple rings around the player
    if (this.rainIntensity > 0.1) {
      this.rippleMesh.visible = true;
      const rU = this.rippleMat.uniforms;
      rU.uOpacity.value = THREE.MathUtils.clamp((this.rainIntensity - 0.1) / 0.9, 0, 1) * (0.64 + this.lightningFlash * 0.22);
      (rU.uColor.value as THREE.Color).setHex(0xa8d4ff).lerp(_tmpCol.setHex(0xffffff), this.lightningFlash * 0.8);
      const activeRipples = Math.floor(this.rippleCount * (0.34 + 0.66 * this.rainIntensity));

      for (let i = 0; i < this.rippleCount; i++) {
        if (i >= activeRipples) {
          this.rippleAlphas[i] = 0;
          continue;
        }
        const rp = this.ripples[i];
        rp.age += dt * (0.95 + 0.45 * this.rainIntensity);
        if (rp.age >= rp.life) {
          rp.age = 0;
          rp.life = 0.42 + Math.random() * 0.38;
          rp.maxScale = 0.46 + Math.random() * 0.72;
          rp.x = followPos.x + (Math.random() - 0.5) * 56;
          rp.z = followPos.z + (Math.random() - 0.5) * 56;
        }
        const p = rp.age / rp.life;
        // Fast crisp ring expansion + smooth fade-in and fade-out envelope
        const easeOut = 1 - (1 - p) * (1 - p);
        const radius = 0.12 + easeOut * rp.maxScale * 1.18;
        const alpha = Math.sin(p * Math.PI) * (1 - p * 0.35);
        this.rippleAlphas[i] = Math.max(0, alpha);

        _tmpPos.set(rp.x, 0.058, rp.z);
        _tmpScale.set(radius, 1, radius);
        _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.rippleMesh.setMatrixAt(i, _tmpMat4);
      }
      this.rippleMesh.instanceMatrix.needsUpdate = true;
      this.rippleAlphaAttr.needsUpdate = true;
    } else {
      this.rippleMesh.visible = false;
    }
  }

  public getState(): EnvironmentState {
    const h = Math.floor(this.timeOfDay) % 24;
    const m = Math.floor((this.timeOfDay - Math.floor(this.timeOfDay)) * 60);
    let phase = 'NOC';
    if (this.timeOfDay >= 5.0 && this.timeOfDay < 7.5) phase = 'ŚWIT';
    else if (this.timeOfDay >= 7.5 && this.timeOfDay < 16.5) phase = 'DZIEŃ';
    else if (this.timeOfDay >= 16.5 && this.timeOfDay < 18.6) phase = 'ZACHÓD';
    else if (this.timeOfDay >= 18.6 && this.timeOfDay < 20.6) phase = 'ZMIERZCH';
    return {
      timeOfDay: this.timeOfDay,
      timeLabel: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${phase}`,
      weather: this.weather,
      weatherLabel: WEATHER_LABELS[this.weather],
      nightFactor: this.nightFactor,
      lampLevel: this.lampLevel,
      rainIntensity: this.rainIntensity,
      fogIntensity: this.fogIntensity,
      lightningFlash: this.lightningFlash,
    };
  }

  public dispose() {
    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
    this.sprayGeo.dispose();
    this.sprayMat.dispose();
    this.scene.remove(this.rainGroup);

    this.rippleGeo.dispose();
    this.rippleMat.dispose();
    this.scene.remove(this.rippleMesh);

    this.lightningCore.geometry.dispose();
    this.lightningGlow.geometry.dispose();
    this.lightningCoreMat.dispose();
    this.lightningGlowMat.dispose();
    this.scene.remove(this.lightningGroup);
  }
}
