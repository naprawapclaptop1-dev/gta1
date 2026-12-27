import * as THREE from 'three';

export interface CockpitTelemetry {
  speedKmh: number;
  rpmNorm: number; // 0..1
  gear: number; // -1, 0, 1..6
  nitro: number; // 0..100
  health: number; // 0..100
  steerAngle: number; // radians
  radioStation: string;
  radioTrack: string;
  sirenOn: boolean;
  carYaw: number;
  carPos: THREE.Vector3;
}

/**
 * Dynamic First-Person Dashboard Camera rig with:
 *  - Curved matte-carbon dashboard cowl & A-pillar windshield frame
 *  - Animated 3-spoke sport steering wheel with red 12-o'clock centering band
 *  - Live high-contrast CanvasTexture speedometer, tachometer, gear, nitro & health cluster
 *  - Live center infotainment screen displaying radio station & track
 *  - Live WebGLRenderTarget overhead rearview mirror showing real chasing cops & city behind you
 */
export class CockpitDashboardController {
  public readonly group = new THREE.Group();
  private wheelPivot = new THREE.Group();
  private dashCanvas: HTMLCanvasElement;
  private dashCtx: CanvasRenderingContext2D;
  private dashTex: THREE.CanvasTexture;
  private infoCanvas: HTMLCanvasElement;
  private infoCtx: CanvasRenderingContext2D;
  private infoTex: THREE.CanvasTexture;

  private mirrorTarget: THREE.WebGLRenderTarget | null = null;
  private mirrorCam = new THREE.PerspectiveCamera(62, 2.5, 0.5, 650);
  private mirrorMat: THREE.MeshBasicMaterial;
  private isSoftwareGl: boolean;
  private frameSkip = 0;

  constructor(isSoftwareGl: boolean) {
    this.isSoftwareGl = isSoftwareGl;
    this.group.visible = false;

    // Live gauge cluster canvas texture
    this.dashCanvas = document.createElement('canvas');
    this.dashCanvas.width = 512;
    this.dashCanvas.height = 192;
    this.dashCtx = this.dashCanvas.getContext('2d')!;
    this.dashTex = new THREE.CanvasTexture(this.dashCanvas);
    this.dashTex.colorSpace = THREE.SRGBColorSpace;

    // Center infotainment display texture
    this.infoCanvas = document.createElement('canvas');
    this.infoCanvas.width = 256;
    this.infoCanvas.height = 144;
    this.infoCtx = this.infoCanvas.getContext('2d')!;
    this.infoTex = new THREE.CanvasTexture(this.infoCanvas);
    this.infoTex.colorSpace = THREE.SRGBColorSpace;

    // Live rearview mirror render target (gracefully tinted sky fallback on software WebGL)
    if (!this.isSoftwareGl) {
      this.mirrorTarget = new THREE.WebGLRenderTarget(256, 128, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });
      this.mirrorMat = new THREE.MeshBasicMaterial({
        map: this.mirrorTarget.texture,
      });
    } else {
      this.mirrorMat = new THREE.MeshBasicMaterial({ color: 0x3b5878 });
    }

