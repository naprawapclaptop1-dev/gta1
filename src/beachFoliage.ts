import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import { attachInstancedFoliageWind, palmWindUniforms, vehicleEnvUniforms } from './models';

export interface BeachFoliageResult {
  group: THREE.Group;
  extraPalmPositions: Array<{ x: number; y: number; z: number; scale: number }>;
  updateLod: (px: number, pz: number, highDist: number, farDist: number) => void;
}

interface DuneMound {
  x: number;
  z: number;
  rx: number;
  rz: number;
  h: number;
}

const _yAxis = new THREE.Vector3(0, 1, 0);

function createFanPalmFrondTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.86;
  const blades = 21;

  // Draw radiating pleated palm fan fingers with crisp sunlit ridges & shadow valleys
  for (let i = 0; i < blades; i++) {
    const t = blades > 1 ? i / (blades - 1) : 0.5;
    const ang = -Math.PI * 0.94 + t * Math.PI * 0.88 - Math.PI * 0.0; // fan arc pointing up (-Y)
    const centerDist = Math.abs(t - 0.5) * 2;
    const len = size * (0.72 - centerDist * 0.28) * (0.95 + Math.sin(i * 2.1) * 0.04);
    const halfSpread = 0.056 + (1 - centerDist) * 0.022;

    const tipX = cx + Math.cos(ang) * len;
    const tipY = cy + Math.sin(ang) * len;
    const lX = cx + Math.cos(ang - halfSpread) * (len * 0.72);
    const lY = cy + Math.sin(ang - halfSpread) * (len * 0.72);
    const rX = cx + Math.cos(ang + halfSpread) * (len * 0.72);
    const rY = cy + Math.sin(ang + halfSpread) * (len * 0.72);

    const grad = ctx.createLinearGradient(cx, cy, tipX, tipY);
    grad.addColorStop(0, '#1e4d1f');
    grad.addColorStop(0.28, '#2d722c');
    grad.addColorStop(0.7, '#4c9a36');
    grad.addColorStop(1, '#82be48');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(lX, lY, tipX, tipY);
    ctx.quadraticCurveTo(rX, rY, cx, cy);
    ctx.closePath();
    ctx.fill();

    // Pleated ridge highlight line
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(182, 228, 108, 0.42)' : 'rgba(20, 56, 22, 0.36)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
  }

  // Fibrous central hastula / palmate collar at blade base
  const collar = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
  collar.addColorStop(0, '#6e7e34');
  collar.addColorStop(0.65, '#3b7329');
  collar.addColorStop(1, 'rgba(59, 115, 41, 0)');
  ctx.fillStyle = collar;
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function mergeWindParts(
  parts: Array<{ geo: THREE.BufferGeometry; colorHex?: number; windData?: [number, number, number, number] }>,
): THREE.BufferGeometry {
  const nonIndexed = parts.map((p) => ({
    g: p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(),
    colorHex: p.colorHex,
    windData: p.windData,
  }));
  let totalVerts = 0;
  for (const item of nonIndexed) totalVerts += item.g.attributes.position.count;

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
    const col = item.g.attributes.color;
    const wd = item.g.attributes.aWindData;
    const count = pos.count;
    tmpCol.setHex(item.colorHex ?? 0xffffff);

    for (let i = 0; i < count; i++) {
      const i3 = (offset + i) * 3;
      const i2 = (offset + i) * 2;
      const i4 = (offset + i) * 4;
      positions[i3] = pos.getX(i);
      positions[i3 + 1] = pos.getY(i);
      positions[i3 + 2] = pos.getZ(i);

      if (norm) {
        normals[i3] = norm.getX(i);
        normals[i3 + 1] = norm.getY(i);
        normals[i3 + 2] = norm.getZ(i);
      } else {
        normals[i3 + 1] = 1;
      }

      if (uv) {
        uvs[i2] = uv.getX(i);
        uvs[i2 + 1] = uv.getY(i);
      }

      if (col) {
        colors[i3] = col.getX(i);
        colors[i3 + 1] = col.getY(i);
        colors[i3 + 2] = col.getZ(i);
      } else {
        colors[i3] = tmpCol.r;
        colors[i3 + 1] = tmpCol.g;
        colors[i3 + 2] = tmpCol.b;
      }

      if (wd) {
        windData[i4] = wd.getX(i);
        windData[i4 + 1] = wd.getY(i);
        windData[i4 + 2] = wd.getZ(i);
        windData[i4 + 3] = wd.getW(i);
      } else if (item.windData) {
        windData[i4] = item.windData[0];
        windData[i4 + 1] = item.windData[1];
        windData[i4 + 2] = item.windData[2];
        windData[i4 + 3] = item.windData[3];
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

function buildCurvedCoconutFrond(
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
    const edge = Math.min(1, Math.abs(x) / Math.max(0.01, width * 0.5));
    const archZ = Math.pow(t, 1.35) * (length * 0.52) - Math.abs(x) * (0.17 + 0.08 * t);
    const curveY = y * (1 - t * 0.24) - Math.pow(t, 2.15) * (length * 0.36);
    pos.setY(i, curveY);
    pos.setZ(i, archZ);
    wArr[i * 4] = attachY;
    wArr[i * 4 + 1] = t;
    wArr[i * 4 + 2] = frondPhase;
    wArr[i * 4 + 3] = edge;
  }
  pos.needsUpdate = true;
  geo.setAttribute('aWindData', new THREE.BufferAttribute(wArr, 4));
  geo.computeVertexNormals();
  return geo;
}

function buildTaperedStem(
  curve: THREE.CatmullRomCurve3,
  radiusBase: number,
  segments = 15,
  radial = 9,
): THREE.BufferGeometry {
  const tube = new THREE.TubeGeometry(curve, segments, radiusBase, radial, false);
  const tPos = tube.attributes.position;
  const centerPt = new THREE.Vector3();
  const vert = new THREE.Vector3();
  for (let i = 0; i < tPos.count; i++) {
    const ringIdx = Math.floor(i / (radial + 1));
    const t = Math.min(1, ringIdx / segments);
    curve.getPointAt(t, centerPt);
    vert.fromBufferAttribute(tPos, i).sub(centerPt);
    // Flared root buttress grounding + slender graceful upper neck
    const taper = (1 - t) * 1.16 + t * 0.56 + (t < 0.16 ? (0.16 - t) * 2.4 : 0);
    vert.multiplyScalar(taper).add(centerPt);
    tPos.setXYZ(i, vert.x, vert.y, vert.z);
  }
  tPos.needsUpdate = true;
  tube.computeVertexNormals();
  return tube;
}

function buildLeaningPalmVariant(
  stems: Array<{ h: number; leanX: number; leanZ: number; radius: number; fronds: number; nuts: number }>,
  rng: () => number,
) {
  const trunkParts: Array<{ geo: THREE.BufferGeometry; colorHex: number; windData: [number, number, number, number] }> = [];
  const nutParts: Array<{ geo: THREE.BufferGeometry; colorHex: number; windData: [number, number, number, number] }> = [];
  const frondParts: Array<{ geo: THREE.BufferGeometry; colorHex: number }> = [];
  const nutPalette = [0x6d4b22, 0x5c3e1b, 0x7b8c32, 0x677a2b, 0x4b3317];

  for (let si = 0; si < stems.length; si++) {
    const st = stems[si];
    const crownY = st.h - 0.12;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(si * 0.28, -0.32, si * -0.18),
      new THREE.Vector3(st.leanX * 0.18 + si * 0.24, st.h * 0.28, st.leanZ * 0.16),
      new THREE.Vector3(st.leanX * 0.62, st.h * 0.66, st.leanZ * 0.62),
      new THREE.Vector3(st.leanX, st.h, st.leanZ),
    ]);
    const stemGeo = buildTaperedStem(curve, st.radius, 15, 9);
    trunkParts.push({
      geo: stemGeo,
      colorHex: si === 0 ? 0xeae0d3 : 0xe2d5c4,
      windData: [0, 0, si * 0.6, 0],
    });

    // Fibrous dry petiole skirt collar beneath crown
    const skirtGeo = new THREE.ConeGeometry(st.radius * 2.1, 0.85, 10, 1, true);
    skirtGeo.translate(st.leanX, crownY - 0.36, st.leanZ);
    trunkParts.push({
      geo: skirtGeo,
      colorHex: 0x8a6d48,
      windData: [crownY, 0, si * 0.6, 0],
    });

    // Tight coconut cluster
    for (let n = 0; n < st.nuts; n++) {
      const ang = (n / st.nuts) * Math.PI * 2 + (rng() - 0.5) * 0.22;
      const tier = n % 2;
      const rOff = 0.2 + tier * 0.09 + rng() * 0.04;
      const nGeo = new THREE.SphereGeometry(0.155 + rng() * 0.025, 7, 6);
      nGeo.scale(0.86, 1.18, 0.86);
      nGeo.rotateZ((rng() - 0.5) * 0.34);
      nGeo.translate(
        st.leanX + Math.cos(ang) * rOff,
        crownY - 0.18 - tier * 0.19,
        st.leanZ + Math.sin(ang) * rOff,
      );
      nutParts.push({
        geo: nGeo,
        colorHex: nutPalette[(n + si) % nutPalette.length],
        windData: [crownY, 0.7 + tier * 0.3, ang, 0],
      });
    }

    // Lush 3-tier arching fronds swept slightly seaward along +X
    const lowerCount = Math.round(st.fronds * 0.42);
    const midCount = Math.round(st.fronds * 0.36);
    const topCount = Math.max(3, st.fronds - lowerCount - midCount);

    const addTier = (
      count: number,
      lenBase: number,
      wBase: number,
      pitchBase: number,
      pitchSpread: number,
      yawOff: number,
      tints: number[],
    ) => {
      for (let i = 0; i < count; i++) {
        const yaw = (i / count) * Math.PI * 2 + yawOff + (rng() - 0.5) * 0.2;
        const pitch = pitchBase + rng() * pitchSpread;
        const roll = (rng() - 0.5) * 0.24;
        const len = lenBase * (0.9 + rng() * 0.18);
        const wid = wBase * (0.9 + rng() * 0.15);
        const fGeo = buildCurvedCoconutFrond(len, wid, crownY, yaw + si * 1.1 + i * 0.4);
        fGeo.rotateX(pitch);
        fGeo.rotateZ(roll);
        fGeo.rotateY(yaw);
        fGeo.translate(st.leanX, crownY, st.leanZ);
        frondParts.push({
          geo: fGeo,
          colorHex: tints[(i + si) % tints.length],
        });
      }
    };

    const sRatio = st.h / 10.2;
    addTier(lowerCount, 4.75 * sRatio, 2.08 * sRatio, 0.78, 0.28, 0.0, [0xc4df9c, 0xd4e898, 0xbcd8a0]);
    addTier(midCount, 4.35 * sRatio, 1.94 * sRatio, 0.42, 0.22, 0.25, [0xdff5c4, 0xcbedb8, 0xe9f6c6]);
    addTier(topCount, 3.4 * sRatio, 1.58 * sRatio, 0.12, 0.16, 0.52, [0xecf8c0, 0xf2fca4]);
  }

  const trunkGeo = mergeWindParts(trunkParts);
  const nutGeo = mergeWindParts(nutParts);
  const frondGeo = mergeWindParts(frondParts);
  for (const p of trunkParts) p.geo.dispose();
  for (const p of nutParts) p.geo.dispose();
  for (const p of frondParts) p.geo.dispose();
  return { trunkGeo, nutGeo, frondGeo };
}

