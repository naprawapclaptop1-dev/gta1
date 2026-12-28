import * as THREE from 'three';
import type { CarPaintFinish, RimStyle, SpoilerStyle, VehicleKind } from './types';

export interface SavedVehicle {
  id: string;
  kind: VehicleKind;
  name: string;
  bodyColor: number;
  paintFinish?: CarPaintFinish;
  pearlColor?: number;
  rimStyle?: RimStyle;
  rimColor?: number;
  spoilerStyle?: SpoilerStyle;
  neonColor?: number | null;
  neonMode?: 'steady' | 'pulse' | 'strobe';
  neonLayout?: UnderglowKitLayout;
  nitroFlameColor?: number | null;
  engineLevel: number; // 0..4
  turboLevel: number; // 0..3
  nitroLevel?: number; // 0..3
  savedAt: number;
}

export interface PaintSwatch {
  name: string;
  hex: number;
  css: string;
}

export interface PaintFinishOption {
  id: CarPaintFinish;
  label: string;
}

export const PAINT_FINISHES: PaintFinishOption[] = [
  { id: 'metallic', label: 'METALIK' },
  { id: 'pearl', label: 'PERŁA' },
  { id: 'dualtone', label: 'DWUTONOWY' },
  { id: 'satin', label: 'SATYNA' },
  { id: 'candy', label: 'CANDY' },
  { id: 'matte', label: 'MAT' },
  { id: 'chrome', label: 'CHROM' },
];

export interface DualTonePreset {
  name: string;
  baseHex: number;
  pearlHex: number;
  css: string;
}

export const DUALTONE_PRESETS: DualTonePreset[] = [
  { name: 'Miami Vice', baseHex: 0x0eb4d9, pearlHex: 0xff3ca8, css: 'linear-gradient(135deg,#0eb4d9 15%,#ff3ca8 88%)' },
  { name: 'Solar Flare', baseHex: 0xd91f26, pearlHex: 0xffc84a, css: 'linear-gradient(135deg,#d91f26 15%,#ffc84a 88%)' },
  { name: 'Midnight Aurora', baseHex: 0x1b2468, pearlHex: 0x22e69c, css: 'linear-gradient(135deg,#1b2468 15%,#22e69c 88%)' },
  { name: 'Electric Orchid', baseHex: 0x6b32d9, pearlHex: 0x26e6ff, css: 'linear-gradient(135deg,#6b32d9 15%,#26e6ff 88%)' },
  { name: 'Molten Copper', baseHex: 0x1f191e, pearlHex: 0xff7a28, css: 'linear-gradient(135deg,#1f191e 15%,#ff7a28 88%)' },
  { name: 'Arctic Ice', baseHex: 0xdde8f5, pearlHex: 0x2ca8ff, css: 'linear-gradient(135deg,#dde8f5 15%,#2ca8ff 88%)' },
  { name: 'Cyber Lime', baseHex: 0x0b2e1f, pearlHex: 0x6cff38, css: 'linear-gradient(135deg,#0b2e1f 15%,#6cff38 88%)' },
  { name: 'Sunset Gold', baseHex: 0xff3b7d, pearlHex: 0xffca3a, css: 'linear-gradient(135deg,#ff3b7d 15%,#ffca3a 88%)' },
];

export const PAINT_SWATCHES: PaintSwatch[] = [
  { name: 'Rosso Corsa', hex: 0xd91f26, css: 'linear-gradient(135deg,#ff4d54,#a80f18)' },
  { name: 'Sunset Orange', hex: 0xff6b1a, css: 'linear-gradient(135deg,#ffaa4d,#d94800)' },
  { name: 'Cobalt Blue', hex: 0x1678f2, css: 'linear-gradient(135deg,#5eb2ff,#0a45a8)' },
  { name: 'Emerald', hex: 0x0ea870, css: 'linear-gradient(135deg,#47e6a8,#086644)' },
  { name: 'Pearl White', hex: 0xedf2fa, css: 'linear-gradient(135deg,#ffffff,#b8c7dc)' },
  { name: 'Obsidian', hex: 0x1b202b, css: 'linear-gradient(135deg,#445066,#0c0f15)' },
  { name: 'Liquid Gold', hex: 0xe6ad14, css: 'linear-gradient(135deg,#ffe26a,#a87100)' },
  { name: 'Hot Magenta', hex: 0xe8248e, css: 'linear-gradient(135deg,#ff70be,#9c0d5a)' },
  { name: 'Ice Cyan', hex: 0x16c8e8, css: 'linear-gradient(135deg,#7ef0ff,#097d99)' },
  { name: 'Midnight Violet', hex: 0x6b32d9, css: 'linear-gradient(135deg,#ad82ff,#3b1587)' },
  { name: 'Acid Lime', hex: 0x72db16, css: 'linear-gradient(135deg,#beff5c,#3e8a00)' },
  { name: 'Copper Bronze', hex: 0xb85c32, css: 'linear-gradient(135deg,#f09c6d,#6e2e14)' },
];

