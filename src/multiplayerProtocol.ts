import type { CarPaintFinish, RimStyle, SpoilerStyle, VehicleKind } from './types';

export const MP_GLOBAL_ROOM_ID = 'global-city';
export type MpActivityMode = 'cruise' | 'race' | 'heist';
export type MpAvatarMode = 'foot' | 'car' | 'heli';
export type MpCrewRole = 'HAKER' | 'STRZELEC' | 'KIEROWCA' | 'DEMOLITION';

export const MP_GANG_COLORS = [
  { id: 'pink', label: 'NEON PINK', css: '#ff4fa8' },
  { id: 'cyan', label: 'CYBER CYAN', css: '#26e6ff' },
  { id: 'gold', label: 'GOLD CARTEL', css: '#ffca3a' },
  { id: 'lime', label: 'GROVE LIME', css: '#4dff91' },
  { id: 'violet', label: 'BALLAS PURPLE', css: '#b366ff' },
  { id: 'crimson', label: 'RED SYNDICATE', css: '#ff4258' },
] as const;

export interface MpGangMember {
  id: string;
  name: string;
  role: 'BOSS' | 'CZŁONEK';
  joinedAt: number;
}

export interface MpGangState {
  gangId: string;
  name: string;
  tag: string;
  color: string;
  leaderId: string;
  leaderName: string;
  members: MpGangMember[];
  rallyPoint: { x: number; z: number; label: string } | null;
  createdAt: number;
}

export interface MpCharacterAppearance {
  shirtColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
  hatStyle?: string;
  outfitStyle?: string;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  speed: number;
  mode: MpAvatarMode;
  vehicleKind?: VehicleKind;
  vehicleName?: string;
  bodyColor?: number;
  paintFinish?: CarPaintFinish;
  pearlColor?: number;
  rimStyle?: RimStyle;
  rimColor?: number;
  spoilerStyle?: SpoilerStyle;
  neonColor?: number | null;
  neonMode?: 'steady' | 'pulse' | 'strobe';
  nitroActive?: boolean;
  nitroFlameColor?: number | null;
  honking?: boolean;
  firing?: boolean;
  character?: MpCharacterAppearance;
  wantedLevel: number;
  activity: MpActivityMode;
  gangId?: string | null;
  gangTag?: string | null;
  gangColor?: string | null;
  updatedAt: number;
}

export interface MpRaceParticipant {
  id: string;
  name: string;
  vehicleName: string;
  checkpointIndex: number;
  finishedAtMs: number | null;
  rank: number | null;
}

export interface MpRaceState {
  raceId: string;
  trackId: string;
  title: string;
  subtitle: string;
  hostId: string;
  hostName: string;
  rewardPool: number;
  status: 'lobby' | 'countdown' | 'racing' | 'finished';
  countdownSec: number;
  startedAt: number | null;
  checkpoints: Array<{ x: number; z: number }>;
  participants: MpRaceParticipant[];
}

export interface MpTurfZoneDef {
  zoneId: string;
  name: string;
  district: string;
  safehouseName: string;
  x: number;
  z: number;
  radius: number;
  incomePerTick: number;
}

export interface MpTurfPresentGang {
  gangId: string;
  tag: string;
  color: string;
  count: number;
}

export interface MpTurfZoneState extends MpTurfZoneDef {
  ownerGangId: string | null;
  ownerGangTag: string | null;
  ownerGangName: string | null;
  ownerGangColor: string | null;
  capturingGangId: string | null;
  capturingGangTag: string | null;
  capturingGangColor: string | null;
  captureProgress: number; // 0..100
  contested: boolean;
  safehouseDominated: boolean;
  presentGangs: MpTurfPresentGang[];
  nextPayoutSec: number;
}

