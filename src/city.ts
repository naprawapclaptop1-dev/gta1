import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import type { AABB } from './types';
import {
  attachInstancedFoliageWind,
  buildBlossomAccentGeo,
  buildCoastalBroadleafGeo,
  buildCoastalShrubGeo,
  buildSeaOatsGeo,
  buildTropicalFernGeo,
  createInstancedStreetLamps,
  createInstancedTrafficLights,
  createPalmInstancedLodBatches,
  palmWindUniforms,
  vehicleEnvUniforms,
  type PalmPlacement,
  type StreetLampPlacement,
  type TrafficLightBulbMats,
  type TrafficLightPlacement,
} from './models';
import { buildCoastalBeachFoliage } from './beachFoliage';

export const BLOCK_SIZE = 38;
export const ROAD_WIDTH = 14;
export const CELL_STRIDE = BLOCK_SIZE + ROAD_WIDTH; // 52m
// 60x60 colossal sprawling metropolis (~3,120m x 3,120m = 3,600 unique blocks: supertall core, Cyber Strip, Chinatown, Brutalist Quarter, Old Town Courtyards, Sunset Arts, Art Deco Coast, Vinewood Villas, Industrial Docks, Grand Marina, Solar Badlands, Emerald Canyon, Aerospace Skyport & 3.1km Coastal Boardwalk!)
export const ROAD_CENTERS = [
  -1560, -1508, -1456, -1404, -1352, -1300, -1248, -1196, -1144, -1092, -1040, -988, -936, -884, -832, -780, -728, -676, -624, -572, -520, -468, -416, -364, -312, -260, -208, -156, -104, -52,
  0,
  52, 104, 156, 208, 260, 312, 364, 416, 468, 520, 572, 624, 676, 728, 780, 832, 884, 936, 988, 1040, 1092, 1144, 1196, 1248, 1300, 1352, 1404, 1456, 1508, 1560,
];
export const CITY_LIMIT = 1570;
export const BEACH_START_X = 1570;
export const WORLD_MIN = -1610;
export const WORLD_MAX_X = 1760;
export const WORLD_MAX_Z = 1610;
export const PIER_Z = 0;

/** O(1) check returning true if world coordinate (x, z) lies on a raised city sidewalk slab (y = 0.24). */
export function isOnSidewalk(x: number, z: number): boolean {
  const half = BLOCK_SIZE / 2;
  const bx = Math.floor(x / CELL_STRIDE);
  const bz = Math.floor(z / CELL_STRIDE);
  if (bx < -30 || bx > 29 || bz < -30 || bz > 29) return false;
  const cx = (bx + 0.5) * CELL_STRIDE;
  const cz = (bz + 0.5) * CELL_STRIDE;
  return Math.abs(x - cx) <= half && Math.abs(z - cz) <= half;
}

/** Ensures any marker, NPC, or beacon placed near a road/intersection snaps cleanly onto the raised sidewalk plaza (never on asphalt or tram tracks). */
export function snapOffRoadToSidewalk(x: number, z: number, cornerSignX = 1, cornerSignZ = 1): { x: number; z: number } {
  const rx = Math.round(x / CELL_STRIDE) * CELL_STRIDE;
  const rz = Math.round(z / CELL_STRIDE) * CELL_STRIDE;
  const dx = x - rx;
  const dz = z - rz;
  const outX = Math.abs(dx) < 8.8 ? rx + (dx === 0 ? cornerSignX : Math.sign(dx)) * 9.8 : x;
  const outZ = Math.abs(dz) < 8.8 ? rz + (dz === 0 ? cornerSignZ : Math.sign(dz)) * 9.8 : z;
  return { x: outX, z: outZ };
}

export interface SkyUniforms {
  topColor: { value: THREE.Color };
  midColor: { value: THREE.Color };
  lowColor: { value: THREE.Color };
  horizonColor: { value: THREE.Color };
  sunDir: { value: THREE.Vector3 };
  cloudOpacity: { value: number };
  cloudDark: { value: number };
  starIntensity: { value: number };
  lightningFlash: { value: number };
  uTime: { value: number };
}

export interface WaterUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uNight: { value: number };
  uSkyTop: { value: THREE.Color };
  uSkyHorizon: { value: THREE.Color };
}

export interface FoamUniforms {
  uTime: { value: number };
  uNight: { value: number };
}

export interface OceanNeonUniforms {
  [uniform: string]: THREE.IUniform<number>;
  uTime: { value: number };
  uNight: { value: number };
  uRain: { value: number };
}

export interface LampConeUniforms {
  uOpacity: { value: number };
  uColorCore: { value: THREE.Color };
  uColorMist: { value: THREE.Color };
  uTime: { value: number };
  uRain: { value: number };
  uNight: { value: number };
}

export interface WetRoadUniforms {
  uWetness: { value: number };
  uLampGlow: { value: number };
}

export interface PuddleUniforms {
  uEffectiveWet: { value: number };
  uLampGlow: { value: number };
}

export interface CityLayout {
  group: THREE.Group;
  colliders: AABB[];
  waterMesh: THREE.Mesh;
  foamMesh: THREE.Mesh;
  skyMesh: THREE.Mesh;
  skyUniforms: SkyUniforms;
  waterUniforms: WaterUniforms;
  foamUniforms: FoamUniforms;
  oceanNeonUniforms: OceanNeonUniforms;
  asphaltMat: THREE.MeshPhysicalMaterial;
  lampPoolMat: THREE.MeshBasicMaterial;
  lampHaloMat: THREE.SpriteMaterial;
  lampOuterHaloMat: THREE.SpriteMaterial;
  lampConeUniforms: LampConeUniforms;
  wetRoadUniforms: WetRoadUniforms;
  puddleUniforms: PuddleUniforms;
  lampEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; base: number }>;
  neonEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; base: number; phase: number }>;
  windowEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; base: number }>;
  streetLampPositions: Array<{ x: number; z: number }>;
  ferrisWheel: THREE.Group;
  palmTrees: THREE.Object3D[];
  palmPositions: Array<{ x: number; y: number; z: number; scale: number }>;
  puddleMat: THREE.MeshPhysicalMaterial;
  puddleRimMat: THREE.MeshBasicMaterial;
  roadCenters: number[];
  buildingFootprints: Array<{ x: number; z: number; w: number; d: number; h?: number }>;
  trafficSignals: { ns: TrafficLightBulbMats; ew: TrafficLightBulbMats };
  updateLod: (px: number, pz: number, perfMode: 'eco' | 'balanced' | 'high') => void;
}

function createSunsetSkyDome(): { mesh: THREE.Mesh; uniforms: SkyUniforms } {
  const skyGeo = new THREE.SphereGeometry(5800, 56, 36);
  const uniforms: SkyUniforms = {
    topColor: { value: new THREE.Color(0x164a96) },
    midColor: { value: new THREE.Color(0x5269aa) },
    lowColor: { value: new THREE.Color(0xf68458) },
    horizonColor: { value: new THREE.Color(0xffc378) },
    sunDir: { value: new THREE.Vector3(0.68, 0.16, -0.7).normalize() },
    cloudOpacity: { value: 0.68 },
    cloudDark: { value: 0.0 },
    starIntensity: { value: 0.0 },
    lightningFlash: { value: 0.0 },
    uTime: { value: 0.0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 clipPos = projectionMatrix * viewMatrix * wp;
        gl_Position = vec4(clipPos.xy, clipPos.w * 0.99999, clipPos.w);
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 lowColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform float cloudOpacity;
      uniform float cloudDark;
      uniform float starIntensity;
      uniform float lightningFlash;
      uniform float uTime;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        float goldenness = smoothstep(0.58, 0.02, sunDir.y) * smoothstep(-0.22, 0.02, sunDir.y) * (1.0 - starIntensity * 0.85);
        vec3 col = mix(horizonColor, lowColor, smoothstep(0.0, 0.14, h));
        col = mix(col, midColor, smoothstep(0.11, 0.42, h));
        col = mix(col, topColor, smoothstep(0.36, 0.88, h));

        // Tropical Vice City sunset gradient boost (molten amber-gold -> coral-flamingo -> electric amethyst zenith rim)
        vec3 horizDir = normalize(vec3(dir.x, 0.0, dir.z) + vec3(0.0001));
        vec3 sunHoriz = normalize(vec3(sunDir.x, 0.0, sunDir.z) + vec3(0.0001));
        float sunAzRaw = dot(horizDir, sunHoriz);
        float sunAz = pow(max(sunAzRaw, 0.0), 2.1);
        float antiAz = pow(max(-sunAzRaw, 0.0), 1.8);
        vec3 viceCoral = vec3(1.0, 0.34, 0.54);
        vec3 viceGold = vec3(1.0, 0.70, 0.22);
        vec3 viceViolet = vec3(0.46, 0.18, 0.66);
        float viceBand = exp(-pow((h - 0.13) / 0.21, 2.0)) * goldenness * (1.0 - cloudDark * 0.72);
        col = mix(col, mix(viceViolet, viceCoral, 0.44 + sunAz * 0.56), viceBand * 0.72);

        // Dual-layer Rayleigh / golden-hour horizon scattering + anti-solar Venus Belt lavender-rose glow
        float hBand = exp(-abs(dir.y - 0.018) * 8.6) * (1.0 - cloudDark * 0.60);
        vec3 glowHue = mix(horizonColor, mix(viceCoral, viceGold, sunAz * 0.84), 0.48 + goldenness * 0.52);
        col += glowHue * hBand * (0.56 + sunAz * 0.78) * (1.0 - starIntensity * 0.76);
        float venusBelt = exp(-pow((dir.y - 0.09) / 0.105, 2.0)) * antiAz * goldenness * (1.0 - cloudDark * 0.65);
        col += vec3(1.0, 0.34, 0.72) * venusBelt * 0.52;

        // Multi-layer twinkling night starfield + faint milky-way band
        if (starIntensity > 0.01 && dir.y > 0.04) {
          float mwBand = exp(-pow(abs(dir.x * 0.62 + dir.z * 0.48 - dir.y * 0.35 + 0.15), 2.0) * 12.0) * smoothstep(0.06, 0.34, dir.y);
          float mwNoise = noise(dir.xz / (dir.y + 0.45) * 4.5);
          col += vec3(0.20, 0.28, 0.52) * mwBand * mwNoise * 0.34 * starIntensity * (1.0 - cloudDark * 0.9);
          vec2 suv1 = floor((dir.xz / (dir.y + 0.36)) * 210.0);
          vec2 suv2 = floor((dir.xz / (dir.y + 0.28)) * 108.0 + 19.3);
          float st1 = hash(suv1);
          float st2 = hash(suv2);
          float twk1 = 0.65 + 0.35 * sin(uTime * (2.2 + st1 * 4.5) + st1 * 40.0);
          float twk2 = 0.7 + 0.3 * cos(uTime * 1.8 + st2 * 31.0);
          float bright1 = smoothstep(0.9945, 1.0, st1) * smoothstep(0.05, 0.32, dir.y) * twk1;
          float bright2 = smoothstep(0.9972, 1.0, st2) * smoothstep(0.1, 0.4, dir.y) * twk2;
          col += vec3(0.84, 0.91, 1.0) * bright1 * 1.35 * starIntensity * (1.0 - cloudDark * 0.85);
          col += vec3(1.0, 0.92, 0.78) * bright2 * 1.58 * starIntensity * (1.0 - cloudDark * 0.85);
        }

        // High-altitude wispy tropical cirrus streaks lit magenta-gold at sunset
        if (dir.y > 0.04) {
          vec2 cirUv = dir.xz / (dir.y + 0.20) * vec2(1.4, 3.8) + vec2(uTime * 0.0042, 0.0);
          float cirrus = noise(cirUv) * 0.6 + noise(cirUv * 2.7 + 7.2) * 0.4;
          float cMask = smoothstep(0.56, 0.85, cirrus) * smoothstep(0.04, 0.22, dir.y) * smoothstep(0.92, 0.38, dir.y) * (1.0 - cloudDark * 0.75);
          vec3 cirDay = mix(vec3(1.0, 0.94, 0.84), mix(vec3(1.0, 0.56, 0.62), vec3(1.0, 0.84, 0.40), sunAz), goldenness * 0.92);
          vec3 cirCol = mix(cirDay, vec3(0.28, 0.40, 0.66), starIntensity);
          col = mix(col, cirCol, cMask * (0.30 + goldenness * 0.18));
        }

        // 5-octave volumetric FBM clouds with coral-pink underbellies, golden rims & Beer-Lambert shadow
        if (dir.y > 0.015) {
          vec2 windDrift = vec2(uTime * 0.0085, uTime * 0.0035);
          vec2 cuv = dir.xz / (dir.y + 0.16) * 2.05 + windDrift;
          float n = noise(cuv) * 0.48
                  + noise(cuv * 2.15 + 4.1) * 0.27
                  + noise(cuv * 4.5 - 1.7) * 0.14
                  + noise(cuv * 9.2 + 2.8) * 0.07
                  + noise(cuv * 18.0 - 5.1) * 0.04;
          float nLitSample = noise(cuv + sunDir.xz * 0.18) * 0.62 + noise(cuv * 2.15 + 4.1 + sunDir.xz * 0.18) * 0.38;
          float selfShadow = smoothstep(0.84, 0.32, nLitSample);
          float threshold = mix(0.47, 0.28, cloudDark);
          float cloudMask = smoothstep(threshold, 0.78, n) * smoothstep(0.015, 0.13, dir.y) * smoothstep(0.96, 0.38, dir.y);
          float sunAlign = max(dot(dir, sunDir), 0.0);
          float sunLit = clamp(smoothstep(0.04, 0.84, sunAlign) * 0.70 + selfShadow * 0.56, 0.0, 1.0);
          float silverLining = pow(sunAlign, 5.5) * smoothstep(0.84, 0.40, n) * (1.0 - cloudDark * 0.50);
          float sunsetAmt = max(goldenness, smoothstep(0.58, 0.04, abs(sunDir.y)) * (1.0 - starIntensity));
          vec3 dayShadow = mix(midColor * 0.72, vec3(0.64, 0.22, 0.54), sunsetAmt * 0.82);
          vec3 underGlow = mix(dayShadow, vec3(1.0, 0.36, 0.56), smoothstep(0.62, 0.42, n) * sunsetAmt * 0.76);
          vec3 dayHighlight = mix(vec3(1.0, 0.99, 1.0), vec3(1.0, 0.72, 0.28), sunsetAmt);
          vec3 nightCloud = mix(vec3(0.04, 0.08, 0.18), vec3(0.20, 0.31, 0.54), sunLit * 0.52);
          vec3 clearCloud = mix(mix(underGlow, dayHighlight, sunLit), nightCloud, starIntensity);
          clearCloud += mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.62, 0.24), sunsetAmt) * silverLining * 2.05 * (1.0 - starIntensity * 0.68);
          vec3 stormCloud = mix(vec3(0.18, 0.22, 0.30), vec3(0.05, 0.07, 0.12), starIntensity);
          vec3 cloudCol = mix(clearCloud, stormCloud, cloudDark);
          col = mix(col, cloudCol, cloudMask * cloudOpacity);
        }

        // Dramatic Vice City solar corona & warm golden disc hugging the tropical horizon
        float vis = (1.0 - cloudDark * 0.68);
        if (sunDir.y > -0.18) {
          float s = max(dot(dir, sunDir), 0.0001);
          float elevFade = smoothstep(-0.18, 0.06, sunDir.y);
          vec3 mieWarm = mix(vec3(0.78, 0.88, 1.0), vec3(1.62, 0.64, 0.34), goldenness);
          col += mieWarm * pow(s, 3.2) * 1.08 * elevFade * vis;
          col += mix(vec3(1.0, 0.96, 0.88), vec3(1.0, 0.70, 0.26), goldenness) * pow(s, 14.0) * 1.12 * elevFade * vis;
          float coreDisc = smoothstep(0.9964, 0.9990, s);
          vec3 discCol = mix(vec3(1.0, 0.98, 0.92), mix(vec3(1.0, 0.30, 0.48), vec3(1.0, 0.88, 0.40), smoothstep(-0.04, 0.07, dir.y - sunDir.y)), goldenness);
          col += discCol * coreDisc * 3.15 * elevFade * vis;
          col += vec3(1.0, 0.96, 0.84) * pow(s, 220.0) * 2.65 * elevFade * vis;
        }
        if (starIntensity > 0.12) {
          vec3 moonDir = normalize(-sunDir + vec3(0.0, 0.22, 0.0));
          float m = max(dot(dir, moonDir), 0.0001);
          col += vec3(0.42, 0.66, 1.0) * pow(m, 18.0) * 0.30 * starIntensity * vis;
          col += vec3(0.95, 0.98, 1.0) * pow(m, 380.0) * 1.85 * starIntensity * vis;
        }

        col += vec3(0.62, 0.74, 0.96) * lightningFlash * 0.65;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return { mesh, uniforms };
}

function createHelipadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d323a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#ffca3a';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f2f5fa';
  ctx.fillRect(82, 66, 22, 124);
  ctx.fillRect(152, 66, 22, 124);
  ctx.fillRect(82, 117, 92, 22);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createGantryTexture(title: string, subtitle: string, bg: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#edf6f1';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 62);
  ctx.fillStyle = accent;
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(subtitle, 256, 102);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createBillboardTexture(headline: string, sub: string, bgTop: string, bgBot: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(headline, 256, 98);
  ctx.fillStyle = accent;
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(sub, 256, 148);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createNeonSignTexture(title: string, sub: string, neonHex: string, borderHex: string, vertical = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = vertical ? 192 : 512;
  c.height = vertical ? 512 : 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, c.width, c.height);

  // Double neon tube border
  ctx.shadowColor = borderHex;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);
  ctx.shadowBlur = 4;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);

  ctx.shadowColor = neonHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = neonHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    const chars = title.split('');
    ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
    const step = (c.height - 56) / Math.max(1, chars.length);
    chars.forEach((ch, i) => {
      const y = 36 + step * (i + 0.5);
      ctx.fillStyle = neonHex;
      ctx.fillText(ch, c.width / 2, y);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ch, c.width / 2, y);
      ctx.shadowBlur = 18;
    });
  } else {
    ctx.font = '900 54px "Segoe UI", Arial, sans-serif';
    ctx.fillText(title, c.width / 2, 66);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, c.width / 2, 66);
    ctx.shadowBlur = 10;
    ctx.fillStyle = borderHex;
    ctx.font = '800 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(sub, c.width / 2, 118);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function cityRng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCoastalMountainRing(group: THREE.Group) {
  const applyMountainShader = (mat: THREE.MeshStandardMaterial, baseHex: string, peakHex: string, key: string) => {
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uBaseCol = { value: new THREE.Color(baseHex) };
      shader.uniforms.uPeakCol = { value: new THREE.Color(peakHex) };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vMtnY;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 _mwp = modelMatrix * vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            _mwp = modelMatrix * instanceMatrix * vec4( transformed, 1.0 );
          #endif
          vMtnY = _mwp.y;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vMtnY;\nuniform vec3 uBaseCol;\nuniform vec3 uPeakCol;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float _mElev = clamp(vMtnY / 340.0, 0.0, 1.0);
          diffuseColor.rgb = mix(uBaseCol, uPeakCol, smoothstep(0.08, 0.86, _mElev));`,
        );
    };
  };

  const hillMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true,
  });
  applyMountainShader(hillMat, '#2b4733', '#6b7e8f', 'xb-mtn-near-v1');

  const farHillMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.02,
    flatShading: true,
  });
  applyMountainShader(farHillMat, '#3c5264', '#98aec4', 'xb-mtn-far-v1');

  const rng = cityRng(771);
  const ridgeGeo = new THREE.ConeGeometry(1, 1, 7, 1);
  const ridgeInst = new THREE.InstancedMesh(ridgeGeo, hillMat, 74);
  const farInst = new THREE.InstancedMesh(ridgeGeo, farHillMat, 58);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _pos = new THREE.Vector3();

  for (let i = 0; i < 74; i++) {
    const a = Math.PI * 0.42 + (i / 73) * Math.PI * 1.16;
    const dist = 2240 + rng() * 340;
    const rx = 220 + rng() * 195;
    const rz = 210 + rng() * 185;
    const h = 230 + rng() * 310;
    _pos.set(Math.cos(a) * dist, h * 0.36 - 10, Math.sin(a) * dist);
    _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
    _s.set(rx, h, rz);
    _m.compose(_pos, _q, _s);
    ridgeInst.setMatrixAt(i, _m);
  }
  ridgeInst.frustumCulled = false;
  ridgeInst.computeBoundingSphere();
  group.add(ridgeInst);

  for (let i = 0; i < 58; i++) {
    const a = Math.PI * 0.4 + (i / 57) * Math.PI * 1.2;
    const dist = 2760 + rng() * 440;
    const rx = 290 + rng() * 260;
    const rz = 280 + rng() * 240;
    const h = 340 + rng() * 380;
    _pos.set(Math.cos(a) * dist, h * 0.36 - 14, Math.sin(a) * dist);
    _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
    _s.set(rx, h, rz);
    _m.compose(_pos, _q, _s);
    farInst.setMatrixAt(i, _m);
  }
  farInst.frustumCulled = false;
  farInst.computeBoundingSphere();
  group.add(farInst);
}

/**
 * Multi-lane 6-lane elevated interstate ring (-754..754) + straddling Westside & North Beltway
 * express skyways (y=8.6m) with Jersey median barriers, lane striping, portal piers, and deck lights!
 */
function buildElevatedHighwayLoop(
  group: THREE.Group,
  textures: ProceduralTextures,
  lampEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; base: number }>,
  colliders: AABB[],
) {
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x353a42,
    map: textures.asphaltMap,
    roughness: 0.56,
    metalness: 0.25,
    envMapIntensity: 1.25,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x7c7f85, roughness: 0.88, metalness: 0.08 });
  const lampGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4aa,
    emissive: 0xffb347,
    emissiveIntensity: 3.1,
    roughness: 0.15,
  });
  lampEmissiveMats.push({ mat: lampGlow, base: 3.6 });
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf4c41c });
  const laneWhiteMat = new THREE.MeshBasicMaterial({ color: 0xdbe2ec });

  const hY = 8.4;
  const hw = 21.5; // Wide 6-lane interstate deck (3 lanes per direction + center Jersey barrier)
  const outerSpan = 3190;
  const westX = -1582;
  const northZ = -1582;
  const southZ = 1582;

  const segments: Array<{ x: number; z: number; len: number; rotY: number; straddle: boolean }> = [
    { x: westX, z: 0, len: outerSpan, rotY: 0, straddle: false },
    { x: -10, z: northZ, len: 3172, rotY: Math.PI / 2, straddle: false },
    { x: -10, z: southZ, len: 3172, rotY: Math.PI / 2, straddle: false },
    // Elevated urban skyway expressways straddling Westside (-624), North Beltway (-624), South Cross-Town (+728) & East Harbor (+884)!
    { x: -624, z: 0, len: 3120, rotY: 0, straddle: true },
    { x: -10, z: -624, len: 3120, rotY: Math.PI / 2, straddle: true },
    { x: -10, z: 728, len: 3120, rotY: Math.PI / 2, straddle: true },
    { x: 884, z: 0, len: 3120, rotY: 0, straddle: true },
  ];

  // Add sloped concrete on/off ramps connecting key city avenues cleanly up to the elevated skyways
  const rampGeo = new THREE.BoxGeometry(9.2, 0.72, 68);
  const rampDefs: Array<[number, number, number]> = [
    [-624 + 13.5, 286, 0],
    [-624 - 13.5, -286, Math.PI],
    [884 + 13.5, 234, 0],
    [286, -624 + 13.5, Math.PI / 2],
    [-286, 728 - 13.5, -Math.PI / 2],
  ];
  for (const [rx, rz, ry] of rampDefs) {
    const rDeck = new THREE.Mesh(rampGeo, deckMat);
    rDeck.position.set(rx, hY * 0.5, rz);
    rDeck.rotation.order = 'YXZ';
    rDeck.rotation.y = ry;
    rDeck.rotation.x = Math.atan2(hY, 68);
    rDeck.receiveShadow = true;
    group.add(rDeck);
    const rCol = new THREE.Mesh(new THREE.BoxGeometry(8.8, hY * 0.48, 2.2), concreteMat);
    const rColZ = rz + (ry === 0 ? -12 : ry === Math.PI ? 12 : 0);
    rCol.position.set(rx, hY * 0.24, rColZ);
    group.add(rCol);
    colliders.push({ minX: rx - 4.4, maxX: rx + 4.4, minZ: rColZ - 1.2, maxZ: rColZ + 1.2 });
  }

  const pierMats: THREE.Matrix4[] = [];
  const capMats: THREE.Matrix4[] = [];
  const lampMats: THREE.Matrix4[] = [];
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _qRot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const _s = new THREE.Vector3(1, 1, 1);

  for (const s of segments) {
    const sg = new THREE.Group();
    sg.position.set(s.x, hY, s.z);
    sg.rotation.y = s.rotY;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(hw, 0.95, s.len), deckMat);
    deck.castShadow = true;
    deck.receiveShadow = true;
    sg.add(deck);

    // Outer concrete Jersey guardrails + center divided highway median barrier
    for (const side of [-1, 1]) {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.25, s.len), concreteMat);
      barrier.position.set(side * (hw / 2 - 0.35), 0.95, 0);
      sg.add(barrier);
    }
    const centerMedian = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.98, s.len), concreteMat);
    centerMedian.position.set(0, 0.88, 0);
    sg.add(centerMedian);

    // Multi-lane highway striping: yellow median edge lines + 4 white lane dividers + shoulder lines
    for (const ym of [-0.55, 0.55]) {
      const yLine = new THREE.Mesh(new THREE.PlaneGeometry(0.22, s.len).rotateX(-Math.PI / 2), yellowMat);
      yLine.position.set(ym, 0.5, 0);
      sg.add(yLine);
    }
    for (const lx of [-hw * 0.34, -hw * 0.17, hw * 0.17, hw * 0.34, -hw / 2 + 1.0, hw / 2 - 1.0]) {
      const wLine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, s.len).rotateX(-Math.PI / 2), laneWhiteMat);
      wLine.position.set(lx, 0.5, 0);
      sg.add(wLine);
    }

    group.add(sg);

    // Collect instanced piers (portal straddle bents over inner expressways so ground traffic runs freely!)
    for (let t = -s.len / 2 + 26; t <= s.len / 2 - 26; t += 52) {
      const wx = s.rotY === 0 ? s.x : s.x + t;
      const wz = s.rotY === 0 ? s.z + t : s.z;
      if (s.straddle) {
        // Place portal columns on the sidewalks flanking the 14m ground road!
        for (const pSide of [-8.4, 8.4]) {
          const px = s.rotY === 0 ? wx + pSide : wx;
          const pz = s.rotY === 0 ? wz : wz + pSide;
          _m.compose(new THREE.Vector3(px, hY / 2, pz), _q, _s);
          pierMats.push(_m.clone());
          colliders.push({ minX: px - 1.25, maxX: px + 1.25, minZ: pz - 1.25, maxZ: pz + 1.25 });
        }
        _m.compose(new THREE.Vector3(wx, hY - 0.65, wz), s.rotY === 0 ? _q : _qRot, _s);
        capMats.push(_m.clone());
      } else {
        _m.compose(new THREE.Vector3(wx, hY / 2, wz), _q, _s);
        pierMats.push(_m.clone());
        colliders.push({ minX: wx - 1.25, maxX: wx + 1.25, minZ: wz - 1.25, maxZ: wz + 1.25 });
      }
      _m.compose(new THREE.Vector3(wx, hY + 6.4, wz), _q, _s);
      lampMats.push(_m.clone());
    }
  }

  const pierGeo = new THREE.CylinderGeometry(0.95, 1.2, hY, 10);
  const pierInst = new THREE.InstancedMesh(pierGeo, concreteMat, pierMats.length);
  pierMats.forEach((m, i) => pierInst.setMatrixAt(i, m));
  pierInst.computeBoundingSphere();
  group.add(pierInst);

  if (capMats.length) {
    const capInst = new THREE.InstancedMesh(new THREE.BoxGeometry(18.6, 0.85, 1.45), concreteMat, capMats.length);
    capMats.forEach((m, i) => capInst.setMatrixAt(i, m));
    capInst.computeBoundingSphere();
    group.add(capInst);
  }

  const mastPole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 6.4, 6), concreteMat, lampMats.length);
  const mastBulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.48, 8, 8), lampGlow, lampMats.length);
  lampMats.forEach((m, i) => {
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    _m.compose(new THREE.Vector3(p.x, hY + 3.2, p.z), _q, _s);
    mastPole.setMatrixAt(i, _m);
    mastBulb.setMatrixAt(i, m);
  });
  mastPole.computeBoundingSphere();
  mastBulb.computeBoundingSphere();
  group.add(mastPole, mastBulb);
}

function buildBeachPierAndWheel(
  group: THREE.Group,
  colliders: AABB[],
  lampEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; base: number }>,
): THREE.Group {
  const pierGroup = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.88, metalness: 0.04 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.65 });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.95 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.28, metalness: 0.72, envMapIntensity: 1.4 });
  const awningStripMat = new THREE.MeshStandardMaterial({ color: 0xe64833, roughness: 0.7 });
  const kioskBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e88b8, roughness: 0.62 });
  const boatHullMat = new THREE.MeshStandardMaterial({ color: 0xf5f8fc, roughness: 0.22, metalness: 0.12 });
  const boatStripeMat = new THREE.MeshStandardMaterial({ color: 0x13689c, roughness: 0.3 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b3,
    emissive: 0xffb347,
    emissiveIntensity: 3.1,
    roughness: 0.15,
  });
  lampEmissiveMats.push({ mat: lampMat, base: 3.5 });

  const startX = BEACH_START_X + 12;
  const pierLen = 176;
  const pierW = 16;
  const deckY = 1.9;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.45, pierW), deckMat);
  deck.position.set(startX + pierLen / 2, deckY, PIER_Z);
  deck.receiveShadow = true;
  deck.castShadow = true;
  pierGroup.add(deck);

  const ramp = new THREE.Mesh(new THREE.BoxGeometry(16, 0.4, pierW), deckMat);
  ramp.position.set(startX - 7.5, deckY * 0.5, PIER_Z);
  ramp.rotation.z = Math.atan2(deckY, 16);
  ramp.receiveShadow = true;
  pierGroup.add(ramp);

  for (let x = startX + 8; x <= startX + pierLen - 4; x += 13) {
    for (const z of [-pierW / 2 + 0.9, 0, pierW / 2 - 0.9]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 8), pilingMat);
      piling.position.set(x, -0.5, PIER_Z + z);
      pierGroup.add(piling);
    }
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.24), railMat);
      post.position.set(x, deckY + 0.85, PIER_Z + sz * (pierW / 2 - 0.3));
      const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8), pilingMat);
      lampPole.position.set(x, deckY + 1.8, PIER_Z + sz * (pierW / 2 - 0.35));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), lampMat);
      bulb.position.set(x, deckY + 3.65, PIER_Z + sz * (pierW / 2 - 0.35));
      pierGroup.add(post, lampPole, bulb);
    }
  }
  for (const sz of [-1, 1]) {
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.18, 0.2), railMat);
    topRail.position.set(startX + pierLen / 2, deckY + 1.32, PIER_Z + sz * (pierW / 2 - 0.3));
    pierGroup.add(topRail);
  }

  // Boardwalk carnival kiosks & coastal cafés along the main pier
  for (let kx = startX + 26; kx <= startX + 94; kx += 32) {
    const kiosk = new THREE.Group();
    kiosk.position.set(kx, deckY + 0.22, PIER_Z - 4.4);
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.0, 3.2), kioskBlueMat);
    body.position.y = 1.5;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.8, 4), awningStripMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.9;
    kiosk.add(body, roof);
    pierGroup.add(kiosk);
    colliders.push({ minX: kx - 3.1, maxX: kx + 3.1, minZ: PIER_Z - 6.0, maxZ: PIER_Z - 2.8 });
  }

  const wheelX = startX + pierLen - 24;
  const wheelBaseY = deckY + 14.5;
  for (const sz of [-2.4, 2.4]) {
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 17, 0.55), steelMat);
      leg.position.set(wheelX + sx * 4.5, deckY + 7.5, PIER_Z + sz);
      leg.rotation.z = sx * 0.28;
      leg.castShadow = true;
      pierGroup.add(leg);
    }
  }

  const ferrisWheel = new THREE.Group();
  ferrisWheel.position.set(wheelX, wheelBaseY, PIER_Z);
  const rimColors = [0xff47b3, 0x26e6ff, 0xffca3a];
  for (let r = 0; r < 2; r++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(11.4, 0.36, 10, 36),
      new THREE.MeshStandardMaterial({
        color: rimColors[r],
        emissive: rimColors[r],
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    );
    ring.position.z = r === 0 ? -1.4 : 1.4;
    ferrisWheel.add(ring);
  }

  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.18, 22.8, 0.18), steelMat);
    spoke.rotation.z = ang;
    ferrisWheel.add(spoke);
    const gCol = rimColors[i % rimColors.length];
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.6, 2.3),
      new THREE.MeshStandardMaterial({ color: gCol, emissive: gCol, emissiveIntensity: 1.5, roughness: 0.35 }),
    );
    cab.position.set(Math.cos(ang) * 11.4, Math.sin(ang) * 11.4, 0);
    ferrisWheel.add(cab);
  }

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 4.4, 16).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xffca3a, emissive: 0xffaa00, emissiveIntensity: 2.4, roughness: 0.2 }),
  );
  ferrisWheel.add(hub);
  pierGroup.add(ferrisWheel);

  // Second South Marina Boardwalk Jetty & Moored Pleasure Yachts at z = 364!
  const marinaZ = 364;
  const marinaLen = 112;
  const marinaDeck = new THREE.Mesh(new THREE.BoxGeometry(marinaLen, 0.36, 9.5), deckMat);
  marinaDeck.position.set(startX + marinaLen / 2, 1.2, marinaZ);
  marinaDeck.receiveShadow = true;
  pierGroup.add(marinaDeck);
  const marinaRamp = new THREE.Mesh(new THREE.BoxGeometry(12, 0.34, 9.5), deckMat);
  marinaRamp.position.set(startX - 5.5, 0.65, marinaZ);
  marinaRamp.rotation.z = 0.095;
  pierGroup.add(marinaRamp);

  for (let fx = startX + 34; fx <= startX + 94; fx += 30) {
    for (const fz of [-11, 11]) {
      const finger = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 16), deckMat);
      finger.position.set(fx, 0.72, marinaZ + fz * 0.78);
      pierGroup.add(finger);

      // Composite 4-part moored luxury yacht silhouette along each marina slip!
      const yacht = new THREE.Group();
      yacht.position.set(fx + 5.8, 0.12, marinaZ + fz * 0.92);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 12.6), boatHullMat);
      hull.position.y = 0.55;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.28, 0.35, 12.0), boatStripeMat);
      stripe.position.y = 0.85;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.5, 6.2), boatHullMat);
      cabin.position.set(0, 1.75, 0.6);
      const radar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.7), steelMat);
      radar.position.set(0, 2.7, 0.2);
      yacht.add(hull, stripe, cabin, radar);
      pierGroup.add(yacht);
    }
  }

  // Third North Port Cargo & Lighthouse Jetty at z = -364!
  const northJettyZ = -364;
  const northJettyLen = 96;
  const northDeck = new THREE.Mesh(new THREE.BoxGeometry(northJettyLen, 0.42, 11), deckMat);
  northDeck.position.set(startX + northJettyLen / 2, 1.35, northJettyZ);
  northDeck.receiveShadow = true;
  const northRamp = new THREE.Mesh(new THREE.BoxGeometry(12, 0.36, 11), deckMat);
  northRamp.position.set(startX - 5.5, 0.72, northJettyZ);
  northRamp.rotation.z = 0.1;
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.3, 14, 12), railMat);
  lhBase.position.set(startX + northJettyLen - 8, 8.3, northJettyZ);
  const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.92, 4.2, 12), awningStripMat);
  lhBand.position.set(startX + northJettyLen - 8, 9.2, northJettyZ);
  const lhLamp = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 10), lampMat);
  lhLamp.position.set(startX + northJettyLen - 8, 16.2, northJettyZ);
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.6, 12), kioskBlueMat);
  lhCap.position.set(startX + northJettyLen - 8, 18.0, northJettyZ);
  pierGroup.add(northDeck, northRamp, lhBase, lhBand, lhLamp, lhCap);

  // Fourth Far-South Coral Lagoon Boardwalk Jetty & Sunset Gazebo at z = 988!
  const southCoralZ = 988;
  const southCoralLen = 132;
  const coralDeck = new THREE.Mesh(new THREE.BoxGeometry(southCoralLen, 0.38, 12), deckMat);
  coralDeck.position.set(startX + southCoralLen / 2, 1.45, southCoralZ);
  coralDeck.receiveShadow = true;
  const coralRamp = new THREE.Mesh(new THREE.BoxGeometry(12, 0.34, 12), deckMat);
  coralRamp.position.set(startX - 5.5, 0.72, southCoralZ);
  coralRamp.rotation.z = 0.1;
  const gazeboBase = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.2, 0.6, 8), railMat);
  gazeboBase.position.set(startX + southCoralLen - 10, 1.75, southCoralZ);
  const gazeboRoof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 2.8, 8), awningStripMat);
  gazeboRoof.position.set(startX + southCoralLen - 10, 6.2, southCoralZ);
  for (let gi = 0; gi < 6; gi++) {
    const ga = (gi / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.6, 8), railMat);
    post.position.set(startX + southCoralLen - 10 + Math.cos(ga) * 4.8, 3.6, southCoralZ + Math.sin(ga) * 4.8);
    pierGroup.add(post);
  }
  const gazeboBulb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), lampMat);
  gazeboBulb.position.set(startX + southCoralLen - 10, 4.9, southCoralZ);
  pierGroup.add(coralDeck, coralRamp, gazeboBase, gazeboRoof, gazeboBulb);
  colliders.push({
    minX: startX + southCoralLen - 15.6,
    maxX: startX + southCoralLen - 4.4,
    minZ: southCoralZ - 5.6,
    maxZ: southCoralZ + 5.6,
  });

  // Fifth Far-North Aerospace Bay Observation Pier at z = -988!
  const northObsZ = -988;
  const northObsLen = 118;
  const obsDeck = new THREE.Mesh(new THREE.BoxGeometry(northObsLen, 0.4, 11.5), deckMat);
  obsDeck.position.set(startX + northObsLen / 2, 1.5, northObsZ);
  obsDeck.receiveShadow = true;
  const obsRamp = new THREE.Mesh(new THREE.BoxGeometry(12, 0.36, 11.5), deckMat);
  obsRamp.position.set(startX - 5.5, 0.76, northObsZ);
  obsRamp.rotation.z = 0.11;
  const obsTower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.6, 18, 8), steelMat);
  obsTower.position.set(startX + northObsLen - 10, 10.5, northObsZ);
  const obsDeckTop = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.2, 1.6, 10), kioskBlueMat);
  obsDeckTop.position.set(startX + northObsLen - 10, 19.6, northObsZ);
  const obsBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 10), lampMat);
  obsBeacon.position.set(startX + northObsLen - 10, 21.4, northObsZ);
  pierGroup.add(obsDeck, obsRamp, obsTower, obsDeckTop, obsBeacon);

  colliders.push({ minX: wheelX - 5, maxX: wheelX + 5, minZ: PIER_Z - 3.2, maxZ: PIER_Z + 3.2 });
  colliders.push({
    minX: startX + northJettyLen - 10.4,
    maxX: startX + northJettyLen - 5.6,
    minZ: northJettyZ - 2.4,
    maxZ: northJettyZ + 2.4,
  });
  colliders.push({
    minX: startX + northObsLen - 12.6,
    maxX: startX + northObsLen - 7.4,
    minZ: northObsZ - 2.6,
    maxZ: northObsZ + 2.6,
  });
  group.add(pierGroup);
  return ferrisWheel;
}

export function buildCity(textures: ProceduralTextures): CityLayout {
  const rng = cityRng(2026);
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const buildingFootprints: Array<{ x: number; z: number; w: number; d: number; h?: number }> = [];
  const lampEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
  const neonEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; base: number; phase: number }> = [];
  const windowEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
  const streetLampPositions: Array<{ x: number; z: number }> = [];
  const palmTrees: THREE.Object3D[] = [];
  const palmPlacements: PalmPlacement[] = [];
  const addPalm = (x: number, y: number, z: number, height = 9.5) => {
    palmPlacements.push({
      x,
      y,
      z,
      scale: height / 10.0,
      yaw: rng() * Math.PI * 2,
      variant: Math.floor(rng() * 4),
    });
    // Solid palm trunk collider so cars and motorcycles cannot drive through palm trees
    colliders.push({ minX: x - 0.42, maxX: x + 0.42, minZ: z - 0.42, maxZ: z + 0.42 });
  };

  const { mesh: skyMesh, uniforms: skyUniforms } = createSunsetSkyDome();
  group.add(skyMesh);

  // Tile PBR textures cleanly across the colossal 8,600m open-world map!
  textures.asphaltMap.repeat.set(560, 560);
  textures.asphaltBump.repeat.set(560, 560);
  textures.asphaltNormal.repeat.set(560, 560);
  textures.asphaltRough.repeat.set(560, 560);
  textures.sandMap.repeat.set(18, 480);
  textures.sandNormal.repeat.set(18, 480);
  textures.grassMap.repeat.set(8, 8);
  textures.grassBump.repeat.set(8, 8);
  textures.grassNormal.repeat.set(8, 8);
  textures.waterMap.repeat.set(78, 186);

  const wetRoadUniforms: WetRoadUniforms = {
    uWetness: { value: 0.06 },
    uLampGlow: { value: 0.22 },
  };
  const baseGeo = new THREE.PlaneGeometry(10800, 10800, 48, 48);
  baseGeo.rotateX(-Math.PI / 2);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: 0x222731,
    map: textures.asphaltMap,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.62, 0.62),
    bumpMap: textures.asphaltBump,
    bumpScale: 0.24,
    roughnessMap: textures.asphaltRough,
    roughness: 0.78,
    metalness: 0.06,
    clearcoat: 0.04,
    clearcoatRoughness: 0.55,
    ior: 1.46,
    specularIntensity: 0.38,
    envMapIntensity: 0.45,
  });
  baseMat.customProgramCacheKey = () => 'gtxr_wet_boulevard_v2';
  baseMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWetness = wetRoadUniforms.uWetness;
    shader.uniforms.uLampGlow = wetRoadUniforms.uLampGlow;
    shader.uniforms.uSkyZenith = vehicleEnvUniforms.uSkyZenith;
    shader.uniforms.uSkyHorizon = vehicleEnvUniforms.uSkyHorizon;
    shader.uniforms.uSunColor = vehicleEnvUniforms.uSunColor;
    shader.uniforms.uSunDir = vehicleEnvUniforms.uSunDir;
    shader.uniforms.uRainWet = vehicleEnvUniforms.uRainWet;
    shader.uniforms.uLightning = vehicleEnvUniforms.uLightning;
    shader.uniforms.uNight = vehicleEnvUniforms.uNight;
    shader.uniforms.uTime = vehicleEnvUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWetAsphWorld;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vWetAsphWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWetness;
uniform float uLampGlow;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uRainWet;
uniform float uLightning;
uniform float uNight;
uniform float uTime;
varying vec3 vWetAsphWorld;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
  vec2 _awp = vWetAsphWorld.xz;
  // Localized wet boulevard dampness patches concentrated along downtown corridors & Ocean Drive
  float _downtownZone = 1.0 - smoothstep( 170.0, 420.0, length( _awp ) );
  float _blvdAxis = max(
    1.0 - smoothstep( 10.0, 26.0, abs( _awp.x ) ),
    1.0 - smoothstep( 10.0, 26.0, abs( _awp.y ) )
  ) * ( 1.0 - smoothstep( 260.0, 560.0, length( _awp ) ) );
  float _coastStrip = ( 1.0 - smoothstep( 6.0, 44.0, abs( _awp.x - ${BEACH_START_X - 12}.0 ) ) );
  float _patch = 0.5 + 0.5 * (
    sin( _awp.x * 0.085 + cos( _awp.y * 0.07 ) * 1.4 ) * 0.52 +
    cos( _awp.y * 0.135 - sin( _awp.x * 0.095 ) * 1.1 ) * 0.34 +
    sin( ( _awp.x + _awp.y ) * 0.24 ) * 0.14
  );
  // Subtle micro-aggregate variation breaks up large asphalt flats naturally
  float _grainTex = 0.94 + 0.10 * sin( _awp.x * 1.9 + _awp.y * 1.3 ) * cos( _awp.y * 2.3 - _awp.x * 1.5 );
  outgoingLight *= _grainTex;

  float _localWet = clamp(
    uWetness * ( 0.48 + 0.52 * smoothstep( 0.24, 0.78, _patch ) ) +
    ( _downtownZone * 0.22 + _blvdAxis * 0.28 + _coastStrip * 0.32 ) * smoothstep( 0.36, 0.80, _patch ) * max( uLampGlow, uWetness ),
    0.0,
    1.0
  );

  // Subtle dark wet-asphalt absorption so reflections pop cleanly without whiteout glare
  outgoingLight *= 1.0 - _localWet * 0.18;

  vec3 _av = normalize( cameraPosition - vWetAsphWorld );
  float _afres = pow( clamp( 1.0 - max( _av.y, 0.0 ), 0.0, 1.0 ), 3.0 );
  vec3 _ar = reflect( -_av, vec3( 0.0, 1.0, 0.0 ) );

  // Live sky horizon/zenith reflection across wet boulevard asphalt
  float _skyMix = clamp( _ar.y * 1.45, 0.0, 1.0 );
  vec3 _skyRef = mix( uSkyHorizon, uSkyZenith, _skyMix );
  float _sunGlint = pow( max( dot( _ar, normalize( uSunDir ) ), 0.0 ), 22.0 ) * ( 1.0 - uNight * 0.86 );
  _skyRef += uSunColor * _sunGlint * 0.92;

  // Elongated sodium street-lamp streaks & vibrant downtown Vice City neon reflections
  float _gx = abs( mod( _awp.x + 26.0, 52.0 ) - 26.0 );
  float _gz = abs( mod( _awp.y + 26.0, 52.0 ) - 26.0 );
  float _lampPool = exp( -( _gx * _gx + _gz * _gz ) * 0.0082 );
  float _streakX = exp( -_gx * _gx * 0.042 ) * ( 0.45 + 0.55 * sin( _awp.y * 0.35 + _patch * 4.0 ) );
  float _streakZ = exp( -_gz * _gz * 0.042 ) * ( 0.45 + 0.55 * cos( _awp.x * 0.35 - _patch * 3.5 ) );
  float _lampStreak = clamp( _lampPool * 0.92 + ( _streakX + _streakZ ) * 0.28, 0.0, 1.0 );
  vec3 _sodiumCol = vec3( 1.0, 0.65, 0.28 );

  float _neonZone = clamp( _downtownZone + _blvdAxis * 0.85 + _coastStrip * 1.0, 0.0, 1.0 );
  float _neonBand = 0.5 + 0.5 * sin( _awp.y * 0.14 + _awp.x * 0.11 + _patch * 2.2 );
  vec3 _neonCol = mix( vec3( 1.0, 0.22, 0.72 ), vec3( 0.14, 0.92, 1.0 ), smoothstep( 0.26, 0.74, _neonBand ) );

  // Raindrop shimmer on wet film
  float _spark = 0.5 + 0.5 * sin( _awp.x * 11.3 + uTime * 7.2 ) * cos( _awp.y * 9.7 - uTime * 6.4 );
  float _rainShimmer = uRainWet * smoothstep( 0.80, 0.99, _spark ) * 0.14;

  vec3 _wetRef = _skyRef * ( 0.20 + 0.34 * _afres );
  _wetRef += _sodiumCol * _lampStreak * uLampGlow * ( 0.26 + 0.34 * _afres );
  _wetRef += _neonCol * _neonZone * max( uLampGlow, 0.32 * uNight ) * ( 0.15 + 0.26 * _afres ) * smoothstep( 0.30, 0.82, _patch );
  _wetRef += mix( uSkyHorizon, vec3( 0.86, 0.92, 1.0 ), 0.65 ) * ( _rainShimmer + uLightning * 0.28 );

  float _refStrength = _localWet * ( 0.24 + _afres * 0.62 );
  outgoingLight += clamp( _wetRef * _refStrength, vec3( 0.0 ), vec3( 0.68 ) );
}
#include <opaque_fragment>`,
      );
  };
  const baseGround = new THREE.Mesh(baseGeo, baseMat);
  baseGround.receiveShadow = true;
  group.add(baseGround);

  // Expansive east coastal sand beach & live GLSL wave-animated ocean with golden sun-glitter path
  const sandGeo = new THREE.PlaneGeometry(210, 10800);
  sandGeo.rotateX(-Math.PI / 2);
  const sandMesh = new THREE.Mesh(
    sandGeo,
    new THREE.MeshStandardMaterial({
      map: textures.sandMap,
      normalMap: textures.sandNormal,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughness: 0.91,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  sandMesh.position.set(BEACH_START_X + 82, 0.02, 0);
  sandMesh.receiveShadow = true;
  group.add(sandMesh);

  const waterUniforms: WaterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: skyUniforms.sunDir.value.clone() },
    uNight: { value: 0.16 },
    uSkyTop: { value: skyUniforms.topColor.value.clone() },
    uSkyHorizon: { value: skyUniforms.horizonColor.value.clone() },
  };
  const waterGeo = new THREE.PlaneGeometry(4200, 8600, 72, 72);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float swell = sin(wp.z * 0.055 + uTime * 1.35) * 0.18 + cos(wp.x * 0.08 - uTime * 1.65) * 0.13;
        wp.y += swell;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uNight;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      varying vec3 vWorldPos;

      float waveHeight(vec2 p, float t) {
        float h = 0.0;
        h += sin(dot(p, vec2(0.17, 0.11)) + t * 1.75) * 0.42;
        h += sin(dot(p, vec2(-0.14, 0.23)) - t * 1.45) * 0.32;
        h += sin(dot(p, vec2(0.42, -0.28)) + t * 2.35) * 0.16;
        h += cos(dot(p, vec2(0.68, 0.54)) - t * 2.85) * 0.09;
        h += sin(dot(p, vec2(-1.12, 0.78)) + t * 3.4) * 0.045;
        h += cos(dot(p, vec2(1.45, -1.05)) - t * 3.9) * 0.028;
        h += sin(dot(p, vec2(2.3, 1.8)) + t * 4.6) * 0.015;
        return h;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float eps = 0.26;
        float h0 = waveHeight(p, uTime);
        float hx = waveHeight(p + vec2(eps, 0.0), uTime);
        float hz = waveHeight(p + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((h0 - hx) * 0.48, 1.0, (h0 - hz) * 0.48));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(V, N), 0.0), 4.2);
        fresnel = clamp(0.08 + fresnel * 0.92, 0.0, 1.0);

        float shoreDist = max(0.0, vWorldPos.x - ${BEACH_START_X + 68}.0);
        float deepT = smoothstep(0.0, 145.0, shoreDist);
        vec3 shallowCol = mix(vec3(0.04, 0.62, 0.64), vec3(0.02, 0.16, 0.28), uNight);
        vec3 deepCol = mix(vec3(0.015, 0.18, 0.38), vec3(0.008, 0.05, 0.15), uNight);
        vec3 waterBase = mix(shallowCol, deepCol, deepT);

        // Shallow turquoise subsurface scattering through backlit wave crests + whitecap lace
        vec3 lightDir = normalize(vec3(uSunDir.x, max(0.12, abs(uSunDir.y)), uSunDir.z));
        float crestSSS = clamp(h0 * 1.25 + 0.38, 0.0, 1.0) * pow(max(dot(V, -lightDir + N * 0.5), 0.0), 3.0);
        waterBase += vec3(0.06, 0.86, 0.78) * crestSSS * (1.0 - deepT * 0.64) * (1.0 - uNight * 0.72) * 0.92;
        float whitecap = smoothstep(0.58, 0.86, h0) * (0.55 + 0.45 * sin(dot(p, vec2(0.8, 0.6)) + uTime * 2.2));
        waterBase = mix(waterBase, mix(vec3(0.95, 0.99, 1.0), vec3(0.48, 0.66, 0.90), uNight), whitecap * 0.34);

        // Fresnel sky mirror + vibrant sunset & coastal city neon glow at dusk/night
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, smoothstep(0.0, 0.42, max(R.y, 0.0)));
        float cityGlow = max(0.0, -R.x) * (1.0 - smoothstep(0.0, 0.34, abs(R.y))) * max(uNight, 0.42);
        skyRefl += mix(vec3(0.96, 0.34, 0.66), vec3(0.32, 0.82, 1.0), 0.5 + 0.5 * sin(p.y * 0.08)) * cityGlow * 0.56;
        vec3 col = mix(waterBase, skyRefl, fresnel * 0.92);

        // Crisp sun/moon sparkle glitter column across ocean wave crests
        vec3 H = normalize(lightDir + V);
        float specSharp = pow(max(dot(N, H), 0.0), 420.0);
        float specBroad = pow(max(dot(N, H), 0.0), 32.0);
        float goldTilt = smoothstep(0.55, 0.06, abs(uSunDir.y)) * (1.0 - uNight);
        vec3 daySunCol = mix(vec3(2.05, 1.45, 0.88), vec3(2.45, 1.18, 0.48), goldTilt);
        vec3 sunCol = mix(daySunCol, vec3(0.62, 0.88, 1.48), uNight);
        col += sunCol * (specSharp * 3.6 + specBroad * 0.46);

        // Distance aerial mist blend into horizon
        float camDist = length(cameraPosition - vWorldPos);
        float mist = smoothstep(760.0, 3600.0, camDist);
        col = mix(col, uSkyHorizon, mist * 0.70);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(BEACH_START_X + 2175, -0.14, 0);
  group.add(waterMesh);

  const foamUniforms: FoamUniforms = {
    uTime: { value: 0 },
    uNight: { value: 0.16 },
  };
  const foamGeo = new THREE.PlaneGeometry(18, 10800);
  foamGeo.rotateX(-Math.PI / 2);
  const foamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: foamUniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: `varying vec2 vUv; varying vec3 vWp; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWp = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      varying vec2 vUv;
      varying vec3 vWp;
      void main() {
        float w = sin(vWp.z * 0.085 + uTime * 1.6) * 0.14 + cos(vWp.z * 0.21 - uTime * 1.1) * 0.07;
        float x = vUv.x + w;
        float crest = smoothstep(0.16, 0.42, x) * (1.0 - smoothstep(0.48, 0.92, x));
        float lace = 0.55 + 0.45 * sin(vWp.z * 0.9 + uTime * 2.4) * cos(x * 18.0 - uTime * 3.1);
        float alpha = crest * lace * mix(0.76, 0.38, uNight);
        vec3 col = mix(vec3(0.95, 0.99, 1.0), vec3(0.48, 0.66, 0.88), uNight);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const foamMesh = new THREE.Mesh(foamGeo, foamMat);
  foamMesh.position.set(BEACH_START_X + 68, -0.02, 0);
  group.add(foamMesh);

  // Mountains, Elevated Highway Ring, and Beach Pier + Ferris Wheel
  buildCoastalMountainRing(group);
  buildElevatedHighwayLoop(group, textures, lampEmissiveMats, colliders);
  const ferrisWheel = buildBeachPierAndWheel(group, colliders, lampEmissiveMats);

  // Wooden lifeguard towers along the expanded 3,120m golden sand beach
  const lgWood = new THREE.MeshStandardMaterial({ color: 0xf0ead6, roughness: 0.72 });
  const lgAccent = new THREE.MeshStandardMaterial({ color: 0x2685b8, roughness: 0.65 });
  for (let z = -1480; z <= 1480; z += 92) {
    if (Math.abs(z - PIER_Z) < 32 || Math.abs(z - 364) < 28 || Math.abs(z + 364) < 28 || Math.abs(z - 988) < 28 || Math.abs(z + 988) < 28) continue;
    const lg = new THREE.Group();
    lg.position.set(BEACH_START_X + 38, 0.02, z);
    colliders.push({ minX: BEACH_START_X + 36.4, maxX: BEACH_START_X + 39.6, minZ: z - 1.6, maxZ: z + 1.6 });
    for (const sx of [-1.2, 1.2]) {
      for (const sz of [-1.2, 1.2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.0, 0.18), lgWood);
        leg.position.set(sx, 1.5, sz);
        lg.add(leg);
      }
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 3.2), lgWood);
    deck.position.y = 3.0;
    const hut = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), lgAccent);
    hut.position.y = 4.2;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.26, 3.2), lgWood);
    roof.position.y = 5.4;
    lg.add(deck, hut, roof);
    group.add(lg);
  }

  // Distant Downtown Skyline Ring framing the massive 2,288m metropolis with setback crowns & aviation beacons
  const skyWinMap = textures.facades[0].map.clone();
  skyWinMap.repeat.set(2, 4);
  skyWinMap.needsUpdate = true;
  const skyWinEm = textures.facades[0].emissiveMap.clone();
  skyWinEm.repeat.set(2, 4);
  skyWinEm.needsUpdate = true;
  const skylineMatDark = new THREE.MeshStandardMaterial({
    color: 0x26344a,
    map: skyWinMap,
    emissive: new THREE.Color(0xffbe72),
    emissiveMap: skyWinEm,
    emissiveIntensity: 0.58,
    roughness: 0.28,
    metalness: 0.74,
    envMapIntensity: 1.55,
  });
  windowEmissiveMats.push({ mat: skylineMatDark, base: 0.58 });
  const skylineMatWarm = new THREE.MeshStandardMaterial({
    color: 0x3b4159,
    map: skyWinMap,
    emissive: new THREE.Color(0xffb46e),
    emissiveMap: skyWinEm,
    emissiveIntensity: 0.46,
    roughness: 0.34,
    metalness: 0.62,
    envMapIntensity: 1.35,
  });
  windowEmissiveMats.push({ mat: skylineMatWarm, base: 0.46 });
  const skyCrownMat = new THREE.MeshStandardMaterial({
    color: 0x1d2738,
    roughness: 0.4,
    metalness: 0.7,
    envMapIntensity: 1.2,
  });
  const skyBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });

  const skylineTowers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), skylineMatDark, 96);
  const skylineCrowns = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), skyCrownMat, 96);
  const skylineBeacons = new THREE.InstancedMesh(new THREE.SphereGeometry(1.35, 6, 6), skyBeaconMat, 96);
  const skylineWarm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), skylineMatWarm, 68);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  for (let i = 0; i < 96; i++) {
    const a = Math.PI * 0.44 + (i / 95) * Math.PI * 1.12;
    const dist = 1860 + (i % 4) * 85;
    const w = 28 + (i % 5) * 9;
    const h = 112 + ((i * 31) % 192);
    const d = 28 + (i % 3) * 9;
    const bx = Math.cos(a) * dist;
    const bz = Math.sin(a) * dist;
    _s.set(w, h, d);
    _m.compose(new THREE.Vector3(bx, h / 2 - 2, bz), _q, _s);
    skylineTowers.setMatrixAt(i, _m);
    const ch = 14 + (i % 3) * 10;
    _s.set(w * 0.62, ch, d * 0.62);
    _m.compose(new THREE.Vector3(bx, h - 2 + ch / 2, bz), _q, _s);
    skylineCrowns.setMatrixAt(i, _m);
    _s.set(1, 1, 1);
    _m.compose(new THREE.Vector3(bx, h - 1 + ch + (i % 2) * 5, bz), _q, _s);
    skylineBeacons.setMatrixAt(i, _m);
  }
  skylineTowers.frustumCulled = false;
  skylineCrowns.frustumCulled = false;
  skylineBeacons.frustumCulled = false;
  skylineTowers.computeBoundingSphere();
  skylineCrowns.computeBoundingSphere();
  skylineBeacons.computeBoundingSphere();
  group.add(skylineTowers, skylineCrowns, skylineBeacons);

  for (let i = 0; i < 68; i++) {
    const a = Math.PI * 0.46 + (i / 67) * Math.PI * 1.08;
    const dist = 2090 + (i % 3) * 90;
    const w = 32 + (i % 4) * 10;
    const h = 120 + ((i * 41) % 180);
    _s.set(w, h, 32);
    _m.compose(new THREE.Vector3(Math.cos(a) * dist, h / 2 - 2, Math.sin(a) * dist), _q, _s);
    skylineWarm.setMatrixAt(i, _m);
  }
  skylineWarm.frustumCulled = false;
  skylineWarm.computeBoundingSphere();
  group.add(skylineWarm);

  // Instanced weathered retro-reflective road markings across 11x11 avenues
  const yellowLineMat = new THREE.MeshStandardMaterial({
    color: 0xb98c24,
    emissive: 0x0a0700,
    emissiveIntensity: 0.04,
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const whiteLineMat = new THREE.MeshStandardMaterial({
    color: 0xb2bac4,
    emissive: 0x050608,
    emissiveIntensity: 0.03,
    roughness: 0.9,
    metalness: 0.02,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const roadStudMat = new THREE.MeshStandardMaterial({
    color: 0xe6b244,
    emissive: 0xffa62b,
    emissiveIntensity: 0.95,
    roughness: 0.28,
    metalness: 0.3,
  });
  neonEmissiveMats.push({ mat: roadStudMat, base: 1.15, phase: 0.3 });
  const manholeMat = new THREE.MeshStandardMaterial({
    color: 0x3a3f48,
    roughness: 0.56,
    metalness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const yellowSegs: THREE.Matrix4[] = [];
  const whiteSegs: THREE.Matrix4[] = [];
  const accentStripMats: THREE.Matrix4[] = [];
  const accentStripColors: THREE.Color[] = [];
  const streetAccentPalette = [
    new THREE.Color(0x00d9ff), // Cyber Neon Cyan
    new THREE.Color(0x18b863), // Emerald Protected Bike Lane
    new THREE.Color(0xc8233f), // Crimson Bus-Only Express Lane
    new THREE.Color(0xe6a82e), // Warm Amber Art-Deco Pavers
    new THREE.Color(0xe83eb2), // Miami Vice Magenta Strip
    new THREE.Color(0xc96c38), // Terracotta Canyon Shoulder
    new THREE.Color(0x9b5cff), // Sunset Arts Violet Strip
    new THREE.Color(0x38bdf8), // Electric Tramway Corridor
  ];
  const manholes: THREE.Matrix4[] = [];
  const roadStuds: THREE.Matrix4[] = [];
  const _qRot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);

  for (const rc of ROAD_CENTERS) {
    const rcIdx = Math.abs(Math.round(rc / 52));
    const roadStyle = rcIdx % 4; // 0: 4-lane express, 1: coastal/commercial 2-lane, 2: arterial 3-lane, 3: scenic avenue
    const isExpress = rc === 0 || Math.abs(rc) === 312 || Math.abs(rc) === 624 || Math.abs(rc) === 884 || Math.abs(rc) === 1144 || Math.abs(rc) === 1248 || Math.abs(rc) === 1456 || Math.abs(rc) === 1560 || roadStyle === 0;
    const zTheme = Math.abs(Math.round(rc / 52) * 37 + 11) % streetAccentPalette.length;
    const xTheme = Math.abs(Math.round(rc / 52) * 37 + 23) % streetAccentPalette.length;
    for (let p = -1560; p < 1560; p += 52) {
      const segMid = p + 26;
      // Per-street colored signature lane strips (bike lanes, bus lanes, neon borders, sandstone shoulders)
      const stripWidthZ = zTheme === 1 ? 1.15 : zTheme === 2 ? 2.1 : 0.42;
      const stripOffZ = zTheme === 1 ? 5.65 : zTheme === 2 ? 4.95 : 6.72;
      const stripWidthX = xTheme === 1 ? 1.15 : xTheme === 2 ? 2.1 : 0.42;
      const stripOffX = xTheme === 1 ? 5.65 : xTheme === 2 ? 4.95 : 6.72;
      for (const side of [-1, 1]) {
        _s.set(stripWidthZ, 1, 36);
        _m.compose(new THREE.Vector3(rc + side * stripOffZ, 0.062, segMid), _q, _s);
        accentStripMats.push(_m.clone());
        accentStripColors.push(streetAccentPalette[zTheme]);

        _s.set(stripWidthX, 1, 36);
        _m.compose(new THREE.Vector3(segMid, 0.062, rc + side * stripOffX), _qRot, _s);
        accentStripMats.push(_m.clone());
        accentStripColors.push(streetAccentPalette[xTheme]);
      }
      // Varied center divider geometry per street!
      if (roadStyle === 1 && !isExpress) {
        // Wide single crisp yellow dashed center line on scenic commercial avenues
        for (const dOff of [-10, 0, 10]) {
          _s.set(0.18, 1, 5.2);
          _m.compose(new THREE.Vector3(rc, 0.066, segMid + dOff), _q, _s);
          yellowSegs.push(_m.clone());
          _m.compose(new THREE.Vector3(segMid + dOff, 0.066, rc), _qRot, _s);
          yellowSegs.push(_m.clone());
        }
      } else {
        // Double yellow center dividers (authentic California highway width)
        for (const off of [-0.145, 0.145]) {
          _s.set(roadStyle === 2 ? 0.12 : 0.095, 1, 34);
          _m.compose(new THREE.Vector3(rc + off, 0.066, segMid), _q, _s);
          yellowSegs.push(_m.clone());
          _m.compose(new THREE.Vector3(segMid, 0.066, rc + off), _qRot, _s);
          yellowSegs.push(_m.clone());
        }
      }
      // Subtle glowing amber cat's-eye road studs framing expressways & major avenues
      if (isExpress || roadStyle === 2 || Math.abs(rc) <= 416) {
        _s.set(1, 1, 1);
        const studOffs = roadStyle === 0 || isExpress ? [-14, -7, 0, 7, 14] : [-12, 0, 12];
        for (const sOff of studOffs) {
          _m.compose(new THREE.Vector3(rc, 0.072, segMid + sOff), _q, _s);
          roadStuds.push(_m.clone());
          _m.compose(new THREE.Vector3(segMid + sOff, 0.072, rc), _q, _s);
          roadStuds.push(_m.clone());
        }
      }
      // Crisp white lane shoulder edge lines (varied inset for bike-lane streets)
      const edgeOffset = roadStyle === 1 ? 5.6 : 6.45;
      for (const edge of [-edgeOffset, edgeOffset]) {
        _s.set(roadStyle === 1 ? 0.22 : 0.16, 1, 34);
        _m.compose(new THREE.Vector3(rc + edge, 0.066, segMid), _q, _s);
        whiteSegs.push(_m.clone());
        _m.compose(new THREE.Vector3(segMid, 0.066, rc + edge), _qRot, _s);
        whiteSegs.push(_m.clone());
      }
      // Dashed multi-lane dividers unique to each street profile
      const laneOffsets = isExpress
        ? [-4.3, -2.15, 2.15, 4.3]
        : roadStyle === 2
          ? [-3.8, -1.9, 3.6]
          : roadStyle === 1
            ? [-2.8, 2.8]
            : [-3.3, 3.3];
      const dashLen = roadStyle === 3 ? 3.2 : roadStyle === 0 ? 4.8 : 4.2;
      const dashSpots = roadStyle === 3 ? [-9, 9] : [-10, 0, 10];
      for (const laneD of laneOffsets) {
        for (const dOff of dashSpots) {
          _s.set(0.13, 1, dashLen);
          _m.compose(new THREE.Vector3(rc + laneD, 0.066, segMid + dOff), _q, _s);
          whiteSegs.push(_m.clone());
          _m.compose(new THREE.Vector3(segMid + dOff, 0.066, rc + laneD), _qRot, _s);
          whiteSegs.push(_m.clone());
        }
      }
      // Crisp white stop bars preceding crosswalks + zebra crosswalk bars at every intersection
      for (const endOff of [9.0, 43.0]) {
        const stopShift = endOff < 20 ? 11.4 : 40.6;
        _s.set(5.6, 1, 0.42);
        _m.compose(new THREE.Vector3(rc + (endOff < 20 ? 3.2 : -3.2), 0.068, p + stopShift), _q, _s);
        whiteSegs.push(_m.clone());
        _m.compose(new THREE.Vector3(p + stopShift, 0.068, rc + (endOff < 20 ? -3.2 : 3.2)), _qRot, _s);
        whiteSegs.push(_m.clone());
        const zebraStep = roadStyle === 2 ? 1.48 : 1.72;
        for (let sx = -5.2; sx <= 5.2; sx += zebraStep) {
          _s.set(roadStyle === 2 ? 0.62 : 0.76, 1, 2.85);
          _m.compose(new THREE.Vector3(rc + sx, 0.07, p + endOff), _q, _s);
          whiteSegs.push(_m.clone());
          _m.compose(new THREE.Vector3(p + endOff, 0.07, rc + sx), _qRot, _s);
          whiteSegs.push(_m.clone());
        }
      }
      _s.set(1, 1, 1);
      _m.compose(new THREE.Vector3(rc + 2.4, 0.052, segMid - 6), _q, _s);
      manholes.push(_m.clone());
    }
  }

  const lineGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const addInst = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], shadow = false) => {
    if (!mats.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.receiveShadow = shadow;
    inst.castShadow = false;
    inst.frustumCulled = false;
    inst.computeBoundingSphere();
    group.add(inst);
  };
  addInst(lineGeo, yellowLineMat, yellowSegs, true);
  addInst(lineGeo, whiteLineMat, whiteSegs, true);
  if (accentStripMats.length > 0) {
    const accentLaneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.14,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const accentInst = new THREE.InstancedMesh(lineGeo, accentLaneMat, accentStripMats.length);
    for (let ai = 0; ai < accentStripMats.length; ai++) {
      accentInst.setMatrixAt(ai, accentStripMats[ai]);
      accentInst.setColorAt(ai, accentStripColors[ai]);
    }
    accentInst.instanceMatrix.needsUpdate = true;
    if (accentInst.instanceColor) accentInst.instanceColor.needsUpdate = true;
    accentInst.receiveShadow = true;
    accentInst.frustumCulled = false;
    accentInst.computeBoundingSphere();
    group.add(accentInst);
  }
  addInst(new THREE.BoxGeometry(0.18, 0.04, 0.18), roadStudMat, roadStuds);
  addInst(new THREE.CircleGeometry(0.52, 12).rotateX(-Math.PI / 2), manholeMat, manholes);

  // Shared PBR Materials
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xbcb4a8,
    map: textures.sidewalkMap,
    normalMap: textures.sidewalkNormal,
    normalScale: new THREE.Vector2(0.48, 0.48),
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.14,
    roughness: 0.84,
    metalness: 0.02,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x76726a, roughness: 0.86 });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.grassMap,
    normalMap: textures.grassNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    bumpMap: textures.grassBump,
    bumpScale: 0.16,
    roughness: 0.90,
    metalness: 0.0,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x353a42, roughness: 0.88 });
  const baseBlockMat = new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.6, metalness: 0.22, envMapIntensity: 0.65 });
  const acMat = new THREE.MeshStandardMaterial({ color: 0x7c848f, roughness: 0.48, metalness: 0.5 });
  const hydrantMat = new THREE.MeshStandardMaterial({ color: 0xcc2929, roughness: 0.45, metalness: 0.35 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x5c402a, roughness: 0.82 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.38, metalness: 0.85 });
  const stuccoMats = [0xefe5d4, 0xe8d5c2, 0xdce4e8, 0xf2e8e1].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.84, metalness: 0.04 }),
  );
  const villaRoofMats = [0xb34b32, 0x8c3c2e, 0x5e6a73].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }),
  );
  const warehouseMat = new THREE.MeshStandardMaterial({ color: 0x5b646e, roughness: 0.65, metalness: 0.55 });
  const containerMats = [0xc0392b, 0x2471a3, 0xd68910, 0x1f7a5c].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.35 }),
  );
  const shopGlowMat = new THREE.MeshStandardMaterial({
    map: textures.storefrontMap,
    emissive: 0xffcf88,
    emissiveMap: textures.storefrontEmissiveMap,
    emissiveIntensity: 0.95,
    roughness: 0.12,
    metalness: 0.50,
    envMapIntensity: 1.48,
  });
  windowEmissiveMats.push({ mat: shopGlowMat, base: 0.95 });

  const streetLampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe9c2,
    emissive: 0xffa83e,
    emissiveIntensity: 1.6,
    roughness: 0.16,
  });
  lampEmissiveMats.push({ mat: streetLampBulbMat, base: 2.4 });

  const lampHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffcc76,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const lampOuterHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xff8f38,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const lampConeUniforms: LampConeUniforms = {
    uOpacity: { value: 0.18 },
    uColorCore: { value: new THREE.Color(0xffcd7e) },
    uColorMist: { value: new THREE.Color(0xff8e3a) },
    uTime: { value: 0 },
    uRain: { value: 0 },
    uNight: { value: 0.35 },
  };
  const lampConeGeo = new THREE.CylinderGeometry(0.24, 4.1, 6.08, 20, 1, true);
  // Shift geometry so origin sits cleanly at the lamp bulb (y = 0) and shaft descends to pavement (y = -6.08)
  lampConeGeo.translate(0, -3.04, 0);
  const lampConeMat = new THREE.ShaderMaterial({
    uniforms: lampConeUniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      varying vec2 vLampUv;
      varying vec3 vLampWorldPos;
      varying vec3 vLampWorldNormal;
      void main() {
        vLampUv = uv;
        mat4 _mm = modelMatrix;
        #ifdef USE_INSTANCING
          _mm = modelMatrix * instanceMatrix;
        #endif
        vec4 _wp = _mm * vec4(position, 1.0);
        vLampWorldPos = _wp.xyz;
        vLampWorldNormal = normalize(mat3(_mm) * normal);
        gl_Position = projectionMatrix * viewMatrix * _wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColorCore;
      uniform vec3 uColorMist;
      uniform float uTime;
      uniform float uRain;
      uniform float uNight;
      varying vec2 vLampUv;
      varying vec3 vLampWorldPos;
      varying vec3 vLampWorldNormal;
      void main() {
        // vLampUv.y = 1.0 at bulb top, 0.0 at street pavement
        float _h = clamp(vLampUv.y, 0.0, 1.0);
        float _vertFade = smoothstep(0.0, 0.24, _h) * pow(_h, 1.15);
        float _topSoft = 1.0 - smoothstep(0.92, 1.0, _h);
        vec3 _viewDir = normalize(cameraPosition - vLampWorldPos);
        // Smooth edge feathering so cones look truly volumetric from every viewing angle
        float _edge = pow(clamp(abs(dot(normalize(vLampWorldNormal), _viewDir)), 0.0, 1.0), 1.85);
        // Drifting humid coastal mist + illuminated falling rain streaks inside lamp shaft
        float _mist = 0.86 + 0.14 * sin(vLampWorldPos.y * 1.4 - uTime * 0.65 + vLampWorldPos.x * 0.25);
        float _rainBands = 0.5 + 0.5 * sin(vLampUv.x * 56.0 + vLampWorldPos.y * 3.8 + uTime * 11.5);
        float _rainScatter = 1.0 + uRain * (0.35 + 0.55 * smoothstep(0.62, 0.98, _rainBands));
        vec3 _col = mix(uColorMist, uColorCore, smoothstep(0.18, 0.88, _h));
        float _alpha = uOpacity * _vertFade * _topSoft * _edge * _mist * _rainScatter;
        // Gentle close-range fade so walking/driving straight through a cone never blinds the camera
        float _camDist = length(cameraPosition - vLampWorldPos);
        _alpha *= smoothstep(1.2, 4.4, _camDist);
        if (_alpha < 0.004) discard;
        gl_FragColor = vec4(_col * (0.85 + 0.25 * uNight), _alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: textures.glowSprite,
    color: 0xffb856,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lampPoolGeo = new THREE.PlaneGeometry(14.5, 14.5).rotateX(-Math.PI / 2);

  // Multi-lobe organic rain puddles with damp asphalt rims & live sky/lamp/neon/rain-ripple mirror reflections
  const puddleCanvas = document.createElement('canvas');
  puddleCanvas.width = 256;
  puddleCanvas.height = 256;
  const pCtx = puddleCanvas.getContext('2d')!;
  const drawLobe = (cx: number, cy: number, rx: number, ry: number, rot: number, alpha: number) => {
    const g = pCtx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.16, cx, cy, Math.max(rx, ry));
    g.addColorStop(0.0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.56, `rgba(255,255,255,${alpha * 0.88})`);
    g.addColorStop(0.82, `rgba(255,255,255,${alpha * 0.36})`);
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    pCtx.fillStyle = g;
    pCtx.beginPath();
    pCtx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    pCtx.fill();
  };
  drawLobe(128, 128, 108, 76, 0.22, 0.98);
  drawLobe(78, 148, 56, 40, -0.35, 0.84);
  drawLobe(176, 106, 52, 38, 0.48, 0.80);
  drawLobe(142, 166, 44, 28, -0.15, 0.72);
  drawLobe(96, 98, 40, 26, 0.18, 0.62);
  const puddleAlpha = new THREE.CanvasTexture(puddleCanvas);

  const rippleCanvas = document.createElement('canvas');
  rippleCanvas.width = 128;
  rippleCanvas.height = 128;
  const rCtx = rippleCanvas.getContext('2d')!;
  rCtx.fillStyle = '#808080';
  rCtx.fillRect(0, 0, 128, 128);
  for (let ri = 0; ri < 26; ri++) {
    const rx = (ri * 47) % 128;
    const ry = (ri * 83) % 128;
    const rad = 10 + (ri % 5) * 6;
    const rg = rCtx.createRadialGradient(rx, ry, rad * 0.3, rx, ry, rad);
    rg.addColorStop(0.0, 'rgba(165,165,165,0.22)');
    rg.addColorStop(0.55, 'rgba(95,95,95,0.22)');
    rg.addColorStop(1.0, 'rgba(128,128,128,0.0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(rx, ry, rad, 0, Math.PI * 2);
    rCtx.fill();
  }
  const puddleBump = new THREE.CanvasTexture(rippleCanvas);
  puddleBump.wrapS = THREE.RepeatWrapping;
  puddleBump.wrapT = THREE.RepeatWrapping;
  puddleBump.repeat.set(1.5, 1.5);

  const puddleUniforms: PuddleUniforms = {
    uEffectiveWet: { value: 0.32 },
    uLampGlow: { value: 0.38 },
  };
  const puddleRimMat = new THREE.MeshBasicMaterial({
    color: 0x050910,
    alphaMap: puddleAlpha,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1422,
    alphaMap: puddleAlpha,
    bumpMap: puddleBump,
    bumpScale: 0.055,
    roughness: 0.018,
    metalness: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    ior: 1.333,
    reflectivity: 1.0,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.4,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  puddleMat.customProgramCacheKey = () => 'gtxr_puddle_mirror_v3';
  puddleMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = vehicleEnvUniforms.uTime;
    shader.uniforms.uWindStrength = palmWindUniforms.uWindStrength;
    shader.uniforms.uSkyZenith = vehicleEnvUniforms.uSkyZenith;
    shader.uniforms.uSkyHorizon = vehicleEnvUniforms.uSkyHorizon;
    shader.uniforms.uGroundBounce = vehicleEnvUniforms.uGroundBounce;
    shader.uniforms.uSunColor = vehicleEnvUniforms.uSunColor;
    shader.uniforms.uSunDir = vehicleEnvUniforms.uSunDir;
    shader.uniforms.uRainWet = vehicleEnvUniforms.uRainWet;
    shader.uniforms.uLightning = vehicleEnvUniforms.uLightning;
    shader.uniforms.uNight = vehicleEnvUniforms.uNight;
    shader.uniforms.uEffectiveWet = puddleUniforms.uEffectiveWet;
    shader.uniforms.uLampGlow = puddleUniforms.uLampGlow;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vPuddleWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
#ifdef USE_INSTANCING
  vPuddleWorldPos = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
#else
  vPuddleWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform float uWindStrength;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uGroundBounce;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uRainWet;
uniform float uLightning;
uniform float uNight;
uniform float uEffectiveWet;
uniform float uLampGlow;
varying vec3 vPuddleWorldPos;

float gtxrPuddleHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
  vec2 _pwp = vPuddleWorldPos.xz;
  // Wind ripples + animated concentric expanding raindrop rings during rain/storms
  float _r1 = sin( _pwp.x * 3.1 + uTime * 2.1 ) * cos( _pwp.y * 2.7 - uTime * 1.65 );
  float _r2 = sin( ( _pwp.x - _pwp.y ) * 5.4 - uTime * 3.1 );
  float _windRip = ( _r1 * 0.6 + _r2 * 0.4 ) * clamp( 0.55 + uWindStrength * 0.35, 0.35, 1.45 );

  vec2 _rcell = floor( _pwp * 1.25 );
  vec2 _rfrac = fract( _pwp * 1.25 ) - 0.5;
  float _rseed = gtxrPuddleHash( _rcell );
  float _rphase = fract( uTime * 0.92 + _rseed );
  vec2 _roff = ( vec2( gtxrPuddleHash( _rcell + 1.7 ), gtxrPuddleHash( _rcell + 4.3 ) ) - 0.5 ) * 0.48;
  float _rdist = length( _rfrac - _roff );
  float _ring = sin( ( _rdist - _rphase * 0.48 ) * 56.0 ) * exp( -abs( _rdist - _rphase * 0.48 ) * 22.0 ) * ( 1.0 - _rphase );
  float _rainRip = _ring * uRainWet;

  vec3 _pn = normalize( vec3( ( _windRip * 0.025 + _rainRip * 0.16 ), 1.0, ( _r2 * 0.022 - _rainRip * 0.14 ) ) );
  vec3 _pv = normalize( cameraPosition - vPuddleWorldPos );
  float _fres = pow( clamp( 1.0 - max( dot( _pv, _pn ), 0.0 ), 0.0, 1.0 ), 2.55 );
  vec3 _pr = reflect( -_pv, _pn );

  // Live sky dome mirror reflection + crisp low-sun shimmer + storm lightning bounce
  float _skyGrad = clamp( _pr.y * 1.65, 0.0, 1.0 );
  vec3 _skyRef = mix( uSkyHorizon, uSkyZenith, _skyGrad );
  _skyRef = mix( uGroundBounce * 0.4, _skyRef, smoothstep( -0.05, 0.25, _pr.y ) );
  float _sunSpec = pow( max( dot( _pr, normalize( uSunDir ) ), 0.0 ), 34.0 ) * ( 1.0 - uNight * 0.88 );
  _skyRef += uSunColor * _sunSpec * 1.38;

  // Live sodium street-lamp mirror pools & lush downtown/coastal Vice City magenta-cyan-gold neon reflections
  float _pxg = abs( mod( _pwp.x + 26.0, 52.0 ) - 26.0 );
  float _pzg = abs( mod( _pwp.y + 26.0, 52.0 ) - 26.0 );
  float _lampRef = exp( -( _pxg * _pxg + _pzg * _pzg ) * 0.012 ) * ( 0.78 + 0.22 * abs( _windRip ) );
  float _neonZone = max(
    1.0 - smoothstep( 180.0, 540.0, length( _pwp ) ),
    1.0 - smoothstep( 8.0, 48.0, abs( _pwp.x - ${BEACH_START_X - 12}.0 ) )
  );
  float _neonBand = 0.5 + 0.5 * sin( _pwp.y * 0.24 + _pwp.x * 0.18 + _windRip * 0.55 );
  vec3 _neonCol = mix( vec3( 1.0, 0.22, 0.74 ), vec3( 0.12, 0.95, 1.0 ), smoothstep( 0.24, 0.76, _neonBand ) );

  vec3 _mirror = _skyRef * ( 0.54 + _fres * 0.64 );
  _mirror += vec3( 1.0, 0.70, 0.30 ) * _lampRef * uLampGlow * 1.05;
  _mirror += _neonCol * _neonZone * max( uLampGlow * 0.88, 0.34 ) * ( 0.38 + 0.44 * _fres );
  _mirror += vec3( 0.85, 0.93, 1.0 ) * ( max( _rainRip, 0.0 ) * 0.42 + uLightning * 0.52 );

  float _wetBoost = 0.62 + uEffectiveWet * 0.58;
  outgoingLight += clamp( _mirror * ( 0.24 + _fres * 0.66 ) * _wetBoost, vec3( 0.0 ), vec3( 0.96 ) );
}
#include <opaque_fragment>`,
      );
  };
  const puddleMatrices: THREE.Matrix4[] = [];
  const puddleRimMatrices: THREE.Matrix4[] = [];
  const pushPuddle = (px: number, pz: number, sx: number, sz: number, rot: number) => {
    const pq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    _s.set(sx, 1, sz);
    _m.compose(new THREE.Vector3(px, 0.052, pz), pq, _s);
    puddleMatrices.push(_m.clone());
    _s.set(sx * 1.24, 1, sz * 1.24);
    _m.compose(new THREE.Vector3(px, 0.046, pz), pq, _s);
    puddleRimMatrices.push(_m.clone());
  };

  // Curated hero puddles immediately visible along spawn Los Santos Blvd, Crosstown Ocean Blvd & Ocean Drive coastline
  const heroPuddles: Array<[number, number, number, number, number]> = [
    [-2.8, 9.0, 6.8, 3.8, 0.18],
    [3.4, -3.5, 5.9, 3.4, -0.25],
    [-3.6, -18.0, 7.6, 4.1, 0.32],
    [2.6, 26.5, 7.1, 3.6, -0.14],
    [-1.8, -34.0, 6.2, 3.3, 0.42],
    [16.0, -3.2, 6.8, 3.4, 0.12],
    [-18.5, 3.4, 7.2, 3.6, -0.28],
    // Downtown Los Santos Blvd gutter & intersection clusters
    [4.1, -64.0, 7.4, 3.4, 0.06],
    [-4.3, -112.0, 8.2, 3.8, -0.12],
    [3.9, -152.0, 6.8, 3.5, 0.21],
    [-4.0, -204.0, 7.8, 3.9, -0.09],
    [4.2, 62.0, 7.2, 3.5, -0.18],
    [-3.8, 108.0, 8.4, 3.9, 0.14],
    [4.0, 158.0, 6.9, 3.3, -0.22],
    [-4.2, 202.0, 7.6, 3.7, 0.08],
    // Downtown Crosstown Ocean Blvd clusters
    [56.0, 3.8, 7.5, 3.4, -0.08],
    [104.0, -4.1, 8.1, 3.7, 0.16],
    [154.0, 3.6, 6.9, 3.4, -0.21],
    [206.0, -3.9, 7.8, 3.8, 0.11],
    [-58.0, -3.8, 7.3, 3.6, 0.19],
    [-108.0, 4.0, 8.2, 3.9, -0.14],
    [-156.0, -3.5, 7.1, 3.5, 0.24],
    [-204.0, 3.8, 7.9, 3.8, -0.07],
    // Curbside corner storm-drain catch basins near player spawn & downtown avenues
    [5.1, 14.5, 5.4, 3.1, 0.11],
    [-5.0, -46.0, 5.8, 3.2, -0.16],
    [5.2, -96.0, 6.1, 3.3, 0.09],
    [-4.9, 44.0, 5.6, 3.1, -0.12],
    // Ocean Drive coastal promenade mist puddles
    [BEACH_START_X - 7.5, 18.0, 8.0, 4.1, 0.08],
    [BEACH_START_X - 6.8, -22.0, 8.4, 4.3, -0.18],
    [BEACH_START_X - 7.2, 64.0, 7.5, 3.8, 0.24],
    [BEACH_START_X - 6.4, -68.0, 7.8, 3.9, -0.11],
    [BEACH_START_X - 7.0, 112.0, 7.6, 3.7, 0.15],
    [BEACH_START_X - 6.6, -118.0, 8.1, 4.0, -0.14],
  ];
  for (const [hx, hz, hsx, hsz, hrot] of heroPuddles) {
    pushPuddle(hx, hz, hsx, hsz, hrot);
  }

  // Dense multi-lobe reflective wet asphalt puddles lining every avenue across the 60x60 metropolis
  for (let i = 0; i < 880; i++) {
    const alongX = i % 2 === 0;
    const rc = ROAD_CENTERS[1 + Math.floor(rng() * (ROAD_CENTERS.length - 2))];
    const coord = -1480 + rng() * 2960;
    const curbOff = (rng() > 0.5 ? 1 : -1) * (2.2 + rng() * 3.1);
    const px = alongX ? coord : rc + curbOff;
    const pz = alongX ? rc + curbOff : coord;
    pushPuddle(px, pz, 4.6 + rng() * 6.4, 2.8 + rng() * 3.8, rng() * Math.PI * 2);
  }
  // Extra localized downtown boulevard curb & crosswalk puddle clusters along inner core avenues
  for (const rc of [-156, -104, -52, 0, 52, 104, 156]) {
    for (let seg = -260; seg <= 260; seg += 30) {
      if (rng() > 0.72) continue;
      const side = rng() > 0.5 ? 1 : -1;
      const off = side * (2.6 + rng() * 2.2);
      // North-South avenue puddle
      pushPuddle(rc + off, seg + (rng() - 0.5) * 10, 5.2 + rng() * 4.0, 2.9 + rng() * 2.2, (rng() - 0.5) * 0.45);
      // East-West avenue puddle
      if (rng() > 0.28) {
        pushPuddle(seg + (rng() - 0.5) * 10, rc - off, 5.0 + rng() * 4.2, 2.8 + rng() * 2.2, (rng() - 0.5) * 0.45);
      }
    }
  }
  // Extra coastal mist puddles glistening along the 3.1km Ocean Drive beachfront boulevard
  for (let z = -1480; z <= 1480; z += 40) {
    const px = BEACH_START_X - 5.2 - rng() * 5.2;
    const pz = z + (rng() - 0.5) * 16;
    pushPuddle(px, pz, 5.8 + rng() * 4.8, 3.1 + rng() * 2.6, (rng() - 0.5) * 0.55);
  }
  const puddlePlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const helipadMat = new THREE.MeshStandardMaterial({ map: createHelipadTexture(), roughness: 0.72, metalness: 0.12 });
  const awningMats = [0x9e2a2b, 0x1d5e7a, 0x2a6649, 0x7a3b69, 0x353d4a].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 }),
  );
  const neonMats = [0xff47b3, 0x26e6ff, 0xffb82e, 0x66ff7a].map((nc, ni) => {
    const mat = new THREE.MeshStandardMaterial({ color: nc, emissive: nc, emissiveIntensity: 2.6, roughness: 0.16 });
    neonEmissiveMats.push({ mat, base: 2.8, phase: ni * 1.4 });
    return mat;
  });
  const neonHorizSignMats = [
    createNeonSignTexture('VICE CLUB', '24H MUSIC • VIP LOUNGE', '#ff47b3', '#26e6ff', false),
    createNeonSignTexture('OCEAN HOTEL', 'LUXURY SUITES • POOL', '#26e6ff', '#ffca3a', false),
    createNeonSignTexture('STARLIGHT', 'ARCADE & BILLIARDS', '#ffca3a', '#ff47b3', false),
    createNeonSignTexture('CYBER PLAZA', 'TECH • TUNING • BAR', '#5ee68a', '#26e6ff', false),
  ].map((tex, si) => {
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    neonEmissiveMats.push({ mat, base: 2.1, phase: si * 1.7 + 0.5 });
    return mat;
  });
  const neonVertSignMats = [
    createNeonSignTexture('CASINO', '', '#ffca3a', '#ff47b3', true),
    createNeonSignTexture('MALIBU', '', '#26e6ff', '#5ee68a', true),
    createNeonSignTexture('HOTEL', '', '#ff47b3', '#ffca3a', true),
    createNeonSignTexture('DINER', '', '#ff6b4a', '#26e6ff', true),
  ].map((tex, si) => {
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    neonEmissiveMats.push({ mat, base: 2.3, phase: si * 2.1 + 1.1 });
    return mat;
  });
  const billboardMats = [
    createBillboardTexture('LOS SANTOS', 'OPEN WORLD • 24/7 SUNSET', '#1a2540', '#d94862', '#ffca3a'),
    createBillboardTexture('LS CUSTOMS', 'TURBO • LAKIER • TUNING', '#1b2029', '#ff8c1a', '#fff4d6'),
    createBillboardTexture('OCEAN PIER', 'KARUZELA • BULWAR • PLAŻA', '#0b4f6c', '#18a39f', '#ffe066'),
  ].map((tex, bi) => {
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, emissive: 0x333333, emissiveIntensity: 0.58 });
    windowEmissiveMats.push({ mat, base: 0.62 + bi * 0.02 });
    return mat;
  });

  // Cache shared facade PBR materials (physical clearcoat glazing on glass towers; fast standard PBR on masonry/concrete)
  const facadeMatCache = new Map<string, THREE.MeshStandardMaterial>();
  function getFacadeMat(setIdx: number, repX: number, repY: number): THREE.MeshStandardMaterial {
    const qx = Math.min(3, Math.max(1, repX));
    const qy = Math.min(4, Math.max(1, repY));
    const key = `${setIdx}_${qx}_${qy}`;
    const existing = facadeMatCache.get(key);
    if (existing) return existing;
    const fset = textures.facades[setIdx];
    const map = fset.map.clone(); map.repeat.set(qx, qy); map.needsUpdate = true;
    const normalMap = fset.normalMap.clone(); normalMap.repeat.set(qx, qy); normalMap.needsUpdate = true;
    const roughMap = fset.roughnessMap.clone(); roughMap.repeat.set(qx, qy); roughMap.needsUpdate = true;
    const metalMap = fset.metalnessMap.clone(); metalMap.repeat.set(qx, qy); metalMap.needsUpdate = true;
    const emMap = fset.emissiveMap.clone(); emMap.repeat.set(qx, qy); emMap.needsUpdate = true;
    const isGlass = setIdx < 2;
    const mat = isGlass
      ? new THREE.MeshPhysicalMaterial({
          map,
          normalMap,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: roughMap,
          roughness: Math.max(0.08, fset.baseRoughness * 0.62),
          metalnessMap: metalMap,
          metalness: Math.min(0.92, fset.metalness + 0.14),
          clearcoat: 0.92,
          clearcoatRoughness: 0.04,
          reflectivity: 1.0,
          envMapIntensity: 2.6,
          emissive: new THREE.Color(0xffd08a),
          emissiveMap: emMap,
          emissiveIntensity: fset.emissiveIntensity * 1.16,
        })
      : new THREE.MeshStandardMaterial({
          map,
          normalMap,
          normalScale: new THREE.Vector2(0.72, 0.72),
          roughnessMap: roughMap,
          roughness: Math.max(0.55, fset.baseRoughness * 0.94),
          metalnessMap: metalMap,
          metalness: fset.metalness,
          envMapIntensity: 1.12,
          emissive: new THREE.Color(0xffd08a),
          emissiveMap: emMap,
          emissiveIntensity: fset.emissiveIntensity * 1.16,
        });
    windowEmissiveMats.push({ mat, base: fset.emissiveIntensity });
    facadeMatCache.set(key, mat);
    return mat;
  }

  // Fourteen overhead multi-lane highway directional gantries across the 44x44 metropolis
  const gMetal = new THREE.MeshStandardMaterial({ color: 0x2c333e, roughness: 0.38, metalness: 0.85 });
  const gantries: Array<{ x: number; z: number; title: string; sub: string; bg: string; accent: string }> = [
    { x: 0, z: -18, title: 'LOS SANTOS BLVD', sub: 'PLAZA ←   CENTRUM ↑   PLAŻA →', bg: '#0d5e3a', accent: '#ffd23f' },
    { x: 156, z: -26, title: 'OCEAN HIGHWAY', sub: 'MOLO I PLAŻA →   DOKI ↑', bg: '#0d4e6e', accent: '#6ce5ff' },
    { x: -156, z: 26, title: 'SUBURBS BLVD', sub: 'WILLE ←   CENTRUM →   DOLINY ↓', bg: '#4e2d5e', accent: '#ffcf66' },
    { x: 104, z: -182, title: 'INDUSTRIAL DOCKS', sub: 'SKYPORT →   AUTOSTRADA ↑', bg: '#5a3a18', accent: '#ffba42' },
    { x: -312, z: -24, title: 'WESTSIDE EXPRESS', sub: 'KANIONY ←   VINEWOOD ↑   POŁUDNIE ↓', bg: '#0f4c3a', accent: '#ffda59' },
    { x: 312, z: 24, title: 'MIDTOWN EXPRESSWAY', sub: 'CENTRUM ←   OCEAN BEACH →   MARINA ↓', bg: '#134066', accent: '#6ce5ff' },
    { x: 0, z: -312, title: 'NORTH BELTWAY', sub: 'KANIONY ←   ŚRÓDMIEŚCIE ↑   SKYPORT →', bg: '#125438', accent: '#ffe066' },
    { x: 0, z: 312, title: 'SOUTH EXPRESSWAY', sub: 'DOLINY ←   CENTRUM ↑   MARINA →', bg: '#3e2d5c', accent: '#ffd23f' },
    { x: 520, z: -18, title: 'COASTAL PKWY', sub: 'PROMENADA →   MARINA ↓   PORT ↑', bg: '#0c5268', accent: '#72efdd' },
    { x: -520, z: 18, title: 'INTERSTATE I-5', sub: 'VINEWOOD HILLS ↑   ZIELONE DOLINY ↓', bg: '#1c3b5a', accent: '#ffca3a' },
    { x: -832, z: -624, title: 'DESERT CANYON HWY', sub: 'SOLAR FLATS ↑   VINEWOOD →', bg: '#7a4424', accent: '#ffd166' },
    { x: 832, z: 624, title: 'GRAND MARINA BLVD', sub: 'JACHTY ↓   OCEAN DRIVE →', bg: '#0b4f6c', accent: '#72efdd' },
    { x: 728, z: -728, title: 'SKYPORT EXPRESS', sub: 'HANGARY ↑   PORT ←   PLAŻA →', bg: '#1a365d', accent: '#38bdf8' },
    { x: -780, z: 728, title: 'EMERALD VALLEY PKWY', sub: 'OGRODY BOTANICZNE ↓   RANCHO →', bg: '#1b5e3a', accent: '#86efac' },
  ];
  for (const gn of gantries) {
    const gg = new THREE.Group();
    gg.position.set(gn.x, 0, gn.z);
    for (const sx of [-7.7, 7.7]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 9.2, 10), gMetal);
      leg.position.set(sx, 4.6, 0);
      leg.castShadow = true;
      gg.add(leg);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.32, 0.34), gMetal);
    beam.position.set(0, 8.92, 0);
    const tex = createGantryTexture(gn.title, gn.sub, gn.bg, gn.accent);
    const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, emissive: 0x0b2a24, emissiveIntensity: 0.42 });
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 2.0, 0.16),
      [gMetal, gMetal, gMetal, gMetal, faceMat, faceMat],
    );
    signBoard.position.set(0, 7.7, 0);
    for (const hx of [-2.6, 2.6]) {
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.2), gMetal);
      hanger.position.set(hx, 8.65, 0);
      gg.add(hanger);
    }
    gg.add(beam, signBoard);
    group.add(gg);
  }

  // Vibrant Neon Boulevard Arches spanning central Los Santos Blvd (cyan & magenta)
  const archPalette = [0x26e6ff, 0xff47b3, 0xffb82e];
  const archMatDark = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.35, metalness: 0.85 });
  for (let ai = 0; ai < 3; ai++) {
    const az = -36 - ai * 52;
    const neonCol = archPalette[ai % archPalette.length];
    const neonStripMat = new THREE.MeshStandardMaterial({
      color: neonCol,
      emissive: neonCol,
      emissiveIntensity: 3.1,
      roughness: 0.12,
    });
    neonEmissiveMats.push({ mat: neonStripMat, base: 3.2, phase: ai * 1.9 });
    const ag = new THREE.Group();
    ag.position.set(0, 0, az);
    for (const sx of [-7.8, 7.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), archMatDark);
      col.position.set(sx, 3.8, 0);
      const colGlow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 7.2, 0.52), neonStripMat);
      colGlow.position.set(sx > 0 ? sx - 0.18 : sx + 0.18, 3.8, 0);
      ag.add(col, colGlow);
    }
    const spanBar = new THREE.Mesh(new THREE.BoxGeometry(16.05, 0.42, 0.48), archMatDark);
    spanBar.position.set(0, 7.65, 0);
    const spanGlow = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.18, 0.54), neonStripMat);
    spanGlow.position.set(0, 7.42, 0);
    ag.add(spanBar, spanGlow);
    group.add(ag);
  }

  // Instanced neon avenue curb guide lights along grand central expressways (x=0 and z=0)
  const guideCyanMats: THREE.Matrix4[] = [];
  const guideMagMats: THREE.Matrix4[] = [];
  for (let p = -1100; p <= 1100; p += 16) {
    if (Math.abs(p % 52) < 9) continue; // skip intersections
    for (const edge of [-6.95, 6.95]) {
      _s.set(1, 1, 1);
      _m.compose(new THREE.Vector3(edge, 0.08, p), _q, _s);
      (edge < 0 ? guideCyanMats : guideMagMats).push(_m.clone());
      _m.compose(new THREE.Vector3(p, 0.08, edge), _q, _s);
      (edge < 0 ? guideCyanMats : guideMagMats).push(_m.clone());
    }
  }
  const guideGeo = new THREE.BoxGeometry(0.16, 0.1, 0.65);
  const guideGeoRot = new THREE.BoxGeometry(0.65, 0.1, 0.16);
  const cyanGuideMat = new THREE.MeshStandardMaterial({
    color: 0x52f2ff,
    emissive: 0x26e6ff,
    emissiveIntensity: 2.8,
    roughness: 0.12,
  });
  const magGuideMat = new THREE.MeshStandardMaterial({
    color: 0xff70c8,
    emissive: 0xff47b3,
    emissiveIntensity: 2.8,
    roughness: 0.12,
  });
  neonEmissiveMats.push({ mat: cyanGuideMat, base: 3.0, phase: 0.4 }, { mat: magGuideMat, base: 3.0, phase: 2.2 });
  addInst(guideGeo, cyanGuideMat, guideCyanMats.filter((_, i) => i % 2 === 0));
  addInst(guideGeoRot, cyanGuideMat, guideCyanMats.filter((_, i) => i % 2 === 1));
  addInst(guideGeo, magGuideMat, guideMagMats.filter((_, i) => i % 2 === 0));
  addInst(guideGeoRot, magGuideMat, guideMagMats.filter((_, i) => i % 2 === 1));

  // Instance buckets for all 1,936 city blocks (44x44 colossal metropolis with distinct street-by-street architecture!)
  const slabMats: THREE.Matrix4[] = [];
  const slabColors: number[] = [];
  const curbMats: THREE.Matrix4[] = [];
  const bollardMats: THREE.Matrix4[] = [];
  const hydrantMats: THREE.Matrix4[] = [];
  const binMats: THREE.Matrix4[] = [];
  const benchMats: THREE.Matrix4[] = [];
  const poolMats: THREE.Matrix4[] = [];
  const lampConeMats: THREE.Matrix4[] = [];
  const planterMats: THREE.Matrix4[] = [];
  const aoSkirtMats: THREE.Matrix4[] = [];
  const outerTowerBuckets: Array<THREE.Matrix4[]> = textures.facades.map(() => []);
  const outerTowerColors: Array<number[]> = textures.facades.map(() => []);
  const outerBaseMats: THREE.Matrix4[] = [];
  const outerRoofMats: THREE.Matrix4[] = [];
  const outerSpireMats: THREE.Matrix4[] = [];
  const outerBeaconMats: THREE.Matrix4[] = [];
  const outerVillaMats: THREE.Matrix4[] = [];
  const outerVillaRoofMats: THREE.Matrix4[] = [];
  const outerVillaWinMats: THREE.Matrix4[] = [];
  const outerGarageMats: THREE.Matrix4[] = [];
  const outerDrivewayMats: THREE.Matrix4[] = [];
  const outerHedgeMats: THREE.Matrix4[] = [];
  const outerPoolWaterMats: THREE.Matrix4[] = [];
  const outerWarehouseMats: THREE.Matrix4[] = [];
  const outerContainerRedMats: THREE.Matrix4[] = [];
  const outerContainerBlueMats: THREE.Matrix4[] = [];
  const outerContainerGoldMats: THREE.Matrix4[] = [];
  const outerLawnMats: THREE.Matrix4[] = [];
  const allParkCenters: Array<[number, number]> = [];
  const suburbCenters: Array<[number, number]> = [];
  // Street-distinct architectural buckets:
  const cyberFinCyanMats: THREE.Matrix4[] = [];
  const cyberFinMagMats: THREE.Matrix4[] = [];
  const cyberFinGoldMats: THREE.Matrix4[] = [];
  const cyberFinEmeraldMats: THREE.Matrix4[] = [];
  const chinaWallMats: THREE.Matrix4[] = [];
  const chinaRoofMats: THREE.Matrix4[] = [];
  const chinaPillarMats: THREE.Matrix4[] = [];
  const loftCorniceMats: THREE.Matrix4[] = [];
  const decoCoralMats: THREE.Matrix4[] = [];
  const decoMintMats: THREE.Matrix4[] = [];
  const decoCreamMats: THREE.Matrix4[] = [];
  const decoLavMats: THREE.Matrix4[] = [];
  const decoParapetMats: THREE.Matrix4[] = [];
  const modernVillaMats: THREE.Matrix4[] = [];
  const modernRoofMats: THREE.Matrix4[] = [];
  const siloMats: THREE.Matrix4[] = [];
  const craneMats: THREE.Matrix4[] = [];
  // 4 NEW Outer District buckets: Desert Canyon, Solar Flats, Grand Marina, Botanical Estates & Skyport!
  const desertWallMats: THREE.Matrix4[] = [];
  const canyonTrimMats: THREE.Matrix4[] = [];
  const solarPanelMats: THREE.Matrix4[] = [];
  const marinaGlassMats: THREE.Matrix4[] = [];
  const marinaDeckMats: THREE.Matrix4[] = [];
  const botanicalGlassMats: THREE.Matrix4[] = [];
  const limestoneMats: THREE.Matrix4[] = [];
  const hangarRoofMats: THREE.Matrix4[] = [];
  const skyportTrimMats: THREE.Matrix4[] = [];
  // 3 NEW inner-city distinct neighborhoods: Sunset Arts, Neo-Brutalist Quarter, Old Town Courtyards!
  const artsWallMats: THREE.Matrix4[] = [];
  const artsWallColors: number[] = [];
  const artsCanopyMats: THREE.Matrix4[] = [];
  const brutConcreteMats: THREE.Matrix4[] = [];
  const brutGardenMats: THREE.Matrix4[] = [];
  const oldStuccoMats: THREE.Matrix4[] = [];
  const oldTileRoofMats: THREE.Matrix4[] = [];
  const cylAtriumMats: THREE.Matrix4[] = [];
  const cylAtriumColors: number[] = [];
  const artsPalette = [0xf28482, 0x84a59d, 0xf6bd60, 0xb8a1d9, 0x67d5e8, 0xff9f68];
  // Vice City Ocean Drive animated GLSL neon glow layers (3 single instanced draw calls!)
  const oceanNeonUniforms: OceanNeonUniforms = {
    uTime: { value: 0 },
    uNight: { value: 0.32 },
    uRain: { value: 0 },
  };
  const oceanNeonTubeMats: THREE.Matrix4[] = [];
  const oceanNeonTubeColors: number[] = [];
  const oceanNeonStoreMats: THREE.Matrix4[] = [];
  const oceanNeonStoreColors: number[] = [];
  const oceanNeonPoolMats: THREE.Matrix4[] = [];
  const oceanNeonPoolColors: number[] = [];
  const oceanNeonPalette = [0xff2ea6, 0x1df2ff, 0xff7c45, 0x2dffbe, 0xb04aff, 0xffca3a];

  // Per-street palettes so every avenue & cross-street has a visibly unique visual signature!
  const streetSlabPalette = [0xf4f0e8, 0xdce2e8, 0xeadfce, 0xd4d9df, 0xe8e2d8, 0xd2dce2, 0xe4dcd2, 0xdae0d8];
  const streetTowerTints = [0xffffff, 0xe6f0fa, 0xfaeede, 0xddeee8, 0xf2e6f5, 0xedf2fa, 0xf5e8dc, 0xdce6f2];

  // GPU-instanced placement lists & LOD registries (eliminates ~20,500 individual draw calls!)
  const trafficLightPlacements: TrafficLightPlacement[] = [];
  const streetLampInstPlacements: StreetLampPlacement[] = [];
  const buildingLodEntries: Array<{
    x: number;
    z: number;
    detailGroup: THREE.Group;
    shadowMeshes: THREE.Mesh[];
  }> = [];
  const foliageLodChunks: Array<{
    cx: number;
    cz: number;
    obj: THREE.Object3D;
    tier: 'micro' | 'mid' | 'tree';
  }> = [];

  const makeSignalSet = (isGreen: boolean): TrafficLightBulbMats => ({
    redMat: new THREE.MeshStandardMaterial({ color: 0xff2626, emissive: 0xff1616, emissiveIntensity: isGreen ? 0.12 : 5.5 }),
    ambMat: new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xff9d00, emissiveIntensity: 0.12 }),
    grnMat: new THREE.MeshStandardMaterial({ color: 0x22ff77, emissive: 0x12ef66, emissiveIntensity: isGreen ? 5.5 : 0.12 }),
    redHaloMat: new THREE.MeshBasicMaterial({
      color: 0xff2b2b,
      transparent: true,
      opacity: isGreen ? 0.0 : 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    ambHaloMat: new THREE.MeshBasicMaterial({
      color: 0xffb020,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    grnHaloMat: new THREE.MeshBasicMaterial({
      color: 0x22ff77,
      transparent: true,
      opacity: isGreen ? 0.92 : 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  });
  const nsSignals = makeSignalSet(true);
  const ewSignals = makeSignalSet(false);
  group.userData.__nsSig = nsSignals;
  group.userData.__ewSig = ewSignals;

  const blockIndices = [
    -30, -29, -28, -27, -26, -25, -24, -23, -22, -21, -20, -19, -18, -17, -16, -15, -14, -13, -12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1,
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29,
  ];
  for (const bx of blockIndices) {
    for (const bz of blockIndices) {
      const cx = (bx + 0.5) * CELL_STRIDE;
      const cz = (bz + 0.5) * CELL_STRIDE;
      const distFromCore = Math.hypot(bx + 0.5, bz + 0.5);
      // Deterministic per-block & per-street architectural DNA hash so every single block is unique!
      const aveSig = Math.abs(bx * 17 + 101) % 8;
      const stSig = Math.abs(bz * 23 + 137) % 8;
      const blockHash = Math.abs((bx * 73856093) ^ (bz * 19349663));
      const streetSig = (aveSig + stSig * 3 + (blockHash % 3)) % 8;
      const neonChoice = (aveSig + bz * 5 + 400 + (blockHash % 2)) % 4;
      const trimBucketForStreet =
        neonChoice === 0
          ? cyberFinCyanMats
          : neonChoice === 1
            ? cyberFinMagMats
            : neonChoice === 2
              ? cyberFinGoldMats
              : cyberFinEmeraldMats;

      _s.set(1, 1, 1);
      _m.compose(new THREE.Vector3(cx, 0.12, cz), _q, _s);
      slabMats.push(_m.clone());
      slabColors.push(streetSlabPalette[(aveSig + (bz % 2 === 0 ? 0 : 1)) % streetSlabPalette.length]);
      _m.compose(new THREE.Vector3(cx, 0.06, cz), _q, _s);
      curbMats.push(_m.clone());

      const isInner = distFromCore < 3.4;
      const isHeroZone = Math.abs(bx + 0.5) <= 3.6 && Math.abs(bz + 0.5) <= 3.6;
      const isBeachRow = bx === 29 || (bx === 28 && Math.abs(bz) <= 22);
      const isGrandMarina = !isBeachRow && bx >= 14 && bz >= 10;
      const isDesertCanyon = !isBeachRow && bx <= -16 && bz <= -10;
      const isBotanicalValley = !isBeachRow && bx <= -15 && bz >= 10;
      const isSkyport = !isBeachRow && bx >= 12 && bz <= -12;
      const isSunsetArts = !isBeachRow && !isGrandMarina && !isSkyport && bx >= 6 && bx <= 13 && bz >= 1 && bz <= 9;
      const isBrutalist = !isBeachRow && !isDesertCanyon && bx >= -10 && bx <= -5 && bz >= -10 && bz <= -3;
      const isOldTown = !isBeachRow && !isBotanicalValley && bx >= -10 && bx <= -4 && bz >= 4 && bz <= 10;
      const isCyberStrip = !isBeachRow && !isGrandMarina && !isDesertCanyon && !isBotanicalValley && !isSkyport && !isSunsetArts && !isBrutalist && !isOldTown && (bx === -2 || bx === -1 || bz === -2) && !(bx === 0 && bz === -1) && distFromCore < 12;
      const isChinatown = !isBeachRow && !isSkyport && bx >= 2 && bx <= 7 && bz >= -3 && bz <= 0;
      const isIndustrial = !isBeachRow && !isChinatown && !isSkyport && !isGrandMarina && bx >= 4 && bz <= -4;
      const isVinewoodHills = !isBeachRow && !isDesertCanyon && !isBotanicalValley && !isBrutalist && (bx <= -11 || (bz <= -11 && bx < 2));
      const isSuburb = !isBeachRow && !isVinewoodHills && !isDesertCanyon && !isBotanicalValley && !isGrandMarina && !isSkyport && !isSunsetArts && !isBrutalist && !isOldTown && (bx <= -5 || bz >= 5 || (bx >= 7 && bz >= 3));
      const isMidtownLoft =
        !isBeachRow && !isGrandMarina && !isDesertCanyon && !isBotanicalValley && !isSkyport && !isSunsetArts && !isBrutalist && !isOldTown &&
        !isCyberStrip && !isChinatown && !isIndustrial && !isVinewoodHills && !isSuburb &&
        (bz === 1 || bz === 2 || bx === -3 || bx === -4 || (Math.abs(bx + 0.5) > 3.5 && (bx + bz) % 2 === 0));

      const corners = [
        [-BLOCK_SIZE / 2 + 1.3, -BLOCK_SIZE / 2 + 1.3],
        [BLOCK_SIZE / 2 - 1.3, -BLOCK_SIZE / 2 + 1.3],
        [-BLOCK_SIZE / 2 + 1.3, BLOCK_SIZE / 2 - 1.3],
        [BLOCK_SIZE / 2 - 1.3, BLOCK_SIZE / 2 - 1.3],
      ];
      const isSignalizedBlock = Math.abs(bx + 0.5) <= 8.5 && Math.abs(bz + 0.5) <= 8.5;

      corners.forEach(([lx, lz], ci) => {
        const yaw = Math.atan2(-lx, -lz);
        if (isSignalizedBlock && (ci === 0 || ci === 3)) {
          const isNS = ci === 0;
          // ci=0 (NW corner) reaches -X over the N-S avenue (-PI/2); ci=3 (SE corner) reaches +Z over the E-W street (0)
          trafficLightPlacements.push({
            x: cx + lx,
            y: 0.24,
            z: cz + lz,
            yaw: isNS ? -Math.PI / 2 : 0,
            isNS,
          });
          colliders.push({ minX: cx + lx - 0.28, maxX: cx + lx + 0.28, minZ: cz + lz - 0.28, maxZ: cz + lz + 0.28 });
        } else if ((isHeroZone || (bx === 17 && Math.abs(bz) <= 9)) && (ci === 1 || (isInner && ci === 2))) {
          streetLampInstPlacements.push({
            x: cx + lx,
            y: 0.24,
            z: cz + lz,
            yaw,
          });
          colliders.push({ minX: cx + lx - 0.26, maxX: cx + lx + 0.26, minZ: cz + lz - 0.26, maxZ: cz + lz + 0.26 });
          const lpx = cx + lx + Math.sin(yaw) * 1.55;
          const lpz = cz + lz + Math.cos(yaw) * 1.55;
          streetLampPositions.push({ x: lpx, z: lpz });
          _s.set(1, 1, 1);
          _m.compose(new THREE.Vector3(lpx, 0.038, lpz), _q, _s);
          poolMats.push(_m.clone());
          _m.compose(new THREE.Vector3(lpx, 6.42, lpz), _q, _s);
          lampConeMats.push(_m.clone());
        } else if (!isHeroZone && ci === 1 && (bx + bz) % 2 === 0) {
          const lpx = cx + lx + Math.sin(yaw) * 1.55;
          const lpz = cz + lz + Math.cos(yaw) * 1.55;
          streetLampPositions.push({ x: lpx, z: lpz });
          _s.set(1, 1, 1);
          _m.compose(new THREE.Vector3(lpx, 0.038, lpz), _q, _s);
          poolMats.push(_m.clone());
        }
        if (isInner || (bx + bz) % 4 === 0) {
          _m.compose(new THREE.Vector3(cx + lx * 0.92, 0.63, cz + lz + (lz > 0 ? -1.8 : 1.8)), _q, _s);
          bollardMats.push(_m.clone());
        }
      });

      if (isInner || isBeachRow) {
        _m.compose(new THREE.Vector3(cx - BLOCK_SIZE / 2 + 1.6, 0.58, cz + 6.5), _q, _s);
        hydrantMats.push(_m.clone());
        _m.compose(new THREE.Vector3(cx - BLOCK_SIZE / 2 + 1.9, 0.66, cz - 7.5), _q, _s);
        binMats.push(_m.clone());
        _m.compose(new THREE.Vector3(cx + BLOCK_SIZE / 2 - 2.2, 0.46, cz - 5), _q, _s);
        benchMats.push(_m.clone());
      }

      // DISTRICT: Central Palm Plaza Park
      if (bx === 0 && bz === -1) {
        const lawn = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE - 5, 0.08, BLOCK_SIZE - 5), grassMat);
        lawn.position.set(cx, 0.26, cz);
        lawn.receiveShadow = true;
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.9, 0.65, 28), curbMat);
        basin.position.set(cx, 0.52, cz);
        basin.castShadow = true;
        basin.receiveShadow = true;
        const fWater = new THREE.Mesh(new THREE.CylinderGeometry(4.95, 4.95, 0.68, 28), waterMesh.material);
        fWater.position.set(cx, 0.53, cz);
        group.add(lawn, basin, fWater);
        for (const [px, pz] of [[-11, -11], [11, -11], [-11, 11], [11, 11], [-12, 0], [12, 0]]) {
          addPalm(cx + px, 0.24, cz + pz, 8.8 + rng() * 3.0);
        }
        colliders.push({ minX: cx - 5.9, maxX: cx + 5.9, minZ: cz - 5.9, maxZ: cz + 5.9 });
        buildingFootprints.push({ x: cx, z: cz, w: 12, d: 12 });
        allParkCenters.push([cx, cz]);
        continue;
      }

      // Open green city & regional neighborhood parks spread across the 36x36 map
      if (
        (bx === -3 && bz === -2) ||
        (bx === 2 && bz === 2) ||
        (bx === -2 && bz === 2) ||
        (bx === -7 && bz === -5) ||
        (bx === 6 && bz === 5) ||
        (bx === -6 && bz === 6) ||
        (bx === -10 && bz === 2) ||
        (bx === -9 && bz === -9) ||
        (bx === 8 && bz === 9) ||
        (bx === 0 && bz === 8) ||
        (bx === -14 && bz === 10) ||
        (bx === 12 && bz === 11) ||
        (bx === -14 && bz === -13) ||
        (bx === 11 && bz === -12) ||
        (bx === -4 && bz === 13) ||
        (bx === 4 && bz === -13)
      ) {
        _s.set(BLOCK_SIZE - 5, 0.08, BLOCK_SIZE - 5);
        _m.compose(new THREE.Vector3(cx, 0.26, cz), _q, _s);
        outerLawnMats.push(_m.clone());
        const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.8, 0.14, 24), sidewalkMat);
        plazaDisc.position.set(cx, 0.29, cz);
        plazaDisc.receiveShadow = true;
        group.add(plazaDisc);
        for (let pi = 0; pi < 8; pi++) {
          const ang = (pi / 8) * Math.PI * 2;
          addPalm(cx + Math.cos(ang) * 12.5, 0.24, cz + Math.sin(ang) * 12.5, 8.2 + rng() * 3.2);
        }
        allParkCenters.push([cx, cz]);
        continue;
      }

      // NEW OUTER DISTRICT: Grand Marina & Yacht Basin (SE: stepped white/aqua yacht club towers + turquoise basins!)
      if (isGrandMarina) {
        _s.set(BLOCK_SIZE - 4, 0.08, BLOCK_SIZE - 4);
        _m.compose(new THREE.Vector3(cx, 0.25, cz), _q, _s);
        marinaDeckMats.push(_m.clone());
        // Central sparkling yacht slip lagoon
        if ((bx + bz) % 2 === 0) {
          _s.set(BLOCK_SIZE - 12, 0.14, 10.5);
          _m.compose(new THREE.Vector3(cx, 0.30, cz), _q, _s);
          outerPoolWaterMats.push(_m.clone());
          for (const sz of [-11.5, 11.5]) {
            const mh = 18 + ((aveSig * 7 + stSig * 5) % 24);
            _s.set(22, mh, 9.5);
            _m.compose(new THREE.Vector3(cx, 0.24 + mh / 2, cz + sz), _q, _s);
            marinaGlassMats.push(_m.clone());
            _s.set(23.2, 1.1, 10.6);
            _m.compose(new THREE.Vector3(cx, 0.24 + mh + 0.55, cz + sz), _q, _s);
            decoParapetMats.push(_m.clone());
            _s.set(23.6, 0.36, 10.8);
            _m.compose(new THREE.Vector3(cx, 0.24 + mh * 0.62, cz + sz), _q, _s);
            (streetSig % 2 === 0 ? cyberFinCyanMats : cyberFinGoldMats).push(_m.clone());
            colliders.push({ minX: cx - 11, maxX: cx + 11, minZ: cz + sz - 4.75, maxZ: cz + sz + 4.75 });
            buildingFootprints.push({ x: cx, z: cz + sz, w: 22, d: 9.5 });
          }
        } else {
          // Terraced marina resort tower with overhanging sail deck
          const mh = 26 + ((aveSig * 11 + stSig * 3) % 34);
          _s.set(18, mh, 18);
          _m.compose(new THREE.Vector3(cx, 0.24 + mh / 2, cz), _q, _s);
          marinaGlassMats.push(_m.clone());
          _s.set(21, 0.85, 21);
          _m.compose(new THREE.Vector3(cx, 0.24 + mh * 0.48, cz), _q, _s);
          decoParapetMats.push(_m.clone());
          _s.set(13, 8.5, 13);
          _m.compose(new THREE.Vector3(cx, 0.24 + mh + 4.25, cz), _q, _s);
          outerTowerBuckets[0].push(_m.clone());
          outerTowerColors[0].push(0xd6f4ff);
          _s.set(19, 0.35, 19);
          _m.compose(new THREE.Vector3(cx, 0.24 + mh + 0.2, cz), _q, _s);
          cyberFinCyanMats.push(_m.clone());
          colliders.push({ minX: cx - 9, maxX: cx + 9, minZ: cz - 9, maxZ: cz + 9 });
          buildingFootprints.push({ x: cx, z: cz, w: 18, d: 18 });
        }
        addPalm(cx - 16, 0.24, cz - 16, 9.2 + rng() * 3.0);
        addPalm(cx + 16, 0.24, cz + 16, 9.0 + rng() * 2.8);
        continue;
      }

      // NEW OUTER DISTRICT: Desert Canyon Outskirts & Solar Flats (NW: terracotta adobe compounds + tilted solar farms!)
      if (isDesertCanyon) {
        _s.set(BLOCK_SIZE - 2.6, 0.08, BLOCK_SIZE - 2.6);
        _m.compose(new THREE.Vector3(cx, 0.25, cz), _q, _s);
        canyonTrimMats.push(_m.clone());
        if ((bx + bz) % 2 === 0) {
          // Photovoltaic solar panel farm rows angled toward the golden California sun
          const tiltQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.34);
          for (const px of [-10.5, 0, 10.5]) {
            for (const pz of [-9.5, 0, 9.5]) {
              _s.set(7.6, 0.28, 4.6);
              _m.compose(new THREE.Vector3(cx + px, 2.2, cz + pz), tiltQ, _s);
              solarPanelMats.push(_m.clone());
              _s.set(0.45, 2.0, 0.45);
              _m.compose(new THREE.Vector3(cx + px, 1.1, cz + pz), _q, _s);
              canyonTrimMats.push(_m.clone());
            }
          }
          // Glowing inverter beacon hub
          _s.set(4.5, 3.2, 4.5);
          _m.compose(new THREE.Vector3(cx, 1.84, cz), _q, _s);
          desertWallMats.push(_m.clone());
          colliders.push({ minX: cx - 2.5, maxX: cx + 2.5, minZ: cz - 2.5, maxZ: cz + 2.5 });
          buildingFootprints.push({ x: cx, z: cz, w: 5, d: 5 });
        } else {
          // Terracotta desert canyon mesa villas with stepped shade pergolas
          for (const [ox, oz] of [[-9.2, -8.5], [9.2, -8.5], [0, 8.8]]) {
            const vw = 10.5 + (streetSig % 3) * 1.4;
            const vd = 8.8 + (aveSig % 2) * 1.2;
            const vh = 4.8 + ((aveSig + stSig) % 5) * 1.1;
            _s.set(vw, vh, vd);
            _m.compose(new THREE.Vector3(cx + ox, 0.24 + vh / 2, cz + oz), _q, _s);
            desertWallMats.push(_m.clone());
            _s.set(vw + 1.4, 0.55, vd + 1.4);
            _m.compose(new THREE.Vector3(cx + ox, 0.24 + vh + 0.28, cz + oz), _q, _s);
            canyonTrimMats.push(_m.clone());
            _s.set(vw * 0.62, vh * 0.5, vd + 0.16);
            _m.compose(new THREE.Vector3(cx + ox, 0.24 + vh * 0.52, cz + oz), _q, _s);
            outerVillaWinMats.push(_m.clone());
            colliders.push({ minX: cx + ox - vw / 2, maxX: cx + ox + vw / 2, minZ: cz + oz - vd / 2, maxZ: cz + oz + vd / 2 });
            buildingFootprints.push({ x: cx + ox, z: cz + oz, w: vw, d: vd });
          }
          addPalm(cx - 12, 0.24, cz + 8, 7.8 + rng() * 2.5);
        }
        continue;
      }

      // NEW OUTER DISTRICT: Emerald Valley Botanical Estates (SW: glass conservatories + limestone pavilions + reflecting pools!)
      if (isBotanicalValley) {
        _s.set(BLOCK_SIZE - 3.2, 0.08, BLOCK_SIZE - 3.2);
        _m.compose(new THREE.Vector3(cx, 0.26, cz), _q, _s);
        outerLawnMats.push(_m.clone());
        if ((bx + bz) % 2 === 0) {
          // Iconic arched emerald-glass botanical conservatory atrium
          _s.set(14.5, 9.5, 22);
          _m.compose(new THREE.Vector3(cx, 0.24 + 4.75, cz), _q, _s);
          botanicalGlassMats.push(_m.clone());
          _s.set(16.2, 1.0, 23.6);
          _m.compose(new THREE.Vector3(cx, 0.24 + 0.5, cz), _q, _s);
          limestoneMats.push(_m.clone());
          _s.set(15.6, 0.4, 23.0);
          _m.compose(new THREE.Vector3(cx, 0.24 + 9.6, cz), _q, _s);
          cyberFinEmeraldMats.push(_m.clone());
          colliders.push({ minX: cx - 7.5, maxX: cx + 7.5, minZ: cz - 11.2, maxZ: cz + 11.2 });
          buildingFootprints.push({ x: cx, z: cz, w: 15, d: 22.4 });
        } else {
          // Mediterranean limestone garden pavilion + reflecting pool
          _s.set(12, 0.14, 18);
          _m.compose(new THREE.Vector3(cx + 6.5, 0.30, cz), _q, _s);
          outerPoolWaterMats.push(_m.clone());
          _s.set(11, 7.2 + (stSig % 4) * 1.4, 20);
          _m.compose(new THREE.Vector3(cx - 7.5, 0.24 + 3.6 + (stSig % 4) * 0.7, cz), _q, _s);
          limestoneMats.push(_m.clone());
          _s.set(12.2, 0.9, 21.2);
          _m.compose(new THREE.Vector3(cx - 7.5, 0.24 + 7.2 + (stSig % 4) * 1.4, cz), _q, _s);
          decoParapetMats.push(_m.clone());
          colliders.push({ minX: cx - 13, maxX: cx - 2, minZ: cz - 10, maxZ: cz + 10 });
          buildingFootprints.push({ x: cx - 7.5, z: cz, w: 11, d: 20 });
        }
        for (const [px, pz] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) {
          addPalm(cx + px, 0.24, cz + pz, 9.0 + rng() * 3.2);
        }
        continue;
      }

      // NEW OUTER DISTRICT: Neo-Harbor Skyport & Logistics (NE: arched silver hangars + blue glass control towers!)
      if (isSkyport) {
        if ((bx * 3 + bz) % 3 === 0) {
          // Tall aerospace control tower with cantilevered glass cab & cyan radar ring
          const th = 42 + ((aveSig + stSig) % 4) * 10;
          _s.set(8.5, th, 8.5);
          _m.compose(new THREE.Vector3(cx, 0.24 + th / 2, cz), _q, _s);
          skyportTrimMats.push(_m.clone());
          _s.set(14.5, 6.2, 14.5);
          _m.compose(new THREE.Vector3(cx, 0.24 + th + 3.1, cz), _q, _s);
          marinaGlassMats.push(_m.clone());
          _s.set(15.2, 0.5, 15.2);
          _m.compose(new THREE.Vector3(cx, 0.24 + th + 6.4, cz), _q, _s);
          cyberFinCyanMats.push(_m.clone());
          _s.set(0.45, 16, 0.45);
          _m.compose(new THREE.Vector3(cx, 0.24 + th + 14.4, cz), _q, _s);
          outerSpireMats.push(_m.clone());
          _s.set(1, 1, 1);
          _m.compose(new THREE.Vector3(cx, 0.24 + th + 22.6, cz), _q, _s);
          outerBeaconMats.push(_m.clone());
          colliders.push({ minX: cx - 4.4, maxX: cx + 4.4, minZ: cz - 4.4, maxZ: cz + 4.4 });
          buildingFootprints.push({ x: cx, z: cz, w: 8.8, d: 8.8 });
        } else {
          // Wide vaulted silver cargo hangar with illuminated bay stripe
          _s.set(28, 12.5, 22);
          _m.compose(new THREE.Vector3(cx, 0.24 + 6.25, cz), _q, _s);
          hangarRoofMats.push(_m.clone());
          _s.set(28.6, 0.55, 22.6);
          _m.compose(new THREE.Vector3(cx, 0.24 + 12.2, cz), _q, _s);
          (streetSig % 2 === 0 ? cyberFinCyanMats : cyberFinGoldMats).push(_m.clone());
          _s.set(14, 7.2, 0.4);
          _m.compose(new THREE.Vector3(cx, 0.24 + 3.6, cz + 11.1), _q, _s);
          skyportTrimMats.push(_m.clone());
          colliders.push({ minX: cx - 14, maxX: cx + 14, minZ: cz - 11, maxZ: cz + 11 });
          buildingFootprints.push({ x: cx, z: cz, w: 28, d: 22 });
        }
        continue;
      }

      // DISTRICT: Sunset Arts District (pastel terraced gallery blocks, shade canopies & sculpture plazas!)
      if (isSunsetArts) {
        const pal = artsPalette[(aveSig + stSig) % artsPalette.length];
        const pal2 = artsPalette[(aveSig + stSig + 2) % artsPalette.length];
        const gh1 = 10 + (blockHash % 14);
        const gh2 = 8 + ((blockHash >> 3) % 12);
        _s.set(14.5, gh1, 14.5);
        _m.compose(new THREE.Vector3(cx - 7.8, 0.24 + gh1 / 2, cz - 7.2), _q, _s);
        artsWallMats.push(_m.clone());
        artsWallColors.push(pal);
        _s.set(15.2, 0.5, 15.2);
        _m.compose(new THREE.Vector3(cx - 7.8, 0.24 + gh1 + 0.25, cz - 7.2), _q, _s);
        artsCanopyMats.push(_m.clone());
        _s.set(13.5, gh2, 16.5);
        _m.compose(new THREE.Vector3(cx + 8.0, 0.24 + gh2 / 2, cz + 6.5), _q, _s);
        artsWallMats.push(_m.clone());
        artsWallColors.push(pal2);
        _s.set(14.0, 0.45, 17.0);
        _m.compose(new THREE.Vector3(cx + 8.0, 0.24 + 4.4, cz + 6.5), _q, _s);
        trimBucketForStreet.push(_m.clone());
        colliders.push(
          { minX: cx - 15.1, maxX: cx - 0.5, minZ: cz - 14.5, maxZ: cz + 0.1 },
          { minX: cx + 1.2, maxX: cx + 14.8, minZ: cz - 1.8, maxZ: cz + 14.8 },
        );
        buildingFootprints.push({ x: cx - 7.8, z: cz - 7.2, w: 14.5, d: 14.5 }, { x: cx + 8.0, z: cz + 6.5, w: 13.5, d: 16.5 });
        continue;
      }

      // DISTRICT: Neo-Brutalist Quarter (monumental stepped raw concrete blocks & recessed glowing skygardens!)
      if (isBrutalist) {
        const bh1 = 22 + (blockHash % 24);
        const bw = 22 + (blockHash % 6);
        _s.set(bw, bh1 * 0.55, 22);
        _m.compose(new THREE.Vector3(cx, 0.24 + bh1 * 0.275, cz), _q, _s);
        brutConcreteMats.push(_m.clone());
        _s.set(bw - 3, 2.8, 19);
        _m.compose(new THREE.Vector3(cx, 0.24 + bh1 * 0.55 + 1.4, cz), _q, _s);
        brutGardenMats.push(_m.clone());
        _s.set(bw + 4.5, bh1 * 0.42, 24);
        _m.compose(new THREE.Vector3(cx, 0.24 + bh1 * 0.55 + 2.8 + bh1 * 0.21, cz), _q, _s);
        brutConcreteMats.push(_m.clone());
        colliders.push({ minX: cx - bw / 2, maxX: cx + bw / 2, minZ: cz - 11, maxZ: cz + 11 });
        buildingFootprints.push({ x: cx, z: cz, w: bw, d: 22, h: bh1 });
        continue;
      }

      // DISTRICT: Old Town Courtyards (European cream stucco perimeter walls + terracotta pitched roofs + center lawn!)
      if (isOldTown) {
        _s.set(16, 0.08, 16);
        _m.compose(new THREE.Vector3(cx, 0.26, cz), _q, _s);
        outerLawnMats.push(_m.clone());
        const oh = 10.5 + (blockHash % 6);
        for (const [ox, oz, ow, od] of [
          [0, -11.5, 29, 7.2],
          [0, 11.5, 29, 7.2],
          [-11.5, 0, 7.2, 16],
          [11.5, 0, 7.2, 16],
        ] as const) {
          _s.set(ow, oh, od);
          _m.compose(new THREE.Vector3(cx + ox, 0.24 + oh / 2, cz + oz), _q, _s);
          oldStuccoMats.push(_m.clone());
          _s.set(ow + 0.9, 1.8, od + 0.9);
          _m.compose(new THREE.Vector3(cx + ox, 0.24 + oh + 0.9, cz + oz), _q, _s);
          oldTileRoofMats.push(_m.clone());
          colliders.push({ minX: cx + ox - ow / 2, maxX: cx + ox + ow / 2, minZ: cz + oz - od / 2, maxZ: cz + oz + od / 2 });
        }
        buildingFootprints.push({ x: cx, z: cz, w: 30, d: 30, h: oh });
        continue;
      }

      // DISTRICT: Vinewood Hills Modernist Cantilever Glass Mansions + Infinity Pools!
      if (isVinewoodHills) {
        _s.set(BLOCK_SIZE - 3.6, 0.08, BLOCK_SIZE - 3.6);
        _m.compose(new THREE.Vector3(cx, 0.26, cz), _q, _s);
        outerLawnMats.push(_m.clone());

        const modernLots: Array<[number, number, number]> = [
          [-9.5, -8.8, 1],
          [8.8, -8.8, 1],
          [-9.5, 8.8, -1],
          [8.8, 8.8, -1],
        ];
        for (const [ox, oz, dirZ] of modernLots) {
          const vw = 10.6 + rng() * 2.2;
          const vd = 8.4 + rng() * 1.6;
          const vh = 5.4 + rng() * 2.8;
          _s.set(vw, vh, vd);
          _m.compose(new THREE.Vector3(cx + ox, 0.24 + vh / 2, cz + oz), _q, _s);
          modernVillaMats.push(_m.clone());
          // Sleek dark cantilevered flat slab roof overhanging glass facade
          _s.set(vw + 2.2, 0.65, vd + 2.2);
          _m.compose(new THREE.Vector3(cx + ox, 0.24 + vh + 0.32, cz + oz), _q, _s);
          modernRoofMats.push(_m.clone());
          // Upper second-story penthouse glass cube
          _s.set(vw * 0.56, 3.1, vd * 0.62);
          _m.compose(new THREE.Vector3(cx + ox - 1.2, 0.24 + vh + 2.0, cz + oz), _q, _s);
          outerVillaWinMats.push(_m.clone());
          _s.set(vw * 0.66, 0.45, vd * 0.72);
          _m.compose(new THREE.Vector3(cx + ox - 1.2, 0.24 + vh + 3.7, cz + oz), _q, _s);
          modernRoofMats.push(_m.clone());
          // Panoramic ground-floor glowing windows
          _s.set(vw * 0.78, vh * 0.62, vd + 0.14);
          _m.compose(new THREE.Vector3(cx + ox, 0.24 + vh * 0.46, cz + oz), _q, _s);
          outerVillaWinMats.push(_m.clone());
          // Driveway apron
          _s.set(3.4, 0.05, 4.4);
          _m.compose(new THREE.Vector3(cx + ox + 2.8, 0.27, cz + oz - dirZ * 5.2), _q, _s);
          outerDrivewayMats.push(_m.clone());
          colliders.push({ minX: cx + ox - vw / 2, maxX: cx + ox + vw / 2, minZ: cz + oz - vd / 2, maxZ: cz + oz + vd / 2 });
          buildingFootprints.push({ x: cx + ox, z: cz + oz, w: vw, d: vd });
        }
        // Central luxury turquoise infinity pool
        _s.set(11.5, 0.14, 4.8);
        _m.compose(new THREE.Vector3(cx, 0.3, cz), _q, _s);
        outerPoolWaterMats.push(_m.clone());
        addPalm(cx - 8.5, 0.24, cz, 8.6 + rng() * 2.5);
        addPalm(cx + 8.5, 0.24, cz, 8.6 + rng() * 2.5);
        continue;
      }

      // DISTRICT: Classic Suburban Neighborhoods (6-lot perimeter villas, garages, driveways, hedges & backyard pools!)
      if (isSuburb) {
        suburbCenters.push([cx, cz]);
        _s.set(BLOCK_SIZE - 3.6, 0.08, BLOCK_SIZE - 3.6);
        _m.compose(new THREE.Vector3(cx, 0.26, cz), _q, _s);
        outerLawnMats.push(_m.clone());

        const houseLots: Array<[number, number, number]> = [
          [-10.2, -9.2, 1],
          [0.0, -9.4, 1],
          [10.2, -9.2, 1],
          [-10.2, 9.2, -1],
          [0.0, 9.4, -1],
          [10.2, 9.2, -1],
        ];
        for (const [ox, oz, dirZ] of houseLots) {
          const vw = 7.4 + rng() * 1.4;
          const vd = 7.2 + rng() * 1.4;
          const vh = 4.2 + rng() * 2.4;
          if (isHeroZone && Math.abs(ox) > 1) {
            addSuburbanVilla(cx + ox, cz + oz, vw, vd, vh);
          } else {
            _s.set(vw, vh, vd);
            _m.compose(new THREE.Vector3(cx + ox, 0.24 + vh / 2, cz + oz), _q, _s);
            outerVillaMats.push(_m.clone());
            const rRad = Math.max(vw, vd) * 0.72;
            _s.set(rRad, 2.5, rRad);
            _m.compose(new THREE.Vector3(cx + ox, 0.24 + vh + 1.25, cz + oz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4), _s);
            outerVillaRoofMats.push(_m.clone());
            _s.set(vw * 0.68, 1.2, vd + 0.14);
            _m.compose(new THREE.Vector3(cx + ox, 0.24 + vh * 0.54, cz + oz), _q, _s);
            outerVillaWinMats.push(_m.clone());
            _s.set(3.2, 3.0, 4.4);
            _m.compose(new THREE.Vector3(cx + ox + vw * 0.42, 0.24 + 1.5, cz + oz - dirZ * 0.6), _q, _s);
            outerGarageMats.push(_m.clone());
            _s.set(3.2, 0.05, 4.8);
            _m.compose(new THREE.Vector3(cx + ox + vw * 0.42, 0.27, cz + oz - dirZ * 4.8), _q, _s);
            outerDrivewayMats.push(_m.clone());

            colliders.push({ minX: cx + ox - vw / 2, maxX: cx + ox + vw / 2, minZ: cz + oz - vd / 2, maxZ: cz + oz + vd / 2 });
            buildingFootprints.push({ x: cx + ox, z: cz + oz, w: vw, d: vd });
          }
        }
        _s.set(28, 1.15, 0.85);
        _m.compose(new THREE.Vector3(cx, 0.24 + 0.58, cz), _q, _s);
        outerHedgeMats.push(_m.clone());
        if (bx <= -8 || (bx + bz) % 3 === 0) {
          _s.set(6.4, 0.12, 3.4);
          _m.compose(new THREE.Vector3(cx - 5.5, 0.29, cz + 2.4), _q, _s);
          outerPoolWaterMats.push(_m.clone());
        }

        addPalm(cx + 6.5, 0.24, cz + 2.2, 8.0 + rng() * 2.6);
        if (isHeroZone || (bx + bz) % 2 === 0) {
          for (const sx of [-BLOCK_SIZE / 2 + 2.0, BLOCK_SIZE / 2 - 2.0]) {
            for (const pz of [-9.5, 9.5]) {
              _s.set(1, 1, 1);
              _m.compose(new THREE.Vector3(cx + sx, 0.38, cz + pz), _q, _s);
              planterMats.push(_m.clone());
              addPalm(cx + sx, 0.48, cz + pz, 7.6 + rng() * 2.6);
            }
          }
        }
        continue;
      }

      // DISTRICT: Chinatown / Little Tokyo Quarter (crimson-lacquer walls + flared multi-tier pagoda eaves!)
      if (isChinatown) {
        const bw = 13.5;
        const bd = 13.5;
        for (const ox of [-8.2, 8.2]) {
          for (const oz of [-8.2, 8.2]) {
            const tx = cx + ox;
            const tz = cz + oz;
            const bh = 14 + rng() * 16;
            _s.set(bw, bh, bd);
            _m.compose(new THREE.Vector3(tx, 0.24 + bh / 2, tz), _q, _s);
            chinaWallMats.push(_m.clone());
            // Red corner lacquer columns
            for (const px of [-bw * 0.48, bw * 0.48]) {
              _s.set(0.65, bh + 0.5, 0.65);
              _m.compose(new THREE.Vector3(tx + px, 0.24 + bh / 2, tz + bd * 0.48), _q, _s);
              chinaPillarMats.push(_m.clone());
            }
            // Flared double-tier pagoda roof eaves
            const rot45 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4);
            _s.set(bw * 0.92, 3.2, bd * 0.92);
            _m.compose(new THREE.Vector3(tx, 0.24 + bh + 1.5, tz), rot45, _s);
            chinaRoofMats.push(_m.clone());
            _s.set(bw * 0.62, 2.8, bd * 0.62);
            _m.compose(new THREE.Vector3(tx, 0.24 + bh + 4.1, tz), rot45, _s);
            chinaRoofMats.push(_m.clone());
            // Neon red/gold trim stripe
            _s.set(bw + 0.4, 0.4, 0.35);
            _m.compose(new THREE.Vector3(tx, 0.24 + 4.6, tz + bd / 2 + 0.2), _q, _s);
            cyberFinMagMats.push(_m.clone());

            colliders.push({ minX: tx - bw / 2, maxX: tx + bw / 2, minZ: tz - bd / 2, maxZ: tz + bd / 2 });
            buildingFootprints.push({ x: tx, z: tz, w: bw, d: bd });
          }
        }
        continue;
      }

      // DISTRICT: Industrial Docks, Refinery Fuel Silos, Gantry Cranes & Shipping Container Yards!
      if (isIndustrial) {
        if (isHeroZone) {
          addIndustrialYard(cx, cz);
        } else if ((bx + bz) % 3 === 0) {
          // Oil refinery tank farm + tall yellow dock crane
          for (const [sx, sz] of [[-8.5, -8.5], [8.5, -8.5], [-8.5, 8.5]]) {
            const rad = 5.4;
            const sh = 12 + rng() * 6;
            _s.set(rad, sh, rad);
            _m.compose(new THREE.Vector3(cx + sx, 0.24 + sh / 2, cz + sz), _q, _s);
            siloMats.push(_m.clone());
            colliders.push({ minX: cx + sx - rad, maxX: cx + sx + rad, minZ: cz + sz - rad, maxZ: cz + sz + rad });
            buildingFootprints.push({ x: cx + sx, z: cz + sz, w: rad * 2, d: rad * 2 });
          }
          // Yellow steel gantry crane mast + boom
          _s.set(2.4, 24, 2.4);
          _m.compose(new THREE.Vector3(cx + 8.5, 0.24 + 12, cz + 8.5), _q, _s);
          craneMats.push(_m.clone());
          colliders.push({ minX: cx + 7.2, maxX: cx + 9.8, minZ: cz + 7.2, maxZ: cz + 9.8 });
          _s.set(22, 1.8, 2.2);
          _m.compose(new THREE.Vector3(cx + 2, 0.24 + 23.5, cz + 8.5), _q, _s);
          craneMats.push(_m.clone());
        } else {
          const ww = 16;
          const wd = 28;
          const wh = 9.5 + rng() * 4;
          _s.set(ww, wh, wd);
          _m.compose(new THREE.Vector3(cx - 7, 0.24 + wh / 2, cz), _q, _s);
          outerWarehouseMats.push(_m.clone());
          colliders.push({ minX: cx - 7 - ww / 2, maxX: cx - 7 + ww / 2, minZ: cz - wd / 2, maxZ: cz + wd / 2 });
          buildingFootprints.push({ x: cx - 7, z: cz, w: ww, d: wd });
          const cBuckets = [outerContainerRedMats, outerContainerBlueMats, outerContainerGoldMats];
          for (let s = 0; s < 3; s++) {
            const stackH = 1 + Math.floor(rng() * 2);
            const bucket = cBuckets[(s + Math.abs(bx + bz)) % cBuckets.length];
            for (let tier = 0; tier < stackH; tier++) {
              _s.set(3.2, 2.7, 7.2);
              _m.compose(new THREE.Vector3(cx + 9.5, 0.24 + 1.35 + tier * 2.75, cz - 9 + s * 9), _q, _s);
              bucket.push(_m.clone());
            }
            colliders.push({ minX: cx + 7.9, maxX: cx + 11.1, minZ: cz - 12.6 + s * 9, maxZ: cz - 5.4 + s * 9 });
          }
        }
        continue;
      }

      // DISTRICT: Ocean Drive Art Deco Pastel Boutique Hotels (Miami / Vice Beach Strip!)
      if (isBeachRow && !isHeroZone) {
        const w1 = (BLOCK_SIZE - 12.5) / 2;
        const d1 = BLOCK_SIZE - 10;
        const decoBuckets = [decoCoralMats, decoMintMats, decoCreamMats, decoLavMats];
        const qFaceEast = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
        for (const [si, sideX] of [-w1 / 2 - 2.0, w1 / 2 + 2.0].entries()) {
          const tx = cx + sideX;
          const th = 14 + rng() * 14;
          const dBucket = decoBuckets[(Math.abs(bx * 3 + bz) + si) % decoBuckets.length];
          _s.set(w1, th, d1);
          _m.compose(new THREE.Vector3(tx, 0.24 + th / 2, cz), _q, _s);
          dBucket.push(_m.clone());
          // Stepped white Deco rooftop pediment + twin tiered neon accent crowns
          const pedW = w1 * 0.72;
          const pedD = d1 * 0.66;
          _s.set(pedW, 2.6, pedD);
          _m.compose(new THREE.Vector3(tx, 0.24 + th + 1.3, cz), _q, _s);
          decoParapetMats.push(_m.clone());
          _s.set(w1 + 0.35, 0.35, d1 + 0.35);
          _m.compose(new THREE.Vector3(tx, 0.24 + th - 0.5, cz), _q, _s);
          (si % 2 === 0 ? cyberFinCyanMats : cyberFinMagMats).push(_m.clone());
          // Glowing boutique hotel windows
          _s.set(w1 * 0.72, th * 0.65, d1 + 0.14);
          _m.compose(new THREE.Vector3(tx, 0.24 + th * 0.52, cz), _q, _s);
          outerVillaWinMats.push(_m.clone());

          // Vice City animated GLSL neon glow shader trims & storefronts!
          const primaryNeon = oceanNeonPalette[(Math.abs(bx * 5 + bz * 3) + si * 2) % oceanNeonPalette.length];
          const secondaryNeon = oceanNeonPalette[(Math.abs(bx * 5 + bz * 3) + si * 2 + 1) % oceanNeonPalette.length];

          // Main stepped rooftop neon eyebrow band
          _s.set(w1 + 0.58, 0.44, d1 + 0.58);
          _m.compose(new THREE.Vector3(tx, 0.24 + th + 0.12, cz), _q, _s);
          oceanNeonTubeMats.push(_m.clone());
          oceanNeonTubeColors.push(primaryNeon);

          // Upper Art Deco pediment crown neon halo
          _s.set(pedW + 0.42, 0.34, pedD + 0.42);
          _m.compose(new THREE.Vector3(tx, 0.24 + th + 2.68, cz), _q, _s);
          oceanNeonTubeMats.push(_m.clone());
          oceanNeonTubeColors.push(secondaryNeon);

          // Mid-height streamline horizontal speed-line band
          _s.set(w1 + 0.46, 0.26, d1 + 0.46);
          _m.compose(new THREE.Vector3(tx, 0.24 + th * 0.54, cz), _q, _s);
          oceanNeonTubeMats.push(_m.clone());
          oceanNeonTubeColors.push(secondaryNeon);

          // Ground-floor glowing marquee awning trim
          _s.set(w1 + 1.05, 0.28, d1 + 0.95);
          _m.compose(new THREE.Vector3(tx, 4.18, cz), _q, _s);
          oceanNeonTubeMats.push(_m.clone());
          oceanNeonTubeColors.push(primaryNeon);

          // Vertical corner Art Deco neon fins (all 4 corners so Ocean Drive & boulevard both dazzle!)
          const finH = th + 1.4;
          for (const fx of [-w1 / 2 - 0.16, w1 / 2 + 0.16]) {
            for (const fz of [-d1 / 2 - 0.16, d1 / 2 + 0.16]) {
              _s.set(0.28, finH, 0.28);
              _m.compose(new THREE.Vector3(tx + fx, 0.24 + finH / 2, cz + fz), _q, _s);
              oceanNeonTubeMats.push(_m.clone());
              oceanNeonTubeColors.push(fx > 0 ? primaryNeon : secondaryNeon);
            }
          }

          // Center vertical blade fin on the ocean-facing (+X) & boulevard-facing (-X) facades
          for (const dirX of [1, -1]) {
            _s.set(0.32, th * 0.72, 0.55);
            _m.compose(new THREE.Vector3(tx + dirX * (w1 / 2 + 0.24), 4.4 + th * 0.36, cz), _q, _s);
            oceanNeonTubeMats.push(_m.clone());
            oceanNeonTubeColors.push(secondaryNeon);

            // Storefront backlit glass neon lobby wash (facing East toward ocean & West toward boulevard)
            _s.set(d1 * 0.86, 3.65, 1);
            _m.compose(new THREE.Vector3(tx + dirX * (w1 / 2 + 0.16), 2.18, cz), qFaceEast, _s);
            oceanNeonStoreMats.push(_m.clone());
            oceanNeonStoreColors.push(dirX > 0 ? primaryNeon : secondaryNeon);

            // Rain-reactive neon sidewalk glow pool right outside each hotel storefront
            _s.set(8.8, 1, d1 + 4.0);
            _m.compose(new THREE.Vector3(tx + dirX * (w1 / 2 + 3.2), 0.268, cz), _q, _s);
            oceanNeonPoolMats.push(_m.clone());
            oceanNeonPoolColors.push(dirX > 0 ? primaryNeon : secondaryNeon);
          }

          // North/South side storefront neon washes so cross-streets glow vibrantly too
          for (const dirZ of [1, -1]) {
            _s.set(w1 * 0.80, 3.4, 1);
            _m.compose(new THREE.Vector3(tx, 2.08, cz + dirZ * (d1 / 2 + 0.16)), _q, _s);
            oceanNeonStoreMats.push(_m.clone());
            oceanNeonStoreColors.push(secondaryNeon);
          }

          colliders.push({ minX: tx - w1 / 2, maxX: tx + w1 / 2, minZ: cz - d1 / 2, maxZ: cz + d1 / 2 });
          buildingFootprints.push({ x: tx, z: cz, w: w1, d: d1 });
        }
        addPalm(cx - BLOCK_SIZE / 2 + 2.0, 0.24, cz, 9.0 + rng() * 3.0);
        addPalm(cx + BLOCK_SIZE / 2 - 2.0, 0.24, cz, 9.0 + rng() * 3.0);
        continue;
      }

      // DISTRICT: Towering Downtown Supertalls, Neon Cyber Strip, Midtown Brick Lofts & Glass High-Rises
      // Every street has its own facade set, tint, neon accent color, height cadence, and massing!
      const isCore = Math.abs(bx + 0.5) <= 2.4 && Math.abs(bz + 0.5) <= 2.4;
      const isMidtown = distFromCore < 8.5;
      const streetHeightBias = ((aveSig * 3 + stSig * 5) % 14) - 4;
      const hMin = Math.max(12, (isCore ? 66 : isBeachRow ? 14 : isHeroZone ? 36 : isCyberStrip ? 40 : isMidtownLoft ? 18 : isMidtown ? 28 : 18) + streetHeightBias);
      const hSpan = isCore ? 102 : isBeachRow ? 24 : isHeroZone ? 54 : isCyberStrip ? 68 : isMidtownLoft ? 22 : isMidtown ? 54 : 34;
      const streetFacadeBase = isCyberStrip
        ? (aveSig % 2)
        : isMidtownLoft
          ? Math.min(textures.facades.length - 1, 3 + (aveSig % 2))
          : (aveSig + stSig) % textures.facades.length;
      const streetTowerTint = streetTowerTints[streetSig % streetTowerTints.length];

      const pushInstancedTower = (tx: number, tz: number, tw: number, td: number, th: number, altShift = 0) => {
        const setIdx = isCyberStrip
          ? ((aveSig + altShift) % Math.min(2, textures.facades.length))
          : isMidtownLoft
            ? Math.min(textures.facades.length - 1, 3 + ((aveSig + altShift) % 2))
            : (streetFacadeBase + altShift) % textures.facades.length;
        _s.set(tw + 0.14, 4.2, td + 0.14);
        _m.compose(new THREE.Vector3(tx, 0.24 + 2.1, tz), _q, _s);
        outerBaseMats.push(_m.clone());
        _s.set(tw, th - 4.2, td);
        _m.compose(new THREE.Vector3(tx, 0.24 + 4.2 + (th - 4.2) / 2, tz), _q, _s);
        outerTowerBuckets[setIdx].push(_m.clone());
        outerTowerColors[setIdx].push(streetTowerTint);
        _s.set(tw + 0.65, 1.0, td + 0.65);
        _m.compose(new THREE.Vector3(tx, 0.24 + th + 0.45, tz), _q, _s);
        outerRoofMats.push(_m.clone());

        if (isCyberStrip || (streetSig === 0 && th > 28)) {
          // Vertical glowing cyber neon edge ribs & bright roof band unique to the street
          for (const sx of [-tw / 2 - 0.12, tw / 2 + 0.12]) {
            _s.set(0.3, th * 0.88, 0.3);
            _m.compose(new THREE.Vector3(tx + sx, 0.24 + th * 0.52, tz + td / 2 + 0.1), _q, _s);
            trimBucketForStreet.push(_m.clone());
          }
          _s.set(tw + 0.45, 0.55, td + 0.45);
          _m.compose(new THREE.Vector3(tx, 0.24 + th - 0.6, tz), _q, _s);
          trimBucketForStreet.push(_m.clone());
        } else if (isMidtownLoft || streetSig === 3 || streetSig === 6) {
          // Architectural stone cornice bands giving classic streetwall rhythm
          _s.set(tw + 0.9, 0.85, td + 0.9);
          _m.compose(new THREE.Vector3(tx, 0.24 + th * 0.55, tz), _q, _s);
          loftCorniceMats.push(_m.clone());
          if (streetSig === 6) {
            _s.set(tw + 0.9, 0.65, td + 0.9);
            _m.compose(new THREE.Vector3(tx, 0.24 + th * 0.8, tz), _q, _s);
            loftCorniceMats.push(_m.clone());
          }
        } else if (streetSig === 2 || streetSig === 5) {
          // Subtle glowing rooftop crown band differentiating avenues at dusk & night
          _s.set(tw + 0.45, 0.42, td + 0.45);
          _m.compose(new THREE.Vector3(tx, 0.24 + th + 0.15, tz), _q, _s);
          trimBucketForStreet.push(_m.clone());
        }

        // Setback upper tier + aviation spire & beacon for tall Midtown/Financial skyscrapers
        if (th > 36) {
          const tierH = 9.5 + (th % 7);
          _s.set(tw * (streetSig % 2 === 0 ? 0.68 : 0.58), tierH, td * (streetSig % 2 === 0 ? 0.68 : 0.58));
          _m.compose(new THREE.Vector3(tx, 0.24 + th + tierH / 2, tz), _q, _s);
          outerTowerBuckets[setIdx].push(_m.clone());
          outerTowerColors[setIdx].push(streetTowerTint);
          if (th > 50) {
            const spH = 14.0 + (aveSig % 3) * 4;
            _s.set(0.32, spH, 0.32);
            _m.compose(new THREE.Vector3(tx, 0.24 + th + tierH + spH / 2, tz), _q, _s);
            outerSpireMats.push(_m.clone());
            _s.set(1, 1, 1);
            _m.compose(new THREE.Vector3(tx, 0.24 + th + tierH + spH, tz), _q, _s);
            outerBeaconMats.push(_m.clone());
          }
        }

        colliders.push({ minX: tx - tw / 2, maxX: tx + tw / 2, minZ: tz - td / 2, maxZ: tz + td / 2 });
        buildingFootprints.push({ x: tx, z: tz, w: tw, d: td, h: th });
      };

      const massingStyle = (aveSig * 3 + stSig + (blockHash % 5)) % 6;
      if (isHeroZone || isBeachRow) {
        if ((bx + bz) % 2 === 0) {
          const w1 = (BLOCK_SIZE - 12.5) / 2;
          addDetailedBuilding(cx - w1 / 2 - 1.9, cz, w1, BLOCK_SIZE - 9.5, hMin + rng() * hSpan, isCore);
          addDetailedBuilding(cx + w1 / 2 + 1.9, cz, w1, BLOCK_SIZE - 9.5, hMin + rng() * hSpan, isCore);
        } else {
          const bh = bx === -1 && bz === 0 ? 156 : hMin + rng() * hSpan;
          addDetailedBuilding(cx, cz, BLOCK_SIZE - 9.5, BLOCK_SIZE - 9.5, bh, isCore);
        }
      } else if (massingStyle === 0) {
        // Twin North-South slim towers split by a sunlit alley
        const w1 = (BLOCK_SIZE - 12.5) / 2;
        pushInstancedTower(cx - w1 / 2 - 1.9, cz, w1, BLOCK_SIZE - 9.5, hMin + rng() * hSpan, 0);
        pushInstancedTower(cx + w1 / 2 + 1.9, cz, w1, BLOCK_SIZE - 9.5, hMin + rng() * hSpan, 1);
      } else if (massingStyle === 1) {
        // Twin East-West slab towers rotated 90 degrees vs. neighboring streets!
        const d1 = (BLOCK_SIZE - 12.5) / 2;
        pushInstancedTower(cx, cz - d1 / 2 - 1.9, BLOCK_SIZE - 9.5, d1, hMin + rng() * hSpan, 0);
        pushInstancedTower(cx, cz + d1 / 2 + 1.9, BLOCK_SIZE - 9.5, d1, hMin + rng() * hSpan, 2);
      } else if (massingStyle === 2) {
        // Quad-corner courtyard towers creating open skywells down the street
        const qSz = 12.2;
        pushInstancedTower(cx - 7.8, cz - 7.8, qSz, qSz, hMin * 0.85 + rng() * (hSpan * 0.72), 0);
        pushInstancedTower(cx + 7.8, cz - 7.8, qSz, qSz, hMin * 0.85 + rng() * (hSpan * 0.72), 1);
        pushInstancedTower(cx - 7.8, cz + 7.8, qSz, qSz, hMin * 0.85 + rng() * (hSpan * 0.72), 2);
        pushInstancedTower(cx + 7.8, cz + 7.8, qSz, qSz, hMin * 0.85 + rng() * (hSpan * 0.72), 3);
      } else if (massingStyle === 3) {
        // L-shape terraced podium + offset corner skyscraper
        const th = hMin + rng() * hSpan * 1.05;
        pushInstancedTower(cx - 6.5, cz - 6.5, 16, 16, th, 1);
        pushInstancedTower(cx + 5.5, cz + 7.0, 17, 13, Math.max(12, th * 0.42), 2);
      } else if (massingStyle === 4) {
        // Sleek cylindrical glass atrium skyscraper!
        const rad = 10.5 + (blockHash % 3) * 1.2;
        const ch = hMin + rng() * hSpan * 1.08;
        _s.set(rad, ch, rad);
        _m.compose(new THREE.Vector3(cx, 0.24 + ch / 2, cz), _q, _s);
        cylAtriumMats.push(_m.clone());
        cylAtriumColors.push(streetTowerTint);
        _s.set(rad * 0.92, 0.65, rad * 0.92);
        _m.compose(new THREE.Vector3(cx, 0.24 + ch + 0.35, cz), _q, _s);
        outerRoofMats.push(_m.clone());
        colliders.push({ minX: cx - rad, maxX: cx + rad, minZ: cz - rad, maxZ: cz + rad });
        buildingFootprints.push({ x: cx, z: cz, w: rad * 2, d: rad * 2, h: ch });
      } else {
        // Monumental single setback monolith dominating the block corner
        pushInstancedTower(cx, cz, BLOCK_SIZE - 9.5, BLOCK_SIZE - 9.5, hMin + rng() * hSpan * 1.12, 0);
      }

      // Lush street-side palm colonnades along block sidewalks in raised tree planters
      _s.set(1, 1, 1);
      if (isHeroZone || isBeachRow) {
        const nsOffsets = isInner || isBeachRow ? [-10.5, 0, 10.5] : [-9.5, 9.5];
        for (const sx of [-BLOCK_SIZE / 2 + 2.0, BLOCK_SIZE / 2 - 2.0]) {
          for (const pz of nsOffsets) {
            _m.compose(new THREE.Vector3(cx + sx, 0.38, cz + pz), _q, _s);
            planterMats.push(_m.clone());
            addPalm(cx + sx, 0.48, cz + pz, 8.4 + rng() * 3.2);
          }
        }
        if (isInner || isBeachRow || Math.abs(bz + 0.5) <= 1.5) {
          for (const sz of [-BLOCK_SIZE / 2 + 2.0, BLOCK_SIZE / 2 - 2.0]) {
            for (const px of [-9.5, 9.5]) {
              _m.compose(new THREE.Vector3(cx + px, 0.38, cz + sz), _q, _s);
              planterMats.push(_m.clone());
              addPalm(cx + px, 0.48, cz + sz, 8.2 + rng() * 2.8);
            }
          }
        }
      } else if ((bx + bz) % 2 === 0) {
        addPalm(cx - BLOCK_SIZE / 2 + 2.0, 0.24, cz, 8.6 + rng() * 3.2);
        addPalm(cx + BLOCK_SIZE / 2 - 2.0, 0.24, cz, 8.6 + rng() * 3.2);
      }
    }
  }

  const addInstColored = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], colors: number[], shadow = false) => {
    if (!mats.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, mats.length);
    const tmpC = new THREE.Color();
    for (let i = 0; i < mats.length; i++) {
      inst.setMatrixAt(i, mats[i]);
      tmpC.setHex(colors[i] ?? 0xffffff);
      inst.setColorAt(i, tmpC);
    }
    inst.castShadow = shadow;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  };
  addInstColored(new THREE.BoxGeometry(BLOCK_SIZE, 0.24, BLOCK_SIZE), sidewalkMat, slabMats, slabColors, false);
  addInst(new THREE.BoxGeometry(BLOCK_SIZE + 0.3, 0.12, BLOCK_SIZE + 0.3), curbMat, curbMats, false);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  addInst(unitBox, grassMat, outerLawnMats, false);
  addInst(unitBox, baseBlockMat, outerBaseMats, false);
  addInst(unitBox, roofMat, outerRoofMats, false);
  addInst(unitBox, acMat, outerSpireMats, false);
  addInst(new THREE.SphereGeometry(0.42, 6, 6), skyBeaconMat, outerBeaconMats, false);
  outerTowerBuckets.forEach((bucket, setIdx) => {
    if (bucket.length) {
      addInstColored(unitBox, getFacadeMat(setIdx, 2, 2), bucket, outerTowerColors[setIdx], false);
    }
  });
  addInst(unitBox, stuccoMats[0], outerVillaMats, false);
  addInst(new THREE.ConeGeometry(1, 1, 4), villaRoofMats[0], outerVillaRoofMats, false);
  addInst(unitBox, shopGlowMat, outerVillaWinMats, false);
  addInst(unitBox, stuccoMats[2], outerGarageMats, false);
  addInst(unitBox, curbMat, outerDrivewayMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x266335, roughness: 0.9 }), outerHedgeMats, false);
  addInst(
    unitBox,
    new THREE.MeshStandardMaterial({ color: 0x18b4d8, emissive: 0x093a4d, emissiveIntensity: 0.48, roughness: 0.14 }),
    outerPoolWaterMats,
    false,
  );
  addInst(unitBox, warehouseMat, outerWarehouseMats, false);
  addInst(unitBox, containerMats[0], outerContainerRedMats, false);
  addInst(unitBox, containerMats[1], outerContainerBlueMats, false);
  addInst(unitBox, containerMats[2], outerContainerGoldMats, false);
  // Distinct per-street architectural instanced layers:
  const goldGuideMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb320, emissiveIntensity: 2.6, roughness: 0.14 });
  const emeraldGuideMat = new THREE.MeshStandardMaterial({ color: 0x4df59b, emissive: 0x22d97f, emissiveIntensity: 2.4, roughness: 0.16 });
  neonEmissiveMats.push({ mat: goldGuideMat, base: 2.8, phase: 1.1 }, { mat: emeraldGuideMat, base: 2.6, phase: 2.8 });
  addInst(unitBox, cyanGuideMat, cyberFinCyanMats, false);
  addInst(unitBox, magGuideMat, cyberFinMagMats, false);
  addInst(unitBox, goldGuideMat, cyberFinGoldMats, false);
  addInst(unitBox, emeraldGuideMat, cyberFinEmeraldMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x8f2822, roughness: 0.72 }), chinaWallMats, false);
  addInst(new THREE.ConeGeometry(1, 1, 4), new THREE.MeshStandardMaterial({ color: 0x1f6b52, roughness: 0.62, metalness: 0.15 }), chinaRoofMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.55 }), chinaPillarMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xcbbba0, roughness: 0.8 }), loftCorniceMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xf29f95, roughness: 0.62, metalness: 0.05, envMapIntensity: 1.28 }), decoCoralMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x8be0c8, roughness: 0.62, metalness: 0.05, envMapIntensity: 1.28 }), decoMintMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xf4e8cb, roughness: 0.62, metalness: 0.05, envMapIntensity: 1.28 }), decoCreamMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xc9b4ef, roughness: 0.62, metalness: 0.05, envMapIntensity: 1.28 }), decoLavMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.56, metalness: 0.07, envMapIntensity: 1.3 }), decoParapetMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.56, metalness: 0.05, envMapIntensity: 1.2 }), modernVillaMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.44, metalness: 0.34, envMapIntensity: 1.3 }), modernRoofMats, false);
  addInst(new THREE.CylinderGeometry(1, 1, 1, 10), new THREE.MeshStandardMaterial({ color: 0xb7c2cc, roughness: 0.30, metalness: 0.82, envMapIntensity: 1.4 }), siloMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xe8a81c, roughness: 0.46, metalness: 0.50 }), craneMats, false);
  // 4 NEW Outer District instanced materials (shadow-free for high performance outside downtown):
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xc87d52, roughness: 0.84 }), desertWallMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x9c6d49, roughness: 0.88 }), canyonTrimMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x1a3358, roughness: 0.14, metalness: 0.86, envMapIntensity: 2.2 }), solarPanelMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x5ab8d6, roughness: 0.10, metalness: 0.80, envMapIntensity: 2.3 }), marinaGlassMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x9c7b58, roughness: 0.78 }), marinaDeckMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x3fa882, roughness: 0.13, metalness: 0.62, envMapIntensity: 2.0, transparent: true, opacity: 0.88 }), botanicalGlassMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xeae0cc, roughness: 0.68, envMapIntensity: 1.15 }), limestoneMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x9aa6b4, roughness: 0.28, metalness: 0.78, envMapIntensity: 1.65 }), hangarRoofMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x253852, roughness: 0.26, metalness: 0.74, envMapIntensity: 1.5 }), skyportTrimMats, false);
  // 3 NEW Neighborhoods + Cylindrical Glass Atrium Towers:
  addInstColored(unitBox, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58, metalness: 0.08 }), artsWallMats, artsWallColors, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x262b38, roughness: 0.52, metalness: 0.35 }), artsCanopyMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x8f9499, roughness: 0.88, metalness: 0.06 }), brutConcreteMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0x2e8b57, emissive: 0x0f3b22, emissiveIntensity: 0.45, roughness: 0.72 }), brutGardenMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xefe3ce, roughness: 0.76, metalness: 0.04 }), oldStuccoMats, false);
  addInst(unitBox, new THREE.MeshStandardMaterial({ color: 0xb84f32, roughness: 0.80, metalness: 0.06 }), oldTileRoofMats, false);
  addInstColored(
    new THREE.CylinderGeometry(1, 1, 1, 14),
    new THREE.MeshStandardMaterial({ color: 0xc2d8ee, roughness: 0.14, metalness: 0.86, envMapIntensity: 2.1 }),
    cylAtriumMats,
    cylAtriumColors,
    false,
  );

  // Ocean Drive Vice City custom animated GLSL neon glow shaders (3 draw calls total!)
  if (oceanNeonTubeMats.length) {
    const oceanNeonTubeMat = new THREE.ShaderMaterial({
      uniforms: oceanNeonUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec3 vCol;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vCol = instanceColor;
          #else
            vCol = vec3(1.0, 0.22, 0.72);
          #endif
          vec4 localPos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
          #endif
          vec4 wp = modelMatrix * localPos;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uNight;
        uniform float uRain;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec3 vCol;
        void main() {
          float seed = fract(sin(dot(floor(vWorldPos.xz * 0.12), vec2(12.9898, 78.233))) * 43758.5453);
          float travelWave = 0.84 + 0.16 * sin(vWorldPos.z * 0.048 + vWorldPos.y * 0.18 - uTime * 2.55 + seed * 6.2831);
          float flicker = 0.94 + 0.06 * sin(uTime * (13.0 + seed * 19.0) + seed * 40.0);
          float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
          float hotCore = smoothstep(0.0, 0.42, edgeDist);
          vec3 tubeCol = mix(vCol * 1.55, vec3(1.0, 0.98, 1.0), hotCore * 0.65);
          float nightBoost = mix(0.42, 2.35, uNight) * (1.0 + uRain * 0.36);
          vec3 outCol = tubeCol * travelWave * flicker * nightBoost;
          gl_FragColor = vec4(outCol, 0.96);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: true,
    });
    addInstColored(unitBox, oceanNeonTubeMat, oceanNeonTubeMats, oceanNeonTubeColors, false);
  }

  if (oceanNeonStoreMats.length) {
    const oceanNeonStorefrontMat = new THREE.ShaderMaterial({
      uniforms: oceanNeonUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec3 vCol;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vCol = instanceColor;
          #else
            vCol = vec3(0.15, 0.95, 1.0);
          #endif
          vec4 localPos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
          #endif
          vec4 wp = modelMatrix * localPos;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uNight;
        uniform float uRain;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec3 vCol;
        void main() {
          // Crisp Art Deco glass mullions & horizontal Venetian lounge louver blinds
          float bayU = fract(vUv.x * 5.0);
          float mullion = smoothstep(0.03, 0.08, bayU) * (1.0 - smoothstep(0.92, 0.97, bayU));
          float frameY = smoothstep(0.04, 0.12, vUv.y) * (1.0 - smoothstep(0.90, 0.97, vUv.y));
          float louver = 0.78 + 0.22 * sin(vUv.y * 42.0 + vWorldPos.z * 0.05);
          // Warm interior lobby glow blending up into vibrant coastal neon wash
          vec3 warmInterior = vec3(1.0, 0.80, 0.54);
          vec3 grad = mix(warmInterior * 0.72, vCol * 1.18, smoothstep(0.12, 0.88, vUv.y));
          // Subtle diagonal glass specular sheen & gentle lounge ambient pulse
          float sheen = pow(max(0.0, 1.0 - abs(vUv.x * 0.8 + vUv.y * 0.5 - 0.65) * 4.5), 2.0) * 0.35;
          float pulse = 0.90 + 0.10 * sin(uTime * 1.45 + vWorldPos.z * 0.06);
          float nightAmt = mix(0.16, 0.78, uNight) * (1.0 + uRain * 0.24);
          float mask = mullion * frameY * louver;
          vec3 outCol = (grad * 0.92 + vec3(0.95, 0.98, 1.0) * sheen) * mask * pulse * nightAmt;
          gl_FragColor = vec4(outCol, mask * mix(0.12, 0.64, uNight));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: true,
    });
    addInstColored(new THREE.PlaneGeometry(1, 1), oceanNeonStorefrontMat, oceanNeonStoreMats, oceanNeonStoreColors, false);
  }

  if (oceanNeonPoolMats.length) {
    const oceanNeonGroundPoolMat = new THREE.ShaderMaterial({
      uniforms: oceanNeonUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec3 vCol;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vCol = instanceColor;
          #else
            vCol = vec3(1.0, 0.2, 0.65);
          #endif
          vec4 localPos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
          #endif
          vec4 wp = modelMatrix * localPos;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uNight;
        uniform float uRain;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec3 vCol;
        void main() {
          vec2 d = (vUv - 0.5) * vec2(2.0, 1.85);
          float rad = length(d);
          float pool = smoothstep(1.0, 0.08, rad);
          pool = pow(pool, 1.85);
          // Wet rain-streak coastal reflection shimmer across Ocean Drive sidewalks & road edge
          float ripple = 0.82 + 0.18 * sin(vWorldPos.z * 0.72 + uTime * 3.1) * cos(vWorldPos.x * 1.15 - uTime * 2.2);
          float wetBoost = mix(1.22, 2.15, uRain);
          float breath = 0.90 + 0.10 * sin(uTime * 2.1 + vWorldPos.z * 0.08);
          float intensity = pool * mix(0.14, 0.52, uNight) * wetBoost * mix(0.88, ripple, max(uRain, 0.35)) * breath;
          gl_FragColor = vec4(vCol * intensity, intensity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      toneMapped: true,
    });
    addInstColored(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), oceanNeonGroundPoolMat, oceanNeonPoolMats, oceanNeonPoolColors, false);
  }
  // Subtle dark contact AO curb apron grounding raised sidewalks naturally into tarmac
  const curbAoMat = new THREE.MeshBasicMaterial({
    color: 0x05070b,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const curbAoMats = curbMats.map((m) => {
    const pos = new THREE.Vector3().setFromMatrixPosition(m);
    const out = new THREE.Matrix4();
    out.compose(new THREE.Vector3(pos.x, 0.03, pos.z), _q, new THREE.Vector3(BLOCK_SIZE + 1.4, 1, BLOCK_SIZE + 1.4));
    return out;
  });
  addInst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), curbAoMat, curbAoMats);
  addInst(new THREE.CylinderGeometry(0.09, 0.1, 0.78, 8), bollardMat, bollardMats);
  addInst(new THREE.CylinderGeometry(0.14, 0.18, 0.68, 8), hydrantMat, hydrantMats);
  addInst(new THREE.CylinderGeometry(0.24, 0.2, 0.85, 8), bollardMat, binMats);
  addInst(new THREE.BoxGeometry(0.65, 0.45, 2.2), benchMat, benchMats);
  addInst(new THREE.BoxGeometry(2.0, 0.35, 2.0), curbMat, planterMats);

  // Subtle dark contact AO base skirts grounding tall buildings into sidewalks
  if (aoSkirtMats.length) {
    const aoMat = new THREE.MeshBasicMaterial({
      color: 0x04060a,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    });
    addInst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), aoMat, aoSkirtMats);
  }

  // Ocean Beach Coastal Boardwalk Promenade spanning 2,312m along the coast (bridging North Jetty -364, Pier Z=0 & Marina Z=364!)
  const promStoneMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    color: 0xe6dac4,
    roughness: 0.78,
    metalness: 0.04,
  });
  const promDeckMat = new THREE.MeshStandardMaterial({
    color: 0x8b6745,
    roughness: 0.84,
    metalness: 0.04,
  });
  for (const [zStart, zEnd] of [
    [-1556, -994.2],
    [-981.8, -369.8],
    [-358.2, -7.4],
    [7.4, 358.8],
    [369.2, 981.8],
    [994.2, 1556],
  ] as const) {
    const segLen = zEnd - zStart;
    const segCenterZ = (zStart + zEnd) * 0.5;
    const stoneWalk = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.24, segLen), promStoneMat);
    stoneWalk.position.set(BEACH_START_X + 0.5, 0.12, segCenterZ);
    stoneWalk.receiveShadow = true;
    const timberEdge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.26, segLen), promDeckMat);
    timberEdge.position.set(BEACH_START_X + 5.9, 0.13, segCenterZ);
    timberEdge.receiveShadow = true;
    const seaCurb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, segLen), curbMat);
    seaCurb.position.set(BEACH_START_X + 8.15, 0.18, segCenterZ);
    group.add(stoneWalk, timberEdge, seaCurb);
  }

  // Coastal boardwalk wooden pergola arches with warm lantern tops spanning the 3.1km oceanfront!
  const pergPillarMats: THREE.Matrix4[] = [];
  const pergBeamMats: THREE.Matrix4[] = [];
  for (let pz = -1460; pz <= 1460; pz += 48) {
    if (Math.abs(pz - PIER_Z) < 18 || Math.abs(pz - 364) < 16 || Math.abs(pz + 364) < 16 || Math.abs(pz - 988) < 16 || Math.abs(pz + 988) < 16) continue;
    _s.set(0.28, 3.8, 0.28);
    _m.compose(new THREE.Vector3(BEACH_START_X + 3.2, 2.0, pz), _q, _s);
    pergPillarMats.push(_m.clone());
    colliders.push({ minX: BEACH_START_X + 2.95, maxX: BEACH_START_X + 3.45, minZ: pz - 0.25, maxZ: pz + 0.25 });
    _m.compose(new THREE.Vector3(BEACH_START_X + 7.6, 2.0, pz), _q, _s);
    pergPillarMats.push(_m.clone());
    colliders.push({ minX: BEACH_START_X + 7.35, maxX: BEACH_START_X + 7.85, minZ: pz - 0.25, maxZ: pz + 0.25 });
    _s.set(5.2, 0.32, 0.42);
    _m.compose(new THREE.Vector3(BEACH_START_X + 5.4, 3.95, pz), _q, _s);
    pergBeamMats.push(_m.clone());
  }
  const pergWoodMat = new THREE.MeshStandardMaterial({ color: 0x6f4d30, roughness: 0.86 });
  addInst(unitBox, pergWoodMat, pergPillarMats, false);
  addInst(unitBox, pergWoodMat, pergBeamMats, false);

  // Coastal shaded beach cabanas & tiki pavilions lining the Ocean Beach boardwalk sand
  const cabanaRoofMat = new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.82 });
  const cabanaPostMat = new THREE.MeshStandardMaterial({ color: 0x6b4c30, roughness: 0.9 });
  for (let cz = -1440; cz <= 1440; cz += 130) {
    if (Math.abs(cz - PIER_Z) < 28 || Math.abs(cz - 364) < 26 || Math.abs(cz + 364) < 26 || Math.abs(cz - 988) < 26 || Math.abs(cz + 988) < 26) continue;
    const cab = new THREE.Group();
    cab.position.set(BEACH_START_X + 16.5, 0.02, cz);
    colliders.push({ minX: BEACH_START_X + 14.5, maxX: BEACH_START_X + 18.5, minZ: cz - 2.0, maxZ: cz + 2.0 });
    for (const sx of [-1.8, 1.8]) {
      for (const sz of [-1.8, 1.8]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.7, 6), cabanaPostMat);
        p.position.set(sx, 1.35, sz);
        cab.add(p);
      }
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.45, 4), cabanaRoofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.2;
    cab.add(roof);
    group.add(cab);
  }

  _s.set(1, 1, 1);
  // Promenade stone planters, oceanfront benches, bollards, lamps & staggered coconut palm colonnade
  for (let z = -1480; z <= 1480; z += 18) {
    if (Math.abs(z - PIER_Z) < 11 || Math.abs(z - 364) < 9 || Math.abs(z + 364) < 9 || Math.abs(z - 988) < 9 || Math.abs(z + 988) < 9) continue;
    // Curbside coastal palm in stone planter
    _m.compose(new THREE.Vector3(BEACH_START_X - 1.2, 0.36, z), _q, _s);
    planterMats.push(_m.clone());
    addPalm(BEACH_START_X - 1.2, 0.44, z, 9.0 + rng() * 3.8);

    // Oceanfront boardwalk palm staggered by +9m
    const z2 = z + 9;
    if (z2 <= 1480 && Math.abs(z2 - PIER_Z) >= 11 && Math.abs(z2 - 364) >= 9 && Math.abs(z2 + 364) >= 9 && Math.abs(z2 - 988) >= 9 && Math.abs(z2 + 988) >= 9) {
      _m.compose(new THREE.Vector3(BEACH_START_X + 5.8, 0.36, z2), _q, _s);
      planterMats.push(_m.clone());
      addPalm(BEACH_START_X + 5.8, 0.44, z2, 8.6 + rng() * 4.2);
    }

    // Coastal bollard & ocean-view bench every 36m
    _m.compose(new THREE.Vector3(BEACH_START_X + 7.8, 0.62, z + 3.0), _q, _s);
    bollardMats.push(_m.clone());
    if (Math.abs(z) % 36 === 0) {
      _m.compose(new THREE.Vector3(BEACH_START_X + 4.4, 0.46, z), _q, _s);
      benchMats.push(_m.clone());
      if (Math.abs(z) <= 560) {
        streetLampInstPlacements.push({
          x: BEACH_START_X - 2.2,
          y: 0.24,
          z: z + 6.5,
          yaw: Math.PI / 2,
        });
        colliders.push({ minX: BEACH_START_X - 2.46, maxX: BEACH_START_X - 1.94, minZ: z + 6.24, maxZ: z + 6.76 });
        const plx = BEACH_START_X - 0.65;
        const plz = z + 6.5;
        streetLampPositions.push({ x: plx, z: plz });
        _s.set(1, 1, 1);
        _m.compose(new THREE.Vector3(plx, 0.038, plz), _q, _s);
        poolMats.push(_m.clone());
        _m.compose(new THREE.Vector3(plx, 6.42, plz), _q, _s);
        lampConeMats.push(_m.clone());
      }
    }
  }

  // Emit ALL 570+ city traffic signals in 16 instanced draw calls & all street lamps in 5 instanced draw calls!
  group.add(createInstancedTrafficLights(trafficLightPlacements, nsSignals, ewSignals));
  group.add(createInstancedStreetLamps(streetLampInstPlacements, streetLampBulbMat));

  // Localized glistening puddles directly underneath downtown boulevard street lamps so halos reflect into water pools
  for (const sl of streetLampPositions) {
    if (Math.abs(sl.x) <= 260 && Math.abs(sl.z) <= 260 && rng() > 0.38) {
      pushPuddle(
        sl.x + (rng() - 0.5) * 1.4,
        sl.z + (rng() - 0.5) * 1.4,
        3.8 + rng() * 2.8,
        2.5 + rng() * 1.9,
        rng() * Math.PI,
      );
    }
  }
  addInst(lampPoolGeo, lampPoolMat, poolMats);
  if (lampConeMats.length > 0) {
    const coneInst = new THREE.InstancedMesh(lampConeGeo, lampConeMat, lampConeMats.length);
    for (let i = 0; i < lampConeMats.length; i++) coneInst.setMatrixAt(i, lampConeMats[i]);
    coneInst.instanceMatrix.needsUpdate = true;
    coneInst.renderOrder = 2;
    group.add(coneInst);
  }
  addInst(puddlePlane, puddleRimMat, puddleRimMatrices);
  addInst(puddlePlane, puddleMat, puddleMatrices);

  // Natural curved multi-tier beach sand coconut palm groves spanning the 3,120m golden coastline
  for (let z = -1480; z <= 1480; z += 13) {
    if (Math.abs(z - PIER_Z) < 14 || Math.abs(z - 364) < 12 || Math.abs(z + 364) < 12 || Math.abs(z - 988) < 12 || Math.abs(z + 988) < 12) continue;
    const x1 = BEACH_START_X + 10.8 + rng() * 10.0;
    addPalm(x1, 0.02, z, 9.2 + rng() * 4.6);
    // Multi-tier companion palm clustered beside tall mature beach palm for organic grove silhouettes
    if (rng() > 0.32) {
      addPalm(
        x1 + (rng() - 0.35) * 3.8,
        0.02,
        z + (rng() - 0.5) * 4.2,
        5.8 + rng() * 3.2,
      );
    }
    if (rng() > 0.25) {
      const x2 = BEACH_START_X + 23.0 + rng() * 16.5;
      const z2 = z + 5.0 + (rng() - 0.5) * 3.5;
      if (Math.abs(x2 - (BEACH_START_X + 38)) > 4.2) {
        addPalm(x2, 0.02, z2, 8.0 + rng() * 4.8);
      }
    }
  }

  // Extra grand boulevard palms framing Los Santos Blvd (x=±8.8) & Crosstown Ocean Blvd (z=±8.8)
  for (let p = -1040; p <= 1040; p += 13) {
    if (Math.abs(p % CELL_STRIDE) < 10) continue; // skip intersections
    for (const side of [-8.8, 8.8]) {
      addPalm(side, 0.24, p, 9.4 + rng() * 3.8);
      if (Math.abs(p) <= 440 && rng() > 0.55) {
        addPalm(side + (side > 0 ? 1.15 : -1.15), 0.24, p + 3.4, 6.2 + rng() * 2.8);
      }
      if (p <= 1080) {
        addPalm(p, 0.24, side, 9.0 + rng() * 3.6);
        if (Math.abs(p) <= 440 && rng() > 0.58) {
          addPalm(p + 3.2, 0.24, side + (side > 0 ? 1.1 : -1.1), 6.0 + rng() * 2.8);
        }
      }
    }
  }
  // Lush secondary coastal palm groves along the beachfront road shoulder & dune ridge
  for (let z = -1100; z <= 1100; z += 18) {
    if (Math.abs(z - PIER_Z) < 16 || Math.abs(z - 364) < 12 || Math.abs(z + 364) < 12) continue;
    addPalm(BEACH_START_X - 18.5 + (rng() - 0.5) * 2.5, 0.24, z + (rng() - 0.5) * 5, 8.6 + rng() * 4.8);
    if (rng() > 0.35) {
      addPalm(BEACH_START_X + 15.0 + rng() * 22.0, 0.02, z + (rng() - 0.5) * 9, 7.2 + rng() * 5.4);
    }
  }

  // Render all 700+ coconut palms across streets & coastal promenades with 2-tier spatial-chunked LOD
  const palmLod = createPalmInstancedLodBatches(textures, palmPlacements);
  group.add(palmLod.group);

  // Lush coastal beach zone: dramatically ocean-leaning palms, pleated fan palms, dunes, sea-grapes, Bird-of-Paradise & driftwood
  const beachFoliage = buildCoastalBeachFoliage(textures, BEACH_START_X, PIER_Z, rng);
  group.add(beachFoliage.group);

  // Spatial-chunked instanced foliage helper: partitions ground cover into frustum-culled 220m LOD cells
  const addChunkedFoliage = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    items: Array<{ x: number; z: number; m: THREE.Matrix4; col?: number }>,
    tier: 'micro' | 'mid' | 'tree',
    chunkSize = 220,
    receiveShadow = true,
  ) => {
    if (!items.length) return;
    const buckets = new Map<string, Array<{ x: number; z: number; m: THREE.Matrix4; col?: number }>>();
    for (const it of items) {
      const gx = Math.floor(it.x / chunkSize);
      const gz = Math.floor(it.z / chunkSize);
      const key = `${gx},${gz}`;
      let arr = buckets.get(key);
      if (!arr) {
        arr = [];
        buckets.set(key, arr);
      }
      arr.push(it);
    }
    const tmpCol = new THREE.Color();
    for (const [, list] of buckets) {
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      let sx = 0;
      let sz = 0;
      let hasColor = false;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        inst.setMatrixAt(i, it.m);
        if (it.col !== undefined) {
          tmpCol.setHex(it.col);
          inst.setColorAt(i, tmpCol);
          hasColor = true;
        }
        sx += it.x;
        sz += it.z;
      }
      inst.instanceMatrix.needsUpdate = true;
      if (hasColor && inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.castShadow = false;
      inst.receiveShadow = receiveShadow;
      inst.computeBoundingSphere();
      inst.frustumCulled = true;
      inst.matrixAutoUpdate = false;
      group.add(inst);
      foliageLodChunks.push({
        cx: sx / list.length,
        cz: sz / list.length,
        obj: inst,
        tier,
      });
    }
  };

  const applyFoliageWind = (
    mat: THREE.MeshStandardMaterial,
    swayAmp: number,
    heightScale: number,
    key: string,
    opts?: { backlit?: boolean; gustPhaseScale?: number },
  ) => {
    attachInstancedFoliageWind(mat, swayAmp, heightScale, key, opts);
  };

  // Multi-blade arched tropical grass tuft geometry (7 curved tapered blades with root-to-tip AO vertex colors, 1 draw call!)
  const buildGrassClumpGeo = () => {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const bladeCount = 7;
    const cBase = new THREE.Color(0x163417);
    const cMid = new THREE.Color(0x348436);
    const cTip = new THREE.Color(0x88c84e);
    for (let b = 0; b < bladeCount; b++) {
      const ang = (b / bladeCount) * Math.PI * 2 + b * 0.23;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = -sa;
      const pz = ca;
      const rOff = 0.06 + (b % 3) * 0.08;
      const ox = ca * rOff;
      const oz = sa * rOff;
      const wBase = 0.13 + (b % 2) * 0.03;
      const wMid = 0.085 + (b % 2) * 0.015;
      const hMid = 0.40 + (b % 3) * 0.11;
      const hTop = 0.84 + (b % 4) * 0.16;
      const leanMid = 0.14 + (b % 2) * 0.07;
      const leanTop = 0.36 + (b % 3) * 0.11;

      const bl: [number, number, number] = [ox - px * wBase, 0, oz - pz * wBase];
      const br: [number, number, number] = [ox + px * wBase, 0, oz + pz * wBase];
      const ml: [number, number, number] = [ox - px * wMid + ca * leanMid, hMid, oz - pz * wMid + sa * leanMid];
      const mr: [number, number, number] = [ox + px * wMid + ca * leanMid, hMid, oz + pz * wMid + sa * leanMid];
      const tip: [number, number, number] = [ox + ca * leanTop, hTop, oz + sa * leanTop];

      // Quad base -> mid + triangle mid -> tip
      positions.push(...bl, ...br, ...mr, ...bl, ...mr, ...ml, ...ml, ...mr, ...tip);
      const vCols = [cBase, cBase, cMid, cBase, cMid, cMid, cMid, cMid, cTip];
      for (let v = 0; v < 9; v++) {
        normals.push(ca * 0.32, 0.9, sa * 0.32);
        uvs.push(v % 2, v < 3 ? 0 : v < 6 ? 0.5 : 1);
        colors.push(vCols[v].r, vCols[v].g, vCols[v].b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  };

  const tuftGeo = buildGrassClumpGeo();
  const tuftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.0,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  applyFoliageWind(tuftMat, 0.30, 0.95, 'xb-grass-wind-v3', { backlit: true, gustPhaseScale: 1.18 });

  const tuftSpots: Array<{ x: number; y: number; z: number; s: number; h?: number; col: number }> = [];
  const tuftPalette = [0xffffff, 0xe8f6dc, 0xd8f0c8, 0xf2f0be, 0xc8e8bc, 0xe6f0d0];

  // ALL 17 city & neighborhood parks get lush dense swaying grass carpets!
  const parkCenters = allParkCenters.length
    ? allParkCenters
    : [
        [CELL_STRIDE * 0.5, CELL_STRIDE * -0.5] as [number, number],
        [CELL_STRIDE * -2.5, CELL_STRIDE * -1.5] as [number, number],
        [CELL_STRIDE * 2.5, CELL_STRIDE * 2.5] as [number, number],
        [CELL_STRIDE * -1.5, CELL_STRIDE * 2.5] as [number, number],
      ];
  for (const [pcx, pcz] of parkCenters) {
    for (let ti = 0; ti < 190; ti++) {
      const ang = rng() * Math.PI * 2;
      const rad = 6.2 + rng() * 14.5;
      tuftSpots.push({
        x: pcx + Math.cos(ang) * rad,
        y: 0.25,
        z: pcz + Math.sin(ang) * rad,
        s: 0.86 + rng() * 0.92,
        h: 0.44 + rng() * 0.34,
        col: tuftPalette[Math.floor(rng() * tuftPalette.length)],
      });
    }
  }

  // Lush continuous suburban lawn grass carpets across every yard!
  for (const [scx, scz] of suburbCenters) {
    for (let gi = 0; gi < 26; gi++) {
      const gx = (rng() - 0.5) * (BLOCK_SIZE - 5.2);
      const gz = (rng() - 0.5) * (BLOCK_SIZE - 5.2);
      tuftSpots.push({
        x: scx + gx,
        y: 0.25,
        z: scz + gz,
        s: 0.78 + rng() * 0.75,
        h: 0.42 + rng() * 0.30,
        col: tuftPalette[Math.floor(rng() * tuftPalette.length)],
      });
    }
  }

  // Sidewalk planter, boulevard median & inner-city curb grass beds
  for (const bx of blockIndices) {
    for (const bz of blockIndices) {
      const cx = (bx + 0.5) * CELL_STRIDE;
      const cz = (bz + 0.5) * CELL_STRIDE;
      if (Math.abs(bx) <= 8 && Math.abs(bz) <= 8) {
        for (const sx of [-BLOCK_SIZE / 2 + 2.0, BLOCK_SIZE / 2 - 2.0]) {
          for (const sz of [-8.5, 0, 8.5]) {
            tuftSpots.push({
              x: cx + sx + (rng() - 0.5) * 1.2,
              y: 0.25,
              z: cz + sz + (rng() - 0.5) * 1.5,
              s: 0.72 + rng() * 0.48,
              h: 0.40 + rng() * 0.28,
              col: tuftPalette[Math.floor(rng() * tuftPalette.length)],
            });
          }
        }
      }
    }
  }

  // Full-span boulevard curb grass strips along Los Santos Blvd & Crosstown Ocean Blvd
  for (let p = -680; p <= 680; p += 6.5) {
    if (Math.abs(p % CELL_STRIDE) < 10.5) continue;
    for (const side of [-8.9, 8.9]) {
      tuftSpots.push({
        x: side + (rng() - 0.5) * 0.9,
        y: 0.25,
        z: p + (rng() - 0.5) * 1.2,
        s: 0.65 + rng() * 0.62,
        col: tuftPalette[Math.floor(rng() * tuftPalette.length)],
      });
      tuftSpots.push({
        x: p + (rng() - 0.5) * 1.2,
        y: 0.25,
        z: side + (rng() - 0.5) * 0.9,
        s: 0.65 + rng() * 0.62,
        col: tuftPalette[Math.floor(rng() * tuftPalette.length)],
      });
    }
  }

  // Dense coastal dune grass, sea oats & promenade planter tufts across the 2,288m beachfront
  for (let ti = 0; ti < 2450; ti++) {
    const z = -1120 + rng() * 2240;
    if (Math.abs(z - PIER_Z) < 11 || Math.abs(z - 364) < 9 || Math.abs(z + 364) < 9) continue;
    const onPromenade = ti < 380;
    tuftSpots.push({
      x: onPromenade ? BEACH_START_X - 1.2 + (rng() > 0.5 ? 7.0 : 0) + (rng() - 0.5) * 1.2 : BEACH_START_X + 8.5 + rng() * 38,
      y: onPromenade ? 0.44 : 0.02,
      z,
      s: onPromenade ? 0.72 + rng() * 0.52 : 0.85 + rng() * 1.32,
      col: tuftPalette[Math.floor(rng() * tuftPalette.length)],
    });
  }

  if (tuftSpots.length) {
    const tuftItems = tuftSpots.map((sp) => {
      const tq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
      _s.set(sp.s, sp.h ?? sp.s * (0.72 + rng() * 0.44), sp.s);
      _m.compose(new THREE.Vector3(sp.x, sp.y, sp.z), tq, _s);
      return { x: sp.x, z: sp.z, m: _m.clone(), col: sp.col };
    });
    addChunkedFoliage(tuftGeo, tuftMat, tuftItems, 'micro', 200, true);
  }

  // Sculpted tropical wildflower clusters woven across all parks, lawns, boulevards & coastal promenade (1 draw call!)
  const buildWildflowerGeo = () => {
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const petals = 5;
    for (let f = 0; f < 3; f++) {
      const fx = Math.cos(f * 2.1) * 0.24;
      const fz = Math.sin(f * 2.1) * 0.24;
      const fy = 0.26 + f * 0.08;
      // Stem
      pos.push(fx - 0.025, 0, fz, fx + 0.025, 0, fz, fx, fy, fz);
      for (let i = 0; i < 3; i++) {
        norm.push(0, 0.85, 0.45);
        uv.push(0.5, i === 2 ? 1 : 0);
      }
      // 5 splayed flower petals
      for (let p = 0; p < petals; p++) {
        const a = (p / petals) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = -sa;
        const pz = ca;
        const rad = 0.14 + (f % 2) * 0.04;
        pos.push(
          fx, fy, fz,
          fx + ca * rad * 0.65 - px * 0.06, fy + 0.04, fz + sa * rad * 0.65 - pz * 0.06,
          fx + ca * rad, fy + 0.015, fz + sa * rad,
          fx, fy, fz,
          fx + ca * rad, fy + 0.015, fz + sa * rad,
          fx + ca * rad * 0.65 + px * 0.06, fy + 0.04, fz + sa * rad * 0.65 + pz * 0.06,
        );
        for (let i = 0; i < 6; i++) {
          norm.push(ca * 0.25, 0.94, sa * 0.25);
          uv.push(0.5, 0.8);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  };
  const flowerGeo = buildWildflowerGeo();
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  applyFoliageWind(flowerMat, 0.22, 0.95, 'xb-flower-wind-v1', { backlit: true, gustPhaseScale: 1.2 });
  const flowerPalette = [0xff5b77, 0xffc83b, 0xee4eb8, 0xffffff, 0xff7b39, 0xa87cff];
  const flowerSpots: Array<{ x: number; y: number; z: number; s: number; col: number }> = [];
  for (const [pcx, pcz] of parkCenters) {
    for (let fi = 0; fi < 52; fi++) {
      const ang = rng() * Math.PI * 2;
      const rad = 7.0 + rng() * 12.8;
      flowerSpots.push({
        x: pcx + Math.cos(ang) * rad,
        y: 0.27,
        z: pcz + Math.sin(ang) * rad,
        s: 0.82 + rng() * 0.85,
        col: flowerPalette[Math.floor(rng() * flowerPalette.length)],
      });
    }
  }
  for (const [scx, scz] of suburbCenters) {
    for (let fi = 0; fi < 9; fi++) {
      flowerSpots.push({
        x: scx + (rng() - 0.5) * (BLOCK_SIZE - 8.5),
        y: 0.27,
        z: scz + (rng() - 0.5) * (BLOCK_SIZE - 8.5),
        s: 0.78 + rng() * 0.68,
        col: flowerPalette[Math.floor(rng() * flowerPalette.length)],
      });
    }
  }
  for (let p = -640; p <= 640; p += 14) {
    if (Math.abs(p % CELL_STRIDE) < 10.5) continue;
    for (const side of [-8.8, 8.8]) {
      flowerSpots.push({
        x: side + (rng() - 0.5) * 0.8,
        y: 0.26,
        z: p + (rng() - 0.5) * 1.4,
        s: 0.75 + rng() * 0.55,
        col: flowerPalette[Math.floor(rng() * flowerPalette.length)],
      });
    }
  }
  for (let z = -1080; z <= 1080; z += 16) {
    if (Math.abs(z - PIER_Z) < 12 || Math.abs(z - 364) < 10 || Math.abs(z + 364) < 10) continue;
    flowerSpots.push({
      x: BEACH_START_X - 1.2 + (rng() - 0.5) * 0.9,
      y: 0.44,
      z: z + (rng() - 0.5) * 1.8,
      s: 0.72 + rng() * 0.48,
      col: flowerPalette[Math.floor(rng() * flowerPalette.length)],
    });
  }
  if (flowerSpots.length) {
    const flowerItems = flowerSpots.map((sp) => {
      const fq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
      _s.set(sp.s, sp.s * (0.85 + rng() * 0.45), sp.s);
      _m.compose(new THREE.Vector3(sp.x, sp.y, sp.z), fq, _s);
      return { x: sp.x, z: sp.z, m: _m.clone(), col: sp.col };
    });
    addChunkedFoliage(flowerGeo, flowerMat, flowerItems, 'micro', 200, false);
  }

  // Broadleaf tropical shade trees (royal poinciana / banyan / coastal oak) filling parks & neighborhoods (2 draw calls total!)
  const shadeTrunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 4.6, 8);
  shadeTrunkGeo.translate(0, 2.3, 0);
  const shadeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.92, metalness: 0.0 });
  const buildShadeCrownGeo = () => {
    const lobes: Array<[number, number, number, number]> = [
      [0, 5.2, 0, 2.75],
      [1.85, 4.6, 0.95, 2.05],
      [-1.75, 4.7, -0.9, 2.1],
      [0.85, 4.5, -1.8, 1.95],
      [-0.95, 4.6, 1.75, 1.9],
      [0, 6.25, 0.25, 1.85],
    ];
    const pos: number[] = [];
    const norm: number[] = [];
    const col: number[] = [];
    const tmpGeo = new THREE.IcosahedronGeometry(1, 1);
    const nonIdx = tmpGeo.toNonIndexed();
    const gp = nonIdx.attributes.position;
    const gn = nonIdx.attributes.normal;
    const cLow = new THREE.Color(0x184222);
    const cHigh = new THREE.Color(0x4c9e3e);
    const cTmp = new THREE.Color();
    for (const [lx, ly, lz, lr] of lobes) {
      for (let i = 0; i < gp.count; i++) {
        const vx = gp.getX(i);
        const vy = gp.getY(i);
        const vz = gp.getZ(i);
        const bump = 1 + Math.sin(vx * 5.2 + ly) * 0.08 + Math.cos(vz * 4.7 + lx) * 0.08;
        const wx = lx + vx * lr * bump;
        const wy = ly + vy * lr * 0.68 * bump;
        const wz = lz + vz * lr * bump;
        pos.push(wx, wy, wz);
        norm.push(gn.getX(i), gn.getY(i), gn.getZ(i));
        const hT = Math.max(0, Math.min(1, (wy - 3.2) / 4.2));
        cTmp.copy(cLow).lerp(cHigh, hT);
        col.push(cTmp.r, cTmp.g, cTmp.b);
      }
    }
    tmpGeo.dispose();
    nonIdx.dispose();
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
  };
  const shadeCrownGeo = buildShadeCrownGeo();
  const shadeCrownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.02,
    vertexColors: true,
  });
  applyFoliageWind(shadeCrownMat, 0.14, 0.25, 'xb-canopy-wind-v1', { backlit: true, gustPhaseScale: 0.65 });
  const shadeTreeSpots: Array<{ x: number; y: number; z: number; s: number; col: number }> = [];
  const canopyTints = [0xffffff, 0xe8f6dc, 0xd4ebc8, 0xf2f0cf, 0xf08c62]; // last tint adds occasional royal poinciana bloom!
  for (const [pcx, pcz] of parkCenters) {
    for (let ti = 0; ti < 5; ti++) {
      const ang = (ti / 5) * Math.PI * 2 + rng() * 0.5;
      const rad = 9.5 + rng() * 5.2;
      shadeTreeSpots.push({
        x: pcx + Math.cos(ang) * rad,
        y: 0.24,
        z: pcz + Math.sin(ang) * rad,
        s: 0.85 + rng() * 0.52,
        col: canopyTints[rng() < 0.18 ? 4 : Math.floor(rng() * 4)],
      });
    }
  }
  for (const [scx, scz] of suburbCenters) {
    if (rng() > 0.35) {
      shadeTreeSpots.push({
        x: scx + (rng() > 0.5 ? 11.2 : -11.2),
        y: 0.24,
        z: scz + (rng() - 0.5) * 8.0,
        s: 0.78 + rng() * 0.38,
        col: canopyTints[rng() < 0.16 ? 4 : Math.floor(rng() * 4)],
      });
    }
  }
  for (let z = -980; z <= 980; z += 64) {
    if (Math.abs(z - PIER_Z) < 18 || Math.abs(z - 364) < 14 || Math.abs(z + 364) < 14) continue;
    shadeTreeSpots.push({
      x: BEACH_START_X - 18.8 + (rng() - 0.5) * 1.2,
      y: 0.24,
      z: z + (rng() - 0.5) * 8.0,
      s: 0.82 + rng() * 0.35,
      col: canopyTints[rng() < 0.2 ? 4 : Math.floor(rng() * 4)],
    });
  }
  if (shadeTreeSpots.length) {
    const trunkItems: Array<{ x: number; z: number; m: THREE.Matrix4 }> = [];
    const crownItems: Array<{ x: number; z: number; m: THREE.Matrix4; col: number }> = [];
    shadeTreeSpots.forEach((sp) => {
      const tq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
      _s.set(sp.s, sp.s * (0.9 + rng() * 0.25), sp.s);
      _m.compose(new THREE.Vector3(sp.x, sp.y, sp.z), tq, _s);
      const matCopy = _m.clone();
      trunkItems.push({ x: sp.x, z: sp.z, m: matCopy });
      crownItems.push({ x: sp.x, z: sp.z, m: matCopy, col: sp.col });
    });
    addChunkedFoliage(shadeTrunkGeo, shadeTrunkMat, trunkItems, 'tree', 240, true);
    addChunkedFoliage(shadeCrownGeo, shadeCrownMat, crownItems, 'tree', 240, true);
  }

  // Colorful striped coastal beach umbrellas along the sandy Ocean Beach (chunked & LOD-culled!)
  const umbPoleGeo = new THREE.CylinderGeometry(0.045, 0.055, 2.45, 6);
  umbPoleGeo.translate(0, 1.22, 0);
  const umbPoleMat = new THREE.MeshStandardMaterial({ color: 0xe6d8c0, roughness: 0.72, metalness: 0.2 });
  const umbTopGeo = new THREE.ConeGeometry(1.75, 0.65, 10, 1, true);
  umbTopGeo.translate(0, 2.38, 0);
  const umbTopMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const umbPalette = [0xff5252, 0x26c6da, 0xffca3a, 0xff7043, 0x42a5f5, 0xec407a, 0xffffff];
  const umbSpots: Array<{ x: number; z: number; tilt: number; yaw: number; col: number }> = [];
  for (let z = -1040; z <= 1040; z += 19) {
    if (Math.abs(z - PIER_Z) < 26 || Math.abs(z - 364) < 22 || Math.abs(z + 364) < 22) continue;
    umbSpots.push({
      x: BEACH_START_X + 26 + rng() * 24,
      z: z + (rng() - 0.5) * 6.5,
      tilt: (rng() - 0.5) * 0.26,
      yaw: rng() * Math.PI * 2,
      col: umbPalette[Math.floor(rng() * umbPalette.length)],
    });
  }
  if (umbSpots.length) {
    const poleItems: Array<{ x: number; z: number; m: THREE.Matrix4 }> = [];
    const topItems: Array<{ x: number; z: number; m: THREE.Matrix4; col: number }> = [];
    const loungerItems: Array<{ x: number; z: number; m: THREE.Matrix4 }> = [];
    const tiltEul = new THREE.Euler();
    const lq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI * 0.5);
    umbSpots.forEach((sp) => {
      tiltEul.set(sp.tilt * 0.5, sp.yaw, sp.tilt);
      const uq = new THREE.Quaternion().setFromEuler(tiltEul);
      _s.set(1, 1, 1);
      _m.compose(new THREE.Vector3(sp.x, 0.02, sp.z), uq, _s);
      const um = _m.clone();
      poleItems.push({ x: sp.x, z: sp.z, m: um });
      topItems.push({ x: sp.x, z: sp.z, m: um, col: sp.col });
      _m.compose(new THREE.Vector3(sp.x + 1.35, 0.02, sp.z + 0.2), lq, _s);
      loungerItems.push({ x: sp.x + 1.35, z: sp.z + 0.2, m: _m.clone() });
    });
    const loungerGeo = new THREE.BoxGeometry(0.78, 0.22, 1.95);
    loungerGeo.translate(0, 0.14, 0);
    const loungerMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.78, metalness: 0.02 });
    addChunkedFoliage(umbPoleGeo, umbPoleMat, poleItems, 'mid', 240, false);
    addChunkedFoliage(umbTopGeo, umbTopMat, topItems, 'mid', 240, true);
    addChunkedFoliage(loungerGeo, loungerMat, loungerItems, 'micro', 240, true);
  }

  // Wind-reactive sculpted multi-lobe broadleaf coastal shrubs lining sidewalks, parks & beaches (1 draw call)
  const shrubGeo = buildCoastalShrubGeo();
  const shrubMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.66,
    metalness: 0.02,
    vertexColors: true,
  });
  applyFoliageWind(shrubMat, 0.16, 0.95, 'xb-shrub-wind-v2', { backlit: true, gustPhaseScale: 0.85 });
  const shrubPalette = [0x1f6e3c, 0x2c8544, 0x3a9648, 0x255e36, 0x4ca346];
  const shrubSpots: Array<{ x: number; y: number; z: number; s: number; col: number }> = [];
  for (const [pcx, pcz] of parkCenters) {
    for (let si = 0; si < 22; si++) {
      const ang = (si / 22) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const rad = 11.2 + rng() * 4.5;
      shrubSpots.push({
        x: pcx + Math.cos(ang) * rad,
        y: 0.24,
        z: pcz + Math.sin(ang) * rad,
        s: 0.85 + rng() * 0.65,
        col: shrubPalette[Math.floor(rng() * shrubPalette.length)],
      });
    }
  }
  // Full-span boulevard flowering shrubs & hedges along Los Santos Blvd (x=±8.8) & Crosstown Ocean Blvd (z=±8.8)
  for (let p = -660; p <= 660; p += 16) {
    if (Math.abs(p % CELL_STRIDE) < 10.5) continue;
    for (const side of [-8.8, 8.8]) {
      shrubSpots.push({
        x: side + (side > 0 ? 0.45 : -0.45),
        y: 0.24,
        z: p + 1.8,
        s: 0.72 + rng() * 0.48,
        col: shrubPalette[Math.floor(rng() * shrubPalette.length)],
      });
      shrubSpots.push({
        x: p + 1.6,
        y: 0.24,
        z: side + (side > 0 ? 0.45 : -0.45),
        s: 0.72 + rng() * 0.48,
        col: shrubPalette[Math.floor(rng() * shrubPalette.length)],
      });
    }
  }
  // Ocean Drive beachfront sidewalk shrub borders
  for (let z = -980; z <= 980; z += 18) {
    if (Math.abs(z - PIER_Z) < 12 || Math.abs(z - 364) < 10 || Math.abs(z + 364) < 10) continue;
    shrubSpots.push({
      x: BEACH_START_X - 18.6 + (rng() - 0.5) * 0.8,
      y: 0.24,
      z: z + 2.4,
      s: 0.78 + rng() * 0.45,
      col: shrubPalette[Math.floor(rng() * shrubPalette.length)],
    });
  }
  // Lush coastal dune shrubs spanning the 2,288m beachfront
  for (let si = 0; si < 640; si++) {
    const z = -1120 + rng() * 2240;
    if (Math.abs(z - PIER_Z) < 12 || Math.abs(z - 364) < 10 || Math.abs(z + 364) < 10) continue;
    shrubSpots.push({
      x: BEACH_START_X + 8.4 + rng() * 26,
      y: 0.02,
      z,
      s: 0.90 + rng() * 0.88,
      col: shrubPalette[Math.floor(rng() * shrubPalette.length)],
    });
  }
  if (shrubSpots.length) {
    const blossomGeo = buildBlossomAccentGeo();
    const blossomMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    applyFoliageWind(blossomMat, 0.14, 0.85, 'xb-blossom-wind-v1');
    const blossomPalette = [0xff5e78, 0xf048b8, 0xffbc32, 0xff4a3d, 0xff82a8];
    const shrubItems: Array<{ x: number; z: number; m: THREE.Matrix4; col: number }> = [];
    const blossomItems: Array<{ x: number; z: number; m: THREE.Matrix4; col: number }> = [];

    shrubSpots.forEach((sp) => {
      const sq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
      _s.set(sp.s, sp.s * (0.85 + rng() * 0.35), sp.s);
      _m.compose(new THREE.Vector3(sp.x, sp.y, sp.z), sq, _s);
      const mc = _m.clone();
      shrubItems.push({ x: sp.x, z: sp.z, m: mc, col: sp.col });
      if (rng() < 0.76) {
        blossomItems.push({ x: sp.x, z: sp.z, m: mc, col: blossomPalette[Math.floor(rng() * blossomPalette.length)] });
      }
    });
    addChunkedFoliage(shrubGeo, shrubMat, shrubItems, 'mid', 220, true);
    addChunkedFoliage(blossomGeo, blossomMat, blossomItems, 'micro', 220, false);
  }

  // Lush wind-swaying tropical ferns / monstera rosettes tucked under palms, boardwalk & parks (1 draw call)
  const fernGeo = buildTropicalFernGeo(10);
  const fernMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  applyFoliageWind(fernMat, 0.24, 0.9, 'xb-fern-wind-v2', { backlit: true });
  const fernPalette = [0x1e7d3b, 0x2b9944, 0x3cb34e, 0x186332, 0x52bd54];
  const fernSpots: Array<{ x: number; y: number; z: number; s: number; col: number }> = [];
  // Coastal promenade & beach dune fern beds flanking palm colonnade
  for (let z = -1100; z <= 1100; z += 18) {
    if (Math.abs(z - PIER_Z) < 12 || Math.abs(z - 364) < 10 || Math.abs(z + 364) < 10) continue;
    fernSpots.push({
      x: BEACH_START_X - 1.2 + (rng() - 0.5) * 1.1,
      y: 0.43,
      z: z + (rng() - 0.5) * 1.6,
      s: 0.72 + rng() * 0.48,
      col: fernPalette[Math.floor(rng() * fernPalette.length)],
    });
    fernSpots.push({
      x: BEACH_START_X + 9.2 + rng() * 14,
      y: 0.03,
      z: z + (rng() - 0.5) * 6,
      s: 0.9 + rng() * 0.72,
      col: fernPalette[Math.floor(rng() * fernPalette.length)],
    });
  }
  // Full-span boulevard lush ferns framing Los Santos Blvd & Crosstown Ocean Blvd palm planters
  for (let p = -640; p <= 640; p += 13) {
    if (Math.abs(p % CELL_STRIDE) < 10) continue;
    for (const side of [-8.8, 8.8]) {
      fernSpots.push({
        x: side + (rng() - 0.5) * 0.9,
        y: 0.25,
        z: p + (rng() - 0.5) * 1.2,
        s: 0.72 + rng() * 0.48,
        col: fernPalette[Math.floor(rng() * fernPalette.length)],
      });
      fernSpots.push({
        x: p + (rng() - 0.5) * 1.2,
        y: 0.25,
        z: side + (rng() - 0.5) * 0.9,
        s: 0.72 + rng() * 0.46,
        col: fernPalette[Math.floor(rng() * fernPalette.length)],
      });
    }
  }
  // Park fern understory
  for (const [pcx, pcz] of parkCenters) {
    for (let fi = 0; fi < 28; fi++) {
      const ang = rng() * Math.PI * 2;
      const rad = 7.2 + rng() * 8.5;
      fernSpots.push({
        x: pcx + Math.cos(ang) * rad,
        y: 0.26,
        z: pcz + Math.sin(ang) * rad,
        s: 0.8 + rng() * 0.65,
        col: fernPalette[Math.floor(rng() * fernPalette.length)],
      });
    }
  }
  if (fernSpots.length) {
    const fernItems = fernSpots.map((sp) => {
      const fq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
      _s.set(sp.s, sp.s * (0.85 + rng() * 0.35), sp.s);
      _m.compose(new THREE.Vector3(sp.x, sp.y, sp.z), fq, _s);
      return { x: sp.x, z: sp.z, m: _m.clone(), col: sp.col };
    });
    addChunkedFoliage(fernGeo, fernMat, fernItems, 'micro', 220, true);
  }

  // Tall golden-tipped coastal Sea Oats / dune reeds swaying briskly in ocean breeze (1 draw call!)
  const seaOatGeo = buildSeaOatsGeo(9);
  const seaOatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.02,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  applyFoliageWind(seaOatMat, 0.44, 1.35, 'xb-seaoat-wind-v2', { backlit: true, gustPhaseScale: 1.35 });
  const seaOatSpots: Array<{ x: number; y: number; z: number; s: number; col: number }> = [];
  const seaOatTints = [0xffffff, 0xf8eed0, 0xeef5d8, 0xf5e6be];
  for (let i = 0; i < 1280; i++) {
    const z = -1120 + rng() * 2240;
    if (Math.abs(z - PIER_Z) < 12 || Math.abs(z - 364) < 10 || Math.abs(z + 364) < 10) continue;
    const band = rng();
    const x = band < 0.14
      ? BEACH_START_X + 7.6 + rng() * 1.8
      : BEACH_START_X + 9.2 + rng() * 44.0;
    if (Math.abs(x - (BEACH_START_X + 38)) < 4.5) continue; // keep lifeguard towers clear
    seaOatSpots.push({
      x,
      y: 0.01,
      z,
      s: 0.85 + rng() * 0.72,
      col: seaOatTints[Math.floor(rng() * seaOatTints.length)],
    });
  }
  if (seaOatSpots.length) {
    const seaOatItems = seaOatSpots.map((sp) => {
      const oq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
      _s.set(sp.s, sp.s * (0.85 + rng() * 0.45), sp.s);
      _m.compose(new THREE.Vector3(sp.x, sp.y, sp.z), oq, _s);
      return { x: sp.x, z: sp.z, m: _m.clone(), col: sp.col };
    });
    addChunkedFoliage(seaOatGeo, seaOatMat, seaOatItems, 'micro', 220, true);
  }

  // Broadleaf dwarf fan-palm / banana-leaf tropical rosettes framing boardwalks & boulevard sidewalks (1 draw call!)
  const broadleafGeo = buildCoastalBroadleafGeo(7);
  const broadleafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.04,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  applyFoliageWind(broadleafMat, 0.30, 1.35, 'xb-broadleaf-wind-v2', { backlit: true });
  const broadleafTints = [0xffffff, 0xe8f8e4, 0xd8f0dc, 0xf2f7dc];
  const broadleafSpots: Array<{ x: number; y: number; z: number; s: number; col: number }> = [];
  // Ocean Drive boardwalk planters & beach dune edge
  for (let z = -1080; z <= 1080; z += 18) {
    if (Math.abs(z - PIER_Z) < 12 || Math.abs(z - 364) < 10 || Math.abs(z + 364) < 10) continue;
    broadleafSpots.push({
      x: BEACH_START_X - 1.2 + (rng() - 0.5) * 0.7,
      y: 0.42,
      z: z + 0.9,
      s: 0.68 + rng() * 0.34,
      col: broadleafTints[Math.floor(rng() * broadleafTints.length)],
    });
    if (rng() > 0.25) {
      broadleafSpots.push({
        x: BEACH_START_X + 8.8 + rng() * 11.5,
        y: 0.02,
        z: z + (rng() - 0.5) * 5.0,
        s: 0.85 + rng() * 0.62,
        col: broadleafTints[Math.floor(rng() * broadleafTints.length)],
      });
    }
    if (rng() > 0.45) {
      broadleafSpots.push({
        x: BEACH_START_X - 18.6 + (rng() - 0.5) * 0.9,
        y: 0.24,
        z: z - 2.6,
        s: 0.72 + rng() * 0.36,
        col: broadleafTints[Math.floor(rng() * broadleafTints.length)],
      });
    }
  }
  // Grand boulevard sidewalks framing palm bases
  for (let p = -560; p <= 560; p += 26) {
    if (Math.abs(p % CELL_STRIDE) < 11) continue;
    for (const side of [-8.8, 8.8]) {
      broadleafSpots.push({
        x: side + (side > 0 ? 0.55 : -0.55),
        y: 0.24,
        z: p - 2.2,
        s: 0.66 + rng() * 0.32,
        col: broadleafTints[Math.floor(rng() * broadleafTints.length)],
      });
      broadleafSpots.push({
        x: p - 2.2,
        y: 0.24,
        z: side + (side > 0 ? 0.55 : -0.55),
        s: 0.66 + rng() * 0.32,
        col: broadleafTints[Math.floor(rng() * broadleafTints.length)],
      });
    }
  }
  if (broadleafSpots.length) {
    const broadleafItems = broadleafSpots.map((sp) => {
      const bq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
      _s.set(sp.s, sp.s * (0.85 + rng() * 0.35), sp.s);
      _m.compose(new THREE.Vector3(sp.x, sp.y, sp.z), bq, _s);
      return { x: sp.x, z: sp.z, m: _m.clone(), col: sp.col };
    });
    addChunkedFoliage(broadleafGeo, broadleafMat, broadleafItems, 'mid', 220, true);
  }

  function addSuburbanVilla(x: number, z: number, w: number, d: number, h: number) {
    const wall = stuccoMats[Math.floor(rng() * stuccoMats.length)];
    const rMat = villaRoofMats[Math.floor(rng() * villaRoofMats.length)];
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall);
    body.position.set(x, 0.24 + h / 2, z);
    body.castShadow = false;
    body.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.8, 4), rMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(x, 0.24 + h + 1.4, z);
    roof.castShadow = false;
    const detailGroup = new THREE.Group();
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 1.35, d + 0.12), shopGlowMat);
    win.position.set(x, 0.24 + h * 0.52, z);
    detailGroup.add(win);
    group.add(body, roof, detailGroup);
    buildingLodEntries.push({ x, z, detailGroup, shadowMeshes: [body] });
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    buildingFootprints.push({ x, z, w, d });
  }

  function addIndustrialYard(cx: number, cz: number) {
    // Big steel warehouse on one side
    const ww = 16;
    const wd = 28;
    const wh = 9.5 + rng() * 4;
    const whMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), warehouseMat);
    whMesh.position.set(cx - 7, 0.24 + wh / 2, cz);
    whMesh.castShadow = false;
    whMesh.receiveShadow = true;
    group.add(whMesh);
    colliders.push({ minX: cx - 7 - ww / 2, maxX: cx - 7 + ww / 2, minZ: cz - wd / 2, maxZ: cz + wd / 2 });
    buildingFootprints.push({ x: cx - 7, z: cz, w: ww, d: wd });

    // Colorful stacked shipping containers on the loading apron (LOD-culled beyond mid distance)
    const detailGroup = new THREE.Group();
    for (let s = 0; s < 3; s++) {
      const cMat = containerMats[Math.floor(rng() * containerMats.length)];
      const stackH = 1 + Math.floor(rng() * 2);
      for (let tier = 0; tier < stackH; tier++) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.7, 7.2), cMat);
        box.position.set(cx + 9.5, 0.24 + 1.35 + tier * 2.75, cz - 9 + s * 9);
        box.castShadow = false;
        detailGroup.add(box);
      }
      colliders.push({ minX: cx + 7.9, maxX: cx + 11.1, minZ: cz - 12.6 + s * 9, maxZ: cz - 5.4 + s * 9 });
    }
    group.add(detailGroup);
    buildingLodEntries.push({ x: cx, z: cz, detailGroup, shadowMeshes: [whMesh] });
  }

  function addDetailedBuilding(x: number, z: number, w: number, d: number, h: number, isCore: boolean) {
    const setIdx = Math.floor(rng() * textures.facades.length);
    const repX = Math.max(1, Math.round(w / 14));
    const repY = Math.max(1, Math.round(h / 18));
    const sideMat = getFacadeMat(setIdx, repX, repY);

    // Contact AO footprint skirt
    const aoScale = new THREE.Vector3(w + 2.8, 1, d + 2.8);
    _m.compose(new THREE.Vector3(x, 0.255, z), _q, aoScale);
    aoSkirtMats.push(_m.clone());

    const groundBaseH = 4.2;
    const upperH = h - groundBaseH;
    const shadowMeshes: THREE.Mesh[] = [];
    const detailGroup = new THREE.Group();

    const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, groundBaseH, d + 0.14), baseBlockMat);
    baseBlock.position.set(x, 0.24 + groundBaseH / 2, z);
    baseBlock.castShadow = false;
    baseBlock.receiveShadow = true;
    group.add(baseBlock);
    if (isCore) shadowMeshes.push(baseBlock);

    for (const sz of [-d / 2 - 0.08, d / 2 + 0.08]) {
      const shopWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 2.85, 0.08), shopGlowMat);
      shopWin.position.set(x, 0.24 + 1.8, z + sz);
      detailGroup.add(shopWin);
      // Ground-floor architectural stone pilasters giving deep street-level facade relief
      for (const px of [-w * 0.43, 0, w * 0.43]) {
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.46, groundBaseH, 0.36), curbMat);
        pilaster.position.set(x + px, 0.24 + groundBaseH / 2, z + sz + Math.sign(sz) * 0.04);
        detailGroup.add(pilaster);
      }
    }

    const awMat = awningMats[Math.floor(rng() * awningMats.length)];
    for (const sz of [-d / 2 - 0.65, d / 2 + 0.65]) {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.26, 1.38), awMat);
      awning.position.set(x, 0.24 + groundBaseH - 0.2, z + sz);
      awning.rotation.x = sz > 0 ? 0.24 : -0.24;
      detailGroup.add(awning);
    }

    const mats = [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat];
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, d), mats);
    upper.position.set(x, 0.24 + groundBaseH + upperH / 2, z);
    upper.castShadow = false;
    upper.receiveShadow = true;
    group.add(upper);
    shadowMeshes.push(upper);

    // Twin stepped architectural setback crown for towering skyscrapers!
    const tierH = h > 36 ? 9.5 + (h % 5) : 0;
    const crownH = h > 68 ? 12.5 + (h % 6) : 0;
    const topY = h + tierH + crownH;
    if (tierH > 0) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, tierH, d * 0.74), mats);
      tier.position.set(x, 0.24 + h + tierH / 2, z);
      tier.castShadow = false;
      tier.receiveShadow = true;
      group.add(tier);
      const tierCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.65, d * 0.78), roofMat);
      tierCap.position.set(x, 0.24 + h + tierH + 0.3, z);
      detailGroup.add(tierCap);
    }
    if (crownH > 0) {
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, crownH, d * 0.48), mats);
      crown.position.set(x, 0.24 + h + tierH + crownH / 2, z);
      group.add(crown);
    }

    const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.65, 0.55, d + 0.65), curbMat);
    belt.position.set(x, 0.24 + groundBaseH + 0.2, z);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 1.0, d + 0.7), roofMat);
    parapet.position.set(x, 0.24 + h + 0.45, z);
    detailGroup.add(belt, parapet);

    if (h > 46 && crownH === 0 && rng() > 0.45) {
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(w, d) * 0.52, Math.min(w, d) * 0.52).rotateX(-Math.PI / 2),
        helipadMat,
      );
      pad.position.set(x, 0.24 + topY + 0.68, z);
      detailGroup.add(pad);
    } else {
      const roofScale = tierH > 0 ? 0.55 : 1;
      const mech = new THREE.Mesh(new THREE.BoxGeometry(w * 0.32 * roofScale, 2.8, d * 0.3 * roofScale), acMat);
      mech.position.set(x - w * 0.14 * roofScale, 0.24 + topY + 1.4, z + d * 0.12 * roofScale);
      detailGroup.add(mech);
    }

    if (h > 42) {
      const spireH = h > 95 ? 21.0 : 12.5;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.32, spireH, 5), acMat);
      spire.position.set(x + w * 0.14, 0.24 + topY + spireH / 2, z - d * 0.14);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 6, 5), skyBeaconMat);
      beacon.position.set(x + w * 0.14, 0.24 + topY + spireH, z - d * 0.14);
      detailGroup.add(spire, beacon);
    }

    if (rng() > 0.24) {
      const nm = neonMats[Math.floor(rng() * neonMats.length)];
      const sign = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.44, 0.28), nm);
      sign.position.set(x, 0.24 + h - 0.9, z + d / 2 + 0.24);
      detailGroup.add(sign);
      if (isCore || h > 26) {
        const backSign = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.34, 0.26), nm);
        backSign.position.set(x, 0.24 + h - 0.9, z - d / 2 - 0.24);
        const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, d * 0.78), nm);
        sideStrip.position.set(x + w / 2 + 0.18, 0.24 + h + 0.95, z);
        const sideStrip2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, d * 0.78), nm);
        sideStrip2.position.set(x - w / 2 - 0.18, 0.24 + h + 0.95, z);
        detailGroup.add(backSign, sideStrip, sideStrip2);
      }
    }

    // Horizontal illuminated neon business marquee above ground storefront
    if (isCore || rng() > 0.42) {
      const hm = neonHorizSignMats[Math.floor(rng() * neonHorizSignMats.length)];
      const marquee = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(w * 0.78, 9.6), 2.35, 0.24),
        [baseBlockMat, baseBlockMat, baseBlockMat, baseBlockMat, hm, hm],
      );
      marquee.position.set(x, 0.24 + groundBaseH + 1.45, z + d / 2 + 0.22);
      detailGroup.add(marquee);
    }

    // Vertical illuminated neon blade sign projecting off street-facing corners in downtown & midtown
    if (isCore || (h > 22 && rng() > 0.45)) {
      const vm = neonVertSignMats[Math.floor(rng() * neonVertSignMats.length)];
      const sideSign = x >= 0 ? -1 : 1;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 6.4, 2.1),
        [vm, vm, baseBlockMat, baseBlockMat, baseBlockMat, baseBlockMat],
      );
      blade.position.set(x + sideSign * (w / 2 + 1.05), 0.24 + groundBaseH + 6.2, z + d * 0.22);
      const bracket1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.16), gMetal);
      bracket1.position.set(x + sideSign * (w / 2 + 0.45), 0.24 + groundBaseH + 8.6, z + d * 0.22);
      const bracket2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.16), gMetal);
      bracket2.position.set(x + sideSign * (w / 2 + 0.45), 0.24 + groundBaseH + 3.8, z + d * 0.22);
      detailGroup.add(blade, bracket1, bracket2);
    }

    if (isCore && w > 22 && rng() > 0.58) {
      const bm = billboardMats[Math.floor(rng() * billboardMats.length)];
      const bb = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.9, 0.28), bm);
      bb.position.set(x, 0.24 + 9.2, z + d / 2 + 0.35);
      detailGroup.add(bb);
    }

    group.add(detailGroup);
    buildingLodEntries.push({ x, z, detailGroup, shadowMeshes });
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    buildingFootprints.push({ x, z, w, d, h });
  }

  // Freeze static world matrices once so Three.js skips thousands of per-frame matrix updates
  const dynamicRoots = new Set<THREE.Object3D>([ferrisWheel, waterMesh, foamMesh, skyMesh]);
  const freezeStatic = (obj: THREE.Object3D) => {
    if (dynamicRoots.has(obj)) return;
    obj.updateMatrix();
    if (obj !== group) {
      obj.matrixAutoUpdate = false;
    }
    for (let i = 0; i < obj.children.length; i++) {
      freezeStatic(obj.children[i]);
    }
  };
  freezeStatic(group);

  // Unified distance-based LOD controller for buildings, dynamic shadows, palms, coastal flora & ground foliage
  const updateLod = (px: number, pz: number, perfMode: 'eco' | 'balanced' | 'high') => {
    const bldDetailDist = perfMode === 'eco' ? 145 : perfMode === 'balanced' ? 215 : 320;
    const bldDetailDistSq = bldDetailDist * bldDetailDist;
    const allowShadows = perfMode !== 'eco';
    const bldShadowDist = perfMode === 'high' ? 68 : 48;
    const bldShadowDistSq = bldShadowDist * bldShadowDist;

    for (let i = 0; i < buildingLodEntries.length; i++) {
      const entry = buildingLodEntries[i];
      const dx = entry.x - px;
      const dz = entry.z - pz;
      const dSq = dx * dx + dz * dz;
      entry.detailGroup.visible = dSq <= bldDetailDistSq;
      const castSh = allowShadows && dSq <= bldShadowDistSq;
      for (let j = 0; j < entry.shadowMeshes.length; j++) {
        entry.shadowMeshes[j].castShadow = castSh;
      }
    }

    const palmHigh = perfMode === 'eco' ? 165 : perfMode === 'balanced' ? 250 : 380;
    const palmFar = perfMode === 'eco' ? 520 : perfMode === 'balanced' ? 760 : 1200;
    const palmShadow = perfMode === 'eco' ? 0 : perfMode === 'balanced' ? 42 : 64;
    palmLod.updateLod(px, pz, palmHigh, palmFar, palmShadow);

    const beachHigh = perfMode === 'eco' ? 180 : perfMode === 'balanced' ? 280 : 420;
    const beachFar = perfMode === 'eco' ? 420 : perfMode === 'balanced' ? 640 : 1050;
    beachFoliage.updateLod(px, pz, beachHigh, beachFar);

    const microDist = perfMode === 'eco' ? 105 : perfMode === 'balanced' ? 155 : 230;
    const midDist = perfMode === 'eco' ? 165 : perfMode === 'balanced' ? 240 : 360;
    const treeDist = perfMode === 'eco' ? 250 : perfMode === 'balanced' ? 370 : 560;
    const microSq = microDist * microDist;
    const midSq = midDist * midDist;
    const treeSq = treeDist * treeDist;

    for (let i = 0; i < foliageLodChunks.length; i++) {
      const ch = foliageLodChunks[i];
      const dx = ch.cx - px;
      const dz = ch.cz - pz;
      const dSq = dx * dx + dz * dz;
      const limSq = ch.tier === 'micro' ? microSq : ch.tier === 'mid' ? midSq : treeSq;
      ch.obj.visible = dSq <= limSq;
    }
  };

  // Prime LOD around downtown spawn so initial frame already renders with culled distant geometry
  updateLod(0, 0, 'balanced');

  return {
    group,
    colliders,
    waterMesh,
    foamMesh,
    skyMesh,
    skyUniforms,
    waterUniforms,
    foamUniforms,
    oceanNeonUniforms,
    asphaltMat: baseMat,
    lampPoolMat,
    lampHaloMat,
    lampOuterHaloMat,
    lampConeUniforms,
    wetRoadUniforms,
    puddleUniforms,
    lampEmissiveMats,
    neonEmissiveMats,
    windowEmissiveMats,
    streetLampPositions,
    ferrisWheel,
    palmTrees,
    palmPositions: [
      ...palmPlacements.map((p) => ({ x: p.x, y: p.y, z: p.z, scale: p.scale })),
      ...beachFoliage.extraPalmPositions,
    ],
    puddleMat,
    puddleRimMat,
    roadCenters: ROAD_CENTERS,
    buildingFootprints,
    trafficSignals: {
      ns: nsSignals,
      ew: ewSignals,
    },
    updateLod,
  };
}
