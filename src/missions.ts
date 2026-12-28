import * as THREE from 'three';
import { buildCharacterModel, type BuiltCharacter } from './models';
import { ROAD_CENTERS, snapOffRoadToSidewalk } from './city';
import { getLocationInfo } from './streets';
import type { WeaponId } from './types';

export type ContractKind = 'story' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway' | 'taxi' | 'ambulance';
export type MissionChannel = 'phone' | 'street';
export type HeistObjectiveType = 'vault_breach' | 'armored_convoy' | 'cyber_extract' | 'vip_takedown' | 'hot_courier';
export type ComplicationModifier = 'swat_response' | 'tight_timer' | 'stealth_escape' | 'heavy_escort' | 'clean_car_bonus';
export type LosSantosDistrictHint =
  | 'downtown'
  | 'vinewood'
  | 'coastal'
  | 'marina'
  | 'industrial'
  | 'chinatown'
  | 'cyber_strip'
  | 'arts_district'
  | 'midtown'
  | 'suburbs'
  | 'skyport';

export type StoryStageKind = 'goto' | 'hold' | 'steal_car' | 'evade_wanted' | 'deliver_car' | 'assassinate';

export interface DispatchDialogues {
  intro: string;
  midpoint: string;
  escalation: string;
  extraction: string;
  complete: string;
}

export interface AiCheckpointDef {
  name: string;
  districtHint: LosSantosDistrictHint;
  action: StoryStageKind;
  objective: string;
  dialogue: string;
  timeBonusSec: number;
  cashBonus: number;
  holdSeconds?: number;
  wantedTrigger?: number;
}

export interface RewardSummaryDef {
  codename: string;
  reputationBonus: number;
  armorRefill: boolean;
  nitroRefill: boolean;
  bonusCondition: string;
}

export interface StoryStageDef {
  kind: StoryStageKind;
  label: string;
  objective: string;
  dialogue: string;
  target?: { x: number; z: number };
  districtHint?: string;
  wantedTrigger?: number;
  timeBonus?: number;
  cashBonus?: number;
  setStageTimer?: number;
  holdSeconds?: number;
  guardCount?: number;
  targetName?: string;
  targetRole?: string;
  dispatchEvent?: string;
}

export interface GeneratedMissionPayload {
  kind: 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway';
  channel?: MissionChannel;
  fixerId?: string;
  fixerPhone?: string;
  smsPreview?: string;
  title: string;
  npcName: string;
  npcRole: string;
  npcBrief: string;
  description: string;
  routeStyle: 'downtown' | 'vinewood' | 'coastal' | 'industrial' | 'cross_city';
  heistObjectiveType?: HeistObjectiveType;
  complicationModifier?: ComplicationModifier;
  randomizedObjectives?: string[];
  checkpoints?: AiCheckpointDef[];
  wantedStars: number;
  timeLimitSec: number;
  baseReward: number;
  bonusCashMultiplier?: number;
  rewardWeaponDrop?: WeaponId | 'none';
  bonusLoot: string;
  rewardSummary?: RewardSummaryDef;
  targetName?: string;
  targetRole?: string;
  guardCount?: number;
  dispatchCallsign?: string;
  dispatchDialogues?: DispatchDialogues;
  stageLines: string[];
}

export interface MissionContract {
  id: string;
  kind: ContractKind;
  channel?: MissionChannel;
  fixerId?: string;
  fixerPhone?: string;
  smsPreview?: string;
  chapterNum?: number;
  title: string;
  npcName: string;
  npcRole: string;
  npcBrief: string;
  npcShirt: number;
  npcPants: number;
  npcSkin: number;
  description: string;
  reward: number;
  bonusCashMultiplier?: number;
  rewardWeaponDrop?: WeaponId | 'none';
  rewardSummary?: RewardSummaryDef;
  heistObjectiveType?: HeistObjectiveType;
  complicationModifier?: ComplicationModifier;
  randomizedObjectives?: string[];
  checkpointLabels?: string[];
  checkpointCashBonuses?: number[];
  timeLimit: number; // seconds (0 = no timer)
  timeBonusPerCp?: number; // seconds added on passing each race checkpoint
  wantedOnPickup?: number;
  bonusLoot?: string;
  targetName?: string;
  targetRole?: string;
  guardCount?: number;
  dispatchCallsign?: string;
  dispatchDialogues?: DispatchDialogues;
  isGenerated?: boolean;
  phoneUnread?: boolean;
  createdAt?: number;
  streetAddress?: string;
  startPos: { x: number; z: number };
  waypoints: Array<{ x: number; z: number }>;
  storyStages?: StoryStageDef[];
}

export interface RaceCompletionMeta {
  elapsed: number;
  isNewRecord: boolean;
  bestTimeSec: number;
}

export interface MissionSnapshot {
  activeId: string | null;
  activeTitle: string;
  activeKind: ContractKind | null;
  activeIsGenerated?: boolean;
  activeObjective: string;
  activeStep: number;
  activeTotal: number;
  activeTimer: number;
  activeElapsed: number;
  activeCountdownLabel: string;
  activeBestTimeSec: number | null;
  activeProgress: number; // 0..1 (vault/hold/evade progress)
  activeReward: number;
  activeCheckpointBonusesEarned?: number;
  activeDistMeters: number;
  activeHeistObjectiveType?: HeistObjectiveType;
  activeComplication?: ComplicationModifier;
  activeBonusLoot?: string;
  activeWeaponDrop?: WeaponId | 'none';
  activeBonusMultiplier?: number;
  activeRewardSummary?: RewardSummaryDef;
  unreadPhoneCount: number;
  storyChapter: number;
  storyStages: Array<{ label: string; done: boolean; active: boolean; cashBonus?: number }>;
  activeCheckpoints: Array<{ x: number; z: number; label: string; done: boolean; active: boolean; cashBonus: number }>;
  storyCompletedCount: number;
  storyTotalCount: number;
  activeTarget: { x: number; z: number } | null;
  activeNextTarget: { x: number; z: number } | null;
  contracts: Array<{
    id: string;
    kind: ContractKind;
    channel?: MissionChannel;
    fixerId?: string;
    fixerPhone?: string;
    smsPreview?: string;
    title: string;
    npcName: string;
    npcRole: string;
    reward: number;
    bonusCashMultiplier?: number;
    rewardWeaponDrop?: WeaponId | 'none';
    rewardSummary?: RewardSummaryDef;
    heistObjectiveType?: HeistObjectiveType;
    complicationModifier?: ComplicationModifier;
    randomizedObjectives?: string[];
    wantedStars?: number;
    description: string;
    startX: number;
    startZ: number;
    bestTimeSec: number | null;
    completed: boolean;
    chapterNum?: number;
    stageCount?: number;
    bonusLoot?: string;
    targetName?: string;
    dispatchCallsign?: string;
    isGenerated?: boolean;
    phoneUnread?: boolean;
    createdAt?: number;
    streetAddress?: string;
  }>;
}

const RACE_RECORDS_KEY = 'gtxr_race_records';
const STORY_DONE_KEY = 'gtxr_story_done_v1';
const AI_CONTRACTS_KEY = 'gtxr_ai_missions_v1';

