import * as THREE from 'three';
import { snapOffRoadToSidewalk } from './city';

export type PropertyCategory = 'safehouse' | 'garage' | 'business';

export interface PropertyDef {
  id: string;
  name: string;
  category: PropertyCategory;
  district: string;
  price: number;
  incomePerCycle: number; // Base daily passive income (USD per Los Santos fiscal day)
  carSlots: number;
  perkLabel: string;
  upgradeBaseCost: number;
  x: number;
  z: number;
}

export interface PropertyItemSnapshot {
  id: string;
  name: string;
  category: PropertyCategory;
  district: string;
  price: number;
  incomePerCycle: number;
  effectiveDailyIncome: number;
  level: number;
  maxLevel: number;
  nextUpgradeCost: number | null;
  perkLabel: string;
  carSlots: number;
  owned: boolean;
  pendingIncome: number;
  x: number;
  z: number;
}

export interface RealEstateEmpireStats {
  dayNumber: number;
  dayProgress: number;
  secondsLeft: number;
  totalDailyIncome: number;
  garageCapacity: number;
  garageDiscountPct: number;
  heistBonusPct: number;
  safehousesOwned: number;
  garagesOwned: number;
  businessesOwned: number;
}

export interface SavedGameState {
  safehouseId: string;
  safehouseName: string;
  cash: number;
  health: number;
  armor: number;
  score: number;
  heistsDone: number;
  x: number;
  z: number;
  yaw: number;
  savedAt: number;
}

export const DAILY_CYCLE_SEC = 28;
export const MAX_PROPERTY_LEVEL = 3;

export const PROPERTIES_CATALOG: PropertyDef[] = [
  // KRYJÓWKI
  {
    id: 'prop_downtown',
    name: 'Apartament Centrum',
    category: 'safehouse',
    district: 'Dzielnica Finansowa',
    price: 4500,
    incomePerCycle: 450,
    carSlots: 2,
    perkLabel: 'Zapis gry, 100% zdrowia i zerowanie pościgu ★',
    upgradeBaseCost: 2200,
    x: 61.8,
    z: -42.2,
  },
  {
    id: 'prop_suburbs',
    name: 'Willa Przedmieścia Rancho',
    category: 'safehouse',
    district: 'Przedmieścia Rancho',
    price: 7500,
    incomePerCycle: 720,
    carSlots: 4,
    perkLabel: 'Zapis gry, pełny pancerz i 4 miejsca na auta',
    upgradeBaseCost: 3400,
    x: -198.2,
    z: -94.2,
  },
  {
    id: 'prop_beach',
    name: 'Penthouse Ocean Drive',
    category: 'safehouse',
    district: 'Ocean Drive / Plaża',
    price: 11200,
    incomePerCycle: 1050,
    carSlots: 4,
    perkLabel: 'Luksusowy zapis, pełny pancerz i bonus VIP',
    upgradeBaseCost: 4800,
    x: 269.8,
    z: 113.8,
  },
  {
    id: 'prop_bunker',
    name: 'Południowy Bunkier Taktyczny',
    category: 'safehouse',
    district: 'Zatoka Palmowa',
    price: 9000,
    incomePerCycle: 860,
    carSlots: 3,
    perkLabel: 'Kryjówka taktyczna, regeneracja i kasowanie ★',
    upgradeBaseCost: 3900,
    x: -42.2,
    z: 217.8,
  },

  // GARAŻE
  {
    id: 'gar_midtown',
    name: 'Garaż Tuningowy Midtown',
    category: 'garage',
    district: 'Lofty Midtown',
    price: 5200,
    incomePerCycle: 500,
    carSlots: 6,
    perkLabel: '+6 miejsc w garażu, auto-naprawa i -6% tuning',
    upgradeBaseCost: 2600,
    x: -94.2,
    z: 113.8,
  },
  {
    id: 'gar_port',
    name: 'Hangar Custom Portowy',
    category: 'garage',
    district: 'Port Przemysłowy',
    price: 6600,
    incomePerCycle: 620,
    carSlots: 6,
    perkLabel: '+6 miejsc w garażu, auto-naprawa i -7% tuning',
    upgradeBaseCost: 3100,
    x: 321.8,
    z: -250.2,
  },
  {
    id: 'gar_vinewood',
    name: 'Skarbiec Kolekcjonera Vinewood',
    category: 'garage',
    district: 'Wzgórza Vinewood',
    price: 8400,
    incomePerCycle: 780,
    carSlots: 8,
    perkLabel: '+8 miejsc w garażu, auto-naprawa i -8% tuning',
    upgradeBaseCost: 3800,
    x: -562.2,
    z: -302.2,
  },
  {
    id: 'gar_skyport',
    name: 'Hangar Lotniczy Skyport',
    category: 'garage',
    district: 'Logistyka Skyport',
    price: 10400,
    incomePerCycle: 940,
    carSlots: 10,
    perkLabel: '+10 miejsc w garażu, auto-naprawa i -10% tuning',
    upgradeBaseCost: 4600,
    x: 685.8,
    z: -614.2,
  },

  // BIZNESY
  {
    id: 'prop_docks',
    name: 'Magazyn Kontrabandy Port',
    category: 'business',
    district: 'Port Przemysłowy',
    price: 6200,
    incomePerCycle: 920,
    carSlots: 3,
    perkLabel: '+12% gotówki z napadów i dostaw',
    upgradeBaseCost: 3200,
    x: 165.8,
    z: -198.2,
  },
  {
    id: 'biz_arcade',
    name: 'Cyber-Arcade i Krypto Hub',
    category: 'business',
    district: 'Chinatown / Małe Tokio',
    price: 8800,
    incomePerCycle: 1140,
    carSlots: 2,
    perkLabel: '+50% pojemności sejfu (do 9 dni dochodu)',
    upgradeBaseCost: 4200,
    x: 165.8,
    z: 9.8,
  },
  {
    id: 'biz_showroom',
    name: 'Salon Luksusowych Aut LS',
    category: 'business',
    district: 'Aleja Cyber / Centrum',
    price: 10500,
    incomePerCycle: 1320,
    carSlots: 5,
    perkLabel: '-15% na lakier i tuning w LS Customs',
    upgradeBaseCost: 4900,
    x: -42.2,
    z: -94.2,
  },
  {
    id: 'biz_club',
    name: 'Klub Nocny Malibu XR',
    category: 'business',
    district: 'Ocean Drive / Wybrzeże',
    price: 12800,
    incomePerCycle: 1650,
    carSlots: 2,
    perkLabel: '+15% dziennego dochodu ze wszystkich biznesów',
    upgradeBaseCost: 5800,
    x: 789.8,
    z: 61.8,
  },
];

