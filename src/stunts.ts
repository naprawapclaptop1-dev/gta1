import * as THREE from 'three';

export interface StuntRampDef {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number; // Direction of travel up the ramp: 0 (+Z), PI (-Z), PI/2 (+X), -PI/2 (-X)
  width: number;
  length: number;
  height: number;
}

export const STUNT_RAMPS: StuntRampDef[] = [
  {
    id: 'jump_blvd_north',
    name: 'ALEJA CENTRALNA PÓŁNOC',
    x: 0,
    z: -78,
    yaw: Math.PI,
    width: 4.6,
    length: 11.5,
    height: 2.35,
  },
  {
    id: 'jump_blvd_south',
    name: 'ALEJA CENTRALNA POŁUDNIE',
    x: 0,
    z: 78,
    yaw: 0,
    width: 4.6,
    length: 11.5,
    height: 2.35,
  },
  {
    id: 'jump_west_crosstown',
    name: 'BULWAR ZACHODNI',
    x: -78,
    z: 0,
    yaw: Math.PI / 2,
    width: 4.6,
    length: 11.5,
    height: 2.3,
  },
  {
    id: 'jump_east_crosstown',
    name: 'BULWAR WSCHODNI',
    x: 78,
    z: 0,
    yaw: -Math.PI / 2,
    width: 4.6,
    length: 11.5,
    height: 2.3,
  },
  {
    id: 'jump_pier_launch',
    name: 'WYRZUTNIA NA MOLO PLAŻY',
    x: 244,
    z: 0,
    yaw: Math.PI / 2,
    width: 5.0,
    length: 12.2,
    height: 2.65,
  },
  {
    id: 'jump_docks',
    name: 'SKOK NAD DOKAMI',
    x: 156,
    z: -78,
    yaw: Math.PI,
    width: 4.6,
    length: 11.8,
    height: 2.45,
  },
  {
    id: 'jump_suburbs_west',
    name: 'WYBICIE PRZEDMIEŚCIA',
    x: -156,
    z: 78,
    yaw: 0,
    width: 4.6,
    length: 11.5,
    height: 2.35,
  },
  {
    id: 'jump_south_avenue',
    name: 'POŁUDNIOWA PRZELOTOWA',
    x: 52,
    z: 182,
    yaw: 0,
    width: 4.6,
    length: 11.8,
    height: 2.45,
  },
  {
    id: 'jump_ocean_boardwalk',
    name: 'MEGA SKOK OCEAN DRIVE',
    x: 936,
    z: -104,
    yaw: 0,
    width: 5.4,
    length: 13.5,
    height: 3.1,
  },
  {
    id: 'jump_grand_marina',
    name: 'PRZESKOK GRAND MARINA',
    x: 780,
    z: 468,
    yaw: 0,
    width: 5.2,
    length: 12.8,
    height: 2.85,
  },
  {
    id: 'jump_port_containers',
    name: 'KATAPULTA PORTU',
    x: 468,
    z: -364,
    yaw: Math.PI,
    width: 5.0,
    length: 12.6,
    height: 2.8,
  },
  {
    id: 'jump_cyber_strip',
    name: 'NEON LAUNCH CYBER STRIP',
    x: -104,
    z: -156,
    yaw: Math.PI,
    width: 4.8,
    length: 12.0,
    height: 2.6,
  },
  {
    id: 'jump_vinewood_ridge',
    name: 'WYBICIE VINEWOOD HILLS',
    x: -572,
    z: -416,
    yaw: Math.PI,
    width: 5.0,
    length: 12.6,
    height: 2.9,
  },
  {
    id: 'jump_canyon_leap',
    name: 'PRZEPAŚĆ RED ROCK CANYON',
    x: -832,
    z: -520,
    yaw: -Math.PI / 2,
    width: 5.2,
    length: 13.2,
    height: 3.0,
  },
  {
    id: 'jump_skyport_runway',
    name: 'START SKYPORT TURBO',
    x: 728,
    z: -624,
    yaw: Math.PI,
    width: 5.4,
    length: 13.6,
    height: 3.15,
  },
  {
    id: 'jump_westside_boulevard',
    name: 'BULWAR HOLLYWOOD APEX',
    x: -260,
    z: 52,
    yaw: -Math.PI / 2,
    width: 4.8,
    length: 12.2,
    height: 2.65,
  },
];

export interface RampSample {
  ramp: StuntRampDef;
  height: number;
  slopeAngle: number;
  tAlong: number; // 0 at base, 1 at top launch lip
  forwardAligned: boolean;
}

interface RampVisual {
  def: StuntRampDef;
  badge: THREE.Mesh;
  lipMat: THREE.MeshStandardMaterial;
  badgeMat: THREE.MeshStandardMaterial;
}

export class StuntJumpManager {
  private group = new THREE.Group();
  private visuals: RampVisual[] = [];
  private completedIds = new Set<string>();
  private phase = 0;