export const MP_TURF_ZONES: MpTurfZoneDef[] = [
  {
    zoneId: 'downtown_plaza',
    name: 'PLAC VICE TOWER',
    district: 'CENTRUM',
    safehouseName: 'Apartament Vice Tower',
    x: 26,
    z: -26,
    radius: 26,
    incomePerTick: 1250,
  },
  {
    zoneId: 'ocean_boardwalk',
    name: 'PROMENADA OCEAN BEACH',
    district: 'WYBRZEŻE',
    safehouseName: 'Klub Plażowy Malibu',
    x: 217.8,
    z: 61.8,
    radius: 26,
    incomePerTick: 1150,
  },
  {
    zoneId: 'midtown_neon',
    name: 'ALEJA NEONÓW MIDTOWN',
    district: 'MIDTOWN',
    safehouseName: 'Kryjówka Neon Arcade',
    x: 113.8,
    z: -146.2,
    radius: 26,
    incomePerTick: 1050,
  },
  {
    zoneId: 'westside_docks',
    name: 'PORT I DOKI ZACHODNIE',
    district: 'PORT',
    safehouseName: 'Baza Kontenerowa #7',
    x: -146.2,
    z: 113.8,
    radius: 28,
    incomePerTick: 950,
  },
  {
    zoneId: 'vinewood_heights',
    name: 'WZGÓRZA NORTH HEIGHTS',
    district: 'WZGÓRZA',
    safehouseName: 'Willa North Heights',
    x: -94.2,
    z: -146.2,
    radius: 26,
    incomePerTick: 1350,
  },
  {
    zoneId: 'south_industrial',
    name: 'MAGAZYNY SOUTH BAY',
    district: 'POŁUDNIE',
    safehouseName: 'Magazyn South Bay HQ',
    x: 61.8,
    z: 165.8,
    radius: 26,
    incomePerTick: 900,
  },
];

export interface MpHeistMember {
  id: string;
  name: string;
  role: MpCrewRole;
  ready: boolean;
  arrived: boolean;
  inGetawayZone?: boolean;
  lootCarried: number;
  escaped: boolean;
}

export type MpHeistPhase =
  | 'lobby'
  | 'approach'
  | 'hack_security'
  | 'drill_vault'
  | 'breach'
  | 'loot'
  | 'getaway'
  | 'escape'
  | 'completed';

export interface MpHeliLzDef {
  lzId: string;
  lzName: string;
  district: string;
  turfZoneId?: string;
  x: number;
  z: number;
  radius: number;
}

export const MP_HELI_EXTRACTION_LZS: MpHeliLzDef[] = [
  {
    lzId: 'lz_ocean_pier',
    lzName: 'OCEAN PIER LZ-ALPHA',
    district: 'WYBRZEŻE',
    turfZoneId: 'ocean_boardwalk',
    x: 260,
    z: 0,
    radius: 17,
  },
  {
    lzId: 'lz_downtown_heli',
    lzName: 'DOWNTOWN PLAZA LZ-BRAVO',
    district: 'CENTRUM',
    turfZoneId: 'downtown_plaza',
    x: 0,
    z: -104,
    radius: 17,
  },
  {
    lzId: 'lz_west_docks',
    lzName: 'PORT CARGO LZ-CHARLIE',
    district: 'PORT',
    turfZoneId: 'westside_docks',
    x: -208,
    z: 104,
    radius: 18,
  },
  {
    lzId: 'lz_north_heights',
    lzName: 'NORTH HEIGHTS LZ-DELTA',
    district: 'WZGÓRZA',
    turfZoneId: 'vinewood_heights',
    x: -104,
    z: -208,
    radius: 17,
  },
  {
    lzId: 'lz_south_strip',
    lzName: 'SOUTH BAY AIRSTRIP LZ-ECHO',
    district: 'POŁUDNIE',
    turfZoneId: 'south_industrial',
    x: 104,
    z: 208,
    radius: 18,
  },
  {
    lzId: 'lz_midtown_park',
    lzName: 'MIDTOWN PARK LZ-FOXTROT',
    district: 'MIDTOWN',
    turfZoneId: 'midtown_neon',
    x: 156,
    z: -156,
    radius: 17,
  },
];

export type MpHeliExtractionStatus = 'standby' | 'inbound' | 'hovering' | 'relocating' | 'departed';

export interface MpHeliExtractionState {
  active: boolean;
  status: MpHeliExtractionStatus;
  lzId: string;
  lzName: string;
  district: string;
  x: number;
  z: number;
  radius: number;
  etaSec: number;
  windowSec: number;
  maxWindowSec: number;
  heatLevel: number;
  relocations: number;
  flareLit: boolean;
  flareByName: string | null;
  bonusPct: number;
  boardedMemberIds: string[];
}

