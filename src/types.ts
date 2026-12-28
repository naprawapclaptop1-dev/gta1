import * as THREE from 'three';
import type { ScannerSnapshot } from './scanner';
import type { AttachmentId } from './ammunation';
import type {
  MpActivityMode,
  MpAvatarMode,
  MpChatMessage,
  MpGangState,
  MpHeistState,
  MpRaceState,
  MpSharedWaypoint,
  MpTurfZoneState,
} from './multiplayerProtocol';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type VehicleKind =
  | 'sports'
  | 'muscle'
  | 'suv'
  | 'taxi'
  | 'police'
  | 'ambulance'
  | 'bus'
  | 'motorcycle'
  | 'scooter'
  | 'escooter';

export function isTwoWheelerKind(kind: VehicleKind): boolean {
  return kind === 'motorcycle' || kind === 'scooter' || kind === 'escooter';
}

export interface VehicleConfig {
  kind: VehicleKind;
  name: string;
  bodyColor: number;
  accentColor: number;
  maxSpeed: number; // m/s
  accel: number;
  brake: number;
  handling: number;
  grip: number;
  length: number;
  width: number;
  hasSpoiler?: boolean;
  hasStripe?: boolean;
  hasLightbar?: boolean;
  hasTaxiSign?: boolean;
  driftFactor?: number;
  redlineRpm?: number;
}

export type CarPaintFinish = 'metallic' | 'pearl' | 'dualtone' | 'satin' | 'candy' | 'matte' | 'chrome';
export type RimStyle = 'stock' | 'mesh' | 'deep' | 'turbine' | 'goldwire' | 'carbon';
export type SpoilerStyle = 'none' | 'lip' | 'street' | 'gt_carbon' | 'drag' | 'rally';

export interface VehicleEntity {
  id: string;
  config: VehicleConfig;
  mesh: THREE.Group;
  wheels: THREE.Object3D[];
  wheelMounts?: Array<{
    pivot: THREE.Group;
    radius: number;
    width: number;
    isSports: boolean;
  }>;
  frontPivots: THREE.Object3D[];
  bodyPivot: THREE.Object3D;
  paintMat: THREE.MeshPhysicalMaterial;
  spoilerMount?: THREE.Group;
  spoilerMeta?: {
    wid: number;
    halfL: number;
    rideY: number;
    trunkH: number;
  };
  underglowGroup?: THREE.Group;
  underglowPoolMat?: THREE.MeshBasicMaterial;
  underglowTubeMat?: THREE.MeshBasicMaterial;
  underglowSideTubes?: THREE.Mesh[];
  underglowEndTubes?: THREE.Mesh[];
  bodyColor: number;
  paintFinish?: CarPaintFinish;
  pearlColor?: number;
  rimStyle: RimStyle;
  rimColor: number;
  spoilerStyle: SpoilerStyle;
  neonColor: number | null; // null = OFF, -1 = RGB Rainbow, -2 = Miami Dual, -3 = Ice/Fire Pulse, >= 0 = hex color
  neonMode?: 'steady' | 'pulse' | 'strobe';
  neonLayout?: 'full' | 'sides' | 'front_rear';
  nitroFlameColor?: number | null; // null = default cyan, -1 = RGB Rainbow, >= 0 = hex color
  engineLevel: number;
  turboLevel: number;
  nitroLevel?: number; // 0..3 dedicated nitro booster system stage
  brakeLights: THREE.Mesh[];
  brakeGlowSprites?: THREE.Sprite[];
  brakeGlowPools?: THREE.Mesh[];
  headlightPools?: THREE.Mesh[];
  turnSignalLeftMat?: THREE.MeshStandardMaterial;
  turnSignalRightMat?: THREE.MeshStandardMaterial;
  lightbarRed?: THREE.Mesh;
  lightbarBlue?: THREE.Mesh;
  lightbarGlowRed?: THREE.Sprite;
  lightbarGlowBlue?: THREE.Sprite;
  npcRider?: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number; // signed forward speed
  airborne: boolean;
  jumpStartX: number;
  jumpStartZ: number;
  jumpAirTime: number;
  jumpPeakY: number;
  activeRampId: string | null;
  steerAngle: number;
  roll: number;
  pitch: number;
  health: number;
  maxHealth: number;
  isPlayer: boolean;
  isPolice: boolean;
  isSwat?: boolean;
  policeTactic?: 'patrol' | 'pit' | 'intercept' | 'flank' | 'gunner' | 'search';
  isParked: boolean;
  // AI fields for traffic
  laneAxis: 'x' | 'z';
  laneDir: 1 | -1;
  laneCoord: number;
  cruiseSpeed: number;
  stuckTimer: number;
  sirenPhase: number;
  avoidDir: number;
  avoidTimer: number;
  lastTurnKey?: string;
  braking?: boolean;
  panicTimer?: number;
  panicSpeedMul?: number;
  pullOverTimer?: number;
  pullOverSide?: number;
  sirenYieldTimer?: number;
  panicOriginX?: number;
  panicOriginZ?: number;
  panicTurnCooldown?: number;
  // Enhanced civilian AI navigation, intersection queueing & responsive honking
  driverPersonality?: 'polite' | 'normal' | 'impatient';
  plannedTurnKey?: string;
  plannedTurn?: -1 | 0 | 1; // -1 = right, 0 = straight, 1 = left
  turnSignal?: -1 | 0 | 1; // active amber blinker side
  waitingAtSignal?: boolean;
  greenReactTimer?: number;
  blockedWaitTimer?: number;
  honkCooldown?: number;
  honkEscalation?: number;
  honkReplyTimer?: number;
  headlightFlashTimer?: number;
  prevAiSpeed?: number;
  rpmNorm?: number;
  currentGear?: number;
  slipAngle?: number;
  drifting?: boolean;
  driftPoints?: number;
  driftMultiplier?: number;
  driftGraceTimer?: number;
  driftBoostTimer?: number;
  blownTires?: [boolean, boolean, boolean, boolean]; // FL, FR, RL, RR
  engineStallTimer?: number;
}

