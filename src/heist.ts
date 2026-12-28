import * as THREE from 'three';

export type HeistPhase = 'idle' | 'drill' | 'crack' | 'loot' | 'escape';

export interface HeistHudState {
  active: boolean;
  phase: HeistPhase;
  title: string;
  objective: string;
  drillProgress: number; // 0..1
  drillHeat: number; // 0..1
  drillJammed: boolean;
  pinsCracked: number;
  totalPins: number;
  dialAngle: number; // 0..1 normalized
  targetStart: number; // 0..1
  targetWidth: number; // 0..1
  lootTaken: number;
  lootTotal: number;
  enemiesAlive: number;
  crewAlive: number;
  escapeX: number;
  escapeZ: number;
}

export interface HeistBlip {
  x: number;
  z: number;
  active: boolean;
  phase: HeistPhase;
  escapeX: number;
  escapeZ: number;
}

interface CrewMember {
  name: string;
  mesh: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightArm: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  muzzleTimer: number;
  phase: number;
  alive: boolean;
}

interface SwatUnit {
  mesh: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightArm: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  fireCooldown: number;
  muzzleTimer: number;
  walkPhase: number;
  alive: boolean;
}

interface GoldPallet {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  value: number;
  collected: boolean;
}

interface HeistTracer {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

export interface HeistCallbacks {
  onPlayerDamage: (amount: number) => void;
  onCash: (amount: number) => void;
  onScore: (amount: number) => void;
  onRaiseWanted: (stars: number, msg: string) => void;
  onShot: (isCrew: boolean) => void;
  onHitMarker: () => void;
  onSparks: (x: number, y: number, z: number, count: number) => void;
  onBanner: (text: string, color: string, dur: number) => void;
  onHeistCompleted: (payout: number) => void;
  onPickupSound: () => void;
}

export const HEIST_BANK_POS = { x: 156, z: -52 };
export const HEIST_ESCAPE_POS = { x: 269.8, z: 9.8 };

function createCasinoSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, '#101420');
  grad.addColorStop(0.5, '#261830');
  grad.addColorStop(1, '#101420');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#ffcf48';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffe074';
  ctx.font = '900 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('◆ DIAMOND BANK & CASINO ◆', 256, 46);
  ctx.fillStyle = '#5ef0ff';
  ctx.font = '800 20px Arial, sans-serif';
  ctx.fillText('NAPAD KOOPERACYJNY • SKARBIEC $15,000', 256, 88);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BankCasinoHeistManager {
  private scene: THREE.Scene;
  private group = new THREE.Group();
  private phase: HeistPhase = 'idle';
  private elapsed = 0;

  // Vault geometry
  private vaultDoorPivot: THREE.Group;
  private vaultOpenAngle = 0;
  private lasersGroup: THREE.Group;
  private drillRig: THREE.Group;
  private drillBit: THREE.Mesh;
  private drillLedMat: THREE.MeshBasicMaterial;
  private startRing: THREE.Mesh;
  private startBeacon: THREE.Mesh;
  private escapeRing: THREE.Mesh;
  private escapeBeacon: THREE.Mesh;
  private goldPallets: GoldPallet[] = [];

  // Cooperative crew & SWAT defenders
  private crew: CrewMember[] = [];
  private swat: SwatUnit[] = [];
  private tracers: HeistTracer[] = [];
  private swatSpawnTimer = 0;
  private swatWaveCount = 0;

  // Drill & Vault Tumbler mini-game state
  private drillProgress = 0; // 0..1
  private drillHeat = 0; // 0..1
  private drillJammed = false;
  private drillSparkTimer = 0;

  private pinsCracked = 0;
  private totalPins = 3;
  private dialAngle = 0;
  private dialSpeed = 0.72;
  private targetStart = 0.35;
  private targetWidth = 0.16;

  private lootTaken = 0;
  private lootValueSum = 0;

  // Shared materials & geos
  private signTex: THREE.CanvasTexture;
  private tracerGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 5).rotateX(Math.PI / 2);
  private crewTracerMat = new THREE.MeshBasicMaterial({ color: 0x4ae4ff, transparent: true, opacity: 0.92 });
  private swatTracerMat = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.92 });
  private muzzleGeo = new THREE.SphereGeometry(0.14, 6, 6);
  private muzzleMat = new THREE.MeshBasicMaterial({ color: 0xffe484 });
  private skinMat = new THREE.MeshStandardMaterial({ color: 0xc89572, roughness: 0.72 });
  private darkGearMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.7, metalness: 0.2 });

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.signTex = createCasinoSignTexture();
    this.vaultDoorPivot = new THREE.Group();
    this.lasersGroup = new THREE.Group();
    this.drillRig = new THREE.Group();
    this.drillLedMat = new THREE.MeshBasicMaterial({ color: 0x3dff9e });
    this.drillBit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.14, 1.05, 8).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xdfe6f0, metalness: 0.92, roughness: 0.2 }),
    );
    this.startRing = new THREE.Mesh();
    this.startBeacon = new THREE.Mesh();
    this.escapeRing = new THREE.Mesh();
    this.escapeBeacon = new THREE.Mesh();

    this.buildLandmark();
    this.scene.add(this.group);
  }

  private buildLandmark() {
    const bx = HEIST_BANK_POS.x;
    const bz = HEIST_BANK_POS.z;

    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.25, metalness: 0.08 });
    const darkMarbleMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.22, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc83b, roughness: 0.22, metalness: 0.88 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c6675, roughness: 0.3, metalness: 0.9 });

    // Raised marble casino lobby deck
    const floor = new THREE.Mesh(new THREE.BoxGeometry(26, 0.22, 18), darkMarbleMat);
    floor.position.set(bx, 0.11, bz);
    this.group.add(floor);

    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.24, 16),
      new THREE.MeshStandardMaterial({ color: 0x7c1428, roughness: 0.85 }),
    );
    carpet.position.set(bx, 0.12, bz + 1);
    this.group.add(carpet);

    // Back vault housing wall + ornate marble columns
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(24, 9.5, 1.4), marbleMat);
    backWall.position.set(bx, 4.75, bz - 8.3);
    this.group.add(backWall);

    for (const sx of [-11, -7, 7, 11]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 9.0, 12), marbleMat);
      col.position.set(bx + sx, 4.5, bz + 7.2);
      this.group.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 1.7), goldMat);
      cap.position.set(bx + sx, 8.95, bz + 7.2);
      this.group.add(cap);
    }

    // Marquee canopy roof + illuminated Diamond Bank & Casino sign
    const roof = new THREE.Mesh(new THREE.BoxGeometry(26.5, 0.9, 18.8), darkMarbleMat);
    roof.position.set(bx, 9.45, bz);
    this.group.add(roof);

    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(18, 3.6, 0.35),
      new THREE.MeshBasicMaterial({ map: this.signTex }),
    );
    signBoard.position.set(bx, 11.4, bz + 9.0);
    this.group.add(signBoard);

    // Massive hinged circular Titanium Vault Door
    this.vaultDoorPivot.position.set(bx - 3.3, 3.6, bz - 7.35);
    const doorDisc = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.65, 28).rotateX(Math.PI / 2), steelMat);
    doorDisc.position.set(3.3, 0, 0);
    this.vaultDoorPivot.add(doorDisc);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.22, 10, 28), goldMat);
    rim.position.set(3.3, 0, 0.34);
    this.vaultDoorPivot.add(rim);

    // Spoked brass vault locking wheel
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.1, 8, 20), goldMat);
    wheel.position.set(3.3, 0, 0.48);
    this.vaultDoorPivot.add(wheel);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.84, 6), goldMat);
      spoke.position.set(3.3, 0, 0.48);
      spoke.rotation.z = (i * Math.PI) / 4;
      this.vaultDoorPivot.add(spoke);
    }
    this.group.add(this.vaultDoorPivot);

    // Vault security red laser grid (deactivates when cracked!)
    const laserMat = new THREE.MeshBasicMaterial({ color: 0xff2442, transparent: true, opacity: 0.72 });
    for (let ly = 1.2; ly <= 5.2; ly += 1.0) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.05, 0.05), laserMat);
      beam.position.set(bx, ly, bz - 6.1);
      this.lasersGroup.add(beam);
    }
    this.group.add(this.lasersGroup);

    // Heavy Thermal Drill Tripod (shown during drill/crack phases)
    this.drillRig.position.set(bx + 0.15, 0.22, bz - 5.9);
    const tripodMat = new THREE.MeshStandardMaterial({ color: 0xffaa1c, roughness: 0.38, metalness: 0.65 });
    for (const ang of [-0.6, 0.6, Math.PI]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.75, 6), tripodMat);
      leg.position.set(Math.sin(ang) * 0.55, 1.25, Math.cos(ang) * 0.55);
      leg.rotation.z = Math.sin(ang) * 0.35;
      leg.rotation.x = -Math.cos(ang) * 0.35;
      this.drillRig.add(leg);
    }
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.62, 1.05), tripodMat);
    body.position.set(0, 2.55, 0);
    this.drillRig.add(body);
    this.drillBit.position.set(0, 2.55, -0.82);
    this.drillRig.add(this.drillBit);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), this.drillLedMat);
    led.position.set(0, 2.98, 0.32);
    this.drillRig.add(led);
    this.drillRig.visible = false;
    this.group.add(this.drillRig);

    // 4 gleaming Gold Bullion & Cash Stack Pallets inside vault alcove
    const palletOffsets: Array<[number, number, number]> = [
      [-4.2, -3.4, 2500],
      [-1.4, -3.2, 2500],
      [1.4, -3.2, 2500],
      [4.2, -3.4, 2500],
    ];
    for (const [ox, oz, val] of palletOffsets) {
      const pGroup = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.22, 1.1),
        new THREE.MeshStandardMaterial({ color: 0x5d432c, roughness: 0.85 }),
      );
      base.position.y = 0.32;
      pGroup.add(base);
      for (let gx = -0.45; gx <= 0.45; gx += 0.45) {
        for (let gy = 0; gy < 3; gy++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.72), goldMat);
          bar.position.set(gx, 0.52 + gy * 0.17, 0);
          pGroup.add(bar);
        }
      }
      const glow = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.25, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffdf5a, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
      );
      glow.position.y = 0.25;
      pGroup.add(glow);
      const pos = new THREE.Vector3(bx + ox, 0.22, bz + oz);
      pGroup.position.set(pos.x, 0, pos.z);
      pGroup.visible = false;
      this.group.add(pGroup);
      this.goldPallets.push({ mesh: pGroup, pos, value: val, collected: false });
    }

    // Glowing Gold Diamond Entrance Ring on the plaza front
    this.startRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.3, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffcf48, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.startRing.position.set(bx, 0.26, bz + 9.2);
    this.group.add(this.startRing);

    this.startBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.4, 28, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffcf48,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.startBeacon.position.set(bx, 14, bz + 9.2);
    this.group.add(this.startBeacon);

    // Escape drop-zone green beacon at Ocean Beach Pier
    this.escapeRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.2, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x3dff9e, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.escapeRing.position.set(HEIST_ESCAPE_POS.x, 0.14, HEIST_ESCAPE_POS.z);
    this.escapeRing.visible = false;
    this.group.add(this.escapeRing);

    this.escapeBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.0, 42, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x3dff9e,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.escapeBeacon.position.set(HEIST_ESCAPE_POS.x, 21, HEIST_ESCAPE_POS.z);
    this.escapeBeacon.visible = false;
    this.group.add(this.escapeBeacon);
  }

  private createActorMesh(armorHex: number, visorHex: number) {
    const g = new THREE.Group();
    const vestMat = new THREE.MeshStandardMaterial({ color: armorHex, roughness: 0.45, metalness: 0.25 });
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.15, 0.84, 0);
    const ll = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), this.darkGearMat);
    ll.position.y = -0.39;
    leftLeg.add(ll);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.15, 0.84, 0);
    const rl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), this.darkGearMat);
    rl.position.y = -0.39;
    rightLeg.add(rl);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.7, 0.34), vestMat);
    torso.position.y = 1.18;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), this.skinMat);
    head.position.y = 1.72;
    const helmet = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.14, 10), this.darkGearMat);
    helmet.position.y = 1.82;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.12), new THREE.MeshBasicMaterial({ color: visorHex }));
    visor.position.set(0, 1.74, 0.18);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.38, 1.44, 0);
    const ra = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.18), vestMat);
    ra.position.y = -0.24;
    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.58), this.darkGearMat);
    rifle.position.set(0, -0.44, 0.32);
    const muzzleFlash = new THREE.Mesh(this.muzzleGeo, this.muzzleMat);
    muzzleFlash.position.set(0, -0.44, 0.65);
    muzzleFlash.visible = false;
    rightArm.add(ra, rifle, muzzleFlash);
    rightArm.rotation.x = -1.42;

    g.add(leftLeg, rightLeg, torso, head, helmet, visor, rightArm);
    return { g, leftLeg, rightLeg, rightArm, muzzleFlash };
  }

  private spawnCrew() {
    this.clearActors();
    const specs: Array<{ name: string; ox: number; oz: number; col: number; visor: number }> = [
      { name: 'VEX', ox: -4.2, oz: 1.5, col: 0x2674ff, visor: 0x62f0ff },
      { name: 'KAI', ox: 4.2, oz: 1.5, col: 0x9c28b0, visor: 0xffd23f },
    ];
    for (const s of specs) {
      const m = this.createActorMesh(s.col, s.visor);
      const pos = new THREE.Vector3(HEIST_BANK_POS.x + s.ox, 0.22, HEIST_BANK_POS.z + s.oz);
      m.g.position.copy(pos);
      this.group.add(m.g);
      this.crew.push({
        name: s.name,
        mesh: m.g,
        leftLeg: m.leftLeg,
        rightLeg: m.rightLeg,
        rightArm: m.rightArm,
        muzzleFlash: m.muzzleFlash,
        pos,
        yaw: 0,
        hp: 180,
        maxHp: 180,
        fireCooldown: 0.4 + Math.random() * 0.4,
        muzzleTimer: 0,
        phase: Math.random() * Math.PI * 2,
        alive: true,
      });
    }
  }

  private spawnSwatWave(count: number) {
    for (let i = 0; i < count; i++) {
      const m = this.createActorMesh(0x1f2b3a, 0xff4455);
      const sx = HEIST_BANK_POS.x + (i - (count - 1) / 2) * 3.8 + (Math.random() - 0.5) * 2.0;
      const sz = HEIST_BANK_POS.z + 18 + Math.random() * 6;
      const pos = new THREE.Vector3(sx, 0, sz);
      m.g.position.copy(pos);
      this.group.add(m.g);
      this.swat.push({
        mesh: m.g,
        leftLeg: m.leftLeg,
        rightLeg: m.rightLeg,
        rightArm: m.rightArm,
        muzzleFlash: m.muzzleFlash,
        pos,
        yaw: Math.PI,
        hp: 85,
        fireCooldown: 0.9 + Math.random() * 0.8,
        muzzleTimer: 0,
        walkPhase: 0,
        alive: true,
      });
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, isCrew: boolean) {
    const len = Math.max(0.5, from.distanceTo(to));
    const mat = (isCrew ? this.crewTracerMat : this.swatTracerMat).clone();
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.scale.set(1, 1, len);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.lookAt(to);
    this.group.add(mesh);
    this.tracers.push({ mesh, age: 0, maxAge: 0.08 });
  }

  public isNearStart(x: number, y: number, z: number, dist = 6.2): boolean {
    if (this.phase !== 'idle' || y > 4) return false;
    return Math.hypot(x - HEIST_BANK_POS.x, z - (HEIST_BANK_POS.z + 9.2)) <= dist;
  }

  public startHeist(cb: HeistCallbacks) {
    if (this.phase !== 'idle') return;
    this.phase = 'drill';
    this.drillProgress = 0;
    this.drillHeat = 0.1;
    this.drillJammed = false;
    this.pinsCracked = 0;
    this.dialAngle = 0;
    this.targetStart = 0.25 + Math.random() * 0.45;
    this.targetWidth = 0.16;
    this.lootTaken = 0;
    this.lootValueSum = 0;
    this.vaultOpenAngle = 0;
    this.swatWaveCount = 1;
    this.swatSpawnTimer = 11.5;

    this.drillRig.visible = true;
    this.lasersGroup.visible = true;
    this.startRing.visible = false;
    this.startBeacon.visible = false;
    this.escapeRing.visible = false;
    this.escapeBeacon.visible = false;
    for (const p of this.goldPallets) {
      p.collected = false;
      p.mesh.visible = true;
    }

    this.spawnCrew();
    this.spawnSwatWave(4);
    cb.onRaiseWanted(4, 'ALARM W BANKU! ODDZIAŁ SWAT W DRODZE!');
    cb.onBanner('NAPAD ROZPOCZĘTY: OSŁANIAJ WIERTŁO TERMICZNE Z VEX I KAI!', '#ffcf48', 3.8);
  }

  public coolOrUnjamDrill(cb: HeistCallbacks): boolean {
    if (this.phase !== 'drill') return false;
    if (this.drillJammed) {
      this.drillJammed = false;
      this.drillHeat = Math.max(0.2, this.drillHeat - 0.55);
      cb.onPickupSound();
      cb.onBanner('WIERTŁO ODBLOKOWANE! KONTYNUUJEMY WIERCENIE', '#5ee68a', 1.8);
      return true;
    }
    if (this.drillHeat > 0.25) {
      this.drillHeat = Math.max(0, this.drillHeat - 0.35);
      cb.onPickupSound();
      return true;
    }
    return false;
  }

  public tryCrackVaultPin(cb: HeistCallbacks): boolean {
    if (this.phase !== 'crack') return false;
    const hit =
      this.dialAngle >= this.targetStart &&
      this.dialAngle <= this.targetStart + this.targetWidth;
    if (hit) {
      this.pinsCracked += 1;
      cb.onPickupSound();
      cb.onSparks(HEIST_BANK_POS.x, 3.2, HEIST_BANK_POS.z - 6.8, 12);
      if (this.pinsCracked >= this.totalPins) {
        this.phase = 'loot';
        this.drillRig.visible = false;
        this.lasersGroup.visible = false;
        cb.onBanner('SKARBIEC OTWARTY! ZBIERZ WSZYSTKIE 4 PALETY ZŁOTA!', '#3dff9e', 3.4);
      } else {
        this.targetStart = 0.14 + Math.random() * 0.64;
        this.targetWidth = Math.max(0.11, 0.16 - this.pinsCracked * 0.02);
        this.dialSpeed = 0.72 + this.pinsCracked * 0.24;
        cb.onBanner(`ZAPADKA ${this.pinsCracked}/${this.totalPins} ZŁAMANA!`, '#5ee68a', 1.5);
      }
      return true;
    } else {
      cb.onBanner('PUDŁO! SPRÓBUJ PONOWNIE [SPACJA]', '#ff5f6d', 1.2);
      this.spawnSwatWave(1);
      return false;
    }
  }

  public hitTest(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    damage: number,
    cb: HeistCallbacks,
    headshotMult = 2.5,
  ): { hit: boolean; hitPoint?: THREE.Vector3; killed?: boolean; headshot?: boolean } {
    if (this.phase === 'idle') return { hit: false };
    let bestT = maxDist;
    let bestUnit: SwatUnit | null = null;
    const center = new THREE.Vector3();
    const toC = new THREE.Vector3();

    for (const s of this.swat) {
      if (!s.alive) continue;
      center.set(s.pos.x, s.pos.y + 1.05, s.pos.z);
      toC.copy(center).sub(origin);
      const proj = toC.dot(dir);
      if (proj < 0 || proj > bestT) continue;
      const closestSq = toC.lengthSq() - proj * proj;
      if (closestSq <= 0.75 * 0.75) {
        bestT = proj;
        bestUnit = s;
      }
    }
    if (!bestUnit) return { hit: false };
    const hitPoint = origin.clone().addScaledVector(dir, bestT);
    const headshot = hitPoint.y - bestUnit.pos.y >= 1.32;
    bestUnit.hp -= headshot ? damage * headshotMult : damage;
    cb.onHitMarker();
    cb.onSparks(hitPoint.x, hitPoint.y, hitPoint.z, headshot ? 12 : 6);
    if (bestUnit.hp <= 0) {
      bestUnit.alive = false;
      this.group.remove(bestUnit.mesh);
      cb.onCash(headshot ? 350 : 200);
      cb.onScore(headshot ? 300 : 180);
      return { hit: true, hitPoint, killed: true, headshot };
    }
    return { hit: true, hitPoint, killed: false, headshot };
  }

  public update(dt: number, playerPos: THREE.Vector3, isPlaying: boolean, cb: HeistCallbacks) {
    this.elapsed += dt;

    // Pulse idle beacon gently
    if (this.phase === 'idle') {
      const p = 1 + 0.08 * Math.sin(this.elapsed * 3.5);
      this.startRing.scale.set(p, p, 1);
      return;
    }

    // Fade tracer beams
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.age += dt;
      if (t.age >= t.maxAge) {
        this.group.remove(t.mesh);
        (t.mesh.material as THREE.MeshBasicMaterial).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - t.age / t.maxAge);
      }
    }

    // Animate hinged massive Titanium Vault Door swinging open in loot/escape phases
    const targetDoorAngle = this.phase === 'loot' || this.phase === 'escape' ? -Math.PI * 0.58 : 0;
    this.vaultOpenAngle = THREE.MathUtils.damp(this.vaultOpenAngle, targetDoorAngle, 2.2, dt);
    this.vaultDoorPivot.rotation.y = this.vaultOpenAngle;

    // Phase-specific logic
    if (this.phase === 'drill' && isPlaying) {
      if (!this.drillJammed) {
        this.drillBit.rotation.z += dt * 36;
        this.drillProgress = Math.min(1, this.drillProgress + dt * 0.048);
        this.drillHeat = Math.min(1, this.drillHeat + dt * 0.072);
        this.drillLedMat.color.setHex(this.drillHeat > 0.72 ? 0xff4444 : 0x3dff9e);

        this.drillSparkTimer -= dt;
        if (this.drillSparkTimer <= 0) {
          this.drillSparkTimer = 0.14;
          cb.onSparks(HEIST_BANK_POS.x + 0.15, 2.75, HEIST_BANK_POS.z - 7.1, 4);
        }
        if (this.drillHeat >= 0.98) {
          this.drillJammed = true;
          this.drillLedMat.color.setHex(0xff2233);
          cb.onBanner('WIERTŁO PRZEGRZANE! NACIŚNIJ [R] LUB [E], ABY SCHŁODZIĆ!', '#ff5a5a', 2.8);
        }
      } else {
        this.drillLedMat.color.setHex(Math.floor(this.elapsed * 8) % 2 === 0 ? 0xff2233 : 0x440000);
      }

      if (this.drillProgress >= 1) {
        this.phase = 'crack';
        this.dialAngle = 0;
        cb.onBanner('WIERCENIE UKOŃCZONE! ZŁAM ZAMEK [SPACJA] W ZIELONEJ STREFIE!', '#5ee68a', 3.4);
      }
    } else if (this.phase === 'crack' && isPlaying) {
      this.dialAngle = (this.dialAngle + dt * this.dialSpeed) % 1;
      this.drillLedMat.color.setHex(0x26e6ff);
    } else if (this.phase === 'loot' && isPlaying) {
      for (const p of this.goldPallets) {
        if (p.collected) continue;
        const d = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
        if (d < 2.9 && playerPos.y < 6) {
          p.collected = true;
          p.mesh.visible = false;
          this.lootTaken += 1;
          this.lootValueSum += p.value;
          cb.onPickupSound();
          cb.onBanner(`ZEBRANO ŁUP: +$${p.value} (${this.lootTaken}/${this.goldPallets.length})`, '#ffdf5a', 2.0);
        }
      }
      if (this.lootTaken >= this.goldPallets.length) {
        this.phase = 'escape';
        this.escapeRing.visible = true;
        this.escapeBeacon.visible = true;
        cb.onBanner('CAŁE ZŁOTO ZABEZPIECZONE! UCIEKAJ DO ZIELONEGO ZNACZNIKA NA MOLO!', '#3dff9e', 4.0);
      }
    } else if (this.phase === 'escape' && isPlaying) {
      const p = 1 + 0.1 * Math.sin(this.elapsed * 4.5);
      this.escapeRing.scale.set(p, p, 1);
      const dEsc = Math.hypot(playerPos.x - HEIST_ESCAPE_POS.x, playerPos.z - HEIST_ESCAPE_POS.z);
      if (dEsc < 8.5) {
        const totalPayout = this.lootValueSum + 5000;
        cb.onCash(totalPayout);
        cb.onScore(2000);
        cb.onHeistCompleted(totalPayout);
        cb.onPickupSound();
        cb.onBanner(`NAPAD ZAKOŃCZONY! WYPŁATA: +$${totalPayout.toLocaleString('pl-PL')}`, '#3dff9e', 4.8);
        this.reset();
        return;
      }
    }

    // Periodic SWAT reinforcement waves during bank shootout
    if ((this.phase === 'drill' || this.phase === 'crack' || this.phase === 'loot') && isPlaying) {
      this.swatSpawnTimer -= dt;
      const aliveSwat = this.swat.filter((s) => s.alive).length;
      if (this.swatSpawnTimer <= 0 && aliveSwat < 6 && this.swatWaveCount < 6) {
        this.swatSpawnTimer = 11.5;
        this.swatWaveCount += 1;
        this.spawnSwatWave(3);
        cb.onBanner(`NADCHODZI FALA SWAT (${this.swatWaveCount}/6)!`, '#ff5a5a', 2.0);
      }
    }

    // Cooperative AI crewmates flank & lay down blue-tracer covering fire at SWAT
    for (const c of this.crew) {
      if (!c.alive) continue;
      if (c.muzzleTimer > 0) {
        c.muzzleTimer -= dt;
        if (c.muzzleTimer <= 0) c.muzzleFlash.visible = false;
      }
      let bestTarget: SwatUnit | null = null;
      let bestD = 42;
      for (const s of this.swat) {
        if (!s.alive) continue;
        const d = Math.hypot(s.pos.x - c.pos.x, s.pos.z - c.pos.z);
        if (d < bestD) {
          bestD = d;
          bestTarget = s;
        }
      }
      if (bestTarget) {
        c.yaw = Math.atan2(bestTarget.pos.x - c.pos.x, bestTarget.pos.z - c.pos.z);
        c.mesh.rotation.y = c.yaw;
        c.fireCooldown -= dt;
        if (c.fireCooldown <= 0) {
          c.fireCooldown = 0.68 + Math.random() * 0.4;
          c.muzzleFlash.visible = true;
          c.muzzleTimer = 0.06;
          cb.onShot(true);
          const from = new THREE.Vector3(c.pos.x, c.pos.y + 1.4, c.pos.z);
          const to = new THREE.Vector3(bestTarget.pos.x, bestTarget.pos.y + 1.15, bestTarget.pos.z);
          this.spawnTracer(from, to, true);
          if (Math.random() < 0.68) {
            bestTarget.hp -= 28;
            if (bestTarget.hp <= 0) {
              bestTarget.alive = false;
              this.group.remove(bestTarget.mesh);
              cb.onCash(100);
              cb.onScore(90);
            }
          }
        }
      }
    }

    // Tactical SWAT rush lobby entrance and shoot at player/crew
    for (const s of this.swat) {
      if (!s.alive) continue;
      if (s.muzzleTimer > 0) {
        s.muzzleTimer -= dt;
        if (s.muzzleTimer <= 0) s.muzzleFlash.visible = false;
      }
      const dx = playerPos.x - s.pos.x;
      const dz = playerPos.z - s.pos.z;
      const d = Math.hypot(dx, dz);
      s.yaw = Math.atan2(dx, dz);
      s.mesh.rotation.y = s.yaw;
      if (d > 11 && d < 75) {
        s.pos.x += (dx / d) * 3.8 * dt;
        s.pos.z += (dz / d) * 3.8 * dt;
        s.walkPhase += dt * 10;
        const swing = Math.sin(s.walkPhase) * 0.5;
        s.leftLeg.rotation.x = swing;
        s.rightLeg.rotation.x = -swing;
      }
      s.mesh.position.copy(s.pos);

      s.fireCooldown -= dt;
      if (s.fireCooldown <= 0 && d < 46 && isPlaying) {
        s.fireCooldown = 1.05 + Math.random() * 0.7;
        s.muzzleFlash.visible = true;
        s.muzzleTimer = 0.06;
        cb.onShot(false);
        const from = new THREE.Vector3(s.pos.x, s.pos.y + 1.4, s.pos.z);
        const spread = d > 20 ? 2.1 : 1.0;
        const to = new THREE.Vector3(
          playerPos.x + (Math.random() - 0.5) * spread,
          playerPos.y + 1.15,
          playerPos.z + (Math.random() - 0.5) * spread,
        );
        this.spawnTracer(from, to, false);
        if (Math.random() < (d < 16 ? 0.52 : 0.28)) {
          cb.onPlayerDamage(6.5);
        }
      }
    }
  }

  private clearActors() {
    for (const c of this.crew) this.group.remove(c.mesh);
    this.crew = [];
    for (const s of this.swat) this.group.remove(s.mesh);
    this.swat = [];
    for (const t of this.tracers) {
      this.group.remove(t.mesh);
      (t.mesh.material as THREE.MeshBasicMaterial).dispose();
    }
    this.tracers = [];
  }

  public reset() {
    this.phase = 'idle';
    this.drillProgress = 0;
    this.drillHeat = 0;
    this.drillJammed = false;
    this.pinsCracked = 0;
    this.lootTaken = 0;
    this.lootValueSum = 0;
    this.vaultOpenAngle = 0;
    this.vaultDoorPivot.rotation.y = 0;
    this.drillRig.visible = false;
    this.lasersGroup.visible = true;
    this.startRing.visible = true;
    this.startBeacon.visible = true;
    this.escapeRing.visible = false;
    this.escapeBeacon.visible = false;
    for (const p of this.goldPallets) {
      p.collected = false;
      p.mesh.visible = false;
    }
    this.clearActors();
  }

  public getHudState(): HeistHudState {
    const objMap: Record<HeistPhase, string> = {
      idle: 'Naciśnij [E] przy wejściu',
      drill: this.drillJammed ? 'WIERTŁO PRZEGRZANE! Naciśnij [R] / [E]' : 'Osłaniaj wiertło razem z VEX i KAI',
      crack: 'Naciśnij [SPACJĘ] w zielonej strefie',
      loot: `Zbierz złoto ze skarbca (${this.lootTaken}/${this.goldPallets.length})`,
      escape: 'Uciekaj do zielonego znacznika na molo!',
    };
    return {
      active: this.phase !== 'idle',
      phase: this.phase,
      title: 'NAPAD: DIAMOND BANK & CASINO',
      objective: objMap[this.phase],
      drillProgress: this.drillProgress,
      drillHeat: this.drillHeat,
      drillJammed: this.drillJammed,
      pinsCracked: this.pinsCracked,
      totalPins: this.totalPins,
      dialAngle: this.dialAngle,
      targetStart: this.targetStart,
      targetWidth: this.targetWidth,
      lootTaken: this.lootTaken,
      lootTotal: this.goldPallets.length,
      enemiesAlive: this.swat.filter((s) => s.alive).length,
      crewAlive: this.crew.filter((c) => c.alive).length,
      escapeX: HEIST_ESCAPE_POS.x,
      escapeZ: HEIST_ESCAPE_POS.z,
    };
  }

  public getBlip(): HeistBlip {
    return {
      x: HEIST_BANK_POS.x,
      z: HEIST_BANK_POS.z + 9.2,
      active: this.phase !== 'idle',
      phase: this.phase,
      escapeX: HEIST_ESCAPE_POS.x,
      escapeZ: HEIST_ESCAPE_POS.z,
    };
  }

  public getCombatTargets(): Array<{ pos: THREE.Vector3; hp: number; maxHp: number; label: string }> {
    if (this.phase === 'idle') return [];
    const out: Array<{ pos: THREE.Vector3; hp: number; maxHp: number; label: string }> = [];
    for (const s of this.swat) {
      if (!s.alive) continue;
      out.push({
        pos: s.pos,
        hp: s.hp,
        maxHp: 110,
        label: 'SWAT NOOSE',
      });
    }
    return out;
  }

  public dispose() {
    this.clearActors();
    this.signTex.dispose();
    this.tracerGeo.dispose();
    this.crewTracerMat.dispose();
    this.swatTracerMat.dispose();
    this.muzzleGeo.dispose();
    this.muzzleMat.dispose();
    this.skinMat.dispose();
    this.darkGearMat.dispose();
    this.drillLedMat.dispose();
    this.scene.remove(this.group);
  }
}
