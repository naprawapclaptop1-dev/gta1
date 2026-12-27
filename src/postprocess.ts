import * as THREE from 'three';
import * as xb from 'xrblocks';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * Multi-pass GPU-optimized cinematic XR post-processing pipeline:
 *  - Downsampled 5-level Kawase/Tent HDR Neon Bloom Pyramid (1/2 -> 1/4 -> 1/8 -> 1/16 -> 1/32 + tent upsample)
 *    with dual-energy neon chroma + hot-core extraction so Vice City neon signs, headlights, taillights,
 *    police strobes & sparks emit wide, silky atmospheric glow at minimal fragment cost
 *  - Speed-, drift- & camera-pan-driven 11-tap Motion Blur with elongated neon light-trail streaks
 *    (center-protected so the player vehicle stays razor sharp)
 *  - Lens Chromatic Aberration + peripheral velocity speed lines
 *  - Depth-aware Screen-Space Ambient Occlusion (SSAO) for grounded vehicles, curbs & buildings
 *  - Sunset Fresnel & wet-asphalt reflections mirroring overhead neon blooms
 *  - Bloom-driven Horizontal Anamorphic Lens Flares + hexagonal chromatic sun ghosts, starburst & micro-veil
 *  - ACES Narkowicz filmic tone curve + 3-way Vice City split color grading
 *  - Temporal 35mm Film Grain + optical vignette
 */
export class CinematicXRPass extends xb.XRPass {
  private fsQuad: FullScreenQuad;
  private material: THREE.ShaderMaterial;

  // Multi-mip neon bloom pyramid
  private bloomQuad: FullScreenQuad;
  private bloomPrefilterMat: THREE.ShaderMaterial;
  private bloomDownMat: THREE.ShaderMaterial;
  private bloomUpMat: THREE.ShaderMaterial;

  private rtHalfA: THREE.WebGLRenderTarget | null = null;
  private rtHalfB: THREE.WebGLRenderTarget | null = null;
  private rtQuarter: THREE.WebGLRenderTarget | null = null;
  private rtEighth: THREE.WebGLRenderTarget | null = null;
  private rtSixteenth: THREE.WebGLRenderTarget | null = null;
  private rtThirtySecond: THREE.WebGLRenderTarget | null = null;
  private rtUpSixteenth: THREE.WebGLRenderTarget | null = null;
  private rtUpEighth: THREE.WebGLRenderTarget | null = null;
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

    // Pass 1: Selective HDR + Neon Chroma Prefilter (1/2 res) with anti-firefly Karis suppression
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

        vec3 karisSample(vec2 uv) {
          vec3 c = max(vec3(0.0), texture2D(tSource, clamp(uv, 0.001, 0.999)).rgb);
          float l = luma(c);
          return c / (1.0 + l * 0.14);
        }