export type PedAiState =
  | 'walk'
  | 'idle'
  | 'cross'
  | 'jaywalk'
  | 'flee'
  | 'look'
  | 'phone'
  | 'wave'
  | 'stretch'
  | 'converse'
  | 'shield'
  | 'gawk'
  | 'angry'
  | 'greet'
  | 'knocked'
  | 'dive'
  | 'cower';
export type PedArchetype = 'casual' | 'business' | 'tourist' | 'runner';
export type PedPersonality = 'cautious' | 'bold' | 'distracted' | 'aggressive';

export interface PedestrianEntity {
  mesh: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  head?: THREE.Object3D;
  phoneProp?: THREE.Mesh;
  pos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  speed: number;
  baseSpeed: number;
  walkPhase: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  lastTurnKey: string;
  aiState: PedAiState;
  stateTimer: number;
  archetype: PedArchetype;
  personality?: PedPersonality;
  crossTargetCoord?: number;
  crossAxis?: 'x' | 'z';
  crossWaitTimer?: number;
  jaywalkCooldown?: number;
  fleeing: boolean;
  fleeTimer: number;
  diveTimer: number;
  diveDirX: number;
  diveDirZ: number;
  diveSide: number;
  cowerTimer: number;
  shieldTimer?: number;
  gawkTimer?: number;
  angryTimer?: number;
  alertYaw?: number;
  conversePartnerIdx?: number;
  knockedDown: boolean;
  knockTimer: number;
  fleeOriginX?: number;
  fleeOriginZ?: number;
  animAccum?: number;
  // Articulated ragdoll physics & startle state
  ragVelX?: number;
  ragVelY?: number;
  ragVelZ?: number;
  ragAngX?: number;
  ragAngY?: number;
  ragAngZ?: number;
  ragBounces?: number;
  ragGrounded?: boolean;
  ragFaceDown?: boolean;
  ragLimbPhase?: number;
  ragRestLArmX?: number;
  ragRestLArmZ?: number;
  ragRestRArmX?: number;
  ragRestRArmZ?: number;
  ragRestLLegX?: number;
  ragRestLLegZ?: number;
  ragRestRLegX?: number;
  ragRestRLegZ?: number;
  ragRecoverTimer?: number;
  startleTimer?: number;
  wanderSeed?: number;
  wanderOffset?: number;
  bumpCooldown?: number;
  interactCooldown?: number;
  greetTimer?: number;
}