const PROP_STORAGE_KEY = 'gtxr_properties_v1';
const SAVE_STORAGE_KEY = 'gtxr_save_v1';

interface PropertyNode {
  def: PropertyDef;
  group: THREE.Group;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  icon: THREE.Mesh;
  trimMat: THREE.MeshStandardMaterial;
}

function getCategoryColors(category: PropertyCategory, owned: boolean): { primary: number; badge: string; unownedTag: string; ownedTag: string } {
  if (category === 'garage') {
    return {
      primary: owned ? 0xffca3a : 0xff9f1c,
      badge: owned ? '#ffca3a' : '#ff9f1c',
      unownedTag: 'GARAŻ • NA SPRZEDAŻ',
      ownedTag: 'GARAŻ • TWÓJ',
    };
  }
  if (category === 'business') {
    return {
      primary: owned ? 0xff42cb : 0x26e6ff,
      badge: owned ? '#ff42cb' : '#26e6ff',
      unownedTag: 'BIZNES • NA SPRZEDAŻ',
      ownedTag: 'BIZNES • AKTYWNY',
    };
  }
  return {
    primary: owned ? 0xffca3a : 0x38e36f,
    badge: owned ? '#ffca3a' : '#5ee68a',
    unownedTag: 'KRYJÓWKA • NA SPRZEDAŻ',
    ownedTag: 'KRYJÓWKA • TWOJA',
  };
}

