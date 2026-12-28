import * as THREE from 'three';
import type { VehicleEntity } from './types';

export type ReplayCamAngle = 'auto' | 'drone' | 'orbit' | 'low' | 'track' | 'overhead' | 'pursuit';
export type ReplayHighlightKind = 'drift' | 'stunt' | 'shootout' | 'pursuit';
export type ReplayFilmFilter = 'clean' | 'vice' | 'noir' | 'action';

export interface ReplayActorSnap {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  inCar: boolean;
  drifting: boolean;
  airborne: boolean;
  nitro: boolean;
  steerAngle: number;
  targetYaw?: number;
}

export interface ReplayVehicleSnap {
  veh: VehicleEntity;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
}

export interface ReplayFrame {
  t: number; // elapsed sample time in seconds
  player: ReplayActorSnap;
  vehicles: ReplayVehicleSnap[];
  highlight?: ReplayHighlightKind;
  shootoutActive: boolean;
  wantedLevel: number;
}

interface SavedTransform {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}

interface SavedLiveState {
  playerFoot: SavedTransform;
  vehicles: Map<VehicleEntity, SavedTransform>;
  camPos: THREE.Vector3;
  camQuat: THREE.Quaternion;
  camFov: number;
}

export interface ReplayContext {
  playerPos: THREE.Vector3;
  playerYaw: number;
  playerPitch: number;
  playerRoll: number;
  playerSpeed: number;
  inCar: boolean;
  drifting: boolean;
  airborne: boolean;
  nitro: boolean;
  steerAngle: number;
  shootoutActive: boolean;
  wantedLevel: number;
  vehicles: VehicleEntity[];
  playerCar: VehicleEntity | null;
  playerFootMesh: THREE.Group;
  camera: THREE.PerspectiveCamera;
  rendererCanvas: HTMLCanvasElement | null;
}

export interface ReplayHighlightMarker {
  norm: number; // 0..1 position on timeline
  kind: ReplayHighlightKind;
  timeSec: number;
}

const MAX_FRAMES = 480; // 24s @ 20 Hz
const SAMPLE_INTERVAL = 0.05; // 20 Hz
const MAX_TRACKED_VEHICLES = 16;

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Rolling ring-buffer cinematic replay & 6-DOF drone director camera.
 * Supports smooth slow-mo scrubbing (0.25x–2x), auto-tagged stunt/drift/shootout highlights,
 * live freeze-frame drone flight, film grade filters, and real WebM clip recording.
 */
export class ReplayDirector {
  private frames: ReplayFrame[] = [];
  private sampleAccum = 0;
  private recClock = 0;
  private pendingHighlight: ReplayHighlightKind | null = null;
  private lastHighlightAt: Record<ReplayHighlightKind, number> = {
    drift: -10,
    stunt: -10,
    shootout: -10,
    pursuit: -10,
  };

  // Modes
  private replayActive = false;
  private droneLiveActive = false;
  private freezeLive = false;
  private playing = true;
  private loop = true;
  private playbackSpeed = 0.5;
  private playhead = 0; // seconds relative to frames[0].t
  private angle: ReplayCamAngle = 'auto';
  private filter: ReplayFilmFilter = 'clean';
  private cleanView = false;

  // Auto-director & camera state
  private savedLive: SavedLiveState | null = null;
  private autoCutTimer = 0;
  private autoCutIdx = 0;
  private orbitYaw = 0.85;
  private orbitPitch = 0.28;
  private orbitDist = 9.2;
  private trackAnchor = new THREE.Vector3();
  private trackAnchorValid = false;

  // 6-DOF Drone state
  private dronePos = new THREE.Vector3();
  private droneVel = new THREE.Vector3();
  private droneYaw = 0;
  private dronePitch = -0.18;
  private droneRoll = 0;
  private droneFov = 58;
  private droneDragActive = false;
  private lastDragX = 0;
  private lastDragY = 0;

  // WebM MediaRecorder state
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecordingClip = false;
  private recClipStartAt = 0;

  // Reusable math temporaries
  private _camTarget = new THREE.Vector3();
  private _lookTarget = new THREE.Vector3();
  private _focusPos = new THREE.Vector3();
  private _focusYaw = 0;
  private _focusSpeed = 0;
  private _focusDrifting = false;
  private _focusAirborne = false;
  private _focusShootout = false;
  private _focusWanted = 0;
  private _focusSteer = 0;
  private _focusInCar = false;
  private _focusCopPos = new THREE.Vector3();
  private _focusCopYaw = 0;
  private _focusHasCop = false;
  private _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  // Lightweight Director HUD overlay
  private root: HTMLDivElement;
  private filterOverlay: HTMLDivElement;
  private topBar: HTMLDivElement;
  private modeBadge: HTMLSpanElement;
  private angleLabel: HTMLSpanElement;
  private recBtn: HTMLButtonElement;
  private bottomBar: HTMLDivElement;
  private scrubberWrap: HTMLDivElement;
  private scrubberInput: HTMLInputElement;
  private markersLayer: HTMLDivElement;
  private timeReadout: HTMLSpanElement;
  private playBtn: HTMLButtonElement;
  private freezeBtn: HTMLButtonElement;
  private loopBtn: HTMLButtonElement;
  private angleBtns = new Map<ReplayCamAngle, HTMLButtonElement>();
  private speedBtns = new Map<number, HTMLButtonElement>();
  private filterBtns = new Map<ReplayFilmFilter, HTMLButtonElement>();
  private keyHint: HTMLDivElement;

  private activeCanvas: HTMLCanvasElement | null = null;
  private lastCamera: THREE.PerspectiveCamera | null = null;
  private onExitCallback: (() => void) | null = null;

