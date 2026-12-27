import * as THREE from 'three';

export interface FacadeSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  baseRoughness: number;
  metalness: number;
  emissiveIntensity: number;
}

export interface ProceduralTextures {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRough: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  tireNormal: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  sandNormal: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  palmBarkMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  smokeSprite: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  plateMap: THREE.CanvasTexture;
  storefrontMap: THREE.CanvasTexture;
  storefrontEmissiveMap: THREE.CanvasTexture;
  facades: FacadeSet[];
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finishTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  aniso: number,
  repeatX = 1,
  repeatY = 1,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(16, aniso || 8);
  tex.needsUpdate = true;
  return tex;
}

/** Converts a grayscale height canvas into a linear tangent-space RGB normal map via 3x3 Sobel filter. */
function heightToNormalTex(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  aniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [nc, nCtx] = makeCanvas(w, h);
  const dstImg = nCtx.createImageData(w, h);
  const dst = dstImg.data;
  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(dstImg, 0, 0);
  return finishTex(nc, false, aniso, repeatX, repeatY);
}

// Seeded PRNG so textures look intentionally crafted & consistent
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createAsphaltSet(aniso: number) {
  const S = 1024;
  const rng = mulberry32(42);
  const [ac, aCtx] = makeCanvas(S, S);
  const [bc, bCtx] = makeCanvas(S, S);
  const [rc, rCtx] = makeCanvas(S, S);

  aCtx.fillStyle = '#383d46';
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#e0e0e0'; // realistic matte rough tarmac
  rCtx.fillRect(0, 0, S, S);

  // Broad asphalt aging patches & darker sealed tar repairs
  for (let i = 0; i < 48; i++) {
    const px = rng() * S;
    const py = rng() * S;
    const pw = 60 + rng() * 190;
    const ph = 40 + rng() * 150;
    const dark = rng() > 0.45;
    aCtx.fillStyle = dark ? 'rgba(26,29,36,0.32)' : 'rgba(84,90,100,0.22)';
    aCtx.fillRect(px, py, pw, ph);
    rCtx.fillStyle = dark ? 'rgba(170,170,170,0.28)' : 'rgba(242,242,242,0.22)';
    rCtx.fillRect(px, py, pw, ph);
  }

  // Subtle worn tire-track lanes (real darkening, NOT shiny mirror bands!)
  for (const band of [0.22, 0.34, 0.66, 0.78]) {
    const bx = band * S;
    const g = rCtx.createLinearGradient(bx - 55, 0, bx + 55, 0);
    g.addColorStop(0, 'rgba(220,220,220,0)');
    g.addColorStop(0.5, 'rgba(135,135,135,0.45)');
    g.addColorStop(1, 'rgba(220,220,220,0)');
    rCtx.fillStyle = g;
    rCtx.fillRect(bx - 55, 0, 110, S);

    const ag = aCtx.createLinearGradient(bx - 48, 0, bx + 48, 0);
    ag.addColorStop(0, 'rgba(0,0,0,0)');
    ag.addColorStop(0.5, 'rgba(14,16,20,0.32)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = ag;
    aCtx.fillRect(bx - 48, 0, 96, S);
  }

  // Crisp mineral granite aggregate flecks via direct ImageData write (100x faster startup!)
  const aImg = aCtx.getImageData(0, 0, S, S);
  const bImg = bCtx.getImageData(0, 0, S, S);
  const ad = aImg.data;
  const bd = bImg.data;
  for (let i = 0; i < 110000; i++) {
    const x = Math.floor(rng() * S);
    const y = Math.floor(rng() * S);
    const v = 30 + Math.floor(rng() * 88);
    const bv = 64 + Math.floor(rng() * 140);
    const sz = rng() > 0.78 ? 2 : 1;
    for (let dy = 0; dy < sz; dy++) {
      const py = y + dy;
      if (py >= S) continue;
      for (let dx = 0; dx < sz; dx++) {
        const px = x + dx;
        if (px >= S) continue;
        const idx = (py * S + px) * 4;
        ad[idx] = v;
        ad[idx + 1] = v + 2;
        ad[idx + 2] = v + 6;
        ad[idx + 3] = 255;
        bd[idx] = bv;
        bd[idx + 1] = bv;
        bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Subtle tar crack lines
  aCtx.strokeStyle = 'rgba(14,15,18,0.62)';
  bCtx.strokeStyle = 'rgba(20,20,20,0.7)';
  rCtx.strokeStyle = 'rgba(70,70,70,0.55)';
  for (let c = 0; c < 14; c++) {
    let cx = rng() * S;
    let cy = rng() * S;
    aCtx.lineWidth = 1.2 + rng() * 1.4;
    bCtx.lineWidth = 2;
    rCtx.lineWidth = 3;
    aCtx.beginPath();
    bCtx.beginPath();
    rCtx.beginPath();
    aCtx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    rCtx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (rng() - 0.5) * 44;
      cy += (rng() - 0.5) * 44;
      aCtx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
      rCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
    bCtx.stroke();
    rCtx.stroke();
  }

  return {
    asphaltMap: finishTex(ac, true, aniso, 52, 52),
    asphaltBump: finishTex(bc, false, aniso, 52, 52),
    asphaltNormal: heightToNormalTex(bc, 1.45, aniso, 52, 52),
    asphaltRough: finishTex(rc, false, aniso, 52, 52),
  };
}

function createSidewalkSet(aniso: number) {
  const S = 512;
  const rng = mulberry32(99);
  const [ac, aCtx] = makeCanvas(S, S);
  const [bc, bCtx] = makeCanvas(S, S);

  // Warm grounded granite concrete (never blown-out white!)
  aCtx.fillStyle = '#9a968e';
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, S, S);

  // Subtle tile tone variance
  const tile = 128;
  for (let tx = 0; tx < 4; tx++) {
    for (let ty = 0; ty < 4; ty++) {
      const shift = Math.floor((rng() - 0.5) * 18);
      aCtx.fillStyle = `rgb(${152 + shift},${148 + shift},${140 + shift})`;
      aCtx.fillRect(tx * tile + 2, ty * tile + 2, tile - 4, tile - 4);
      const bShift = Math.floor((rng() - 0.5) * 16);
      bCtx.fillStyle = `rgb(${144 + bShift},${144 + bShift},${144 + bShift})`;
      bCtx.fillRect(tx * tile + 2, ty * tile + 2, tile - 4, tile - 4);
    }
  }

  // Grit noise
  for (let i = 0; i < 16000; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const v = 115 + Math.floor(rng() * 70);
    aCtx.fillStyle = `rgba(${v},${v - 3},${v - 8},0.28)`;
    aCtx.fillRect(x, y, 2, 2);
    const bv = 100 + Math.floor(rng() * 65);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Crisp granite paver bevels (light top-left edge, dark recessed bottom-right edge)
  for (let tx = 0; tx < 4; tx++) {
    for (let ty = 0; ty < 4; ty++) {
      const px = tx * tile;
      const py = ty * tile;
      aCtx.fillStyle = 'rgba(235,230,222,0.22)';
      aCtx.fillRect(px + 3, py + 3, tile - 6, 2);
      aCtx.fillRect(px + 3, py + 3, 2, tile - 6);
      aCtx.fillStyle = 'rgba(28,26,24,0.24)';
      aCtx.fillRect(px + 3, py + tile - 5, tile - 6, 2);
      aCtx.fillRect(px + tile - 5, py + 3, 2, tile - 6);
    }
  }

  // Deep crisp expansion joints
  aCtx.strokeStyle = 'rgba(40,38,34,0.82)';
  aCtx.lineWidth = 4;
  bCtx.strokeStyle = 'rgba(18,18,18,0.94)';
  bCtx.lineWidth = 5;
  for (let p = 0; p <= S; p += tile) {
    aCtx.beginPath(); aCtx.moveTo(p, 0); aCtx.lineTo(p, S); aCtx.stroke();
    aCtx.beginPath(); aCtx.moveTo(0, p); aCtx.lineTo(S, p); aCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, S); bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(S, p); bCtx.stroke();
  }

  // Subtle joint grime
  aCtx.strokeStyle = 'rgba(48,44,38,0.24)';
  aCtx.lineWidth = 14;
  for (let p = 0; p <= S; p += tile) {
    aCtx.beginPath(); aCtx.moveTo(p, 0); aCtx.lineTo(p, S); aCtx.stroke();
    aCtx.beginPath(); aCtx.moveTo(0, p); aCtx.lineTo(S, p); aCtx.stroke();
  }

  return {
    sidewalkMap: finishTex(ac, true, aniso, 6, 6),
    sidewalkBump: finishTex(bc, false, aniso, 6, 6),
    sidewalkNormal: heightToNormalTex(bc, 1.35, aniso, 6, 6),
  };
}

function createFacadeSet(
  aniso: number,
  seed: number,
  wallHex: string,
  trimHex: string,
  spandrelHex: string,
  cols: number,
  rows: number,
  style: 'glass' | 'deco' | 'brick' | 'modern',
): FacadeSet {
  const S = 1024;
  const rng = mulberry32(seed);
  const [ac, aCtx] = makeCanvas(S, S);
  const [bc, bCtx] = makeCanvas(S, S);
  const [rc, rCtx] = makeCanvas(S, S);
  const [mc, mCtx] = makeCanvas(S, S);
  const [ec, eCtx] = makeCanvas(S, S);

  // Base wall
  aCtx.fillStyle = wallHex;
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#c8c8c8'; // walls raised relative to recessed windows
  bCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = style === 'glass' ? '#707070' : '#dcdcdc'; // matte stone/brick
  rCtx.fillRect(0, 0, S, S);
  mCtx.fillStyle = style === 'glass' ? '#929292' : style === 'modern' ? '#3a3a3a' : '#121212'; // dielectric walls vs metallic curtain mullions
  mCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);

  // Brick/stone courses or architectural panel seams
  if (style === 'brick') {
    for (let by = 0; by < S; by += 14) {
      aCtx.fillStyle = 'rgba(20,12,8,0.16)';
      aCtx.fillRect(0, by, S, 2);
      bCtx.fillStyle = 'rgba(70,70,70,0.4)';
      bCtx.fillRect(0, by, S, 2);
      const off = (Math.floor(by / 14) % 2) * 20;
      for (let bx = off; bx < S; bx += 40) {
        aCtx.fillRect(bx, by, 2, 14);
        if (rng() > 0.72) {
          aCtx.fillStyle = rng() > 0.5 ? 'rgba(255,235,215,0.08)' : 'rgba(18,8,6,0.11)';
          aCtx.fillRect(bx + 2, by + 2, 38, 12);
          aCtx.fillStyle = 'rgba(20,12,8,0.16)';
        }
      }
    }
  } else {
    // Concrete panel texture & subtle vertical rain weathering
    for (let i = 0; i < 6000; i++) {
      const x = rng() * S;
      const y = rng() * S;
      aCtx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
      aCtx.fillRect(x, y, 4, 10 + rng() * 14);
    }
  }

  const cellW = S / cols;
  const cellH = S / rows;
  const padX = style === 'glass' ? 6 : style === 'modern' ? 12 : 20;
  const padY = style === 'glass' ? 12 : 18;

  for (let r = 0; r < rows; r++) {
    const rowY = r * cellH;

    // Horizontal architectural spandrel / cornice band with shadow underneath!
    aCtx.fillStyle = spandrelHex;
    aCtx.fillRect(0, rowY, S, style === 'glass' ? 18 : 12);
    aCtx.fillStyle = trimHex;
    aCtx.fillRect(0, rowY + (style === 'glass' ? 18 : 10), S, 5);
    // Drop shadow under cornice
    const sh = aCtx.createLinearGradient(0, rowY + 18, 0, rowY + 34);
    sh.addColorStop(0, 'rgba(0,0,0,0.28)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = sh;
    aCtx.fillRect(0, rowY + 18, S, 16);

    bCtx.fillStyle = '#f2f2f2';
    bCtx.fillRect(0, rowY, S, 14);

    for (let col = 0; col < cols; col++) {
      const wx = col * cellW + padX;
      const wy = rowY + padY + 4;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 1.45;

      // Dark outer anodized aluminum recess & inner shadow bevel
      aCtx.fillStyle = '#131922';
      aCtx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      mCtx.fillStyle = '#b4b4b4';
      mCtx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      bCtx.fillStyle = '#303030'; // deeply recessed glass!
      bCtx.fillRect(wx, wy, ww, wh);
      rCtx.fillStyle = '#0e0e0e'; // crisp mirror-gloss window glass!
      rCtx.fillRect(wx, wy, ww, wh);
      mCtx.fillStyle = '#d4d4d4';
      mCtx.fillRect(wx, wy, ww, wh);

      // Balanced coastal sky reflection + subtle interior office lighting (eliminates flat orange grid!)
      const litRoll = rng();
      const isLit = litRoll > 0.83;
      const isCoolLit = !isLit && litRoll > 0.72;
      const isWarmSky = !isLit && !isCoolLit && rng() > 0.56;

      const wg = aCtx.createLinearGradient(wx, wy, wx + ww * 0.35, wy + wh);
      if (isLit) {
        wg.addColorStop(0, '#ffd998');
        wg.addColorStop(0.55, '#9d6a36');
        wg.addColorStop(1, '#2a1c12');
      } else if (isCoolLit) {
        wg.addColorStop(0, '#a6d6f0');
        wg.addColorStop(0.55, '#467494');
        wg.addColorStop(1, '#1a2d3d');
      } else if (isWarmSky) {
        wg.addColorStop(0, '#2a4c6e');
        wg.addColorStop(0.56, '#4f6d88');
        wg.addColorStop(1, '#8c7574');
      } else {
        wg.addColorStop(0, '#142438');
        wg.addColorStop(0.58, '#1e3954');
        wg.addColorStop(1, '#2c4b62');
      }
      aCtx.fillStyle = wg;
      aCtx.fillRect(wx, wy, ww, wh);

      // Realistic interior floor soffit, partition walls, overhead ceiling lights & venetian blinds
      aCtx.fillStyle = 'rgba(8,12,18,0.44)';
      aCtx.fillRect(wx, wy + wh * 0.66, ww, wh * 0.34);
      // Interior recessed room partition pillar behind glass
      aCtx.fillStyle = 'rgba(12,16,24,0.34)';
      aCtx.fillRect(wx + ww * (0.28 + rng() * 0.44), wy + 4, Math.max(4, ww * 0.09), wh * 0.72);
      if (!isLit && !isCoolLit && rng() > 0.25) {
        const blindH = wh * (0.14 + rng() * 0.4);
        aCtx.fillStyle = 'rgba(7,11,16,0.54)';
        aCtx.fillRect(wx, wy, ww, blindH);
        // Horizontal blind slats
        aCtx.fillStyle = 'rgba(255,244,225,0.06)';
        for (let sy = wy + 4; sy < wy + blindH; sy += 6) {
          aCtx.fillRect(wx, sy, ww, 1.5);
        }
      } else if (isLit) {
        const eg = eCtx.createLinearGradient(wx, wy, wx, wy + wh);
        eg.addColorStop(0, 'rgba(255,222,148,0.84)');
        eg.addColorStop(0.52, 'rgba(165,98,38,0.42)');
        eg.addColorStop(1, 'rgba(32,18,6,0.12)');
        eCtx.fillStyle = eg;
        eCtx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
        // Overhead fluorescent office light strip
        aCtx.fillStyle = '#fff3d4';
        aCtx.fillRect(wx + ww * 0.18, wy + 5, ww * 0.64, Math.max(3, wh * 0.07));
        eCtx.fillStyle = '#ffe5aa';
        eCtx.fillRect(wx + ww * 0.18, wy + 5, ww * 0.64, Math.max(3, wh * 0.07));
      } else if (isCoolLit) {
        const eg = eCtx.createLinearGradient(wx, wy, wx, wy + wh);
        eg.addColorStop(0, 'rgba(148,220,255,0.62)');
        eg.addColorStop(0.55, 'rgba(54,104,138,0.28)');
        eg.addColorStop(1, 'rgba(22,48,74,0.10)');
        eCtx.fillStyle = eg;
        eCtx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
        aCtx.fillStyle = '#dcf4ff';
        aCtx.fillRect(wx + ww * 0.2, wy + 5, ww * 0.6, Math.max(3, wh * 0.06));
        eCtx.fillStyle = '#bfeaff';
        eCtx.fillRect(wx + ww * 0.2, wy + 5, ww * 0.6, Math.max(3, wh * 0.06));
      }

      // Crisp sky glare streak across glass
      aCtx.fillStyle = 'rgba(245,235,220,0.13)';
      aCtx.beginPath();
      aCtx.moveTo(wx, wy + wh * 0.62);
      aCtx.lineTo(wx + ww * 0.54, wy);
      aCtx.lineTo(wx + ww * 0.72, wy);
      aCtx.lineTo(wx, wy + wh * 0.82);
      aCtx.closePath();
      aCtx.fill();

      // Bold anodized architectural mullions (stays razor sharp at city distance!)
      aCtx.fillStyle = '#181e28';
      bCtx.fillStyle = '#dcdcdc';
      rCtx.fillStyle = '#787878';
      mCtx.fillStyle = '#c4c4c4';
      aCtx.fillRect(wx + ww * 0.5 - 3, wy, 6, wh);
      bCtx.fillRect(wx + ww * 0.5 - 3, wy, 6, wh);
      rCtx.fillRect(wx + ww * 0.5 - 3, wy, 6, wh);
      mCtx.fillRect(wx + ww * 0.5 - 3, wy, 6, wh);
      if (style === 'glass' || style === 'modern') {
        aCtx.fillRect(wx, wy + wh * 0.42 - 1, ww, 4);
        bCtx.fillRect(wx, wy + wh * 0.42 - 1, ww, 4);
        mCtx.fillRect(wx, wy + wh * 0.42 - 1, ww, 4);
      }

      // Projecting stone sill on deco/brick
      if (style === 'deco' || style === 'brick') {
        aCtx.fillStyle = trimHex;
        aCtx.fillRect(wx - 6, wy + wh + 2, ww + 12, 8);
        bCtx.fillStyle = '#ffffff';
        bCtx.fillRect(wx - 6, wy + wh + 2, ww + 12, 8);
        mCtx.fillStyle = '#161616';
        mCtx.fillRect(wx - 6, wy + wh + 2, ww + 12, 8);
      }
    }
  }

  // Subtle vertical grime near bottom of tile
  const grime = aCtx.createLinearGradient(0, S - 140, 0, S);
  grime.addColorStop(0, 'rgba(0,0,0,0)');
  grime.addColorStop(1, 'rgba(18,16,14,0.28)');
  aCtx.fillStyle = grime;
  aCtx.fillRect(0, S - 140, S, 140);

  return {
    map: finishTex(ac, true, aniso, 1, 1),
    bumpMap: finishTex(bc, false, aniso, 1, 1),
    normalMap: heightToNormalTex(bc, 1.55, aniso, 1, 1),
    roughnessMap: finishTex(rc, false, aniso, 1, 1),
    metalnessMap: finishTex(mc, false, aniso, 1, 1),
    emissiveMap: finishTex(ec, true, aniso, 1, 1),
    baseRoughness: style === 'glass' ? 0.34 : 0.78,
    metalness: style === 'glass' ? 0.78 : style === 'modern' ? 0.42 : 0.24,
    emissiveIntensity: style === 'glass' ? 1.55 : 1.15,
  };
}

function createPalmFrondTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  const rng = mulberry32(417);

  // Tapered fibrous central rachis (rib) from warm olive-yellow base to lush tip
  const rachisGrad = ctx.createLinearGradient(256, 508, 256, 12);
  rachisGrad.addColorStop(0, '#6a7830');
  rachisGrad.addColorStop(0.25, '#4b7e2d');
  rachisGrad.addColorStop(1, '#79ad40');
  ctx.strokeStyle = rachisGrad;
  ctx.lineCap = 'round';
  for (let s = 0; s < 12; s++) {
    const t0 = s / 12;
    const t1 = (s + 1) / 12;
    ctx.lineWidth = Math.max(2.5, 14 * (1 - t0 * 0.78));
    ctx.beginPath();
    ctx.moveTo(256, 506 - t0 * 492);
    ctx.lineTo(256, 506 - t1 * 492);
    ctx.stroke();
  }

  // Overlapping pinnate coconut-palm leaflets with midrib veins & sunlit chartreuse tips
  for (let y = 486; y > 22; y -= 10.5) {
    const t = (500 - y) / 482; // 0 base -> 1 tip
    const env = Math.sin(Math.pow(t, 0.68) * Math.PI);
    const baseSpan = env * 226;
    if (baseSpan < 14) continue;

    for (const side of [-1, 1]) {
      const span = baseSpan * (0.9 + rng() * 0.16);
      const droop = 18 + t * 32 + (rng() - 0.5) * 9;
      const tipX = 256 + side * span;
      const tipY = y - droop;

      const grad = ctx.createLinearGradient(256, y, tipX, tipY);
      grad.addColorStop(0, '#225920');
      grad.addColorStop(0.45, '#3b822d');
      grad.addColorStop(0.82, '#5aa137');
      grad.addColorStop(1, '#85bc46');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(256, y + 4.5);
      ctx.quadraticCurveTo(256 + side * span * 0.42, y - droop * 0.48 - 7, tipX, tipY);
      ctx.quadraticCurveTo(256 + side * span * 0.46, y - droop * 0.16 + 3.5, 256, y - 4.5);
      ctx.closePath();
      ctx.fill();

      // Delicate central leaflet vein highlight
      ctx.strokeStyle = 'rgba(170, 224, 96, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(256 + side * 4, y);
      ctx.quadraticCurveTo(256 + side * span * 0.45, y - droop * 0.34 - 2, tipX - side * 4, tipY + 2);
      ctx.stroke();
    }
  }
  return finishTex(c, true, aniso, 1, 1, true);
}

function createPalmBarkTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const rng = mulberry32(903);
  ctx.fillStyle = '#6c5643';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle vertical fibrous bark grain
  for (let i = 0; i < 420; i++) {
    const x = rng() * 256;
    const y = rng() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 30, 20, 0.28)' : 'rgba(145, 118, 92, 0.22)';
    ctx.fillRect(x, y, 2, 10 + rng() * 22);
  }

  // Ringed leaf-base scar collars characteristic of California/coconut palms
  for (let y = 0; y < 512; y += 14) {
    const wave = Math.sin(y * 0.12) * 2;
    ctx.fillStyle = y % 28 === 0 ? '#544031' : '#7b634e';
    ctx.fillRect(0, y, 256, 7);
    ctx.fillStyle = 'rgba(24, 16, 10, 0.55)';
    ctx.fillRect(0, y + 7 + wave * 0.2, 256, 2.5);
    ctx.fillStyle = 'rgba(176, 146, 116, 0.25)';
    ctx.fillRect(0, y + 1, 256, 1.5);
  }
  return finishTex(c, true, aniso, 1, 5);
}

