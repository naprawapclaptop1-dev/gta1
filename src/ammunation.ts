import * as THREE from 'three';
import type { WeaponId } from './types';

export const AMMUNATION_POS = { x: -52, z: -52 };

export type AttachmentId = 'laser' | 'ext_mag' | 'suppressor' | 'holo_sight' | 'tac_grip';

export interface AttachmentDef {
  id: AttachmentId;
  name: string;
  desc: string;
  price: number;
  statLabel: string;
  accent: string;
}

export const WEAPON_ATTACHMENTS: AttachmentDef[] = [
  {
    id: 'laser',
    name: 'CELOWNIK LASEROWY',
    desc: 'Czerwona wiązka celownicza + 45% mniejszy rozrzut.',
    price: 650,
    statLabel: '+45% CELNOŚĆ',
    accent: '#ff3b4a',
  },
  {
    id: 'ext_mag',
    name: 'POWIĘKSZONY MAGAZYNEK',
    desc: 'Pistolet 12→20 • SMG 32→48 • Strzelba 8→12 • M4 30→45 • RPG 1→2 • Granaty 6→10.',
    price: 800,
    statLabel: '+60% POJEMNOŚĆ',
    accent: '#ffbe3b',
  },
  {
    id: 'suppressor',
    name: 'TŁUMIK TAKTYCZNY',
    desc: 'Tłumiona lufa zmniejsza pościg i redukuje odrzut.',
    price: 950,
    statLabel: 'CICHY • -20% ROZRZUT',
    accent: '#38bdf8',
  },
  {
    id: 'holo_sight',
    name: 'CELOWNIK HOLOGRAFICZNY',
    desc: 'Zwiększa mnożnik strzału w głowę do 3.0× i zasięg.',
    price: 750,
    statLabel: '3.0× W GŁOWĘ',
    accent: '#5ee68a',
  },
  {
    id: 'tac_grip',
    name: 'CHWYT TAKTYCZNY',
    desc: '+22% szybkostrzelności i o 28% szybsze przeładowanie.',
    price: 700,
    statLabel: '+22% SZYBKOŚĆ',
    accent: '#c084fc',
  },
];

export const AMMO_REFILL_PRICE = 150;
export const ARMOR_VEST_PRICE = 300;

const STORAGE_KEY = 'gtxr_weapon_attachments_v1';

