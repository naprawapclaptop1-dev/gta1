import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildWeaponModel } from './models';
import { WEAPON_PRESETS, type WeaponId } from './types';

export interface WeaponWheelSlotSpec {
  id: WeaponId;
  label: string;
  key: string;
  cat: 'PISTOL' | 'SMG' | 'SHOTGUN' | 'RIFLE' | 'ROCKET' | 'EXPLOSIVE' | 'MELEE';
  accent: string;
  accentHex: number;
}

export const WEAPON_WHEEL_SLOTS: WeaponWheelSlotSpec[] = [
  { id: 'pistol', label: 'PISTOLET 9MM', key: '4', cat: 'PISTOL', accent: '#ffca3a', accentHex: 0xffca3a },
  { id: 'smg', label: 'MAC-10 SMG', key: '5', cat: 'SMG', accent: '#ffca3a', accentHex: 0xffca3a },
  { id: 'shotgun', label: 'STRZELBA SPAS-12', key: '6', cat: 'SHOTGUN', accent: '#ff9f43', accentHex: 0xff9f43 },
  { id: 'rifle', label: 'KARABIN M4', key: '7', cat: 'RIFLE', accent: '#ff9f43', accentHex: 0xff9f43 },
  { id: 'grenade', label: 'GRANAT M67', key: '9', cat: 'EXPLOSIVE', accent: '#ff6b35', accentHex: 0xff6b35 },
  { id: 'rpg', label: 'WYRZUTNIA RPG-7', key: '8', cat: 'ROCKET', accent: '#ff4d5a', accentHex: 0xff4d5a },
  { id: 'katana', label: 'KATANA', key: '3', cat: 'MELEE', accent: '#3ec6ff', accentHex: 0x3ec6ff },
  { id: 'bat', label: 'KIJ BASEBALLOWY', key: '2', cat: 'MELEE', accent: '#3ec6ff', accentHex: 0x3ec6ff },
  { id: 'unarmed', label: 'PIĘŚCI', key: '1', cat: 'MELEE', accent: '#5ee68a', accentHex: 0x5ee68a },
];

function wrapWheelAngle(angle: number): number {
  if (!Number.isFinite(angle)) return 0;
  return ((((angle + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
}

interface SectorVisual {
  spec: WeaponWheelSlotSpec;
  index: number;
  originalMidAngle: number;
  midAngle: number; // radians, 0 = top (+Y), clockwise around screen
  basePos: THREE.Vector3;
  wedgeMesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshStandardMaterial>;
  rimMesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  hitMesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  pedestalRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  modelPivot: THREE.Group;
  modelSpin: number;
  hoverAmount: number;
  allowed: boolean;
}

function buildUnarmedKnucklesModel(): THREE.Group {
  const g = new THREE.Group();
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.92 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.45, metalness: 0.55 });
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x5ee68a,
    emissive: 0x22c55e,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.5,
  });

  // Palm brace
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.06), carbonMat);
  palm.position.set(0, -0.075, 0);
  g.add(palm);

  // Outer curved bridge bar
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.042, 0.055), titaniumMat);
  bridge.position.set(0, 0.078, 0);
  g.add(bridge);

  // Accent tactical strip
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.016, 0.064), neonMat);
  strip.position.set(0, -0.075, 0);
  g.add(strip);

  // Four reinforced finger rings
  const ringGeom = new THREE.TorusGeometry(0.042, 0.013, 10, 20);
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(ringGeom, titaniumMat);
    r.position.set(-0.12 + i * 0.08, 0.018, 0);
    g.add(r);
  }

  // Side strike studs
  const studGeom = new THREE.CylinderGeometry(0.012, 0.016, 0.032, 8);
  for (let i = 0; i < 4; i++) {
    const st = new THREE.Mesh(studGeom, titaniumMat);
    st.position.set(-0.12 + i * 0.08, 0.11, 0);
    g.add(st);
  }

  return g;
}