  constructor(scene: THREE.Scene) {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x202733,
      roughness: 0.72,
      metalness: 0.25,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xf6b818,
      roughness: 0.4,
      metalness: 0.2,
    });
    const chevronMat = new THREE.MeshStandardMaterial({
      color: 0x26e6ff,
      emissive: 0x16b8ff,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });

    for (const r of STUNT_RAMPS) {
      const rampGroup = new THREE.Group();
      const halfL = r.length / 2;
      const slopeLen = Math.hypot(r.length, r.height);
      const slopeAngle = Math.atan2(r.height, r.length);

      // Solid extruded wedge rising from -halfL (y=0) to +halfL (y=height)
      const shape = new THREE.Shape();
      shape.moveTo(-halfL, 0);
      shape.lineTo(halfL, 0);
      shape.lineTo(halfL, r.height);
      shape.closePath();

      const wedgeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: r.width,
        bevelEnabled: false,
      });
      wedgeGeo.translate(0, 0, -r.width / 2);
      wedgeGeo.rotateY(-Math.PI / 2);
      const wedge = new THREE.Mesh(wedgeGeo, bodyMat);
      wedge.castShadow = true;
      wedge.receiveShadow = true;
      rampGroup.add(wedge);

      // Side curb rails along slope
      const railGeo = new THREE.BoxGeometry(0.24, 0.2, slopeLen);
      for (const sx of [-r.width / 2 + 0.12, r.width / 2 - 0.12]) {
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.position.set(sx, r.height * 0.5 + 0.05, 0);
        rail.rotation.x = -slopeAngle;
        rampGroup.add(rail);
      }

      // 3 glowing neon chevron bars along deck
      for (let ci = 0; ci < 3; ci++) {
        const t = 0.24 + ci * 0.26;
        const zPos = -halfL + t * r.length;
        const yPos = t * r.height + 0.035;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(r.width * 0.58, 0.04, 0.42), chevronMat);
        bar.position.set(0, yPos, zPos);
        bar.rotation.x = -slopeAngle;
        rampGroup.add(bar);
      }

      // Glowing top launch lip
      const lipMat = new THREE.MeshStandardMaterial({
        color: 0x3ec6ff,
        emissive: 0x1ba8cc,
        emissiveIntensity: 0.95,
        roughness: 0.28,
      });
      const lip = new THREE.Mesh(new THREE.BoxGeometry(r.width + 0.06, 0.14, 0.3), lipMat);
      lip.position.set(0, r.height - 0.05, halfL - 0.1);
      rampGroup.add(lip);

      // Subtle floating diamond stunt marker above launch lip
      const badgeMat = new THREE.MeshStandardMaterial({
        color: 0x3ec6ff,
        emissive: 0x1ba8cc,
        emissiveIntensity: 0.9,
        roughness: 0.24,
        metalness: 0.35,
      });
      const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), badgeMat);
      badge.position.set(0, r.height + 2.1, halfL - 0.6);
      rampGroup.add(badge);

      rampGroup.position.set(r.x, 0, r.z);
      rampGroup.rotation.y = r.yaw;
      this.group.add(rampGroup);
      this.visuals.push({ def: r, badge, lipMat, badgeMat });
    }

    scene.add(this.group);
  }

  public sampleRamp(x: number, z: number, carYaw: number): RampSample | null {
    const fwdX = Math.sin(carYaw);
    const fwdZ = Math.cos(carYaw);
    for (const r of STUNT_RAMPS) {
      const dx = x - r.x;
      const dz = z - r.z;
      const rFwdX = Math.sin(r.yaw);
      const rFwdZ = Math.cos(r.yaw);
      const along = dx * rFwdX + dz * rFwdZ;
      const across = dx * rFwdZ - dz * rFwdX;
      const halfL = r.length * 0.5;
      const halfW = r.width * 0.5 + 0.45;
      if (along >= -halfL && along <= halfL + 0.35 && Math.abs(across) <= halfW) {
        const tAlong = THREE.MathUtils.clamp((along + halfL) / r.length, 0, 1);
        const height = tAlong * r.height;
        const slopeAngle = Math.atan2(r.height, r.length);
        const forwardAligned = fwdX * rFwdX + fwdZ * rFwdZ > 0.32;
        return { ramp: r, height, slopeAngle, tAlong, forwardAligned };
      }
    }
    return null;
  }

  public getRampById(id: string | null): StuntRampDef | null {
    if (!id) return null;
    return STUNT_RAMPS.find((r) => r.id === id) ?? null;
  }

  public markCompleted(id: string): boolean {
    if (this.completedIds.has(id)) return false;
    this.completedIds.add(id);
    const vis = this.visuals.find((v) => v.def.id === id);
    if (vis) {
      vis.lipMat.color.setHex(0x5ee68a);
      vis.lipMat.emissive.setHex(0x38e36f);
      vis.badgeMat.color.setHex(0x5ee68a);
      vis.badgeMat.emissive.setHex(0x38e36f);
    }
    return true;
  }

  public reset() {
    this.completedIds.clear();
    for (const vis of this.visuals) {
      vis.lipMat.color.setHex(0x3ec6ff);
      vis.lipMat.emissive.setHex(0x26e6ff);
      vis.badgeMat.color.setHex(0x3ec6ff);
      vis.badgeMat.emissive.setHex(0x26e6ff);
    }
  }

  public update(dt: number) {
    this.phase += dt;
    for (let i = 0; i < this.visuals.length; i++) {
      const v = this.visuals[i];
      v.badge.rotation.y += dt * 2.1;
      v.badge.position.y = v.def.height + 2.55 + Math.sin(this.phase * 3.2 + i) * 0.25;
    }
  }

  public getDoneCount(): number {
    return this.completedIds.size;
  }

  public getTotalCount(): number {
    return STUNT_RAMPS.length;
  }

  public getBlips(): Array<{ x: number; z: number; yaw: number; completed: boolean }> {
    return STUNT_RAMPS.map((r) => ({
      x: r.x,
      z: r.z,
      yaw: r.yaw,
      completed: this.completedIds.has(r.id),
    }));
  }

  public dispose() {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}