export interface RimOption {
  id: RimStyle;
  name: string;
  subtitle: string;
  price: number;
}

export const RIM_STYLES: RimOption[] = [
  { id: 'stock', name: 'SERYJNE', subtitle: '5 podwójnych ramion', price: 0 },
  { id: 'mesh', name: 'BBS MESH', subtitle: '10-ramienne Y-Mesh', price: 420 },
  { id: 'deep', name: 'DEEP DISH', subtitle: 'Szeroki rant chrom', price: 560 },
  { id: 'turbine', name: 'AERO TURBINE', subtitle: '8 łopatek chłodzących', price: 680 },
  { id: 'goldwire', name: 'SZPRYCHY 80s', subtitle: 'Klasyk lowrider', price: 750 },
  { id: 'carbon', name: 'KUTY KARBON', subtitle: '6 ramion wyścigowych', price: 920 },
];

export interface RimColorOption {
  name: string;
  hex: number;
  css: string;
  price: number;
}

export const RIM_COLORS: RimColorOption[] = [
  { name: 'Srebrny Stop', hex: 0xd0d7e2, css: 'linear-gradient(135deg,#f3f6fb,#929dad)', price: 150 },
  { name: 'Lustrzany Chrom', hex: 0xf4f8ff, css: 'linear-gradient(135deg,#ffffff,#9eb3cf)', price: 220 },
  { name: 'Czarny Mat', hex: 0x1a1e26, css: 'linear-gradient(135deg,#333a47,#0d1014)', price: 180 },
  { name: 'Złoto GT', hex: 0xe6b432, css: 'linear-gradient(135deg,#ffe27a,#9e6d05)', price: 260 },
  { name: 'Brąz JDM', hex: 0x99653c, css: 'linear-gradient(135deg,#cf9463,#593418)', price: 200 },
  { name: 'Rajdowa Biel', hex: 0xf2f4f8, css: 'linear-gradient(135deg,#ffffff,#cbd5e1)', price: 180 },
  { name: 'Neonowy Cyjan', hex: 0x26e6ff, css: 'linear-gradient(135deg,#8af5ff,#088fa6)', price: 290 },
];

export interface SpoilerOption {
  id: SpoilerStyle;
  name: string;
  subtitle: string;
  gripBonus: number;
  price: number;
}

export const SPOILER_STYLES: SpoilerOption[] = [
  { id: 'none', name: 'BEZ SPOILERA', subtitle: 'Czysta linia klapy', gripBonus: 0, price: 0 },
  { id: 'lip', name: 'LOTKA DUCKTAIL', subtitle: 'Subtelny docisk +4%', gripBonus: 0.04, price: 320 },
  { id: 'street', name: 'SKRZYDŁO STREET', subtitle: 'Spoiler sportowy +8%', gripBonus: 0.08, price: 580 },
  { id: 'gt_carbon', name: 'GT KARBON', subtitle: 'Dwupłatowe +14%', gripBonus: 0.14, price: 960 },
  { id: 'drag', name: 'DRAG BILLET PRO', subtitle: 'Wysoki stabilizator +16%', gripBonus: 0.16, price: 1180 },
  { id: 'rally', name: 'RAJDOWY BI-WING', subtitle: 'Podwójne skrzydło +18%', gripBonus: 0.18, price: 1380 },
];