function createBeachPalmMaterials(textures: ProceduralTextures) {
  // Shared exact trunk/crown sway expression so fronds & coconuts stay locked to curving trunks
  const swaySnippet = (varPrefix: string, hExpr: string) => /* glsl */ `
  vec3 ${varPrefix}Orig = vec3( modelMatrix[3].xyz );
  mat3 ${varPrefix}M3 = mat3( modelMatrix );
  #ifdef USE_INSTANCING
    ${varPrefix}Orig = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
    ${varPrefix}M3 = ${varPrefix}M3 * mat3( instanceMatrix );
  #endif
  vec3 ${varPrefix}Dir3 = vec3( uWindDir.x, 0.0, uWindDir.y );
  vec3 ${varPrefix}LDir = vec3( dot( ${varPrefix}M3[0], ${varPrefix}Dir3 ), 0.0, dot( ${varPrefix}M3[2], ${varPrefix}Dir3 ) );
  float ${varPrefix}Len = length( ${varPrefix}LDir );
  vec2 ${varPrefix}Wind = ${varPrefix}Len > 1e-4 ? ( ${varPrefix}LDir.xz / ${varPrefix}Len ) : uWindDir;

  float ${varPrefix}H = clamp( ${hExpr} * 0.095, 0.0, 1.35 );
  // Traveling rolling sea-breeze gust sweeping visibly along the coastline!
  float ${varPrefix}CoastWave = 0.72 + 0.34 * sin( uTime * 1.15 - ${varPrefix}Orig.z * 0.035 - ${varPrefix}Orig.x * 0.045 );
  float ${varPrefix}Phase = ${varPrefix}Orig.x * 0.17 + ${varPrefix}Orig.z * 0.12;
  float ${varPrefix}Gust = sin( uTime * 1.35 + ${varPrefix}Phase ) * 0.62 + cos( uTime * 0.72 + ${varPrefix}Phase * 0.8 ) * 0.38;
  float ${varPrefix}Disp = ( 0.34 + 0.44 * ${varPrefix}Gust ) * uWindStrength * ${varPrefix}CoastWave * ( ${varPrefix}H * ${varPrefix}H );
  transformed.x += ${varPrefix}Wind.x * ${varPrefix}Disp;
  transformed.z += ${varPrefix}Wind.y * ${varPrefix}Disp;
  transformed.y -= abs( ${varPrefix}Disp ) * 0.11 * ${varPrefix}H;`;

  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.palmBarkMap,
    roughness: 0.91,
    metalness: 0.02,
    vertexColors: true,
  });
  trunkMat.customProgramCacheKey = () => 'gtxr_beach_palm_trunk_v1';
  trunkMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = palmWindUniforms.uTime;
    shader.uniforms.uWindStrength = palmWindUniforms.uWindStrength;
    shader.uniforms.uWindDir = palmWindUniforms.uWindDir;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform float uWindStrength;\nuniform vec2 uWindDir;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{\n${swaySnippet('_bt', 'max(0.0, transformed.y)')}\n}`);
  };

  const nutMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
    vertexColors: true,
  });
  nutMat.customProgramCacheKey = () => 'gtxr_beach_palm_nut_v1';
  nutMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = palmWindUniforms.uTime;
    shader.uniforms.uWindStrength = palmWindUniforms.uWindStrength;
    shader.uniforms.uWindDir = palmWindUniforms.uWindDir;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform float uWindStrength;\nuniform vec2 uWindDir;\nattribute vec4 aWindData;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
${swaySnippet('_bn', 'aWindData.x')}
  float _bnPend = sin( uTime * 2.4 + _bnPhase + aWindData.z ) * 0.055 * uWindStrength * aWindData.y;
  transformed.x += _bnPend;
}`,
      );
  };

  const leafMat = new THREE.MeshStandardMaterial({
    map: textures.palmFrondMap,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.56,
    metalness: 0.04,
    vertexColors: true,
  });
  leafMat.customProgramCacheKey = () => 'gtxr_beach_palm_frond_v1';
  leafMat.onBeforeCompile = (shader) => {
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
varying vec3 vBpWorldPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
${swaySnippet('_bf', 'aWindData.x')}
  float _ft = aWindData.y;
  float _fBend = pow( _ft, 1.32 );
  float _fPhase = _bfPhase + aWindData.z;
  float _whipH = sin( uTime * 2.1 + _fPhase - _ft * 2.4 ) * 0.65 + sin( uTime * 3.45 + _fPhase * 1.5 ) * 0.35;
  float _whipV = cos( uTime * 2.25 + _fPhase - _ft * 2.0 ) * 0.64 + sin( uTime * 4.1 + _fPhase ) * 0.28;
  transformed.x += _bfWind.x * ( 0.32 + _whipH * 0.68 ) * uWindStrength * _bfCoastWave * _fBend;
  transformed.z += _bfWind.y * ( 0.32 + _whipH * 0.68 ) * uWindStrength * _bfCoastWave * _fBend;
  transformed.y += _whipV * 0.42 * uWindStrength * _bfCoastWave * _fBend - 0.12 * uWindStrength * _fBend;
  // Crisp coastal breeze leaflet flutter
  float _flutter = sin( uTime * 6.8 + _bfPhase * 2.0 + aWindData.z * 2.7 + _ft * 12.0 );
  transformed.y += _flutter * 0.115 * uWindStrength * aWindData.w * ( 0.25 + 0.75 * _ft );
  vBpWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  #ifdef USE_INSTANCING
    vBpWorldPos = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
  #endif
}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uSunDir;
uniform vec3 uSunColor;
varying vec3 vBpWorldPos;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
  vec3 _bpV = normalize( cameraPosition - vBpWorldPos );
  float _bpBack = pow( clamp( dot( -_bpV, normalize( uSunDir ) ), 0.0, 1.0 ), 2.1 );
  outgoingLight += diffuseColor.rgb * ( vec3( 0.20, 0.30, 0.09 ) * 0.34 + uSunColor * _bpBack * 0.64 );
}
#include <opaque_fragment>`,
      );
  };

  return { trunkMat, nutMat, leafMat };
}