export interface PickupEntity {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  kind: 'cash' | 'repair' | 'armor' | 'ammo' | 'heist' | 'weapon';
  value: number;
  bobPhase: number;
  active: boolean;
  weaponId?: WeaponId;
  dropAlt?: number;
  chuteGroup?: THREE.Object3D | null;
  age?: number;
  maxAge?: number;
}

export interface Particle {
  mesh: THREE.Mesh | THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  scaleStart: number;
  scaleEnd: number;
  opacityStart: number;
  kind: 'smoke' | 'spark';
}

export type WeaponId = 'unarmed' | 'bat' | 'katana' | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'rpg' | 'grenade';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  shortName: string;
  key: string;
  kind: 'melee' | 'firearm' | 'explosive';
  category: 'melee' | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'explosive' | 'heavy';
  driveBy?: boolean;
  damage: number;
  pellets?: number;
  blastRadius?: number;
  fireRate: number; // shots or swings per second
  magSize: number;
  reloadTime: number; // seconds
  range: number;
  spread: number;
  auto: boolean;
}

export const WEAPON_PRESETS: Record<WeaponId, WeaponConfig> = {
  unarmed: {
    id: 'unarmed',
    name: 'PIĘŚCI',
    shortName: 'PIĘŚCI',
    key: '1',
    kind: 'melee',
    category: 'melee',
    damage: 28,
    fireRate: 2.6,
    magSize: 0,
    reloadTime: 0,
    range: 3.4,
    spread: 0,
    auto: false,
  },
  bat: {
    id: 'bat',
    name: 'KIJ BASEBALLOWY',
    shortName: 'KIJ',
    key: '2',
    kind: 'melee',
    category: 'melee',
    damage: 52,
    fireRate: 2.1,
    magSize: 0,
    reloadTime: 0,
    range: 4.3,
    spread: 0,
    auto: false,
  },
  katana: {
    id: 'katana',
    name: 'KATANA YAKUZY',
    shortName: 'KATANA',
    key: '3',
    kind: 'melee',
    category: 'melee',
    damage: 88,
    fireRate: 2.5,
    magSize: 0,
    reloadTime: 0,
    range: 4.6,
    spread: 0,
    auto: false,
  },
  pistol: {
    id: 'pistol',
    name: 'PISTOLET BREN 10 (9MM)',
    shortName: '9MM',
    key: '4',
    kind: 'firearm',
    category: 'pistol',
    driveBy: true,
    damage: 40,
    fireRate: 5.2,
    magSize: 12,
    reloadTime: 0.95,
    range: 96,
    spread: 0.009,
    auto: false,
  },
  smg: {
    id: 'smg',
    name: 'MAC-10 UZI',
    shortName: 'UZI',
    key: '5',
    kind: 'firearm',
    category: 'smg',
    driveBy: true,
    damage: 21,
    fireRate: 15.5,
    magSize: 32,
    reloadTime: 1.18,
    range: 80,
    spread: 0.028,
    auto: true,
  },
  shotgun: {
    id: 'shotgun',
    name: 'STRZELBA SPAS-12',
    shortName: 'SPAS',
    key: '6',
    kind: 'firearm',
    category: 'shotgun',
    damage: 22,
    pellets: 8,
    fireRate: 1.45,
    magSize: 8,
    reloadTime: 1.55,
    range: 48,
    spread: 0.064,
    auto: false,
  },
  rifle: {
    id: 'rifle',
    name: 'KARABIN M4',
    shortName: 'M4',
    key: '7',
    kind: 'firearm',
    category: 'rifle',
    damage: 27,
    fireRate: 10.5,
    magSize: 30,
    reloadTime: 1.4,
    range: 120,
    spread: 0.02,
    auto: true,
  },
  rpg: {
    id: 'rpg',
    name: 'WYRZUTNIA RPG-7',
    shortName: 'RPG',
    key: '8',
    kind: 'firearm',
    category: 'explosive',
    damage: 260,
    blastRadius: 13.5,
    fireRate: 0.72,
    magSize: 3,
    reloadTime: 2.1,
    range: 140,
    spread: 0.008,
    auto: false,
  },
  grenade: {
    id: 'grenade',
    name: 'GRANAT M67',
    shortName: 'GRN',
    key: '9',
    kind: 'explosive',
    category: 'explosive',
    driveBy: true,
    damage: 210,
    blastRadius: 11.5,
    fireRate: 1.4,
    magSize: 6,
    reloadTime: 1.15,
    range: 38,
    spread: 0.025,
    auto: false,
  },
};

