import * as THREE from 'three';
import {
  createVehicleClearcoatMaterial,
  createVehicleGlassMaterial,
  sharedChromeMat,
} from './models';

export interface HeliportBlip {
  x: number;
  z: number;
  padX: number;
  padZ: number;
  name: string;
  isPolice?: boolean;
}

export interface MaverickBlip {
  x: number;
  z: number;
  yaw: number;
  piloted: boolean;
  isPolice?: boolean;
}

export interface HeliportDef {
  id: string;
  name: string;
  padX: number;
  padY: number;
  padZ: number;
  padRadius: number;
  elevX: number;
  elevZ: number;
  liveryColor: number;
  accentColor: number;
  isPolice?: boolean;
}

export interface MaverickEntity {
  id: string;
  name: string;
  isPolice: boolean;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  strobeLight: THREE.Mesh;
  redLight?: THREE.Mesh;
  blueLight?: THREE.Mesh;
  spotCone: THREE.Mesh;
  spotConeMat: THREE.MeshBasicMaterial;
  spotPool: THREE.Mesh;
  spotPoolMat: THREE.MeshBasicMaterial;
  spotlightOn: boolean;
  spotlightGroundPos: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  rotorRpm: number; // 0..1
  piloted: boolean;
  homePadId: string;
}

interface HeliportRuntime {
  def: HeliportDef;
  group: THREE.Group;
  beacons: THREE.Mesh[];
  groundPortalRing: THREE.Mesh;
  topPortalRing: THREE.Mesh;
  maverick: MaverickEntity;
}

export const HELIPORT_DEFS: HeliportDef[] = [
  {
    id: 'downtown',
    name: 'DOWNTOWN TOWER',
    padX: -26,
    padY: 102,
    padZ: -26,
    padRadius: 13.5,
    elevX: -52,
    elevZ: -26,
    liveryColor: 0x1b3a66,
    accentColor: 0xe8eff8,
    isPolice: false,
  },
  {
    id: 'mazebank',
    name: 'MAZE BANK PLAZA',
    padX: -78,
    padY: 108,
    padZ: -130,
    padRadius: 14.5,
    elevX: -52,
    elevZ: -130,
    liveryColor: 0xb81f38,
    accentColor: 0xf4f6fa,
    isPolice: false,
  },
  {
    id: 'oceanbeach',
    name: 'OCEAN BEACH PAD',
    padX: 234,
    padY: 42,
    padZ: 78,
    padRadius: 13.5,
    elevX: 208,
    elevZ: 78,
    liveryColor: 0x0b7b7b,
    accentColor: 0xffd25a,
    isPolice: false,
  },
  {
    id: 'vcpd_hq',
    name: 'VCPD HQ AIR UNIT',
    padX: -182,
    padY: 64,
    padZ: 26,
    padRadius: 14.0,
    elevX: -156,
    elevZ: 26,
    liveryColor: 0x121926,
    accentColor: 0xf1f5f9,
    isPolice: true,
  },
  {
    id: 'north_precinct',
    name: 'NORTH MARINA PRECINCT',
    padX: 130,
    padY: 56,
    padZ: -234,
    padRadius: 13.5,
    elevX: 104,
    elevZ: -234,
    liveryColor: 0x0f172a,
    accentColor: 0x38bdf8,
    isPolice: true,
  },
  {
    id: 'little_tokyo_pad',
    name: 'LITTLE TOKYO SKYDECK',
    padX: 390,
    padY: 74,
    padZ: -130,
    padRadius: 13.5,
    elevX: 364,
    elevZ: -130,
    liveryColor: 0x9d174d,
    accentColor: 0xfef08a,
    isPolice: false,
  },
];

