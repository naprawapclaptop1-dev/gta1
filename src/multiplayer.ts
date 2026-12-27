import * as THREE from 'three';
import {
  applyCarPaintFinish,
  applyVehicleRims,
  applyVehicleSpoiler,
  applyVehicleUnderglow,
  buildCharacterModel,
  buildVehicleModel,
  type BuiltCharacter,
  type BuiltVehicle,
} from './models';
import type { ProceduralTextures } from './textures';
import { DriftParticleSystem } from './particles';
import {
  VEHICLE_PRESETS,
  type CarPaintFinish,
  type RimStyle,
  type SpoilerStyle,
  type VehicleKind,
} from './types';
import {
  MP_GLOBAL_ROOM_ID,
  MP_TURF_ZONES,
  type ClientToServerMsg,
  type MpAvatarMode,
  type MpCharacterAppearance,
  type MpChatMessage,
  type MpCrewRole,
  type MpGangState,
  type MpHeistState,
  type MpRaceState,
  type MpSharedWaypoint,
  type MpTurfZoneState,
  type RemotePlayerState,
  type ServerToClientMsg,
} from './multiplayerProtocol';

const LS_NAME_KEY = 'gtxr_mp_name';
const LS_ROOM_KEY = 'gtxr_mp_room';

function sanitizeRoom(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 28);
  return cleaned || MP_GLOBAL_ROOM_ID;
}

function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned || `GRACZ-${Math.floor(100 + Math.random() * 899)}`;
}

function disposeSubtree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) m?.dispose();
      } else if (mat instanceof THREE.Material) {
        mat.dispose();
      }
    } else if (obj instanceof THREE.Sprite) {
      const m = obj.material;
      m?.map?.dispose();
      m?.dispose();
    }
  });
}

interface RemoteHeliVisual {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
}

interface RemoteEntity {
  id: string;
  state: RemotePlayerState;
  root: THREE.Group;
  visualAnchor: THREE.Group;
  mode: MpAvatarMode;
  car?: BuiltVehicle;
  carKind?: VehicleKind;
  foot?: BuiltCharacter;
  heli?: RemoteHeliVisual;
  nametag: THREE.Sprite;
  nametagKey: string;
  displayX: number;
  displayY: number;
  displayZ: number;
  displayYaw: number;
  walkPhase: number;
  nitroSmokeTimer: number;
  appliedPaintKey: string;
  appliedRimKey: string;
  appliedSpoilerKey: string;
  appliedNeonKey: string;
  appliedCharKey: string;
}

export interface MultiplayerCallbacks {
  onBanner: (text: string, color: string, dur?: number) => void;
  onRaceCountdown: (sec: number, title: string) => void;
  onRaceStartGrid: (race: MpRaceState, participantIndex: number) => void;
  onRacePayout: (payout: number, rank: number, title: string) => void;
  onHeistStarted: (heist: MpHeistState) => void;
  onHeistPayout: (payout: number, title: string) => void;
  onHeistHeliEvent?: (ev: {
    kind: 'dispatched' | 'arrived' | 'relocated' | 'flare' | 'boarded' | 'liftoff';
    lzName: string;
    district: string;
    x: number;
    z: number;
    message: string;
  }) => void;
  onTurfPayout?: (amount: number, ownedCount: number, dominationBonus: boolean, districtSummary: string) => void;
  onTurfCaptured?: (zoneName: string, gangTag: string, gangName: string, gangColor: string) => void;
  onRemoteHorn?: (x: number, z: number) => void;
  onSharedWaypoint?: (wp: MpSharedWaypoint | null) => void;
}

interface TurfZoneVisual {
  zoneId: string;
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
  pillarMat: THREE.MeshBasicMaterial;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  labelSprite: THREE.Sprite;
  labelKey: string;
}

export class MultiplayerManager {
  public readonly group = new THREE.Group();

  private textures: ProceduralTextures;
  private driftParticles: DriftParticleSystem | null;
  private cb: MultiplayerCallbacks;

  private ws: WebSocket | null = null;
  private disposed = false;
  private reconnectTimer: number | null = null;
  private reconnectDelayMs = 2000;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 60;
  private onVisibilityChangeBound = () => {
    if (!document.hidden && !this.connected && !this.disposed) {
      this.connect(undefined, true);
    }
  };

  private connected = false;
  private selfId = '';
  private roomId = MP_GLOBAL_ROOM_ID;
  private selfName = 'GRACZ';
  private selfCharacter: MpCharacterAppearance = {
    shirtColor: 0xff3f9c,
    pantsColor: 0x1d2534,
    skinColor: 0xc99672,
    hairColor: 0x1c1714,
  };

  private remotes = new Map<string, RemoteEntity>();
  private gangs: MpGangState[] = [];
  private turfZones: MpTurfZoneState[] = MP_TURF_ZONES.map((z) => ({
    ...z,
    ownerGangId: null,
    ownerGangTag: null,
    ownerGangName: null,
    ownerGangColor: null,
    capturingGangId: null,
    capturingGangTag: null,
    capturingGangColor: null,
    captureProgress: 0,
    contested: false,
    safehouseDominated: false,
    presentGangs: [],
    nextPayoutSec: 15,
  }));
  private turfVisuals = new Map<string, TurfZoneVisual>();
  private chat: MpChatMessage[] = [];
  private race: MpRaceState | null = null;
  private heist: MpHeistState | null = null;
  private sharedWaypoint: MpSharedWaypoint | null = null;
  private lastRaceCountdownSeen = -1;
  private lastHeistIdSeen = '';

  private sendTimer = 0;
  private lastModeSent: MpAvatarMode | null = null;
  private lastCustomKeySent = '';

  // 3D World Markers for synced Race checkpoints, Gang Turf Control Zones & Cooperative Bank Heist stations
  private raceGateGroup: THREE.Group;
  private raceNextRing: THREE.Mesh;
  private heistSecurityGroup: THREE.Group;
  private heistVaultGroup: THREE.Group;
  private heistDrillBeam: THREE.Mesh;
  private heistDrillBeamMat: THREE.MeshBasicMaterial;
  private heistLootBags: THREE.Mesh[] = [];
  private heistGetawayGroup: THREE.Group;
  private heistGetawayRingMat: THREE.MeshBasicMaterial;
  private heistEscapeGroup: THREE.Group;
  private heistEscapePillarMat: THREE.MeshBasicMaterial;
  private heistEscapeRingMat: THREE.MeshBasicMaterial;
  private heistHeliGroup: THREE.Group;
  private heistHeliBody: THREE.Group;
  private heistHeliMainRotor: THREE.Group;
  private heistHeliTailRotor: THREE.Group;
  private heistHeliAccentMat: THREE.MeshStandardMaterial;
  private heistHeliSpotMat: THREE.MeshBasicMaterial;
  private heistHeliPos = new THREE.Vector3();
  private heistHeliLastLzId = '';
  private heistHeliDepartTimer = 0;
  private heistHeliSmokeTimer = 0;
  private sharedWpBeacon: THREE.Group;
  private turfGroup: THREE.Group;

  constructor(
    textures: ProceduralTextures,
    driftParticles: DriftParticleSystem | null,
    cb: MultiplayerCallbacks,
  ) {
    this.textures = textures;
    this.driftParticles = driftParticles;
    this.cb = cb;

    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    const savedName = localStorage.getItem(LS_NAME_KEY);
    // Default everyone to the shared global live city room so anyone launching plays together immediately!
    this.roomId = sanitizeRoom(urlRoom || MP_GLOBAL_ROOM_ID);
    this.selfName = sanitizeName(savedName || `GRACZ-${Math.floor(100 + Math.random() * 899)}`);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);