export interface TargetEntity {
  id: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  health: number;
  maxHealth: number;
  active: boolean;
  respawnTimer: number;
  hitFlash: number;
}

export interface BulletTracer {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

export type GameMode = 'select' | 'playing' | 'busted' | 'wasted';
export type CameraMode = 'chase' | 'fps' | 'far' | 'hood' | 'cockpit' | 'top' | 'cinematic';

export interface HudSnapshot {
  mode: GameMode;
  cash: number;
  health: number;
  maxHealth: number;
  armor: number;
  wantedLevel: number;
  wantedFlashing: boolean;
  evadeProgress: number; // 0..1
  bustProgress: number; // 0..1
  crimeHeat?: number; // 0..100
  wantedLastCrime?: string;
  wantedTacticalNote?: string;
  wantedSpotted?: boolean;
  wantedCruiserCount?: number;
  wantedRoadblockCount?: number;
  wantedHeliCount?: number;
  searchZone?: { x: number; z: number; radius: number; active: boolean };
  tirePunctured?: boolean;
  speedKmh: number;
  gear: number; // -1 = reverse, 0 = neutral, 1..6 = forward
  rpmNorm?: number;
  nitro: number; // 0..100
  drifting?: boolean;
  driftScore?: number;
  driftMultiplier?: number;
  driftBanked?: number;
  inVehicle: boolean;
  vehicleName: string;
  vehicleHealth: number;
  prompt: string;
  bannerText: string;
  bannerColor: string;
  cameraMode: CameraMode;
  muted: boolean;
  heistsDone: number;
  score: number;
  weapon: WeaponId;
  previousWeapon?: WeaponId;
  ammo: number;
  magSize: number;
  weaponAmmos: Record<WeaponId, number>;
  weaponMaxAmmos?: Record<WeaponId, number>;
  reloading: boolean;
  reloadProgress: number; // 0..1
  muzzleFlashActive?: boolean;
  muzzleFlashColor?: string;
  hitMarkerActive: boolean;
  hitMarkerCritical?: boolean;
  aiming?: boolean;
  inCar?: boolean;
  driveByActive?: boolean;
  driveBySide?: 'L' | 'R' | null;
  crosshairSpread?: number;
  combatTarget?: {
    screenX: number;
    screenY: number;
    locked: boolean;
    label: string;
    hpRatio: number;
    dist: number;
    inRange: boolean;
    kind: 'gang' | 'swat' | 'police' | 'target';
  } | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  waypoint: { x: number; z: number } | null;
  policeBlips: Array<{
    x: number;
    z: number;
    yaw: number;
    tactic?: 'patrol' | 'pit' | 'intercept' | 'flank' | 'gunner' | 'search';
    isSwat?: boolean;
  }>;
  helicopterBlips?: Array<{ x: number; z: number; yaw: number; patrol?: boolean }>;
  pickupBlips: Array<{ x: number; z: number; kind: PickupEntity['kind']; weaponId?: WeaponId }>;
  carBlips: Array<{
    x: number;
    z: number;
    isPolice: boolean;
    yaw?: number;
    isParked?: boolean;
    isBus?: boolean;
    kind?: VehicleKind;
    braking?: boolean;
    turnSignal?: -1 | 0 | 1;
    waitingAtSignal?: boolean;
    honking?: boolean;
  }>;
  trafficSignals?: {
    ns: 'green' | 'amber' | 'red';
    ew: 'green' | 'amber' | 'red';
  };
  npcBlips?: Array<{ x: number; z: number; fleeing?: boolean; rival?: boolean }>;
  targetBlips: Array<{ x: number; z: number }>;
  radioIndex: number;
  radioStation: string;
  radioGenre: string;
  radioColor: string;
  radioTrack: string;
  radioArtist: string;
  radioTrackIndexLabel: string;
  radioOff: boolean;
  radioActive: boolean;
  radioBeat: number;
  radioProgress: number;
  radioFrequency?: string;
  radioGenreGroup?: string;
  radioDjName?: string;
  radioDjTagline?: string;
  radioDjLine?: string;
  radioDjSpeaking?: boolean;
  radioVolume?: number;
  radioPortable?: boolean;
  radioTrackIndex?: number;
  radioTrackCount?: number;
  radioBands?: [number, number, number];
  radioMhz?: number;
  radioSignal?: number;
  radioBpm?: number;
  radioIsTalk?: boolean;
  radioSpeaker?: string;
  radioTrackIsCustom?: boolean;
  radioTrackIsAudioFile?: boolean;
  radioMixBassBoostDb?: number;
  radioMixFilterCutoff?: number;
  radioSpatialMode?: 'dashboard' | 'portable_3d' | 'car_exterior_3d' | 'off';
  radioSpatialHint?: string;
  radioCabinBass?: boolean;
  radioSpeedFx?: number;
  scannerState?: ScannerSnapshot;
  ammunationBlip?: { x: number; z: number };
  ownedAttachments?: AttachmentId[];
  headshotFlash?: boolean;
  killCamActive?: boolean;
  perfMode?: 'eco' | 'balanced' | 'high';
  gamepadActive?: boolean;
  gamepadName?: string;
  timeLabel: string;
  weatherLabel: string;
  missionActiveId: string | null;
  missionTitle: string;
  missionKind: 'story' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway' | 'taxi' | 'ambulance' | null;
  missionObjective: string;
  missionTimer: number;
  missionProgress: number;
  missionReward: number;
  missionDistMeters?: number;
  missionHeistObjectiveType?: string;
  missionComplication?: string;
  missionBonusLoot?: string;
  missionWeaponDrop?: WeaponId | 'none';
  missionIsGenerated?: boolean;
  missionCheckpointBonusesEarned?: number;
  missionCheckpoints?: Array<{
    x: number;
    z: number;
    label: string;
    done: boolean;
    active: boolean;
    cashBonus: number;
  }>;
  missionRewardSummary?: {
    codename: string;
    reputationBonus: number;
    armorRefill: boolean;
    nitroRefill: boolean;
    bonusCondition: string;
  };
  aiMissionBusy?: boolean;
  missionRewardPopup?: {
    title: string;
    codename: string;
    isGenerated: boolean;
    baseCash: number;
    checkpointCash: number;
    timeBonusCash: number;
    multiplierCash: number;
    empireCash: number;
    totalCash: number;
    reputationBonus: number;
    weaponDrop?: string;
    bonusLoot?: string;
    armorRefill?: boolean;
    nitroRefill?: boolean;
    timeLeft: number;
  } | null;
  unreadPhoneCount?: number;
  incomingCall?: {
    contractId: string;
    fixerName: string;
    fixerPhone: string;
    fixerColor: string;
    title: string;
    kind: 'heist' | 'getaway' | 'assassination' | 'delivery' | 'race';
    channel: 'phone' | 'street';
    smsPreview: string;
    reward: number;
    timeLeft: number;
    totalTime: number;
  } | null;
  storyChapter?: number;
  storyStages?: Array<{ label: string; done: boolean; active: boolean; cashBonus?: number }>;
  storyDialogue?: {
    speaker: string;
    role: string;
    line: string;
    callsign?: string;
    code?: string;
    isDispatch?: boolean;
  } | null;
  storyCompletedCount?: number;
  storyTotalCount?: number;
  missionTarget: { x: number; z: number } | null;
  missionNextTarget?: { x: number; z: number } | null;
  missionContracts: Array<{
    id: string;
    kind: 'story' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway' | 'taxi' | 'ambulance';
    channel?: 'phone' | 'street';
    fixerId?: string;
    fixerPhone?: string;
    smsPreview?: string;
    title: string;
    npcName: string;
    npcRole?: string;
    reward: number;
    bonusCashMultiplier?: number;
    rewardWeaponDrop?: WeaponId | 'none';
    heistObjectiveType?: string;
    complicationModifier?: string;
    randomizedObjectives?: string[];
    wantedStars?: number;
    description: string;
    startX: number;
    startZ: number;
    bestTimeSec?: number | null;
    completed?: boolean;
    chapterNum?: number;
    stageCount?: number;
    bonusLoot?: string;
    targetName?: string;
    dispatchCallsign?: string;
    isGenerated?: boolean;
    phoneUnread?: boolean;
    createdAt?: number;
    streetAddress?: string;
    rewardSummary?: {
      codename: string;
      reputationBonus: number;
      armorRefill: boolean;
      nitroRefill: boolean;
      bonusCondition: string;
    };
  }>;
  raceState?: {
    active: boolean;
    title: string;
    checkpoint: number;
    totalCheckpoints: number;
    timeLeft: number;
    elapsed: number;
    bestTimeSec: number | null;
    countdownLabel: string;
    splitBonusFlash: number;
    splitBonusTimer: number;
    position: number;
    totalRacers: number;
    rivals: Array<{ x: number; z: number; yaw: number; color: string }>;
  } | null;
  transitState?: {
    kind: 'tram' | 'metro';
    name: string;
    speedKmh: number;
    stopName: string;
    nextStopName: string;
    lineColor: string;
    doorsOpen?: boolean;
  } | null;
  transitBlips?: Array<{
    id: string;
    kind: 'tram' | 'metro';
    x: number;
    z: number;
    yaw: number;
    name: string;
    isPlayer: boolean;
  }>;
  transitStationBlips?: Array<{
    x: number;
    z: number;
    kind: 'tram' | 'metro';
    name: string;
  }>;
  stuntJumpsDone: number;
  stuntJumpsTotal: number;
  stuntRampBlips: Array<{ x: number; z: number; yaw: number; completed: boolean }>;
  garageEngineLevel: number;
  garageTurboLevel: number;
  garageNitroLevel?: number;
  garageBodyColor: number;
  garagePaintFinish: CarPaintFinish;
  garagePearlColor?: number;
  garageRimStyle: RimStyle;
  garageRimColor: number;
  garageSpoilerStyle: SpoilerStyle;
  garageNeonColor: number | null;
  garageNeonMode?: 'steady' | 'pulse' | 'strobe';
  garageNeonLayout?: 'full' | 'sides' | 'front_rear';
  garageNitroFlameColor?: number | null;
  nearGarageBayName?: string | null;
  garageStats?: {
    speed: number; // 0..100
    accel: number; // 0..100
    grip: number; // 0..100
    nitro: number; // 0..100
    horsepower?: number;
    zeroToHundred?: number;
    topSpeedKmh?: number;
  };
  garageSaved: Array<{
    id: string;
    name: string;
    bodyColor: number;
    paintFinish?: CarPaintFinish;
    pearlColor?: number;
    rimStyle?: RimStyle;
    rimColor?: number;
    spoilerStyle?: SpoilerStyle;
    neonColor?: number | null;
    neonMode?: 'steady' | 'pulse' | 'strobe';
    neonLayout?: 'full' | 'sides' | 'front_rear';
    nitroFlameColor?: number | null;
    engineLevel: number;
    turboLevel: number;
    nitroLevel?: number;
  }>;
  roadblockBlips: Array<{ x: number; z: number; axis: 'x' | 'z'; heavy?: boolean; hasSpikes?: boolean; spikeOnly?: boolean }>;
  propertyBlips: Array<{
    x: number;
    z: number;
    category: 'safehouse' | 'garage' | 'business';
    owned: boolean;
    hasIncome: boolean;
    name: string;
  }>;
  propertiesOwnedCount: number;
  propertiesPendingIncome: number;
  hasGameSave: boolean;
  saveLabel: string;
  realEstateSummary?: {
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
  };
  propertiesList: Array<{
    id: string;
    name: string;
    category: 'safehouse' | 'garage' | 'business';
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
  }>;
  cinematicBars?: boolean;
  cinematicLabel?: string;
  cinematicModeActive?: boolean;
  actionReplayReady?: boolean;
  actionReplayPrompt?: string;
  slowMoActive?: boolean;
  timeScale?: number;
  stuntPopup?: {
    active: boolean;
    landed: boolean;
    title: string;
    tier: 'CLEAN' | 'AWESOME' | 'INSANE!' | 'GODLIKE!!';
    airtime: number;
    distance: number;
    height: number;
    flips: number;
    rolls: number;
    flipLabel: string;
    score: number;
    cash: number;
    isUnique: boolean;
    camAngleLabel: string;
  };
  territoryBlips?: Array<{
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
  }>;
  territoriesOwned?: number;
  territoriesTotal?: number;
  territoryPerksSummary?: Array<{ icon: string; label: string; color: string }>;
  activeTurfWar?: {
    name: string;
    faction: string;
    color: string;
    progress: number;
    wave: number;
    maxWaves: number;
    enemiesAlive: number;
    bossAlive?: boolean;
    underAttack?: boolean;
    defenseTimer?: number;
    perkLabel?: string;
    perkIcon?: string;
    weaponDrop?: WeaponId;
    reward?: number;
  } | null;
  heliportBlips?: Array<{ x: number; z: number; padX: number; padZ: number; name: string; isPolice?: boolean }>;
  maverickBlips?: Array<{ x: number; z: number; yaw: number; piloted: boolean; isPolice?: boolean }>;
  inHelicopter?: boolean;
  inPoliceHeli?: boolean;
  heliSpotlightOn?: boolean;
  heliName?: string;
  aerialPursuit?: {
    active: boolean;
    targetName: string;
    x: number;
    z: number;
    distM: number;
    lockProgress: number; // 0..1
    lockedOn: boolean;
    timeLeft: number;
    reward: number;
    level: number;
  } | null;
  altitudeM?: number;
  hasParachute?: boolean;
  parachuteOpen?: boolean;
  skydiving?: boolean;
  heistState?: {
    active: boolean;
    phase: 'idle' | 'drill' | 'crack' | 'loot' | 'escape';
    title: string;
    objective: string;
    drillProgress: number;
    drillHeat: number;
    drillJammed: boolean;
    pinsCracked: number;
    totalPins: number;
    dialAngle: number;
    targetStart: number;
    targetWidth: number;
    lootTaken: number;
    lootTotal: number;
    enemiesAlive: number;
    crewAlive: number;
    escapeX: number;
    escapeZ: number;
  };
  heistBlip?: {
    x: number;
    z: number;
    active: boolean;
    phase: 'idle' | 'drill' | 'crack' | 'loot' | 'escape';
    escapeX: number;
    escapeZ: number;
  };
  mpConnected?: boolean;
  mpRoomId?: string;
  mpSelfId?: string;
  mpSelfName?: string;
  mpPlayers?: Array<{
    id: string;
    name: string;
    x: number;
    z: number;
    yaw: number;
    speedKmh: number;
    mode: MpAvatarMode;
    vehicleName: string;
    wantedLevel: number;
    activity: MpActivityMode;
    gangId?: string | null;
    gangTag?: string | null;
    gangColor?: string | null;
    distM: number;
  }>;
  mpGangs?: MpGangState[];
  mpMyGangId?: string | null;
  mpTurfZones?: MpTurfZoneState[];
  mpActiveTurf?: MpTurfZoneState | null;
  mpChat?: MpChatMessage[];
  mpRace?: MpRaceState | null;
  mpHeist?: MpHeistState | null;
  mpSharedWaypoint?: MpSharedWaypoint | null;
  worldEvent?: {
    title: string;
    subtitle: string;
    color: string;
    x: number;
    z: number;
    distMeters: number;
    kind: 'armored_truck' | 'exotic_export';
  } | null;
  blownTires?: [boolean, boolean, boolean, boolean];
  rangeChallenge?: {
    active: boolean;
    timeLeft: number;
    hits: number;
    bestHits: number;
  } | null;
}

export const VEHICLE_PRESETS: Record<VehicleKind, VehicleConfig> = {
  sports: {
    kind: 'sports',
    name: 'INFERNUS GT',
    bodyColor: 0xe62e2d,
    accentColor: 0x151821,
    maxSpeed: 64,
    accel: 40,
    brake: 52,
    handling: 2.85,
    grip: 8.2,
    length: 4.5,
    width: 1.98,
    hasSpoiler: true,
    hasStripe: true,
    driftFactor: 1.34,
    redlineRpm: 9200,
  },
  muscle: {
    kind: 'muscle',
    name: 'SABRE TURBO',
    bodyColor: 0xff8c1a,
    accentColor: 0x12141a,
    maxSpeed: 52,
    accel: 34,
    brake: 40,
    handling: 2.45,
    grip: 6.2,
    length: 4.7,
    width: 2.0,
    hasStripe: true,
    driftFactor: 1.44,
    redlineRpm: 7200,
  },
  suv: {
    kind: 'suv',
    name: 'GRANGER 4X4',
    bodyColor: 0x1f6b5c,
    accentColor: 0x262930,
    maxSpeed: 39,
    accel: 24,
    brake: 30,
    handling: 2.05,
    grip: 7.5,
    length: 4.9,
    width: 2.12,
    driftFactor: 0.76,
    redlineRpm: 6000,
  },
  taxi: {
    kind: 'taxi',
    name: 'METRO CAB',
    bodyColor: 0xf4c41c,
    accentColor: 0x1c1c1e,
    maxSpeed: 40,
    accel: 25,
    brake: 32,
    handling: 2.3,
    grip: 6.8,
    length: 4.55,
    width: 1.92,
    hasTaxiSign: true,
    driftFactor: 0.96,
    redlineRpm: 6600,
  },
  police: {
    kind: 'police',
    name: 'LSPD CRUISER',
    bodyColor: 0x141923,
    accentColor: 0xf5f7fa,
    maxSpeed: 50,
    accel: 33,
    brake: 40,
    handling: 2.6,
    grip: 7.6,
    length: 4.65,
    width: 1.98,
    hasLightbar: true,
    driftFactor: 1.08,
    redlineRpm: 7600,
  },
  ambulance: {
    kind: 'ambulance',
    name: 'LSFD AMBULANCE',
    bodyColor: 0xf4f7fb,
    accentColor: 0xe02432,
    maxSpeed: 43,
    accel: 27,
    brake: 34,
    handling: 2.25,
    grip: 7.5,
    length: 4.95,
    width: 2.15,
    hasStripe: true,
    hasLightbar: true,
    driftFactor: 0.74,
    redlineRpm: 6000,
  },
  bus: {
    kind: 'bus',
    name: 'EXPRESS BUS',
    bodyColor: 0x0ec4b8,
    accentColor: 0xfff3e0,
    maxSpeed: 48,
    accel: 26,
    brake: 36,
    handling: 2.1,
    grip: 8.2,
    length: 11.4,
    width: 2.68,
    hasStripe: true,
    driftFactor: 0.52,
    redlineRpm: 5800,
  },
  motorcycle: {
    kind: 'motorcycle',
    name: 'PCJ-600 SUPERBIKE',
    bodyColor: 0xe62939,
    accentColor: 0x161a22,
    maxSpeed: 66,
    accel: 46,
    brake: 50,
    handling: 3.45,
    grip: 9.2,
    length: 2.25,
    width: 0.82,
    hasStripe: true,
    driftFactor: 1.05,
    redlineRpm: 13500,
  },
  scooter: {
    kind: 'scooter',
    name: 'FAGGIO SCOOTER',
    bodyColor: 0x1bc4b8,
    accentColor: 0xf4f0e4,
    maxSpeed: 30,
    accel: 24,
    brake: 32,
    handling: 3.65,
    grip: 9.0,
    length: 1.88,
    width: 0.72,
    driftFactor: 0.82,
    redlineRpm: 8600,
  },
  escooter: {
    kind: 'escooter',
    name: 'VOLT E-SCOOTER',
    bodyColor: 0x1d232d,
    accentColor: 0x3eff8a,
    maxSpeed: 19,
    accel: 28,
    brake: 34,
    handling: 4.15,
    grip: 10.5,
    length: 1.18,
    width: 0.46,
    driftFactor: 0.65,
    redlineRpm: 4800,
  },
};