function createSandSet(aniso: number) {
  const S = 512;
  const rng = mulberry32(12);
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#d6b888';
  ctx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, S, S);

  // Organic wind-blown coastal dune ripples (color shading + height relief)
  const cImg = ctx.getImageData(0, 0, S, S);
  const hImg = hCtx.getImageData(0, 0, S, S);
  const cd = cImg.data;
  const hd = hImg.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      const v = (y / S) * Math.PI * 2;
      const warp = Math.sin(u * 2 + Math.cos(v * 3) * 0.65) * 0.8 + Math.cos(v * 2 - u) * 0.35;
      const ripple = Math.sin(v * 14 + warp * 2.1) * 0.5 + 0.5;
      const macro = Math.sin(u * 3 + v * 2) * 0.5 + 0.5;
      const grain = (rng() - 0.5) * 26;
      const shell = rng() > 0.994 ? 32 : 0;
      const shade = (ripple - 0.5) * 18 + (macro - 0.5) * 10 + grain + shell;
      const idx = (y * S + x) * 4;
      cd[idx] = Math.max(0, Math.min(255, 216 + shade));
      cd[idx + 1] = Math.max(0, Math.min(255, 186 + shade * 0.92));
      cd[idx + 2] = Math.max(0, Math.min(255, 138 + shade * 0.82));
      cd[idx + 3] = 255;

      const hv = Math.max(0, Math.min(255, 128 + (ripple - 0.5) * 86 + grain * 1.4));
      hd[idx] = hv;
      hd[idx + 1] = hv;
      hd[idx + 2] = hv;
      hd[idx + 3] = 255;
    }
  }
  ctx.putImageData(cImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  return {
    sandMap: finishTex(c, true, aniso, 18, 480),
    sandNormal: heightToNormalTex(hc, 1.45, aniso, 18, 480),
  };
}