export interface NeonOption {
  name: string;
  hex: number | null; // null = OFF, -1 = RGB, -2 = Miami Dual, -3 = Ice/Fire
  css: string;
  price: number;
}

export const NEON_COLORS: NeonOption[] = [
  { name: 'BRAK', hex: null, css: 'linear-gradient(135deg,#1f2633,#11151d)', price: 0 },
  { name: 'VICE CYJAN', hex: 0x26e6ff, css: 'linear-gradient(135deg,#8af5ff,#00a6cc)', price: 380 },
  { name: 'MIAMI RÓŻ', hex: 0xff2ec4, css: 'linear-gradient(135deg,#ff85dc,#b80085)', price: 380 },
  { name: 'KWASOWA LIMONKA', hex: 0x4dff6a, css: 'linear-gradient(135deg,#a3ff9e,#0fb82b)', price: 380 },
  { name: 'LASER FIOLET', hex: 0xa44aff, css: 'linear-gradient(135deg,#d09eff,#5f0ecc)', price: 400 },
  { name: 'BURSZTYN', hex: 0xffa626, css: 'linear-gradient(135deg,#ffd070,#cc6600)', price: 380 },
  { name: 'KARMAZYN', hex: 0xff2842, css: 'linear-gradient(135deg,#ff7585,#b80019)', price: 380 },
  { name: 'LODOWA BIEL', hex: 0xdff6ff, css: 'linear-gradient(135deg,#ffffff,#8fd8ff)', price: 420 },
  { name: 'PULS RGB', hex: -1, css: 'linear-gradient(135deg,#ff2ec4,#26e6ff,#4dff6a,#ffca3a)', price: 650 },
  { name: 'DUO MIAMI', hex: -2, css: 'linear-gradient(135deg,#26e6ff 10%,#ff2ec4 90%)', price: 720 },
  { name: 'LÓD / OGIEŃ', hex: -3, css: 'linear-gradient(135deg,#1d8bff 10%,#ff7a18 90%)', price: 720 },
];

export const NITRO_FLAME_COLORS: NeonOption[] = [
  { name: 'PLAZMA CYJAN', hex: 0x38d8ff, css: 'linear-gradient(135deg,#a8f6ff,#0084ff)', price: 0 },
  { name: 'VICE RÓŻ', hex: 0xff38b8, css: 'linear-gradient(135deg,#ff9ee0,#cc0088)', price: 240 },
  { name: 'SZMARAGD N2O', hex: 0x2dff8a, css: 'linear-gradient(135deg,#b5ffd4,#00a84c)', price: 240 },
  { name: 'ZŁOTY PŁOMIEŃ', hex: 0xffb824, css: 'linear-gradient(135deg,#ffe999,#e06000)', price: 240 },
  { name: 'INFERNO', hex: 0xff3030, css: 'linear-gradient(135deg,#ff965e,#c4001a)', price: 260 },
  { name: 'LASER FIOLET', hex: 0xa84aff, css: 'linear-gradient(135deg,#e0b8ff,#5f0ecc)', price: 280 },
  { name: 'HIPER RGB', hex: -1, css: 'linear-gradient(135deg,#ff2ec4,#26e6ff,#4dff6a,#ffca3a)', price: 480 },
];

export type NeonMode = 'steady' | 'pulse' | 'strobe';

export const NEON_MODES: Array<{ id: NeonMode; label: string }> = [
  { id: 'steady', label: 'STAŁY' },
  { id: 'pulse', label: 'PULS' },
  { id: 'strobe', label: 'STROBO' },
];

export type UnderglowKitLayout = 'full' | 'sides' | 'front_rear';

export const UNDERGLOW_LAYOUTS: Array<{ id: UnderglowKitLayout; label: string }> = [
  { id: 'full', label: 'PEŁNE 360°' },
  { id: 'sides', label: 'PROGI BOCZNE' },
  { id: 'front_rear', label: 'ZDERZAKI' },
];