    // Synced Race Checkpoint Gate
    this.raceGateGroup = new THREE.Group();
    const pylonGeo = new THREE.BoxGeometry(0.6, 8.0, 0.6);
    const pylonMat = new THREE.MeshBasicMaterial({ color: 0x26e6ff, transparent: true, opacity: 0.9 });
    const barMat = new THREE.MeshBasicMaterial({ color: 0xff42cb, transparent: true, opacity: 0.92 });
    const leftP = new THREE.Mesh(pylonGeo, pylonMat);
    leftP.position.set(-6.5, 4.0, 0);
    const rightP = new THREE.Mesh(pylonGeo, pylonMat);
    rightP.position.set(6.5, 4.0, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.6, 0.6), barMat);
    topBar.position.set(0, 7.9, 0);
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(4.6, 5.4, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x26e6ff, transparent: true, opacity: 0.62, side: THREE.DoubleSide }),
    );
    floorRing.position.y = 0.12;
    this.raceGateGroup.add(leftP, rightP, topBar, floorRing);
    this.raceGateGroup.visible = false;
    this.group.add(this.raceGateGroup);

    this.raceNextRing = new THREE.Mesh(
      new THREE.RingGeometry(3.8, 4.6, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff42cb, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
    );
    this.raceNextRing.position.y = 0.1;
    this.raceNextRing.visible = false;
    this.group.add(this.raceNextRing);

    // Synced Bank Heist Security Server Terminal Station (Cyan)
    this.heistSecurityGroup = new THREE.Group();
    const secPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 32, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x26e6ff, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
    );
    secPillar.position.y = 16;
    const secRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.6, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x26e6ff, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
    );
    secRing.position.y = 0.14;
    const secRack = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.2, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x101828, emissive: 0x0ea5e9, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.8 }),
    );
    secRack.position.y = 1.1;
    const secScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.58),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, side: THREE.DoubleSide }),
    );
    secScreen.position.set(0, 1.55, 0.37);
    this.heistSecurityGroup.add(secPillar, secRing, secRack, secScreen);
    this.heistSecurityGroup.visible = false;
    this.group.add(this.heistSecurityGroup);

    // Synced Crew Heist Vault Marker + Thermal Drill Plasma Beam + Orbiting Gold Loot Bags
    this.heistVaultGroup = new THREE.Group();
    const hvPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 34, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffcf48, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    hvPillar.position.y = 17;
    const hvRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 4.1, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffcf48, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    hvRing.position.y = 0.14;
    this.heistDrillBeamMat = new THREE.MeshBasicMaterial({
      color: 0xff9f1c,
      transparent: true,
      opacity: 0.9,
    });
    this.heistDrillBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.34, 3.2, 10),
      this.heistDrillBeamMat,
    );
    this.heistDrillBeam.position.set(0, 1.65, 0);
    this.heistDrillBeam.visible = false;
    this.heistVaultGroup.add(hvPillar, hvRing, this.heistDrillBeam);
    const bagGeo = new THREE.BoxGeometry(0.95, 0.62, 0.68);
    const bagMat = new THREE.MeshStandardMaterial({
      color: 0xffd23f,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.9,
      roughness: 0.28,
      metalness: 0.72,
    });
    for (let i = 0; i < 6; i++) {
      const bag = new THREE.Mesh(bagGeo, bagMat);
      const ang = (i / 6) * Math.PI * 2;
      bag.position.set(Math.cos(ang) * 2.5, 1.0, Math.sin(ang) * 2.5);
      this.heistVaultGroup.add(bag);
      this.heistLootBags.push(bag);
    }
    this.heistVaultGroup.visible = false;
    this.group.add(this.heistVaultGroup);

    // Synced Bank Heist Getaway Car Staging Bay (Neon Lime)
    this.heistGetawayGroup = new THREE.Group();
    this.heistGetawayRingMat = new THREE.MeshBasicMaterial({
      color: 0x4dff91,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const gwRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.1, 28).rotateX(-Math.PI / 2),
      this.heistGetawayRingMat,
    );
    gwRing.position.y = 0.14;
    const gwPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 22, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x4dff91, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    gwPillar.position.y = 11;
    this.heistGetawayGroup.add(gwRing, gwPillar);
    this.heistGetawayGroup.visible = false;
    this.group.add(this.heistGetawayGroup);

    // Synced Crew Heist Dynamic Helicopter Extraction LZ (Glowing "H" Pad + Corner Strobe Flares + Sky Pillar)
    this.heistEscapeGroup = new THREE.Group();
    this.heistEscapePillarMat = new THREE.MeshBasicMaterial({
      color: 0x3dff9e,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const escPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 2.2, 58, 18, 1, true),
      this.heistEscapePillarMat,
    );
    escPillar.position.y = 29;
    this.heistEscapeRingMat = new THREE.MeshBasicMaterial({
      color: 0x3dff9e,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const escRing = new THREE.Mesh(
      new THREE.RingGeometry(7.2, 8.6, 36).rotateX(-Math.PI / 2),
      this.heistEscapeRingMat,
    );
    escRing.position.y = 0.16;
    const escPadDisc = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x0a1c24,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    escPadDisc.position.y = 0.13;
    // Crisp glowing "H" helipad bars
    const hLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 5.4).rotateX(-Math.PI / 2), this.heistEscapeRingMat);
    hLeft.position.set(-1.9, 0.19, 0);
    const hRight = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 5.4).rotateX(-Math.PI / 2), this.heistEscapeRingMat);
    hRight.position.set(1.9, 0.19, 0);
    const hCross = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.95).rotateX(-Math.PI / 2), this.heistEscapeRingMat);
    hCross.position.set(0, 0.19, 0);
    this.heistEscapeGroup.add(escPillar, escPadDisc, escRing, hLeft, hRight, hCross);
    // 4 perimeter LZ corner flare beacons
    const flareGeo = new THREE.CylinderGeometry(0.28, 0.36, 0.55, 8);
    const flareMat = new THREE.MeshBasicMaterial({ color: 0x5ee68a });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const fl = new THREE.Mesh(flareGeo, flareMat);
      fl.position.set(Math.cos(a) * 8.2, 0.3, Math.sin(a) * 8.2);
      this.heistEscapeGroup.add(fl);
    }
    this.heistEscapeGroup.visible = false;
    this.group.add(this.heistEscapeGroup);

    // Composite 11-part 3D Gang Extraction Helicopter (matte stealth hull, tinted canopy, livery stripe, skids, rotors, spotlight)
    this.heistHeliGroup = new THREE.Group();
    this.heistHeliBody = new THREE.Group();
    this.heistHeliGroup.add(this.heistHeliBody);

    const hullMat = new THREE.MeshStandardMaterial({ color: 0x161f30, roughness: 0.34, metalness: 0.64 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x0c111b, roughness: 0.55, metalness: 0.78 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0b1f33, roughness: 0.08, metalness: 0.92 });
    this.heistHeliAccentMat = new THREE.MeshStandardMaterial({
      color: 0x3dff9e,
      emissive: 0x12442c,
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.52,
    });

    // 1. Primary fuselage cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.85, 5.2), hullMat);
    cabin.position.set(0, 1.55, 0.2);
    // 2. Nose & glossy cockpit canopy
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.25, 2.2), hullMat);
    nose.position.set(0, 1.25, 3.35);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 2.35), canopyMat);
    canopy.position.set(0, 1.88, 2.55);
    canopy.rotation.x = 0.24;
    // 3. Gang-colored tactical livery stripe along both sides
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.34, 5.4), this.heistHeliAccentMat);
    stripe.position.set(0, 1.45, 0.35);
    // 4. Twin-turbine engine cowling & rotor mast
    const cowling = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 3.2), darkMetalMat);
    cowling.position.set(0, 2.7, -0.2);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.85, 10), darkMetalMat);
    mast.position.set(0, 3.35, 0);
    // 5. Tapered tail boom + vertical fin + horizontal stabilizer
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 5.8), hullMat);
    tailBoom.position.set(0, 1.85, -4.9);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.95, 1.15), this.heistHeliAccentMat);
    tailFin.position.set(0, 2.45, -7.45);
    tailFin.rotation.x = -0.22;
    const tailPlane = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.65), darkMetalMat);
    tailPlane.position.set(0, 1.9, -6.4);
    // 6. Twin tubular landing skids & struts (grounded at y = 0)
    const skidGeo = new THREE.CylinderGeometry(0.1, 0.1, 5.4, 8).rotateX(Math.PI / 2);
    const skidL = new THREE.Mesh(skidGeo, darkMetalMat);
    skidL.position.set(-1.35, 0.12, 0.4);
    const skidR = new THREE.Mesh(skidGeo, darkMetalMat);
    skidR.position.set(1.35, 0.12, 0.4);
    const strutGeo = new THREE.CylinderGeometry(0.07, 0.07, 1.0, 6);
    for (const sx of [-1.2, 1.2]) {
      for (const sz of [-1.0, 1.7]) {
        const st = new THREE.Mesh(strutGeo, darkMetalMat);
        st.position.set(sx, 0.55, sz);
        st.rotation.z = sx < 0 ? -0.25 : 0.25;
        this.heistHeliBody.add(st);
      }
    }
    // 7. Port/Starboard nav strobes
    const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff384c }));
    navRed.position.set(-1.3, 1.65, 0.6);
    const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3dff9e }));
    navGreen.position.set(1.3, 1.65, 0.6);
    // 8. Downward tactical extraction searchlight cone
    this.heistHeliSpotMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const spotCone = new THREE.Mesh(new THREE.ConeGeometry(4.4, 15, 16, 1, true), this.heistHeliSpotMat);
    spotCone.position.set(0, -6.5, 2.2);
    spotCone.rotation.x = 0.16;

    // 9. Spinning 4-blade Main Rotor + Rotor Blur Disc
    this.heistHeliMainRotor = new THREE.Group();
    this.heistHeliMainRotor.position.set(0, 3.75, 0);
    const bladeGeo = new THREE.BoxGeometry(10.6, 0.07, 0.34);
    const bladeA = new THREE.Mesh(bladeGeo, darkMetalMat);
    const bladeB = new THREE.Mesh(bladeGeo, darkMetalMat);
    bladeB.rotation.y = Math.PI / 2;
    const rotorDisc = new THREE.Mesh(
      new THREE.CircleGeometry(5.3, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.heistHeliMainRotor.add(bladeA, bladeB, rotorDisc);

    // 10. Spinning Tail Rotor
    this.heistHeliTailRotor = new THREE.Group();
    this.heistHeliTailRotor.position.set(0.32, 2.5, -7.55);
    const tBladeA = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.65, 0.18), this.heistHeliAccentMat);
    const tBladeB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.65, 0.18), this.heistHeliAccentMat);
    tBladeB.rotation.x = Math.PI / 2;
    this.heistHeliTailRotor.add(tBladeA, tBladeB);

    this.heistHeliBody.add(
      cabin,
      nose,
      canopy,
      stripe,
      cowling,
      mast,
      tailBoom,
      tailFin,
      tailPlane,
      skidL,
      skidR,
      navRed,
      navGreen,
      spotCone,
      this.heistHeliMainRotor,
      this.heistHeliTailRotor,
    );
    this.heistHeliGroup.visible = false;
    this.group.add(this.heistHeliGroup);

    // 3D Gang Turf Control Zones & Safehouse Domination Beacons across all 6 city districts
    this.turfGroup = new THREE.Group();
    this.group.add(this.turfGroup);
    this.buildTurfZoneVisuals();

    // Shared Crew Waypoint Beacon
    this.sharedWpBeacon = new THREE.Group();
    const swPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 36, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x26e6ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }),
    );
    swPillar.position.y = 18;
    const swRing = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.5, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x26e6ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    swRing.position.y = 0.1;
    this.sharedWpBeacon.add(swPillar, swRing);
    this.sharedWpBeacon.visible = false;
    this.group.add(this.sharedWpBeacon);
  }

  public connect(character?: MpCharacterAppearance, manual = false) {
    if (character) this.selfCharacter = character;
    if (this.disposed) return;
    if (manual) {
      this.reconnectAttempts = 0;
      this.reconnectDelayMs = 4000;
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    if (document.hidden && !manual) {
      this.scheduleReconnect();
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    try {
      const sock = new WebSocket(wsUrl);
      this.ws = sock;
      sock.addEventListener('open', () => {
        if (this.disposed || this.ws !== sock) return;
        this.connected = true;
        this.reconnectAttempts = 0;
        this.reconnectDelayMs = 4000;
        this.send({
          type: 'mp:join',
          roomId: this.roomId,
          name: this.selfName,
          character: this.selfCharacter,
        });
      });
      sock.addEventListener('message', (ev) => {
        if (this.disposed || this.ws !== sock) return;
        if (typeof ev.data !== 'string') return;
        try {
          const msg = JSON.parse(ev.data) as ServerToClientMsg;
          this.handleMessage(msg);
        } catch {
          // ignore malformed packet
        }
      });
      sock.addEventListener('close', () => {
        if (this.ws !== sock) return;
        this.ws = null;
        this.connected = false;
        this.clearAllRemotes();
        if (!this.disposed) this.scheduleReconnect();
      });
      sock.addEventListener('error', () => {
        // close handler will schedule reconnect
      });
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.disposed || this.reconnectTimer !== null) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;
    this.reconnectAttempts += 1;
    const delay = this.reconnectDelayMs;
    this.reconnectDelayMs = Math.min(12000, Math.round(this.reconnectDelayMs * 1.5));
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private send(msg: ClientToServerMsg): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  public setProfile(name: string, roomId: string, character?: MpCharacterAppearance) {
    this.selfName = sanitizeName(name);
    this.roomId = sanitizeRoom(roomId);
    if (character) this.selfCharacter = character;
    localStorage.setItem(LS_NAME_KEY, this.selfName);
    localStorage.setItem(LS_ROOM_KEY, this.roomId);
    this.clearAllRemotes();
    this.race = null;
    this.heist = null;
    this.sharedWaypoint = null;
    if (this.connected) {
      this.send({
        type: 'mp:join',
        roomId: this.roomId,
        name: this.selfName,
        character: this.selfCharacter,
      });
    } else {
      this.connect(undefined, true);
    }
    this.cb.onBanner(`POKOJ ONLINE: ${this.roomId} (${this.selfName})`, '#26e6ff', 2.2);
  }

  public getInviteUrl(): string {
    const url = new URL(window.location.href);
    url.searchParams.set('room', this.roomId);
    return url.toString();
  }

  public joinGlobalRoom() {
    this.setProfile(this.selfName, MP_GLOBAL_ROOM_ID);
  }

  public createGang(name: string, tag: string, color: string) {
    if (!this.connected) this.connect(undefined, true);
    this.send({ type: 'mp:gang_create', name, tag, color });
  }

  public joinGang(gangId: string) {
    if (!this.connected) this.connect(undefined, true);
    this.send({ type: 'mp:gang_join', gangId });
  }

  public leaveGang() {
    this.send({ type: 'mp:gang_leave' });
  }

  public setGangRally(x: number, z: number, label?: string) {
    this.send({ type: 'mp:gang_rally', x, z, label });
  }

  public sendGangChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.send({ type: 'mp:gang_chat', text: trimmed });
  }

  public sendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.send({ type: 'mp:chat', text: trimmed });
  }

  public shareWaypoint(x: number, z: number, label?: string) {
    this.send({ type: 'mp:share_waypoint', x, z, label });
  }

  public createRace(trackId: string) {
    this.send({ type: 'mp:race_create', trackId });
  }

  public joinRace() {
    this.send({ type: 'mp:race_join' });
  }

  public leaveRace() {
    this.send({ type: 'mp:race_leave' });
  }

  public startRace() {
    this.send({ type: 'mp:race_start' });
  }

  public reportRaceCheckpoint(raceId: string, index: number) {
    this.send({ type: 'mp:race_checkpoint', raceId, index });
  }

  public createHeist(scenarioId: string, role?: MpCrewRole) {
    this.send({ type: 'mp:heist_create', scenarioId, role });
  }

  public joinHeist(role?: MpCrewRole) {
    this.send({ type: 'mp:heist_join', role });
  }

  public leaveHeist() {
    this.send({ type: 'mp:heist_leave' });
  }

  public toggleHeistReady(ready?: boolean, role?: MpCrewRole) {
    this.send({ type: 'mp:heist_ready', ready, role });
  }

  public startHeist() {
    this.send({ type: 'mp:heist_start' });
  }

  public sendHeistAction(
    heistId: string,
    action:
      | 'arrive'
      | 'hack_tick'
      | 'drill_tick'
      | 'unjam_drill'
      | 'breach_tick'
      | 'collect_bag'
      | 'getaway_ready'
      | 'pop_flare'
      | 'board_heli'
      | 'request_relocate'
      | 'swat_kill'
      | 'escaped',
  ) {
    this.send({ type: 'mp:heist_action', heistId, action });
  }

  public getTurfZones(): MpTurfZoneState[] {
    return this.turfZones;
  }

  public getActiveTurfZoneAt(x: number, z: number): MpTurfZoneState | null {
    for (const zDef of this.turfZones) {
      if (Math.hypot(x - zDef.x, z - zDef.z) <= zDef.radius) return zDef;
    }
    return null;
  }

  public getRace(): MpRaceState | null {
    return this.race;
  }

  public getHeist(): MpHeistState | null {
    return this.heist;
  }

  public getSelfId(): string {
    return this.selfId;
  }

  public getMyGangId(): string | null {
    const myGang = this.gangs.find((g) => g.members.some((m) => m.id === this.selfId));
    return myGang ? myGang.gangId : null;
  }

  public getRemotePlayers(): RemotePlayerState[] {
    const arr: RemotePlayerState[] = [];
    for (const r of this.remotes.values()) arr.push(r.state);
    return arr;
  }

  private buildTurfZoneVisuals() {
    const crystalGeo = new THREE.OctahedronGeometry(1.15, 0);
    for (const z of this.turfZones) {
      const g = new THREE.Group();
      g.position.set(z.x, 0, z.z);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(z.radius - 0.85, z.radius, 48).rotateX(-Math.PI / 2),
        ringMat,
      );
      ring.position.y = 0.16;

      const fillMat = new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const fill = new THREE.Mesh(new THREE.CircleGeometry(z.radius - 0.9, 36).rotateX(-Math.PI / 2), fillMat);
      fill.position.y = 0.12;

      const pillarMat = new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, 26, 14, 1, true), pillarMat);
      pillar.position.y = 13;

      const crystalMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: 0x94a3b8,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.8,
      });
      const crystal = new THREE.Mesh(crystalGeo, crystalMat);
      crystal.position.y = 6.2;

      const labelText = `🏴 ${z.district} • $${z.incomePerTick}/15s`;
      const labelSprite = this.createNametagSprite(labelText, '#94a3b8');
      labelSprite.position.set(0, 9.6, 0);
      labelSprite.scale.set(11.5, 2.15, 1);

      g.add(ring, fill, pillar, crystal, labelSprite);
      this.turfGroup.add(g);
      this.turfVisuals.set(z.zoneId, {
        zoneId: z.zoneId,
        group: g,
        ringMat,
        fillMat,
        pillarMat,
        crystal,
        crystalMat,
        labelSprite,
        labelKey: labelText,
      });
    }
  }

  private syncTurfZoneVisuals() {
    for (const z of this.turfZones) {
      const vis = this.turfVisuals.get(z.zoneId);
      if (!vis) continue;
      const cssColor = z.contested
        ? '#ff4258'
        : z.ownerGangColor ?? z.capturingGangColor ?? '#94a3b8';
      const col = new THREE.Color(cssColor);
      vis.ringMat.color.copy(col);
      vis.fillMat.color.copy(col);
      vis.fillMat.opacity = z.ownerGangId ? 0.13 : z.capturingGangId ? 0.11 : 0.06;
      vis.pillarMat.color.copy(col);
      vis.pillarMat.opacity = z.contested ? 0.34 : z.ownerGangId ? 0.24 : 0.14;
      vis.crystalMat.color.copy(col);
      vis.crystalMat.emissive.copy(col);

      const labelText = z.contested
        ? `⚔️ WALKA: ${z.district} (${Math.round(z.captureProgress)}%)`
        : z.ownerGangTag
          ? `🏴 [${z.ownerGangTag}] ${z.district} • $${z.incomePerTick}`
          : z.capturingGangTag
            ? `⚡ [${z.capturingGangTag}] ${Math.round(z.captureProgress)}% • ${z.district}`
            : `🏴 ${z.district} • $${z.incomePerTick}/15s`;
      const key = `${labelText}|${cssColor}`;
      if (key !== vis.labelKey) {
        vis.labelKey = key;
        vis.group.remove(vis.labelSprite);
        vis.labelSprite.material.map?.dispose();
        vis.labelSprite.material.dispose();
        vis.labelSprite = this.createNametagSprite(labelText, cssColor);
        vis.labelSprite.position.set(0, 9.6, 0);
        vis.labelSprite.scale.set(11.5, 2.15, 1);
        vis.group.add(vis.labelSprite);
      }
    }
  }

  private handleMessage(msg: ServerToClientMsg) {
    switch (msg.type) {
      case 'mp:welcome': {
        this.selfId = msg.selfId;
        this.roomId = msg.roomId;
        this.gangs = msg.gangs ?? [];
        if (msg.turf && msg.turf.length > 0) {
          this.turfZones = msg.turf;
          this.syncTurfZoneVisuals();
        }
        this.chat = msg.chat ?? [];
        this.sharedWaypoint = msg.waypoint ?? null;
        this.syncSharedWaypointBeacon();
        this.clearAllRemotes();
        for (const p of msg.players) {
          if (p.id !== this.selfId) this.upsertRemotePlayer(p);
        }
        this.applyRaceUpdate(msg.race);
        this.applyHeistUpdate(msg.heist);
        break;
      }
      case 'mp:gangs_state': {
        this.gangs = msg.gangs ?? [];
        break;
      }
      case 'mp:turf_state': {
        this.turfZones = msg.zones ?? [];
        this.syncTurfZoneVisuals();
        break;
      }
      case 'mp:turf_payout': {
        this.cb.onTurfPayout?.(msg.amount, msg.ownedCount, msg.dominationBonus, msg.districtSummary);
        break;
      }
      case 'mp:turf_captured': {
        this.cb.onTurfCaptured?.(msg.zoneName, msg.gangTag, msg.gangName, msg.gangColor);
        break;
      }
      case 'mp:player_joined': {
        if (msg.player.id !== this.selfId) {
          this.upsertRemotePlayer(msg.player);
          this.cb.onBanner(`DOŁĄCZYŁ GRACZ: ${msg.player.name}`, '#5ee68a', 2.0);
        }
        break;
      }
      case 'mp:player_left': {
        this.removeRemotePlayer(msg.playerId);
        this.cb.onBanner(`${msg.name} OPUŚCIŁ MIASTO`, '#94a3b8', 1.6);
        break;
      }
      case 'mp:player_state': {
        if (msg.player.id !== this.selfId) {
          const prevHonking = this.remotes.get(msg.player.id)?.state.honking ?? false;
          this.upsertRemotePlayer(msg.player);
          if (msg.player.honking && !prevHonking) {
            this.cb.onRemoteHorn?.(msg.player.x, msg.player.z);
          }
        }
        break;
      }
      case 'mp:chat': {
        this.chat.push(msg.message);
        if (this.chat.length > 40) this.chat.shift();
        if (!msg.message.system && msg.message.senderId !== this.selfId) {
          const prefix = msg.message.gangTag ? `[${msg.message.gangTag}] ` : '💬 ';
          this.cb.onBanner(`${prefix}${msg.message.senderName}: ${msg.message.text}`, msg.message.gangColor ?? '#67d6ff', 2.6);
        }
        break;
      }
      case 'mp:waypoint': {
        this.sharedWaypoint = msg.waypoint;
        this.syncSharedWaypointBeacon();
        this.cb.onSharedWaypoint?.(msg.waypoint);
        if (msg.waypoint) {
          this.cb.onBanner(`📍 ${msg.waypoint.senderName} UDOSTĘPNIŁ GPS: ${msg.waypoint.label}`, '#26e6ff', 2.6);
        }
        break;
      }
      case 'mp:race_state': {
        this.applyRaceUpdate(msg.race);
        break;
      }
      case 'mp:race_payout': {
        this.cb.onRacePayout(msg.payout, msg.rank, msg.title);
        break;
      }
      case 'mp:heist_state': {
        this.applyHeistUpdate(msg.heist);
        break;
      }
      case 'mp:heist_heli_event': {
        if (msg.kind === 'liftoff') {
          this.heistHeliDepartTimer = 5.5;
        }
        this.cb.onHeistHeliEvent?.({
          kind: msg.kind,
          lzName: msg.lzName,
          district: msg.district,
          x: msg.x,
          z: msg.z,
          message: msg.message,
        });
        break;
      }
      case 'mp:heist_payout': {
        this.cb.onHeistPayout(msg.payout, msg.title);
        break;
      }
      case 'mp:error': {
        this.cb.onBanner(msg.message, '#ff5c5c', 2.2);
        break;
      }
    }
  }

  private syncSharedWaypointBeacon() {
    if (this.sharedWaypoint) {
      this.sharedWpBeacon.position.set(this.sharedWaypoint.x, 0, this.sharedWaypoint.z);
      this.sharedWpBeacon.visible = true;
    } else {
      this.sharedWpBeacon.visible = false;
    }
  }

  private applyRaceUpdate(next: MpRaceState | null) {
    const prevStatus = this.race?.status;
    const prevRaceId = this.race?.raceId;
    this.race = next;
    if (!next) {
      this.lastRaceCountdownSeen = -1;
      return;
    }
    const meIdx = next.participants.findIndex((p) => p.id === this.selfId);
    if (meIdx >= 0) {
      if (next.status === 'countdown' && (prevStatus !== 'countdown' || prevRaceId !== next.raceId)) {
        this.cb.onRaceStartGrid(next, meIdx);
        this.lastRaceCountdownSeen = -1;
      }
      if (next.status === 'countdown' && next.countdownSec !== this.lastRaceCountdownSeen) {
        this.lastRaceCountdownSeen = next.countdownSec;
        this.cb.onRaceCountdown(next.countdownSec, next.title);
      } else if (next.status === 'racing' && prevStatus === 'countdown') {
        this.cb.onRaceCountdown(0, next.title);
      }
    }
  }

  private applyHeistUpdate(next: MpHeistState | null) {
    const prevPhase = this.heist?.phase;
    this.heist = next;
    if (!next) {
      this.lastHeistIdSeen = '';
      return;
    }
    const inHeist = next.members.some((m) => m.id === this.selfId);
    if (inHeist && next.phase !== 'lobby' && (prevPhase === 'lobby' || this.lastHeistIdSeen !== next.heistId)) {
      this.lastHeistIdSeen = next.heistId;
      this.cb.onHeistStarted(next);
    }
  }

  private createNametagSprite(text: string, borderColor = 'rgba(38, 230, 255, 0.9)'): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 96);

    ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
    const w = Math.min(490, Math.max(150, ctx.measureText(text).width + 44));
    const rx = (512 - w) / 2;

    ctx.fillStyle = 'rgba(10, 14, 24, 0.86)';
    ctx.beginPath();
    ctx.roundRect(rx, 16, w, 58, 16);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3.8;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 46);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(4.6, 0.86, 1);
    spr.renderOrder = 25;
    return spr;
  }

  private refreshNametag(ent: RemoteEntity) {
    const gangPrefix = ent.state.gangTag ? `[${ent.state.gangTag}] ` : '';
    const stars = ent.state.wantedLevel > 0 ? ` ★${ent.state.wantedLevel}` : '';
    const tag =
      ent.state.activity === 'race'
        ? ' [WYŚCIG]'
        : ent.state.activity === 'heist'
          ? ' [NAPAD]'
          : '';
    const borderCol = ent.state.gangColor || 'rgba(38, 230, 255, 0.9)';
    const label = `${gangPrefix}${ent.state.name}${stars}${tag}`;
    const key = `${label}|${borderCol}`;
    if (key === ent.nametagKey) return;
    ent.nametagKey = key;
    ent.root.remove(ent.nametag);
    ent.nametag.material.map?.dispose();
    ent.nametag.material.dispose();
    ent.nametag = this.createNametagSprite(label, borderCol);
    ent.nametag.position.set(0, ent.mode === 'heli' ? 4.3 : ent.mode === 'car' ? 2.65 : 2.35, 0);
    ent.root.add(ent.nametag);
  }

  private buildRemoteHeli(): RemoteHeliVisual {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.16,
      metalness: 0.72,
      clearcoat: 1.0,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.65,
    });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.45, 4.0), bodyMat);
    cabin.position.set(0, 1.35, 0.2);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 8), glassMat);
    canopy.scale.set(0.95, 0.78, 1.25);
    canopy.position.set(0, 1.5, 1.85);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.45, 5.2, 8), bodyMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 1.55, -4.2);
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 1.0), bodyMat);
    vStab.position.set(0, 2.1, -6.7);
    for (const sx of [-1.0, 1.0]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.0, 8), darkMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.08, 0.3);
      group.add(skid);
    }
    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.85, -0.05);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.8), darkMat);
      const ang = (i * Math.PI) / 2;
      b.position.set(Math.sin(ang) * 2.4, 0, Math.cos(ang) * 2.4);
      b.rotation.y = ang;
      mainRotor.add(b);
    }
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.22, 2.05, -6.8);
    for (let i = 0; i < 2; i++) {
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 1.4), darkMat);
      tb.rotation.x = (i * Math.PI) / 2;
      tailRotor.add(tb);
    }
    group.add(cabin, canopy, boom, vStab, mainRotor, tailRotor);
    return { group, mainRotor, tailRotor };
  }

  private rebuildRemoteVisual(ent: RemoteEntity) {
    // Clear existing visual inside visualAnchor
    while (ent.visualAnchor.children.length > 0) {
      const child = ent.visualAnchor.children[0];
      ent.visualAnchor.remove(child);
      disposeSubtree(child);
    }
    ent.car = undefined;
    ent.carKind = undefined;
    ent.foot = undefined;
    ent.heli = undefined;

    const st = ent.state;
    ent.mode = st.mode;

    if (st.mode === 'car') {
      const kind: VehicleKind = st.vehicleKind && VEHICLE_PRESETS[st.vehicleKind] ? st.vehicleKind : 'sports';
      const cfg = VEHICLE_PRESETS[kind];
      const finish: CarPaintFinish = st.paintFinish ?? 'metallic';
      const rimStyle: RimStyle = st.rimStyle ?? 'stock';
      const rimColor = st.rimColor ?? 0xd0d7e2;
      const spoilerStyle: SpoilerStyle = st.spoilerStyle ?? (cfg.hasSpoiler ? 'street' : 'none');
      const neonColor = st.neonColor !== undefined ? st.neonColor : null;
      const built = buildVehicleModel(
        cfg,
        this.textures,
        st.bodyColor ?? cfg.bodyColor,
        finish,
        st.pearlColor,
        rimStyle,
        rimColor,
        spoilerStyle,
        neonColor,
      );
      ent.car = built;
      ent.carKind = kind;
      ent.appliedPaintKey = `${st.bodyColor ?? cfg.bodyColor}|${finish}|${st.pearlColor ?? ''}`;
      ent.appliedRimKey = `${rimStyle}|${rimColor}`;
      ent.appliedSpoilerKey = spoilerStyle;
      ent.appliedNeonKey = `${neonColor ?? 'off'}`;
      ent.visualAnchor.add(built.group);
    } else if (st.mode === 'heli') {
      const heli = this.buildRemoteHeli();
      ent.heli = heli;
      ent.visualAnchor.add(heli.group);
    } else {
      const ch = st.character ?? {
        shirtColor: 0x38bdf8,
        pantsColor: 0x1e293b,
        skinColor: 0xc99672,
        hairColor: 0x1c1714,
      };
      const built = buildCharacterModel(ch.shirtColor, ch.pantsColor, ch.skinColor, false, {
        hairColor: ch.hairColor,
      });
      ent.foot = built;
      ent.appliedCharKey = `${ch.shirtColor}|${ch.pantsColor}|${ch.skinColor}|${ch.hairColor}`;
      ent.visualAnchor.add(built.group);
    }

    ent.nametag.position.set(0, st.mode === 'heli' ? 4.3 : st.mode === 'car' ? 2.65 : 2.35, 0);
  }

  private syncCarAppearance(ent: RemoteEntity) {
    if (!ent.car || ent.mode !== 'car') return;
    const st = ent.state;
    const cfg = VEHICLE_PRESETS[ent.carKind ?? 'sports'];
    const finish: CarPaintFinish = st.paintFinish ?? 'metallic';
    const baseHex = st.bodyColor ?? cfg.bodyColor;
    const paintKey = `${baseHex}|${finish}|${st.pearlColor ?? ''}`;
    if (paintKey !== ent.appliedPaintKey) {
      ent.appliedPaintKey = paintKey;
      applyCarPaintFinish(ent.car.paintMat, baseHex, finish, st.pearlColor);
    }
    const rimStyle: RimStyle = st.rimStyle ?? 'stock';
    const rimColor = st.rimColor ?? 0xd0d7e2;
    const rimKey = `${rimStyle}|${rimColor}`;
    if (rimKey !== ent.appliedRimKey) {
      ent.appliedRimKey = rimKey;
      // Wrap minimal VehicleEntity adapter for applyVehicleRims/Spoiler/Underglow
      const adapter = {
        rimStyle: ent.car.defaultRimStyle,
        rimColor: ent.car.defaultRimColor,
        wheels: ent.car.wheels,
        wheelMounts: ent.car.wheelMounts,
        spoilerStyle: ent.car.defaultSpoilerStyle,
        spoilerMount: ent.car.spoilerMount,
        spoilerMeta: ent.car.spoilerMeta,
        paintMat: ent.car.paintMat,
        neonColor: ent.car.defaultNeonColor,
        underglowGroup: ent.car.underglowGroup,
        underglowPoolMat: ent.car.underglowPoolMat,
        underglowTubeMat: ent.car.underglowTubeMat,
      };
      applyVehicleRims(adapter as never, rimStyle, rimColor);
    }
    const spStyle: SpoilerStyle = st.spoilerStyle ?? (cfg.hasSpoiler ? 'street' : 'none');
    if (spStyle !== ent.appliedSpoilerKey) {
      ent.appliedSpoilerKey = spStyle;
      applyVehicleSpoiler(
        {
          spoilerStyle: ent.car.defaultSpoilerStyle,
          spoilerMount: ent.car.spoilerMount,
          spoilerMeta: ent.car.spoilerMeta,
          paintMat: ent.car.paintMat,
        } as never,
        spStyle,
      );
    }
    const nKey = `${st.neonColor ?? 'off'}`;
    if (nKey !== ent.appliedNeonKey) {
      ent.appliedNeonKey = nKey;
      applyVehicleUnderglow(
        {
          neonColor: ent.car.defaultNeonColor,
          underglowGroup: ent.car.underglowGroup,
          underglowPoolMat: ent.car.underglowPoolMat,
          underglowTubeMat: ent.car.underglowTubeMat,
        } as never,
        st.neonColor ?? null,
      );
    }
  }

  private upsertRemotePlayer(st: RemotePlayerState) {
    let ent = this.remotes.get(st.id);
    if (!ent) {
      const root = new THREE.Group();
      const visualAnchor = new THREE.Group();
      const nametag = this.createNametagSprite(st.name);
      root.add(visualAnchor, nametag);
      root.position.set(st.x, st.y, st.z);
      this.group.add(root);

      ent = {
        id: st.id,
        state: st,
        root,
        visualAnchor,
        mode: st.mode,
        nametag,
        nametagKey: st.name,
        displayX: st.x,
        displayY: st.y,
        displayZ: st.z,
        displayYaw: st.yaw,
        walkPhase: 0,
        nitroSmokeTimer: 0,
        appliedPaintKey: '',
        appliedRimKey: '',
        appliedSpoilerKey: '',
        appliedNeonKey: '',
        appliedCharKey: '',
      };
      this.remotes.set(st.id, ent);
      this.rebuildRemoteVisual(ent);
      this.refreshNametag(ent);
      return;
    }

    const prevKind = ent.carKind;
    const prevMode = ent.mode;
    const nextKind: VehicleKind = st.vehicleKind && VEHICLE_PRESETS[st.vehicleKind] ? st.vehicleKind : 'sports';
    const nextCharKey = st.character
      ? `${st.character.shirtColor}|${st.character.pantsColor}|${st.character.skinColor}|${st.character.hairColor}`
      : '';
    ent.state = st;
    if (st.mode !== prevMode || (st.mode === 'car' && nextKind !== prevKind) || (st.mode === 'foot' && nextCharKey && nextCharKey !== ent.appliedCharKey)) {
      this.rebuildRemoteVisual(ent);
    } else if (st.mode === 'car') {
      this.syncCarAppearance(ent);
    }
    this.refreshNametag(ent);
  }

  private removeRemotePlayer(id: string) {
    const ent = this.remotes.get(id);
    if (!ent) return;
    this.group.remove(ent.root);
    disposeSubtree(ent.root);
    this.remotes.delete(id);
  }

  private clearAllRemotes() {
    for (const id of [...this.remotes.keys()]) {
      this.removeRemotePlayer(id);
    }
  }

  public sendLocalState(
    dt: number,
    payload: Omit<RemotePlayerState, 'id' | 'name' | 'roomId' | 'updatedAt'>,
  ) {
    if (!this.connected) return;
    this.sendTimer -= dt;
    const customKey = `${payload.vehicleKind ?? ''}|${payload.bodyColor ?? ''}|${payload.paintFinish ?? ''}|${payload.rimStyle ?? ''}|${payload.spoilerStyle ?? ''}|${payload.neonColor ?? ''}|${payload.neonMode ?? ''}`;
    const urgent =
      payload.mode !== this.lastModeSent ||
      customKey !== this.lastCustomKeySent ||
      !!payload.honking;
    if (this.sendTimer > 0 && !urgent) return;
    this.sendTimer = 0.055; // ~18 Hz smooth sync
    this.lastModeSent = payload.mode;
    this.lastCustomKeySent = customKey;
    this.send({ type: 'mp:state', state: payload });
  }

  public update(dt: number, cameraPos?: THREE.Vector3) {
    const nowSec = performance.now() * 0.001;
    const smooth = 1 - Math.exp(-14 * dt);

    for (const ent of this.remotes.values()) {
      const st = ent.state;
      const stale = Math.min(0.25, Math.max(0, (Date.now() - st.updatedAt) * 0.001));
      const targetX = st.x + st.vx * stale * 0.65;
      const targetZ = st.z + st.vz * stale * 0.65;

      ent.displayX = THREE.MathUtils.lerp(ent.displayX, targetX, smooth);
      ent.displayY = THREE.MathUtils.lerp(ent.displayY, st.y, smooth);
      ent.displayZ = THREE.MathUtils.lerp(ent.displayZ, targetZ, smooth);

      let dy = st.yaw - ent.displayYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      ent.displayYaw += dy * smooth;

      ent.root.position.set(ent.displayX, ent.displayY, ent.displayZ);
      ent.visualAnchor.rotation.y = ent.displayYaw;

      if (cameraPos) {
        const d = Math.hypot(cameraPos.x - ent.displayX, cameraPos.z - ent.displayZ);
        const s = THREE.MathUtils.clamp(0.85 + d * 0.018, 0.9, 3.4);
        ent.nametag.scale.set(4.6 * s, 0.86 * s, 1);
      }

      if (ent.mode === 'car' && ent.car) {
        for (const w of ent.car.wheels) {
          w.rotation.x += st.speed * dt * 2.2;
        }
        // Animate rainbow/pulse/strobe neon underglow
        if (st.neonColor !== null && st.neonColor !== undefined && ent.car.underglowGroup?.visible) {
          let glowFactor = 1.0;
          if (st.neonMode === 'pulse') glowFactor = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(nowSec * 5.2));
          else if (st.neonMode === 'strobe') glowFactor = Math.floor(nowSec * 11) % 2 === 0 ? 1.2 : 0.12;
          if (st.neonColor === -1) {
            const hue = (nowSec * 0.45) % 1;
            ent.car.underglowPoolMat.color.setHSL(hue, 1.0, 0.55);
            ent.car.underglowTubeMat.color.setHSL(hue, 1.0, 0.65).multiplyScalar(1.85);
          }
          ent.car.underglowPoolMat.opacity = 0.56 * glowFactor;
        }
        // Remote nitro flame & exhaust smoke
        if (st.nitroActive && this.driftParticles) {
          ent.nitroSmokeTimer -= dt;
          if (ent.nitroSmokeTimer <= 0) {
            ent.nitroSmokeTimer = 0.04;
            const nfx = Math.sin(ent.displayYaw);
            const nfz = Math.cos(ent.displayYaw);
            const cfg = VEHICLE_PRESETS[ent.carKind ?? 'sports'];
            const rx = ent.displayX - nfx * (cfg.length * 0.46);
            const rz = ent.displayZ - nfz * (cfg.length * 0.46);
            const flameHex =
              st.nitroFlameColor === -1
                ? new THREE.Color().setHSL((nowSec * 1.4) % 1, 1, 0.58).getHex()
                : st.nitroFlameColor ?? 0x38d8ff;
            this.driftParticles.spawnSmoke(rx, ent.displayY + 0.38, rz, flameHex, 0.78, -nfx * 9.5, 0.4, -nfz * 9.5, true, 0.24, 0.8);
          }
        }
      } else if (ent.mode === 'foot' && ent.foot) {
        if (Math.abs(st.speed) > 0.4) {
          ent.walkPhase += dt * Math.min(20, Math.abs(st.speed) * 1.8);
          const sw = Math.sin(ent.walkPhase) * 0.68;
          ent.foot.leftLeg.rotation.x = sw;
          ent.foot.rightLeg.rotation.x = -sw;
          ent.foot.leftArm.rotation.x = -sw * 0.72;
          ent.foot.rightArm.rotation.x = sw * 0.72;
        } else {
          ent.foot.leftLeg.rotation.x *= 0.85;
          ent.foot.rightLeg.rotation.x *= 0.85;
          ent.foot.leftArm.rotation.x *= 0.85;
          ent.foot.rightArm.rotation.x *= 0.85;
        }
      } else if (ent.mode === 'heli' && ent.heli) {
        ent.heli.mainRotor.rotation.y += dt * 28;
        ent.heli.tailRotor.rotation.x += dt * 36;
      }
    }

    // Animate 3D Race Checkpoint Gate if local player is in active synced race
    const myRace = this.race;
    const myParticipant = myRace?.participants.find((p) => p.id === this.selfId);
    if (
      myRace &&
      myParticipant &&
      (myRace.status === 'racing' || myRace.status === 'countdown') &&
      myParticipant.rank === null &&
      myParticipant.checkpointIndex < myRace.checkpoints.length
    ) {
      const cp = myRace.checkpoints[myParticipant.checkpointIndex];
      const nxt = myRace.checkpoints[myParticipant.checkpointIndex + 1];
      this.raceGateGroup.position.set(cp.x, 0, cp.z);
      if (nxt) {
        this.raceGateGroup.rotation.y = Math.atan2(nxt.x - cp.x, nxt.z - cp.z);
        this.raceNextRing.position.set(nxt.x, 0.1, nxt.z);
        this.raceNextRing.visible = true;
      } else {
        this.raceNextRing.visible = false;
      }
      this.raceGateGroup.visible = true;
      const pulse = 1 + 0.06 * Math.sin(nowSec * 6);
      this.raceGateGroup.scale.set(pulse, 1, pulse);
    } else {
      this.raceGateGroup.visible = false;
      this.raceNextRing.visible = false;
    }

    // Animate 3D Gang Turf Control Zones (rotating safehouse crystals + contested battle pulses)
    for (const z of this.turfZones) {
      const vis = this.turfVisuals.get(z.zoneId);
      if (!vis) continue;
      vis.crystal.rotation.y = nowSec * (z.contested ? 3.8 : 1.4);
      vis.crystal.position.y = 6.2 + Math.sin(nowSec * 2.4 + z.x * 0.05) * 0.55;
      if (z.contested) {
        const flash = 0.45 + 0.5 * Math.abs(Math.sin(nowSec * 7.5));
        vis.ringMat.opacity = flash;
      } else {
        vis.ringMat.opacity = z.ownerGangId ? 0.72 : 0.48;
      }
    }

    // Animate 3D Synced Multi-Stage Cooperative Bank Heist Markers
    const h = this.heist;
    const inHeist = h && h.members.some((m) => m.id === this.selfId);
    if (h && inHeist && h.phase !== 'lobby' && h.phase !== 'completed') {
      // 1) Security Terminal Station (cyan)
      if (h.phase === 'approach' || h.phase === 'hack_security') {
        const sp = h.securityPos ?? h.targetPos;
        this.heistSecurityGroup.position.set(sp.x, 0, sp.z);
        this.heistSecurityGroup.visible = true;
        const sc = 1 + 0.07 * Math.sin(nowSec * 6.0);
        this.heistSecurityGroup.scale.set(sc, 1, sc);
      } else {
        this.heistSecurityGroup.visible = false;
      }

      // 2) Vault Door + Thermal Drill Beam + Orbiting Gold Loot Bags
      if (h.phase === 'approach' || h.phase === 'drill_vault' || h.phase === 'breach' || h.phase === 'loot') {
        this.heistVaultGroup.position.set(h.targetPos.x, 0, h.targetPos.z);
        this.heistVaultGroup.visible = true;
        const drilling = h.phase === 'drill_vault' || h.phase === 'breach';
        this.heistDrillBeam.visible = drilling;
        if (drilling) {
          this.heistDrillBeam.rotation.y = nowSec * 14;
          this.heistDrillBeamMat.color.setHex(h.drillJammed ? 0xff3b4a : 0xff9f1c);
          this.heistDrillBeamMat.opacity = h.drillJammed
            ? 0.35 + 0.65 * Math.abs(Math.sin(nowSec * 12))
            : 0.85;
        }
        const remaining = Math.max(0, h.lootBagsTotal - h.lootBagsCollected);
        for (let i = 0; i < this.heistLootBags.length; i++) {
          const bag = this.heistLootBags[i];
          bag.visible = h.phase === 'loot' && i < remaining;
          if (bag.visible) {
            const ang = nowSec * 1.4 + (i / this.heistLootBags.length) * Math.PI * 2;
            bag.position.set(Math.cos(ang) * 2.5, 1.0 + Math.sin(nowSec * 3 + i) * 0.22, Math.sin(ang) * 2.5);
            bag.rotation.y = ang + Math.PI / 2;
          }
        }
      } else {
        this.heistVaultGroup.visible = false;
        this.heistDrillBeam.visible = false;
      }

      // 3) Getaway Car Staging Bay (lime green outside bank)
      if (h.phase === 'hack_security' || h.phase === 'drill_vault' || h.phase === 'breach' || h.phase === 'loot') {
        const gp = h.getawayPos ?? h.targetPos;
        this.heistGetawayGroup.position.set(gp.x, 0, gp.z);
        this.heistGetawayGroup.visible = true;
        this.heistGetawayRingMat.color.setHex(h.getawayCarReady ? 0x26e6ff : 0x4dff91);
        const gPulse = 1 + 0.06 * Math.sin(nowSec * 5.0);
        this.heistGetawayGroup.scale.set(gPulse, 1, gPulse);
      } else {
        this.heistGetawayGroup.visible = false;
      }

      // 4) Dynamic High-Heat Helicopter Extraction LZ + 3D Gang Chopper Flight
      if (h.phase === 'getaway' || h.phase === 'escape') {
        const hx = h.heliExtraction;
        const lzX = hx ? hx.x : h.escapePos.x;
        const lzZ = hx ? hx.z : h.escapePos.z;
        this.heistEscapeGroup.position.set(lzX, 0, lzZ);
        this.heistEscapeGroup.visible = true;
        const urgentWindow = !!(hx && hx.status === 'hovering' && hx.windowSec <= 8);
        const lzHex = urgentWindow
          ? (Math.floor(nowSec * 8) % 2 === 0 ? 0xf97316 : 0xef4444)
          : hx?.status === 'inbound'
            ? 0x38bdf8
            : 0x3dff9e;
        this.heistEscapeRingMat.color.setHex(lzHex);
        this.heistEscapePillarMat.color.setHex(lzHex);
        const ep = 1 + 0.06 * Math.sin(nowSec * (urgentWindow ? 11.0 : 5.5));
        this.heistEscapeGroup.scale.set(ep, 1, ep);

        // Emit rising green signal flare smoke when flare is lit or chopper is hovering!
        if (hx && this.driftParticles && (hx.flareLit || hx.status === 'hovering')) {
          this.heistHeliSmokeTimer -= dt;
          if (this.heistHeliSmokeTimer <= 0) {
            this.heistHeliSmokeTimer = hx.flareLit ? 0.1 : 0.24;
            const flareCol = urgentWindow ? 0xf97316 : 0x3dff9e;
            this.driftParticles.spawnSmoke(
              lzX + (Math.random() - 0.5) * 3.5,
              0.4,
              lzZ + (Math.random() - 0.5) * 3.5,
              flareCol,
              0.9,
              (Math.random() - 0.5) * 1.4,
              5.4,
              (Math.random() - 0.5) * 1.4,
              true,
              1.1,
              1.9,
            );
          }
        }

        // Composite 3D Gang Extraction Chopper approach & hover kinematics
        if (hx && hx.active) {
          if (hx.lzId !== this.heistHeliLastLzId) {
            this.heistHeliLastLzId = hx.lzId;
            // Spawn chopper inbound across skyline 90m away & 54m high!
            const approachAng = Math.atan2(-lzZ, -lzX) + 0.7;
            this.heistHeliPos.set(
              lzX + Math.cos(approachAng) * 90,
              54,
              lzZ + Math.sin(approachAng) * 90,
            );
          }
          if (h.gangColor) {
            this.heistHeliAccentMat.color.set(h.gangColor);
            this.heistHeliAccentMat.emissive.set(h.gangColor).multiplyScalar(0.28);
          } else {
            this.heistHeliAccentMat.color.setHex(0x3dff9e);
            this.heistHeliAccentMat.emissive.setHex(0x12442c);
          }
          this.heistHeliSpotMat.color.setHex(urgentWindow ? 0xf97316 : 0x67e8f9);

          const fracIn = hx.status === 'inbound' ? Math.min(1, Math.max(0, hx.etaSec / 8)) : 0;
          const targetX = lzX + fracIn * 36 * Math.cos(nowSec * 0.4);
          const targetZ = lzZ + fracIn * 36 * Math.sin(nowSec * 0.4);
          const targetY =
            hx.status === 'inbound'
              ? 8.5 + fracIn * 38
              : 2.4 + Math.sin(nowSec * 2.4) * 0.34;
          const prevX = this.heistHeliPos.x;
          const prevZ = this.heistHeliPos.z;
          this.heistHeliPos.x = THREE.MathUtils.damp(this.heistHeliPos.x, targetX, 2.2, dt);
          this.heistHeliPos.y = THREE.MathUtils.damp(this.heistHeliPos.y, targetY, 2.4, dt);
          this.heistHeliPos.z = THREE.MathUtils.damp(this.heistHeliPos.z, targetZ, 2.2, dt);
          this.heistHeliGroup.position.copy(this.heistHeliPos);
          const moveDx = this.heistHeliPos.x - prevX;
          const moveDz = this.heistHeliPos.z - prevZ;
          const horizSpd = Math.hypot(moveDx, moveDz) / Math.max(0.001, dt);
          if (horizSpd > 1.5) {
            const desiredYaw = Math.atan2(moveDx, moveDz);
            this.heistHeliGroup.rotation.y = THREE.MathUtils.damp(this.heistHeliGroup.rotation.y, desiredYaw, 3.0, dt);
          } else {
            this.heistHeliGroup.rotation.y += dt * 0.22;
          }
          this.heistHeliBody.rotation.x = THREE.MathUtils.damp(
            this.heistHeliBody.rotation.x,
            hx.status === 'inbound' ? 0.14 : Math.sin(nowSec * 1.6) * 0.04,
            4.0,
            dt,
          );
          this.heistHeliBody.rotation.z = THREE.MathUtils.damp(
            this.heistHeliBody.rotation.z,
            Math.cos(nowSec * 1.3) * 0.05,
            4.0,
            dt,
          );
          this.heistHeliMainRotor.rotation.y += dt * 32;
          this.heistHeliTailRotor.rotation.x += dt * 42;
          this.heistHeliGroup.visible = true;
        } else {
          this.heistHeliGroup.visible = false;
        }
      } else {
        this.heistEscapeGroup.visible = false;
        if (this.heistHeliDepartTimer <= 0) {
          this.heistHeliGroup.visible = false;
          this.heistHeliLastLzId = '';
        }
      }
    } else {
      this.heistSecurityGroup.visible = false;
      this.heistVaultGroup.visible = false;
      this.heistDrillBeam.visible = false;
      this.heistGetawayGroup.visible = false;
      this.heistEscapeGroup.visible = false;
      if (this.heistHeliDepartTimer <= 0) {
        this.heistHeliGroup.visible = false;
        this.heistHeliLastLzId = '';
      }
    }

    // Dramatic liftoff & skyward climb-out animation after all gang members board!
    if (this.heistHeliDepartTimer > 0) {
      this.heistHeliDepartTimer = Math.max(0, this.heistHeliDepartTimer - dt);
      const fx = Math.sin(this.heistHeliGroup.rotation.y);
      const fz = Math.cos(this.heistHeliGroup.rotation.y);
      this.heistHeliPos.y += dt * 15.5;
      this.heistHeliPos.x += fx * dt * 24;
      this.heistHeliPos.z += fz * dt * 24;
      this.heistHeliGroup.position.copy(this.heistHeliPos);
      this.heistHeliBody.rotation.x = THREE.MathUtils.damp(this.heistHeliBody.rotation.x, 0.22, 3.0, dt);
      this.heistHeliMainRotor.rotation.y += dt * 38;
      this.heistHeliTailRotor.rotation.x += dt * 46;
      this.heistHeliGroup.visible = this.heistHeliDepartTimer > 0;
    }

    if (this.sharedWpBeacon.visible) {
      const wpPulse = 1 + 0.14 * Math.sin(nowSec * 4.5);
      this.sharedWpBeacon.scale.set(wpPulse, 1, wpPulse);
    }
  }

  public getSnapshot(playerX: number, playerZ: number) {
    const myGang = this.gangs.find((g) => g.members.some((m) => m.id === this.selfId)) ?? null;
    const activeTurf = this.getActiveTurfZoneAt(playerX, playerZ);
    const players = this.getRemotePlayers()
      .map((p) => ({
        id: p.id,
        name: p.name,
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        speedKmh: Math.round(Math.abs(p.speed) * 3.6),
        mode: p.mode,
        vehicleName: p.vehicleName ?? (p.mode === 'heli' ? 'MAVERICK' : 'PIESZO'),
        wantedLevel: p.wantedLevel,
        activity: p.activity,
        gangId: p.gangId ?? null,
        gangTag: p.gangTag ?? null,
        gangColor: p.gangColor ?? null,
        distM: Math.round(Math.hypot(p.x - playerX, p.z - playerZ)),
      }))
      .sort((a, b) => a.distM - b.distM);

    return {
      mpConnected: this.connected,
      mpRoomId: this.roomId,
      mpSelfId: this.selfId,
      mpSelfName: this.selfName,
      mpPlayers: players,
      mpGangs: this.gangs,
      mpMyGangId: myGang?.gangId ?? null,
      mpTurfZones: this.turfZones,
      mpActiveTurf: activeTurf,
      mpChat: this.chat.slice(-24),
      mpRace: this.race,
      mpHeist: this.heist,
      mpSharedWaypoint: this.sharedWaypoint,
    };
  }

  public dispose() {
    this.disposed = true;
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.clearAllRemotes();
    disposeSubtree(this.group);
  }
}