export class AmmuNationManager {
  public readonly group = new THREE.Group();
  private owned = new Set<AttachmentId>();
  private beaconRing!: THREE.Mesh;
  private beaconMat!: THREE.MeshBasicMaterial;
  private neonSignMat!: THREE.MeshBasicMaterial;
  private elapsed = 0;
  private rangeTargets: Array<{
    group: THREE.Group;
    cardMat: THREE.MeshStandardMaterial;
    x: number;
    y: number;
    z: number;
    flipTimer: number;
    flashTimer: number;
  }> = [];
  private rangeChallengeActive = false;
  private rangeChallengeTimer = 0;
  private rangeChallengeHits = 0;
  private rangeBestHits = 0;

  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];

  constructor(parent: THREE.Scene) {
    this.load();
    this.buildShop();
    parent.add(this.group);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        for (const id of arr) {
          if (WEAPON_ATTACHMENTS.some((a) => a.id === id)) {
            this.owned.add(id as AttachmentId);
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  private save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.owned]));
    } catch {
      // Ignore storage errors
    }
  }

  public has(id: AttachmentId): boolean {
    return this.owned.has(id);
  }

  public getOwnedIds(): AttachmentId[] {
    return [...this.owned];
  }

  public purchase(id: AttachmentId): boolean {
    if (this.owned.has(id)) return false;
    this.owned.add(id);
    this.save();
    return true;
  }

  public getSpreadMultiplier(): number {
    let mul = 1.0;
    if (this.owned.has('laser')) mul *= 0.55;
    if (this.owned.has('suppressor')) mul *= 0.8;
    return mul;
  }

  public getFireRateMultiplier(): number {
    return this.owned.has('tac_grip') ? 1.22 : 1.0;
  }

  public getReloadMultiplier(): number {
    return this.owned.has('tac_grip') ? 0.72 : 1.0;
  }

  public getMagSize(wid: WeaponId, baseMag: number): number {
    if (baseMag <= 0 || !this.owned.has('ext_mag')) return baseMag;
    if (wid === 'pistol') return 20;
    if (wid === 'smg') return 48;
    if (wid === 'shotgun') return 12;
    if (wid === 'rifle') return 45;
    if (wid === 'rpg') return 2;
    if (wid === 'grenade') return 10;
    return baseMag;
  }

  public getHeadshotMultiplier(): number {
    return this.owned.has('holo_sight') ? 3.0 : 2.5;
  }

  public getRangeMultiplier(): number {
    return this.owned.has('holo_sight') ? 1.25 : 1.0;
  }

  public isNearShop(x: number, z: number, maxDist = 9.5): boolean {
    return Math.hypot(x - AMMUNATION_POS.x, z - (AMMUNATION_POS.z + 3.2)) <= maxDist;
  }

  public isInsideRange(x: number, z: number): boolean {
    return Math.hypot(x - AMMUNATION_POS.x, z - AMMUNATION_POS.z) <= 8.5;
  }

  public startRangeChallenge(): boolean {
    if (this.rangeChallengeActive) return false;
    this.rangeChallengeActive = true;
    this.rangeChallengeTimer = 30.0;
    this.rangeChallengeHits = 0;
    for (const rt of this.rangeTargets) {
      rt.flipTimer = 0;
      rt.group.rotation.x = 0;
    }
    return true;
  }

  public getRangeChallengeState(): {
    active: boolean;
    timeLeft: number;
    hits: number;
    bestHits: number;
  } | null {
    if (!this.rangeChallengeActive) return null;
    return {
      active: true,
      timeLeft: this.rangeChallengeTimer,
      hits: this.rangeChallengeHits,
      bestHits: this.rangeBestHits,
    };
  }

  public hitRangeTarget(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
  ): { hit: boolean; hitPoint?: THREE.Vector3; bullseye?: boolean; hits?: number; started?: boolean } {
    let bestT = maxDist;
    let bestRt: (typeof this.rangeTargets)[number] | null = null;
    let bestCenterDistSq = 999;
    const toC = new THREE.Vector3();
    const center = new THREE.Vector3();
    for (const rt of this.rangeTargets) {
      if (rt.flipTimer > 0.22) continue;
      center.set(rt.x, rt.y, rt.z);
      toC.copy(center).sub(origin);
      const proj = toC.dot(dir);
      if (proj < 0.2 || proj > bestT) continue;
      const dSq = toC.lengthSq() - proj * proj;
      if (dSq <= 0.48 * 0.48) {
        bestT = proj;
        bestRt = rt;
        bestCenterDistSq = dSq;
      }
    }
    if (!bestRt) return { hit: false };

    const hitPoint = origin.clone().addScaledVector(dir, bestT);
    const bullseye = bestCenterDistSq <= 0.19 * 0.19;
    bestRt.flipTimer = 1.15;
    bestRt.flashTimer = 0.25;
    const started = this.startRangeChallenge();
    this.rangeChallengeHits += bullseye ? 2 : 1;
    if (this.rangeChallengeHits > this.rangeBestHits) {
      this.rangeBestHits = this.rangeChallengeHits;
    }
    return { hit: true, hitPoint, bullseye, hits: this.rangeChallengeHits, started };
  }

  public getBlip(): { x: number; z: number } {
    return { x: AMMUNATION_POS.x, z: AMMUNATION_POS.z + 3.2 };
  }

  private createSignTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#140c10';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#ff3b4a';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#ff3b4a';
    ctx.font = '900 58px Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AMMU-NATION', 256, 56);
    ctx.fillStyle = '#ffbe3b';
    ctx.font = '800 20px Arial, sans-serif';
    ctx.fillText('PROTECTING YOUR RIGHTS  •  OPEN 24/7', 256, 98);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.texs.push(tex);
    return tex;
  }

  private buildShop() {
    const sx = AMMUNATION_POS.x;
    const sz = AMMUNATION_POS.z;

    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.72, metalness: 0.14 }),
    );
    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.68, metalness: 0.18 }),
    );
    const stripeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc82333, roughness: 0.45, metalness: 0.25 }),
    );
    const metalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3f4652, roughness: 0.35, metalness: 0.78 }),
    );
    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.68, metalness: 0.08 }),
    );
    const gunMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.32, metalness: 0.85 }),
    );
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xaed4ff,
        roughness: 0.12,
        metalness: 0.2,
        transparent: true,
        opacity: 0.28,
      }),
    );

    // Interior slab floor (12m x 9m, open south storefront!)
    const floor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12, 0.14, 9)), floorMat);
    floor.position.set(sx, 0.07, sz);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Red tactical welcome mat
    const mat = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.2, 0.04, 1.5)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x8a1c28, roughness: 0.9 })),
    );
    mat.position.set(sx, 0.16, sz + 3.6);
    this.group.add(mat);

    // Back wall (north), left & right walls (west/east)
    const backWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12, 4.6, 0.35)), wallMat);
    backWall.position.set(sx, 2.3, sz - 4.35);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.group.add(backWall);

    const leftWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.35, 4.6, 9)), wallMat);
    leftWall.position.set(sx - 5.85, 2.3, sz);
    leftWall.castShadow = true;
    this.group.add(leftWall);

    const rightWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.35, 4.6, 9)), wallMat);
    rightWall.position.set(sx + 5.85, 2.3, sz);
    rightWall.castShadow = true;
    this.group.add(rightWall);

    // Roof & red fascia accent trim
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12.6, 0.38, 9.6)), wallMat);
    roof.position.set(sx, 4.75, sz);
    roof.castShadow = true;
    this.group.add(roof);

    const fascia = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12.7, 0.34, 0.2)), stripeMat);
    fascia.position.set(sx, 4.55, sz + 4.82);
    this.group.add(fascia);

    // Partial glass side windows on south front leaving a wide 5.2m walk-in doorway
    const winGeo = this.trackGeo(new THREE.BoxGeometry(3.2, 3.1, 0.12));
    const winL = new THREE.Mesh(winGeo, glassMat);
    winL.position.set(sx - 4.1, 1.75, sz + 4.4);
    const winR = new THREE.Mesh(winGeo, glassMat);
    winR.position.set(sx + 4.1, 1.75, sz + 4.4);
    this.group.add(winL, winR);

    // Glowing marquee sign facing the street (+Z)
    const signTex = this.createSignTexture();
    this.neonSignMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: signTex }),
    );
    const signMesh = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(7.2, 1.75)), this.neonSignMat);
    signMesh.position.set(sx, 5.85, sz + 4.75);
    this.group.add(signMesh);

    const signBack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.4, 1.9, 0.26)), metalMat);
    signBack.position.set(sx, 5.85, sz + 4.6);
    this.group.add(signBack);

    // Warm interior fluorescent ceiling strip + point light
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(6.8, 0.08, 0.3));
    const stripMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe9cc }));
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(sx, 4.48, sz - 0.6);
    this.group.add(strip);

    const shopLight = new THREE.PointLight(0xffddb0, 2.4, 18, 1.4);
    shopLight.position.set(sx, 3.8, sz + 0.2);
    this.group.add(shopLight);

    // Weapon pegboard rack on back wall with mounted rifles & pistols
    const rack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 2.3, 0.12)), metalMat);
    rack.position.set(sx - 2.2, 2.45, sz - 4.1);
    this.group.add(rack);

    for (let i = 0; i < 4; i++) {
      const rx = sx - 4.0 + i * 1.25;
      // Rifle silhouette on upper row
      const rifleBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.14, 0.08)), gunMat);
      rifleBody.position.set(rx, 2.95, sz - 3.98);
      const rifleMag = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.22, 0.07)), gunMat);
      rifleMag.position.set(rx + 0.05, 2.79, sz - 3.98);
      this.group.add(rifleBody, rifleMag);

      // Pistol silhouette on lower row
      const pistolSlide = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.38, 0.1, 0.06)), gunMat);
      pistolSlide.position.set(rx, 2.15, sz - 3.98);
      const pistolGrip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.18, 0.06)), gunMat);
      pistolGrip.position.set(rx - 0.12, 2.02, sz - 3.98);
      this.group.add(pistolSlide, pistolGrip);
    }

    // Service counter + glowing display case
    const counter = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.8, 1.05, 1.0)), woodMat);
    counter.position.set(sx - 2.0, 0.65, sz - 1.3);
    counter.castShadow = true;
    this.group.add(counter);

    const glassTop = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 0.35, 0.9)), glassMat);
    glassTop.position.set(sx - 2.0, 1.34, sz - 1.3);
    this.group.add(glassTop);

    // Friendly arms dealer NPC behind counter
    const dealer = new THREE.Group();
    const torso = new THREE.Mesh(
      this.trackGeo(new THREE.CapsuleGeometry(0.26, 0.56, 4, 8)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4d34, roughness: 0.8 })),
    );
    torso.position.y = 1.15;
    const head = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.22, 10, 8)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd9ad8b, roughness: 0.65 })),
    );
    head.position.y = 1.78;
    const cap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.23, 0.24, 0.12, 10)), stripeMat);
    cap.position.y = 1.94;
    dealer.add(torso, head, cap);
    dealer.position.set(sx - 2.0, 0.14, sz - 2.55);
    this.group.add(dealer);

    // Mini indoor shooting range lane on east side with 2 bullseye targets
    const laneDivider = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 2.2, 4.6)), metalMat);
    laneDivider.position.set(sx + 1.5, 1.24, sz - 1.7);
    this.group.add(laneDivider);

    const tgtGeo = this.trackGeo(new THREE.BoxGeometry(0.65, 0.9, 0.04));
    const bullGeo = this.trackGeo(new THREE.CircleGeometry(0.16, 14));
    const bullMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b4a }));
    for (let i = 0; i < 2; i++) {
      const tx = sx + 3.0 + i * 1.55;
      const cardMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.85 }));
      const tgtGroup = new THREE.Group();
      tgtGroup.position.set(tx, 2.15, sz - 4.02);
      const card = new THREE.Mesh(tgtGeo, cardMat);
      const bull = new THREE.Mesh(bullGeo, bullMat);
      bull.position.set(0, 0.09, 0.03);
      tgtGroup.add(card, bull);
      this.group.add(tgtGroup);
      this.rangeTargets.push({
        group: tgtGroup,
        cardMat,
        x: tx,
        y: 2.15,
        z: sz - 4.02,
        flipTimer: 0,
        flashTimer: 0,
      });
    }

    // Pulsing street entrance beacon ring
    this.beaconMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff3b4a,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    this.beaconRing = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(2.1, 2.48, 32)), this.beaconMat);
    this.beaconRing.rotation.x = -Math.PI / 2;
    this.beaconRing.position.set(sx, 0.18, sz + 5.8);
    this.group.add(this.beaconRing);
  }

  public update(
    dt: number,
    onRangeFinished?: (hits: number, rewardCash: number, best: boolean) => void,
  ) {
    this.elapsed += dt;
    const pulse = 1 + 0.08 * Math.sin(this.elapsed * 3.8);
    this.beaconRing.scale.set(pulse, pulse, 1);
    this.beaconMat.opacity = 0.55 + 0.25 * Math.sin(this.elapsed * 3.8);

    for (const rt of this.rangeTargets) {
      if (rt.flipTimer > 0) {
        rt.flipTimer = Math.max(0, rt.flipTimer - dt);
        const tilt = rt.flipTimer > 0.2 ? -Math.PI * 0.44 : 0;
        rt.group.rotation.x = THREE.MathUtils.damp(rt.group.rotation.x, tilt, 18, dt);
      } else {
        rt.group.rotation.x = THREE.MathUtils.damp(rt.group.rotation.x, 0, 14, dt);
      }
      if (rt.flashTimer > 0) {
        rt.flashTimer = Math.max(0, rt.flashTimer - dt);
        rt.cardMat.emissive.setHex(rt.flashTimer > 0 ? 0xffaa33 : 0x000000);
        rt.cardMat.emissiveIntensity = rt.flashTimer > 0 ? 0.65 : 0;
      }
    }

    if (this.rangeChallengeActive) {
      this.rangeChallengeTimer = Math.max(0, this.rangeChallengeTimer - dt);
      if (this.rangeChallengeTimer <= 0) {
        this.rangeChallengeActive = false;
        const hits = this.rangeChallengeHits;
        const reward = hits > 0 ? Math.min(450, 100 + hits * 20) : 0;
        onRangeFinished?.(hits, reward, hits > 0 && hits >= this.rangeBestHits);
      }
    }
  }

  public dispose() {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
    this.group.parent?.remove(this.group);
  }
}