function createGrassSet(aniso: number) {
  const S = 512;
  const rng = mulberry32(27);
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hCtx] = makeCanvas(S, S);

  // Rich organic soil & shaded turf base
  ctx.fillStyle = '#24451f';
  ctx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#4a4a4a';
  hCtx.fillRect(0, 0, S, S);

  // Broad moisture, sun-dappled patch & thatch variation (kills flat green tiling!)
  for (let i = 0; i < 64; i++) {
    const px = rng() * S;
    const py = rng() * S;
    const rad = 28 + rng() * 88;
    const mode = rng();
    const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
    if (mode < 0.35) {
      g.addColorStop(0, 'rgba(20, 48, 18, 0.36)');
      g.addColorStop(1, 'rgba(20, 48, 18, 0)');
    } else if (mode < 0.72) {
      g.addColorStop(0, 'rgba(66, 122, 42, 0.28)');
      g.addColorStop(1, 'rgba(66, 122, 42, 0)');
    } else {
      g.addColorStop(0, 'rgba(116, 134, 58, 0.22)'); // warm sun-kissed thatch
      g.addColorStop(1, 'rgba(116, 134, 58, 0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);

    const hg = hCtx.createRadialGradient(px, py, 2, px, py, rad);
    hg.addColorStop(0, mode < 0.35 ? 'rgba(40,40,40,0.3)' : 'rgba(190,190,190,0.28)');
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    hCtx.fillStyle = hg;
    hCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // Dense layered angled grass blades (deep shadow underlayer -> sunlit meadow highlights)
  for (let i = 0; i < 16500; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const len = 4 + rng() * 12;
    const ang = -Math.PI * 0.5 + (rng() - 0.5) * 1.45;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    const pick = rng();
    if (pick < 0.24) {
      ctx.strokeStyle = `rgb(${24 + Math.floor(rng() * 16)},${54 + Math.floor(rng() * 24)},${20 + Math.floor(rng() * 14)})`;
      hCtx.strokeStyle = '#555555';
    } else if (pick < 0.72) {
      ctx.strokeStyle = `rgb(${44 + Math.floor(rng() * 26)},${88 + Math.floor(rng() * 44)},${30 + Math.floor(rng() * 18)})`;
      hCtx.strokeStyle = '#9e9e9e';
    } else if (pick < 0.93) {
      ctx.strokeStyle = `rgb(${76 + Math.floor(rng() * 34)},${132 + Math.floor(rng() * 42)},${44 + Math.floor(rng() * 20)})`;
      hCtx.strokeStyle = '#e0e0e0';
    } else {
      ctx.strokeStyle = `rgb(${128 + Math.floor(rng() * 32)},${138 + Math.floor(rng() * 28)},${64 + Math.floor(rng() * 20)})`;
      hCtx.strokeStyle = '#c8c8c8';
    }
    ctx.lineWidth = 1.0 + rng() * 1.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    if (i % 2 === 0) {
      hCtx.lineWidth = 1.4;
      hCtx.beginPath();
      hCtx.moveTo(x, y);
      hCtx.lineTo(ex, ey);
      hCtx.stroke();
    }
  }

  // Tiny wild clover & sunlit micro-blossom flecks
  for (let i = 0; i < 240; i++) {
    const x = rng() * S;
    const y = rng() * S;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(116, 178, 72, 0.55)' : 'rgba(244, 240, 212, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + rng() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    grassMap: finishTex(c, true, aniso, 8, 8),
    grassBump: finishTex(hc, false, aniso, 8, 8),
    grassNormal: heightToNormalTex(hc, 2.2, aniso, 8, 8),
  };
}

function createWaterTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rng = mulberry32(55);
  ctx.fillStyle = '#0d5e7d';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 224, 240, 0.14)' : 'rgba(6, 48, 72, 0.2)';
    ctx.beginPath();
    ctx.ellipse(rng() * 512, rng() * 512, 24 + rng() * 68, 4 + rng() * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return finishTex(c, true, aniso, 14, 26);
}

function createPlateTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#f2f0e6';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#1f4e8a';
  ctx.fillRect(0, 0, 256, 30);
  ctx.fillStyle = '#f4c430';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('LOS SANTOS', 128, 22);
  ctx.fillStyle = '#1a366b';
  ctx.font = 'bold 54px monospace';
  ctx.fillText('XR 007', 128, 92);
  return finishTex(c, true, aniso, 1, 1, true);
}

function createStorefrontTextures(aniso: number) {
  const W = 512;
  const H = 128;
  const [ac, aCtx] = makeCanvas(W, H);
  const [ec, eCtx] = makeCanvas(W, H);

  // Dark bronze-slate architectural storefront frame
  aCtx.fillStyle = '#1b2029';
  aCtx.fillRect(0, 0, W, H);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, W, H);

  const bays = 5;
  const bw = W / bays;
  for (let i = 0; i < bays; i++) {
    const bx = i * bw + 8;
    const w = bw - 16;
    const isDoor = i === 2;
    const g = aCtx.createLinearGradient(bx, 12, bx, H - 10);
    if (isDoor) {
      g.addColorStop(0, '#2a3846');
      g.addColorStop(0.55, '#19222c');
      g.addColorStop(1, '#10151c');
    } else if (i % 2 === 0) {
      g.addColorStop(0, '#f5d29a');
      g.addColorStop(0.45, '#9d7244');
      g.addColorStop(0.75, '#423024');
      g.addColorStop(1, '#241c18');
    } else {
      g.addColorStop(0, '#4e6f8c');
      g.addColorStop(0.5, '#2b3e52');
      g.addColorStop(1, '#18222d');
    }
    aCtx.fillStyle = g;
    aCtx.fillRect(bx, 12, w, H - 22);

    // Subtle interior warm pendant lights & shelving silhouette
    if (!isDoor && i % 2 === 0) {
      const eg = eCtx.createLinearGradient(bx, 14, bx, H - 12);
      eg.addColorStop(0, 'rgba(255,214,142,0.82)');
      eg.addColorStop(0.55, 'rgba(155,102,48,0.35)');
      eg.addColorStop(1, 'rgba(20,14,10,0.0)');
      eCtx.fillStyle = eg;
      eCtx.fillRect(bx + 2, 14, w - 4, H - 26);

      // Ceiling spotlight dots
      aCtx.fillStyle = '#fff3cf';
      aCtx.fillRect(bx + w * 0.25, 16, 12, 4);
      aCtx.fillRect(bx + w * 0.65, 16, 12, 4);
      eCtx.fillStyle = '#ffd994';
      eCtx.fillRect(bx + w * 0.25, 16, 12, 4);
      eCtx.fillRect(bx + w * 0.65, 16, 12, 4);
    }

    // Center mullion or double-door split + silver handles
    aCtx.fillStyle = '#181c23';
    aCtx.fillRect(bx + w * 0.5 - 2, 12, 4, H - 22);
    if (isDoor) {
      aCtx.fillStyle = '#c8d2de';
      aCtx.fillRect(bx + w * 0.5 - 9, 58, 3, 18);
      aCtx.fillRect(bx + w * 0.5 + 6, 58, 3, 18);
    }
    // Glass diagonal sheen
    aCtx.fillStyle = 'rgba(255,240,220,0.12)';
    aCtx.beginPath();
    aCtx.moveTo(bx, H * 0.65);
    aCtx.lineTo(bx + w * 0.5, 12);
    aCtx.lineTo(bx + w * 0.68, 12);
    aCtx.lineTo(bx, H * 0.85);
    aCtx.closePath();
    aCtx.fill();
  }

  return {
    storefrontMap: finishTex(ac, true, aniso, 1, 1, true),
    storefrontEmissiveMap: finishTex(ec, true, aniso, 1, 1, true),
  };
}

