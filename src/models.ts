import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import type { CarPaintFinish, RimStyle, SpoilerStyle, VehicleConfig, VehicleEntity, PickupEntity, WeaponId } from './types';

// Cached procedural metallic flake & clearcoat orange-peel micro-textures
interface CarPaintTextures {
  flakeNormal: THREE.CanvasTexture;
  clearcoatNormal: THREE.CanvasTexture;
  flakeRough: THREE.CanvasTexture;
}

let _carPaintTexCache: CarPaintTextures | null = null;

function getCarPaintTextures(): CarPaintTextures {
  if (_carPaintTexCache) return _carPaintTexCache;

  const size = 256;
  // Pure smooth low-frequency clearcoat wave (ZERO random pixel static!)
  const makeSmoothClearcoat = (freq: number, strength: number, phase: number) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const twoPi = Math.PI * 2;
    for (let y = 0; y < size; y++) {
      const v = (y / size) * twoPi * freq;
      for (let x = 0; x < size; x++) {
        const u = (x / size) * twoPi * freq;
        const i = (y * size + x) * 4;
        const nx = Math.sin(u + phase) * Math.cos(v * 0.5) * strength;
        const ny = Math.cos(v + phase * 0.7) * Math.sin(u * 0.5) * strength;
        d[i] = Math.round(128 + nx * 127);
        d[i + 1] = Math.round(128 + ny * 127);
        d[i + 2] = 255;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  };

  // Ultra-smooth satin roughness variation (no sparkling pixel hash!)
  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;
  const grad = rctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#f4f4f4');
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(1, '#f0f0f0');
  rctx.fillStyle = grad;
  rctx.fillRect(0, 0, size, size);
  const flakeRough = new THREE.CanvasTexture(rc);
  flakeRough.wrapS = THREE.RepeatWrapping;
  flakeRough.wrapT = THREE.RepeatWrapping;
  flakeRough.repeat.set(2, 2);

  _carPaintTexCache = {
    flakeNormal: makeSmoothClearcoat(2, 0.014, 0.4),
    clearcoatNormal: makeSmoothClearcoat(1, 0.01, 1.3),
    flakeRough,
  };
  return _carPaintTexCache;
}

function computePearlColor(base: THREE.Color, target: THREE.Color): THREE.Color {
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  if (hsl.s < 0.08) {
    // Neutral white/black gets a sleek ice-cyan/violet pearl flop
    return target.setHSL(hsl.l > 0.5 ? 0.54 : 0.62, 0.58, 0.72);
  }
  return target.setHSL((hsl.h + 0.075) % 1, Math.min(0.96, hsl.s * 1.12), Math.min(0.82, Math.max(0.48, hsl.l + 0.16)));
}

function computeEdgeColor(base: THREE.Color, pearl: THREE.Color, hasCustomPearl: boolean, target: THREE.Color): THREE.Color {
  const hsl = { h: 0, s: 0, l: 0 };
  if (hasCustomPearl) {
    pearl.getHSL(hsl);
    return target.setHSL((hsl.h + 0.04) % 1, Math.min(1.0, hsl.s * 1.08), Math.min(0.88, Math.max(0.55, hsl.l + 0.14)));
  }
  base.getHSL(hsl);
  if (hsl.s < 0.08) {
    return target.setHSL(hsl.l > 0.5 ? 0.58 : 0.74, 0.65, 0.78);
  }
  return target.setHSL((hsl.h + 0.14) % 1, Math.min(1.0, hsl.s * 1.15), Math.min(0.86, Math.max(0.52, hsl.l + 0.2)));
}

const FINISH_PRESETS: Record<
  CarPaintFinish,
  { roughness: number; metalness: number; clearcoat: number; ccRough: number; envMul: number; coat: number; pearl: number; flake: number }
> = {
  metallic: { roughness: 0.14, metalness: 0.88, clearcoat: 1.0, ccRough: 0.018, envMul: 2.9, coat: 1.32, pearl: 0.62, flake: 1.04 },
  pearl: { roughness: 0.12, metalness: 0.78, clearcoat: 1.0, ccRough: 0.015, envMul: 3.0, coat: 1.45, pearl: 1.2, flake: 0.78 },
  dualtone: { roughness: 0.12, metalness: 0.82, clearcoat: 1.0, ccRough: 0.014, envMul: 3.1, coat: 1.52, pearl: 1.42, flake: 0.92 },
  satin: { roughness: 0.34, metalness: 0.68, clearcoat: 0.36, ccRough: 0.24, envMul: 1.65, coat: 0.45, pearl: 0.28, flake: 0.42 },
  candy: { roughness: 0.07, metalness: 0.56, clearcoat: 1.0, ccRough: 0.009, envMul: 3.25, coat: 1.58, pearl: 0.86, flake: 0.62 },
  matte: { roughness: 0.62, metalness: 0.24, clearcoat: 0.1, ccRough: 0.38, envMul: 0.95, coat: 0.16, pearl: 0.08, flake: 0.1 },
  chrome: { roughness: 0.03, metalness: 1.0, clearcoat: 1.0, ccRough: 0.008, envMul: 3.35, coat: 1.65, pearl: 0.42, flake: 0.16 },
};

export const carPaintSunDir = { value: new THREE.Vector3(0.48, 0.78, -0.38).normalize() };

export const vehicleEnvUniforms = {
  uSunDir: carPaintSunDir,
  uSkyZenith: { value: new THREE.Color(0x1f56b8) },
  uSkyHorizon: { value: new THREE.Color(0xe69f76) },
  uGroundBounce: { value: new THREE.Color(0x1a1e2a) },
  uSunColor: { value: new THREE.Color(0xffdcb0) },
  uRainWet: { value: 0.0 },
  uLightning: { value: 0.0 },
  uNight: { value: 0.16 },
  uTime: { value: 0.0 },
};

export interface PaintShaderUniforms {
  uCoatStrength: { value: number };
  uPearlShift: { value: number };
  uFlakeStrength: { value: number };
  uPearlColor: { value: THREE.Color };
  uEdgeColor: { value: THREE.Color };
  uHasCustomPearl: { value: number };
}

export function attachCarPaintShader(mat: THREE.MeshPhysicalMaterial, uniforms: PaintShaderUniforms) {
  mat.userData.paintUniforms = uniforms;
  mat.customProgramCacheKey = () => 'gtxr_car_paint_v5';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCoatStrength = uniforms.uCoatStrength;
    shader.uniforms.uPearlShift = uniforms.uPearlShift;
    shader.uniforms.uFlakeStrength = uniforms.uFlakeStrength;
    shader.uniforms.uPearlColor = uniforms.uPearlColor;
    shader.uniforms.uEdgeColor = uniforms.uEdgeColor;
    shader.uniforms.uHasCustomPearl = uniforms.uHasCustomPearl;
    shader.uniforms.uSunDir = vehicleEnvUniforms.uSunDir;
    shader.uniforms.uSkyZenith = vehicleEnvUniforms.uSkyZenith;
    shader.uniforms.uSkyHorizon = vehicleEnvUniforms.uSkyHorizon;
    shader.uniforms.uGroundBounce = vehicleEnvUniforms.uGroundBounce;
    shader.uniforms.uSunColor = vehicleEnvUniforms.uSunColor;
    shader.uniforms.uRainWet = vehicleEnvUniforms.uRainWet;
    shader.uniforms.uLightning = vehicleEnvUniforms.uLightning;
    shader.uniforms.uNight = vehicleEnvUniforms.uNight;
    shader.uniforms.uTime = vehicleEnvUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vCarWorldPos;
varying vec3 vCarWorldNormal;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 _carWp = modelMatrix * vec4( transformed, 1.0 );
vCarWorldPos = _carWp.xyz;
vCarWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uCoatStrength;
uniform float uPearlShift;
uniform float uFlakeStrength;
uniform vec3 uPearlColor;
uniform vec3 uEdgeColor;
uniform float uHasCustomPearl;
uniform vec3 uSunDir;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uGroundBounce;
uniform vec3 uSunColor;
uniform float uRainWet;
uniform float uLightning;
uniform float uNight;
uniform float uTime;
varying vec3 vCarWorldPos;
varying vec3 vCarWorldNormal;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
  vec3 _cwN = normalize( vCarWorldNormal );
  vec3 _cwV = normalize( cameraPosition - vCarWorldPos );
  vec3 _cwR = reflect( -_cwV, _cwN );
  float _ndv = clamp( dot( _cwN, _cwV ), 0.0, 1.0 );

  // Physical Schlick dielectric Fresnel for automotive/aviation clearcoat (IOR ~1.5 -> F0 = 0.04)
  float _fres = 0.04 + 0.96 * pow( 1.0 - _ndv, 5.0 );
  float _fresSoft = pow( 1.0 - _ndv, 2.5 );

  // Live multi-band HDR environment driven by scene sky, sunset/day/night phase, rain & neon horizon
  float _skyZenith = smoothstep( 0.04, 0.72, _cwR.y );
  float _groundMask = smoothstep( 0.02, -0.32, _cwR.y );
  float _hBand = exp( -pow( ( _cwR.y - 0.042 ) * 8.0, 2.0 ) );
  float _horizonGlint = exp( -pow( ( _cwR.y - 0.015 ) * 22.0, 2.0 ) );
  float _az = atan( _cwR.z, _cwR.x );
  float _towerShape = smoothstep( 0.01, 0.14, 0.075 + 0.055 * sin( _az * 9.0 ) + 0.03 * cos( _az * 19.0 + 1.2 ) );
  float _skylineMask = smoothstep( 0.0, 0.02, _cwR.y ) * ( 1.0 - smoothstep( 0.02, _towerShape + 0.015, _cwR.y ) );
  float _cityWarm = 0.5 + 0.5 * sin( _cwR.x * 7.5 + _cwR.z * 4.5 );
  float _cityCyan = 0.5 + 0.5 * cos( _cwR.z * 6.5 - _cwR.x * 3.5 );

  vec3 _envStrip = mix( uSkyHorizon * 0.62, uSkyZenith * 1.22, _skyZenith );
  _envStrip = mix( _envStrip, uGroundBounce * 0.62, _groundMask * 0.84 );
  _envStrip = mix( _envStrip, vec3( 0.035, 0.05, 0.095 ), _skylineMask * 0.62 );

  float _neonBoost = mix( 0.54, 1.38, uNight );
  vec3 _neonBand = ( mix( uSkyHorizon, vec3( 1.32, 0.46, 0.82 ), max( uNight * 0.65, 0.25 ) ) * _cityWarm
    + vec3( 0.20, 0.90, 1.26 ) * _cityCyan ) * _neonBoost;
  _envStrip += _neonBand * _hBand * 0.68;
  _envStrip += mix( uSunColor, vec3( 0.62, 0.95, 1.24 ), _cityCyan ) * _horizonGlint * 0.40;

  // Wet-road clearcoat boost + crisp studio softbox highlight ribbons sweeping across hoods, roofs & hulls
  float _wetBoost = 1.0 + uRainWet * 0.54;
  float _softboxMain = exp( -pow( ( _cwR.y - 0.34 ) * mix( 7.6, 10.6, uRainWet ), 2.0 ) );
  float _softboxDiag = exp( -pow( ( _cwR.y + _cwR.x * 0.18 - 0.24 ) * 12.2, 2.0 ) );
  vec3 _coatRefl = _envStrip * ( 0.18 + 0.98 * _fres + 0.32 * _fresSoft ) * _wetBoost;
  vec3 _sbTint = mix( vec3( 1.0, 0.96, 0.92 ), uSunColor * 1.08, 0.38 );
  _coatRefl += _sbTint * ( _softboxMain * 0.48 + _softboxDiag * 0.26 ) * ( 0.16 + 0.68 * _fresSoft ) * _wetBoost;

  // Subtle animated rain-sheen bead glint on upward-facing clearcoat panels during rain/storms
  float _topMask = smoothstep( 0.32, 0.82, _cwN.y );
  float _dropWave = sin( vCarWorldPos.x * 16.0 + uTime * 3.1 ) * cos( vCarWorldPos.z * 16.0 - uTime * 2.4 );
  float _wetShimmer = smoothstep( 0.52, 0.98, _dropWave ) * _topMask * uRainWet * ( 0.22 + 0.42 * _fresSoft );
  _coatRefl += vec3( 0.82, 0.92, 1.08 ) * _wetShimmer;

  // Electric blue-white lightning flash reflections across clearcoat panels during tropical thunderstorms
  _coatRefl += vec3( 0.72, 0.88, 1.25 ) * uLightning * ( 0.38 + 0.95 * _fresSoft ) * ( 0.45 + 0.55 * _skyZenith );

  // Dual sun specular lobes tracked to live scene sun angle: sharp clearcoat pinpoint + silky metallic sheen
  vec3 _sunDir = normalize( uSunDir );
  vec3 _halfVec = normalize( _sunDir + _cwV );
  float _ndh = max( 0.0, dot( _cwN, _halfVec ) );
  float _ccExp = mix( 175.0, 250.0, uRainWet );
  float _ccSpec = pow( _ndh, _ccExp ) * ( 1.55 + uRainWet * 0.45 );
  float _baseSpec = pow( _ndh, 20.0 ) * 0.25;

  // Tri-angle dual-tone pearlescent color flop (base -> mid pearl -> grazing edge tint)
  float _flopMid = pow( 1.0 - _ndv, 1.85 );
  float _flopEdge = pow( 1.0 - _ndv, 4.2 );
  vec3 _pearlMix = mix( uPearlColor, uEdgeColor, clamp( _flopEdge * 1.15, 0.0, 1.0 ) );
  float _dualAmp = mix( 0.38, 0.62, uHasCustomPearl );
  vec3 _shifted = outgoingLight * ( 1.0 - 0.42 * uHasCustomPearl ) + _pearlMix * ( 0.62 + 0.34 * uHasCustomPearl );
  outgoingLight = mix( outgoingLight, _shifted, _flopMid * clamp( uPearlShift, 0.0, 1.4 ) * _dualAmp );

  // Silky metallic basecoat glint + pinpoint clearcoat highlight + lightning flash
  outgoingLight += mix( uSunColor, uPearlColor, 0.42 ) * _baseSpec * uFlakeStrength * 0.56;
  outgoingLight += mix( vec3( 1.0, 0.98, 0.95 ), uSunColor, 0.28 ) * _ccSpec * clamp( uCoatStrength, 0.0, 1.5 ) * 0.54;

  // Layer glossy clearcoat Fresnel reflections onto base paint in linear HDR
  outgoingLight += _coatRefl * uCoatStrength * 0.48;
}
#include <opaque_fragment>`,
      );
  };
}

/** Creates a clearcoat-shaded MeshPhysicalMaterial suitable for helicopters, trams, buses, and accent bodywork. */
export function createVehicleClearcoatMaterial(
  hexColor: number,
  opts?: {
    finish?: CarPaintFinish;
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    coatStrength?: number;
    pearlShift?: number;
    flakeStrength?: number;
    envMapIntensity?: number;
  },
): THREE.MeshPhysicalMaterial {
  const preset = FINISH_PRESETS[opts?.finish ?? 'metallic'] ?? FINISH_PRESETS.metallic;
  const col = new THREE.Color(hexColor).multiplyScalar((opts?.finish ?? 'metallic') === 'chrome' ? 1.0 : 0.96);
  const carTex = getCarPaintTextures();
  const mat = new THREE.MeshPhysicalMaterial({
    color: col,
    roughness: opts?.roughness ?? preset.roughness,
    metalness: opts?.metalness ?? preset.metalness,
    normalMap: carTex.flakeNormal,
    normalScale: new THREE.Vector2(0.012, 0.012),
    clearcoat: opts?.clearcoat ?? preset.clearcoat,
    clearcoatRoughness: opts?.clearcoatRoughness ?? preset.ccRough,
    clearcoatNormalMap: carTex.clearcoatNormal,
    clearcoatNormalScale: new THREE.Vector2(0.008, 0.008),
    reflectivity: 1.0,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xffffff),
    envMapIntensity: opts?.envMapIntensity ?? Math.min(2.6, preset.envMul * 0.9),
  });
  const pearlCol = computePearlColor(col, new THREE.Color());
  const edgeCol = computeEdgeColor(col, pearlCol, false, new THREE.Color());
  attachCarPaintShader(mat, {
    uCoatStrength: { value: opts?.coatStrength ?? preset.coat * 0.92 },
    uPearlShift: { value: opts?.pearlShift ?? preset.pearl * 0.58 },
    uFlakeStrength: { value: opts?.flakeStrength ?? preset.flake * 0.72 },
    uPearlColor: { value: pearlCol },
    uEdgeColor: { value: edgeCol },
    uHasCustomPearl: { value: 0.0 },
  });
  return mat;
}

/** Dynamically updates a vehicle's custom paint color, clearcoat shader finish, and optional dual-tone pearl hue. */
export function applyCarPaintFinish(
  mat: THREE.MeshPhysicalMaterial,
  hexColor: number,
  finish: CarPaintFinish = 'metallic',
  pearlColorHex?: number,
) {
  const preset = FINISH_PRESETS[finish] ?? FINISH_PRESETS.metallic;
  const col = new THREE.Color(hexColor).multiplyScalar(finish === 'chrome' ? 1.0 : 0.95);
  mat.color.copy(col);
  mat.roughness = preset.roughness;
  mat.metalness = preset.metalness;
  mat.clearcoat = preset.clearcoat;
  mat.clearcoatRoughness = preset.ccRough;
  mat.envMapIntensity = preset.envMul;
  const u = mat.userData.paintUniforms as PaintShaderUniforms | undefined;
  if (u) {
    const hasCustom = pearlColorHex !== undefined && finish !== 'matte' && finish !== 'chrome';
    u.uCoatStrength.value = preset.coat;
    u.uPearlShift.value = hasCustom ? Math.max(preset.pearl, 1.15) : preset.pearl;
    u.uFlakeStrength.value = preset.flake;
    u.uHasCustomPearl.value = hasCustom ? 1.0 : 0.0;
    if (hasCustom) {
      u.uPearlColor.value.setHex(pearlColorHex);
    } else {
      computePearlColor(col, u.uPearlColor.value);
    }
    computeEdgeColor(col, u.uPearlColor.value, hasCustom, u.uEdgeColor.value);
  }
}

/** Attaches the live horizon-mirror chrome reflection shader to any MeshPhysicalMaterial. */
export function attachChromeShader(mat: THREE.MeshPhysicalMaterial, blendStrength = 0.56) {
  const uBlend = { value: blendStrength };
  mat.userData.chromeBlend = uBlend;
  mat.customProgramCacheKey = () => 'gtxr_chrome_v4';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uChromeBlend = uBlend;
    shader.uniforms.uSunDir = vehicleEnvUniforms.uSunDir;
    shader.uniforms.uSkyZenith = vehicleEnvUniforms.uSkyZenith;
    shader.uniforms.uSkyHorizon = vehicleEnvUniforms.uSkyHorizon;
    shader.uniforms.uGroundBounce = vehicleEnvUniforms.uGroundBounce;
    shader.uniforms.uSunColor = vehicleEnvUniforms.uSunColor;
    shader.uniforms.uRainWet = vehicleEnvUniforms.uRainWet;
    shader.uniforms.uLightning = vehicleEnvUniforms.uLightning;
    shader.uniforms.uNight = vehicleEnvUniforms.uNight;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vChrWorldPos;
varying vec3 vChrWorldNormal;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 _chrWp = modelMatrix * vec4( transformed, 1.0 );
vChrWorldPos = _chrWp.xyz;
vChrWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uChromeBlend;
uniform vec3 uSunDir;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uGroundBounce;
uniform vec3 uSunColor;
uniform float uRainWet;
uniform float uLightning;
uniform float uNight;
varying vec3 vChrWorldPos;
varying vec3 vChrWorldNormal;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
  vec3 _chN = normalize( vChrWorldNormal );
  vec3 _chV = normalize( cameraPosition - vChrWorldPos );
  vec3 _chR = reflect( -_chV, _chN );
  float _chNdv = clamp( dot( _chN, _chV ), 0.0, 1.0 );
  float _chFres = 0.74 + 0.26 * pow( 1.0 - _chNdv, 3.0 );

  float _chSky = smoothstep( 0.015, 0.58, _chR.y );
  float _chGnd = smoothstep( 0.01, -0.20, _chR.y );
  float _chHorizon = exp( -pow( ( _chR.y - 0.028 ) * 16.5, 2.0 ) );
  float _chStrip = exp( -pow( ( _chR.y - 0.36 ) * 11.5, 2.0 ) );
  float _chWarm = 0.5 + 0.5 * sin( _chR.x * 6.5 + _chR.z * 3.8 );

  // High-contrast liquid chrome wrap: dark road bounce -> vivid skyline band -> bright zenith sky
  vec3 _chEnv = mix( uSkyHorizon * 0.96, uSkyZenith * 1.52 + vec3( 0.16, 0.20, 0.28 ), _chSky );
  _chEnv = mix( _chEnv, uGroundBounce * 0.38 + vec3( 0.025, 0.03, 0.045 ), _chGnd * 0.90 );
  vec3 _chNeon = mix( vec3( 0.36, 0.92, 1.28 ), mix( uSunColor * 1.25, vec3( 1.46, 0.50, 1.0 ), max( uNight * 0.62, 0.22 ) ), _chWarm );
  _chEnv += _chNeon * _chHorizon * mix( 0.84, 1.22, uNight );
  _chEnv += vec3( 1.0, 0.98, 0.96 ) * _chStrip * ( 0.52 + uRainWet * 0.22 );
  _chEnv += vec3( 0.78, 0.92, 1.32 ) * uLightning * 0.95;

  vec3 _chSun = normalize( uSunDir );
  float _chSpec = pow( max( 0.0, dot( _chN, normalize( _chSun + _chV ) ) ), mix( 205.0, 270.0, uRainWet ) );
  outgoingLight = mix( outgoingLight, _chEnv * _chFres, clamp( uChromeBlend, 0.0, 0.88 ) )
    + mix( vec3( 1.0, 0.98, 0.94 ), uSunColor, 0.30 ) * _chSpec * ( 1.12 + uRainWet * 0.32 );
}
#include <opaque_fragment>`,
      );
  };
}

/** Attaches a physical Fresnel + chromatic dispersion refraction + Beer-Lambert glass shader to a MeshPhysicalMaterial. */
export function attachGlassShader(
  mat: THREE.MeshPhysicalMaterial,
  opts?: {
    absorbRgb?: [number, number, number];
    reflScale?: number;
    opacityBoost?: number;
    cacheTag?: string;
  },
) {
  const uAbsorb = { value: new THREE.Vector3(...(opts?.absorbRgb ?? [0.42, 0.22, 0.14])) };
  const uReflScale = { value: opts?.reflScale ?? 0.74 };
  const uOpacityBoost = { value: opts?.opacityBoost ?? 0.30 };
  const tag = opts?.cacheTag ?? 'car';
  mat.customProgramCacheKey = () => `gtxr_vehicle_glass_v3_${tag}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlassAbsorb = uAbsorb;
    shader.uniforms.uGlassReflScale = uReflScale;
    shader.uniforms.uGlassOpacityBoost = uOpacityBoost;
    shader.uniforms.uSunDir = vehicleEnvUniforms.uSunDir;
    shader.uniforms.uSkyZenith = vehicleEnvUniforms.uSkyZenith;
    shader.uniforms.uSkyHorizon = vehicleEnvUniforms.uSkyHorizon;
    shader.uniforms.uGroundBounce = vehicleEnvUniforms.uGroundBounce;
    shader.uniforms.uSunColor = vehicleEnvUniforms.uSunColor;
    shader.uniforms.uRainWet = vehicleEnvUniforms.uRainWet;
    shader.uniforms.uLightning = vehicleEnvUniforms.uLightning;
    shader.uniforms.uNight = vehicleEnvUniforms.uNight;
    shader.uniforms.uTime = vehicleEnvUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vGlassWorldPos;
varying vec3 vGlassWorldNormal;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 _gWp = modelMatrix * vec4( transformed, 1.0 );
vGlassWorldPos = _gWp.xyz;
vGlassWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uGlassAbsorb;
uniform float uGlassReflScale;
uniform float uGlassOpacityBoost;
uniform vec3 uSunDir;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uGroundBounce;
uniform vec3 uSunColor;
uniform float uRainWet;
uniform float uLightning;
uniform float uNight;
uniform float uTime;
varying vec3 vGlassWorldPos;
varying vec3 vGlassWorldNormal;
vec3 _sampleGlassEnv( vec3 dir ) {
  float _sky = smoothstep( 0.01, 0.72, dir.y );
  float _gnd = smoothstep( 0.0, -0.3, dir.y );
  float _band = exp( -pow( ( dir.y - 0.048 ) * 8.8, 2.0 ) );
  float _w = 0.5 + 0.5 * sin( dir.x * 5.2 + dir.z * 2.8 );
  vec3 _col = mix( uSkyHorizon * 0.62, uSkyZenith * 1.24, _sky );
  _col = mix( _col, uGroundBounce * 0.45, _gnd * 0.80 );
  vec3 _neon = mix( vec3( 0.24, 0.84, 1.15 ), mix( uSunColor * 1.08, vec3( 1.26, 0.48, 0.88 ), uNight * 0.55 ), _w );
  _col += _neon * _band * mix( 0.66, 1.04, uNight );
  return _col;
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
  vec3 _gwN = normalize( vGlassWorldNormal );
  if ( !gl_FrontFacing ) _gwN = -_gwN;
  vec3 _gwV = normalize( cameraPosition - vGlassWorldPos );
  float _gNdv = clamp( dot( _gwN, _gwV ), 0.0, 1.0 );

  // Dielectric glass Fresnel (IOR ~1.52 -> F0 = 0.043)
  float _gFres = 0.043 + 0.957 * pow( 1.0 - _gNdv, 4.4 );

  // Chromatic dispersion via per-channel GLSL refraction (zero extra render pass)
  vec3 _refrR = refract( -_gwV, _gwN, 1.0 / 1.50 );
  vec3 _refrG = refract( -_gwV, _gwN, 1.0 / 1.52 );
  vec3 _refrB = refract( -_gwV, _gwN, 1.0 / 1.54 );
  vec3 _refrCol = vec3(
    _sampleGlassEnv( _refrR ).r,
    _sampleGlassEnv( _refrG ).g,
    _sampleGlassEnv( _refrB ).b
  );

  // Beer-Lambert optical path absorption (deeper smoked tint at grazing edges, clearer straight-on)
  float _pathLen = 1.0 / max( _gNdv, 0.28 );
  vec3 _trans = exp( -uGlassAbsorb * _pathLen * 0.66 );
  vec3 _gwR = reflect( -_gwV, _gwN );
  vec3 _gRefl = _sampleGlassEnv( _gwR );

  // Studio softbox ribbon + live sun specular gleam across curved windshields & helicopter bubble canopies
  float _gSoftbox = exp( -pow( ( _gwR.y - 0.34 ) * 9.5, 2.0 ) );
  _gRefl += vec3( 0.98, 0.97, 1.0 ) * _gSoftbox * 0.42;
  vec3 _gSun = normalize( uSunDir );
  float _gSpec = pow( max( 0.0, dot( _gwN, normalize( _gSun + _gwV ) ) ), mix( 175.0, 260.0, uRainWet ) );
  _gRefl += mix( vec3( 1.0, 0.98, 0.95 ), uSunColor, 0.25 ) * _gSpec * ( 1.15 + uRainWet * 0.35 );

  // Rain streaks shimmering on sloped glass during rain & tropical thunderstorms
  float _streakCoord = vGlassWorldPos.x * 14.0 + vGlassWorldPos.z * 14.0;
  float _rainStreak = smoothstep( 0.72, 0.98, sin( _streakCoord + vGlassWorldPos.y * 5.0 + uTime * 9.5 ) )
    * uRainWet * ( 0.35 + 0.65 * _gFres );
  _gRefl += vec3( 0.80, 0.92, 1.08 ) * _rainStreak * 0.42;

  // Lightning flash reflection surge across glass canopies & windshields
  _gRefl += vec3( 0.78, 0.92, 1.32 ) * uLightning * ( 0.45 + 0.9 * _gFres );

  outgoingLight = outgoingLight * _trans
    + _refrCol * _trans * 0.34 * ( 1.0 - _gFres )
    + _gRefl * ( 0.22 + 0.96 * _gFres ) * uGlassReflScale;
  diffuseColor.a = clamp( diffuseColor.a + _gFres * uGlassOpacityBoost + ( 1.0 - _trans.b ) * 0.14, 0.0, 0.96 );
}
#include <opaque_fragment>`,
      );
  };
}

/** Creates a realistic Fresnel/refractive glass MeshPhysicalMaterial for helicopters, trams, and buses. */
export function createVehicleGlassMaterial(opts?: {
  color?: number;
  opacity?: number;
  doubleSide?: boolean;
  depthWrite?: boolean;
  absorbRgb?: [number, number, number];
  reflScale?: number;
  opacityBoost?: number;
  cacheTag?: string;
}): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: opts?.color ?? 0x0f2634,
    roughness: 0.025,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.012,
    reflectivity: 1.0,
    ior: 1.52,
    transparent: true,
    opacity: opts?.opacity ?? 0.62,
    depthWrite: opts?.depthWrite ?? true,
    side: opts?.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    envMapIntensity: 2.6,
  });
  attachGlassShader(mat, {
    absorbRgb: opts?.absorbRgb,
    reflScale: opts?.reflScale,
    opacityBoost: opts?.opacityBoost,
    cacheTag: opts?.cacheTag,
  });
  return mat;
}

const _darkTrimMat = new THREE.MeshPhysicalMaterial({
  color: 0x161920,
  roughness: 0.46,
  metalness: 0.34,
  clearcoat: 0.32,
  clearcoatRoughness: 0.38,
});

const _diffuserMat = new THREE.MeshPhysicalMaterial({
  color: 0x13161d,
  roughness: 0.42,
  metalness: 0.42,
  clearcoat: 0.22,
  clearcoatRoughness: 0.35,
});

const _tireMat = new THREE.MeshPhysicalMaterial({
  color: 0x0f1115,
  roughness: 0.88,
  metalness: 0.05,
  sheen: 0.24,
  sheenRoughness: 0.82,
  sheenColor: new THREE.Color(0x2d333d),
});

const _rimMat = new THREE.MeshPhysicalMaterial({
  color: 0xeef4ff,
  roughness: 0.065,
  metalness: 0.98,
  anisotropy: 0.85,
  anisotropyRotation: 0.4,
  clearcoat: 0.88,
  clearcoatRoughness: 0.024,
  envMapIntensity: 2.9,
});
attachChromeShader(_rimMat, 0.42);

const _caliperMat = new THREE.MeshStandardMaterial({
  color: 0xe62939,
  roughness: 0.22,
  metalness: 0.55,
  envMapIntensity: 1.5,
});

