import * as THREE from 'three';
import { buildCharacterModel, type BuiltCharacter } from './models';

export interface BuildingRoofFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
  h?: number;
}

export interface AirSupportHitResult {
  hit: boolean;
  hitPoint: THREE.Vector3 | null;
  killed: boolean;
  headshot: boolean;
  kind?: 'sniper' | 'swat';
}

export interface AirSupportCallbacks {
  onEnemyShot: (from: THREE.Vector3, aimPos: THREE.Vector3, kind: 'sniper' | 'swat', dmg: number) => void;
  onSniperAlert?: (count: number) => void;
  onSwatDropAlert?: (count: number) => void;
  onEnemyKilled?: (pos: THREE.Vector3, kind: 'sniper' | 'swat', reward: number) => void;
}

interface RooftopSniper {
  char: BuiltCharacter;
  laserLine: THREE.Mesh;
  laserMat: THREE.MeshBasicMaterial;
  beacon: THREE.Mesh;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  lockTimer: number;
  aimPos: THREE.Vector3;
  alive: boolean;
}

interface SwatTrooper {
  char: BuiltCharacter;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  walkPhase: number;
  rappelling: boolean;
  dropStartY: number;
  dropProgress: number;
  alive: boolean;
}

interface RappelRope {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export class TacticalAirSupport {
  private group = new THREE.Group();
  private footprints: BuildingRoofFootprint[];
  private snipers: RooftopSniper[] = [];
  private swatUnits: SwatTrooper[] = [];
  private ropes: RappelRope[] = [];

  private sniperSpawnTimer = 2.0;
  private swatDropCooldown = 6.5;