/** Builds a sculpted Washingtonia-style coastal fan palm with fibrous petiole collar & pleated star fronds. */
function buildFanPalmGeos(rng: () => number) {
  const h = 7.4;
  const crownY = h - 0.1;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.3, 0),
    new THREE.Vector3(0.22, h * 0.35, 0.12),
    new THREE.Vector3(0.55, h * 0.72, 0.26),
    new THREE.Vector3(0.85, h, 0.38),
  ]);
  const trunk = buildTaperedStem(curve, 0.28, 12, 8);
  const skirtParts: Array<{ geo: THREE.BufferGeometry; colorHex: number; windData: [number, number, number, number] }> = [
    { geo: trunk, colorHex: 0xdccbb4, windData: [0, 0, 0, 0] },
  ];
  // Layered dry golden-brown shaggy petticoat boots beneath green crown
  for (let s = 0; s < 3; s++) {
    const boot = new THREE.ConeGeometry(0.68 - s * 0.07, 1.15, 9, 1, true);
    boot.translate(0.75 + s * 0.04, crownY - 0.65 - s * 0.42, 0.34);
    skirtParts.push({
      geo: boot,
      colorHex: s === 0 ? 0x9b7a4f : 0x81623d,
      windData: [crownY - s * 0.4, 0, s, 0],
    });
  }
  const frondParts: Array<{ geo: THREE.BufferGeometry; colorHex: number }> = [];
  const fanCount = 15;
  const fanColors = [0xcae8aa, 0xdcf4c2, 0xbfdcae, 0xe8f7be];
  for (let i = 0; i < fanCount; i++) {
    const tier = i % 3;
    const yaw = (i / fanCount) * Math.PI * 2 + tier * 0.21;
    const pitch = tier === 0 ? 0.88 : tier === 1 ? 0.56 : 0.26;
    const bladeSize = tier === 0 ? 2.45 : tier === 1 ? 2.25 : 1.95;
    const stemLen = tier === 0 ? 1.15 : tier === 1 ? 1.05 : 0.92;
    const finalPitch = pitch + (rng() - 0.5) * 0.14;

    const blade = new THREE.PlaneGeometry(bladeSize, bladeSize, 3, 3);
    // Dish the fan subtly like a real cup-shaped palm fan
    const bPos = blade.attributes.position;
    const wArr = new Float32Array(bPos.count * 4);
    for (let k = 0; k < bPos.count; k++) {
      const bx = bPos.getX(k);
      const by = bPos.getY(k);
      const dist = Math.hypot(bx, by + bladeSize * 0.32) / bladeSize;
      bPos.setZ(k, -dist * dist * 0.42);
      wArr[k * 4] = crownY;
      wArr[k * 4 + 1] = THREE.MathUtils.clamp((by + bladeSize * 0.5) / bladeSize, 0.25, 1.0);
      wArr[k * 4 + 2] = yaw + i * 0.5;
      wArr[k * 4 + 3] = Math.min(1, Math.abs(bx) / (bladeSize * 0.5));
    }
    bPos.needsUpdate = true;
    blade.setAttribute('aWindData', new THREE.BufferAttribute(wArr, 4));
    blade.translate(0, bladeSize * 0.36 + stemLen * 0.65, 0);
    blade.rotateX(finalPitch);
    blade.rotateY(yaw);
    blade.translate(0.85, crownY, 0.38);
    blade.computeVertexNormals();
    frondParts.push({ geo: blade, colorHex: fanColors[(i + tier) % fanColors.length] });

    // Opaque green petiole stalk bridging crown -> fan collar (kept on solid trunkGeo to avoid alphaTest clipping)
    const petiole = new THREE.CylinderGeometry(0.032, 0.068, stemLen, 5, 1);
    petiole.translate(0, stemLen * 0.45, 0);
    petiole.rotateX(finalPitch);
    petiole.rotateY(yaw);
    petiole.translate(0.85, crownY, 0.38);
    petiole.computeVertexNormals();
    skirtParts.push({ geo: petiole, colorHex: 0x6b8c42, windData: [crownY, 0, yaw, 0] });
  }
  const trunkGeo = mergeWindParts(skirtParts);
  for (const p of skirtParts) p.geo.dispose();
  const frondGeo = mergeWindParts(frondParts);
  for (const p of frondParts) p.geo.dispose();

  return { trunkGeo, frondGeo };
}

