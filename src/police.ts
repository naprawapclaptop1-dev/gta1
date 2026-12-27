import * as THREE from 'three';
import { ROAD_CENTERS } from './city';

export interface RoadblockEntity {
  id: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  axis: 'x' | 'z'; // road axis the barrier blocks across
  intact: boolean;
  heavy: boolean;
  hasSpikes: boolean;
  spikeOnly?: boolean;
  spikeTriggered: boolean;
  redLamp: THREE.Mesh;
  blueLamp: THREE.Mesh;
  redPool: THREE.Mesh;
  bluePool: THREE.Mesh;
  copRedLamp?: THREE.Mesh;
  copBlueLamp?: THREE.Mesh;
  spikeGroup?: THREE.Group;
  spikeBeacons?: THREE.Mesh[];
  flares: THREE.Mesh[];
  vel?: THREE.Vector3;
  spin?: THREE.Vector3;
  debrisAge?: number;
}

export interface RoadblockUpdateResult {
  hit: boolean;
  hitX: number;
  hitZ: number;
  spiked: boolean;
  heavyHit: boolean;
}

const _legMat = new THREE.MeshStandardMaterial({ color: 0x363b42, roughness: 0.65, metalness: 0.72 });
const _coneMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.45 });
const _coneBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.85 });
const _concreteMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.92, metalness: 0.04 });
const _concreteStripeMat = new THREE.MeshStandardMaterial({ color: 0xe6b822, roughness: 0.6, metalness: 0.1 });
const _flareBodyMat = new THREE.MeshStandardMaterial({ color: 0x2a1414, roughness: 0.7 });
const _spikeBaseMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.85, metalness: 0.3 });
const _spikeToothMat = new THREE.MeshStandardMaterial({ color: 0xd8e2ec, roughness: 0.22, metalness: 0.94 });
const _copBlackMat = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.32, metalness: 0.55 });
const _copWhiteMat = new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.3, metalness: 0.22 });
const _copGlassMat = new THREE.MeshStandardMaterial({ color: 0x182636, roughness: 0.08, metalness: 0.9 });
const _copWheelMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.85, metalness: 0.15 });
const _copHeadlightMat = new THREE.MeshStandardMaterial({
  color: 0xfff8dd,
  emissive: 0xffeebb,
  emissiveIntensity: 2.2,
  roughness: 0.1,
});

const SHARED_MATERIALS = new Set<THREE.Material>([
  _legMat,
  _coneMat,
  _coneBaseMat,
  _concreteMat,
  _concreteStripeMat,
  _flareBodyMat,
  _spikeBaseMat,
  _spikeToothMat,
  _copBlackMat,
  _copWhiteMat,
  _copGlassMat,
  _copWheelMat,
  _copHeadlightMat,
]);

const _sharedWheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 8);
_sharedWheelGeo.rotateZ(Math.PI / 2);
const _sharedSpikeToothGeo = new THREE.ConeGeometry(0.036, 0.18, 4);
const SHARED_GEOS = new Set<THREE.BufferGeometry>([_sharedWheelGeo, _sharedSpikeToothGeo]);

function createBarrierTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2f4f8';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ff5a1f';
  for (let x = -64; x < 320; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 22, 0);
    ctx.lineTo(x - 10, 64);
    ctx.lineTo(x - 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function createStrobePoolTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.45, midRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PoliceRoadblockManager {
  private group = new THREE.Group();
  private barrierTex: THREE.CanvasTexture;
  private barrierMat: THREE.MeshStandardMaterial;
  private redPoolTex: THREE.CanvasTexture;
  private bluePoolTex: THREE.CanvasTexture;
  private blocks: RoadblockEntity[] = [];
  private idCounter = 0;
  private spawnTimer = 0;

  constructor(scene: THREE.Scene) {
    this.barrierTex = createBarrierTexture();
    this.barrierMat = new THREE.MeshStandardMaterial({
      map: this.barrierTex,
      roughness: 0.45,
      metalness: 0.15,
    });
    this.redPoolTex = createStrobePoolTexture('rgba(255,40,56,0.72)', 'rgba(255,20,36,0.22)');
    this.bluePoolTex = createStrobePoolTexture('rgba(40,145,255,0.72)', 'rgba(20,96,255,0.22)');
    scene.add(this.group);
  }

  private buildBarricadeCruiser(): {
    cruiser: THREE.Group;
    redLamp: THREE.Mesh;
    blueLamp: THREE.Mesh;
  } {
    const c = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.56, 4.35), _copBlackMat);
    chassis.position.y = 0.56;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    c.add(chassis);

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.42, 1.85), _copWhiteMat);
    doorPanel.position.y = 0.58;
    c.add(doorPanel);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.52, 2.05), _copWhiteMat);
    cabin.position.set(0, 1.06, -0.15);
    cabin.castShadow = true;
    c.add(cabin);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.34, 1.75), _copGlassMat);
    glass.position.set(0, 1.04, -0.15);
    c.add(glass);

    // Front push-bar bumper
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.24), _legMat);
    pushBar.position.set(0, 0.5, 2.22);
    c.add(pushBar);

    // Headlights glowing toward the oncoming pursuit
    for (const hx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), _copHeadlightMat);
      hl.position.set(hx, 0.62, 2.18);
      c.add(hl);
    }

    // Four wheels (shared geometry — zero per-roadblock GPU allocation!)
    for (const [wx, wz] of [
      [-0.95, 1.32],
      [0.95, 1.32],
      [-0.95, -1.32],
      [0.95, -1.32],
    ]) {
      const w = new THREE.Mesh(_sharedWheelGeo, _copWheelMat);
      w.position.set(wx, 0.34, wz);
      c.add(w);
    }

    // Roof lightbar
    const barMount = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 0.28), _legMat);
    barMount.position.set(0, 1.36, -0.05);
    c.add(barMount);

    const redLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.14, 0.26),
      new THREE.MeshStandardMaterial({
        color: 0xff2233,
        emissive: 0xff1122,
        emissiveIntensity: 2.1,
        roughness: 0.12,
      }),
    );
    redLamp.position.set(-0.34, 1.44, -0.05);
    const blueLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.14, 0.26),
      new THREE.MeshStandardMaterial({
        color: 0x2288ff,
        emissive: 0x1166ff,
        emissiveIntensity: 2.1,
        roughness: 0.12,
      }),
    );
    blueLamp.position.set(0.34, 1.44, -0.05);
    c.add(redLamp, blueLamp);

    return { cruiser: c, redLamp, blueLamp };
  }

  private buildSpikeStrip(wide = false): { group: THREE.Group; beacons: THREE.Mesh[] } {
    const s = new THREE.Group();
    const beacons: THREE.Mesh[] = [];
    const stripW = wide ? 5.8 : 4.6;
    const base = new THREE.Mesh(new THREE.BoxGeometry(stripW, 0.05, 0.46), _spikeBaseMat);
    base.position.set(0, 0.025, 0);
    s.add(base);

    const halfSpan = stripW * 0.5 - 0.16;
    for (let x = -halfSpan; x <= halfSpan; x += 0.24) {
      for (const rz of [-0.12, 0.12]) {
        const tooth = new THREE.Mesh(_sharedSpikeToothGeo, _spikeToothMat);
        tooth.position.set(x, 0.12, rz);
        s.add(tooth);
      }
    }

    // Yellow hazard launcher pods & flashing amber/cyan stinger beacons at both ends
    for (const ex of [-stripW * 0.5 - 0.16, stripW * 0.5 + 0.16]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.085, 0.52), _concreteStripeMat);
      cap.position.set(ex, 0.042, 0);
      s.add(cap);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0xffb830,
          emissive: 0xff8c1a,
          emissiveIntensity: 2.2,
          roughness: 0.15,
        }),
      );
      beacon.position.set(ex, 0.14, 0);
      s.add(beacon);
      beacons.push(beacon);
    }

    s.position.set(0, 0, wide ? 0 : -1.65);
    return { group: s, beacons };
  }

  private buildBarricadeMesh(
    axis: 'x' | 'z',
    heavy: boolean,
    hasSpikes: boolean,
    spikeOnly = false,
  ): {
    group: THREE.Group;
    redLamp: THREE.Mesh;
    blueLamp: THREE.Mesh;
    redPool: THREE.Mesh;
    bluePool: THREE.Mesh;
    copRedLamp?: THREE.Mesh;
    copBlueLamp?: THREE.Mesh;
    spikeGroup?: THREE.Group;
    spikeBeacons?: THREE.Mesh[];
    flares: THREE.Mesh[];
  } {
    const g = new THREE.Group();
    const flares: THREE.Mesh[] = [];

    if (!spikeOnly) {
      // Span two adjacent sawhorses across the road leaving a tight center lane for spike strips / daring escapes
      for (const off of [-3.3, 3.3]) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.56, 0.16), this.barrierMat);
        board.position.set(off, 0.92, 0);
        board.castShadow = true;
        g.add(board);

        const lower = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.22, 0.14), this.barrierMat);
        lower.position.set(off, 0.46, 0);
        g.add(lower);

        for (const lx of [-1.72, 1.72]) {
          const legA = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.1), _legMat);
          legA.position.set(off + lx, 0.56, 0.2);
          legA.rotation.x = -0.28;
          const legB = legA.clone();
          legB.position.z = -0.2;
          legB.rotation.x = 0.28;
          g.add(legA, legB);
        }

        if (heavy) {
          // Concrete Jersey wall blocks reinforcing SWAT roadblock at 4-5 stars
          const baseWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.34, 0.72), _concreteMat);
          baseWall.position.set(off, 0.17, 0.45);
          baseWall.castShadow = true;
          baseWall.receiveShadow = true;
          const upperWall = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.58, 0.34), _concreteMat);
          upperWall.position.set(off, 0.62, 0.45);
          upperWall.castShadow = true;
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.78, 0.11, 0.38), _concreteStripeMat);
          stripe.position.set(off, 0.86, 0.45);
          g.add(baseWall, upperWall, stripe);
        }
      }
    }

    // Center flashing strobe lamps (at curb edges for spikeOnly ambushes, on barricades otherwise)
    const lampY = spikeOnly ? 0.22 : heavy ? 1.38 : 1.31;
    const lampX = spikeOnly ? 3.55 : 1.35;
    const lampZ = spikeOnly ? 0 : heavy ? 0.2 : 0;
    const redLamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 2.1, roughness: 0.15 }),
    );
    redLamp.position.set(-lampX, lampY, lampZ);
    const blueLamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x1166ff, emissiveIntensity: 2.1, roughness: 0.15 }),
    );
    blueLamp.position.set(lampX, lampY, lampZ);
    g.add(redLamp, blueLamp);

    // Wet-asphalt red & blue strobe ground reflection pools
    const poolGeo = new THREE.PlaneGeometry(7.2, 7.2);
    poolGeo.rotateX(-Math.PI / 2);
    const redPool = new THREE.Mesh(
      poolGeo,
      new THREE.MeshBasicMaterial({
        map: this.redPoolTex,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    redPool.position.set(-2.3, 0.045, spikeOnly ? 0 : 0.5);
    const bluePool = new THREE.Mesh(
      poolGeo.clone(),
      new THREE.MeshBasicMaterial({
        map: this.bluePoolTex,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    bluePool.position.set(2.3, 0.045, spikeOnly ? 0 : 0.5);
    g.add(redPool, bluePool);

    // Angled LSPD barricade cruiser parked behind the Jersey wall at 4-5 stars
    let copRedLamp: THREE.Mesh | undefined;
    let copBlueLamp: THREE.Mesh | undefined;
    if (heavy && !spikeOnly) {
      const builtCruiser = this.buildBarricadeCruiser();
      builtCruiser.cruiser.position.set(-3.1, 0, 2.35);
      builtCruiser.cruiser.rotation.y = Math.PI * 0.42;
      g.add(builtCruiser.cruiser);
      copRedLamp = builtCruiser.redLamp;
      copBlueLamp = builtCruiser.blueLamp;
    }

    // Steel tire-puncturing spike strip deployed across the lane
    let spikeGroup: THREE.Group | undefined;
    let spikeBeacons: THREE.Mesh[] | undefined;
    if (hasSpikes || spikeOnly) {
      const builtSpikes = this.buildSpikeStrip(spikeOnly);
      spikeGroup = builtSpikes.group;
      spikeBeacons = builtSpikes.beacons;
      g.add(spikeGroup);
    }

    // Reflective flanking traffic cones
    const coneList = spikeOnly ? [-4.4, 4.4] : [-6.0, 0, 6.0];
    for (const cx of coneList) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), _coneBaseMat);
      base.position.set(cx, 0.04, spikeOnly ? 0.35 : 1.15);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 10), _coneMat);
      cone.position.set(cx, 0.36, spikeOnly ? 0.35 : 1.15);
      cone.castShadow = false;
      g.add(base, cone);
    }

    // Glowing red road flares on pavement
    const flareOffsets = spikeOnly ? [-3.4, 3.4] : heavy ? [-4.6, -1.7, 1.7, 4.6] : [-3.8, 3.8];
    for (const fx of flareOffsets) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 8), _flareBodyMat);
      body.rotation.z = Math.PI / 2;
      body.position.set(fx, 0.05, spikeOnly ? -0.35 : 1.65);
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff2b14, transparent: true, opacity: 0.92 }),
      );
      glow.position.set(fx + 0.14, 0.1, spikeOnly ? -0.35 : 1.65);
      g.add(body, glow);
      flares.push(glow);
    }

    // If blocking an X-axis road, rotate barrier 90 degrees across Z
    if (axis === 'x') g.rotation.y = Math.PI / 2;
    return { group: g, redLamp, blueLamp, redPool, bluePool, copRedLamp, copBlueLamp, spikeGroup, spikeBeacons, flares };
  }

  private disposeBlock(b: RoadblockEntity) {
    this.group.remove(b.mesh);
    b.mesh.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        if (m.geometry && !SHARED_GEOS.has(m.geometry)) {
          m.geometry.dispose();
        }
        const mat = m.material;
        if (mat instanceof THREE.Material && mat !== this.barrierMat && !SHARED_MATERIALS.has(mat)) {
          mat.dispose();
        }
      }
    });
  }

  public clearAll() {
    for (const b of this.blocks) {
      this.disposeBlock(b);
    }
    this.blocks = [];
  }

  public forceDeployNext() {
    this.spawnTimer = 0;
  }

  public getBlocks(): RoadblockEntity[] {
    return this.blocks;
  }

  public explodeNear(x: number, z: number, radius: number): number {
    let destroyed = 0;
    for (const b of this.blocks) {
      if (!b.intact) continue;
      const dx = b.pos.x - x;
      const dz = b.pos.z - z;
      const d = Math.hypot(dx, dz);
      if (d < radius + 3.2) {
        b.intact = false;
        destroyed++;
        const len = Math.max(0.5, d);
        const push = (1 - Math.min(1, d / (radius + 4))) * 18 + 8;
        b.vel = new THREE.Vector3((dx / len) * push, 9 + Math.random() * 6, (dz / len) * push);
        b.spin = new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 6);
        b.debrisAge = 0;
      }
    }
    return destroyed;
  }

  public update(
    dt: number,
    wantedLevel: number,
    playerX: number,
    playerZ: number,
    onSmash: (x: number, z: number, heavy: boolean) => void,
    playerRadius: number,
    playerSpeed: number,
    dirX = 0,
    dirZ = 0,
    onDeploy?: (x: number, z: number, heavy: boolean, hasSpikes: boolean) => void,
  ): RoadblockUpdateResult {
    if (wantedLevel < 2) {
      if (this.blocks.length > 0) this.clearAll();
      return { hit: false, hitX: 0, hitZ: 0, spiked: false, heavyHit: false };
    }

    const desired = wantedLevel >= 5 ? 6 : wantedLevel === 4 ? 5 : wantedLevel === 3 ? 4 : 2;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.blocks.filter((b) => b.intact).length < desired) {
      this.spawnTimer = wantedLevel >= 5 ? 1.8 : wantedLevel >= 4 ? 2.4 : wantedLevel === 3 ? 3.0 : 3.6;
      const intactSpikeOnly = this.blocks.filter((b) => b.intact && b.spikeOnly).length;
      const wantSpikeOnly =
        (wantedLevel === 2 && intactSpikeOnly < 1) ||
        (wantedLevel >= 3 && intactSpikeOnly < 2 && Math.random() < 0.48);
      const heavy = !wantSpikeOnly && wantedLevel >= 4;
      const hasSpikes = wantSpikeOnly || wantedLevel >= 3;
      const deployed = this.tryDeployRoadblock(playerX, playerZ, heavy, hasSpikes, dirX, dirZ, wantSpikeOnly);
      if (deployed && onDeploy) {
        onDeploy(deployed.pos.x, deployed.pos.z, deployed.heavy, deployed.hasSpikes);
      }
    }

    // Flash red/blue lamps + strobe ground pools + pulse road flares + check spike strip & smash collision
    const now = performance.now();
    const flash = Math.floor(now / 135) % 2 === 0;
    const flarePulse = 0.85 + Math.sin(now * 0.018) * 0.35;
    let smashed = false;
    let heavyHit = false;
    let spiked = false;
    let hitX = 0;
    let hitZ = 0;

    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const b = this.blocks[i];
      if (!b.intact) {
        b.redPool.visible = false;
        b.bluePool.visible = false;
        if (b.vel && b.spin) {
          b.debrisAge = (b.debrisAge ?? 0) + dt;
          b.vel.y -= 24 * dt;
          b.mesh.position.addScaledVector(b.vel, dt);
          b.mesh.rotation.x += b.spin.x * dt;
          b.mesh.rotation.y += b.spin.y * dt;
          b.mesh.rotation.z += b.spin.z * dt;
          if (b.mesh.position.y < -1.8 || b.debrisAge > 3.2) {
            this.disposeBlock(b);
            this.blocks.splice(i, 1);
          }
        } else {
          b.mesh.position.y -= dt * 1.4;
          if (b.mesh.position.y < -1.2) {
            this.disposeBlock(b);
            this.blocks.splice(i, 1);
          }
        }
        continue;
      }

      (b.redLamp.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 2.3 : 0.28;
      (b.blueLamp.material as THREE.MeshStandardMaterial).emissiveIntensity = !flash ? 2.3 : 0.28;
      (b.redPool.material as THREE.MeshBasicMaterial).opacity = flash ? 0.44 : 0.05;
      (b.bluePool.material as THREE.MeshBasicMaterial).opacity = !flash ? 0.44 : 0.05;
      if (b.copRedLamp && b.copBlueLamp) {
        (b.copRedLamp.material as THREE.MeshStandardMaterial).emissiveIntensity = !flash ? 2.35 : 0.25;
        (b.copBlueLamp.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 2.35 : 0.25;
      }
      if (b.spikeBeacons) {
        for (const sb of b.spikeBeacons) {
          (sb.material as THREE.MeshStandardMaterial).emissiveIntensity = b.spikeTriggered ? 0.15 : flash ? 2.6 : 0.4;
        }
      }
      for (const fl of b.flares) {
        fl.scale.setScalar(flarePulse);
      }

      const dPlayer = Math.hypot(b.pos.x - playerX, b.pos.z - playerZ);
      // Remove far stale roadblocks
      if (dPlayer > 175) {
        this.disposeBlock(b);
        this.blocks.splice(i, 1);
        continue;
      }

      // Check steel spike strip puncture across the center lane (or full lane for spikeOnly traps)
      if (b.hasSpikes && !b.spikeTriggered && playerSpeed > 2.2) {
        const sOff = b.spikeOnly ? 0 : -1.65;
        const sOffsetX = b.axis === 'x' ? sOff : 0;
        const sOffsetZ = b.axis === 'z' ? sOff : 0;
        const sdx = Math.abs(playerX - (b.pos.x + sOffsetX));
        const sdz = Math.abs(playerZ - (b.pos.z + sOffsetZ));
        const halfSpan = b.spikeOnly ? 2.95 : 2.35;
        const hitSpikes =
          b.axis === 'z'
            ? sdx < halfSpan + playerRadius * 0.6 && sdz < 0.72 + playerRadius * 0.5
            : sdz < halfSpan + playerRadius * 0.6 && sdx < 0.72 + playerRadius * 0.5;
        if (hitSpikes) {
          b.spikeTriggered = true;
          spiked = true;
          hitX = b.pos.x + sOffsetX;
          hitZ = b.pos.z + sOffsetZ;
          if (b.spikeGroup) {
            b.spikeGroup.rotation.y = 0.22;
          }
        }
      }

      // Check axis-aligned roadblock bar collision (skipped for standalone spike strips)
      if (!b.spikeOnly) {
        const dx = Math.abs(playerX - b.pos.x);
        const dz = Math.abs(playerZ - b.pos.z);
        const hitCross =
          b.axis === 'z'
            ? dx < 5.2 + playerRadius && dz < (b.heavy ? 1.15 : 0.8) + playerRadius
            : dz < 5.2 + playerRadius && dx < (b.heavy ? 1.15 : 0.8) + playerRadius;
        if (hitCross && playerSpeed > 1.5) {
          b.intact = false;
          b.vel = new THREE.Vector3(dirX * Math.min(18, playerSpeed * 0.65), 4.5, dirZ * Math.min(18, playerSpeed * 0.65));
          b.spin = new THREE.Vector3(
            b.axis === 'z' ? 2.4 : 0.5,
            (Math.random() - 0.5) * 1.8,
            b.axis === 'x' ? 2.4 : 0.5,
          );
          b.debrisAge = 0;
          smashed = true;
          if (b.heavy) heavyHit = true;
          hitX = b.pos.x;
          hitZ = b.pos.z;
          onSmash(b.pos.x, b.pos.z, b.heavy);
        }
      }
    }

    return { hit: smashed, hitX, hitZ, spiked, heavyHit };
  }

  private tryDeployRoadblock(
    playerX: number,
    playerZ: number,
    heavy: boolean,
    hasSpikes: boolean,
    dirX: number,
    dirZ: number,
    spikeOnly = false,
  ): RoadblockEntity | null {
    const hasHeading = Math.hypot(dirX, dirZ) > 0.25;
    const nearbyRoads = ROAD_CENTERS.filter(
      (rc) => Math.abs(rc - playerX) < 165 || Math.abs(rc - playerZ) < 165,
    );
    const roadPool = nearbyRoads.length > 0 ? nearbyRoads : ROAD_CENTERS;
    let bestCandidate: { x: number; z: number; axis: 'x' | 'z'; score: number } | null = null;

    for (let attempt = 0; attempt < 56; attempt++) {
      const axis: 'x' | 'z' = Math.random() > 0.5 ? 'z' : 'x';
      const road = roadPool[Math.floor(Math.random() * roadPool.length)];
      const anchor = axis === 'z' ? playerZ : playerX;
      // Snap to nearest mid-block segment (-26 or +26 from an intersection) around the player
      const baseCell = Math.round((anchor - 26) / 52) + Math.floor(Math.random() * 5) - 2;
      const mid = THREE.MathUtils.clamp(baseCell * 52 + 26, -1118, 1118);
      const bx = axis === 'z' ? road : mid;
      const bz = axis === 'z' ? mid : road;
      const dx = bx - playerX;
      const dz = bz - playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 42 || dist > 155) continue;
      if (this.blocks.some((o) => Math.hypot(o.pos.x - bx, o.pos.z - bz) < 32)) continue;

      const dot = hasHeading ? (dx * dirX + dz * dirZ) / Math.max(1, dist) : 0;
      const score = dot * 90 - Math.abs(dist - 76) * 0.45 + Math.random() * 8;
      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = { x: bx, z: bz, axis, score };
        if (dot > 0.72 && dist < 105) break;
      }
    }

    if (!bestCandidate) return null;
    const built = this.buildBarricadeMesh(bestCandidate.axis, heavy, hasSpikes, spikeOnly);
    built.group.position.set(bestCandidate.x, 0, bestCandidate.z);
    this.group.add(built.group);
    const entity: RoadblockEntity = {
      id: `rb_${++this.idCounter}`,
      mesh: built.group,
      pos: new THREE.Vector3(bestCandidate.x, 0, bestCandidate.z),
      axis: bestCandidate.axis,
      intact: true,
      heavy,
      hasSpikes,
      spikeOnly,
      spikeTriggered: false,
      redLamp: built.redLamp,
      blueLamp: built.blueLamp,
      redPool: built.redPool,
      bluePool: built.bluePool,
      copRedLamp: built.copRedLamp,
      copBlueLamp: built.copBlueLamp,
      spikeGroup: built.spikeGroup,
      spikeBeacons: built.spikeBeacons,
      flares: built.flares,
    };
    this.blocks.push(entity);
    return entity;
  }

  public dispose() {
    this.clearAll();
    this.barrierTex.dispose();
    this.barrierMat.dispose();
    this.redPoolTex.dispose();
    this.bluePoolTex.dispose();
    this.group.removeFromParent();
  }
}