function loadRaceRecords(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(RACE_RECORDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function saveRaceRecords(records: Record<string, number>) {
  try {
    window.localStorage.setItem(RACE_RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function loadStoryCompleted(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(STORY_DONE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function saveStoryCompleted(records: Record<string, boolean>) {
  try {
    window.localStorage.setItem(STORY_DONE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

const HOSPITAL_DROP = { x: 52, z: -42 };
const HOSPITAL_NORTH = { x: -52, z: -144 };

export const MISSION_CONTRACTS: MissionContract[] = [
  {
    id: 'story_package',
    kind: 'story',
    chapterNum: 1,
    title: 'FABUŁA I: EKSPRESOWY KURIER',
    npcName: 'MARCUS',
    npcRole: 'PODZIEMNY KURIER',
    npcBrief: 'Odbierz gorącą paczkę ze Wschodnich Doków i dostarcz ją do kryjówki przed końcem czasu!',
    npcShirt: 0xd97706,
    npcPants: 0x181c24,
    npcSkin: 0x8f5b3a,
    description: 'Misja fabularna (3 etapy): Zgarnij ładunek, przebij się przez patrole policji i dostarcz go na czas.',
    reward: 2400,
    timeLimit: 85,
    startPos: { x: 52, z: 52 },
    waypoints: [
      { x: 156, z: -104 },
      { x: 52, z: 156 },
      { x: -104, z: 52 },
    ],
    storyStages: [
      {
        kind: 'hold',
        holdSeconds: 1.4,
        label: 'Odbierz skrzynię w dokach',
        objective: 'Podjedź do skrzyni kurierskiej i zabierz ładunek (1.4s)',
        dialogue: 'MARCUS: Skrzynia jest ukryta na wschodzie przy magazynach. Zgarnij ją i patrz na zegar!',
        target: { x: 156, z: -104 },
      },
      {
        kind: 'goto',
        label: 'Przebij się przez punkt kontrolny',
        objective: 'Gaz do dechy Południowym Bulwarem — uważaj na policję!',
        dialogue: 'MARCUS: Paczka ma nadajnik! Jednostki właśnie namierzyły twoją trasę — wciśnij gaz!',
        target: { x: 52, z: 156 },
        wantedTrigger: 2,
        timeBonus: 28,
      },
      {
        kind: 'goto',
        label: 'Dostarcz paczkę do kryjówki',
        objective: 'Dostarcz paczkę do Zachodniej Kryjówki przed końcem czasu!',
        dialogue: 'MARCUS: Już prawie na miejscu! Zrzuć paczkę w zachodniej kryjówce i odbierz swoją dolę!',
        target: { x: -104, z: 52 },
        timeBonus: 18,
      },
    ],
  },
  {
    id: 'story_mafia_car',
    kind: 'story',
    chapterNum: 2,
    title: 'FABUŁA II: KRADZIEŻ FURY MAFII',
    npcName: 'VIKTOR',
    npcRole: 'BOSS SYNDYKATU',
    npcBrief: 'Mafia pilnuje stuningowanego Infernusa GT na północy. Zlikwiduj ochronę, ukradnij wóz i schowaj go!',
    npcShirt: 0x1b202b,
    npcPants: 0x0f131b,
    npcSkin: 0xe0b692,
    description: 'Misja fabularna (3 etapy): Zlikwiduj ochroniarzy, ukradnij czarnego Infernusa GT, zgub policję i zaparkuj go.',
    reward: 3600,
    timeLimit: 0,
    startPos: { x: -52, z: 52 },
    waypoints: [
      { x: 104, z: -156 },
      { x: 104, z: -156 },
      { x: -156, z: 156 },
    ],
    storyStages: [
      {
        kind: 'steal_car',
        label: 'Ukradnij furę mafii (wyczyść ochronę)',
        objective: 'Wyeliminuj ochronę i wsiądź [E] do czarnego Infernusa GT!',
        dialogue: 'VIKTOR: Ludzie Dona Morettiego pilnują jego ukochanego Infernusa GT. Zlikwiduj ich i zabieraj kluczyki!',
        target: { x: 104, z: -156 },
      },
      {
        kind: 'evade_wanted',
        label: 'Zgub pościg policyjny ★',
        objective: 'Ucieknij policji skradzionym autem (wyzeruj wszystkie gwiazdki!)',
        dialogue: 'VIKTOR: Alarm wyje na całą dzielnicę! Zgub radiowozy w zaułkach, zanim przywieziesz go do dziupli!',
        wantedTrigger: 3,
      },
      {
        kind: 'deliver_car',
        label: 'Dostarcz auto mafii do dziupli',
        objective: 'Wjedź skradzionym Infernusem GT do strefy Południowo-Zachodniego Garażu!',
        dialogue: 'VIKTOR: Droga wolna! Wprowadź to cacko do kryjówki — tylko go nie zarysuj!',
        target: { x: -156, z: 156 },
        setStageTimer: 85,
      },
    ],
  },
  {
    id: 'story_escape',
    kind: 'story',
    chapterNum: 3,
    title: 'FABUŁA III: GORĄCA UCIECZKA',
    npcName: 'ELENA',
    npcRole: 'FIXER I WYWIAD',
    npcBrief: 'Zgarnij zaszyfrowane pliki w centrum i przetrwaj czterogwiazdkową obławę SWAT!',
    npcShirt: 0x9b2868,
    npcPants: 0x1a1e28,
    npcSkin: 0xd4a47e,
    description: 'Misja fabularna (3 etapy): Przechwyć dysk z danymi, zgub 4-gwiazdkowy pościg i dotrzyj na wybrzeże.',
    reward: 4200,
    timeLimit: 0,
    startPos: { x: -52, z: -52 },
    waypoints: [
      { x: 0, z: -104 },
      { x: 0, z: -104 },
      { x: 208, z: 156 },
    ],
    storyStages: [
      {
        kind: 'hold',
        holdSeconds: 1.2,
        label: 'Zgarnij zaszyfrowany dysk',
        objective: 'Dotrzyj do punktu w centrum i zabierz dysk (1.2s)',
        dialogue: 'ELENA: Dysk czeka w centrum. Zgarnij go szybko — miej gotowe auto do ucieczki, to pachnie zasadzką!',
        target: { x: 0, z: -104 },
      },
      {
        kind: 'evade_wanted',
        label: 'Przetrwaj i zgub obławę ★★★★',
        objective: 'Wyzeruj wszystkie 4 gwiazdki pościgu (unikaj radiowozów i śmigłowca!)',
        dialogue: 'ELENA: TO ZASADZKA! Oddziały SWAT blokują ulice! Uciekaj bocznymi alejami, aż obława odpuści!',
        wantedTrigger: 4,
        setStageTimer: 135,
      },
      {
        kind: 'goto',
        label: 'Dotrzyj na molo ewakuacyjne',
        objective: 'Jedź do bezpiecznego punktu ewakuacji na Wschodnim Wybrzeżu',
        dialogue: 'ELENA: Jednostki odwołały poszukiwania! Spotkajmy się na południowo-wschodnim wybrzeżu po wypłatę.',
        target: { x: 208, z: 156 },
        setStageTimer: 75,
      },
    ],
  },
  {
    id: 'story_syndicate',
    kind: 'story',
    chapterNum: 4,
    title: 'FABUŁA IV: NOCNY PRZELOT',
    npcName: 'DANTE',
    npcRole: 'OFICER TAKTYCZNY',
    npcBrief: 'Wielki finał! Przechwyć skrzynię Syndykatu, zgub obławę i dostarcz ładunek na molo Ocean Beach!',
    npcShirt: 0xe65319,
    npcPants: 0x181c24,
    npcSkin: 0xc08a62,
    description: 'Finał kampanii (3 etapy): Przejmij ładunek Syndykatu, przetrwaj obławę i ucieknij nad ocean.',
    reward: 5500,
    timeLimit: 0,
    startPos: { x: 104, z: 52 },
    waypoints: [
      { x: -208, z: -156 },
      { x: -208, z: -156 },
      { x: 260, z: -104 },
    ],
    storyStages: [
      {
        kind: 'hold',
        holdSeconds: 1.8,
        label: 'Przejmij skrzynię Syndykatu',
        objective: 'Zabezpiecz główną skrzynię z ładunkiem na północno-zachodnim placu (1.8s)',
        dialogue: 'DANTE: Ostatni konwój z brudną gotówką stoi na północnym zachodzie. Przejmujemy ten ładunek!',
        target: { x: -208, z: -156 },
      },
      {
        kind: 'evade_wanted',
        label: 'Zgub obławę ★★★★',
        objective: 'Wciśnij gaz i zbij poziom poszukiwań do 0★ przed wjazdem na molo!',
        dialogue: 'DANTE: Wszystkie jednostki w mieście siedzą ci na ogonie! Zgub ich za wszelką cenę!',
        wantedTrigger: 4,
        setStageTimer: 140,
      },
      {
        kind: 'goto',
        label: 'Dostarcz ładunek na Ocean Beach',
        objective: 'Dostarcz przejęty ładunek do wschodniego punktu zrzutu przy Ocean Highway',
        dialogue: 'DANTE: Czysta robota! Pędź na wschód w stronę Ocean Beach — czas odebrać fortunę!',
        target: { x: 260, z: -104 },
        setStageTimer: 80,
      },
    ],
  },
  {
    id: 'heist_bank',
    kind: 'heist',
    title: 'NAPAD: BANK CENTRALNY',
    npcName: 'VIKTOR',
    npcRole: 'BOSS MAFIJNY',
    npcBrief: 'Ochrona skarbca w centrum jest słaba — zgarnij gotówkę i znikaj!',
    npcShirt: 0x1e2530,
    npcPants: 0x11151d,
    npcSkin: 0xe0b692,
    description: 'Włam się do skarbca w centrum i dostarcz łup na Wschodni Bulwar.',
    reward: 2500,
    timeLimit: 0,
    wantedOnPickup: 3,
    startPos: { x: 0, z: -52 },
    waypoints: [
      { x: 0, z: -52 },
      { x: 156, z: 52 },
    ],
  },
  {
    id: 'heist_convoy',
    kind: 'heist',
    title: 'NAPAD: KONWÓJ PANCERNY',
    npcName: 'ELENA',
    npcRole: 'INFORMATORKA',
    npcBrief: 'Przechwyć opancerzony konwój na przedmieściach i zgub pościg przy autostradzie.',
    npcShirt: 0x8c2d5e,
    npcPants: 0x1e222a,
    npcSkin: 0xd4a47e,
    description: 'Przejmij gotówkę na zachód od centrum i dostarcz ją do Północnych Doków.',
    reward: 3500,
    timeLimit: 0,
    wantedOnPickup: 3,
    startPos: { x: -156, z: -52 },
    waypoints: [
      { x: -156, z: -52 },
      { x: 208, z: -208 },
    ],
  },
  {
    id: 'heist_docks',
    kind: 'heist',
    title: 'KURIER: PRZERZUT Z DOKÓW',
    npcName: 'MARCUS',
    npcRole: 'PRZEMYTNIK',
    npcBrief: 'Odbierz kontener z Doków Przemysłowych i przewieź go na Południowe Molo!',
    npcShirt: 0x2a6649,
    npcPants: 0x262930,
    npcSkin: 0x8f5b3a,
    description: 'Szybki transport ładunku z doków na południowe przedmieścia (90s).',
    reward: 2900,
    timeLimit: 90,
    wantedOnPickup: 2,
    startPos: { x: 156, z: -156 },
    waypoints: [
      { x: 156, z: -156 },
      { x: -208, z: 156 },
    ],
  },
  {
    id: 'race_ocean',
    kind: 'race',
    title: 'WYŚCIG: NEONOWY SPRINT',
    npcName: 'RICO',
    npcRole: 'PROMOTOR',
    npcBrief: 'Nielegalny sprint przez Neonowy Pas! Każda bramka daje dodatkowy czas.',
    npcShirt: 0xff2fa8,
    npcPants: 0x161924,
    npcSkin: 0xd9a67c,
    description: 'Nielegalny wyścig uliczny: 6 neonowych bramek w centrum (+9s za bramkę).',
    reward: 2200,
    timeLimit: 24,
    timeBonusPerCp: 9,
    wantedOnPickup: 1,
    startPos: { x: 0, z: 0 },
    waypoints: [
      { x: 0, z: -104 },
      { x: 104, z: -104 },
      { x: 104, z: 0 },
      { x: 104, z: 104 },
      { x: -52, z: 104 },
      { x: 0, z: 0 },
    ],
  },
  {
    id: 'race_boulevard',
    kind: 'race',
    title: 'WYŚCIG: ZACHODNI BULWAR',
    npcName: 'DANTE',
    npcRole: 'KIEROWCA ULICZNY',
    npcBrief: 'Gaz do podłogi! Pokaż rywalom, kto rządzi na alejach centrum.',
    npcShirt: 0xff5a1f,
    npcPants: 0x1c212b,
    npcSkin: 0xc08a62,
    description: 'Nielegalny wyścig: 6 punktów kontrolnych w centrum (+10s za bramkę).',
    reward: 2800,
    timeLimit: 25,
    timeBonusPerCp: 10,
    wantedOnPickup: 1,
    startPos: { x: 0, z: 52 },
    waypoints: [
      { x: 0, z: -52 },
      { x: 0, z: -156 },
      { x: -156, z: -156 },
      { x: -156, z: 0 },
      { x: -156, z: 104 },
      { x: 0, z: 52 },
    ],
  },
  {
    id: 'race_coast',
    kind: 'race',
    title: 'WYŚCIG: GRAND PRIX AUTOSTRADY',
    npcName: 'MAYA',
    npcRole: 'KRÓLOWA DRIFTU',
    npcBrief: 'Pełna pętla wzdłuż plaży i obwodnicy — nie zdejmuj nogi z gazu!',
    npcShirt: 0x2088ff,
    npcPants: 0xf0f4f8,
    npcSkin: 0xe8c3a0,
    description: 'Nadmorski tor: 7 szybkich bramek wokół metropolii (+12s za bramkę).',
    reward: 4200,
    timeLimit: 28,
    timeBonusPerCp: 12,
    wantedOnPickup: 2,
    startPos: { x: 260, z: 0 },
    waypoints: [
      { x: 260, z: -156 },
      { x: 208, z: -260 },
      { x: 0, z: -260 },
      { x: -208, z: -208 },
      { x: -260, z: 52 },
      { x: -52, z: 260 },
      { x: 260, z: 156 },
    ],
  },
  {
    id: 'taxi_dispatch',
    kind: 'taxi',
    title: 'TAXI: KURS MIEJSKI',
    npcName: 'CENTRALA TAXI',
    npcRole: 'DYSPOZYTOR',
    npcBrief: 'Zabierz pasażera z krawężnika i dowieź go na miejsce na czas!',
    npcShirt: 0xf4c41c,
    npcPants: 0x232832,
    npcSkin: 0xd4a47e,
    description: 'Odbierz pasażera i dowieź go do celu (+premia za serię).',
    reward: 650,
    timeLimit: 45,
    startPos: { x: 7.4, z: -34 },
    waypoints: [
      { x: 52, z: 26 },
      { x: -52, z: -78 },
    ],
  },
  {
    id: 'ambulance_dispatch',
    kind: 'ambulance',
    title: 'EMS: WEZWANIE RATUNKOWE',
    npcName: 'CENTRALA 112',
    npcRole: 'RATOWNIK',
    npcBrief: 'Ranny mieszkaniec w centrum! Zabierz pacjenta i pędź do Szpitala Centralnego!',
    npcShirt: 0xf4f7fb,
    npcPants: 0x1e2530,
    npcSkin: 0xe8c3a0,
    description: 'Uratuj rannego pacjenta i zawieź go do szpitala — gotówka + uleczenie!',
    reward: 900,
    timeLimit: 44,
    startPos: { x: -7.4, z: 26 },
    waypoints: [
      { x: -52, z: -26 },
      HOSPITAL_DROP,
    ],
  },
];

interface NpcGiverNode {
  group: THREE.Group;
  char: BuiltCharacter;
  badge: THREE.Mesh;
  startPos: { x: number; z: number };
}

function getKindColor(kind: ContractKind): number {
  if (kind === 'story') return 0xff9f1c;
  if (kind === 'heist') return 0xff42cb;
  if (kind === 'assassination') return 0xff3864;
  if (kind === 'delivery') return 0x10b981;
  if (kind === 'race') return 0x26e6ff;
  if (kind === 'getaway') return 0xa855f7;
  if (kind === 'taxi') return 0xffca3a;
  return 0xff4d5a;
}

function loadGeneratedContracts(): MissionContract[] {
  try {
    const raw = window.localStorage.getItem(AI_CONTRACTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is MissionContract =>
        !!c &&
        typeof c.id === 'string' &&
        (c.kind === 'heist' ||
          c.kind === 'assassination' ||
          c.kind === 'delivery' ||
          c.kind === 'race' ||
          c.kind === 'getaway') &&
        typeof c.title === 'string' &&
        Array.isArray(c.waypoints) &&
        c.waypoints.length >= 2,
    );
  } catch {
    return [];
  }
}

function saveGeneratedContracts(list: MissionContract[]) {
  try {
    window.localStorage.setItem(AI_CONTRACTS_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function pickRoadIntersection(
  routeStyle: GeneratedMissionPayload['routeStyle'] | AiCheckpointDef['districtHint'],
  avoid?: Array<{ x: number; z: number }>,
  minDistFromLast = 75,
): { x: number; z: number } {
  // Real Los Santos district pools aligned with ROAD_CENTERS (52m stride) & streets.ts
  const districtPools: Record<string, { xs: number[]; zs: number[] }> = {
    downtown: { xs: [-104, -52, 0, 52, 104], zs: [-104, -52, 0, 52, 104] },
    cyber_strip: { xs: [-104, -52, 0], zs: [-104, -52, 0, 52] },
    midtown: { xs: [-208, -156, -104, 104, 156], zs: [52, 104, 156] },
    chinatown: { xs: [104, 156, 208, 260, 312], zs: [-156, -104, -52, 0] },
    arts_district: { xs: [312, 364, 416, 468, 520], zs: [52, 104, 156, 208, 260] },
    industrial: { xs: [208, 260, 312, 364, 416], zs: [-416, -364, -312, -260, -208] },
    vinewood: { xs: [-624, -572, -520, -468], zs: [-468, -416, -364, -312, -260] },
    coastal: { xs: [1144, 1196, 1248, 1300], zs: [-260, -156, -52, 52, 156, 260] },
    marina: { xs: [884, 936, 988, 1040], zs: [468, 520, 572, 624] },
    suburbs: { xs: [-364, -312, -260, -208], zs: [208, 260, 312, 364] },
    skyport: { xs: [624, 676, 728, 780], zs: [-676, -624, -572, -520] },
  };
  const crossCityCoords = [-520, -416, -312, -208, -156, -104, -52, 0, 52, 104, 156, 208, 312, 416, 520, 676, 884, 1144];
  const pool = districtPools[routeStyle];
  const last = avoid && avoid.length > 0 ? avoid[avoid.length - 1] : null;
  let best = { x: 52, z: -52 };
  let bestScore = -1e9;
  for (let i = 0; i < 64; i++) {
    const x = pool
      ? pool.xs[Math.floor(Math.random() * pool.xs.length)]
      : crossCityCoords[Math.floor(Math.random() * crossCityCoords.length)];
    const z = pool
      ? pool.zs[Math.floor(Math.random() * pool.zs.length)]
      : crossCityCoords[Math.floor(Math.random() * crossCityCoords.length)];
    const tooClose = (avoid ?? []).some((pt) => Math.hypot(pt.x - x, pt.z - z) < 42);
    if (tooClose) continue;
    const dLast = last ? Math.hypot(x - last.x, z - last.z) : 140;
    const idealLeg = routeStyle === 'coastal' || routeStyle === 'vinewood' ? 220 : 175;
    const score =
      dLast >= minDistFromLast
        ? 120 - Math.abs(dLast - idealLeg) * 0.22 - (dLast > 720 ? (dLast - 720) * 0.35 : 0)
        : dLast - minDistFromLast;
    if (score > bestScore) {
      bestScore = score;
      best = { x, z };
    }
  }
  return best;
}

function pickCurbsidePoint(refX: number, refZ: number, minDist: number, maxDist: number): { x: number; z: number } {
  let best = { x: 52, z: 26 };
  let bestScore = -1e9;
  for (let i = 0; i < 40; i++) {
    const axis = Math.random() > 0.5 ? 'z' : 'x';
    const road = ROAD_CENTERS[Math.floor(Math.random() * ROAD_CENTERS.length)];
    const blockMid = ROAD_CENTERS[Math.floor(Math.random() * (ROAD_CENTERS.length - 1))] + 26;
    const curbOff = Math.random() > 0.5 ? 5.3 : -5.3;
    const x = axis === 'z' ? road + curbOff : blockMid;
    const z = axis === 'z' ? blockMid : road + curbOff;
    const d = Math.hypot(x - refX, z - refZ);
    const score = d >= minDist && d <= maxDist ? 100 - Math.abs(d - (minDist + maxDist) * 0.5) : -Math.abs(d - minDist);
    if (score > bestScore) {
      bestScore = score;
      best = { x, z };
    }
  }
  return best;
}

export class MissionManager {
  private group = new THREE.Group();
  private offerBeacons = new Map<string, NpcGiverNode>();
  private activeMarker: THREE.Group;
  private activeRing: THREE.Mesh;
  private activePillar: THREE.Mesh;
  private raceGateGroup: THREE.Group;
  private raceGateMats: THREE.MeshBasicMaterial[] = [];
  private raceFinishBanner: THREE.Mesh;
  private nextRaceGateGroup: THREE.Group;
  private taxiPassengerNpc: BuiltCharacter;
  private ambulancePatientNpc: BuiltCharacter;
  private storyCrateGroup: THREE.Group;

  private activeContract: MissionContract | null = null;
  private step = 0;
  private timer = 0;
  private timerActive = false;
  private raceElapsed = 0;
  private raceCountdown = 0;
  private lastCountdownBeep = 0;
  private raceGoFlashTimer = 0;
  private raceRecords: Record<string, number> = loadRaceRecords();
  private storyDone: Record<string, boolean> = loadStoryCompleted();
  private generatedContracts: MissionContract[] = loadGeneratedContracts();
  private vaultProgress = 0;
  private spinPhase = 0;
  private taxiStreak = 0;
  private ambulanceStreak = 0;
  private lastEvadeProgress = 0;
  private earnedCheckpointCash = 0;
  private makeBeaconBeamMat!: (hex: number, opacity: number) => THREE.ShaderMaterial;

  constructor(scene: THREE.Scene) {
    // Reusable soft vertical fade shader for modern sleek mission beams
    this.makeBeaconBeamMat = (hex: number, opacity: number) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(hex) },
          uOpacity: { value: opacity },
        },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; void main() { float fade = pow(1.0 - vUv.y, 2.2) * smoothstep(0.0, 0.08, vUv.y); gl_FragColor = vec4(uColor, fade * uOpacity); }`,
      });

    // Build 3D NPC Mission Givers standing beside sleek faded contract beacons
    for (const c of [...MISSION_CONTRACTS, ...this.generatedContracts]) {
      this.spawnOfferBeacon(c);
    }

    // Active mission objective beacon + dynamic roadside Passenger / Patient / Cargo Crate props
    this.activeMarker = new THREE.Group();
    this.activeRing = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 3.1, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffca3a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.activeRing.position.y = 0.1;
    this.activePillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.35, 34, 24, 1, true),
      this.makeBeaconBeamMat(0xffca3a, 0.32),
    );
    this.activePillar.position.y = 17;

    this.taxiPassengerNpc = buildCharacterModel(0x3ec6ff, 0x222936, 0xd8a882, false, {
      hasBackpack: true,
      heightScale: 1.0,
    });
    this.taxiPassengerNpc.group.position.set(0, 0, 0);
    this.taxiPassengerNpc.group.visible = false;

    this.ambulancePatientNpc = buildCharacterModel(0xff8c42, 0x3b3f4a, 0xe8c3a0, false, {
      heightScale: 0.98,
    });
    this.ambulancePatientNpc.group.position.set(0, 0.28, 0);
    this.ambulancePatientNpc.group.rotation.x = -Math.PI * 0.42;
    this.ambulancePatientNpc.group.visible = false;

    // 3D Smuggler / Syndicate Cargo Crate Prop for Story Package & Convoy missions
    this.storyCrateGroup = new THREE.Group();
    const crateBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.85, 1.15),
      new THREE.MeshStandardMaterial({ color: 0x3a2e21, roughness: 0.68, metalness: 0.2 }),
    );
    crateBox.position.y = 0.55;
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0xff9f1c,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.45,
    });
    const strapA = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.2), strapMat);
    strapA.position.y = 0.55;
    const strapB = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 1.22), strapMat);
    strapB.position.y = 0.55;
    const crateHolo = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xff9f1c, emissiveIntensity: 1.4, roughness: 0.2 }),
    );
    crateHolo.position.y = 1.65;
    this.storyCrateGroup.add(crateBox, strapA, strapB, crateHolo);
    this.storyCrateGroup.visible = false;

    this.activeMarker.add(
      this.activeRing,
      this.activePillar,
      this.taxiPassengerNpc.group,
      this.ambulancePatientNpc.group,
      this.storyCrateGroup,
    );
    this.activeMarker.visible = false;
    this.group.add(this.activeMarker);

    // 3D Neon Street Race Checkpoint Arch Gate (active gate + translucent preview gate)
    this.raceGateGroup = new THREE.Group();
    const pylonGeo = new THREE.BoxGeometry(0.65, 8.2, 0.65);
    const barGeo = new THREE.BoxGeometry(14.2, 0.62, 0.65);
    const groundStripGeo = new THREE.PlaneGeometry(14.0, 1.35).rotateX(-Math.PI / 2);
    const makeGateMat = (hex: number, opacity: number) =>
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

    const pLeftMat = makeGateMat(0x26e6ff, 0.92);
    const pRightMat = makeGateMat(0x26e6ff, 0.92);
    const topMat = makeGateMat(0xff42cb, 0.95);
    const stripMat = makeGateMat(0x26e6ff, 0.58);
    this.raceGateMats.push(pLeftMat, pRightMat, topMat, stripMat);

    const pLeft = new THREE.Mesh(pylonGeo, pLeftMat);
    pLeft.position.set(-6.8, 4.1, 0);
    const pRight = new THREE.Mesh(pylonGeo, pRightMat);
    pRight.position.set(6.8, 4.1, 0);
    const topBar = new THREE.Mesh(barGeo, topMat);
    topBar.position.set(0, 8.0, 0);
    const groundStrip = new THREE.Mesh(groundStripGeo, stripMat);
    groundStrip.position.set(0, 0.14, 0);

    // Subtle checkered finish banner canvas (visible only on the final checkpoint)
    const finCanvas = document.createElement('canvas');
    finCanvas.width = 256;
    finCanvas.height = 48;
    const fctx = finCanvas.getContext('2d');
    if (fctx) {
      const sq = 16;
      for (let y = 0; y < 3; y++) {
        for (let x = 0; x < 16; x++) {
          fctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#0f1320';
          fctx.fillRect(x * sq, y * sq, sq, sq);
        }
      }
    }
    const finTex = new THREE.CanvasTexture(finCanvas);
    this.raceFinishBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(13.2, 1.85),
      new THREE.MeshBasicMaterial({ map: finTex, transparent: true, opacity: 0.94, side: THREE.DoubleSide }),
    );
    this.raceFinishBanner.position.set(0, 6.9, 0);
    this.raceFinishBanner.visible = false;

    this.raceGateGroup.add(pLeft, pRight, topBar, groundStrip, this.raceFinishBanner);
    this.raceGateGroup.visible = false;
    this.group.add(this.raceGateGroup);

    // Next-checkpoint ghost preview gate so drivers can read corners early
    this.nextRaceGateGroup = new THREE.Group();
    const previewMat = makeGateMat(0xff42cb, 0.3);
    const prLeft = new THREE.Mesh(pylonGeo, previewMat);
    prLeft.position.set(-6.8, 4.1, 0);
    const prRight = new THREE.Mesh(pylonGeo, previewMat);
    prRight.position.set(6.8, 4.1, 0);
    const prTop = new THREE.Mesh(barGeo, previewMat);
    prTop.position.set(0, 8.0, 0);
    this.nextRaceGateGroup.add(prLeft, prRight, prTop);
    this.nextRaceGateGroup.visible = false;
    this.group.add(this.nextRaceGateGroup);

    scene.add(this.group);
  }

  private spawnOfferBeacon(c: MissionContract) {
    if (this.offerBeacons.has(c.id)) return;
    // Always keep static & AI contract givers/beacons off streets and tram tracks, cleanly on the raised sidewalk!
    const snapped = snapOffRoadToSidewalk(c.startPos.x, c.startPos.z);
    c.startPos.x = snapped.x;
    c.startPos.z = snapped.z;
    const col = getKindColor(c.kind);
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.32, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.position.y = 0.05;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.62, 9.5, 16, 1, true),
      this.makeBeaconBeamMat(col, 0.22),
    );
    beam.position.y = 4.75;
    const badge = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 0),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.15, roughness: 0.25, metalness: 0.35 }),
    );
    badge.position.y = 2.65;

    const npc = buildCharacterModel(c.npcShirt, c.npcPants, c.npcSkin, false, {
      hasSunglasses: c.kind === 'heist' || c.kind === 'assassination' || c.kind === 'story' || c.kind === 'getaway',
      hasHat:
        c.id === 'race_coast' ||
        c.id === 'heist_docks' ||
        c.kind === 'taxi' ||
        c.kind === 'ambulance' ||
        c.kind === 'delivery' ||
        c.id === 'story_package' ||
        !!c.isGenerated,
      hatColor: col,
      heightScale: c.kind === 'story' || c.kind === 'assassination' ? 1.06 : 1.03,
    });
    npc.group.position.set(0.95, 0, 0);

    g.add(ring, beam, badge, npc.group);
    if (c.isGenerated && c.channel === 'street') {
      // Encrypted Street Payphone / Drop Terminal beside AI street mission markers
      const booth = new THREE.Group();
      booth.position.set(-1.05, 0, 0);
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 2.05, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x151b28, roughness: 0.45, metalness: 0.65 }),
      );
      post.position.y = 1.025;
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.48, 0.05),
        new THREE.MeshStandardMaterial({
          color: 0x101826,
          emissive: col,
          emissiveIntensity: 1.35,
          roughness: 0.2,
        }),
      );
      screen.position.set(0, 1.48, 0.19);
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.12, 0.52),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.85,
          roughness: 0.3,
        }),
      );
      roof.position.y = 2.1;
      booth.add(post, screen, roof);
      g.add(booth);
    }
    g.position.set(c.startPos.x, 0.24, c.startPos.z);
    this.group.add(g);
    this.offerBeacons.set(c.id, { group: g, char: npc, badge, startPos: c.startPos });
  }

  private getAllContracts(): MissionContract[] {
    return [...this.generatedContracts, ...MISSION_CONTRACTS];
  }

  public addGeneratedContract(payload: GeneratedMissionPayload, playerX: number, playerZ: number): MissionContract {
    const rawStart = pickRoadIntersection(payload.routeStyle, [{ x: playerX, z: playerZ }], 52);
    const startNear = snapOffRoadToSidewalk(rawStart.x, rawStart.z);
    const waypoints: Array<{ x: number; z: number }> = [];
    const npcPalette = [0xff2fa8, 0xff3864, 0x10b981, 0x26e6ff, 0xa855f7];
    const shirt = npcPalette[Math.floor(Math.random() * npcPalette.length)];
    const skins = [0xe8c3a0, 0xd4a47e, 0x8f5b3a, 0xc08a62];
    const skin = skins[Math.floor(Math.random() * skins.length)];

    let timeLimit = payload.timeLimitSec;
    let timeBonusPerCp: number | undefined;
    let storyStages: StoryStageDef[] | undefined;

    const dd: DispatchDialogues = payload.dispatchDialogues ?? {
      intro: payload.stageLines[0] || payload.npcBrief,
      midpoint: payload.stageLines[1] || 'On course — keep the pace up!',
      escalation: 'Heads up! Police response increasing in your sector!',
      extraction: payload.stageLines[2] || 'Final stretch — head to the drop zone!',
      complete: 'Contract complete. Payout wired to your account!',
    };
    const targetName = (payload.targetName || (payload.kind === 'assassination' ? 'HVT-VIP' : payload.kind === 'delivery' ? 'PACKAGE' : 'VAULT')).toUpperCase();
    const targetRole = (payload.targetRole || 'TARGET').toUpperCase();
    const guardCount = payload.guardCount ?? (payload.kind === 'assassination' ? 3 : payload.kind === 'heist' ? 2 : 0);
    const dispatchCallsign = (payload.dispatchCallsign || 'VICE-LINK').toUpperCase();
    const objLines = payload.randomizedObjectives ?? [];
    const objectiveType: HeistObjectiveType =
      payload.heistObjectiveType ??
      (payload.kind === 'assassination'
        ? 'vip_takedown'
        : payload.kind === 'delivery' || payload.kind === 'race'
          ? 'hot_courier'
          : payload.kind === 'getaway'
            ? 'cyber_extract'
            : 'vault_breach');
    const complication = payload.complicationModifier ?? 'swat_response';
    const compBonusNote =
      complication === 'clean_car_bonus'
        ? ' (CLEAN RIDE = BONUS!)'
        : complication === 'tight_timer'
          ? ' (EXPRESS CLOCK!)'
          : complication === 'stealth_escape'
            ? ' (CLEAN ESCAPE!)'
            : '';

    const aiCheckpoints = Array.isArray(payload.checkpoints) && payload.checkpoints.length >= 2 ? payload.checkpoints : null;
    let checkpointLabels: string[] | undefined;
    let checkpointCashBonuses: number[] | undefined;

    if (payload.kind === 'race') {
      if (aiCheckpoints) {
        // Keep startPos at startNear (starting grid) and place Gate 1 at least 104m ahead so Gate 1 never auto-clears at t=0
        const used: Array<{ x: number; z: number }> = [startNear];
        checkpointLabels = [];
        checkpointCashBonuses = [];
        for (let i = 0; i < aiCheckpoints.length; i++) {
          const cp = aiCheckpoints[i];
          const pt = pickRoadIntersection(cp.districtHint, used, i === 0 ? 104 : 96);
          used.push(pt);
          waypoints.push(pt);
          checkpointLabels.push(cp.name);
          checkpointCashBonuses.push(cp.cashBonus);
        }
        timeLimit = Math.max(26, aiCheckpoints[0].timeBonusSec + 14);
        timeBonusPerCp = Math.max(9, Math.min(20, aiCheckpoints[1]?.timeBonusSec ?? 12));
      } else {
        const cpCount = 5 + Math.floor(Math.random() * 2);
        const used: Array<{ x: number; z: number }> = [startNear];
        for (let i = 0; i < cpCount; i++) {
          const pt = pickRoadIntersection(payload.routeStyle, used, 100);
          used.push(pt);
          waypoints.push(pt);
        }
        timeLimit = 28;
        timeBonusPerCp = 10;
      }
    } else if (aiCheckpoints) {
      // Directly execute Gemini's authored multi-stage checkpoint sequence across city districts
      const used: Array<{ x: number; z: number }> = [{ x: playerX, z: playerZ }];
      storyStages = [];
      let spawnedGuardStage = false;
      for (let i = 0; i < aiCheckpoints.length; i++) {
        const cp = aiCheckpoints[i];
        const isEvade = cp.action === 'evade_wanted';
        const pt = isEvade
          ? undefined
          : i === 0
            ? startNear
            : pickRoadIntersection(cp.districtHint, used, 102);
        if (pt) {
          used.push(pt);
          waypoints.push(pt);
        } else if (waypoints.length > 0) {
          waypoints.push(waypoints[waypoints.length - 1]);
        } else {
          waypoints.push(startNear);
        }

        const needsStageGuards =
          (cp.action === 'assassinate' || cp.action === 'steal_car' || (cp.action === 'hold' && guardCount > 0 && !spawnedGuardStage));
        if (needsStageGuards) spawnedGuardStage = true;

        const dispatchEvent =
          i === 0
            ? 'stage_start'
            : isEvade
              ? 'heat_spike'
              : i === aiCheckpoints.length - 1
                ? 'extraction'
                : 'halfway_express';

        storyStages.push({
          kind: cp.action,
          label: cp.name,
          objective: i === aiCheckpoints.length - 1 && compBonusNote ? `${cp.objective}${compBonusNote}` : cp.objective,
          dialogue: cp.dialogue || (i === 0 ? dd.intro : i === aiCheckpoints.length - 1 ? dd.extraction : dd.midpoint),
          target: pt,
          districtHint: cp.districtHint,
          wantedTrigger: cp.wantedTrigger,
          timeBonus: i > 0 ? cp.timeBonusSec : undefined,
          cashBonus: cp.cashBonus,
          setStageTimer: i === 0 ? Math.max(55, payload.timeLimitSec) : isEvade ? 95 : undefined,
          holdSeconds: cp.action === 'hold' ? cp.holdSeconds ?? 1.7 : undefined,
          guardCount: needsStageGuards ? Math.max(1, guardCount || 2) : undefined,
          targetName: cp.action === 'assassinate' || cp.action === 'steal_car' || cp.action === 'hold' ? targetName : undefined,
          targetRole: cp.action === 'assassinate' ? targetRole : undefined,
          dispatchEvent,
        });
      }
      timeLimit = storyStages[0]?.setStageTimer ?? Math.max(60, payload.timeLimitSec);
    } else if (objectiveType === 'armored_convoy' && payload.kind !== 'delivery') {
      const convoySpot = pickRoadIntersection(payload.routeStyle, [startNear], 105);
      const dropoff = pickRoadIntersection(payload.routeStyle, [startNear, convoySpot], 140);
      waypoints.push(convoySpot, convoySpot, dropoff);
      storyStages = [
        {
          kind: 'steal_car',
          label: objLines[0] || `Przejmij konwój: ${targetName}`,
          objective: `Wyczyść eskortę (${guardCount}) i wsiądź [E] do konwoju pancernego!`,
          dialogue: dd.intro,
          target: convoySpot,
          guardCount,
          targetName,
          cashBonus: 350,
          dispatchEvent: 'convoy_ambush',
          setStageTimer: Math.max(85, payload.timeLimitSec),
        },
        {
          kind: 'evade_wanted',
          label: objLines[1] || `Zgub pościg (${'★'.repeat(payload.wantedStars)})`,
          objective: 'Zgub pościg policyjny (0 ★)!',
          dialogue: dd.escalation,
          wantedTrigger: payload.wantedStars,
          cashBonus: 300,
          dispatchEvent: 'convoy_pursuit',
          setStageTimer: 95,
        },
        {
          kind: 'deliver_car',
          label: objLines[2] || `Dostarcz konwój do punktu zrzutu${compBonusNote}`,
          objective: `Zaparkuj przejęty pojazd w strefie ewakuacji!${compBonusNote}`,
          dialogue: dd.extraction,
          target: dropoff,
          cashBonus: 400,
          dispatchEvent: 'extraction',
          setStageTimer: 75,
        },
      ];
      timeLimit = storyStages[0].setStageTimer ?? 90;
    } else if (payload.kind === 'assassination' || objectiveType === 'vip_takedown') {
      const hitSpot = pickRoadIntersection(payload.routeStyle, [startNear], 118);
      const extractSpot = pickRoadIntersection(payload.routeStyle, [startNear, hitSpot], 125);
      waypoints.push(hitSpot, extractSpot);
      storyStages = [
        {
          kind: 'assassinate',
          label: objLines[0] || `Zlikwiduj cel: ${targetName}`,
          objective: `Namierz i wyeliminuj ${targetName} (${targetRole}, ${guardCount} ochroniarzy)`,
          dialogue: dd.intro,
          target: hitSpot,
          guardCount,
          targetName,
          targetRole,
          cashBonus: 400,
          dispatchEvent: 'target_spotted',
          setStageTimer: Math.max(90, payload.timeLimitSec),
        },
        {
          kind: 'evade_wanted',
          label: objLines[1] || `Zgub pościg (${'★'.repeat(payload.wantedStars)})`,
          objective: 'Cel zlikwidowany! Zgub pościg policyjny (0 ★)!',
          dialogue: dd.escalation,
          wantedTrigger: payload.wantedStars,
          cashBonus: 300,
          dispatchEvent: 'hvt_eliminated',
          setStageTimer: 85,
        },
        {
          kind: 'goto',
          label: objLines[2] || 'Punkt odbioru wypłaty',
          objective: `Dotrzyj do punktu ewakuacji, aby odebrać zapłatę!${compBonusNote}`,
          dialogue: dd.extraction,
          target: extractSpot,
          cashBonus: 350,
          dispatchEvent: 'extraction',
          setStageTimer: 65,
        },
      ];
      timeLimit = storyStages[0].setStageTimer ?? 95;
    } else if (payload.kind === 'delivery' || objectiveType === 'hot_courier') {
      const pickup = startNear;
      const checkpoint = pickRoadIntersection(payload.routeStyle, [pickup], 132);
      const dropoff = pickRoadIntersection(payload.routeStyle, [pickup, checkpoint], 138);
      waypoints.push(pickup, checkpoint, dropoff);
      const leg1Timer = Math.max(44, Math.round(payload.timeLimitSec * 0.6));
      storyStages = [
        {
          kind: 'hold',
          holdSeconds: 1.2,
          label: objLines[0] || `Odbierz: ${targetName}`,
          objective: 'Podjedź do znacznika i załaduj paczkę (1.2s)',
          dialogue: dd.intro,
          target: pickup,
          cashBonus: 250,
          dispatchEvent: 'pickup',
        },
        {
          kind: 'goto',
          label: objLines[1] || 'Ekspresowy punkt przelotowy',
          objective: 'Przejedź przez punkt przelotowy przed końcem czasu!',
          dialogue: dd.midpoint,
          target: checkpoint,
          wantedTrigger: Math.min(2, payload.wantedStars),
          cashBonus: 300,
          dispatchEvent: 'halfway_express',
          setStageTimer: leg1Timer,
        },
        {
          kind: 'goto',
          label: objLines[2] || 'Końcowy punkt dostawy',
          objective: `Dostarcz ${targetName} do strefy zrzutu (+22s bonusu)!${compBonusNote}`,
          dialogue: dd.extraction,
          target: dropoff,
          timeBonus: 22,
          cashBonus: 350,
          wantedTrigger: payload.wantedStars > 2 ? payload.wantedStars : undefined,
          dispatchEvent: 'final_stretch',
        },
      ];
      timeLimit = 0;
    } else if (payload.kind === 'getaway') {
      const pickup = startNear;
      const dropoff = pickRoadIntersection(payload.routeStyle, [pickup], 145);
      waypoints.push(pickup, pickup, dropoff);
      storyStages = [
        {
          kind: 'hold',
          holdSeconds: 1.4,
          label: objLines[0] || `Przechwyć: ${targetName}`,
          objective: 'Podjedź do punktu zrzutu i zgarnij gorący ładunek (1.4s)',
          dialogue: dd.intro,
          target: pickup,
          cashBonus: 250,
          dispatchEvent: 'pickup',
        },
        {
          kind: 'evade_wanted',
          label: objLines[1] || `Zgub pościg (${'★'.repeat(payload.wantedStars)})`,
          objective: 'Ucieknij policji i wyzeruj poziom poszukiwań (0 ★)!',
          dialogue: dd.escalation,
          wantedTrigger: payload.wantedStars,
          cashBonus: 350,
          dispatchEvent: 'heat_spike',
          setStageTimer: Math.max(90, payload.timeLimitSec),
        },
        {
          kind: 'goto',
          label: objLines[2] || 'Dotrzyj do kryjówki',
          objective: `Dostarcz łup do kryjówki przed końcem czasu!${compBonusNote}`,
          dialogue: dd.extraction,
          target: dropoff,
          cashBonus: 350,
          dispatchEvent: 'extraction',
          setStageTimer: 75,
        },
      ];
      timeLimit = 0;
    } else {
      // Randomized vault breach / cyber extract heist with armed security
      const vault = startNear;
      const dropoff = pickRoadIntersection(payload.routeStyle, [vault], 145);
      waypoints.push(vault, dropoff);
      const holdSecs = objectiveType === 'cyber_extract' ? 1.6 : 2.1;
      storyStages = [
        {
          kind: 'hold',
          holdSeconds: holdSecs,
          label: objLines[0] || `${objectiveType === 'cyber_extract' ? 'Odszyfruj' : 'Włam się'}: ${targetName}`,
          objective: `Wyczyść ochronę (${guardCount}) i ${objectiveType === 'cyber_extract' ? 'pobierz dane' : 'otwórz skarbiec'} (${holdSecs.toFixed(1)}s)`,
          dialogue: dd.intro,
          target: vault,
          guardCount,
          targetName,
          cashBonus: 400,
          dispatchEvent: 'vault_approach',
        },
        ...(payload.wantedStars >= 2
          ? [
              {
                kind: 'evade_wanted' as const,
                label: objLines[1] || `Zgub pościg (${'★'.repeat(payload.wantedStars)})`,
                objective: 'Alarm włączony! Zgub radiowozy (0 ★)!',
                dialogue: dd.escalation,
                wantedTrigger: payload.wantedStars,
                cashBonus: 300,
                dispatchEvent: 'vault_breached',
                setStageTimer: Math.max(90, payload.timeLimitSec),
              },
            ]
          : []),
        {
          kind: 'goto',
          label: objLines[2] || 'Strefa zrzutu łupu',
          objective: `Dostarcz łup do kryjówki!${compBonusNote}`,
          dialogue: dd.extraction,
          target: dropoff,
          cashBonus: 350,
          wantedTrigger: payload.wantedStars < 2 ? payload.wantedStars : undefined,
          dispatchEvent: 'extraction',
          setStageTimer: 75,
        },
      ];
      timeLimit = 0;
    }

    const channel: MissionChannel = payload.channel === 'street' ? 'street' : 'phone';
    const contract: MissionContract = {
      id: `ai_${payload.kind}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      kind: payload.kind,
      channel,
      fixerId: payload.fixerId,
      fixerPhone: payload.fixerPhone ?? '555-0194',
      smsPreview: payload.smsPreview ?? payload.npcBrief,
      title: payload.title,
      npcName: payload.npcName.toUpperCase(),
      npcRole: `${payload.npcRole.toUpperCase()} • ${channel === 'phone' ? 'GEMINI AI' : 'STREET AI'}`,
      npcBrief: payload.npcBrief,
      npcShirt: shirt,
      npcPants: 0x161a24,
      npcSkin: skin,
      description: `${payload.description} • Bonus: ${payload.bonusLoot}`,
      reward: payload.baseReward,
      bonusCashMultiplier: payload.bonusCashMultiplier ?? 1.2,
      rewardWeaponDrop: payload.rewardWeaponDrop ?? 'none',
      rewardSummary: payload.rewardSummary,
      heistObjectiveType: objectiveType,
      complicationModifier: complication,
      randomizedObjectives: objLines,
      checkpointLabels,
      checkpointCashBonuses,
      timeLimit,
      timeBonusPerCp,
      wantedOnPickup: payload.wantedStars,
      bonusLoot: payload.bonusLoot,
      targetName,
      targetRole,
      guardCount,
      dispatchCallsign,
      dispatchDialogues: dd,
      isGenerated: true,
      phoneUnread: channel === 'phone',
      createdAt: Date.now(),
      streetAddress: (() => {
        const loc = getLocationInfo(startNear.x, startNear.z);
        return `${loc.streetName} • ${loc.districtName}`;
      })(),
      startPos: startNear,
      waypoints,
      storyStages,
    };

    this.generatedContracts.unshift(contract);
    if (this.generatedContracts.length > 10) {
      const evicted = this.generatedContracts.pop();
      if (evicted) this.removeOfferBeacon(evicted.id);
    }
    saveGeneratedContracts(this.generatedContracts);
    this.spawnOfferBeacon(contract);
    return contract;
  }

  public markPhoneContractsRead() {
    let changed = false;
    for (const c of this.generatedContracts) {
      if (c.phoneUnread) {
        c.phoneUnread = false;
        changed = true;
      }
    }
    if (changed) saveGeneratedContracts(this.generatedContracts);
  }

  public buildInstantContactOffer(
    playerX: number,
    playerZ: number,
    opts?: {
      channel?: MissionChannel;
      kind?: 'any' | 'heist' | 'getaway' | 'assassination' | 'delivery' | 'race';
      fixerId?: string;
      difficulty?: 'street' | 'pro' | 'legendary';
      district?: string;
    },
  ): MissionContract {
    const channel: MissionChannel = opts?.channel === 'street' ? 'street' : 'phone';
    const diff = opts?.difficulty ?? (Math.random() < 0.35 ? 'street' : Math.random() < 0.8 ? 'pro' : 'legendary');
    const districtLabel = (opts?.district || 'CENTRAL').toUpperCase();

    const fixers = [
      { id: 'cipher', name: 'CIPHER', role: 'HAKER I PLANISTA', phone: '555-0194', preferred: 'heist' as const },
      { id: 'vito', name: 'DON VITO', role: 'BOSS SYNDYKATU', phone: '555-0148', preferred: 'assassination' as const },
      { id: 'kaze', name: 'KAZE', role: 'KOORDYNATOR UCIECZEK', phone: '555-0177', preferred: 'getaway' as const },
      { id: 'malik', name: 'MALIK', role: 'ULICZNY BROKER', phone: '555-0123', preferred: 'heist' as const },
    ];
    const fixer =
      (opts?.fixerId && fixers.find((f) => f.id === opts.fixerId?.toLowerCase())) ||
      fixers[Math.floor(Math.random() * fixers.length)];

    const kindPool: Array<'heist' | 'getaway' | 'assassination' | 'delivery'> =
      opts?.kind && opts.kind !== 'any' && opts.kind !== 'race'
        ? [opts.kind]
        : ['heist', 'getaway', 'heist', 'getaway', fixer.preferred];
    const kind = kindPool[Math.floor(Math.random() * kindPool.length)];

    const mult = diff === 'legendary' ? 1.55 : diff === 'pro' ? 1.25 : 1.0;
    const baseBase =
      diff === 'legendary'
        ? 9500 + Math.floor(Math.random() * 4500)
        : diff === 'pro'
          ? 4800 + Math.floor(Math.random() * 2600)
          : 2200 + Math.floor(Math.random() * 1600);
    const rewardWeaponPool: Array<WeaponId | 'none'> =
      diff === 'legendary' ? ['rpg', 'rifle', 'shotgun'] : diff === 'pro' ? ['smg', 'rifle', 'shotgun', 'none'] : ['smg', 'none'];
    const rewardWeaponDrop = rewardWeaponPool[Math.floor(Math.random() * rewardWeaponPool.length)];
    const wantedStars = kind === 'heist' ? (diff === 'legendary' ? 4 : diff === 'pro' ? 3 : 2) : diff === 'legendary' ? 4 : 3;
    const routeStyles: Array<'downtown' | 'coastal' | 'industrial' | 'cross_city'> = ['downtown', 'coastal', 'industrial', 'cross_city'];
    const routeStyle = routeStyles[Math.floor(Math.random() * routeStyles.length)];
    const compPool: ComplicationModifier[] = ['swat_response', 'tight_timer', 'stealth_escape', 'heavy_escort', 'clean_car_bonus'];
    const complication = compPool[Math.floor(Math.random() * compPool.length)];

    const templates: Record<'heist' | 'getaway' | 'assassination' | 'delivery', Array<{ title: string; sms: string; brief: string; loot: string; obj: HeistObjectiveType; steps: string[] }>> = {
      heist: [
        {
          title: `WŁAMANIE DO SKARBCA: ${districtLabel}`,
          sms: `Mamy 90 sekund bez alarmu. Uderz w skarbiec i zgub ogon!`,
          brief: 'Alarmy skarbca w tym sektorze padły — zgarnij gotówkę z sejfu i przebij się do punktu ewakuacji.',
          loot: 'Sztabki złota i obligacje',
          obj: 'vault_breach',
          steps: ['Złam zamek i zabierz torby', 'Przebij się przez kordon policji', 'Zgub pościg i dostarcz łup'],
        },
        {
          title: 'PRZECHWYCENIE KONWOJU PANCERNEGO',
          sms: `Furgonetka z kasą wjeżdża do ${districtLabel}. Zatrzymaj ją!`,
          brief: 'Nieoznakowany transport wiezie gotówkę Syndykatu. Przechwyć ładunek, zanim dotrze do bazy.',
          loot: 'Walizki z gotówką kasyna',
          obj: 'armored_convoy',
          steps: ['Przejmij ładunek konwoju', 'Odeprzyj eskortę policji', 'Ukryj łup w bezpiecznym garażu'],
        },
        {
          title: 'NOCNY SKOK NA SERWER KRYPTO',
          sms: `Dysk wart fortunę leży na dachu. Zgarnij i znikaj!`,
          brief: 'Wykradnij zaszyfrowany serwer portfeli z centrali i dostarcz go, zanim jednostki namierzą sygnał.',
          loot: 'Sprzętowe klucze krypto',
          obj: 'cyber_extract',
          steps: ['Zabezpiecz moduł danych', 'Ucieknij przed patrolami', 'Przekaż dysk w porcie'],
        },
      ],
      getaway: [
        {
          title: 'GORĄCA UCIECZKA Z BANKU',
          sms: `Ekipa właśnie wypadła z banku! Podjedź i wyciągnij ich!`,
          brief: 'Wspólnicy zostali odcięci przez radiowozy. Zgarnij łup, przełam blokadę i dotrzyj do kryjówki.',
          loot: 'Działka z napadu na bank',
          obj: 'cyber_extract',
          steps: ['Zgarnij gorący łup', 'Zgub policyjną obławę', 'Dostarcz do tajnego garażu'],
        },
        {
          title: 'PRZEŁAMANIE BLOKADY NA PROMENADZIE',
          sms: `Potrzebny czysty kierowca — policja zamyka aleję!`,
          brief: 'Wskocz w szybkie auto, przebij się przez blokady drogowe i przewieź gorącą torbę przez miasto.',
          loot: 'Premia kurierska',
          obj: 'hot_courier',
          steps: ['Dotrzyj do punktu zbiórki', 'Wyjdź ze strefy pościgu', 'Zrzuć paczkę u pasera'],
        },
      ],
      assassination: [
        {
          title: 'ZLECENIE NA KSIĘGOWEGO SYNDYKATU',
          sms: `Kapuś sypie policji w ${districtLabel}. Czysty strzał, szybki odwrót.`,
          brief: 'Wyeliminuj chronionego informatora, zanim wsiądzie do śmigłowca ewakuacyjnego.',
          loot: 'Premia od Dona Vito',
          obj: 'vip_takedown',
          steps: ['Namierz cel w sektorze', 'Zlikwiduj cel i ochronę', 'Opuść strefę przed blokadą'],
        },
      ],
      delivery: [
        {
          title: 'EKSPRES Z KONTRABANDĄ',
          sms: `Paczka parzy. Gaz do dechy — zegar tyka!`,
          brief: 'Przewieź gorącą przesyłkę przez ruchliwe skrzyżowania, zanim policja zamknie mosty.',
          loot: 'Bonus za szybką dostawę',
          obj: 'hot_courier',
          steps: ['Odbierz paczkę z ulicy', 'Przebij się przez ruch miejski', 'Dostarcz klientowi'],
        },
      ],
    };

    const list = templates[kind];
    const tpl = list[Math.floor(Math.random() * list.length)];
    const payload: GeneratedMissionPayload = {
      kind,
      channel,
      fixerId: fixer.id,
      fixerPhone: fixer.phone,
      smsPreview: tpl.sms,
      title: tpl.title,
      npcName: fixer.name,
      npcRole: fixer.role,
      npcBrief: tpl.brief,
      description: `${tpl.brief} (${diff === 'legendary' ? 'LEGENDA' : diff === 'pro' ? 'PRO' : 'ULICA'} • ${wantedStars}★)`,
      routeStyle,
      heistObjectiveType: tpl.obj,
      complicationModifier: complication,
      randomizedObjectives: tpl.steps,
      wantedStars,
      timeLimitSec: kind === 'getaway' ? 115 : 135,
      baseReward: baseBase,
      bonusCashMultiplier: mult,
      rewardWeaponDrop,
      bonusLoot: tpl.loot,
      guardCount: kind === 'assassination' ? 3 : kind === 'heist' ? 2 : 0,
      dispatchCallsign: fixer.name,
      dispatchDialogues: {
        intro: `${fixer.name}: ${tpl.brief}`,
        midpoint: `${fixer.name}: Ten łup jest gorący — nie zatrzymuj się!`,
        escalation: `${fixer.name}: Radiowozy weszły ci na ogon! Uciekaj bocznymi ulicami!`,
        extraction: `${fixer.name}: Ostatnia prosta — prosto do żółtego punktu zrzutu!`,
        complete: `${fixer.name}: Czysta robota. Kasa już jest na twoim koncie!`,
      },
      stageLines: tpl.steps,
    };

    return this.addGeneratedContract(payload, playerX, playerZ);
  }

  public ensureInitialContacts(playerX: number, playerZ: number) {
    const hasPhone = this.generatedContracts.some((c) => c.channel !== 'street');
    const hasStreet = this.generatedContracts.some((c) => c.channel === 'street');
    if (!hasPhone) {
      this.buildInstantContactOffer(playerX, playerZ, {
        channel: 'phone',
        kind: 'heist',
        fixerId: 'cipher',
        difficulty: 'pro',
        district: 'CENTRAL',
      });
    }
    if (!hasStreet) {
      this.buildInstantContactOffer(playerX, playerZ, {
        channel: 'street',
        kind: 'getaway',
        fixerId: 'kaze',
        difficulty: 'street',
        district: 'OCEAN DRIVE',
      });
    }
  }

  private removeOfferBeacon(id: string) {
    const node = this.offerBeacons.get(id);
    if (!node) return;
    node.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    node.group.removeFromParent();
    this.offerBeacons.delete(id);
  }

  public deleteGeneratedContract(id: string) {
    const idx = this.generatedContracts.findIndex((c) => c.id === id);
    if (idx < 0) return;
    if (this.activeContract?.id === id) {
      this.cancelContract(true);
    }
    this.generatedContracts.splice(idx, 1);
    saveGeneratedContracts(this.generatedContracts);
    this.removeOfferBeacon(id);
  }

  public startContract(id: string, playerX = 0, playerZ = 0, inCorrectVehicle = false): MissionContract | null {
    if (id === 'taxi_dispatch') {
      return this.startDynamicSideMission('taxi', playerX, playerZ, inCorrectVehicle);
    }
    if (id === 'ambulance_dispatch') {
      return this.startDynamicSideMission('ambulance', playerX, playerZ, inCorrectVehicle);
    }
    const c = this.getAllContracts().find((m) => m.id === id);
    if (!c) return null;
    this.activeContract = c;
    this.step = 0;
    this.timer = c.timeLimit;
    this.timerActive = c.timeLimit > 0;
    this.raceElapsed = 0;
    this.raceCountdown = c.kind === 'race' ? 3.2 : 0;
    this.lastCountdownBeep = c.kind === 'race' ? 4 : 0;
    this.raceGoFlashTimer = 0;
    this.vaultProgress = 0;
    this.lastEvadeProgress = 0;
    this.earnedCheckpointCash = 0;
    this.syncMarkers();
    return c;
  }

  public startDynamicSideMission(
    kind: 'taxi' | 'ambulance',
    playerX: number,
    playerZ: number,
    vehicleBonus = true,
  ): MissionContract {
    const pickup = pickCurbsidePoint(playerX, playerZ, 42, 96);
    const streak = kind === 'taxi' ? this.taxiStreak : this.ambulanceStreak;
    let dropoff: { x: number; z: number };
    if (kind === 'taxi') {
      dropoff = pickCurbsidePoint(pickup.x, pickup.z, 85, 165);
    } else {
      dropoff = Math.hypot(pickup.x - HOSPITAL_DROP.x, pickup.z - HOSPITAL_DROP.z) > 45 ? HOSPITAL_DROP : HOSPITAL_NORTH;
    }

    const baseReward = kind === 'taxi' ? 580 + streak * 150 : 820 + streak * 200;
    const reward = vehicleBonus ? baseReward : Math.round(baseReward * 0.8);
    const timeLimit = kind === 'taxi' ? 44 : 42;
    const contract: MissionContract = {
      id: kind === 'taxi' ? 'taxi_dispatch' : 'ambulance_dispatch',
      kind,
      title: kind === 'taxi' ? `KURS TAXI #${streak + 1}` : `AKCJA RATUNKOWA #${streak + 1}`,
      npcName: kind === 'taxi' ? 'PASAŻER' : 'CENTRALA 112',
      npcRole: kind === 'taxi' ? 'TAXI' : 'KARETKA',
      npcBrief: kind === 'taxi' ? 'Podjedź do żółtego znacznika i zabierz pasażera!' : 'Jedź do rannego pacjenta i pędź do szpitala!',
      npcShirt: 0xf4c41c,
      npcPants: 0x222936,
      npcSkin: 0xd8a882,
      description: '',
      reward,
      timeLimit,
      startPos: pickup,
      waypoints: [pickup, dropoff],
    };

    this.activeContract = contract;
    this.step = 0;
    this.timer = timeLimit;
    this.timerActive = true;
    this.vaultProgress = 0;
    this.lastEvadeProgress = 0;
    this.syncMarkers();
    return contract;
  }

  public hasActiveMission(): boolean {
    return this.activeContract !== null;
  }

  public getActiveKind(): ContractKind | null {
    return this.activeContract?.kind ?? null;
  }

  public getActiveContract(): MissionContract | null {
    return this.activeContract;
  }

  public getActiveStep(): number {
    return this.step;
  }

  public getStreaks(): { taxi: number; ambulance: number } {
    return { taxi: this.taxiStreak, ambulance: this.ambulanceStreak };
  }

  public getStoryStats(): { completed: number; total: number } {
    const stories = MISSION_CONTRACTS.filter((m) => m.kind === 'story');
    const completed = stories.filter((m) => !!this.storyDone[m.id]).length;
    return { completed, total: stories.length };
  }

  public cancelContract(resetStreak = true) {
    if (resetStreak && this.activeContract) {
      if (this.activeContract.kind === 'taxi') this.taxiStreak = 0;
      if (this.activeContract.kind === 'ambulance') this.ambulanceStreak = 0;
    }
    this.activeContract = null;
    this.step = 0;
    this.timer = 0;
    this.timerActive = false;
    this.raceElapsed = 0;
    this.raceCountdown = 0;
    this.lastCountdownBeep = 0;
    this.raceGoFlashTimer = 0;
    this.vaultProgress = 0;
    this.lastEvadeProgress = 0;
    this.earnedCheckpointCash = 0;
    this.syncMarkers();
  }

  public isRaceCountingDown(): boolean {
    return this.activeContract?.kind === 'race' && this.raceCountdown > 0;
  }

  public getActiveRaceStep(): number {
    return this.step;
  }

  public getActiveRaceWaypoints(): Array<{ x: number; z: number }> {
    return this.activeContract?.kind === 'race' ? this.activeContract.waypoints : [];
  }

  public getActiveRaceContract(): MissionContract | null {
    return this.activeContract?.kind === 'race' ? this.activeContract : null;
  }

  public getRaceCountdownLabel(): string {
    if (this.activeContract?.kind !== 'race') return '';
    if (this.raceCountdown > 0) {
      const ceil = Math.ceil(this.raceCountdown);
      return ceil > 3 ? '3' : String(Math.max(1, ceil));
    }
    if (this.raceGoFlashTimer > 0) return 'START!';
    return '';
  }

  public getBestTime(id: string): number | null {
    const val = this.raceRecords[id];
    return typeof val === 'number' && Number.isFinite(val) ? val : null;
  }

  private orientGateAt(gate: THREE.Group, waypoints: Array<{ x: number; z: number }>, idx: number) {
    const curr = waypoints[idx];
    const prev = idx > 0 ? waypoints[idx - 1] : this.activeContract?.startPos ?? curr;
    const next = idx + 1 < waypoints.length ? waypoints[idx + 1] : curr;
    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    if (Math.hypot(dx, dz) < 0.5) {
      dx = curr.x - prev.x;
      dz = curr.z - prev.z;
    }
    gate.position.set(curr.x, 0, curr.z);
    gate.rotation.y = Math.atan2(dx, dz);
  }

  private getCurrentStoryStage(): StoryStageDef | null {
    if (!this.activeContract || !this.activeContract.storyStages || this.activeContract.storyStages.length === 0) {
      return null;
    }
    return this.activeContract.storyStages[this.step] ?? null;
  }

  private syncMarkers() {
    for (const [id, node] of this.offerBeacons) {
      node.group.visible = this.activeContract === null || this.activeContract.id !== id;
    }
    if (this.activeContract) {
      const stage = this.getCurrentStoryStage();
      const wp = stage?.target ?? this.activeContract.waypoints[this.step] ?? this.activeContract.waypoints[0];
      const col = getKindColor(this.activeContract.kind);
      const isRace = this.activeContract.kind === 'race';
      const isFinalCp = isRace && this.step === this.activeContract.waypoints.length - 1;
      const activeCol = isFinalCp ? 0xffcf48 : col;

      (this.activeRing.material as THREE.MeshBasicMaterial).color.setHex(activeCol);
      (this.activePillar.material as THREE.MeshBasicMaterial).color.setHex(activeCol);
      if (stage?.kind === 'evade_wanted' || stage?.kind === 'steal_car' || stage?.kind === 'assassinate') {
        // Evade has no spot; steal_car & assassinate use custom target beacons
        this.activeMarker.visible = false;
      } else {
        this.activeMarker.position.set(wp.x, 0, wp.z);
        this.activeMarker.visible = true;
      }
      this.taxiPassengerNpc.group.visible = this.activeContract.kind === 'taxi' && this.step === 0;
      this.ambulancePatientNpc.group.visible = this.activeContract.kind === 'ambulance' && this.step === 0;
      const isDeliveryDrop =
        this.activeContract.kind === 'delivery' &&
        !!this.activeContract.storyStages &&
        this.step === this.activeContract.storyStages.length - 1;
      this.storyCrateGroup.visible =
        !!this.activeContract.storyStages &&
        (stage?.kind === 'hold' || isDeliveryDrop);

      if (isRace) {
        this.raceGateGroup.visible = true;
        this.orientGateAt(this.raceGateGroup, this.activeContract.waypoints, this.step);
        const pylonColor = isFinalCp ? 0xffcf48 : 0x26e6ff;
        const topColor = isFinalCp ? 0xff42cb : 0xff2fa8;
        this.raceGateMats[0]?.color.setHex(pylonColor);
        this.raceGateMats[1]?.color.setHex(pylonColor);
        this.raceGateMats[2]?.color.setHex(topColor);
        this.raceGateMats[3]?.color.setHex(pylonColor);
        this.raceFinishBanner.visible = isFinalCp;

        if (this.step + 1 < this.activeContract.waypoints.length) {
          this.nextRaceGateGroup.visible = true;
          this.orientGateAt(this.nextRaceGateGroup, this.activeContract.waypoints, this.step + 1);
        } else {
          this.nextRaceGateGroup.visible = false;
        }
      } else {
        this.raceGateGroup.visible = false;
        this.nextRaceGateGroup.visible = false;
      }
    } else {
      this.activeMarker.visible = false;
      this.raceGateGroup.visible = false;
      this.nextRaceGateGroup.visible = false;
      this.taxiPassengerNpc.group.visible = false;
      this.ambulancePatientNpc.group.visible = false;
      this.storyCrateGroup.visible = false;
    }
  }

  public getNearestOffer(x: number, z: number, maxDist = 6.2): MissionContract | null {
    if (this.activeContract) return null;
    for (const c of this.getAllContracts()) {
      if (Math.hypot(c.startPos.x - x, c.startPos.z - z) < maxDist) return c;
    }
    return null;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    callbacks: {
      onComplete: (c: MissionContract, bonusReward: number, raceMeta?: RaceCompletionMeta, checkpointBonusTotal?: number) => void;
      onFail: (c: MissionContract, reason: string) => void;
      onHeistVaultOpened: (c: MissionContract) => void;
      onSidePickup: (c: MissionContract) => void;
      onCheckpoint: (step: number, total: number, timeBonus: number, cashBonus?: number, label?: string) => void;
      onRaceCountdownTick?: (label: string, isGo: boolean) => void;
      onStageAdvance?: (c: MissionContract, stageIdx: number, stage: StoryStageDef, clearedCashBonus: number, clearedLabel: string) => void;
    },
    context?: {
      wantedLevel: number;
      evadeProgress: number;
      inTargetCar: boolean;
      targetCarPos?: { x: number; z: number } | null;
      hvtAlive?: boolean;
      hvtPos?: { x: number; z: number } | null;
    },
  ) {
    this.spinPhase += dt;
    this.lastEvadeProgress = context?.evadeProgress ?? 0;

    for (const node of this.offerBeacons.values()) {
      if (!node.group.visible) continue;
      node.badge.rotation.y += dt * 1.9;
      node.badge.position.y = 3.15 + Math.sin(this.spinPhase * 3.0) * 0.25;
      node.char.rightArm.rotation.x = -0.35 + Math.sin(this.spinPhase * 2.8) * 0.25;
      node.char.leftArm.rotation.x = Math.sin(this.spinPhase * 1.6) * 0.1;
      const dx = playerX - (node.startPos.x + 1.65);
      const dz = playerZ - node.startPos.z;
      if (Math.hypot(dx, dz) < 28) {
        node.char.group.rotation.y = Math.atan2(dx, dz);
      }
    }

    if (this.raceGoFlashTimer > 0) {
      this.raceGoFlashTimer = Math.max(0, this.raceGoFlashTimer - dt);
    }

    if (!this.activeContract) return;

    const c = this.activeContract;
    const storyStage = this.getCurrentStoryStage();
    const wp = storyStage?.target ?? c.waypoints[this.step] ?? c.waypoints[0];
    const pulse = 1 + Math.sin(this.spinPhase * 6) * 0.08;
    this.activeRing.scale.setScalar(pulse);

    if (this.storyCrateGroup.visible) {
      this.storyCrateGroup.rotation.y += dt * 0.7;
      const holo = this.storyCrateGroup.children[3];
      if (holo) {
        holo.rotation.y += dt * 2.4;
        holo.position.y = 1.62 + Math.sin(this.spinPhase * 3.6) * 0.18;
      }
    }

    if (c.kind === 'race') {
      const gatePulse = 0.78 + Math.sin(this.spinPhase * 7.5) * 0.22;
      if (this.raceGateMats[3]) this.raceGateMats[3].opacity = 0.42 + gatePulse * 0.35;
      if (this.raceGateMats[2]) this.raceGateMats[2].opacity = 0.72 + gatePulse * 0.25;
    }

    if (this.taxiPassengerNpc.group.visible) {
      this.taxiPassengerNpc.rightArm.rotation.x = -2.2 + Math.sin(this.spinPhase * 7.5) * 0.35;
      this.taxiPassengerNpc.group.rotation.y = Math.atan2(playerX - wp.x, playerZ - wp.z);
    }

    // 3-2-1-START launch countdown for illegal street races
    if (c.kind === 'race' && this.raceCountdown > 0) {
      this.raceCountdown -= dt;
      const ceil = Math.ceil(this.raceCountdown);
      if (this.raceCountdown <= 0) {
        this.raceCountdown = 0;
        this.raceGoFlashTimer = 0.95;
        callbacks.onRaceCountdownTick?.('START!', true);
      } else if (ceil < this.lastCountdownBeep && ceil <= 3 && ceil >= 1) {
        this.lastCountdownBeep = ceil;
        callbacks.onRaceCountdownTick?.(String(ceil), false);
      }
      return;
    }

    if (c.kind === 'race') {
      this.raceElapsed += dt;
    }

    if (this.timerActive) {
      this.timer -= dt;
      if (this.timer <= 0) {
        const failed = c;
        this.cancelContract(true);
        callbacks.onFail(failed, 'CZAS MINĄŁ!');
        return;
      }
    }

    // Multi-stage story, getaway, assassination, delivery & custom heist state machine
    if (c.storyStages && storyStage) {
      let stageCleared = false;
      const dist = wp ? Math.hypot(wp.x - playerX, wp.z - playerZ) : 9999;

      if (storyStage.kind === 'hold') {
        const holdDur = storyStage.holdSeconds ?? 1.5;
        if (dist < 5.8) {
          this.vaultProgress = Math.min(1, this.vaultProgress + dt / holdDur);
          if (this.vaultProgress >= 1) {
            this.vaultProgress = 0;
            stageCleared = true;
          }
        } else {
          this.vaultProgress = Math.max(0, this.vaultProgress - dt * 0.5);
        }
      } else if (storyStage.kind === 'assassinate') {
        if (context?.hvtAlive === false) {
          stageCleared = true;
        }
      } else if (storyStage.kind === 'steal_car') {
        if (context?.inTargetCar) {
          stageCleared = true;
        }
      } else if (storyStage.kind === 'evade_wanted') {
        if ((context?.wantedLevel ?? 0) === 0) {
          stageCleared = true;
        }
      } else if (storyStage.kind === 'deliver_car') {
        if (dist < 7.4 && context?.inTargetCar) {
          stageCleared = true;
        }
      } else if (storyStage.kind === 'goto') {
        if (dist < 6.8) {
          stageCleared = true;
        }
      }

      if (stageCleared) {
        const clearedCashBonus = storyStage.cashBonus ?? 0;
        const clearedLabel = storyStage.label;
        if (clearedCashBonus > 0) {
          this.earnedCheckpointCash += clearedCashBonus;
        }
        this.step += 1;
        this.vaultProgress = 0;
        if (this.step >= c.storyStages.length) {
          const done = c;
          const timeBonus = this.timerActive ? Math.round(Math.max(0, this.timer) * 20) : 0;
          const totalCpBonus = this.earnedCheckpointCash;
          if (c.kind === 'story') {
            this.storyDone[c.id] = true;
            saveStoryCompleted(this.storyDone);
          }
          this.cancelContract(false);
          callbacks.onComplete(done, timeBonus, undefined, totalCpBonus);
          return;
        }
        const nextStage = c.storyStages[this.step];
        if (typeof nextStage.setStageTimer === 'number' && nextStage.setStageTimer > 0) {
          this.timer = nextStage.setStageTimer;
          this.timerActive = true;
        } else if (typeof nextStage.timeBonus === 'number' && nextStage.timeBonus > 0) {
          this.timer += nextStage.timeBonus;
          this.timerActive = true;
        }
        this.syncMarkers();
        callbacks.onStageAdvance?.(c, this.step, nextStage, clearedCashBonus, clearedLabel);
      }
      return;
    }

    const dist = Math.hypot(wp.x - playerX, wp.z - playerZ);
    const triggerRadius = c.kind === 'race' ? 9.8 : 6.4;
    if (c.kind === 'heist' && this.step === 0) {
      if (dist < 5.2) {
        this.vaultProgress = Math.min(1, this.vaultProgress + dt / 2.2);
        if (this.vaultProgress >= 1) {
          this.vaultProgress = 0;
          this.step = 1;
          this.syncMarkers();
          callbacks.onHeistVaultOpened(c);
        }
      } else {
        this.vaultProgress = Math.max(0, this.vaultProgress - dt * 0.45);
      }
    } else if (dist < triggerRadius) {
      const cpCash = c.checkpointCashBonuses?.[this.step] ?? 0;
      const cpLabel = c.checkpointLabels?.[this.step];
      if (cpCash > 0) this.earnedCheckpointCash += cpCash;
      this.step += 1;
      if ((c.kind === 'taxi' || c.kind === 'ambulance') && this.step === 1) {
        this.timer += c.kind === 'taxi' ? 22 : 24;
        this.syncMarkers();
        callbacks.onSidePickup(c);
        return;
      }
      if (this.step >= c.waypoints.length) {
        const done = c;
        const speedBonus = (c.kind === 'taxi' || c.kind === 'ambulance') ? Math.round(Math.max(0, this.timer) * 12) : 0;
        const totalCpBonus = this.earnedCheckpointCash;
        let raceMeta: RaceCompletionMeta | undefined;
        if (c.kind === 'race') {
          const elapsed = this.raceElapsed;
          const prevBest = this.raceRecords[c.id];
          const isNewRecord = typeof prevBest !== 'number' || elapsed < prevBest;
          if (isNewRecord) {
            this.raceRecords[c.id] = elapsed;
            saveRaceRecords(this.raceRecords);
          }
          raceMeta = {
            elapsed,
            isNewRecord,
            bestTimeSec: this.raceRecords[c.id],
          };
        }
        if (c.kind === 'taxi') this.taxiStreak += 1;
        if (c.kind === 'ambulance') this.ambulanceStreak += 1;
        this.cancelContract(false);
        callbacks.onComplete(done, speedBonus, raceMeta, totalCpBonus);
      } else {
        const timeBonus = c.kind === 'race' ? (c.timeBonusPerCp ?? 9) : 0;
        if (timeBonus > 0) this.timer += timeBonus;
        this.syncMarkers();
        callbacks.onCheckpoint(this.step, c.waypoints.length, timeBonus, cpCash, cpLabel);
      }
    }
  }

  public getSnapshot(
    playerPos?: { x: number; z: number },
    inTargetCar = false,
    targetCarPos?: { x: number; z: number } | null,
    hvtPos?: { x: number; z: number } | null,
  ): MissionSnapshot {
    const c = this.activeContract;
    const stage = this.getCurrentStoryStage();
    let wp: { x: number; z: number } | null = null;
    if (c) {
      if (stage?.kind === 'steal_car') {
        wp = targetCarPos ?? stage.target ?? c.waypoints[0];
      } else if (stage?.kind === 'assassinate') {
        wp = hvtPos ?? stage.target ?? c.waypoints[0];
      } else if (stage?.kind === 'evade_wanted') {
        wp = null;
      } else {
        wp = stage?.target ?? c.waypoints[this.step] ?? null;
      }
    }
    const nextWp = c && c.kind === 'race' && this.step + 1 < c.waypoints.length ? c.waypoints[this.step + 1] : null;
    let obj = '';
    if (c) {
      if (c.storyStages && stage) {
        if (stage.kind === 'deliver_car' && !inTargetCar) {
          obj = 'Wróć do skradzionego auta mafii [E] i jedź do dziupli!';
        } else {
          obj = stage.objective;
        }
      } else if (c.kind === 'heist') {
        obj = this.step === 0 ? 'Dotrzyj do strefy odbioru i utrzymaj pozycję (2s)' : 'Ucieknij z łupem do punktu zrzutu!';
      } else if (c.kind === 'taxi') {
        obj = this.step === 0 ? 'Odbierz pasażera ze znacznika!' : 'Dowieź pasażera na miejsce!';
      } else if (c.kind === 'ambulance') {
        obj = this.step === 0 ? 'Szybko dotrzyj do rannego pacjenta!' : 'Przewieź pacjenta do Szpitala Centralnego!';
      } else {
        obj = `Bramka ${this.step + 1}/${c.waypoints.length}`;
      }
    }
    const distMeters =
      wp && playerPos ? Math.round(Math.hypot(wp.x - playerPos.x, wp.z - playerPos.z)) : 0;
    const storyStats = this.getStoryStats();
    const progress =
      stage?.kind === 'evade_wanted'
        ? this.lastEvadeProgress
        : this.vaultProgress;

    const activeCheckpoints: MissionSnapshot['activeCheckpoints'] = [];
    if (c?.storyStages && c.storyStages.length > 0) {
      for (let idx = 0; idx < c.storyStages.length; idx++) {
        const st = c.storyStages[idx];
        const pt =
          st.kind === 'steal_car'
            ? targetCarPos ?? st.target
            : st.kind === 'assassinate'
              ? hvtPos ?? st.target
              : st.target;
        if (!pt) continue;
        activeCheckpoints.push({
          x: pt.x,
          z: pt.z,
          label: st.label,
          done: idx < this.step,
          active: idx === this.step,
          cashBonus: st.cashBonus ?? 0,
        });
      }
    } else if (c && c.waypoints.length > 0) {
      for (let idx = 0; idx < c.waypoints.length; idx++) {
        const pt = c.waypoints[idx];
        activeCheckpoints.push({
          x: pt.x,
          z: pt.z,
          label: c.checkpointLabels?.[idx] ?? `CP ${idx + 1}`,
          done: idx < this.step,
          active: idx === this.step,
          cashBonus: c.checkpointCashBonuses?.[idx] ?? 0,
        });
      }
    }

    return {
      activeId: c?.id ?? null,
      activeTitle: c?.title ?? '',
      activeKind: c?.kind ?? null,
      activeIsGenerated: !!c?.isGenerated,
      activeObjective: obj,
      activeStep: this.step,
      activeTotal: c?.storyStages?.length ?? c?.waypoints.length ?? 0,
      activeTimer: this.timerActive ? Math.max(0, this.timer) : 0,
      activeElapsed: this.raceElapsed,
      activeCountdownLabel: this.getRaceCountdownLabel(),
      activeBestTimeSec: c && c.kind === 'race' ? this.getBestTime(c.id) : null,
      activeProgress: progress,
      activeReward: c?.reward ?? 0,
      activeCheckpointBonusesEarned: this.earnedCheckpointCash,
      activeDistMeters: distMeters,
      activeHeistObjectiveType: c?.heistObjectiveType,
      activeComplication: c?.complicationModifier,
      activeBonusLoot: c?.bonusLoot,
      activeWeaponDrop: c?.rewardWeaponDrop,
      activeBonusMultiplier: c?.bonusCashMultiplier,
      activeRewardSummary: c?.rewardSummary,
      unreadPhoneCount: this.generatedContracts.filter((m) => !!m.phoneUnread).length,
      storyChapter: c?.chapterNum ?? 0,
      storyStages:
        c?.storyStages?.map((st, idx) => ({
          label: st.label,
          done: idx < this.step,
          active: idx === this.step,
          cashBonus: st.cashBonus,
        })) ??
        (c?.checkpointLabels?.map((lbl, idx) => ({
          label: lbl,
          done: idx < this.step,
          active: idx === this.step,
          cashBonus: c.checkpointCashBonuses?.[idx],
        })) ?? []),
      activeCheckpoints,
      storyCompletedCount: storyStats.completed,
      storyTotalCount: storyStats.total,
      activeTarget: wp ? { x: wp.x, z: wp.z } : null,
      activeNextTarget: nextWp ? { x: nextWp.x, z: nextWp.z } : null,
      contracts: this.getAllContracts().map((m) => ({
        id: m.id,
        kind: m.kind,
        channel: m.channel,
        fixerId: m.fixerId,
        fixerPhone: m.fixerPhone,
        smsPreview: m.smsPreview,
        title: m.title,
        npcName: m.npcName,
        npcRole: m.npcRole,
        reward: m.reward,
        bonusCashMultiplier: m.bonusCashMultiplier,
        rewardWeaponDrop: m.rewardWeaponDrop,
        rewardSummary: m.rewardSummary,
        heistObjectiveType: m.heistObjectiveType,
        complicationModifier: m.complicationModifier,
        randomizedObjectives: m.randomizedObjectives,
        wantedStars: m.wantedOnPickup,
        description: m.description,
        startX: m.startPos.x,
        startZ: m.startPos.z,
        bestTimeSec: m.kind === 'race' ? this.getBestTime(m.id) : null,
        completed: m.kind === 'story' ? !!this.storyDone[m.id] : false,
        chapterNum: m.chapterNum,
        stageCount: m.storyStages?.length ?? m.waypoints.length,
        bonusLoot: m.bonusLoot,
        targetName: m.targetName,
        dispatchCallsign: m.dispatchCallsign,
        isGenerated: !!m.isGenerated,
        phoneUnread: !!m.phoneUnread,
        createdAt: m.createdAt,
        streetAddress: m.streetAddress,
      })),
    };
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
