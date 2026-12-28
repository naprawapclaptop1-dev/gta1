// Realistic LSPD Police Radio Scanner audio + real-time Polish crime & location dispatch engine

export interface ScannerEntry {
  id: number;
  time: string;
  code: string;
  callsign: string;
  severity: 'routine' | 'alert' | 'pursuit' | 'priority' | 'clear';
  text: string;
  location: string;
}

export interface ScannerContext {
  wantedLevel: number;
  x: number;
  z: number;
  streetName: string;
  crossStreet: string;
  districtName: string;
  heading: string; // 'NORTH' | 'SOUTH' | 'EAST' | 'WEST'
  speedKmh: number;
  inVehicle: boolean;
  inAircraft: boolean;
  policeCount: number;
  heliCount: number;
  roadblockCount: number;
  heliSpotted: boolean;
  heistPhase: string;
  turfWarActive: boolean;
  muted: boolean;
}

export interface ScannerSnapshot {
  enabled: boolean;
  voiceEnabled: boolean;
  transmitting: boolean;
  signalLevel: number; // 0..1 for waveform visualization
  frequency: string;
  statusCode: 'CODE-1' | 'CODE-2' | 'CODE-3' | 'CODE-4' | '10-90';
  policeCount: number;
  heliCount: number;
  roadblockCount: number;
  activeCallsign: string;
  activeCode: string;
  activeTranscript: string;
  entries: ScannerEntry[];
}

const PATROL_CALLSIGNS = ['1-ADAM-12', '2-LINCOLN-8', '3-DAVID-4', '4-EDWARD-19', '1-MARY-7', '5-UNION-2'];
const SWAT_CALLSIGNS = ['SWAT-1', 'SWAT-4', 'NOOSE-2'];
const AIR_CALLSIGNS = ['AIR-1', 'AIR-2'];

const HEADING_PL: Record<string, string> = {
  NORTH: 'na północ',
  SOUTH: 'na południe',
  EAST: 'na wschód',
  WEST: 'na zachód',
};

function formatHeadingPL(heading: string): string {
  return HEADING_PL[heading.toUpperCase()] ?? heading.toLowerCase();
}

const AMBIENT_CALLS = [
  { code: '10-8', callsign: '1-ADAM-12', text: 'Na służbie, wznawiamy rutynowy patrol na ulicy {street}.' },
  { code: '10-41', callsign: '2-LINCOLN-8', text: 'Rozpoczynamy zmianę w dzielnicy {district}, kanał czysty.' },
  { code: '10-19', callsign: '3-DAVID-4', text: 'Wracamy na posterunek Mission Row przez ulicę {cross}.' },
  { code: '10-11', callsign: '4-EDWARD-19', text: 'Kontrola ruchu na {street} przy {cross}. Wszystko spokojnie.' },
  { code: '10-4', callsign: '5-UNION-2', text: 'Przyjąłem centralo, jesteśmy w gotowości w dzielnicy {district}.' },
];