export interface MpHeistState {
  heistId: string;
  scenarioId: string;
  title: string;
  subtitle: string;
  hostId: string;
  hostName: string;
  gangId?: string | null;
  gangTag?: string | null;
  gangColor?: string | null;
  securityPos: { x: number; z: number };
  targetPos: { x: number; z: number };
  getawayPos: { x: number; z: number };
  escapePos: { x: number; z: number };
  rewardPerPlayer: number;
  phase: MpHeistPhase;
  securityHackProgress: number; // 0..100
  securityDisabled: boolean;
  drillProgress: number; // 0..100
  drillHeat: number; // 0..100
  drillJammed: boolean;
  breachProgress: number; // 0..100 mirror of drillProgress
  getawayCarReady: boolean;
  getawayDriverName: string | null;
  lootBagsCollected: number;
  lootBagsTotal: number;
  swatDefeated: number;
  wantedStars: number;
  heliExtraction?: MpHeliExtractionState | null;
  members: MpHeistMember[];
}

export interface MpChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  system?: boolean;
  gangTag?: string;
  gangColor?: string;
  gangOnly?: boolean;
  ts: number;
}

export interface MpSharedWaypoint {
  x: number;
  z: number;
  senderName: string;
  label: string;
}

export interface MpRaceTrackDef {
  id: string;
  title: string;
  subtitle: string;
  rewardPool: number;
  startYaw: number;
  checkpoints: Array<{ x: number; z: number }>;
}

export interface MpHeistScenarioDef {
  id: string;
  title: string;
  subtitle: string;
  securityPos: { x: number; z: number };
  targetPos: { x: number; z: number };
  getawayPos: { x: number; z: number };
  escapePos: { x: number; z: number };
  rewardPerPlayer: number;
  lootBagsTotal: number;
  wantedStars: number;
}

export const MP_CREW_ROLES: MpCrewRole[] = ['HAKER', 'STRZELEC', 'KIEROWCA', 'DEMOLITION'];

export const MP_RACE_TRACKS: MpRaceTrackDef[] = [
  {
    id: 'downtown_gp',
    title: 'CENTRUM GRAND PRIX',
    subtitle: 'Techniczna pętla w sercu wieżowców (6 bramek)',
    rewardPool: 4400,
    startYaw: Math.PI / 2,
    checkpoints: [
      { x: 0, z: 0 },
      { x: 104, z: 0 },
      { x: 156, z: -104 },
      { x: 52, z: -156 },
      { x: -104, z: -104 },
      { x: -52, z: 0 },
    ],
  },
  {
    id: 'ocean_sprint',
    title: 'OCEAN BEACH DRAG',
    subtitle: 'Szybka prosta nad oceanem i bulwarem (6 bramek)',
    rewardPool: 5200,
    startYaw: 0,
    checkpoints: [
      { x: 208, z: -156 },
      { x: 208, z: 0 },
      { x: 260, z: 156 },
      { x: 208, z: 312 },
      { x: 156, z: 156 },
      { x: 208, z: -52 },
    ],
  },
  {
    id: 'cross_city_midnight',
    title: 'CROSS-CITY MIDNIGHT',
    subtitle: 'Długodystansowy sprint przez całe Los Santos (7 bramek)',
    rewardPool: 6800,
    startYaw: Math.PI / 2,
    checkpoints: [
      { x: -156, z: 52 },
      { x: 0, z: 52 },
      { x: 156, z: 104 },
      { x: 260, z: -52 },
      { x: 104, z: -208 },
      { x: -104, z: -156 },
      { x: -156, z: 0 },
    ],
  },
];

export const MP_HEIST_SCENARIOS: MpHeistScenarioDef[] = [
  {
    id: 'vice_central_bank',
    title: 'BANK CENTRALNY VICE (KOOP)',
    subtitle: 'Zhakuj terminal → przewierć skarbiec → zsynchronizowana ucieczka gangu',
    securityPos: { x: 40, z: -42 },
    targetPos: { x: 52, z: -52 },
    getawayPos: { x: 64, z: -38 },
    escapePos: { x: -156, z: 156 },
    rewardPerPlayer: 11500,
    lootBagsTotal: 8,
    wantedStars: 4,
  },
  {
    id: 'diamond_vault',
    title: 'DIAMOND BANK & CASINO',
    subtitle: 'Włam do systemu ochrony, przewierć skarbiec i wywieź złoto',
    securityPos: { x: 144, z: -42 },
    targetPos: { x: 156, z: -52 },
    getawayPos: { x: 168, z: -40 },
    escapePos: { x: 260, z: 0 },
    rewardPerPlayer: 9500,
    lootBagsTotal: 8,
    wantedStars: 3,
  },
  {
    id: 'pacific_reserve',
    title: 'REZERWA FEDERALNA',
    subtitle: 'Pełny skok ekipy: hakowanie laserów, wiertło termiczne i konwój ucieczkowy',
    securityPos: { x: -12, z: -94 },
    targetPos: { x: 0, z: -104 },
    getawayPos: { x: 14, z: -92 },
    escapePos: { x: -208, z: 52 },
    rewardPerPlayer: 12800,
    lootBagsTotal: 10,
    wantedStars: 4,
  },
  {
    id: 'docks_convoy',
    title: 'SKARBIEC WESTSIDE PORT',
    subtitle: 'Szybki skok gangu na sejf portowy + ewakuacja przez most',
    securityPos: { x: -168, z: 96 },
    targetPos: { x: -156, z: 104 },
    getawayPos: { x: -142, z: 94 },
    escapePos: { x: 104, z: 208 },
    rewardPerPlayer: 8200,
    lootBagsTotal: 6,
    wantedStars: 3,
  },
];

