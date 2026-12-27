import * as THREE from 'three';
import * as xb from 'xrblocks';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * High-speed, razor-sharp cinematic XR post-processing pipeline:
 *  - Compact 3-level HDR/Neon Bloom Pyramid (1/2 -> 1/4 -> 1/8 -> 1/4 -> 1/2, or 2-level on balanced GPUs)
 *    strictly isolating emissive neons, headlights, police strobes & solar corona without washing out daylight
 *  - Edge-preserving micro-sharpening so vehicles, asphalt grain, lane markings & skyline facades stay crisp
 *  - Lightweight 4-tap depth-aware SSAO for grounded contact occlusion beneath tires, curbs & buildings
 *  - Speed-, drift- & nitro-driven radial Motion Blur with neon trail streaks (center vehicle stays razor sharp)
 *  - Directional low-tap horizon Sun Shafts & subtle Panavision neon flare
 *  - Clean sRGB-safe contrast & color balance (no double ACES tone-mapping or dry-road UV smears)
 */
export class CinematicXRPass extends xb.XRPass {
  private fsQuad: FullScreenQuad;
  private material: THREE.ShaderMaterial;

  // Compact multi-mip neon bloom pyramid
  private bloomQuad: FullScreenQuad;
  private bloomPrefilterMat: THREE.ShaderMaterial;
  private bloomDownMat: THREE.ShaderMaterial;
  private bloomUpMat: THREE.ShaderMaterial;

  private rtHalfA: THREE.WebGLRenderTarget | null = null;
  private rtHalfB: THREE.WebGLRenderTarget | null = null;
  private rtQuarter: THREE.WebGLRenderTarget | null = null;
  private rtEighth: THREE.WebGLRenderTarget | null = null;
  private rtUpQuarter: THREE.WebGLRenderTarget | null = null;
  private rtWidth = 0;
  private rtHeight = 0;
  private bloomTexType: THREE.TextureDataType | null = null;

  private resolution = new THREE.Vector2(1280, 720);
  private sunScreen = new THREE.Vector2(0.5, 0.72);

