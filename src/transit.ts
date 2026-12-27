import * as THREE from 'three';
import {
  createVehicleClearcoatMaterial,
  createVehicleGlassMaterial,
  sharedChromeMat,
} from './models';

export type TransitKind = 'tram' | 'metro';
export type TramClassId =
  | 'classic_red'
  | 'neon_express'
  | 'heritage_gold'
  | 'emerald_eco'
  | 'arctic_turbo'
  | 'sunset_coral'
  | 'cyber_crimson'
  | 'royal_obsidian';
export type MetroClassId = 'cyber_silver' | 'hyper_violet';

export interface TramClassSpec {
  id: TramClassId;
  label: string;
  subtitle: string;
  primary: number;
  secondary: number;
  accent: number;
  seatColor: number;
  ledBg: string;
  ledFg: string;
  ledLabel: string;
  maxSpeed: number;
  cruiseSpeed: number;
  hasSolar?: boolean;
  hasNeonRails?: boolean;
  css: string;
}

export const TRAM_CLASSES: Record<TramClassId, TramClassSpec> = {
  classic_red: {
    id: 'classic_red',
    label: 'VICE CLASSIC',
    subtitle: 'Niskopodłogowy T1 • 155 km/h',
    primary: 0xd91e48,
    secondary: 0xf7f5f2,
    accent: 0xffd23f,
    seatColor: 0xc22b4a,
    ledBg: '#140819',
    ledFg: '#ffd23f',
    ledLabel: 'T1 • CLASSIC EXPRESS',
    maxSpeed: 43,
    cruiseSpeed: 22,
    css: 'linear-gradient(135deg,#d91e48,#f7f5f2)',
  },
  neon_express: {
    id: 'neon_express',
    label: 'NEON BULLET',
    subtitle: 'Hyper-Express LED • 212 km/h',
    primary: 0x10182b,
    secondary: 0x26e6ff,
    accent: 0xff2ec4,
    seatColor: 0x1b4268,
    ledBg: '#061224',
    ledFg: '#26e6ff',
    ledLabel: 'T3 • NEON BULLET 212',
    maxSpeed: 59,
    cruiseSpeed: 31,
    hasNeonRails: true,
    css: 'linear-gradient(135deg,#10182b,#26e6ff 65%,#ff2ec4)',
  },
  heritage_gold: {
    id: 'heritage_gold',
    label: 'VINTAGE GOLD',
    subtitle: 'Retro Mosiężny • 138 km/h',
    primary: 0xc98a18,
    secondary: 0xfff0d4,
    accent: 0xffc84a,
    seatColor: 0x6b2f1c,
    ledBg: '#1f1204',
    ledFg: '#ffd76b',
    ledLabel: 'T1 • HERITAGE GOLD',
    maxSpeed: 38.5,
    cruiseSpeed: 20,
    css: 'linear-gradient(135deg,#c98a18,#fff0d4)',
  },
  emerald_eco: {
    id: 'emerald_eco',
    label: 'SOLAR ECO-TRAM',
    subtitle: 'Panele Solarne T2 • 172 km/h',
    primary: 0x0c9e6f,
    secondary: 0xe6f2ee,
    accent: 0x4dff91,
    seatColor: 0x167855,
    ledBg: '#041c13',
    ledFg: '#4dff91',
    ledLabel: 'T2 • SOLAR ECO 172',
    maxSpeed: 48,
    cruiseSpeed: 25,
    hasSolar: true,
    css: 'linear-gradient(135deg,#0c9e6f,#4dff91)',
  },
  arctic_turbo: {
    id: 'arctic_turbo',
    label: 'SHINKANSEN X',
    subtitle: 'Ultra-Szybki Pocisk • 234 km/h',
    primary: 0x1266e8,
    secondary: 0xf4f8ff,
    accent: 0x5ee6ff,
    seatColor: 0x1a4d9e,
    ledBg: '#05152e',
    ledFg: '#5ee6ff',
    ledLabel: 'M-X • SHINKANSEN 234',
    maxSpeed: 65,
    cruiseSpeed: 35,
    hasNeonRails: true,
    css: 'linear-gradient(135deg,#1266e8,#f4f8ff 65%,#5ee6ff)',
  },
  sunset_coral: {
    id: 'sunset_coral',
    label: 'CORAL COAST',
    subtitle: 'Nadmorski Ekspres T5 • 187 km/h',
    primary: 0xff5a6e,
    secondary: 0xfff3e6,
    accent: 0xffb347,
    seatColor: 0xa8324a,
    ledBg: '#240b14',
    ledFg: '#ff9eb5',
    ledLabel: 'T5 • CORAL COAST 187',
    maxSpeed: 52,
    cruiseSpeed: 28,
    hasNeonRails: true,
    css: 'linear-gradient(135deg,#ff5a6e,#ffb347)',
  },
  cyber_crimson: {
    id: 'cyber_crimson',
    label: 'CRIMSON VIPER',
    subtitle: 'Szybki Przelotowy T6 • 223 km/h',
    primary: 0x16121b,
    secondary: 0xff1e4d,
    accent: 0xff6b81,
    seatColor: 0x5c1124,
    ledBg: '#1d040b',
    ledFg: '#ff476e',
    ledLabel: 'T6 • CRIMSON VIPER 223',
    maxSpeed: 62,
    cruiseSpeed: 33,
    hasNeonRails: true,
    css: 'linear-gradient(135deg,#16121b,#ff1e4d 72%,#ff8fa3)',
  },
  royal_obsidian: {
    id: 'royal_obsidian',
    label: 'MIDNIGHT MAGLEV',
    subtitle: 'Flagowy Maglev T7 • 252 km/h',
    primary: 0x0b0f1f,
    secondary: 0x9b5cff,
    accent: 0x3ef2ff,
    seatColor: 0x261d4a,
    ledBg: '#09071a',
    ledFg: '#3ef2ff',
    ledLabel: 'T7 • MAGLEV 252',
    maxSpeed: 70,
    cruiseSpeed: 38,
    hasNeonRails: true,
    css: 'linear-gradient(135deg,#0b0f1f,#9b5cff 55%,#3ef2ff)',
  },
};

export interface TransitRouteSummary {
  id: string;
  kind: TransitKind;
  name: string;
  color: string;
  lengthMeters: number;
  stopCount: number;
  vehicleCount: number;
}

export interface TransitStop {
  name: string;
  x: number;
  z: number;
  y: number;
  kind: TransitKind;
  lineId: string;
  distAlong: number;
}

export interface TramDoorAssembly {
  leftLeaf: THREE.Group;
  rightLeaf: THREE.Group;
  ramp?: THREE.Mesh;
  statusLedMat: THREE.MeshBasicMaterial;
  baseX: number;
  baseZ: number;
  side: 1 | -1;
}

export interface TransitVehicle {
  id: string;
  kind: TransitKind;
  lineId: string;
  loopIdx: number;
  name: string;
  group: THREE.Group;
  cars: THREE.Group[];
  carOffsets: number[];
  doors: TramDoorAssembly[];
  wheels: THREE.Mesh[];
  pantographHead?: THREE.Group;
  pantographSpark?: THREE.Mesh;
  sparkTimer: number;
  doorsOpen: boolean;
  doorOpenAmount: number; // 0 (closed) .. 1 (open)
  manualDoorOverride: boolean;
  distAlong: number;
  speed: number;
  targetSpeed: number;
  cruiseSpeed: number;
  maxSpeed: number;
  classId?: TramClassId | MetroClassId;
  pausedTimer: number;
  lastStopIdx: number;
  lastJointIdx: number;
  lastIntersectionKey: string;
  prevYaw: number;
  currentStopName: string;
  pos: THREE.Vector3;
  yaw: number;
  isPlayerControlled: boolean;
}

export interface TransitHudBlip {
  id: string;
  kind: TransitKind;
  x: number;
  z: number;
  yaw: number;
  name: string;
  isPlayer: boolean;
}

export interface TransitStationBlip {
  x: number;
  z: number;
  kind: TransitKind;
  name: string;
}

export interface TransitActiveSnapshot {
  kind: TransitKind;
  name: string;
  speedKmh: number;
  stopName: string;
  nextStopName: string;
  lineColor: string;
  doorsOpen?: boolean;
  yaw: number;
}

interface LoopPoint {
  x: number;
  z: number;
  dist: number;
}

interface TrackLoop {
  id: string;
  color: string;
  points: LoopPoint[];
  totalLength: number;
  elevation: number;
}

function buildLoop(rawPts: Array<[number, number]>, elevation: number, id = 'L1', color = '#ff4fa8'): TrackLoop {
  const points: LoopPoint[] = [];
  let accum = 0;
  for (let i = 0; i < rawPts.length; i++) {
    const [x, z] = rawPts[i];
    if (i > 0) {
      const [px, pz] = rawPts[i - 1];
      accum += Math.hypot(x - px, z - pz);
    }
    points.push({ x, z, dist: accum });
  }
  const [fx, fz] = rawPts[0];
  const [lx, lz] = rawPts[rawPts.length - 1];
  const totalLength = accum + Math.hypot(fx - lx, fz - lz);
  return { id, color, points, totalLength, elevation };
}

function sampleLoop(
  loop: TrackLoop,
  rawDist: number,
  outPos: THREE.Vector3,
): { yaw: number; segIdx: number } {
  const L = loop.totalLength;
  const d = ((rawDist % L) + L) % L;
  const pts = loop.points;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const segStart = a.dist;
    const segEnd = i + 1 < pts.length ? b.dist : L;
    if (d >= segStart && d <= segEnd) {
      const len = Math.max(0.001, segEnd - segStart);
      const t = (d - segStart) / len;
      outPos.set(
        a.x + (b.x - a.x) * t,
        loop.elevation,
        a.z + (b.z - a.z) * t,
      );
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      return { yaw, segIdx: i };
    }
  }
  outPos.set(pts[0].x, loop.elevation, pts[0].z);
  return { yaw: 0, segIdx: 0 };
}

function makeLedSignTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = fg;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 25);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class TransitManager {
  private group = new THREE.Group();
  private tramLoops: TrackLoop[];
  private metroLoops: TrackLoop[];
  public stops: TransitStop[] = [];
  public vehicles: TransitVehicle[] = [];
  private activeVehicle: TransitVehicle | null = null;
  private tmpPos = new THREE.Vector3();
  private tmpPos2 = new THREE.Vector3();
  private animPhase = 0;
  private padMats: THREE.MeshBasicMaterial[] = [];
  private commuters: Array<{
    group: THREE.Group;
    leftLeg: THREE.Mesh;
    rightLeg: THREE.Mesh;
    stopIdx: number;
    waitX: number;
    waitZ: number;
    doorDirX: number;
    doorDirZ: number;
    mode: 'waiting' | 'boarding' | 'hidden' | 'alighting';
    progress: number;
    phase: number;
    targetTram: TransitVehicle | null;
    respawnTimer: number;
  }> = [];
  private busStops: Array<{
    name: string;
    x: number;
    z: number;
    yaw: number;
    doorDirX: number;
    doorDirZ: number;
  }> = [];
  private busCommuters: Array<{
    group: THREE.Group;
    leftLeg: THREE.Mesh;
    rightLeg: THREE.Mesh;
    stopIdx: number;
    waitX: number;
    waitZ: number;
    doorDirX: number;
    doorDirZ: number;
    mode: 'waiting' | 'boarding' | 'hidden' | 'alighting';
    progress: number;
    phase: number;
    targetX: number;
    targetZ: number;
    respawnTimer: number;
  }> = [];

  constructor(scene: THREE.Scene) {
    // 3 city-wide Street-Level Tram loops covering Downtown, Outer Ring & Coast-to-West Express!
    this.tramLoops = [
      buildLoop(
        [
          [0, -104],
          [0, 104],
          [104, 104],
          [104, -104],
        ],
        0.06,
        'T1',
        '#ff4fa8',
      ),
      buildLoop(
        [
          [-520, -520],
          [-520, 520],
          [520, 520],
          [520, -520],
        ],
        0.06,
        'T2',
        '#ff9f1c',
      ),
      buildLoop(
        [
          [-884, -260],
          [-884, 260],
          [936, 260],
          [936, -260],
        ],
        0.06,
        'T3',
        '#4dff91',
      ),
      // T4 — Full-City Outer Perimeter Loop covering North, South, East Coast & West Desert!
      buildLoop(
        [
          [-936, -936],
          [-936, 936],
          [936, 936],
          [936, -936],
        ],
        0.06,
        'T4',
        '#38bdf8',
      ),
      // T5 — Beachfront & Marina Coastal Boulevard Line
      buildLoop(
        [
          [312, -312],
          [312, 832],
          [1144, 832],
          [1144, -312],
        ],
        0.06,
        'T5',
        '#ff6b8b',
      ),
      // T6 — Central Cross-Town North-South Express Spine
      buildLoop(
        [
          [-156, -780],
          [-156, 780],
          [208, 780],
          [208, -780],
        ],
        0.06,
        'T6',
        '#ff2e55',
      ),
      // T7 — Neon Midtown & Vinewood Circuit
      buildLoop(
        [
          [-364, -364],
          [-364, 364],
          [364, 364],
          [364, -364],
        ],
        0.06,
        'T7',
        '#a855f7',
      ),
      // T8 — Grand Frontier Outer Ring (11.6km loop traversing Solar Badlands, Emerald Canyon, Coral Lagoon, Boardwalk & Aerospace Skyport!)
      buildLoop(
        [
          [-1456, -1456],
          [-1456, 1456],
          [1456, 1456],
          [1456, -1456],
        ],
        0.06,
        'T8',
        '#22d3ee',
      ),
      // T9 — Arts, Brutalist & Old Town Heritage Loop traversing all 3 new inner architectural neighborhoods!
      buildLoop(
        [
          [-416, -416],
          [-416, 468],
          [572, 468],
          [572, -416],
        ],
        0.06,
        'T9',
        '#f472b6',
      ),
    ];

    // 3 Elevated Sky-Rail Metro rings covering Downtown Core, Midtown & Grand City Express at y = 8.4m
    this.metroLoops = [
      buildLoop(
        [
          [-52, -104],
          [52, -104],
          [52, 104],
          [-52, 104],
        ],
        8.4,
        'M1',
        '#26e6ff',
      ),
      buildLoop(
        [
          [-624, -624],
          [624, -624],
          [624, 624],
          [-624, 624],
        ],
        8.4,
        'M2',
        '#8a70ff',
      ),
      buildLoop(
        [
          [-312, -312],
          [312, -312],
          [312, 312],
          [-312, 312],
        ],
        8.4,
        'M3',
        '#ff5ec4',
      ),
    ];

    this.buildTramInfrastructure();
    this.buildBusStops();
    this.buildMetroInfrastructure();
    this.spawnTransitVehicles();

    scene.add(this.group);
  }

  private buildTramInfrastructure() {
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x8b95a5,
      metalness: 0.85,
      roughness: 0.25,
    });
    const grooveMat = new THREE.MeshBasicMaterial({
      color: 0x161b24,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const catenaryPoleMat = new THREE.MeshStandardMaterial({ color: 0x262d38, metalness: 0.78, roughness: 0.34 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x9aa8bd });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x24262c, roughness: 0.88, metalness: 0.12 });
    const sleeperGeo = new THREE.BoxGeometry(1.95, 0.035, 0.24);
    const _sleeperMat4 = new THREE.Matrix4();

    const mastGeo = new THREE.CylinderGeometry(0.09, 0.12, 5.4, 8);
    const armGeo = new THREE.BoxGeometry(3.8, 0.09, 0.09);
    const braceGeo = new THREE.BoxGeometry(2.6, 0.06, 0.06);
    const dropperGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6);

    for (let li = 0; li < this.tramLoops.length; li++) {
      const loop = this.tramLoops[li];
      const pts = loop.points;
      const isOuter = li > 0;
      const sleeperStep = isOuter ? 4.8 : 1.6;
      const mastStep = isOuter ? 104 : 52;
      const lineGlowMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(loop.color),
        transparent: true,
        opacity: 0.34,
      });

      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);
        const midX = (a.x + b.x) * 0.5;
        const midZ = (a.z + b.z) * 0.5;

        const segGroup = new THREE.Group();
        segGroup.position.set(midX, 0.045, midZ);
        segGroup.rotation.y = yaw;

        // Dark paved rail groove + twin steel rails + instanced cross-ties (podkłady)
        const bed = new THREE.Mesh(new THREE.PlaneGeometry(2.2, len).rotateX(-Math.PI / 2), grooveMat);
        segGroup.add(bed);
        const sleeperCount = Math.max(1, Math.floor(len / sleeperStep));
        const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
        for (let si = 0; si < sleeperCount; si++) {
          const sz = -len * 0.5 + sleeperStep * 0.5 + si * sleeperStep;
          _sleeperMat4.makeTranslation(0, 0.014, sz);
          sleepers.setMatrixAt(si, _sleeperMat4);
        }
        sleepers.instanceMatrix.needsUpdate = true;
        segGroup.add(sleepers);

        const gauge = 0.72;
        const railGeo = new THREE.BoxGeometry(0.11, 0.055, len);
        const railL = new THREE.Mesh(railGeo, railMat);
        railL.position.set(-gauge, 0.028, 0);
        const railR = new THREE.Mesh(railGeo, railMat);
        railR.position.set(gauge, 0.028, 0);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.1, len).rotateX(-Math.PI / 2), lineGlowMat);
        glow.position.y = 0.016;
        segGroup.add(railL, railR, glow);

        // Overhead catenary contact wire + messenger cable at y = 4.68m
        const contactWire = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6).rotateX(Math.PI / 2), wireMat);
        contactWire.position.set(0, 4.62, 0);
        const messengerWire = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 6).rotateX(Math.PI / 2), wireMat);
        messengerWire.position.set(0, 5.15, 0);
        segGroup.add(contactWire, messengerWire);

        // Sidewalk catenary support masts + cantilever arms + ceramic insulators + steadying registration arm
        const insulatorMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.25, metalness: 0.15 });
        const insGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.14, 6);
        const numMasts = Math.max(2, Math.floor(len / mastStep));
        for (let mi = 0; mi < numMasts; mi++) {
          const mz = -len * 0.5 + mastStep * 0.5 + mi * mastStep;
          const mast = new THREE.Mesh(mastGeo, catenaryPoleMat);
          mast.position.set(-3.4, 2.7, mz);
          const arm = new THREE.Mesh(armGeo, catenaryPoleMat);
          arm.position.set(-1.55, 5.15, mz);
          const brace = new THREE.Mesh(braceGeo, catenaryPoleMat);
          brace.position.set(-2.2, 4.5, mz);
          brace.rotation.z = 0.45;
          const dropper = new THREE.Mesh(dropperGeo, wireMat);
          dropper.position.set(0, 4.88, mz);
          const ins = new THREE.Mesh(insGeo, insulatorMat);
          ins.position.set(-2.9, 5.15, mz);
          ins.rotation.z = Math.PI / 2;
          const regArm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.04), catenaryPoleMat);
          regArm.position.set(-0.72, 4.64, mz);
          segGroup.add(mast, arm, brace, dropper, ins, regArm);
        }

        this.group.add(segGroup);
      }

      // Tram stops along each loop
      const tramStopDefs: Array<{ name: string; dist: number; side: number }> =
        li === 0
          ? [
              { name: 'PLAC CENTRALNY', dist: 122, side: -1 },
              { name: 'BULWAR POŁUDNIOWY', dist: 260, side: 1 },
              { name: 'OCEAN DRIVE', dist: 416, side: 1 },
              { name: 'ALEJA PALMOWA', dist: 52, side: -1 },
            ]
          : li === 1
            ? [
                { name: 'NORTH PLAZA T2', dist: 260, side: -1 },
                { name: 'WEST CHINATOWN T2', dist: 780, side: -1 },
                { name: 'SOUTH DOCKS T2', dist: 1300, side: -1 },
                { name: 'INDUSTRIAL EAST T2', dist: 1820, side: -1 },
                { name: 'HARBOR PARK T2', dist: 2340, side: -1 },
                { name: 'CYBER STRIP T2', dist: 2860, side: -1 },
                { name: 'VINEWOOD T2', dist: 3380, side: -1 },
                { name: 'BOTANICAL RING T2', dist: 3900, side: -1 },
              ]
            : li === 2
              ? [
                  { name: 'DESERT WEST T3', dist: 260, side: -1 },
                  { name: 'SOLAR AVENUE T3', dist: 970, side: -1 },
                  { name: 'GRAND MARINA T3', dist: 1580, side: -1 },
                  { name: 'OCEAN EXPRESS T3', dist: 2150, side: -1 },
                  { name: 'BEACHFRONT T3', dist: 2600, side: -1 },
                  { name: 'VICE CENTER T3', dist: 3250, side: -1 },
                  { name: 'SKYPORT LINK T3', dist: 3950, side: -1 },
                  { name: 'CANYON GATE T3', dist: 4520, side: -1 },
                ]
              : li === 3
                ? [
                    { name: 'NW DESERT T4', dist: 420, side: -1 },
                    { name: 'WEST HARBOR T4', dist: 1380, side: -1 },
                    { name: 'SW ESTATES T4', dist: 2340, side: -1 },
                    { name: 'SOUTH BAY T4', dist: 3300, side: -1 },
                    { name: 'SE MARINA T4', dist: 4260, side: -1 },
                    { name: 'EAST COAST T4', dist: 5220, side: -1 },
                    { name: 'NE SKYPORT T4', dist: 6180, side: -1 },
                    { name: 'NORTH RIDGE T4', dist: 7020, side: -1 },
                  ]
                : li === 4
                  ? [
                      { name: 'JADE PAVILION T5', dist: 260, side: -1 },
                      { name: 'GRAND MARINA T5', dist: 920, side: -1 },
                      { name: 'OCEAN DRIVE SOUTH T5', dist: 1580, side: -1 },
                      { name: 'BEACH PIER T5', dist: 2240, side: -1 },
                      { name: 'LIGHTHOUSE BLVD T5', dist: 2900, side: -1 },
                      { name: 'HARBORVIEW T5', dist: 3560, side: -1 },
                    ]
                  : li === 5
                    ? [
                        { name: 'NORTH REFINERY T6', dist: 260, side: -1 },
                        { name: 'CYBER CROSSING T6', dist: 880, side: -1 },
                        { name: 'CENTRAL SOUTH T6', dist: 1480, side: -1 },
                        { name: 'SAN ANDREAS T6', dist: 2120, side: -1 },
                        { name: 'CHINATOWN EXPRESS T6', dist: 2740, side: -1 },
                        { name: 'NORTH SKYPORT T6', dist: 3360, side: -1 },
                      ]
                      : li === 6
                        ? [
                            { name: 'BEL AIR WEST T7', dist: 180, side: -1 },
                            { name: 'LAGUNA SQUARE T7', dist: 640, side: -1 },
                            { name: 'SAKURA CROSS T7', dist: 1120, side: -1 },
                            { name: 'FOUNDRY PLAZA T7', dist: 1620, side: -1 },
                            { name: 'VINEWOOD ARCH T7', dist: 2140, side: -1 },
                            { name: 'HARBOR MIDTOWN T7', dist: 2620, side: -1 },
                          ]
                        : li === 7
                          ? [
                              { name: 'SOLAR BADLANDS T8', dist: 480, side: -1 },
                              { name: 'EMERALD CANYON T8', dist: 1960, side: -1 },
                              { name: 'SOUTH COVE T8', dist: 3440, side: -1 },
                              { name: 'CORAL LAGOON T8', dist: 4920, side: -1 },
                              { name: 'BOARDWALK EAST T8', dist: 6400, side: -1 },
                              { name: 'PACIFIC PIER T8', dist: 7880, side: -1 },
                              { name: 'AEROSPACE PORT T8', dist: 9360, side: -1 },
                              { name: 'NORTH FRONTIER T8', dist: 10840, side: -1 },
                            ]
                          : [
                              { name: 'BRUTALIST PLAZA T9', dist: 220, side: -1 },
                              { name: 'OLD TOWN GATE T9', dist: 740, side: -1 },
                              { name: 'COURTYARD SQ T9', dist: 1260, side: -1 },
                              { name: 'SUNSET ARTS S T9', dist: 1780, side: -1 },
                              { name: 'GALLERY ROW T9', dist: 2300, side: -1 },
                              { name: 'NEO-QUARTER N T9', dist: 2820, side: -1 },
                            ];

      for (const def of tramStopDefs) {
        const p = new THREE.Vector3();
        const { yaw } = sampleLoop(loop, def.dist, p);
        const rx = Math.cos(yaw) * def.side;
        const rz = -Math.sin(yaw) * def.side;
        const sx = p.x + rx * 6.0;
        const sz = p.z + rz * 6.0;
        this.stops.push({
          name: def.name,
          x: sx,
          z: sz,
          y: 0.24,
          kind: 'tram',
          lineId: loop.id,
          distAlong: def.dist,
        });

        const shelter = new THREE.Group();
        shelter.position.set(sx, 0.24, sz);
        shelter.rotation.y = yaw;
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x262c38, metalness: 0.7, roughness: 0.35 });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.6, 8), poleMat);
        pole.position.y = 1.8;
        const roofCol = new THREE.Color(loop.color);
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(2.0, 0.16, 4.4),
          new THREE.MeshStandardMaterial({ color: roofCol, emissive: roofCol.clone().multiplyScalar(0.28), roughness: 0.3, metalness: 0.5 }),
        );
        roof.position.set(def.side * 0.55, 3.1, 0);
        const signTex = makeLedSignTexture(`${loop.id}: ${def.name}`, '#120a1a', loop.color);
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.52, 2.5),
          new THREE.MeshBasicMaterial({ map: signTex }),
        );
        sign.position.set(0, 3.65, 0);
        const padMat = new THREE.MeshBasicMaterial({
          color: roofCol,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.padMats.push(padMat);
        const pad = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 24).rotateX(-Math.PI / 2), padMat);
        pad.position.set(-def.side * 1.1, 0.05, 0);
        shelter.add(pole, roof, sign, pad);
        this.group.add(shelter);

        // Spawn 3 colorful animated commuters waiting on the tram platform
        const stopIdx = this.stops.length - 1;
        const shirtColors = [0xff5ec4, 0x26e6ff, 0xffbe2e, 0x5ee68a, 0xff6b4a, 0x9b72ff, 0xf8fafc, 0x38bdf8];
        const pantsColors = [0x1e293b, 0x334155, 0x2c3e50, 0x3f3f46];
        const skinColors = [0xf1c27d, 0xd89f6d, 0x8d5524, 0xffdbac];
        const perpX = -rx;
        const perpZ = -rz;
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        for (let ci = 0; ci < 3; ci++) {
          const offsetAlong = (ci - 1) * 1.45 + (Math.random() - 0.5) * 0.35;
          const offsetBack = -def.side * (0.45 + (ci % 2) * 0.35);
          const wx = sx + fwdX * offsetAlong + rx * offsetBack;
          const wz = sz + fwdZ * offsetAlong + rz * offsetBack;

          const cg = new THREE.Group();
          const torso = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.58, 0.24),
            new THREE.MeshStandardMaterial({ color: shirtColors[(stopIdx * 3 + ci) % shirtColors.length], roughness: 0.72 }),
          );
          torso.position.y = 1.08;
          const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.16, 8, 8),
            new THREE.MeshStandardMaterial({ color: skinColors[(stopIdx + ci) % skinColors.length], roughness: 0.65 }),
          );
          head.position.y = 1.54;
          const legGeo = new THREE.BoxGeometry(0.14, 0.68, 0.16);
          const legMat = new THREE.MeshStandardMaterial({ color: pantsColors[(stopIdx + ci) % pantsColors.length], roughness: 0.85 });
          const leftLeg = new THREE.Mesh(legGeo, legMat);
          leftLeg.position.set(-0.1, 0.44, 0);
          const rightLeg = new THREE.Mesh(legGeo, legMat);
          rightLeg.position.set(0.1, 0.44, 0);
          cg.add(torso, head, leftLeg, rightLeg);
          cg.position.set(wx, 0.24, wz);
          cg.rotation.y = Math.atan2(perpX, perpZ);
          this.group.add(cg);

          this.commuters.push({
            group: cg,
            leftLeg,
            rightLeg,
            stopIdx,
            waitX: wx,
            waitZ: wz,
            doorDirX: perpX,
            doorDirZ: perpZ,
            mode: 'waiting',
            progress: 0,
            phase: Math.random() * Math.PI * 2,
            targetTram: null,
            respawnTimer: 0,
          });
        }
      }
    }
  }

  private buildBusStops() {
    // 16 illuminated Miami Metrobus shelters spanning Downtown, Mid-Ring, Outer Ring & Coast/Suburbs
    const defs: Array<{ name: string; x: number; z: number; yaw: number; side: number }> = [
      { name: 'BUS CENTRUM 102', x: 52 + 8.0, z: -26, yaw: 0, side: 1 },
      { name: 'BUS ALEJA PALMOWA', x: -52 - 8.0, z: 32, yaw: Math.PI, side: 1 },
      { name: 'BUS POŁUDNIE', x: 14, z: 104 + 8.0, yaw: Math.PI / 2, side: 1 },
      { name: 'BUS PÓŁNOC', x: -18, z: -104 - 8.0, yaw: -Math.PI / 2, side: 1 },
      { name: 'BUS MIDTOWN WSCHÓD', x: 312 + 8.0, z: -160, yaw: 0, side: 1 },
      { name: 'BUS MIDTOWN ZACHÓD', x: -312 - 8.0, z: 140, yaw: Math.PI, side: 1 },
      { name: 'BUS CHINATOWN', x: -140, z: 312 + 8.0, yaw: Math.PI / 2, side: 1 },
      { name: 'BUS BULWAR PŁN.', x: 140, z: -312 - 8.0, yaw: -Math.PI / 2, side: 1 },
      { name: 'BUS PORT WSCHÓD', x: 520 + 8.0, z: -360, yaw: 0, side: 1 },
      { name: 'BUS DOKI ZACHÓD', x: -520 - 8.0, z: 360, yaw: Math.PI, side: 1 },
      { name: 'BUS HARBOR', x: -360, z: 520 + 8.0, yaw: Math.PI / 2, side: 1 },
      { name: 'BUS VINEWOOD', x: 360, z: -520 - 8.0, yaw: -Math.PI / 2, side: 1 },
      { name: 'BUS CYBER 728', x: 728 + 8.0, z: 60, yaw: 0, side: 1 },
      { name: 'BUS CANYON 728', x: -728 - 8.0, z: -80, yaw: Math.PI, side: 1 },
      { name: 'BUS OCEAN DRIVE', x: 936 + 8.0, z: -120, yaw: 0, side: 1 },
      { name: 'BUS PLAŻA 1144', x: 1144 - 8.0, z: 240, yaw: Math.PI, side: 1 },
    ];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.34 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0ec4b8, emissive: 0x055a5c, roughness: 0.28, metalness: 0.55 });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
    const shirtColors = [0x0ec4b8, 0xff5a87, 0xffca3a, 0x38bdf8, 0xa855f7, 0x34d399, 0xf8fafc, 0xff8c42];
    const pantsColors = [0x1e293b, 0x334155, 0x2c3e50];
    const skinColors = [0xf1c27d, 0xd89f6d, 0x8d5524, 0xffdbac];

    for (let bi = 0; bi < defs.length; bi++) {
      const d = defs[bi];
      const rx = Math.cos(d.yaw);
      const rz = -Math.sin(d.yaw);
      const fwdX = Math.sin(d.yaw);
      const fwdZ = Math.cos(d.yaw);
      const doorDirX = -rx;
      const doorDirZ = -rz;

      this.busStops.push({ name: d.name, x: d.x, z: d.z, yaw: d.yaw, doorDirX, doorDirZ });

      const sh = new THREE.Group();
      sh.position.set(d.x, 0.24, d.z);
      sh.rotation.y = d.yaw;
      const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 8), poleMat);
      poleL.position.set(0.55, 1.5, -1.8);
      const poleR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 8), poleMat);
      poleR.position.set(0.55, 1.5, 1.8);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 4.2), roofMat);
      roof.position.set(0.35, 2.95, 0);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 2.4), benchMat);
      bench.position.set(0.35, 0.52, 0);
      const signTex = makeLedSignTexture(`BUS • ${d.name.replace('BUS ', '')}`, '#051f24', '#5ee6ff');
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 2.6), new THREE.MeshBasicMaterial({ map: signTex }));
      sign.position.set(-0.2, 3.42, 0);
      const padMat = new THREE.MeshBasicMaterial({
        color: 0x0ec4b8,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.padMats.push(padMat);
      const pad = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.35, 20).rotateX(-Math.PI / 2), padMat);
      pad.position.set(-1.1, 0.05, 0);
      sh.add(poleL, poleR, roof, bench, sign, pad);
      this.group.add(sh);

      // Spawn 3 animated commuters waiting at each bus shelter
      for (let ci = 0; ci < 3; ci++) {
        const along = (ci - 1) * 1.35;
        const wx = d.x + fwdX * along + rx * -0.15;
        const wz = d.z + fwdZ * along + rz * -0.15;
        const cg = new THREE.Group();
        const torso = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.56, 0.24),
          new THREE.MeshStandardMaterial({ color: shirtColors[(bi * 3 + ci) % shirtColors.length], roughness: 0.72 }),
        );
        torso.position.y = 1.06;
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.155, 7, 7),
          new THREE.MeshStandardMaterial({ color: skinColors[(bi + ci) % skinColors.length], roughness: 0.65 }),
        );
        head.position.y = 1.51;
        const legGeo = new THREE.BoxGeometry(0.135, 0.66, 0.155);
        const legMat = new THREE.MeshStandardMaterial({ color: pantsColors[(bi + ci) % pantsColors.length], roughness: 0.85 });
        const leftLeg = new THREE.Mesh(legGeo, legMat);
        leftLeg.position.set(-0.095, 0.43, 0);
        const rightLeg = new THREE.Mesh(legGeo, legMat);
        rightLeg.position.set(0.095, 0.43, 0);
        cg.add(torso, head, leftLeg, rightLeg);
        cg.position.set(wx, 0.24, wz);
        cg.rotation.y = Math.atan2(doorDirX, doorDirZ);
        this.group.add(cg);

        this.busCommuters.push({
          group: cg,
          leftLeg,
          rightLeg,
          stopIdx: bi,
          waitX: wx,
          waitZ: wz,
          doorDirX,
          doorDirZ,
          mode: 'waiting',
          progress: 0,
          phase: Math.random() * Math.PI * 2,
          targetX: wx,
          targetZ: wz,
          respawnTimer: 0,
        });
      }
    }
  }

  private buildMetroInfrastructure() {
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x313a4b,
      metalness: 0.72,
      roughness: 0.38,
    });
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x454f63,
      metalness: 0.45,
      roughness: 0.65,
    });

    for (let li = 0; li < this.metroLoops.length; li++) {
      const loop = this.metroLoops[li];
      const pts = loop.points;
      const h = loop.elevation;
      const lineRailMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(loop.color),
        transparent: true,
        opacity: 0.85,
      });
      const pillarSpacing = li === 0 ? 52 : 104;

      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);
        const midX = (a.x + b.x) * 0.5;
        const midZ = (a.z + b.z) * 0.5;

        const beamGroup = new THREE.Group();
        beamGroup.position.set(midX, h - 0.52, midZ);
        beamGroup.rotation.y = yaw;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.72, len + 3.8), deckMat);
        const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, len + 3.8), lineRailMat);
        edgeL.position.set(-1.95, 0.32, 0);
        const edgeR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, len + 3.8), lineRailMat);
        edgeR.position.set(1.95, 0.32, 0);
        beamGroup.add(deck, edgeL, edgeR);
        this.group.add(beamGroup);

        // Steel viaduct support pillars spaced evenly along the avenue
        const numPillars = Math.max(2, Math.floor(len / pillarSpacing));
        for (let pIdx = 0; pIdx <= numPillars; pIdx++) {
          const t = pIdx / numPillars;
          const px = a.x + dx * t;
          const pz = a.z + dz * t;
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, h - 0.7, 10), steelMat);
          pillar.position.set(px, (h - 0.7) * 0.5, pz);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 1.8), steelMat);
          cap.position.set(px, h - 0.85, pz);
          cap.rotation.y = yaw;
          this.group.add(pillar, cap);
        }
      }

      const metroStopDefs: Array<{ name: string; dist: number }> =
        li === 0
          ? [
              { name: 'METRO PŁN. CENTRUM', dist: 52 },
              { name: 'METRO OCEAN PLAZA', dist: 208 },
              { name: 'METRO POŁUDNIE', dist: 364 },
              { name: 'METRO BULWAR', dist: 520 },
            ]
          : li === 1
            ? [
                { name: 'METRO NORTH GATE', dist: 624 },
                { name: 'METRO EAST BAY', dist: 1872 },
                { name: 'METRO SOUTH PORT', dist: 3120 },
                { name: 'METRO WEST DESERT', dist: 4368 },
              ]
            : [
                { name: 'METRO MIDTOWN NW M3', dist: 260 },
                { name: 'METRO SAKURA NE M3', dist: 860 },
                { name: 'METRO LAGUNA SE M3', dist: 1480 },
                { name: 'METRO BEVERLY SW M3', dist: 2100 },
              ];

      for (const def of metroStopDefs) {
        const p = new THREE.Vector3();
        const { yaw } = sampleLoop(loop, def.dist, p);
        this.stops.push({
          name: def.name,
          x: p.x,
          z: p.z,
          y: 0,
          kind: 'metro',
          lineId: loop.id,
          distAlong: def.dist,
        });

        const station = new THREE.Group();
        station.position.set(p.x, 0, p.z);
        station.rotation.y = yaw;

        const plat = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 18.5), deckMat);
        plat.position.set(3.4, h - 0.15, 0);
        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(5.6, 0.22, 16.5),
          new THREE.MeshStandardMaterial({ color: 0x0f2538, emissive: 0x074b63, roughness: 0.28, metalness: 0.7 }),
        );
        canopy.position.set(3.5, h + 3.1, 0);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 18.5), lineRailMat);
        strip.position.set(0.05, h + 0.16, 0);

        const shaft = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, h, 2.6),
          new THREE.MeshStandardMaterial({ color: 0x1e2c40, emissive: 0x08344c, roughness: 0.3, metalness: 0.75, transparent: true, opacity: 0.76 }),
        );
        shaft.position.set(5.4, h * 0.5, 0);
        const signTex = makeLedSignTexture(`${loop.id} • ${def.name.replace('METRO ', '')}`, '#071c29', loop.color);
        const streetSign = new THREE.Mesh(
          new THREE.BoxGeometry(2.9, 0.65, 0.24),
          new THREE.MeshBasicMaterial({ map: signTex }),
        );
        streetSign.position.set(5.4, 3.6, 0);
        const padMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(loop.color),
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.padMats.push(padMat);
        const streetPad = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.15, 28).rotateX(-Math.PI / 2), padMat);
        streetPad.position.set(5.4, 0.12, 2.6);

        station.add(plat, canopy, strip, shaft, streetSign, streetPad);
        this.group.add(station);
      }
    }
  }

  private buildPantographRig(
    isRaised: boolean,
    crimsonMat: THREE.Material,
    steelMat: THREE.Material,
    darkMat: THREE.Material,
    ceramicMat: THREE.Material,
  ): { group: THREE.Group; collectorHead: THREE.Group; sparkMesh: THREE.Mesh } {
    const g = new THREE.Group();

    // Base mounting frame + 4 ribbed porcelain high-voltage roof insulators
    const subFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 1.34), darkMat);
    subFrame.position.y = 0.09;
    g.add(subFrame);

    for (const ix of [-0.46, 0.46]) {
      for (const iz of [-0.56, 0.56]) {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.14, 10), ceramicMat);
        core.position.set(ix, 0.04, iz);
        g.add(core);
        for (let ri = 0; ri < 3; ri++) {
          const shed = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.068, 0.02, 12), ceramicMat);
          shed.position.set(ix, 0.01 + ri * 0.038, iz);
          g.add(shed);
        }
      }
    }

    // Twin horizontal tension springs + pneumatic cylinder bellows at rear pivot
    const airDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 10).rotateZ(Math.PI / 2), darkMat);
    airDrum.position.set(0, 0.16, -0.34);
    g.add(airDrum);
    for (const sx of [-0.28, 0.28]) {
      const springCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.46, 8).rotateX(Math.PI / 2), steelMat);
      springCoil.position.set(sx, 0.16, 0.06);
      const pivotBlock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.14), darkMat);
      pivotBlock.position.set(sx, 0.15, -0.44);
      g.add(springCoil, pivotBlock);
    }

    const collectorHead = new THREE.Group();
    const sparkMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xa6f2ff, transparent: true, opacity: 0.9, toneMapped: false }),
    );
    sparkMesh.visible = false;

    if (isRaised) {
      // Single-arm asymmetrical low-floor half-pantograph reaching y = 4.62m catenary wire
      // Lower pivot at (z = -0.44, y = 0.18) -> knee joint at (z = +0.52, y = 0.90) -> collector head at (z = -0.18, y = 1.54)
      const lowerSpan = new THREE.Group();
      lowerSpan.position.set(0, 0.18, -0.44);
      lowerSpan.rotation.x = 0.92; // angled up & forward (+Z, +Y)
      for (const bx of [-0.24, 0.24]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 1.18, 8), crimsonMat);
        leg.position.set(bx, 0.59, 0);
        lowerSpan.add(leg);
      }
      const lowerCross = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.54, 8).rotateZ(Math.PI / 2), crimsonMat);
      lowerCross.position.set(0, 0.58, 0);
      const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.84, 8), steelMat);
      damper.position.set(0, 0.44, -0.08);
      lowerSpan.add(lowerCross, damper);
      g.add(lowerSpan);

      // Articulated knee hinge cylinder
      const kneePin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 10).rotateZ(Math.PI / 2), darkMat);
      kneePin.position.set(0, 0.89, 0.5);
      g.add(kneePin);

      // Upper V-frame + parallel stabilizing guide rod rising back up to contact head
      const upperSpan = new THREE.Group();
      upperSpan.position.set(0, 0.89, 0.5);
      upperSpan.rotation.x = -0.88; // angled up & back (-Z, +Y)
      for (const side of [-1, 1]) {
        const uArm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.0, 8), steelMat);
        uArm.position.set(side * 0.22, 0.49, 0);
        uArm.rotation.z = side * 0.06;
        upperSpan.add(uArm);
      }
      const guideRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.02, 6), steelMat);
      guideRod.position.set(0, 0.49, -0.1);
      const upperBrace = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6).rotateZ(Math.PI / 2), crimsonMat);
      upperBrace.position.set(0, 0.46, 0);
      upperSpan.add(guideRod, upperBrace);
      g.add(upperSpan);

      // Collector head (ślizgacz) aligned at contact height (local y ≈ 1.54 -> world y = 3.06 + 1.54 = 4.60m!)
      collectorHead.position.set(0, 1.52, -0.22);
    } else {
      // Folded resting pantograph tucked neatly onto roof rubber stops
      const lowerFold = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 1.08), crimsonMat);
      lowerFold.position.set(0, 0.22, 0.05);
      lowerFold.rotation.x = -0.06;
      const upperFold = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.96), steelMat);
      upperFold.position.set(0, 0.3, 0.0);
      upperFold.rotation.x = 0.05;
      g.add(lowerFold, upperFold);
      collectorHead.position.set(0, 0.35, -0.44);
    }

    // Twin parallel carbon collector strips + curved copper end horns (rogi ślizgacza)
    const headBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.045, 0.22), darkMat);
    const stripF = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.032, 0.045), steelMat);
    stripF.position.set(0, 0.038, 0.07);
    const stripR = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.032, 0.045), steelMat);
    stripR.position.set(0, 0.038, -0.07);
    collectorHead.add(headBase, stripF, stripR);

    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 0.2), steelMat);
      horn.position.set(sx * 0.67, -0.025, 0);
      horn.rotation.z = -sx * 0.42;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.026, 0.14), crimsonMat);
      tip.position.set(sx * 0.78, -0.085, 0);
      tip.rotation.z = -sx * 0.68;
      collectorHead.add(horn, tip);
    }

    sparkMesh.position.set(0, 0.07, 0);
    collectorHead.add(sparkMesh);
    g.add(collectorHead);

    return { group: g, collectorHead, sparkMesh };
  }

  private buildTramSection(
    role: 'front' | 'center' | 'rear',
    outDoors: TramDoorAssembly[],
    outWheels: THREE.Mesh[],
    spec: TramClassSpec = TRAM_CLASSES.classic_red,
  ): { group: THREE.Group; pantographHead?: THREE.Group; pantographSpark?: THREE.Mesh } {
    const g = new THREE.Group();

    const crimsonMat = createVehicleClearcoatMaterial(spec.primary, {
      finish: spec.id === 'neon_express' ? 'pearl' : 'metallic',
      metalness: spec.id === 'neon_express' ? 0.72 : 0.58,
      roughness: spec.id === 'heritage_gold' ? 0.16 : 0.13,
      clearcoat: 1.0,
      clearcoatRoughness: 0.018,
      coatStrength: 1.18,
      pearlShift: spec.id === 'neon_express' ? 0.92 : 0.45,
      flakeStrength: 0.76,
      envMapIntensity: 2.55,
    });
    const pearlMat = createVehicleClearcoatMaterial(spec.secondary, {
      finish: 'metallic',
      metalness: spec.id === 'neon_express' ? 0.46 : 0.28,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.025,
      coatStrength: 0.96,
      pearlShift: 0.34,
      flakeStrength: 0.48,
      envMapIntensity: 2.15,
    });
    const accentGlowMat = new THREE.MeshBasicMaterial({ color: spec.accent, toneMapped: false });
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x202632, roughness: 0.48, metalness: 0.56 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x151922, roughness: 0.55, metalness: 0.5 });
    const steelMat = sharedChromeMat;
    const ceramicMat = new THREE.MeshPhysicalMaterial({ color: 0xdde5ef, roughness: 0.18, clearcoat: 0.9 });
    const glassMat = createVehicleGlassMaterial({
      color: 0x0c2436,
      opacity: 0.36,
      depthWrite: false,
      absorbRgb: [0.28, 0.16, 0.10],
      reflScale: 0.76,
      opacityBoost: 0.34,
      cacheTag: 'tram',
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: spec.seatColor, roughness: 0.72 });
    const prioritySeatMat = new THREE.MeshStandardMaterial({ color: 0x1c7ed6, roughness: 0.7 });
    const poleMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.24, metalness: 0.4 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x252b36, roughness: 0.88, metalness: 0.08 });

    const len = role === 'center' ? 7.4 : 8.4;
    const halfL = len / 2;
    const sideX = 1.21;
    const floorY = 0.34; // Authentic 100% low-floor deck height above rail!

    // Door center Z-positions for each articulated section
    const doorCenters =
      role === 'front'
        ? [-2.05]
        : role === 'center'
          ? [1.85, -1.85]
          : [2.05];
    const doorWidth = 1.32;

    // 1. Low-Floor Chassis Floor + Illuminated Cabin Ceiling + Tactile Door Thresholds
    const zBodyStart = role === 'rear' ? -halfL + 0.55 : -halfL;
    const zBodyEnd = role === 'front' ? halfL - 0.65 : halfL;
    const bodySpan = zBodyEnd - zBodyStart;
    const bodyMidZ = (zBodyStart + zBodyEnd) * 0.5;

    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.09, bodySpan), floorMat);
    floorMesh.position.set(0, floorY, bodyMidZ);
    floorMesh.receiveShadow = true;
    g.add(floorMesh);

    // Ceiling & twin warm LED light channels visible through panoramic low-floor glass
    const ceilingBase = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.08, bodySpan), pearlMat);
    ceilingBase.position.set(0, 2.74, bodyMidZ);
    g.add(ceilingBase);
    for (const lx of [-0.62, 0.62]) {
      const ledStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14, Math.max(2.0, bodySpan - 0.8)).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfff0cc, toneMapped: false }),
      );
      ledStrip.position.set(lx, 2.69, bodyMidZ);
      g.add(ledStrip);
    }

    // Interior overhead digital LCD route/next-stop display & luggage/bike rack for authentic boardable cabin view!
    const lcdMat = new THREE.MeshBasicMaterial({ map: makeLedSignTexture(spec.ledLabel, spec.ledBg, spec.ledFg), toneMapped: false });
    const lcdHousing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.08), darkMat);
    lcdHousing.position.set(0, 2.48, bodyMidZ + bodySpan * 0.22);
    const lcdScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.16), lcdMat);
    lcdScreen.position.set(0, 2.48, bodyMidZ + bodySpan * 0.22 - 0.044);
    lcdScreen.rotation.y = Math.PI;
    g.add(lcdHousing, lcdScreen);
    if (role === 'center') {
      const bikeRack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 1.3), poleMat);
      bikeRack.position.set(0.92, floorY + 0.48, 0);
      g.add(bikeRack);
    }

    // Overhead longitudinal yellow grab handrails + hanging passenger loops + stanchion poles
    for (const rx of [-0.52, 0.52]) {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, Math.max(2.2, bodySpan - 1.0), 8).rotateX(Math.PI / 2),
        poleMat,
      );
      rail.position.set(rx, 2.28, bodyMidZ);
      g.add(rail);
      for (let hi = 0; hi < 4; hi++) {
        const hz = bodyMidZ - bodySpan * 0.3 + hi * (bodySpan * 0.2);
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), darkMat);
        strap.position.set(rx, 2.16, hz);
        g.add(strap);
      }
    }

    // Cantilevered ergonomic seats & vertical grab stanchions (skip doorway zones!)
    const seatZMin = zBodyStart + 0.48;
    const seatZMax = zBodyEnd - 0.48;
    for (let sz = seatZMax; sz >= seatZMin; sz -= 0.92) {
      const inDoor = doorCenters.some((dz) => Math.abs(sz - dz) < doorWidth * 0.55);
      if (inDoor) continue;
      const isWheelchairBay = role === 'center' && Math.abs(sz) < 0.7;
      for (const sx of [-0.82, 0.82]) {
        if (isWheelchairBay && sx > 0) {
          // Blue wheelchair / stroller priority area pad & backrest
          const bayPad = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.05).rotateX(-Math.PI / 2), prioritySeatMat);
          bayPad.position.set(0.68, floorY + 0.048, sz);
          g.add(bayPad);
          continue;
        }
        const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.42), isWheelchairBay ? prioritySeatMat : seatMat);
        seatBase.position.set(sx, floorY + 0.44, sz);
        const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.07), isWheelchairBay ? prioritySeatMat : seatMat);
        seatBack.position.set(sx, floorY + 0.69, sz - 0.17);
        const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.28, 6), poleMat);
        stanchion.position.set(sx * 0.56, floorY + 1.15, sz);
        g.add(seatBase, seatBack, stanchion);

        // Visible seated passengers inside panoramic tram windows (~55% occupied)
        if (!isWheelchairBay && ((Math.round(Math.abs(sz * 10)) + (sx > 0 ? 1 : 0)) % 3 !== 0)) {
          const pShirtColors = [0xff5ec4, 0x26e6ff, 0xffca3a, 0x5ee68a, 0xff6b4a, 0xf8fafc, 0x9b72ff];
          const pCol = pShirtColors[Math.floor(Math.abs(sz * 5 + sx * 3)) % pShirtColors.length];
          const pTorso = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 0.44, 0.24),
            new THREE.MeshStandardMaterial({ color: pCol, roughness: 0.72 }),
          );
          pTorso.position.set(sx, floorY + 0.78, sz + 0.02);
          const pHead = new THREE.Mesh(
            new THREE.SphereGeometry(0.14, 7, 7),
            new THREE.MeshStandardMaterial({ color: 0xe6b89c, roughness: 0.65 }),
          );
          pHead.position.set(sx, floorY + 1.16, sz + 0.03);
          g.add(pTorso, pHead);
        }
      }
    }

    // 2. Build Side Wall Intervals around Cut-Out Doorway Bays (True open portals!)
    const sortedDoors = [...doorCenters].sort((a, b) => a - b);
    const wallSegments: Array<{ z0: number; z1: number }> = [];
    let cursor = zBodyStart;
    for (const dz of sortedDoors) {
      const d0 = dz - doorWidth * 0.5;
      const d1 = dz + doorWidth * 0.5;
      if (d0 > cursor + 0.05) wallSegments.push({ z0: cursor, z1: d0 });
      cursor = d1;
    }
    if (zBodyEnd > cursor + 0.05) wallSegments.push({ z0: cursor, z1: zBodyEnd });

    for (const seg of wallSegments) {
      const sLen = seg.z1 - seg.z0;
      const sMid = (seg.z0 + seg.z1) * 0.5;
      for (const sx of [-sideX, sideX]) {
        // Low-floor wheel skirt + crimson lower body + crisp white waist trim
        const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, sLen), skirtMat);
        lowerSkirt.position.set(sx, 0.34, sMid);
        const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.42, sLen), crimsonMat);
        lowerPanel.position.set(sx, 0.67, sMid);
        lowerPanel.castShadow = true;
        const trimStripe = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.09, sLen), pearlMat);
        trimStripe.position.set(sx, 0.90, sMid);

        // Flush panoramic low-floor window glass (from y = 0.95m up to y = 2.40m!)
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.44, sLen - 0.06), glassMat);
        pane.position.set(sx, 1.67, sMid);
        // Horizontal hopper-vent transom bar near top of window
        const ventBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, sLen - 0.04), steelMat);
        ventBar.position.set(sx, 2.08, sMid);
        // Top black header frame above glass
        const winHeader = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, sLen), darkMat);
        winHeader.position.set(sx, 2.41, sMid);

        g.add(lowerSkirt, lowerPanel, trimStripe, pane, ventBar, winHeader);

        // Divide long panoramic window segments with sleek black vertical mullions
        const numBays = Math.max(1, Math.round(sLen / 1.45));
        for (let bi = 0; bi <= numBays; bi++) {
          const mz = seg.z0 + (bi / numBays) * sLen;
          const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.48, 0.085), darkMat);
          mullion.position.set(sx, 1.67, mz);
          g.add(mullion);
        }
      }
    }

    // Continuous Upper Cantrail & Aerodynamic Roof Equipment Fairings (osłony dachowe)
    for (const sx of [-sideX, sideX]) {
      const upperBand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, bodySpan), pearlMat);
      upperBand.position.set(sx, 2.61, bodyMidZ);
      upperBand.castShadow = true;
      const roofSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, bodySpan - 0.3), crimsonMat);
      roofSkirt.position.set(sx * 0.94, 2.91, bodyMidZ);
      roofSkirt.rotation.z = Math.sign(sx) * 0.14;
      g.add(upperBand, roofSkirt);
      if (spec.hasNeonRails) {
        const neonRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, bodySpan - 0.28), accentGlowMat);
        neonRail.position.set(sx * 1.01, 2.86, bodyMidZ);
        g.add(neonRail);
        const lowGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, bodySpan - 0.28), accentGlowMat);
        lowGlow.position.set(sx * 1.02, 0.26, bodyMidZ);
        g.add(lowGlow);
      }
    }
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, bodySpan - 0.2), darkMat);
    roofDeck.position.set(0, 2.82, bodyMidZ);
    g.add(roofDeck);
    if (spec.hasSolar) {
      const solarMat = new THREE.MeshPhysicalMaterial({ color: 0x0b223d, metalness: 0.85, roughness: 0.14, clearcoat: 1.0 });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, Math.max(2.0, bodySpan - 1.2)), solarMat);
      panel.position.set(0, 3.01, bodyMidZ);
      g.add(panel);
    }

    // 3. Build Animated Plug-Sliding Doors in Every Cut-Out Doorway!
    for (let di = 0; di < doorCenters.length; di++) {
      const dz = doorCenters[di];
      for (const side of [1, -1] as const) {
        const dx = side * sideX;

        // Low-floor tactile yellow boarding threshold & recessed top door track + LED status lamp
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, doorWidth), poleMat);
        sill.position.set(dx, floorY + 0.02, dz);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, doorWidth + 0.06), darkMat);
        lintel.position.set(dx, 2.41, dz);
        const statusLedMat = new THREE.MeshBasicMaterial({ color: 0xff3b4e, toneMapped: false });
        const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.42), statusLedMat);
        statusLed.position.set(dx + side * 0.055, 2.44, dz);
        g.add(sill, lintel, statusLed);

        // Build left & right sliding door leaves (each 0.64m wide x 2.01m tall)
        const makeDoorLeaf = (leafSign: -1 | 1): THREE.Group => {
          const leaf = new THREE.Group();
          leaf.position.set(dx, 1.38, dz + leafSign * 0.325);

          const lowerKick = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 0.63), crimsonMat);
          lowerKick.position.set(0, -0.71, 0);
          const waistTrim = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.08, 0.63), pearlMat);
          waistTrim.position.set(0, -0.44, 0);
          const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.32, 0.52), glassMat);
          doorGlass.position.set(0, 0.28, 0);
          const outerStile = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.02, 0.075), darkMat);
          outerStile.position.set(0, 0, leafSign * 0.285);
          const innerSeal = new THREE.Mesh(new THREE.BoxGeometry(0.065, 2.02, 0.055), darkMat);
          innerSeal.position.set(0, 0, -leafSign * 0.295);
          const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.63), darkMat);
          topRail.position.set(0, 0.96, 0);
          // Illuminated green/amber door open button on frame
          const btnRing = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.036, 0.07, 12).rotateZ(Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: 0x5ee68a, toneMapped: false }),
          );
          btnRing.position.set(side * 0.012, -0.18, -leafSign * 0.2);

          leaf.add(lowerKick, waistTrim, doorGlass, outerStile, innerSeal, topRail, btnRing);
          g.add(leaf);
          return leaf;
        };

        const leftLeaf = makeDoorLeaf(-1);
        const rightLeaf = makeDoorLeaf(1);

        // Extendable yellow wheelchair/stroller boarding ramp on curb side (+X) of center section
        let ramp: THREE.Mesh | undefined;
        if (role === 'center' && side === 1 && di === 0) {
          ramp = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.032, 1.12), poleMat);
          ramp.position.set(dx - 0.14, floorY - 0.01, dz);
          g.add(ramp);
        }

        outDoors.push({
          leftLeaf,
          rightLeaf,
          ramp,
          statusLedMat,
          baseX: dx,
          baseZ: dz,
          side,
        });
      }
    }

    // 4. Low-Floor Bogies with Rotating Flanged Steel Wheels & Magnetic Track Brakes
    const railWheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.105, 16).rotateZ(Math.PI / 2);
    const flangeGeo = new THREE.CylinderGeometry(0.325, 0.325, 0.028, 16).rotateZ(Math.PI / 2);
    const bogieZList = role === 'center' ? [0] : role === 'front' ? [1.65, -2.65] : [2.65, -1.65];

    for (const bz of bogieZList) {
      const bogieFrame = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.22, 1.88), darkMat);
      bogieFrame.position.set(0, 0.32, bz);
      g.add(bogieFrame);
      // Magnetic track brake shoe between axles
      for (const mx of [-0.72, 0.72]) {
        const magBrake = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.72), crimsonMat);
        magBrake.position.set(mx, 0.13, bz);
        g.add(magBrake);
      }
      for (const az of [-0.6, 0.6]) {
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.56, 8).rotateZ(Math.PI / 2), darkMat);
        axle.position.set(0, 0.28, bz + az);
        g.add(axle);
        for (const wx of [-0.72, 0.72]) {
          const wheelPivot = new THREE.Mesh(railWheelGeo, steelMat);
          wheelPivot.position.set(wx, 0.28, bz + az);
          const fl = new THREE.Mesh(flangeGeo, steelMat);
          fl.position.set(-Math.sign(wx) * 0.052, 0, 0);
          wheelPivot.add(fl);
          g.add(wheelPivot);
          outWheels.push(wheelPivot);
        }
      }
    }

    // 5. Roof Equipment Bays + Characteristic Pantographs
    let pantographHead: THREE.Group | undefined;
    let pantographSpark: THREE.Mesh | undefined;

    // High-voltage roof busbar cable on insulators running along roof spine
    const busbar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, bodySpan - 0.6, 6).rotateX(Math.PI / 2), crimsonMat);
    busbar.position.set(-0.42, 2.94, bodyMidZ);
    g.add(busbar);

    if (role === 'front') {
      // Sculpted Aerodynamic Low-Floor Driver Cab Nose (+Z end)
      const cabZ = halfL;
      const noseSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.34, 0.78), skirtMat);
      noseSkirt.position.set(0, 0.33, cabZ - 0.36);
      const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.44), darkMat);
      coupler.position.set(0, 0.31, cabZ + 0.16);
      const noseCowl = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.62, 0.76), crimsonMat);
      noseCowl.position.set(0, 0.72, cabZ - 0.36);
      noseCowl.rotation.x = 0.08;
      const noseTrim = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.09, 0.76), pearlMat);
      noseTrim.position.set(0, 0.96, cabZ - 0.36);

      // Driver cabin partition + illuminated console + operator seat visible behind panoramic glass
      const cabBulkhead = new THREE.Mesh(new THREE.BoxGeometry(2.24, 2.1, 0.1), darkMat);
      cabBulkhead.position.set(0, 1.5, cabZ - 1.55);
      const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.56, 0.46), darkMat);
      consoleBox.position.set(0, 0.96, cabZ - 0.64);
      const dashScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.44, 0.18),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false }),
      );
      dashScreen.position.set(0, 1.26, cabZ - 0.66);
      dashScreen.rotation.x = -0.75;
      const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.42), darkMat);
      driverSeat.position.set(0, 0.96, cabZ - 1.12);

      // Swept Panoramic Windshield + Twin A-Pillars + Wipers + Driver Side Mirrors
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.46, 0.08), glassMat);
      windshield.position.set(0, 1.72, cabZ - 0.24);
      windshield.rotation.x = -0.24;
      for (const sx of [-1.14, 1.14]) {
        const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.52, 0.24), darkMat);
        aPillar.position.set(sx, 1.72, cabZ - 0.28);
        aPillar.rotation.x = -0.24;
        const mArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), darkMat);
        mArm.position.set(sx + Math.sign(sx) * 0.16, 2.02, cabZ - 0.05);
        const mMirror = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.15), darkMat);
        mMirror.position.set(sx + Math.sign(sx) * 0.28, 1.9, cabZ + 0.03);
        g.add(aPillar, mArm, mMirror);
      }
      // Twin windshield wipers
      for (const wx of [-0.42, 0.42]) {
        const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.68, 0.03), darkMat);
        wiper.position.set(wx, 1.38, cabZ - 0.06);
        wiper.rotation.x = -0.24;
        wiper.rotation.z = 0.22;
        g.add(wiper);
      }

      // Sloped Roof Brow + Glowing Amber LED Matrix Route Sign ("T1 • CENTRUM • OCEAN DR")
      const cabBrow = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.44, 0.78), pearlMat);
      cabBrow.position.set(0, 2.61, cabZ - 0.42);
      cabBrow.rotation.x = 0.14;
      const ledTex = makeLedSignTexture(spec.ledLabel, spec.ledBg, spec.ledFg);
      const ledSign = new THREE.Mesh(
        new THREE.BoxGeometry(1.78, 0.29, 0.07),
        [darkMat, darkMat, darkMat, darkMat, new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false }), darkMat],
      );
      ledSign.position.set(0, 2.58, cabZ - 0.05);
      ledSign.rotation.x = 0.14;

      // LED Projector Headlights + Swept DRL Eyebrows
      const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8d4, toneMapped: false });
      const drlMat = new THREE.MeshBasicMaterial({ color: 0xfff0a8, toneMapped: false });
      for (const hx of [-0.82, 0.82]) {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), darkMat);
        housing.position.set(hx, 0.72, cabZ - 0.01);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.075, 14), hlMat);
        lens.position.set(hx, 0.72, cabZ + 0.036);
        const drl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.03), drlMat);
        drl.position.set(hx, 0.82, cabZ + 0.03);
        g.add(housing, lens, drl);
      }
      g.add(noseSkirt, coupler, noseCowl, noseTrim, cabBulkhead, consoleBox, dashScreen, driverSeat, windshield, cabBrow, ledSign);

      // Active Raised Single-Arm Low-Floor Pantograph mounted on roof (y = 3.06m -> reaches y = 4.62m wire!)
      const panto = this.buildPantographRig(true, crimsonMat, steelMat, darkMat, ceramicMat);
      panto.group.position.set(0, 3.04, 0.9);
      g.add(panto.group);
      pantographHead = panto.collectorHead;
      pantographSpark = panto.sparkMesh;

      const hvacF = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.24, 2.2), pearlMat);
      hvacF.position.set(0, 3.0, -2.0);
      g.add(hvacF);
    } else if (role === 'center') {
      // Accordion Articulated Rubber Bellows ('przegub') connecting Front <-> Center and Center <-> Rear!
      const bellowsMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.88, metalness: 0.1 });
      for (const endSign of [1, -1]) {
        for (let ri = 0; ri < 6; ri++) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(2.12, 2.42, 0.11), bellowsMat);
          rib.position.set(0, 1.56, endSign * (halfL + 0.09 + ri * 0.17));
          g.add(rib);
        }
      }
      // Roof HVAC + High-Voltage Inverter Equipment Pods
      const hvacC = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.28, 3.1), pearlMat);
      hvacC.position.set(0, 3.02, 0);
      const resistorGrid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.18, 1.6), darkMat);
      resistorGrid.position.set(0, 2.98, 2.4);
      g.add(hvacC, resistorGrid);
    } else {
      // Rear section: Rear Cab Windshield + Taillights + Rear LED Route Matrix + Folded Aux Pantograph
      const rearZ = -halfL;
      const rearSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.34, 0.64), skirtMat);
      rearSkirt.position.set(0, 0.33, rearZ + 0.3);
      const rearCowl = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.62, 0.64), crimsonMat);
      rearCowl.position.set(0, 0.72, rearZ + 0.3);
      const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.38, 0.08), glassMat);
      rearGlass.position.set(0, 1.72, rearZ + 0.08);
      rearGlass.rotation.x = 0.14;
      for (const sx of [-1.14, 1.14]) {
        const rPillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.48, 0.2), darkMat);
        rPillar.position.set(sx, 1.72, rearZ + 0.1);
        g.add(rPillar);
      }
      const rearBrow = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.44, 0.66), pearlMat);
      rearBrow.position.set(0, 2.61, rearZ + 0.3);
      const rearLedTex = makeLedSignTexture(spec.ledLabel.slice(0, 14), spec.ledBg, spec.ledFg);
      const rearLed = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.28, 0.07),
        [darkMat, darkMat, darkMat, darkMat, darkMat, new THREE.MeshBasicMaterial({ map: rearLedTex, toneMapped: false })],
      );
      rearLed.position.set(0, 2.58, rearZ - 0.01);

      const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2438, toneMapped: false });
      const amberMat = new THREE.MeshBasicMaterial({ color: 0xffa629, toneMapped: false });
      for (const tx of [-0.88, 0.88]) {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), tailMat);
        tl.position.set(tx, 0.78, rearZ - 0.02);
        const ind = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.06), amberMat);
        ind.position.set(tx - Math.sign(tx) * 0.24, 0.78, rearZ - 0.02);
        g.add(tl, ind);
      }
      g.add(rearSkirt, rearCowl, rearGlass, rearBrow, rearLed);

      // Folded Rear Auxiliary Pantograph on ceramic insulators
      const pantoRear = this.buildPantographRig(false, crimsonMat, steelMat, darkMat, ceramicMat);
      pantoRear.group.position.set(0, 3.04, -0.8);
      g.add(pantoRear.group);

      const hvacR = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.24, 2.1), pearlMat);
      hvacR.position.set(0, 3.0, 2.0);
      g.add(hvacR);
    }

    return { group: g, pantographHead, pantographSpark };
  }

  private buildMetroCar(isLead: boolean, metroClass: MetroClassId = 'cyber_silver'): THREE.Group {
    const g = new THREE.Group();
    const isHyper = metroClass === 'hyper_violet';
    const silverMat = createVehicleClearcoatMaterial(isHyper ? 0x1e1836 : 0xd8e4f2, {
      finish: isHyper ? 'pearl' : 'metallic',
      metalness: isHyper ? 0.78 : 0.88,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.018,
      coatStrength: 1.22,
      pearlShift: isHyper ? 0.88 : 0.38,
      flakeStrength: 0.72,
      envMapIntensity: 2.65,
    });
    const cyanBandMat = new THREE.MeshBasicMaterial({ color: isHyper ? 0xc05eff : 0x26e6ff, toneMapped: false });
    const glassMat = createVehicleGlassMaterial({
      color: 0x0b2132,
      opacity: 0.64,
      absorbRgb: [0.38, 0.20, 0.12],
      reflScale: 0.82,
      opacityBoost: 0.30,
      cacheTag: 'metro',
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x161d29, roughness: 0.52, metalness: 0.62 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x12789e, roughness: 0.72 });

    const len = 10.6;
    const halfL = len / 2;

    // Lower chassis + cyan rapid-transit livery belt + interior lit passenger cabin
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.74, 1.04, len), silverMat);
    lowerBody.position.y = 0.84;
    lowerBody.castShadow = true;
    const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, len + 0.02), cyanBandMat);
    stripeL.position.set(-1.38, 1.18, 0);
    const stripeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, len + 0.02), cyanBandMat);
    stripeR.position.set(1.38, 1.18, 0);

    // Interior floor, ceiling LED strip & seats visible through side glass
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, len - 1.2).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xcff8ff }),
    );
    ceiling.position.y = 2.86;
    g.add(ceiling);
    for (let si = 0; si < 7; si++) {
      const sz = 3.8 - si * 1.25;
      for (const sx of [-0.88, 0.88]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.55, 0.44), seatMat);
        seat.position.set(sx, 1.05, sz);
        g.add(seat);
      }
    }

    // Tinted glass passenger window band + separated brushed aluminum pillars & double sliding doors
    const winShell = new THREE.Mesh(new THREE.BoxGeometry(2.64, 1.08, len - 0.5), glassMat);
    winShell.position.y = 1.92;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.42, len), silverMat);
    roof.position.y = 2.74;
    const roofAc = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.24, 3.6), darkMat);
    roofAc.position.set(0, 3.05, -0.5);
    g.add(lowerBody, stripeL, stripeR, winShell, roof, roofAc);

    for (let pi = 0; pi <= 7; pi++) {
      const pz = 4.55 - pi * 1.3;
      for (const sx of [-1.35, 1.35]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.18, 0.18), silverMat);
        post.position.set(sx, 1.92, pz);
        g.add(post);
      }
    }

    // Twin metro sliding doors per side
    for (const dz of [2.6, -2.6]) {
      for (const sx of [-1.36, 1.36]) {
        const dFrame = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.04, 1.35), darkMat);
        dFrame.position.set(sx, 1.56, dz);
        const dGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.78, 1.15), glassMat);
        dGlass.position.set(sx * 1.01, 1.6, dz);
        const dCenter = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.95, 0.05), cyanBandMat);
        dCenter.position.set(sx * 1.015, 1.56, dz);
        g.add(dFrame, dGlass, dCenter);
      }
    }

    // Metro rail bogies
    for (const bz of [3.4, -3.4]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 2.2), darkMat);
      bogie.position.set(0, 0.24, bz);
      g.add(bogie);
    }

    if (isLead) {
      const ledTex = makeLedSignTexture('METRO M1 • CENTRUM', '#061824', '#26e6ff');
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.38, 0.08),
        [darkMat, darkMat, darkMat, darkMat, new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false }), darkMat],
      );
      led.position.set(0, 2.72, halfL + 0.02);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.08, 0.14), glassMat);
      wind.position.set(0, 1.92, halfL + 0.01);
      wind.rotation.x = -0.14;
      const hlMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff, toneMapped: false });
      const hlL = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), hlMat);
      hlL.position.set(-0.92, 0.88, halfL + 0.03);
      const hlR = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), hlMat);
      hlR.position.set(0.92, 0.88, halfL + 0.03);
      g.add(led, wind, hlL, hlR);
    } else {
      // Inter-car gangway connector between coupled metro cars
      const gangway = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.35, 0.85), darkMat);
      gangway.position.set(0, 1.65, halfL + 0.38);
      g.add(gangway);
    }

    return g;
  }

  private spawnTransitVehicles() {
    // 18 articulated 3-section trams spanning ALL 5 distinct tram classes across T1, T2, T3!
    const tramDefs: Array<{
      id: string;
      name: string;
      loopIdx: number;
      startDist: number;
      stopName: string;
      classId: TramClassId;
    }> = [
      // T1 — Downtown Core (4 different classes right in Downtown!)
      { id: 'tram_t1_a', name: 'VICE CLASSIC T1', loopIdx: 0, startDist: 108, stopName: 'PLAC CENTRALNY', classId: 'classic_red' },
      { id: 'tram_t1_b', name: 'NEON BULLET T1', loopIdx: 0, startDist: 265, stopName: 'BULWAR POŁUDNIOWY', classId: 'neon_express' },
      { id: 'tram_t1_c', name: 'VINTAGE GOLD T1', loopIdx: 0, startDist: 420, stopName: 'OCEAN DRIVE', classId: 'heritage_gold' },
      { id: 'tram_t1_d', name: 'SOLAR ECO T1', loopIdx: 0, startDist: 560, stopName: 'ALEJA PALMOWA', classId: 'emerald_eco' },
      // T2 — Grand Outer Ring (4160m)
      { id: 'tram_t2_1', name: 'SOLAR ECO T2-1', loopIdx: 1, startDist: 260, stopName: 'NORTH PLAZA T2', classId: 'emerald_eco' },
      { id: 'tram_t2_2', name: 'NEON BULLET T2-2', loopIdx: 1, startDist: 860, stopName: 'WEST CHINATOWN T2', classId: 'neon_express' },
      { id: 'tram_t2_3', name: 'VICE CLASSIC T2-3', loopIdx: 1, startDist: 1460, stopName: 'SOUTH DOCKS T2', classId: 'classic_red' },
      { id: 'tram_t2_4', name: 'SHINKANSEN T2-4', loopIdx: 1, startDist: 2060, stopName: 'HARBOR PARK T2', classId: 'arctic_turbo' },
      { id: 'tram_t2_5', name: 'VINTAGE GOLD T2-5', loopIdx: 1, startDist: 2660, stopName: 'CYBER STRIP T2', classId: 'heritage_gold' },
      { id: 'tram_t2_6', name: 'NEON BULLET T2-6', loopIdx: 1, startDist: 3260, stopName: 'VINEWOOD T2', classId: 'neon_express' },
      { id: 'tram_t2_7', name: 'SOLAR ECO T2-7', loopIdx: 1, startDist: 3820, stopName: 'BOTANICAL RING T2', classId: 'emerald_eco' },
      // T3 — Cross-City Coast-to-West Hyper Express (4680m)
      { id: 'tram_t3_1', name: 'SHINKANSEN T3-1', loopIdx: 2, startDist: 260, stopName: 'DESERT WEST T3', classId: 'arctic_turbo' },
      { id: 'tram_t3_2', name: 'NEON BULLET T3-2', loopIdx: 2, startDist: 920, stopName: 'SOLAR AVENUE T3', classId: 'neon_express' },
      { id: 'tram_t3_3', name: 'SOLAR ECO T3-3', loopIdx: 2, startDist: 1580, stopName: 'GRAND MARINA T3', classId: 'emerald_eco' },
      { id: 'tram_t3_4', name: 'SHINKANSEN T3-4', loopIdx: 2, startDist: 2240, stopName: 'BEACHFRONT T3', classId: 'arctic_turbo' },
      { id: 'tram_t3_5', name: 'VICE CLASSIC T3-5', loopIdx: 2, startDist: 2900, stopName: 'VICE CENTER T3', classId: 'classic_red' },
      { id: 'tram_t3_6', name: 'NEON BULLET T3-6', loopIdx: 2, startDist: 3560, stopName: 'SKYPORT LINK T3', classId: 'neon_express' },
      { id: 'tram_t3_7', name: 'VINTAGE GOLD T3-7', loopIdx: 2, startDist: 4220, stopName: 'CANYON GATE T3', classId: 'heritage_gold' },
      // T4 — Full-City Outer Perimeter Express (7488m!)
      { id: 'tram_t4_1', name: 'SHINKANSEN T4-1', loopIdx: 3, startDist: 520, stopName: 'NW DESERT T4', classId: 'arctic_turbo' },
      { id: 'tram_t4_2', name: 'NEON BULLET T4-2', loopIdx: 3, startDist: 2380, stopName: 'SW ESTATES T4', classId: 'neon_express' },
      { id: 'tram_t4_3', name: 'SOLAR ECO T4-3', loopIdx: 3, startDist: 4260, stopName: 'SE MARINA T4', classId: 'emerald_eco' },
      { id: 'tram_t4_4', name: 'VICE CLASSIC T4-4', loopIdx: 3, startDist: 6180, stopName: 'NE SKYPORT T4', classId: 'classic_red' },
      // T5 — Beachfront & Marina Coastal Boulevard Line
      { id: 'tram_t5_1', name: 'CORAL COAST T5-1', loopIdx: 4, startDist: 260, stopName: 'JADE PAVILION T5', classId: 'sunset_coral' },
      { id: 'tram_t5_2', name: 'CORAL COAST T5-2', loopIdx: 4, startDist: 1580, stopName: 'OCEAN DRIVE SOUTH T5', classId: 'sunset_coral' },
      { id: 'tram_t5_3', name: 'MAGLEV T5-3', loopIdx: 4, startDist: 2900, stopName: 'LIGHTHOUSE BLVD T5', classId: 'royal_obsidian' },
      // T6 — Central Cross-Town North-South Express Spine
      { id: 'tram_t6_1', name: 'CRIMSON VIPER T6-1', loopIdx: 5, startDist: 320, stopName: 'NORTH REFINERY T6', classId: 'cyber_crimson' },
      { id: 'tram_t6_2', name: 'CRIMSON VIPER T6-2', loopIdx: 5, startDist: 1480, stopName: 'CENTRAL SOUTH T6', classId: 'cyber_crimson' },
      { id: 'tram_t6_3', name: 'SHINKANSEN T6-3', loopIdx: 5, startDist: 2740, stopName: 'CHINATOWN EXPRESS T6', classId: 'arctic_turbo' },
      // T7 — Neon Midtown & Vinewood Circuit
      { id: 'tram_t7_1', name: 'MIDNIGHT MAGLEV T7-1', loopIdx: 6, startDist: 220, stopName: 'BEL AIR WEST T7', classId: 'royal_obsidian' },
      { id: 'tram_t7_2', name: 'MIDNIGHT MAGLEV T7-2', loopIdx: 6, startDist: 1120, stopName: 'SAKURA CROSS T7', classId: 'royal_obsidian' },
      { id: 'tram_t7_3', name: 'CORAL COAST T7-3', loopIdx: 6, startDist: 2040, stopName: 'VINEWOOD ARCH T7', classId: 'sunset_coral' },
      // T8 — Grand Frontier Outer Ring (11.6km!)
      { id: 'tram_t8_1', name: 'SHINKANSEN T8-1', loopIdx: 7, startDist: 520, stopName: 'SOLAR BADLANDS T8', classId: 'arctic_turbo' },
      { id: 'tram_t8_2', name: 'SOLAR ECO T8-2', loopIdx: 7, startDist: 2800, stopName: 'EMERALD CANYON T8', classId: 'emerald_eco' },
      { id: 'tram_t8_3', name: 'CORAL COAST T8-3', loopIdx: 7, startDist: 5200, stopName: 'CORAL LAGOON T8', classId: 'sunset_coral' },
      { id: 'tram_t8_4', name: 'CRIMSON VIPER T8-4', loopIdx: 7, startDist: 7900, stopName: 'PACIFIC PIER T8', classId: 'cyber_crimson' },
      { id: 'tram_t8_5', name: 'MIDNIGHT MAGLEV T8-5', loopIdx: 7, startDist: 10200, stopName: 'AEROSPACE PORT T8', classId: 'royal_obsidian' },
      // T9 — Arts, Brutalist & Old Town Heritage Loop
      { id: 'tram_t9_1', name: 'VINTAGE GOLD T9-1', loopIdx: 8, startDist: 220, stopName: 'BRUTALIST PLAZA T9', classId: 'heritage_gold' },
      { id: 'tram_t9_2', name: 'NEON BULLET T9-2', loopIdx: 8, startDist: 1260, stopName: 'COURTYARD SQ T9', classId: 'neon_express' },
      { id: 'tram_t9_3', name: 'VICE CLASSIC T9-3', loopIdx: 8, startDist: 2300, stopName: 'GALLERY ROW T9', classId: 'classic_red' },
    ];
    for (const def of tramDefs) {
      const loop = this.tramLoops[def.loopIdx];
      const spec = TRAM_CLASSES[def.classId];
      const group = new THREE.Group();
      const doors: TramDoorAssembly[] = [];
      const wheels: THREE.Mesh[] = [];
      const frontSec = this.buildTramSection('front', doors, wheels, spec);
      const centerSec = this.buildTramSection('center', doors, wheels, spec);
      const rearSec = this.buildTramSection('rear', doors, wheels, spec);
      const cars = [frontSec.group, centerSec.group, rearSec.group];
      cars.forEach((c) => group.add(c));
      this.group.add(group);
      const v: TransitVehicle = {
        id: def.id,
        kind: 'tram',
        lineId: loop.id,
        loopIdx: def.loopIdx,
        name: def.name,
        group,
        cars,
        carOffsets: [0, 8.85, 17.7],
        doors,
        wheels,
        pantographHead: frontSec.pantographHead,
        pantographSpark: frontSec.pantographSpark,
        sparkTimer: 0,
        doorsOpen: false,
        doorOpenAmount: 0,
        manualDoorOverride: false,
        distAlong: def.startDist,
        speed: spec.cruiseSpeed,
        targetSpeed: spec.cruiseSpeed,
        cruiseSpeed: spec.cruiseSpeed,
        maxSpeed: spec.maxSpeed,
        classId: def.classId,
        pausedTimer: 0,
        lastStopIdx: -1,
        lastJointIdx: Math.floor(def.startDist / 12),
        lastIntersectionKey: '',
        prevYaw: 0,
        currentStopName: def.stopName,
        pos: new THREE.Vector3(),
        yaw: 0,
        isPlayerControlled: false,
      };
      this.vehicles.push(v);
      this.syncVehicleCars(v);
      v.prevYaw = v.yaw;
    }

    // 8 sleek high-speed 3-car Elevated Metro Trains spanning M1 (Cyber Silver) and M2 (Hyper Violet)
    const metroDefs: Array<{
      id: string;
      name: string;
      loopIdx: number;
      startDist: number;
      stopName: string;
      classId: MetroClassId;
    }> = [
      { id: 'metro_m1_a', name: 'METRO CYBER M1-A', loopIdx: 0, startDist: 40, stopName: 'METRO PŁN. CENTRUM', classId: 'cyber_silver' },
      { id: 'metro_m1_b', name: 'METRO HYPER M1-B', loopIdx: 0, startDist: 350, stopName: 'METRO POŁUDNIE', classId: 'hyper_violet' },
      { id: 'metro_m2_1', name: 'METRO HYPER M2-1', loopIdx: 1, startDist: 420, stopName: 'METRO NORTH GATE', classId: 'hyper_violet' },
      { id: 'metro_m2_2', name: 'METRO CYBER M2-2', loopIdx: 1, startDist: 1250, stopName: 'METRO EAST BAY', classId: 'cyber_silver' },
      { id: 'metro_m2_3', name: 'METRO HYPER M2-3', loopIdx: 1, startDist: 2080, stopName: 'METRO SOUTH PORT', classId: 'hyper_violet' },
      { id: 'metro_m2_4', name: 'METRO CYBER M2-4', loopIdx: 1, startDist: 2910, stopName: 'METRO SOUTH PORT', classId: 'cyber_silver' },
      { id: 'metro_m2_5', name: 'METRO HYPER M2-5', loopIdx: 1, startDist: 3740, stopName: 'METRO WEST DESERT', classId: 'hyper_violet' },
      { id: 'metro_m2_6', name: 'METRO CYBER M2-6', loopIdx: 1, startDist: 4520, stopName: 'METRO WEST DESERT', classId: 'cyber_silver' },
      { id: 'metro_m3_1', name: 'METRO NEON M3-1', loopIdx: 2, startDist: 200, stopName: 'METRO MIDTOWN NW M3', classId: 'hyper_violet' },
      { id: 'metro_m3_2', name: 'METRO CYBER M3-2', loopIdx: 2, startDist: 1050, stopName: 'METRO SAKURA NE M3', classId: 'cyber_silver' },
      { id: 'metro_m3_3', name: 'METRO NEON M3-3', loopIdx: 2, startDist: 1920, stopName: 'METRO BEVERLY SW M3', classId: 'hyper_violet' },
    ];
    for (const def of metroDefs) {
      const loop = this.metroLoops[def.loopIdx];
      const isHyper = def.classId === 'hyper_violet';
      const group = new THREE.Group();
      const cars = [
        this.buildMetroCar(true, def.classId),
        this.buildMetroCar(false, def.classId),
        this.buildMetroCar(false, def.classId),
      ];
      cars.forEach((c) => group.add(c));
      this.group.add(group);
      const cruise = isHyper ? 42 : 34;
      const v: TransitVehicle = {
        id: def.id,
        kind: 'metro',
        lineId: loop.id,
        loopIdx: def.loopIdx,
        name: def.name,
        group,
        cars,
        carOffsets: [0, 11.4, 22.8],
        doors: [],
        wheels: [],
        sparkTimer: 0,
        doorsOpen: false,
        doorOpenAmount: 0,
        manualDoorOverride: false,
        distAlong: def.startDist,
        speed: cruise,
        targetSpeed: cruise,
        cruiseSpeed: cruise,
        maxSpeed: isHyper ? 68 : 56,
        classId: def.classId,
        pausedTimer: 0,
        lastStopIdx: -1,
        lastJointIdx: Math.floor(def.startDist / 14),
        lastIntersectionKey: '',
        prevYaw: 0,
        currentStopName: def.stopName,
        pos: new THREE.Vector3(),
        yaw: 0,
        isPlayerControlled: false,
      };
      this.vehicles.push(v);
      this.syncVehicleCars(v);
    }
  }

  private syncVehicleCars(v: TransitVehicle) {
    const loop = v.kind === 'tram' ? this.tramLoops[v.loopIdx] : this.metroLoops[v.loopIdx];
    for (let i = 0; i < v.cars.length; i++) {
      const offset = v.carOffsets[i] ?? i * 11.4;
      const { yaw } = sampleLoop(loop, v.distAlong - offset, this.tmpPos2);
      const car = v.cars[i];
      car.position.copy(this.tmpPos2);
      car.rotation.y = yaw;
      if (i === 0) {
        v.pos.copy(this.tmpPos2);
        v.yaw = yaw;
      }
    }
  }

  public getActiveVehicle(): TransitVehicle | null {
    return this.activeVehicle;
  }

  public getStreetTramColliders(): Array<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    halfW: number;
    halfL: number;
    speed: number;
    vx: number;
    vz: number;
    isPlayer: boolean;
  }> {
    const out: Array<{
      x: number;
      y: number;
      z: number;
      yaw: number;
      halfW: number;
      halfL: number;
      speed: number;
      vx: number;
      vz: number;
      isPlayer: boolean;
    }> = [];
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.kind !== 'tram') continue;
      for (let c = 0; c < v.cars.length; c++) {
        const car = v.cars[c];
        const yaw = car.rotation.y;
        out.push({
          x: car.position.x,
          y: car.position.y,
          z: car.position.z,
          yaw,
          halfW: 1.32,
          halfL: 4.35,
          speed: v.speed,
          vx: Math.sin(yaw) * v.speed,
          vz: Math.cos(yaw) * v.speed,
          isPlayer: v.isPlayerControlled,
        });
      }
    }
    return out;
  }

  public getNearestBoardable(x: number, y: number, z: number): { kind: TransitKind; label: string; vehicle: TransitVehicle; stop?: TransitStop } | null {
    // 1. Directly next to a tram or metro vehicle
    for (const v of this.vehicles) {
      if (v.kind === 'tram' && Math.hypot(v.pos.x - x, v.pos.z - z) < 8.5 && Math.abs(v.pos.y - y) < 3.5) {
        return { kind: 'tram', label: '[E] WSIĄDŹ / PROWADŹ TRAMWAJ', vehicle: v };
      }
      if (v.kind === 'metro' && Math.hypot(v.pos.x - x, v.pos.z - z) < 10.5 && Math.abs(v.pos.y - y) < 3.5) {
        return { kind: 'metro', label: '[E] WSIĄDŹ / PROWADŹ METRO', vehicle: v };
      }
    }
    // 2. Street-level Metro elevator pads (summons/boards nearest M1 train!)
    for (const st of this.stops) {
      if (st.kind === 'metro' && Math.hypot(st.x - x, st.z - z) < 8.8) {
        const metro = this.vehicles.find((v) => v.kind === 'metro');
        if (metro) {
          return { kind: 'metro', label: `[E] WINDĄ NA ${st.name}`, vehicle: metro, stop: st };
        }
      }
    }
    return null;
  }

  public board(vehicle: TransitVehicle, atStop?: TransitStop) {
    if (this.activeVehicle) this.activeVehicle.isPlayerControlled = false;
    this.activeVehicle = vehicle;
    vehicle.isPlayerControlled = true;
    vehicle.pausedTimer = 0;
    vehicle.manualDoorOverride = false;
    vehicle.doorsOpen = false;
    if (atStop) {
      vehicle.distAlong = atStop.distAlong;
      vehicle.speed = 0;
      this.syncVehicleCars(vehicle);
    }
  }

  public boardByClass(classId: TramClassId | MetroClassId, preferredLineId?: string): TransitVehicle | null {
    const match =
      (preferredLineId ? this.vehicles.find((v) => v.classId === classId && v.lineId === preferredLineId) : undefined) ??
      this.vehicles.find((v) => v.classId === classId);
    if (!match) return null;
    this.board(match);
    return match;
  }

  public boardByRoute(lineId: string): TransitVehicle | null {
    const match = this.vehicles.find((v) => v.lineId === lineId);
    if (!match) return null;
    this.board(match);
    return match;
  }

  public getRouteSummaries(): TransitRouteSummary[] {
    const routeNames: Record<string, string> = {
      T1: 'Centrum & Ocean Loop',
      T2: 'Grand Outer Ring',
      T3: 'Coast–West Hyper Express',
      T4: 'Perimeter Metropolis',
      T5: 'Coral Coast & Marina',
      T6: 'Cross-Town N–S Spine',
      T7: 'Neon Midtown Circuit',
      M1: 'Downtown Sky-Rail',
      M2: 'Grand Metro Ring',
      M3: 'Midtown Hyper-Loop',
    };
    const all: TransitRouteSummary[] = [];
    for (const lp of this.tramLoops) {
      all.push({
        id: lp.id,
        kind: 'tram',
        name: routeNames[lp.id] ?? lp.id,
        color: lp.color,
        lengthMeters: Math.round(lp.totalLength),
        stopCount: this.stops.filter((s) => s.lineId === lp.id).length,
        vehicleCount: this.vehicles.filter((v) => v.lineId === lp.id).length,
      });
    }
    for (const lp of this.metroLoops) {
      all.push({
        id: lp.id,
        kind: 'metro',
        name: routeNames[lp.id] ?? lp.id,
        color: lp.color,
        lengthMeters: Math.round(lp.totalLength),
        stopCount: this.stops.filter((s) => s.lineId === lp.id).length,
        vehicleCount: this.vehicles.filter((v) => v.lineId === lp.id).length,
      });
    }
    return all;
  }

  public toggleDoors(): boolean | null {
    const v = this.activeVehicle;
    if (!v || v.kind !== 'tram') return null;
    if (Math.abs(v.speed) > 2.2) return false;
    v.manualDoorOverride = !v.doorsOpen;
    v.doorsOpen = v.manualDoorOverride;
    return v.doorsOpen;
  }

  public exit(): { x: number; y: number; z: number; yaw: number } {
    const v = this.activeVehicle;
    this.activeVehicle = null;
    if (!v) return { x: 0, y: 0, z: 0, yaw: 0 };
    v.isPlayerControlled = false;
    v.manualDoorOverride = false;
    v.doorsOpen = false;
    v.targetSpeed = v.cruiseSpeed;

    if (v.kind === 'metro') {
      // Safely exit via elevator at the nearest street-level Metro station
      let bestStop = this.stops.find((s) => s.kind === 'metro')!;
      let bestDist = Infinity;
      for (const s of this.stops) {
        if (s.kind !== 'metro') continue;
        const d = Math.hypot(s.x - v.pos.x, s.z - v.pos.z);
        if (d < bestDist) {
          bestDist = d;
          bestStop = s;
        }
      }
      return { x: bestStop.x + 2.8, y: 0.24, z: bestStop.z + 2.8, yaw: v.yaw };
    }

    // Exit tram beside track on street/curb
    const sideX = Math.cos(v.yaw) * 3.1;
    const sideZ = -Math.sin(v.yaw) * 3.1;
    return { x: v.pos.x + sideX, y: 0.24, z: v.pos.z + sideZ, yaw: v.yaw };
  }

  public update(
    dt: number,
    throttleIn: number,
    brakeIn: number,
    callbacks?: {
      onRailClack?: (v: TransitVehicle, speedAbs: number) => void;
      onIntersectionApproach?: (v: TransitVehicle) => void;
      onRailSqueal?: (v: TransitVehicle) => void;
    },
  ) {
    this.animPhase += dt;
    const padPulse = 0.42 + Math.sin(this.animPhase * 4.5) * 0.24;
    for (const pm of this.padMats) pm.opacity = padPulse;

    const tramCrossCoords = [-104, -52, 0, 52, 104];

    for (const v of this.vehicles) {
      const loop = v.kind === 'tram' ? this.tramLoops[v.loopIdx] : this.metroLoops[v.loopIdx];
      if (v.isPlayerControlled) {
        const accel = v.kind === 'tram' ? 24.0 : 32.0;
        const brakePow = v.kind === 'tram' ? 32.0 : 38.0;
        if (throttleIn > 0) {
          v.speed = Math.min(v.maxSpeed, v.speed + accel * dt);
          if (Math.abs(v.speed) > 1.2) {
            v.manualDoorOverride = false;
            v.doorsOpen = false;
          }
        } else if (brakeIn > 0) {
          v.speed = Math.max(-v.maxSpeed * 0.4, v.speed - brakePow * dt);
        } else {
          // Gentle coasting along rails
          v.speed *= Math.max(0, 1 - dt * 0.36);
          if (Math.abs(v.speed) < 0.15) v.speed = 0;
        }
      } else {
        if (v.pausedTimer > 0) {
          v.pausedTimer -= dt;
          v.speed *= Math.max(0, 1 - dt * 4.5);
          v.doorsOpen = v.pausedTimer > 0.55;
          if (v.pausedTimer <= 0) {
            v.doorsOpen = false;
            v.targetSpeed = v.cruiseSpeed;
          }
        } else {
          v.doorsOpen = false;
          v.speed += (v.targetSpeed - v.speed) * Math.min(1, dt * 1.8);
          // Automatic smooth station stops on this vehicle's own line
          const dMod = ((v.distAlong % loop.totalLength) + loop.totalLength) % loop.totalLength;
          for (let i = 0; i < this.stops.length; i++) {
            const st = this.stops[i];
            if (st.lineId !== v.lineId) continue;
            const sd = ((st.distAlong % loop.totalLength) + loop.totalLength) % loop.totalLength;
            if (Math.abs(dMod - sd) < 2.2 && v.lastStopIdx !== i) {
              v.lastStopIdx = i;
              v.currentStopName = st.name;
              v.pausedTimer = 3.2;
              v.doorsOpen = true;
              break;
            }
          }
        }
      }

      v.distAlong += v.speed * dt;
      this.syncVehicleCars(v);

      const spdAbs = Math.abs(v.speed);

      // Player tram auto-opens doors when stopped neatly at a platform (unless manually toggled)
      if (v.isPlayerControlled && v.kind === 'tram') {
        if (spdAbs > 1.8) {
          v.doorsOpen = false;
          v.manualDoorOverride = false;
        } else if (v.manualDoorOverride) {
          v.doorsOpen = true;
        } else if (spdAbs < 0.35) {
          let atStation = false;
          for (const st of this.stops) {
            if (st.kind === 'tram' && Math.hypot(st.x - v.pos.x, st.z - v.pos.z) < 8.6) {
              atStation = true;
              break;
            }
          }
          v.doorsOpen = atStation;
        }
      }

      // Smooth 2-stage plug-slide tram door kinematics + wheelchair boarding ramp + status LED
      if (v.doors.length > 0) {
        const doorTarget = v.doorsOpen ? 1 : 0;
        v.doorOpenAmount += (doorTarget - v.doorOpenAmount) * Math.min(1, dt * 6.5);
        if (Math.abs(doorTarget - v.doorOpenAmount) < 0.004) v.doorOpenAmount = doorTarget;
        const t = v.doorOpenAmount;
        const plugOut = Math.min(1, t / 0.28) * 0.11;
        const slideZ = Math.max(0, (t - 0.22) / 0.78) * 0.56;
        const isMovingDoor = Math.abs(doorTarget - t) > 0.03;
        const ledColor =
          isMovingDoor && Math.floor(this.animPhase * 8) % 2 === 0
            ? 0xffb72b
            : t > 0.72
              ? 0x4dff7e
              : 0xff3b4e;

        for (const door of v.doors) {
          const leafX = door.baseX + door.side * plugOut;
          door.leftLeaf.position.x = leafX;
          door.leftLeaf.position.z = door.baseZ - 0.325 - slideZ;
          door.rightLeaf.position.x = leafX;
          door.rightLeaf.position.z = door.baseZ + 0.325 + slideZ;
          door.statusLedMat.color.setHex(ledColor);
          if (door.ramp) {
            const rampExt = Math.max(0, (t - 0.35) / 0.65);
            door.ramp.position.x = door.baseX - 0.14 + rampExt * 0.44;
          }
        }
      }

      // Rotate low-floor bogie steel wheels & subtle pantograph suspension bounce
      if (v.wheels.length > 0 && spdAbs > 0.05) {
        const wStep = (v.speed / 0.28) * dt;
        for (let wi = 0; wi < v.wheels.length; wi++) {
          v.wheels[wi].rotation.x += wStep;
        }
      }
      if (v.pantographHead) {
        v.pantographHead.position.y = 1.52 + Math.sin(this.animPhase * (8 + spdAbs * 0.8)) * Math.min(0.014, spdAbs * 0.0012);
      }
      if (v.sparkTimer > 0) {
        v.sparkTimer = Math.max(0, v.sparkTimer - dt);
        if (v.pantographSpark) v.pantographSpark.visible = v.sparkTimer > 0;
      }

      if (spdAbs > 1.2) {
        const jointLen = v.kind === 'tram' ? 12.0 : 15.0;
        const jIdx = Math.floor(v.distAlong / jointLen);
        if (jIdx !== v.lastJointIdx) {
          v.lastJointIdx = jIdx;
          callbacks?.onRailClack?.(v, spdAbs);
          if (v.kind === 'tram' && Math.random() < 0.25) v.sparkTimer = 0.09;
        }
      }

      // Detect sharp streetcar corner turn for subtle flange squeal
      let yawDelta = v.yaw - v.prevYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      v.prevYaw = v.yaw;
      if (v.kind === 'tram' && spdAbs > 2.5 && Math.abs(yawDelta) > 0.25) {
        callbacks?.onRailSqueal?.(v);
        v.sparkTimer = 0.14;
      }

      // Auto warning bell when streetcar approaches a cross-street intersection
      if (v.kind === 'tram' && spdAbs > 2.4) {
        const fwdX = Math.sin(v.yaw) * Math.sign(v.speed || 1);
        const fwdZ = Math.cos(v.yaw) * Math.sign(v.speed || 1);
        const lookX = v.pos.x + fwdX * 13.0;
        const lookZ = v.pos.z + fwdZ * 13.0;
        for (const cx of tramCrossCoords) {
          for (const cz of tramCrossCoords) {
            if (Math.hypot(lookX - cx, lookZ - cz) < 6.5) {
              const iKey = `${cx},${cz}`;
              if (v.lastIntersectionKey !== iKey) {
                v.lastIntersectionKey = iKey;
                callbacks?.onIntersectionApproach?.(v);
              }
            }
          }
        }
      }

      // Update nearest stop label when player drives
      if (v.isPlayerControlled) {
        let nearest = v.currentStopName;
        let bestD = Infinity;
        for (const st of this.stops) {
          if (st.kind !== v.kind) continue;
          const d = Math.hypot(st.x - v.pos.x, st.z - v.pos.z);
          if (d < bestD) {
            bestD = d;
            nearest = st.name;
          }
        }
        v.currentStopName = nearest;
      }
    }

    // Animate platform commuters waiting, boarding into open tram doors, and stepping back out
    if (this.commuters.length > 0) {
      for (let i = 0; i < this.commuters.length; i++) {
        const c = this.commuters[i];
        const st = this.stops[c.stopIdx];
        if (!st) continue;

        if (c.mode === 'waiting') {
          c.group.visible = true;
          c.group.position.set(c.waitX, 0.24, c.waitZ);
          const sway = Math.sin(this.animPhase * 1.9 + c.phase) * 0.04;
          c.leftLeg.rotation.x = sway;
          c.rightLeg.rotation.x = -sway;

          // Board stopped tram when doors open near this platform
          for (let ti = 0; ti < this.vehicles.length; ti++) {
            const tr = this.vehicles[ti];
            if (tr.kind !== 'tram' || !tr.doorsOpen || tr.doorOpenAmount < 0.35 || Math.abs(tr.speed) > 1.5) continue;
            if (Math.hypot(tr.pos.x - st.x, tr.pos.z - st.z) < 9.2) {
              c.mode = 'boarding';
              c.progress = 0;
              c.targetTram = tr;
              break;
            }
          }
        } else if (c.mode === 'boarding') {
          const tr = c.targetTram;
          if (!tr || !tr.doorsOpen) {
            c.mode = 'waiting';
            c.targetTram = null;
            continue;
          }
          c.progress += dt * 0.95;
          const t = Math.min(1, c.progress);
          const tx = THREE.MathUtils.lerp(c.waitX, tr.pos.x, t * 0.85);
          const tz = THREE.MathUtils.lerp(c.waitZ, tr.pos.z, t * 0.85);
          c.group.position.set(tx, THREE.MathUtils.lerp(0.24, 0.42, t), tz);
          c.group.rotation.y = Math.atan2(tr.pos.x - c.waitX, tr.pos.z - c.waitZ);
          const stride = Math.sin(this.animPhase * 10.5 + c.phase) * 0.55;
          c.leftLeg.rotation.x = stride;
          c.rightLeg.rotation.x = -stride;
          if (t >= 1) {
            c.mode = 'hidden';
            c.group.visible = false;
            c.respawnTimer = 4.2 + Math.random() * 5.5;
          }
        } else if (c.mode === 'hidden') {
          c.group.visible = false;
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.mode = 'alighting';
            c.progress = 0;
            c.group.visible = true;
          }
        } else if (c.mode === 'alighting') {
          c.progress += dt * 0.72;
          const t = Math.min(1, c.progress);
          const startX = c.waitX + c.doorDirX * 1.6;
          const startZ = c.waitZ + c.doorDirZ * 1.6;
          c.group.position.set(
            THREE.MathUtils.lerp(startX, c.waitX, t),
            0.24,
            THREE.MathUtils.lerp(startZ, c.waitZ, t),
          );
          c.group.rotation.y = Math.atan2(-c.doorDirX, -c.doorDirZ);
          const stride = Math.sin(this.animPhase * 8.2 + c.phase) * 0.42;
          c.leftLeg.rotation.x = stride;
          c.rightLeg.rotation.x = -stride;
          if (t >= 1) {
            c.mode = 'waiting';
            c.targetTram = null;
            c.group.rotation.y = Math.atan2(c.doorDirX, c.doorDirZ);
          }
        }
      }
    }
  }

  public updateBusBoarding(
    dt: number,
    buses: Array<{ x: number; z: number; speed: number; isPlayer: boolean }>,
    onPlayerBoard?: (stopName: string) => void,
  ) {
    if (this.busCommuters.length === 0) return;
    for (let i = 0; i < this.busCommuters.length; i++) {
      const c = this.busCommuters[i];
      const st = this.busStops[c.stopIdx];
      if (!st) continue;
      if (c.mode === 'waiting') {
        c.group.visible = true;
        c.group.position.set(c.waitX, 0.24, c.waitZ);
        const sway = Math.sin(this.animPhase * 1.85 + c.phase) * 0.04;
        c.leftLeg.rotation.x = sway;
        c.rightLeg.rotation.x = -sway;

        for (let bi = 0; bi < buses.length; bi++) {
          const b = buses[bi];
          if (Math.abs(b.speed) > 4.8) continue;
          if (Math.hypot(b.x - st.x, b.z - st.z) < 11.5) {
            c.mode = 'boarding';
            c.progress = 0;
            c.targetX = b.x;
            c.targetZ = b.z;
            if (b.isPlayer) onPlayerBoard?.(st.name);
            break;
          }
        }
      } else if (c.mode === 'boarding') {
        c.progress += dt * 1.05;
        const t = Math.min(1, c.progress);
        c.group.position.set(
          THREE.MathUtils.lerp(c.waitX, c.targetX, t * 0.85),
          THREE.MathUtils.lerp(0.24, 0.42, t),
          THREE.MathUtils.lerp(c.waitZ, c.targetZ, t * 0.85),
        );
        c.group.rotation.y = Math.atan2(c.targetX - c.waitX, c.targetZ - c.waitZ);
        const stride = Math.sin(this.animPhase * 10.2 + c.phase) * 0.52;
        c.leftLeg.rotation.x = stride;
        c.rightLeg.rotation.x = -stride;
        if (t >= 1) {
          c.mode = 'hidden';
          c.group.visible = false;
          c.respawnTimer = 4.5 + Math.random() * 5.0;
        }
      } else if (c.mode === 'hidden') {
        c.group.visible = false;
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.mode = 'alighting';
          c.progress = 0;
          c.group.visible = true;
        }
      } else if (c.mode === 'alighting') {
        c.progress += dt * 0.78;
        const t = Math.min(1, c.progress);
        const startX = c.waitX + c.doorDirX * 1.7;
        const startZ = c.waitZ + c.doorDirZ * 1.7;
        c.group.position.set(
          THREE.MathUtils.lerp(startX, c.waitX, t),
          0.24,
          THREE.MathUtils.lerp(startZ, c.waitZ, t),
        );
        c.group.rotation.y = Math.atan2(-c.doorDirX, -c.doorDirZ);
        const stride = Math.sin(this.animPhase * 8.0 + c.phase) * 0.4;
        c.leftLeg.rotation.x = stride;
        c.rightLeg.rotation.x = -stride;
        if (t >= 1) {
          c.mode = 'waiting';
          c.group.rotation.y = Math.atan2(c.doorDirX, c.doorDirZ);
        }
      }
    }
  }

  public getBusStops(): Array<{ name: string; x: number; z: number }> {
    return this.busStops;
  }

  public getActiveSnapshot(): TransitActiveSnapshot | null {
    const v = this.activeVehicle;
    if (!v) return null;
    const loop = v.kind === 'tram' ? this.tramLoops[v.loopIdx] : this.metroLoops[v.loopIdx];
    const sameStops = this.stops.filter((s) => s.lineId === v.lineId);
    const currIdx = sameStops.findIndex((s) => s.name === v.currentStopName);
    const nextStop = sameStops[(currIdx + 1) % Math.max(1, sameStops.length)];
    return {
      kind: v.kind,
      name: v.name,
      speedKmh: Math.round(Math.abs(v.speed) * 3.6),
      stopName: v.currentStopName,
      nextStopName: nextStop?.name ?? '',
      lineColor: loop.color,
      doorsOpen: v.kind === 'tram' ? v.doorsOpen : undefined,
      yaw: v.yaw,
    };
  }

  public getBlips(): TransitHudBlip[] {
    return this.vehicles.map((v) => ({
      id: v.id,
      kind: v.kind,
      x: v.pos.x,
      z: v.pos.z,
      yaw: v.yaw,
      name: v.name,
      isPlayer: v.isPlayerControlled,
    }));
  }

  public getStationBlips(): TransitStationBlip[] {
    return this.stops.map((s) => ({
      x: s.x,
      z: s.z,
      kind: s.kind,
      name: s.name,
    }));
  }

  public dispose() {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (m !== sharedChromeMat) m.dispose();
          });
        } else if (obj.material !== sharedChromeMat) {
          obj.material.dispose();
        }
      }
    });
    this.group.removeFromParent();
  }
}