export type ClientToServerMsg =
  | {
      type: 'mp:join';
      roomId: string;
      name: string;
      character?: MpCharacterAppearance;
    }
  | {
      type: 'mp:state';
      state: Omit<RemotePlayerState, 'id' | 'name' | 'roomId' | 'updatedAt'>;
    }
  | { type: 'mp:chat'; text: string }
  | { type: 'mp:gang_create'; name: string; tag: string; color: string }
  | { type: 'mp:gang_join'; gangId: string }
  | { type: 'mp:gang_leave' }
  | { type: 'mp:gang_rally'; x: number; z: number; label?: string }
  | { type: 'mp:gang_chat'; text: string }
  | { type: 'mp:share_waypoint'; x: number; z: number; label?: string }
  | { type: 'mp:race_create'; trackId: string }
  | { type: 'mp:race_join' }
  | { type: 'mp:race_leave' }
  | { type: 'mp:race_start' }
  | { type: 'mp:race_checkpoint'; raceId: string; index: number }
  | { type: 'mp:heist_create'; scenarioId: string; role?: MpCrewRole }
  | { type: 'mp:heist_join'; role?: MpCrewRole }
  | { type: 'mp:heist_leave' }
  | { type: 'mp:heist_ready'; ready?: boolean; role?: MpCrewRole }
  | { type: 'mp:heist_start' }
  | {
      type: 'mp:heist_action';
      heistId: string;
      action:
        | 'arrive'
        | 'hack_tick'
        | 'drill_tick'
        | 'unjam_drill'
        | 'breach_tick'
        | 'collect_bag'
        | 'getaway_ready'
        | 'pop_flare'
        | 'board_heli'
        | 'request_relocate'
        | 'swat_kill'
        | 'escaped';
    };

export type ServerToClientMsg =
  | {
      type: 'mp:welcome';
      selfId: string;
      roomId: string;
      players: RemotePlayerState[];
      gangs: MpGangState[];
      turf: MpTurfZoneState[];
      race: MpRaceState | null;
      heist: MpHeistState | null;
      chat: MpChatMessage[];
      waypoint: MpSharedWaypoint | null;
    }
  | { type: 'mp:player_joined'; player: RemotePlayerState }
  | { type: 'mp:player_left'; playerId: string; name: string }
  | { type: 'mp:player_state'; player: RemotePlayerState }
  | { type: 'mp:gangs_state'; gangs: MpGangState[] }
  | { type: 'mp:turf_state'; zones: MpTurfZoneState[] }
  | { type: 'mp:turf_payout'; amount: number; ownedCount: number; dominationBonus: boolean; districtSummary: string }
  | { type: 'mp:turf_captured'; zoneId: string; zoneName: string; gangTag: string; gangName: string; gangColor: string }
  | { type: 'mp:chat'; message: MpChatMessage }
  | { type: 'mp:waypoint'; waypoint: MpSharedWaypoint | null }
  | { type: 'mp:race_state'; race: MpRaceState | null }
  | { type: 'mp:race_payout'; raceId: string; rank: number; payout: number; title: string }
  | { type: 'mp:heist_state'; heist: MpHeistState | null }
  | {
      type: 'mp:heist_heli_event';
      heistId: string;
      kind: 'dispatched' | 'arrived' | 'relocated' | 'flare' | 'boarded' | 'liftoff';
      lzName: string;
      district: string;
      x: number;
      z: number;
      message: string;
    }
  | { type: 'mp:heist_payout'; heistId: string; payout: number; title: string }
  | { type: 'mp:error'; message: string };