  constructor() {
    super();
    this.needsSwap = true;

    const quadVert = /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    // Pass 1: Selective Neon & Specular Prefilter (1/2 res) — clean threshold so ordinary walls/roads don't haze
    this.bloomPrefilterMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: {
        tSource: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
        uNight: { value: 0.2 },
        uRain: { value: 0.0 },
      },
      vertexShader: quadVert,
      fragmentShader: /* glsl */ `
        uniform sampler2D tSource;
        uniform vec2 uTexel;
        uniform float uNight;
        uniform float uRain;
        varying vec2 vUv;

        float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

        void main() {
          vec2 h = uTexel * 0.5;
          vec3 c = (
            texture2D(tSource, clamp(vUv + vec2(-h.x, -h.y), 0.001, 0.999)).rgb +
            texture2D(tSource, clamp(vUv + vec2( h.x, -h.y), 0.001, 0.999)).rgb +
            texture2D(tSource, clamp(vUv + vec2(-h.x,  h.y), 0.001, 0.999)).rgb +
            texture2D(tSource, clamp(vUv + vec2( h.x,  h.y), 0.001, 0.999)).rgb
          ) * 0.25;

          float maxC = max(c.r, max(c.g, c.b));
          float minC = min(c.r, min(c.g, c.b));
          float chroma = maxC - minC;
          float lm = max(luma(c), maxC * 0.88);

          // Favor saturated neon tubes/strobes & crisp headlight cores; keep sunlit concrete/sky crisp
          float neonBias = smoothstep(0.30, 0.76, chroma) * smoothstep(0.38, 0.86, maxC) * 0.44;
          float hotCore = smoothstep(0.86, 1.15, lm) * 0.28;
          float energy = lm + neonBias + hotCore;
          float duskRain = max(smoothstep(0.12, 0.58, uNight), uRain * 0.45);
          float thresh = mix(0.92, 0.62, duskRain);
          float knee = 0.22;
          float rq = clamp(energy - (thresh - knee), 0.0, knee * 2.0);
          float soft = max(energy - thresh, (rq * rq) / max(0.001, 4.0 * knee)) / max(energy, 0.001);

          vec3 satBoost = mix(vec3(lm), c, 1.0 + clamp(chroma * 0.45, 0.0, 0.38));
          vec3 bloom = max(vec3(0.0), satBoost) * clamp(soft, 0.0, 1.25);
          gl_FragColor = vec4(bloom, 1.0);
        }
      `,
    });

    // Pass 2: 5-tap balanced downsample
    this.bloomDownMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: {
        tSource: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 640, 1 / 360) },
      },
      vertexShader: quadVert,
      fragmentShader: /* glsl */ `
        uniform sampler2D tSource;
        uniform vec2 uTexel;
        varying vec2 vUv;
        void main() {
          vec2 d = uTexel * 1.15;
          vec3 acc = texture2D(tSource, vUv).rgb * 0.28;
          acc += texture2D(tSource, clamp(vUv + vec2(-d.x, -d.y), 0.001, 0.999)).rgb * 0.18;
          acc += texture2D(tSource, clamp(vUv + vec2( d.x, -d.y), 0.001, 0.999)).rgb * 0.18;
          acc += texture2D(tSource, clamp(vUv + vec2(-d.x,  d.y), 0.001, 0.999)).rgb * 0.18;
          acc += texture2D(tSource, clamp(vUv + vec2( d.x,  d.y), 0.001, 0.999)).rgb * 0.18;
          gl_FragColor = vec4(acc, 1.0);
        }
      `,
    });

    // Pass 3: Fast 5-tap diamond upsample + mip blend (replaces heavy 9-tap loop)
    this.bloomUpMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: {
        tLow: { value: null },
        tHigh: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 320, 1 / 180) },
        uRadius: { value: 1.35 },
        uHighWeight: { value: 0.72 },
      },
      vertexShader: quadVert,
      fragmentShader: /* glsl */ `
        uniform sampler2D tLow;
        uniform sampler2D tHigh;
        uniform vec2 uTexel;
        uniform float uRadius;
        uniform float uHighWeight;
        varying vec2 vUv;
        void main() {
          vec2 o = uTexel * uRadius;
          vec3 s = texture2D(tLow, vUv).rgb * 0.36;
          s += texture2D(tLow, clamp(vUv + vec2( o.x,  o.y), 0.001, 0.999)).rgb * 0.16;
          s += texture2D(tLow, clamp(vUv + vec2(-o.x,  o.y), 0.001, 0.999)).rgb * 0.16;
          s += texture2D(tLow, clamp(vUv + vec2( o.x, -o.y), 0.001, 0.999)).rgb * 0.16;
          s += texture2D(tLow, clamp(vUv + vec2(-o.x, -o.y), 0.001, 0.999)).rgb * 0.16;
          vec3 hi = texture2D(tHigh, vUv).rgb;
          gl_FragColor = vec4(s * 0.72 + hi * uHighWeight, 1.0);
        }
      `,
    });

    this.bloomQuad = new FullScreenQuad(this.bloomPrefilterMat);

    this.material = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        tNeonBloom: { value: null },
        uHasDepth: { value: 0.0 },
        uHasBloomTex: { value: 0.0 },
        uResolution: { value: this.resolution },
        uCameraNear: { value: 0.25 },
        uCameraFar: { value: 3600.0 },
        uRain: { value: 0.0 },
        uNight: { value: 0.2 },
        uLightning: { value: 0.0 },
        uTime: { value: 0.0 },
        uQuality: { value: 1.0 },
        uPerfTier: { value: 0.72 },
        uSpeed: { value: 0.0 },
        uNitro: { value: 0.0 },
        uDrift: { value: 0.0 },
        uDriftDir: { value: 0.0 },
        uTurnBlur: { value: 0.0 },
        uSunScreen: { value: this.sunScreen },
        uSunVisible: { value: 0.0 },
        uSunElev: { value: 0.35 },
      },
      vertexShader: quadVert,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform sampler2D tNeonBloom;
        uniform float uHasDepth;
        uniform float uHasBloomTex;
        uniform vec2 uResolution;
        uniform float uCameraNear;
        uniform float uCameraFar;
        uniform float uRain;
        uniform float uNight;
        uniform float uLightning;
        uniform float uTime;
        uniform float uQuality;
        uniform float uPerfTier;
        uniform float uSpeed;
        uniform float uNitro;
        uniform float uDrift;
        uniform float uDriftDir;
        uniform float uTurnBlur;
        uniform vec2 uSunScreen;
        uniform float uSunVisible;
        uniform float uSunElev;
        varying vec2 vUv;

        float luma(vec3 c) {
          return dot(c, vec3(0.2126, 0.7152, 0.0722));
        }

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float linearizeDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / max(0.0001, uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear));
        }

        vec3 sampleSceneSharp(vec2 uv, vec2 texel, float caAmount) {
          vec3 c = texture2D(tDiffuse, uv).rgb;
          if (caAmount > 0.0006) {
            vec2 dir = uv - 0.5;
            float edgeMask = smoothstep(0.10, 0.54, length(dir));
            float carProtect = 1.0 - smoothstep(0.22, 0.08, length((uv - vec2(0.5, 0.30)) * vec2(1.42, 1.88)));
            vec2 off = (dir * 0.45 + vec2(uDriftDir * 0.25, 0.0) * uDrift) * caAmount * edgeMask * mix(0.15, 1.0, carProtect);
            c.r = texture2D(tDiffuse, clamp(uv + off, 0.001, 0.999)).r;
            c.b = texture2D(tDiffuse, clamp(uv - off, 0.001, 0.999)).b;
          }

          // Crisp 4-tap contrast-adaptive sharpening (keeps textures & skyline edges sharp without ringing)
          vec3 n = texture2D(tDiffuse, clamp(uv + vec2(0.0, texel.y), 0.001, 0.999)).rgb;
          vec3 s = texture2D(tDiffuse, clamp(uv - vec2(0.0, texel.y), 0.001, 0.999)).rgb;
          vec3 e = texture2D(tDiffuse, clamp(uv + vec2(texel.x, 0.0), 0.001, 0.999)).rgb;
          vec3 w = texture2D(tDiffuse, clamp(uv - vec2(texel.x, 0.0), 0.001, 0.999)).rgb;
          vec3 avg = (n + s + e + w) * 0.25;
          float lDiff = abs(luma(c) - luma(avg));
          float sharpAmt = mix(0.46, 0.12, smoothstep(0.07, 0.24, lDiff));
          return max(vec3(0.0), c + (c - avg) * sharpAmt);
        }

        // Fast 4-tap jittered depth SSAO for grounded vehicles, sidewalks & walls
        float computeSSAO(vec2 uv, vec2 texel) {
          if (uHasDepth < 0.5 || uQuality < 0.5 || uPerfTier < 0.50) return 1.0;
          float dCenter = texture2D(tDepth, uv).r;
          if (dCenter >= 0.9992) return 1.0;
          float linC = linearizeDepth(dCenter);
          if (linC > 135.0) return 1.0;

          float angle = hash12(uv * uResolution) * 6.2831853;
          float cs = cos(angle);
          float sn = sin(angle);
          mat2 rot = mat2(cs, -sn, sn, cs);

          float rad = clamp(10.0 / (linC + 2.6), 1.6, 5.2);
          float occ = 0.0;
          vec2 dirs[4];
          dirs[0] = vec2( 1.0,  0.38);
          dirs[1] = vec2(-0.38,  1.0);
          dirs[2] = vec2(-1.0, -0.38);
          dirs[3] = vec2( 0.38, -1.0);

          for (int i = 0; i < 4; i++) {
            vec2 off = (rot * dirs[i]) * texel * rad;
            float dS = texture2D(tDepth, clamp(uv + off, 0.001, 0.999)).r;
            float linS = linearizeDepth(dS);
            float diff = linC - linS;
            if (diff > 0.035 && diff < 2.8) {
              occ += smoothstep(2.8, 0.12, diff) * smoothstep(0.035, 0.32, diff);
            }
          }
          float fadeFar = 1.0 - smoothstep(72.0, 135.0, linC);
          return 1.0 - clamp(occ * 0.165 * fadeFar, 0.0, 0.48);
        }

        vec3 computeMotionBlur(vec2 uv, vec3 sharpCenter, out vec3 neonTrails) {
          neonTrails = vec3(0.0);
          float fastDrive = smoothstep(0.22, 1.0, uSpeed);
          float extremeDrift = smoothstep(0.14, 1.0, uDrift);
          float radialStrength = clamp(fastDrive * 0.036 + uNitro * 0.078 + extremeDrift * 0.016, 0.0, 0.105);
          float driftWhipStrength = clamp(extremeDrift * 0.032, 0.0, 0.04);
          float panStrength = clamp(abs(uTurnBlur) * 0.012, 0.0, 0.018);
          if (radialStrength + driftWhipStrength + panStrength < 0.0015) return sharpCenter;

          vec2 vanish = vec2(0.5 - uDriftDir * extremeDrift * 0.06, 0.54);
          vec2 radialDir = uv - vanish;
          float edgeMask = smoothstep(0.16, 0.62, length((uv - vec2(0.5, 0.36)) * vec2(1.0, 1.1)));
          float carProtect = 1.0 - smoothstep(0.25, 0.09, length((uv - vec2(0.5, 0.30)) * vec2(1.42, 1.88)));
          float mask = max(edgeMask, max(abs(uTurnBlur) * 0.55, extremeDrift * 0.45)) * mix(0.08, 1.0, carProtect);

          vec2 blurVec = (radialDir * radialStrength * mask)
            + vec2(uDriftDir * driftWhipStrength + uTurnBlur * panStrength, 0.0) * (0.3 + 0.7 * edgeMask) * mix(0.10, 1.0, carProtect);
          if (length(blurVec) < 0.0006) return sharpCenter;

          float jitter = (hash12(uv * uResolution + fract(uTime * 11.7) * 57.3) - 0.5) * 0.18;
          vec3 acc = sharpCenter * 0.28;
          float wSum = 0.28;
          vec3 bloomAcc = vec3(0.0);
          float offs[6];
          offs[0] = -0.95; offs[1] = -0.58; offs[2] = -0.25;
          offs[3] =  0.25; offs[4] =  0.58; offs[5] =  0.95;
          float ws[6];
          ws[0] = 0.09; ws[1] = 0.13; ws[2] = 0.14;
          ws[3] = 0.14; ws[4] = 0.13; ws[5] = 0.09;

          for (int i = 0; i < 6; i++) {
            float t = offs[i] + jitter;
            vec2 sUv = clamp(uv + blurVec * t, 0.001, 0.999);
            acc += texture2D(tDiffuse, sUv).rgb * ws[i];
            wSum += ws[i];
            if (uHasBloomTex > 0.5) {
              vec2 bUv = clamp(uv + blurVec * (t * 1.45), 0.002, 0.998);
              bloomAcc += texture2D(tNeonBloom, bUv).rgb * ws[i];
            }
          }
          if (uHasBloomTex > 0.5) {
            float trailGain = clamp(fastDrive * 0.34 + uNitro * 0.48 + extremeDrift * 0.28, 0.0, 0.72) * mix(0.2, 1.0, edgeMask);
            neonTrails = (bloomAcc / 0.72) * trailGain;
          }
          return acc / wSum;
        }

        vec3 computeSpeedLines(vec2 uv) {
          float boostMask = clamp(uNitro * 1.2 + uDrift * 0.55 + smoothstep(0.74, 1.0, uSpeed) * 0.45, 0.0, 1.0);
          if (boostMask < 0.04) return vec3(0.0);

          vec2 p = (uv - vec2(0.5 - uDriftDir * uDrift * 0.04, 0.52)) * vec2(1.15, 1.0);
          float r = length(p);
          float ring = smoothstep(0.30, 0.68, r);
          if (ring < 0.01) return vec3(0.0);

          float ang = atan(p.y, p.x);
          float spokes = floor(ang * 26.0);
          float h = hash12(vec2(spokes, floor(uTime * 24.0) * 1.37));
          float sharpLine = pow(max(0.0, sin(ang * 26.0 + h * 6.2831)), 22.0);
          float dash = smoothstep(0.38, 0.92, sin(r * 19.0 - uTime * (32.0 + uNitro * 16.0) + h * 12.0));
          float alpha = sharpLine * dash * ring * boostMask * (0.06 + uNitro * 0.14 + uDrift * 0.06);
          vec3 tint = mix(vec3(0.95, 0.86, 0.74), vec3(0.42, 0.88, 1.42), clamp(uNitro * 1.15, 0.0, 1.0));
          return tint * alpha;
        }

        // Fast 3-tap horizontal anamorphic streak from bloom pyramid (runs only when bloom exists)
        vec3 computeAnamorphicFlare(vec2 uv, vec2 texel) {
          if (uHasBloomTex < 0.5) return vec3(0.0);
          vec3 streak = (
            texture2D(tNeonBloom, clamp(uv - vec2(texel.x * 18.0, 0.0), 0.002, 0.998)).rgb +
            texture2D(tNeonBloom, clamp(uv + vec2(texel.x * 18.0, 0.0), 0.002, 0.998)).rgb
          ) * 0.34;
          streak += (
            texture2D(tNeonBloom, clamp(uv - vec2(texel.x * 54.0, 0.0), 0.002, 0.998)).rgb +
            texture2D(tNeonBloom, clamp(uv + vec2(texel.x * 54.0, 0.0), 0.002, 0.998)).rgb
          ) * 0.16;

          float nightBoost = max(smoothstep(0.14, 0.62, uNight), uRain * 0.45);
          vec3 flareTint = mix(vec3(0.84, 0.92, 1.18), vec3(0.55, 0.84, 1.38), nightBoost);
          vec3 result = streak * flareTint * mix(0.08, 0.30, nightBoost);

          if (uSunVisible > 0.05 && uNight < 0.72) {
            float aspect = max(uResolution.x, 1.0) / max(uResolution.y, 1.0);
            float sunStrength = uSunVisible * (1.0 - smoothstep(0.42, 0.72, uNight)) * (1.0 - uRain * 0.72);
            vec2 ds = uv - uSunScreen;
            vec2 dsA = vec2(ds.x * aspect, ds.y);
            float sunBar = exp(-abs(ds.y) * 64.0) * exp(-abs(ds.x) * 3.2);
            float sunCore = exp(-length(dsA) * 5.8);
            result += (vec3(1.12, 0.86, 0.56) * sunBar * 0.11 + vec3(1.14, 0.90, 0.66) * sunCore * 0.09) * sunStrength;
          }
          return result;
        }

        // Lean 6-tap sky-gated sun shafts (only when sun is low & visible; never washes out dark foreground)
        vec3 computeSunShafts(vec2 uv) {
          if (uSunVisible < 0.08 || uNight > 0.72 || uQuality < 0.5 || uPerfTier < 0.60) return vec3(0.0);
          float goldenPeak = exp(-pow((uSunElev - 0.15) / 0.25, 2.0));
          float strength = uSunVisible * (1.0 - smoothstep(0.45, 0.72, uNight)) * (1.0 - uRain * 0.7) * (0.14 + 0.34 * goldenPeak);
          if (strength <= 0.01) return vec3(0.0);

          vec2 toSun = uSunScreen - uv;
          float aspect = max(uResolution.x, 1.0) / max(uResolution.y, 1.0);
          float sunDist = length(vec2(toSun.x * aspect, toSun.y));
          if (sunDist > 0.85) return vec3(0.0);

          const int STEPS = 6;
          float jitter = fract(hash12(uv * uResolution) + fract(uTime * 0.9) * 0.6180339);
          vec2 delta = toSun * (0.65 / float(STEPS));
          vec2 sampleUv = uv + delta * (jitter - 0.5) * 0.8;
          float raySum = 0.0;
          float decay = 1.0;

          for (int i = 0; i < STEPS; i++) {
            sampleUv += delta;
            vec2 cUv = clamp(sampleUv, 0.002, 0.998);
            float skyMask = 1.0;
            if (uHasDepth > 0.5) {
              float dS = texture2D(tDepth, cUv).r;
              skyMask = step(0.985, dS);
            } else {
              skyMask = smoothstep(0.68, 0.95, luma(texture2D(tDiffuse, cUv).rgb));
            }
            raySum += skyMask * decay;
            decay *= 0.84;
          }

          float falloff = exp(-sunDist * 1.9);
          vec3 shaftCol = mix(vec3(1.0, 0.88, 0.68), vec3(1.0, 0.58, 0.34), goldenPeak);
          return shaftCol * (raySum / 4.2) * falloff * strength * 0.42;
        }

        // Clean sRGB-safe contrast & color balance (preserves already tone-mapped shadows & highlights cleanly!)
        vec3 applyColorFinish(vec3 col) {
          float lum = luma(col);
          float maxC = max(col.r, max(col.g, col.b));
          float minC = min(col.r, min(col.g, col.b));
          float sat = maxC - minC;
          // Gentle natural vibrance without clipping neon or pastel facades
          float vib = mix(0.16, 0.04, sat);
          col = mix(vec3(lum), col, 1.0 + vib);

          // Very gentle S-curve micro-contrast so blacks stay rich & midtones stay clean
          col = clamp(col, 0.0, 1.0);
          vec3 sCurve = col * col * (3.0 - 2.0 * col);
          col = mix(col, sCurve, mix(0.12, 0.18, uNight));
          return col;
        }

        void main() {
          vec2 texel = 1.0 / max(uResolution, vec2(1.0));
          if (uQuality < 0.5) {
            vec3 fallback = texture2D(tDiffuse, vUv).rgb;
            float vig = 1.0 - smoothstep(0.50, 1.12, length(vUv - 0.5) * 1.25);
            gl_FragColor = vec4(fallback * mix(0.94, 1.0, vig), 1.0);
            return;
          }

          float fastDrive = pow(clamp(uSpeed, 0.0, 1.0), 1.35);
          float extremeDrift = pow(clamp(uDrift, 0.0, 1.0), 1.20);
          float caAmount = fastDrive * 0.0085 + extremeDrift * 0.014 + uNitro * 0.022;

          // 1. Crisp sharpened scene
          vec3 col = sampleSceneSharp(vUv, texel, caAmount);

          // 2. Lightweight grounded SSAO
          float ao = computeSSAO(vUv, texel);
          col *= ao;

          // 3. Speed & drift Motion Blur + neon trails + peripheral speed lines
          vec3 neonTrails;
          col = computeMotionBlur(vUv, col, neonTrails);
          col += neonTrails;
          col += computeSpeedLines(vUv);

          // 4. Clean multi-mip Neon Bloom (strong at dusk/night/rain, subtle & crisp in daylight)
          if (uHasBloomTex > 0.5) {
            vec3 bloom = texture2D(tNeonBloom, clamp(vUv, 0.002, 0.998)).rgb;
            float duskBloom = smoothstep(0.14, 0.62, uNight);
            float bloomStrength = mix(0.28, 0.86, max(duskBloom, uRain * 0.55)) + uLightning * 0.15;
            col += bloom * bloomStrength;
          }

          // 5. Subtle anamorphic streak & directional sun shafts
          col += computeAnamorphicFlare(vUv, texel);
          col += computeSunShafts(vUv);

          // 6. Clean sRGB contrast & vibrance polish
          col = applyColorFinish(col);

          // 7. Gentle peripheral vignette + nitro/drift accent
          vec2 vCoord = (vUv - 0.5) * vec2(1.14, 1.02);
          float dist = length(vCoord);
          float vigStrength = 0.09 + uSpeed * 0.05 + uDrift * 0.07 + uNitro * 0.15 + uRain * 0.06;
          float vigFactor = smoothstep(0.58, 1.20, dist);
          col *= 1.0 - vigFactor * vigStrength;
          col += vec3(0.05, 0.24, 0.50) * vigFactor * uNitro * 0.16;

          col += vec3(0.16, 0.26, 0.44) * uLightning * 0.14;
          col = clamp(col, vec3(0.0), vec3(1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.fsQuad = new FullScreenQuad(this.material);
  }

  private ensureBloomTargets(renderer: THREE.WebGLRenderer, width: number, height: number) {
    if (this.rtWidth === width && this.rtHeight === height && this.rtHalfA) return;
    this.disposeBloomTargets();
    this.rtWidth = width;
    this.rtHeight = height;

    if (!this.bloomTexType) {
      const hasFloatRT =
        renderer.extensions.has('EXT_color_buffer_half_float') ||
        renderer.extensions.has('EXT_color_buffer_float');
      this.bloomTexType = hasFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType;
    }

    const makeRT = (w: number, h: number) =>
      new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: this.bloomTexType!,
        depthBuffer: false,
        stencilBuffer: false,
      });

    const hw = Math.max(2, Math.floor(width / 2));
    const hh = Math.max(2, Math.floor(height / 2));
    const qw = Math.max(2, Math.floor(width / 4));
    const qh = Math.max(2, Math.floor(height / 4));
    const ew = Math.max(2, Math.floor(width / 8));
    const eh = Math.max(2, Math.floor(height / 8));

    this.rtHalfA = makeRT(hw, hh);
    this.rtHalfB = makeRT(hw, hh);
    this.rtQuarter = makeRT(qw, qh);
    this.rtEighth = makeRT(ew, eh);
    this.rtUpQuarter = makeRT(qw, qh);
  }

  private disposeBloomTargets() {
    this.rtHalfA?.dispose();
    this.rtHalfB?.dispose();
    this.rtQuarter?.dispose();
    this.rtEighth?.dispose();
    this.rtUpQuarter?.dispose();
    this.rtHalfA = null;
    this.rtHalfB = null;
    this.rtQuarter = null;
    this.rtEighth = null;
    this.rtUpQuarter = null;
  }

  public setEnvironmentState(rain: number, night: number, lightning: number, timeSec: number) {
    const u = this.material.uniforms;
    u.uRain.value = rain;
    u.uNight.value = night;
    u.uLightning.value = lightning;
    u.uTime.value = timeSec;
    this.bloomPrefilterMat.uniforms.uNight.value = night;
    this.bloomPrefilterMat.uniforms.uRain.value = rain;
  }

  public setMotionAndSun(
    speedRatio: number,
    nitroActive: number,
    turnBlur: number,
    sunU: number,
    sunV: number,
    sunVisible: number,
    sunElev = 0.25,
    driftAmount = 0,
    driftDir = 0,
  ) {
    const u = this.material.uniforms;
    u.uSpeed.value = speedRatio;
    u.uNitro.value = nitroActive;
    u.uDrift.value = driftAmount;
    u.uDriftDir.value = driftDir;
    u.uTurnBlur.value = turnBlur;
    this.sunScreen.set(sunU, sunV);
    u.uSunVisible.value = sunVisible;
    u.uSunElev.value = sunElev;
  }

  public setCameraPlanes(near: number, far: number) {
    this.material.uniforms.uCameraNear.value = near;
    this.material.uniforms.uCameraFar.value = far;
  }

  public setLowQuality(low: boolean) {
    this.material.uniforms.uQuality.value = low ? 0.25 : 1.0;
  }

  public setPerfTier(tier: number) {
    this.material.uniforms.uPerfTier.value = Math.max(0.25, Math.min(1.0, tier));
  }

  override setSize(width: number, height: number) {
    this.resolution.set(Math.max(1, width), Math.max(1, height));
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ) {
    const w = Math.max(1, readBuffer.width || renderer.domElement.width);
    const h = Math.max(1, readBuffer.height || renderer.domElement.height);
    this.resolution.set(w, h);

    const u = this.material.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    if (readBuffer.depthTexture) {
      u.tDepth.value = readBuffer.depthTexture;
      u.uHasDepth.value = 1.0;
    } else {
      u.uHasDepth.value = 0.0;
    }

    const runFullBloom = u.uQuality.value >= 0.5 && u.uPerfTier.value >= 0.85 && w >= 32 && h >= 32;
    const runLightBloom = u.uQuality.value >= 0.5 && u.uPerfTier.value >= 0.45 && u.uPerfTier.value < 0.85 && w >= 32 && h >= 32;

    if (runFullBloom) {
      // Compact 3-octave bloom (1/2 -> 1/4 -> 1/8 -> 1/4 -> 1/2)
      this.ensureBloomTargets(renderer, w, h);

      this.bloomPrefilterMat.uniforms.tSource.value = readBuffer.texture;
      (this.bloomPrefilterMat.uniforms.uTexel.value as THREE.Vector2).set(1 / w, 1 / h);
      this.bloomQuad.material = this.bloomPrefilterMat;
      renderer.setRenderTarget(this.rtHalfA);
      this.bloomQuad.render(renderer);

      this.bloomQuad.material = this.bloomDownMat;
      this.bloomDownMat.uniforms.tSource.value = this.rtHalfA!.texture;
      (this.bloomDownMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtHalfA!.width, 1 / this.rtHalfA!.height);
      renderer.setRenderTarget(this.rtQuarter);
      this.bloomQuad.render(renderer);

      this.bloomDownMat.uniforms.tSource.value = this.rtQuarter!.texture;
      (this.bloomDownMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtQuarter!.width, 1 / this.rtQuarter!.height);
      renderer.setRenderTarget(this.rtEighth);
      this.bloomQuad.render(renderer);

      this.bloomQuad.material = this.bloomUpMat;
      this.bloomUpMat.uniforms.tLow.value = this.rtEighth!.texture;
      this.bloomUpMat.uniforms.tHigh.value = this.rtQuarter!.texture;
      (this.bloomUpMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtEighth!.width, 1 / this.rtEighth!.height);
      this.bloomUpMat.uniforms.uRadius.value = 1.48;
      this.bloomUpMat.uniforms.uHighWeight.value = 0.68;
      renderer.setRenderTarget(this.rtUpQuarter);
      this.bloomQuad.render(renderer);

      this.bloomUpMat.uniforms.tLow.value = this.rtUpQuarter!.texture;
      this.bloomUpMat.uniforms.tHigh.value = this.rtHalfA!.texture;
      (this.bloomUpMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtUpQuarter!.width, 1 / this.rtUpQuarter!.height);
      this.bloomUpMat.uniforms.uRadius.value = 1.32;
      this.bloomUpMat.uniforms.uHighWeight.value = 0.60;
      renderer.setRenderTarget(this.rtHalfB);
      this.bloomQuad.render(renderer);

      u.tNeonBloom.value = this.rtHalfB!.texture;
      u.uHasBloomTex.value = 1.0;
    } else if (runLightBloom) {
      // Fast 2-octave bloom (1/2 -> 1/4 -> 1/2) for balanced high-FPS mode
      this.ensureBloomTargets(renderer, w, h);

      this.bloomPrefilterMat.uniforms.tSource.value = readBuffer.texture;
      (this.bloomPrefilterMat.uniforms.uTexel.value as THREE.Vector2).set(1 / w, 1 / h);
      this.bloomQuad.material = this.bloomPrefilterMat;
      renderer.setRenderTarget(this.rtHalfA);
      this.bloomQuad.render(renderer);

      this.bloomQuad.material = this.bloomDownMat;
      this.bloomDownMat.uniforms.tSource.value = this.rtHalfA!.texture;
      (this.bloomDownMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtHalfA!.width, 1 / this.rtHalfA!.height);
      renderer.setRenderTarget(this.rtQuarter);
      this.bloomQuad.render(renderer);

      this.bloomQuad.material = this.bloomUpMat;
      this.bloomUpMat.uniforms.tLow.value = this.rtQuarter!.texture;
      this.bloomUpMat.uniforms.tHigh.value = this.rtHalfA!.texture;
      (this.bloomUpMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtQuarter!.width, 1 / this.rtQuarter!.height);
      this.bloomUpMat.uniforms.uRadius.value = 1.35;
      this.bloomUpMat.uniforms.uHighWeight.value = 0.64;
      renderer.setRenderTarget(this.rtHalfB);
      this.bloomQuad.render(renderer);

      u.tNeonBloom.value = this.rtHalfB!.texture;
      u.uHasBloomTex.value = 1.0;
    } else {
      u.uHasBloomTex.value = 0.0;
    }

    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }

  override dispose() {
    this.disposeBloomTargets();
    this.bloomPrefilterMat.dispose();
    this.bloomDownMat.dispose();
    this.bloomUpMat.dispose();
    this.bloomQuad.dispose();
    this.material.dispose();
    this.fsQuad.dispose();
  }
}