/** Builds a low, broad, glossy tropical Sea-Grape coastal bush with bronze-tipped new growth. */
function buildSeaGrapeGeo(): THREE.BufferGeometry {
  const parts: Array<{ geo: THREE.BufferGeometry; colorHex?: number }> = [];
  const leafCount = 26;
  const tmpC = new THREE.Color();
  const baseGreen = new THREE.Color(0x1f6b36);
  const midGreen = new THREE.Color(0x368f42);
  const bronzeTip = new THREE.Color(0x8a5e32);

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  // Woody interior cluster base mounds
  const mounds: Array<[number, number, number, number, number]> = [
    [0, 0.36, 0, 0.72, 0.46],
    [0.44, 0.28, 0.28, 0.48, 0.36],
    [-0.42, 0.3, -0.26, 0.5, 0.38],
  ];
  for (const [mx, my, mz, mr, mh] of mounds) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const ni = g.index ? g.toNonIndexed() : g;
    const p = ni.attributes.position;
    const n = ni.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i) * mr + mx;
      const vy = Math.max(-0.08, p.getY(i) * mh + my);
      const vz = p.getZ(i) * mr + mz;
      positions.push(vx, vy, vz);
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      const ao = THREE.MathUtils.clamp(0.45 + vy * 0.75, 0.4, 1.0);
      tmpC.copy(baseGreen).lerp(midGreen, ao * 0.72);
      colors.push(tmpC.r, tmpC.g, tmpC.b);
    }
    if (ni !== g) ni.dispose();
    g.dispose();
  }

  // Broad rounded leathery sea-grape plates fanning outward over the mound
  for (let i = 0; i < leafCount; i++) {
    const tier = i % 3;
    const ang = (i / leafCount) * Math.PI * 2 + tier * 0.35;
    const r = 0.36 + tier * 0.24 + (i % 2) * 0.08;
    const y = 0.24 + (2 - tier) * 0.22 + (i % 3) * 0.04;
    const plate = new THREE.CircleGeometry(0.27 + (tier === 1 ? 0.06 : 0), 7);
    plate.rotateX(-Math.PI * 0.46 + tier * 0.26);
    plate.rotateY(ang);
    plate.translate(Math.cos(ang) * r, y, Math.sin(ang) * r);
    plate.computeVertexNormals();
    const ni = plate.index ? plate.toNonIndexed() : plate;
    const p = ni.attributes.position;
    const n = ni.attributes.normal;
    const isBronze = i % 5 === 0;
    tmpC.copy(isBronze ? bronzeTip : tier === 0 ? midGreen : baseGreen).offsetHSL(0, 0, (i % 4) * 0.03 - 0.04);
    for (let k = 0; k < p.count; k++) {
      positions.push(p.getX(k), p.getY(k), p.getZ(k));
      normals.push(n.getX(k), n.getY(k), n.getZ(k));
      colors.push(tmpC.r, tmpC.g, tmpC.b);
    }
    if (ni !== plate) ni.dispose();
    plate.dispose();
  }
  parts.length = 0;

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  out.computeBoundingSphere();
  return out;
}

/** Builds a tall tropical Bird-of-Paradise / Heliconia clump with upright paddle leaves & fiery orange blooms. */
function buildBirdOfParadiseGeos() {
  const leafPos: number[] = [];
  const leafCol: number[] = [];
  const flowerPos: number[] = [];
  const flowerCol: number[] = [];
  const baseC = new THREE.Color(0x165e2d);
  const tipC = new THREE.Color(0x47b849);
  const stemC = new THREE.Color(0x3a853c);
  const orangeC = new THREE.Color(0xff6b1a);
  const goldC = new THREE.Color(0xffbf24);
  const indigoC = new THREE.Color(0x2856d6);

  const pushTri = (arrP: number[], arrC: number[], a: number[], b: number[], c: number[], ca: THREE.Color, cb: THREE.Color, cc: THREE.Color) => {
    arrP.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    arrC.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };

  // 9 stiff arching paddle leaves arranged in a lush tropical fan
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + (i % 2) * 0.22;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const px = -dz;
    const pz = dx;
    const len = 0.95 + (i % 3) * 0.22;
    const h = 1.15 + (i % 3) * 0.26;
    const w = 0.24;

    const p0 = [dx * 0.04, 0.02, dz * 0.04];
    const p1L = [dx * (len * 0.44) - px * w, h * 0.72, dz * (len * 0.44) - pz * w];
    const p1C = [dx * (len * 0.46), h * 0.78, dz * (len * 0.46)];
    const p1R = [dx * (len * 0.44) + px * w, h * 0.72, dz * (len * 0.44) + pz * w];
    const tip = [dx * len, h * 0.98, dz * len];

    pushTri(leafPos, leafCol, p0, p1L, p1C, baseC, baseC, tipC);
    pushTri(leafPos, leafCol, p0, p1C, p1R, baseC, tipC, baseC);
    pushTri(leafPos, leafCol, p1L, tip, p1C, baseC, tipC, tipC);
    pushTri(leafPos, leafCol, p1C, tip, p1R, tipC, tipC, baseC);
  }

  // 3 fiery spiky Bird-of-Paradise flower heads rising above the paddle leaves
  for (let b = 0; b < 3; b++) {
    const ang = b * 2.1 + 0.4;
    const ox = Math.cos(ang) * 0.18;
    const oz = Math.sin(ang) * 0.18;
    const h = 1.38 + b * 0.14;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const px = -dz;
    const pz = dx;

    // Slender green stalk triangle
    pushTri(flowerPos, flowerCol, [ox - px * 0.025, 0.12, oz - pz * 0.025], [ox + px * 0.025, 0.12, oz + pz * 0.025], [ox + dx * 0.12, h, oz + dz * 0.12], stemC, stemC, stemC);
    // Boat-shaped orange-gold floral spathe & upward crest spikes
    const head = [ox + dx * 0.12, h, oz + dz * 0.12];
    const beak = [ox + dx * 0.48, h + 0.06, oz + dz * 0.48];
    pushTri(flowerPos, flowerCol, head, [head[0] + dx * 0.16, h + 0.28, head[2] + dz * 0.16], beak, orangeC, goldC, orangeC);
    pushTri(flowerPos, flowerCol, [head[0] + dx * 0.08, h + 0.04, head[2] + dz * 0.08], [head[0] + dx * 0.28, h + 0.34, head[2] + dz * 0.28], beak, orangeC, goldC, indigoC);
    pushTri(flowerPos, flowerCol, [head[0] + dx * 0.18, h + 0.05, head[2] + dz * 0.18], [head[0] + dx * 0.38, h + 0.26, head[2] + dz * 0.38], [beak[0] + px * 0.06, beak[1] + 0.12, beak[2] + pz * 0.06], indigoC, orangeC, indigoC);
  }

  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(leafPos, 3));
  leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(leafCol, 3));
  leafGeo.computeVertexNormals();

  const flowerGeo = new THREE.BufferGeometry();
  flowerGeo.setAttribute('position', new THREE.Float32BufferAttribute(flowerPos, 3));
  flowerGeo.setAttribute('color', new THREE.Float32BufferAttribute(flowerCol, 3));
  flowerGeo.computeVertexNormals();

  return { leafGeo, flowerGeo };
}