export const PAINT_PRICE = 250;
export const REPAIR_PRICE = 150;
export const ENGINE_PRICES = [0, 550, 1150, 1900, 2900];
export const TURBO_PRICES = [0, 650, 1350, 2250];
export const NITRO_PRICES = [0, 520, 1080, 1850];
export const ENGINE_STAGE_NAMES = ['SERYJNY', 'ETAP 1 DOLOT', 'ETAP 2 KUTE V8', 'ETAP 3 TWIN-TURBO', 'ETAP 4 HIPER-SWAP'];
export const TURBO_STAGE_NAMES = ['SERYJNE', 'TURBO ETAP 1', 'TWIN-TURBO S2', 'BI-TURBO PRO'];
export const NITRO_STAGE_NAMES = ['SERYJNE 50-SHOT', 'PODWÓJNA BUTLA N2O', 'PURGE NITRO PRO', 'HIPER CRYO N2O'];

export type GarageKind = 'spray' | 'tuning';

export interface GarageLocation {
  id: string;
  name: string;
  district: string;
  kind: GarageKind;
  x: number;
  z: number;
  yaw?: number;
  accentHex: number;
  discountPct: number;
  signTitle: string;
  signSub: string;
}

export const GARAGE_POS = { x: 61.8, z: 9.8 };

export const GARAGE_LOCATIONS: GarageLocation[] = [
  {
    id: 'lsc_downtown',
    name: 'LS CUSTOMS • CENTRUM',
    district: 'DZIELNICA FINANSOWA',
    kind: 'tuning',
    x: 61.8,
    z: 9.8,
    accentHex: 0xffaa22,
    discountPct: 20,
    signTitle: 'LS CUSTOMS',
    signSub: 'PAKIETY • FELGI • SILNIK [L]',
  },
  {
    id: 'pns_cyber',
    name: "PAY 'N' SPRAY • CYBER STRIP",
    district: 'CYBER STRIP',
    kind: 'spray',
    x: -42.2,
    z: -42.2,
    accentHex: 0x26e6ff,
    discountPct: 30,
    signTitle: "PAY 'N' SPRAY",
    signSub: 'LAKIER -30% • ZERUJE ★ [L]',
  },
  {
    id: 'lsc_westside',
    name: 'WESTSIDE MODS • HOLLYWOOD',
    district: 'ŚRÓDMIEŚCIE / WESTSIDE',
    kind: 'tuning',
    x: -146.2,
    z: 61.8,
    accentHex: 0xffc833,
    discountPct: 20,
    signTitle: 'WESTSIDE MODS',
    signSub: 'SPOILERY • NEONY • TURBO [L]',
  },
  {
    id: 'pns_chinatown',
    name: "PAY 'N' SPRAY • CHINATOWN",
    district: 'CHINATOWN',
    kind: 'spray',
    x: 217.8,
    z: -42.2,
    accentHex: 0xff3ca8,
    discountPct: 30,
    signTitle: 'NEON SPRAY',
    signSub: 'PERŁA • DWUTON • -30% [L]',
  },
  {
    id: 'lsc_beach',
    name: "BENNY'S • OCEAN DRIVE",
    district: 'OCEAN DRIVE',
    kind: 'tuning',
    x: 945.8,
    z: 9.8,
    accentHex: 0x00e5c8,
    discountPct: 20,
    signTitle: "BENNY'S CUSTOM",
    signSub: 'TUNING • FELGI • NITRO [L]',
  },
  {
    id: 'pns_marina',
    name: "PAY 'N' SPRAY • GRAND MARINA",
    district: 'GRAND MARINA',
    kind: 'spray',
    x: 789.8,
    z: 581.8,
    accentHex: 0x38bdf8,
    discountPct: 30,
    signTitle: 'MARINA SPRAY',
    signSub: 'NAPRAWA • LAKIER • ZERUJE ★ [L]',
  },
  {
    id: 'lsc_port',
    name: 'DOCKSIDE MODS • PORT',
    district: 'PORT PRZEMYSŁOWY',
    kind: 'tuning',
    x: 477.8,
    z: -250.2,
    accentHex: 0xff7a28,
    discountPct: 20,
    signTitle: 'DOCKSIDE MODS',
    signSub: 'TWIN-TURBO • SKRZYDŁO [L]',
  },
  {
    id: 'pns_vinewood',
    name: "PAY 'N' SPRAY • VINEWOOD",
    district: 'WZGÓRZA VINEWOOD',
    kind: 'spray',
    x: -562.2,
    z: -510.2,
    accentHex: 0xc084fc,
    discountPct: 30,
    signTitle: 'VINEWOOD COAT',
    signSub: 'CANDY • CHROM • ZERUJE ★ [L]',
  },
  {
    id: 'lsc_canyon',
    name: 'RED ROCK • KANION TUNING',
    district: 'PUSTYNNE KANIONY',
    kind: 'tuning',
    x: -874.2,
    z: -510.2,
    accentHex: 0xff5c4d,
    discountPct: 20,
    signTitle: 'RED ROCK GARAGE',
    signSub: 'OFFROAD • V8 SWAP • NITRO [L]',
  },
  {
    id: 'pns_skyport',
    name: 'AERO COAT • SKYPORT',
    district: 'SKYPORT LOGISTYKA',
    kind: 'spray',
    x: 737.8,
    z: -718.2,
    accentHex: 0x34d399,
    discountPct: 30,
    signTitle: 'AERO COAT',
    signSub: 'LAKIER -30% • NAPRAWA [L]',
  },
];