        void main() {
          vec2 h = uTexel * 0.5;
          vec3 c0 = karisSample(vUv + vec2(-h.x, -h.y));
          vec3 c1 = karisSample(vUv + vec2( h.x, -h.y));
          vec3 c2 = karisSample(vUv + vec2(-h.x,  h.y));
          vec3 c3 = karisSample(vUv + vec2( h.x,  h.y));
          vec3 c = (c0 + c1 + c2 + c3) * 0.25;

          float maxC = max(c.r, max(c.g, c.b));
          float minC = min(c.r, min(c.g, c.b));
          float chroma = maxC - minC;
          float lm = max(luma(c), maxC * 0.88);

          // Dual-energy extraction: strongly favor saturated neon tubes/strobes & hot headlight cores
          // while keeping ordinary sunlit pavement and matte walls clean
          float neonBias = smoothstep(0.20, 0.68, chroma) * smoothstep(0.28, 0.80, maxC) * 0.56;
          float hotCore = smoothstep(0.82, 1.32, lm) * 0.30;
          float energy = lm + neonBias + hotCore;
          float duskRain = max(smoothstep(0.04, 0.48, uNight), uRain * 0.52);
          float thresh = mix(0.80, 0.44, duskRain);
          float knee = 0.28;
          float rq = clamp(energy - (thresh - knee), 0.0, knee * 2.0);
          float soft = max(energy - thresh, (rq * rq) / max(0.001, 4.0 * knee)) / max(energy, 0.001);

          // Preserve lush Vice City neon saturation inside the bloom pyramid without blowing out to white
          vec3 satBoost = mix(vec3(lm), c, 1.0 + clamp(chroma * 0.55, 0.0, 0.45));
          vec3 bloom = max(vec3(0.0), satBoost) * clamp(soft, 0.0, 1.45) * (1.0 + chroma * 0.36);
          gl_FragColor = vec4(bloom, 1.0);
        }
      `,
    });

    // Pass 2: 5-tap balanced tent downsample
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

    // Pass 3: 9-tap tent upsample + mip blend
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
          vec3 s = texture2D(tLow, vUv).rgb * 4.0;
          s += (texture2D(tLow, clamp(vUv + vec2( o.x,  0.0), 0.001, 0.999)).rgb
              + texture2D(tLow, clamp(vUv + vec2(-o.x,  0.0), 0.001, 0.999)).rgb
              + texture2D(tLow, clamp(vUv + vec2( 0.0,  o.y), 0.001, 0.999)).rgb
              + texture2D(tLow, clamp(vUv + vec2( 0.0, -o.y), 0.001, 0.999)).rgb) * 2.0;
          s += texture2D(tLow, clamp(vUv + vec2( o.x,  o.y), 0.001, 0.999)).rgb
             + texture2D(tLow, clamp(vUv + vec2(-o.x,  o.y), 0.001, 0.999)).rgb
             + texture2D(tLow, clamp(vUv + vec2( o.x, -o.y), 0.001, 0.999)).rgb
             + texture2D(tLow, clamp(vUv + vec2(-o.x, -o.y), 0.001, 0.999)).rgb;
          vec3 up = s / 16.0;
          vec3 hi = texture2D(tHigh, vUv).rgb;
          gl_FragColor = vec4(up * 0.74 + hi * uHighWeight, 1.0);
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
        uCameraFar: { value: 6800.0 },
        uRain: { value: 0.0 },
        uNight: { value: 0.2 },
        uLightning: { value: 0.0 },
        uTime: { value: 0.0 },
        uQuality: { value: 1.0 },
        uPerfTier: { value: 1.0 },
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

        vec3 sampleSceneCA(vec2 uv, float caAmount) {
          vec2 dir = uv - 0.5;
          float d2 = dot(dir, dir);
          float edgeMask = smoothstep(0.06, 0.52, length(dir * vec2(1.05, 1.15)));
          float carProtect = 1.0 - smoothstep(0.23, 0.09, length((uv - vec2(0.5, 0.30)) * vec2(1.42, 1.88)));
          float driftWeight = uDrift * 0.85;
          vec2 driftBias = vec2(uDriftDir * 0.36, -0.05) * driftWeight * edgeMask;
          vec2 off = (dir * (0.30 + d2 * 1.65) + driftBias) * caAmount * mix(0.14, 1.0, carProtect);
          float r = texture2D(tDiffuse, clamp(uv + off, 0.001, 0.999)).r;
          float g = texture2D(tDiffuse, clamp(uv + off * 0.08, 0.001, 0.999)).g;
          float b = texture2D(tDiffuse, clamp(uv - off * 1.08, 0.001, 0.999)).b;
          return vec3(r, g, b);
        }

        vec3 computeMotionBlur(vec2 uv, vec3 sharpCenter, out vec3 neonTrails) {
          neonTrails = vec3(0.0);
          float fastDrive = smoothstep(0.10, 1.0, uSpeed);
          float extremeDrift = smoothstep(0.06, 1.0, uDrift);
          float radialStrength = clamp(fastDrive * 0.048 + uNitro * 0.095 + extremeDrift * 0.024, 0.0, 0.125);
          float driftWhipStrength = clamp(extremeDrift * 0.046, 0.0, 0.055);
          float panStrength = clamp(abs(uTurnBlur) * 0.020, 0.0, 0.026);
          if (radialStrength + driftWhipStrength + panStrength < 0.0012) return sharpCenter;

          vec2 vanish = vec2(0.5 - uDriftDir * extremeDrift * 0.08, 0.55);
          vec2 radialDir = uv - vanish;
          float edgeMask = smoothstep(0.10, 0.56, length((uv - vec2(0.5, 0.36)) * vec2(1.0, 1.12)));
          float carProtect = 1.0 - smoothstep(0.24, 0.075, length((uv - vec2(0.5, 0.30)) * vec2(1.42, 1.88)));
          float roadWeight = smoothstep(0.84, 0.06, uv.y);
          float mask = max(edgeMask, max(abs(uTurnBlur) * 0.72, extremeDrift * 0.58 * roadWeight)) * mix(0.10, 1.0, carProtect);

          vec2 driftVec = vec2(uDriftDir * driftWhipStrength, (uv.y - 0.5) * driftWhipStrength * 0.30)
            * (0.35 + 0.65 * max(edgeMask, roadWeight)) * mix(0.12, 1.0, carProtect);
          vec2 blurVec = radialDir * radialStrength * mask + driftVec + vec2(uTurnBlur * panStrength, 0.0) * (0.4 + 0.6 * edgeMask);
          float vLen = length(blurVec);
          if (vLen < 0.0005) return sharpCenter;

          float jitter = (hash12(uv * uResolution + fract(uTime * 11.7) * 57.3) - 0.5) * 0.14;

          vec3 acc = sharpCenter * 0.22;
          float wSum = 0.22;
          float offs[11];
          offs[0] = -1.28; offs[1] = -1.02; offs[2] = -0.76; offs[3] = -0.50; offs[4] = -0.25;
          offs[5] =  0.25; offs[6] =  0.50; offs[7] =  0.76; offs[8] =  1.02; offs[9] =  1.28; offs[10] = 1.52;
          float ws[11];
          ws[0] = 0.048; ws[1] = 0.068; ws[2] = 0.090; ws[3] = 0.112; ws[4] = 0.128;
          ws[5] = 0.128; ws[6] = 0.112; ws[7] = 0.090; ws[8] = 0.068; ws[9] = 0.048; ws[10] = 0.032;

          bool skipOuter = uPerfTier < 0.85;
          vec3 bloomAcc = vec3(0.0);
          float bloomWSum = 0.0;
          for (int i = 0; i < 11; i++) {
            if (skipOuter && (i == 0 || i == 10)) continue;
            float t = offs[i] + jitter;
            vec2 sUv = clamp(uv + blurVec * t, 0.001, 0.999);
            acc += texture2D(tDiffuse, sUv).rgb * ws[i];
            wSum += ws[i];
            if (uHasBloomTex > 0.5) {
              vec2 bUv = clamp(uv + blurVec * (t * 1.48), 0.002, 0.998);
              bloomAcc += texture2D(tNeonBloom, bUv).rgb * ws[i];
              bloomWSum += ws[i];
            }
          }
          if (uHasBloomTex > 0.5 && bloomWSum > 0.001) {
            float trailGain = clamp(fastDrive * 0.42 + uNitro * 0.55 + extremeDrift * 0.34, 0.0, 0.85) * mix(0.25, 1.0, edgeMask);
            neonTrails = (bloomAcc / bloomWSum) * trailGain;
          }
          return acc / max(wSum, 0.001);
        }

        vec3 computeSpeedLines(vec2 uv) {
          float boostMask = clamp(uNitro * 1.25 + uDrift * 0.68 + smoothstep(0.66, 1.0, uSpeed) * 0.55, 0.0, 1.0);
          if (boostMask < 0.03) return vec3(0.0);

          vec2 p = (uv - vec2(0.5 - uDriftDir * uDrift * 0.05, 0.52)) * vec2(1.15, 1.0);
          float r = length(p);
          float ring = smoothstep(0.26, 0.66, r);
          if (ring < 0.01) return vec3(0.0);

          float ang = atan(p.y, p.x);
          float spokes = floor(ang * 28.0);
          float h = hash12(vec2(spokes, floor(uTime * 24.0) * 1.37));
          float sharpLine = pow(max(0.0, sin(ang * 28.0 + h * 6.2831)), 20.0);
          float dash = smoothstep(0.32, 0.9, sin(r * 20.0 - uTime * (34.0 + uNitro * 16.0) + h * 12.0));
          float alpha = sharpLine * dash * ring * boostMask * (0.075 + uNitro * 0.17 + uDrift * 0.07);
          vec3 driftTint = mix(vec3(0.95, 0.92, 0.88), vec3(1.18, 0.72, 0.34), clamp(uDrift * 0.8, 0.0, 1.0));
          vec3 tint = mix(driftTint, vec3(0.42, 0.88, 1.42), clamp(uNitro * 1.15, 0.0, 1.0));
          return tint * alpha;
        }

        // Fast 4-tap tight core accent blended with the multi-mip Kawase/Tent neon bloom pyramid
        vec3 sampleNeonBloom(vec2 uv, vec2 texel) {
          vec3 widePyramid = uHasBloomTex > 0.5
            ? texture2D(tNeonBloom, clamp(uv, 0.002, 0.998)).rgb
            : vec3(0.0);

          vec3 tight = vec3(0.0);
          float thresh = mix(0.84, 0.56, max(smoothstep(0.08, 0.54, uNight), uRain * 0.45));
          vec2 tOff[4];
          tOff[0] = vec2( 1.5,  0.0);
          tOff[1] = vec2(-1.5,  0.0);
          tOff[2] = vec2( 0.0,  1.5);
          tOff[3] = vec2( 0.0, -1.5);
          for (int i = 0; i < 4; i++) {
            vec3 st = texture2D(tDiffuse, clamp(uv + tOff[i] * texel, 0.001, 0.999)).rgb;
            float maxS = max(st.r, max(st.g, st.b));
            float chromaS = maxS - min(st.r, min(st.g, st.b));
            float energy = max(luma(st), maxS * 0.9) + chromaS * 0.25;
            float w = smoothstep(thresh - 0.14, thresh + 0.42, energy);
            tight += st * w;
          }
          tight *= 0.25;
          return widePyramid * 1.12 + tight * 0.48;
        }

        float hexSdf(vec2 p) {
          p = abs(p);
          float c = dot(p, normalize(vec2(1.0, 1.73205)));
          return max(c, p.x);
        }

        vec3 computeAnamorphicFlare(vec2 uv, vec2 texel, vec3 bloomSample) {
          // 7-tap silky horizontal Gaussian streak sampled directly from the multi-mip bloom buffer (zero banding!)
          vec3 streak = vec3(0.0);
          float wSum = 0.0;
          float dists[7];
          dists[0] = 6.0; dists[1] = 16.0; dists[2] = 30.0;
          dists[3] = 52.0; dists[4] = 82.0; dists[5] = 118.0; dists[6] = 164.0;
          float weights[7];
          weights[0] = 0.30; weights[1] = 0.24; weights[2] = 0.18;
          weights[3] = 0.13; weights[4] = 0.085; weights[5] = 0.055; weights[6] = 0.032;

          if (uHasBloomTex > 0.5) {
            for (int i = 0; i < 7; i++) {
              float dx = texel.x * dists[i];
              vec3 sL = texture2D(tNeonBloom, clamp(uv - vec2(dx, 0.0), 0.002, 0.998)).rgb;
              vec3 sR = texture2D(tNeonBloom, clamp(uv + vec2(dx, 0.0), 0.002, 0.998)).rgb;
              streak += (sL + sR) * weights[i];
              wSum += weights[i] * 2.0;
            }
          } else {
            float thresh = mix(1.08, 0.85, max(uNight, uRain * 0.4));
            for (int i = 0; i < 5; i++) {
              float dx = texel.x * dists[i];
              vec3 sL = texture2D(tDiffuse, clamp(uv - vec2(dx, 0.0), 0.001, 0.999)).rgb;
              vec3 sR = texture2D(tDiffuse, clamp(uv + vec2(dx, 0.0), 0.001, 0.999)).rgb;
              streak += (sL * smoothstep(thresh, thresh + 0.45, luma(sL))
                       + sR * smoothstep(thresh, thresh + 0.45, luma(sR))) * weights[i];
              wSum += weights[i] * 2.0;
            }
          }
          streak /= max(wSum, 0.001);

          // Cinema Panavision blue-cyan / magenta anamorphic streak tint across neon signs, headlights & strobes
          float nightBoost = max(smoothstep(0.08, 0.55, uNight), uRain * 0.5);
          vec3 flareTint = mix(vec3(0.76, 0.90, 1.28), vec3(0.58, 0.84, 1.46), nightBoost);
          vec3 result = streak * flareTint * mix(0.14, 0.44, nightBoost);

          // Subtle optical lens veil illuminated by strong neon bloom near screen edges
          float edgeVeil = smoothstep(0.28, 0.82, length(uv - 0.5));
          float microDust = pow(hash12(floor(uv * vec2(84.0, 48.0))), 10.0) * 0.55
                          + pow(hash12(floor(uv * vec2(32.0, 18.0)) + 17.3), 7.0) * 0.45;
          result += bloomSample * microDust * edgeVeil * mix(0.05, 0.16, nightBoost);

          // Full prismatic hexagonal aperture sun flare + 6-point diffraction starburst at day/sunset/golden hour
          if (uSunVisible > 0.02 && uNight < 0.78) {
            float aspect = max(uResolution.x, 1.0) / max(uResolution.y, 1.0);
            vec2 ghostVec = vec2(0.5) - uSunScreen;
            float sunStrength = uSunVisible * (1.0 - smoothstep(0.45, 0.78, uNight)) * (1.0 - uRain * 0.68);
            vec2 ds = uv - uSunScreen;
            vec2 dsA = vec2(ds.x * aspect, ds.y);

            // Wide anamorphic horizontal sun bar + subtle warm golden core flare
            float sunBar = exp(-abs(ds.y) * 58.0) * exp(-abs(ds.x) * 2.8);
            float sunCore = exp(-length(dsA) * 5.2);
            result += (vec3(1.18, 0.90, 0.58) * sunBar * 0.15 + vec3(1.22, 0.94, 0.68) * sunCore * 0.12) * sunStrength;

            // 6-point cinema filter diffraction starburst around sun disc
            float sAng = atan(dsA.y, dsA.x);
            float sRad = length(dsA);
            float starSpikes = pow(max(0.0, cos(sAng * 3.0 + 0.35)), 24.0) * exp(-sRad * 5.5)
                             + pow(max(0.0, cos(sAng * 3.0 - 0.52)), 40.0) * exp(-sRad * 8.5) * 0.6;
            result += vec3(1.15, 0.88, 0.64) * starSpikes * sunStrength * 0.14;

            // Chromatic hexagonal bokeh ghost chain projected through optical axis
            vec2 p1 = (uv - (uSunScreen + ghostVec * 0.62)) * vec2(aspect, 1.0);
            vec2 p2 = (uv - (uSunScreen + ghostVec * 1.18)) * vec2(aspect, 1.0);
            vec2 p3 = (uv - (uSunScreen + ghostVec * 1.56)) * vec2(aspect, 1.0);
            vec2 p4 = (uv - (uSunScreen + ghostVec * 1.92)) * vec2(aspect, 1.0);
            vec2 p5 = (uv - (uSunScreen - ghostVec * 0.42)) * vec2(aspect, 1.0);

            float h1 = smoothstep(0.092, 0.015, hexSdf(p1));
            float h2 = smoothstep(0.048, 0.008, hexSdf(p2));
            float h3R = smoothstep(0.022, 0.0, abs(length(p3 * 0.97) - 0.095));
            float h3B = smoothstep(0.022, 0.0, abs(length(p3 * 1.03) - 0.095));
            float h4 = smoothstep(0.068, 0.010, hexSdf(p4));
            float h5 = smoothstep(0.036, 0.005, hexSdf(p5));

            result += (vec3(0.48, 0.84, 1.24) * h1 * 0.068
                     + vec3(1.22, 0.72, 0.36) * h2 * 0.088
                     + vec3(1.10, 0.44, 0.72) * h3R * 0.042
                     + vec3(0.36, 0.92, 1.15) * h3B * 0.042
                     + vec3(0.44, 0.96, 0.78) * h4 * 0.052
                     + vec3(1.18, 0.56, 0.82) * h5 * 0.058) * sunStrength;
          }
          return result;
        }

        float computeSSAO(vec2 uv, vec2 texel) {
          if (uHasDepth < 0.5 || uQuality < 0.5 || uPerfTier < 0.58) return 1.0;
          float dCenter = texture2D(tDepth, uv).r;
          if (dCenter >= 0.9995) return 1.0;
          float linC = linearizeDepth(dCenter);
          if (linC > 220.0) return 1.0;

          float angle = hash12(uv * uResolution) * 6.2831853;
          float cs = cos(angle);
          float sn = sin(angle);
          mat2 rot = mat2(cs, -sn, sn, cs);

          float rNear = clamp(8.5 / (linC + 2.4), 1.3, 4.4);
          float rFar = clamp(22.0 / (linC + 3.8), 2.8, 12.5);
          float occ = 0.0;

          vec2 dirs[8];
          dirs[0] = vec2( 1.0,    0.0);
          dirs[1] = vec2(-0.707,  0.707);
          dirs[2] = vec2(-1.0,    0.0);
          dirs[3] = vec2( 0.707, -0.707);
          dirs[4] = vec2( 0.383,  0.924);
          dirs[5] = vec2(-0.924, -0.383);
          dirs[6] = vec2(-0.383, -0.924);
          dirs[7] = vec2( 0.924,  0.383);

          for (int i = 0; i < 8; i++) {
            float rad = (i < 4) ? rNear : rFar;
            float weight = (i < 4) ? 1.24 : 0.84;
            vec2 off = (rot * dirs[i]) * texel * rad;
            float dS = texture2D(tDepth, clamp(uv + off, 0.001, 0.999)).r;
            float linS = linearizeDepth(dS);
            float diff = linC - linS;
            float rangeCheck = smoothstep(3.2, 0.12, abs(diff));
            if (diff > 0.025 && diff < 3.2) {
              occ += rangeCheck * smoothstep(0.025, 0.34, diff) * weight;
            }
          }
          float fadeFar = 1.0 - smoothstep(125.0, 220.0, linC);
          return 1.0 - clamp((occ / 8.0) * 0.74 * fadeFar, 0.0, 0.62);
        }

        vec3 computeWetSheen(vec2 uv, vec2 texel, vec3 baseCol) {
          if (uQuality < 0.5) return vec3(0.0);
          if (uv.y > 0.50) return vec3(0.0);

          float goldenDusk = exp(-pow((uSunElev - 0.14) / 0.32, 2.0)) * (1.0 - smoothstep(0.62, 0.92, uNight));
          // Stay clean in bright dry midday; ramp up richly in tropical sunset golden hour, night & rain
          float wetness = clamp(0.16 + uRain * 0.82 + smoothstep(0.12, 0.68, uNight) * 0.42 + goldenDusk * 0.34, 0.16, 1.0);
          float carProtect = 1.0 - smoothstep(0.26, 0.08, length((uv - vec2(0.5, 0.28)) * vec2(1.45, 1.95)));
          if (uHasDepth > 0.5) {
            float dC = linearizeDepth(texture2D(tDepth, uv).r);
            float dU = linearizeDepth(texture2D(tDepth, clamp(uv + vec2(0.0, texel.y * 8.0), 0.001, 0.999)).r);
            if (dC < 14.0 && abs(dC - dU) < 0.45) return vec3(0.0);
            if (dC > 240.0) return vec3(0.0);
          }

          float roadBand = smoothstep(0.50, 0.12, uv.y) * smoothstep(0.0, 0.04, uv.y);
          float asphaltMask = (1.0 - smoothstep(0.24, 0.52, luma(baseCol))) * smoothstep(0.015, 0.065, luma(baseCol));
          float fresnelAngle = smoothstep(0.04, 0.45, uv.y);

          // Multi-lobe road puddles + longitudinal damp tire-polish lanes
          float puddleField = 0.5 + 0.5 * sin(uv.x * 27.0 + sin(uv.y * 17.0) * 1.6);
          float microStreaks = 0.5 + 0.5 * sin(uv.x * 92.0 - uv.y * 14.0);
          float puddlePatch = smoothstep(0.18, 0.82, puddleField * 0.76 + microStreaks * 0.24);
          float sheenWeight = mix(
            0.22 * mix(0.70, 1.32, puddlePatch),
            0.68 * mix(0.76, 1.44, puddlePatch),
            max(uRain, max(smoothstep(0.15, 0.76, uNight) * 0.56, goldenDusk * 0.42))
          );
          float mask = roadBand * asphaltMask * carProtect * wetness * mix(0.08, sheenWeight, fresnelAngle);
          if (mask < 0.003) return vec3(0.0);

          // Micro-rippled anisotropic distortion for crisp vertical neon & sunset reflections
          float waveX = sin(uv.x * 165.0 + uTime * 2.3) * cos(uv.y * 130.0 - uTime * 1.6) * (0.0014 + 0.0030 * uRain);
          float waveY = sin(uv.y * 190.0 - uTime * 2.8) * (0.0010 + 0.0022 * uRain);
          vec2 baseR = vec2(clamp(uv.x + waveX, 0.003, 0.997), clamp(0.95 - uv.y * 0.84 + waveY, 0.04, 0.96));

          // 3-tap or 4-tap vertically elongated anisotropic reflection column
          vec3 r = texture2D(tDiffuse, baseR).rgb * 0.38;
          r += texture2D(tDiffuse, clamp(baseR + vec2(0.0, texel.y * 10.0), 0.002, 0.998)).rgb * 0.32;
          r += texture2D(tDiffuse, clamp(baseR + vec2(0.0, texel.y * 22.0), 0.002, 0.998)).rgb * 0.30;
          r = min(r, vec3(0.52));

          vec3 neonRef = vec3(0.0);
          if (uHasBloomTex > 0.5) {
            vec3 nb0 = texture2D(tNeonBloom, baseR).rgb;
            vec3 nb = nb0;
            if (uPerfTier >= 0.70) {
              vec3 nb1 = texture2D(tNeonBloom, clamp(baseR + vec2(0.0, texel.y * 18.0), 0.002, 0.998)).rgb;
              nb = nb0 * 0.62 + nb1 * 0.38;
            }
            float nbChroma = max(nb.r, max(nb.g, nb.b)) - min(nb.r, min(nb.g, nb.b));
            float neonGain = (0.32 + 0.52 * uRain + 0.18 * goldenDusk + 0.38 * uNight) * (1.0 + nbChroma * 0.42);
            neonRef = nb * neonGain;
          }

          // Subtle golden-hour solar grazing sheen along wet road surface toward sun azimuth
          float sunRoadAlign = exp(-abs(uv.x - uSunScreen.x) * 2.8) * fresnelAngle * goldenDusk * uSunVisible * (1.0 - uRain * 0.72);
          vec3 sunSheen = vec3(0.85, 0.48, 0.24) * sunRoadAlign * (0.04 + puddlePatch * 0.08) * mask;

          // Electric cyan-blue lightning reflection streak bouncing off soaked puddles during storm flashes
          vec3 stormFlashRef = vec3(0.24, 0.44, 0.78) * uLightning * uRain * (0.35 + puddlePatch * 0.95) * fresnelAngle * mask * 0.92;

          vec3 combined = r * 0.72 + neonRef;
          float hi = smoothstep(0.20, 0.86, luma(combined));
          return combined * (0.14 + hi * 0.38) * mask + sunSheen + stormFlashRef;
        }

        vec3 computeGodRays(vec2 uv) {
          if (uSunVisible < 0.01 || uNight > 0.84 || uQuality < 0.5) return vec3(0.0);
          float goldenPeak = exp(-pow((uSunElev - 0.14) / 0.28, 2.0));
          float nightFade = 1.0 - smoothstep(0.56, 0.86, uNight);
          float elevMask = smoothstep(-0.10, 0.09, uSunElev);
          float strength = uSunVisible * nightFade * elevMask * (1.0 - uRain * 0.65) * (0.34 + 0.52 * goldenPeak);
          if (strength <= 0.01) return vec3(0.0);

          vec2 toSun = uSunScreen - uv;
          float aspect = max(uResolution.x, 1.0) / max(uResolution.y, 1.0);
          float sunDist = length(vec2(toSun.x * aspect, toSun.y));

          const int STEPS = 18;
          float bluePhase = fract(hash12(uv * uResolution) + fract(uTime * 1.15) * 0.6180339);
          vec2 delta = toSun * (0.95 / float(STEPS));
          vec2 sampleUv = uv + delta * (bluePhase - 0.5) * 0.95;
          float decay = 1.0;
          float raySum = 0.0;
          float wSum = 0.0;

          for (int i = 0; i < STEPS; i++) {
            sampleUv += delta;
            vec2 cUv = clamp(sampleUv, 0.002, 0.998);
            float lum = luma(texture2D(tDiffuse, cUv).rgb);

            // Occlude sharply behind both skyscrapers AND nearer palm canopies so shafts slice cleanly between gaps
            float skyOcc = 1.0;
            if (uHasDepth > 0.5) {
              float dS = texture2D(tDepth, cUv).r;
              float linS = linearizeDepth(dS);
              skyOcc = smoothstep(28.0, 130.0, linS);
              if (dS >= 0.994) skyOcc = 1.0;
            }
            float brightSky = smoothstep(0.42, 0.92, lum);
            raySum += brightSky * skyOcc * decay;
            wSum += decay;
            decay *= 0.925;
          }

          float rays = raySum / max(wSum, 0.001);
          float contrastRays = pow(clamp(rays, 0.0, 1.0), 1.08);
          float falloff = exp(-sunDist * 0.88);
          float mieGlow = exp(-sunDist * 2.8) * 0.11 + exp(-sunDist * 6.2) * 0.068;

          vec3 goldenTint = mix(vec3(1.06, 0.64, 0.28), vec3(1.0, 0.34, 0.60), smoothstep(0.20, 0.58, uNight));
          vec3 dayTint = vec3(0.90, 0.80, 0.62);
          vec3 shaftCol = mix(dayTint, goldenTint, clamp(goldenPeak * 0.95 + uNight * 0.36, 0.0, 1.0));
          return shaftCol * (contrastRays * falloff * 0.62 + mieGlow * 0.86) * strength;
        }

        vec3 acesNarkowicz(vec3 x) {
          float a = 2.51;
          float b = 0.03;
          float c = 2.43;
          float d = 0.59;
          float e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        vec3 applyColorGrading(vec3 col) {
          col = mix(col, acesNarkowicz(col * 1.12), 0.20);
          float lum = luma(col);

          float maxC = max(col.r, max(col.g, col.b));
          float minC = min(col.r, min(col.g, col.b));
          float sat = maxC - minC;
          float vib = mix(0.32, 0.11, sat);
          col = mix(vec3(lum), col, 1.0 + vib);

          float sunsetBand = exp(-pow((uSunElev - 0.14) / 0.32, 2.0)) * (1.0 - smoothstep(0.55, 0.85, uNight));
          vec3 lift = mix(vec3(0.004, 0.010, 0.022), vec3(0.014, 0.006, 0.028), max(uNight, sunsetBand * 0.72));
          vec3 gamma = mix(vec3(1.03, 1.01, 0.99), vec3(1.03, 1.01, 1.07), uNight);
          vec3 gain = mix(vec3(1.08, 1.03, 0.99), vec3(1.07, 1.04, 1.12), uNight) + vec3(0.052, 0.018, 0.028) * sunsetBand;

          float shW = 1.0 - smoothstep(0.0, 0.42, lum);
          float hiW = smoothstep(0.40, 1.0, lum);
          col += lift * shW;
          col = pow(max(col, vec3(0.0001)), vec3(1.0) / max(gamma, vec3(0.5)));
          col *= mix(vec3(1.0), gain, hiW);

          col = clamp(col, 0.0, 1.0);
          vec3 sCurve = col * col * (3.0 - 2.0 * col);
          col = mix(col, sCurve, mix(0.24, 0.34, uNight));
          return col;
        }

        void main() {
          vec2 texel = 1.0 / max(uResolution, vec2(1.0));
          float fastDrive = pow(clamp(uSpeed, 0.0, 1.0), 1.30);
          float extremeDrift = pow(clamp(uDrift, 0.0, 1.0), 1.15);
          float nitroPulse = 1.0 + 0.20 * sin(uTime * 21.0);
          float driftPulse = 1.0 + 0.14 * sin(uTime * 15.0 + 1.2);
          float caAmount = 0.00018
            + fastDrive * 0.0115
            + extremeDrift * 0.0195 * driftPulse
            + uNitro * 0.030 * nitroPulse;

          if (uQuality < 0.5) {
            vec3 fallback = texture2D(tDiffuse, vUv).rgb;
            float vig = 1.0 - smoothstep(0.45, 1.08, length(vUv - 0.5) * 1.3);
            gl_FragColor = vec4(fallback * mix(0.92, 1.0, vig), 1.0);
            return;
          }

          vec3 base = sampleSceneCA(vUv, caAmount);

          // 1. Bilateral depth-aware detail sharpening
          vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
          vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
          vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
          vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
          vec3 avg = (n + s + e + w) * 0.25;
          float lDiff = abs(luma(base) - luma(avg));
          float sharpAmt = mix(0.68, 0.18, smoothstep(0.08, 0.28, lDiff));
          vec3 sharp = max(vec3(0.0), base + (base - avg) * sharpAmt);

          // 2. Depth-aware Screen-Space Ambient Occlusion (SSAO)
          float ao = computeSSAO(vUv, texel);
          vec3 col = sharp * ao;

          if (uHasDepth > 0.5) {
            float dHere = texture2D(tDepth, vUv).r;
            if (dHere < 0.9985) {
              float linHere = linearizeDepth(dHere);
              float sunsetHaze = exp(-pow((uSunElev - 0.14) / 0.30, 2.0)) * (1.0 - smoothstep(0.55, 0.88, uNight));
              float hazeT = smoothstep(260.0, 1850.0, linHere) * (mix(0.18, 0.12, uNight) + sunsetHaze * 0.10);
              float sunFocus = clamp(1.0 - length(vUv - uSunScreen) * 0.72, 0.0, 1.0) * (1.0 - uNight * 0.75) * max(uSunVisible, 0.35);
              vec3 dayHaze = mix(vec3(0.46, 0.64, 0.88), vec3(1.08, 0.72, 0.44), 0.36 + sunFocus * 0.58 + sunsetHaze * 0.28);
              vec3 duskHaze = mix(vec3(0.96, 0.48, 0.56), vec3(1.12, 0.68, 0.38), sunFocus);
              vec3 warmHaze = mix(dayHaze, duskHaze, sunsetHaze * 0.85);
              vec3 hazeCol = mix(warmHaze, vec3(0.06, 0.11, 0.24), smoothstep(0.35, 0.95, uNight));
              // Cool moody tropical storm slate haze during heavy rain & thunderstorms
              hazeCol = mix(hazeCol, vec3(0.16, 0.23, 0.33), uRain * 0.68);
              col = mix(col, hazeCol, clamp(hazeT + uRain * 0.10, 0.0, 0.48));
            }
          }

          // 3. Speed & drift 11-tap Motion Blur + elongated neon light trails + radial speed lines
          vec3 neonTrails;
          col = computeMotionBlur(vUv, col, neonTrails);
          col += neonTrails;
          col += computeSpeedLines(vUv);

          // 4. Sunset Fresnel sheen + neon-reflecting wet asphalt
          col += computeWetSheen(vUv, texel, sharp);

          // 5. Multi-mip Kawase/Tent HDR Neon Bloom + dual-color Vice City halation
          vec3 bloom = sampleNeonBloom(vUv, texel);
          float duskBloom = smoothstep(0.04, 0.48, uNight);
          float goldenGlow = exp(-pow((uSunElev - 0.14) / 0.32, 2.0)) * (1.0 - smoothstep(0.58, 0.88, uNight));
          float bloomStrength = mix(0.42, 0.98, max(duskBloom, max(uRain * 0.62, goldenGlow * 0.58))) + uLightning * 0.18;
          vec3 warmHal = vec3(1.24, 0.78, 0.46);
          vec3 neonHal = mix(vec3(1.32, 0.48, 1.08), vec3(0.48, 1.18, 1.38), smoothstep(-0.2, 0.8, bloom.b - bloom.r));
          vec3 halation = bloom * mix(warmHal, neonHal, max(duskBloom * 0.86, goldenGlow * 0.45)) * mix(0.15, 0.30, max(duskBloom, goldenGlow * 0.52));
          col += bloom * bloomStrength + halation;

          // 6. Bloom-driven Panavision Anamorphic Lens Flare + hexagonal chromatic sun ghosts + God Rays
          col += computeAnamorphicFlare(vUv, texel, bloom);
          col += computeGodRays(vUv);

          // 7. ACES-inspired 3-way Vice City color grading
          col = applyColorGrading(col);

          // 8. Soft elliptical optical vignette + dynamic nitro/drift edge tint
          vec2 vCoord = (vUv - 0.5) * vec2(1.16, 1.02);
          float dist = length(vCoord);
          float vigStrength = 0.14 + uSpeed * 0.06 + uDrift * 0.09 + uNitro * 0.17 + uRain * 0.07;
          float vigFactor = smoothstep(0.54, 1.18, dist);
          float vignette = 1.0 - vigFactor * vigStrength;
          col *= vignette;
          col += vec3(0.06, 0.26, 0.52) * vigFactor * uNitro * 0.18;
          col += vec3(0.32, 0.14, 0.04) * vigFactor * uDrift * 0.11;

          // Subtle peripheral lens rain streaks during torrential downpour (center stays crystal clear)
          if (uRain > 0.25) {
            float edgeOnly = smoothstep(0.38, 0.72, dist);
            vec2 gUv = vUv * vec2(18.0, 7.5);
            vec2 cell = floor(gUv + vec2(0.0, uTime * 0.55));
            vec2 f = fract(gUv + vec2(0.0, uTime * 0.55)) - 0.5;
            float rnd = hash12(cell);
            float dropMask = step(0.84, rnd);
            float dropX = (rnd - 0.92) * 3.5;
            float drop = smoothstep(0.11, 0.01, length(vec2((f.x - dropX) * 1.45, f.y * 0.65))) * dropMask;
            col += vec3(0.32, 0.44, 0.62) * drop * edgeOnly * uRain * (0.22 + uLightning * 0.25);
          }

          // 9. Temporal 35mm film grain
          float lumPost = luma(col);
          float grainAmt = mix(0.0032, 0.0062, uNight) * (1.0 - smoothstep(0.62, 1.0, lumPost));
          float grain = (hash12(vUv * uResolution + fract(uTime * 17.3) * 191.7) - 0.5) * grainAmt;
          col = clamp(col + grain, 0.0, 1.0);

          col += vec3(0.18, 0.28, 0.48) * uLightning * 0.15;
          col = clamp(col, vec3(0.0), vec3(1.0));
          if (!(col.r >= 0.0 && col.r <= 1.0)) col.r = 0.08;
          if (!(col.g >= 0.0 && col.g <= 1.0)) col.g = 0.09;
          if (!(col.b >= 0.0 && col.b <= 1.0)) col.b = 0.12;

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
    const sw = Math.max(2, Math.floor(width / 16));
    const sh = Math.max(2, Math.floor(height / 16));
    const tw = Math.max(2, Math.floor(width / 32));
    const th = Math.max(2, Math.floor(height / 32));

    this.rtHalfA = makeRT(hw, hh);
    this.rtHalfB = makeRT(hw, hh);
    this.rtQuarter = makeRT(qw, qh);
    this.rtEighth = makeRT(ew, eh);
    this.rtSixteenth = makeRT(sw, sh);
    this.rtThirtySecond = makeRT(tw, th);
    this.rtUpSixteenth = makeRT(sw, sh);
    this.rtUpEighth = makeRT(ew, eh);
    this.rtUpQuarter = makeRT(qw, qh);
  }

  private disposeBloomTargets() {
    this.rtHalfA?.dispose();
    this.rtHalfB?.dispose();
    this.rtQuarter?.dispose();
    this.rtEighth?.dispose();
    this.rtSixteenth?.dispose();
    this.rtThirtySecond?.dispose();
    this.rtUpSixteenth?.dispose();
    this.rtUpEighth?.dispose();
    this.rtUpQuarter?.dispose();
    this.rtHalfA = null;
    this.rtHalfB = null;
    this.rtQuarter = null;
    this.rtEighth = null;
    this.rtSixteenth = null;
    this.rtThirtySecond = null;
    this.rtUpSixteenth = null;
    this.rtUpEighth = null;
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
      this.ensureBloomTargets(renderer, w, h);

      // 1. Selective neon & HDR prefilter (full -> 1/2)
      this.bloomPrefilterMat.uniforms.tSource.value = readBuffer.texture;
      (this.bloomPrefilterMat.uniforms.uTexel.value as THREE.Vector2).set(1 / w, 1 / h);
      this.bloomQuad.material = this.bloomPrefilterMat;
      renderer.setRenderTarget(this.rtHalfA);
      this.bloomQuad.render(renderer);

      // 2. Progressive downsample pyramid (1/2 -> 1/4 -> 1/8 -> 1/16 -> 1/32)
      this.bloomQuad.material = this.bloomDownMat;
      this.bloomDownMat.uniforms.tSource.value = this.rtHalfA!.texture;
      (this.bloomDownMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtHalfA!.width, 1 / this.rtHalfA!.height);
      renderer.setRenderTarget(this.rtQuarter);
      this.bloomQuad.render(renderer);

      this.bloomDownMat.uniforms.tSource.value = this.rtQuarter!.texture;
      (this.bloomDownMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtQuarter!.width, 1 / this.rtQuarter!.height);
      renderer.setRenderTarget(this.rtEighth);
      this.bloomQuad.render(renderer);

      this.bloomDownMat.uniforms.tSource.value = this.rtEighth!.texture;
      (this.bloomDownMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtEighth!.width, 1 / this.rtEighth!.height);
      renderer.setRenderTarget(this.rtSixteenth);
      this.bloomQuad.render(renderer);

      this.bloomDownMat.uniforms.tSource.value = this.rtSixteenth!.texture;
      (this.bloomDownMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtSixteenth!.width, 1 / this.rtSixteenth!.height);
      renderer.setRenderTarget(this.rtThirtySecond);
      this.bloomQuad.render(renderer);

      // 3. Multi-octave tent upsample & blend (1/32 -> 1/16 -> 1/8 -> 1/4 -> 1/2)
      this.bloomQuad.material = this.bloomUpMat;

      this.bloomUpMat.uniforms.tLow.value = this.rtThirtySecond!.texture;
      this.bloomUpMat.uniforms.tHigh.value = this.rtSixteenth!.texture;
      (this.bloomUpMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtThirtySecond!.width, 1 / this.rtThirtySecond!.height);
      this.bloomUpMat.uniforms.uRadius.value = 1.65;
      this.bloomUpMat.uniforms.uHighWeight.value = 0.72;
      renderer.setRenderTarget(this.rtUpSixteenth);
      this.bloomQuad.render(renderer);

      this.bloomUpMat.uniforms.tLow.value = this.rtUpSixteenth!.texture;
      this.bloomUpMat.uniforms.tHigh.value = this.rtEighth!.texture;
      (this.bloomUpMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtUpSixteenth!.width, 1 / this.rtUpSixteenth!.height);
      this.bloomUpMat.uniforms.uRadius.value = 1.55;
      this.bloomUpMat.uniforms.uHighWeight.value = 0.70;
      renderer.setRenderTarget(this.rtUpEighth);
      this.bloomQuad.render(renderer);

      this.bloomUpMat.uniforms.tLow.value = this.rtUpEighth!.texture;
      this.bloomUpMat.uniforms.tHigh.value = this.rtQuarter!.texture;
      (this.bloomUpMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtUpEighth!.width, 1 / this.rtUpEighth!.height);
      this.bloomUpMat.uniforms.uRadius.value = 1.42;
      this.bloomUpMat.uniforms.uHighWeight.value = 0.66;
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
      // Wide 4-octave neon bloom (1/2 -> 1/4 -> 1/8 -> 1/16 -> 1/8 -> 1/4 -> 1/2) for balanced GPUs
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

      this.bloomDownMat.uniforms.tSource.value = this.rtEighth!.texture;
      (this.bloomDownMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtEighth!.width, 1 / this.rtEighth!.height);
      renderer.setRenderTarget(this.rtSixteenth);
      this.bloomQuad.render(renderer);

      this.bloomQuad.material = this.bloomUpMat;
      this.bloomUpMat.uniforms.tLow.value = this.rtSixteenth!.texture;
      this.bloomUpMat.uniforms.tHigh.value = this.rtEighth!.texture;
      (this.bloomUpMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtSixteenth!.width, 1 / this.rtSixteenth!.height);
      this.bloomUpMat.uniforms.uRadius.value = 1.55;
      this.bloomUpMat.uniforms.uHighWeight.value = 0.72;
      renderer.setRenderTarget(this.rtUpEighth);
      this.bloomQuad.render(renderer);

      this.bloomUpMat.uniforms.tLow.value = this.rtUpEighth!.texture;
      this.bloomUpMat.uniforms.tHigh.value = this.rtQuarter!.texture;
      (this.bloomUpMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtUpEighth!.width, 1 / this.rtUpEighth!.height);
      this.bloomUpMat.uniforms.uRadius.value = 1.42;
      this.bloomUpMat.uniforms.uHighWeight.value = 0.68;
      renderer.setRenderTarget(this.rtUpQuarter);
      this.bloomQuad.render(renderer);

      this.bloomUpMat.uniforms.tLow.value = this.rtUpQuarter!.texture;
      this.bloomUpMat.uniforms.tHigh.value = this.rtHalfA!.texture;
      (this.bloomUpMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtUpQuarter!.width, 1 / this.rtUpQuarter!.height);
      this.bloomUpMat.uniforms.uRadius.value = 1.32;
      this.bloomUpMat.uniforms.uHighWeight.value = 0.62;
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
