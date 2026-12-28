import * as THREE from 'three';
import { snapOffRoadToSidewalk } from './city';
import type { WeaponId } from './types';

export type GangFaction =
  | 'ballas'
  | 'vagos'
  | 'families'
  | 'cartel'
  | 'triad'
  | 'yakuza'
  | 'lost'
  | 'marabunta'
  | 'aztecas'
  | 'diablos'
  | 'syndicate'
  | 'coast'
  | 'player';

export type TerritoryPerkId =
  | 'cash_boost'
  | 'hp_regen'
  | 'fast_reload'
  | 'armor_regen'
  | 'wanted_decay'
  | 'nitro_boost'
  | 'damage_boost'
  | 'vehicle_armor'
  | 'mag_boost'
  | 'garage_discount'
  | 'ammo_drop';

export interface ActiveTerritoryPerks {
  cashMult: number;       // 1.0 + boosts
  hpRegenPerSec: number;  // passive HP/s out of combat
  reloadMult: number;     // <= 1.0
  armorRegenAmt: number;  // armor restored per 35s cycle
  wantedDecayMult: number;// >= 1.0
  nitroRechargeMult: number; // >= 1.0
  damageMult: number;     // >= 1.0
  vehicleDmgMult: number; // <= 1.0
  magSizeMult: number;    // >= 1.0
  garageDiscount: number; // 0..0.35
  supplyIntervalMult: number; // <= 1.0
  summary: Array<{ icon: string; label: string; color: string }>;
}

export interface TerritoryBlip {
  id: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  name: string;
  faction: string;
  perkLabel: string;
  perkIcon: string;
  weaponDrop: WeaponId;
  reward: number;
  owned: boolean;
  contested: boolean;
  underAttack?: boolean;
}

export interface ActiveTurfWar {
  id: string;
  name: string;
  faction: string;
  color: string;
  progress: number; // 0..1
  wave: number;
  maxWaves: number;
  enemiesAlive: number;
  bossAlive: boolean;
  underAttack: boolean;
  defenseTimer: number;
  perkLabel: string;
  perkIcon: string;
  weaponDrop: WeaponId;
  reward: number;
}

interface TerritoryDef {
  id: string;
  name: string;
  faction: Exclude<GangFaction, 'player'>;
  factionLabel: string;
  colorHex: number;
  colorCss: string;
  x: number;
  z: number;
  radius: number;
  reward: number;
  initialDefenders: number;
  perkId: TerritoryPerkId;
  perkLabel: string;
  perkIcon: string;
  weaponDrop: WeaponId;
}

interface GangFighter {
  mesh: THREE.Group;
  shirtMat: THREE.MeshStandardMaterial;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  bossRing?: THREE.Mesh;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  burstLeft: number;
  telegraphTimer: number;
  staggerTimer: number;
  muzzleTimer: number;
  strafePhase: number;
  strafeDir: number;
  hitFlash: number;
  alive: boolean;
  walkPhase: number;
  isReinforcement: boolean;
  isBoss: boolean;
  isAlly: boolean;
}