export function getNearestGarage(x: number, z: number, maxDist = 7.8): GarageLocation | null {
  let best: GarageLocation | null = null;
  let bestDist = maxDist;
  for (const g of GARAGE_LOCATIONS) {
    const d = Math.hypot(g.x - x, g.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = g;
    }
  }
  return best;
}

const STORAGE_KEY = 'gtxr_garage_v1';

export class GarageStorage {
  private items: SavedVehicle[] = [];

  constructor() {
    this.load();
  }

  private load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) this.items = parsed;
      }
    } catch {
      this.items = [];
    }
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
    } catch {
      // Ignore storage quota errors
    }
  }

  public getAll(): SavedVehicle[] {
    return this.items;
  }

  public save(entry: Omit<SavedVehicle, 'id' | 'savedAt'>, maxSlots = 8): SavedVehicle {
    const saved: SavedVehicle = {
      ...entry,
      id: `sv_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      savedAt: Date.now(),
    };
    this.items.unshift(saved);
    const cap = Math.max(1, maxSlots);
    while (this.items.length > cap) this.items.pop();
    this.persist();
    return saved;
  }

  public remove(id: string) {
    this.items = this.items.filter((x) => x.id !== id);
    this.persist();
  }
}

function buildGarageSignTexture(loc: GarageLocation): THREE.CanvasTexture {
  const accentCss = `#${loc.accentHex.toString(16).padStart(6, '0')}`;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = loc.kind === 'spray' ? '#0c1624' : '#16141a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);

  // Subtle diagonal speed stripes in corners
  ctx.fillStyle = `${accentCss}28`;
  ctx.fillRect(14, 14, 484, 14);

  ctx.fillStyle = accentCss;
  ctx.font = 'bold 46px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(loc.signTitle, 256, 60);

  ctx.fillStyle = '#e8eff8';
  ctx.font = 'bold 21px "Segoe UI", Arial, sans-serif';
  ctx.fillText(loc.signSub, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildGarageBay(loc: GarageLocation = GARAGE_LOCATIONS[0]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(loc.x, 0.24, loc.z);
  if (loc.yaw) g.rotation.y = loc.yaw;
  g.scale.setScalar(0.55);

  const isSpray = loc.kind === 'spray';
  const accentMat = new THREE.MeshStandardMaterial({
    color: loc.accentHex,
    emissive: loc.accentHex,
    emissiveIntensity: isSpray ? 1.85 : 1.65,
    roughness: 0.22,
    metalness: 0.2,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: isSpray ? 0x1b2638 : 0x222630,
    roughness: 0.36,
    metalness: 0.86,
  });
  const paintedMat = new THREE.MeshStandardMaterial({
    color: loc.accentHex,
    roughness: 0.42,
    metalness: 0.22,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x14161a,
    roughness: 0.9,
    metalness: 0.04,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd9e3f0,
    roughness: 0.22,
    metalness: 0.92,
  });

  // Glowing floor service bay outline on raised sidewalk corner
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.3, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: loc.accentHex,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  padRing.position.y = 0.05;
  g.add(padRing);

  const innerPad = new THREE.Mesh(
    new THREE.CircleGeometry(2.55, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: loc.accentHex,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  innerPad.position.y = 0.04;
  g.add(innerPad);

  // Soft vertical landmark beacon column visible from across the district
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.0, isSpray ? 14 : 12, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: loc.accentHex,
      transparent: true,
      opacity: isSpray ? 0.09 : 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = isSpray ? 7 : 6;
  g.add(beam);

  // Twin side gantry pillars + base plinths
  for (const sx of [-6.4, 6.4]) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.78, 1.02), paintedMat);
    plinth.position.set(sx, 0.39, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 5.4, 0.46), metalMat);
    leg.position.set(sx, 2.7, 0);
    leg.castShadow = true;
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.4, 0.5), accentMat);
    ledStrip.position.set(sx > 0 ? sx - 0.24 : sx + 0.24, 2.8, 0);
    g.add(plinth, leg, ledStrip);
  }

  // Distinct booth roof & equipment props by shop archetype
  if (isSpray) {
    // Open-air Pay 'n' Spray booth canopy + pressurized paint canisters + ventilation ducts
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.34, 4.6), metalMat);
    canopy.position.set(0, 5.48, 0);
    g.add(canopy);

    for (const tz of [-2.28, 2.28]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(13.85, 0.12, 0.12), accentMat);
      trim.position.set(0, 5.34, tz);
      g.add(trim);
    }

    // Twin pressurized exhaust vent boxes on top
    for (const vx of [-4.2, 4.2]) {
      const duct = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 1.8), metalMat);
      duct.position.set(vx, 5.95, 0);
      g.add(duct);
    }

    // Pressurized spray-paint canister banks beside both pillars (outside driving lane!)
    for (const sx of [-5.55, 5.55]) {
      const tankColors = [0xff2ec4, 0x26e6ff, 0xffca3a];
      for (let ti = 0; ti < 3; ti++) {
        const tankMat = new THREE.MeshStandardMaterial({
          color: tankColors[ti],
          roughness: 0.26,
          metalness: 0.45,
        });
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.15, 10), tankMat);
        tank.position.set(sx, 0.58, -1.2 + ti * 0.46);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.14, 8), rimMat);
        cap.position.set(sx, 1.22, -1.2 + ti * 0.46);
        g.add(tank, cap);
      }
    }

    // Overhead spray-mist LED diffuser bars
    for (const lx of [-3.6, 0, 3.6]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.28), accentMat);
      bar.position.set(lx, 5.26, 0);
      g.add(bar);
    }
  } else {
    // Heavy Tuning Garage steel arch + hydraulic lift posts + spare alloy tire stack & tool chest
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.48, 0.68), metalMat);
    topBar.position.set(0, 5.4, 0);
    g.add(topBar);

    for (const lx of [-4.2, 0, 4.2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.28), accentMat);
      bar.position.set(lx, 5.12, 0);
      g.add(bar);
    }

    // Hydraulic twin-post lift columns tucked beside the service lane
    for (const sx of [-5.2, 5.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.7, 0.34), paintedMat);
      post.position.set(sx, 1.35, 0.9);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.14), metalMat);
      arm.position.set(sx > 0 ? sx - 0.5 : sx + 0.5, 0.24, 0.9);
      g.add(post, arm);
    }

    // Stacked custom wheels/tires display rack on left flank
    for (let wi = 0; wi < 4; wi++) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 6, 14).rotateX(Math.PI / 2), rubberMat);
      tire.position.set(-5.6, 0.14 + wi * 0.24, -1.25);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10), rimMat);
      hub.position.set(-5.6, 0.14 + wi * 0.24, -1.25);
      g.add(tire, hub);
    }

    // Red mechanic rolling tool chest on right flank
    const chest = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.05, 0.58),
      new THREE.MeshStandardMaterial({ color: 0xd92938, roughness: 0.34, metalness: 0.55 }),
    );
    chest.position.set(5.6, 0.525, -1.25);
    const chestTop = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.62), metalMat);
    chestTop.position.set(5.6, 1.08, -1.25);
    g.add(chest, chestTop);
  }

  // Dyno telemetry monitor console & neon kit display rack (outside driving lane!)
  const dynoCanvas = document.createElement('canvas');
  dynoCanvas.width = 256;
  dynoCanvas.height = 128;
  const dctx = dynoCanvas.getContext('2d')!;
  dctx.fillStyle = '#070c14';
  dctx.fillRect(0, 0, 256, 128);
  dctx.strokeStyle = '#26e6ff';
  dctx.lineWidth = 3;
  dctx.strokeRect(4, 4, 248, 120);
  dctx.fillStyle = '#ff5ec4';
  dctx.font = 'bold 18px monospace';
  dctx.fillText('DYNO TELEMETRY • HP', 14, 26);
  // Torque & HP curve
  dctx.beginPath();
  dctx.moveTo(18, 108);
  dctx.quadraticCurveTo(105, 92, 168, 48);
  dctx.quadraticCurveTo(212, 34, 238, 42);
  dctx.strokeStyle = '#5ee68a';
  dctx.lineWidth = 4;
  dctx.stroke();
  dctx.beginPath();
  dctx.moveTo(18, 96);
  dctx.quadraticCurveTo(95, 62, 175, 58);
  dctx.quadraticCurveTo(215, 64, 238, 76);
  dctx.strokeStyle = '#ffca3a';
  dctx.lineWidth = 3;
  dctx.stroke();
  const dynoTex = new THREE.CanvasTexture(dynoCanvas);
  dynoTex.colorSpace = THREE.SRGBColorSpace;

  const dynoStand = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.38, 0.52), metalMat);
  dynoStand.position.set(5.55, 0.69, 1.45);
  const dynoScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 0.36),
    new THREE.MeshBasicMaterial({ map: dynoTex }),
  );
  dynoScreen.position.set(5.19, 1.18, 1.45);
  dynoScreen.rotation.y = -Math.PI / 2;
  g.add(dynoStand, dynoScreen);

  // Glowing neon underglow tube showcase rack on left side pillar
  const neonDemoCols = [0x26e6ff, 0xff2ec4, 0x4dff6a, 0xffca3a];
  const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.65, 1.55), metalMat);
  rackFrame.position.set(-5.78, 1.05, 1.35);
  g.add(rackFrame);
  for (let ni = 0; ni < neonDemoCols.length; ni++) {
    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.09, 1.25),
      new THREE.MeshBasicMaterial({ color: neonDemoCols[ni] }),
    );
    tube.position.set(-5.66, 0.56 + ni * 0.32, 1.35);
    g.add(tube);
  }

  // Illuminated workshop checkered turntable stripes along pad edge
  for (let ci = -3; ci <= 3; ci++) {
    const stripeMat = new THREE.MeshBasicMaterial({
      color: ci % 2 === 0 ? loc.accentHex : 0xffffff,
      transparent: true,
      opacity: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const frontMark = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.24).rotateX(-Math.PI / 2), stripeMat);
    frontMark.position.set(ci * 0.86, 0.075, 4.65);
    const backMark = frontMark.clone();
    backMark.position.z = -4.65;
    g.add(frontMark, backMark);
  }

  // Double-sided custom neon sign
  const tex = buildGarageSignTexture(loc);
  const signFace = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: loc.accentHex,
    emissiveMap: tex,
    emissiveIntensity: 1.15,
    roughness: 0.24,
  });
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.56, 0.24),
    [metalMat, metalMat, metalMat, metalMat, signFace, signFace],
  );
  sign.position.set(0, 5.9, isSpray ? 2.15 : 0);
  g.add(sign);

  // Corner warning lamps + neon roof accent halo
  for (const sx of [-6.4, 6.4]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), accentMat);
    bulb.position.set(sx, 5.75, 0);
    g.add(bulb);
  }

  return g;
}

export function buildAllGarageBays(): THREE.Group {
  const root = new THREE.Group();
  for (const loc of GARAGE_LOCATIONS) {
    root.add(buildGarageBay(loc));
  }
  return root;
}
