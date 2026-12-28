// Zero-dependency procedural Web Audio radio station player + FM tuner + DJ voice engine for Grand Theft XR

export type RadioGenreGroup = 'ALL' | 'FEATURED' | 'SYNTHWAVE' | 'HIP-HOP' | 'TRAP' | 'POP' | 'LATIN' | 'REGGAE' | 'CHILL' | 'ROCK' | 'TALK';

export const RADIO_GENRE_GROUPS: Array<{ id: RadioGenreGroup; label: string; color: string }> = [
  { id: 'FEATURED', label: '★ SYNTH & HIP-HOP', color: '#ff5ec4' },
  { id: 'ALL', label: 'ALL', color: '#e2e8f0' },
  { id: 'SYNTHWAVE', label: 'SYNTHWAVE', color: '#ff5ec4' },
  { id: 'HIP-HOP', label: 'HIP-HOP', color: '#ffb830' },
  { id: 'TRAP', label: 'TRAP', color: '#a855f7' },
  { id: 'POP', label: '80s POP', color: '#ff9e2c' },
  { id: 'LATIN', label: 'LATIN POP', color: '#ff6b35' },
  { id: 'REGGAE', label: 'REGGAE', color: '#22e58b' },
  { id: 'CHILL', label: 'CHILL', color: '#2ee6d6' },
  { id: 'ROCK', label: 'ROCK', color: '#ff6242' },
  { id: 'TALK', label: 'TALK', color: '#38bdf8' },
];

export interface TalkLine {
  speaker: string;
  text: string;
  pitch?: number;
  rate?: number;
  isCaller?: boolean;
  isBreaking?: boolean;
}

export interface RadioContext {
  wantedLevel: number;
  speedKmh: number;
  inVehicle: boolean;
  timeLabel?: string;
  weatherLabel?: string;
  district?: string;
}

export const FM_MIN_MHZ = 87.5;
export const FM_MAX_MHZ = 108.5;

export type CustomTrackStyle = 'synthwave' | 'hiphop' | 'trap';
export type CustomMoodPreset =
  | 'neon-night'
  | 'sunset-cruise'
  | 'cyber-chase'
  | 'west-coast-bounce'
  | 'dark-808'
  | 'boom-bap';

export interface CustomTrackConfig {
  id: string;
  stationId: string;
  title: string;
  artist: string;
  style: CustomTrackStyle;
  mood: CustomMoodPreset;
  bpm: number;
  rootMidi: number;
  leadWave: OscillatorType;
  swing: number;
  subGlide: boolean;
  arpEnabled: boolean;
  duration: number;
  kickPattern: number[];
  snarePattern: number[];
  hatPattern: number[];
  bassPattern: number[];
  melody: Array<number | null>;
  arpPattern?: Array<number | null>;
  progression: number[];
}

export const CUSTOM_STATION_IDS = ['ls_fm', 'xtream', 'west_coast', 'southside_808', 'night_trap'] as const;

export const CUSTOM_MOOD_PRESETS: Array<{
  id: CustomMoodPreset;
  label: string;
  style: CustomTrackStyle;
  bpm: number;
  rootMidi: number;
  leadWave: OscillatorType;
  swing: number;
  subGlide: boolean;
  arpEnabled: boolean;
  color: string;
}> = [
  { id: 'neon-night', label: 'Neon Night Drive', style: 'synthwave', bpm: 112, rootMidi: 45, leadWave: 'sawtooth', swing: 0, subGlide: false, arpEnabled: true, color: '#ff5ec4' },
  { id: 'sunset-cruise', label: 'Sunset Outrun', style: 'synthwave', bpm: 102, rootMidi: 48, leadWave: 'triangle', swing: 0.04, subGlide: false, arpEnabled: true, color: '#ff9e2c' },
  { id: 'cyber-chase', label: 'Cyber Pursuit', style: 'synthwave', bpm: 128, rootMidi: 40, leadWave: 'square', swing: 0, subGlide: false, arpEnabled: true, color: '#38bdf8' },
  { id: 'west-coast-bounce', label: 'West Coast Bounce', style: 'hiphop', bpm: 94, rootMidi: 43, leadWave: 'sine', swing: 0.14, subGlide: true, arpEnabled: false, color: '#ffb830' },
  { id: 'boom-bap', label: '90s Boom-Bap', style: 'hiphop', bpm: 88, rootMidi: 41, leadWave: 'triangle', swing: 0.18, subGlide: false, arpEnabled: false, color: '#22e58b' },
  { id: 'dark-808', label: 'Dark 808 Trap', style: 'trap', bpm: 140, rootMidi: 38, leadWave: 'sawtooth', swing: 0.06, subGlide: true, arpEnabled: false, color: '#a855f7' },
];

export const KEY_OPTIONS: Array<{ label: string; midi: number }> = [
  { label: 'C', midi: 36 },
  { label: 'D', midi: 38 },
  { label: 'E', midi: 40 },
  { label: 'F', midi: 41 },
  { label: 'G', midi: 43 },
  { label: 'A', midi: 45 },
  { label: 'B', midi: 47 },
];