    this.buildCockpit();
  }

  private buildCockpit() {
    const dashMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.72, metalness: 0.18 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.34, metalness: 0.65 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.86, metalness: 0.08 });
    const redStripeMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });

    // Local coordinates relative to driver eye camera looking along -Z
    // Lower dashboard cowl stretching across the bottom of the windshield
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 0.58), dashMat);
    cowl.position.set(0.28, -0.5, -0.78);
    this.group.add(cowl);

    // Raised instrument binnacle hood over the gauges
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.36), dashMat);
    hood.position.set(0, -0.22, -0.72);
    this.group.add(hood);

    // Brushed aluminum horizontal accent trim strip
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.028, 0.04), trimMat);
    trim.position.set(0.28, -0.35, -0.51);
    this.group.add(trim);

    // Live speedometer & tachometer screen recessed beneath binnacle hood
    const gaugeScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.21),
      new THREE.MeshBasicMaterial({ map: this.dashTex }),
    );
    gaugeScreen.position.set(0, -0.345, -0.62);
    gaugeScreen.rotation.x = -0.18;
    this.group.add(gaugeScreen);

    // Center infotainment display to the right of the driver
    const infoBezel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.04), trimMat);
    infoBezel.position.set(0.58, -0.34, -0.68);
    infoBezel.rotation.y = -0.22;
    this.group.add(infoBezel);
    const infoScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.18),
      new THREE.MeshBasicMaterial({ map: this.infoTex }),
    );
    infoScreen.position.set(0.576, -0.34, -0.656);
    infoScreen.rotation.y = -0.22;
    this.group.add(infoScreen);

    // Sculpted animated 3-spoke sport steering wheel
    this.wheelPivot.position.set(0, -0.34, -0.44);
    this.wheelPivot.rotation.x = -0.3;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.022, 12, 32), leatherMat);
    this.wheelPivot.add(rim);

    // Iconic red 12-o'clock motorsport centering stripe
    const topMark = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.024, 8, 10, 0.28), redStripeMat);
    topMark.rotation.z = Math.PI / 2 - 0.14;
    this.wheelPivot.add(topMark);

    // Central airbag hub + brushed aluminum spokes
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.045, 16).rotateX(Math.PI / 2), leatherMat);
    this.wheelPivot.add(hub);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.02, 12), redStripeMat);
    badge.position.z = 0.024;
    this.wheelPivot.add(badge);
    for (const ang of [0, -Math.PI * 0.72, Math.PI * 0.72]) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.018), trimMat);
      spoke.position.set(Math.sin(ang) * 0.09, -Math.cos(ang) * 0.09, -0.004);
      spoke.rotation.z = ang;
      this.wheelPivot.add(spoke);
    }
    this.group.add(this.wheelPivot);

    // Left & right A-pillars framing the windshield
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 1.05, 0.095), dashMat);
    leftPillar.position.set(-0.76, 0.08, -0.7);
    leftPillar.rotation.z = -0.34;
    leftPillar.rotation.x = 0.36;
    this.group.add(leftPillar);

    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 1.05, 0.095), dashMat);
    rightPillar.position.set(1.22, 0.08, -0.7);
    rightPillar.rotation.z = 0.34;
    rightPillar.rotation.x = 0.36;
    this.group.add(rightPillar);

    // Roof header strip
    const header = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.25), dashMat);
    header.position.set(0.24, 0.56, -0.52);
    this.group.add(header);

    // Overhead Rearview Mirror housing + live rear-camera display plane (mirrored X so left stays left!)
    const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6), trimMat);
    mirrorStem.position.set(0.32, 0.44, -0.55);
    this.group.add(mirrorStem);

    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.165, 0.04), dashMat);
    mirrorHousing.position.set(0.32, 0.36, -0.55);
    mirrorHousing.rotation.y = -0.14;
    this.group.add(mirrorHousing);

    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.135), this.mirrorMat);
    mirrorGlass.position.set(0.317, 0.36, -0.528);
    mirrorGlass.rotation.y = -0.14;
    mirrorGlass.scale.x = -1; // Authentic horizontal mirror reflection
    this.group.add(mirrorGlass);
  }

  private drawGauges(t: CockpitTelemetry) {
    const ctx = this.dashCtx;
    ctx.clearRect(0, 0, 512, 192);
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, 512, 192);

    // Outer subtle cyan neon rim
    ctx.strokeStyle = 'rgba(38, 230, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 504, 184);

    // Helper for crisp analog dial arcs
    const drawDial = (cx: number, cy: number, r: number, val01: number, label: string, valText: string, redZone: boolean) => {
      const startA = Math.PI * 0.78;
      const sweep = Math.PI * 1.44;
      ctx.beginPath();
      ctx.arc(cx, cy, r, startA, startA + sweep);
      ctx.strokeStyle = '#223044';
      ctx.lineWidth = 10;
      ctx.stroke();

      if (redZone) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, startA + sweep * 0.78, startA + sweep);
        ctx.strokeStyle = '#ff384a';
        ctx.lineWidth = 10;
        ctx.stroke();
      }

      // Active glow arc
      ctx.beginPath();
      ctx.arc(cx, cy, r, startA, startA + sweep * THREE.MathUtils.clamp(val01, 0, 1));
      ctx.strokeStyle = redZone && val01 > 0.78 ? '#ff4d5a' : '#26e6ff';
      ctx.lineWidth = 10;
      ctx.stroke();

      // Needle
      const nAng = startA + sweep * THREE.MathUtils.clamp(val01, 0, 1);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(nAng) * (r - 12), cy + Math.sin(nAng) * (r - 12));
      ctx.strokeStyle = '#ff3b3b';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 26px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(valText, cx, cy + 16);

      ctx.fillStyle = '#7f98b8';
      ctx.font = '800 12px Arial, sans-serif';
      ctx.fillText(label, cx, cy + 40);
    };

    drawDial(108, 102, 70, t.speedKmh / 200, 'KM/H', `${Math.round(t.speedKmh)}`, false);
    drawDial(404, 102, 70, t.rpmNorm, 'RPM x1k', (t.rpmNorm * 8).toFixed(1), true);

    // Center digital gear & bars
    ctx.fillStyle = '#26e6ff';
    ctx.font = '900 54px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const gearText = t.gear === -1 ? 'R' : t.gear === 0 ? 'N' : `${t.gear}`;
    ctx.fillText(gearText, 256, 70);
    ctx.fillStyle = '#7f98b8';
    ctx.font = '800 12px Arial, sans-serif';
    ctx.fillText('BIEG', 256, 102);

    // Nitro bar
    ctx.fillStyle = '#1b2636';
    ctx.fillRect(202, 122, 108, 12);
    ctx.fillStyle = '#26e6ff';
    ctx.fillRect(202, 122, 108 * THREE.MathUtils.clamp(t.nitro / 100, 0, 1), 12);
    ctx.fillStyle = '#bceeff';
    ctx.font = '700 10px Arial, sans-serif';
    ctx.fillText('NITRO', 256, 144);

    // Vehicle health bar
    ctx.fillStyle = '#1b2636';
    ctx.fillRect(202, 154, 108, 10);
    ctx.fillStyle = t.health > 40 ? '#44e58a' : '#ff4d5a';
    ctx.fillRect(202, 154, 108 * THREE.MathUtils.clamp(t.health / 100, 0, 1), 10);

    // Siren warning LED
    if (t.sirenOn && Math.floor(performance.now() / 160) % 2 === 0) {
      ctx.fillStyle = '#ff384a';
      ctx.beginPath();
      ctx.arc(256, 26, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    this.dashTex.needsUpdate = true;

    // Infotainment screen
    const ic = this.infoCtx;
    ic.fillStyle = '#0c1522';
    ic.fillRect(0, 0, 256, 144);
    ic.strokeStyle = 'rgba(255, 207, 72, 0.5)';
    ic.lineWidth = 4;
    ic.strokeRect(4, 4, 248, 136);
    ic.fillStyle = '#ffcf48';
    ic.font = '900 18px Arial, sans-serif';
    ic.textAlign = 'center';
    ic.fillText(t.radioStation.slice(0, 18), 128, 42);
    ic.fillStyle = '#d8e4f5';
    ic.font = '700 13px Arial, sans-serif';
    ic.fillText(t.radioTrack.slice(0, 22), 128, 72);
    ic.fillStyle = '#3dff9e';
    ic.font = '800 16px Arial, sans-serif';
    ic.fillText(`LOS SANTOS GPS`, 128, 108);
    this.infoTex.needsUpdate = true;
  }

  public update(
    cam: THREE.Camera,
    renderer: THREE.WebGLRenderer | null,
    scene: THREE.Scene,
    active: boolean,
    telemetry: CockpitTelemetry | null,
  ) {
    this.group.visible = active && !!telemetry;
    if (!active || !telemetry) return;

    // Keep cockpit locked cleanly to the driver's eye camera transform
    this.group.position.copy(cam.position);
    this.group.quaternion.copy(cam.quaternion);

    // Responsive steering wheel animation (visual counter-clockwise turn matches left steering!)
    const targetRotZ = THREE.MathUtils.clamp(telemetry.steerAngle * 2.65, -2.1, 2.1);
    this.wheelPivot.rotation.z = THREE.MathUtils.damp(this.wheelPivot.rotation.z, targetRotZ, 12, 0.016);

    // Update live canvas textures at ~30Hz for crisp gauges & fast FPS
    this.frameSkip = (this.frameSkip + 1) % 2;
    if (this.frameSkip === 0) {
      this.drawGauges(telemetry);
    }

    // Render live rear-view mirror perspective from behind the car roof
    if (renderer && this.mirrorTarget) {
      const prevTarget = renderer.getRenderTarget();
      const prevVis = this.group.visible;
      this.group.visible = false;

      const fx = Math.sin(telemetry.carYaw);
      const fz = Math.cos(telemetry.carYaw);
      this.mirrorCam.position.set(
        telemetry.carPos.x - fx * 1.15,
        telemetry.carPos.y + 1.55,
        telemetry.carPos.z - fz * 1.15,
      );
      this.mirrorCam.lookAt(
        telemetry.carPos.x - fx * 28,
        telemetry.carPos.y + 1.35,
        telemetry.carPos.z - fz * 28,
      );
      this.mirrorCam.updateMatrixWorld();

      renderer.setRenderTarget(this.mirrorTarget);
      renderer.render(scene, this.mirrorCam);
      renderer.setRenderTarget(prevTarget);
      this.group.visible = prevVis;
    }
  }

  public dispose() {
    this.dashTex.dispose();
    this.infoTex.dispose();
    this.mirrorTarget?.dispose();
    this.mirrorMat.dispose();
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (mat && !Array.isArray(mat) && mat !== this.mirrorMat) {
        mat.dispose();
      }
    });
  }
}