const _chromeMat = new THREE.MeshPhysicalMaterial({
  color: 0xf8fbff,
  roughness: 0.038,
  metalness: 1.0,
  clearcoat: 1.0,
  clearcoatRoughness: 0.012,
  anisotropy: 0.35,
  envMapIntensity: 3.05,
});
attachChromeShader(_chromeMat, 0.56);
export const sharedChromeMat = _chromeMat;

const _glassMat = createVehicleGlassMaterial({
  color: 0x224456,
  opacity: 0.22,
  depthWrite: false,
  absorbRgb: [0.15, 0.08, 0.05],
  reflScale: 0.44,
  opacityBoost: 0.20,
  cacheTag: 'car',
});
export const sharedGlassMat = _glassMat;

const _interiorMat = new THREE.MeshStandardMaterial({
  color: 0x383f4f,
  roughness: 0.85,
  metalness: 0.08,
});

const _headlightMat = new THREE.MeshStandardMaterial({
  color: 0xfffbe8,
  emissive: 0xffefc2,
  emissiveIntensity: 3.6,
  roughness: 0.08,
});

const _amberMarkerMat = new THREE.MeshStandardMaterial({
  color: 0xffaa22,
  emissive: 0xff8800,
  emissiveIntensity: 2.4,
  roughness: 0.2,
});

const _redMarkerMat = new THREE.MeshStandardMaterial({
  color: 0xff2a33,
  emissive: 0xff141e,
  emissiveIntensity: 2.6,
  roughness: 0.18,
});

export interface BuiltVehicle {
  group: THREE.Group;
  bodyPivot: THREE.Object3D;
  paintMat: THREE.MeshPhysicalMaterial;
  wheels: THREE.Object3D[];
  wheelMounts: Array<{
    pivot: THREE.Group;
    radius: number;
    width: number;
    isSports: boolean;
  }>;
  frontPivots: THREE.Object3D[];
  spoilerMount: THREE.Group;
  spoilerMeta: {
    wid: number;
    halfL: number;
    rideY: number;
    trunkH: number;
  };
  underglowGroup: THREE.Group;
  underglowPoolMat: THREE.MeshBasicMaterial;
  underglowTubeMat: THREE.MeshBasicMaterial;
  underglowSideTubes?: THREE.Mesh[];
  underglowEndTubes?: THREE.Mesh[];
  defaultRimStyle: RimStyle;
  defaultRimColor: number;
  defaultSpoilerStyle: SpoilerStyle;
  defaultNeonColor: number | null;
  brakeLights: THREE.Mesh[];
  brakeGlowSprites: THREE.Sprite[];
  brakeGlowPools: THREE.Mesh[];
  headlightPools: THREE.Mesh[];
  turnSignalLeftMat?: THREE.MeshStandardMaterial;
  turnSignalRightMat?: THREE.MeshStandardMaterial;
  lightbarRed?: THREE.Mesh;
  lightbarBlue?: THREE.Mesh;
  lightbarGlowRed?: THREE.Sprite;
  lightbarGlowBlue?: THREE.Sprite;
  npcRider?: THREE.Group;
}

function makeCustomRimMaterial(rimColorHex: number, style: RimStyle): THREE.MeshPhysicalMaterial {
  const col = new THREE.Color(rimColorHex);
  const lum = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;
  const isMatteDark = lum < 0.22;
  const isChrome = rimColorHex === 0xf4f8ff;
  const isCarbon = style === 'carbon' && rimColorHex === 0xd0d7e2;
  const mat = new THREE.MeshPhysicalMaterial({
    color: isCarbon ? 0x252a33 : col,
    roughness: isCarbon ? 0.24 : isMatteDark ? 0.48 : isChrome ? 0.04 : 0.11,
    metalness: isCarbon ? 0.65 : isMatteDark ? 0.45 : isChrome ? 1.0 : 0.94,
    anisotropy: isMatteDark ? 0.2 : 0.85,
    anisotropyRotation: 0.4,
    clearcoat: isMatteDark ? 0.18 : 0.88,
    clearcoatRoughness: isMatteDark ? 0.28 : 0.03,
    envMapIntensity: isChrome ? 3.0 : isMatteDark ? 1.3 : 2.6,
  });
  if (!isMatteDark && !isCarbon) {
    attachChromeShader(mat, isChrome ? 0.58 : 0.34);
  }
  mat.userData.owned = true;
  return mat;
}

function createCustomWheel(
  radius: number,
  width: number,
  rimStyle: RimStyle = 'stock',
  rimColorHex = 0xd0d7e2,
  isSports = false,
): THREE.Group {
  const wheel = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, width, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, _tireMat);
  tire.castShadow = false;
  wheel.add(tire);

  // Rounded tire shoulder sidewalls so wheels look meaty & real from 3/4 angles
  const sidewallGeo = new THREE.TorusGeometry(radius * 0.81, radius * 0.165, 6, 16).rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sidewallGeo, _tireMat);
    sw.position.x = side * (width * 0.31);
    sw.scale.set(0.62, 1.0, 1.0);
    wheel.add(sw);
  }

  const useSharedRim = rimStyle === 'stock' && rimColorHex === 0xd0d7e2;
  const spokeMat = useSharedRim ? _rimMat : makeCustomRimMaterial(rimColorHex, rimStyle);
  const lipMat = rimStyle === 'carbon' || rimColorHex === 0x1a1e26 ? spokeMat : _chromeMat;

  const lipRadius = rimStyle === 'deep' ? radius * 0.67 : radius * 0.65;
  const outerRim = new THREE.Mesh(
    new THREE.TorusGeometry(lipRadius, rimStyle === 'deep' ? radius * 0.068 : radius * 0.052, 6, 16).rotateY(Math.PI / 2),
    lipMat,
  );
  outerRim.position.x = width * (rimStyle === 'deep' ? 0.48 : 0.44);
  wheel.add(outerRim);
  const innerRim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.65, radius * 0.05, 10, 24).rotateY(Math.PI / 2),
    _chromeMat,
  );
  innerRim.position.x = -width * 0.44;
  wheel.add(innerRim);

  if (rimStyle === 'deep') {
    // Stepped mirror deep-dish outer barrel collar
    const dishBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.66, radius * 0.62, width * 0.28, 24, 1, true).rotateZ(Math.PI / 2),
      _chromeMat,
    );
    dishBarrel.position.x = width * 0.34;
    wheel.add(dishBarrel);
  }

  const barrelGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.82, 20);
  barrelGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(barrelGeo, _darkTrimMat);
  wheel.add(hub);

  // Center lug cap
  const centerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius * (rimStyle === 'goldwire' ? 0.19 : 0.16),
      radius * 0.18,
      width * (rimStyle === 'deep' ? 0.72 : 0.92),
      14,
    ).rotateZ(Math.PI / 2),
    rimStyle === 'mesh' || rimStyle === 'turbine' ? spokeMat : _rimMat,
  );
  if (rimStyle === 'deep') centerCap.position.x = -width * 0.05;
  wheel.add(centerCap);

  if (rimStyle === 'stock') {
    // Sculpted 5-twin-spoke alloy wheel design
    const spokeGeo = new THREE.BoxGeometry(width * 0.24, radius * 0.068, radius * 1.18);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI;
      for (const side of [-1, 1]) {
        const sp = new THREE.Mesh(spokeGeo, spokeMat);
        sp.rotation.x = a + side * 0.11;
        sp.position.x = width * 0.36;
        wheel.add(sp);
      }
    }
  } else if (rimStyle === 'mesh') {
    // BBS 10-spoke Y-mesh racing design + bolted lip ring
    const spokeGeo = new THREE.BoxGeometry(width * 0.18, radius * 0.042, radius * 1.16);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI;
      const sp = new THREE.Mesh(spokeGeo, spokeMat);
      sp.rotation.x = a + (i % 2 === 0 ? 0.14 : -0.14);
      sp.position.x = width * 0.34;
      wheel.add(sp);
    }
    const meshRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.38, radius * 0.025, 8, 24).rotateY(Math.PI / 2),
      spokeMat,
    );
    meshRing.position.x = width * 0.37;
    wheel.add(meshRing);
  } else if (rimStyle === 'deep') {
    // Concave 5-star recessed deep-dish spokes
    const spokeGeo = new THREE.BoxGeometry(width * 0.22, radius * 0.105, radius * 1.14);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, spokeMat);
      sp.rotation.x = a;
      sp.rotation.z = -0.14;
      sp.position.set(width * 0.24, Math.cos(a) * radius * 0.04, Math.sin(a) * radius * 0.04);
      wheel.add(sp);
    }
  } else if (rimStyle === 'turbine') {
    // 8 pitched aero turbo-fan blades + outer aero shroud
    const bladeGeo = new THREE.BoxGeometry(width * 0.16, radius * 0.125, radius * 0.56);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, spokeMat);
      blade.position.set(width * 0.38, Math.sin(a) * radius * 0.34, Math.cos(a) * radius * 0.34);
      blade.rotation.x = a + 0.35;
      blade.rotation.y = 0.24;
      wheel.add(blade);
    }
    const shroud = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.55, radius * 0.036, 8, 28).rotateY(Math.PI / 2),
      _darkTrimMat,
    );
    shroud.position.x = width * 0.41;
    wheel.add(shroud);
  } else if (rimStyle === 'goldwire') {
    // 14 fine radial classic lowrider wire spokes + knock-off 2-ear spinner
    const wireGeo = new THREE.CylinderGeometry(radius * 0.015, radius * 0.015, radius * 1.18, 6);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI;
      const wire = new THREE.Mesh(wireGeo, spokeMat);
      wire.rotation.x = a;
      wire.rotation.z = i % 2 === 0 ? 0.12 : -0.12;
      wire.position.x = width * 0.35;
      wheel.add(wire);
    }
    const spinner = new THREE.Mesh(new THREE.BoxGeometry(width * 0.16, radius * 0.38, radius * 0.055), _chromeMat);
    spinner.position.x = width * 0.49;
    wheel.add(spinner);
  } else if (rimStyle === 'carbon') {
    // Forged 6-spoke carbon racing wheel with colored accent rim pinstripe
    const spokeGeo = new THREE.BoxGeometry(width * 0.24, radius * 0.082, radius * 1.18);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, spokeMat);
      sp.rotation.x = a;
      sp.position.x = width * 0.36;
      wheel.add(sp);
    }
    const accentPinMat = makeCustomRimMaterial(
      rimColorHex === 0xd0d7e2 ? 0xff2ec4 : rimColorHex,
      'stock',
    );
    const pinStripe = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.655, radius * 0.022, 8, 28).rotateY(Math.PI / 2),
      accentPinMat,
    );
    pinStripe.position.x = width * 0.475;
    wheel.add(pinStripe);
  }

  if (isSports || rimStyle === 'carbon' || rimStyle === 'mesh' || rimStyle === 'deep') {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, width * 0.38, 18).rotateZ(Math.PI / 2),
      _chromeMat,
    );
    disc.position.x = width * 0.12;
    wheel.add(disc);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(width * 0.42, radius * 0.28, radius * 0.22), _caliperMat);
    cal.position.set(width * 0.16, radius * 0.22, radius * 0.24);
    wheel.add(cal);
  }
  return wheel;
}

function disposeGroupSubtree(root: THREE.Object3D) {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          if (m.userData?.owned) m.dispose();
        }
      } else if (mat && mat.userData?.owned) {
        mat.dispose();
      }
    }
  });
}

function populateSpoilerMount(
  mount: THREE.Group,
  meta: { wid: number; halfL: number; rideY: number; trunkH: number },
  style: SpoilerStyle,
  paintMat: THREE.MeshPhysicalMaterial,
) {
  while (mount.children.length > 0) {
    const ch = mount.children[0];
    mount.remove(ch);
    disposeGroupSubtree(ch);
  }
  if (style === 'none') return;

  const { wid, halfL, rideY, trunkH } = meta;
  const baseY = rideY + trunkH;
  const rearZ = -halfL + 0.22;

  if (style === 'lip') {
    // Sleek sculpted ducktail trunk-lip spoiler in body paint
    const lip = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.88, 0.08, 0.2), paintMat);
    lip.position.set(0, baseY + 0.055, rearZ + 0.02);
    lip.rotation.x = 0.26;
    lip.castShadow = true;
    mount.add(lip);
  } else if (style === 'street') {
    // Classic 80s street sport wing with body-colored endplates
    const wing = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.94, 0.055, 0.34), _darkTrimMat);
    wing.position.set(0, baseY + 0.26, rearZ);
    wing.rotation.x = 0.14;
    wing.castShadow = true;
    mount.add(wing);
    for (const sx of [-wid * 0.32, wid * 0.32]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.16), _darkTrimMat);
      strut.position.set(sx, baseY + 0.1, rearZ + 0.02);
      mount.add(strut);
    }
    for (const sx of [-wid * 0.47, wid * 0.47]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.38), paintMat);
      endplate.position.set(sx, baseY + 0.25, rearZ);
      mount.add(endplate);
    }
  } else if (style === 'gt_carbon') {
    // High-mount dual-element GT Carbon Racing Wing with swan-neck alloy uprights
    const mainPlane = new THREE.Mesh(new THREE.BoxGeometry(wid * 1.06, 0.05, 0.36), _darkTrimMat);
    mainPlane.position.set(0, baseY + 0.42, rearZ - 0.04);
    mainPlane.rotation.x = 0.18;
    mainPlane.castShadow = true;
    mount.add(mainPlane);

    const upperFlap = new THREE.Mesh(new THREE.BoxGeometry(wid * 1.02, 0.036, 0.16), _diffuserMat);
    upperFlap.position.set(0, baseY + 0.5, rearZ - 0.14);
    upperFlap.rotation.x = 0.32;
    upperFlap.castShadow = true;
    mount.add(upperFlap);

    for (const sx of [-wid * 0.28, wid * 0.28]) {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.18), _rimMat);
      upright.position.set(sx, baseY + 0.19, rearZ);
      upright.rotation.x = -0.14;
      mount.add(upright);
    }
    for (const sx of [-wid * 0.54, wid * 0.54]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.32, 0.48), paintMat);
      endplate.position.set(sx, baseY + 0.43, rearZ - 0.06);
      endplate.rotation.x = 0.1;
      mount.add(endplate);
    }
  } else if (style === 'drag') {
    // Tall angled billet aluminum drag racing wing with extended rear spill plates & tie-rods
    const deck = new THREE.Mesh(new THREE.BoxGeometry(wid * 1.12, 0.04, 0.46), _diffuserMat);
    deck.position.set(0, baseY + 0.58, rearZ - 0.22);
    deck.rotation.x = 0.42;
    deck.castShadow = true;
    mount.add(deck);

    const gurney = new THREE.Mesh(new THREE.BoxGeometry(wid * 1.12, 0.09, 0.04), _rimMat);
    gurney.position.set(0, baseY + 0.72, rearZ - 0.42);
    mount.add(gurney);

    for (const sx of [-wid * 0.34, wid * 0.34]) {
      const tallStrut = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.62, 0.14), _rimMat);
      tallStrut.position.set(sx, baseY + 0.28, rearZ - 0.1);
      tallStrut.rotation.x = -0.22;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.54, 6), _rimMat);
      rod.position.set(sx, baseY + 0.25, rearZ + 0.12);
      rod.rotation.x = -0.58;
      mount.add(tallStrut, rod);
    }
    for (const sx of [-wid * 0.57, wid * 0.57]) {
      const spillPlate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.46, 0.66), paintMat);
      spillPlate.position.set(sx, baseY + 0.58, rearZ - 0.22);
      spillPlate.rotation.x = 0.16;
      mount.add(spillPlate);
    }
  } else if (style === 'rally') {
    // Bold WRC-style dual-deck Rally Bi-Wing with sculpted center aero strakes
    const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.98, 0.06, 0.34), paintMat);
    lowerWing.position.set(0, baseY + 0.22, rearZ - 0.02);
    lowerWing.rotation.x = 0.08;
    lowerWing.castShadow = true;
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(wid * 1.02, 0.06, 0.32), paintMat);
    upperWing.position.set(0, baseY + 0.52, rearZ - 0.08);
    upperWing.rotation.x = 0.16;
    upperWing.castShadow = true;
    mount.add(lowerWing, upperWing);

    for (const sx of [-wid * 0.18, wid * 0.18]) {
      const strake = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.3), _darkTrimMat);
      strake.position.set(sx, baseY + 0.37, rearZ - 0.05);
      mount.add(strake);
    }
    for (const sx of [-wid * 0.49, wid * 0.49]) {
      const boxSide = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.46), paintMat);
      boxSide.position.set(sx, baseY + 0.28, rearZ - 0.04);
      boxSide.castShadow = true;
      mount.add(boxSide);
    }
  }
}

export function applyVehicleRims(vehicle: VehicleEntity, rimStyle: RimStyle, rimColor: number) {
  vehicle.rimStyle = rimStyle;
  vehicle.rimColor = rimColor;
  if (!vehicle.wheelMounts || vehicle.wheelMounts.length === 0) return;
  if (
    vehicle.config.kind === 'motorcycle' ||
    vehicle.config.kind === 'scooter' ||
    vehicle.config.kind === 'escooter'
  ) {
    return;
  }
  for (let i = 0; i < vehicle.wheelMounts.length; i++) {
    const slot = vehicle.wheelMounts[i];
    const prevWheel = vehicle.wheels[i];
    const prevRotX = prevWheel ? prevWheel.rotation.x : 0;
    if (prevWheel) {
      slot.pivot.remove(prevWheel);
      disposeGroupSubtree(prevWheel);
    }
    const nextWheel = createCustomWheel(slot.radius, slot.width, rimStyle, rimColor, slot.isSports);
    nextWheel.rotation.x = prevRotX;
    slot.pivot.add(nextWheel);
    vehicle.wheels[i] = nextWheel;
  }
}

export function applyVehicleSpoiler(vehicle: VehicleEntity, style: SpoilerStyle) {
  vehicle.spoilerStyle = style;
  if (!vehicle.spoilerMount || !vehicle.spoilerMeta || vehicle.spoilerMeta.trunkH <= 0) return;
  populateSpoilerMount(vehicle.spoilerMount, vehicle.spoilerMeta, style, vehicle.paintMat);
}

export function applyVehicleUnderglow(vehicle: VehicleEntity, neonColor: number | null) {
  vehicle.neonColor = neonColor;
  if (!vehicle.underglowGroup || !vehicle.underglowPoolMat || !vehicle.underglowTubeMat) return;
  if (neonColor === null) {
    vehicle.underglowGroup.visible = false;
    return;
  }
  vehicle.underglowGroup.visible = true;
  if (neonColor >= 0) {
    vehicle.underglowPoolMat.color.setHex(neonColor);
    vehicle.underglowTubeMat.color.setHex(neonColor).multiplyScalar(1.95);
  }
  applyVehicleUnderglowLayout(vehicle, vehicle.neonLayout ?? 'full');
}

export function applyVehicleUnderglowLayout(
  vehicle: VehicleEntity,
  layout: 'full' | 'sides' | 'front_rear',
) {
  vehicle.neonLayout = layout;
  const showSides = layout === 'full' || layout === 'sides';
  const showEnds = layout === 'full' || layout === 'front_rear';
  if (vehicle.underglowSideTubes) {
    for (const m of vehicle.underglowSideTubes) m.visible = showSides;
  }
  if (vehicle.underglowEndTubes) {
    for (const m of vehicle.underglowEndTubes) m.visible = showEnds;
  }
}

function createSlimWheel(radius: number, width: number, rimColorHex: number, isEscooter: boolean, isScooter: boolean): THREE.Group {
  const wg = new THREE.Group();
  const tireThick = isEscooter ? radius * 0.24 : radius * 0.27;
  const tireGeo = new THREE.TorusGeometry(radius - tireThick * 0.5, tireThick * 0.55, 8, isEscooter ? 16 : 20);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, _tireMat);
  tire.castShadow = !isEscooter;
  wg.add(tire);

  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColorHex,
    roughness: isEscooter ? 0.35 : 0.18,
    metalness: isEscooter ? 0.72 : 0.9,
  });
  const rimR = radius - tireThick * 0.95;
  const hubGeo = new THREE.CylinderGeometry(rimR * 0.42, rimR * 0.42, width * 1.05, 10);
  hubGeo.rotateZ(Math.PI / 2);
  wg.add(new THREE.Mesh(hubGeo, rimMat));

  if (isScooter) {
    // Classic whitewall accent ring on scooter tires
    const wwGeo = new THREE.TorusGeometry(radius * 0.66, radius * 0.06, 6, 18);
    wwGeo.rotateY(Math.PI / 2);
    const wwMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.7 });
    wg.add(new THREE.Mesh(wwGeo, wwMat));
  }

  const spokeCount = isEscooter ? 3 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const ang = (i / spokeCount) * Math.PI * 2;
    const sp = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.55, rimR * 1.9, Math.max(0.018, radius * 0.095)),
      rimMat,
    );
    sp.rotation.x = ang;
    wg.add(sp);
  }

  if (!isEscooter) {
    // Compact drilled brake rotor disc
    const rotorGeo = new THREE.CylinderGeometry(rimR * 0.68, rimR * 0.68, 0.014, 14);
    rotorGeo.rotateZ(Math.PI / 2);
    const rotor = new THREE.Mesh(rotorGeo, _chromeMat);
    rotor.position.x = width * 0.52;
    wg.add(rotor);
  }
  return wg;
}