export function generateCustomPatterns(
  mood: CustomMoodPreset,
  randomize = false,
): Pick<CustomTrackConfig, 'kickPattern' | 'snarePattern' | 'hatPattern' | 'bassPattern' | 'melody' | 'arpPattern' | 'progression'> {
  const jitter = () => (randomize ? Math.random() : 0);
  if (mood === 'neon-night' || mood === 'sunset-cruise' || mood === 'cyber-chase') {
    const kick = mood === 'cyber-chase'
      ? [1, 0, 0, 0, 1, 0, 0.3, 0, 1, 0, 0, 0, 1, 0, 0.5, 0]
      : [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    const snare = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, mood === 'cyber-chase' ? 0.45 : 0];
    const hat = mood === 'sunset-cruise'
      ? [0.6, 0, 0.85, 0, 0.6, 0, 0.85, 0, 0.6, 0, 0.85, 0, 0.6, 0, 0.9, 0.4]
      : [0.6, 0.4, 0.9, 0.4, 0.6, 0.4, 0.9, 0.4, 0.6, 0.4, 0.9, 0.4, 0.6, 0.4, 0.95, 0.55];
    const bass = mood === 'cyber-chase'
      ? [1, 0.75, 0.9, 0.75, 1, 0.75, 0.9, 0.8, 1, 0.75, 0.9, 0.75, 1, 0.8, 1, 0.75]
      : [1, 0.55, 0.8, 0.55, 1, 0.55, 0.8, 0.55, 1, 0.55, 0.8, 0.55, 1, 0.55, 0.85, 0.6];
    const scale = [0, 3, 5, 7, 10, 12, 15];
    const progression =
      mood === 'sunset-cruise'
        ? [0, -3, -5, -7]
        : mood === 'cyber-chase'
          ? [0, 0, -4, -2]
          : [0, -4, -2, -5];
    const baseMelody: Array<number | null> =
      mood === 'sunset-cruise'
        ? [12, null, 15, null, 12, null, 10, null, 7, null, 10, null, 12, null, 7, null]
        : mood === 'cyber-chase'
          ? [12, null, 12, 15, null, 12, 10, null, 7, null, 10, 12, null, 15, 17, null]
          : [15, null, 12, null, 10, 12, null, 7, null, 10, null, 12, 15, null, 12, null];
    const melody = randomize
      ? baseMelody.map((v, i) => (i % 2 === 0 || jitter() > 0.62 ? (jitter() > 0.3 ? scale[Math.floor(Math.random() * scale.length)] + 7 : v) : null))
      : baseMelody;
    const arpBase: Array<number | null> =
      mood === 'sunset-cruise'
        ? [0, 7, 12, 7, 0, 7, 12, 15, 0, 7, 12, 7, 0, 10, 12, 15]
        : [0, 12, 7, 12, 3, 12, 7, 15, 0, 12, 7, 12, 5, 12, 10, 15];
    const arpPattern = randomize
      ? arpBase.map((v, i) => (i % 4 === 0 ? 0 : jitter() > 0.2 ? scale[Math.floor(Math.random() * 5)] + (i % 2 === 1 ? 12 : 0) : v))
      : arpBase;
    if (randomize) {
      if (Math.random() > 0.45) kick[14] = 0.7;
      if (Math.random() > 0.55) snare[15] = 0.4;
    }
    return { kickPattern: kick, snarePattern: snare, hatPattern: hat, bassPattern: bass, melody, arpPattern, progression };
  }

  // Hip-Hop / Boom-Bap / Dark 808 Trap
  const isTrap = mood === 'dark-808';
  const isBoom = mood === 'boom-bap';
  const kick = isTrap
    ? [1, 0, 0, 0, 0, 0, 0.85, 0, 0, 0, 0.9, 0, 0, 0.75, 0, 0]
    : isBoom
      ? [1, 0, 0, 0.55, 0, 0, 0, 0.85, 0, 0, 1, 0, 0, 0, 0, 0.4]
      : [1, 0, 0, 0, 0, 0, 0.7, 0, 1, 0, 0, 0.6, 0, 0, 0.5, 0];
  const snare = isTrap
    ? [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
    : [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, isBoom ? 0.35 : 0];
  const hat = isTrap
    ? [0.7, 0.5, 1.45, 0.55, 0.7, 0.6, 0.7, 1.25, 0.7, 0.55, 1.5, 0.65, 0.7, 0.5, 1.25, 0.7]
    : isBoom
      ? [0.75, 0, 0.65, 0.3, 0.75, 0, 0.65, 0, 0.75, 0, 0.7, 0.35, 0.75, 0, 0.65, 0.4]
      : [0.7, 0.3, 0.85, 0.4, 0.7, 0.3, 0.95, 0.35, 0.7, 0.3, 0.85, 0.4, 0.7, 0.35, 1.2, 0.4];
  const bass = isTrap
    ? [1, 0, 0, 0, 0, 0, 0.9, 0, 0, 0, 0.85, 0, 0, 0.75, 0, 0]
    : [1, 0, 0, 0.6, 0, 0, 0.8, 0, 0.95, 0, 0, 0.6, 0, 0, 0.7, 0];
  const progression = isTrap ? [0, 0, -1, -4] : isBoom ? [0, -5, -2, -7] : [0, -2, -5, -2];
  const scale = isTrap ? [0, 1, 3, 7, 8, 12] : [0, 3, 5, 7, 10, 12, 15];
  const baseMelody: Array<number | null> = isTrap
    ? [12, null, null, 15, null, null, 13, null, 12, null, 7, null, null, 8, 7, null]
    : isBoom
      ? [7, null, 10, null, 12, null, null, 10, 7, null, 5, null, 3, null, null, null]
      : [24, null, 22, 19, null, 22, 24, null, 19, null, 15, null, 19, null, null, null];
  const melody = randomize
    ? baseMelody.map((v, i) => (i % 2 === 0 && jitter() > 0.32 ? scale[Math.floor(Math.random() * scale.length)] + (isTrap ? 12 : 7) : i % 4 === 3 && jitter() > 0.55 ? scale[Math.floor(Math.random() * 4)] + 12 : jitter() > 0.7 ? v : null))
    : baseMelody;
  if (randomize) {
    if (isTrap) {
      const rollIdx = [2, 6, 10, 14][Math.floor(Math.random() * 4)];
      hat[rollIdx] = 1.5;
      kick[Math.floor(Math.random() * 4) + 11] = 0.8;
    } else if (Math.random() > 0.4) {
      kick[13] = 0.7;
    }
  }
  return { kickPattern: kick, snarePattern: snare, hatPattern: hat, bassPattern: bass, melody, arpPattern: undefined, progression };
}

export interface RadioTrack {
  id?: string;
  title: string;
  artist: string;
  duration: number; // seconds before auto-advance
  year?: number;
  rootMidi: number;
  progression: number[]; // semitone offsets per bar (4 bars)
  melody: Array<number | null>; // 16-step melody scale offsets (semitones from bar root or null)
  bassPattern: number[]; // 16-step velocity 0..1
  arpPattern?: Array<number | null>; // optional 16-step synthwave arpeggio offsets
  subGlide?: boolean; // 808 sub slide sustain for hip-hop
  swing?: number; // 0..0.4 micro-timing swing on odd 16th steps
  leadWave: OscillatorType;
  talkScript?: TalkLine[];
  isCustom?: boolean;
  customStyle?: CustomTrackStyle;
  customMood?: CustomMoodPreset;
  customBpm?: number;
  customKick?: number[];
  customSnare?: number[];
  customHat?: number[];
  customArpEnabled?: boolean;
  audioUrl?: string;
  fileName?: string;
}

export interface RadioStation {
  id: string;
  name: string;
  frequency: string;
  freqMhz: number;
  genre: string;
  genreGroup: Exclude<RadioGenreGroup, 'ALL' | 'FEATURED'> | 'OFF';
  color: string;
  bpm: number;
  isSpotlight?: boolean;
  isOff?: boolean;
  isRock?: boolean;
  isSynthwave?: boolean;
  isTrap?: boolean;
  isTropicalHouse?: boolean;
  isLatinPop?: boolean;
  is80sPop?: boolean;
  isReggae?: boolean;
  isHipHop?: boolean;
  isTalkRadio?: boolean;
  talkLang?: 'en-US' | 'pl-PL';
  djName: string;
  djTagline: string;
  djVoicePitch: number;
  djVoiceRate: number;
  djSnippets: string[];
  kickPattern: number[]; // 16-step
  snarePattern: number[]; // 16-step
  hatPattern: number[]; // 16-step (>1 triggers crisp double hat roll)
  bassWave: OscillatorType;
  padWave: OscillatorType;
  padCutoff: number;
  tracks: RadioTrack[];
}

export interface RadioState {
  stationIndex: number;
  stationName: string;
  stationFrequency: string;
  tunedMhz: number;
  signalStrength: number; // 0..1
  stationBpm: number;
  stationGenre: string;
  stationGenreGroup: RadioStation['genreGroup'];
  stationColor: string;
  isSpotlight: boolean;
  trackIndex: number;
  trackTitle: string;
  trackArtist: string;
  trackNumber: number;
  trackCount: number;
  trackProgress: number; // 0..1
  isOff: boolean;
  isPlaying: boolean;
  beatEnergy: number; // 0..1
  bassEnergy: number; // 0..1
  midEnergy: number; // 0..1
  highEnergy: number; // 0..1
  djName: string;
  djTagline: string;
  djLine: string;
  djSpeaking: boolean;
  isTalkRadio: boolean;
  activeSpeaker: string;
  volume: number; // 0..1
  portable: boolean;
  trackIsCustom: boolean;
  trackIsAudioFile: boolean;
  mixBassBoostDb: number;
  mixFilterCutoff: number;
  spatialMode: 'dashboard' | 'portable_3d' | 'car_exterior_3d' | 'off';
  spatialDistance: number;
  cabinBassActive: boolean;
  speedFxLevel: number;
}

export const RADIO_STATIONS: RadioStation[] = [
  {
    id: 'ls_fm',
    name: 'VICE FM 98.3',
    frequency: '98.3 FM',
    freqMhz: 98.3,
    genre: 'SYNTHWAVE',
    genreGroup: 'SYNTHWAVE',
    color: '#ff5ec4',
    bpm: 114,
    isSpotlight: true,
    isSynthwave: true,
    djName: 'DJ NOVA',
    djTagline: 'Neony Ocean Drive i zachód słońca',
    djVoicePitch: 1.08,
    djVoiceRate: 1.04,
    djSnippets: [
      'Jedziesz przez Ocean Drive z DJ Novą w Vice FM 98.3 — niech neony płoną!',
      'Otwórz dach, odpal nitro i daj się poprowadzić analogowym brzmieniom nocy.',
      'Czysty synthwave Vice City na żywo prosto znad palmowej promenady!',
      'Złota godzina przechodzi w neonowy róż — podkręć bas i przejmij bulwar.',
    ],
    kickPattern:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snarePattern: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hatPattern:   [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0.9],
    bassWave: 'sawtooth',
    padWave: 'sawtooth',
    padCutoff: 1380,
    tracks: [
      {
        title: 'Sunset Highway',
        artist: 'Midnight Pulse',
        year: 1986,
        duration: 44,
        rootMidi: 45, // A2
        progression: [0, -4, -2, -5],
        bassPattern: [1,0.85,1,0.75, 1,0.8,1,0.75, 1,0.85,1,0.75, 1,0.8,0.9,0.85],
        arpPattern:  [12,19,24,19, 12,19,24,19, 12,19,24,19, 12,19,27,24],
        melody:      [12,null,15,null, 19,null,17,null, 15,null,12,null, 10,null,12,null],
        leadWave: 'sawtooth',
      },
      {
        title: 'Palm Boulevard',
        artist: 'Neon Coast',
        year: 1989,
        duration: 42,
        rootMidi: 48, // C3
        progression: [0, -3, -5, -7],
        bassPattern: [1,0.75,0.95,0.75, 1,0.75,0.95,0.7, 1,0.75,0.95,0.75, 1,0.7,0.9,0.8],
        arpPattern:  [12,15,19,24, 19,15,12,15, 12,15,19,24, 22,19,15,19],
        melody:      [12,15,null,19, 17,null,15,12, null,15,19,null, 22,null,19,17],
        leadWave: 'sawtooth',
      },
      {
        title: 'Pacific Glow',
        artist: 'Chrome Waves',
        year: 1987,
        duration: 44,
        rootMidi: 43, // G2
        progression: [0, -2, -5, -4],
        bassPattern: [1,0.8,0.9,0.8, 0.95,0.8,1,0.75, 1,0.8,0.9,0.8, 0.95,0.75,0.9,0.85],
        arpPattern:  [12,24,19,24, 15,24,19,24, 12,24,19,24, 17,24,22,19],
        melody:      [19,null,17,15, null,12,15,null, 19,null,22,null, 19,17,15,null],
        leadWave: 'triangle',
      },
      {
        title: 'Outrun 1988',
        artist: 'Laser Horizon',
        year: 1988,
        duration: 46,
        rootMidi: 41, // F2
        progression: [0, -4, 3, -2],
        bassPattern: [1,0.9,1,0.8, 1,0.85,1,0.8, 1,0.9,1,0.8, 1,0.85,1,0.95],
        arpPattern:  [12,19,15,24, 12,19,15,24, 12,19,17,24, 19,22,24,27],
        melody:      [19,null,24,null, 22,19,15,null, 17,null,19,22, 24,null,27,24],
        leadWave: 'sawtooth',
      },
      {
        title: 'Midnight VHS',
        artist: 'Arcade Runners',
        year: 1985,
        duration: 43,
        rootMidi: 44, // Ab2
        progression: [0, 3, -2, -5],
        bassPattern: [1,0.85,1,0.85, 1,0.8,0.95,0.8, 1,0.85,1,0.85, 1,0.8,0.95,0.9],
        arpPattern:  [12,15,19,24, 19,15,12,15, 14,17,22,26, 22,17,14,17],
        melody:      [24,null,22,19, null,15,19,null, 22,null,24,26, 24,22,19,null],
        leadWave: 'sawtooth',
      },
      {
        title: 'Neon Vice Drive',
        artist: 'Nightline 86',
        year: 1986,
        duration: 45,
        rootMidi: 43, // G2
        progression: [0, -4, -2, -5],
        bassPattern: [1,0.7,0.95,0.75, 1,0.8,1,0.7, 1,0.75,0.9,0.8, 1,0.85,1,0.9],
        arpPattern:  [12,15,19,22, 24,22,19,15, 12,19,24,27, 24,19,17,15],
        melody:      [24,null,19,22, 24,null,27,null, 24,22,19,null, 17,19,22,null],
        leadWave: 'sawtooth',
      },
      {
        title: 'Starlight Overpass',
        artist: 'Riviera Chrome',
        year: 1988,
        duration: 44,
        rootMidi: 46, // Bb2
        progression: [0, -3, 2, -5],
        bassPattern: [1,0.85,1,0.65, 1,0.8,0.95,0.75, 1,0.85,1,0.65, 1,0.9,0.85,0.95],
        arpPattern:  [12,17,19,24, 15,19,22,27, 12,19,24,29, 24,22,19,17],
        melody:      [19,null,22,24, null,27,24,22, 19,null,15,17, 19,null,22,null],
        leadWave: 'triangle',
      },
      {
        title: 'Miami Starlight',
        artist: 'Solaris 84',
        year: 1984,
        duration: 48,
        rootMidi: 45, // A2
        progression: [0, -5, -4, -2],
        bassPattern: [1,0.8,0.95,0.75, 1,0.8,0.95,0.8, 1,0.8,0.95,0.75, 1,0.85,1,0.9],
        arpPattern:  [12,19,24,27, 24,19,12,19, 14,21,26,29, 26,21,15,22],
        melody:      [24,null,27,24, 22,null,19,17, 19,null,22,24, 27,24,22,null],
        leadWave: 'sawtooth',
      },
      {
        title: 'Outrun Telemetry',
        artist: 'Kavinsky Coast',
        year: 1987,
        duration: 46,
        rootMidi: 43, // G2
        progression: [0, -3, -5, -2],
        bassPattern: [1,0.9,1,0.8, 1,0.85,1,0.75, 1,0.9,1,0.8, 1,0.9,0.95,1],
        arpPattern:  [12,24,19,24, 15,24,19,24, 17,24,22,24, 19,27,24,22],
        melody:      [19,22,null,24, 27,null,24,22, 19,17,null,15, 19,null,22,24],
        leadWave: 'sawtooth',
      },
    ],
  },
  {
    id: 'flashback_80s',
    name: 'FLASHBACK 80s',
    frequency: '102.7 FM',
    freqMhz: 102.7,
    genre: '80S POP',
    genreGroup: 'POP',
    color: '#ff9e2c',
    bpm: 118,
    is80sPop: true,
    djName: 'SUNNY VANCE',
    djTagline: 'Złote kasety i pastelowe hity lat 80.',
    djVoicePitch: 1.14,
    djVoiceRate: 1.06,
    djSnippets: [
      'Słuchasz Flashback 80s na 102.7 FM — samo złoto popu w klimacie Vice City!',
      'Wielkie fryzury, błyszczące syntezatory — opuść szyby wzdłuż Ocean Drive.',
      'Przewijamy kasetę do roku 1984 z Sunny Vance tylko w Flashback 80s!',
      'Ten kawałek sprawia, że każdy przejazd kabrioletem robi się o niebo lepszy.',
    ],
    kickPattern:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0.4,0],
    snarePattern: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0.35],
    hatPattern:   [0.6,0,1,0, 0.6,0,1,0, 0.6,0,1,0, 0.6,0,1,0.7],
    bassWave: 'sawtooth',
    padWave: 'triangle',
    padCutoff: 2150,
    tracks: [
      {
        title: 'Neon Heartbeat',
        artist: 'Velvet Shades',
        year: 1984,
        duration: 44,
        rootMidi: 48, // C3
        progression: [0, 5, 7, 5],
        bassPattern: [1,0,0.85,0, 1,0,0.85,0.7, 1,0,0.85,0, 1,0,0.9,0.75],
        melody:      [12,null,16,19, null,17,16,null, 14,null,16,19, 24,null,21,19],
        leadWave: 'triangle',
      },
      {
        title: 'Cassette Summer',
        artist: 'Marina Lights',
        year: 1985,
        duration: 42,
        rootMidi: 50, // D3
        progression: [0, -3, 2, -5],
        bassPattern: [1,0.7,0.9,0, 1,0,0.9,0.7, 1,0.7,0.9,0, 1,0,0.85,0.8],
        melody:      [19,null,19,17, 16,null,12,null, 14,16,null,19, 21,null,19,16],
        leadWave: 'square',
      },
      {
        title: 'Electric Paradise',
        artist: 'Coral Avenue',
        year: 1983,
        duration: 45,
        rootMidi: 45, // A2
        progression: [0, -5, -4, -2],
        bassPattern: [1,0,0.88,0.65, 1,0,0.88,0, 1,0,0.88,0.65, 1,0.7,0.95,0.8],
        melody:      [12,14,16,null, 19,null,16,14, 12,null,16,19, 21,19,16,null],
        leadWave: 'triangle',
      },
      {
        title: 'Midnight Convertible',
        artist: 'Skyline Girls',
        year: 1986,
        duration: 43,
        rootMidi: 47, // B2
        progression: [0, 5, -2, 3],
        bassPattern: [1,0.6,1,0, 0.9,0,1,0.65, 1,0.6,1,0, 0.9,0.7,1,0.8],
        melody:      [16,null,19,21, 19,16,null,14, 16,null,19,24, 23,21,19,null],
        leadWave: 'sawtooth',
      },
    ],
  },
  {
    id: 'kingston_bay',
    name: 'KINGSTON BAY',
    frequency: '90.5 FM',
    freqMhz: 90.5,
    genre: 'REGGAE',
    genreGroup: 'REGGAE',
    color: '#22e58b',
    bpm: 82,
    isReggae: true,
    djName: 'RAS ZION',
    djTagline: 'Głęboki nadmorski dub i relaks o zachodzie',
    djVoicePitch: 0.90,
    djVoiceRate: 0.94,
    djSnippets: [
      'Spokojny rejs z Kingston Bay 90.5 FM — poczuj ciepłą falę znad oceanu.',
      'Bez pośpiechu na promenadzie. Niech linia basu płynie równo w stronę zachodu.',
      'Pozdrowienia dla wszystkich kierowców łapiących bryzę na plaży Vice Beach!',
      'Zdejmij nogę z gazu, poczuj rytm i utrzymuj dobry klimat na trasie.',
    ],
    kickPattern:  [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0.45],
    snarePattern: [0,0,0,0, 0,0,0,0, 0.95,0,0,0, 0,0,0,0],
    hatPattern:   [0.7,0,0.9,0, 0.7,0,0.9,0, 0.7,0,0.9,0, 0.7,0,0.9,0.6],
    bassWave: 'triangle',
    padWave: 'triangle',
    padCutoff: 980,
    tracks: [
      {
        title: 'Ocean Breeze Dub',
        artist: 'Palm Roots',
        year: 1981,
        duration: 48,
        rootMidi: 43, // G2
        progression: [0, 0, -5, -2],
        bassPattern: [0,0,1,0, 0.85,0,0,0.75, 0.95,0,0,0.7, 0.85,0,0.8,0],
        swing: 0.16,
        melody:      [12,null,null,15, null,null,19,null, 17,null,15,null, null,12,null,null],
        leadWave: 'sine',
      },
      {
        title: 'Sunset Skank',
        artist: 'Coral Dub Collective',
        year: 1982,
        duration: 46,
        rootMidi: 45, // A2
        progression: [0, -2, -4, -2],
        bassPattern: [1,0,0,0.8, 0,0,0.9,0, 1,0,0,0.75, 0.8,0,0,0],
        swing: 0.18,
        melody:      [null,null,19,null, 17,null,15,null, 12,null,null,15, 17,null,15,null],
        leadWave: 'triangle',
      },
      {
        title: 'Boardwalk Rhythm',
        artist: 'Island Echo',
        year: 1980,
        duration: 47,
        rootMidi: 41, // F2
        progression: [0, 5, 0, 7],
        bassPattern: [0.95,0,0.8,0, 0,0,0.9,0.7, 0,0,1,0, 0.85,0,0,0.7],
        swing: 0.15,
        melody:      [12,null,16,null, null,19,16,null, 14,null,null,12, null,16,null,null],
        leadWave: 'sine',
      },
      {
        title: 'Midnight Tide',
        artist: 'Zion Coast',
        year: 1984,
        duration: 49,
        rootMidi: 40, // E2
        progression: [0, 3, -2, 0],
        bassPattern: [0,0,1,0, 0,0.85,0,0.75, 1,0,0,0, 0.8,0,0.9,0],
        swing: 0.17,
        melody:      [15,null,null,12, 10,null,12,null, null,null,15,17, 15,null,12,null],
        leadWave: 'triangle',
      },
    ],
  },
  {
    id: 'west_coast',
    name: 'WEST COAST BEATS',
    frequency: '93.5 FM',
    freqMhz: 93.5,
    genre: 'HIP-HOP',
    genreGroup: 'HIP-HOP',
    color: '#ffb830',
    bpm: 93,
    isSpotlight: true,
    isHipHop: true,
    djName: 'BIG TRAY',
    djTagline: 'Klasyczny puls Zachodniego Wybrzeża i bas 808',
    djVoicePitch: 0.78,
    djVoiceRate: 0.94,
    djSnippets: [
      'Tak jest, przy mikrofonie Big Tray — 93.5 West Coast Beats prosto z dzielnicy!',
      'Hydraulika skacze na Grove Street! Podkręć ten bas 808 na sam maks!',
      'Policja słyszy ten subwoofer nawet ze śmigłowca. Trzymaj styl na mieście.',
      'Prawdziwy klasyk Zachodniego Wybrzeża, gwizd G-funku i czysta energia krążownika.',
    ],
    kickPattern:  [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0.85],
    snarePattern: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hatPattern:   [1,0,1,0, 1,0,1,1.3, 1,0,1,0, 1,1.3,1,0.7],
    bassWave: 'triangle',
    padWave: 'sine',
    padCutoff: 840,
    tracks: [
      {
        title: 'Lowrider Cruise',
        artist: 'Vinewood Crew',
        year: 1995,
        duration: 44,
        rootMidi: 40, // E2
        progression: [0, 0, -2, -4],
        bassPattern: [1,0,0,0.8, 0,0,1,0, 0,0,0.95,0, 0.75,0,0,0.85],
        melody:      [24,null,27,null, 24,null,22,null, 19,null,null,22, 24,null,null,null],
        subGlide: true,
        swing: 0.16,
        leadWave: 'sine',
      },
      {
        title: 'Golden Hour Bounce',
        artist: 'LS Beats',
        year: 1998,
        duration: 40,
        rootMidi: 42, // F#2
        progression: [0, -3, -2, 0],
        bassPattern: [1,0,0.85,0, 0,0,0.95,0, 1,0,0,0.75, 0,0.85,0,0],
        melody:      [19,null,null,22, 24,null,22,null, 19,17,null,15, 19,null,null,null],
        subGlide: true,
        swing: 0.18,
        leadWave: 'triangle',
      },
      {
        title: 'Downtown Hustle',
        artist: 'Southside',
        year: 2001,
        duration: 42,
        rootMidi: 38, // D2
        progression: [0, -4, -2, -5],
        bassPattern: [1,0,0,0, 0.75,0,1,0, 0,0,0.85,0.65, 0,0,0.95,0],
        melody:      [22,null,24,null, 27,24,null,22, null,19,null,22, 24,null,19,null],
        subGlide: true,
        swing: 0.14,
        leadWave: 'square',
      },
      {
        title: 'Boulevard Hydraulics',
        artist: 'Compton Ghost',
        year: 1996,
        duration: 43,
        rootMidi: 39, // Eb2
        progression: [0, -2, -5, -4],
        bassPattern: [1,0,0,0.8, 0,0.9,0,0, 1,0,0.75,0, 0,0,0.95,0],
        melody:      [27,null,null,24, 22,null,24,27, null,24,22,null, 19,null,22,null],
        subGlide: true,
        swing: 0.17,
        leadWave: 'sine',
      },
      {
        title: 'Sunset Block Party',
        artist: 'Grove Collective',
        year: 1999,
        duration: 42,
        rootMidi: 41, // F2
        progression: [0, -5, -2, 3],
        bassPattern: [1,0,0.7,0, 0,0,0.9,0.6, 1,0,0,0.85, 0,0.75,0,0.9],
        melody:      [19,22,null,24, null,19,17,null, 15,null,19,22, 24,null,19,null],
        subGlide: true,
        swing: 0.15,
        leadWave: 'square',
      },
      {
        title: 'Crenshaw 808',
        artist: 'South Central Wax',
        year: 1994,
        duration: 46,
        rootMidi: 40, // E2
        progression: [0, -3, -5, -2],
        bassPattern: [1,0,0,0.85, 0,0,0.95,0, 1,0,0.7,0, 0.85,0,0,0.9],
        melody:      [24,null,22,19, null,24,27,24, 22,null,19,15, 19,null,22,null],
        subGlide: true,
        swing: 0.17,
        leadWave: 'sine',
      },
      {
        title: 'Pacific Lowlife',
        artist: 'G-Funk Syndicate',
        year: 1997,
        duration: 45,
        rootMidi: 43, // G2
        progression: [0, 3, -2, -4],
        bassPattern: [1,0,0.75,0, 0,0.85,0,0, 1,0,0,0.8, 0,0.85,0.7,0.9],
        melody:      [27,24,null,22, 19,null,22,24, null,27,24,22, 19,null,null,22],
        subGlide: true,
        swing: 0.16,
        leadWave: 'sine',
      },
    ],
  },
  {
    id: 'southside_808',
    name: 'SOUTHSIDE 808',
    frequency: '96.7 FM',
    freqMhz: 96.7,
    genre: 'TRAP 808',
    genreGroup: 'TRAP',
    color: '#ff8a24',
    bpm: 134,
    isSpotlight: true,
    isHipHop: true,
    isTrap: true,
    djName: 'RICO FLEX',
    djTagline: 'Ciężkie 808, szybkie hi-haty i trapowe hymny',
    djVoicePitch: 0.84,
    djVoiceRate: 1.05,
    djSnippets: [
      'Rico Flex w 96.7 Southside 808 — najcięższy trapowy bas w całym mieście!',
      'Ten numer trzęsie szybami w centrum! Pędź autostradą w rytmie trapu.',
      'Szybkie hi-haty i potężny sub-bas prosto z nocnego studia na południu miasta.',
      'Zostaw pościg w lusterku wstecznym i rozkręć radio w aucie na maksimum!',
    ],
    kickPattern:  [1,0,0,0.85, 0,0,0,0, 1,0,1,0, 0,0,0.8,0],
    snarePattern: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0.35],
    hatPattern:   [1,0.8,1,1.65, 1,0.7,1.5,1, 1,0.8,1.75,1, 1,1.6,1,1.85],
    bassWave: 'sine',
    padWave: 'triangle',
    padCutoff: 780,
    tracks: [
      {
        title: 'Midnight 808s',
        artist: 'Metro LS',
        year: 2024,
        duration: 42,
        rootMidi: 37, // C#2
        progression: [0, 0, -5, -4],
        bassPattern: [1,0,0,0.9, 0,0,0,0, 1,0,0.9,0, 0,0,0.85,0],
        melody:      [24,null,27,null, 24,null,23,null, 19,null,null,23, 24,null,19,null],
        subGlide: true,
        leadWave: 'triangle',
      },
      {
        title: 'Chrome Hydraulics',
        artist: '213 Syndicate',
        year: 2023,
        duration: 40,
        rootMidi: 38, // D2
        progression: [0, -3, -5, -2],
        bassPattern: [1,0,0.85,0, 0,0,0,0.7, 1,0,0,0, 0.9,0,0.8,0],
        melody:      [19,null,22,24, null,22,19,null, 15,null,19,null, 22,19,17,null],
        subGlide: true,
        leadWave: 'sawtooth',
      },
      {
        title: 'Vinewood Cipher',
        artist: 'Killa B',
        year: 2025,
        duration: 44,
        rootMidi: 36, // C2
        progression: [0, -2, -4, -5],
        bassPattern: [1,0,0,0.9, 0,0.75,0,0, 1,0,0.9,0, 0,0,0.8,0.65],
        melody:      [24,null,24,27, null,24,22,null, 19,null,22,null, 24,null,27,null],
        subGlide: true,
        leadWave: 'sine',
      },
      {
        title: 'Penthouse Drip',
        artist: 'Young Marina',
        year: 2025,
        duration: 41,
        rootMidi: 40, // E2
        progression: [0, -5, -4, -7],
        bassPattern: [1,0,0,0.92, 0,0,0.78,0, 1,0,0,0.88, 0,0.75,0.9,0],
        melody:      [24,27,null,24, 22,null,19,null, 24,null,27,31, 27,null,24,null],
        subGlide: true,
        leadWave: 'triangle',
      },
      {
        title: 'Chrome Boulevard',
        artist: '808 Cartel',
        year: 2025,
        duration: 44,
        rootMidi: 36, // C2
        progression: [0, 1, -4, -2],
        bassPattern: [1,0,0,0.92, 0,0,0.85,0, 1,0,0.9,0, 0,0,0.88,0.75],
        melody:      [24,null,27,25, 24,null,19,22, 24,null,25,27, 24,null,19,null],
        subGlide: true,
        leadWave: 'triangle',
      },
      {
        title: 'Nightcrawler 808',
        artist: 'Vinewood Ghost',
        year: 2026,
        duration: 43,
        rootMidi: 39, // Eb2
        progression: [0, -2, -5, -4],
        bassPattern: [1,0,0.85,0, 0,0.8,0,0, 1,0,0,0.9, 0.8,0,0.85,0],
        melody:      [19,24,null,27, 25,24,null,19, 22,null,24,27, 24,null,22,null],
        subGlide: true,
        leadWave: 'sawtooth',
      },
    ],
  },
  {
    id: 'night_trap',
    name: 'NIGHT TRAP 99.9',
    frequency: '99.9 FM',
    freqMhz: 99.9,
    genre: 'DARK TRAP',
    genreGroup: 'TRAP',
    color: '#a855f7',
    bpm: 142,
    isSpotlight: true,
    isHipHop: true,
    isTrap: true,
    djName: 'MC KRONOS',
    djTagline: 'Mroczne basy 808, dzwonki i nocny phonk',
    djVoicePitch: 0.79,
    djVoiceRate: 1.04,
    djSnippets: [
      'Night Trap 99.9 — mroczny trap, szybkie bity i ciężki sub-bas na nocny przelot!',
      'Przełącz na kolejny numer, gdy prujesz Neonowym Bulwarem z gazem w podłodze.',
      'MC Kronos wita wszystkich nocnych kierowców i fanów ciężkiego basu!',
      'Bez litości dla głośników — niech asfalt drży od niskich tonów!',
    ],
    kickPattern:  [1,0,0,0.9, 0,0,1,0, 0,0,1,0, 0,0.8,0,0.7],
    snarePattern: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0.4,0],
    hatPattern:   [1,1.5,1,1.8, 1,0.8,1.6,1, 1.5,1,1.85,1, 1.45,1,1.75,1.9],
    bassWave: 'sine',
    padWave: 'sawtooth',
    padCutoff: 690,
    tracks: [
      {
        title: 'Neon Cartel',
        artist: 'Phantom 808',
        year: 2025,
        duration: 39,
        rootMidi: 36, // C2
        progression: [0, 1, -4, -5],
        bassPattern: [1,0,0,0.95, 0,0,1,0, 0,0,0.9,0, 0,0.85,0,0.75],
        melody:      [24,null,25,24, 19,null,24,null, 27,null,25,24, 19,null,18,null],
        subGlide: true,
        leadWave: 'triangle',
      },
      {
        title: 'Blackout Drive',
        artist: 'Noir Syndicate',
        year: 2025,
        duration: 42,
        rootMidi: 38, // D2
        progression: [0, -2, -5, 1],
        bassPattern: [1,0,0.9,0, 0,0,0.85,0, 1,0,0,0.9, 0.8,0,0.85,0],
        melody:      [24,27,24,null, 22,null,19,22, 24,null,27,29, 27,24,22,null],
        subGlide: true,
        leadWave: 'sawtooth',
      },
      {
        title: 'Grove Street Phonk',
        artist: 'Kuro & Blaze',
        year: 2024,
        duration: 38,
        rootMidi: 35, // B1
        progression: [0, 0, -2, -4],
        bassPattern: [1,0,0,0.9, 0,0.85,0,0, 1,0,0.9,0, 0.75,0,0.85,0],
        melody:      [19,null,24,25, 24,19,null,17, 19,null,24,null, 25,24,19,null],
        subGlide: true,
        leadWave: 'triangle',
      },
      {
        title: 'Turbo Sub-Bass',
        artist: 'Apex 808',
        year: 2026,
        duration: 40,
        rootMidi: 37, // C#2
        progression: [0, -4, -5, -1],
        bassPattern: [1,0,0,0.95, 0,0,1,0, 0.8,0,1,0, 0,0.9,0,0.8],
        melody:      [24,null,27,24, null,23,19,null, 24,27,31,null, 27,24,23,null],
        subGlide: true,
        leadWave: 'square',
      },
    ],
  },
  {
    id: 'palm_coast',
    name: 'PALM COAST RADIO',
    frequency: '104.1 FM',
    freqMhz: 104.1,
    genre: 'TROPICAL HOUSE',
    genreGroup: 'CHILL',
    color: '#2ee6d6',
    bpm: 104,
    isTropicalHouse: true,
    djName: 'KAPITAN KIRA',
    djTagline: 'Nadmorski groove i ciepłe fale',
    djVoicePitch: 1.18,
    djVoiceRate: 1.0,
    djSnippets: [
      'Aloha Vice City! Kapitan Kira nadaje na żywo z molo przy Ocean Beach.',
      'Złoty zachód czy ciepły tropikalny deszcz — Palm Coast Radio zawsze trzyma luz.',
      'Pozdrowienia dla każdego pod palmami na 104.1 FM Tropical House!',
      'Weź głęboki oddech, podkręć marimby i suniemy wzdłuż wybrzeża.',
    ],
    kickPattern:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snarePattern: [0,0,0,0, 0.85,0,0,0, 0,0,0,0, 0.85,0,0.25,0],
    hatPattern:   [0,0,0.9,0, 0,0,0.9,0.4, 0,0,0.9,0, 0,0.3,0.9,0.5],
    bassWave: 'triangle',
    padWave: 'sine',
    padCutoff: 1320,
    tracks: [
      {
        title: 'Ocean Breeze',
        artist: 'Coral Sun',
        year: 2022,
        duration: 44,
        rootMidi: 48, // C3
        progression: [0, 5, 7, 4],
        bassPattern: [1,0,0,0.75, 0,0,0.85,0, 1,0,0,0.7, 0,0.5,0.85,0],
        melody: [16,null,19,null, 24,null,23,19, null,16,19,null, 21,null,19,16],
        swing: 0.08,
        leadWave: 'triangle',
      },
      {
        title: 'Coral Sunset',
        artist: 'Malibu Palms',
        year: 2023,
        duration: 42,
        rootMidi: 46, // Bb2
        progression: [0, -3, 4, 2],
        bassPattern: [1,0,0.65,0, 0,0.75,0,0.55, 1,0,0.65,0, 0,0.75,0.85,0],
        melody: [19,null,24,null, 23,null,19,null, 16,19,null,21, 19,null,16,null],
        swing: 0.08,
        leadWave: 'sine',
      },
      {
        title: 'Lagoon Nights',
        artist: 'Vice Breeze',
        year: 2024,
        duration: 46,
        rootMidi: 45, // A2
        progression: [0, 3, 7, 5],
        bassPattern: [1,0,0,0.8, 0,0,0.85,0, 1,0,0.55,0, 0.75,0,0.8,0],
        melody: [19,24,null,23, 19,null,16,null, 19,null,21,24, 23,null,19,null],
        swing: 0.07,
        leadWave: 'triangle',
      },
      {
        title: 'Sunset Cabana',
        artist: 'Flamingo Coast',
        year: 2025,
        duration: 45,
        rootMidi: 50, // D3
        progression: [0, -5, -3, -7],
        bassPattern: [1,0,0.7,0, 0,0,0.9,0, 1,0,0,0.75, 0,0.65,0.85,0],
        melody: [24,null,21,19, null,16,19,21, 24,null,26,null, 24,21,19,null],
        swing: 0.09,
        leadWave: 'sine',
      },
    ],
  },
  {
    id: 'xtream',
    name: 'RADIO X-TREAM',
    frequency: '107.9 FM',
    freqMhz: 107.9,
    genre: 'CYBER SYNTH',
    genreGroup: 'SYNTHWAVE',
    color: '#3ee6ff',
    bpm: 128,
    isSpotlight: true,
    isSynthwave: true,
    djName: 'KRYPTIX',
    djTagline: 'Wysokie napięcie, darksynth i hymny ucieczek',
    djVoicePitch: 0.92,
    djVoiceRate: 1.12,
    djSnippets: [
      'Sygnał złapany na 107.9 Radio X-Tream. Uwaga: ekstremalne obroty przed tobą!',
      'Pięć gwiazdek na radarze? Jeszcze lepiej! Ten drop doda paliwa twojej ucieczce.',
      'Kryptix nadaje z samego centrum miasta. Odpal nitro właśnie teraz!',
      'Szybsze bity, neonowe zakręty i zero wahania.',
    ],
    kickPattern:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snarePattern: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hatPattern:   [0,1,1,1, 0,1,1,1, 0,1,1,1, 0,1,1,1],
    bassWave: 'sawtooth',
    padWave: 'sawtooth',
    padCutoff: 1550,
    tracks: [
      {
        title: 'Turbo Drift',
        artist: 'Voltage XR',
        year: 2024,
        duration: 36,
        rootMidi: 41, // F2
        progression: [0, -2, 3, 1],
        bassPattern: [1,0.7,1,0.7, 1,0.7,1,0.8, 1,0.7,1,0.7, 1,0.8,1,0.9],
        arpPattern:  [12,15,19,24, 12,15,19,24, 12,17,22,24, 15,19,22,27],
        melody: [12,null,12,15, 19,null,17,15, 12,null,15,17, 19,22,19,15],
        leadWave: 'sawtooth',
      },
      {
        title: 'Midnight Pursuit',
        artist: 'Siren Club',
        year: 2023,
        duration: 40,
        rootMidi: 45, // A2
        progression: [0, 3, -2, -4],
        bassPattern: [0,1,0,1, 0,1,0,1, 0,1,0,1, 0.8,1,0.9,1],
        arpPattern:  [12,19,24,19, 15,19,24,19, 12,17,22,17, 14,19,24,19],
        melody: [19,19,null,22, 24,null,22,19, 17,null,15,17, 19,null,24,null],
        leadWave: 'square',
      },
      {
        title: 'Nitro Horizon',
        artist: 'Hyperdrive',
        year: 2025,
        duration: 38,
        rootMidi: 43, // G2
        progression: [0, -5, -4, -2],
        bassPattern: [1,0.6,1,0, 1,0.6,1,0.8, 1,0.6,1,0, 1,0.9,0.8,1],
        arpPattern:  [12,24,19,15, 12,24,19,15, 12,24,19,17, 15,24,22,19],
        melody: [15,19,22,null, 24,22,19,null, 15,17,19,22, 24,null,27,24],
        leadWave: 'sawtooth',
      },
      {
        title: 'Laser Interceptor',
        artist: 'Chrome Pulse',
        year: 2026,
        duration: 39,
        rootMidi: 40, // E2
        progression: [0, -4, -2, 3],
        bassPattern: [1,0.75,1,0.75, 1,0.8,1,0.85, 1,0.75,1,0.75, 1,0.85,1,0.95],
        arpPattern:  [12,19,24,27, 12,19,24,27, 14,21,26,24, 15,22,27,24],
        melody: [24,null,22,19, 15,null,19,22, 24,null,27,24, 22,19,15,null],
        leadWave: 'sawtooth',
      },
      {
        title: 'Apex Velocity',
        artist: 'Overdrive X',
        year: 2025,
        duration: 39,
        rootMidi: 38, // D2
        progression: [0, -4, 3, -2],
        bassPattern: [1,0.85,1,0.6, 1,0.9,1,0.75, 1,0.85,1,0.6, 1,0.95,0.85,1],
        arpPattern:  [12,15,19,24, 14,17,22,26, 15,19,24,27, 19,22,27,29],
        melody:      [24,27,24,null, 22,24,19,null, 17,19,22,24, 27,null,29,27],
        leadWave: 'sawtooth',
      },
      {
        title: 'Chrome Phantom',
        artist: 'Vector 99',
        year: 2026,
        duration: 40,
        rootMidi: 44, // Ab2
        progression: [0, -5, -2, -4],
        bassPattern: [1,0.65,1,0.85, 0.9,0.65,1,0.8, 1,0.65,1,0.85, 1,0.9,0.95,1],
        arpPattern:  [12,24,15,27, 12,24,19,24, 14,26,17,24, 15,27,22,24],
        melody:      [27,null,24,22, 19,22,24,null, 15,19,22,null, 24,22,19,15],
        leadWave: 'square',
      },
      {
        title: 'Synthblade Pursuit',
        artist: 'Neon Interceptor',
        year: 2026,
        duration: 42,
        rootMidi: 41, // F2
        progression: [0, -2, -5, -4],
        bassPattern: [1,0.85,1,0.75, 1,0.8,1,0.85, 1,0.85,1,0.75, 1,0.9,1,0.95],
        arpPattern:  [12,15,19,24, 27,24,19,15, 12,17,22,24, 27,24,22,19],
        melody:      [24,null,27,29, 27,24,22,null, 19,22,24,null, 27,24,22,19],
        leadWave: 'sawtooth',
      },
    ],
  },
  {
    id: 'vinewood_rock',
    name: 'VINEWOOD ROCK',
    frequency: '101.7 FM',
    freqMhz: 101.7,
    genre: 'CLASSIC ROCK',
    genreGroup: 'ROCK',
    color: '#ff6242',
    bpm: 118,
    isRock: true,
    djName: "BRUCE 'AXE' VANCE",
    djTagline: 'Głośne gitary i autostrady przez kanion',
    djVoicePitch: 0.72,
    djVoiceRate: 0.98,
    djSnippets: [
      'Bruce Axe Vance rozrywa fale eteru w 101.7 Vinewood Rock!',
      'Nic nie przebije ryku V8 i przesterowanych gitar na trasie przez kanion.',
      'Ten kawałek leci dla wszystkich skaczących z ramp kaskaderskich w mieście!',
      'Zapnij skórzaną kurtkę i wciśnij pedał gazu do samej podłogi!',
    ],
    kickPattern:  [1,0,0,0, 0,0,1,0, 1,0,1,0, 0,0,0,0],
    snarePattern: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    hatPattern:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
    bassWave: 'sawtooth',
    padWave: 'square',
    padCutoff: 980,
    tracks: [
      {
        title: 'Mulholland Highway',
        artist: 'Iron Canyons',
        year: 1979,
        duration: 42,
        rootMidi: 40, // E2
        progression: [0, 5, 7, 3],
        bassPattern: [1,0,1,0.7, 1,0,1,0.6, 1,0,1,0.8, 1,0.7,0.9,0.8],
        melody: [12,12,15,null, 19,17,15,null, 12,15,19,22, 19,null,15,12],
        leadWave: 'sawtooth',
      },
      {
        title: 'Sunset Riot',
        artist: 'The Overdrives',
        year: 1984,
        duration: 39,
        rootMidi: 45, // A2
        progression: [0, -2, -5, -2],
        bassPattern: [1,0.6,1,0, 1,0.6,1,0.6, 1,0.7,1,0, 1,0.8,1,0.9],
        melody: [19,null,19,22, 24,22,19,17, 15,null,17,19, 17,15,12,null],
        leadWave: 'square',
      },
      {
        title: 'Chrome V8',
        artist: 'Desert Thunder',
        year: 1977,
        duration: 44,
        rootMidi: 43, // G2
        progression: [0, 3, 5, 2],
        bassPattern: [1,0,0.8,0.8, 1,0,0.8,0, 1,0,0.8,0.8, 1,0.7,0.8,0.9],
        melody: [12,15,17,19, null,17,15,12, 19,null,22,19, 17,15,12,null],
        leadWave: 'sawtooth',
      },
    ],
  },
  {
    id: 'ocean_chill',
    name: 'OCEAN CHILL',
    frequency: '88.7 FM',
    freqMhz: 88.7,
    genre: 'LO-FI',
    genreGroup: 'CHILL',
    color: '#5ee68a',
    bpm: 78,
    djName: 'LUNA BAY',
    djTagline: 'Późnonocny winyl i miejski deszcz',
    djVoicePitch: 1.04,
    djVoiceRate: 0.9,
    djSnippets: [
      'Witamy z powrotem w 88.7 Ocean Chill z Luną Bay. Zwolnij na chwilę.',
      'Deszcz na przedniej szybie, światła miasta rozmyte w złocie — po prostu słuchaj.',
      'Żaden pościg nie popsuje tego tempa. Spokojne akordy aż do samego świtu.',
      'Trzeszczący winyl, ciepły szum taśmy i ciche ulice po północy.',
    ],
    kickPattern:  [1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0],
    snarePattern: [0,0,0,0, 0.7,0,0,0, 0,0,0,0, 0.7,0,0,0],
    hatPattern:   [0,0,0.5,0, 0,0,0.5,0, 0,0,0.5,0, 0,0,0.5,0.4],
    bassWave: 'sine',
    padWave: 'triangle',
    padCutoff: 620,
    tracks: [
      {
        title: 'Del Perro Waves',
        artist: 'Sea Breeze',
        year: 2021,
        duration: 48,
        rootMidi: 48, // C3
        progression: [0, -3, -5, -7],
        bassPattern: [0.9,0,0,0, 0,0,0.6,0, 0.8,0,0,0, 0,0,0,0],
        melody: [12,null,null,15, null,19,null,null, 17,null,15,null, 12,null,null,null],
        swing: 0.14,
        leadWave: 'sine',
      },
      {
        title: 'Amber Dusk',
        artist: 'Soft Tide',
        year: 2022,
        duration: 46,
        rootMidi: 46, // Bb2
        progression: [0, -5, -3, -2],
        bassPattern: [0.85,0,0,0, 0.4,0,0,0, 0.8,0,0,0, 0,0,0.5,0],
        melody: [19,null,15,null, 12,null,null,15, 17,null,null,12, 10,null,null,null],
        swing: 0.14,
        leadWave: 'triangle',
      },
      {
        title: 'Sand & Static',
        artist: 'Driftwood',
        year: 2023,
        duration: 45,
        rootMidi: 44, // Ab2
        progression: [0, -2, -4, -5],
        bassPattern: [0.9,0,0,0, 0,0,0,0, 0.75,0,0,0, 0.4,0,0,0],
        melody: [15,null,19,null, 17,null,12,null, null,15,null,19, 17,null,null,null],
        swing: 0.14,
        leadWave: 'sine',
      },
    ],
  },
  {
    id: 'radio_mirror',
    name: 'MIRROR PARK FM',
    frequency: '95.1 FM',
    freqMhz: 95.1,
    genre: 'INDIE DANCE',
    genreGroup: 'ROCK',
    color: '#c278ff',
    bpm: 116,
    isSynthwave: true,
    djName: 'EZRA K.',
    djTagline: 'Koneserzy winylu i nocni kierowcy',
    djVoicePitch: 0.96,
    djVoiceRate: 1.02,
    djSnippets: [
      'Mirror Park FM 95.1 — wyselekcjonowane kawałki zanim sportowe fury stały się modne.',
      'Złap mrożoną kawę i wybierz się na wieczorny rejs Wschodnim Bulwarem.',
      'Analogowe syntezatory, chrupiący bas i bezpretensjonalny miejski styl.',
      'Ten numer usłyszałeś jako pierwszy właśnie tutaj, w Mirror Park.',
    ],
    kickPattern:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snarePattern: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hatPattern:   [0,0,1,0, 0,1,1,0, 0,0,1,0, 0,1,1,1],
    bassWave: 'sawtooth',
    padWave: 'triangle',
    padCutoff: 1240,
    tracks: [
      {
        title: 'Vinyl Reflections',
        artist: 'Echo District',
        year: 2016,
        duration: 41,
        rootMidi: 47, // B2
        progression: [0, -3, -5, -2],
        bassPattern: [1,0,0.8,0, 1,0.5,0,0.7, 1,0,0.8,0, 1,0.5,0.8,0],
        melody: [12,null,15,19, 17,null,15,null, 12,15,null,19, 22,19,17,null],
        leadWave: 'triangle',
      },
      {
        title: 'Neon Coffeehouse',
        artist: 'Cassette Kids',
        year: 2018,
        duration: 43,
        rootMidi: 43, // G2
        progression: [0, 5, 3, -2],
        bassPattern: [1,0.5,0.8,0, 1,0,0.7,0.5, 1,0.5,0.8,0, 1,0,0.7,0.8],
        melody: [19,17,15,null, 12,null,15,17, 19,null,22,null, 19,15,12,null],
        leadWave: 'square',
      },
      {
        title: 'Eastside Static',
        artist: 'Polaroid Club',
        year: 2019,
        duration: 39,
        rootMidi: 45, // A2
        progression: [0, 3, -2, -4],
        bassPattern: [1,0,1,0, 0.7,0,1,0.5, 1,0,1,0, 0.7,0.5,0.9,0],
        melody: [15,null,19,22, 19,null,15,null, 12,15,17,null, 19,17,15,null],
        leadWave: 'sawtooth',
      },
    ],
  },
  {
    id: 'chatter_xr',
    name: 'CHATTER XR',
    frequency: '106.5 FM',
    freqMhz: 106.5,
    genre: 'TALK RADIO',
    genreGroup: 'TALK',
    color: '#38bdf8',
    bpm: 78,
    isTalkRadio: true,
    talkLang: 'pl-PL',
    djName: 'LAZLOW K.',
    djTagline: 'Nocne telefony słuchaczy i miejska satyra',
    djVoicePitch: 0.94,
    djVoiceRate: 1.04,
    djSnippets: [
      'Słuchasz 106.5 Chatter XR, gdzie opinie są głośne, a fakty opcjonalne.',
      'Linie są otwarte — powiedz nam, dlaczego właśnie przeciąłeś cztery pasy bez kierunkowskazu.',
      'Audycję wspiera HyperKawa: sen to spisek wymyślony przez producentów materacy.',
      'Trzymaj ręce na kierownicy i boleśnie niskie oczekiwania, Grand Marina.',
    ],
    kickPattern:  [0.45,0,0,0, 0,0,0,0, 0.35,0,0,0, 0,0,0,0],
    snarePattern: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0.28,0,0,0],
    hatPattern:   [0,0,0.22,0, 0,0,0.22,0, 0,0,0.22,0, 0,0,0.25,0],
    bassWave: 'sine',
    padWave: 'triangle',
    padCutoff: 460,
    tracks: [
      {
        title: 'Dlaczego każdy jeździ supersamochodem',
        artist: 'Telefony na żywo',
        year: 2026,
        duration: 52,
        rootMidi: 43,
        progression: [0, -2, -5, -7],
        bassPattern: [0.38,0,0,0, 0,0,0,0, 0.28,0,0,0, 0,0,0,0],
        melody: [null,null,null,null, null,null,null,null, 12,null,null,null, null,null,15,null],
        leadWave: 'sine',
        talkScript: [
          { speaker: 'LAZLOW K.', text: 'Witamy z powrotem w Chatter XR! Pierwszy słuchacz — dlaczego każdy wyjazd po zakupy wygląda jak wyścig uliczny?', pitch: 0.94, rate: 1.04 },
          { speaker: 'SŁUCHACZ: TONY', text: 'Stary, kupiłem coupe z podwójnym turbo po to, żeby stać w korku i słuchać podcastów w luksusie.', pitch: 0.78, rate: 1.1, isCaller: true },
          { speaker: 'LAZLOW K.', text: 'Szczerze, to brzmi jak spełnienie marzeń. Używasz chociaż kierunkowskazu?', pitch: 0.95, rate: 1.05 },
          { speaker: 'SŁUCHACZ: TONY', text: 'Kierunkowskazu? Żeby konkurencja znała mój następny ruch? Nigdy w życiu.', pitch: 0.79, rate: 1.12, isCaller: true },
          { speaker: 'SPONSOR', text: 'Masz dość parkowania równoległego? Po prostu kup dwa miejsca parkingowe z Kredytem Apex.', pitch: 1.18, rate: 1.08 },
        ],
      },
      {
        title: 'Rzemieślniczy hot-dog za 14 dolarów',
        artist: 'Gorąca Linia Konsumenta',
        year: 2026,
        duration: 50,
        rootMidi: 45,
        progression: [0, -4, -2, -5],
        bassPattern: [0.34,0,0,0, 0,0,0,0, 0.3,0,0,0, 0,0,0,0],
        melody: [null,null,null,null, 12,null,null,null, null,null,null,null, 10,null,null,null],
        leadWave: 'sine',
        talkScript: [
          { speaker: 'LAZLOW K.', text: 'Food truck w centrum właśnie policzył czternaście dolarów za hot-doga z mgiełką truflową. Co o tym myślicie?', pitch: 0.94, rate: 1.03 },
          { speaker: 'SŁUCHACZKA: MAJA', text: 'Podali go na drewnianej desce bez serwetek, a kucharz patrzył na mnie, dopóki nie dałam dwudziestu procent napiwku.', pitch: 1.24, rate: 1.06, isCaller: true },
          { speaker: 'LAZLOW K.', text: 'Był chociaż dobry?', pitch: 0.92, rate: 1.02 },
          { speaker: 'SŁUCHACZKA: MAJA', text: 'Smakował jak mokra gąbka z profilem na portalu biznesowym.', pitch: 1.24, rate: 1.08, isCaller: true },
          { speaker: 'LAZLOW K.', text: 'Brutalne. Trzeci słuchaczu, zostań na linii po krótkiej przerwie!', pitch: 0.95, rate: 1.06 },
        ],
      },
      {
        title: 'Korki, wybuchy i dobra aura',
        artist: 'Godzina Relaksu',
        year: 2026,
        duration: 48,
        rootMidi: 41,
        progression: [0, -2, -4, -2],
        bassPattern: [0.32,0,0,0, 0,0,0,0, 0.25,0,0,0, 0,0,0,0],
        melody: [12,null,null,null, null,null,null,null, 15,null,null,null, null,null,null,null],
        leadWave: 'triangle',
        talkScript: [
          { speaker: 'LAZLOW K.', text: 'Dziś nasz guru relaksu wyjaśnia, jak zachować spokój podczas pięciogwiazdkowego pościgu policyjnego.', pitch: 0.93, rate: 1.02 },
          { speaker: 'SŁUCHACZ: SAGE', text: 'Gdy syreny otoczą twoje auto, zrób wdech przez cztery sekundy, wydech i zrzuć winę na wsteczny bieg Merkurego.', pitch: 1.15, rate: 0.95, isCaller: true },
          { speaker: 'LAZLOW K.', text: 'A czy Merkury zapłaci też za mój wgnieciony zderzak?', pitch: 0.95, rate: 1.06 },
          { speaker: 'SŁUCHACZ: SAGE', text: 'Tylko jeśli ustawisz kryształ na desce rozdzielczej dokładnie obok przycisku nitro.', pitch: 1.16, rate: 0.96, isCaller: true },
        ],
      },
      {
        title: 'Nocne wyznania z Mariny',
        artist: 'Po Godzinach',
        year: 2026,
        duration: 50,
        rootMidi: 40,
        progression: [0, 3, -2, -4],
        bassPattern: [0.35,0,0,0, 0,0,0,0, 0.26,0,0,0, 0,0,0,0],
        melody: [null,null,null,null, null,null,null,null, 15,null,null,null, 12,null,null,null],
        leadWave: 'sine',
        talkScript: [
          { speaker: 'LAZLOW K.', text: 'Na wybrzeżu już późno, a Nocne Wyznania lecą na żywo. Słuchaczu, jaki jest twój sekret?', pitch: 0.92, rate: 1.0 },
          { speaker: 'SŁUCHACZ: DAREK', text: 'Powiedziałem szefowi, że pracuję zdalnie z gór, a tak naprawdę stoję na promenadzie i jem nachosy.', pitch: 0.82, rate: 1.07, isCaller: true },
          { speaker: 'LAZLOW K.', text: 'Szacunek. Jakieś śmigłowce w pobliżu?', pitch: 0.95, rate: 1.06 },
          { speaker: 'SŁUCHACZ: DAREK', text: 'Tylko mewy oceniające moje życiowe wybory. Dobranoc, miasto!', pitch: 0.82, rate: 1.09, isCaller: true },
        ],
      },
    ],
  },
  {
    id: 'coast_truth',
    name: 'COAST TRUTH',
    frequency: '91.3 FM',
    freqMhz: 91.3,
    genre: 'WIADOMOŚCI',
    genreGroup: 'TALK',
    color: '#a78bfa',
    bpm: 84,
    isTalkRadio: true,
    talkLang: 'pl-PL',
    djName: 'MARA VANCE',
    djTagline: 'Gorące pościgi, plotki i nocny wywiad',
    djVoicePitch: 1.12,
    djVoiceRate: 1.05,
    djSnippets: [
      'Coast Truth 91.3 FM — zadajemy pytania, obok których ratusz wolałby, żebyś przejechał bez zatrzymania.',
      'Skanery śmigłowców rozgrzewają się nad centrum. Trzymaj radio nastawione właśnie tutaj.',
      'Źródła z okolic Skyportu twierdzą, że dzisiejsza mgła to w siedemdziesięciu procentach tajemnica, a w trzydziestu podatek.',
      'Jeśli twój GPS właśnie kazał ci skręcić prosto do oceanu, nie ufaj satelicie.',
    ],
    kickPattern:  [0.42,0,0,0, 0,0,0,0, 0.36,0,0,0, 0,0,0.28,0],
    snarePattern: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0.25,0,0,0],
    hatPattern:   [0.24,0,0.2,0, 0.24,0,0.2,0, 0.24,0,0.2,0, 0.24,0,0.28,0],
    bassWave: 'triangle',
    padWave: 'sine',
    padCutoff: 520,
    tracks: [
      {
        title: 'Czy sygnalizacja nas obserwuje?',
        artist: 'Nocny Wywiad',
        year: 2026,
        duration: 50,
        rootMidi: 38,
        progression: [0, -2, -5, -3],
        bassPattern: [0.4,0,0,0, 0,0,0.25,0, 0.32,0,0,0, 0,0,0,0],
        melody: [null,null,null,null, 12,null,null,null, null,null,15,null, null,null,null,null],
        leadWave: 'sine',
        talkScript: [
          { speaker: 'MARA VANCE', text: 'Zauważyłeś kiedyś, że każde światło zmienia się na czerwone dokładnie wtedy, gdy wrzucasz dwójkę? Przypadek? Nie sądzę.', pitch: 1.12, rate: 1.05 },
          { speaker: 'SŁUCHACZ: KAROL', text: 'Mara, owinąłem kamerkę folią aluminiową i nagle przejechałem trzy zielone pod rząd!', pitch: 0.8, rate: 1.1, isCaller: true },
          { speaker: 'MARA VANCE', text: 'Nie mów tego burmistrzowi. Do piątku nałożą podatek na folię aluminiową.', pitch: 1.13, rate: 1.04 },
          { speaker: 'REDAKCJA', text: 'Uwaga drogowa: spodziewajcie się utrudnień na każdym skrzyżowaniu, gdzie ktoś odmawia zdjęcia nogi z gazu.', pitch: 0.88, rate: 1.08, isBreaking: true },
        ],
      },
      {
        title: 'Plotki ze Skyportu i podatki od jachtów',
        artist: 'Raport z Wewnątrz',
        year: 2026,
        duration: 50,
        rootMidi: 40,
        progression: [0, -4, -1, -5],
        bassPattern: [0.36,0,0,0, 0,0,0,0, 0.34,0,0,0, 0,0,0.22,0],
        melody: [15,null,null,null, null,null,null,null, 12,null,null,null, null,null,null,null],
        leadWave: 'triangle',
        talkScript: [
          { speaker: 'MARA VANCE', text: 'Dziś w Raporcie: miliarderzy z Grand Mariny rejestrują swoje jachty jako kajaki wsparcia emocjonalnego.', pitch: 1.12, rate: 1.04 },
          { speaker: 'SŁUCHACZ: CZAREK', text: 'Przepraszam bardzo, Mara, mój dwudziestometrowy krążownik daje mi ogromny spokój ducha.', pitch: 0.9, rate: 1.0, isCaller: true },
          { speaker: 'MARA VANCE', text: 'A lądowisko dla śmigłowca na rufie?', pitch: 1.14, rate: 1.06 },
          { speaker: 'SŁUCHACZ: CZAREK', text: 'To wyłącznie do obserwowania ptaków.', pitch: 0.9, rate: 1.02, isCaller: true },
        ],
      },
      {
        title: 'Relacja z pościgu na żywo',
        artist: 'Pilne Wiadomości',
        year: 2026,
        duration: 48,
        rootMidi: 42,
        progression: [0, -3, -2, -5],
        bassPattern: [0.42,0,0,0, 0.25,0,0,0, 0.36,0,0,0, 0,0,0.28,0],
        melody: [null,null,12,null, null,null,null,null, null,null,10,null, null,null,null,null],
        leadWave: 'sine',
        talkScript: [
          { speaker: 'MARA VANCE', text: 'Śmigłowiec Szósty melduje się nad autostradą — funkcjonariusze właśnie rozstawili blokady i kolczatki.', pitch: 1.14, rate: 1.08, isBreaking: true },
          { speaker: 'REPORTER: WIKTOR', text: 'Potwierdzam! Dwa radiowozy biorą auto w kleszcze, a szybki pościgowy odcina drogę wzdłuż bulwaru.', pitch: 0.86, rate: 1.12, isCaller: true },
          { speaker: 'MARA VANCE', text: 'Ludzie, zostańcie w domach albo załóżcie kaski — chyba że to właśnie wy siedzicie za kierownicą.', pitch: 1.12, rate: 1.04 },
        ],
      },
      {
        title: 'Gołębie drony nad Mariną',
        artist: 'Tajne Akta',
        year: 2026,
        duration: 48,
        rootMidi: 37,
        progression: [0, -2, -4, -1],
        bassPattern: [0.35,0,0,0, 0,0,0,0, 0.32,0,0,0, 0,0,0,0],
        melody: [null,null,null,null, 14,null,null,null, null,null,null,null, 12,null,null,null],
        leadWave: 'sine',
        talkScript: [
          { speaker: 'MARA VANCE', text: 'Obudźcie się, kierowcy. Czy ktoś z was widział kiedyś małego gołębia na promenadzie? No właśnie.', pitch: 1.12, rate: 1.02 },
          { speaker: 'SŁUCHACZKA: ASIA', text: 'Jeden siedział na mojej masce przez dziesięć minut i mrugał alfabetem Morse’a.', pitch: 1.28, rate: 1.06, isCaller: true },
          { speaker: 'MARA VANCE', text: 'Myłaś auto? Nie znoszą wosku. Podajcie dalej w Coast Truth!', pitch: 1.14, rate: 1.07 },
        ],
      },
    ],
  },
  {
    id: 'espacio_latino',
    name: 'ESPACIO LATINO 105.3',
    frequency: '105.3 FM',
    freqMhz: 105.3,
    genre: 'LATIN POP',
    genreGroup: 'LATIN',
    color: '#ff6b35',
    bpm: 102,
    isLatinPop: true,
    djName: 'DJ MATEO',
    djTagline: 'Słońce, dembow i gorący rytm plaży',
    djVoicePitch: 1.05,
    djVoiceRate: 1.06,
    djSnippets: [
      'Słuchasz Espacio Latino 105.3 FM z DJ Mateo — poczuj ten tropikalny żar!',
      'Szyby w dół, głośność w górę! Latynoskie rytmy płyną prosto wzdłuż Ocean Drive.',
      'Od zachodów słońca po nocne rejsy promenadą — podkręć muzykę!',
      'Gorący bit, gitara akustyczna i złote linie basu tylko na 105.3 FM.',
    ],
    kickPattern:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snarePattern: [0,0,0,1, 0,0,1,0, 0,0,0,1, 0,0,1,0], // Classic Latin pop / dembow syncopation!
    hatPattern:   [0.7,0.45,0.9,0.5, 0.7,0.45,0.9,0.55, 0.7,0.45,0.9,0.5, 0.7,0.5,0.95,0.65],
    bassWave: 'triangle',
    padWave: 'triangle',
    padCutoff: 1900,
    tracks: [
      {
        title: 'Sol de Verano',
        artist: 'Camila Rivera',
        year: 2025,
        duration: 44,
        rootMidi: 48, // C3
        progression: [0, -3, -7, -5], // I - vi - IV - V sunny Latin progression
        bassPattern: [1,0,0,0.85, 0,0,0.9,0, 1,0,0,0.85, 0,0,0.85,0],
        melody:      [12,null,16,19, null,19,17,16, 14,null,16,19, 21,null,19,null],
        swing: 0.08,
        leadWave: 'triangle',
      },
      {
        title: 'Baila en la Playa',
        artist: 'Los Reyes del Mar',
        year: 2024,
        duration: 42,
        rootMidi: 50, // D3
        progression: [0, -4, -7, -2],
        bassPattern: [1,0,0,0.82, 0,0,0.9,0, 1,0,0,0.8, 0,0,0.9,0.5],
        melody:      [19,null,17,16, 14,null,12,null, 14,16,null,19, 21,19,17,null],
        swing: 0.1,
        leadWave: 'sine',
      },
      {
        title: 'Corazón de Fuego',
        artist: 'Valeria & Sol',
        year: 2025,
        duration: 46,
        rootMidi: 45, // A2 minor-pop
        progression: [0, -4, 3, -2],
        bassPattern: [1,0,0,0.88, 0,0,0.92,0, 1,0,0,0.84, 0,0,0.88,0],
        melody:      [12,15,null,19, 22,null,19,15, 17,null,15,12, 14,null,15,null],
        swing: 0.07,
        leadWave: 'sawtooth',
      },
      {
        title: 'Noche en Miami',
        artist: 'Diego Fuego',
        year: 2026,
        duration: 44,
        rootMidi: 43, // G2
        progression: [0, -2, -5, -7],
        bassPattern: [1,0,0,0.85, 0,0,0.88,0, 1,0,0,0.82, 0,0,0.9,0],
        melody:      [15,null,19,22, null,19,17,15, 12,null,15,19, 24,null,22,19],
        swing: 0.09,
        leadWave: 'triangle',
      },
      {
        title: 'Brisa Caliente',
        artist: 'Mariposa Club',
        year: 2025,
        duration: 42,
        rootMidi: 52, // E3
        progression: [0, -3, -5, -7],
        bassPattern: [1,0,0,0.8, 0,0,0.88,0, 1,0,0,0.82, 0,0,0.86,0],
        melody:      [16,null,19,21, 19,null,16,12, 14,null,16,19, 24,null,21,null],
        swing: 0.08,
        leadWave: 'sine',
      },
    ],
  },
  {
    id: 'radio_fiesta',
    name: 'RADIO FIESTA 91.9',
    frequency: '91.9 FM',
    freqMhz: 91.9,
    genre: 'LATIN DANCE',
    genreGroup: 'LATIN',
    color: '#ffd166',
    bpm: 118,
    isLatinPop: true,
    djName: 'DJ SOFIA',
    djTagline: 'Gorąca salsa i plażowa fiesta',
    djVoicePitch: 1.18,
    djVoiceRate: 1.07,
    djSnippets: [
      'Witamy w Radio Fiesta 91.9 FM! Gorąca taneczna energia przez całą noc.',
      'Wciśnij gaz z DJ Sofią — trąbki, klawisze i czysty wyspiarski rytm!',
      'Każde czerwone światło zamienia się w parkiet, gdy leci Radio Fiesta.',
      'Tropikalny klimat prosto z mariny wprost do głośników twojego samochodu!',
    ],
    kickPattern:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0.45],
    snarePattern: [0,0,0,0.85, 0,0,1,0, 0,0,0,0.85, 0,0,1,0],
    hatPattern:   [0.8,0.5,1,0.5, 0.8,0.5,1,0.55, 0.8,0.5,1,0.5, 0.8,0.55,1.05,0.7],
    bassWave: 'triangle',
    padWave: 'sawtooth',
    padCutoff: 2250,
    tracks: [
      {
        title: 'Ritmo del Mar',
        artist: 'Orquesta Palma',
        year: 2025,
        duration: 44,
        rootMidi: 48, // C3
        progression: [0, 5, 7, 5],
        bassPattern: [1,0,0,0.9, 0,0,0.95,0, 1,0,0,0.85, 0,0,0.9,0],
        melody:      [12,16,null,19, 21,null,19,16, 17,null,19,24, 21,null,19,16],
        swing: 0.06,
        leadWave: 'sawtooth',
      },
      {
        title: 'Fuego Tropical',
        artist: 'Salsa Nova',
        year: 2024,
        duration: 42,
        rootMidi: 47, // B2
        progression: [0, -2, -4, -2],
        bassPattern: [1,0,0,0.88, 0,0,0.9,0, 1,0,0,0.85, 0,0,0.92,0],
        melody:      [19,null,19,22, 24,null,22,19, 17,19,null,22, 24,22,19,null],
        swing: 0.08,
        leadWave: 'triangle',
      },
      {
        title: 'Avenida del Sol',
        artist: 'Luna Caliente',
        year: 2026,
        duration: 46,
        rootMidi: 45, // A2
        progression: [0, -4, -2, -5],
        bassPattern: [1,0,0,0.85, 0,0,0.92,0, 1,0,0,0.88, 0,0,0.9,0.5],
        melody:      [15,17,null,19, 22,null,19,17, 15,null,12,15, 19,null,22,19],
        swing: 0.07,
        leadWave: 'sawtooth',
      },
      {
        title: 'Samba de Neon',
        artist: 'Costa Viva',
        year: 2025,
        duration: 44,
        rootMidi: 50, // D3
        progression: [0, 5, 2, 7],
        bassPattern: [1,0,0,0.9, 0,0,0.9,0, 1,0,0,0.88, 0,0,0.95,0],
        melody:      [16,null,19,23, null,21,19,16, 14,16,null,19, 24,null,21,19],
        swing: 0.08,
        leadWave: 'triangle',
      },
    ],
  },
  {
    id: 'off',
    name: 'RADIO WYŁ.',
    frequency: '--- FM',
    freqMhz: 0,
    genre: 'CISZA',
    genreGroup: 'OFF',
    color: '#7a889b',
    bpm: 90,
    isOff: true,
    djName: 'BRAK SYGNAŁU',
    djTagline: 'Tylko ryk silnika',
    djVoicePitch: 1,
    djVoiceRate: 1,
    djSnippets: ['Radio wyłączone. Naciśnij Q lub otwórz tuner, aby wrócić na antenę.'],
    kickPattern: [],
    snarePattern: [],
    hatPattern: [],
    bassWave: 'sine',
    padWave: 'sine',
    padCutoff: 400,
    tracks: [
      {
        title: 'Brak sygnału',
        artist: 'Naciśnij [Y], aby dostroić',
        duration: 60,
        rootMidi: 48,
        progression: [0],
        bassPattern: [],
        melody: [],
        leadWave: 'sine',
      },
    ],
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function makeWarmSaturationCurve(amount = 14): Float32Array<ArrayBuffer> {
  const n = 512;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

export class RadioPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private radioGain: GainNode | null = null;
  private satNode: WaveShaperNode | null = null;
  private spatialPanner: PannerNode | null = null;
  private staticGain: GainNode | null = null;
  private staticSource: AudioBufferSourceNode | null = null;
  private bassBoostNode: BiquadFilterNode | null = null;
  private mixFilterNode: BiquadFilterNode | null = null;
  private ambientPanner: PannerNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioElSource: MediaElementAudioSourceNode | null = null;
  private activeAudioUrl: string | null = null;
  private audioObjectUrls: string[] = [];
  private customTracks: CustomTrackConfig[] = [];
  private spatialMode: 'dashboard' | 'portable_3d' | 'car_exterior_3d' | 'off' = 'dashboard';
  private spatialDistance = 0;
  private ambientPulseTimer = 0;
  private ambientStep = 0;
  private mixBassBoostDb = (() => {
    try {
      const s = typeof localStorage !== 'undefined' ? localStorage.getItem('gtxr_radio_bass_db') : null;
      const n = s !== null ? Number(s) : NaN;
      return Number.isFinite(n) ? Math.max(-4, Math.min(10, n)) : 1.5;
    } catch {
      return 1.5;
    }
  })();
  private mixFilterCutoff = (() => {
    try {
      const s = typeof localStorage !== 'undefined' ? localStorage.getItem('gtxr_radio_cutoff') : null;
      const n = s !== null ? Number(s) : NaN;
      return Number.isFinite(n) ? Math.max(900, Math.min(12000, n)) : 9500;
    } catch {
      return 9500;
    }
  })();

  private stationIndex = 0;
  private lastActiveStationIndex = 0;
  private tunedMhz = RADIO_STATIONS[0].freqMhz;
  private signalStrength = 1.0;
  private trackIndex = 0;
  private stepIndex = 0;
  private barIndex = 0;
  private phraseBar = 0;
  private stepTimer = 0;
  private trackElapsed = 0;
  private beatEnergy = 0;
  private bassEnergy = 0;
  private midEnergy = 0;
  private highEnergy = 0;
  private cabinBassActive = false;
  private speedFxLevel = 0;
  private isPlaying = false;
  private volume = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('gtxr_radio_vol') : null;
      const parsed = saved !== null ? Number(saved) : NaN;
      return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0.8;
    } catch {
      return 0.8;
    }
  })();
  private lastNonZeroVolume = this.volume > 0.02 ? this.volume : 0.8;
  private portable = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('gtxr_radio_portable') : null;
      return saved === '0' ? false : true;
    } catch {
      return true;
    }
  })();

  // DJ Voice Snippet & Talk Radio Episode engine state
  private djSnippetIdx = 0;
  private djLine = RADIO_STATIONS[0].djSnippets[0];
  private djLineTimer = 0;
  private djDuckTimer = 0;
  private djSpeaking = false;
  private djMuted = false;
  private activeSpeaker = RADIO_STATIONS[0].djName;
  private talkLineIdx = 0;
  private talkPauseTimer = 0;
  private talkCadenceTimer = 0;
  private talkBulletinCooldown = 0;
  private lastBulletinWanted = 0;
  private lastContext: RadioContext | null = null;
  private lastActive = false;

  constructor() {
    this.loadCustomTracks();
  }

  private configToRadioTrack(cfg: CustomTrackConfig): RadioTrack {
    return {
      id: cfg.id,
      title: cfg.title,
      artist: cfg.artist,
      duration: Math.max(30, Math.min(600, cfg.duration || 165)),
      year: new Date().getFullYear(),
      rootMidi: cfg.rootMidi,
      progression: cfg.progression.slice(0, 4),
      melody: cfg.melody.slice(0, 16),
      bassPattern: cfg.bassPattern.slice(0, 16),
      arpPattern: cfg.arpPattern ? cfg.arpPattern.slice(0, 16) : undefined,
      subGlide: cfg.subGlide,
      swing: cfg.swing,
      leadWave: cfg.leadWave,
      isCustom: true,
      customStyle: cfg.style,
      customMood: cfg.mood,
      customBpm: cfg.bpm,
      customKick: cfg.kickPattern.slice(0, 16),
      customSnare: cfg.snarePattern.slice(0, 16),
      customHat: cfg.hatPattern.slice(0, 16),
      customArpEnabled: cfg.arpEnabled,
    };
  }

  private loadCustomTracks() {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem('gtxr_custom_tracks_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      this.customTracks = [];
      for (const item of parsed) {
        if (!item || typeof item.id !== 'string' || typeof item.stationId !== 'string' || typeof item.title !== 'string') continue;
        const st = RADIO_STATIONS.find((s) => s.id === item.stationId);
        if (!st || st.isOff || st.isTalkRadio) continue;
        const cfg: CustomTrackConfig = {
          id: item.id,
          stationId: item.stationId,
          title: String(item.title).slice(0, 48),
          artist: String(item.artist || 'Custom Mix').slice(0, 40),
          style: item.style === 'hiphop' || item.style === 'trap' ? item.style : 'synthwave',
          mood: item.mood || 'neon-night',
          bpm: Math.max(70, Math.min(175, Number(item.bpm) || st.bpm)),
          rootMidi: Math.max(32, Math.min(55, Number(item.rootMidi) || 45)),
          leadWave: ['sawtooth', 'square', 'triangle', 'sine'].includes(item.leadWave) ? item.leadWave : 'sawtooth',
          swing: Math.max(0, Math.min(0.35, Number(item.swing) || 0)),
          subGlide: !!item.subGlide,
          arpEnabled: item.arpEnabled !== false,
          duration: Math.max(30, Math.min(600, Number(item.duration) || 165)),
          kickPattern: Array.isArray(item.kickPattern) && item.kickPattern.length === 16 ? item.kickPattern.map(Number) : st.kickPattern.slice(),
          snarePattern: Array.isArray(item.snarePattern) && item.snarePattern.length === 16 ? item.snarePattern.map(Number) : st.snarePattern.slice(),
          hatPattern: Array.isArray(item.hatPattern) && item.hatPattern.length === 16 ? item.hatPattern.map(Number) : st.hatPattern.slice(),
          bassPattern: Array.isArray(item.bassPattern) && item.bassPattern.length === 16 ? item.bassPattern.map(Number) : new Array(16).fill(0.5),
          melody: Array.isArray(item.melody) && item.melody.length === 16 ? item.melody : new Array(16).fill(null),
          arpPattern: Array.isArray(item.arpPattern) && item.arpPattern.length === 16 ? item.arpPattern : undefined,
          progression: Array.isArray(item.progression) && item.progression.length >= 2 ? item.progression.map(Number) : [0, -4, -2, -5],
        };
        this.customTracks.push(cfg);
        if (!st.tracks.some((t) => t.id === cfg.id)) {
          st.tracks.push(this.configToRadioTrack(cfg));
        }
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  private saveCustomTracks() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem('gtxr_custom_tracks_v1', JSON.stringify(this.customTracks));
    } catch {
      // Ignore quota errors
    }
  }

  public getStations(): RadioStation[] {
    return RADIO_STATIONS;
  }

  public getCustomTracks(): CustomTrackConfig[] {
    return this.customTracks.map((t) => ({
      ...t,
      kickPattern: t.kickPattern.slice(),
      snarePattern: t.snarePattern.slice(),
      hatPattern: t.hatPattern.slice(),
      bassPattern: t.bassPattern.slice(),
      melody: t.melody.slice(),
      arpPattern: t.arpPattern?.slice(),
      progression: t.progression.slice(),
    }));
  }

  public getCustomTrackConfig(id: string): CustomTrackConfig | null {
    const found = this.customTracks.find((t) => t.id === id);
    if (!found) return null;
    return {
      ...found,
      kickPattern: found.kickPattern.slice(),
      snarePattern: found.snarePattern.slice(),
      hatPattern: found.hatPattern.slice(),
      bassPattern: found.bassPattern.slice(),
      melody: found.melody.slice(),
      arpPattern: found.arpPattern?.slice(),
      progression: found.progression.slice(),
    };
  }

  public addCustomTrack(
    partial: Partial<CustomTrackConfig> & { stationId: string; title: string },
    autoPlay = true,
  ): { config: CustomTrackConfig; state: RadioState } | null {
    const stIdx = RADIO_STATIONS.findIndex((s) => s.id === partial.stationId && !s.isOff && !s.isTalkRadio);
    if (stIdx < 0) return null;
    const st = RADIO_STATIONS[stIdx];
    const mood: CustomMoodPreset =
      partial.mood ??
      (st.isTrap ? 'dark-808' : st.isHipHop ? 'west-coast-bounce' : 'neon-night');
    const preset = CUSTOM_MOOD_PRESETS.find((p) => p.id === mood) ?? CUSTOM_MOOD_PRESETS[0];
    const patterns = generateCustomPatterns(mood, false);
    const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cfg: CustomTrackConfig = {
      id,
      stationId: st.id,
      title: partial.title.trim().slice(0, 48) || 'Untitled Mix',
      artist: (partial.artist ?? 'You (Custom Mix)').trim().slice(0, 40) || 'You',
      style: partial.style ?? preset.style,
      mood,
      bpm: Math.max(70, Math.min(175, Math.round(partial.bpm ?? preset.bpm))),
      rootMidi: partial.rootMidi ?? preset.rootMidi,
      leadWave: partial.leadWave ?? preset.leadWave,
      swing: Math.max(0, Math.min(0.35, partial.swing ?? preset.swing)),
      subGlide: partial.subGlide ?? preset.subGlide,
      arpEnabled: partial.arpEnabled ?? preset.arpEnabled,
      duration: Math.max(30, Math.min(600, Math.round(partial.duration ?? 165))),
      kickPattern: (partial.kickPattern && partial.kickPattern.length === 16 ? partial.kickPattern : patterns.kickPattern).slice(),
      snarePattern: (partial.snarePattern && partial.snarePattern.length === 16 ? partial.snarePattern : patterns.snarePattern).slice(),
      hatPattern: (partial.hatPattern && partial.hatPattern.length === 16 ? partial.hatPattern : patterns.hatPattern).slice(),
      bassPattern: (partial.bassPattern && partial.bassPattern.length === 16 ? partial.bassPattern : patterns.bassPattern).slice(),
      melody: (partial.melody && partial.melody.length === 16 ? partial.melody : patterns.melody).slice(),
      arpPattern: partial.arpPattern
        ? partial.arpPattern.slice()
        : patterns.arpPattern
          ? patterns.arpPattern.slice()
          : undefined,
      progression: (partial.progression && partial.progression.length >= 2 ? partial.progression : patterns.progression).slice(),
    };
    this.customTracks.push(cfg);
    st.tracks.push(this.configToRadioTrack(cfg));
    this.saveCustomTracks();
    const state = autoPlay ? this.setTrack(stIdx, st.tracks.length - 1) : this.getState();
    return { config: cfg, state };
  }

  public updateCustomTrack(
    id: string,
    patch: Partial<CustomTrackConfig>,
    autoPlay = false,
  ): RadioState | null {
    const cfgIdx = this.customTracks.findIndex((t) => t.id === id);
    if (cfgIdx < 0) return null;
    const prev = this.customTracks[cfgIdx];
    const targetStationId = patch.stationId ?? prev.stationId;
    const prevStIdx = RADIO_STATIONS.findIndex((s) => s.id === prev.stationId);
    const nextStIdx = RADIO_STATIONS.findIndex((s) => s.id === targetStationId && !s.isOff && !s.isTalkRadio);
    if (nextStIdx < 0) return null;

    const updated: CustomTrackConfig = {
      ...prev,
      ...patch,
      id: prev.id,
      stationId: targetStationId,
      title: (patch.title ?? prev.title).trim().slice(0, 48) || prev.title,
      artist: (patch.artist ?? prev.artist).trim().slice(0, 40) || prev.artist,
      bpm: Math.max(70, Math.min(175, Math.round(patch.bpm ?? prev.bpm))),
      swing: Math.max(0, Math.min(0.35, patch.swing ?? prev.swing)),
      kickPattern: (patch.kickPattern && patch.kickPattern.length === 16 ? patch.kickPattern : prev.kickPattern).slice(),
      snarePattern: (patch.snarePattern && patch.snarePattern.length === 16 ? patch.snarePattern : prev.snarePattern).slice(),
      hatPattern: (patch.hatPattern && patch.hatPattern.length === 16 ? patch.hatPattern : prev.hatPattern).slice(),
      bassPattern: (patch.bassPattern && patch.bassPattern.length === 16 ? patch.bassPattern : prev.bassPattern).slice(),
      melody: (patch.melody && patch.melody.length === 16 ? patch.melody : prev.melody).slice(),
      arpPattern: patch.arpPattern !== undefined ? patch.arpPattern?.slice() : prev.arpPattern?.slice(),
      progression: (patch.progression && patch.progression.length >= 2 ? patch.progression : prev.progression).slice(),
    };
    this.customTracks[cfgIdx] = updated;
    const newTrackObj = this.configToRadioTrack(updated);

    if (prevStIdx === nextStIdx) {
      const st = RADIO_STATIONS[nextStIdx];
      const trIdx = st.tracks.findIndex((t) => t.id === id);
      if (trIdx >= 0) st.tracks[trIdx] = newTrackObj;
      else st.tracks.push(newTrackObj);
      this.saveCustomTracks();
      if (autoPlay) return this.setTrack(nextStIdx, Math.max(0, trIdx));
      return this.getState();
    } else {
      if (prevStIdx >= 0) {
        const oldSt = RADIO_STATIONS[prevStIdx];
        const oldTrIdx = oldSt.tracks.findIndex((t) => t.id === id);
        if (oldTrIdx >= 0) oldSt.tracks.splice(oldTrIdx, 1);
        if (this.stationIndex === prevStIdx && this.trackIndex >= oldSt.tracks.length) {
          this.trackIndex = Math.max(0, oldSt.tracks.length - 1);
        }
      }
      const nextSt = RADIO_STATIONS[nextStIdx];
      nextSt.tracks.push(newTrackObj);
      this.saveCustomTracks();
      if (autoPlay) return this.setTrack(nextStIdx, nextSt.tracks.length - 1);
      return this.getState();
    }
  }

  public deleteCustomTrack(id: string): RadioState | null {
    let removed = false;
    for (let sIdx = 0; sIdx < RADIO_STATIONS.length; sIdx++) {
      const st = RADIO_STATIONS[sIdx];
      const tIdx = st.tracks.findIndex((t) => t.id === id);
      if (tIdx >= 0) {
        const tr = st.tracks[tIdx];
        if (tr.audioUrl) {
          if (this.activeAudioUrl === tr.audioUrl) this.pauseLocalAudio();
          try {
            URL.revokeObjectURL(tr.audioUrl);
          } catch {
            // Ignore
          }
          this.audioObjectUrls = this.audioObjectUrls.filter((u) => u !== tr.audioUrl);
        }
        st.tracks.splice(tIdx, 1);
        if (this.stationIndex === sIdx && this.trackIndex >= st.tracks.length) {
          this.trackIndex = Math.max(0, st.tracks.length - 1);
          this.resetPlaybackCursor();
        }
        removed = true;
      }
    }
    const cfgIdx = this.customTracks.findIndex((t) => t.id === id);
    if (cfgIdx >= 0) {
      this.customTracks.splice(cfgIdx, 1);
      this.saveCustomTracks();
      removed = true;
    }
    return removed ? this.getState() : null;
  }

  public importAudioTrack(
    file: File,
    stationId: string,
    title?: string,
    artist?: string,
    autoPlay = true,
  ): { trackId: string; state: RadioState } | null {
    const stIdx = RADIO_STATIONS.findIndex((s) => s.id === stationId && !s.isOff && !s.isTalkRadio);
    if (stIdx < 0) return null;
    const st = RADIO_STATIONS[stIdx];
    const url = URL.createObjectURL(file);
    this.audioObjectUrls.push(url);
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const id = `audio_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const tr: RadioTrack = {
      id,
      title: (title?.trim() || cleanName || 'Imported Track').slice(0, 48),
      artist: (artist?.trim() || 'Local File').slice(0, 40),
      duration: 210,
      year: new Date().getFullYear(),
      rootMidi: 45,
      progression: [0, 0, 0, 0],
      melody: new Array(16).fill(null),
      bassPattern: new Array(16).fill(0),
      leadWave: 'sine',
      isCustom: true,
      audioUrl: url,
      fileName: file.name,
    };
    st.tracks.push(tr);
    const state = autoPlay ? this.setTrack(stIdx, st.tracks.length - 1) : this.getState();
    return { trackId: id, state };
  }

  public getMixParams(): { bassBoostDb: number; filterCutoff: number } {
    return { bassBoostDb: this.mixBassBoostDb, filterCutoff: this.mixFilterCutoff };
  }

  public setMixParams(patch: { bassBoostDb?: number; filterCutoff?: number }) {
    if (patch.bassBoostDb !== undefined && Number.isFinite(patch.bassBoostDb)) {
      this.mixBassBoostDb = Math.max(-4, Math.min(10, patch.bassBoostDb));
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('gtxr_radio_bass_db', this.mixBassBoostDb.toFixed(1));
        }
      } catch {
        // Ignore
      }
      if (this.bassBoostNode && this.ctx) {
        this.bassBoostNode.gain.setTargetAtTime(this.mixBassBoostDb, this.ctx.currentTime, 0.04);
      }
    }
    if (patch.filterCutoff !== undefined && Number.isFinite(patch.filterCutoff)) {
      this.mixFilterCutoff = Math.max(900, Math.min(12000, patch.filterCutoff));
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('gtxr_radio_cutoff', String(Math.round(this.mixFilterCutoff)));
        }
      } catch {
        // Ignore
      }
      if (this.mixFilterNode && this.ctx) {
        this.mixFilterNode.frequency.setTargetAtTime(this.mixFilterCutoff, this.ctx.currentTime, 0.04);
      }
    }
  }

  private ensureAudioEl(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (!this.audioEl) {
      const el = new Audio();
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      el.addEventListener('loadedmetadata', () => {
        const tr = this.getTrack();
        if (tr.audioUrl === this.activeAudioUrl && Number.isFinite(el.duration) && el.duration > 1) {
          tr.duration = Math.round(el.duration);
        }
      });
      el.addEventListener('ended', () => {
        const st = this.getStation();
        if (!st.isOff && st.tracks.length > 0) {
          this.trackIndex = (this.trackIndex + 1) % st.tracks.length;
          this.resetPlaybackCursor();
          const nextTr = this.getTrack();
          this.activeSpeaker = st.djName;
          this.djLine = `Teraz gra: „${nextTr.title}” — ${nextTr.artist}`;
          this.djLineTimer = 5.0;
        }
      });
      this.audioEl = el;
      if (this.ctx && this.satNode && !this.audioElSource) {
        try {
          this.audioElSource = this.ctx.createMediaElementSource(el);
          this.audioElSource.connect(this.satNode);
        } catch {
          this.audioElSource = null;
        }
      }
    }
    return this.audioEl;
  }

  private pauseLocalAudio() {
    if (this.audioEl) {
      try {
        if (!this.audioEl.paused) this.audioEl.pause();
      } catch {
        // Ignore
      }
    }
    this.activeAudioUrl = null;
  }

  public connect(ctx: AudioContext | null, masterGain: GainNode | null, noiseBuffer: AudioBuffer | null) {
    if (!ctx || !masterGain) return;
    if (this.ctx === ctx && this.radioGain) return;
    this.ctx = ctx;
    this.masterGain = masterGain;
    this.noiseBuffer = noiseBuffer;

    this.radioGain = ctx.createGain();
    this.radioGain.gain.value = 0;

    // Gentle warm analog bus saturation + live EQ shelf & lowpass filter + 3D HRTF spatializer
    this.satNode = ctx.createWaveShaper();
    this.satNode.curve = makeWarmSaturationCurve(2.2);
    this.satNode.oversample = '2x';

    this.bassBoostNode = ctx.createBiquadFilter();
    this.bassBoostNode.type = 'lowshelf';
    this.bassBoostNode.frequency.value = 120;
    this.bassBoostNode.gain.value = this.mixBassBoostDb;

    this.mixFilterNode = ctx.createBiquadFilter();
    this.mixFilterNode.type = 'lowpass';
    this.mixFilterNode.frequency.value = this.mixFilterCutoff;
    this.mixFilterNode.Q.value = 0.85;

    this.spatialPanner = ctx.createPanner();
    this.spatialPanner.panningModel = 'HRTF';
    this.spatialPanner.distanceModel = 'inverse';
    this.spatialPanner.refDistance = 5.5;
    this.spatialPanner.maxDistance = 68;
    this.spatialPanner.rolloffFactor = 1.3;
    this.spatialPanner.coneInnerAngle = 360;
    this.spatialPanner.coneOuterAngle = 360;
    this.spatialPanner.coneOuterGain = 1;

    this.satNode.connect(this.bassBoostNode);
    this.bassBoostNode.connect(this.mixFilterNode);
    this.mixFilterNode.connect(this.spatialPanner);
    this.spatialPanner.connect(this.radioGain);
    this.radioGain.connect(masterGain);

    if (this.audioEl && !this.audioElSource) {
      try {
        this.audioElSource = ctx.createMediaElementSource(this.audioEl);
        this.audioElSource.connect(this.satNode);
      } catch {
        this.audioElSource = null;
      }
    }

    // Passing street / car-exterior spatial sub-bass & synth groove emitter (when player radio is off or external)
    this.ambientFilter = ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.value = 460;
    this.ambientFilter.Q.value = 1.2;

    this.ambientPanner = ctx.createPanner();
    this.ambientPanner.panningModel = 'HRTF';
    this.ambientPanner.distanceModel = 'inverse';
    this.ambientPanner.refDistance = 5.0;
    this.ambientPanner.maxDistance = 48;
    this.ambientPanner.rolloffFactor = 1.5;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0;

    this.ambientFilter.connect(this.ambientPanner);
    this.ambientPanner.connect(this.ambientGain);
    this.ambientGain.connect(masterGain);

    // Continuous analog FM between-station static loop (attenuated to 0 when locked)
    if (noiseBuffer) {
      try {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1950;
        filter.Q.value = 0.9;
        this.staticGain = ctx.createGain();
        this.staticGain.gain.value = 0;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        src.loop = true;
        src.connect(filter);
        filter.connect(this.staticGain);
        this.staticGain.connect(masterGain);
        src.start();
        this.staticSource = src;
      } catch {
        this.staticGain = null;
        this.staticSource = null;
      }
    }
  }

  public getStation(): RadioStation {
    return RADIO_STATIONS[this.stationIndex];
  }

  public getTrack(): RadioTrack {
    const st = this.getStation();
    return st.tracks[this.trackIndex % st.tracks.length];
  }

  public setVolume(vol: number) {
    const clamped = Math.max(0, Math.min(1, vol));
    this.volume = clamped;
    if (clamped > 0.02) this.lastNonZeroVolume = clamped;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('gtxr_radio_vol', clamped.toFixed(2));
      }
    } catch {
      // Ignore storage errors
    }
  }

  public toggleMute(): number {
    if (this.volume > 0.01) {
      this.lastNonZeroVolume = this.volume;
      this.setVolume(0);
    } else {
      this.setVolume(this.lastNonZeroVolume > 0.05 ? this.lastNonZeroVolume : 0.8);
    }
    return this.volume;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setPortable(on: boolean) {
    this.portable = on;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('gtxr_radio_portable', on ? '1' : '0');
      }
    } catch {
      // Ignore storage errors
    }
  }

  public isPortable(): boolean {
    return this.portable;
  }

  public updateSpatialAudio(opts: {
    listenerX: number;
    listenerY: number;
    listenerZ: number;
    forwardX: number;
    forwardY: number;
    forwardZ: number;
    upX: number;
    upY: number;
    upZ: number;
    sourceX: number;
    sourceY: number;
    sourceZ: number;
    mode: 'dashboard' | 'portable_3d' | 'car_exterior_3d' | 'off';
    distanceMeters?: number;
    isOpenCockpit?: boolean;
    speedKmh?: number;
    ambientSource?: { x: number; y: number; z: number; distance: number } | null;
  }) {
    this.spatialMode = opts.mode;
    this.spatialDistance = opts.distanceMeters ?? 0;
    const stNow = this.getStation();
    const inDash = opts.mode === 'dashboard' && !stNow.isOff;
    this.cabinBassActive = inDash && !opts.isOpenCockpit;
    const spd = opts.speedKmh ?? 0;
    this.speedFxLevel = inDash ? Math.max(0, Math.min(1, (spd - 35) / 145)) : 0;
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const listener = this.ctx.listener;
    if ('positionX' in listener && listener.positionX) {
      listener.positionX.setTargetAtTime(opts.listenerX, now, 0.02);
      listener.positionY.setTargetAtTime(opts.listenerY, now, 0.02);
      listener.positionZ.setTargetAtTime(opts.listenerZ, now, 0.02);
      listener.forwardX.setTargetAtTime(opts.forwardX, now, 0.02);
      listener.forwardY.setTargetAtTime(opts.forwardY, now, 0.02);
      listener.forwardZ.setTargetAtTime(opts.forwardZ, now, 0.02);
      listener.upX.setTargetAtTime(opts.upX, now, 0.02);
      listener.upY.setTargetAtTime(opts.upY, now, 0.02);
      listener.upZ.setTargetAtTime(opts.upZ, now, 0.02);
    } else {
      const legacy = listener as unknown as {
        setPosition?: (x: number, y: number, z: number) => void;
        setOrientation?: (fx: number, fy: number, fz: number, ux: number, uy: number, uz: number) => void;
      };
      legacy.setPosition?.(opts.listenerX, opts.listenerY, opts.listenerZ);
      legacy.setOrientation?.(opts.forwardX, opts.forwardY, opts.forwardZ, opts.upX, opts.upY, opts.upZ);
    }

    if (this.spatialPanner) {
      if ('positionX' in this.spatialPanner && this.spatialPanner.positionX) {
        this.spatialPanner.positionX.setTargetAtTime(opts.sourceX, now, 0.025);
        this.spatialPanner.positionY.setTargetAtTime(opts.sourceY, now, 0.025);
        this.spatialPanner.positionZ.setTargetAtTime(opts.sourceZ, now, 0.025);
      } else {
        this.spatialPanner.setPosition(opts.sourceX, opts.sourceY, opts.sourceZ);
      }
      this.spatialPanner.refDistance = opts.mode === 'car_exterior_3d' ? 4.2 : 6.0;
      this.spatialPanner.rolloffFactor = opts.mode === 'car_exterior_3d' ? 1.45 : opts.mode === 'portable_3d' ? 0.55 : 0.45;
    }

    if (this.bassBoostNode) {
      const cabinShelfBoost = this.cabinBassActive ? 3.5 : 0;
      const speedPunch = this.speedFxLevel * 1.6;
      const effBassGain = Math.min(13.5, this.mixBassBoostDb + cabinShelfBoost + speedPunch);
      this.bassBoostNode.gain.setTargetAtTime(effBassGain, now, 0.08);
    }

    if (this.mixFilterNode) {
      let targetCutoff = this.mixFilterCutoff;
      if (opts.mode === 'car_exterior_3d') {
        const d = Math.max(0, this.spatialDistance);
        targetCutoff = Math.max(680, Math.min(this.mixFilterCutoff, 5200 * Math.exp(-d * 0.055)));
      } else if (inDash) {
        // Closed cabin rolls extreme brittle highs slightly while high speed FX opens energetic sparkle
        const cabinBase = this.cabinBassActive ? Math.min(this.mixFilterCutoff, 8600) : this.mixFilterCutoff;
        targetCutoff = Math.min(12800, cabinBase + this.speedFxLevel * 3200);
        this.mixFilterNode.Q.setTargetAtTime(0.85 + (this.cabinBassActive ? 0.25 : 0) + this.speedFxLevel * 0.35, now, 0.08);
      } else {
        this.mixFilterNode.Q.setTargetAtTime(0.85, now, 0.08);
      }
      this.mixFilterNode.frequency.setTargetAtTime(targetCutoff, now, 0.06);
    }

    if (this.ambientPanner && this.ambientGain) {
      const amb = opts.ambientSource;
      const allowAmb = !!amb && !this.djMuted && (opts.mode === 'off' || (opts.mode === 'car_exterior_3d' && this.spatialDistance > 16));
      if (allowAmb && amb) {
        if ('positionX' in this.ambientPanner && this.ambientPanner.positionX) {
          this.ambientPanner.positionX.setTargetAtTime(amb.x, now, 0.03);
          this.ambientPanner.positionY.setTargetAtTime(amb.y, now, 0.03);
          this.ambientPanner.positionZ.setTargetAtTime(amb.z, now, 0.03);
        } else {
          this.ambientPanner.setPosition(amb.x, amb.y, amb.z);
        }
        const prox = Math.max(0, 1 - amb.distance / 44);
        this.ambientGain.gain.setTargetAtTime(0.18 * prox * Math.max(0.35, this.volume), now, 0.08);
      } else {
        this.ambientGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  public setStation(index: number, announce = true): RadioState {
    const normalized = ((index % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    const changed = normalized !== this.stationIndex;
    this.stationIndex = normalized;
    const st = this.getStation();
    if (!st.isOff) {
      this.lastActiveStationIndex = normalized;
      this.tunedMhz = st.freqMhz;
      this.signalStrength = 1.0;
    } else {
      this.signalStrength = 0;
    }
    if (changed) {
      this.trackIndex = 0;
      this.resetPlaybackCursor();
      this.stopDjSpeech();
      this.playStaticBurst();
      this.activeSpeaker = st.djName;
      if (st.isOff) {
        this.djLine = st.djSnippets[0];
        this.djLineTimer = 3;
      } else if (st.isTalkRadio) {
        this.talkLineIdx = 0;
        this.talkPauseTimer = 0.25;
        if (!announce || this.djMuted) {
          const first = this.getTrack().talkScript?.[0];
          this.activeSpeaker = first?.speaker ?? st.djName;
          this.djLine = first?.text ?? st.djSnippets[0];
          this.djLineTimer = 6.5;
        }
      } else if (announce && !this.djMuted) {
        this.djLine = st.djSnippets[this.djSnippetIdx % st.djSnippets.length];
        this.djLineTimer = 6.5;
        this.triggerDjSnippet(this.stationIndex, true);
      } else {
        this.djLine = st.djSnippets[0];
        this.djLineTimer = 5.0;
      }
    }
    return this.getState();
  }

  /**
   * Continuous FM dial tuning (87.5 – 108.5 MHz).
   * Crossfades realistic FM static hiss between frequencies and locks onto nearby stations.
   */
  public tuneFrequency(mhz: number, snapNearest = false): RadioState {
    const clamped = Math.round(Math.max(FM_MIN_MHZ, Math.min(FM_MAX_MHZ, mhz)) * 10) / 10;
    this.tunedMhz = clamped;

    let bestIdx = 0;
    let bestDist = Infinity;
    RADIO_STATIONS.forEach((s, idx) => {
      if (s.isOff || s.freqMhz <= 0) return;
      const d = Math.abs(s.freqMhz - clamped);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });

    if (snapNearest && bestDist <= 0.45) {
      const target = RADIO_STATIONS[bestIdx];
      this.tunedMhz = target.freqMhz;
      const changed = bestIdx !== this.stationIndex;
      this.stationIndex = bestIdx;
      this.signalStrength = 1.0;
      if (changed) {
        this.trackIndex = 0;
        this.resetPlaybackCursor();
        this.stopDjSpeech();
        const tr = this.getTrack();
        this.djLine = `${target.frequency} ${target.name} — ${tr.title}`;
        this.djLineTimer = 5.0;
      }
      this.playLockChirp();
      return this.getState();
    }

    if (bestDist <= 0.9) {
      if (bestIdx !== this.stationIndex) {
        this.stationIndex = bestIdx;
        this.trackIndex = 0;
        this.resetPlaybackCursor();
        this.stopDjSpeech();
      }
      this.signalStrength = Math.max(0.18, Math.min(1.0, 1 - Math.max(0, bestDist - 0.1) / 0.85));
      if (this.signalStrength > 0.95 && bestDist <= 0.12) {
        this.tunedMhz = RADIO_STATIONS[bestIdx].freqMhz;
        this.signalStrength = 1.0;
      }
    } else {
      // Between stations: keep carrier tuned on nearest station at faint strength under FM static
      this.stationIndex = bestIdx;
      this.signalStrength = Math.max(0.02, 0.16 - (bestDist - 0.9) * 0.05);
    }

    return this.getState();
  }

  public scanStation(dir: 1 | -1): RadioState {
    const activeStations = RADIO_STATIONS
      .map((s, idx) => ({ s, idx }))
      .filter((x) => !x.s.isOff && x.s.freqMhz > 0)
      .sort((a, b) => a.s.freqMhz - b.s.freqMhz);
    if (activeStations.length === 0) return this.getState();

    if (dir > 0) {
      const next = activeStations.find((x) => x.s.freqMhz > this.tunedMhz + 0.05) ?? activeStations[0];
      return this.setStation(next.idx, true);
    } else {
      const prevList = activeStations.filter((x) => x.s.freqMhz < this.tunedMhz - 0.05);
      const prev = prevList.length > 0 ? prevList[prevList.length - 1] : activeStations[activeStations.length - 1];
      return this.setStation(prev.idx, true);
    }
  }

  public setTrack(stationIdx: number, trackIdx: number): RadioState {
    const normSt = ((stationIdx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    const st = RADIO_STATIONS[normSt];
    const normTr = ((trackIdx % st.tracks.length) + st.tracks.length) % st.tracks.length;
    const changedSt = normSt !== this.stationIndex;
    this.stationIndex = normSt;
    if (!st.isOff) {
      this.tunedMhz = st.freqMhz;
      this.signalStrength = 1.0;
    }
    this.trackIndex = normTr;
    this.resetPlaybackCursor();
    this.stopDjSpeech();
    this.playStaticBurst(changedSt ? 0.14 : 0.08);
    if (!st.isOff) {
      const tr = st.tracks[normTr];
      if (st.isTalkRadio) {
        this.talkLineIdx = 0;
        this.talkPauseTimer = 0.2;
        const first = tr.talkScript?.[0];
        this.activeSpeaker = first?.speaker ?? st.djName;
        this.djLine = first?.text ?? tr.title;
        this.djLineTimer = 6.0;
      } else {
        this.activeSpeaker = st.djName;
        this.djLine = `Teraz gra: „${tr.title}” — ${tr.artist} (${st.name})`;
        this.djLineTimer = 5.5;
      }
    }
    return this.getState();
  }

  public nextStation(): RadioState {
    return this.setStation(this.stationIndex + 1, true);
  }

  public prevStation(): RadioState {
    return this.setStation(this.stationIndex - 1, true);
  }

  public nextTrack(): RadioState {
    const st = this.getStation();
    if (st.isOff) return this.nextStation();
    return this.setTrack(this.stationIndex, this.trackIndex + 1);
  }

  public prevTrack(): RadioState {
    const st = this.getStation();
    if (st.isOff) return this.prevStation();
    return this.setTrack(this.stationIndex, this.trackIndex - 1);
  }

  public onVehicleEnter(opts?: { isOpenCockpit?: boolean }): RadioState {
    let st = this.getStation();
    if (st.isOff) {
      const resumeIdx = RADIO_STATIONS[this.lastActiveStationIndex] && !RADIO_STATIONS[this.lastActiveStationIndex].isOff
        ? this.lastActiveStationIndex
        : 0;
      this.setStation(resumeIdx, false);
      st = this.getStation();
    } else {
      this.lastActiveStationIndex = this.stationIndex;
    }
    this.cabinBassActive = !opts?.isOpenCockpit && !st.isOff;
    if (!st.isOff) {
      this.playLockChirp();
      const tr = this.getTrack();
      this.activeSpeaker = st.djName;
      this.djLine = `${st.name} • ${tr.title} — ${tr.artist}`;
      this.djLineTimer = 4.2;
    }
    return this.getState();
  }

  public tuneToGenre(group: Exclude<RadioGenreGroup, 'ALL'>): RadioState {
    const matches = RADIO_STATIONS.map((s, idx) => ({ s, idx })).filter(
      (x) =>
        group === 'FEATURED'
          ? !!x.s.isSpotlight
          : x.s.genreGroup === group || (group === 'HIP-HOP' && !!x.s.isHipHop),
    );
    if (matches.length === 0) return this.getState();
    const curPos = matches.findIndex((x) => x.idx === this.stationIndex);
    const target = curPos >= 0 ? matches[(curPos + 1) % matches.length] : matches[0];
    return this.setStation(target.idx, true);
  }

  public triggerDjSnippet(stationIdx?: number, introStyle = false): RadioState {
    const st =
      typeof stationIdx === 'number'
        ? RADIO_STATIONS[((stationIdx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length]
        : this.getStation();
    if (st.isOff) {
      this.djLine = 'No station selected — tune a frequency first!';
      this.djLineTimer = 3.5;
      return this.getState();
    }

    const tr = st.tracks[this.trackIndex % st.tracks.length];
    if (st.isTalkRadio && !introStyle && tr.talkScript && tr.talkScript.length > 0) {
      const line = tr.talkScript[this.talkLineIdx % tr.talkScript.length];
      this.talkLineIdx = (this.talkLineIdx + 1) % tr.talkScript.length;
      this.speakTalkLine(st, line);
      return this.getState();
    }

    let text: string;
    if (introStyle) {
      text = st.isTalkRadio
        ? `${st.frequency} ${st.name}, hosted by ${st.djName}. Coming up: ${tr.title}.`
        : `${st.frequency} ${st.name}, ${st.djName} on the mic. Now playing ${tr.title} by ${tr.artist}.`;
    } else {
      text = st.djSnippets[this.djSnippetIdx % st.djSnippets.length];
      this.djSnippetIdx += 1;
    }

    this.speakTalkLine(st, {
      speaker: st.djName,
      text,
      pitch: st.djVoicePitch,
      rate: st.djVoiceRate,
    });
    return this.getState();
  }

  private speakTalkLine(st: RadioStation, line: TalkLine) {
    this.activeSpeaker = line.speaker;
    this.djLine = line.text;
    const estDur = Math.max(3.8, Math.min(9.8, line.text.length * 0.068));
    this.djLineTimer = estDur + 1.0;
    this.djDuckTimer = st.isTalkRadio ? estDur * 0.92 : estDur * 0.85;
    if (line.isBreaking) {
      this.playBreakingSting();
    } else if (!line.isCaller) {
      this.playDjChime();
    } else {
      this.playLockChirp();
    }

    if (this.djMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.djSpeaking = true;
      return;
    }

    this.djSpeaking = true;
    const textNow = line.text;
    const langNow = 'pl-PL';
    const pitchNow = line.pitch ?? st.djVoicePitch;
    const rateNow = line.rate ?? st.djVoiceRate;
    const volNow = Math.max(0.22, Math.min(1, this.volume * (st.isTalkRadio ? 1.0 : 0.95)));
    const isTalkNow = !!st.isTalkRadio;
    window.setTimeout(() => {
      if (this.djMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        const synth = window.speechSynthesis;
        if (synth.speaking || synth.pending) synth.cancel();
        const utter = new SpeechSynthesisUtterance(textNow);
        utter.lang = langNow;
        utter.pitch = pitchNow;
        utter.rate = rateNow;
        utter.volume = volNow;

        const voices = synth.getVoices();
        const picked =
          voices.find((v) => /pl[-_]PL/i.test(v.lang) && /natural|google|microsoft|paulina|marek|zofia/i.test(v.name)) ||
          voices.find((v) => /pl[-_]PL/i.test(v.lang)) ||
          voices.find((v) => /^pl/i.test(v.lang));
        if (picked) utter.voice = picked;

        utter.onstart = () => {
          this.djSpeaking = true;
        };
        utter.onend = () => {
          this.djSpeaking = false;
          this.djDuckTimer = Math.min(this.djDuckTimer, 0.2);
          if (isTalkNow) {
            this.talkPauseTimer = 0.75;
          }
        };
        utter.onerror = () => {
          this.djSpeaking = true;
        };
        synth.speak(utter);
      } catch {
        this.djSpeaking = true;
      }
    }, 0);
  }

  private playBreakingSting() {
    if (!this.ctx || !this.masterGain || this.djMuted) return;
    try {
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1800;
        const t = now + idx * 0.055;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.036 * Math.max(0.3, this.volume), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.18);
      });
    } catch {
      // Ignore
    }
  }

  private playTalkCadencePulse(speakerIsCaller: boolean) {
    if (!this.ctx || !this.masterGain || this.djMuted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const baseF = speakerIsCaller ? 165 + Math.random() * 55 : 120 + Math.random() * 48;
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * (0.9 + Math.random() * 0.24), now + 0.09);
      bp.type = 'bandpass';
      bp.frequency.value = speakerIsCaller ? 1150 + Math.random() * 480 : 720 + Math.random() * 620;
      bp.Q.value = speakerIsCaller ? 3.2 : 2.1;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.024 * Math.max(0.25, this.volume), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.11);
      this.midEnergy = Math.max(this.midEnergy, 0.55 + Math.random() * 0.35);
      this.beatEnergy = Math.max(this.beatEnergy, 0.38);
    } catch {
      // Ignore
    }
  }

  private pickDynamicBulletin(st: RadioStation, ctx: RadioContext): TalkLine | null {
    if (ctx.wantedLevel >= 4) {
      return {
        speaker: st.id === 'coast_truth' ? 'PILNE WIADOMOŚCI' : st.djName,
        text: `Pilny komunikat! Ciężkie blokady SWAT i śmigłowce zamykają rejon ${ctx.district ?? 'Centrum'} w obławie za poszukiwanym!`,
        pitch: st.djVoicePitch + 0.06,
        rate: 1.1,
        isBreaking: true,
      };
    }
    if (ctx.wantedLevel >= 2) {
      return {
        speaker: st.id === 'coast_truth' ? 'ŚMIGŁOWIEC 6' : st.djName,
        text: `Raport z dróg na żywo: radiowozy ścigają podejrzanego w rejonie ${ctx.district ?? 'bulwaru'}. Uwaga na blokady i kolczatki!`,
        pitch: st.djVoicePitch + 0.04,
        rate: 1.08,
        isBreaking: true,
      };
    }
    if (ctx.inVehicle && ctx.speedKmh >= 165) {
      return {
        speaker: st.djName,
        text: `Łał, ktoś właśnie przemknął obok naszego radaru z prędkością ${Math.round(ctx.speedKmh)} kilometrów na godzinę! Niech ktoś kupi temu kierowcy puchar albo spadochron.`,
        pitch: st.djVoicePitch + 0.05,
        rate: 1.09,
        isBreaking: true,
      };
    }
    return null;
  }

  public stopDjSpeech() {
    this.djSpeaking = false;
    this.djDuckTimer = 0;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  private resetPlaybackCursor() {
    this.stepIndex = 0;
    this.barIndex = 0;
    this.phraseBar = 0;
    this.stepTimer = 0;
    this.trackElapsed = 0;
    this.talkLineIdx = 0;
    this.talkPauseTimer = 0.25;
  }

  private playStaticBurst(duration = 0.14) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2400;
      filter.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09 * Math.max(0.25, this.volume), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  private playLockChirp() {
    if (!this.ctx || !this.masterGain || this.djMuted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(1640, now + 0.06);
      g.gain.setValueAtTime(0.035 * Math.max(0.2, this.volume), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {
      // Ignore
    }
  }

  private playDjChime() {
    if (!this.ctx || !this.masterGain || this.djMuted) return;
    try {
      const now = this.ctx.currentTime;
      const freqs = [660, 880];
      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.055);
        g.gain.setValueAtTime(0.05 * Math.max(0.3, this.volume), now + idx * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.11);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.13);
      });
    } catch {
      // Ignore
    }
  }

  public update(dt: number, shouldPlay: boolean, muted: boolean, context?: RadioContext) {
    this.djMuted = muted;
    if (context) this.lastContext = context;
    if (muted && this.djSpeaking) {
      this.stopDjSpeech();
    }

    const st = this.getStation();
    const active = shouldPlay && !st.isOff && !muted && !!this.ctx && !!this.radioGain;
    this.isPlaying = shouldPlay && !st.isOff;
    if (!active && this.lastActive) {
      this.stopDjSpeech();
    }
    this.lastActive = active;

    if (this.djLineTimer > 0) {
      this.djLineTimer = Math.max(0, this.djLineTimer - dt);
    }
    if (this.talkBulletinCooldown > 0) {
      this.talkBulletinCooldown = Math.max(0, this.talkBulletinCooldown - dt);
    }
    if (this.djDuckTimer > 0) {
      this.djDuckTimer = Math.max(0, this.djDuckTimer - dt);
      if (this.djDuckTimer === 0) {
        if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis.speaking) {
          this.djSpeaking = false;
        }
      }
    }

    if (this.ctx && this.radioGain) {
      const talkBed = st.isTalkRadio ? 0.56 : 1.0;
      const duckMult = this.djDuckTimer > 0 ? (st.isTalkRadio ? 0.42 : 0.34) : 1.0;
      const sigMusic = this.signalStrength * this.signalStrength;
      const modeGain = this.spatialMode === 'car_exterior_3d' ? 0.85 : 1.0;
      const targetGain = active ? 0.4 * this.volume * talkBed * duckMult * sigMusic * modeGain : 0;
      this.radioGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, active ? 0.08 : 0.07);
    }
    if (this.ctx && this.ambientGain && this.ambientFilter && !muted && (!active || (this.spatialMode === 'car_exterior_3d' && this.spatialDistance > 16))) {
      // Lightweight passing street-car 808/synth pulse when walking near Los Santos traffic without personal radio
      this.ambientPulseTimer -= dt;
      if (this.ambientPulseTimer <= 0) {
        this.ambientPulseTimer = 0.135;
        this.ambientStep = (this.ambientStep + 1) % 16;
        if (this.ambientStep === 0 || this.ambientStep === 6 || this.ambientStep === 10) {
          const nowA = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(118, nowA);
          osc.frequency.exponentialRampToValueAtTime(42, nowA + 0.08);
          g.gain.setValueAtTime(0.42, nowA);
          g.gain.exponentialRampToValueAtTime(0.001, nowA + 0.19);
          osc.connect(g);
          g.connect(this.ambientFilter);
          osc.start(nowA);
          osc.stop(nowA + 0.21);
        } else if (this.ambientStep % 2 === 0 && this.noiseBuffer) {
          const nowA = this.ctx.currentTime;
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const hp = this.ctx.createBiquadFilter();
          hp.type = 'bandpass';
          hp.frequency.value = 340;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.08, nowA);
          g.gain.exponentialRampToValueAtTime(0.001, nowA + 0.045);
          src.connect(hp);
          hp.connect(g);
          g.connect(this.ambientFilter);
          src.start(nowA);
          src.stop(nowA + 0.05);
        }
      }
    }
    if (this.ctx && this.staticGain) {
      const fuzz = active ? Math.max(0, 1 - this.signalStrength) : 0;
      const staticLvl = fuzz > 0.04 ? fuzz * 0.085 * this.volume : 0;
      this.staticGain.gain.setTargetAtTime(staticLvl, this.ctx.currentTime, 0.05);
    }

    // Smooth equalizer decay across 3 bands
    this.beatEnergy = Math.max(0, this.beatEnergy - dt * 2.8);
    this.bassEnergy = Math.max(0, this.bassEnergy - dt * 3.1);
    this.midEnergy = Math.max(0, this.midEnergy - dt * 3.6);
    this.highEnergy = Math.max(0, this.highEnergy - dt * 4.4);

    if (!active || !this.ctx || !this.radioGain) {
      this.pauseLocalAudio();
      return;
    }

    const track = this.getTrack();
    if (track.audioUrl) {
      const el = this.ensureAudioEl();
      if (el) {
        if (this.activeAudioUrl !== track.audioUrl) {
          this.activeAudioUrl = track.audioUrl;
          el.src = track.audioUrl;
          el.currentTime = 0;
        }
        const duckMult = this.djDuckTimer > 0 ? 0.35 : 1.0;
        if (this.audioElSource) {
          el.volume = 1.0;
        } else {
          el.volume = Math.max(0, Math.min(1, this.volume * 0.85 * duckMult * this.signalStrength));
        }
        if (el.paused) {
          el.play().catch(() => {
            // Browser autoplay policy may defer until next gesture
          });
        }
        this.trackElapsed = el.currentTime;
        if (Number.isFinite(el.duration) && el.duration > 1) {
          track.duration = Math.round(el.duration);
        }
        const t = performance.now() * 0.001;
        this.beatEnergy = Math.max(this.beatEnergy, 0.45 + 0.35 * Math.abs(Math.sin(t * 4.2)));
        this.bassEnergy = Math.max(this.bassEnergy, 0.42 + 0.42 * Math.abs(Math.sin(t * 3.1)));
        this.midEnergy = Math.max(this.midEnergy, 0.38 + 0.36 * Math.abs(Math.sin(t * 5.7 + 1.1)));
        this.highEnergy = Math.max(this.highEnergy, 0.3 + 0.4 * Math.abs(Math.sin(t * 9.3 + 2.4)));
      }
      return;
    } else if (this.activeAudioUrl) {
      this.pauseLocalAudio();
    }

    this.trackElapsed += dt;
    if (this.trackElapsed >= track.duration) {
      this.trackIndex = (this.trackIndex + 1) % st.tracks.length;
      this.trackElapsed = 0;
      this.barIndex = 0;
      this.phraseBar = 0;
      this.stepIndex = 0;
      this.talkLineIdx = 0;
      this.talkPauseTimer = 0.25;
      const nextTr = this.getTrack();
      if (st.isTalkRadio) {
        const first = nextTr.talkScript?.[0];
        this.activeSpeaker = first?.speaker ?? st.djName;
        this.djLine = first?.text ?? nextTr.title;
        this.djLineTimer = 6.0;
      } else {
        this.activeSpeaker = st.djName;
        this.djLine = `Teraz gra: „${nextTr.title}” — ${nextTr.artist}`;
        this.djLineTimer = 5.0;
      }
    }

    // Talk Radio auto-host & caller banter + dynamic wanted/speed breaking bulletins
    if (st.isTalkRadio && this.signalStrength > 0.65) {
      const speechBusy =
        this.djDuckTimer > 0.1 ||
        (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking);
      if (speechBusy) {
        // Subtle formant cadence pulse if speechSynthesis isn't actually outputting voice
        const synthActuallySpeaking =
          typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking;
        if (!synthActuallySpeaking) {
          this.talkCadenceTimer -= dt;
          if (this.talkCadenceTimer <= 0) {
            this.talkCadenceTimer = 0.14 + Math.random() * 0.11;
            const isCaller = /^CALLER:/i.test(this.activeSpeaker);
            this.playTalkCadencePulse(isCaller);
          }
        } else {
          this.midEnergy = Math.max(this.midEnergy, 0.52 + Math.sin(performance.now() * 0.025) * 0.22);
        }
      } else {
        this.talkPauseTimer -= dt;
        if (this.talkPauseTimer <= 0) {
          let bulletin: TalkLine | null = null;
          if (this.lastContext && this.talkBulletinCooldown <= 0) {
            const wUp = this.lastContext.wantedLevel >= 2 && this.lastContext.wantedLevel !== this.lastBulletinWanted;
            const speeding = this.lastContext.inVehicle && this.lastContext.speedKmh >= 165;
            if (wUp || speeding) {
              bulletin = this.pickDynamicBulletin(st, this.lastContext);
              if (bulletin) {
                this.lastBulletinWanted = this.lastContext.wantedLevel;
                this.talkBulletinCooldown = 22;
              }
            }
          }
          if (bulletin) {
            this.speakTalkLine(st, bulletin);
          } else if (track.talkScript && track.talkScript.length > 0) {
            const line = track.talkScript[this.talkLineIdx % track.talkScript.length];
            this.talkLineIdx = (this.talkLineIdx + 1) % track.talkScript.length;
            this.speakTalkLine(st, line);
          }
          this.talkPauseTimer = 0.85;
        }
      }
    }

    const effectiveBpm = track.customBpm ?? st.bpm;
    const baseStepDur = 60 / effectiveBpm / 4; // 16th note duration
    const swingOffset = (track.swing ?? 0) * baseStepDur * (this.stepIndex % 2 === 1 ? -1 : 1);
    const stepDur = Math.max(0.05, baseStepDur + swingOffset * 0.5);

    this.stepTimer -= dt;
    if (this.stepTimer <= 0) {
      this.stepTimer = Math.max(stepDur * 0.5, this.stepTimer + stepDur);
      this.triggerStep(st, this.getTrack(), this.stepIndex, this.barIndex, baseStepDur);
      this.stepIndex += 1;
      if (this.stepIndex >= 16) {
        this.stepIndex = 0;
        this.barIndex = (this.barIndex + 1) % track.progression.length;
        this.phraseBar += 1;
      }
    }
  }

  private triggerStep(st: RadioStation, track: RadioTrack, step: number, bar: number, stepDur: number) {
    if (!this.ctx || !this.radioGain) return;
    const bus = this.satNode ?? this.radioGain;
    const now = this.ctx.currentTime;
    const barRoot = track.rootMidi + track.progression[bar % track.progression.length];
    const effSynth = track.customStyle ? track.customStyle === 'synthwave' : !!st.isSynthwave;
    const effTrap = track.customStyle ? track.customStyle === 'trap' : !!st.isTrap;
    const effHipHop = track.customStyle ? (track.customStyle === 'hiphop' || track.customStyle === 'trap') : !!st.isHipHop;
    // 16-bar arrangement cycle: 0=Groove, 1=Chorus Lift, 2=Bridge Breakdown, 3=Full Drop Finale
    const sectionIdx = Math.floor(this.phraseBar / 4) % 4;
    const isChorusOrDrop = sectionIdx === 1 || sectionIdx === 3;
    const isBridge = sectionIdx === 2;
    const speedLift = this.speedFxLevel;
    const effKickPattern = track.customKick ?? st.kickPattern;
    const effSnarePattern = track.customSnare ?? st.snarePattern;
    const effHatPattern = track.customHat ?? st.hatPattern;

    // Kick / 808 Sub-Kick (bridges thin kick on bar 1 for tension, drops hit harder with speed FX)
    const rawKick = effKickPattern[step] ?? 0;
    const kick = isBridge && step > 0 && step < 12 && this.phraseBar % 4 < 2 ? 0 : rawKick * (isChorusOrDrop ? 1.06 : 1.0);
    if (kick > 0) {
      this.beatEnergy = Math.max(this.beatEnergy, 0.96);
      this.bassEnergy = Math.max(this.bassEnergy, 0.98 * kick);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      if (effHipHop && track.subGlide) {
        const subFreq = midiToFreq(barRoot);
        osc.frequency.setValueAtTime(effTrap ? 148 : 125, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(36, subFreq), now + (effTrap ? 0.052 : 0.065));
        const tail = effTrap ? stepDur * 2.55 : stepDur * 2.1;
        g.gain.setValueAtTime((effTrap ? 0.5 : 0.46) * kick, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + tail);
        osc.connect(g);
        g.connect(bus);
        osc.start(now);
        osc.stop(now + tail + 0.05);

        // Saturated harmonic punch for Trap 808s so bass cuts cleanly through small speakers
        if (effTrap) {
          const punch = this.ctx.createOscillator();
          const pg = this.ctx.createGain();
          punch.type = 'triangle';
          punch.frequency.setValueAtTime(Math.max(72, subFreq * 2), now);
          punch.frequency.exponentialRampToValueAtTime(Math.max(55, subFreq * 1.5), now + 0.09);
          pg.gain.setValueAtTime(0.14 * kick, now);
          pg.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 1.4);
          punch.connect(pg);
          pg.connect(bus);
          punch.start(now);
          punch.stop(now + stepDur * 1.45);
        }
      } else {
        osc.frequency.setValueAtTime(st.isRock ? 148 : effSynth ? 140 : 132, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.1);
        g.gain.setValueAtTime((effSynth ? 0.45 : 0.42) * kick, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.connect(g);
        g.connect(bus);
        osc.start(now);
        osc.stop(now + 0.19);
      }
    }

    // Snare / 80s Gated Snare / Hip-Hop & Trap Clap
    const snare = effSnarePattern[step] ?? 0;
    if (snare > 0 && this.noiseBuffer) {
      this.beatEnergy = Math.max(this.beatEnergy, 0.74);
      this.midEnergy = Math.max(this.midEnergy, 0.92 * snare);
      const clapHits = effTrap && snare >= 0.8 ? [0, 0.015] : [0];
      for (let c = 0; c < clapHits.length; c++) {
        const cTime = now + clapHits[c];
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = effSynth ? 'bandpass' : 'highpass';
        filter.frequency.value = effSynth ? 1650 : effTrap ? 1520 : effHipHop ? 1280 : st.isRock ? 780 : 950;
        if (effSynth) filter.Q.value = 0.85;
        const g = this.ctx.createGain();
        const snDur = effSynth ? 0.165 : effTrap ? 0.135 : 0.12;
        const hitAmp = (effSynth ? 0.24 : st.isRock ? 0.2 : effTrap ? 0.18 : 0.17) * snare * (c === 0 ? 1 : 0.65);
        g.gain.setValueAtTime(hitAmp, cTime);
        if (effSynth) {
          g.gain.setValueAtTime(0.16 * snare, cTime + 0.085);
          g.gain.exponentialRampToValueAtTime(0.001, cTime + snDur);
        } else {
          g.gain.exponentialRampToValueAtTime(0.001, cTime + snDur);
        }
        src.connect(filter);
        filter.connect(g);
        g.connect(bus);
        src.start(cTime);
        src.stop(cTime + snDur + 0.02);
      }

      // Resonant drum body on synthwave snare & layered hip-hop/trap rim snap
      if (effSynth || effHipHop) {
        const body = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        body.type = effHipHop ? 'triangle' : 'sine';
        body.frequency.setValueAtTime(effTrap ? 310 : effHipHop ? 260 : 210, now);
        body.frequency.exponentialRampToValueAtTime(effHipHop ? 115 : 120, now + 0.075);
        bg.gain.setValueAtTime(0.15 * snare, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        body.connect(bg);
        bg.connect(bus);
        body.start(now);
        body.stop(now + 0.095);
      }
    }

    // Retro 1980s Synthwave Simmons tom fill at the end of every 4th bar
    if (effSynth && bar % 4 === 3 && (step === 13 || step === 14 || step === 15)) {
      const tomOsc = this.ctx.createOscillator();
      const tomGain = this.ctx.createGain();
      tomOsc.type = 'triangle';
      const startPitch = step === 13 ? 250 : step === 14 ? 195 : 145;
      tomOsc.frequency.setValueAtTime(startPitch, now);
      tomOsc.frequency.exponentialRampToValueAtTime(startPitch * 0.42, now + stepDur * 0.9);
      tomGain.gain.setValueAtTime(0.12, now);
      tomGain.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 0.95);
      tomOsc.connect(tomGain);
      tomGain.connect(bus);
      tomOsc.start(now);
      tomOsc.stop(now + stepDur);
    }

    // Hi-hat (supports crisp 32nd/triplet Trap rolls when hat > 1.35 and double rolls > 1.15)
    const hat = effHatPattern[step] ?? 0;
    if (hat > 0 && this.noiseBuffer) {
      this.highEnergy = Math.max(this.highEnergy, Math.min(1, 0.65 * hat));
      const subHits = effTrap && hat > 1.35 ? 3 : effHipHop && hat > 1.15 ? 2 : 1;
      for (let h = 0; h < subHits; h++) {
        const hTime = now + h * (stepDur / (subHits === 3 ? 3 : 2.1));
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = effTrap ? 7200 + h * 750 : effHipHop ? 6800 : 5400;
        const g = this.ctx.createGain();
        const velFade = subHits === 3 ? 1 - h * 0.14 : 1;
        g.gain.setValueAtTime(0.052 * Math.min(1.25, hat) * velFade, hTime);
        g.gain.exponentialRampToValueAtTime(0.001, hTime + (subHits === 3 ? 0.026 : 0.038));
        src.connect(filter);
        filter.connect(g);
        g.connect(bus);
        src.start(hTime);
        src.stop(hTime + 0.045);
      }
    }

    // Tropical House bongo/woodblock percussive groove
    if (st.isTropicalHouse && (step === 3 || step === 6 || step === 11 || step === 14)) {
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'sine';
      const pitch = step === 3 || step === 11 ? 390 : 520;
      bOsc.frequency.setValueAtTime(pitch, now);
      bOsc.frequency.exponentialRampToValueAtTime(pitch * 0.56, now + 0.06);
      bGain.gain.setValueAtTime(step === 6 || step === 14 ? 0.065 : 0.048, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      bOsc.connect(bGain);
      bGain.connect(bus);
      bOsc.start(now);
      bOsc.stop(now + 0.095);
    }

    // Latin Pop percussion: 3-2 son clave, tuned conga slaps, & crisp dembow rim accent
    if (st.isLatinPop) {
      // Bright woody clave click on classic 3-2 pattern
      if (step === 0 || step === 3 || step === 6 || step === 10 || step === 12) {
        const cOsc = this.ctx.createOscillator();
        const cGain = this.ctx.createGain();
        cOsc.type = 'triangle';
        cOsc.frequency.setValueAtTime(step === 6 || step === 12 ? 2150 : 1920, now);
        cOsc.frequency.exponentialRampToValueAtTime(1420, now + 0.032);
        cGain.gain.setValueAtTime(0.055, now);
        cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        cOsc.connect(cGain);
        cGain.connect(bus);
        cOsc.start(now);
        cOsc.stop(now + 0.055);
      }
      // Warm hand-slap conga groove
      if (step === 2 || step === 7 || step === 11 || step === 14 || step === 15) {
        const congaOsc = this.ctx.createOscillator();
        const congaGain = this.ctx.createGain();
        congaOsc.type = 'sine';
        const cPitch = step === 7 || step === 15 ? 360 : 255;
        congaOsc.frequency.setValueAtTime(cPitch, now);
        congaOsc.frequency.exponentialRampToValueAtTime(cPitch * 0.62, now + 0.075);
        congaGain.gain.setValueAtTime(step === 14 ? 0.11 : 0.085, now);
        congaGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        congaOsc.connect(congaGain);
        congaGain.connect(bus);
        congaOsc.start(now);
        congaOsc.stop(now + 0.125);
      }
    }

    // Warm chord pad / Juno detuned synth pad / sidechained Tropical House chords / Latin montuno / 80s brass stabs / reggae offbeat skank
    const isReggaeSkank = !!st.isReggae && (step === 2 || step === 6 || step === 10 || step === 14);
    const isPopStab = !!st.is80sPop && (step === 0 || step === 6 || step === 12);
    const isTropPad = !!st.isTropicalHouse && (step === 0 || step === 4 || step === 8 || step === 12);
    const isLatinMontuno = !!st.isLatinPop && (step === 0 || step === 3 || step === 6 || step === 8 || step === 11 || step === 14);
    if (isLatinMontuno) {
      // Crisp nylon-string guitar / montuno piano syncopated chords + horn stab on bar downbeat
      const isDownbeat = step === 0;
      const chordOffsets = isDownbeat ? [0, 4, 7, 12] : [0, 4, 7];
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = isDownbeat ? 1.8 : 1.1;
      filter.frequency.setValueAtTime(isDownbeat ? 2800 : 2100, now);
      filter.frequency.exponentialRampToValueAtTime(isDownbeat ? 900 : 620, now + stepDur * (isDownbeat ? 2.4 : 1.1));
      filter.connect(bus);
      for (const off of chordOffsets) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = isDownbeat ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(midiToFreq(barRoot + 12 + off), now);
        osc.detune.setValueAtTime(isDownbeat ? -4 : 3, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(isDownbeat ? 0.044 : 0.038, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, now + stepDur * (isDownbeat ? 2.2 : 1.05));
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + stepDur * (isDownbeat ? 2.4 : 1.15));
      }
      this.midEnergy = Math.max(this.midEnergy, isDownbeat ? 0.85 : 0.65);
    } else if (isReggaeSkank) {
      // Classic crisp offbeat reggae guitar/organ skank chop!
      const chordOffsets = [0, 3, 7, 12];
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1480;
      filter.Q.value = 1.1;
      filter.connect(bus);
      for (const off of chordOffsets) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(midiToFreq(barRoot + 12 + off), now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.032, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 0.42);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + stepDur * 0.48);
      }
      this.midEnergy = Math.max(this.midEnergy, 0.72);
    } else if (isTropPad) {
      // Sidechained warm Tropical House Rhodes / major-7th breeze pad pumping smoothly on every kick
      const chordOffsets = [0, 4, 7, 11];
      const padDur = stepDur * 3.85;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.85;
      filter.frequency.setValueAtTime(st.padCutoff * 0.72, now);
      filter.frequency.linearRampToValueAtTime(st.padCutoff * 1.25, now + stepDur * 2.1);
      filter.connect(bus);
      for (const off of chordOffsets) {
        const freq = midiToFreq(barRoot + 12 + off);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(off % 2 === 0 ? -4 : 4, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.038, now + stepDur * 1.35);
        g.gain.exponentialRampToValueAtTime(0.008, now + padDur);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + padDur + 0.05);
      }
    } else if (isPopStab) {
      // Shimmering 1980s FM/brass pop chord stab with warm chorus detune
      const chordOffsets = [0, 4, 7, 12];
      const stabDur = step === 0 ? stepDur * 4.8 : stepDur * 2.4;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(st.padCutoff * 1.45, now);
      filter.frequency.exponentialRampToValueAtTime(st.padCutoff * 0.55, now + stabDur);
      filter.connect(bus);
      for (const off of chordOffsets) {
        const freq = midiToFreq(barRoot + 12 + off);
        const osc = this.ctx.createOscillator();
        const oscB = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        oscB.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        oscB.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(-6, now);
        oscB.detune.setValueAtTime(6, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.036, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, now + stabDur);
        osc.connect(g);
        oscB.connect(g);
        g.connect(filter);
        osc.start(now);
        oscB.start(now);
        osc.stop(now + stabDur + 0.04);
        oscB.stop(now + stabDur + 0.04);
      }
    } else if (step === 0 || (st.isRock && step === 8) || (effSynth && step % 4 === 0)) {
      const chordOffsets = st.isRock
        ? [0, 7, 12]
        : [0, 3, 7, 10];
      const padDur = st.isRock ? stepDur * 7.2 : effSynth ? stepDur * 3.9 : stepDur * 14.8;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = st.padCutoff;
      if (effSynth) {
        filter.Q.value = 1.6;
        filter.frequency.setValueAtTime(st.padCutoff * 0.65, now);
        filter.frequency.linearRampToValueAtTime(st.padCutoff * 1.18, now + padDur * 0.58);
      }
      filter.connect(bus);
      for (const off of chordOffsets) {
        const freq = midiToFreq(barRoot + 12 + off);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = st.padWave;
        osc.frequency.setValueAtTime(freq, now);
        if (effSynth) osc.detune.setValueAtTime(-7, now);
        g.gain.setValueAtTime(0.001, now);
        // Sidechain pump on Synthwave Juno pad each beat
        g.gain.linearRampToValueAtTime(
          st.isRock ? 0.034 : effSynth ? 0.034 : 0.04,
          now + (st.isRock ? 0.02 : effSynth ? stepDur * 1.25 : 0.14),
        );
        g.gain.exponentialRampToValueAtTime(effSynth ? 0.01 : 0.001, now + padDur);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + padDur + 0.05);

        if (effSynth) {
          const oscD = this.ctx.createOscillator();
          oscD.type = st.padWave;
          oscD.frequency.setValueAtTime(freq, now);
          oscD.detune.setValueAtTime(7, now);
          oscD.connect(g);
          oscD.start(now);
          oscD.stop(now + padDur + 0.05);
        }
      }
    }

    // Driving bassline / synthwave octave rolling bass / hip-hop 808 sustain
    const bassVel = track.bassPattern[step] ?? 0;
    if (bassVel > 0) {
      this.beatEnergy = Math.max(this.beatEnergy, 0.5 * bassVel);
      this.bassEnergy = Math.max(this.bassEnergy, 0.66 * bassVel);
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = st.bassWave;
      const octaveBump = (effSynth || st.is80sPop) && step % 2 === 1 ? 12 : 0;
      const bFreq = midiToFreq(barRoot + octaveBump);
      osc.frequency.setValueAtTime(bFreq, now);
      filter.type = 'lowpass';
      filter.Q.value = effSynth ? 3.0 : st.isReggae ? 1.4 : 1.0;
      filter.frequency.setValueAtTime(
        st.isReggae ? 360 : effSynth ? st.padCutoff * 1.15 : st.is80sPop ? 1400 : st.isTropicalHouse ? 620 : st.padCutoff * 0.9,
        now,
      );
      filter.frequency.exponentialRampToValueAtTime(st.isReggae ? 140 : 160, now + stepDur * (st.isReggae ? 2.4 : 1.35));
      const dur = st.isReggae ? stepDur * 2.6 : effHipHop && track.subGlide ? stepDur * 2.2 : stepDur * 1.5;
      g.gain.setValueAtTime((st.isReggae ? 0.28 : effHipHop ? 0.22 : st.isTropicalHouse ? 0.24 : 0.18) * bassVel, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + dur + 0.06);
    }

    // Running Synthwave 16th Arpeggiator (adds shimmering upper-octave sparkle on Chorus/Drop & high speed FX)
    const arpOff = track.arpPattern?.[step];
    if (arpOff !== null && arpOff !== undefined && effSynth && track.customArpEnabled !== false) {
      const sidechain = kick > 0 ? 0.45 : 1.0;
      const octaveLift = sectionIdx === 3 && step % 4 === 2 ? 12 : 0;
      const arpFreq = midiToFreq(barRoot + arpOff + octaveLift);
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(arpFreq, now);
      filter.type = 'lowpass';
      filter.Q.value = isBridge ? 4.4 : 3.4;
      const topFreq = (isChorusOrDrop ? 3400 : isBridge ? 2200 : 2700) + speedLift * 1400;
      filter.frequency.setValueAtTime(topFreq, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + stepDur * 0.88);
      g.gain.setValueAtTime((isChorusOrDrop ? 0.064 : 0.052) * sidechain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 0.9);
      osc.connect(filter);
      filter.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + stepDur);
    }

    // Boom-bap & West Coast Hip-Hop ghost rim/vinyl bounce on odd off-beats + G-funk octave counter-harmony
    if (effHipHop && !effTrap && isChorusOrDrop && (step === 7 || step === 15) && this.noiseBuffer) {
      const gSrc = this.ctx.createBufferSource();
      gSrc.buffer = this.noiseBuffer;
      const gBp = this.ctx.createBiquadFilter();
      gBp.type = 'bandpass';
      gBp.frequency.value = 1850;
      gBp.Q.value = 2.4;
      const gg = this.ctx.createGain();
      gg.gain.setValueAtTime(0.042, now);
      gg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      gSrc.connect(gBp);
      gBp.connect(gg);
      gg.connect(bus);
      gSrc.start(now);
      gSrc.stop(now + 0.05);
    }

    // Lead Melody / Steel-Pan Marimba Tropical House Pluck / G-Funk Whistle / Guitar Riff
    const noteOff = track.melody[step];
    if (noteOff !== null && noteOff !== undefined) {
      this.beatEnergy = Math.max(this.beatEnergy, 0.62);
      this.midEnergy = Math.max(this.midEnergy, 0.7);
      this.highEnergy = Math.max(this.highEnergy, 0.8);
      const freq = midiToFreq(barRoot + noteOff);

      if (st.isTropicalHouse) {
        // Sunny marimba + steel-pan harmonic pluck with dotted-8th slapback echo repeat
        const playPluck = (startTime: number, amp: number) => {
          if (!this.ctx) return;
          const pOsc = this.ctx.createOscillator();
          const hOsc = this.ctx.createOscillator();
          const pFilter = this.ctx.createBiquadFilter();
          const pg = this.ctx.createGain();
          pOsc.type = 'sine';
          hOsc.type = 'triangle';
          pOsc.frequency.setValueAtTime(freq, startTime);
          hOsc.frequency.setValueAtTime(freq * 2.0, startTime);
          pFilter.type = 'lowpass';
          pFilter.Q.value = 1.4;
          pFilter.frequency.setValueAtTime(3400, startTime);
          pFilter.frequency.exponentialRampToValueAtTime(720, startTime + stepDur * 1.4);
          pg.gain.setValueAtTime(0.001, startTime);
          pg.gain.linearRampToValueAtTime(amp, startTime + 0.008);
          pg.gain.exponentialRampToValueAtTime(0.001, startTime + stepDur * 1.85);
          pOsc.connect(pFilter);
          hOsc.connect(pFilter);
          pFilter.connect(pg);
          pg.connect(bus);
          pOsc.start(startTime);
          hOsc.start(startTime);
          pOsc.stop(startTime + stepDur * 1.92);
          hOsc.stop(startTime + stepDur * 1.92);
        };
        playPluck(now, 0.115);
        playPluck(now + stepDur * 3.0, 0.042);
      } else {
        const playLead = (startTime: number, amp: number) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const osc2 = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = track.leadWave;
          if (st.id === 'west_coast') {
            osc.frequency.setValueAtTime(freq * 0.94, startTime);
            osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.045);
          } else {
            osc.frequency.setValueAtTime(freq, startTime);
          }
          osc2.type = st.isRock ? 'sawtooth' : effSynth ? 'sawtooth' : 'sine';
          osc2.frequency.setValueAtTime(st.isRock ? freq * 1.008 : freq * 1.005, startTime);
          if (effSynth) osc2.detune.setValueAtTime(8, startTime);
          filter.type = 'lowpass';
          filter.Q.value = effSynth ? 2.6 : 1.0;
          filter.frequency.value = st.isRock ? st.padCutoff * 2.8 : st.padCutoff * 2.25;
          const dur = effHipHop ? stepDur * 2.3 : stepDur * 1.95;
          g.gain.setValueAtTime(amp, startTime);
          g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
          osc.connect(filter);
          osc2.connect(filter);
          filter.connect(g);
          g.connect(bus);
          osc.start(startTime);
          osc2.start(startTime);
          osc.stop(startTime + dur + 0.05);
          osc2.stop(startTime + dur + 0.05);
        };
        playLead(now, effSynth ? (isChorusOrDrop ? 0.084 : 0.072) : st.isLatinPop ? 0.088 : 0.074);
        if (effSynth || st.isLatinPop) {
          playLead(now + stepDur * 3.0, st.isLatinPop ? 0.032 : isChorusOrDrop ? 0.034 : 0.024);
        }
        // Synthwave Chorus/Drop octave shimmer harmonic & G-Funk West Coast whistling harmonic
        if ((effSynth && isChorusOrDrop) || (st.id === 'west_coast' && isChorusOrDrop && step % 4 === 0)) {
          const harmOsc = this.ctx.createOscillator();
          const harmGain = this.ctx.createGain();
          harmOsc.type = st.id === 'west_coast' ? 'sine' : 'triangle';
          harmOsc.frequency.setValueAtTime(freq * 2, now);
          harmGain.gain.setValueAtTime(0.001, now);
          harmGain.gain.linearRampToValueAtTime(0.03, now + 0.015);
          harmGain.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 1.9);
          harmOsc.connect(harmGain);
          harmGain.connect(bus);
          harmOsc.start(now);
          harmOsc.stop(now + stepDur * 1.95);
        }
        // Dark Trap metallic bell pluck + octave echo
        if (effTrap) {
          const bellOsc = this.ctx.createOscillator();
          const bellGain = this.ctx.createGain();
          bellOsc.type = 'sine';
          bellOsc.frequency.setValueAtTime(freq * 2, now);
          bellGain.gain.setValueAtTime(isChorusOrDrop ? 0.056 : 0.044, now);
          bellGain.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 1.35);
          bellOsc.connect(bellGain);
          bellGain.connect(bus);
          bellOsc.start(now);
          bellOsc.stop(now + stepDur * 1.4);
          playLead(now + stepDur * 2.0, 0.024);
        }
      }
    }
  }

  public getState(): RadioState {
    const st = this.getStation();
    const tr = this.getTrack();
    return {
      stationIndex: this.stationIndex,
      stationName: st.name,
      stationFrequency: st.frequency,
      tunedMhz: st.isOff ? 0 : this.tunedMhz,
      signalStrength: st.isOff ? 0 : this.signalStrength,
      stationBpm: tr.customBpm ?? st.bpm,
      stationGenre: st.genre,
      stationGenreGroup: st.genreGroup,
      stationColor: st.color,
      isSpotlight: !!st.isSpotlight,
      trackIndex: this.trackIndex % st.tracks.length,
      trackTitle: tr.title,
      trackArtist: tr.artist,
      trackNumber: (this.trackIndex % st.tracks.length) + 1,
      trackCount: st.tracks.length,
      trackProgress: st.isOff ? 0 : Math.min(1, this.trackElapsed / tr.duration),
      isOff: !!st.isOff,
      isPlaying: this.isPlaying,
      beatEnergy: this.beatEnergy,
      bassEnergy: this.bassEnergy,
      midEnergy: this.midEnergy,
      highEnergy: this.highEnergy,
      djName: st.djName,
      djTagline: st.djTagline,
      djLine: this.djLineTimer > 0 ? this.djLine : st.djSnippets[0],
      djSpeaking: this.djSpeaking,
      isTalkRadio: !!st.isTalkRadio,
      activeSpeaker: this.activeSpeaker || st.djName,
      volume: this.volume,
      portable: this.portable,
      trackIsCustom: !!tr.isCustom,
      trackIsAudioFile: !!tr.audioUrl,
      mixBassBoostDb: this.mixBassBoostDb,
      mixFilterCutoff: this.mixFilterCutoff,
      spatialMode: this.spatialMode,
      spatialDistance: this.spatialDistance,
      cabinBassActive: this.cabinBassActive,
      speedFxLevel: this.speedFxLevel,
    };
  }

  public dispose() {
    this.stopDjSpeech();
    this.pauseLocalAudio();
    if (this.audioElSource) {
      try {
        this.audioElSource.disconnect();
      } catch {
        // Ignore
      }
      this.audioElSource = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.src = '';
      } catch {
        // Ignore
      }
      this.audioEl = null;
    }
    for (const u of this.audioObjectUrls) {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // Ignore
      }
    }
    this.audioObjectUrls = [];
    if (this.bassBoostNode) {
      try {
        this.bassBoostNode.disconnect();
      } catch {
        // Ignore
      }
      this.bassBoostNode = null;
    }
    if (this.mixFilterNode) {
      try {
        this.mixFilterNode.disconnect();
      } catch {
        // Ignore
      }
      this.mixFilterNode = null;
    }
    if (this.spatialPanner) {
      try {
        this.spatialPanner.disconnect();
      } catch {
        // Ignore
      }
      this.spatialPanner = null;
    }
    if (this.ambientFilter) {
      try {
        this.ambientFilter.disconnect();
      } catch {
        // Ignore
      }
      this.ambientFilter = null;
    }
    if (this.ambientPanner) {
      try {
        this.ambientPanner.disconnect();
      } catch {
        // Ignore
      }
      this.ambientPanner = null;
    }
    if (this.ambientGain) {
      try {
        this.ambientGain.disconnect();
      } catch {
        // Ignore
      }
      this.ambientGain = null;
    }
    if (this.staticSource) {
      try {
        this.staticSource.stop();
        this.staticSource.disconnect();
      } catch {
        // Ignore
      }
      this.staticSource = null;
    }
    if (this.staticGain) {
      try {
        this.staticGain.disconnect();
      } catch {
        // Ignore
      }
      this.staticGain = null;
    }
    if (this.satNode) {
      try {
        this.satNode.disconnect();
      } catch {
        // Ignore
      }
      this.satNode = null;
    }
    if (this.radioGain) {
      try {
        this.radioGain.disconnect();
      } catch {
        // Ignore
      }
      this.radioGain = null;
    }
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
  }
}
