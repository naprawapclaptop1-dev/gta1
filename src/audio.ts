// Zero-dependency procedural Web Audio synthesizer for Grand Theft XR
import type { VehicleKind, WeaponId } from './types';

function makeEngineDriveCurve(amount = 24): Float32Array<ArrayBuffer> {
  const n = 512;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineOsc3: OscillatorNode | null = null;
  private lopeOsc: OscillatorNode | null = null;
  private lopeGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private exhaustFormant: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private intakeFilter: BiquadFilterNode | null = null;
  private intakeGain: GainNode | null = null;

  private turboOsc: OscillatorNode | null = null;
  private turboHarmOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;

  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechOsc: OscillatorNode | null = null;
  private screechOsc2: OscillatorNode | null = null;
  private screechToneFilter: BiquadFilterNode | null = null;
  private screechToneGain: GainNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenOsc2: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenFilter: BiquadFilterNode | null = null;
  private sirenPhase = 0;

  private tramMotorOsc: OscillatorNode | null = null;
  private tramMotorHarmOsc: OscillatorNode | null = null;
  private tramInvOsc: OscillatorNode | null = null;
  private tramHumFilter: BiquadFilterNode | null = null;
  private tramInvFilter: BiquadFilterNode | null = null;
  private tramGain: GainNode | null = null;
  private tramInvGain: GainNode | null = null;
  private tramSquealCooldown = 0;

  private rainGain: GainNode | null = null;
  private chopperThumpTimer = 0;
  private shiftSnapUntil = 0;
  private shiftCutUntil = 0;
  private decelBurbleTimer = 0;
  private prevThrottleClosed = true;

  private noiseBuffer: AudioBuffer | null = null;
  private initialized = false;
  public muted = false;

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -11;
      compressor.knee.value = 12;
      compressor.ratio.value = 4.2;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.9;
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      // Shared white noise buffer
      const bufSize = this.ctx.sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      // Multi-layer 4-oscillator + cam-lope + formant + intake-roar engine synthesizer
      const bassShelf = this.ctx.createBiquadFilter();
      bassShelf.type = 'lowshelf';
      bassShelf.frequency.value = 130;
      bassShelf.gain.value = 7.0;

      this.exhaustFormant = this.ctx.createBiquadFilter();
      this.exhaustFormant.type = 'peaking';
      this.exhaustFormant.frequency.value = 280;
      this.exhaustFormant.Q.value = 1.8;
      this.exhaustFormant.gain.value = 4.5;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 540;
      this.engineFilter.Q.value = 2.8;

      const engineDrive = this.ctx.createWaveShaper();
      engineDrive.curve = makeEngineDriveCurve(28);
      engineDrive.oversample = '2x';

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOscSub = this.ctx.createOscillator();
      this.engineOscSub.type = 'triangle';
      this.engineOscSub.frequency.value = 36;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 72;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'sawtooth';
      this.engineOsc2.frequency.value = 108;

      this.engineOsc3 = this.ctx.createOscillator();
      this.engineOsc3.type = 'sawtooth';
      this.engineOsc3.frequency.value = 144;

      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.98;
      const mainGain = this.ctx.createGain();
      mainGain.gain.value = 0.9;
      const harmGain = this.ctx.createGain();
      harmGain.gain.value = 0.74;
      const chorusGain = this.ctx.createGain();
      chorusGain.gain.value = 0.58;

      this.engineOscSub.connect(subGain);
      subGain.connect(engineDrive);
      this.engineOsc1.connect(mainGain);
      mainGain.connect(engineDrive);
      this.engineOsc2.connect(harmGain);
      harmGain.connect(engineDrive);
      this.engineOsc3.connect(chorusGain);
      chorusGain.connect(engineDrive);

      // Subtle idle cam / combustion pulse lope LFO modulating filter & growl at low RPM
      this.lopeOsc = this.ctx.createOscillator();
      this.lopeOsc.type = 'triangle';
      this.lopeOsc.frequency.value = 13.5;
      this.lopeGain = this.ctx.createGain();
      this.lopeGain.gain.value = 85;
      this.lopeOsc.connect(this.lopeGain);
      this.lopeGain.connect(this.engineFilter.frequency);
      this.lopeOsc.start();

      // Throttle-modulated intake / exhaust induction roar noise
      const intakeSrc = this.ctx.createBufferSource();
      intakeSrc.buffer = this.noiseBuffer;
      intakeSrc.loop = true;
      this.intakeFilter = this.ctx.createBiquadFilter();
      this.intakeFilter.type = 'bandpass';
      this.intakeFilter.frequency.value = 460;
      this.intakeFilter.Q.value = 1.65;
      this.intakeGain = this.ctx.createGain();
      this.intakeGain.gain.value = 0;
      intakeSrc.connect(this.intakeFilter);
      this.intakeFilter.connect(this.intakeGain);
      this.intakeGain.connect(engineDrive);
      intakeSrc.start();

      engineDrive.connect(bassShelf);
      bassShelf.connect(this.exhaustFormant);
      this.exhaustFormant.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOscSub.start();
      this.engineOsc1.start();
      this.engineOsc2.start();
      this.engineOsc3.start();

      // Dual-harmonic turbocharger spool whine
      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 1950;
      this.turboHarmOsc = this.ctx.createOscillator();
      this.turboHarmOsc.type = 'sine';
      this.turboHarmOsc.frequency.value = 2900;
      const turboHarmGain = this.ctx.createGain();
      turboHarmGain.gain.value = 0.42;
      const turboBp = this.ctx.createBiquadFilter();
      turboBp.type = 'bandpass';
      turboBp.frequency.value = 3000;
      turboBp.Q.value = 1.9;
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.value = 0;
      this.turboOsc.connect(turboBp);
      this.turboHarmOsc.connect(turboHarmGain);
      turboHarmGain.connect(turboBp);
      turboBp.connect(this.turboGain);
      this.turboGain.connect(this.masterGain);
      this.turboOsc.start();
      this.turboHarmOsc.start();

      // Dual-band tire screech loop (filtered asphalt scrub noise + detuned twin-oscillator rubber squeal)
      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = this.noiseBuffer;
      screechSrc.loop = true;
      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1650;
      this.screechFilter.Q.value = 6.2;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      screechSrc.start();

      this.screechOsc = this.ctx.createOscillator();
      this.screechOsc.type = 'sawtooth';
      this.screechOsc.frequency.value = 1040;
      this.screechOsc2 = this.ctx.createOscillator();
      this.screechOsc2.type = 'triangle';
      this.screechOsc2.frequency.value = 1425;
      this.screechToneFilter = this.ctx.createBiquadFilter();
      this.screechToneFilter.type = 'bandpass';
      this.screechToneFilter.frequency.value = 1350;
      this.screechToneFilter.Q.value = 3.6;
      this.screechToneGain = this.ctx.createGain();
      this.screechToneGain.gain.value = 0;
      this.screechOsc.connect(this.screechToneFilter);
      this.screechOsc2.connect(this.screechToneFilter);
      this.screechToneFilter.connect(this.screechToneGain);
      this.screechToneGain.connect(this.masterGain);
      this.screechOsc.start();
      this.screechOsc2.start();

      // Layered dual-oscillator GTA police siren (wail at distance + urgent yelp up close)
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'sawtooth';
      this.sirenOsc.frequency.value = 660;
      this.sirenOsc2 = this.ctx.createOscillator();
      this.sirenOsc2.type = 'triangle';
      this.sirenOsc2.frequency.value = 666;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenFilter = this.ctx.createBiquadFilter();
      this.sirenFilter.type = 'bandpass';
      this.sirenFilter.frequency.value = 1150;
      this.sirenFilter.Q.value = 1.65;
      this.sirenOsc.connect(this.sirenFilter);
      this.sirenOsc2.connect(this.sirenFilter);
      this.sirenFilter.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();
      this.sirenOsc2.start();

      // Electric Tram / Metro traction motor hum + VVVF chopper inverter whine
      this.tramHumFilter = this.ctx.createBiquadFilter();
      this.tramHumFilter.type = 'lowpass';
      this.tramHumFilter.frequency.value = 340;
      this.tramHumFilter.Q.value = 2.4;

      this.tramGain = this.ctx.createGain();
      this.tramGain.gain.value = 0;

      this.tramMotorOsc = this.ctx.createOscillator();
      this.tramMotorOsc.type = 'triangle';
      this.tramMotorOsc.frequency.value = 54;

      this.tramMotorHarmOsc = this.ctx.createOscillator();
      this.tramMotorHarmOsc.type = 'sawtooth';
      this.tramMotorHarmOsc.frequency.value = 108;
      const tramHarmMix = this.ctx.createGain();
      tramHarmMix.gain.value = 0.34;

      this.tramMotorOsc.connect(this.tramHumFilter);
      this.tramMotorHarmOsc.connect(tramHarmMix);
      tramHarmMix.connect(this.tramHumFilter);
      this.tramHumFilter.connect(this.tramGain);
      this.tramGain.connect(this.masterGain);

      this.tramInvOsc = this.ctx.createOscillator();
      this.tramInvOsc.type = 'sine';
      this.tramInvOsc.frequency.value = 240;
      this.tramInvFilter = this.ctx.createBiquadFilter();
      this.tramInvFilter.type = 'bandpass';
      this.tramInvFilter.frequency.value = 560;
      this.tramInvFilter.Q.value = 3.2;
      this.tramInvGain = this.ctx.createGain();
      this.tramInvGain.gain.value = 0;
      this.tramInvOsc.connect(this.tramInvFilter);
      this.tramInvFilter.connect(this.tramInvGain);
      this.tramInvGain.connect(this.masterGain);

      this.tramMotorOsc.start();
      this.tramMotorHarmOsc.start();
      this.tramInvOsc.start();

      // Rain ambience loop
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1150;
      rainFilter.Q.value = 0.55;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSrc.start();

      this.initialized = true;
    } catch {
      // Ignore audio policy errors
    }
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.9, this.ctx.currentTime, 0.04);
    }
  }

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public getMasterGain(): GainNode | null {
    return this.masterGain;
  }

  public getNoiseBuffer(): AudioBuffer | null {
    return this.noiseBuffer;
  }

  public setRainAmbience(intensity: number) {
    if (!this.rainGain || !this.ctx) return;
    const clamped = Math.max(0, Math.min(1, intensity));
    // Boost torrential storm bed slightly above 0.7 for heavy downpour feel
    const gain = clamped * 0.14 + Math.max(0, clamped - 0.65) * 0.18;
    this.rainGain.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.22);
  }

  public playThunder(proximity = 0.7) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const prox = Math.max(0.2, Math.min(1.0, proximity));
    // Speed-of-sound delay for realistic distant lightning vs instant close crack
    const delay = (1.0 - prox) * 0.95;
    const now = this.ctx.currentTime + delay;

    // 1. Sharp high-frequency electrical crack for close strikes
    if (prox > 0.52) {
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1450 + prox * 900, now);
      hp.frequency.exponentialRampToValueAtTime(240, now + 0.36);
      hp.Q.value = 0.9;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.001, now);
      cg.gain.linearRampToValueAtTime(0.28 * prox, now + 0.015);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      crack.connect(hp);
      hp.connect(cg);
      cg.connect(this.masterGain);
      crack.start(now, Math.random() * 0.5, 0.45);
    }

    // 2. Heavy rolling sub-bass thunder clap & atmospheric echo tail
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240 + prox * 260, now);
    filter.frequency.exponentialRampToValueAtTime(52, now + 3.2 + (1 - prox) * 1.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.32 + prox * 0.24, now + 0.06 + (1 - prox) * 0.14);
    g.gain.linearRampToValueAtTime(0.18 + prox * 0.1, now + 0.75);
    g.gain.linearRampToValueAtTime(0.24 * prox + 0.06, now + 1.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.4 + (1 - prox) * 1.2);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 4.7);
  }

  public playGearShift(isUpshift: boolean, isSports = true) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Immediate clutch-cut torque micro-dip & fast oscillator frequency snap for unmistakable pitch drop
    this.shiftSnapUntil = now + 0.13;
    this.shiftCutUntil = now + (isUpshift ? 0.062 : 0.032);
    if (this.engineGain && isUpshift) {
      this.engineGain.gain.cancelScheduledValues(now);
      this.engineGain.gain.setTargetAtTime(0.14, now, 0.012);
    }

    // Punchy twin-crackle exhaust pop on high-rev upshifts or sharp rev-match crackle on downshifts
    const cracks = isSports ? [0, 0.052] : [0];
    for (const off of cracks) {
      const t = now + off;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isUpshift ? (isSports ? 760 : 480) : 640, t);
      bp.Q.value = 1.45;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime((isSports ? 0.38 : 0.24) * (off > 0 ? 0.65 : 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(t, Math.random() * 0.6, 0.12);
    }

    // Mechanical sequential gearbox clunk
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(isUpshift ? 140 : 185, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    tg.gain.setValueAtTime(0.32, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    thump.connect(tg);
    tg.connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.1);
  }

  public playTurboBlowOff(boost = 1.0) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const scale = Math.max(0.45, Math.min(1.3, boost));

    // Crisp metallic BOV release whistle transient
    const whistle = this.ctx.createOscillator();
    const wg = this.ctx.createGain();
    whistle.type = 'triangle';
    whistle.frequency.setValueAtTime(3400 + scale * 850, now);
    whistle.frequency.exponentialRampToValueAtTime(1450, now + 0.14);
    wg.gain.setValueAtTime(0.09 * scale, now);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    whistle.connect(wg);
    wg.connect(this.masterGain);
    whistle.start(now);
    whistle.stop(now + 0.16);

    // 4-pulse compressor surge wastegate flutter ("stututu") scaled by boost pressure
    const pulses = scale > 0.8 ? 4 : 3;
    const spacing = 0.048 + (1.25 - scale) * 0.01;
    for (let i = 0; i < pulses; i++) {
      const t = now + i * spacing;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(3900 - i * 520, t);
      hp.frequency.exponentialRampToValueAtTime(1550, t + 0.068);
      hp.Q.value = 5.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28 * scale * Math.pow(0.68, i), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.072);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(t, Math.random() * 0.5, 0.08);
    }
  }

  private playDecelBurble(intensity = 0.7) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340 + Math.random() * 260, now);
    bp.Q.value = 1.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 0.8, 0.08);
  }

  public updateContinuous(
    dt: number,
    inVehicle: boolean,
    speedAbs: number,
    nitroActive: boolean,
    driftAmount: number,
    sirenProximity: number, // 0..1
    rpmNorm = 0.2,
    throttleLoad = 0,
    vehicleKind: VehicleKind = 'sports',
    turboBoost = 0,
    rainIntensity = 0,
  ) {
    if (!this.ctx || !this.initialized) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime;

    if (
      this.engineOscSub &&
      this.engineOsc1 &&
      this.engineOsc2 &&
      this.engineOsc3 &&
      this.engineGain &&
      this.engineFilter &&
      this.intakeFilter &&
      this.intakeGain
    ) {
      const isSports = vehicleKind === 'sports';
      const isMuscle = vehicleKind === 'muscle';
      const isMoto = vehicleKind === 'motorcycle';
      const isScooter = vehicleKind === 'scooter';
      const isEscooter = vehicleKind === 'escooter';
      const rpm = Math.max(0.14, Math.min(1.08, rpmNorm));
      const baseHz = isEscooter
        ? 145 + rpm * 290
        : isMoto
          ? 92 + rpm * 330 + (nitroActive ? 46 : 0)
          : isScooter
            ? 68 + rpm * 140
            : isSports
              ? 58 + rpm * 224 + (nitroActive ? 34 : 0)
              : isMuscle
                ? 44 + rpm * 158 + (nitroActive ? 24 : 0)
                : 48 + rpm * 154 + (nitroActive ? 24 : 0);
      const harmRatio = isEscooter ? 1.5 : isMoto ? 1.995 : isScooter ? 1.26 : isSports ? 1.502 : isMuscle ? 1.335 : 1.99;

      const inShiftCut = now < this.shiftCutUntil;
      const inShiftSnap = now < this.shiftSnapUntil;
      const freqTc = inShiftSnap ? 0.012 : 0.032;

      const rawNormalGain = isEscooter
        ? 0.06 + rpm * 0.07 + throttleLoad * 0.04
        : isScooter
          ? 0.14 + rpm * 0.13 + throttleLoad * 0.07
          : isMoto
            ? 0.20 + rpm * 0.22 + throttleLoad * 0.11 + (nitroActive ? 0.07 : 0)
            : 0.22 + rpm * 0.22 + throttleLoad * 0.12 + (nitroActive ? 0.08 : 0);
      const normalGain = inVehicle ? Math.min(0.6, rawNormalGain) : 0;
      const targetGain = inShiftCut ? normalGain * 0.35 : normalGain;
      const cutoff = isEscooter
        ? 620 + rpm * 1400 + throttleLoad * 320
        : isMoto
          ? 640 + rpm * 3600 + throttleLoad * 820 + (nitroActive ? 1050 : 0)
          : isScooter
            ? 420 + rpm * 1500 + throttleLoad * 420
            : (isSports ? 520 : 400) +
              rpm * (isSports ? 3200 : 2150) +
              throttleLoad * 740 +
              (nitroActive ? 960 : 0);

      this.engineGain.gain.setTargetAtTime(targetGain, now, inShiftCut ? 0.01 : 0.032);
      this.engineOscSub.frequency.setTargetAtTime(baseHz * 0.5, now, freqTc);
      this.engineOsc1.frequency.setTargetAtTime(baseHz, now, freqTc);
      this.engineOsc2.frequency.setTargetAtTime(baseHz * harmRatio, now, freqTc);
      this.engineOsc3.frequency.setTargetAtTime(baseHz * (isSports || isMoto ? 2.006 : 1.009), now, freqTc);
      this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.038);

      if (this.exhaustFormant) {
        this.exhaustFormant.frequency.setTargetAtTime(
          isEscooter ? 520 + rpm * 680 : 190 + rpm * (isSports || isMoto ? 420 : 280),
          now,
          0.045,
        );
      }
      if (this.lopeOsc && this.lopeGain) {
        const lopeAmt =
          inVehicle && !isEscooter && rpm < 0.42
            ? (1 - rpm / 0.42) * (isMuscle ? 140 : isScooter ? 110 : 88)
            : 0;
        this.lopeOsc.frequency.setTargetAtTime((isMuscle ? 10.5 : isScooter ? 18.0 : 14.5) + rpm * 12, now, 0.05);
        this.lopeGain.gain.setTargetAtTime(lopeAmt, now, 0.05);
      }

      this.intakeFilter.frequency.setTargetAtTime(
        isEscooter ? 800 + rpm * 1600 : 420 + rpm * 1880 + throttleLoad * 540,
        now,
        0.04,
      );
      this.intakeGain.gain.setTargetAtTime(
        inVehicle
          ? isEscooter
            ? 0.02 + throttleLoad * 0.04
            : 0.12 + throttleLoad * 0.35 + rpm * 0.18 + (nitroActive ? 0.16 : 0)
          : 0,
        now,
        0.04,
      );

      // Overrun deceleration exhaust crackle / burble when lifting off at high RPM on performance vehicles
      const throttleClosed = throttleLoad <= 0.08;
      if (inVehicle && (isSports || isMuscle) && throttleClosed && rpm > 0.46) {
        if (!this.prevThrottleClosed) {
          this.decelBurbleTimer = 0.04;
        }
        this.decelBurbleTimer -= dt;
        if (this.decelBurbleTimer <= 0) {
          this.playDecelBurble(Math.min(1.1, (rpm - 0.42) * 1.6));
          this.decelBurbleTimer = 0.09 + Math.random() * 0.14;
        }
      } else {
        this.decelBurbleTimer = 0.06;
      }
      this.prevThrottleClosed = throttleClosed;
    }

    if (this.turboOsc && this.turboHarmOsc && this.turboGain) {
      const boost = inVehicle ? Math.max(0, Math.min(1.3, turboBoost)) : 0;
      const whistleFreq = 1800 + rpmNorm * 2350 + boost * 940;
      this.turboOsc.frequency.setTargetAtTime(whistleFreq, now, 0.04);
      this.turboHarmOsc.frequency.setTargetAtTime(whistleFreq * 1.48, now, 0.04);
      this.turboGain.gain.setTargetAtTime(boost > 0.09 ? Math.min(0.14, boost * 0.105) : 0, now, 0.045);
    }

    if (
      this.screechGain &&
      this.screechFilter &&
      this.screechOsc &&
      this.screechOsc2 &&
      this.screechToneFilter &&
      this.screechToneGain
    ) {
      const slip = Math.max(0, Math.min(1, driftAmount));
      const wet = Math.max(0, Math.min(1, rainIntensity));
      const noiseTarget = inVehicle ? slip * (0.28 + wet * 0.08) : 0;
      this.screechGain.gain.setTargetAtTime(noiseTarget, now, 0.035);

      const scrubFreq = (1520 - wet * 480) + Math.min(680, speedAbs * 14) + slip * 220;
      this.screechFilter.frequency.setTargetAtTime(scrubFreq, now, 0.04);
      this.screechFilter.Q.setTargetAtTime(6.4 - wet * 3.8, now, 0.06);

      const squealBase = (920 - wet * 160) + slip * 290 + Math.min(210, speedAbs * 4.5);
      this.screechOsc.frequency.setTargetAtTime(squealBase, now, 0.04);
      this.screechOsc2.frequency.setTargetAtTime(squealBase * 1.37, now, 0.04);
      this.screechToneFilter.frequency.setTargetAtTime(squealBase * 1.24, now, 0.04);

      const toneGain = inVehicle && slip > 0.16 ? (slip - 0.16) * (0.105 * (1 - wet * 0.58)) : 0;
      this.screechToneGain.gain.setTargetAtTime(toneGain, now, 0.04);
    }

    if (this.sirenOsc && this.sirenOsc2 && this.sirenGain && this.sirenFilter) {
      const yelpMode = sirenProximity > 0.62;
      this.sirenPhase += dt * (yelpMode ? 4.4 : 1.38);
      const wail = yelpMode
        ? Math.sin(this.sirenPhase * Math.PI) * 0.55 + 0.45
        : 0.5 + 0.5 * Math.sin(this.sirenPhase * Math.PI);
      const doppler = 1 + (sirenProximity - 0.35) * 0.08;
      const baseF = yelpMode ? 760 + wail * 620 : 590 + wail * 540;
      const freq = baseF * doppler;
      this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.025);
      this.sirenOsc2.frequency.setTargetAtTime(freq * 1.012, now, 0.025);
      this.sirenFilter.frequency.setTargetAtTime(freq * 1.25, now, 0.03);
      const gainLevel = sirenProximity <= 0.01 ? 0 : Math.min(0.20, sirenProximity * sirenProximity * 0.22 + sirenProximity * 0.04);
      this.sirenGain.gain.setTargetAtTime(gainLevel, now, 0.07);
    }
  }

  public playCrash(intensity = 0.7) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520 + intensity * 600, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.24);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.55, 0.18 + intensity * 0.35), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.3);

    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(125, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    tGain.gain.setValueAtTime(Math.min(0.45, 0.18 + intensity * 0.22), now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    thud.connect(tGain);
    tGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.2);
  }

  public playPickup(kind: 'cash' | 'repair' | 'armor' | 'heist' | 'ammo') {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes =
      kind === 'heist'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'cash'
          ? [659.25, 987.77]
          : kind === 'ammo'
            ? [330, 493.88, 659.25]
            : [440, 587.33, 880];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playCarDoor() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playHorn() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (const freq of [392, 494]) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.value = 1200;
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.setValueAtTime(0.14, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  /**
   * Spatial multi-class civilian vehicle horn synthesis with stereo panning & realistic cadences:
   * - 'tap': quick polite reminder chirp (e.g. green light reminder)
   * - 'short': sharp warning honk (jaywalker / lane intrusion)
   * - 'double': classic impatient city BEEP-BEEP! (blocked lane)
   * - 'long': angry sustained blast (cut-off / collision / road rage)
   */
  public playTrafficHorn(
    kind: string,
    pattern: 'tap' | 'short' | 'double' | 'long' = 'short',
    distance = 12,
    pan = 0,
  ) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const atten = Math.max(0, Math.min(1, 1 - distance / 58));
    if (atten <= 0.04) return;
    const volScale = atten * atten * 0.92;
    const now = this.ctx.currentTime;

    // Distinct authentic dual-tone horn pitch per vehicle class
    let freqs: [number, number] = [392, 494]; // Sedan / taxi dual-tone
    let cutoff = 1280;
    let wave: OscillatorType = 'sawtooth';
    if (kind === 'bus' || kind === 'ambulance') {
      freqs = [194, 245]; // Deep airhorn
      cutoff = 780;
    } else if (kind === 'suv') {
      freqs = [330, 415]; // Low truck/SUV dual-tone
      cutoff = 1040;
    } else if (kind === 'sports' || kind === 'muscle') {
      freqs = [440, 554]; // Crisp European / muscle dual-tone
      cutoff = 1480;
    } else if (kind === 'motorcycle' || kind === 'scooter' || kind === 'escooter') {
      freqs = [635, 778]; // High-pitched compact beep-beep
      cutoff = 1850;
      wave = 'square';
    }
    // Tiny organic per-car detune (±2.5%) so nearby cars sound like distinct real vehicles
    const detuneMul = 0.975 + Math.random() * 0.05;

    const bursts: Array<{ off: number; dur: number; amp: number }> =
      pattern === 'tap'
        ? [{ off: 0, dur: 0.11, amp: 0.095 }]
        : pattern === 'double'
          ? [
              { off: 0, dur: 0.13, amp: 0.115 },
              { off: 0.21, dur: 0.16, amp: 0.125 },
            ]
          : pattern === 'long'
            ? [{ off: 0, dur: 0.52, amp: 0.135 }]
            : [{ off: 0, dur: 0.24, amp: 0.115 }];

    const panner = typeof this.ctx.createStereoPanner === 'function' ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-0.92, Math.min(0.92, pan)), now);
      panner.connect(this.masterGain);
    }
    const dest: AudioNode = panner ?? this.masterGain;

    for (const b of bursts) {
      const t = now + b.off;
      const peak = b.amp * volScale;
      for (const baseFreq of freqs) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(baseFreq * detuneMul, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cutoff * (0.65 + 0.35 * atten), t);
        gain.gain.setValueAtTime(0.0008, t);
        gain.gain.linearRampToValueAtTime(peak, t + 0.016);
        gain.gain.setValueAtTime(peak * 0.92, t + Math.max(0.03, b.dur - 0.035));
        gain.gain.exponentialRampToValueAtTime(0.0008, t + b.dur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + b.dur + 0.02);
      }
    }
  }

  public playWantedUp() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [330, 440, 523.25];
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playPoliceHorn() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Double-chirp LSPD airhorn burst
    for (const startOff of [0, 0.16]) {
      const t = now + startOff;
      for (const f of [185, 232]) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(920, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.095, t + 0.018);
        gain.gain.setValueAtTime(0.085, t + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.14);
      }
    }
  }

  public playTirePop() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    bp.Q.value = 1.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.28);
  }

  public playEndSting(kind: 'busted' | 'wasted') {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const chord = kind === 'busted' ? [220, 261.63, 311.13] : [146.83, 174.61, 207.65];
    chord.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(650, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 1.1);
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.92, now + 1.1);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.3);
    });
  }

  public playGunshot(kind: 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'rpg', suppressed = false) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    if (kind === 'rpg') {
      // 1. Heavy tube pop thump
      const thump = this.ctx.createOscillator();
      const tGain = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(160, now);
      thump.frequency.exponentialRampToValueAtTime(34, now + 0.24);
      tGain.gain.setValueAtTime(0.68, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      thump.connect(tGain);
      tGain.connect(this.masterGain);
      thump.start(now);
      thump.stop(now + 0.3);

      // 2. Sustained rocket booster whoosh & backblast hiss
      const whoosh = this.ctx.createBufferSource();
      whoosh.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(980, now);
      bp.frequency.exponentialRampToValueAtTime(260, now + 0.85);
      bp.Q.value = 0.7;
      const wGain = this.ctx.createGain();
      wGain.gain.setValueAtTime(0.001, now);
      wGain.gain.linearRampToValueAtTime(0.55, now + 0.05);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
      whoosh.connect(bp);
      bp.connect(wGain);
      wGain.connect(this.masterGain);
      whoosh.start(now, Math.random() * 0.2, 0.95);
      return;
    }

    // 1. Primary supersonic ballistic crack + propellant blast
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = suppressed ? 'lowpass' : 'bandpass';
    const baseFreq =
      kind === 'shotgun' ? 880 : kind === 'pistol' ? 1480 : kind === 'smg' ? 2150 : 1920;
    bp.frequency.setValueAtTime(suppressed ? baseFreq * 0.42 : baseFreq, now);
    bp.frequency.exponentialRampToValueAtTime(suppressed ? 240 : 420, now + (kind === 'shotgun' ? 0.24 : 0.14));
    bp.Q.value = suppressed ? 1.1 : kind === 'shotgun' ? 0.65 : 1.05;

    const cGain = this.ctx.createGain();
    const vol = suppressed
      ? 0.22
      : kind === 'shotgun'
        ? 0.62
        : kind === 'pistol'
          ? 0.44
          : kind === 'smg'
            ? 0.28
            : 0.36;
    const dur = suppressed
      ? 0.085
      : kind === 'shotgun'
        ? 0.26
        : kind === 'pistol'
          ? 0.15
          : kind === 'smg'
            ? 0.085
            : 0.11;
    cGain.gain.setValueAtTime(vol, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    crack.connect(bp);
    bp.connect(cGain);
    cGain.connect(this.masterGain);
    crack.start(now, Math.random() * 0.5, dur + 0.03);

    // 2. Chamber percussion chest thump
    const punch = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    punch.type = 'triangle';
    const startHz = kind === 'shotgun' ? 145 : kind === 'pistol' ? 225 : kind === 'smg' ? 240 : 185;
    punch.frequency.setValueAtTime(suppressed ? startHz * 0.72 : startHz, now);
    punch.frequency.exponentialRampToValueAtTime(kind === 'shotgun' ? 28 : 42, now + (kind === 'shotgun' ? 0.14 : 0.08));
    pGain.gain.setValueAtTime(suppressed ? 0.16 : kind === 'shotgun' ? 0.56 : 0.34, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'shotgun' ? 0.15 : 0.09));
    punch.connect(pGain);
    pGain.connect(this.masterGain);
    punch.start(now);
    punch.stop(now + 0.17);

    // 3. Crisp metallic bolt / slide snap
    const bolt = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    bolt.type = 'square';
    bolt.frequency.setValueAtTime(kind === 'smg' ? 2400 : 1850, now + 0.008);
    bolt.frequency.exponentialRampToValueAtTime(780, now + 0.042);
    bGain.gain.setValueAtTime(suppressed ? 0.08 : 0.055, now + 0.008);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    bolt.connect(bGain);
    bGain.connect(this.masterGain);
    bolt.start(now + 0.008);
    bolt.stop(now + 0.052);

    // 4. Urban skyscraper canyon echo reflection (unsuppressed shots)
    if (!suppressed) {
      const echo = this.ctx.createBufferSource();
      echo.buffer = this.noiseBuffer;
      const eFilter = this.ctx.createBiquadFilter();
      eFilter.type = 'lowpass';
      eFilter.frequency.setValueAtTime(kind === 'shotgun' ? 680 : 540, now + 0.09);
      eFilter.frequency.exponentialRampToValueAtTime(160, now + 0.38);
      const eGain = this.ctx.createGain();
      eGain.gain.setValueAtTime(0.001, now);
      eGain.gain.setValueAtTime(kind === 'shotgun' ? 0.19 : 0.095, now + 0.09);
      eGain.gain.exponentialRampToValueAtTime(0.001, now + 0.39);
      echo.connect(eFilter);
      eFilter.connect(eGain);
      eGain.connect(this.masterGain);
      echo.start(now + 0.085, Math.random() * 0.4, 0.32);
    }

    // 5. Distinct shotgun pump-action rack ("chk-chk") after firing
    if (kind === 'shotgun') {
      for (const [off, f] of [[0.22, 2400], [0.33, 2950]] as const) {
        const rack = this.ctx.createBufferSource();
        rack.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(f, now + off);
        hp.Q.value = 3.2;
        const rg = this.ctx.createGain();
        rg.gain.setValueAtTime(0.16, now + off);
        rg.gain.exponentialRampToValueAtTime(0.001, now + off + 0.055);
        rack.connect(hp);
        hp.connect(rg);
        rg.connect(this.masterGain);
        rack.start(now + off, Math.random() * 0.5, 0.06);
      }
    }
  }

  public playMeleeSwing(kind: 'unarmed' | 'bat' | 'katana') {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startHz = kind === 'katana' ? 2800 : kind === 'bat' ? 760 : 540;
    const endHz = kind === 'katana' ? 920 : kind === 'bat' ? 240 : 190;
    filter.frequency.setValueAtTime(startHz, now);
    filter.frequency.exponentialRampToValueAtTime(endHz, now + 0.14);
    filter.Q.value = kind === 'katana' ? 2.4 : 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(kind === 'katana' ? 0.24 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 0.5, 0.17);
  }

  public playMeleeHit(kind: 'unarmed' | 'bat' | 'katana', isMetal = false) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    if (isMetal || kind === 'katana') {
      const ring = this.ctx.createOscillator();
      const rg = this.ctx.createGain();
      ring.type = kind === 'katana' ? 'triangle' : 'square';
      ring.frequency.setValueAtTime(kind === 'katana' ? 1980 : 1120, now);
      ring.frequency.exponentialRampToValueAtTime(kind === 'katana' ? 720 : 420, now + 0.14);
      rg.gain.setValueAtTime(0.22, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      ring.connect(rg);
      rg.connect(this.masterGain);
      ring.start(now);
      ring.stop(now + 0.16);
    }

    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(kind === 'bat' ? 170 : 135, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    tg.gain.setValueAtTime(kind === 'bat' ? 0.42 : 0.3, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thud.connect(tg);
    tg.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.13);
  }

  public playTargetLock(locked = true) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(locked ? 960 : 640, now);
    osc.frequency.exponentialRampToValueAtTime(locked ? 1320 : 480, now + 0.055);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playWheelOpen(opening: boolean) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Tactical slow-mo air whoosh
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(opening ? 320 : 1450, now);
      bp.frequency.exponentialRampToValueAtTime(opening ? 1480 : 280, now + 0.16);

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(opening ? 0.11 : 0.085, now + 0.045);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, Math.random() * 0.4, 0.21);
    }

    // 2. Subtle bullet-time sub harmonic pulse
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(opening ? 110 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 220 : 88, now + 0.15);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(opening ? 0.085 : 0.06, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playWheelTick(category?: 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'explosive' | 'heavy' | 'melee') {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const baseHz =
      category === 'heavy' || category === 'explosive'
        ? 680
        : category === 'shotgun'
          ? 840
          : category === 'rifle'
            ? 1040
            : category === 'smg'
              ? 1260
              : category === 'melee'
                ? 1420
                : 1180;

    // Mechanical rotary detent click
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = category === 'heavy' || category === 'explosive' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 0.48, now + 0.024);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.032);

    // Crisp transient micro-switch click
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(baseHz * 2.2, now);
      hp.Q.value = 3.0;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.04, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.masterGain);
      n.start(now, Math.random() * 0.3, 0.02);
    }
  }

  public playWeaponEquip(kind?: WeaponId) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    const noiseBurst = (offset: number, freq: number, q: number, vol: number, dur: number) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, now + offset);
      bp.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now + offset, Math.random() * 0.45, dur + 0.02);
    };

    if (kind === 'pistol') {
      // Crisp 9mm steel slide pull + snap forward ("chk-clack")
      noiseBurst(0.0, 2600, 3.2, 0.14, 0.036);
      noiseBurst(0.065, 3150, 3.8, 0.18, 0.044);
      const click = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(920, now + 0.065);
      click.frequency.exponentialRampToValueAtTime(1480, now + 0.095);
      cg.gain.setValueAtTime(0.06, now + 0.065);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      click.connect(cg);
      cg.connect(this.masterGain);
      click.start(now + 0.065);
      click.stop(now + 0.12);
      return;
    }

    if (kind === 'smg') {
      // Fast polymer mag tap + high-rate bolt lock
      noiseBurst(0.0, 1950, 2.4, 0.15, 0.035);
      noiseBurst(0.05, 3400, 4.2, 0.19, 0.038);
      noiseBurst(0.095, 2800, 3.4, 0.13, 0.032);
      return;
    }

    if (kind === 'shotgun') {
      // Heavy SPAS-12 pump-action slide rack ("CHK-CHK")
      noiseBurst(0.0, 1650, 2.4, 0.22, 0.055);
      noiseBurst(0.095, 2350, 2.9, 0.26, 0.065);
      const thump = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(190, now + 0.095);
      thump.frequency.exponentialRampToValueAtTime(64, now + 0.16);
      tg.gain.setValueAtTime(0.16, now + 0.095);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      thump.connect(tg);
      tg.connect(this.masterGain);
      thump.start(now + 0.095);
      thump.stop(now + 0.18);
      return;
    }

    if (kind === 'rifle') {
      // M4 charging handle pull + bolt catch release
      noiseBurst(0.0, 2100, 2.8, 0.16, 0.048);
      noiseBurst(0.08, 2950, 3.5, 0.21, 0.052);
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'square';
      chime.frequency.setValueAtTime(1280, now + 0.08);
      chime.frequency.exponentialRampToValueAtTime(680, now + 0.13);
      cg.gain.setValueAtTime(0.045, now + 0.08);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      chime.connect(cg);
      cg.connect(this.masterGain);
      chime.start(now + 0.08);
      chime.stop(now + 0.15);
      return;
    }

    if (kind === 'rpg') {
      // Heavy steel launch tube clunk + PGO-7 optic power-up chirp
      const clunk = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      clunk.type = 'sine';
      clunk.frequency.setValueAtTime(145, now);
      clunk.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      cg.gain.setValueAtTime(0.28, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      clunk.connect(cg);
      cg.connect(this.masterGain);
      clunk.start(now);
      clunk.stop(now + 0.17);
      noiseBurst(0.02, 1100, 2.0, 0.19, 0.08);

      const lock = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lock.type = 'sine';
      lock.frequency.setValueAtTime(760, now + 0.08);
      lock.frequency.exponentialRampToValueAtTime(1180, now + 0.17);
      lg.gain.setValueAtTime(0.065, now + 0.08);
      lg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      lock.connect(lg);
      lg.connect(this.masterGain);
      lock.start(now + 0.08);
      lock.stop(now + 0.21);
      return;
    }

    if (kind === 'katana') {
      // Metallic scabbard unsheathe shimmer
      const ring = this.ctx.createOscillator();
      const rg = this.ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(2200, now);
      ring.frequency.exponentialRampToValueAtTime(3400, now + 0.14);
      rg.gain.setValueAtTime(0.075, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      ring.connect(rg);
      rg.connect(this.masterGain);
      ring.start(now);
      ring.stop(now + 0.23);
      noiseBurst(0.0, 4200, 4.5, 0.11, 0.14);
      return;
    }

    if (kind === 'bat') {
      // Solid ash-wood bat grip slap
      const thud = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(240, now);
      thud.frequency.exponentialRampToValueAtTime(95, now + 0.09);
      tg.gain.setValueAtTime(0.18, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      thud.connect(tg);
      tg.connect(this.masterGain);
      thud.start(now);
      thud.stop(now + 0.11);
      return;
    }

    if (kind === 'grenade') {
      // Metallic pull-ring jingle + crisp tactical pouch snap
      noiseBurst(0.0, 2900, 3.0, 0.13, 0.045);
      const ring = this.ctx.createOscillator();
      const rg = this.ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(2850, now + 0.025);
      ring.frequency.exponentialRampToValueAtTime(3650, now + 0.09);
      rg.gain.setValueAtTime(0.075, now + 0.025);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      ring.connect(rg);
      rg.connect(this.masterGain);
      ring.start(now + 0.025);
      ring.stop(now + 0.12);
      return;
    }

    // Default / unarmed leather glove snap
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.035);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playGrenadeThrow() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Spoon "ping" + arm throw air whoosh
    const ping = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(3100, now);
    ping.frequency.exponentialRampToValueAtTime(2200, now + 0.09);
    pg.gain.setValueAtTime(0.08, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    ping.connect(pg);
    pg.connect(this.masterGain);
    ping.start(now);
    ping.stop(now + 0.11);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(640, now);
      bp.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      bp.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now, Math.random() * 0.4, 0.16);
    }
  }

  public playGrenadeBounce() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const clink = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(1450 + Math.random() * 240, now);
    clink.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    cg.gain.setValueAtTime(0.09, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    clink.connect(cg);
    cg.connect(this.masterGain);
    clink.start(now);
    clink.stop(now + 0.06);
  }

  public playWeaponPreview(kind: WeaponId) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (kind === 'unarmed' || kind === 'bat' || kind === 'katana') {
      this.playMeleeSwing(kind);
      setTimeout(() => this.playMeleeHit(kind, kind === 'katana'), 90);
      return;
    }
    if (kind === 'grenade') {
      this.playGrenadeThrow();
      setTimeout(() => this.playExplosion(), 240);
      return;
    }
    this.playGunshot(kind, false);
  }

  public playGlassBreak() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3200, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.18);
  }

  private lastCrowdGaspAt = 0;

  public playCrowdGasp() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ms = performance.now();
    if (ms - this.lastCrowdGaspAt < 1800) return;
    this.lastCrowdGaspAt = ms;
    const now = this.ctx.currentTime;
    // Two quick staggered breathy vocal-like formant sweeps for believable crowd panic
    for (let v = 0; v < 2; v++) {
      const t0 = now + v * 0.075;
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const baseF = v === 0 ? 460 + Math.random() * 140 : 620 + Math.random() * 180;
      osc.frequency.setValueAtTime(baseF * 0.85, t0);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.48, t0 + 0.08);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.92, t0 + 0.24);
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(v === 0 ? 1150 : 1480, t0);
      flt.Q.value = 3.2;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.042, t0 + 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    }
  }

  public playReload() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (const [off, freq] of [[0, 520], [0.18, 760], [0.34, 1080]] as const) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + off);
      g.gain.setValueAtTime(0.075, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.06);
    }
  }

  public playHitMarker(critical = false) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(critical ? 1960 : 1480, now);
    osc.frequency.exponentialRampToValueAtTime(critical ? 1180 : 920, now + 0.065);
    g.gain.setValueAtTime(critical ? 0.24 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playExplosion() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(850, now);
    filter.frequency.exponentialRampToValueAtTime(70, now + 0.75);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.9);

    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.5);
    sGain.gain.setValueAtTime(0.6, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    sub.connect(sGain);
    sGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.58);
  }

  public playRaceBeep(isGo: boolean) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = isGo ? [523.25, 659.25, 1046.5] : [440];
    const dur = isGo ? 0.38 : 0.16;
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isGo ? 'sawtooth' : 'square';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isGo ? 2600 : 1500, now);
      osc.frequency.setValueAtTime(f, now);
      const peak = isGo ? 0.16 : 0.19;
      const startT = now + idx * 0.015;
      gain.gain.setValueAtTime(0.001, startT);
      gain.gain.linearRampToValueAtTime(peak, startT + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, startT + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(startT);
      osc.stop(startT + dur + 0.03);
    });
  }

  public playCheckpointPass(isFinal: boolean) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isFinal
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [587.33, 880, 1174.66];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const t = now + idx * (isFinal ? 0.075 : 0.05);
      const d = isFinal ? 0.42 : 0.22;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(isFinal ? 0.24 : 0.2, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + d);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + d + 0.02);
    });
  }

  public updateTransitAudio(
    dt: number,
    kind: 'tram' | 'metro' | null,
    speedAbs: number,
    throttleLoad: number,
    proximity = 0,
  ) {
    if (!this.ctx || !this.initialized) return;
    if (this.tramSquealCooldown > 0) this.tramSquealCooldown = Math.max(0, this.tramSquealCooldown - dt);
    if (
      !this.tramMotorOsc ||
      !this.tramMotorHarmOsc ||
      !this.tramHumFilter ||
      !this.tramGain ||
      !this.tramInvOsc ||
      !this.tramInvFilter ||
      !this.tramInvGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const prox = this.muted ? 0 : Math.max(0, Math.min(1, proximity));
    if (!kind || prox <= 0.02) {
      this.tramGain.gain.setTargetAtTime(0, now, 0.08);
      this.tramInvGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const normSpd = Math.min(1.0, speedAbs / (kind === 'tram' ? 22 : 34));
    const isMoving = speedAbs > 0.35;
    // Authentic stepped / smoothly swept electric traction hum & VVVF inverter whine
    const baseHum = kind === 'tram' ? 46 + normSpd * 118 : 56 + normSpd * 145;
    const invBase = kind === 'tram'
      ? 185 + Math.floor(normSpd * 7) * 58 + normSpd * 320 + throttleLoad * 75
      : 220 + normSpd * 680 + throttleLoad * 60;

    this.tramMotorOsc.frequency.setTargetAtTime(baseHum, now, 0.05);
    this.tramMotorHarmOsc.frequency.setTargetAtTime(baseHum * 2.01, now, 0.05);
    this.tramHumFilter.frequency.setTargetAtTime(220 + normSpd * 680 + throttleLoad * 180, now, 0.06);

    const humLevel = (isMoving ? 0.075 + normSpd * 0.145 : 0.028) * prox;
    this.tramGain.gain.setTargetAtTime(humLevel, now, 0.06);

    this.tramInvOsc.frequency.setTargetAtTime(invBase, now, 0.04);
    this.tramInvFilter.frequency.setTargetAtTime(invBase * 1.05, now, 0.05);
    const invActive = isMoving ? (0.018 + throttleLoad * 0.042 + normSpd * 0.024) * prox : 0;
    this.tramInvGain.gain.setTargetAtTime(invActive, now, 0.05);
  }

  public playTramBell(doubleStrike = true, proximity = 1.0) {
    if (!this.ctx || !this.masterGain || this.muted || proximity <= 0.03) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(1.0, Math.max(0.08, proximity));
    const strikes = doubleStrike ? [0, 0.19] : [0];

    for (const offset of strikes) {
      const t = now + offset;
      // Brass tram gong partials (bright fundamental + inharmonic metallic shimmer)
      const partials: Array<[number, number, number]> = [
        [1190, 0.22 * vol, 0.68],
        [2395, 0.11 * vol, 0.44],
        [3610, 0.055 * vol, 0.26],
      ];
      for (const [freq, amp, dur] of partials) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(amp, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      }

      // Crisp mechanical solenoid clapper transient
      if (this.noiseBuffer) {
        const clack = this.ctx.createBufferSource();
        clack.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2900, t);
        bp.Q.value = 3.2;
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.14 * vol, t);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
        clack.connect(bp);
        bp.connect(cg);
        cg.connect(this.masterGain);
        clack.start(t, Math.random() * 0.4, 0.035);
      }
    }
  }

  public playRailClack(speedAbs: number, proximity = 1.0) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted || proximity <= 0.03) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(1.0, Math.max(0.08, proximity)) * (0.45 + Math.min(0.65, speedAbs / 18));
    // Two-axle bogie wheel clack across rail expansion joint ("ta-tum ... ta-tum")
    const axleGap = Math.max(0.085, Math.min(0.24, 1.9 / Math.max(4.5, speedAbs)));
    const beats = [0, axleGap];

    beats.forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const t = now + offset;
      const accent = idx === 0 ? 1.0 : 0.86;

      // 1. Heavy steel bogie thump
      const thud = this.ctx.createOscillator();
      const tGain = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(idx === 0 ? 114 : 102, t);
      thud.frequency.exponentialRampToValueAtTime(42, t + 0.065);
      tGain.gain.setValueAtTime(0.24 * vol * accent, t);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      thud.connect(tGain);
      tGain.connect(this.masterGain);
      thud.start(t);
      thud.stop(t + 0.085);

      // 2. Crisp steel-on-steel rail joint metallic click
      const click = this.ctx.createBufferSource();
      click.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1420 + (idx === 0 ? 120 : -60), t);
      bp.Q.value = 3.6;
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.22 * vol * accent, t);
      cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      click.connect(bp);
      bp.connect(cGain);
      cGain.connect(this.masterGain);
      click.start(t, Math.random() * 0.5, 0.055);
    });
  }

  public playRailSqueal(proximity = 1.0) {
    if (!this.ctx || !this.masterGain || this.muted || proximity <= 0.05 || this.tramSquealCooldown > 0) return;
    this.tramSquealCooldown = 2.6;
    const now = this.ctx.currentTime;
    const vol = Math.min(1.0, proximity) * 0.055;
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2480, now);
    osc.frequency.linearRampToValueAtTime(2720, now + 0.25);
    osc.frequency.linearRampToValueAtTime(2360, now + 0.55);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2550, now);
    bp.Q.value = 8.5;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public updateChopperRotor(dt: number, proximity: number) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted || proximity <= 0.02) {
      this.chopperThumpTimer = 0;
      return;
    }
    this.chopperThumpTimer -= dt;
    if (this.chopperThumpTimer > 0) return;
    // Authentic ~9-11 Hz rotor blade slap cadence
    this.chopperThumpTimer = 0.095 + Math.random() * 0.012;

    const now = this.ctx.currentTime;
    const amp = Math.min(0.28, proximity * proximity * 0.28);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160 + proximity * 180, now);
    filter.frequency.exponentialRampToValueAtTime(65, now + 0.068);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 0.8, 0.075);

    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(58 + proximity * 12, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.06);
    sGain.gain.setValueAtTime(amp * 0.45, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    sub.connect(sGain);
    sGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.07);
  }

  public playPhoneSms() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [880, 1174.66, 1567.98];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playPhoneRing() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const pattern = [
      [0.0, 987.77],
      [0.09, 1318.5],
      [0.18, 987.77],
      [0.27, 1318.5],
      [0.52, 987.77],
      [0.61, 1318.5],
    ];
    for (const [offset, freq] of pattern) {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.095);
    }
  }

  public playPhoneDial() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const [idx, f] of [697, 1209].entries()) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + idx * 0, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
    }
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