function buildTwoWheelerModel(
  config: VehicleConfig,
  textures: ProceduralTextures,
  overrideColor?: number,
  paintFinish: CarPaintFinish = 'metallic',
  pearlColorHex?: number,
  rimStyle: RimStyle = 'stock',
  rimColorHex = 0xd0d7e2,
  neonColor?: number | null,
): BuiltVehicle {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const isMoto = config.kind === 'motorcycle';
  const isScooter = config.kind === 'scooter';
  const isEscooter = config.kind === 'escooter';

  const rawColor = overrideColor ?? config.bodyColor;
  const effectiveFinish: CarPaintFinish = isEscooter ? 'matte' : paintFinish;
  const preset = FINISH_PRESETS[effectiveFinish];
  const paintColor = new THREE.Color(rawColor).multiplyScalar(effectiveFinish === 'chrome' ? 1.0 : 0.96);
  const carTex = getCarPaintTextures();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    roughness: isEscooter ? 0.42 : preset.roughness,
    metalness: isEscooter ? 0.52 : Math.max(0.65, preset.metalness),
    clearcoat: isEscooter ? 0.35 : Math.max(0.9, preset.clearcoat),
    clearcoatRoughness: isEscooter ? 0.16 : preset.ccRough,
    clearcoatNormalMap: carTex.clearcoatNormal,
    clearcoatNormalScale: new THREE.Vector2(0.01, 0.01),
    envMapIntensity: isEscooter ? 1.5 : preset.envMul,
  });

  const hasCustomPearl = pearlColorHex !== undefined && effectiveFinish !== 'matte' && effectiveFinish !== 'chrome';
  const pearlCol = hasCustomPearl ? new THREE.Color(pearlColorHex) : computePearlColor(paintColor, new THREE.Color());
  const edgeCol = computeEdgeColor(paintColor, pearlCol, hasCustomPearl, new THREE.Color());
  attachCarPaintShader(paintMat, {
    uCoatStrength: { value: isEscooter ? 0.4 : preset.coat },
    uPearlShift: { value: hasCustomPearl ? Math.max(preset.pearl, 1.0) : preset.pearl },
    uFlakeStrength: { value: isEscooter ? 0.15 : preset.flake },
    uPearlColor: { value: pearlCol },
    uEdgeColor: { value: edgeCol },
    uHasCustomPearl: { value: hasCustomPearl ? 1.0 : 0.0 },
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    roughness: isEscooter ? 0.3 : isScooter ? 0.5 : 0.35,
    metalness: isEscooter ? 0.2 : isScooter ? 0.18 : 0.35,
    emissive: isEscooter ? new THREE.Color(config.accentColor) : new THREE.Color(0x000000),
    emissiveIntensity: isEscooter ? 0.65 : 0,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: isScooter ? 0x6b4428 : 0x1a1c22,
    roughness: 0.72,
    metalness: 0.05,
  });

  const wheelR = isMoto ? 0.34 : isScooter ? 0.23 : 0.14;
  const wheelW = isMoto ? 0.16 : isScooter ? 0.115 : 0.062;
  const frontZ = isMoto ? 0.74 : isScooter ? 0.62 : 0.45;
  const rearZ = isMoto ? -0.72 : isScooter ? -0.58 : -0.45;

  // Soft ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(config.width * 1.95, config.length * 1.45).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  shadow.position.y = 0.032;
  group.add(shadow);

  // Two wheels (front on steering pivot)
  const wheels: THREE.Object3D[] = [];
  const wheelMounts: Array<{ pivot: THREE.Group; radius: number; width: number; isSports: boolean }> = [];
  const frontPivots: THREE.Object3D[] = [];

  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, wheelR, frontZ);
  const wFront = createSlimWheel(wheelR, wheelW, isEscooter ? config.accentColor : rimColorHex, isEscooter, isScooter);
  frontPivot.add(wFront);
  group.add(frontPivot);
  frontPivots.push(frontPivot);
  wheels.push(wFront);
  wheelMounts.push({ pivot: frontPivot, radius: wheelR, width: wheelW, isSports: isMoto });

  const rearPivot = new THREE.Group();
  rearPivot.position.set(0, wheelR, rearZ);
  const wRear = createSlimWheel(wheelR, wheelW * (isMoto ? 1.18 : 1.0), isEscooter ? config.accentColor : rimColorHex, isEscooter, isScooter);
  rearPivot.add(wRear);
  group.add(rearPivot);
  wheels.push(wRear);
  wheelMounts.push({ pivot: rearPivot, radius: wheelR, width: wheelW, isSports: isMoto });

  const brakeLights: THREE.Mesh[] = [];
  const brakeGlowSprites: THREE.Sprite[] = [];
  const brakeGlowPools: THREE.Mesh[] = [];
  const headlightPools: THREE.Mesh[] = [];

  const hlPoolMat = new THREE.MeshBasicMaterial({
    map: textures.glowSprite,
    color: 0xfff4cf,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const hlPool = new THREE.Mesh(
    new THREE.PlaneGeometry(isEscooter ? 1.6 : 2.8, isEscooter ? 3.8 : 6.4).rotateX(-Math.PI / 2),
    hlPoolMat,
  );
  hlPool.position.set(0, 0.04, frontZ + (isEscooter ? 2.1 : 3.4));
  group.add(hlPool);
  headlightPools.push(hlPool);

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    emissive: 0xff1122,
    emissiveIntensity: 1.8,
    roughness: 0.16,
  });

  if (isMoto) {
    // ── PCJ-600 SUPERBIKE ──
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 1.05), _darkTrimMat);
    frame.position.set(0, 0.48, -0.02);
    frame.castShadow = true;
    bodyPivot.add(frame);

    // Engine block & radiator fins
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.56), _chromeMat);
    engine.position.set(0, 0.38, 0.1);
    bodyPivot.add(engine);

    // Sculpted fuel tank
    const tankShape = new THREE.Shape();
    tankShape.moveTo(-0.32, 0);
    tankShape.lineTo(0.28, 0);
    tankShape.quadraticCurveTo(0.38, 0.24, 0.18, 0.32);
    tankShape.quadraticCurveTo(-0.08, 0.36, -0.34, 0.16);
    tankShape.closePath();
    const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    tankGeo.rotateY(-Math.PI / 2);
    tankGeo.translate(0.16, 0.62, 0.16);
    const tank = new THREE.Mesh(tankGeo, paintMat);
    tank.castShadow = true;
    bodyPivot.add(tank);

    // Streamlined front nose fairing cowl
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.52), paintMat);
    fairing.position.set(0, 0.78, 0.58);
    fairing.rotation.x = 0.22;
    fairing.castShadow = true;
    bodyPivot.add(fairing);

    // Lower side belly pans
    for (const sx of [-0.19, 0.19]) {
      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.62), paintMat);
      belly.position.set(sx, 0.44, 0.32);
      belly.rotation.x = -0.18;
      bodyPivot.add(belly);
    }

    // Smoked sport windshield
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.04), _glassMat);
    visor.position.set(0, 1.03, 0.62);
    visor.rotation.x = -0.78;
    bodyPivot.add(visor);

    // Rider seat + sharp upward tail cowl
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.62), seatMat);
    seat.position.set(0, 0.75, -0.26);
    bodyPivot.add(seat);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.52), paintMat);
    tail.position.set(0, 0.87, -0.64);
    tail.rotation.x = -0.24;
    tail.castShadow = true;
    bodyPivot.add(tail);

    // Front inverted forks & rear swingarm
    for (const sx of [-0.11, 0.11]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.64, 8), _chromeMat);
      fork.position.set(sx, 0.6, 0.62);
      fork.rotation.x = -0.34;
      bodyPivot.add(fork);

      const swing = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.56), _darkTrimMat);
      swing.position.set(sx * 1.15, 0.35, -0.44);
      bodyPivot.add(swing);

      // Twin slanted chrome exhaust pipes
      const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.58, 8), _chromeMat);
      exh.rotation.x = Math.PI / 2 - 0.28;
      exh.position.set(sx * 1.65, 0.44, -0.58);
      bodyPivot.add(exh);
    }

    // Handlebars, grips & mirrors
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.74, 8), _darkTrimMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.94, 0.44);
    bodyPivot.add(bar);
    for (const sx of [-0.36, 0.36]) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.02), _darkTrimMat);
      stem.position.set(sx * 0.68, 1.02, 0.54);
      bodyPivot.add(stem);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.03), _chromeMat);
      mir.position.set(sx * 0.78, 1.09, 0.56);
      bodyPivot.add(mir);
    }

    // LED headlight & brake taillight
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.095, 0.05), _headlightMat);
    hl.position.set(0, 0.78, 0.84);
    bodyPivot.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.05), brakeMat);
    tl.position.set(0, 0.93, -0.9);
    bodyPivot.add(tl);
    brakeLights.push(tl);
  } else if (isScooter) {
    // ── FAGGIO SKUTER (Retro Vespa-style) ──
    // Flat floorboard deck
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.78), _darkTrimMat);
    board.position.set(0, 0.25, 0.02);
    board.castShadow = true;
    bodyPivot.add(board);

    // Tall curved front leg shield apron
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.16), paintMat);
    apron.position.set(0, 0.58, 0.42);
    apron.rotation.x = -0.18;
    apron.castShadow = true;
    bodyPivot.add(apron);

    // Cream accent front tie-panel
    const tiePanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.05), accentMat);
    tiePanel.position.set(0, 0.56, 0.5);
    tiePanel.rotation.x = -0.18;
    bodyPivot.add(tiePanel);

    // Front fender dome over front wheel
    const fFender = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), paintMat);
    fFender.scale.set(0.75, 0.85, 1.15);
    fFender.position.set(0, 0.26, frontZ);
    bodyPivot.add(fFender);

    // Rounded rear engine body pods
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.44, 0.76), paintMat);
    rearBody.position.set(0, 0.48, -0.44);
    rearBody.castShadow = true;
    bodyPivot.add(rearBody);
    for (const sx of [-0.26, 0.26]) {
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), paintMat);
      pod.scale.set(0.48, 0.85, 1.65);
      pod.position.set(sx, 0.44, -0.48);
      bodyPivot.add(pod);
    }

    // Plush brown leather seat
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.62), seatMat);
    seat.position.set(0, 0.75, -0.34);
    seat.castShadow = true;
    bodyPivot.add(seat);

    // Chrome rear luggage rack
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.24), _chromeMat);
    rack.position.set(0, 0.72, -0.78);
    bodyPivot.add(rack);

    // Steering column + painted handlebar cowl + round retro chrome headlight
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.46, 8), _chromeMat);
    col.position.set(0, 0.78, 0.48);
    col.rotation.x = -0.14;
    bodyPivot.add(col);

    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.2), paintMat);
    cowl.position.set(0, 0.99, 0.45);
    bodyPivot.add(cowl);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 8), _chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.99, 0.42);
    bodyPivot.add(bar);

    for (const sx of [-0.28, 0.28]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), _chromeMat);
      stem.position.set(sx, 1.1, 0.42);
      bodyPivot.add(stem);
      const mir = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10), _chromeMat);
      mir.rotation.x = Math.PI / 2;
      mir.position.set(sx, 1.2, 0.42);
      bodyPivot.add(mir);
    }

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), _headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.99, 0.56);
    bodyPivot.add(hl);

    // Exhaust & red taillight
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.44, 8), _chromeMat);
    exh.rotation.x = Math.PI / 2;
    exh.position.set(0.28, 0.24, -0.58);
    bodyPivot.add(exh);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.05), brakeMat);
    tl.position.set(0, 0.58, -0.83);
    bodyPivot.add(tl);
    brakeLights.push(tl);
  } else {
    // ── VOLT HULAJNOGA (Electric Kick Scooter) ──
    // Sleek battery deck + anti-slip mat
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.065, 0.72), paintMat);
    deck.position.set(0, 0.14, 0);
    deck.castShadow = true;
    bodyPivot.add(deck);

    const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f1217, roughness: 0.95 });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.62), gripMat);
    grip.position.set(0, 0.178, -0.02);
    bodyPivot.add(grip);

    // Glowing LED battery accent side strips (high visibility on sidewalks!)
    for (const sx of [-0.105, 0.105]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.56), accentMat);
      strip.position.set(sx, 0.14, 0);
      bodyPivot.add(strip);
    }

    // Rear curved fender with red LED brake strip
    const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.03, 0.22), paintMat);
    rearFender.position.set(0, 0.3, -0.44);
    rearFender.rotation.x = 0.22;
    bodyPivot.add(rearFender);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.026, 0.026), brakeMat);
    tl.position.set(0, 0.28, -0.55);
    bodyPivot.add(tl);
    brakeLights.push(tl);

    // Angled neck bracket connecting deck to front folding stem
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.16), paintMat);
    neck.position.set(0, 0.22, 0.37);
    neck.rotation.x = 0.52;
    bodyPivot.add(neck);

    // Front fork blades
    for (const sx of [-0.042, 0.042]) {
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.26, 0.04), paintMat);
      fork.position.set(sx, 0.26, 0.44);
      fork.rotation.x = -0.14;
      bodyPivot.add(fork);
    }

    // Tall slender folding handlebar stem
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.92, 8), paintMat);
    stem.position.set(0, 0.72, 0.38);
    stem.rotation.x = -0.14;
    stem.castShadow = true;
    bodyPivot.add(stem);

    // Bright accent collar ring on the stem
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 8), accentMat);
    collar.position.set(0, 0.44, 0.42);
    collar.rotation.x = -0.14;
    bodyPivot.add(collar);

    // Handlebar crossbar & rubber grips
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 8), _darkTrimMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.15, 0.32);
    bodyPivot.add(bar);

    for (const sx of [-0.22, 0.22]) {
      const g = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8), gripMat);
      g.rotation.z = Math.PI / 2;
      g.position.set(sx, 1.15, 0.32);
      bodyPivot.add(g);
    }

    // Digital dashboard & round front LED headlight
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.04, 0.07),
      new THREE.MeshStandardMaterial({ color: 0x0b1118, emissive: 0x26e6ff, emissiveIntensity: 0.7, roughness: 0.2 }),
    );
    dash.position.set(0, 1.175, 0.31);
    dash.rotation.x = -0.5;
    bodyPivot.add(dash);

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 10), _headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 1.11, 0.36);
    bodyPivot.add(hl);
  }

  // Optional neon underglow (bikes look awesome with neon strips!)
  const resolvedNeon: number | null =
    neonColor !== undefined ? neonColor : isEscooter ? config.accentColor : null;
  const initNeonCol = resolvedNeon !== null && resolvedNeon >= 0 ? resolvedNeon : 0x26e6ff;
  const underglowGroup = new THREE.Group();
  const underglowPoolMat = new THREE.MeshBasicMaterial({
    map: textures.glowSprite,
    color: initNeonCol,
    transparent: true,
    opacity: isEscooter ? 0.36 : 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const underPool = new THREE.Mesh(
    new THREE.PlaneGeometry(config.width * 2.1, config.length * 1.15).rotateX(-Math.PI / 2),
    underglowPoolMat,
  );
  underPool.position.y = 0.044;
  underglowGroup.add(underPool);
  const underglowTubeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initNeonCol).multiplyScalar(1.6),
    toneMapped: false,
  });
  const underTube = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, config.length * 0.52), underglowTubeMat);
  underTube.position.set(0, isEscooter ? 0.11 : 0.24, 0);
  underglowGroup.add(underTube);
  underglowGroup.visible = resolvedNeon !== null;
  group.add(underglowGroup);

  // Articulated NPC rider mounted to bodyPivot (leans naturally with the bike in traffic!)
  const npcRider = new THREE.Group();
  const riderJackets = [0x1b202b, 0x9b1d35, 0x155e75, 0xc2410c, 0x3b2f63, 0x166534, 0x4b5563];
  const riderPick = Math.abs(Math.floor((rawColor * 13 + config.width * 97) % riderJackets.length));
  const riderJacketMat = new THREE.MeshStandardMaterial({
    color: isMoto ? riderJackets[riderPick] : isScooter ? 0x26b5c8 : 0x334155,
    roughness: isMoto ? 0.42 : 0.72,
    metalness: isMoto ? 0.18 : 0.04,
  });
  const riderPantsMat = new THREE.MeshStandardMaterial({ color: 0x1d2433, roughness: 0.82 });
  const riderSkinMat = new THREE.MeshStandardMaterial({ color: 0xd6a17c, roughness: 0.62 });
  const riderBootMat = new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.45, metalness: 0.12 });
  const riderHelmetMat = new THREE.MeshPhysicalMaterial({
    color: isMoto ? rawColor : 0xf4f1ea,
    roughness: 0.16,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const riderVisorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b101b,
    roughness: 0.06,
    metalness: 0.85,
    clearcoat: 1.0,
  });

  if (isMoto) {
    // Forward-tucked sportbike rider with racing helmet, gloved arms on bars & boots on rearsets
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.24), riderPantsMat);
    hips.position.set(0, 0.84, -0.25);
    npcRider.add(hips);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.22), riderJacketMat);
    torso.position.set(0, 1.10, -0.14);
    torso.rotation.x = 0.42;
    torso.castShadow = true;
    npcRider.add(torso);

    // Racing spine hump & collar
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.44, 0.235), accentMat);
    stripe.position.set(0, 1.11, -0.14);
    stripe.rotation.x = 0.42;
    npcRider.add(stripe);

    // Full-face glossy racing helmet + dark tinted visor
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), riderHelmetMat);
    helmet.scale.set(0.95, 1.02, 1.12);
    helmet.position.set(0, 1.40, 0.02);
    helmet.castShadow = true;
    npcRider.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.095, 0.09), riderVisorMat);
    visor.position.set(0, 1.395, 0.13);
    visor.rotation.x = 0.18;
    npcRider.add(visor);

    for (const sx of [-1, 1]) {
      // Arms reaching forward from shoulders to handlebar grips
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.34, 8), riderJacketMat);
      upperArm.position.set(sx * 0.22, 1.14, 0.06);
      upperArm.rotation.set(1.12, 0, sx * 0.18);
      npcRider.add(upperArm);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.32, 8), riderJacketMat);
      forearm.position.set(sx * 0.29, 1.00, 0.28);
      forearm.rotation.set(1.32, 0, sx * 0.12);
      npcRider.add(forearm);

      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 6), riderBootMat);
      glove.position.set(sx * 0.31, 0.94, 0.42);
      npcRider.add(glove);

      // Thighs hugging tank + shins down to footpegs
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.38, 8), riderPantsMat);
      thigh.position.set(sx * 0.18, 0.74, -0.08);
      thigh.rotation.set(-0.98, 0, sx * -0.14);
      npcRider.add(thigh);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.38, 8), riderPantsMat);
      shin.position.set(sx * 0.20, 0.50, -0.10);
      shin.rotation.set(0.32, 0, 0);
      npcRider.add(shin);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.20), riderBootMat);
      boot.position.set(sx * 0.20, 0.34, -0.14);
      npcRider.add(boot);
    }
  } else if (isScooter) {
    // Upright seated Vespa/Faggio scooter rider
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.26), riderPantsMat);
    hips.position.set(0, 0.86, -0.32);
    npcRider.add(hips);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.22), riderJacketMat);
    torso.position.set(0, 1.15, -0.30);
    torso.rotation.x = 0.08;
    torso.castShadow = true;
    npcRider.add(torso);

    const neckSc = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.10, 8), riderSkinMat);
    neckSc.position.set(0, 1.41, -0.27);
    npcRider.add(neckSc);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 10), riderSkinMat);
    head.position.set(0, 1.50, -0.26);
    npcRider.add(head);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      riderHelmetMat,
    );
    helmet.position.set(0, 1.515, -0.27);
    npcRider.add(helmet);

    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.58, 8), riderJacketMat);
      arm.position.set(sx * 0.24, 1.14, 0.06);
      arm.rotation.set(1.25, 0, sx * 0.12);
      npcRider.add(arm);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.054, 0.38, 8), riderPantsMat);
      thigh.position.set(sx * 0.12, 0.78, -0.08);
      thigh.rotation.set(-1.35, 0, 0);
      npcRider.add(thigh);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.42, 8), riderPantsMat);
      shin.position.set(sx * 0.12, 0.50, 0.08);
      npcRider.add(shin);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.07, 0.18), riderBootMat);
      shoe.position.set(sx * 0.12, 0.32, 0.12);
      npcRider.add(shoe);
    }
  } else {
    // Standing electric scooter commuter
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.20), riderJacketMat);
    torso.position.set(0, 1.24, -0.06);
    torso.rotation.x = 0.08;
    npcRider.add(torso);

    const neckEsc = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.10, 8), riderSkinMat);
    neckEsc.position.set(0, 1.50, -0.05);
    npcRider.add(neckEsc);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), riderSkinMat);
    head.position.set(0, 1.59, -0.04);
    npcRider.add(head);

    const hairEsc = new THREE.Mesh(
      new THREE.SphereGeometry(0.124, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      riderHelmetMat,
    );
    hairEsc.position.set(0, 1.605, -0.05);
    npcRider.add(hairEsc);

    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.76, 8), riderPantsMat);
      leg.position.set(sx * 0.08, 0.58, sx > 0 ? 0.02 : -0.10);
      npcRider.add(leg);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.48, 8), riderJacketMat);
      arm.position.set(sx * 0.19, 1.25, 0.14);
      arm.rotation.set(1.22, 0, sx * 0.06);
      npcRider.add(arm);
    }
  }
  npcRider.userData.noDeform = true;
  npcRider.visible = false;
  bodyPivot.add(npcRider);

  const spoilerMount = new THREE.Group();
  bodyPivot.add(spoilerMount);

  return {
    group,
    bodyPivot,
    paintMat,
    wheels,
    wheelMounts,
    frontPivots,
    spoilerMount,
    spoilerMeta: { wid: config.width, halfL: config.length * 0.5, rideY: wheelR, trunkH: 0 },
    underglowGroup,
    underglowPoolMat,
    underglowTubeMat,
    defaultRimStyle: rimStyle,
    defaultRimColor: rimColorHex,
    defaultSpoilerStyle: 'none',
    defaultNeonColor: resolvedNeon,
    brakeLights,
    brakeGlowSprites,
    brakeGlowPools,
    headlightPools,
    npcRider,
  };
}

