import * as THREE from 'three';
import * as xb from 'xrblocks';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import { buildCity, isOnSidewalk, type CityLayout, ROAD_CENTERS, BEACH_START_X, WORLD_MIN, WORLD_MAX_X, WORLD_MAX_Z } from './city';
import {
  buildVehicleModel,
  applyCarPaintFinish,
  applyVehicleRims,
  applyVehicleSpoiler,
  applyVehicleUnderglow,
  applyVehicleUnderglowLayout,
  buildCharacterModel,
  buildPickupModel,
  buildVehicleTargetMarker,
  buildWeaponModel,
  buildGrenadeProjectileModel,
  buildRpgRocketModel,
  buildMuzzleFlashGroup,
  buildMeleeSlashArc,
  buildShootTarget,
  palmWindUniforms,
  type BuiltCharacter,
} from './models';
import { DriftParticleSystem } from './particles';
import { GameAudio } from './audio';
import { RadioPlayer } from './radio';
import { PoliceScanner, type ScannerContext } from './scanner';
import { getLocationInfo } from './streets';
import {
  AMMO_REFILL_PRICE,
  ARMOR_VEST_PRICE,
  AmmuNationManager,
  WEAPON_ATTACHMENTS,
  type AttachmentId,
} from './ammunation';
import { EnvironmentController } from './environment';
import { VolumetricAtmosphere } from './volumetric';
import { MissionManager, type MissionContract, type StoryStageDef } from './missions';
import { TransitManager } from './transit';
import { CivilianTrafficController, computeTrafficCycle, type TrafficSirenSource } from './traffic';
import { StuntJumpManager } from './stunts';
import { PoliceRoadblockManager } from './police';
import { PoliceHelicopterManager } from './helicopter';
import { TacticalAirSupport, type AirSupportCallbacks } from './airSupport';
import { ReplayDirector, type ReplayContext } from './replay';
import { GangTerritoryManager, type GangCallbacks } from './gangs';
import { HeliportManager, type MaverickEntity } from './heliports';
import { BankCasinoHeistManager, type HeistCallbacks } from './heist';
import { CockpitDashboardController } from './cockpit';
import { PropertyManager, type SavedGameState } from './properties';
import { CinematicXRPass } from './postprocess';
import { GamepadController, type GamepadState } from './gamepad';
import {
  buildScaleFromSize,
  loadCharacterConfig,
  saveCharacterConfig,
  type CharacterCustomization,
} from './character';
import {
  GarageStorage,
  GARAGE_LOCATIONS,
  buildAllGarageBays,
  getNearestGarage,
  PAINT_PRICE,
  REPAIR_PRICE,
  ENGINE_PRICES,
  TURBO_PRICES,
  NITRO_PRICES,
  ENGINE_STAGE_NAMES,
  TURBO_STAGE_NAMES,
  NITRO_STAGE_NAMES,
  RIM_STYLES,
  RIM_COLORS,
  SPOILER_STYLES,
  NEON_COLORS,
  NITRO_FLAME_COLORS,
  UNDERGLOW_LAYOUTS,
  type NeonMode,
  type UnderglowKitLayout,
} from './garage';
import { GameHud } from './hud';
import {
  VEHICLE_PRESETS,
  WEAPON_PRESETS,
  isTwoWheelerKind,
  type HudSnapshot,
  type CarPaintFinish,
  type RimStyle,
  type SpoilerStyle,
  type VehicleKind,
  type VehicleEntity,
  type PedestrianEntity,
  type PickupEntity,
  type TargetEntity,
  type BulletTracer,
  type WeaponId,
  type GameMode,
  type CameraMode,
  type AABB,
} from './types';
import { MultiplayerManager } from './multiplayer';
import {
  MP_RACE_TRACKS,
  type MpActivityMode,
  type MpHeistState,
  type MpRaceState,
} from './multiplayerProtocol';

// Reusable scratch vectors to avoid per-frame GC
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

const CAR_COLORS = [
  0xd91f26, 0xff6b1a, 0x1678f2, 0x0ea870, 0x6b32d9, 0xedf2fa, 0x1b202b, 0xe6ad14, 0xe8248e, 0x16c8e8, 0xb85c32, 0x72db16,
];
const SHIRT_COLORS = [0xff6f91, 0x3ec6ff, 0xfff07c, 0xf7f7f7, 0x66de93, 0xff8c42, 0xb084f5];
const PANTS_COLORS = [0x263242, 0x3d3c3a, 0x5c4a3c, 0x1f242c];

export class GTAOpenWorldGame extends xb.Script {
  private textures!: ProceduralTextures;
  private city!: CityLayout;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private previewKeyLight!: THREE.DirectionalLight;
  private previewRimLight!: THREE.DirectionalLight;
  private previewFillLight!: THREE.PointLight;
  private env!: EnvironmentController;
  private volumetrics!: VolumetricAtmosphere;
  private missions!: MissionManager;
  private transit!: TransitManager;
  private raceRivals: Array<{
    mesh: THREE.Group;
    pos: THREE.Vector3;
    yaw: number;
    speed: number;
    maxSpeed: number;
    step: number;
    color: string;
    finished: boolean;
  }> = [];
  private raceSplitFlash = 0;
  private raceSplitFlashTimer = 0;
  private storyTargetVehicle: VehicleEntity | null = null;
  private storyTargetMarker: THREE.Group | null = null;
  private storyGuards: Array<{
    mesh: THREE.Group;
    leftLeg: THREE.Object3D;
    rightLeg: THREE.Object3D;
    leftArm: THREE.Object3D;
    rightArm: THREE.Object3D;
    muzzleFlash: THREE.Mesh;
    pos: THREE.Vector3;
    yaw: number;
    hp: number;
    maxHp: number;
    fireCooldown: number;
    muzzleTimer: number;
    hitFlash: number;
    alive: boolean;
    walkPhase: number;
    isHvt?: boolean;
    label?: string;
    hvtMarker?: THREE.Mesh;
  }> = [];
  private storyGuardTracers: Array<{ mesh: THREE.Mesh; age: number; maxAge: number }> = [];
  private storyDialogue: {
    speaker: string;
    role: string;
    line: string;
    callsign?: string;
    code?: string;
    isDispatch?: boolean;
  } | null = null;
  private storyDialogueTimer = 0;
  private liveDispatchCooldown = 0;
  private hvtMidlineSent = false;
  private stunts!: StuntJumpManager;
  private roadblocks!: PoliceRoadblockManager;
  private helicopters!: PoliceHelicopterManager;
  private incomingCall: {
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
  } | null = null;
  private nextDynamicCallTimer = 15.0;
  private aiMissionBusy = false;
  private missionRewardPopup: HudSnapshot['missionRewardPopup'] = null;
  private airSupport!: TacticalAirSupport;
  private airSupportCallbacks!: AirSupportCallbacks;
  private gangs!: GangTerritoryManager;
  private heliports!: HeliportManager;
  private playerHeli: MaverickEntity | null = null;
  private aerialPursuit: {
    active: boolean;
    targetName: string;
    x: number;
    z: number;
    vx: number;
    vz: number;
    goalX: number;
    goalZ: number;
    speed: number;
    lockProgress: number;
    lockedOn: boolean;
    timeLeft: number;
    reward: number;
    level: number;
    beacon: THREE.Group;
  } | null = null;
  private hasParachute = false;
  private skydiving = false;
  private parachuteOpen = false;
  private footVelX = 0;
  private footVelY = 0;
  private footVelZ = 0;
  private gangCallbacks!: GangCallbacks;
  private bankHeist!: BankCasinoHeistManager;
  private heistCallbacks!: HeistCallbacks;
  private cockpit!: CockpitDashboardController;
  private properties!: PropertyManager;
  private cachedSave: SavedGameState | null = null;
  private postPass: CinematicXRPass | null = null;
  private lastPerfTickMs = 0;
  private emaFrameMs = 16.6;
  private perfWarmupFrames = 12;
  private perfTierLevel: 0 | 1 | 2 = 1;
  private perfCooldownSec = 0;
  private perfMode: 'eco' | 'balanced' | 'high' = 'balanced';
  private vehCullDist = 118;
  private pedCullDist = 86;
  private shadowFrameCounter = 0;
  private lastHudUpdateMs = 0;
  private lastCityLodMs = 0;
  private garage = new GarageStorage();
  private audio = new GameAudio();
  private radio = new RadioPlayer();
  private scanner = new PoliceScanner();
  private lastDrivenCar: VehicleEntity | null = null;
  private curRadioSpatialMode: 'dashboard' | 'portable_3d' | 'car_exterior_3d' | 'off' = 'dashboard';
  private curRadioSpatialHint = '';
  private _audioCamPos = new THREE.Vector3();
  private _audioCamFwd = new THREE.Vector3();
  private _audioCamUp = new THREE.Vector3();
  private _audioCamRight = new THREE.Vector3();
  private ammuNation!: AmmuNationManager;
  private laserBeam!: THREE.Mesh;
  private laserDot!: THREE.Mesh;
  private killCamTimer = 0;
  private killCamCooldown = 0;
  private killCamTarget = new THREE.Vector3();
  private killCamLabel = '';
  private headshotFlashTimer = 0;
  private stuntFlipAccum = 0;
  private stuntRollAccum = 0;
  private stuntFlipCount = 0;
  private stuntRollCount = 0;
  private stuntLandedTimer = 0;
  private stuntCamAngleLabel = 'LOW HERO';
  private stuntLandedPopup: HudSnapshot['stuntPopup'] | null = null;
  private hud!: GameHud;

  private vehicles: VehicleEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private pickups: PickupEntity[] = [];
  private driftParticles!: DriftParticleSystem;
  private mp!: MultiplayerManager;
  private mpBreachTickTimer = 0;
  private mpLootTickTimer = 0;
  private mpUnjamHoldTimer = 0;
  private mpHeistLastPhase = '';
  private mpGetawayPingCooldown = 0;
  private mpHeliBoardTimer = 0;
  private mpHeliLastLzId = '';
  private targets: TargetEntity[] = [];
  private tracers: BulletTracer[] = [];
  private readonly _sharedTracerGeo = new THREE.CylinderGeometry(1, 1, 1, 5).rotateX(Math.PI / 2);
  private readonly _sharedFlashGeo = new THREE.SphereGeometry(1, 6, 6);
  private readonly _heliSearchVec = new THREE.Vector3();
  private readonly _shotStartVec = new THREE.Vector3();
  private readonly _shotEndVec = new THREE.Vector3();
  private readonly _shotSegVec = new THREE.Vector3();

  private wrapAngle(a: number): number {
    if (!Number.isFinite(a)) return 0;
    let r = (a + Math.PI) % (Math.PI * 2);
    if (r < 0) r += Math.PI * 2;
    return r - Math.PI;
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, radius: number, color: number, maxAge: number, opacity = 0.94) {
    if (this.tracers.length >= 48) {
      const oldest = this.tracers.shift()!;
      this.remove(oldest.mesh);
      (oldest.mesh.material as THREE.Material).dispose();
    }
    this._shotSegVec.copy(end).sub(start);
    const len = Math.max(0.5, this._shotSegVec.length());
    const mesh = new THREE.Mesh(
      this._sharedTracerGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity }),
    );
    mesh.scale.set(radius, radius, len);
    mesh.position.copy(start).addScaledVector(this._shotSegVec, 0.5);
    mesh.lookAt(end);
    this.add(mesh);
    this.tracers.push({ mesh, age: 0, maxAge });
  }

  private spawnFlash(pos: THREE.Vector3, radius: number, color: number, maxAge: number, opacity = 0.95) {
    if (this.tracers.length >= 54) {
      const oldest = this.tracers.shift()!;
      this.remove(oldest.mesh);
      (oldest.mesh.material as THREE.Material).dispose();
    }
    const mesh = new THREE.Mesh(
      this._sharedFlashGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity }),
    );
    mesh.scale.setScalar(radius);
    mesh.position.copy(pos);
    this.add(mesh);
    this.tracers.push({ mesh, age: 0, maxAge });
  }
  private skidTimer = 0;
  private targetMarker!: THREE.Group;
  private waypoint: { x: number; z: number } | null = null;
  private waypointBeacon!: THREE.Group;
  private outOfCombatTimer = 0;
  private armorRegenTimer = 35;

  // Weapon & combat state (always start unarmed; equip via TAB wheel or 1-9 keys!)
  private currentWeapon: WeaponId = 'unarmed';
  private previousWeapon: WeaponId = 'pistol';
  private weaponAmmo: Record<WeaponId, number> = {
    unarmed: 0,
    bat: 0,
    katana: 0,
    pistol: 12,
    smg: 32,
    shotgun: 8,
    rifle: 30,
    rpg: 3,
    grenade: 6,
  };
  private reloading = false;
  private reloadTimer = 0;
  private fireCooldown = 0;
  private fireStanceTimer = 0;
  private muzzleFlashColorHex = '#ffcf6a';
  private readonly _tmpMuzzleTarget = new THREE.Vector3();
  private hitMarkerTimer = 0;
  private hitMarkerCritical = false;
  private weaponMeshes: Partial<Record<WeaponId, THREE.Group>> = {};
  private fpWeaponRig!: THREE.Group;
  private fpWeaponMeshes: Partial<Record<WeaponId, THREE.Group>> = {};
  private driveByRig!: THREE.Group;
  private driveByArm!: THREE.Group;
  private driveByMeshes: Partial<Record<'pistol' | 'smg' | 'grenade', THREE.Group>> = {};
  private driveBySide: 'L' | 'R' = 'R';
  private driveByHoldTimer = 0;
  private driveByRecoil = 0;
  private driveByBrokenCars = new WeakSet<VehicleEntity>();
  private lastDriveByWeapon: 'pistol' | 'smg' | 'grenade' = 'smg';
  private lastOnFootWeapon: WeaponId = 'unarmed';
  private tabPressedAt = 0;
  private fpPitch = 0;
  private fpRecoil = 0;
  private fpBobPhase = 0;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private fovKick = 0;
  private policeFireCooldown = 0;

  // Pooled charred 3D vehicle wreckage shards (shared geo + mat, disposed in dispose())
  private readonly _wreckageGeo = new THREE.BoxGeometry(0.46, 0.22, 0.66);
  private readonly _wreckageMat = new THREE.MeshStandardMaterial({
    color: 0x1e2229,
    roughness: 0.86,
    metalness: 0.34,
  });
  private wreckageShards: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    age: number;
    maxAge: number;
  }> = [];
  private vehicleSmokeTimer = 0;

  // Balanced police pursuit stealth & clean car-swap tracking
  private hotVehicleRef: VehicleEntity | null = null;
  private cleanSwapBonusTimer = 0;
  private starUpgradeCooldown = 0;

  // Periodic dynamic open-world events (Armored Cash Convoy & Exotic Export Sports Car)
  private worldEvent: {
    kind: 'armored_truck' | 'exotic_export';
    title: string;
    subtitle: string;
    color: string;
    vehicle: VehicleEntity;
    dropoffX?: number;
    dropoffZ?: number;
    timeLeft: number;
    intercepted?: boolean;
  } | null = null;
  private nextWorldEventTimer = 78;
  private eventBeaconMesh: THREE.Mesh | null = null;
  private _eventBeaconGeo: THREE.CylinderGeometry | null = null;
  private _eventBeaconMat: THREE.MeshBasicMaterial | null = null;

  // Smart LOD accumulator for distant pedestrian limb updates
  private pedLodAccum = 0;
  private pedLodTick = false;
  private rockets: Array<{
    mesh: THREE.Group;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    age: number;
    trailTimer: number;
  }> = [];
  private thrownGrenades: Array<{
    mesh: THREE.Group;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    fuse: number;
    sparkTimer: number;
    bounced: number;
  }> = [];
  private shockwaves: Array<{
    mesh: THREE.Mesh;
    ring: THREE.Mesh;
    peakIntensity: number;
    pos: THREE.Vector3;
    age: number;
    maxAge: number;
  }> = [];
  private projectileLight!: THREE.PointLight;
  private explosionLight!: THREE.PointLight;
  private tmpNeonColor = new THREE.Color();
  private colliderGrid: Map<number, number[]> = new Map();
  private colliderGridCount = -1;
  private colliderSeenStamp: Int32Array = new Int32Array(0);
  private colliderStamp = 1;
  private muzzleFlash!: THREE.Group;
  private muzzleLight!: THREE.PointLight;
  private muzzleFlashTimer = 0;
  private meleeSlashArc!: THREE.Mesh;
  private meleeSwingTimer = 0;
  private shellCasings: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    age: number;
  }> = [];
  private aimHeld = false;
  private mouseAimHeld = false;
  private padAimHeld = false;
  private gamepad = new GamepadController();
  private padState: GamepadState | null = null;
  private padLbPressedAt = 0;
  private padWeaponWheelOpened = false;
  private lockOnManual = false;
  private hasLockedTarget = false;
  private lockedTargetPos = new THREE.Vector3();
  private shotSpreadBloom = 0;
  private combatTargetHud: HudSnapshot['combatTarget'] = null;
  private envMaps: { day: THREE.Texture; sunset: THREE.Texture; night: THREE.Texture } | null = null;
  private activeEnvBracket: 'day' | 'sunset' | 'night' = 'sunset';
  private mouseDownPos = { x: 0, y: 0 };
  private mouseHeld = false;
  private justEnteredCarAt = 0;

  private playerCar: VehicleEntity | null = null;
  private replay?: ReplayDirector;
  private charConfig: CharacterCustomization = loadCharacterConfig();
  private playerFoot!: BuiltCharacter;
  private playerFootPos = new THREE.Vector3(-1.4, 0, 18.5);
  private playerFootYaw = Math.PI;
  private playerWalkPhase = 0;
  private carjackTimer = 0;
  private carjackCar: VehicleEntity | null = null;
  private carjackStartPos = new THREE.Vector3();
  private carjackTargetPos = new THREE.Vector3();

  private mode: GameMode = 'playing';
  private previewYaw = 0.25;
  private returnToCarOnSpawn = false;
  private cameraMode: CameraMode = 'chase';
  private camOrbitYaw = 0;
  private camOrbitPitch = 0.24;
  private camOnFootYaw = Math.PI;
  private freeCamHoldTimer = 0;
  private camZoomScale = 1.0;
  private isDraggingCam = false;
  private pointerLocked = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private cameraShake = 0;
  private originalBodyVerts = new WeakMap<THREE.BufferGeometry, Float32Array>();
  private chassisDeformTotal = new WeakMap<VehicleEntity, number>();
  private timeScale = 1.0;
  private slowMoActive = false;
  private shootoutTimer = 0;
  private cinemaShotTimer = 0;
  private cinemaShotIdx = 0;
  private cinemaLabel = '';
  private cinemaRoll = 0;
  private cinemaFlybyAnchor = new THREE.Vector3();
  private cinemaFlybyValid = false;
  private prevCameraBeforeCinematic: CameraMode = 'chase';
  private actionReplayPromptTimer = 0;
  private actionReplayPromptText = '';
  private dynoRevTimer = 0;
  private playerUnderglowLight!: THREE.PointLight;
  private isInXRHeadset = false;
  private npcHornCooldown = 0;
  private prevCamYaw = 0;
  private smoothedTurnBlur = 0;
  private smoothedNitro = 0;
  private smoothedDriftBlur = 0;
  private smoothedDriftDir = 0;
  private camTrackYaw = 0;
  private camTrackInit = false;
  private camLookSmoothed = new THREE.Vector3();
  private camLookInit = false;
  private lampSearchTimer = 0;
  private cachedLampPos = new THREE.Vector3();
  private hasCachedLamp = false;
  private nearbyColliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  private activePedIndices: number[] = [];
  private prevThrottleLoad = 0;
  private curThrottleLoad = 0;
  private curTurboBoost = 0;
  private gearShiftCooldown = 0;
  private trafficCycleTimer = 0;
  private traffic!: CivilianTrafficController;
  private readonly _trafficRemoteBuf: Array<{ x: number; z: number; inVehicle: boolean }> = [];
  private readonly _trafficSirenBuf: TrafficSirenSource[] = [];
  private readonly _hornOriginVec = new THREE.Vector3();
  private readonly _busSnapshotsBuf: Array<{ x: number; z: number; speed: number; isPlayer: boolean }> = [];
  private readonly _activeVehIndicesBuf: number[] = [];
  private readonly _hudPoliceBlipsBuf: Array<{ x: number; z: number; yaw: number; tactic?: VehicleEntity['policeTactic']; isSwat?: boolean }> = [];
  private readonly _hudRoadblockBlipsBuf: Array<{ x: number; z: number; axis: 'x' | 'z'; heavy: boolean; hasSpikes: boolean; spikeOnly?: boolean }> = [];
  private readonly _hudPickupBlipsBuf: Array<{ x: number; z: number; kind: PickupEntity['kind']; weaponId?: WeaponId }> = [];
  private readonly _hudCarBlipsBuf: Array<{ x: number; z: number; isPolice: boolean; yaw: number; isParked?: boolean; isBus?: boolean; kind?: VehicleKind; braking?: boolean; turnSignal?: -1 | 0 | 1; waitingAtSignal?: boolean; honking?: boolean }> = [];
  private readonly _hudNpcBlipsBuf: Array<{ x: number; z: number; fleeing?: boolean; rival?: boolean }> = [];
  private readonly _hudTargetBlipsBuf: Array<{ x: number; z: number }> = [];
  private readonly _hudPropertyBlipsBuf: Array<{ x: number; z: number; category: 'safehouse' | 'garage' | 'business'; owned: boolean; hasIncome: boolean; name: string }> = [];
  private readonly _hudWeaponAmmosBuf: Record<WeaponId, number> = {
    unarmed: 0,
    bat: 0,
    katana: 0,
    pistol: 0,
    smg: 0,
    shotgun: 0,
    rifle: 0,
    rpg: 0,
    grenade: 0,
  };
  private readonly _hudWeaponMaxAmmosBuf: Record<WeaponId, number> = {
    unarmed: 0,
    bat: 0,
    katana: 0,
    pistol: 0,
    smg: 0,
    shotgun: 0,
    rifle: 0,
    rpg: 0,
    grenade: 0,
  };
  private readonly _hudTrafficSignalsBuf: { ns: 'green' | 'amber' | 'red'; ew: 'green' | 'amber' | 'red' } = { ns: 'green', ew: 'red' };
  private driftBankedScore = 0;
  private driftBankedTimer = 0;
  private readonly sunProj = new THREE.Vector3();

  private cash = 2500;
  private health = 100;
  private maxHealth = 100;
  private armor = 50;
  private nitro = 100;
  private wantedLevel = 0;
  private evadeTimer = 0;
  private evadeDuration = 12;
  private bustProgress = 0;
  private score = 0;
  private heistsDone = 0;
  private crimeCooldown = 0;
  private recklessHeat = 0;
  private crimeHeat = 0;
  private wantedLastCrime = '';
  private wantedSpottedNow = false;
  private sirenLight: THREE.PointLight | null = null;
  private playerSirenOn = false;
  private nearestLampLight: THREE.PointLight | null = null;
  private carHeadlight: THREE.SpotLight | null = null;
  private policeSpawnTimer = 0;
  private policeHornCooldown = 0;
  private wasHeliSpotted = false;
  private heliSpotBannerCooldown = 0;
  private tirePunctureTimer = 0;
  private tireSparkTimer = 0;
  private lastSpottedX = 0;
  private lastSpottedZ = 0;
  private hasLastSpotted = false;
  private bannerText = '';
  private bannerColor = '#fff';
  private bannerTimer = 0;
  private smokeTimer = 0;
  private waterOffset = 0;
  private idCounter = 0;
  private isSoftwareGl = false;

  private keys: Record<string, boolean> = {};
  private onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
  private onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
  private onContextMenuBound = (e: MouseEvent) => {
    if (this.mode !== 'playing') return;
    const targetEl = e.target instanceof HTMLElement ? e.target : null;
    if (targetEl && targetEl.closest('#gta-hud')) return;
    e.preventDefault();
  };
  private onPointerLockChangeBound = () => {
    const locked = !!document.pointerLockElement;
    this.pointerLocked = locked;
    if (!locked) {
      this.isDraggingCam = false;
    }
  };
  private applyCameraLookDelta(rawDx: number, rawDy: number) {
    // Allow fast crisp flicks while still clamping freak pointer-lock jump spikes
    const dx = THREE.MathUtils.clamp(rawDx, -140, 140);
    const dy = THREE.MathUtils.clamp(rawDy, -140, 140);
    if (this.mode === 'select') {
      this.previewYaw += dx * 0.012;
      return;
    }
    const isFps = this.cameraMode === 'fps' && !this.playerCar && !this.playerHeli && !this.transit?.getActiveVehicle();
    const sensYaw = isFps ? 0.0072 : 0.0086;
    const sensPitch = isFps ? 0.0058 : 0.0062;
    if (isFps) {
      this.camOnFootYaw -= dx * sensYaw;
      this.camOrbitYaw = 0;
      this.playerFootYaw = this.camOnFootYaw;
      this.fpPitch = THREE.MathUtils.clamp(this.fpPitch - dy * sensPitch, -1.15, 1.15);
    } else if (!this.playerCar && !this.playerHeli && !this.transit?.getActiveVehicle()) {
      this.camOnFootYaw -= dx * sensYaw;
      this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * sensPitch, -0.14, 1.08);
    } else {
      this.camOrbitYaw -= dx * sensYaw;
      this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * sensPitch, -0.14, 1.05);
      this.freeCamHoldTimer = 2.6;
    }
  }
  private togglePointerLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
      this.showBanner('SWOBODNY KURSOR [Z]', '#94a3b8', 1.3);
      return;
    }
    const canvas = xb.core?.renderer instanceof THREE.WebGLRenderer ? xb.core.renderer.domElement : null;
    if (canvas && canvas.requestPointerLock) {
      try {
        canvas.requestPointerLock();
        this.showBanner('360° CAMERA LOCKED [Z / ESC TO EXIT]', '#26e6ff', 2.0);
      } catch {
        // Fallback silently to drag look if iframe denies pointer lock
      }
    }
  }
  private onMouseDownBound = (e: MouseEvent) => {
    if (this.replay?.isActive()) {
      this.replay.handlePointerDown(e);
      return;
    }
    if (this.hud?.isWeaponWheelOpen()) return;
    if (e.button === 2 && this.mode === 'playing' && !(e.target instanceof HTMLButtonElement)) {
      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      if (!targetEl || !targetEl.closest('#gta-hud')) {
        this.mouseAimHeld = true;
        this.aimHeld = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.audio.unlock();
        if (this.hasLockedTarget) {
          this.audio.playTargetLock(true);
        }
      }
      return;
    }
    if (e.button === 1 && this.mode === 'playing' && !(e.target instanceof HTMLButtonElement)) {
      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      if (!targetEl || !targetEl.closest('#gta-hud')) {
        e.preventDefault();
        this.audio.unlock();
        this.quickSwapWeapon();
      }
      return;
    }
    if (e.button === 0 && !(e.target instanceof HTMLButtonElement)) {
      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      if (targetEl && targetEl.closest('#gta-hud')) return;
      this.isDraggingCam = true;
      this.mouseHeld = true;
      this.mouseDownPos.x = e.clientX;
      this.mouseDownPos.y = e.clientY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.audio.unlock();
    }
  };
  private onMouseMoveBound = (e: MouseEvent) => {
    if (this.replay?.isActive()) {
      this.replay.handlePointerMove(e);
      return;
    }
    if (this.hud?.isWeaponWheelOpen()) return;
    if (this.pointerLocked) {
      this.applyCameraLookDelta(e.movementX, e.movementY);
      return;
    }
    if (!this.isDraggingCam && !this.aimHeld) return;
    const dx = e.clientX - this.lastMouseX;
    const dy = e.clientY - this.lastMouseY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    this.applyCameraLookDelta(dx, dy);
  };
  private onMouseUpBound = (e: MouseEvent) => {
    if (this.replay?.isActive()) {
      this.replay.handlePointerUp();
      return;
    }
    if (e.button === 2) {
      this.mouseAimHeld = false;
      this.aimHeld = this.padAimHeld;
      return;
    }
    const dist = Math.hypot(e.clientX - this.mouseDownPos.x, e.clientY - this.mouseDownPos.y);
    this.isDraggingCam = false;
    this.mouseHeld = false;
    if (this.hud?.isWeaponWheelOpen()) return;
    if (performance.now() - this.justEnteredCarAt < 350) return;
    if (
      e.button === 0 &&
      !(e.target instanceof HTMLButtonElement) &&
      (this.pointerLocked || dist < 6) &&
      this.mode === 'playing' &&
      (this.currentWeapon !== 'unarmed' || this.aimHeld || this.lockOnManual)
    ) {
      this.tryFireWeapon();
    }
  };
  private onWheelBound = (e: WheelEvent) => {
    if (this.replay?.isActive()) {
      this.replay.handleWheel(e);
      return;
    }
    if (e.target instanceof HTMLButtonElement) return;
    if (this.hud?.isWeaponWheelOpen()) return;
    if (this.mode === 'playing' && (e.shiftKey || this.aimHeld)) {
      this.audio.unlock();
      this.quickCycleWeapon(e.deltaY > 0 ? 1 : -1);
      return;
    }
    this.camZoomScale = THREE.MathUtils.clamp(this.camZoomScale + e.deltaY * 0.0008, 0.65, 1.65);
  };

  init() {
    this.detectSoftwareGl();
    const renderer = xb.core?.renderer;
    let maxAniso = 4;
    if (renderer && renderer instanceof THREE.WebGLRenderer) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !this.isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.sortObjects = true;
      maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

      // 3-phase real-time HDR IBL environment domes (Day / Sunset / Midnight) for realistic PBR clearcoat, chrome & skyscraper glass
      const pmrem = new THREE.PMREMGenerator(renderer);
      const buildEnvMap = (modeIdx: number) => {
        const envScene = new THREE.Scene();
        const envDome = new THREE.Mesh(
          new THREE.SphereGeometry(20, 32, 20),
          new THREE.ShaderMaterial({
            side: THREE.BackSide,
            uniforms: { uMode: { value: modeIdx } },
            vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
            fragmentShader: `
              uniform float uMode;
              varying vec3 vD;
              void main() {
                float y = vD.y;
                vec3 groundC = uMode < 0.5 ? vec3(0.11, 0.14, 0.18) : uMode < 1.5 ? vec3(0.11, 0.08, 0.14) : vec3(0.03, 0.04, 0.09);
                vec3 horizC  = uMode < 0.5 ? vec3(1.36, 1.50, 1.74) : uMode < 1.5 ? vec3(1.94, 1.02, 0.46) : vec3(0.20, 0.32, 0.62);
                vec3 midC    = uMode < 0.5 ? vec3(0.46, 0.84, 1.42) : uMode < 1.5 ? vec3(0.86, 0.44, 0.72) : vec3(0.07, 0.14, 0.34);
                vec3 topC    = uMode < 0.5 ? vec3(0.15, 0.48, 1.08) : uMode < 1.5 ? vec3(0.16, 0.24, 0.68) : vec3(0.02, 0.06, 0.18);
                vec3 c = mix(groundC, horizC, smoothstep(-0.08, 0.05, y));
                c = mix(c, midC, smoothstep(0.05, 0.34, y));
                c = mix(c, topC, smoothstep(0.34, 0.90, y));
                float band = exp(-pow((y - 0.032) * 18.0, 2.0));
                float cityWarm = 0.25 + 0.75 * pow(max(0.0, sin(vD.x * 11.0 + vD.z * 7.0)), 2.0);
                float cityCyan = 0.25 + 0.75 * pow(max(0.0, cos(vD.z * 10.0 - vD.x * 6.0)), 2.0);
                if (uMode > 1.5) {
                  c += (vec3(1.88, 0.36, 1.18) * cityWarm + vec3(0.32, 1.54, 1.96) * cityCyan) * band * 1.38;
                } else if (uMode > 0.5) {
                  c += (vec3(1.96, 0.52, 0.96) * cityWarm + vec3(0.28, 1.48, 1.92) * cityCyan) * band * 1.24;
                } else {
                  c += (vec3(1.74, 0.98, 0.50) * cityWarm + vec3(0.40, 1.14, 1.62) * cityCyan) * band * 0.62;
                }
                // Crisp overhead architectural softbox strips for realistic automotive hood & roof clearcoat reflections
                float softbox1 = exp(-pow((y - 0.38) * 11.0, 2.0)) * (0.3 + 0.7 * pow(max(0.0, cos(vD.x * 3.1)), 1.5));
                float softbox2 = exp(-pow((y - 0.70) * 11.5, 2.0)) * (0.3 + 0.7 * pow(max(0.0, sin(vD.z * 2.9)), 1.5));
                float rimRibbon = exp(-pow((y - 0.14) * 20.0, 2.0)) * max(0.0, sin(vD.x * 4.5 + 1.2));
                vec3 sbCol = uMode > 1.5 ? vec3(0.58, 0.80, 1.18) : uMode > 0.5 ? vec3(1.62, 1.18, 0.96) : vec3(1.44, 1.38, 1.30);
                c += sbCol * (softbox1 * 0.92 + softbox2 * 0.58) + vec3(0.98, 1.08, 1.30) * rimRibbon * 0.34;
                vec3 sDir = normalize(uMode < 0.5 ? vec3(0.35, 0.75, -0.55) : vec3(-0.68, 0.14, -0.7));
                float sun = pow(max(dot(vD, sDir), 0.0001), uMode > 0.5 && uMode < 1.5 ? 24.0 : 46.0);
                vec3 sunC = uMode < 0.5 ? vec3(4.6, 4.2, 3.5) : uMode < 1.5 ? vec3(5.4, 2.85, 1.25) : vec3(1.05, 1.40, 2.30);
                c += sunC * sun;
                gl_FragColor = vec4(c, 1.0);
              }
            `,
          }),
        );
        envScene.add(envDome);
        const tex = pmrem.fromScene(envScene, 0.008).texture;
        envDome.geometry.dispose();
        (envDome.material as THREE.Material).dispose();
        return tex;
      };
      this.envMaps = {
        day: buildEnvMap(0),
        sunset: buildEnvMap(1),
        night: buildEnvMap(2),
      };
      pmrem.dispose();
      xb.core.scene.environment = this.envMaps.sunset;
    }

    // Crisp Vice City Florida sunset aerial depth
    xb.core.scene.background = new THREE.Color(0xc9837e);
    xb.core.scene.fog = new THREE.FogExp2(0xc9837e, 0.00044);

    // High-contrast Vice City golden-hour lighting: cool coastal violet-blue fill vs warm coral-gold key sun
    this.hemiLight = new THREE.HemisphereLight(0x7ca6f2, 0x4b2b2f, 0.54);
    this.add(this.hemiLight);

    const shadowSize = 512;
    this.sunLight = new THREE.DirectionalLight(0xffb56b, 2.1);
    this.sunLight.position.set(66, 26, -60);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.radius = 1.6;
    this.sunLight.shadow.camera.near = 8;
    this.sunLight.shadow.camera.far = 140;
    const sBound = 24; // Tight golden-hour shadow frustum (~9cm/texel at 512px, fast GPU shadow pass)
    this.sunLight.shadow.camera.left = -sBound;
    this.sunLight.shadow.camera.right = sBound;
    this.sunLight.shadow.camera.top = sBound;
    this.sunLight.shadow.camera.bottom = -sBound;
    this.sunLight.shadow.bias = -0.00036;
    this.sunLight.shadow.normalBias = 0.032;
    this.add(this.sunLight);
    this.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x6cd2ff, 0.48);
    this.rimLight.position.set(-70, 36, 75);
    this.add(this.rimLight);

    // 3-point portrait studio lights active only while customizing in character select
    this.previewKeyLight = new THREE.DirectionalLight(0xffe1b8, 0);
    this.previewKeyLight.castShadow = false;
    this.add(this.previewKeyLight);
    this.add(this.previewKeyLight.target);

    this.previewRimLight = new THREE.DirectionalLight(0x66d8ff, 0);
    this.previewRimLight.castShadow = false;
    this.add(this.previewRimLight);
    this.add(this.previewRimLight.target);

    this.previewFillLight = new THREE.PointLight(0xaec6f0, 0, 14, 1.35);
    this.add(this.previewFillLight);

    this.sirenLight = new THREE.PointLight(0xff2233, 0, 26, 1.7);
    this.add(this.sirenLight);

    this.nearestLampLight = new THREE.PointLight(0xffc36b, 0, 28, 1.6);
    this.add(this.nearestLampLight);

    this.carHeadlight = new THREE.SpotLight(0xfff1d4, 0, 62, Math.PI * 0.24, 0.48, 1.35);
    this.carHeadlight.castShadow = false;
    this.add(this.carHeadlight);
    this.add(this.carHeadlight.target);

    // Pre-allocated reusable FX lights so rockets, grenades & explosions never trigger WebGL shader recompiles
    this.projectileLight = new THREE.PointLight(0xff8c2b, 0, 14, 1.5);
    this.add(this.projectileLight);
    this.explosionLight = new THREE.PointLight(0xff7722, 0, 34, 1.4);
    this.add(this.explosionLight);

    // Build textures & coastal city
    this.textures = createProceduralTextures(maxAniso);
    this.city = buildCity(this.textures);
    this.add(this.city.group);

    this.env = new EnvironmentController(
      xb.core.scene,
      this.city,
      this.sunLight,
      this.hemiLight,
      this.rimLight,
      renderer instanceof THREE.WebGLRenderer ? renderer : null,
      (proximity) => this.audio.playThunder(proximity),
      (weather, label) => {
        if (this.mode === 'playing') {
          this.showBanner(`POGODA: ${label}`, weather === 'storm' ? '#70c4ff' : '#8ad4ff', weather === 'storm' ? 2.6 : 1.8);
        }
      },
    );
    this.volumetrics = new VolumetricAtmosphere(this.city);
    this.add(this.volumetrics.group);
    this.missions = new MissionManager(xb.core.scene);
    this.missions.ensureInitialContacts(0, 0);
    this.transit = new TransitManager(xb.core.scene);
    this.traffic = new CivilianTrafficController();
    this.add(this.traffic.group);
    this.stunts = new StuntJumpManager(xb.core.scene);
    this.roadblocks = new PoliceRoadblockManager(xb.core.scene);
    this.helicopters = new PoliceHelicopterManager(xb.core.scene, this.isSoftwareGl);
    this.airSupport = new TacticalAirSupport(xb.core.scene, this.city.buildingFootprints);
    this.airSupportCallbacks = {
      onEnemyShot: (from, aimPos, kind, dmg) => {
        if (this.mode !== 'playing') return;
        const isSniper = kind === 'sniper';
        this.spawnTracer(from, aimPos, isSniper ? 0.044 : 0.028, isSniper ? 0xff4d5a : 0xffb347, isSniper ? 0.22 : 0.13, 0.96);
        this.spawnFlash(from, isSniper ? 0.42 : 0.26, isSniper ? 0xff9e7d : 0xffe6a8, 0.09, 0.95);
        this.audio.playGunshot('rifle');
        if (Math.random() < (isSniper ? 0.46 : 0.34)) {
          if (this.playerCar) {
            this.playerCar.health = Math.max(10, this.playerCar.health - (isSniper ? 9 : 4));
            this.spawnSparks(aimPos.x, Math.max(0.8, aimPos.y), aimPos.z, isSniper ? 8 : 4);
          } else {
            this.applyDamage(dmg);
          }
        }
      },
      onSniperAlert: (count) => {
        if (this.mode === 'playing') {
          this.showBanner(`WARNING! ROOFTOP SNIPERS (${count}) — WATCH FOR LASERS!`, '#ff3b4a', 2.6);
        }
      },
      onSwatDropAlert: (count) => {
        if (this.mode === 'playing') {
          this.showBanner(`SWAT DROP! +${count} RAPPELLING FROM CHOPPER!`, '#4aa8ff', 2.5);
        }
      },
      onEnemyKilled: (pos, kind, reward) => {
        this.cash += reward;
        this.score += Math.round(reward * 1.4);
        this.hitMarkerTimer = 0.22;
        this.hitMarkerCritical = true;
        this.audio.playHitMarker(true);
        this.spawnSparks(pos.x, pos.y + 1.0, pos.z, 12);
        this.showBanner(
          kind === 'sniper' ? `SNIPER ELIMINATED! +$${reward}` : `SWAT ELIMINATED! +$${reward}`,
          kind === 'sniper' ? '#ff6b78' : '#70c4ff',
          1.9,
        );
      },
    };
    this.gangs = new GangTerritoryManager(xb.core.scene);
    this.heliports = new HeliportManager(xb.core.scene);
    this.gangCallbacks = {
      onPlayerDamage: (amt) => this.applyDamage(amt),
      onGangsterShot: () => this.audio.playGunshot('pistol'),
      onGangsterKilled: (rewardCash, scoreBonus, x, y, z, isBoss) => {
        const perks = this.gangs.getActivePerks();
        const payout = Math.round(rewardCash * perks.cashMult);
        this.cash += payout;
        this.score += scoreBonus;
        this.hitMarkerTimer = isBoss ? 0.24 : 0.14;
        this.audio.playHitMarker();
        this.spawnSparks(x, y, z, isBoss ? 18 : 8);
        if (isBoss) {
          this.showBanner(`BOSS POKONANY! +$${payout} • ZRZUT BRONI`, '#ffd14a', 3.0);
          this.createPickup('armor', x + 1.2, z, 50);
        }
        // Spawn physical loot drops (cash, ammo, or armor crate where rival falls!)
        const r = Math.random();
        const dropKind: PickupEntity['kind'] = r < 0.34 ? 'ammo' : r < 0.56 ? 'armor' : 'cash';
        this.createPickup(
          dropKind,
          x + (Math.random() - 0.5) * 1.4,
          z + (Math.random() - 0.5) * 1.4,
          dropKind === 'cash' ? Math.round(190 * perks.cashMult) : dropKind === 'armor' ? 35 : 1,
        );
      },
      onTerritoryCaptured: (name, faction, reward, perkLabel, weaponDrop, x, z) => {
        this.cash += reward;
        this.score += 750;
        this.audio.playPickup('heist');
        this.showBanner(
          `CAPTURED ${name} (${faction})! +$${reward.toLocaleString('en-US')} • PERK: ${perkLabel}`,
          '#3dff9e',
          4.8,
        );
        this.spawnWeaponAirdrop(weaponDrop, x, z, `NAGRODA: ${name}`);
      },
      onTerritoryDefended: (name, faction, reward) => {
        this.cash += reward;
        this.score += 550;
        this.audio.playPickup('heist');
        this.showBanner(`DEFENDED ${name} AGAINST ${faction}! +$${reward.toLocaleString('en-US')}`, '#3dff9e', 4.0);
      },
      onTerritoryLost: (name, faction) => {
        this.showBanner(`LOST ${name}! CLAIMED BY ${faction}`, '#ff4455', 4.2);
      },
      onTerritoryUnderAttack: (name, faction, x, z) => {
        this.waypoint = { x, z };
        this.showBanner(`ALARM! ${faction} ATAKUJE ${name}! (USTAWIONO GPS)`, '#ff2e44', 4.8);
      },
      onWaveIncoming: (name, wave, maxWaves, hasBoss) => {
        this.showBanner(
          hasBoss
            ? `GANG BOSS + REINFORCEMENTS IN ${name}! (WAVE ${wave}/${maxWaves})`
            : `GANG REINFORCEMENTS IN ${name}! (WAVE ${wave}/${maxWaves})`,
          hasBoss ? '#ffd14a' : '#ff6b6b',
          2.8,
        );
      },
      onWarStarted: (name, faction, colorCss, perkLabel) => {
        this.showBanner(`WOJNA: ${name} (${faction}) • PERK: ${perkLabel}`, colorCss, 3.4);
      },
      onWeaponDrop: (weaponId, x, z, reason) => {
        this.spawnWeaponAirdrop(weaponId, x, z, reason);
      },
      onProtectionIncome: (amt) => {
        this.cash += amt;
        this.showBanner(`TURF TRIBUTE: +$${amt}`, '#3dff9e', 2.4);
      },
    };
    this.bankHeist = new BankCasinoHeistManager(xb.core.scene);
    this.ammuNation = new AmmuNationManager(xb.core.scene);
    this.laserBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 1, 6).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0.72, depthWrite: false }),
    );
    this.laserBeam.visible = false;
    this.add(this.laserBeam);
    this.laserDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff404d, depthWrite: false }),
    );
    this.laserDot.visible = false;
    this.add(this.laserDot);
    this.heistCallbacks = {
      onPlayerDamage: (amt) => this.applyDamage(amt),
      onCash: (amt) => {
        this.cash += amt;
      },
      onScore: (amt) => {
        this.score += amt;
      },
      onRaiseWanted: (stars, msg) => this.raiseWantedLevel(stars, msg),
      onShot: (isCrew) => this.audio.playGunshot(isCrew ? 'rifle' : 'pistol'),
      onHitMarker: () => {
        this.hitMarkerTimer = 0.14;
        this.audio.playHitMarker();
      },
      onSparks: (x, y, z, count) => this.spawnSparks(x, y, z, count),
      onBanner: (text, color, dur) => this.showBanner(text, color, dur),
      onHeistCompleted: () => {
        this.heistsDone += 1;
      },
      onPickupSound: () => this.audio.playPickup('heist'),
    };
    this.cockpit = new CockpitDashboardController(this.isSoftwareGl);
    this.add(this.cockpit.group);
    this.properties = new PropertyManager(xb.core.scene);
    this.cachedSave = this.properties.loadSavedGame();
    this.add(buildAllGarageBays());
    this.playerUnderglowLight = new THREE.PointLight(0x26e6ff, 0, 10.5, 1.7);
    this.add(this.playerUnderglowLight);
    if (xb.core?.camera) {
      xb.core.camera.near = 0.25;
      xb.core.camera.far = 6800;
      xb.core.camera.updateProjectionMatrix();
    }
    if (xb.core?.effects) {
      this.postPass = new CinematicXRPass();
      this.postPass.setLowQuality(this.isSoftwareGl);
      if (xb.core.camera) {
        this.postPass.setCameraPlanes(xb.core.camera.near, xb.core.camera.far);
      }
      xb.core.effects.addPass(this.postPass);
    }
    this.perfMode = this.detectInitialPerfMode();
    this.applyPerfMode(this.perfMode, false);

    // Player character model (customizable skins/outfits/accessories) + 8 composite 3D weapon meshes
    const weaponMounts: Array<{ id: Exclude<WeaponId, 'unarmed'>; pos: [number, number, number] }> = [
      { id: 'bat', pos: [0.026, -0.535, 0.05] },
      { id: 'katana', pos: [0.026, -0.535, 0.05] },
      { id: 'pistol', pos: [0.028, -0.525, 0.12] },
      { id: 'smg', pos: [0.028, -0.52, 0.13] },
      { id: 'shotgun', pos: [0.03, -0.515, 0.15] },
      { id: 'rifle', pos: [0.028, -0.515, 0.14] },
      { id: 'rpg', pos: [0.028, -0.49, 0.08] },
      { id: 'grenade', pos: [0.028, -0.51, 0.08] },
    ];
    this.fpWeaponRig = new THREE.Group();
    this.fpWeaponRig.visible = false;
    this.add(this.fpWeaponRig);
    for (const wm of weaponMounts) {
      const m = buildWeaponModel(wm.id);
      m.position.set(wm.pos[0], wm.pos[1], wm.pos[2]);
      this.weaponMeshes[wm.id] = m;

      const fpM = buildWeaponModel(wm.id);
      fpM.visible = false;
      this.fpWeaponMeshes[wm.id] = fpM;
      this.fpWeaponRig.add(fpM);
    }

    // 3D Drive-By leaning arm + pistol/SMG/grenade rig extending cleanly out the vehicle window
    this.driveByRig = new THREE.Group();
    this.driveByRig.visible = false;
    this.driveByArm = new THREE.Group();
    const sleeveMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.11, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.08 }),
    );
    sleeveMesh.position.set(0, 0, 0.14);
    const forearmMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.085, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xc89572, roughness: 0.65, metalness: 0.04 }),
    );
    forearmMesh.position.set(0, 0, 0.36);
    const handMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.085, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xc89572, roughness: 0.68, metalness: 0.02 }),
    );
    handMesh.position.set(0, 0, 0.49);
    this.driveByArm.add(sleeveMesh, forearmMesh, handMesh);
    for (const dId of ['pistol', 'smg', 'grenade'] as const) {
      const dm = buildWeaponModel(dId);
      dm.position.set(0, 0.02, dId === 'grenade' ? 0.52 : 0.56);
      dm.visible = false;
      this.driveByMeshes[dId] = dm;
      this.driveByArm.add(dm);
    }
    this.driveByRig.add(this.driveByArm);
    this.add(this.driveByRig);

    this.rebuildPlayerCharacter();
    this.syncWeaponMeshes();

    // 3D Volumetric Muzzle Flash + real-time street illumination PointLight + Melee Slash Arc
    this.muzzleFlash = buildMuzzleFlashGroup(this.textures.glowSprite);
    this.add(this.muzzleFlash);
    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 16, 1.5);
    this.add(this.muzzleLight);
    this.meleeSlashArc = buildMeleeSlashArc();
    this.add(this.meleeSlashArc);

    // 3D GPS Waypoint beacon pillar controlled by interactive minimap
    this.waypointBeacon = new THREE.Group();
    const wpPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 42, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffca3a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
    );
    wpPillar.position.y = 21;
    const wpRing = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.0, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffca3a, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    wpRing.position.y = 0.08;
    this.waypointBeacon.add(wpPillar, wpRing);
    this.waypointBeacon.visible = false;
    this.add(this.waypointBeacon);

    // Floating vehicle entry target marker (shown over nearest car when on foot)
    this.targetMarker = buildVehicleTargetMarker();
    this.targetMarker.visible = false;
    this.add(this.targetMarker);

    // GPU-instanced zero-GC tire drift smoke, HDR sparks & fading skidmark buffer
    this.driftParticles = new DriftParticleSystem(xb.core.scene, this.textures);

    // Real-time WebSocket Online Multiplayer (Cruising, Synced Street Races & Crew Heists)
    this.mp = new MultiplayerManager(this.textures, this.driftParticles, {
      onBanner: (text, color, dur) => this.showBanner(text, color, dur),
      onRaceCountdown: (sec, title) => {
        if (sec > 0) {
          this.audio.playWheelTick();
          this.showBanner(`🏁 ${title} — START ZA ${sec}...`, '#ffcf48', 1.1);
        } else {
          this.audio.playCheckpointPass(false);
          this.showBanner(`🏁 ${title} — START!!`, '#5ee68a', 2.0);
        }
      },
      onRaceStartGrid: (race, participantIndex) => this.teleportToMpRaceGrid(race, participantIndex),
      onRacePayout: (payout, rank, title) => {
        this.cash += payout;
        this.score += rank === 1 ? 1500 : 750;
        this.audio.playCheckpointPass(true);
        this.showBanner(`🏁 ${title}: #${rank} MIEJSCE! +$${payout.toLocaleString('en-US')}`, '#ffcf48', 4.4);
      },
      onHeistStarted: (heist) => {
        const selfId = this.mp?.getSelfId();
        const me = heist.members.find((m) => m.id === selfId);
        const navTarget = me?.role === 'KIEROWCA' && heist.getawayPos
          ? heist.getawayPos
          : (heist.securityPos ?? heist.targetPos);
        this.waypoint = { x: navTarget.x, z: navTarget.z };
        this.waypointBeacon.position.set(navTarget.x, 0, navTarget.z);
        this.waypointBeacon.visible = true;
        this.mpHeistLastPhase = heist.phase;
        this.mpUnjamHoldTimer = 0;
        this.audio.playPoliceHorn();
        const roleHint = me?.role === 'KIEROWCA'
          ? 'PARK GETAWAY CAR IN THE GREEN ZONE!'
          : 'HACK SECURITY AND DRILL THE VAULT!';
        this.showBanner(`🏦 ${heist.title} — ${roleHint}`, '#ffcf48', 4.6);
      },
      onHeistPayout: (payout, title) => {
        this.cash += payout;
        this.score += 1800;
        this.heistsDone += 1;
        this.mpHeistLastPhase = '';
        this.mpHeliLastLzId = '';
        this.mpHeliBoardTimer = 0;
        this.audio.playPickup('heist');
        this.showBanner(`💰 ${title} COMPLETE! +$${payout.toLocaleString('en-US')}`, '#3dff9e', 4.8);
      },
      onHeistHeliEvent: (ev) => {
        if (ev.kind === 'dispatched' || ev.kind === 'relocated') {
          this.waypoint = { x: ev.x, z: ev.z };
          this.waypointBeacon.position.set(ev.x, 0, ev.z);
          this.waypointBeacon.visible = true;
          this.mpHeliBoardTimer = 0;
          this.audio.playPoliceHorn();
          this.showBanner(ev.message, ev.kind === 'relocated' ? '#f97316' : '#38bdf8', 4.6);
        } else if (ev.kind === 'arrived') {
          this.audio.playCheckpointPass(true);
          this.showBanner(ev.message, '#3dff9e', 4.4);
        } else if (ev.kind === 'flare') {
          this.spawnSparks(ev.x, 0.8, ev.z, 12);
          this.audio.playCheckpointPass(false);
          this.showBanner(ev.message, '#5ee68a', 3.6);
        } else if (ev.kind === 'boarded') {
          this.audio.playCarDoor();
          this.showBanner(ev.message, '#67e8f9', 3.2);
        } else if (ev.kind === 'liftoff') {
          this.wantedLevel = 0;
          this.evadeTimer = 0;
          this.bustProgress = 0;
          this.crimeHeat = 0;
          this.wantedLastCrime = '';
          this.wantedSpottedNow = false;
          this.hasLastSpotted = false;
          this.waypoint = null;
          this.waypointBeacon.visible = false;
          this.audio.playCheckpointPass(true);
          this.showBanner(ev.message, '#3dff9e', 5.0);
        }
      },
      onTurfPayout: (amount, ownedCount, dominationBonus) => {
        this.cash += amount;
        this.score += Math.round(amount * 0.25);
        this.audio.playPickup('cash');
        this.showBanner(
          `🏴 TURF INCOME: +$${amount.toLocaleString('en-US')} (${ownedCount} ${ownedCount === 1 ? 'zone' : 'zones'}${dominationBonus ? ' • DOMINATION BONUS!' : ''})`,
          dominationBonus ? '#fbbf24' : '#3dff9e',
          4.2,
        );
      },
      onTurfCaptured: (zoneName, gangTag, gangName, gangColor) => {
        this.audio.playCheckpointPass(true);
        this.showBanner(`🏴 [${gangTag}] ${gangName} CAPTURED ${zoneName}!`, gangColor || '#3dff9e', 4.4);
      },
      onRemoteHorn: (rx, rz) => {
        const p = this.getPlayerPos();
        if (Math.hypot(rx - p.x, rz - p.z) < 65) {
          this.audio.playHorn();
        }
      },
      onSharedWaypoint: (wp) => {
        if (wp) {
          this.waypoint = { x: wp.x, z: wp.z };
          this.waypointBeacon.position.set(wp.x, 0, wp.z);
          this.waypointBeacon.visible = true;
        }
      },
    });
    this.add(this.mp.group);
    this.mp.connect({
      shirtColor: this.charConfig.shirtColor,
      pantsColor: this.charConfig.pantsColor,
      skinColor: this.charConfig.skinColor,
      hairColor: this.charConfig.hairColor,
    });

    // Spawn player sports car on the central boulevard facing north
    this.spawnInitialWorld();

    if (renderer && renderer instanceof THREE.WebGLRenderer) {
      const cap = this.isSoftwareGl ? 0.85 : this.perfMode === 'eco' ? 0.85 : this.perfMode === 'high' ? 1.35 : 1.0;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
      if (!this.isSoftwareGl && xb.core?.camera) {
        renderer.compile(xb.core.scene, xb.core.camera);
      }
    }

    // Register listeners (capture pointerdown globally so clicking unlocks Web Audio and frees button focus for WASD/E/F)
    window.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      if (!(e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement)) {
        const ae = document.activeElement as HTMLElement | null;
        if (ae && ae !== document.body) ae.blur();
        window.focus();
      }
    }, true);
    window.addEventListener('keydown', this.onKeyDownBound, true);
    window.addEventListener('keyup', this.onKeyUpBound, true);
    window.addEventListener('blur', this.onWindowBlurBound);
    document.addEventListener('visibilitychange', this.onWindowBlurBound);
    window.addEventListener('contextmenu', this.onContextMenuBound);
    window.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('wheel', this.onWheelBound, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);

    // HUD
    this.hud = new GameHud(this.city.buildingFootprints, {
      onRestart: () => this.restartGame(),
      onToggleMute: () => {
        this.audio.unlock();
        this.audio.setMuted(!this.audio.muted);
      },
      onCycleCamera: () => this.cycleCamera(),
      onToggleFirstPerson: () => this.toggleFirstPerson(),
      onOpenReplay: () => this.toggleReplayMode(),
      onToggleDrone: () => this.toggleDroneMode(),
      onSetControl: (k, down) => {
        this.audio.unlock();
        this.keys[k] = down;
      },
      onAction: () => {
        this.audio.unlock();
        if (!this.playerCar && !this.playerHeli && !this.transit?.getActiveVehicle()) {
          const pPos = this.playerFootPos;
          const busyPrompt =
            this.ammuNation.isNearShop(pPos.x, pPos.z, 9.5) ||
            this.bankHeist.isNearStart(pPos.x, pPos.y, pPos.z, 6.8) ||
            !!this.heliports.getNearestMaverick(pPos.x, pPos.y, pPos.z, 6.8) ||
            !!this.heliports.getNearestGroundElevator(pPos.x, pPos.y, pPos.z, 5.2) ||
            !!this.heliports.getNearestTopElevator(pPos.x, pPos.y, pPos.z, 5.2) ||
            !!this.transit.getNearestBoardable(pPos.x, pPos.y, pPos.z) ||
            !!this.missions.getNearestOffer(pPos.x, pPos.z, 6.0) ||
            !!this.findNearestStealableVehicle(6.8);
          if (!busyPrompt && this.interactWithNearestPedestrian()) {
            return;
          }
        }
        this.handleEnterExitVehicle();
      },
      onSelectWeapon: (wid) => {
        this.audio.unlock();
        this.equipWeapon(wid);
      },
      onWeaponWheelHover: (wid) => {
        this.audio.unlock();
        this.audio.playWheelTick(WEAPON_PRESETS[wid].category);
      },
      onWeaponWheelOpen: (open) => {
        this.audio.unlock();
        this.audio.playWheelOpen(open);
      },
      onWeaponPreviewSound: (wid) => {
        this.audio.unlock();
        this.audio.playWeaponPreview(wid);
      },
      onReload: () => {
        this.audio.unlock();
        this.startReload();
      },
      onFire: () => {
        this.audio.unlock();
        this.tryFireWeapon();
      },
      onSetWaypoint: (pt) => {
        this.waypoint = pt;
        if (pt) {
          this.waypointBeacon.position.set(pt.x, 0, pt.z);
          this.waypointBeacon.visible = true;
          this.showBanner('PUNKT GPS USTAWIONY NA MAPIE', '#ffca3a', 1.8);
        } else {
          this.waypointBeacon.visible = false;
        }
      },
      onRadioPrev: () => this.switchRadio('prev'),
      onRadioNext: () => this.switchRadio('next'),
      onRadioPrevTrack: () => this.switchRadio('prevTrack'),
      onRadioNextTrack: () => this.switchRadio('track'),
      onRadioSelectStation: (index) => this.selectRadioStation(index),
      onRadioSelectTrack: (stIdx, trIdx) => this.selectRadioTrack(stIdx, trIdx),
      onRadioTriggerDj: (stIdx) => this.triggerRadioDj(stIdx),
      onRadioSetVolume: (vol) => this.radio.setVolume(vol),
      onRadioToggleMute: () => {
        const vol = this.radio.toggleMute();
        this.showBanner(vol === 0 ? 'RADIO MUTED' : `RADIO VOLUME: ${Math.round(vol * 100)}%`, '#2ee6d6', 1.2);
      },
      onRadioTuneMhz: (mhz, snap) => this.tuneRadioMhz(mhz, snap),
      onRadioScan: (dir) => this.scanRadio(dir),
      onRadioTuneGenre: (group) => this.tuneRadioGenre(group),
      onRadioTogglePortable: () => {
        const next = !this.radio.isPortable();
        this.radio.setPortable(next);
        this.showBanner(
          next ? '🎧 PORTABLE RADIO ON (Plays on foot)' : '🔊 3D CAR AUDIO: Spatial cabin playback',
          next ? '#5ee68a' : '#ffca3a',
          2.0,
        );
      },
      onRadioAddCustomTrack: (cfg) => {
        this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
        const res = this.radio.addCustomTrack(cfg, true);
        if (res) {
          this.showBanner(`DODANO MIKS: ${res.config.title.toUpperCase()} (${res.config.bpm} BPM)`, res.state.stationColor, 2.2);
        }
      },
      onRadioUpdateCustomTrack: (id, patch) => {
        this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
        const state = this.radio.updateCustomTrack(id, patch, true);
        if (state) {
          this.showBanner(`ZAKTUALIZOWANO: ${state.trackTitle.toUpperCase()}`, state.stationColor, 1.8);
        }
      },
      onRadioDeleteCustomTrack: (id) => {
        const state = this.radio.deleteCustomTrack(id);
        if (state) {
          this.showBanner('CUSTOM TRACK REMOVED', '#f87171', 1.6);
        }
      },
      onRadioGetCustomTrack: (id) => this.radio.getCustomTrackConfig(id),
      onRadioImportAudioFile: (file, stationId, title, artist) => {
        this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
        const res = this.radio.importAudioTrack(file, stationId, title, artist, true);
        if (res) {
          this.showBanner(`ZAIMPORTOWANO: ${res.state.trackTitle.toUpperCase()}`, '#38bdf8', 2.2);
        }
      },
      onRadioSetMix: (patch) => {
        this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
        this.radio.setMixParams(patch);
      },
      onScannerToggle: () => {
        const next = !this.scanner.isEnabled();
        this.scanner.setEnabled(next);
        this.showBanner(next ? 'SKANER LSPD: WŁĄCZONY' : 'SKANER LSPD: WYŁĄCZONY', next ? '#38bdf8' : '#94a3b8', 1.5);
      },
      onScannerToggleVoice: () => {
        const next = !this.scanner.isVoiceEnabled();
        this.scanner.setVoiceEnabled(next);
        this.showBanner(next ? 'GŁOS SKANERA: WŁĄCZONY' : 'GŁOS SKANERA: WYCISZONY', next ? '#38bdf8' : '#94a3b8', 1.5);
      },
      onScannerCheckIn: () => {
        this.audio.unlock();
        this.scanner.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
        this.scanner.triggerManualCheckIn(this.getScannerContext());
      },
      onBuyAttachment: (id) => this.buyWeaponAttachment(id),
      onBuyAmmo: () => this.buyAmmuAmmo(),
      onBuyArmor: () => this.buyAmmuArmor(),
      onCycleTime: () => {
        this.env.skipTimePreset();
        const st = this.env.getState();
        this.showBanner(`PORA DNIA: ${st.timeLabel}`, '#ffd23f', 1.6);
      },
      onCycleWeather: () => {
        this.env.cycleWeather();
        const st = this.env.getState();
        this.showBanner(`POGODA: ${st.weatherLabel}`, '#8ad4ff', 1.8);
      },
      onCyclePerfMode: () => this.cyclePerfMode(),
      onAcceptContract: (id) => this.acceptContract(id),
      onCancelContract: () => {
        this.missions.cancelContract();
        this.clearRaceRivals();
        this.cleanupStoryEntities(false);
        this.showBanner('KONTRAKT ANULOWANY', '#ff8c8c', 1.6);
      },
      onGenerateGeminiMission: (opts) => this.generateGeminiMission(opts),
      onQuickLaunchGeminiMission: () => void this.quickLaunchGeminiMission(),
      onDismissMissionReward: () => {
        this.missionRewardPopup = null;
      },
      onDeleteGeneratedMission: (id) => this.deleteGeneratedMission(id),
      onMarkPhoneRead: () => this.missions.markPhoneContractsRead(),
      onPhoneDialSound: () => this.audio.playPhoneDial(),
      onAnswerIncomingCall: () => this.answerIncomingCall(),
      onDeclineIncomingCall: () => this.declineIncomingCall(),
      onToggleCinematic: () => this.toggleCinematicCamera(),
      onNextCinematicAngle: () => this.nextCinematicAngle(),
      onGarageSaveCar: () => this.saveCurrentCarToGarage(),
      onGaragePaint: (hex) => this.paintCurrentCar(hex),
      onGaragePaintFinish: (finish) => this.setCarPaintFinish(finish),
      onGarageDualTone: (baseHex, pearlHex) => this.applyDualTonePreset(baseHex, pearlHex),
      onGarageCustomPaint: (baseHex, pearlHex) => this.setCarCustomPaint(baseHex, pearlHex),
      onGarageRimStyle: (style) => this.setCarRimStyle(style),
      onGarageRimColor: (hex) => this.setCarRimColor(hex),
      onGarageSpoiler: (style) => this.setCarSpoiler(style),
      onGarageNeon: (hex) => this.setCarNeon(hex),
      onGarageNeonMode: (mode) => this.setCarNeonMode(mode),
      onGarageNeonLayout: (layout) => this.setCarNeonLayout(layout),
      onGarageNitroFlame: (hex) => this.setCarNitroFlame(hex),
      onGarageUpgradeEngine: () => this.upgradeCurrentEngine(),
      onGarageUpgradeTurbo: () => this.upgradeCurrentTurbo(),
      onGarageUpgradeNitro: () => this.upgradeCurrentNitro(),
      onGarageDynoRev: () => this.triggerGarageDynoRev(),
      onGarageNavigateNearest: () => this.navigateToNearestGarage(),
      onGarageRepair: () => this.repairCurrentCar(),
      onGarageSpawnCar: (id) => this.spawnSavedCar(id),
      onGarageDeleteCar: (id) => {
        this.garage.remove(id);
        this.showBanner('USUNIĘTO POJAZD Z GARAŻU', '#9ab0c9', 1.4);
      },
      onBuyProperty: (id) => this.buyProperty(id),
      onUpgradeProperty: (id) => this.upgradeProperty(id),
      onCollectProperty: (id) => this.collectPropertyIncome(id),
      onCollectAllIncome: () => this.collectAllPropertyIncome(),
      onSaveGame: () => this.saveGameAtSafehouse(),
      onLoadGame: () => this.loadGameFromSafehouse(),
      onCharacterChange: (cfg) => {
        this.charConfig = { ...cfg };
        saveCharacterConfig(this.charConfig);
        this.rebuildPlayerCharacter();
      },
      onSpawnIntoCity: () => this.spawnIntoCity(),
      onOpenCharacterMenu: () => this.openCharacterMenu(),
      onSelectTransitClass: (kind, classId) => this.selectFleetVehicle(kind, classId),
      onSelectTransitRoute: (lineId) => this.selectTransitRoute(lineId),
      onMpUpdateProfile: (name, roomId) =>
        this.mp.setProfile(name, roomId, {
          shirtColor: this.charConfig.shirtColor,
          pantsColor: this.charConfig.pantsColor,
          skinColor: this.charConfig.skinColor,
          hairColor: this.charConfig.hairColor,
        }),
      onMpCopyInvite: () => {
        const url = this.mp.getInviteUrl();
        navigator.clipboard
          ?.writeText(url)
          .then(() => this.showBanner('SKOPIOWANO LINK ZAPROSZENIA DO POKOJU!', '#5ee68a', 2.4))
          .catch(() => this.showBanner(`LINK POKOJU: ${url}`, '#26e6ff', 3.4));
      },
      onMpSendChat: (text) => this.mp.sendChat(text),
      onMpJoinGlobal: () => this.mp.joinGlobalRoom(),
      onMpGangCreate: (name, tag, color) => this.mp.createGang(name, tag, color),
      onMpGangJoin: (gangId) => this.mp.joinGang(gangId),
      onMpGangLeave: () => this.mp.leaveGang(),
      onMpGangRally: () => {
        const p = this.waypoint ?? this.getPlayerPos();
        this.mp.setGangRally(p.x, p.z, this.waypoint ? 'CEL GANGU (GPS)' : 'ZBIÓRKA GANGU');
        this.showBanner('WYSŁANO PUNKT ZBIÓRKI GPS DO CAŁEGO GANGU!', '#ff4fa8', 2.2);
      },
      onMpGangChat: (text) => this.mp.sendGangChat(text),
      onMpShareWaypoint: () => {
        const p = this.waypoint ?? this.getPlayerPos();
        this.mp.shareWaypoint(p.x, p.z, this.waypoint ? 'PUNKT GPS' : 'POZYCJA EKIPY');
      },
      onMpRaceCreate: (trackId) => this.mp.createRace(trackId),
      onMpRaceJoin: () => this.mp.joinRace(),
      onMpRaceLeave: () => this.mp.leaveRace(),
      onMpRaceStart: () => this.mp.startRace(),
      onMpHeistCreate: (scenarioId, role) => this.mp.createHeist(scenarioId, role),
      onMpHeistJoin: (role) => this.mp.joinHeist(role),
      onMpHeistLeave: () => this.mp.leaveHeist(),
      onMpHeistReady: (role) => this.mp.toggleHeistReady(undefined, role),
      onMpHeistStart: () => this.mp.startHeist(),
      onMpHeistPopFlare: () => {
        const h = this.mp.getHeist();
        if (h && h.heliExtraction?.active) {
          this.mp.sendHeistAction(h.heistId, 'pop_flare');
        }
      },
      onMpHeistRelocateLz: () => {
        const h = this.mp.getHeist();
        if (h && h.heliExtraction?.active) {
          this.mp.sendHeistAction(h.heistId, 'request_relocate');
        }
      },
    }, this.charConfig);

    this.hideSimulatorRoom();
    this.mode = 'playing';
    this.playerFoot.group.position.copy(this.playerFootPos);
    this.playerFoot.group.rotation.y = this.playerFootYaw;
    this.playerFoot.group.visible = true;
    this.updatePreviewStudioLights(false);
    this.syncWeaponMeshes();
    this.snapCameraBehindPlayer();
    this.showBanner('WASD: CHODZENIE • E / F / KLIK: WSIĄDŹ LUB UKRADNIJ AUTO • [K] POSTAĆ', '#ffca3a', 4.6);
  }

  private rebuildPlayerCharacter() {
    const prevPos = this.playerFoot?.group.position.clone() ?? this.playerFootPos.clone();
    const prevRotY = this.playerFoot?.group.rotation.y ?? this.playerFootYaw;
    const prevVis = this.playerFoot?.group.visible ?? (this.mode === 'select' || !this.playerCar);

    if (this.playerFoot) {
      this.remove(this.playerFoot.group);
    }
    const c = this.charConfig;
    this.playerFoot = buildCharacterModel(c.shirtColor, c.pantsColor, c.skinColor, true, {
      hairColor: c.hairColor,
      outfitStyle: c.outfitStyle,
      accentColor: c.accentColor,
      hatStyle: c.hatStyle,
      hatColor: c.hatColor,
      hasSunglasses: c.hasSunglasses,
      hasBandana: c.hasBandana,
      bandanaColor: c.bandanaColor,
      hasChain: c.hasChain,
      hasBackpack: c.hasBackpack,
      hasBeard: c.hasBeard,
      heightScale: buildScaleFromSize(c.build),
    });
    for (const wm of Object.values(this.weaponMeshes)) {
      if (wm) this.playerFoot.rightArm.add(wm);
    }
    this.playerFoot.group.position.copy(prevPos);
    this.playerFoot.group.rotation.y = prevRotY;
    this.playerFoot.group.visible = prevVis;
    this.add(this.playerFoot.group);
    this.syncWeaponMeshes();
  }

  private updatePreviewStudioLights(active: boolean) {
    if (!this.previewKeyLight || !this.previewRimLight || !this.previewFillLight) return;
    if (!active) {
      this.previewKeyLight.intensity = 0;
      this.previewRimLight.intensity = 0;
      this.previewFillLight.intensity = 0;
      return;
    }
    const charPos = this.playerFoot.group.position;
    const forwardRef = this.playerCar ? this.playerCar.yaw : 0;
    const camYaw = forwardRef + Math.PI * 0.14;
    const fwdX = Math.sin(camYaw);
    const fwdZ = Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    this.previewKeyLight.target.position.set(charPos.x, charPos.y + 1.1, charPos.z);
    this.previewKeyLight.position.set(
      charPos.x + fwdX * 3.8 + rightX * 3.0,
      charPos.y + 3.4,
      charPos.z + fwdZ * 3.8 + rightZ * 3.0,
    );
    this.previewKeyLight.intensity = 0.72;

    this.previewRimLight.target.position.set(charPos.x, charPos.y + 1.15, charPos.z);
    this.previewRimLight.position.set(
      charPos.x - fwdX * 3.2 - rightX * 2.8,
      charPos.y + 2.6,
      charPos.z - fwdZ * 3.2 - rightZ * 2.8,
    );
    this.previewRimLight.intensity = 0.88;

    this.previewFillLight.position.set(
      charPos.x + fwdX * 2.4 - rightX * 2.1,
      charPos.y + 1.55,
      charPos.z + fwdZ * 2.4 - rightZ * 2.1,
    );
    this.previewFillLight.intensity = 0.45;
  }

  private openCharacterMenu(initial = false) {
    this.returnToCarOnSpawn = !!this.playerCar;
    this.mode = 'select';
    this.timeScale = 1.0;
    this.slowMoActive = false;
    this.hud?.closeWeaponWheel(false);
    const forwardRef = this.playerCar ? this.playerCar.yaw : 0;
    this.previewYaw = forwardRef + Math.PI * 0.14;

    const anchor = this.playerCar
      ? this.playerCar.pos
      : this.playerFootPos;
    if (this.playerCar) {
      const sideYaw = this.playerCar.yaw + Math.PI * 0.5;
      this.playerFoot.group.position.set(
        anchor.x + Math.sin(sideYaw) * 2.35,
        anchor.y,
        anchor.z + Math.cos(sideYaw) * 2.35,
      );
    } else {
      this.playerFoot.group.position.copy(this.playerFootPos);
    }
    this.playerFoot.group.visible = true;
    this.playerFoot.leftLeg.rotation.x = 0;
    this.playerFoot.rightLeg.rotation.x = 0;
    this.playerFoot.leftArm.rotation.x = 0;
    this.playerFoot.rightArm.rotation.x = 0;
    this.playerFoot.leftArm.rotation.z = -0.045;
    this.playerFoot.rightArm.rotation.z = 0.045;
    if (initial) {
      this.playerFoot.group.rotation.y = this.previewYaw;
    }
    this.syncWeaponMeshes();
    this.updatePreviewStudioLights(true);
  }

  private spawnIntoCity() {
    if (this.mode !== 'select') return;
    this.audio.unlock();
    this.mode = 'playing';
    saveCharacterConfig(this.charConfig);
    this.playerFoot.leftArm.rotation.z = 0;
    this.playerFoot.rightArm.rotation.z = 0;
    if (this.returnToCarOnSpawn && this.playerCar) {
      this.playerFoot.group.visible =
        this.cameraMode !== 'fps' && this.cameraMode !== 'cockpit' && (isTwoWheelerKind(this.playerCar.config.kind) || this.cameraMode !== 'hood');
    } else {
      this.currentWeapon = 'unarmed';
      this.lastOnFootWeapon = 'unarmed';
      this.playerFoot.group.position.copy(this.playerFootPos);
      this.playerFoot.group.visible = true;
    }
    this.updatePreviewStudioLights(false);
    this.syncWeaponMeshes();
    this.camOrbitYaw = 0;
    this.camOrbitPitch = 0.24;
    this.camOnFootYaw = this.playerFootYaw;
    this.freeCamHoldTimer = 0;
    this.camLookInit = false;
    this.snapCameraBehindPlayer();
    this.showBanner(`WITAJ W LOS SANTOS, ${this.charConfig.name}! [C] KAMERA • [Z] OBRÓT 360° • [K] POSTAĆ`, '#ffca3a', 4.2);
  }

  private hideSimulatorRoom() {
    const sim = xb.core?.simulator;
    if (sim?.simulatorScene) {
      sim.simulatorScene.visible = false;
      if (sim.simulatorScene.environmentRoot) {
        sim.simulatorScene.environmentRoot.visible = false;
      }
    }
    const worldAny = xb.core?.world as unknown as {
      meshes?: { visible?: boolean };
      planes?: { visible?: boolean };
    } | undefined;
    if (worldAny?.meshes) worldAny.meshes.visible = false;
    if (worldAny?.planes) worldAny.planes.visible = false;
  }

  onXRSessionStarted() {
    this.isInXRHeadset = true;
  }

  onSimulatorStarted() {
    this.isInXRHeadset = false;
    this.hideSimulatorRoom();
  }

  private detectSoftwareGl() {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) {
        this.isSoftwareGl = true;
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      this.isSoftwareGl = false;
    }
  }

  private spawnInitialWorld() {
    // Spawn player on Los Santos Blvd west sidewalk right beside their curb-parked supercar & bike
    this.playerCar = null;
    this.lastDrivenCar = null;
    this.playerSirenOn = false;
    this.playerFootPos.set(-7.6, 0.24, 18.5);
    this.playerFootYaw = Math.PI;
    if (this.playerFoot) {
      this.playerFoot.group.position.copy(this.playerFootPos);
      this.playerFoot.group.rotation.y = this.playerFootYaw;
      this.playerFoot.group.visible = true;
    }

    // Player starter supercar neatly curb-parked beside spawn (Solar Flare dual-tone pearlescent clearcoat)
    this.createVehicle('sports', -5.75, 18, Math.PI, true, false, 0xd91f26, 'dualtone', 0xffc84a);

    // Curb-parked showroom vehicles neatly along outer curbs (leaving ±3.4m driving lanes clear!)
    this.createVehicle('muscle', -5.75, -6, Math.PI, true, false, 0xff6b1a, 'dualtone', 0xffe066);
    this.createVehicle('suv', 46.25, -18, 0, true, false, 0x1f6b5c, 'pearl', 0x47f0c4);
    this.createVehicle('sports', -46.25, 22, 0, true, false, 0x1678f2, 'dualtone', 0x3ef0ff);
    this.createVehicle('taxi', 5.75, -34, 0, true, false, 0xf4c41c, 'metallic');
    this.createVehicle('ambulance', -5.75, 28, Math.PI, true, false);
    const parkedCop = this.createVehicle('police', 5.75, 36, 0, true, false);
    parkedCop.isPolice = true;
    this.createVehicle('sports', 930.25, -38, 0, true, false, 0x0eb4d9, 'dualtone', 0xff3ca8);
    this.createVehicle('sports', 930.25, 40, Math.PI, true, false, 0x6b32d9, 'dualtone', 0x26e6ff);

    // Curb/sidewalk-parked motorcycles, scooters & e-scooters near spawn & hubs (with natural kickstand lean)
    const parkBike = (
      kind: 'motorcycle' | 'scooter' | 'escooter',
      x: number,
      z: number,
      yaw: number,
      color?: number,
      finish: CarPaintFinish = 'metallic',
      pearl?: number,
      rimStyle: RimStyle = 'stock',
      rimColor = 0xd0d7e2,
      spoilerStyle?: SpoilerStyle,
      neonColor?: number | null,
    ) => {
      const b = this.createVehicle(kind, x, z, yaw, true, false, color, finish, pearl, rimStyle, rimColor, spoilerStyle, neonColor);
      b.roll = kind === 'escooter' ? 0.04 : 0.11;
      b.pos.y = isOnSidewalk(x, z) ? 0.24 : 0;
      b.mesh.position.y = b.pos.y;
      b.bodyPivot.rotation.z = b.roll;
      return b;
    };
    parkBike('motorcycle', -6.4, 13.8, Math.PI, 0xe62939, 'dualtone', 0xffc84a, 'stock', 0xd0d7e2, 'none', 0xff3b5c);
    parkBike('scooter', -7.6, 21.8, Math.PI * 0.85, 0x1bc4b8, 'pearl', 0xf4f0e4);
    parkBike('escooter', -7.8, 16.4, Math.PI * 0.72, 0x1d232d, 'matte', undefined, 'stock', 0x3eff8a, 'none', 0x3eff8a);
    parkBike('escooter', 7.55, 17.6, -Math.PI * 0.65, 0x1d232d, 'matte', undefined, 'stock', 0x26e6ff, 'none', 0x26e6ff);
    parkBike('motorcycle', 6.4, 12.2, 0, 0x1678f2, 'candy', 0x3ef0ff, 'stock', 0xd0d7e2, 'none', 0x26e6ff);
    parkBike('scooter', 6.4, -10.5, 0, 0xff5a87, 'pearl', 0xfff3e0);
    parkBike('escooter', -7.65, -6.5, Math.PI * 0.4, 0x1d232d, 'matte', undefined, 'stock', 0x3eff8a, 'none', 0x3eff8a);
    parkBike('motorcycle', 45.6, 12.0, 0, 0xff8c1a, 'metallic');
    parkBike('scooter', -45.6, -8.0, Math.PI, 0x26c6da, 'pearl', 0xffffff);
    parkBike('escooter', 44.4, -6.0, Math.PI * 0.5, 0x1d232d, 'matte', undefined, 'stock', 0x26e6ff, 'none', 0x26e6ff);
    parkBike('motorcycle', 929.6, -18, 0, 0xff3ca8, 'dualtone', 0x26e6ff, 'stock', 0xd0d7e2, 'none', 0xff3ca8);
    parkBike('scooter', 929.6, 16, Math.PI, 0xffe066, 'pearl', 0xffffff);
    parkBike('escooter', 928.3, 6.0, Math.PI * 0.5, 0x1d232d, 'matte', undefined, 'stock', 0x3eff8a, 'none', 0x3eff8a);

    // Drivable City Bus neatly parked at curbside bay + 24 moving city buses across the entire 44x44 map!
    this.createVehicle('bus', 5.68, -19.0, 0, true, false, 0x0ec4b8, 'metallic');
    const busDefs: Array<{ x: number; z: number; axis: 'x' | 'z'; dir: 1 | -1; road: number; color: number }> = [
      // Downtown core
      { x: 52 - 3.4, z: -48, axis: 'z', dir: 1, road: 52, color: 0x0ec4b8 },
      { x: -52 + 3.4, z: 72, axis: 'z', dir: -1, road: -52, color: 0xff5a87 },
      { x: 26, z: 104 + 3.4, axis: 'x', dir: 1, road: 104, color: 0x2692ff },
      { x: -64, z: -104 - 3.4, axis: 'x', dir: -1, road: -104, color: 0xffa62b },
      // Mid-ring avenues (N/S & E/W)
      { x: 312 - 3.4, z: -220, axis: 'z', dir: 1, road: 312, color: 0x34d399 },
      { x: 312 + 3.4, z: 260, axis: 'z', dir: -1, road: 312, color: 0xa855f7 },
      { x: -312 - 3.4, z: 180, axis: 'z', dir: 1, road: -312, color: 0xffa62b },
      { x: -312 + 3.4, z: -240, axis: 'z', dir: -1, road: -312, color: 0x0ec4b8 },
      { x: -180, z: 312 + 3.4, axis: 'x', dir: 1, road: 312, color: 0xff5a87 },
      { x: 220, z: 312 - 3.4, axis: 'x', dir: -1, road: 312, color: 0x2692ff },
      { x: 160, z: -312 + 3.4, axis: 'x', dir: 1, road: -312, color: 0x34d399 },
      { x: -210, z: -312 - 3.4, axis: 'x', dir: -1, road: -312, color: 0xa855f7 },
      // Outer metro ring (±520, ±728)
      { x: 520 - 3.4, z: -410, axis: 'z', dir: 1, road: 520, color: 0x2692ff },
      { x: -520 + 3.4, z: 420, axis: 'z', dir: -1, road: -520, color: 0x34d399 },
      { x: -410, z: 520 + 3.4, axis: 'x', dir: 1, road: 520, color: 0xa855f7 },
      { x: 430, z: -520 - 3.4, axis: 'x', dir: -1, road: -520, color: 0x0ec4b8 },
      { x: 728 - 3.4, z: 120, axis: 'z', dir: 1, road: 728, color: 0xffa62b },
      { x: -728 + 3.4, z: -140, axis: 'z', dir: -1, road: -728, color: 0xff5a87 },
      { x: 180, z: 728 + 3.4, axis: 'x', dir: 1, road: 728, color: 0x0ec4b8 },
      { x: -180, z: -728 - 3.4, axis: 'x', dir: -1, road: -728, color: 0x2692ff },
      // Coastal & far suburban express routes (±936, +1144)
      { x: 936 - 3.4, z: -180, axis: 'z', dir: 1, road: 936, color: 0xff5a87 },
      { x: -936 + 3.4, z: 240, axis: 'z', dir: -1, road: -936, color: 0xa855f7 },
      { x: 0, z: 936 + 3.4, axis: 'x', dir: 1, road: 936, color: 0x34d399 },
      { x: 1144 - 3.4, z: 320, axis: 'z', dir: 1, road: 1144, color: 0xffa62b },
    ];
    const busFinishes: CarPaintFinish[] = ['metallic', 'pearl', 'dualtone', 'candy', 'satin'];
    for (let bi = 0; bi < busDefs.length; bi++) {
      const bd = busDefs[bi];
      const yaw = bd.axis === 'z' ? (bd.dir === 1 ? 0 : Math.PI) : bd.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      const laneOff = bd.axis === 'z' ? (bd.dir === 1 ? -3.4 : 3.4) : (bd.dir === 1 ? 3.4 : -3.4);
      const bFinish = busFinishes[bi % busFinishes.length];
      const bCar = this.createVehicle('bus', bd.x, bd.z, yaw, false, false, bd.color, bFinish, bFinish === 'dualtone' ? 0x26e6ff : undefined);
      bCar.laneAxis = bd.axis;
      bCar.laneDir = bd.dir;
      bCar.laneCoord = bd.road + laneOff;
      bCar.cruiseSpeed = 20.5 + (bi % 4) * 2.5;
      bCar.speed = bCar.cruiseSpeed * 0.85;
      bCar.vx = Math.sin(yaw) * bCar.speed;
      bCar.vz = Math.cos(yaw) * bCar.speed;
    }

    // 3 patrolling police units spread across the expanded city
    const patrol = this.createVehicle('police', -3.4, -74, 0, false, false);
    patrol.isPolice = true;
    patrol.laneAxis = 'z';
    patrol.laneDir = 1;
    patrol.laneCoord = -3.4;
    patrol.speed = patrol.cruiseSpeed * 0.85;
    patrol.vz = patrol.speed;
    const patrol2 = this.createVehicle('police', 107.4, 30, Math.PI, false, false);
    patrol2.isPolice = true;
    patrol2.laneAxis = 'z';
    patrol2.laneDir = -1;
    patrol2.laneCoord = 107.4;
    patrol2.speed = patrol2.cruiseSpeed * 0.85;
    patrol2.vz = -patrol2.speed;
    const patrol3 = this.createVehicle('police', -24, 52 + 3.4, Math.PI / 2, false, false);
    patrol3.isPolice = true;
    patrol3.laneAxis = 'x';
    patrol3.laneDir = 1;
    patrol3.laneCoord = 52 + 3.4;
    patrol3.speed = patrol3.cruiseSpeed * 0.85;
    patrol3.vx = patrol3.speed;

    // Live moving civilian traffic across the 44x44 block metropolis (rich car mix + motorcycles & scooters)
    const kinds: VehicleKind[] = ['muscle', 'suv', 'sports', 'taxi', 'muscle', 'suv', 'motorcycle', 'sports', 'taxi', 'scooter', 'ambulance', 'muscle', 'suv', 'sports'];
    const trafficFinishes: CarPaintFinish[] = ['metallic', 'pearl', 'metallic', 'dualtone', 'matte', 'pearl', 'chrome'];
    const trafficDualPearls: number[] = [0xff3ca8, 0xffc84a, 0x22e69c, 0x26e6ff, 0xff7a28, 0x5ee0ff];
    const coreRoads = [0, 52, -52, 0, 52, -52, 104, -104, 156, -156, 1144];
    for (let i = 0; i < 44; i++) {
      const isCoreSlot = i < 24;
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const road = isCoreSlot
        ? coreRoads[i % coreRoads.length]
        : ROAD_CENTERS[(i * 3) % ROAD_CENTERS.length];
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const laneOff = axis === 'z' ? (dir === 1 ? -3.4 : 3.4) : (dir === 1 ? 3.4 : -3.4);
      let along = isCoreSlot
        ? -155 + ((i * 23) % 310)
        : -1100 + ((i * 97) % 2200);
      // Shift away from intersection centers (multiples of 52m) so traffic spawns cruising mid-block
      const modInter = ((along % 52) + 52) % 52;
      if (modInter < 13) along += 13 - modInter;
      else if (modInter > 39) along -= modInter - 39;
      const x = axis === 'z' ? road + laneOff : along;
      const z = axis === 'z' ? along : road + laneOff;
      if (Math.hypot(x + 7.6, z - 18.5) < 10) continue; // Keep player spawn clear
      let overlapsExisting = false;
      for (let vi = 0; vi < this.vehicles.length; vi++) {
        const ov = this.vehicles[vi];
        const odx = ov.pos.x - x;
        const odz = ov.pos.z - z;
        if (odx * odx + odz * odz < 11 * 11) {
          overlapsExisting = true;
          break;
        }
      }
      if (overlapsExisting) continue;
      const yaw = axis === 'z' ? (dir === 1 ? 0 : Math.PI) : dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      const kind = kinds[i % kinds.length];
      const col = kind === 'taxi' ? undefined : CAR_COLORS[(i * 3) % CAR_COLORS.length];
      const finish: CarPaintFinish =
        kind === 'taxi' || kind === 'ambulance'
          ? 'metallic'
          : kind === 'sports' && i % 2 === 0
            ? 'dualtone'
            : trafficFinishes[i % trafficFinishes.length];
      const pearlHex = finish === 'dualtone' ? trafficDualPearls[i % trafficDualPearls.length] : undefined;
      const v = this.createVehicle(kind, x, z, yaw, false, false, col, finish, pearlHex);
      v.laneAxis = axis;
      v.laneDir = dir;
      v.laneCoord = road + laneOff;
      v.cruiseSpeed = 10.8 + (i % 5) * 2.2;
      v.speed = v.cruiseSpeed * 0.85;
      v.vx = Math.sin(yaw) * v.speed;
      v.vz = Math.cos(yaw) * v.speed;
    }

    // Procedurally generated diverse pedestrians wandering city sidewalks, downtown & Ocean Beach promenade
    const SKIN_TONES = [0xe8c3a0, 0xd4a47e, 0xc08a62, 0x8f5b3a, 0x5c3a26];
    const HAIR_COLORS = [0x1a1410, 0x3b2a1c, 0x6b4b2a, 0xb88b4a, 0x8c3b2a, 0x8a8e94];
    const HAT_COLORS = [0x1e3a5f, 0x8c2d2d, 0x2a5c3d, 0xd9a72b, 0x2b2d34];
    const ARCHETYPES: Array<'casual' | 'business' | 'tourist' | 'runner'> = ['casual', 'business', 'tourist', 'runner'];
    const PERSONALITIES: Array<'cautious' | 'bold' | 'distracted' | 'aggressive'> = [
      'cautious',
      'bold',
      'distracted',
      'aggressive',
    ];
    const sharedPhoneGeo = new THREE.BoxGeometry(0.055, 0.098, 0.014);
    const sharedPhoneMat = new THREE.MeshStandardMaterial({
      color: 0x182230,
      emissive: 0x58c8ff,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.55,
    });
    const coastalRoad = ROAD_CENTERS[ROAD_CENTERS.length - 1];
    for (let i = 0; i < 52; i++) {
      const isStarterSidewalk = i < 10;
      const isCorePed = i >= 10 && i < 36;
      const isBoardwalk = i >= 44;
      const axis: 'x' | 'z' = isBoardwalk
        ? 'z'
        : isStarterSidewalk
          ? (i % 3 === 0 ? 'x' : 'z')
          : i % 2 === 0
            ? 'z'
            : 'x';
      const road = isBoardwalk
        ? coastalRoad
        : isStarterSidewalk
          ? (i < 6 ? 0 : 52)
          : isCorePed
            ? coreRoads[i % 8]
            : ROAD_CENTERS[(i * 2 + Math.floor(i / 5)) % ROAD_CENTERS.length];
      const side = isBoardwalk ? 10.2 : isStarterSidewalk ? (i % 2 === 0 ? -8.8 : 8.8) : i % 4 < 2 ? 8.8 : -8.8;
      let along = isBoardwalk
        ? -1060 + ((i - 44) * 74)
        : isStarterSidewalk
          ? -28 + i * 6.8
          : isCorePed
            ? -125 + ((i * 11) % 250)
            : -1100 + ((i * 73) % 2200);
      let x = axis === 'z' ? road + side : along;
      let z = axis === 'z' ? along : road + side;
      if (isStarterSidewalk && Math.hypot(x - (-7.6), z - 18.5) < 5.5) {
        along += 9.5;
        x = axis === 'z' ? road + side : along;
        z = axis === 'z' ? along : road + side;
      }
      const archetype = isBoardwalk
        ? (i % 2 === 0 ? 'tourist' : 'runner')
        : ARCHETYPES[i % ARCHETYPES.length];
      const personality =
        archetype === 'business'
          ? (i % 3 === 0 ? 'distracted' : i % 2 === 0 ? 'bold' : 'cautious')
          : archetype === 'runner'
            ? (i % 3 === 0 ? 'bold' : 'cautious')
            : PERSONALITIES[(i * 3) % PERSONALITIES.length];
      const outfitStyle =
        archetype === 'business'
          ? 'suit'
          : archetype === 'casual'
            ? (i % 3 === 0 ? 'jacket' : i % 5 === 0 ? 'vest' : 'street')
            : 'street';
      const hatStyle =
        archetype === 'tourist'
          ? (i % 2 === 0 ? 'fedora' : 'cap')
          : archetype === 'runner' && i % 2 === 0
            ? 'cap'
            : i % 9 === 0
              ? 'beanie'
              : 'none';
      const shirt =
        archetype === 'business'
          ? [0x2b3442, 0x1e2530, 0x3f4a5c, 0xe8edf2][i % 4]
          : archetype === 'runner'
            ? [0x22d97f, 0xff5e5e, 0x3ec6ff, 0xffbe2e][i % 4]
            : SHIRT_COLORS[i % SHIRT_COLORS.length];
      const pants =
        archetype === 'business' ? 0x1c212b : PANTS_COLORS[i % PANTS_COLORS.length];
      const skin = SKIN_TONES[(i * 3) % SKIN_TONES.length];
      const built = buildCharacterModel(shirt, pants, skin, false, {
        hairColor: HAIR_COLORS[(i * 5) % HAIR_COLORS.length],
        outfitStyle,
        hatStyle,
        hatColor: HAT_COLORS[i % HAT_COLORS.length],
        hasSunglasses: archetype === 'tourist' || (archetype === 'business' && i % 3 === 0),
        hasBackpack: archetype === 'tourist' || (archetype === 'casual' && i % 4 === 0),
        hasBeard: i % 7 === 0,
        heightScale: 0.93 + ((i * 17) % 15) * 0.01,
      });
      // Lightweight glowing phone prop attached to right hand for texting/recording animations
      let phoneProp: THREE.Mesh | undefined;
      if (personality === 'distracted' || archetype === 'business' || i % 3 === 0) {
        phoneProp = new THREE.Mesh(sharedPhoneGeo, sharedPhoneMat);
        phoneProp.position.set(0.015, -0.535, 0.085);
        phoneProp.rotation.x = -0.35;
        phoneProp.visible = false;
        built.rightArm.add(phoneProp);
      }
      const gy = isOnSidewalk(x, z) ? 0.24 : 0;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const yaw = axis === 'z' ? (dir === 1 ? 0 : Math.PI) : (dir === 1 ? Math.PI / 2 : -Math.PI / 2);
      built.group.position.set(x, gy, z);
      built.group.rotation.y = yaw;
      this.add(built.group);
      const baseSpeed =
        archetype === 'runner' ? 3.5 + Math.random() * 0.7 :
        archetype === 'tourist' ? 1.45 + Math.random() * 0.4 :
        archetype === 'business' ? 2.25 + Math.random() * 0.4 :
        1.8 + Math.random() * 0.6;
      const initialState =
        isCorePed && i % 11 === 0 && phoneProp
          ? 'phone'
          : isCorePed && archetype === 'runner' && i % 9 === 0
            ? 'stretch'
            : 'walk';
      this.pedestrians.push({
        mesh: built.group,
        leftLeg: built.leftLeg,
        rightLeg: built.rightLeg,
        leftArm: built.leftArm,
        rightArm: built.rightArm,
        head: built.head,
        phoneProp,
        pos: new THREE.Vector3(x, gy, z),
        yaw,
        targetYaw: yaw,
        speed: baseSpeed,
        baseSpeed,
        walkPhase: Math.random() * Math.PI * 2,
        axis,
        dir,
        laneCoord: road + side,
        lastTurnKey: '',
        aiState: initialState,
        stateTimer: 3.5 + Math.random() * 9,
        archetype,
        personality,
        jaywalkCooldown: 6 + Math.random() * 14,
        crossWaitTimer: 0,
        fleeing: false,
        fleeTimer: 0,
        diveTimer: 0,
        diveDirX: 0,
        diveDirZ: 0,
        diveSide: 1,
        cowerTimer: 0,
        shieldTimer: 0,
        gawkTimer: 0,
        angryTimer: 0,
        knockedDown: false,
        knockTimer: 0,
        wanderSeed: Math.random() * 100,
        wanderOffset: ((i % 5) - 2) * 0.28,
        bumpCooldown: 0,
        interactCooldown: 0,
        greetTimer: 0,
      });
    }

    // Cash pickups, repair wrenches & heist beacons spread across the 1,296-block metropolis
    const heistSpots: Array<[number, number]> = [
      [0, -52],
      [52, 52],
      [-52, 52],
      [52, -52],
      [-52, -52],
      [208, -156],
      [-260, -156],
      [364, 260],
      [-364, 312],
      [416, -364],
      [-416, -364],
      [676, 156],
      [-728, -468],
      [780, -416],
      [-676, 624],
    ];
    for (const [hx, hz] of heistSpots) {
      this.createPickup('heist', hx, hz, 1500);
    }
    for (let i = 0; i < 64; i++) {
      const road = ROAD_CENTERS[i % ROAD_CENTERS.length];
      const other = -884 + ((i * 113) % 1768);
      const px = i % 2 === 0 ? road + (i % 3 === 0 ? 4 : -4) : other;
      const pz = i % 2 === 0 ? other : road + (i % 3 === 0 ? -4 : 4);
      this.createPickup(i % 4 === 0 ? 'repair' : 'cash', px, pz, i % 4 === 0 ? 50 : 300);
    }

    // Shootable bullseye range targets around the boulevard, parks, suburbs & docks!
    const targetSpots: Array<[number, number, number]> = [
      [-18, -22, Math.PI * 0.25],
      [18, -32, -Math.PI * 0.25],
      [-5.5, -42, Math.PI * 0.15],
      [26, -34, Math.PI * 0.5],
      [44, 0, -Math.PI * 0.5],
      [-44, 12, Math.PI * 0.5],
      [8, -68, 0],
      [96, -8, -Math.PI * 0.5],
      [-104, -44, 0],
      [156, -52, Math.PI * 0.5],
      [-156, 52, Math.PI * 0.5],
      [208, 18, -Math.PI * 0.5],
      [-208, -156, 0],
      [208, -156, Math.PI * 0.5],
      [520, 156, -Math.PI * 0.5],
      [-520, -156, Math.PI * 0.5],
    ];
    for (const [tx, tz, rot] of targetSpots) {
      const tm = buildShootTarget();
      const gy = isOnSidewalk(tx, tz) ? 0.24 : 0;
      tm.position.set(tx, gy, tz);
      tm.rotation.y = rot;
      this.add(tm);
      this.targets.push({
        id: `tgt_${++this.idCounter}`,
        mesh: tm,
        pos: new THREE.Vector3(tx, gy, tz),
        health: 60,
        maxHealth: 60,
        active: true,
        respawnTimer: 0,
        hitFlash: 0,
      });
    }
  }

  private createVehicle(
    kind: VehicleKind,
    x: number,
    z: number,
    yaw: number,
    isParked: boolean,
    isPlayer: boolean,
    overrideColor?: number,
    paintFinish: CarPaintFinish = 'metallic',
    pearlColor?: number,
    rimStyle: RimStyle = 'stock',
    rimColor = 0xd0d7e2,
    spoilerStyle?: SpoilerStyle,
    neonColor?: number | null,
  ): VehicleEntity {
    const config = VEHICLE_PRESETS[kind];
    const built = buildVehicleModel(
      config,
      this.textures,
      overrideColor,
      paintFinish,
      pearlColor,
      rimStyle,
      rimColor,
      spoilerStyle,
      neonColor,
    );
    built.group.position.set(x, 0, z);
    built.group.rotation.y = yaw;
    this.add(built.group);

    const vId = `v_${++this.idCounter}`;
    built.group.userData.vehicleId = vId;
    const v: VehicleEntity = {
      id: vId,
      config,
      mesh: built.group,
      wheels: built.wheels,
      wheelMounts: built.wheelMounts,
      frontPivots: built.frontPivots,
      bodyPivot: built.bodyPivot,
      paintMat: built.paintMat,
      spoilerMount: built.spoilerMount,
      spoilerMeta: built.spoilerMeta,
      underglowGroup: built.underglowGroup,
      underglowPoolMat: built.underglowPoolMat,
      underglowTubeMat: built.underglowTubeMat,
      underglowSideTubes: built.underglowSideTubes,
      underglowEndTubes: built.underglowEndTubes,
      bodyColor: overrideColor ?? config.bodyColor,
      paintFinish,
      pearlColor,
      rimStyle: built.defaultRimStyle,
      rimColor: built.defaultRimColor,
      spoilerStyle: built.defaultSpoilerStyle,
      neonColor: built.defaultNeonColor,
      neonMode: 'steady',
      neonLayout: 'full',
      engineLevel: 0,
      turboLevel: 0,
      nitroLevel: 0,
      brakeLights: built.brakeLights,
      brakeGlowSprites: built.brakeGlowSprites,
      brakeGlowPools: built.brakeGlowPools,
      headlightPools: built.headlightPools,
      turnSignalLeftMat: built.turnSignalLeftMat,
      turnSignalRightMat: built.turnSignalRightMat,
      lightbarRed: built.lightbarRed,
      lightbarBlue: built.lightbarBlue,
      lightbarGlowRed: built.lightbarGlowRed,
      lightbarGlowBlue: built.lightbarGlowBlue,
      npcRider: built.npcRider,
      pos: new THREE.Vector3(x, 0, z),
      yaw,
      vx: 0,
      vy: 0,
      vz: 0,
      speed: 0,
      airborne: false,
      jumpStartX: x,
      jumpStartZ: z,
      jumpAirTime: 0,
      jumpPeakY: 0,
      activeRampId: null,
      steerAngle: 0,
      roll: 0,
      pitch: 0,
      health: 100,
      maxHealth: 100,
      isPlayer,
      isPolice: kind === 'police',
      isParked,
      laneAxis: 'z',
      laneDir: 1,
      laneCoord: x,
      cruiseSpeed: 12,
      stuckTimer: 0,
      sirenPhase: Math.random() * Math.PI * 2,
      avoidDir: 1,
      avoidTimer: 0,
      lastTurnKey: '',
      braking: false,
      driverPersonality:
        Math.random() < 0.28 ? 'impatient' : Math.random() < 0.78 ? 'normal' : 'polite',
      plannedTurn: 0,
      turnSignal: 0,
      waitingAtSignal: false,
    };
    if (v.npcRider) {
      v.npcRider.visible = !isParked && !isPlayer;
    }
    this.vehicles.push(v);
    return v;
  }

  private createPickup(
    kind: PickupEntity['kind'],
    x: number,
    z: number,
    value: number,
    weaponId?: WeaponId,
    withParachute = false,
  ) {
    const mesh = buildPickupModel(kind, this.textures, weaponId, withParachute);
    const dropAlt = withParachute ? 24 : 0;
    mesh.position.set(x, dropAlt, z);
    this.add(mesh);
    const chuteGroup = withParachute ? mesh.getObjectByName('parachute_canopy') ?? null : null;
    this.pickups.push({
      mesh,
      pos: new THREE.Vector3(x, 0, z),
      kind,
      value,
      bobPhase: Math.random() * Math.PI * 2,
      active: true,
      weaponId,
      dropAlt,
      chuteGroup,
      age: 0,
      maxAge: kind === 'heist' ? 0 : kind === 'weapon' ? 110 : 65,
    });
  }

  private spawnWeaponAirdrop(weaponId: WeaponId, x: number, z: number, reason: string) {
    this.createPickup('weapon', x, z, 1, weaponId, true);
    const wName = WEAPON_PRESETS[weaponId]?.name ?? weaponId.toUpperCase();
    this.audio.playPickup('ammo');
    this.showBanner(`ZRZUT BRONI: ${wName} (${reason})`, '#ff6ef7', 3.4);
  }

  private handleKeyDown(e: KeyboardEvent) {
    const tgt = e.target as HTMLElement | null;
    if (
      tgt &&
      (tgt instanceof HTMLInputElement ||
        tgt instanceof HTMLTextAreaElement ||
        tgt instanceof HTMLSelectElement ||
        tgt.isContentEditable)
    ) {
      if (e.key === 'Escape') {
        tgt.blur();
      }
      return;
    }
    const k = e.key.toLowerCase();
    const gameKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'shift', 'tab', 'e', 'f', 'h', 'i', 'f2', 'f4', 'o', 'c', 'r', 'm', 'q', 't', 'y', '[', ']', 'j', 'g', 'u', 'v', 'l', 'p', 'b', 'k', 'x', 'z', '`', '~', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    if (gameKeys.includes(k)) {
      e.stopPropagation();
      if ([' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'f2', 'f4'].includes(k)) {
        e.preventDefault();
      }
    }
    if (this.replay?.isActive()) {
      if (!this.keys[k] && this.replay.handleKeyDown(k)) {
        return;
      }
      this.keys[k] = true;
      return;
    }
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());

    if (this.mode === 'select') {
      if (k === 'enter' || k === ' ' || k === 'escape') {
        e.preventDefault();
        this.spawnIntoCity();
      }
      return;
    }

    if (!this.keys[k]) {
      if (this.hud?.isWeaponWheelOpen() && (k === 'arrowright' || k === 'arrowdown' || k === 'd' || k === 's')) {
        this.hud.cycleWeaponWheel(1);
        return;
      }
      if (this.hud?.isWeaponWheelOpen() && (k === 'arrowleft' || k === 'arrowup' || k === 'a' || k === 'w')) {
        this.hud.cycleWeaponWheel(-1);
        return;
      }
      if (this.hud?.isWeaponWheelOpen() && (k === 'enter' || k === ' ')) {
        this.hud.closeWeaponWheel(true);
        return;
      }
      if (this.hud?.isWeaponWheelOpen() && k === 'escape') {
        this.hud.closeWeaponWheel(false);
        return;
      }
      if (this.hud?.isWeaponWheelOpen() && k === 'r') {
        const hovered = this.hud.getHoveredWeapon();
        if (hovered && hovered !== this.currentWeapon) {
          this.equipWeapon(hovered);
        }
        this.startReload();
        return;
      }
      if (k === 'tab' && this.mode === 'playing') {
        if (this.hud?.isWeaponWheelOpen()) {
          this.tabPressedAt = 0;
          this.hud.closeWeaponWheel(true);
        } else {
          this.tabPressedAt = performance.now();
          this.hud?.openWeaponWheel();
        }
      }
      else if (k === '`' || k === '~') {
        if (this.mode === 'playing') this.quickSwapWeapon();
      }
      else if (k === 'k' && this.mode === 'playing') this.openCharacterMenu();
      else if (k === 'e') this.handleEnterExitVehicle();
      else if (k === '1' || k === '2' || k === '3' || k === '4' || k === '5' || k === '6' || k === '7' || k === '8' || k === '9') {
        const keyMap: Record<string, WeaponId> = {
          '1': 'unarmed',
          '2': 'bat',
          '3': 'katana',
          '4': 'pistol',
          '5': 'smg',
          '6': 'shotgun',
          '7': 'rifle',
          '8': 'rpg',
          '9': 'grenade',
        };
        const wid = keyMap[k];
        this.equipWeapon(wid);
        if (this.hud?.isWeaponWheelOpen()) this.hud.closeWeaponWheel(false);
      }
      else if (k === 'x' && this.mode === 'playing') {
        this.lockOnManual = !this.lockOnManual;
        this.audio.playTargetLock(this.lockOnManual);
        this.showBanner(
          this.lockOnManual ? 'TARGET LOCK-ON: ON [X]' : 'TARGET LOCK-ON: OFF',
          this.lockOnManual ? '#ff5ec4' : '#94a3b8',
          1.4,
        );
      } else if (k === 'f') {
        if (this.playerHeli) {
          this.bailOutOfHeli();
        } else if (this.playerCar) {
          // Drive-by shooting out the car window! (E stays enter/exit)
          if (!WEAPON_PRESETS[this.currentWeapon].driveBy) {
            this.equipWeapon(this.lastDriveByWeapon);
          }
          this.tryFireWeapon();
        } else if (
          this.findNearestStealableVehicle(6.8) !== null ||
          (this.currentWeapon === 'unarmed' && !this.aimHeld && !this.lockOnManual)
        ) {
          this.handleEnterExitVehicle();
        } else {
          this.tryFireWeapon();
        }
      } else if (k === ' ' && this.bankHeist.getHudState().phase === 'crack') {
        this.bankHeist.tryCrackVaultPin(this.heistCallbacks);
      } else if (k === ' ' && this.skydiving && !this.parachuteOpen && this.hasParachute) {
        this.deployParachute();
      } else if (k === 'r') {
        if (this.bankHeist.getHudState().phase === 'drill') {
          this.bankHeist.coolOrUnjamDrill(this.heistCallbacks);
        } else {
          this.startReload();
        }
      }
      else if (k === 'm') this.hud?.toggleMapExpanded();
      else if (k === 'q' || k === ']') this.switchRadio('next');
      else if (k === '[') this.switchRadio('prev');
      else if (k === '-') this.tuneRadioMhz(this.radio.getState().tunedMhz - 0.2, false);
      else if (k === '=') this.tuneRadioMhz(this.radio.getState().tunedMhz + 0.2, false);
      else if (k === 't') this.switchRadio(e.shiftKey ? 'prevTrack' : 'track');
      else if (k === 'y' && this.mode === 'playing') this.hud?.toggleRadioWheel();
      else if (k === 'escape' && this.hud?.isAmmuNationOpen()) this.hud.toggleAmmuNation(false);
      else if (k === 'escape' && this.hud?.isRadioWheelOpen()) this.hud.toggleRadioWheel(false);
      else if (k === 'escape' && this.hud?.isPhoneDrawerOpen()) this.hud.togglePhoneDrawer(false);
      else if (k === 'd' && this.hud?.isRadioWheelOpen()) this.triggerRadioDj(this.hud.getRadioHoveredIndex());
      else if (k === 'n' && this.mode === 'playing') this.hud?.toggleScannerExpanded();
      else if (k === 'j') {
        if (e.shiftKey && this.mode === 'playing') {
          void this.quickLaunchGeminiMission();
        } else {
          this.hud?.toggleContractDrawer();
        }
      }
      else if (k === 'f3' && this.mode === 'playing') {
        e.preventDefault();
        this.hud?.togglePhoneDrawer();
      }
      else if (k === 'f7' && this.mode === 'playing' && this.incomingCall) {
        e.preventDefault();
        this.answerIncomingCall();
      }
      else if (k === 'l') {
        if (this.playerHeli) {
          this.toggleHeliSpotlight();
        } else {
          this.hud?.toggleGarageDrawer();
        }
      }
      else if (k === 'f4' && this.mode === 'playing') this.hud?.toggleMultiplayerDrawer();
      else if (k === 'p') this.hud?.togglePropertiesDrawer();
      else if (k === 'b') this.handleNearbyPropertyAction();
      else if (k === 'u') {
        this.env.skipTimePreset();
        this.showBanner(`PORA DNIA: ${this.env.getState().timeLabel}`, '#ffd23f', 1.6);
      } else if (k === 'v') {
        this.env.cycleWeather();
        this.showBanner(`POGODA: ${this.env.getState().weatherLabel}`, '#8ad4ff', 1.8);
      } else if (k === 'g') {
        const pPos = this.getPlayerPos();
        if (
          this.playerCar &&
          (this.playerCar.config.kind === 'taxi' || this.playerCar.config.kind === 'ambulance') &&
          !this.missions.hasActiveMission()
        ) {
          this.startVehicleSideMission(this.playerCar.config.kind);
        } else {
          const offer = this.missions.getNearestOffer(pPos.x, pPos.z, this.playerCar ? 9.5 : 6.2);
          if (offer) {
            this.acceptContract(offer.id);
          } else if (!this.playerCar && !this.playerHeli && !this.transit?.getActiveVehicle()) {
            this.interactWithNearestPedestrian();
          }
        }
      } else if (k === 'o' && this.playerHeli) {
        this.toggleAerialPursuit();
      } else if (k === 'o' && this.transit?.getActiveVehicle()?.kind === 'tram') {
        const res = this.transit.toggleDoors();
        if (res === true) {
          this.audio.playTramBell(false, 0.7);
          this.showBanner('DRZWI TRAMWAJU: OTWARTE', '#4dff7e', 1.4);
        } else if (res === false && Math.abs(this.transit.getActiveVehicle()!.speed) <= 2.2) {
          this.audio.playTramBell(false, 0.55);
          this.showBanner('DRZWI TRAMWAJU: ZAMKNIĘTE', '#ffca3a', 1.4);
        } else if (res === false) {
          this.showBanner('ZATRZYMAJ TRAMWAJ, ABY OTWORZYĆ DRZWI!', '#ff6b6b', 1.5);
        }
      } else if (k === 'h' && (this.playerCar || this.transit?.getActiveVehicle())) {
        this.triggerHornOrSiren();
      } else if (k === 'c') this.cycleCamera();
      else if (k === 'f6' && this.mode === 'playing') {
        e.preventDefault();
        this.toggleCinematicCamera();
      } else if (k === 'f8' && this.mode === 'playing' && this.cameraMode === 'cinematic') {
        e.preventDefault();
        this.nextCinematicAngle();
      } else if (k === 'i' && this.mode === 'playing') this.toggleReplayMode();
      else if (k === 'f2' && this.mode === 'playing') this.toggleDroneMode();
      else if (k === 'z' && this.mode === 'playing') this.togglePointerLock();
      else if (k === 'backspace') this.restartGame();
    }
    this.keys[k] = true;
  }

  private startVehicleSideMission(kind: 'taxi' | 'ambulance') {
    const pPos = this.getPlayerPos();
    const c = this.missions.startDynamicSideMission(kind, pPos.x, pPos.z, true);
    this.audio.playPickup('cash');
    const col = kind === 'taxi' ? '#ffca3a' : '#ff4d5a';
    this.showBanner(`${c.title}: ${c.npcBrief}`, col, 3.4);
  }

  private clearRaceRivals() {
    for (const r of this.raceRivals) {
      this.remove(r.mesh);
      r.mesh.traverse((ch) => {
        if ((ch as THREE.Mesh).isMesh) {
          (ch as THREE.Mesh).geometry?.dispose();
          const m = (ch as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
          else if (m instanceof THREE.Material) m.dispose();
        }
      });
    }
    this.raceRivals = [];
    this.raceSplitFlashTimer = 0;
  }

  private setStoryDialogue(
    speaker: string,
    role: string,
    line: string,
    duration = 6.2,
    opts?: { callsign?: string; code?: string; isDispatch?: boolean },
  ) {
    this.storyDialogue = {
      speaker,
      role,
      line,
      callsign: opts?.callsign,
      code: opts?.code,
      isDispatch: opts?.isDispatch,
    };
    this.storyDialogueTimer = duration;
    if (opts?.isDispatch) {
      const pPos = this.getPlayerPos();
      const loc = getLocationInfo(pPos.x, pPos.z).districtName;
      this.scanner.reportMissionDispatch(
        opts.callsign || speaker,
        opts.code || 'TAC-COM',
        loc,
        line,
        true,
      );
    }
  }

  private async triggerLiveGeminiDispatch(
    c: MissionContract,
    event: string,
    code: string,
  ) {
    if (this.liveDispatchCooldown > 0) return;
    this.liveDispatchCooldown = 6.5;
    const contractId = c.id;
    try {
      const pPos = this.getPlayerPos();
      const district = getLocationInfo(pPos.x, pPos.z).districtName;
      const snap = this.missions.getSnapshot({ x: pPos.x, z: pPos.z });
      const speedKmh = this.playerCar
        ? Math.round(Math.abs(this.playerCar.speed) * 3.6)
        : 0;
      const resp = await fetch('/api/missions/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: c.title,
          kind: c.kind,
          event,
          district,
          wantedLevel: this.wantedLevel,
          speedKmh,
          timeLeftSec: Math.round(snap.activeTimer),
          targetName: c.targetName || 'CEL',
          dispatchCallsign: c.dispatchCallsign || 'VICE-LINK',
        }),
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { ok?: boolean; callsign?: string; code?: string; line?: string };
      const stillActive = this.missions.getActiveContract()?.id === contractId;
      if (stillActive && data?.ok && data.line) {
        this.setStoryDialogue(c.npcName, c.npcRole, data.line, 6.4, {
          callsign: data.callsign || c.dispatchCallsign || 'VICE-LINK',
          code: data.code || code,
          isDispatch: true,
        });
      }
    } catch {
      // Non-blocking tactical enhancement; pre-generated stage dialogue remains shown
    }
  }

  private cleanupStoryEntities(keepTargetCar = false) {
    if (this.storyTargetMarker) {
      this.storyTargetMarker.removeFromParent();
      this.storyTargetMarker.traverse((ch) => {
        if ((ch as THREE.Mesh).isMesh) {
          (ch as THREE.Mesh).geometry?.dispose();
          const m = (ch as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
          else if (m instanceof THREE.Material) m.dispose();
        }
      });
      this.storyTargetMarker = null;
    }
    if (this.storyTargetVehicle && !keepTargetCar) {
      const car = this.storyTargetVehicle;
      if (this.playerCar === car) {
        car.isPlayer = false;
        car.isParked = true;
        this.playerCar = null;
        this.playerFootPos.set(car.pos.x + 2.2, 0.2, car.pos.z);
        this.playerFootYaw = car.yaw;
        this.playerFoot.group.visible = true;
        this.playerFoot.group.position.copy(this.playerFootPos);
      }
      this.remove(car.mesh);
      const idx = this.vehicles.indexOf(car);
      if (idx >= 0) this.vehicles.splice(idx, 1);
    }
    this.storyTargetVehicle = null;

    for (const g of this.storyGuards) {
      this.remove(g.mesh);
      g.mesh.traverse((ch) => {
        if ((ch as THREE.Mesh).isMesh) {
          (ch as THREE.Mesh).geometry?.dispose();
          const m = (ch as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
          else if (m instanceof THREE.Material) m.dispose();
        }
      });
    }
    this.storyGuards = [];

    for (const tr of this.storyGuardTracers) {
      this.remove(tr.mesh);
      tr.mesh.geometry.dispose();
      (tr.mesh.material as THREE.Material).dispose();
    }
    this.storyGuardTracers = [];
  }

  private spawnMafiaCarScenario(target: { x: number; z: number }) {
    this.cleanupStoryEntities(false);
    const car = this.createVehicle(
      'sports',
      target.x,
      target.z,
      Math.PI * 0.25,
      true,
      false,
      0x141822,
      'metallic',
      undefined,
      'deep',
      0xe6b432,
      'gt_carbon',
      0xff2842,
    );
    car.health = 185;
    car.maxHealth = 185;
    car.engineLevel = 1;
    car.turboLevel = 1;
    const marker = buildVehicleTargetMarker();
    marker.position.set(0, 2.25, 0);
    car.mesh.add(marker);
    this.storyTargetVehicle = car;
    this.storyTargetMarker = marker;

    const offsets = [
      { dx: -3.2, dz: -1.6 },
      { dx: 3.1, dz: 1.8 },
      { dx: 0.4, dz: -3.6 },
    ];
    for (let i = 0; i < offsets.length; i++) {
      const ch = buildCharacterModel(0x161922, 0x0d1016, 0xd9ae88, false, {
        hasSunglasses: true,
        heightScale: 1.05,
      });
      const px = target.x + offsets[i].dx;
      const pz = target.z + offsets[i].dz;
      ch.group.position.set(px, 0, pz);
      const flash = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffc64a, transparent: true, opacity: 0.92 }),
      );
      flash.position.set(0.24, 1.28, 0.56);
      flash.visible = false;
      ch.group.add(flash);
      this.add(ch.group);
      this.storyGuards.push({
        mesh: ch.group,
        leftLeg: ch.leftLeg,
        rightLeg: ch.rightLeg,
        leftArm: ch.leftArm,
        rightArm: ch.rightArm,
        muzzleFlash: flash,
        pos: new THREE.Vector3(px, 0, pz),
        yaw: i * 2.1,
        hp: 110,
        maxHp: 110,
        fireCooldown: 0.8 + i * 0.35,
        muzzleTimer: 0,
        hitFlash: 0,
        alive: true,
        walkPhase: i * 1.4,
      });
    }
  }

  private spawnAssassinationScenario(target: { x: number; z: number }, hvtName: string, guardCount: number) {
    this.cleanupStoryEntities(false);
    // Spawn HVT boss with unmistakable crimson-gold jacket and floating diamond marker
    const hvtChar = buildCharacterModel(0xb91c1c, 0x111827, 0xd4a47e, false, {
      hasSunglasses: true,
      hasHat: true,
      hatColor: 0xffcf48,
      heightScale: 1.12,
    });
    hvtChar.group.position.set(target.x, 0, target.z);
    const hvtFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.94 }),
    );
    hvtFlash.position.set(0.24, 1.32, 0.56);
    hvtFlash.visible = false;
    const hvtMarker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xff3864, transparent: true, opacity: 0.94 }),
    );
    hvtMarker.position.set(0, 2.48, 0);
    hvtChar.group.add(hvtFlash, hvtMarker);
    this.add(hvtChar.group);
    this.storyGuards.push({
      mesh: hvtChar.group,
      leftLeg: hvtChar.leftLeg,
      rightLeg: hvtChar.rightLeg,
      leftArm: hvtChar.leftArm,
      rightArm: hvtChar.rightArm,
      muzzleFlash: hvtFlash,
      pos: new THREE.Vector3(target.x, 0, target.z),
      yaw: 0,
      hp: 210,
      maxHp: 210,
      fireCooldown: 0.75,
      muzzleTimer: 0,
      hitFlash: 0,
      alive: true,
      walkPhase: 0,
      isHvt: true,
      label: hvtName,
      hvtMarker,
    });

    const ringOffsets = [
      { dx: -3.0, dz: -2.2 },
      { dx: 3.1, dz: -1.8 },
      { dx: -2.4, dz: 3.0 },
      { dx: 2.8, dz: 2.6 },
    ];
    const count = Math.max(1, Math.min(4, guardCount));
    for (let i = 0; i < count; i++) {
      const off = ringOffsets[i];
      const ch = buildCharacterModel(0x161922, 0x0d1016, 0xd9ae88, false, {
        hasSunglasses: true,
        heightScale: 1.05,
      });
      const px = target.x + off.dx;
      const pz = target.z + off.dz;
      ch.group.position.set(px, 0, pz);
      const flash = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffc64a, transparent: true, opacity: 0.92 }),
      );
      flash.position.set(0.24, 1.28, 0.56);
      flash.visible = false;
      ch.group.add(flash);
      this.add(ch.group);
      this.storyGuards.push({
        mesh: ch.group,
        leftLeg: ch.leftLeg,
        rightLeg: ch.rightLeg,
        leftArm: ch.leftArm,
        rightArm: ch.rightArm,
        muzzleFlash: flash,
        pos: new THREE.Vector3(px, 0, pz),
        yaw: i * 1.5,
        hp: 105,
        maxHp: 105,
        fireCooldown: 0.9 + i * 0.3,
        muzzleTimer: 0,
        hitFlash: 0,
        alive: true,
        walkPhase: i * 1.1,
        label: 'OCHRONA HVT',
      });
    }
  }

  private spawnHeistGuardsScenario(target: { x: number; z: number }, guardCount: number) {
    this.cleanupStoryEntities(false);
    const ringOffsets = [
      { dx: -3.2, dz: 1.6 },
      { dx: 3.0, dz: -2.0 },
      { dx: 0.5, dz: 3.4 },
    ];
    const count = Math.max(1, Math.min(3, guardCount));
    for (let i = 0; i < count; i++) {
      const off = ringOffsets[i];
      const ch = buildCharacterModel(0x1e293b, 0x0f172a, 0xd8a882, false, {
        hasSunglasses: true,
        heightScale: 1.05,
      });
      const px = target.x + off.dx;
      const pz = target.z + off.dz;
      ch.group.position.set(px, 0, pz);
      const flash = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffc64a, transparent: true, opacity: 0.92 }),
      );
      flash.position.set(0.24, 1.28, 0.56);
      flash.visible = false;
      ch.group.add(flash);
      this.add(ch.group);
      this.storyGuards.push({
        mesh: ch.group,
        leftLeg: ch.leftLeg,
        rightLeg: ch.rightLeg,
        leftArm: ch.leftArm,
        rightArm: ch.rightArm,
        muzzleFlash: flash,
        pos: new THREE.Vector3(px, 0, pz),
        yaw: i * 2.1,
        hp: 105,
        maxHp: 105,
        fireCooldown: 0.85 + i * 0.35,
        muzzleTimer: 0,
        hitFlash: 0,
        alive: true,
        walkPhase: i * 1.3,
        label: 'OCHRONA SKARBCA',
      });
    }
  }

  private hitTestStoryGuards(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    damage: number,
    headshotMult = 2.4,
  ): { hit: boolean; hitPoint?: THREE.Vector3; killed?: boolean; headshot?: boolean } {
    let bestT = maxDist;
    let bestGuard: (typeof this.storyGuards)[number] | null = null;
    const center = new THREE.Vector3();
    const toC = new THREE.Vector3();
    for (const g of this.storyGuards) {
      if (!g.alive) continue;
      center.set(g.pos.x, g.pos.y + 1.05, g.pos.z);
      toC.copy(center).sub(origin);
      const proj = toC.dot(dir);
      if (proj < 0 || proj > bestT) continue;
      const closestSq = toC.lengthSq() - proj * proj;
      if (closestSq <= 0.72 * 0.72) {
        bestT = proj;
        bestGuard = g;
      }
    }
    if (!bestGuard) return { hit: false };

    const hitPoint = origin.clone().addScaledVector(dir, bestT);
    const headshot = hitPoint.y - bestGuard.pos.y >= 1.32;
    bestGuard.hp -= headshot ? damage * headshotMult : damage;
    bestGuard.hitFlash = 0.14;
    if (bestGuard.hp <= 0) {
      bestGuard.alive = false;
      this.remove(bestGuard.mesh);
      const killCash = bestGuard.isHvt ? 450 : headshot ? 320 : 200;
      const killScore = bestGuard.isHvt ? 350 : headshot ? 240 : 150;
      this.cash += killCash;
      this.score += killScore;
      if (bestGuard.isHvt) {
        this.showBanner(`CEL ZLIKWIDOWANY: ${bestGuard.label ?? 'HVT'}! +$${killCash}`, '#ff3864', 2.8);
      }
      this.spawnSparks(hitPoint.x, hitPoint.y, hitPoint.z, bestGuard.isHvt ? 14 : 8);
      this.createPickup(Math.random() < 0.5 ? 'cash' : 'ammo', bestGuard.pos.x, bestGuard.pos.z, 220);
      return { hit: true, hitPoint, killed: true, headshot };
    }
    return { hit: true, hitPoint, killed: false, headshot };
  }

  private ramCheckStoryGuards(carX: number, carY: number, carZ: number, carSpeed: number, radius: number) {
    if (carY > 3 || Math.abs(carSpeed) < 5) return;
    for (const g of this.storyGuards) {
      if (!g.alive) continue;
      if (Math.hypot(g.pos.x - carX, g.pos.z - carZ) < radius) {
        g.alive = false;
        this.remove(g.mesh);
        const ramCash = g.isHvt ? 450 : 180;
        this.cash += ramCash;
        this.score += g.isHvt ? 350 : 120;
        if (g.isHvt) {
          this.showBanner(`CEL ZLIKWIDOWANY: ${g.label ?? 'HVT'}! +$${ramCash}`, '#ff3864', 2.8);
        }
        this.spawnSparks(g.pos.x, 1.0, g.pos.z, 8);
        this.createPickup('cash', g.pos.x, g.pos.z, ramCash);
      }
    }
  }

  private updateStoryEntities(dt: number, playerPos: THREE.Vector3) {
    if (this.liveDispatchCooldown > 0) {
      this.liveDispatchCooldown = Math.max(0, this.liveDispatchCooldown - dt);
    }
    if (this.storyDialogueTimer > 0) {
      this.storyDialogueTimer = Math.max(0, this.storyDialogueTimer - dt);
      if (this.storyDialogueTimer <= 0) {
        this.storyDialogue = null;
      }
    }

    if (this.storyTargetMarker) {
      this.storyTargetMarker.rotation.y += dt * 2.5;
      this.storyTargetMarker.position.y = 2.25 + Math.sin(performance.now() * 0.005) * 0.22;
      if (this.storyTargetVehicle && this.playerCar === this.storyTargetVehicle) {
        this.storyTargetMarker.visible = false;
      }
    }

    for (let i = this.storyGuardTracers.length - 1; i >= 0; i--) {
      const tr = this.storyGuardTracers[i];
      tr.age += dt;
      if (tr.age >= tr.maxAge) {
        this.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.Material).dispose();
        this.storyGuardTracers.splice(i, 1);
      } else {
        (tr.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - tr.age / tr.maxAge);
      }
    }

    for (const g of this.storyGuards) {
      if (!g.alive) continue;
      if (g.hvtMarker) {
        g.hvtMarker.rotation.y += dt * 3.1;
        g.hvtMarker.position.y = 2.48 + Math.sin(performance.now() * 0.006) * 0.16;
      }
      if (g.muzzleTimer > 0) {
        g.muzzleTimer = Math.max(0, g.muzzleTimer - dt);
        if (g.muzzleTimer <= 0) g.muzzleFlash.visible = false;
      }
      if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - dt);

      const dx = playerPos.x - g.pos.x;
      const dz = playerPos.z - g.pos.z;
      const dist = Math.hypot(dx, dz);
      if (g.isHvt && !this.hvtMidlineSent && dist < 46) {
        this.hvtMidlineSent = true;
        const activeC = this.missions.getActiveContract();
        if (activeC) {
          void this.triggerLiveGeminiDispatch(activeC, 'hvt_engaged', 'HVT-LOCK');
        }
      }
      if (dist < 42) {
        g.yaw = Math.atan2(dx, dz);
        g.mesh.rotation.y = g.yaw;
        g.rightArm.rotation.x = -1.35;
        if (dist > 6.5) {
          g.walkPhase += dt * 6.5;
          const stepSpd = (g.isHvt ? 3.1 : 2.6) * dt;
          g.pos.x += (dx / dist) * stepSpd;
          g.pos.z += (dz / dist) * stepSpd;
          g.mesh.position.copy(g.pos);
          g.leftLeg.rotation.x = Math.sin(g.walkPhase) * 0.45;
          g.rightLeg.rotation.x = -Math.sin(g.walkPhase) * 0.45;
        }
        g.fireCooldown -= dt;
        if (g.fireCooldown <= 0 && dist < 36) {
          g.fireCooldown = (g.isHvt ? 0.85 : 1.05) + Math.random() * 0.45;
          g.muzzleFlash.visible = true;
          g.muzzleTimer = 0.08;
          this.audio.playGunshot('pistol');
          const from = new THREE.Vector3(g.pos.x, g.pos.y + 1.32, g.pos.z);
          const to = new THREE.Vector3(playerPos.x + (Math.random() - 0.5) * 0.9, playerPos.y + 1.0, playerPos.z + (Math.random() - 0.5) * 0.9);
          const len = Math.max(0.5, from.distanceTo(to));
          const tMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.055, 0.055, len),
            new THREE.MeshBasicMaterial({ color: 0xffa630, transparent: true, opacity: 0.9 }),
          );
          tMesh.position.copy(from).lerp(to, 0.5);
          tMesh.lookAt(to);
          this.add(tMesh);
          this.storyGuardTracers.push({ mesh: tMesh, age: 0, maxAge: 0.09 });
          if (Math.random() < 0.62) {
            this.applyDamage(this.playerCar ? 3.5 : 6.0);
          }
        }
      }
    }
  }

  private spawnRaceRivals(c: MissionContract) {
    this.clearRaceRivals();
    const firstWp = c.waypoints[0];
    if (!firstWp) return;
    const distToFirst = Math.hypot(firstWp.x - c.startPos.x, firstWp.z - c.startPos.z);
    const aimWp = distToFirst >= 2 ? firstWp : (c.waypoints[1] ?? firstWp);
    const baseYaw = Math.atan2(aimWp.x - c.startPos.x, aimWp.z - c.startPos.z);
    const fx = Math.sin(baseYaw);
    const fz = Math.cos(baseYaw);
    const rx = Math.cos(baseYaw);
    const rz = -Math.sin(baseYaw);

    // If player is in a car, line them cleanly on the starting grid facing checkpoint 1
    if (this.playerCar) {
      this.playerCar.pos.set(c.startPos.x, this.playerCar.pos.y, c.startPos.z);
      this.playerCar.yaw = baseYaw;
      this.playerCar.vx = 0;
      this.playerCar.vz = 0;
      this.playerCar.speed = 0;
    }

    const specs: Array<{ kind: VehicleKind; hex: number; css: string; offX: number; offZ: number; maxSpd: number }> = [
      { kind: 'sports', hex: 0xff2fa8, css: '#ff2fa8', offX: 3.4, offZ: -0.5, maxSpd: 31.5 },
      { kind: 'muscle', hex: 0x48ff6c, css: '#48ff6c', offX: -3.4, offZ: -3.2, maxSpd: 29.0 },
      { kind: 'sports', hex: 0xff6b1f, css: '#ff6b1f', offX: 3.4, offZ: -6.2, maxSpd: 27.2 },
    ];
    for (const sp of specs) {
      const built = buildVehicleModel(VEHICLE_PRESETS[sp.kind], this.textures, sp.hex, 'dualtone', 0xffffff);
      const sx = c.startPos.x + rx * sp.offX + fx * sp.offZ;
      const sz = c.startPos.z + rz * sp.offX + fz * sp.offZ;
      built.group.position.set(sx, 0, sz);
      built.group.rotation.y = baseYaw;
      this.add(built.group);
      this.raceRivals.push({
        mesh: built.group,
        pos: new THREE.Vector3(sx, 0, sz),
        yaw: baseYaw,
        speed: 0,
        maxSpeed: sp.maxSpd,
        step: 0,
        color: sp.css,
        finished: false,
      });
    }
  }

  private updateRaceRivals(dt: number) {
    const c = this.missions.getActiveRaceContract();
    if (!c || this.raceRivals.length === 0) return;
    if (this.missions.isRaceCountingDown()) return;

    const pStep = this.missions.getActiveRaceStep();
    for (const r of this.raceRivals) {
      if (r.finished) {
        r.speed *= Math.exp(-3.0 * dt);
        r.pos.x += Math.sin(r.yaw) * r.speed * dt;
        r.pos.z += Math.cos(r.yaw) * r.speed * dt;
        r.mesh.position.copy(r.pos);
        continue;
      }
      const wp = c.waypoints[r.step];
      if (!wp) continue;
      const dx = wp.x - r.pos.x;
      const dz = wp.z - r.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 10.5) {
        r.step += 1;
        if (r.step >= c.waypoints.length) {
          r.finished = true;
        }
        continue;
      }
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - r.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.yaw += THREE.MathUtils.clamp(diff, -2.8 * dt, 2.8 * dt);

      // Light rubber-banding keeps rivals fun and competitive without feeling unfair
      const stepDelta = pStep - r.step;
      const rubber = THREE.MathUtils.clamp(1 + stepDelta * 0.14, 0.84, 1.24);
      const cornerSlow = Math.abs(diff) > 0.65 ? 0.66 : 1.0;
      const desiredSpd = r.maxSpeed * rubber * cornerSlow;
      r.speed += (desiredSpd - r.speed) * Math.min(1, dt * 2.2);
      r.pos.x += Math.sin(r.yaw) * r.speed * dt;
      r.pos.z += Math.cos(r.yaw) * r.speed * dt;
      r.mesh.position.copy(r.pos);
      r.mesh.rotation.y = r.yaw;
    }
  }

  private getRacePosition(): number {
    const c = this.missions.getActiveRaceContract();
    if (!c || this.raceRivals.length === 0) return 1;
    const pPos = this.getPlayerPos();
    const pStep = this.missions.getActiveRaceStep();
    const pWp = c.waypoints[Math.min(pStep, c.waypoints.length - 1)];
    const pProgress = pStep * 10000 - Math.hypot(pWp.x - pPos.x, pWp.z - pPos.z);

    let place = 1;
    for (const r of this.raceRivals) {
      const rWp = c.waypoints[Math.min(r.step, c.waypoints.length - 1)];
      const rProgress = (r.finished ? c.waypoints.length + 1 : r.step) * 10000 - Math.hypot(rWp.x - r.pos.x, rWp.z - r.pos.z);
      if (rProgress > pProgress) place += 1;
    }
    return place;
  }

  private async generateGeminiMission(opts: {
    kind: 'any' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway';
    difficulty: 'street' | 'pro' | 'legendary';
    themeHint: string;
    targetDistrict?: string;
    channel?: 'phone' | 'street';
    fixerId?: string;
    autoStart?: boolean;
  }): Promise<{
    ok: boolean;
    error?: string;
    contractId?: string;
    title?: string;
    kind?: string;
    reward?: number;
    bonusCashMultiplier?: number;
    smsPreview?: string;
    checkpointCount?: number;
    rewardSummary?: MissionContract['rewardSummary'];
  }> {
    this.aiMissionBusy = true;
    try {
      const pPos = this.getPlayerPos();
      const loc = getLocationInfo(pPos.x, pPos.z);
      const endpoint = opts.channel ? '/api/missions/phone-contract' : '/api/missions/generate';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: opts.kind,
          difficulty: opts.difficulty,
          themeHint: opts.themeHint,
          targetDistrict: opts.targetDistrict || 'any',
          channel: opts.channel,
          fixerId: opts.fixerId,
          district: loc.districtName,
          streetName: loc.streetName,
          wantedLevel: this.wantedLevel,
        }),
      });
      const rawText = await resp.text();
      let data: {
        ok?: boolean;
        error?: string;
        code?: string;
        mission?: Parameters<MissionManager['addGeneratedContract']>[0];
      } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          return {
            ok: false,
            error: resp.ok
              ? 'Invalid response from Gemini mission server.'
              : `Gemini mission server error (HTTP ${resp.status}).`,
          };
        }
      }
      if (!resp.ok || !data?.mission) {
        return {
          ok: false,
          error:
            data?.error ||
            `Gemini API returned an error (HTTP ${resp.status}). Please try again shortly.`,
        };
      }
      const contract = this.missions.addGeneratedContract(data.mission, pPos.x, pPos.z);
      if (opts.autoStart) {
        this.acceptContract(contract.id);
      } else {
        this.presentContactOffer(contract, false);
      }
      return {
        ok: true,
        contractId: contract.id,
        title: contract.title,
        kind: contract.kind,
        reward: contract.reward,
        bonusCashMultiplier: data.mission.bonusCashMultiplier,
        smsPreview: contract.smsPreview,
        checkpointCount: contract.storyStages?.length ?? contract.waypoints?.length ?? 0,
        rewardSummary: contract.rewardSummary,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect to Gemini server.';
      return {
        ok: false,
        error: `Failed to connect to Gemini API: ${msg}`,
      };
    } finally {
      this.aiMissionBusy = false;
    }
  }

  private async quickLaunchGeminiMission(): Promise<void> {
    if (this.aiMissionBusy) return;
    this.showBanner('⚡ AI: Generowanie dynamicznej misji i punktów kontrolnych...', '#c084fc', 3.4);
    const difficulty: 'street' | 'pro' | 'legendary' =
      this.cash > 25000 ? 'legendary' : this.cash > 8000 ? 'pro' : 'street';
    const res = await this.generateGeminiMission({
      kind: 'any',
      difficulty,
      themeHint: '',
      autoStart: true,
    });
    if (!res.ok) {
      this.showBanner(`BŁĄD GENERATORA: ${res.error ?? 'Spróbuj ponownie'}`, '#ff5c5c', 4.4);
    }
  }

  private presentContactOffer(contract: MissionContract, ringAsCall: boolean) {
    const fixerColorMap: Record<string, string> = {
      cipher: '#22d3ee',
      vito: '#ff3864',
      kaze: '#10b981',
      malik: '#a855f7',
    };
    const col = (contract.fixerId && fixerColorMap[contract.fixerId.toLowerCase()]) || '#22d3ee';
    if (contract.channel === 'phone') {
      this.audio.playPhoneSms();
      this.showBanner(
        `NOWY SMS (${contract.npcName}): ${contract.title} (+$${contract.reward.toLocaleString('en-US')})`,
        col,
        3.6,
      );
    } else {
      this.audio.playPickup('cash');
      this.showBanner(
        `KONTAKT ULICZNY (${contract.npcName}): ${contract.title} (+$${contract.reward.toLocaleString('en-US')})`,
        '#fde047',
        3.6,
      );
    }
    if (ringAsCall && !this.missions.hasActiveMission()) {
      this.incomingCall = {
        contractId: contract.id,
        fixerName: contract.npcName,
        fixerPhone: contract.fixerPhone || '555-0194',
        fixerColor: col,
        title: contract.title,
        kind: (contract.kind === 'story' || contract.kind === 'taxi' || contract.kind === 'ambulance' ? 'heist' : contract.kind),
        channel: contract.channel === 'street' ? 'street' : 'phone',
        smsPreview: contract.smsPreview || contract.npcBrief,
        reward: contract.reward,
        timeLeft: 26,
        totalTime: 26,
      };
    }
  }

  private answerIncomingCall() {
    if (!this.incomingCall) return;
    const id = this.incomingCall.contractId;
    this.incomingCall = null;
    this.nextDynamicCallTimer = 42 + Math.random() * 18;
    this.acceptContract(id);
  }

  private declineIncomingCall() {
    if (!this.incomingCall) return;
    this.incomingCall = null;
    this.nextDynamicCallTimer = 34 + Math.random() * 20;
    this.showBanner('OFERTA ZAPISANA W TELEFONIE [F3]', '#94a3b8', 2.0);
  }

  private deleteGeneratedMission(id: string) {
    this.missions.deleteGeneratedContract(id);
    if (this.incomingCall?.contractId === id) this.incomingCall = null;
    this.showBanner('USUNIĘTO ZLECENIE AI', '#94a3b8', 1.6);
  }

  private acceptContract(id: string) {
    if (this.incomingCall?.contractId === id) this.incomingCall = null;
    const pPos = this.getPlayerPos();
    const inRightRide =
      (id === 'taxi_dispatch' && this.playerCar?.config.kind === 'taxi') ||
      (id === 'ambulance_dispatch' && this.playerCar?.config.kind === 'ambulance');
    this.cleanupStoryEntities(false);
    this.hvtMidlineSent = false;
    const c = this.missions.startContract(id, pPos.x, pPos.z, inRightRide);
    if (!c) return;
    if (c.phoneUnread) {
      this.missions.markPhoneContractsRead();
    }
    if (c.kind === 'race') {
      if (this.transit.getActiveVehicle()) {
        const out = this.transit.exit();
        this.playerFootPos.set(out.x, out.y, out.z);
        this.playerFoot.group.visible = true;
      }
      this.spawnRaceRivals(c);
      this.audio.playRaceBeep(false);
      this.showBanner(
        this.playerCar
          ? `WYŚCIG ULICZNY: ${c.title}! 3... 2... 1...`
          : `WYŚCIG: ${c.title}! WSIĄDŹ DO AUTA [E] — JEDŹ PRZEZ BRAMKI!`,
        '#26e6ff',
        3.8,
      );
      return;
    }
    this.clearRaceRivals();
    this.audio.playPickup('cash');
    if (c.storyStages && c.storyStages.length > 0) {
      const stage0 = c.storyStages[0];
      if (stage0.kind === 'steal_car' && stage0.target) {
        this.spawnMafiaCarScenario(stage0.target);
      } else if (stage0.kind === 'assassinate' && stage0.target) {
        this.spawnAssassinationScenario(
          stage0.target,
          stage0.targetName || c.targetName || 'CEL HVT',
          stage0.guardCount ?? c.guardCount ?? 3,
        );
      } else if (stage0.kind === 'hold' && stage0.target && (stage0.guardCount ?? c.guardCount ?? 0) > 0) {
        this.spawnHeistGuardsScenario(stage0.target, stage0.guardCount ?? c.guardCount ?? 2);
      }
      if (stage0.wantedTrigger && this.wantedLevel < stage0.wantedTrigger) {
        this.raiseWantedLevel(stage0.wantedTrigger, stage0.label.toUpperCase());
      }
      const isLiveDispatch = !!c.dispatchCallsign || c.isGenerated;
      this.setStoryDialogue(
        c.npcName,
        c.npcRole,
        stage0.dialogue,
        6.8,
        isLiveDispatch
          ? { callsign: c.dispatchCallsign || c.npcName, code: 'DISPATCH', isDispatch: true }
          : undefined,
      );
      const col =
        c.kind === 'assassination'
          ? '#ff3864'
          : c.kind === 'delivery'
            ? '#10b981'
            : c.kind === 'heist'
              ? '#ff42cb'
              : c.kind === 'getaway'
                ? '#a855f7'
                : '#ff9f1c';
      this.showBanner(`${c.title} — ${stage0.label}`, col, 3.8);
      return;
    }
    const col =
      c.kind === 'heist'
        ? '#ff42cb'
        : c.kind === 'assassination'
          ? '#ff3864'
          : c.kind === 'delivery'
            ? '#10b981'
            : c.kind === 'getaway'
              ? '#a855f7'
              : c.kind === 'taxi'
                ? '#ffca3a'
                : c.kind === 'ambulance'
                  ? '#ff4d5a'
                  : '#26e6ff';
    this.showBanner(`${c.npcName}: "${c.npcBrief}" (+$${c.reward})`, col, 4.0);
  }

  private getGaragePrice(basePrice: number): number {
    if (basePrice <= 0) return 0;
    const gangDisc = this.gangs ? 1 - this.gangs.getActivePerks().garageDiscount : 1;
    const propDisc = this.properties ? 1 - this.properties.getEmpireStats().garageDiscountPct / 100 : 1;
    const pPos = this.getPlayerPos();
    const bay = getNearestGarage(pPos.x, pPos.z, 7.8);
    const bayMult = bay ? 1 - bay.discountPct / 100 : 1.0;
    return Math.round(basePrice * gangDisc * propDisc * bayMult);
  }

  private saveCurrentCarToGarage() {
    if (!this.playerCar) return;
    const c = this.playerCar;
    const cap = this.properties ? this.properties.getGarageCapacity() : 8;
    this.garage.save(
      {
        kind: c.config.kind,
        name: c.config.name,
        bodyColor: c.bodyColor,
        paintFinish: c.paintFinish ?? 'metallic',
        pearlColor: c.pearlColor,
        rimStyle: c.rimStyle ?? 'stock',
        rimColor: c.rimColor ?? 0xd0d7e2,
        spoilerStyle: c.spoilerStyle ?? 'none',
        neonColor: c.neonColor ?? null,
        neonMode: c.neonMode ?? 'steady',
        neonLayout: c.neonLayout ?? 'full',
        nitroFlameColor: c.nitroFlameColor ?? 0x38d8ff,
        engineLevel: c.engineLevel,
        turboLevel: c.turboLevel,
        nitroLevel: c.nitroLevel ?? 0,
      },
      cap,
    );
    this.audio.playPickup('cash');
    this.showBanner(`ZAPISANO W GARAŻU: ${c.config.name} (${this.garage.getAll().length}/${cap})`, '#5ee68a', 2.2);
  }

  private paintCurrentCar(hex: number) {
    if (!this.playerCar) return;
    const cost = this.getGaragePrice(PAINT_PRICE);
    if (this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA LAKIER!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    this.playerCar.bodyColor = hex;
    const finish = this.playerCar.paintFinish ?? 'metallic';
    applyCarPaintFinish(
      this.playerCar.paintMat,
      hex,
      finish,
      finish === 'dualtone' ? this.playerCar.pearlColor : undefined,
    );
    this.audio.playPickup('cash');
    const pPos = this.getPlayerPos();
    const activeBay = getNearestGarage(pPos.x, pPos.z, 7.8);
    const inSprayShop = activeBay?.kind === 'spray';
    if (inSprayShop) {
      // Celebratory paint-mist puff burst inside the spray booth
      this.spawnSmoke(this.playerCar.pos.x, this.playerCar.pos.y + 1.1, this.playerCar.pos.z, hex, 1.35);
      this.spawnSmoke(this.playerCar.pos.x + 1.1, this.playerCar.pos.y + 0.9, this.playerCar.pos.z - 0.8, hex, 1.15);
    }
    if (this.wantedLevel > 0) {
      this.wantedLevel = inSprayShop ? 0 : Math.max(0, this.wantedLevel - 2);
      this.evadeTimer = 0;
      this.tirePunctureTimer = 0;
      if (this.wantedLevel === 0) this.hasLastSpotted = false;
      if (this.wantedLevel < 2) this.roadblocks.clearAll();
      if (this.wantedLevel < 3) this.helicopters.clearAll();
      if (this.wantedLevel < 4) this.airSupport.reset();
      this.showBanner(
        this.wantedLevel === 0
          ? "LAKIERNIA: POŚCIG CAŁKOWICIE ZGUBIONY!"
          : `LAKIERNIA: POZIOM POSZUKIWANIA ZMNIEJSZONY DO ★${this.wantedLevel}!`,
        '#5ee68a',
        2.6,
      );
    } else {
      this.showBanner(inSprayShop ? 'NAŁOŻONO NOWY LAKIER (-30% LAKIERNIA)!' : 'NAŁOŻONO NOWY LAKIER!', '#ffca3a', 1.6);
    }
  }

  private applyDualTonePreset(baseHex: number, pearlHex: number) {
    if (!this.playerCar) return;
    const cost = this.getGaragePrice(PAINT_PRICE);
    if (this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA LAKIER!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    this.playerCar.bodyColor = baseHex;
    this.playerCar.pearlColor = pearlHex;
    this.playerCar.paintFinish = 'dualtone';
    applyCarPaintFinish(this.playerCar.paintMat, baseHex, 'dualtone', pearlHex);
    this.audio.playPickup('cash');
    if (this.wantedLevel > 0) {
      this.wantedLevel = Math.max(0, this.wantedLevel - 2);
      this.evadeTimer = 0;
      this.tirePunctureTimer = 0;
      if (this.wantedLevel === 0) this.hasLastSpotted = false;
      if (this.wantedLevel < 2) this.roadblocks.clearAll();
      if (this.wantedLevel < 3) this.helicopters.clearAll();
      if (this.wantedLevel < 4) this.airSupport.reset();
      this.showBanner(
        this.wantedLevel === 0
          ? "LAKIERNIA: DWUKOLOROWY LAKIER! POŚCIG ZGUBIONY!"
          : `LAKIERNIA: POSZUKIWANIE -> ★${this.wantedLevel}!`,
        '#5ee68a',
        2.6,
      );
    } else {
      this.showBanner('NAŁOŻONO LAKIER DWUKOLOROWY PERŁA!', '#ff66d4', 1.8);
    }
  }

  private setCarCustomPaint(baseHex: number, pearlHex?: number) {
    if (!this.playerCar) return;
    const cost = this.getGaragePrice(PAINT_PRICE);
    if (this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA WŁASNY LAKIER!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    this.playerCar.bodyColor = baseHex;
    this.playerCar.pearlColor = pearlHex;
    let finish = this.playerCar.paintFinish ?? 'metallic';
    if (pearlHex !== undefined && (finish === 'matte' || finish === 'chrome')) {
      finish = 'dualtone';
      this.playerCar.paintFinish = 'dualtone';
    }
    applyCarPaintFinish(this.playerCar.paintMat, baseHex, finish, pearlHex);
    this.audio.playPickup('cash');
    if (this.wantedLevel > 0) {
      this.wantedLevel = Math.max(0, this.wantedLevel - 2);
      this.evadeTimer = 0;
      this.tirePunctureTimer = 0;
      if (this.wantedLevel === 0) this.hasLastSpotted = false;
      if (this.wantedLevel < 2) this.roadblocks.clearAll();
      if (this.wantedLevel < 3) this.helicopters.clearAll();
      if (this.wantedLevel < 4) this.airSupport.reset();
      this.showBanner(
        this.wantedLevel === 0
          ? "LAKIERNIA: WŁASNY LAKIER! POŚCIG ZGUBIONY!"
          : `LAKIERNIA: POSZUKIWANIE -> ★${this.wantedLevel}!`,
        '#5ee68a',
        2.6,
      );
    } else {
      this.showBanner(pearlHex !== undefined ? 'NAŁOŻONO LAKIER RGB + PERŁA!' : 'NAŁOŻONO WŁASNY LAKIER RGB!', '#ffad42', 1.8);
    }
  }

  private setCarPaintFinish(finish: CarPaintFinish) {
    if (!this.playerCar) return;
    this.playerCar.paintFinish = finish;
    applyCarPaintFinish(
      this.playerCar.paintMat,
      this.playerCar.bodyColor,
      finish,
      this.playerCar.pearlColor,
    );
    this.audio.playPickup('cash');
    const labels: Record<CarPaintFinish, string> = {
      metallic: 'LAKIER METALIK',
      pearl: 'LAKIER PERŁOWY',
      dualtone: 'LAKIER DWUKOLOROWY',
      satin: 'LAKIER SATYNOWY',
      candy: 'LAKIER CANDY',
      matte: 'LAKIER MATOWY',
      chrome: 'LAKIER CHROM',
    };
    this.showBanner(labels[finish], '#ffca3a', 1.5);
  }

  private selectFleetVehicle(kind: 'tram' | 'metro' | 'bus', classId: string) {
    // Exit any current vehicle cleanly before jumping into selected fleet ride
    if (this.playerCar) {
      this.playerCar.isPlayer = false;
      this.playerCar.isParked = true;
      this.playerCar = null;
    }
    if (this.playerHeli) {
      this.playerHeli.piloted = false;
      this.playerHeli = null;
    }
    if (this.transit?.getActiveVehicle()) {
      this.transit.exit();
    }

    if (kind === 'bus') {
      const pPos = this.getPlayerPos();
      const yaw = this.playerFootYaw;
      const sx = pPos.x + Math.sin(yaw) * 2.5;
      const sz = pPos.z + Math.cos(yaw) * 2.5;
      const bus = this.createVehicle('bus', sx, sz, yaw, true, false, 0x0ec4b8, 'candy', 0x3ef2ff, 'stock', 0xd0d7e2, 'street', 0x26e6ff);
      bus.isPlayer = true;
      bus.isParked = false;
      bus.engineLevel = 2;
      bus.turboLevel = 1;
      bus.speed = 0;
      bus.vx = 0;
      bus.vz = 0;
      this.playerCar = bus;
      this.playerFoot.group.visible = this.cameraMode !== 'fps' && this.cameraMode !== 'cockpit' && this.cameraMode !== 'hood';
      this.snapCameraBehindPlayer();
      this.audio.playPickup('repair');
      this.showBanner('AUTOBUS EKSPRESOWY 102 • PEŁNY TUNING [L]!', '#5ee68a', 2.4);
      return;
    }

    const picked = this.transit?.boardByClass(
      classId as
        | 'classic_red'
        | 'neon_express'
        | 'heritage_gold'
        | 'emerald_eco'
        | 'arctic_turbo'
        | 'sunset_coral'
        | 'cyber_crimson'
        | 'royal_obsidian'
        | 'cyber_silver'
        | 'hyper_violet',
    );
    if (!picked) {
      this.showBanner('POJAZD NIEDOSTĘPNY', '#ff8080', 1.8);
      return;
    }
    this.playerFoot.group.visible = false;
    this.snapCameraBehindPlayer();
    this.audio.playTramBell();
    this.showBanner(`${picked.name} • MAX ${Math.round(picked.maxSpeed * 3.6)} KM/H • [W/S] JAZDA • [E] WYJŚCIE`, '#5ee6ff', 2.8);
  }

  private selectTransitRoute(lineId: string) {
    if (this.playerCar) {
      this.playerCar.isPlayer = false;
      this.playerCar.isParked = true;
      this.playerCar = null;
    }
    if (this.playerHeli) {
      this.playerHeli.piloted = false;
      this.playerHeli = null;
    }
    if (this.transit?.getActiveVehicle()) {
      this.transit.exit();
    }
    const picked = this.transit?.boardByRoute(lineId);
    if (!picked) {
      this.showBanner(`LINIA ${lineId} NIEDOSTĘPNA`, '#ff8080', 1.8);
      return;
    }
    this.playerFoot.group.visible = false;
    this.snapCameraBehindPlayer();
    this.audio.playTramBell();
    this.showBanner(
      `LINIA ${picked.lineId}: ${picked.name} • MAX ${Math.round(picked.maxSpeed * 3.6)} KM/H • [W/S] JAZDA • [E] WYJŚCIE`,
      '#ffca3a',
      3.0,
    );
  }

  private setCarRimStyle(style: RimStyle) {
    if (!this.playerCar || this.playerCar.rimStyle === style) return;
    const opt = RIM_STYLES.find((r) => r.id === style);
    if (!opt) return;
    const cost = this.getGaragePrice(opt.price);
    if (cost > 0 && this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA FELGI!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    applyVehicleRims(this.playerCar, style, this.playerCar.rimColor ?? 0xd0d7e2);
    this.audio.playPickup('repair');
    this.showBanner(`FELGI ZMIENIONE: ${opt.name}`, '#ffca3a', 1.8);
  }

  private setCarRimColor(hex: number) {
    if (!this.playerCar || this.playerCar.rimColor === hex) return;
    const opt = RIM_COLORS.find((c) => c.hex === hex);
    const cost = this.getGaragePrice(opt?.price ?? 180);
    if (this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA KOLOR FELG!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    applyVehicleRims(this.playerCar, this.playerCar.rimStyle ?? 'stock', hex);
    this.audio.playPickup('cash');
    this.showBanner(`KOLOR FELG: ${opt?.name ?? 'WŁASNY'}`, '#ffca3a', 1.6);
  }

  private setCarSpoiler(style: SpoilerStyle) {
    if (!this.playerCar || this.playerCar.spoilerStyle === style) return;
    const opt = SPOILER_STYLES.find((s) => s.id === style);
    if (!opt) return;
    const cost = this.getGaragePrice(opt.price);
    if (cost > 0 && this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA SPOJLER!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    applyVehicleSpoiler(this.playerCar, style);
    this.audio.playPickup('repair');
    this.showBanner(`AERODYNAMIKA: ${opt.name}`, '#3ec6ff', 1.8);
  }

  private setCarNeon(hex: number | null) {
    if (!this.playerCar || this.playerCar.neonColor === hex) return;
    const opt = NEON_COLORS.find((n) => n.hex === hex);
    const baseCost = hex === null ? 0 : opt?.price ?? 380;
    const cost = this.getGaragePrice(baseCost);
    if (cost > 0 && this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA NEON!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    applyVehicleUnderglow(this.playerCar, hex);
    this.audio.playPickup('cash');
    this.showBanner(hex === null ? 'NEON PODWOZIA: WYŁĄCZONY' : `NEON PODWOZIA: ${opt?.name ?? 'WŁASNY RGB'}`, '#ff5ec4', 1.8);
  }

  private setCarNeonMode(mode: NeonMode) {
    if (!this.playerCar) return;
    this.playerCar.neonMode = mode;
    if (this.playerCar.neonColor === null) {
      applyVehicleUnderglow(this.playerCar, 0x26e6ff);
    }
    this.audio.playPickup('cash');
    const lbl = mode === 'pulse' ? 'PULS' : mode === 'strobe' ? 'STROBOSKOP' : 'STAŁY';
    this.showBanner(`TRYB NEONU: ${lbl}`, '#ff5ec4', 1.5);
  }

  private setCarNeonLayout(layout: UnderglowKitLayout) {
    if (!this.playerCar) return;
    if (this.playerCar.neonColor === null) {
      applyVehicleUnderglow(this.playerCar, 0x26e6ff);
    }
    applyVehicleUnderglowLayout(this.playerCar, layout);
    this.audio.playPickup('cash');
    const opt = UNDERGLOW_LAYOUTS.find((l) => l.id === layout);
    this.showBanner(`ZESTAW NEONÓW: ${opt?.label ?? layout.toUpperCase()}`, '#ff5ec4', 1.5);
  }

  private triggerGarageDynoRev() {
    if (!this.playerCar) return;
    const c = this.playerCar;
    this.dynoRevTimer = 1.15;
    c.pitch = -0.045 - c.engineLevel * 0.012;
    this.audio.playTurboBlowOff(0.65 + c.turboLevel * 0.18);
    // Exhaust backfire nitro flames & sparks right behind the tailpipes!
    const backX = c.pos.x - Math.sin(c.yaw) * (c.config.length * 0.54);
    const backZ = c.pos.z - Math.cos(c.yaw) * (c.config.length * 0.54);
    const flameHex =
      c.nitroFlameColor === -1
        ? 0xff5ec4
        : c.nitroFlameColor ?? 0x38d8ff;
    this.spawnSparks(backX, c.pos.y + 0.36, backZ, 12);
    this.spawnSmoke(backX, c.pos.y + 0.38, backZ, flameHex, 0.85);
    const stats = this.getCarGarageStats(c);
    this.showBanner(
      `HAMOWNIA • ${stats?.horsepower ?? 380} KM • 0-100: ${(stats?.zeroToHundred ?? 4.8).toFixed(1)}s • V-MAX ${stats?.topSpeedKmh ?? 220} KM/H`,
      '#5ee68a',
      2.2,
    );
  }

  private navigateToNearestGarage() {
    const p = this.getPlayerPos();
    let best = GARAGE_LOCATIONS[0];
    let bestD = Infinity;
    for (const g of GARAGE_LOCATIONS) {
      const d = Math.hypot(g.x - p.x, g.z - p.z);
      if (d < bestD) {
        bestD = d;
        best = g;
      }
    }
    this.waypoint = { x: best.x, z: best.z };
    this.audio.playPickup('cash');
    this.showBanner(`GPS USTAWIONY: ${best.name} (${Math.round(bestD)}m • RABAT -${best.discountPct}%)`, '#ffad42', 2.4);
  }

  private setCarNitroFlame(hex: number) {
    if (!this.playerCar || this.playerCar.nitroFlameColor === hex) return;
    const opt = NITRO_FLAME_COLORS.find((n) => n.hex === hex);
    const cost = this.getGaragePrice(opt?.price ?? 0);
    if (cost > 0 && this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA PŁOMIENIE NITRO!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    this.playerCar.nitroFlameColor = hex;
    this.audio.playPickup('cash');
    this.showBanner(`PŁOMIENIE NITRO: ${opt?.name ?? 'WŁASNE'}`, '#38d8ff', 1.8);
  }

  private applyChassisDeformation(v: VehicleEntity, impactWorldX: number, impactWorldZ: number, severity: number) {
    if (!v.bodyPivot || severity < 0.2) return;
    const prevDeform = this.chassisDeformTotal.get(v) ?? 0;
    if (prevDeform >= 1.35) return;
    const s = Math.min(0.65, severity * 0.55);
    this.chassisDeformTotal.set(v, prevDeform + s);

    // Transform impact point into vehicle local space
    const dx = impactWorldX - v.pos.x;
    const dz = impactWorldZ - v.pos.z;
    const cosY = Math.cos(-v.yaw);
    const sinY = Math.sin(-v.yaw);
    const localImpX = dx * cosY - dz * sinY;
    const localImpZ = dx * sinY + dz * cosY;
    const halfW = v.config.width * 0.55;
    const halfL = v.config.length * 0.55;
    const clampedImpX = THREE.MathUtils.clamp(localImpX, -halfW, halfW);
    const clampedImpZ = THREE.MathUtils.clamp(localImpZ, -halfL, halfL);
    const impactRadius = Math.max(1.5, Math.min(3.2, v.config.width * 0.95));

    const invCenterLen = 1 / Math.max(0.2, Math.hypot(clampedImpX, clampedImpZ));
    const pushDirX = -clampedImpX * invCenterLen;
    const pushDirZ = -clampedImpZ * invCenterLen;

    v.bodyPivot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      // Never deform interior passengers, seats, grab poles, or seated drivers!
      let anc: THREE.Object3D | null = obj;
      while (anc && anc !== v.bodyPivot) {
        if (anc.userData?.noDeform) return;
        anc = anc.parent;
      }
      const geo = obj.geometry;
      if (!(geo instanceof THREE.BufferGeometry)) return;
      const posAttr = geo.attributes.position as THREE.BufferAttribute | undefined;
      if (!posAttr || posAttr.count < 8) return;
      // Skip transparent glass, neon lights & tiny trim parts
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (mat && mat.transparent && mat.opacity < 0.85) return;
      if (v.brakeLights.includes(obj)) return;

      if (!this.originalBodyVerts.has(geo)) {
        this.originalBodyVerts.set(geo, new Float32Array(posAttr.array));
      }
      const ox = obj.position.x;
      const oz = obj.position.z;
      const arr = posAttr.array as Float32Array;
      let modified = false;
      for (let i = 0; i < arr.length; i += 3) {
        const vx = arr[i] + ox;
        const vy = arr[i + 1];
        const vz = arr[i + 2] + oz;
        if (vy < 0.12) continue;
        const d = Math.hypot(vx - clampedImpX, vz - clampedImpZ);
        if (d < impactRadius) {
          const falloff = (1 - d / impactRadius);
          const dent = falloff * falloff * s * 0.42;
          arr[i] += pushDirX * dent + (Math.sin(vz * 7.3 + i) * 0.04 * s * falloff);
          arr[i + 2] += pushDirZ * dent + (Math.cos(vx * 7.1 + i) * 0.04 * s * falloff);
          // Realistic subtle hood/fender buckling upward on heavy crunches
          if (vy > 0.35 && vy < 1.35) {
            arr[i + 1] += falloff * s * 0.075;
          }
          modified = true;
        }
      }
      if (modified) {
        posAttr.needsUpdate = true;
        geo.computeVertexNormals();
      }
    });

    // Subtle permanent frame crunch compression for dramatic heavy-wreck silhouettes
    const frontHit = Math.abs(clampedImpZ) > Math.abs(clampedImpX);
    if (frontHit) {
      v.bodyPivot.scale.z = Math.max(0.88, v.bodyPivot.scale.z - s * 0.032);
    } else {
      v.bodyPivot.scale.x = Math.max(0.90, v.bodyPivot.scale.x - s * 0.025);
    }
  }

  private resetChassisDeformation(v: VehicleEntity) {
    this.chassisDeformTotal.delete(v);
    if (!v.bodyPivot) return;
    v.bodyPivot.scale.set(1, 1, 1);
    v.bodyPivot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const geo = obj.geometry;
      if (!(geo instanceof THREE.BufferGeometry)) return;
      const orig = this.originalBodyVerts.get(geo);
      if (!orig) return;
      const posAttr = geo.attributes.position as THREE.BufferAttribute | undefined;
      if (!posAttr) return;
      (posAttr.array as Float32Array).set(orig);
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
    });
  }

  private upgradeCurrentEngine() {
    if (!this.playerCar || this.playerCar.engineLevel >= 4) return;
    const nextLv = this.playerCar.engineLevel + 1;
    const cost = this.getGaragePrice(ENGINE_PRICES[nextLv]);
    if (this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA SILNIK!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    this.playerCar.engineLevel = nextLv;
    this.audio.playPickup('repair');
    this.triggerGarageDynoRev();
    this.showBanner(`SILNIK -> POZ.${nextLv}: ${ENGINE_STAGE_NAMES[nextLv]}!`, '#5ee68a', 2.2);
  }

  private upgradeCurrentTurbo() {
    if (!this.playerCar || this.playerCar.turboLevel >= 3) return;
    const nextLv = this.playerCar.turboLevel + 1;
    const cost = this.getGaragePrice(TURBO_PRICES[nextLv]);
    if (this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA TURBO!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    this.playerCar.turboLevel = nextLv;
    this.nitro = 100;
    this.audio.playPickup('repair');
    this.triggerGarageDynoRev();
    this.showBanner(`TURBO -> POZ.${nextLv}: ${TURBO_STAGE_NAMES[nextLv]}!`, '#3ec6ff', 2.2);
  }

  private upgradeCurrentNitro() {
    if (!this.playerCar || (this.playerCar.nitroLevel ?? 0) >= 3) return;
    const nextLv = (this.playerCar.nitroLevel ?? 0) + 1;
    const cost = this.getGaragePrice(NITRO_PRICES[nextLv]);
    if (this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA DOŁADOWANIE NITRO!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    this.playerCar.nitroLevel = nextLv;
    this.nitro = 100;
    this.audio.playPickup('repair');
    this.triggerGarageDynoRev();
    this.showBanner(`NITRO -> POZ.${nextLv}: ${NITRO_STAGE_NAMES[nextLv]}!`, '#ff5ec4', 2.2);
  }

  private getCarGarageStats(car: VehicleEntity | null): HudSnapshot['garageStats'] {
    if (!car) return { speed: 0, accel: 0, grip: 0, nitro: 0, horsepower: 0, zeroToHundred: 0, topSpeedKmh: 0 };
    const engMult = 1 + car.engineLevel * 0.16 + car.turboLevel * 0.04;
    const spoilerBonus = SPOILER_STYLES.find((s) => s.id === car.spoilerStyle)?.gripBonus ?? 0;
    const topMs = car.config.maxSpeed * engMult;
    const accVal = car.config.accel * engMult;
    const speed = Math.round(THREE.MathUtils.clamp((topMs / 72) * 100, 18, 100));
    const accel = Math.round(THREE.MathUtils.clamp((accVal / 55) * 100, 16, 100));
    const grip = Math.round(THREE.MathUtils.clamp(((car.config.grip * (1 + spoilerBonus)) / 12.5) * 100, 20, 100));
    const nitro = Math.round(THREE.MathUtils.clamp(22 + car.turboLevel * 12 + (car.nitroLevel ?? 0) * 14, 22, 100));
    const baseHp = car.config.kind === 'sports' ? 480 : car.config.kind === 'muscle' ? 420 : car.config.kind === 'motorcycle' ? 210 : car.config.kind === 'bus' ? 360 : 280;
    const horsepower = Math.round(baseHp * (1 + car.engineLevel * 0.22 + car.turboLevel * 0.15 + (car.nitroLevel ?? 0) * 0.08));
    const zeroToHundred = Number(THREE.MathUtils.clamp(27.8 / Math.max(8, accVal * 0.28), 1.9, 9.8).toFixed(1));
    const topSpeedKmh = Math.round(topMs * 3.6);
    return { speed, accel, grip, nitro, horsepower, zeroToHundred, topSpeedKmh };
  }

  private repairCurrentCar() {
    if (!this.playerCar) return;
    const cost = this.getGaragePrice(REPAIR_PRICE);
    if (this.cash < cost) {
      this.showBanner('ZA MAŁO GOTÓWKI NA NAPRAWĘ!', '#ff6b6b', 1.8);
      return;
    }
    this.cash -= cost;
    this.playerCar.health = this.playerCar.maxHealth;
    this.playerCar.blownTires = [false, false, false, false];
    this.playerCar.engineStallTimer = 0;
    this.tirePunctureTimer = 0;
    if (this.playerCar.wheelMounts) {
      for (const wm of this.playerCar.wheelMounts) wm.pivot.scale.set(1, 1, 1);
    }
    for (const w of this.playerCar.wheels) w.scale.set(1, 1, 1);
    this.resetChassisDeformation(this.playerCar);
    this.audio.playPickup('repair');
    this.showBanner('POJAZD NAPRAWIONY W 100% — KAROSERIA I OPONY JAK NOWE!', '#5ee68a', 2.0);
  }

  private spawnSavedCar(id: string) {
    const saved = this.garage.getAll().find((x) => x.id === id);
    if (!saved) return;
    const pPos = this.getPlayerPos();
    const spawnYaw = this.playerCar ? this.playerCar.yaw : this.playerFootYaw;
    if (this.playerCar) {
      this.playerCar.isPlayer = false;
      this.playerCar.isParked = true;
    }
    const car = this.createVehicle(
      saved.kind,
      pPos.x,
      pPos.z,
      spawnYaw,
      false,
      true,
      saved.bodyColor,
      saved.paintFinish ?? 'metallic',
      saved.pearlColor,
      saved.rimStyle ?? 'stock',
      saved.rimColor ?? 0xd0d7e2,
      saved.spoilerStyle,
      saved.neonColor,
    );
    car.engineLevel = saved.engineLevel;
    car.turboLevel = saved.turboLevel;
    car.nitroLevel = saved.nitroLevel ?? 0;
    car.neonMode = saved.neonMode ?? 'steady';
    applyVehicleUnderglowLayout(car, saved.neonLayout ?? 'full');
    car.nitroFlameColor = saved.nitroFlameColor ?? 0x38d8ff;
    this.playerCar = car;
    this.lastDrivenCar = car;
    this.playerFoot.group.visible = false;
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    this.radio.onVehicleEnter({ isOpenCockpit: isTwoWheelerKind(car.config.kind) });
    this.audio.playCarDoor();
    this.showBanner(`WYJECHANO Z GARAŻU: ${saved.name}`, '#ffad42', 2.2);
  }

  private buyProperty(id: string) {
    const def = this.properties.getById(id);
    if (!def || this.properties.isOwned(id)) return;
    if (this.cash < def.price) {
      this.showBanner(`ZA MAŁO GOTÓWKI ($${def.price.toLocaleString('pl-PL')})!`, '#ff6b6b', 2.0);
      return;
    }
    this.cash -= def.price;
    this.properties.buy(id);
    this.score += 500;
    this.audio.playPickup('heist');
    const kindWord = def.category === 'garage' ? 'GARAŻ' : def.category === 'business' ? 'BIZNES' : 'KRYJÓWKĘ';
    const daily = this.properties.getEffectiveDailyIncome(id);
    this.showBanner(`KUPIONO ${kindWord}: ${def.name} (+$${daily}/dzień)!`, '#5ee68a', 3.2);
  }

  private upgradeProperty(id: string) {
    const def = this.properties.getById(id);
    const cost = this.properties.getUpgradeCost(id);
    if (!def || cost === null) return;
    if (this.cash < cost) {
      this.showBanner(`ZA MAŁO GOTÓWKI NA ULEPSZENIE ($${cost.toLocaleString('pl-PL')})!`, '#ff6b6b', 2.0);
      return;
    }
    this.cash -= cost;
    const res = this.properties.upgrade(id);
    if (!res) return;
    this.score += 350;
    this.audio.playPickup('heist');
    const nextDaily = this.properties.getEffectiveDailyIncome(id);
    this.showBanner(
      `${def.name}: POZIOM ${res.newLevel}/3 (+$${nextDaily.toLocaleString('pl-PL')}/dzień)!`,
      '#26e6ff',
      2.8,
    );
  }

  private collectPropertyIncome(id: string) {
    const amt = this.properties.collect(id);
    if (amt <= 0) return;
    this.cash += amt;
    this.score += Math.floor(amt / 5);
    this.audio.playPickup('cash');
    this.showBanner(`ODEBRANO DOCHÓD: +$${amt.toLocaleString('pl-PL')}`, '#5ee68a', 2.2);
  }

  private collectAllPropertyIncome() {
    const total = this.properties.collectAll();
    if (total <= 0) return;
    this.cash += total;
    this.score += Math.floor(total / 5);
    this.audio.playPickup('cash');
    this.showBanner(`ODEBRANO ZE WSZYSTKICH SEJFÓW: +$${total.toLocaleString('pl-PL')}`, '#5ee68a', 2.6);
  }

  private saveGameAtSafehouse(explicitPropId?: string) {
    const list = this.properties.getList().filter((p) => p.owned);
    if (list.length === 0) {
      this.showBanner('NAJPIERW KUP KRYJÓWKĘ LUB NIERUCHOMOŚĆ, ABY ZAPISAĆ GRĘ!', '#ff8c8c', 2.4);
      return;
    }
    const chosen =
      (explicitPropId && list.find((p) => p.id === explicitPropId)) ||
      list.find((p) => p.category === 'safehouse') ||
      list[0];
    const pPos = this.getPlayerPos();
    const yaw = this.playerCar ? this.playerCar.yaw : this.playerFootYaw;
    this.health = this.maxHealth;
    this.armor = 100;
    this.wantedLevel = 0;
    this.evadeTimer = 0;
    this.bustProgress = 0;
    this.crimeHeat = 0;
    this.wantedLastCrime = '';
    this.wantedSpottedNow = false;
    this.tirePunctureTimer = 0;
    this.hasLastSpotted = false;
    this.roadblocks.clearAll();
    const saveObj: SavedGameState = {
      safehouseId: chosen.id,
      safehouseName: chosen.name,
      cash: Math.floor(this.cash),
      health: this.maxHealth,
      armor: 100,
      score: this.score,
      heistsDone: this.heistsDone,
      x: pPos.x,
      z: pPos.z,
      yaw,
      savedAt: Date.now(),
    };
    this.properties.saveGame(saveObj);
    this.cachedSave = saveObj;
    this.audio.playPickup('repair');
    this.showBanner('GRA ZAPISANA W KRYJÓWCE • ZDROWIE 100% • POŚCIG WYCZYSCZONY', '#4cb5ff', 3.0);
  }

  private loadGameFromSafehouse() {
    const saved = this.properties.loadSavedGame();
    this.cachedSave = saved;
    if (!saved) {
      this.showBanner('BRAK ZAPISANEGO STANU GRY', '#ff8c8c', 1.8);
      return;
    }
    this.cash = saved.cash;
    this.health = saved.health || this.maxHealth;
    this.armor = saved.armor ?? 100;
    this.score = saved.score ?? 0;
    this.heistsDone = saved.heistsDone ?? 0;
    this.wantedLevel = 0;
    this.evadeTimer = 0;
    this.bustProgress = 0;
    this.crimeHeat = 0;
    this.wantedLastCrime = '';
    this.wantedSpottedNow = false;
    this.tirePunctureTimer = 0;
    this.hasLastSpotted = false;
    this.mode = 'playing';
    this.roadblocks.clearAll();
    if (this.playerCar) {
      this.playerCar.pos.set(saved.x, 0, saved.z);
      this.playerCar.yaw = saved.yaw;
      this.playerCar.vx = 0;
      this.playerCar.vz = 0;
      this.playerCar.speed = 0;
      this.playerCar.health = this.playerCar.maxHealth;
    } else {
      const gy = isOnSidewalk(saved.x, saved.z) ? 0.24 : 0;
      this.playerFootPos.set(saved.x, gy, saved.z);
      this.playerFootYaw = saved.yaw;
      this.playerFoot.group.position.copy(this.playerFootPos);
      this.playerFoot.group.rotation.y = saved.yaw;
    }
    this.snapCameraBehindPlayer();
    this.audio.playPickup('heist');
    this.showBanner(`WCZYTANO ZAPIS (${saved.safehouseName})!`, '#5ee68a', 2.6);
  }

  private handleNearbyPropertyAction() {
    if (this.mode !== 'playing') return;
    const pPos = this.getPlayerPos();
    const near = this.properties.getNearest(pPos.x, pPos.z, 7.2);
    if (!near) {
      this.hud?.togglePropertiesDrawer();
      return;
    }
    if (!this.properties.isOwned(near.id)) {
      this.buyProperty(near.id);
      return;
    }
    const item = this.properties.getList().find((p) => p.id === near.id);
    if (item && item.pendingIncome > 0) {
      this.collectPropertyIncome(near.id);
      return;
    }
    if (near.category === 'garage' && this.playerCar) {
      this.playerCar.health = this.playerCar.maxHealth;
      this.tirePunctureTimer = 0;
      this.saveCurrentCarToGarage();
      return;
    }
    this.saveGameAtSafehouse(near.id);
  }

  private ensureWalkingRadioAudible(isOff: boolean) {
    const inAnyVehicle = !!(this.playerCar || this.playerHeli || this.transit?.getActiveVehicle());
    if (!inAnyVehicle && !isOff && !this.radio.isPortable()) {
      this.radio.setPortable(true);
    }
  }

  private selectRadioStation(index: number) {
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    const state = this.radio.setStation(index, true);
    this.ensureWalkingRadioAudible(state.isOff);
    const label = state.isOff
      ? 'RADIO WYŁĄCZONE'
      : `♫ ${state.stationFrequency} ${state.stationName} — ${state.trackTitle}`;
    this.showBanner(label, state.stationColor, 2.2);
  }

  private selectRadioTrack(stationIdx: number, trackIdx: number) {
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    const state = this.radio.setTrack(stationIdx, trackIdx);
    this.ensureWalkingRadioAudible(state.isOff);
    const label = state.isOff
      ? 'RADIO WYŁĄCZONE'
      : `▶ ${state.trackTitle} — ${state.trackArtist} (${state.stationName})`;
    this.showBanner(label, state.stationColor, 2.2);
  }

  private triggerRadioDj(stationIdx?: number) {
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    const state = this.radio.triggerDjSnippet(stationIdx);
    if (!state.isOff) {
      this.showBanner(`🎙 ${state.djName}: ${state.djLine}`, state.stationColor, 3.2);
    }
  }

  private tuneRadioMhz(mhz: number, snapNearest = false) {
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    const state = this.radio.tuneFrequency(mhz, snapNearest);
    if (snapNearest && state.signalStrength > 0.95 && !state.isOff) {
      this.ensureWalkingRadioAudible(state.isOff);
      this.showBanner(`♫ ${state.stationFrequency} ${state.stationName} — ${state.trackTitle}`, state.stationColor, 1.8);
    }
  }

  private scanRadio(dir: 1 | -1) {
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    const state = this.radio.scanStation(dir);
    this.ensureWalkingRadioAudible(state.isOff);
    if (!state.isOff) {
      this.showBanner(`♫ ${state.stationFrequency} ${state.stationName} — ${state.trackTitle}`, state.stationColor, 2.0);
    }
  }

  private tuneRadioGenre(group: 'FEATURED' | 'SYNTHWAVE' | 'HIP-HOP' | 'TRAP' | 'LATIN') {
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    const state = this.radio.tuneToGenre(group);
    this.ensureWalkingRadioAudible(state.isOff);
    this.showBanner(
      `♫ ${state.stationGenre}: ${state.stationName} (${state.stationFrequency}) — ${state.trackTitle} [${state.trackNumber}/${state.trackCount}]`,
      state.stationColor,
      2.3,
    );
  }

  private switchRadio(action: 'prev' | 'next' | 'track' | 'prevTrack') {
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    const state =
      action === 'prev'
        ? this.radio.prevStation()
        : action === 'track'
          ? this.radio.nextTrack()
          : action === 'prevTrack'
            ? this.radio.prevTrack()
            : this.radio.nextStation();
    this.ensureWalkingRadioAudible(state.isOff);
    const label = state.isOff
      ? 'RADIO WYŁĄCZONE'
      : action === 'track' || action === 'prevTrack'
        ? `⏭ ${state.stationName}: ${state.trackTitle} — ${state.trackArtist} (${state.trackNumber}/${state.trackCount})`
        : `♫ ${state.stationName} (${state.stationGenre}) — ${state.trackTitle}`;
    this.showBanner(label, state.stationColor, 2.1);
  }

  private equipWeapon(wid: WeaponId) {
    if (this.playerCar && !WEAPON_PRESETS[wid].driveBy) {
      this.showBanner('DRIVE-BY: PISTOLET [4] • SMG [5] • GRANAT [9]', '#ff9f43', 1.7);
      return;
    }
    if (this.currentWeapon === wid) return;
    this.previousWeapon = this.currentWeapon;
    this.currentWeapon = wid;
    if (WEAPON_PRESETS[wid].driveBy && (wid === 'pistol' || wid === 'smg' || wid === 'grenade')) {
      this.lastDriveByWeapon = wid;
    }
    if (!this.playerCar) {
      this.lastOnFootWeapon = wid;
    }
    this.reloading = false;
    this.reloadTimer = 0;
    this.shotSpreadBloom = 0;
    this.muzzleFlash.visible = false;
    this.muzzleLight.intensity = 0;
    this.syncWeaponMeshes();
    this.audio.playWeaponEquip(wid);
    const label = WEAPON_PRESETS[wid].kind === 'melee'
      ? `BROŃ BIAŁA: ${WEAPON_PRESETS[wid].name}`
      : WEAPON_PRESETS[wid].kind === 'explosive'
        ? `WYBUCHOWE: ${WEAPON_PRESETS[wid].name} (${this.weaponAmmo[wid]})`
        : `BROŃ: ${WEAPON_PRESETS[wid].name} (${this.weaponAmmo[wid]}/${this.getEffectiveMagSize(wid)})`;
    this.showBanner(
      label,
      WEAPON_PRESETS[wid].kind === 'melee' ? '#6ff5ff' : WEAPON_PRESETS[wid].kind === 'explosive' ? '#ff6b35' : '#ffca3a',
      1.35,
    );
  }

  private quickSwapWeapon() {
    if (this.mode !== 'playing') return;
    const candidate =
      this.previousWeapon && this.previousWeapon !== this.currentWeapon
        ? this.previousWeapon
        : this.currentWeapon === 'pistol'
          ? 'smg'
          : 'pistol';
    if (this.playerCar && !WEAPON_PRESETS[candidate].driveBy) {
      this.equipWeapon(this.currentWeapon === 'smg' ? 'pistol' : 'smg');
      return;
    }
    this.equipWeapon(candidate);
  }

  private quickCycleWeapon(dir: 1 | -1) {
    if (this.mode !== 'playing') return;
    const cycleOrder: WeaponId[] = this.playerCar
      ? ['pistol', 'smg', 'grenade']
      : ['pistol', 'smg', 'shotgun', 'rifle', 'grenade', 'rpg', 'katana', 'bat', 'unarmed'];
    const idx = Math.max(0, cycleOrder.indexOf(this.currentWeapon));
    const next = cycleOrder[(idx + dir + cycleOrder.length) % cycleOrder.length];
    this.equipWeapon(next);
  }

  private syncWeaponMeshes() {
    const insideClosedCar = !!this.playerCar && !isTwoWheelerKind(this.playerCar.config.kind);
    const showWeapons = this.mode !== 'select' && !insideClosedCar;
    for (const [id, mesh] of Object.entries(this.weaponMeshes)) {
      if (mesh) {
        mesh.visible = showWeapons && this.currentWeapon === id;
      }
    }
  }

  private getEffectiveMagSize(wid: WeaponId): number {
    const base = this.ammuNation ? this.ammuNation.getMagSize(wid, WEAPON_PRESETS[wid].magSize) : WEAPON_PRESETS[wid].magSize;
    const perkMult = this.gangs ? this.gangs.getActivePerks().magSizeMult : 1.0;
    return Math.round(base * perkMult);
  }

  private buyWeaponAttachment(id: AttachmentId) {
    const def = WEAPON_ATTACHMENTS.find((a) => a.id === id);
    if (!def || this.ammuNation.has(id)) return;
    if (this.cash < def.price) {
      this.showBanner(`POTRZEBUJESZ $${def.price} NA ${def.name}`, '#ff5c5c', 1.8);
      return;
    }
    this.cash -= def.price;
    this.ammuNation.purchase(id);
    if (id === 'ext_mag') {
      const firearms: WeaponId[] = ['pistol', 'smg', 'shotgun', 'rifle', 'rpg', 'grenade'];
      for (const fw of firearms) {
        this.weaponAmmo[fw] = this.getEffectiveMagSize(fw);
      }
    }
    this.audio.playPickup('cash');
    this.showBanner(`ZAMONTOWANO: ${def.name} (${def.statLabel})`, def.accent, 2.6);
  }

  private buyAmmuAmmo() {
    if (this.cash < AMMO_REFILL_PRICE) {
      this.showBanner(`POTRZEBUJESZ $${AMMO_REFILL_PRICE} NA AMUNICJĘ`, '#ff5c5c', 1.6);
      return;
    }
    this.cash -= AMMO_REFILL_PRICE;
    const firearms: WeaponId[] = ['pistol', 'smg', 'shotgun', 'rifle', 'rpg', 'grenade'];
    for (const fw of firearms) {
      this.weaponAmmo[fw] = this.getEffectiveMagSize(fw);
    }
    this.reloading = false;
    this.audio.playReload();
    this.showBanner('AMUNICJA UZUPEŁNIONA DO MAKSIMUM', '#ffbe3b', 1.8);
  }

  private buyAmmuArmor() {
    if (this.cash < ARMOR_VEST_PRICE) {
      this.showBanner(`POTRZEBUJESZ $${ARMOR_VEST_PRICE} NA KAMIZELKĘ`, '#ff5c5c', 1.6);
      return;
    }
    this.cash -= ARMOR_VEST_PRICE;
    this.armor = 100;
    this.audio.playPickup('armor');
    this.showBanner('PANCERZ 100%', '#38bdf8', 1.8);
  }

  private spawnHeadshotExplosion(x: number, y: number, z: number) {
    this.headshotFlashTimer = 0.28;
    this.audio.playExplosion();
    this.driftParticles?.spawnSparks(x, y, z, 24, 0, 3.6, 0, 12.0, 0xffe873, 0xff283b);
    this.driftParticles?.spawnSmoke(x, y, z, 0xff3b4a, 0.95, 0, 0.8, 0, true, 0.34, 0.88);
    this.driftParticles?.spawnSmoke(x, y + 0.15, z, 0xffae2b, 0.72, 0, 1.4, 0, true, 0.42, 0.75);
  }

  private triggerKillCam(pos: THREE.Vector3, isHeadshot: boolean) {
    if (this.killCamCooldown > 0) return;
    this.killCamTimer = isHeadshot ? 1.35 : 0.95;
    this.killCamCooldown = 2.8;
    this.killCamTarget.copy(pos);
    this.killCamLabel = isHeadshot ? 'KAMERA ZABÓJSTWA • STRZAŁ W GŁOWĘ!' : 'KAMERA ZABÓJSTWA • ELIMINACJA';
  }

  private startReload() {
    const cfg = WEAPON_PRESETS[this.currentWeapon];
    if (cfg.kind === 'melee' || this.reloading) return;
    if (this.weaponAmmo[this.currentWeapon] >= this.getEffectiveMagSize(this.currentWeapon)) return;
    this.reloading = true;
    const perkReloadMult = this.gangs ? this.gangs.getActivePerks().reloadMult : 1.0;
    this.reloadTimer = cfg.reloadTime * (this.ammuNation ? this.ammuNation.getReloadMultiplier() : 1.0) * perkReloadMult;
    this.audio.playReload();
  }

  private spawnShellCasing(pos: THREE.Vector3, yaw: number) {
    if (this.shellCasings.length > 36) {
      const old = this.shellCasings.shift();
      if (old) {
        this.remove(old.mesh);
        old.mesh.geometry.dispose();
        (old.mesh.material as THREE.Material).dispose();
      }
    }
    const isShotgunShell = this.currentWeapon === 'shotgun';
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isShotgunShell ? 0.016 : 0.009, isShotgunShell ? 0.016 : 0.009, isShotgunShell ? 0.068 : 0.036, 7),
      new THREE.MeshStandardMaterial({
        color: isShotgunShell ? 0xc92626 : 0xe3b948,
        roughness: 0.25,
        metalness: isShotgunShell ? 0.35 : 0.92,
      }),
    );
    mesh.position.copy(pos);
    this.add(mesh);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const sideSpd = 2.4 + Math.random() * 1.8;
    this.shellCasings.push({
      mesh,
      vx: -rx * sideSpd + (Math.random() - 0.5) * 0.8,
      vy: 2.3 + Math.random() * 1.3,
      vz: -rz * sideSpd + (Math.random() - 0.5) * 0.8,
      rx: (Math.random() - 0.5) * 26,
      ry: (Math.random() - 0.5) * 26,
      age: 0,
    });
  }

  private performMeleeAttack(cfg: typeof WEAPON_PRESETS[WeaponId]) {
    if (this.playerCar || this.playerHeli) return;
    const meleeId: 'unarmed' | 'bat' | 'katana' =
      this.currentWeapon === 'bat' || this.currentWeapon === 'katana' ? this.currentWeapon : 'unarmed';
    this.fireCooldown = 1 / cfg.fireRate;
    this.meleeSwingTimer = 0.26;
    this.audio.playMeleeSwing(meleeId);

    const pPos = this.getPlayerPos();
    const cam = xb.core?.camera;
    const lookDir = new THREE.Vector3(Math.sin(this.playerFootYaw), 0, Math.cos(this.playerFootYaw));
    if (this.hasLockedTarget && (this.aimHeld || this.lockOnManual)) {
      lookDir.copy(this.lockedTargetPos).sub(pPos).setY(0).normalize();
    } else if (cam) {
      cam.getWorldDirection(lookDir);
      lookDir.y = 0;
      if (lookDir.lengthSq() > 0.001) lookDir.normalize();
    }
    this.playerFootYaw = Math.atan2(lookDir.x, lookDir.z);
    this.playerFoot.group.rotation.y = this.playerFootYaw;

    // Position sweeping visual slash arc in front of player
    this.meleeSlashArc.position.set(
      pPos.x + lookDir.x * 0.72,
      pPos.y + 1.24,
      pPos.z + lookDir.z * 0.72,
    );
    this.meleeSlashArc.rotation.set(Math.PI * 0.5 + (Math.random() - 0.5) * 0.35, 0, -this.playerFootYaw + Math.PI);
    this.meleeSlashArc.scale.setScalar(this.currentWeapon === 'katana' ? 1.25 : 0.92);
    this.meleeSlashArc.visible = true;
    (this.meleeSlashArc.material as THREE.MeshBasicMaterial).color.setHex(
      this.currentWeapon === 'katana' ? 0x8beeff : this.currentWeapon === 'bat' ? 0xffcb66 : 0xffffff,
    );
    (this.meleeSlashArc.material as THREE.MeshBasicMaterial).opacity = 0.85;

    let landed = false;
    let critical = false;
    const reach = cfg.range;

    // 1. Melee vs targets
    for (const t of this.targets) {
      if (!t.active) continue;
      const toT = _vecA.set(t.pos.x - pPos.x, 0, t.pos.z - pPos.z);
      const dist = toT.length();
      if (dist <= reach && (dist < 0.8 || toT.normalize().dot(lookDir) > 0.25)) {
        t.health -= cfg.damage;
        t.hitFlash = 0.16;
        landed = true;
        this.spawnSparks(t.pos.x, t.pos.y + 1.35, t.pos.z, 8);
        if (t.health <= 0) {
          t.active = false;
          t.mesh.visible = false;
          t.respawnTimer = 10;
          this.score += 150;
          this.cash += 100;
          this.showBanner('TARGET DESTROYED! +$100', '#ffca3a', 1.5);
        }
      }
    }

    // 2. Melee vs pedestrians
    for (const ped of this.pedestrians) {
      if (ped.knockedDown) continue;
      const toP = _vecA.set(ped.pos.x - pPos.x, 0, ped.pos.z - pPos.z);
      const dist = toP.length();
      if (dist <= reach && (dist < 0.8 || toP.normalize().dot(lookDir) > 0.25)) {
        const hitStr = this.currentWeapon === 'bat' ? 9.5 : this.currentWeapon === 'katana' ? 7.2 : 5.2;
        const mDirX = dist > 0.05 ? toP.x / dist : lookDir.x;
        const mDirZ = dist > 0.05 ? toP.z / dist : lookDir.z;
        this.triggerPedRagdoll(
          ped,
          mDirX * hitStr,
          this.currentWeapon === 'bat' ? 4.4 : 2.6,
          mDirZ * hitStr,
          this.currentWeapon === 'katana' ? 9.5 : 7.0,
          4.2,
        );
        landed = true;
        if (this.currentWeapon === 'katana') critical = true;
        this.spawnSparks(ped.pos.x, ped.pos.y + 1.1, ped.pos.z, 6);
        this.createPickup('cash', ped.pos.x + 0.8, ped.pos.z + 0.8, 35 + Math.floor(Math.random() * 45));
        if (this.crimeCooldown <= 0) {
          this.crimeCooldown = 2.0;
          this.raiseWantedLevel(1, 'ATAK NA PRZECHODNIA!');
        }
      }
    }

    // 3. Melee vs nearby vehicles
    for (const v of this.vehicles) {
      if (v === this.playerCar) continue;
      const toV = _vecA.set(v.pos.x - pPos.x, 0, v.pos.z - pPos.z);
      const dist = toV.length();
      if (dist <= reach + 1.3 && toV.normalize().dot(lookDir) > 0.15) {
        v.health -= cfg.damage * 0.75;
        landed = true;
        this.spawnSparks(v.pos.x - toV.x * 1.1, v.pos.y + 0.9, v.pos.z - toV.z * 1.1, 10);
        if (v.isPolice || this.crimeCooldown <= 0) {
          this.crimeCooldown = 2.0;
          this.raiseWantedLevel(v.isPolice ? 2 : 1, v.isPolice ? 'ATTACKED POLICE CRUISER!' : 'VEHICLE VANDALISM!');
        }
        if (v.health < 50 && v.health > 0) {
          this.spawnSmoke(v.pos.x, v.pos.y + 1.25, v.pos.z, 0x33363b, 0.85);
        }
        if (v.health <= 0) this.explodeVehicle(v);
      }
    }

    // 4. Sweeping arc ray probes vs rival gang fighters, SWAT units & mafia guards
    _vecA.set(pPos.x, pPos.y + 1.25, pPos.z);
    const sweepAngles = [0, -0.35, 0.35, -0.68, 0.68];
    const hsMult = this.currentWeapon === 'katana' ? 2.0 : 1.35;
    const dmgMult = this.gangs ? this.gangs.getActivePerks().damageMult : 1.0;
    for (const ang of sweepAngles) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      _vecB.set(lookDir.x * ca - lookDir.z * sa, 0.04, lookDir.x * sa + lookDir.z * ca).normalize();
      const gHit = this.gangs.hitTest(_vecA, _vecB, reach + 0.6, cfg.damage * dmgMult, this.gangCallbacks, hsMult);
      if (gHit.hit && gHit.hitPoint) {
        landed = true;
        if (gHit.killed) critical = true;
        if (this.wantedLevel > 0) this.shootoutTimer = 5.5;
        this.spawnSparks(gHit.hitPoint.x, gHit.hitPoint.y, gHit.hitPoint.z, 9);
        if (gHit.killed) this.triggerKillCam(gHit.hitPoint, false);
        break;
      }
      const hHit = this.bankHeist.hitTest(_vecA, _vecB, reach + 0.6, cfg.damage, this.heistCallbacks, hsMult);
      if (hHit.hit && hHit.hitPoint) {
        landed = true;
        if (hHit.killed) critical = true;
        if (this.wantedLevel > 0) this.shootoutTimer = 5.5;
        this.spawnSparks(hHit.hitPoint.x, hHit.hitPoint.y, hHit.hitPoint.z, 9);
        if (hHit.killed) this.triggerKillCam(hHit.hitPoint, false);
        break;
      }
      const sgHit = this.hitTestStoryGuards(_vecA, _vecB, reach + 0.6, cfg.damage, hsMult);
      if (sgHit.hit && sgHit.hitPoint) {
        landed = true;
        if (sgHit.killed) critical = true;
        this.spawnSparks(sgHit.hitPoint.x, sgHit.hitPoint.y, sgHit.hitPoint.z, 9);
        if (sgHit.killed) this.triggerKillCam(sgHit.hitPoint, false);
        break;
      }
    }

    if (landed) {
      this.hitMarkerTimer = 0.16;
      this.hitMarkerCritical = critical;
      this.fpRecoil = Math.min(1.0, this.fpRecoil + (meleeId === 'bat' ? 0.35 : 0.24));
      this.audio.playMeleeHit(meleeId);
      this.audio.playHitMarker(critical);
      this.cameraShake = Math.max(this.cameraShake, meleeId === 'bat' ? 0.16 : 0.11);
    }
    this.broadcastPanicEvent(pPos, 18, lookDir.x, lookDir.z, false);
  }

  private tryFireWeapon() {
    if (this.mode !== 'playing' || this.reloading || this.fireCooldown > 0) return;
    if (this.playerCar && !WEAPON_PRESETS[this.currentWeapon].driveBy) {
      this.equipWeapon(this.lastDriveByWeapon);
      if (!WEAPON_PRESETS[this.currentWeapon].driveBy) return;
    }
    const cfg = WEAPON_PRESETS[this.currentWeapon];
    if (cfg.kind === 'melee') {
      this.performMeleeAttack(cfg);
      return;
    }
    if (this.weaponAmmo[this.currentWeapon] <= 0) {
      this.audio.playWheelTick();
      this.startReload();
      return;
    }

    if (cfg.kind === 'explosive' && this.currentWeapon === 'grenade') {
      this.weaponAmmo.grenade -= 1;
      this.fireCooldown = 1 / cfg.fireRate;
      this.audio.playGrenadeThrow();
      this.fpRecoil = Math.min(1.0, this.fpRecoil + 0.45);
      this.cameraShake = Math.max(this.cameraShake, 0.08);
      if (this.wantedLevel > 0) this.shootoutTimer = 5.5;

      const pPos = this.getPlayerPos();
      const cam = xb.core?.camera;
      const baseDir = new THREE.Vector3(
        Math.sin(this.playerCar ? this.playerCar.yaw : this.playerFootYaw),
        0,
        Math.cos(this.playerCar ? this.playerCar.yaw : this.playerFootYaw),
      );
      if (cam) cam.getWorldDirection(baseDir);
      if ((this.aimHeld || this.lockOnManual) && this.hasLockedTarget && !this.playerHeli) {
        const originApprox = cam ? cam.position : pPos;
        baseDir.copy(this.lockedTargetPos).sub(originApprox).normalize();
      }
      const yawNow = this.playerCar ? this.playerCar.yaw : this.playerFootYaw;
      if (!this.playerCar) {
        this.playerFootYaw = Math.atan2(baseDir.x, baseDir.z);
        this.playerFoot.group.rotation.y = this.playerFootYaw;
        this.playerFoot.rightArm.rotation.x = -2.25;
      } else {
        const rightX = Math.cos(yawNow);
        const rightZ = -Math.sin(yawNow);
        const sideSign = baseDir.x * rightX + baseDir.z * rightZ >= 0 ? 1 : -1;
        this.driveBySide = sideSign >= 0 ? 'R' : 'L';
        this.driveByHoldTimer = 1.6;
        this.driveByRecoil = 0.85;
      }
      const isTwoWheelThrow = !!this.playerCar && isTwoWheelerKind(this.playerCar.config.kind);
      const throwSideDist = isTwoWheelThrow ? 0.56 : 1.28;
      const throwHeight = this.playerCar
        ? this.playerCar.pos.y + (this.playerCar.config.kind === 'escooter' ? 1.56 : 1.45)
        : pPos.y + 1.52;
      const throwOrigin = this.playerCar
        ? new THREE.Vector3(
            pPos.x + Math.cos(yawNow) * (this.driveBySide === 'R' ? throwSideDist : -throwSideDist),
            throwHeight,
            pPos.z - Math.sin(yawNow) * (this.driveBySide === 'R' ? throwSideDist : -throwSideDist),
          )
        : new THREE.Vector3(
            pPos.x + Math.sin(yawNow) * 0.55 + Math.cos(yawNow) * 0.2,
            throwHeight,
            pPos.z + Math.cos(yawNow) * 0.55 - Math.sin(yawNow) * 0.2,
          );
      this.throwGrenade(throwOrigin, baseDir);
      this.broadcastPanicEvent(pPos, 32, baseDir.x, baseDir.z, false);
      if (this.weaponAmmo.grenade <= 0) {
        this.startReload();
      }
      return;
    }

    const firearmId: 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'rpg' =
      this.currentWeapon === 'pistol' ||
      this.currentWeapon === 'smg' ||
      this.currentWeapon === 'shotgun' ||
      this.currentWeapon === 'rifle' ||
      this.currentWeapon === 'rpg'
        ? this.currentWeapon
        : 'pistol';
    this.weaponAmmo[this.currentWeapon] -= 1;
    this.fireCooldown = 1 / (cfg.fireRate * (this.ammuNation ? this.ammuNation.getFireRateMultiplier() : 1.0));
    const isSuppressed = !!this.ammuNation?.has('suppressor') && firearmId !== 'rpg' && firearmId !== 'shotgun';
    this.audio.playGunshot(firearmId, isSuppressed);
    this.shotSpreadBloom = Math.min(1.0, this.shotSpreadBloom + (this.currentWeapon === 'shotgun' ? 0.55 : this.currentWeapon === 'rpg' ? 0.45 : 0.24));
    this.fpRecoil = Math.min(
      1.0,
      this.fpRecoil + (firearmId === 'rpg' ? 0.95 : firearmId === 'shotgun' ? 0.65 : firearmId === 'rifle' ? 0.34 : 0.26),
    );
    this.cameraShake = Math.max(
      this.cameraShake,
      firearmId === 'rpg' ? 0.42 : firearmId === 'shotgun' ? 0.24 : firearmId === 'rifle' ? 0.1 : 0.08,
    );
    if (this.wantedLevel > 0) {
      this.shootoutTimer = 5.5;
    } else if (this.cameraMode === 'cinematic') {
      this.shootoutTimer = Math.max(this.shootoutTimer, 2.2);
    }

    const pPos = this.getPlayerPos();
    const cam = xb.core?.camera;
    const baseDir = new THREE.Vector3(
      Math.sin(this.playerCar ? this.playerCar.yaw : this.playerFootYaw),
      0,
      Math.cos(this.playerCar ? this.playerCar.yaw : this.playerFootYaw),
    );
    if (cam) {
      cam.getWorldDirection(baseDir);
    }

    // Precision target lock-on steering when holding RMB aim or active manual lock-on [X]
    const useTargetLock = (this.aimHeld || this.lockOnManual) && this.hasLockedTarget && !this.playerHeli;
    if (useTargetLock) {
      const originApprox = cam ? cam.position : pPos;
      baseDir.copy(this.lockedTargetPos).sub(originApprox).normalize();
    }

    // Face character toward aim direction & add recoil kick on foot
    const isFps = this.cameraMode === 'fps' && !this.playerCar && !this.playerHeli;
    if (!this.playerCar) {
      this.fireStanceTimer = 0.44;
      this.playerFootYaw = Math.atan2(baseDir.x, baseDir.z);
      this.playerFoot.group.rotation.y = this.playerFootYaw;
      this.playerFoot.rightArm.rotation.x = this.currentWeapon === 'shotgun' || this.currentWeapon === 'rpg' ? -1.84 : -1.68;
    }

    const yawNow = this.playerCar ? this.playerCar.yaw : this.playerFootYaw;
    let muzzlePos: THREE.Vector3;
    if (isFps && cam) {
      const camRight = new THREE.Vector3().crossVectors(baseDir, new THREE.Vector3(0, 1, 0)).normalize();
      const camUp = new THREE.Vector3().crossVectors(camRight, baseDir).normalize();
      const rightOff = this.aimHeld ? 0.06 : firearmId === 'rpg' ? 0.24 : 0.21;
      const downOff = this.aimHeld ? -0.1 : firearmId === 'rpg' ? -0.16 : -0.15;
      const fwdOff = firearmId === 'rpg' ? 0.96 : firearmId === 'rifle' || firearmId === 'shotgun' ? 0.88 : 0.68;
      muzzlePos = cam.position
        .clone()
        .addScaledVector(baseDir, fwdOff)
        .addScaledVector(camRight, rightOff)
        .addScaledVector(camUp, downOff);
    } else if (this.playerCar) {
      // Drive-by muzzle position: tight to rider on motorcycles/scooters/e-scooters, out the side window on cars
      const fwdX = Math.sin(yawNow);
      const fwdZ = Math.cos(yawNow);
      const rightX = Math.cos(yawNow);
      const rightZ = -Math.sin(yawNow);
      const sideSign = baseDir.x * rightX + baseDir.z * rightZ >= 0 ? 1 : -1;
      const isTwoWheelShot = isTwoWheelerKind(this.playerCar.config.kind);
      const sideReach = isTwoWheelShot ? 0.58 : 1.24;
      const muzzleY = this.playerCar.pos.y + (this.playerCar.config.kind === 'escooter' ? 1.52 : 1.38);
      this.driveBySide = sideSign >= 0 ? 'R' : 'L';
      this.driveByHoldTimer = 2.0;
      this.driveByRecoil = 1.0;
      muzzlePos = new THREE.Vector3(
        pPos.x + rightX * sideSign * sideReach + fwdX * (isTwoWheelShot ? 0.22 : 0.28),
        muzzleY,
        pPos.z + rightZ * sideSign * sideReach + fwdZ * (isTwoWheelShot ? 0.22 : 0.28),
      );
      // Aim accurately from the window/rider muzzle toward camera crosshair target point
      if (useTargetLock) {
        baseDir.copy(this.lockedTargetPos).sub(muzzlePos).normalize();
      } else if (cam) {
        const aimPt = cam.position.clone().addScaledVector(baseDir, 60);
        baseDir.copy(aimPt).sub(muzzlePos).normalize();
      }
      // Shatter car side window on the first drive-by shot (skip open-air two-wheelers!)
      if (!isTwoWheelShot && !this.driveByBrokenCars.has(this.playerCar)) {
        this.driveByBrokenCars.add(this.playerCar);
        this.audio.playGlassBreak();
        this.driftParticles?.spawnSparks(muzzlePos.x, muzzlePos.y, muzzlePos.z, 18, 0, 1.8, 0, 7.5, 0xd8f6ff, 0x7adfff);
      }
    } else {
      const barrelReach =
        firearmId === 'rpg' ? 1.04 : firearmId === 'rifle' ? 0.96 : firearmId === 'shotgun' ? 0.88 : firearmId === 'smg' ? 0.72 : 0.62;
      const muzzleH = firearmId === 'rpg' ? 1.48 : 1.38;
      muzzlePos = new THREE.Vector3(
        pPos.x + Math.sin(yawNow) * barrelReach + Math.cos(yawNow) * 0.21,
        pPos.y + muzzleH,
        pPos.z + Math.cos(yawNow) * barrelReach - Math.sin(yawNow) * 0.21,
      );
    }
    this.muzzleFlash.position.copy(muzzlePos);
    this._tmpMuzzleTarget.copy(muzzlePos).add(baseDir);
    this.muzzleFlash.lookAt(this._tmpMuzzleTarget);
    this.muzzleFlash.rotateZ(Math.random() * Math.PI * 2);
    const flashScale =
      firearmId === 'rpg'
        ? 2.35
        : firearmId === 'shotgun'
          ? 2.12
          : firearmId === 'rifle'
            ? 1.48
            : firearmId === 'smg'
              ? 1.02 + Math.random() * 0.32
              : 1.28;
    this.muzzleFlash.scale.setScalar(flashScale);
    const flashLightHex =
      firearmId === 'shotgun'
        ? 0xff6e24
        : firearmId === 'smg'
          ? 0xffb347
          : firearmId === 'rpg'
            ? 0xff5a1f
            : firearmId === 'rifle'
              ? 0xffe488
              : 0xffcf6a;
    this.muzzleFlashColorHex = `#${flashLightHex.toString(16).padStart(6, '0')}`;
    for (let ci = 0; ci < this.muzzleFlash.children.length; ci++) {
      const child = this.muzzleFlash.children[ci];
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial && ci > 0) {
        child.material.color.setHex(flashLightHex);
      } else if (child instanceof THREE.Sprite) {
        child.material.color.setHex(flashLightHex);
      }
    }
    this.muzzleFlash.visible = true;
    this.muzzleFlashTimer = firearmId === 'rpg' ? 0.115 : firearmId === 'shotgun' ? 0.088 : 0.062;
    this.muzzleLight.position.copy(muzzlePos);
    this.muzzleLight.color.setHex(flashLightHex);
    this.muzzleLight.intensity =
      firearmId === 'rpg' ? 24 : firearmId === 'shotgun' ? 23 : firearmId === 'smg' ? 14.5 : 13.5;

    // Distinct GPU-instanced particle muzzle flash (forward spark lance, side gas vents, powder smoke & RPG backblast)
    this.driftParticles?.spawnMuzzleBurst(
      muzzlePos.x,
      muzzlePos.y,
      muzzlePos.z,
      baseDir.x,
      baseDir.y,
      baseDir.z,
      firearmId === 'rpg'
        ? 'rpg'
        : firearmId === 'shotgun'
          ? 'shotgun'
          : firearmId === 'rifle'
            ? 'rifle'
            : firearmId === 'smg'
              ? 'smg'
              : 'pistol',
    );
    const puffColor = firearmId === 'shotgun' ? 0xffd2a8 : 0xe8edf5;
    const puffScale = firearmId === 'shotgun' ? 0.62 : firearmId === 'rpg' ? 0.85 : 0.28;
    this.spawnSmoke(
      muzzlePos.x + baseDir.x * 0.18,
      muzzlePos.y + baseDir.y * 0.18,
      muzzlePos.z + baseDir.z * 0.18,
      puffColor,
      puffScale,
    );

    // Punchy spring-damped weapon recoil & FOV kick (tightened when aiming down sights)
    const adsRecoilMul = this.aimHeld ? 0.55 : 1.0;
    const kickP =
      firearmId === 'rpg'
        ? 0.088
        : firearmId === 'shotgun'
          ? 0.068
          : firearmId === 'rifle'
            ? 0.032
            : firearmId === 'smg'
              ? 0.019
              : 0.026;
    const kickY =
      firearmId === 'rpg'
        ? 0.032
        : firearmId === 'shotgun'
          ? 0.034
          : firearmId === 'rifle'
            ? 0.018
            : firearmId === 'smg'
              ? 0.022
              : 0.012;
    const kickFov =
      firearmId === 'rpg'
        ? 3.8
        : firearmId === 'shotgun'
          ? 2.8
          : firearmId === 'rifle'
            ? 1.4
            : firearmId === 'smg'
              ? 0.85
              : 1.1;
    this.recoilPitch = Math.min(0.14, this.recoilPitch + kickP * adsRecoilMul);
    this.recoilYaw = THREE.MathUtils.clamp(
      this.recoilYaw + (Math.random() - 0.5) * 2 * kickY * adsRecoilMul,
      -0.08,
      0.08,
    );
    this.fovKick = Math.min(5.2, this.fovKick + kickFov * adsRecoilMul);

    // RPG-7 fires a physical flying rocket with backblast smoke and AoE explosion
    if (firearmId === 'rpg') {
      this.fireRpgRocket(muzzlePos, baseDir);
      this.broadcastPanicEvent(pPos, 64, baseDir.x, baseDir.z, true);
      if (this.weaponAmmo[this.currentWeapon] <= 0) {
        this.startReload();
      }
      return;
    }

    // Eject spinning brass casing (including out the car window during drive-by)
    const breechPos = muzzlePos.clone().addScaledVector(baseDir, -0.32);
    this.spawnShellCasing(breechPos, this.playerCar ? yawNow + (this.driveBySide === 'R' ? Math.PI * 0.5 : -Math.PI * 0.5) : yawNow);

    const driveBySpeedSpread = this.playerCar
      ? 1 + Math.min(0.85, Math.abs(this.playerCar.speed) / 38) + (this.playerCar.drifting ? 0.35 : 0)
      : 1;
    const spreadMul = (this.ammuNation ? this.ammuNation.getSpreadMultiplier() : 1.0) * (this.aimHeld ? 0.44 : 1.0) * driveBySpeedSpread;
    const origin = (useTargetLock || this.playerCar) ? muzzlePos.clone() : cam ? cam.position.clone() : muzzlePos.clone();
    const maxRange = cfg.range * (this.ammuNation ? this.ammuNation.getRangeMultiplier() : 1.0);
    const pellets = cfg.pellets ?? 1;
    const hsMult = this.ammuNation ? this.ammuNation.getHeadshotMultiplier() : 2.5;

    let anyHit = false;
    let anyCritical = false;
    let impactPanicPt: THREE.Vector3 | null = null;

    for (let pi = 0; pi < pellets; pi++) {
      const dir = baseDir.clone();
      const s = cfg.spread * spreadMul * (1 + this.shotSpreadBloom * 0.45);
      dir.x += (Math.random() - 0.5) * s;
      dir.y += (Math.random() - 0.5) * s;
      dir.z += (Math.random() - 0.5) * s;
      dir.normalize();

      let bestT = maxRange;
      let hitPoint = origin.clone().addScaledVector(dir, bestT);
      let hitTarget: TargetEntity | null = null;
      let hitCar: VehicleEntity | null = null;
      let hitPed: PedestrianEntity | null = null;
      let hitWall = false;

      // 0. Check building AABB wall occlusion so bullets spark against walls instead of piercing skyscrapers
      for (let bi = 0; bi < this.city.colliders.length; bi++) {
        const b = this.city.colliders[bi];
        const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e6;
        const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e6;
        const tx1 = (b.minX - origin.x) * invX;
        const tx2 = (b.maxX - origin.x) * invX;
        const tz1 = (b.minZ - origin.z) * invZ;
        const tz2 = (b.maxZ - origin.z) * invZ;
        const tmin = Math.max(Math.min(tx1, tx2), Math.min(tz1, tz2));
        const tmax = Math.min(Math.max(tx1, tx2), Math.max(tz1, tz2));
        if (tmax >= Math.max(0, tmin) && tmin > 1.5 && tmin < bestT) {
          const hitY = origin.y + dir.y * tmin;
          if (hitY >= 0 && hitY <= 36) {
            bestT = tmin;
            hitPoint = origin.clone().addScaledVector(dir, tmin);
            hitWall = true;
          }
        }
      }

      // 0.5 Check Ammu-Nation interactive shooting range targets
      const rangeHit = this.ammuNation?.hitRangeTarget(origin, dir, bestT);
      if (rangeHit?.hit && rangeHit.hitPoint) {
        bestT = rangeHit.hitPoint.distanceTo(origin);
        hitPoint = rangeHit.hitPoint;
        hitTarget = null;
        hitCar = null;
        hitPed = null;
        hitWall = false;
        anyHit = true;
        if (rangeHit.bullseye) anyCritical = true;
        this.spawnSparks(hitPoint.x, hitPoint.y, hitPoint.z, rangeHit.bullseye ? 10 : 5);
        if (rangeHit.started) {
          this.showBanner('STRZELNICA AMMU-NATION: WYZWANIE ROZPOCZĘTE — 30 SEKUND!', '#ffd23f', 2.2);
        } else if (rangeHit.bullseye) {
          this.showBanner(`DZIESIĄTKA! (${rangeHit.hits ?? 1} TRAFIEŃ)`, '#ffd23f', 1.2);
        }
      }

      // 1. Check shootable bullseye targets
      for (const t of this.targets) {
        if (!t.active) continue;
        const center = _vecA.set(t.pos.x, t.pos.y + 1.55, t.pos.z);
        const toC = center.clone().sub(origin);
        const proj = toC.dot(dir);
        if (proj < 0 || proj > bestT) continue;
        const closestSq = toC.lengthSq() - proj * proj;
        if (closestSq <= 1.05 * 1.05) {
          bestT = proj;
          hitPoint = origin.clone().addScaledVector(dir, proj);
          hitTarget = t;
          hitCar = null;
          hitPed = null;
          hitWall = false;
        }
      }

      // 2. Check vehicles (police & civilian cars)
      for (const v of this.vehicles) {
        if (v === this.playerCar) continue;
        const center = _vecA.set(v.pos.x, v.pos.y + 0.95, v.pos.z);
        const toC = center.clone().sub(origin);
        const proj = toC.dot(dir);
        if (proj < 0 || proj > bestT) continue;
        const closestSq = toC.lengthSq() - proj * proj;
        const hitRad =
          v.config.kind === 'bus'
            ? 2.4
            : v.config.kind === 'escooter'
              ? 0.92
              : isTwoWheelerKind(v.config.kind)
                ? 1.08
                : Math.max(v.config.width * 0.72, 1.45);
        if (closestSq <= hitRad * hitRad) {
          bestT = proj;
          hitPoint = origin.clone().addScaledVector(dir, proj);
          hitCar = v;
          hitTarget = null;
          hitPed = null;
          hitWall = false;
        }
      }

      // 3. Check pedestrians
      for (const ped of this.pedestrians) {
        if (ped.knockedDown) continue;
        const center = _vecA.set(ped.pos.x, ped.pos.y + 0.95, ped.pos.z);
        const toC = center.clone().sub(origin);
        const proj = toC.dot(dir);
        if (proj < 0 || proj > bestT) continue;
        const closestSq = toC.lengthSq() - proj * proj;
        if (closestSq <= 0.62 * 0.62) {
          bestT = proj;
          hitPoint = origin.clone().addScaledVector(dir, proj);
          hitPed = ped;
          hitTarget = null;
          hitCar = null;
          hitWall = false;
        }
      }

      // 4. Check rival gang fighters across territory capture zones
      const perkDmgMult = this.gangs ? this.gangs.getActivePerks().damageMult : 1.0;
      const gangHit = this.gangs.hitTest(origin, dir, bestT, cfg.damage * perkDmgMult, this.gangCallbacks, hsMult);
      if (gangHit.hit && gangHit.hitPoint) {
        hitPoint = gangHit.hitPoint;
        hitTarget = null;
        hitCar = null;
        hitPed = null;
        hitWall = false;
        anyHit = true;
        if (gangHit.headshot) {
          anyCritical = true;
          this.spawnHeadshotExplosion(hitPoint.x, hitPoint.y, hitPoint.z);
          this.showBanner('STRZAŁ W GŁOWĘ! +$120 PREMII', '#ff3b4a', 1.8);
        }
        if (gangHit.killed) {
          anyCritical = true;
          this.triggerKillCam(hitPoint, !!gangHit.headshot);
          if (this.playerCar && Math.abs(this.playerCar.speed) > 2.5) {
            this.cash += 100;
            this.score += 150;
            this.showBanner('DRIVE-BY! GANGSTER WYELIMINOWANY +$100', '#ff5ec4', 1.8);
          }
        }
      }

      // 5. Check SWAT tactical units during Diamond Bank & Casino heist
      const heistHit = this.bankHeist.hitTest(origin, dir, bestT, cfg.damage, this.heistCallbacks, hsMult);
      if (heistHit.hit && heistHit.hitPoint) {
        hitPoint = heistHit.hitPoint;
        hitTarget = null;
        hitCar = null;
        hitPed = null;
        hitWall = false;
        anyHit = true;
        if (heistHit.headshot) {
          anyCritical = true;
          this.spawnHeadshotExplosion(hitPoint.x, hitPoint.y, hitPoint.z);
          this.showBanner('STRZAŁ W GŁOWĘ SWAT! +$150', '#ff3b4a', 1.8);
        }
        if (heistHit.killed) {
          anyCritical = true;
          this.triggerKillCam(hitPoint, !!heistHit.headshot);
          if (this.playerCar && Math.abs(this.playerCar.speed) > 2.5) {
            this.cash += 120;
            this.score += 180;
            this.showBanner('DRIVE-BY! SWAT WYELIMINOWANY +$120', '#ff5ec4', 1.8);
          }
        }
      }

      // 6. Check Story Mission armed Mafia guards
      const storyGuardHit = this.hitTestStoryGuards(origin, dir, bestT, cfg.damage, hsMult);
      if (storyGuardHit.hit && storyGuardHit.hitPoint) {
        hitPoint = storyGuardHit.hitPoint;
        hitTarget = null;
        hitCar = null;
        hitPed = null;
        hitWall = false;
        anyHit = true;
        if (storyGuardHit.headshot) {
          anyCritical = true;
          this.spawnHeadshotExplosion(hitPoint.x, hitPoint.y, hitPoint.z);
          this.showBanner('STRZAŁ W GŁOWĘ MAFII! +$120', '#ff9f1c', 1.8);
        }
        if (storyGuardHit.killed) {
          anyCritical = true;
          this.triggerKillCam(hitPoint, !!storyGuardHit.headshot);
        }
      }

      // 7. Check rooftop snipers & SWAT rappel troopers during 4★+ wanted levels
      const airHit = this.airSupport.hitTest(origin, dir, bestT, cfg.damage, hsMult, this.airSupportCallbacks);
      if (airHit.hit && airHit.hitPoint) {
        hitPoint = airHit.hitPoint;
        hitTarget = null;
        hitCar = null;
        hitPed = null;
        hitWall = false;
        anyHit = true;
        if (airHit.headshot) {
          anyCritical = true;
          this.spawnHeadshotExplosion(hitPoint.x, hitPoint.y, hitPoint.z);
        }
        if (airHit.killed) {
          anyCritical = true;
          this.triggerKillCam(hitPoint, !!airHit.headshot);
        }
      }

      // 8. Check shootable police helicopters
      const heliHit = this.helicopters.hitTest(origin, dir, bestT, cfg.damage, (blastPos) => {
        this.onPoliceChopperDestroyed(blastPos);
      });
      if (heliHit.hit && heliHit.hitPoint) {
        hitPoint = heliHit.hitPoint;
        hitTarget = null;
        hitCar = null;
        hitPed = null;
        hitWall = false;
        anyHit = true;
        this.spawnSparks(hitPoint.x, hitPoint.y, hitPoint.z, 9);
        if (heliHit.destroyed) {
          anyCritical = true;
          this.triggerKillCam(hitPoint, true);
        }
      }

      // Spawn bright 80s action bullet tracer beam from muzzle to impact (shared geometry, zero per-shot GPU alloc!)
      const trRad = pellets > 1 ? 0.022 : firearmId === 'smg' ? 0.026 : 0.034;
      const trCol = pellets > 1 ? 0xff8c36 : firearmId === 'smg' ? 0xffb35c : 0xffec99;
      this.spawnTracer(muzzlePos, hitPoint, trRad, trCol, pellets > 1 ? 0.09 : 0.078, 0.95);

      // Apply impact
      if (hitTarget) {
        hitTarget.health -= cfg.damage;
        hitTarget.hitFlash = 0.14;
        anyHit = true;
        this.spawnSparks(hitPoint.x, hitPoint.y, hitPoint.z, pellets > 1 ? 3 : 7);
        if (hitTarget.health <= 0 && hitTarget.active) {
          hitTarget.active = false;
          hitTarget.mesh.visible = false;
          hitTarget.respawnTimer = 10;
          this.score += 150;
          this.cash += 100;
          anyCritical = true;
          if (this.playerCar && Math.abs(this.playerCar.speed) > 4) {
            this.cash += 50;
            this.score += 100;
            this.showBanner('DRIVE-BY! CEL ZNISZCZONY +$150', '#ff5ec4', 1.7);
          } else {
            this.showBanner('CEL ZNISZCZONY! +$100', '#ffca3a', 1.5);
          }
        }
      } else if (hitCar) {
        hitCar.health -= cfg.damage;
        anyHit = true;
        this.spawnSparks(hitPoint.x, hitPoint.y, hitPoint.z, pellets > 1 ? 3 : 8);
        // Individual wheel blowout if low shot hits near tire height
        if (hitPoint.y < hitCar.pos.y + 0.68 && !isTwoWheelerKind(hitCar.config.kind)) {
          const rx = hitPoint.x - hitCar.pos.x;
          const rz = hitPoint.z - hitCar.pos.z;
          const fx = Math.sin(hitCar.yaw);
          const fz = Math.cos(hitCar.yaw);
          const rightX = Math.cos(hitCar.yaw);
          const rightZ = -Math.sin(hitCar.yaw);
          const localFwd = rx * fx + rz * fz;
          const localRight = rx * rightX + rz * rightZ;
          const tireIdx: 0 | 1 | 2 | 3 = localFwd >= 0 ? (localRight < 0 ? 0 : 1) : localRight < 0 ? 2 : 3;
          this.blowVehicleTire(hitCar, tireIdx);
        }
        if (hitCar.isPolice || this.crimeCooldown <= 0) {
          this.crimeCooldown = 2.0;
          this.raiseWantedLevel(hitCar.isPolice ? 2 : 1, hitCar.isPolice ? 'OSTRZAŁ RADIOWOZU!' : 'STRZELANINA NA ULICY!');
        }
        if (!hitCar.isPolice) {
          hitCar.panicTimer = 8.0;
          hitCar.panicSpeedMul = 2.1;
          this.tryNpcHorn();
        }
        if (hitCar.health < 50 && hitCar.health > 0) {
          this.spawnSmoke(hitCar.pos.x, 1.35, hitCar.pos.z, 0x33363b, 0.95);
        }
        if (hitCar.health <= 0) {
          const wasCop = hitCar.isPolice;
          this.explodeVehicle(hitCar);
          if (wasCop && this.playerCar && Math.abs(this.playerCar.speed) > 2.5) {
            this.cash += 150;
            this.score += 220;
            this.showBanner('DRIVE-BY! RADIOWÓZ ZNISZCZONY +$150', '#ff5ec4', 2.0);
          }
        }
      } else if (hitPed) {
        const isHeadshot = hitPoint.y - hitPed.pos.y >= 1.32;
        const shotPow = isHeadshot ? 11.5 : firearmId === 'shotgun' ? 14.5 : firearmId === 'rifle' ? 8.8 : 6.4;
        this.triggerPedRagdoll(
          hitPed,
          baseDir.x * shotPow,
          isHeadshot ? 4.8 : firearmId === 'shotgun' ? 4.2 : 2.1,
          baseDir.z * shotPow,
          isHeadshot ? 11.0 : firearmId === 'shotgun' ? 10.2 : 6.5,
          4.8,
        );
        anyHit = true;
        if (isHeadshot) {
          anyCritical = true;
          this.spawnHeadshotExplosion(hitPoint.x, hitPoint.y, hitPoint.z);
          this.triggerKillCam(hitPoint, true);
          this.score += 180;
          this.showBanner('STRZAŁ W GŁOWĘ!', '#ff3b4a', 1.6);
        } else {
          this.spawnSparks(hitPoint.x, hitPoint.y, hitPoint.z, 5);
        }
        this.createPickup('cash', hitPed.pos.x + 0.8, hitPed.pos.z + 0.8, 35 + Math.floor(Math.random() * 45));
        if (this.crimeCooldown <= 0) {
          this.crimeCooldown = 2.0;
          this.raiseWantedLevel(1, 'POSTRZELONO PRZECHODNIA!');
        }
      } else if (hitWall) {
        this.spawnSparks(hitPoint.x, hitPoint.y, hitPoint.z, pellets > 1 ? 2 : 4);
      }
      if (!impactPanicPt && (hitWall || hitCar || hitPed || hitTarget) && bestT > 11) {
        impactPanicPt = hitPoint.clone();
      }
    }

    if (anyHit) {
      this.hitMarkerTimer = 0.16;
      this.hitMarkerCritical = anyCritical;
      this.audio.playHitMarker(anyCritical);
    }
    const insideRange = !!this.ammuNation?.isInsideRange(pPos.x, pPos.z);
    if (!insideRange) {
      this.broadcastPanicEvent(pPos, isSuppressed ? 22 : 58, baseDir.x, baseDir.z, true, isSuppressed);
      if (impactPanicPt) {
        this.broadcastPanicEvent(impactPanicPt, isSuppressed ? 12 : 20, baseDir.x, baseDir.z, false, isSuppressed);
      }
    }
    if (!insideRange && !isSuppressed && this.crimeCooldown <= 0) {
      let witnessNear = false;
      for (const v of this.vehicles) {
        if (v.isPolice && !v.isPlayer && Math.hypot(v.pos.x - pPos.x, v.pos.z - pPos.z) < 68) {
          witnessNear = true;
          break;
        }
      }
      if (!witnessNear) {
        for (const p of this.pedestrians) {
          if (!p.knockedDown && Math.hypot(p.pos.x - pPos.x, p.pos.z - pPos.z) < 40) {
            witnessNear = true;
            break;
          }
        }
      }
      if (witnessNear) {
        this.crimeCooldown = 2.4;
        this.raiseWantedLevel(1, 'STRZELANINA W CENTRUM!', 48);
      }
    }
    if (this.weaponAmmo[this.currentWeapon] <= 0) {
      this.startReload();
    }
  }

  private fireRpgRocket(muzzlePos: THREE.Vector3, dir: THREE.Vector3) {
    const rocketMesh = buildRpgRocketModel();
    rocketMesh.position.copy(muzzlePos);
    rocketMesh.lookAt(muzzlePos.clone().add(dir));
    this.add(rocketMesh);

    const speed = 58;
    this.rockets.push({
      mesh: rocketMesh,
      pos: muzzlePos.clone(),
      vel: dir.clone().normalize().multiplyScalar(speed),
      age: 0,
      trailTimer: 0,
    });

    // Rear backblast plume behind launcher
    const backPos = muzzlePos.clone().addScaledVector(dir, -1.55);
    for (let i = 0; i < 4; i++) {
      this.spawnSmoke(
        backPos.x + (Math.random() - 0.5) * 0.45,
        Math.max(0.4, backPos.y + (Math.random() - 0.5) * 0.3),
        backPos.z + (Math.random() - 0.5) * 0.45,
        i % 2 === 0 ? 0xffae42 : 0xc8c8cc,
        1.15,
      );
    }
    this.spawnSparks(backPos.x, Math.max(0.4, backPos.y), backPos.z, 8);
  }

  private throwGrenade(origin: THREE.Vector3, dir: THREE.Vector3) {
    const mesh = buildGrenadeProjectileModel();
    mesh.position.copy(origin);
    this.add(mesh);

    const throwSpeed = 23.5;
    const vel = dir.clone().normalize().multiplyScalar(throwSpeed);
    vel.y = Math.max(4.8, vel.y + 6.4);
    if (this.playerCar) {
      vel.x += this.playerCar.vx * 0.65;
      vel.z += this.playerCar.vz * 0.65;
    }
    this.thrownGrenades.push({
      mesh,
      pos: origin.clone(),
      vel,
      fuse: 1.75,
      sparkTimer: 0,
      bounced: 0,
    });
  }

  private detonateRocket(pos: THREE.Vector3) {
    this.detonateExplosive(
      pos,
      WEAPON_PRESETS.rpg.blastRadius ?? 13.5,
      WEAPON_PRESETS.rpg.damage,
      'ATAK RPG NA POLICJĘ!',
      'EKSPLOZJA RAKIETY RPG!',
      1.0,
    );
  }

  private detonateGrenade(pos: THREE.Vector3) {
    this.detonateExplosive(
      pos,
      WEAPON_PRESETS.grenade.blastRadius ?? 11.5,
      WEAPON_PRESETS.grenade.damage,
      'ATAK GRANATEM NA POLICJĘ!',
      'EKSPLOZJA GRANATU M67!',
      0.88,
    );
  }

  private detonateExplosive(
    pos: THREE.Vector3,
    radius: number,
    baseDmg: number,
    crimePoliceLabel: string,
    crimeLabel: string,
    shockScale = 1.0,
  ) {
    this.audio.playExplosion();
    this.cameraShake = Math.max(this.cameraShake, 1.15 * shockScale);
    this.broadcastPanicEvent(pos, 75, 0, 0, true);
    this.spawnSparks(pos.x, Math.max(0.6, pos.y + 0.5), pos.z, 28);

    // Expanding fireball + ground shockwave ring
    const fireball = new THREE.Mesh(
      new THREE.SphereGeometry(1.1 * shockScale, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xff8a24, transparent: true, opacity: 0.92, depthWrite: false }),
    );
    fireball.position.set(pos.x, Math.max(0.8, pos.y + 0.4), pos.z);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8 * shockScale, 1.4 * shockScale, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffd27d, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.position.set(pos.x, 0.14, pos.z);
    this.add(fireball, ring);
    this.shockwaves.push({
      mesh: fireball,
      ring,
      peakIntensity: 28 * shockScale,
      pos: new THREE.Vector3(pos.x, Math.max(2.0, pos.y + 1.5), pos.z),
      age: 0,
      maxAge: 0.65,
    });

    for (let i = 0; i < 8; i++) {
      this.spawnSmoke(
        pos.x + (Math.random() - 0.5) * 3.8,
        Math.max(0.8, pos.y + Math.random() * 2.4),
        pos.z + (Math.random() - 0.5) * 3.8,
        i % 3 === 0 ? 0xff7b29 : 0x262930,
        2.1 * shockScale,
      );
    }

    // Blast apart police roadblocks
    const blownBlocks = this.roadblocks.explodeNear(pos.x, pos.z, radius);
    if (blownBlocks > 0) {
      this.cash += blownBlocks * 120;
      this.score += blownBlocks * 150;
      this.showBanner(`BLOKADA WYSADZONA! x${blownBlocks}`, '#ff9f43', 2.0);
    }

    // AoE damage to vehicles
    let anyHit = blownBlocks > 0;
    let anyCrit = blownBlocks > 0;
    let copHit = false;
    const carsToExplode: VehicleEntity[] = [];
    for (const v of this.vehicles) {
      if (v === this.playerCar) continue;
      const d = Math.hypot(v.pos.x - pos.x, v.pos.z - pos.z);
      if (d <= radius) {
        const falloff = 1 - (d / radius) * 0.62;
        v.health -= baseDmg * falloff;
        anyHit = true;
        if (v.isPolice) copHit = true;
        if (v.health <= 0) {
          carsToExplode.push(v);
          anyCrit = true;
        }
      }
    }
    for (const cv of carsToExplode) {
      this.explodeVehicle(cv);
    }

    // AoE damage to shooting targets
    for (const t of this.targets) {
      if (!t.active) continue;
      const d = Math.hypot(t.pos.x - pos.x, t.pos.z - pos.z);
      if (d <= radius) {
        t.health = 0;
        t.active = false;
        t.mesh.visible = false;
        t.respawnTimer = 10;
        this.score += 150;
        this.cash += 100;
        anyHit = true;
        anyCrit = true;
      }
    }

    // AoE knockback to pedestrians
    for (const ped of this.pedestrians) {
      if (ped.knockedDown) continue;
      const d = Math.hypot(ped.pos.x - pos.x, ped.pos.z - pos.z);
      if (d <= radius * 0.9) {
        const invD = 1 / Math.max(0.6, d);
        const blastFactor = Math.max(0.35, 1 - d / (radius * 0.95));
        const launch = 9.0 + blastFactor * 16.5;
        this.triggerPedRagdoll(
          ped,
          (ped.pos.x - pos.x) * invD * launch,
          5.8 + blastFactor * 7.8,
          (ped.pos.z - pos.z) * invD * launch,
          10 + blastFactor * 8,
          5.8,
        );
        anyHit = true;
        this.createPickup('cash', ped.pos.x + 0.6, ped.pos.z + 0.6, 40);
      }
    }

    // AoE damage to gang fighters & SWAT units via existing hitTest API
    for (const gt of this.gangs.getCombatTargets()) {
      const d = Math.hypot(gt.pos.x - pos.x, gt.pos.z - pos.z);
      if (d <= radius) {
        const tOrigin = new THREE.Vector3(pos.x, gt.pos.y + 1.0, pos.z);
        const tDir = new THREE.Vector3(gt.pos.x - pos.x, 0, gt.pos.z - pos.z);
        if (tDir.lengthSq() < 0.01) tDir.set(1, 0, 0);
        tDir.normalize();
        const gh = this.gangs.hitTest(tOrigin, tDir, Math.max(2, d + 2.5), baseDmg * (1 - (d / radius) * 0.5), this.gangCallbacks, 1.0);
        if (gh.hit) {
          anyHit = true;
          if (gh.killed) anyCrit = true;
        }
      }
    }
    for (const st of this.bankHeist.getCombatTargets()) {
      const d = Math.hypot(st.pos.x - pos.x, st.pos.z - pos.z);
      if (d <= radius) {
        const tOrigin = new THREE.Vector3(pos.x, st.pos.y + 1.0, pos.z);
        const tDir = new THREE.Vector3(st.pos.x - pos.x, 0, st.pos.z - pos.z);
        if (tDir.lengthSq() < 0.01) tDir.set(1, 0, 0);
        tDir.normalize();
        const hh = this.bankHeist.hitTest(tOrigin, tDir, Math.max(2, d + 2.5), baseDmg * (1 - (d / radius) * 0.5), this.heistCallbacks, 1.0);
        if (hh.hit) {
          anyHit = true;
          if (hh.killed) anyCrit = true;
        }
      }
    }
    for (const sg of this.storyGuards) {
      if (!sg.alive) continue;
      const d = Math.hypot(sg.pos.x - pos.x, sg.pos.z - pos.z);
      if (d <= radius) {
        const tOrigin = new THREE.Vector3(pos.x, sg.pos.y + 1.0, pos.z);
        const tDir = new THREE.Vector3(sg.pos.x - pos.x, 0, sg.pos.z - pos.z);
        if (tDir.lengthSq() < 0.01) tDir.set(1, 0, 0);
        tDir.normalize();
        const sh = this.hitTestStoryGuards(tOrigin, tDir, Math.max(2, d + 2.5), baseDmg * (1 - (d / radius) * 0.5), 1.0);
        if (sh.hit) {
          anyHit = true;
          if (sh.killed) anyCrit = true;
        }
      }
    }

    if (this.airSupport.applyExplosion(pos, radius, baseDmg, this.airSupportCallbacks)) {
      anyHit = true;
      anyCrit = true;
    }
    if (this.helicopters.applyExplosion(pos, radius, baseDmg, (blastPos) => {
      this.onPoliceChopperDestroyed(blastPos);
    })) {
      anyHit = true;
      anyCrit = true;
    }

    if (anyHit) {
      this.hitMarkerTimer = 0.22;
      this.hitMarkerCritical = anyCrit;
      this.audio.playHitMarker(anyCrit);
    }
    if (copHit || this.crimeCooldown <= 0) {
      this.crimeCooldown = 2.0;
      this.raiseWantedLevel(copHit ? 2 : 1, copHit ? crimePoliceLabel : crimeLabel);
    }
  }

  private onPoliceChopperDestroyed(blastPos: THREE.Vector3) {
    this.audio.playExplosion();
    this.cameraShake = Math.max(this.cameraShake, 1.45);
    this.spawnSparks(blastPos.x, blastPos.y, blastPos.z, 34);
    const fireball = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xff8a24, transparent: true, opacity: 0.94, depthWrite: false }),
    );
    fireball.position.copy(blastPos);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.4, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffd27d, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.position.set(blastPos.x, blastPos.y, blastPos.z);
    this.add(fireball, ring);
    this.shockwaves.push({
      mesh: fireball,
      ring,
      peakIntensity: 32,
      pos: blastPos.clone(),
      age: 0,
      maxAge: 0.8,
    });
    for (let i = 0; i < 10; i++) {
      this.spawnSmoke(
        blastPos.x + (Math.random() - 0.5) * 4.5,
        blastPos.y + (Math.random() - 0.5) * 3.0,
        blastPos.z + (Math.random() - 0.5) * 4.5,
        i % 3 === 0 ? 0xff7b29 : 0x262930,
        2.8,
      );
    }
    this.cash += 1500;
    this.score += 2000;
    this.showBanner('ŚMIGŁOWIEC LSPD ZESTRZELONY! +$1,500', '#ffaa3b', 3.0);
  }

  private blowVehicleTire(v: VehicleEntity, idx: 0 | 1 | 2 | 3) {
    if (isTwoWheelerKind(v.config.kind)) return;
    if (!v.blownTires) v.blownTires = [false, false, false, false];
    if (v.blownTires[idx]) return;
    v.blownTires[idx] = true;
    const wm = v.wheelMounts?.[idx];
    if (wm) {
      wm.pivot.scale.set(1, 0.72, 0.72);
    } else if (v.wheels[idx]) {
      v.wheels[idx].scale.set(1, 0.72, 0.72);
    }
    const fx = Math.sin(v.yaw);
    const fz = Math.cos(v.yaw);
    const rx = Math.cos(v.yaw);
    const rz = -Math.sin(v.yaw);
    const sideSign = idx === 0 || idx === 2 ? -1 : 1;
    const endSign = idx === 0 || idx === 1 ? 1 : -1;
    const wx = v.pos.x + rx * sideSign * (v.config.width * 0.46) + fx * endSign * (v.config.length * 0.32);
    const wz = v.pos.z + rz * sideSign * (v.config.width * 0.46) + fz * endSign * (v.config.length * 0.32);
    this.spawnSparks(wx, v.pos.y + 0.28, wz, 10);
    this.audio.playTirePop();
    if (!v.isPlayer && !v.isPolice) {
      v.panicTimer = Math.max(v.panicTimer ?? 0, 7.0);
      v.panicSpeedMul = Math.max(v.panicSpeedMul ?? 1, 1.8);
      v.yaw += sideSign * 0.14;
    } else if (v === this.playerCar) {
      const labels = ['PRZEDNIA LEWA', 'PRZEDNIA PRAWA', 'TYLNA LEWA', 'TYLNA PRAWA'];
      this.showBanner(`PRZEBITA OPONA (${labels[idx]})!`, '#ff5c5c', 1.8);
    }
  }

  private spawnWreckageShards(ex: number, ez: number) {
    const count = 9;
    for (let i = 0; i < count; i++) {
      if (this.wreckageShards.length >= 36) {
        const oldest = this.wreckageShards.shift()!;
        this.remove(oldest.mesh);
      }
      const mesh = new THREE.Mesh(this._wreckageGeo, this._wreckageMat);
      const sx = 0.55 + Math.random() * 1.15;
      const sy = 0.45 + Math.random() * 0.9;
      const sz = 0.55 + Math.random() * 1.2;
      mesh.scale.set(sx, sy, sz);
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const spd = 4.2 + Math.random() * 7.8;
      mesh.position.set(ex + Math.cos(ang) * 0.8, 0.7 + Math.random() * 0.8, ez + Math.sin(ang) * 0.8);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      this.add(mesh);
      this.wreckageShards.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 5.5 + Math.random() * 6.5,
        vz: Math.sin(ang) * spd,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10,
        rz: (Math.random() - 0.5) * 10,
        age: 0,
        maxAge: 2.5 + Math.random() * 0.7,
      });
    }
  }

  private updateWreckageShards(dt: number) {
    for (let i = this.wreckageShards.length - 1; i >= 0; i--) {
      const s = this.wreckageShards[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.remove(s.mesh);
        this.wreckageShards.splice(i, 1);
        continue;
      }
      s.vy -= 18.5 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      if (s.mesh.position.y <= 0.14) {
        s.mesh.position.y = 0.14;
        if (Math.abs(s.vy) > 1.8) {
          s.vy = -s.vy * 0.36;
          s.vx *= 0.72;
          s.vz *= 0.72;
        } else {
          s.vy = 0;
          s.vx *= Math.exp(-5 * dt);
          s.vz *= Math.exp(-5 * dt);
          s.rx *= 0.85;
          s.ry *= 0.85;
          s.rz *= 0.85;
        }
      }
      s.mesh.rotation.x += s.rx * dt;
      s.mesh.rotation.y += s.ry * dt;
      s.mesh.rotation.z += s.rz * dt;
    }
  }

  private explodeVehicle(v: VehicleEntity) {
    const ex = v.pos.x;
    const ez = v.pos.z;
    this.audio.playExplosion();
    this.cameraShake = Math.max(this.cameraShake, 1.05);
    this.broadcastPanicEvent(v.pos, 72, 0, 0, true);
    this.roadblocks.explodeNear(ex, ez, 10.5);
    this.spawnSparks(ex, 1.35, ez, 34);
    this.spawnWreckageShards(ex, ez);
    this.driftParticles?.spawnSparks(ex, 1.4, ez, 28, 0, 4.2, 0, 14.5, 0xfff08a, 0xff4019);
    // Dramatic layered fireball + rising thick black oil smoke column
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const rad = 0.6 + Math.random() * 1.9;
      const isFire = i % 2 === 0;
      this.driftParticles?.spawnSmoke(
        ex + Math.cos(ang) * rad,
        0.95 + Math.random() * 1.75,
        ez + Math.sin(ang) * rad,
        isFire ? (i % 4 === 0 ? 0xffe066 : 0xff6b1a) : 0x1b1e24,
        isFire ? 1.85 + Math.random() * 0.7 : 2.1 + Math.random() * 0.9,
        Math.cos(ang) * (1.8 + Math.random() * 1.6),
        isFire ? 3.2 + Math.random() * 2.1 : 4.2 + Math.random() * 2.4,
        Math.sin(ang) * (1.8 + Math.random() * 1.6),
        isFire,
        0.55 + Math.random() * 0.35,
        isFire ? 0.92 : 0.85,
      );
    }

    const wasPlayer = v === this.playerCar;
    this.remove(v.mesh);
    this.vehicles = this.vehicles.filter((x) => x !== v);

    // Chain-reaction blast impulse & damage to nearby vehicles
    const toChainExplode: VehicleEntity[] = [];
    for (const other of this.vehicles) {
      const dx = other.pos.x - ex;
      const dz = other.pos.z - ez;
      const dist = Math.hypot(dx, dz);
      if (dist < 11.5 && dist > 0.01) {
        const falloff = 1 - dist / 11.5;
        const push = (10 + falloff * 14);
        other.vx += (dx / dist) * push;
        other.vz += (dz / dist) * push;
        other.pitch = (Math.random() - 0.5) * 0.22 * falloff;
        other.roll = (Math.random() - 0.5) * 0.26 * falloff;
        other.health -= 58 * falloff;
        if (other !== this.playerCar && other.health <= 0) {
          toChainExplode.push(other);
        }
      }
    }
    for (const next of toChainExplode) {
      this.explodeVehicle(next);
    }

    if (wasPlayer) {
      this.playerCar = null;
      this.applyDamage(55);
      this.showBanner('TWÓJ POJAZD EKSPLODOWAŁ!', '#ff4d5a', 2.6);
    } else if (v.isPolice) {
      this.cash += 800;
      this.score += 400;
      this.showBanner('RADIOWÓZ ZNISZCZONY! +$800', '#ff6b6b', 2.4);
      this.raiseWantedLevel(1, 'ZNISZCZONO RADIOWÓZ!');
    } else {
      this.cash += 200;
      this.score += 150;
      this.showBanner('POJAZD EKSPLODOWAŁ! +$200', '#ff9f43', 2.0);
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    this.keys[k] = false;
    if (k === 'tab' && this.tabPressedAt > 0) {
      const heldMs = performance.now() - this.tabPressedAt;
      this.tabPressedAt = 0;
      // Hold >200ms releases & equips hovered weapon; quick tap keeps interactive wheel open
      if (heldMs >= 200) {
        this.hud?.closeWeaponWheel(true);
      }
    }
  }

  private toggleFirstPerson() {
    if (this.playerCar || this.playerHeli) {
      this.cameraMode = this.cameraMode === 'cockpit' ? 'chase' : 'cockpit';
      this.showBanner(
        this.cameraMode === 'cockpit' ? 'KAMERA KOKPIT: ZEGARY • KIEROWNICA' : 'KAMERA: 3. OSOBA',
        '#26e6ff',
        2.0,
      );
      return;
    }
    this.cameraMode = this.cameraMode === 'fps' ? 'chase' : 'fps';
    this.fpPitch = 0;
    this.camOrbitYaw = 0;
    this.camOrbitPitch = 0.24;
    this.camOnFootYaw = this.playerFootYaw;
    this.freeCamHoldTimer = 0;
    this.camLookInit = false;
    this.playerFoot.group.visible = this.cameraMode !== 'fps';
    if (this.fpWeaponRig) this.fpWeaponRig.visible = this.cameraMode === 'fps';
    this.showBanner(
      this.cameraMode === 'fps' ? 'WIDOK Z PIERWSZEJ OSOBY (FPS) — [Z] OBRÓT 360°' : 'WIDOK Z TRZECIEJ OSOBY (TPS)',
      '#26e6ff',
      2.2,
    );
  }

  private cycleCamera() {
    const order: CameraMode[] = ['chase', 'fps', 'far', 'hood', 'cockpit', 'top', 'cinematic'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.camOrbitYaw = 0;
    this.camOrbitPitch = 0.24;
    this.camOnFootYaw = this.playerFootYaw;
    this.freeCamHoldTimer = 0;
    this.camLookInit = false;
    this.fpPitch = 0;
    this.cinemaShotTimer = 0;
    const isFps = this.cameraMode === 'fps' && !this.playerCar && !this.playerHeli;
    const ridingTwoWheeler = !!this.playerCar && isTwoWheelerKind(this.playerCar.config.kind);
    this.playerFoot.group.visible =
      (!this.playerCar && !this.playerHeli && !isFps) ||
      (!!this.playerCar &&
        this.cameraMode !== 'fps' &&
        this.cameraMode !== 'cockpit' &&
        (ridingTwoWheeler || this.cameraMode !== 'hood'));
    if (this.fpWeaponRig) this.fpWeaponRig.visible = isFps;
    if (this.cameraMode === 'fps') {
      this.showBanner('WIDOK Z PIERWSZEJ OSOBY (FPS) — SWOBODNE CELOWANIE', '#26e6ff', 2.4);
    } else if (this.cameraMode === 'cinematic') {
      this.cinemaFlybyValid = false;
      this.showBanner('KAMERA FILMOWA: POŚCIGI • ZWOLNIONE SKOKI • UJĘCIA [F8]', '#ffd23f', 2.6);
    } else if (this.cameraMode === 'cockpit') {
      this.showBanner('KAMERA KOKPIT: ZEGARY • KIEROWNICA • LUSTERKO', '#26e6ff', 2.4);
    }
  }

  private toggleCinematicCamera() {
    if (this.cameraMode === 'cinematic') {
      this.cameraMode = this.prevCameraBeforeCinematic === 'cinematic' ? 'chase' : this.prevCameraBeforeCinematic;
      this.cinemaFlybyValid = false;
      this.showBanner('KAMERA FILMOWA: WYŁĄCZONA', '#94a3b8', 1.4);
    } else {
      this.prevCameraBeforeCinematic = this.cameraMode;
      this.cameraMode = 'cinematic';
      this.cinemaShotTimer = 0;
      this.cinemaShotIdx = 0;
      this.cinemaFlybyValid = false;
      const ridingTwoWheeler = !!this.playerCar && isTwoWheelerKind(this.playerCar.config.kind);
      this.playerFoot.group.visible =
        (!this.playerCar && !this.playerHeli) ||
        (!!this.playerCar && (ridingTwoWheeler || true));
      if (this.fpWeaponRig) this.fpWeaponRig.visible = false;
      this.showBanner('KAMERA AKCJI [F6] • [F8] NASTĘPNE UJĘCIE • [I] POWTÓRKA', '#ffd23f', 2.8);
    }
  }

  private nextCinematicAngle() {
    if (this.cameraMode !== 'cinematic') {
      this.toggleCinematicCamera();
      return;
    }
    this.cinemaShotTimer = 0;
    this.cinemaShotIdx = (this.cinemaShotIdx + 1) % 6;
    this.cinemaFlybyValid = false;
    this.audio.playPickup('cash');
  }

  private bailOutOfHeli() {
    if (!this.playerHeli) return;
    const h = this.playerHeli;
    h.piloted = false;
    this.playerHeli = null;
    this.hasParachute = true;
    this.playerFootPos.set(
      h.pos.x - Math.cos(h.yaw) * 2.8,
      Math.max(0.5, h.pos.y - 0.6),
      h.pos.z + Math.sin(h.yaw) * 2.8,
    );
    this.footVelX = h.vel.x * 0.7;
    this.footVelY = Math.max(-4, h.vel.y * 0.4);
    this.footVelZ = h.vel.z * 0.7;
    this.playerFootYaw = h.yaw;
    this.skydiving = this.playerFootPos.y > 4.5;
    this.parachuteOpen = false;
    this.heliports.parachuteGroup.visible = false;
    if (this.playerFoot.group.children.indexOf(this.heliports.parachuteGroup) === -1) {
      this.playerFoot.group.add(this.heliports.parachuteGroup);
    }
    this.playerFoot.group.visible = true;
    this.playerFoot.group.position.copy(this.playerFootPos);
    this.audio.playCarDoor();
    this.showBanner(
      this.skydiving ? 'SKOK ZE ŚMIGŁOWCA! NACIŚNIJ [SPACJA], ABY OTWORZYĆ SPADOCHRON' : 'OPUSZCZONO ŚMIGŁOWIEC MAVERICK',
      '#26e6ff',
      2.6,
    );
  }

  private deployParachute() {
    if (!this.hasParachute || this.parachuteOpen) return;
    this.parachuteOpen = true;
    if (this.playerFoot.group.children.indexOf(this.heliports.parachuteGroup) === -1) {
      this.playerFoot.group.add(this.heliports.parachuteGroup);
    }
    this.heliports.parachuteGroup.visible = true;
    this.footVelY = Math.max(this.footVelY, -5.5);
    this.audio.playPickup('cash');
    this.showBanner('SPADOCHRON OTWARTY — PODZIWIAJ PANORAMĘ!', '#5ee68a', 2.0);
  }

  private handleEnterExitVehicle() {
    if (this.mode !== 'playing') return;

    // Instant [E] actions for synchronized multiplayer Bank Heist (unjam drill, pop LZ flare, board extraction chopper)
    const mpHeist = this.mp?.getHeist();
    if (mpHeist && mpHeist.phase !== 'lobby' && mpHeist.phase !== 'completed') {
      const selfId = this.mp.getSelfId();
      const me = mpHeist.members.find((m) => m.id === selfId);
      if (me) {
        const pPos = this.getPlayerPos();
        if (mpHeist.phase === 'drill_vault' && mpHeist.drillJammed) {
          if (Math.hypot(pPos.x - mpHeist.targetPos.x, pPos.z - mpHeist.targetPos.z) < 15.0) {
            this.mp.sendHeistAction(mpHeist.heistId, 'unjam_drill');
            this.mpUnjamHoldTimer = 0;
            this.spawnSparks(mpHeist.targetPos.x, 1.35, mpHeist.targetPos.z, 10);
            this.audio.playWheelTick();
            this.showBanner('🔧 WIERTŁO ODBLOKOWANE — WIERĆ DALEJ!', '#fbbf24', 2.2);
            return;
          }
        }
        const hx = mpHeist.heliExtraction;
        if ((mpHeist.phase === 'getaway' || mpHeist.phase === 'escape') && hx && hx.active && hx.status !== 'departed') {
          const distLz = Math.hypot(pPos.x - hx.x, pPos.z - hx.z);
          if (hx.status === 'inbound' && !hx.flareLit && distLz < hx.radius + 8) {
            this.mp.sendHeistAction(mpHeist.heistId, 'pop_flare');
            this.spawnSparks(hx.x, 0.7, hx.z, 12);
            this.audio.playCheckpointPass(false);
            return;
          }
          if (hx.status === 'hovering' && !me.escaped && distLz < hx.radius + 4) {
            this.mp.sendHeistAction(mpHeist.heistId, 'board_heli');
            this.mpHeliBoardTimer = 0;
            this.audio.playCarDoor();
            return;
          }
        }
      }
    }

    if (this.playerHeli) {
      const h = this.playerHeli;
      const padY = this.heliports.getPadGroundY(h.pos.x, h.pos.z, h.pos.y);
      const groundH = padY !== null ? h.pos.y - padY : h.pos.y;
      if (groundH > 5.0) {
        this.bailOutOfHeli();
        return;
      }
      h.piloted = false;
      this.playerHeli = null;
      this.playerFootPos.set(
        h.pos.x - Math.cos(h.yaw) * 2.8,
        padY !== null ? padY + 0.08 : 0,
        h.pos.z + Math.sin(h.yaw) * 2.8,
      );
      this.footVelX = 0;
      this.footVelY = 0;
      this.footVelZ = 0;
      this.skydiving = false;
      this.parachuteOpen = false;
      this.heliports.parachuteGroup.visible = false;
      this.playerFootYaw = h.yaw;
      this.playerFoot.group.visible = true;
      this.playerFoot.group.position.copy(this.playerFootPos);
      this.audio.playCarDoor();
      return;
    }

    if (this.playerCar) {
      // Safely exit vehicle checking left, right, rear, then front against building walls
      const car = this.playerCar;
      const cosY = Math.cos(car.yaw);
      const sinY = Math.sin(car.yaw);
      const offsets: Array<[number, number]> = [
        [-cosY * 2.25, sinY * 2.25],
        [cosY * 2.25, -sinY * 2.25],
        [-sinY * 3.1, -cosY * 3.1],
        [sinY * 3.1, cosY * 3.1],
      ];
      let exitX = car.pos.x + offsets[0][0];
      let exitZ = car.pos.z + offsets[0][1];
      for (const [ox, oz] of offsets) {
        const test = this.resolveBuildingCollision(car.pos.x + ox, car.pos.z + oz, 0.55);
        if (!test.hit) {
          exitX = test.x;
          exitZ = test.z;
          break;
        }
      }
      car.isPlayer = false;
      car.isParked = true;
      car.vx = 0;
      car.vz = 0;
      car.speed = 0;
      this.keys['w'] = false;
      this.keys['arrowup'] = false;
      this.lastDrivenCar = car;
      this.playerCar = null;
      this.playerSirenOn = false;
      this.driveByHoldTimer = 0;
      this.driveByRecoil = 0;
      if (this.driveByRig) this.driveByRig.visible = false;
      if (this.currentWeapon !== this.lastOnFootWeapon) {
        this.currentWeapon = this.lastOnFootWeapon;
        this.syncWeaponMeshes();
      }
      const gy = isOnSidewalk(exitX, exitZ) ? 0.24 : 0;
      this.playerFootPos.set(exitX, gy, exitZ);
      this.playerFootYaw = car.yaw;
      this.playerFoot.group.visible = true;
      this.playerFoot.group.position.copy(this.playerFootPos);
      this.playerFoot.group.rotation.set(0, this.playerFootYaw, 0);
      this.playerFoot.leftLeg.rotation.set(0, 0, 0);
      this.playerFoot.rightLeg.rotation.set(0, 0, 0);
      this.playerFoot.leftArm.rotation.set(0, 0, 0);
      this.playerFoot.rightArm.rotation.set(0, 0, 0);
      this.audio.playCarDoor();
      return;
    }

    if (this.transit?.getActiveVehicle()) {
      const out = this.transit.exit();
      this.playerFootPos.set(out.x, out.y, out.z);
      this.playerFootYaw = out.yaw;
      this.playerFoot.group.visible = true;
      this.playerFoot.group.position.copy(this.playerFootPos);
      this.audio.playCarDoor();
      this.showBanner('OPUSZCZONO KOMUNIKACJĘ MIEJSKĄ', '#5ee68a', 1.6);
      return;
    }

    // Check tram & elevated sky-rail metro boarding / elevator stations
    const nearTransit = this.transit?.getNearestBoardable(
      this.playerFootPos.x,
      this.playerFootPos.y,
      this.playerFootPos.z,
    );
    if (nearTransit) {
      this.transit.board(nearTransit.vehicle, nearTransit.stop);
      this.playerFoot.group.visible = false;
      this.audio.unlock();
      this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
      this.radio.onVehicleEnter({ isOpenCockpit: false });
      this.audio.playCarDoor();
      this.audio.playHorn();
      this.showBanner(
        `${nearTransit.vehicle.name} — [W/S] GAZ/HAMULEC • [Q/T] RADIO • [H] KLAKSON • [E] WYJŚCIE`,
        nearTransit.kind === 'tram' ? '#ff4fa8' : '#26e6ff',
        3.6,
      );
      return;
    }

    // Check Diamond Bank & Casino cooperative heist entrance or drill cooling
    if (this.bankHeist.getHudState().phase === 'drill') {
      if (this.bankHeist.coolOrUnjamDrill(this.heistCallbacks)) return;
    }
    if (this.bankHeist.isNearStart(this.playerFootPos.x, this.playerFootPos.y, this.playerFootPos.z, 6.8)) {
      this.bankHeist.startHeist(this.heistCallbacks);
      return;
    }

    // Check rooftop Maverick helicopter boarding
    const nearHeli = this.heliports.getNearestMaverick(
      this.playerFootPos.x,
      this.playerFootPos.y,
      this.playerFootPos.z,
      6.8,
    );
    if (nearHeli) {
      nearHeli.piloted = true;
      this.playerHeli = nearHeli;
      this.hasParachute = true;
      this.skydiving = false;
      this.parachuteOpen = false;
      this.heliports.parachuteGroup.visible = false;
      this.playerFoot.group.visible = false;
      this.audio.unlock();
      this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
      this.radio.onVehicleEnter({ isOpenCockpit: false });
      this.audio.playCarDoor();
      this.showBanner(
        nearHeli.isPolice
          ? `START: ${nearHeli.name} • [L] SZPERACZ • [O] POŚCIG POWIETRZNY • [F] SPADOCHRON`
          : `START: ${nearHeli.name} • [L] SZPERACZ • [O] MISJA POWIETRZNA • [F] SPADOCHRON`,
        nearHeli.isPolice ? '#38bdf8' : '#26e6ff',
        3.6,
      );
      return;
    }

    // Check Ammu-Nation gun shop entrance / shooting range
    if (this.ammuNation.isInsideRange(this.playerFootPos.x, this.playerFootPos.z) && !this.ammuNation.isNearShop(this.playerFootPos.x, this.playerFootPos.z, 4.8)) {
      const started = this.ammuNation.startRangeChallenge();
      if (started) {
        this.audio.playPickup('ammo');
        this.showBanner('STRZELNICA AMMU-NATION: WYZWANIE ROZPOCZĘTE — 30 SEKUND!', '#ffd23f', 2.4);
      }
      return;
    }
    if (this.ammuNation.isNearShop(this.playerFootPos.x, this.playerFootPos.z, 9.5)) {
      this.hud?.toggleAmmuNation();
      return;
    }

    // Check street-level elevator -> rooftop heliport
    const groundElev = this.heliports.getNearestGroundElevator(
      this.playerFootPos.x,
      this.playerFootPos.y,
      this.playerFootPos.z,
      5.2,
    );
    if (groundElev) {
      this.heliports.respawnPadMaverick(groundElev.id);
      this.hasParachute = true;
      this.playerFootPos.set(
        groundElev.padX - groundElev.padRadius * 0.55,
        groundElev.padY + 0.08,
        groundElev.padZ,
      );
      this.footVelX = 0;
      this.footVelY = 0;
      this.footVelZ = 0;
      this.skydiving = false;
      this.parachuteOpen = false;
      this.playerFoot.group.position.copy(this.playerFootPos);
      this.audio.playPickup('cash');
      this.showBanner(`WINDA: ${groundElev.name} • MAVERICK + SPADOCHRON GOTOWE!`, '#26e6ff', 3.4);
      return;
    }

    // Check rooftop elevator -> street level
    const topElev = this.heliports.getNearestTopElevator(
      this.playerFootPos.x,
      this.playerFootPos.y,
      this.playerFootPos.z,
      5.2,
    );
    if (topElev) {
      this.playerFootPos.set(topElev.elevX, isOnSidewalk(topElev.elevX, topElev.elevZ) ? 0.24 : 0, topElev.elevZ);
      this.footVelX = 0;
      this.footVelY = 0;
      this.footVelZ = 0;
      this.skydiving = false;
      this.parachuteOpen = false;
      this.heliports.parachuteGroup.visible = false;
      this.playerFoot.group.position.copy(this.playerFootPos);
      this.audio.playCarDoor();
      this.showBanner('POWRÓT NA POZIOM ULICY', '#82efff', 1.8);
      return;
    }

    // Find closest vehicle within stealing range
    const nearest = this.findNearestStealableVehicle(6.8);
    if (!nearest) return;
    this.enterVehicle(nearest);
  }

  onObjectSelectEnd(event: xb.SelectEvent) {
    if (this.mode !== 'playing' || this.playerCar) return;
    let obj: THREE.Object3D | null = event.target ?? null;
    let hitId: string | undefined;
    while (obj) {
      if (typeof obj.userData?.vehicleId === 'string') {
        hitId = obj.userData.vehicleId;
        break;
      }
      obj = obj.parent;
    }
    if (!hitId) return;
    const car = this.vehicles.find((v) => v.id === hitId);
    if (!car) return;
    const d = Math.hypot(car.pos.x - this.playerFootPos.x, car.pos.z - this.playerFootPos.z);
    if (d <= 7.5) {
      this.audio.unlock();
      this.enterVehicle(car);
    }
  }

  private spawnCarjackedDriver(car: VehicleEntity) {
    const rightX = Math.cos(car.yaw);
    const rightZ = -Math.sin(car.yaw);
    const doorX = car.pos.x - rightX * (isTwoWheelerKind(car.config.kind) ? 0.95 : 1.55);
    const doorZ = car.pos.z - rightZ * (isTwoWheelerKind(car.config.kind) ? 0.95 : 1.55);
    const gy = isOnSidewalk(doorX, doorZ) ? 0.24 : 0;
    const shirt = car.isPolice ? 0x1d2b44 : [0xd946ef, 0x3b82f6, 0xf59e0b, 0x10b981, 0xe11d48][Math.floor(Math.random() * 5)];
    const pants = car.isPolice ? 0x111827 : 0x263241;
    const skin = [0xf2c29b, 0xd99c72, 0xa86e46, 0x704224][Math.floor(Math.random() * 4)];
    const built = buildCharacterModel(shirt, pants, skin, false, {
      outfitStyle: car.isPolice ? 'suit' : 'jacket',
      hatStyle: car.isPolice ? 'cap' : Math.random() < 0.35 ? 'cap' : 'none',
      hatColor: car.isPolice ? 0x111827 : 0x334155,
      hasSunglasses: Math.random() < 0.45,
      heightScale: 0.97 + Math.random() * 0.08,
    });
    built.group.position.set(doorX, gy, doorZ);
    built.group.rotation.y = car.yaw - Math.PI * 0.5;
    this.add(built.group);

    // Push driver outward onto the asphalt with stumble / ragdoll tumble before scrambling up
    const personality = car.isPolice ? 'aggressive' : Math.random() < 0.45 ? 'aggressive' : 'cautious';
    const ejected: PedestrianEntity = {
      mesh: built.group,
      leftLeg: built.leftLeg,
      rightLeg: built.rightLeg,
      leftArm: built.leftArm,
      rightArm: built.rightArm,
      head: built.head,
      pos: new THREE.Vector3(doorX, gy + 0.18, doorZ),
      yaw: car.yaw - Math.PI * 0.5,
      targetYaw: Math.atan2(-rightX, -rightZ),
      speed: 2.2,
      baseSpeed: 2.2,
      walkPhase: 0,
      axis: 'z',
      dir: 1,
      laneCoord: doorX,
      lastTurnKey: '',
      aiState: personality === 'aggressive' ? 'angry' : 'flee',
      stateTimer: 3.5,
      archetype: car.isPolice ? 'business' : 'casual',
      personality,
      jaywalkCooldown: 20,
      fleeing: personality !== 'aggressive',
      fleeTimer: personality !== 'aggressive' ? 7.5 : 0,
      diveTimer: 0,
      diveDirX: -rightX,
      diveDirZ: -rightZ,
      diveSide: -1,
      cowerTimer: 0,
      angryTimer: personality === 'aggressive' ? 3.2 : 0,
      knockedDown: true,
      knockTimer: 1.55,
      ragVelX: -rightX * 4.4 + (Math.random() - 0.5) * 1.1,
      ragVelY: 2.4,
      ragVelZ: -rightZ * 4.4 + (Math.random() - 0.5) * 1.1,
      ragAngX: 1.8,
      ragAngY: (Math.random() - 0.5) * 3.5,
      ragAngZ: -2.4,
      ragBounces: 0,
      ragGrounded: false,
    };
    if (this.pedestrians.length > 260) {
      const oldest = this.pedestrians.shift();
      if (oldest) this.remove(oldest.mesh);
    }
    this.pedestrians.push(ejected);
    this.audio.playCrowdGasp();
    this.driftParticles?.spawnSmoke(doorX, gy + 0.35, doorZ, 0xdce2ec, 0.55, -rightX * 2.2, 0.9, -rightZ * 2.2, false, 0.48, 0.45);
    this.broadcastPanicEvent(car.pos, 26, -rightX, -rightZ, false);
  }

  private enterVehicle(car: VehicleEntity) {
    this.justEnteredCarAt = performance.now();
    const wasCivilianOrCop = !car.isParked || car.isPolice;
    const isHijack = wasCivilianOrCop && car.config.kind !== 'escooter';
    const twoWheeler = isTwoWheelerKind(car.config.kind);
    if (isHijack) {
      this.spawnCarjackedDriver(car);
      car.roll = -0.14; // physical suspension jolt as player drags driver out & slams door!
      const rightX = Math.cos(car.yaw);
      const rightZ = -Math.sin(car.yaw);
      this.carjackStartPos.copy(this.playerFootPos);
      this.carjackTargetPos.set(car.pos.x - rightX * (twoWheeler ? 0.55 : 0.9), car.pos.y + 0.1, car.pos.z - rightZ * (twoWheeler ? 0.55 : 0.9));
      this.carjackTimer = twoWheeler ? 0.34 : 0.50;
      this.carjackCar = car;
    } else {
      this.carjackTimer = 0;
      this.carjackCar = null;
    }
    car.isPlayer = true;
    car.isParked = false;
    car.waitingAtSignal = false;
    car.turnSignal = 0;
    car.plannedTurn = 0;
    if (car.turnSignalLeftMat) car.turnSignalLeftMat.emissiveIntensity = 0.12;
    if (car.turnSignalRightMat) car.turnSignalRightMat.emissiveIntensity = 0.12;
    this.playerCar = car;
    this.lastDrivenCar = car;
    this.playerSirenOn = false;
    this.camTrackYaw = car.yaw;
    this.camTrackInit = true;
    car.driftPoints = 0;
    car.driftMultiplier = 1;
    car.driftGraceTimer = 0;
    car.drifting = false;
    this.playerFoot.group.visible =
      isHijack ||
      (this.cameraMode !== 'fps' &&
        this.cameraMode !== 'cockpit' &&
        (twoWheeler || this.cameraMode !== 'hood'));
    this.lastOnFootWeapon = this.currentWeapon;
    if (this.currentWeapon !== 'unarmed' && !WEAPON_PRESETS[this.currentWeapon].driveBy) {
      this.currentWeapon = this.lastDriveByWeapon;
      this.reloading = false;
      this.reloadTimer = 0;
    } else if (this.currentWeapon === 'pistol' || this.currentWeapon === 'smg' || this.currentWeapon === 'grenade') {
      this.lastDriveByWeapon = this.currentWeapon;
    }
    this.syncWeaponMeshes();
    this.driveByHoldTimer = 0;
    this.audio.unlock();
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    this.radio.onVehicleEnter({ isOpenCockpit: twoWheeler });
    if (!twoWheeler) {
      this.audio.playCarDoor();
    }
    const isEmergencyVeh = car.isPolice || car.config.kind === 'ambulance';
    if (
      this.wantedLevel > 0 &&
      !this.wantedSpottedNow &&
      this.hotVehicleRef &&
      car !== this.hotVehicleRef &&
      !car.isPolice
    ) {
      this.cleanSwapBonusTimer = 18;
      this.hotVehicleRef = null;
      this.showBanner('CZYSTA ZMIANA AUTA — POLICJA ZMIESZANA! SZYBSZA UCIECZKA', '#38e8ff', 2.8);
    } else {
      this.showBanner(
        car.config.kind === 'escooter'
          ? `JAZDA: ${car.config.name} • [W/S] GAZ • [A/D] SKRĘT • [E] ZEJŚCIE`
          : twoWheeler
            ? `NA JEDNOŚLADZIE: ${car.config.name} • [SHIFT] NITRO • [E] ZEJŚCIE`
            : isEmergencyVeh
              ? `POJAZD SŁUŻBOWY: ${car.config.name} • [H] SYRENA • [PPM/LPM] STRZAŁ • [E] WYJŚCIE`
              : `UKRADZIONO: ${car.config.name} • [PPM] CEL • [LPM/F] DRIVE-BY • [TAB] KOŁO BRONI`,
        twoWheeler ? '#3eff8a' : isEmergencyVeh ? '#38bdf8' : '#ffca3a',
        2.8,
      );
    }
    if (car.config.kind === 'escooter') {
      return;
    }
    if (wasCivilianOrCop || car.isPolice) {
      this.raiseWantedLevel(car.isPolice ? 2 : 1, 'KRADZIEŻ POJAZDU! POLICJA W DRODZE!');
    } else if (!twoWheeler) {
      this.raiseWantedLevel(1, 'ZGŁOSZONO KRADZIEŻ AUTA!');
    }
  }

  private findNearestStealableVehicle(maxDist: number): VehicleEntity | null {
    const px = this.playerCar ? this.playerCar.pos.x : this.playerFootPos.x;
    const pz = this.playerCar ? this.playerCar.pos.z : this.playerFootPos.z;
    let best: VehicleEntity | null = null;
    let bestDist = maxDist;
    for (const v of this.vehicles) {
      if (v === this.playerCar) continue;
      const d = Math.hypot(v.pos.x - px, v.pos.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  private getScannerContext(): ScannerContext {
    const pPos = this.getPlayerPos();
    const loc = getLocationInfo(pPos.x, pPos.z);
    const yaw = this.playerHeli
      ? this.playerHeli.yaw
      : this.playerCar
        ? this.playerCar.yaw
        : this.playerFootYaw;
    const ny = ((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const heading =
      ny < Math.PI * 0.25 || ny >= Math.PI * 1.75
        ? 'SOUTH'
        : ny < Math.PI * 0.75
          ? 'EAST'
          : ny < Math.PI * 1.25
            ? 'NORTH'
            : 'WEST';
    const speedKmh = this.playerCar ? Math.abs(this.playerCar.speed) * 3.6 : 0;
    const policeCount = this.vehicles.filter((v) => v.isPolice && !v.isPlayer).length;
    const roadblockCount = this.roadblocks.getBlocks().filter((b) => b.intact).length;
    const turf = this.gangs?.getActiveWar() ?? null;
    return {
      wantedLevel: this.wantedLevel,
      x: pPos.x,
      z: pPos.z,
      streetName: loc.streetName,
      crossStreet: loc.crossStreet,
      districtName: loc.districtName,
      heading,
      speedKmh,
      inVehicle: !!this.playerCar,
      inAircraft: !!this.playerHeli || this.skydiving,
      policeCount,
      heliCount: this.helicopters.getActiveCount(),
      roadblockCount,
      heliSpotted: this.helicopters.isPlayerSpotted(),
      heistPhase: this.bankHeist?.getHudState().phase ?? 'idle',
      turfWarActive: !!turf,
      muted: this.audio.muted,
    };
  }

  private raiseWantedLevel(minAdd: number, reason: string, heatAmount?: number) {
    let bumped = false;
    const pPos = this.getPlayerPos();
    this.wantedLastCrime = reason;

    // Witness proximity multiplier: committing crimes near active police escalates heat faster
    let copNear = false;
    for (const v of this.vehicles) {
      if (v.isPolice && !v.isPlayer && Math.hypot(v.pos.x - pPos.x, v.pos.z - pPos.z) < 62) {
        copNear = true;
        break;
      }
    }

    if (this.wantedLevel < 5) {
      const prev = this.wantedLevel;
      let next = this.wantedLevel;
      if (prev === 0) {
        next = Math.min(5, Math.max(1, minAdd));
        this.crimeHeat = Math.min(95, heatAmount ?? 38);
      } else if (minAdd >= 2) {
        // Severe crimes (attacking police, RPGs, bank heists, stealing police car) raise stars immediately
        next = Math.min(5, prev + minAdd);
        this.crimeHeat = Math.min(95, this.crimeHeat + 35);
      } else {
        const gain = (heatAmount ?? 52) * (copNear ? 1.4 : 1.0);
        this.crimeHeat += gain;
        while (this.crimeHeat >= 100 && next < 5) {
          this.crimeHeat -= 100;
          next += 1;
        }
      }

      if (next >= 5) {
        next = 5;
        this.crimeHeat = 100;
      }

      // Enforce 2.5s cooldown between star upgrades unless extreme lethal escalation (minAdd >= 2)
      if (next > this.wantedLevel && this.wantedLevel > 0 && this.starUpgradeCooldown > 0 && minAdd < 2) {
        next = this.wantedLevel;
        this.crimeHeat = Math.min(95, this.crimeHeat);
      }

      if (next > this.wantedLevel) {
        this.wantedLevel = next;
        this.starUpgradeCooldown = 2.5;
        this.evadeDuration = 10 + next * 2.5;
        bumped = true;
        this.audio.playWantedUp();
        if (next >= 2 && this.policeHornCooldown <= 0) {
          this.audio.playPoliceHorn();
          this.policeHornCooldown = 3.2;
        }
        if (prev < 2 && next === 2) {
          this.showBanner(`★★ ${this.wantedLevel} — ${reason} • BLOKADY DROGOWE LSPD!`, '#ff7b4a', 3.2);
        } else if (prev < 3 && next === 3) {
          this.showBanner(`★★★ ${this.wantedLevel} — ${reason} • ŚMIGŁOWIEC, KOLCZATKI I OSTRZAŁ!`, '#ff5c5c', 3.4);
        } else if (prev < 4 && next === 4) {
          this.showBanner(`★★★★ ${this.wantedLevel} — ${reason} • CIĘŻKIE BLOKADY SWAT I SNAJPER!`, '#ff4848', 3.4);
        } else if (prev < 5 && next >= 5) {
          this.showBanner(`★★★★★ 5 — ${reason} • PEŁNA OBŁAWA • KONWÓJ SWAT I 2 ŚMIGŁOWCE!`, '#ff2b2b', 3.6);
        } else {
          this.showBanner(`★ ${this.wantedLevel} — ${reason}`, '#ff5c5c', 3.0);
        }
        if (next >= 2) {
          this.roadblocks.forceDeployNext();
        }
      }
    }
    this.evadeTimer = 0;
    this.wantedSpottedNow = true;
    this.lastSpottedX = pPos.x;
    this.lastSpottedZ = pPos.z;
    this.hasLastSpotted = true;
    this.spawnPoliceIfNeeded();
    if (bumped && this.wantedLevel >= 3) {
      this.spawnPoliceIfNeeded();
    }
    if (bumped && this.wantedLevel >= 5) {
      this.spawnPoliceIfNeeded();
    }
    this.scanner.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    this.scanner.reportCrime(reason, this.getScannerContext(), bumped);
  }

  private showBanner(text: string, color = '#fff', duration = 2.6) {
    this.bannerText = text;
    this.bannerColor = color;
    this.bannerTimer = duration;
  }

  private tryNpcHorn() {
    if (this.npcHornCooldown > 0) return;
    this.npcHornCooldown = 2.6 + Math.random() * 2.0;
    this.audio.playHorn();
  }

  private triggerPedRagdoll(
    p: PedestrianEntity,
    vx: number,
    vy: number,
    vz: number,
    spinMag = 8.0,
    knockDur = 3.8,
  ) {
    p.knockedDown = true;
    p.diveTimer = 0;
    p.cowerTimer = 0;
    p.startleTimer = 0;
    p.ragRecoverTimer = 0;
    p.knockTimer = knockDur;
    p.aiState = 'knocked';
    p.ragVelX = THREE.MathUtils.clamp(vx, -28, 28);
    p.ragVelY = THREE.MathUtils.clamp(vy, 0.8, 15.5);
    p.ragVelZ = THREE.MathUtils.clamp(vz, -28, 28);
    p.ragGrounded = false;
    p.ragBounces = 2;
    p.ragFaceDown = Math.random() > 0.45;
    p.ragLimbPhase = Math.random() * Math.PI * 2;
    // Randomize tumbled spin direction perpendicular to impact velocity for realistic hood-flip / cartwheel
    const speedXZ = Math.hypot(vx, vz) || 1;
    p.ragAngX = (Math.random() > 0.5 ? 1 : -1) * (0.55 + Math.random() * 0.65) * spinMag;
    p.ragAngY = (Math.random() - 0.5) * spinMag * 1.15;
    p.ragAngZ = (vz / speedXZ) * (Math.random() > 0.5 ? 1 : -1) * (0.4 + Math.random() * 0.55) * spinMag;
    // Asymmetric crumpled resting pose for arms & legs once the body settles on asphalt
    p.ragRestLArmX = -0.35 - Math.random() * 2.1;
    p.ragRestLArmZ = -0.45 - Math.random() * 1.25;
    p.ragRestRArmX = -0.25 - Math.random() * 2.15;
    p.ragRestRArmZ = 0.45 + Math.random() * 1.25;
    p.ragRestLLegX = (Math.random() - 0.5) * 0.9;
    p.ragRestLLegZ = -0.15 - Math.random() * 0.45;
    p.ragRestRLegX = (Math.random() - 0.5) * 0.95;
    p.ragRestRLegZ = 0.15 + Math.random() * 0.48;
  }

  private triggerPedDive(p: PedestrianEntity, dirX: number, dirZ: number, side: number) {
    const len = Math.hypot(dirX, dirZ) || 1;
    p.aiState = 'dive';
    p.diveTimer = 0.72;
    p.cowerTimer = 0;
    p.startleTimer = 0;
    p.diveDirX = dirX / len;
    p.diveDirZ = dirZ / len;
    p.diveSide = side >= 0 ? 1 : -1;
    p.fleeing = true;
    p.fleeTimer = 6.5;
    p.targetYaw = Math.atan2(p.diveDirX, p.diveDirZ);
  }

  private isPlayerSirenActive(): boolean {
    if (this.mode !== 'playing' || !this.playerCar) return false;
    const isEmergency = this.playerCar.isPolice || this.playerCar.config.kind === 'ambulance';
    if (!isEmergency) return false;
    return (
      this.playerSirenOn ||
      (this.playerCar.config.kind === 'ambulance' && this.missions.getActiveKind() === 'ambulance')
    );
  }

  private triggerHornOrSiren() {
    const activeTr = this.transit?.getActiveVehicle();
    if (activeTr) {
      if (activeTr.kind === 'tram') this.audio.playTramBell(true, 1.0);
      else this.audio.playHorn();
      this.scareNearbyPedestrians(activeTr.pos, 24);
      this.traffic?.onPlayerHorn(activeTr.pos, activeTr.yaw, this.vehicles);
      return;
    }
    if (!this.playerCar) return;
    if (this.playerCar.isPolice || this.playerCar.config.kind === 'ambulance') {
      this.playerSirenOn = !this.playerSirenOn;
      this.audio.playPoliceHorn();
      this.scareNearbyPedestrians(this.playerCar.pos, 28);
      this.showBanner(
        this.playerSirenOn
          ? 'SYRENA ALARMOWA: WŁĄCZONA [H] — RUCH USTĘPUJE!'
          : 'SYRENA ALARMOWA: WYŁĄCZONA [H]',
        this.playerSirenOn ? '#38bdf8' : '#94a3b8',
        2.0,
      );
      return;
    }
    this.audio.playHorn();
    this.scareNearbyPedestrians(this.playerCar.pos, 24);
    this.traffic?.onPlayerHorn(this.playerCar.pos, this.playerCar.yaw, this.vehicles);
  }

  private broadcastPanicEvent(
    origin: THREE.Vector3,
    radius: number,
    shotDirX: number,
    shotDirZ: number,
    scareCars: boolean,
    isSuppressed = false,
  ) {
    const hasDir = Math.hypot(shotDirX, shotDirZ) > 0.2;
    const sLen = hasDir ? Math.hypot(shotDirX, shotDirZ) : 1;
    const ndx = shotDirX / sLen;
    const ndz = shotDirZ / sLen;

    let panickedAny = false;
    for (const p of this.pedestrians) {
      if (p.knockedDown || p.aiState === 'dive') continue;
      const ox = p.pos.x - origin.x;
      const oz = p.pos.z - origin.z;
      const d = Math.hypot(ox, oz);
      if (d > radius) continue;

      panickedAny = true;
      p.fleeOriginX = origin.x;
      p.fleeOriginZ = origin.z;
      p.alertYaw = Math.atan2(-ox, -oz);
      p.conversePartnerIdx = undefined;
      if (p.phoneProp) p.phoneProp.visible = false;
      const pers = p.personality ?? 'cautious';

      if (hasDir && d < 38) {
        const fwd = ox * ndx + oz * ndz;
        const lat = ox * ndz - oz * ndx;
        if (fwd > 0.5 && Math.abs(lat) < 4.5) {
          // Directly in line of fire — dive sideways out of bullet path!
          const side = lat >= 0 ? 1 : -1;
          this.triggerPedDive(p, ndz * side, -ndx * side, side);
          continue;
        }
      }

      if (d < 15.0) {
        // Right next to gunfire/explosion: personality-weighted dive, cower, shield-backpedal, or shock-startle!
        const r = Math.random();
        if (r < (pers === 'bold' ? 0.55 : 0.36)) {
          this.triggerPedDive(p, ox, oz, Math.random() > 0.5 ? 1 : -1);
        } else if (r < (pers === 'cautious' ? 0.78 : 0.56)) {
          p.aiState = 'cower';
          p.cowerTimer = 2.0 + Math.random() * 1.6;
          p.fleeing = true;
          p.fleeTimer = 6.8;
          p.targetYaw = Math.atan2(ox, oz);
        } else if (r < 0.78) {
          p.aiState = 'shield';
          p.shieldTimer = 1.0 + Math.random() * 0.65;
          p.fleeing = true;
          p.fleeTimer = 6.4;
          p.targetYaw = Math.atan2(-ox, -oz);
        } else {
          p.startleTimer = 0.42 + Math.random() * 0.22;
          p.aiState = 'flee';
          p.fleeing = true;
          p.fleeTimer = 6.6;
          p.targetYaw = Math.atan2(ox, oz);
        }
      } else if (d < 34.0 && (pers === 'bold' || pers === 'distracted') && Math.random() < 0.24) {
        // Brief shocked onlooker gawk (staring / recording toward the gunfire before breaking into a sprint)
        p.aiState = 'gawk';
        p.gawkTimer = 1.3 + Math.random() * 1.1;
        p.fleeing = false;
        p.targetYaw = Math.atan2(-ox, -oz);
      } else {
        p.fleeing = true;
        p.aiState = 'flee';
        p.startleTimer = Math.random() < 0.52 ? 0.26 + Math.random() * 0.2 : 0;
        p.fleeTimer = Math.max(p.fleeTimer, 5.8 + Math.random() * 3.4);
        p.targetYaw = Math.atan2(ox, oz);
      }
    }

    if (panickedAny && scareCars) {
      this.audio.playCrowdGasp();
    }

    if (scareCars && this.traffic) {
      const pPos = this.getPlayerPos();
      const listenerYaw = this.playerCar
        ? this.playerCar.yaw
        : this.playerHeli
          ? this.playerHeli.yaw
          : this.playerFootYaw;
      this.traffic.onGunshot(
        origin,
        this.vehicles,
        radius,
        pPos,
        listenerYaw,
        (kind, pattern, dist, pan) => this.audio.playTrafficHorn(kind, pattern, dist, pan),
        isSuppressed,
      );
    }
  }

  private scareNearbyPedestrians(origin: THREE.Vector3, radius: number) {
    // Dedicated horn/reckless-honk reaction: jaywalkers jump back, cautious pedestrians scatter, bold/aggressive yell & wave!
    let reacted = false;
    for (const p of this.pedestrians) {
      if (p.knockedDown || p.aiState === 'dive') continue;
      const ox = p.pos.x - origin.x;
      const oz = p.pos.z - origin.z;
      const d = Math.hypot(ox, oz);
      if (d > radius) continue;
      reacted = true;
      p.fleeOriginX = origin.x;
      p.fleeOriginZ = origin.z;
      p.alertYaw = Math.atan2(-ox, -oz);
      p.conversePartnerIdx = undefined;
      const onRoad = !isOnSidewalk(p.pos.x, p.pos.z) || p.aiState === 'cross' || p.aiState === 'jaywalk';
      if (onRoad && d < 16) {
        // Scramble off the road immediately or dive laterally if extremely close
        if (d < 7.2) {
          this.triggerPedDive(p, ox, oz, Math.random() > 0.5 ? 1 : -1);
        } else {
          p.startleTimer = 0.28;
          p.aiState = 'flee';
          p.fleeing = true;
          p.fleeTimer = 3.8 + Math.random() * 1.5;
          p.targetYaw = Math.atan2(ox, oz);
        }
      } else if ((p.personality === 'aggressive' || p.personality === 'bold') && d < 18) {
        // Shake fist / shout angrily at the honking driver!
        p.aiState = 'angry';
        p.angryTimer = 1.6 + Math.random() * 0.9;
        p.targetYaw = Math.atan2(-ox, -oz);
        p.fleeing = false;
      } else if (d < 12) {
        p.aiState = 'shield';
        p.shieldTimer = 0.95;
        p.fleeing = true;
        p.fleeTimer = 3.2;
        p.targetYaw = Math.atan2(-ox, -oz);
      } else {
        p.fleeing = true;
        p.aiState = 'flee';
        p.fleeTimer = Math.max(p.fleeTimer, 3.4);
        p.targetYaw = Math.atan2(ox, oz);
      }
    }
    if (reacted) this.audio.playCrowdGasp();
  }

  private getNearestInteractablePedestrian(maxDist = 3.2): PedestrianEntity | null {
    if (this.mode !== 'playing' || this.playerCar || this.playerHeli || this.transit?.getActiveVehicle()) {
      return null;
    }
    const pPos = this.playerFootPos;
    let best: PedestrianEntity | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (!p.mesh.visible || p.knockedDown || (p.ragRecoverTimer ?? 0) > 0 || p.aiState === 'dive' || p.aiState === 'cower') {
        continue;
      }
      if (Math.abs(p.pos.y - pPos.y) > 1.8) continue;
      const d = Math.hypot(p.pos.x - pPos.x, p.pos.z - pPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private interactWithNearestPedestrian(): boolean {
    const ped = this.getNearestInteractablePedestrian(3.25);
    if (!ped) return false;
    const pPos = this.playerFootPos;
    ped.conversePartnerIdx = undefined;
    if (ped.phoneProp) ped.phoneProp.visible = false;
    ped.targetYaw = Math.atan2(pPos.x - ped.pos.x, pPos.z - ped.pos.z);

    if (ped.fleeing) {
      ped.aiState = 'shield';
      ped.shieldTimer = 1.05;
      ped.fleeOriginX = pPos.x;
      ped.fleeOriginZ = pPos.z;
      this.audio.playCrowdGasp();
      this.showBanner("PRZECHODZIEŃ: „Proszę, zostaw mnie w spokoju!”", '#ffbe2e', 1.8);
      return true;
    }

    if (ped.personality === 'aggressive') {
      ped.aiState = 'angry';
      ped.angryTimer = 1.85;
      ped.fleeOriginX = pPos.x;
      ped.fleeOriginZ = pPos.z;
      this.audio.playCrowdGasp();
      this.showBanner("PRZECHODZIEŃ: „Czego chcesz?! Idź dalej!”", '#ff875c', 1.9);
      return true;
    }

    ped.aiState = 'greet';
    ped.greetTimer = 2.4;
    const canReward = (ped.interactCooldown ?? 0) <= 0;
    if (canReward) {
      ped.interactCooldown = 10.0;
    }

    if (ped.archetype === 'tourist') {
      if (canReward) {
        const tip = 25 + Math.floor(Math.random() * 31);
        this.cash += tip;
        this.audio.playPickup('cash');
        this.showBanner(`TURYSTA: „Niesamowite miasto! Kawa na mój koszt!” (+$${tip})`, '#5ee68a', 2.2);
      } else {
        this.audio.playWheelTick();
        this.showBanner("TURYSTA: „Widziałeś zachód słońca na Ocean Beach?”", '#8ad4ff', 1.8);
      }
    } else if (ped.archetype === 'runner') {
      if (canReward && this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + 8);
        this.audio.playPickup('repair');
        this.showBanner("BIEGACZ: „Niezły sprint! Łap wodę!” (+8 HP)", '#5ee68a', 2.0);
      } else {
        this.audio.playWheelTick();
        this.showBanner("BIEGACZ: „Dzisiaj robię dyszkę wzdłuż promenady!”", '#8ad4ff', 1.8);
      }
    } else if (ped.archetype === 'business') {
      if (canReward && Math.random() < 0.45) {
        const tip = 30;
        this.cash += tip;
        this.audio.playPickup('cash');
        this.showBanner(`BIZNESMEN: „Gorący cynk na Diamond Bank. Masz +$${tip}.”`, '#ffd23f', 2.1);
      } else {
        this.audio.playWheelTick();
        this.showBanner("BIZNESMEN: „W Centrum mówią, że szykuje się kolejny wielki skok...”", '#ffd23f', 1.9);
      }
    } else {
      this.audio.playWheelTick();
      if (this.wantedLevel > 0) {
        this.showBanner("PRZECHODZIEŃ: „Uważaj! Policja przeczesuje tę przecznicę!”", '#ffbe2e', 1.9);
      } else if (this.currentWeapon !== 'unarmed') {
        this.showBanner("PRZECHODZIEŃ: „Hej, spokojnie... schowaj tę broń!”", '#ffd23f', 1.9);
      } else {
        const lines = [
          "PRZECHODZIEŃ: „Hej! Gorący dzień w Los Santos.”",
          "PRZECHODZIEŃ: „Widziałeś wczoraj nocne wyścigi pod palmami?”",
          "PRZECHODZIEŃ: „Słyszałem, że w dokach stoi szybka fura.”",
        ];
        this.showBanner(lines[Math.floor(Math.random() * lines.length)], '#c7e8ff', 1.9);
      }
    }
    return true;
  }

  private spawnPoliceIfNeeded() {
    const cops = this.vehicles.filter((v) => v.isPolice && !v.isPlayer);
    const activeCops = cops.length;
    const desiredByStar = [2, 3, 5, 6, 8, 10];
    const desired = desiredByStar[Math.min(5, Math.max(0, this.wantedLevel))];
    const pPos = this.getPlayerPos();
    if (activeCops >= desired) {
      // If wanted > 0 and all existing cruisers are far away, redeploy the farthest one closer to start the chase right away
      if (this.wantedLevel > 0 && cops.length > 0) {
        let nearestDist = Infinity;
        let farthestCop = cops[0];
        let farthestDist = -1;
        for (const c of cops) {
          const d = Math.hypot(c.pos.x - pPos.x, c.pos.z - pPos.z);
          if (d < nearestDist) nearestDist = d;
          if (d > farthestDist) {
            farthestDist = d;
            farthestCop = c;
          }
        }
        const redeployThresh = this.wantedLevel >= 4 ? 76 : 92;
        if (nearestDist > redeployThresh) {
          const nearbyRoads = ROAD_CENTERS.filter(
            (rc) => Math.abs(rc - pPos.x) < 120 || Math.abs(rc - pPos.z) < 120,
          );
          const road = (nearbyRoads.length > 0 ? nearbyRoads : ROAD_CENTERS)[0];
          const sx = road + 3.4;
          const sz = THREE.MathUtils.clamp(pPos.z + (Math.random() > 0.5 ? 62 : -62), -1110, 1110);
          if (Math.hypot(sx - pPos.x, sz - pPos.z) > 44) {
            const safeYaw = Math.atan2(pPos.x - sx, pPos.z - sz);
            const col = this.resolveVehicleBuildingCollision(sx, sz, safeYaw, farthestCop.config.width * 0.5, farthestCop.config.length * 0.5);
            farthestCop.pos.set(col.x, 0, col.z);
            farthestCop.yaw = safeYaw;
            farthestCop.speed = 20 + this.wantedLevel * 2;
            farthestCop.vx = Math.sin(safeYaw) * farthestCop.speed;
            farthestCop.vz = Math.cos(safeYaw) * farthestCop.speed;
            farthestCop.policeTactic = 'intercept';
          }
        }
      }
      return;
    }
    const pVelX = this.playerCar ? this.playerCar.vx : Math.sin(this.playerFootYaw) * 4;
    const pVelZ = this.playerCar ? this.playerCar.vz : Math.cos(this.playerFootYaw) * 4;
    const velLen = Math.hypot(pVelX, pVelZ);

    // Pick a road spot ~55-155m away near the player across the whole metropolis!
    const nearbyRoads = ROAD_CENTERS.filter(
      (rc) => Math.abs(rc - pPos.x) < 165 || Math.abs(rc - pPos.z) < 165,
    );
    const roadPool = nearbyRoads.length > 0 ? nearbyRoads : ROAD_CENTERS;
    const spawnSwat = this.wantedLevel >= 4 && (this.wantedLevel >= 5 ? activeCops % 2 === 0 : activeCops % 2 === 1);
    const setupUnit = (v: VehicleEntity, axis: 'x' | 'z', laneOff: number, road: number) => {
      v.isPolice = true;
      v.laneAxis = axis;
      v.laneCoord = road + laneOff;
      v.policeTactic = this.wantedLevel === 0 ? 'patrol' : 'intercept';
      const safe = this.resolveVehicleBuildingCollision(v.pos.x, v.pos.z, v.yaw, v.config.width * 0.5, v.config.length * 0.5);
      v.pos.x = safe.x;
      v.pos.z = safe.z;
      if (this.wantedLevel > 0) {
        v.speed = 16 + this.wantedLevel * 2;
        v.vx = Math.sin(v.yaw) * v.speed;
        v.vz = Math.cos(v.yaw) * v.speed;
      }
      if (spawnSwat) {
        v.isSwat = true;
        v.maxHealth = 185;
        v.health = 185;
      }
    };
    let fallbackSpot: { x: number; z: number; axis: 'x' | 'z'; road: number; laneOff: number } | null = null;
    for (let attempt = 0; attempt < 28; attempt++) {
      const axis: 'x' | 'z' = Math.random() > 0.5 ? 'z' : 'x';
      const road = roadPool[Math.floor(Math.random() * roadPool.length)];
      const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const laneOff = axis === 'z' ? (dir === 1 ? -3.4 : 3.4) : (dir === 1 ? 3.4 : -3.4);
      const baseAlong = axis === 'z' ? pPos.z : pPos.x;
      const along = THREE.MathUtils.clamp(baseAlong + (Math.random() > 0.5 ? 1 : -1) * (58 + Math.random() * 95), -1120, 1120);
      const sx = axis === 'z' ? road + laneOff : along;
      const sz = axis === 'z' ? along : road + laneOff;
      const dx = sx - pPos.x;
      const dz = sz - pPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 55 && dist < 165) {
        if (!fallbackSpot) fallbackSpot = { x: sx, z: sz, axis, road, laneOff };
        if (this.wantedLevel === 0 || velLen < 5 || (dx * pVelX + dz * pVelZ) / (dist * velLen) > 0.15) {
          const yaw =
            this.wantedLevel === 0
              ? axis === 'z'
                ? dir === 1
                  ? 0
                  : Math.PI
                : dir === 1
                  ? Math.PI / 2
                  : -Math.PI / 2
              : Math.atan2(pPos.x - sx, pPos.z - sz);
          const cop = this.createVehicle(
            'police',
            sx,
            sz,
            yaw,
            false,
            false,
            spawnSwat ? 0x0b0f17 : undefined,
            spawnSwat ? 'matte' : 'metallic',
          );
          setupUnit(cop, axis, laneOff, road);
          cop.laneDir = dir;
          return;
        }
      }
    }
    if (fallbackSpot) {
      const yaw = Math.atan2(pPos.x - fallbackSpot.x, pPos.z - fallbackSpot.z);
      const cop = this.createVehicle(
        'police',
        fallbackSpot.x,
        fallbackSpot.z,
        yaw,
        false,
        false,
        spawnSwat ? 0x0b0f17 : undefined,
        spawnSwat ? 'matte' : 'metallic',
      );
      setupUnit(cop, fallbackSpot.axis, fallbackSpot.laneOff, fallbackSpot.road);
    }
  }

  private getPlayerPos(): THREE.Vector3 {
    const tr = this.transit?.getActiveVehicle();
    if (tr) return tr.pos;
    if (this.playerHeli) return this.playerHeli.pos;
    return this.playerCar ? this.playerCar.pos : this.playerFootPos;
  }

  private restartGame() {
    // Clear dynamic entities
    for (const v of this.vehicles) this.remove(v.mesh);
    this.vehicles = [];
    for (const p of this.pedestrians) this.remove(p.mesh);
    this.pedestrians = [];
    for (const pk of this.pickups) this.remove(pk.mesh);
    this.pickups = [];
    for (const t of this.targets) this.remove(t.mesh);
    this.targets = [];
    this.driftParticles?.clear();

    this.cash = 2500;
    this.health = 100;
    this.armor = 50;
    this.nitro = 100;
    this.wantedLevel = 0;
    this.evadeTimer = 0;
    this.bustProgress = 0;
    this.crimeHeat = 0;
    this.wantedLastCrime = '';
    this.wantedSpottedNow = false;
    this.tirePunctureTimer = 0;
    this.tireSparkTimer = 0;
    this.hasLastSpotted = false;
    this.policeHornCooldown = 0;
    this.wasHeliSpotted = false;
    this.heliSpotBannerCooldown = 0;
    this.score = 0;
    this.heistsDone = 0;
    this.crimeCooldown = 0;
    this.recklessHeat = 0;
    this.mode = 'playing';
    this.timeScale = 1.0;
    this.slowMoActive = false;
    this.shootoutTimer = 0;
    this.cinemaRoll = 0;
    this.playerCar = null;
    if (this.playerHeli) {
      this.playerHeli.piloted = false;
      this.playerHeli = null;
    }
    this.hasParachute = false;
    this.skydiving = false;
    this.parachuteOpen = false;
    this.footVelX = 0;
    this.footVelY = 0;
    this.footVelZ = 0;
    this.heliports.parachuteGroup.visible = false;
    this.playerFoot.group.visible = this.cameraMode !== 'fps';
    this.camOrbitYaw = 0;
    this.camOrbitPitch = 0.24;
    this.camOnFootYaw = this.playerFootYaw;
    this.freeCamHoldTimer = 0;
    this.camLookInit = false;
    this.fpPitch = 0;
    this.fpRecoil = 0;
    this.policeFireCooldown = 0;
    this.weaponAmmo = { unarmed: 0, bat: 0, katana: 0, pistol: 12, smg: 32, shotgun: 8, rifle: 30, rpg: 3, grenade: 6 };
    this.currentWeapon = 'unarmed';
    this.lastOnFootWeapon = 'unarmed';
    this.previousWeapon = 'pistol';
    this.syncWeaponMeshes();
    this.reloading = false;
    this.reloadTimer = 0;
    this.mouseAimHeld = false;
    this.padAimHeld = false;
    this.aimHeld = false;
    this.lockOnManual = false;
    this.hasLockedTarget = false;
    this.shotSpreadBloom = 0;
    this.meleeSwingTimer = 0;
    this.combatTargetHud = null;
    this.muzzleFlash.visible = false;
    this.muzzleLight.intensity = 0;
    this.meleeSlashArc.visible = false;
    for (const sc of this.shellCasings) {
      this.remove(sc.mesh);
      sc.mesh.geometry.dispose();
      (sc.mesh.material as THREE.Material).dispose();
    }
    this.shellCasings = [];
    for (const gr of this.thrownGrenades) {
      this.remove(gr.mesh);
      gr.mesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry?.dispose();
          const mat = (child as THREE.Mesh).material;
          if (mat instanceof THREE.Material) mat.dispose();
        }
      });
    }
    this.thrownGrenades = [];
    for (const rk of this.rockets) {
      this.remove(rk.mesh);
      rk.mesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry?.dispose();
          const mat = (child as THREE.Mesh).material;
          if (mat instanceof THREE.Material) mat.dispose();
        }
      });
    }
    this.rockets = [];
    for (const sw of this.shockwaves) {
      this.remove(sw.mesh);
      this.remove(sw.ring);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
      sw.ring.geometry.dispose();
      (sw.ring.material as THREE.Material).dispose();
    }
    this.shockwaves = [];
    if (this.projectileLight) this.projectileLight.intensity = 0;
    if (this.explosionLight) this.explosionLight.intensity = 0;
    this.waypoint = null;
    this.waypointBeacon.visible = false;
    this.roadblocks.clearAll();
    this.helicopters.clearAll();
    this.airSupport.reset();
    this.gangs.reset();
    this.bankHeist.reset();
    this.missions.cancelContract(true);
    this.incomingCall = null;
    this.nextDynamicCallTimer = 18.0;
    this.clearRaceRivals();
    this.cleanupStoryEntities(false);
    this.storyDialogue = null;
    this.storyDialogueTimer = 0;
    if (this.transit?.getActiveVehicle()) this.transit.exit();
    this.stunts.reset();

    this.spawnInitialWorld();
    this.snapCameraBehindPlayer();
    this.showBanner('NOWA GRA — ODKRYWAJ ULICE I KRADNIJ AUTA [E / F]!', '#5ee68a', 3.4);
  }

  private applyDamage(amount: number) {
    if (this.mode !== 'playing') return;
    this.outOfCombatTimer = 0;
    const vehMult = this.playerCar && this.gangs ? this.gangs.getActivePerks().vehicleDmgMult : 1.0;
    const dmg = amount * vehMult;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.7);
      this.armor -= absorbed;
      this.health -= dmg - absorbed;
    } else {
      this.health -= dmg;
    }
    this.health = Math.max(0, this.health);
    if (this.health <= 0) {
      this.mode = 'wasted';
      this.audio.playEndSting('wasted');
    }
  }

  private spawnSmoke(x: number, y: number, z: number, color = 0xe8eaef, scale = 0.8, additive = false) {
    this.driftParticles?.spawnSmoke(x, y, z, color, scale, undefined, undefined, undefined, additive);
  }

  private spawnSparks(x: number, y: number, z: number, count = 6) {
    this.driftParticles?.spawnSparks(x, y, z, count);
  }

  private ensureColliderGrid() {
    const cols = this.city?.colliders;
    if (!cols) return;
    if (this.colliderGridCount === cols.length && this.colliderSeenStamp.length === cols.length) return;
    this.colliderGrid.clear();
    const cell = 64;
    for (let i = 0; i < cols.length; i++) {
      const b = cols[i];
      const cx0 = Math.floor(b.minX / cell);
      const cx1 = Math.floor(b.maxX / cell);
      const cz0 = Math.floor(b.minZ / cell);
      const cz1 = Math.floor(b.maxZ / cell);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const key = (cx + 1024) * 2048 + (cz + 1024);
          let bucket = this.colliderGrid.get(key);
          if (!bucket) {
            bucket = [];
            this.colliderGrid.set(key, bucket);
          }
          bucket.push(i);
        }
      }
    }
    this.colliderGridCount = cols.length;
    this.colliderSeenStamp = new Int32Array(cols.length);
    this.colliderStamp = 1;
  }

  private resolveBuildingCollision(x: number, z: number, radius: number): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    let hit = false;
    let nx = 0;
    let nz = 0;

    // Expanded world bounds (west/north/south hills + east beach shoreline)
    const minX = WORLD_MIN;
    const maxX = WORLD_MAX_X;
    const minZ = WORLD_MIN;
    const maxZ = WORLD_MAX_Z;
    if (x < minX) { x = minX; hit = true; nx = 1; }
    if (x > maxX) { x = maxX; hit = true; nx = -1; }
    if (z < minZ) { z = minZ; hit = true; nz = 1; }
    if (z > maxZ) { z = maxZ; hit = true; nz = -1; }

    this.ensureColliderGrid();
    const cell = 64;
    const cx0 = Math.floor((x - radius) / cell);
    const cx1 = Math.floor((x + radius) / cell);
    const cz0 = Math.floor((z - radius) / cell);
    const cz1 = Math.floor((z + radius) / cell);
    const stamp = ++this.colliderStamp;
    if (stamp > 2000000000) {
      this.colliderSeenStamp.fill(0);
      this.colliderStamp = 1;
    }
    const curStamp = this.colliderStamp;
    const rSq = radius * radius;
    const cols = this.city.colliders;

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const bucket = this.colliderGrid.get((cx + 1024) * 2048 + (cz + 1024));
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) {
          const i = bucket[k];
          if (this.colliderSeenStamp[i] === curStamp) continue;
          this.colliderSeenStamp[i] = curStamp;
          const b: AABB = cols[i];
          const closestX = x < b.minX ? b.minX : x > b.maxX ? b.maxX : x;
          const closestZ = z < b.minZ ? b.minZ : z > b.maxZ ? b.maxZ : z;
          const dx = x - closestX;
          const dz = z - closestZ;
          const distSq = dx * dx + dz * dz;
          if (distSq < rSq) {
            hit = true;
            if (distSq > 0.0001) {
              const d = Math.sqrt(distSq);
              nx = dx / d;
              nz = dz / d;
              x = closestX + nx * radius;
              z = closestZ + nz * radius;
            } else {
              // Inside box edge fallback
              const dl = Math.abs(x - b.minX);
              const dr = Math.abs(b.maxX - x);
              const dt = Math.abs(z - b.minZ);
              const db = Math.abs(b.maxZ - z);
              const m = Math.min(dl, dr, dt, db);
              if (m === dl) { x = b.minX - radius; nx = -1; }
              else if (m === dr) { x = b.maxX + radius; nx = 1; }
              else if (m === dt) { z = b.minZ - radius; nz = -1; }
              else { z = b.maxZ + radius; nz = 1; }
            }
          }
        }
      }
    }
    return { x, z, hit, nx, nz };
  }

  private getVehicleMass(kind: VehicleKind): number {
    switch (kind) {
      case 'escooter': return 0.28;
      case 'scooter': return 0.45;
      case 'motorcycle': return 0.72;
      case 'sports': return 1.45;
      case 'taxi': return 1.55;
      case 'muscle': return 1.65;
      case 'police': return 1.75;
      case 'suv': return 2.35;
      case 'ambulance': return 2.55;
      case 'bus': return 6.8;
      default: return 1.5;
    }
  }

  /**
   * Multi-point spine collision against city buildings & highway piers so long vehicles
   * (cars, SUVs, 11.4m buses) and fast motorcycles never clip nose/tail into walls.
   */
  private resolveVehicleBuildingCollision(
    x: number,
    z: number,
    yaw: number,
    halfW: number,
    halfL: number,
  ): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const r = Math.max(0.42, halfW * 0.94);
    const spine = Math.max(0, halfL - r * 0.85);
    const sampleCount = halfL > 3.6 ? 5 : spine > 0.15 ? 3 : 1;

    let curX = x;
    let curZ = z;
    let anyHit = false;
    let sumNx = 0;
    let sumNz = 0;

    for (let pass = 0; pass < 2; pass++) {
      let passHit = false;
      for (let s = 0; s < sampleCount; s++) {
        const frac = sampleCount === 1 ? 0 : (s / (sampleCount - 1)) * 2 - 1;
        const off = frac * spine;
        const sx = curX + fx * off;
        const sz = curZ + fz * off;
        const res = this.resolveBuildingCollision(sx, sz, r);
        if (res.hit) {
          curX += res.x - sx;
          curZ += res.z - sz;
          sumNx += res.nx;
          sumNz += res.nz;
          anyHit = true;
          passHit = true;
        }
      }
      if (!passHit) break;
    }

    const nLen = Math.hypot(sumNx, sumNz);
    return {
      x: curX,
      z: curZ,
      hit: anyHit,
      nx: nLen > 1e-4 ? sumNx / nLen : 0,
      nz: nLen > 1e-4 ? sumNz / nLen : 0,
    };
  }

  /**
   * Exact 2D Oriented Bounding Box (OBB) SAT intersection test in the XZ plane.
   * Returns minimum translation vector (nx, nz) pointing from A toward B, and penetration depth.
   */
  private testObbVsObb(
    ax: number,
    az: number,
    aYaw: number,
    aHW: number,
    aHL: number,
    bx: number,
    bz: number,
    bYaw: number,
    bHW: number,
    bHL: number,
  ): { hit: boolean; nx: number; nz: number; pen: number } | null {
    const dx = bx - ax;
    const dz = bz - az;
    const maxR = Math.hypot(aHW, aHL) + Math.hypot(bHW, bHL);
    if (dx * dx + dz * dz >= maxR * maxR) return null;

    const aFx = Math.sin(aYaw);
    const aFz = Math.cos(aYaw);
    const aRx = aFz;
    const aRz = -aFx;

    const bFx = Math.sin(bYaw);
    const bFz = Math.cos(bYaw);
    const bRx = bFz;
    const bRz = -bFx;

    let minPen = 1e9;
    let bestNx = 1;
    let bestNz = 0;

    // Test all 4 separating axes (A right, A forward, B right, B forward)
    for (let k = 0; k < 4; k++) {
      const ux = k === 0 ? aRx : k === 1 ? aFx : k === 2 ? bRx : bFx;
      const uz = k === 0 ? aRz : k === 1 ? aFz : k === 2 ? bRz : bFz;

      const projA = Math.abs(ux * aRx + uz * aRz) * aHW + Math.abs(ux * aFx + uz * aFz) * aHL;
      const projB = Math.abs(ux * bRx + uz * bRz) * bHW + Math.abs(ux * bFx + uz * bFz) * bHL;
      const dist = dx * ux + dz * uz;
      const pen = projA + projB - Math.abs(dist);
      if (pen <= 0) return null;
      if (pen < minPen) {
        minPen = pen;
        const sign = dist < 0 ? -1 : 1;
        bestNx = ux * sign;
        bestNz = uz * sign;
      }
    }

    return { hit: true, nx: bestNx, nz: bestNz, pen: minPen };
  }

  /**
   * Exact circle vs 2D OBB test in XZ plane. Returns push-out normal (nx, nz) from box toward circle.
   */
  private testObbVsCircle(
    cx: number,
    cz: number,
    r: number,
    bx: number,
    bz: number,
    bYaw: number,
    bHW: number,
    bHL: number,
  ): { hit: boolean; nx: number; nz: number; pen: number } | null {
    const dx = cx - bx;
    const dz = cz - bz;
    const maxR = Math.hypot(bHW, bHL) + r;
    if (dx * dx + dz * dz >= maxR * maxR) return null;

    const fx = Math.sin(bYaw);
    const fz = Math.cos(bYaw);
    const rx = fz;
    const rz = -fx;

    const localR = dx * rx + dz * rz;
    const localF = dx * fx + dz * fz;
    const clampedR = Math.max(-bHW, Math.min(bHW, localR));
    const clampedF = Math.max(-bHL, Math.min(bHL, localF));

    const diffR = localR - clampedR;
    const diffF = localF - clampedF;
    const dSq = diffR * diffR + diffF * diffF;
    if (dSq >= r * r) return null;

    if (dSq > 1e-6) {
      const d = Math.sqrt(dSq);
      const lnx = diffR / d;
      const lnz = diffF / d;
      return {
        hit: true,
        nx: lnx * rx + lnz * fx,
        nz: lnx * rz + lnz * fz,
        pen: r - d,
      };
    }

    // Circle center is inside OBB: push out through nearest face
    const penR = bHW - Math.abs(localR);
    const penF = bHL - Math.abs(localF);
    if (penR < penF) {
      const s = localR >= 0 ? 1 : -1;
      return { hit: true, nx: rx * s, nz: rz * s, pen: penR + r };
    }
    const s = localF >= 0 ? 1 : -1;
    return { hit: true, nx: fx * s, nz: fz * s, pen: penF + r };
  }

  private hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 16) return true;
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minZ = Math.min(z1, z2);
    const maxZ = Math.max(z1, z2);
    const invDx = Math.abs(dx) > 1e-5 ? 1 / dx : 1e9;
    const invDz = Math.abs(dz) > 1e-5 ? 1 / dz : 1e9;

    this.ensureColliderGrid();
    const cell = 64;
    const cx0 = Math.floor(minX / cell);
    const cx1 = Math.floor(maxX / cell);
    const cz0 = Math.floor(minZ / cell);
    const cz1 = Math.floor(maxZ / cell);
    const stamp = ++this.colliderStamp;
    if (stamp > 2000000000) {
      this.colliderSeenStamp.fill(0);
      this.colliderStamp = 1;
    }
    const curStamp = this.colliderStamp;
    const cols = this.city.colliders;

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const bucket = this.colliderGrid.get((cx + 1024) * 2048 + (cz + 1024));
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) {
          const i = bucket[k];
          if (this.colliderSeenStamp[i] === curStamp) continue;
          this.colliderSeenStamp[i] = curStamp;
          const b = cols[i];
          if (b.maxX < minX || b.minX > maxX || b.maxZ < minZ || b.minZ > maxZ) continue;
          const tx1 = (b.minX - x1) * invDx;
          const tx2 = (b.maxX - x1) * invDx;
          const tz1 = (b.minZ - z1) * invDz;
          const tz2 = (b.maxZ - z1) * invDz;
          const tmin = Math.max(Math.min(tx1, tx2), Math.min(tz1, tz2));
          const tmax = Math.min(Math.max(tx1, tx2), Math.max(tz1, tz2));
          if (tmax >= Math.max(0.05, tmin) && tmin <= 0.95) {
            return false;
          }
        }
      }
    }
    return true;
  }

  private detectInitialPerfMode(): 'eco' | 'balanced' | 'high' {
    try {
      const saved = localStorage.getItem('gtxr_perf_mode');
      if (saved === 'eco' || saved === 'balanced' || saved === 'high') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    const nav = navigator as Navigator & { deviceMemory?: number };
    const lowCores = (nav.hardwareConcurrency || 8) <= 4;
    const lowMem = (nav.deviceMemory ?? 8) <= 4;
    if (this.isSoftwareGl || lowCores || lowMem) {
      return 'eco';
    }
    return 'balanced';
  }

  private applyPerfMode(mode: 'eco' | 'balanced' | 'high', notify = false) {
    this.perfMode = mode;
    try {
      localStorage.setItem('gtxr_perf_mode', mode);
    } catch {
      // ignore storage errors
    }

    const dpr = window.devicePixelRatio || 1;
    const renderer = xb.core?.renderer;
    const camera = xb.core?.camera;

    if (mode === 'eco') {
      this.vehCullDist = 90;
      this.pedCullDist = 66;
      this.perfTierLevel = 2;
      if (renderer && renderer instanceof THREE.WebGLRenderer) {
        renderer.shadowMap.enabled = false;
        renderer.shadowMap.autoUpdate = false;
        if (!this.isInXRHeadset) renderer.setPixelRatio(Math.min(dpr, 0.85));
      }
      if (this.sunLight) this.sunLight.castShadow = false;
      if (camera) {
        camera.far = 820;
        camera.updateProjectionMatrix();
        this.postPass?.setCameraPlanes(camera.near, camera.far);
      }
      this.postPass?.setLowQuality(true);
      this.postPass?.setPerfTier(0.30);
      if (notify) this.showBanner('TRYB EKO (MAKS. PŁYNNOŚĆ)', '#86efac', 2.0);
    } else if (mode === 'balanced') {
      this.vehCullDist = 112;
      this.pedCullDist = 80;
      this.perfTierLevel = 1;
      if (renderer && renderer instanceof THREE.WebGLRenderer) {
        renderer.shadowMap.enabled = !this.isSoftwareGl;
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = !this.isSoftwareGl;
        if (!this.isInXRHeadset) renderer.setPixelRatio(Math.min(dpr, 1.0));
      }
      if (this.sunLight) {
        this.sunLight.castShadow = !this.isSoftwareGl;
        const sb = 24;
        this.sunLight.shadow.camera.left = -sb;
        this.sunLight.shadow.camera.right = sb;
        this.sunLight.shadow.camera.top = sb;
        this.sunLight.shadow.camera.bottom = -sb;
        this.sunLight.shadow.camera.far = 140;
        this.sunLight.shadow.radius = 1.6;
        this.sunLight.shadow.camera.updateProjectionMatrix();
        if (this.sunLight.shadow.mapSize.x !== 512) {
          this.sunLight.shadow.map?.dispose();
          this.sunLight.shadow.map = null;
          this.sunLight.shadow.mapSize.set(512, 512);
        }
      }
      if (camera) {
        camera.far = 1100;
        camera.updateProjectionMatrix();
        this.postPass?.setCameraPlanes(camera.near, camera.far);
      }
      this.postPass?.setLowQuality(this.isSoftwareGl);
      this.postPass?.setPerfTier(0.40);
      if (notify) this.showBanner('TRYB ZRÓWNOWAŻONY', '#7dd3fc', 2.0);
    } else {
      this.vehCullDist = 155;
      this.pedCullDist = 110;
      this.perfTierLevel = 0;
      if (renderer && renderer instanceof THREE.WebGLRenderer) {
        renderer.shadowMap.enabled = !this.isSoftwareGl;
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = !this.isSoftwareGl;
        if (!this.isInXRHeadset) renderer.setPixelRatio(Math.min(dpr, 1.35));
      }
      if (this.sunLight) {
        this.sunLight.castShadow = !this.isSoftwareGl;
        const sb = 32;
        this.sunLight.shadow.camera.left = -sb;
        this.sunLight.shadow.camera.right = sb;
        this.sunLight.shadow.camera.top = sb;
        this.sunLight.shadow.camera.bottom = -sb;
        this.sunLight.shadow.camera.far = 180;
        this.sunLight.shadow.radius = 2.0;
        this.sunLight.shadow.camera.updateProjectionMatrix();
        const targetSize = this.isSoftwareGl ? 512 : 1024;
        if (this.sunLight.shadow.mapSize.x !== targetSize) {
          this.sunLight.shadow.map?.dispose();
          this.sunLight.shadow.map = null;
          this.sunLight.shadow.mapSize.set(targetSize, targetSize);
        }
      }
      if (camera) {
        camera.far = 1800;
        camera.updateProjectionMatrix();
        this.postPass?.setCameraPlanes(camera.near, camera.far);
      }
      this.postPass?.setLowQuality(this.isSoftwareGl);
      this.postPass?.setPerfTier(0.85);
      if (notify) this.showBanner('TRYB WYSOKIEJ JAKOŚCI', '#fde68a', 2.0);
    }

    if (this.city) {
      const fp = this.getPlayerPos();
      this.city.updateLod(fp.x, fp.z, mode);
      this.lastCityLodMs = performance.now();
    }
  }

  private cyclePerfMode() {
    const next: 'eco' | 'balanced' | 'high' =
      this.perfMode === 'eco' ? 'balanced' : this.perfMode === 'balanced' ? 'high' : 'eco';
    this.applyPerfMode(next, true);
  }

  private updatePerformanceGovernor(nowMs: number, dt: number) {
    if (this.isSoftwareGl || this.perfMode !== 'balanced') return;
    if (this.lastPerfTickMs > 0) {
      const frameMs = nowMs - this.lastPerfTickMs;
      if (frameMs > 1 && frameMs < 150) {
        this.emaFrameMs = this.emaFrameMs * 0.85 + frameMs * 0.15;
      }
    }
    this.lastPerfTickMs = nowMs;
    if (this.perfWarmupFrames > 0) {
      this.perfWarmupFrames -= 1;
      return;
    }
    if (this.perfCooldownSec > 0) {
      this.perfCooldownSec = Math.max(0, this.perfCooldownSec - dt);
      return;
    }

    // React quickly to sustained <43 FPS (>23ms EMA) to keep gameplay smooth
    let nextTier = this.perfTierLevel;
    if (this.emaFrameMs > 23 && this.perfTierLevel < 2) {
      nextTier = (this.perfTierLevel + 1) as 0 | 1 | 2;
    } else if (this.emaFrameMs < 14 && this.perfTierLevel > 0) {
      nextTier = (this.perfTierLevel - 1) as 0 | 1 | 2;
    }
    if (nextTier === this.perfTierLevel) return;

    this.perfTierLevel = nextTier;
    this.perfCooldownSec = 1.8;
    const perfScalar = nextTier === 0 ? 0.62 : nextTier === 1 ? 0.42 : 0.30;
    this.postPass?.setPerfTier(perfScalar);
    this.postPass?.setLowQuality(nextTier >= 2);
    this.vehCullDist = nextTier === 0 ? 135 : nextTier === 1 ? 118 : 88;
    this.pedCullDist = nextTier === 0 ? 100 : nextTier === 1 ? 86 : 64;

    const renderer = xb.core?.renderer;
    if (renderer && renderer instanceof THREE.WebGLRenderer) {
      if (nextTier >= 2) {
        renderer.shadowMap.enabled = false;
        if (this.sunLight) this.sunLight.castShadow = false;
      } else {
        renderer.shadowMap.enabled = !this.isSoftwareGl;
        if (this.sunLight) this.sunLight.castShadow = !this.isSoftwareGl;
      }
      if (!this.isInXRHeadset && nextTier > 0) {
        const targetCap = nextTier === 1 ? 1.05 : 0.85;
        if (renderer.getPixelRatio() > targetCap + 0.04) {
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, targetCap));
        }
      }
    }
    if (this.city) {
      const fp = this.getPlayerPos();
      this.city.updateLod(fp.x, fp.z, nextTier >= 2 ? 'eco' : this.perfMode);
      this.lastCityLodMs = nowMs;
    }
  }

  private processGamepadInput(unscaledDt: number) {
    const pad = this.gamepad.poll();
    this.padState = pad;
    if (pad.justConnected) {
      this.audio.unlock();
      this.showBanner(`🎮 PAD PODŁĄCZONY: ${pad.name.toUpperCase()}`, '#5ee68a', 2.8);
    } else if (pad.justDisconnected) {
      this.padAimHeld = false;
      this.aimHeld = this.mouseAimHeld;
      this.showBanner('🎮 PAD ODŁĄCZONY', '#94a3b8', 2.0);
    }
    if (!pad.connected) {
      this.padAimHeld = false;
      this.aimHeld = this.mouseAimHeld;
      return;
    }

    if (pad.anyInputActive) {
      this.audio.unlock();
    }

    // Right Stick 360° camera look (or character preview orbit on select screen)
    if (Math.abs(pad.lookX) > 0 || Math.abs(pad.lookY) > 0) {
      const lookGain = unscaledDt * 880;
      this.applyCameraLookDelta(pad.lookX * lookGain, pad.lookY * lookGain);
    }

    if (this.mode === 'select') {
      if (pad.aJustPressed || pad.startJustPressed) {
        this.spawnIntoCity();
      }
      return;
    }

    if (this.mode !== 'playing') return;

    // LB: tap = quick cycle weapon, hold > 220ms = weapon wheel
    if (pad.lbJustPressed) {
      this.padLbPressedAt = performance.now();
      this.padWeaponWheelOpened = false;
    }
    if (pad.lbDown && !this.padWeaponWheelOpened && performance.now() - this.padLbPressedAt >= 220) {
      this.padWeaponWheelOpened = true;
      this.hud?.openWeaponWheel();
    }
    if (pad.lbJustReleased) {
      if (this.padWeaponWheelOpened || this.hud?.isWeaponWheelOpen()) {
        this.hud?.closeWeaponWheel(true);
      } else {
        this.quickCycleWeapon(1);
      }
      this.padWeaponWheelOpened = false;
    }

    if (this.hud?.isWeaponWheelOpen()) {
      const stickX = Math.abs(pad.lookX) > 0.35 ? pad.lookX : pad.moveX;
      const stickY = Math.abs(pad.lookY) > 0.35 ? pad.lookY : pad.moveY;
      if (Math.hypot(stickX, stickY) > 0.42) {
        // Right/Left stick radial weapon wheel selection (0 = top, clockwise)
        this.hud.selectWeaponWheelByAngle(Math.atan2(stickX, -stickY));
      }
      if (pad.dpadRightJustPressed) this.hud.cycleWeaponWheel(1);
      if (pad.dpadLeftJustPressed) this.hud.cycleWeaponWheel(-1);
      if (pad.aJustPressed) this.hud.closeWeaponWheel(true);
      if (pad.bJustPressed) this.hud.closeWeaponWheel(false);
      return;
    }

    // LT Aim / Lock-on while on foot
    const onFootNow = !this.playerCar && !this.playerHeli && !this.transit?.getActiveVehicle();
    const wantPadAim = onFootNow && pad.lt > 0.25;
    if (wantPadAim && !this.padAimHeld && this.hasLockedTarget) {
      this.audio.playTargetLock(true);
    }
    this.padAimHeld = wantPadAim;
    this.aimHeld = this.mouseAimHeld || this.padAimHeld;

    // Y (Triangle): Enter/Exit/Steal vehicle or bail out of helicopter
    if (pad.yJustPressed) {
      if (this.playerHeli) this.bailOutOfHeli();
      else this.handleEnterExitVehicle();
    }

    // A (Cross): Deploy parachute / Bank heist PIN crack
    if (pad.aJustPressed) {
      if (this.bankHeist.getHudState().phase === 'crack') {
        this.bankHeist.tryCrackVaultPin(this.heistCallbacks);
      } else if (this.skydiving && !this.parachuteOpen && this.hasParachute) {
        this.deployParachute();
      }
    }

    // B (Circle): Close open drawers, or Reload / cool drill on foot
    if (pad.bJustPressed) {
      if (this.hud?.isAmmuNationOpen()) this.hud.toggleAmmuNation(false);
      else if (this.hud?.isRadioWheelOpen()) this.hud.toggleRadioWheel(false);
      else if (this.hud?.isPhoneDrawerOpen()) this.hud.togglePhoneDrawer(false);
      else if (onFootNow) {
        if (this.bankHeist.getHudState().phase === 'drill') {
          this.bankHeist.coolOrUnjamDrill(this.heistCallbacks);
        } else {
          this.startReload();
        }
      }
    }

    // X (Square): Reload on foot, Heli spotlight, or quick swap weapon in vehicle
    if (pad.xJustPressed) {
      if (this.playerHeli) {
        this.toggleHeliSpotlight();
      } else if (this.playerCar) {
        this.quickSwapWeapon();
      } else if (this.bankHeist.getHudState().phase === 'drill') {
        this.bankHeist.coolOrUnjamDrill(this.heistCallbacks);
      } else {
        this.startReload();
      }
    }

    // RT: Single shot / melee press on foot
    if (pad.rtJustPressed && onFootNow) {
      this.tryFireWeapon();
    }

    // RB: Drive-by shot in car, or toggle manual lock-on on foot
    if (pad.rbJustPressed) {
      if (this.playerCar) {
        if (!WEAPON_PRESETS[this.currentWeapon].driveBy) {
          this.equipWeapon(this.lastDriveByWeapon);
        }
        this.tryFireWeapon();
      } else if (onFootNow) {
        this.lockOnManual = !this.lockOnManual;
        this.audio.playTargetLock(this.lockOnManual);
        this.showBanner(
          this.lockOnManual ? 'NAMIERZANIE CELU: WŁĄCZONE' : 'NAMIERZANIE CELU: WYŁĄCZONE',
          this.lockOnManual ? '#ff5ec4' : '#94a3b8',
          1.4,
        );
      }
    }

    // L3 (Left Stick click): Horn / Emergency Siren / Tram bell when driving
    if (pad.l3JustPressed && (this.playerCar || this.transit?.getActiveVehicle())) {
      this.triggerHornOrSiren();
    }

    // R3 (Right Stick click): Reset camera behind player
    if (pad.r3JustPressed) {
      this.camOrbitYaw = 0;
      this.camOrbitPitch = 0.24;
      this.freeCamHoldTimer = 0;
    }

    // Back / View: Cycle camera modes
    if (pad.backJustPressed) {
      this.cycleCamera();
    }

    // Start / Menu: Close open drawer or open Character customization menu
    if (pad.startJustPressed) {
      if (this.hud?.isAmmuNationOpen()) this.hud.toggleAmmuNation(false);
      else if (this.hud?.isRadioWheelOpen()) this.hud.toggleRadioWheel(false);
      else if (this.hud?.isPhoneDrawerOpen()) this.hud.togglePhoneDrawer(false);
      else this.openCharacterMenu();
    }

    // D-Pad: Left/Right = Radio station (in vehicle) or Weapon cycle (on foot), Down = Map, Up = Context/Phone
    if (pad.dpadRightJustPressed) {
      if (this.playerCar || this.playerHeli || this.transit?.getActiveVehicle()) this.switchRadio('next');
      else this.quickCycleWeapon(1);
    }
    if (pad.dpadLeftJustPressed) {
      if (this.playerCar || this.playerHeli || this.transit?.getActiveVehicle()) this.switchRadio('prev');
      else this.quickCycleWeapon(-1);
    }
    if (pad.dpadDownJustPressed) {
      this.hud?.toggleMapExpanded();
    }
    if (pad.dpadUpJustPressed) {
      if (this.incomingCall) {
        this.answerIncomingCall();
      } else {
        const pPos = this.getPlayerPos();
        const offer = this.missions.getNearestOffer(pPos.x, pPos.z, this.playerCar ? 9.5 : 6.2);
        if (offer) {
          this.acceptContract(offer.id);
        } else if (
          this.playerCar &&
          (this.playerCar.config.kind === 'taxi' || this.playerCar.config.kind === 'ambulance') &&
          !this.missions.hasActiveMission()
        ) {
          this.startVehicleSideMission(this.playerCar.config.kind);
        } else if (!this.playerCar && !this.playerHeli && !this.transit?.getActiveVehicle() && this.interactWithNearestPedestrian()) {
          // Interacted with nearby sidewalk pedestrian
        } else {
          this.hud?.togglePhoneDrawer();
        }
      }
    }
  }

  // IMPORTANT: XR Blocks passes timestamp_ms to update(), NOT deltaSeconds!
  // Always read xb.getDeltaTime() clamped to avoid huge jumps!
  update() {
    if (xb.core?.simulator?.simulatorScene?.visible) {
      xb.core.simulator.simulatorScene.visible = false;
    }
    const rawDt = xb.getDeltaTime();
    const unscaledDt = Math.min(0.05, Math.max(0.001, rawDt > 0 ? rawDt : 0.016));
    const frameNowMs = performance.now();
    this.updatePerformanceGovernor(frameNowMs, unscaledDt);
    // Throttled shadow map refresh (every 4th frame in balanced, every 2nd in high) cuts shadow GPU work by ~75%
    const rdrShadow = xb.core?.renderer;
    if (rdrShadow && rdrShadow instanceof THREE.WebGLRenderer && rdrShadow.shadowMap.enabled) {
      const shadowInterval = this.perfMode === 'high' ? 2 : 4;
      this.shadowFrameCounter = (this.shadowFrameCounter + 1) % shadowInterval;
      if (this.shadowFrameCounter === 0) {
        rdrShadow.shadowMap.needsUpdate = true;
      }
    }
    this.processGamepadInput(unscaledDt);

    // When Replay Playback or Freeze-Frame Drone is active, freeze gameplay physics cleanly and drive director camera
    if (this.replay?.isWorldFrozen()) {
      const rCtx = this.buildReplayContext();
      if (rCtx) {
        this.replay.update(unscaledDt, this.keys, rCtx);
      }
      return;
    }

    if (this.killCamTimer > 0) this.killCamTimer = Math.max(0, this.killCamTimer - unscaledDt);
    if (this.killCamCooldown > 0) this.killCamCooldown = Math.max(0, this.killCamCooldown - unscaledDt);
    if (this.headshotFlashTimer > 0) this.headshotFlashTimer = Math.max(0, this.headshotFlashTimer - unscaledDt);
    if (this.stuntLandedTimer > 0) {
      this.stuntLandedTimer = Math.max(0, this.stuntLandedTimer - unscaledDt);
      if (this.stuntLandedTimer === 0) this.stuntLandedPopup = null;
    }
    if (this.actionReplayPromptTimer > 0) {
      this.actionReplayPromptTimer = Math.max(0, this.actionReplayPromptTimer - unscaledDt);
      if (this.actionReplayPromptTimer === 0) this.actionReplayPromptText = '';
    }
    if (this.dynoRevTimer > 0) {
      this.dynoRevTimer = Math.max(0, this.dynoRevTimer - unscaledDt);
      if (this.playerCar && Math.abs(this.playerCar.speed) < 2) {
        const revWave = Math.sin(this.dynoRevTimer * 28) * 0.008 * this.dynoRevTimer;
        this.playerCar.roll = revWave;
        this.playerCar.pitch = THREE.MathUtils.damp(this.playerCar.pitch, -0.025 * this.dynoRevTimer, 8, unscaledDt);
      }
    }
    this.ammuNation?.update(unscaledDt, (hits, rewardCash, best) => {
      if (rewardCash > 0) {
        this.cash += rewardCash;
        this.score += hits * 40;
      }
      if (WEAPON_PRESETS[this.currentWeapon].kind === 'firearm') {
        this.weaponAmmo[this.currentWeapon] = this.getEffectiveMagSize(this.currentWeapon);
      }
      this.audio.playPickup('cash');
      this.showBanner(
        `STRZELNICA UKOŃCZONA: ${hits} TRAFIEŃ • +$${rewardCash}${best ? ' (NOWY REKORD!)' : ''}`,
        best ? '#ffd23f' : '#5ee68a',
        3.2,
      );
    });

    // Smooth bullet-time slow-motion on stunt jumps / high air OR cinematic kill cams!
    const isStuntAir =
      this.mode === 'playing' &&
      !!this.playerCar &&
      this.playerCar.airborne &&
      (!!this.playerCar.activeRampId || this.playerCar.jumpPeakY > 1.75);
    const wheelSlowMo = this.mode === 'playing' && !!this.hud?.isWeaponWheelOpen();
    const wantSlowMo =
      wheelSlowMo ||
      this.killCamTimer > 0 ||
      (isStuntAir && (this.cameraMode === 'cinematic' || this.playerCar!.jumpAirTime > 0.1));
    this.slowMoActive = wantSlowMo;
    const isRampApex = isStuntAir && !!this.playerCar?.activeRampId && Math.abs(this.playerCar.vy) < 6.5;
    const targetScale = wheelSlowMo
      ? 0.18
      : this.killCamTimer > 0
        ? 0.22
        : isRampApex
          ? 0.28
          : wantSlowMo
            ? 0.36
            : 1.0;
    this.timeScale = THREE.MathUtils.damp(this.timeScale, targetScale, wantSlowMo ? 12.0 : 5.5, unscaledDt);
    const dt = unscaledDt * this.timeScale;

    // Trigger instant Action Replay badge during thrilling high-speed police chases
    if (
      this.mode === 'playing' &&
      this.playerCar &&
      this.wantedLevel >= 1 &&
      Math.abs(this.playerCar.speed) > 28 &&
      this.actionReplayPromptTimer <= 0.2 &&
      this.replay?.hasFrames()
    ) {
      this.actionReplayPromptTimer = 4.5;
      this.actionReplayPromptText = `POŚCIG ${Math.round(Math.abs(this.playerCar.speed) * 3.6)} KM/H • POWTÓRKA AKCJI [I]`;
    }

    if (this.shootoutTimer > 0) this.shootoutTimer = Math.max(0, this.shootoutTimer - unscaledDt);
    if (this.mode === 'playing' && this.wantedLevel >= 2 && this.currentWeapon !== 'unarmed' && !this.playerCar) {
      let nearCop = 999;
      for (const v of this.vehicles) {
        if (!v.isPolice || v.isPlayer) continue;
        const d = Math.hypot(v.pos.x - this.playerFootPos.x, v.pos.z - this.playerFootPos.z);
        if (d < nearCop) nearCop = d;
      }
      if (nearCop < 36) this.shootoutTimer = Math.max(this.shootoutTimer, 1.5);
    }

    const nowSec = performance.now() * 0.001;
    if (this.mode === 'select') {
      if (!this.isDraggingCam) this.previewYaw += unscaledDt * 0.28;
      this.playerFoot.group.rotation.y = this.previewYaw;
      this.playerFoot.leftArm.rotation.z = -0.045;
      this.playerFoot.rightArm.rotation.z = 0.045;
      this.playerFoot.leftArm.rotation.x = Math.sin(nowSec * 1.45) * 0.025;
      this.playerFoot.rightArm.rotation.x = -Math.sin(nowSec * 1.45) * 0.025;
      this.updatePreviewStudioLights(true);
    }

    // Animate ocean shimmer, puddle wind ripples, shoreline surf wave, Ferris wheel, and tropical breeze palm sway
    this.waterOffset += dt * 0.032;
    this.textures.waterMap.offset.set(this.waterOffset, this.waterOffset * 0.55);
    if (this.city.puddleMat.bumpMap) {
      this.city.puddleMat.bumpMap.offset.set(nowSec * 0.026, nowSec * 0.017);
    }
    this.city.ferrisWheel.rotation.z += dt * 0.28;
    // Update dynamic day-night cycle, realistic shadow angle, rain, fog, wet asphalt, and live HDR IBL reflections
    const followPos = this.getPlayerPos();
    if (frameNowMs - this.lastCityLodMs >= 160) {
      this.lastCityLodMs = frameNowMs;
      const effectiveLodMode = this.perfMode === 'balanced' && this.perfTierLevel >= 2 ? 'eco' : this.perfMode;
      this.city.updateLod(followPos.x, followPos.z, effectiveLodMode);
    }
    this.env.update(dt, followPos);
    const envState = this.env.getState();
    if (this.volumetrics) {
      if (this.perfTierLevel >= 2) {
        this.volumetrics.group.visible = false;
      } else {
        const camPosNow = xb.core?.camera ? xb.core.camera.position : followPos;
        this.volumetrics.update(
          nowSec,
          this.city.skyUniforms.sunDir.value,
          camPosNow,
          followPos,
          envState.nightFactor,
          envState.rainIntensity,
          envState.fogIntensity,
        );
      }
    }
    if (this.envMaps && xb.core?.scene) {
      const nextBracket: 'day' | 'sunset' | 'night' =
        envState.nightFactor > 0.52 ? 'night' : envState.timeOfDay >= 8.2 && envState.timeOfDay <= 16.0 ? 'day' : 'sunset';
      if (nextBracket !== this.activeEnvBracket) {
        this.activeEnvBracket = nextBracket;
        xb.core.scene.environment = this.envMaps[nextBracket];
      }
    }

    // Dynamic coastal wind field driven by weather (lively ocean breeze -> strong tropical storm gusts!)
    const windBase =
      envState.weather === 'storm' ? 3.05 : envState.weather === 'rain' ? 2.15 : envState.weather === 'fog' ? 0.92 : 1.38;
    const windGust = windBase * (0.8 + 0.36 * Math.sin(nowSec * 0.62) + 0.18 * Math.sin(nowSec * 1.48));
    const windAngle = 0.52 + Math.sin(nowSec * 0.2) * 0.32;
    const wx = Math.cos(windAngle);
    const wz = Math.sin(windAngle);
    palmWindUniforms.uTime.value = nowSec;
    palmWindUniforms.uWindStrength.value = windGust;
    palmWindUniforms.uWindDir.value.set(wx, wz);
    this.audio.setRainAmbience(this.audio.muted ? 0 : envState.rainIntensity);
    if (this.postPass) {
      this.postPass.setEnvironmentState(
        envState.rainIntensity,
        envState.nightFactor,
        envState.lightningFlash,
        performance.now() * 0.001,
      );
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = '';
    }
    if (this.crimeCooldown > 0) this.crimeCooldown -= dt;
    if (this.missionRewardPopup) {
      this.missionRewardPopup.timeLeft -= dt;
      if (this.missionRewardPopup.timeLeft <= 0) {
        this.missionRewardPopup = null;
      }
    }

    // Dynamic incoming criminal heist / getaway phone calls & street contact alerts
    if (this.incomingCall) {
      this.incomingCall.timeLeft -= dt;
      if (this.incomingCall.timeLeft <= 0) {
        this.incomingCall = null;
        this.nextDynamicCallTimer = 38 + Math.random() * 22;
      }
    } else if (this.mode === 'playing' && !this.missions.hasActiveMission() && this.bankHeist.getHudState().phase === 'idle') {
      this.nextDynamicCallTimer -= dt;
      if (this.nextDynamicCallTimer <= 0) {
        const pPosNow = this.getPlayerPos();
        const districtNow = getLocationInfo(pPosNow.x, pPosNow.z).districtName;
        const asStreet = Math.random() < 0.36;
        const pickKind: 'heist' | 'getaway' = Math.random() < 0.55 ? 'heist' : 'getaway';
        const diffPick: 'street' | 'pro' | 'legendary' =
          this.cash > 25000 ? 'legendary' : this.cash > 8000 ? 'pro' : 'street';
        const offer = this.missions.buildInstantContactOffer(pPosNow.x, pPosNow.z, {
          channel: asStreet ? 'street' : 'phone',
          kind: pickKind,
          difficulty: diffPick,
          district: districtNow,
        });
        this.presentContactOffer(offer, true);
        this.nextDynamicCallTimer = 46 + Math.random() * 24;
      }
    }

    let driftAudioAmount = 0;
    let nitroActive = false;

    // Live synchronized 18.8s N-S / E-W intersection traffic lights with 1.0s all-red clearance phases
    this.trafficCycleTimer = (this.trafficCycleTimer + dt) % 18.8;
    const sigState = computeTrafficCycle(this.trafficCycleTimer);
    const nsSignal = sigState.ns;
    const ewSignal = sigState.ew;
    if (this.city?.trafficSignals) {
      const { ns, ew } = this.city.trafficSignals;
      ns.grnMat.emissiveIntensity = nsSignal === 'green' ? 5.5 : 0.12;
      ns.ambMat.emissiveIntensity = nsSignal === 'amber' ? 5.5 : 0.12;
      ns.redMat.emissiveIntensity = nsSignal === 'red' ? 5.5 : 0.12;
      ew.grnMat.emissiveIntensity = ewSignal === 'green' ? 5.5 : 0.12;
      ew.ambMat.emissiveIntensity = ewSignal === 'amber' ? 5.5 : 0.12;
      ew.redMat.emissiveIntensity = ewSignal === 'red' ? 5.5 : 0.12;
      if (ns.grnHaloMat) ns.grnHaloMat.opacity = nsSignal === 'green' ? 0.92 : 0.0;
      if (ns.ambHaloMat) ns.ambHaloMat.opacity = nsSignal === 'amber' ? 0.92 : 0.0;
      if (ns.redHaloMat) ns.redHaloMat.opacity = nsSignal === 'red' ? 0.92 : 0.0;
      if (ew.grnHaloMat) ew.grnHaloMat.opacity = ewSignal === 'green' ? 0.92 : 0.0;
      if (ew.ambHaloMat) ew.ambHaloMat.opacity = ewSignal === 'amber' ? 0.92 : 0.0;
      if (ew.redHaloMat) ew.redHaloMat.opacity = ewSignal === 'red' ? 0.92 : 0.0;
    }
    this.traffic?.updateVfx(dt);

    if (this.mode === 'playing') {
      const pad = this.padState;
      const trThrottle = Math.max(
        this.keys['w'] || this.keys['arrowup'] ? 1 : 0,
        pad ? Math.max(pad.rt, pad.moveY < -0.25 ? -pad.moveY : 0) : 0,
      );
      const trBrake = Math.max(
        this.keys['s'] || this.keys['arrowdown'] ? 1 : 0,
        pad ? Math.max(pad.lt, pad.moveY > 0.25 ? pad.moveY : 0) : 0,
      );
      const listenerPos = this.getPlayerPos();
      this.transit.update(dt, trThrottle, trBrake, {
        onRailClack: (tv, spdAbs) => {
          const d = tv.isPlayerControlled ? 0 : Math.hypot(tv.pos.x - listenerPos.x, tv.pos.z - listenerPos.z);
          const prox = tv.isPlayerControlled ? 1.0 : Math.max(0, 1 - d / 56);
          if (prox > 0.04) this.audio.playRailClack(spdAbs, prox);
        },
        onIntersectionApproach: (tv) => {
          const d = tv.isPlayerControlled ? 0 : Math.hypot(tv.pos.x - listenerPos.x, tv.pos.z - listenerPos.z);
          const prox = tv.isPlayerControlled ? 1.0 : Math.max(0, 1 - d / 68);
          if (prox > 0.05) this.audio.playTramBell(true, prox * 0.92);
        },
        onRailSqueal: (tv) => {
          const d = tv.isPlayerControlled ? 0 : Math.hypot(tv.pos.x - listenerPos.x, tv.pos.z - listenerPos.z);
          const prox = tv.isPlayerControlled ? 0.95 : Math.max(0, 1 - d / 52);
          if (prox > 0.05) this.audio.playRailSqueal(prox);
        },
      });
      const busSnapshots = this._busSnapshotsBuf;
      busSnapshots.length = 0;
      for (const bv of this.vehicles) {
        if (bv.config.kind === 'bus') {
          busSnapshots.push({ x: bv.pos.x, z: bv.pos.z, speed: bv.speed, isPlayer: bv === this.playerCar });
        }
      }
      this.transit.updateBusBoarding(dt, busSnapshots, (stopName) => {
        this.cash += 50;
        this.score += 25;
        this.showBanner(`PASAŻEROWIE WSIEDLI • ${stopName} +$50`, '#5ee6ff', 1.8);
      });
      if (this.raceSplitFlashTimer > 0) this.raceSplitFlashTimer = Math.max(0, this.raceSplitFlashTimer - dt);

      if (this.transit.getActiveVehicle()) {
        // Riding / driving tram or elevated sky-rail metro
      } else if (this.playerHeli) {
        this.updatePlayerHeli(this.playerHeli, dt);
      } else if (this.playerCar) {
        const res = this.updatePlayerCar(this.playerCar, dt);
        driftAudioAmount = res.driftAmount;
        nitroActive = res.nitroActive;
        this.gangs.ramCheck(
          this.playerCar.pos.x,
          this.playerCar.pos.y,
          this.playerCar.pos.z,
          this.playerCar.speed,
          2.2,
          this.gangCallbacks,
        );
        this.ramCheckStoryGuards(
          this.playerCar.pos.x,
          this.playerCar.pos.y,
          this.playerCar.pos.z,
          this.playerCar.speed,
          2.2,
        );
      } else {
        this.updatePlayerOnFoot(dt);
      }

      this.updateRaceRivals(dt);
      this.updateStoryEntities(dt, this.getPlayerPos());
      this.gangs.update(dt, this.getPlayerPos(), true, this.gangCallbacks);
      this.updateAerialPursuit(dt);
      this.heliports.update(
        dt,
        this.aerialPursuit?.active ? { x: this.aerialPursuit.x, z: this.aerialPursuit.z } : null,
      );
      this.bankHeist.update(dt, this.getPlayerPos(), true, this.heistCallbacks);
      this.updateTrafficAndPolice(dt, nsSignal, ewSignal);
      this.updateVehicleVsVehicleCollisions();
      this.updatePedestrians(dt, nsSignal, ewSignal);
      this.updatePickups(dt);
      this.updateWantedAndArrest(dt);
      const pR = this.playerCar ? this.playerCar.config.width * 0.65 : 0.65;
      const pSpdNow = this.playerCar ? Math.abs(this.playerCar.speed) : 0;
      const pDirX = this.playerCar && pSpdNow > 2
        ? this.playerCar.vx / pSpdNow
        : Math.sin(this.playerFootYaw);
      const pDirZ = this.playerCar && pSpdNow > 2
        ? this.playerCar.vz / pSpdNow
        : Math.cos(this.playerFootYaw);
      const rbHit = this.roadblocks.update(
        dt,
        this.wantedLevel,
        followPos.x,
        followPos.z,
        (bx, bz, heavy) => {
          this.audio.playCrash(heavy ? 0.95 : 0.75);
          this.cameraShake = Math.max(this.cameraShake, heavy ? 0.85 : 0.55);
          this.spawnSparks(bx, 0.85, bz, heavy ? 20 : 12);
          this.showBanner(
            heavy ? 'PRZEBITE CIĘŻKIE BLOKADY SWAT!' : 'PRZEBITE BLOKADY POLICYJNE!',
            '#ff8c42',
            1.9,
          );
        },
        pR,
        pSpdNow,
        pDirX,
        pDirZ,
        (dx, dz, heavy, hasSpikes) => {
          const dist = Math.hypot(dx - followPos.x, dz - followPos.z);
          if (dist < 110 && this.policeHornCooldown <= 0) {
            this.audio.playPoliceHorn();
            this.policeHornCooldown = 4.2;
            this.showBanner(
              heavy
                ? 'UWAGA: BLOKADA SWAT Z RADIOWOZAMI!'
                : hasSpikes
                  ? 'UWAGA: BLOKADA DROGOWA I KOLCZATKA!'
                  : 'UWAGA: BLOKADA DROGOWA LSPD!',
              '#ff6b4a',
              2.2,
            );
          }
        },
      );
      if (rbHit.spiked && this.playerCar) {
        this.tirePunctureTimer = 6.5;
        this.blowVehicleTire(this.playerCar, 0);
        this.blowVehicleTire(this.playerCar, 1);
        this.blowVehicleTire(this.playerCar, 2);
        this.blowVehicleTire(this.playerCar, 3);
        this.cameraShake = Math.max(this.cameraShake, 0.45);
        this.spawnSparks(rbHit.hitX, 0.25, rbHit.hitZ, 16);
        this.showBanner('PRZEBITE OPONY! (KOLCZATKA LSPD)', '#ff3b4a', 2.4);
      }
      if (rbHit.hit && this.playerCar) {
        const slowdown = rbHit.heavyHit ? 0.46 : 0.62;
        this.playerCar.vx *= slowdown;
        this.playerCar.vz *= slowdown;
        this.playerCar.speed *= slowdown;
        this.playerCar.health = Math.max(10, this.playerCar.health - (rbHit.heavyHit ? 12 : 6));
        this.raiseWantedLevel(
          1,
          rbHit.heavyHit ? 'STARANOWANO BLOKADĘ SWAT!' : 'PRZEBITO BLOKADĘ LSPD!',
          rbHit.heavyHit ? 65 : 42,
        );
      }
    } else if (this.mode === 'select') {
      // Animate ambient civilian traffic & walking pedestrians in the background while customizing character
      this.updateTrafficAndPolice(dt, nsSignal, ewSignal);
      this.updateVehicleVsVehicleCollisions();
      this.updatePedestrians(dt, nsSignal, ewSignal);
    }
    const heliSearchPos =
      this.wantedLevel > 0 && !this.wantedSpottedNow && this.hasLastSpotted
        ? this._heliSearchVec.set(this.lastSpottedX, 0, this.lastSpottedZ)
        : followPos;
    const playerAirborne = !!this.playerHeli || !!(this.playerCar?.airborne && this.playerCar.pos.y > 4);
    this.helicopters.update(
      dt,
      this.mode === 'playing' ? this.wantedLevel : 0,
      followPos,
      envState.nightFactor,
      envState.rainIntensity,
      (from, aimPos) => {
        if (this.mode !== 'playing') return;
        this.spawnTracer(from, aimPos, 0.032, 0xffb347, 0.14, 0.94);
        this.spawnFlash(from, 0.32, 0xffe6a8, 0.08, 0.95);
        this.audio.playGunshot('rifle');
        if (Math.random() < (this.wantedLevel >= 5 ? 0.5 : 0.34)) {
          if (this.playerCar) {
            this.playerCar.health = Math.max(10, this.playerCar.health - 4);
            this.spawnSparks(aimPos.x, Math.max(0.8, aimPos.y), aimPos.z, 5);
          } else {
            this.applyDamage(this.wantedLevel >= 5 ? 9 : 6);
          }
        }
      },
      heliSearchPos,
      playerAirborne,
    );
    this.airSupport.update(
      dt,
      this.mode === 'playing' ? this.wantedLevel : 0,
      followPos,
      () => this.helicopters.getDropAnchor(followPos),
      this.airSupportCallbacks,
    );

    this.driftParticles.update(dt, xb.core?.camera ?? null, envState.nightFactor, envState.rainIntensity);
    this.updateWreckageShards(dt);
    this.updateWorldEvents(dt);
    this.stunts.update(dt);

    // Update vehicle lights & visual mesh transforms with smart distance LOD culling (> 68m)
    const flash = Math.floor(performance.now() / 120) % 2 === 0;
    const nowT = performance.now() * 0.001;
    const hlOpacity = THREE.MathUtils.lerp(0.08, 0.54, Math.max(envState.lampLevel, envState.nightFactor, envState.rainIntensity * 0.72));
    const lightLodDistSq = 45 * 45;
    for (const v of this.vehicles) {
      const vdx = v.pos.x - followPos.x;
      const vdz = v.pos.z - followPos.z;
      const vDistSq = vdx * vdx + vdz * vdz;
      const maxVehDistSq = this.vehCullDist * this.vehCullDist;
      const isVisibleVeh =
        v === this.playerCar ||
        v.isPolice ||
        v === this.storyTargetVehicle ||
        v === this.worldEvent?.vehicle ||
        vDistSq <= maxVehDistSq;
      v.mesh.visible = isVisibleVeh;
      if (!isVisibleVeh) continue;

      if (v !== this.playerCar) {
        const targetVehY = isOnSidewalk(v.pos.x, v.pos.z) ? 0.24 : 0;
        v.pos.y = THREE.MathUtils.damp(v.pos.y, targetVehY, 16, dt);
      }
      v.mesh.position.set(v.pos.x, v.pos.y, v.pos.z);
      v.mesh.rotation.y = v.yaw;
      v.bodyPivot.rotation.z = v.roll;
      v.bodyPivot.rotation.x = v.pitch;
      if (v.npcRider) {
        v.npcRider.visible = !v.isPlayer && v.health > 0 && (!v.isParked || Math.abs(v.speed) > 0.35);
      }

      const nearLightLod = v === this.playerCar || vDistSq <= lightLodDistSq;
      if (v.headlightPools) {
        for (const hp of v.headlightPools) {
          hp.visible = nearLightLod;
          if (nearLightLod) {
            (hp.material as THREE.MeshBasicMaterial).opacity = hlOpacity;
          }
        }
      }
      if (v.brakeGlowPools) {
        for (const bp of v.brakeGlowPools) {
          bp.visible = nearLightLod;
        }
      }
      if (v.brakeGlowSprites) {
        for (const gs of v.brakeGlowSprites) {
          gs.visible = nearLightLod;
        }
      }
      if (v.underglowGroup) {
        v.underglowGroup.visible = v.neonColor !== null && nearLightLod;
      }

      if (v.neonColor !== null && v.underglowGroup?.visible && v.underglowPoolMat && v.underglowTubeMat) {
        let baseR = 0.15;
        let baseG = 0.9;
        let baseB = 1.0;
        if (v.neonColor === -1) {
          const hue = ((nowT * 0.42 + v.pos.x * 0.008) % 1 + 1) % 1;
          this.tmpNeonColor.setHSL(hue, 1.0, 0.54);
          baseR = this.tmpNeonColor.r;
          baseG = this.tmpNeonColor.g;
          baseB = this.tmpNeonColor.b;
        } else if (v.neonColor === -2) {
          const mix = 0.5 + 0.5 * Math.sin(nowT * 3.4);
          baseR = THREE.MathUtils.lerp(0.15, 1.0, mix);
          baseG = THREE.MathUtils.lerp(0.9, 0.18, mix);
          baseB = THREE.MathUtils.lerp(1.0, 0.77, mix);
        } else if (v.neonColor === -3) {
          const mix = 0.5 + 0.5 * Math.sin(nowT * 3.8);
          baseR = THREE.MathUtils.lerp(0.11, 1.0, mix);
          baseG = THREE.MathUtils.lerp(0.55, 0.48, mix);
          baseB = THREE.MathUtils.lerp(1.0, 0.09, mix);
        } else {
          this.tmpNeonColor.setHex(v.neonColor);
          baseR = this.tmpNeonColor.r;
          baseG = this.tmpNeonColor.g;
          baseB = this.tmpNeonColor.b;
        }

        const nMode = v.neonMode ?? 'steady';
        let pulseMul = 1.0;
        if (nMode === 'pulse') {
          pulseMul = 0.42 + 0.68 * (0.5 + 0.5 * Math.sin(nowT * 4.4));
        } else if (nMode === 'strobe') {
          const cyc = (nowT * 4.6) % 1;
          pulseMul = cyc < 0.2 || (cyc > 0.32 && cyc < 0.48) ? 1.4 : 0.15;
        }
        v.underglowPoolMat.color.setRGB(baseR * pulseMul, baseG * pulseMul, baseB * pulseMul);
        v.underglowPoolMat.opacity = THREE.MathUtils.clamp(0.56 * pulseMul, 0.08, 0.82);
        v.underglowTubeMat.color.setRGB(baseR * 1.95 * pulseMul, baseG * 1.95 * pulseMul, baseB * 1.95 * pulseMul);
        if (v === this.playerCar && this.playerUnderglowLight) {
          this.playerUnderglowLight.color.setRGB(baseR, baseG, baseB);
          this.playerUnderglowLight.position.set(v.pos.x, v.pos.y + 0.36, v.pos.z);
          this.playerUnderglowLight.intensity = THREE.MathUtils.clamp((this.hud?.isGarageDrawerOpen() ? 4.8 : 3.2) * pulseMul, 0.3, 6.2);
        }
      } else if (v === this.playerCar && this.playerUnderglowLight) {
        this.playerUnderglowLight.intensity = 0;
      }

      const isAmbulance = v.config.kind === 'ambulance';
      if ((v.isPolice || isAmbulance) && v.lightbarRed && v.lightbarBlue && v.lightbarGlowRed && v.lightbarGlowBlue) {
        const lightsOn = v.isPlayer
          ? this.isPlayerSirenActive() || !!this.keys['h']
          : isAmbulance
            ? !v.isParked
            : this.wantedLevel > 0 || this.recklessHeat >= 35;
        const rOn = lightsOn && flash;
        const bOn = lightsOn && !flash;
        v.lightbarRed.visible = true;
        v.lightbarBlue.visible = true;
        (v.lightbarRed.material as THREE.MeshStandardMaterial).emissiveIntensity = rOn ? 2.15 : 0.28;
        (v.lightbarBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = bOn ? 2.15 : 0.28;
        v.lightbarGlowRed.visible = rOn;
        v.lightbarGlowBlue.visible = bOn;
      }

      // Continuous progressive vehicle damage smoke, engine flames, sparks & critical burnout
      if (v.health > 0 && v.health < 62 && Math.hypot(v.pos.x - followPos.x, v.pos.z - followPos.z) < 95) {
        const hoodX = v.pos.x + Math.sin(v.yaw) * (v.config.length * 0.34);
        const hoodZ = v.pos.z + Math.cos(v.yaw) * (v.config.length * 0.34);
        const smokeRate = v.health < 30 ? 0.38 : 0.14;
        if (Math.random() < smokeRate) {
          const isCritical = v.health < 30;
          const smokeCol = isCritical ? 0x1d2026 : v.health < 45 ? 0x3b404a : 0x7b828e;
          this.driftParticles?.spawnSmoke(
            hoodX + (Math.random() - 0.5) * 0.55,
            v.pos.y + 0.92,
            hoodZ + (Math.random() - 0.5) * 0.55,
            smokeCol,
            isCritical ? 0.92 : 0.62,
            (Math.random() - 0.5) * 0.8,
            isCritical ? 2.6 : 1.7,
            (Math.random() - 0.5) * 0.8,
            false,
            0.72,
            0.65,
          );
          if (isCritical) {
            this.driftParticles?.spawnSmoke(
              hoodX + (Math.random() - 0.5) * 0.4,
              v.pos.y + 0.95,
              hoodZ + (Math.random() - 0.5) * 0.4,
              Math.random() < 0.4 ? 0xffd24d : 0xff5a1f,
              0.55 + Math.random() * 0.25,
              (Math.random() - 0.5) * 0.4,
              2.2,
              (Math.random() - 0.5) * 0.4,
              true,
              0.24,
              0.88,
            );
            if (Math.random() < 0.25) {
              this.spawnSparks(hoodX, v.pos.y + 0.9, hoodZ, 3);
            }
          }
        }
        // NPC cars with engine fire gradually burn down and detonate; player gets a dramatic warning
        if (v.health < 24 && this.mode === 'playing') {
          if (v !== this.playerCar) {
            v.health -= 4.2 * dt;
            if (v.health <= 0) {
              this.explodeVehicle(v);
              break;
            }
          }
        }
      }
    }

    // Proximity siren volume + dynamic wet-asphalt strobe reflection from nearest chasing cruiser
    let nearestCopDist = 999;
    let nearestCop: VehicleEntity | null = null;
    const pPos = this.getPlayerPos();
    if (this.wantedLevel > 0) {
      for (const v of this.vehicles) {
        if (!v.isPolice || v.isPlayer) continue;
        const d = Math.hypot(v.pos.x - pPos.x, v.pos.z - pPos.z);
        if (d < nearestCopDist) {
          nearestCopDist = d;
          nearestCop = v;
        }
      }
    }
    if (this.sirenLight) {
      if (this.isPlayerSirenActive() && this.playerCar && this.mode === 'playing') {
        this.sirenLight.position.set(this.playerCar.pos.x, this.playerCar.pos.y + 2.05, this.playerCar.pos.z);
        const altHex = this.playerCar.config.kind === 'ambulance' ? 0xdff5ff : 0x2288ff;
        this.sirenLight.color.setHex(flash ? 0xff2233 : altHex);
        this.sirenLight.intensity = 9.5;
      } else if (nearestCop && nearestCopDist < 70 && this.mode === 'playing') {
        this.sirenLight.position.set(nearestCop.pos.x, nearestCop.pos.y + 1.95, nearestCop.pos.z);
        this.sirenLight.color.setHex(flash ? 0xff2233 : 0x2288ff);
        this.sirenLight.intensity = 10.5 * (1 - nearestCopDist / 75);
      } else {
        this.sirenLight.intensity = 0;
      }
    }

    // Warm dynamic amber street-lamp light at the closest lamp post (throttled to eliminate per-frame full-map scan)
    if (this.nearestLampLight) {
      if (envState.lampLevel > 0.05 && this.city.streetLampPositions.length > 0) {
        this.lampSearchTimer -= unscaledDt;
        const movedFar =
          !this.hasCachedLamp ||
          Math.abs(followPos.x - this.cachedLampPos.x) > 12 ||
          Math.abs(followPos.z - this.cachedLampPos.z) > 12;
        if (this.lampSearchTimer <= 0 || movedFar) {
          this.lampSearchTimer = 0.18;
          let bestDistSq = Infinity;
          let bestLamp = this.city.streetLampPositions[0];
          const lamps = this.city.streetLampPositions;
          for (let i = 0; i < lamps.length; i++) {
            const lp = lamps[i];
            const dx = lp.x - followPos.x;
            const dz = lp.z - followPos.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestLamp = lp;
            }
          }
          this.cachedLampPos.set(bestLamp.x, 6.1, bestLamp.z);
          this.hasCachedLamp = true;
        }
        const lampPulse = 0.96 + 0.04 * Math.sin(nowSec * 3.7);
        this.nearestLampLight.position.copy(this.cachedLampPos);
        this.nearestLampLight.intensity = envState.lampLevel * 15.5 * lampPulse;
      } else {
        this.nearestLampLight.intensity = 0;
      }
    }

    // Dynamic player car headlights illuminating the road at dusk, night, rain, or fog
    if (this.carHeadlight) {
      const beamStrength = Math.max(envState.lampLevel, envState.rainIntensity * 0.65, envState.fogIntensity * 0.55);
      if (this.playerCar && this.mode === 'playing' && beamStrength > 0.08) {
        const yaw = this.playerCar.yaw;
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        this.carHeadlight.position.set(
          this.playerCar.pos.x + sinY * 2.1,
          this.playerCar.pos.y + 0.72,
          this.playerCar.pos.z + cosY * 2.1,
        );
        this.carHeadlight.target.position.set(
          this.playerCar.pos.x + sinY * 26.0,
          this.playerCar.pos.y - 0.8,
          this.playerCar.pos.z + cosY * 26.0,
        );
        this.carHeadlight.target.updateMatrixWorld();
        this.carHeadlight.intensity = beamStrength * 24.0;
      } else {
        this.carHeadlight.intensity = 0;
      }
    }
    const playerSirenProx = this.isPlayerSirenActive() ? 0.78 : 0;
    const copSirenProx = this.wantedLevel > 0 && nearestCopDist < 75 ? Math.max(0, 1 - nearestCopDist / 75) : 0;
    const sirenProx = Math.max(playerSirenProx, copSirenProx);
    const heliProx =
      this.playerHeli
        ? 0.72
        : this.helicopters.getActiveCount() > 0 && this.mode === 'playing'
          ? Math.max(0, 1 - this.helicopters.getClosestDistance() / 110)
          : 0;

    this.audio.updateContinuous(
      dt,
      !!this.playerCar && this.mode === 'playing',
      this.playerCar ? Math.abs(this.playerCar.speed) : 0,
      nitroActive,
      driftAudioAmount,
      this.mode === 'playing' ? sirenProx : 0,
      this.playerCar?.rpmNorm ?? 0.2,
      this.playerCar && this.mode === 'playing' ? this.curThrottleLoad : 0,
      this.playerCar?.config.kind ?? 'sports',
      this.playerCar && this.mode === 'playing' ? this.curTurboBoost : 0,
      envState.rainIntensity,
    );
    const activeTrAudio = this.transit.getActiveVehicle();
    let tramAudioKind: 'tram' | 'metro' | null = activeTrAudio ? activeTrAudio.kind : null;
    let tramAudioSpeed = activeTrAudio ? Math.abs(activeTrAudio.speed) : 0;
    let tramAudioProx = activeTrAudio ? 1.0 : 0;
    const tramLoad =
      activeTrAudio && (this.keys['w'] || this.keys['arrowup'] || this.keys['s'] || this.keys['arrowdown']) ? 1 : 0;
    if (!activeTrAudio && this.mode === 'playing') {
      for (const tv of this.transit.vehicles) {
        const d = Math.hypot(tv.pos.x - followPos.x, tv.pos.y - followPos.y, tv.pos.z - followPos.z);
        const prox = Math.max(0, 1 - d / 54);
        if (prox > tramAudioProx) {
          tramAudioProx = prox * 0.72;
          tramAudioKind = tv.kind;
          tramAudioSpeed = Math.abs(tv.speed);
        }
      }
    }
    this.audio.updateTransitAudio(
      dt,
      this.mode === 'playing' ? tramAudioKind : null,
      tramAudioSpeed,
      tramLoad,
      tramAudioProx,
    );
    this.audio.updateChopperRotor(dt, heliProx);
    this.radio.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    const activeTransitForRadio = this.transit?.getActiveVehicle() ?? null;
    const inAnyVehicleRadio = !!(this.playerCar || this.playerHeli || activeTransitForRadio);

    if (this.lastDrivenCar && (this.lastDrivenCar.health <= 0 || !this.vehicles.includes(this.lastDrivenCar))) {
      this.lastDrivenCar = null;
    }
    const extCar = !inAnyVehicleRadio && !this.radio.isPortable() ? this.lastDrivenCar : null;
    const extDist = extCar
      ? Math.hypot(extCar.pos.x - this.playerFootPos.x, extCar.pos.y - this.playerFootPos.y, extCar.pos.z - this.playerFootPos.z)
      : Infinity;
    const carExteriorActive =
      this.mode === 'playing' && !!extCar && extDist <= 52 && !this.radio.getState().isOff;

    const radioShouldPlay =
      this.mode === 'playing' &&
      (inAnyVehicleRadio || this.radio.isPortable() || carExteriorActive || !!this.hud?.isRadioWheelOpen());

    if (xb.core?.camera) {
      xb.core.camera.getWorldPosition(this._audioCamPos);
      xb.core.camera.getWorldDirection(this._audioCamFwd);
      this._audioCamUp.set(0, 1, 0).applyQuaternion(xb.core.camera.quaternion).normalize();
      this._audioCamRight.crossVectors(this._audioCamFwd, this._audioCamUp).normalize();

      let spMode: 'dashboard' | 'portable_3d' | 'car_exterior_3d' | 'off' = 'off';
      let srcX = this._audioCamPos.x;
      let srcY = this._audioCamPos.y;
      let srcZ = this._audioCamPos.z;
      let spDist = 0;
      this.curRadioSpatialHint = '';

      if (this.mode === 'playing') {
        if (inAnyVehicleRadio) {
          spMode = 'dashboard';
          const vYaw = this.playerCar
            ? this.playerCar.yaw
            : this.playerHeli
              ? this.playerHeli.yaw
              : (activeTransitForRadio?.yaw ?? this.playerFootYaw);
          const dashFwdX = Math.sin(vYaw);
          const dashFwdZ = Math.cos(vYaw);
          const dashRightX = Math.cos(vYaw);
          const dashRightZ = -Math.sin(vYaw);
          srcX = this._audioCamPos.x + dashFwdX * 0.58 + dashRightX * 0.22;
          srcY = this._audioCamPos.y - 0.14;
          srcZ = this._audioCamPos.z + dashFwdZ * 0.58 + dashRightZ * 0.22;
        } else if (carExteriorActive && extCar) {
          spMode = 'car_exterior_3d';
          srcX = extCar.pos.x;
          srcY = extCar.pos.y + 1.05;
          srcZ = extCar.pos.z;
          spDist = extDist;
          this.curRadioSpatialHint = `🔊 Z AUTA (${Math.round(extDist)}m)`;
        } else if (this.radio.isPortable() || this.hud?.isRadioWheelOpen()) {
          spMode = 'portable_3d';
          const fy = this.playerFootYaw;
          srcX = this.playerFootPos.x + Math.sin(fy) * 0.85 + Math.cos(fy) * 0.36;
          srcY = this.playerFootPos.y + 1.55;
          srcZ = this.playerFootPos.z + Math.cos(fy) * 0.85 - Math.sin(fy) * 0.36;
        }
      }
      this.curRadioSpatialMode = spMode;

      let ambientSource: { x: number; y: number; z: number; distance: number } | null = null;
      if (this.mode === 'playing' && !inAnyVehicleRadio) {
        let bestD = 44;
        let bestCar: VehicleEntity | null = null;
        for (const v of this.vehicles) {
          if (v === this.playerCar || v.health <= 0 || v.isParked) continue;
          const vd = Math.hypot(v.pos.x - this.playerFootPos.x, v.pos.z - this.playerFootPos.z);
          if (vd < bestD) {
            bestD = vd;
            bestCar = v;
          }
        }
        if (bestCar) {
          ambientSource = { x: bestCar.pos.x, y: bestCar.pos.y + 1.0, z: bestCar.pos.z, distance: bestD };
        }
      }

      const curVehicleSpeedKmh = activeTransitForRadio
        ? Math.abs(activeTransitForRadio.speed) * 3.6
        : this.playerHeli
          ? Math.hypot(this.playerHeli.vel.x, this.playerHeli.vel.z) * 3.6
          : this.playerCar
            ? Math.abs(this.playerCar.speed) * 3.6
            : 0;
      const curOpenCockpit = !!this.playerCar && isTwoWheelerKind(this.playerCar.config.kind);

      this.radio.updateSpatialAudio({
        listenerX: this._audioCamPos.x,
        listenerY: this._audioCamPos.y,
        listenerZ: this._audioCamPos.z,
        forwardX: this._audioCamFwd.x,
        forwardY: this._audioCamFwd.y,
        forwardZ: this._audioCamFwd.z,
        upX: this._audioCamUp.x,
        upY: this._audioCamUp.y,
        upZ: this._audioCamUp.z,
        sourceX: srcX,
        sourceY: srcY,
        sourceZ: srcZ,
        mode: spMode,
        distanceMeters: spDist,
        isOpenCockpit: curOpenCockpit,
        speedKmh: curVehicleSpeedKmh,
        ambientSource,
      });
    }

    const liveRadioCtx = {
      wantedLevel: this.wantedLevel,
      speedKmh: activeTransitForRadio
        ? Math.abs(activeTransitForRadio.speed) * 3.6
        : this.playerHeli
          ? Math.hypot(this.playerHeli.vel.x, this.playerHeli.vel.z) * 3.6
          : this.playerCar
            ? Math.abs(this.playerCar.speed) * 3.6
            : 0,
      inVehicle: inAnyVehicleRadio,
      timeLabel: envState.timeLabel,
      weatherLabel: envState.weatherLabel,
      district: this.getScannerContext().districtName,
    };
    this.radio.update(dt, radioShouldPlay, this.audio.muted, liveRadioCtx);
    this.scanner.connect(this.audio.getContext(), this.audio.getMasterGain(), this.audio.getNoiseBuffer());
    this.scanner.update(dt, this.getScannerContext(), this.mode === 'playing');
    this.updateMultiplayerState(unscaledDt, nitroActive);

    const rCtxLive = this.buildReplayContext();
    if (this.mode === 'playing' && rCtxLive) {
      this.ensureReplayDirector().recordSample(dt, rCtxLive);
    }

    if (this.replay?.isDroneLiveActive() && rCtxLive) {
      this.replay.update(unscaledDt, this.keys, rCtxLive);
    } else if (!this.isInXRHeadset) {
      this.updateChaseCamera(unscaledDt);
    }

    // Update live first-person cockpit dashboard, gauges, steering wheel & rearview mirror
    const ridingTwoWheelerNow = !!this.playerCar && isTwoWheelerKind(this.playerCar.config.kind);
    const cockpitActive =
      this.mode === 'playing' &&
      this.cameraMode === 'cockpit' &&
      !!this.playerCar &&
      !ridingTwoWheelerNow &&
      !this.playerHeli;
    // Sync visible player character seated cleanly on motorcycles/scooters AND inside all cars/buses!
    if (this.playerCar && this.playerFoot && this.carjackTimer <= 0) {
      const c = this.playerCar;
      const sinY = Math.sin(c.yaw);
      const cosY = Math.cos(c.yaw);
      const steerArmShift = THREE.MathUtils.clamp(c.steerAngle * 0.28, -0.22, 0.22);

      if (ridingTwoWheelerNow) {
        const showRider = this.cameraMode !== 'fps' && this.cameraMode !== 'cockpit';
        this.playerFoot.group.visible = showRider;
        if (showRider) {
          const isEsc = c.config.kind === 'escooter';
          const isScoot = c.config.kind === 'scooter';
          // Pelvis in buildCharacterModel sits at local y=0.82; align cleanly onto saddle (y=0.75-0.80) or e-scooter deck
          const seatY = isEsc ? 0.17 : isScoot ? -0.02 : -0.01;
          const seatBack = isEsc ? -0.06 : isScoot ? -0.28 : -0.24;
          const leanShift = Math.sin(c.roll) * (isEsc ? 0.12 : 0.08);
          this.playerFoot.group.position.set(
            c.pos.x + sinY * seatBack - cosY * leanShift,
            c.pos.y + seatY,
            c.pos.z + cosY * seatBack + sinY * leanShift,
          );
          this.playerFoot.group.rotation.order = 'YXZ';
          this.playerFoot.group.rotation.set(
            c.pitch * 0.55 + (isEsc ? 0.05 : isScoot ? 0.08 : 0.24),
            c.yaw,
            c.roll * 0.92,
          );
          if (isEsc) {
            this.playerFoot.leftLeg.rotation.set(0.06, 0, 0.03);
            this.playerFoot.rightLeg.rotation.set(-0.10, 0, -0.03);
            this.playerFoot.leftArm.rotation.set(-0.82 + steerArmShift, 0, 0.06);
            this.playerFoot.rightArm.rotation.set(-0.82 - steerArmShift, 0, -0.06);
          } else if (isScoot) {
            this.playerFoot.leftLeg.rotation.set(-1.05, 0, 0.07);
            this.playerFoot.rightLeg.rotation.set(-1.05, 0, -0.07);
            this.playerFoot.leftArm.rotation.set(-0.98 + steerArmShift, 0, 0.10);
            this.playerFoot.rightArm.rotation.set(-0.98 - steerArmShift, 0, -0.10);
          } else {
            // Sportbike tuck: legs straddling fuel tank/pegs, hands gripping clip-on handlebars
            this.playerFoot.leftLeg.rotation.set(-0.84, 0, 0.24);
            this.playerFoot.rightLeg.rotation.set(-0.84, 0, -0.24);
            this.playerFoot.leftArm.rotation.set(-1.18 + steerArmShift, 0, 0.14);
            this.playerFoot.rightArm.rotation.set(-1.18 - steerArmShift, 0, -0.14);
          }
        }
      } else {
        // Seated visibly inside the car / SUV / taxi / police / ambulance / bus driver's seat!
        const showDriver = this.cameraMode !== 'fps' && this.cameraMode !== 'cockpit' && this.cameraMode !== 'hood';
        this.playerFoot.group.visible = showDriver;
        if (showDriver) {
          const kind = c.config.kind;
          const isBusCar = kind === 'bus';
          const isSuvCar = kind === 'suv' || kind === 'ambulance';
          const isSportCar = kind === 'sports';
          // In car local space, +X = driver right (wait: vehicle faces +Z, so local -X is left-hand driver seat: -0.35!)
          // World right vector of car facing (sinY, cosY) is (cosY, -sinY), so local X = driverSide maps to (+cosY*driverSide, -sinY*driverSide)
          const driverSide = isBusCar ? -0.78 : -0.35;
          const seatFwd = isBusCar ? c.config.length * 0.5 - 1.35 : isSportCar ? -0.06 : isSuvCar ? 0.04 : 0.0;
          // Player head sits at local y ~ 1.62; position so head & shoulders sit naturally inside the cabin greenhouse
          const seatY = isBusCar ? 0.68 : isSportCar ? -0.26 : isSuvCar ? -0.06 : -0.16;
          this.playerFoot.group.position.set(
            c.pos.x + sinY * seatFwd + cosY * driverSide,
            c.pos.y + seatY,
            c.pos.z + cosY * seatFwd - sinY * driverSide,
          );
          this.playerFoot.group.rotation.order = 'YXZ';
          this.playerFoot.group.rotation.set(c.pitch * 0.45 + 0.06, c.yaw, c.roll * 0.85);
          // Seated car driver posture with hands actively turning the steering wheel
          this.playerFoot.leftLeg.rotation.set(-1.32, 0, 0.06);
          this.playerFoot.rightLeg.rotation.set(-1.32, 0, -0.06);
          this.playerFoot.leftArm.rotation.set(-1.06 + steerArmShift * 1.15, 0, 0.14);
          this.playerFoot.rightArm.rotation.set(-1.06 - steerArmShift * 1.15, 0, -0.14);
        }
      }
    }
    for (const v of this.vehicles) {
      if (v === this.playerCar) {
        v.bodyPivot.visible = !cockpitActive;
      } else if (!v.bodyPivot.visible) {
        v.bodyPivot.visible = true;
      }
    }
    if (cockpitActive && this.playerCar && xb.core?.camera) {
      const rs = this.radio.getState();
      const spdKmh = Math.abs(this.playerCar.speed) * 3.6;
      const gNow =
        this.playerCar.currentGear ??
        (this.playerCar.speed < -0.5 ? -1 : spdKmh < 1 ? 0 : Math.min(6, Math.max(1, Math.floor(spdKmh / 24) + 1)));
      const rpmNorm =
        this.playerCar.rpmNorm ?? THREE.MathUtils.clamp(((spdKmh % 28) / 28) * 0.65 + (spdKmh / 180) * 0.45, 0.08, 0.98);
      const rdr = xb.core.renderer instanceof THREE.WebGLRenderer ? xb.core.renderer : null;
      this.cockpit.update(xb.core.camera, rdr, xb.core.scene, true, {
        speedKmh: spdKmh,
        rpmNorm,
        gear: gNow,
        nitro: this.nitro,
        health: this.playerCar.health,
        steerAngle: this.playerCar.steerAngle,
        radioStation: rs.stationName,
        radioTrack: rs.trackTitle,
        sirenOn: this.wantedLevel > 0 || this.isPlayerSirenActive(),
        carYaw: this.playerCar.yaw,
        carPos: this.playerCar.pos,
      });
    } else if (xb.core?.camera) {
      this.cockpit.update(xb.core.camera, null, xb.core.scene, false, null);
    }

    // Drive next-gen post-processing motion blur, chromatic aberration & sun-axis anamorphic flare
    if (this.postPass && this.perfMode !== 'eco') {
      const car = this.playerCar;
      const absCarSpeed = car ? Math.abs(car.speed) : 0;
      const heliSpeed = this.playerHeli ? Math.hypot(this.playerHeli.vel.x, this.playerHeli.vel.z) : 0;
      const spdNorm = car
        ? THREE.MathUtils.clamp((absCarSpeed - 4) / 44, 0, 1)
        : this.playerHeli
          ? THREE.MathUtils.clamp((heliSpeed - 8) / 42, 0, 0.85)
          : 0;
      const driftExitKick = car && (car.driftBoostTimer ?? 0) > 0 ? 0.58 : 0;
      const nitroTarget = nitroActive ? 1 : driftExitKick;
      this.smoothedNitro = THREE.MathUtils.damp(this.smoothedNitro, nitroTarget, nitroActive ? 9.5 : 4.8, dt);

      // Compute extreme drifting intensity & tangential slide direction (only kicks in on real high-speed slides!)
      let targetDriftBlur = 0;
      let targetDriftDir = 0;
      if (car && !car.airborne && absCarSpeed > 10.5) {
        const slip = car.slipAngle ?? 0;
        const absSlip = Math.abs(slip);
        const speedGate = THREE.MathUtils.smoothstep(absCarSpeed, 10.5, 28);
        const slipFactor = THREE.MathUtils.smoothstep(absSlip, 0.14, 0.58);
        const rawDrift = Math.max(
          car.drifting ? slipFactor : 0,
          THREE.MathUtils.clamp((driftAudioAmount - 0.30) / 0.70, 0, 1) * slipFactor,
        );
        targetDriftBlur = THREE.MathUtils.clamp(rawDrift * speedGate, 0, 1);
        targetDriftDir = THREE.MathUtils.clamp(-slip * 2.2, -1, 1);
      }
      this.smoothedDriftBlur = THREE.MathUtils.damp(
        this.smoothedDriftBlur,
        targetDriftBlur,
        targetDriftBlur > this.smoothedDriftBlur ? 9.5 : 4.4,
        dt,
      );
      this.smoothedDriftDir = THREE.MathUtils.damp(this.smoothedDriftDir, targetDriftDir, 7.5, dt);

      const cam = xb.core?.camera;
      let sunU = 0.5;
      let sunV = 0.72;
      let sunVisible = 0;
      if (cam) {
        cam.getWorldDirection(_vecA);
        const curCamYaw = Math.atan2(_vecA.x, _vecA.z);
        let dYaw = curCamYaw - this.prevCamYaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.prevCamYaw = curCamYaw;
        const targetTurn = THREE.MathUtils.clamp((dYaw / Math.max(dt, 0.008)) * 0.42, -1, 1);
        this.smoothedTurnBlur = THREE.MathUtils.damp(this.smoothedTurnBlur, targetTurn, 10, dt);

        // Project sky sun direction through camera frustum for volumetric sun shafts & optical ghosts
        const sunDir = this.city.skyUniforms.sunDir.value;
        this.sunProj.copy(sunDir).multiplyScalar(500).add(cam.position);
        const inFront = sunDir.dot(_vecA);
        if (inFront > -0.18 && sunDir.y > -0.16) {
          this.sunProj.project(cam);
          if (inFront < 0.04) {
            this.sunProj.x = -this.sunProj.x * 1.4;
            this.sunProj.y = Math.max(this.sunProj.y, 0.35);
          }
          sunU = this.sunProj.x * 0.5 + 0.5;
          sunV = this.sunProj.y * 0.5 + 0.5;
          const offEdge = Math.max(Math.abs(this.sunProj.x), Math.abs(this.sunProj.y));
          sunVisible = THREE.MathUtils.clamp(1.0 - THREE.MathUtils.smoothstep(offEdge, 1.05, 2.35), 0, 1)
            * THREE.MathUtils.smoothstep(inFront, -0.18, 0.38);
        }
      }
      this.postPass.setMotionAndSun(
        spdNorm,
        this.smoothedNitro,
        this.smoothedTurnBlur,
        sunU,
        sunV,
        sunVisible,
        this.city.skyUniforms.sunDir.value.y,
        this.smoothedDriftBlur,
        this.smoothedDriftDir,
      );
    }

    // Build HUD snapshot + update floating entry beacon on nearest vehicle
    const nearestSteal = !this.playerCar ? this.findNearestStealableVehicle(6.8) : null;
    if (nearestSteal && this.mode === 'playing') {
      this.targetMarker.visible = true;
      const bob = Math.sin(performance.now() * 0.006) * 0.18;
      this.targetMarker.position.set(nearestSteal.pos.x, 2.35 + bob, nearestSteal.pos.z);
      this.targetMarker.rotation.y += dt * 2.4;
    } else {
      this.targetMarker.visible = false;
    }

    const speedKmh = this.playerCar ? Math.abs(this.playerCar.speed) * 3.6 : 0;
    const gear = this.playerCar
      ? (this.playerCar.currentGear ??
          (this.playerCar.speed < -0.5 ? -1 : (speedKmh < 1 ? 0 : Math.min(6, Math.max(1, Math.floor(speedKmh / 24) + 1)))))
      : 0;

    // Combat timers, target lock-on scanner, muzzle glow, melee slash fade, shell casings, rockets & auto-fire
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.fireStanceTimer > 0) this.fireStanceTimer = Math.max(0, this.fireStanceTimer - dt);
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer -= dt;
    if (this.policeFireCooldown > 0) this.policeFireCooldown -= dt;
    if (this.policeHornCooldown > 0) this.policeHornCooldown -= dt;
    if (this.heliSpotBannerCooldown > 0) this.heliSpotBannerCooldown -= dt;
    this.shotSpreadBloom = Math.max(0, this.shotSpreadBloom - dt * 2.1);
    this.fpRecoil = THREE.MathUtils.damp(this.fpRecoil, 0, 14, dt);
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleFlash.visible = false;
    }
    if (this.muzzleLight.intensity > 0.01) {
      this.muzzleLight.intensity = THREE.MathUtils.damp(this.muzzleLight.intensity, 0, 28, dt);
      if (this.muzzleLight.intensity <= 0.05) this.muzzleLight.intensity = 0;
    }
    // Smooth snappy car-jack crouch-lunge animation into driver's seat (immediately interruptible when accelerating!)
    if (this.carjackTimer > 0 && this.carjackCar) {
      this.carjackTimer = Math.max(0, this.carjackTimer - dt);
      const t = 1 - Math.min(1, this.carjackTimer / 0.50);
      const pad = this.padState;
      const accelerating = !!(
        this.keys['w'] ||
        this.keys['arrowup'] ||
        this.keys[' '] ||
        (pad && (pad.rt > 0.25 || pad.moveY < -0.25))
      );
      this.playerFoot.group.position.lerpVectors(this.carjackStartPos, this.carjackTargetPos, t);
      this.playerFoot.group.rotation.y = this.carjackCar.yaw + Math.sin(t * Math.PI) * 0.45;
      this.playerFoot.group.rotation.x = Math.sin(t * Math.PI) * 0.36;
      this.playerFoot.rightArm.rotation.x = -1.4 * Math.sin(t * Math.PI);
      this.playerFoot.group.visible =
        this.cameraMode !== 'fps' && this.cameraMode !== 'cockpit' && this.cameraMode !== 'hood';
      if (this.carjackTimer <= 0 || (accelerating && t > 0.35)) {
        this.carjackTimer = 0;
        this.playerFoot.group.rotation.x = 0;
        this.carjackCar = null;
      }
    }
    if (this.driveByHoldTimer > 0) this.driveByHoldTimer = Math.max(0, this.driveByHoldTimer - dt);
    this.driveByRecoil = THREE.MathUtils.damp(this.driveByRecoil, 0, 18, dt);
    if (this.driveByRig) {
      const showDriveBy =
        this.mode === 'playing' &&
        !!this.playerCar &&
        (this.aimHeld || this.driveByHoldTimer > 0) &&
        (this.currentWeapon === 'pistol' || this.currentWeapon === 'smg' || this.currentWeapon === 'grenade');
      this.driveByRig.visible = showDriveBy;
      if (showDriveBy && this.playerCar) {
        const car = this.playerCar;
        const cam = xb.core?.camera;
        const yawNow = car.yaw;
        const fwdX = Math.sin(yawNow);
        const fwdZ = Math.cos(yawNow);
        const rightX = Math.cos(yawNow);
        const rightZ = -Math.sin(yawNow);
        _vecA.set(fwdX, 0, fwdZ);
        if (cam) cam.getWorldDirection(_vecA);
        const sideSign = _vecA.x * rightX + _vecA.z * rightZ >= 0 ? 1 : -1;
        this.driveBySide = sideSign >= 0 ? 'R' : 'L';
        const isTwoWheelRig = isTwoWheelerKind(car.config.kind);
        const shoulderLat = isTwoWheelRig ? 0.22 : 0.72;
        const shoulderY = car.pos.y + (car.config.kind === 'escooter' ? 1.52 : 1.38);
        const shoulderX = car.pos.x + rightX * sideSign * shoulderLat + fwdX * (isTwoWheelRig ? 0.08 : 0.14);
        const shoulderZ = car.pos.z + rightZ * sideSign * shoulderLat + fwdZ * (isTwoWheelRig ? 0.08 : 0.14);
        this.driveByRig.position.set(shoulderX, shoulderY + this.driveByRecoil * 0.025, shoulderZ);
        if ((this.aimHeld || this.lockOnManual) && this.hasLockedTarget) {
          _vecB.copy(this.lockedTargetPos);
        } else if (cam) {
          _vecB.copy(cam.position).addScaledVector(_vecA, 60);
        } else {
          _vecB.set(shoulderX + _vecA.x * 20, shoulderY, shoulderZ + _vecA.z * 20);
        }
        this.driveByRig.lookAt(_vecB);
        this.driveByArm.position.z = -this.driveByRecoil * 0.065;
        this.driveByArm.rotation.x = -this.driveByRecoil * 0.14;
        if (this.driveByMeshes.pistol) this.driveByMeshes.pistol.visible = this.currentWeapon === 'pistol';
        if (this.driveByMeshes.smg) this.driveByMeshes.smg.visible = this.currentWeapon === 'smg';
        if (this.driveByMeshes.grenade) this.driveByMeshes.grenade.visible = this.currentWeapon === 'grenade';
      }
    }

    // Update thrown bouncing frag grenades
    for (let gi = this.thrownGrenades.length - 1; gi >= 0; gi--) {
      const gr = this.thrownGrenades[gi];
      gr.fuse -= dt;
      gr.vel.y -= 21.5 * dt;
      const prevX = gr.pos.x;
      const prevZ = gr.pos.z;
      gr.pos.addScaledVector(gr.vel, dt);

      // Bounce off building walls (using O(1) spatial collider grid)
      if (gr.pos.y < 36) {
        const wallCol = this.resolveBuildingCollision(gr.pos.x, gr.pos.z, 0.18);
        if (wallCol.hit) {
          gr.pos.x = wallCol.x;
          gr.pos.z = wallCol.z;
          const vn = gr.vel.x * wallCol.nx + gr.vel.z * wallCol.nz;
          if (vn < 0) {
            gr.vel.x -= 1.55 * vn * wallCol.nx;
            gr.vel.z -= 1.55 * vn * wallCol.nz;
          } else {
            gr.vel.x = -gr.vel.x * 0.55;
            gr.vel.z = -gr.vel.z * 0.55;
          }
          if (gr.bounced < 4) {
            gr.bounced += 1;
            this.audio.playGrenadeBounce();
          }
        }
      }

      // Ground bounce + rolling friction
      if (gr.pos.y <= 0.14) {
        gr.pos.y = 0.14;
        if (Math.abs(gr.vel.y) > 2.2) {
          gr.vel.y = Math.abs(gr.vel.y) * 0.44;
          gr.vel.x *= 0.72;
          gr.vel.z *= 0.72;
          if (gr.bounced < 4) {
            gr.bounced += 1;
            this.audio.playGrenadeBounce();
          }
        } else {
          gr.vel.y = 0;
          gr.vel.x *= Math.max(0, 1 - dt * 3.8);
          gr.vel.z *= Math.max(0, 1 - dt * 3.8);
        }
      }

      gr.mesh.position.copy(gr.pos);
      const rollSpd = Math.hypot(gr.vel.x, gr.vel.z) * 1.15 + 2.5;
      gr.mesh.rotation.x += rollSpd * dt;
      gr.mesh.rotation.z += rollSpd * 0.7 * dt;

      gr.sparkTimer -= dt;
      if (gr.sparkTimer <= 0) {
        gr.sparkTimer = 0.09;
        this.spawnSmoke(gr.pos.x, gr.pos.y + 0.18, gr.pos.z, 0xe2e8f0, 0.24);
      }

      if (gr.fuse <= 0) {
        const boomPos = gr.pos.clone();
        this.remove(gr.mesh);
        gr.mesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            (child as THREE.Mesh).geometry?.dispose();
            const mat = (child as THREE.Mesh).material;
            if (mat instanceof THREE.Material) mat.dispose();
          }
        });
        this.thrownGrenades.splice(gi, 1);
        this.detonateGrenade(boomPos);
      }
    }

    // Update flying RPG rockets
    for (let ri = this.rockets.length - 1; ri >= 0; ri--) {
      const rk = this.rockets[ri];
      rk.age += dt;
      rk.vel.y -= 2.2 * dt;
      rk.pos.addScaledVector(rk.vel, dt);
      rk.mesh.position.copy(rk.pos);
      rk.mesh.lookAt(rk.pos.x + rk.vel.x, rk.pos.y + rk.vel.y, rk.pos.z + rk.vel.z);

      rk.trailTimer -= dt;
      if (rk.trailTimer <= 0) {
        rk.trailTimer = 0.025;
        this.spawnSmoke(rk.pos.x, Math.max(0.25, rk.pos.y), rk.pos.z, 0xd8dce2, 0.72);
      }

      let impact = rk.age >= 3.5 || rk.pos.y <= 0.25;
      if (!impact && rk.pos.y <= 38) {
        if (this.resolveBuildingCollision(rk.pos.x, rk.pos.z, 0.28).hit) {
          impact = true;
        }
      }
      if (!impact) {
        for (const v of this.vehicles) {
          if (v === this.playerCar) continue;
          if (Math.hypot(v.pos.x - rk.pos.x, v.pos.z - rk.pos.z) < Math.max(1.8, v.config.width * 0.9) && rk.pos.y < 2.6) {
            impact = true;
            break;
          }
        }
      }
      if (!impact) {
        for (const rb of this.roadblocks.getBlocks()) {
          if (!rb.intact) continue;
          const dx = Math.abs(rk.pos.x - rb.pos.x);
          const dz = Math.abs(rk.pos.z - rb.pos.z);
          const hitRb = rb.axis === 'z' ? dx < 5.0 && dz < 1.2 : dz < 5.0 && dx < 1.2;
          if (hitRb && rk.pos.y < 2.2) {
            impact = true;
            break;
          }
        }
      }
      if (!impact) {
        for (const t of this.targets) {
          if (t.active && Math.hypot(t.pos.x - rk.pos.x, t.pos.z - rk.pos.z) < 1.4 && Math.abs(rk.pos.y - 1.5) < 1.6) {
            impact = true;
            break;
          }
        }
      }
      if (!impact) {
        for (const ped of this.pedestrians) {
          if (!ped.knockedDown && Math.hypot(ped.pos.x - rk.pos.x, ped.pos.z - rk.pos.z) < 1.0 && rk.pos.y < 2.1) {
            impact = true;
            break;
          }
        }
      }
      if (!impact) {
        for (const gt of this.gangs.getCombatTargets()) {
          if (Math.hypot(gt.pos.x - rk.pos.x, gt.pos.z - rk.pos.z) < 1.1 && rk.pos.y < 2.2) {
            impact = true;
            break;
          }
        }
      }
      if (!impact) {
        for (const st of this.bankHeist.getCombatTargets()) {
          if (Math.hypot(st.pos.x - rk.pos.x, st.pos.z - rk.pos.z) < 1.1 && rk.pos.y < 2.2) {
            impact = true;
            break;
          }
        }
      }
      if (!impact) {
        for (const sg of this.storyGuards) {
          if (sg.alive && Math.hypot(sg.pos.x - rk.pos.x, sg.pos.z - rk.pos.z) < 1.1 && rk.pos.y < 2.2) {
            impact = true;
            break;
          }
        }
      }

      if (impact) {
        const boomPos = rk.pos.clone();
        this.remove(rk.mesh);
        rk.mesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            (child as THREE.Mesh).geometry?.dispose();
            const mat = (child as THREE.Mesh).material;
            if (mat instanceof THREE.Material) mat.dispose();
          }
        });
        this.rockets.splice(ri, 1);
        this.detonateRocket(boomPos);
      }
    }

    // Drive single reusable projectile light from active rocket or blinking grenade
    if (this.rockets.length > 0) {
      const topRk = this.rockets[this.rockets.length - 1];
      this.projectileLight.color.setHex(0xff8c2b);
      this.projectileLight.position.copy(topRk.pos);
      this.projectileLight.intensity = 9;
    } else if (this.thrownGrenades.length > 0) {
      const topGr = this.thrownGrenades[this.thrownGrenades.length - 1];
      const blinkOn = Math.sin(topGr.fuse * (topGr.fuse < 0.65 ? 28 : 14)) > 0;
      this.projectileLight.color.setHex(0xff3b2f);
      this.projectileLight.position.set(topGr.pos.x, topGr.pos.y + 0.25, topGr.pos.z);
      this.projectileLight.intensity = blinkOn ? 4.2 : 0.4;
    } else {
      this.projectileLight.intensity = 0;
    }

    // Update explosion fireballs & shockwave rings (reusing one pre-allocated flash light)
    let bestBoomIntensity = 0;
    for (let si = this.shockwaves.length - 1; si >= 0; si--) {
      const sw = this.shockwaves[si];
      sw.age += dt;
      const t = sw.age / sw.maxAge;
      if (t >= 1) {
        this.remove(sw.mesh);
        this.remove(sw.ring);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        sw.ring.geometry.dispose();
        (sw.ring.material as THREE.Material).dispose();
        this.shockwaves.splice(si, 1);
      } else {
        sw.mesh.scale.setScalar(1 + t * 6.5);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88;
        sw.ring.scale.setScalar(1 + t * 11.5);
        (sw.ring.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.78;
        const curI = sw.peakIntensity * (1 - t);
        if (curI > bestBoomIntensity) {
          bestBoomIntensity = curI;
          this.explosionLight.position.copy(sw.pos);
        }
      }
    }
    this.explosionLight.intensity = bestBoomIntensity;
    if (this.meleeSwingTimer > 0) {
      this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
      const tSlash = this.meleeSwingTimer / 0.26;
      (this.meleeSlashArc.material as THREE.MeshBasicMaterial).opacity = tSlash * 0.85;
      if (this.meleeSwingTimer <= 0) this.meleeSlashArc.visible = false;
    }
    for (let si = this.shellCasings.length - 1; si >= 0; si--) {
      const sc = this.shellCasings[si];
      sc.age += dt;
      sc.vy -= 14.5 * dt;
      sc.mesh.position.x += sc.vx * dt;
      sc.mesh.position.y += sc.vy * dt;
      sc.mesh.position.z += sc.vz * dt;
      sc.mesh.rotation.x += sc.rx * dt;
      sc.mesh.rotation.y += sc.ry * dt;
      if (sc.mesh.position.y < 0.03) {
        sc.mesh.position.y = 0.03;
        sc.vy = Math.abs(sc.vy) * 0.35;
        sc.vx *= 0.6;
        sc.vz *= 0.6;
      }
      if (sc.age > 1.35) {
        this.remove(sc.mesh);
        sc.mesh.geometry.dispose();
        (sc.mesh.material as THREE.Material).dispose();
        this.shellCasings.splice(si, 1);
      }
    }
    this.updateCombatTargeting();
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        const relKind = WEAPON_PRESETS[this.currentWeapon].kind;
        if (relKind === 'firearm' || relKind === 'explosive') {
          this.weaponAmmo[this.currentWeapon] = this.getEffectiveMagSize(this.currentWeapon);
        }
      }
    }
    // Live 3D laser sight beam & target dot when laser attachment is equipped on firearms
    const showLaser =
      this.mode === 'playing' &&
      WEAPON_PRESETS[this.currentWeapon].kind === 'firearm' &&
      this.ammuNation?.has('laser') &&
      !!xb.core?.camera;
    this.laserBeam.visible = showLaser;
    this.laserDot.visible = showLaser;
    if (showLaser && xb.core?.camera) {
      const lp = this.getPlayerPos();
      const lYaw = this.playerCar ? this.playerCar.yaw : this.playerFootYaw;
      const start = new THREE.Vector3(
        lp.x + (this.playerCar ? Math.cos(lYaw) * 0.9 : Math.sin(lYaw) * 0.52 + Math.cos(lYaw) * 0.22),
        this.playerCar ? 1.38 : lp.y + 1.38,
        lp.z + (this.playerCar ? -Math.sin(lYaw) * 0.9 : Math.cos(lYaw) * 0.52 - Math.sin(lYaw) * 0.22),
      );
      const lDir = new THREE.Vector3();
      if ((this.aimHeld || this.lockOnManual) && this.hasLockedTarget) {
        lDir.copy(this.lockedTargetPos).sub(start).normalize();
      } else {
        xb.core.camera.getWorldDirection(lDir);
      }
      const len = 34;
      const end = start.clone().addScaledVector(lDir, len);
      this.laserBeam.scale.set(1, 1, len);
      this.laserBeam.position.copy(start).addScaledVector(lDir, len * 0.5);
      this.laserBeam.lookAt(end);
      this.laserDot.position.copy(end);
    }
    const mouseDragDist = Math.hypot(this.lastMouseX - this.mouseDownPos.x, this.lastMouseY - this.mouseDownPos.y);
    const padFireHeld =
      !!this.padState &&
      ((this.playerCar && this.padState.rbDown) || (!this.playerCar && !this.playerHeli && this.padState.rt > 0.35));
    if (
      this.mode === 'playing' &&
      WEAPON_PRESETS[this.currentWeapon].auto &&
      (padFireHeld ||
        (this.playerCar && (this.keys['f'] || (this.mouseHeld && (this.aimHeld || this.pointerLocked || mouseDragDist < 10)))) ||
        (!this.playerCar && (this.mouseHeld || (this.keys['f'] && !this.playerHeli && !nearestSteal))))
    ) {
      this.tryFireWeapon();
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.age += dt;
      if (tr.age >= tr.maxAge) {
        this.remove(tr.mesh);
        if (tr.mesh.geometry !== this._sharedTracerGeo && tr.mesh.geometry !== this._sharedFlashGeo) {
          tr.mesh.geometry.dispose();
        }
        (tr.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (tr.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - tr.age / tr.maxAge);
      }
    }
    for (const t of this.targets) {
      if (!t.active) {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.active = true;
          t.health = t.maxHealth;
          t.mesh.visible = true;
        }
      } else if (t.hitFlash > 0) {
        t.hitFlash -= dt;
        t.mesh.scale.setScalar(1 + t.hitFlash * 1.4);
      } else {
        t.mesh.scale.setScalar(1);
      }
    }
    if (this.waypoint && Math.hypot(this.waypoint.x - pPos.x, this.waypoint.z - pPos.z) < 6.5) {
      this.waypoint = null;
      this.waypointBeacon.visible = false;
      this.showBanner('DOTARTO DO PUNKTU GPS!', '#5ee68a', 2.0);
    }

    if (this.mode === 'playing') {
      if (this.storyTargetVehicle && this.storyTargetVehicle.health <= 0 && this.missions.getActiveKind() === 'story') {
        const failed = this.missions.getActiveContract();
        this.missions.cancelContract(true);
        this.cleanupStoryEntities(false);
        this.storyDialogue = null;
        this.showBanner(`${failed?.title ?? 'MISJA'} — AUTO MAFII ZNISZCZONE!`, '#ff5c5c', 3.4);
      }

      const inTargetCar = !!(this.storyTargetVehicle && this.playerCar === this.storyTargetVehicle);
      const targetCarPos = this.storyTargetVehicle
        ? { x: this.storyTargetVehicle.pos.x, z: this.storyTargetVehicle.pos.z }
        : null;
      const hvtGuard = this.storyGuards.find((g) => g.isHvt);
      const hvtAlive = hvtGuard ? hvtGuard.alive : false;
      const hvtPosNow = hvtGuard && hvtGuard.alive ? { x: hvtGuard.pos.x, z: hvtGuard.pos.z } : null;
      const evadeRatio = this.wantedLevel > 0 ? Math.min(1, this.evadeTimer / 7.5) : 0;

      this.missions.update(
        dt,
        pPos.x,
        pPos.z,
        {
          onHeistVaultOpened: (c) => {
            this.audio.playPickup('heist');
            this.raiseWantedLevel(c.wantedOnPickup ?? 3, 'SKARBIEC OTWARTY! UCIEKAJ!');
          },
          onSidePickup: (c) => {
            this.audio.playPickup('cash');
            if (c.kind === 'taxi') {
              this.showBanner('PASAŻER WSIADŁ! (+22s) — JEDŹ DO CELU!', '#ffca3a', 2.8);
            } else {
              this.health = Math.min(this.maxHealth, this.health + 15);
              this.showBanner('PACJENT ZABEZPIECZONY! (+24s) — PĘDŹ DO SZPITALA!', '#ff4d5a', 3.0);
            }
          },
          onRaceCountdownTick: (_label, isGo) => {
            this.audio.playRaceBeep(isGo);
            if (isGo) {
              this.showBanner('START! GAZ DO DECHY!', '#5ee68a', 1.4);
            }
          },
          onCheckpoint: (step, total, timeBonus, cashBonus, label) => {
            this.audio.playCheckpointPass(false);
            if (timeBonus > 0) {
              this.raceSplitFlash = timeBonus;
              this.raceSplitFlashTimer = 1.65;
            }
            if (cashBonus && cashBonus > 0) {
              this.cash += cashBonus;
            }
            if (step === 2 && this.wantedLevel === 0) {
              this.raiseWantedLevel(1, 'NIELEGALNY WYŚCIG ULICZNY — POLICJA W DRODZE!');
            }
            const cpTitle = label ? `${label.toUpperCase()} (${step}/${total})` : `BRAMKA ${step}/${total}`;
            const timePart = timeBonus > 0 ? `  +${timeBonus.toFixed(0)}s` : '';
            const cashPart = cashBonus && cashBonus > 0 ? `  +$${cashBonus.toLocaleString('en-US')}` : '';
            this.showBanner(`${cpTitle}${timePart}${cashPart}`, '#26e6ff', 1.65);
          },
          onStageAdvance: (
            c: MissionContract,
            _stageIdx: number,
            stage: StoryStageDef,
            clearedCashBonus?: number,
            clearedLabel?: string,
          ) => {
            this.audio.playCheckpointPass(false);
            const cpBonus = clearedCashBonus && clearedCashBonus > 0 ? clearedCashBonus : 0;
            if (cpBonus > 0) {
              this.cash += cpBonus;
            }
            // Spawn mid-mission dynamic entities for Gemini/multi-stage checkpoints
            if (stage.kind === 'steal_car' && stage.target) {
              this.spawnMafiaCarScenario(stage.target);
            } else if (stage.kind === 'assassinate' && stage.target) {
              this.spawnAssassinationScenario(
                stage.target,
                stage.targetName || c.targetName || 'CEL HVT',
                stage.guardCount ?? c.guardCount ?? 3,
              );
            } else if (stage.kind === 'hold' && stage.target && (stage.guardCount ?? 0) > 0) {
              this.spawnHeistGuardsScenario(stage.target, stage.guardCount ?? 2);
            }
            const isLiveDispatch = !!c.dispatchCallsign || c.isGenerated;
            this.setStoryDialogue(
              c.npcName,
              c.npcRole,
              stage.dialogue,
              6.8,
              isLiveDispatch
                ? {
                    callsign: c.dispatchCallsign || c.npcName,
                    code: stage.kind === 'evade_wanted' ? 'CODE-RED' : 'TAC-UPD',
                    isDispatch: true,
                  }
                : undefined,
            );
            const bonusSuffix = cpBonus > 0 ? `  •  +$${cpBonus.toLocaleString('en-US')}` : '';
            if (stage.wantedTrigger && this.wantedLevel < stage.wantedTrigger) {
              this.raiseWantedLevel(stage.wantedTrigger, `${stage.label.toUpperCase()}${bonusSuffix}`);
            } else {
              const stCol =
                c.kind === 'assassination'
                  ? '#ff3864'
                  : c.kind === 'delivery'
                    ? '#10b981'
                    : c.kind === 'heist'
                      ? '#ff42cb'
                      : '#ff9f1c';
              const clearedPrefix =
                cpBonus > 0 && clearedLabel ? `✓ ${clearedLabel.toUpperCase()} +$${cpBonus.toLocaleString('en-US')}  →  ` : '';
              this.showBanner(`${clearedPrefix}${stage.label.toUpperCase()}`, stCol, 3.2);
            }
            if (isLiveDispatch && (stage.dispatchEvent === 'halfway_express' || stage.dispatchEvent === 'vault_breached' || stage.dispatchEvent === 'final_stretch')) {
              void this.triggerLiveGeminiDispatch(c, stage.dispatchEvent, 'LIVE-TAC');
            }
          },
          onComplete: (c, bonusReward, raceMeta, checkpointBonusTotal) => {
            const cpBonusTotal = Math.max(0, Math.round(checkpointBonusTotal ?? 0));
            let lootMsg = '';
            let lootExtraCash = 0;
            let armorRefilled = false;
            let nitroRefilled = false;
            if (c.bonusLoot) {
              if (c.bonusLoot === 'FULL ARMOR + NITRO') {
                this.armor = 100;
                this.nitro = 100;
                armorRefilled = true;
                nitroRefilled = true;
                lootMsg = ' • FULL PANCERZ & N2O!';
              } else if (c.bonusLoot === 'HEAVY AMMO CRATE') {
                this.weaponAmmo.pistol = Math.max(this.weaponAmmo.pistol, 120);
                this.weaponAmmo.smg = Math.max(this.weaponAmmo.smg, 240);
                this.weaponAmmo.shotgun = Math.max(this.weaponAmmo.shotgun, 48);
                this.weaponAmmo.rifle = Math.max(this.weaponAmmo.rifle, 180);
                this.weaponAmmo.rpg = Math.max(this.weaponAmmo.rpg, 6);
                this.weaponAmmo.grenade = Math.max(this.weaponAmmo.grenade, 10);
                lootMsg = ' • ZRZUT AMUNICJI!';
              } else if (c.bonusLoot === 'VIP CASH STASH') {
                lootExtraCash += 950;
                this.cash += 950;
                lootMsg = ' • VIP SKRYTKA (+$950)!';
              } else if (c.bonusLoot === '2X STUNT BONUS') {
                lootExtraCash += 700;
                this.cash += 700;
                this.score += 600;
                lootMsg = ' • 2X PREMIA (+$700)!';
              } else if (c.bonusLoot === 'GRENADE + RPG PACK') {
                this.weaponAmmo.grenade += 6;
                this.weaponAmmo.rpg += 4;
                lootMsg = ' • +6 GRANATÓW & +4 RPG!';
              } else if (c.bonusLoot === 'SYNDICATE PAYOUT x1.5') {
                const extra = Math.round(c.reward * 0.5);
                lootExtraCash += extra;
                this.cash += extra;
                lootMsg = ` • SYNDYKAT x1.5 (+$${extra})!`;
              }
            }
            if (c.rewardSummary) {
              if (c.rewardSummary.armorRefill) {
                this.armor = 100;
                armorRefilled = true;
              }
              if (c.rewardSummary.nitroRefill) {
                this.nitro = 100;
                nitroRefilled = true;
              }
            }
            let weaponDropLabel: string | undefined;
            if (c.rewardWeaponDrop && c.rewardWeaponDrop !== 'none') {
              const drop = c.rewardWeaponDrop;
              if (drop === 'grenade') this.weaponAmmo.grenade += 6;
              else if (drop === 'rpg') this.weaponAmmo.rpg += 4;
              else if (drop === 'rifle') this.weaponAmmo.rifle += 120;
              else if (drop === 'smg') this.weaponAmmo.smg += 128;
              else if (drop === 'shotgun') this.weaponAmmo.shotgun += 24;
              weaponDropLabel = WEAPON_PRESETS[drop].shortName;
              lootMsg += ` • BROŃ: ${weaponDropLabel}`;
            }
            const repBonus = c.rewardSummary?.reputationBonus ?? (c.kind === 'story' ? 1400 : c.kind === 'assassination' ? 1150 : 900);
            if (c.kind === 'race') {
              const place = this.getRacePosition();
              const mult = place === 1 ? 1.0 : place === 2 ? 0.75 : place === 3 ? 0.55 : 0.35;
              const victoryBonus = place === 1 ? 800 : 0;
              const baseRaceCash = Math.round(c.reward * mult);
              const finishCash = baseRaceCash + victoryBonus;
              this.cash += finishCash;
              const raceRep = c.rewardSummary?.reputationBonus ?? (place === 1 ? 1200 : 650);
              this.score += raceRep;
              this.audio.playCheckpointPass(true);
              this.clearRaceRivals();
              const timeStr = raceMeta ? `${raceMeta.elapsed.toFixed(1)}s` : '';
              const recBadge = raceMeta?.isNewRecord ? ' • NOWY REKORD!' : '';
              const displayTotal = finishCash + cpBonusTotal + lootExtraCash;
              this.missionRewardPopup = {
                title: c.title,
                codename: c.rewardSummary?.codename || `${place}/4 MIEJSCE (${timeStr})`,
                isGenerated: !!c.isGenerated,
                baseCash: baseRaceCash,
                checkpointCash: cpBonusTotal,
                timeBonusCash: victoryBonus,
                multiplierCash: lootExtraCash,
                empireCash: 0,
                totalCash: displayTotal,
                reputationBonus: raceRep,
                weaponDrop: weaponDropLabel,
                bonusLoot: c.bonusLoot,
                armorRefill: armorRefilled,
                nitroRefill: nitroRefilled,
                timeLeft: 7.5,
              };
              this.showBanner(
                `${place}/4 MIEJSCE (${timeStr})${recBadge} +$${displayTotal.toLocaleString('pl-PL')}${lootMsg}`,
                place === 1 ? '#ffcf48' : '#26e6ff',
                4.2,
              );
              return;
            }
            const emp = this.properties.getEmpireStats();
            const appliesBizBonus = c.kind === 'heist' || c.kind === 'assassination' || c.kind === 'delivery' || c.kind === 'getaway';
            const empireBonusCash = appliesBizBonus && emp.heistBonusPct > 0 ? Math.round(c.reward * (emp.heistBonusPct / 100)) : 0;
            let modifierBonusCash = 0;
            if (c.isGenerated && c.bonusCashMultiplier && c.bonusCashMultiplier > 1.01) {
              const modOk =
                c.complicationModifier === 'clean_car_bonus'
                  ? !this.playerCar || this.playerCar.health >= 76
                  : c.complicationModifier === 'tight_timer'
                    ? bonusReward > 0
                    : true;
              if (modOk) {
                modifierBonusCash = Math.round(c.reward * (c.bonusCashMultiplier - 1));
                lootMsg += ` • x${c.bonusCashMultiplier.toFixed(2)} (+$${modifierBonusCash})`;
              }
            }
            const finalPayoutCash = c.reward + bonusReward + empireBonusCash + modifierBonusCash;
            const totalMissionValue = finalPayoutCash + cpBonusTotal + lootExtraCash;
            if (empireBonusCash > 0) {
              lootMsg += ` • IMPERIUM +$${empireBonusCash}`;
            }
            this.cash += finalPayoutCash;
            this.audio.playPickup('heist');
            if (c.kind !== 'taxi' && c.kind !== 'ambulance') {
              this.missionRewardPopup = {
                title: c.title,
                codename: c.rewardSummary?.codename || (c.isGenerated ? 'DYNAMICZNA WYPŁATA AI' : 'KONTRAKT WYKONANY'),
                isGenerated: !!c.isGenerated,
                baseCash: c.reward,
                checkpointCash: cpBonusTotal,
                timeBonusCash: bonusReward,
                multiplierCash: modifierBonusCash + lootExtraCash,
                empireCash: empireBonusCash,
                totalCash: totalMissionValue,
                reputationBonus: repBonus,
                weaponDrop: weaponDropLabel,
                bonusLoot: c.bonusLoot,
                armorRefill: armorRefilled,
                nitroRefill: nitroRefilled,
                timeLeft: 7.5,
              };
            }
            if (c.kind === 'story') {
              this.score += repBonus;
              this.heistsDone += 1;
              this.cleanupStoryEntities(true);
              this.setStoryDialogue(
                c.npcName,
                c.npcRole,
                `Świetna robota! Wypłata +$${totalMissionValue.toLocaleString('pl-PL')} wpłynęła na Twoje konto.`,
                5.2,
              );
              this.showBanner(`MISJA FABULARNA UKOŃCZONA! +$${totalMissionValue.toLocaleString('pl-PL')}`, '#ff9f1c', 4.2);
              return;
            }
            if (c.kind === 'assassination' || c.kind === 'heist' || c.isGenerated) {
              this.cleanupStoryEntities(c.heistObjectiveType === 'armored_convoy');
            }
            if (c.dispatchCallsign || c.dispatchDialogues) {
              const doneLine =
                c.dispatchDialogues?.complete ||
                `Kontrakt zamknięty! Wypłata +$${totalMissionValue.toLocaleString('pl-PL')} przelana na konto.`;
              this.setStoryDialogue(c.npcName, c.npcRole, doneLine, 5.4, {
                callsign: c.dispatchCallsign || c.npcName,
                code: 'PAID-OK',
                isDispatch: true,
              });
            }
            if (c.kind === 'assassination') {
              this.score += repBonus;
              this.heistsDone += 1;
              this.showBanner(`ZLECENIE WYKONANE! +$${totalMissionValue.toLocaleString('pl-PL')}${lootMsg}`, '#ff3864', 4.0);
            } else if (c.kind === 'delivery') {
              this.score += repBonus;
              this.showBanner(`DOSTAWA EKSPRESOWA! +$${totalMissionValue.toLocaleString('pl-PL')}${lootMsg}`, '#10b981', 4.0);
            } else if (c.kind === 'getaway') {
              this.score += repBonus;
              this.heistsDone += 1;
              this.showBanner(`UCIECZKA UDANA! +$${totalMissionValue.toLocaleString('pl-PL')}${lootMsg}`, '#a855f7', 4.0);
            } else if (c.kind === 'taxi') {
              this.score += 420;
              this.showBanner(`KURS TAXI UKOŃCZONY! +$${finalPayoutCash} • [G] NASTĘPNY`, '#ffca3a', 3.6);
            } else if (c.kind === 'ambulance') {
              this.score += 560;
              this.health = Math.min(this.maxHealth, this.health + 40);
              this.armor = Math.min(100, this.armor + 25);
              this.showBanner(`PACJENT URATOWANY! +$${finalPayoutCash} & +40 HP`, '#ff4d5a', 3.8);
            } else {
              this.score += repBonus;
              if (c.kind === 'heist') this.heistsDone += 1;
              this.showBanner(`UKOŃCZONO: ${c.title}! +$${totalMissionValue.toLocaleString('pl-PL')}${lootMsg}`, '#5ee68a', 3.6);
            }
          },
          onFail: (c, reason) => {
            if (c.kind === 'race') this.clearRaceRivals();
            if (c.kind === 'story' || c.kind === 'assassination' || c.kind === 'heist' || c.isGenerated) {
              this.cleanupStoryEntities(false);
              this.storyDialogue = null;
            }
            this.showBanner(`${c.title} — ${reason}`, '#ff5c5c', 2.6);
          },
        },
        {
          wantedLevel: this.wantedLevel,
          evadeProgress: evadeRatio,
          inTargetCar,
          targetCarPos,
          hvtAlive,
          hvtPos: hvtPosNow,
        },
      );
    }
    if (this.mode === 'playing') {
      this.properties.update(dt, (added, dayNum) => {
        this.showBanner(`DZIEŃ #${dayNum} W LOS SANTOS: +$${added.toLocaleString('pl-PL')} DOCHODU PASYWNEGO!`, '#5ee68a', 2.6);
      });
    }
    const nearOffer = this.mode === 'playing' ? this.missions.getNearestOffer(pPos.x, pPos.z, this.playerCar ? 9.5 : 6.0) : null;
    const nearTransit =
      !this.playerCar && !this.playerHeli && !this.transit.getActiveVehicle() && this.mode === 'playing'
        ? this.transit.getNearestBoardable(pPos.x, pPos.y, pPos.z)
        : null;
    const activeTransitSnap = this.transit.getActiveSnapshot();
    const nearProp = this.mode === 'playing' ? this.properties.getNearest(pPos.x, pPos.z, 7.2) : null;
    const nearGar = this.mode === 'playing' ? getNearestGarage(pPos.x, pPos.z, 7.4) : null;
    const nearPed =
      this.mode === 'playing' && !this.playerCar && !this.playerHeli && !activeTransitSnap
        ? this.getNearestInteractablePedestrian(3.1)
        : null;
    const propsList = this.properties.getList();
    const nearPropOwned = nearProp ? this.properties.isOwned(nearProp.id) : false;
    const nearPropPending = nearProp ? (propsList.find((p) => p.id === nearProp.id)?.pendingIncome ?? 0) : 0;
    if (this.mode === 'playing' && nearProp && nearPropOwned) {
      this.health = Math.min(this.maxHealth, this.health + dt * 4.5);
      this.armor = Math.min(100, this.armor + dt * 2.5);
      if (nearProp.category === 'garage' && this.playerCar) {
        this.playerCar.health = Math.min(this.playerCar.maxHealth, this.playerCar.health + dt * 16);
        this.tirePunctureTimer = 0;
      }
    }
    const savedState = this.cachedSave;
    const saveLabel = savedState
      ? `${savedState.safehouseName} • ${new Date(savedState.savedAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}`
      : '';
    const inTargetCar = !!(this.storyTargetVehicle && this.playerCar === this.storyTargetVehicle);
    const targetCarPos = this.storyTargetVehicle
      ? { x: this.storyTargetVehicle.pos.x, z: this.storyTargetVehicle.pos.z }
      : null;
    const activeHvt = this.storyGuards.find((g) => g.isHvt && g.alive);
    const activeHvtPos = activeHvt ? { x: activeHvt.pos.x, z: activeHvt.pos.z } : null;
    const ms = this.missions.getSnapshot({ x: pPos.x, z: pPos.z }, inTargetCar, targetCarPos, activeHvtPos);
    const streaks = this.missions.getStreaks();
    const sideShiftPrompt =
      this.playerCar && !this.missions.hasActiveMission()
        ? this.playerCar.config.kind === 'taxi'
          ? `[G] ROZPOCZNIJ KURS TAXI (SERIA x${streaks.taxi + 1})`
          : this.playerCar.config.kind === 'ambulance'
            ? `[G] DYŻUR KARETKI 911 (WEZWANIE #${streaks.ambulance + 1})`
            : ''
        : '';

    const nearGroundElev =
      !this.playerCar && !this.playerHeli && this.mode === 'playing'
        ? this.heliports.getNearestGroundElevator(pPos.x, pPos.y, pPos.z, 5.2)
        : null;
    const nearTopElev =
      !this.playerCar && !this.playerHeli && this.mode === 'playing'
        ? this.heliports.getNearestTopElevator(pPos.x, pPos.y, pPos.z, 5.2)
        : null;
    const nearMaverick =
      !this.playerCar && !this.playerHeli && this.mode === 'playing'
        ? this.heliports.getNearestMaverick(pPos.x, pPos.y, pPos.z, 6.8)
        : null;
    const gangCounts = this.gangs.getCounts();
    const heistState = this.bankHeist.getHudState();
    const nearHeistStart =
      !this.playerCar &&
      !this.playerHeli &&
      this.mode === 'playing' &&
      this.bankHeist.isNearStart(pPos.x, pPos.y, pPos.z, 6.8);

    const nearAmmu =
      !this.playerCar &&
      !this.playerHeli &&
      this.mode === 'playing' &&
      this.ammuNation.isNearShop(pPos.x, pPos.z, 9.5);

    const activeCfg = WEAPON_PRESETS[this.currentWeapon];
    let wantedCruiserCount = 0;
    this._hudPoliceBlipsBuf.length = 0;
    this._hudCarBlipsBuf.length = 0;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.isPolice && !v.isPlayer) {
        wantedCruiserCount++;
        this._hudPoliceBlipsBuf.push({
          x: v.pos.x,
          z: v.pos.z,
          yaw: v.yaw,
          tactic: v.policeTactic,
          isSwat: v.isSwat,
        });
      }
      if (v !== this.playerCar) {
        this._hudCarBlipsBuf.push({
          x: v.pos.x,
          z: v.pos.z,
          isPolice: v.isPolice,
          yaw: v.yaw,
          isParked: v.isParked,
          isBus: v.config.kind === 'bus',
          kind: v.config.kind,
          braking: !!v.braking,
          turnSignal: v.turnSignal ?? 0,
          waitingAtSignal: !!v.waitingAtSignal,
          honking: (v.headlightFlashTimer ?? 0) > 0,
        });
      }
    }
    const rbBlocks = this.roadblocks.getBlocks();
    this._hudRoadblockBlipsBuf.length = 0;
    for (let i = 0; i < rbBlocks.length; i++) {
      const b = rbBlocks[i];
      if (b.intact) {
        this._hudRoadblockBlipsBuf.push({
          x: b.pos.x,
          z: b.pos.z,
          axis: b.axis,
          heavy: b.heavy,
          hasSpikes: b.hasSpikes,
          spikeOnly: b.spikeOnly,
        });
      }
    }
    this._hudPickupBlipsBuf.length = 0;
    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i];
      if (pk.active) {
        this._hudPickupBlipsBuf.push({ x: pk.pos.x, z: pk.pos.z, kind: pk.kind, weaponId: pk.weaponId });
      }
    }
    this._hudTargetBlipsBuf.length = 0;
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.active) {
        this._hudTargetBlipsBuf.push({ x: t.pos.x, z: t.pos.z });
      }
    }
    const sigNow = computeTrafficCycle(this.trafficCycleTimer);
    this._hudTrafficSignalsBuf.ns = sigNow.ns;
    this._hudTrafficSignalsBuf.ew = sigNow.ew;

    this._hudNpcBlipsBuf.length = 0;
    const rivalsList = this.gangs.getCombatTargets();
    for (let i = 0; i < rivalsList.length && this._hudNpcBlipsBuf.length < 24; i++) {
      const r = rivalsList[i];
      const dx = r.pos.x - pPos.x;
      const dz = r.pos.z - pPos.z;
      if (dx * dx + dz * dz > 220 * 220) continue;
      this._hudNpcBlipsBuf.push({ x: r.pos.x, z: r.pos.z, rival: true });
    }
    for (let i = 0; i < this.storyGuards.length; i++) {
      const sg = this.storyGuards[i];
      if (sg.alive) this._hudNpcBlipsBuf.push({ x: sg.pos.x, z: sg.pos.z, rival: true });
    }
    for (let i = 0; i < this.pedestrians.length && this._hudNpcBlipsBuf.length < 56; i++) {
      const p = this.pedestrians[i];
      if (p.knockedDown) continue;
      const dx = p.pos.x - pPos.x;
      const dz = p.pos.z - pPos.z;
      if (dx * dx + dz * dz > 190 * 190) continue;
      this._hudNpcBlipsBuf.push({ x: p.pos.x, z: p.pos.z, fleeing: p.fleeing || p.cowerTimer > 0 });
    }

    this._hudWeaponAmmosBuf.unarmed = this.weaponAmmo.unarmed;
    this._hudWeaponAmmosBuf.bat = this.weaponAmmo.bat;
    this._hudWeaponAmmosBuf.katana = this.weaponAmmo.katana;
    this._hudWeaponAmmosBuf.pistol = this.weaponAmmo.pistol;
    this._hudWeaponAmmosBuf.smg = this.weaponAmmo.smg;
    this._hudWeaponAmmosBuf.shotgun = this.weaponAmmo.shotgun;
    this._hudWeaponAmmosBuf.rifle = this.weaponAmmo.rifle;
    this._hudWeaponAmmosBuf.rpg = this.weaponAmmo.rpg;
    this._hudWeaponAmmosBuf.grenade = this.weaponAmmo.grenade;

    this._hudWeaponMaxAmmosBuf.unarmed = 0;
    this._hudWeaponMaxAmmosBuf.bat = 0;
    this._hudWeaponMaxAmmosBuf.katana = 0;
    this._hudWeaponMaxAmmosBuf.pistol = this.getEffectiveMagSize('pistol');
    this._hudWeaponMaxAmmosBuf.smg = this.getEffectiveMagSize('smg');
    this._hudWeaponMaxAmmosBuf.shotgun = this.getEffectiveMagSize('shotgun');
    this._hudWeaponMaxAmmosBuf.rifle = this.getEffectiveMagSize('rifle');
    this._hudWeaponMaxAmmosBuf.rpg = this.getEffectiveMagSize('rpg');
    this._hudWeaponMaxAmmosBuf.grenade = this.getEffectiveMagSize('grenade');

    // Throttle HUD DOM updates to ~30 Hz during normal play to prevent per-frame style/layout churn
    const hudNowMs = performance.now();
    const forceHud = this.mode !== 'playing' || this.hitMarkerTimer > 0 || hudNowMs - this.lastHudUpdateMs >= 32;
    if (forceHud) {
      this.lastHudUpdateMs = hudNowMs;
      this.hud.update({
      mode: this.mode,
      cash: this.cash,
      health: this.health,
      maxHealth: this.maxHealth,
      armor: this.armor,
      wantedLevel: this.wantedLevel,
      wantedFlashing: this.wantedLevel > 0 && !this.wantedSpottedNow && this.evadeTimer > 0.35,
      evadeProgress: this.wantedLevel > 0 ? this.evadeTimer / Math.max(1, this.evadeDuration) : 0,
      bustProgress: this.bustProgress,
      crimeHeat: this.wantedLevel === 0 ? this.recklessHeat : this.crimeHeat,
      wantedLastCrime: this.wantedLastCrime,
      wantedTacticalNote:
        this.wantedLevel === 0
          ? undefined
          : !this.wantedSpottedNow && this.hasLastSpotted
            ? this.cleanSwapBonusTimer > 0
              ? 'ZMIANA AUTA • ZGUBIENIE POŚCIGU'
              : 'PRZESZUKIWANIE SEKTORA'
            : this.wantedLevel >= 5
              ? 'MANEWR PIT • 2 ŚMIGŁOWCE • SWAT'
              : this.wantedLevel >= 4
                ? 'BLOKADY SWAT • SNAJPER POWIETRZNY'
                : this.wantedLevel >= 3
                  ? 'ŚMIGŁOWIEC LSPD • KOLCZATKI'
                  : this.wantedLevel >= 2
                    ? 'PRZECHWYCENIE I BLOKADY'
                    : 'PATROL POŚCIGOWY',
      wantedSpotted: this.wantedSpottedNow,
      wantedCruiserCount: wantedCruiserCount,
      wantedRoadblockCount: this._hudRoadblockBlipsBuf.length,
      wantedHeliCount: this.helicopters.getActiveCount(),
      searchZone:
        this.wantedLevel > 0 && this.hasLastSpotted && this.evadeTimer > 0.4
          ? {
              x: this.lastSpottedX,
              z: this.lastSpottedZ,
              radius: 75 + this.wantedLevel * 18,
              active: true,
            }
          : undefined,
      tirePunctured: this.tirePunctureTimer > 0 && !!this.playerCar,
      blownTires: this.playerCar?.blownTires,
      rangeChallenge: this.ammuNation?.getRangeChallengeState() ?? null,
      worldEvent: this.getWorldEventSnapshot(),
      speedKmh: activeTransitSnap
        ? activeTransitSnap.speedKmh
        : this.playerHeli
          ? Math.hypot(this.playerHeli.vel.x, this.playerHeli.vel.z) * 3.6
          : speedKmh,
      gear,
      rpmNorm: this.playerCar?.rpmNorm ?? 0,
      nitro: this.nitro,
      drifting: !!(this.playerCar && (this.playerCar.drifting || (this.playerCar.driftGraceTimer ?? 0) > 0)),
      driftScore: this.playerCar ? Math.round((this.playerCar.driftPoints ?? 0) * (this.playerCar.driftMultiplier ?? 1)) : 0,
      driftMultiplier: this.playerCar?.driftMultiplier ?? 1,
      driftBanked: this.driftBankedTimer > 0 ? this.driftBankedScore : 0,
      inVehicle: !!this.playerCar || !!this.playerHeli || !!activeTransitSnap,
      inCar: !!this.playerCar,
      driveByActive: !!(this.playerCar && (this.aimHeld || this.driveByHoldTimer > 0)),
      driveBySide: this.playerCar && (this.aimHeld || this.driveByHoldTimer > 0) ? this.driveBySide : null,
      vehicleName: activeTransitSnap
        ? activeTransitSnap.name
        : this.playerHeli
          ? this.playerHeli.name
          : this.playerCar
            ? this.playerCar.config.name
            : '',
      vehicleHealth: this.playerCar ? this.playerCar.health : 100,
      prompt: (() => {
        const mpHeist = this.mp?.getHeist();
        if (mpHeist && mpHeist.phase !== 'lobby' && mpHeist.phase !== 'completed') {
          const selfId = this.mp.getSelfId();
          const me = mpHeist.members.find((m) => m.id === selfId);
          if (me) {
            const dSec = Math.hypot(pPos.x - mpHeist.securityPos.x, pPos.z - mpHeist.securityPos.z);
            const dVault = Math.hypot(pPos.x - mpHeist.targetPos.x, pPos.z - mpHeist.targetPos.z);
            const dGetaway = Math.hypot(pPos.x - mpHeist.getawayPos.x, pPos.z - mpHeist.getawayPos.z);
            if (mpHeist.phase === 'drill_vault' && mpHeist.drillJammed && dVault < 15.0) {
              return '⚠️ WIERTŁO ZACIĘTE — NACIŚNIJ [E], ABY ODBLOKOWAĆ';
            }
            if (mpHeist.phase === 'hack_security' && dSec < 13.0) {
              return `💻 HAKOWANIE ZABEZPIECZEŃ (${Math.round(mpHeist.securityHackProgress)}%)`;
            }
            if ((mpHeist.phase === 'drill_vault' || mpHeist.phase === 'breach') && dVault < 15.0) {
              return `🔥 WIERCENIE SKARBCA (${Math.round(mpHeist.drillProgress)}%) • TEMP. ${Math.round(mpHeist.drillHeat)}%`;
            }
            if (mpHeist.phase === 'loot' && dVault < 12.0) {
              return `💰 PAKOWANIE ŁUPU (${mpHeist.lootBagsCollected}/${mpHeist.lootBagsTotal})`;
            }
            if (!mpHeist.getawayCarReady && this.playerCar && dGetaway < 16.0 && (mpHeist.phase === 'hack_security' || mpHeist.phase === 'drill_vault' || mpHeist.phase === 'loot')) {
              return '🚗 WJEŻDŻASZ DO STREFY AUTA UCIECZKOWEGO (+20% PREMII)';
            }
            const hx = mpHeist.heliExtraction;
            if ((mpHeist.phase === 'getaway' || mpHeist.phase === 'escape') && hx && hx.active) {
              const dLz = Math.hypot(pPos.x - hx.x, pPos.z - hx.z);
              if (me.escaped) {
                return `🚁 NA POKŁADZIE ŚMIGŁOWCA (${hx.boardedMemberIds.length}/${mpHeist.members.length}) — CZEKANIE NA EKIPĘ`;
              }
              if (hx.status === 'inbound' && dLz < hx.radius + 8) {
                return hx.flareLit
                  ? `🚁 ŚMIGŁOWIEC W DRODZE NA ${hx.lzName} (${hx.etaSec}s) — BROŃ STREFY!`
                  : `🟢 [E] ODPAL FLARĘ NA ${hx.lzName} (+10% PREMII I SZYBSZY PRZYLOT)`;
              }
              if (hx.status === 'hovering' && dLz < hx.radius + 5) {
                return `🚁 [E] WSIĄDŹ DO ŚMIGŁOWCA (${hx.lzName} • CZAS ${hx.windowSec}s)`;
              }
            }
          }
        }
        return activeTransitSnap
          ? `[E] WYJŚCIE  •  [C] WNĘTRZE / KAMERA  •  [W/S] PRĘDKOŚĆ  •  [H] KLAKSON`
          : nearTransit
            ? nearTransit.label
            : null;
      })() || (this.ammuNation.isInsideRange(pPos.x, pPos.z) && !this.ammuNation.isNearShop(pPos.x, pPos.z, 4.8)
            ? '[E] START WYZWANIA NA STRZELNICY (30s) — LUB STRZEL W TARCZĘ'
            : nearAmmu
              ? '[E] AMMU-NATION — DODATKI DO BRONI I PANCERZ'
              : nearHeistStart
                ? '[E] ROZPOCZNIJ NAPAD NA DIAMOND BANK & CASINO ($15,000)'
                : nearMaverick
                  ? `[E] WSIĄDŹ DO: ${nearMaverick.name}`
                  : nearGroundElev
                    ? `[E] WINDA NA LĄDOWISKO: ${nearGroundElev.name}`
                    : nearTopElev
                      ? `[E] ZJEDŹ WINDĄ NA ULICĘ`
                      : nearOffer
                        ? `[G] ${nearOffer.npcName} (${nearOffer.npcRole}): ${nearOffer.title} (+$${nearOffer.reward})`
                        : sideShiftPrompt
                          ? sideShiftPrompt
                          : nearProp
                            ? !nearPropOwned
                              ? `[B] KUP ${nearProp.category === 'garage' ? 'GARAŻ' : nearProp.category === 'business' ? 'BIZNES' : 'KRYJÓWKĘ'}: ${nearProp.name} ($${nearProp.price.toLocaleString('pl-PL')})`
                              : nearPropPending > 0
                                ? `[B] ${nearProp.name}: ODBIERZ +$${nearPropPending.toLocaleString('pl-PL')}`
                                : nearProp.category === 'garage' && this.playerCar
                                  ? `[B] ${nearProp.name}: NAPRAW I ZAPISZ AUTO`
                                  : nearProp.category === 'business'
                                    ? `[B] ${nearProp.name}: ZAPISZ GRĘ (+$${this.properties.getEffectiveDailyIncome(nearProp.id)}/dzień)`
                                    : `[B] ${nearProp.name}: ZAPISZ GRĘ I ODPOCZNIJ`
                            : nearGar
                              ? nearGar.kind === 'spray'
                                ? `[L] ${nearGar.name} (-${nearGar.discountPct}% LAKIER I ZGUBIENIE ★)`
                                : `[L] ${nearGar.name} (-${nearGar.discountPct}% TUNING I NADWOZIE)`
                              : this.playerCar || this.playerHeli
                                ? this.playerCar && (this.playerCar.isPolice || this.playerCar.config.kind === 'ambulance')
                                  ? this.isPlayerSirenActive()
                                    ? '🚨 [H] WYŁĄCZ SYRENĘ ALARMOWĄ (RUCH USTĘPUJE)'
                                    : '🚨 [H] WŁĄCZ SYRENĘ ALARMOWĄ'
                                  : ''
                                : nearestSteal
                                  ? nearestSteal.config.kind === 'bus'
                                    ? `[E] PROWADŹ ${nearestSteal.config.name}`
                                    : isTwoWheelerKind(nearestSteal.config.kind)
                                      ? `[E] WSIĄDŹ NA ${nearestSteal.config.name}`
                                      : `[E / F] UKRADNIJ ${nearestSteal.config.name}`
                                  : nearPed
                                    ? '[G] POROZMAWIAJ Z PRZECHODNIEM'
                                    : ''),
      bannerText: this.bannerText,
      bannerColor: this.bannerColor,
      cameraMode: this.cameraMode,
      muted: this.audio.muted,
      heistsDone: this.heistsDone,
      score: this.score,
      weapon: this.currentWeapon,
      previousWeapon: this.previousWeapon,
      ammo: this.weaponAmmo[this.currentWeapon],
      magSize: this.getEffectiveMagSize(this.currentWeapon),
      weaponAmmos: this._hudWeaponAmmosBuf,
      weaponMaxAmmos: this._hudWeaponMaxAmmosBuf,
      reloading: this.reloading,
      reloadProgress: this.reloading && activeCfg.reloadTime > 0 ? 1 - this.reloadTimer / activeCfg.reloadTime : 0,
      muzzleFlashActive: this.muzzleFlashTimer > 0,
      muzzleFlashColor: this.muzzleFlashColorHex,
      hitMarkerActive: this.hitMarkerTimer > 0,
      hitMarkerCritical: this.hitMarkerCritical,
      aiming: (this.aimHeld || this.lockOnManual) && this.mode === 'playing' && !this.playerHeli,
      crosshairSpread:
        (activeCfg.kind === 'melee' ? 0.15 : activeCfg.spread * 18) +
        this.shotSpreadBloom * 0.9 -
        (this.aimHeld ? 0.22 : 0),
      combatTarget: this.combatTargetHud,
      playerX: pPos.x,
      playerZ: pPos.z,
      playerYaw: this.playerHeli
        ? this.playerHeli.yaw
        : this.playerCar
          ? this.playerCar.yaw
          : activeTransitSnap
            ? activeTransitSnap.yaw
            : this.playerFootYaw,
      waypoint: this.waypoint,
      policeBlips: this._hudPoliceBlipsBuf,
      helicopterBlips: this.helicopters.getBlips(),
      roadblockBlips: this._hudRoadblockBlipsBuf,
      pickupBlips: this._hudPickupBlipsBuf,
      carBlips: this._hudCarBlipsBuf,
      trafficSignals: this._hudTrafficSignalsBuf,
      npcBlips: this._hudNpcBlipsBuf,
      targetBlips: this._hudTargetBlipsBuf,
      ...(() => {
        const rs = this.radio.getState();
        return {
          radioIndex: rs.stationIndex,
          radioStation: rs.stationName,
          radioFrequency: rs.stationFrequency,
          radioGenre: rs.stationGenre,
          radioGenreGroup: rs.stationGenreGroup,
          radioColor: rs.stationColor,
          radioTrack: rs.trackTitle,
          radioTrackIndex: rs.trackIndex,
          radioTrackCount: rs.trackCount,
          radioArtist: rs.trackArtist,
          radioTrackIndexLabel: `${rs.trackNumber}/${rs.trackCount}`,
          radioOff: rs.isOff,
          radioActive: !!(this.playerCar || this.playerHeli || activeTransitSnap),
          radioBeat: rs.beatEnergy,
          radioBands: [rs.bassEnergy, rs.midEnergy, rs.highEnergy] as [number, number, number],
          radioProgress: rs.trackProgress,
          radioDjName: rs.djName,
          radioDjTagline: rs.djTagline,
          radioDjLine: rs.djLine,
          radioDjSpeaking: rs.djSpeaking,
          radioVolume: rs.volume,
          radioPortable: rs.portable,
          radioMhz: rs.tunedMhz,
          radioSignal: rs.signalStrength,
          radioBpm: rs.stationBpm,
          radioIsTalk: rs.isTalkRadio,
          radioSpeaker: rs.activeSpeaker,
          radioTrackIsCustom: rs.trackIsCustom,
          radioTrackIsAudioFile: rs.trackIsAudioFile,
          radioMixBassBoostDb: rs.mixBassBoostDb,
          radioMixFilterCutoff: rs.mixFilterCutoff,
          radioSpatialMode: this.curRadioSpatialMode,
          radioSpatialHint: this.curRadioSpatialHint,
          radioCabinBass: rs.cabinBassActive,
          radioSpeedFx: rs.speedFxLevel,
        };
      })(),
      scannerState: this.scanner.getSnapshot(this.getScannerContext()),
      ammunationBlip: this.ammuNation.getBlip(),
      ownedAttachments: this.ammuNation.getOwnedIds(),
      headshotFlash: this.headshotFlashTimer > 0,
      killCamActive: this.killCamTimer > 0,
      timeLabel: envState.timeLabel,
      weatherLabel: envState.weatherLabel,
      perfMode: this.perfMode,
      gamepadActive: !!(this.padState?.connected && this.padState.anyInputActive),
      gamepadName: this.padState?.name || '',
      missionActiveId: ms.activeId,
      missionTitle: ms.activeTitle,
      missionKind: ms.activeKind,
      missionObjective: ms.activeObjective,
      missionTimer: ms.activeTimer,
      missionProgress: ms.activeProgress,
      missionReward: ms.activeReward,
      missionDistMeters: ms.activeDistMeters,
      missionHeistObjectiveType: ms.activeHeistObjectiveType,
      missionComplication: ms.activeComplication,
      missionBonusLoot: ms.activeBonusLoot,
      missionWeaponDrop: ms.activeWeaponDrop,
      missionIsGenerated: ms.activeIsGenerated,
      missionCheckpointBonusesEarned: ms.activeCheckpointBonusesEarned,
      missionCheckpoints: ms.activeCheckpoints,
      missionRewardSummary: ms.activeRewardSummary,
      aiMissionBusy: this.aiMissionBusy,
      missionRewardPopup: this.missionRewardPopup ? { ...this.missionRewardPopup } : null,
      unreadPhoneCount: ms.unreadPhoneCount,
      incomingCall: this.incomingCall ? { ...this.incomingCall } : null,
      storyChapter: ms.storyChapter,
      storyStages: ms.storyStages,
      storyDialogue: this.storyDialogue,
      storyCompletedCount: ms.storyCompletedCount,
      storyTotalCount: ms.storyTotalCount,
      missionTarget: ms.activeTarget,
      missionNextTarget: ms.activeNextTarget,
      missionContracts: ms.contracts,
      raceState: ms.activeKind === 'race'
        ? {
            active: true,
            title: ms.activeTitle,
            checkpoint: ms.activeStep + 1,
            totalCheckpoints: ms.activeTotal,
            timeLeft: ms.activeTimer,
            elapsed: ms.activeElapsed,
            bestTimeSec: ms.activeBestTimeSec,
            countdownLabel: ms.activeCountdownLabel,
            splitBonusFlash: this.raceSplitFlash,
            splitBonusTimer: this.raceSplitFlashTimer,
            position: this.getRacePosition(),
            totalRacers: this.raceRivals.length + 1,
            rivals: this.raceRivals.map((r) => ({
              x: r.pos.x,
              z: r.pos.z,
              yaw: r.yaw,
              color: r.color,
            })),
          }
        : null,
      transitState: activeTransitSnap,
      transitBlips: this.transit.getBlips(),
      transitStationBlips: this.transit.getStationBlips(),
      stuntJumpsDone: this.stunts.getDoneCount(),
      stuntJumpsTotal: this.stunts.getTotalCount(),
      stuntRampBlips: this.stunts.getBlips(),
      garageEngineLevel: this.playerCar?.engineLevel ?? 0,
      garageTurboLevel: this.playerCar?.turboLevel ?? 0,
      garageNitroLevel: this.playerCar?.nitroLevel ?? 0,
      garageBodyColor: this.playerCar?.bodyColor ?? 0,
      garagePaintFinish: this.playerCar?.paintFinish ?? 'metallic',
      garagePearlColor: this.playerCar?.pearlColor,
      garageRimStyle: this.playerCar?.rimStyle ?? 'stock',
      garageRimColor: this.playerCar?.rimColor ?? 0xd0d7e2,
      garageSpoilerStyle: this.playerCar?.spoilerStyle ?? 'none',
      garageNeonColor: this.playerCar?.neonColor ?? null,
      garageNeonMode: this.playerCar?.neonMode ?? 'steady',
      garageNeonLayout: this.playerCar?.neonLayout ?? 'full',
      garageNitroFlameColor: this.playerCar?.nitroFlameColor ?? 0x38d8ff,
      nearGarageBayName: nearGar?.name ?? null,
      garageStats: this.getCarGarageStats(this.playerCar),
      garageSaved: this.garage.getAll().map((sv) => ({
        id: sv.id,
        name: sv.name,
        bodyColor: sv.bodyColor,
        paintFinish: sv.paintFinish,
        pearlColor: sv.pearlColor,
        rimStyle: sv.rimStyle,
        rimColor: sv.rimColor,
        spoilerStyle: sv.spoilerStyle,
        neonColor: sv.neonColor,
        neonMode: sv.neonMode,
        neonLayout: sv.neonLayout ?? 'full',
        nitroFlameColor: sv.nitroFlameColor,
        engineLevel: sv.engineLevel,
        turboLevel: sv.turboLevel,
        nitroLevel: sv.nitroLevel ?? 0,
      })),
      propertyBlips: (() => {
        this._hudPropertyBlipsBuf.length = 0;
        for (let i = 0; i < propsList.length; i++) {
          const p = propsList[i];
          this._hudPropertyBlipsBuf.push({
            x: p.x,
            z: p.z,
            category: p.category,
            owned: p.owned,
            hasIncome: p.pendingIncome > 0,
            name: p.name,
          });
        }
        return this._hudPropertyBlipsBuf;
      })(),
      propertiesOwnedCount: this.properties.getOwnedCount(),
      propertiesPendingIncome: this.properties.getTotalPending(),
      hasGameSave: !!savedState,
      saveLabel,
      realEstateSummary: this.properties.getEmpireStats(),
      propertiesList: propsList,
      cinematicBars: this.mode === 'playing' && (this.cameraMode === 'cinematic' || this.slowMoActive || this.killCamTimer > 0),
      cinematicLabel: this.cinemaLabel,
      cinematicModeActive: this.cameraMode === 'cinematic',
      actionReplayReady: this.mode === 'playing' && this.actionReplayPromptTimer > 0 && !!this.replay?.hasFrames(),
      actionReplayPrompt: this.actionReplayPromptText,
      slowMoActive: this.slowMoActive,
      timeScale: this.timeScale,
      stuntPopup: (() => {
        if (this.playerCar && this.playerCar.airborne && this.playerCar.jumpAirTime > 0.14) {
          const dist = Math.hypot(this.playerCar.pos.x - this.playerCar.jumpStartX, this.playerCar.pos.z - this.playerCar.jumpStartZ);
          const flips = this.stuntFlipCount;
          const rolls = this.stuntRollCount;
          const estScore = Math.round(dist * 12 + this.playerCar.jumpAirTime * 180 + (flips + rolls) * 350);
          const estCash = Math.round(250 + dist * 16 + this.playerCar.jumpAirTime * 220 + (flips + rolls) * 300);
          return {
            active: true,
            landed: false,
            title: 'AIR TIME',
            tier: 'CLEAN' as const,
            airtime: this.playerCar.jumpAirTime,
            distance: dist,
            height: Math.max(0, this.playerCar.jumpPeakY),
            flips,
            rolls,
            flipLabel: '',
            score: estScore,
            cash: estCash,
            isUnique: false,
            camAngleLabel: this.stuntCamAngleLabel,
          };
        }
        return this.stuntLandedPopup ?? undefined;
      })(),
      territoryBlips: this.gangs.getBlips(),
      territoriesOwned: gangCounts.owned,
      territoriesTotal: gangCounts.total,
      territoryPerksSummary: this.gangs.getActivePerks().summary,
      activeTurfWar: this.gangs.getActiveWar(),
      heliportBlips: this.heliports.getHeliportBlips(),
      maverickBlips: this.heliports.getMaverickBlips(),
      inHelicopter: !!this.playerHeli,
      inPoliceHeli: !!this.playerHeli?.isPolice,
      heliSpotlightOn: !!this.playerHeli?.spotlightOn,
      heliName: this.playerHeli?.name,
      aerialPursuit: this.aerialPursuit?.active
        ? {
            active: true,
            targetName: this.aerialPursuit.targetName,
            x: this.aerialPursuit.x,
            z: this.aerialPursuit.z,
            distM: this.playerHeli
              ? Math.round(Math.hypot(this.aerialPursuit.x - this.playerHeli.pos.x, this.aerialPursuit.z - this.playerHeli.pos.z))
              : 0,
            lockProgress: this.aerialPursuit.lockProgress,
            lockedOn: this.aerialPursuit.lockedOn,
            timeLeft: Math.max(0, Math.ceil(this.aerialPursuit.timeLeft)),
            reward: this.aerialPursuit.reward,
            level: this.aerialPursuit.level,
          }
        : null,
      altitudeM: pPos.y,
      hasParachute: this.hasParachute,
      parachuteOpen: this.parachuteOpen,
      skydiving: this.skydiving,
      heistState,
      heistBlip: this.bankHeist.getBlip(),
      ...(this.mp ? this.mp.getSnapshot(pPos.x, pPos.z) : {}),
      });
    }
  }

  private isMpRaceCountingDown(): boolean {
    const r = this.mp?.getRace();
    if (!r || r.status !== 'countdown') return false;
    return r.participants.some((p) => p.id === this.mp.getSelfId());
  }

  private teleportToMpRaceGrid(race: MpRaceState, participantIndex: number) {
    const track = MP_RACE_TRACKS.find((t) => t.id === race.trackId);
    const cp0 = race.checkpoints[0] ?? { x: 0, z: 0 };
    const cp1 = race.checkpoints[1] ?? { x: 0, z: -52 };
    const yaw = track?.startYaw ?? Math.atan2(cp1.x - cp0.x, cp1.z - cp0.z);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const row = Math.floor(participantIndex / 2);
    const side = participantIndex % 2 === 0 ? -1.8 : 1.8;
    const startX = cp0.x - fx * (10 + row * 7.5) + rx * side;
    const startZ = cp0.z - fz * (10 + row * 7.5) + rz * side;

    if (this.playerHeli) {
      this.playerHeli.piloted = false;
      this.playerHeli = null;
    }
    if (!this.playerCar) {
      const car = this.createVehicle('sports', startX, startZ, yaw, false, true);
      car.isPlayer = true;
      car.isParked = false;
      this.playerCar = car;
      this.playerFoot.group.visible = false;
    } else {
      this.playerCar.pos.set(startX, 0, startZ);
      this.playerCar.yaw = yaw;
      this.playerCar.vx = 0;
      this.playerCar.vz = 0;
      this.playerCar.speed = 0;
      this.playerCar.mesh.position.copy(this.playerCar.pos);
      this.playerCar.mesh.rotation.y = yaw;
    }
    this.waypoint = { x: cp0.x, z: cp0.z };
    this.waypointBeacon.position.set(cp0.x, 0, cp0.z);
    this.waypointBeacon.visible = true;
    this.snapCameraBehindPlayer();
  }

  private updateMultiplayerState(dt: number, nitroActive: boolean) {
    if (!this.mp) return;
    const selfId = this.mp.getSelfId();
    const mpRace = this.mp.getRace();
    const myRacer = mpRace?.participants.find((p) => p.id === selfId);
    const mpHeist = this.mp.getHeist();
    const inHeist = !!(mpHeist && mpHeist.members.some((m) => m.id === selfId));

    const activity: MpActivityMode =
      mpRace && myRacer && (mpRace.status === 'countdown' || mpRace.status === 'racing')
        ? 'race'
        : mpHeist && inHeist && mpHeist.phase !== 'lobby' && mpHeist.phase !== 'completed'
          ? 'heist'
          : 'cruise';

    const pPos = this.getPlayerPos();
    if (this.playerHeli) {
      this.mp.sendLocalState(dt, {
        x: this.playerHeli.pos.x,
        y: this.playerHeli.pos.y,
        z: this.playerHeli.pos.z,
        yaw: this.playerHeli.yaw,
        vx: this.playerHeli.vel.x,
        vz: this.playerHeli.vel.z,
        speed: Math.hypot(this.playerHeli.vel.x, this.playerHeli.vel.z),
        mode: 'heli',
        vehicleName: this.playerHeli.name,
        wantedLevel: this.wantedLevel,
        activity,
      });
    } else if (this.playerCar) {
      this.mp.sendLocalState(dt, {
        x: this.playerCar.pos.x,
        y: this.playerCar.pos.y,
        z: this.playerCar.pos.z,
        yaw: this.playerCar.yaw,
        vx: this.playerCar.vx,
        vz: this.playerCar.vz,
        speed: this.playerCar.speed,
        mode: 'car',
        vehicleKind: this.playerCar.config.kind,
        vehicleName: this.playerCar.config.name,
        bodyColor: this.playerCar.bodyColor,
        paintFinish: this.playerCar.paintFinish,
        pearlColor: this.playerCar.pearlColor,
        rimStyle: this.playerCar.rimStyle,
        rimColor: this.playerCar.rimColor,
        spoilerStyle: this.playerCar.spoilerStyle,
        neonColor: this.playerCar.neonColor,
        neonMode: this.playerCar.neonMode,
        nitroActive,
        nitroFlameColor: this.playerCar.nitroFlameColor,
        honking: !!this.keys['h'],
        wantedLevel: this.wantedLevel,
        activity,
      });
    } else {
      this.mp.sendLocalState(dt, {
        x: this.playerFootPos.x,
        y: this.playerFootPos.y,
        z: this.playerFootPos.z,
        yaw: this.playerFootYaw,
        vx: this.footVelX,
        vz: this.footVelZ,
        speed: this.playerWalkPhase > 0 ? (this.keys['shift'] ? 15.8 : 8.6) : 0,
        mode: 'foot',
        character: {
          shirtColor: this.charConfig.shirtColor,
          pantsColor: this.charConfig.pantsColor,
          skinColor: this.charConfig.skinColor,
          hairColor: this.charConfig.hairColor,
        },
        wantedLevel: this.wantedLevel,
        activity,
      });
    }

    this.mp.update(dt, xb.core?.camera?.position);

    // Synced Multiplayer Street Race checkpoint validation
    if (
      this.mode === 'playing' &&
      mpRace &&
      myRacer &&
      mpRace.status === 'racing' &&
      myRacer.rank === null &&
      myRacer.checkpointIndex < mpRace.checkpoints.length
    ) {
      const cp = mpRace.checkpoints[myRacer.checkpointIndex];
      const dist = Math.hypot(pPos.x - cp.x, pPos.z - cp.z);
      if (dist < 13.5) {
        const isLast = myRacer.checkpointIndex === mpRace.checkpoints.length - 1;
        this.mp.reportRaceCheckpoint(mpRace.raceId, myRacer.checkpointIndex);
        this.audio.playCheckpointPass(isLast);
        if (!isLast) {
          const nextCp = mpRace.checkpoints[myRacer.checkpointIndex + 1];
          this.waypoint = { x: nextCp.x, z: nextCp.z };
          this.waypointBeacon.position.set(nextCp.x, 0, nextCp.z);
          this.waypointBeacon.visible = true;
        }
      }
    }

    // Safehouse Domination Regen Buff inside own uncontested online gang turf zone
    const myGangId = this.mp.getMyGangId();
    if (this.mode === 'playing' && myGangId) {
      const activeTurf = this.mp.getActiveTurfZoneAt(pPos.x, pPos.z);
      if (activeTurf && activeTurf.ownerGangId === myGangId && !activeTurf.contested) {
        if (this.health < 100) this.health = Math.min(100, this.health + dt * 4.0);
        if (this.armor < 100) this.armor = Math.min(100, this.armor + dt * 3.0);
      }
    }

    if (this.mpGetawayPingCooldown > 0) {
      this.mpGetawayPingCooldown = Math.max(0, this.mpGetawayPingCooldown - dt);
    }

    // Synced Multiplayer Cooperative Bank Heist progression (Approach -> Hack -> Drill -> Loot -> Getaway)
    if (this.mode === 'playing' && mpHeist && inHeist) {
      const me = mpHeist.members.find((m) => m.id === selfId);
      const distSec = Math.hypot(pPos.x - mpHeist.securityPos.x, pPos.z - mpHeist.securityPos.z);
      const distVault = Math.hypot(pPos.x - mpHeist.targetPos.x, pPos.z - mpHeist.targetPos.z);
      const distGetaway = Math.hypot(pPos.x - mpHeist.getawayPos.x, pPos.z - mpHeist.getawayPos.z);
      const distEsc = Math.hypot(pPos.x - mpHeist.escapePos.x, pPos.z - mpHeist.escapePos.z);

      // Automatic GPS & tactical banner updates on phase transition
      if (mpHeist.phase !== this.mpHeistLastPhase) {
        this.mpHeistLastPhase = mpHeist.phase;
        if (mpHeist.phase === 'hack_security') {
          const tgt = me?.role === 'KIEROWCA' && !mpHeist.getawayCarReady ? mpHeist.getawayPos : mpHeist.securityPos;
          this.waypoint = { x: tgt.x, z: tgt.z };
          this.waypointBeacon.position.set(tgt.x, 0, tgt.z);
          this.waypointBeacon.visible = true;
          this.showBanner('💻 ETAP 1: ZHAKUJ TERMINAL ZABEZPIECZEŃ (KIEROWCA: PODSTAW AUTO UCIECZKOWE!)', '#38bdf8', 3.6);
        } else if (mpHeist.phase === 'drill_vault' || mpHeist.phase === 'breach') {
          const tgt = me?.role === 'KIEROWCA' && !mpHeist.getawayCarReady ? mpHeist.getawayPos : mpHeist.targetPos;
          this.waypoint = { x: tgt.x, z: tgt.z };
          this.waypointBeacon.position.set(tgt.x, 0, tgt.z);
          this.waypointBeacon.visible = true;
          this.audio.playCheckpointPass(false);
          this.showBanner('🔥 ETAP 2: ZABEZPIECZENIA ZŁAMANE — WIERĆ SKARBIEC!', '#fbbf24', 3.8);
        } else if (mpHeist.phase === 'loot') {
          this.waypoint = { x: mpHeist.targetPos.x, z: mpHeist.targetPos.z };
          this.waypointBeacon.position.set(mpHeist.targetPos.x, 0, mpHeist.targetPos.z);
          this.waypointBeacon.visible = true;
          this.audio.playCheckpointPass(true);
          this.showBanner('💰 ETAP 3: SKARBIEC OTWARTY — ZGARNIJ TORBY ZE ZŁOTEM!', '#fde047', 3.6);
        } else if (mpHeist.phase === 'getaway' || mpHeist.phase === 'escape') {
          this.waypoint = { x: mpHeist.escapePos.x, z: mpHeist.escapePos.z };
          this.waypointBeacon.position.set(mpHeist.escapePos.x, 0, mpHeist.escapePos.z);
          this.waypointBeacon.visible = true;
          this.audio.playPoliceHorn();
          this.showBanner('🚨 ETAP 4: UCIECZKA! DOSTARCZ ŁUP DO KRYJÓWKI!', '#4ade80', 4.0);
        }
      }

      // Coordinated Getaway Staging: any member driving a vehicle into getawayPos stages the getaway car (+20% bonus)
      if (
        !mpHeist.getawayCarReady &&
        this.playerCar &&
        distGetaway < 13.0 &&
        this.mpGetawayPingCooldown <= 0 &&
        (mpHeist.phase === 'approach' || mpHeist.phase === 'hack_security' || mpHeist.phase === 'drill_vault' || mpHeist.phase === 'breach' || mpHeist.phase === 'loot')
      ) {
        this.mpGetawayPingCooldown = 1.6;
        this.mp.sendHeistAction(mpHeist.heistId, 'getaway_ready');
        this.audio.playCheckpointPass(false);
        this.showBanner('🚗 AUTO UCIECZKOWE PODSTAWIONE! (+20% PREMII ZA KOORDYNACJĘ)', '#4ade80', 3.6);
      }

      if (mpHeist.phase === 'approach' && me && !me.arrived && (distSec < 18.0 || distVault < 18.0 || (me.role === 'KIEROWCA' && distGetaway < 16.0))) {
        this.mp.sendHeistAction(mpHeist.heistId, 'arrive');
        this.raiseWantedLevel(mpHeist.wantedStars, `NAPAD EKIPY: ${mpHeist.title}`);
      } else if (mpHeist.phase === 'hack_security' && distSec < 12.5) {
        this.mpBreachTickTimer -= dt;
        if (this.mpBreachTickTimer <= 0) {
          this.mpBreachTickTimer = 0.72;
          this.mp.sendHeistAction(mpHeist.heistId, 'hack_tick');
          this.spawnSparks(mpHeist.securityPos.x, 1.4, mpHeist.securityPos.z, 4);
          this.audio.playWheelTick();
        }
      } else if (mpHeist.phase === 'drill_vault' && distVault < 14.5) {
        if (mpHeist.drillJammed) {
          this.mpUnjamHoldTimer += dt;
          if (this.mpUnjamHoldTimer >= 1.8) {
            this.mpUnjamHoldTimer = 0;
            this.mp.sendHeistAction(mpHeist.heistId, 'unjam_drill');
            this.spawnSparks(mpHeist.targetPos.x, 1.35, mpHeist.targetPos.z, 8);
            this.audio.playWheelTick();
          }
        } else {
          this.mpUnjamHoldTimer = 0;
          this.mpBreachTickTimer -= dt;
          if (this.mpBreachTickTimer <= 0) {
            this.mpBreachTickTimer = 0.82;
            this.mp.sendHeistAction(mpHeist.heistId, 'drill_tick');
            this.spawnSparks(mpHeist.targetPos.x, 1.3, mpHeist.targetPos.z, 7);
          }
        }
      } else if (mpHeist.phase === 'breach' && distVault < 16.0) {
        this.mpBreachTickTimer -= dt;
        if (this.mpBreachTickTimer <= 0) {
          this.mpBreachTickTimer = 0.45;
          this.mp.sendHeistAction(mpHeist.heistId, 'breach_tick');
          this.spawnSparks(mpHeist.targetPos.x, 1.2, mpHeist.targetPos.z, 5);
        }
      } else if (mpHeist.phase === 'loot' && distVault < 11.5 && mpHeist.lootBagsCollected < mpHeist.lootBagsTotal) {
        this.mpLootTickTimer -= dt;
        if (this.mpLootTickTimer <= 0) {
          this.mpLootTickTimer = 0.75;
          this.mp.sendHeistAction(mpHeist.heistId, 'collect_bag');
          this.audio.playPickup('cash');
          if (mpHeist.lootBagsCollected + 1 >= mpHeist.lootBagsTotal) {
            this.waypoint = { x: mpHeist.escapePos.x, z: mpHeist.escapePos.z };
            this.waypointBeacon.position.set(mpHeist.escapePos.x, 0, mpHeist.escapePos.z);
            this.waypointBeacon.visible = true;
          }
        }
      } else if ((mpHeist.phase === 'getaway' || mpHeist.phase === 'escape') && me && !me.escaped) {
        const hx = mpHeist.heliExtraction;
        if (hx && hx.active) {
          if (hx.lzId !== this.mpHeliLastLzId) {
            this.mpHeliLastLzId = hx.lzId;
            this.waypoint = { x: hx.x, z: hx.z };
            this.waypointBeacon.position.set(hx.x, 0, hx.z);
            this.waypointBeacon.visible = true;
          }
          const distLz = Math.hypot(pPos.x - hx.x, pPos.z - hx.z);
          if (hx.status === 'hovering' && distLz < hx.radius) {
            this.mpHeliBoardTimer += dt;
            if (this.mpHeliBoardTimer >= 1.2) {
              this.mpHeliBoardTimer = 0;
              this.mp.sendHeistAction(mpHeist.heistId, 'board_heli');
            }
          } else {
            this.mpHeliBoardTimer = 0;
          }
        } else if (distEsc < 16.5) {
          this.mp.sendHeistAction(mpHeist.heistId, 'escaped');
        }
      }
    }
  }

  private updatePlayerCar(car: VehicleEntity, dt: number): { driftAmount: number; nitroActive: boolean } {
    const pad = this.padState;
    const accelIn = Math.max(
      this.keys['w'] || this.keys['arrowup'] ? 1 : 0,
      pad ? Math.max(pad.rt, pad.moveY < -0.25 ? -pad.moveY : 0) : 0,
    );
    const brakeIn = Math.max(
      this.keys['s'] || this.keys['arrowdown'] ? 1 : 0,
      pad ? Math.max(pad.lt, pad.moveY > 0.25 ? pad.moveY : 0) : 0,
    );
    const kbSteer = (this.keys['a'] || this.keys['arrowleft'] ? 1 : 0) - (this.keys['d'] || this.keys['arrowright'] ? 1 : 0);
    const steerIn = THREE.MathUtils.clamp(kbSteer - (pad ? pad.moveX : 0), -1, 1);
    const handbrake = !!this.keys[' '] || !!pad?.aDown;
    const nitroPressed = !!this.keys['shift'] || !!pad?.bDown;

    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    const rx = Math.cos(car.yaw);
    const rz = -Math.sin(car.yaw);

    // Decompose current world velocity into forward and lateral components
    let forwardVel = car.vx * fx + car.vz * fz;
    let lateralVel = car.vx * rx + car.vz * rz;

    if ((car.driftBoostTimer ?? 0) > 0) {
      car.driftBoostTimer = Math.max(0, (car.driftBoostTimer ?? 0) - dt);
    }
    if (this.driftBankedTimer > 0) {
      this.driftBankedTimer = Math.max(0, this.driftBankedTimer - dt);
    }

    const nitroLv = car.nitroLevel ?? 0;
    const driftExitBoost = (car.driftBoostTimer ?? 0) > 0;
    const nitroActive = nitroPressed && accelIn > 0 && this.nitro > 4;
    const nitroPerk = this.gangs ? this.gangs.getActivePerks().nitroRechargeMult : 1.0;
    const turboRecharge = (7 + car.turboLevel * 3.8 + nitroLv * 5.2) * nitroPerk;
    const turboBurn = Math.max(9.5, 28 - car.turboLevel * 3.2 - nitroLv * 4.6);
    if (nitroActive) {
      this.nitro = Math.max(0, this.nitro - dt * turboBurn);
    } else {
      this.nitro = Math.min(100, this.nitro + dt * turboRecharge);
    }

    if (this.tirePunctureTimer > 0) {
      this.tirePunctureTimer = Math.max(0, this.tirePunctureTimer - dt);
    }
    const bt = car.blownTires;
    const blownCount = bt ? (bt[0] ? 1 : 0) + (bt[1] ? 1 : 0) + (bt[2] ? 1 : 0) + (bt[3] ? 1 : 0) : 0;
    const punctured = this.tirePunctureTimer > 0 || blownCount > 0;
    const tireSpeedMul = this.tirePunctureTimer > 0 ? 0.66 : Math.max(0.56, 1 - blownCount * 0.11);
    const tireAccelMul = this.tirePunctureTimer > 0 ? 0.72 : Math.max(0.62, 1 - blownCount * 0.09);

    // Low-HP engine smoke & occasional engine stalls below 25% HP
    const hpRatio = car.health / Math.max(1, car.maxHealth);
    if ((car.engineStallTimer ?? 0) > 0) {
      car.engineStallTimer = Math.max(0, (car.engineStallTimer ?? 0) - dt);
    }
    if (hpRatio < 0.35 && car.health > 0) {
      this.vehicleSmokeTimer -= dt;
      if (this.vehicleSmokeTimer <= 0) {
        this.vehicleSmokeTimer = hpRatio < 0.2 ? 0.12 : 0.22;
        const hoodX = car.pos.x + fx * (car.config.length * 0.36);
        const hoodZ = car.pos.z + fz * (car.config.length * 0.36);
        this.driftParticles?.spawnSmoke(
          hoodX,
          car.pos.y + 1.08,
          hoodZ,
          hpRatio < 0.2 ? 0x1b1e24 : 0x3b4048,
          hpRatio < 0.2 ? 0.95 : 0.68,
          -car.vx * 0.15,
          1.7,
          -car.vz * 0.15,
          false,
          0.55,
          0.72,
        );
      }
      if (hpRatio < 0.25 && (car.engineStallTimer ?? 0) <= 0 && accelIn > 0 && Math.random() < dt * 0.28) {
        car.engineStallTimer = 0.85;
        this.showBanner('SILNIK GAŚNIE — NAPRAW W GARAŻU [L]!', '#ff9f43', 1.4);
      }
    }
    const engineStalled = (car.engineStallTimer ?? 0) > 0;

    const engMult = 1 + car.engineLevel * 0.16 + car.turboLevel * 0.04;
    const nitroBoostMult = 1 + car.turboLevel * 0.12 + nitroLv * 0.16;
    const maxSpd =
      car.config.maxSpeed *
      engMult *
      (nitroActive ? 1.3 * nitroBoostMult : driftExitBoost ? 1.1 : 1.0) *
      tireSpeedMul *
      (hpRatio < 0.3 ? 0.84 : 1.0);
    const accel =
      (engineStalled ? 0 : car.config.accel) *
      engMult *
      (nitroActive ? 1.6 * nitroBoostMult : driftExitBoost ? 1.24 : 1.0) *
      tireAccelMul;
    if (punctured && Math.abs(forwardVel) > 4.2) {
      const pullBias = bt
        ? ((bt[0] ? 1 : 0) + (bt[2] ? 1 : 0) - (bt[1] ? 1 : 0) - (bt[3] ? 1 : 0)) * 0.24
        : 0;
      const wobble = Math.sin(performance.now() * 0.017) * (0.22 + blownCount * 0.08);
      car.yaw += (pullBias + wobble) * dt;
      this.tireSparkTimer -= dt;
      if (this.tireSparkTimer <= 0) {
        this.tireSparkTimer = 0.07;
        const hw = car.config.width * 0.45;
        const hl = car.config.length * 0.32;
        for (let wi = 0; wi < 4; wi++) {
          if (bt ? bt[wi] : wi >= 2) {
            const sx = wi === 0 || wi === 2 ? -1 : 1;
            const sy = wi === 0 || wi === 1 ? 1 : -1;
            this.driftParticles.spawnDriftSparks(
              car.pos.x + rx * sx * hw + fx * sy * hl,
              car.pos.y + 0.12,
              car.pos.z + rz * sx * hw + fz * sy * hl,
              -car.vx * 0.45,
              -car.vz * 0.45,
              0.7,
              2,
            );
          }
        }
      }
    }

    if (this.missions.isRaceCountingDown() || this.isMpRaceCountingDown()) {
      // Hold car cleanly on starting grid while player revs the engine during 3-2-1 countdown
      car.vx = 0;
      car.vz = 0;
      car.speed = 0;
      car.rpmNorm = Math.min(1, 0.25 + (accelIn > 0 ? 0.65 : 0.05) + Math.random() * 0.05);
      return { driftAmount: 0, nitroActive: false };
    }

    if (accelIn > 0) {
      forwardVel += accel * dt;
    } else if (brakeIn > 0) {
      if (forwardVel > 1.0) {
        forwardVel -= car.config.brake * dt;
      } else {
        forwardVel -= car.config.accel * 0.65 * dt;
      }
    } else {
      // Natural rolling + quadratic aero drag for realistic arcade coasting (and clean full stop at crawl speed)
      const dragRate = 0.96 + (Math.abs(forwardVel) / Math.max(1, maxSpd)) * 0.52;
      forwardVel *= Math.exp(-dragRate * dt);
      if (Math.abs(forwardVel) < 0.32) forwardVel = 0;
    }

    if (handbrake) {
      forwardVel *= Math.exp(-2.15 * dt);
    }

    forwardVel = Math.max(-14, Math.min(maxSpd, forwardVel));

    // Pacejka-inspired slip angle & custom sports drift geometry
    const driftFactor = car.config.driftFactor ?? 1.0;
    const slipAngle = Math.atan2(lateralVel, Math.max(2.2, Math.abs(forwardVel)));
    car.slipAngle = slipAngle;
    const absLat = Math.abs(lateralVel);
    const absSlip = Math.abs(slipAngle);
    const driftingNow =
      (absSlip > 0.2 && absLat > 2.4 && Math.abs(forwardVel) > 7.5) ||
      (handbrake && Math.abs(forwardVel) > 8.5 && Math.abs(car.steerAngle) > 0.12);

    // Velocity-sensitive steering + snappy counter-steer assist for tight arcade drifting
    const speedNorm = Math.min(1, Math.abs(forwardVel) / Math.max(1, car.config.maxSpeed));
    const maxSteer = THREE.MathUtils.lerp(0.68, driftingNow ? 0.50 : 0.38, speedNorm * 0.74);
    const targetSteer = steerIn * maxSteer;
    car.steerAngle = THREE.MathUtils.damp(car.steerAngle, targetSteer, 17.5, dt);

    const speedFactor = Math.min(1, Math.abs(forwardVel) / 5.4);
    const dirSign = forwardVel >= -0.2 ? 1 : -1;
    const isCounterSteer = car.steerAngle * lateralVel < -0.02;
    const turnBoost = handbrake ? 1.72 : driftingNow ? (isCounterSteer ? 0.92 : 1.28 * driftFactor) : 1.04;
    const steerCurve = Math.sign(car.steerAngle) * Math.pow(Math.abs(car.steerAngle), 0.9);
    car.yaw += steerCurve * car.config.handling * speedFactor * dirSign * turnBoost * dt * 1.92;

    // Recompute basis after yaw turn and apply slip-curve lateral grip
    const nfx = Math.sin(car.yaw);
    const nfz = Math.cos(car.yaw);
    const nrx = Math.cos(car.yaw);
    const nrz = -Math.sin(car.yaw);

    // Update lateral velocity in new chassis frame for tight, controllable arcade powerslides + spoiler downforce
    const spoilerGripBonus = SPOILER_STYLES.find((s) => s.id === car.spoilerStyle)?.gripBonus ?? 0;
    const effectiveGrip = car.config.grip * (1 + spoilerGripBonus);
    lateralVel = (car.vx * nrx + car.vz * nrz);
    const baseGrip = handbrake
      ? 1.18
      : absSlip <= 0.14
        ? effectiveGrip * 1.32
        : (effectiveGrip * (isCounterSteer ? 1.08 : 0.44)) / Math.max(0.85, driftFactor);
    lateralVel *= Math.exp(-baseGrip * dt);

    // Tangential drift drive: carries brisk corner speed through tight arcade powerslides
    if (driftingNow && accelIn > 0) {
      forwardVel = Math.min(maxSpd, forwardVel + Math.min(10.5, absLat * 0.56) * driftFactor * accelIn * dt);
    }

    car.vx = nfx * forwardVel + nrx * lateralVel;
    car.vz = nfz * forwardVel + nrz * lateralVel;
    car.speed = forwardVel;

    // 6-Speed sequential transmission & rev-matched RPM simulation with unmistakable pitch drops
    if (this.gearShiftCooldown > 0) this.gearShiftCooldown = Math.max(0, this.gearShiftCooldown - dt);
    const baseMaxSpd = car.config.maxSpeed * engMult;
    const speedRatio = Math.abs(forwardVel) / Math.max(16, baseMaxSpd);
    const prevGear = car.currentGear ?? 0;
    let nextGear = 0;
    let targetRpm = 0.14;
    const airFlare = car.airborne && accelIn > 0 ? 0.26 : 0;
    const slipFlare =
      Math.min(0.24, absSlip * 0.3) + (handbrake && accelIn > 0 ? 0.28 : 0) + (nitroActive ? 0.12 : 0) + airFlare;

    if (forwardVel < -0.5) {
      nextGear = -1;
      targetRpm = THREE.MathUtils.clamp(0.18 + (-forwardVel / 14) * 0.72 + airFlare, 0.18, 0.96);
    } else if (Math.abs(forwardVel) < 0.8 && accelIn === 0) {
      nextGear = 0;
      targetRpm = 0.14;
    } else {
      const bands = [0, 0.18, 0.34, 0.51, 0.68, 0.86, 1.45];
      nextGear = 6;
      for (let g = 1; g <= 6; g++) {
        const upHyst = prevGear >= 1 && g < prevGear ? 0.025 : 0;
        if (speedRatio < bands[g] - upHyst || g === 6) {
          nextGear = g;
          break;
        }
      }
      if (this.gearShiftCooldown > 0 && prevGear >= 1 && prevGear <= 6 && nextGear !== prevGear) {
        nextGear = prevGear;
      }
      const lo = bands[nextGear - 1] * 0.76;
      const hi = bands[nextGear];
      const frac = THREE.MathUtils.clamp((speedRatio - lo) / Math.max(0.08, hi - lo), 0, 1);
      targetRpm = 0.24 + frac * 0.7 + slipFlare;
    }

    const clampedTargetRpm = THREE.MathUtils.clamp(targetRpm, 0.14, 1.0);
    const isBoostCapable = car.config.kind === 'sports' || car.config.kind === 'muscle' || car.turboLevel > 0;
    const isPerfAudio = car.config.kind === 'sports' || car.config.kind === 'muscle';

    if (nextGear !== prevGear && nextGear >= 1 && prevGear >= 1) {
      const isUpshift = nextGear > prevGear;
      this.gearShiftCooldown = 0.24;
      this.audio.playGearShift(isUpshift, isPerfAudio);
      if (isUpshift) {
        // Immediate mechanical upshift RPM pitch drop + high-boost BOV flutter release
        car.rpmNorm = THREE.MathUtils.clamp(
          Math.min(car.rpmNorm ?? 0.85, clampedTargetRpm + 0.04),
          0.26,
          0.66,
        );
        if (isBoostCapable && this.curTurboBoost > 0.28) {
          this.audio.playTurboBlowOff(this.curTurboBoost);
        }
      } else {
        // Crisp heel-toe downshift rev-match blip
        car.rpmNorm = THREE.MathUtils.clamp(Math.max(car.rpmNorm ?? 0.45, clampedTargetRpm + 0.22), 0.35, 0.96);
      }
      const popX = car.pos.x - nfx * (car.config.length * 0.48);
      const popZ = car.pos.z - nfz * (car.config.length * 0.48);
      this.spawnSmoke(popX, 0.35, popZ, isUpshift ? 0xff9b38 : 0x67d6ff, 0.52);
    } else {
      car.rpmNorm = THREE.MathUtils.damp(car.rpmNorm ?? 0.16, clampedTargetRpm, 14, dt);
    }
    car.currentGear = nextGear;

    // Throttle load & turbo spool / blow-off valve telemetry for audio synthesizer
    const throttleLoad = accelIn > 0 ? (nitroActive ? 1.0 : 0.82) : brakeIn > 0 ? 0.1 : 0.0;
    const targetTurbo =
      isBoostCapable && accelIn > 0 && forwardVel > 5
        ? THREE.MathUtils.clamp(((car.rpmNorm ?? 0.2) - 0.32) * 1.24 + (nitroActive ? 0.44 : 0) + car.turboLevel * 0.16, 0, 1.28)
        : 0;
    this.curTurboBoost = THREE.MathUtils.damp(this.curTurboBoost, targetTurbo, accelIn > 0 ? 4.2 : 8.2, dt);
    if (this.prevThrottleLoad > 0.45 && accelIn === 0 && this.curTurboBoost > 0.32) {
      this.audio.playTurboBlowOff(this.curTurboBoost);
    }
    this.prevThrottleLoad = throttleLoad;
    this.curThrottleLoad = throttleLoad;

    // Drift combo, multiplier & exit boost banking
    if (driftingNow) {
      car.drifting = true;
      car.driftGraceTimer = 0.78;
      const gain = (absLat * 24 + absSlip * 96) * (Math.abs(forwardVel) / 14) * dt;
      car.driftPoints = (car.driftPoints ?? 0) + gain;
      const pts = car.driftPoints;
      car.driftMultiplier = pts >= 1400 ? 4 : pts >= 650 ? 3 : pts >= 220 ? 2 : 1;
    } else {
      car.drifting = false;
      if ((car.driftGraceTimer ?? 0) > 0) {
        car.driftGraceTimer = Math.max(0, (car.driftGraceTimer ?? 0) - dt);
      } else if ((car.driftPoints ?? 0) > 0) {
        const earned = Math.round((car.driftPoints ?? 0) * (car.driftMultiplier ?? 1));
        if (earned >= 65) {
          this.score += earned;
          this.cash += Math.round(earned * 0.24);
          this.nitro = Math.min(100, this.nitro + Math.min(28, 10 + Math.round(earned / 90)));
          this.driftBankedScore = earned;
          this.driftBankedTimer = 2.1;
          car.driftBoostTimer = 0.88;
          this.audio.playPickup('cash');
          const exX = car.pos.x - nfx * (car.config.length * 0.48);
          const exZ = car.pos.z - nfz * (car.config.length * 0.48);
          this.spawnSmoke(exX, 0.36, exZ, 0x3ec6ff, 0.75);
        }
        car.driftPoints = 0;
        car.driftMultiplier = 1;
      }
    }

    // Substepped position integration + multi-point vehicle building/pier collision (prevents high-speed tunneling!)
    const stepDist = Math.hypot(car.vx * dt, car.vz * dt);
    const subSteps = Math.max(1, Math.min(6, Math.ceil(stepDist / 0.72)));
    const subDt = dt / subSteps;
    const halfW = car.config.width * 0.5;
    const halfL = car.config.length * 0.5;
    let wallHit = false;
    let wallNx = 0;
    let wallNz = 0;
    let worstVn = 0;
    let hitPosX = car.pos.x;
    let hitPosZ = car.pos.z;

    const nearVehs: VehicleEntity[] = [];
    if (subSteps > 1) {
      const searchR = stepDist + 14;
      const searchRSq = searchR * searchR;
      for (let vi = 0; vi < this.vehicles.length; vi++) {
        const ov = this.vehicles[vi];
        if (ov === car || Math.abs(ov.pos.y - car.pos.y) > 2.5) continue;
        const ddx = ov.pos.x - car.pos.x;
        const ddz = ov.pos.z - car.pos.z;
        if (ddx * ddx + ddz * ddz < searchRSq) nearVehs.push(ov);
      }
    }
    const subTrams = subSteps > 1 && this.transit ? this.transit.getStreetTramColliders() : [];
    const carMass = this.getVehicleMass(car.config.kind);
    let subCrashDone = false;

    for (let st = 0; st < subSteps; st++) {
      const tryX = car.pos.x + car.vx * subDt;
      const tryZ = car.pos.z + car.vz * subDt;
      const col = this.resolveVehicleBuildingCollision(tryX, tryZ, car.yaw, halfW, halfL);
      car.pos.x = col.x;
      car.pos.z = col.z;
      if (col.hit) {
        wallHit = true;
        wallNx = col.nx;
        wallNz = col.nz;
        hitPosX = col.x;
        hitPosZ = col.z;
        const vn = car.vx * col.nx + car.vz * col.nz;
        if (vn < worstVn) worstVn = vn;
        if (vn < 0) {
          // Always cancel inward velocity (clean wall slide on graze, solid bounce on hard impact)
          const bounce = vn < -2.2 ? 1.38 : 1.02;
          car.vx -= col.nx * vn * bounce;
          car.vz -= col.nz * vn * bounce;
          car.speed = car.vx * nfx + car.vz * nfz;
        }
      }

      // Anti-tunneling substep OBB check against nearby vehicles & street trams at high speed
      for (let ni = 0; ni < nearVehs.length; ni++) {
        const ov = nearVehs[ni];
        const hit = this.testObbVsObb(
          car.pos.x,
          car.pos.z,
          car.yaw,
          halfW,
          halfL,
          ov.pos.x,
          ov.pos.z,
          ov.yaw,
          ov.config.width * 0.5,
          ov.config.length * 0.5,
        );
        if (!hit) continue;
        const oMass = this.getVehicleMass(ov.config.kind) * (ov.isParked ? 1.25 : 1.0);
        const invA = 1 / carMass;
        const invB = 1 / oMass;
        const invSum = invA + invB;
        const push = hit.pen + 0.02;
        car.pos.x -= hit.nx * push * (invA / invSum);
        car.pos.z -= hit.nz * push * (invA / invSum);
        ov.pos.x += hit.nx * push * (invB / invSum);
        ov.pos.z += hit.nz * push * (invB / invSum);
        const relN = (ov.vx - car.vx) * hit.nx + (ov.vz - car.vz) * hit.nz;
        if (relN < 0) {
          const j = (-1.28 * relN) / invSum;
          car.vx -= hit.nx * j * invA;
          car.vz -= hit.nz * j * invA;
          ov.vx += hit.nx * j * invB;
          ov.vz += hit.nz * j * invB;
          car.speed = car.vx * nfx + car.vz * nfz;
          ov.speed = ov.vx * Math.sin(ov.yaw) + ov.vz * Math.cos(ov.yaw);
          if (!subCrashDone && -relN > 2.8) {
            subCrashDone = true;
            const impact = Math.min(1, -relN / 20);
            const midX = (car.pos.x + ov.pos.x) * 0.5;
            const midZ = (car.pos.z + ov.pos.z) * 0.5;
            this.audio.playCrash(impact);
            this.cameraShake = Math.max(this.cameraShake, impact * 0.62);
            this.spawnSparks(midX, 0.8, midZ, 14);
            this.applyChassisDeformation(car, midX, midZ, impact * 0.9);
            this.applyChassisDeformation(ov, midX, midZ, impact * 0.9);
            car.health = Math.max(12, car.health - impact * 7);
            ov.health = Math.max(8, ov.health - impact * 10);
          }
        }
      }

      for (let ti = 0; ti < subTrams.length; ti++) {
        const tr = subTrams[ti];
        if (Math.abs(car.pos.y - tr.y) > 2.8) continue;
        const hit = this.testObbVsObb(car.pos.x, car.pos.z, car.yaw, halfW, halfL, tr.x, tr.z, tr.yaw, tr.halfW, tr.halfL);
        if (!hit) continue;
        car.pos.x -= hit.nx * (hit.pen + 0.04);
        car.pos.z -= hit.nz * (hit.pen + 0.04);
        const relN = (tr.vx - car.vx) * hit.nx + (tr.vz - car.vz) * hit.nz;
        if (relN < 0) {
          car.vx += hit.nx * relN * 1.32;
          car.vz += hit.nz * relN * 1.32;
          car.speed = car.vx * nfx + car.vz * nfz;
          if (!subCrashDone && -relN > 2.4) {
            subCrashDone = true;
            const impact = Math.min(1, -relN / 18);
            this.audio.playCrash(Math.max(0.4, impact));
            this.cameraShake = Math.max(this.cameraShake, impact * 0.72);
            this.spawnSparks(car.pos.x + hit.nx * halfW, 0.9, car.pos.z + hit.nz * halfW, 16);
            this.applyChassisDeformation(car, car.pos.x + hit.nx * halfW, car.pos.z + hit.nz * halfW, impact);
            car.health = Math.max(10, car.health - impact * 14);
          }
        }
      }
    }

    if (wallHit && worstVn < -2.2) {
      const impact = Math.min(1, -worstVn / 24);
      this.audio.playCrash(impact);
      this.cameraShake = Math.max(this.cameraShake, impact * 0.55);
      this.spawnSparks(hitPosX - wallNx * Math.max(0.7, halfW), 0.65, hitPosZ - wallNz * Math.max(0.7, halfW), 10);
      if (worstVn < -6.5) {
        car.driftPoints = 0;
        car.driftMultiplier = 1;
        car.driftGraceTimer = 0;
        car.drifting = false;
      }
      if (impact > 0.24) {
        this.applyChassisDeformation(car, hitPosX - wallNx * 0.9, hitPosZ - wallNz * 0.9, impact);
      }
      if (worstVn < -14.5) {
        const crashSide = (hitPosX - car.pos.x) * nrx + (hitPosZ - car.pos.z) * nrz;
        this.blowVehicleTire(car, crashSide < 0 ? 0 : 1);
      }
      if (impact > 0.35) {
        const armorMult = this.gangs ? this.gangs.getActivePerks().vehicleDmgMult : 1.0;
        this.applyDamage(impact * 12);
        car.health = Math.max(15, car.health - impact * 10 * armorMult);
      }
    }

    // Suspension roll & pitch (with authentic motorcycle/scooter corner lean!)
    const isTwoWheel = isTwoWheelerKind(car.config.kind);
    const maxLean = car.config.kind === 'escooter' ? 0.24 : isTwoWheel ? 0.44 : 0.14;
    const targetRoll = isTwoWheel
      ? THREE.MathUtils.clamp(-car.steerAngle * speedFactor * 0.48 - lateralVel * 0.025, -maxLean, maxLean)
      : THREE.MathUtils.clamp(-lateralVel * 0.018 - car.steerAngle * speedFactor * 0.075, -0.14, 0.14);
    const targetPitch = THREE.MathUtils.clamp(
      (brakeIn > 0 && forwardVel > 2 ? (isTwoWheel ? 0.075 : 0.045) : 0) -
        (accelIn > 0 ? (car.config.kind === 'motorcycle' ? 0.095 : 0.035) : 0) -
        (nitroActive || driftExitBoost ? (car.config.kind === 'motorcycle' ? 0.08 : 0.03) : 0),
      isTwoWheel ? -0.18 : -0.08,
      isTwoWheel ? 0.12 : 0.08,
    );
    if (!car.airborne) {
      car.roll = THREE.MathUtils.damp(car.roll, targetRoll, isTwoWheel ? 11 : 9, dt);
      car.pitch = THREE.MathUtils.damp(car.pitch, targetPitch, 8, dt);
    }

    // Stunt ramp climbing, ballistic vertical launch & landing cash rewards!
    const sidewalkY = isOnSidewalk(car.pos.x, car.pos.z) ? 0.24 : 0;
    const rampSample = this.stunts.sampleRamp(car.pos.x, car.pos.z, car.yaw);
    const groundY = Math.max(sidewalkY, rampSample ? rampSample.height : 0);

    if (!car.airborne) {
      if (rampSample) {
        car.pos.y = Math.max(car.pos.y, rampSample.height);
        if (rampSample.forwardAligned && car.speed > 5) {
          car.activeRampId = rampSample.ramp.id;
          car.pitch = THREE.MathUtils.damp(car.pitch, -rampSample.slopeAngle, 14, dt);
          car.vy = Math.max(car.vy, car.speed * Math.sin(rampSample.slopeAngle) * 1.24);
          car.jumpStartX = car.pos.x;
          car.jumpStartZ = car.pos.z;
        } else {
          car.pos.y = THREE.MathUtils.damp(car.pos.y, groundY, 16, dt);
        }
      } else if (car.vy > 2.8 && car.pos.y > groundY + 0.5) {
        car.airborne = true;
        car.jumpStartX = car.pos.x;
        car.jumpStartZ = car.pos.z;
        car.jumpAirTime = 0;
        car.jumpPeakY = car.pos.y;
        this.stuntFlipAccum = 0;
        this.stuntRollAccum = 0;
        this.stuntFlipCount = 0;
        this.stuntRollCount = 0;
      } else {
        car.vy = 0;
        car.activeRampId = null;
        car.pos.y = THREE.MathUtils.damp(car.pos.y, groundY, 16, dt);
      }
    }

    if (car.airborne) {
      car.vy -= 18.5 * dt;
      car.pos.y += car.vy * dt;
      car.jumpAirTime += dt;
      car.jumpPeakY = Math.max(car.jumpPeakY, car.pos.y);

      // Mid-air stunt flips (W/S) and barrel rolls (A/D)
      const flipInput = (this.keys['w'] || this.keys['arrowup'] ? 1 : 0) - (this.keys['s'] || this.keys['arrowdown'] ? 1 : 0);
      const rollInput = (this.keys['a'] || this.keys['arrowleft'] ? 1 : 0) - (this.keys['d'] || this.keys['arrowright'] ? 1 : 0);
      if (flipInput !== 0) {
        const dp = flipInput * 4.9 * dt;
        car.pitch += dp;
        this.stuntFlipAccum += dp;
        this.stuntFlipCount = Math.floor(Math.abs(this.stuntFlipAccum) / (Math.PI * 1.55));
      } else if (this.stuntFlipCount === 0) {
        car.pitch = THREE.MathUtils.damp(car.pitch, THREE.MathUtils.clamp(-car.vy * 0.032, -0.34, 0.34), 8, dt);
      }
      if (rollInput !== 0) {
        const dr = rollInput * 5.6 * dt;
        car.roll += dr;
        this.stuntRollAccum += dr;
        this.stuntRollCount = Math.floor(Math.abs(this.stuntRollAccum) / (Math.PI * 1.55));
      }

      if (car.pos.y <= groundY) {
        car.pos.y = groundY;
        car.airborne = false;
        const impactSpd = Math.abs(car.vy);
        car.vy = 0;
        if (impactSpd > 5) {
          this.cameraShake = Math.max(this.cameraShake, Math.min(0.7, impactSpd * 0.032));
          this.audio.playCrash(Math.min(0.65, impactSpd * 0.04));
          this.spawnSparks(car.pos.x, groundY + 0.2, car.pos.z, 10);
        }
        const jumpDist = Math.hypot(car.pos.x - car.jumpStartX, car.pos.z - car.jumpStartZ);
        const flips = this.stuntFlipCount;
        const rolls = this.stuntRollCount;
        const totalSpins = flips + rolls;
        if ((car.jumpAirTime >= 0.42 && jumpDist >= 10) || totalSpins >= 1) {
          const isUnique = car.activeRampId ? this.stunts.markCompleted(car.activeRampId) : false;
          const stuntPts = Math.round(jumpDist * 14 + car.jumpAirTime * 210 + car.jumpPeakY * 35 + totalSpins * 420 + (isUnique ? 750 : 0));
          const cashReward = Math.round(450 + jumpDist * 16 + car.jumpAirTime * 220 + totalSpins * 350 + (isUnique ? 600 : 0));
          this.cash += cashReward;
          this.score += stuntPts;
          this.audio.playPickup('heist');
          const rampDef = this.stunts.getRampById(car.activeRampId);
          const flipParts: string[] = [];
          if (flips > 0) flipParts.push(`${flips}× ${this.stuntFlipAccum >= 0 ? 'FRONTFLIP' : 'BACKFLIP'}`);
          if (rolls > 0) flipParts.push(`${rolls}× BARREL ROLL`);
          const tier: 'CLEAN' | 'AWESOME' | 'INSANE!' | 'GODLIKE!!' =
            totalSpins >= 2 || stuntPts >= 1800
              ? 'GODLIKE!!'
              : totalSpins >= 1 || jumpDist >= 28 || isUnique
                ? 'INSANE!'
                : jumpDist >= 18 || car.jumpAirTime >= 1.1
                  ? 'AWESOME'
                  : 'CLEAN';
          this.stuntLandedPopup = {
            active: true,
            landed: true,
            title: isUnique ? (rampDef?.name ?? 'UNIKALNY SKOK') : 'SKOK KASKADERSKI',
            tier,
            airtime: car.jumpAirTime,
            distance: jumpDist,
            height: Math.max(0, car.jumpPeakY),
            flips,
            rolls,
            flipLabel: flipParts.join(' • '),
            score: stuntPts,
            cash: cashReward,
            isUnique,
            camAngleLabel: '',
          };
          this.stuntLandedTimer = 3.8;
          this.actionReplayPromptTimer = 7.0;
          this.actionReplayPromptText = `SKOK ${Math.round(jumpDist)}m • POWTÓRKA SLOW-MO [I]`;
          this.replay?.markHighlight('stunt');
        }
        car.activeRampId = null;
        car.pitch = 0;
        car.roll = 0;
        this.stuntFlipAccum = 0;
        this.stuntRollAccum = 0;
        this.stuntFlipCount = 0;
        this.stuntRollCount = 0;
      }
    }

    // Steering front wheels & rolling all wheels with accurate per-vehicle radius
    for (const fp of car.frontPivots) fp.rotation.y = car.steerAngle * 0.92;
    const wheelRadius =
      car.config.kind === 'escooter'
        ? 0.14
        : car.config.kind === 'scooter'
          ? 0.23
          : car.config.kind === 'motorcycle'
            ? 0.34
            : car.config.kind === 'suv' || car.config.kind === 'ambulance'
              ? 0.44
              : 0.37;
    const wheelSpin = (car.speed / wheelRadius) * dt;
    const rearSpinMult = driftingNow || (handbrake && accelIn > 0) || nitroActive ? 1.58 : 1.0;
    for (let wi = 0; wi < car.wheels.length; wi++) {
      car.wheels[wi].rotation.x += (car.wheels.length === 2 ? wi === 1 : wi >= 2) ? wheelSpin * rearSpinMult : wheelSpin;
    }

    // Dynamic glowing taillight LED intensity, lens halo sprites & asphalt light pools
    const braking = brakeIn > 0 || handbrake;
    for (const bl of car.brakeLights) {
      (bl.material as THREE.MeshStandardMaterial).emissiveIntensity = braking ? 4.8 : 1.75;
    }
    if (car.brakeGlowSprites) {
      for (const gs of car.brakeGlowSprites) {
        (gs.material as THREE.SpriteMaterial).opacity = braking ? 0.92 : 0.44;
      }
    }
    if (car.brakeGlowPools) {
      for (const bp of car.brakeGlowPools) {
        (bp.material as THREE.MeshBasicMaterial).opacity = braking ? 0.56 : 0.18;
      }
    }

    // Tire smoke plumes + incandescent drift sparks + persistent asphalt skidmarks
    const wheelspinLaunch = accelIn > 0 && handbrake ? 0.36 : 0;
    const brakeLockup = brakeIn > 0 && forwardVel > 13 ? 0.26 : 0;
    const driftAmount = car.airborne
      ? 0
      : Math.min(
          1,
          Math.max(
            0,
            (Math.abs(lateralVel) - 2.1) / 7.0 +
              (handbrake && Math.abs(forwardVel) > 6 ? 0.48 : 0) +
              wheelspinLaunch +
              brakeLockup,
          ),
        );
    this.smokeTimer -= dt;
    this.skidTimer -= dt;
    const halfAxle = Math.max(0.72, car.config.width * 0.42);
    const rearX = car.pos.x - nfx * (car.config.length * 0.31);
    const rearZ = car.pos.z - nfz * (car.config.length * 0.31);
    const speedSq = car.vx * car.vx + car.vz * car.vz;
    const travelYaw = speedSq > 4.0 ? Math.atan2(car.vx, car.vz) : car.yaw;
    if (driftAmount > 0.22 && this.skidTimer <= 0) {
      this.skidTimer = 0.026;
      this.spawnSkidmark(rearX + nrx * halfAxle, rearZ + nrz * halfAxle, travelYaw, driftAmount);
      this.spawnSkidmark(rearX - nrx * halfAxle, rearZ - nrz * halfAxle, travelYaw, driftAmount);
    }
    if ((driftAmount > 0.2 || nitroActive || driftExitBoost) && this.smokeTimer <= 0) {
      this.smokeTimer = nitroActive || driftExitBoost ? 0.032 : THREE.MathUtils.lerp(0.056, 0.028, driftAmount);
      const exRearX = car.pos.x - nfx * (car.config.length * 0.46);
      const exRearZ = car.pos.z - nfz * (car.config.length * 0.46);
      if (driftAmount > 0.2) {
        const outVx = -nfx * 2.2 - lateralVel * nrx * 0.25;
        const outVz = -nfz * 2.2 - lateralVel * nrz * 0.25;
        const isBurnout = wheelspinLaunch > 0 || brakeLockup > 0;
        this.driftParticles.spawnDriftSmokePlume(
          exRearX + nrx * halfAxle,
          0.22,
          exRearZ + nrz * halfAxle,
          outVx + nrx * 1.4,
          outVz + nrz * 1.4,
          driftAmount,
          isBurnout,
        );
        this.driftParticles.spawnDriftSmokePlume(
          exRearX - nrx * halfAxle,
          0.22,
          exRearZ - nrz * halfAxle,
          outVx - nrx * 1.4,
          outVz - nrz * 1.4,
          driftAmount,
          isBurnout,
        );

        // Hot incandescent drift sparks off loaded outer rear wheel & undertray during aggressive powerslides
        if (driftAmount > 0.36 && (absLat > 3.4 || (handbrake && Math.abs(forwardVel) > 10.5))) {
          const outerSide = lateralVel >= 0 ? -1 : 1;
          const sparkX = exRearX + nrx * halfAxle * outerSide;
          const sparkZ = exRearZ + nrz * halfAxle * outerSide;
          const trailVx = -car.vx * 0.42 - nfx * 6.5 + nrx * outerSide * 2.4;
          const trailVz = -car.vz * 0.42 - nfz * 6.5 + nrz * outerSide * 2.4;
          const sparkCount = driftAmount > 0.72 ? 4 : 2;
          this.driftParticles.spawnDriftSparks(sparkX, 0.14, sparkZ, trailVx, trailVz, driftAmount, sparkCount, false);
        }
      }
      if (nitroActive || driftExitBoost) {
        const customFlame = car.nitroFlameColor;
        const highNitro = (car.nitroLevel ?? 0) >= 2 || car.turboLevel >= 3;
        const nitroFlameCol =
          customFlame === -1
            ? new THREE.Color().setHSL(((performance.now() * 0.0014) % 1 + 1) % 1, 1.0, 0.58).getHex()
            : customFlame !== undefined && customFlame !== null
              ? customFlame
              : highNitro && Math.floor(performance.now() / 65) % 2 === 0
                ? 0xff45e8
                : 0x38d8ff;
        this.driftParticles.spawnSmoke(
          exRearX,
          0.38,
          exRearZ,
          nitroActive ? nitroFlameCol : 0xff9a2b,
          nitroActive ? (highNitro ? 0.96 : 0.74) : 0.58,
          -nfx * 10.8,
          0.45,
          -nfz * 10.8,
          true,
          0.26,
          0.84,
        );
        this.driftParticles.spawnSparks(
          exRearX,
          0.36,
          exRearZ,
          highNitro ? 5 : 3,
          -car.vx * 0.38 - nfx * 12.0,
          0.6,
          -car.vz * 0.38 - nfz * 12.0,
          10.5,
          nitroActive ? nitroFlameCol : 0xffb347,
          0xffffff,
        );
      }
    }

    // Reckless driving detection (extreme speeding, nitro, drifting, or stolen cop car near patrolling police!)
    let nearCop = false;
    for (const v of this.vehicles) {
      if (v.isPolice && !v.isPlayer && Math.hypot(v.pos.x - car.pos.x, v.pos.z - car.pos.z) < 58) {
        if (this.hasLineOfSight(v.pos.x, v.pos.z, car.pos.x, car.pos.z)) {
          nearCop = true;
          break;
        }
      }
    }
    const isReckless = Math.abs(forwardVel) > 28 || nitroActive || Math.abs(lateralVel) > 5.0 || (car.isPolice && nearCop);
    if (isReckless && this.wantedLevel === 0) {
      const rate =
        (Math.abs(forwardVel) > 28 ? 22 : 0) +
        (nitroActive ? 26 : 0) +
        (Math.abs(lateralVel) > 5.0 ? 20 : 0) +
        (car.isPolice && nearCop ? 34 : 0);
      const prevHeat = this.recklessHeat;
      this.recklessHeat = Math.min(100, this.recklessHeat + rate * (nearCop ? 1.85 : 1.0) * dt);
      if (nearCop && prevHeat < 38 && this.recklessHeat >= 38 && this.policeHornCooldown <= 0) {
        this.audio.playPoliceHorn();
        this.policeHornCooldown = 4.2;
      }
      if (this.recklessHeat >= 100) {
        this.recklessHeat = 0;
        this.raiseWantedLevel(1, car.isPolice ? 'WYKRYTO KRADZIONY RADIOWÓZ!' : 'NIEBEZPIECZNA JAZDA — POŚCIG POLICJI!');
      }
    } else if (this.wantedLevel === 0 && (this.currentWeapon === 'unarmed' || this.playerCar || this.playerHeli)) {
      this.recklessHeat = Math.max(0, this.recklessHeat - dt * 18);
    }

    // Hold user's manual 360° look orbit for 3.2s before gently recentering while driving
    if (this.freeCamHoldTimer > 0 && !this.isDraggingCam && !this.pointerLocked) {
      this.freeCamHoldTimer = Math.max(0, this.freeCamHoldTimer - dt);
    }
    if (!this.isDraggingCam && !this.pointerLocked && !this.aimHeld && this.driveByHoldTimer <= 0 && this.freeCamHoldTimer <= 0 && Math.abs(forwardVel) > 4) {
      this.camOrbitYaw = THREE.MathUtils.damp(this.camOrbitYaw, 0, 1.85, dt);
      this.camOrbitPitch = THREE.MathUtils.damp(this.camOrbitPitch, 0.24, 1.4, dt);
    }

    return { driftAmount, nitroActive };
  }

  private updatePlayerHeli(h: MaverickEntity, dt: number) {
    const pad = this.padState;
    const kbFwd = (this.keys['w'] || this.keys['arrowup'] ? 1 : 0) - (this.keys['s'] || this.keys['arrowdown'] ? 1 : 0);
    const kbTurn = (this.keys['a'] || this.keys['arrowleft'] ? 1 : 0) - (this.keys['d'] || this.keys['arrowright'] ? 1 : 0);
    const kbUp = (this.keys[' '] ? 1 : 0) - (this.keys['shift'] || this.keys['c'] ? 1 : 0);
    const fwdIn = THREE.MathUtils.clamp(kbFwd - (pad ? pad.moveY : 0), -1, 1);
    const turnIn = THREE.MathUtils.clamp(
      kbTurn - (pad ? pad.moveX : 0) + (pad?.lbDown ? 0.85 : 0) - (pad?.rbDown ? 0.85 : 0),
      -1,
      1,
    );
    const upIn = THREE.MathUtils.clamp(kbUp + (pad ? pad.rt - pad.lt + (pad.aDown ? 1 : 0) - (pad.bDown ? 1 : 0) : 0), -1, 1);

    // Smooth yaw turn & banking tilt
    h.yaw += turnIn * 1.65 * dt;
    const fx = Math.sin(h.yaw);
    const fz = Math.cos(h.yaw);
    const targetSpeed = fwdIn * 44;
    const desiredVx = fx * targetSpeed;
    const desiredVz = fz * targetSpeed;
    const desiredVy = upIn * 22;

    h.vel.x = THREE.MathUtils.damp(h.vel.x, desiredVx, 2.2, dt);
    h.vel.z = THREE.MathUtils.damp(h.vel.z, desiredVz, 2.2, dt);
    h.vel.y = THREE.MathUtils.damp(h.vel.y, desiredVy, 2.8, dt);

    h.pos.addScaledVector(h.vel, dt);
    h.pos.x = THREE.MathUtils.clamp(h.pos.x, WORLD_MIN - 20, WORLD_MAX_X + 120);
    h.pos.z = THREE.MathUtils.clamp(h.pos.z, WORLD_MIN - 20, WORLD_MAX_Z + 20);
    h.pos.y = THREE.MathUtils.clamp(h.pos.y, 0.1, 185);

    const padY = this.heliports.getPadGroundY(h.pos.x, h.pos.z, h.pos.y);
    const floorY = padY !== null ? padY + 0.1 : 0.1;
    if (h.pos.y <= floorY) {
      h.pos.y = floorY;
      if (h.vel.y < 0) h.vel.y = 0;
      h.vel.x *= Math.exp(-3.5 * dt);
      h.vel.z *= Math.exp(-3.5 * dt);
    }

    h.pitch = THREE.MathUtils.damp(h.pitch, fwdIn * 0.28, 4.5, dt);
    h.roll = THREE.MathUtils.damp(h.roll, turnIn * 0.34, 4.5, dt);
  }

  private toggleHeliSpotlight() {
    if (!this.playerHeli) return;
    this.playerHeli.spotlightOn = !this.playerHeli.spotlightOn;
    this.audio.playPickup('cash');
    this.showBanner(
      this.playerHeli.spotlightOn ? 'SZPERACZ ŚMIGŁOWCA: WŁĄCZONY [L]' : 'SZPERACZ ŚMIGŁOWCA: WYŁĄCZONY [L]',
      this.playerHeli.spotlightOn ? '#93d5ff' : '#94a3b8',
      1.6,
    );
  }

  private buildAerialTargetBeacon(): THREE.Group {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.15, 4.6),
      new THREE.MeshStandardMaterial({ color: 0xff2e44, roughness: 0.25, metalness: 0.6 }),
    );
    hull.position.y = 0.78;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.7, 2.3),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2, metalness: 0.75 }),
    );
    cabin.position.set(0, 1.55, -0.2);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.1, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff3b4a, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    ring.position.y = 0.14;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 2.0, 28, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff3b4a,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.y = 14;
    g.add(hull, cabin, ring, beam);
    return g;
  }

  private toggleAerialPursuit() {
    if (this.aerialPursuit?.active) {
      this.clearAerialPursuit();
      this.showBanner('POŚCIG POWIETRZNY ANULOWANY', '#94a3b8', 1.8);
      return;
    }
    this.startAerialPursuit(1);
  }

  private startAerialPursuit(level: number) {
    if (!this.playerHeli) return;
    this.clearAerialPursuit();
    const rx = ROAD_CENTERS[Math.floor(Math.random() * ROAD_CENTERS.length)];
    const rz = ROAD_CENTERS[Math.floor(Math.random() * ROAD_CENTERS.length)];
    const goalX = ROAD_CENTERS[Math.floor(Math.random() * ROAD_CENTERS.length)];
    const goalZ = ROAD_CENTERS[Math.floor(Math.random() * ROAD_CENTERS.length)];
    const names = ['UCIECZKOWY INFERNUS', 'KURIER KARTELU', 'RABUŚ BANKOWY'];
    const beacon = this.buildAerialTargetBeacon();
    beacon.position.set(rx, 0, rz);
    this.add(beacon);

    this.playerHeli.spotlightOn = true;
    const reward = 2400 + (level - 1) * 950;
    this.aerialPursuit = {
      active: true,
      targetName: names[(level - 1) % names.length],
      x: rx,
      z: rz,
      vx: 0,
      vz: 0,
      goalX,
      goalZ,
      speed: 22 + Math.min(14, (level - 1) * 4),
      lockProgress: 0,
      lockedOn: false,
      timeLeft: 95,
      reward,
      level,
      beacon,
    };
    this.waypoint = { x: rx, z: rz };
    this.audio.playPickup('heist');
    this.showBanner(
      `POŚCIG POWIETRZNY #${level}: NAMIERZ ${this.aerialPursuit.targetName} SZPERACZEM! (+$${reward})`,
      '#38bdf8',
      4.2,
    );
  }

  private clearAerialPursuit() {
    if (this.aerialPursuit) {
      this.remove(this.aerialPursuit.beacon);
      this.aerialPursuit.beacon.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (mat && !Array.isArray(mat)) mat.dispose();
      });
      this.aerialPursuit = null;
    }
  }

  private updateAerialPursuit(dt: number) {
    const ap = this.aerialPursuit;
    if (!ap || !ap.active) return;

    ap.timeLeft -= dt;
    if (ap.timeLeft <= 0) {
      this.showBanner('PODEJRZANY UCIEKŁ! POŚCIG POWIETRZNY ZAKOŃCZONY', '#ff5c6c', 3.0);
      this.clearAerialPursuit();
      return;
    }

    // Move fleeing vehicle dynamically along the open-world road grid!
    const dx = ap.goalX - ap.x;
    const dz = ap.goalZ - ap.z;
    const distGoal = Math.hypot(dx, dz);
    if (distGoal < 12) {
      ap.goalX = ROAD_CENTERS[Math.floor(Math.random() * ROAD_CENTERS.length)];
      ap.goalZ = ROAD_CENTERS[Math.floor(Math.random() * ROAD_CENTERS.length)];
    } else {
      ap.vx = (dx / distGoal) * ap.speed;
      ap.vz = (dz / distGoal) * ap.speed;
      ap.x += ap.vx * dt;
      ap.z += ap.vz * dt;
      ap.beacon.rotation.y = Math.atan2(ap.vx, ap.vz);
    }
    ap.beacon.position.set(ap.x, 0, ap.z);
    this.waypoint = { x: ap.x, z: ap.z };

    // Pulse beacon ring
    const ring = ap.beacon.children[2];
    if (ring) {
      const s = 1 + 0.16 * Math.sin(performance.now() * 0.008);
      ring.scale.set(s, s, 1);
    }

    // Spotlight tracking lock-on mechanic
    if (this.playerHeli && this.playerHeli.spotlightOn && this.playerHeli.pos.y > 5) {
      const sp = this.playerHeli.spotlightGroundPos;
      const beamDist = Math.hypot(sp.x - ap.x, sp.z - ap.z);
      const heliDist = Math.hypot(this.playerHeli.pos.x - ap.x, this.playerHeli.pos.z - ap.z);
      ap.lockedOn = beamDist < 17.5 && heliDist < 120;
      if (ap.lockedOn) {
        const rate = this.playerHeli.isPolice ? 0.34 : 0.25;
        ap.lockProgress = Math.min(1.0, ap.lockProgress + rate * dt);
      } else {
        ap.lockProgress = Math.max(0, ap.lockProgress - 0.08 * dt);
      }
    } else {
      ap.lockedOn = false;
      ap.lockProgress = Math.max(0, ap.lockProgress - 0.05 * dt);
    }

    if (ap.lockProgress >= 1.0) {
      this.cash += ap.reward;
      this.score += 800;
      this.spawnSmoke(ap.x, 1.5, ap.z, 0x38bdf8, 3.0, true);
      this.spawnSparks(ap.x, 1.5, ap.z, 18);
      this.audio.playPickup('heist');
      const nextLvl = ap.level + 1;
      const name = ap.targetName;
      const reward = ap.reward;
      this.clearAerialPursuit();
      this.showBanner(
        `PRZECHWYCONO: ${name}! +$${reward.toLocaleString('pl-PL')} • [O] KOLEJNY POŚCIG #${nextLvl}`,
        '#3dff9e',
        4.2,
      );
    }
  }

  private updatePlayerOnFoot(dt: number) {
    const pad = this.padState;
    const kbF = (this.keys['w'] || this.keys['arrowup'] ? 1 : 0) - (this.keys['s'] || this.keys['arrowdown'] ? 1 : 0);
    const kbS = (this.keys['d'] || this.keys['arrowright'] ? 1 : 0) - (this.keys['a'] || this.keys['arrowleft'] ? 1 : 0);
    const fIn = THREE.MathUtils.clamp(kbF - (pad ? pad.moveY : 0), -1, 1);
    const sIn = THREE.MathUtils.clamp(kbS + (pad ? pad.moveX : 0), -1, 1);
    const running = !!this.keys['shift'] || !!pad?.aDown || !!pad?.l3Down;

    let mx = 0;
    let mz = 0;
    const moveAnalogMag = Math.min(1, Math.hypot(fIn, sIn));
    if (moveAnalogMag > 0.01) {
      // Decoupled 360° camera-relative movement (prevents A/D camera spin feedback loop!)
      const moveRefYaw = this.cameraMode === 'fps' ? this.playerFootYaw : this.camOnFootYaw + this.camOrbitYaw;
      const camFwdX = Math.sin(moveRefYaw);
      const camFwdZ = Math.cos(moveRefYaw);
      const camRightX = -camFwdZ;
      const camRightZ = camFwdX;
      mx = camFwdX * fIn + camRightX * sIn;
      mz = camFwdZ * fIn + camRightZ * sIn;
      const len = Math.hypot(mx, mz) || 1;
      mx /= len;
      mz /= len;
    }

    const padY = this.heliports.getPadGroundY(this.playerFootPos.x, this.playerFootPos.z, this.playerFootPos.y);
    const groundY = padY !== null ? padY + 0.08 : isOnSidewalk(this.playerFootPos.x, this.playerFootPos.z) ? 0.24 : 0;

    // Skydiving & steerable parachute glide physics
    if (this.playerFootPos.y > groundY + 1.4 || this.skydiving || this.parachuteOpen) {
      this.skydiving = true;
      if (this.hasParachute && !this.parachuteOpen && this.playerFootPos.y < groundY + 14 && this.footVelY < -6) {
        // Gentle automatic safety chute deploy before impact
        this.deployParachute();
      }
      if (this.parachuteOpen) {
        const glideSpeed = fIn > 0 ? 18 : fIn < 0 ? 5 : 11;
        this.playerFootYaw -= sIn * 1.9 * dt;
        const gFx = Math.sin(this.playerFootYaw);
        const gFz = Math.cos(this.playerFootYaw);
        this.footVelX = THREE.MathUtils.damp(this.footVelX, gFx * glideSpeed, 2.5, dt);
        this.footVelZ = THREE.MathUtils.damp(this.footVelZ, gFz * glideSpeed, 2.5, dt);
        this.footVelY = THREE.MathUtils.damp(this.footVelY, -5.8, 3.2, dt);
      } else {
        this.footVelX = THREE.MathUtils.damp(this.footVelX, mx * 16, 1.8, dt);
        this.footVelZ = THREE.MathUtils.damp(this.footVelZ, mz * 16, 1.8, dt);
        this.footVelY = Math.max(-38, this.footVelY - 22 * dt);
        if (mx !== 0 || mz !== 0) {
          this.playerFootYaw = Math.atan2(mx, mz);
        }
      }
      this.playerFootPos.x += this.footVelX * dt;
      this.playerFootPos.z += this.footVelZ * dt;
      this.playerFootPos.y += this.footVelY * dt;

      if (this.playerFootPos.y <= groundY) {
        this.playerFootPos.y = groundY;
        this.footVelX = 0;
        this.footVelY = 0;
        this.footVelZ = 0;
        this.skydiving = false;
        this.parachuteOpen = false;
        this.heliports.parachuteGroup.visible = false;
        this.audio.playCrash(0.25);
        this.showBanner('BEZPIECZNE LĄDOWANIE!', '#5ee68a', 1.8);
      }

      const swing = this.parachuteOpen ? 0.18 : Math.sin(performance.now() * 0.015) * 0.4;
      this.playerFoot.leftLeg.rotation.x = swing;
      this.playerFoot.rightLeg.rotation.x = -swing;
      this.playerFoot.leftArm.rotation.x = this.parachuteOpen ? -2.4 : -0.9;
      this.playerFoot.rightArm.rotation.x = this.parachuteOpen ? -2.4 : -0.9;
      this.playerFoot.group.position.copy(this.playerFootPos);
      this.playerFoot.group.rotation.y = this.playerFootYaw;
      return;
    }

    if (moveAnalogMag > 0.01) {
      // Crisp, energetic running & sprinting speed scaled by analog stick deflection
      const moveSpd = (running ? 15.8 : 8.6) * (0.35 + 0.65 * moveAnalogMag);
      if (padY !== null) {
        // Walking freely on elevated sky-high rooftop helipad deck
        this.playerFootPos.x += mx * moveSpd * dt;
        this.playerFootPos.z += mz * moveSpd * dt;
      } else {
        const next = this.resolveBuildingCollision(
          this.playerFootPos.x + mx * moveSpd * dt,
          this.playerFootPos.z + mz * moveSpd * dt,
          0.55,
        );
        this.playerFootPos.x = next.x;
        this.playerFootPos.z = next.z;
      }
      if (this.cameraMode !== 'fps') {
        const targetYaw = Math.atan2(mx, mz);
        let yawDiff = targetYaw - this.playerFootYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        this.playerFootYaw += yawDiff * Math.min(1, dt * 16);
      } else {
        // In FPS, character body stays aligned with look direction for crisp 360° strafing
        this.playerFootYaw = this.camOnFootYaw;
      }
      this.playerWalkPhase += dt * (running ? 19 : 12.5);
    } else {
      this.playerWalkPhase = 0;
    }

    // Solid on-foot collision against all nearby vehicles, street trams & grounded helicopters (never phase through!)
    if (padY === null) {
      const footR = 0.44;
      for (let vi = 0; vi < this.vehicles.length; vi++) {
        const v = this.vehicles[vi];
        if (Math.abs(v.pos.y - this.playerFootPos.y) > 2.2) continue;
        const hit = this.testObbVsCircle(
          this.playerFootPos.x,
          this.playerFootPos.z,
          footR,
          v.pos.x,
          v.pos.z,
          v.yaw,
          v.config.width * 0.5 + 0.06,
          v.config.length * 0.5 + 0.06,
        );
        if (hit) {
          this.playerFootPos.x += hit.nx * hit.pen;
          this.playerFootPos.z += hit.nz * hit.pen;
          const vSpd = Math.abs(v.speed);
          if (vSpd > 5.2 && !v.isParked) {
            const push = Math.min(1.8, vSpd * 0.085);
            this.playerFootPos.x += hit.nx * push;
            this.playerFootPos.z += hit.nz * push;
            this.cameraShake = Math.max(this.cameraShake, Math.min(0.65, vSpd * 0.032));
            this.audio.playCrash(Math.min(0.65, vSpd * 0.035));
            this.applyDamage(Math.min(14, vSpd * 0.55));
          }
        }
      }
      const trams = this.transit?.getStreetTramColliders();
      if (trams) {
        for (let ti = 0; ti < trams.length; ti++) {
          const tr = trams[ti];
          if (Math.abs(tr.y - this.playerFootPos.y) > 2.8) continue;
          const hit = this.testObbVsCircle(
            this.playerFootPos.x,
            this.playerFootPos.z,
            footR,
            tr.x,
            tr.z,
            tr.yaw,
            tr.halfW + 0.08,
            tr.halfL + 0.08,
          );
          if (hit) {
            this.playerFootPos.x += hit.nx * hit.pen;
            this.playerFootPos.z += hit.nz * hit.pen;
            const tSpd = Math.abs(tr.speed);
            if (tSpd > 3.5) {
              this.playerFootPos.x += hit.nx * Math.min(2.2, tSpd * 0.12);
              this.playerFootPos.z += hit.nz * Math.min(2.2, tSpd * 0.12);
              this.cameraShake = Math.max(this.cameraShake, 0.72);
              this.audio.playCrash(0.7);
              this.applyDamage(Math.min(20, tSpd * 0.8));
            }
          }
        }
      }
      // Keep final pushed foot position outside buildings too
      const clampWall = this.resolveBuildingCollision(this.playerFootPos.x, this.playerFootPos.z, 0.45);
      this.playerFootPos.x = clampWall.x;
      this.playerFootPos.z = clampWall.z;
    }

    // Smoothly step up onto raised concrete sidewalks (y = 0.24) or stay flush on rooftop pad
    this.playerFootPos.y = THREE.MathUtils.damp(this.playerFootPos.y, groundY, 14, dt);

    const swing = Math.sin(this.playerWalkPhase) * (fIn !== 0 || sIn !== 0 ? (running ? 0.8 : 0.5) : 0);
    this.playerFoot.leftLeg.rotation.x = swing;
    this.playerFoot.rightLeg.rotation.x = -swing;
    this.playerFoot.leftArm.rotation.x = -swing * 0.8;
    if (this.meleeSwingTimer > 0) {
      const p = 1 - this.meleeSwingTimer / 0.26;
      this.playerFoot.rightArm.rotation.x = -2.25 + p * 2.85;
      this.playerFoot.rightArm.rotation.z = -0.35 + Math.sin(p * Math.PI) * 0.85;
    } else if ((this.aimHeld || this.lockOnManual || this.fireStanceTimer > 0) && WEAPON_PRESETS[this.currentWeapon].kind === 'firearm') {
      const kick = Math.min(0.28, this.fpRecoil * 0.28);
      const aimPitch = (this.currentWeapon === 'shotgun' || this.currentWeapon === 'rpg' ? -1.64 : -1.56) - kick;
      this.playerFoot.rightArm.rotation.x = THREE.MathUtils.damp(this.playerFoot.rightArm.rotation.x, aimPitch, 18, dt);
      this.playerFoot.rightArm.rotation.z = THREE.MathUtils.damp(this.playerFoot.rightArm.rotation.z, 0.04, 14, dt);
    } else {
      this.playerFoot.rightArm.rotation.x = THREE.MathUtils.damp(this.playerFoot.rightArm.rotation.x, swing * 0.8, 12, dt);
      this.playerFoot.rightArm.rotation.z = THREE.MathUtils.damp(this.playerFoot.rightArm.rotation.z, 0.045, 12, dt);
    }
    this.playerFoot.group.position.copy(this.playerFootPos);
    this.playerFoot.group.rotation.y = this.playerFootYaw;
  }

  private spawnSkidmark(x: number, z: number, yaw: number, intensity = 0.6) {
    this.driftParticles?.spawnSkidmark(x, z, yaw, intensity);
  }

  private updateTrafficAndPolice(
    dt: number,
    nsSignal: 'green' | 'amber' | 'red' = 'green',
    ewSignal: 'green' | 'amber' | 'red' = 'red',
  ) {
    const pPos = this.getPlayerPos();
    const isPlaying = this.mode === 'playing';

    // Scale police cruiser dispatch rate dramatically across 1★..5★
    if (isPlaying) {
      this.policeSpawnTimer -= dt;
      if (this.policeSpawnTimer <= 0) {
        this.policeSpawnTimer = this.wantedLevel === 0 ? 4.5 : Math.max(0.7, 3.85 - this.wantedLevel * 0.65);
        this.spawnPoliceIfNeeded();
      }
    }

    // Active LSPD street patrol detection on foot: brandishing firearms right in front of a patrol cruiser escalates heat!
    if (isPlaying && this.wantedLevel === 0 && !this.playerCar && !this.playerHeli) {
      const holdingWeapon = this.currentWeapon !== 'unarmed';
      if (holdingWeapon) {
        let sawWeapon = false;
        for (const v of this.vehicles) {
          if (!v.isPolice || v.isPlayer) continue;
          const d = Math.hypot(v.pos.x - pPos.x, v.pos.z - pPos.z);
          if (d < 40 && this.hasLineOfSight(v.pos.x, v.pos.z, pPos.x, pPos.z)) {
            sawWeapon = true;
            break;
          }
        }
        if (sawWeapon) {
          const rate = this.aimHeld ? 46 : 24;
          const prevHeat = this.recklessHeat;
          this.recklessHeat = Math.min(100, this.recklessHeat + rate * dt);
          if (prevHeat < 35 && this.recklessHeat >= 35 && this.policeHornCooldown <= 0) {
            this.audio.playPoliceHorn();
            this.policeHornCooldown = 4.2;
          }
          if (this.recklessHeat >= 100) {
            this.recklessHeat = 0;
            this.raiseWantedLevel(1, 'BRANDISHING A WEAPON IN PUBLIC!');
          }
        } else {
          this.recklessHeat = Math.max(0, this.recklessHeat - dt * 16);
        }
      } else {
        this.recklessHeat = Math.max(0, this.recklessHeat - dt * 20);
      }
    }

    // Populate shared civilian traffic update context once per frame (zero per-vehicle object churn)
    this._trafficRemoteBuf.length = 0;
    const remotes = this.mp?.getRemotePlayers();
    if (remotes && remotes.length > 0) {
      for (let ri = 0; ri < remotes.length; ri++) {
        const rp = remotes[ri];
        this._trafficRemoteBuf.push({
          x: rp.x,
          z: rp.z,
          inVehicle: rp.mode === 'car',
        });
      }
    }
    const listenerYaw = this.playerCar
      ? this.playerCar.yaw
      : this.playerHeli
        ? this.playerHeli.yaw
        : this.playerFootYaw;
    const playerSirenActive = this.isPlayerSirenActive();
    this._trafficSirenBuf.length = 0;
    if (isPlaying) {
      if (playerSirenActive && this.playerCar) {
        this._trafficSirenBuf.push({
          x: this.playerCar.pos.x,
          z: this.playerCar.pos.z,
          yaw: this.playerCar.yaw,
          speed: Math.abs(this.playerCar.speed),
          isPlayer: true,
        });
      }
      if (this.wantedLevel > 0) {
        for (let i = 0; i < this.vehicles.length; i++) {
          const sv = this.vehicles[i];
          if (!sv.isPolice || sv.isPlayer || sv.isParked) continue;
          if (Math.hypot(sv.pos.x - pPos.x, sv.pos.z - pPos.z) > 150) continue;
          this._trafficSirenBuf.push({
            x: sv.pos.x,
            z: sv.pos.z,
            yaw: sv.yaw,
            speed: Math.abs(sv.speed),
            isPlayer: false,
          });
        }
      }
    }
    const trafficCtx = {
      dt,
      isPlaying,
      wantedLevel: this.wantedLevel,
      playerSirenActive,
      sirenSources: this._trafficSirenBuf,
      nsSignal,
      ewSignal,
      playerPos: pPos,
      playerYaw: listenerYaw,
      playerCar: this.playerCar,
      playerOnFoot: isPlaying && !this.playerCar && !this.playerHeli && !this.transit?.getActiveVehicle(),
      vehicles: this.vehicles,
      pedestrians: this.pedestrians,
      activePedIndices: this.activePedIndices,
      busStops: this.transit ? this.transit.getBusStops() : [],
      trams: this.transit ? this.transit.getStreetTramColliders() : null,
      remotePlayers: this._trafficRemoteBuf,
      resolveVehicleBuildingCollision: (x: number, z: number, yaw: number, hw: number, hl: number) =>
        this.resolveVehicleBuildingCollision(x, z, yaw, hw, hl),
      playTrafficHorn: (kind: string, pattern: 'tap' | 'short' | 'double' | 'long', dist: number, pan: number) =>
        this.audio.playTrafficHorn(kind, pattern, dist, pan),
      onCivilianHornTriggered: (hx: number, hz: number) => {
        this._hornOriginVec.set(hx, 0, hz);
        this.scareNearbyPedestrians(this._hornOriginVec, 11.5);
      },
    };

    for (const v of this.vehicles) {
      if (v.isPlayer) continue;
      if (v.isParked) {
        // Coast smoothly to a stop if player bailed out while moving!
        const spd = Math.hypot(v.vx, v.vz);
        if (spd > 0.15) {
          const damp = Math.exp(-3.4 * dt);
          v.vx *= damp;
          v.vz *= damp;
          v.speed *= damp;
          const col = this.resolveVehicleBuildingCollision(
            v.pos.x + v.vx * dt,
            v.pos.z + v.vz * dt,
            v.yaw,
            v.config.width * 0.5,
            v.config.length * 0.5,
          );
          v.pos.x = col.x;
          v.pos.z = col.z;
          if (col.hit) {
            const vn = v.vx * col.nx + v.vz * col.nz;
            if (vn < 0) {
              v.vx -= col.nx * vn * 1.25;
              v.vz -= col.nz * vn * 1.25;
              v.speed = v.vx * Math.sin(v.yaw) + v.vz * Math.cos(v.yaw);
            }
          }
          for (const w of v.wheels) w.rotation.x += (v.speed / 0.38) * dt;
        } else {
          v.vx = 0;
          v.vz = 0;
          v.speed = 0;
        }
        const parkedRoll =
          spd <= 0.15 && (v.config.kind === 'motorcycle' || v.config.kind === 'scooter')
            ? 0.11
            : spd <= 0.15 && v.config.kind === 'escooter'
              ? 0.04
              : 0;
        v.roll = THREE.MathUtils.damp(v.roll, parkedRoll, 8, dt);
        v.pitch = THREE.MathUtils.damp(v.pitch, 0, 8, dt);
        continue;
      }

      if (v.isPolice && isPlaying && this.wantedLevel > 0) {
        // Tactical 4-role Police Pursuit AI (+ LKP Sector Search when player breaks line of sight!):
        //  0 = PIT Rear-Quarter Unit, 1 = Road-Grid Cutoff Interceptor, 2 = Box-In Flanker, 3 = Tactical SWAT Gunner
        const copIdx = parseInt(v.id.split('_')[1] || '0', 10);
        const roleCount = this.wantedLevel >= 3 ? 4 : 3;
        const role = v.isSwat && this.wantedLevel >= 4 && copIdx % 2 === 1 ? 3 : copIdx % roleCount;
        const searchingLkp = !this.wantedSpottedNow && this.hasLastSpotted;
        const focusX = searchingLkp ? this.lastSpottedX : pPos.x;
        const focusZ = searchingLkp ? this.lastSpottedZ : pPos.z;
        const distToPlayer = Math.hypot(pPos.x - v.pos.x, pPos.z - v.pos.z);
        const dist = Math.hypot(focusX - v.pos.x, focusZ - v.pos.z);

        // Tactical forward redeployment when a cruiser lags behind a fast fleeing suspect
        const redeployDist = this.wantedLevel >= 4 ? 138 : 168;
        if (distToPlayer > redeployDist) {
          const nearbyRoads = ROAD_CENTERS.filter(
            (rc) => Math.abs(rc - focusX) < 135 || Math.abs(rc - focusZ) < 135,
          );
          const roadPool = nearbyRoads.length > 0 ? nearbyRoads : ROAD_CENTERS;
          const pVx = this.playerCar ? this.playerCar.vx : Math.sin(this.playerFootYaw) * 8;
          const pVz = this.playerCar ? this.playerCar.vz : Math.cos(this.playerFootYaw) * 8;
          const axis: 'x' | 'z' = Math.abs(pVx) > Math.abs(pVz) ? 'x' : 'z';
          const road = roadPool[Math.floor(Math.random() * roadPool.length)];
          const aheadSign = (axis === 'z' ? pVz : pVx) >= 0 ? 1 : -1;
          const baseAlong = axis === 'z' ? focusZ : focusX;
          const along = THREE.MathUtils.clamp(baseAlong + aheadSign * (64 + Math.random() * 48), -1110, 1110);
          const rx = axis === 'z' ? road + 3.4 : along;
          const rz = axis === 'z' ? along : road + 3.4;
          if (Math.hypot(rx - pPos.x, rz - pPos.z) > 48) {
            const rYaw = Math.atan2(focusX - rx, focusZ - rz);
            const rCol = this.resolveVehicleBuildingCollision(rx, rz, rYaw, v.config.width * 0.5, v.config.length * 0.5);
            v.pos.set(rCol.x, 0, rCol.z);
            v.yaw = rYaw;
            v.speed = 20 + this.wantedLevel * 2;
            v.vx = Math.sin(v.yaw) * v.speed;
            v.vz = Math.cos(v.yaw) * v.speed;
            v.stuckTimer = 0;
            v.avoidTimer = 0;
            continue;
          }
        }

        let aimX = focusX;
        let aimZ = focusZ;
        if (searchingLkp) {
          // Sweep rotating search sectors around Last Known Position instead of cheating via player position
          v.policeTactic = 'search';
          const sweepAng = performance.now() * 0.00038 + copIdx * 1.57;
          const sweepR = 24 + (copIdx % 3) * 16;
          aimX = focusX + Math.cos(sweepAng) * sweepR;
          aimZ = focusZ + Math.sin(sweepAng) * sweepR;
        } else if (role === 3) {
          v.policeTactic = 'gunner';
          // Tactical standoff: position 20-26m out for disciplined LSPD/SWAT cover fire
          const standoffAng = Math.atan2(v.pos.x - pPos.x, v.pos.z - pPos.z);
          aimX = pPos.x + Math.sin(standoffAng) * 21;
          aimZ = pPos.z + Math.cos(standoffAng) * 21;
        } else if (this.playerCar && dist > 5) {
          const pSpeed = Math.abs(this.playerCar.speed);
          if (role === 0) {
            v.policeTactic = 'pit';
            if (dist < 32 && pSpeed > 5.0) {
              // Aggressive PIT maneuver: target rear quarter panel to spin fleeing suspect out
              const pYaw = this.playerCar.yaw;
              const side = copIdx % 2 === 0 ? 1 : -1;
              const fx = Math.sin(pYaw);
              const fz = Math.cos(pYaw);
              const rx = Math.cos(pYaw) * side;
              const rz = -Math.sin(pYaw) * side;
              aimX = pPos.x - fx * 1.65 + rx * 1.7 + this.playerCar.vx * 0.28;
              aimZ = pPos.z - fz * 1.65 + rz * 1.7 + this.playerCar.vz * 0.28;
            }
          } else if (role === 1) {
            v.policeTactic = 'intercept';
            // Predictive road-grid cutoff ahead of fleeing player
            const lead = THREE.MathUtils.clamp(dist / 34, 0.55, 1.55);
            const rawX = pPos.x + this.playerCar.vx * lead;
            const rawZ = pPos.z + this.playerCar.vz * lead;
            const snapX = Math.round(rawX / 52) * 52;
            const snapZ = Math.round(rawZ / 52) * 52;
            aimX = THREE.MathUtils.lerp(rawX, snapX, 0.42);
            aimZ = THREE.MathUtils.lerp(rawZ, snapZ, 0.42);
          } else {
            v.policeTactic = 'flank';
            if (pSpeed > 2.5) {
              const pYaw = this.playerCar.yaw;
              const side = copIdx % 2 === 0 ? 1 : -1;
              const perpX = Math.cos(pYaw) * side;
              const perpZ = -Math.sin(pYaw) * side;
              // At 4-5 stars, flankers actively box-in & pinch inward instead of leaving wide gap
              const pinchDist = this.wantedLevel >= 4 ? 2.8 : 4.0;
              aimX = pPos.x + perpX * pinchDist + this.playerCar.vx * 0.36;
              aimZ = pPos.z + perpZ * pinchDist + this.playerCar.vz * 0.36;
            }
          }
        } else {
          v.policeTactic = role === 1 ? 'intercept' : role === 2 ? 'flank' : 'pit';
        }

        const dx = aimX - v.pos.x;
        const dz = aimZ - v.pos.z;

        // Track stuck timer and trigger smart reverse-and-turn recovery
        const moveSpd = Math.hypot(v.vx, v.vz);
        if (dist > 7.5 && moveSpd < 1.8) {
          v.stuckTimer += dt;
        } else {
          v.stuckTimer = Math.max(0, v.stuckTimer - dt * 1.5);
        }

        let desiredYaw = Math.atan2(dx, dz);
        let reversing = false;
        if (v.stuckTimer > 0.78) {
          reversing = true;
          v.avoidTimer = 0.62;
          v.avoidDir = copIdx % 2 === 0 ? 1 : -1;
          if (v.stuckTimer > 1.45) v.stuckTimer = 0;
        }

        // Dual-whisker building obstacle probes so police navigate blocks smoothly
        if (!reversing) {
          if (v.avoidTimer > 0) {
            v.avoidTimer -= dt;
            desiredYaw += v.avoidDir * 1.05;
          } else {
            const leftYaw = v.yaw + 0.42;
            const rightYaw = v.yaw - 0.42;
            const probeF = this.resolveBuildingCollision(v.pos.x + Math.sin(v.yaw) * 7.8, v.pos.z + Math.cos(v.yaw) * 7.8, 1.5);
            const probeL = this.resolveBuildingCollision(v.pos.x + Math.sin(leftYaw) * 7.2, v.pos.z + Math.cos(leftYaw) * 7.2, 1.3);
            const probeR = this.resolveBuildingCollision(v.pos.x + Math.sin(rightYaw) * 7.2, v.pos.z + Math.cos(rightYaw) * 7.2, 1.3);
            if (probeF.hit || probeL.hit || probeR.hit) {
              if (probeL.hit && !probeR.hit) v.avoidDir = -1;
              else if (probeR.hit && !probeL.hit) v.avoidDir = 1;
              else v.avoidDir = Math.sin(desiredYaw - v.yaw) >= 0 ? 1 : -1;
              v.avoidTimer = 0.52;
              desiredYaw += v.avoidDir * 1.15;
            }
          }
        }

        // Soft separation from other police cruisers so chase packs fan out cleanly
        for (const other of this.vehicles) {
          if (other === v || !other.isPolice) continue;
          const odx = v.pos.x - other.pos.x;
          const odz = v.pos.z - other.pos.z;
          const od = Math.hypot(odx, odz);
          if (od < 7.0 && od > 0.01) {
            const awayYaw = Math.atan2(odx, odz);
            const sepDiff = this.wrapAngle(awayYaw - desiredYaw);
            desiredYaw += sepDiff * (1 - od / 7.0) * 0.42;
          }
        }

        // Shortest-angle turn (O(1) finite-safe wrap prevents any Infinity hang)
        const angleDiff = this.wrapAngle(desiredYaw - v.yaw);

        const maxTurn = (2.75 + this.wantedLevel * 0.34) * dt;
        if (reversing) {
          v.yaw += v.avoidDir * maxTurn * 1.12;
          v.speed = THREE.MathUtils.damp(v.speed, -9.2, 4.8, dt);
        } else {
          v.yaw += THREE.MathUtils.clamp(angleDiff, -maxTurn, maxTurn);
          const roleBoost = role === 1 ? 1.14 : role === 0 ? 1.10 : role === 3 ? 1.0 : 1.06;
          // Rubberband catchup at 2-5 stars so high-speed supercars still feel real police pressure
          const catchup = distToPlayer > 32 ? 1 + Math.min(0.32, (distToPlayer - 32) * 0.0042 + this.wantedLevel * 0.024) : 1.0;
          const targetSpeed = searchingLkp
            ? Math.min(v.config.maxSpeed * 0.68, 20.5)
            : role === 3 && distToPlayer < 24
              ? Math.max(5.5, (this.playerCar ? Math.abs(this.playerCar.speed) : 0) * 0.8)
              : dist > 8.5
                ? Math.min(v.config.maxSpeed * roleBoost * catchup, 24 + this.wantedLevel * 4.2)
                : dist > 4.2
                  ? 14.5 + this.wantedLevel * 0.8
                  : 5.5;
          v.speed = THREE.MathUtils.damp(v.speed, targetSpeed, 3.6 + this.wantedLevel * 0.25, dt);
        }

        // Occasional LSPD airhorn chirp when closing in fast
        if (!reversing && !searchingLkp && distToPlayer < 24 && distToPlayer > 9 && this.policeHornCooldown <= 0 && Math.random() < dt * 0.24) {
          this.audio.playPoliceHorn();
          this.policeHornCooldown = 5.0 + Math.random() * 3.0;
        }

        v.vx = Math.sin(v.yaw) * v.speed;
        v.vz = Math.cos(v.yaw) * v.speed;
        const col = this.resolveVehicleBuildingCollision(
          v.pos.x + v.vx * dt,
          v.pos.z + v.vz * dt,
          v.yaw,
          v.config.width * 0.5,
          v.config.length * 0.5,
        );
        v.pos.x = col.x;
        v.pos.z = col.z;
        if (col.hit) {
          v.speed *= -0.3;
          v.vx = Math.sin(v.yaw) * v.speed;
          v.vz = Math.cos(v.yaw) * v.speed;
          v.avoidDir = Math.random() > 0.5 ? 1 : -1;
          v.avoidTimer = 0.65;
          v.stuckTimer += 0.35;
        }
        v.roll = THREE.MathUtils.damp(v.roll, THREE.MathUtils.clamp(-angleDiff * 0.1, -0.11, 0.11), 7, dt);
        for (const fp of v.frontPivots) fp.rotation.y = THREE.MathUtils.clamp(angleDiff * 1.4, -0.48, 0.48);
        for (const w of v.wheels) w.rotation.x += (v.speed / 0.38) * dt;

        // Armed police cruisers & SWAT units open fire at 3+ stars with genuine building line-of-sight!
        if (
          this.wantedLevel >= 3 &&
          !searchingLkp &&
          distToPlayer < (v.isSwat ? 58 : 46) &&
          distToPlayer > 5.5 &&
          this.policeFireCooldown <= 0 &&
          this.hasLineOfSight(v.pos.x, v.pos.z, pPos.x, pPos.z)
        ) {
          this.policeFireCooldown = Math.max(v.isSwat ? 0.38 : 0.48, 1.55 - (this.wantedLevel - 3) * 0.46);
          this._shotStartVec.set(v.pos.x + Math.sin(v.yaw) * 0.9, 1.58, v.pos.z + Math.cos(v.yaw) * 0.9);
          this._shotEndVec.set(
            pPos.x + (Math.random() - 0.5) * 2.2,
            pPos.y + 0.9 + Math.random() * 0.8,
            pPos.z + (Math.random() - 0.5) * 2.2,
          );
          this.spawnTracer(this._shotStartVec, this._shotEndVec, 0.026, 0xff9b38, 0.11, 0.94);
          this.spawnFlash(this._shotStartVec, 0.24, 0xffe099, 0.065, 0.95);
          this.spawnSparks(this._shotStartVec.x, this._shotStartVec.y, this._shotStartVec.z, 3);
          this.audio.playGunshot(v.isSwat ? 'rifle' : 'pistol');
          this.traffic?.onGunshot(
            this._shotStartVec,
            this.vehicles,
            46,
            pPos,
            listenerYaw,
            (kind, pattern, dist, pan) => this.audio.playTrafficHorn(kind, pattern, dist, pan),
          );
          if (Math.random() < (this.wantedLevel >= 5 ? 0.62 : 0.40)) {
            if (this.playerCar) {
              this.playerCar.health = Math.max(10, this.playerCar.health - (v.isSwat ? 5.2 : 3.8));
              this.spawnSparks(pPos.x, 1.1, pPos.z, 4);
            } else {
              this.applyDamage((v.isSwat ? 8 : 5) + this.wantedLevel);
            }
          }
        }
      } else {
        this.traffic.updateCivilianVehicle(v, trafficCtx);
      }
    }
  }

  private updateVehicleVsVehicleCollisions() {
    const pPos = this.getPlayerPos();
    const activeDistSq = 88 * 88;
    const trams = this.transit ? this.transit.getStreetTramColliders() : [];

    // Collect active vehicle indices once in pooled array to eliminate per-frame GC churn
    const activeIndices = this._activeVehIndicesBuf;
    activeIndices.length = 0;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const dx = v.pos.x - pPos.x;
      const dz = v.pos.z - pPos.z;
      if (v.isPlayer || v.isPolice || dx * dx + dz * dz < activeDistSq) {
        activeIndices.push(i);
      }
    }

    // 2-pass exact OBB-vs-OBB SAT solver with fast squared-distance broadphase & early exit
    for (let iter = 0; iter < 2; iter++) {
      let anyVehHit = false;
      // 1. Vehicle vs Vehicle solid OBB collisions (covers sports, muscle, SUV, buses, motorcycles, parked cars!)
      for (let ai = 0; ai < activeIndices.length; ai++) {
        const a = this.vehicles[activeIndices[ai]];
        const aHW = a.config.width * 0.5;
        const aHL = a.config.length * 0.5;
        const aMass = this.getVehicleMass(a.config.kind) * (a.isParked ? 1.25 : 1.0);

        for (let bi = ai + 1; bi < activeIndices.length; bi++) {
          const b = this.vehicles[activeIndices[bi]];
          if (a.isParked && b.isParked) continue;
          if (Math.abs(a.pos.y - b.pos.y) > 2.5) continue;

          const bHW = b.config.width * 0.5;
          const bHL = b.config.length * 0.5;
          // Fast broadphase reject eliminates ~98% of OBB SAT trig/projection work
          const bdx = b.pos.x - a.pos.x;
          const bdz = b.pos.z - a.pos.z;
          const maxR = aHL + bHL + 1.4;
          if (bdx * bdx + bdz * bdz > maxR * maxR) continue;
          const hit = this.testObbVsObb(a.pos.x, a.pos.z, a.yaw, aHW, aHL, b.pos.x, b.pos.z, b.yaw, bHW, bHL);
          if (!hit) continue;
          anyVehHit = true;

          const bMass = this.getVehicleMass(b.config.kind) * (b.isParked ? 1.25 : 1.0);
          const invA = 1 / aMass;
          const invB = 1 / bMass;
          const invSum = invA + invB;

          // 100% penetration resolution (+ slight slop margin so meshes never z-fight or pass through)
          const pushTotal = hit.pen + 0.015;
          const shareA = invA / invSum;
          const shareB = invB / invSum;
          a.pos.x -= hit.nx * pushTotal * shareA;
          a.pos.z -= hit.nz * pushTotal * shareA;
          b.pos.x += hit.nx * pushTotal * shareB;
          b.pos.z += hit.nz * pushTotal * shareB;

          const rvx = b.vx - a.vx;
          const rvz = b.vz - a.vz;
          const relNormal = rvx * hit.nx + rvz * hit.nz;
          if (relNormal < 0) {
            const restitution = 0.28;
            const j = (-(1 + restitution) * relNormal) / invSum;
            a.vx -= hit.nx * j * invA;
            a.vz -= hit.nz * j * invA;
            b.vx += hit.nx * j * invB;
            b.vz += hit.nz * j * invB;

            // CRITICAL: Re-project signed forward speed onto each vehicle's yaw so neither car keeps ghost velocity!
            a.speed = a.vx * Math.sin(a.yaw) + a.vz * Math.cos(a.yaw);
            b.speed = b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw);

            // Subtle yaw kick on glancing / T-bone hits so collisions feel weighty and physical
            const impactSpd = -relNormal;
            if (iter === 0 && impactSpd > 3.5) {
              const aFwdX = Math.sin(a.yaw);
              const aFwdZ = Math.cos(a.yaw);
              const sideCrossA = (b.pos.x - a.pos.x) * aFwdZ - (b.pos.z - a.pos.z) * aFwdX;
              const spinA = Math.sign(sideCrossA) * Math.min(0.18, impactSpd * 0.005) * shareA;
              a.yaw += spinA;
              b.yaw -= Math.sign(sideCrossA) * Math.min(0.22, impactSpd * 0.006) * shareB;
            }

            if (iter === 0 && (a.isPlayer || b.isPlayer)) {
              const other = a.isPlayer ? b : a;
              const impact = Math.min(1, impactSpd / 20);
              if (impact > 0.14) {
                const hitMidX = (a.pos.x + b.pos.x) * 0.5;
                const hitMidZ = (a.pos.z + b.pos.z) * 0.5;
                this.audio.playCrash(impact);
                this.cameraShake = Math.max(this.cameraShake, impact * 0.58);
                this.spawnSparks(hitMidX, 0.78, hitMidZ, 12);
                if (impact > 0.22) {
                  this.applyChassisDeformation(a, hitMidX, hitMidZ, impact * 0.95);
                  this.applyChassisDeformation(b, hitMidX, hitMidZ, impact * 0.95);
                  a.health = Math.max(12, a.health - impact * 8 * shareA * 2);
                  b.health = Math.max(8, b.health - impact * 10 * shareB * 2);
                }
                if (impact > 0.56) {
                  const crashCorner = (Math.floor(Math.random() * 4)) as 0 | 1 | 2 | 3;
                  this.blowVehicleTire(a, crashCorner);
                  this.blowVehicleTire(b, ((crashCorner + 1) % 4) as 0 | 1 | 2 | 3);
                }
                if (this.crimeCooldown <= 0 && (other.isPolice || impact > 0.3)) {
                  this.crimeCooldown = 2.5;
                  this.raiseWantedLevel(other.isPolice ? 2 : 1, other.isPolice ? 'RAMMED POLICE CRUISER!' : 'TRAFFIC COLLISION!');
                }
                if (other.isPolice && this.wantedLevel > 0) {
                  this.applyDamage(impact * (7 + this.wantedLevel * 1.2));
                  const pCar = a.isPlayer ? a : b;
                  const pFwdDot =
                    (other.pos.x - pCar.pos.x) * Math.sin(pCar.yaw) +
                    (other.pos.z - pCar.pos.z) * Math.cos(pCar.yaw);
                  const isRearQuarterHit = pFwdDot < 0.4;
                  const pitMult = (isRearQuarterHit ? 0.34 : 0.22) + this.wantedLevel * 0.04;
                  const pitTorque = ((other.pos.x - pCar.pos.x) * Math.cos(pCar.yaw) - (other.pos.z - pCar.pos.z) * Math.sin(pCar.yaw)) >= 0 ? -1 : 1;
                  pCar.yaw += pitTorque * impact * pitMult;
                  if (isRearQuarterHit && impact > 0.26) {
                    const kick = impact * (2.6 + this.wantedLevel * 0.45) * pitTorque;
                    pCar.vx += Math.cos(pCar.yaw) * kick;
                    pCar.vz -= Math.sin(pCar.yaw) * kick;
                    this.audio.playTirePop();
                  }
                  if (this.policeHornCooldown <= 0) {
                    this.audio.playPoliceHorn();
                    this.policeHornCooldown = 3.2;
                  }
                } else if (!other.isPolice && !other.isParked) {
                  // Civilian driver blasts an angry horn & flashes headlights on bumper hit!
                  const pCar = a.isPlayer ? a : b;
                  this.traffic?.onVehicleBump(
                    other,
                    pCar.pos,
                    pCar.yaw,
                    (kind, pattern, dist, pan) => this.audio.playTrafficHorn(kind, pattern, dist, pan),
                  );
                }
              }
            }
          }
        }
      }

      // 2. Vehicle vs Street Tram Cars (45-ton solid steel trams cannot be driven through!)
      if (trams.length > 0) {
        for (let ai = 0; ai < activeIndices.length; ai++) {
          const v = this.vehicles[activeIndices[ai]];
          const vHW = v.config.width * 0.5;
          const vHL = v.config.length * 0.5;
          for (let ti = 0; ti < trams.length; ti++) {
            const tr = trams[ti];
            if (Math.abs(v.pos.y - tr.y) > 2.8) continue;
            const tdx = tr.x - v.pos.x;
            const tdz = tr.z - v.pos.z;
            const tMaxR = vHL + tr.halfL + 2.0;
            if (tdx * tdx + tdz * tdz > tMaxR * tMaxR) continue;
            const hit = this.testObbVsObb(v.pos.x, v.pos.z, v.yaw, vHW, vHL, tr.x, tr.z, tr.yaw, tr.halfW, tr.halfL);
            if (!hit) continue;
            anyVehHit = true;

            // Tram is unstoppable heavy rail: push vehicle 100% clear of the steel carbody
            const push = hit.pen + 0.04;
            v.pos.x -= hit.nx * push;
            v.pos.z -= hit.nz * push;

            const rvx = tr.vx - v.vx;
            const rvz = tr.vz - v.vz;
            const relNormal = rvx * hit.nx + rvz * hit.nz;
            if (relNormal < 0) {
              const bounce = 1.32;
              v.vx += hit.nx * relNormal * bounce;
              v.vz += hit.nz * relNormal * bounce;
              v.speed = v.vx * Math.sin(v.yaw) + v.vz * Math.cos(v.yaw);

              const impactSpd = -relNormal;
              if (iter === 0 && impactSpd > 2.4) {
                const impact = Math.min(1, impactSpd / 18);
                if (v.isPlayer || tr.isPlayer) {
                  this.audio.playCrash(Math.max(0.35, impact));
                  this.cameraShake = Math.max(this.cameraShake, impact * 0.72);
                  this.spawnSparks(v.pos.x + hit.nx * vHW, 0.9, v.pos.z + hit.nz * vHW, 16);
                  this.applyChassisDeformation(v, v.pos.x + hit.nx * vHW, v.pos.z + hit.nz * vHW, impact);
                  v.health = Math.max(10, v.health - impact * 14);
                  if (v.isPlayer && impact > 0.35) {
                    this.applyDamage(impact * 10);
                  }
                }
              }
            }
          }
        }
      }

      // 3. Vehicle vs Street Race Rivals (solid OBB collision against racing opponents!)
      if (this.raceRivals.length > 0) {
        for (let ai = 0; ai < activeIndices.length; ai++) {
          const v = this.vehicles[activeIndices[ai]];
          const vHW = v.config.width * 0.5;
          const vHL = v.config.length * 0.5;
          for (let ri = 0; ri < this.raceRivals.length; ri++) {
            const r = this.raceRivals[ri];
            const hit = this.testObbVsObb(v.pos.x, v.pos.z, v.yaw, vHW, vHL, r.pos.x, r.pos.z, r.yaw, 1.02, 2.35);
            if (!hit) continue;
            const halfPush = (hit.pen + 0.02) * 0.5;
            v.pos.x -= hit.nx * halfPush;
            v.pos.z -= hit.nz * halfPush;
            r.pos.x += hit.nx * halfPush;
            r.pos.z += hit.nz * halfPush;

            const rVx = Math.sin(r.yaw) * r.speed;
            const rVz = Math.cos(r.yaw) * r.speed;
            const relNormal = (rVx - v.vx) * hit.nx + (rVz - v.vz) * hit.nz;
            if (relNormal < 0) {
              const imp = -relNormal * 0.65;
              v.vx -= hit.nx * imp;
              v.vz -= hit.nz * imp;
              v.speed = v.vx * Math.sin(v.yaw) + v.vz * Math.cos(v.yaw);
              r.speed = Math.max(0, r.speed - imp * 0.45);
              if (iter === 0 && v.isPlayer && -relNormal > 3.0) {
                const impact = Math.min(1, -relNormal / 20);
                this.audio.playCrash(impact);
                this.cameraShake = Math.max(this.cameraShake, impact * 0.45);
                this.spawnSparks((v.pos.x + r.pos.x) * 0.5, 0.75, (v.pos.z + r.pos.z) * 0.5, 10);
              }
            }
            r.mesh.position.copy(r.pos);
          }
        }
      }
      if (!anyVehHit) break;
    }

    // Re-clamp any pushed vehicles against buildings & sync visual meshes immediately
    for (let ai = 0; ai < activeIndices.length; ai++) {
      const v = this.vehicles[activeIndices[ai]];
      const wall = this.resolveVehicleBuildingCollision(v.pos.x, v.pos.z, v.yaw, v.config.width * 0.5, v.config.length * 0.5);
      v.pos.x = wall.x;
      v.pos.z = wall.z;
      v.mesh.position.set(v.pos.x, v.pos.y, v.pos.z);
    }
  }

  private updatePedestrians(
    dt: number,
    nsSignal: 'green' | 'amber' | 'red' = 'green',
    ewSignal: 'green' | 'amber' | 'red' = 'red',
  ) {
    const pPos = this.getPlayerPos();
    const isPlaying = this.mode === 'playing';
    const pSpd = isPlaying && this.playerCar ? Math.abs(this.playerCar.speed) : 0;
    const playerOnFoot = isPlaying && !this.playerCar && !this.playerHeli && !this.transit?.getActiveVehicle();
    const playerAimingGun =
      playerOnFoot &&
      (this.aimHeld || this.lockOnManual) &&
      WEAPON_PRESETS[this.currentWeapon].kind === 'firearm';
    const playerMoveHeld =
      playerOnFoot &&
      (!!this.keys['w'] ||
        !!this.keys['s'] ||
        !!this.keys['a'] ||
        !!this.keys['d'] ||
        !!this.keys['arrowup'] ||
        !!this.keys['arrowdown'] ||
        !!this.keys['arrowleft'] ||
        !!this.keys['arrowright'] ||
        Math.hypot(this.padState?.moveX ?? 0, this.padState?.moveY ?? 0) > 0.15);
    const playerSprinting =
      playerMoveHeld && (!!this.keys['shift'] || !!this.padState?.aDown || !!this.padState?.l3Down);
    const playerFwdX = Math.sin(this.playerFootYaw);
    const playerFwdZ = Math.cos(this.playerFootYaw);
    const now = performance.now() * 0.001;

    // Lightweight distance-LOD active bucket + throttled distant limb clock (> 80m)
    this.pedLodAccum += dt;
    if (this.pedLodAccum >= 0.085) {
      this.pedLodAccum = 0;
      this.pedLodTick = true;
    } else {
      this.pedLodTick = false;
    }
    const activeIdx = this.activePedIndices;
    activeIdx.length = 0;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if ((p.bumpCooldown ?? 0) > 0) p.bumpCooldown = Math.max(0, (p.bumpCooldown ?? 0) - dt);
      if ((p.interactCooldown ?? 0) > 0) p.interactCooldown = Math.max(0, (p.interactCooldown ?? 0) - dt);
      const dPlayer = Math.hypot(p.pos.x - pPos.x, p.pos.z - pPos.z);

      // Cull distant pedestrians to save draw calls & CPU
      if (dPlayer > this.pedCullDist) {
        p.mesh.visible = false;
      } else {
        p.mesh.visible = true;
        if (dPlayer < 92) {
          activeIdx.push(i);
        }
      }

      const baseGy = isOnSidewalk(p.pos.x, p.pos.z) ? 0.24 : 0;

      // Full articulated ragdoll physics: ballistic launch, multi-axis tumble, wall ricochet, asphalt bounce/slide & flailing limbs!
      if (p.knockedDown) {
        p.knockTimer -= dt;

        // Re-bump / punt ragdoll if a fast vehicle drives straight into the downed body!
        if (dPlayer < 45) {
          for (let vi = 0; vi < this.vehicles.length; vi++) {
            const veh = this.vehicles[vi];
            const vSpd = Math.abs(veh.speed);
            if (vSpd < 4.5) continue;
            const dx = p.pos.x - veh.pos.x;
            const dz = p.pos.z - veh.pos.z;
            if (dx * dx + dz * dz < 2.2 * 2.2 && p.pos.y < baseGy + 1.15) {
              const vfx = Math.sin(veh.yaw) * Math.sign(veh.speed || 1);
              const vfz = Math.cos(veh.yaw) * Math.sign(veh.speed || 1);
              const push = Math.min(20, vSpd * 0.95);
              p.ragVelX = vfx * push + (dx * 1.4);
              p.ragVelZ = vfz * push + (dz * 1.4);
              p.ragVelY = Math.max(p.ragVelY ?? 0, 2.8 + vSpd * 0.28);
              p.ragGrounded = false;
              p.ragBounces = Math.max(1, p.ragBounces ?? 0);
              p.ragAngX = (Math.random() > 0.5 ? 1 : -1) * (5 + vSpd * 0.32);
              p.ragAngZ = (Math.random() - 0.5) * 9.0;
              break;
            }
          }
        }

        let vx = p.ragVelX ?? 0;
        let vy = p.ragVelY ?? 0;
        let vz = p.ragVelZ ?? 0;

        if (!p.ragGrounded) {
          vy -= 21.0 * dt;
          const nextX = p.pos.x + vx * dt;
          const nextZ = p.pos.z + vz * dt;
          const wall = this.resolveBuildingCollision(nextX, nextZ, 0.45);
          if (wall.hit) {
            // Ricochet cleanly off skyscraper walls with dust puff!
            if (Math.abs(wall.x - nextX) > Math.abs(wall.z - nextZ)) {
              vx = -vx * 0.42;
            } else {
              vz = -vz * 0.42;
            }
            p.ragAngY = (p.ragAngY ?? 0) * -0.8;
            this.spawnSmoke(wall.x, Math.max(baseGy + 0.5, p.pos.y + 0.5), wall.z, 0xd8dce2, 0.45);
          }
          p.pos.x = wall.x;
          p.pos.z = wall.z;
          p.pos.y += vy * dt;

          // Subtle aerodynamic drag
          const airDrag = Math.exp(-0.45 * dt);
          vx *= airDrag;
          vz *= airDrag;

          // Multi-axis tumbling rotation in mid-air
          p.mesh.rotation.x += (p.ragAngX ?? 0) * dt;
          p.mesh.rotation.y += (p.ragAngY ?? 0) * dt;
          p.mesh.rotation.z += (p.ragAngZ ?? 0) * dt;

          // Wildly flailing ragdoll limbs reacting to spin & gravity
          p.ragLimbPhase = (p.ragLimbPhase ?? 0) + dt * (11.5 + Math.hypot(vx, vz) * 0.45);
          const ph = p.ragLimbPhase;
          p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -1.9 + Math.sin(ph) * 0.95, 16, dt);
          p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -1.7 + Math.cos(ph * 1.13) * 1.0, 16, dt);
          p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, -0.85 + Math.cos(ph * 0.85) * 0.55, 14, dt);
          p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, 0.85 + Math.sin(ph * 0.92) * 0.55, 14, dt);
          p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, Math.sin(ph * 1.25) * 0.85, 15, dt);
          p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, Math.cos(ph * 1.18) * 0.9, 15, dt);
          p.leftLeg.rotation.z = THREE.MathUtils.damp(p.leftLeg.rotation.z, -0.25 + Math.sin(ph * 0.7) * 0.28, 12, dt);
          p.rightLeg.rotation.z = THREE.MathUtils.damp(p.rightLeg.rotation.z, 0.25 + Math.cos(ph * 0.75) * 0.28, 12, dt);

          const floorY = (isOnSidewalk(p.pos.x, p.pos.z) ? 0.24 : 0) + 0.16;
          if (p.pos.y <= floorY) {
            p.pos.y = floorY;
            if ((p.ragBounces ?? 0) > 0 && Math.abs(vy) > 2.4) {
              if (Math.abs(vy) > 4.2 && dPlayer < 65) {
                this.spawnSmoke(p.pos.x, floorY + 0.08, p.pos.z, 0xcbd5e1, 0.42);
              }
              vy = -vy * 0.34;
              vx *= 0.68;
              vz *= 0.68;
              p.ragAngX = (p.ragAngX ?? 0) * 0.55;
              p.ragAngY = (p.ragAngY ?? 0) * 0.55;
              p.ragAngZ = (p.ragAngZ ?? 0) * 0.55;
              p.ragBounces = (p.ragBounces ?? 1) - 1;
            } else {
              vy = 0;
              p.ragGrounded = true;
            }
          }
        } else {
          // Grounded body slides with asphalt friction and settles into asymmetric crumpled ragdoll pose
          const slideDrag = Math.exp(-5.4 * dt);
          vx *= slideDrag;
          vz *= slideDrag;
          if (Math.abs(vx) + Math.abs(vz) > 0.25) {
            const slide = this.resolveBuildingCollision(p.pos.x + vx * dt, p.pos.z + vz * dt, 0.45);
            p.pos.x = slide.x;
            p.pos.z = slide.z;
          }
          const floorY = (isOnSidewalk(p.pos.x, p.pos.z) ? 0.24 : 0) + 0.14;
          p.pos.y = THREE.MathUtils.damp(p.pos.y, floorY, 14, dt);
          const restPitch = p.ragFaceDown ? Math.PI / 2 : -Math.PI / 2;
          p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, restPitch, 11, dt);
          p.mesh.rotation.z = THREE.MathUtils.damp(p.mesh.rotation.z, 0.16 * (p.ragFaceDown ? 1 : -1), 10, dt);

          p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, p.ragRestLArmX ?? -1.2, 10, dt);
          p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, p.ragRestLArmZ ?? -0.8, 10, dt);
          p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, p.ragRestRArmX ?? -0.9, 10, dt);
          p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, p.ragRestRArmZ ?? 0.9, 10, dt);
          p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, p.ragRestLLegX ?? 0.2, 10, dt);
          p.leftLeg.rotation.z = THREE.MathUtils.damp(p.leftLeg.rotation.z, p.ragRestLLegZ ?? -0.25, 10, dt);
          p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, p.ragRestRLegX ?? -0.35, 10, dt);
          p.rightLeg.rotation.z = THREE.MathUtils.damp(p.rightLeg.rotation.z, p.ragRestRLegZ ?? 0.28, 10, dt);
        }

        p.ragVelX = vx;
        p.ragVelY = vy;
        p.ragVelZ = vz;
        p.mesh.position.copy(p.pos);

        if (p.knockTimer <= 0 && p.ragGrounded) {
          p.knockedDown = false;
          p.ragRecoverTimer = 0.52;
          p.fleeing = true;
          p.fleeTimer = 6.0;
          p.fleeOriginX = pPos.x;
          p.fleeOriginZ = pPos.z;
          p.aiState = 'flee';
          p.targetYaw = Math.atan2(p.pos.x - pPos.x, p.pos.z - pPos.z);
        }
        continue;
      }

      // Smooth get-up recovery animation after tumbling onto the sidewalk
      if ((p.ragRecoverTimer ?? 0) > 0) {
        p.ragRecoverTimer = Math.max(0, (p.ragRecoverTimer ?? 0) - dt);
        p.pos.y = THREE.MathUtils.damp(p.pos.y, baseGy, 9, dt);
        p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, 0.28, 9, dt);
        p.mesh.rotation.z = THREE.MathUtils.damp(p.mesh.rotation.z, 0, 10, dt);
        p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -0.95, 9, dt);
        p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -0.95, 9, dt);
        p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, 0, 9, dt);
        p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, 0, 9, dt);
        p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, -0.42, 9, dt);
        p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, -0.42, 9, dt);
        p.leftLeg.rotation.z = THREE.MathUtils.damp(p.leftLeg.rotation.z, 0, 9, dt);
        p.rightLeg.rotation.z = THREE.MathUtils.damp(p.rightLeg.rotation.z, 0, 9, dt);
        p.mesh.position.copy(p.pos);
        continue;
      }

      // Brief startled flinch animation (hands fly up, head snaps toward threat & recoil back)
      if ((p.startleTimer ?? 0) > 0) {
        p.startleTimer = Math.max(0, (p.startleTimer ?? 0) - dt);
        if (p.phoneProp) p.phoneProp.visible = false;
        const hop = Math.sin((p.startleTimer / 0.45) * Math.PI) * 0.16;
        let yDiff = p.targetYaw - p.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        p.yaw += yDiff * Math.min(1, dt * 16);
        p.pos.y = baseGy + Math.max(0, hop);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.y = p.yaw;
        p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, -0.22, 16, dt);
        p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -2.42, 18, dt);
        p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -2.42, 18, dt);
        p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, -0.52, 14, dt);
        p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, 0.52, 14, dt);
        p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, -0.26, 12, dt);
        p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, 0.22, 12, dt);
        if (p.head) {
          p.head.rotation.x = THREE.MathUtils.damp(p.head.rotation.x, -0.24, 14, dt);
          p.head.rotation.y = THREE.MathUtils.damp(p.head.rotation.y, 0.38 * (i % 2 === 0 ? 1 : -1), 14, dt);
        }
        continue;
      }

      // Active lateral dive-roll animation (dodging speeding cars, drifting vehicles, sidewalk drivers, police chases, or bullets!)
      if (p.aiState === 'dive') {
        if (p.phoneProp) p.phoneProp.visible = false;
        p.diveTimer -= dt;
        const progress = THREE.MathUtils.clamp(1 - p.diveTimer / 0.72, 0, 1);
        const hopY = Math.sin(progress * Math.PI) * 0.62;
        const diveSpd = (1 - progress * 0.45) * 8.1;
        const next = this.resolveBuildingCollision(
          p.pos.x + p.diveDirX * diveSpd * dt,
          p.pos.z + p.diveDirZ * diveSpd * dt,
          0.48,
        );
        p.pos.x = next.x;
        p.pos.z = next.z;
        p.pos.y = baseGy + hopY;
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.y = p.targetYaw;
        p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, 1.15 * Math.sin(progress * Math.PI), 14, dt);
        p.mesh.rotation.z = THREE.MathUtils.damp(p.mesh.rotation.z, p.diveSide * 0.42 * Math.sin(progress * Math.PI), 12, dt);
        p.leftArm.rotation.x = -2.2;
        p.rightArm.rotation.x = -2.2;
        p.leftArm.rotation.z = -0.32;
        p.rightArm.rotation.z = 0.32;
        p.leftLeg.rotation.x = 0.65;
        p.rightLeg.rotation.x = 0.35;
        if (p.head) {
          p.head.rotation.x = 0.32;
          p.head.rotation.y = 0;
        }
        if (p.diveTimer <= 0) {
          p.aiState = 'flee';
          p.fleeing = true;
          p.fleeTimer = Math.max(p.fleeTimer, 5.8);
          p.mesh.rotation.x = 0;
          p.mesh.rotation.z = 0;
          p.leftArm.rotation.z = 0;
          p.rightArm.rotation.z = 0;
          p.pos.y = baseGy;
        }
        continue;
      }

      // Ambient proximity streaming: keep bustling sidewalks in whichever district the player visits!
      if (!p.fleeing && p.aiState !== 'cower' && dPlayer > 138) {
        const coastalRoad = ROAD_CENTERS[ROAD_CENTERS.length - 1];
        const nearBeach = pPos.x > BEACH_START_X - 95;
        const useBoardwalk = nearBeach && Math.random() < 0.4;
        const nextAxis: 'x' | 'z' = useBoardwalk ? 'z' : Math.random() > 0.5 ? 'z' : 'x';
        const refCoord = nextAxis === 'z' ? pPos.x : pPos.z;
        const nearbyRoads = ROAD_CENTERS.filter((rc) => Math.abs(rc - refCoord) < 105);
        const pickRoad = useBoardwalk
          ? coastalRoad
          : nearbyRoads.length > 0
            ? nearbyRoads[Math.floor(Math.random() * nearbyRoads.length)]
            : ROAD_CENTERS.reduce((best, rc) =>
                Math.abs(rc - refCoord) < Math.abs(best - refCoord) ? rc : best,
              ROAD_CENTERS[0]);
        const side = useBoardwalk ? 10.2 : Math.random() > 0.5 ? 8.8 : -8.8;
        const baseAlong = nextAxis === 'z' ? pPos.z : pPos.x;
        const along = THREE.MathUtils.clamp(
          baseAlong + (Math.random() > 0.5 ? 1 : -1) * (36 + Math.random() * 54),
          -1120,
          1120,
        );
        const sx = nextAxis === 'z' ? pickRoad + side : along;
        const sz = nextAxis === 'z' ? along : pickRoad + side;
        if (Math.hypot(sx - pPos.x, sz - pPos.z) > 30) {
          p.axis = nextAxis;
          p.dir = Math.random() > 0.5 ? 1 : -1;
          p.laneCoord = pickRoad + side;
          p.aiState = 'walk';
          p.stateTimer = 4 + Math.random() * 8;
          p.lastTurnKey = '';
          p.crossTargetCoord = undefined;
          p.conversePartnerIdx = undefined;
          p.pos.set(sx, isOnSidewalk(sx, sz) ? 0.24 : 0, sz);
          p.yaw = nextAxis === 'z' ? (p.dir === 1 ? 0 : Math.PI) : (p.dir === 1 ? Math.PI / 2 : -Math.PI / 2);
          p.targetYaw = p.yaw;
          p.mesh.visible = true;
        }
      }

      // Skip expensive AI/vehicle/limb updates for far background pedestrians beyond cull radius
      if (dPlayer > this.pedCullDist && !p.fleeing) {
        continue;
      }

      if ((p.jaywalkCooldown ?? 0) > 0) {
        p.jaywalkCooldown = Math.max(0, (p.jaywalkCooldown ?? 0) - dt);
      }

      // Vehicle bump & ragdoll knockdown for nearby active vehicles (pooled activeVehIndicesBuf avoids scanning all vehicles!)
      let hitByVeh = false;
      if (dPlayer < 64) {
        const activeVehIdx = this._activeVehIndicesBuf;
        for (let ai = 0; ai < activeVehIdx.length; ai++) {
          const veh = this.vehicles[activeVehIdx[ai]];
          const vSpd = Math.abs(veh.speed);
          if (vSpd < 1.8) continue;
          const vdx = p.pos.x - veh.pos.x;
          const vdz = p.pos.z - veh.pos.z;
          const hitRad =
            veh.config.kind === 'bus'
              ? 2.8
              : veh.config.kind === 'escooter'
                ? 0.95
                : veh.config.kind === 'scooter'
                  ? 1.15
                  : veh.config.kind === 'motorcycle'
                    ? 1.35
                    : 2.15;
          const vDistSq = vdx * vdx + vdz * vdz;
          if (vDistSq < hitRad * hitRad) {
            const vDist = Math.sqrt(vDistSq) || 0.1;
            const vfx = Math.sin(veh.yaw) * Math.sign(veh.speed || 1);
            const vfz = Math.cos(veh.yaw) * Math.sign(veh.speed || 1);
            const massMul =
              veh.config.kind === 'bus'
                ? 1.38
                : veh.config.kind === 'suv'
                  ? 1.18
                  : veh.config.kind === 'escooter'
                    ? 0.52
                    : veh.config.kind === 'scooter'
                      ? 0.65
                      : veh.config.kind === 'motorcycle'
                        ? 0.78
                        : 1.0;
            const launchSpd = Math.min(24, (3.6 + vSpd * 0.92) * massMul);
            const sideBias = (vdx * vfz - vdz * vfx >= 0 ? 1 : -1) * Math.min(4.8, vSpd * 0.25);
            const upVel = Math.min(11.5, (1.8 + vSpd * 0.34) * massMul);
            this.triggerPedRagdoll(
              p,
              vfx * launchSpd + vfz * sideBias + (vdx / vDist) * 2.2,
              upVel,
              vfz * launchSpd - vfx * sideBias + (vdz / vDist) * 2.2,
              Math.min(16, 4.5 + vSpd * 0.55),
              vSpd > 10 ? 4.4 : 3.0,
            );
            this.spawnSparks(p.pos.x, p.pos.y + 0.65, p.pos.z, Math.min(10, 3 + Math.floor(vSpd * 0.35)));
            if (veh.isPlayer || vDist < 22) {
              this.audio.playCrash(Math.min(0.85, 0.25 + vSpd * 0.03));
              this.audio.playCrowdGasp();
            }
            if (veh.isPlayer && isPlaying) {
              this.createPickup('cash', p.pos.x + 1.1, p.pos.z + 1.1, 40 + Math.floor(Math.random() * 40));
              this.raiseWantedLevel(1, 'HIT A PEDESTRIAN!');
            }
            hitByVeh = true;
            break;
          }
        }
      }
      if (hitByVeh) continue;

      // Physical on-foot player vs pedestrian bump & sprint shoulder-tackle collision
      if (playerOnFoot && dPlayer < 1.1 && Math.abs(p.pos.y - this.playerFootPos.y) < 1.8) {
        const bdx = p.pos.x - this.playerFootPos.x;
        const bdz = p.pos.z - this.playerFootPos.z;
        const bDist = Math.hypot(bdx, bdz) || 0.01;
        const minSep = 0.86;
        if (bDist < minSep) {
          const nx = bdx / bDist;
          const nz = bdz / bDist;
          const overlap = minSep - bDist;
          const pushedPed = this.resolveBuildingCollision(
            p.pos.x + nx * overlap * 0.65,
            p.pos.z + nz * overlap * 0.65,
            0.48,
          );
          p.pos.x = pushedPed.x;
          p.pos.z = pushedPed.z;
          const pushedPlayer = this.resolveBuildingCollision(
            this.playerFootPos.x - nx * overlap * 0.35,
            this.playerFootPos.z - nz * overlap * 0.35,
            0.55,
          );
          this.playerFootPos.x = pushedPlayer.x;
          this.playerFootPos.z = pushedPlayer.z;
          this.playerFoot.group.position.copy(this.playerFootPos);

          if (playerMoveHeld && (p.bumpCooldown ?? 0) <= 0) {
            p.bumpCooldown = 1.25;
            p.conversePartnerIdx = undefined;
            if (p.phoneProp) p.phoneProp.visible = false;
            p.fleeOriginX = this.playerFootPos.x;
            p.fleeOriginZ = this.playerFootPos.z;

            if (playerSprinting && !p.fleeing) {
              this.triggerPedRagdoll(p, nx * 5.6, 2.35, nz * 5.6, 6.2, 2.2);
              this.cameraShake = Math.max(this.cameraShake, 0.16);
              this.audio.playCrash(0.22);
              this.audio.playCrowdGasp();
              this.showBanner('WPADŁEŚ NA PRZECHODNIA!', '#ff9f43', 1.35);
              if (Math.random() < 0.38) {
                this.createPickup('cash', p.pos.x + nx * 0.7, p.pos.z + nz * 0.7, 10 + Math.floor(Math.random() * 18));
              }
              continue;
            } else {
              // Walk/jog shoulder bump: startled flinch toward player, then scold or step aside
              p.startleTimer = 0.36;
              p.targetYaw = Math.atan2(-nx, -nz);
              this.audio.playCrowdGasp();
              if (p.personality === 'aggressive' || p.personality === 'bold') {
                p.aiState = 'angry';
                p.angryTimer = 1.75;
                p.fleeing = false;
                this.showBanner("PRZECHODZIEŃ: „Hej! Patrz jak łazisz!”", '#ffbe2e', 1.4);
              } else {
                p.aiState = 'shield';
                p.shieldTimer = 0.85;
                p.fleeing = true;
                p.fleeTimer = 3.2;
                this.showBanner("PRZECHODZIEŃ: „Ups, przepraszam!”", '#a5d8ff', 1.2);
              }
              continue;
            }
          }
        }
      }

      // Reckless driving, sidewalk driving, drifting & high-speed near-miss dive/shield/angry reflex!
      let doveThisTick = false;
      if (dPlayer < 95) {
        for (let vi = 0; vi < this.vehicles.length; vi++) {
          const veh = this.vehicles[vi];
          const vSpd = Math.abs(veh.speed);
          if (vSpd < 4.2) continue;
          const vehOnSidewalk = isOnSidewalk(veh.pos.x, veh.pos.z);
          const vehDrifting = !!veh.drifting || Math.abs(veh.slipAngle ?? 0) > 0.28;
          const isReckless =
            vehOnSidewalk ||
            vehDrifting ||
            veh.isPolice ||
            (veh.panicTimer ?? 0) > 0 ||
            (veh.isPlayer && vSpd > 7.5);
          if (!isReckless && vSpd < 13.5) continue;
          const vdx = p.pos.x - veh.pos.x;
          const vdz = p.pos.z - veh.pos.z;
          const vDist = Math.hypot(vdx, vdz);
          const detectRange = vehOnSidewalk ? 21.0 : vehDrifting ? 19.5 : 17.5;
          if (vDist > detectRange || vDist < 1.0) continue;
          const vfx = Math.sin(veh.yaw) * Math.sign(veh.speed || 1);
          const vfz = Math.cos(veh.yaw) * Math.sign(veh.speed || 1);
          const fwd = vdx * vfx + vdz * vfz;
          const lat = vdx * vfz - vdz * vfx;
          const latBand = vehOnSidewalk ? 5.6 : vehDrifting ? 5.4 : 4.2;
          if (fwd > 0.4 && fwd < detectRange - 0.8 && Math.abs(lat) < latBand) {
            const side = lat >= 0 ? 1 : -1;
            p.fleeOriginX = veh.pos.x;
            p.fleeOriginZ = veh.pos.z;
            p.alertYaw = Math.atan2(-vdx, -vdz);
            p.conversePartnerIdx = undefined;
            if (Math.abs(lat) < (vehOnSidewalk ? 4.4 : 3.5) || vSpd > 11.2 || vehOnSidewalk) {
              this.triggerPedDive(p, vfz * side, -vfx * side, side);
            } else if (vehDrifting && (p.personality === 'bold' || p.personality === 'aggressive') && Math.random() < 0.45) {
              p.aiState = 'angry';
              p.angryTimer = 1.5;
              p.targetYaw = Math.atan2(-vdx, -vdz);
              p.fleeing = false;
            } else if (Math.random() < 0.42) {
              p.aiState = 'shield';
              p.shieldTimer = 0.95;
              p.fleeing = true;
              p.fleeTimer = 4.6;
              p.targetYaw = Math.atan2(-vdx, -vdz);
            } else {
              p.startleTimer = 0.34;
              p.fleeing = true;
              p.aiState = 'flee';
              p.fleeTimer = 5.0;
              p.targetYaw = Math.atan2(vfz * side, -vfx * side);
            }
            if (veh.isPlayer && vDist < 15) this.audio.playCrowdGasp();
            doveThisTick = true;
            break;
          }
        }
      }
      if (doveThisTick) continue;

      // Active cowering pose (ducking & shielding head during close gunfire)
      if (p.aiState === 'cower') {
        if (p.phoneProp) p.phoneProp.visible = false;
        p.cowerTimer -= dt;
        const shiver = Math.sin(now * 24 + i * 1.7) * 0.035;
        p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, 0.34, 12, dt);
        p.mesh.rotation.z = THREE.MathUtils.damp(p.mesh.rotation.z, shiver, 14, dt);
        p.pos.y = THREE.MathUtils.damp(p.pos.y, Math.max(0, baseGy - 0.16), 12, dt);
        p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, -0.58, 10, dt);
        p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, -0.58, 10, dt);
        p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -2.55, 12, dt);
        p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -2.55, 12, dt);
        p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, 0.26, 10, dt);
        p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, -0.26, 10, dt);
        if (p.head) {
          p.head.rotation.x = THREE.MathUtils.damp(p.head.rotation.x, 0.42, 12, dt);
          p.head.rotation.y = THREE.MathUtils.damp(p.head.rotation.y, shiver * 6, 12, dt);
        }
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.y = p.yaw;
        if (p.cowerTimer <= 0) {
          p.aiState = 'flee';
          p.fleeing = true;
          p.fleeTimer = 5.8;
          p.mesh.rotation.x = 0;
          p.mesh.rotation.z = 0;
          const ox = p.fleeOriginX ?? pPos.x;
          const oz = p.fleeOriginZ ?? pPos.z;
          p.targetYaw = Math.atan2(p.pos.x - ox, p.pos.z - oz);
        }
        continue;
      }

      // Defensive shield pose (hands raised up facing gunfire/reckless vehicle while stepping backward!)
      if (p.aiState === 'shield') {
        if (p.phoneProp) p.phoneProp.visible = false;
        p.shieldTimer = Math.max(0, (p.shieldTimer ?? 0) - dt);
        const ox = p.fleeOriginX ?? pPos.x;
        const oz = p.fleeOriginZ ?? pPos.z;
        p.targetYaw = Math.atan2(ox - p.pos.x, oz - p.pos.z);
        let yDiff = p.targetYaw - p.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        p.yaw += yDiff * Math.min(1, dt * 10);
        const backX = -Math.sin(p.yaw) * 1.45;
        const backZ = -Math.cos(p.yaw) * 1.45;
        const bk = this.resolveBuildingCollision(p.pos.x + backX * dt, p.pos.z + backZ * dt, 0.48);
        p.pos.x = bk.x;
        p.pos.z = bk.z;
        p.pos.y = THREE.MathUtils.damp(p.pos.y, Math.max(0, baseGy - 0.06), 12, dt);
        p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, -0.14, 12, dt);
        p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -1.78, 14, dt);
        p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -1.72, 14, dt);
        p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, -0.25, 12, dt);
        p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, 0.25, 12, dt);
        p.leftLeg.rotation.x = Math.sin(now * 9 + i) * 0.22;
        p.rightLeg.rotation.x = -Math.sin(now * 9 + i) * 0.22;
        if (p.head) {
          p.head.rotation.x = THREE.MathUtils.damp(p.head.rotation.x, 0.14, 12, dt);
          p.head.rotation.y = Math.sin(now * 8 + i) * 0.14;
        }
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.y = p.yaw;
        if (p.shieldTimer <= 0) {
          p.aiState = 'flee';
          p.fleeing = true;
          p.fleeTimer = Math.max(p.fleeTimer, 5.2);
          p.targetYaw = Math.atan2(p.pos.x - ox, p.pos.z - oz);
        }
        continue;
      }

      // Angry fist-shake pose (yelling back at reckless honking/drifting drivers!)
      if (p.aiState === 'angry') {
        if (p.phoneProp) p.phoneProp.visible = false;
        p.angryTimer = Math.max(0, (p.angryTimer ?? 0) - dt);
        const ox = p.fleeOriginX ?? pPos.x;
        const oz = p.fleeOriginZ ?? pPos.z;
        p.targetYaw = Math.atan2(ox - p.pos.x, oz - p.pos.z);
        let yDiff = p.targetYaw - p.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        p.yaw += yDiff * Math.min(1, dt * 8);
        p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, 0.08, 10, dt);
        p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -0.35 + Math.sin(now * 10 + i) * 0.15, 10, dt);
        p.rightArm.rotation.x = -2.25 + Math.sin(now * 15 + i) * 0.36;
        p.rightArm.rotation.z = 0.22 + Math.cos(now * 13 + i) * 0.18;
        p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, -0.22, 10, dt);
        p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, -0.08, 10, dt);
        p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, 0.08, 10, dt);
        if (p.head) {
          p.head.rotation.y = Math.sin(now * 12 + i) * 0.24;
          p.head.rotation.x = THREE.MathUtils.damp(p.head.rotation.x, -0.08, 10, dt);
        }
        p.pos.y = THREE.MathUtils.damp(p.pos.y, baseGy, 12, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.y = p.yaw;
        if (p.angryTimer <= 0) {
          p.aiState = 'walk';
          p.stateTimer = 4 + Math.random() * 6;
        }
        continue;
      }

      // Shocked onlooker gawk pose (pauses briefly staring/recording chaos before breaking into a flee!)
      if (p.aiState === 'gawk') {
        p.gawkTimer = Math.max(0, (p.gawkTimer ?? 0) - dt);
        if (p.phoneProp) p.phoneProp.visible = true;
        const ox = p.fleeOriginX ?? pPos.x;
        const oz = p.fleeOriginZ ?? pPos.z;
        p.targetYaw = Math.atan2(ox - p.pos.x, oz - p.pos.z);
        let yDiff = p.targetYaw - p.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        p.yaw += yDiff * Math.min(1, dt * 6);
        p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, -0.04, 10, dt);
        p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -0.22, 10, dt);
        p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, p.phoneProp ? -1.48 : -1.25, 10, dt);
        p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, 0.08, 10, dt);
        p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, 0, 10, dt);
        p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, 0, 10, dt);
        if (p.head) {
          p.head.rotation.x = THREE.MathUtils.damp(p.head.rotation.x, -0.08, 10, dt);
          p.head.rotation.y = Math.sin(now * 2.4 + i) * 0.14;
        }
        p.pos.y = THREE.MathUtils.damp(p.pos.y, baseGy, 12, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.y = p.yaw;
        if (p.gawkTimer <= 0) {
          if (p.phoneProp) p.phoneProp.visible = false;
          p.aiState = 'flee';
          p.fleeing = true;
          p.fleeTimer = 5.2 + Math.random() * 2.2;
          p.targetYaw = Math.atan2(p.pos.x - ox, p.pos.z - oz);
        }
        continue;
      }

      // Friendly interactive greeting / conversation animation with player
      if (p.aiState === 'greet') {
        if (p.phoneProp) p.phoneProp.visible = false;
        p.greetTimer = Math.max(0, (p.greetTimer ?? 0) - dt);
        p.targetYaw = Math.atan2(pPos.x - p.pos.x, pPos.z - p.pos.z);
        let yDiff = p.targetYaw - p.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        p.yaw += yDiff * Math.min(1, dt * 9);
        const wavePhase = p.greetTimer > 1.35;
        p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, 0.03, 10, dt);
        p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, 0.04, 8, dt);
        p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, -0.04, 8, dt);
        p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -0.28 + Math.sin(now * 4.2 + i) * 0.14, 10, dt);
        p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, -0.1, 10, dt);
        if (wavePhase) {
          p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -2.42, 12, dt);
          p.rightArm.rotation.z = 0.25 + Math.sin(now * 10 + i) * 0.34;
        } else {
          p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -0.78 + Math.sin(now * 6.5 + i) * 0.24, 10, dt);
          p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, 0.18 + Math.cos(now * 5.2 + i) * 0.12, 10, dt);
        }
        if (p.head) {
          p.head.rotation.x = Math.sin(now * 4.2 + i) * 0.14;
          p.head.rotation.y = Math.sin(now * 1.8 + i) * 0.12;
        }
        p.pos.y = THREE.MathUtils.damp(p.pos.y, baseGy, 12, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.y = p.yaw;
        if (p.greetTimer <= 0 || dPlayer > 7.5) {
          p.aiState = 'walk';
          p.stateTimer = 4 + Math.random() * 6;
        }
        continue;
      }

      // Aimed firearm startle: pointing a gun at a nearby calm pedestrian makes them flinch and throw hands up!
      let aimedStartle = false;
      if (playerAimingGun && !p.fleeing && dPlayer < 16 && dPlayer > 0.5) {
        const toPedX = (p.pos.x - pPos.x) / dPlayer;
        const toPedZ = (p.pos.z - pPos.z) / dPlayer;
        if (toPedX * playerFwdX + toPedZ * playerFwdZ > 0.84) {
          aimedStartle = true;
        }
      }

      // Reactive awareness: sidewalk driving, drifting, speeding near-misses, brandished heavy weapons, sirens, or crowd panic!
      const playerOnSidewalkNow = isPlaying && this.playerCar ? isOnSidewalk(pPos.x, pPos.z) : false;
      const playerDriftingNow = isPlaying && this.playerCar
        ? !!this.playerCar.drifting || Math.abs(this.playerCar.slipAngle ?? 0) > 0.22
        : false;
      let playerHeadingTowardPed = false;
      let playerSideSign = 1;
      if (isPlaying && this.playerCar && dPlayer < 22 && pSpd > 6.5) {
        const pfx = Math.sin(this.playerCar.yaw) * Math.sign(this.playerCar.speed || 1);
        const pfz = Math.cos(this.playerCar.yaw) * Math.sign(this.playerCar.speed || 1);
        const pdx = p.pos.x - pPos.x;
        const pdz = p.pos.z - pPos.z;
        const fwd = pdx * pfx + pdz * pfz;
        const lat = pdx * pfz - pdz * pfx;
        playerSideSign = lat >= 0 ? 1 : -1;
        if (fwd > 0 && fwd < 19.5 && Math.abs(lat) < 6.4) {
          playerHeadingTowardPed = true;
        }
      }
      const playerReckless =
        isPlaying &&
        this.playerCar &&
        dPlayer < 24 &&
        ((playerOnSidewalkNow && pSpd > 1.4) ||
          playerDriftingNow ||
          playerHeadingTowardPed ||
          (pSpd > 18.0 && dPlayer < 16.5) ||
          (this.cameraShake > 0.14 && dPlayer < 22));
      const scaredByGun =
        playerOnFoot &&
        (this.currentWeapon === 'rpg' || this.currentWeapon === 'rifle' || this.currentWeapon === 'shotgun') &&
        dPlayer < 9.5;
      const scaredBySiren = isPlaying && (this.wantedLevel >= 1 || this.isPlayerSirenActive()) && dPlayer < 25;
      let scaredByCrowd = false;
      let panicSrcX = pPos.x;
      let panicSrcZ = pPos.z;
      if (isPlaying && !p.fleeing && dPlayer < 56) {
        for (let ai = 0; ai < activeIdx.length; ai++) {
          const other = this.pedestrians[activeIdx[ai]];
          if (
            other === p ||
            (other.aiState !== 'dive' &&
              other.aiState !== 'cower' &&
              other.aiState !== 'shield' &&
              !other.fleeing)
          ) {
            continue;
          }
          const cd = Math.hypot(other.pos.x - p.pos.x, other.pos.z - p.pos.z);
          if (cd < (other.fleeing ? 7.2 : 9.0)) {
            scaredByCrowd = true;
            panicSrcX = other.fleeOriginX ?? pPos.x;
            panicSrcZ = other.fleeOriginZ ?? pPos.z;
            break;
          }
        }
      }
      if (aimedStartle) {
        p.startleTimer = 0.42;
        p.aiState = p.personality === 'cautious' ? 'cower' : 'shield';
        p.cowerTimer = 2.1;
        p.shieldTimer = 1.4;
        p.fleeing = true;
        p.fleeTimer = 5.4;
        p.conversePartnerIdx = undefined;
        if (p.phoneProp) p.phoneProp.visible = false;
        p.fleeOriginX = pPos.x;
        p.fleeOriginZ = pPos.z;
        p.targetYaw = Math.atan2(pPos.x - p.pos.x, pPos.z - p.pos.z);
        this.audio.playCrowdGasp();
      } else if (playerReckless || scaredByGun || scaredBySiren || scaredByCrowd) {
        const wasCalm = !p.fleeing;
        if (wasCalm && (playerReckless || scaredByGun || scaredByCrowd)) {
          p.startleTimer = 0.34 + Math.random() * 0.14;
        }
        if (wasCalm && (playerReckless || scaredByGun)) {
          this.audio.playCrowdGasp();
        }
        p.fleeing = true;
        p.aiState = 'flee';
        p.conversePartnerIdx = undefined;
        if (p.phoneProp) p.phoneProp.visible = false;
        p.fleeTimer = Math.max(p.fleeTimer, scaredByGun ? 5.6 : 5.8);
        p.fleeOriginX = scaredByCrowd ? panicSrcX : pPos.x;
        p.fleeOriginZ = scaredByCrowd ? panicSrcZ : pPos.z;
        if (playerReckless && this.playerCar && dPlayer < 17 && pSpd > 5.0) {
          const pfx = Math.sin(this.playerCar.yaw) * Math.sign(this.playerCar.speed || 1);
          const pfz = Math.cos(this.playerCar.yaw) * Math.sign(this.playerCar.speed || 1);
          p.targetYaw = Math.atan2(pfz * playerSideSign, -pfx * playerSideSign);
        } else {
          p.targetYaw = Math.atan2(p.pos.x - p.fleeOriginX, p.pos.z - p.fleeOriginZ);
        }
      }

      if (p.phoneProp) {
        p.phoneProp.visible = p.aiState === 'phone';
      }

      let moveSpd = 0;
      let headYawTarget = 0;
      let headPitchTarget = 0;

      if (p.fleeing) {
        p.fleeTimer -= dt;
        moveSpd = p.archetype === 'runner' ? 7.2 : 6.0;
        const ox = p.fleeOriginX ?? pPos.x;
        const oz = p.fleeOriginZ ?? pPos.z;
        const threatD = Math.hypot(p.pos.x - ox, p.pos.z - oz);
        if (threatD < 52) {
          p.targetYaw = Math.atan2(p.pos.x - ox, p.pos.z - oz);
        }
        // Periodic panicked glance back over shoulder while fleeing!
        if (Math.sin(now * 2.1 + i * 1.3) > 0.45) {
          headYawTarget = (i % 2 === 0 ? 1 : -1) * 0.85;
          headPitchTarget = -0.06;
        }
        if (p.fleeTimer <= 0) {
          p.fleeing = false;
          p.aiState = 'walk';
          p.stateTimer = 4 + Math.random() * 7;
        }
      } else {
        p.stateTimer -= dt;
        if ((p.aiState === 'cross' || p.aiState === 'jaywalk') && p.crossTargetCoord !== undefined) {
          const isJay = p.aiState === 'jaywalk';
          const curPerp = p.axis === 'z' ? p.pos.x : p.pos.z;
          const targetPerp = p.crossTargetCoord;
          const rem = targetPerp - curPerp;
          if (Math.abs(rem) < 0.55) {
            p.laneCoord = targetPerp;
            p.aiState = 'walk';
            p.stateTimer = 4 + Math.random() * 8;
            p.crossTargetCoord = undefined;
            p.crossWaitTimer = 0;
          } else {
            const crossDir = Math.sign(rem);
            p.targetYaw = p.axis === 'z' ? (crossDir > 0 ? Math.PI / 2 : -Math.PI / 2) : crossDir > 0 ? 0 : Math.PI;
            moveSpd = p.baseSpeed * (isJay ? 1.65 : 1.22);
            // Actively turn head left and right scanning oncoming lanes while crossing/jaywalking!
            headYawTarget = Math.sin(now * (isJay ? 5.2 : 3.0) + i * 1.1) * 0.68;

            let oncomingClose = false;
            for (let vi = 0; vi < this.vehicles.length; vi++) {
              const veh = this.vehicles[vi];
              if (Math.abs(veh.speed) < 2.6) continue;
              const vdx = p.pos.x - veh.pos.x;
              const vdz = p.pos.z - veh.pos.z;
              const vd = Math.hypot(vdx, vdz);
              if (vd < 24) {
                const approach = (vdx * Math.sin(veh.yaw) + vdz * Math.cos(veh.yaw)) / Math.max(0.1, vd);
                if (approach > 0.42) {
                  oncomingClose = true;
                  break;
                }
              }
            }

            if (isOnSidewalk(p.pos.x, p.pos.z)) {
              const crossRoadSig = p.axis === 'z' ? nsSignal : ewSignal;
              const boldRedRun = (p.personality === 'bold' || p.personality === 'aggressive') && !oncomingClose && (p.crossWaitTimer ?? 0) > 2.2;
              if (!isJay && Math.abs(p.pos.x) < 420 && Math.abs(p.pos.z) < 420 && crossRoadSig === 'green' && !boldRedRun) {
                p.crossWaitTimer = (p.crossWaitTimer ?? 0) + dt;
                moveSpd = 0;
              } else if (oncomingClose) {
                moveSpd = 0;
              }
            } else if (oncomingClose) {
              // Caught mid-street with a car approaching — break into an urgent sprint across!
              moveSpd = p.baseSpeed * (isJay ? 2.15 : 1.9);
            }
          }
        } else if (p.aiState === 'walk') {
          moveSpd = p.baseSpeed;
          const seed = p.wanderSeed ?? i * 1.37;
          const targetMeander =
            Math.sin(now * 0.42 + seed) * 0.85 + Math.cos(now * 0.19 + seed * 1.73) * 0.55;
          p.wanderOffset = THREE.MathUtils.damp(
            p.wanderOffset ?? ((i % 5) - 2) * 0.24,
            THREE.MathUtils.clamp(targetMeander, -1.55, 1.55),
            1.8,
            dt,
          );
          const targetLane = p.laneCoord + p.wanderOffset;
          const lookDist = 6.0;
          const aimX = p.axis === 'z' ? targetLane : p.pos.x + p.dir * lookDist;
          const aimZ = p.axis === 'z' ? p.pos.z + p.dir * lookDist : targetLane;
          p.targetYaw = Math.atan2(aimX - p.pos.x, aimZ - p.pos.z);

          // Relaxed ambient head curiosity (tourists admire skyline, others glance around)
          if (p.archetype === 'tourist') {
            headYawTarget = Math.sin(now * 0.9 + i * 1.4) * 0.46;
            headPitchTarget = -0.14 + Math.sin(now * 0.65 + i) * 0.08;
          } else if (p.personality === 'distracted') {
            headPitchTarget = 0.22;
          } else {
            headYawTarget = Math.sin(now * 0.75 + i * 2.1) * 0.18;
          }

          // Pause cautiously if a moving vehicle is approaching nearby
          if (dPlayer < 90) {
            for (const veh of this.vehicles) {
              if (Math.abs(veh.speed) < 2.2) continue;
              const vdx = p.pos.x - veh.pos.x;
              const vdz = p.pos.z - veh.pos.z;
              const vd = Math.hypot(vdx, vdz);
              if (vd < 7.6) {
                const approachDot = (vdx * Math.sin(veh.yaw) + vdz * Math.cos(veh.yaw)) / Math.max(0.1, vd);
                if (approachDot > 0.35) {
                  moveSpd = 0;
                  break;
                }
              }
            }
          }

          // Sidewalk block-corner turning (stays on curb at rc ± 8.8m!), signalized crosswalks & spontaneous jaywalking
          const along = p.axis === 'z' ? p.pos.z : p.pos.x;
          const coastalRoad = ROAD_CENTERS[ROAD_CENTERS.length - 1];
          let nearIntersection = false;
          for (const rc of ROAD_CENTERS) {
            const distToRc = Math.abs(along - rc);
            if (distToRc < 10.5) nearIntersection = true;
            // Detect arrival at the near sidewalk corner (rc - p.dir * 8.8) before stepping into the intersection
            const cornerPos = rc - p.dir * 8.8;
            if (Math.abs(along - cornerPos) < 1.35) {
              const turnKey = `${p.axis}_${rc}_${p.dir}`;
              if (p.lastTurnKey !== turnKey) {
                p.lastTurnKey = turnKey;
                const onCoast = p.axis === 'z' && p.laneCoord > coastalRoad;
                const roll = Math.random();
                if (!onCoast && roll < 0.44) {
                  // Clean 90-degree turn around the city block corner, staying directly on the sidewalk!
                  const nextAxis: 'x' | 'z' = p.axis === 'z' ? 'x' : 'z';
                  const curRoadCenter = Math.round(p.laneCoord / 52) * 52;
                  let nextDir: 1 | -1 = p.laneCoord >= curRoadCenter ? 1 : -1;
                  if (nextAxis === 'x' && p.pos.x > coastalRoad - 6) nextDir = -1;
                  if (nextAxis === 'x' && p.pos.x < -1080) nextDir = 1;
                  if (nextAxis === 'z' && p.pos.z > 1080) nextDir = -1;
                  if (nextAxis === 'z' && p.pos.z < -1080) nextDir = 1;
                  p.axis = nextAxis;
                  p.dir = nextDir;
                  p.laneCoord = cornerPos;
                  p.lastTurnKey = `${nextAxis}_${curRoadCenter}_${nextDir}`;
                } else if (!onCoast && roll < 0.72) {
                  // Step across the marked crosswalk to the opposite sidewalk of the parallel avenue
                  const roadCenter = Math.round(p.laneCoord / 52) * 52;
                  const oppositeSide = p.laneCoord > roadCenter ? roadCenter - 8.8 : roadCenter + 8.8;
                  p.aiState = 'cross';
                  p.crossTargetCoord = oppositeSide;
                  p.crossWaitTimer = 0;
                  p.stateTimer = 9.0;
                } else if (roll < 0.84 && p.archetype !== 'runner') {
                  p.aiState = Math.random() < 0.45 && p.phoneProp ? 'phone' : 'look';
                  p.stateTimer = 2.0 + Math.random() * 3.0;
                }
              }
              break;
            }
          }

          // Spontaneous mid-block jaywalking across avenues for lively downtown/midtown pedestrian traffic
          const onCoastWalk = p.axis === 'z' && p.laneCoord > coastalRoad;
          if (
            !nearIntersection &&
            !onCoastWalk &&
            p.aiState === 'walk' &&
            (p.jaywalkCooldown ?? 0) <= 0 &&
            Math.abs(p.pos.x) < 460 &&
            Math.abs(p.pos.z) < 460 &&
            dPlayer < 105 &&
            (p.personality === 'bold' || p.personality === 'aggressive' || (p.personality === 'distracted' && Math.random() < 0.55) || Math.random() < 0.08)
          ) {
            const roadCenter = Math.round(p.laneCoord / 52) * 52;
            if (Math.abs(p.laneCoord - roadCenter) < 11.5) {
              p.aiState = 'jaywalk';
              p.crossTargetCoord = p.laneCoord > roadCenter ? roadCenter - 8.8 : roadCenter + 8.8;
              p.jaywalkCooldown = 10 + Math.random() * 14;
              p.stateTimer = 7.5;
            }
          }

          // Diverse idle activity selection: phone, wave/hail, runner stretch, converse with nearby ped, or window-shop look
          if (p.stateTimer <= 0 && p.aiState === 'walk') {
            if (p.archetype === 'runner') {
              p.aiState = 'stretch';
              p.stateTimer = 2.6 + Math.random() * 2.2;
            } else {
              const r = Math.random();
              // Check for a nearby idle/walking pedestrian to converse with!
              let partner = -1;
              if (r < 0.28 && dPlayer < 65) {
                for (let ai = 0; ai < activeIdx.length; ai++) {
                  const j = activeIdx[ai];
                  if (j === i) continue;
                  const o = this.pedestrians[j];
                  if (o.fleeing || o.knockedDown || (o.aiState !== 'walk' && o.aiState !== 'idle' && o.aiState !== 'look')) continue;
                  const d2 = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z);
                  if (d2 > 1.0 && d2 < 2.8) {
                    partner = j;
                    break;
                  }
                }
              }
              if (partner >= 0) {
                const o = this.pedestrians[partner];
                p.aiState = 'converse';
                p.conversePartnerIdx = partner;
                p.stateTimer = 3.6 + Math.random() * 2.8;
                o.aiState = 'converse';
                o.conversePartnerIdx = i;
                o.stateTimer = p.stateTimer;
              } else if (r < 0.50 && p.phoneProp) {
                p.aiState = 'phone';
                p.stateTimer = 3.0 + Math.random() * 3.2;
              } else if (r < 0.66) {
                p.aiState = 'wave';
                p.stateTimer = 1.8 + Math.random() * 1.4;
              } else if (r < 0.84) {
                // Spontaneous mid-block wandering reversal (turns back to browse or stroll opposite way)
                p.dir = p.dir === 1 ? -1 : 1;
                p.lastTurnKey = '';
                p.stateTimer = 4.5 + Math.random() * 6.5;
              } else {
                p.aiState = Math.random() > 0.3 ? 'look' : 'idle';
                p.stateTimer = 2.2 + Math.random() * 3.2;
              }
            }
          }
        } else {
          // Idle, window-shopping, phone scrolling, friendly wave, runner stretch, or two-person sidewalk conversation
          moveSpd = 0;
          if (p.aiState === 'converse' && p.conversePartnerIdx !== undefined) {
            const partner = this.pedestrians[p.conversePartnerIdx];
            if (!partner || partner.fleeing || partner.knockedDown || Math.hypot(partner.pos.x - p.pos.x, partner.pos.z - p.pos.z) > 4.2) {
              p.aiState = 'walk';
              p.conversePartnerIdx = undefined;
              p.stateTimer = 4 + Math.random() * 7;
            } else {
              p.targetYaw = Math.atan2(partner.pos.x - p.pos.x, partner.pos.z - p.pos.z);
              headPitchTarget = Math.sin(now * 3.1 + i) * 0.12;
              headYawTarget = Math.sin(now * 1.7 + i * 2) * 0.14;
            }
          } else if (p.aiState === 'phone') {
            headPitchTarget = 0.42 + Math.sin(now * 2.4 + i) * 0.05;
            headYawTarget = Math.sin(now * 0.8 + i) * 0.08;
          } else if (p.aiState === 'wave') {
            headYawTarget = Math.sin(now * 2.5 + i) * 0.18;
            headPitchTarget = -0.06;
          } else if (p.aiState === 'stretch') {
            headPitchTarget = Math.sin(now * 2.8 + i) * 0.15;
          } else if (p.aiState === 'look') {
            const lookOffset = Math.sin(now * 1.45 + i * 0.9) * 0.55;
            headYawTarget = lookOffset;
            headPitchTarget = -0.10;
            p.targetYaw += lookOffset * dt * 0.45;
          }
          if (p.stateTimer <= 0) {
            p.conversePartnerIdx = undefined;
            p.aiState = 'walk';
            p.stateTimer = 5 + Math.random() * 9;
          }
        }
      }

      // Smooth shortest-angle yaw turn & athletic forward lean while running/fleeing/jaywalking
      let yDiff = p.targetYaw - p.yaw;
      while (yDiff > Math.PI) yDiff -= Math.PI * 2;
      while (yDiff < -Math.PI) yDiff += Math.PI * 2;
      p.yaw += yDiff * Math.min(1, dt * (p.fleeing || p.aiState === 'jaywalk' ? 10.5 : 5.8));
      const targetLeanX = p.fleeing
        ? 0.22
        : p.aiState === 'jaywalk' && moveSpd > 1.2
          ? 0.16
          : p.archetype === 'runner' && moveSpd > 0.5
            ? 0.13
            : 0;
      p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, targetLeanX, 10, dt);
      p.mesh.rotation.z = THREE.MathUtils.damp(
        p.mesh.rotation.z,
        p.aiState === 'stretch'
          ? Math.sin(now * 2.4 + i) * 0.16
          : moveSpd > 0.25 && !p.fleeing
            ? Math.sin(p.walkPhase) * 0.028
            : 0,
        10,
        dt,
      );

      // Smooth articulated head motion
      if (p.head) {
        p.head.rotation.y = THREE.MathUtils.damp(p.head.rotation.y, headYawTarget, 9, dt);
        p.head.rotation.x = THREE.MathUtils.damp(p.head.rotation.x, headPitchTarget, 9, dt);
      }

      // Fast crowd separation ONLY across active nearby pedestrians (zero O(N^2) lag!)
      let sepX = 0;
      let sepZ = 0;
      if (dPlayer < 90) {
        for (let ai = 0; ai < activeIdx.length; ai++) {
          const j = activeIdx[ai];
          if (i === j) continue;
          const o = this.pedestrians[j];
          if (o.knockedDown) continue;
          const dx = p.pos.x - o.pos.x;
          const dz = p.pos.z - o.pos.z;
          const dSq = dx * dx + dz * dz;
          if (dSq > 0.001 && dSq < 1.38 * 1.38) {
            const d = Math.sqrt(dSq);
            const push = (1.38 - d) * 1.75;
            sepX += (dx / d) * push;
            sepZ += (dz / d) * push;
          }
        }
      }

      const vx = Math.sin(p.yaw) * moveSpd + sepX;
      const vz = Math.cos(p.yaw) * moveSpd + sepZ;
      const next = this.resolveBuildingCollision(p.pos.x + vx * dt, p.pos.z + vz * dt, 0.48);
      if (next.hit && p.fleeing) {
        p.targetYaw = Math.atan2(next.nx, next.nz) + (i % 2 === 0 ? 1.1 : -1.1);
      } else if (next.hit && !p.fleeing) {
        p.dir = p.dir === 1 ? -1 : 1;
        p.lastTurnKey = '';
      }
      p.pos.x = next.x;
      p.pos.z = next.z;

      if (!p.fleeing && ((p.axis === 'z' && Math.abs(p.pos.z) > 1554) || (p.axis === 'x' && Math.abs(p.pos.x) > 1554))) {
        p.dir = p.dir === 1 ? -1 : 1;
        p.lastTurnKey = '';
      }

      // Expressive walking / jaywalk-trot / phone / wave / stretch / converse / panic animations (LOD-throttled > 80m)
      let strideBob = 0;
      const animateLimbs = dPlayer <= 80 || this.pedLodTick;
      if (animateLimbs) {
        const limbDt = dPlayer <= 80 ? dt : 0.085;
        if (moveSpd > 0.15) {
          const isJayTrot = p.aiState === 'jaywalk' || (p.aiState === 'cross' && moveSpd > p.baseSpeed * 1.5);
          const cadence = p.fleeing ? 15.2 : isJayTrot ? 11.4 : p.archetype === 'runner' ? 12.2 : p.archetype === 'business' ? 7.8 : 6.4;
          p.walkPhase += limbDt * cadence;
          const swAmp = p.fleeing ? 0.92 : isJayTrot ? 0.72 : p.archetype === 'runner' ? 0.74 : p.archetype === 'business' ? 0.48 : 0.4;
          const sw = Math.sin(p.walkPhase) * swAmp;
          strideBob = Math.abs(Math.sin(p.walkPhase)) * (p.fleeing ? 0.085 : isJayTrot ? 0.058 : p.archetype === 'runner' ? 0.068 : 0.036);
          p.leftLeg.rotation.x = sw;
          p.rightLeg.rotation.x = -sw;
          if (p.fleeing) {
            p.leftArm.rotation.x = -2.35 + Math.sin(p.walkPhase * 1.45) * 0.46;
            p.rightArm.rotation.x = -2.35 - Math.sin(p.walkPhase * 1.45) * 0.46;
            p.leftArm.rotation.z = -0.28 + Math.cos(p.walkPhase * 1.2) * 0.16;
            p.rightArm.rotation.z = 0.28 - Math.cos(p.walkPhase * 1.2) * 0.16;
          } else {
            const armAmp = isJayTrot ? 1.05 : p.archetype === 'runner' ? 1.15 : p.archetype === 'tourist' ? 0.65 : 0.85;
            p.leftArm.rotation.x = -sw * armAmp;
            p.rightArm.rotation.x = sw * armAmp;
            p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, p.archetype === 'runner' || isJayTrot ? -0.14 : -0.05, 8, limbDt);
            p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, p.archetype === 'runner' || isJayTrot ? 0.14 : 0.05, 8, limbDt);
          }
        } else if (p.aiState === 'phone') {
          p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, 0, 8, limbDt);
          p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, 0, 8, limbDt);
          p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -1.25 + Math.sin(now * 3.5 + i) * 0.06, 10, limbDt);
          p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, -0.14, 10, limbDt);
          p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -0.18, 8, limbDt);
          p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, -0.08, 8, limbDt);
        } else if (p.aiState === 'wave') {
          p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, 0, 8, limbDt);
          p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, 0, 8, limbDt);
          p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -2.55, 10, limbDt);
          p.rightArm.rotation.z = 0.25 + Math.sin(now * 9.5 + i) * 0.34;
          p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, 0.05, 8, limbDt);
          p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, -0.06, 8, limbDt);
        } else if (p.aiState === 'stretch') {
          const stretchWave = Math.sin(now * 2.4 + i);
          p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, -0.16, 8, limbDt);
          p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, 0.16, 8, limbDt);
          p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -2.65, 9, limbDt);
          p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -2.65, 9, limbDt);
          p.leftArm.rotation.z = -0.2 + stretchWave * 0.16;
          p.rightArm.rotation.z = 0.2 + stretchWave * 0.16;
        } else if (p.aiState === 'converse') {
          const talkTurn = Math.sin(now * 3.8 + i * 2.1);
          const gesture = talkTurn > 0 ? talkTurn : 0;
          p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, 0.04, 8, limbDt);
          p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, -0.04, 8, limbDt);
          p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, -0.45 - gesture * 0.55, 8, limbDt);
          p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -0.55 - (1 - gesture) * 0.45, 8, limbDt);
          p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, -0.12 - gesture * 0.16, 8, limbDt);
          p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, 0.12 + (1 - gesture) * 0.14, 8, limbDt);
        } else {
          p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, 0, 8, limbDt);
          p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, 0, 8, limbDt);
          const breathe = Math.sin(now * 2.1 + i * 0.7) * 0.055;
          p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, breathe, 8, limbDt);
          p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, -breathe, 8, limbDt);
          p.leftArm.rotation.z = THREE.MathUtils.damp(p.leftArm.rotation.z, -0.04, 8, limbDt);
          p.rightArm.rotation.z = THREE.MathUtils.damp(p.rightArm.rotation.z, 0.04, 8, limbDt);
        }
      }

      // Accurate sidewalk / crosswalk ground height + subtle stride bob
      p.pos.y = THREE.MathUtils.damp(p.pos.y, baseGy + strideBob, 16, dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y = p.yaw;
    }
  }

  private updatePickups(dt: number) {
    const pPos = this.getPlayerPos();
    const perks = this.gangs ? this.gangs.getActivePerks() : null;

    // Passive territory perks: HP regeneration out of combat & periodic armor refill
    if (this.mode === 'playing' && perks) {
      this.outOfCombatTimer += dt;
      if (perks.hpRegenPerSec > 0 && this.outOfCombatTimer >= 4 && this.health > 0 && this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + perks.hpRegenPerSec * dt);
      }
      if (perks.armorRegenAmt > 0 && this.armor < 100) {
        this.armorRegenTimer -= dt;
        if (this.armorRegenTimer <= 0) {
          this.armorRegenTimer = 35;
          this.armor = Math.min(100, this.armor + perks.armorRegenAmt);
          this.showBanner(`PERK TERYTORIUM: PANCERZ +${perks.armorRegenAmt}%`, '#3ee07a', 2.0);
        }
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (!pk.active) {
        this.remove(pk.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      if (pk.maxAge && pk.maxAge > 0) {
        pk.age = (pk.age ?? 0) + dt;
        if (pk.age >= pk.maxAge) {
          this.remove(pk.mesh);
          this.pickups.splice(i, 1);
          continue;
        }
      }

      // Parachute airdrop descent animation for tactical weapon crates
      if ((pk.dropAlt ?? 0) > 0) {
        pk.dropAlt = Math.max(0, (pk.dropAlt ?? 0) - dt * 6.5);
        pk.mesh.position.y = pk.dropAlt;
        pk.mesh.rotation.y += dt * 0.7;
        pk.mesh.rotation.z = Math.sin(pk.bobPhase * 1.4) * 0.08;
        pk.bobPhase += dt * 2.2;
        if (pk.dropAlt <= 0.01) {
          pk.mesh.rotation.z = 0;
          if (pk.chuteGroup) {
            pk.chuteGroup.visible = false;
            pk.chuteGroup = null;
          }
          this.spawnSmoke(pk.pos.x, 0.4, pk.pos.z, 0xff4df0, 1.4, true);
          this.spawnSparks(pk.pos.x, 0.4, pk.pos.z, 10);
        }
        continue;
      }

      pk.bobPhase += dt * 2.4;
      if (pk.kind === 'weapon') {
        const floatingWeapon = pk.mesh.getObjectByName('floating_weapon');
        if (floatingWeapon) {
          floatingWeapon.rotation.y += dt * 2.1;
          floatingWeapon.position.y = 1.48 + Math.sin(pk.bobPhase) * 0.14;
        }
        pk.mesh.position.y = 0;
      } else {
        pk.mesh.rotation.y += dt * 1.6;
        pk.mesh.position.y = Math.sin(pk.bobPhase) * 0.14;
      }

      const d = Math.hypot(pk.pos.x - pPos.x, pk.pos.z - pPos.z);
      if (d < (pk.kind === 'heist' ? 4.2 : pk.kind === 'weapon' ? 3.5 : 2.8)) {
        this.audio.playPickup(pk.kind === 'weapon' ? 'ammo' : pk.kind);
        if (pk.kind === 'cash') {
          this.cash += pk.value;
          this.score += 100;
          this.showBanner(`+$${pk.value} GOTÓWKA`, '#5ee68a', 1.8);
          pk.active = false;
          pk.mesh.visible = false;
        } else if (pk.kind === 'repair') {
          this.health = Math.min(this.maxHealth, this.health + pk.value);
          this.armor = Math.min(100, this.armor + 35);
          this.tirePunctureTimer = 0;
          if (this.playerCar) this.playerCar.health = 100;
          this.showBanner('NAPRAWA + OPONY + PANCERZ!', '#56c8ff', 2.0);
          pk.active = false;
          pk.mesh.visible = false;
        } else if (pk.kind === 'armor') {
          this.armor = Math.min(100, this.armor + pk.value);
          this.showBanner(`PANCERZ +${pk.value}%!`, '#38bdf8', 1.8);
          pk.active = false;
          pk.mesh.visible = false;
        } else if (pk.kind === 'ammo') {
          (['pistol', 'smg', 'shotgun', 'rifle', 'rpg', 'grenade'] as const).forEach((wid) => {
            this.weaponAmmo[wid] = this.getEffectiveMagSize(wid);
          });
          this.reloading = false;
          this.reloadTimer = 0;
          this.showBanner('AMUNICJA UZUPEŁNIONA!', '#ffb830', 1.8);
          pk.active = false;
          pk.mesh.visible = false;
        } else if (pk.kind === 'weapon') {
          const wId = pk.weaponId ?? 'rifle';
          const wCfg = WEAPON_PRESETS[wId];
          if (wId !== 'unarmed' && wId !== 'bat' && wId !== 'katana') {
            this.weaponAmmo[wId] = this.getEffectiveMagSize(wId);
          }
          if (!this.playerCar || wCfg.driveBy) {
            this.equipWeapon(wId);
          }
          this.reloading = false;
          this.reloadTimer = 0;
          this.armor = Math.min(100, this.armor + 20);
          this.score += 180;
          this.showBanner(`ZDOBYTO ZRZUT: ${wCfg.name} (+PANCERZ +20%)!`, '#ff6ef7', 2.6);
          pk.active = false;
          pk.mesh.visible = false;
        } else if (pk.kind === 'heist') {
          this.cash += pk.value;
          this.score += 500;
          this.heistsDone += 1;
          this.raiseWantedLevel(2, `NAPAD UDANY! +$${pk.value}`);
          const nextRoadX = ROAD_CENTERS[Math.floor(Math.random() * ROAD_CENTERS.length)];
          const nextRoadZ = ROAD_CENTERS[Math.floor(Math.random() * ROAD_CENTERS.length)];
          pk.pos.set(nextRoadX, 0, nextRoadZ);
          pk.mesh.position.set(nextRoadX, 0, nextRoadZ);
        }
      }
    }
  }

  private clearWorldEventBeacon() {
    if (this.eventBeaconMesh) {
      this.remove(this.eventBeaconMesh);
      this.eventBeaconMesh = null;
    }
  }

  private ensureEventBeacon(colorHex: number) {
    if (!this._eventBeaconGeo) {
      this._eventBeaconGeo = new THREE.CylinderGeometry(1.8, 2.2, 22, 18, 1, true);
    }
    if (!this._eventBeaconMat) {
      this._eventBeaconMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    } else {
      this._eventBeaconMat.color.setHex(colorHex);
    }
    if (!this.eventBeaconMesh) {
      this.eventBeaconMesh = new THREE.Mesh(this._eventBeaconGeo, this._eventBeaconMat);
      this.add(this.eventBeaconMesh);
    }
  }

  private getWorldEventSnapshot(): HudSnapshot['worldEvent'] {
    if (!this.worldEvent) return null;
    const pPos = this.getPlayerPos();
    const isDropoffPhase = this.worldEvent.kind === 'exotic_export' && this.playerCar === this.worldEvent.vehicle;
    const tx = isDropoffPhase ? (this.worldEvent.dropoffX ?? -156) : this.worldEvent.vehicle.pos.x;
    const tz = isDropoffPhase ? (this.worldEvent.dropoffZ ?? 182) : this.worldEvent.vehicle.pos.z;
    const distMeters = Math.round(Math.hypot(tx - pPos.x, tz - pPos.z));
    return {
      title: this.worldEvent.title,
      subtitle: isDropoffPhase ? `DOSTARCZ DO DOKÓW PORTU (${distMeters}m)` : `${this.worldEvent.subtitle} (${distMeters}m)`,
      color: this.worldEvent.color,
      x: tx,
      z: tz,
      distMeters,
      kind: this.worldEvent.kind,
    };
  }

  private updateWorldEvents(dt: number) {
    if (this.mode !== 'playing') return;

    if (!this.worldEvent) {
      if (this.missions.hasActiveMission() || this.bankHeist.getHudState().active) return;
      this.nextWorldEventTimer -= dt;
      if (this.nextWorldEventTimer > 0) return;

      const pPos = this.getPlayerPos();
      const spawnArmored = Math.random() < 0.52;
      if (spawnArmored) {
        // Spawn Armored Cash Convoy cruising a nearby avenue
        const roadSnap = Math.round((pPos.x + (Math.random() > 0.5 ? 104 : -104)) / 52) * 52;
        const sx = THREE.MathUtils.clamp(roadSnap + 5.5, -360, 360);
        const sz = THREE.MathUtils.clamp(Math.round(pPos.z / 52) * 52, -360, 360);
        const truck = this.createVehicle('suv', sx, sz, 0, false, false, 0x151a24, 'matte', undefined, 'carbon', 0xffc83d);
        truck.maxHealth = 220;
        truck.health = 220;
        truck.laneAxis = 'z';
        truck.laneDir = 1;
        truck.laneCoord = sx;
        this.vehicles.push(truck);
        this.ensureEventBeacon(0xffc83d);
        this.worldEvent = {
          kind: 'armored_truck',
          title: 'OPANCERZONY KONWÓJ GOTÓWKI',
          subtitle: 'PRZECHWYĆ LUB UNIERUCHOM ZA $1,800',
          color: '#ffd23f',
          vehicle: truck,
          timeLeft: 120,
        };
        this.showBanner('WYDARZENIE W MIEŚCIE: OPANCERZONY KONWÓJ GOTÓWKI W POBLIŻU! (+$1,800)', '#ffd23f', 3.4);
      } else {
        // Spawn Exotic Export Sports Car parked with neon beacon for dock delivery
        const ex = THREE.MathUtils.clamp(Math.round((pPos.x + (Math.random() > 0.5 ? 88 : -88)) / 52) * 52 + 8, -320, 320);
        const ez = THREE.MathUtils.clamp(Math.round((pPos.z + (Math.random() > 0.5 ? 72 : -72)) / 52) * 52 + 8, -320, 320);
        const exotic = this.createVehicle('sports', ex, ez, Math.random() * Math.PI * 2, false, true, 0xff2eb8, 'pearl', 0x38f2ff, 'goldwire', 0xffd23f, 'gt_carbon', -2);
        this.vehicles.push(exotic);
        this.ensureEventBeacon(0xff42c8);
        this.worldEvent = {
          kind: 'exotic_export',
          title: 'EGZOTYCZNY EKSPORT',
          subtitle: 'UKRADNIJ I DOSTARCZ DO DOKÓW ($1,500)',
          color: '#ff5ec4',
          vehicle: exotic,
          dropoffX: -156,
          dropoffZ: 182,
          timeLeft: 135,
        };
        this.showBanner('WYDARZENIE W MIEŚCIE: EGZOTYCZNE AUTO NA EKSPORT! DOSTARCZ DO DOKÓW ZA $1,500', '#ff5ec4', 3.4);
      }
      return;
    }

    const ev = this.worldEvent;
    ev.timeLeft -= dt;
    const pPos = this.getPlayerPos();
    const vehAlive = this.vehicles.includes(ev.vehicle);
    const tPulse = 0.22 + 0.14 * Math.sin(performance.now() * 0.005);
    if (this._eventBeaconMat) this._eventBeaconMat.opacity = tPulse;

    if (ev.kind === 'armored_truck') {
      if (this.eventBeaconMesh) {
        this.eventBeaconMesh.position.set(ev.vehicle.pos.x, 11, ev.vehicle.pos.z);
      }
      const d = Math.hypot(ev.vehicle.pos.x - pPos.x, ev.vehicle.pos.z - pPos.z);
      const disabled = !vehAlive || ev.vehicle.health < 75 || (Math.abs(ev.vehicle.speed) < 2.2 && d < 6.8) || this.playerCar === ev.vehicle;
      if (disabled && d < 28) {
        this.cash += 1800;
        this.score += 900;
        this.audio.playPickup('cash');
        this.raiseWantedLevel(2, 'NAPAD NA OPANCERZONY KONWÓJ!');
        this.showBanner('KONWÓJ OBRABOWANY! +$1,800', '#ffd23f', 3.4);
        this.clearWorldEventBeacon();
        this.worldEvent = null;
        this.nextWorldEventTimer = 82 + Math.random() * 26;
        return;
      }
    } else if (ev.kind === 'exotic_export') {
      if (!vehAlive) {
        this.showBanner('AUTO EKSPORTOWE ZNISZCZONE — WYDARZENIE ZAKOŃCZONE', '#ff6b6b', 2.4);
        this.clearWorldEventBeacon();
        this.worldEvent = null;
        this.nextWorldEventTimer = 75 + Math.random() * 25;
        return;
      }
      const drivingIt = this.playerCar === ev.vehicle;
      const dx = (ev.dropoffX ?? -156) - ev.vehicle.pos.x;
      const dz = (ev.dropoffZ ?? 182) - ev.vehicle.pos.z;
      if (this.eventBeaconMesh) {
        this.eventBeaconMesh.position.set(
          drivingIt ? (ev.dropoffX ?? -156) : ev.vehicle.pos.x,
          11,
          drivingIt ? (ev.dropoffZ ?? 182) : ev.vehicle.pos.z,
        );
      }
      if (drivingIt && Math.hypot(dx, dz) < 12.5) {
        this.cash += 1500;
        this.score += 800;
        this.audio.playPickup('cash');
        this.showBanner('EGZOTYCZNE AUTO DOSTARCZONE DO DOKÓW! +$1,500', '#5ee68a', 3.4);
        this.clearWorldEventBeacon();
        this.worldEvent = null;
        this.nextWorldEventTimer = 80 + Math.random() * 25;
        return;
      }
    }

    if (ev.timeLeft <= 0) {
      this.clearWorldEventBeacon();
      this.worldEvent = null;
      this.nextWorldEventTimer = 75 + Math.random() * 30;
    }
  }

  private updateWantedAndArrest(dt: number) {
    if (this.starUpgradeCooldown > 0) {
      this.starUpgradeCooldown = Math.max(0, this.starUpgradeCooldown - dt);
    }
    if (this.cleanSwapBonusTimer > 0) {
      this.cleanSwapBonusTimer = Math.max(0, this.cleanSwapBonusTimer - dt);
    }

    if (this.wantedLevel <= 0) {
      this.bustProgress = 0;
      this.evadeTimer = 0;
      this.wantedSpottedNow = false;
      this.hotVehicleRef = null;
      this.cleanSwapBonusTimer = 0;
      this.crimeHeat = Math.max(0, this.crimeHeat - dt * 6);
      return;
    }

    const pPos = this.getPlayerPos();
    const pSpd = this.playerCar ? Math.abs(this.playerCar.speed) : 0;
    const sightScale = this.cleanSwapBonusTimer > 0 ? 0.6 : 1.0;

    let closestCop = 999;
    let cruiserSeesPlayer = false;
    for (const v of this.vehicles) {
      if (!v.isPolice || v.isPlayer) continue;
      const d = Math.hypot(v.pos.x - pPos.x, v.pos.z - pPos.z);
      if (d < closestCop) closestCop = d;
      if (d < 14 * sightScale || (d < 56 * sightScale && this.hasLineOfSight(v.pos.x, v.pos.z, pPos.x, pPos.z))) {
        cruiserSeesPlayer = true;
      }
    }

    // Arrest / BUSTED mechanic: if police corner you nearby while you're moving slowly (or on foot)
    const arrestRadius = this.playerCar ? 6.8 : 4.8;
    const isPinned = closestCop < arrestRadius && pSpd < 5.5;
    if (isPinned) {
      this.bustProgress = Math.min(1, this.bustProgress + dt * 0.42);
      if (this.bustProgress >= 1) {
        this.mode = 'busted';
        this.cash = Math.max(0, this.cash - 500);
        this.audio.playEndSting('busted');
        return;
      }
    } else {
      this.bustProgress = Math.max(0, this.bustProgress - dt * 0.35);
    }

    // Check owned safehouse hideout bonus & helicopter searchlight lock
    const nearProp = this.properties.getNearest(pPos.x, pPos.z, 7.2);
    const inOwnedSafehouse = !!nearProp && this.properties.isOwned(nearProp.id);
    const spottedByHeli = this.helicopters.isPlayerSpotted();
    if (spottedByHeli && !this.wasHeliSpotted && this.heliSpotBannerCooldown <= 0) {
      this.showBanner('SZPERACZ ŚMIGŁOWCA NAMIERZYŁ CIĘ!', '#ff8552', 2.4);
      this.heliSpotBannerCooldown = 6.5;
    }
    this.wasHeliSpotted = spottedByHeli;
    this.wantedSpottedNow = !inOwnedSafehouse && (cruiserSeesPlayer || spottedByHeli);

    // Track last-known police spotted location & flagged vehicle
    if (this.wantedSpottedNow) {
      this.lastSpottedX = pPos.x;
      this.lastSpottedZ = pPos.z;
      this.hasLastSpotted = true;
      if (this.playerCar) {
        this.hotVehicleRef = this.playerCar;
      }

      // Active GTA-style pursuit escalation: sustained fleeing while in police sight ramps heat -> next star
      if (this.wantedLevel < 5 && !inOwnedSafehouse) {
        const speedBonus = pSpd > 22 ? 4.5 : pSpd > 10 ? 2.2 : 0.6;
        const closePressure = closestCop < 32 ? 4.0 : closestCop < 60 ? 2.0 : 0.8;
        const heliPressure = spottedByHeli ? 3.2 : 0;
        const tierDamp = 1 / (1 + (this.wantedLevel - 1) * 0.28);
        this.crimeHeat += (5.2 + speedBonus + closePressure + heliPressure) * tierDamp * dt;
        if (this.crimeHeat >= 100) {
          this.raiseWantedLevel(1, 'ESKALACJA POŚCIGU LSPD!', 0);
        }
      }
    }

    // Evasion check: safehouse (3x), clean car swap (2x), or low-profile holstered stealth (1.65x)
    if (!this.wantedSpottedNow) {
      this.crimeHeat = Math.max(0, this.crimeHeat - dt * 4.5);
      const decayPerk = this.gangs ? this.gangs.getActivePerks().wantedDecayMult : 1.0;
      const lowProfileStealth = pSpd < 6 && this.currentWeapon === 'unarmed';
      const stealthMult = inOwnedSafehouse
        ? 3.0
        : this.cleanSwapBonusTimer > 0
          ? 2.0
          : lowProfileStealth
            ? 1.65
            : 1.0;
      this.evadeTimer += dt * stealthMult * decayPerk;
      if (this.evadeTimer >= this.evadeDuration) {
        const escapeBonus = 250 + this.wantedLevel * 150;
        this.wantedLevel = 0;
        this.evadeTimer = 0;
        this.crimeHeat = 0;
        this.hotVehicleRef = null;
        this.cleanSwapBonusTimer = 0;
        this.wantedLastCrime = '';
        this.wantedSpottedNow = false;
        this.hasLastSpotted = false;
        this.roadblocks.clearAll();
        this.score += 200 + escapeBonus;
        this.cash += escapeBonus;
        this.showBanner(`ZGUBIONO POŚCIG! +$${escapeBonus} PREMII`, '#5ee68a', 3.4);
        // Remove extra pursuit/SWAT units, leave 2 calm street patrol cruisers
        let kept = 0;
        this.vehicles = this.vehicles.filter((v) => {
          if (v.isPolice && !v.isPlayer) {
            if (!v.isSwat && kept < 2) {
              kept++;
              v.policeTactic = 'patrol';
              return true;
            }
            this.remove(v.mesh);
            return false;
          }
          return true;
        });
      }
    } else {
      this.evadeTimer = Math.max(0, this.evadeTimer - dt * 1.4);
    }
  }

  private snapCameraBehindPlayer() {
    const cam = xb.core?.camera;
    if (!cam) return;
    const pPos = this.getPlayerPos();
    const yaw = this.playerCar ? this.playerCar.yaw : this.playerFootYaw;
    this.camTrackYaw = yaw;
    this.camTrackInit = true;
    cam.position.set(pPos.x - Math.sin(yaw) * 10.5, 4.4, pPos.z - Math.cos(yaw) * 10.5);
    cam.lookAt(pPos.x, 1.5, pPos.z);
  }

  private updateChaseCamera(rawDt: number) {
    const dt = Math.min(0.033, Math.max(0.001, rawDt));
    const cam = xb.core?.camera;
    if (!cam) return;
    if (this.fpWeaponRig && (this.cameraMode !== 'fps' || this.playerCar || this.playerHeli || this.mode !== 'playing')) {
      this.fpWeaponRig.visible = false;
    }

    // Animated 80s sunset cinematic flyover orbiting hero character & supercar on the title/select screen
    if (this.mode === 'select') {
      const charPos = this.playerFoot.group.position;
      const forwardRef = this.playerCar ? this.playerCar.yaw : 0;
      const sway = Math.sin(performance.now() * 0.00028) * 0.42;
      const lift = Math.sin(performance.now() * 0.00042) * 0.24;
      const camYaw = forwardRef + Math.PI * 0.16 + sway;
      const dist = 4.65 + Math.cos(performance.now() * 0.00022) * 0.35;
      _camPos.set(
        charPos.x + Math.sin(camYaw) * dist,
        charPos.y + 1.62 + lift,
        charPos.z + Math.cos(camYaw) * dist,
      );
      _camTarget.set(
        charPos.x + Math.cos(camYaw) * 0.72,
        charPos.y + 1.18,
        charPos.z - Math.sin(camYaw) * 0.72,
      );
      cam.position.lerp(_camPos, 1 - Math.exp(-3.8 * dt));
      cam.lookAt(_camTarget);
      if (Math.abs(cam.fov - 46) > 0.1) {
        cam.fov = THREE.MathUtils.damp(cam.fov, 46, 5, dt);
        cam.updateProjectionMatrix();
      }
      this.cinemaLabel = '';
      return;
    }

    const pPos = this.getPlayerPos();
    const baseYaw = this.playerHeli
      ? this.playerHeli.yaw
      : this.playerCar
        ? this.playerCar.yaw
        : this.camOnFootYaw;
    const yaw = baseYaw + this.camOrbitYaw;
    const speedRatio = this.playerHeli
      ? Math.min(1, Math.hypot(this.playerHeli.vel.x, this.playerHeli.vel.z) / 48)
      : this.playerCar
        ? Math.min(1, Math.abs(this.playerCar.speed) / 62)
        : 0;
    let targetFov = 58 + speedRatio * 16 + this.smoothedNitro * 6.5;
    let targetRoll = 0;

    const activeTransit = this.transit?.getActiveVehicle();
    if (
      this.hud?.isGarageDrawerOpen() &&
      this.playerCar &&
      Math.abs(this.playerCar.speed) < 3.5 &&
      this.cameraMode !== 'fps' &&
      this.cameraMode !== 'cockpit'
    ) {
      // Context-aware LS Customs 360° studio showcase orbit camera (adapts to Paint / Neon / Aero / Perf tab!)
      const activeGarageTab = this.hud.getGarageTab?.() ?? 'paint';
      const idleSpin = this.isDraggingCam || this.pointerLocked ? 0 : performance.now() * 0.00032;
      let tabYawOff = Math.PI * 0.78;
      let tabDist = 5.45;
      let tabCamH = 1.48;
      let tabLookY = 0.78;
      let tabFov = 48;
      let tabLabel = 'MOD SHOP • PAINT 360°';
      if (activeGarageTab === 'neon') {
        // Dramatic low asphalt-level camera showcasing neon underglow tubes & glowing ground pool
        tabYawOff = Math.PI * 0.62;
        tabDist = 4.9;
        tabCamH = 0.62;
        tabLookY = 0.36;
        tabFov = 50;
        tabLabel = 'MOD SHOP • NEON PREVIEW';
      } else if (activeGarageTab === 'body') {
        // Rear 3/4 rim & spoiler spotlight
        tabYawOff = Math.PI * 1.24;
        tabDist = 5.15;
        tabCamH = 1.28;
        tabLookY = 0.74;
        tabFov = 46;
        tabLabel = 'MOD SHOP • FELGI I AERO';
      } else if (activeGarageTab === 'perf') {
        // Dynamic exhaust / dyno rev angle
        tabYawOff = this.dynoRevTimer > 0 ? Math.PI * 1.12 : Math.PI * 0.35;
        tabDist = 4.95;
        tabCamH = 1.18;
        tabLookY = 0.72;
        tabFov = 46;
        tabLabel = this.dynoRevTimer > 0 ? 'MOD SHOP • DYNO TEST!' : 'MOD SHOP • SILNIK & TURBO';
      }
      const showYaw = baseYaw + tabYawOff + this.camOrbitYaw + idleSpin;
      const dist = tabDist * this.camZoomScale;
      const pitchOff = THREE.MathUtils.clamp(this.camOrbitPitch, 0.02, 0.85);
      const camH = activeGarageTab === 'neon' ? tabCamH + Math.sin(pitchOff) * 0.8 : tabCamH + Math.sin(pitchOff) * 1.9;
      _camPos.set(
        pPos.x + Math.sin(showYaw) * dist,
        Math.max(0.46, pPos.y + camH),
        pPos.z + Math.cos(showYaw) * dist,
      );
      // Shift look target slightly left in camera space so the car sits cleanly in the right 2/3 of the viewport
      const camRightX = Math.cos(showYaw);
      const camRightZ = -Math.sin(showYaw);
      _vecB.set(
        pPos.x - camRightX * 0.78,
        pPos.y + tabLookY,
        pPos.z + camRightZ * 0.78,
      );
      cam.position.lerp(_camPos, 1 - Math.exp(-7.5 * dt));
      cam.lookAt(_vecB);
      targetFov = tabFov;
      targetRoll = 0;
      this.cinemaLabel = tabLabel;
    } else if (activeTransit) {
      const isInteriorView = this.cameraMode === 'cockpit' || this.cameraMode === 'fps';
      if (isInteriorView) {
        // Boardable first-person passenger cabin interior view looking down the aisle & out panoramic windows!
        const sinY = Math.sin(activeTransit.yaw);
        const cosY = Math.cos(activeTransit.yaw);
        const lookYaw = activeTransit.yaw + this.camOrbitYaw;
        const lookPitch = THREE.MathUtils.clamp(-(this.camOrbitPitch - 0.16) * 0.9, -0.45, 0.45);
        const fwdOffset = activeTransit.kind === 'metro' ? 1.8 : 0.4;
        const eyeY = activeTransit.pos.y + (activeTransit.kind === 'metro' ? 2.18 : 1.98);
        _camPos.set(
          activeTransit.pos.x + sinY * fwdOffset,
          eyeY,
          activeTransit.pos.z + cosY * fwdOffset,
        );
        cam.position.lerp(_camPos, 1 - Math.exp(-22.0 * dt));
        _vecB.set(
          cam.position.x + Math.sin(lookYaw) * Math.cos(lookPitch) * 14,
          cam.position.y + Math.sin(lookPitch) * 14,
          cam.position.z + Math.cos(lookYaw) * Math.cos(lookPitch) * 14,
        );
        cam.lookAt(_vecB);
        targetFov = 74;
        targetRoll = 0;
        this.cinemaLabel = `${activeTransit.name} • PASSENGER INTERIOR`;
      } else {
        const tYaw = activeTransit.yaw + this.camOrbitYaw;
        const dist = (activeTransit.kind === 'metro' ? 20.5 : 15.8) * this.camZoomScale;
        const height = (activeTransit.kind === 'metro' ? 5.6 : 5.2) * Math.sqrt(this.camZoomScale);
        const pitchDelta = this.camOrbitPitch - 0.24;
        _camPos.set(
          activeTransit.pos.x - Math.sin(tYaw) * dist,
          Math.max(1.5, activeTransit.pos.y + height + Math.sin(pitchDelta) * dist * 0.45),
          activeTransit.pos.z - Math.cos(tYaw) * dist,
        );
        cam.position.lerp(_camPos, 1 - Math.exp(-16.0 * dt));
        _vecB.set(
          activeTransit.pos.x + Math.sin(activeTransit.yaw) * 6,
          activeTransit.pos.y + 1.9,
          activeTransit.pos.z + Math.cos(activeTransit.yaw) * 6,
        );
        cam.lookAt(_vecB);
        targetFov = activeTransit.kind === 'metro' ? 64 : 60;
        targetRoll = 0;
        this.cinemaLabel = '';
      }
    } else if (this.playerHeli) {
      const dist = 18.5 * this.camZoomScale;
      const height = 6.2 * Math.sqrt(this.camZoomScale);
      _camPos.set(
        pPos.x - Math.sin(yaw) * dist,
        Math.max(2.0, pPos.y + height),
        pPos.z - Math.cos(yaw) * dist,
      );
      cam.position.lerp(_camPos, 1 - Math.exp(-12.0 * dt));
      _vecB.set(pPos.x + Math.sin(baseYaw) * 8, pPos.y + 1.2, pPos.z + Math.cos(baseYaw) * 8);
      cam.lookAt(_vecB);
      targetFov = 66 + speedRatio * 8;
      targetRoll = this.playerHeli.roll * 0.18;
      this.cinemaLabel = '';
    } else if (this.skydiving || this.parachuteOpen) {
      const dist = (this.parachuteOpen ? 10.8 : 7.8) * this.camZoomScale;
      const height = this.parachuteOpen ? 4.4 : 6.2;
      _camPos.set(
        pPos.x - Math.sin(yaw) * dist,
        Math.max(1.5, pPos.y + height),
        pPos.z - Math.cos(yaw) * dist,
      );
      cam.position.lerp(_camPos, 1 - Math.exp(-6.5 * dt));
      _vecB.set(pPos.x + Math.sin(baseYaw) * 3.5, pPos.y + 1.2, pPos.z + Math.cos(baseYaw) * 3.5);
      cam.lookAt(_vecB);
      targetFov = this.parachuteOpen ? 68 : 74;
      this.cinemaLabel = '';
    } else if (this.killCamTimer > 0) {
      const ang = this.killCamTimer * 0.85;
      _camPos.set(
        this.killCamTarget.x + Math.sin(ang) * 4.4,
        Math.max(1.2, this.killCamTarget.y + 0.75),
        this.killCamTarget.z + Math.cos(ang) * 4.4,
      );
      cam.position.lerp(_camPos, 1 - Math.exp(-9.0 * dt));
      cam.lookAt(this.killCamTarget);
      targetFov = 44;
      targetRoll = 0.055;
      this.cinemaLabel = this.killCamLabel;
    } else if (this.slowMoActive && this.playerCar) {
      const airT = this.playerCar.jumpAirTime;
      const sideSign = Math.sin(this.playerCar.jumpStartX * 0.13 + this.playerCar.jumpStartZ * 0.17) >= 0 ? 1 : -1;
      const angleSeed = Math.abs(Math.floor(this.playerCar.jumpStartX + this.playerCar.jumpStartZ)) % 4;
      const angleIdx = (angleSeed + (airT > 1.15 ? 2 : airT > 0.55 ? 1 : 0)) % 4;

      if (angleIdx === 0) {
        // Angle 0: Low Hero Launch looking up against skyline
        const trackYaw = baseYaw + sideSign * (0.95 + Math.min(0.4, airT * 0.28));
        _camPos.set(
          pPos.x + Math.sin(trackYaw) * 8.2,
          Math.max(0.85, pPos.y - 1.05),
          pPos.z + Math.cos(trackYaw) * 8.2,
        );
        targetFov = 48;
        targetRoll = sideSign * -0.07;
        this.stuntCamAngleLabel = 'LOW HERO';
      } else if (angleIdx === 1) {
        // Angle 1: Apex Orbit Sweeper circling past nose
        const orbitYaw = baseYaw + sideSign * (0.65 + airT * 0.85);
        _camPos.set(
          pPos.x + Math.sin(orbitYaw) * 7.6,
          Math.max(1.8, pPos.y + 1.85),
          pPos.z + Math.cos(orbitYaw) * 7.6,
        );
        targetFov = 44;
        targetRoll = sideSign * 0.055;
        this.stuntCamAngleLabel = 'APEX ORBIT';
      } else if (angleIdx === 2) {
        // Angle 2: Tight trailing underbelly chase
        _camPos.set(
          pPos.x - Math.sin(baseYaw) * 6.8 + sideSign * 1.4,
          Math.max(0.8, pPos.y - 0.8),
          pPos.z - Math.cos(baseYaw) * 6.8,
        );
        targetFov = 54;
        targetRoll = sideSign * -0.04;
        this.stuntCamAngleLabel = 'UNDERBELLY';
      } else {
        // Angle 3: Dramatic broadside profile silhouette
        const sideYaw = baseYaw + sideSign * (Math.PI * 0.5);
        _camPos.set(
          pPos.x + Math.sin(sideYaw) * 9.8,
          Math.max(1.4, pPos.y + 0.3),
          pPos.z + Math.cos(sideYaw) * 9.8,
        );
        targetFov = 46;
        targetRoll = 0.03 * sideSign;
        this.stuntCamAngleLabel = 'PROFILE PAN';
      }

      cam.position.lerp(_camPos, 1 - Math.exp(-6.2 * dt));
      _vecB.set(pPos.x, pPos.y + 0.95, pPos.z);
      cam.lookAt(_vecB);
      this.cinemaLabel = `SLOW-MO • ${this.stuntCamAngleLabel}`;
    } else if (this.cameraMode === 'cinematic') {
      const tNow = performance.now() * 0.001;
      const isPolicePursuit = this.wantedLevel >= 1 && !!this.playerCar;
      let nearestCop: VehicleEntity | null = null;
      let bestCopD = 95;
      if (isPolicePursuit || this.shootoutTimer > 0) {
        for (const v of this.vehicles) {
          if (!v.isPolice || v.isPlayer) continue;
          const d = Math.hypot(v.pos.x - pPos.x, v.pos.z - pPos.z);
          if (d < bestCopD) {
            bestCopD = d;
            nearestCop = v;
          }
        }
      }

      if (this.shootoutTimer > 0 && !this.playerCar) {
        // Tactical over-the-shoulder action cam on foot
        const shoulderRight = baseYaw - Math.PI * 0.5;
        _camPos.set(
          pPos.x - Math.sin(yaw) * 3.7 + Math.sin(shoulderRight) * 0.85,
          pPos.y + 1.72,
          pPos.z - Math.cos(yaw) * 3.7 + Math.cos(shoulderRight) * 0.85,
        );
        _vecB.set(
          pPos.x + Math.sin(baseYaw) * 14,
          pPos.y + 1.38,
          pPos.z + Math.cos(baseYaw) * 14,
        );
        targetFov = 50;
        this.cinemaLabel = 'TACTICAL ACTION • SHOOTOUT';
        cam.position.lerp(_camPos, 1 - Math.exp(-8.5 * dt));
        cam.lookAt(_vecB);
      } else if (isPolicePursuit && this.playerCar) {
        // Hollywood High-Speed Police Chase Action Director (6 dynamic action-replay angles!)
        const cutInterval = Math.abs(this.playerCar.speed) > 26 ? 3.2 : 4.2;
        this.cinemaShotTimer += dt;
        if (this.cinemaShotTimer >= cutInterval) {
          this.cinemaShotTimer = 0;
          this.cinemaShotIdx = (this.cinemaShotIdx + 1) % 6;
          this.cinemaFlybyValid = false;
        }
        const shot = this.cinemaShotIdx % 6;
        let camLerpSpeed = 7.6;

        if (shot === 0 && nearestCop && bestCopD > 4.0) {
          // 1. Police Cruiser Bumper Cam looking past flashing siren lightbar onto player car!
          const chaseYaw = Math.atan2(pPos.x - nearestCop.pos.x, pPos.z - nearestCop.pos.z);
          const rightX = Math.cos(chaseYaw);
          const rightZ = -Math.sin(chaseYaw);
          _camPos.set(
            nearestCop.pos.x - Math.sin(chaseYaw) * 4.4 + rightX * 1.45,
            Math.max(1.25, nearestCop.pos.y + 1.85),
            nearestCop.pos.z - Math.cos(chaseYaw) * 4.4 + rightZ * 1.45,
          );
          _vecB.set(
            THREE.MathUtils.lerp(nearestCop.pos.x, pPos.x, 0.8),
            pPos.y + 1.05,
            THREE.MathUtils.lerp(nearestCop.pos.z, pPos.z, 0.8),
          );
          targetFov = 50 + speedRatio * 10;
          targetRoll = -this.playerCar.steerAngle * 0.09;
          this.cinemaLabel = `PURSUIT ★${this.wantedLevel} • CRUISER BUMPER [F8]`;
        } else if (shot === 1) {
          // 2. Roadside Telephoto Action Flyby (stationary track-by anchored ahead of the speeding chase!)
          const anchorDist = Math.hypot(this.cinemaFlybyAnchor.x - pPos.x, this.cinemaFlybyAnchor.z - pPos.z);
          if (!this.cinemaFlybyValid || anchorDist > 48) {
            const side = Math.sin(tNow * 1.7) >= 0 ? 1 : -1;
            const ahead = Math.max(16, Math.abs(this.playerCar.speed) * 0.95);
            this.cinemaFlybyAnchor.set(
              pPos.x + Math.sin(baseYaw) * ahead + Math.cos(baseYaw) * side * 8.5,
              Math.max(1.15, pPos.y + 1.65),
              pPos.z + Math.cos(baseYaw) * ahead - Math.sin(baseYaw) * side * 8.5,
            );
            this.cinemaFlybyValid = true;
          }
          _camPos.copy(this.cinemaFlybyAnchor);
          _vecB.set(pPos.x, pPos.y + 1.0, pPos.z);
          targetFov = THREE.MathUtils.clamp(60 - anchorDist * 0.42, 34, 62);
          targetRoll = 0.045;
          camLerpSpeed = 14.0;
          this.cinemaLabel = `PURSUIT ★${this.wantedLevel} • ROADSIDE FLYBY [F8]`;
        } else if (shot === 2) {
          // 3. Asphalt-Scraping Low Wheel Cam
          const lowAng = baseYaw + Math.PI - 0.56 + Math.sin(tNow * 0.9) * 0.14;
          _camPos.set(
            pPos.x + Math.sin(lowAng) * 5.2,
            Math.max(0.55, pPos.y + 0.78),
            pPos.z + Math.cos(lowAng) * 5.2,
          );
          _vecB.set(pPos.x + Math.sin(baseYaw) * 2.8, pPos.y + 0.88, pPos.z + Math.cos(baseYaw) * 2.8);
          targetFov = 64 + speedRatio * 12;
          targetRoll = -this.playerCar.steerAngle * 0.15;
          this.cinemaLabel = `PURSUIT ★${this.wantedLevel} • LOW WHEEL [F8]`;
        } else if (shot === 3) {
          // 4. Front-Quarter Hero Shot framing player car & pursuing flashing cruisers behind!
          const frontAng = baseYaw + 0.34 + Math.sin(tNow * 0.65) * 0.14;
          _camPos.set(
            pPos.x + Math.sin(frontAng) * 8.8,
            pPos.y + 1.55,
            pPos.z + Math.cos(frontAng) * 8.8,
          );
          _vecB.set(pPos.x - Math.sin(baseYaw) * 2.5, pPos.y + 1.05, pPos.z - Math.cos(baseYaw) * 2.5);
          targetFov = 54 + speedRatio * 8;
          targetRoll = this.playerCar.steerAngle * 0.07;
          this.cinemaLabel = `PURSUIT ★${this.wantedLevel} • HOOD & CRUISERS [F8]`;
        } else if (shot === 4) {
          // 5. News-Chopper Telephoto Pursuit Tracking Shot
          const aerialAng = baseYaw + Math.PI * 0.74 + Math.sin(tNow * 0.35) * 0.25;
          _camPos.set(
            pPos.x + Math.sin(aerialAng) * 20.5,
            pPos.y + 15.5 + speedRatio * 4.5,
            pPos.z + Math.cos(aerialAng) * 20.5,
          );
          _vecB.set(pPos.x + Math.sin(baseYaw) * 4.0, pPos.y + 0.9, pPos.z + Math.cos(baseYaw) * 4.0);
          targetFov = 46 + Math.sin(tNow * 0.8) * 4;
          this.cinemaLabel = `PURSUIT ★${this.wantedLevel} • NEWS CHOPPER [F8]`;
        } else {
          // 6. Sweeping Action Crane Orbit framing player & closest cop
          const orbitAng = baseYaw + tNow * 0.62;
          _camPos.set(
            pPos.x + Math.sin(orbitAng) * 9.8,
            pPos.y + 3.2 + Math.sin(tNow * 0.9) * 0.9,
            pPos.z + Math.cos(orbitAng) * 9.8,
          );
          _vecB.set(pPos.x, pPos.y + 1.15, pPos.z);
          targetFov = 54 + speedRatio * 8;
          targetRoll = -this.playerCar.steerAngle * 0.06;
          this.cinemaLabel = `PURSUIT ★${this.wantedLevel} • ORBITAL ACTION [F8]`;
        }
        cam.position.lerp(_camPos, 1 - Math.exp(-camLerpSpeed * dt));
        cam.lookAt(_vecB);
      } else {
        // Vehicle / On-Foot Cinematic Orbit Auto-Director (cycles smoothly every 5.0s or on [F8])
        this.cinemaShotTimer += dt;
        if (this.cinemaShotTimer >= 5.0) {
          this.cinemaShotTimer = 0;
          this.cinemaShotIdx = (this.cinemaShotIdx + 1) % 4;
          this.cinemaFlybyValid = false;
        }
        const shot = this.cinemaShotIdx % 4;
        if (shot === 0) {
          // Low Wheel-Hug Hero Tracking
          const ang = baseYaw + Math.PI - 0.52 + Math.sin(tNow * 0.45) * 0.25;
          _camPos.set(pPos.x + Math.sin(ang) * 6.4, pPos.y + 1.18, pPos.z + Math.cos(ang) * 6.4);
          _vecB.set(pPos.x + Math.sin(baseYaw) * 2.2, pPos.y + 1.05, pPos.z + Math.cos(baseYaw) * 2.2);
          targetFov = 54 + speedRatio * 8;
          targetRoll = this.playerCar ? -this.playerCar.steerAngle * 0.075 : 0;
          this.cinemaLabel = 'CINEMATIC • LOW PROFILE [F8]';
        } else if (shot === 1) {
          // Sweeping Crane Orbit
          const orbitAng = baseYaw + tNow * 0.42;
          _camPos.set(
            pPos.x + Math.sin(orbitAng) * 11.4,
            pPos.y + 4.4 + Math.sin(tNow * 0.6) * 1.4,
            pPos.z + Math.cos(orbitAng) * 11.4,
          );
          _vecB.set(pPos.x, pPos.y + 1.25, pPos.z);
          targetFov = 52;
          this.cinemaLabel = 'CINEMATIC • VEHICLE ORBIT [F8]';
        } else if (shot === 2) {
          // Dramatic Front-Quarter Chase looking back at grille & skyline
          const frontAng = baseYaw + 0.34 + Math.sin(tNow * 0.5) * 0.14;
          _camPos.set(pPos.x + Math.sin(frontAng) * 9.0, pPos.y + 1.65, pPos.z + Math.cos(frontAng) * 9.0);
          _vecB.set(pPos.x, pPos.y + 1.1, pPos.z);
          targetFov = 56;
          this.cinemaLabel = 'CINEMATIC • FRONT SWEEP [F8]';
        } else {
          // Aerial Chopper Tracking Shot
          const aerialAng = baseYaw + Math.PI * 0.72 + Math.sin(tNow * 0.3) * 0.25;
          _camPos.set(pPos.x + Math.sin(aerialAng) * 18.5, pPos.y + 14.5, pPos.z + Math.cos(aerialAng) * 18.5);
          _vecB.set(pPos.x + Math.sin(baseYaw) * 3.0, pPos.y + 1.0, pPos.z + Math.cos(baseYaw) * 3.0);
          targetFov = 50;
          this.cinemaLabel = 'CINEMATIC • BIRDSEYE AERIAL [F8]';
        }
        cam.position.lerp(_camPos, 1 - Math.exp(-5.0 * dt));
        cam.lookAt(_vecB);
      }
    } else if (this.cameraMode === 'fps' && !this.playerCar && !this.playerHeli) {
      this.cinemaLabel = '';
      const fpYaw = this.camOnFootYaw;
      this.playerFootYaw = fpYaw;
      const moveSpeed = Math.hypot(
        (this.keys['w'] || this.keys['arrowup'] ? 1 : 0) - (this.keys['s'] || this.keys['arrowdown'] ? 1 : 0),
        (this.keys['a'] || this.keys['arrowleft'] ? 1 : 0) - (this.keys['d'] || this.keys['arrowright'] ? 1 : 0),
      );
      if (moveSpeed > 0.1 && this.mode === 'playing') {
        this.fpBobPhase += dt * (this.keys['shift'] ? 12.5 : 8.5);
      }
      const bobY = moveSpeed > 0.1 ? Math.sin(this.fpBobPhase) * 0.045 : Math.sin(performance.now() * 0.002) * 0.008;
      const bobX = moveSpeed > 0.1 ? Math.cos(this.fpBobPhase * 0.5) * 0.025 : 0;

      _camPos.set(pPos.x, pPos.y + 1.66 + bobY, pPos.z);
      if (this.cameraShake > 0.005) {
        _camPos.x += (Math.random() - 0.5) * this.cameraShake * 0.45;
        _camPos.y += (Math.random() - 0.5) * this.cameraShake * 0.45;
        this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
      }
      cam.position.copy(_camPos);
      const lookPitch = this.fpPitch + this.fpRecoil * 0.055 + this.recoilPitch;
      const lookYaw = fpYaw + this.recoilYaw;
      const cosP = Math.cos(lookPitch);
      _camTarget.set(
        _camPos.x + Math.sin(lookYaw) * cosP * 20,
        _camPos.y + Math.sin(lookPitch) * 20,
        _camPos.z + Math.cos(lookYaw) * cosP * 20,
      );
      cam.lookAt(_camTarget);
      targetFov = this.aimHeld ? 48 : 68;

      // Sync first-person weapon viewmodel rig to camera transform
      this.playerFoot.group.visible = false;
      if (this.fpWeaponRig) {
        const showFpWeap = this.mode === 'playing' && this.currentWeapon !== 'unarmed';
        this.fpWeaponRig.visible = showFpWeap;
        if (showFpWeap) {
          for (const [wid, mesh] of Object.entries(this.fpWeaponMeshes)) {
            if (mesh) mesh.visible = wid === this.currentWeapon;
          }
          const adsPull = this.aimHeld ? 1 : 0;
          const reloadTilt = this.reloading ? Math.sin(this.reloadTimer * 7) * 0.12 - 0.42 : 0;
          const baseRight = this.currentWeapon === 'rpg' ? 0.25 : 0.22;
          const baseDown = this.currentWeapon === 'rpg' ? -0.22 : -0.2;
          const baseFwd = this.currentWeapon === 'rpg' ? 0.5 : 0.46;
          this.fpWeaponRig.position.copy(cam.position);
          this.fpWeaponRig.quaternion.copy(cam.quaternion);
          this.fpWeaponRig.translateX(THREE.MathUtils.lerp(baseRight + bobX * 0.45, 0.05, adsPull));
          this.fpWeaponRig.translateY(THREE.MathUtils.lerp(baseDown + bobY * 0.5, -0.11, adsPull) + reloadTilt * 0.15);
          this.fpWeaponRig.translateZ(-baseFwd + this.fpRecoil * 0.09);
          // Turn weapon meshes away from camera (+Z in model space -> -Z camera forward)
          this.fpWeaponRig.rotateY(Math.PI);
          this.fpWeaponRig.rotateX(-(this.fpRecoil * 0.22 + reloadTilt * 0.8));
          if (this.meleeSwingTimer > 0 && WEAPON_PRESETS[this.currentWeapon].kind === 'melee') {
            this.fpWeaponRig.rotateY(Math.sin((this.meleeSwingTimer / 0.26) * Math.PI) * 1.1);
          }
        }
      }
    } else if ((this.cameraMode === 'hood' || this.cameraMode === 'cockpit') && this.playerCar) {
      if (this.fpWeaponRig) this.fpWeaponRig.visible = false;
      this.cinemaLabel = '';
      if (this.cameraMode === 'cockpit') {
        const driverSide = -0.34;
        const cosY = Math.cos(baseYaw);
        const sinY = Math.sin(baseYaw);
        const vib = Math.sin(performance.now() * 0.025) * speedRatio * 0.012;
        _camPos.set(
          pPos.x + sinY * 0.14 + cosY * driverSide,
          pPos.y + 1.32 + vib,
          pPos.z + cosY * 0.14 - sinY * driverSide,
        );
        _camTarget.set(
          pPos.x + sinY * 22 + cosY * driverSide * 0.5,
          pPos.y + 1.18 + this.playerCar.pitch * 4,
          pPos.z + cosY * 22 - sinY * driverSide * 0.5,
        );
        targetFov = 66 + speedRatio * 10 + this.smoothedNitro * 5.5;
        targetRoll = -this.playerCar.steerAngle * speedRatio * 0.06;
      } else {
        _camPos.set(
          pPos.x + Math.sin(baseYaw) * 0.55,
          pPos.y + 1.48,
          pPos.z + Math.cos(baseYaw) * 0.55,
        );
        _camTarget.set(
          pPos.x + Math.sin(baseYaw) * 18,
          pPos.y + 1.15,
          pPos.z + Math.cos(baseYaw) * 18,
        );
      }
      cam.position.copy(_camPos);
      cam.lookAt(_camTarget);
    } else if (this.cameraMode === 'top') {
      this.cinemaLabel = '';
      _camPos.set(pPos.x, 38 + speedRatio * 12, pPos.z - 12);
      _camTarget.set(pPos.x, 0, pPos.z);
      cam.position.lerp(_camPos, 1 - Math.exp(-8 * dt));
      cam.lookAt(_camTarget);
    } else {
      if (this.fpWeaponRig) this.fpWeaponRig.visible = false;
      if (!this.playerCar && !this.playerHeli) {
        this.playerFoot.group.visible = true;
      }
      this.cinemaLabel = '';
      if (!this.camTrackInit) {
        this.camTrackYaw = baseYaw;
        this.camTrackInit = true;
      }

      // Velocity-vector tracking: camera swings smoothly outside the turn during drifts & high-speed sweeps
      let desiredTrackYaw = baseYaw;
      const car = this.playerCar;
      const boostKick = car && (car.driftBoostTimer ?? 0) > 0 ? 1 : 0;
      if (car) {
        const velMag = Math.hypot(car.vx, car.vz);
        if (velMag > 4.2 && car.speed > 1.5) {
          const velYaw = Math.atan2(car.vx, car.vz);
          let yawDiff = velYaw - baseYaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          const slipWeight = car.drifting
            ? THREE.MathUtils.clamp(0.32 + Math.abs(car.slipAngle ?? 0) * 0.45, 0.32, 0.62)
            : 0.22;
          desiredTrackYaw = baseYaw + yawDiff * slipWeight;
        }
        let dTrack = desiredTrackYaw - this.camTrackYaw;
        while (dTrack > Math.PI) dTrack -= Math.PI * 2;
        while (dTrack < -Math.PI) dTrack += Math.PI * 2;
        const trackRate = car.drifting ? 6.2 : 8.8;
        this.camTrackYaw += dTrack * (1 - Math.exp(-trackRate * dt));
      } else {
        this.camTrackYaw = baseYaw;
      }

      const activeYaw = car ? this.camTrackYaw + this.camOrbitYaw : this.camOnFootYaw;
      const onFootAds = !car && (this.aimHeld || (this.lockOnManual && this.hasLockedTarget)) && this.mode === 'playing';
      const brakingNow = car && (this.keys['s'] || this.keys['arrowdown'] || (this.padState?.lt ?? 0) > 0.25) && car.speed > 3 ? 1 : 0;
      const baseDist =
        this.cameraMode === 'far'
          ? 14.0 + speedRatio * 3.8 + this.smoothedNitro * 1.4
          : car
            ? 9.1 + speedRatio * 2.9 + this.smoothedNitro * 1.25 + boostKick * 0.9 - brakingNow * 0.65
            : onFootAds
              ? 3.15
              : 6.2;
      const dist = baseDist * this.camZoomScale;
      const baseHeight =
        (this.cameraMode === 'far' ? 5.9 : car ? 3.55 + speedRatio * 0.52 - boostKick * 0.15 : onFootAds ? 1.88 : 2.8) *
        Math.sqrt(this.camZoomScale);

      const driftSwing = car ? THREE.MathUtils.clamp(-(car.slipAngle ?? 0) * 1.45 - car.steerAngle * speedRatio * 0.85, -1.65, 1.65) : 0;
      const camYaw = activeYaw + driftSwing * 0.11;
      const adsShoulderOff = onFootAds ? 0.72 : 0;

      // Full spherical 360° yaw + vertical pitch orbit offset (never auto-snaps on foot!)
      const pitchDelta = this.camOrbitPitch - 0.24;
      const horizScale = Math.max(0.45, Math.cos(pitchDelta * 0.88));
      const vertDist = Math.sin(pitchDelta) * dist;
      const camY = Math.max(0.75, pPos.y + baseHeight + vertDist);

      _camPos.set(
        pPos.x - Math.sin(camYaw) * dist * horizScale - Math.cos(camYaw) * adsShoulderOff,
        camY,
        pPos.z - Math.cos(camYaw) * dist * horizScale + Math.sin(camYaw) * adsShoulderOff,
      );

      // Pre-filter colliders within ±26m box once per frame instead of scanning the whole 44x44 city 4x per frame
      this.nearbyColliders.length = 0;
      const allCols = this.city.colliders;
      const range = 26;
      const minPx = pPos.x - range;
      const maxPx = pPos.x + range;
      const minPz = pPos.z - range;
      const maxPz = pPos.z + range;
      for (let bi = 0; bi < allCols.length; bi++) {
        const b = allCols[bi];
        if (b.maxX >= minPx && b.minX <= maxPx && b.maxZ >= minPz && b.minZ <= maxPz) {
          this.nearbyColliders.push(b);
        }
      }

      // 4-step building anti-clipping pull-in using pre-filtered nearby colliders
      let safeFraction = 1.0;
      const nearCols = this.nearbyColliders;
      for (let step = 1; step <= 4; step++) {
        const f = step / 4;
        const sx = THREE.MathUtils.lerp(pPos.x, _camPos.x, f);
        const sz = THREE.MathUtils.lerp(pPos.z, _camPos.z, f);
        let blocked = false;
        for (let bi = 0; bi < nearCols.length; bi++) {
          const b = nearCols[bi];
          if (sx >= b.minX - 0.55 && sx <= b.maxX + 0.55 && sz >= b.minZ - 0.55 && sz <= b.maxZ + 0.55) {
            blocked = true;
            break;
          }
        }
        if (blocked) {
          safeFraction = Math.max(0.32, (step - 0.75) / 4);
          break;
        }
      }
      if (safeFraction < 1.0) {
        _camPos.x = THREE.MathUtils.lerp(pPos.x, _camPos.x, safeFraction);
        _camPos.z = THREE.MathUtils.lerp(pPos.z, _camPos.z, safeFraction);
        _camPos.y += (1 - safeFraction) * 1.4;
      }

      _vecA.copy(_camPos);
      if (this.cameraShake > 0.005) {
        _vecA.x += (Math.random() - 0.5) * this.cameraShake;
        _vecA.y += (Math.random() - 0.5) * this.cameraShake * 0.6;
        this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
      }
      const followStiffness = this.isDraggingCam || this.pointerLocked
        ? 26.0
        : car
          ? THREE.MathUtils.lerp(18.0, 22.0, speedRatio)
          : onFootAds
            ? 24.0
            : 21.5;
      cam.position.lerp(_vecA, 1 - Math.exp(-followStiffness * dt));

      const lookAhead = car ? 3.2 + speedRatio * 2.4 : onFootAds ? 10.0 : 2.4;
      const aimYawWithRecoil = activeYaw + this.recoilYaw;
      if (onFootAds && this.hasLockedTarget) {
        _vecB.copy(this.lockedTargetPos);
        _vecB.y += this.recoilPitch * 4.5;
      } else {
        _vecB.set(
          pPos.x + Math.sin(aimYawWithRecoil) * lookAhead - Math.cos(aimYawWithRecoil) * (driftSwing * 0.42 + adsShoulderOff * 0.35),
          pPos.y + (car ? 1.34 : 1.48) - Math.sin(pitchDelta) * (car ? 1.15 : 1.6) + this.recoilPitch * lookAhead * 0.65,
          pPos.z + Math.cos(aimYawWithRecoil) * lookAhead + Math.sin(aimYawWithRecoil) * (driftSwing * 0.42 + adsShoulderOff * 0.35),
        );
      }
      if (!this.camLookInit) {
        this.camLookSmoothed.copy(_vecB);
        this.camLookInit = true;
      } else {
        this.camLookSmoothed.lerp(_vecB, 1 - Math.exp(-(this.isDraggingCam || this.pointerLocked ? 22.0 : 14.5) * dt));
      }
      cam.lookAt(this.camLookSmoothed);

      if (car) {
        targetRoll = THREE.MathUtils.clamp(-(car.slipAngle ?? 0) * 0.048 - car.steerAngle * speedRatio * 0.042, -0.085, 0.085);
        targetFov = 58 + speedRatio * 13 + this.smoothedNitro * 6.5 + boostKick * 3.5;
      } else if (onFootAds) {
        targetFov = 46;
      }
    }

    // Exponentially damp gunplay recoil springs back to neutral without drifting base aim
    this.recoilPitch *= Math.exp(-12.5 * dt);
    this.recoilYaw *= Math.exp(-14.0 * dt);
    this.fovKick *= Math.exp(-13.5 * dt);
    if (Math.abs(this.recoilPitch) < 0.0005) this.recoilPitch = 0;
    if (Math.abs(this.recoilYaw) < 0.0005) this.recoilYaw = 0;
    if (Math.abs(this.fovKick) < 0.01) this.fovKick = 0;
    targetFov += this.fovKick;

    // Apply subtle cinematic Dutch-angle roll banking
    this.cinemaRoll = THREE.MathUtils.damp(this.cinemaRoll, targetRoll, 5.5, dt);
    if (Math.abs(this.cinemaRoll) > 0.001) {
      cam.rotateZ(this.cinemaRoll);
    }

    // Dynamic speed + nitro + cinematic + ADS + recoil FOV kick
    if (Math.abs(cam.fov - targetFov) > 0.08) {
      cam.fov = THREE.MathUtils.damp(cam.fov, targetFov, this.aimHeld ? 12 : 7, dt);
      cam.updateProjectionMatrix();
    }
  }

  private updateCombatTargeting() {
    const cam = xb.core?.camera;
    if (this.mode !== 'playing' || !cam || this.playerHeli) {
      this.hasLockedTarget = false;
      this.combatTargetHud = null;
      return;
    }

    const pPos = this.getPlayerPos();
    const cfg = WEAPON_PRESETS[this.currentWeapon];
    const maxScanRange = Math.max(48, cfg.range * (this.ammuNation ? this.ammuNation.getRangeMultiplier() : 1.0));
    const camFwd = _vecA;
    cam.getWorldDirection(camFwd);

    let bestScore = Infinity;
    let bestPos: THREE.Vector3 | null = null;
    let bestInfo: HudSnapshot['combatTarget'] = null;

    const consider = (
      wx: number,
      wy: number,
      wz: number,
      hpRatio: number,
      label: string,
      kind: 'gang' | 'swat' | 'police' | 'target',
      priorityBias: number,
    ) => {
      const dx = wx - pPos.x;
      const dz = wz - pPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.8 || dist > maxScanRange) return;

      const proj = _vecB.set(wx, wy, wz);
      const toC = proj.clone().sub(cam.position);
      const forwardDot = toC.clone().normalize().dot(camFwd);
      if (forwardDot < 0.72) return;

      proj.project(cam);
      if (proj.z > 1) return;
      const sx = (proj.x * 0.5 + 0.5) * 100;
      const sy = (-proj.y * 0.5 + 0.5) * 100;
      if (sx < 8 || sx > 92 || sy < 8 || sy > 92) return;

      const screenErr = Math.hypot(proj.x, proj.y);
      const score = screenErr * 38 + dist * 0.32 + priorityBias;
      if (score < bestScore) {
        bestScore = score;
        bestPos = new THREE.Vector3(wx, wy, wz);
        bestInfo = {
          screenX: sx,
          screenY: sy,
          locked: this.aimHeld || this.lockOnManual,
          label,
          hpRatio: THREE.MathUtils.clamp(hpRatio, 0, 1),
          dist: Math.round(dist),
          inRange: dist <= cfg.range * (this.ammuNation ? this.ammuNation.getRangeMultiplier() : 1.0),
          kind,
        };
      }
    };

    for (const gt of this.gangs.getCombatTargets()) {
      consider(gt.pos.x, gt.pos.y + 1.18, gt.pos.z, gt.hp / Math.max(1, gt.maxHp), gt.label, 'gang', 0);
    }
    for (const st of this.bankHeist.getCombatTargets()) {
      consider(st.pos.x, st.pos.y + 1.18, st.pos.z, st.hp / Math.max(1, st.maxHp), st.label, 'swat', 0);
    }
    for (const at of this.airSupport.getCombatTargets()) {
      consider(at.pos.x, at.pos.y + 1.18, at.pos.z, at.hp / Math.max(1, at.maxHp), at.label, 'swat', -4);
    }
    for (const sg of this.storyGuards) {
      if (!sg.alive) continue;
      consider(
        sg.pos.x,
        sg.pos.y + 1.18,
        sg.pos.z,
        sg.hp / Math.max(1, sg.maxHp),
        sg.label || 'OCHRONA MAFII',
        'gang',
        sg.isHvt ? -8 : 0,
      );
    }
    for (const t of this.targets) {
      if (!t.active) continue;
      consider(t.pos.x, t.pos.y + 1.5, t.pos.z, t.health / Math.max(1, t.maxHealth), 'STRZELNICA', 'target', 4);
    }
    if (this.wantedLevel > 0) {
      for (const v of this.vehicles) {
        if (!v.isPolice || v.isPlayer) continue;
        consider(v.pos.x, v.pos.y + 1.0, v.pos.z, v.health / Math.max(1, v.maxHealth), 'LSPD CRUISER', 'police', 6);
      }
    }

    if (bestPos && bestInfo) {
      this.hasLockedTarget = true;
      this.lockedTargetPos.copy(bestPos);
      this.combatTargetHud = bestInfo;
    } else {
      this.hasLockedTarget = false;
      this.combatTargetHud = null;
    }
  }

  private buildReplayContext(): ReplayContext | null {
    const cam = xb.core?.camera;
    if (!(cam instanceof THREE.PerspectiveCamera)) return null;
    const pPos = this.getPlayerPos();
    const car = this.playerCar;
    const heli = this.playerHeli;
    const yaw = heli ? heli.yaw : car ? car.yaw : this.playerFootYaw;
    const pitch = heli ? heli.bodyPivot.rotation.x : car ? car.mesh.rotation.x : this.playerFoot.group.rotation.x;
    const roll = heli ? heli.bodyPivot.rotation.z : car ? car.mesh.rotation.z : this.playerFoot.group.rotation.z;
    const spd = heli ? Math.hypot(heli.vel.x, heli.vel.z) : car ? car.speed : 0;
    const renderer = xb.core?.renderer;
    const canvas = renderer instanceof THREE.WebGLRenderer ? renderer.domElement : null;
    return {
      playerPos: pPos,
      playerYaw: yaw,
      playerPitch: pitch,
      playerRoll: roll,
      playerSpeed: spd,
      inCar: !!car || !!heli,
      drifting: !!car?.drifting,
      airborne: !!car?.airborne || !!heli,
      nitro: this.smoothedNitro > 0.15,
      steerAngle: car?.steerAngle ?? 0,
      shootoutActive: this.shootoutTimer > 0,
      wantedLevel: this.wantedLevel,
      vehicles: this.vehicles,
      playerCar: car,
      playerFootMesh: this.playerFoot.group,
      camera: cam,
      rendererCanvas: canvas,
    };
  }

  private ensureReplayDirector(): ReplayDirector {
    if (!this.replay) {
      this.replay = new ReplayDirector(() => {
        const ctx = this.buildReplayContext();
        if (ctx) this.replay?.restoreLiveState(ctx);
        this.hud?.setDirectorHidden(false);
      });
    }
    return this.replay;
  }

  private toggleReplayMode() {
    if (this.mode !== 'playing') return;
    const rCtx = this.buildReplayContext();
    if (!rCtx) return;
    const dir = this.ensureReplayDirector();
    if (dir.isReplayActive()) {
      dir.restoreLiveState(rCtx);
      dir.exit();
      this.hud?.setDirectorHidden(false);
      return;
    }
    if (document.pointerLockElement) document.exitPointerLock?.();
    if (!dir.openReplay(rCtx)) {
      this.showBanner('NAGRAJ KILKA SEKUND AKCJI PRZED ODTWORZENIEM POWTÓRKI', '#ffca3a', 1.8);
      return;
    }
    this.hud?.setDirectorHidden(true);
  }

  private toggleDroneMode() {
    if (this.mode !== 'playing') return;
    const rCtx = this.buildReplayContext();
    if (!rCtx) return;
    const dir = this.ensureReplayDirector();
    if (dir.isDroneLiveActive()) {
      dir.restoreLiveState(rCtx);
      dir.exit();
      this.hud?.setDirectorHidden(false);
      return;
    }
    if (document.pointerLockElement) document.exitPointerLock?.();
    dir.toggleLiveDrone(rCtx);
    this.hud?.setDirectorHidden(true);
  }

  private onWindowBlurBound = () => {
    for (const k of Object.keys(this.keys)) this.keys[k] = false;
    this.mouseHeld = false;
    this.mouseAimHeld = false;
    this.padAimHeld = false;
    this.aimHeld = false;
  };

  dispose() {
    window.removeEventListener('keydown', this.onKeyDownBound, true);
    window.removeEventListener('keyup', this.onKeyUpBound, true);
    window.removeEventListener('blur', this.onWindowBlurBound);
    document.removeEventListener('visibilitychange', this.onWindowBlurBound);
    window.removeEventListener('contextmenu', this.onContextMenuBound);
    window.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('wheel', this.onWheelBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.driftParticles?.dispose();
    this.mp?.dispose();
    this.replay?.dispose();
    this.hud?.dispose();
    this.env?.dispose();
    this.missions?.dispose();
    this.stunts?.dispose();
    this.roadblocks?.dispose();
    this.helicopters?.dispose();
    this.airSupport?.dispose();
    this.gangs?.dispose();
    this.clearAerialPursuit();
    this.heliports?.dispose();
    this.bankHeist?.dispose();
    this.cockpit?.dispose();
    this.properties?.dispose();
    this.lastDrivenCar = null;
    this.radio.dispose();
    this.scanner.dispose();
    this.ammuNation?.dispose();
    this.laserBeam?.geometry.dispose();
    (this.laserBeam?.material as THREE.Material | undefined)?.dispose();
    this.laserDot?.geometry.dispose();
    (this.laserDot?.material as THREE.Material | undefined)?.dispose();
    this.meleeSlashArc?.geometry.dispose();
    (this.meleeSlashArc?.material as THREE.Material | undefined)?.dispose();
    for (const sc of this.shellCasings) {
      sc.mesh.geometry.dispose();
      (sc.mesh.material as THREE.Material).dispose();
    }
    this.shellCasings = [];
    for (const gr of this.thrownGrenades) {
      this.remove(gr.mesh);
      gr.mesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry?.dispose();
          const mat = (child as THREE.Mesh).material;
          if (mat instanceof THREE.Material) mat.dispose();
        }
      });
    }
    this.thrownGrenades = [];
    for (const rk of this.rockets) {
      this.remove(rk.mesh);
      rk.mesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry?.dispose();
          const mat = (child as THREE.Mesh).material;
          if (mat instanceof THREE.Material) mat.dispose();
        }
      });
    }
    this.rockets = [];
    for (const sw of this.shockwaves) {
      this.remove(sw.mesh);
      this.remove(sw.ring);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
      sw.ring.geometry.dispose();
      (sw.ring.material as THREE.Material).dispose();
    }
    this.shockwaves = [];
    if (this.fpWeaponRig) {
      this.fpWeaponRig.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry?.dispose();
          const mat = (child as THREE.Mesh).material;
          if (mat instanceof THREE.Material) mat.dispose();
        }
      });
      this.remove(this.fpWeaponRig);
    }
    if (this.driveByRig) {
      this.driveByRig.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry?.dispose();
          const mat = (child as THREE.Mesh).material;
          if (mat instanceof THREE.Material) mat.dispose();
        }
      });
      this.remove(this.driveByRig);
    }
    if (this.envMaps) {
      this.envMaps.day.dispose();
      this.envMaps.sunset.dispose();
      this.envMaps.night.dispose();
      this.envMaps = null;
    }
    this.clearRaceRivals();
    this.cleanupStoryEntities(false);
    for (const s of this.wreckageShards) {
      this.remove(s.mesh);
    }
    this.wreckageShards = [];
    this._wreckageGeo.dispose();
    this._wreckageMat.dispose();
    this.clearWorldEventBeacon();
    this._eventBeaconGeo?.dispose();
    this._eventBeaconMat?.dispose();
    this._eventBeaconGeo = null;
    this._eventBeaconMat = null;
    this.traffic?.dispose();
    this.transit?.dispose();
    this.volumetrics?.dispose();
    this.audio.dispose();
    this.textures?.dispose();
  }
}