  // Shared geometries & materials for zero allocation overhead
  private readonly laserGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 6);
  private readonly ropeGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 5);
  private readonly ropeMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.9, metalness: 0.08 });
  private readonly beaconGeo = new THREE.SphereGeometry(0.18, 6, 5);
  private readonly beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c });
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  constructor(parent: THREE.Object3D, footprints: BuildingRoofFootprint[]) {
    this.footprints = footprints;
    this.laserGeo.rotateX(0);
    this.group.name = 'tactical-air-support';
    parent.add(this.group);
  }

  private buildSniperMesh(): BuiltCharacter {
    const ch = buildCharacterModel(0x1b232e, 0x11161e, 0xd8b092, false, {
      hairColor: 0x14161a,
      outfitStyle: 'vest',
      hatStyle: 'cap',
      hatColor: 0x0f172a,
      hasSunglasses: true,
      heightScale: 1.02,
    });
    // Scoped sniper rifle silhouette in right hand
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 1.05, 6),
      new THREE.MeshStandardMaterial({ color: 0x181c22, metalness: 0.85, roughness: 0.28 }),
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.03, -0.45, 0.44);
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.72, roughness: 0.35 }),
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0.03, -0.39, 0.22);
    ch.rightArm.add(barrel, scope);
    return ch;
  }

  private buildSwatMesh(): BuiltCharacter {
    const ch = buildCharacterModel(0x16202e, 0x0e141f, 0xd4a886, false, {
      hairColor: 0x14161a,
      outfitStyle: 'vest',
      hatStyle: 'beanie',
      hatColor: 0x101826,
      hasSunglasses: true,
      heightScale: 1.05,
    });
    const rifle = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.14, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x151922, metalness: 0.78, roughness: 0.34 }),
    );
    rifle.position.set(0.02, -0.48, 0.32);
    ch.rightArm.add(rifle);
    return ch;
  }

  private pickNearbyRooftop(playerPos: THREE.Vector3): { x: number; y: number; z: number } | null {
    const candidates: Array<{ x: number; y: number; z: number; dist: number }> = [];
    for (let i = 0; i < this.footprints.length; i++) {
      const fp = this.footprints[i];
      const h = fp.h ?? 0;
      if (h < 12 || h > 72 || fp.w < 7 || fp.d < 7) continue;
      const dist = Math.hypot(fp.x - playerPos.x, fp.z - playerPos.z);
      if (dist < 26 || dist > 96) continue;
      const tooClose = this.snipers.some(
        (s) => s.alive && Math.hypot(s.pos.x - fp.x, s.pos.z - fp.z) < 20,
      );
      if (tooClose) continue;
      candidates.push({ x: fp.x, y: 0.24 + h + 0.5, z: fp.z, dist });
    }
    if (!candidates.length) return null;
    candidates.sort((a, b) => Math.abs(a.dist - 50) - Math.abs(b.dist - 50));
    const pick = candidates[Math.floor(Math.random() * Math.min(4, candidates.length))];
    // Perch near the edge facing the player so laser sight clears the parapet!
    const dx = playerPos.x - pick.x;
    const dz = playerPos.z - pick.z;
    const len = Math.hypot(dx, dz) || 1;
    return {
      x: pick.x + (dx / len) * 2.8,
      y: pick.y,
      z: pick.z + (dz / len) * 2.8,
    };
  }

  private spawnSniper(playerPos: THREE.Vector3): boolean {
    const roof = this.pickNearbyRooftop(playerPos);
    if (!roof) return false;
    const char = this.buildSniperMesh();
    char.group.position.set(roof.x, roof.y, roof.z);
    this.group.add(char.group);

    const laserMat = new THREE.MeshBasicMaterial({
      color: 0xff2238,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const laserLine = new THREE.Mesh(this.laserGeo, laserMat);
    laserLine.frustumCulled = false;
    this.group.add(laserLine);

    const beacon = new THREE.Mesh(this.beaconGeo, this.beaconMat);
    beacon.position.set(roof.x, roof.y + 2.25, roof.z);
    this.group.add(beacon);

    this.snipers.push({
      char,
      laserLine,
      laserMat,
      beacon,
      pos: new THREE.Vector3(roof.x, roof.y, roof.z),
      hp: 55,
      maxHp: 55,
      fireCooldown: 2.2 + Math.random() * 1.4,
      lockTimer: 0,
      aimPos: playerPos.clone(),
      alive: true,
    });
    return true;
  }

  public deploySwatRappel(
    anchor: { x: number; y: number; z: number; yaw: number },
    callbacks: AirSupportCallbacks,
  ): number {
    const maxTroopers = 6;
    const aliveCount = this.swatUnits.filter((u) => u.alive).length;
    const spawnCount = Math.min(2, maxTroopers - aliveCount);
    if (spawnCount <= 0) return 0;

    const dropY = Math.max(12, anchor.y - 1.1);
    for (let i = 0; i < spawnCount; i++) {
      const side = i === 0 ? -1.35 : 1.35;
      const sx = anchor.x + Math.cos(anchor.yaw) * side;
      const sz = anchor.z - Math.sin(anchor.yaw) * side;

      // Visible fast-rope nylon cable from helicopter skid down to pavement
      const ropeMesh = new THREE.Mesh(this.ropeGeo, this.ropeMat);
      ropeMesh.scale.set(1, dropY, 1);
      ropeMesh.position.set(sx, dropY * 0.5, sz);
      this.group.add(ropeMesh);
      this.ropes.push({ mesh: ropeMesh, life: 0, maxLife: 4.5 });

      const char = this.buildSwatMesh();
      char.group.position.set(sx, dropY, sz);
      this.group.add(char.group);
      this.swatUnits.push({
        char,
        pos: new THREE.Vector3(sx, dropY, sz),
        yaw: anchor.yaw,
        hp: 85,
        maxHp: 85,
        fireCooldown: 1.4 + Math.random() * 0.8,
        walkPhase: Math.random() * Math.PI * 2,
        rappelling: true,
        dropStartY: dropY,
        dropProgress: 0,
        alive: true,
      });
    }
    callbacks.onSwatDropAlert?.(spawnCount);
    return spawnCount;
  }

  public update(
    dt: number,
    wantedLevel: number,
    playerPos: THREE.Vector3,
    requestDropAnchor: (() => { x: number; y: number; z: number; yaw: number } | null) | null,
    callbacks: AirSupportCallbacks,
  ) {
    // Update & clean up active fast-ropes
    for (let i = this.ropes.length - 1; i >= 0; i--) {
      const r = this.ropes[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.mesh.removeFromParent();
        this.ropes.splice(i, 1);
      }
    }

    if (wantedLevel < 4) {
      if (this.snipers.length || this.swatUnits.length) {
        this.reset();
      }
      this.swatDropCooldown = 5.5;
      return;
    }

    // 1. Rooftop Snipers: 2 at 4★, 3 at 5★
    const desiredSnipers = wantedLevel >= 5 ? 3 : 2;
    this.sniperSpawnTimer -= dt;
    const aliveSnipers = this.snipers.filter((s) => s.alive).length;
    if (aliveSnipers < desiredSnipers && this.sniperSpawnTimer <= 0) {
      if (this.spawnSniper(playerPos)) {
        callbacks.onSniperAlert?.(aliveSnipers + 1);
      }
      this.sniperSpawnTimer = 6.5;
    }

    const nowMs = performance.now();
    for (let i = this.snipers.length - 1; i >= 0; i--) {
      const s = this.snipers[i];
      if (!s.alive) {
        this.removeSniper(s);
        this.snipers.splice(i, 1);
        continue;
      }
      const dist = Math.hypot(s.pos.x - playerPos.x, s.pos.z - playerPos.z);
      if (dist > 135) {
        this.removeSniper(s);
        this.snipers.splice(i, 1);
        continue;
      }
      // Face player & aim scoped rifle
      const yaw = Math.atan2(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      s.char.group.rotation.y = yaw;
      s.char.rightArm.rotation.x = -1.35;
      s.char.leftArm.rotation.x = -0.85;
      s.beacon.visible = Math.floor(nowMs / 280) % 2 === 0;

      // Update crimson laser sight tracking straight toward player!
      this.tmpA.set(s.pos.x, s.pos.y + 1.48, s.pos.z);
      this.tmpB.set(playerPos.x, playerPos.y + 1.15, playerPos.z);
      this.tmpDir.subVectors(this.tmpB, this.tmpA);
      const len = Math.max(2, this.tmpDir.length());
      this.tmpDir.divideScalar(len);
      this.tmpMid.addVectors(this.tmpA, this.tmpB).multiplyScalar(0.5);
      this.tmpQuat.setFromUnitVectors(this.upVec, this.tmpDir);

      s.laserLine.position.copy(this.tmpMid);
      s.laserLine.quaternion.copy(this.tmpQuat);
      const isLocking = s.fireCooldown <= 0.72;
      const thick = isLocking ? 2.1 : 1.0;
      s.laserLine.scale.set(thick, len, thick);
      s.laserMat.color.setHex(
        isLocking ? (Math.floor(nowMs / 75) % 2 === 0 ? 0xffe49e : 0xff4526) : 0xff1e38,
      );
      s.laserMat.opacity = isLocking ? 0.94 : 0.62;

      s.fireCooldown -= dt;
      if (s.fireCooldown <= 0) {
        s.fireCooldown = wantedLevel >= 5 ? 3.2 : 4.4;
        const spread = dist > 75 ? 2.4 : 1.45;
        s.aimPos.set(
          playerPos.x + (Math.random() - 0.5) * spread,
          playerPos.y + 1.05 + (Math.random() - 0.5) * 0.6,
          playerPos.z + (Math.random() - 0.5) * spread,
        );
        callbacks.onEnemyShot(this.tmpA.clone(), s.aimPos.clone(), 'sniper', wantedLevel >= 5 ? 16 : 12);
      }
    }

    // 2. Periodic SWAT fast-rope reinforcement drops from active helicopter at 4★+
    this.swatDropCooldown -= dt;
    if (this.swatDropCooldown <= 0 && requestDropAnchor) {
      const aliveSwat = this.swatUnits.filter((u) => u.alive).length;
      if (aliveSwat < 6) {
        const anchor = requestDropAnchor();
        if (anchor) {
          this.deploySwatRappel(anchor, callbacks);
          this.swatDropCooldown = wantedLevel >= 5 ? 17.5 : 22.0;
        } else {
          this.swatDropCooldown = 4.0;
        }
      } else {
        this.swatDropCooldown = 6.0;
      }
    }

    // 3. Update rappelling & ground combat SWAT troopers
    for (let i = this.swatUnits.length - 1; i >= 0; i--) {
      const u = this.swatUnits[i];
      if (!u.alive) {
        this.removeSwat(u);
        this.swatUnits.splice(i, 1);
        continue;
      }
      if (u.rappelling) {
        u.dropProgress += dt * 0.31;
        if (u.dropProgress >= 1) {
          u.dropProgress = 1;
          u.rappelling = false;
          u.pos.y = 0.08;
        } else {
          u.pos.y = THREE.MathUtils.lerp(u.dropStartY, 0.08, u.dropProgress * u.dropProgress * (3 - 2 * u.dropProgress));
        }
        u.char.group.position.copy(u.pos);
        u.char.rightArm.rotation.x = -1.65;
        u.char.leftArm.rotation.x = -1.65;
        u.char.leftLeg.rotation.x = 0.25;
        u.char.rightLeg.rotation.x = -0.15;
        continue;
      }

      const dx = playerPos.x - u.pos.x;
      const dz = playerPos.z - u.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 140) {
        this.removeSwat(u);
        this.swatUnits.splice(i, 1);
        continue;
      }
      const targetYaw = Math.atan2(dx, dz);
      u.yaw = targetYaw;
      u.char.group.rotation.y = targetYaw;

      if (dist > 13.5) {
        const moveSpd = 4.6;
        u.pos.x += (dx / dist) * moveSpd * dt;
        u.pos.z += (dz / dist) * moveSpd * dt;
        u.walkPhase += dt * 9.5;
        const swing = Math.sin(u.walkPhase) * 0.52;
        u.char.leftLeg.rotation.x = swing;
        u.char.rightLeg.rotation.x = -swing;
      } else {
        u.char.leftLeg.rotation.x = 0;
        u.char.rightLeg.rotation.x = 0;
      }
      u.char.rightArm.rotation.x = -1.3;
      u.char.leftArm.rotation.x = -0.65;
      u.char.group.position.copy(u.pos);

      if (dist < 62) {
        u.fireCooldown -= dt;
        if (u.fireCooldown <= 0) {
          u.fireCooldown = wantedLevel >= 5 ? 0.92 : 1.25;
          this.tmpA.set(u.pos.x, u.pos.y + 1.38, u.pos.z);
          this.tmpB.set(
            playerPos.x + (Math.random() - 0.5) * 2.3,
            playerPos.y + 0.95 + (Math.random() - 0.5) * 0.5,
            playerPos.z + (Math.random() - 0.5) * 2.3,
          );
          callbacks.onEnemyShot(this.tmpA.clone(), this.tmpB.clone(), 'swat', 6);
        }
      }
    }
  }

  public hitTest(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    dmg: number,
    headshotMult: number,
    callbacks: AirSupportCallbacks,
  ): AirSupportHitResult {
    let bestT = maxDist;
    let bestKind: 'sniper' | 'swat' | undefined;
    let bestSniper: RooftopSniper | null = null;
    let bestSwat: SwatTrooper | null = null;
    let hitPoint: THREE.Vector3 | null = null;
    let headshot = false;

    const testUnit = (px: number, py: number, pz: number, r: number) => {
      this.tmpA.set(px, py + 0.95, pz);
      this.tmpB.subVectors(this.tmpA, origin);
      const proj = this.tmpB.dot(dir);
      if (proj < 0 || proj > bestT) return null;
      const closestSq = this.tmpB.lengthSq() - proj * proj;
      if (closestSq > r * r) return null;
      const hp = origin.clone().addScaledVector(dir, proj);
      return { proj, hp, isHead: hp.y >= py + 1.48 };
    };

    for (const s of this.snipers) {
      if (!s.alive) continue;
      const res = testUnit(s.pos.x, s.pos.y, s.pos.z, 0.92);
      if (res) {
        bestT = res.proj;
        bestKind = 'sniper';
        bestSniper = s;
        bestSwat = null;
        hitPoint = res.hp;
        headshot = res.isHead;
      }
    }
    for (const u of this.swatUnits) {
      if (!u.alive) continue;
      const res = testUnit(u.pos.x, u.pos.y, u.pos.z, 0.78);
      if (res) {
        bestT = res.proj;
        bestKind = 'swat';
        bestSwat = u;
        bestSniper = null;
        hitPoint = res.hp;
        headshot = res.isHead;
      }
    }

    if (!bestKind || !hitPoint) {
      return { hit: false, hitPoint: null, killed: false, headshot: false };
    }

    const totalDmg = dmg * (headshot ? headshotMult : 1.0);
    if (bestSniper) {
      bestSniper.hp -= totalDmg;
      const killed = bestSniper.hp <= 0;
      if (killed) {
        bestSniper.alive = false;
        callbacks.onEnemyKilled?.(bestSniper.pos.clone(), 'sniper', 400);
      }
      return { hit: true, hitPoint, killed, headshot, kind: 'sniper' };
    }
    if (bestSwat) {
      bestSwat.hp -= totalDmg;
      const killed = bestSwat.hp <= 0;
      if (killed) {
        bestSwat.alive = false;
        callbacks.onEnemyKilled?.(bestSwat.pos.clone(), 'swat', 350);
      }
      return { hit: true, hitPoint, killed, headshot, kind: 'swat' };
    }
    return { hit: false, hitPoint: null, killed: false, headshot: false };
  }

  public applyExplosion(pos: THREE.Vector3, radius: number, baseDmg: number, callbacks: AirSupportCallbacks): boolean {
    let hitAny = false;
    for (const s of this.snipers) {
      if (!s.alive) continue;
      const d = s.pos.distanceTo(pos);
      if (d <= radius) {
        s.hp -= baseDmg * (1 - (d / radius) * 0.5);
        hitAny = true;
        if (s.hp <= 0) {
          s.alive = false;
          callbacks.onEnemyKilled?.(s.pos.clone(), 'sniper', 400);
        }
      }
    }
    for (const u of this.swatUnits) {
      if (!u.alive) continue;
      const d = u.pos.distanceTo(pos);
      if (d <= radius) {
        u.hp -= baseDmg * (1 - (d / radius) * 0.5);
        hitAny = true;
        if (u.hp <= 0) {
          u.alive = false;
          callbacks.onEnemyKilled?.(u.pos.clone(), 'swat', 350);
        }
      }
    }
    return hitAny;
  }

  public getCombatTargets(): Array<{ pos: THREE.Vector3; hp: number; maxHp: number; label: string; kind: 'swat' }> {
    const out: Array<{ pos: THREE.Vector3; hp: number; maxHp: number; label: string; kind: 'swat' }> = [];
    for (const s of this.snipers) {
      if (s.alive) out.push({ pos: s.pos, hp: s.hp, maxHp: s.maxHp, label: 'SNAJPER DACHOWY', kind: 'swat' });
    }
    for (const u of this.swatUnits) {
      if (u.alive) out.push({ pos: u.pos, hp: u.hp, maxHp: u.maxHp, label: 'SWAT DESANT', kind: 'swat' });
    }
    return out;
  }

  private removeSniper(s: RooftopSniper) {
    s.char.group.removeFromParent();
    s.laserLine.removeFromParent();
    s.laserMat.dispose();
    s.beacon.removeFromParent();
  }

  private removeSwat(u: SwatTrooper) {
    u.char.group.removeFromParent();
  }

  public reset() {
    for (const s of this.snipers) this.removeSniper(s);
    this.snipers = [];
    for (const u of this.swatUnits) this.removeSwat(u);
    this.swatUnits = [];
    for (const r of this.ropes) r.mesh.removeFromParent();
    this.ropes = [];
    this.sniperSpawnTimer = 2.0;
    this.swatDropCooldown = 6.5;
  }

  public dispose() {
    this.reset();
    this.laserGeo.dispose();
    this.ropeGeo.dispose();
    this.ropeMat.dispose();
    this.beaconGeo.dispose();
    this.beaconMat.dispose();
    this.group.removeFromParent();
  }
}