export function buildVehicleModel(
  config: VehicleConfig,
  textures: ProceduralTextures,
  overrideColor?: number,
  paintFinish: CarPaintFinish = 'metallic',
  pearlColorHex?: number,
  rimStyle: RimStyle = 'stock',
  rimColorHex = 0xd0d7e2,
  spoilerStyle?: SpoilerStyle,
  neonColor?: number | null,
): BuiltVehicle {
  if (config.kind === 'motorcycle' || config.kind === 'scooter' || config.kind === 'escooter') {
    return buildTwoWheelerModel(config, textures, overrideColor, paintFinish, pearlColorHex, rimStyle, rimColorHex, neonColor);
  }
  if (!_tireMat.normalMap) {
    _tireMat.normalMap = textures.tireNormal;
    _tireMat.normalScale.set(0.38, 0.38);
    _tireMat.needsUpdate = true;
  }
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const rawColor = overrideColor ?? config.bodyColor;
  const isPolice = config.kind === 'police';
  const isAmbulance = config.kind === 'ambulance';
  const isBus = config.kind === 'bus';
  const isSuv = config.kind === 'suv' || isAmbulance || isBus;
  const isSports = config.kind === 'sports';
  const effectiveFinish: CarPaintFinish = isPolice || isAmbulance ? 'metallic' : paintFinish;
  const preset = FINISH_PRESETS[effectiveFinish];
  const paintColor = new THREE.Color(rawColor).multiplyScalar(effectiveFinish === 'chrome' ? 1.0 : 0.95);
  const carTex = getCarPaintTextures();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    roughness: preset.roughness,
    roughnessMap: carTex.flakeRough,
    metalness: isPolice ? 0.68 : isSports ? Math.max(0.84, preset.metalness) : preset.metalness,
    normalMap: carTex.flakeNormal,
    normalScale: new THREE.Vector2(0.015, 0.015),
    clearcoat: preset.clearcoat,
    clearcoatRoughness: isSports ? Math.min(0.018, preset.ccRough) : preset.ccRough,
    clearcoatNormalMap: carTex.clearcoatNormal,
    clearcoatNormalScale: new THREE.Vector2(0.01, 0.01),
    reflectivity: 1.0,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xffffff),
    envMapIntensity: isSports ? Math.max(2.55, preset.envMul * 0.98) : preset.envMul * 0.96,
  });

  const hasCustomPearl = pearlColorHex !== undefined && effectiveFinish !== 'matte' && effectiveFinish !== 'chrome';
  const pearlCol = hasCustomPearl ? new THREE.Color(pearlColorHex) : computePearlColor(paintColor, new THREE.Color());
  const edgeCol = computeEdgeColor(paintColor, pearlCol, hasCustomPearl, new THREE.Color());
  attachCarPaintShader(paintMat, {
    uCoatStrength: { value: isSports ? preset.coat * 1.15 : preset.coat },
    uPearlShift: { value: hasCustomPearl ? Math.max(preset.pearl, 1.15) : preset.pearl },
    uFlakeStrength: { value: preset.flake },
    uPearlColor: { value: pearlCol },
    uEdgeColor: { value: edgeCol },
    uHasCustomPearl: { value: hasCustomPearl ? 1.0 : 0.0 },
  });

  const accentMat = createVehicleClearcoatMaterial(config.accentColor, {
    roughness: 0.14,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    coatStrength: 0.96,
    pearlShift: 0.25,
    flakeStrength: 0.45,
    envMapIntensity: 2.1,
  });

  const len = config.length;
  const wid = config.width;
  const halfL = len / 2;
  const wheelR = isSuv ? 0.44 : 0.37;
  const wheelW = isSports ? 0.34 : 0.29;
  const rideY = wheelR + (isSuv ? 0.14 : 0.06);
  const bevelT = 0.06;
  const bevelS = 0.05;
  // REAL outer front/rear face Z taking ExtrudeGeometry bevel into account!
  const rearFaceZ = -halfL - bevelS - 0.015;
  const frontFaceZ = halfL + bevelS + 0.015;

  // Soft ground contact shadow directly underneath (polygonOffset prevents road z-fighting!)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(wid * 1.72, len * 1.48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.90,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  shadow.position.y = 0.034;
  group.add(shadow);

  const hoodH = isSuv ? 0.68 : isSports ? 0.46 : 0.56;
  const beltH = isSuv ? 0.8 : isSports ? 0.56 : 0.64;
  const trunkH = isSuv ? 0.78 : isSports ? 0.59 : 0.64;

  if (isBus) {
    // True flat-front low-floor City Transit Bus (no sloped car hood!)
    const busFloorY = wheelR * 0.72;
    const lowerH = 1.02;
    const winH = 1.12;
    const headerH = 0.46;
    const totalH = lowerH + winH + headerH; // ~2.60m tall body above skirt

    // Side profile ExtrudeGeometry with gentle aerodynamic top windshield brow
    const busShape = new THREE.Shape();
    busShape.moveTo(-halfL + 0.04, 0);
    busShape.lineTo(halfL - 0.04, 0);
    busShape.quadraticCurveTo(halfL, 0.08, halfL, 0.25);
    busShape.lineTo(halfL, lowerH + 0.12);
    busShape.lineTo(halfL - 0.18, totalH - 0.18);
    busShape.quadraticCurveTo(halfL - 0.28, totalH, halfL - 0.55, totalH);
    busShape.lineTo(-halfL + 0.22, totalH);
    busShape.quadraticCurveTo(-halfL, totalH, -halfL, totalH - 0.22);
    busShape.lineTo(-halfL, 0.18);
    busShape.quadraticCurveTo(-halfL, 0, -halfL + 0.04, 0);

    const busLowerShape = new THREE.Shape();
    busLowerShape.moveTo(-halfL + 0.04, 0);
    busLowerShape.lineTo(halfL - 0.04, 0);
    busLowerShape.quadraticCurveTo(halfL, 0.08, halfL, 0.22);
    busLowerShape.lineTo(halfL, lowerH);
    busLowerShape.lineTo(-halfL, lowerH);
    busLowerShape.lineTo(-halfL, 0.18);
    busLowerShape.quadraticCurveTo(-halfL, 0, -halfL + 0.04, 0);

    const busW = wid - 0.12;
    const lowerGeo = new THREE.ExtrudeGeometry(busLowerShape, {
      depth: busW,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 2,
    });
    lowerGeo.translate(0, 0, -busW / 2);
    lowerGeo.rotateY(-Math.PI / 2);
    const lowerBody = new THREE.Mesh(lowerGeo, paintMat);
    lowerBody.position.y = busFloorY;
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    bodyPivot.add(lowerBody);

    // Cream/ivory upper roof crown & belt-rail molding
    const roofBox = new THREE.Mesh(
      new THREE.BoxGeometry(wid - 0.08, headerH, len - 0.42),
      accentMat,
    );
    roofBox.position.set(0, busFloorY + lowerH + winH + headerH * 0.48, -0.14);
    roofBox.castShadow = true;
    bodyPivot.add(roofBox);

    // Sloped front roof brow cap
    const browCap = new THREE.Mesh(
      new THREE.BoxGeometry(wid - 0.12, 0.42, 0.56),
      accentMat,
    );
    browCap.position.set(0, busFloorY + totalH - 0.24, halfL - 0.22);
    browCap.rotation.x = 0.22;
    bodyPivot.add(browCap);

    // Rear solid engine wall (behind last window)
    const rearWall = new THREE.Mesh(
      new THREE.BoxGeometry(wid - 0.1, winH + 0.1, 0.95),
      paintMat,
    );
    rearWall.position.set(0, busFloorY + lowerH + winH * 0.5, -halfL + 0.48);
    bodyPivot.add(rearWall);

    // Interior cabin floor, ceiling light strip, driver cockpit & passenger seat rows
    const cabinFloor = new THREE.Mesh(
      new THREE.BoxGeometry(wid - 0.35, 0.08, len - 0.6),
      _darkTrimMat,
    );
    cabinFloor.position.set(0, busFloorY + lowerH - 0.08, -0.05);
    bodyPivot.add(cabinFloor);

    // Protected interior group so crash deformation never distorts seats or passengers
    const interiorGroup = new THREE.Group();
    interiorGroup.userData.noDeform = true;
    bodyPivot.add(interiorGroup);

    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e4d78, roughness: 0.76, metalness: 0.08 });
    const seatFrameMat = new THREE.MeshStandardMaterial({ color: 0x262e3d, roughness: 0.55, metalness: 0.45 });
    const railYellowMat = new THREE.MeshStandardMaterial({ color: 0xffca3a, roughness: 0.32, metalness: 0.25 });
    const seatPedGeo = new THREE.BoxGeometry(0.42, 0.24, 0.30);
    const seatCushGeo = new THREE.BoxGeometry(0.48, 0.075, 0.40);
    const seatBackGeo = new THREE.BoxGeometry(0.46, 0.52, 0.08);
    const seatHeadGeo = new THREE.BoxGeometry(0.36, 0.14, 0.09);
    const poleGeo = new THREE.CylinderGeometry(0.022, 0.022, winH + 0.15, 6);
    const seatBaseY = busFloorY + lowerH - 0.04;
    const seatTopY = seatBaseY + 0.25;

    for (let row = 0; row < 7; row++) {
      const sz = halfL - 2.15 - row * 1.04;
      for (const sx of [-wid * 0.29, wid * 0.29]) {
        const ped = new THREE.Mesh(seatPedGeo, seatFrameMat);
        ped.position.set(sx, seatBaseY + 0.10, sz - 0.02);
        const cush = new THREE.Mesh(seatCushGeo, seatMat);
        cush.position.set(sx, seatTopY - 0.03, sz);
        const back = new THREE.Mesh(seatBackGeo, seatMat);
        back.position.set(sx, seatTopY + 0.25, sz - 0.18);
        back.rotation.x = -0.10;
        const headPad = new THREE.Mesh(seatHeadGeo, seatFrameMat);
        headPad.position.set(sx, seatTopY + 0.52, sz - 0.21);
        interiorGroup.add(ped, cush, back, headPad);

        // Realistic seated passengers visible through panoramic windows (~55% occupancy)
        if ((row * 3 + (sx > 0 ? 1 : 0)) % 5 !== 0) {
          const seed = row * 11 + (sx > 0 ? 5 : 2);
          const passenger = buildSeatedPassenger(seed);
          passenger.position.set(sx, seatTopY, sz + 0.02);
          interiorGroup.add(passenger);
        }
      }
      if (row % 2 === 0) {
        const pole = new THREE.Mesh(poleGeo, railYellowMat);
        pole.position.set(0.22, busFloorY + lowerH + winH * 0.5, sz);
        interiorGroup.add(pole);
      }
    }

    // Wraparound tinted glass greenhouse + crisp window pillars + 2 curb-side folding glass doors
    const glassBand = new THREE.Mesh(
      new THREE.BoxGeometry(wid - 0.18, winH + 0.04, len - 1.15),
      _glassMat,
    );
    glassBand.position.set(0, busFloorY + lowerH + winH * 0.5, -0.15);
    bodyPivot.add(glassBand);

    // Panoramic front bus windshield (angled slightly back at top)
    const frontWindshield = new THREE.Mesh(
      new THREE.BoxGeometry(wid - 0.22, winH + 0.22, 0.14),
      _glassMat,
    );
    frontWindshield.position.set(0, busFloorY + lowerH + winH * 0.52, halfL - 0.08);
    frontWindshield.rotation.x = -0.11;
    bodyPivot.add(frontWindshield);

    // Front A-pillars & black window rubber frame
    for (const sx of [-wid * 0.45, wid * 0.45]) {
      const aCol = new THREE.Mesh(new THREE.BoxGeometry(0.14, winH + 0.35, 0.18), _darkTrimMat);
      aCol.position.set(sx, busFloorY + lowerH + winH * 0.55, halfL - 0.08);
      aCol.rotation.x = -0.11;
      bodyPivot.add(aCol);

      // Tall forward-mounted commercial bus side mirror
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.05), _darkTrimMat);
      stalk.position.set(sx + Math.sign(sx) * 0.14, busFloorY + lowerH + winH * 0.72, halfL + 0.14);
      const mirHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.18), _darkTrimMat);
      mirHead.position.set(sx + Math.sign(sx) * 0.28, busFloorY + lowerH + winH * 0.62, halfL + 0.22);
      bodyPivot.add(stalk, mirHead);
    }

    // Divided passenger window mullions on both sides
    for (let pi = 0; pi <= 6; pi++) {
      const pz = halfL - 1.15 - pi * 1.18;
      for (const sx of [-wid * 0.465, wid * 0.465]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.09, winH + 0.08, 0.13), _darkTrimMat);
        mullion.position.set(sx, busFloorY + lowerH + winH * 0.5, pz);
        bodyPivot.add(mullion);
      }
    }

    // 2 Curb-side folding double passenger doors (+X side, front & center bays)
    for (const dz of [halfL - 1.75, -0.45]) {
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, lowerH + winH - 0.22, 1.16), _darkTrimMat);
      doorFrame.position.set(wid * 0.475, busFloorY + (lowerH + winH) * 0.5 - 0.05, dz);
      const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.1, lowerH + winH - 0.42, 0.98), _glassMat);
      doorGlass.position.set(wid * 0.482, busFloorY + (lowerH + winH) * 0.5 - 0.02, dz);
      const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.11, lowerH + winH - 0.3, 0.045), railYellowMat);
      doorSeam.position.set(wid * 0.485, busFloorY + (lowerH + winH) * 0.5 - 0.04, dz);
      bodyPivot.add(doorFrame, doorGlass, doorSeam);
    }

    // Crisp LED Route Destination Marquee ("102 • OCEAN DR") recessed into front roof brow
    const ledCv = document.createElement('canvas');
    ledCv.width = 256;
    ledCv.height = 56;
    const lctx = ledCv.getContext('2d');
    if (lctx) {
      lctx.fillStyle = '#070b10';
      lctx.fillRect(0, 0, 256, 56);
      lctx.strokeStyle = '#263244';
      lctx.lineWidth = 4;
      lctx.strokeRect(2, 2, 252, 52);
      lctx.fillStyle = '#ffb82e';
      lctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
      lctx.textAlign = 'center';
      lctx.textBaseline = 'middle';
      lctx.fillText('EXP 102 OCEAN', 128, 29);
    }
    const ledTex = new THREE.CanvasTexture(ledCv);
    ledTex.colorSpace = THREE.SRGBColorSpace;
    const ledBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.34, 0.08),
      [
        _darkTrimMat,
        _darkTrimMat,
        _darkTrimMat,
        _darkTrimMat,
        new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false }),
        _darkTrimMat,
      ],
    );
    ledBoard.position.set(0, busFloorY + totalH - 0.24, halfL - 0.04);
    bodyPivot.add(ledBoard);

    // Side accent belt stripe, glowing Express cyan LED light strips & chrome rear exhaust tips
    const busStripe = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.04, 0.14, len - 0.18), accentMat);
    busStripe.position.set(0, busFloorY + lowerH * 0.42, 0);
    bodyPivot.add(busStripe);

    const busLedMat = new THREE.MeshBasicMaterial({ color: 0x3ef2ff, toneMapped: false });
    for (const sx of [-wid * 0.485, wid * 0.485]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, len - 0.9), busLedMat);
      strip.position.set(sx, busFloorY + lowerH * 0.92, -0.05);
      bodyPivot.add(strip);
    }
    for (const ex of [-0.55, 0.55]) {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.24, 10).rotateX(Math.PI / 2), _rimMat);
      tip.position.set(ex, busFloorY + 0.16, -halfL - 0.06);
      bodyPivot.add(tip);
    }
    // Sleek front express splitter lip
    const busLip = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.14, 0.09, 0.32), _diffuserMat);
    busLip.position.set(0, busFloorY + 0.06, halfL + 0.05);
    bodyPivot.add(busLip);

    for (const az of [1.45, -1.85]) {
      const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.26, 2.35), accentMat);
      acPod.position.set(0, busFloorY + totalH + 0.12, az);
      const acVent = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 1.85), _darkTrimMat);
      acVent.position.set(0, busFloorY + totalH + 0.25, az);
      bodyPivot.add(acPod, acVent);
    }
  } else {
  // Lower chassis side profile (sculpted sloped hood & aggressive rear)
  const shape = new THREE.Shape();
  shape.moveTo(-halfL + 0.08, 0);
  shape.lineTo(halfL - 0.08, 0);
  shape.quadraticCurveTo(halfL, 0.06, halfL, 0.2);
  shape.lineTo(halfL - 0.05, hoodH * 0.82);
  shape.quadraticCurveTo(halfL - 0.36, hoodH, halfL - 1.05, beltH);
  shape.lineTo(-halfL + 0.82, beltH);
  shape.quadraticCurveTo(-halfL + 0.18, trunkH, -halfL, trunkH * 0.82);
  shape.lineTo(-halfL, 0.16);
  shape.quadraticCurveTo(-halfL, 0, -halfL + 0.08, 0);

  const bodyDepth = wid - 0.18;
  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: bodyDepth,
    bevelEnabled: true,
    bevelThickness: bevelT,
    bevelSize: bevelS,
    bevelSegments: 3,
  });
  hullGeo.translate(0, 0, -bodyDepth / 2);
  hullGeo.rotateY(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, paintMat);
  hull.position.y = rideY;
  hull.castShadow = true;
  hull.receiveShadow = true;
  bodyPivot.add(hull);

  // Wide fender haunches / side skirts + chrome door molding & side-marker LEDs
  for (const sx of [-wid * 0.48, wid * 0.48]) {
    const sign = Math.sign(sx);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, len * 0.58), _diffuserMat);
    skirt.position.set(sx, rideY + 0.06, 0);
    bodyPivot.add(skirt);

    const sideChrome = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.032, len * 0.52), _chromeMat);
    sideChrome.position.set(sign * (wid * 0.478), rideY + beltH * 0.38, 0.02);
    bodyPivot.add(sideChrome);

    // Subtle glowing amber front / crimson rear side-marker LEDs
    const fMarker = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.16), _amberMarkerMat);
    fMarker.position.set(sign * (wid * 0.482), rideY + 0.28, halfL * 0.78);
    bodyPivot.add(fMarker);

    const rMarker = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.16), _redMarkerMat);
    rMarker.position.set(sign * (wid * 0.482), rideY + 0.3, -halfL * 0.8);
    bodyPivot.add(rMarker);
  }
  if (isSports) {
    // Hood vent & rear engine louvers
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.38, 0.04, 0.52), _darkTrimMat);
    hoodVent.position.set(0, rideY + hoodH + 0.03, halfL * 0.48);
    hoodVent.rotation.x = 0.08;
    bodyPivot.add(hoodVent);
  }

  // Police crisp white doors & roof panel
  if (isPolice) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.02, beltH * 0.72, len * 0.4), accentMat);
    door.position.set(0, rideY + beltH * 0.46, -0.05);
    door.castShadow = false;
    bodyPivot.add(door);
  }

  // Ambulance crimson waist stripe & medical Red Cross emblems on sides
  if (isAmbulance) {
    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.04, 0.16, len * 0.92), accentMat);
    sideStripe.position.set(0, rideY + beltH * 0.45, 0);
    bodyPivot.add(sideStripe);

    for (const sx of [-wid * 0.505, wid * 0.505]) {
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.14), accentMat);
      vBar.position.set(sx, rideY + beltH + 0.24, -halfL * 0.34);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.42), accentMat);
      hBar.position.set(sx, rideY + beltH + 0.24, -halfL * 0.34);
      bodyPivot.add(vBar, hBar);
    }
  }

  // Center racing stripe
  if (config.hasStripe) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, len * 0.9), accentMat);
    stripe.position.set(0, rideY + beltH + 0.025, 0);
    bodyPivot.add(stripe);
  }
  }

  // Cabin greenhouse with recessed dark glass + visible A/C pillars + interior seats!
  const cabLenFront = isSuv ? 0.88 : isSports ? 0.72 : 0.8;
  const cabLenRear = isSuv ? -halfL + 0.25 : isSports ? -halfL + 0.78 : -halfL + 0.72;
  const cabH = isSuv ? 0.62 : isSports ? 0.46 : 0.54;
  const cabW = wid * 0.79;
  const roofTopF = cabLenFront - (isSports ? 0.72 : 0.5);
  const roofTopR = cabLenRear + (isSuv ? 0.2 : 0.58);
  const roofLen = Math.max(0.72, roofTopF - roofTopR);
  const roofZ = (roofTopF + roofTopR) / 2;

  if (!isBus) {
  // Interior headrests, steering wheel & dashboard visible clearly through tinted automotive glass
  const driverSeatX = -0.35;
  const driverSeatZ = isSports ? -0.06 : isSuv ? 0.04 : 0.0;
  for (const sx of [-0.35, 0.35]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.14), _interiorMat);
    seat.position.set(sx, rideY + beltH + 0.14, driverSeatZ - 0.12);
    bodyPivot.add(seat);
  }
  const dash = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.68, 0.18, 0.34), _interiorMat);
  dash.position.set(0, rideY + beltH + 0.09, cabLenFront - 0.32);
  bodyPivot.add(dash);
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 7, 14), _darkTrimMat);
  steerWheel.position.set(driverSeatX, rideY + beltH + 0.19, cabLenFront - 0.44);
  steerWheel.rotation.x = 0.38;
  bodyPivot.add(steerWheel);

  const cabShape = new THREE.Shape();
  cabShape.moveTo(cabLenRear, 0);
  cabShape.lineTo(cabLenFront, 0);
  cabShape.lineTo(cabLenFront - (isSports ? 0.72 : 0.5), cabH);
  cabShape.lineTo(cabLenRear + (isSuv ? 0.2 : 0.58), cabH);
  cabShape.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: cabW,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  cabGeo.translate(0, 0, -cabW / 2);
  cabGeo.rotateY(-Math.PI / 2);
  const cabin = new THREE.Mesh(cabGeo, _glassMat);
  cabin.position.y = rideY + beltH - 0.02;
  cabin.renderOrder = 3;
  bodyPivot.add(cabin);

  // Body-color roof cap & crisp A/B/C pillars framing the windows
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(cabW + 0.05, 0.08, roofLen + 0.05),
    isPolice ? accentMat : paintMat,
  );
  roofCap.position.set(0, rideY + beltH + cabH, roofZ);
  roofCap.castShadow = false;
  bodyPivot.add(roofCap);

  // Subtle crowned roof skin + shark-fin antenna for authentic automotive silhouette
  const roofCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(cabW * 0.48, cabW * 0.52, roofLen + 0.04, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2),
    isPolice ? accentMat : paintMat,
  );
  roofCrown.scale.set(1.0, 0.08, 1.0);
  roofCrown.position.set(0, rideY + beltH + cabH + 0.035, roofZ);
  bodyPivot.add(roofCrown);

  if (!isPolice && !isAmbulance) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), isPolice ? accentMat : paintMat);
    fin.scale.set(0.55, 1.0, 1.9);
    fin.position.set(0, rideY + beltH + cabH + 0.1, roofTopR + 0.22);
    fin.rotation.x = -0.35;
    bodyPivot.add(fin);
  }

  // Windshield wiper blades tucked at cowl base
  for (const wx of [-0.26, 0.18]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.02, 0.025), _darkTrimMat);
    wiper.position.set(wx, rideY + beltH + 0.025, cabLenFront - 0.04);
    wiper.rotation.y = 0.14;
    bodyPivot.add(wiper);
  }

  // Exterior A-, B-, and C-pillars so cabin roof reads solidly attached
  const pillarMat = isPolice ? accentMat : paintMat;
  for (const sx of [-cabW / 2 - 0.012, cabW / 2 + 0.012]) {
    const sign = Math.sign(sx);
    const aLen = Math.hypot(cabLenFront - roofTopF, cabH);
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, aLen, 0.075), pillarMat);
    aPillar.position.set(sx, rideY + beltH + cabH * 0.49, (cabLenFront + roofTopF) * 0.5);
    aPillar.rotation.x = -Math.atan2(cabLenFront - roofTopF, cabH);
    bodyPivot.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, cabH, 0.085), _darkTrimMat);
    bPillar.position.set(sx, rideY + beltH + cabH * 0.49, roofZ + 0.08);
    bodyPivot.add(bPillar);

    const cLen = Math.hypot(roofTopR - cabLenRear, cabH);
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, cLen, 0.12), pillarMat);
    cPillar.position.set(sx, rideY + beltH + cabH * 0.49, (roofTopR + cabLenRear) * 0.5);
    cPillar.rotation.x = Math.atan2(roofTopR - cabLenRear, cabH);
    bodyPivot.add(cPillar);

    // Sleek recessed door handle cup + sculpted bar handle
    const handleCup = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.078, 0.24), _darkTrimMat);
    handleCup.position.set(sign * (wid * 0.486), rideY + beltH - 0.13, roofZ - 0.12);
    bodyPivot.add(handleCup);
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.16, 4, 8).rotateX(Math.PI / 2), paintMat);
    handle.position.set(sign * (wid * 0.498), rideY + beltH - 0.13, roofZ - 0.12);
    bodyPivot.add(handle);

    // Vertical dark door panel shutline seam for realistic automotive panel breaks
    const seamZ = cabLenFront - 0.36;
    const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.014, beltH * 0.78, 0.012), _darkTrimMat);
    doorSeam.position.set(sign * (wid * 0.486), rideY + beltH * 0.44, seamZ);
    bodyPivot.add(doorSeam);

    const beltChrome = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.022, cabLenFront - cabLenRear + 0.02),
      _chromeMat,
    );
    beltChrome.position.set(sign * (cabW * 0.5 + 0.04), rideY + beltH + 0.012, (cabLenFront + cabLenRear) * 0.5);
    bodyPivot.add(beltChrome);
  }

  // Rear window glossy black louver frame (so back never looks flat grey!)
  const rearGlassFrame = new THREE.Mesh(
    new THREE.BoxGeometry(cabW * 0.86, 0.02, 0.52),
    _darkTrimMat,
  );
  rearGlassFrame.position.set(0, rideY + beltH + cabH * 0.48, cabLenRear + 0.34);
  rearGlassFrame.rotation.x = isSports ? -0.68 : -0.82;
  bodyPivot.add(rearGlassFrame);
  }

  // REAR FASCIA (EXPLICITLY OUTSIDE rearFaceZ so NEVER buried inside bevel!)
  const rearDiffuser = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 0.94, 0.24, 0.14),
    _diffuserMat,
  );
  rearDiffuser.position.set(0, rideY + 0.14, rearFaceZ + 0.02);
  bodyPivot.add(rearDiffuser);

  // Rear diffuser fins
  for (const sx of [-0.42, -0.21, 0, 0.21, 0.42]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.16), _darkTrimMat);
    fin.position.set(sx, rideY + 0.12, rearFaceZ - 0.01);
    bodyPivot.add(fin);
  }

  // Dark full-width taillight recessed bezel bar
  const tlY = rideY + trunkH * 0.68;
  const tlBezel = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 0.96, 0.22, 0.12),
    _darkTrimMat,
  );
  tlBezel.position.set(0, tlY, rearFaceZ + 0.02);
  bodyPivot.add(tlBezel);

  // Wrap-around glowing LED taillights + glossy ruby lens + soft crimson halo sprites
  const brakeLights: THREE.Mesh[] = [];
  const brakeGlowSprites: THREE.Sprite[] = [];
  for (const sx of [-wid * 0.34, wid * 0.34]) {
    const sign = Math.sign(sx);
    const tlMat = new THREE.MeshStandardMaterial({
      color: 0xff282e,
      emissive: 0xff161a,
      emissiveIntensity: 2.0,
      roughness: 0.08,
    });
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.095), tlMat);
    tl.position.set(sx, tlY, rearFaceZ - 0.03);
    bodyPivot.add(tl);
    brakeLights.push(tl);

    // Side wrap-around corner light pipe visible from 3/4 side-rear views!
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.125, 0.38), tlMat);
    wrap.position.set(sign * (wid * 0.478), tlY, rearFaceZ + 0.14);
    bodyPivot.add(wrap);

    // Subtle crisp glow halo directly on taillight lens
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: 0xff2228,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.scale.set(1.45, 0.72, 1);
    glow.position.set(sx * 1.04, tlY, rearFaceZ - 0.09);
    bodyPivot.add(glow);
    brakeGlowSprites.push(glow);
  }
  // Thin connecting LED bar across rear fascia (wider & brighter on sports cars)
  const barMat = new THREE.MeshStandardMaterial({
    color: 0xff1f24,
    emissive: 0xff1116,
    emissiveIntensity: isSports ? 1.85 : 1.15,
    roughness: 0.1,
  });
  const ledBar = new THREE.Mesh(
    new THREE.BoxGeometry(wid * (isSports ? 0.62 : 0.44), isSports ? 0.05 : 0.03, 0.075),
    barMat,
  );
  ledBar.position.set(0, tlY, rearFaceZ - 0.035);
  bodyPivot.add(ledBar);
  brakeLights.push(ledBar);

  // Amber front & rear turn-signal indicator materials (left = +X, right = -X)
  const turnSignalLeftMat = new THREE.MeshStandardMaterial({
    color: 0xffa618,
    emissive: 0xff9500,
    emissiveIntensity: 0.12,
    roughness: 0.14,
  });
  const turnSignalRightMat = new THREE.MeshStandardMaterial({
    color: 0xffa618,
    emissive: 0xff9500,
    emissiveIntensity: 0.12,
    roughness: 0.14,
  });
  const rearIndGeo = new THREE.BoxGeometry(0.16, 0.085, 0.09);
  for (const side of [-1, 1] as const) {
    const indMat = side > 0 ? turnSignalLeftMat : turnSignalRightMat;
    const rInd = new THREE.Mesh(rearIndGeo, indMat);
    rInd.position.set(side * (wid * 0.455), tlY - 0.015, rearFaceZ - 0.025);
    bodyPivot.add(rInd);
  }

  // Crisp Los Santos license plate with machined chrome bezel frame
  const plateMat = new THREE.MeshStandardMaterial({
    map: textures.plateMap,
    roughness: 0.35,
  });
  const plateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.23, 0.032), _chromeMat);
  plateFrame.position.set(0, rideY + 0.28, rearFaceZ - 0.039);
  bodyPivot.add(plateFrame);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.19, 0.04), plateMat);
  plate.position.set(0, rideY + 0.28, rearFaceZ - 0.045);
  plate.rotation.y = Math.PI;
  bodyPivot.add(plate);

  // Quad/dual chrome exhaust tips clearly protruding out of rear diffuser
  const exGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.22, 12).rotateX(Math.PI / 2);
  const exOffsets = isSports ? [-0.58, -0.44, 0.44, 0.58] : [-0.48, 0.48];
  for (const sx of exOffsets) {
    const ex = new THREE.Mesh(exGeo, _chromeMat);
    ex.position.set(sx, rideY + 0.13, rearFaceZ - 0.05);
    bodyPivot.add(ex);
  }

  const brakeGlowPools: THREE.Mesh[] = [];
  const brakePoolGeo = new THREE.PlaneGeometry(1.75, 2.3).rotateX(-Math.PI / 2);
  for (const sx of [-wid * 0.33, wid * 0.33]) {
    const bp = new THREE.Mesh(
      brakePoolGeo,
      new THREE.MeshBasicMaterial({
        map: textures.glowSprite,
        color: 0xff2222,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    bp.position.set(sx, 0.036, rearFaceZ - 0.95);
    group.add(bp);
    brakeGlowPools.push(bp);
  }

  // FRONT FASCIA (EXPLICITLY OUTSIDE frontFaceZ!)
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.96, 0.14, 0.16), _diffuserMat);
  frontLip.position.set(0, rideY + 0.12, frontFaceZ + 0.01);
  bodyPivot.add(frontLip);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.52, 0.22, 0.09), _darkTrimMat);
  grille.position.set(0, rideY + 0.3, frontFaceZ + 0.01);
  bodyPivot.add(grille);

  if (!isPolice) {
    // Chrome grille perimeter accent & twin horizontal slats
    for (const gy of [-0.112, 0.112]) {
      const gTrim = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.54, 0.022, 0.028), _chromeMat);
      gTrim.position.set(0, rideY + 0.3 + gy, frontFaceZ + 0.056);
      bodyPivot.add(gTrim);
    }
    for (const gx of [-wid * 0.264, wid * 0.264]) {
      const gSide = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.244, 0.028), _chromeMat);
      gSide.position.set(gx, rideY + 0.3, frontFaceZ + 0.056);
      bodyPivot.add(gSide);
    }
    for (const sy of [-0.036, 0.036]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.50, 0.016, 0.022), _chromeMat);
      slat.position.set(0, rideY + 0.3 + sy, frontFaceZ + 0.055);
      bodyPivot.add(slat);
    }
  }

  const headlightPools: THREE.Mesh[] = [];
  const beamGeo = new THREE.PlaneGeometry(2.0, 5.2).rotateX(-Math.PI / 2);
  for (const sx of [-wid * 0.34, wid * 0.34]) {
    // Dark projector bucket + twin xenon lenses + crisp LED DRL strip
    const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.06), _darkTrimMat);
    bucket.position.set(sx, rideY + 0.34, frontFaceZ + 0.015);
    bodyPivot.add(bucket);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.095, 0.075), _headlightMat);
    hl.position.set(sx, rideY + 0.35, frontFaceZ + 0.028);
    bodyPivot.add(hl);

    const drl = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.024, 0.082),
      new THREE.MeshBasicMaterial({ color: 0xfff8e4 }),
    );
    drl.position.set(sx, rideY + 0.28, frontFaceZ + 0.03);
    bodyPivot.add(drl);

    const beam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        map: textures.glowSprite,
        color: 0xfff0c4,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    beam.position.set(sx, 0.034, frontFaceZ + 2.45);
    group.add(beam);
    headlightPools.push(beam);

    // Corner amber front turn-signal indicator beside headlight housing
    const fIndMat = sx > 0 ? turnSignalLeftMat : turnSignalRightMat;
    const fInd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.09), fIndMat);
    fInd.position.set(Math.sign(sx) * (wid * 0.46), rideY + 0.34, frontFaceZ + 0.022);
    bodyPivot.add(fInd);
  }

  // Police pushbar
  if (isPolice) {
    for (const sx of [-0.36, 0.36]) {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.15), _darkTrimMat);
      upright.position.set(sx, rideY + 0.32, frontFaceZ + 0.14);
      bodyPivot.add(upright);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.46, 0.09, 0.13), _darkTrimMat);
    bar.position.set(0, rideY + 0.46, frontFaceZ + 0.14);
    bodyPivot.add(bar);
  }

  // Side mirrors
  for (const sx of [-wid * 0.54, wid * 0.54]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.15), paintMat);
    mir.position.set(sx, rideY + beltH + 0.09, cabLenFront - 0.2);
    bodyPivot.add(mir);
  }

  // Modular mountable rear spoiler (supports none / lip / street / gt_carbon)
  const resolvedSpoiler: SpoilerStyle = spoilerStyle ?? (config.hasSpoiler ? 'street' : 'none');
  const spoilerMeta = {
    wid: isBus ? wid * 0.94 : wid,
    halfL,
    rideY: isBus ? wheelR * 0.72 : rideY,
    trunkH: isBus ? 2.62 : trunkH,
  };
  const spoilerMount = new THREE.Group();
  bodyPivot.add(spoilerMount);
  if (resolvedSpoiler !== 'none') {
    populateSpoilerMount(spoilerMount, spoilerMeta, resolvedSpoiler, paintMat);
  }

  // Taxi glowing roof sign
  if (config.hasTaxiSign) {
    const signMat = new THREE.MeshStandardMaterial({
      color: 0xfff2a6,
      emissive: 0xffd23f,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.26), signMat);
    sign.position.set(0, rideY + beltH + cabH + 0.13, roofZ);
    bodyPivot.add(sign);
  }

  // Police lightbar
  let lightbarRed: THREE.Mesh | undefined;
  let lightbarBlue: THREE.Mesh | undefined;
  let lightbarGlowRed: THREE.Sprite | undefined;
  let lightbarGlowBlue: THREE.Sprite | undefined;
  if (config.hasLightbar) {
    const barY = rideY + beltH + cabH + 0.12;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.32), _darkTrimMat);
    base.position.set(0, barY - 0.02, roofZ);
    bodyPivot.add(base);

    lightbarRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1111, emissiveIntensity: 1.75, roughness: 0.15 }),
    );
    lightbarRed.position.set(-0.34, barY + 0.05, roofZ);
    bodyPivot.add(lightbarRed);

    const rightLightHex = isAmbulance ? 0xd0efff : 0x1a75ff;
    const rightEmissiveHex = isAmbulance ? 0x6ecbff : 0x1166ff;
    lightbarBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: rightLightHex, emissive: rightEmissiveHex, emissiveIntensity: 1.75, roughness: 0.15 }),
    );
    lightbarBlue.position.set(0.34, barY + 0.05, roofZ);
    bodyPivot.add(lightbarBlue);

    lightbarGlowRed = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: 0xff2233,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0.42,
      }),
    );
    lightbarGlowRed.scale.set(1.25, 1.25, 1);
    lightbarGlowRed.position.set(-0.42, barY + 0.1, roofZ);
    bodyPivot.add(lightbarGlowRed);

    lightbarGlowBlue = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: isAmbulance ? 0x66c8ff : 0x2288ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0.42,
      }),
    );
    lightbarGlowBlue.scale.set(1.25, 1.25, 1);
    lightbarGlowBlue.position.set(0.42, barY + 0.1, roofZ);
    bodyPivot.add(lightbarGlowBlue);
  }

  // Wide articulated wheels framed with recessed dark wheel wells & sculpted body fender flares
  const wheels: THREE.Object3D[] = [];
  const wheelMounts: Array<{ pivot: THREE.Group; radius: number; width: number; isSports: boolean }> = [];
  const frontPivots: THREE.Object3D[] = [];
  const trackX = wid * 0.48;
  const frontZ = halfL * 0.62;
  const rearZ = -halfL * 0.58;
  const flareGeo = new THREE.TorusGeometry(wheelR + 0.08, 0.048, 8, 22, Math.PI).rotateY(Math.PI / 2);
  const wellGeo = new THREE.CylinderGeometry(wheelR + 0.09, wheelR + 0.09, wheelW + 0.12, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  for (const [sx, sz, isFront] of [
    [-trackX, frontZ, true],
    [trackX, frontZ, true],
    [-trackX, rearZ, false],
    [trackX, rearZ, false],
  ] as const) {
    const sign = Math.sign(sx);
    // Dark recessed wheel well shadow liner
    const well = new THREE.Mesh(wellGeo, _darkTrimMat);
    well.position.set(sign * (wid * 0.42), wheelR + 0.05, sz);
    bodyPivot.add(well);

    // Sculpted body-color fender eyebrow lip framing the tire
    const flare = new THREE.Mesh(flareGeo, paintMat);
    flare.position.set(sign * (wid * 0.478), wheelR + 0.04, sz);
    flare.scale.set(0.68, 1.0, 1.05);
    bodyPivot.add(flare);

    const pivot = new THREE.Group();
    pivot.position.set(sx, wheelR, sz);
    const w = createCustomWheel(wheelR, wheelW, rimStyle, rimColorHex, isSports);
    pivot.add(w);
    group.add(pivot);
    wheels.push(w);
    wheelMounts.push({ pivot, radius: wheelR, width: wheelW, isSports });
    if (isFront) frontPivots.push(pivot);
  }

  // Dynamic HDR underglow LED rig + additive asphalt light pool (all tunable vehicles)
  const resolvedNeon: number | null =
    neonColor !== undefined ? neonColor : isSports ? 0x26e6ff : null;
  const initNeonCol = resolvedNeon !== null && resolvedNeon >= 0 ? resolvedNeon : 0x26e6ff;
  const underglowGroup = new THREE.Group();
  const underglowPoolMat = new THREE.MeshBasicMaterial({
    map: textures.glowSprite,
    color: initNeonCol,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const underPool = new THREE.Mesh(
    new THREE.PlaneGeometry(wid * 1.62, len * 1.24).rotateX(-Math.PI / 2),
    underglowPoolMat,
  );
  underPool.position.y = 0.046;
  underglowGroup.add(underPool);

  const underglowTubeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initNeonCol).multiplyScalar(1.95),
    toneMapped: false,
  });
  const underglowSideTubes: THREE.Mesh[] = [];
  const underglowEndTubes: THREE.Mesh[] = [];
  for (const sx of [-wid * 0.44, wid * 0.44]) {
    const sideTube = new THREE.Mesh(
      new THREE.BoxGeometry(0.062, 0.046, len * 0.68),
      underglowTubeMat,
    );
    sideTube.position.set(sx, rideY + 0.04, 0);
    underglowSideTubes.push(sideTube);
    underglowGroup.add(sideTube);
  }
  for (const sz of [halfL * 0.84, -halfL * 0.84]) {
    const endTube = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 0.76, 0.046, 0.062),
      underglowTubeMat,
    );
    endTube.position.set(0, rideY + 0.04, sz);
    underglowEndTubes.push(endTube);
    underglowGroup.add(endTube);
  }
  underglowGroup.visible = resolvedNeon !== null;
  group.add(underglowGroup);

  // Seated NPC driver visible through clear tinted windows on moving traffic cars & buses
  const npcRider = new THREE.Group();
  npcRider.userData.noDeform = true;
  const carDriverShirts = [0x1f2937, 0x7c2d12, 0x1e3a8a, 0x065f46, 0x581c87, 0x9f1239, 0x374151];
  const shirtIdx = Math.abs(Math.floor((rawColor * 7 + len * 31) % carDriverShirts.length));
  const drvShirtCol = isPolice ? 0x132038 : isAmbulance ? 0xe5eaf2 : isBus ? 0x1b3a5c : carDriverShirts[shirtIdx];

  const drvX = isBus ? -0.78 : -0.35;
  const drvY = isBus
    ? wheelR * 0.72 + 1.02 + 0.16
    : rideY + beltH - (isSports ? 0.30 : isSuv ? 0.22 : 0.25);
  const drvZ = isBus ? halfL - 1.32 : isSports ? -0.06 : isSuv ? 0.04 : 0.0;

  const driverBody = buildSeatedPassenger(shirtIdx + (isPolice ? 17 : isBus ? 29 : 3), {
    isDriver: true,
    shirtColor: drvShirtCol,
    hairColor: isPolice ? 0x111827 : undefined,
    compactLower: !isBus,
  });
  driverBody.position.set(drvX, drvY, drvZ);
  npcRider.add(driverBody);
  npcRider.visible = false;
  bodyPivot.add(npcRider);

  return {
    group,
    bodyPivot,
    paintMat,
    wheels,
    wheelMounts,
    frontPivots,
    spoilerMount,
    spoilerMeta,
    underglowGroup,
    underglowPoolMat,
    underglowTubeMat,
    underglowSideTubes,
    underglowEndTubes,
    defaultRimStyle: rimStyle,
    defaultRimColor: rimColorHex,
    defaultSpoilerStyle: resolvedSpoiler,
    defaultNeonColor: resolvedNeon,
    brakeLights,
    brakeGlowSprites,
    brakeGlowPools,
    headlightPools,
    turnSignalLeftMat,
    turnSignalRightMat,
    lightbarRed,
    lightbarBlue,
    lightbarGlowRed,
    lightbarGlowBlue,
    npcRider,
  };
}

/** Floating golden arrow marker hovering above the nearest enterable car when on foot. */
export function buildVehicleTargetMarker(): THREE.Group {
  const g = new THREE.Group();
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xffd23f,
    emissive: 0xffaa00,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.62, 4), arrowMat);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.31;
  g.add(cone);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.64, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  ring.position.y = 0.72;
  g.add(ring);
  return g;
}

export interface BuiltCharacter {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  head?: THREE.Object3D;
}

export interface CharacterStyleOptions {
  hairColor?: number;
  hasHat?: boolean;
  hatStyle?: 'none' | 'cap' | 'beanie' | 'fedora';
  hatColor?: number;
  outfitStyle?: 'street' | 'jacket' | 'vest' | 'suit';
  accentColor?: number;
  hasSunglasses?: boolean;
  hasBandana?: boolean;
  bandanaColor?: number;
  hasChain?: boolean;
  hasBackpack?: boolean;
  hasBeard?: boolean;
  heightScale?: number;
}

let _fabricBumpTex: THREE.CanvasTexture | null = null;
let _knitBumpTex: THREE.CanvasTexture | null = null;
let _hairBumpTex: THREE.CanvasTexture | null = null;
let _charShadowTex: THREE.CanvasTexture | null = null;
let _torsoGeo: THREE.LatheGeometry | null = null;
let _pelvisGeo: THREE.LatheGeometry | null = null;
let _headGeo: THREE.LatheGeometry | null = null;
let _thighGeo: THREE.LatheGeometry | null = null;
let _calfGeo: THREE.LatheGeometry | null = null;
let _upperArmGeo: THREE.LatheGeometry | null = null;
let _forearmGeo: THREE.LatheGeometry | null = null;

const _faceTextureCache = new Map<string, THREE.CanvasTexture>();