function createHelipadTexture(isPolice: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isPolice ? '#1e2736' : '#252b34';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 4;
  for (let r = 80; r < 240; r += 40) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = isPolice ? '#38bdf8' : '#ffca28';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(256, 256, 214, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = isPolice ? '#ff4455' : '#f2f6fb';
  ctx.lineWidth = 6;
  ctx.setLineDash([28, 20]);
  ctx.beginPath();
  ctx.arc(256, 256, 174, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(172, 146, 38, 220);
  ctx.fillRect(302, 146, 38, 220);
  ctx.fillRect(172, 236, 168, 40);
  if (isPolice) {
    ctx.font = 'bold 46px Arial, sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'center';
    ctx.fillText('POLICE', 256, 428);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class HeliportManager {
  private scene: THREE.Scene;
  private group = new THREE.Group();
  private ports: HeliportRuntime[] = [];
  private padTex: THREE.CanvasTexture;
  private policePadTex: THREE.CanvasTexture;
  private deckMat: THREE.MeshStandardMaterial;
  private policeDeckMat: THREE.MeshStandardMaterial;
  private steelMat = new THREE.MeshStandardMaterial({ color: 0x38414f, roughness: 0.42, metalness: 0.78 });
  private pillarMat = new THREE.MeshStandardMaterial({ color: 0x1d2532, roughness: 0.35, metalness: 0.55 });
  private portalMat = new THREE.MeshBasicMaterial({
    color: 0x26e6ff,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private policePortalMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  private policeBeaconBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  private glassMat = createVehicleGlassMaterial({
    color: 0x10283d,
    opacity: 0.56,
    doubleSide: true,
    depthWrite: false,
    absorbRgb: [0.32, 0.16, 0.10],
    reflScale: 0.86,
    opacityBoost: 0.36,
    cacheTag: 'heli_flyable',
  });
  private rotorMat = new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.48, metalness: 0.62 });
  private ownedBodyMats: THREE.MeshPhysicalMaterial[] = [];
  private spotConeGeo: THREE.ConeGeometry;
  private spotPoolGeo: THREE.CircleGeometry;
  private readonly _upVec = new THREE.Vector3(0, -1, 0);
  private readonly _axisY = new THREE.Vector3(0, 1, 0);
  private readonly _tmpDir = new THREE.Vector3();
  private readonly _coneQuat = new THREE.Quaternion();
  private readonly _invYawQuat = new THREE.Quaternion();
  private elapsed = 0;

  // Parachute 3D canopy attached to player foot mesh when deployed
  public readonly parachuteGroup: THREE.Group;
  private chuteBuilt = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.padTex = createHelipadTexture(false);
    this.policePadTex = createHelipadTexture(true);
    this.deckMat = new THREE.MeshStandardMaterial({
      map: this.padTex,
      roughness: 0.78,
      metalness: 0.12,
    });
    this.policeDeckMat = new THREE.MeshStandardMaterial({
      map: this.policePadTex,
      roughness: 0.74,
      metalness: 0.18,
    });
    this.spotConeGeo = new THREE.ConeGeometry(8.5, 1.0, 24, 1, true);
    this.spotConeGeo.translate(0, -0.5, 0);
    this.spotPoolGeo = new THREE.CircleGeometry(9.2, 28);
    this.spotPoolGeo.rotateX(-Math.PI / 2);

    this.parachuteGroup = this.buildParachuteRig();
    this.parachuteGroup.visible = false;
    this.scene.add(this.group);
    this.buildHeliports();
  }

  private buildParachuteRig(): THREE.Group {
    const g = new THREE.Group();
    const panels = [0xff4b4b, 0xfafafa, 0x26b8ff, 0xfafafa, 0xffca28];
    const canopyY = 3.65;
    const span = 5.4;
    const panelW = span / panels.length;

    for (let i = 0; i < panels.length; i++) {
      const offX = (i - (panels.length - 1) / 2) * panelW;
      const archY = -Math.pow(Math.abs(i - (panels.length - 1) / 2), 1.7) * 0.22;
      const mat = new THREE.MeshStandardMaterial({
        color: panels[i],
        roughness: 0.55,
        metalness: 0.05,
        side: THREE.DoubleSide,
      });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(panelW + 0.03, 0.24, 2.35), mat);
      panel.position.set(offX, canopyY + archY, 0);
      panel.rotation.z = -offX * 0.12;
      g.add(panel);
    }

    const linePositions: number[] = [];
    for (const side of [-1, 1]) {
      for (const lz of [-0.95, -0.32, 0.32, 0.95]) {
        const topX = side * 2.35;
        linePositions.push(topX, canopyY - 0.36, lz, side * 0.28, 1.48, lz * 0.18);
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: 0xe8edf5, transparent: true, opacity: 0.85 });
    g.add(new THREE.LineSegments(lineGeo, lineMat));
    this.chuteBuilt = true;
    return g;
  }

  private buildMaverick(def: HeliportDef): MaverickEntity {
    const isPolice = !!def.isPolice;
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const paintMat = createVehicleClearcoatMaterial(def.liveryColor, {
      finish: isPolice ? 'metallic' : 'candy',
      roughness: isPolice ? 0.16 : 0.12,
      metalness: isPolice ? 0.72 : 0.68,
      clearcoat: 1.0,
      clearcoatRoughness: isPolice ? 0.02 : 0.014,
      coatStrength: isPolice ? 1.24 : 1.38,
      pearlShift: isPolice ? 0.38 : 0.78,
      flakeStrength: 0.82,
      envMapIntensity: 2.65,
    });
    const accentMat = createVehicleClearcoatMaterial(def.accentColor, {
      finish: 'metallic',
      roughness: 0.15,
      metalness: 0.44,
      clearcoat: 1.0,
      clearcoatRoughness: 0.024,
      coatStrength: 1.05,
      pearlShift: 0.3,
      flakeStrength: 0.5,
      envMapIntensity: 2.25,
    });
    this.ownedBodyMats.push(paintMat, accentMat);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.48, 4.1), paintMat);
    cabin.position.set(0, 1.38, 0.2);
    bodyPivot.add(cabin);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.22, isPolice ? 0.44 : 0.32, 3.85), accentMat);
    stripe.position.set(0, 1.18, 0.18);
    bodyPivot.add(stripe);

    const engineCowling = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.62, 2.35), paintMat);
    engineCowling.position.set(0, 2.32, -0.15);
    bodyPivot.add(engineCowling);

    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.08, 1.55, 12), paintMat);
    nose.rotation.x = Math.PI / 2;
    nose.scale.set(1, 1, 0.68);
    nose.position.set(0, 1.16, 2.65);
    bodyPivot.add(nose);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(1.04, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.glassMat,
    );
    canopy.rotation.x = Math.PI * 0.31;
    canopy.scale.set(0.98, 0.82, 1.32);
    canopy.position.set(0, 1.48, 2.02);
    bodyPivot.add(canopy);

    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 5.4, 10), paintMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 1.58, -4.35);
    bodyPivot.add(boom);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.11, 0.72), accentMat);
    hStab.position.set(0, 1.62, -5.65);
    bodyPivot.add(hStab);

    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.72, 1.05), paintMat);
    vStab.position.set(0, 2.15, -6.92);
    vStab.rotation.x = -0.28;
    bodyPivot.add(vStab);

    for (const sx of [-1.05, 1.05]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.1, 10), sharedChromeMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.08, 0.35);
      bodyPivot.add(skid);

      const frontTip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.6), sharedChromeMat);
      frontTip.position.set(sx, 0.22, 2.55);
      frontTip.rotation.x = -0.45;
      bodyPivot.add(frontTip);

      for (const sz of [-0.9, 1.25]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.92, 8), sharedChromeMat);
        strut.position.set(sx * 0.85, 0.48, sz);
        strut.rotation.z = sx > 0 ? -0.32 : 0.32;
        bodyPivot.add(strut);
      }
    }

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.9, -0.08);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.56, 12), sharedChromeMat);
    mast.position.y = -0.22;
    mainRotor.add(mast);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), sharedChromeMat);
    mainRotor.add(hub);
    for (let bi = 0; bi < 4; bi++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 5.1), this.rotorMat);
      const ang = (bi * Math.PI) / 2;
      blade.position.set(Math.sin(ang) * 2.55, 0.02, Math.cos(ang) * 2.55);
      blade.rotation.y = ang;
      mainRotor.add(blade);
    }
    bodyPivot.add(mainRotor);

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.24, 2.08, -7.08);
    for (let bi = 0; bi < 2; bi++) {
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 1.45), accentMat);
      tb.rotation.x = bi * (Math.PI / 2);
      tailRotor.add(tb);
    }
    bodyPivot.add(tailRotor);

    // Police emergency roof/side red & blue strobes!
    let redLight: THREE.Mesh | undefined;
    let blueLight: THREE.Mesh | undefined;
    if (isPolice) {
      redLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.16, 0.28),
        new THREE.MeshBasicMaterial({ color: 0xff2233 }),
      );
      redLight.position.set(-0.78, 2.26, 0.95);
      blueLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.16, 0.28),
        new THREE.MeshBasicMaterial({ color: 0x2299ff }),
      );
      blueLight.position.set(0.78, 2.26, 0.95);
      bodyPivot.add(redLight, blueLight);
    }

    const strobeLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), this.beaconMat);
    strobeLight.position.set(0, 3.02, -6.96);
    bodyPivot.add(strobeLight);

    const headLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: isPolice ? 0xe0f2fe : 0xfff8dc }),
    );
    headLamp.position.set(0, 0.72, 2.75);
    bodyPivot.add(headLamp);

    // Toggleable belly-mounted spotlight cone + ground light pool
    const spotConeMat = new THREE.MeshBasicMaterial({
      color: isPolice ? 0xbae6fd : 0xfff3c4,
      transparent: true,
      opacity: isPolice ? 0.22 : 0.16,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const spotCone = new THREE.Mesh(this.spotConeGeo, spotConeMat);
    spotCone.position.set(0, 0.65, 2.2);
    spotCone.visible = false;
    root.add(spotCone);

    const spotPoolMat = new THREE.MeshBasicMaterial({
      color: isPolice ? 0x93d5ff : 0xffeaa7,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const spotPool = new THREE.Mesh(this.spotPoolGeo, spotPoolMat);
    spotPool.position.set(def.padX, 0.11, def.padZ);
    spotPool.visible = false;
    this.group.add(spotPool);

    const pos = new THREE.Vector3(def.padX, def.padY + 0.1, def.padZ);
    root.position.copy(pos);
    this.group.add(root);

    return {
      id: `maverick_${def.id}`,
      name: isPolice ? `POLICE AIR — ${def.name}` : `MAVERICK — ${def.name}`,
      isPolice,
      group: root,
      bodyPivot,
      mainRotor,
      tailRotor,
      strobeLight,
      redLight,
      blueLight,
      spotCone,
      spotConeMat,
      spotPool,
      spotPoolMat,
      spotlightOn: isPolice,
      spotlightGroundPos: new THREE.Vector3(def.padX, 0.1, def.padZ),
      pos,
      vel: new THREE.Vector3(),
      yaw: 0,
      pitch: 0,
      roll: 0,
      rotorRpm: 0.12,
      piloted: false,
      homePadId: def.id,
    };
  }

  private buildHeliports() {
    for (const def of HELIPORT_DEFS) {
      const isPolice = !!def.isPolice;
      const root = new THREE.Group();

      const col = new THREE.Mesh(
        new THREE.BoxGeometry(10.5, def.padY, 10.5),
        this.pillarMat,
      );
      col.position.set(def.padX, def.padY * 0.5, def.padZ);
      root.add(col);

      const deckBase = new THREE.Mesh(
        new THREE.CylinderGeometry(def.padRadius + 0.9, def.padRadius - 0.6, 1.5, 32),
        this.steelMat,
      );
      deckBase.position.set(def.padX, def.padY - 0.75, def.padZ);
      root.add(deckBase);

      const deckTop = new THREE.Mesh(
        new THREE.CircleGeometry(def.padRadius, 40).rotateX(-Math.PI / 2),
        isPolice ? this.policeDeckMat : this.deckMat,
      );
      deckTop.position.set(def.padX, def.padY + 0.04, def.padZ);
      root.add(deckTop);

      const beacons: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const bx = def.padX + Math.cos(ang) * (def.padRadius + 0.15);
        const bz = def.padZ + Math.sin(ang) * (def.padRadius + 0.15);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.0, 6), this.steelMat);
        post.position.set(bx, def.padY + 0.5, bz);
        root.add(post);
        if (i % 2 === 0) {
          const bulbMat = isPolice && i % 4 === 2 ? this.policeBeaconBlueMat : this.beaconMat;
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bulbMat);
          bulb.position.set(bx, def.padY + 1.1, bz);
          root.add(bulb);
          beacons.push(bulb);
        }
      }

      const portalMat = isPolice ? this.policePortalMat : this.portalMat;
      const topPortalRing = new THREE.Mesh(
        new THREE.RingGeometry(1.45, 2.0, 28).rotateX(-Math.PI / 2),
        portalMat,
      );
      topPortalRing.position.set(def.padX - def.padRadius * 0.65, def.padY + 0.12, def.padZ);
      root.add(topPortalRing);

      const groundPortalRing = new THREE.Mesh(
        new THREE.RingGeometry(1.65, 2.35, 32).rotateX(-Math.PI / 2),
        portalMat,
      );
      groundPortalRing.position.set(def.elevX, 0.1, def.elevZ);
      root.add(groundPortalRing);

      const kioskCol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.2, 8), this.steelMat);
      kioskCol.position.set(def.elevX - 2.3, 2.1, def.elevZ);
      root.add(kioskCol);
      const kioskSign = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.85, 0.2),
        new THREE.MeshBasicMaterial({ color: isPolice ? 0x3b82f6 : 0x26e6ff }),
      );
      kioskSign.position.set(def.elevX - 2.3, 4.0, def.elevZ);
      root.add(kioskSign);

      this.group.add(root);

      const maverick = this.buildMaverick(def);
      this.ports.push({
        def,
        group: root,
        beacons,
        groundPortalRing,
        topPortalRing,
        maverick,
      });
    }
  }

  public getNearestGroundElevator(x: number, y: number, z: number, maxDist = 5.0): HeliportDef | null {
    if (y > 4) return null;
    let best: HeliportDef | null = null;
    let bestD = maxDist;
    for (const p of this.ports) {
      const d = Math.hypot(x - p.def.elevX, z - p.def.elevZ);
      if (d < bestD) {
        bestD = d;
        best = p.def;
      }
    }
    return best;
  }

  public getNearestTopElevator(x: number, y: number, z: number, maxDist = 5.0): HeliportDef | null {
    let best: HeliportDef | null = null;
    let bestD = maxDist;
    for (const p of this.ports) {
      if (Math.abs(y - p.def.padY) > 6) continue;
      const ex = p.def.padX - p.def.padRadius * 0.65;
      const d = Math.hypot(x - ex, z - p.def.padZ);
      if (d < bestD) {
        bestD = d;
        best = p.def;
      }
    }
    return best;
  }

  public getNearestMaverick(x: number, y: number, z: number, maxDist = 6.5): MaverickEntity | null {
    let best: MaverickEntity | null = null;
    let bestD = maxDist;
    for (const p of this.ports) {
      if (p.maverick.piloted) continue;
      const d = Math.hypot(x - p.maverick.pos.x, z - p.maverick.pos.z);
      if (d < bestD && Math.abs(y - p.maverick.pos.y) < 5.0) {
        bestD = d;
        best = p.maverick;
      }
    }
    return best;
  }

  public respawnPadMaverick(portId: string) {
    const p = this.ports.find((rt) => rt.def.id === portId);
    if (!p || p.maverick.piloted) return;
    p.maverick.pos.set(p.def.padX, p.def.padY + 0.1, p.def.padZ);
    p.maverick.vel.set(0, 0, 0);
    p.maverick.yaw = 0;
    p.maverick.pitch = 0;
    p.maverick.roll = 0;
    p.maverick.rotorRpm = 0.15;
    p.maverick.group.position.copy(p.maverick.pos);
    p.maverick.group.rotation.set(0, 0, 0);
  }

  public getPadGroundY(x: number, z: number, currentY: number): number | null {
    for (const p of this.ports) {
      const d = Math.hypot(x - p.def.padX, z - p.def.padZ);
      if (d <= p.def.padRadius + 0.4 && currentY >= p.def.padY - 2.5) {
        return p.def.padY;
      }
    }
    return null;
  }

  public update(dt: number, pursuitTarget?: { x: number; z: number } | null) {
    this.elapsed += dt;
    const blink = Math.floor(this.elapsed * 2.1) % 2 === 0;
    const fastFlash = Math.floor(this.elapsed * 8.0) % 2 === 0;
    const pulse = 1 + 0.08 * Math.sin(this.elapsed * 4.2);

    for (const p of this.ports) {
      for (const b of p.beacons) b.visible = blink;
      p.groundPortalRing.scale.set(pulse, pulse, 1);
      p.topPortalRing.scale.set(pulse, pulse, 1);

      const m = p.maverick;
      const targetRpm = m.piloted ? 1.0 : 0.16;
      m.rotorRpm = THREE.MathUtils.damp(m.rotorRpm, targetRpm, m.piloted ? 2.8 : 0.85, dt);
      m.mainRotor.rotation.y += dt * (2.5 + m.rotorRpm * 34);
      m.tailRotor.rotation.x += dt * (4.0 + m.rotorRpm * 42);
      m.strobeLight.visible = blink;

      if (m.isPolice && m.redLight && m.blueLight) {
        const showAlert = m.piloted || m.spotlightOn;
        m.redLight.visible = showAlert ? fastFlash : blink;
        m.blueLight.visible = showAlert ? !fastFlash : !blink;
      }

      if (!m.piloted) {
        const padY = this.getPadGroundY(m.pos.x, m.pos.z, m.pos.y);
        const floorY = padY !== null ? padY + 0.1 : 0.1;
        if (m.pos.y > floorY + 0.08) {
          m.vel.y -= 14 * dt;
          m.pos.y = Math.max(floorY, m.pos.y + m.vel.y * dt);
          m.pos.x += m.vel.x * dt;
          m.pos.z += m.vel.z * dt;
          m.vel.x *= Math.exp(-2.4 * dt);
          m.vel.z *= Math.exp(-2.4 * dt);
        } else {
          m.pos.y = floorY;
          m.vel.set(0, 0, 0);
        }
        m.pitch = THREE.MathUtils.damp(m.pitch, 0, 4, dt);
        m.roll = THREE.MathUtils.damp(m.roll, 0, 4, dt);
      }

      // Belly spotlight beam & ground projection pool (only active while piloted & flying!)
      const showSpot = m.piloted && m.spotlightOn && m.pos.y > 4.5;
      m.spotCone.visible = showSpot;
      m.spotPool.visible = showSpot;
      if (showSpot) {
        const podWorldX = m.pos.x + Math.sin(m.yaw) * 2.2;
        const podWorldY = m.pos.y + 0.65;
        const podWorldZ = m.pos.z + Math.cos(m.yaw) * 2.2;
        const leadDist = Math.min(36, Math.max(10, m.pos.y * 0.42));
        let tx = m.pos.x + Math.sin(m.yaw) * leadDist;
        let tz = m.pos.z + Math.cos(m.yaw) * leadDist;

        // Slight magnetic auto-tracking toward nearby pursuit target when flying close!
        let locked = false;
        if (pursuitTarget) {
          const pd = Math.hypot(pursuitTarget.x - tx, pursuitTarget.z - tz);
          if (pd < 24) {
            const blend = Math.max(0.2, 1 - pd / 24);
            tx = THREE.MathUtils.lerp(tx, pursuitTarget.x, blend * 0.72);
            tz = THREE.MathUtils.lerp(tz, pursuitTarget.z, blend * 0.72);
            locked = Math.hypot(pursuitTarget.x - tx, pursuitTarget.z - tz) < 13.5;
          }
        }
        m.spotlightGroundPos.set(tx, 0.12, tz);

        this._tmpDir.set(tx - podWorldX, 0.12 - podWorldY, tz - podWorldZ);
        const beamLen = Math.max(4, this._tmpDir.length());
        this._tmpDir.divideScalar(beamLen);
        this._coneQuat.setFromUnitVectors(this._upVec, this._tmpDir);
        this._invYawQuat.setFromAxisAngle(this._axisY, -m.yaw);

        m.spotCone.quaternion.copy(this._coneQuat).premultiply(this._invYawQuat);
        const spread = THREE.MathUtils.clamp(beamLen / 46, 0.72, 1.55);
        m.spotCone.scale.set(spread, beamLen, spread);
        m.spotConeMat.color.setHex(locked ? 0xff7b42 : m.isPolice ? 0xbbe6ff : 0xfff3c4);
        m.spotConeMat.opacity = locked ? 0.34 : m.isPolice ? 0.23 : 0.16;

        m.spotPool.position.set(tx, 0.12, tz);
        m.spotPool.scale.set(spread * 1.12, 1, spread * 1.12);
        m.spotPoolMat.color.setHex(locked ? 0xff6b35 : m.isPolice ? 0x93d5ff : 0xffeaa7);
        m.spotPoolMat.opacity = locked ? 0.56 : 0.34;
      }

      m.group.position.copy(m.pos);
      m.group.rotation.y = m.yaw;
      m.bodyPivot.rotation.x = m.pitch;
      m.bodyPivot.rotation.z = m.roll;
    }
  }

  public getHeliportBlips(): HeliportBlip[] {
    return this.ports.map((p) => ({
      x: p.def.elevX,
      z: p.def.elevZ,
      padX: p.def.padX,
      padZ: p.def.padZ,
      name: p.def.name,
      isPolice: p.def.isPolice,
    }));
  }

  public getMaverickBlips(): MaverickBlip[] {
    return this.ports.map((p) => ({
      x: p.maverick.pos.x,
      z: p.maverick.pos.z,
      yaw: p.maverick.yaw,
      piloted: p.maverick.piloted,
      isPolice: p.maverick.isPolice,
    }));
  }

  public dispose() {
    this.padTex.dispose();
    this.policePadTex.dispose();
    this.deckMat.dispose();
    this.policeDeckMat.dispose();
    this.steelMat.dispose();
    this.pillarMat.dispose();
    this.portalMat.dispose();
    this.policePortalMat.dispose();
    this.beaconMat.dispose();
    this.policeBeaconBlueMat.dispose();
    this.glassMat.dispose();
    this.rotorMat.dispose();
    this.spotConeGeo.dispose();
    this.spotPoolGeo.dispose();
    for (const m of this.ownedBodyMats) m.dispose();
    this.ownedBodyMats = [];
    for (const p of this.ports) {
      p.maverick.spotConeMat.dispose();
      p.maverick.spotPoolMat.dispose();
    }
    if (this.chuteBuilt) {
      this.parachuteGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (mat && !Array.isArray(mat)) mat.dispose();
      });
    }
    this.scene.remove(this.group);
  }
}
