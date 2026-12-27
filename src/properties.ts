import * as THREE from 'three';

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
  // SAFEHOUSES
  {
    id: 'prop_downtown',
    name: 'Apartament Downtown',
    category: 'safehouse',
    district: 'Centrum Finansowe',
    price: 4500,
    incomePerCycle: 450,
    carSlots: 2,
    perkLabel: 'Zapis gry, leczenie 100% & zerowanie ★',
    upgradeBaseCost: 2200,
    x: 52,
    z: -52,
  },
  {
    id: 'prop_suburbs',
    name: 'Willa na Przedmieściach',
    category: 'safehouse',
    district: 'Przedmieścia Rancho',
    price: 7500,
    incomePerCycle: 720,
    carSlots: 4,
    perkLabel: 'Zapis gry, regeneracja pancerza & 4 miejsca',
    upgradeBaseCost: 3400,
    x: -208,
    z: -104,
  },
  {
    id: 'prop_beach',
    name: 'Penthouse przy Plaży',
    category: 'safehouse',
    district: 'Ocean Drive / Plaża',
    price: 11200,
    incomePerCycle: 1050,
    carSlots: 4,
    perkLabel: 'Luksusowy zapis gry, pełny pancerz & VIP',
    upgradeBaseCost: 4800,
    x: 260,
    z: 104,
  },
  {
    id: 'prop_bunker',
    name: 'Bunkier Południowy',
    category: 'safehouse',
    district: 'Zatoka Palm',
    price: 9000,
    incomePerCycle: 860,
    carSlots: 3,
    perkLabel: 'Kryjówka taktyczna, regeneracja & szybki reset ★',
    upgradeBaseCost: 3900,
    x: -52,
    z: 208,
  },

  // GARAGES
  {
    id: 'gar_midtown',
    name: 'Garaż Midtown Tuning',
    category: 'garage',
    district: 'Midtown Lofts',
    price: 5200,
    incomePerCycle: 500,
    carSlots: 6,
    perkLabel: '+6 miejsc w garażu, auto-naprawa & -6% tuning',
    upgradeBaseCost: 2600,
    x: -104,
    z: 104,
  },
  {
    id: 'gar_port',
    name: 'Hangar Warsztatowy Port',
    category: 'garage',
    district: 'Port Przemysłowy',
    price: 6600,
    incomePerCycle: 620,
    carSlots: 6,
    perkLabel: '+6 miejsc w garażu, auto-naprawa & -7% tuning',
    upgradeBaseCost: 3100,
    x: 312,
    z: -260,
  },
  {
    id: 'gar_vinewood',
    name: 'Garaż Kolekcjonerski Vinewood',
    category: 'garage',
    district: 'Wzgórza Vinewood',
    price: 8400,
    incomePerCycle: 780,
    carSlots: 8,
    perkLabel: '+8 miejsc w garażu, auto-naprawa & -8% tuning',
    upgradeBaseCost: 3800,
    x: -572,
    z: -312,
  },
  {
    id: 'gar_skyport',
    name: 'Hangar Lotniczy Skyport',
    category: 'garage',
    district: 'Skyport Logistyka',
    price: 10400,
    incomePerCycle: 940,
    carSlots: 10,
    perkLabel: '+10 miejsc w garażu, auto-naprawa & -10% tuning',
    upgradeBaseCost: 4600,
    x: 676,
    z: -624,
  },

  // BUSINESSES
  {
    id: 'prop_docks',
    name: 'Magazyn Kontrabandy w Dokach',
    category: 'business',
    district: 'Port Przemysłowy',
    price: 6200,
    incomePerCycle: 920,
    carSlots: 3,
    perkLabel: '+12% premii gotówki za napady i dostawy',
    upgradeBaseCost: 3200,
    x: 156,
    z: -208,
  },
  {
    id: 'biz_arcade',
    name: 'Cyber-Arcade & Krypto Hub',
    category: 'business',
    district: 'Chinatown / Little Tokyo',
    price: 8800,
    incomePerCycle: 1140,
    carSlots: 2,
    perkLabel: '+50% pojemności sejfów (do 9 dni akumulacji)',
    upgradeBaseCost: 4200,
    x: 156,
    z: 0,
  },
  {
    id: 'biz_showroom',
    name: 'Salon Luksusowych Aut LS',
    category: 'business',
    district: 'Cyber Strip / Centrum',
    price: 10500,
    incomePerCycle: 1320,
    carSlots: 5,
    perkLabel: '-15% kosztów lakieru i części w LS Customs',
    upgradeBaseCost: 4900,
    x: -52,
    z: -104,
  },
  {
    id: 'biz_club',
    name: 'Klub Nocny Malibu XR',
    category: 'business',
    district: 'Ocean Drive / Wybrzeże',
    price: 12800,
    incomePerCycle: 1650,
    carSlots: 2,
    perkLabel: '+15% dziennego dochodu całego imperium',
    upgradeBaseCost: 5800,
    x: 780,
    z: 52,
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
      ownedTag: 'GARAŻ • POSIADANY',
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
    ownedTag: 'KRYJÓWKA • POSIADANA',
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
  const tierTxt = owned && level > 1 ? ` (TIER ${level})` : '';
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
      const g = new THREE.Group();
      const meta = getCategoryColors(def.category, this.ownedIds.has(def.id));
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.4, 3.25, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: meta.primary, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
      );
      ring.position.y = 0.09;

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.92, 18, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: meta.primary, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
      );
      beam.position.y = 9;

      const trimMat = new THREE.MeshStandardMaterial({
        color: meta.primary,
        emissive: meta.primary,
        emissiveIntensity: 1.8,
        roughness: 0.25,
      });

      // Composite drive-in arch canopy customized by category
      for (const sx of [-4.9, 4.9]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.38, 4.6, 0.38), steelMat);
        post.position.set(sx, 2.3, 0);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.8, 0.42), trimMat);
        strip.position.set(sx > 0 ? sx - 0.19 : sx + 0.19, 2.3, 0);
        g.add(post, strip);
      }
      const header = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.34, 0.46), steelMat);
      header.position.set(0, 4.6, 0);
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
        new THREE.BoxGeometry(5.8, 1.28, 0.22),
        [steelMat, steelMat, steelMat, steelMat, signMat, signMat],
      );
      sign.name = 'safehouseSign';
      sign.position.set(0, 4.82, 0);
      g.add(sign);

      // Distinct floating 3D emblem per real estate category
      const iconGeo: THREE.BufferGeometry =
        def.category === 'business'
          ? new THREE.OctahedronGeometry(0.86, 0)
          : def.category === 'garage'
            ? new THREE.BoxGeometry(1.1, 0.85, 1.1)
            : new THREE.ConeGeometry(0.9, 1.1, 4);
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
      icon.position.y = 3.1;

      g.add(ring, beam, icon);
      g.position.set(def.x, 0, def.z);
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