function createFaceCanvasTexture(
  skinHex: number,
  hairHex: number,
  hasBeard: boolean,
  hasBandana: boolean,
): THREE.CanvasTexture {
  const cacheKey = `${skinHex}_${hairHex}_${hasBeard ? 1 : 0}_${hasBandana ? 1 : 0}`;
  const cached = _faceTextureCache.get(cacheKey);
  if (cached) return cached;

  const W = 256;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const skinCol = new THREE.Color(skinHex);
  const darkSkin = skinCol.clone().multiplyScalar(0.76);
  const blushSkin = skinCol.clone().lerp(new THREE.Color(0xbd6256), 0.22);
  const hairCol = new THREE.Color(hairHex);

  const skinCss = `#${skinCol.getHexString()}`;
  const darkCss = `#${darkSkin.getHexString()}`;
  const blushCss = `#${blushSkin.getHexString()}`;
  const hairCss = `#${hairCol.getHexString()}`;

  ctx.fillStyle = skinCss;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical face lighting gradient (warmer forehead/cheeks, darker under chin/jaw)
  const vGrad = ctx.createLinearGradient(0, 0, 0, H);
  vGrad.addColorStop(0, 'rgba(0,0,0,0.08)');
  vGrad.addColorStop(0.28, 'rgba(255,245,235,0.06)');
  vGrad.addColorStop(0.72, 'rgba(0,0,0,0.03)');
  vGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, W, H);

  // Front face center maps near U = 0.25 on Three.js LatheGeometry/SphereGeometry facing +Z
  // We draw on the front-facing band centered at x = W * 0.5 and rotate the mesh so UV 0.5 faces +Z!
  const cx = W * 0.5;
  const eyeY = H * 0.455;
  const eyeSpan = 34;

  // Soft cheek contour & eye-socket ambient occlusion
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeSpan;
    const sock = ctx.createRadialGradient(ex, eyeY + 2, 2, ex, eyeY + 2, 26);
    sock.addColorStop(0, 'rgba(40,18,12,0.28)');
    sock.addColorStop(1, 'rgba(40,18,12,0.0)');
    ctx.fillStyle = sock;
    ctx.fillRect(ex - 28, eyeY - 24, 56, 56);

    const cheek = ctx.createRadialGradient(ex + side * 14, eyeY + 34, 4, ex + side * 14, eyeY + 34, 34);
    cheek.addColorStop(0, blushCss);
    cheek.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = cheek;
    ctx.fillRect(ex - 24, eyeY, 76, 68);
    ctx.globalAlpha = 1;
  }

  // Sculpted subtle beard stubble / full jawline beard texture
  if (hasBeard && !hasBandana) {
    const bGrad = ctx.createLinearGradient(0, H * 0.57, 0, H * 0.94);
    bGrad.addColorStop(0, 'rgba(0,0,0,0)');
    bGrad.addColorStop(0.28, hairCss);
    bGrad.addColorStop(1, hairCss);
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.ellipse(cx, H * 0.77, 82, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Expressive sculpted eyebrows
  ctx.strokeStyle = hairCss;
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const bx = cx + side * eyeSpan;
    ctx.beginPath();
    ctx.moveTo(bx - side * 18, eyeY - 17);
    ctx.quadraticCurveTo(bx, eyeY - 24, bx + side * 20, eyeY - 15);
    ctx.stroke();
  }

  // Stylized-realistic almond eyes with upper lashline, iris, pupil & bright specular catchlight
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeSpan;
    // Sclera
    ctx.fillStyle = '#eceef2';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 15.5, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Iris
    ctx.fillStyle = '#36271c';
    ctx.beginPath();
    ctx.arc(ex, eyeY, 7.2, 0, Math.PI * 2);
    ctx.fill();
    // Pupil
    ctx.fillStyle = '#110e0c';
    ctx.beginPath();
    ctx.arc(ex, eyeY, 3.8, 0, Math.PI * 2);
    ctx.fill();
    // Catchlight dot
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(ex + 2.4, eyeY - 2.4, 2.0, 0, Math.PI * 2);
    ctx.fill();
    // Crisp dark upper eyelid crease / lashline
    ctx.strokeStyle = '#1d1410';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(ex - 16, eyeY + 1);
    ctx.quadraticCurveTo(ex, eyeY - 11.5, ex + 16, eyeY + 1);
    ctx.stroke();
    // Subtle lower lid shadow
    ctx.strokeStyle = darkCss;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex - 12, eyeY + 6.5);
    ctx.quadraticCurveTo(ex, eyeY + 10.5, ex + 12, eyeY + 6.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Subtle nose bridge & nostril shading
  const nGrad = ctx.createLinearGradient(cx, eyeY + 4, cx, H * 0.62);
  nGrad.addColorStop(0, 'rgba(0,0,0,0.0)');
  nGrad.addColorStop(0.5, 'rgba(255,248,240,0.2)');
  nGrad.addColorStop(1, 'rgba(30,14,10,0.34)');
  ctx.fillStyle = nGrad;
  ctx.fillRect(cx - 7, eyeY + 6, 14, 34);
  ctx.fillStyle = 'rgba(35,16,12,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx - 8, H * 0.615, 5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 8, H * 0.615, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural contoured mouth / lips
  if (!hasBandana) {
    const my = H * 0.705;
    ctx.fillStyle = blushCss;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(cx, my + 2.5, 21, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(65,28,24,0.78)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx - 21, my);
    ctx.quadraticCurveTo(cx, my + 4.5, cx + 21, my);
    ctx.stroke();
    // Subtle chin dimple shadow
    ctx.fillStyle = 'rgba(30,14,10,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, my + 17, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  _faceTextureCache.set(cacheKey, tex);
  return tex;
}

function getCharacterSharedAssets() {
  if (!_fabricBumpTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(0, y, 128, 1);
    }
    for (let x = 0; x < 128; x += 2) {
      ctx.fillStyle = x % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(x, 0, 1, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    _fabricBumpTex = t;
  }
  if (!_knitBumpTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#7c7c7c';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 6) {
      ctx.fillStyle = '#b4b4b4';
      ctx.fillRect(x, 0, 3, 128);
      ctx.fillStyle = '#4c4c4c';
      ctx.fillRect(x + 3, 0, 2, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    _knitBumpTex = t;
  }
  if (!_hairBumpTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#707070';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 2) {
      const v = 90 + ((x * 29) % 100);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 1, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 2);
    _hairBumpTex = t;
  }
  if (!_charShadowTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
    g.addColorStop(0, 'rgba(0,0,0,0.48)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    _charShadowTex = new THREE.CanvasTexture(c);
  }
  if (!_torsoGeo) {
    // Athletic V-taper torso with natural chest fullness & sloped shoulders (y: 0 -> 0.52)
    const pts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.148, 0.02),
      new THREE.Vector2(0.142, 0.11), // tapered waist
      new THREE.Vector2(0.158, 0.24), // ribcage
      new THREE.Vector2(0.184, 0.36), // chest / lats
      new THREE.Vector2(0.186, 0.44), // upper deltoid line
      new THREE.Vector2(0.132, 0.495), // trapezius slope
      new THREE.Vector2(0.064, 0.52), // neck base
      new THREE.Vector2(0.01, 0.52),
    ];
    _torsoGeo = new THREE.LatheGeometry(pts, 28);
  }
  if (!_pelvisGeo) {
    const pts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.128, 0.02),
      new THREE.Vector2(0.158, 0.08),
      new THREE.Vector2(0.154, 0.145),
      new THREE.Vector2(0.144, 0.19),
      new THREE.Vector2(0.01, 0.19),
    ];
    _pelvisGeo = new THREE.LatheGeometry(pts, 24);
  }
  if (!_headGeo) {
    // Natural stylized-realistic adult head silhouette (cranium + tapered cheeks + rounded chin)
    const pts = [
      new THREE.Vector2(0.002, -0.112), // chin tip
      new THREE.Vector2(0.044, -0.104), // chin curve
      new THREE.Vector2(0.072, -0.078), // jaw angle
      new THREE.Vector2(0.094, -0.032), // cheeks
      new THREE.Vector2(0.106, 0.024), // temples
      new THREE.Vector2(0.104, 0.074), // forehead
      new THREE.Vector2(0.078, 0.112), // upper crown
      new THREE.Vector2(0.032, 0.130), // apex
      new THREE.Vector2(0.002, 0.132),
    ];
    _headGeo = new THREE.LatheGeometry(pts, 28);
    // Align UV=0.5 (front face center: phi=PI -> -Z in LatheGeometry) directly toward +Z!
    _headGeo.rotateY(Math.PI);
  }
  if (!_thighGeo) {
    const pts = [
      new THREE.Vector2(0.068, -0.42),
      new THREE.Vector2(0.074, -0.32),
      new THREE.Vector2(0.090, -0.14),
      new THREE.Vector2(0.096, -0.03),
      new THREE.Vector2(0.082, 0.03),
      new THREE.Vector2(0.005, 0.035),
    ];
    _thighGeo = new THREE.LatheGeometry(pts, 20);
  }
  if (!_calfGeo) {
    const pts = [
      new THREE.Vector2(0.052, -0.38),
      new THREE.Vector2(0.057, -0.26),
      new THREE.Vector2(0.072, -0.12),
      new THREE.Vector2(0.069, 0.02),
      new THREE.Vector2(0.005, 0.025),
    ];
    _calfGeo = new THREE.LatheGeometry(pts, 20);
  }
  if (!_upperArmGeo) {
    const pts = [
      new THREE.Vector2(0.048, -0.27),
      new THREE.Vector2(0.054, -0.16),
      new THREE.Vector2(0.064, -0.05),
      new THREE.Vector2(0.060, 0.02),
      new THREE.Vector2(0.032, 0.055),
      new THREE.Vector2(0.005, 0.06),
    ];
    _upperArmGeo = new THREE.LatheGeometry(pts, 18);
  }
  if (!_forearmGeo) {
    const pts = [
      new THREE.Vector2(0.036, -0.245),
      new THREE.Vector2(0.042, -0.15),
      new THREE.Vector2(0.051, -0.04),
      new THREE.Vector2(0.046, 0.02),
      new THREE.Vector2(0.005, 0.025),
    ];
    _forearmGeo = new THREE.LatheGeometry(pts, 18);
  }

  return {
    fabricBump: _fabricBumpTex,
    knitBump: _knitBumpTex,
    hairBump: _hairBumpTex,
    shadowTex: _charShadowTex,
    torsoGeo: _torsoGeo,
    pelvisGeo: _pelvisGeo,
    headGeo: _headGeo,
    thighGeo: _thighGeo,
    calfGeo: _calfGeo,
    upperArmGeo: _upperArmGeo,
    forearmGeo: _forearmGeo,
  };
}

/** Gently caps albedo brightness of pure whites so cloth always preserves shadow folds and never blooms. */
function softenClothingColor(hex: number): THREE.Color {
  const c = new THREE.Color(hex);
  const lum = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  if (lum > 0.78) {
    c.multiplyScalar(0.78 / lum);
  }
  return c;
}

const _riderShirtPool = [
  0xd84f8e, 0x2088a8, 0xc98f2e, 0x2f8a5e, 0xc6583e, 0x5c4ea6, 0x2d4a7a, 0xb83856, 0xd4d9e2, 0x263244,
];
const _riderPantsPool = [0x1e293b, 0x2d3a4b, 0x272a36, 0x3b352f, 0x1c2c44];
const _riderSkinPool = [0xe8bc98, 0xd49c74, 0xa86f4c, 0xf2c9a6, 0x7c4b2f];
const _riderHairPool = [0x1a1512, 0x3b2618, 0x6b4a2b, 0x111318, 0xa88246];
const _riderCapPool = [0x1f3a60, 0x8f2438, 0x1f5e4b, 0x272c38];

const _sharedRiderMatCache = new Map<string, THREE.MeshStandardMaterial>();
let _riderNeckGeo: THREE.CylinderGeometry | null = null;
let _riderHairCapGeo: THREE.SphereGeometry | null = null;
let _riderHairBackGeo: THREE.SphereGeometry | null = null;
let _riderHandGeo: THREE.SphereGeometry | null = null;
let _riderShoeGeo: THREE.BoxGeometry | null = null;
let _riderGlassesGeo: THREE.BoxGeometry | null = null;
let _riderPhoneGeo: THREE.BoxGeometry | null = null;

function getSharedRiderMat(key: string, factory: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = _sharedRiderMatCache.get(key);
  if (!m) {
    m = factory();
    _sharedRiderMatCache.set(key, m);
  }
  return m;
}

function getSharedRiderSubGeos() {
  if (!_riderNeckGeo) _riderNeckGeo = new THREE.CylinderGeometry(0.048, 0.058, 0.115, 10);
  if (!_riderHairCapGeo) _riderHairCapGeo = new THREE.SphereGeometry(0.112, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  if (!_riderHairBackGeo) _riderHairBackGeo = new THREE.SphereGeometry(0.104, 12, 8);
  if (!_riderHandGeo) _riderHandGeo = new THREE.SphereGeometry(0.036, 8, 6);
  if (!_riderShoeGeo) _riderShoeGeo = new THREE.BoxGeometry(0.095, 0.072, 0.21);
  if (!_riderGlassesGeo) _riderGlassesGeo = new THREE.BoxGeometry(0.175, 0.042, 0.032);
  if (!_riderPhoneGeo) _riderPhoneGeo = new THREE.BoxGeometry(0.068, 0.125, 0.012);
  return {
    neckGeo: _riderNeckGeo,
    hairCapGeo: _riderHairCapGeo,
    hairBackGeo: _riderHairBackGeo,
    handGeo: _riderHandGeo,
    shoeGeo: _riderShoeGeo,
    glassesGeo: _riderGlassesGeo,
    phoneGeo: _riderPhoneGeo,
  };
}

/**
 * Builds a realistic seated passenger or driver anchored at seat-cushion top (y = 0), facing +Z.
 * Uses sculpted LatheGeometry anatomy + painted face texture + hair/glasses + noDeform tag.
 */
export function buildSeatedPassenger(
  seed: number,
  opts?: {
    isDriver?: boolean;
    shirtColor?: number;
    skinColor?: number;
    hairColor?: number;
    compactLower?: boolean;
  },
): THREE.Group {
  const s = Math.abs(Math.floor(seed));
  const { torsoGeo, pelvisGeo, headGeo, thighGeo, calfGeo, upperArmGeo, forearmGeo } = getCharacterSharedAssets();
  const { neckGeo, hairCapGeo, hairBackGeo, handGeo, shoeGeo, glassesGeo, phoneGeo } = getSharedRiderSubGeos();

  const shirtHex = opts?.shirtColor ?? _riderShirtPool[s % _riderShirtPool.length];
  const pantsHex = _riderPantsPool[(s * 3 + 1) % _riderPantsPool.length];
  const skinHex = opts?.skinColor ?? _riderSkinPool[(s * 5 + 2) % _riderSkinPool.length];
  const hairHex = opts?.hairColor ?? _riderHairPool[(s * 7 + 3) % _riderHairPool.length];

  const shirtMat = getSharedRiderMat(`sh_${shirtHex}`, () => new THREE.MeshStandardMaterial({
    color: softenClothingColor(shirtHex),
    roughness: 0.74,
    metalness: 0.04,
  }));
  const pantsMat = getSharedRiderMat(`pa_${pantsHex}`, () => new THREE.MeshStandardMaterial({
    color: softenClothingColor(pantsHex),
    roughness: 0.85,
    metalness: 0.02,
  }));
  const skinMat = getSharedRiderMat(`sk_${skinHex}`, () => new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex).multiplyScalar(0.95),
    roughness: 0.62,
  }));
  const headMat = getSharedRiderMat(`hd_${skinHex}_${hairHex}`, () => new THREE.MeshStandardMaterial({
    map: createFaceCanvasTexture(skinHex, hairHex, false, false),
    roughness: 0.60,
  }));
  const hairMat = getSharedRiderMat(`hr_${hairHex}`, () => new THREE.MeshStandardMaterial({
    color: hairHex,
    roughness: 0.86,
  }));
  const shoeMat = getSharedRiderMat('shoe_dark', () => new THREE.MeshStandardMaterial({ color: 0x1d222c, roughness: 0.65 }));
  const shadesMat = getSharedRiderMat('shades', () => new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 0.14, metalness: 0.78 }));

  const g = new THREE.Group();
  g.userData.noDeform = true;

  // Pelvis seated cleanly on cushion (y = 0)
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.scale.set(1.04, 0.90, 0.78);
  pelvis.position.set(0, -0.01, 0);
  g.add(pelvis);

  // Sculpted torso anchored directly into pelvis
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.scale.set(1.06, 0.94, 0.70);
  torso.position.set(0, 0.125, -0.01);
  torso.rotation.x = opts?.isDriver ? 0.09 : -0.04;
  g.add(torso);

  // Contoured neck seamlessly bridging torso collarbone to jaw
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.61, opts?.isDriver ? 0.03 : 0.0);
  g.add(neck);

  // Expressive sculpted head with painted facial features & hair/sunglasses
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.74, opts?.isDriver ? 0.035 : 0.008);
  g.add(headGroup);

  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.scale.set(0.92, 0.96, 1.02);
  headGroup.add(headMesh);

  const hairStyle = s % 4;
  if (hairStyle === 3 && !opts?.isDriver) {
    // Stylish baseball cap + nape hair
    const capHex = _riderCapPool[s % _riderCapPool.length];
    const capMat = getSharedRiderMat(`cap_${capHex}`, () => new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.85 }));
    const capDome = new THREE.Mesh(hairCapGeo, capMat);
    capDome.scale.set(0.98, 1.02, 1.06);
    capDome.position.set(0, 0.032, -0.004);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.016, 0.11), capMat);
    brim.position.set(0, 0.042, 0.105);
    brim.rotation.x = 0.08;
    const nape = new THREE.Mesh(hairBackGeo, hairMat);
    nape.scale.set(0.86, 0.52, 0.52);
    nape.position.set(0, -0.01, -0.06);
    headGroup.add(capDome, brim, nape);
  } else {
    const hairTop = new THREE.Mesh(hairCapGeo, hairMat);
    hairTop.scale.set(0.96, 1.04, 1.06);
    hairTop.position.set(0, 0.032, -0.008);
    const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
    hairBack.scale.set(0.91, hairStyle === 1 ? 1.08 : 0.80, 0.64);
    hairBack.position.set(0, hairStyle === 1 ? -0.035 : 0.0, -0.056);
    headGroup.add(hairTop, hairBack);
  }

  if (s % 3 === 0 || opts?.isDriver) {
    const shades = new THREE.Mesh(glassesGeo, shadesMat);
    shades.position.set(0, 0.018, 0.102);
    headGroup.add(shades);
  }

  // Articulated arms: gripping steering wheel if driver, or resting naturally / holding phone if passenger
  const holdingPhone = !opts?.isDriver && s % 3 === 1;
  for (const sx of [-1, 1]) {
    const uArm = new THREE.Mesh(upperArmGeo, shirtMat);
    uArm.scale.set(0.92, 0.94, 0.92);
    uArm.position.set(sx * 0.19, 0.515, opts?.isDriver ? 0.02 : -0.005);
    const fArm = new THREE.Mesh(forearmGeo, skinMat);
    fArm.scale.set(0.88, 0.92, 0.88);
    const hand = new THREE.Mesh(handGeo, skinMat);

    if (opts?.isDriver) {
      uArm.rotation.set(-0.92, 0, sx * 0.16);
      fArm.position.set(sx * 0.17, 0.37, 0.20);
      fArm.rotation.set(-1.32, 0, sx * -0.14);
      hand.position.set(sx * 0.13, 0.34, 0.40);
    } else if (holdingPhone && sx > 0) {
      uArm.rotation.set(-0.42, 0, 0.12);
      fArm.position.set(0.17, 0.29, 0.11);
      fArm.rotation.set(-1.35, 0, -0.35);
      hand.position.set(0.06, 0.34, 0.28);
      const phone = new THREE.Mesh(phoneGeo, getSharedRiderMat('phone_glow', () => new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })));
      phone.position.set(0.04, 0.37, 0.31);
      phone.rotation.set(-0.45, -0.2, 0);
      g.add(phone);
    } else {
      uArm.rotation.set(-0.26, 0, sx * 0.11);
      fArm.position.set(sx * 0.185, 0.28, 0.07);
      fArm.rotation.set(-1.12, 0, sx * -0.22);
      hand.position.set(sx * 0.11, 0.18, 0.24);
    }
    g.add(uArm, fArm, hand);
  }

  // Bent thighs + calves + shoes (skip lower shins inside low car cabins so feet never poke under floor)
  for (const sx of [-1, 1]) {
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.scale.set(0.92, 0.88, 0.92);
    thigh.position.set(sx * 0.095, 0.055, 0.03);
    thigh.rotation.x = -Math.PI * 0.48;
    g.add(thigh);
    if (!opts?.compactLower) {
      const calf = new THREE.Mesh(calfGeo, pantsMat);
      calf.scale.set(0.90, 0.88, 0.90);
      calf.position.set(sx * 0.095, 0.03, 0.37);
      calf.rotation.x = 0.06;
      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.position.set(sx * 0.095, -0.31, 0.41);
      g.add(calf, shoe);
    }
  }

  return g;
}

/**
 * Builds a realistic standing commuter for tram platforms & bus shelters with articulated legs & arms.
 * Feet rest at y = 0.0, facing +Z.
 */
export function buildStandingCommuter(seed: number): {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
} {
  const s = Math.abs(Math.floor(seed));
  const { torsoGeo, pelvisGeo, headGeo, thighGeo, calfGeo, upperArmGeo, forearmGeo } = getCharacterSharedAssets();
  const { neckGeo, hairCapGeo, hairBackGeo, handGeo, shoeGeo, glassesGeo } = getSharedRiderSubGeos();

  const shirtHex = _riderShirtPool[s % _riderShirtPool.length];
  const pantsHex = _riderPantsPool[(s * 3 + 1) % _riderPantsPool.length];
  const skinHex = _riderSkinPool[(s * 5 + 2) % _riderSkinPool.length];
  const hairHex = _riderHairPool[(s * 7 + 3) % _riderHairPool.length];

  const shirtMat = getSharedRiderMat(`sh_${shirtHex}`, () => new THREE.MeshStandardMaterial({
    color: softenClothingColor(shirtHex),
    roughness: 0.74,
    metalness: 0.04,
  }));
  const pantsMat = getSharedRiderMat(`pa_${pantsHex}`, () => new THREE.MeshStandardMaterial({
    color: softenClothingColor(pantsHex),
    roughness: 0.85,
    metalness: 0.02,
  }));
  const skinMat = getSharedRiderMat(`sk_${skinHex}`, () => new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex).multiplyScalar(0.95),
    roughness: 0.62,
  }));
  const headMat = getSharedRiderMat(`hd_${skinHex}_${hairHex}`, () => new THREE.MeshStandardMaterial({
    map: createFaceCanvasTexture(skinHex, hairHex, false, false),
    roughness: 0.60,
  }));
  const hairMat = getSharedRiderMat(`hr_${hairHex}`, () => new THREE.MeshStandardMaterial({
    color: hairHex,
    roughness: 0.86,
  }));
  const shoeMat = getSharedRiderMat('shoe_dark', () => new THREE.MeshStandardMaterial({ color: 0x1d222c, roughness: 0.65 }));
  const shadesMat = getSharedRiderMat('shades', () => new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 0.14, metalness: 0.78 }));

  const group = new THREE.Group();

  // Articulated hip-pivoted legs (shoes touch y = 0.0 cleanly)
  const buildLeg = (sx: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(sx * 0.095, 0.84, 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.scale.set(0.94, 0.98, 0.94);
    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.scale.set(0.92, 0.98, 0.92);
    calf.position.y = -0.40;
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.80, 0.04);
    legPivot.add(thigh, calf, shoe);
    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  group.add(leftLeg, rightLeg);

  // Pelvis & sculpted V-taper torso
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.scale.set(1.06, 0.98, 0.74);
  pelvis.position.set(0, 0.79, 0);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.scale.set(1.08, 0.98, 0.72);
  torso.position.set(0, 0.93, 0);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 1.44, 0.002);
  group.add(pelvis, torso, neck);

  // Head + painted face + hair / cap + optional shades
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.57, 0.008);
  group.add(headGroup);
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.scale.set(0.93, 0.98, 1.03);
  headGroup.add(headMesh);

  const style = s % 4;
  if (style === 3) {
    const capHex = _riderCapPool[s % _riderCapPool.length];
    const capMat = getSharedRiderMat(`cap_${capHex}`, () => new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.85 }));
    const capDome = new THREE.Mesh(hairCapGeo, capMat);
    capDome.scale.set(0.98, 1.02, 1.06);
    capDome.position.set(0, 0.032, -0.004);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.016, 0.11), capMat);
    brim.position.set(0, 0.042, 0.105);
    brim.rotation.x = 0.08;
    headGroup.add(capDome, brim);
  } else {
    const hairTop = new THREE.Mesh(hairCapGeo, hairMat);
    hairTop.scale.set(0.96, 1.04, 1.06);
    hairTop.position.set(0, 0.032, -0.008);
    const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
    hairBack.scale.set(0.91, style === 1 ? 1.08 : 0.80, 0.64);
    hairBack.position.set(0, style === 1 ? -0.035 : 0.0, -0.056);
    headGroup.add(hairTop, hairBack);
  }
  if (s % 3 === 0) {
    const shades = new THREE.Mesh(glassesGeo, shadesMat);
    shades.position.set(0, 0.018, 0.102);
    headGroup.add(shades);
  }

  // Articulated hanging arms + hands
  for (const sx of [-1, 1]) {
    const uArm = new THREE.Mesh(upperArmGeo, shirtMat);
    uArm.scale.set(0.92, 0.96, 0.92);
    uArm.position.set(sx * 0.20, 1.34, 0);
    uArm.rotation.z = sx * 0.09;
    const fArm = new THREE.Mesh(forearmGeo, skinMat);
    fArm.scale.set(0.88, 0.94, 0.88);
    fArm.position.set(sx * 0.22, 1.09, 0.015);
    fArm.rotation.x = -0.14;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(sx * 0.22, 0.85, 0.045);
    group.add(uArm, fArm, hand);
  }

  return { group, leftLeg, rightLeg };
}