  constructor(onExit?: () => void) {
    this.onExitCallback = onExit ?? null;

    // Live film color-grade vignette/filter layer (sits beneath director controls)
    this.filterOverlay = document.createElement('div');
    this.filterOverlay.style.cssText = `
      display: none;
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 42;
      transition: background 220ms ease;
    `;
    document.body.appendChild(this.filterOverlay);

    this.root = document.createElement('div');
    this.root.style.cssText = `
      display: none;
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 46;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      color: #eef4ff;
      user-select: none;
    `;

    // Top Director Bar (letterbox strip + angle title + REC + exit)
    this.topBar = document.createElement('div');
    this.topBar.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 54px;
      padding: 0 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: linear-gradient(180deg, rgba(6, 9, 15, 0.92) 0%, rgba(6, 9, 15, 0.62) 72%, rgba(6, 9, 15, 0) 100%);
      pointer-events: auto;
    `;

    const leftMeta = document.createElement('div');
    leftMeta.style.cssText = 'display:flex;align-items:center;gap:10px;';
    this.modeBadge = document.createElement('span');
    this.modeBadge.textContent = 'POWTÓRKA';
    this.modeBadge.style.cssText = `
      padding: 4px 10px;
      border-radius: 5px;
      background: rgba(255, 72, 118, 0.22);
      border: 1px solid rgba(255, 72, 118, 0.72);
      color: #ff80a0;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.14em;
    `;
    this.angleLabel = document.createElement('span');
    this.angleLabel.textContent = 'AUTO REŻYSER';
    this.angleLabel.style.cssText = `
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.11em;
      color: #dce9ff;
      text-shadow: 0 1px 4px rgba(0,0,0,0.8);
    `;
    leftMeta.append(this.modeBadge, this.angleLabel);

    const rightActions = document.createElement('div');
    rightActions.style.cssText = 'display:flex;align-items:center;gap:8px;';

    this.recBtn = this.makeBtn('● NAGRAJ .WEBM', () => this.toggleClipRecording());
    this.recBtn.style.borderColor = 'rgba(255, 78, 92, 0.7)';
    this.recBtn.style.color = '#ff8b96';

    const cleanBtn = this.makeBtn('CZYSTY WIDOK [H]', () => {
      this.cleanView = !this.cleanView;
      this.syncChromeVisibility();
    });
    const closeBtn = this.makeBtn('WYJDŹ [ESC]', () => this.exit());
    closeBtn.style.borderColor = 'rgba(255,255,255,0.45)';
    rightActions.append(this.recBtn, cleanBtn, closeBtn);
    this.topBar.append(leftMeta, rightActions);

    // Bottom Director Control Dock
    this.bottomBar = document.createElement('div');
    this.bottomBar.style.cssText = `
      position: absolute;
      left: 50%;
      bottom: 14px;
      transform: translateX(-50%);
      width: min(940px, calc(100vw - 24px));
      padding: 10px 14px 11px;
      border-radius: 12px;
      background: rgba(8, 12, 20, 0.92);
      border: 1px solid rgba(110, 198, 255, 0.34);
      box-shadow: 0 10px 36px rgba(0, 0, 0, 0.56);
      pointer-events: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    `;

    // Timeline scrubber row with highlight markers
    const scrubRow = document.createElement('div');
    scrubRow.style.cssText = 'display:flex;align-items:center;gap:10px;';

    this.playBtn = this.makeBtn('⏸ PAUZA', () => {
      if (this.droneLiveActive) {
        this.freezeLive = !this.freezeLive;
      } else {
        this.playing = !this.playing;
      }
      this.syncUI();
    });
    this.playBtn.style.minWidth = '86px';

    this.freezeBtn = this.makeBtn('KLATKA-STOP', () => {
      this.freezeLive = !this.freezeLive;
      this.syncUI();
    });
    this.freezeBtn.style.display = 'none';

    const prevHlBtn = this.makeBtn('⏮', () => this.jumpHighlight(-1));
    prevHlBtn.title = 'Poprzednia akcja';
    prevHlBtn.style.padding = '5px 8px';

    const nextHlBtn = this.makeBtn('⏭', () => this.jumpHighlight(1));
    nextHlBtn.title = 'Następna akcja';
    nextHlBtn.style.padding = '5px 8px';

    this.scrubberWrap = document.createElement('div');
    this.scrubberWrap.style.cssText = 'position:relative;flex:1;height:22px;display:flex;align-items:center;';

    this.markersLayer = document.createElement('div');
    this.markersLayer.style.cssText = `
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      height: 6px;
      pointer-events: none;
    `;

    this.scrubberInput = document.createElement('input');
    this.scrubberInput.type = 'range';
    this.scrubberInput.min = '0';
    this.scrubberInput.max = '1000';
    this.scrubberInput.value = '0';
    this.scrubberInput.style.cssText = `
      width: 100%;
      margin: 0;
      cursor: pointer;
      accent-color: #38c8ff;
      position: relative;
      top: 3px;
    `;
    this.scrubberInput.addEventListener('input', () => {
      if (!this.replayActive || this.frames.length < 2) return;
      const dur = this.getDuration();
      this.playhead = (Number(this.scrubberInput.value) / 1000) * dur;
      this.playing = false;
      this.syncUI();
    });
    this.scrubberWrap.append(this.markersLayer, this.scrubberInput);

    this.timeReadout = document.createElement('span');
    this.timeReadout.textContent = '00.0 / 00.0s';
    this.timeReadout.style.cssText = `
      font-size: 11px;
      font-variant-numeric: tabular-nums;
      color: #9dc8ff;
      min-width: 82px;
      text-align: right;
    `;

    this.loopBtn = this.makeBtn('PĘTLA', () => {
      this.loop = !this.loop;
      this.syncUI();
    });

    scrubRow.append(this.playBtn, this.freezeBtn, prevHlBtn, nextHlBtn, this.scrubberWrap, this.timeReadout, this.loopBtn);

    // Controls row: Camera angles + Playback speed + Film grade filter
    const ctrlRow = document.createElement('div');
    ctrlRow.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;';

    const camGroup = document.createElement('div');
    camGroup.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;align-items:center;';
    const angles: Array<{ id: ReplayCamAngle; label: string }> = [
      { id: 'auto', label: '1 AUTO' },
      { id: 'drone', label: '2 DRON' },
      { id: 'orbit', label: '3 ORBITA' },
      { id: 'low', label: '4 NISKO' },
      { id: 'track', label: '5 STATYW' },
      { id: 'overhead', label: '6 ŚMIGŁOWIEC' },
      { id: 'pursuit', label: '7 POŚCIG' },
    ];
    for (const a of angles) {
      const btn = this.makeBtn(a.label, () => this.setAngle(a.id));
      btn.style.padding = '4px 8px';
      btn.style.fontSize = '10px';
      this.angleBtns.set(a.id, btn);
      camGroup.appendChild(btn);
    }

    const speedGroup = document.createElement('div');
    speedGroup.style.cssText = 'display:flex;gap:4px;align-items:center;';
    for (const spd of [0.25, 0.5, 1.0, 2.0]) {
      const btn = this.makeBtn(`${spd}×`, () => {
        this.playbackSpeed = spd;
        this.syncUI();
      });
      btn.style.padding = '4px 7px';
      btn.style.fontSize = '10px';
      this.speedBtns.set(spd, btn);
      speedGroup.appendChild(btn);
    }

    const filterGroup = document.createElement('div');
    filterGroup.style.cssText = 'display:flex;gap:4px;align-items:center;';
    const filters: Array<{ id: ReplayFilmFilter; label: string }> = [
      { id: 'clean', label: 'STD' },
      { id: 'vice', label: 'VICE' },
      { id: 'noir', label: 'NOIR' },
      { id: 'action', label: 'KINO' },
    ];
    for (const f of filters) {
      const btn = this.makeBtn(f.label, () => this.setFilter(f.id));
      btn.style.padding = '4px 7px';
      btn.style.fontSize = '10px';
      this.filterBtns.set(f.id, btn);
      filterGroup.appendChild(btn);
    }

    ctrlRow.append(camGroup, speedGroup, filterGroup);

    this.keyHint = document.createElement('div');
    this.keyHint.textContent =
      'DRON: [WASD] Lot • [SPACJA/E] Góra • [Q/SHIFT] Dół • Przeciągnij myszą = Obrót • Kółko = Zoom/FOV • [1–7] Kamery • [H] Czysty widok';
    this.keyHint.style.cssText = `
      font-size: 10px;
      color: rgba(190, 214, 245, 0.72);
      text-align: center;
      letter-spacing: 0.04em;
    `;

    this.bottomBar.append(scrubRow, ctrlRow, this.keyHint);
    this.root.append(this.topBar, this.bottomBar);
    document.body.appendChild(this.root);

    this.syncUI();
  }

  private makeBtn(label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = `
      background: rgba(20, 28, 42, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.24);
      color: #eaf2ff;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.07em;
      padding: 5px 10px;
      border-radius: 6px;
      cursor: pointer;
    `;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  public isActive(): boolean {
    return this.replayActive || this.droneLiveActive;
  }

  public isReplayActive(): boolean {
    return this.replayActive;
  }

  public isDroneLiveActive(): boolean {
    return this.droneLiveActive;
  }

  public isWorldFrozen(): boolean {
    return this.replayActive || (this.droneLiveActive && this.freezeLive);
  }

  public hasFrames(): boolean {
    return this.frames.length >= 4;
  }

  public markHighlight(kind: ReplayHighlightKind) {
    if (this.replayActive) return;
    if (this.recClock - this.lastHighlightAt[kind] < 2.2) return;
    this.pendingHighlight = kind;
    this.lastHighlightAt[kind] = this.recClock;
  }

  /** Samples live gameplay into the rolling 24s ring buffer at 20 Hz. */
  public recordSample(dt: number, ctx: ReplayContext) {
    if (this.replayActive || (this.droneLiveActive && this.freezeLive)) return;
    this.activeCanvas = ctx.rendererCanvas;
    this.recClock += dt;
    this.sampleAccum += dt;

    // Auto-detect epic highlights continuously
    if (ctx.drifting && Math.abs(ctx.playerSpeed) > 7.5) this.markHighlight('drift');
    if (ctx.airborne) this.markHighlight('stunt');
    if (ctx.shootoutActive) this.markHighlight('shootout');
    else if (ctx.wantedLevel >= 2 && Math.abs(ctx.playerSpeed) > 12) this.markHighlight('pursuit');

    if (this.sampleAccum < SAMPLE_INTERVAL) return;
    this.sampleAccum -= SAMPLE_INTERVAL;

    // Snapshot up to 16 nearest vehicles (prioritizing police cruisers!)
    const px = ctx.playerPos.x;
    const pz = ctx.playerPos.z;
    const candidates: Array<{ veh: VehicleEntity; score: number }> = [];
    for (let i = 0; i < ctx.vehicles.length; i++) {
      const v = ctx.vehicles[i];
      const d = Math.hypot(v.pos.x - px, v.pos.z - pz);
      if (d > 145 && v !== ctx.playerCar) continue;
      const prio = v === ctx.playerCar ? -1000 : v.isPolice ? d - 45 : d;
      candidates.push({ veh: v, score: prio });
    }
    candidates.sort((a, b) => a.score - b.score);
    const vehSnaps: ReplayVehicleSnap[] = [];
    const limit = Math.min(MAX_TRACKED_VEHICLES, candidates.length);
    for (let i = 0; i < limit; i++) {
      const v = candidates[i].veh;
      vehSnaps.push({
        veh: v,
        x: v.pos.x,
        y: v.pos.y,
        z: v.pos.z,
        yaw: v.yaw,
        pitch: v.mesh.rotation.x,
        roll: v.mesh.rotation.z,
        speed: v.speed,
      });
    }

    this.frames.push({
      t: this.recClock,
      player: {
        x: px,
        y: ctx.playerPos.y,
        z: pz,
        yaw: ctx.playerYaw,
        pitch: ctx.playerPitch,
        roll: ctx.playerRoll,
        speed: ctx.playerSpeed,
        inCar: ctx.inCar,
        drifting: ctx.drifting,
        airborne: ctx.airborne,
        nitro: ctx.nitro,
        steerAngle: ctx.steerAngle,
      },
      vehicles: vehSnaps,
      highlight: this.pendingHighlight ?? undefined,
      shootoutActive: ctx.shootoutActive,
      wantedLevel: ctx.wantedLevel,
    });
    this.pendingHighlight = null;

    if (this.frames.length > MAX_FRAMES) {
      this.frames.shift();
    }
  }

  public openReplay(ctx: ReplayContext): boolean {
    if (this.replayActive) {
      this.exit();
      return false;
    }
    if (this.frames.length < 4) return false;
    this.droneLiveActive = false;
    this.freezeLive = false;
    this.replayActive = true;
    this.activeCanvas = ctx.rendererCanvas;
    this.playing = true;
    this.angle = 'auto';
    this.cleanView = false;
    this.autoCutTimer = 0;
    this.autoCutIdx = 0;
    this.trackAnchorValid = false;

    // Save exact live transforms so exiting restores gameplay cleanly with zero desync
    const vehMap = new Map<VehicleEntity, SavedTransform>();
    for (const v of ctx.vehicles) {
      vehMap.set(v, {
        x: v.pos.x,
        y: v.pos.y,
        z: v.pos.z,
        rx: v.mesh.rotation.x,
        ry: v.mesh.rotation.y,
        rz: v.mesh.rotation.z,
      });
    }
    this.savedLive = {
      playerFoot: {
        x: ctx.playerFootMesh.position.x,
        y: ctx.playerFootMesh.position.y,
        z: ctx.playerFootMesh.position.z,
        rx: ctx.playerFootMesh.rotation.x,
        ry: ctx.playerFootMesh.rotation.y,
        rz: ctx.playerFootMesh.rotation.z,
      },
      vehicles: vehMap,
      camPos: ctx.camera.position.clone(),
      camQuat: ctx.camera.quaternion.clone(),
      camFov: ctx.camera.fov,
    };

    // Start playhead near the latest highlight (or last 10 seconds)
    const dur = this.getDuration();
    const hls = this.getHighlights();
    if (hls.length > 0) {
      const latest = hls[hls.length - 1];
      this.playhead = Math.max(0, latest.timeSec - 2.2);
    } else {
      this.playhead = Math.max(0, dur - 10);
    }

    this.initDroneFromCamera(ctx.camera);
    this.rebuildMarkers();
    this.root.style.display = 'block';
    this.applyFilterStyle();
    this.syncChromeVisibility();
    this.syncUI();
    return true;
  }

  public toggleLiveDrone(ctx: ReplayContext): boolean {
    if (this.droneLiveActive) {
      this.exit();
      return false;
    }
    if (this.replayActive) {
      this.exit();
    }
    this.activeCanvas = ctx.rendererCanvas;
    this.droneLiveActive = true;
    this.replayActive = false;
    this.freezeLive = false;
    this.angle = 'drone';
    this.cleanView = false;
    this.savedLive = {
      playerFoot: {
        x: ctx.playerFootMesh.position.x,
        y: ctx.playerFootMesh.position.y,
        z: ctx.playerFootMesh.position.z,
        rx: ctx.playerFootMesh.rotation.x,
        ry: ctx.playerFootMesh.rotation.y,
        rz: ctx.playerFootMesh.rotation.z,
      },
      vehicles: new Map(),
      camPos: ctx.camera.position.clone(),
      camQuat: ctx.camera.quaternion.clone(),
      camFov: ctx.camera.fov,
    };
    this.initDroneFromCamera(ctx.camera);
    this.root.style.display = 'block';
    this.applyFilterStyle();
    this.syncChromeVisibility();
    this.syncUI();
    return true;
  }

  public exit() {
    if (this.isRecordingClip) {
      this.stopClipRecording();
    }
    const wasActive = this.replayActive || this.droneLiveActive;
    this.replayActive = false;
    this.droneLiveActive = false;
    this.freezeLive = false;
    this.droneDragActive = false;
    this.cleanView = false;
    this.root.style.display = 'none';
    this.filterOverlay.style.display = 'none';

    if (wasActive && this.onExitCallback) {
      this.onExitCallback();
    }
    if (this.savedLive) {
      this.savedLive = null;
    }
  }

  /** Restores exact saved live transforms for vehicles, player foot mesh, and camera on replay exit. */
  public restoreLiveState(ctx: ReplayContext) {
    if (!this.savedLive) return;
    const pf = this.savedLive.playerFoot;
    ctx.playerFootMesh.position.set(pf.x, pf.y, pf.z);
    ctx.playerFootMesh.rotation.set(pf.rx, pf.ry, pf.rz);
    for (const [veh, t] of this.savedLive.vehicles.entries()) {
      veh.mesh.position.set(t.x, t.y, t.z);
      veh.mesh.rotation.set(t.rx, t.ry, t.rz);
    }
    ctx.camera.position.copy(this.savedLive.camPos);
    ctx.camera.quaternion.copy(this.savedLive.camQuat);
    ctx.camera.fov = this.savedLive.camFov;
    ctx.camera.updateProjectionMatrix();
  }

  private initDroneFromCamera(cam: THREE.PerspectiveCamera) {
    this.dronePos.copy(cam.position);
    this.droneVel.set(0, 0, 0);
    this._euler.setFromQuaternion(cam.quaternion, 'YXZ');
    this.droneYaw = this._euler.y;
    this.dronePitch = THREE.MathUtils.clamp(this._euler.x, -1.25, 1.15);
    this.droneRoll = 0;
    this.droneFov = THREE.MathUtils.clamp(cam.fov, 26, 86);
  }

  public setAngle(angle: ReplayCamAngle) {
    const prev = this.angle;
    this.angle = angle;
    this.trackAnchorValid = false;
    if (angle === 'drone' && prev !== 'drone') {
      if (this.lastCamera) {
        this.initDroneFromCamera(this.lastCamera);
      } else {
        this.droneVel.set(0, 0, 0);
      }
    }
    this.syncUI();
  }

  public setFilter(filter: ReplayFilmFilter) {
    this.filter = filter;
    this.applyFilterStyle();
    this.syncUI();
  }

  public cycleFilter() {
    const order: ReplayFilmFilter[] = ['clean', 'vice', 'noir', 'action'];
    this.setFilter(order[(order.indexOf(this.filter) + 1) % order.length]);
  }

  public getHighlights(): ReplayHighlightMarker[] {
    if (this.frames.length < 2) return [];
    const t0 = this.frames[0].t;
    const dur = Math.max(0.1, this.frames[this.frames.length - 1].t - t0);
    const out: ReplayHighlightMarker[] = [];
    for (const f of this.frames) {
      if (f.highlight) {
        out.push({
          norm: THREE.MathUtils.clamp((f.t - t0) / dur, 0, 1),
          kind: f.highlight,
          timeSec: f.t - t0,
        });
      }
    }
    return out;
  }

  public jumpHighlight(dir: 1 | -1) {
    if (!this.replayActive) return;
    const hls = this.getHighlights();
    if (hls.length === 0) return;
    if (dir > 0) {
      const next = hls.find((h) => h.timeSec > this.playhead + 0.6) ?? hls[0];
      this.playhead = Math.max(0, next.timeSec - 1.2);
    } else {
      const prevs = hls.filter((h) => h.timeSec < this.playhead - 1.4);
      const prev = prevs.length > 0 ? prevs[prevs.length - 1] : hls[hls.length - 1];
      this.playhead = Math.max(0, prev.timeSec - 1.2);
    }
    this.syncUI();
  }

  public getDuration(): number {
    if (this.frames.length < 2) return 0;
    return Math.max(0.05, this.frames[this.frames.length - 1].t - this.frames[0].t);
  }

  public handleKeyDown(k: string): boolean {
    if (!this.isActive()) return false;
    if (k === 'escape' || (k === 'i' && this.replayActive) || (k === 'f2' && this.droneLiveActive)) {
      this.exit();
      return true;
    }
    if (k === 'h') {
      this.cleanView = !this.cleanView;
      this.syncChromeVisibility();
      return true;
    }
    if (k === 'f') {
      this.cycleFilter();
      return true;
    }
    if (k === 'r') {
      this.toggleClipRecording();
      return true;
    }
    if (k === '1') { this.setAngle('auto'); return true; }
    if (k === '2') { this.setAngle('drone'); return true; }
    if (k === '3') { this.setAngle('orbit'); return true; }
    if (k === '4') { this.setAngle('low'); return true; }
    if (k === '5') { this.setAngle('track'); return true; }
    if (k === '6') { this.setAngle('overhead'); return true; }
    if (k === '7') { this.setAngle('pursuit'); return true; }
    if (k === ' ') {
      if (this.angle !== 'drone') {
        if (this.replayActive) this.playing = !this.playing;
        else if (this.droneLiveActive) this.freezeLive = !this.freezeLive;
        this.syncUI();
        return true;
      }
      // In drone mode Space is used to ascend! Let game loop consume it.
      return false;
    }
    if (this.replayActive && (k === 'arrowleft' || k === 'arrowright')) {
      this.playing = false;
      this.playhead = THREE.MathUtils.clamp(
        this.playhead + (k === 'arrowright' ? 0.5 : -0.5),
        0,
        this.getDuration(),
      );
      this.syncUI();
      return true;
    }
    if (this.replayActive && (k === '[' || k === ']')) {
      const speeds = [0.25, 0.5, 1.0, 2.0];
      const idx = speeds.indexOf(this.playbackSpeed);
      const nextIdx = THREE.MathUtils.clamp(idx + (k === ']' ? 1 : -1), 0, speeds.length - 1);
      this.playbackSpeed = speeds[nextIdx];
      this.syncUI();
      return true;
    }
    return false;
  }

  public handlePointerDown(e: MouseEvent): boolean {
    if (!this.isActive()) return false;
    if (e.target !== this.activeCanvas && (e.target instanceof HTMLElement && this.root.contains(e.target))) {
      return false;
    }
    this.droneDragActive = true;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    return true;
  }

  public handlePointerMove(e: MouseEvent): boolean {
    if (!this.isActive() || !this.droneDragActive) return false;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    if (this.angle === 'drone') {
      this.droneYaw -= dx * 0.0042;
      this.dronePitch = THREE.MathUtils.clamp(this.dronePitch - dy * 0.0038, -1.35, 1.25);
    } else if (this.angle === 'orbit') {
      this.orbitYaw -= dx * 0.0065;
      this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.005, 0.04, 1.25);
    }
    return true;
  }

  public handlePointerUp() {
    this.droneDragActive = false;
  }

  public handleWheel(e: WheelEvent): boolean {
    if (!this.isActive()) return false;
    if (this.angle === 'drone') {
      this.droneFov = THREE.MathUtils.clamp(this.droneFov + e.deltaY * 0.025, 24, 88);
    } else {
      this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + e.deltaY * 0.008, 4.0, 32.0);
    }
    return true;
  }

  /**
   * Advances replay playback & updates world poses + cinematic/drone camera every frame.
   * Uses unscaledDt so drone flight and slow-mo scrubbing stay buttery smooth even when paused!
   */
  public update(unscaledDt: number, keys: Record<string, boolean>, ctx: ReplayContext): boolean {
    if (!this.isActive()) return false;
    const cam = ctx.camera;
    this.lastCamera = cam;

    if (this.replayActive && this.frames.length >= 2) {
      const dur = this.getDuration();
      if (this.playing) {
        this.playhead += unscaledDt * this.playbackSpeed;
        if (this.playhead >= dur) {
          if (this.loop) {
            this.playhead = 0;
            this.trackAnchorValid = false;
          } else {
            this.playhead = dur;
            this.playing = false;
          }
        }
      }

      // Find surrounding frames & interpolate
      const tAbs = this.frames[0].t + this.playhead;
      let idx = 0;
      for (let i = 0; i < this.frames.length - 1; i++) {
        if (this.frames[i + 1].t >= tAbs) {
          idx = i;
          break;
        }
        idx = i;
      }
      const f0 = this.frames[idx];
      const f1 = this.frames[Math.min(this.frames.length - 1, idx + 1)];
      const span = Math.max(0.0001, f1.t - f0.t);
      const alpha = THREE.MathUtils.clamp((tAbs - f0.t) / span, 0, 1);

      this._focusPos.set(
        THREE.MathUtils.lerp(f0.player.x, f1.player.x, alpha),
        THREE.MathUtils.lerp(f0.player.y, f1.player.y, alpha),
        THREE.MathUtils.lerp(f0.player.z, f1.player.z, alpha),
      );
      this._focusYaw = lerpAngle(f0.player.yaw, f1.player.yaw, alpha);
      this._focusSpeed = THREE.MathUtils.lerp(f0.player.speed, f1.player.speed, alpha);
      this._focusDrifting = f0.player.drifting || f1.player.drifting;
      this._focusAirborne = f0.player.airborne || f1.player.airborne;
      this._focusShootout = f0.shootoutActive || f1.shootoutActive;
      this._focusWanted = Math.max(f0.wantedLevel, f1.wantedLevel);
      this._focusSteer = THREE.MathUtils.lerp(f0.player.steerAngle, f1.player.steerAngle, alpha);
      this._focusInCar = f0.player.inCar;
      this._focusHasCop = false;
      let nearestCopDist = 90;

      // Apply interpolated vehicle poses & find closest pursuing police cruiser
      const f1Map = new Map<VehicleEntity, ReplayVehicleSnap>();
      for (const vs of f1.vehicles) f1Map.set(vs.veh, vs);
      for (const v0 of f0.vehicles) {
        const v1 = f1Map.get(v0.veh) ?? v0;
        const vx = THREE.MathUtils.lerp(v0.x, v1.x, alpha);
        const vy = THREE.MathUtils.lerp(v0.y, v1.y, alpha);
        const vz = THREE.MathUtils.lerp(v0.z, v1.z, alpha);
        const vyaw = lerpAngle(v0.yaw, v1.yaw, alpha);
        v0.veh.mesh.position.set(vx, vy, vz);
        v0.veh.mesh.rotation.set(
          lerpAngle(v0.pitch, v1.pitch, alpha),
          vyaw,
          lerpAngle(v0.roll, v1.roll, alpha),
        );
        if (v0.veh.isPolice && v0.veh !== ctx.playerCar) {
          const dCop = Math.hypot(vx - this._focusPos.x, vz - this._focusPos.z);
          if (dCop < nearestCopDist && dCop > 2.5) {
            nearestCopDist = dCop;
            this._focusCopPos.set(vx, vy, vz);
            this._focusCopYaw = vyaw;
            this._focusHasCop = true;
          }
        }
      }

      if (!f0.player.inCar) {
        ctx.playerFootMesh.position.copy(this._focusPos);
        ctx.playerFootMesh.rotation.set(
          lerpAngle(f0.player.pitch, f1.player.pitch, alpha),
          this._focusYaw,
          lerpAngle(f0.player.roll, f1.player.roll, alpha),
        );
      }

      // Update scrubber & time readout
      this.scrubberInput.value = String(Math.round((this.playhead / Math.max(0.05, dur)) * 1000));
      this.timeReadout.textContent = `${this.playhead.toFixed(1)} / ${dur.toFixed(1)}s`;
    } else {
      // Live Drone mode tracks live player
      this._focusPos.copy(ctx.playerPos);
      this._focusYaw = ctx.playerYaw;
      this._focusSpeed = ctx.playerSpeed;
      this._focusDrifting = ctx.drifting;
      this._focusAirborne = ctx.airborne;
      this._focusShootout = ctx.shootoutActive;
      this._focusWanted = ctx.wantedLevel;
      this._focusSteer = ctx.steerAngle;
      this._focusInCar = ctx.inCar;
      this._focusHasCop = false;
      let nearestCopDist = 90;
      for (const v of ctx.vehicles) {
        if (!v.isPolice || v === ctx.playerCar) continue;
        const dCop = Math.hypot(v.pos.x - this._focusPos.x, v.pos.z - this._focusPos.z);
        if (dCop < nearestCopDist && dCop > 2.5) {
          nearestCopDist = dCop;
          this._focusCopPos.copy(v.pos);
          this._focusCopYaw = v.yaw;
          this._focusHasCop = true;
        }
      }
    }

    // Update recording duration badge
    if (this.isRecordingClip) {
      const recSec = (performance.now() - this.recClipStartAt) * 0.001;
      this.recBtn.textContent = `■ STOP ${recSec.toFixed(1)}s`;
    }

    // Position camera according to selected angle
    const now = performance.now() * 0.001;
    let targetFov = 58;
    let targetRoll = 0;

    if (this.angle === 'drone') {
      const fwdX = -Math.sin(this.droneYaw);
      const fwdZ = -Math.cos(this.droneYaw);
      const rightX = Math.cos(this.droneYaw);
      const rightZ = -Math.sin(this.droneYaw);
      let moveX = 0;
      let moveY = 0;
      let moveZ = 0;
      if (keys['w'] || keys['arrowup']) { moveX += fwdX; moveZ += fwdZ; }
      if (keys['s'] || keys['arrowdown']) { moveX -= fwdX; moveZ -= fwdZ; }
      if (keys['d'] || keys['arrowright']) { moveX += rightX; moveZ += rightZ; }
      if (keys['a'] || keys['arrowleft']) { moveX -= rightX; moveZ -= rightZ; }
      if (keys[' '] || keys['e']) moveY += 1;
      if (keys['q'] || keys['shift']) moveY -= 1;

      const mLen = Math.hypot(moveX, moveY, moveZ);
      const droneSpd = keys['control'] ? 52 : 24;
      const desiredVx = mLen > 0.01 ? (moveX / mLen) * droneSpd : 0;
      const desiredVy = mLen > 0.01 ? (moveY / mLen) * droneSpd : 0;
      const desiredVz = mLen > 0.01 ? (moveZ / mLen) * droneSpd : 0;
      const damp = 1 - Math.exp(-7.5 * unscaledDt);
      this.droneVel.x = THREE.MathUtils.lerp(this.droneVel.x, desiredVx, damp);
      this.droneVel.y = THREE.MathUtils.lerp(this.droneVel.y, desiredVy, damp);
      this.droneVel.z = THREE.MathUtils.lerp(this.droneVel.z, desiredVz, damp);

      this.dronePos.addScaledVector(this.droneVel, unscaledDt);
      this.dronePos.y = THREE.MathUtils.clamp(this.dronePos.y, 0.75, 220);

      // Subtle cinema bank when strafing sideways
      const strafeDot = this.droneVel.x * rightX + this.droneVel.z * rightZ;
      this.droneRoll = THREE.MathUtils.damp(this.droneRoll, -strafeDot * 0.0045, 7, unscaledDt);

      cam.position.copy(this.dronePos);
      this._euler.set(this.dronePitch, this.droneYaw, this.droneRoll, 'YXZ');
      cam.quaternion.setFromEuler(this._euler);
      cam.fov = THREE.MathUtils.damp(cam.fov, this.droneFov, 9, unscaledDt);
      cam.updateProjectionMatrix();
      this.angleLabel.textContent = this.freezeLive
        ? `DRON 6-DOF • KLATKA-STOP • ${Math.round(this.droneFov)}°`
        : `DRON 6-DOF • ${Math.round(this.droneFov)}°`;
      return true;
    }

    if (this.angle === 'auto') {
      this.autoCutTimer += unscaledDt;
      const cutSpan = this._focusWanted >= 1 ? 3.1 : 3.6;
      if (this.autoCutTimer > cutSpan) {
        this.autoCutTimer = 0;
        this.autoCutIdx = (this.autoCutIdx + 1) % 4;
        this.trackAnchorValid = false;
      }
      const mode: 'orbit' | 'low' | 'track' | 'overhead' | 'pursuit' = this._focusAirborne
        ? this.autoCutIdx % 2 === 0
          ? 'low'
          : 'orbit'
        : this._focusWanted >= 1 && this._focusHasCop
          ? (['pursuit', 'track', 'low', 'overhead'] as const)[this.autoCutIdx]
          : this._focusDrifting
            ? this.autoCutIdx % 2 === 0
              ? 'low'
              : 'orbit'
            : this._focusShootout
              ? this.autoCutIdx % 2 === 0
                ? 'orbit'
                : 'overhead'
              : (['low', 'orbit', 'track', 'overhead'] as const)[this.autoCutIdx];

      this.applyPresetCamera(mode, now, unscaledDt, cam);
      const tag = this._focusAirborne
        ? 'SKOK SLOW-MO'
        : this._focusWanted >= 1
          ? `POŚCIG ★${this._focusWanted}`
          : this._focusDrifting
            ? 'DRIFT'
            : this._focusShootout
              ? 'STRZELANINA'
              : 'AUTO';
      const modePl: Record<typeof mode, string> = {
        orbit: 'ORBITA',
        low: 'NISKO',
        track: 'STATYW',
        overhead: 'ŚMIGŁOWIEC',
        pursuit: 'POŚCIG',
      };
      this.angleLabel.textContent = `${tag} • ${modePl[mode]}`;
      return true;
    }

    this.applyPresetCamera(this.angle, now, unscaledDt, cam);
    const presetNames: Record<Exclude<ReplayCamAngle, 'auto' | 'drone'>, string> = {
      orbit: 'ORBITA 360°',
      low: 'NISKI ASFALT',
      track: 'STATYW ŚLEDZĄCY',
      overhead: 'Z GÓRY / ŚMIGŁOWIEC',
      pursuit: 'POŚCIG • ZDERZAK RADIOWOZU',
    };
    this.angleLabel.textContent = presetNames[this.angle];
    void targetFov;
    void targetRoll;
    return true;
  }

  private applyPresetCamera(
    preset: 'orbit' | 'low' | 'track' | 'overhead' | 'pursuit',
    now: number,
    dt: number,
    cam: THREE.PerspectiveCamera,
  ) {
    const p = this._focusPos;
    const yaw = this._focusYaw;
    const speedRatio = Math.min(1, Math.abs(this._focusSpeed) / 48);
    let targetFov = 56;
    let targetRoll = 0;

    if (preset === 'pursuit') {
      if (this._focusHasCop) {
        // Dramatic police-cruiser hood/bumper chase cam framing both the flashing cop car & fleeing player!
        const dx = p.x - this._focusCopPos.x;
        const dz = p.z - this._focusCopPos.z;
        const chaseYaw = Math.atan2(dx, dz);
        const sideRightX = Math.cos(chaseYaw);
        const sideRightZ = -Math.sin(chaseYaw);
        this._camTarget.set(
          this._focusCopPos.x - Math.sin(chaseYaw) * 4.8 + sideRightX * 1.45,
          Math.max(1.25, this._focusCopPos.y + 1.85),
          this._focusCopPos.z - Math.cos(chaseYaw) * 4.8 + sideRightZ * 1.45,
        );
        this._lookTarget.set(
          THREE.MathUtils.lerp(this._focusCopPos.x, p.x, 0.78),
          p.y + 1.05,
          THREE.MathUtils.lerp(this._focusCopPos.z, p.z, 0.78),
        );
        targetFov = 50 + speedRatio * 10;
        targetRoll = -this._focusSteer * 0.085;
      } else {
        // Fallback high-speed front-quarter pursuit hero angle
        const frontAng = yaw + 0.36 + Math.sin(now * 0.55) * 0.14;
        this._camTarget.set(
          p.x + Math.sin(frontAng) * 8.6,
          Math.max(1.1, p.y + 1.45),
          p.z + Math.cos(frontAng) * 8.6,
        );
        this._lookTarget.set(p.x, p.y + 1.0, p.z);
        targetFov = 58 + speedRatio * 10;
        targetRoll = -this._focusSteer * 0.07;
      }
    } else if (preset === 'orbit') {
      if (!this.droneDragActive) {
        this.orbitYaw += dt * (this._focusDrifting ? 0.58 : 0.36);
      }
      const dist = this.orbitDist;
      const h = 1.6 + Math.sin(this.orbitPitch) * dist * 0.58;
      this._camTarget.set(
        p.x + Math.sin(this.orbitYaw) * dist,
        Math.max(0.8, p.y + h),
        p.z + Math.cos(this.orbitYaw) * dist,
      );
      this._lookTarget.set(p.x, p.y + (this._focusInCar ? 0.95 : 1.35), p.z);
      targetFov = 54 + speedRatio * 10;
    } else if (preset === 'low') {
      const sideAng = yaw + Math.PI + (this._focusDrifting ? Math.sign(this._focusSteer || 1) * 0.62 : -0.45);
      const dist = this._focusAirborne ? 7.8 : 5.4;
      this._camTarget.set(
        p.x + Math.sin(sideAng) * dist,
        Math.max(0.55, p.y + (this._focusAirborne ? 0.72 : 0.92)),
        p.z + Math.cos(sideAng) * dist,
      );
      this._lookTarget.set(
        p.x + Math.sin(yaw) * 2.4,
        p.y + (this._focusInCar ? 0.92 : 1.25),
        p.z + Math.cos(yaw) * 2.4,
      );
      targetFov = 64 + speedRatio * 12;
      targetRoll = this._focusAirborne ? 0.08 * Math.sin(now * 2.2) : -this._focusSteer * 0.14;
    } else if (preset === 'track') {
      const anchorDist = Math.hypot(this.trackAnchor.x - p.x, this.trackAnchor.z - p.z);
      if (!this.trackAnchorValid || anchorDist > 42) {
        const side = Math.sin(now) >= 0 ? 1 : -1;
        const ahead = Math.max(12, Math.abs(this._focusSpeed) * 0.85);
        this.trackAnchor.set(
          p.x + Math.sin(yaw) * ahead + Math.cos(yaw) * side * 9.5,
          Math.max(1.2, p.y + 2.2),
          p.z + Math.cos(yaw) * ahead - Math.sin(yaw) * side * 9.5,
        );
        this.trackAnchorValid = true;
      }
      this._camTarget.copy(this.trackAnchor);
      this._lookTarget.set(p.x, p.y + 1.1, p.z);
      targetFov = THREE.MathUtils.clamp(44 - anchorDist * 0.25 + 24, 34, 62);
    } else {
      // Overhead chopper shot
      const driftSwirl = Math.sin(now * 0.32) * 0.28;
      this._camTarget.set(
        p.x - Math.sin(yaw + driftSwirl) * 14,
        p.y + 22 + speedRatio * 6,
        p.z - Math.cos(yaw + driftSwirl) * 14,
      );
      this._lookTarget.set(p.x + Math.sin(yaw) * 3.5, p.y + 0.8, p.z + Math.cos(yaw) * 3.5);
      targetFov = 52 + speedRatio * 8;
    }

    const smooth = preset === 'track' ? 1 - Math.exp(-12 * dt) : 1 - Math.exp(-7.2 * dt);
    cam.position.lerp(this._camTarget, smooth);
    cam.lookAt(this._lookTarget);
    if (Math.abs(targetRoll) > 0.002) {
      cam.rotateZ(targetRoll);
    }
    cam.fov = THREE.MathUtils.damp(cam.fov, targetFov, 7, dt);
    cam.updateProjectionMatrix();
  }

  private toggleClipRecording() {
    if (this.isRecordingClip) {
      this.stopClipRecording();
      return;
    }
    const canvas = this.activeCanvas;
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      this.recBtn.textContent = 'BRAK WSPARCIA';
      setTimeout(() => {
        if (!this.isRecordingClip) this.recBtn.textContent = '● NAGRAJ .WEBM';
      }, 2200);
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      this.recordedChunks = [];
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.recordedChunks.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: mime || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `grand-theft-xr-powtorka-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        this.recordedChunks = [];
      };
      mr.start(250);
      this.mediaRecorder = mr;
      this.isRecordingClip = true;
      this.recClipStartAt = performance.now();
      this.recBtn.style.background = 'rgba(220, 38, 68, 0.42)';
    } catch {
      this.recBtn.textContent = 'BŁĄD NAGRANIA';
      setTimeout(() => {
        if (!this.isRecordingClip) this.recBtn.textContent = '● NAGRAJ .WEBM';
      }, 2200);
    }
  }

  private stopClipRecording() {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore codec teardown errors
      }
    }
    this.mediaRecorder = null;
    this.isRecordingClip = false;
    this.recBtn.textContent = '● NAGRAJ .WEBM';
    this.recBtn.style.background = 'rgba(20, 28, 42, 0.88)';
  }

  private rebuildMarkers() {
    this.markersLayer.innerHTML = '';
    const colors: Record<ReplayHighlightKind, string> = {
      drift: '#38e8ff',
      stunt: '#ffbe2e',
      shootout: '#ff425e',
      pursuit: '#b06cff',
    };
    const hls = this.getHighlights();
    for (const h of hls) {
      const tick = document.createElement('div');
      tick.title = h.kind.toUpperCase();
      tick.style.cssText = `
        position: absolute;
        left: ${(h.norm * 100).toFixed(2)}%;
        top: 0;
        width: 3px;
        height: 6px;
        border-radius: 2px;
        background: ${colors[h.kind]};
        box-shadow: 0 0 6px ${colors[h.kind]};
      `;
      this.markersLayer.appendChild(tick);
    }
  }

  private applyFilterStyle() {
    if (!this.isActive() || this.filter === 'clean') {
      this.filterOverlay.style.display = 'none';
      this.filterOverlay.style.background = 'none';
      return;
    }
    this.filterOverlay.style.display = 'block';
    if (this.filter === 'vice') {
      this.filterOverlay.style.background =
        'radial-gradient(circle at 50% 45%, rgba(255,105,180,0.08) 0%, rgba(24,8,44,0.34) 100%)';
    } else if (this.filter === 'noir') {
      this.filterOverlay.style.background =
        'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.0) 45%, rgba(0,0,0,0.52) 100%)';
    } else {
      this.filterOverlay.style.background =
        'radial-gradient(circle at 50% 48%, rgba(0,180,220,0.05) 20%, rgba(12,18,28,0.38) 100%)';
    }
  }

  private syncChromeVisibility() {
    this.topBar.style.display = this.cleanView ? 'none' : 'flex';
    this.bottomBar.style.display = this.cleanView ? 'none' : 'flex';
  }

  private syncUI() {
    const isRep = this.replayActive;
    this.modeBadge.textContent = isRep ? 'POWTÓRKA' : 'DRON NA ŻYWO';
    this.modeBadge.style.borderColor = isRep ? 'rgba(255, 72, 118, 0.72)' : 'rgba(56, 200, 255, 0.72)';
    this.modeBadge.style.background = isRep ? 'rgba(255, 72, 118, 0.22)' : 'rgba(56, 200, 255, 0.20)';
    this.modeBadge.style.color = isRep ? '#ff80a0' : '#7ae2ff';

    this.playBtn.style.display = isRep ? 'inline-block' : 'none';
    this.playBtn.textContent = this.playing ? '⏸ PAUZA' : '▶ GRAJ';
    this.scrubberWrap.style.opacity = isRep ? '1' : '0.35';
    this.scrubberInput.disabled = !isRep;
    this.loopBtn.style.display = isRep ? 'inline-block' : 'none';
    this.loopBtn.style.borderColor = this.loop ? 'rgba(56, 200, 255, 0.75)' : 'rgba(255,255,255,0.22)';
    this.loopBtn.style.color = this.loop ? '#7ae2ff' : '#cbd5e1';

    this.freezeBtn.style.display = isRep ? 'none' : 'inline-block';
    this.freezeBtn.textContent = this.freezeLive ? '▶ WZNÓW' : '⏸ KLATKA-STOP';
    this.freezeBtn.style.borderColor = this.freezeLive ? 'rgba(255, 190, 46, 0.8)' : 'rgba(255,255,255,0.24)';
    this.freezeBtn.style.color = this.freezeLive ? '#ffd24d' : '#eaf2ff';

    for (const [id, btn] of this.angleBtns.entries()) {
      const on = this.angle === id;
      btn.style.background = on ? 'rgba(56, 200, 255, 0.26)' : 'rgba(20, 28, 42, 0.88)';
      btn.style.borderColor = on ? 'rgba(56, 200, 255, 0.85)' : 'rgba(255, 255, 255, 0.20)';
      btn.style.color = on ? '#8ce8ff' : '#d6e2f5';
    }
    for (const [spd, btn] of this.speedBtns.entries()) {
      const on = this.playbackSpeed === spd;
      btn.style.display = isRep ? 'inline-block' : 'none';
      btn.style.background = on ? 'rgba(255, 190, 46, 0.26)' : 'rgba(20, 28, 42, 0.88)';
      btn.style.borderColor = on ? 'rgba(255, 190, 46, 0.82)' : 'rgba(255, 255, 255, 0.20)';
      btn.style.color = on ? '#ffd24d' : '#d6e2f5';
    }
    for (const [fid, btn] of this.filterBtns.entries()) {
      const on = this.filter === fid;
      btn.style.background = on ? 'rgba(255, 94, 196, 0.26)' : 'rgba(20, 28, 42, 0.88)';
      btn.style.borderColor = on ? 'rgba(255, 94, 196, 0.80)' : 'rgba(255, 255, 255, 0.20)';
      btn.style.color = on ? '#ff9de0' : '#d6e2f5';
    }
  }

  public dispose() {
    this.exit();
    this.filterOverlay.remove();
    this.root.remove();
  }
}
