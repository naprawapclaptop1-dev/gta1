import * as THREE from 'three';
import {
  createVehicleClearcoatMaterial,
  createVehicleGlassMaterial,
  sharedChromeMat,
} from './models';

export interface HelicopterBlip {
  x: number;
  z: number;
  yaw: number;
  patrol?: boolean;
}

interface ChopperEntity {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  redStrobe: THREE.Mesh;
  blueStrobe: THREE.Mesh;
  beaconLight: THREE.Mesh;
  beamCone: THREE.Mesh;
  beamCore: THREE.Mesh;
  beamOuterMat: THREE.ShaderMaterial;
  beamCoreMat: THREE.ShaderMaterial;
  lensFlare: THREE.Sprite;
  lensFlareMat: THREE.SpriteMaterial;
  groundPool: THREE.Mesh;
  groundPoolMat: THREE.ShaderMaterial;
  spotLight: THREE.SpotLight | null;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  orbitAngle: number;
  orbitRadius: number;
  targetAlt: number;
  phaseOffset: number;
  lockBlend: number;
  fireTimer: number;
  leaving: boolean;
  isPatrol: boolean;
  hp: number;
  maxHp: number;
  hoverTimer: number;
  hoverPos: THREE.Vector3;
}

function createLensFlareTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(235, 246, 255, 0.88)');
  grad.addColorStop(0.42, 'rgba(170, 215, 255, 0.32)');
  grad.addColorStop(1.0, 'rgba(140, 195, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle cross-star xenon glare spikes
  const hGrad = ctx.createLinearGradient(0, 64, 128, 64);
  hGrad.addColorStop(0.0, 'rgba(200, 230, 255, 0.0)');
  hGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.55)');
  hGrad.addColorStop(1.0, 'rgba(200, 230, 255, 0.0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 61, 128, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft view-space Fresnel volumetric spotlight shader with animated atmospheric haze,
 * rain-streak scattering glints, and lock-on pursuit intensity surge.
 */
function createVolumetricBeamMaterial(edgePower: number, baseOpacity: number, isCore: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: baseOpacity },
      uEdgePower: { value: edgePower },
      uRain: { value: 0 },
      uLocked: { value: 0 },
      uIsCore: { value: isCore ? 1.0 : 0.0 },
      uColor: { value: new THREE.Color(isCore ? 0xf8fbff : 0xcce4ff) },
      uLockColor: { value: new THREE.Color(isCore ? 0xffe8d6 : 0xff9d72) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uEdgePower;
      uniform float uRain;
      uniform float uLocked;
      uniform float uIsCore;
      uniform vec3 uColor;
      uniform vec3 uLockColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        // Smooth Fresnel edge falloff eliminates hard cone geometry silhouettes!
        float fresnel = pow(abs(dot(n, v)), uEdgePower);

        // Cone UV: vUv.y == 1.0 at emitter apex, 0.0 at ground end
        float heightFrac = 1.0 - vUv.y;
        float apexHot = smoothstep(0.0, 0.04, heightFrac);
        float lenAtten = pow(max(0.0, 1.0 - heightFrac), uIsCore > 0.5 ? 1.35 : 1.55);
        float groundFeather = smoothstep(0.0, 0.16, vUv.y);

        // Layered animated atmospheric dust/haze shafts drifting through the cone
        float angle = vUv.x * 6.2831853;
        float hazeA = 0.5 + 0.5 * sin(angle * 3.0 + heightFrac * 5.0 - uTime * 0.9);
        float hazeB = 0.5 + 0.5 * cos(angle * 5.0 - heightFrac * 8.5 + uTime * 0.65);
        float mist = mix(0.76, 1.18, hazeA * 0.6 + hazeB * 0.4);

        // Illuminated falling rain streaks scattering inside the spotlight cone during storms
        float rainStreak = 0.0;
        if (uRain > 0.05) {
          float s1 = sin(angle * 22.0 + heightFrac * 14.0 - uTime * 19.0);
          float s2 = sin(angle * 31.0 - heightFrac * 20.0 - uTime * 25.0);
          rainStreak = smoothstep(0.84, 1.0, max(s1, s2)) * uRain * (uIsCore > 0.5 ? 0.42 : 0.72);
        }

        // Intense xenon glare near emitter lens
        float emitterGlow = exp(-heightFrac * 9.0) * (uIsCore > 0.5 ? 0.95 : 0.48);

        float alpha = (fresnel * apexHot * lenAtten * groundFeather * mist + fresnel * emitterGlow + fresnel * rainStreak * groundFeather) * uOpacity;
        vec3 col = mix(uColor, uLockColor, uLocked * (uIsCore > 0.5 ? 0.25 : 0.45));
        col *= 1.0 + uLocked * 0.28 + rainStreak * 0.35;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

function createGroundSpotMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.6 },
      uRain: { value: 0 },
      uLocked: { value: 0 },
      uColor: { value: new THREE.Color(0xfff6dc) },
      uLockColor: { value: new THREE.Color(0xffd0a8) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uRain;
      uniform float uLocked;
      uniform vec3 uColor;
      uniform vec3 uLockColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        if (d > 1.0) discard;
        // Soft high-contrast xenon core pool + subtle wide scatter ring + wet-road rain shimmer
        float core = exp(-d * d * 5.2);
        float scatter = smoothstep(1.0, 0.22, d) * 0.45;
        float shimmer = 1.0 + uRain * 0.16 * sin(d * 26.0 - uTime * 9.0);
        float rim = smoothstep(0.08, 0.0, abs(d - 0.72)) * uLocked * 0.55;
        float alpha = (core * 0.88 + scatter + rim) * shimmer * uOpacity;
        vec3 col = mix(uColor, uLockColor, uLocked * 0.55);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

export class PoliceHelicopterManager {
  private scene: THREE.Scene;
  private group = new THREE.Group();
  private choppers: ChopperEntity[] = [];
  private lensFlareTex: THREE.CanvasTexture;
  private hullDarkMat = createVehicleClearcoatMaterial(0x161c26, {
    finish: 'metallic',
    roughness: 0.16,
    metalness: 0.74,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    coatStrength: 1.24,
    pearlShift: 0.35,
    flakeStrength: 0.72,
    envMapIntensity: 2.6,
  });
  private hullWhiteMat = createVehicleClearcoatMaterial(0xe6ecf4, {
    finish: 'metallic',
    roughness: 0.14,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.024,
    coatStrength: 1.05,
    pearlShift: 0.25,
    flakeStrength: 0.45,
    envMapIntensity: 2.25,
  });
  private glassMat = createVehicleGlassMaterial({
    color: 0x0f2034,
    opacity: 0.78,
    absorbRgb: [0.46, 0.24, 0.16],
    reflScale: 0.90,
    opacityBoost: 0.24,
    cacheTag: 'heli_police_ai',
  });
  private metalMat = sharedChromeMat;
  private bladeMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.5, metalness: 0.5 });
  private readonly _tmpTarget = new THREE.Vector3();
  private readonly _tmpDir = new THREE.Vector3();
  private readonly _upVec = new THREE.Vector3(0, -1, 0);
  private readonly _axisY = new THREE.Vector3(0, 1, 0);
  private readonly _coneQuat = new THREE.Quaternion();
  private readonly _invYawQuat = new THREE.Quaternion();
  private readonly _gunWorld = new THREE.Vector3();
  private readonly _gunAimPos = new THREE.Vector3();
  private isSoftwareGl = false;
  private searchlightLocked = false;
  private closestDist = 999;

  private wrapAngle(a: number): number {
    if (!Number.isFinite(a)) return 0;
    let r = (a + Math.PI) % (Math.PI * 2);
    if (r < 0) r += Math.PI * 2;
    return r - Math.PI;
  }

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    this.scene = scene;
    this.isSoftwareGl = isSoftwareGl;
    this.lensFlareTex = createLensFlareTexture();
    this.scene.add(this.group);
  }

  private buildChopper(phaseOffset: number, enableSpotLight: boolean): ChopperEntity {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // 1. Primary sculpted police fuselage + white stripe belly
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.55, 4.2), this.hullDarkMat);
    fuselage.position.set(0, 0, 0);
    fuselage.castShadow = !this.isSoftwareGl;
    bodyPivot.add(fuselage);

    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.38, 3.6), this.hullWhiteMat);
    sideStripe.position.set(0, -0.22, -0.1);
    bodyPivot.add(sideStripe);

    const roofFairing = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.55, 2.35), this.hullDarkMat);
    roofFairing.position.set(0, 0.92, -0.25);
    bodyPivot.add(roofFairing);

    // 2. Aerodynamic nose & tinted glass cockpit bubble
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.08, 1.45, 10), this.hullDarkMat);
    nose.rotation.x = Math.PI / 2;
    nose.scale.set(1.0, 1.0, 0.72);
    nose.position.set(0, -0.18, 2.45);
    bodyPivot.add(nose);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.02, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), this.glassMat);
    canopy.rotation.x = Math.PI * 0.32;
    canopy.scale.set(0.98, 0.78, 1.28);
    canopy.position.set(0, 0.14, 1.88);
    bodyPivot.add(canopy);

    // 3. Long tapered tail boom + horizontal & vertical stabilizers
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 5.2, 8), this.hullDarkMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 0.25, -4.4);
    bodyPivot.add(tailBoom);

    const hFin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.65), this.hullWhiteMat);
    hFin.position.set(0, 0.26, -5.6);
    bodyPivot.add(hFin);

    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.92), this.hullDarkMat);
    vFin.position.set(0, 0.65, -6.75);
    vFin.rotation.x = -0.25;
    bodyPivot.add(vFin);

    // 4. Twin landing skids & struts
    for (const sx of [-0.95, 0.95]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.8, 8), this.metalMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, -1.28, 0.2);
      bodyPivot.add(skid);

      const frontCurve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.55), this.metalMat);
      frontCurve.position.set(sx, -1.16, 2.25);
      frontCurve.rotation.x = -0.42;
      bodyPivot.add(frontCurve);

      for (const sz of [-0.95, 1.0]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 6), this.metalMat);
        strut.position.set(sx * 0.82, -0.95, sz);
        strut.rotation.z = sx > 0 ? -0.34 : 0.34;
        bodyPivot.add(strut);
      }
    }

    // 5. Spinning 4-blade Main Rotor
    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 1.48, -0.15);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.58, 10), this.metalMat);
    mast.position.y = -0.22;
    mainRotor.add(mast);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10), this.metalMat);
    mainRotor.add(hub);
    for (let bi = 0; bi < 4; bi++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.9), this.bladeMat);
      const ang = (bi * Math.PI) / 2;
      blade.position.set(Math.sin(ang) * 2.45, 0.02, Math.cos(ang) * 2.45);
      blade.rotation.y = ang;
      mainRotor.add(blade);
    }
    bodyPivot.add(mainRotor);

    // 6. Spinning Tail Rotor
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.22, 0.72, -6.92);
    for (let bi = 0; bi < 2; bi++) {
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 1.35), this.hullWhiteMat);
      tb.rotation.x = bi * (Math.PI / 2);
      tailRotor.add(tb);
    }
    bodyPivot.add(tailRotor);

    // 7. Flashing police strobes & tail aviation beacon
    const redStrobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 2.0 }),
    );
    redStrobe.position.set(-0.82, 0.78, -0.5);
    const blueStrobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x1166ff, emissiveIntensity: 2.0 }),
    );
    blueStrobe.position.set(0.82, 0.78, -0.5);
    const beaconLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b3b }),
    );
    beaconLight.position.set(0, 1.48, -6.82);
    bodyPivot.add(redStrobe, blueStrobe, beaconLight);

    // 8. Dual-layer volumetric Fresnel searchlight cones + xenon emitter lens flare + ground pool
    const outerConeGeo = new THREE.ConeGeometry(7.4, 1.0, 28, 1, true);
    outerConeGeo.translate(0, -0.5, 0); // Pivot at emitter apex so scale.y sets exact beam length
    const beamOuterMat = createVolumetricBeamMaterial(2.15, 0.38, false);
    const beamCone = new THREE.Mesh(outerConeGeo, beamOuterMat);
    beamCone.position.set(0, -0.82, 1.7);
    beamCone.renderOrder = 4;
    root.add(beamCone);

    const innerConeGeo = new THREE.ConeGeometry(2.85, 1.0, 20, 1, true);
    innerConeGeo.translate(0, -0.5, 0);
    const beamCoreMat = createVolumetricBeamMaterial(1.55, 0.56, true);
    const beamCore = new THREE.Mesh(innerConeGeo, beamCoreMat);
    beamCore.position.set(0, -0.82, 1.7);
    beamCore.renderOrder = 5;
    root.add(beamCore);

    // Searchlight gimbal housing pod & blinding xenon lens flare sprite
    const lensHousing = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), this.metalMat);
    lensHousing.position.set(0, -0.78, 1.7);
    root.add(lensHousing);

    const lensFlareMat = new THREE.SpriteMaterial({
      map: this.lensFlareTex,
      color: 0xf4faff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const lensFlare = new THREE.Sprite(lensFlareMat);
    lensFlare.position.set(0, -0.86, 1.76);
    lensFlare.scale.set(5.4, 5.4, 1);
    lensFlare.renderOrder = 6;
    root.add(lensFlare);

    const groundPoolMat = createGroundSpotMaterial();
    const groundPool = new THREE.Mesh(
      new THREE.PlaneGeometry(18.5, 18.5).rotateX(-Math.PI / 2),
      groundPoolMat,
    );
    groundPool.position.y = 0.088;
    groundPool.renderOrder = 4;
    this.group.add(groundPool);

    let spotLight: THREE.SpotLight | null = null;
    if (enableSpotLight) {
      spotLight = new THREE.SpotLight(0xf6f0de, 38, 95, Math.PI * 0.145, 0.58, 1.15);
      spotLight.castShadow = false;
      this.group.add(spotLight);
      this.group.add(spotLight.target);
    }

    this.group.add(root);

    return {
      group: root,
      bodyPivot,
      mainRotor,
      tailRotor,
      redStrobe,
      blueStrobe,
      beaconLight,
      beamCone,
      beamCore,
      beamOuterMat,
      beamCoreMat,
      lensFlare,
      lensFlareMat,
      groundPool,
      groundPoolMat,
      spotLight,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: 0,
      orbitAngle: phaseOffset,
      orbitRadius: 24 + (phaseOffset % 2) * 10,
      targetAlt: 28 + (phaseOffset % 2) * 6,
      phaseOffset,
      lockBlend: 0,
      fireTimer: 1.4,
      leaving: false,
      isPatrol: false,
      hp: 260,
      maxHp: 260,
      hoverTimer: 0,
      hoverPos: new THREE.Vector3(),
    };
  }

  private disposeChopper(c: ChopperEntity) {
    c.beamCone.geometry.dispose();
    c.beamOuterMat.dispose();
    c.beamCore.geometry.dispose();
    c.beamCoreMat.dispose();
    c.lensFlareMat.dispose();
    c.groundPool.geometry.dispose();
    c.groundPoolMat.dispose();
    this.group.remove(c.group);
    this.group.remove(c.groundPool);
    if (c.spotLight) {
      this.group.remove(c.spotLight);
      this.group.remove(c.spotLight.target);
    }
  }

  public clearAll() {
    for (const c of this.choppers) {
      this.disposeChopper(c);
    }
    this.choppers = [];
    this.searchlightLocked = false;
    this.closestDist = 999;
  }

  public isPlayerSpotted(): boolean {
    return this.searchlightLocked;
  }

  public getClosestDistance(): number {
    return this.closestDist;
  }

  public getActiveCount(): number {
    return this.choppers.filter((c) => !c.leaving && !c.isPatrol).length;
  }

  public getBlips(): HelicopterBlip[] {
    return this.choppers
      .filter((c) => !c.leaving)
      .map((c) => ({ x: c.pos.x, z: c.pos.z, yaw: c.yaw, patrol: c.isPatrol }));
  }

  public update(
    dt: number,
    wantedLevel: number,
    targetPos: THREE.Vector3,
    nightFactor: number,
    rainIntensity = 0,
    onGunnerShot?: (from: THREE.Vector3, aimPos: THREE.Vector3) => void,
    searchCenter?: THREE.Vector3,
    playerAirborne = false,
  ) {
    // Active pursuit choppers: 1 at 3-4★ (or 2★ if airborne/helicopter theft), 2 coordinated gunships at 5★.
    // When peaceful/low stars, keep 1 high-altitude LSPD patrol helicopter sweeping Los Santos avenues!
    const pursuitDesired = wantedLevel >= 5 ? 2 : wantedLevel >= 3 || (wantedLevel >= 2 && playerAirborne) ? 1 : 0;
    const totalDesired = Math.max(1, pursuitDesired);
    const active = this.choppers.filter((c) => !c.leaving);

    if (active.length < totalDesired) {
      const idx = this.choppers.length;
      const chopper = this.buildChopper(idx * Math.PI, idx === 0 || !this.isSoftwareGl);
      const spawnAng = Math.random() * Math.PI * 2;
      const spawnR = pursuitDesired === 0 ? 105 : 86;
      const spawnAlt = pursuitDesired === 0 ? 56 : 38;
      chopper.pos.set(
        targetPos.x + Math.cos(spawnAng) * spawnR,
        spawnAlt,
        targetPos.z + Math.sin(spawnAng) * spawnR,
      );
      chopper.orbitAngle = spawnAng;
      chopper.isPatrol = pursuitDesired === 0;
      chopper.group.position.copy(chopper.pos);
      this.choppers.push(chopper);
    } else if (active.length > totalDesired) {
      let toDrop = active.length - totalDesired;
      for (const c of this.choppers) {
        if (!c.leaving && toDrop > 0) {
          c.leaving = true;
          toDrop--;
        }
      }
    }

    // Smoothly switch existing choppers between calm sky-patrol and tactical pursuit
    let pursuitAssigned = 0;
    for (const c of this.choppers) {
      if (c.leaving) continue;
      if (pursuitAssigned < pursuitDesired) {
        c.isPatrol = false;
        pursuitAssigned++;
      } else {
        c.isPatrol = true;
      }
    }

    const nowMs = performance.now();
    const flash = Math.floor(nowMs / 135) % 2 === 0;
    this.searchlightLocked = false;
    this.closestDist = 999;
    const focusPos = pursuitDesired > 0 && searchCenter ? searchCenter : targetPos;

    for (let i = this.choppers.length - 1; i >= 0; i--) {
      const c = this.choppers[i];
      // Fast crisp rotor spin
      c.mainRotor.rotation.y += dt * 34;
      c.tailRotor.rotation.x += dt * 42;

      // Alternate red/blue strobes (calm aviation strobe on patrol, urgent flash on pursuit)
      (c.redStrobe.material as THREE.MeshStandardMaterial).emissiveIntensity = c.isPatrol
        ? (Math.floor(nowMs / 460) % 2 === 0 ? 1.5 : 0.2)
        : flash
          ? 2.4
          : 0.28;
      (c.blueStrobe.material as THREE.MeshStandardMaterial).emissiveIntensity = c.isPatrol
        ? (Math.floor(nowMs / 460) % 2 === 1 ? 1.5 : 0.2)
        : !flash
          ? 2.4
          : 0.28;
      c.beaconLight.visible = Math.floor(nowMs / 480) % 2 === 0;

      if (c.leaving) {
        c.pos.y += dt * 9.5;
        c.pos.x += Math.sin(c.yaw) * dt * 28;
        c.pos.z += Math.cos(c.yaw) * dt * 28;
        c.beamCone.visible = false;
        c.beamCore.visible = false;
        c.lensFlare.visible = false;
        c.groundPool.visible = false;
        if (c.spotLight) c.spotLight.intensity = 0;
        c.group.position.copy(c.pos);
        if (c.pos.y > 125 || Math.hypot(c.pos.x - targetPos.x, c.pos.z - targetPos.z) > 220) {
          this.disposeChopper(c);
          this.choppers.splice(i, 1);
        }
        continue;
      }

      if (c.isPatrol) {
        // Calm scenic sky-patrol wide orbit across districts
        c.orbitAngle += dt * 0.19;
        const destX = targetPos.x + Math.cos(c.orbitAngle) * 102;
        const destZ = targetPos.z + Math.sin(c.orbitAngle) * 102;
        const destY = 56 + Math.sin(nowMs * 0.0009 + c.phaseOffset) * 2.5;
        const dx = destX - c.pos.x;
        const dz = destZ - c.pos.z;
        const dy = destY - c.pos.y;
        const distToDest = Math.hypot(dx, dz);
        const patrolSpeed = 19;
        const desiredVx = distToDest > 0.1 ? (dx / distToDest) * Math.min(patrolSpeed, distToDest * 1.4) : 0;
        const desiredVz = distToDest > 0.1 ? (dz / distToDest) * Math.min(patrolSpeed, distToDest * 1.4) : 0;
        c.vel.x = THREE.MathUtils.damp(c.vel.x, desiredVx, 2.0, dt);
        c.vel.z = THREE.MathUtils.damp(c.vel.z, desiredVz, 2.0, dt);
        c.vel.y = THREE.MathUtils.damp(c.vel.y, THREE.MathUtils.clamp(dy * 1.2, -8, 8), 2.0, dt);
        c.pos.addScaledVector(c.vel, dt);
        c.group.position.copy(c.pos);

        const travelYaw = Math.hypot(c.vel.x, c.vel.z) > 1 ? Math.atan2(c.vel.x, c.vel.z) : c.yaw;
        const dYaw = this.wrapAngle(travelYaw - c.yaw);
        c.yaw += dYaw * Math.min(1, dt * 2.2);
        c.group.rotation.y = c.yaw;
        c.bodyPivot.rotation.x = THREE.MathUtils.damp(c.bodyPivot.rotation.x, 0.09, 3, dt);
        c.bodyPivot.rotation.z = THREE.MathUtils.damp(c.bodyPivot.rotation.z, 0.06, 3, dt);

        // Gentle sweeping street-patrol spotlight ahead of chopper nose
        this._tmpTarget.set(
          c.pos.x + Math.sin(c.yaw) * 26 + Math.sin(nowMs * 0.0012) * 10,
          0.085,
          c.pos.z + Math.cos(c.yaw) * 26 + Math.cos(nowMs * 0.0012) * 10,
        );
        c.lockBlend = THREE.MathUtils.damp(c.lockBlend, 0, 4, dt);
      } else {
        // Hold steady hover above drop zone while SWAT troopers fast-rope down!
        let destX: number;
        let destZ: number;
        let destY: number;
        if (c.hoverTimer > 0) {
          c.hoverTimer = Math.max(0, c.hoverTimer - dt);
          destX = c.hoverPos.x;
          destZ = c.hoverPos.z;
          destY = c.hoverPos.y;
        } else {
          c.orbitAngle += dt * (0.48 + (c.phaseOffset > 0 ? 0.1 : 0));
          destX = focusPos.x + Math.cos(c.orbitAngle) * c.orbitRadius;
          destZ = focusPos.z + Math.sin(c.orbitAngle) * c.orbitRadius;
          destY =
            (playerAirborne ? Math.max(c.targetAlt, targetPos.y + 16) : c.targetAlt) +
            Math.sin(nowMs * 0.0014 + c.phaseOffset) * 2.2;
        }

        const dx = destX - c.pos.x;
        const dz = destZ - c.pos.z;
        const dy = destY - c.pos.y;
        const distToDest = Math.hypot(dx, dz);
        const maxSpeed = wantedLevel >= 5 ? 36 : 30;
        const desiredVx = distToDest > 0.1 ? (dx / distToDest) * Math.min(maxSpeed, distToDest * 2.4) : 0;
        const desiredVz = distToDest > 0.1 ? (dz / distToDest) * Math.min(maxSpeed, distToDest * 2.4) : 0;

        c.vel.x = THREE.MathUtils.damp(c.vel.x, desiredVx, 2.8, dt);
        c.vel.z = THREE.MathUtils.damp(c.vel.z, desiredVz, 2.8, dt);
        c.vel.y = THREE.MathUtils.damp(c.vel.y, THREE.MathUtils.clamp(dy * 1.6, -12, 12), 2.5, dt);

        c.pos.addScaledVector(c.vel, dt);
        c.group.position.copy(c.pos);

        // Turn nose toward the focus while circling!
        const lookYaw = Math.atan2(focusPos.x - c.pos.x, focusPos.z - c.pos.z);
        const dYaw = this.wrapAngle(lookYaw - c.yaw);
        c.yaw += dYaw * Math.min(1, dt * 3.2);
        c.group.rotation.y = c.yaw;

        // Subtle dynamic pitch/bank into speed vector
        const spd = Math.hypot(c.vel.x, c.vel.z);
        c.bodyPivot.rotation.x = THREE.MathUtils.damp(c.bodyPivot.rotation.x, THREE.MathUtils.clamp(spd * 0.008, 0, 0.22), 4, dt);
        c.bodyPivot.rotation.z = THREE.MathUtils.damp(c.bodyPivot.rotation.z, Math.sin(c.orbitAngle * 1.5) * 0.12, 4, dt);

        // Sweeping searchlight tracking focusPos (if evading, sweeps wider so dodging or hiding works!)
        const horizDist = Math.hypot(targetPos.x - c.pos.x, targetPos.z - c.pos.z);
        if (horizDist < this.closestDist) this.closestDist = horizDist;

        const isSearchingLkp = focusPos !== targetPos;
        const sweepRadius = isSearchingLkp ? 16.5 : horizDist > 42 ? 9.5 : 2.6;
        const sweepX = Math.sin(nowMs * 0.0018 + c.phaseOffset) * sweepRadius;
        const sweepZ = Math.cos(nowMs * 0.0014 + c.phaseOffset) * sweepRadius;
        this._tmpTarget.set(focusPos.x + sweepX, 0.085, focusPos.z + sweepZ);

        const lockDist = Math.hypot(this._tmpTarget.x - targetPos.x, this._tmpTarget.z - targetPos.z);
        const isLocked = horizDist < 58 && lockDist < 9.2;
        if (isLocked) {
          this.searchlightLocked = true;
        }
        c.lockBlend = THREE.MathUtils.damp(c.lockBlend, isLocked ? 1 : 0, 5.5, dt);

        // Tactical side-door gunner opens fire at 4-5 stars while the searchlight stays locked on target
        if (wantedLevel >= 4 && isLocked && onGunnerShot) {
          c.fireTimer -= dt;
          if (c.fireTimer <= 0) {
            c.fireTimer = wantedLevel >= 5 ? 1.05 : 1.85;
            const doorSide = c.phaseOffset > 0 ? -1.15 : 1.15;
            this._gunWorld.set(
              c.pos.x + Math.cos(c.yaw) * doorSide,
              c.pos.y - 0.55,
              c.pos.z - Math.sin(c.yaw) * doorSide,
            );
            this._gunAimPos.set(
              targetPos.x + (Math.random() - 0.5) * 3.2,
              targetPos.y + 0.8 + Math.random() * 0.6,
              targetPos.z + (Math.random() - 0.5) * 3.2,
            );
            onGunnerShot(this._gunWorld, this._gunAimPos);
          }
        } else {
          c.fireTimer = Math.max(c.fireTimer, 0.45);
        }
      }

      // Align dual-layer volumetric Fresnel spotlight cones strictly from belly pod -> ground target!
      const podWorldX = c.pos.x + Math.sin(c.yaw) * 1.7;
      const podWorldY = c.pos.y - 0.82;
      const podWorldZ = c.pos.z + Math.cos(c.yaw) * 1.7;
      this._tmpDir.set(
        this._tmpTarget.x - podWorldX,
        this._tmpTarget.y - podWorldY,
        this._tmpTarget.z - podWorldZ,
      );
      const beamLen = Math.max(4, this._tmpDir.length());
      this._tmpDir.divideScalar(beamLen);
      this._coneQuat.setFromUnitVectors(this._upVec, this._tmpDir);
      this._invYawQuat.setFromAxisAngle(this._axisY, -c.yaw);

      // Dramatic visibility ramp at dusk/night & through tropical rainstorm mist
      const hazeBoost = Math.max(nightFactor, rainIntensity * 0.72);
      const tSec = nowMs * 0.001;
      const spreadScale = THREE.MathUtils.lerp(1.06, 0.88, c.lockBlend);

      c.beamCone.visible = true;
      c.beamCone.position.set(0, -0.82, 1.7);
      c.beamCone.quaternion.copy(this._coneQuat).premultiply(this._invYawQuat);
      c.beamCone.scale.set(spreadScale, beamLen, spreadScale);
      c.beamOuterMat.uniforms.uTime.value = tSec + c.phaseOffset;
      c.beamOuterMat.uniforms.uRain.value = rainIntensity;
      c.beamOuterMat.uniforms.uLocked.value = c.lockBlend;
      c.beamOuterMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(0.24, 0.62, hazeBoost) + c.lockBlend * 0.16;

      c.beamCore.visible = true;
      c.beamCore.position.set(0, -0.82, 1.7);
      c.beamCore.quaternion.copy(c.beamCone.quaternion);
      c.beamCore.scale.set(spreadScale * 0.92, beamLen, spreadScale * 0.92);
      c.beamCoreMat.uniforms.uTime.value = tSec + c.phaseOffset;
      c.beamCoreMat.uniforms.uRain.value = rainIntensity;
      c.beamCoreMat.uniforms.uLocked.value = c.lockBlend;
      c.beamCoreMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(0.28, 0.74, hazeBoost) + c.lockBlend * 0.18;

      c.lensFlare.visible = true;
      const flareScale = THREE.MathUtils.lerp(3.6, 6.2, hazeBoost) + c.lockBlend * 1.5;
      c.lensFlare.scale.set(flareScale, flareScale, 1);
      c.lensFlareMat.opacity = THREE.MathUtils.lerp(0.45, 0.82, hazeBoost);

      c.groundPool.visible = true;
      c.groundPool.position.set(this._tmpTarget.x, 0.088, this._tmpTarget.z);
      const poolScale = spreadScale * (0.9 + Math.min(0.45, beamLen / 85));
      c.groundPool.scale.set(poolScale, 1, poolScale);
      c.groundPoolMat.uniforms.uTime.value = tSec;
      c.groundPoolMat.uniforms.uRain.value = rainIntensity;
      c.groundPoolMat.uniforms.uLocked.value = c.lockBlend;
      c.groundPoolMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(0.34, 0.92, hazeBoost) + c.lockBlend * 0.12;

      if (c.spotLight) {
        c.spotLight.position.set(podWorldX, podWorldY, podWorldZ);
        c.spotLight.target.position.copy(this._tmpTarget);
        c.spotLight.target.updateMatrixWorld();
        c.spotLight.intensity = THREE.MathUtils.lerp(24, 78, hazeBoost) + c.lockBlend * 22;
      }
    }
  }

  public getDropAnchor(playerPos: THREE.Vector3): { x: number; y: number; z: number; yaw: number } | null {
    for (const c of this.choppers) {
      if (c.leaving || c.isPatrol || c.hoverTimer > 0) continue;
      const dist = Math.hypot(c.pos.x - playerPos.x, c.pos.z - playerPos.z);
      if (dist > 64) continue;
      // Pick a clear hover point near the helicopter facing the player
      c.hoverTimer = 4.6;
      c.hoverPos.set(c.pos.x, Math.max(16, Math.min(26, c.pos.y)), c.pos.z);
      return { x: c.pos.x, y: c.hoverPos.y, z: c.pos.z, yaw: c.yaw };
    }
    return null;
  }

  public hitTest(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    dmg: number,
    onDestroy?: (pos: THREE.Vector3) => void,
  ): { hit: boolean; hitPoint: THREE.Vector3 | null; destroyed: boolean } {
    let bestT = maxDist;
    let bestIdx = -1;
    let hitPoint: THREE.Vector3 | null = null;
    for (let i = 0; i < this.choppers.length; i++) {
      const c = this.choppers[i];
      if (c.leaving) continue;
      this._gunAimPos.subVectors(c.pos, origin);
      const proj = this._gunAimPos.dot(dir);
      if (proj < 0 || proj > bestT) continue;
      const closestSq = this._gunAimPos.lengthSq() - proj * proj;
      if (closestSq <= 3.8 * 3.8) {
        bestT = proj;
        bestIdx = i;
        hitPoint = origin.clone().addScaledVector(dir, proj);
      }
    }
    if (bestIdx < 0 || !hitPoint) return { hit: false, hitPoint: null, destroyed: false };
    const ch = this.choppers[bestIdx];
    ch.hp -= dmg;
    if (ch.hp <= 0) {
      const blastPos = ch.pos.clone();
      this.disposeChopper(ch);
      this.choppers.splice(bestIdx, 1);
      onDestroy?.(blastPos);
      return { hit: true, hitPoint, destroyed: true };
    }
    return { hit: true, hitPoint, destroyed: false };
  }

  public applyExplosion(
    pos: THREE.Vector3,
    radius: number,
    dmg: number,
    onDestroy?: (blastPos: THREE.Vector3) => void,
  ): boolean {
    let hitAny = false;
    for (let i = this.choppers.length - 1; i >= 0; i--) {
      const ch = this.choppers[i];
      if (ch.leaving) continue;
      const d = ch.pos.distanceTo(pos);
      if (d <= radius + 4.0) {
        ch.hp -= dmg * 1.45;
        hitAny = true;
        if (ch.hp <= 0) {
          const blastPos = ch.pos.clone();
          this.disposeChopper(ch);
          this.choppers.splice(i, 1);
          onDestroy?.(blastPos);
        }
      }
    }
    return hitAny;
  }

  public dispose() {
    this.clearAll();
    this.lensFlareTex.dispose();
    this.hullDarkMat.dispose();
    this.hullWhiteMat.dispose();
    this.glassMat.dispose();
    this.bladeMat.dispose();
    this.group.removeFromParent();
  }
}