export function buildCharacterModel(
  shirtColor: number,
  pantsColor: number,
  skinColor = 0xc99672,
  isPlayer = false,
  opts: CharacterStyleOptions = {},
): BuiltCharacter {
  const group = new THREE.Group();
  const {
    fabricBump,
    knitBump,
    hairBump,
    shadowTex,
    torsoGeo,
    pelvisGeo,
    headGeo,
    thighGeo,
    calfGeo,
    upperArmGeo,
    forearmGeo,
  } = getCharacterSharedAssets();
  const outfit = opts.outfitStyle ?? 'street';
  const accentHex = opts.accentColor ?? 0xf4f5f7;
  const hairColor = opts.hairColor ?? (isPlayer ? 0x1a1510 : 0x2d2219);

  const shirtBase = softenClothingColor(shirtColor);
  const shirtMat: THREE.MeshStandardMaterial = isPlayer
    ? new THREE.MeshPhysicalMaterial({
        color: shirtBase,
        roughness: outfit === 'suit' ? 0.64 : outfit === 'jacket' ? 0.52 : outfit === 'vest' ? 0.74 : 0.84,
        metalness: outfit === 'jacket' ? 0.08 : 0.02,
        bumpMap: fabricBump,
        bumpScale: 0.012,
        sheen: outfit === 'jacket' ? 0.35 : 0.58,
        sheenRoughness: 0.76,
        sheenColor: shirtBase.clone().lerp(new THREE.Color(0xffffff), 0.36),
      })
    : new THREE.MeshStandardMaterial({
        color: shirtBase,
        roughness: outfit === 'suit' ? 0.64 : outfit === 'jacket' ? 0.52 : outfit === 'vest' ? 0.74 : 0.84,
        metalness: outfit === 'jacket' ? 0.08 : 0.02,
      });
  const innerTeeBase = softenClothingColor(outfit === 'suit' ? 0xe6e9f0 : accentHex);
  const innerTeeMat: THREE.MeshStandardMaterial = isPlayer
    ? new THREE.MeshPhysicalMaterial({
        color: innerTeeBase,
        roughness: 0.84,
        metalness: 0.0,
        bumpMap: fabricBump,
        bumpScale: 0.007,
        sheen: 0.52,
        sheenRoughness: 0.8,
        sheenColor: innerTeeBase.clone().lerp(new THREE.Color(0xffffff), 0.32),
      })
    : new THREE.MeshStandardMaterial({
        color: innerTeeBase,
        roughness: 0.84,
        metalness: 0.0,
      });
  const accentMat = new THREE.MeshStandardMaterial({
    color: softenClothingColor(accentHex),
    roughness: 0.58,
    metalness: 0.08,
  });
  const pantsBase = softenClothingColor(pantsColor);
  const pantsMat: THREE.MeshStandardMaterial = isPlayer
    ? new THREE.MeshPhysicalMaterial({
        color: pantsBase,
        roughness: 0.86,
        metalness: 0.01,
        bumpMap: fabricBump,
        bumpScale: 0.014,
        sheen: 0.48,
        sheenRoughness: 0.82,
        sheenColor: pantsBase.clone().lerp(new THREE.Color(0xdce6f5), 0.28),
      })
    : new THREE.MeshStandardMaterial({
        color: pantsBase,
        roughness: 0.86,
        metalness: 0.01,
      });
  const skinBase = new THREE.Color(skinColor).multiplyScalar(0.95);
  const skinMat: THREE.MeshStandardMaterial = isPlayer
    ? new THREE.MeshPhysicalMaterial({
        color: skinBase,
        roughness: 0.6,
        metalness: 0.0,
        sheen: 0.34,
        sheenRoughness: 0.68,
        sheenColor: new THREE.Color(0xffbfa0),
        clearcoat: 0.05,
        clearcoatRoughness: 0.62,
      })
    : new THREE.MeshStandardMaterial({
        color: skinBase,
        roughness: 0.62,
        metalness: 0.0,
      });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x19171c, roughness: 0.44, metalness: 0.14 });
  const shoeUpperMat = new THREE.MeshStandardMaterial({
    color: outfit === 'suit' ? 0x181a1e : 0x222630,
    roughness: outfit === 'suit' ? 0.3 : 0.68,
    metalness: 0.08,
    bumpMap: fabricBump,
    bumpScale: 0.007,
  });
  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: outfit === 'suit' ? 0x121316 : 0xcdd2da,
    roughness: 0.8,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: hairBump,
    bumpScale: 0.02,
  });

  // Soft natural radial contact shadow on ground (never a sharp square box!)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, isPlayer ? 20 : 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  shadow.position.y = 0.015;
  group.add(shadow);

  // Pelvis / hips bridging waist smoothly into thighs
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.scale.set(1.1, 1.0, 0.74);
  pelvis.position.set(0, 0.82, 0);
  pelvis.castShadow = isPlayer;
  pelvis.receiveShadow = isPlayer;
  group.add(pelvis);

  // Snug contoured leather belt hugging waist (player detail only to save NPC draw calls)
  if (isPlayer) {
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.017, 10, 24), leatherMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.11, 0.76, 1.15);
    belt.position.set(0, 0.968, 0);
    group.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.032, 0.016), _chromeMat);
    buckle.position.set(0, 0.968, 0.118);
    group.add(buckle);
  }

  // Athletic sculpted V-taper torso
  const torso = new THREE.Mesh(torsoGeo, outfit === 'jacket' || outfit === 'suit' ? innerTeeMat : shirtMat);
  torso.scale.set(1.14, 1.0, 0.72);
  torso.position.set(0, 0.955, 0);
  torso.castShadow = isPlayer;
  torso.receiveShadow = isPlayer;
  group.add(torso);

  // Tailored outer clothing fitted seamlessly around the torso (zero gap or floating boxes!)
  if (outfit === 'jacket' || outfit === 'suit') {
    const outerLen = outfit === 'suit' ? 0.56 : 0.49;
    const outerCenterY = outfit === 'suit' ? 1.155 : 1.195;
    const shellPts = [
      new THREE.Vector2(0.156, -outerLen * 0.5),
      new THREE.Vector2(0.162, -outerLen * 0.25),
      new THREE.Vector2(0.184, outerLen * 0.08),
      new THREE.Vector2(0.194, outerLen * 0.34),
      new THREE.Vector2(0.152, outerLen * 0.48),
      new THREE.Vector2(0.095, outerLen * 0.5),
    ];
    const shellGeo = new THREE.LatheGeometry(shellPts, isPlayer ? 26 : 12, Math.PI * 0.14, Math.PI * 1.72);
    const shellMat = shirtMat.clone();
    shellMat.side = THREE.DoubleSide;
    const outerShell = new THREE.Mesh(shellGeo, shellMat);
    outerShell.scale.set(1.16, 1.0, 0.75);
    outerShell.position.set(0, outerCenterY, -0.005);
    outerShell.rotation.y = 0; // phi=0 opening faces strictly +Z front!
    outerShell.castShadow = isPlayer;
    outerShell.receiveShadow = isPlayer;
    group.add(outerShell);

    // Rolled collar & tailored lapels (player-only micro-detail; NPCs keep crisp silhouette at 1/5 draw calls)
    if (isPlayer) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.02, 10, 20, Math.PI * 1.42), shirtMat);
      collar.rotation.x = Math.PI * 0.47;
      collar.rotation.z = Math.PI * 0.79;
      collar.position.set(0, 1.445, -0.008);
      group.add(collar);

      if (outfit === 'jacket') {
        const hem = new THREE.Mesh(
          new THREE.TorusGeometry(0.154, 0.018, 8, 24, Math.PI * 1.72),
          _darkTrimMat,
        );
        hem.rotation.x = Math.PI / 2;
        hem.rotation.z = Math.PI * 0.64;
        hem.scale.set(1.14, 0.75, 1.0);
        hem.position.set(0, 0.96, -0.004);
        group.add(hem);
      }

      for (const side of [-1, 1]) {
        const lapelShape = new THREE.Shape();
        lapelShape.moveTo(0, 0.13);
        lapelShape.lineTo(0.036, 0.115);
        lapelShape.lineTo(0.024, 0.03);
        lapelShape.lineTo(0.002, -0.09);
        lapelShape.lineTo(-0.008, -0.08);
        lapelShape.closePath();
        const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
          depth: 0.012,
          bevelEnabled: true,
          bevelThickness: 0.003,
          bevelSize: 0.003,
          bevelSegments: 2,
        });
        if (side < 0) lapelGeo.scale(-1, 1, 1);
        let lapelMat = shirtMat;
        if (outfit === 'suit') {
          lapelMat = shirtMat.clone();
          lapelMat.roughness = 0.42;
          lapelMat.color.multiplyScalar(0.86);
        }
        const lapel = new THREE.Mesh(lapelGeo, lapelMat);
        lapel.position.set(side * 0.068, 1.305, 0.122);
        lapel.rotation.y = side * -0.24;
        lapel.rotation.x = -0.08;
        group.add(lapel);
      }

      if (outfit === 'suit') {
        const tieKnot = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), accentMat);
        tieKnot.scale.set(0.95, 1.0, 0.62);
        tieKnot.position.set(0, 1.405, 0.124);
        const tieBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.27, 6), accentMat);
        tieBlade.scale.set(1.0, 1.0, 0.28);
        tieBlade.position.set(0, 1.258, 0.127);
        tieBlade.rotation.x = -0.04;
        const pocketSq = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.018, 0.008), accentMat);
        pocketSq.position.set(-0.096, 1.325, 0.124);
        pocketSq.rotation.y = -0.26;
        group.add(tieKnot, tieBlade, pocketSq);
      } else {
        for (const sx of [-0.072, 0.072]) {
          const zip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.42, 0.007), _chromeMat);
          zip.position.set(sx, 1.18, 0.122);
          group.add(zip);
        }
      }
    }
  } else if (outfit === 'vest') {
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x222832,
      roughness: 0.62,
      metalness: 0.24,
      bumpMap: isPlayer ? fabricBump : undefined,
      bumpScale: 0.012,
    });
    const vestWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.165, 0.36, isPlayer ? 22 : 10), armorMat);
    vestWrap.scale.set(1.14, 1.0, 0.78);
    vestWrap.position.set(0, 1.22, 0);
    vestWrap.castShadow = isPlayer;
    group.add(vestWrap);
    if (isPlayer) {
      const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.3, 0.03), armorMat);
      plateF.position.set(0, 1.23, 0.132);
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.032, 0.01), accentMat);
      patch.position.set(0, 1.335, 0.15);
      for (const px of [-0.08, 0, 0.08]) {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.098, 0.038), _darkTrimMat);
        pouch.position.set(px, 1.115, 0.152);
        group.add(pouch);
      }
      for (const sx of [-0.105, 0.105]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.038, 0.23), armorMat);
        strap.position.set(sx, 1.435, 0);
        group.add(strap);
      }
      group.add(plateF, patch);
    }
  } else if (isPlayer) {
    const crew = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.015, 8, 22), accentMat);
    crew.rotation.x = Math.PI * 0.48;
    crew.position.set(0, 1.442, 0.004);
    group.add(crew);
  }

  // Draped Cuban-link gold chain following chest contour
  if (opts.hasChain) {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xdcb444,
      roughness: 0.22,
      metalness: 0.94,
      envMapIntensity: 1.6,
    });
    const chainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.078, 1.445, -0.01),
      new THREE.Vector3(-0.072, 1.42, 0.098),
      new THREE.Vector3(-0.044, 1.355, 0.144),
      new THREE.Vector3(0.0, 1.308, 0.152),
      new THREE.Vector3(0.044, 1.355, 0.144),
      new THREE.Vector3(0.072, 1.42, 0.098),
      new THREE.Vector3(0.078, 1.445, -0.01),
    ]);
    const chainMesh = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 24, 0.0075, 6, false), goldMat);
    const pendant = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.01), goldMat);
    pendant.position.set(0, 1.292, 0.154);
    pendant.rotation.z = Math.PI / 4;
    group.add(chainMesh, pendant);
  }

  // Contoured tactical backpack hugging the spine seamlessly
  if (opts.hasBackpack) {
    const packMat = new THREE.MeshStandardMaterial({
      color: 0x262b35,
      roughness: 0.84,
      bumpMap: isPlayer ? fabricBump : undefined,
      bumpScale: 0.01,
    });
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.16, isPlayer ? 6 : 3, isPlayer ? 16 : 8), packMat);
    pack.scale.set(1.14, 1.0, 0.56);
    pack.position.set(0, 1.23, -0.155);
    pack.castShadow = isPlayer;
    group.add(pack);
    if (isPlayer) {
      const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.09, 4, 12), _darkTrimMat);
      pocket.scale.set(1.22, 0.9, 0.48);
      pocket.position.set(0, 1.13, -0.215);
      for (const sx of [-0.102, 0.102]) {
        const strapCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx, 1.41, -0.11),
          new THREE.Vector3(sx * 1.02, 1.445, 0.0),
          new THREE.Vector3(sx * 0.94, 1.32, 0.125),
          new THREE.Vector3(sx * 0.94, 1.11, 0.122),
        ]);
        const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 14, 0.014, 6, false), packMat);
        group.add(strap);
      }
      group.add(pocket);
    }
  }

  // Natural contoured neck bridging collarbone into jaw
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.125, isPlayer ? 16 : 8), skinMat);
  neck.position.set(0, 1.495, 0.002);
  neck.castShadow = isPlayer;
  group.add(neck);

  // Stylized-realistic head with painted expressive facial canvas texture (no bead-dot eyes!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.635, 0.008);
  group.add(headGroup);

  const faceTex = createFaceCanvasTexture(skinColor, hairColor, !!opts.hasBeard, !!opts.hasBandana);
  const headMat: THREE.MeshStandardMaterial = isPlayer
    ? new THREE.MeshPhysicalMaterial({
        map: faceTex,
        roughness: 0.58,
        metalness: 0.0,
        sheen: 0.32,
        sheenRoughness: 0.68,
        sheenColor: new THREE.Color(0xffc2a3),
        clearcoat: 0.05,
        clearcoatRoughness: 0.6,
      })
    : new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.62,
        metalness: 0.0,
      });
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.scale.set(0.95, 1.0, 1.06);
  headMesh.castShadow = isPlayer;
  headMesh.receiveShadow = isPlayer;
  headGroup.add(headMesh);

  if (isPlayer) {
    // Sculpted subtle nose bridge
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.044, 10), skinMat);
    nose.rotation.x = Math.PI * 0.44;
    nose.scale.set(0.82, 1.0, 0.68);
    nose.position.set(0, -0.005, 0.112);
    headGroup.add(nose);

    // Subtle rounded ears tucked naturally to head sides
    for (const sx of [-0.098, 0.098]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), skinMat);
      ear.scale.set(0.48, 1.15, 0.72);
      ear.position.set(sx, 0.004, -0.008);
      headGroup.add(ear);
    }
  }

  // Headwear & hairstyle — fitted cleanly so hair NEVER clips through hats!
  const hatStyle = opts.hatStyle ?? (opts.hasHat ? 'cap' : 'none');
  if (hatStyle === 'none') {
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.112, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hairTop.scale.set(0.97, 1.06, 1.08);
    hairTop.position.set(0, 0.036, -0.008);
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.104, 16, 12), hairMat);
    hairBack.scale.set(0.93, 0.86, 0.66);
    hairBack.position.set(0, 0.004, -0.056);
    const quiff = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.1, 6, 12), hairMat);
    quiff.rotation.z = Math.PI / 2;
    quiff.rotation.x = -0.32;
    quiff.scale.set(0.88, 1.0, 0.8);
    quiff.position.set(0, 0.122, 0.042);
    headGroup.add(hairTop, hairBack, quiff);
  } else {
    const isKnit = hatStyle === 'beanie';
    const hatMat = new THREE.MeshStandardMaterial({
      color: softenClothingColor(opts.hatColor ?? 0x23395b),
      roughness: 0.88,
      metalness: 0.02,
      bumpMap: isKnit ? knitBump : fabricBump,
      bumpScale: isKnit ? 0.022 : 0.012,
    });
    // Small cropped hair peeking strictly at the nape below hat line
    const napeHair = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), hairMat);
    napeHair.scale.set(0.92, 0.55, 0.58);
    napeHair.position.set(0, -0.006, -0.062);
    headGroup.add(napeHair);

    if (hatStyle === 'cap') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.116, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.53), hatMat);
      cap.scale.set(0.98, 1.04, 1.09);
      cap.position.set(0, 0.048, -0.004);
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.106, 0.108, 0.012, 20, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
        hatMat,
      );
      brim.scale.set(0.98, 1.0, 1.38);
      brim.position.set(0, 0.056, 0.065);
      brim.rotation.x = 0.08;
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), hatMat);
      btn.position.set(0, 0.168, -0.004);
      headGroup.add(cap, brim, btn);
    } else if (hatStyle === 'beanie') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.118, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hatMat);
      dome.scale.set(0.99, 1.12, 1.1);
      dome.position.set(0, 0.044, -0.006);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.022, 10, 26), hatMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.scale.set(0.98, 1.09, 1.05);
      cuff.position.set(0, 0.055, -0.003);
      headGroup.add(dome, cuff);
    } else if (hatStyle === 'fedora') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.2, 0.014, 26), hatMat);
      brim.position.set(0, 0.072, -0.002);
      brim.rotation.x = 0.05;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.114, 0.098, 22), hatMat);
      crown.scale.set(0.96, 1.0, 1.09);
      crown.position.set(0, 0.122, -0.004);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.113, 0.117, 0.02, 22), accentMat);
      band.scale.set(0.96, 1.0, 1.09);
      band.position.set(0, 0.085, -0.004);
      headGroup.add(brim, crown, band);
    }
  }

  // Contoured lower-face bandana scarf
  if (opts.hasBandana) {
    const bandMat = new THREE.MeshStandardMaterial({
      color: softenClothingColor(opts.bandanaColor ?? 0x1e2228),
      roughness: 0.88,
      bumpMap: fabricBump,
      bumpScale: 0.012,
    });
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.082, 0.092, 18), bandMat);
    mask.scale.set(0.98, 1.0, 1.02);
    mask.position.set(0, -0.048, 0.018);
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.028), bandMat);
    knot.position.set(0, -0.062, -0.096);
    headGroup.add(mask, knot);
  }

  // Sleek fitted aviator sunglasses hugging the nose bridge
  if (opts.hasSunglasses) {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xc9a84c,
      roughness: 0.24,
      metalness: 0.9,
      envMapIntensity: 1.5,
    });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1420,
      roughness: 0.06,
      metalness: 0.65,
      clearcoat: 1.0,
      envMapIntensity: 1.6,
    });
    for (const sx of [-0.036, 0.036]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.008, 16).rotateX(Math.PI / 2), lensMat);
      lens.scale.set(1.06, 0.84, 1.0);
      lens.position.set(sx, 0.012, 0.106);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0032, 6, 16), frameMat);
      rim.scale.set(1.06, 0.84, 1.0);
      rim.position.set(sx, 0.012, 0.108);
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.115), frameMat);
      temple.position.set(sx + Math.sign(sx) * 0.032, 0.016, 0.05);
      temple.rotation.y = Math.sign(sx) * 0.16;
      headGroup.add(lens, rim, temple);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.005), frameMat);
    bridge.position.set(0, 0.016, 0.11);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.0038, 0.005), frameMat);
    topBar.position.set(0, 0.028, 0.11);
    headGroup.add(bridge, topBar);
  }

  // Smooth tapered articulated legs with detailed multi-part sneakers (sole bottom flush at y = 0.0)
  const segLo = isPlayer ? 14 : 6;
  const segMd = isPlayer ? 16 : 8;
  const makeLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.88, 0);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.scale.set(0.95, 1.0, 1.02);
    thigh.castShadow = isPlayer;
    thigh.receiveShadow = isPlayer;

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.068, segLo, isPlayer ? 10 : 5), pantsMat);
    knee.position.y = -0.41;

    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.position.y = -0.41;
    calf.castShadow = isPlayer;
    calf.receiveShadow = isPlayer;

    // Clean trouser ankle cuff
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.008, 4, segMd), pantsMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.785;

    // Multi-part sneaker (rounded rubber midsole + vamp upper + toe cap + lace overlay + collar)
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.145, 2, segLo), shoeSoleMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.06, 1.0, 0.34);
    sole.position.set(0, -0.862, 0.045);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.115, isPlayer ? 6 : 2, segLo), shoeUpperMat);
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(1.04, 1.0, 0.78);
    upper.position.set(0, -0.826, 0.046);
    upper.castShadow = isPlayer;

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, segLo, isPlayer ? 8 : 5), shoeSoleMat);
    toeCap.scale.set(1.02, 0.56, 0.9);
    toeCap.position.set(0, -0.838, 0.112);

    const heelCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.052, segMd), shoeUpperMat);
    heelCollar.position.set(0, -0.794, -0.01);

    pivot.add(thigh, knee, calf, cuff, sole, upper, toeCap, heelCollar);
    group.add(pivot);
    return pivot;
  };

  // Seamless tapered arms with sloped deltoids and crisp sleeve cuffs (zero Z-fighting!)
  const makeArm = (x: number) => {
    const sign = Math.sign(x);
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.388, 0);

    const bareForearm = outfit === 'street';
    const upperArm = new THREE.Mesh(upperArmGeo, shirtMat);
    upperArm.position.set(sign * -0.006, -0.004, 0);
    upperArm.rotation.z = sign * 0.06;
    if (bareForearm) {
      upperArm.scale.set(1.03, 0.88, 1.03);
    }
    upperArm.castShadow = isPlayer;

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.045, segLo, isPlayer ? 10 : 5), bareForearm ? skinMat : shirtMat);
    elbow.position.set(sign * 0.01, -0.262, 0.006);

    if (bareForearm) {
      // Clean tailored short-sleeve cuff + upper skin bicep bridge (zero overlap teeth!)
      const sleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.059, 0.072, segMd), shirtMat);
      sleeveCuff.position.set(sign * 0.006, -0.196, 0.003);
      sleeveCuff.rotation.z = sign * 0.04;
      sleeveCuff.castShadow = isPlayer;
      const bareBicep = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.044, 0.072, segLo), skinMat);
      bareBicep.position.set(sign * 0.009, -0.232, 0.005);
      pivot.add(sleeveCuff, bareBicep);
    }

    const forearm = new THREE.Mesh(forearmGeo, bareForearm ? skinMat : shirtMat);
    forearm.position.set(sign * 0.01, -0.266, 0.008);
    forearm.rotation.x = -0.14;
    forearm.castShadow = isPlayer;

    // Wristwatch / sleeve cuff trim
    const wrist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.039, 0.039, 0.02, segLo),
      sign < 0 ? _chromeMat : _darkTrimMat,
    );
    wrist.position.set(sign * 0.01, -0.492, 0.04);

    // Sculpted palm + angled thumb silhouette
    const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.036, 4, 10), skinMat);
    hand.scale.set(0.72, 1.0, 1.05);
    hand.position.set(sign * 0.01, -0.538, 0.046);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.022, 4, 6), skinMat);
    thumb.position.set(sign * -0.004, -0.53, 0.072);
    thumb.rotation.x = -0.48;

    pivot.add(upperArm, elbow, forearm, wrist, hand, thumb);
    group.add(pivot);
    return pivot;
  };

  const leftLeg = makeLeg(-0.088);
  const rightLeg = makeLeg(0.088);
  const leftArm = makeArm(-0.184);
  const rightArm = makeArm(0.184);

  if (opts.heightScale && opts.heightScale !== 1) {
    group.scale.setScalar(opts.heightScale);
  }

  return { group, leftLeg, rightLeg, leftArm, rightArm, head: headGroup };
}

export const palmWindUniforms = {
  uTime: { value: 0 },
  uWindStrength: { value: 1.0 },
  uWindDir: { value: new THREE.Vector2(0.86, 0.5).normalize() },
};

export interface PalmPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  yaw: number;
  variant?: number;
}

/** Attaches a WebGL-safe GPU wind-swaying vertex shader (plus optional sunset leaf translucency) to foliage materials. */
export function attachInstancedFoliageWind(
  mat: THREE.MeshStandardMaterial,
  swayAmp: number,
  heightScale: number,
  cacheKey: string,
  opts?: { backlit?: boolean; gustPhaseScale?: number },
) {
  const backlit = !!opts?.backlit;
  const gustScale = opts?.gustPhaseScale ?? 1.0;
  mat.customProgramCacheKey = () => `${cacheKey}${backlit ? '_bl' : ''}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = palmWindUniforms.uTime;
    shader.uniforms.uWindStrength = palmWindUniforms.uWindStrength;
    shader.uniforms.uWindDir = palmWindUniforms.uWindDir;
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.uniforms.uHeightInv = { value: 1 / Math.max(0.25, heightScale) };
    shader.uniforms.uGustScale = { value: gustScale };
    if (backlit) {
      shader.uniforms.uSunDir = vehicleEnvUniforms.uSunDir;
      shader.uniforms.uSunColor = vehicleEnvUniforms.uSunColor;
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform float uWindStrength;
uniform vec2 uWindDir;
uniform float uSwayAmp;
uniform float uHeightInv;
uniform float uGustScale;${backlit ? '\nvarying vec3 vFolWorldPos;\nvarying float vFolTipH;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  vec3 _fwOrig = vec3( modelMatrix[3].xyz );
  mat3 _fwM3 = mat3( modelMatrix );
  #ifdef USE_INSTANCING
    _fwOrig = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
    _fwM3 = _fwM3 * mat3( instanceMatrix );
  #endif
  vec3 _fwDir3 = vec3( uWindDir.x, 0.0, uWindDir.y );
  vec3 _flDir3 = vec3( dot( _fwM3[0], _fwDir3 ), 0.0, dot( _fwM3[2], _fwDir3 ) );
  float _flLen = length( _flDir3 );
  vec2 _fLocalWind = _flLen > 1e-4 ? ( _flDir3.xz / _flLen ) : uWindDir;

  float _fh = clamp( transformed.y * uHeightInv, 0.0, 1.5 );
  float _gustBand = 0.72 + 0.34 * sin( uTime * 1.15 - ( _fwOrig.x * uWindDir.x + _fwOrig.z * uWindDir.y ) * 0.085 * uGustScale );
  float _fPhase = _fwOrig.x * 0.27 + _fwOrig.z * 0.21 + transformed.x * 0.35;
  float _fWave = sin( uTime * 2.25 + _fPhase ) * 0.66 + cos( uTime * 3.65 + _fPhase * 1.4 ) * 0.34;
  float _fDisp = ( 0.24 + _fWave * 0.76 ) * uSwayAmp * uWindStrength * _gustBand * ( _fh * _fh );
  transformed.x += _fLocalWind.x * _fDisp;
  transformed.z += _fLocalWind.y * _fDisp;
  transformed.y -= abs( _fDisp ) * 0.14 * _fh;${
    backlit
      ? `
  vFolTipH = clamp( _fh, 0.0, 1.0 );
  vFolWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  #ifdef USE_INSTANCING
    vFolWorldPos = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
  #endif`
      : ''
  }
}`,
      );

    if (backlit) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform vec3 uSunDir;
uniform vec3 uSunColor;
varying vec3 vFolWorldPos;
varying float vFolTipH;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `{
  vec3 _fV = normalize( cameraPosition - vFolWorldPos );
  float _fBack = pow( clamp( dot( -_fV, normalize( uSunDir ) ), 0.0, 1.0 ), 2.4 );
  outgoingLight += diffuseColor.rgb * uSunColor * _fBack * ( 0.18 + 0.42 * vFolTipH );
}
#include <opaque_fragment>`,
        );
    }
  };
}

/** Builds a sculpted multi-lobe organic coastal shrub / hibiscus bush with vertex ambient occlusion. */
export function buildCoastalShrubGeo(): THREE.BufferGeometry {
  const lobes: Array<[number, number, number, number, number, number]> = [
    [0.0, 0.46, 0.0, 0.62, 0.50, 0.60],
    [0.36, 0.34, 0.22, 0.42, 0.36, 0.40],
    [-0.38, 0.36, 0.18, 0.44, 0.38, 0.42],
    [0.14, 0.32, -0.36, 0.42, 0.34, 0.44],
    [-0.20, 0.54, -0.14, 0.38, 0.38, 0.38],
  ];
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const c = new THREE.Color();

  for (let li = 0; li < lobes.length; li++) {
    const [ox, oy, oz, sx, sy, sz] = lobes[li];
    const g = new THREE.IcosahedronGeometry(1, 1);
    const nonIdx = g.index ? g.toNonIndexed() : g;
    const pos = nonIdx.attributes.position;
    const norm = nonIdx.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      // Slight organic foliage irregularity
      const ruffle = 1.0 + 0.12 * Math.sin(v.x * 5.2 + li) * Math.cos(v.z * 4.8 - li * 0.7);
      v.x = v.x * sx * ruffle + ox;
      v.y = Math.max(0.02, v.y * sy * ruffle + oy);
      v.z = v.z * sz * ruffle + oz;
      positions.push(v.x, v.y, v.z);
      n.fromBufferAttribute(norm, i).normalize();
      normals.push(n.x, n.y, n.z);
      const ao = THREE.MathUtils.clamp(0.46 + (v.y / 0.95) * 0.62, 0.42, 1.08);
      c.setRGB(ao, ao * 1.02, ao * 0.95);
      colors.push(c.r, c.g, c.b);
    }
    if (nonIdx !== g) nonIdx.dispose();
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  out.computeBoundingSphere();
  return out;
}

