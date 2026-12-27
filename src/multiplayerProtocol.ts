import type { CarPaintFinish, RimStyle, SpoilerStyle, VehicleKind } from './types';

export type MpActivityMode = 'cruise' | 'race' | 'heist';
export type MpAvatarMode = 'foot' | 'car' | 'heli';
export type MpCrewRole = 'HAKER' | 'STRZELEC' | 'KIEROWCA' | 'DEMOLITION';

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

export interface MpHeistMember {
  id: string;
  name: string;
  role: MpCrewRole;
  ready: boolean;
  arrived: boolean;
  lootCarried: number;
  escaped: boolean;
}

export type MpHeistPhase = 'lobby' | 'approach' | 'breach' | 'loot' | 'escape' | 'completed';

export interface MpHeistState {
  heistId: string;
  scenarioId: string;
  title: string;
  subtitle: string;
  hostId: string;
  hostName: string;
  targetPos: { x: number; z: number };
  escapePos: { x: number; z: number };
  rewardPerPlayer: number;
  phase: MpHeistPhase;
  breachProgress: number; // 0..100
  lootBagsCollected: number;
  lootBagsTotal: number;
  swatDefeated: number;
  wantedStars: number;
  members: MpHeistMember[];
}

export interface MpChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  system?: boolean;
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
  targetPos: { x: number; z: number };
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
    id: 'diamond_vault',
    title: 'DIAMOND BANK & CASINO',
    subtitle: 'Włam do głównego skarbca i zgarnij 8 worków złota',
    targetPos: { x: 156, z: -52 },
    escapePos: { x: 260, z: 0 },
    rewardPerPlayer: 7500,
    lootBagsTotal: 8,
    wantedStars: 3,
  },
  {
    id: 'pacific_reserve',
    title: 'REZERWA FEDERALNA',
    subtitle: 'Złam zabezpieczenia wieżowca w śródmieściu',
    targetPos: { x: 0, z: -104 },
    escapePos: { x: -208, z: 52 },
    rewardPerPlayer: 9200,
    lootBagsTotal: 10,
    wantedStars: 4,
  },
  {
    id: 'docks_convoy',
    title: 'SKARBIEC WESTSIDE PORT',
    subtitle: 'Szybki skok ekipy na magazyn kontenerowy',
    targetPos: { x: -156, z: 104 },
    escapePos: { x: 104, z: 208 },
    rewardPerPlayer: 6400,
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
      action: 'arrive' | 'breach_tick' | 'collect_bag' | 'swat_kill' | 'escaped';
    };

export type ServerToClientMsg =
  | {
      type: 'mp:welcome';
      selfId: string;
      roomId: string;
      players: RemotePlayerState[];
      race: MpRaceState | null;
      heist: MpHeistState | null;
      chat: MpChatMessage[];
      waypoint: MpSharedWaypoint | null;
    }
  | { type: 'mp:player_joined'; player: RemotePlayerState }
  | { type: 'mp:player_left'; playerId: string; name: string }
  | { type: 'mp:player_state'; player: RemotePlayerState }
  | { type: 'mp:chat'; message: MpChatMessage }
  | { type: 'mp:waypoint'; waypoint: MpSharedWaypoint | null }
  | { type: 'mp:race_state'; race: MpRaceState | null }
  | { type: 'mp:race_payout'; raceId: string; rank: number; payout: number; title: string }
  | { type: 'mp:heist_state'; heist: MpHeistState | null }
  | { type: 'mp:heist_payout'; heistId: string; payout: number; title: string }
  | { type: 'mp:error'; message: string };