function createNormalizedWeaponPivot(id: WeaponId, targetExtent: number): THREE.Group {
  const raw = id === 'unarmed' ? buildUnarmedKnucklesModel() : buildWeaponModel(id);

  // Orient melee & explosive weapons cleanly for dramatic radial/center showcase
  if (id === 'bat' || id === 'katana') {
    raw.rotation.set(0, 0, -Math.PI * 0.36);
  } else if (id === 'unarmed') {
    raw.rotation.set(0.18, -0.25, 0);
  } else if (id === 'grenade') {
    raw.rotation.set(0.24, -0.45, 0.14);
  } else {
    // Rotate firearms from +Z barrel forward to +X right-facing silhouette with slight hero tilt
    raw.rotation.set(0.06, Math.PI * 0.5, 0);
  }
  raw.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(raw);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetExtent / maxDim;

  const centered = new THREE.Group();
  raw.position.sub(center);
  centered.add(raw);
  centered.scale.setScalar(scale);

  // Slight three-quarter hero angle so barrels, optics, mags & grips pop in 3D
  const pivot = new THREE.Group();
  pivot.add(centered);
  return pivot;
}

export interface WeaponWheel3DCallbacks {
  onHover: (id: WeaponId) => void;
  onSelect: (id: WeaponId) => void;
  onCloseOutside: () => void;
}

export class WeaponWheel3D {
  public readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer | null;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pmremTarget: THREE.WebGLRenderTarget | null;
  private readonly isSoftwareGl: boolean;

  private readonly wheelRig = new THREE.Group();
  private readonly sectors: SectorVisual[] = [];
  private readonly hitTargets: THREE.Object3D[] = [];
  private readonly selectorArc: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly outerReticle: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly heroGroup = new THREE.Group();
  private readonly heroBaseDisc: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly heroGlowDisc: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private readonly heroLight: THREE.PointLight;
  private readonly heroModels: Record<WeaponId, THREE.Group> = {} as Record<WeaponId, THREE.Group>;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2(99, 99);
  private readonly scratchColor = new THREE.Color();

  private visible = false;
  private rafId = 0;
  private lastTimeMs = 0;
  private hoveredId: WeaponId = 'pistol';
  private activeId: WeaponId = 'pistol';
  private inCar = false;
  private selectorAngle = 0;
  private customAccentHex: number | null = null;
  private enabledSet: Set<WeaponId> = new Set(WEAPON_WHEEL_SLOTS.map((s) => s.id));

  private draggingHero = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private heroYaw = -0.35;
  private heroPitch = 0.14;
  private targetHeroYaw = -0.35;
  private targetHeroPitch = 0.14;
  private pointerHovering = false;
  private lastHitRayMs = 0;

  private readonly callbacks: WeaponWheel3DCallbacks;
  private readonly resizeObserver: ResizeObserver | null = null;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(container: HTMLElement, callbacks: WeaponWheel3DCallbacks) {
    this.callbacks = callbacks;

    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'width: 100%; height: 100%; display: block; touch-action: none; cursor: pointer;';
    container.appendChild(this.canvas);

    let renderer: THREE.WebGLRenderer | null = null;
    let isSoftwareGl = false;
    let pmremTarget: THREE.WebGLRenderTarget | null = null;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        const info = String(
          dbg
            ? probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
            : probeGl.getParameter(probeGl.RENDERER) || '',
        );
        isSoftwareGl = /SwiftShader|Software|llvmpipe|Mesa|ANGLE.*Basic/i.test(info);
      }

      renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const glRenderer = String(
        dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '',
      );
      isSoftwareGl = isSoftwareGl || /SwiftShader|Software|llvmpipe|Mesa|ANGLE.*Basic/i.test(glRenderer);

      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.24;
      renderer.setClearColor(0x000000, 0);
    } catch {
      renderer = null;
    }
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;

    this.scene = new THREE.Scene();

    // Environment reflections for realistic steel, chrome, brass & polymer surfaces
    if (this.renderer) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const roomEnv = new RoomEnvironment();
        pmremTarget = pmrem.fromScene(roomEnv, 0.04);
        this.scene.environment = pmremTarget.texture;
        roomEnv.dispose();
        pmrem.dispose();
      } catch {
        pmremTarget = null;
      }
    }
    this.pmremTarget = pmremTarget;

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    this.camera.position.set(0, 0.05, 8.9);
    this.camera.lookAt(0, 0, 0);

    // 3-point warm/cool studio showcase lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.15);
    const warmKey = new THREE.DirectionalLight(0xffe9cc, 1.95);
    warmKey.position.set(4.5, 5.5, 6.2);
    const coolRim = new THREE.DirectionalLight(0x4fd1ff, 1.45);
    coolRim.position.set(-5.2, -2.5, 4.0);
    this.heroLight = new THREE.PointLight(0xffca3a, 2.6, 5.5, 1.6);
    this.heroLight.position.set(0, 0.7, 2.2);
    this.scene.add(hemi, warmKey, coolRim, this.heroLight);

    this.scene.add(this.wheelRig);

    // Outer technical ring & rotating active-sector arc
    const outerGeo = new THREE.RingGeometry(3.26, 3.31, 96);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    this.outerReticle = new THREE.Mesh(outerGeo, outerMat);
    this.outerReticle.position.z = -0.08;
    this.disposables.push(outerGeo, outerMat);
    this.wheelRig.add(this.outerReticle);

    const step = (Math.PI * 2) / WEAPON_WHEEL_SLOTS.length;
    const halfArc = step * 0.46;

    const selGeo = new THREE.RingGeometry(1.32, 3.2, 32, 1, Math.PI * 0.5 - halfArc, halfArc * 2);
    const selMat = new THREE.MeshBasicMaterial({
      color: 0xffca3a,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.selectorArc = new THREE.Mesh(selGeo, selMat);
    this.selectorArc.position.z = -0.04;
    this.disposables.push(selGeo, selMat);
    this.wheelRig.add(this.selectorArc);

    // Build 9 radial 3D sectors + weapon models
    WEAPON_WHEEL_SLOTS.forEach((spec, idx) => {
      const midAngle = idx * step; // 0 = top, clockwise
      // Three.js RingGeometry theta=0 is +X (right) and increases CCW.
      // Convert clockwise-from-top angle -> Three.js theta:
      const thetaCenter = Math.PI * 0.5 - midAngle;
      const thetaStart = thetaCenter - halfArc;
      const thetaLen = halfArc * 2;

      const wedgeGeo = new THREE.RingGeometry(1.38, 3.16, 20, 1, thetaStart, thetaLen);
      const wedgeMat = new THREE.MeshStandardMaterial({
        color: 0x101726,
        emissive: spec.accentHex,
        emissiveIntensity: 0.06,
        roughness: 0.48,
        metalness: 0.42,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      const wedgeMesh = new THREE.Mesh(wedgeGeo, wedgeMat);
      wedgeMesh.position.z = -0.05;
      this.disposables.push(wedgeGeo, wedgeMat);
      this.wheelRig.add(wedgeMesh);

      const rimGeo = new THREE.RingGeometry(3.12, 3.19, 20, 1, thetaStart, thetaLen);
      const rimMat = new THREE.MeshBasicMaterial({
        color: spec.accentHex,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      });
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.position.z = -0.02;
      this.disposables.push(rimGeo, rimMat);
      this.wheelRig.add(rimMesh);

      // Invisible generous raycast hitbox per wedge
      const hitGeo = new THREE.RingGeometry(1.18, 3.42, 16, 1, thetaStart - 0.04, thetaLen + 0.08);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData.weaponId = spec.id;
      this.disposables.push(hitGeo, hitMat);
      this.wheelRig.add(hitMesh);
      this.hitTargets.push(hitMesh);

      // Radial weapon showcase position
      const rPos = 2.28;
      const px = Math.sin(midAngle) * rPos;
      const py = Math.cos(midAngle) * rPos;
      const basePos = new THREE.Vector3(px, py, 0.28);

      const pedGeo = new THREE.RingGeometry(0.42, 0.47, 28);
      const pedMat = new THREE.MeshBasicMaterial({
        color: spec.accentHex,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
      });
      const pedestalRing = new THREE.Mesh(pedGeo, pedMat);
      pedestalRing.position.set(px, py, 0.04);
      this.disposables.push(pedGeo, pedMat);
      this.wheelRig.add(pedestalRing);

      const modelPivot = createNormalizedWeaponPivot(spec.id, 0.92);
      modelPivot.position.copy(basePos);
      modelPivot.rotation.set(0.16, -0.32, 0);
      this.wheelRig.add(modelPivot);

      this.sectors.push({
        spec,
        index: idx,
        originalMidAngle: midAngle,
        midAngle,
        basePos,
        wedgeMesh,
        rimMesh,
        hitMesh,
        pedestalRing,
        modelPivot,
        modelSpin: idx * 0.45,
        hoverAmount: 0,
        allowed: true,
      });

      // Center enlarged 3D inspection model
      const heroModel = createNormalizedWeaponPivot(spec.id, 1.85);
      heroModel.visible = false;
      this.heroModels[spec.id] = heroModel;
      this.heroGroup.add(heroModel);
    });

    // Center holographic pedestal disc
    const heroGlowGeo = new THREE.CircleGeometry(1.16, 48);
    const heroGlowMat = new THREE.MeshBasicMaterial({
      color: 0x0b1220,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    this.heroGlowDisc = new THREE.Mesh(heroGlowGeo, heroGlowMat);
    this.heroGlowDisc.position.z = -0.06;
    this.disposables.push(heroGlowGeo, heroGlowMat);
    this.wheelRig.add(this.heroGlowDisc);

    const heroBaseGeo = new THREE.RingGeometry(1.14, 1.22, 64);
    const heroBaseMat = new THREE.MeshBasicMaterial({
      color: 0xffca3a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.heroBaseDisc = new THREE.Mesh(heroBaseGeo, heroBaseMat);
    this.heroBaseDisc.position.z = 0.0;
    this.disposables.push(heroBaseGeo, heroBaseMat);
    this.wheelRig.add(this.heroBaseDisc);

    this.heroGroup.position.set(0, 0.02, 0.72);
    this.wheelRig.add(this.heroGroup);

    this.bindEvents();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(container);
    }
    this.resize();
  }

  private bindEvents() {
    const updateNdc = (clientX: number, clientY: number) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      return true;
    };

    const resolveSectorFromPointer = (
      clientX: number,
      clientY: number,
      allowWideFlick = false,
    ): WeaponId | 'center' | 'outside' => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return 'outside';
      updateNdc(clientX, clientY);

      // Distance from canvas center in normalized pixel radius
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const minSide = Math.min(rect.width, rect.height);
      const dist = Math.hypot(clientX - cx, clientY - cy);

      if (dist < minSide * 0.165) return 'center';
      if (dist > minSide * (allowWideFlick ? 0.72 : 0.495)) return 'outside';

      if (dist <= minSide * 0.495) {
        this.raycaster.setFromCamera(this.pointerNdc, this.camera);
        const hits = this.raycaster.intersectObjects(this.hitTargets, false);
        for (let hi = 0; hi < hits.length; hi++) {
          const obj = hits[hi].object;
          if (!obj.visible) continue;
          const wid = obj.userData.weaponId as WeaponId | undefined;
          if (wid && this.enabledSet.has(wid)) return wid;
        }
      }

      // Polar fallback so flicking toward any active sector feels instantaneous (GTA-style radial select)
      const angle = Math.atan2(clientX - cx, -(clientY - cy)); // 0=top, clockwise
      const norm = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      let bestId: WeaponId = this.sectors[0].spec.id;
      let bestDiff = Infinity;
      for (let si = 0; si < this.sectors.length; si++) {
        const sec = this.sectors[si];
        if (!this.enabledSet.has(sec.spec.id)) continue;
        const diff = Math.abs(wrapWheelAngle(norm - sec.midAngle));
        if (diff < bestDiff) {
          bestDiff = diff;
          bestId = sec.spec.id;
        }
      }
      return bestId;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.visible) return;
      e.stopPropagation();
      const target = resolveSectorFromPointer(e.clientX, e.clientY);
      if (target === 'center') {
        this.draggingHero = true;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.canvas.style.cursor = 'grabbing';
        this.canvas.setPointerCapture?.(e.pointerId);
      } else if (target === 'outside') {
        this.callbacks.onCloseOutside();
      } else {
        this.setHovered(target, true);
        this.callbacks.onSelect(target);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.visible) return;
      this.pointerHovering = true;
      updateNdc(e.clientX, e.clientY);

      if (this.draggingHero) {
        const dx = e.clientX - this.dragStartX;
        const dy = e.clientY - this.dragStartY;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.targetHeroYaw += dx * 0.014;
        this.targetHeroPitch = THREE.MathUtils.clamp(this.targetHeroPitch + dy * 0.01, -0.75, 0.75);
        return;
      }

      const now = performance.now();
      if (now - this.lastHitRayMs < 18) return;
      this.lastHitRayMs = now;

      const target = resolveSectorFromPointer(e.clientX, e.clientY, true);
      if (target === 'center') {
        this.canvas.style.cursor = 'grab';
      } else if (target === 'outside') {
        this.canvas.style.cursor = 'default';
      } else {
        this.canvas.style.cursor = 'pointer';
        this.setHovered(target, true);
      }
    });

    const endDrag = (e: PointerEvent) => {
      if (this.draggingHero) {
        this.draggingHero = false;
        this.canvas.style.cursor = 'grab';
        this.canvas.releasePointerCapture?.(e.pointerId);
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('pointerleave', () => {
      this.pointerHovering = false;
      this.draggingHero = false;
    });
  }

  public resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(320, parent.clientWidth || 540);
    const h = Math.max(320, parent.clientHeight || 540);
    this.renderer?.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  public setState(hovered: WeaponId, active: WeaponId, inCar: boolean) {
    const changedHover = this.hoveredId !== hovered;
    this.hoveredId = hovered;
    this.activeId = active;
    this.inCar = inCar;

    for (const sec of this.sectors) {
      sec.allowed = !inCar || !!WEAPON_PRESETS[sec.spec.id].driveBy;
      const hm = this.heroModels[sec.spec.id];
      if (hm) hm.visible = sec.spec.id === hovered;
    }

    if (changedHover) {
      // Reset hero angle gently for crisp silhouette inspection
      this.targetHeroYaw = -0.35;
      this.targetHeroPitch = 0.14;
    }
  }

  public setCustomConfig(order: WeaponId[], enabled: Set<WeaponId>, accentHex: number | null) {
    this.customAccentHex = accentHex;
    this.enabledSet = new Set(enabled);
    const activeOrder = order.filter((id) => enabled.has(id));
    const step = activeOrder.length > 0 ? (Math.PI * 2) / activeOrder.length : (Math.PI * 2) / this.sectors.length;
    for (const sec of this.sectors) {
      const idx = activeOrder.indexOf(sec.spec.id);
      const isVis = idx >= 0;
      sec.wedgeMesh.visible = isVis;
      sec.rimMesh.visible = isVis;
      sec.hitMesh.visible = isVis;
      sec.pedestalRing.visible = isVis;
      sec.modelPivot.visible = isVis;
      if (isVis) {
        const midAngle = idx * step;
        sec.midAngle = midAngle;
        const rotDelta = -(midAngle - sec.originalMidAngle);
        sec.wedgeMesh.rotation.z = rotDelta;
        sec.rimMesh.rotation.z = rotDelta;
        sec.hitMesh.rotation.z = rotDelta;
        const rPos = 2.28;
        const px = Math.sin(midAngle) * rPos;
        const py = Math.cos(midAngle) * rPos;
        sec.basePos.set(px, py, 0.28);
        sec.pedestalRing.position.set(px, py, 0.04);
      }
    }
  }

  private setHovered(id: WeaponId, emit: boolean) {
    if (this.hoveredId === id) return;
    this.hoveredId = id;
    for (const sec of this.sectors) {
      const hm = this.heroModels[sec.spec.id];
      if (hm) hm.visible = sec.spec.id === id;
    }
    this.targetHeroYaw = -0.35;
    this.targetHeroPitch = 0.14;
    if (emit) this.callbacks.onHover(id);
  }

  public setVisible(show: boolean) {
    if (this.visible === show) return;
    this.visible = show;
    if (show) {
      this.resize();
      this.lastTimeMs = performance.now();
      this.loop();
    } else if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      this.draggingHero = false;
    }
  }

  private loop = () => {
    if (!this.visible) return;
    this.rafId = requestAnimationFrame(this.loop);

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimeMs) / 1000));
    this.lastTimeMs = now;

    // Subtle parallax tilt of the whole 3D wheel based on mouse position
    const targetTiltX = this.pointerHovering ? -this.pointerNdc.y * 0.14 : 0;
    const targetTiltY = this.pointerHovering ? this.pointerNdc.x * 0.16 : 0;
    this.wheelRig.rotation.x = THREE.MathUtils.damp(this.wheelRig.rotation.x, targetTiltX, 8, dt);
    this.wheelRig.rotation.y = THREE.MathUtils.damp(this.wheelRig.rotation.y, targetTiltY, 8, dt);

    // Smoothly rotate selector wedge arc around to the hovered sector
    const hovSec = this.sectors.find((s) => s.spec.id === this.hoveredId) ?? this.sectors[0];
    const targetZ = -hovSec.midAngle;
    const deltaAngle = wrapWheelAngle(targetZ - this.selectorAngle);
    this.selectorAngle += deltaAngle * (1 - Math.exp(-16 * dt));
    this.selectorArc.rotation.z = this.selectorAngle;

    this.scratchColor.setHex(hovSec.allowed ? (this.customAccentHex ?? hovSec.spec.accentHex) : 0x64748b);
    this.selectorArc.material.color.lerp(this.scratchColor, 1 - Math.exp(-14 * dt));
    this.heroBaseDisc.material.color.lerp(this.scratchColor, 1 - Math.exp(-14 * dt));
    this.heroLight.color.lerp(this.scratchColor, 1 - Math.exp(-14 * dt));
    this.outerReticle.rotation.z += dt * 0.12;

    // Update each 3D radial slot model & wedge glow
    for (const sec of this.sectors) {
      const isHov = sec.spec.id === this.hoveredId;
      const isAct = sec.spec.id === this.activeId;
      const targetHover = isHov ? 1 : isAct ? 0.38 : 0;
      sec.hoverAmount = THREE.MathUtils.damp(sec.hoverAmount, targetHover, 14, dt);

      const popZ = sec.basePos.z + sec.hoverAmount * (sec.allowed ? 0.38 : 0.14);
      const scale = 1 + sec.hoverAmount * (sec.allowed ? 0.24 : 0.08);
      sec.modelPivot.position.set(sec.basePos.x, sec.basePos.y, popZ);
      sec.modelPivot.scale.setScalar(scale);

      sec.modelSpin += dt * (isHov ? 1.55 : 0.42);
      sec.modelPivot.rotation.y = Math.sin(sec.modelSpin) * (isHov ? 0.55 : 0.24) - 0.24;
      sec.modelPivot.rotation.x = 0.16 + Math.cos(sec.modelSpin * 0.7) * 0.08;

      const wedgeMat = sec.wedgeMesh.material;
      wedgeMat.opacity = sec.allowed ? 0.62 + sec.hoverAmount * 0.28 : 0.28;
      wedgeMat.emissiveIntensity = sec.allowed ? (isHov ? 0.42 : isAct ? 0.2 : 0.05) : 0.02;
      sec.wedgeMesh.position.z = -0.05 + sec.hoverAmount * 0.06;

      sec.rimMesh.material.opacity = sec.allowed ? (isHov ? 0.96 : isAct ? 0.64 : 0.26) : 0.12;
      sec.pedestalRing.material.opacity = sec.allowed ? (isHov ? 0.72 : 0.22) : 0.08;
      sec.pedestalRing.scale.setScalar(1 + sec.hoverAmount * 0.16);
    }

    // Center hero inspection model rotation (idle showcase spin or pointer-dragged orbit)
    if (!this.draggingHero) {
      this.targetHeroYaw += dt * 0.75;
    }
    this.heroYaw = THREE.MathUtils.damp(this.heroYaw, this.targetHeroYaw, 10, dt);
    this.heroPitch = THREE.MathUtils.damp(this.heroPitch, this.targetHeroPitch, 10, dt);
    this.heroGroup.rotation.y = this.heroYaw;
    this.heroGroup.rotation.x = this.heroPitch;
    this.heroGroup.position.y = 0.04 + Math.sin(now * 0.0028) * 0.04;

    this.renderer?.render(this.scene, this.camera);
  };

  public dispose() {
    this.setVisible(false);
    this.resizeObserver?.disconnect();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else if (obj.material) {
          obj.material.dispose();
        }
      }
    });
    for (const d of this.disposables) d.dispose();
    this.pmremTarget?.dispose();
    this.renderer?.dispose();
    this.canvas.remove();
  }
}