/** Builds a wide sculpted sand dune berm that sinks cleanly below y=0 with no floating edges. */
function buildSandDuneGeo(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(2.0, 2.0, 10, 10);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r2 = x * x + z * z;
    // Smooth cosine bell mound tapering neatly underneath y = 0 at perimeter
    const bump = Math.max(0, 1 - r2);
    const ridge = 1 + 0.12 * Math.sin(z * 3.1 + x * 1.4);
    const h = Math.pow(bump, 1.55) * ridge - 0.12 * (1 - bump);
    pos.setY(i, h);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sun-bleached weathered coastal driftwood branch assembly. */
function buildDriftwoodGeo(): THREE.BufferGeometry {
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.45, -0.05, 0.18),
    new THREE.Vector3(-0.55, 0.24, -0.08),
    new THREE.Vector3(0.45, 0.22, 0.12),
    new THREE.Vector3(1.55, 0.04, -0.14),
  ]);
  const forkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.1, 0.18, 0.05),
    new THREE.Vector3(0.55, 0.34, 0.48),
    new THREE.Vector3(0.95, 0.14, 0.72),
  ]);
  const g1 = new THREE.TubeGeometry(mainCurve, 10, 0.14, 6, false);
  const g2 = new THREE.TubeGeometry(forkCurve, 6, 0.075, 5, false);
  const merged = mergeWindParts([
    { geo: g1, colorHex: 0xc2b6a4 },
    { geo: g2, colorHex: 0xafa390 },
  ]);
  g1.dispose();
  g2.dispose();
  return merged;
}

/** Builds an irregular porous coastal limestone / coral boulder resting firmly in sand. */
function buildCoastalRockGeo(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const wobble = 0.86 + 0.2 * Math.sin(x * 3.8 + z * 2.9) * Math.cos(y * 3.2);
    pos.setXYZ(i, x * 1.18 * wobble, Math.max(-0.22, y * 0.62 * wobble + 0.24), z * 0.96 * wobble);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Builds a small grounded cluster of fallen coconuts + dried curved frond for palm base realism. */
function buildFallenPalmLitterGeo(): THREE.BufferGeometry {
  const n1 = new THREE.SphereGeometry(0.135, 6, 5);
  n1.scale(0.9, 1.12, 0.9);
  n1.rotateZ(1.1);
  n1.translate(0.55, 0.09, 0.34);

  const n2 = new THREE.SphereGeometry(0.12, 6, 5);
  n2.scale(0.88, 1.14, 0.88);
  n2.rotateX(1.25);
  n2.translate(0.76, 0.08, 0.16);

  const n3 = new THREE.SphereGeometry(0.115, 6, 5);
  n3.translate(-0.58, 0.08, 0.42);

  const frond = new THREE.PlaneGeometry(0.46, 1.95, 2, 5);
  const fp = frond.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const fy = fp.getY(i);
    const fx = fp.getX(i);
    fp.setZ(i, Math.abs(fx) * 0.18 + Math.pow(fy * 0.55, 2) * 0.14);
  }
  frond.rotateX(-Math.PI / 2);
  frond.rotateY(0.55);
  frond.translate(0.1, 0.06, -0.78);
  frond.computeVertexNormals();

  const merged = mergeWindParts([
    { geo: n1, colorHex: 0x6b4b22 },
    { geo: n2, colorHex: 0x768534 },
    { geo: n3, colorHex: 0x5c3e1b },
    { geo: frond, colorHex: 0xa48952 },
  ]);
  n1.dispose();
  n2.dispose();
  n3.dispose();
  frond.dispose();
  return merged;
}

/**
 * Populates the entire 2,288m city beachfront with wind-swaying ocean-leaning coconut palms,
 * pleated coastal fan palms, rolling sand dunes, glossy sea-grape shrubs, Bird-of-Paradise
 * flower clumps, coastal driftwood, limestone outcrops, and fallen grove litter — all in
 * compact GPU-instanced draw calls synced to live weather wind gusts.
 */
