import * as THREE from 'three';
import { CELL_STRIDE, ROAD_CENTERS } from './city';
import { isTwoWheelerKind, type PedestrianEntity, type VehicleEntity } from './types';

export type TrafficSignalColor = 'green' | 'amber' | 'red';
export type TrafficHornPattern = 'tap' | 'short' | 'double' | 'long';

export interface TrafficSignalState {
  ns: TrafficSignalColor;
  ew: TrafficSignalColor;
  cycleTime: number;
}

export interface TrafficTramCollider {
  x: number;
  z: number;
  halfL: number;
}

export interface TrafficSirenSource {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  isPlayer: boolean;
}

export interface TrafficUpdateContext {
  dt: number;
  isPlaying: boolean;
  wantedLevel: number;
  playerSirenActive: boolean;
  sirenSources: TrafficSirenSource[];
  nsSignal: TrafficSignalColor;
  ewSignal: TrafficSignalColor;
  playerPos: THREE.Vector3;
  playerYaw: number;
  playerCar: VehicleEntity | null;
  playerOnFoot: boolean;
  vehicles: VehicleEntity[];
  pedestrians: PedestrianEntity[];
  activePedIndices: number[];
  busStops: Array<{ x: number; z: number }>;
  trams: TrafficTramCollider[] | null;
  remotePlayers: Array<{ x: number; z: number; inVehicle: boolean }>;
  resolveVehicleBuildingCollision: (
    x: number,
    z: number,
    yaw: number,
    halfW: number,
    halfL: number,
  ) => { x: number; z: number; hit: boolean; nx: number; nz: number };
  playTrafficHorn: (kind: string, pattern: TrafficHornPattern, dist: number, pan: number) => void;
  onCivilianHornTriggered?: (x: number, z: number) => void;
}

/**
 * Computes synchronized 18.8s N-S / E-W traffic light cycle with realistic 1.0s all-red clearance phases:
 *  0.0..7.0s  -> NS green, EW red
 *  7.0..8.4s  -> NS amber, EW red
 *  8.4..9.4s  -> ALL RED (intersection clearance buffer)
 *  9.4..16.4s -> NS red,   EW green
 *  16.4..17.8s-> NS red,   EW amber
 *  17.8..18.8s-> ALL RED (intersection clearance buffer)
 */
export function computeTrafficCycle(cycleTime: number): TrafficSignalState {
  const t = ((cycleTime % 18.8) + 18.8) % 18.8;
  let ns: TrafficSignalColor = 'red';
  let ew: TrafficSignalColor = 'red';
  if (t < 7.0) ns = 'green';
  else if (t < 8.4) ns = 'amber';
  else if (t < 9.4) {
    ns = 'red';
    ew = 'red';
  } else if (t < 16.4) ew = 'green';
  else if (t < 17.8) ew = 'amber';
  return { ns, ew, cycleTime: t };
}

function getNextRoadCenter(along: number, dir: 1 | -1): number {
  const raw =
    dir === 1
      ? Math.ceil((along + 0.05) / CELL_STRIDE) * CELL_STRIDE
      : Math.floor((along - 0.05) / CELL_STRIDE) * CELL_STRIDE;
  return THREE.MathUtils.clamp(raw, -1560, 1560);
}

function getNearestRoadCenter(coord: number): number {
  const raw = Math.round(coord / CELL_STRIDE) * CELL_STRIDE;
  return THREE.MathUtils.clamp(raw, -1560, 1560);
}

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/**
 * Right-hand lane center offset for a given road axis & direction.
 * +Z heading sits at -3.4m X (right side), -Z heading sits at +3.4m X.
 * +X heading sits at +3.4m Z (right side), -X heading sits at -3.4m Z.
 */
export function getRightHandLaneOffset(axis: 'x' | 'z', dir: 1 | -1): number {
  return axis === 'z' ? (dir === 1 ? -3.4 : 3.4) : (dir === 1 ? 3.4 : -3.4);
}

/**
 * Compute new (axis, dir) when turning left (+1) or right (-1) from current (axis, dir).
 * In Three.js XZ (+Y up, yaw=0 -> +Z):
 *  - From (+Z): left -> +X, right -> -X
 *  - From (-Z): left -> -X, right -> +X
 *  - From (+X): left -> -Z, right -> +Z
 *  - From (-X): left -> +Z, right -> -Z
 */
function getTurnResult(
  axis: 'x' | 'z',
  dir: 1 | -1,
  turn: -1 | 1,
): { nextAxis: 'x' | 'z'; nextDir: 1 | -1 } {
  if (axis === 'z') {
    const nextDir: 1 | -1 = (dir * turn) > 0 ? 1 : -1;
    return { nextAxis: 'x', nextDir };
  }
  const nextDir: 1 | -1 = (dir * turn) > 0 ? -1 : 1;
  return { nextAxis: 'z', nextDir };
}

interface HornWaveInstance {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  baseY: number;
}

const MAX_ROAD_COORD = 1090;
const SIGNALIZED_LIMIT = 420;
const STOP_BAR_FROM_CENTER = 9.4; // Right behind painted crosswalk bar (road half-width = 7.0m)

export class CivilianTrafficController {
  public readonly group = new THREE.Group();
  private readonly hornWaves: HornWaveInstance[] = [];
  private readonly hornRingGeo: THREE.RingGeometry;
  private globalHornGate = 0;
  private blinkClock = 0;