/** Builds a lush multi-frond arching tropical fern / monstera rosette centered at y=0. */
export function buildTropicalFernGeo(frondCount = 9): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const segs = 4;

  for (let f = 0; f < frondCount; f++) {
    const tier = f % 2;
    const ang = (f / frondCount) * Math.PI * 2 + (tier === 1 ? 0.24 : 0);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const px = -sa;
    const pz = ca;
    const len = tier === 0 ? 1.38 : 1.05;
    const rise = tier === 0 ? 0.68 : 0.92;
    const droop = tier === 0 ? 0.56 : 0.32;
    const maxW = tier === 0 ? 0.29 : 0.24;

    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const r0 = t0 * len;
      const r1 = t1 * len;
      const y0 = Math.sin(t0 * Math.PI * 0.72) * rise - t0 * t0 * droop;
      const y1 = Math.sin(t1 * Math.PI * 0.72) * rise - t1 * t1 * droop;
      const w0 = Math.sin(Math.pow(t0, 0.7) * Math.PI) * maxW;
      const w1 = Math.sin(Math.pow(t1, 0.7) * Math.PI) * maxW;

      const l0 = [ca * r0 - px * w0, Math.max(0.02, y0), sa * r0 - pz * w0];
      const m0 = [ca * r0, Math.max(0.04, y0 + 0.045 * (1 - t0 * 0.6)), sa * r0];
      const ri0 = [ca * r0 + px * w0, Math.max(0.02, y0), sa * r0 + pz * w0];
      const l1 = [ca * r1 - px * w1, Math.max(0.01, y1), sa * r1 - pz * w1];
      const m1 = [ca * r1, Math.max(0.03, y1 + 0.045 * (1 - t1 * 0.6)), sa * r1];
      const ri1 = [ca * r1 + px * w1, Math.max(0.01, y1), sa * r1 + pz * w1];

      // Slight V-fold cross section for authentic catching of coastal sunlight
      positions.push(...l0, ...m0, ...m1, ...l0, ...m1, ...l1);
      uvs.push(0, t0, 0.5, t0, 0.5, t1, 0, t0, 0.5, t1, 0, t1);
      positions.push(...m0, ...ri0, ...ri1, ...m0, ...ri1, ...m1);
      uvs.push(0.5, t0, 1, t0, 1, t1, 0.5, t0, 1, t1, 0.5, t1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/** Builds a small cluster of tropical hibiscus/bougainvillea blossoms to sit atop coastal shrubs. */
export function buildBlossomAccentGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const offsets: Array<[number, number, number, number]> = [
    [0.0, 0.88, 0.0, 0.14],
    [0.42, 0.66, 0.28, 0.11],
    [-0.38, 0.64, 0.34, 0.11],
    [0.24, 0.58, -0.44, 0.11],
    [-0.4, 0.72, -0.26, 0.1],
    [0.52, 0.5, -0.18, 0.095],
  ];
  for (const [ox, oy, oz, rad] of offsets) {
    for (let p = 0; p < 5; p++) {
      const a0 = (p / 5) * Math.PI * 2;
      const a1 = a0 + 0.55;
      const tilt = 0.06;
      positions.push(
        ox, oy, oz,
        ox + Math.cos(a0) * rad, oy + tilt, oz + Math.sin(a0) * rad,
        ox + Math.cos(a1) * rad, oy + tilt, oz + Math.sin(a1) * rad,
      );
      uvs.push(0.5, 0.5, 0, 1, 1, 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/** Builds a feathery cluster of tall arching coastal sea oats / dune reeds with sunlit golden seed plumes. */
export function buildSeaOatsGeo(stalkCount = 9): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const tmpC = new THREE.Color();
  const stemBase = new THREE.Color(0x3a6f35);
  const stemMid = new THREE.Color(0x7ca34a);
  const plumeTip = new THREE.Color(0xe6cb78);

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ca: THREE.Color,
    cb: THREE.Color,
    cc: THREE.Color,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    u2: number,
    v2: number,
  ) => {
    positions.push(...a, ...b, ...c);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    uvs.push(u0, v0, u1, v1, u2, v2);
  };

  for (let s = 0; s < stalkCount; s++) {
    const ang = (s / stalkCount) * Math.PI * 2 + (s % 2) * 0.23;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const px = -dz;
    const pz = dx;
    const ox = dx * (0.06 + (s % 3) * 0.08);
    const oz = dz * (0.06 + (s % 3) * 0.08);
    const h = 1.15 + (s % 4) * 0.24;
    const arch = 0.28 + (s % 3) * 0.16;

    // Slender 2-segment arching stalk
    const bL: [number, number, number] = [ox - px * 0.032, 0, oz - pz * 0.032];
    const bR: [number, number, number] = [ox + px * 0.032, 0, oz + pz * 0.032];
    const mL: [number, number, number] = [ox + dx * arch * 0.4 - px * 0.024, h * 0.54, oz + dz * arch * 0.4 - pz * 0.024];
    const mR: [number, number, number] = [ox + dx * arch * 0.4 + px * 0.024, h * 0.54, oz + dz * arch * 0.4 + pz * 0.024];
    const tL: [number, number, number] = [ox + dx * arch * 0.88 - px * 0.016, h * 0.94, oz + dz * arch * 0.88 - pz * 0.016];
    const tR: [number, number, number] = [ox + dx * arch * 0.88 + px * 0.016, h * 0.94, oz + dz * arch * 0.88 + pz * 0.016];
    pushTri(bL, bR, mR, stemBase, stemBase, stemMid, 0, 0, 1, 0, 1, 0.55);
    pushTri(bL, mR, mL, stemBase, stemMid, stemMid, 0, 0, 1, 0.55, 0, 0.55);
    pushTri(mL, mR, tR, stemMid, stemMid, plumeTip, 0, 0.55, 1, 0.55, 1, 0.9);
    pushTri(mL, tR, tL, stemMid, plumeTip, plumeTip, 0, 0.55, 1, 0.9, 0, 0.9);

    // Feathery golden nodding oat plume (crossed diamond fins)
    const pBaseX = ox + dx * arch * 0.84;
    const pBaseY = h * 0.92;
    const pBaseZ = oz + dz * arch * 0.84;
    const pMidX = ox + dx * (arch + 0.22);
    const pMidY = h * 0.98;
    const pMidZ = oz + dz * (arch + 0.22);
    const pTipX = ox + dx * (arch + 0.46);
    const pTipY = h * 0.84;
    const pTipZ = oz + dz * (arch + 0.46);
    tmpC.copy(plumeTip).offsetHSL((s % 3) * 0.01, 0, (s % 2) * 0.06 - 0.03);
    const pw = 0.095;
    pushTri(
      [pBaseX, pBaseY, pBaseZ],
      [pMidX - px * pw, pMidY + 0.04, pMidZ - pz * pw],
      [pTipX, pTipY, pTipZ],
      stemMid,
      tmpC,
      tmpC,
      0.5,
      0,
      0,
      0.5,
      0.5,
      1,
    );
    pushTri(
      [pBaseX, pBaseY, pBaseZ],
      [pTipX, pTipY, pTipZ],
      [pMidX + px * pw, pMidY + 0.04, pMidZ + pz * pw],
      stemMid,
      tmpC,
      tmpC,
      0.5,
      0,
      0.5,
      1,
      1,
      0.5,
    );
    // Vertical plume crest for full 3D silhouette from all angles
    pushTri(
      [pBaseX, pBaseY, pBaseZ],
      [pMidX, pMidY + 0.14, pMidZ],
      [pTipX, pTipY, pTipZ],
      stemMid,
      tmpC,
      tmpC,
      0.5,
      0,
      0.5,
      0.6,
      1,
      1,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/** Builds a lush tropical dwarf fan-palm / banana-leaf rosette with broad ribbed arching fronds. */
export function buildCoastalBroadleafGeo(leafCount = 7): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const baseCol = new THREE.Color(0x165e2d);
  const midCol = new THREE.Color(0x28913e);
  const tipCol = new THREE.Color(0x4fbf46);

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ca: THREE.Color,
    cb: THREE.Color,
    cc: THREE.Color,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    u2: number,
    v2: number,
  ) => {
    positions.push(...a, ...b, ...c);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    uvs.push(u0, v0, u1, v1, u2, v2);
  };

  for (let i = 0; i < leafCount; i++) {
    const tier = i % 2;
    const ang = (i / leafCount) * Math.PI * 2 + tier * 0.28;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const px = -dz;
    const pz = dx;
    const len = tier === 0 ? 1.55 : 1.18;
    const peakY = tier === 0 ? 1.12 : 1.38;
    const tipY = tier === 0 ? 0.56 : 0.94;
    const halfW1 = tier === 0 ? 0.34 : 0.28;
    const halfW2 = tier === 0 ? 0.42 : 0.34;

    const p0: [number, number, number] = [dx * 0.06, 0.08, dz * 0.06];
    const p1L: [number, number, number] = [dx * (len * 0.36) - px * halfW1, peakY * 0.86, dz * (len * 0.36) - pz * halfW1];
    const p1C: [number, number, number] = [dx * (len * 0.36), peakY * 0.94, dz * (len * 0.36)];
    const p1R: [number, number, number] = [dx * (len * 0.36) + px * halfW1, peakY * 0.86, dz * (len * 0.36) + pz * halfW1];
    const p2L: [number, number, number] = [dx * (len * 0.72) - px * halfW2, peakY * 0.92, dz * (len * 0.72) - pz * halfW2];
    const p2C: [number, number, number] = [dx * (len * 0.72), peakY, dz * (len * 0.72)];
    const p2R: [number, number, number] = [dx * (len * 0.72) + px * halfW2, peakY * 0.92, dz * (len * 0.72) + pz * halfW2];
    const tip: [number, number, number] = [dx * len, tipY, dz * len];

    // Ribbed V-fold crease gives each tropical leaf natural sunlit specular contrast
    pushTri(p0, p1L, p1C, baseCol, midCol, midCol, 0.5, 0, 0, 0.36, 0.5, 0.36);
    pushTri(p0, p1C, p1R, baseCol, midCol, midCol, 0.5, 0, 0.5, 0.36, 1, 0.36);
    pushTri(p1L, p2L, p2C, midCol, midCol, tipCol, 0, 0.36, 0, 0.72, 0.5, 0.72);
    pushTri(p1L, p2C, p1C, midCol, tipCol, midCol, 0, 0.36, 0.5, 0.72, 0.5, 0.36);
    pushTri(p1C, p2C, p2R, midCol, tipCol, midCol, 0.5, 0.36, 0.5, 0.72, 1, 0.72);
    pushTri(p1C, p2R, p1R, midCol, midCol, midCol, 0.5, 0.36, 1, 0.72, 1, 0.36);
    pushTri(p2L, tip, p2C, midCol, tipCol, tipCol, 0, 0.72, 0.5, 1, 0.5, 0.72);
    pushTri(p2C, tip, p2R, tipCol, tipCol, midCol, 0.5, 0.72, 0.5, 1, 1, 0.72);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

let _sharedPalmTrunkMat: THREE.MeshStandardMaterial | null = null;
let _sharedPalmLeafMat: THREE.MeshStandardMaterial | null = null;
let _sharedPalmNutMat: THREE.MeshStandardMaterial | null = null;

function getPalmMaterials(textures: ProceduralTextures) {
  if (!_sharedPalmTrunkMat) {
    _sharedPalmTrunkMat = new THREE.MeshStandardMaterial({
      map: textures.palmBarkMap,
      roughness: 0.9,
      vertexColors: true,
    });
    _sharedPalmTrunkMat.customProgramCacheKey = () => 'gtxr_palm_trunk_wind_v2';
    _sharedPalmTrunkMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = palmWindUniforms.uTime;
      shader.uniforms.uWindStrength = palmWindUniforms.uWindStrength;
      shader.uniforms.uWindDir = palmWindUniforms.uWindDir;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
uniform float uWindStrength;
uniform vec2 uWindDir;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{
  vec3 _ptOrig = vec3( modelMatrix[3].xyz );
  mat3 _ptM3 = mat3( modelMatrix );
  #ifdef USE_INSTANCING
    _ptOrig = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
    _ptM3 = _ptM3 * mat3( instanceMatrix );
  #endif
  vec3 _ptDir3 = vec3( uWindDir.x, 0.0, uWindDir.y );
  vec3 _ptLDir = vec3( dot( _ptM3[0], _ptDir3 ), 0.0, dot( _ptM3[2], _ptDir3 ) );
  float _ptLen = length( _ptLDir );
  vec2 _ptWind = _ptLen > 1e-4 ? ( _ptLDir.xz / _ptLen ) : uWindDir;

  float _tH = clamp( transformed.y * 0.1, 0.0, 1.2 );
  float _tPhase = _ptOrig.x * 0.19 + _ptOrig.z * 0.14;
  float _tGust = sin( uTime * 1.25 + _tPhase ) * 0.65 + cos( uTime * 0.68 + _tPhase * 0.7 ) * 0.35;
  float _tDisp = ( 0.22 + 0.36 * _tGust ) * uWindStrength * ( _tH * _tH );
  transformed.x += _ptWind.x * _tDisp;
  transformed.z += _ptWind.y * _tDisp;
  transformed.y -= abs( _tDisp ) * 0.08 * _tH;
}`,
        );
    };
  }

  if (!_sharedPalmLeafMat) {
    _sharedPalmLeafMat = new THREE.MeshStandardMaterial({
      map: textures.palmFrondMap,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.6,
      metalness: 0.04,
      vertexColors: true,
    });
    _sharedPalmLeafMat.customProgramCacheKey = () => 'gtxr_palm_frond_wind_v4';
    _sharedPalmLeafMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = palmWindUniforms.uTime;
      shader.uniforms.uWindStrength = palmWindUniforms.uWindStrength;
      shader.uniforms.uWindDir = palmWindUniforms.uWindDir;
      shader.uniforms.uSunDir = vehicleEnvUniforms.uSunDir;
      shader.uniforms.uSunColor = vehicleEnvUniforms.uSunColor;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
uniform float uWindStrength;
uniform vec2 uWindDir;
attribute vec4 aWindData;
varying vec3 vPalmWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{
  vec3 _pfOrig = vec3( modelMatrix[3].xyz );
  mat3 _pfM3 = mat3( modelMatrix );
  #ifdef USE_INSTANCING
    _pfOrig = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
    _pfM3 = _pfM3 * mat3( instanceMatrix );
  #endif
  vec3 _pfDir3 = vec3( uWindDir.x, 0.0, uWindDir.y );
  vec3 _pfLDir = vec3( dot( _pfM3[0], _pfDir3 ), 0.0, dot( _pfM3[2], _pfDir3 ) );
  float _pfLen = length( _pfLDir );
  vec2 _pfWind = _pfLen > 1e-4 ? ( _pfLDir.xz / _pfLen ) : uWindDir;

  // 1) Exact match to trunk crown tip sway so fronds stay locked to swaying trunk
  float _tH = clamp( aWindData.x * 0.1, 0.0, 1.2 );
  float _tPhase = _pfOrig.x * 0.19 + _pfOrig.z * 0.14;
  float _tGust = sin( uTime * 1.25 + _tPhase ) * 0.65 + cos( uTime * 0.68 + _tPhase * 0.7 ) * 0.35;
  float _tDisp = ( 0.22 + 0.36 * _tGust ) * uWindStrength * ( _tH * _tH );
  transformed.x += _pfWind.x * _tDisp;
  transformed.z += _pfWind.y * _tDisp;
  transformed.y -= abs( _tDisp ) * 0.08 * _tH;

  // 2) Per-frond independent arch whip along spine (aWindData.y) + unique frond phase (aWindData.z)
  float _ft = aWindData.y;
  float _fBend = pow( _ft, 1.36 );
  float _fPhase = _tPhase + aWindData.z;
  float _whipH = sin( uTime * 1.95 + _fPhase - _ft * 2.6 ) * 0.62 + sin( uTime * 3.15 + _fPhase * 1.6 ) * 0.30;
  float _whipV = cos( uTime * 2.15 + _fPhase - _ft * 2.1 ) * 0.62 + sin( uTime * 3.9 + _fPhase ) * 0.28;
  transformed.x += _pfWind.x * ( 0.26 + _whipH * 0.56 ) * uWindStrength * _fBend;
  transformed.z += _pfWind.y * ( 0.26 + _whipH * 0.56 ) * uWindStrength * _fBend;
  transformed.y += _whipV * 0.35 * uWindStrength * _fBend - 0.10 * uWindStrength * _fBend;

  // 3) High-frequency leaflet edge flutter along outer frond edges (aWindData.w)
  float _flutter = sin( uTime * 6.4 + _tPhase * 2.1 + aWindData.z * 3.0 + _ft * 11.0 );
  transformed.y += _flutter * 0.092 * uWindStrength * aWindData.w * ( 0.25 + 0.75 * _ft );
  vPalmWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  #ifdef USE_INSTANCING
    vPalmWorldPos = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
  #endif
}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform vec3 uSunDir;
uniform vec3 uSunColor;
varying vec3 vPalmWorldPos;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `{
  // Live warm backlit leaf subsurface translucency when golden sunlight shines through swaying fronds
  vec3 _pV = normalize( cameraPosition - vPalmWorldPos );
  float _pBack = pow( clamp( dot( -_pV, normalize( uSunDir ) ), 0.0, 1.0 ), 2.2 );
  outgoingLight += diffuseColor.rgb * ( vec3( 0.20, 0.28, 0.08 ) * 0.34 + uSunColor * _pBack * 0.58 );
}
#include <opaque_fragment>`,
        );
    };
  }

  if (!_sharedPalmNutMat) {
    _sharedPalmNutMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.04,
      vertexColors: true,
    });
    _sharedPalmNutMat.customProgramCacheKey = () => 'gtxr_palm_nut_wind_v2';
    _sharedPalmNutMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = palmWindUniforms.uTime;
      shader.uniforms.uWindStrength = palmWindUniforms.uWindStrength;
      shader.uniforms.uWindDir = palmWindUniforms.uWindDir;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
uniform float uWindStrength;
uniform vec2 uWindDir;
attribute vec4 aWindData;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{
  vec3 _pnOrig = vec3( modelMatrix[3].xyz );
  mat3 _pnM3 = mat3( modelMatrix );
  #ifdef USE_INSTANCING
    _pnOrig = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
    _pnM3 = _pnM3 * mat3( instanceMatrix );
  #endif
  vec3 _pnDir3 = vec3( uWindDir.x, 0.0, uWindDir.y );
  vec3 _pnLDir = vec3( dot( _pnM3[0], _pnDir3 ), 0.0, dot( _pnM3[2], _pnDir3 ) );
  float _pnLen = length( _pnLDir );
  vec2 _pnWind = _pnLen > 1e-4 ? ( _pnLDir.xz / _pnLen ) : uWindDir;

  float _tH = clamp( aWindData.x * 0.1, 0.0, 1.2 );
  float _tPhase = _pnOrig.x * 0.19 + _pnOrig.z * 0.14;
  float _tGust = sin( uTime * 1.25 + _tPhase ) * 0.65 + cos( uTime * 0.68 + _tPhase * 0.7 ) * 0.35;
  float _tDisp = ( 0.22 + 0.36 * _tGust ) * uWindStrength * ( _tH * _tH );
  float _nutPendulum = sin( uTime * 2.5 + _tPhase + aWindData.z ) * 0.048 * uWindStrength * aWindData.y;
  transformed.x += _pnWind.x * _tDisp + _nutPendulum;
  transformed.z += _pnWind.y * _tDisp;
  transformed.y -= abs( _tDisp ) * 0.08 * _tH;
}`,
        );
    };
  }

  return {
    trunkMat: _sharedPalmTrunkMat,
    leafMat: _sharedPalmLeafMat,
    nutMat: _sharedPalmNutMat,
  };
}

function mergeWindGeometries(
  parts: Array<{ geo: THREE.BufferGeometry; colorHex?: number; windData?: [number, number, number, number] }>,
): THREE.BufferGeometry {
  const nonIndexed = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    return { g, colorHex: p.colorHex, windData: p.windData };
  });
  let totalVerts = 0;
  for (const item of nonIndexed) {
    totalVerts += item.g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const windData = new Float32Array(totalVerts * 4);

  const tmpCol = new THREE.Color();
  let offset = 0;

  for (const item of nonIndexed) {
    const pos = item.g.attributes.position;
    const norm = item.g.attributes.normal;
    const uv = item.g.attributes.uv;
    const colAttr = item.g.attributes.color;
    const wAttr = item.g.attributes.aWindData;
    const count = pos.count;
    if (item.colorHex !== undefined) tmpCol.setHex(item.colorHex);

    for (let i = 0; i < count; i++) {
      const idx3 = (offset + i) * 3;
      const idx2 = (offset + i) * 2;
      const idx4 = (offset + i) * 4;
      positions[idx3] = pos.getX(i);
      positions[idx3 + 1] = pos.getY(i);
      positions[idx3 + 2] = pos.getZ(i);
      if (norm) {
        normals[idx3] = norm.getX(i);
        normals[idx3 + 1] = norm.getY(i);
        normals[idx3 + 2] = norm.getZ(i);
      } else {
        normals[idx3 + 1] = 1;
      }
      if (uv) {
        uvs[idx2] = uv.getX(i);
        uvs[idx2 + 1] = uv.getY(i);
      }
      if (colAttr) {
        colors[idx3] = colAttr.getX(i);
        colors[idx3 + 1] = colAttr.getY(i);
        colors[idx3 + 2] = colAttr.getZ(i);
      } else if (item.colorHex !== undefined) {
        colors[idx3] = tmpCol.r;
        colors[idx3 + 1] = tmpCol.g;
        colors[idx3 + 2] = tmpCol.b;
      } else {
        colors[idx3] = 1;
        colors[idx3 + 1] = 1;
        colors[idx3 + 2] = 1;
      }
      if (wAttr) {
        windData[idx4] = wAttr.getX(i);
        windData[idx4 + 1] = wAttr.getY(i);
        windData[idx4 + 2] = wAttr.getZ(i);
        windData[idx4 + 3] = wAttr.getW(i);
      } else if (item.windData) {
        windData[idx4] = item.windData[0];
        windData[idx4 + 1] = item.windData[1];
        windData[idx4 + 2] = item.windData[2];
        windData[idx4 + 3] = item.windData[3];
      }
    }
    offset += count;
    item.g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.setAttribute('aWindData', new THREE.BufferAttribute(windData, 4));
  out.computeBoundingSphere();
  return out;
}

function buildCurvedFrondGeo(
  length: number,
  width: number,
  attachY: number,
  frondPhase: number,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 4, 11);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  const wArr = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / length));
    const edgeRatio = Math.min(1, Math.abs(x) / Math.max(0.01, width * 0.5));
    // Natural arching California/coconut palm curve with V-fold spine crease
    const archZ = Math.pow(t, 1.38) * (length * 0.48) - Math.abs(x) * (0.18 + 0.08 * t);
    const curveY = y * (1 - t * 0.25) - Math.pow(t, 2.25) * (length * 0.34);
    pos.setY(i, curveY);
    pos.setZ(i, archZ);
    wArr[i * 4] = attachY;
    wArr[i * 4 + 1] = t;
    wArr[i * 4 + 2] = frondPhase;
    wArr[i * 4 + 3] = edgeRatio;
  }
  pos.needsUpdate = true;
  geo.setAttribute('aWindData', new THREE.BufferAttribute(wArr, 4));
  geo.computeVertexNormals();
  return geo;
}

interface PalmVariantGeos {
  trunkGeo: THREE.BufferGeometry;
  nutGeo: THREE.BufferGeometry;
  frondGeo: THREE.BufferGeometry;
}

let _palmVariantGeos: PalmVariantGeos[] | null = null;

function seededPalmRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getPalmVariantGeometries(): PalmVariantGeos[] {
  if (_palmVariantGeos) return _palmVariantGeos;
  const variants: PalmVariantGeos[] = [];
  const baseH = 10.0;
  const leanPresets: Array<[number, number]> = [
    [1.05, 0.38],
    [-0.95, 0.68],
    [0.42, -1.12],
    [-0.64, -0.58],
  ];

  for (let v = 0; v < 4; v++) {
    const rng = seededPalmRand(7701 + v * 313);
    const [leanX, leanZ] = leanPresets[v];
    const crownY = baseH - 0.14;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanX * 0.22, baseH * 0.34, leanZ * 0.22),
      new THREE.Vector3(leanX * 0.66, baseH * 0.72, leanZ * 0.66),
      new THREE.Vector3(leanX, baseH, leanZ),
    ]);

    // 1) Tapered ringed trunk + dry petiole crown collar skirt
    const tubeGeo = new THREE.TubeGeometry(curve, 14, 0.255, 9, false);
    const tPos = tubeGeo.attributes.position;
    const centerPt = new THREE.Vector3();
    const vert = new THREE.Vector3();
    for (let i = 0; i < tPos.count; i++) {
      const ringIdx = Math.floor(i / 10);
      const t = Math.min(1, ringIdx / 14);
      curve.getPointAt(t, centerPt);
      vert.fromBufferAttribute(tPos, i).sub(centerPt);
      const taper = (1 - t) * 1.18 + t * 0.6 + (t < 0.14 ? (0.14 - t) * 2.25 : 0);
      vert.multiplyScalar(taper).add(centerPt);
      tPos.setXYZ(i, vert.x, vert.y, vert.z);
    }
    tPos.needsUpdate = true;
    tubeGeo.computeVertexNormals();

    const skirtGeo = new THREE.ConeGeometry(0.49, 0.78, 10, 1, true);
    skirtGeo.translate(leanX, crownY - 0.36, leanZ);
    const trunkGeo = mergeWindGeometries([
      { geo: tubeGeo, colorHex: 0xebe2d8 },
      { geo: skirtGeo, colorHex: 0x8a6d4b },
    ]);
    tubeGeo.dispose();
    skirtGeo.dispose();

    // 2) Rich two-tone coconut cluster nestled tightly beneath fronds
    const nutParts: Array<{ geo: THREE.BufferGeometry; colorHex: number; windData: [number, number, number, number] }> = [];
    const nutCount = 8;
    const nutColors = [0x6e4e24, 0x5c401c, 0x7b8c32, 0x677a2b, 0x4f3518];
    for (let n = 0; n < nutCount; n++) {
      const ang = (n / nutCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const tier = n % 2;
      const rOff = 0.22 + tier * 0.08 + rng() * 0.04;
      const yOff = crownY - 0.18 - tier * 0.19;
      const nGeo = new THREE.SphereGeometry(0.16 + rng() * 0.025, 8, 7);
      nGeo.scale(0.88, 1.18, 0.88);
      nGeo.rotateZ((rng() - 0.5) * 0.35);
      nGeo.translate(leanX + Math.cos(ang) * rOff, yOff, leanZ + Math.sin(ang) * rOff);
      nutParts.push({
        geo: nGeo,
        colorHex: nutColors[(n + v) % nutColors.length],
        windData: [crownY, 0.7 + tier * 0.3, ang, 0],
      });
    }
    const nutGeo = mergeWindGeometries(nutParts);
    for (const p of nutParts) p.geo.dispose();

    // 3) Lush 3-tier pinnate crown (8 outer drooping + 7 mid sweeping + 4 upright spear fronds = 19 fronds)
    const frondParts: Array<{ geo: THREE.BufferGeometry; colorHex: number }> = [];
    const addFrondTier = (
      count: number,
      lenBase: number,
      wBase: number,
      pitchBase: number,
      pitchSpread: number,
      yawOffset: number,
      tints: number[],
    ) => {
      for (let i = 0; i < count; i++) {
        const yaw = (i / count) * Math.PI * 2 + yawOffset + (rng() - 0.5) * 0.18;
        const pitch = pitchBase + rng() * pitchSpread;
        const roll = (rng() - 0.5) * 0.22;
        const len = lenBase * (0.9 + rng() * 0.18);
        const wid = wBase * (0.92 + rng() * 0.14);
        const fGeo = buildCurvedFrondGeo(len, wid, crownY, yaw + i * 0.45);
        fGeo.rotateX(pitch);
        fGeo.rotateZ(roll);
        fGeo.rotateY(yaw);
        fGeo.translate(leanX, crownY, leanZ);
        frondParts.push({
          geo: fGeo,
          colorHex: tints[(i + v) % tints.length],
        });
      }
    };

    // Lower drooping mature fronds (warm sunlit olive-emerald)
    addFrondTier(8, 4.45, 1.98, 0.76, 0.24, 0.0, [0xcbe4aa, 0xd8ea9f, 0xbfdcae]);
    // Mid sweeping canopy fronds (rich tropical emerald)
    addFrondTier(7, 4.15, 1.88, 0.4, 0.2, 0.26, [0xe2f5cc, 0xd2efc0, 0xedf6cb]);
    // Upper young spear fronds (vibrant lime-green shoots)
    addFrondTier(4, 3.35, 1.56, 0.1, 0.15, 0.52, [0xeff9c4, 0xf4fca8]);

    const frondGeo = mergeWindGeometries(frondParts);
    for (const p of frondParts) p.geo.dispose();

    variants.push({ trunkGeo, nutGeo, frondGeo });
  }

  _palmVariantGeos = variants;
  return variants;
}

export interface PalmLodBatches {
  group: THREE.Group;
  updateLod: (px: number, pz: number, highDist: number, farDist: number, shadowDist: number) => void;
}

let _palmLod1TrunkGeo: THREE.BufferGeometry | null = null;
let _palmLod1CrownGeo: THREE.BufferGeometry | null = null;
let _palmLod1TrunkMat: THREE.MeshLambertMaterial | null = null;
let _palmLod1CrownMat: THREE.MeshLambertMaterial | null = null;

function getPalmLod1Assets(): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
  trunkMat: THREE.MeshLambertMaterial;
  crownMat: THREE.MeshLambertMaterial;
} {
  if (!_palmLod1TrunkGeo) {
    const g = new THREE.CylinderGeometry(0.16, 0.34, 9.6, 5, 1);
    g.translate(0, 4.8, 0);
    _palmLod1TrunkGeo = g;
  }
  if (!_palmLod1CrownGeo) {
    // Ultra-lightweight 3-plane crossed tropical crown proxy (only 12 triangles per distant palm!)
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    const planes = 3;
    const w = 3.2;
    const hTop = 11.4;
    const hMid = 9.5;
    const hBot = 7.6;
    for (let p = 0; p < planes; p++) {
      const ang = (p / planes) * Math.PI;
      const dx = Math.cos(ang) * w;
      const dz = Math.sin(ang) * w;
      const base = p * 4;
      positions.push(
        0, hTop, 0,
        dx, hBot, dz,
        0, hMid - 0.5, 0,
        -dx, hBot, -dz,
      );
      normals.push(0, 1, 0, 0, 0.8, 0, 0, 1, 0, 0, 0.8, 0);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    cg.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    cg.setIndex(indices);
    _palmLod1CrownGeo = cg;
  }
  if (!_palmLod1TrunkMat) {
    _palmLod1TrunkMat = new THREE.MeshLambertMaterial({ color: 0x7b6048 });
  }
  if (!_palmLod1CrownMat) {
    _palmLod1CrownMat = new THREE.MeshLambertMaterial({ color: 0x387c3a, side: THREE.DoubleSide });
  }
  return {
    trunkGeo: _palmLod1TrunkGeo,
    crownGeo: _palmLod1CrownGeo,
    trunkMat: _palmLod1TrunkMat,
    crownMat: _palmLod1CrownMat,
  };
}

/**
 * Spatial-chunked 2-tier GPU-instanced coconut palms:
 * - LOD0 (close): Full curved trunk + coconuts + wind-swaying multi-leaflet frond crowns (frustum culled per 240m cell)
 * - LOD1 (mid/far): Ultra-low-poly 5-sided trunk + 12-triangle crown proxy (zero wind shader, zero shadow cast)
 * - Beyond farDist: Culled completely
 */
export function createPalmInstancedLodBatches(
  textures: ProceduralTextures,
  placements: PalmPlacement[],
): PalmLodBatches {
  const root = new THREE.Group();
  if (!placements.length) {
    return { group: root, updateLod: () => {} };
  }

  const { trunkMat, leafMat, nutMat } = getPalmMaterials(textures);
  const variants = getPalmVariantGeometries();
  const lod1 = getPalmLod1Assets();

  const CHUNK_SIZE = 240;
  interface ChunkEntry {
    cx: number;
    cz: number;
    lod0Group: THREE.Group;
    lod1Group: THREE.Group;
    shadowTrunks: THREE.InstancedMesh[];
  }

  const cellMap = new Map<string, PalmPlacement[]>();
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const gx = Math.floor(p.x / CHUNK_SIZE);
    const gz = Math.floor(p.z / CHUNK_SIZE);
    const key = `${gx},${gz}`;
    let list = cellMap.get(key);
    if (!list) {
      list = [];
      cellMap.set(key, list);
    }
    list.push(p);
  }

  const chunks: ChunkEntry[] = [];
  const dummy = new THREE.Object3D();
  const frondTint = new THREE.Color();

  cellMap.forEach((cellList) => {
    let sumX = 0;
    let sumZ = 0;
    for (let i = 0; i < cellList.length; i++) {
      sumX += cellList[i].x;
      sumZ += cellList[i].z;
    }
    const cx = sumX / cellList.length;
    const cz = sumZ / cellList.length;

    const lod0Group = new THREE.Group();
    const lod1Group = new THREE.Group();
    const shadowTrunks: THREE.InstancedMesh[] = [];

    // Build LOD0 variant batches inside this 240m chunk
    const buckets: PalmPlacement[][] = [[], [], [], []];
    for (let i = 0; i < cellList.length; i++) {
      const p = cellList[i];
      const vIdx = p.variant !== undefined ? ((p.variant % 4) + 4) % 4 : i % 4;
      buckets[vIdx].push(p);
    }
    for (let v = 0; v < 4; v++) {
      const list = buckets[v];
      if (!list.length) continue;
      const geos = variants[v];
      const trunkInst = new THREE.InstancedMesh(geos.trunkGeo, trunkMat, list.length);
      const nutInst = new THREE.InstancedMesh(geos.nutGeo, nutMat, list.length);
      const frondInst = new THREE.InstancedMesh(geos.frondGeo, leafMat, list.length);

      trunkInst.castShadow = false;
      trunkInst.receiveShadow = true;
      nutInst.castShadow = false;
      nutInst.receiveShadow = false;
      frondInst.castShadow = false;
      frondInst.receiveShadow = true;

      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
        nutInst.setMatrixAt(i, dummy.matrix);
        frondInst.setMatrixAt(i, dummy.matrix);

        const hShift = ((Math.sin(p.x * 1.13 + p.z * 0.77) * 0.5 + 0.5) - 0.5) * 0.035;
        const lShift = ((Math.cos(p.z * 1.37 - p.x * 0.53) * 0.5 + 0.5) - 0.5) * 0.18;
        frondTint.setHSL(0.30 + hShift, 0.22, 0.90 + lShift);
        frondInst.setColorAt(i, frondTint);
      }

      trunkInst.instanceMatrix.needsUpdate = true;
      nutInst.instanceMatrix.needsUpdate = true;
      frondInst.instanceMatrix.needsUpdate = true;
      if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      nutInst.computeBoundingSphere();
      frondInst.computeBoundingSphere();
      trunkInst.frustumCulled = true;
      nutInst.frustumCulled = true;
      frondInst.frustumCulled = true;
      trunkInst.matrixAutoUpdate = false;
      nutInst.matrixAutoUpdate = false;
      frondInst.matrixAutoUpdate = false;
      shadowTrunks.push(trunkInst);
      lod0Group.add(trunkInst, nutInst, frondInst);
    }

    // Build LOD1 ultra-low-poly proxy (only 2 draw calls for the whole chunk!)
    const lod1Trunk = new THREE.InstancedMesh(lod1.trunkGeo, lod1.trunkMat, cellList.length);
    const lod1Crown = new THREE.InstancedMesh(lod1.crownGeo, lod1.crownMat, cellList.length);
    for (let i = 0; i < cellList.length; i++) {
      const p = cellList[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      lod1Trunk.setMatrixAt(i, dummy.matrix);
      lod1Crown.setMatrixAt(i, dummy.matrix);
    }
    lod1Trunk.instanceMatrix.needsUpdate = true;
    lod1Crown.instanceMatrix.needsUpdate = true;
    lod1Trunk.computeBoundingSphere();
    lod1Crown.computeBoundingSphere();
    lod1Trunk.frustumCulled = true;
    lod1Crown.frustumCulled = true;
    lod1Trunk.castShadow = false;
    lod1Crown.castShadow = false;
    lod1Trunk.matrixAutoUpdate = false;
    lod1Crown.matrixAutoUpdate = false;
    lod1Group.add(lod1Trunk, lod1Crown);

    lod0Group.visible = false;
    lod1Group.visible = false;
    lod0Group.matrixAutoUpdate = false;
    lod1Group.matrixAutoUpdate = false;
    root.add(lod0Group, lod1Group);
    chunks.push({ cx, cz, lod0Group, lod1Group, shadowTrunks });
  });

  const updateLod = (px: number, pz: number, highDist: number, farDist: number, shadowDist: number) => {
    // Add chunk half-diagonal pad (~140m) so palms near chunk edges switch smoothly without pop-in
    const hiR = highDist + 130;
    const farR = farDist + 140;
    const shR = shadowDist + 120;
    const hiSq = hiR * hiR;
    const farSq = farR * farR;
    const shSq = shR * shR;
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      const dx = ch.cx - px;
      const dz = ch.cz - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= hiSq) {
        ch.lod0Group.visible = true;
        ch.lod1Group.visible = false;
        const wantShadow = dSq <= shSq;
        for (let k = 0; k < ch.shadowTrunks.length; k++) {
          ch.shadowTrunks[k].castShadow = wantShadow;
        }
      } else if (dSq <= farSq) {
        ch.lod0Group.visible = false;
        ch.lod1Group.visible = true;
      } else {
        ch.lod0Group.visible = false;
        ch.lod1Group.visible = false;
      }
    }
  };

  // Prime initial visibility near downtown spawn (0, 0)
  updateLod(0, 0, 175, 440, 56);

  return { group: root, updateLod };
}

/** Populates coconut palms across the world using spatial-chunked GPU instancing with 2-tier LOD. */
export function createPalmInstancedBatches(
  textures: ProceduralTextures,
  placements: PalmPlacement[],
): THREE.Group {
  return createPalmInstancedLodBatches(textures, placements).group;
}

export function buildPalmTree(textures: ProceduralTextures, height = 9.5): THREE.Group {
  const group = new THREE.Group();
  const { trunkMat, leafMat, nutMat } = getPalmMaterials(textures);
  const variants = getPalmVariantGeometries();
  const variant = variants[Math.floor(Math.random() * variants.length)];
  const scale = height / 10.0;

  const trunk = new THREE.Mesh(variant.trunkGeo, trunkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  const nuts = new THREE.Mesh(variant.nutGeo, nutMat);
  nuts.receiveShadow = true;
  const fronds = new THREE.Mesh(variant.frondGeo, leafMat);
  fronds.castShadow = true;
  fronds.receiveShadow = true;

  group.add(trunk, nuts, fronds);
  group.scale.setScalar(scale);
  group.rotation.y = Math.random() * Math.PI * 2;
  return group;
}

let _sharedPoleMat: THREE.MeshStandardMaterial | null = null;

export interface StreetLampPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * Renders hundreds of street lamps across the entire city in just 5 GPU-instanced draw calls
 * (eliminating ~850+ individual meshes/sprites & hundreds of shadow casters).
 */
export function createInstancedStreetLamps(
  placements: StreetLampPlacement[],
  bulbMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const root = new THREE.Group();
  if (!placements.length) return root;
  if (!_sharedPoleMat) {
    _sharedPoleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.42, metalness: 0.82 });
  }
  const poleMat = _sharedPoleMat;

  const baseGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.55, 7);
  baseGeo.translate(0, 0.275, 0);
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.13, 6.4, 7);
  poleGeo.translate(0, 3.2, 0);
  const armGeo = new THREE.BoxGeometry(0.09, 0.09, 1.7);
  armGeo.translate(0, 6.32, 0.78);
  const housingGeo = new THREE.BoxGeometry(0.36, 0.12, 0.62);
  housingGeo.translate(0, 6.26, 1.55);
  const bulbGeo = new THREE.BoxGeometry(0.28, 0.06, 0.5);
  bulbGeo.translate(0, 6.19, 1.55);

  const count = placements.length;
  const baseInst = new THREE.InstancedMesh(baseGeo, poleMat, count);
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, count);
  const armInst = new THREE.InstancedMesh(armGeo, poleMat, count);
  const housingInst = new THREE.InstancedMesh(housingGeo, poleMat, count);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, count);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    baseInst.setMatrixAt(i, dummy.matrix);
    poleInst.setMatrixAt(i, dummy.matrix);
    armInst.setMatrixAt(i, dummy.matrix);
    housingInst.setMatrixAt(i, dummy.matrix);
    bulbInst.setMatrixAt(i, dummy.matrix);
  }
  for (const inst of [baseInst, poleInst, armInst, housingInst, bulbInst]) {
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.computeBoundingSphere();
    inst.frustumCulled = true;
    inst.matrixAutoUpdate = false;
    root.add(inst);
  }
  root.matrixAutoUpdate = false;
  return root;
}

export function buildStreetLamp(
  bulbMat?: THREE.MeshStandardMaterial,
  haloMat?: THREE.SpriteMaterial,
  outerHaloMat?: THREE.SpriteMaterial,
): THREE.Group {
  const g = new THREE.Group();
  if (!_sharedPoleMat) {
    _sharedPoleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.42, metalness: 0.82 });
  }
  const poleMat = _sharedPoleMat;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.55, 8), poleMat);
  base.position.y = 0.275;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 6.4, 8), poleMat);
  pole.position.y = 3.2;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.7), poleMat);
  arm.position.set(0, 6.32, 0.78);
  g.add(arm);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.62), poleMat);
  housing.position.set(0, 6.26, 1.55);
  g.add(housing);

  const mat =
    bulbMat ??
    new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffc978, emissiveIntensity: 1.4 });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.5), mat);
  bulb.position.set(0, 6.19, 1.55);
  g.add(bulb);

  if (haloMat) {
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, 6.08, 1.55);
    halo.scale.set(2.15, 2.15, 1);
    halo.renderOrder = 4;
    g.add(halo);
  }
  if (outerHaloMat) {
    const outerHalo = new THREE.Sprite(outerHaloMat);
    outerHalo.position.set(0, 5.95, 1.55);
    outerHalo.scale.set(6.8, 5.8, 1);
    outerHalo.renderOrder = 3;
    g.add(outerHalo);
  }
  return g;
}

export interface TrafficLightBulbMats {
  redMat: THREE.MeshStandardMaterial;
  ambMat: THREE.MeshStandardMaterial;
  grnMat: THREE.MeshStandardMaterial;
  redHaloMat?: THREE.MeshBasicMaterial;
  ambHaloMat?: THREE.MeshBasicMaterial;
  grnHaloMat?: THREE.MeshBasicMaterial;
}

export interface TrafficLightPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  isNS: boolean;
}

const _tlMetalMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.44, metalness: 0.82 });
const _tlHousingMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.52, metalness: 0.45 });
const _tlPoleGeo = new THREE.CylinderGeometry(0.11, 0.15, 5.85, 7);
const _tlBoomGeo = new THREE.BoxGeometry(0.15, 0.15, 4.7);
const _tlBoxGeo = new THREE.BoxGeometry(0.42, 1.32, 0.44);
const _tlLowerBoxGeo = new THREE.BoxGeometry(0.32, 0.92, 0.34);
const _tlLensGeo = new THREE.SphereGeometry(0.145, 7, 6);
const _tlLowerLensGeo = new THREE.SphereGeometry(0.105, 6, 5);
const _tlVisorGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.24, 8, 1, true, -Math.PI * 0.6, Math.PI * 1.2);
const _tlHaloGeo = new THREE.CircleGeometry(0.42, 10);
const _tlLowerHaloGeo = new THREE.CircleGeometry(0.30, 8);

/**
 * Renders ALL 570+ city traffic signals in just 16 GPU-instanced draw calls
 * (replacing ~19,650 individual THREE.Mesh draw calls & ~1,150 shadow casters!)
 * while preserving real-time N-S / E-W Red/Amber/Green material phase switching.
 */
export function createInstancedTrafficLights(
  placements: TrafficLightPlacement[],
  nsSignals: TrafficLightBulbMats,
  ewSignals: TrafficLightBulbMats,
): THREE.Group {
  const root = new THREE.Group();
  if (!placements.length) return root;

  const total = placements.length;
  const poleGeo = _tlPoleGeo.clone();
  poleGeo.translate(0, 2.92, 0);
  const boomGeo = _tlBoomGeo.clone();
  boomGeo.translate(0, 5.66, 2.35);
  const mainBoxGeo = _tlBoxGeo.clone();
  mainBoxGeo.translate(0, 5.38, 4.05);
  const lowBoxGeo = _tlLowerBoxGeo.clone();
  lowBoxGeo.translate(0, 3.05, 0.24);

  const poleInst = new THREE.InstancedMesh(poleGeo, _tlMetalMat, total);
  const boomInst = new THREE.InstancedMesh(boomGeo, _tlMetalMat, total);
  const mainBoxInst = new THREE.InstancedMesh(mainBoxGeo, _tlHousingMat, total);
  const lowBoxInst = new THREE.InstancedMesh(lowBoxGeo, _tlHousingMat, total);

  const nsList: TrafficLightPlacement[] = [];
  const ewList: TrafficLightPlacement[] = [];

  const dummy = new THREE.Object3D();
  for (let i = 0; i < total; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);
    boomInst.setMatrixAt(i, dummy.matrix);
    mainBoxInst.setMatrixAt(i, dummy.matrix);
    lowBoxInst.setMatrixAt(i, dummy.matrix);
    if (p.isNS) nsList.push(p);
    else ewList.push(p);
  }

  for (const inst of [poleInst, boomInst, mainBoxInst, lowBoxInst]) {
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.computeBoundingSphere();
    inst.frustumCulled = true;
    inst.matrixAutoUpdate = false;
    root.add(inst);
  }

  // Helper to batch all overhead + lower lenses (and optional halos) per color phase (NS / EW)
  const addPhaseLenses = (list: TrafficLightPlacement[], mats: TrafficLightBulbMats) => {
    if (!list.length) return;
    const specs: Array<{
      dy: number;
      lowerDy: number;
      mat: THREE.MeshStandardMaterial;
      haloMat?: THREE.MeshBasicMaterial;
    }> = [
      { dy: 0.40, lowerDy: 0.28, mat: mats.redMat, haloMat: mats.redHaloMat },
      { dy: 0.0, lowerDy: 0.0, mat: mats.ambMat, haloMat: mats.ambHaloMat },
      { dy: -0.40, lowerDy: -0.28, mat: mats.grnMat, haloMat: mats.grnHaloMat },
    ];
    const baseMat = new THREE.Matrix4();
    const localMat = new THREE.Matrix4();
    const outMat = new THREE.Matrix4();
    const qBase = new THREE.Quaternion();
    const qSide = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3(1, 1, 1);
    const yAxis = new THREE.Vector3(0, 1, 0);

    for (const sp of specs) {
      // 4 lenses per pole (2 sides overhead + 2 sides lower repeater)
      const lensInst = new THREE.InstancedMesh(_tlLensGeo, sp.mat, list.length * 4);
      const haloInst = sp.haloMat ? new THREE.InstancedMesh(_tlHaloGeo, sp.haloMat, list.length * 2) : null;
      let li = 0;
      let hi = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        qBase.setFromAxisAngle(yAxis, p.yaw);
        pos.set(p.x, p.y, p.z);
        baseMat.compose(pos, qBase, scl);

        for (const sideSign of [1, -1] as const) {
          // Overhead lens
          localMat.makeTranslation(sideSign * 0.20, 5.38 + sp.dy, 4.05);
          outMat.multiplyMatrices(baseMat, localMat);
          lensInst.setMatrixAt(li++, outMat);

          // Lower pole repeater lens (scaled slightly smaller)
          localMat.compose(
            new THREE.Vector3(sideSign * 0.16, 3.05 + sp.lowerDy, 0.24),
            qSide.set(0, 0, 0, 1),
            new THREE.Vector3(0.74, 0.74, 0.74),
          );
          outMat.multiplyMatrices(baseMat, localMat);
          lensInst.setMatrixAt(li++, outMat);

          // Overhead additive halo facing oncoming traffic
          if (haloInst) {
            qSide.setFromAxisAngle(yAxis, sideSign * (Math.PI / 2));
            localMat.compose(
              new THREE.Vector3(sideSign * 0.31, 5.38 + sp.dy, 4.05),
              qSide,
              scl,
            );
            outMat.multiplyMatrices(baseMat, localMat);
            haloInst.setMatrixAt(hi++, outMat);
          }
        }
      }
      lensInst.instanceMatrix.needsUpdate = true;
      lensInst.castShadow = false;
      lensInst.receiveShadow = false;
      lensInst.computeBoundingSphere();
      lensInst.frustumCulled = true;
      lensInst.matrixAutoUpdate = false;
      root.add(lensInst);

      if (haloInst) {
        haloInst.instanceMatrix.needsUpdate = true;
        haloInst.castShadow = false;
        haloInst.receiveShadow = false;
        haloInst.renderOrder = 3;
        haloInst.computeBoundingSphere();
        haloInst.frustumCulled = true;
        haloInst.matrixAutoUpdate = false;
        root.add(haloInst);
      }
    }
  };

  addPhaseLenses(nsList, nsSignals);
  addPhaseLenses(ewList, ewSignals);
  root.matrixAutoUpdate = false;
  return root;
}

export function buildTrafficLight(isGreen: boolean, sharedMats?: TrafficLightBulbMats): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(_tlPoleGeo, _tlMetalMat);
  pole.position.y = 2.92;
  g.add(pole);

  // Cantilever mast arm extending out over the driving lane along +Z
  const boom = new THREE.Mesh(_tlBoomGeo, _tlMetalMat);
  boom.position.set(0, 5.66, 2.35);
  g.add(boom);

  // Main overhead dual-sided housing facing oncoming drivers along ±X
  const box = new THREE.Mesh(_tlBoxGeo, _tlHousingMat);
  box.position.set(0, 5.38, 4.05);
  g.add(box);

  // Lower pole repeater housing at eye/windshield height facing ±X
  const lowerBox = new THREE.Mesh(_tlLowerBoxGeo, _tlHousingMat);
  lowerBox.position.set(0, 3.05, 0.24);
  g.add(lowerBox);

  const redMat =
    sharedMats?.redMat ??
    new THREE.MeshStandardMaterial({ color: 0xff2626, emissive: 0xff1616, emissiveIntensity: isGreen ? 0.12 : 5.5 });
  const ambMat =
    sharedMats?.ambMat ??
    new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xff9d00, emissiveIntensity: 0.12 });
  const grnMat =
    sharedMats?.grnMat ??
    new THREE.MeshStandardMaterial({ color: 0x22ff77, emissive: 0x12ef66, emissiveIntensity: isGreen ? 5.5 : 0.12 });

  const redHaloMat = sharedMats?.redHaloMat;
  const ambHaloMat = sharedMats?.ambHaloMat;
  const grnHaloMat = sharedMats?.grnHaloMat;

  const lensSpecs: Array<{
    dy: number;
    lowerDy: number;
    mat: THREE.MeshStandardMaterial;
    haloMat?: THREE.MeshBasicMaterial;
  }> = [
    { dy: 0.40, lowerDy: 0.28, mat: redMat, haloMat: redHaloMat },
    { dy: 0.0, lowerDy: 0.0, mat: ambMat, haloMat: ambHaloMat },
    { dy: -0.40, lowerDy: -0.28, mat: grnMat, haloMat: grnHaloMat },
  ];

  for (const sideSign of [1, -1] as const) {
    for (const ls of lensSpecs) {
      const lens = new THREE.Mesh(_tlLensGeo, ls.mat);
      lens.position.set(sideSign * 0.20, 5.38 + ls.dy, 4.05);
      g.add(lens);

      const visor = new THREE.Mesh(_tlVisorGeo, _tlHousingMat);
      visor.rotation.z = sideSign * (Math.PI / 2);
      visor.position.set(sideSign * 0.28, 5.38 + ls.dy + 0.02, 4.05);
      g.add(visor);

      if (ls.haloMat) {
        const halo = new THREE.Mesh(_tlHaloGeo, ls.haloMat);
        halo.rotation.y = sideSign * (Math.PI / 2);
        halo.position.set(sideSign * 0.31, 5.38 + ls.dy, 4.05);
        halo.renderOrder = 3;
        g.add(halo);
      }

      const lowLens = new THREE.Mesh(_tlLowerLensGeo, ls.mat);
      lowLens.position.set(sideSign * 0.16, 3.05 + ls.lowerDy, 0.24);
      g.add(lowLens);

      if (ls.haloMat) {
        const lowHalo = new THREE.Mesh(_tlLowerHaloGeo, ls.haloMat);
        lowHalo.rotation.y = sideSign * (Math.PI / 2);
        lowHalo.position.set(sideSign * 0.21, 3.05 + ls.lowerDy, 0.24);
        lowHalo.renderOrder = 3;
        g.add(lowHalo);
      }
    }
  }
  return g;
}

export function buildPickupModel(
  kind: PickupEntity['kind'],
  textures: ProceduralTextures,
  weaponId?: WeaponId,
  withParachute = false,
): THREE.Group {
  const g = new THREE.Group();
  const colorMap: Record<PickupEntity['kind'], number> = {
    cash: 0x22d95c,
    repair: 0x4db8ff,
    armor: 0x46b8ff,
    ammo: 0xffb830,
    heist: 0xffb82e,
    weapon: 0xff4df0,
  };
  const col = colorMap[kind];
  const mat = new THREE.MeshStandardMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: kind === 'heist' ? 1.25 : kind === 'weapon' ? 0.95 : 0.65,
    roughness: 0.22,
    metalness: 0.65,
  });

  if (kind === 'heist') {
    // Sleek golden/magenta ground target ring (NO ugly opaque pink tube!)
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.55, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffcc33, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    );
    outerRing.position.y = 0.06;
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.5, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff3da5, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
    );
    innerRing.position.y = 0.07;
    g.add(outerRing, innerRing);

    const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.34), mat);
    caseMesh.position.y = 1.45;
    g.add(caseMesh);
  } else if (kind === 'weapon') {
    // Tactical military airdrop crate with hazard stripe & floating holographic weapon silhouette
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x232d26, roughness: 0.62, metalness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x526058, roughness: 0.38, metalness: 0.78 });
    const flareMat = new THREE.MeshBasicMaterial({
      color: 0xff4df0,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 0.78), crateMat);
    crate.position.y = 0.31;
    const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.66, 0.82), trimMat);
    bandL.position.set(-0.34, 0.32, 0);
    const bandR = bandL.clone();
    bandR.position.x = 0.34;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.11, 0.81), mat);
    stripe.position.set(0, 0.42, 0);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.1, 0.84), trimMat);
    lid.position.y = 0.63;
    g.add(crate, bandL, bandR, stripe, lid);

    // Floating weapon model displayed above the crate
    const wKind =
      weaponId && weaponId !== 'unarmed' && weaponId !== 'pistol'
        ? weaponId
        : weaponId === 'pistol'
          ? 'pistol'
          : 'rifle';
    const wModel = buildWeaponModel(wKind);
    wModel.scale.setScalar(wKind === 'rpg' ? 1.5 : wKind === 'katana' ? 1.55 : 1.75);
    wModel.rotation.set(0, Math.PI * 0.25, 0.12);
    wModel.position.y = 1.48;
    wModel.name = 'floating_weapon';
    g.add(wModel);

    // Vertical light beacon column & ground flare ring
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.68, 22, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff4df0,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    beam.position.y = 11;
    const gRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 28).rotateX(-Math.PI / 2),
      flareMat,
    );
    gRing.position.y = 0.08;
    g.add(beam, gRing);

    if (withParachute) {
      const chute = new THREE.Group();
      chute.name = 'parachute_canopy';
      const canopyMat = new THREE.MeshStandardMaterial({
        color: 0xf43f8e,
        emissive: 0x5c0c32,
        emissiveIntensity: 0.35,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        canopyMat,
      );
      canopy.position.y = 3.9;
      canopy.scale.set(1.1, 0.72, 1.1);
      chute.add(canopy);
      const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.7 });
      const corners = [
        [-1.35, -0.9], [1.35, -0.9], [-1.35, 0.9], [1.35, 0.9],
      ];
      for (const [cx, cz] of corners) {
        const len = Math.hypot(cx * 0.9, 3.6, cz * 0.9);
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 4), cordMat);
        cord.position.set(cx * 0.65, 2.35, cz * 0.65);
        cord.lookAt(cx * 1.15, 4.1, cz * 1.15);
        cord.rotateX(Math.PI / 2);
        chute.add(cord);
      }
      g.add(chute);
    }
  } else if (kind === 'cash') {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, 0.5), mat);
    stack.position.y = 1.0;
    g.add(stack);
  } else if (kind === 'repair') {
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.22, 0.22), mat);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.22), mat);
    c1.position.y = 1.05;
    c2.position.y = 1.05;
    g.add(c1, c2);
  } else if (kind === 'armor') {
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.66, 0.28), mat);
    vest.position.y = 1.08;
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.36, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x10243d, roughness: 0.3, metalness: 0.8 }),
    );
    plate.position.y = 1.12;
    g.add(vest, plate);
  } else {
    const shield = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mat);
    shield.position.y = 1.1;
    g.add(shield);
  }

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: kind === 'heist' ? 0xffbb33 : col,
      transparent: true,
      opacity: kind === 'heist' ? 0.6 : kind === 'weapon' ? 0.78 : 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.scale.set(kind === 'heist' ? 3.2 : kind === 'weapon' ? 2.9 : 1.9, kind === 'heist' ? 3.2 : kind === 'weapon' ? 2.9 : 1.9, 1);
  glow.position.y = kind === 'heist' || kind === 'weapon' ? 1.45 : 1.05;
  g.add(glow);

  return g;
}

export function buildWeaponModel(kind: 'bat' | 'katana' | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'rpg' | 'grenade'): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.32, metalness: 0.86 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2c333f, roughness: 0.38, metalness: 0.78 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x16171b, roughness: 0.88, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x4b5566, roughness: 0.44, metalness: 0.62 });

  if (kind === 'bat') {
    const mapleMat = new THREE.MeshStandardMaterial({ color: 0xb97b42, roughness: 0.46, metalness: 0.06 });
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.92, metalness: 0.04 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd93838, roughness: 0.42, metalness: 0.12 });

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.24, 10), tapeMat);
    grip.position.set(0, 0.12, 0);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.032, 10), darkMetalMat);
    knob.position.set(0, 0.0, 0);
    const taper = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.02, 0.28, 12), mapleMat);
    taper.position.set(0, 0.38, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.033, 0.36, 14), mapleMat);
    barrel.position.set(0, 0.7, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.035, 0.035, 14), stripeMat);
    band.position.set(0, 0.54, 0);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.041, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mapleMat);
    cap.position.set(0, 0.88, 0);
    g.add(knob, grip, taper, band, barrel, cap);
    // Tilt forward naturally in the hand
    g.rotation.x = 1.28;
    return g;
  }

  if (kind === 'katana') {
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ef, roughness: 0.14, metalness: 0.96 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, roughness: 0.26, metalness: 0.88 });
    const tsukaMat = new THREE.MeshStandardMaterial({ color: 0x7c1c28, roughness: 0.78, metalness: 0.1 });

    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.03, 10), brassMat);
    pommel.position.set(0, 0.0, 0);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.019, 0.25, 10), tsukaMat);
    hilt.position.set(0, 0.14, 0);
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 16), brassMat);
    tsuba.position.set(0, 0.275, 0);
    const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.038, 0.036), brassMat);
    habaki.position.set(0, 0.302, 0);
    const bladeMain = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.62, 0.034), bladeMat);
    bladeMain.position.set(0, 0.62, 0.008);
    bladeMain.rotation.x = -0.025;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.13, 4), bladeMat);
    tip.position.set(0, 0.99, 0.022);
    tip.scale.set(0.32, 1, 1);
    tip.rotation.x = -0.06;
    g.add(pommel, hilt, tsuba, habaki, bladeMain, tip);
    g.rotation.x = 1.32;
    return g;
  }

  if (kind === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.068, 0.28), steelMat);
    slide.position.set(0, 0.04, 0.12);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.034, 0.24), darkMetalMat);
    frame.position.set(0, -0.004, 0.11);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 10).rotateX(Math.PI / 2), _chromeMat);
    barrel.position.set(0, 0.045, 0.285);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.155, 0.065), gripMat);
    grip.position.set(0, -0.055, 0.015);
    grip.rotation.x = 0.2;
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.07), steelMat);
    magBase.position.set(0, -0.13, 0.002);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.025), accentMat);
    sight.position.set(0, 0.08, 0.24);
    const tritium = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.01, 0.01),
      new THREE.MeshBasicMaterial({ color: 0x3dff9e }),
    );
    tritium.position.set(0, 0.084, 0.242);
    g.add(slide, frame, barrel, grip, magBase, sight, tritium);
  } else if (kind === 'smg') {
    // Compact tactical SMG / MP5-UZI hybrid
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.088, 0.34), steelMat);
    receiver.position.set(0, 0.032, 0.13);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.2, 10).rotateX(Math.PI / 2), darkMetalMat);
    shroud.position.set(0, 0.042, 0.38);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8).rotateX(Math.PI / 2), _chromeMat);
    barrel.position.set(0, 0.042, 0.51);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.24, 0.062), steelMat);
    mag.position.set(0, -0.12, 0.19);
    mag.rotation.x = 0.24;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.15, 0.062), gripMat);
    grip.position.set(0, -0.068, 0.03);
    grip.rotation.x = 0.2;
    const wireStock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.06, 0.18), accentMat);
    wireStock.position.set(0, 0.025, -0.11);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.08), gripMat);
    optic.position.set(0, 0.095, 0.14);
    g.add(receiver, shroud, barrel, mag, grip, wireStock, optic);
  } else if (kind === 'shotgun') {
    // Heavy combat SPAS-12 pump shotgun
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.102, 0.44), darkMetalMat);
    receiver.position.set(0, 0.03, 0.14);
    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.068, 0.38), steelMat);
    heatShield.position.set(0, 0.056, 0.5);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 10).rotateX(Math.PI / 2), steelMat);
    barrel.position.set(0, 0.058, 0.58);
    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 10).rotateX(Math.PI / 2), accentMat);
    magTube.position.set(0, 0.014, 0.55);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.064, 0.22), gripMat);
    pump.position.set(0, 0.008, 0.49);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.12, 0.28), gripMat);
    stock.position.set(0, 0.005, -0.16);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.145, 0.065), gripMat);
    grip.position.set(0, -0.072, 0.03);
    grip.rotation.x = 0.26;
    g.add(receiver, heatShield, barrel, magTube, pump, stock, grip);
  } else if (kind === 'rpg') {
    // Detailed composite RPG-7 shoulder-fired rocket launcher
    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3b4832, roughness: 0.56, metalness: 0.42 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4427, roughness: 0.64, metalness: 0.08 });
    const warheadMat = new THREE.MeshStandardMaterial({ color: 0x4b5c3b, roughness: 0.48, metalness: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd6362c, roughness: 0.4, metalness: 0.25 });

    // Main launch tube + flared rear venturi exhaust cone
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.96, 12).rotateX(Math.PI / 2), steelMat);
    tube.position.set(0, 0.04, 0.08);
    const heatShield = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.42, 12).rotateX(Math.PI / 2), woodMat);
    heatShield.position.set(0, 0.04, -0.02);
    const venturi = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.068, 0.22, 14).rotateX(Math.PI / 2), darkMetalMat);
    venturi.position.set(0, 0.04, -0.49);
    const muzzleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.046, 0.06, 12).rotateX(Math.PI / 2), oliveMat);
    muzzleCollar.position.set(0, 0.04, 0.56);

    // Front pistol grip & trigger housing + rear support grip
    const frontGrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.16, 0.065), woodMat);
    frontGrip.position.set(0, -0.065, 0.26);
    frontGrip.rotation.x = 0.2;
    const rearGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.145, 0.058), gripMat);
    rearGrip.position.set(0, -0.06, 0.02);
    rearGrip.rotation.x = 0.16;

    // Side-mounted PGO-7 optical sight
    const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.075, 0.07), darkMetalMat);
    scopeMount.position.set(0.048, 0.09, 0.19);
    const scopeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.19, 10).rotateX(Math.PI / 2), oliveMat);
    scopeBody.position.set(0.062, 0.135, 0.19);
    const scopeLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.02, 12),
      new THREE.MeshBasicMaterial({ color: 0x3dff9e, side: THREE.DoubleSide }),
    );
    scopeLens.position.set(0.062, 0.135, 0.093);

    // Loaded PG-7V warhead protruding from muzzle
    const warheadStem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.16, 10).rotateX(Math.PI / 2), oliveMat);
    warheadStem.position.set(0, 0.04, 0.65);
    const warheadBody = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.036, 0.17, 12).rotateX(Math.PI / 2), warheadMat);
    warheadBody.position.set(0, 0.04, 0.78);
    const warheadTip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.18, 12).rotateX(Math.PI / 2), stripeMat);
    warheadTip.position.set(0, 0.04, 0.95);
    g.add(tube, heatShield, venturi, muzzleCollar, frontGrip, rearGrip, scopeMount, scopeBody, scopeLens, warheadStem, warheadBody, warheadTip);
  } else if (kind === 'grenade') {
    // Composite M67 / tactical frag grenade (olive steel body, rib bands, brass fuze, spoon lever, pull ring)
    const oliveBodyMat = new THREE.MeshStandardMaterial({ color: 0x3f4f34, roughness: 0.48, metalness: 0.42 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.32, metalness: 0.82 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9ad42, roughness: 0.24, metalness: 0.92 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4, metalness: 0.35 });
    const pinLedMat = new THREE.MeshBasicMaterial({ color: 0xff4d3b });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), oliveBodyMat);
    body.scale.set(1, 1.15, 1);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0705, 0.0705, 0.014, 16), bandMat);
    band.position.y = 0.022;
    const midSeam = new THREE.Mesh(new THREE.TorusGeometry(0.0685, 0.0045, 6, 18).rotateX(Math.PI / 2), collarMat);
    midSeam.position.y = -0.005;

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.036, 12), collarMat);
    neck.position.y = 0.088;
    const headBlock = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.026, 0.046), brassMat);
    headBlock.position.set(0, 0.114, 0.004);

    // Curved safety spoon lever along side
    const spoonTop = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.052), collarMat);
    spoonTop.position.set(0, 0.125, -0.016);
    const spoonArm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.092, 0.01), collarMat);
    spoonArm.position.set(0, 0.078, -0.052);
    spoonArm.rotation.x = 0.24;

    // Brass pull ring
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0042, 8, 18), brassMat);
    pullRing.position.set(0.032, 0.112, 0.012);
    pullRing.rotation.y = Math.PI * 0.25;

    // Subtle crimson fuze indicator tip
    const fuzeDot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), pinLedMat);
    fuzeDot.position.set(0, 0.129, 0.018);

    g.add(body, band, midSeam, neck, headBlock, spoonTop, spoonArm, pullRing, fuzeDot);
  } else {
    // Tactical M4 carbine rifle
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.42), steelMat);
    receiver.position.set(0, 0.03, 0.15);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.072, 0.3), accentMat);
    handguard.position.set(0, 0.035, 0.44);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 8).rotateX(Math.PI / 2), steelMat);
    barrel.position.set(0, 0.035, 0.68);
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 8).rotateX(Math.PI / 2), darkMetalMat);
    brake.position.set(0, 0.035, 0.81);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.24), gripMat);
    stock.position.set(0, 0.01, -0.14);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, 0.085), steelMat);
    mag.position.set(0, -0.08, 0.2);
    mag.rotation.x = 0.18;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.06), gripMat);
    grip.position.set(0, -0.07, 0.04);
    grip.rotation.x = 0.22;
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.11), gripMat);
    optic.position.set(0, 0.105, 0.16);
    const lens = new THREE.Mesh(
      new THREE.PlaneGeometry(0.032, 0.032),
      new THREE.MeshBasicMaterial({ color: 0xff3b3b, side: THREE.DoubleSide }),
    );
    lens.position.set(0, 0.105, 0.102);
    g.add(receiver, handguard, barrel, brake, stock, mag, grip, optic, lens);
  }
  return g;
}

export function buildGrenadeProjectileModel(): THREE.Group {
  const g = buildWeaponModel('grenade');
  g.scale.setScalar(1.75);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xff3b30,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), beaconMat);
  beacon.name = 'grenade_fuze_beacon';
  beacon.position.set(0, 0.14, 0);
  g.add(beacon);
  return g;
}

export function buildRpgRocketModel(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3f4e34, roughness: 0.48, metalness: 0.45 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xdc362c, roughness: 0.35, metalness: 0.35 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.5, metalness: 0.78 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.55, 10).rotateX(Math.PI / 2), bodyMat);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.058, 0.22, 12).rotateX(Math.PI / 2), bodyMat);
  head.position.z = 0.34;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.24, 12).rotateX(Math.PI / 2), tipMat);
  cone.position.z = 0.57;

  // 4 stabilizer fins
  const finGeo = new THREE.BoxGeometry(0.012, 0.19, 0.16);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(finGeo, finMat);
    f.position.z = -0.22;
    f.rotation.z = (i * Math.PI) / 2;
    g.add(f);
  }

  // Additive rocket thruster plume
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0xffaa2b,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.85, 8).rotateX(-Math.PI / 2), plumeMat);
  plume.position.z = -0.7;
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff4c2,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.45, 8).rotateX(-Math.PI / 2), coreMat);
  core.position.z = -0.48;

  g.add(body, head, cone, plume, core);
  return g;
}

export function buildMuzzleFlashGroup(glowTexture: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff6d2,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff9b28,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Crossed 3-plane star flash burst + forward jet cone so muzzle flash reads sharply from any angle
  const starGeo = new THREE.PlaneGeometry(0.75, 0.75);
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(starGeo, i === 0 ? coreMat : flameMat);
    p.rotation.z = (i * Math.PI) / 3;
    p.rotation.y = i === 1 ? 0.45 : i === 2 ? -0.45 : 0;
    g.add(p);
  }

  const coneGeo = new THREE.ConeGeometry(0.16, 0.65, 8, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  const cone = new THREE.Mesh(coneGeo, flameMat);
  cone.position.z = 0.28;
  g.add(cone);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffbe4a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.scale.set(1.45, 1.45, 1);
  g.add(halo);
  g.visible = false;
  return g;
}

export function buildMeleeSlashArc(): THREE.Mesh {
  const geo = new THREE.RingGeometry(0.65, 1.35, 22, 1, -Math.PI * 0.42, Math.PI * 0.84);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xe6f6ff,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.visible = false;
  return m;
}

export function buildShootTarget(): THREE.Group {
  const g = new THREE.Group();
  const standMat = new THREE.MeshStandardMaterial({ color: 0x383e48, roughness: 0.55, metalness: 0.72 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.16, 12), standMat);
  base.position.y = 0.08;
  base.castShadow = true;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.45, 8), standMat);
  pole.position.y = 0.8;
  pole.castShadow = true;

  // Classic red & white bullseye rings
  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.12, 20).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xff3030, roughness: 0.38 }),
  );
  outer.position.y = 1.65;
  outer.castShadow = true;
  const mid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 0.14, 20).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38 }),
  );
  mid.position.y = 1.65;
  const bull = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.16, 16).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1111, emissiveIntensity: 0.55, roughness: 0.3 }),
  );
  bull.position.y = 1.65;
  g.add(base, pole, outer, mid, bull);
  return g;
}