function createRadial(stops: Array<[number, string]>, isColor: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  for (const [p, col] of stops) g.addColorStop(p, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function createTireNormalTexture(aniso: number): THREE.CanvasTexture {
  const S = 256;
  const [hc, hCtx] = makeCanvas(S, S);
  hCtx.fillStyle = '#b0b0b0';
  hCtx.fillRect(0, 0, S, S);
  // Circumferential rain grooves
  hCtx.fillStyle = '#383838';
  for (const gx of [46, 98, 152, 204]) {
    hCtx.fillRect(gx, 0, 10, S);
  }
  // Angled shoulder tread sipes
  hCtx.strokeStyle = '#484848';
  hCtx.lineWidth = 5;
  for (let y = -16; y < S + 32; y += 24) {
    hCtx.beginPath();
    hCtx.moveTo(0, y);
    hCtx.lineTo(44, y + 14);
    hCtx.moveTo(256, y);
    hCtx.lineTo(214, y + 14);
    hCtx.stroke();
  }
  return heightToNormalTex(hc, 1.8, aniso, 1, 4);
}

export function createProceduralTextures(anisotropy: number): ProceduralTextures {
  const { asphaltMap, asphaltBump, asphaltNormal, asphaltRough } = createAsphaltSet(anisotropy);
  const { sidewalkMap, sidewalkBump, sidewalkNormal } = createSidewalkSet(anisotropy);
  const tireNormal = createTireNormalTexture(anisotropy);
  const { sandMap, sandNormal } = createSandSet(anisotropy);
  const { grassMap, grassBump, grassNormal } = createGrassSet(anisotropy);
  const waterMap = createWaterTexture(anisotropy);
  const palmFrondMap = createPalmFrondTexture(anisotropy);
  const palmBarkMap = createPalmBarkTexture(anisotropy);
  const plateMap = createPlateTexture(anisotropy);
  const { storefrontMap, storefrontEmissiveMap } = createStorefrontTextures(anisotropy);

  const contactShadow = createRadial(
    [
      [0, 'rgba(0,0,0,0.82)'],
      [0.52, 'rgba(0,0,0,0.46)'],
      [1, 'rgba(0,0,0,0)'],
    ],
    false,
  );
  const smokeSprite = createRadial(
    [
      [0, 'rgba(242,240,236,0.82)'],
      [0.45, 'rgba(218,218,224,0.42)'],
      [1, 'rgba(200,200,210,0)'],
    ],
    true,
  );
  const glowSprite = createRadial(
    [
      [0, 'rgba(255,255,255,1)'],
      [0.25, 'rgba(255,255,255,0.68)'],
      [0.6, 'rgba(255,255,255,0.18)'],
      [1, 'rgba(255,255,255,0)'],
    ],
    true,
  );

  const facades: FacadeSet[] = [
    createFacadeSet(anisotropy, 101, '#223042', '#4c6178', '#182433', 6, 6, 'glass'),
    createFacadeSet(anisotropy, 202, '#344659', '#677f99', '#253342', 5, 6, 'glass'),
    createFacadeSet(anisotropy, 303, '#c8b69f', '#dfd0bc', '#a8967f', 4, 5, 'deco'),
    createFacadeSet(anisotropy, 404, '#8b4e3c', '#b89f8d', '#6e3c2d', 4, 5, 'brick'),
    createFacadeSet(anisotropy, 505, '#b8a99e', '#d6c8bc', '#918379', 5, 5, 'modern'),
    createFacadeSet(anisotropy, 606, '#7a8a94', '#a8b8c2', '#526069', 5, 6, 'modern'),
  ];

  const allTex: THREE.Texture[] = [
    asphaltMap,
    asphaltBump,
    asphaltNormal,
    asphaltRough,
    sidewalkMap,
    sidewalkBump,
    sidewalkNormal,
    tireNormal,
    sandMap,
    sandNormal,
    grassMap,
    grassBump,
    grassNormal,
    waterMap,
    palmFrondMap,
    palmBarkMap,
    plateMap,
    storefrontMap,
    storefrontEmissiveMap,
    contactShadow,
    smokeSprite,
    glowSprite,
  ];
  for (const f of facades) allTex.push(f.map, f.bumpMap, f.normalMap, f.roughnessMap, f.metalnessMap, f.emissiveMap);

  return {
    asphaltMap,
    asphaltBump,
    asphaltNormal,
    asphaltRough,
    sidewalkMap,
    sidewalkBump,
    sidewalkNormal,
    tireNormal,
    sandMap,
    sandNormal,
    grassMap,
    grassBump,
    grassNormal,
    waterMap,
    palmFrondMap,
    palmBarkMap,
    contactShadow,
    smokeSprite,
    glowSprite,
    plateMap,
    storefrontMap,
    storefrontEmissiveMap,
    facades,
    dispose: () => allTex.forEach((t) => t.dispose()),
  };
}