  constructor() {
    this.group.name = 'CivilianTrafficVfx';
    this.hornRingGeo = new THREE.RingGeometry(0.62, 0.92, 24).rotateX(-Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd15c,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.hornRingGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 16;
      this.group.add(mesh);
      this.hornWaves.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 0.48,
        baseY: 2.1,
      });
    }
  }

  public spawnHornWave(x: number, y: number, z: number, colorHex = 0xffd15c) {
    let slot = this.hornWaves.find((w) => !w.active);
    if (!slot) {
      slot = this.hornWaves.reduce((oldest, cur) => (cur.age > oldest.age ? cur : oldest), this.hornWaves[0]);
    }
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.46;
    slot.baseY = y;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.72;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(0.55);
    slot.mesh.visible = true;
  }

  public updateVfx(dt: number) {
    this.blinkClock += dt;
    if (this.globalHornGate > 0) this.globalHornGate = Math.max(0, this.globalHornGate - dt);
    for (let i = 0; i < this.hornWaves.length; i++) {
      const w = this.hornWaves[i];
      if (!w.active) continue;
      w.age += dt;
      const t = w.age / w.maxAge;
      if (t >= 1) {
        w.active = false;
        w.mesh.visible = false;
        continue;
      }
      const ease = 1 - (1 - t) * (1 - t);
      const scale = 0.55 + ease * 3.15;
      w.mesh.scale.setScalar(scale);
      w.mesh.position.y = w.baseY + ease * 0.75;
      w.mat.opacity = (1 - t) * (1 - t) * 0.74;
    }
  }

  /**
   * Two-way horn interaction: when the player presses [H] in a vehicle, nearby civilian drivers
   * yield slightly to the curb if directly ahead, flash headlights, and some honk back!
   */
  public onPlayerHorn(
    origin: THREE.Vector3,
    playerYaw: number,
    vehicles: VehicleEntity[],
  ) {
    const pfx = Math.sin(playerYaw);
    const pfz = Math.cos(playerYaw);
    let repliesQueued = 0;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.isPlayer || v.isPolice || v.isParked) continue;
      const dx = v.pos.x - origin.x;
      const dz = v.pos.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 34) continue;
      const ahead = dx * pfx + dz * pfz;
      const lat = dx * pfz - dz * pfx;

      // Civilian directly ahead pulls slightly aside if not trapped at a red light
      if (ahead > 1.5 && ahead < 26 && Math.abs(lat) < 5.4 && !v.waitingAtSignal) {
        v.pullOverTimer = Math.max(v.pullOverTimer ?? 0, 1.9);
        v.pullOverSide = lat >= 0 ? 1 : -1;
      }

      // Responsive honk-back based on driver personality (capped to 2 nearby replies so audio stays crisp)
      const personality = v.driverPersonality ?? 'normal';
      const replyChance = personality === 'impatient' ? 0.85 : personality === 'normal' ? 0.45 : 0.18;
      if (
        repliesQueued < 2 &&
        dist < 26 &&
        (v.honkCooldown ?? 0) <= 0.4 &&
        (v.honkReplyTimer ?? 0) <= 0 &&
        Math.random() < replyChance
      ) {
        v.honkReplyTimer = 0.24 + Math.random() * 0.38;
        v.headlightFlashTimer = Math.max(v.headlightFlashTimer ?? 0, 0.36);
        repliesQueued++;
      }
    }
  }

  /** Trigger immediate angry horn when player collides with or scrapes a civilian AI vehicle. */
  public onVehicleBump(
    v: VehicleEntity,
    playerPos: THREE.Vector3,
    playerYaw: number,
    playTrafficHorn: (kind: string, pattern: TrafficHornPattern, dist: number, pan: number) => void,
  ) {
    if (v.isPlayer || v.isPolice || v.isParked) return;
    if ((v.honkCooldown ?? 0) > 0.6) return;
    const dist = Math.hypot(v.pos.x - playerPos.x, v.pos.z - playerPos.z);
    if (dist > 46) return;
    this.fireHorn(v, 'long', dist, playerPos, playerYaw, playTrafficHorn, 0xff6b4a, true);
  }

  /**
   * Gunshot & explosion reaction: nearby cruising civilian cars panic, floor the throttle,
   * execute emergency U-turns/swerves away if driving toward gunfire, ignore red lights,
   * flash headlights/hazards, and lay on spatial panic horns.
   */
  public onGunshot(
    origin: THREE.Vector3,
    vehicles: VehicleEntity[],
    radius: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    playTrafficHorn: (kind: string, pattern: TrafficHornPattern, dist: number, pan: number) => void,
    isSuppressed = false,
  ) {
    const effectiveRadius = isSuppressed ? Math.min(22, radius * 0.48) : Math.max(58, radius);
    let panicHorns = 0;

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.isPlayer || v.isPolice || v.isParked) continue;
      const dx = v.pos.x - origin.x;
      const dz = v.pos.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > effectiveRadius) continue;

      const wasPanicked = (v.panicTimer ?? 0) > 0.5;
      v.panicTimer = Math.max(v.panicTimer ?? 0, 5.8 + Math.random() * 3.2);
      v.panicSpeedMul = Math.max(v.panicSpeedMul ?? 1, 1.72 + Math.random() * 0.38);
      v.panicOriginX = origin.x;
      v.panicOriginZ = origin.z;
      v.waitingAtSignal = false;
      v.greenReactTimer = 0;
      v.sirenYieldTimer = 0;
      v.pullOverTimer = 0;
      v.headlightFlashTimer = Math.max(v.headlightFlashTimer ?? 0, 0.9);

      // Check if driver is currently heading toward the gunfire origin
      const fx = Math.sin(v.yaw);
      const fz = Math.cos(v.yaw);
      const safeDist = Math.max(1, dist);
      const towardShooter = (dx * fx + dz * fz) / safeDist; // < -0.25 means heading toward origin

      if (towardShooter < -0.22 && dist < 44 && (v.panicTurnCooldown ?? 0) <= 0) {
        if (dist < 30) {
          // Screeching emergency U-turn onto opposite lane away from gunfire
          const flippedDir: 1 | -1 = v.laneDir === 1 ? -1 : 1;
          const roadCenter = getNearestRoadCenter(v.laneCoord);
          v.laneDir = flippedDir;
          v.laneCoord = roadCenter + getRightHandLaneOffset(v.laneAxis, flippedDir);
          v.plannedTurn = 0;
          v.plannedTurnKey = '';
          v.lastTurnKey = '';
          v.avoidDir = Math.random() > 0.5 ? 1 : -1;
          v.avoidTimer = 0.85;
          v.panicTurnCooldown = 2.6;
          v.speed = Math.max(v.speed * 0.45, 5.5);
        } else {
          // Further out: swerve and let next intersection steer away from panicOrigin
          v.avoidDir = Math.random() > 0.5 ? 1 : -1;
          v.avoidTimer = Math.max(v.avoidTimer, 0.65);
          v.panicTurnCooldown = 1.4;
          v.plannedTurnKey = '';
        }
      } else if (!wasPanicked && dist < 24) {
        // Sudden lateral startle jolt as driver ducks and floors it
        v.avoidDir = Math.random() > 0.5 ? 1 : -1;
        v.avoidTimer = Math.max(v.avoidTimer, 0.42);
      }

      if (panicHorns < 3 && dist < 44 && !wasPanicked) {
        const listenerDist = Math.hypot(v.pos.x - playerPos.x, v.pos.z - playerPos.z);
        if (listenerDist < 54) {
          this.fireHorn(
            v,
            dist < 22 ? 'long' : 'double',
            listenerDist,
            playerPos,
            playerYaw,
            playTrafficHorn,
            0xff5a36,
            true,
          );
          panicHorns++;
        }
      }
    }
  }

  private fireHorn(
    v: VehicleEntity,
    pattern: TrafficHornPattern,
    dist: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    playTrafficHorn: (kind: string, pattern: TrafficHornPattern, dist: number, pan: number) => void,
    waveColor = 0xffd15c,
    bypassGlobalGate = false,
  ) {
    if ((v.honkCooldown ?? 0) > 0) return;
    if (!bypassGlobalGate && this.globalHornGate > 0) return;
    const dx = v.pos.x - playerPos.x;
    const dz = v.pos.z - playerPos.z;
    // Stereo pan relative to listener's right axis (right of +yaw is (-cos(yaw), sin(yaw))? Let's verify:
    // forward = (sin(yaw), cos(yaw)), right = (-cos(yaw), sin(yaw)) because +X is left at yaw=0!)
    const rightX = -Math.cos(playerYaw);
    const rightZ = Math.sin(playerYaw);
    const pan = dist > 0.5 ? THREE.MathUtils.clamp((dx * rightX + dz * rightZ) / Math.max(6, dist), -0.9, 0.9) : 0;

    playTrafficHorn(v.config.kind, pattern, dist, pan);
    this.spawnHornWave(v.pos.x, isTwoWheelerKind(v.config.kind) ? 1.55 : 2.15, v.pos.z, waveColor);
    v.headlightFlashTimer = Math.max(v.headlightFlashTimer ?? 0, pattern === 'long' ? 0.65 : 0.38);
    const personality = v.driverPersonality ?? 'normal';
    const baseCd = personality === 'impatient' ? 2.1 : personality === 'polite' ? 4.0 : 2.9;
    v.honkCooldown = baseCd + Math.random() * 1.1;
    this.globalHornGate = 0.55;
  }

  /**
   * Updates one civilian (or peaceful patrolling police) AI vehicle with:
   *  - Pre-planned intersection turns + working amber turn-signal blinkers
   *  - Bumper-accurate stopping at red/amber traffic lights + amber dilemma zone
   *  - Single-file queue propagation & staggered green-light human launch reaction
   *  - Cross-traffic conflict yielding at all intersections (signalized & unsignalized)
   *  - Multi-trigger responsive spatial horn honking + headlight flashing
   */
  public updateCivilianVehicle(v: VehicleEntity, ctx: TrafficUpdateContext) {
    const { dt, isPlaying, nsSignal, ewSignal, playerPos, playerYaw, playerCar, vehicles } = ctx;
    if (v.isPolice) v.policeTactic = 'patrol';
    if (!v.driverPersonality) {
      const h = (v.id.charCodeAt(v.id.length - 1) + Math.round(Math.abs(v.laneCoord))) % 10;
      v.driverPersonality = h < 3 ? 'impatient' : h < 8 ? 'normal' : 'polite';
    }

    // Tick per-vehicle timers
    if ((v.honkCooldown ?? 0) > 0) v.honkCooldown = Math.max(0, (v.honkCooldown ?? 0) - dt);
    if ((v.headlightFlashTimer ?? 0) > 0) v.headlightFlashTimer = Math.max(0, (v.headlightFlashTimer ?? 0) - dt);
    if ((v.greenReactTimer ?? 0) > 0) v.greenReactTimer = Math.max(0, (v.greenReactTimer ?? 0) - dt);

    const distFromPlayer = Math.hypot(v.pos.x - playerPos.x, v.pos.z - playerPos.z);

    // Execute queued two-way horn reply when player honked at this driver
    if ((v.honkReplyTimer ?? 0) > 0) {
      v.honkReplyTimer = (v.honkReplyTimer ?? 0) - dt;
      if ((v.honkReplyTimer ?? 0) <= 0 && distFromPlayer < 44) {
        const replyPattern: TrafficHornPattern = v.driverPersonality === 'impatient' ? 'double' : 'tap';
        this.fireHorn(v, replyPattern, distFromPlayer, playerPos, playerYaw, ctx.playTrafficHorn, 0xffe066, true);
      }
    }

    // Ambient proximity streaming: keep lively civilian & patrolling LSPD traffic cruising around player's blocks
    const streamDist = v.isPolice ? 165 : 132;
    if ((v.panicTimer ?? 0) <= 0 && distFromPlayer > streamDist) {
      const nextAxis: 'x' | 'z' = Math.random() > 0.5 ? 'z' : 'x';
      const refCoord = nextAxis === 'z' ? playerPos.x : playerPos.z;
      const roadRadius = v.isPolice ? 135 : 104;
      const nearbyRoads = ROAD_CENTERS.filter((rc) => Math.abs(rc - refCoord) < roadRadius);
      const pickRoad =
        nearbyRoads.length > 0
          ? nearbyRoads[Math.floor(Math.random() * nearbyRoads.length)]
          : ROAD_CENTERS.reduce(
              (best, rc) => (Math.abs(rc - refCoord) < Math.abs(best - refCoord) ? rc : best),
              ROAD_CENTERS[0],
            );
      const nextDir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const laneOff = getRightHandLaneOffset(nextAxis, nextDir);
      const baseAlong = nextAxis === 'z' ? playerPos.z : playerPos.x;
      const spawnSign = Math.random() > 0.5 ? 1 : -1;
      const alongSpawn = THREE.MathUtils.clamp(baseAlong + spawnSign * (56 + Math.random() * 58), -1110, 1110);
      const sx = nextAxis === 'z' ? pickRoad + laneOff : alongSpawn;
      const sz = nextAxis === 'z' ? alongSpawn : pickRoad + laneOff;
      let spotClear = Math.hypot(sx - playerPos.x, sz - playerPos.z) > 54;
      if (spotClear) {
        for (let oi = 0; oi < vehicles.length; oi++) {
          const o = vehicles[oi];
          if (o === v) continue;
          const odx = o.pos.x - sx;
          const odz = o.pos.z - sz;
          if (odx * odx + odz * odz < 9.8 * 9.8) {
            spotClear = false;
            break;
          }
        }
      }
      if (spotClear) {
        v.laneAxis = nextAxis;
        v.laneDir = nextDir;
        v.laneCoord = pickRoad + laneOff;
        v.pos.set(sx, 0, sz);
        v.yaw = nextAxis === 'z' ? (nextDir === 1 ? 0 : Math.PI) : nextDir === 1 ? Math.PI / 2 : -Math.PI / 2;
        v.speed = v.cruiseSpeed * 0.85;
        v.lastTurnKey = '';
        v.plannedTurnKey = '';
        v.plannedTurn = 0;
        v.turnSignal = 0;
        v.waitingAtSignal = false;
        v.blockedWaitTimer = 0;
        v.honkEscalation = 0;
        v.stuckTimer = 0;
        v.avoidTimer = 0;
      }
    }

    const isPanicked = (v.panicTimer ?? 0) > 0;
    if (isPanicked) v.panicTimer = Math.max(0, (v.panicTimer ?? 0) - dt);
    if ((v.panicTurnCooldown ?? 0) > 0) v.panicTurnCooldown = Math.max(0, (v.panicTurnCooldown ?? 0) - dt);
    if ((v.pullOverTimer ?? 0) > 0) v.pullOverTimer = Math.max(0, (v.pullOverTimer ?? 0) - dt);
    if ((v.sirenYieldTimer ?? 0) > 0) v.sirenYieldTimer = Math.max(0, (v.sirenYieldTimer ?? 0) - dt);
    if (v.avoidTimer > 0) v.avoidTimer = Math.max(0, v.avoidTimer - dt);

    const along = v.laneAxis === 'z' ? v.pos.z : v.pos.x;
    const roadCenterPerp = getNearestRoadCenter(v.laneCoord);
    const nextRc = getNextRoadCenter(along, v.laneDir);
    const distCenterToNextRc = (nextRc - along) * v.laneDir;
    const myHalfL = v.config.length * 0.5;
    const myHalfW = v.config.width * 0.5;

    // 1. Pre-plan upcoming intersection turn 26m ahead so amber turn signals blink naturally before turning!
    const planKey = `${v.laneAxis}_${v.laneDir}_${nextRc}`;
    if (distCenterToNextRc > 4.5 && distCenterToNextRc < 28.0 && v.plannedTurnKey !== planKey) {
      v.plannedTurnKey = planKey;
      const mustTurn = Math.abs(nextRc) >= MAX_ROAD_COORD;
      const coastalRoad = ROAD_CENTERS[ROAD_CENTERS.length - 1];
      const onCoastal = v.laneAxis === 'z' && Math.abs(roadCenterPerp - coastalRoad) < 8;
      const perpPos = roadCenterPerp;
      const leftRes = getTurnResult(v.laneAxis, v.laneDir, 1);
      const rightRes = getTurnResult(v.laneAxis, v.laneDir, -1);
      const leftValid = !(
        (perpPos > MAX_ROAD_COORD - 20 && leftRes.nextDir === 1) ||
        (perpPos < -(MAX_ROAD_COORD - 20) && leftRes.nextDir === -1)
      );
      const rightValid = !(
        (perpPos > MAX_ROAD_COORD - 20 && rightRes.nextDir === 1) ||
        (perpPos < -(MAX_ROAD_COORD - 20) && rightRes.nextDir === -1)
      );

      if (isPanicked && v.panicOriginX !== undefined && v.panicOriginZ !== undefined) {
        // When fleeing gunshots, always pick the exit direction that puts maximum distance from panicOrigin
        const interX = v.laneAxis === 'z' ? roadCenterPerp : nextRc;
        const interZ = v.laneAxis === 'z' ? nextRc : roadCenterPerp;
        const scoreCandidate = (ax: 'x' | 'z', dr: 1 | -1) => {
          const sx = interX + (ax === 'x' ? dr * 30 : 0);
          const sz = interZ + (ax === 'z' ? dr * 30 : 0);
          return Math.hypot(sx - v.panicOriginX!, sz - v.panicOriginZ!);
        };
        let bestTurn: -1 | 0 | 1 = mustTurn ? (rightValid ? -1 : 1) : 0;
        let bestScore = mustTurn ? -1 : scoreCandidate(v.laneAxis, v.laneDir);
        if (rightValid) {
          const rs = scoreCandidate(rightRes.nextAxis, rightRes.nextDir);
          if (rs > bestScore) {
            bestScore = rs;
            bestTurn = -1;
          }
        }
        if (leftValid) {
          const ls = scoreCandidate(leftRes.nextAxis, leftRes.nextDir);
          if (ls > bestScore) {
            bestTurn = 1;
          }
        }
        v.plannedTurn = bestTurn;
      } else {
        const turnChance = mustTurn ? 1.0 : onCoastal ? 0.24 : 0.38;
        if (Math.random() < turnChance) {
          if (leftValid && rightValid) {
            v.plannedTurn = Math.random() < 0.56 ? -1 : 1; // slightly favor right turns like real city traffic
          } else if (rightValid) {
            v.plannedTurn = -1;
          } else if (leftValid) {
            v.plannedTurn = 1;
          } else {
            v.plannedTurn = 0;
          }
        } else {
          v.plannedTurn = 0;
        }
      }
    }

    // Activate amber turn indicator when approaching a planned turn or executing a lane overtake
    let approachingTurn = false;
    if (v.plannedTurnKey === planKey && (v.plannedTurn ?? 0) !== 0 && distCenterToNextRc < 25.0) {
      v.turnSignal = v.plannedTurn;
      if (distCenterToNextRc < 15.0) approachingTurn = true;
    } else if (v.avoidTimer > 0) {
      // Signal toward overtake lane
      v.turnSignal = v.laneAxis === 'z' ? (v.avoidDir * v.laneDir > 0 ? 1 : -1) : (v.avoidDir * v.laneDir > 0 ? -1 : 1);
    }

    // Execute smooth turn arc right at the proper intersection pivot:
    // Right turn pivots earlier (3.6m before center) to hug the inner curb; left turn pivots at center (1.8m) to clear oncoming lane!
    const planned = v.plannedTurnKey === planKey ? (v.plannedTurn ?? 0) : 0;
    const turnTriggerDist = planned === -1 ? 3.8 : 1.9;
    const turnKey = `${v.laneAxis}_${nextRc}`;
    if (
      planned !== 0 &&
      Math.abs(distCenterToNextRc) < turnTriggerDist &&
      v.lastTurnKey !== turnKey
    ) {
      // For left turns, verify oncoming traffic isn't barreling straight into us before pivoting across!
      let leftTurnSafe = true;
      if (planned === 1 && !isPanicked && distFromPlayer < 140) {
        const interX = v.laneAxis === 'z' ? roadCenterPerp : nextRc;
        const interZ = v.laneAxis === 'z' ? nextRc : roadCenterPerp;
        for (let oi = 0; oi < vehicles.length; oi++) {
          const o = vehicles[oi];
          if (o === v || o.isParked) continue;
          const odx = o.pos.x - interX;
          const odz = o.pos.z - interZ;
          if (odx * odx + odz * odz > 22 * 22) continue;
          // Check if vehicle is heading opposite to our axis toward the intersection
          const oFwdX = Math.sin(o.yaw);
          const oFwdZ = Math.cos(o.yaw);
          const myAxisX = v.laneAxis === 'x' ? v.laneDir : 0;
          const myAxisZ = v.laneAxis === 'z' ? v.laneDir : 0;
          const oppDot = oFwdX * (-myAxisX) + oFwdZ * (-myAxisZ);
          if (oppDot > 0.72 && Math.abs(o.speed) > 3.2) {
            const towardCenter = (interX - o.pos.x) * oFwdX + (interZ - o.pos.z) * oFwdZ;
            if (towardCenter > 1.5 && towardCenter < 20.0) {
              leftTurnSafe = false;
              break;
            }
          }
        }
      }

      if (leftTurnSafe) {
        const { nextAxis, nextDir } = getTurnResult(v.laneAxis, v.laneDir, planned);
        const nextLaneOff = getRightHandLaneOffset(nextAxis, nextDir);
        v.laneAxis = nextAxis;
        v.laneDir = nextDir;
        v.laneCoord = nextRc + nextLaneOff;
        v.lastTurnKey = `${nextAxis}_${nextRc}`;
        v.plannedTurn = 0;
        v.plannedTurnKey = '';
        approachingTurn = true;
      }
    }

    // Siren reaction & fast-vehicle yielding: pull neatly onto right curb and yield intersections!
    let lanePullOff = 0;
    let closestSirenDist = 999;
    let sirenApproachingFromBehind = false;
    if (isPlaying && !v.isPolice && !isPanicked && ctx.sirenSources.length > 0) {
      for (let si = 0; si < ctx.sirenSources.length; si++) {
        const src = ctx.sirenSources[si];
        const sdx = v.pos.x - src.x;
        const sdz = v.pos.z - src.z;
        const sDist = Math.hypot(sdx, sdz);
        const sfx = Math.sin(src.yaw);
        const sfz = Math.cos(src.yaw);
        const ahead = sdx * sfx + sdz * sfz;
        const lat = Math.abs(sdx * sfz - sdz * sfx);
        const inSirenCorridor = ahead > -8 && ahead < 66 && lat < 15.5;
        if (sDist < 54 || inSirenCorridor) {
          if (sDist < closestSirenDist) closestSirenDist = sDist;
          if (ahead > -2 && ahead < 44 && lat < 6.8) sirenApproachingFromBehind = true;
          const wasYielding = (v.sirenYieldTimer ?? 0) > 0;
          v.sirenYieldTimer = Math.max(v.sirenYieldTimer ?? 0, 2.35);
          // Pull toward THIS vehicle's own right-hand curb so center lanes open up cleanly!
          const rightCurbSign = Math.sign(getRightHandLaneOffset(v.laneAxis, v.laneDir)) || 1;
          v.pullOverSide = rightCurbSign;
          v.pullOverTimer = Math.max(v.pullOverTimer ?? 0, 2.35);
          if (!wasYielding) {
            v.headlightFlashTimer = Math.max(v.headlightFlashTimer ?? 0, 0.45);
            if (src.isPlayer && sDist < 26 && !v.waitingAtSignal) {
              this.fireHorn(v, 'tap', sDist, playerPos, playerYaw, ctx.playTrafficHorn, 0x66d9ff);
            }
          }
        }
      }
    }

    // Also pull aside briefly when a fast/wanted player car (even without sirens) closes in behind
    if (isPlaying && !v.isPolice && !isPanicked && playerCar) {
      const pSpeed = Math.abs(playerCar.speed);
      const pdx = v.pos.x - playerCar.pos.x;
      const pdz = v.pos.z - playerCar.pos.z;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist < 34 && (pSpeed > 13.5 || ctx.wantedLevel >= 1)) {
        const pfx = Math.sin(playerCar.yaw);
        const pfz = Math.cos(playerCar.yaw);
        const ahead = pdx * pfx + pdz * pfz;
        const lat = pdx * pfz - pdz * pfx;
        if (ahead > -2 && ahead < 30 && Math.abs(lat) < 7.2) {
          v.pullOverTimer = Math.max(v.pullOverTimer ?? 0, 1.6);
          v.pullOverSide = Math.sign(getRightHandLaneOffset(v.laneAxis, v.laneDir)) || (lat >= 0 ? 1 : -1);
          if (pDist < 15 && pSpeed > 16.5) {
            this.fireHorn(v, 'short', pDist, playerPos, playerYaw, ctx.playTrafficHorn);
          }
        }
      }
    }

    const yieldingToSiren = !v.isPolice && !isPanicked && (v.sirenYieldTimer ?? 0) > 0;
    if (yieldingToSiren) {
      const rightCurbSign = Math.sign(getRightHandLaneOffset(v.laneAxis, v.laneDir)) || 1;
      lanePullOff = rightCurbSign * 2.45;
      v.turnSignal = -1; // Signal right while pulling over to the curb
    } else if (!v.isPolice && !isPanicked && (v.pullOverTimer ?? 0) > 0) {
      lanePullOff = (v.pullOverSide ?? 1) * 2.05;
    } else if (v.avoidTimer > 0) {
      lanePullOff = v.avoidDir * (isPanicked ? 2.65 : 3.15);
    }

    // Aim onto target lane coordinate with smooth lookahead
    const lookAhead = approachingTurn ? 7.2 : 9.8;
    const aimX = v.laneAxis === 'z' ? v.laneCoord + lanePullOff : v.pos.x + v.laneDir * lookAhead;
    const aimZ = v.laneAxis === 'z' ? v.pos.z + v.laneDir * lookAhead : v.laneCoord + lanePullOff;
    const targetYaw = Math.atan2(aimX - v.pos.x, aimZ - v.pos.z);
    const diff = wrapAngle(targetYaw - v.yaw);
    const maxTurnRate = isPanicked ? 3.85 : approachingTurn ? 2.65 : yieldingToSiren ? 2.5 : 2.25;
    v.yaw += THREE.MathUtils.clamp(diff, -maxTurnRate * dt, maxTurnRate * dt);

    // Auto-cancel turn signal once aligned in new lane and no upcoming planned turn (keep right blinker on while yielding to siren)
    if (!yieldingToSiren && Math.abs(diff) < 0.14 && v.avoidTimer <= 0 && (v.plannedTurn ?? 0) === 0) {
      v.turnSignal = 0;
    }

    const fx = Math.sin(v.yaw);
    const fz = Math.cos(v.yaw);
    let desiredSpeed = isPanicked
      ? Math.min(v.config.maxSpeed, v.cruiseSpeed * (v.panicSpeedMul ?? 1.75))
      : v.cruiseSpeed;

    // Realistic cornering deceleration
    if (!isPanicked && (approachingTurn || Math.abs(diff) > 0.24)) {
      desiredSpeed = Math.min(desiredSpeed, Math.max(5.6, v.cruiseSpeed * 0.54));
    }
    if (yieldingToSiren) {
      // Pull over cleanly and slow down/stop near the right curb so emergency vehicles pass freely
      desiredSpeed = Math.min(
        desiredSpeed,
        closestSirenDist < 24 || sirenApproachingFromBehind ? 0.5 : 2.4,
      );
    } else if ((v.pullOverTimer ?? 0) > 0 && !isPanicked) {
      desiredSpeed = Math.min(desiredSpeed, 5.2);
    }

    // Express city buses pull smoothly into illuminated bus stops
    if (v.config.kind === 'bus' && !isPanicked) {
      for (let bs = 0; bs < ctx.busStops.length; bs++) {
        const st = ctx.busStops[bs];
        const distBs = Math.hypot(st.x - v.pos.x, st.z - v.pos.z);
        if (distBs < 14.5) {
          const bPhase = Math.floor(performance.now() * 0.001 + bs * 3.1) % 9;
          if (bPhase < 3) {
            desiredSpeed = distBs < 9.5 ? 0 : Math.min(desiredSpeed, 4.2);
          }
          break;
        }
      }
    }

    // 2. Bumper-accurate Traffic Signal Stopping + Amber Dilemma Zone + Green Launch Reaction + Siren Right-of-Way
    const curAlong = v.laneAxis === 'z' ? v.pos.z : v.pos.x;
    const curNextRc = getNextRoadCenter(curAlong, v.laneDir);
    const stopBarPos = curNextRc - v.laneDir * STOP_BAR_FROM_CENTER;
    const frontBumperAlong = curAlong + v.laneDir * myHalfL;
    const bumperDistToStop = (stopBarPos - frontBumperAlong) * v.laneDir;
    const axisSig = v.laneAxis === 'z' ? nsSignal : ewSignal;
    const isSignalized = Math.abs(curNextRc) <= SIGNALIZED_LIMIT && Math.abs(roadCenterPerp) <= SIGNALIZED_LIMIT;

    const wasWaitingAtSignal = !!v.waitingAtSignal;
    let waitingAtSignalNow = false;

    if (yieldingToSiren && bumperDistToStop > -0.5 && bumperDistToStop < 16.0) {
      // Yield right-of-way before entering intersection even if our light is green!
      if (bumperDistToStop <= 1.6) {
        desiredSpeed = 0;
        waitingAtSignalNow = true;
      } else {
        desiredSpeed = Math.min(desiredSpeed, Math.sqrt(Math.max(0, 2 * 4.6 * (bumperDistToStop - 1.0))));
      }
    } else if (!isPanicked && isSignalized) {
      if (axisSig === 'red' || axisSig === 'amber') {
        // Amber dilemma zone: if fast and too close to stop cleanly without sliding into the crosswalk, commit through!
        const safeStopDist = (v.speed * v.speed) / (2 * 6.8);
        const commitThroughAmber = axisSig === 'amber' && v.speed > 5.5 && bumperDistToStop < safeStopDist * 0.72 && bumperDistToStop < 7.5;
        if (!commitThroughAmber && bumperDistToStop > -0.45 && bumperDistToStop < 24.0) {
          if (bumperDistToStop <= 1.2) {
            desiredSpeed = 0;
            waitingAtSignalNow = true;
          } else {
            // Smooth quadratic deceleration curve right up to the white stop bar
            const decelTarget = Math.sqrt(Math.max(0, 2 * 4.4 * (bumperDistToStop - 0.85)));
            if (decelTarget < desiredSpeed) desiredSpeed = decelTarget;
            if (bumperDistToStop < 4.5 && v.speed < 2.2) waitingAtSignalNow = true;
          }
        }
      } else if (wasWaitingAtSignal) {
        // Light just turned green! Apply realistic staggered human launch reaction delay
        const baseDelay =
          v.driverPersonality === 'impatient'
            ? 0.12
            : v.driverPersonality === 'polite'
              ? 0.36
              : 0.22;
        v.greenReactTimer = Math.max(v.greenReactTimer ?? 0, baseDelay + Math.random() * 0.16);
      }
    }

    if ((v.greenReactTimer ?? 0) > 0 && !isPanicked) {
      desiredSpeed = 0;
    }

    // 3. Cross-Traffic Conflict Check inside upcoming Intersection Box (prevents T-bones at ALL intersections!)
    const nearForAi = distFromPlayer < 165;
    let crossTrafficConflict = false;
    let crossTrafficIsPlayer = false;
    if (!isPanicked && nearForAi && bumperDistToStop > -1.8 && bumperDistToStop < 11.5) {
      const interX = v.laneAxis === 'z' ? roadCenterPerp : curNextRc;
      const interZ = v.laneAxis === 'z' ? curNextRc : roadCenterPerp;
      for (let oi = 0; oi < vehicles.length; oi++) {
        const other = vehicles[oi];
        if (other === v) continue;
        const ox = other.pos.x - interX;
        const oz = other.pos.z - interZ;
        // Is other vehicle currently inside or entering the intersection box?
        if (Math.abs(ox) > 10.2 || Math.abs(oz) > 10.2) continue;
        const oFx = Math.sin(other.yaw);
        const oFz = Math.cos(other.yaw);
        const parallelDot = Math.abs(oFx * fx + oFz * fz);
        // Perpendicular (cross-street) traffic occupying the box!
        if (parallelDot < 0.58) {
          const otherEnteringOrInside =
            Math.abs(ox) < 7.6 && Math.abs(oz) < 7.6
              ? true
              : (interX - other.pos.x) * oFx + (interZ - other.pos.z) * oFz > 0 && Math.abs(other.speed) > 2.2;
          if (otherEnteringOrInside) {
            crossTrafficConflict = true;
            if (other.isPlayer) crossTrafficIsPlayer = true;
            break;
          }
        }
      }
      if (crossTrafficConflict) {
        const yieldSpd = bumperDistToStop <= 1.5 ? 0 : Math.min(desiredSpeed, (bumperDistToStop / 11.5) * 4.5);
        desiredSpeed = Math.min(desiredSpeed, yieldSpd);
        if (bumperDistToStop <= 2.4) waitingAtSignalNow = true;
        // If our light is green and the player just ran the red light across our bow -> instant angry horn!
        if (crossTrafficIsPlayer && axisSig === 'green' && distFromPlayer < 36 && v.speed > 2.5) {
          this.fireHorn(v, 'long', distFromPlayer, playerPos, playerYaw, ctx.playTrafficHorn, 0xff7b42);
        }
      }
    }

    // 4. Forward Lane Radar: Safe following distance, red-light queue propagation & obstacle detection
    let blockedByStationary = false;
    let blockedByPlayerCar = false;
    let blockedByRedQueue = false;
    let frontCarDist = 999;

    if (nearForAi) {
      for (let oi = 0; oi < vehicles.length; oi++) {
        const other = vehicles[oi];
        if (other === v) continue;
        const odx = other.pos.x - v.pos.x;
        if (odx > 22 || odx < -22) continue;
        const odz = other.pos.z - v.pos.z;
        if (odz > 22 || odz < -22) continue;
        const fwd = odx * fx + odz * fz;
        const minGap = myHalfL + other.config.length * 0.5 + 2.1;
        if (fwd > 0 && fwd < minGap + 14.0) {
          const lat = Math.abs(-odx * fz + odz * fx);
          const latPad = other.isParked ? 0.14 : isPanicked ? 0.35 : 0.65;
          const latBound = myHalfW + other.config.width * 0.5 + latPad;
          if (lat < latBound) {
            if (fwd < frontCarDist) frontCarDist = fwd;
            const gapRatio = THREE.MathUtils.clamp((fwd - minGap) / 14.0, 0, 1);
            const otherFwdSpd = Math.max(0, other.vx * fx + other.vz * fz);
            const safeSpd =
              fwd <= minGap
                ? 0
                : Math.min(desiredSpeed, otherFwdSpd + gapRatio * gapRatio * Math.max(6.0, desiredSpeed));
            if (safeSpd < desiredSpeed) desiredSpeed = safeSpd;

            if (fwd < minGap + 4.8) {
              if (other.waitingAtSignal) {
                // Propagate red-light queue state so trailing cars wait politely in line!
                waitingAtSignalNow = true;
                blockedByRedQueue = true;
              } else if (other.isPlayer && Math.abs(other.speed) < 1.8) {
                blockedByPlayerCar = true;
                blockedByStationary = true;
              } else if (other.isParked || Math.abs(other.speed) < 0.85) {
                blockedByStationary = true;
              }
            }
          }
        }
      }

      // Check multiplayer remote players on road
      for (let ri = 0; ri < ctx.remotePlayers.length; ri++) {
        const rp = ctx.remotePlayers[ri];
        const rdx = rp.x - v.pos.x;
        if (rdx > 16 || rdx < -16) continue;
        const rdz = rp.z - v.pos.z;
        if (rdz > 16 || rdz < -16) continue;
        const fwd = rdx * fx + rdz * fz;
        const minGap = myHalfL + (rp.inVehicle ? 2.6 : 1.3) + 1.8;
        if (fwd > 0 && fwd < minGap + 9.0) {
          const lat = Math.abs(-rdx * fz + rdz * fx);
          if (lat < myHalfW + (rp.inVehicle ? 1.2 : 0.8)) {
            const safeSpd = fwd < minGap ? 0 : Math.max(0, desiredSpeed * ((fwd - minGap) / 9.0));
            if (safeSpd < desiredSpeed) desiredSpeed = safeSpd;
            if (fwd < minGap + 3.2) blockedByStationary = true;
          }
        }
      }

      // Yield cleanly to street trams crossing intersections ahead
      if (ctx.trams) {
        for (let ti = 0; ti < ctx.trams.length; ti++) {
          const tr = ctx.trams[ti];
          const tdx = tr.x - v.pos.x;
          if (tdx > 22 || tdx < -22) continue;
          const tdz = tr.z - v.pos.z;
          if (tdz > 22 || tdz < -22) continue;
          const fwd = tdx * fx + tdz * fz;
          const lat = Math.abs(-tdx * fz + tdz * fx);
          const minTramGap = myHalfL + tr.halfL + 1.8;
          if (fwd > 0 && fwd < minTramGap + 11 && lat < myHalfW + tr.halfL + 0.9) {
            const gapSpeed = fwd < minTramGap ? 0 : Math.max(0, desiredSpeed * ((fwd - minTramGap) / 11));
            if (gapSpeed < desiredSpeed) desiredSpeed = gapSpeed;
            if (fwd < minTramGap + 2.5) waitingAtSignalNow = true;
          }
        }
      }
    }

    // 5. Player On-Foot & Pedestrian Yielding + Warning Honk (or panic swerve away from shooter)
    let blockedByFootPlayer = false;
    if (isPanicked && ctx.playerOnFoot && distFromPlayer < 12) {
      const pdx = playerPos.x - v.pos.x;
      const pdz = playerPos.z - v.pos.z;
      const fwd = pdx * fx + pdz * fz;
      if (fwd > 0 && fwd < myHalfL + 9.5) {
        const latSigned = -pdx * fz + pdz * fx;
        if (Math.abs(latSigned) < myHalfW + 2.2 && v.avoidTimer <= 0.1) {
          v.avoidDir = latSigned >= 0 ? -1 : 1;
          v.avoidTimer = 0.55;
        }
      }
    } else if (!isPanicked && ctx.playerOnFoot && distFromPlayer < 16) {
      const pdx = playerPos.x - v.pos.x;
      const pdz = playerPos.z - v.pos.z;
      const fwd = pdx * fx + pdz * fz;
      const minPedGap = myHalfL + 2.2;
      if (fwd > 0 && fwd < minPedGap + 9.0) {
        const lat = Math.abs(-pdx * fz + pdz * fx);
        if (lat < myHalfW + 1.25) {
          desiredSpeed = Math.min(desiredSpeed, fwd < minPedGap + 1.5 ? 0 : 2.6);
          blockedByFootPlayer = true;
          if (fwd < minPedGap + 6.5 && distFromPlayer < 24) {
            this.fireHorn(
              v,
              v.speed > 4.5 ? 'short' : 'tap',
              distFromPlayer,
              playerPos,
              playerYaw,
              ctx.playTrafficHorn,
            );
          }
        }
      }
    }

    if (distFromPlayer < 110) {
      const activeIdx = ctx.activePedIndices;
      for (let api = 0; api < activeIdx.length; api++) {
        const ped = ctx.pedestrians[activeIdx[api]];
        if (ped.knockedDown || ped.aiState === 'dive') continue;
        const pdx = ped.pos.x - v.pos.x;
        if (pdx > 12 || pdx < -12) continue;
        const pdz = ped.pos.z - v.pos.z;
        if (pdz > 12 || pdz < -12) continue;
        const fwd = pdx * fx + pdz * fz;
        const checkRange = ped.aiState === 'jaywalk' || ped.aiState === 'cross' ? 11.2 : 8.2;
        if (fwd > 0 && fwd < checkRange) {
          const lat = Math.abs(-pdx * fz + pdz * fx);
          if (lat < myHalfW + 1.35) {
            desiredSpeed = Math.min(desiredSpeed, isPanicked ? 7.5 : fwd < myHalfL + 2.8 ? 0 : 2.6);
            if (!isPanicked && ped.aiState === 'jaywalk' && fwd < 9.0 && distFromPlayer < 38) {
              this.fireHorn(v, 'short', distFromPlayer, playerPos, playerYaw, ctx.playTrafficHorn);
              ctx.onCivilianHornTriggered?.(v.pos.x, v.pos.z);
            }
          }
        }
      }
    }

    v.waitingAtSignal = waitingAtSignalNow;

    // 6. Responsive Impatient Honking & Smart Overtake when blocked (NOT at a red light!)
    const isBlockedNotAtRed = (blockedByStationary || blockedByFootPlayer) && !waitingAtSignalNow && !blockedByRedQueue;
    if (isBlockedNotAtRed && !isPanicked) {
      v.blockedWaitTimer = (v.blockedWaitTimer ?? 0) + dt;
      v.stuckTimer += dt;

      if (distFromPlayer < 48) {
        const p = v.driverPersonality ?? 'normal';
        // Green-light wake-up or lane-blocked honk escalation!
        const t1 = blockedByPlayerCar && axisSig === 'green'
          ? (p === 'impatient' ? 0.95 : p === 'polite' ? 1.85 : 1.35)
          : (p === 'impatient' ? 1.05 : p === 'polite' ? 2.25 : 1.5);
        const t2 = t1 + (p === 'impatient' ? 1.65 : p === 'polite' ? 2.6 : 2.1);
        const t3 = t2 + (p === 'impatient' ? 2.0 : 2.8);
        const esc = v.honkEscalation ?? 0;

        if (esc === 0 && (v.blockedWaitTimer ?? 0) >= t1) {
          v.honkEscalation = 1;
          const pat: TrafficHornPattern =
            blockedByPlayerCar && axisSig === 'green' ? 'double' : 'tap';
          this.fireHorn(v, pat, distFromPlayer, playerPos, playerYaw, ctx.playTrafficHorn, 0xffd15c);
          ctx.onCivilianHornTriggered?.(v.pos.x, v.pos.z);
        } else if (esc === 1 && (v.blockedWaitTimer ?? 0) >= t2) {
          v.honkEscalation = 2;
          this.fireHorn(v, 'double', distFromPlayer, playerPos, playerYaw, ctx.playTrafficHorn, 0xffae3d);
          ctx.onCivilianHornTriggered?.(v.pos.x, v.pos.z);
        } else if (esc >= 2 && (v.blockedWaitTimer ?? 0) >= t3) {
          v.honkEscalation = 3;
          v.blockedWaitTimer = t2; // repeat angry honk periodically while still blocked
          this.fireHorn(v, 'long', distFromPlayer, playerPos, playerYaw, ctx.playTrafficHorn, 0xff6b4a);
          ctx.onCivilianHornTriggered?.(v.pos.x, v.pos.z);
        }
      }

      // Smart overtake around parked cars or stalled player vehicle when adjacent lane is clear
      if (!blockedByFootPlayer && v.stuckTimer > 1.35 && v.avoidTimer <= 0) {
        const tryDir = (v.laneCoord % CELL_STRIDE) >= 0 ? -1 : 1;
        let sideClear = true;
        const sideVecX = v.laneAxis === 'z' ? tryDir * 3.2 : 0;
        const sideVecZ = v.laneAxis === 'x' ? tryDir * 3.2 : 0;
        for (let oi = 0; oi < vehicles.length; oi++) {
          const other = vehicles[oi];
          if (other === v) continue;
          const ox = other.pos.x - (v.pos.x + sideVecX);
          const oz = other.pos.z - (v.pos.z + sideVecZ);
          if (ox * ox + oz * oz < 5.4 * 5.4) {
            sideClear = false;
            break;
          }
        }
        if (sideClear) {
          v.avoidTimer = 2.8;
          v.avoidDir = tryDir;
          v.stuckTimer = 0;
        }
      }
    } else {
      v.blockedWaitTimer = Math.max(0, (v.blockedWaitTimer ?? 0) - dt * 2.5);
      if ((v.blockedWaitTimer ?? 0) <= 0.05) v.honkEscalation = 0;
      v.stuckTimer = Math.max(0, v.stuckTimer - dt * 2.0);
    }

    // Sudden cut-off emergency brake horn (player swerves directly in front of cruising car!)
    const prevSpd = v.prevAiSpeed ?? v.speed;
    if (
      !isPanicked &&
      !waitingAtSignalNow &&
      prevSpd > 7.8 &&
      desiredSpeed < 2.2 &&
      frontCarDist < 10.5 &&
      distFromPlayer < 36
    ) {
      this.fireHorn(v, 'short', distFromPlayer, playerPos, playerYaw, ctx.playTrafficHorn, 0xff8c42);
    }
    v.prevAiSpeed = v.speed;

    // 7. Smooth Acceleration / Braking Kinematics & Building Collision Safety
    v.braking = desiredSpeed < v.speed - 0.85 || (desiredSpeed < 0.5 && (waitingAtSignalNow || v.speed < 0.8));
    const accelDamp = v.braking ? 5.6 : isPanicked ? 3.8 : 2.15;
    v.speed = THREE.MathUtils.damp(v.speed, desiredSpeed, accelDamp, dt);
    v.vx = Math.sin(v.yaw) * v.speed;
    v.vz = Math.cos(v.yaw) * v.speed;

    const next = ctx.resolveVehicleBuildingCollision(
      v.pos.x + v.vx * dt,
      v.pos.z + v.vz * dt,
      v.yaw,
      myHalfW,
      myHalfL,
    );
    v.pos.x = next.x;
    v.pos.z = next.z;
    if (next.hit) {
      v.laneDir = v.laneDir === 1 ? -1 : 1;
      v.speed *= -0.2;
      v.vx = Math.sin(v.yaw) * v.speed;
      v.vz = Math.cos(v.yaw) * v.speed;
      v.plannedTurn = 0;
      v.plannedTurnKey = '';
      v.turnSignal = 0;
    }

    // Smooth boundary turn-around at metropolis road limits
    if (v.laneAxis === 'z' && Math.abs(v.pos.z) > 1554) {
      v.laneDir = v.pos.z > 0 ? -1 : 1;
      v.pos.z = Math.sign(v.pos.z) * 1552;
      v.lastTurnKey = '';
      v.plannedTurnKey = '';
    } else if (v.laneAxis === 'x' && Math.abs(v.pos.x) > 1554) {
      v.laneDir = v.pos.x > 0 ? -1 : 1;
      v.pos.x = Math.sign(v.pos.x) * 1552;
      v.lastTurnKey = '';
      v.plannedTurnKey = '';
    }

    // 8. Visual Polish: Suspension Brake-Dive Pitch, Steering Roll, Brake Lights, Headlight Flash & Amber Turn Blinkers!
    if (v.mesh.visible) {
      const npcTwoWheel = isTwoWheelerKind(v.config.kind);
      const rollTarget = npcTwoWheel
        ? THREE.MathUtils.clamp(-diff * 0.45, -0.36, 0.36)
        : THREE.MathUtils.clamp(-diff * 0.08, -0.07, 0.07);
      const pitchTarget = v.braking && v.speed > 1.2 ? 0.032 : !v.braking && desiredSpeed - v.speed > 3.5 ? -0.022 : 0;
      v.roll = THREE.MathUtils.damp(v.roll, rollTarget, npcTwoWheel ? 9 : 7, dt);
      v.pitch = THREE.MathUtils.damp(v.pitch, pitchTarget, 8.5, dt);

      for (const fp of v.frontPivots) fp.rotation.y = THREE.MathUtils.clamp(diff * 1.25, -0.42, 0.42);
      for (const w of v.wheels) w.rotation.x += (v.speed / 0.38) * dt;

      for (const bl of v.brakeLights) {
        (bl.material as THREE.MeshStandardMaterial).emissiveIntensity = v.braking ? 4.6 : 1.55;
      }
      if (v.brakeGlowSprites) {
        for (const gs of v.brakeGlowSprites) {
          (gs.material as THREE.SpriteMaterial).opacity = v.braking ? 0.88 : 0.34;
        }
      }
      if (v.brakeGlowPools) {
        for (const bp of v.brakeGlowPools) {
          (bp.material as THREE.MeshBasicMaterial).opacity = v.braking ? 0.52 : 0.14;
        }
      }

      // Flash headlight ground beams briefly when driver honks angrily!
      if (v.headlightPools && (v.headlightFlashTimer ?? 0) > 0) {
        const flashOn = Math.floor((v.headlightFlashTimer ?? 0) * 14) % 2 === 0;
        for (const hp of v.headlightPools) {
          (hp.material as THREE.MeshBasicMaterial).opacity = flashOn ? 0.54 : 0.18;
        }
      }

      // Blink amber turn signals (or rapid hazard flash when panicked by gunshots / yielding to sirens!)
      if (v.turnSignalLeftMat && v.turnSignalRightMat) {
        if (isPanicked) {
          const hazardOn = Math.sin((this.blinkClock + v.sirenPhase) * Math.PI * 6.4) > 0;
          v.turnSignalLeftMat.emissiveIntensity = hazardOn ? 5.6 : 0.12;
          v.turnSignalRightMat.emissiveIntensity = hazardOn ? 5.6 : 0.12;
        } else {
          const sig = v.turnSignal ?? 0;
          const blinkOn = sig !== 0 && Math.sin((this.blinkClock + v.sirenPhase) * Math.PI * 3.2) > 0;
          v.turnSignalLeftMat.emissiveIntensity = sig === 1 && blinkOn ? 5.2 : 0.12;
          v.turnSignalRightMat.emissiveIntensity = sig === -1 && blinkOn ? 5.2 : 0.12;
        }
      }
    }
  }

  public dispose() {
    this.hornRingGeo.dispose();
    for (const w of this.hornWaves) {
      w.mat.dispose();
    }
  }
}