function formatClock(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

export class PoliceScanner {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private scannerGain: GainNode | null = null;

  private enabled = true;
  private voiceEnabled = true;
  private transmitting = false;
  private txTimer = 0;
  private signalLevel = 0;
  private nextEntryId = 1;
  private entries: ScannerEntry[] = [];
  private activeCallsign = 'CENTRALA';
  private activeCode = '10-8';
  private activeTranscript = 'Kanał 154.92 MHz otwarty — nasłuch Los Santos.';
  private statusCode: ScannerSnapshot['statusCode'] = 'CODE-1';

  private updateCooldown = 9.0;
  private ambientCooldown = 14.0;
  private lastSpokenAt = 0;
  private lastWantedLevel = 0;
  private lastHeistPhase = 'idle';
  private lastTurfActive = false;

  private queue: Array<{ entry: ScannerEntry; spoken: string; priority: boolean }> = [];
  private cachedPlVoice: SpeechSynthesisVoice | null | undefined = undefined;
  private speakGen = 0;
  private speakTimer: number | null = null;

  private getPlVoice(): SpeechSynthesisVoice | null {
    if (this.cachedPlVoice !== undefined) return this.cachedPlVoice;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.cachedPlVoice = null;
      return null;
    }
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) {
      try {
        window.speechSynthesis.onvoiceschanged = () => {
          this.cachedPlVoice = undefined;
        };
      } catch {
        // ignore
      }
      return null;
    }
    this.cachedPlVoice =
      voices.find((v) => /pl[-_]PL/i.test(v.lang) && /natural|google|microsoft|paulina|marek|zofia/i.test(v.name)) ||
      voices.find((v) => /pl[-_]PL/i.test(v.lang)) ||
      voices.find((v) => /^pl/i.test(v.lang)) ||
      null;
    return this.cachedPlVoice;
  }

  constructor() {
    this.entries.push({
      id: this.nextEntryId++,
      time: formatClock(),
      code: '10-8',
      callsign: 'CENTRALA',
      severity: 'routine',
      location: 'CENTRUM LOS SANTOS',
      text: 'Wszystkie jednostki na częstotliwości taktycznej LSPD 154.92 MHz.',
    });
  }

  public connect(ctx: AudioContext | null, masterGain: GainNode | null, noiseBuffer: AudioBuffer | null) {
    if (!ctx || !masterGain) return;
    if (this.ctx === ctx && this.scannerGain) return;
    this.ctx = ctx;
    this.masterGain = masterGain;
    this.noiseBuffer = noiseBuffer;
    this.scannerGain = ctx.createGain();
    this.scannerGain.gain.value = 0.55;
    this.scannerGain.connect(masterGain);
  }

  public setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) {
      this.queue = [];
      this.stopSpeech();
      this.transmitting = false;
      this.txTimer = 0;
    } else {
      this.playSquelchBurst(true, false);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setVoiceEnabled(on: boolean) {
    this.voiceEnabled = on;
    if (!on) this.stopSpeech();
  }

  public isVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  public isTransmitting(): boolean {
    return this.transmitting;
  }

  private pickCallsign(pool: string[]): string {
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private classifyCrime(reason: string, wantedLevel: number): {
    code: string;
    label: string;
    severity: ScannerEntry['severity'];
    callsign: string;
  } {
    const r = reason.toLowerCase();
    if (r.includes('bank') || r.includes('heist') || r.includes('napad') || r.includes('vault') || r.includes('armored') || r.includes('truck')) {
      return {
        code: '10-90',
        label: 'Napad z bronią w toku',
        severity: 'priority',
        callsign: this.pickCallsign(SWAT_CALLSIGNS),
      };
    }
    if (r.includes('gun') || r.includes('shot') || r.includes('strza') || r.includes('fire') || r.includes('rpg') || r.includes('grenade')) {
      return {
        code: '10-71',
        label: 'Oddano strzały',
        severity: wantedLevel >= 3 ? 'priority' : 'pursuit',
        callsign: this.pickCallsign(wantedLevel >= 4 ? SWAT_CALLSIGNS : PATROL_CALLSIGNS),
      };
    }
    if (r.includes('heli') || r.includes('theft') || r.includes('kradzie') || r.includes('stolen') || r.includes('grand theft')) {
      return {
        code: '10-60',
        label: 'Zgłoszono kradzież pojazdu',
        severity: 'alert',
        callsign: this.pickCallsign(PATROL_CALLSIGNS),
      };
    }
    if (r.includes('police') || r.includes('policj') || r.includes('officer') || r.includes('cruiser') || r.includes('lspd') || r.includes('swat')) {
      return {
        code: '10-32',
        label: 'Policjant pod ostrzałem, potrzebne wsparcie',
        severity: 'priority',
        callsign: this.pickCallsign(SWAT_CALLSIGNS),
      };
    }
    if (r.includes('crash') || r.includes('kolizj') || r.includes('ram') || r.includes('hit') || r.includes('wreckless') || r.includes('reckless')) {
      return {
        code: '10-50',
        label: 'Poważna kolizja i ucieczka z miejsca zdarzenia',
        severity: 'alert',
        callsign: this.pickCallsign(PATROL_CALLSIGNS),
      };
    }
    if (r.includes('gang') || r.includes('turf') || r.includes('cartel')) {
      return {
        code: '10-16',
        label: 'Strzelanina gangów',
        severity: 'pursuit',
        callsign: this.pickCallsign(PATROL_CALLSIGNS),
      };
    }
    return {
      code: wantedLevel >= 3 ? '10-80' : '10-31',
      label: wantedLevel >= 3 ? 'Pościg wysokiej prędkości w toku' : 'Przestępstwo w toku',
      severity: wantedLevel >= 3 ? 'pursuit' : 'alert',
      callsign: this.pickCallsign(PATROL_CALLSIGNS),
    };
  }

  public reportCrime(reason: string, sc: ScannerContext, isWantedBump: boolean) {
    if (!this.enabled) return;
    const now = performance.now();
    if (!isWantedBump && now - this.lastSpokenAt < 3800) return;

    const info = this.classifyCrime(reason, sc.wantedLevel);
    const loc = `${sc.streetName} / ${sc.crossStreet} (${sc.districtName})`;
    const dirPl = formatHeadingPL(sc.heading);
    const modeDesc = sc.inAircraft
      ? 'podejrzany w powietrzu'
      : sc.inVehicle
        ? `podejrzany w pojeździe, kierunek ${dirPl}, prędkość ${Math.round(sc.speedKmh)} kilometrów na godzinę`
        : 'podejrzany pieszo';

    const groundCnt = Math.max(1, sc.policeCount);
    let unitsNote = `${groundCnt === 1 ? '1 patrol naziemny' : `${groundCnt} patrole naziemne`} w drodze`;
    if (sc.wantedLevel >= 5) unitsNote = 'wszystkie jednostki i dwa śmigłowce wsparcia wysłane';
    else if (sc.wantedLevel >= 3) unitsNote = 'śmigłowiec AIR-1 i oddziały taktyczne w drodze';
    else if (sc.wantedLevel >= 2) unitsNote = 'wsparcie Kod 3 i blokady drogowe wysłane';

    const display = `${info.label} — ${loc}. ${unitsNote}.`;
    const spoken = `Uwaga wszystkie jednostki, ${info.code}, ${info.label}, rejon ${sc.streetName} i ${sc.crossStreet}, ${sc.districtName}. ${modeDesc}. ${unitsNote}.`;

    this.enqueue(info.code, info.callsign, info.severity, loc, display, spoken, sc.wantedLevel >= 3 || info.severity === 'priority');
    this.updateCooldown = 9.5 + Math.random() * 4.0;
  }

  public reportAllClear(sc: ScannerContext) {
    if (!this.enabled) return;
    const loc = `${sc.districtName}`;
    this.enqueue(
      'CODE-4',
      'CENTRALA',
      'clear',
      loc,
      `Utracono kontakt wzrokowy w rejonie ${sc.streetName}. Patrole wracają do służby.`,
      `Kod 4. Utracono kontakt wzrokowy w rejonie ${sc.streetName}. Wszystkie jednostki wznawiają normalny patrol.`,
      false,
    );
    this.ambientCooldown = 18;
  }

  public reportHeistEvent(phase: string, sc: ScannerContext) {
    if (!this.enabled) return;
    const loc = `${sc.streetName} / ${sc.crossStreet}`;
    if (phase === 'drill') {
      this.enqueue(
        '10-90',
        'SWAT-1',
        'priority',
        loc,
        'Cichy alarm w Diamond Bank! Wykryto wiertło termiczne. SWAT w drodze.',
        'Priorytet jeden, 10-90, cichy alarm w banku Diamond! Wszystkie oddziały SWAT i wsparcie z powietrza na Kod 3.',
        true,
      );
    } else if (phase === 'crack') {
      this.enqueue(
        '10-33',
        'SWAT-4',
        'priority',
        loc,
        'Podejrzani forsują główny skarbiec! Natychmiast zamknąć kordon.',
        'Alarm 10-33, podejrzani łamią zamki głównego skarbca. Natychmiast zamknąć kordon wokół budynku.',
        true,
      );
    } else if (phase === 'loot') {
      this.enqueue(
        '10-90',
        'AIR-1',
        'priority',
        loc,
        'Skarbiec otwarty — uzbrojona ekipa wynosi sztabki złota! Zablokować wyjazdy.',
        'Air-1 zgłasza otwarty skarbiec. Uzbrojeni sprawcy wynoszą złoto. Zablokować wszystkie ulice wyjazdowe.',
        true,
      );
    } else if (phase === 'escape') {
      this.enqueue(
        '10-80',
        'AIR-1',
        'priority',
        loc,
        'Sprawcy uciekają w stronę molo Ocean Beach! Pościg wysokiej prędkości.',
        'Pościg 10-80! Sprawcy napadu uciekają w kierunku molo Ocean Beach. Natychmiast przechwycić!',
        true,
      );
    }
  }

  public triggerManualCheckIn(sc: ScannerContext) {
    if (!this.enabled) return;
    if (sc.wantedLevel > 0) {
      const dirPl = formatHeadingPL(sc.heading);
      const modeDesc = sc.inAircraft
        ? 'w śmigłowcu Maverick'
        : sc.inVehicle
          ? `w pojeździe, ${Math.round(sc.speedKmh)} km/h`
          : 'pieszo';
      const cs = sc.heliCount > 0 ? this.pickCallsign(AIR_CALLSIGNS) : this.pickCallsign(PATROL_CALLSIGNS);
      const loc = `${sc.streetName} / ${sc.crossStreet}`;
      const text = `Namierzono podejrzanego ${modeDesc}, kierunek ${dirPl} na ${loc}. W pościgu: ${sc.policeCount} patroli.`;
      const spoken = `${cs} do centrali, namierzono podejrzanego ${modeDesc}, kierunek ${dirPl} na ulicy ${sc.streetName}. ${sc.policeCount} jednostki zamykają pierścień.`;
      this.enqueue('10-20', cs, sc.wantedLevel >= 3 ? 'priority' : 'pursuit', loc, text, spoken, sc.wantedLevel >= 4);
    } else {
      const loc = `${sc.streetName} (${sc.districtName})`;
      const cs = this.pickCallsign(PATROL_CALLSIGNS);
      const text = `Meldunek pozycji: ${loc}. Sektor czysty, KOD-4.`;
      const spoken = `${cs} melduje się w rejonie ${sc.streetName}, ${sc.districtName}. Brak aktywnych pościgów, Kod 4.`;
      this.enqueue('10-20', cs, 'routine', loc, text, spoken, false);
    }
  }

  private enqueue(
    code: string,
    callsign: string,
    severity: ScannerEntry['severity'],
    location: string,
    text: string,
    spoken: string,
    priority: boolean,
  ) {
    const entry: ScannerEntry = {
      id: this.nextEntryId++,
      time: formatClock(),
      code,
      callsign,
      severity,
      location,
      text,
    };
    this.entries.unshift(entry);
    if (this.entries.length > 6) this.entries.pop();

    // Priority dispatches jump to front of audio queue
    if (priority) {
      this.queue = [{ entry, spoken, priority }];
      this.stopSpeech();
      this.txTimer = 0;
    } else if (this.queue.length < 2) {
      this.queue.push({ entry, spoken, priority });
    }
  }

  public reportMissionDispatch(
    callsign: string,
    code: string,
    location: string,
    text: string,
    priority = true,
  ) {
    if (!this.enabled) return;
    const cleanCall = (callsign || 'VICE-LINK').toUpperCase();
    const spoken = `${cleanCall}: ${text}`;
    this.enqueue(code || 'TAC-01', cleanCall, priority ? 'priority' : 'alert', location, text, spoken, priority);
  }

  public update(dt: number, sc: ScannerContext, playing: boolean) {
    // Track status code based on real-time threat
    if (sc.heistPhase !== 'idle' && sc.heistPhase !== 'done') {
      this.statusCode = '10-90';
    } else if (sc.wantedLevel >= 3) {
      this.statusCode = 'CODE-3';
    } else if (sc.wantedLevel >= 1) {
      this.statusCode = 'CODE-2';
    } else {
      this.statusCode = 'CODE-1';
    }

    // Detect heist phase transitions
    if (playing && sc.heistPhase !== this.lastHeistPhase) {
      if (sc.heistPhase === 'drill' || sc.heistPhase === 'crack' || sc.heistPhase === 'loot' || sc.heistPhase === 'escape') {
        this.reportHeistEvent(sc.heistPhase, sc);
      }
      this.lastHeistPhase = sc.heistPhase;
    }

    // Detect turf war outbreak
    if (playing && sc.turfWarActive && !this.lastTurfActive) {
      const loc = `${sc.streetName} (${sc.districtName})`;
      this.enqueue(
        '10-16',
        this.pickCallsign(PATROL_CALLSIGNS),
        'alert',
        loc,
        `Aktywna strzelanina gangów w dzielnicy ${sc.districtName}. Zachować ostrożność i zabezpieczyć teren.`,
        `10-16, aktywna strzelanina gangów w dzielnicy ${sc.districtName}. Wszystkie patrole zachować ostrożność.`,
        false,
      );
    }
    this.lastTurfActive = sc.turfWarActive;

    // Detect chase cleared transition
    if (playing && this.lastWantedLevel > 0 && sc.wantedLevel === 0) {
      this.statusCode = 'CODE-4';
      this.reportAllClear(sc);
    }
    this.lastWantedLevel = sc.wantedLevel;

    // Decay waveform energy
    if (this.transmitting) {
      this.signalLevel = Math.min(1, this.signalLevel + dt * 6);
      this.txTimer = Math.max(0, this.txTimer - dt);
      if (this.txTimer === 0 && (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis.speaking)) {
        this.transmitting = false;
        this.playSquelchBurst(false, false);
      }
    } else {
      this.signalLevel = Math.max(0, this.signalLevel - dt * 4.5);
    }

    if (!this.enabled || !playing) return;

    // Periodic real-time pursuit updates while wanted
    if (sc.wantedLevel > 0) {
      this.updateCooldown -= dt;
      if (this.updateCooldown <= 0 && !this.transmitting && this.queue.length === 0) {
        this.updateCooldown = 10.5 + Math.random() * 4.0;
        const loc = `${sc.streetName} / ${sc.crossStreet}`;
        const cs = sc.heliSpotted ? 'AIR-1' : sc.heliCount > 0 ? this.pickCallsign(AIR_CALLSIGNS) : this.pickCallsign(PATROL_CALLSIGNS);
        const dirPl = formatHeadingPL(sc.heading);
        const speedStr = sc.inAircraft ? 'w powietrzu' : sc.inVehicle ? `${Math.round(sc.speedKmh)} km/h` : 'pieszo';
        const spotNote = sc.heliSpotted ? ' Reflektor na celu!' : '';
        const text = `Podejrzany ${speedStr}, ${dirPl} na ${sc.streetName}.${spotNote} ${sc.policeCount} radiowozy, ${sc.heliCount} śmigłowce.`;
        const spoken = sc.heliSpotted
          ? `Air-1 ma cel w reflektorze na ulicy ${sc.streetName}. Podejrzany porusza się ${dirPl}, ${speedStr}. Naprowadzam jednostki naziemne.`
          : `${cs}, aktualizacja pościgu. Podejrzany kieruje się ${dirPl} na ulicy ${sc.streetName}, ${speedStr}.`;
        this.enqueue(sc.heliSpotted ? '10-80' : '10-20', cs, sc.wantedLevel >= 3 ? 'pursuit' : 'alert', loc, text, spoken, false);
      }
    } else {
      // Calm routine patrol chatter when no chase is active
      this.ambientCooldown -= dt;
      if (this.ambientCooldown <= 0 && !this.transmitting && this.queue.length === 0) {
        this.ambientCooldown = 26 + Math.random() * 14;
        const pick = AMBIENT_CALLS[Math.floor(Math.random() * AMBIENT_CALLS.length)];
        const msg = pick.text
          .replace('{street}', sc.streetName)
          .replace('{cross}', sc.crossStreet)
          .replace('{district}', sc.districtName);
        this.enqueue(pick.code, pick.callsign, 'routine', sc.districtName, msg, `${pick.callsign}: ${msg}`, false);
      }
    }

    // Pump audio queue
    if (!this.transmitting && this.queue.length > 0 && !sc.muted) {
      const next = this.queue.shift()!;
      this.playTransmission(next.entry, next.spoken, next.priority, sc.muted);
    }
  }

  private playTransmission(entry: ScannerEntry, spoken: string, priority: boolean, muted: boolean) {
    this.activeCallsign = entry.callsign;
    this.activeCode = entry.code;
    this.activeTranscript = entry.text;
    this.transmitting = true;
    this.lastSpokenAt = performance.now();
    this.txTimer = Math.max(2.6, Math.min(8.2, spoken.length * 0.072));

    if (!muted) {
      this.playSquelchBurst(true, priority);
    }

    if (muted || !this.voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    const gen = ++this.speakGen;
    if (this.speakTimer !== null) {
      window.clearTimeout(this.speakTimer);
      this.speakTimer = null;
    }
    // Defer Chromium speechSynthesis off the active WebGL frame so it never stalls rendering
    this.speakTimer = window.setTimeout(() => {
      this.speakTimer = null;
      if (gen !== this.speakGen || !this.transmitting) return;
      try {
        const synth = window.speechSynthesis;
        if (synth.speaking || synth.pending) synth.cancel();
        const utter = new SpeechSynthesisUtterance(spoken);
        utter.lang = 'pl-PL';
        utter.rate = priority ? 1.1 : 1.03;
        utter.pitch = entry.callsign.startsWith('AIR') ? 0.9 : entry.callsign.startsWith('SWAT') ? 0.84 : 0.98;
        utter.volume = 0.78;
        const plVoice = this.getPlVoice();
        if (plVoice) utter.voice = plVoice;

        utter.onend = () => {
          if (gen === this.speakGen && this.transmitting) {
            this.transmitting = false;
            this.txTimer = 0;
            this.playSquelchBurst(false, false);
          }
        };
        utter.onerror = () => {
          if (gen === this.speakGen) {
            this.transmitting = false;
            this.txTimer = 0;
          }
        };
        synth.speak(utter);
      } catch {
        // Ignore synthesis errors
      }
    }, 0);
  }

  private playSquelchBurst(opening: boolean, priority: boolean) {
    if (!this.ctx || !this.scannerGain || !this.noiseBuffer) return;
    try {
      const now = this.ctx.currentTime;
      // Band-limited radio static burst
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = opening ? 1950 : 1450;
      bp.Q.value = 2.4;
      const g = this.ctx.createGain();
      const dur = opening ? 0.085 : 0.065;
      g.gain.setValueAtTime(opening ? 0.14 : 0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.scannerGain);
      src.start(now);
      src.stop(now + dur + 0.02);

      // Motorola MDC-1200 telemetry chirp / priority warning tone
      if (opening) {
        const tones = priority ? [980, 1480, 980, 1480] : [1320, 1760];
        tones.forEach((f, idx) => {
          if (!this.ctx || !this.scannerGain) return;
          const osc = this.ctx.createOscillator();
          const og = this.ctx.createGain();
          osc.type = priority ? 'square' : 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.045);
          og.gain.setValueAtTime(priority ? 0.042 : 0.032, now + idx * 0.045);
          og.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.04);
          osc.connect(og);
          og.connect(this.scannerGain);
          osc.start(now + idx * 0.045);
          osc.stop(now + idx * 0.045 + 0.045);
        });
      }
    } catch {
      // Ignore Web Audio errors
    }
  }

  private stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  public getSnapshot(sc: ScannerContext): ScannerSnapshot {
    return {
      enabled: this.enabled,
      voiceEnabled: this.voiceEnabled,
      transmitting: this.transmitting,
      signalLevel: this.signalLevel,
      frequency: '154.92 MHz',
      statusCode: this.statusCode,
      policeCount: sc.policeCount,
      heliCount: sc.heliCount,
      roadblockCount: sc.roadblockCount,
      activeCallsign: this.activeCallsign,
      activeCode: this.activeCode,
      activeTranscript: this.activeTranscript,
      entries: this.entries.slice(0, 5),
    };
  }

  public dispose() {
    this.stopSpeech();
    if (this.scannerGain) {
      try {
        this.scannerGain.disconnect();
      } catch {
        // Ignore
      }
      this.scannerGain = null;
    }
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
  }
}