export function buildCoastalBeachFoliage(
  textures: ProceduralTextures,
  beachStartX: number,
  pierZ: number,
  rng: () => number,
): BeachFoliageResult {
  const group = new THREE.Group();
  const extraPalmPositions: Array<{ x: number; y: number; z: number; scale: number }> = [];

  const isClearOfStructures = (x: number, z: number, pad = 0): boolean => {
    if (Math.abs(z - pierZ) < 15.5 + pad) return false;
    if (Math.abs(z - 364) < 13.5 + pad) return false;
    if (Math.abs(z + 364) < 13.5 + pad) return false;
    // Lifeguard towers at x = beachStartX + 38, z every 92m (-1110..1110)
    if (Math.abs(x - (beachStartX + 38)) < 5.0 + pad) {
      const mod92 = Math.abs((((z + 1110) % 92) + 92) % 92);
      if (mod92 < 5.5 + pad || mod92 > 86.5 - pad) return false;
    }
    // Shaded cabanas at x = beachStartX + 16.5, z every 130m (-1080..1080)
    if (Math.abs(x - (beachStartX + 16.5)) < 4.5 + pad) {
      const mod130 = Math.abs((((z + 1080) % 130) + 130) % 130);
      if (mod130 < 5.0 + pad || mod130 > 125.0 - pad) return false;
    }
    return true;
  };

  // Pre-allocated math helpers
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _c = new THREE.Color();

  // 1) Sculpted rolling coastal sand dune berms along upper & mid beach
  const dunes: DuneMound[] = [];
  for (let z = -1100; z <= 1100; z += 44) {
    const dz = z + (rng() - 0.5) * 18;
    const dx = beachStartX + 14.5 + rng() * 14.5;
    if (!isClearOfStructures(dx, dz, 3.0)) continue;
    dunes.push({
      x: dx,
      z: dz,
      rx: 6.5 + rng() * 4.5,
      rz: 11.0 + rng() * 9.5,
      h: 0.72 + rng() * 0.62,
    });
  }
  const duneHeightAt = (x: number, z: number): number => {
    let best = 0.02;
    for (let i = 0; i < dunes.length; i++) {
      const d = dunes[i];
      const nx = (x - d.x) / d.rx;
      if (nx * nx >= 1) continue;
      const nz = (z - d.z) / d.rz;
      const r2 = nx * nx + nz * nz;
      if (r2 >= 1) continue;
      const bump = 1 - r2;
      const h = 0.02 + Math.pow(bump, 1.55) * d.h;
      if (h > best) best = h;
    }
    return best;
  };

  if (dunes.length) {
    const duneGeo = buildSandDuneGeo();
    const duneMat = new THREE.MeshStandardMaterial({
      map: textures.sandMap,
      color: 0xe6cfa4,
      roughness: 0.94,
      metalness: 0.0,
    });
    const duneInst = new THREE.InstancedMesh(duneGeo, duneMat, dunes.length);
    dunes.forEach((d, i) => {
      _p.set(d.x, 0.02, d.z);
      _q.setFromAxisAngle(_yAxis, (rng() - 0.5) * 0.25);
      _s.set(d.rx, d.h, d.rz);
      _m.compose(_p, _q, _s);
      duneInst.setMatrixAt(i, _m);
    });
    duneInst.receiveShadow = true;
    duneInst.castShadow = false;
    duneInst.computeBoundingSphere();
    duneInst.frustumCulled = true;
    duneInst.matrixAutoUpdate = false;
    group.add(duneInst);
  }
  const detailGroup = new THREE.Group();
  detailGroup.matrixAutoUpdate = false;
  group.add(detailGroup);

  // 2) Dramatic wind-swept ocean-leaning beach coconut palms (3 custom silhouettes, 9 draw calls)
  const palmMats = createBeachPalmMaterials(textures);
  const leaningVariants = [
    buildLeaningPalmVariant([{ h: 10.6, leanX: 3.1, leanZ: 0.85, radius: 0.25, fronds: 21, nuts: 9 }], rng),
    buildLeaningPalmVariant([{ h: 11.4, leanX: 4.3, leanZ: -1.1, radius: 0.24, fronds: 22, nuts: 10 }], rng),
    buildLeaningPalmVariant(
      [
        { h: 10.8, leanX: 2.9, leanZ: 0.95, radius: 0.24, fronds: 18, nuts: 8 },
        { h: 7.4, leanX: 1.9, leanZ: -1.65, radius: 0.2, fronds: 14, nuts: 5 },
      ],
      rng,
    ),
  ];

  const leaningBuckets: Array<Array<{ x: number; y: number; z: number; yaw: number; scale: number }>> = [[], [], []];
  const litterSpots: Array<{ x: number; y: number; z: number; yaw: number; scale: number }> = [];

  // Oceanfront shoreline grove stretching right out toward the surf (x = +38 .. +58)
  for (let z = -1120; z <= 1120; z += 17) {
    const pz = z + (rng() - 0.5) * 7.5;
    const px = beachStartX + 41.5 + rng() * 14.5;
    if (!isClearOfStructures(px, pz, 0.8)) continue;
    const vIdx = Math.floor(rng() * 3);
    const py = duneHeightAt(px, pz);
    const sc = 0.86 + rng() * 0.36;
    // Slight yaw around 0 so trunks mostly lean gracefully seaward (+X) with natural spread
    const yaw = (rng() - 0.5) * 0.95;
    leaningBuckets[vIdx].push({ x: px, y: py, z: pz, yaw, scale: sc });
    extraPalmPositions.push({ x: px, y: py, z: pz, scale: sc });
    if (rng() > 0.3) {
      litterSpots.push({ x: px, y: py, z: pz, yaw: rng() * Math.PI * 2, scale: 0.85 + rng() * 0.4 });
    }
    // Companion lower leaning palm nearby for layered tropical skyline
    if (rng() > 0.48) {
      const cx = Math.min(beachStartX + 58.5, px + (rng() - 0.25) * 5.2);
      const cz = pz + (rng() - 0.5) * 5.8;
      if (isClearOfStructures(cx, cz, 0.5)) {
        const cv = (vIdx + 1) % 3;
        const csc = 0.62 + rng() * 0.26;
        const cy = duneHeightAt(cx, cz);
        leaningBuckets[cv].push({ x: cx, y: cy, z: cz, yaw: (rng() - 0.5) * 1.15, scale: csc });
        extraPalmPositions.push({ x: cx, y: cy, z: cz, scale: csc });
      }
    }
  }

  // Iconic dramatic framing palm pairs flanking Ocean Pier, South Marina & North Jetty
  const vistaCenters = [pierZ, 364, -364];
  for (const vz of vistaCenters) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const px = beachStartX + 20 + k * 21;
        const pz = vz + side * (16.5 + k * 3.5);
        const py = duneHeightAt(px, pz);
        const sc = 1.05 + k * 0.12;
        const vIdx = k === 0 ? 2 : 1;
        leaningBuckets[vIdx].push({ x: px, y: py, z: pz, yaw: side * -0.45, scale: sc });
        extraPalmPositions.push({ x: px, y: py, z: pz, scale: sc });
        litterSpots.push({ x: px, y: py, z: pz, yaw: rng() * Math.PI * 2, scale: 1.05 });
      }
    }
  }

  for (let v = 0; v < 3; v++) {
    const list = leaningBuckets[v];
    if (!list.length) continue;
    const geos = leaningVariants[v];
    const tInst = new THREE.InstancedMesh(geos.trunkGeo, palmMats.trunkMat, list.length);
    const nInst = new THREE.InstancedMesh(geos.nutGeo, palmMats.nutMat, list.length);
    const fInst = new THREE.InstancedMesh(geos.frondGeo, palmMats.leafMat, list.length);
    tInst.castShadow = false;
    tInst.receiveShadow = true;
    nInst.castShadow = false;
    nInst.receiveShadow = false;
    fInst.castShadow = false;
    fInst.receiveShadow = true;

    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      _p.set(p.x, p.y, p.z);
      _q.setFromAxisAngle(_yAxis, p.yaw);
      _s.setScalar(p.scale);
      _m.compose(_p, _q, _s);
      tInst.setMatrixAt(i, _m);
      nInst.setMatrixAt(i, _m);
      fInst.setMatrixAt(i, _m);
      const hShift = ((Math.sin(p.x * 0.9 + p.z * 0.7) * 0.5 + 0.5) - 0.5) * 0.04;
      const lShift = ((Math.cos(p.z * 1.1 - p.x * 0.5) * 0.5 + 0.5) - 0.5) * 0.16;
      _c.setHSL(0.29 + hShift, 0.24, 0.92 + lShift);
      fInst.setColorAt(i, _c);
    }
    tInst.instanceMatrix.needsUpdate = true;
    nInst.instanceMatrix.needsUpdate = true;
    fInst.instanceMatrix.needsUpdate = true;
    if (fInst.instanceColor) fInst.instanceColor.needsUpdate = true;
    tInst.computeBoundingSphere();
    nInst.computeBoundingSphere();
    fInst.computeBoundingSphere();
    tInst.frustumCulled = true;
    nInst.frustumCulled = true;
    fInst.frustumCulled = true;
    tInst.matrixAutoUpdate = false;
    nInst.matrixAutoUpdate = false;
    fInst.matrixAutoUpdate = false;
    group.add(tInst, nInst, fInst);
  }

  // 3) Pleated coastal Washingtonia fan palms clustered in boardwalk & dune oases
  const fanTex = createFanPalmFrondTexture();
  const fanLeafMat = palmMats.leafMat.clone();
  fanLeafMat.map = fanTex;
  fanLeafMat.customProgramCacheKey = () => 'gtxr_fan_palm_frond_v1';
  fanLeafMat.onBeforeCompile = palmMats.leafMat.onBeforeCompile;

  const fanGeos = buildFanPalmGeos(rng);
  const fanSpots: Array<{ x: number; y: number; z: number; yaw: number; scale: number }> = [];
  for (let z = -1090; z <= 1090; z += 34) {
    const px = beachStartX + 12.2 + rng() * 17.5;
    const pz = z + (rng() - 0.5) * 14.0;
    if (!isClearOfStructures(px, pz, 0.8)) continue;
    fanSpots.push({ x: px, y: duneHeightAt(px, pz), z: pz, yaw: rng() * Math.PI * 2, scale: 0.82 + rng() * 0.42 });
    if (rng() > 0.55) {
      const px2 = px + (rng() - 0.5) * 4.5;
      const pz2 = pz + (rng() - 0.5) * 5.2;
      if (isClearOfStructures(px2, pz2, 0.5)) {
        fanSpots.push({ x: px2, y: duneHeightAt(px2, pz2), z: pz2, yaw: rng() * Math.PI * 2, scale: 0.58 + rng() * 0.28 });
      }
    }
  }
  if (fanSpots.length) {
    const ftInst = new THREE.InstancedMesh(fanGeos.trunkGeo, palmMats.trunkMat, fanSpots.length);
    const ffInst = new THREE.InstancedMesh(fanGeos.frondGeo, fanLeafMat, fanSpots.length);
    ftInst.castShadow = false;
    ftInst.receiveShadow = true;
    ffInst.castShadow = false;
    ffInst.receiveShadow = true;
    fanSpots.forEach((sp, i) => {
      _p.set(sp.x, sp.y, sp.z);
      _q.setFromAxisAngle(_yAxis, sp.yaw);
      _s.setScalar(sp.scale);
      _m.compose(_p, _q, _s);
      ftInst.setMatrixAt(i, _m);
      ffInst.setMatrixAt(i, _m);
      _c.setHSL(0.28 + (rng() - 0.5) * 0.04, 0.18, 0.92 + (rng() - 0.5) * 0.12);
      ffInst.setColorAt(i, _c);
    });
    if (ffInst.instanceColor) ffInst.instanceColor.needsUpdate = true;
    ftInst.computeBoundingSphere();
    ffInst.computeBoundingSphere();
    ftInst.frustumCulled = true;
    ffInst.frustumCulled = true;
    ftInst.matrixAutoUpdate = false;
    ffInst.matrixAutoUpdate = false;
    group.add(ftInst, ffInst);
  }

  // 4) Glossy coastal Sea-Grape shrubs hugging dunes, boardwalk edges & outer palm bases
  const sgGeo = buildSeaGrapeGeo();
  const sgMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.44,
    metalness: 0.04,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  attachInstancedFoliageWind(sgMat, 0.18, 0.9, 'xb-seagrape-wind-v1', { backlit: true, gustPhaseScale: 0.95 });

  const sgSpots: Array<{ x: number; y: number; z: number; s: number; yaw: number; tint: number }> = [];
  const sgTints = [0xffffff, 0xe8f5e2, 0xd8ebd4, 0xf2f0da];
  for (let i = 0; i < 420; i++) {
    const z = -1120 + rng() * 2240;
    const x = beachStartX + 9.2 + rng() * 44.0;
    if (!isClearOfStructures(x, z, 0.4)) continue;
    sgSpots.push({
      x,
      y: duneHeightAt(x, z) - 0.04,
      z,
      s: 0.85 + rng() * 0.85,
      yaw: rng() * Math.PI * 2,
      tint: sgTints[Math.floor(rng() * sgTints.length)],
    });
  }
  // Extra dense framing clusters along dune crowns
  for (const d of dunes) {
    for (let k = 0; k < 4; k++) {
      const x = d.x + (rng() - 0.5) * d.rx * 1.1;
      const z = d.z + (rng() - 0.5) * d.rz * 1.1;
      if (!isClearOfStructures(x, z, 0.3)) continue;
      sgSpots.push({
        x,
        y: duneHeightAt(x, z) - 0.04,
        z,
        s: 0.95 + rng() * 0.72,
        yaw: rng() * Math.PI * 2,
        tint: sgTints[Math.floor(rng() * sgTints.length)],
      });
    }
  }
  if (sgSpots.length) {
    const sgInst = new THREE.InstancedMesh(sgGeo, sgMat, sgSpots.length);
    sgSpots.forEach((sp, i) => {
      _p.set(sp.x, sp.y, sp.z);
      _q.setFromAxisAngle(_yAxis, sp.yaw);
      _s.set(sp.s, sp.s * (0.85 + rng() * 0.32), sp.s);
      _m.compose(_p, _q, _s);
      sgInst.setMatrixAt(i, _m);
      _c.setHex(sp.tint);
      sgInst.setColorAt(i, _c);
    });
    sgInst.receiveShadow = true;
    sgInst.castShadow = false;
    if (sgInst.instanceColor) sgInst.instanceColor.needsUpdate = true;
    sgInst.computeBoundingSphere();
    sgInst.frustumCulled = true;
    sgInst.matrixAutoUpdate = false;
    detailGroup.add(sgInst);
  }

  // 5) Fiery Bird-of-Paradise / Heliconia tropical clumps tucked beneath palms & near cabanas
  const bop = buildBirdOfParadiseGeos();
  const bopLeafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.46,
    metalness: 0.04,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  attachInstancedFoliageWind(bopLeafMat, 0.28, 1.35, 'xb-bop-leaf-v1', { backlit: true, gustPhaseScale: 1.15 });
  const bopFlowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.02,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  attachInstancedFoliageWind(bopFlowerMat, 0.34, 1.45, 'xb-bop-flower-v1', { gustPhaseScale: 1.25 });

  const bopSpots: Array<{ x: number; y: number; z: number; yaw: number; s: number }> = [];
  for (let i = 0; i < 290; i++) {
    const z = -1110 + rng() * 2220;
    const x = beachStartX + 9.4 + rng() * 34.0;
    if (!isClearOfStructures(x, z, 0.4)) continue;
    bopSpots.push({ x, y: duneHeightAt(x, z) - 0.02, z, yaw: rng() * Math.PI * 2, s: 0.8 + rng() * 0.58 });
  }
  if (bopSpots.length) {
    const blInst = new THREE.InstancedMesh(bop.leafGeo, bopLeafMat, bopSpots.length);
    const bfInst = new THREE.InstancedMesh(bop.flowerGeo, bopFlowerMat, bopSpots.length);
    bopSpots.forEach((sp, i) => {
      _p.set(sp.x, sp.y, sp.z);
      _q.setFromAxisAngle(_yAxis, sp.yaw);
      _s.setScalar(sp.s);
      _m.compose(_p, _q, _s);
      blInst.setMatrixAt(i, _m);
      bfInst.setMatrixAt(i, _m);
    });
    blInst.receiveShadow = true;
    blInst.computeBoundingSphere();
    bfInst.computeBoundingSphere();
    blInst.frustumCulled = true;
    bfInst.frustumCulled = true;
    blInst.matrixAutoUpdate = false;
    bfInst.matrixAutoUpdate = false;
    detailGroup.add(blInst, bfInst);
  }

  // 6) Weathered driftwood logs & porous coral limestone dune rocks (high-roughness contrast)
  const driftGeo = buildDriftwoodGeo();
  const driftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    vertexColors: true,
  });
  const driftSpots: Array<{ x: number; y: number; z: number; yaw: number; s: number }> = [];
  for (let i = 0; i < 65; i++) {
    const z = -1110 + rng() * 2220;
    const x = beachStartX + 12.0 + rng() * 44.0;
    if (!isClearOfStructures(x, z, 0.8)) continue;
    driftSpots.push({ x, y: duneHeightAt(x, z) - 0.03, z, yaw: rng() * Math.PI * 2, s: 0.8 + rng() * 0.85 });
  }
  if (driftSpots.length) {
    const driftInst = new THREE.InstancedMesh(driftGeo, driftMat, driftSpots.length);
    driftSpots.forEach((sp, i) => {
      _p.set(sp.x, sp.y, sp.z);
      _q.setFromAxisAngle(_yAxis, sp.yaw);
      _s.set(sp.s, sp.s * (0.75 + rng() * 0.3), sp.s);
      _m.compose(_p, _q, _s);
      driftInst.setMatrixAt(i, _m);
    });
    driftInst.receiveShadow = true;
    driftInst.castShadow = false;
    driftInst.computeBoundingSphere();
    driftInst.frustumCulled = true;
    driftInst.matrixAutoUpdate = false;
    detailGroup.add(driftInst);
  }

  const rockGeo = buildCoastalRockGeo();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xc8bfa9,
    roughness: 0.92,
    metalness: 0.02,
  });
  const rockSpots: Array<{ x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number }> = [];
  for (let i = 0; i < 95; i++) {
    const z = -1115 + rng() * 2230;
    const x = beachStartX + 10.5 + rng() * 48.0;
    if (!isClearOfStructures(x, z, 0.5)) continue;
    const base = 0.45 + rng() * 0.85;
    rockSpots.push({
      x,
      y: duneHeightAt(x, z) - 0.06,
      z,
      yaw: rng() * Math.PI * 2,
      sx: base * (0.85 + rng() * 0.55),
      sy: base * (0.65 + rng() * 0.45),
      sz: base * (0.85 + rng() * 0.5),
    });
  }
  if (rockSpots.length) {
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
    rockSpots.forEach((sp, i) => {
      _p.set(sp.x, sp.y, sp.z);
      _q.setFromAxisAngle(_yAxis, sp.yaw);
      _s.set(sp.sx, sp.sy, sp.sz);
      _m.compose(_p, _q, _s);
      rockInst.setMatrixAt(i, _m);
      _c.setHSL(0.11 + (rng() - 0.5) * 0.02, 0.16, 0.72 + (rng() - 0.5) * 0.16);
      rockInst.setColorAt(i, _c);
    });
    rockInst.receiveShadow = true;
    rockInst.castShadow = false;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    rockInst.frustumCulled = true;
    rockInst.matrixAutoUpdate = false;
    detailGroup.add(rockInst);
  }

  // 7) Fallen coconuts & sun-dried fronds grounding the bases of leaning beach palm groves
  if (litterSpots.length) {
    const litterGeo = buildFallenPalmLitterGeo();
    const litterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.02,
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    const litInst = new THREE.InstancedMesh(litterGeo, litterMat, litterSpots.length);
    litterSpots.forEach((sp, i) => {
      _p.set(sp.x, sp.y, sp.z);
      _q.setFromAxisAngle(_yAxis, sp.yaw);
      _s.setScalar(sp.scale);
      _m.compose(_p, _q, _s);
      litInst.setMatrixAt(i, _m);
    });
    litInst.receiveShadow = true;
    litInst.computeBoundingSphere();
    litInst.frustumCulled = true;
    litInst.matrixAutoUpdate = false;
    detailGroup.add(litInst);
  }

  const updateLod = (px: number, _pz: number, highDist: number, farDist: number) => {
    const distFromCoast = Math.abs(px - beachStartX);
    group.visible = distFromCoast <= farDist;
    detailGroup.visible = distFromCoast <= highDist;
  };
  // Hidden by default while player is inland downtown
  updateLod(0, 0, 220, 480);

  return { group, extraPalmPositions, updateLod };
}