function createPropertySign(def: PropertyDef, owned: boolean, level: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  const meta = getCategoryColors(def.category, owned);
  ctx.fillStyle = '#0f1622';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = meta.badge;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 100);
  ctx.fillStyle = meta.badge;
  ctx.font = 'bold 31px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  const tierTxt = owned && level > 1 ? ` (POZIOM ${level})` : '';
  ctx.fillText((owned ? meta.ownedTag : meta.unownedTag) + tierTxt, 256, 46);
  ctx.fillStyle = '#eef3fa';
  ctx.font = 'bold 25px "Segoe UI", Arial, sans-serif';
  ctx.fillText(def.name.toUpperCase(), 256, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PropertyManager {
  private group = new THREE.Group();
  private nodes: PropertyNode[] = [];
  private ownedIds = new Set<string>();
  private levels: Record<string, number> = {};
  private pendingIncome: Record<string, number> = {};
  private dayNumber = 1;
  private incomeTimer = 0;
  private animPhase = 0;

  constructor(scene: THREE.Scene) {
    this.loadState();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x202733, roughness: 0.42, metalness: 0.85 });

    for (const def of PROPERTIES_CATALOG) {
      const snapped = snapOffRoadToSidewalk(def.x, def.z);
      def.x = snapped.x;
      def.z = snapped.z;
      const g = new THREE.Group();
      const meta = getCategoryColors(def.category, this.ownedIds.has(def.id));
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.5, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: meta.primary, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
      );
      ring.position.y = 0.06;

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.56, 12, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: meta.primary, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
      );
      beam.position.y = 6;

      const trimMat = new THREE.MeshStandardMaterial({
        color: meta.primary,
        emissive: meta.primary,
        emissiveIntensity: 1.8,
        roughness: 0.25,
      });

      // Sleek sidewalk storefront portal arch (never blocks streets!)
      for (const sx of [-1.7, 1.7]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.24), steelMat);
        post.position.set(sx, 1.8, 0);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.1, 0.28), trimMat);
        strip.position.set(sx > 0 ? sx - 0.12 : sx + 0.12, 1.8, 0);
        g.add(post, strip);
      }
      const header = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 0.34), steelMat);
      header.position.set(0, 3.6, 0);
      g.add(header);

      const signTex = createPropertySign(def, this.ownedIds.has(def.id), this.getLevel(def.id));
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.65,
        roughness: 0.35,
      });
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(3.35, 0.78, 0.18),
        [steelMat, steelMat, steelMat, steelMat, signMat, signMat],
      );
      sign.name = 'safehouseSign';
      sign.position.set(0, 3.85, 0);
      g.add(sign);

      // Distinct floating 3D emblem per real estate category
      const iconGeo: THREE.BufferGeometry =
        def.category === 'business'
          ? new THREE.OctahedronGeometry(0.54, 0)
          : def.category === 'garage'
            ? new THREE.BoxGeometry(0.72, 0.56, 0.72)
            : new THREE.ConeGeometry(0.58, 0.74, 4);
      const icon = new THREE.Mesh(
        iconGeo,
        new THREE.MeshStandardMaterial({
          color: meta.primary,
          emissive: meta.primary,
          emissiveIntensity: 2.0,
          roughness: 0.2,
          metalness: def.category === 'business' ? 0.45 : 0.2,
        }),
      );
      icon.position.y = 2.35;

      g.add(ring, beam, icon);
      g.position.set(def.x, 0.24, def.z);
      this.group.add(g);
      this.nodes.push({ def, group: g, ring, beam, icon, trimMat });
    }

    this.syncVisuals();
    scene.add(this.group);
  }

  private loadState() {
    try {
      const raw = localStorage.getItem(PROP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          owned?: string[];
          pending?: Record<string, number>;
          levels?: Record<string, number>;
          dayNumber?: number;
        };
        if (Array.isArray(parsed.owned)) {
          this.ownedIds = new Set(parsed.owned);
        }
        if (parsed.pending && typeof parsed.pending === 'object') {
          this.pendingIncome = parsed.pending;
        }
        if (parsed.levels && typeof parsed.levels === 'object') {
          this.levels = parsed.levels;
        }
        if (typeof parsed.dayNumber === 'number' && parsed.dayNumber >= 1) {
          this.dayNumber = Math.floor(parsed.dayNumber);
        }
      }
    } catch {
      this.ownedIds = new Set();
      this.pendingIncome = {};
      this.levels = {};
      this.dayNumber = 1;
    }
  }

  private persistState() {
    try {
      localStorage.setItem(
        PROP_STORAGE_KEY,
        JSON.stringify({
          owned: Array.from(this.ownedIds),
          pending: this.pendingIncome,
          levels: this.levels,
          dayNumber: this.dayNumber,
        }),
      );
    } catch {
      // Ignore quota errors
    }
  }

  private syncVisuals() {
    for (const n of this.nodes) {
      const owned = this.ownedIds.has(n.def.id);
      const lvl = this.getLevel(n.def.id);
      const meta = getCategoryColors(n.def.category, owned);
      (n.ring.material as THREE.MeshBasicMaterial).color.setHex(meta.primary);
      (n.beam.material as THREE.MeshBasicMaterial).color.setHex(meta.primary);
      const mat = n.icon.material as THREE.MeshStandardMaterial;
      mat.color.setHex(meta.primary);
      mat.emissive.setHex(meta.primary);
      n.trimMat.color.setHex(meta.primary);
      n.trimMat.emissive.setHex(meta.primary);
      const signMesh = n.group.getObjectByName('safehouseSign') as THREE.Mesh | undefined;
      if (signMesh && Array.isArray(signMesh.material)) {
        const face = signMesh.material[4] as THREE.MeshStandardMaterial;
        const nextTex = createPropertySign(n.def, owned, lvl);
        face.map?.dispose();
        face.map = nextTex;
        face.emissiveMap = nextTex;
        face.needsUpdate = true;
      }
    }
  }

  public getLevel(id: string): number {
    return Math.max(1, Math.min(MAX_PROPERTY_LEVEL, this.levels[id] ?? 1));
  }

  public getUpgradeCost(id: string): number | null {
    const def = this.getById(id);
    if (!def || !this.ownedIds.has(id)) return null;
    const lvl = this.getLevel(id);
    if (lvl >= MAX_PROPERTY_LEVEL) return null;
    return Math.round(def.upgradeBaseCost * (lvl === 1 ? 1.0 : 1.65));
  }

  public getEffectiveDailyIncome(id: string): number {
    const def = this.getById(id);
    if (!def) return 0;
    const lvl = this.getLevel(id);
    const tierMult = lvl === 1 ? 1.0 : lvl === 2 ? 1.45 : 1.95;
    const clubMult = this.ownedIds.has('biz_club') ? 1.15 : 1.0;
    return Math.round(def.incomePerCycle * tierMult * clubMult);
  }

  public getEffectiveCarSlots(id: string): number {
    const def = this.getById(id);
    if (!def) return 0;
    const lvl = this.getLevel(id);
    return def.carSlots + (lvl - 1) * (def.category === 'garage' ? 2 : 1);
  }

  public getGarageCapacity(): number {
    let total = 6; // Base street parking capacity
    for (const id of this.ownedIds) {
      total += this.getEffectiveCarSlots(id);
    }
    return total;
  }

  public getEmpireStats(): RealEstateEmpireStats {
    let totalDailyIncome = 0;
    let safehousesOwned = 0;
    let garagesOwned = 0;
    let businessesOwned = 0;
    let garageDiscount = 0;

    for (const id of this.ownedIds) {
      const def = this.getById(id);
      if (!def) continue;
      totalDailyIncome += this.getEffectiveDailyIncome(id);
      if (def.category === 'safehouse') safehousesOwned += 1;
      else if (def.category === 'garage') {
        garagesOwned += 1;
        garageDiscount += 0.06 + (this.getLevel(id) - 1) * 0.02;
      } else if (def.category === 'business') {
        businessesOwned += 1;
      }
    }
    if (this.ownedIds.has('biz_showroom')) {
      garageDiscount += 0.15;
    }
    garageDiscount = Math.min(0.4, garageDiscount);

    const heistBonus = this.ownedIds.has('prop_docks') ? 12 + (this.getLevel('prop_docks') - 1) * 4 : 0;
    const dayProgress = this.ownedIds.size > 0 ? Math.min(1, this.incomeTimer / DAILY_CYCLE_SEC) : 0;
    const secondsLeft = this.ownedIds.size > 0 ? Math.max(0, Math.ceil(DAILY_CYCLE_SEC - this.incomeTimer)) : DAILY_CYCLE_SEC;

    return {
      dayNumber: this.dayNumber,
      dayProgress,
      secondsLeft,
      totalDailyIncome,
      garageCapacity: this.getGarageCapacity(),
      garageDiscountPct: Math.round(garageDiscount * 100),
      heistBonusPct: heistBonus,
      safehousesOwned,
      garagesOwned,
      businessesOwned,
    };
  }

  public isOwned(id: string): boolean {
    return this.ownedIds.has(id);
  }

  public getOwnedCount(): number {
    return this.ownedIds.size;
  }

  public getById(id: string): PropertyDef | undefined {
    return PROPERTIES_CATALOG.find((p) => p.id === id);
  }

  public getNearest(x: number, z: number, maxDist = 7.2): PropertyDef | null {
    let best: PropertyDef | null = null;
    let bestDist = maxDist;
    for (const def of PROPERTIES_CATALOG) {
      const d = Math.hypot(def.x - x, def.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = def;
      }
    }
    return best;
  }

  public buy(id: string): PropertyDef | null {
    const def = this.getById(id);
    if (!def || this.ownedIds.has(id)) return null;
    this.ownedIds.add(id);
    this.levels[id] = 1;
    this.pendingIncome[id] = this.pendingIncome[id] ?? 0;
    this.syncVisuals();
    this.persistState();
    return def;
  }

  public upgrade(id: string): { def: PropertyDef; newLevel: number; cost: number } | null {
    const def = this.getById(id);
    const cost = this.getUpgradeCost(id);
    if (!def || cost === null) return null;
    const nextLvl = this.getLevel(id) + 1;
    this.levels[id] = nextLvl;
    this.syncVisuals();
    this.persistState();
    return { def, newLevel: nextLvl, cost };
  }

  public collect(id: string): number {
    const amt = this.pendingIncome[id] ?? 0;
    if (amt <= 0) return 0;
    this.pendingIncome[id] = 0;
    this.persistState();
    return amt;
  }

  public collectAll(): number {
    let total = 0;
    for (const id of this.ownedIds) {
      total += this.pendingIncome[id] ?? 0;
      this.pendingIncome[id] = 0;
    }
    if (total > 0) this.persistState();
    return total;
  }

  public getTotalPending(): number {
    let total = 0;
    for (const id of this.ownedIds) {
      total += this.pendingIncome[id] ?? 0;
    }
    return total;
  }

  public saveGame(state: SavedGameState) {
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  public loadSavedGame(): SavedGameState | null {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as SavedGameState;
    } catch {
      return null;
    }
  }

  public update(dt: number, onDailyTick?: (totalAdded: number, dayNumber: number) => void) {
    this.animPhase += dt;
    for (const n of this.nodes) {
      n.icon.rotation.y += dt * (n.def.category === 'business' ? 1.85 : 1.45);
      n.icon.position.y = 3.15 + Math.sin(this.animPhase * 2.6 + n.def.x * 0.05) * 0.28;
      const owned = this.ownedIds.has(n.def.id);
      const hasCash = owned && (this.pendingIncome[n.def.id] ?? 0) > 0;
      const pulse = 1 + Math.sin(this.animPhase * (hasCash ? 6.5 : 3.0)) * (hasCash ? 0.14 : 0.06);
      n.ring.scale.setScalar(pulse);
    }

    if (this.ownedIds.size === 0) return;
    this.incomeTimer += dt;
    if (this.incomeTimer >= DAILY_CYCLE_SEC) {
      this.incomeTimer -= DAILY_CYCLE_SEC;
      this.dayNumber += 1;
      const maxDaysCap = this.ownedIds.has('biz_arcade') ? 9 : 6;
      let added = 0;
      for (const id of this.ownedIds) {
        const daily = this.getEffectiveDailyIncome(id);
        if (daily <= 0) continue;
        const maxVault = daily * maxDaysCap;
        const curr = this.pendingIncome[id] ?? 0;
        if (curr < maxVault) {
          const next = Math.min(maxVault, curr + daily);
          added += next - curr;
          this.pendingIncome[id] = next;
        }
      }
      this.persistState();
      if (added > 0) {
        onDailyTick?.(added, this.dayNumber);
      }
    }
  }

  public getList(): PropertyItemSnapshot[] {
    return PROPERTIES_CATALOG.map((d) => ({
      id: d.id,
      name: d.name,
      category: d.category,
      district: d.district,
      price: d.price,
      incomePerCycle: d.incomePerCycle,
      effectiveDailyIncome: this.getEffectiveDailyIncome(d.id),
      level: this.getLevel(d.id),
      maxLevel: MAX_PROPERTY_LEVEL,
      nextUpgradeCost: this.getUpgradeCost(d.id),
      perkLabel: d.perkLabel,
      carSlots: this.getEffectiveCarSlots(d.id),
      owned: this.ownedIds.has(d.id),
      pendingIncome: this.pendingIncome[d.id] ?? 0,
      x: d.x,
      z: d.z,
    }));
  }

  public dispose() {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}