interface EnemyTracer {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

interface TerritoryRuntime {
  def: TerritoryDef;
  owner: GangFaction;
  progress: number; // 0..1
  contested: boolean;
  underAttack: boolean;
  defenseTimer: number;
  wave: number;
  maxWaves: number;
  reinforceTimer: number;
  waveDropSpawned: boolean;
  supplyTimer: number;
  fighters: GangFighter[];
  allies: GangFighter[];
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  fillMesh: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
  beaconMesh: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  pulseRingMesh: THREE.Mesh;
  pulseRingMat: THREE.MeshBasicMaterial;
  flagMesh: THREE.Mesh;
  flagMat: THREE.MeshStandardMaterial;
  poleGroup: THREE.Group;
}

const PLAYER_COLOR_HEX = 0x3dff9e;
const PLAYER_COLOR_CSS = '#3dff9e';
const RAID_COLOR_HEX = 0xff2e44;

const TERRITORY_DEFS: TerritoryDef[] = [
  {
    id: 'vice_plaza',
    name: 'VICE PLAZA',
    faction: 'diablos',
    factionLabel: 'SHARKS',
    colorHex: 0xff2e88,
    colorCss: '#ff2e88',
    x: 26,
    z: -26,
    radius: 21,
    reward: 1200,
    initialDefenders: 4,
    perkId: 'cash_boost',
    perkLabel: '+25% HARACZU',
    perkIcon: '$',
    weaponDrop: 'smg',
  },
  {
    id: 'grove',
    name: 'GROVE PLAZA',
    faction: 'ballas',
    factionLabel: 'BALLAS',
    colorHex: 0xb048ff,
    colorCss: '#b048ff',
    x: -104,
    z: 104,
    radius: 23,
    reward: 1500,
    initialDefenders: 3,
    perkId: 'hp_regen',
    perkLabel: 'REGEN. HP',
    perkIcon: '+',
    weaponDrop: 'shotgun',
  },
  {
    id: 'east_ls',
    name: 'WSCHODNIE LOS SANTOS',
    faction: 'vagos',
    factionLabel: 'VAGOS',
    colorHex: 0xffbe24,
    colorCss: '#ffbe24',
    x: 104,
    z: 156,
    radius: 23,
    reward: 1800,
    initialDefenders: 4,
    perkId: 'fast_reload',
    perkLabel: 'SZYBKIE PRZEŁAD.',
    perkIcon: 'R',
    weaponDrop: 'smg',
  },
  {
    id: 'vinewood',
    name: 'POŁUDNIOWE VINEWOOD',
    faction: 'families',
    factionLabel: 'FAMILIES',
    colorHex: 0x3ee07a,
    colorCss: '#3ee07a',
    x: -156,
    z: -104,
    radius: 23,
    reward: 2000,
    initialDefenders: 4,
    perkId: 'armor_regen',
    perkLabel: 'PANCERZ +25%/35s',
    perkIcon: 'A',
    weaponDrop: 'rifle',
  },
  {
    id: 'downtown_cartel',
    name: 'SERCE CENTRUM',
    faction: 'cartel',
    factionLabel: 'KARTEL',
    colorHex: 0xff3f4a,
    colorCss: '#ff3f4a',
    x: 0,
    z: -156,
    radius: 25,
    reward: 2500,
    initialDefenders: 4,
    perkId: 'wanted_decay',
    perkLabel: 'SZYBSZA UCIECZKA ★',
    perkIcon: '★',
    weaponDrop: 'rifle',
  },
  {
    id: 'chinatown',
    name: 'ZATOKA CHINATOWN',
    faction: 'triad',
    factionLabel: 'TRIADA',
    colorHex: 0x2ee4ff,
    colorCss: '#2ee4ff',
    x: 208,
    z: -104,
    radius: 24,
    reward: 2200,
    initialDefenders: 4,
    perkId: 'nitro_boost',
    perkLabel: 'NITRO +35%',
    perkIcon: 'N',
    weaponDrop: 'katana',
  },
  {
    id: 'little_tokyo',
    name: 'LITTLE TOKYO',
    faction: 'yakuza',
    factionLabel: 'YAKUZA',
    colorHex: 0xff52a8,
    colorCss: '#ff52a8',
    x: 364,
    z: -104,
    radius: 25,
    reward: 2800,
    initialDefenders: 4,
    perkId: 'damage_boost',
    perkLabel: 'OBRAŻENIA +20%',
    perkIcon: '⚔',
    weaponDrop: 'katana',
  },
  {
    id: 'industrial_docks',
    name: 'DOKI PRZEMYSŁOWE',
    faction: 'lost',
    factionLabel: 'LOST MC',
    colorHex: 0xff7b29,
    colorCss: '#ff7b29',
    x: 468,
    z: -364,
    radius: 28,
    reward: 3200,
    initialDefenders: 5,
    perkId: 'vehicle_armor',
    perkLabel: 'PANCERZ AUTA +30%',
    perkIcon: 'V',
    weaponDrop: 'shotgun',
  },
  {
    id: 'westside_canyon',
    name: 'ZACHODNI KANION',
    faction: 'marabunta',
    factionLabel: 'MARABUNTA',
    colorHex: 0x3b82f6,
    colorCss: '#3b82f6',
    x: -468,
    z: 208,
    radius: 26,
    reward: 2700,
    initialDefenders: 4,
    perkId: 'mag_boost',
    perkLabel: 'MAGAZYNEK +30%',
    perkIcon: 'M',
    weaponDrop: 'rifle',
  },
  {
    id: 'vinewood_hills',
    name: 'WZGÓRZA VINEWOOD',
    faction: 'syndicate',
    factionLabel: 'SYNDYKAT',
    colorHex: 0xe2e8f0,
    colorCss: '#e2e8f0',
    x: -676,
    z: -312,
    radius: 28,
    reward: 3600,
    initialDefenders: 5,
    perkId: 'garage_discount',
    perkLabel: 'GARAŻ -30%',
    perkIcon: 'G',
    weaponDrop: 'rpg',
  },
  {
    id: 'rancho_south',
    name: 'POŁUDNIOWE RANCHO',
    faction: 'aztecas',
    factionLabel: 'AZTECAS',
    colorHex: 0x14b8a6,
    colorCss: '#14b8a6',
    x: -260,
    z: 572,
    radius: 26,
    reward: 2900,
    initialDefenders: 4,
    perkId: 'ammo_drop',
    perkLabel: 'SZYBSZE ZRZUTY',
    perkIcon: '📦',
    weaponDrop: 'shotgun',
  },
  {
    id: 'el_diablo_flats',
    name: 'EL DIABLO FLATS',
    faction: 'diablos',
    factionLabel: 'DIABLOS',
    colorHex: 0xef4444,
    colorCss: '#ef4444',
    x: 364,
    z: 572,
    radius: 27,
    reward: 3100,
    initialDefenders: 5,
    perkId: 'damage_boost',
    perkLabel: 'OBRAŻENIA +15%',
    perkIcon: '⚔',
    weaponDrop: 'rpg',
  },
  {
    id: 'ocean_drive_strip',
    name: 'PAS OCEAN DRIVE',
    faction: 'coast',
    factionLabel: 'KRÓLOWIE WYBRZEŻA',
    colorHex: 0xf472b6,
    colorCss: '#f472b6',
    x: 780,
    z: -156,
    radius: 28,
    reward: 3800,
    initialDefenders: 5,
    perkId: 'cash_boost',
    perkLabel: 'HARACZ +$500',
    perkIcon: '$',
    weaponDrop: 'rifle',
  },
];

export interface GangCallbacks {
  onPlayerDamage: (amount: number) => void;
  onGangsterShot: () => void;
  onGangsterKilled: (rewardCash: number, scoreBonus: number, x: number, y: number, z: number, isBoss?: boolean) => void;
  onTerritoryCaptured: (name: string, faction: string, reward: number, perkLabel: string, weaponDrop: WeaponId, x: number, z: number) => void;
  onTerritoryDefended?: (name: string, faction: string, reward: number) => void;
  onTerritoryLost?: (name: string, faction: string) => void;
  onTerritoryUnderAttack?: (name: string, faction: string, x: number, z: number) => void;
  onWaveIncoming: (name: string, wave: number, maxWaves: number, hasBoss: boolean) => void;
  onWarStarted: (name: string, faction: string, colorCss: string, perkLabel: string) => void;
  onWeaponDrop?: (weaponId: WeaponId, x: number, z: number, reason: string) => void;
  onProtectionIncome: (amount: number) => void;
}

export class GangTerritoryManager {
  private scene: THREE.Scene;
  private group = new THREE.Group();
  private territories: TerritoryRuntime[] = [];
  private tracers: EnemyTracer[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private skinMat = new THREE.MeshStandardMaterial({ color: 0xc68e68, roughness: 0.72, metalness: 0.04 });
  private pantsMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.85, metalness: 0.05 });
  private shoeMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.55, metalness: 0.1 });
  private gunMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.36, metalness: 0.85 });
  private poleMat = new THREE.MeshStandardMaterial({ color: 0x8b94a2, roughness: 0.35, metalness: 0.8 });
  private goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd14a,
    emissive: 0xff9a1f,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.88,
  });
  private tracerGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 5).rotateX(Math.PI / 2);
  private tracerMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.92 });
  private allyTracerMat = new THREE.MeshBasicMaterial({ color: 0x3dff9e, transparent: true, opacity: 0.92 });
  private muzzleGeo = new THREE.SphereGeometry(0.14, 6, 6);
  private muzzleMat = new THREE.MeshBasicMaterial({ color: 0xffe48a });
  private shockGeo = new THREE.RingGeometry(0.9, 1.35, 36).rotateX(-Math.PI / 2);
  private incomeTimer = 45;
  private raidTimer = 115;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.scene.add(this.group);
    this.buildTerritories();
  }

  private buildTerritories() {
    for (const def of TERRITORY_DEFS) {
      const snapped = snapOffRoadToSidewalk(def.x, def.z);
      def.x = snapped.x;
      def.z = snapped.z;
      const ringGeo = new THREE.RingGeometry(def.radius - 0.9, def.radius, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: def.colorHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(def.x, 0.075, def.z);
      this.group.add(ringMesh);

      const fillGeo = new THREE.CircleGeometry(def.radius - 0.9, 48);
      fillGeo.rotateX(-Math.PI / 2);
      const fillMat = new THREE.MeshBasicMaterial({
        color: def.colorHex,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const fillMesh = new THREE.Mesh(fillGeo, fillMat);
      fillMesh.position.set(def.x, 0.068, def.z);
      this.group.add(fillMesh);

      // Rising pulsing ring inside contested/attacked zones
      const pulseRingGeo = new THREE.RingGeometry(def.radius * 0.88, def.radius * 0.96, 48);
      pulseRingGeo.rotateX(-Math.PI / 2);
      const pulseRingMat = new THREE.MeshBasicMaterial({
        color: def.colorHex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pulseRingMesh = new THREE.Mesh(pulseRingGeo, pulseRingMat);
      pulseRingMesh.position.set(def.x, 1.5, def.z);
      this.group.add(pulseRingMesh);

      // Vertical translucent beacon column signaling territory center from afar (always off streets!)
      const beaconGeo = new THREE.CylinderGeometry(0.65, 0.92, 30, 16, 1, true);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: def.colorHex,
        transparent: true,
        opacity: 0.11,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
      beaconMesh.position.set(def.x, 15.24, def.z);
      this.group.add(beaconMesh);

      // Central faction flag totem on a small concrete plinth (stands cleanly on the sidewalk/park)
      const poleGroup = new THREE.Group();
      poleGroup.position.set(def.x, 0.24, def.z);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 0.35, 10), this.poleMat);
      plinth.position.y = 0.175;
      poleGroup.add(plinth);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 8.0, 8), this.poleMat);
      pole.position.y = 4.0;
      poleGroup.add(pole);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), this.goldMat);
      finial.position.y = 8.1;
      poleGroup.add(finial);

      const flagMat = new THREE.MeshStandardMaterial({
        color: def.colorHex,
        emissive: def.colorHex,
        emissiveIntensity: 0.45,
        roughness: 0.55,
        side: THREE.DoubleSide,
      });
      const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.55), flagMat);
      flagMesh.position.set(1.42, 7.0, 0);
      poleGroup.add(flagMesh);
      this.group.add(poleGroup);

      const runtime: TerritoryRuntime = {
        def,
        owner: def.faction,
        progress: 0,
        contested: false,
        underAttack: false,
        defenseTimer: 0,
        wave: 0,
        maxWaves: 3,
        reinforceTimer: 0,
        waveDropSpawned: false,
        supplyTimer: 55,
        fighters: [],
        allies: [],
        ringMesh,
        ringMat,
        fillMesh,
        fillMat,
        beaconMesh,
        beaconMat,
        pulseRingMesh,
        pulseRingMat,
        flagMesh,
        flagMat,
        poleGroup,
      };
      this.spawnWave(runtime, def.initialDefenders, false, false, false);
      this.territories.push(runtime);
    }
  }

  private spawnShockwave(x: number, z: number, colorHex: number, endScale = 24) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockGeo, mat);
    mesh.position.set(x, 0.25, z);
    this.group.add(mesh);
    this.shockwaves.push({
      mesh,
      mat,
      age: 0,
      maxAge: 1.05,
      startScale: 1.0,
      endScale,
    });
  }

  private createFighterMesh(
    factionColor: number,
    isReinforcement: boolean,
    isBoss: boolean,
    isAlly: boolean,
  ): GangFighter {
    const g = new THREE.Group();
    const scale = isBoss ? 1.24 : 1.0;
    g.scale.setScalar(scale);

    const shirtMat = new THREE.MeshStandardMaterial({
      color: factionColor,
      emissive: isAlly ? 0x0f5c35 : isBoss ? 0x3b1010 : 0x000000,
      emissiveIntensity: isAlly || isBoss ? 0.3 : 0,
      roughness: 0.6,
      metalness: isBoss ? 0.22 : 0.08,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0xffd14a : factionColor,
      emissive: isBoss ? 0xffaa22 : factionColor,
      emissiveIntensity: isBoss ? 0.65 : 0.32,
      roughness: 0.4,
    });

    // Legs
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.15, 0.85, 0);
    const llMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), this.pantsMat);
    llMesh.position.y = -0.39;
    const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.32), this.shoeMat);
    lShoe.position.set(0, -0.78, 0.04);
    leftLeg.add(llMesh, lShoe);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.15, 0.85, 0);
    const rlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), this.pantsMat);
    rlMesh.position.y = -0.39;
    const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.32), this.shoeMat);
    rShoe.position.set(0, -0.78, 0.04);
    rightLeg.add(rlMesh, rShoe);

    // Torso + Boss tactical pauldrons
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.7, 0.34), shirtMat);
    torso.position.y = 1.18;
    g.add(leftLeg, rightLeg, torso);

    if (isBoss) {
      const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.38), this.goldMat);
      pauldronL.position.set(-0.37, 1.46, 0);
      const pauldronR = pauldronL.clone();
      pauldronR.position.x = 0.37;
      g.add(pauldronL, pauldronR);
    }

    // Head + faction bandana
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), this.skinMat);
    head.position.y = 1.72;
    const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.11, 10), bandMat);
    bandana.position.y = 1.8;
    g.add(head, bandana);

    let bossRing: THREE.Mesh | undefined;
    if (isBoss) {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.035, 6, 16).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffd14a }),
      );
      crown.position.y = 2.08;
      g.add(crown);

      bossRing = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.08, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0xffcf40,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        }),
      );
      bossRing.position.y = 0.09;
      g.add(bossRing);
    }

    // Arms + weapon
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.37, 1.44, 0);
    const laMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 0.17), shirtMat);
    laMesh.position.y = -0.25;
    leftArm.add(laMesh);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.37, 1.44, 0);
    const raMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 0.17), shirtMat);
    raMesh.position.y = -0.25;
    const gunLen = isBoss ? 0.68 : isReinforcement || isAlly ? 0.52 : 0.34;
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(isBoss ? 0.11 : 0.08, isBoss ? 0.13 : 0.1, gunLen),
      this.gunMat,
    );
    gun.position.set(0, -0.45, gunLen * 0.55);
    const muzzleFlash = new THREE.Mesh(this.muzzleGeo, this.muzzleMat);
    muzzleFlash.position.set(0, -0.45, gunLen * 1.1 + 0.04);
    muzzleFlash.visible = false;
    rightArm.add(raMesh, gun, muzzleFlash);
    rightArm.rotation.x = -1.35;

    g.add(leftArm, rightArm);

    const maxHp = isBoss ? 250 : isAlly ? 115 : isReinforcement ? 105 : 75;
    return {
      mesh: g,
      shirtMat,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      muzzleFlash,
      bossRing,
      pos: new THREE.Vector3(),
      yaw: 0,
      hp: maxHp,
      maxHp,
      fireCooldown: 0.7 + Math.random() * 1.0,
      burstLeft: 0,
      telegraphTimer: 0,
      staggerTimer: 0,
      muzzleTimer: 0,
      strafePhase: Math.random() * Math.PI * 2,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      hitFlash: 0,
      alive: true,
      walkPhase: 0,
      isReinforcement,
      isBoss,
      isAlly,
    };
  }

  private spawnWave(
    tr: TerritoryRuntime,
    count: number,
    isReinforcement: boolean,
    withBoss: boolean,
    isAlly: boolean,
  ) {
    const baseR = isReinforcement ? tr.def.radius * 0.92 : tr.def.radius * 0.5;
    const colorHex = isAlly ? PLAYER_COLOR_HEX : tr.def.colorHex;
    const total = count + (withBoss ? 1 : 0);
    for (let i = 0; i < total; i++) {
      const bossSlot = withBoss && i === total - 1;
      const ang = (i / Math.max(1, total)) * Math.PI * 2 + Math.random() * 0.85;
      const r = isReinforcement ? baseR : bossSlot ? 2.5 : 5 + Math.random() * baseR;
      const fighter = this.createFighterMesh(colorHex, isReinforcement, bossSlot, isAlly);
      fighter.pos.set(tr.def.x + Math.cos(ang) * r, 0, tr.def.z + Math.sin(ang) * r);
      fighter.mesh.position.copy(fighter.pos);
      this.group.add(fighter.mesh);
      if (isAlly) {
        tr.allies.push(fighter);
      } else {
        tr.fighters.push(fighter);
      }
    }
  }

  private clearAllies(tr: TerritoryRuntime) {
    for (const a of tr.allies) {
      this.group.remove(a.mesh);
    }
    tr.allies = [];
  }

  private spawnEnemyTracer(from: THREE.Vector3, to: THREE.Vector3, ally = false) {
    const len = Math.max(0.5, from.distanceTo(to));
    const mesh = new THREE.Mesh(this.tracerGeo, (ally ? this.allyTracerMat : this.tracerMat).clone());
    mesh.scale.set(1, 1, len);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.lookAt(to);
    this.group.add(mesh);
    this.tracers.push({ mesh, age: 0, maxAge: 0.085 });
  }

  public hitTest(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    damage: number,
    cb: GangCallbacks,
    headshotMult = 2.5,
  ): { hit: boolean; hitPoint?: THREE.Vector3; killed?: boolean; headshot?: boolean } {
    let bestT = maxDist;
    let bestFighter: GangFighter | null = null;
    let bestTr: TerritoryRuntime | null = null;
    const center = new THREE.Vector3();
    const toC = new THREE.Vector3();

    for (const tr of this.territories) {
      for (const f of tr.fighters) {
        if (!f.alive || f.isAlly) continue;
        const hOff = f.isBoss ? 1.32 : 1.05;
        const hitRad = f.isBoss ? 0.92 : 0.72;
        center.set(f.pos.x, f.pos.y + hOff, f.pos.z);
        toC.copy(center).sub(origin);
        const proj = toC.dot(dir);
        if (proj < 0 || proj > bestT) continue;
        const closestSq = toC.lengthSq() - proj * proj;
        if (closestSq <= hitRad * hitRad) {
          bestT = proj;
          bestFighter = f;
          bestTr = tr;
        }
      }
    }

    if (!bestFighter || !bestTr) return { hit: false };

    const hitPoint = origin.clone().addScaledVector(dir, bestT);
    const headshot = hitPoint.y - bestFighter.pos.y >= (bestFighter.isBoss ? 1.65 : 1.32);
    bestFighter.hp -= headshot ? damage * headshotMult : damage;
    bestFighter.hitFlash = 0.16;
    bestFighter.staggerTimer = bestFighter.isBoss ? 0.12 : 0.28;
    bestFighter.telegraphTimer = 0;
    bestFighter.burstLeft = 0;
    if (!bestTr.contested && !bestTr.underAttack && bestTr.owner !== 'player') {
      bestTr.contested = true;
      bestTr.reinforceTimer = 8.0;
      cb.onWarStarted(bestTr.def.name, bestTr.def.factionLabel, bestTr.def.colorCss, bestTr.def.perkLabel);
      this.spawnShockwave(bestTr.def.x, bestTr.def.z, bestTr.def.colorHex, bestTr.def.radius * 0.95);
    }

    if (bestFighter.hp <= 0) {
      bestFighter.alive = false;
      this.group.remove(bestFighter.mesh);
      bestTr.progress = Math.min(0.98, bestTr.progress + (bestFighter.isBoss ? 0.28 : 0.11));
      const baseCash = bestFighter.isBoss ? 750 : bestFighter.isReinforcement ? 260 : 160;
      const cashBonus = baseCash + (headshot ? 140 : 0);
      cb.onGangsterKilled(
        cashBonus,
        bestFighter.isBoss ? 600 : headshot ? 240 : 130,
        hitPoint.x,
        hitPoint.y,
        hitPoint.z,
        bestFighter.isBoss,
      );
      if (bestFighter.isBoss) {
        cb.onWeaponDrop?.(bestTr.def.weaponDrop, bestFighter.pos.x, bestFighter.pos.z, `BOSS ${bestTr.def.factionLabel}`);
        this.spawnShockwave(bestFighter.pos.x, bestFighter.pos.z, 0xffd14a, 14);
      }
      return { hit: true, hitPoint, killed: true, headshot };
    }
    return { hit: true, hitPoint, killed: false, headshot };
  }

  public ramCheck(
    carX: number,
    carY: number,
    carZ: number,
    carSpeed: number,
    radius: number,
    cb: GangCallbacks,
  ) {
    if (carY > 3 || Math.abs(carSpeed) < 5) return;
    for (const tr of this.territories) {
      for (const f of tr.fighters) {
        if (!f.alive || f.isAlly) continue;
        const d = Math.hypot(f.pos.x - carX, f.pos.z - carZ);
        if (d < radius) {
          if (f.isBoss && f.hp > 95) {
            f.hp -= 95;
            f.hitFlash = 0.18;
            this.spawnShockwave(f.pos.x, f.pos.z, 0xffaa22, 6);
            continue;
          }
          f.alive = false;
          this.group.remove(f.mesh);
          tr.progress = Math.min(0.98, tr.progress + (f.isBoss ? 0.25 : 0.11));
          if (!tr.contested && !tr.underAttack && tr.owner !== 'player') {
            tr.contested = true;
            cb.onWarStarted(tr.def.name, tr.def.factionLabel, tr.def.colorCss, tr.def.perkLabel);
          }
          cb.onGangsterKilled(f.isBoss ? 650 : 140, f.isBoss ? 480 : 110, f.pos.x, 1.0, f.pos.z, f.isBoss);
        }
      }
    }
  }

  public triggerNearestWar(playerPos: THREE.Vector3, cb: GangCallbacks): boolean {
    let best: TerritoryRuntime | null = null;
    let bestD = 90;
    for (const tr of this.territories) {
      if (tr.owner === 'player' || tr.contested) continue;
      const d = Math.hypot(tr.def.x - playerPos.x, tr.def.z - playerPos.z);
      if (d < bestD) {
        bestD = d;
        best = tr;
      }
    }
    if (!best) return false;
    best.contested = true;
    best.reinforceTimer = 7.5;
    cb.onWarStarted(best.def.name, best.def.factionLabel, best.def.colorCss, best.def.perkLabel);
    this.spawnShockwave(best.def.x, best.def.z, best.def.colorHex, best.def.radius * 0.95);
    return true;
  }

  private setTerritoryVisualColor(tr: TerritoryRuntime, hex: number) {
    tr.ringMat.color.setHex(hex);
    tr.fillMat.color.setHex(hex);
    tr.beaconMat.color.setHex(hex);
    tr.pulseRingMat.color.setHex(hex);
    tr.flagMat.color.setHex(hex);
    tr.flagMat.emissive.setHex(hex);
  }

  public update(dt: number, playerPos: THREE.Vector3, isPlaying: boolean, cb: GangCallbacks) {
    this.elapsed += dt;
    const perks = this.getActivePerks();

    // Fade enemy/ally tracer beams
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.age += dt;
      if (tr.age >= tr.maxAge) {
        this.group.remove(tr.mesh);
        (tr.mesh.material as THREE.MeshBasicMaterial).dispose();
        this.tracers.splice(i, 1);
      } else {
        (tr.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - tr.age / tr.maxAge);
      }
    }

    // Expand shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.maxAge) {
        this.group.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const t = sw.age / sw.maxAge;
        const ease = 1 - Math.pow(1 - t, 3);
        const s = THREE.MathUtils.lerp(sw.startScale, sw.endScale, ease);
        sw.mesh.scale.set(s, 1, s);
        sw.mat.opacity = 0.88 * (1 - t);
      }
    }

    const ownedTerritories = this.territories.filter((t) => t.owner === 'player');

    // Passive protection income every 45s scaled by territory cash_boost perks!
    if (isPlaying && ownedTerritories.length > 0) {
      this.incomeTimer -= dt;
      if (this.incomeTimer <= 0) {
        this.incomeTimer = 45;
        const extraFlat = ownedTerritories.some((t) => t.def.id === 'ocean_drive_strip') ? 500 : 0;
        const amount = Math.round((ownedTerritories.length * 280 + extraFlat) * perks.cashMult);
        cb.onProtectionIncome(amount);
      }
    }

    // Dynamic rival counter-attack (turf defense) when player owns >= 2 zones and no raid active
    const anyRaid = this.territories.some((t) => t.underAttack);
    if (isPlaying && ownedTerritories.length >= 2 && !anyRaid) {
      this.raidTimer -= dt;
      if (this.raidTimer <= 0) {
        this.raidTimer = 120 + Math.random() * 40;
        // Prefer attacking a zone that isn't right on top of the player (for dramatic response!)
        const candidates = ownedTerritories.filter(
          (t) => Math.hypot(playerPos.x - t.def.x, playerPos.z - t.def.z) > 42,
        );
        const target = candidates.length > 0
          ? candidates[Math.floor(Math.random() * candidates.length)]
          : ownedTerritories[Math.floor(Math.random() * ownedTerritories.length)];
        target.underAttack = true;
        target.defenseTimer = 78;
        target.contested = false;
        this.spawnWave(target, 4, true, true, false);
        this.setTerritoryVisualColor(target, RAID_COLOR_HEX);
        this.spawnShockwave(target.def.x, target.def.z, RAID_COLOR_HEX, target.def.radius * 1.15);
        cb.onTerritoryUnderAttack?.(target.def.name, target.def.factionLabel, target.def.x, target.def.z);
      }
    }

    for (const tr of this.territories) {
      tr.flagMesh.rotation.y = Math.sin(this.elapsed * 3.2 + tr.def.x * 0.05) * 0.18;

      const horizDist = Math.hypot(playerPos.x - tr.def.x, playerPos.z - tr.def.z);
      const playerInside = isPlaying && horizDist <= tr.def.radius && playerPos.y < 14;
      const aliveFighters = tr.fighters.filter((f) => f.alive);

      // Update allied green-bandana homies patrolling owned turf
      for (const ally of tr.allies) {
        if (!ally.alive) continue;
        if (ally.muzzleTimer > 0) {
          ally.muzzleTimer -= dt;
          if (ally.muzzleTimer <= 0) ally.muzzleFlash.visible = false;
        }
        // Find nearest enemy inside or attacking this zone
        let nearestEnemy: GangFighter | null = null;
        let bestED = 38;
        for (const e of aliveFighters) {
          const ed = Math.hypot(e.pos.x - ally.pos.x, e.pos.z - ally.pos.z);
          if (ed < bestED) {
            bestED = ed;
            nearestEnemy = e;
          }
        }
        if (nearestEnemy) {
          const dx = nearestEnemy.pos.x - ally.pos.x;
          const dz = nearestEnemy.pos.z - ally.pos.z;
          ally.yaw = Math.atan2(dx, dz);
          ally.mesh.rotation.y = ally.yaw;
          ally.fireCooldown -= dt;
          if (ally.fireCooldown <= 0) {
            ally.fireCooldown = 0.85 + Math.random() * 0.5;
            ally.muzzleFlash.visible = true;
            ally.muzzleTimer = 0.065;
            const fwdX = Math.sin(ally.yaw);
            const fwdZ = Math.cos(ally.yaw);
            const sPt = new THREE.Vector3(ally.pos.x + fwdX * 0.5, ally.pos.y + 1.38, ally.pos.z + fwdZ * 0.5);
            const ePt = new THREE.Vector3(nearestEnemy.pos.x, nearestEnemy.pos.y + 1.2, nearestEnemy.pos.z);
            this.spawnEnemyTracer(sPt, ePt, true);
            nearestEnemy.hp -= 12;
            if (nearestEnemy.hp <= 0) {
              nearestEnemy.alive = false;
              this.group.remove(nearestEnemy.mesh);
              cb.onGangsterKilled(90, 60, nearestEnemy.pos.x, 1.1, nearestEnemy.pos.z, nearestEnemy.isBoss);
            }
          }
        } else {
          ally.strafePhase += dt * 0.45;
          const px = tr.def.x + Math.cos(ally.strafePhase) * (tr.def.radius * 0.42);
          const pz = tr.def.z + Math.sin(ally.strafePhase) * (tr.def.radius * 0.42);
          const vx = px - ally.pos.x;
          const vz = pz - ally.pos.z;
          const vd = Math.hypot(vx, vz);
          if (vd > 0.5) {
            ally.pos.x += (vx / vd) * 1.5 * dt;
            ally.pos.z += (vz / vd) * 1.5 * dt;
            ally.yaw = Math.atan2(vx, vz);
            ally.mesh.rotation.y = ally.yaw;
            ally.walkPhase += dt * 6;
            ally.leftLeg.rotation.x = Math.sin(ally.walkPhase) * 0.3;
            ally.rightLeg.rotation.x = -Math.sin(ally.walkPhase) * 0.3;
          }
        }
        ally.mesh.position.copy(ally.pos);
      }

      // Owned territory behavior (either peaceful resupply OR under rival counter-attack!)
      if (tr.owner === 'player') {
        if (tr.underAttack) {
          tr.defenseTimer -= dt;
          const flash = Math.sin(this.elapsed * 9.5) > 0;
          tr.ringMat.color.setHex(flash ? RAID_COLOR_HEX : PLAYER_COLOR_HEX);
          tr.ringMat.opacity = 0.78;
          tr.fillMat.opacity = 0.14 + 0.08 * Math.sin(this.elapsed * 6);
          tr.beaconMat.opacity = 0.24;
          tr.pulseRingMat.opacity = 0.55 * (1 - ((this.elapsed * 0.9) % 1));
          tr.pulseRingMesh.position.y = 0.4 + ((this.elapsed * 0.9) % 1) * 11;

          // Defense succeeded!
          if (aliveFighters.length === 0) {
            tr.underAttack = false;
            tr.fighters = [];
            this.setTerritoryVisualColor(tr, PLAYER_COLOR_HEX);
            tr.pulseRingMat.opacity = 0;
            this.spawnShockwave(tr.def.x, tr.def.z, PLAYER_COLOR_HEX, tr.def.radius * 1.15);
            const bonus = Math.round(950 * perks.cashMult);
            cb.onTerritoryDefended?.(tr.def.name, tr.def.factionLabel, bonus);
            cb.onWeaponDrop?.(tr.def.weaponDrop, tr.def.x, tr.def.z, `DEFENSE ${tr.def.name}`);
            continue;
          }
          // Defense failed: rival gang retakes the block!
          if (tr.defenseTimer <= 0) {
            tr.underAttack = false;
            tr.owner = tr.def.faction;
            tr.progress = 0;
            tr.wave = 0;
            tr.waveDropSpawned = false;
            this.clearAllies(tr);
            this.setTerritoryVisualColor(tr, tr.def.colorHex);
            tr.pulseRingMat.opacity = 0;
            cb.onTerritoryLost?.(tr.def.name, tr.def.factionLabel);
            continue;
          }
        } else {
          // Peaceful owned turf: gentle emerald glow + periodic weapon supply drops!
          const pulse = 0.48 + 0.15 * Math.sin(this.elapsed * 2.1);
          tr.ringMat.opacity = pulse;
          tr.fillMat.opacity = 0.065;
          tr.beaconMat.opacity = 0.06;
          tr.pulseRingMat.opacity = 0;
          tr.flagMesh.position.y = 7.0;

          if (isPlaying) {
            tr.supplyTimer -= dt;
            if (tr.supplyTimer <= 0 && horizDist < 220) {
              tr.supplyTimer = Math.round(85 * perks.supplyIntervalMult);
              cb.onWeaponDrop?.(
                tr.def.weaponDrop,
                tr.def.x + (Math.random() - 0.5) * 6,
                tr.def.z + (Math.random() - 0.5) * 6,
                `ZRZUT ZAOPATRZENIA (${tr.def.name})`,
              );
            }
          }
          continue;
        }
      } else {
        // Rival territory: trigger turf war when player enters zone
        if (playerInside && !tr.contested) {
          tr.contested = true;
          tr.reinforceTimer = 8.0;
          tr.waveDropSpawned = false;
          cb.onWarStarted(tr.def.name, tr.def.factionLabel, tr.def.colorCss, tr.def.perkLabel);
          this.spawnShockwave(tr.def.x, tr.def.z, tr.def.colorHex, tr.def.radius * 0.95);
        }

        // Contested pulsing visuals & raising/lowering flag pole
        const warPulse = tr.contested ? 0.65 + 0.32 * Math.sin(this.elapsed * 8.0) : 0.6;
        tr.ringMat.opacity = warPulse;
        tr.fillMat.opacity = tr.contested ? 0.13 + 0.07 * Math.sin(this.elapsed * 5.0) : 0.085;
        tr.beaconMat.opacity = tr.contested ? 0.22 : 0.1;
        tr.flagMesh.position.y = THREE.MathUtils.lerp(7.0, 2.2, tr.progress);

        if (tr.contested) {
          // Shift ring/beacon visually toward green as capture approaches 100%
          const cMix = tr.progress > 0.65 ? (tr.progress - 0.65) / 0.35 : 0;
          if (cMix > 0) {
            const col = new THREE.Color(tr.def.colorHex).lerp(new THREE.Color(PLAYER_COLOR_HEX), cMix);
            tr.ringMat.color.copy(col);
            tr.pulseRingMat.color.copy(col);
          }
          const rise = (this.elapsed * 0.85) % 1;
          tr.pulseRingMesh.position.y = 0.4 + rise * 12;
          tr.pulseRingMat.opacity = 0.55 * (1 - rise);

          // Spawn escalating reinforcement waves + Wave 2 tactical airdrop + Wave 3 Gang Boss!
          if (tr.wave < tr.maxWaves) {
            tr.reinforceTimer -= dt;
            if (tr.reinforceTimer <= 0 || aliveFighters.length === 0) {
              tr.wave += 1;
              tr.reinforceTimer = 13.0;
              const isBossWave = tr.wave === tr.maxWaves;
              const reinforceCount = tr.wave === 1 ? 3 : isBossWave ? 2 : 3;
              this.spawnWave(tr, reinforceCount, true, isBossWave, false);
              cb.onWaveIncoming(tr.def.name, tr.wave, tr.maxWaves, isBossWave);
              if (tr.wave === 2 && !tr.waveDropSpawned) {
                tr.waveDropSpawned = true;
                cb.onWeaponDrop?.(
                  tr.def.weaponDrop,
                  tr.def.x + (Math.random() - 0.5) * 8,
                  tr.def.z + (Math.random() - 0.5) * 8,
                  `TACTICAL DROP (${tr.def.name})`,
                );
              }
            }
          }

          // Capture progress ticks up smoothly when player stays inside, faster when clear!
          if (playerInside) {
            const capRate = aliveFighters.length === 0 ? 0.34 : 0.04;
            tr.progress = Math.min(1.0, tr.progress + capRate * dt);
          } else if (horizDist > tr.def.radius * 2.4) {
            tr.progress = Math.max(0, tr.progress - 0.055 * dt);
            if (tr.progress <= 0.01) {
              tr.contested = false;
              tr.pulseRingMat.opacity = 0;
              this.setTerritoryVisualColor(tr, tr.def.colorHex);
            }
          }

          // Territory captured!
          if (tr.progress >= 1.0 && (aliveFighters.length === 0 || tr.wave >= tr.maxWaves)) {
            for (const f of tr.fighters) {
              if (f.alive) {
                f.alive = false;
                this.group.remove(f.mesh);
              }
            }
            tr.fighters = [];
            tr.owner = 'player';
            tr.contested = false;
            tr.underAttack = false;
            tr.wave = 0;
            tr.progress = 0;
            tr.supplyTimer = 65;
            this.setTerritoryVisualColor(tr, PLAYER_COLOR_HEX);
            tr.pulseRingMat.opacity = 0;
            tr.flagMesh.position.y = 7.0;
            // Spawn 2 loyal allied homies guarding the newly captured turf
            this.spawnWave(tr, 2, false, false, true);
            this.spawnShockwave(tr.def.x, tr.def.z, PLAYER_COLOR_HEX, tr.def.radius * 1.25);
            const scaledReward = Math.round(tr.def.reward * perks.cashMult);
            cb.onTerritoryCaptured(
              tr.def.name,
              tr.def.factionLabel,
              scaledReward,
              tr.def.perkLabel,
              tr.def.weaponDrop,
              tr.def.x,
              tr.def.z,
            );
            continue;
          }
        } else {
          tr.pulseRingMat.opacity = 0;
        }
      }

      // AI update for rival gang fighters (both turf wars and counter-attack raids!)
      const activeCombat = tr.contested || tr.underAttack;
      for (const f of tr.fighters) {
        if (!f.alive) continue;
        if (f.muzzleTimer > 0) {
          f.muzzleTimer -= dt;
          if (f.muzzleTimer <= 0) f.muzzleFlash.visible = false;
        }
        if (f.hitFlash > 0) {
          f.hitFlash = Math.max(0, f.hitFlash - dt);
          f.shirtMat.emissive.setHex(0xffffff);
          f.shirtMat.emissiveIntensity = 0.85 * (f.hitFlash / 0.16);
        } else {
          f.shirtMat.emissive.setHex(f.isAlly ? 0x0f5c35 : f.isBoss ? 0x3b1010 : 0x000000);
          f.shirtMat.emissiveIntensity = f.isAlly || f.isBoss ? 0.3 : 0;
        }
        if (f.staggerTimer > 0) {
          f.staggerTimer = Math.max(0, f.staggerTimer - dt);
          f.mesh.rotation.x = -0.22 * (f.staggerTimer / 0.28);
          f.muzzleFlash.visible = false;
          continue;
        } else {
          f.mesh.rotation.x = THREE.MathUtils.lerp(f.mesh.rotation.x, 0, Math.min(1, dt * 14));
        }
        if (f.bossRing) {
          f.bossRing.rotation.z += dt * 1.8;
          const bPulse = 1 + Math.sin(this.elapsed * 7) * 0.1;
          f.bossRing.scale.set(bPulse, bPulse, 1);
        }

        const dx = playerPos.x - f.pos.x;
        const dz = playerPos.z - f.pos.z;
        const dPlayer = Math.hypot(dx, dz);

        if (activeCombat && isPlaying && dPlayer < 64 && playerPos.y < 14) {
          const targetYaw = Math.atan2(dx, dz);
          f.yaw = targetYaw;
          f.mesh.rotation.y = f.yaw;

          const lowHp = f.hp < f.maxHp * 0.45;
          f.strafePhase += dt * (f.isBoss ? 2.1 : lowHp ? 2.3 : 1.5);
          const desiredDist = lowHp ? 17 : f.isBoss ? 12 : f.isReinforcement ? 14 : 11;
          const moveFwd = dPlayer > desiredDist + 4 ? 1 : dPlayer < desiredDist - 3.5 ? -0.78 : 0;
          const strafe = Math.sin(f.strafePhase) * f.strafeDir * (dPlayer < 9 || lowHp ? 1.25 : 0.82);
          const moveSpd = f.isBoss ? 5.0 : f.isReinforcement ? 4.6 : 3.6;

          const fwdX = Math.sin(f.yaw);
          const fwdZ = Math.cos(f.yaw);
          const rightX = -fwdZ;
          const rightZ = fwdX;
          let sepX = 0;
          let sepZ = 0;
          for (const other of tr.fighters) {
            if (other === f || !other.alive) continue;
            const ox = f.pos.x - other.pos.x;
            const oz = f.pos.z - other.pos.z;
            const od = Math.hypot(ox, oz);
            if (od > 0.01 && od < 2.4) {
              const push = (2.4 - od) / 2.4;
              sepX += (ox / od) * push * 3.2;
              sepZ += (oz / od) * push * 3.2;
            }
          }
          f.pos.x += (fwdX * moveFwd + rightX * strafe + sepX) * moveSpd * dt;
          f.pos.z += (fwdZ * moveFwd + rightZ * strafe + sepZ) * moveSpd * dt;

          const hx = f.pos.x - tr.def.x;
          const hz = f.pos.z - tr.def.z;
          const hd = Math.hypot(hx, hz);
          if (hd > tr.def.radius * 1.15) {
            f.pos.x = tr.def.x + (hx / hd) * tr.def.radius * 1.15;
            f.pos.z = tr.def.z + (hz / hd) * tr.def.radius * 1.15;
          }

          f.walkPhase += dt * 10;
          const swing = Math.sin(f.walkPhase) * 0.55;
          f.leftLeg.rotation.x = swing;
          f.rightLeg.rotation.x = -swing;

          // Telegraphed burst firing: warm aim-up telegraph before a 2-3 round burst
          if (f.telegraphTimer > 0) {
            f.telegraphTimer -= dt;
            f.rightArm.rotation.x = -1.55;
            f.muzzleFlash.visible = true;
            f.muzzleFlash.scale.setScalar(0.55);
            if (f.telegraphTimer <= 0) {
              f.muzzleFlash.scale.setScalar(1.0);
              f.muzzleFlash.visible = false;
              f.burstLeft = f.isBoss ? 3 : 2;
              f.fireCooldown = 0.02;
            }
          } else {
            f.rightArm.rotation.x = -1.35;
            f.fireCooldown -= dt;
            if (f.fireCooldown <= 0 && dPlayer < 50) {
              if (f.burstLeft <= 0) {
                f.telegraphTimer = f.isBoss ? 0.18 : 0.24;
              } else {
                f.burstLeft -= 1;
                f.fireCooldown =
                  f.burstLeft > 0
                    ? 0.14
                    : (f.isBoss ? 0.72 : f.isReinforcement ? 0.95 : 1.25) + Math.random() * 0.55;
                f.muzzleFlash.scale.setScalar(1.0);
                f.muzzleFlash.visible = true;
                f.muzzleTimer = 0.065;
                cb.onGangsterShot();

                const startPt = new THREE.Vector3(f.pos.x + fwdX * 0.5, f.pos.y + (f.isBoss ? 1.65 : 1.38), f.pos.z + fwdZ * 0.5);
                const spread = dPlayer > 22 ? 2.4 : 1.25;
                const endPt = new THREE.Vector3(
                  playerPos.x + (Math.random() - 0.5) * spread,
                  playerPos.y + 1.15 + (Math.random() - 0.5) * 0.6,
                  playerPos.z + (Math.random() - 0.5) * spread,
                );
                this.spawnEnemyTracer(startPt, endPt, false);
                const hitChance = dPlayer < 18 ? 0.56 : dPlayer < 32 ? 0.34 : 0.16;
                if (Math.random() < hitChance) {
                  cb.onPlayerDamage(f.isBoss ? 9.5 : f.isReinforcement ? 6.5 : 4.5);
                }
              }
            }
          }
        } else {
          f.telegraphTimer = 0;
          f.burstLeft = 0;
          f.strafePhase += dt * 0.55;
          const px = tr.def.x + Math.cos(f.strafePhase) * (tr.def.radius * 0.45);
          const pz = tr.def.z + Math.sin(f.strafePhase) * (tr.def.radius * 0.45);
          const vx = px - f.pos.x;
          const vz = pz - f.pos.z;
          const vd = Math.hypot(vx, vz);
          if (vd > 0.6) {
            f.pos.x += (vx / vd) * 1.45 * dt;
            f.pos.z += (vz / vd) * 1.45 * dt;
            f.yaw = Math.atan2(vx, vz);
            f.mesh.rotation.y = f.yaw;
            f.walkPhase += dt * 6;
            const swing = Math.sin(f.walkPhase) * 0.3;
            f.leftLeg.rotation.x = swing;
            f.rightLeg.rotation.x = -swing;
          }
        }

        f.mesh.position.copy(f.pos);
      }
    }
  }

  public getActivePerks(): ActiveTerritoryPerks {
    let cashMult = 1.0;
    let hpRegenPerSec = 0;
    let reloadMult = 1.0;
    let armorRegenAmt = 0;
    let wantedDecayMult = 1.0;
    let nitroRechargeMult = 1.0;
    let damageMult = 1.0;
    let vehicleDmgMult = 1.0;
    let magSizeMult = 1.0;
    let garageDiscount = 0;
    let supplyIntervalMult = 1.0;
    const summary: Array<{ icon: string; label: string; color: string }> = [];

    for (const tr of this.territories) {
      if (tr.owner !== 'player') continue;
      summary.push({ icon: tr.def.perkIcon, label: tr.def.perkLabel, color: tr.def.colorCss });
      switch (tr.def.perkId) {
        case 'cash_boost':
          cashMult += 0.25;
          break;
        case 'hp_regen':
          hpRegenPerSec += 2.6;
          break;
        case 'fast_reload':
          reloadMult = Math.max(0.62, reloadMult - 0.22);
          break;
        case 'armor_regen':
          armorRegenAmt += 25;
          break;
        case 'wanted_decay':
          wantedDecayMult += 0.35;
          break;
        case 'nitro_boost':
          nitroRechargeMult += 0.35;
          break;
        case 'damage_boost':
          damageMult += tr.def.id === 'little_tokyo' ? 0.2 : 0.15;
          break;
        case 'vehicle_armor':
          vehicleDmgMult = Math.max(0.65, vehicleDmgMult - 0.3);
          break;
        case 'mag_boost':
          magSizeMult += 0.3;
          break;
        case 'garage_discount':
          garageDiscount = Math.min(0.35, garageDiscount + 0.3);
          break;
        case 'ammo_drop':
          supplyIntervalMult = Math.max(0.55, supplyIntervalMult - 0.35);
          break;
      }
    }

    return {
      cashMult,
      hpRegenPerSec,
      reloadMult,
      armorRegenAmt,
      wantedDecayMult,
      nitroRechargeMult,
      damageMult,
      vehicleDmgMult,
      magSizeMult,
      garageDiscount,
      supplyIntervalMult,
      summary,
    };
  }

  public reset() {
    for (const tr of this.territories) {
      for (const f of tr.fighters) this.group.remove(f.mesh);
      tr.fighters = [];
      this.clearAllies(tr);
      tr.owner = tr.def.faction;
      tr.progress = 0;
      tr.contested = false;
      tr.underAttack = false;
      tr.defenseTimer = 0;
      tr.wave = 0;
      tr.reinforceTimer = 0;
      tr.waveDropSpawned = false;
      tr.supplyTimer = 55;
      this.setTerritoryVisualColor(tr, tr.def.colorHex);
      tr.pulseRingMat.opacity = 0;
      tr.flagMesh.position.y = 7.0;
      this.spawnWave(tr, tr.def.initialDefenders, false, false, false);
    }
    for (const tc of this.tracers) {
      this.group.remove(tc.mesh);
      (tc.mesh.material as THREE.MeshBasicMaterial).dispose();
    }
    this.tracers = [];
    for (const sw of this.shockwaves) {
      this.group.remove(sw.mesh);
      sw.mat.dispose();
    }
    this.shockwaves = [];
    this.raidTimer = 115;
  }

  public getBlips(): TerritoryBlip[] {
    return this.territories.map((t) => ({
      id: t.def.id,
      x: t.def.x,
      z: t.def.z,
      radius: t.def.radius,
      color: t.underAttack ? '#ff2e44' : t.owner === 'player' ? PLAYER_COLOR_CSS : t.def.colorCss,
      name: t.def.name,
      faction: t.def.factionLabel,
      perkLabel: t.def.perkLabel,
      perkIcon: t.def.perkIcon,
      weaponDrop: t.def.weaponDrop,
      reward: t.def.reward,
      owned: t.owner === 'player',
      contested: t.contested,
      underAttack: t.underAttack,
    }));
  }

  public getActiveWar(): ActiveTurfWar | null {
    const active =
      this.territories.find((t) => t.underAttack) ??
      this.territories.find((t) => t.contested && t.owner !== 'player');
    if (!active) return null;
    const alive = active.fighters.filter((f) => f.alive);
    return {
      id: active.def.id,
      name: active.def.name,
      faction: active.def.factionLabel,
      color: active.underAttack ? '#ff2e44' : active.def.colorCss,
      progress: active.underAttack ? 1 - Math.min(1, alive.length / 5) : active.progress,
      wave: active.wave,
      maxWaves: active.maxWaves,
      enemiesAlive: alive.length,
      bossAlive: alive.some((f) => f.isBoss),
      underAttack: active.underAttack,
      defenseTimer: Math.max(0, Math.ceil(active.defenseTimer)),
      perkLabel: active.def.perkLabel,
      perkIcon: active.def.perkIcon,
      weaponDrop: active.def.weaponDrop,
      reward: active.def.reward,
    };
  }

  public getCounts(): { owned: number; total: number } {
    return {
      owned: this.territories.filter((t) => t.owner === 'player').length,
      total: this.territories.length,
    };
  }

  public getCombatTargets(): Array<{ pos: THREE.Vector3; hp: number; maxHp: number; label: string }> {
    const out: Array<{ pos: THREE.Vector3; hp: number; maxHp: number; label: string }> = [];
    for (const tr of this.territories) {
      for (const f of tr.fighters) {
        if (!f.alive || f.isAlly) continue;
        out.push({
          pos: f.pos,
          hp: f.hp,
          maxHp: f.maxHp,
          label: f.isBoss ? `BOSS ${tr.def.factionLabel}` : tr.def.factionLabel,
        });
      }
    }
    return out;
  }

  public dispose() {
    for (const tr of this.territories) {
      tr.ringMesh.geometry.dispose();
      tr.ringMat.dispose();
      tr.fillMesh.geometry.dispose();
      tr.fillMat.dispose();
      tr.beaconMesh.geometry.dispose();
      tr.beaconMat.dispose();
      tr.pulseRingMesh.geometry.dispose();
      tr.pulseRingMat.dispose();
      tr.flagMesh.geometry.dispose();
      tr.flagMat.dispose();
    }
    for (const tc of this.tracers) {
      (tc.mesh.material as THREE.MeshBasicMaterial).dispose();
    }
    for (const sw of this.shockwaves) {
      sw.mat.dispose();
    }
    this.shockGeo.dispose();
    this.tracerGeo.dispose();
    this.tracerMat.dispose();
    this.allyTracerMat.dispose();
    this.muzzleGeo.dispose();
    this.muzzleMat.dispose();
    this.skinMat.dispose();
    this.pantsMat.dispose();
    this.shoeMat.dispose();
    this.gunMat.dispose();
    this.poleMat.dispose();
    this.goldMat.dispose();
    this.scene.remove(this.group);
  }
}
