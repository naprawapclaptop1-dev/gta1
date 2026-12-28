import { WEAPON_PRESETS, type CarPaintFinish, type HudSnapshot, type RimStyle, type SpoilerStyle, type WeaponId } from './types';
import { ROAD_CENTERS, BEACH_START_X } from './city';
import {
  DUALTONE_PRESETS,
  ENGINE_PRICES,
  ENGINE_STAGE_NAMES,
  GARAGE_LOCATIONS,
  NEON_COLORS,
  NEON_MODES,
  NITRO_FLAME_COLORS,
  NITRO_PRICES,
  NITRO_STAGE_NAMES,
  PAINT_FINISHES,
  PAINT_PRICE,
  PAINT_SWATCHES,
  REPAIR_PRICE,
  RIM_COLORS,
  RIM_STYLES,
  SPOILER_STYLES,
  TURBO_PRICES,
  TURBO_STAGE_NAMES,
  UNDERGLOW_LAYOUTS,
  type NeonMode,
  type UnderglowKitLayout,
} from './garage';
import { TRAM_CLASSES, type TramClassId } from './transit';
import {
  CUSTOM_MOOD_PRESETS,
  CUSTOM_STATION_IDS,
  FM_MAX_MHZ,
  FM_MIN_MHZ,
  KEY_OPTIONS,
  RADIO_GENRE_GROUPS,
  RADIO_STATIONS,
  generateCustomPatterns,
  type CustomMoodPreset,
  type CustomTrackConfig,
  type RadioGenreGroup,
} from './radio';
import { AMMO_REFILL_PRICE, ARMOR_VEST_PRICE, WEAPON_ATTACHMENTS, type AttachmentId } from './ammunation';
import { ALL_ROAD_LABELS, computeGpsRoute, getDistrictName, getLocationInfo } from './streets';

const MINIMAP_LOGICAL_SIZE = 360;
const MINIMAP_BACKING_SIZE = 256;
const MINIMAP_BACKING_SCALE = MINIMAP_BACKING_SIZE / MINIMAP_LOGICAL_SIZE;
const BUILDING_GRID_CELL = 200;
const VICE_NEIGHBORHOODS: ReadonlyArray<readonly [string, number, number, string]> = [
  ['OCEAN DRIVE', 1510, 0, '#ff77e1'],
  ['VICE BEACH', 1620, -240, '#6df5ff'],
  ['BOARDWALK', 1620, 260, '#6df5ff'],
  ['FINANCIAL', -26, -26, '#7ceeff'],
  ['CYBER STRIP', -78, -120, '#ff6be0'],
  ['MIDTOWN LOFTS', -180, 104, '#ff9ce8'],
  ['DOWNTOWN', 110, -190, '#7ceeff'],
  ['PALM BAY', 140, 210, '#6df5ff'],
  ['CHINATOWN', 240, -78, '#ff7ca8'],
  ['SUNSET ARTS', 490, 260, '#ff8be0'],
  ['INDUSTRIAL PORT', 440, -420, '#9bd5ff'],
  ['NEO-BRUTALIST', -390, -340, '#c4b5fd'],
  ['OLD TOWN', -360, 360, '#ffd08a'],
  ['RANCHO SUBURBS', -500, 620, '#93e5ff'],
  ['VINEWOOD HILLS', -780, -160, '#ff9ce8'],
  ['GRAND MARINA', 910, 720, '#5ef2ff'],
  ['SKYPORT', 860, -830, '#80d8ff'],
  ['DESERT CANYONS', -1020, -720, '#ffc480'],
  ['EMERALD VALLEYS', -960, 720, '#6ff5c8'],
  ['CORAL LAGOON', 1240, 960, '#5ef2ff'],
  ['AERO SKYPORT', 1240, -1040, '#80d8ff'],
  ['SOLAR BADLANDS', -1280, -960, '#ffbe76'],
  ['EMERALD CANYON', -1280, 960, '#6ff5c8'],
];
import {
  CHARACTER_SKINS,
  HAIR_SWATCHES,
  PANTS_SWATCHES,
  SKIN_TONES,
  TOP_SWATCHES,
  cloneCharacterConfig,
  randomizeCharacter,
  type BuildSize,
  type CharacterCustomization,
  type HatStyle,
  type OutfitStyle,
} from './character';
import {
  MP_CREW_ROLES,
  MP_GANG_COLORS,
  MP_GLOBAL_ROOM_ID,
  MP_HEIST_SCENARIOS,
  MP_RACE_TRACKS,
  type MpCrewRole,
} from './multiplayerProtocol';
import { WEAPON_WHEEL_SLOTS, WeaponWheel3D } from './weaponWheel3d';

const ALL_WEAPONS: WeaponId[] = ['unarmed', 'bat', 'katana', 'pistol', 'smg', 'shotgun', 'rifle', 'rpg', 'grenade'];

function getWeaponSilhouetteSvg(wid: WeaponId, color: string): string {
  switch (wid) {
    case 'pistol':
      return `<svg viewBox="0 0 44 24" width="100%" height="100%" fill="none"><path d="M5 6h26v4h7v2h-7v2H19l-3 7h-6l2.5-7H5V6z" fill="${color}"/><rect x="10" y="9" width="6" height="2" rx="1" fill="#0b101b" opacity="0.6"/></svg>`;
    case 'smg':
      return `<svg viewBox="0 0 44 24" width="100%" height="100%" fill="none"><path d="M4 7h22v3h12v2H26v3h-4l-2 6h-4l1.5-6H14l-2.5 5H7l2-5H4V7z" fill="${color}"/><rect x="16" y="13" width="3" height="8" rx="0.8" fill="${color}" opacity="0.88"/></svg>`;
    case 'shotgun':
      return `<svg viewBox="0 0 44 24" width="100%" height="100%" fill="none"><path d="M2 12l8-2h30v2H28v2H15l-4 5H3l3-5-4-2z" fill="${color}"/><rect x="18" y="12.5" width="9" height="2.4" rx="1" fill="#0b101b" opacity="0.55"/></svg>`;
    case 'rifle':
      return `<svg viewBox="0 0 44 24" width="100%" height="100%" fill="none"><path d="M2 9h8l2-2h11v2h17v2H28v2h-5l3 7h-4l-3-7h-5l-2 5H8l1.5-5H2V9z" fill="${color}"/><rect x="14" y="4.5" width="8" height="2" rx="0.8" fill="${color}" opacity="0.85"/></svg>`;
    case 'rpg':
      return `<svg viewBox="0 0 44 24" width="100%" height="100%" fill="none"><path d="M4 9h25v5H4V9zm25-1l11 3.5L29 15V8z" fill="${color}"/><rect x="12" y="14" width="3" height="5" fill="${color}"/><rect x="20" y="14" width="3" height="5" fill="${color}"/><rect x="2" y="8" width="3" height="7" rx="1" fill="${color}" opacity="0.85"/></svg>`;
    case 'grenade':
      return `<svg viewBox="0 0 44 24" width="100%" height="100%" fill="none"><rect x="18" y="3" width="8" height="3" rx="1" fill="${color}"/><ellipse cx="22" cy="14" rx="7" ry="7.5" fill="${color}"/><path d="M16 11h12M16 15h12M22 7v14" stroke="#0b101b" stroke-width="1.3" opacity="0.55"/><path d="M26 4c3 0 5 1.5 5 4" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    case 'katana':
      return `<svg viewBox="0 0 44 24" width="100%" height="100%" fill="none"><path d="M4 17L14 14l26-9-3 3.5L15 16l-9 3-2-2z" fill="${color}"/><rect x="12" y="11" width="2.2" height="7" rx="0.8" transform="rotate(-18 13 14.5)" fill="${color}"/></svg>`;
    case 'bat':
      return `<svg viewBox="0 0 44 24" width="100%" height="100%" fill="none"><path d="M6 17l7-3 24-9c1.5-.5 3 .8 2.2 2.2l-9 4.5-17 4.8L8 19l-2-2z" fill="${color}"/></svg>`;
    default:
      return `<svg viewBox="0 0 44 24" width="100%" height="100%" fill="none"><path d="M13 10c0-2 1.8-3.5 4.2-3.5h9.6c2.4 0 4.2 1.5 4.2 3.5v4.5c0 2.5-2 4.5-4.5 4.5h-9c-2.5 0-4.5-2-4.5-4.5V10z" fill="${color}"/><path d="M16.5 10.5v3M20.5 10.5v3M24.5 10.5v3M28 10.5v3" stroke="#0b101b" stroke-width="1.4" stroke-linecap="round" opacity="0.6"/></svg>`;
  }
}

export interface HudCallbacks {
  onRestart: () => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onToggleCinematic?: () => void;
  onNextCinematicAngle?: () => void;
  onToggleFirstPerson?: () => void;
  onSetControl: (key: string, down: boolean) => void;
  onAction: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onWeaponWheelHover?: (id: WeaponId) => void;
  onWeaponWheelOpen?: (open: boolean) => void;
  onWeaponPreviewSound?: (id: WeaponId) => void;
  onReload: () => void;
  onFire: () => void;
  onSetWaypoint: (pt: { x: number; z: number } | null) => void;
  onRadioPrev: () => void;
  onRadioNext: () => void;
  onRadioPrevTrack: () => void;
  onRadioNextTrack: () => void;
  onRadioSelectStation: (index: number) => void;
  onRadioSelectTrack: (stationIndex: number, trackIndex: number) => void;
  onRadioTriggerDj: (stationIndex?: number) => void;
  onRadioSetVolume: (vol: number) => void;
  onRadioToggleMute: () => void;
  onRadioTuneMhz: (mhz: number, snapNearest?: boolean) => void;
  onRadioScan: (dir: 1 | -1) => void;
  onRadioTuneGenre?: (group: 'FEATURED' | 'SYNTHWAVE' | 'HIP-HOP' | 'TRAP' | 'LATIN') => void;
  onRadioTogglePortable: () => void;
  onRadioAddCustomTrack?: (cfg: Partial<CustomTrackConfig> & { stationId: string; title: string }) => void;
  onRadioUpdateCustomTrack?: (id: string, patch: Partial<CustomTrackConfig>) => void;
  onRadioDeleteCustomTrack?: (id: string) => void;
  onRadioGetCustomTrack?: (id: string) => CustomTrackConfig | null;
  onRadioImportAudioFile?: (file: File, stationId: string, title?: string, artist?: string) => void;
  onRadioSetMix?: (patch: { bassBoostDb?: number; filterCutoff?: number }) => void;
  onScannerToggle: () => void;
  onScannerToggleVoice: () => void;
  onScannerCheckIn: () => void;
  onBuyAttachment: (id: AttachmentId) => void;
  onBuyAmmo: () => void;
  onBuyArmor: () => void;
  onCycleTime: () => void;
  onCycleWeather: () => void;
  onCyclePerfMode?: () => void;
  onAcceptContract: (id: string) => void;
  onCancelContract: () => void;
  onGenerateGeminiMission?: (opts: {
    kind: 'any' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway';
    difficulty: 'street' | 'pro' | 'legendary';
    themeHint: string;
    targetDistrict?: string;
    channel?: 'phone' | 'street';
    fixerId?: string;
    autoStart?: boolean;
  }) => Promise<{
    ok: boolean;
    error?: string;
    contractId?: string;
    title?: string;
    kind?: string;
    reward?: number;
    bonusCashMultiplier?: number;
    smsPreview?: string;
    checkpointCount?: number;
    rewardSummary?: {
      codename: string;
      reputationBonus: number;
      armorRefill: boolean;
      nitroRefill: boolean;
      bonusCondition: string;
    };
  }>;
  onQuickLaunchGeminiMission?: () => void;
  onDismissMissionReward?: () => void;
  onDeleteGeneratedMission?: (id: string) => void;
  onMarkPhoneRead?: () => void;
  onPhoneDialSound?: () => void;
  onAnswerIncomingCall?: () => void;
  onDeclineIncomingCall?: () => void;
  onGarageSaveCar: () => void;
  onGaragePaint: (hex: number) => void;
  onGaragePaintFinish: (finish: CarPaintFinish) => void;
  onGarageDualTone: (baseHex: number, pearlHex: number) => void;
  onGarageCustomPaint?: (baseHex: number, pearlHex?: number) => void;
  onGarageRimStyle: (style: RimStyle) => void;
  onGarageRimColor: (hex: number) => void;
  onGarageSpoiler: (style: SpoilerStyle) => void;
  onGarageNeon: (hex: number | null) => void;
  onGarageNeonMode?: (mode: NeonMode) => void;
  onGarageNeonLayout?: (layout: UnderglowKitLayout) => void;
  onGarageNitroFlame: (hex: number) => void;
  onGarageUpgradeEngine: () => void;
  onGarageUpgradeTurbo: () => void;
  onGarageUpgradeNitro?: () => void;
  onGarageDynoRev?: () => void;
  onGarageNavigateNearest?: () => void;
  onGarageRepair: () => void;
  onGarageSpawnCar: (id: string) => void;
  onGarageDeleteCar: (id: string) => void;
  onBuyProperty: (id: string) => void;
  onUpgradeProperty?: (id: string) => void;
  onCollectProperty: (id: string) => void;
  onCollectAllIncome: () => void;
  onSaveGame: () => void;
  onLoadGame: () => void;
  onCharacterChange: (cfg: CharacterCustomization) => void;
  onSpawnIntoCity: () => void;
  onOpenCharacterMenu: () => void;
  onSelectTransitClass: (kind: 'tram' | 'metro' | 'bus', classId: string) => void;
  onSelectTransitRoute?: (lineId: string) => void;
  onOpenReplay?: () => void;
  onToggleDrone?: () => void;
  onMpUpdateProfile?: (name: string, roomId: string) => void;
  onMpCopyInvite?: () => void;
  onMpSendChat?: (text: string) => void;
  onMpShareWaypoint?: () => void;
  onMpRaceCreate?: (trackId: string) => void;
  onMpRaceJoin?: () => void;
  onMpRaceLeave?: () => void;
  onMpRaceStart?: () => void;
  onMpHeistCreate?: (scenarioId: string, role: MpCrewRole) => void;
  onMpHeistJoin?: (role: MpCrewRole) => void;
  onMpHeistLeave?: () => void;
  onMpHeistReady?: (role: MpCrewRole) => void;
  onMpHeistStart?: () => void;
  onMpHeistPopFlare?: () => void;
  onMpHeistRelocateLz?: () => void;
  onMpJoinGlobal?: () => void;
  onMpGangCreate?: (name: string, tag: string, color: string) => void;
  onMpGangJoin?: (gangId: string) => void;
  onMpGangLeave?: () => void;
  onMpGangRally?: () => void;
  onMpGangChat?: (text: string) => void;
}

export class GameHud {
  private root: HTMLDivElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private starsEl: HTMLDivElement;
  private starSpans: HTMLSpanElement[] = [];
  private lastStarStyleKeys: string[] = ['', '', '', '', ''];
  private wantedStarsLabelEl!: HTMLSpanElement;
  private lastWantedLevelSeen = 0;
  private starPopUntilMs = 0;
  private lastStarsContainerStyle = '';
  private lastCashStr = '';
  private lastScannerWaveMs = 0;
  private lastStuntStatsHash = '';
  private lastMpHeistPillHash = '';
  private lastMpTurfPillHash = '';
  private lastMinimapDrawMs = 0;
  private cachedMinimapBgGrad: CanvasGradient | null = null;
  private cachedMinimapVigGrad: CanvasGradient | null = null;
  private cachedPlayerFovGrad: CanvasGradient | null = null;
  private cashEl: HTMLDivElement;
  private healthFill: HTMLDivElement;
  private armorFill: HTMLDivElement;
  private wantedBarWrap: HTMLDivElement;
  private wantedBarFill: HTMLDivElement;
  private wantedBarLabel: HTMLDivElement;
  private wantedBadgeEl!: HTMLSpanElement;
  private wantedUnitsEl!: HTMLDivElement;
  private bustWrap: HTMLDivElement;
  private bustFill: HTMLDivElement;
  private speedWrap: HTMLDivElement;
  private speedNum: HTMLDivElement;
  private gearEl: HTMLDivElement;
  private rpmFill: HTMLDivElement;
  private nitroFill: HTMLDivElement;
  private carNameEl: HTMLDivElement;
  private driftBadgeEl: HTMLDivElement;
  private promptEl: HTMLDivElement;
  private controlsHintEl!: HTMLDivElement;
  private lastHintMode = '';
  private bannerEl: HTMLDivElement;
  private overlayEl: HTMLDivElement;
  private overlayTitle: HTMLDivElement;
  private overlaySub: HTMLDivElement;
  private muteBtn: HTMLButtonElement;
  private perfBtn!: HTMLButtonElement;
  private lastPerfBtnMode = '';
  private lastTimeBtnTxt = '';
  private lastWeatherBtnTxt = '';
  private camBtn: HTMLButtonElement;
  private cinemaBtn!: HTMLButtonElement;
  private fpBtn: HTMLButtonElement;
  private mapWrap!: HTMLDivElement;
  private mapShell!: HTMLDivElement;
  private mapCaptionEl!: HTMLDivElement;
  private mapDistrictEl!: HTMLDivElement;
  private mapStreetEl!: HTMLDivElement;
  private mapRadarStatusEl!: HTMLDivElement;
  private mapHoverTipEl!: HTMLDivElement;
  private mapOrientBtn!: HTMLButtonElement;
  private mapClearGpsBtn!: HTMLButtonElement;
  private districtBannerEl!: HTMLDivElement;
  private districtBannerTitleEl!: HTMLDivElement;
  private districtBannerSubEl!: HTMLDivElement;
  private districtBannerTimer: number | null = null;
  private lastDistrictName = '';
  private lastMapBezelMode = '';
  private lastMapStreetText = '';
  private lastMapRadarText = '';
  private lastMapRadarStyle = '';
  private lastMapRadarTickMs = 0;
  private lastMapGpsHasWp = false;
  private mapHoverWorld: { x: number; z: number } | null = null;
  private mapGpsEl!: HTMLDivElement;
  private mapExpanded = false;
  private mapNorthUp = false;
  private mapSmoothedYaw = 0;
  private mapSmoothedInit = false;
  private mapZoom = 0.88;
  private lastSnapshot: HudSnapshot | null = null;
  private weaponWrap!: HTMLDivElement;
  private weaponBtns: Record<WeaponId, HTMLButtonElement> = {} as Record<WeaponId, HTMLButtonElement>;
  private ammoEl!: HTMLDivElement;
  private ammoHeroRow!: HTMLDivElement;
  private ammoIconEl!: HTMLDivElement;
  private ammoModeTagEl!: HTMLDivElement;
  private ammoPipsEl!: HTMLDivElement;
  private ammoCountEl!: HTMLDivElement;
  private ammoMagEl!: HTMLDivElement;
  private lastAmmoIconKey = '';
  private lastAmmoPipsKey = '';
  private reloadTrack!: HTMLDivElement;
  private reloadFill!: HTMLDivElement;
  private crosshairEl!: HTMLDivElement;
  private crosshairTicks: HTMLDivElement[] = [];
  private crosshairHitX!: HTMLDivElement;
  private targetReticleEl!: HTMLDivElement;
  private targetLabelEl!: HTMLDivElement;
  private targetHpFill!: HTMLDivElement;
  private targetDistEl!: HTMLDivElement;
  private wheelOverlay!: HTMLDivElement;
  private wheelBox!: HTMLDivElement;
  private wheel3d: WeaponWheel3D | null = null;
  private wheelCards: Partial<Record<WeaponId, HTMLDivElement>> = {};
  private wheelKeyBadges: Partial<Record<WeaponId, HTMLDivElement>> = {};
  private wheelAmmoEls: Record<WeaponId, HTMLDivElement> = {} as Record<WeaponId, HTMLDivElement>;
  private wheelAmmoFills: Partial<Record<WeaponId, HTMLDivElement>> = {};
  private wheelDriveByBadges: Partial<Record<WeaponId, HTMLDivElement>> = {};
  private wheelHub!: HTMLDivElement;
  private wheelModeBadge!: HTMLDivElement;
  private wheelHubCat!: HTMLDivElement;
  private wheelHubName!: HTMLDivElement;
  private wheelHubAmmo!: HTMLDivElement;
  private wheelReloadBtn!: HTMLButtonElement;
  private wheelQuickSwapBtn!: HTMLButtonElement;
  private wheelQuickCatBtns: Array<{ btn: HTMLButtonElement; wid: WeaponId; accent: string }> = [];
  private wheelStatDmg!: HTMLDivElement;
  private wheelStatRate!: HTMLDivElement;
  private wheelStatRng!: HTMLDivElement;
  private wheelStatDmgVal!: HTMLSpanElement;
  private wheelStatRateVal!: HTMLSpanElement;
  private wheelStatRngVal!: HTMLSpanElement;
  private wheelSlowMoText!: HTMLSpanElement;
  private wheelSlowMoFill!: HTMLDivElement;
  private wheelOpen = false;
  private wheelHovered: WeaponId = 'pistol';
  private wheelOrder: WeaponId[] = WEAPON_WHEEL_SLOTS.map((s) => s.id);
  private wheelEnabled: Set<WeaponId> = new Set(WEAPON_WHEEL_SLOTS.map((s) => s.id));
  private wheelCustomAccent: string | null = null;
  private wheelCustomOpen = false;
  private wheelCustomDrawer!: HTMLDivElement;
  private wheelCustomToggleBtn!: HTMLButtonElement;
  private wheelSlotToggles: Partial<Record<WeaponId, HTMLButtonElement>> = {};
  private wheelSelectCb!: (id: WeaponId) => void;
  private wheelHoverCb?: (id: WeaponId) => void;
  private wheelOpenCb?: (open: boolean) => void;
  private wheelPreviewCb?: (id: WeaponId) => void;
  private quickSwapBtn!: HTMLButtonElement;
  private radioWrap!: HTMLDivElement;
  private radioDot!: HTMLDivElement;
  private radioStationEl!: HTMLDivElement;
  private radioGenreEl!: HTMLDivElement;
  private radioTrackEl!: HTMLDivElement;
  private radioArtistEl!: HTMLDivElement;
  private radioProgressFill!: HTMLDivElement;
  private radioEqBars: HTMLDivElement[] = [];
  private radioFreqEl!: HTMLDivElement;
  private radioAcousticReadoutEl!: HTMLDivElement;
  private radioDjTickerEl!: HTMLDivElement;
  private radioWheelOverlay!: HTMLDivElement;
  private radioWheelCard!: HTMLDivElement;
  private radioWheelPaths: SVGPathElement[] = [];
  private radioWheelLabels: HTMLDivElement[] = [];
  private radioWheelOpen = false;
  private radioWheelHovered = 0;
  private radioGenreFilter: RadioGenreGroup = 'ALL';
  private radioGenreTabBtns: Map<RadioGenreGroup, HTMLButtonElement> = new Map();
  private radioWheelHubFreq!: HTMLDivElement;
  private radioWheelHubTitle!: HTMLDivElement;
  private radioWheelHubSub!: HTMLDivElement;
  private radioOnAirPill!: HTMLDivElement;
  private radioHeaderFreq!: HTMLDivElement;
  private radioPortableBtn!: HTMLButtonElement;
  private radioDeckAccent!: HTMLDivElement;
  private radioDeckFreq!: HTMLSpanElement;
  private radioDeckName!: HTMLDivElement;
  private radioDeckGenre!: HTMLSpanElement;
  private radioDeckBpm!: HTMLSpanElement;
  private radioDeckAcousticEl!: HTMLSpanElement;
  private radioDjCard!: HTMLDivElement;
  private radioDjAvatar!: HTMLDivElement;
  private radioDjNameEl!: HTMLDivElement;
  private radioDjTagEl!: HTMLDivElement;
  private radioDjQuoteEl!: HTMLDivElement;
  private radioDjSpeakBtn!: HTMLButtonElement;
  private radioTrackListEl!: HTMLDivElement;
  private radioTrackRenderedKey = '';
  private radioSpecBars: HTMLDivElement[] = [];
  private radioVolSlider!: HTMLInputElement;
  private radioVolValEl!: HTMLSpanElement;
  private radioMiniVolSlider!: HTMLInputElement;
  private radioMiniVolValEl!: HTMLSpanElement;
  private radioMiniMuteBtn!: HTMLButtonElement;
  private radioSignalDots: HTMLDivElement[] = [];
  private radioFmSlider!: HTMLInputElement;
  private radioFmReadoutEl!: HTMLDivElement;
  private radioFmSignalFill!: HTMLDivElement;
  private radioSynthPresetBtn!: HTMLButtonElement;
  private radioHipHopPresetBtn!: HTMLButtonElement;
  private radioTrapPresetBtn!: HTMLButtonElement;
  private radioSpatialPillBtn!: HTMLButtonElement;
  private radioWheelSpatialPill!: HTMLDivElement;
  private radioTrackPillsEl!: HTMLDivElement;
  private radioTrackPillsHash = '';
  private radioBtn!: HTMLButtonElement;
  private radioDeckTabBtn!: HTMLButtonElement;
  private radioPlaylistWrap!: HTMLDivElement;
  private radioStudioWrap!: HTMLDivElement;
  private radioStudioOpen = false;
  private radioEditingTrackId: string | null = null;
  private radioStudioDraft: {
    stationId: string;
    title: string;
    artist: string;
    mood: CustomMoodPreset;
    bpm: number;
    rootMidi: number;
    leadWave: OscillatorType;
    swing: number;
    subGlide: boolean;
    arpEnabled: boolean;
    kickPattern: number[];
    snarePattern: number[];
    hatPattern: number[];
    bassPattern: number[];
    melody: Array<number | null>;
    arpPattern?: Array<number | null>;
    progression: number[];
  } = (() => {
    const p = generateCustomPatterns('neon-night', false);
    return {
      stationId: 'ls_fm',
      title: 'Midnight Drift',
      artist: 'Custom Mix',
      mood: 'neon-night' as CustomMoodPreset,
      bpm: 112,
      rootMidi: 45,
      leadWave: 'sawtooth' as OscillatorType,
      swing: 0,
      subGlide: false,
      arpEnabled: true,
      ...p,
    };
  })();
  private radioStudioStationSel!: HTMLSelectElement;
  private radioStudioTitleIn!: HTMLInputElement;
  private radioStudioArtistIn!: HTMLInputElement;
  private radioStudioKeySel!: HTMLSelectElement;
  private radioStudioWaveSel!: HTMLSelectElement;
  private radioStudioBpmSlider!: HTMLInputElement;
  private radioStudioBpmVal!: HTMLSpanElement;
  private radioStudioSwingSlider!: HTMLInputElement;
  private radioStudioSwingVal!: HTMLSpanElement;
  private radioStudioGlideBtn!: HTMLButtonElement;
  private radioStudioArpBtn!: HTMLButtonElement;
  private radioStudioPresetBtns: Map<CustomMoodPreset, HTMLButtonElement> = new Map();
  private radioStudioPadGrid!: HTMLDivElement;
  private radioStudioSaveBtn!: HTMLButtonElement;
  private radioStudioCancelEditBtn!: HTMLButtonElement;
  private radioBassSlider!: HTMLInputElement;
  private radioBassVal!: HTMLSpanElement;
  private radioCutoffSlider!: HTMLInputElement;
  private radioCutoffVal!: HTMLSpanElement;
  private radioAudioFileIn!: HTMLInputElement;
  private scannerWrap!: HTMLDivElement;
  private scannerLed!: HTMLDivElement;
  private scannerCodeBadge!: HTMLDivElement;
  private scannerVoiceBtn!: HTMLButtonElement;
  private scannerPwrBtn!: HTMLButtonElement;
  private scannerWaveCanvas!: HTMLCanvasElement;
  private scannerWaveCtx!: CanvasRenderingContext2D;
  private scannerUnitsEl!: HTMLDivElement;
  private scannerActiveEl!: HTMLDivElement;
  private scannerLogEl!: HTMLDivElement;
  private scannerBodyEl!: HTMLDivElement;
  private scannerExpandBtn!: HTMLButtonElement;
  private scannerExpanded = false;
  private scannerRenderedHash = '';
  private ammuOverlay!: HTMLDivElement;
  private ammuBodyEl!: HTMLDivElement;
  private ammuCashEl!: HTMLDivElement;
  private ammuOpen = false;
  private ammuRenderedHash = '';
  private headshotFlashEl!: HTMLDivElement;
  private stuntPopupWrap!: HTMLDivElement;
  private stuntPopupTitle!: HTMLDivElement;
  private stuntPopupSub!: HTMLDivElement;
  private stuntPopupStats!: HTMLDivElement;
  private stuntPopupReward!: HTMLDivElement;
  private radioSelectCb!: (index: number) => void;
  private radioSelectTrackCb!: (stationIdx: number, trackIdx: number) => void;
  private radioTriggerDjCb!: (stationIdx?: number) => void;
  private radioAddCustomCb?: (cfg: Partial<CustomTrackConfig> & { stationId: string; title: string }) => void;
  private radioUpdateCustomCb?: (id: string, patch: Partial<CustomTrackConfig>) => void;
  private radioDeleteCustomCb?: (id: string) => void;
  private radioGetCustomCb?: (id: string) => CustomTrackConfig | null;
  private radioImportAudioCb?: (file: File, stationId: string, title?: string, artist?: string) => void;
  private radioSetMixCb?: (patch: { bassBoostDb?: number; filterCutoff?: number }) => void;
  private timeBtn!: HTMLButtonElement;
  private weatherBtn!: HTMLButtonElement;
  private contractsBtn!: HTMLButtonElement;
  private aiQuickBtn!: HTMLButtonElement;
  private contractDrawer!: HTMLDivElement;
  private contractTabsEl!: HTMLDivElement;
  private contractProgressEl!: HTMLDivElement;
  private contractListEl!: HTMLDivElement;
  private contractDrawerOpen = false;
  private contractFilter: 'all' | 'story' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway' | 'side' | 'ai' = 'all';
  private contractRenderedHash = '';
  private aiGenKind: 'any' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway' = 'any';
  private aiGenDiff: 'street' | 'pro' | 'legendary' = 'pro';
  private aiGenDistrict = 'any';
  private aiGenBusy = false;
  private aiGenStatusEl!: HTMLDivElement;
  private aiGenInputEl!: HTMLInputElement;
  private aiGenBtn!: HTMLButtonElement;
  private aiGenLaunchBtn!: HTMLButtonElement;
  private phoneBtn!: HTMLButtonElement;
  private phoneDrawer!: HTMLDivElement;
  private phoneBodyEl!: HTMLDivElement;
  private phoneStatusEl!: HTMLDivElement;
  private phoneDrawerOpen = false;
  private phoneTab: 'inbox' | 'contacts' | 'street' = 'inbox';
  private phoneDiff: 'street' | 'pro' | 'legendary' = 'pro';
  private phoneHint = '';
  private phoneBusy = false;
  private phoneRenderedHash = '';
  private markPhoneReadCb?: () => void;
  private phoneDialSoundCb?: () => void;
  private incomingCallCard!: HTMLDivElement;
  private incomingCallBodyEl!: HTMLDivElement;
  private incomingCallFillEl!: HTMLDivElement;
  private incomingCallRenderedId = '';
  private missionCard!: HTMLDivElement;
  private missionTitleEl!: HTMLDivElement;
  private missionAiBadgeEl!: HTMLSpanElement;
  private missionObjEl!: HTMLDivElement;
  private missionStagesEl!: HTMLDivElement;
  private missionBonusCondEl!: HTMLDivElement;
  private missionMetaEl!: HTMLDivElement;
  private missionBarWrap!: HTMLDivElement;
  private missionBarFill!: HTMLDivElement;
  private missionRewardCard!: HTMLDivElement;
  private missionRewardBodyEl!: HTMLDivElement;
  private missionRewardRenderedKey = '';
  private storyDialogueWrap!: HTMLDivElement;
  private storyDialogueSpeakerEl!: HTMLDivElement;
  private storyDialogueLineEl!: HTMLDivElement;
  private raceHudWrap!: HTMLDivElement;
  private racePosEl!: HTMLDivElement;
  private raceTimerEl!: HTMLDivElement;
  private raceMetaEl!: HTMLDivElement;
  private raceCpEl!: HTMLDivElement;
  private raceProgressFill!: HTMLDivElement;
  private raceSplitBadgeEl!: HTMLDivElement;
  private raceCountdownEl!: HTMLDivElement;
  private transitHudWrap!: HTMLDivElement;
  private transitTitleEl!: HTMLDivElement;
  private transitStopEl!: HTMLDivElement;
  private transitSpeedEl!: HTMLDivElement;
  private stuntBadgeEl!: HTMLDivElement;
  private turfWarWrap!: HTMLDivElement;
  private turfWarTitleEl!: HTMLDivElement;
  private turfWarMetaEl!: HTMLDivElement;
  private turfWarPerkEl!: HTMLDivElement;
  private turfWarFillEl!: HTMLDivElement;
  private territoryEmpireEl!: HTMLDivElement;
  private skyBadgeEl!: HTMLDivElement;
  private heistWrap!: HTMLDivElement;
  private heistTitleEl!: HTMLDivElement;
  private heistObjEl!: HTMLDivElement;
  private heistMetaEl!: HTMLDivElement;
  private heistBarFill!: HTMLDivElement;
  private heistHeatWrap!: HTMLDivElement;
  private heistHeatFill!: HTMLDivElement;
  private heistDialWrap!: HTMLDivElement;
  private heistDialTarget!: HTMLDivElement;
  private heistDialCursor!: HTMLDivElement;
  private garageBtn!: HTMLButtonElement;
  private garageDrawer!: HTMLDivElement;
  private garageBodyEl!: HTMLDivElement;
  private garageDrawerOpen = false;
  private garageTab: 'paint' | 'body' | 'neon' | 'perf' | 'saved' | 'transit' = 'paint';
  private garageRenderedHash = '';
  private propsBtn!: HTMLButtonElement;
  private propsDrawer!: HTMLDivElement;
  private propsBodyEl!: HTMLDivElement;
  private propsDrawerOpen = false;
  private propsFilter: 'all' | 'safehouse' | 'garage' | 'business' = 'all';
  private propsRenderedHash = '';
  private mpBtn!: HTMLButtonElement;
  private mpDrawer!: HTMLDivElement;
  private mpBodyEl!: HTMLDivElement;
  private mpDrawerOpen = false;
  private mpTab: 'cruise' | 'gangs' | 'turf' | 'race' | 'heist' = 'cruise';
  private mpSelectedRole: MpCrewRole = 'KIEROWCA';
  private mpSelectedGangColor: string = MP_GANG_COLORS[0].css;
  private mpRenderedHash = '';
  private mpRacePill!: HTMLDivElement;
  private mpRacePillTitle!: HTMLDivElement;
  private mpRacePillSub!: HTMLDivElement;
  private mpRacePillFill!: HTMLDivElement;
  private mpHeistPill!: HTMLDivElement;
  private mpHeistPillTitle!: HTMLDivElement;
  private mpHeistPillSub!: HTMLDivElement;
  private mpHeistPillCrew!: HTMLDivElement;
  private mpHeistPillFill!: HTMLDivElement;
  private mpTurfPill!: HTMLDivElement;
  private mpTurfPillTitle!: HTMLDivElement;
  private mpTurfPillSub!: HTMLDivElement;
  private mpTurfPillMeta!: HTMLDivElement;
  private mpTurfPillFill!: HTMLDivElement;
  private mpRosterWrap!: HTMLDivElement;
  private mpRosterDotEl!: HTMLSpanElement;
  private mpRosterCountEl!: HTMLSpanElement;
  private mpRosterRoomEl!: HTMLSpanElement;
  private mpRosterToggleBtn!: HTMLButtonElement;
  private mpRosterBodyEl!: HTMLDivElement;
  private mpRosterCollapsed = false;
  private mpRosterHash = '';
  private mpTickerWrap!: HTMLDivElement;
  private mpTickerBadgeEl!: HTMLSpanElement;
  private mpTickerTextEl!: HTMLDivElement;
  private mpTickerCounterEl!: HTMLSpanElement;
  private mpTickerActionBtn!: HTMLButtonElement;
  private mpTickerIndex = 0;
  private mpTickerLastSwitchMs = 0;
  private mpTickerHash = '';
  private mpTickerCurrentAction: {
    kind:
      | 'openGangs'
      | 'openTurf'
      | 'gpsTurf'
      | 'joinGang'
      | 'gangRally'
      | 'joinHeist'
      | 'openHeist'
      | 'joinRace'
      | 'openRace'
      | 'copyInvite';
    val?: string;
    x?: number;
    z?: number;
  } = { kind: 'openGangs' };
  private buildingFootprints: Array<{ x: number; z: number; w: number; d: number }>;
  private buildingGrid = new Map<number, Array<{ x: number; z: number; w: number; d: number }>>();
  private lastBanner = '';
  private gameplayLayer!: HTMLDivElement;
  private cinemaTop!: HTMLDivElement;
  private cinemaBot!: HTMLDivElement;
  private cinemaTag!: HTMLDivElement;
  private actionReplayBtn!: HTMLButtonElement;
  private charBtn!: HTMLButtonElement;
  private charOverlay!: HTMLDivElement;
  private charHeroTitle!: HTMLDivElement;
  private charHeroSub!: HTMLDivElement;
  private charPanelBody!: HTMLDivElement;
  private currentCharCfg: CharacterCustomization;
  private charChangeCb: (cfg: CharacterCustomization) => void;
  private spawnCityCb: () => void;
  private menuBtn!: HTMLButtonElement;
  private menuPopover!: HTMLDivElement;
  private menuOpen = false;
  private onDocClickCloseMenu!: (e: MouseEvent) => void;
  private tireRowEl!: HTMLDivElement;
  private tireChips: HTMLSpanElement[] = [];
  private eventBadgeEl!: HTMLDivElement;

  constructor(
    buildingFootprints: Array<{ x: number; z: number; w: number; d: number }>,
    callbacks: HudCallbacks,
    initialCharacter: CharacterCustomization,
  ) {
    this.currentCharCfg = cloneCharacterConfig(initialCharacter);
    this.charChangeCb = callbacks.onCharacterChange;
    this.spawnCityCb = callbacks.onSpawnIntoCity;
    this.buildingFootprints = buildingFootprints;
    for (let i = 0; i < buildingFootprints.length; i++) {
      const b = buildingFootprints[i];
      const gx = Math.floor(b.x / BUILDING_GRID_CELL);
      const gz = Math.floor(b.z / BUILDING_GRID_CELL);
      const key = (gx + 512) * 1024 + (gz + 512);
      let cell = this.buildingGrid.get(key);
      if (!cell) {
        cell = [];
        this.buildingGrid.set(key, cell);
      }
      cell.push(b);
    }
    this.wheelSelectCb = callbacks.onSelectWeapon;
    this.wheelHoverCb = callbacks.onWeaponWheelHover;
    this.wheelOpenCb = callbacks.onWeaponWheelOpen;
    this.wheelPreviewCb = callbacks.onWeaponPreviewSound;
    this.radioSelectCb = callbacks.onRadioSelectStation;
    this.radioSelectTrackCb = callbacks.onRadioSelectTrack;
    this.radioTriggerDjCb = callbacks.onRadioTriggerDj;
    this.radioAddCustomCb = callbacks.onRadioAddCustomTrack;
    this.radioUpdateCustomCb = callbacks.onRadioUpdateCustomTrack;
    this.radioDeleteCustomCb = callbacks.onRadioDeleteCustomTrack;
    this.radioGetCustomCb = callbacks.onRadioGetCustomTrack;
    this.radioImportAudioCb = callbacks.onRadioImportAudioFile;
    this.radioSetMixCb = callbacks.onRadioSetMix;
    this.root = document.createElement('div');
    this.root.id = 'gta-hud';
    this.root.style.cssText = `
      position: fixed;
      inset: 0;
      pointer-events: none;
      font-family: 'Google Sans', 'Segoe UI', Roboto, Arial, sans-serif;
      color: #fff;
      z-index: 50;
      user-select: none;
      overflow: hidden;
    `;

    // TOP-LEFT: Compact title & quick utility buttons
    const topLeft = document.createElement('div');
    topLeft.style.cssText = `
      position: absolute;
      top: 12px;
      left: 14px;
      display: flex;
      flex-wrap: wrap;
      max-width: calc(100vw - 245px);
      align-items: center;
      gap: 6px;
      pointer-events: auto;
    `;
    const brand = document.createElement('div');
    brand.textContent = 'GRAND THEFT XR';
    brand.style.cssText = `
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #fff;
      background: rgba(14, 18, 26, 0.86);
      border: 1px solid rgba(255,255,255,0.2);
      padding: 6px 12px;
      border-radius: 6px;
    `;
    this.camBtn = this.makeMiniBtn('KAMERA [C]', callbacks.onCycleCamera);
    this.cinemaBtn = this.makeMiniBtn('KINO [F6]', () => callbacks.onToggleCinematic?.());
    this.cinemaBtn.title = 'Dynamiczna kamera filmowa • [F8] zmień ujęcie';
    this.cinemaBtn.style.borderColor = 'rgba(255, 210, 63, 0.58)';
    this.cinemaBtn.style.color = '#ffd23f';
    this.fpBtn = this.makeMiniBtn('1P / 3P', () => callbacks.onToggleFirstPerson?.());
    this.fpBtn.style.borderColor = 'rgba(38, 230, 255, 0.55)';
    this.fpBtn.style.color = '#6de8ff';
    this.muteBtn = this.makeMiniBtn('DŹWIĘK', callbacks.onToggleMute);
    this.timeBtn = this.makeMiniBtn('17:30 [U]', callbacks.onCycleTime);
    this.weatherBtn = this.makeMiniBtn('POGODNIE [V]', callbacks.onCycleWeather);
    this.perfBtn = this.makeMiniBtn('WYDAJNOŚĆ: BAL', () => callbacks.onCyclePerfMode?.());
    this.perfBtn.title = 'Tryb wydajności: ECO / BAL / HIGH';
    this.perfBtn.style.borderColor = 'rgba(56, 189, 248, 0.65)';
    this.perfBtn.style.color = '#7dd3fc';
    this.contractsBtn = this.makeMiniBtn('MISJE [J]', () => this.toggleContractDrawer());
    this.contractsBtn.style.borderColor = 'rgba(255, 202, 58, 0.55)';
    this.contractsBtn.style.color = '#ffd23f';
    this.aiQuickBtn = this.makeMiniBtn('⚡ MISJA AI [⇧J]', () => callbacks.onQuickLaunchGeminiMission?.());
    this.aiQuickBtn.title = 'Wygeneruj i uruchom dynamiczną misję Gemini AI (Shift+J)';
    this.aiQuickBtn.style.borderColor = 'rgba(192, 132, 252, 0.72)';
    this.aiQuickBtn.style.color = '#e9d5ff';
    this.aiQuickBtn.style.background = 'rgba(56, 24, 92, 0.88)';
    this.phoneBtn = this.makeMiniBtn('TELEFON [F3]', () => this.togglePhoneDrawer());
    this.phoneBtn.style.borderColor = 'rgba(34, 211, 238, 0.72)';
    this.phoneBtn.style.color = '#67e8f9';
    this.garageBtn = this.makeMiniBtn('GARAŻ [L]', () => this.toggleGarageDrawer());
    this.garageBtn.style.borderColor = 'rgba(255, 140, 26, 0.6)';
    this.garageBtn.style.color = '#ffad42';
    const fleetBtn = this.makeMiniBtn('KOMUNIKACJA', () => {
      this.setMenuOpen(false);
      this.openGarageTab('transit');
    });
    fleetBtn.style.borderColor = 'rgba(38, 230, 255, 0.62)';
    fleetBtn.style.color = '#5ee6ff';
    this.propsBtn = this.makeMiniBtn('NIERUCHOMOŚCI [P]', () => {
      this.setMenuOpen(false);
      this.togglePropertiesDrawer();
    });
    this.propsBtn.style.borderColor = 'rgba(94, 230, 138, 0.55)';
    this.propsBtn.style.color = '#5ee68a';
    this.charBtn = this.makeMiniBtn('POSTAĆ [K]', () => {
      this.setMenuOpen(false);
      callbacks.onOpenCharacterMenu();
    });
    this.charBtn.style.borderColor = 'rgba(56, 200, 255, 0.55)';
    this.charBtn.style.color = '#67d6ff';
    this.radioBtn = this.makeMiniBtn('RADIO [Y]', () => this.toggleRadioWheel());
    this.radioBtn.style.borderColor = 'rgba(255, 94, 196, 0.62)';
    this.radioBtn.style.color = '#ff8ed4';
    const replayBtn = this.makeMiniBtn('POWTÓRKA [I]', () => {
      this.setMenuOpen(false);
      callbacks.onOpenReplay?.();
    });
    replayBtn.style.borderColor = 'rgba(255, 72, 118, 0.66)';
    replayBtn.style.color = '#ff8ca8';
    const droneBtn = this.makeMiniBtn('DRON [F2]', () => {
      this.setMenuOpen(false);
      callbacks.onToggleDrone?.();
    });
    droneBtn.style.borderColor = 'rgba(56, 210, 255, 0.66)';
    droneBtn.style.color = '#7ae4ff';
    this.mpBtn = this.makeMiniBtn('ONLINE (1) [F4]', () => {
      this.setMenuOpen(false);
      this.toggleMultiplayerDrawer();
    });
    this.mpBtn.style.borderColor = 'rgba(94, 230, 138, 0.68)';
    this.mpBtn.style.color = '#5ee68a';

    this.menuBtn = this.makeMiniBtn('MENU ▾', () => this.setMenuOpen(!this.menuOpen));
    this.menuBtn.style.borderColor = 'rgba(148, 163, 184, 0.55)';
    this.menuBtn.style.color = '#e2e8f0';
    this.menuBtn.title = 'Świat, kamera, online, nieruchomości i narzędzia AI';

    this.menuPopover = document.createElement('div');
    this.menuPopover.style.cssText = `
      display: none;
      position: absolute;
      top: 48px;
      left: 14px;
      width: 286px;
      background: rgba(11, 15, 24, 0.96);
      border: 1px solid rgba(148, 163, 184, 0.34);
      border-radius: 10px;
      padding: 10px;
      pointer-events: auto;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.72);
      z-index: 68;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    `;
    const menuItems = [
      this.mpBtn,
      this.fpBtn,
      this.cinemaBtn,
      replayBtn,
      droneBtn,
      this.muteBtn,
      this.perfBtn,
      this.timeBtn,
      this.weatherBtn,
      this.propsBtn,
      this.charBtn,
      fleetBtn,
      this.aiQuickBtn,
    ];
    for (const mb of menuItems) {
      mb.style.width = '100%';
      mb.style.textAlign = 'left';
    }
    this.aiQuickBtn.style.gridColumn = 'span 2';
    this.aiQuickBtn.style.textAlign = 'center';
    this.menuPopover.append(...menuItems);

    this.onDocClickCloseMenu = (e: MouseEvent) => {
      if (!this.menuOpen) return;
      const t = e.target as Node | null;
      if (t && (this.menuPopover.contains(t) || this.menuBtn.contains(t))) return;
      this.setMenuOpen(false);
    };
    document.addEventListener('click', this.onDocClickCloseMenu);

    topLeft.append(brand, this.contractsBtn, this.phoneBtn, this.garageBtn, this.radioBtn, this.camBtn, this.menuBtn);
    this.root.appendChild(topLeft);
    this.root.appendChild(this.menuPopover);

    this.markPhoneReadCb = callbacks.onMarkPhoneRead;
    this.phoneDialSoundCb = callbacks.onPhoneDialSound;

    // Online Multiplayer Drawer (Cruise / Synced Races / Crew Heists + Chat)
    this.mpDrawer = document.createElement('div');
    this.mpDrawer.style.cssText = `
      display: none;
      position: absolute;
      top: 52px;
      left: 278px;
      width: 368px;
      max-width: calc(100vw - 300px);
      max-height: 78vh;
      overflow-y: auto;
      background: rgba(10, 15, 25, 0.96);
      border: 1px solid rgba(38, 230, 255, 0.55);
      border-radius: 10px;
      padding: 10px;
      pointer-events: auto;
      box-shadow: 0 14px 36px rgba(0,0,0,0.75);
      z-index: 66;
    `;
    const mpHead = document.createElement('div');
    mpHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;';
    const mpTitle = document.createElement('div');
    mpTitle.textContent = 'LOS SANTOS ONLINE — MULTIPLAYER [F4]';
    mpTitle.style.cssText = 'font-size:11px;font-weight:900;letter-spacing:0.08em;color:#26e6ff;';
    const mpClose = this.makeMiniBtn('✕', () => this.toggleMultiplayerDrawer());
    mpClose.style.padding = '2px 7px';
    mpHead.append(mpTitle, mpClose);
    this.mpBodyEl = document.createElement('div');
    this.mpBodyEl.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
    this.mpDrawer.append(mpHead, this.mpBodyEl);
    this.root.appendChild(this.mpDrawer);

    this.mpBodyEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const btn = target.closest('button[data-mpact]') as HTMLButtonElement | null;
      if (!btn) return;
      const act = btn.getAttribute('data-mpact');
      const val = btn.getAttribute('data-mpval') ?? '';
      if (act === 'tab') {
        this.mpTab = val as GameHud['mpTab'];
        this.mpRenderedHash = '';
        if (this.lastSnapshot) this.renderMultiplayerDrawer(this.lastSnapshot);
      } else if (act === 'applyProfile') {
        const nameEl = this.mpBodyEl.querySelector('#mp-name-in') as HTMLInputElement | null;
        const roomEl = this.mpBodyEl.querySelector('#mp-room-in') as HTMLInputElement | null;
        callbacks.onMpUpdateProfile?.(nameEl?.value ?? 'PLAYER', roomEl?.value ?? MP_GLOBAL_ROOM_ID);
      } else if (act === 'joinGlobal') {
        callbacks.onMpJoinGlobal?.();
      } else if (act === 'gangColor') {
        if (val) {
          this.mpSelectedGangColor = val;
          this.mpRenderedHash = '';
          if (this.lastSnapshot) this.renderMultiplayerDrawer(this.lastSnapshot);
        }
      } else if (act === 'gangCreate') {
        const gNameEl = this.mpBodyEl.querySelector('#mp-gang-name') as HTMLInputElement | null;
        const gTagEl = this.mpBodyEl.querySelector('#mp-gang-tag') as HTMLInputElement | null;
        const gName = (gNameEl?.value ?? '').trim();
        const gTag = (gTagEl?.value ?? '').trim();
        if (gName) {
          callbacks.onMpGangCreate?.(gName, gTag || gName.slice(0, 4).toUpperCase(), this.mpSelectedGangColor);
        }
      } else if (act === 'gangJoin') {
        if (val) callbacks.onMpGangJoin?.(val);
      } else if (act === 'gangLeave') {
        callbacks.onMpGangLeave?.();
      } else if (act === 'gangRally') {
        callbacks.onMpGangRally?.();
      } else if (act === 'sendGangChat') {
        const gChatEl = this.mpBodyEl.querySelector('#mp-gchat-in') as HTMLInputElement | null;
        if (gChatEl && gChatEl.value.trim()) {
          callbacks.onMpGangChat?.(gChatEl.value);
          gChatEl.value = '';
        }
      } else if (act === 'copyInvite') {
        callbacks.onMpCopyInvite?.();
      } else if (act === 'shareWp') {
        callbacks.onMpShareWaypoint?.();
      } else if (act === 'gps') {
        const [gx, gz] = val.split(',').map(Number);
        if (Number.isFinite(gx) && Number.isFinite(gz)) {
          callbacks.onSetWaypoint({ x: gx, z: gz });
        }
      } else if (act === 'sendChat') {
        const chatEl = this.mpBodyEl.querySelector('#mp-chat-in') as HTMLInputElement | null;
        if (chatEl && chatEl.value.trim()) {
          callbacks.onMpSendChat?.(chatEl.value);
          chatEl.value = '';
        }
      } else if (act === 'raceCreate') {
        callbacks.onMpRaceCreate?.(val);
      } else if (act === 'raceJoin') {
        callbacks.onMpRaceJoin?.();
      } else if (act === 'raceLeave') {
        callbacks.onMpRaceLeave?.();
      } else if (act === 'raceStart') {
        callbacks.onMpRaceStart?.();
      } else if (act === 'role') {
        this.mpSelectedRole = val as MpCrewRole;
        this.mpRenderedHash = '';
        if (this.lastSnapshot) this.renderMultiplayerDrawer(this.lastSnapshot);
      } else if (act === 'heistCreate') {
        callbacks.onMpHeistCreate?.(val, this.mpSelectedRole);
      } else if (act === 'heistJoin') {
        callbacks.onMpHeistJoin?.(this.mpSelectedRole);
      } else if (act === 'heistLeave') {
        callbacks.onMpHeistLeave?.();
      } else if (act === 'heistReady') {
        callbacks.onMpHeistReady?.(this.mpSelectedRole);
      } else if (act === 'heistStart') {
        callbacks.onMpHeistStart?.();
      } else if (act === 'heistPopFlare') {
        callbacks.onMpHeistPopFlare?.();
      } else if (act === 'heistRelocate') {
        callbacks.onMpHeistRelocateLz?.();
      }
    });

    this.mpBodyEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const tgt = e.target as HTMLElement | null;
        if (tgt && tgt.id === 'mp-chat-in') {
          const inp = tgt as HTMLInputElement;
          if (inp.value.trim()) {
            callbacks.onMpSendChat?.(inp.value);
            inp.value = '';
          }
          e.preventDefault();
        } else if (tgt && tgt.id === 'mp-gchat-in') {
          const inp = tgt as HTMLInputElement;
          if (inp.value.trim()) {
            callbacks.onMpGangChat?.(inp.value);
            inp.value = '';
          }
          e.preventDefault();
        } else if (tgt && (tgt.id === 'mp-gang-name' || tgt.id === 'mp-gang-tag')) {
          const gNameEl = this.mpBodyEl.querySelector('#mp-gang-name') as HTMLInputElement | null;
          const gTagEl = this.mpBodyEl.querySelector('#mp-gang-tag') as HTMLInputElement | null;
          const gName = (gNameEl?.value ?? '').trim();
          const gTag = (gTagEl?.value ?? '').trim();
          if (gName) {
            callbacks.onMpGangCreate?.(gName, gTag || gName.slice(0, 4).toUpperCase(), this.mpSelectedGangColor);
          }
          e.preventDefault();
        } else if (tgt && (tgt.id === 'mp-name-in' || tgt.id === 'mp-room-in')) {
          const nameEl = this.mpBodyEl.querySelector('#mp-name-in') as HTMLInputElement | null;
          const roomEl = this.mpBodyEl.querySelector('#mp-room-in') as HTMLInputElement | null;
          callbacks.onMpUpdateProfile?.(nameEl?.value ?? 'PLAYER', roomEl?.value ?? MP_GLOBAL_ROOM_ID);
          e.preventDefault();
        }
      }
    });

    // LS Customs Garage & Customization Drawer (opened via GARAŻ [L])
    this.garageDrawer = document.createElement('div');
    this.garageDrawer.style.cssText = `
      display: none;
      position: absolute;
      top: 52px;
      left: 304px;
      width: 348px;
      max-width: calc(100vw - 320px);
      max-height: 78vh;
      overflow-y: auto;
      background: rgba(11, 15, 23, 0.96);
      border: 1px solid rgba(255, 168, 38, 0.48);
      border-radius: 10px;
      padding: 10px;
      pointer-events: auto;
      box-shadow: 0 14px 36px rgba(0,0,0,0.72);
      z-index: 65;
    `;
    const gHead = document.createElement('div');
    gHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;';
    const gTitle = document.createElement('div');
    gTitle.textContent = 'LS CUSTOMS — GARAŻ TUNINGOWY';
    gTitle.style.cssText = 'font-size:11px;font-weight:900;letter-spacing:0.08em;color:#ffad42;';
    const gClose = this.makeMiniBtn('✕', () => this.toggleGarageDrawer());
    gClose.style.padding = '2px 7px';
    gHead.append(gTitle, gClose);
    this.garageBodyEl = document.createElement('div');
    this.garageBodyEl.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
    this.garageDrawer.append(gHead, this.garageBodyEl);
    this.root.appendChild(this.garageDrawer);
    this.garageBodyEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const btn = target.closest('button[data-gact]') as HTMLButtonElement | null;
      if (!btn) return;
      const act = btn.getAttribute('data-gact');
      const val = btn.getAttribute('data-gval') ?? '';
      if (act === 'tab') {
        this.garageTab = val as GameHud['garageTab'];
        this.garageRenderedHash = '';
        if (this.lastSnapshot) this.renderGarageDrawer(this.lastSnapshot);
      } else if (act === 'save') callbacks.onGarageSaveCar();
      else if (act === 'paint') callbacks.onGaragePaint(Number(val));
      else if (act === 'pfinish') callbacks.onGaragePaintFinish(val as CarPaintFinish);
      else if (act === 'dualtone') {
        const [b, p] = val.split(',').map(Number);
        if (Number.isFinite(b) && Number.isFinite(p)) callbacks.onGarageDualTone(b, p);
      } else if (act === 'custompaint') {
        const baseEl = this.garageBodyEl.querySelector<HTMLInputElement>('input[data-gpick="base"]');
        const pearlEl = this.garageBodyEl.querySelector<HTMLInputElement>('input[data-gpick="pearl"]');
        const usePearlEl = this.garageBodyEl.querySelector<HTMLInputElement>('input[data-gpick="usepearl"]');
        const baseHex = parseInt((baseEl?.value ?? '#d91f26').replace('#', ''), 16);
        const pearlHex = usePearlEl?.checked && pearlEl ? parseInt(pearlEl.value.replace('#', ''), 16) : undefined;
        if (Number.isFinite(baseHex)) {
          if (callbacks.onGarageCustomPaint) callbacks.onGarageCustomPaint(baseHex, pearlHex);
          else callbacks.onGaragePaint(baseHex);
        }
      } else if (act === 'rim') callbacks.onGarageRimStyle(val as RimStyle);
      else if (act === 'rimcol') callbacks.onGarageRimColor(Number(val));
      else if (act === 'spoiler') callbacks.onGarageSpoiler(val as SpoilerStyle);
      else if (act === 'neon') callbacks.onGarageNeon(val === 'off' ? null : Number(val));
      else if (act === 'customneon') {
        const neonEl = this.garageBodyEl.querySelector<HTMLInputElement>('input[data-gpick="neon"]');
        const hex = parseInt((neonEl?.value ?? '#26e6ff').replace('#', ''), 16);
        if (Number.isFinite(hex)) callbacks.onGarageNeon(hex);
      } else if (act === 'neonmode') callbacks.onGarageNeonMode?.(val as NeonMode);
      else if (act === 'neonlayout') callbacks.onGarageNeonLayout?.(val as UnderglowKitLayout);
      else if (act === 'nitroflame') callbacks.onGarageNitroFlame(Number(val));
      else if (act === 'engine') callbacks.onGarageUpgradeEngine();
      else if (act === 'turbo') callbacks.onGarageUpgradeTurbo();
      else if (act === 'nitro') callbacks.onGarageUpgradeNitro?.();
      else if (act === 'dynorev') callbacks.onGarageDynoRev?.();
      else if (act === 'gpsgarage') callbacks.onGarageNavigateNearest?.();
      else if (act === 'repair') callbacks.onGarageRepair();
      else if (act === 'spawn') {
        callbacks.onGarageSpawnCar(val);
        this.garageDrawerOpen = false;
        this.garageDrawer.style.display = 'none';
      } else if (act === 'del') callbacks.onGarageDeleteCar(val);
      else if (act === 'transit') {
        const [kind, classId] = val.split(':') as ['tram' | 'metro' | 'bus', string];
        if (kind && classId) {
          callbacks.onSelectTransitClass(kind, classId);
          this.garageDrawerOpen = false;
          this.garageDrawer.style.display = 'none';
        }
      } else if (act === 'troute') {
        if (val) {
          callbacks.onSelectTransitRoute?.(val);
          this.garageDrawerOpen = false;
          this.garageDrawer.style.display = 'none';
        }
      }
    });

    // Properties & Safehouses Drawer (opened via NIERUCHOMOŚCI [P])
    this.propsDrawer = document.createElement('div');
    this.propsDrawer.style.cssText = `
      display: none;
      position: absolute;
      top: 52px;
      left: 278px;
      width: 356px;
      max-height: 78vh;
      overflow-y: auto;
      background: rgba(12, 16, 24, 0.96);
      border: 1px solid rgba(94, 230, 138, 0.45);
      border-radius: 10px;
      padding: 10px;
      pointer-events: auto;
      box-shadow: 0 14px 36px rgba(0,0,0,0.68);
      z-index: 66;
    `;
    const pHead = document.createElement('div');
    pHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;';
    const pTitle = document.createElement('div');
    pTitle.textContent = 'IMPERIUM NIERUCHOMOŚCI';
    pTitle.style.cssText = 'font-size:11px;font-weight:800;letter-spacing:0.08em;color:#5ee68a;';
    const pClose = this.makeMiniBtn('✕', () => this.togglePropertiesDrawer());
    pClose.style.padding = '2px 7px';
    pHead.append(pTitle, pClose);
    this.propsBodyEl = document.createElement('div');
    this.propsBodyEl.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
    this.propsDrawer.append(pHead, this.propsBodyEl);
    this.root.appendChild(this.propsDrawer);
    this.propsBodyEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const tabBtn = target.closest('button[data-pcat]') as HTMLButtonElement | null;
      if (tabBtn) {
        const cat = tabBtn.getAttribute('data-pcat') as GameHud['propsFilter'] | null;
        if (cat) {
          this.propsFilter = cat;
          this.propsRenderedHash = '';
          if (this.lastSnapshot) this.update(this.lastSnapshot);
        }
        return;
      }
      const btn = target.closest('button[data-pact]') as HTMLButtonElement | null;
      if (!btn) return;
      const act = btn.getAttribute('data-pact');
      const val = btn.getAttribute('data-pval') ?? '';
      if (act === 'buy') callbacks.onBuyProperty(val);
      else if (act === 'upgrade') callbacks.onUpgradeProperty?.(val);
      else if (act === 'collect') callbacks.onCollectProperty(val);
      else if (act === 'collectAll') callbacks.onCollectAllIncome();
      else if (act === 'saveGame') callbacks.onSaveGame();
      else if (act === 'loadGame') callbacks.onLoadGame();
      else if (act === 'gps') {
        const [gx, gz] = val.split(',').map(Number);
        if (Number.isFinite(gx) && Number.isFinite(gz)) {
          callbacks.onSetWaypoint({ x: gx, z: gz });
        }
      } else if (act === 'saveCar') callbacks.onGarageSaveCar();
      else if (act === 'openGarage') {
        this.propsDrawerOpen = false;
        this.propsDrawer.style.display = 'none';
        this.garageDrawerOpen = true;
        this.garageDrawer.style.display = 'block';
        this.garageRenderedHash = '';
      }
    });

    // Contract & Story Missions Drawer (opened via KONTRAKTY / FABUŁA [J])
    this.contractDrawer = document.createElement('div');
    this.contractDrawer.style.cssText = `
      display: none;
      position: absolute;
      top: 52px;
      left: 278px;
      width: 328px;
      max-height: 76vh;
      overflow-y: auto;
      background: rgba(12, 16, 24, 0.96);
      border: 1px solid rgba(255, 159, 28, 0.48);
      border-radius: 10px;
      padding: 10px;
      pointer-events: auto;
      box-shadow: 0 12px 32px rgba(0,0,0,0.68);
      z-index: 60;
    `;
    const drHead = document.createElement('div');
    drHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;';
    const drTitle = document.createElement('div');
    drTitle.textContent = 'MISJE FABULARNE I KONTRAKTY';
    drTitle.style.cssText = 'font-size:11px;font-weight:800;letter-spacing:0.09em;color:#ff9f1c;';
    const drClose = this.makeMiniBtn('✕', () => this.toggleContractDrawer());
    drClose.style.padding = '2px 7px';
    drHead.append(drTitle, drClose);

    this.contractTabsEl = document.createElement('div');
    this.contractTabsEl.style.cssText = 'display:flex;gap:4px;margin-bottom:7px;flex-wrap:wrap;';
    const tabDefs: Array<{ id: GameHud['contractFilter']; label: string }> = [
      { id: 'all', label: 'WSZYSTKIE' },
      { id: 'story', label: 'FABUŁA' },
      { id: 'heist', label: 'NAPADY' },
      { id: 'assassination', label: 'ZLECENIA' },
      { id: 'delivery', label: 'DOSTAWY' },
      { id: 'race', label: 'WYŚCIGI' },
      { id: 'getaway', label: 'UCIECZKI' },
      { id: 'side', label: 'POBOCZNE' },
      { id: 'ai', label: 'AI GEMINI' },
    ];
    for (const td of tabDefs) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.dataset.ctab = td.id;
      tb.textContent = td.label;
      tb.style.cssText = `
        flex: 1 1 auto;
        padding: 4px 6px;
        border-radius: 5px;
        border: 1px solid rgba(255,255,255,0.16);
        background: ${td.id === this.contractFilter ? '#ff9f1c' : 'rgba(26, 33, 48, 0.9)'};
        color: ${td.id === this.contractFilter ? '#0b111a' : '#c6d1e3'};
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.06em;
        cursor: pointer;
      `;
      this.contractTabsEl.appendChild(tb);
    }
    this.contractTabsEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-ctab]') as HTMLButtonElement | null;
      if (!btn) return;
      const tab = btn.dataset.ctab as GameHud['contractFilter'];
      if (!tab) return;
      this.contractFilter = tab;
      this.contractRenderedHash = '';
      for (const child of Array.from(this.contractTabsEl.children) as HTMLButtonElement[]) {
        const active = child.dataset.ctab === tab;
        child.style.background = active ? '#ff9f1c' : 'rgba(26, 33, 48, 0.9)';
        child.style.color = active ? '#0b111a' : '#c6d1e3';
        child.style.borderColor = active ? '#ff9f1c' : 'rgba(255,255,255,0.16)';
      }
      if (this.lastSnapshot) this.renderContractsDrawer(this.lastSnapshot);
    });

    // Dynamic Gemini Mission Generator Panel
    const aiBox = document.createElement('div');
    aiBox.style.cssText = `
      margin-bottom: 8px;
      padding: 8px;
      border-radius: 7px;
      background: linear-gradient(155deg, rgba(28, 22, 52, 0.94), rgba(16, 24, 38, 0.95));
      border: 1px solid rgba(168, 85, 247, 0.5);
      display: flex;
      flex-direction: column;
      gap: 6px;
    `;
    const aiHead = document.createElement('div');
    aiHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
    aiHead.innerHTML = `
      <span style="font-size:10px;font-weight:900;color:#d8b4fe;letter-spacing:0.06em;">⚡ GENERATOR MISJI AI (GEMINI)</span>
      <span style="font-size:8px;font-weight:800;color:#22d3ee;background:rgba(34,211,238,0.12);border:1px solid rgba(34,211,238,0.35);padding:1px 5px;border-radius:4px;">NA ŻYWO</span>
    `;

    const aiKindRow = document.createElement('div');
    aiKindRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:3px;';
    const aiKindDefs: Array<{ id: GameHud['aiGenKind']; label: string }> = [
      { id: 'any', label: 'LOSOWA' },
      { id: 'heist', label: 'NAPAD' },
      { id: 'assassination', label: 'ZLECENIE' },
      { id: 'delivery', label: 'DOSTAWA' },
      { id: 'race', label: 'WYŚCIG' },
      { id: 'getaway', label: 'UCIECZKA' },
    ];
    for (const kd of aiKindDefs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.aikind = kd.id;
      b.textContent = kd.label;
      b.style.cssText = `
        padding: 4px 3px;
        border-radius: 4px;
        border: 1px solid ${kd.id === this.aiGenKind ? '#c084fc' : 'rgba(255,255,255,0.14)'};
        background: ${kd.id === this.aiGenKind ? '#9333ea' : 'rgba(22, 27, 42, 0.9)'};
        color: ${kd.id === this.aiGenKind ? '#ffffff' : '#cbd5e1'};
        font-size: 8px;
        font-weight: 800;
        cursor: pointer;
      `;
      aiKindRow.appendChild(b);
    }
    aiKindRow.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-aikind]') as HTMLButtonElement | null;
      if (!btn) return;
      this.aiGenKind = btn.dataset.aikind as GameHud['aiGenKind'];
      for (const ch of Array.from(aiKindRow.children) as HTMLButtonElement[]) {
        const active = ch.dataset.aikind === this.aiGenKind;
        ch.style.background = active ? '#9333ea' : 'rgba(22, 27, 42, 0.9)';
        ch.style.borderColor = active ? '#c084fc' : 'rgba(255,255,255,0.14)';
        ch.style.color = active ? '#ffffff' : '#cbd5e1';
      }
    });

    const aiDiffRow = document.createElement('div');
    aiDiffRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:3px;';
    const aiDiffDefs: Array<{ id: GameHud['aiGenDiff']; label: string; col: string }> = [
      { id: 'street', label: 'ULICZNA ($)', col: '#5ee68a' },
      { id: 'pro', label: 'PRO ($$)', col: '#38bdf8' },
      { id: 'legendary', label: 'LEGENDA ($$$)', col: '#f472b6' },
    ];
    for (const dd of aiDiffDefs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.aidiff = dd.id;
      b.textContent = dd.label;
      b.style.cssText = `
        padding: 4px 3px;
        border-radius: 4px;
        border: 1px solid ${dd.id === this.aiGenDiff ? dd.col : 'rgba(255,255,255,0.14)'};
        background: ${dd.id === this.aiGenDiff ? 'rgba(56,189,248,0.2)' : 'rgba(22, 27, 42, 0.9)'};
        color: ${dd.id === this.aiGenDiff ? dd.col : '#cbd5e1'};
        font-size: 8px;
        font-weight: 800;
        cursor: pointer;
      `;
      aiDiffRow.appendChild(b);
    }
    aiDiffRow.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-aidiff]') as HTMLButtonElement | null;
      if (!btn) return;
      this.aiGenDiff = btn.dataset.aidiff as GameHud['aiGenDiff'];
      for (const ch of Array.from(aiDiffRow.children) as HTMLButtonElement[]) {
        const meta = aiDiffDefs.find((x) => x.id === ch.dataset.aidiff);
        const active = ch.dataset.aidiff === this.aiGenDiff;
        ch.style.borderColor = active && meta ? meta.col : 'rgba(255,255,255,0.14)';
        ch.style.color = active && meta ? meta.col : '#cbd5e1';
        ch.style.background = active ? 'rgba(147, 51, 234, 0.28)' : 'rgba(22, 27, 42, 0.9)';
      }
    });

    const aiDistRow = document.createElement('div');
    aiDistRow.style.cssText = 'display:flex;gap:3px;flex-wrap:wrap;';
    const aiDistDefs: Array<{ id: string; label: string }> = [
      { id: 'any', label: 'CAŁE MIASTO' },
      { id: 'downtown', label: 'CENTRUM' },
      { id: 'vinewood', label: 'VINEWOOD' },
      { id: 'coastal', label: 'OCEAN DR' },
      { id: 'industrial', label: 'PORT LS' },
      { id: 'cyber_strip', label: 'CYBER' },
      { id: 'chinatown', label: 'CHINATOWN' },
    ];
    for (const dDef of aiDistDefs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.aidist = dDef.id;
      b.textContent = dDef.label;
      const active = dDef.id === this.aiGenDistrict;
      b.style.cssText = `
        padding: 3px 5px;
        border-radius: 4px;
        border: 1px solid ${active ? '#22d3ee' : 'rgba(255,255,255,0.12)'};
        background: ${active ? 'rgba(34,211,238,0.2)' : 'rgba(18, 23, 36, 0.9)'};
        color: ${active ? '#67e8f9' : '#94a3b8'};
        font-size: 7.5px;
        font-weight: 800;
        cursor: pointer;
      `;
      aiDistRow.appendChild(b);
    }
    aiDistRow.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-aidist]') as HTMLButtonElement | null;
      if (!btn || !btn.dataset.aidist) return;
      this.aiGenDistrict = btn.dataset.aidist;
      for (const ch of Array.from(aiDistRow.children) as HTMLButtonElement[]) {
        const active = ch.dataset.aidist === this.aiGenDistrict;
        ch.style.borderColor = active ? '#22d3ee' : 'rgba(255,255,255,0.12)';
        ch.style.background = active ? 'rgba(34,211,238,0.2)' : 'rgba(18, 23, 36, 0.9)';
        ch.style.color = active ? '#67e8f9' : '#94a3b8';
      }
    });

    const aiPromptRow = document.createElement('div');
    aiPromptRow.style.cssText = 'display:flex;gap:4px;';
    this.aiGenInputEl = document.createElement('input');
    this.aiGenInputEl.type = 'text';
    this.aiGenInputEl.maxLength = 100;
    this.aiGenInputEl.placeholder = 'Temat misji (np. napad Vinewood, wyścig Ocean Dr, dostawa)...';
    this.aiGenInputEl.style.cssText = `
      flex: 1;
      min-width: 0;
      padding: 5px 7px;
      border-radius: 5px;
      border: 1px solid rgba(255,255,255,0.18);
      background: rgba(10, 14, 22, 0.92);
      color: #f8fafc;
      font-size: 9.5px;
      outline: none;
    `;
    this.aiGenBtn = document.createElement('button');
    this.aiGenBtn.type = 'button';
    this.aiGenBtn.textContent = 'DODAJ';
    this.aiGenBtn.title = 'Wygeneruj kontrakt Gemini i dodaj do tablicy';
    this.aiGenBtn.style.cssText = `
      padding: 5px 8px;
      border-radius: 5px;
      border: 1px solid rgba(192, 132, 252, 0.55);
      background: rgba(88, 28, 135, 0.72);
      color: #f3e8ff;
      font-size: 9px;
      font-weight: 900;
      letter-spacing: 0.04em;
      cursor: pointer;
      flex-shrink: 0;
    `;
    this.aiGenLaunchBtn = document.createElement('button');
    this.aiGenLaunchBtn.type = 'button';
    this.aiGenLaunchBtn.textContent = '⚡ START';
    this.aiGenLaunchBtn.title = 'Wygeneruj dynamiczną misję Gemini i uruchom od razu';
    this.aiGenLaunchBtn.style.cssText = `
      padding: 5px 9px;
      border-radius: 5px;
      border: none;
      background: linear-gradient(135deg, #a855f7, #ec4899);
      color: #ffffff;
      font-size: 9px;
      font-weight: 900;
      letter-spacing: 0.05em;
      cursor: pointer;
      flex-shrink: 0;
    `;
    aiPromptRow.append(this.aiGenInputEl, this.aiGenBtn, this.aiGenLaunchBtn);

    this.aiGenStatusEl = document.createElement('div');
    this.aiGenStatusEl.style.cssText = 'display:none;font-size:9.5px;line-height:1.35;border-radius:5px;padding:5px 7px;';

    let lastAiAutoStart = false;
    const triggerGenerate = async (autoStart = false) => {
      if (this.aiGenBusy || !callbacks.onGenerateGeminiMission) return;
      lastAiAutoStart = autoStart;
      this.aiGenBusy = true;
      this.aiGenBtn.disabled = true;
      this.aiGenLaunchBtn.disabled = true;
      this.aiGenBtn.style.opacity = '0.6';
      this.aiGenLaunchBtn.style.opacity = '0.6';
      this.aiGenBtn.textContent = '...';
      this.aiGenLaunchBtn.textContent = '...';
      this.aiGenStatusEl.style.display = 'block';
      this.aiGenStatusEl.style.background = 'rgba(168, 85, 247, 0.16)';
      this.aiGenStatusEl.style.border = '1px solid rgba(168, 85, 247, 0.45)';
      this.aiGenStatusEl.style.color = '#e9d5ff';
      this.aiGenStatusEl.textContent = autoStart
        ? 'Gemini AI generuje cele, punkty kontrolne i nagrody — uruchamianie...'
        : 'Gemini AI tworzy unikalne cele, trasę i nagrody...';
      try {
        const res = await callbacks.onGenerateGeminiMission({
          kind: this.aiGenKind,
          difficulty: this.aiGenDiff,
          themeHint: this.aiGenInputEl.value.trim(),
          targetDistrict: this.aiGenDistrict,
          autoStart,
        });
        const escHtml = (val: string) =>
          val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        if (!res.ok) {
          this.aiGenStatusEl.style.background = 'rgba(239, 68, 68, 0.16)';
          this.aiGenStatusEl.style.border = '1px solid rgba(239, 68, 68, 0.5)';
          this.aiGenStatusEl.style.color = '#fecaca';
          this.aiGenStatusEl.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span>${escHtml(res.error ?? 'Nie udało się wygenerować misji przez Gemini API.')}</span>
              <button type="button" data-airetry="1" style="padding:3px 6px;border-radius:4px;border:none;background:#ef4444;color:#fff;font-size:8.5px;font-weight:900;cursor:pointer;flex-shrink:0;">PONÓW</button>
            </div>`;
        } else {
          this.aiGenInputEl.value = '';
          this.contractFilter = 'ai';
          this.contractRenderedHash = '';
          for (const child of Array.from(this.contractTabsEl.children) as HTMLButtonElement[]) {
            const active = child.dataset.ctab === 'ai';
            child.style.background = active ? '#ff9f1c' : 'rgba(26, 33, 48, 0.9)';
            child.style.color = active ? '#0b111a' : '#c6d1e3';
            child.style.borderColor = active ? '#ff9f1c' : 'rgba(255,255,255,0.16)';
          }
          if (this.lastSnapshot) this.renderContractsDrawer(this.lastSnapshot);
          if (autoStart) {
            this.contractDrawerOpen = false;
            this.contractDrawer.style.display = 'none';
            this.aiGenStatusEl.style.display = 'none';
            return;
          }
          const kindLabels: Record<string, string> = {
            heist: 'NAPAD',
            race: 'WYŚCIG',
            delivery: 'DOSTAWA',
            assassination: 'ZLECENIE',
            getaway: 'UCIECZKA',
          };
          const kindLabel = kindLabels[res.kind ?? ''] ?? 'MISJA';
          const titleLabel = escHtml(res.title ?? 'Nowy kontrakt');
          const cpLabel =
            typeof res.checkpointCount === 'number' && res.checkpointCount > 0
              ? ` • <span style="color:#67e8f9;">${res.checkpointCount} PKT</span>`
              : '';
          const rewardLabel =
            typeof res.reward === 'number' && res.reward > 0
              ? ` — <strong style="color:#4ade80;">+$${res.reward.toLocaleString('en-US')}</strong>`
              : '';
          const multLabel =
            typeof res.bonusCashMultiplier === 'number' && res.bonusCashMultiplier > 1.01
              ? ` <span style="color:#fde047;">(${res.bonusCashMultiplier.toFixed(2)}x)</span>`
              : '';
          this.aiGenStatusEl.style.background = 'rgba(34, 197, 94, 0.15)';
          this.aiGenStatusEl.style.border = '1px solid rgba(34, 197, 94, 0.45)';
          this.aiGenStatusEl.style.color = '#bbf7d0';
          this.aiGenStatusEl.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span>✓ [${kindLabel}] ${titleLabel}${cpLabel}${rewardLabel}${multLabel}</span>
              ${res.contractId ? `<button type="button" data-aiaccept="${escHtml(res.contractId)}" style="padding:3px 7px;border-radius:4px;border:none;background:#22c55e;color:#052e16;font-size:8.5px;font-weight:900;cursor:pointer;flex-shrink:0;">START</button>` : ''}
            </div>`;
        }
      } finally {
        this.aiGenBusy = false;
        this.aiGenBtn.disabled = false;
        this.aiGenLaunchBtn.disabled = false;
        this.aiGenBtn.style.opacity = '1';
        this.aiGenLaunchBtn.style.opacity = '1';
        this.aiGenBtn.textContent = 'DODAJ';
        this.aiGenLaunchBtn.textContent = '⚡ START';
      }
    };
    this.aiGenBtn.addEventListener('click', () => {
      void triggerGenerate(false);
    });
    this.aiGenLaunchBtn.addEventListener('click', () => {
      void triggerGenerate(true);
    });
    this.aiGenInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void triggerGenerate(true);
      }
    });
    this.aiGenStatusEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('button[data-airetry]')) {
        void triggerGenerate(lastAiAutoStart);
      }
      const acc = target.closest('button[data-aiaccept]') as HTMLButtonElement | null;
      if (acc) {
        const cid = acc.getAttribute('data-aiaccept');
        if (cid) {
          callbacks.onAcceptContract(cid);
          this.contractDrawerOpen = false;
          this.contractDrawer.style.display = 'none';
        }
      }
    });

    aiBox.append(aiHead, aiKindRow, aiDiffRow, aiDistRow, aiPromptRow, this.aiGenStatusEl);

    this.contractProgressEl = document.createElement('div');
    this.contractProgressEl.style.cssText = `
      display: none;
      margin-bottom: 7px;
      padding: 6px 8px;
      border-radius: 6px;
      background: rgba(255, 159, 28, 0.12);
      border: 1px solid rgba(255, 159, 28, 0.34);
      font-size: 10px;
      font-weight: 800;
      color: #ffcf70;
      letter-spacing: 0.05em;
    `;

    this.contractListEl = document.createElement('div');
    this.contractListEl.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
    this.contractDrawer.append(drHead, this.contractTabsEl, aiBox, this.contractProgressEl, this.contractListEl);
    this.root.appendChild(this.contractDrawer);
    this.contractListEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const delBtn = target.closest('button[data-del-cid]') as HTMLButtonElement | null;
      if (delBtn) {
        const delId = delBtn.getAttribute('data-del-cid');
        if (delId) callbacks.onDeleteGeneratedMission?.(delId);
        return;
      }
      const btn = target.closest('button[data-cid]') as HTMLButtonElement | null;
      if (!btn) return;
      const cid = btn.getAttribute('data-cid');
      if (cid) {
        callbacks.onAcceptContract(cid);
        this.contractDrawerOpen = false;
        this.contractDrawer.style.display = 'none';
      }
    });

    // VICEPHONE // BURNER OS — Interactive Smartphone Drawer (opened via TELEFON [F3])
    this.phoneDrawer = document.createElement('div');
    this.phoneDrawer.style.cssText = `
      display: none;
      position: absolute;
      top: 52px;
      left: 278px;
      width: 344px;
      max-width: calc(100vw - 300px);
      max-height: 78vh;
      overflow-y: auto;
      background: linear-gradient(175deg, rgba(10, 14, 24, 0.98), rgba(14, 19, 32, 0.97));
      border: 2px solid rgba(34, 211, 238, 0.68);
      border-radius: 20px;
      padding: 10px 11px 12px;
      pointer-events: auto;
      box-shadow: 0 18px 46px rgba(0,0,0,0.85);
      z-index: 67;
    `;
    const phoneBezelTop = document.createElement('div');
    phoneBezelTop.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding-bottom:7px;margin-bottom:7px;border-bottom:1px solid rgba(34,211,238,0.22);';
    phoneBezelTop.innerHTML = `
      <span style="font-size:9px;font-weight:900;letter-spacing:0.08em;color:#22d3ee;">📱 VICEPHONE OS</span>
      <span style="width:46px;height:4px;border-radius:99px;background:rgba(148,163,184,0.38);"></span>
      <span style="font-size:8.5px;font-weight:800;color:#5ee68a;">5G • SZYFROWANE</span>
    `;
    const phoneClose = this.makeMiniBtn('✕', () => this.togglePhoneDrawer(false));
    phoneClose.style.padding = '2px 7px';
    phoneBezelTop.appendChild(phoneClose);

    this.phoneStatusEl = document.createElement('div');
    this.phoneStatusEl.style.cssText = 'display:none;font-size:9.5px;line-height:1.35;border-radius:8px;padding:6px 8px;margin-bottom:7px;';

    this.phoneBodyEl = document.createElement('div');
    this.phoneBodyEl.style.cssText = 'display:flex;flex-direction:column;gap:7px;';
    this.phoneDrawer.append(phoneBezelTop, this.phoneStatusEl, this.phoneBodyEl);
    this.root.appendChild(this.phoneDrawer);

    // Live Incoming Fixer Call / Urgent Heist Offer Toast (solid translucent surface, zero backdrop-filter)
    this.incomingCallCard = document.createElement('div');
    this.incomingCallCard.style.cssText = `
      position: fixed;
      top: 96px;
      right: 16px;
      width: min(306px, calc(100vw - 32px));
      background: rgba(11, 16, 28, 0.96);
      border: 1.5px solid rgba(34, 211, 238, 0.72);
      border-radius: 12px;
      padding: 10px 12px 9px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
      z-index: 44;
      display: none;
      pointer-events: auto;
      font-family: Inter, system-ui, sans-serif;
      color: #f8fafc;
    `;
    this.incomingCallBodyEl = document.createElement('div');
    const barTrack = document.createElement('div');
    barTrack.style.cssText = 'height:3px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;margin-top:8px;';
    this.incomingCallFillEl = document.createElement('div');
    this.incomingCallFillEl.style.cssText = 'height:100%;width:100%;background:linear-gradient(90deg,#22d3ee,#5ee68a);transition:width 0.12s linear;';
    barTrack.appendChild(this.incomingCallFillEl);
    this.incomingCallCard.append(this.incomingCallBodyEl, barTrack);
    this.incomingCallCard.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-callact]') as HTMLButtonElement | null;
      if (!btn) return;
      if (btn.dataset.callact === 'accept') {
        callbacks.onAnswerIncomingCall?.();
      } else if (btn.dataset.callact === 'decline') {
        callbacks.onDeclineIncomingCall?.();
      }
    });
    this.root.appendChild(this.incomingCallCard);

    let lastPhoneReqOpts: {
      channel: 'phone' | 'street';
      fixerId?: string;
      kind: 'any' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway';
      difficulty: 'street' | 'pro' | 'legendary';
      themeHint: string;
    } | null = null;

    const triggerPhoneRequest = async (opts: {
      channel: 'phone' | 'street';
      fixerId?: string;
      kind?: 'any' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway';
    }) => {
      if (this.phoneBusy || !callbacks.onGenerateGeminiMission) return;
      const reqOpts = {
        channel: opts.channel,
        fixerId: opts.fixerId,
        kind: opts.kind ?? 'any',
        difficulty: this.phoneDiff,
        themeHint: this.phoneHint.trim(),
      };
      lastPhoneReqOpts = reqOpts;
      this.phoneBusy = true;
      this.phoneDialSoundCb?.();
      this.phoneStatusEl.style.display = 'block';
      this.phoneStatusEl.style.background = 'rgba(34, 211, 238, 0.14)';
      this.phoneStatusEl.style.border = '1px solid rgba(34, 211, 238, 0.45)';
      this.phoneStatusEl.style.color = '#a5f3fc';
      this.phoneStatusEl.textContent =
        opts.channel === 'street'
          ? '📡 Skanowanie ulic Los Santos przez Gemini AI...'
          : `📞 Szyfrowane połączenie z ${opts.fixerId ? opts.fixerId.toUpperCase() : 'ZLECENIODAWCĄ'} (Gemini AI)...`;
      this.phoneRenderedHash = '';
      if (this.lastSnapshot) this.renderPhoneDrawer(this.lastSnapshot);
      try {
        const res = await callbacks.onGenerateGeminiMission(reqOpts);
        if (!res.ok) {
          this.phoneStatusEl.style.background = 'rgba(239, 68, 68, 0.16)';
          this.phoneStatusEl.style.border = '1px solid rgba(239, 68, 68, 0.52)';
          this.phoneStatusEl.style.color = '#fecaca';
          this.phoneStatusEl.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span>${res.error ?? 'Brak połączenia ze zleceniodawcą.'}</span>
              <button type="button" data-phretry="1" style="padding:3px 7px;border-radius:5px;border:none;background:#ef4444;color:#fff;font-size:8.5px;font-weight:900;cursor:pointer;flex-shrink:0;">PONÓW</button>
            </div>`;
        } else {
          this.phoneHint = '';
          this.phoneTab = opts.channel === 'street' ? 'street' : 'inbox';
          this.phoneStatusEl.style.background = 'rgba(34, 197, 94, 0.15)';
          this.phoneStatusEl.style.border = '1px solid rgba(34, 197, 94, 0.45)';
          this.phoneStatusEl.style.color = '#bbf7d0';
          this.phoneStatusEl.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span>✓ ${res.title ?? 'Nowy kontrakt gotowy!'}</span>
              ${res.contractId ? `<button type="button" data-phaccept="${res.contractId}" style="padding:3px 8px;border-radius:5px;border:none;background:#22c55e;color:#052e16;font-size:8.5px;font-weight:900;cursor:pointer;flex-shrink:0;">AKCEPTUJ</button>` : ''}
            </div>`;
        }
      } finally {
        this.phoneBusy = false;
        this.phoneRenderedHash = '';
        if (this.lastSnapshot) this.renderPhoneDrawer(this.lastSnapshot);
      }
    };

    this.phoneStatusEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('button[data-phretry]') && lastPhoneReqOpts) {
        void triggerPhoneRequest(lastPhoneReqOpts);
        return;
      }
      const acc = target.closest('button[data-phaccept]') as HTMLButtonElement | null;
      if (acc) {
        const cid = acc.getAttribute('data-phaccept');
        if (cid) {
          callbacks.onAcceptContract(cid);
          this.togglePhoneDrawer(false);
        }
      }
    });

    this.phoneBodyEl.addEventListener('input', (e) => {
      const inp = e.target as HTMLInputElement;
      if (inp && inp.id === 'phone-hint-in') {
        this.phoneHint = inp.value;
      }
    });

    this.phoneBodyEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const btn = target.closest('button[data-phact]') as HTMLButtonElement | null;
      if (!btn) return;
      const act = btn.getAttribute('data-phact');
      const val = btn.getAttribute('data-phval') ?? '';
      if (act === 'tab') {
        this.phoneTab = val as GameHud['phoneTab'];
        if (this.phoneTab === 'inbox') this.markPhoneReadCb?.();
        this.phoneRenderedHash = '';
        if (this.lastSnapshot) this.renderPhoneDrawer(this.lastSnapshot);
      } else if (act === 'diff') {
        this.phoneDiff = val as GameHud['phoneDiff'];
        this.phoneRenderedHash = '';
        if (this.lastSnapshot) this.renderPhoneDrawer(this.lastSnapshot);
      } else if (act === 'genPhone') {
        void triggerPhoneRequest({ channel: 'phone', kind: 'any' });
      } else if (act === 'genStreet') {
        void triggerPhoneRequest({ channel: 'street', kind: 'any' });
      } else if (act === 'callFixer') {
        void triggerPhoneRequest({ channel: 'phone', fixerId: val });
      } else if (act === 'accept') {
        if (val) {
          callbacks.onAcceptContract(val);
          this.togglePhoneDrawer(false);
        }
      } else if (act === 'gps') {
        const [gx, gz] = val.split(',').map(Number);
        if (Number.isFinite(gx) && Number.isFinite(gz)) {
          callbacks.onSetWaypoint({ x: gx, z: gz });
          this.togglePhoneDrawer(false);
        }
      } else if (act === 'delete') {
        if (val) {
          callbacks.onDeleteGeneratedMission?.(val);
          this.phoneRenderedHash = '';
        }
      }
    });

    // TOP-LEFT (below utility bar): In-Car Radio Station HUD Widget
    this.radioWrap = document.createElement('div');
    this.radioWrap.style.cssText = `
      position: absolute;
      top: 52px;
      left: 16px;
      width: 248px;
      background: rgba(8, 12, 22, 0.94);
      border: 1px solid rgba(255,255,255,0.16);
      border-radius: 10px;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      box-shadow: 0 10px 28px rgba(0,0,0,0.56);
      pointer-events: none;
      opacity: 0;
      transform: translateY(-6px);
      transition: opacity 0.22s ease, transform 0.22s ease;
    `;
    const radioTop = document.createElement('div');
    radioTop.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 6px;';
    const radioLeft = document.createElement('div');
    radioLeft.style.cssText = 'display: flex; align-items: center; gap: 6px; min-width: 0;';
    this.radioDot = document.createElement('div');
    this.radioDot.style.cssText = 'width: 8px; height: 8px; border-radius: 50%; background: #ff5ec4; flex-shrink: 0; box-shadow: 0 0 8px #ff5ec4;';
    this.radioStationEl = document.createElement('div');
    this.radioStationEl.style.cssText = 'font-size: 11px; font-weight: 800; letter-spacing: 0.08em; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;';
    this.radioStationEl.textContent = 'VICE FM 98.3';
    this.radioGenreEl = document.createElement('div');
    this.radioGenreEl.style.cssText = 'font-size: 9px; font-weight: 700; color: #9ab0c9; letter-spacing: 0.06em; flex-shrink: 0; font-variant-numeric: tabular-nums;';
    this.radioGenreEl.textContent = 'SYNTHWAVE';
    radioLeft.style.cursor = 'pointer';
    radioLeft.title = 'Otwórz radio Vice City [Y]';
    radioLeft.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleRadioWheel();
    });
    radioLeft.append(this.radioDot, this.radioStationEl);

    const radioTopRight = document.createElement('div');
    radioTopRight.style.cssText = 'display: flex; align-items: center; gap: 7px; flex-shrink: 0;';
    const sigWrap = document.createElement('div');
    sigWrap.title = 'Siła sygnału FM';
    sigWrap.style.cssText = 'display: flex; align-items: flex-end; gap: 1.5px; height: 10px;';
    for (let i = 0; i < 4; i++) {
      const sd = document.createElement('div');
      sd.style.cssText = `width: 2.5px; height: ${3 + i * 2}px; border-radius: 1px; background: #5ee68a;`;
      this.radioSignalDots.push(sd);
      sigWrap.appendChild(sd);
    }
    const eqWrap = document.createElement('div');
    eqWrap.title = 'Korektor na żywo';
    eqWrap.style.cssText = 'display: flex; align-items: flex-end; gap: 2px; height: 16px; flex-shrink: 0; padding: 1px 4px; border-radius: 4px; background: rgba(255,255,255,0.04);';
    for (let i = 0; i < 8; i++) {
      const bar = document.createElement('div');
      bar.style.cssText = 'width: 2.5px; height: 3px; border-radius: 1.5px; background: #ff5ec4; transition: height 0.055s linear;';
      this.radioEqBars.push(bar);
      eqWrap.appendChild(bar);
    }
    radioTopRight.append(sigWrap, eqWrap);
    radioTop.append(radioLeft, radioTopRight);

    const radioMid = document.createElement('div');
    radioMid.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px;';
    const trackInfo = document.createElement('div');
    trackInfo.style.cssText = 'min-width: 0; flex: 1;';
    this.radioTrackEl = document.createElement('div');
    this.radioTrackEl.style.cssText = 'font-size: 12px; font-weight: 700; color: #f1f5f9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;';
    this.radioTrackEl.textContent = 'Autostrada o Zachodzie';
    this.radioArtistEl = document.createElement('div');
    this.radioArtistEl.style.cssText = 'font-size: 10px; font-weight: 600; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;';
    this.radioArtistEl.textContent = 'Midnight Pulse';
    trackInfo.append(this.radioTrackEl, this.radioArtistEl);

    const rBtns = document.createElement('div');
    rBtns.style.cssText = 'display: flex; gap: 3px; flex-shrink: 0;';
    const makeRadioBtn = (txt: string, title: string, onClick: () => void) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.title = title;
      b.style.cssText = `
        width: 24px;
        height: 22px;
        border-radius: 5px;
        border: 1px solid rgba(255,255,255,0.2);
        background: rgba(30, 38, 52, 0.9);
        color: #e2e8f0;
        font-size: 10px;
        font-weight: 800;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
      `;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      return b;
    };
    const rPrev = makeRadioBtn('◀', 'Poprzednia stacja ([)', callbacks.onRadioPrev);
    const rNext = makeRadioBtn('▶', 'Następna stacja (Q / ])', callbacks.onRadioNext);
    const rPrevTr = makeRadioBtn('⏮', 'Poprzedni utwór (Shift+T)', callbacks.onRadioPrevTrack);
    const rSkip = makeRadioBtn('⏭', 'Następny utwór (T)', callbacks.onRadioNextTrack);
    const rDial = makeRadioBtn('📻', 'Wybór stacji radiowej [Y]', () => this.toggleRadioWheel());
    rBtns.append(rPrev, rNext, rPrevTr, rSkip, rDial);
    radioMid.append(trackInfo, rBtns);

    this.radioFreqEl = document.createElement('div');
    this.radioFreqEl.style.cssText = 'font-size: 9px; font-weight: 800; color: #ff5ec4; letter-spacing: 0.06em; flex-shrink: 0;';
    this.radioFreqEl.textContent = '98.3 FM';

    const radioFoot = document.createElement('div');
    radioFoot.style.cssText = 'display: flex; align-items: center; gap: 6px;';
    const [rpTrack, rpFill] = this.makeBar('#ff5ec4', '#1d2534', 3);
    this.radioProgressFill = rpFill;
    radioFoot.append(rpTrack, this.radioFreqEl, this.radioGenreEl);

    this.radioAcousticReadoutEl = document.createElement('div');
    this.radioAcousticReadoutEl.style.cssText = 'font-size: 8.5px; font-weight: 700; color: #94a3b8; letter-spacing: 0.04em; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;';
    this.radioAcousticReadoutEl.textContent = '114 BPM · BAS W KABINIE';

    this.radioDjTickerEl = document.createElement('div');
    this.radioDjTickerEl.style.cssText = `
      display: none;
      font-size: 9px;
      font-style: italic;
      color: #e2e8f0;
      background: rgba(255,255,255,0.06);
      border-left: 2px solid #ff5ec4;
      border-radius: 0 4px 4px 0;
      padding: 3px 6px;
      line-height: 1.25;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    `;

    const miniVolRow = document.createElement('div');
    miniVolRow.style.cssText = 'display:flex;align-items:center;gap:6px;padding-top:1px;';
    this.radioMiniMuteBtn = document.createElement('button');
    this.radioMiniMuteBtn.textContent = '🔊';
    this.radioMiniMuteBtn.title = 'Wycisz / włącz radio';
    this.radioMiniMuteBtn.style.cssText = `
      width: 20px;
      height: 18px;
      border-radius: 4px;
      border: 1px solid rgba(255,255,255,0.16);
      background: rgba(30, 38, 52, 0.82);
      color: #e2e8f0;
      font-size: 9px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      flex-shrink: 0;
    `;
    this.radioMiniMuteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onRadioToggleMute();
    });
    this.radioMiniVolSlider = document.createElement('input');
    this.radioMiniVolSlider.type = 'range';
    this.radioMiniVolSlider.min = '0';
    this.radioMiniVolSlider.max = '100';
    this.radioMiniVolSlider.value = '80';
    this.radioMiniVolSlider.title = 'Głośność radia';
    this.radioMiniVolSlider.style.cssText = 'flex:1;height:12px;accent-color:#ff5ec4;cursor:pointer;';
    this.radioMiniVolSlider.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = Number(this.radioMiniVolSlider.value);
      this.radioMiniVolValEl.textContent = `${val}%`;
      this.radioVolSlider.value = String(val);
      this.radioVolValEl.textContent = `${val}%`;
      this.radioMiniMuteBtn.textContent = val === 0 ? '🔇' : val < 45 ? '🔉' : '🔊';
      callbacks.onRadioSetVolume(val / 100);
    });
    this.radioMiniVolValEl = document.createElement('span');
    this.radioMiniVolValEl.textContent = '80%';
    this.radioMiniVolValEl.style.cssText = 'width:26px;text-align:right;font-size:8.5px;font-weight:800;color:#cbd5e1;font-variant-numeric:tabular-nums;flex-shrink:0;';
    this.radioSpatialPillBtn = document.createElement('button');
    this.radioSpatialPillBtn.textContent = '🎧 3D PIESZO';
    this.radioSpatialPillBtn.title = 'Przełącz tryb 3D (słuchawki pieszo / dźwięk z zaparkowanego auta)';
    this.radioSpatialPillBtn.style.cssText = `
      height: 19px;
      padding: 0 6px;
      border-radius: 5px;
      border: 1px solid rgba(94, 230, 138, 0.55);
      background: rgba(94, 230, 138, 0.16);
      color: #8ff5ae;
      font-size: 8px;
      font-weight: 900;
      letter-spacing: 0.05em;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
    `;
    this.radioSpatialPillBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onRadioTogglePortable();
    });
    miniVolRow.append(this.radioMiniMuteBtn, this.radioMiniVolSlider, this.radioMiniVolValEl, this.radioSpatialPillBtn);

    // Quick genre preset switcher row (SYNTHWAVE / HIP-HOP / TRAP 808 / ALL STATIONS)
    const presetRow = document.createElement('div');
    presetRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
    const makePresetBtn = (label: string, accent: string, title: string, onClick: () => void) => {
      const btn = document.createElement('button');
      btn.textContent = label;
      btn.title = title;
      btn.style.cssText = `
        height: 20px;
        border-radius: 5px;
        border: 1px solid ${accent}66;
        background: ${accent}1c;
        color: #f8fafc;
        font-size: 8.5px;
        font-weight: 900;
        letter-spacing: 0.06em;
        cursor: pointer;
        padding: 0 6px;
        white-space: nowrap;
        transition: all 0.14s ease;
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      return btn;
    };
    this.radioSynthPresetBtn = makePresetBtn(
      '⚡ SYNTHWAVE',
      '#ff5ec4',
      'Przełącz na stacje Synthwave (VICE FM 98.3 / RADIO X-TREAM 107.9 / RADIO MIRROR)',
      () => callbacks.onRadioTuneGenre?.('SYNTHWAVE'),
    );
    this.radioHipHopPresetBtn = makePresetBtn(
      '🎤 HIP-HOP',
      '#ffb830',
      'Przełącz na stacje Hip-Hop (WEST COAST BEATS 93.5 / SOUTHSIDE 808 / NIGHT TRAP)',
      () => callbacks.onRadioTuneGenre?.('HIP-HOP'),
    );
    this.radioTrapPresetBtn = makePresetBtn(
      '🔥 TRAP 808',
      '#a855f7',
      'Przełącz na stacje Trap (SOUTHSIDE 808 96.7 / NIGHT TRAP 99.9)',
      () => callbacks.onRadioTuneGenre?.('TRAP'),
    );
    const radioAllBtn = makePresetBtn(
      '📻 STACJE [Y]',
      '#38bdf8',
      'Otwórz pełny tuner FM, playlisty i studio [Y]',
      () => this.toggleRadioWheel(),
    );
    presetRow.append(this.radioSynthPresetBtn, this.radioHipHopPresetBtn, this.radioTrapPresetBtn, radioAllBtn);

    // Interactive track switcher pills row (1..N + [T] hint)
    this.radioTrackPillsEl = document.createElement('div');
    this.radioTrackPillsEl.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;';
    this.radioTrackPillsEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-tp-idx]') as HTMLButtonElement | null;
      if (!btn) return;
      e.stopPropagation();
      const tIdx = Number(btn.getAttribute('data-tp-idx'));
      const curStIdx = this.lastSnapshot?.radioIndex ?? 0;
      callbacks.onRadioSelectTrack(curStIdx, tIdx);
    });

    this.radioWrap.append(radioTop, presetRow, radioMid, this.radioTrackPillsEl, radioFoot, this.radioAcousticReadoutEl, miniVolRow, this.radioDjTickerEl);
    this.radioWrap.style.width = '312px';
    this.radioWrap.title = 'Kółko myszy: strojenie FM • [Q]/[[]/[]] stacja • [T] następny utwór • [Y] pełny tuner';
    this.radioWrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const curMhz = this.lastSnapshot?.radioMhz && this.lastSnapshot.radioMhz > 0 ? this.lastSnapshot.radioMhz : 98.3;
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      callbacks.onRadioTuneMhz(curMhz + delta, true);
    }, { passive: false });
    this.root.appendChild(this.radioWrap);

    // LSPD POLICE RADIO SCANNER AUDIO OVERLAY ([N] to expand dispatch log)
    this.scannerWrap = document.createElement('div');
    this.scannerWrap.id = 'lspd-scanner';
    this.scannerWrap.style.cssText = `
      position: absolute;
      top: 248px;
      left: 16px;
      width: 288px;
      background: rgba(8, 13, 22, 0.9);
      border: 1px solid rgba(56, 189, 248, 0.34);
      border-radius: 10px;
      padding: 7px 9px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.52);
      pointer-events: auto;
      opacity: 0;
      transform: translateY(-4px);
      transition: opacity 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
    `;
    const scTop = document.createElement('div');
    scTop.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:5px;';
    const scLeft = document.createElement('div');
    scLeft.style.cssText = 'display:flex;align-items:center;gap:5px;min-width:0;';
    this.scannerLed = document.createElement('div');
    this.scannerLed.style.cssText = 'width:7px;height:7px;border-radius:50%;background:#38bdf8;flex-shrink:0;';
    const scTitle = document.createElement('div');
    scTitle.textContent = 'LSPD 154.92';
    scTitle.style.cssText = 'font-size:9.5px;font-weight:900;letter-spacing:0.1em;color:#e0f2fe;font-variant-numeric:tabular-nums;';
    this.scannerCodeBadge = document.createElement('div');
    this.scannerCodeBadge.textContent = 'CODE-1';
    this.scannerCodeBadge.style.cssText = `
      font-size: 8px;
      font-weight: 900;
      letter-spacing: 0.08em;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(94, 230, 138, 0.16);
      border: 1px solid rgba(94, 230, 138, 0.5);
      color: #5ee68a;
    `;
    scLeft.append(this.scannerLed, scTitle, this.scannerCodeBadge);

    const scBtns = document.createElement('div');
    scBtns.style.cssText = 'display:flex;gap:3px;flex-shrink:0;';
    const makeScBtn = (txt: string, title: string, onClick: () => void) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.title = title;
      b.style.cssText = `
        height: 19px;
        min-width: 22px;
        padding: 0 4px;
        border-radius: 4px;
        border: 1px solid rgba(125, 211, 252, 0.28);
        background: rgba(15, 28, 46, 0.9);
        color: #bae6fd;
        font-size: 8.5px;
        font-weight: 900;
        cursor: pointer;
      `;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      return b;
    };
    const scScanBtn = makeScBtn('SKAN', 'Wywołaj meldunek dyspozytorni', callbacks.onScannerCheckIn);
    this.scannerVoiceBtn = makeScBtn('🎙', 'Włącz / wyłącz głos dyspozytorni', callbacks.onScannerToggleVoice);
    this.scannerPwrBtn = makeScBtn('WŁ', 'Włącz / wyłącz skaner policyjny', callbacks.onScannerToggle);
    this.scannerExpandBtn = makeScBtn('▾', 'Rozwiń / zwiń dziennik nasłuchu [N]', () => this.toggleScannerExpanded());
    scBtns.append(scScanBtn, this.scannerVoiceBtn, this.scannerPwrBtn, this.scannerExpandBtn);
    scTop.append(scLeft, scBtns);

    this.scannerWaveCanvas = document.createElement('canvas');
    this.scannerWaveCanvas.width = 258;
    this.scannerWaveCanvas.height = 24;
    this.scannerWaveCanvas.style.cssText = 'width:100%;height:24px;border-radius:4px;background:rgba(2,6,14,0.75);border:1px solid rgba(56,189,248,0.18);display:block;';
    this.scannerWaveCtx = this.scannerWaveCanvas.getContext('2d')!;

    this.scannerActiveEl = document.createElement('div');
    this.scannerActiveEl.style.cssText = 'font-size:9px;font-weight:700;color:#cbd5e1;line-height:1.3;min-height:12px;';
    this.scannerActiveEl.textContent = 'CENTRALA: Nasłuch kanałów Los Santos.';

    this.scannerBodyEl = document.createElement('div');
    this.scannerBodyEl.style.cssText = 'display:none;flex-direction:column;gap:5px;border-top:1px solid rgba(56,189,248,0.18);padding-top:5px;';
    this.scannerUnitsEl = document.createElement('div');
    this.scannerUnitsEl.style.cssText = 'display:flex;justify-content:space-between;font-size:8.5px;font-weight:900;letter-spacing:0.06em;color:#7dd3fc;';
    this.scannerLogEl = document.createElement('div');
    this.scannerLogEl.style.cssText = 'display:flex;flex-direction:column;gap:4px;max-height:150px;overflow-y:auto;';
    this.scannerBodyEl.append(this.scannerUnitsEl, this.scannerLogEl);

    this.scannerWrap.append(scTop, this.scannerWaveCanvas, this.scannerActiveEl, this.scannerBodyEl);
    this.root.appendChild(this.scannerWrap);

    // Critical headshot screen-edge flash vignette
    this.headshotFlashEl = document.createElement('div');
    this.headshotFlashEl.style.cssText = `
      position: absolute;
      inset: 0;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.14s ease-out;
      box-shadow: inset 0 0 110px rgba(255, 42, 58, 0.72), inset 0 0 42px rgba(255, 202, 58, 0.52);
      z-index: 44;
    `;
    this.root.appendChild(this.headshotFlashEl);

    // ON-SCREEN STUNT SCORE POPUP OVERLAY (airtime, distance, height, flips/rolls)
    this.stuntPopupWrap = document.createElement('div');
    this.stuntPopupWrap.id = 'stunt-score-popup';
    this.stuntPopupWrap.style.cssText = `
      position: absolute;
      top: 66px;
      left: 50%;
      transform: translate(-50%, -10px) scale(0.95);
      min-width: 320px;
      padding: 10px 16px;
      border-radius: 12px;
      background: linear-gradient(155deg, rgba(10, 15, 26, 0.9), rgba(14, 20, 34, 0.94));
      border: 1.5px solid rgba(38, 230, 255, 0.65);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.6), 0 0 28px rgba(38, 230, 255, 0.22);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease;
      z-index: 62;
    `;
    this.stuntPopupTitle = document.createElement('div');
    this.stuntPopupTitle.style.cssText = 'font-size:15px;font-weight:900;letter-spacing:0.14em;color:#26e6ff;text-transform:uppercase;text-shadow:0 0 12px rgba(38,230,255,0.45);';
    this.stuntPopupSub = document.createElement('div');
    this.stuntPopupSub.style.cssText = 'font-size:9px;font-weight:800;letter-spacing:0.1em;color:#cbd5e1;text-transform:uppercase;';
    this.stuntPopupStats = document.createElement('div');
    this.stuntPopupStats.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:10px;width:100%;padding:5px 0;border-top:1px solid rgba(255,255,255,0.1);border-bottom:1px solid rgba(255,255,255,0.1);';
    this.stuntPopupReward = document.createElement('div');
    this.stuntPopupReward.style.cssText = 'font-size:12px;font-weight:900;letter-spacing:0.08em;color:#5ee68a;font-variant-numeric:tabular-nums;';
    this.stuntPopupWrap.append(this.stuntPopupTitle, this.stuntPopupSub, this.stuntPopupStats, this.stuntPopupReward);
    this.root.appendChild(this.stuntPopupWrap);

    // AMMU-NATION GUN SHOP & WEAPON ATTACHMENTS OVERLAY
    this.ammuOverlay = document.createElement('div');
    this.ammuOverlay.id = 'ammunation-overlay';
    this.ammuOverlay.style.cssText = `
      display: none;
      position: absolute;
      inset: 0;
      background: rgba(8, 10, 14, 0.84);
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      z-index: 82;
      padding: 16px;
    `;
    const ammuCard = document.createElement('div');
    ammuCard.style.cssText = `
      width: min(500px, 94vw);
      background: linear-gradient(155deg, rgba(22, 16, 18, 0.97), rgba(12, 14, 20, 0.98));
      border: 1px solid rgba(255, 59, 74, 0.65);
      border-radius: 14px;
      padding: 16px;
      box-shadow: 0 24px 64px rgba(0,0,0,0.78), 0 0 32px rgba(255,59,74,0.18);
      display: flex;
      flex-direction: column;
      gap: 10px;
    `;
    const ammuHead = document.createElement('div');
    ammuHead.style.cssText = 'display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,59,74,0.3);padding-bottom:8px;';
    const ammuTitleWrap = document.createElement('div');
    ammuTitleWrap.innerHTML = `<div style="font-size:16px;font-weight:900;letter-spacing:0.12em;color:#ff3b4a;">AMMU-NATION</div>
      <div style="font-size:9.5px;font-weight:700;color:#ffbe3b;letter-spacing:0.08em;">DODATKI TAKTYCZNE I ZBROJOWNIA</div>`;
    const ammuRight = document.createElement('div');
    ammuRight.style.cssText = 'display:flex;align-items:center;gap:10px;';
    this.ammuCashEl = document.createElement('div');
    this.ammuCashEl.style.cssText = 'font-size:13px;font-weight:900;color:#5ee68a;font-variant-numeric:tabular-nums;';
    const ammuClose = this.makeMiniBtn('✕', () => this.toggleAmmuNation(false));
    ammuClose.style.padding = '3px 8px';
    ammuRight.append(this.ammuCashEl, ammuClose);
    ammuHead.append(ammuTitleWrap, ammuRight);

    this.ammuBodyEl = document.createElement('div');
    this.ammuBodyEl.style.cssText = 'display:flex;flex-direction:column;gap:7px;';
    this.ammuBodyEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-ammu]') as HTMLButtonElement | null;
      if (!btn) return;
      const act = btn.getAttribute('data-ammu');
      if (act === 'ammo') callbacks.onBuyAmmo();
      else if (act === 'armor') callbacks.onBuyArmor();
      else if (act) callbacks.onBuyAttachment(act as AttachmentId);
    });
    ammuCard.append(ammuHead, this.ammuBodyEl);
    this.ammuOverlay.addEventListener('click', (e) => {
      if (e.target === this.ammuOverlay) this.toggleAmmuNation(false);
    });
    this.ammuOverlay.appendChild(ammuCard);
    this.root.appendChild(this.ammuOverlay);

    // INTERACTIVE LOS SANTOS RADIO STATION SELECTOR OVERLAY ([Y] or 📻 button)
    this.radioWheelOverlay = document.createElement('div');
    this.radioWheelOverlay.id = 'gta-radio-wheel';
    this.radioWheelOverlay.style.cssText = `
      display: none;
      position: absolute;
      inset: 0;
      background: radial-gradient(circle at 46% 50%, rgba(10, 14, 24, 0.90) 0%, rgba(6, 9, 16, 0.84) 65%, rgba(4, 6, 12, 0.78) 100%);
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      z-index: 81;
      padding: 16px;
    `;

    const card = document.createElement('div');
    this.radioWheelCard = card;
    card.style.cssText = `
      width: min(860px, 95vw);
      max-height: min(640px, 94vh);
      background: linear-gradient(155deg, rgba(20, 12, 32, 0.96), rgba(9, 13, 24, 0.98));
      border: 1px solid rgba(255, 94, 196, 0.52);
      border-radius: 16px;
      box-shadow: 0 24px 68px rgba(0, 0, 0, 0.78), 0 0 42px rgba(255, 46, 166, 0.18), 0 0 24px rgba(29, 242, 255, 0.10);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    `;
    const sunsetAccentBar = document.createElement('div');
    sunsetAccentBar.style.cssText = 'height: 3px; width: 100%; background: linear-gradient(90deg, #ff2ea6 0%, #ff8e3c 50%, #1df2ff 100%); flex-shrink: 0;';
    card.appendChild(sunsetAccentBar);

    // Top bar: title + live ON AIR badge + genre filter tabs + portable toggle + close
    const rHeader = document.createElement('div');
    rHeader.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 12px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      background: linear-gradient(90deg, rgba(255, 46, 166, 0.08) 0%, rgba(255, 142, 60, 0.04) 50%, rgba(29, 242, 255, 0.06) 100%);
    `;

    const rBrand = document.createElement('div');
    rBrand.style.cssText = 'display: flex; align-items: center; gap: 10px;';
    const rTitle = document.createElement('div');
    rTitle.textContent = 'VICE CITY RADIO';
    rTitle.style.cssText = 'font-size: 13px; font-weight: 900; letter-spacing: 0.16em; color: #f8fafc; text-shadow: 0 0 12px rgba(255, 94, 196, 0.45);';
    this.radioHeaderFreq = document.createElement('div');
    this.radioHeaderFreq.textContent = '98.3 FM';
    this.radioHeaderFreq.style.cssText = `
      font-size: 10px;
      font-weight: 900;
      letter-spacing: 0.08em;
      padding: 2px 7px;
      border-radius: 5px;
      background: rgba(255, 94, 196, 0.18);
      border: 1px solid rgba(255, 94, 196, 0.55);
      color: #ff99d8;
      font-variant-numeric: tabular-nums;
    `;
    this.radioOnAirPill = document.createElement('div');
    this.radioOnAirPill.textContent = '● NA ANTENIE';
    this.radioOnAirPill.style.cssText = `
      font-size: 9px;
      font-weight: 900;
      letter-spacing: 0.1em;
      padding: 2px 7px;
      border-radius: 5px;
      background: rgba(94, 230, 138, 0.14);
      border: 1px solid rgba(94, 230, 138, 0.48);
      color: #5ee68a;
    `;
    this.radioWheelSpatialPill = document.createElement('div');
    this.radioWheelSpatialPill.textContent = 'DŹWIĘK 3D';
    this.radioWheelSpatialPill.style.cssText = `
      font-size: 9px;
      font-weight: 900;
      letter-spacing: 0.08em;
      padding: 2px 7px;
      border-radius: 5px;
      background: rgba(56, 189, 248, 0.14);
      border: 1px solid rgba(56, 189, 248, 0.45);
      color: #7dd3fc;
    `;
    rBrand.append(rTitle, this.radioHeaderFreq, this.radioOnAirPill, this.radioWheelSpatialPill);

    const rGenres = document.createElement('div');
    rGenres.style.cssText = 'display: flex; align-items: center; gap: 4px; flex-wrap: wrap;';
    RADIO_GENRE_GROUPS.forEach((grp) => {
      const tb = document.createElement('button');
      tb.textContent = grp.label;
      tb.style.cssText = `
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.08em;
        padding: 4px 8px;
        border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.16);
        background: rgba(255,255,255,0.05);
        color: #cbd5e1;
        cursor: pointer;
        transition: all 0.14s ease;
      `;
      tb.addEventListener('click', (e) => {
        e.stopPropagation();
        this.radioGenreFilter = grp.id;
        // Auto-preview first matching station if current hovered doesn't match
        if (grp.id !== 'ALL') {
          const curSt = RADIO_STATIONS[this.radioWheelHovered];
          const matchesCur = grp.id === 'FEATURED' ? !!curSt?.isSpotlight : curSt?.genreGroup === grp.id;
          if (!curSt || !matchesCur) {
            const firstMatch = RADIO_STATIONS.findIndex((s) =>
              grp.id === 'FEATURED' ? !!s.isSpotlight : s.genreGroup === grp.id,
            );
            if (firstMatch >= 0) this.radioWheelHovered = firstMatch;
          }
        }
        this.refreshRadioWheel();
      });
      this.radioGenreTabBtns.set(grp.id, tb);
      rGenres.appendChild(tb);
    });

    const rHeadRight = document.createElement('div');
    rHeadRight.style.cssText = 'display: flex; align-items: center; gap: 6px;';
    this.radioPortableBtn = document.createElement('button');
    this.radioPortableBtn.textContent = '🎧 PRZENOŚNE';
    this.radioPortableBtn.title = 'Słuchaj radia także pieszo poza pojazdem';
    this.radioPortableBtn.style.cssText = `
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.06em;
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid rgba(255,255,255,0.2);
      background: rgba(255,255,255,0.05);
      color: #cbd5e1;
      cursor: pointer;
    `;
    this.radioPortableBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onRadioTogglePortable();
    });
    const rClose = document.createElement('button');
    rClose.textContent = '✕';
    rClose.title = 'Zamknij [Y / ESC]';
    rClose.style.cssText = `
      width: 26px;
      height: 24px;
      border-radius: 6px;
      border: 1px solid rgba(255,255,255,0.2);
      background: rgba(255,255,255,0.06);
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
    `;
    rClose.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleRadioWheel(false);
    });
    rHeadRight.append(this.radioPortableBtn, rClose);
    rHeader.append(rBrand, rGenres, rHeadRight);

    // Interactive Analog FM Frequency Tuner Scale (87.5 – 108.5 MHz)
    const rFmTuner = document.createElement('div');
    rFmTuner.style.cssText = `
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 16px;
      background: rgba(6, 10, 18, 0.72);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    `;
    const makeScanBtn = (txt: string, dir: -1 | 1) => {
      const sb = document.createElement('button');
      sb.textContent = txt;
      sb.style.cssText = `
        font-size: 9px;
        font-weight: 900;
        letter-spacing: 0.06em;
        padding: 4px 8px;
        border-radius: 5px;
        border: 1px solid rgba(255,255,255,0.2);
        background: rgba(24, 32, 48, 0.9);
        color: #e2e8f0;
        cursor: pointer;
        flex-shrink: 0;
      `;
      sb.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.onRadioScan(dir);
      });
      return sb;
    };

    const fmScaleWrap = document.createElement('div');
    fmScaleWrap.style.cssText = 'position: relative; flex: 1; display: flex; flex-direction: column; gap: 3px; min-width: 0;';

    // Station marker ticks along FM scale
    const fmTicks = document.createElement('div');
    fmTicks.style.cssText = 'position: relative; height: 14px; width: 100%;';
    const spanMhz = FM_MAX_MHZ - FM_MIN_MHZ;
    RADIO_STATIONS.forEach((st, idx) => {
      if (st.isOff || st.freqMhz <= 0) return;
      const pct = ((st.freqMhz - FM_MIN_MHZ) / spanMhz) * 100;
      const mk = document.createElement('button');
      mk.title = `${st.frequency} ${st.name} (${st.genre})`;
      mk.textContent = st.freqMhz.toFixed(1);
      mk.style.cssText = `
        position: absolute;
        left: ${pct}%;
        top: 0;
        transform: translateX(-50%);
        font-size: 7.5px;
        font-weight: 900;
        color: ${st.color};
        background: rgba(15, 21, 34, 0.9);
        border: 1px solid ${st.color}66;
        border-radius: 3px;
        padding: 0 3px;
        line-height: 1.3;
        cursor: pointer;
        font-variant-numeric: tabular-nums;
      `;
      mk.addEventListener('click', (e) => {
        e.stopPropagation();
        this.radioWheelHovered = idx;
        callbacks.onRadioSelectStation(idx);
        this.refreshRadioWheel(idx);
      });
      fmTicks.appendChild(mk);
    });

    this.radioFmSlider = document.createElement('input');
    this.radioFmSlider.type = 'range';
    this.radioFmSlider.min = String(FM_MIN_MHZ);
    this.radioFmSlider.max = String(FM_MAX_MHZ);
    this.radioFmSlider.step = '0.1';
    this.radioFmSlider.value = '98.3';
    this.radioFmSlider.style.cssText = 'width: 100%; accent-color: #ff5ec4; cursor: ew-resize; margin: 0;';
    this.radioFmSlider.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = Number(this.radioFmSlider.value);
      callbacks.onRadioTuneMhz(val, false);
    });
    this.radioFmSlider.addEventListener('change', (e) => {
      e.stopPropagation();
      const val = Number(this.radioFmSlider.value);
      callbacks.onRadioTuneMhz(val, true);
    });
    fmScaleWrap.append(fmTicks, this.radioFmSlider);

    const fmRight = document.createElement('div');
    fmRight.style.cssText = 'display: flex; flex-direction: column; align-items: flex-end; gap: 3px; width: 106px; flex-shrink: 0;';
    this.radioFmReadoutEl = document.createElement('div');
    this.radioFmReadoutEl.textContent = '98.3 MHz • LOCK';
    this.radioFmReadoutEl.style.cssText = 'font-size: 9.5px; font-weight: 900; color: #ff5ec4; font-variant-numeric: tabular-nums; white-space: nowrap;';
    const [sigTr, sigFl] = this.makeBar('#5ee68a', '#1b2434', 4);
    this.radioFmSignalFill = sigFl;
    fmRight.append(this.radioFmReadoutEl, sigTr);

    rFmTuner.append(makeScanBtn('◀ SCAN', -1), fmScaleWrap, makeScanBtn('SCAN ▶', 1), fmRight);

    // Body: Left radial dial | Right station deck, DJ booth & tracklist
    const rBody = document.createElement('div');
    rBody.style.cssText = `
      display: grid;
      grid-template-columns: minmax(290px, 360px) 1fr;
      gap: 16px;
      padding: 16px;
      align-items: center;
      overflow-y: auto;
    `;

    // Left: 8-sector SVG radial station wheel
    const rBox = document.createElement('div');
    rBox.style.cssText = 'position: relative; width: 320px; height: 320px; margin: 0 auto; user-select: none; flex-shrink: 0;';
    const rSvgNS = 'http://www.w3.org/2000/svg';
    const rSvg = document.createElementNS(rSvgNS, 'svg');
    rSvg.setAttribute('viewBox', '0 0 360 360');
    rSvg.style.cssText = 'width: 100%; height: 100%; display: block; filter: drop-shadow(0 12px 30px rgba(0,0,0,0.65));';

    const rPolar = (r: number, deg: number) => {
      const rad = (deg * Math.PI) / 180;
      return [180 + Math.cos(rad) * r, 180 + Math.sin(rad) * r] as const;
    };
    const rWedge = (startDeg: number, endDeg: number, rIn: number, rOut: number) => {
      const [x1, y1] = rPolar(rOut, startDeg);
      const [x2, y2] = rPolar(rOut, endDeg);
      const [x3, y3] = rPolar(rIn, endDeg);
      const [x4, y4] = rPolar(rIn, startDeg);
      return `M ${x1} ${y1} A ${rOut} ${rOut} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${rIn} ${rIn} 0 0 0 ${x4} ${y4} Z`;
    };

    const stepDeg = 360 / RADIO_STATIONS.length;
    RADIO_STATIONS.forEach((st, idx) => {
      const start = -90 - stepDeg / 2 + idx * stepDeg + 2.0;
      const end = -90 - stepDeg / 2 + (idx + 1) * stepDeg - 2.0;
      const mid = (start + end) / 2;
      const p = document.createElementNS(rSvgNS, 'path');
      p.setAttribute('d', rWedge(start, end, 76, 172));
      p.setAttribute('fill', 'rgba(16, 22, 34, 0.92)');
      p.setAttribute('stroke', 'rgba(255,255,255,0.2)');
      p.setAttribute('stroke-width', '2');
      p.style.cursor = 'pointer';
      p.style.transition = 'fill 0.12s ease, stroke 0.12s ease, opacity 0.15s ease';
      p.addEventListener('mouseenter', () => {
        this.radioWheelHovered = idx;
        this.refreshRadioWheel();
      });
      p.addEventListener('click', (e) => {
        e.stopPropagation();
        this.radioWheelHovered = idx;
        this.radioSelectCb(idx);
        this.refreshRadioWheel(idx);
      });
      this.radioWheelPaths.push(p);
      rSvg.appendChild(p);

      const [lx, ly] = rPolar(127, mid);
      const lbl = document.createElement('div');
      lbl.style.cssText = `
        position: absolute;
        left: ${(lx / 360) * 100}%;
        top: ${(ly / 360) * 100}%;
        transform: translate(-50%, -50%);
        pointer-events: none;
        text-align: center;
        width: 66px;
        transition: opacity 0.15s ease;
      `;
      lbl.innerHTML = `<div style="font-size:6.5px;font-weight:900;color:${st.color};letter-spacing:0.05em;margin-bottom:1px;">${st.isSpotlight ? '★ ' : ''}${st.frequency}</div>
        <div style="font-size:6.8px;font-weight:900;color:#fff;letter-spacing:0.02em;line-height:1.1;">${st.name}</div>
        <div style="font-size:6px;font-weight:700;color:${st.isSpotlight ? st.color : '#94a3b8'};margin-top:1px;">${st.genre}</div>`;
      this.radioWheelLabels.push(lbl);
      rBox.appendChild(lbl);
    });
    rBox.prepend(rSvg);

    const rHub = document.createElement('div');
    rHub.style.cssText = `
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 128px;
      height: 128px;
      border-radius: 50%;
      background: radial-gradient(circle at 50% 35%, rgba(22, 30, 46, 0.98), rgba(8, 12, 20, 0.99));
      border: 2px solid rgba(255,255,255,0.25);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 10px;
      text-align: center;
      pointer-events: none;
      gap: 3px;
      box-shadow: inset 0 0 24px rgba(0,0,0,0.65);
    `;
    this.radioWheelHubFreq = document.createElement('div');
    this.radioWheelHubFreq.style.cssText = 'font-size:9px;font-weight:900;letter-spacing:0.1em;color:#ff5ec4;font-variant-numeric:tabular-nums;';
    this.radioWheelHubTitle = document.createElement('div');
    this.radioWheelHubTitle.style.cssText = 'font-size:9.5px;font-weight:900;color:#fff;letter-spacing:0.04em;line-height:1.15;';
    this.radioWheelHubSub = document.createElement('div');
    this.radioWheelHubSub.style.cssText = 'font-size:8px;font-weight:700;color:#94a3b8;line-height:1.2;';

    const specWrap = document.createElement('div');
    specWrap.style.cssText = 'display:flex;align-items:flex-end;justify-content:center;gap:2px;height:22px;margin-top:3px;';
    for (let i = 0; i < 12; i++) {
      const sb = document.createElement('div');
      sb.style.cssText = 'width:3.5px;height:3px;border-radius:2px;background:#ff5ec4;transition:height 0.055s linear;';
      this.radioSpecBars.push(sb);
      specWrap.appendChild(sb);
    }
    rHub.append(this.radioWheelHubFreq, this.radioWheelHubTitle, this.radioWheelHubSub, specWrap);
    rBox.appendChild(rHub);

    // Right: Station deck + DJ Booth + Interactive Tracklist + Controls
    const rDeck = document.createElement('div');
    rDeck.style.cssText = 'display: flex; flex-direction: column; gap: 10px; min-width: 0;';

    const deckHead = document.createElement('div');
    deckHead.style.cssText = 'display:flex;align-items:center;gap:10px;';
    this.radioDeckAccent = document.createElement('div');
    this.radioDeckAccent.style.cssText = 'width:4px;height:38px;border-radius:3px;background:#ff5ec4;flex-shrink:0;';
    const deckTitles = document.createElement('div');
    deckTitles.style.cssText = 'min-width:0;flex:1;';
    this.radioDeckName = document.createElement('div');
    this.radioDeckName.style.cssText = 'font-size:17px;font-weight:900;letter-spacing:0.06em;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    const deckMeta = document.createElement('div');
    deckMeta.style.cssText = 'display:flex;align-items:center;gap:6px;margin-top:2px;flex-wrap:wrap;';
    this.radioDeckFreq = document.createElement('span');
    this.radioDeckFreq.style.cssText = 'font-size:10px;font-weight:900;color:#ff5ec4;font-variant-numeric:tabular-nums;';
    this.radioDeckGenre = document.createElement('span');
    this.radioDeckGenre.style.cssText = 'font-size:9px;font-weight:800;color:#e2e8f0;letter-spacing:0.06em;';
    this.radioDeckBpm = document.createElement('span');
    this.radioDeckBpm.style.cssText = 'font-size:9px;font-weight:700;color:#94a3b8;font-variant-numeric:tabular-nums;';
    this.radioDeckAcousticEl = document.createElement('span');
    this.radioDeckAcousticEl.style.cssText = 'font-size:9px;font-weight:700;color:#38bdf8;font-variant-numeric:tabular-nums;';
    deckMeta.append(this.radioDeckFreq, this.radioDeckGenre, this.radioDeckBpm, this.radioDeckAcousticEl);
    deckTitles.append(this.radioDeckName, deckMeta);
    const tuneBtn = document.createElement('button');
    tuneBtn.textContent = 'TUNE IN';
    tuneBtn.style.cssText = `
      font-size: 9.5px;
      font-weight: 900;
      letter-spacing: 0.08em;
      padding: 6px 12px;
      border-radius: 7px;
      border: 1px solid rgba(255,255,255,0.35);
      background: rgba(255,255,255,0.12);
      color: #fff;
      cursor: pointer;
      flex-shrink: 0;
    `;
    tuneBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.radioSelectCb(this.radioWheelHovered);
      this.refreshRadioWheel(this.radioWheelHovered);
    });
    this.radioDeckTabBtn = document.createElement('button');
    this.radioDeckTabBtn.textContent = '🎛 STUDIO MIKSU';
    this.radioDeckTabBtn.style.cssText = `
      font-size: 9px;
      font-weight: 900;
      letter-spacing: 0.08em;
      padding: 6px 10px;
      border-radius: 7px;
      border: 1px solid rgba(56, 189, 248, 0.55);
      background: rgba(56, 189, 248, 0.14);
      color: #7dd3fc;
      cursor: pointer;
      flex-shrink: 0;
    `;
    this.radioDeckTabBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleRadioStudio();
    });
    deckHead.append(this.radioDeckAccent, deckTitles, this.radioDeckTabBtn, tuneBtn);

    // DJ Voice Booth card
    this.radioDjCard = document.createElement('div');
    this.radioDjCard.style.cssText = `
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 11px;
      border-radius: 10px;
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.12);
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    `;
    this.radioDjAvatar = document.createElement('div');
    this.radioDjAvatar.style.cssText = `
      width: 36px;
      height: 36px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      font-weight: 900;
      color: #0b0f17;
      background: #ff5ec4;
      flex-shrink: 0;
    `;
    const djCopy = document.createElement('div');
    djCopy.style.cssText = 'min-width:0;flex:1;';
    const djTopRow = document.createElement('div');
    djTopRow.style.cssText = 'display:flex;align-items:baseline;gap:6px;';
    this.radioDjNameEl = document.createElement('div');
    this.radioDjNameEl.style.cssText = 'font-size:10.5px;font-weight:900;letter-spacing:0.06em;color:#f8fafc;';
    this.radioDjTagEl = document.createElement('div');
    this.radioDjTagEl.style.cssText = 'font-size:8.5px;font-weight:600;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    djTopRow.append(this.radioDjNameEl, this.radioDjTagEl);
    this.radioDjQuoteEl = document.createElement('div');
    this.radioDjQuoteEl.style.cssText = 'font-size:10px;font-style:italic;color:#cbd5e1;line-height:1.3;margin-top:2px;';
    djCopy.append(djTopRow, this.radioDjQuoteEl);

    this.radioDjSpeakBtn = document.createElement('button');
    this.radioDjSpeakBtn.textContent = '🎙 DJ';
    this.radioDjSpeakBtn.title = 'Odtwórz wejście DJ-a [D]';
    this.radioDjSpeakBtn.style.cssText = `
      font-size: 9.5px;
      font-weight: 900;
      letter-spacing: 0.06em;
      padding: 6px 10px;
      border-radius: 7px;
      border: 1px solid rgba(255, 94, 196, 0.55);
      background: rgba(255, 94, 196, 0.16);
      color: #fff;
      cursor: pointer;
      flex-shrink: 0;
    `;
    this.radioDjSpeakBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.radioTriggerDjCb(this.radioWheelHovered);
    });
    this.radioDjCard.append(this.radioDjAvatar, djCopy, this.radioDjSpeakBtn);

    // Interactive Tracklist container (Playlist Tab)
    this.radioPlaylistWrap = document.createElement('div');
    this.radioPlaylistWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
    const trLabel = document.createElement('div');
    trLabel.textContent = 'PLAYLISTA — KLIKNIJ UTWÓR • ✎ EDYTUJ • ✕ USUŃ';
    trLabel.style.cssText = 'font-size:8.5px;font-weight:800;letter-spacing:0.12em;color:#64748b;margin-top:2px;';
    this.radioTrackListEl = document.createElement('div');
    this.radioTrackListEl.style.cssText = 'display:flex;flex-direction:column;gap:5px;max-height:228px;overflow-y:auto;padding-right:2px;';
    this.radioTrackListEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const delBtn = target.closest('button[data-rt-del]') as HTMLButtonElement | null;
      if (delBtn) {
        e.stopPropagation();
        const id = delBtn.getAttribute('data-rt-del');
        if (id) {
          this.radioDeleteCustomCb?.(id);
          this.radioTrackRenderedKey = '';
          if (this.radioEditingTrackId === id) {
            this.radioEditingTrackId = null;
            this.syncRadioStudioUi();
          }
          this.refreshRadioWheel(this.radioWheelHovered);
        }
        return;
      }
      const editBtn = target.closest('button[data-rt-edit]') as HTMLButtonElement | null;
      if (editBtn) {
        e.stopPropagation();
        const id = editBtn.getAttribute('data-rt-edit');
        if (id) this.openCustomTrackEditor(id);
        return;
      }
      const btn = target.closest('button[data-rt-idx], div[data-rt-idx]') as HTMLElement | null;
      if (!btn) return;
      e.stopPropagation();
      const tIdx = Number(btn.getAttribute('data-rt-idx'));
      this.radioSelectTrackCb(this.radioWheelHovered, tIdx);
      this.refreshRadioWheel(this.radioWheelHovered);
    });
    this.radioPlaylistWrap.append(trLabel, this.radioTrackListEl);

    // Interactive Synthwave / Hip-Hop Custom Track Studio (Studio Tab)
    this.radioStudioWrap = this.buildRadioStudioPanel();

    // Transport Controls + Volume Slider
    const rCtrlRow = document.createElement('div');
    rCtrlRow.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 6px;
      border-top: 1px solid rgba(255,255,255,0.08);
    `;
    const rNavBtns = document.createElement('div');
    rNavBtns.style.cssText = 'display:flex;gap:5px;';
    const makeCtrlBtn = (lbl: string, onClick: () => void) => {
      const b = document.createElement('button');
      b.textContent = lbl;
      b.style.cssText = `
        font-size: 9.5px;
        font-weight: 800;
        padding: 5px 9px;
        border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.18);
        background: rgba(30, 40, 56, 0.85);
        color: #f1f5f9;
        cursor: pointer;
      `;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      return b;
    };
    rNavBtns.append(
      makeCtrlBtn('◀ ST', () => callbacks.onRadioPrev()),
      makeCtrlBtn('ST ▶', () => callbacks.onRadioNext()),
      makeCtrlBtn('⏮ TR', () => callbacks.onRadioPrevTrack()),
      makeCtrlBtn('TR ⏭', () => callbacks.onRadioNextTrack()),
    );

    const volWrap = document.createElement('div');
    volWrap.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:9.5px;font-weight:800;color:#94a3b8;';
    const volIcon = document.createElement('button');
    volIcon.textContent = 'GŁOŚN.';
    volIcon.title = 'Wycisz / włącz radio';
    volIcon.style.cssText = 'background:transparent;border:none;padding:0;color:#cbd5e1;font-size:9px;font-weight:800;cursor:pointer;';
    volIcon.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onRadioToggleMute();
    });
    this.radioVolSlider = document.createElement('input');
    this.radioVolSlider.type = 'range';
    this.radioVolSlider.min = '0';
    this.radioVolSlider.max = '100';
    this.radioVolSlider.value = '80';
    this.radioVolSlider.style.cssText = 'width:82px;accent-color:#ff5ec4;cursor:pointer;';
    this.radioVolSlider.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = Number(this.radioVolSlider.value);
      this.radioVolValEl.textContent = `${val}%`;
      this.radioMiniVolSlider.value = String(val);
      this.radioMiniVolValEl.textContent = `${val}%`;
      this.radioMiniMuteBtn.textContent = val === 0 ? '🔇' : val < 45 ? '🔉' : '🔊';
      callbacks.onRadioSetVolume(val / 100);
    });
    this.radioVolValEl = document.createElement('span');
    this.radioVolValEl.textContent = '80%';
    this.radioVolValEl.style.cssText = 'width:28px;text-align:right;font-variant-numeric:tabular-nums;color:#e2e8f0;';
    volWrap.append(volIcon, this.radioVolSlider, this.radioVolValEl);
    rCtrlRow.append(rNavBtns, volWrap);

    rDeck.append(deckHead, this.radioDjCard, this.radioPlaylistWrap, this.radioStudioWrap, rCtrlRow);
    rBody.append(rBox, rDeck);

    // Footer shortcut hints
    const rFooter = document.createElement('div');
    rFooter.style.cssText = `
      padding: 8px 16px;
      border-top: 1px solid rgba(255,255,255,0.08);
      background: rgba(0,0,0,0.22);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #64748b;
    `;
    rFooter.innerHTML = '<span>[Y] ZAMKNIJ &nbsp;•&nbsp; [Q]/[ [ ]/[ ] ] STACJA &nbsp;•&nbsp; [-]/[=] MHz &nbsp;•&nbsp; [T] UTWÓR &nbsp;•&nbsp; [D] DJ</span><span>KLIKNIJ STACJĘ LUB UTWÓR</span>';

    card.append(rHeader, rFmTuner, rBody, rFooter);
    this.radioWheelOverlay.addEventListener('click', (e) => {
      if (e.target === this.radioWheelOverlay) this.toggleRadioWheel(false);
    });
    this.radioWheelOverlay.appendChild(card);
    this.root.appendChild(this.radioWheelOverlay);

    // TOP-RIGHT: Classic GTA Wanted Stars + Cash + Health/Armor
    const topRight = document.createElement('div');
    topRight.style.cssText = `
      position: absolute;
      top: 12px;
      right: 14px;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 6px;
    `;
    this.starsEl = document.createElement('div');
    this.starsEl.style.cssText = `
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      border-radius: 7px;
      background: rgba(10, 14, 22, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.48);
    `;
    this.wantedStarsLabelEl = document.createElement('span');
    this.wantedStarsLabelEl.textContent = 'POŚCIG';
    this.wantedStarsLabelEl.style.cssText = `
      display: none;
      font-size: 9px;
      font-weight: 900;
      letter-spacing: 0.1em;
      color: #ff6b78;
      margin-right: 3px;
    `;
    this.starsEl.appendChild(this.wantedStarsLabelEl);
    for (let i = 0; i < 5; i++) {
      const sp = document.createElement('span');
      sp.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;"><path d="M12 2.2l2.92 6.08 6.68.92-4.86 4.68 1.18 6.64L12 17.34l-5.92 3.18 1.18-6.64L2.4 9.2l6.68-.92L12 2.2z" fill="currentColor" stroke="rgba(8,11,18,0.92)" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
      sp.style.display = 'inline-flex';
      sp.style.alignItems = 'center';
      sp.style.justifyContent = 'center';
      sp.style.color = 'rgba(255,255,255,0.2)';
      sp.style.transition = 'transform 0.14s ease-out, color 0.12s ease';
      this.starsEl.appendChild(sp);
      this.starSpans.push(sp);
    }
    this.cashEl = document.createElement('div');
    this.cashEl.style.cssText = `
      font-size: 24px;
      font-weight: 800;
      color: #5ee68a;
      letter-spacing: 0.03em;
      text-shadow: 0 2px 6px rgba(0,0,0,0.9);
      font-variant-numeric: tabular-nums;
    `;

    const barsBox = document.createElement('div');
    barsBox.style.cssText = `
      width: 164px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: rgba(12,16,24,0.84);
      padding: 6px 8px;
      border-radius: 6px;
      border: 1px solid rgba(255,255,255,0.16);
    `;
    const [hpRow, hpFill] = this.makeBar('#3ad167', '#1a3824');
    const [arRow, arFill] = this.makeBar('#4cb5ff', '#162d40');
    this.healthFill = hpFill;
    this.armorFill = arFill;
    barsBox.append(hpRow, arRow);

    this.wantedBarWrap = document.createElement('div');
    this.wantedBarWrap.style.cssText = `
      display: none;
      width: 218px;
      background: rgba(12, 16, 24, 0.90);
      border: 1px solid rgba(255, 72, 72, 0.36);
      border-radius: 7px;
      padding: 6px 9px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.48);
    `;
    const wantedHeadRow = document.createElement('div');
    wantedHeadRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px;';
    this.wantedBarLabel = document.createElement('div');
    this.wantedBarLabel.textContent = 'POŚCIG POLICJI';
    this.wantedBarLabel.style.cssText = 'font-size: 9.5px; font-weight: 900; letter-spacing: 0.08em; color: #ff8c8c;';
    this.wantedBadgeEl = document.createElement('span');
    this.wantedBadgeEl.textContent = 'NAMIERZONY';
    this.wantedBadgeEl.style.cssText = 'font-size: 8px; font-weight: 900; letter-spacing: 0.07em; padding: 1px 5px; border-radius: 4px; background: rgba(255,59,74,0.22); border: 1px solid rgba(255,59,74,0.55); color: #ff6b78; white-space: nowrap;';
    wantedHeadRow.append(this.wantedBarLabel, this.wantedBadgeEl);

    this.wantedUnitsEl = document.createElement('div');
    this.wantedUnitsEl.style.cssText = 'font-size: 9px; font-weight: 700; color: #cbd5e1; margin-bottom: 4px; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;';
    const [evRow, evFill] = this.makeBar('#56c8ff', '#192a38', 5);
    this.wantedBarFill = evFill;
    this.wantedBarWrap.append(wantedHeadRow, this.wantedUnitsEl, evRow);

    this.missionCard = document.createElement('div');
    this.missionCard.style.cssText = `
      display: none;
      width: 248px;
      background: rgba(12, 16, 24, 0.94);
      border: 1px solid rgba(255, 202, 58, 0.45);
      border-radius: 8px;
      padding: 8px 10px;
      pointer-events: auto;
      box-shadow: 0 6px 20px rgba(0,0,0,0.48);
    `;
    const mHead = document.createElement('div');
    mHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;';
    const mTitleGroup = document.createElement('div');
    mTitleGroup.style.cssText = 'display:flex;align-items:center;gap:5px;min-width:0;flex:1;';
    this.missionAiBadgeEl = document.createElement('span');
    this.missionAiBadgeEl.textContent = 'AI';
    this.missionAiBadgeEl.style.cssText =
      'display:none;font-size:8px;font-weight:900;letter-spacing:0.06em;color:#f3e8ff;background:rgba(147,51,234,0.42);border:1px solid rgba(192,132,252,0.7);padding:1px 4px;border-radius:3px;flex-shrink:0;';
    this.missionTitleEl = document.createElement('div');
    this.missionTitleEl.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:0.06em;color:#ffd23f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    mTitleGroup.append(this.missionAiBadgeEl, this.missionTitleEl);
    const mCancel = this.makeMiniBtn('✕', callbacks.onCancelContract);
    mCancel.title = 'Anuluj kontrakt';
    mCancel.style.padding = '1px 5px';
    mCancel.style.fontSize = '9px';
    mHead.append(mTitleGroup, mCancel);
    this.missionObjEl = document.createElement('div');
    this.missionObjEl.style.cssText = 'font-size:11px;font-weight:600;color:#eef2f7;margin-top:3px;line-height:1.28;';
    this.missionStagesEl = document.createElement('div');
    this.missionStagesEl.style.cssText = 'display:none;flex-direction:column;gap:2.5px;margin-top:6px;padding-top:5px;border-top:1px solid rgba(255,255,255,0.1);';
    this.missionBonusCondEl = document.createElement('div');
    this.missionBonusCondEl.style.cssText = 'display:none;font-size:9px;font-weight:700;color:#d8b4fe;margin-top:5px;padding-top:4px;border-top:1px dashed rgba(192,132,252,0.28);line-height:1.28;';
    this.missionMetaEl = document.createElement('div');
    this.missionMetaEl.style.cssText = 'font-size:11px;font-weight:800;color:#5ee68a;margin-top:4px;font-variant-numeric:tabular-nums;';
    const [mTrack, mFill] = this.makeBar('#ff42cb', '#2a1830', 5);
    this.missionBarWrap = mTrack;
    this.missionBarFill = mFill;
    this.missionBarWrap.style.marginTop = '5px';
    this.missionBarWrap.style.display = 'none';
    this.missionCard.append(mHead, this.missionObjEl, this.missionStagesEl, this.missionBonusCondEl, this.missionMetaEl, this.missionBarWrap);

    // Dynamic Mission Passed / Itemized Rewards Overlay Card
    this.missionRewardCard = document.createElement('div');
    this.missionRewardCard.style.cssText = `
      display: none;
      position: fixed;
      top: 76px;
      left: 50%;
      transform: translateX(-50%);
      width: 318px;
      background: rgba(10, 14, 22, 0.96);
      border: 1.5px solid rgba(94, 230, 138, 0.72);
      border-top: 3px solid #5ee68a;
      border-radius: 10px;
      padding: 12px 14px;
      pointer-events: auto;
      z-index: 48;
      box-shadow: 0 14px 36px rgba(0,0,0,0.72);
      font-family: system-ui, -apple-system, sans-serif;
    `;
    this.missionRewardBodyEl = document.createElement('div');
    this.missionRewardCard.appendChild(this.missionRewardBodyEl);
    this.missionRewardCard.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-mract]') as HTMLButtonElement | null;
      if (!btn) return;
      e.stopPropagation();
      btn.blur();
      const act = btn.getAttribute('data-mract');
      if (act === 'close') {
        callbacks.onDismissMissionReward?.();
      } else if (act === 'newai') {
        callbacks.onDismissMissionReward?.();
        callbacks.onQuickLaunchGeminiMission?.();
      }
    });
    this.root.appendChild(this.missionRewardCard);

    // Bottom-center Cinematic Story Radio / Dialogue Subtitle Box
    this.storyDialogueWrap = document.createElement('div');
    this.storyDialogueWrap.style.cssText = `
      display: none;
      position: fixed;
      bottom: 84px;
      left: 50%;
      transform: translateX(-50%);
      width: min(560px, calc(100vw - 440px));
      min-width: 280px;
      background: rgba(11, 15, 23, 0.92);
      border: 1px solid rgba(255, 159, 28, 0.45);
      border-left: 4px solid #ff9f1c;
      border-radius: 8px;
      padding: 8px 13px;
      pointer-events: none;
      z-index: 44;
      box-shadow: 0 10px 28px rgba(0,0,0,0.62);
    `;
    this.storyDialogueSpeakerEl = document.createElement('div');
    this.storyDialogueSpeakerEl.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:0.09em;color:#ff9f1c;margin-bottom:2px;';
    this.storyDialogueLineEl = document.createElement('div');
    this.storyDialogueLineEl.style.cssText = 'font-size:12px;font-weight:600;color:#f1f5f9;line-height:1.35;';
    this.storyDialogueWrap.append(this.storyDialogueSpeakerEl, this.storyDialogueLineEl);
    this.root.appendChild(this.storyDialogueWrap);

    this.stuntBadgeEl = document.createElement('div');
    this.stuntBadgeEl.style.cssText = `
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #67d6ff;
      background: rgba(12, 16, 24, 0.84);
      border: 1px solid rgba(103, 214, 255, 0.35);
      border-radius: 6px;
      padding: 4px 8px;
      font-variant-numeric: tabular-nums;
    `;
    this.stuntBadgeEl.textContent = 'SKOKI: 0/8';

    // Live Online Player List & Active Cooperative Heist Crew HUD (docked cleanly under topRight)
    this.mpRosterWrap = document.createElement('div');
    this.mpRosterWrap.id = 'mp-online-roster-hud';
    this.mpRosterWrap.style.cssText = `
      width: 248px;
      background: rgba(10, 14, 22, 0.90);
      border: 1px solid rgba(38, 230, 255, 0.42);
      border-radius: 8px;
      padding: 6px 8px;
      pointer-events: auto;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.52);
      display: flex;
      flex-direction: column;
      gap: 5px;
    `;
    const rosterHead = document.createElement('div');
    rosterHead.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:5px;';
    const rosterLeft = document.createElement('div');
    rosterLeft.style.cssText = 'display:flex;align-items:center;gap:5px;min-width:0;';
    this.mpRosterDotEl = document.createElement('span');
    this.mpRosterDotEl.style.cssText = 'width:7px;height:7px;border-radius:50%;background:#5ee68a;box-shadow:0 0 7px #5ee68a;flex-shrink:0;';
    this.mpRosterCountEl = document.createElement('span');
    this.mpRosterCountEl.textContent = 'ONLINE (1)';
    this.mpRosterCountEl.style.cssText = 'font-size:9.5px;font-weight:900;letter-spacing:0.08em;color:#e2e8f0;white-space:nowrap;';
    this.mpRosterRoomEl = document.createElement('span');
    this.mpRosterRoomEl.textContent = 'GLOBAL';
    this.mpRosterRoomEl.style.cssText = 'font-size:7.5px;font-weight:900;letter-spacing:0.06em;padding:1px 4px;border-radius:3px;background:rgba(94,230,138,0.16);border:1px solid rgba(94,230,138,0.45);color:#5ee68a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:68px;';
    rosterLeft.append(this.mpRosterDotEl, this.mpRosterCountEl, this.mpRosterRoomEl);

    const rosterBtns = document.createElement('div');
    rosterBtns.style.cssText = 'display:flex;align-items:center;gap:3px;flex-shrink:0;';
    const rosterGangsBtn = document.createElement('button');
    rosterGangsBtn.textContent = 'GANGI';
    rosterGangsBtn.title = 'Otwórz panel gangów online [F4]';
    rosterGangsBtn.style.cssText = 'padding:2px 5px;border-radius:4px;border:1px solid rgba(255,94,196,0.55);background:rgba(255,94,196,0.16);color:#ff8ed4;font-size:7.5px;font-weight:900;cursor:pointer;';
    rosterGangsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      rosterGangsBtn.blur();
      this.openMultiplayerTab('gangs');
    });
    this.mpRosterToggleBtn = document.createElement('button');
    this.mpRosterToggleBtn.textContent = '−';
    this.mpRosterToggleBtn.title = 'Zwiń / rozwiń listę graczy online';
    this.mpRosterToggleBtn.style.cssText = 'width:18px;height:18px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:rgba(24,32,46,0.9);color:#cbd5e1;font-size:10px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;';
    this.mpRosterToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.mpRosterToggleBtn.blur();
      this.mpRosterCollapsed = !this.mpRosterCollapsed;
      this.mpRosterToggleBtn.textContent = this.mpRosterCollapsed ? '+' : '−';
      this.mpRosterBodyEl.style.display = this.mpRosterCollapsed ? 'none' : 'flex';
    });
    rosterBtns.append(rosterGangsBtn, this.mpRosterToggleBtn);
    rosterHead.append(rosterLeft, rosterBtns);

    this.mpRosterBodyEl = document.createElement('div');
    this.mpRosterBodyEl.style.cssText = 'display:flex;flex-direction:column;gap:4px;max-height:215px;overflow-y:auto;';
    this.mpRosterBodyEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-ract]') as HTMLButtonElement | null;
      if (!btn) return;
      e.stopPropagation();
      btn.blur();
      const act = btn.getAttribute('data-ract');
      const val = btn.getAttribute('data-rval') ?? '';
      if (act === 'gps') {
        const [gx, gz] = val.split(',').map(Number);
        if (Number.isFinite(gx) && Number.isFinite(gz)) callbacks.onSetWaypoint({ x: gx, z: gz });
      } else if (act === 'joinHeist') {
        callbacks.onMpHeistJoin?.(this.mpSelectedRole);
      } else if (act === 'openHeist') {
        this.openMultiplayerTab('heist');
      } else if (act === 'openGangs') {
        this.openMultiplayerTab('gangs');
      } else if (act === 'copyInvite') {
        callbacks.onMpCopyInvite?.();
      }
    });
    this.mpRosterWrap.append(rosterHead, this.mpRosterBodyEl);

    topRight.append(this.starsEl, this.cashEl, barsBox, this.stuntBadgeEl, this.wantedBarWrap, this.missionCard, this.mpRosterWrap);
    this.root.appendChild(topRight);

    // TOP-CENTER: Illegal Street Race Neon HUD (timer, position, checkpoint progress & split bonus)
    this.raceHudWrap = document.createElement('div');
    this.raceHudWrap.style.cssText = `
      display: none;
      position: fixed;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      min-width: 280px;
      padding: 8px 14px 9px;
      border-radius: 10px;
      background: linear-gradient(135deg, rgba(16, 10, 32, 0.92), rgba(10, 22, 36, 0.92));
      border: 1.5px solid rgba(38, 230, 255, 0.72);
      box-shadow: 0 10px 28px rgba(0,0,0,0.58), 0 0 22px rgba(38,230,255,0.22);
      pointer-events: none;
      z-index: 30;
      font-family: system-ui, -apple-system, sans-serif;
    `;
    const rTop = document.createElement('div');
    rTop.style.cssText = 'display:flex;align-items:baseline;justify-content:space-between;gap:16px;';
    this.racePosEl = document.createElement('div');
    this.racePosEl.style.cssText = 'font-size:20px;font-weight:900;color:#ffcf48;letter-spacing:0.04em;font-variant-numeric:tabular-nums;text-shadow:0 0 12px rgba(255,207,72,0.45);';
    this.raceTimerEl = document.createElement('div');
    this.raceTimerEl.style.cssText = 'font-size:26px;font-weight:900;color:#26e6ff;letter-spacing:0.02em;font-variant-numeric:tabular-nums;text-shadow:0 0 14px rgba(38,230,255,0.45);';
    this.raceCpEl = document.createElement('div');
    this.raceCpEl.style.cssText = 'font-size:13px;font-weight:800;color:#ff66c4;letter-spacing:0.06em;font-variant-numeric:tabular-nums;';
    rTop.append(this.racePosEl, this.raceTimerEl, this.raceCpEl);
    this.raceMetaEl = document.createElement('div');
    this.raceMetaEl.style.cssText = 'display:flex;justify-content:space-between;font-size:10px;font-weight:700;color:#b8c7dc;letter-spacing:0.08em;margin-top:2px;font-variant-numeric:tabular-nums;';
    const [raceTrack, raceFill] = this.makeBar('#26e6ff', '#162038', 5);
    this.raceProgressFill = raceFill;
    raceTrack.style.marginTop = '5px';
    this.raceSplitBadgeEl = document.createElement('div');
    this.raceSplitBadgeEl.style.cssText = `
      display: none;
      margin-top: 4px;
      text-align: center;
      font-size: 12px;
      font-weight: 900;
      color: #5ee68a;
      letter-spacing: 0.1em;
      text-shadow: 0 0 10px rgba(94,230,138,0.65);
    `;
    this.raceHudWrap.append(rTop, this.raceMetaEl, raceTrack, this.raceSplitBadgeEl);
    this.root.appendChild(this.raceHudWrap);

    // Big 3-2-1-START Launch Countdown Flash
    this.raceCountdownEl = document.createElement('div');
    this.raceCountdownEl.style.cssText = `
      display: none;
      position: fixed;
      top: 32%;
      left: 50%;
      transform: translate(-50%, -50%);
      font-size: 92px;
      font-weight: 900;
      letter-spacing: 0.06em;
      color: #ffcf48;
      text-shadow: 0 0 28px rgba(255,66,203,0.9), 0 6px 0 rgba(12,10,26,0.95);
      pointer-events: none;
      z-index: 42;
      font-style: italic;
    `;
    this.root.appendChild(this.raceCountdownEl);

    // Sleek Public Transit HUD Pill (shown when riding/driving Tram or Elevated Metro)
    this.transitHudWrap = document.createElement('div');
    this.transitHudWrap.style.cssText = `
      display: none;
      position: fixed;
      top: 18px;
      left: 50%;
      transform: translateX(-50%);
      padding: 7px 14px;
      border-radius: 9px;
      background: rgba(12, 16, 28, 0.9);
      border: 1.5px solid #ff4fa8;
      box-shadow: 0 8px 24px rgba(0,0,0,0.52);
      pointer-events: none;
      z-index: 28;
      text-align: center;
      min-width: 240px;
    `;
    this.transitTitleEl = document.createElement('div');
    this.transitTitleEl.style.cssText = 'font-size:12px;font-weight:900;letter-spacing:0.1em;color:#ff4fa8;';
    this.transitStopEl = document.createElement('div');
    this.transitStopEl.style.cssText = 'font-size:10px;font-weight:700;color:#dce7f5;margin-top:2px;letter-spacing:0.05em;';
    this.transitSpeedEl = document.createElement('div');
    this.transitSpeedEl.style.cssText = 'font-size:11px;font-weight:800;color:#5ee68a;margin-top:2px;font-variant-numeric:tabular-nums;';
    this.transitHudWrap.append(this.transitTitleEl, this.transitStopEl, this.transitSpeedEl);
    this.root.appendChild(this.transitHudWrap);

    // Synced Multiplayer Street Race Top-Center Pill
    this.mpRacePill = document.createElement('div');
    this.mpRacePill.style.cssText = `
      display: none;
      position: fixed;
      top: 56px;
      left: 50%;
      transform: translateX(-50%);
      width: 310px;
      padding: 8px 12px;
      border-radius: 9px;
      background: rgba(10, 14, 24, 0.92);
      border: 1.5px solid #26e6ff;
      box-shadow: 0 8px 26px rgba(0,0,0,0.6);
      pointer-events: none;
      z-index: 30;
    `;
    this.mpRacePillTitle = document.createElement('div');
    this.mpRacePillTitle.style.cssText = 'font-size:11px;font-weight:900;letter-spacing:0.08em;color:#26e6ff;display:flex;justify-content:space-between;';
    this.mpRacePillSub = document.createElement('div');
    this.mpRacePillSub.style.cssText = 'font-size:10px;font-weight:700;color:#e2e8f0;margin-top:3px;';
    const mpRaceBar = document.createElement('div');
    mpRaceBar.style.cssText = 'height:5px;border-radius:3px;background:#1a2232;overflow:hidden;margin-top:5px;';
    this.mpRacePillFill = document.createElement('div');
    this.mpRacePillFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#26e6ff,#ff42cb);';
    mpRaceBar.appendChild(this.mpRacePillFill);
    this.mpRacePill.append(this.mpRacePillTitle, this.mpRacePillSub, mpRaceBar);
    this.root.appendChild(this.mpRacePill);

    // Synced Multiplayer Crew Heist Top-Center Pill
    this.mpHeistPill = document.createElement('div');
    this.mpHeistPill.style.cssText = `
      display: none;
      position: fixed;
      top: 56px;
      left: 50%;
      transform: translateX(-50%);
      width: 320px;
      padding: 8px 12px;
      border-radius: 9px;
      background: rgba(12, 16, 26, 0.92);
      border: 1.5px solid #ffcf48;
      box-shadow: 0 8px 26px rgba(0,0,0,0.6);
      pointer-events: none;
      z-index: 30;
    `;
    this.mpHeistPillTitle = document.createElement('div');
    this.mpHeistPillTitle.style.cssText = 'font-size:11px;font-weight:900;letter-spacing:0.08em;color:#ffcf48;display:flex;justify-content:space-between;';
    this.mpHeistPillSub = document.createElement('div');
    this.mpHeistPillSub.style.cssText = 'font-size:10px;font-weight:700;color:#f1f5f9;margin-top:3px;';
    this.mpHeistPillCrew = document.createElement('div');
    this.mpHeistPillCrew.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;margin-top:4px;';
    const mpHeistBar = document.createElement('div');
    mpHeistBar.style.cssText = 'height:5px;border-radius:3px;background:#1a2232;overflow:hidden;margin-top:5px;';
    this.mpHeistPillFill = document.createElement('div');
    this.mpHeistPillFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#ffcf48,#3dff9e);';
    mpHeistBar.appendChild(this.mpHeistPillFill);
    this.mpHeistPill.append(this.mpHeistPillTitle, this.mpHeistPillSub, this.mpHeistPillCrew, mpHeistBar);
    this.root.appendChild(this.mpHeistPill);

    // TOP-CENTER: Live Online Gang Turf Control & Safehouse Domination Banner
    this.mpTurfPill = document.createElement('div');
    this.mpTurfPill.style.cssText = `
      display: none;
      position: fixed;
      top: 56px;
      left: 50%;
      transform: translateX(-50%);
      width: 340px;
      padding: 7px 11px;
      border-radius: 9px;
      background: rgba(11, 16, 28, 0.93);
      border: 1.5px solid #38bdf8;
      box-shadow: 0 8px 24px rgba(0,0,0,0.58);
      pointer-events: none;
      z-index: 29;
    `;
    this.mpTurfPillTitle = document.createElement('div');
    this.mpTurfPillTitle.style.cssText = 'font-size:10.5px;font-weight:900;letter-spacing:0.06em;color:#fff;display:flex;justify-content:space-between;align-items:center;gap:6px;';
    this.mpTurfPillSub = document.createElement('div');
    this.mpTurfPillSub.style.cssText = 'font-size:9.5px;font-weight:700;color:#cbd5e1;margin-top:2px;display:flex;justify-content:space-between;gap:6px;';
    this.mpTurfPillMeta = document.createElement('div');
    this.mpTurfPillMeta.style.cssText = 'font-size:8.5px;font-weight:800;color:#94a3b8;margin-top:3px;display:flex;flex-wrap:wrap;gap:4px;';
    const mpTurfBar = document.createElement('div');
    mpTurfBar.style.cssText = 'height:5px;border-radius:3px;background:#1a2232;overflow:hidden;margin-top:5px;';
    this.mpTurfPillFill = document.createElement('div');
    this.mpTurfPillFill.style.cssText = 'height:100%;width:0%;background:#38bdf8;transition:width 0.25s linear;';
    mpTurfBar.appendChild(this.mpTurfPillFill);
    this.mpTurfPill.append(this.mpTurfPillTitle, this.mpTurfPillSub, this.mpTurfPillMeta, mpTurfBar);
    this.root.appendChild(this.mpTurfPill);

    // BOTTOM-LEFT: Interactive Vice City Neon Radar Minimap (real-time player, streets, neighborhoods & traffic)
    this.mapShell = document.createElement('div');
    this.mapShell.style.cssText = `
      position: absolute;
      bottom: 16px;
      left: 16px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
      pointer-events: none;
      z-index: 26;
    `;

    this.mapGpsEl = document.createElement('div');
    this.mapGpsEl.style.cssText = `
      display: none;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #ff9ce8;
      background: linear-gradient(90deg, rgba(22, 11, 42, 0.94) 0%, rgba(12, 16, 34, 0.88) 100%);
      border-left: 3px solid #ff2ec4;
      border-top: 1px solid rgba(38, 230, 255, 0.28);
      padding: 3px 10px;
      border-radius: 3px;
      white-space: nowrap;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6), 0 0 12px rgba(255, 46, 196, 0.24);
      font-variant-numeric: tabular-nums;
    `;

    this.mapHoverTipEl = document.createElement('div');
    this.mapHoverTipEl.style.cssText = `
      display: none;
      font-size: 9.5px;
      font-weight: 800;
      letter-spacing: 0.07em;
      color: #8bf7ff;
      background: rgba(15, 9, 30, 0.94);
      border-left: 3px solid #26e6ff;
      border-right: 1px solid rgba(255, 46, 196, 0.35);
      padding: 3px 9px;
      border-radius: 3px;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.56);
      font-variant-numeric: tabular-nums;
      pointer-events: none;
    `;

    const mapFrame = document.createElement('div');
    mapFrame.style.cssText = `
      position: relative;
      display: flex;
      align-items: center;
      pointer-events: none;
    `;

    this.mapWrap = document.createElement('div');
    this.mapWrap.style.cssText = `
      position: relative;
      width: 204px;
      height: 204px;
      border-radius: 50%;
      overflow: hidden;
      border: 3px solid #ff2ec4;
      box-shadow: 0 0 0 1.5px rgba(38, 230, 255, 0.72), 0 6px 14px rgba(0, 0, 0, 0.58);
      background: #120b24;
      pointer-events: auto;
      cursor: crosshair;
      contain: layout style paint;
      transform: translateZ(0);
      transition: width 0.18s ease, height 0.18s ease, border-radius 0.18s ease;
    `;
    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.width = MINIMAP_BACKING_SIZE;
    this.minimapCanvas.height = MINIMAP_BACKING_SIZE;
    this.minimapCanvas.style.cssText = 'width: 100%; height: 100%; display: block;';
    this.minimapCtx = this.minimapCanvas.getContext('2d', { alpha: false })!;
    this.mapWrap.append(this.minimapCanvas);

    // Compact Vice City neon rim controls alongside the radar bezel (Orientation, Zoom +/-, Expand, Clear GPS)
    const mapControls = document.createElement('div');
    mapControls.style.cssText = `
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-left: 7px;
      pointer-events: auto;
    `;
    const makeRimBtn = (label: string, title: string, onClick: () => void): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.title = title;
      btn.style.cssText = `
        width: 25px;
        height: 25px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.02em;
        color: #f8e8ff;
        background: rgba(18, 11, 36, 0.92);
        border: 1px solid rgba(255, 46, 196, 0.45);
        border-radius: 5px;
        cursor: pointer;
        padding: 0;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.55);
        transition: border-color 0.14s ease, color 0.14s ease, transform 0.12s ease;
      `;
      btn.addEventListener('mouseenter', () => {
        btn.style.borderColor = '#26e6ff';
        btn.style.color = '#7cf7ff';
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.borderColor = btn === this.mapOrientBtn && this.mapNorthUp
          ? 'rgba(38, 230, 255, 0.8)'
          : btn === this.mapClearGpsBtn && this.lastMapGpsHasWp
            ? 'rgba(255, 46, 196, 0.9)'
            : 'rgba(255, 46, 196, 0.45)';
        btn.style.color = btn === this.mapOrientBtn && this.mapNorthUp
          ? '#26e6ff'
          : btn === this.mapClearGpsBtn && this.lastMapGpsHasWp
            ? '#ff7de0'
            : '#f8e8ff';
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      return btn;
    };

    this.mapOrientBtn = makeRimBtn('H', 'Przełącz radar: Kierunek / Północ w górę', () => {
      this.mapNorthUp = !this.mapNorthUp;
      this.mapOrientBtn.textContent = this.mapNorthUp ? 'N' : 'H';
      this.mapOrientBtn.style.color = this.mapNorthUp ? '#26e6ff' : '#f8e8ff';
      this.mapOrientBtn.style.borderColor = this.mapNorthUp
        ? 'rgba(38, 230, 255, 0.8)'
        : 'rgba(255, 46, 196, 0.45)';
      this.lastMinimapDrawMs = 0;
    });
    const zoomInBtn = makeRimBtn('+', 'Przybliż radar', () => {
      this.mapZoom = Math.min(1.85, this.mapZoom + 0.18);
      this.lastMinimapDrawMs = 0;
    });
    const zoomOutBtn = makeRimBtn('−', 'Oddal radar', () => {
      this.mapZoom = Math.max(0.22, this.mapZoom - 0.18);
      this.lastMinimapDrawMs = 0;
    });
    const expandBtn = makeRimBtn('M', 'Rozwiń / zwiń interaktywną mapę [M]', () => {
      this.toggleMapExpanded();
    });
    this.mapClearGpsBtn = makeRimBtn('✕', 'Wyczyść punkt GPS', () => {
      callbacks.onSetWaypoint(null);
      this.lastMinimapDrawMs = 0;
    });
    this.mapClearGpsBtn.style.opacity = '0.35';
    mapControls.append(this.mapOrientBtn, zoomInBtn, zoomOutBtn, expandBtn, this.mapClearGpsBtn);
    mapFrame.append(this.mapWrap, mapControls);

    // Vice City Art Deco neighborhood header + street & live radar caption beneath minimap
    this.mapCaptionEl = document.createElement('div');
    this.mapCaptionEl.style.cssText = `
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 5px 11px 5px 10px;
      min-width: 204px;
      max-width: 280px;
      background: linear-gradient(90deg, rgba(20, 10, 38, 0.92) 0%, rgba(11, 14, 28, 0.74) 100%);
      border-left: 3px solid #ff2ec4;
      border-bottom: 1px solid rgba(38, 230, 255, 0.32);
      border-radius: 3px;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55);
      pointer-events: none;
    `;

    this.mapDistrictEl = document.createElement('div');
    this.mapDistrictEl.textContent = 'OCEAN DRIVE';
    this.mapDistrictEl.style.cssText = `
      font-size: 11.5px;
      font-weight: 900;
      font-style: italic;
      letter-spacing: 0.12em;
      color: #ff77e1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-shadow: 0 1px 0 rgba(0, 0, 0, 0.85);
    `;

    this.mapStreetEl = document.createElement('div');
    this.mapStreetEl.textContent = 'OCEAN DRIVE × PALM BAY';
    this.mapStreetEl.style.cssText = `
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: #c8f6ff;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.75);
    `;

    this.mapRadarStatusEl = document.createElement('div');
    this.mapRadarStatusEl.textContent = '0 RUCH · M MAPA';
    this.mapRadarStatusEl.style.cssText = `
      font-size: 8.5px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: #a99bc9;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.75);
    `;

    this.mapCaptionEl.append(this.mapDistrictEl, this.mapStreetEl, this.mapRadarStatusEl);
    this.mapShell.append(this.mapHoverTipEl, this.mapGpsEl, mapFrame, this.mapCaptionEl);

    // Helper: map client pointer position on minimap canvas to world (x, z) respecting zoom & heading-up rotation
    const mapClientToWorld = (clientX: number, clientY: number, s: HudSnapshot): { x: number; z: number } => {
      const rect = this.mapWrap.getBoundingClientRect();
      const dxPx = ((clientX - rect.left) / rect.width - 0.5) * 360;
      const dyPx = ((clientY - rect.top) / rect.height - 0.5) * 360;
      const speedZoom = this.mapExpanded
        ? 1.0
        : Math.max(0.66, 1.0 - Math.min(1, s.speedKmh / 195) * 0.30);
      const scale = this.mapZoom * (this.mapExpanded ? 0.38 : 1.62 * speedZoom);
      const isNorthLocked = this.mapExpanded || this.mapNorthUp;
      const rotUndo = isNorthLocked ? 0 : -(this.mapSmoothedYaw - Math.PI);
      const cosR = Math.cos(rotUndo);
      const sinR = Math.sin(rotUndo);
      const worldDx = (dxPx * cosR - dyPx * sinR) / scale;
      const worldDz = (dxPx * sinR + dyPx * cosR) / scale;
      return { x: s.playerX + worldDx, z: s.playerZ + worldDz };
    };

    const placeOrSnapWaypoint = (wx: number, wz: number, s: HudSnapshot) => {
      // Snap cleanly onto nearby mission marker when clicked directly
      for (const mc of s.missionContracts) {
        if (Math.hypot(mc.startX - wx, mc.startZ - wz) < 24) {
          callbacks.onSetWaypoint({ x: mc.startX, z: mc.startZ });
          return;
        }
      }
      // Snap cleanly onto any rival/owned gang territory zone clicked directly
      for (const tr of (s.territoryBlips ?? [])) {
        if (Math.hypot(tr.x - wx, tr.z - wz) <= Math.max(tr.radius + 8, 28)) {
          callbacks.onSetWaypoint({ x: tr.x, z: tr.z });
          return;
        }
      }
      // Snap cleanly onto rooftop helipad elevators
      for (const hp of (s.heliportBlips ?? [])) {
        if (Math.hypot(hp.x - wx, hp.z - wz) < 26 || Math.hypot(hp.padX - wx, hp.padZ - wz) < 24) {
          callbacks.onSetWaypoint({ x: hp.x, z: hp.z });
          return;
        }
      }
      if (s.waypoint && Math.hypot(s.waypoint.x - wx, s.waypoint.z - wz) < 22) {
        callbacks.onSetWaypoint(null);
      } else {
        callbacks.onSetWaypoint({ x: wx, z: wz });
      }
      this.lastMinimapDrawMs = 0;
    };

    this.mapWrap.addEventListener('click', (e) => {
      e.stopPropagation();
      const s = this.lastSnapshot;
      if (!this.mapExpanded) {
        if (e.shiftKey && s) {
          const w = mapClientToWorld(e.clientX, e.clientY, s);
          placeOrSnapWaypoint(w.x, w.z, s);
          return;
        }
        this.toggleMapExpanded();
        return;
      }
      if (!s) return;
      const w = mapClientToWorld(e.clientX, e.clientY, s);
      placeOrSnapWaypoint(w.x, w.z, s);
    });
    this.mapWrap.addEventListener('mousemove', (e) => {
      const s = this.lastSnapshot;
      if (!s) return;
      if (!this.mapExpanded && !e.shiftKey) {
        if (this.mapHoverWorld) {
          this.mapHoverWorld = null;
          this.mapHoverTipEl.style.display = 'none';
        }
        return;
      }
      const w = mapClientToWorld(e.clientX, e.clientY, s);
      this.mapHoverWorld = w;
      const distM = Math.round(Math.hypot(w.x - s.playerX, w.z - s.playerZ));
      const dName = getDistrictName(w.x, w.z);
      this.mapHoverTipEl.textContent = `${dName} · ${distM}m · KLIKNIJ GPS`;
      this.mapHoverTipEl.style.display = 'block';
    });
    this.mapWrap.addEventListener('mouseleave', () => {
      this.mapHoverWorld = null;
      this.mapHoverTipEl.style.display = 'none';
    });
    this.mapWrap.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const s = this.lastSnapshot;
      if (s?.waypoint) {
        callbacks.onSetWaypoint(null);
        this.lastMinimapDrawMs = 0;
      } else {
        this.toggleMapExpanded();
      }
    });
    this.mapWrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.mapZoom = Math.max(0.2, Math.min(1.85, this.mapZoom - e.deltaY * 0.0008));
      this.lastMinimapDrawMs = 0;
    }, { passive: false });
    this.root.appendChild(this.mapShell);

    // Classic Vice City Neighborhood Arrival Banner (fades in smoothly when crossing district lines)
    this.districtBannerEl = document.createElement('div');
    this.districtBannerEl.style.cssText = `
      position: absolute;
      bottom: 92px;
      right: 26px;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 2px;
      pointer-events: none;
      opacity: 0;
      transform: translateY(8px);
      transition: opacity 0.32s ease, transform 0.32s ease;
      z-index: 25;
    `;
    this.districtBannerTitleEl = document.createElement('div');
    this.districtBannerTitleEl.style.cssText = `
      font-size: 24px;
      font-weight: 900;
      font-style: italic;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #ff6be0;
      text-shadow: 0 2px 0 #1b0a33, 0 0 18px rgba(255, 46, 196, 0.72), 2px 3px 10px rgba(0, 0, 0, 0.88);
      line-height: 1.05;
    `;
    this.districtBannerSubEl = document.createElement('div');
    this.districtBannerSubEl.style.cssText = `
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #6df5ff;
      text-shadow: 0 1px 0 #091326, 0 0 12px rgba(38, 230, 255, 0.65);
    `;
    this.districtBannerEl.append(this.districtBannerTitleEl, this.districtBannerSubEl);
    this.root.appendChild(this.districtBannerEl);

    // Center Dynamic Aiming Crosshair + Hitmarker X
    this.crosshairEl = document.createElement('div');
    this.crosshairEl.style.cssText = `
      display: none;
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 48px;
      height: 48px;
      pointer-events: none;
      z-index: 42;
    `;
    const chDot = document.createElement('div');
    chDot.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      width: 4px;
      height: 4px;
      background: #ffca3a;
      border-radius: 50%;
      box-shadow: 0 0 6px rgba(0,0,0,0.85);
      transform: translate(-50%, -50%);
    `;
    this.crosshairEl.appendChild(chDot);

    // 4 dynamic spread ticks (top, right, bottom, left)
    const tickDefs = [
      'top: 50%; left: 50%; width: 2px; height: 8px; transform-origin: center;',
      'top: 50%; left: 50%; width: 8px; height: 2px; transform-origin: center;',
      'top: 50%; left: 50%; width: 2px; height: 8px; transform-origin: center;',
      'top: 50%; left: 50%; width: 8px; height: 2px; transform-origin: center;',
    ];
    this.crosshairTicks = tickDefs.map((css) => {
      const t = document.createElement('div');
      t.style.cssText = `position:absolute;${css};background:rgba(255,255,255,0.92);border-radius:2px;box-shadow:0 0 4px rgba(0,0,0,0.8);transition:background 0.08s ease;`;
      this.crosshairEl.appendChild(t);
      return t;
    });

    // Hitmarker X overlay
    this.crosshairHitX = document.createElement('div');
    this.crosshairHitX.style.cssText = `
      display: none;
      position: absolute;
      inset: 0;
      pointer-events: none;
    `;
    this.crosshairHitX.innerHTML = `
      <svg viewBox="0 0 48 48" width="48" height="48">
        <path d="M12 12 L19 19 M36 12 L29 19 M12 36 L19 29 M36 36 L29 29" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
      </svg>
    `;
    this.crosshairEl.appendChild(this.crosshairHitX);
    this.root.appendChild(this.crosshairEl);

    // Floating 3D->2D Combat Target Lock-On Bracket
    this.targetReticleEl = document.createElement('div');
    this.targetReticleEl.style.cssText = `
      display: none;
      position: absolute;
      transform: translate(-50%, -50%);
      pointer-events: none;
      z-index: 41;
      text-align: center;
    `;
    const bracketBox = document.createElement('div');
    bracketBox.style.cssText = `
      width: 46px;
      height: 46px;
      margin: 0 auto 4px auto;
      position: relative;
    `;
    bracketBox.innerHTML = `
      <svg viewBox="0 0 46 46" width="46" height="46" style="display:block;filter:drop-shadow(0 0 5px rgba(0,0,0,0.85))">
        <path d="M2 13 V2 H13 M33 2 H44 V13 M2 33 V44 H13 M33 44 H44 V33" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/>
      </svg>
    `;
    this.targetLabelEl = document.createElement('div');
    this.targetLabelEl.style.cssText = `
      font-size: 9px;
      font-weight: 900;
      letter-spacing: 0.08em;
      color: #fff;
      text-shadow: 0 1px 4px rgba(0,0,0,0.95);
      white-space: nowrap;
      margin-bottom: 2px;
    `;
    const targetHpTrack = document.createElement('div');
    targetHpTrack.style.cssText = `
      width: 58px;
      height: 4px;
      margin: 0 auto 2px auto;
      background: rgba(12,16,24,0.85);
      border: 1px solid rgba(255,255,255,0.24);
      border-radius: 3px;
      overflow: hidden;
    `;
    this.targetHpFill = document.createElement('div');
    this.targetHpFill.style.cssText = `width:100%;height:100%;background:#ff4d4d;transition:width 0.08s linear;`;
    targetHpTrack.appendChild(this.targetHpFill);
    this.targetDistEl = document.createElement('div');
    this.targetDistEl.style.cssText = `
      font-size: 9px;
      font-weight: 800;
      color: #ffca3a;
      text-shadow: 0 1px 4px rgba(0,0,0,0.95);
      font-variant-numeric: tabular-nums;
    `;
    this.targetReticleEl.append(this.targetLabelEl, targetHpTrack, bracketBox, this.targetDistEl);
    this.root.appendChild(this.targetReticleEl);

    // Weapon Inventory & Dynamic GTA-Style Ammo Counter HUD (bottom-right, right above speedometer!)
    this.weaponWrap = document.createElement('div');
    this.weaponWrap.style.cssText = `
      position: absolute;
      bottom: 184px;
      right: 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: rgba(10, 14, 22, 0.90);
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 11px;
      padding: 8px 10px;
      min-width: 312px;
      max-width: 416px;
      pointer-events: auto;
      box-shadow: 0 8px 24px rgba(0,0,0,0.52);
      transition: border-color 0.08s ease, box-shadow 0.08s ease;
    `;

    // Top Dynamic Ammo Display: Weapon Silhouette + Name/Mode + Live Bullet Pips + Large Digital Ammo Readout
    this.ammoHeroRow = document.createElement('div');
    this.ammoHeroRow.style.cssText = `
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 5px 7px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.09);
      transition: border-color 0.08s ease, background 0.08s ease;
    `;
    this.ammoIconEl = document.createElement('div');
    this.ammoIconEl.style.cssText = `
      width: 46px;
      height: 28px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
      background: rgba(8, 12, 20, 0.85);
      border: 1px solid rgba(255, 202, 58, 0.35);
      padding: 3px 4px;
      transition: transform 0.06s ease, box-shadow 0.08s ease, border-color 0.08s ease;
    `;
    const ammoMid = document.createElement('div');
    ammoMid.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;';
    const ammoTitleLine = document.createElement('div');
    ammoTitleLine.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:5px;';
    this.ammoEl = document.createElement('div');
    this.ammoEl.style.cssText = `font-size:11px;font-weight:900;letter-spacing:0.04em;color:#ffca3a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
    this.ammoEl.textContent = 'FISTS';
    this.ammoModeTagEl = document.createElement('div');
    this.ammoModeTagEl.style.cssText = `
      font-size: 8px;
      font-weight: 900;
      letter-spacing: 0.08em;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(255,255,255,0.08);
      color: #94a3b8;
      white-space: nowrap;
      flex-shrink: 0;
    `;
    this.ammoModeTagEl.textContent = 'MELEE';
    ammoTitleLine.append(this.ammoEl, this.ammoModeTagEl);

    this.ammoPipsEl = document.createElement('div');
    this.ammoPipsEl.style.cssText = 'display:flex;align-items:center;gap:2px;height:6px;width:100%;overflow:hidden;';
    ammoMid.append(ammoTitleLine, this.ammoPipsEl);

    const ammoDigitsWrap = document.createElement('div');
    ammoDigitsWrap.style.cssText = `
      display: flex;
      align-items: baseline;
      gap: 3px;
      flex-shrink: 0;
      padding-left: 6px;
      border-left: 1px solid rgba(255,255,255,0.12);
      transition: transform 0.06s ease;
    `;
    this.ammoCountEl = document.createElement('div');
    this.ammoCountEl.style.cssText = `
      font-size: 21px;
      font-weight: 900;
      line-height: 1;
      color: #ffca3a;
      font-variant-numeric: tabular-nums;
      text-shadow: 0 2px 8px rgba(0,0,0,0.65);
      transition: transform 0.06s ease, color 0.1s ease;
    `;
    this.ammoCountEl.textContent = '∞';
    this.ammoMagEl = document.createElement('div');
    this.ammoMagEl.style.cssText = `
      font-size: 10px;
      font-weight: 800;
      color: #94a3b8;
      font-variant-numeric: tabular-nums;
    `;
    this.ammoMagEl.textContent = '';
    ammoDigitsWrap.append(this.ammoCountEl, this.ammoMagEl);
    this.ammoHeroRow.append(this.ammoIconEl, ammoMid, ammoDigitsWrap);

    const wRow = document.createElement('div');
    wRow.style.cssText = `display:grid;grid-template-columns:repeat(9, minmax(0, 1fr));gap:3px;`;
    ALL_WEAPONS.forEach((wid) => {
      const cfg = WEAPON_PRESETS[wid];
      const b = document.createElement('button');
      b.textContent = wid === 'unarmed' ? '1:✋' : `${cfg.key}:${cfg.shortName}`;
      b.title = `${cfg.name} [${cfg.key}]`;
      b.style.cssText = `
        padding: 4px 2px;
        font-size: 8.5px;
        font-weight: 800;
        border-radius: 5px;
        border: 1px solid rgba(255,255,255,0.18);
        background: rgba(32,40,54,0.85);
        color: #dce4f0;
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        line-height: 1.15;
      `;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        (e.currentTarget as HTMLButtonElement | null)?.blur();
        callbacks.onSelectWeapon(wid);
      });
      this.weaponBtns[wid] = b;
      wRow.appendChild(b);
    });
    const ammoRow = document.createElement('div');
    ammoRow.style.cssText = `display:flex;justify-content:space-between;align-items:center;gap:6px;`;
    const ammoHintLbl = document.createElement('div');
    ammoHintLbl.style.cssText = 'font-size:8.5px;font-weight:800;letter-spacing:0.06em;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    ammoHintLbl.textContent = '[1-9] WYBÓR • [LPM] STRZAŁ • [R] PRZEŁADUJ';
    const wActWrap = document.createElement('div');
    wActWrap.style.cssText = 'display:flex;gap:4px;align-items:center;flex-shrink:0;';
    const swapBtn = document.createElement('button');
    this.quickSwapBtn = swapBtn;
    swapBtn.textContent = '⇄ [`]';
    swapBtn.title = 'Szybka zamiana na poprzednią broń [` / ŚPM]';
    swapBtn.style.cssText = `
      background: rgba(62, 198, 255, 0.16);
      color: #7dd3fc;
      border: 1px solid rgba(62, 198, 255, 0.45);
      border-radius: 4px;
      font-size: 9px;
      font-weight: 800;
      padding: 2px 5px;
      cursor: pointer;
    `;
    swapBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      (e.currentTarget as HTMLButtonElement | null)?.blur();
      const prev = this.lastSnapshot?.previousWeapon;
      if (prev && prev !== this.lastSnapshot?.weapon) {
        callbacks.onSelectWeapon(prev);
      } else {
        callbacks.onSelectWeapon(this.lastSnapshot?.weapon === 'smg' ? 'pistol' : 'smg');
      }
    });
    const wheelBtn = document.createElement('button');
    wheelBtn.textContent = 'KOŁO [TAB]';
    wheelBtn.title = 'Otwórz koło wyboru broni [TAB]';
    wheelBtn.style.cssText = `
      background: rgba(255, 202, 58, 0.16);
      color: #ffca3a;
      border: 1px solid rgba(255, 202, 58, 0.48);
      border-radius: 4px;
      font-size: 9px;
      font-weight: 800;
      padding: 2px 5px;
      cursor: pointer;
    `;
    wheelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      (e.currentTarget as HTMLButtonElement | null)?.blur();
      this.toggleWeaponWheel();
    });
    const relBtn = document.createElement('button');
    relBtn.textContent = 'R';
    relBtn.title = 'Przeładuj / uzupełnij [R]';
    relBtn.style.cssText = `
      background: rgba(255,255,255,0.12);
      color: #fff;
      border: 1px solid rgba(255,255,255,0.22);
      border-radius: 4px;
      font-size: 10px;
      font-weight: 800;
      padding: 1px 6px;
      cursor: pointer;
    `;
    relBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      (e.currentTarget as HTMLButtonElement | null)?.blur();
      callbacks.onReload();
    });
    wActWrap.append(swapBtn, wheelBtn, relBtn);
    ammoRow.append(ammoHintLbl, wActWrap);
    const [rTrack, rFill] = this.makeBar('#ffca3a', '#1e2736', 4);
    this.reloadTrack = rTrack;
    this.reloadFill = rFill;
    this.reloadTrack.style.display = 'none';
    this.weaponWrap.append(this.ammoHeroRow, this.reloadTrack, wRow, ammoRow);
    this.root.appendChild(this.weaponWrap);

    // INTERACTIVE 3D WEAPON SELECTION WHEEL OVERLAY (Hold/Tap [TAB], flick/hover, drag-inspect 3D model, scroll, click, or 1–9)
    this.wheelOverlay = document.createElement('div');
    this.wheelOverlay.id = 'gta-weapon-wheel';
    this.wheelOverlay.style.cssText = `
      display: none;
      position: absolute;
      inset: 0;
      background: radial-gradient(circle at center, rgba(6, 12, 24, 0.72) 0%, rgba(4, 10, 22, 0.64) 56%, rgba(14, 30, 56, 0.56) 100%);
      box-shadow: inset 0 0 110px rgba(38, 180, 255, 0.16);
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      pointer-events: auto;
      z-index: 80;
    `;
    const wheelHeader = document.createElement('div');
    wheelHeader.style.cssText = `
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: center;
      max-width: min(560px, 94vw);
      pointer-events: none;
    `;
    const wheelModeBadge = document.createElement('div');
    this.wheelModeBadge = wheelModeBadge;
    wheelModeBadge.style.cssText = `
      padding: 4px 12px;
      border-radius: 6px;
      background: rgba(10, 16, 28, 0.9);
      border: 1px solid rgba(255, 202, 58, 0.55);
      color: #ffca3a;
      font-size: 10px;
      font-weight: 900;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55);
    `;
    wheelModeBadge.textContent = 'ARSENAŁ PIESZY • PISTOLET • SMG • RPG-7 • KIJ';

    const slowMoWrap = document.createElement('div');
    slowMoWrap.style.cssText = `
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 4px 10px;
      border-radius: 6px;
      background: rgba(8, 22, 36, 0.92);
      border: 1px solid rgba(62, 198, 255, 0.62);
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
    `;
    this.wheelSlowMoText = document.createElement('span');
    this.wheelSlowMoText.textContent = 'SLOW-MO 0.18×';
    this.wheelSlowMoText.style.cssText =
      'font-size: 9.5px; font-weight: 900; letter-spacing: 0.11em; color: #67e8f9; font-variant-numeric: tabular-nums; white-space: nowrap;';
    const [smTrack, smFill] = this.makeBar('#3ec6ff', 'rgba(255,255,255,0.12)', 5);
    smTrack.style.width = '56px';
    this.wheelSlowMoFill = smFill;
    this.wheelSlowMoFill.style.width = '18%';
    slowMoWrap.append(this.wheelSlowMoText, smTrack);

    this.wheelCustomToggleBtn = document.createElement('button');
    this.wheelCustomToggleBtn.textContent = '⚙ DOSTOSUJ';
    this.wheelCustomToggleBtn.style.cssText = `
      pointer-events: auto;
      padding: 4px 10px;
      border-radius: 6px;
      background: rgba(16, 24, 40, 0.92);
      border: 1px solid rgba(192, 132, 252, 0.58);
      color: #e9d5ff;
      font-size: 9.5px;
      font-weight: 900;
      letter-spacing: 0.08em;
      cursor: pointer;
    `;
    this.wheelCustomToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.wheelCustomOpen = !this.wheelCustomOpen;
      this.wheelCustomDrawer.style.display = this.wheelCustomOpen ? 'flex' : 'none';
      this.wheelCustomToggleBtn.style.background = this.wheelCustomOpen
        ? 'rgba(168, 85, 247, 0.36)'
        : 'rgba(16, 24, 40, 0.92)';
    });

    wheelHeader.append(wheelModeBadge, slowMoWrap, this.wheelCustomToggleBtn);
    this.wheelOverlay.appendChild(wheelHeader);

    // Inline customizable weapon wheel drawer (presets, reorder, visibility toggles, theme accent)
    this.wheelCustomDrawer = document.createElement('div');
    this.wheelCustomDrawer.style.cssText = `
      display: none;
      flex-direction: column;
      gap: 6px;
      width: min(560px, 94vw);
      padding: 8px 10px;
      border-radius: 10px;
      background: rgba(10, 14, 26, 0.96);
      border: 1px solid rgba(192, 132, 252, 0.55);
      box-shadow: 0 10px 28px rgba(0,0,0,0.68);
      pointer-events: auto;
      z-index: 84;
    `;
    this.loadWheelCustomPrefs();
    const wheelPresetRow = document.createElement('div');
    wheelPresetRow.style.cssText = 'display:flex;align-items:center;gap:5px;flex-wrap:wrap;';
    const presetLbl = document.createElement('span');
    presetLbl.textContent = 'ZESTAW:';
    presetLbl.style.cssText = 'font-size:8px;font-weight:900;color:#cbd5e1;letter-spacing:0.08em;';
    wheelPresetRow.appendChild(presetLbl);
    const wheelPresets: Array<{ label: string; ids: WeaponId[] }> = [
      { label: 'WSZYSTKIE (9)', ids: WEAPON_WHEEL_SLOTS.map((s) => s.id) },
      { label: 'CIĘŻKI (M4/RPG/SMG)', ids: ['rifle', 'rpg', 'smg', 'shotgun', 'grenade'] },
      { label: 'ULICZNY', ids: ['pistol', 'smg', 'rifle', 'katana', 'bat'] },
      { label: 'Z AUTA', ids: ['pistol', 'smg', 'grenade'] },
    ];
    for (const pr of wheelPresets) {
      const b = document.createElement('button');
      b.textContent = pr.label;
      b.style.cssText = 'font-size:8px;font-weight:900;padding:3px 7px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#f1f5f9;cursor:pointer;';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const rest = WEAPON_WHEEL_SLOTS.map((s) => s.id).filter((id) => !pr.ids.includes(id));
        this.wheelOrder = [...pr.ids, ...rest];
        this.wheelEnabled = new Set(pr.ids);
        if (!this.wheelEnabled.has(this.wheelHovered)) this.wheelHovered = pr.ids[0];
        this.applyWheelCustomLayout();
      });
      wheelPresetRow.appendChild(b);
    }
    const moveLeftBtn = document.createElement('button');
    moveLeftBtn.textContent = '◄';
    moveLeftBtn.title = 'Przesuń wybraną broń w lewo';
    moveLeftBtn.style.cssText = 'margin-left:auto;font-size:9px;font-weight:900;padding:2px 7px;border-radius:4px;border:1px solid rgba(56,189,248,0.5);background:rgba(56,189,248,0.14);color:#7dd3fc;cursor:pointer;';
    moveLeftBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.moveHoveredWheelSlot(-1);
    });
    const moveRightBtn = document.createElement('button');
    moveRightBtn.textContent = '►';
    moveRightBtn.title = 'Przesuń wybraną broń w prawo';
    moveRightBtn.style.cssText = 'font-size:9px;font-weight:900;padding:2px 7px;border-radius:4px;border:1px solid rgba(56,189,248,0.5);background:rgba(56,189,248,0.14);color:#7dd3fc;cursor:pointer;';
    moveRightBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.moveHoveredWheelSlot(1);
    });
    wheelPresetRow.append(moveLeftBtn, moveRightBtn);

    const slotRow = document.createElement('div');
    slotRow.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;';
    for (const sp of WEAPON_WHEEL_SLOTS) {
      const tb = document.createElement('button');
      tb.textContent = WEAPON_PRESETS[sp.id].shortName;
      tb.style.cssText = 'font-size:8px;font-weight:900;padding:3px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.08);color:#fff;cursor:pointer;';
      tb.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.wheelEnabled.has(sp.id)) {
          if (this.wheelEnabled.size <= 3) return; // keep at least 3 slots active
          this.wheelEnabled.delete(sp.id);
          if (this.wheelHovered === sp.id) {
            const first = this.wheelOrder.find((id) => this.wheelEnabled.has(id));
            if (first) this.wheelHovered = first;
          }
        } else {
          this.wheelEnabled.add(sp.id);
        }
        this.applyWheelCustomLayout();
      });
      this.wheelSlotToggles[sp.id] = tb;
      slotRow.appendChild(tb);
    }

    const themeRow = document.createElement('div');
    themeRow.style.cssText = 'display:flex;align-items:center;gap:5px;';
    const themeLbl = document.createElement('span');
    themeLbl.textContent = 'KOLOR KOŁA:';
    themeLbl.style.cssText = 'font-size:8px;font-weight:900;color:#cbd5e1;letter-spacing:0.08em;';
    themeRow.appendChild(themeLbl);
    const wheelThemes = ['#ffca3a', '#ff5ec4', '#3ec6ff', '#5ee68a', '#ff4d5a'];
    for (const col of wheelThemes) {
      const sw = document.createElement('button');
      sw.style.cssText = `width:18px;height:14px;border-radius:3px;border:1.5px solid rgba(255,255,255,0.65);background:${col};cursor:pointer;padding:0;`;
      sw.addEventListener('click', (e) => {
        e.stopPropagation();
        this.wheelCustomAccent = col;
        this.applyWheelCustomLayout();
      });
      themeRow.appendChild(sw);
    }
    const resetWheelBtn = document.createElement('button');
    resetWheelBtn.textContent = 'RESETUJ';
    resetWheelBtn.style.cssText = 'margin-left:auto;font-size:8px;font-weight:900;padding:2px 7px;border-radius:4px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.06);color:#cbd5e1;cursor:pointer;';
    resetWheelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.wheelOrder = WEAPON_WHEEL_SLOTS.map((s) => s.id);
      this.wheelEnabled = new Set(this.wheelOrder);
      this.wheelCustomAccent = null;
      this.applyWheelCustomLayout();
    });
    themeRow.appendChild(resetWheelBtn);
    this.wheelCustomDrawer.append(wheelPresetRow, slotRow, themeRow);
    this.wheelOverlay.appendChild(this.wheelCustomDrawer);
    const wheelBox = document.createElement('div');
    this.wheelBox = wheelBox;
    wheelBox.style.cssText = `
      position: relative;
      width: min(560px, 86vw);
      height: min(560px, 72vh);
      user-select: none;
      transform: scale(0.92);
      opacity: 0;
      transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.14s ease;
    `;

    const wheelStage = document.createElement('div');
    wheelStage.style.cssText = 'position: absolute; inset: 0;';
    wheelBox.appendChild(wheelStage);

    this.wheel3d = new WeaponWheel3D(wheelStage, {
      onHover: (id) => this.setWheelHover(id),
      onSelect: (id) => {
        this.wheelHovered = id;
        this.closeWeaponWheel(true);
      },
      onCloseOutside: () => this.closeWeaponWheel(true),
    });

    const wStepDeg = 360 / WEAPON_WHEEL_SLOTS.length;

    WEAPON_WHEEL_SLOTS.forEach((spec, idx) => {
      const deg = -90 + idx * wStepDeg;
      const rad = (deg * Math.PI) / 180;
      // Outer rim hotkey badge (percentage positioning scales cleanly with responsive wheelBox)
      const kxPct = 50 + Math.cos(rad) * 44.5;
      const kyPct = 50 + Math.sin(rad) * 44.5;
      const keyBadge = document.createElement('div');
      keyBadge.textContent = spec.key;
      keyBadge.style.cssText = `
        position: absolute;
        left: ${kxPct}%;
        top: ${kyPct}%;
        transform: translate(-50%, -50%);
        width: 19px;
        height: 19px;
        border-radius: 50%;
        background: rgba(8, 12, 20, 0.92);
        border: 1.5px solid ${spec.accent}88;
        color: ${spec.accent};
        font-size: 9.5px;
        font-weight: 900;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        box-shadow: 0 2px 8px rgba(0,0,0,0.65);
        transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
      `;
      this.wheelKeyBadges[spec.id] = keyBadge;
      wheelBox.appendChild(keyBadge);

      // Perimeter label & ammo pill positioned just outside the 3D weapon model so it never blocks the 3D mesh
      const lxPct = 50 + Math.cos(rad) * 38.2;
      const lyPct = 50 + Math.sin(rad) * 38.2;
      const card = document.createElement('div');
      card.style.cssText = `
        position: absolute;
        left: ${lxPct}%;
        top: ${lyPct}%;
        transform: translate(-50%, -50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        padding: 3px 7px;
        border-radius: 6px;
        background: rgba(8, 12, 22, 0.78);
        border: 1px solid rgba(255,255,255,0.14);
        pointer-events: auto;
        cursor: pointer;
        color: #f1f5f9;
        text-align: center;
        text-shadow: 0 2px 6px rgba(0,0,0,0.9);
        transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), color 0.12s ease, border-color 0.12s ease, background 0.12s ease;
      `;
      card.addEventListener('pointerenter', () => this.setWheelHover(spec.id));
      card.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.wheelHovered = spec.id;
        this.closeWeaponWheel(true);
      });
      const catTag = document.createElement('div');
      catTag.textContent = spec.cat;
      catTag.style.cssText = `font-size: 6.5px; font-weight: 900; letter-spacing: 0.1em; color: ${spec.accent}; opacity: 0.9;`;
      const iconBox = document.createElement('div');
      iconBox.style.cssText = 'width: 30px; height: 15px; display: flex; align-items: center; justify-content: center; opacity: 0.95;';
      iconBox.innerHTML = getWeaponSilhouetteSvg(spec.id, spec.accent);
      const lbl = document.createElement('div');
      lbl.textContent = spec.label;
      lbl.style.cssText = 'font-size: 8.5px; font-weight: 900; letter-spacing: 0.05em; white-space: nowrap;';
      const ammoTxt = document.createElement('div');
      ammoTxt.style.cssText = 'font-size: 8.5px; font-weight: 900; color: #ffca3a; font-variant-numeric: tabular-nums;';
      const ammoBarTrack = document.createElement('div');
      ammoBarTrack.style.cssText = 'width: 50px; height: 3px; border-radius: 2px; background: rgba(255,255,255,0.16); overflow: hidden;';
      const ammoBarFill = document.createElement('div');
      ammoBarFill.style.cssText = `height: 100%; width: 100%; background: ${spec.accent}; transition: width 0.12s ease;`;
      ammoBarTrack.appendChild(ammoBarFill);
      const isDriveBy = !!WEAPON_PRESETS[spec.id].driveBy;
      const dbBadge = document.createElement('div');
      dbBadge.style.cssText = `
        font-size: 6.5px;
        font-weight: 900;
        letter-spacing: 0.08em;
        padding: 1px 4px;
        border-radius: 3px;
        background: ${isDriveBy ? 'rgba(52, 211, 153, 0.22)' : 'rgba(148, 163, 184, 0.18)'};
        border: 1px solid ${isDriveBy ? 'rgba(52, 211, 153, 0.7)' : 'rgba(148, 163, 184, 0.35)'};
        color: ${isDriveBy ? '#5eead4' : '#94a3b8'};
        display: ${isDriveBy ? 'block' : 'none'};
      `;
      dbBadge.textContent = isDriveBy ? 'Z AUTA' : 'PIESZO';
      this.wheelAmmoEls[spec.id] = ammoTxt;
      this.wheelAmmoFills[spec.id] = ammoBarFill;
      this.wheelDriveByBadges[spec.id] = dbBadge;
      this.wheelCards[spec.id] = card;
      card.append(catTag, iconBox, lbl, ammoTxt, ammoBarTrack, dbBadge);
      wheelBox.appendChild(card);
    });

    // Bottom Inspector Card (leaves center 3D weapon pedestal 100% open & draggable!)
    const hub = document.createElement('div');
    this.wheelHub = hub;
    hub.style.cssText = `
      width: min(540px, 92vw);
      background: rgba(10, 15, 25, 0.94);
      border: 1.5px solid rgba(255, 202, 58, 0.65);
      border-radius: 12px;
      padding: 10px 14px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.72);
      display: flex;
      flex-direction: column;
      gap: 7px;
      pointer-events: auto;
    `;

    // Category quick-switch pills + Quick Swap button
    const quickBar = document.createElement('div');
    quickBar.style.cssText = 'display: flex; align-items: center; gap: 5px; flex-wrap: wrap;';
    const quickSpecs: Array<{ label: string; wid: WeaponId; accent: string }> = [
      { label: 'KIJ [2]', wid: 'bat', accent: '#3ec6ff' },
      { label: 'KATANA [3]', wid: 'katana', accent: '#3ec6ff' },
      { label: 'PISTOLET [4]', wid: 'pistol', accent: '#ffca3a' },
      { label: 'SMG [5]', wid: 'smg', accent: '#ffca3a' },
      { label: 'STRZELBA [6]', wid: 'shotgun', accent: '#ff9f43' },
      { label: 'KARABIN [7]', wid: 'rifle', accent: '#ff9f43' },
      { label: 'RPG-7 [8]', wid: 'rpg', accent: '#ff4d5a' },
      { label: 'GRANAT [9]', wid: 'grenade', accent: '#ff6b35' },
    ];
    this.wheelQuickCatBtns = [];
    for (const qs of quickSpecs) {
      const qb = document.createElement('button');
      qb.textContent = qs.label;
      qb.style.cssText = `
        background: rgba(255,255,255,0.06);
        color: #cbd5e1;
        border: 1px solid rgba(255,255,255,0.16);
        border-radius: 5px;
        font-size: 8.5px;
        font-weight: 900;
        letter-spacing: 0.06em;
        padding: 3px 7px;
        cursor: pointer;
      `;
      qb.addEventListener('mouseenter', () => this.setWheelHover(qs.wid));
      qb.addEventListener('click', (e) => {
        e.stopPropagation();
        this.wheelHovered = qs.wid;
        this.closeWeaponWheel(true);
      });
      this.wheelQuickCatBtns.push({ btn: qb, wid: qs.wid, accent: qs.accent });
      quickBar.appendChild(qb);
    }
    this.wheelQuickSwapBtn = document.createElement('button');
    this.wheelQuickSwapBtn.textContent = '⇄ ZAMIEŃ [`]';
    this.wheelQuickSwapBtn.style.cssText = `
      margin-left: auto;
      background: rgba(62, 198, 255, 0.14);
      color: #7dd3fc;
      border: 1px solid rgba(62, 198, 255, 0.45);
      border-radius: 5px;
      font-size: 8.5px;
      font-weight: 900;
      letter-spacing: 0.06em;
      padding: 3px 8px;
      cursor: pointer;
    `;
    this.wheelQuickSwapBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const prev = this.lastSnapshot?.previousWeapon;
      this.wheelHovered = prev && prev !== this.lastSnapshot?.weapon ? prev : 'smg';
      this.closeWeaponWheel(true);
    });
    quickBar.appendChild(this.wheelQuickSwapBtn);

    const hubTop = document.createElement('div');
    hubTop.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;';
    const hubTitles = document.createElement('div');
    hubTitles.style.cssText = 'display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap;';
    this.wheelHubCat = document.createElement('div');
    this.wheelHubCat.style.cssText =
      'font-size: 9px; font-weight: 900; letter-spacing: 0.12em; color: #3ec6ff; padding: 2px 6px; border-radius: 4px; background: rgba(62, 198, 255, 0.14); border: 1px solid rgba(62, 198, 255, 0.35);';
    this.wheelHubName = document.createElement('div');
    this.wheelHubName.style.cssText = 'font-size: 14px; font-weight: 900; letter-spacing: 0.05em; color: #ffffff;';
    this.wheelHubAmmo = document.createElement('div');
    this.wheelHubAmmo.style.cssText =
      'font-size: 11px; font-weight: 900; color: #ffca3a; font-variant-numeric: tabular-nums;';
    hubTitles.append(this.wheelHubCat, this.wheelHubName, this.wheelHubAmmo);

    const hubActions = document.createElement('div');
    hubActions.style.cssText = 'display: flex; align-items: center; gap: 6px;';
    const previewSfxBtn = document.createElement('button');
    previewSfxBtn.textContent = '🔊 TEST DŹWIĘKU';
    previewSfxBtn.title = 'Odsłuchaj dźwięk broni';
    previewSfxBtn.style.cssText = `
      background: rgba(62, 198, 255, 0.16);
      color: #7dd3fc;
      border: 1px solid rgba(62, 198, 255, 0.52);
      border-radius: 6px;
      font-size: 9.5px;
      font-weight: 900;
      letter-spacing: 0.06em;
      padding: 4px 9px;
      cursor: pointer;
    `;
    previewSfxBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.wheelPreviewCb?.(this.wheelHovered);
    });
    const reloadWheelBtn = document.createElement('button');
    this.wheelReloadBtn = reloadWheelBtn;
    reloadWheelBtn.textContent = '↻ PRZEŁADUJ [R]';
    reloadWheelBtn.title = 'Przeładuj broń [R]';
    reloadWheelBtn.style.cssText = `
      background: rgba(94, 230, 138, 0.14);
      color: #5ee68a;
      border: 1px solid rgba(94, 230, 138, 0.48);
      border-radius: 6px;
      font-size: 9.5px;
      font-weight: 900;
      letter-spacing: 0.06em;
      padding: 4px 8px;
      cursor: pointer;
    `;
    reloadWheelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.wheelSelectCb(this.wheelHovered);
      callbacks.onReload();
      this.refreshWheelVisuals();
    });
    const equipBtn = document.createElement('button');
    equipBtn.textContent = 'WYBIERZ [ENTER]';
    equipBtn.style.cssText = `
      background: rgba(255, 202, 58, 0.2);
      color: #ffca3a;
      border: 1px solid rgba(255, 202, 58, 0.65);
      border-radius: 6px;
      font-size: 9.5px;
      font-weight: 900;
      letter-spacing: 0.06em;
      padding: 4px 10px;
      cursor: pointer;
    `;
    equipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeWeaponWheel(true);
    });
    hubActions.append(previewSfxBtn, reloadWheelBtn, equipBtn);
    hubTop.append(hubTitles, hubActions);

    const statsRow = document.createElement('div');
    statsRow.style.cssText = 'display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; align-items: center;';
    const makeStatLine = (label: string, color: string): [HTMLDivElement, HTMLDivElement, HTMLSpanElement] => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display: flex; align-items: center; gap: 6px;';
      const l = document.createElement('span');
      l.textContent = label;
      l.style.cssText = 'font-size: 8.5px; font-weight: 900; color: #94a3b8; width: 25px; text-align: left;';
      const [tr, fl] = this.makeBar(color, '#1b2434', 5);
      const val = document.createElement('span');
      val.textContent = '0';
      val.style.cssText = 'font-size: 8.5px; font-weight: 900; color: #e2e8f0; min-width: 24px; text-align: right; font-variant-numeric: tabular-nums;';
      wrap.append(l, tr, val);
      return [wrap, fl, val];
    };
    const [dmgRow, dmgFill, dmgVal] = makeStatLine('OBR', '#ff6b6b');
    const [rateRow, rateFill, rateVal] = makeStatLine('SZY', '#ffca3a');
    const [rngRow, rngFill, rngVal] = makeStatLine('ZAS', '#3ec6ff');
    this.wheelStatDmg = dmgFill;
    this.wheelStatRate = rateFill;
    this.wheelStatRng = rngFill;
    this.wheelStatDmgVal = dmgVal;
    this.wheelStatRateVal = rateVal;
    this.wheelStatRngVal = rngVal;
    statsRow.append(dmgRow, rateRow, rngRow);

    const wheelHint = document.createElement('div');
    wheelHint.textContent = 'PRZYTRZYMAJ / KLIKNIJ [TAB] • KÓŁKO / WASD / [1–9] • KLIKNIJ LUB PUŚĆ [TAB] • [`] ZAMIEŃ • [R] PRZEŁADUJ';
    wheelHint.style.cssText = `
      font-size: 8.5px;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: #94a3b8;
      text-align: center;
    `;
    hub.append(quickBar, hubTop, statsRow, wheelHint);

    // Mouse wheel cycling around the 9 circular slots while wheel is open
    this.wheelOverlay.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.cycleWeaponWheel(e.deltaY > 0 ? 1 : -1);
      },
      { passive: false },
    );
    this.wheelOverlay.addEventListener('click', (e) => {
      if (e.target === this.wheelOverlay) this.closeWeaponWheel(true);
    });

    this.wheelOverlay.append(wheelBox, hub);
    this.root.appendChild(this.wheelOverlay);

    // BOTTOM-RIGHT: Speedometer & Nitro
    this.speedWrap = document.createElement('div');
    this.speedWrap.style.cssText = `
      position: absolute;
      bottom: 16px;
      right: 14px;
      background: rgba(12, 16, 24, 0.86);
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 10px;
      padding: 10px 14px;
      min-width: 158px;
      box-shadow: 0 6px 20px rgba(0,0,0,0.45);
    `;
    const speedTop = document.createElement('div');
    speedTop.style.cssText = `display: flex; align-items: baseline; justify-content: space-between; gap: 10px;`;
    this.speedNum = document.createElement('div');
    this.speedNum.style.cssText = `font-size: 34px; font-weight: 900; line-height: 1; font-variant-numeric: tabular-nums;`;
    this.speedNum.textContent = '0';
    const unitCol = document.createElement('div');
    unitCol.style.cssText = `display: flex; flex-direction: column; align-items: flex-end;`;
    this.gearEl = document.createElement('div');
    this.gearEl.style.cssText = `font-size: 13px; font-weight: 800; color: #ffca3a;`;
    this.gearEl.textContent = 'N';
    const unitEl = document.createElement('div');
    unitEl.style.cssText = `font-size: 10px; color: #a7b4c8; font-weight: 700; letter-spacing: 0.08em;`;
    unitEl.textContent = 'KM/H';
    unitCol.append(this.gearEl, unitEl);
    speedTop.append(this.speedNum, unitCol);

    this.carNameEl = document.createElement('div');
    this.carNameEl.style.cssText = `font-size: 11px; font-weight: 700; color: #d5dfed; letter-spacing: 0.08em; margin-top: 4px;`;
    this.carNameEl.textContent = 'INFERNUS GT';

    const rpmTrack = document.createElement('div');
    rpmTrack.style.cssText = `
      width: 100%;
      height: 4px;
      background: rgba(255,255,255,0.1);
      border-radius: 3px;
      overflow: hidden;
      margin-top: 5px;
    `;
    this.rpmFill = document.createElement('div');
    this.rpmFill.style.cssText = `
      width: 14%;
      height: 100%;
      background: linear-gradient(90deg, #3ec6ff 0%, #ffd23f 68%, #ff3b5c 100%);
      border-radius: 3px;
      transition: width 60ms linear;
    `;
    rpmTrack.appendChild(this.rpmFill);

    const nitroLabel = document.createElement('div');
    nitroLabel.style.cssText = `font-size: 9px; font-weight: 700; color: #67d6ff; letter-spacing: 0.1em; margin-top: 5px; margin-bottom: 2px;`;
    nitroLabel.textContent = 'NITRO [SHIFT]';
    const [nRow, nFill] = this.makeBar('#3ec6ff', '#162838', 5);
    this.nitroFill = nFill;
    this.tireRowEl = document.createElement('div');
    this.tireRowEl.style.cssText = 'display:none;align-items:center;gap:4px;margin-top:6px;';
    const tireLbl = document.createElement('span');
    tireLbl.textContent = 'OPONY';
    tireLbl.style.cssText = 'font-size:8px;font-weight:900;color:#ff8c8c;letter-spacing:0.08em;margin-right:2px;';
    this.tireRowEl.appendChild(tireLbl);
    const tireNames = ['PL', 'PP', 'TL', 'TP'];
    this.tireChips = [];
    for (const tn of tireNames) {
      const chip = document.createElement('span');
      chip.textContent = tn;
      chip.style.cssText = 'font-size:8px;font-weight:900;padding:1px 4px;border-radius:3px;border:1px solid rgba(94,230,138,0.45);background:rgba(94,230,138,0.14);color:#5ee68a;';
      this.tireChips.push(chip);
      this.tireRowEl.appendChild(chip);
    }
    this.speedWrap.append(speedTop, this.carNameEl, rpmTrack, nitroLabel, nRow, this.tireRowEl);
    this.root.appendChild(this.speedWrap);

    this.driftBadgeEl = document.createElement('div');
    this.driftBadgeEl.style.cssText = `
      display: none;
      position: absolute;
      bottom: 132px;
      right: 14px;
      background: rgba(14, 18, 28, 0.92);
      border: 1px solid #ffd23f;
      border-radius: 8px;
      padding: 5px 12px;
      font-size: 13px;
      font-weight: 900;
      letter-spacing: 0.08em;
      color: #ffd23f;
      box-shadow: 0 4px 16px rgba(255, 210, 63, 0.32);
      font-variant-numeric: tabular-nums;
      pointer-events: none;
    `;
    this.root.appendChild(this.driftBadgeEl);

    // Arrest progress bar (above bottom center)
    this.bustWrap = document.createElement('div');
    this.bustWrap.style.cssText = `
      display: none;
      position: absolute;
      bottom: 94px;
      left: 50%;
      transform: translateX(-50%);
      width: 240px;
      background: rgba(18, 12, 18, 0.9);
      border: 2px solid #ff4242;
      border-radius: 8px;
      padding: 6px 10px;
      text-align: center;
    `;
    const bustTitle = document.createElement('div');
    bustTitle.textContent = 'POLICJA CIĘ ARESZTUJE!';
    bustTitle.style.cssText = `font-size: 11px; font-weight: 800; letter-spacing: 0.1em; color: #ff6b6b; margin-bottom: 4px;`;
    const [bRow, bFill] = this.makeBar('#ff3b3b', '#331111', 8);
    this.bustFill = bFill;
    this.bustWrap.append(bustTitle, bRow);
    this.root.appendChild(this.bustWrap);

    // Top-center subtle event banner
    this.bannerEl = document.createElement('div');
    this.bannerEl.style.cssText = `
      position: absolute;
      top: 62px;
      left: 50%;
      transform: translateX(-50%);
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.08em;
      padding: 7px 18px;
      border-radius: 6px;
      background: rgba(12, 16, 24, 0.88);
      border: 1px solid rgba(255,255,255,0.2);
      opacity: 0;
      transition: opacity 0.2s ease;
      white-space: nowrap;
    `;
    this.root.appendChild(this.bannerEl);

    // Floating top-center pill for dynamic World Events & Ammu-Nation Range Challenge
    this.eventBadgeEl = document.createElement('div');
    this.eventBadgeEl.style.cssText = `
      position: absolute;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      display: none;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 7px;
      background: rgba(10, 14, 24, 0.92);
      border: 1px solid rgba(255, 202, 58, 0.6);
      color: #f8fafc;
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.06em;
      pointer-events: none;
      white-space: nowrap;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
      z-index: 31;
    `;
    this.root.appendChild(this.eventBadgeEl);

    // Compact Turf War capture bar (top-center beneath banner)
    this.turfWarWrap = document.createElement('div');
    this.turfWarWrap.style.cssText = `
      position: absolute;
      top: 108px;
      left: 50%;
      transform: translateX(-50%);
      display: none;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      min-width: 310px;
      padding: 9px 14px;
      border-radius: 7px;
      background: rgba(11, 16, 24, 0.92);
      border: 1px solid rgba(255,255,255,0.22);
      pointer-events: none;
      box-shadow: 0 8px 24px rgba(0,0,0,0.48);
    `;
    const twTop = document.createElement('div');
    twTop.style.cssText = 'width:100%;display:flex;justify-content:space-between;align-items:center;gap:14px;';
    this.turfWarTitleEl = document.createElement('div');
    this.turfWarTitleEl.style.cssText = 'font-size:11px;font-weight:900;letter-spacing:0.08em;color:#fff;';
    this.turfWarMetaEl = document.createElement('div');
    this.turfWarMetaEl.style.cssText = 'font-size:10px;font-weight:800;color:#d6e2f5;white-space:nowrap;';
    twTop.append(this.turfWarTitleEl, this.turfWarMetaEl);
    const twTrack = document.createElement('div');
    twTrack.style.cssText = 'width:100%;height:7px;border-radius:4px;background:rgba(255,255,255,0.14);overflow:hidden;';
    this.turfWarFillEl = document.createElement('div');
    this.turfWarFillEl.style.cssText = 'height:100%;width:0%;background:#3dff9e;transition:width 0.12s linear;';
    twTrack.appendChild(this.turfWarFillEl);
    this.turfWarPerkEl = document.createElement('div');
    this.turfWarPerkEl.style.cssText = 'width:100%;font-size:9.5px;font-weight:700;letter-spacing:0.05em;color:#b8d4ea;text-align:center;';
    this.turfWarWrap.append(twTop, twTrack, this.turfWarPerkEl);
    this.root.appendChild(this.turfWarWrap);

    // Compact Territory Empire & Active Perks bar (shown on expanded tactical map)
    this.territoryEmpireEl = document.createElement('div');
    this.territoryEmpireEl.style.cssText = `
      position: absolute;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      display: none;
      align-items: center;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      max-width: 72vw;
      padding: 6px 12px;
      border-radius: 6px;
      background: rgba(10, 15, 24, 0.88);
      border: 1px solid rgba(61, 255, 158, 0.42);
      color: #e6fff2;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.06em;
      pointer-events: none;
      z-index: 44;
    `;
    this.root.appendChild(this.territoryEmpireEl);

    // Compact Sky / Parachute / Territory counter badge (top-center when airborne or flying)
    this.skyBadgeEl = document.createElement('div');
    this.skyBadgeEl.style.cssText = `
      position: absolute;
      top: 162px;
      left: 50%;
      transform: translateX(-50%);
      display: none;
      padding: 5px 12px;
      border-radius: 5px;
      background: rgba(9, 17, 28, 0.88);
      border: 1px solid rgba(38, 230, 255, 0.45);
      color: #82efff;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      pointer-events: none;
      white-space: nowrap;
    `;
    this.root.appendChild(this.skyBadgeEl);

    // Cooperative Bank/Casino Heist HUD Panel (drill heat, vault cracking dial & crew status)
    this.heistWrap = document.createElement('div');
    this.heistWrap.style.cssText = `
      position: absolute;
      top: 108px;
      right: 18px;
      display: none;
      flex-direction: column;
      gap: 6px;
      width: 268px;
      padding: 10px 13px;
      border-radius: 8px;
      background: rgba(10, 14, 22, 0.92);
      border: 1px solid rgba(255, 207, 72, 0.65);
      pointer-events: none;
    `;
    this.heistTitleEl = document.createElement('div');
    this.heistTitleEl.style.cssText = 'font-size:11px;font-weight:900;letter-spacing:0.08em;color:#ffcf48;';
    this.heistObjEl = document.createElement('div');
    this.heistObjEl.style.cssText = 'font-size:11px;font-weight:700;color:#f2f6fc;';
    this.heistMetaEl = document.createElement('div');
    this.heistMetaEl.style.cssText = 'font-size:10px;font-weight:800;color:#82efff;';
    const hBarTrack = document.createElement('div');
    hBarTrack.style.cssText = 'width:100%;height:7px;border-radius:4px;background:rgba(255,255,255,0.14);overflow:hidden;';
    this.heistBarFill = document.createElement('div');
    this.heistBarFill.style.cssText = 'height:100%;width:0%;background:#ffcf48;';
    hBarTrack.appendChild(this.heistBarFill);

    this.heistHeatWrap = document.createElement('div');
    this.heistHeatWrap.style.cssText = 'display:none;flex-direction:column;gap:2px;';
    const hLbl = document.createElement('div');
    hLbl.textContent = 'TEMP. WIERTŁA ([R]/[E] CHŁODZENIE)';
    hLbl.style.cssText = 'font-size:9px;font-weight:800;color:#ffaa66;';
    const heatTrack = document.createElement('div');
    heatTrack.style.cssText = 'width:100%;height:6px;border-radius:3px;background:rgba(255,255,255,0.12);overflow:hidden;';
    this.heistHeatFill = document.createElement('div');
    this.heistHeatFill.style.cssText = 'height:100%;width:0%;background:#ff5544;';
    heatTrack.appendChild(this.heistHeatFill);
    this.heistHeatWrap.append(hLbl, heatTrack);

    this.heistDialWrap = document.createElement('div');
    this.heistDialWrap.style.cssText = 'display:none;position:relative;width:100%;height:18px;border-radius:5px;background:#1a2434;border:1px solid rgba(38,230,255,0.45);overflow:hidden;';
    this.heistDialTarget = document.createElement('div');
    this.heistDialTarget.style.cssText = 'position:absolute;top:0;bottom:0;background:rgba(61,255,158,0.62);';
    this.heistDialCursor = document.createElement('div');
    this.heistDialCursor.style.cssText = 'position:absolute;top:0;bottom:0;width:4px;background:#ffffff;box-shadow:0 0 8px #fff;';
    this.heistDialWrap.append(this.heistDialTarget, this.heistDialCursor);

    this.heistWrap.append(
      this.heistTitleEl,
      this.heistObjEl,
      hBarTrack,
      this.heistHeatWrap,
      this.heistDialWrap,
      this.heistMetaEl,
    );
    this.root.appendChild(this.heistWrap);

    // Dynamic Action Prompt + Compact Key Hint Strip at bottom-center
    const bottomCenter = document.createElement('div');
    bottomCenter.style.cssText = `
      position: absolute;
      bottom: 18px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    `;
    this.promptEl = document.createElement('div');
    this.promptEl.style.cssText = `
      display: none;
      font-size: 13px;
      font-weight: 800;
      color: #111;
      background: #ffca3a;
      padding: 6px 14px;
      border-radius: 6px;
      letter-spacing: 0.04em;
      box-shadow: 0 4px 12px rgba(0,0,0,0.45);
      pointer-events: auto;
      cursor: pointer;
    `;
    this.promptEl.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onAction();
    });
    const hints = document.createElement('div');
    this.controlsHintEl = hints;
    hints.style.cssText = `
      font-size: 11px;
      font-weight: 600;
      color: rgba(235, 242, 250, 0.92);
      background: rgba(12, 16, 24, 0.78);
      border: 1px solid rgba(255,255,255,0.14);
      padding: 5px 12px;
      border-radius: 6px;
      max-width: calc(100vw - 380px);
      text-align: center;
      line-height: 1.35;
    `;
    hints.textContent = 'WASD Ruch • E/F Wsiądź/Wysiądź • 1-9 / TAB Broń • C Kamera (1P/3P) • LPM Strzał • PPM / X Celuj • R Przeładuj • Q Radio • M Mapa • Obsługa pada';
    // Live Gang Recruitment & Co-op Activity Ticker Strip (stacked neatly above key hints)
    this.mpTickerWrap = document.createElement('div');
    this.mpTickerWrap.id = 'mp-gang-recruitment-ticker';
    this.mpTickerWrap.style.cssText = `
      display: flex;
      align-items: center;
      gap: 7px;
      width: min(640px, calc(100vw - 440px));
      min-width: 310px;
      background: rgba(10, 14, 24, 0.92);
      border: 1px solid rgba(255, 94, 196, 0.52);
      border-left: 3px solid #ff5ec4;
      border-radius: 7px;
      padding: 4px 8px;
      pointer-events: auto;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55);
    `;
    this.mpTickerBadgeEl = document.createElement('span');
    this.mpTickerBadgeEl.textContent = '● GANGI NA ŻYWO';
    this.mpTickerBadgeEl.style.cssText = 'font-size:8px;font-weight:900;letter-spacing:0.08em;padding:2px 6px;border-radius:4px;background:rgba(255,94,196,0.2);border:1px solid rgba(255,94,196,0.58);color:#ff8ed4;white-space:nowrap;flex-shrink:0;';

    this.mpTickerTextEl = document.createElement('div');
    this.mpTickerTextEl.style.cssText = 'flex:1;min-width:0;font-size:10px;font-weight:700;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

    const tickerControls = document.createElement('div');
    tickerControls.style.cssText = 'display:flex;align-items:center;gap:4px;flex-shrink:0;';
    const makeTickNavBtn = (lbl: string, dir: -1 | 1) => {
      const b = document.createElement('button');
      b.textContent = lbl;
      b.style.cssText = 'width:18px;height:18px;border-radius:4px;border:1px solid rgba(255,255,255,0.18);background:#151d2e;color:#cbd5e1;font-size:9px;font-weight:900;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        b.blur();
        this.mpTickerIndex += dir;
        this.mpTickerLastSwitchMs = performance.now();
        this.mpTickerHash = '';
        if (this.lastSnapshot) this.updateMultiplayerLiveHud(this.lastSnapshot);
      });
      return b;
    };
    const tickPrev = makeTickNavBtn('◀', -1);
    this.mpTickerCounterEl = document.createElement('span');
    this.mpTickerCounterEl.textContent = '1/1';
    this.mpTickerCounterEl.style.cssText = 'font-size:8px;font-weight:800;color:#8fa6c2;font-variant-numeric:tabular-nums;';
    const tickNext = makeTickNavBtn('▶', 1);

    this.mpTickerActionBtn = document.createElement('button');
    this.mpTickerActionBtn.textContent = '★ ZAŁÓŻ GANG';
    this.mpTickerActionBtn.style.cssText = 'padding:3px 8px;border-radius:4px;border:none;background:#ff5ec4;color:#0b111a;font-size:8.5px;font-weight:900;letter-spacing:0.04em;cursor:pointer;white-space:nowrap;';
    this.mpTickerActionBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.mpTickerActionBtn.blur();
      const act = this.mpTickerCurrentAction;
      if (act.kind === 'joinGang' && act.val) callbacks.onMpGangJoin?.(act.val);
      else if (act.kind === 'gangRally') callbacks.onMpGangRally?.();
      else if (act.kind === 'gpsTurf' && Number.isFinite(act.x) && Number.isFinite(act.z)) {
        callbacks.onSetWaypoint({ x: act.x!, z: act.z! });
      } else if (act.kind === 'openTurf') this.openMultiplayerTab('turf');
      else if (act.kind === 'joinHeist') callbacks.onMpHeistJoin?.(this.mpSelectedRole);
      else if (act.kind === 'openHeist') this.openMultiplayerTab('heist');
      else if (act.kind === 'joinRace') callbacks.onMpRaceJoin?.();
      else if (act.kind === 'openRace') this.openMultiplayerTab('race');
      else if (act.kind === 'copyInvite') callbacks.onMpCopyInvite?.();
      else this.openMultiplayerTab('gangs');
    });
    tickerControls.append(tickPrev, this.mpTickerCounterEl, tickNext, this.mpTickerActionBtn);
    this.mpTickerWrap.append(this.mpTickerBadgeEl, this.mpTickerTextEl, tickerControls);

    bottomCenter.append(this.promptEl, this.mpTickerWrap, hints);
    this.root.appendChild(bottomCenter);

    // Touch controls ONLY on touch devices
    if (window.matchMedia('(pointer: coarse)').matches) {
      const touchBar = document.createElement('div');
      touchBar.style.cssText = `
        position: absolute;
        bottom: 64px;
        right: 16px;
        display: flex;
        gap: 8px;
        pointer-events: auto;
      `;
      const leftBtn = this.makeTouchBtn('◀', () => callbacks.onSetControl('a', true), () => callbacks.onSetControl('a', false));
      const rightBtn = this.makeTouchBtn('▶', () => callbacks.onSetControl('d', true), () => callbacks.onSetControl('d', false));
      const gasBtn = this.makeTouchBtn('▲', () => callbacks.onSetControl('w', true), () => callbacks.onSetControl('w', false));
      const brakeBtn = this.makeTouchBtn('▼', () => callbacks.onSetControl('s', true), () => callbacks.onSetControl('s', false));
      const carBtn = this.makeTouchBtn('E', callbacks.onAction, () => {});
      const fireBtn = this.makeTouchBtn('◎', callbacks.onFire, () => {});
      touchBar.append(leftBtn, rightBtn, brakeBtn, gasBtn, fireBtn, carBtn);
      this.root.appendChild(touchBar);
    }

    // BUSTED / WASTED Overlay
    this.overlayEl = document.createElement('div');
    this.overlayEl.style.cssText = `
      display: none;
      position: absolute;
      inset: 0;
      background: rgba(10, 12, 18, 0.72);
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      pointer-events: auto;
    `;
    this.overlayTitle = document.createElement('div');
    this.overlayTitle.style.cssText = `
      font-size: 62px;
      font-weight: 900;
      letter-spacing: 0.14em;
      text-shadow: 0 6px 28px rgba(0,0,0,0.9);
    `;
    this.overlaySub = document.createElement('div');
    this.overlaySub.style.cssText = `
      font-size: 18px;
      font-weight: 600;
      color: #e2e8f0;
    `;
    const restartBtn = document.createElement('button');
    restartBtn.textContent = 'ZAGRAJ PONOWNIE';
    restartBtn.style.cssText = `
      margin-top: 8px;
      background: #ffca3a;
      color: #111;
      border: none;
      padding: 12px 28px;
      border-radius: 8px;
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.08em;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(0,0,0,0.45);
    `;
    restartBtn.addEventListener('click', callbacks.onRestart);
    this.overlayEl.append(this.overlayTitle, this.overlaySub, restartBtn);
    this.root.appendChild(this.overlayEl);

    // Move all gameplay HUD nodes into a single layer so character select hides everything cleanly
    this.gameplayLayer = document.createElement('div');
    this.gameplayLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:50;';
    const existingChildren = Array.from(this.root.children);
    for (const child of existingChildren) {
      this.gameplayLayer.appendChild(child);
    }
    this.root.appendChild(this.gameplayLayer);

    // Dynamic cinematic letterbox bars & corner shot label
    this.cinemaTop = document.createElement('div');
    this.cinemaTop.style.cssText = `
      position: fixed;
      top: 0; left: 0; right: 0;
      height: 7.2vh;
      background: #05070b;
      transform: translateY(-100%);
      transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
      pointer-events: none;
      z-index: 44;
    `;
    this.cinemaBot = document.createElement('div');
    this.cinemaBot.style.cssText = `
      position: fixed;
      bottom: 0; left: 0; right: 0;
      height: 7.2vh;
      background: #05070b;
      transform: translateY(100%);
      transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
      pointer-events: none;
      z-index: 44;
    `;
    this.cinemaTag = document.createElement('div');
    this.cinemaTag.title = 'Kliknij lub naciśnij [F8], aby zmienić ujęcie filmowe';
    this.cinemaTag.style.cssText = `
      position: fixed;
      right: 22px;
      bottom: calc(7.2vh + 10px);
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.16em;
      color: #ffd23f;
      background: rgba(8, 12, 18, 0.86);
      border: 1px solid rgba(255, 210, 63, 0.55);
      padding: 5px 11px;
      border-radius: 4px;
      opacity: 0;
      transition: opacity 0.25s ease;
      pointer-events: none;
      cursor: pointer;
      z-index: 45;
    `;
    this.cinemaTag.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onNextCinematicAngle?.();
    });

    this.actionReplayBtn = document.createElement('button');
    this.actionReplayBtn.textContent = '▶ POWTÓRKA AKCJI [I]';
    this.actionReplayBtn.style.cssText = `
      display: none;
      position: fixed;
      left: 50%;
      bottom: calc(7.2vh + 12px);
      transform: translateX(-50%);
      padding: 7px 14px;
      border-radius: 6px;
      border: 1px solid rgba(255, 72, 118, 0.82);
      background: rgba(14, 10, 22, 0.92);
      color: #ff8ca8;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 0.12em;
      cursor: pointer;
      pointer-events: auto;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.72);
      z-index: 46;
    `;
    this.actionReplayBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actionReplayBtn.blur();
      callbacks.onOpenReplay?.();
    });

    this.root.append(this.cinemaTop, this.cinemaBot, this.cinemaTag, this.actionReplayBtn);

    // Character Selection & Customization Screen (shown before spawning into Los Santos)
    this.charOverlay = document.createElement('div');
    this.charOverlay.id = 'gta-character-select';
    this.charOverlay.style.cssText = `
      display: none;
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 95;
      background: linear-gradient(90deg, rgba(6,9,15,0.68) 0%, rgba(6,9,15,0.12) 34%, rgba(6,9,15,0.08) 64%, rgba(6,9,15,0.72) 100%);
    `;

    // Left floating identity hero title (keeps center 3D character completely unobstructed)
    const leftHero = document.createElement('div');
    leftHero.style.cssText = `
      position: absolute;
      left: 34px;
      top: 34px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-width: 340px;
      pointer-events: none;
    `;
    const heroEyebrow = document.createElement('div');
    heroEyebrow.textContent = 'GRAND THEFT XR • NEON CITY 1986';
    heroEyebrow.style.cssText = 'font-size:11px;font-weight:900;letter-spacing:0.22em;color:#ff5ec4;text-shadow:0 0 12px rgba(255,94,196,0.75), 0 2px 10px rgba(0,0,0,0.9);';
    this.charHeroTitle = document.createElement('div');
    this.charHeroTitle.style.cssText = 'font-size:48px;font-weight:900;line-height:0.95;letter-spacing:0.06em;color:#fff;text-shadow:0 0 18px rgba(255,154,60,0.45), 0 6px 24px rgba(0,0,0,0.85);';
    this.charHeroSub = document.createElement('div');
    this.charHeroSub.style.cssText = 'font-size:14px;font-weight:600;color:#dbe7f7;text-shadow:0 2px 10px rgba(0,0,0,0.9);margin-top:2px;';
    const dragHint = document.createElement('div');
    dragHint.textContent = 'Przeciągnij myszą, aby obrócić podgląd postaci';
    dragHint.style.cssText = 'font-size:11px;font-weight:600;color:rgba(219,231,247,0.78);margin-top:10px;letter-spacing:0.04em;';
    leftHero.append(heroEyebrow, this.charHeroTitle, this.charHeroSub, dragHint);

    // Right sleek customization panel
    const panel = document.createElement('div');
    panel.style.cssText = `
      position: absolute;
      top: 20px;
      right: 20px;
      bottom: 20px;
      width: 346px;
      max-width: calc(100vw - 32px);
      background: rgba(11, 15, 23, 0.94);
      border: 1px solid rgba(255, 210, 63, 0.36);
      border-radius: 12px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: auto;
      box-shadow: 0 20px 50px rgba(0,0,0,0.75);
      overflow: hidden;
    `;
    const pHeader = document.createElement('div');
    pHeader.style.cssText = 'display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:8px;';
    const pHText = document.createElement('div');
    pHText.textContent = 'KREATOR POSTACI';
    pHText.style.cssText = 'font-size:13px;font-weight:900;letter-spacing:0.14em;color:#ffd23f;';
    const randBtn = this.makeMiniBtn('LOSUJ', () => {
      this.currentCharCfg = randomizeCharacter();
      this.renderCharSelectUI();
      this.charChangeCb(cloneCharacterConfig(this.currentCharCfg));
    });
    pHeader.append(pHText, randBtn);

    this.charPanelBody = document.createElement('div');
    this.charPanelBody.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:11px;padding-right:4px;';

    const spawnBtn = document.createElement('button');
    spawnBtn.textContent = 'WEJDŹ DO LOS SANTOS  ▶';
    spawnBtn.style.cssText = `
      width: 100%;
      padding: 13px 16px;
      border-radius: 8px;
      border: none;
      background: linear-gradient(135deg, #ffd23f 0%, #ff9d1c 100%);
      color: #0e1218;
      font-size: 13px;
      font-weight: 900;
      letter-spacing: 0.12em;
      cursor: pointer;
      box-shadow: 0 8px 22px rgba(255, 168, 28, 0.35);
      flex-shrink: 0;
    `;
    spawnBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.spawnCityCb();
    });

    panel.append(pHeader, this.charPanelBody, spawnBtn);
    this.charOverlay.append(leftHero, panel);
    this.root.appendChild(this.charOverlay);
    this.renderCharSelectUI();

    document.body.appendChild(this.root);
  }

  private renderCharSelectUI() {
    const cfg = this.currentCharCfg;
    this.charHeroTitle.textContent = cfg.name;
    this.charHeroSub.textContent = cfg.tagline;
    this.charPanelBody.innerHTML = '';

    const section = (label: string): HTMLDivElement => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const t = document.createElement('div');
      t.textContent = label;
      t.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:0.12em;color:#93a6bf;';
      wrap.appendChild(t);
      return wrap;
    };

    const hexCss = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
    const apply = (patch: Partial<CharacterCustomization>) => {
      this.currentCharCfg = { ...this.currentCharCfg, ...patch };
      this.renderCharSelectUI();
      this.charChangeCb(cloneCharacterConfig(this.currentCharCfg));
    };

    // 1. Skin Presets (3x2 grid)
    const skinSec = section('POSTAĆ / SKIN');
    const skinGrid = document.createElement('div');
    skinGrid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;';
    for (const preset of CHARACTER_SKINS) {
      const active = cfg.skinId === preset.skinId;
      const b = document.createElement('button');
      b.style.cssText = `
        display:flex;flex-direction:column;align-items:center;gap:4px;
        padding:8px 4px;border-radius:7px;cursor:pointer;
        background:${active ? 'rgba(255,210,63,0.18)' : 'rgba(26,33,46,0.88)'};
        border:1px solid ${active ? '#ffd23f' : 'rgba(255,255,255,0.12)'};
        color:${active ? '#ffd23f' : '#e2e8f0'};
      `;
      const dot = document.createElement('div');
      dot.style.cssText = `width:20px;height:20px;border-radius:50%;background:${hexCss(preset.shirtColor)};border:2px solid ${hexCss(preset.accentColor)};`;
      const lbl = document.createElement('span');
      lbl.textContent = preset.name;
      lbl.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:0.06em;';
      b.append(dot, lbl);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.currentCharCfg = cloneCharacterConfig(preset);
        this.renderCharSelectUI();
        this.charChangeCb(cloneCharacterConfig(this.currentCharCfg));
      });
      skinGrid.appendChild(b);
    }
    skinSec.appendChild(skinGrid);
    this.charPanelBody.appendChild(skinSec);

    // 2. Outfit Style
    const outSec = section('STRÓJ');
    const outRow = document.createElement('div');
    outRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;';
    const outfits: Array<{ id: OutfitStyle; label: string }> = [
      { id: 'street', label: 'ULICA' },
      { id: 'jacket', label: 'KURTKA' },
      { id: 'vest', label: 'KAMIZELKA' },
      { id: 'suit', label: 'GARNITUR' },
    ];
    for (const o of outfits) {
      const active = cfg.outfitStyle === o.id;
      const b = document.createElement('button');
      b.textContent = o.label;
      b.style.cssText = `
        padding:6px 2px;border-radius:6px;font-size:9.5px;font-weight:800;cursor:pointer;
        background:${active ? '#ffd23f' : 'rgba(26,33,46,0.9)'};
        color:${active ? '#0e1218' : '#d5dfed'};
        border:1px solid ${active ? '#ffe27a' : 'rgba(255,255,255,0.14)'};
      `;
      b.addEventListener('click', (e) => { e.stopPropagation(); apply({ outfitStyle: o.id, skinId: 'custom' }); });
      outRow.appendChild(b);
    }
    outSec.appendChild(outRow);
    this.charPanelBody.appendChild(outSec);

    // Swatch Row helper
    const makeSwatchRow = (label: string, colors: number[], selected: number, onPick: (c: number) => void) => {
      const sec = section(label);
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
      for (const hex of colors) {
        const active = selected === hex;
        const sw = document.createElement('button');
        sw.style.cssText = `
          width:26px;height:26px;border-radius:6px;cursor:pointer;
          background:${hexCss(hex)};
          border:2px solid ${active ? '#ffd23f' : 'rgba(255,255,255,0.22)'};
          transform:${active ? 'scale(1.12)' : 'scale(1)'};
        `;
        sw.addEventListener('click', (e) => { e.stopPropagation(); onPick(hex); });
        row.appendChild(sw);
      }
      sec.appendChild(row);
      this.charPanelBody.appendChild(sec);
    };

    makeSwatchRow('KARNACJA', SKIN_TONES, cfg.skinColor, (c) => apply({ skinColor: c, skinId: 'custom' }));
    makeSwatchRow('KOLOR GÓRY', TOP_SWATCHES, cfg.shirtColor, (c) => apply({ shirtColor: c, hatColor: c, bandanaColor: c, skinId: 'custom' }));
    makeSwatchRow('KOLOR SPODNI', PANTS_SWATCHES, cfg.pantsColor, (c) => apply({ pantsColor: c, skinId: 'custom' }));
    makeSwatchRow('KOLOR WŁOSÓW', HAIR_SWATCHES, cfg.hairColor, (c) => apply({ hairColor: c, skinId: 'custom' }));

    // 3. Headgear
    const hatSec = section('NAKRYCIE GŁOWY');
    const hatRow = document.createElement('div');
    hatRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;';
    const hats: Array<{ id: HatStyle; label: string }> = [
      { id: 'none', label: 'BRAK' },
      { id: 'cap', label: 'CZAPKA' },
      { id: 'beanie', label: 'BEANIE' },
      { id: 'fedora', label: 'KAPELUSZ' },
    ];
    for (const h of hats) {
      const active = cfg.hatStyle === h.id;
      const b = document.createElement('button');
      b.textContent = h.label;
      b.style.cssText = `
        padding:6px 2px;border-radius:6px;font-size:9.5px;font-weight:800;cursor:pointer;
        background:${active ? '#3ec6ff' : 'rgba(26,33,46,0.9)'};
        color:${active ? '#0a121c' : '#d5dfed'};
        border:1px solid ${active ? '#7ee0ff' : 'rgba(255,255,255,0.14)'};
      `;
      b.addEventListener('click', (e) => { e.stopPropagation(); apply({ hatStyle: h.id, skinId: 'custom' }); });
      hatRow.appendChild(b);
    }
    hatSec.appendChild(hatRow);
    this.charPanelBody.appendChild(hatSec);

    // 4. Accessories toggles
    const accSec = section('AKCESORIA');
    const accGrid = document.createElement('div');
    accGrid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:5px;';
    const toggles: Array<{ label: string; active: boolean; toggle: () => void }> = [
      { label: 'OKULARY', active: cfg.hasSunglasses, toggle: () => apply({ hasSunglasses: !cfg.hasSunglasses, skinId: 'custom' }) },
      { label: 'BANDANA', active: cfg.hasBandana, toggle: () => apply({ hasBandana: !cfg.hasBandana, skinId: 'custom' }) },
      { label: 'ŁAŃCUCH', active: cfg.hasChain, toggle: () => apply({ hasChain: !cfg.hasChain, skinId: 'custom' }) },
      { label: 'PLECAK', active: cfg.hasBackpack, toggle: () => apply({ hasBackpack: !cfg.hasBackpack, skinId: 'custom' }) },
      { label: 'BRODA', active: cfg.hasBeard, toggle: () => apply({ hasBeard: !cfg.hasBeard, skinId: 'custom' }) },
    ];
    for (const tg of toggles) {
      const b = document.createElement('button');
      b.textContent = tg.label;
      b.style.cssText = `
        padding:6px 4px;border-radius:6px;font-size:9.5px;font-weight:800;cursor:pointer;
        background:${tg.active ? 'rgba(94,230,138,0.22)' : 'rgba(26,33,46,0.9)'};
        color:${tg.active ? '#5ee68a' : '#9eb0c8'};
        border:1px solid ${tg.active ? '#5ee68a' : 'rgba(255,255,255,0.14)'};
      `;
      b.addEventListener('click', (e) => { e.stopPropagation(); tg.toggle(); });
      accGrid.appendChild(b);
    }
    accSec.appendChild(accGrid);
    this.charPanelBody.appendChild(accSec);

    // 5. Build
    const bSec = section('SYLWETKA');
    const bRow = document.createElement('div');
    bRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:5px;';
    const builds: Array<{ id: BuildSize; label: string }> = [
      { id: 'slim', label: 'SZCZUPŁA' },
      { id: 'standard', label: 'STANDARD' },
      { id: 'heavy', label: 'MASYWNA' },
    ];
    for (const bl of builds) {
      const active = cfg.build === bl.id;
      const b = document.createElement('button');
      b.textContent = bl.label;
      b.style.cssText = `
        padding:6px 4px;border-radius:6px;font-size:9.5px;font-weight:800;cursor:pointer;
        background:${active ? 'rgba(255,210,63,0.22)' : 'rgba(26,33,46,0.9)'};
        color:${active ? '#ffd23f' : '#cbd5e1'};
        border:1px solid ${active ? '#ffd23f' : 'rgba(255,255,255,0.14)'};
      `;
      b.addEventListener('click', (e) => { e.stopPropagation(); apply({ build: bl.id, skinId: 'custom' }); });
      bRow.appendChild(b);
    }
    bSec.appendChild(bRow);
    this.charPanelBody.appendChild(bSec);
  }

  private setMenuOpen(open: boolean) {
    this.menuOpen = open;
    this.menuPopover.style.display = open ? 'grid' : 'none';
    this.menuBtn.textContent = open ? 'MENU ▴' : 'MENU ▾';
    this.menuBtn.style.borderColor = open ? 'rgba(255, 202, 58, 0.7)' : 'rgba(148, 163, 184, 0.55)';
    this.menuBtn.style.color = open ? '#ffca3a' : '#e2e8f0';
  }

  private makeMiniBtn(label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `
      background: rgba(14, 18, 26, 0.84);
      color: #dce4f0;
      border: 1px solid rgba(255,255,255,0.2);
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      cursor: pointer;
    `;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      b.blur();
      onClick();
    });
    return b;
  }

  private makeTouchBtn(label: string, onDown: () => void, onUp: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `
      width: 46px;
      height: 46px;
      border-radius: 10px;
      background: rgba(18, 24, 34, 0.85);
      color: #fff;
      border: 1px solid rgba(255,255,255,0.3);
      font-size: 18px;
      font-weight: 800;
      touch-action: none;
    `;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); onDown(); });
    b.addEventListener('pointerup', onUp);
    b.addEventListener('pointercancel', onUp);
    b.addEventListener('pointerleave', onUp);
    return b;
  }

  private makeBar(color: string, bg: string, height = 7): [HTMLDivElement, HTMLDivElement] {
    const track = document.createElement('div');
    track.style.cssText = `width: 100%; height: ${height}px; background: ${bg}; border-radius: 3px; overflow: hidden;`;
    const fill = document.createElement('div');
    fill.style.cssText = `width: 100%; height: 100%; background: ${color}; transition: width 0.08s linear;`;
    track.appendChild(fill);
    return [track, fill];
  }

  public update(s: HudSnapshot) {
    // Character selection screen vs live gameplay layer + cinematic letterbox bars
    const isSelect = s.mode === 'select';
    this.charOverlay.style.display = isSelect ? 'block' : 'none';
    this.gameplayLayer.style.display = isSelect ? 'none' : 'block';
    this.mapShell.style.display = isSelect ? 'none' : 'flex';

    const hintKey = s.gamepadActive ? (s.inVehicle ? 'pad_car' : 'pad_foot') : 'kb';
    if (this.controlsHintEl && hintKey !== this.lastHintMode) {
      this.lastHintMode = hintKey;
      if (hintKey === 'pad_car') {
        this.controlsHintEl.textContent =
          `🎮 ${s.gamepadName || 'PAD'}: LS Skręt • RS Kamera • RT Gaz • LT Hamulec • A Ręczny • B Nitro • Y Wyjdź • RB Z auta • LB Broń • Krzyżak Radio/Mapa`;
      } else if (hintKey === 'pad_foot') {
        this.controlsHintEl.textContent =
          `🎮 ${s.gamepadName || 'PAD'}: LS Ruch • RS Kamera • A Sprint • RT Strzał • LT Celuj • X Przeładuj • Y Wsiądź • LB Koło broni • Back Kamera • Krzyżak ↓ Mapa`;
      } else {
        this.controlsHintEl.textContent =
          'WASD Ruch • E/F Wsiądź/Wyjdź • 1-9 / TAB Broń • C Kamera (1P/3P) • LPM Strzał • PPM / X Celuj • R Przeładuj • Q Radio • M Mapa • Obsługa pada';
      }
    }

    const showBars = !isSelect && !!s.cinematicBars;
    this.cinemaTop.style.transform = showBars ? 'translateY(0)' : 'translateY(-100%)';
    this.cinemaBot.style.transform = showBars ? 'translateY(0)' : 'translateY(100%)';
    const cinOn = !!s.cinematicModeActive;
    this.cinemaBtn.style.background = cinOn ? 'rgba(255, 210, 63, 0.24)' : 'rgba(14, 18, 26, 0.84)';
    this.cinemaBtn.style.borderColor = cinOn ? '#ffd23f' : 'rgba(255, 210, 63, 0.58)';
    this.cinemaBtn.textContent = cinOn ? 'KINO: WŁ [F6]' : 'KINO [F6]';
    if (showBars && s.cinematicLabel) {
      this.cinemaTag.textContent = cinOn ? `${s.cinematicLabel} • [F8] UJĘCIE` : s.cinematicLabel;
      this.cinemaTag.style.opacity = '1';
      this.cinemaTag.style.pointerEvents = cinOn ? 'auto' : 'none';
      this.cinemaTag.style.borderColor = s.slowMoActive ? 'rgba(62,198,255,0.65)' : 'rgba(255,210,63,0.55)';
      this.cinemaTag.style.color = s.slowMoActive ? '#67d6ff' : '#ffd23f';
    } else {
      this.cinemaTag.style.opacity = '0';
      this.cinemaTag.style.pointerEvents = 'none';
    }
    if (!isSelect && s.actionReplayReady && s.actionReplayPrompt) {
      this.actionReplayBtn.style.display = 'block';
      this.actionReplayBtn.textContent = `▶ ${s.actionReplayPrompt}`;
    } else {
      this.actionReplayBtn.style.display = 'none';
    }
    if (isSelect) return;

    // GTA-style Wanted stars with crisp SVG silhouette, red/blue pursuit strobe, evade blink & star-gain pop
    const nowMsStars = performance.now();
    if (s.wantedLevel > this.lastWantedLevelSeen) {
      this.starPopUntilMs = nowMsStars + 650;
    }
    this.lastWantedLevelSeen = s.wantedLevel;
    const isPopping = nowMsStars < this.starPopUntilMs;
    const flashBlue = Math.floor(nowMsStars / 155) % 2 === 0;
    const evadeBlink = Math.floor(nowMsStars / 240) % 2 === 0;
    const pulseScale = s.wantedLevel > 0
      ? ((isPopping ? 1.24 : 1.0) + Math.sin(nowMsStars * 0.012) * 0.075).toFixed(2)
      : '1';
    const curHeat = s.crimeHeat ?? 0;

    const containerMode =
      s.wantedLevel > 0
        ? s.wantedFlashing
          ? 'evade'
          : flashBlue
            ? 'blue'
            : 'red'
        : curHeat >= 15
          ? 'heat'
          : 'calm';
    if (this.lastStarsContainerStyle !== containerMode) {
      this.lastStarsContainerStyle = containerMode;
      this.wantedStarsLabelEl.style.display = s.wantedLevel > 0 ? 'inline-block' : 'none';
      if (containerMode === 'blue') {
        this.starsEl.style.borderColor = 'rgba(72, 166, 255, 0.72)';
        this.starsEl.style.background = 'rgba(10, 18, 34, 0.88)';
        this.wantedStarsLabelEl.style.color = '#7dd3fc';
      } else if (containerMode === 'red') {
        this.starsEl.style.borderColor = 'rgba(255, 64, 64, 0.75)';
        this.starsEl.style.background = 'rgba(28, 12, 18, 0.88)';
        this.wantedStarsLabelEl.style.color = '#ff7b89';
      } else if (containerMode === 'evade') {
        this.starsEl.style.borderColor = 'rgba(255, 210, 63, 0.65)';
        this.starsEl.style.background = 'rgba(20, 18, 12, 0.86)';
        this.wantedStarsLabelEl.style.color = '#ffd23f';
      } else if (containerMode === 'heat') {
        this.starsEl.style.borderColor = 'rgba(255, 168, 56, 0.55)';
        this.starsEl.style.background = 'rgba(12, 16, 24, 0.82)';
      } else {
        this.starsEl.style.borderColor = 'rgba(255, 255, 255, 0.14)';
        this.starsEl.style.background = 'rgba(10, 14, 22, 0.72)';
      }
    }

    for (let i = 1; i <= 5; i++) {
      const sp = this.starSpans[i - 1];
      if (!sp) continue;
      let col = 'rgba(255,255,255,0.2)';
      let filter = 'none';
      let transform = 'scale(1)';
      if (i <= s.wantedLevel) {
        if (s.wantedFlashing) {
          col = evadeBlink ? '#ffd23f' : 'rgba(255, 210, 63, 0.30)';
          filter = evadeBlink ? 'drop-shadow(0 0 6px rgba(255,210,63,0.75))' : 'none';
          transform = `scale(${i === s.wantedLevel && isPopping ? '1.3' : pulseScale})`;
        } else {
          col = flashBlue ? '#48a6ff' : '#ff4040';
          filter = flashBlue
            ? 'drop-shadow(0 0 7px rgba(72,166,255,0.9))'
            : 'drop-shadow(0 0 7px rgba(255,64,64,0.9))';
          transform = `scale(${i === s.wantedLevel && isPopping ? '1.32' : pulseScale})`;
        }
      } else if (i === s.wantedLevel + 1 && curHeat > 12) {
        const alpha = (0.30 + (curHeat / 100) * 0.58).toFixed(2);
        col = `rgba(255, 168, 56, ${alpha})`;
        filter = curHeat > 60 ? 'drop-shadow(0 0 4px rgba(255,168,56,0.55))' : 'none';
      }
      const key = `${col}|${filter}|${transform}`;
      if (this.lastStarStyleKeys[i - 1] !== key) {
        this.lastStarStyleKeys[i - 1] = key;
        sp.style.color = col;
        sp.style.filter = filter;
        sp.style.transform = transform;
      }
    }

    const cashStr = `$${Math.floor(s.cash).toLocaleString('en-US')}`;
    if (cashStr !== this.lastCashStr) {
      this.lastCashStr = cashStr;
      this.cashEl.textContent = cashStr;
    }
    this.healthFill.style.width = `${Math.max(0, Math.min(100, (s.health / s.maxHealth) * 100))}%`;
    this.healthFill.style.background = s.health < 30 ? '#ff4747' : '#3ad167';
    this.armorFill.style.width = `${Math.max(0, Math.min(100, s.armor))}%`;

    // Wanted Pursuit Status & Crime Heat / Evasion Card
    if (s.mode === 'playing' && (s.wantedLevel > 0 || curHeat >= 18)) {
      this.wantedBarWrap.style.display = 'block';
      const tierLabels = [
        'RYZYKO POŚCIGU',
        '★ PATROL POLICJI',
        '★★ BLOKADY DRÓG',
        '★★★ KOLCZATKI I ŚMIGŁOWIEC',
        '★★★★ CIĘŻKIE BLOKADY SWAT',
        '★★★★★ PEŁNA OBŁAWA',
      ];
      this.wantedBarLabel.textContent = tierLabels[Math.min(5, Math.max(0, s.wantedLevel))];
      if (s.wantedLevel === 0) {
        this.wantedBarWrap.style.borderColor = 'rgba(255, 173, 66, 0.45)';
        this.wantedBarLabel.style.color = '#ffbe3b';
        this.wantedBadgeEl.textContent = 'OSTRZEŻENIE POLICJI';
        this.wantedBadgeEl.style.color = '#ffbe3b';
        this.wantedBadgeEl.style.background = 'rgba(255, 173, 66, 0.16)';
        this.wantedBadgeEl.style.borderColor = 'rgba(255, 173, 66, 0.5)';
        this.wantedUnitsEl.textContent = s.inVehicle
          ? 'Patrol w pobliżu • Zwolnij lub przestań driftować'
          : 'Patrol w pobliżu • Schowaj broń, aby uniknąć 1★';
        this.wantedBarFill.style.background = '#ff9f43';
        this.wantedBarFill.style.width = `${Math.min(100, curHeat)}%`;
      } else if (s.wantedFlashing) {
        this.wantedBarWrap.style.borderColor = 'rgba(86, 200, 255, 0.48)';
        this.wantedBarLabel.style.color = '#7dd3fc';
        this.wantedBadgeEl.textContent = 'UCIECZKA...';
        this.wantedBadgeEl.style.color = '#7dd3fc';
        this.wantedBadgeEl.style.background = 'rgba(56, 189, 248, 0.18)';
        this.wantedBadgeEl.style.borderColor = 'rgba(56, 189, 248, 0.5)';
        const units = `🚓 ${s.wantedCruiserCount ?? 0}  •  🚧 ${s.wantedRoadblockCount ?? 0}  •  🚁 ${s.wantedHeliCount ?? 0}`;
        this.wantedUnitsEl.textContent = `${units} • ${s.wantedTacticalNote ?? 'Pozostań poza zasięgiem wzroku'}`;
        this.wantedBarFill.style.background = '#56c8ff';
        this.wantedBarFill.style.width = `${Math.min(100, Math.max(4, s.evadeProgress * 100))}%`;
      } else {
        const spottedCol = s.wantedSpotted ? '#ff4d5a' : '#ff9f43';
        this.wantedBarWrap.style.borderColor = `${spottedCol}77`;
        this.wantedBarLabel.style.color = '#fca5a5';
        const nextStarSuffix = s.wantedLevel < 5 && s.wantedSpotted ? ` • ${Math.round(curHeat)}%→★` : '';
        this.wantedBadgeEl.textContent = `${s.wantedSpotted ? 'NAMIERZONY' : 'POSZUKIWANY'}${nextStarSuffix}`;
        this.wantedBadgeEl.style.color = spottedCol;
        this.wantedBadgeEl.style.background = s.wantedSpotted ? 'rgba(255,59,74,0.22)' : 'rgba(255,159,67,0.18)';
        this.wantedBadgeEl.style.borderColor = `${spottedCol}88`;
        const units = `🚓 ${s.wantedCruiserCount ?? 0}  •  🚧 ${s.wantedRoadblockCount ?? 0}  •  🚁 ${s.wantedHeliCount ?? 0}`;
        const tacticTxt = s.wantedTacticalNote ? ` • ${s.wantedTacticalNote}` : s.wantedLastCrime ? ` • ${s.wantedLastCrime}` : '';
        this.wantedUnitsEl.textContent = `${units}${tacticTxt}`;
        this.wantedBarFill.style.background = s.wantedLevel >= 5 ? '#ff3b4a' : '#ff8c38';
        this.wantedBarFill.style.width = `${s.wantedLevel >= 5 ? 100 : Math.min(100, Math.max(6, curHeat))}%`;
      }
    } else {
      this.wantedBarWrap.style.display = 'none';
    }

    // Arrest progress bar
    if (s.bustProgress > 0.02 && s.mode === 'playing') {
      this.bustWrap.style.display = 'block';
      this.bustFill.style.width = `${Math.min(100, s.bustProgress * 100)}%`;
    } else {
      this.bustWrap.style.display = 'none';
    }

    // Speedometer, RPM & Live Drift Telemetry
    if (s.inVehicle) {
      this.speedWrap.style.opacity = '1';
      this.speedNum.textContent = `${Math.round(s.speedKmh)}`;
      this.gearEl.textContent = s.gear === -1 ? 'R' : (s.gear === 0 || s.speedKmh < 1 ? 'N' : `${s.gear}`);
      this.gearEl.style.color = s.gear === -1 ? '#ff9f43' : '#ffd23f';
      this.carNameEl.textContent = s.vehicleName;
      const rpmPct = Math.max(8, Math.min(100, (s.rpmNorm ?? 0.18) * 100));
      this.rpmFill.style.width = `${rpmPct}%`;
      this.rpmFill.style.boxShadow = rpmPct > 86 ? '0 0 10px rgba(255, 59, 92, 0.85)' : 'none';
      this.nitroFill.style.width = `${Math.max(0, Math.min(100, s.nitro))}%`;

      if ((s.driftBanked ?? 0) > 0 && s.mode === 'playing') {
        this.driftBadgeEl.style.display = 'block';
        this.driftBadgeEl.style.borderColor = '#46f09e';
        this.driftBadgeEl.style.color = '#46f09e';
        this.driftBadgeEl.textContent = `+${s.driftBanked} BONUS DRIFTU!`;
      } else if (s.drifting && (s.driftScore ?? 0) >= 15 && s.mode === 'playing') {
        const mult = s.driftMultiplier ?? 1;
        this.driftBadgeEl.style.display = 'block';
        this.driftBadgeEl.style.borderColor = mult >= 3 ? '#ff3ca8' : '#ffd23f';
        this.driftBadgeEl.style.color = mult >= 3 ? '#ff6fd2' : '#ffd23f';
        this.driftBadgeEl.textContent = `DRIFT ×${mult} • ${s.driftScore}`;
      } else if (s.tirePunctured && s.mode === 'playing') {
        const warnFlash = Math.floor(performance.now() / 180) % 2 === 0;
        this.driftBadgeEl.style.display = 'block';
        this.driftBadgeEl.style.borderColor = warnFlash ? '#ff3b4a' : '#ff9f43';
        this.driftBadgeEl.style.color = warnFlash ? '#ff6b78' : '#ffd23f';
        this.driftBadgeEl.textContent = '⚠ PRZEBITE OPONY';
      } else {
        this.driftBadgeEl.style.display = 'none';
      }
      if (s.blownTires && s.blownTires.some(Boolean)) {
        this.tireRowEl.style.display = 'flex';
        for (let ti = 0; ti < 4; ti++) {
          const chip = this.tireChips[ti];
          if (!chip) continue;
          const blown = !!s.blownTires[ti];
          chip.style.borderColor = blown ? 'rgba(255,59,74,0.85)' : 'rgba(94,230,138,0.45)';
          chip.style.background = blown ? 'rgba(255,59,74,0.28)' : 'rgba(94,230,138,0.14)';
          chip.style.color = blown ? '#ff7b89' : '#5ee68a';
        }
      } else {
        this.tireRowEl.style.display = 'none';
      }
    } else {
      this.speedWrap.style.opacity = '0.35';
      this.speedNum.textContent = '—';
      this.gearEl.textContent = '';
      this.carNameEl.textContent = 'PIESZO';
      this.rpmFill.style.width = '0%';
      this.rpmFill.style.boxShadow = 'none';
      this.nitroFill.style.width = '0%';
      this.driftBadgeEl.style.display = 'none';
      this.tireRowEl.style.display = 'none';
    }

    // Action prompt
    if (s.prompt && s.mode === 'playing') {
      this.promptEl.style.display = 'block';
      this.promptEl.textContent = s.prompt;
    } else {
      this.promptEl.style.display = 'none';
    }

    // Banner
    if (s.bannerText !== this.lastBanner) {
      this.lastBanner = s.bannerText;
      if (s.bannerText) {
        this.bannerEl.textContent = s.bannerText;
        this.bannerEl.style.color = s.bannerColor || '#fff';
        this.bannerEl.style.opacity = '1';
      } else {
        this.bannerEl.style.opacity = '0';
      }
    }

    // World Event / Ammu-Nation Range Challenge floating top-center pill
    const topCenterOccupied = !!(s.raceState?.active || s.transitState);
    if (s.mode === 'playing' && s.rangeChallenge && s.rangeChallenge.active) {
      const rc = s.rangeChallenge;
      this.eventBadgeEl.style.display = 'flex';
      this.eventBadgeEl.style.top = topCenterOccupied ? '108px' : '16px';
      this.eventBadgeEl.style.borderColor = '#ffbe3b';
      this.eventBadgeEl.style.color = '#ffe082';
      this.eventBadgeEl.textContent = `🎯 STRZELNICA AMMU-NATION • ${rc.timeLeft.toFixed(1)}s • ${rc.hits} TRAFIEŃ (REKORD ${rc.bestHits})`;
    } else if (s.mode === 'playing' && s.worldEvent) {
      const we = s.worldEvent;
      this.eventBadgeEl.style.display = 'flex';
      this.eventBadgeEl.style.top = topCenterOccupied ? '108px' : '16px';
      this.eventBadgeEl.style.borderColor = we.color;
      this.eventBadgeEl.style.color = '#f8fafc';
      this.eventBadgeEl.textContent = `${we.kind === 'armored_truck' ? '🚚' : '🏎️'} ${we.title} • ${we.subtitle} • ${Math.round(we.distMeters)}m`;
    } else {
      this.eventBadgeEl.style.display = 'none';
    }

    // Turf war capture / defense bar
    if (s.activeTurfWar && s.mode === 'playing') {
      const tw = s.activeTurfWar;
      const pct = Math.round(tw.progress * 100);
      this.turfWarWrap.style.display = 'flex';
      this.turfWarWrap.style.borderColor = tw.underAttack ? '#ff2e44' : tw.color;
      this.turfWarTitleEl.textContent = tw.underAttack
        ? `OBRONA: ${tw.name} (${tw.faction})!`
        : `WOJNA O DZIELNICĘ: ${tw.name} (${tw.faction})`;
      this.turfWarTitleEl.style.color = tw.underAttack ? '#ff5c6c' : tw.color;
      const bossTag = tw.bossAlive ? ' • BOSS!' : '';
      this.turfWarMetaEl.textContent = tw.underAttack
        ? `WROGOWIE: ${tw.enemiesAlive}${bossTag} • ${tw.defenseTimer ?? 0}s`
        : `WROGOWIE: ${tw.enemiesAlive}${bossTag} • FALA ${tw.wave}/${tw.maxWaves} • ${pct}%`;
      this.turfWarFillEl.style.width = `${pct}%`;
      this.turfWarFillEl.style.background = tw.underAttack
        ? '#ff2e44'
        : tw.progress >= 0.85
          ? '#3dff9e'
          : tw.color;
      const dropName = tw.weaponDrop ? (WEAPON_PRESETS[tw.weaponDrop]?.name ?? tw.weaponDrop.toUpperCase()) : '';
      this.turfWarPerkEl.textContent = tw.underAttack
        ? 'OBROŃ DZIELNICĘ, ABY ZACHOWAĆ BONUS I HARACZ!'
        : `BONUS: ${tw.perkLabel ?? ''}  •  ŁUP: ${dropName}  •  +$${(tw.reward ?? 0).toLocaleString('en-US')}`;
    } else {
      this.turfWarWrap.style.display = 'none';
    }

    // Territory empire summary strip when expanded tactical map is open
    if (this.mapExpanded && s.mode === 'playing') {
      const owned = s.territoriesOwned ?? 0;
      const total = s.territoriesTotal ?? 13;
      const perks = s.territoryPerksSummary ?? [];
      this.territoryEmpireEl.style.display = 'flex';
      this.territoryEmpireEl.replaceChildren();
      const head = document.createElement('span');
      head.style.color = '#3dff9e';
      head.textContent = `TERYTORIA: ${owned}/${total}`;
      this.territoryEmpireEl.appendChild(head);
      if (perks.length === 0) {
        const hint = document.createElement('span');
        hint.style.color = '#a6b8d0';
        hint.textContent = '• KLIKNIJ STREFĘ NA MAPIE, ABY USTAWIĆ GPS';
        this.territoryEmpireEl.appendChild(hint);
      } else {
        for (const pk of perks.slice(0, 6)) {
          const item = document.createElement('span');
          item.style.cssText = `color:${pk.color};border-left:1px solid rgba(255,255,255,0.2);padding-left:8px;`;
          item.textContent = `${pk.icon} ${pk.label}`;
          this.territoryEmpireEl.appendChild(item);
        }
        if (perks.length > 6) {
          const more = document.createElement('span');
          more.style.color = '#d6e2f5';
          more.textContent = `+${perks.length - 6}`;
          this.territoryEmpireEl.appendChild(more);
        }
      }
    } else {
      this.territoryEmpireEl.style.display = 'none';
    }

    // Sky / Maverick / Police Air Unit / Aerial Pursuit badge
    if (s.mode === 'playing' && (s.inHelicopter || s.skydiving || s.parachuteOpen || (s.altitudeM ?? 0) > 8)) {
      this.skyBadgeEl.style.display = 'block';
      const alt = Math.round(s.altitudeM ?? 0);
      if (s.inHelicopter) {
        const spotTxt = s.heliSpotlightOn ? 'SZPERACZ: WŁ' : 'SZPERACZ: WYŁ';
        const ap = s.aerialPursuit;
        if (ap && ap.active) {
          const pct = Math.round(ap.lockProgress * 100);
          const lockLabel = ap.lockedOn ? `NAMIERZONY ${pct}%` : `SZUKANIE (${pct}%)`;
          this.skyBadgeEl.textContent = `${s.inPoliceHeli ? 'LOTNICTWO POLICJI' : 'MAVERICK'} • ${alt}m • ${ap.targetName} ${ap.distM}m • ${lockLabel} • ${ap.timeLeft}s  |  [L] ${spotTxt} • [O] ANULUJ`;
          this.skyBadgeEl.style.borderColor = ap.lockedOn ? 'rgba(255, 107, 53, 0.9)' : 'rgba(56, 189, 248, 0.8)';
          this.skyBadgeEl.style.color = ap.lockedOn ? '#ffb385' : '#9ee8ff';
        } else {
          this.skyBadgeEl.textContent = `${s.inPoliceHeli ? 'ŚMIGŁOWIEC POLICJI' : 'MAVERICK'} • ${alt}m  |  [L] ${spotTxt} • [O] POŚCIG POWIETRZNY • [F] SPADOCHRON`;
          this.skyBadgeEl.style.borderColor = s.inPoliceHeli ? 'rgba(56, 189, 248, 0.75)' : 'rgba(38, 230, 255, 0.6)';
          this.skyBadgeEl.style.color = s.inPoliceHeli ? '#b8ecff' : '#8ceeff';
        }
      } else if (s.parachuteOpen) {
        this.skyBadgeEl.textContent = `SPADOCHRON • ${alt}m  |  WASD: STEROWANIE`;
        this.skyBadgeEl.style.borderColor = 'rgba(94, 230, 138, 0.65)';
        this.skyBadgeEl.style.color = '#7df7a6';
      } else if (s.skydiving) {
        this.skyBadgeEl.textContent = `SWOBODNY SPADEK • ${alt}m  |  SPACJA: OTWÓRZ SPADOCHRON`;
        this.skyBadgeEl.style.borderColor = 'rgba(255, 196, 61, 0.7)';
        this.skyBadgeEl.style.color = '#ffd770';
      } else {
        const chuteLabel = s.hasParachute ? ' • SPADOCHRON GOTOWY' : '';
        this.skyBadgeEl.textContent = `LĄDOWISKO • ${alt}m${chuteLabel}`;
        this.skyBadgeEl.style.borderColor = 'rgba(38, 230, 255, 0.42)';
        this.skyBadgeEl.style.color = '#9deeff';
      }
    } else {
      this.skyBadgeEl.style.display = 'none';
    }

    // Bank/Casino Cooperative Heist HUD panel
    const hs = s.heistState;
    if (hs && hs.active && s.mode === 'playing') {
      this.heistWrap.style.display = 'flex';
      this.heistTitleEl.textContent = `◆ ${hs.title}`;
      this.heistObjEl.textContent = hs.objective;
      this.heistMetaEl.textContent = `EKIPA: ${hs.crewAlive}/2 • SWAT: ${hs.enemiesAlive} • ŁUP: ${hs.lootTaken}/${hs.lootTotal}`;
      if (hs.phase === 'drill') {
        this.heistBarFill.style.width = `${Math.round(hs.drillProgress * 100)}%`;
        this.heistBarFill.style.background = hs.drillJammed ? '#ff3b4a' : '#ffcf48';
        this.heistHeatWrap.style.display = 'flex';
        this.heistHeatFill.style.width = `${Math.round(hs.drillHeat * 100)}%`;
        this.heistDialWrap.style.display = 'none';
      } else if (hs.phase === 'crack') {
        this.heistBarFill.style.width = `${Math.round((hs.pinsCracked / hs.totalPins) * 100)}%`;
        this.heistBarFill.style.background = '#26e6ff';
        this.heistHeatWrap.style.display = 'none';
        this.heistDialWrap.style.display = 'block';
        this.heistDialTarget.style.left = `${(hs.targetStart * 100).toFixed(1)}%`;
        this.heistDialTarget.style.width = `${(hs.targetWidth * 100).toFixed(1)}%`;
        this.heistDialCursor.style.left = `${(hs.dialAngle * 100).toFixed(1)}%`;
      } else {
        this.heistBarFill.style.width = `${Math.round((hs.lootTaken / Math.max(1, hs.lootTotal)) * 100)}%`;
        this.heistBarFill.style.background = '#3dff9e';
        this.heistHeatWrap.style.display = 'none';
        this.heistDialWrap.style.display = 'none';
      }
    } else {
      this.heistWrap.style.display = 'none';
    }

    // LSPD Police Radio Scanner Audio Overlay update
    const sc = s.scannerState;
    if (s.mode === 'playing' && sc) {
      const showScanner = sc.transmitting || s.wantedLevel > 0 || this.scannerExpanded;
      this.scannerWrap.style.opacity = showScanner ? (sc.enabled ? '1' : '0.68') : '0';
      this.scannerWrap.style.pointerEvents = showScanner ? 'auto' : 'none';
      this.scannerWrap.style.transform = showScanner ? 'translateY(0)' : 'translateY(-8px)';

      const statusCol =
        sc.statusCode === '10-90'
          ? '#ff42cb'
          : sc.statusCode === 'CODE-3'
            ? '#ff4d5a'
            : sc.statusCode === 'CODE-2'
              ? '#ffbe3b'
              : sc.statusCode === 'CODE-4'
                ? '#38bdf8'
                : '#5ee68a';
      this.scannerCodeBadge.textContent = sc.statusCode;
      this.scannerCodeBadge.style.color = statusCol;
      this.scannerCodeBadge.style.borderColor = `${statusCol}88`;
      this.scannerCodeBadge.style.background = `${statusCol}22`;
      this.scannerWrap.style.borderColor = sc.transmitting ? statusCol : `${statusCol}55`;
      this.scannerWrap.style.boxShadow = sc.transmitting
        ? `0 8px 28px rgba(0,0,0,0.6), 0 0 18px ${statusCol}45`
        : '0 8px 24px rgba(0,0,0,0.52)';

      this.scannerLed.style.background = !sc.enabled ? '#475569' : sc.transmitting ? '#ff4d5a' : '#38bdf8';
      this.scannerLed.style.boxShadow = !sc.enabled
        ? 'none'
        : sc.transmitting
          ? '0 0 10px #ff4d5a'
          : '0 0 6px #38bdf8';
      this.scannerPwrBtn.textContent = sc.enabled ? 'WŁ' : 'WYŁ';
      this.scannerPwrBtn.style.color = sc.enabled ? '#5ee68a' : '#94a3b8';
      this.scannerVoiceBtn.textContent = sc.voiceEnabled ? '🎙' : '🔇';
      this.scannerVoiceBtn.style.opacity = sc.voiceEnabled ? '1' : '0.5';

      this.scannerActiveEl.textContent = sc.enabled
        ? `[${sc.activeCode}] ${sc.activeCallsign}: ${sc.activeTranscript}`
        : 'SKANER WYŁĄCZONY';
      this.scannerActiveEl.style.color = sc.transmitting ? '#f8fafc' : '#94a3b8';

      // Draw live radio oscilloscope waveform (~24 Hz cap when visible)
      if (showScanner && nowMsStars - this.lastScannerWaveMs >= 42) {
        this.lastScannerWaveMs = nowMsStars;
        const wCtx = this.scannerWaveCtx;
        const cw = this.scannerWaveCanvas.width;
        const ch = this.scannerWaveCanvas.height;
        wCtx.clearRect(0, 0, cw, ch);
        wCtx.strokeStyle = sc.transmitting ? statusCol : sc.enabled ? 'rgba(56,189,248,0.45)' : 'rgba(100,116,139,0.3)';
        wCtx.lineWidth = sc.transmitting ? 1.8 : 1.1;
        wCtx.beginPath();
        const wt = nowMsStars * 0.018;
        const amp = sc.enabled ? (sc.transmitting ? 3.5 + sc.signalLevel * 6.5 : 1.2) : 0.3;
        for (let x = 0; x <= cw; x += 3) {
          const mod = Math.sin(x * 0.08 + wt * 1.4) * 0.6 + Math.sin(x * 0.23 - wt * 2.1) * 0.4;
          const env = Math.sin((x / cw) * Math.PI);
          const y = ch / 2 + mod * amp * env;
          if (x === 0) wCtx.moveTo(x, y);
          else wCtx.lineTo(x, y);
        }
        wCtx.stroke();
      }

      // Auto-expand dispatch log slightly only if toggled via [N]
      this.scannerBodyEl.style.display = this.scannerExpanded ? 'flex' : 'none';
      this.scannerExpandBtn.textContent = this.scannerExpanded ? '▴' : '▾';
      if (this.scannerExpanded) {
        this.scannerUnitsEl.textContent = `JEDNOSTKI: ${sc.policeCount}  •  ŚMIGŁOWCE: ${sc.heliCount}  •  BLOKADY: ${sc.roadblockCount}`;
        const hash = sc.entries.map((e) => e.id).join(',');
        if (hash !== this.scannerRenderedHash) {
          this.scannerRenderedHash = hash;
          this.scannerLogEl.innerHTML = sc.entries
            .map((e) => {
              const col =
                e.severity === 'priority'
                  ? '#ff4d5a'
                  : e.severity === 'pursuit'
                    ? '#ff9f43'
                    : e.severity === 'alert'
                      ? '#ffd23f'
                      : e.severity === 'clear'
                        ? '#5ee68a'
                        : '#7dd3fc';
              return `<div style="padding:4px 6px;border-radius:5px;background:rgba(255,255,255,0.035);border-left:2px solid ${col};font-size:8.5px;line-height:1.25;">
                <div style="display:flex;justify-content:space-between;font-weight:900;color:${col};">
                  <span>${e.code} • ${e.callsign}</span>
                  <span style="color:#64748b;font-variant-numeric:tabular-nums;">${e.time}</span>
                </div>
                <div style="color:#cbd5e1;font-weight:600;margin-top:1px;">${e.text}</div>
              </div>`;
            })
            .join('');
        }
      }
    } else {
      this.scannerWrap.style.opacity = '0';
      this.scannerWrap.style.pointerEvents = 'none';
    }

    // Critical headshot flash ring
    this.headshotFlashEl.style.opacity = s.headshotFlash ? '1' : '0';

    // On-screen stunt score popup (live airborne + landing breakdown)
    const sp = s.stuntPopup;
    if (s.mode === 'playing' && sp && sp.active) {
      const col = sp.landed
        ? sp.tier === 'GODLIKE!!'
          ? '#ff42cb'
          : sp.tier === 'INSANE!'
            ? '#ffbe3b'
            : sp.tier === 'AWESOME'
              ? '#5ee68a'
              : '#26e6ff'
        : '#26e6ff';
      this.stuntPopupWrap.style.opacity = '1';
      this.stuntPopupWrap.style.transform = sp.landed
        ? 'translate(-50%, 0) scale(1.04)'
        : 'translate(-50%, 0) scale(1)';
      this.stuntPopupWrap.style.borderColor = col;
      this.stuntPopupWrap.style.boxShadow = `0 14px 36px rgba(0,0,0,0.62), 0 0 28px ${col}44`;
      this.stuntPopupTitle.textContent = sp.landed
        ? `${sp.tier} — ${sp.title}`
        : `W POWIETRZU • ${sp.camAngleLabel}`;
      this.stuntPopupTitle.style.color = col;
      this.stuntPopupTitle.style.textShadow = `0 0 12px ${col}70`;
      this.stuntPopupSub.textContent = sp.landed
        ? sp.isUnique
          ? `★ BONUS ZA UNIKALNY SKOK  •  ${sp.flipLabel || 'CZYSTE LĄDOWANIE'}`
          : sp.flipLabel || 'CZYSTE LĄDOWANIE'
        : 'W/S: SALTO  •  A/D: BECZKA';
      const flipCount = sp.flips + sp.rolls;
      const airTxt = sp.airtime.toFixed(1);
      const distTxt = sp.distance.toFixed(1);
      const heightTxt = sp.height.toFixed(1);
      const stuntStatsHash = `${airTxt}|${distTxt}|${heightTxt}|${flipCount}`;
      if (stuntStatsHash !== this.lastStuntStatsHash) {
        this.lastStuntStatsHash = stuntStatsHash;
        const cell = (lbl: string, val: string, accent = '#f8fafc') =>
          `<div style="text-align:center;">
            <div style="font-size:8px;font-weight:800;letter-spacing:0.1em;color:#94a3b8;">${lbl}</div>
            <div style="font-size:13px;font-weight:900;color:${accent};font-variant-numeric:tabular-nums;">${val}</div>
          </div>`;
        this.stuntPopupStats.innerHTML =
          cell('LOT', `${airTxt}s`, '#67e8f9') +
          cell('DYSTANS', `${distTxt}m`, '#fde047') +
          cell('WYSOKOŚĆ', `${heightTxt}m`, '#c084fc') +
          cell('OBROTY', `${flipCount}×`, flipCount > 0 ? '#ff6ec7' : '#e2e8f0');
      }
      this.stuntPopupReward.textContent = sp.landed
        ? `+${sp.score.toLocaleString()} PKT   •   +$${sp.cash.toLocaleString()}`
        : `SZAC. +${sp.score.toLocaleString()} PKT   •   +$${sp.cash.toLocaleString()}`;
      this.stuntPopupReward.style.color = sp.landed ? '#5ee68a' : '#ffbe3b';
    } else {
      this.stuntPopupWrap.style.opacity = '0';
      this.stuntPopupWrap.style.transform = 'translate(-50%, -10px) scale(0.95)';
    }

    // Update Ammu-Nation overlay when open
    if (this.ammuOpen) {
      this.ammuCashEl.textContent = `$${Math.floor(s.cash).toLocaleString()}`;
      const owned = new Set<AttachmentId>(s.ownedAttachments ?? []);
      const hash = `${Math.floor(s.cash)}|${[...owned].join(',')}|${Math.round(s.armor)}`;
      if (hash !== this.ammuRenderedHash) {
        this.ammuRenderedHash = hash;
        const rows = WEAPON_ATTACHMENTS.map((a) => {
          const has = owned.has(a.id);
          const canAfford = s.cash >= a.price;
          return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,0.04);border:1px solid ${has ? a.accent : 'rgba(255,255,255,0.1)'};">
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:11.5px;font-weight:900;color:#fff;letter-spacing:0.06em;">${a.name}</span>
                <span style="font-size:8.5px;font-weight:800;color:${a.accent};padding:1px 5px;border-radius:4px;background:${a.accent}22;">${a.statLabel}</span>
              </div>
              <div style="font-size:9.5px;color:#94a3b8;margin-top:2px;">${a.desc}</div>
            </div>
            <button data-ammu="${a.id}" ${has ? 'disabled' : ''} style="flex-shrink:0;padding:6px 10px;border-radius:6px;font-size:10px;font-weight:900;cursor:${has ? 'default' : 'pointer'};border:1px solid ${has ? a.accent : canAfford ? '#ffbe3b' : '#475569'};background:${has ? `${a.accent}26` : canAfford ? 'rgba(255,190,59,0.2)' : 'rgba(51,65,85,0.4)'};color:${has ? a.accent : canAfford ? '#ffd97a' : '#64748b'};">${has ? 'ZAMONTOWANO' : `$${a.price}`}</button>
          </div>`;
        }).join('');
        const supplies = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:4px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.1);">
          <button data-ammu="ammo" style="padding:8px;border-radius:8px;font-size:10.5px;font-weight:900;cursor:pointer;border:1px solid rgba(255,190,59,0.55);background:rgba(255,190,59,0.14);color:#ffd97a;">UZUPEŁNIJ AMUNICJĘ — $${AMMO_REFILL_PRICE}</button>
          <button data-ammu="armor" style="padding:8px;border-radius:8px;font-size:10.5px;font-weight:900;cursor:pointer;border:1px solid rgba(56,189,248,0.55);background:rgba(56,189,248,0.14);color:#7dd3fc;">KAMIZELKA 100% — $${ARMOR_VEST_PRICE}</button>
        </div>`;
        this.ammuBodyEl.innerHTML = rows + supplies;
      }
    }

    // Mute / Camera button text
    this.muteBtn.textContent = s.muted ? 'WYCISZONY' : 'DŹWIĘK';
    const camNames: Record<HudSnapshot['cameraMode'], string> = {
      chase: 'KAMERA [C]',
      fps: '1. OSOBA [C]',
      far: 'DALEKA [C]',
      hood: 'MASKA [C]',
      cockpit: 'KOKPIT [C]',
      top: 'Z GÓRY [C]',
      cinematic: 'KINOWA [C]',
    };
    this.camBtn.textContent = camNames[s.cameraMode];
    const inFirstPerson = s.cameraMode === 'fps' || s.cameraMode === 'cockpit';
    this.fpBtn.textContent = inFirstPerson ? 'WIDOK: 1P' : 'WIDOK: 3P';
    this.fpBtn.style.background = inFirstPerson ? 'rgba(38, 230, 255, 0.22)' : 'rgba(14, 18, 26, 0.86)';

    // Busted / Wasted Overlay
    if (s.mode === 'busted') {
      this.overlayEl.style.display = 'flex';
      this.overlayTitle.textContent = 'ZŁAPANY';
      this.overlayTitle.style.color = '#48a6ff';
      this.overlaySub.textContent = `Mandat opłacony • Napady: ${s.heistsDone} • Wynik: ${s.score}`;
    } else if (s.mode === 'wasted') {
      this.overlayEl.style.display = 'flex';
      this.overlayTitle.textContent = 'ZGON';
      this.overlayTitle.style.color = '#ff3b3b';
      this.overlaySub.textContent = `Rachunek ze szpitala • Napady: ${s.heistsDone} • Wynik: ${s.score}`;
    } else {
      this.overlayEl.style.display = 'none';
    }

    // Weapon inventory + ammo + dynamic crosshair + target lock-on reticle
    ALL_WEAPONS.forEach((wid) => {
      const btn = this.weaponBtns[wid];
      if (!btn) return;
      const cfg = WEAPON_PRESETS[wid];
      const active = s.weapon === wid;
      const curA = s.weaponAmmos?.[wid] ?? cfg.magSize;
      if (wid === 'unarmed') {
        btn.textContent = '1:✋';
      } else if (cfg.kind === 'melee') {
        btn.textContent = `${cfg.key}:${cfg.shortName}`;
      } else {
        btn.textContent = `${cfg.key}:${cfg.shortName} ${curA}`;
      }
      const isEmpty = cfg.kind !== 'melee' && curA <= 0;
      btn.style.background = active ? (isEmpty ? '#ff5c5c' : '#ffca3a') : isEmpty ? 'rgba(60,20,26,0.75)' : 'rgba(32,40,54,0.85)';
      btn.style.color = active ? '#111' : isEmpty ? '#fca5a5' : '#dce4f0';
      btn.style.borderColor = active ? '#ffe27a' : isEmpty ? 'rgba(255,92,92,0.45)' : 'rgba(255,255,255,0.18)';
    });
    if (this.quickSwapBtn) {
      const prevId = s.previousWeapon && s.previousWeapon !== s.weapon ? s.previousWeapon : (s.weapon === 'smg' ? 'pistol' : 'smg');
      this.quickSwapBtn.textContent = `⇄ ${WEAPON_PRESETS[prevId].shortName} [\`]`;
    }
    const activeCfg = WEAPON_PRESETS[s.weapon];
    const accCol = this.getWeaponAccent(s.weapon).color;
    const isFlash = !!s.muzzleFlashActive;
    const flashCol = s.muzzleFlashColor || '#ffcf6a';
    const isEmpty = activeCfg.kind !== 'melee' && s.ammo <= 0;
    const isLow = activeCfg.kind !== 'melee' && s.ammo > 0 && s.ammo / Math.max(1, s.magSize) <= 0.25;
    const stateCol = s.reloading
      ? '#ff9f43'
      : isEmpty
        ? '#ff4747'
        : isLow
          ? '#ff9f43'
          : s.driveByActive
            ? '#5eead4'
            : accCol;

    const iconKey = `${s.weapon}|${stateCol}`;
    if (iconKey !== this.lastAmmoIconKey) {
      this.lastAmmoIconKey = iconKey;
      this.ammoIconEl.innerHTML = getWeaponSilhouetteSvg(s.weapon, stateCol);
    }
    this.ammoIconEl.style.borderColor = isFlash ? flashCol : `${stateCol}66`;
    this.ammoIconEl.style.boxShadow = isFlash ? `0 0 14px ${flashCol}aa` : 'none';
    this.ammoIconEl.style.transform = isFlash ? 'scale(1.09) translateX(-2px)' : 'scale(1)';

    this.ammoEl.textContent = activeCfg.name;
    this.ammoEl.style.color = s.weapon === 'unarmed' ? '#cbd5e1' : stateCol;

    if (activeCfg.kind === 'melee') {
      this.ammoModeTagEl.textContent = 'WRĘCZ';
      this.ammoModeTagEl.style.color = stateCol;
      this.ammoCountEl.textContent = '∞';
      this.ammoCountEl.style.color = stateCol;
      this.ammoCountEl.style.transform = 'scale(1)';
      this.ammoMagEl.textContent = '';
      this.reloadTrack.style.display = 'none';
    } else {
      const dbTag = s.inCar && s.driveByActive ? `Z AUTA [${s.driveBySide ?? 'P'}]` : s.inCar && activeCfg.driveBy ? 'Z AUTA' : '';
      const modeText = dbTag
        ? dbTag
        : activeCfg.id === 'rpg'
          ? 'RAKIETA'
          : activeCfg.id === 'grenade'
            ? 'GRANAT'
            : activeCfg.id === 'shotgun'
              ? 'ŚRUT ×8'
              : activeCfg.auto
                ? 'AUTO'
                : 'POJEDYNCZY';
      this.ammoModeTagEl.textContent = s.reloading ? 'PRZEŁADOWANIE' : modeText;
      this.ammoModeTagEl.style.color = s.reloading ? '#ff9f43' : s.driveByActive ? '#5eead4' : '#cbd5e1';

      this.ammoCountEl.textContent = s.reloading ? '••' : String(s.ammo);
      this.ammoCountEl.style.color = isFlash ? '#ffffff' : stateCol;
      this.ammoCountEl.style.transform = isFlash ? 'scale(1.18)' : 'scale(1)';
      this.ammoMagEl.textContent = s.reloading ? '' : `/ ${s.magSize}`;
      this.reloadTrack.style.display = s.reloading ? 'block' : 'none';
      this.reloadFill.style.width = `${Math.round(s.reloadProgress * 100)}%`;
    }

    this.ammoHeroRow.style.borderColor = isFlash ? flashCol : isEmpty ? 'rgba(255,71,71,0.5)' : 'rgba(255,255,255,0.1)';
    this.weaponWrap.style.borderColor = isFlash ? flashCol : 'rgba(255,255,255,0.2)';
    this.weaponWrap.style.boxShadow = isFlash
      ? `0 8px 26px rgba(0,0,0,0.55), 0 0 18px ${flashCol}55`
      : '0 8px 24px rgba(0,0,0,0.52)';

    const pipsMax = activeCfg.kind === 'melee' ? 0 : s.magSize <= 32 ? s.magSize : 24;
    const pipsFilled =
      activeCfg.kind === 'melee'
        ? 0
        : s.magSize <= 32
          ? s.ammo
          : Math.ceil((s.ammo / Math.max(1, s.magSize)) * pipsMax);
    const pipsKey = `${s.weapon}|${pipsMax}|${pipsFilled}|${s.reloading ? 1 : 0}|${stateCol}`;
    if (pipsKey !== this.lastAmmoPipsKey) {
      this.lastAmmoPipsKey = pipsKey;
      if (pipsMax === 0) {
        this.ammoPipsEl.innerHTML = `<div style="height:4px;width:100%;border-radius:2px;background:${stateCol}44;"></div>`;
      } else {
        let html = '';
        for (let pi = 0; pi < pipsMax; pi++) {
          const lit = pi < pipsFilled;
          html += `<span style="flex:1;height:5px;max-width:8px;border-radius:1.5px;background:${lit ? stateCol : 'rgba(255,255,255,0.12)'};opacity:${lit ? '0.96' : '0.45'};"></span>`;
        }
        this.ammoPipsEl.innerHTML = html;
      }
    }

    const showCrosshair = s.mode === 'playing' && (activeCfg.kind === 'firearm' || activeCfg.kind === 'explosive' || s.aiming || !!s.combatTarget);
    if (showCrosshair) {
      this.crosshairEl.style.display = 'block';
      const spreadPx = Math.max(4, Math.min(20, (s.crosshairSpread ?? 8) * (s.aiming ? 0.65 : 1)));
      const tickColor = s.hitMarkerActive
        ? (s.hitMarkerCritical ? '#ffca3a' : '#ff3b3b')
        : (s.combatTarget?.locked ? '#ff4d4d' : 'rgba(255,255,255,0.92)');
      const [tTop, tRight, tBot, tLeft] = this.crosshairTicks;
      if (tTop) {
        tTop.style.transform = `translate(-50%, calc(-50% - ${spreadPx}px))`;
        tRight.style.transform = `translate(calc(-50% + ${spreadPx}px), -50%)`;
        tBot.style.transform = `translate(-50%, calc(-50% + ${spreadPx}px))`;
        tLeft.style.transform = `translate(calc(-50% - ${spreadPx}px), -50%)`;
        for (const t of this.crosshairTicks) t.style.background = tickColor;
      }
      this.crosshairHitX.style.display = s.hitMarkerActive ? 'block' : 'none';
      this.crosshairHitX.style.color = s.hitMarkerCritical ? '#ffca3a' : '#ff3b3b';
      this.crosshairEl.style.transform = s.hitMarkerActive
        ? 'translate(-50%, -50%) scale(1.22)'
        : s.aiming
          ? 'translate(-50%, -50%) scale(0.92)'
          : 'translate(-50%, -50%) scale(1)';
    } else {
      this.crosshairEl.style.display = 'none';
    }

    // Floating 3D-projected target lock-on bracket
    const ct = s.combatTarget;
    if (s.mode === 'playing' && ct && (!s.inVehicle || s.driveByActive)) {
      const col = ct.locked ? '#ff3b4a' : (ct.inRange ? '#ffca3a' : '#94a3b8');
      this.targetReticleEl.style.display = 'block';
      this.targetReticleEl.style.left = `${ct.screenX}%`;
      this.targetReticleEl.style.top = `${ct.screenY}%`;
      this.targetReticleEl.style.color = col;
      this.targetLabelEl.textContent = ct.locked ? `🔒 ${ct.label}` : ct.label;
      this.targetLabelEl.style.color = col;
      this.targetHpFill.style.width = `${Math.round(ct.hpRatio * 100)}%`;
      this.targetHpFill.style.background = ct.locked ? '#ff3b4a' : '#ffca3a';
      this.targetDistEl.textContent = `${ct.dist}m${ct.inRange ? '' : ' • DALEKO'}`;
      this.targetDistEl.style.color = ct.inRange ? '#ffca3a' : '#94a3b8';
    } else {
      this.targetReticleEl.style.display = 'none';
    }

    if (this.wheelOpen) {
      ALL_WEAPONS.forEach((wid) => {
        const cfg = WEAPON_PRESETS[wid];
        const curAmmo = s.weaponAmmos[wid] ?? cfg.magSize;
        const maxAmmo = s.weaponMaxAmmos?.[wid] ?? cfg.magSize;
        const ammoEl = this.wheelAmmoEls[wid];
        if (ammoEl) {
          if (cfg.kind === 'melee') {
            ammoEl.textContent = 'WRĘCZ • ∞';
            ammoEl.style.color = '#7dd3fc';
          } else if (s.reloading && s.weapon === wid) {
            ammoEl.textContent = 'PRZEŁAD...';
            ammoEl.style.color = '#ff9f43';
          } else if (curAmmo <= 0) {
            ammoEl.textContent = `0/${maxAmmo} BRAK`;
            ammoEl.style.color = '#ff5c5c';
          } else {
            ammoEl.textContent = wid === 'grenade' ? `×${curAmmo}/${maxAmmo}` : `${curAmmo}/${maxAmmo}`;
            ammoEl.style.color = curAmmo / Math.max(1, maxAmmo) <= 0.25 ? '#ff9f43' : '#ffca3a';
          }
        }
        const fill = this.wheelAmmoFills[wid];
        if (fill) {
          const pct = cfg.kind === 'melee' ? 100 : Math.max(0, Math.min(100, (curAmmo / Math.max(1, maxAmmo)) * 100));
          fill.style.width = `${pct}%`;
          fill.style.background = cfg.kind === 'melee' ? '#3ec6ff' : pct <= 20 ? '#ff4747' : this.getWeaponAccent(wid).color;
        }
      });
      this.refreshWheelVisuals();
    }

    // Radio Station HUD widget update (active while driving OR walking around Los Santos with 3D spatial audio)
    const hasSpatialRadio = s.radioActive || s.radioPortable || s.radioSpatialMode === 'car_exterior_3d';
    if (s.mode === 'playing') {
      this.radioWrap.style.opacity = !s.radioOff && hasSpatialRadio ? '1' : '0.84';
      this.radioWrap.style.transform = 'translateY(0)';
      this.radioWrap.style.pointerEvents = 'auto';
      this.radioWrap.style.borderColor = hasSpatialRadio && !s.radioOff ? s.radioColor : 'rgba(255,255,255,0.2)';
    } else {
      this.radioWrap.style.opacity = '0';
      this.radioWrap.style.transform = 'translateY(-6px)';
      this.radioWrap.style.pointerEvents = 'none';
    }
    const sig = s.radioOff ? 0 : (s.radioSignal ?? 1);
    const mhzStr = s.radioMhz && s.radioMhz > 0 ? `${s.radioMhz.toFixed(1)} FM` : (s.radioFrequency ?? '98.3 FM');
    this.radioStationEl.textContent = !s.radioOff && sig < 0.72 ? `STROJENIE • ${s.radioStation}` : s.radioStation;
    this.radioFreqEl.textContent = mhzStr;
    this.radioFreqEl.style.color = s.radioColor;
    const spMode = s.radioSpatialMode ?? (s.radioActive ? 'dashboard' : s.radioPortable ? 'portable_3d' : 'off');
    this.radioGenreEl.textContent = s.radioOff
      ? s.radioGenre
      : sig < 0.72
        ? 'SZUMY'
        : spMode === 'car_exterior_3d'
          ? `${s.radioGenre} • AUTO 3D`
          : s.radioActive
            ? `${s.radioGenre} • ${s.radioTrackIndexLabel}`
            : s.radioPortable
              ? `${s.radioGenre} • PIESZO 3D`
              : `${s.radioGenre} • [Y]`;
    this.radioTrackEl.textContent = !s.radioOff && sig < 0.45 ? 'Szukanie sygnału FM...' : s.radioTrack;
    this.radioArtistEl.textContent = !s.radioOff && sig < 0.45 ? 'Przewiń lub naciśnij [-] / [+] / [Y]' : s.radioArtist;
    this.radioDot.style.background = s.radioColor;
    this.radioDot.style.boxShadow = s.radioOff ? 'none' : `0 0 8px ${s.radioColor}`;
    for (let i = 0; i < this.radioSignalDots.length; i++) {
      const thresh = (i + 1) * 0.23;
      this.radioSignalDots[i].style.background = !s.radioOff && sig >= thresh ? (sig > 0.85 ? '#5ee68a' : '#ffca3a') : 'rgba(255,255,255,0.16)';
    }
    this.radioProgressFill.style.background = s.radioColor;
    this.radioProgressFill.style.width = `${Math.round(s.radioProgress * 100)}%`;

    if (s.radioOff) {
      this.radioAcousticReadoutEl.textContent = 'Radio wyłączone · Włącza się po wejściu do auta';
      this.radioAcousticReadoutEl.style.color = '#64748b';
    } else {
      const bpmPart = s.radioBpm ? `${s.radioBpm} BPM` : '';
      const cabinPart = s.radioCabinBass ? 'Bas kabiny' : s.radioActive ? 'Otwarty kokpit' : spMode === 'car_exterior_3d' ? 'Zewnętrzne 3D' : 'Przenośne 3D';
      const spdPct = Math.round((s.radioSpeedFx ?? 0) * 100);
      const spdPart = s.radioActive && spdPct > 4 ? `Efekt prędkości +${spdPct}%` : '';
      this.radioAcousticReadoutEl.textContent = [bpmPart, cabinPart, spdPart].filter(Boolean).join(' · ');
      this.radioAcousticReadoutEl.style.color = spdPct > 45 ? '#38bdf8' : s.radioCabinBass ? '#e2e8f0' : '#94a3b8';
    }

    if (spMode === 'dashboard') {
      this.radioSpatialPillBtn.textContent = '🚗 KABINA 3D';
      this.radioSpatialPillBtn.style.borderColor = 'rgba(56, 189, 248, 0.55)';
      this.radioSpatialPillBtn.style.background = 'rgba(56, 189, 248, 0.16)';
      this.radioSpatialPillBtn.style.color = '#7dd3fc';
    } else if (spMode === 'car_exterior_3d') {
      this.radioSpatialPillBtn.textContent = s.radioSpatialHint || '🔊 AUTO 3D';
      this.radioSpatialPillBtn.style.borderColor = 'rgba(255, 202, 58, 0.65)';
      this.radioSpatialPillBtn.style.background = 'rgba(255, 202, 58, 0.18)';
      this.radioSpatialPillBtn.style.color = '#ffe066';
    } else if (s.radioPortable) {
      this.radioSpatialPillBtn.textContent = '🎧 PIESZO 3D';
      this.radioSpatialPillBtn.style.borderColor = 'rgba(94, 230, 138, 0.6)';
      this.radioSpatialPillBtn.style.background = 'rgba(94, 230, 138, 0.18)';
      this.radioSpatialPillBtn.style.color = '#8ff5ae';
    } else {
      this.radioSpatialPillBtn.textContent = '🔇 TYLKO AUTO';
      this.radioSpatialPillBtn.style.borderColor = 'rgba(148, 163, 184, 0.35)';
      this.radioSpatialPillBtn.style.background = 'rgba(30, 41, 59, 0.72)';
      this.radioSpatialPillBtn.style.color = '#94a3b8';
    }

    // Sync active Synthwave / Hip-Hop / Trap preset highlights & interactive track switcher pills
    const isSynthActive = !s.radioOff && s.radioGenreGroup === 'SYNTHWAVE';
    const isHipHopActive = !s.radioOff && s.radioGenreGroup === 'HIP-HOP';
    const isTrapActive = !s.radioOff && s.radioGenreGroup === 'TRAP';
    this.radioSynthPresetBtn.style.background = isSynthActive ? 'rgba(255, 94, 196, 0.36)' : 'rgba(255, 94, 196, 0.10)';
    this.radioSynthPresetBtn.style.borderColor = isSynthActive ? '#ff5ec4' : 'rgba(255, 94, 196, 0.38)';
    this.radioHipHopPresetBtn.style.background = isHipHopActive ? 'rgba(255, 184, 48, 0.36)' : 'rgba(255, 184, 48, 0.10)';
    this.radioHipHopPresetBtn.style.borderColor = isHipHopActive ? '#ffb830' : 'rgba(255, 184, 48, 0.38)';
    this.radioTrapPresetBtn.style.background = isTrapActive ? 'rgba(168, 85, 247, 0.36)' : 'rgba(168, 85, 247, 0.10)';
    this.radioTrapPresetBtn.style.borderColor = isTrapActive ? '#a855f7' : 'rgba(168, 85, 247, 0.38)';

    const trCount = s.radioTrackCount ?? 1;
    const trIdxNow = s.radioTrackIndex ?? 0;
    const pillsKey = `${s.radioIndex}:${trIdxNow}:${trCount}:${s.radioOff ? 1 : 0}:${s.radioColor}`;
    if (pillsKey !== this.radioTrackPillsHash) {
      this.radioTrackPillsHash = pillsKey;
      if (s.radioOff || trCount <= 1) {
        this.radioTrackPillsEl.innerHTML = `<span style="font-size:8px;font-weight:800;color:#64748b;letter-spacing:0.06em;">${s.radioOff ? 'WYBIERZ STACJĘ POWYŻEJ' : 'POJEDYNCZY KANAŁ'}</span>`;
      } else {
        const btnsHtml = Array.from({ length: trCount }, (_, idx) => {
          const act = idx === trIdxNow;
          return `<button data-tp-idx="${idx}" title="Odtwórz utwór ${idx + 1}" style="
            min-width:20px;height:17px;padding:0 5px;border-radius:4px;cursor:pointer;
            font-size:8.5px;font-weight:900;font-variant-numeric:tabular-nums;
            border:1px solid ${act ? s.radioColor : 'rgba(255,255,255,0.16)'};
            background:${act ? `${s.radioColor}38` : 'rgba(24,32,46,0.85)'};
            color:${act ? '#fff' : '#94a3b8'};">${idx + 1}</button>`;
        }).join('');
        this.radioTrackPillsEl.innerHTML = `<span style="font-size:8px;font-weight:900;color:#94a3b8;letter-spacing:0.06em;margin-right:2px;">UTWÓR:</span>${btnsHtml}<span style="margin-left:auto;font-size:8px;font-weight:800;color:#64748b;">[T]</span>`;
      }
    }
    if ((s.radioDjSpeaking || (s.radioIsTalk && s.radioActive && !s.radioOff)) && s.radioDjLine) {
      this.radioDjTickerEl.style.display = 'block';
      this.radioDjTickerEl.style.borderLeftColor = s.radioColor;
      const spk = s.radioSpeaker ?? s.radioDjName ?? 'DJ';
      const icon = !s.radioIsTalk
        ? '🎙'
        : /^CALLER:|^REPORTER:/i.test(spk)
          ? '☎'
          : /BREAKING|CHOPPER|NEWS/i.test(spk)
            ? '📰'
            : '📻';
      this.radioDjTickerEl.textContent = `${icon} ${spk}: "${s.radioDjLine}"`;
    } else {
      this.radioDjTickerEl.style.display = 'none';
    }
    if (typeof s.radioVolume === 'number' && document.activeElement !== this.radioMiniVolSlider) {
      const mPct = Math.round(s.radioVolume * 100);
      this.radioMiniVolSlider.value = String(mPct);
      this.radioMiniVolValEl.textContent = `${mPct}%`;
      this.radioMiniMuteBtn.textContent = s.muted || mPct === 0 ? '🔇' : mPct < 45 ? '🔉' : '🔊';
    }
    this.radioMiniVolSlider.style.accentColor = s.radioColor;
    const eqMult = (s.radioActive || s.radioPortable) && !s.radioOff && !s.muted ? Math.max(0.2, sig) : 0;
    const [rBass = s.radioBeat, rMid = s.radioBeat * 0.85, rHigh = s.radioBeat * 0.7] = s.radioBands ?? [s.radioBeat, s.radioBeat * 0.85, s.radioBeat * 0.7];
    const spdLift = (s.radioSpeedFx ?? 0) * 0.25;
    const tNow = performance.now() * 0.012;
    for (let i = 0; i < this.radioEqBars.length; i++) {
      const bar = this.radioEqBars[i];
      bar.style.background = s.radioColor;
      const bandEnergy = i < 2 ? rBass : i < 5 ? rMid : rHigh;
      const wave = 0.52 + 0.48 * Math.sin(tNow * 1.15 + i * 1.05);
      const val = Math.min(1, bandEnergy + spdLift * (i >= 4 ? 0.6 : 1));
      const h = eqMult > 0.04 ? Math.max(3, Math.round(3 + val * eqMult * (0.55 + wave * 0.6) * 12)) : 2;
      bar.style.height = `${Math.min(15, h)}px`;
    }
    if (this.radioWheelOpen) {
      this.refreshRadioWheel(s.radioIndex);
      const [bass = 0, mid = 0, high = 0] = s.radioBands ?? [s.radioBeat, s.radioBeat * 0.8, s.radioBeat * 0.6];
      const activeAudio = !s.radioOff && !s.muted;
      const actColor = RADIO_STATIONS[this.radioWheelHovered]?.color ?? s.radioColor;
      for (let i = 0; i < this.radioSpecBars.length; i++) {
        const sb = this.radioSpecBars[i];
        sb.style.background = actColor;
        const band = i < 4 ? bass : i < 8 ? mid : high;
        const shimmer = 0.62 + 0.38 * Math.sin(tNow * 1.15 + i * 0.85);
        const h = activeAudio ? Math.max(3, Math.round(3 + Math.min(1, band + spdLift) * shimmer * 19)) : 3;
        sb.style.height = `${Math.min(22, h)}px`;
      }
    }

    // Time-of-day, weather & contracts UI updates
    const nextTimeTxt = `${s.timeLabel} [U]`;
    if (nextTimeTxt !== this.lastTimeBtnTxt) {
      this.lastTimeBtnTxt = nextTimeTxt;
      this.timeBtn.textContent = nextTimeTxt;
    }
    const nextWeatherTxt = `${s.weatherLabel} [V]`;
    if (nextWeatherTxt !== this.lastWeatherBtnTxt) {
      this.lastWeatherBtnTxt = nextWeatherTxt;
      this.weatherBtn.textContent = nextWeatherTxt;
    }
    const pMode = s.perfMode ?? 'balanced';
    if (pMode !== this.lastPerfBtnMode) {
      this.lastPerfBtnMode = pMode;
      if (pMode === 'eco') {
        this.perfBtn.textContent = 'WYDAJNOŚĆ: EKO';
        this.perfBtn.style.borderColor = 'rgba(74, 222, 128, 0.75)';
        this.perfBtn.style.color = '#86efac';
      } else if (pMode === 'high') {
        this.perfBtn.textContent = 'WYDAJNOŚĆ: WYS';
        this.perfBtn.style.borderColor = 'rgba(251, 191, 36, 0.75)';
        this.perfBtn.style.color = '#fde68a';
      } else {
        this.perfBtn.textContent = 'WYDAJNOŚĆ: BAL';
        this.perfBtn.style.borderColor = 'rgba(56, 189, 248, 0.65)';
        this.perfBtn.style.color = '#7dd3fc';
      }
    }

    this.stuntBadgeEl.textContent = `SKOKI: ${s.stuntJumpsDone}/${s.stuntJumpsTotal}`;
    this.stuntBadgeEl.style.color = s.stuntJumpsDone >= s.stuntJumpsTotal ? '#5ee68a' : '#67d6ff';

    const kindColor = (k: HudSnapshot['missionKind']) =>
      k === 'story' ? '#ff9f1c' :
      k === 'heist' ? '#ff42cb' :
      k === 'assassination' ? '#ff3864' :
      k === 'delivery' ? '#10b981' :
      k === 'getaway' ? '#a855f7' :
      k === 'taxi' ? '#ffca3a' :
      k === 'ambulance' ? '#ff4d5a' : '#26e6ff';
    const kindTag = (k: HudSnapshot['missionKind']) =>
      k === 'story' ? 'FABUŁA' :
      k === 'heist' ? 'NAPAD' :
      k === 'assassination' ? 'ZLECENIE' :
      k === 'delivery' ? 'DOSTAWA' :
      k === 'getaway' ? 'UCIECZKA' :
      k === 'taxi' ? 'TAXI' :
      k === 'ambulance' ? 'KARETKA' : 'WYŚCIG';

    const storyDone = s.storyCompletedCount ?? 0;
    const storyTotal = s.storyTotalCount ?? 4;
    this.contractsBtn.textContent = storyTotal > 0 ? `MISJE ${storyDone}/${storyTotal} [J]` : 'MISJE [J]';

    const unreadSms = s.unreadPhoneCount ?? 0;
    this.phoneBtn.textContent = unreadSms > 0 ? `TELEFON (${unreadSms}) [F3]` : 'TELEFON [F3]';
    this.phoneBtn.style.borderColor = unreadSms > 0 ? '#22d3ee' : 'rgba(34, 211, 238, 0.72)';
    this.phoneBtn.style.color = unreadSms > 0 ? '#ffffff' : '#67e8f9';

    const cHash = `${this.contractFilter}|${storyDone}/${storyTotal}|` + s.missionContracts.map((c) => `${c.id}:${s.missionActiveId === c.id ? 1 : 0}:${c.bestTimeSec ?? ''}:${c.completed ? 1 : 0}`).join('|');
    if (cHash !== this.contractRenderedHash) {
      this.contractRenderedHash = cHash;
      this.renderContractsDrawer(s);
    }

    const aiPhoneHash = `${this.phoneTab}|${this.phoneDiff}|${this.phoneBusy ? 1 : 0}|${s.missionActiveId ?? ''}|${unreadSms}|` +
      s.missionContracts.filter((c) => c.isGenerated).map((c) => `${c.id}:${c.phoneUnread ? 1 : 0}`).join('|');
    const phoneInputFocused =
      this.phoneDrawer.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement;
    if (this.phoneDrawerOpen && !phoneInputFocused && aiPhoneHash !== this.phoneRenderedHash) {
      this.phoneRenderedHash = aiPhoneHash;
      this.renderPhoneDrawer(s);
    }

    const ic = s.incomingCall;
    if (ic && s.mode === 'playing' && !this.phoneDrawerOpen) {
      this.incomingCallCard.style.display = 'block';
      this.incomingCallCard.style.borderColor = ic.fixerColor || 'rgba(34,211,238,0.75)';
      if (this.incomingCallRenderedId !== ic.contractId) {
        this.incomingCallRenderedId = ic.contractId;
        const kindTag =
          ic.kind === 'heist' ? 'NAPAD' :
          ic.kind === 'getaway' ? 'UCIECZKA' :
          ic.kind === 'assassination' ? 'LIKWIDACJA' :
          ic.kind === 'delivery' ? 'PRZEMYT' : 'WYŚCIG';
        this.incomingCallBodyEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div style="font-size:9.5px;font-weight:900;letter-spacing:0.06em;color:${ic.fixerColor};">
              ${ic.channel === 'street' ? 'CYNK Z ULICY' : 'POŁĄCZENIE PRZYCHODZĄCE'} • ${ic.fixerName} (${ic.fixerPhone})
            </div>
            <span style="font-size:9px;font-weight:900;padding:1.5px 5px;border-radius:4px;background:rgba(34,197,94,0.18);color:#5ee68a;border:1px solid rgba(94,230,138,0.45);">+$${ic.reward.toLocaleString('en-US')}</span>
          </div>
          <div style="font-size:11.5px;font-weight:900;color:#fff;margin-top:3px;">${ic.title}</div>
          <div style="font-size:9px;color:#cbd5e1;margin-top:2px;line-height:1.3;">${ic.smsPreview}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:7px;">
            <span style="font-size:8px;font-weight:900;color:#94a3b8;letter-spacing:0.05em;">${kindTag}</span>
            <div style="display:flex;gap:5px;">
              <button type="button" data-callact="decline" style="padding:4px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.22);background:rgba(30,41,59,0.92);color:#e2e8f0;font-size:8.5px;font-weight:900;cursor:pointer;">ODRZUĆ</button>
              <button type="button" data-callact="accept" style="padding:4px 9px;border-radius:6px;border:none;background:linear-gradient(135deg,#22d3ee,#22c55e);color:#041219;font-size:8.5px;font-weight:900;cursor:pointer;">ODBIERZ [F7]</button>
            </div>
          </div>`;
      }
      const pct = Math.max(0, Math.min(1, ic.timeLeft / Math.max(0.1, ic.totalTime)));
      this.incomingCallFillEl.style.width = `${(pct * 100).toFixed(1)}%`;
    } else {
      this.incomingCallCard.style.display = 'none';
      if (!ic) this.incomingCallRenderedId = '';
    }

    // Dedicated Illegal Street Race Top-Center HUD + Launch Countdown
    const rs = s.raceState;
    if (rs && rs.active && s.mode === 'playing') {
      this.raceHudWrap.style.display = 'block';
      this.racePosEl.textContent = `${rs.position}/${rs.totalRacers}`;
      this.racePosEl.style.color = rs.position === 1 ? '#ffcf48' : rs.position === 2 ? '#c9d8f0' : '#ff8c42';
      this.raceTimerEl.textContent = `${rs.timeLeft.toFixed(1)}s`;
      const lowTime = rs.timeLeft < 6.0 && !rs.countdownLabel;
      this.raceTimerEl.style.color = lowTime
        ? Math.floor(performance.now() / 160) % 2 === 0
          ? '#ff4d5a'
          : '#ffe3e6'
        : '#26e6ff';
      this.raceHudWrap.style.borderColor = lowTime ? 'rgba(255,77,90,0.9)' : 'rgba(38,230,255,0.72)';
      this.raceCpEl.textContent = `BRAMKA ${rs.checkpoint}/${rs.totalCheckpoints}`;
      const bestTxt = typeof rs.bestTimeSec === 'number' ? `REKORD: ${rs.bestTimeSec.toFixed(1)}s` : 'REKORD: --.-s';
      this.raceMetaEl.textContent = `CZAS: ${rs.elapsed.toFixed(1)}s   •   ${bestTxt}`;
      const pct = Math.min(100, Math.max(0, ((rs.checkpoint - 1) / Math.max(1, rs.totalCheckpoints)) * 100));
      this.raceProgressFill.style.width = `${pct.toFixed(1)}%`;
      this.raceProgressFill.style.background = lowTime ? '#ff4d5a' : 'linear-gradient(90deg, #26e6ff, #ff42cb)';

      if (rs.splitBonusTimer > 0 && rs.splitBonusFlash > 0) {
        this.raceSplitBadgeEl.style.display = 'block';
        this.raceSplitBadgeEl.textContent = `+${rs.splitBonusFlash.toFixed(0)}s BONUS CZASU!`;
      } else {
        this.raceSplitBadgeEl.style.display = 'none';
      }

      if (rs.countdownLabel) {
        this.raceCountdownEl.style.display = 'block';
        this.raceCountdownEl.textContent = rs.countdownLabel;
        this.raceCountdownEl.style.color = rs.countdownLabel === 'GO!' || rs.countdownLabel === 'START!' ? '#5ee68a' : '#ffcf48';
      } else {
        this.raceCountdownEl.style.display = 'none';
      }
    } else {
      this.raceHudWrap.style.display = 'none';
      this.raceCountdownEl.style.display = 'none';
    }

    // Public Transit HUD Pill (Tram / Metro)
    const ts = s.transitState;
    if (ts && s.mode === 'playing' && !(rs && rs.active)) {
      this.transitHudWrap.style.display = 'block';
      this.transitHudWrap.style.borderColor = ts.lineColor;
      this.transitTitleEl.style.color = ts.lineColor;
      this.transitTitleEl.textContent = ts.name;
      this.transitStopEl.textContent = `${ts.stopName}  →  ${ts.nextStopName}`;
      const doorHint =
        ts.kind === 'tram'
          ? `  •  [O] DRZWI: ${ts.doorsOpen ? 'OTWARTE' : 'ZAMKNIĘTE'}  •  [H] DZWONEK`
          : '';
      this.transitSpeedEl.textContent = `${ts.speedKmh} km/h  •  [W/S] PRĘDKOŚĆ${doorHint}  •  [E] WYJDŹ`;
    } else {
      this.transitHudWrap.style.display = 'none';
    }

    if (this.aiQuickBtn) {
      this.aiQuickBtn.textContent = s.aiMissionBusy ? '⚡ GEMINI...' : '⚡ MISJA AI [⇧J]';
      this.aiQuickBtn.disabled = !!s.aiMissionBusy;
      this.aiQuickBtn.style.opacity = s.aiMissionBusy ? '0.68' : '1';
    }

    const escHud = (val: string) =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    if (s.missionActiveId && s.mode === 'playing' && !(rs && rs.active)) {
      this.missionCard.style.display = 'block';
      const col = kindColor(s.missionKind);
      this.missionCard.style.borderColor = s.missionIsGenerated ? 'rgba(192, 132, 252, 0.78)' : col;
      this.missionAiBadgeEl.style.display = s.missionIsGenerated ? 'inline-block' : 'none';
      this.missionTitleEl.style.color = col;
      this.missionTitleEl.textContent = s.missionTitle;
      this.missionObjEl.textContent = s.missionObjective;
      if (s.storyStages && s.storyStages.length > 0) {
        this.missionStagesEl.style.display = 'flex';
        this.missionStagesEl.innerHTML = s.storyStages
          .map((st, idx) => {
            const icon = st.done ? '✓' : st.active ? '▶' : `${idx + 1}.`;
            const stCol = st.done ? '#5ee68a' : st.active ? '#ffcf70' : '#7a879d';
            const deco = st.done ? 'line-through' : 'none';
            const bonusTag =
              typeof st.cashBonus === 'number' && st.cashBonus > 0
                ? `<span style="color:${st.done ? '#4ade80' : '#a78bfa'};font-size:9px;font-weight:800;font-variant-numeric:tabular-nums;flex-shrink:0;">+$${st.cashBonus}</span>`
                : '';
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:10px;font-weight:${st.active ? 800 : 600};color:${stCol};"><span style="text-decoration:${deco};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${icon} ${escHud(st.label)}</span>${bonusTag}</div>`;
          })
          .join('');
      } else {
        this.missionStagesEl.style.display = 'none';
      }
      const earnedCp = s.missionCheckpointBonusesEarned ?? 0;
      if (s.missionRewardSummary?.bonusCondition || earnedCp > 0) {
        this.missionBonusCondEl.style.display = 'block';
        const parts: string[] = [];
        if (earnedCp > 0) parts.push(`PUNKTY KONTROLNE: +$${earnedCp.toLocaleString('en-US')}`);
        if (s.missionRewardSummary?.bonusCondition) parts.push(`BONUS: ${s.missionRewardSummary.bonusCondition}`);
        this.missionBonusCondEl.textContent = parts.join('  •  ');
      } else {
        this.missionBonusCondEl.style.display = 'none';
      }
      const distTxt = typeof s.missionDistMeters === 'number' && s.missionDistMeters > 0 ? `  •  ${s.missionDistMeters} m` : '';
      const timerTxt = s.missionTimer > 0 ? `  •  ${s.missionTimer.toFixed(1)}s` : '';
      const rewardBonus =
        s.missionWeaponDrop && s.missionWeaponDrop !== 'none'
          ? `  •  🎁 ${WEAPON_PRESETS[s.missionWeaponDrop].shortName}`
          : s.missionBonusLoot
            ? `  •  ★ ${s.missionBonusLoot}`
            : '';
      this.missionMetaEl.textContent = `+$${s.missionReward.toLocaleString('en-US')}${distTxt}${timerTxt}${rewardBonus}`;
      if (s.missionProgress > 0.01) {
        this.missionBarWrap.style.display = 'block';
        this.missionBarFill.style.background = col;
        this.missionBarFill.style.width = `${Math.round(s.missionProgress * 100)}%`;
      } else {
        this.missionBarWrap.style.display = 'none';
      }
    } else {
      this.missionCard.style.display = 'none';
    }

    // Dynamic Mission Passed / Itemized Reward Breakdown Overlay
    const rp = s.missionRewardPopup;
    if (rp && s.mode === 'playing') {
      this.missionRewardCard.style.display = 'block';
      const key = `${rp.title}|${rp.totalCash}|${rp.checkpointCash}|${rp.isGenerated ? 1 : 0}`;
      if (key !== this.missionRewardRenderedKey) {
        this.missionRewardRenderedKey = key;
        const rows: Array<[string, string, string]> = [
          ['Wypłata podstawowa', `+$${rp.baseCash.toLocaleString('en-US')}`, '#e2e8f0'],
        ];
        if (rp.checkpointCash > 0) {
          rows.push(['Premie za punkty', `+$${rp.checkpointCash.toLocaleString('en-US')}`, '#c4b5fd']);
        }
        if (rp.timeBonusCash > 0) {
          rows.push(['Premia za czas / zwycięstwo', `+$${rp.timeBonusCash.toLocaleString('en-US')}`, '#67e8f9']);
        }
        if (rp.multiplierCash > 0) {
          rows.push(['Mnożnik ryzyka i łup', `+$${rp.multiplierCash.toLocaleString('en-US')}`, '#fde047']);
        }
        if (rp.empireCash > 0) {
          rows.push(['Bonus imperium', `+$${rp.empireCash.toLocaleString('en-US')}`, '#86efac']);
        }
        const perks: string[] = [];
        if (rp.weaponDrop) perks.push(`🎁 ${escHud(rp.weaponDrop)}`);
        if (rp.bonusLoot) perks.push(`★ ${escHud(rp.bonusLoot)}`);
        if (rp.armorRefill) perks.push('🛡 PANCERZ 100%');
        if (rp.nitroRefill) perks.push('🔥 NITRO 100%');
        this.missionRewardBodyEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="font-size:10px;font-weight:900;letter-spacing:0.12em;color:#5ee68a;">MISJA UKOŃCZONA</span>
              ${rp.isGenerated ? `<span style="font-size:8px;font-weight:900;color:#f3e8ff;background:rgba(147,51,234,0.42);border:1px solid rgba(192,132,252,0.65);padding:1px 5px;border-radius:3px;">⚡ GEMINI AI</span>` : ''}
            </div>
            <button type="button" data-mract="close" style="background:transparent;border:none;color:#94a3b8;font-size:12px;font-weight:900;cursor:pointer;padding:0 3px;">✕</button>
          </div>
          <div style="font-size:14px;font-weight:900;color:#ffffff;margin-top:4px;letter-spacing:0.02em;">${escHud(rp.title)}</div>
          <div style="font-size:9.5px;font-weight:800;color:#c084fc;letter-spacing:0.06em;margin-top:1px;">${escHud(rp.codename)}</div>
          <div style="margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,255,255,0.12);display:flex;flex-direction:column;gap:3px;font-variant-numeric:tabular-nums;">
            ${rows.map(([lbl, val, col]) => `<div style="display:flex;justify-content:space-between;font-size:10.5px;"><span style="color:#94a3b8;">${lbl}</span><span style="font-weight:800;color:${col};">${val}</span></div>`).join('')}
          </div>
          <div style="margin-top:7px;padding-top:7px;border-top:1px solid rgba(94,230,138,0.32);display:flex;justify-content:space-between;align-items:baseline;font-variant-numeric:tabular-nums;">
            <span style="font-size:10px;font-weight:800;color:#cbd5e1;letter-spacing:0.06em;">ŁĄCZNA WYPŁATA</span>
            <div style="display:flex;align-items:baseline;gap:8px;">
              <span style="font-size:16px;font-weight:900;color:#5ee68a;">+$${rp.totalCash.toLocaleString('en-US')}</span>
              <span style="font-size:10px;font-weight:800;color:#ffd23f;">+${rp.reputationBonus} REP</span>
            </div>
          </div>
          ${perks.length > 0 ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:7px;">${perks.map((p) => `<span style="font-size:8.5px;font-weight:800;color:#e2e8f0;background:rgba(30,41,59,0.92);border:1px solid rgba(255,255,255,0.14);padding:2px 6px;border-radius:4px;">${p}</span>`).join('')}</div>` : ''}
          <button type="button" data-mract="newai" style="margin-top:9px;width:100%;padding:6px 10px;border-radius:6px;border:none;background:linear-gradient(135deg,#9333ea,#ec4899);color:#ffffff;font-size:10px;font-weight:900;letter-spacing:0.06em;cursor:pointer;">⚡ NOWA MISJA GEMINI [⇧J]</button>
        `;
      }
    } else {
      this.missionRewardCard.style.display = 'none';
      this.missionRewardRenderedKey = '';
    }

    // Cinematic Story Radio / Live Tactical Dispatch Banner
    if (s.storyDialogue && s.mode === 'playing') {
      this.storyDialogueWrap.style.display = 'block';
      if (s.storyDialogue.isDispatch) {
        const callsign = s.storyDialogue.callsign || s.storyDialogue.speaker;
        const codeTag = s.storyDialogue.code ? ` • ${s.storyDialogue.code}` : '';
        this.storyDialogueWrap.style.borderColor = 'rgba(34, 211, 238, 0.55)';
        this.storyDialogueWrap.style.borderLeftColor = '#22d3ee';
        this.storyDialogueSpeakerEl.style.color = '#22d3ee';
        this.storyDialogueSpeakerEl.textContent = `📡 CENTRALA NA ŻYWO [${callsign}${codeTag}] — ${s.storyDialogue.speaker}`;
      } else {
        this.storyDialogueWrap.style.borderColor = 'rgba(255, 159, 28, 0.45)';
        this.storyDialogueWrap.style.borderLeftColor = '#ff9f1c';
        this.storyDialogueSpeakerEl.style.color = '#ff9f1c';
        this.storyDialogueSpeakerEl.textContent = `${s.storyDialogue.speaker} • ${s.storyDialogue.role}`;
      }
      this.storyDialogueLineEl.textContent = s.storyDialogue.line;
    } else {
      this.storyDialogueWrap.style.display = 'none';
    }

    // Garage & Customization drawer live rendering
    const statsKey = s.garageStats
      ? `${s.garageStats.speed},${s.garageStats.accel},${s.garageStats.grip},${s.garageStats.nitro},${s.garageStats.horsepower ?? 0}`
      : '0';
    const gHash = `${this.garageTab}|${s.inVehicle ? 1 : 0}|${s.vehicleName}|${Math.round(s.vehicleHealth)}|${s.garageBodyColor}|${s.garagePaintFinish}|${s.garagePearlColor ?? ''}|${s.garageRimStyle}|${s.garageRimColor}|${s.garageSpoilerStyle}|${s.garageNeonColor ?? 'off'}|${s.garageNeonMode ?? 'steady'}|${s.garageNeonLayout ?? 'full'}|${s.garageNitroFlameColor ?? 'def'}|${s.garageEngineLevel}|${s.garageTurboLevel}|${s.garageNitroLevel ?? 0}|${s.nearGarageBayName ?? ''}|${statsKey}|${Math.floor(s.cash / 50)}|${s.wantedLevel}|${s.garageSaved.map((c) => c.id).join(',')}`;
    const garageInputFocused =
      this.garageDrawer.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement;
    if (this.garageDrawerOpen && !garageInputFocused && gHash !== this.garageRenderedHash) {
      this.garageRenderedHash = gHash;
      this.renderGarageDrawer(s);
    }

    // Properties, Garages & Businesses button badge and live drawer rendering
    this.propsBtn.textContent =
      s.propertiesPendingIncome > 0
        ? `NIERUCHOMOŚCI [P] +$${s.propertiesPendingIncome.toLocaleString('en-US')}`
        : `NIERUCHOMOŚCI [P] (${s.propertiesOwnedCount}/${s.propertiesList.length})`;

    const emp = s.realEstateSummary;
    const dayPct = Math.round((emp?.dayProgress ?? 0) * 100);
    const pHash = `${this.propsFilter}|${s.propertiesOwnedCount}|${s.propertiesPendingIncome}|${emp?.dayNumber ?? 1}|${Math.floor((emp?.dayProgress ?? 0) * 12)}|${emp?.totalDailyIncome ?? 0}|${emp?.garageCapacity ?? 6}|${s.garageSaved.length}|${s.hasGameSave ? 1 : 0}|${s.saveLabel}|${s.inVehicle ? 1 : 0}|${Math.floor(s.cash / 50)}|${s.propertiesList.map((p) => `${p.id}:${p.owned ? 1 : 0}:${p.level}:${p.pendingIncome}`).join(',')}`;
    if (this.propsDrawerOpen && pHash !== this.propsRenderedHash) {
      this.propsRenderedHash = pHash;
      const filteredProps =
        this.propsFilter === 'all' ? s.propertiesList : s.propertiesList.filter((p) => p.category === this.propsFilter);

      const safeCount = s.propertiesList.filter((p) => p.category === 'safehouse' && p.owned).length;
      const garCount = s.propertiesList.filter((p) => p.category === 'garage' && p.owned).length;
      const bizCount = s.propertiesList.filter((p) => p.category === 'business' && p.owned).length;

      const tabs: Array<{ id: GameHud['propsFilter']; label: string }> = [
        { id: 'all', label: `WSZYSTKIE (${s.propertiesOwnedCount}/${s.propertiesList.length})` },
        { id: 'safehouse', label: `KRYJÓWKI (${safeCount})` },
        { id: 'garage', label: `GARAŻE (${garCount})` },
        { id: 'business', label: `BIZNESY (${bizCount})` },
      ];
      const tabsHtml = tabs
        .map((t) => {
          const active = this.propsFilter === t.id;
          return `<button data-pcat="${t.id}" style="flex:1;padding:4px 4px;border-radius:4px;border:1px solid ${active ? '#5ee68a' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(94,230,138,0.18)' : 'rgba(20,27,38,0.85)'};color:${active ? '#5ee68a' : '#9ab0c9'};font-size:8.5px;font-weight:800;cursor:pointer;white-space:nowrap;">${t.label}</button>`;
        })
        .join('');

      const listHtml = filteredProps
        .map((p) => {
          const canAfford = s.cash >= p.price;
          const catCol =
            p.category === 'garage'
              ? { border: 'rgba(255, 159, 28, 0.38)', accent: '#ff9f1c', tag: 'GARAŻ', buyLabel: 'KUP GARAŻ' }
              : p.category === 'business'
                ? { border: 'rgba(38, 230, 255, 0.38)', accent: '#26e6ff', tag: 'BIZNES', buyLabel: 'KUP BIZNES' }
                : { border: 'rgba(94, 230, 138, 0.34)', accent: '#5ee68a', tag: 'KRYJÓWKA', buyLabel: 'KUP KRYJÓWKĘ' };
          const borderCol = p.owned ? 'rgba(255, 202, 58, 0.52)' : catCol.border;
          const statusTag = p.owned
            ? `<span style="font-size:9px;font-weight:800;color:#ffca3a;letter-spacing:0.06em;">POZIOM ${p.level}/${p.maxLevel}</span>`
            : `<span style="font-size:10px;font-weight:800;color:${canAfford ? '#5ee68a' : '#ff8080'};">$${p.price.toLocaleString('en-US')}</span>`;

          const canUpgrade = p.owned && p.nextUpgradeCost !== null && s.cash >= p.nextUpgradeCost;
          const upgradeBtn =
            p.owned && p.nextUpgradeCost !== null
              ? `<button data-pact="upgrade" data-pval="${p.id}" ${canUpgrade ? '' : 'disabled'} style="padding:4px 6px;border-radius:4px;border:1px solid ${canUpgrade ? 'rgba(38,230,255,0.5)' : 'rgba(255,255,255,0.12)'};background:${canUpgrade ? 'rgba(38,230,255,0.16)' : '#1a2230'};color:${canUpgrade ? '#26e6ff' : '#6c7c91'};font-size:9px;font-weight:800;cursor:${canUpgrade ? 'pointer' : 'not-allowed'};">ULEPSZ $${p.nextUpgradeCost.toLocaleString('en-US')}</button>`
              : p.owned
                ? `<span style="padding:4px 6px;border-radius:4px;border:1px solid rgba(255,202,58,0.3);background:rgba(255,202,58,0.1);color:#ffca3a;font-size:8.5px;font-weight:800;">MAKS POZIOM</span>`
                : '';

          const actionBtns = p.owned
            ? `<button data-pact="collect" data-pval="${p.id}" ${p.pendingIncome > 0 ? '' : 'disabled'} style="flex:1;padding:4px 6px;border-radius:4px;border:none;background:${p.pendingIncome > 0 ? '#5ee68a' : '#263242'};color:${p.pendingIncome > 0 ? '#0b111a' : '#7f93ad'};font-size:9px;font-weight:800;cursor:${p.pendingIncome > 0 ? 'pointer' : 'not-allowed'};">ODBIERZ +$${p.pendingIncome.toLocaleString('en-US')}</button>
               ${upgradeBtn}
               <button data-pact="gps" data-pval="${p.x},${p.z}" style="padding:4px 6px;border-radius:4px;border:1px solid rgba(255,202,58,0.4);background:#262b36;color:#ffd23f;font-size:9px;font-weight:800;cursor:pointer;">GPS</button>
               ${p.category === 'garage' || p.category === 'safehouse' ? `<button data-pact="saveCar" ${s.inVehicle ? '' : 'disabled'} style="padding:4px 6px;border-radius:4px;border:1px solid rgba(255,140,26,0.4);background:${s.inVehicle ? '#2b241d' : '#1b222e'};color:${s.inVehicle ? '#ffad42' : '#6c7c91'};font-size:9px;font-weight:800;cursor:${s.inVehicle ? 'pointer' : 'not-allowed'};">AUTO</button>` : ''}`
            : `<button data-pact="buy" data-pval="${p.id}" ${canAfford ? '' : 'disabled'} style="flex:1;padding:4px 6px;border-radius:4px;border:none;background:${canAfford ? catCol.accent : '#2a3342'};color:${canAfford ? '#0b111a' : '#8596ad'};font-size:9px;font-weight:800;cursor:${canAfford ? 'pointer' : 'not-allowed'};">${canAfford ? catCol.buyLabel : 'ZA MAŁO GOTÓWKI'}</button>
               <button data-pact="gps" data-pval="${p.x},${p.z}" style="padding:4px 6px;border-radius:4px;border:1px solid rgba(255,202,58,0.4);background:#262b36;color:#ffd23f;font-size:9px;font-weight:800;cursor:pointer;">GPS</button>`;

          return `<div style="background:rgba(20,26,38,0.94);border:1px solid ${borderCol};border-radius:7px;padding:7px 8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <div style="display:flex;align-items:center;gap:5px;min-width:0;">
                <span style="font-size:8px;font-weight:900;padding:1px 4px;border-radius:3px;background:${catCol.accent}22;color:${catCol.accent};border:1px solid ${catCol.accent}55;flex-shrink:0;">${catCol.tag}</span>
                <span style="font-size:11px;font-weight:800;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.name}</span>
              </div>
              ${statusTag}
            </div>
            <div style="display:flex;justify-content:space-between;font-size:9px;color:#9ab0c9;margin-top:3px;">
              <span>${p.district}</span>
              <span style="color:#8cf0b2;font-weight:700;">+$${p.effectiveDailyIncome.toLocaleString('en-US')}/dzień • ${p.carSlots} miejsc</span>
            </div>
            <div style="font-size:8.5px;color:#b7c6db;margin-top:2px;">${p.perkLabel}</div>
            <div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;">${actionBtns}</div>
          </div>`;
        })
        .join('');

      const perkBadges = [
        emp && emp.garageDiscountPct > 0 ? `-${emp.garageDiscountPct}% LS CUSTOMS` : '',
        emp && emp.heistBonusPct > 0 ? `+${emp.heistBonusPct}% NAPADY/DOSTAWY` : '',
        `MIEJSCA NA AUTA: ${s.garageSaved.length}/${emp?.garageCapacity ?? 6}`,
      ]
        .filter(Boolean)
        .map((txt) => `<span style="font-size:8.5px;font-weight:800;padding:2px 5px;border-radius:4px;background:rgba(38,230,255,0.12);color:#7fe8ff;border:1px solid rgba(38,230,255,0.28);">${txt}</span>`)
        .join('');

      this.propsBodyEl.innerHTML = `
        <div style="background:rgba(18,28,30,0.94);border:1px solid rgba(94,230,138,0.34);border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:10px;font-weight:900;color:#dce4f0;">DZIEŃ #${emp?.dayNumber ?? 1} • POSIADANE: ${s.propertiesOwnedCount}/${s.propertiesList.length}</span>
            <span style="font-size:10px;font-weight:900;color:#5ee68a;">+$${(emp?.totalDailyIncome ?? 0).toLocaleString('en-US')}/dzień</span>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:8.5px;color:#9ab0c9;margin-bottom:2px;">
              <span>Następna wypłata ${s.propertiesOwnedCount > 0 ? `za ${emp?.secondsLeft ?? 28}s` : '(kup nieruchomość)'}</span>
              <span style="color:#ffca3a;font-weight:800;">SEJF: +$${s.propertiesPendingIncome.toLocaleString('en-US')}</span>
            </div>
            <div style="height:4px;border-radius:99px;background:rgba(255,255,255,0.1);overflow:hidden;">
              <div style="width:${dayPct}%;height:100%;background:linear-gradient(90deg,#38e36f,#26e6ff);"></div>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">${perkBadges}</div>
          <div style="display:flex;gap:5px;">
            <button data-pact="collectAll" ${s.propertiesPendingIncome > 0 ? '' : 'disabled'} style="flex:1;padding:5px 7px;border-radius:5px;border:none;background:${s.propertiesPendingIncome > 0 ? '#5ee68a' : '#25333d'};color:${s.propertiesPendingIncome > 0 ? '#0b111a' : '#7f93ad'};font-size:9px;font-weight:800;cursor:${s.propertiesPendingIncome > 0 ? 'pointer' : 'not-allowed'};">ODBIERZ WSZYSTKO</button>
            <button data-pact="openGarage" style="padding:5px 7px;border-radius:5px;border:1px solid rgba(255,140,26,0.45);background:#2a241f;color:#ffad42;font-size:9px;font-weight:800;cursor:pointer;">GARAŻ (${s.garageSaved.length}/${emp?.garageCapacity ?? 6})</button>
          </div>
          <div style="display:flex;gap:5px;">
            <button data-pact="saveGame" ${s.propertiesOwnedCount > 0 ? '' : 'disabled'} style="flex:1;padding:5px 7px;border-radius:5px;border:none;background:${s.propertiesOwnedCount > 0 ? '#4cb5ff' : '#25303d'};color:${s.propertiesOwnedCount > 0 ? '#08121c' : '#7f93ad'};font-size:9px;font-weight:800;cursor:${s.propertiesOwnedCount > 0 ? 'pointer' : 'not-allowed'};">ZAPISZ GRĘ</button>
            <button data-pact="loadGame" ${s.hasGameSave ? '' : 'disabled'} style="flex:1;padding:5px 7px;border-radius:5px;border:1px solid rgba(255,255,255,0.2);background:${s.hasGameSave ? '#28364a' : '#1b222e'};color:${s.hasGameSave ? '#fff' : '#6c7c91'};font-size:9px;font-weight:800;cursor:${s.hasGameSave ? 'pointer' : 'not-allowed'};">WCZYTAJ ZAPIS</button>
          </div>
          ${s.saveLabel ? `<div style="font-size:8.5px;color:#9ab0c9;text-align:center;">Ostatni zapis: ${s.saveLabel}</div>` : ''}
        </div>
        <div style="display:flex;gap:4px;">${tabsHtml}</div>
        <div style="display:flex;flex-direction:column;gap:5px;">${listHtml}</div>
      `;
    }

    // Online Multiplayer button badge, synced Race/Heist HUD pills & drawer live rendering
    const mpOnlineCount = (s.mpPlayers?.length ?? 0) + 1;
    const mpConn = !!s.mpConnected;
    this.mpBtn.textContent = mpConn ? `ONLINE (${mpOnlineCount}) [F4]` : 'OFFLINE [F4]';
    this.mpBtn.style.color = mpConn ? '#5ee68a' : '#ff8080';
    this.mpBtn.style.borderColor = mpConn ? 'rgba(94, 230, 138, 0.68)' : 'rgba(255, 92, 92, 0.68)';

    const mpRace = s.mpRace;
    const myMpRacer = mpRace?.participants.find((p) => p.id === s.mpSelfId);
    if (mpRace && myMpRacer && s.mode === 'playing' && (mpRace.status === 'countdown' || mpRace.status === 'racing')) {
      this.mpRacePill.style.display = 'block';
      const totalCps = mpRace.checkpoints.length;
      const doneCps = myMpRacer.checkpointIndex;
      const sorted = [...mpRace.participants].sort((a, b) => {
        if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
        if (a.rank !== null) return -1;
        if (b.rank !== null) return 1;
        return b.checkpointIndex - a.checkpointIndex;
      });
      const pos = Math.max(1, sorted.findIndex((p) => p.id === s.mpSelfId) + 1);
      this.mpRacePillTitle.innerHTML = `<span>🏁 ${mpRace.title}</span><span>${pos}/${mpRace.participants.length}</span>`;
      this.mpRacePillSub.textContent =
        mpRace.status === 'countdown'
          ? `START ZA ${mpRace.countdownSec}s — PRZYGOTUJ SIĘ!`
          : myMpRacer.rank !== null
            ? `META! MIEJSCE #${myMpRacer.rank}`
            : `BRAMKA ${Math.min(doneCps + 1, totalCps)}/${totalCps} • PULA $${mpRace.rewardPool.toLocaleString('en-US')}`;
      this.mpRacePillFill.style.width = `${Math.round((doneCps / Math.max(1, totalCps)) * 100)}%`;
    } else {
      this.mpRacePill.style.display = 'none';
    }

    const mpHeist = s.mpHeist;
    const inMpHeist = !!(mpHeist && mpHeist.members.some((m) => m.id === s.mpSelfId));
    const showHeistPill = !!(mpHeist && inMpHeist && s.mode === 'playing' && mpHeist.phase !== 'lobby' && mpHeist.phase !== 'completed');
    if (showHeistPill && mpHeist) {
      this.mpHeistPill.style.display = 'block';
      this.mpHeistPill.style.width = '368px';
      const hx = mpHeist.heliExtraction;
      const heliUrgent = !!(hx && hx.active && hx.status === 'hovering' && hx.windowSec <= 8);
      this.mpHeistPill.style.borderColor = mpHeist.drillJammed || heliUrgent ? '#ef4444' : hx?.active ? '#3dff9e' : '#ffcf48';
      const phaseLabels: Record<string, string> = {
        approach: 'JEDŹ DO BANKU — HAKER DO TERMINALA, KIEROWCA DO STREFY AUTA',
        hack_security: `ETAP 1: HAKOWANIE ZABEZPIECZEŃ (${Math.round(mpHeist.securityHackProgress)}%)`,
        drill_vault: mpHeist.drillJammed
          ? '⚠️ WIERTŁO ZACIĘTE! NACIŚNIJ [E] PRZY SKARBCU!'
          : `ETAP 2: WIERCENIE SKARBCA (${Math.round(mpHeist.drillProgress)}%) • TEMP. ${Math.round(mpHeist.drillHeat)}%`,
        breach: `WIERCENIE SKARBCA (${Math.round(mpHeist.breachProgress)}%) — UTRZYMAJ POZYCJĘ`,
        loot: `ETAP 3: ZBIERZ WORKI ZE ZŁOTEM (${mpHeist.lootBagsCollected}/${mpHeist.lootBagsTotal})`,
        getaway: hx?.active
          ? hx.status === 'inbound'
            ? `🚁 ŚMIGŁOWIEC W DRODZE (${hx.etaSec}s) -> ${hx.lzName} (${hx.district})`
            : `🚁 EWAKUACJA NA ${hx.lzName} — WSIĄDŹ [E]! OKNO: ${hx.windowSec}s`
          : 'ETAP 4: SKOORDYNOWANA UCIECZKA DO KRYJÓWKI!',
        escape: hx?.active
          ? `🚁 EWAKUACJA POWIETRZNA: ${hx.lzName} (${hx.status === 'inbound' ? `PRZYLOT ${hx.etaSec}s` : `OKNO ${hx.windowSec}s`})`
          : 'ETAP 4: UCIEKAJ DO ZIELONEGO PUNKTU EWAKUACJI!',
      };
      const heistPillKey = `${mpHeist.heistId}|${mpHeist.phase}|${Math.round(mpHeist.securityHackProgress)}|${Math.round(mpHeist.drillProgress)}|${mpHeist.drillJammed ? 1 : 0}|${mpHeist.getawayCarReady ? 1 : 0}|${mpHeist.lootBagsCollected}|${hx ? `${hx.lzId}:${hx.status}:${hx.etaSec}:${hx.windowSec}:${hx.flareLit ? 1 : 0}:${hx.boardedMemberIds.length}` : '0'}|${mpHeist.members.map((m) => `${m.id}:${m.role}:${m.escaped ? 1 : 0}:${m.inGetawayZone ? 1 : 0}:${m.arrived ? 1 : 0}:${m.lootCarried}`).join(',')}`;
      if (heistPillKey !== this.lastMpHeistPillHash) {
        this.lastMpHeistPillHash = heistPillKey;
        const gangTagBadge = mpHeist.gangTag
          ? `<span style="color:${this.escHtml(mpHeist.gangColor ?? '#ff5ec4')};margin-right:4px;">[${this.escHtml(mpHeist.gangTag)}]</span>`
          : '';
        this.mpHeistPillTitle.innerHTML = `<span>🏦 ${gangTagBadge}${this.escHtml(mpHeist.title)}</span><span style="color:#5ee68a;">+$${mpHeist.rewardPerPlayer.toLocaleString('en-US')}</span>`;
        this.mpHeistPillSub.textContent = phaseLabels[mpHeist.phase] ?? mpHeist.phase.toUpperCase();
        this.mpHeistPillSub.style.color = mpHeist.drillJammed || heliUrgent ? '#fca5a5' : '#f1f5f9';

        const s1Done = mpHeist.securityDisabled || mpHeist.securityHackProgress >= 100;
        const s2Done = mpHeist.drillProgress >= 100 || mpHeist.phase === 'loot' || mpHeist.phase === 'getaway' || mpHeist.phase === 'escape';
        const s3Done = mpHeist.getawayCarReady;
        const s4Done = mpHeist.phase === 'getaway' || mpHeist.phase === 'escape';
        const stageChip = (lbl: string, done: boolean, active: boolean, col: string) =>
          `<span style="font-size:7.5px;font-weight:900;padding:1px 5px;border-radius:4px;background:${done ? 'rgba(61,255,158,0.18)' : active ? `${col}26` : 'rgba(255,255,255,0.05)'};border:1px solid ${done ? '#3dff9e' : active ? col : 'rgba(255,255,255,0.14)'};color:${done ? '#5ee68a' : active ? col : '#94a3b8'};">${done ? '✓ ' : ''}${lbl}</span>`;
        const roleDisplay: Record<string, string> = { HAKER: 'HAKER', STRZELEC: 'STRZELEC', KIEROWCA: 'KIEROWCA', DEMOLITION: 'SAPER' };
        const stagesHtml = [
          stageChip(`1. HAK ${Math.round(mpHeist.securityHackProgress)}%`, s1Done, mpHeist.phase === 'hack_security', '#38bdf8'),
          stageChip(`2. WIERTŁO ${Math.round(mpHeist.drillProgress)}%`, s2Done, mpHeist.phase === 'drill_vault', mpHeist.drillJammed ? '#ef4444' : '#fbbf24'),
          stageChip(s3Done ? '3. AUTO GOTOWE +20%' : '3. BRAK AUTA', s3Done, !s3Done && mpHeist.phase !== 'approach', '#4ade80'),
          stageChip(hx?.active ? `4. 🚁 LZ +${hx.bonusPct}%` : '4. UCIECZKA', false, s4Done, '#3dff9e'),
        ].join('');

        const heliBarHtml =
          hx && hx.active
            ? `<div style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:4px;padding:3px 6px;margin-bottom:3px;border-radius:5px;background:${heliUrgent ? 'rgba(239,68,68,0.2)' : 'rgba(16,42,36,0.9)'};border:1px solid ${heliUrgent ? '#f97316' : '#3dff9e66'};font-size:8px;font-weight:900;">
                <span style="color:${heliUrgent ? '#fdba74' : '#5ee68a'};">🚁 ${this.escHtml(hx.lzName)} • ★${hx.heatLevel}</span>
                <span style="color:#e2e8f0;">${hx.status === 'inbound' ? `PRZYLOT ${hx.etaSec}s` : `OKNO ${hx.windowSec}s`} • ${hx.flareLit ? '🟢 FLARA' : '⚪ FLARA [E]'} • 👥 ${hx.boardedMemberIds.length}/${mpHeist.members.length}</span>
              </div>`
            : '';

        const crewHtml = mpHeist.members
          .map((m) => {
            const stColor = m.escaped ? '#5ee68a' : m.inGetawayZone ? '#4ade80' : m.arrived ? '#26e6ff' : '#ffcf48';
            const stLabel = m.escaped ? 'NA POKŁADZIE' : m.inGetawayZone ? 'AUTO OK' : m.arrived ? 'NA MIEJSCU' : 'W DRODZE';
            const lootTxt = m.lootCarried > 0 ? ` • 💼${m.lootCarried}` : '';
            return `<span style="font-size:8px;font-weight:800;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,0.06);border:1px solid ${stColor}55;color:#f1f5f9;">${this.escHtml(m.name)} <span style="color:#ffcf48;">${this.escHtml(roleDisplay[m.role] ?? m.role)}</span> <span style="color:${stColor};">${stLabel}${lootTxt}</span></span>`;
          })
          .join('');
        this.mpHeistPillCrew.innerHTML = `<div style="width:100%;display:flex;flex-wrap:wrap;gap:3px;margin-bottom:3px;">${stagesHtml}</div>${heliBarHtml}${crewHtml}`;
      }

      const pct =
        mpHeist.phase === 'approach'
          ? 8
          : mpHeist.phase === 'hack_security'
            ? 10 + mpHeist.securityHackProgress * 0.25
            : mpHeist.phase === 'drill_vault' || mpHeist.phase === 'breach'
              ? 35 + Math.max(mpHeist.drillProgress, mpHeist.breachProgress) * 0.33
              : mpHeist.phase === 'loot'
                ? 68 + (mpHeist.lootBagsCollected / Math.max(1, mpHeist.lootBagsTotal)) * 20
                : hx && hx.active && hx.status === 'hovering'
                  ? Math.max(10, Math.round((hx.windowSec / Math.max(1, hx.maxWindowSec)) * 100))
                  : 94;
      this.mpHeistPillFill.style.width = `${Math.round(pct)}%`;
      this.mpHeistPillFill.style.background =
        mpHeist.drillJammed || heliUrgent
          ? 'linear-gradient(90deg,#ef4444,#f97316)'
          : 'linear-gradient(90deg,#38bdf8,#ffcf48,#3dff9e)';
    } else {
      this.mpHeistPill.style.display = 'none';
    }

    // Live Online Gang Turf Control Banner (when standing inside any of the 6 district turf zones)
    const activeTurf = s.mpActiveTurf ?? null;
    if (activeTurf && s.mode === 'playing') {
      const raceVisible = this.mpRacePill.style.display === 'block';
      this.mpTurfPill.style.display = 'block';
      this.mpTurfPill.style.top = showHeistPill ? '176px' : raceVisible ? '122px' : '56px';
      const borderCol = activeTurf.contested
        ? '#f97316'
        : activeTurf.ownerGangColor ?? activeTurf.capturingGangColor ?? '#38bdf8';
      this.mpTurfPill.style.borderColor = borderCol;
      const turfPillKey = `${activeTurf.zoneId}|${activeTurf.contested ? 1 : 0}|${activeTurf.ownerGangId ?? ''}|${activeTurf.capturingGangTag ?? ''}|${Math.round(activeTurf.captureProgress)}|${s.mpMyGangId ?? ''}|${activeTurf.presentGangs.map((g) => `${g.tag}:${g.count}`).join(',')}`;
      if (turfPillKey !== this.lastMpTurfPillHash) {
        this.lastMpTurfPillHash = turfPillKey;
        const ownerBadge = activeTurf.contested
          ? `<span style="padding:1px 6px;border-radius:4px;background:rgba(249,115,22,0.24);border:1px solid #f97316;color:#fdba74;font-size:8.5px;">⚔️ WALKA O STREFĘ!</span>`
          : activeTurf.ownerGangTag
            ? `<span style="padding:1px 6px;border-radius:4px;background:${this.escHtml(activeTurf.ownerGangColor ?? '#3dff9e')}26;border:1px solid ${this.escHtml(activeTurf.ownerGangColor ?? '#3dff9e')};color:${this.escHtml(activeTurf.ownerGangColor ?? '#3dff9e')};font-size:8.5px;">[${this.escHtml(activeTurf.ownerGangTag)}] ${this.escHtml(activeTurf.ownerGangName ?? '')}</span>`
            : `<span style="padding:1px 6px;border-radius:4px;background:rgba(148,163,184,0.18);border:1px solid #64748b;color:#cbd5e1;font-size:8.5px;">NEUTRALNA</span>`;
        this.mpTurfPillTitle.innerHTML = `<span>🏴 ${this.escHtml(activeTurf.district)} • ${this.escHtml(activeTurf.name)}</span>${ownerBadge}`;

        const isMyOwned = !!(s.mpMyGangId && activeTurf.ownerGangId === s.mpMyGangId && !activeTurf.contested);
        const subLeft = `🏠 ${this.escHtml(activeTurf.safehouseName)}`;
        const subRight = isMyOwned
          ? `<span style="color:#5ee68a;">+4 HP/s • +$${activeTurf.incomePerTick}/15s</span>`
          : `<span style="color:#ffcf48;">+$${activeTurf.incomePerTick}/15s</span>`;
        this.mpTurfPillSub.innerHTML = `<span>${subLeft}</span>${subRight}`;

        const presentHtml = activeTurf.presentGangs
          .map(
            (pg) =>
              `<span style="padding:1px 5px;border-radius:4px;background:${this.escHtml(pg.color)}22;border:1px solid ${this.escHtml(pg.color)}77;color:${this.escHtml(pg.color)};">[${this.escHtml(pg.tag)}] ×${pg.count}</span>`,
          )
          .join('');
        const hintHtml = !s.mpMyGangId
          ? `<span style="color:#94a3b8;">Załóż lub dołącz do gangu [F4], aby przejąć strefę!</span>`
          : activeTurf.contested
            ? `<span style="color:#fdba74;">Wypchnij rywali ze strefy!</span>`
            : activeTurf.capturingGangTag
              ? `<span style="color:#38bdf8;">Przejmowanie dla [${this.escHtml(activeTurf.capturingGangTag)}] (${Math.round(activeTurf.captureProgress)}%)</span>`
              : isMyOwned
                ? `<span style="color:#5ee68a;">DOMINACJA KRYJÓWKI AKTYWNA (${Math.round(activeTurf.captureProgress)}%)</span>`
                : `<span style="color:#cbd5e1;">Kontrola strefy: ${Math.round(activeTurf.captureProgress)}%</span>`;
        this.mpTurfPillMeta.innerHTML = `${presentHtml}${hintHtml}`;
      }

      this.mpTurfPillFill.style.width = `${Math.round(activeTurf.captureProgress)}%`;
      this.mpTurfPillFill.style.background = activeTurf.contested
        ? 'linear-gradient(90deg,#ef4444,#f59e0b)'
        : activeTurf.ownerGangColor ?? activeTurf.capturingGangColor ?? '#38bdf8';
    } else {
      this.mpTurfPill.style.display = 'none';
    }

    this.updateMultiplayerLiveHud(s);

    const mpGangsKey = (s.mpGangs ?? []).map((g) => `${g.gangId}:${g.name}:${g.tag}:${g.members.length}`).join(',');
    const mpTurfKey = (s.mpTurfZones ?? [])
      .map((z) => `${z.zoneId}:${z.ownerGangTag ?? ''}:${Math.round(z.captureProgress)}:${z.contested ? 1 : 0}:${z.presentGangs.length}:${z.nextPayoutSec ?? 0}`)
      .join(',');
    const mpHeliKey = mpHeist?.heliExtraction
      ? `${mpHeist.heliExtraction.lzId}:${mpHeist.heliExtraction.status}:${mpHeist.heliExtraction.etaSec}:${mpHeist.heliExtraction.windowSec}:${mpHeist.heliExtraction.flareLit ? 1 : 0}:${mpHeist.heliExtraction.boardedMemberIds.length}`
      : 'noHeli';
    const mpHash = `${this.mpTab}|${this.mpSelectedRole}|${this.mpSelectedGangColor}|${mpConn ? 1 : 0}|${s.mpRoomId ?? ''}|${s.mpSelfName ?? ''}|${s.mpMyGangId ?? ''}|${mpGangsKey}|${mpTurfKey}|${(s.mpPlayers ?? []).map((p) => `${p.id}:${p.distM}:${p.activity}:${p.vehicleName}:${p.gangTag ?? ''}`).join(',')}|${(s.mpChat ?? []).length}|${mpRace ? `${mpRace.raceId}:${mpRace.status}:${mpRace.countdownSec}:${mpRace.participants.map((p) => `${p.id}:${p.checkpointIndex}:${p.rank ?? ''}`).join(',')}` : 'noR'}|${mpHeist ? `${mpHeist.heistId}:${mpHeist.phase}:${Math.round(mpHeist.securityHackProgress)}:${Math.round(mpHeist.drillProgress)}:${mpHeist.drillJammed ? 1 : 0}:${mpHeist.getawayCarReady ? 1 : 0}:${mpHeist.lootBagsCollected}:${mpHeliKey}:${mpHeist.members.map((m) => `${m.id}:${m.role}:${m.ready ? 1 : 0}:${m.inGetawayZone ? 1 : 0}:${m.escaped ? 1 : 0}`).join(',')}` : 'noH'}|${s.mpSharedWaypoint ? `${s.mpSharedWaypoint.x},${s.mpSharedWaypoint.z}` : ''}`;
    const mpInputFocused =
      this.mpDrawer.contains(document.activeElement) &&
      (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement);
    if (this.mpDrawerOpen && !mpInputFocused && mpHash !== this.mpRenderedHash) {
      this.mpRenderedHash = mpHash;
      this.renderMultiplayerDrawer(s);
    }

    this.lastSnapshot = s;
    this.drawMinimap(s);
  }

  public openMultiplayerTab(tab: GameHud['mpTab']) {
    this.mpTab = tab;
    this.mpDrawerOpen = true;
    this.mpDrawer.style.display = 'block';
    this.garageDrawerOpen = false;
    this.garageDrawer.style.display = 'none';
    this.contractDrawerOpen = false;
    this.contractDrawer.style.display = 'none';
    this.propsDrawerOpen = false;
    this.propsDrawer.style.display = 'none';
    this.phoneDrawerOpen = false;
    this.phoneDrawer.style.display = 'none';
    this.mpRenderedHash = '';
    if (this.lastSnapshot) this.renderMultiplayerDrawer(this.lastSnapshot);
  }

  private updateMultiplayerLiveHud(s: HudSnapshot) {
    const conn = !!s.mpConnected;
    const players = s.mpPlayers ?? [];
    const gangs = s.mpGangs ?? [];
    const heist = s.mpHeist ?? null;
    const race = s.mpRace ?? null;
    const myGang = s.mpMyGangId ? gangs.find((g) => g.gangId === s.mpMyGangId) ?? null : null;
    const onlineCount = players.length + 1;
    const roomLabel = (s.mpRoomId ?? MP_GLOBAL_ROOM_ID) === MP_GLOBAL_ROOM_ID ? 'GLOBAL' : (s.mpRoomId ?? 'ROOM').toUpperCase();

    // 1) Online Player List & Active Cooperative Heist Crew HUD
    this.mpRosterDotEl.style.background = conn ? '#5ee68a' : '#ff5c5c';
    this.mpRosterDotEl.style.boxShadow = conn ? '0 0 7px #5ee68a' : '0 0 7px #ff5c5c';
    this.mpRosterCountEl.textContent = conn ? `ONLINE (${onlineCount})` : 'ŁĄCZENIE...';
    this.mpRosterRoomEl.textContent = roomLabel;
    this.mpRosterRoomEl.style.color = conn ? '#5ee68a' : '#ff9f9f';
    this.mpRosterRoomEl.style.borderColor = conn ? 'rgba(94,230,138,0.45)' : 'rgba(255,92,92,0.45)';

    const heistKey = heist
      ? `${heist.heistId}:${heist.phase}:${Math.round(heist.securityHackProgress)}:${Math.round(heist.drillProgress)}:${heist.drillJammed ? 1 : 0}:${heist.getawayCarReady ? 1 : 0}:${heist.lootBagsCollected}:${heist.members.map((m) => `${m.id}:${m.role}:${m.ready ? 1 : 0}:${m.arrived ? 1 : 0}:${m.escaped ? 1 : 0}:${m.inGetawayZone ? 1 : 0}:${m.lootCarried}`).join(',')}`
      : 'noH';
    const rosterHash = `${conn ? 1 : 0}|${s.mpSelfName ?? ''}|${s.mpMyGangId ?? ''}|${s.wantedLevel}|${s.inVehicle ? s.vehicleName : 'foot'}|${players.map((p) => `${p.id}:${p.name}:${p.activity}:${p.vehicleName}:${Math.round(p.speedKmh / 5)}:${Math.round(p.distM / 10)}:${p.wantedLevel}:${p.gangTag ?? ''}`).join(',')}|${heistKey}|${race ? `${race.raceId}:${race.status}` : 'noR'}`;
    const roleDisplay: Record<string, string> = { HAKER: 'HAKER', STRZELEC: 'STRZELEC', KIEROWCA: 'KIEROWCA', DEMOLITION: 'SAPER' };

    if (!this.mpRosterCollapsed && rosterHash !== this.mpRosterHash) {
      this.mpRosterHash = rosterHash;

      // Active Cooperative Heist Members block
      let heistBlockHtml = '';
      if (heist && heist.phase !== 'completed') {
        const phaseMap: Record<string, { label: string; color: string }> = {
          lobby: { label: 'LOBBY', color: '#ffcf48' },
          approach: { label: 'DOJAZD', color: '#26e6ff' },
          hack_security: { label: `HAK ${Math.round(heist.securityHackProgress)}%`, color: '#38bdf8' },
          drill_vault: heist.drillJammed
            ? { label: '⚠️ ZACIĘTE', color: '#ef4444' }
            : { label: `WIERTŁO ${Math.round(heist.drillProgress)}%`, color: '#fbbf24' },
          breach: { label: `WIERTŁO ${Math.round(heist.breachProgress)}%`, color: '#ff9f1c' },
          loot: { label: `ŁUP ${heist.lootBagsCollected}/${heist.lootBagsTotal}`, color: '#5ee68a' },
          getaway: { label: 'UCIECZKA', color: '#4ade80' },
          escape: { label: 'UCIECZKA', color: '#ff5ec4' },
        };
        const ph = phaseMap[heist.phase] ?? { label: heist.phase.toUpperCase(), color: '#ffcf48' };
        const meInHeist = heist.members.some((m) => m.id === s.mpSelfId);
        const membersRows = heist.members
          .map((m) => {
            const pMatch = players.find((p) => p.id === m.id);
            const gTag = m.id === s.mpSelfId ? myGang?.tag : pMatch?.gangTag;
            const gCol = m.id === s.mpSelfId ? myGang?.color : pMatch?.gangColor;
            const tagChip = gTag
              ? `<span style="color:${this.escHtml(gCol ?? '#ff5ec4')};font-weight:900;margin-right:3px;">[${this.escHtml(gTag)}]</span>`
              : '';
            const stateTxt =
              heist.phase === 'lobby'
                ? m.ready
                  ? 'GOTOWY'
                  : 'CZEKA'
                : m.escaped
                  ? 'EWAK.'
                  : m.arrived
                    ? m.lootCarried > 0
                      ? `💼${m.lootCarried}`
                      : 'NA MIEJSCU'
                    : 'W DRODZE';
            const stateCol =
              (heist.phase === 'lobby' && m.ready) || m.escaped
                ? '#5ee68a'
                : m.arrived
                  ? '#26e6ff'
                  : '#94a3b8';
            return `<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:8.5px;padding:2px 4px;border-radius:4px;background:rgba(255,255,255,0.05);">
              <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#f1f5f9;">${tagChip}<b>${this.escHtml(m.name)}</b> <span style="color:#ffcf48;font-size:7.5px;">${this.escHtml(roleDisplay[m.role] ?? m.role)}</span></span>
              <span style="color:${stateCol};font-weight:900;font-size:7.5px;flex-shrink:0;">${stateTxt}</span>
            </div>`;
          })
          .join('');

        const heistCta =
          !meInHeist && heist.phase === 'lobby'
            ? `<button data-ract="joinHeist" style="width:100%;margin-top:3px;padding:3px 6px;border-radius:4px;border:none;background:#ffcf48;color:#0b111a;font-size:8px;font-weight:900;cursor:pointer;">+ DOŁĄCZ DO EKIPY NAPADU</button>`
            : `<button data-ract="openHeist" style="width:100%;margin-top:3px;padding:2px 6px;border-radius:4px;border:1px solid rgba(255,207,72,0.45);background:rgba(255,207,72,0.12);color:#ffcf48;font-size:7.5px;font-weight:900;cursor:pointer;">OTWÓRZ PANEL NAPADU</button>`;

        heistBlockHtml = `
          <div style="background:rgba(30,22,12,0.92);border:1px solid rgba(255,207,72,0.52);border-radius:6px;padding:5px 6px;display:flex;flex-direction:column;gap:3px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
              <span style="font-size:8.5px;font-weight:900;color:#ffcf48;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">💰 ${this.escHtml(heist.title)}</span>
              <span style="font-size:7.5px;font-weight:900;padding:1px 4px;border-radius:3px;background:${ph.color}22;color:${ph.color};border:1px solid ${ph.color}55;flex-shrink:0;">${ph.label}</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:2px;">${membersRows}</div>
            ${heistCta}
          </div>`;
      }

      // Local player row
      const selfTag = myGang
        ? `<span style="color:${this.escHtml(myGang.color)};font-weight:900;margin-right:3px;">[${this.escHtml(myGang.tag)}]</span>`
        : '';
      const selfActivity = heist && heist.members.some((m) => m.id === s.mpSelfId)
        ? 'NAPAD KOOP'
        : race && race.participants.some((p) => p.id === s.mpSelfId)
          ? 'WYŚCIG'
          : s.inVehicle
            ? s.vehicleName
            : 'Pieszo';
      const selfRowHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:5px;padding:3px 6px;border-radius:5px;background:rgba(94,230,138,0.1);border:1px solid rgba(94,230,138,0.28);">
          <div style="min-width:0;">
            <div style="font-size:9px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${selfTag}${this.escHtml(s.mpSelfName ?? 'GRACZ')} <span style="color:#5ee68a;font-size:7.5px;">(TY)</span>${s.wantedLevel > 0 ? ` <span style="color:#ffcf48;">★${s.wantedLevel}</span>` : ''}</div>
            <div style="font-size:7.5px;color:#9ab0c9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escHtml(selfActivity)}</div>
          </div>
          <span style="font-size:7px;font-weight:900;color:#5ee68a;flex-shrink:0;">NA ŻYWO</span>
        </div>`;

      // Remote players rows
      const actBadges: Record<string, { lbl: string; col: string }> = {
        heist: { lbl: 'NAPAD', col: '#ffcf48' },
        race: { lbl: 'WYŚCIG', col: '#26e6ff' },
        cruise: { lbl: 'JAZDA', col: '#94a3b8' },
      };
      const remoteRowsHtml =
        players.length === 0
          ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:5px;padding:4px 6px;border-radius:5px;background:rgba(20,27,40,0.72);border:1px dashed rgba(38,230,255,0.24);">
              <span style="font-size:8px;color:#8fa6c2;">Oczekiwanie na graczy online...</span>
              <button data-ract="copyInvite" style="padding:2px 6px;border-radius:4px;border:1px solid rgba(94,230,138,0.45);background:rgba(94,230,138,0.14);color:#5ee68a;font-size:7.5px;font-weight:900;cursor:pointer;flex-shrink:0;">🔗 ZAPROŚ</button>
            </div>`
          : players
              .map((p) => {
                const gChip = p.gangTag
                  ? `<span style="color:${this.escHtml(p.gangColor ?? '#ff5ec4')};font-weight:900;margin-right:3px;">[${this.escHtml(p.gangTag)}]</span>`
                  : '';
                const ab = actBadges[p.activity] ?? actBadges.cruise;
                const statusTxt = p.mode === 'foot' ? `Pieszo • ${p.distM}m` : `${p.vehicleName} • ${p.speedKmh}km/h • ${p.distM}m`;
                return `<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;padding:3px 6px;border-radius:5px;background:rgba(18,25,38,0.92);border:1px solid rgba(38,230,255,0.2);">
                  <div style="min-width:0;">
                    <div style="font-size:9px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${gChip}${this.escHtml(p.name)}${p.wantedLevel > 0 ? ` <span style="color:#ffcf48;">★${p.wantedLevel}</span>` : ''}</div>
                    <div style="font-size:7.5px;color:#9ab0c9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><span style="color:${ab.col};font-weight:900;">${ab.lbl}</span> • ${this.escHtml(statusTxt)}</div>
                  </div>
                  <button data-ract="gps" data-rval="${p.x},${p.z}" style="padding:2px 5px;border-radius:3px;border:1px solid rgba(38,230,255,0.45);background:#152a38;color:#6de8ff;font-size:7.5px;font-weight:900;cursor:pointer;flex-shrink:0;">GPS</button>
                </div>`;
              })
              .join('');

      this.mpRosterBodyEl.innerHTML = `${heistBlockHtml}${selfRowHtml}${remoteRowsHtml}`;
    }

    // 2) Live Gang Recruitment & Cooperative Activity Ticker
    type TickerItem = {
      badge: string;
      accent: string;
      html: string;
      btnLabel: string;
      action: GameHud['mpTickerCurrentAction'];
    };
    const items: TickerItem[] = [];

    if (heist && heist.phase !== 'completed') {
      const meInH = heist.members.some((m) => m.id === s.mpSelfId);
      const crewSummary = heist.members
        .map((m) => `${this.escHtml(m.name)} (${this.escHtml(roleDisplay[m.role] ?? m.role)})`)
        .join(', ');
      const stageTag =
        heist.phase === 'hack_security'
          ? ` • 💻 HAK ${Math.round(heist.securityHackProgress)}%`
          : heist.phase === 'drill_vault'
            ? heist.drillJammed
              ? ' • ⚠️ WIERTŁO ZACIĘTE!'
              : ` • 🔥 WIERTŁO ${Math.round(heist.drillProgress)}%`
            : heist.phase === 'getaway' || heist.phase === 'escape'
              ? ' • 🚨 UCIECZKA!'
              : '';
      const hx = heist.heliExtraction;
      if (hx && hx.active && (heist.phase === 'getaway' || heist.phase === 'escape')) {
        items.push({
          badge: '🚁 EWAKUACJA LZ',
          accent: hx.status === 'hovering' && hx.windowSec <= 8 ? '#f97316' : '#3dff9e',
          html: `<b style="color:#5ee68a;">${this.escHtml(hx.lzName)} (${this.escHtml(hx.district)})</b> • ★${hx.heatLevel} • ${hx.status === 'inbound' ? `Przylot ${hx.etaSec}s` : `Okno ${hx.windowSec}s`} • Na pokładzie: ${hx.boardedMemberIds.length}/${heist.members.length} • <span style="color:#ffcf48;">+${hx.bonusPct}%</span>`,
          btnLabel: '📍 LZ GPS',
          action: { kind: 'gpsTurf', x: hx.x, z: hx.z },
        });
      }
      items.push({
        badge: '● NAPAD KOOP',
        accent: '#ffcf48',
        html: `<b style="color:#ffcf48;">${this.escHtml(heist.title)}</b>${stageTag} • Ekipa (${heist.members.length}): ${crewSummary} • <span style="color:#5ee68a;">+$${heist.rewardPerPlayer.toLocaleString('en-US')}/os.</span>`,
        btnLabel: !meInH && heist.phase === 'lobby' ? '+ DOŁĄCZ' : 'EKIPA',
        action: !meInH && heist.phase === 'lobby' ? { kind: 'joinHeist' } : { kind: 'openHeist' },
      });
    }

    // Live Turf War & Contested District Alerts in the Ticker
    const turfZones = s.mpTurfZones ?? [];
    for (const tz of turfZones) {
      if (tz.contested || (tz.capturingGangTag && tz.captureProgress > 0 && tz.captureProgress < 100)) {
        const gSummary = tz.presentGangs.map((g) => `[${this.escHtml(g.tag)}]×${g.count}`).join(' vs ');
        items.push({
          badge: tz.contested ? '⚔️ WALKA O STREFĘ' : '🏴 PRZEJMOWANIE',
          accent: tz.contested ? '#f97316' : tz.capturingGangColor ?? '#38bdf8',
          html: `<b style="color:#fff;">${this.escHtml(tz.district)}: ${this.escHtml(tz.name)}</b> • ${gSummary || `${Math.round(tz.captureProgress)}%`} • <span style="color:#5ee68a;">+$${tz.incomePerTick}/15s</span>`,
          btnLabel: '📍 GPS STREFY',
          action: { kind: 'gpsTurf', x: tz.x, z: tz.z },
        });
      }
    }
    if (turfZones.length > 0) {
      const ownedTotal = turfZones.filter((z) => !!z.ownerGangId).length;
      const myOwned = s.mpMyGangId ? turfZones.filter((z) => z.ownerGangId === s.mpMyGangId).length : 0;
      items.push({
        badge: '🏴 STREFY GANGÓW',
        accent: '#38bdf8',
        html: `<b>6 Kryjówek Dzielnic</b> • Przejęte: ${ownedTotal}/${turfZones.length}${myOwned > 0 ? ` • <span style="color:#5ee68a;">Twój gang: ${myOwned}</span>` : ' — Przejmuj terytoria po kasę co 15s!'}`,
        btnLabel: 'STREFY',
        action: { kind: 'openTurf' },
      });
    }

    for (const g of gangs) {
      const col = this.escHtml(g.color);
      const isMine = g.gangId === s.mpMyGangId;
      items.push({
        badge: isMine ? '● TWÓJ GANG' : '● REKRUTACJA',
        accent: g.color,
        html: `<span style="color:${col};font-weight:900;">[${this.escHtml(g.tag)}] ${this.escHtml(g.name)}</span> • Lider: <b>${this.escHtml(g.leaderName)}</b> • ${g.members.length} online — ${isMine ? 'Zwołaj ekipę do GPS!' : 'Trwa nabór, dołącz na żywo!'}`,
        btnLabel: isMine ? '📍 ZBIÓRKA' : 'DOŁĄCZ',
        action: isMine ? { kind: 'gangRally' } : { kind: 'joinGang', val: g.gangId },
      });
    }

    if (race && race.status !== 'finished') {
      const meInR = race.participants.some((p) => p.id === s.mpSelfId);
      items.push({
        badge: '● WYŚCIG NA ŻYWO',
        accent: '#26e6ff',
        html: `<b style="color:#26e6ff;">${this.escHtml(race.title)}</b> • ${race.participants.length} graczy • Pula <span style="color:#5ee68a;">$${race.rewardPool.toLocaleString('en-US')}</span>`,
        btnLabel: !meInR && race.status === 'lobby' ? 'DOŁĄCZ' : 'LOBBY',
        action: !meInR && race.status === 'lobby' ? { kind: 'joinRace' } : { kind: 'openRace' },
      });
    }

    if (items.length === 0) {
      items.push({
        badge: '● GANGI NA ŻYWO',
        accent: '#ff5ec4',
        html: `<b style="color:#5ee68a;">SERWER GLOBALNY (${onlineCount} online)</b> — Załóż pierwszy gang w mieście i zbierz ekipę na napady!`,
        btnLabel: '★ ZAŁÓŻ GANG',
        action: { kind: 'openGangs' },
      });
    } else if (!myGang) {
      items.push({
        badge: '● NOWY GANG',
        accent: '#5ee68a',
        html: `Chcesz własne barwy i radio ekipy? Załóż nowy gang na żywo — wszyscy zobaczą nabór tutaj!`,
        btnLabel: '★ ZAŁÓŻ GANG',
        action: { kind: 'openGangs' },
      });
    }

    const nowMs = performance.now();
    if (items.length > 1 && nowMs - this.mpTickerLastSwitchMs > 5200) {
      this.mpTickerLastSwitchMs = nowMs;
      this.mpTickerIndex = (this.mpTickerIndex + 1) % items.length;
    }
    const safeIdx = ((this.mpTickerIndex % items.length) + items.length) % items.length;
    this.mpTickerIndex = safeIdx;
    const cur = items[safeIdx];
    const tHash = `${safeIdx}/${items.length}|${cur.badge}|${cur.accent}|${cur.html}|${cur.btnLabel}`;
    if (tHash !== this.mpTickerHash) {
      this.mpTickerHash = tHash;
      this.mpTickerCurrentAction = cur.action;
      this.mpTickerWrap.style.borderColor = `${cur.accent}88`;
      this.mpTickerWrap.style.borderLeftColor = cur.accent;
      this.mpTickerBadgeEl.textContent = cur.badge;
      this.mpTickerBadgeEl.style.color = cur.accent;
      this.mpTickerBadgeEl.style.borderColor = `${cur.accent}88`;
      this.mpTickerBadgeEl.style.background = `${cur.accent}22`;
      this.mpTickerTextEl.innerHTML = cur.html;
      this.mpTickerCounterEl.textContent = `${safeIdx + 1}/${items.length}`;
      this.mpTickerActionBtn.textContent = cur.btnLabel;
      this.mpTickerActionBtn.style.background = cur.accent;
    }
  }

  public toggleMultiplayerDrawer() {
    this.mpDrawerOpen = !this.mpDrawerOpen;
    this.mpDrawer.style.display = this.mpDrawerOpen ? 'block' : 'none';
    if (this.mpDrawerOpen) {
      this.garageDrawerOpen = false;
      this.garageDrawer.style.display = 'none';
      this.contractDrawerOpen = false;
      this.contractDrawer.style.display = 'none';
      this.propsDrawerOpen = false;
      this.propsDrawer.style.display = 'none';
      this.phoneDrawerOpen = false;
      this.phoneDrawer.style.display = 'none';
      this.mpRenderedHash = '';
      if (this.lastSnapshot) this.renderMultiplayerDrawer(this.lastSnapshot);
    }
  }

  private escHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private renderMultiplayerDrawer(s: HudSnapshot) {
    const players = s.mpPlayers ?? [];
    const gangs = s.mpGangs ?? [];
    const myGang = s.mpMyGangId ? gangs.find((g) => g.gangId === s.mpMyGangId) ?? null : null;
    const isGlobalRoom = (s.mpRoomId ?? MP_GLOBAL_ROOM_ID) === MP_GLOBAL_ROOM_ID;
    const turfZones = s.mpTurfZones ?? [];
    const contestedCount = turfZones.filter((z) => z.contested).length;
    const tabs: Array<{ id: GameHud['mpTab']; label: string }> = [
      { id: 'cruise', label: `JAZDA (${players.length + 1})` },
      { id: 'gangs', label: myGang ? `[${this.escHtml(myGang.tag)}]` : `GANGI (${gangs.length})` },
      { id: 'turf', label: contestedCount > 0 ? `⚔️ STREFY (${contestedCount})` : 'STREFY' },
      { id: 'race', label: s.mpRace ? 'WYŚCIG • LIVE' : 'WYŚCIGI' },
      { id: 'heist', label: s.mpHeist ? 'NAPAD • LIVE' : 'NAPADY' },
    ];
    const tabsHtml = tabs
      .map((t) => {
        const active = this.mpTab === t.id;
        return `<button data-mpact="tab" data-mpval="${t.id}" style="flex:1;padding:5px 2px;border-radius:5px;border:1px solid ${active ? '#26e6ff' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(38,230,255,0.18)' : 'rgba(18,24,36,0.9)'};color:${active ? '#fff' : '#8ea2bd'};font-size:8px;font-weight:900;cursor:pointer;white-space:nowrap;">${t.label}</button>`;
      })
      .join('');

    let bodyHtml = '';
    if (this.mpTab === 'cruise') {
      const playersHtml =
        players.length === 0
          ? `<div style="font-size:10px;color:#8fa6c2;padding:8px;text-align:center;background:rgba(18,24,36,0.7);border-radius:6px;">Wszyscy gracze dołączają domyślnie do serwera <b>${this.escHtml(s.mpRoomId ?? MP_GLOBAL_ROOM_ID)}</b>.<br>Otwórz drugą kartę lub wyślij link, aby jeździć i robić napady na żywo!</div>`
          : players
              .map((p) => {
                const tagHtml = p.gangTag
                  ? `<span style="display:inline-block;padding:0 4px;margin-right:4px;border-radius:3px;background:${this.escHtml(p.gangColor ?? '#ff5ec4')}28;border:1px solid ${this.escHtml(p.gangColor ?? '#ff5ec4')};color:${this.escHtml(p.gangColor ?? '#ff5ec4')};font-size:8.5px;font-weight:900;">[${this.escHtml(p.gangTag)}]</span>`
                  : '';
                return `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;background:rgba(20,27,40,0.9);border:1px solid rgba(38,230,255,0.28);border-radius:6px;padding:6px 8px;">
                <div style="min-width:0;">
                  <div style="font-size:10.5px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tagHtml}${this.escHtml(p.name)} ${p.wantedLevel > 0 ? `<span style="color:#ffcf48;">★${p.wantedLevel}</span>` : ''}</div>
                  <div style="font-size:9px;color:#9ab0c9;">${this.escHtml(p.vehicleName)} • ${p.speedKmh} km/h • ${p.distM} m</div>
                </div>
                <button data-mpact="gps" data-mpval="${p.x},${p.z}" style="padding:4px 7px;border-radius:4px;border:1px solid rgba(38,230,255,0.5);background:#152a38;color:#6de8ff;font-size:9px;font-weight:800;cursor:pointer;flex-shrink:0;">GPS</button>
              </div>`;
              })
              .join('');

      const chatHtml = (s.mpChat ?? [])
        .slice(-14)
        .map((m) => {
          const gBadge = m.gangTag
            ? `<span style="color:${this.escHtml(m.gangColor ?? '#ff5ec4')};font-weight:900;">[${this.escHtml(m.gangTag)}] </span>`
            : '';
          if (m.system) {
            return `<div style="font-size:9.5px;color:#ffcf48;padding:1px 0;">• ${this.escHtml(m.text)}</div>`;
          }
          return `<div style="font-size:9.5px;color:#e2e8f0;padding:1px 0;">${gBadge}<b style="color:${m.gangOnly ? this.escHtml(m.gangColor ?? '#ff5ec4') : '#26e6ff'};">${this.escHtml(m.senderName)}:</b> ${this.escHtml(m.text)}</div>`;
        })
        .join('');

      const globalBanner = isGlobalRoom
        ? `<div style="padding:4px 7px;border-radius:5px;background:rgba(94,230,138,0.14);border:1px solid rgba(94,230,138,0.45);color:#5ee68a;font-size:8.5px;font-weight:900;text-align:center;">🌍 GLOBALNY SERWER — WSZYSCY GRACZE</div>`
        : `<button data-mpact="joinGlobal" style="width:100%;padding:5px 7px;border-radius:5px;border:1px solid rgba(94,230,138,0.55);background:rgba(94,230,138,0.18);color:#5ee68a;font-size:9px;font-weight:900;cursor:pointer;">🌍 DOŁĄCZ DO SERWERA GLOBALNEGO</button>`;

      bodyHtml = `
        ${globalBanner}
        <div style="background:rgba(16,22,34,0.92);border:1px solid rgba(255,255,255,0.12);border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;gap:5px;">
            <input id="mp-name-in" type="text" maxlength="18" value="${this.escHtml(s.mpSelfName ?? 'GRACZ')}" placeholder="Twój nick" style="flex:1;min-width:0;padding:4px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:#0c111b;color:#fff;font-size:10px;font-weight:700;" />
            <input id="mp-room-in" type="text" maxlength="28" value="${this.escHtml(s.mpRoomId ?? MP_GLOBAL_ROOM_ID)}" placeholder="Pokój" style="flex:1;min-width:0;padding:4px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:#0c111b;color:#6de8ff;font-size:10px;font-weight:700;" />
            <button data-mpact="applyProfile" style="padding:4px 8px;border-radius:4px;border:none;background:#26e6ff;color:#08121c;font-size:9px;font-weight:900;cursor:pointer;">POŁĄCZ</button>
          </div>
          <div style="display:flex;gap:5px;">
            <button data-mpact="copyInvite" style="flex:1;padding:5px 7px;border-radius:5px;border:1px solid rgba(94,230,138,0.45);background:rgba(94,230,138,0.14);color:#5ee68a;font-size:9px;font-weight:900;cursor:pointer;">🔗 KOPIUJ LINK POKOJU</button>
            <button data-mpact="shareWp" style="flex:1;padding:5px 7px;border-radius:5px;border:1px solid rgba(255,202,58,0.45);background:rgba(255,202,58,0.14);color:#ffcf48;font-size:9px;font-weight:900;cursor:pointer;">📍 UDOSTĘPNIJ GPS</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:4px;">${playersHtml}</div>
        <div style="background:rgba(12,17,27,0.92);border:1px solid rgba(255,255,255,0.12);border-radius:7px;padding:7px;display:flex;flex-direction:column;gap:5px;">
          <div style="font-size:9px;font-weight:900;color:#9ab0c9;letter-spacing:0.06em;">CZAT GLOBALNY NA ŻYWO</div>
          <div style="max-height:118px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;">${chatHtml || '<div style="font-size:9px;color:#64748b;">Brak wiadomości...</div>'}</div>
          <div style="display:flex;gap:4px;">
            <input id="mp-chat-in" type="text" maxlength="160" placeholder="Wiadomość do wszystkich..." style="flex:1;min-width:0;padding:4px 7px;border-radius:4px;border:1px solid rgba(255,255,255,0.18);background:#090d16;color:#fff;font-size:10px;" />
            <button data-mpact="sendChat" style="padding:4px 9px;border-radius:4px;border:none;background:#ff5ec4;color:#fff;font-size:9px;font-weight:900;cursor:pointer;">WYŚLIJ</button>
          </div>
        </div>
      `;
    } else if (this.mpTab === 'gangs') {
      if (myGang) {
        const gCol = this.escHtml(myGang.color);
        const membersHtml = myGang.members
          .map((m) => {
            const remote = players.find((p) => p.id === m.id);
            const isLeader = m.id === myGang.leaderId;
            const isMe = m.id === s.mpSelfId;
            return `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:5px 7px;background:rgba(18,24,36,0.92);border:1px solid ${gCol}44;border-radius:5px;">
                <div style="min-width:0;">
                  <div style="font-size:10px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${isLeader ? '👑 ' : ''}${this.escHtml(m.name)}${isMe ? ' <span style="color:#5ee68a;">(TY)</span>' : ''}</div>
                  <div style="font-size:8.5px;color:#9ab0c9;">${isMe ? 'Online w gangu' : remote ? `${this.escHtml(remote.vehicleName)} • ${remote.distM} m` : 'Online na mapie'}</div>
                </div>
                ${remote ? `<button data-mpact="gps" data-mpval="${remote.x},${remote.z}" style="padding:3px 7px;border-radius:4px;border:1px solid ${gCol}88;background:#152030;color:${gCol};font-size:8.5px;font-weight:900;cursor:pointer;flex-shrink:0;">GPS</button>` : ''}
              </div>`;
          })
          .join('');
        const gangChatMsgs = (s.mpChat ?? [])
          .filter((m) => m.gangOnly || m.system)
          .slice(-12)
          .map((m) =>
            m.system
              ? `<div style="font-size:9px;color:#ffcf48;padding:1px 0;">• ${this.escHtml(m.text)}</div>`
              : `<div style="font-size:9.5px;color:#e2e8f0;padding:1px 0;"><b style="color:${gCol};">${this.escHtml(m.senderName)}:</b> ${this.escHtml(m.text)}</div>`,
          )
          .join('');

        bodyHtml = `
          <div style="background:rgba(18,16,28,0.95);border:1px solid ${gCol};border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:7px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <div style="min-width:0;">
                <span style="display:inline-block;padding:1px 5px;border-radius:4px;background:${gCol};color:#0b111a;font-size:9px;font-weight:900;margin-right:5px;">[${this.escHtml(myGang.tag)}]</span>
                <span style="font-size:11.5px;font-weight:900;color:#fff;">${this.escHtml(myGang.name)}</span>
              </div>
              <span style="font-size:8.5px;font-weight:900;color:${gCol};flex-shrink:0;">${myGang.members.length} OS.</span>
            </div>
            <div style="display:flex;gap:5px;">
              <button data-mpact="gangRally" style="flex:1;padding:5px 7px;border-radius:5px;border:none;background:${gCol};color:#0b111a;font-size:9px;font-weight:900;cursor:pointer;">📍 ZBIÓRKA GANGU (GPS)</button>
              <button data-mpact="copyInvite" style="padding:5px 7px;border-radius:5px;border:1px solid rgba(94,230,138,0.5);background:rgba(94,230,138,0.14);color:#5ee68a;font-size:9px;font-weight:900;cursor:pointer;">🔗 ZAPROŚ</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:4px;">${membersHtml}</div>
            <div style="background:rgba(10,14,22,0.92);border:1px solid rgba(255,255,255,0.1);border-radius:6px;padding:6px;display:flex;flex-direction:column;gap:4px;">
              <div style="font-size:8.5px;font-weight:900;color:${gCol};letter-spacing:0.06em;">RADIO GANGU (TYLKO EKIPA)</div>
              <div style="max-height:92px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;">${gangChatMsgs || '<div style="font-size:9px;color:#64748b;">Napisz do gangu...</div>'}</div>
              <div style="display:flex;gap:4px;">
                <input id="mp-gchat-in" type="text" maxlength="160" placeholder="Wiadomość do gangu..." style="flex:1;min-width:0;padding:4px 7px;border-radius:4px;border:1px solid ${gCol}66;background:#090d16;color:#fff;font-size:10px;" />
                <button data-mpact="sendGangChat" style="padding:4px 8px;border-radius:4px;border:none;background:${gCol};color:#0b111a;font-size:9px;font-weight:900;cursor:pointer;">WYŚLIJ</button>
              </div>
            </div>
            <button data-mpact="gangLeave" style="width:100%;padding:5px;border-radius:5px;border:1px solid rgba(255,92,92,0.5);background:rgba(255,92,92,0.14);color:#ff8c8c;font-size:9px;font-weight:900;cursor:pointer;">OPUŚĆ GANG</button>
          </div>
        `;
      } else {
        const colorSwatches = MP_GANG_COLORS.map((c) => {
          const sel = this.mpSelectedGangColor === c.css;
          return `<button data-mpact="gangColor" data-mpval="${c.css}" title="${c.label}" style="width:24px;height:22px;border-radius:5px;border:2px solid ${sel ? '#fff' : 'rgba(255,255,255,0.2)'};background:${c.css};cursor:pointer;transform:${sel ? 'scale(1.1)' : 'scale(1)'};"></button>`;
        }).join('');

        const gangListHtml =
          gangs.length === 0
            ? `<div style="font-size:9.5px;color:#8fa6c2;padding:8px;text-align:center;background:rgba(16,22,34,0.75);border-radius:6px;">Brak aktywnych gangów na serwerze. Załóż pierwszy gang powyżej — inni gracze zobaczą go na żywo!</div>`
            : gangs
                .map((g) => {
                  const col = this.escHtml(g.color);
                  return `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:7px 8px;background:rgba(18,24,36,0.92);border:1px solid ${col}66;border-radius:6px;">
                    <div style="min-width:0;">
                      <div style="font-size:10.5px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                        <span style="color:${col};">[${this.escHtml(g.tag)}]</span> ${this.escHtml(g.name)}
                      </div>
                      <div style="font-size:8.5px;color:#9ab0c9;">Lider: ${this.escHtml(g.leaderName)} • ${g.members.length} online</div>
                    </div>
                    <button data-mpact="gangJoin" data-mpval="${this.escHtml(g.gangId)}" style="padding:5px 9px;border-radius:5px;border:none;background:${col};color:#0b111a;font-size:9px;font-weight:900;cursor:pointer;flex-shrink:0;">DOŁĄCZ</button>
                  </div>`;
                })
                .join('');

        bodyHtml = `
          <div style="background:rgba(18,22,36,0.95);border:1px solid ${this.escHtml(this.mpSelectedGangColor)}88;border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:10px;font-weight:900;color:${this.escHtml(this.mpSelectedGangColor)};letter-spacing:0.06em;">ZAŁÓŻ GANG NA ŻYWO</div>
            <div style="display:flex;gap:5px;">
              <input id="mp-gang-name" type="text" maxlength="22" placeholder="Nazwa gangu (np. KRÓLOWIE VICE)" style="flex:1;min-width:0;padding:5px 7px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:#0c111b;color:#fff;font-size:10px;font-weight:700;" />
              <input id="mp-gang-tag" type="text" maxlength="4" placeholder="TAG" style="width:58px;padding:5px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:#0c111b;color:${this.escHtml(this.mpSelectedGangColor)};font-size:10px;font-weight:900;text-transform:uppercase;text-align:center;" />
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
              <span style="font-size:8.5px;font-weight:800;color:#9ab0c9;margin-right:2px;">BARWY:</span>
              ${colorSwatches}
            </div>
            <button data-mpact="gangCreate" style="width:100%;padding:6px;border-radius:5px;border:none;background:${this.escHtml(this.mpSelectedGangColor)};color:#0b111a;font-size:9.5px;font-weight:900;cursor:pointer;">★ ZAŁÓŻ GANG I GRAJ NA ŻYWO</button>
          </div>
          <div style="font-size:9px;font-weight:900;color:#9ab0c9;letter-spacing:0.06em;margin-top:2px;">AKTYWNE GANGI W MIEŚCIE (${gangs.length})</div>
          <div style="display:flex;flex-direction:column;gap:5px;">${gangListHtml}</div>
        `;
      }
    } else if (this.mpTab === 'turf') {
      const myOwnedZones = myGang ? turfZones.filter((z) => z.ownerGangId === myGang.gangId) : [];
      const domMult = myOwnedZones.length >= 4 ? 1.5 : myOwnedZones.length >= 2 ? 1.25 : 1.0;
      const myIncomePerTick = Math.round(myOwnedZones.reduce((acc, z) => acc + z.incomePerTick, 0) * domMult);
      const nextPaySec = turfZones[0]?.nextPayoutSec ?? 15;

      const summaryHtml = myGang
        ? `<div style="background:rgba(16,24,38,0.95);border:1px solid ${this.escHtml(myGang.color)};border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:4px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:10.5px;font-weight:900;color:${this.escHtml(myGang.color)};">🏴 DOMINACJA [${this.escHtml(myGang.tag)}]</span>
              <span style="font-size:9px;font-weight:900;color:#5ee68a;">${myOwnedZones.length}/${turfZones.length} STREF</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:9px;color:#cbd5e1;">
              <span>Dochód: <b style="color:#5ee68a;">+$${myIncomePerTick.toLocaleString('en-US')}/15s</b> (wypłata za ${nextPaySec}s)</span>
              <span style="color:#ffcf48;font-weight:900;">${domMult > 1 ? `×${domMult.toFixed(2)} BONUS` : '2+ strefy = +25%'}</span>
            </div>
            <div style="font-size:8.5px;color:#94a3b8;">🏠 Przejęte kryjówki regenerują <b style="color:#5ee68a;">+4 HP/s i +3 PANCERZA/s</b> wewnątrz strefy.</div>
          </div>`
        : `<div style="background:rgba(24,20,36,0.92);border:1px solid rgba(255,94,196,0.45);border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:5px;">
            <div style="font-size:10px;font-weight:900;color:#ff8ed4;">🏴 WOJNA O DZIELNICE</div>
            <div style="font-size:9px;color:#cbd5e1;">Załóż lub dołącz do gangu, aby przejmować dzielnice, kryjówki i zbierać kasę co 15 sekund!</div>
            <button data-mpact="tab" data-mpval="gangs" style="width:100%;padding:5px;border-radius:5px;border:none;background:#ff5ec4;color:#0b111a;font-size:9px;font-weight:900;cursor:pointer;">★ OTWÓRZ ZAKŁADKĘ GANGI</button>
          </div>`;

      const zonesHtml = turfZones
        .map((z) => {
          const zCol = z.contested ? '#f97316' : z.ownerGangColor ?? z.capturingGangColor ?? '#64748b';
          const statusBadge = z.contested
            ? `<span style="font-size:8px;font-weight:900;padding:1px 5px;border-radius:4px;background:rgba(249,115,22,0.22);border:1px solid #f97316;color:#fdba74;">⚔️ SPORNA!</span>`
            : z.ownerGangTag
              ? `<span style="font-size:8px;font-weight:900;padding:1px 5px;border-radius:4px;background:${this.escHtml(zCol)}24;border:1px solid ${this.escHtml(zCol)};color:${this.escHtml(zCol)};">[${this.escHtml(z.ownerGangTag)}] ${this.escHtml(z.ownerGangName ?? '')}</span>`
              : `<span style="font-size:8px;font-weight:800;padding:1px 5px;border-radius:4px;background:rgba(148,163,184,0.16);color:#94a3b8;">NEUTRALNA</span>`;
          const presentChips = z.presentGangs.length
            ? `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:3px;">${z.presentGangs
                .map(
                  (pg) =>
                    `<span style="font-size:7.5px;font-weight:900;padding:1px 4px;border-radius:3px;background:${this.escHtml(pg.color)}22;color:${this.escHtml(pg.color)};">[${this.escHtml(pg.tag)}] ×${pg.count}</span>`,
                )
                .join('')}</div>`
            : '';
          return `
            <div style="background:rgba(18,24,38,0.92);border:1px solid ${this.escHtml(zCol)}66;border-radius:7px;padding:7px 8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:5px;">
                <div style="min-width:0;">
                  <div style="font-size:10px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escHtml(z.district)} • ${this.escHtml(z.name)}</div>
                  <div style="font-size:8.5px;color:#9ab0c9;">🏠 ${this.escHtml(z.safehouseName)} • <span style="color:#5ee68a;font-weight:800;">+$${z.incomePerTick}/15s</span></div>
                </div>
                <button data-mpact="gps" data-mpval="${z.x},${z.z}" style="padding:4px 8px;border-radius:4px;border:1px solid rgba(56,189,248,0.55);background:#122536;color:#7dd3fc;font-size:8.5px;font-weight:900;cursor:pointer;flex-shrink:0;">GPS</button>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;gap:4px;">
                ${statusBadge}
                <span style="font-size:8px;font-weight:800;color:#cbd5e1;">${Math.round(z.captureProgress)}%</span>
              </div>
              <div style="height:4px;border-radius:3px;background:#111827;overflow:hidden;margin-top:4px;">
                <div style="height:100%;width:${Math.round(z.captureProgress)}%;background:${this.escHtml(zCol)};"></div>
              </div>
              ${presentChips}
            </div>`;
        })
        .join('');

      bodyHtml = `${summaryHtml}<div style="display:flex;flex-direction:column;gap:5px;">${zonesHtml}</div>`;
    } else if (this.mpTab === 'race') {
      const r = s.mpRace;
      const tracksHtml = MP_RACE_TRACKS.map(
        (tr) => `
          <div style="background:rgba(18,24,36,0.9);border:1px solid rgba(38,230,255,0.28);border-radius:7px;padding:7px 8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:10.5px;font-weight:900;color:#fff;">🏁 ${tr.title}</span>
              <span style="font-size:9.5px;font-weight:900;color:#5ee68a;">+$${tr.rewardPool.toLocaleString('en-US')}</span>
            </div>
            <div style="font-size:9px;color:#9ab0c9;margin:2px 0 6px;">${tr.subtitle}</div>
            <button data-mpact="raceCreate" data-mpval="${tr.id}" style="width:100%;padding:5px;border-radius:5px;border:none;background:#26e6ff;color:#08121c;font-size:9.5px;font-weight:900;cursor:pointer;">UTWÓRZ LOBBY WYŚCIGU</button>
          </div>`,
      ).join('');

      if (r) {
        const inRace = r.participants.some((p) => p.id === s.mpSelfId);
        const isHost = r.hostId === s.mpSelfId;
        const partHtml = r.participants
          .map(
            (p, idx) => `
            <div style="display:flex;justify-content:space-between;font-size:9.5px;color:#e2e8f0;padding:3px 6px;background:rgba(255,255,255,0.04);border-radius:4px;">
              <span>${idx + 1}. <b>${this.escHtml(p.name)}</b> (${this.escHtml(p.vehicleName)})</span>
              <span style="color:${p.rank !== null ? '#ffcf48' : '#26e6ff'};">${p.rank !== null ? `#${p.rank} META` : `${p.checkpointIndex}/${r.checkpoints.length}`}</span>
            </div>`,
          )
          .join('');
        bodyHtml = `
          <div style="background:rgba(16,28,42,0.95);border:1px solid #26e6ff;border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;font-weight:900;color:#26e6ff;">🏁 ${this.escHtml(r.title)}</span>
              <span style="font-size:9px;font-weight:900;color:#ffcf48;">${r.status.toUpperCase()}</span>
            </div>
            <div style="font-size:9px;color:#cbd5e1;">Host: ${this.escHtml(r.hostName)} • Pula: $${r.rewardPool.toLocaleString('en-US')}</div>
            <div style="display:flex;flex-direction:column;gap:3px;">${partHtml}</div>
            <div style="display:flex;gap:5px;">
              ${!inRace && r.status === 'lobby' ? `<button data-mpact="raceJoin" style="flex:1;padding:6px;border-radius:5px;border:none;background:#5ee68a;color:#08121c;font-size:9.5px;font-weight:900;cursor:pointer;">DOŁĄCZ DO WYŚCIGU</button>` : ''}
              ${inRace ? `<button data-mpact="raceLeave" style="flex:1;padding:6px;border-radius:5px;border:1px solid rgba(255,92,92,0.5);background:rgba(255,92,92,0.16);color:#ff8c8c;font-size:9.5px;font-weight:900;cursor:pointer;">OPUŚĆ</button>` : ''}
              ${isHost && r.status === 'lobby' ? `<button data-mpact="raceStart" style="flex:1;padding:6px;border-radius:5px;border:none;background:#ffcf48;color:#111;font-size:9.5px;font-weight:900;cursor:pointer;">START WYŚCIGU!</button>` : ''}
            </div>
          </div>
          ${tracksHtml}
        `;
      } else {
        bodyHtml = tracksHtml;
      }
    } else {
      const h = s.mpHeist;
      const roleDisplay: Record<string, string> = { HAKER: 'HAKER', STRZELEC: 'STRZELEC', KIEROWCA: 'KIEROWCA', DEMOLITION: 'SAPER' };
      const rolesHtml = MP_CREW_ROLES.map((role) => {
        const active = this.mpSelectedRole === role;
        return `<button data-mpact="role" data-mpval="${role}" style="flex:1;padding:4px 3px;border-radius:4px;border:1px solid ${active ? '#ffcf48' : 'rgba(255,255,255,0.16)'};background:${active ? 'rgba(255,207,72,0.2)' : '#121824'};color:${active ? '#ffcf48' : '#94a3b8'};font-size:8px;font-weight:900;cursor:pointer;">${roleDisplay[role] ?? role}</button>`;
      }).join('');

      const scenariosHtml = MP_HEIST_SCENARIOS.map(
        (sc) => `
          <div style="background:rgba(24,20,34,0.9);border:1px solid rgba(255,207,72,0.3);border-radius:7px;padding:7px 8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:10.5px;font-weight:900;color:#fff;">🏦 ${this.escHtml(sc.title)}</span>
              <span style="font-size:9.5px;font-weight:900;color:#5ee68a;">+$${sc.rewardPerPlayer.toLocaleString('en-US')}/os.</span>
            </div>
            <div style="font-size:9px;color:#9ab0c9;margin:2px 0 6px;">${this.escHtml(sc.subtitle)}</div>
            <button data-mpact="heistCreate" data-mpval="${sc.id}" style="width:100%;padding:5px;border-radius:5px;border:none;background:#ffcf48;color:#111;font-size:9.5px;font-weight:900;cursor:pointer;">UTWÓRZ EKIPĘ NAPADU</button>
          </div>`,
      ).join('');

      if (h) {
        const me = h.members.find((m) => m.id === s.mpSelfId);
        const isHost = h.hostId === s.mpSelfId;
        const memHtml = h.members
          .map(
            (m) => `
            <div style="display:flex;justify-content:space-between;font-size:9.5px;color:#e2e8f0;padding:3px 6px;background:rgba(255,255,255,0.05);border-radius:4px;">
              <span><b>${this.escHtml(m.name)}</b> • <span style="color:#ffcf48;">${this.escHtml(roleDisplay[m.role] ?? m.role)}</span></span>
              <span style="color:${m.escaped || m.ready || m.inGetawayZone ? '#5ee68a' : '#94a3b8'};">${h.phase === 'lobby' ? (m.ready ? 'GOTOWY' : 'CZEKA') : m.escaped ? 'EWAKUOWANY' : m.inGetawayZone ? 'AUTO GOTOWE' : m.arrived ? 'NA MIEJSCU' : 'W DRODZE'}</span>
            </div>`,
          )
          .join('');
        const gangBonusHtml = h.gangTag
          ? `<div style="font-size:8.5px;font-weight:900;color:${this.escHtml(h.gangColor ?? '#ff5ec4')};">🏴 OPERACJA GANGU [${this.escHtml(h.gangTag)}] • +15% DO WYPŁATY</div>`
          : '';
        const stationBtns = h.phase !== 'lobby' && h.phase !== 'completed'
          ? `<div style="display:flex;gap:3px;flex-wrap:wrap;">
              <button data-mpact="gps" data-mpval="${h.securityPos.x},${h.securityPos.z}" style="flex:1;padding:4px 4px;border-radius:4px;border:1px solid #38bdf866;background:#102235;color:#7dd3fc;font-size:8px;font-weight:900;cursor:pointer;">💻 TERMINAL</button>
              <button data-mpact="gps" data-mpval="${h.targetPos.x},${h.targetPos.z}" style="flex:1;padding:4px 4px;border-radius:4px;border:1px solid #fbbf2466;background:#2b2110;color:#fde047;font-size:8px;font-weight:900;cursor:pointer;">🔥 SKARBIEC</button>
              <button data-mpact="gps" data-mpval="${h.getawayPos.x},${h.getawayPos.z}" style="flex:1;padding:4px 4px;border-radius:4px;border:1px solid #4ade8066;background:#10281b;color:#86efac;font-size:8px;font-weight:900;cursor:pointer;">🚗 AUTO</button>
              <button data-mpact="gps" data-mpval="${h.escapePos.x},${h.escapePos.z}" style="flex:1;padding:4px 4px;border-radius:4px;border:1px solid #3dff9e66;background:#0f2a22;color:#5ee68a;font-size:8px;font-weight:900;cursor:pointer;">🚨 UCIECZKA</button>
            </div>`
          : '';
        const hx = h.heliExtraction;
        const heliCardHtml =
          hx && hx.active && (h.phase === 'getaway' || h.phase === 'escape')
            ? `<div style="background:rgba(12,32,28,0.94);border:1px solid ${hx.status === 'hovering' && hx.windowSec <= 8 ? '#f97316' : '#3dff9e'};border-radius:6px;padding:6px 7px;display:flex;flex-direction:column;gap:4px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                  <span style="font-size:9.5px;font-weight:900;color:#5ee68a;">🚁 ${this.escHtml(hx.lzName)}</span>
                  <span style="font-size:8px;font-weight:900;color:${hx.status === 'hovering' && hx.windowSec <= 8 ? '#fdba74' : '#38bdf8'};">${hx.status === 'inbound' ? `PRZYLOT ${hx.etaSec}s` : `OKNO ${hx.windowSec}s`} • ★${hx.heatLevel}</span>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:8px;color:#cbd5e1;">
                  <span>Dzielnica: <b>${this.escHtml(hx.district)}</b> • Zmiany: ${hx.relocations}</span>
                  <span style="color:#ffcf48;font-weight:900;">+${hx.bonusPct}% BONUS</span>
                </div>
                <div style="display:flex;gap:4px;">
                  <button data-mpact="gps" data-mpval="${hx.x},${hx.z}" style="flex:1;padding:4px;border-radius:4px;border:1px solid #3dff9e88;background:#0e2a22;color:#5ee68a;font-size:8px;font-weight:900;cursor:pointer;">📍 LZ GPS</button>
                  ${!hx.flareLit ? `<button data-mpact="heistPopFlare" style="flex:1;padding:4px;border-radius:4px;border:none;background:#5ee68a;color:#071412;font-size:8px;font-weight:900;cursor:pointer;">🟢 ODPAL FLARĘ</button>` : `<span style="flex:1;text-align:center;padding:4px;border-radius:4px;background:rgba(94,230,138,0.16);color:#5ee68a;font-size:8px;font-weight:900;">✓ FLARA ODPALONA</span>`}
                  <button data-mpact="heistRelocate" style="flex:1;padding:4px;border-radius:4px;border:1px solid #f9731688;background:#2a170c;color:#fdba74;font-size:8px;font-weight:900;cursor:pointer;">🔄 ZMIEŃ LZ</button>
                </div>
              </div>`
            : '';
        bodyHtml = `
          <div style="display:flex;gap:4px;">${rolesHtml}</div>
          <div style="background:rgba(28,22,16,0.95);border:1px solid ${h.drillJammed ? '#ef4444' : '#ffcf48'};border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;font-weight:900;color:#ffcf48;">🏦 ${this.escHtml(h.title)}</span>
              <span style="font-size:8.5px;font-weight:900;color:#5ee68a;">${this.escHtml(h.phase.toUpperCase())}</span>
            </div>
            ${gangBonusHtml}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:8.5px;color:#cbd5e1;background:rgba(0,0,0,0.28);padding:5px 6px;border-radius:5px;">
              <span>💻 Hakowanie: <b style="color:#38bdf8;">${Math.round(h.securityHackProgress)}%</b></span>
              <span>🔥 Wiertło: <b style="color:${h.drillJammed ? '#f87171' : '#fbbf24'};">${h.drillJammed ? 'ZACIĘTE [E]!' : `${Math.round(h.drillProgress)}%`}</b></span>
              <span>🚗 Auto: <b style="color:${h.getawayCarReady ? '#5ee68a' : '#94a3b8'};">${h.getawayCarReady ? 'GOTOWE (+20%)' : 'BRAK'}</b></span>
              <span>💰 Złoto: <b style="color:#fde047;">${h.lootBagsCollected}/${h.lootBagsTotal}</b></span>
            </div>
            ${heliCardHtml}
            ${stationBtns}
            <div style="display:flex;flex-direction:column;gap:3px;">${memHtml}</div>
            <div style="display:flex;gap:5px;">
              ${!me && h.phase === 'lobby' ? `<button data-mpact="heistJoin" style="flex:1;padding:6px;border-radius:5px;border:none;background:#5ee68a;color:#08121c;font-size:9.5px;font-weight:900;cursor:pointer;">DOŁĄCZ</button>` : ''}
              ${me && h.phase === 'lobby' ? `<button data-mpact="heistReady" style="flex:1;padding:6px;border-radius:5px;border:none;background:${me.ready ? '#334155' : '#5ee68a'};color:${me.ready ? '#fff' : '#08121c'};font-size:9.5px;font-weight:900;cursor:pointer;">${me.ready ? 'ANULUJ GOTOWOŚĆ' : 'GOTOWY!'}</button>` : ''}
              ${me ? `<button data-mpact="heistLeave" style="padding:6px 8px;border-radius:5px;border:1px solid rgba(255,92,92,0.5);background:rgba(255,92,92,0.16);color:#ff8c8c;font-size:9.5px;font-weight:900;cursor:pointer;">OPUŚĆ</button>` : ''}
              ${isHost && h.phase === 'lobby' ? `<button data-mpact="heistStart" style="flex:1;padding:6px;border-radius:5px;border:none;background:#ffcf48;color:#111;font-size:9.5px;font-weight:900;cursor:pointer;">START NAPADU!</button>` : ''}
            </div>
          </div>
          ${scenariosHtml}
        `;
      } else {
        bodyHtml = `<div style="display:flex;gap:4px;">${rolesHtml}</div>${scenariosHtml}`;
      }
    }

    this.mpBodyEl.innerHTML = `<div style="display:flex;gap:4px;">${tabsHtml}</div>${bodyHtml}`;
  }

  public togglePropertiesDrawer() {
    this.propsDrawerOpen = !this.propsDrawerOpen;
    this.propsDrawer.style.display = this.propsDrawerOpen ? 'block' : 'none';
    if (this.propsDrawerOpen) {
      this.garageDrawerOpen = false;
      this.garageDrawer.style.display = 'none';
      this.contractDrawerOpen = false;
      this.contractDrawer.style.display = 'none';
      this.mpDrawerOpen = false;
      this.mpDrawer.style.display = 'none';
      this.phoneDrawerOpen = false;
      this.phoneDrawer.style.display = 'none';
      this.propsRenderedHash = '';
    }
  }

  public isGarageDrawerOpen(): boolean {
    return this.garageDrawerOpen;
  }

  public getGarageTab(): GameHud['garageTab'] {
    return this.garageTab;
  }

  public openGarageTab(tab: GameHud['garageTab']) {
    this.garageTab = tab;
    this.garageDrawerOpen = true;
    this.garageDrawer.style.display = 'block';
    this.contractDrawerOpen = false;
    this.contractDrawer.style.display = 'none';
    this.propsDrawerOpen = false;
    this.propsDrawer.style.display = 'none';
    this.mpDrawerOpen = false;
    this.mpDrawer.style.display = 'none';
    this.phoneDrawerOpen = false;
    this.phoneDrawer.style.display = 'none';
    this.garageRenderedHash = '';
    if (this.lastSnapshot) this.renderGarageDrawer(this.lastSnapshot);
  }

  public toggleGarageDrawer() {
    this.garageDrawerOpen = !this.garageDrawerOpen;
    this.garageDrawer.style.display = this.garageDrawerOpen ? 'block' : 'none';
    if (this.garageDrawerOpen) {
      this.contractDrawerOpen = false;
      this.contractDrawer.style.display = 'none';
      this.propsDrawerOpen = false;
      this.propsDrawer.style.display = 'none';
      this.mpDrawerOpen = false;
      this.mpDrawer.style.display = 'none';
      this.phoneDrawerOpen = false;
      this.phoneDrawer.style.display = 'none';
      this.garageRenderedHash = '';
      if (this.lastSnapshot) this.renderGarageDrawer(this.lastSnapshot);
    }
  }

  private renderGarageDrawer(s: HudSnapshot) {
    const stats = s.garageStats ?? { speed: 0, accel: 0, grip: 0, nitro: 0 };
    const inBay = !!s.nearGarageBayName;
    const bayMult = inBay ? 0.8 : 1.0;
    const bayPrice = (base: number) => (base <= 0 ? 0 : Math.round(base * bayMult));
    const statRow = (label: string, val: number, col: string) => `
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="width:74px;font-size:8px;font-weight:800;color:#9ab0c9;letter-spacing:0.04em;">${label}</span>
        <div style="flex:1;height:5px;border-radius:3px;background:#161d2b;overflow:hidden;">
          <div style="width:${val}%;height:100%;background:${col};border-radius:3px;transition:width 0.18s ease;"></div>
        </div>
        <span style="width:24px;text-align:right;font-size:8.5px;font-weight:800;color:#e2e8f0;font-variant-numeric:tabular-nums;">${val}</span>
      </div>`;

    const tabs: Array<{ id: GameHud['garageTab']; label: string }> = [
      { id: 'paint', label: 'LAKIER' },
      { id: 'body', label: 'AERO' },
      { id: 'neon', label: 'NEON' },
      { id: 'perf', label: 'OSIĄGI' },
      { id: 'transit', label: 'KOMUNIKACJA' },
      { id: 'saved', label: `ZAPISANE (${s.garageSaved.length})` },
    ];
    const tabsHtml = tabs
      .map((t) => {
        const active = this.garageTab === t.id;
        return `<button data-gact="tab" data-gval="${t.id}" style="flex:1;padding:5px 2px;border-radius:5px;border:1px solid ${active ? '#ffad42' : 'rgba(255,255,255,0.12)'};background:${active ? '#ffad42' : '#182130'};color:${active ? '#0b111a' : '#cbd5e1'};font-size:7.5px;font-weight:900;letter-spacing:0.02em;white-space:nowrap;cursor:pointer;">${t.label}</button>`;
      })
      .join('');

    let tabBody = '';
    if (!s.inVehicle && this.garageTab !== 'saved' && this.garageTab !== 'transit') {
      tabBody = `<div style="background:rgba(22,28,40,0.88);border:1px dashed rgba(255,173,66,0.35);border-radius:7px;padding:12px;text-align:center;font-size:10px;color:#cbd5e1;line-height:1.45;">
        Wsiądź do pojazdu <strong style="color:#ffca3a;">[E]</strong> albo wybierz tramwaj, metro lub autobus w zakładce <strong style="color:#5ee6ff;">KOMUNIKACJA</strong>.
      </div>`;
    } else if (this.garageTab === 'transit') {
      const tramRoutes = [
        { id: 'T1', label: 'T1 PĘTLA CENTRUM', stops: '4 przyst.', color: '#ff4fa8' },
        { id: 'T2', label: 'T2 PIERŚCIEŃ ZEWN.', stops: '8 przyst.', color: '#ff9f1c' },
        { id: 'T3', label: 'T3 WYBRZEŻE–ZACH.', stops: '8 przyst.', color: '#4dff91' },
        { id: 'T4', label: 'T4 OBWODNICA', stops: '8 przyst.', color: '#38bdf8' },
        { id: 'T5', label: 'T5 MARINA KORAL', stops: '6 przyst.', color: '#ff6b8b' },
        { id: 'T6', label: 'T6 EKSPRES PŁN–PŁD', stops: '6 przyst.', color: '#ff2e55' },
        { id: 'T7', label: 'T7 NEON ŚRÓDMIEŚCIE', stops: '6 przyst.', color: '#a855f7' },
        { id: 'M1', label: 'M1 KOLEJ CENTRUM', stops: '4 stacje', color: '#26e6ff' },
        { id: 'M2', label: 'M2 WIELKIE METRO', stops: '4 stacje', color: '#8a70ff' },
        { id: 'M3', label: 'M3 HIPER ŚRÓDMIEŚCIE', stops: '4 stacje', color: '#ff5ec4' },
      ];
      const routeButtons = tramRoutes
        .map(
          (r) => `<button data-gact="troute" data-gval="${r.id}" style="display:flex;align-items:center;justify-content:space-between;gap:5px;padding:5px 7px;border-radius:6px;border:1px solid ${r.color}88;background:#121a28;color:#fff;text-align:left;cursor:pointer;">
            <span style="display:flex;align-items:center;gap:5px;min-width:0;">
              <span style="width:7px;height:7px;border-radius:50%;background:${r.color};flex-shrink:0;"></span>
              <span style="font-size:8px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.label}</span>
            </span>
            <span style="font-size:7px;font-weight:800;color:${r.color};flex-shrink:0;">${r.stops}</span>
          </button>`,
        )
        .join('');
      const tramIds: TramClassId[] = [
        'classic_red',
        'neon_express',
        'heritage_gold',
        'emerald_eco',
        'arctic_turbo',
        'sunset_coral',
        'cyber_crimson',
        'royal_obsidian',
      ];
      const tramCards = tramIds
        .map((tid) => {
          const sp = TRAM_CLASSES[tid];
          return `<button data-gact="transit" data-gval="tram:${tid}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.14);background:#172130;color:#fff;text-align:left;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="width:18px;height:18px;border-radius:4px;background:${sp.css};border:1px solid rgba(255,255,255,0.35);flex-shrink:0;"></span>
              <div style="min-width:0;">
                <div style="font-size:9px;font-weight:900;color:#fff;">${sp.label}</div>
                <div style="font-size:7.5px;color:#9ab0c9;">${sp.subtitle}</div>
              </div>
            </div>
            <span style="font-size:8.5px;font-weight:900;color:#5ee6ff;flex-shrink:0;">${Math.round(sp.maxSpeed * 3.6)} KM/H</span>
          </button>`;
        })
        .join('');
      const metroCards = [
        {
          id: 'cyber_silver',
          label: 'METRO CYBER M1',
          sub: 'Srebrny Ekspres • 202 km/h',
          spd: '202 KM/H',
          css: 'linear-gradient(135deg,#d8e4f2,#26e6ff)',
        },
        {
          id: 'hyper_violet',
          label: 'METRO HIPER M2/M3',
          sub: 'Fioletowa Hiper-Kolej • 245 km/h',
          spd: '245 KM/H',
          css: 'linear-gradient(135deg,#1e1836,#c05eff)',
        },
      ]
        .map(
          (mc) => `<button data-gact="transit" data-gval="metro:${mc.id}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:6px;border:1px solid rgba(192,94,255,0.3);background:#1b1930;color:#fff;text-align:left;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="width:18px;height:18px;border-radius:4px;background:${mc.css};border:1px solid rgba(255,255,255,0.35);flex-shrink:0;"></span>
              <div style="min-width:0;">
                <div style="font-size:9px;font-weight:900;color:#fff;">${mc.label}</div>
                <div style="font-size:7.5px;color:#b8b0d9;">${mc.sub}</div>
              </div>
            </div>
            <span style="font-size:8.5px;font-weight:900;color:#d68eff;flex-shrink:0;">${mc.spd}</span>
          </button>`,
        )
        .join('');
      tabBody = `
        <div style="background:rgba(20,26,38,0.92);border:1px solid rgba(38,230,255,0.28);border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:5px;max-height:56vh;overflow-y:auto;">
          <div style="font-size:9px;font-weight:800;color:#ffca3a;margin-bottom:1px;">TRASY TRAMWAJÓW I METRA (T1–T7 • M1–M3)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
            ${routeButtons}
          </div>
          <div style="font-size:9px;font-weight:800;color:#5ee6ff;margin-top:4px;margin-bottom:1px;">WYBIERZ TRAMWAJ (8 MODELI)</div>
          ${tramCards}
          <div style="font-size:9px;font-weight:800;color:#d68eff;margin-top:4px;margin-bottom:1px;">SZYBKIE METRO (2 KLASY)</div>
          ${metroCards}
          <div style="font-size:9px;font-weight:800;color:#5ee68a;margin-top:4px;margin-bottom:1px;">AUTOBUS EKSPRESOWY (TUNING)</div>
          <button data-gact="transit" data-gval="bus:express" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:6px;border:1px solid rgba(94,230,138,0.35);background:#152826;color:#fff;text-align:left;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="width:18px;height:18px;border-radius:4px;background:linear-gradient(135deg,#0ec4b8,#3ef2ff);border:1px solid rgba(255,255,255,0.35);flex-shrink:0;"></span>
              <div>
                <div style="font-size:9px;font-weight:900;color:#fff;">AUTOBUS EKSPRESOWY 102</div>
                <div style="font-size:7.5px;color:#9fd8cb;">LED • Wydechy • Pełny tuning w garażu!</div>
              </div>
            </div>
            <span style="font-size:8.5px;font-weight:900;color:#5ee68a;flex-shrink:0;">173 KM/H</span>
          </button>
        </div>
      `;
    } else if (this.garageTab === 'paint') {
      const pCost = bayPrice(PAINT_PRICE);
      const curBaseHex = `#${(s.garageBodyColor & 0xffffff).toString(16).padStart(6, '0')}`;
      const curPearlHex = `#${((s.garagePearlColor ?? 0x26e6ff) & 0xffffff).toString(16).padStart(6, '0')}`;
      const swatches = PAINT_SWATCHES.map((sw) => {
        const sel = sw.hex === s.garageBodyColor && s.garagePaintFinish !== 'dualtone';
        return `<button data-gact="paint" data-gval="${sw.hex}" title="${sw.name} ($${pCost})" style="width:27px;height:24px;border-radius:5px;border:2px solid ${sel ? '#ffca3a' : 'rgba(255,255,255,0.22)'};background:${sw.css};cursor:pointer;"></button>`;
      }).join('');
      const dualToneSwatches = DUALTONE_PRESETS.map((dt) => {
        const sel =
          s.garagePaintFinish === 'dualtone' &&
          s.garageBodyColor === dt.baseHex &&
          s.garagePearlColor === dt.pearlHex;
        return `<button data-gact="dualtone" data-gval="${dt.baseHex},${dt.pearlHex}" title="${dt.name} ($${pCost})" style="flex:1;min-width:28px;height:22px;border-radius:5px;border:2px solid ${sel ? '#ffca3a' : 'rgba(255,255,255,0.24)'};background:${dt.css};cursor:pointer;"></button>`;
      }).join('');
      const finishBtns = PAINT_FINISHES.map((fn) => {
        const active = fn.id === s.garagePaintFinish;
        return `<button data-gact="pfinish" data-gval="${fn.id}" style="padding:4px 5px;border-radius:4px;border:1px solid ${active ? '#ffca3a' : 'rgba(255,255,255,0.16)'};background:${active ? '#ffad42' : '#1b2434'};color:${active ? '#111' : '#cfdbe8'};font-size:7.5px;font-weight:800;letter-spacing:0.03em;white-space:nowrap;cursor:pointer;">${fn.label}</button>`;
      }).join('');
      tabBody = `
        <div style="background:rgba(20,26,38,0.92);border:1px solid rgba(255,255,255,0.12);border-radius:7px;padding:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <span style="font-size:9px;font-weight:800;color:#9ab0c9;">KOLOR BAZOWY ($${pCost})</span>
            ${s.wantedLevel > 0 ? `<span style="font-size:8px;font-weight:800;color:#5ee68a;">LAKIERNIA: -2 ★</span>` : ''}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:4.5px;margin-bottom:8px;">${swatches}</div>
          <div style="font-size:9px;font-weight:800;color:#9ab0c9;margin-bottom:4px;">WYKOŃCZENIE LAKIERU</div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-bottom:8px;">${finishBtns}</div>
          <div style="font-size:9px;font-weight:800;color:#9ab0c9;margin-bottom:4px;">PAKIET DWUKOLOROWY PERŁA ($${pCost})</div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:8px;">${dualToneSwatches}</div>
          <div style="border-top:1px solid rgba(255,255,255,0.1);padding-top:7px;display:flex;flex-direction:column;gap:5px;">
            <div style="font-size:9px;font-weight:800;color:#ffad42;">WŁASNY LAKIER RGB + PERŁA ($${pCost})</div>
            <div style="display:flex;align-items:center;gap:6px;">
              <label style="display:flex;align-items:center;gap:4px;font-size:8.5px;font-weight:800;color:#cbd5e1;">
                BAZA <input type="color" data-gpick="base" value="${curBaseHex}" style="width:28px;height:22px;border:none;border-radius:4px;background:transparent;cursor:pointer;" />
              </label>
              <label style="display:flex;align-items:center;gap:4px;font-size:8.5px;font-weight:800;color:#cbd5e1;">
                <input type="checkbox" data-gpick="usepearl" ${s.garagePearlColor !== undefined ? 'checked' : ''} style="accent-color:#ffad42;" /> PERŁA
                <input type="color" data-gpick="pearl" value="${curPearlHex}" style="width:28px;height:22px;border:none;border-radius:4px;background:transparent;cursor:pointer;" />
              </label>
              <button data-gact="custompaint" style="margin-left:auto;padding:5px 8px;border-radius:5px;border:none;background:#ffad42;color:#111;font-size:8.5px;font-weight:900;cursor:pointer;">MALUJ</button>
            </div>
          </div>
        </div>
      `;
    } else if (this.garageTab === 'body') {
      const rimCards = RIM_STYLES.map((r) => {
        const active = s.garageRimStyle === r.id;
        const rc = bayPrice(r.price);
        return `<button data-gact="rim" data-gval="${r.id}" style="display:flex;justify-content:space-between;align-items:center;padding:5px 7px;border-radius:5px;border:1px solid ${active ? '#ffca3a' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(255,173,66,0.18)' : '#192232'};color:#fff;text-align:left;cursor:pointer;">
          <div>
            <div style="font-size:9.5px;font-weight:800;color:${active ? '#ffca3a' : '#fff'};">${r.name}</div>
            <div style="font-size:8px;color:#9ab0c9;">${r.subtitle}</div>
          </div>
          <span style="font-size:9px;font-weight:800;color:${active ? '#ffca3a' : '#5ee68a'};">${active ? 'ZAŁOŻONE' : rc > 0 ? `$${rc}` : 'DARMO'}</span>
        </button>`;
      }).join('');
      const rimCols = RIM_COLORS.map((rc) => {
        const active = s.garageRimColor === rc.hex;
        return `<button data-gact="rimcol" data-gval="${rc.hex}" title="${rc.name} ($${bayPrice(rc.price)})" style="flex:1;height:22px;border-radius:5px;border:2px solid ${active ? '#ffca3a' : 'rgba(255,255,255,0.22)'};background:${rc.css};cursor:pointer;"></button>`;
      }).join('');
      const spoilerCards = SPOILER_STYLES.map((sp) => {
        const active = s.garageSpoilerStyle === sp.id;
        const sc = bayPrice(sp.price);
        return `<button data-gact="spoiler" data-gval="${sp.id}" style="display:flex;justify-content:space-between;align-items:center;padding:5px 7px;border-radius:5px;border:1px solid ${active ? '#3ec6ff' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(62,198,255,0.16)' : '#192232'};color:#fff;text-align:left;cursor:pointer;">
          <div>
            <div style="font-size:9.5px;font-weight:800;color:${active ? '#3ec6ff' : '#fff'};">${sp.name}</div>
            <div style="font-size:8px;color:#9ab0c9;">${sp.subtitle}</div>
          </div>
          <span style="font-size:9px;font-weight:800;color:${active ? '#3ec6ff' : '#5ee68a'};">${active ? 'AKTYWNE' : sc > 0 ? `$${sc}` : 'SERYJNE'}</span>
        </button>`;
      }).join('');
      tabBody = `
        <div style="background:rgba(20,26,38,0.92);border:1px solid rgba(255,255,255,0.12);border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:9px;font-weight:800;color:#ffad42;">STYL FELG 3D</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">${rimCards}</div>
          <div style="font-size:9px;font-weight:800;color:#9ab0c9;margin-top:2px;">WYKOŃCZENIE FELG</div>
          <div style="display:flex;gap:4px;">${rimCols}</div>
          <div style="font-size:9px;font-weight:800;color:#3ec6ff;margin-top:2px;">SPOJLER I DOCISK AERO</div>
          <div style="display:flex;flex-direction:column;gap:4px;">${spoilerCards}</div>
        </div>
      `;
    } else if (this.garageTab === 'neon') {
      const curNeonMode: NeonMode = s.garageNeonMode ?? 'steady';
      const curNeonLayout: UnderglowKitLayout = s.garageNeonLayout ?? 'full';
      const curNeonPicker =
        s.garageNeonColor !== null && s.garageNeonColor >= 0
          ? `#${(s.garageNeonColor & 0xffffff).toString(16).padStart(6, '0')}`
          : '#26e6ff';
      const neonBtns = NEON_COLORS.map((n) => {
        const active = s.garageNeonColor === n.hex;
        const gval = n.hex === null ? 'off' : String(n.hex);
        const nc = bayPrice(n.price);
        return `<button data-gact="neon" data-gval="${gval}" style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:6px;border:1px solid ${active ? '#ff5ec4' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(255,94,196,0.16)' : '#182130'};color:#fff;cursor:pointer;">
          <div style="display:flex;align-items:center;gap:6px;min-width:0;">
            <span style="width:14px;height:14px;border-radius:4px;background:${n.css};border:1px solid rgba(255,255,255,0.35);flex-shrink:0;"></span>
            <span style="font-size:9px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${n.name}</span>
          </div>
          <span style="font-size:8.5px;font-weight:800;color:${active ? '#ff5ec4' : '#5ee68a'};flex-shrink:0;">${active ? 'WŁ' : nc > 0 ? `$${nc}` : 'WYŁ'}</span>
        </button>`;
      }).join('');
      const layoutBtns = UNDERGLOW_LAYOUTS.map((l) => {
        const active = curNeonLayout === l.id;
        return `<button data-gact="neonlayout" data-gval="${l.id}" title="${l.label}" style="flex:1;padding:5px 4px;border-radius:5px;border:1px solid ${active ? '#26e6ff' : 'rgba(255,255,255,0.16)'};background:${active ? 'rgba(38,230,255,0.22)' : '#182130'};color:${active ? '#6de8ff' : '#dce4f0'};font-size:8px;font-weight:900;cursor:pointer;white-space:nowrap;">${l.label}</button>`;
      }).join('');
      const modeBtns = NEON_MODES.map((m) => {
        const active = curNeonMode === m.id;
        return `<button data-gact="neonmode" data-gval="${m.id}" style="flex:1;padding:5px 4px;border-radius:5px;border:1px solid ${active ? '#ff5ec4' : 'rgba(255,255,255,0.16)'};background:${active ? '#ff5ec4' : '#182130'};color:${active ? '#111' : '#dce4f0'};font-size:8.5px;font-weight:900;cursor:pointer;">${m.label}</button>`;
      }).join('');
      const curFlame = s.garageNitroFlameColor ?? 0x38d8ff;
      const flameBtns = NITRO_FLAME_COLORS.map((f) => {
        const active = curFlame === f.hex;
        const fc = bayPrice(f.price);
        return `<button data-gact="nitroflame" data-gval="${f.hex}" style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:6px;border:1px solid ${active ? '#38d8ff' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(56,216,255,0.16)' : '#182130'};color:#fff;cursor:pointer;">
          <div style="display:flex;align-items:center;gap:6px;min-width:0;">
            <span style="width:14px;height:14px;border-radius:4px;background:${f.css};border:1px solid rgba(255,255,255,0.35);flex-shrink:0;"></span>
            <span style="font-size:9px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${f.name}</span>
          </div>
          <span style="font-size:8.5px;font-weight:800;color:${active ? '#38d8ff' : '#5ee68a'};flex-shrink:0;">${active ? 'WŁ' : fc > 0 ? `$${fc}` : 'STD'}</span>
        </button>`;
      }).join('');
      tabBody = `
        <div style="display:flex;flex-direction:column;gap:7px;">
          <div style="background:rgba(20,26,38,0.92);border:1px solid rgba(255,94,196,0.28);border-radius:7px;padding:8px;">
            <div style="font-size:9px;font-weight:800;color:#ff5ec4;margin-bottom:6px;">NEONY LED PODWOZIA (BLOOM HDR)</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:7px;">${neonBtns}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.08);">
              <span style="font-size:8.5px;font-weight:800;color:#cbd5e1;">WŁASNY RGB ($${bayPrice(380)}):</span>
              <div style="display:flex;align-items:center;gap:5px;">
                <input type="color" data-gpick="neon" value="${curNeonPicker}" style="width:28px;height:22px;border:none;border-radius:4px;background:transparent;cursor:pointer;" />
                <button data-gact="customneon" style="padding:4px 8px;border-radius:4px;border:none;background:#ff5ec4;color:#111;font-size:8.5px;font-weight:900;cursor:pointer;">USTAW</button>
              </div>
            </div>
            <div style="font-size:8.5px;font-weight:800;color:#6de8ff;margin-bottom:4px;">UKŁAD PODŚWIETLENIA</div>
            <div style="display:flex;gap:4px;margin-bottom:6px;">${layoutBtns}</div>
            <div style="font-size:8.5px;font-weight:800;color:#9ab0c9;margin-bottom:4px;">TRYB ŚWIECENIA</div>
            <div style="display:flex;gap:4px;">${modeBtns}</div>
          </div>
          <div style="background:rgba(20,26,38,0.92);border:1px solid rgba(56,216,255,0.28);border-radius:7px;padding:8px;">
            <div style="font-size:9px;font-weight:800;color:#38d8ff;margin-bottom:6px;">PŁOMIENIE NITRO (WYDECH [SHIFT])</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">${flameBtns}</div>
          </div>
        </div>
      `;
    } else if (this.garageTab === 'perf') {
      const nitroLv = s.garageNitroLevel ?? 0;
      const engCost = s.garageEngineLevel < 4 ? bayPrice(ENGINE_PRICES[s.garageEngineLevel + 1]) : 0;
      const turCost = s.garageTurboLevel < 3 ? bayPrice(TURBO_PRICES[s.garageTurboLevel + 1]) : 0;
      const nitCost = nitroLv < 3 ? bayPrice(NITRO_PRICES[nitroLv + 1]) : 0;
      const repCost = bayPrice(REPAIR_PRICE);
      const stagePips = (cur: number, max: number, col: string) =>
        Array.from({ length: max }, (_, idx) => `<span style="flex:1;height:4px;border-radius:2px;background:${idx < cur ? col : '#242e42'};"></span>`).join('');
      tabBody = `
        <div style="background:rgba(20,26,38,0.92);border:1px solid rgba(255,255,255,0.12);border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:8px;">
          <div>
            <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:800;margin-bottom:3px;">
              <span style="color:#5ee68a;">SILNIK • ${ENGINE_STAGE_NAMES[s.garageEngineLevel]}</span>
              <span style="color:#9ab0c9;">Poz.${s.garageEngineLevel}/4</span>
            </div>
            <div style="display:flex;gap:3px;margin-bottom:5px;">${stagePips(s.garageEngineLevel, 4, '#5ee68a')}</div>
            <button data-gact="engine" ${engCost === 0 ? 'disabled' : ''} style="width:100%;display:flex;justify-content:space-between;padding:6px 8px;border-radius:5px;border:1px solid rgba(94,230,138,0.35);background:${engCost > 0 ? '#1d332d' : '#1b222e'};color:#fff;font-size:10px;font-weight:800;cursor:${engCost > 0 ? 'pointer' : 'not-allowed'};">
              <span>${engCost > 0 ? `ULEPSZ -> ${ENGINE_STAGE_NAMES[s.garageEngineLevel + 1]}` : 'MAKS POZIOM SILNIKA'}</span>
              <span style="color:#5ee68a;">${engCost > 0 ? `$${engCost}` : 'MAKS'}</span>
            </button>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:800;margin-bottom:3px;">
              <span style="color:#3ec6ff;">TURBO • ${TURBO_STAGE_NAMES[s.garageTurboLevel]}</span>
              <span style="color:#9ab0c9;">Poz.${s.garageTurboLevel}/3</span>
            </div>
            <div style="display:flex;gap:3px;margin-bottom:5px;">${stagePips(s.garageTurboLevel, 3, '#3ec6ff')}</div>
            <button data-gact="turbo" ${turCost === 0 ? 'disabled' : ''} style="width:100%;display:flex;justify-content:space-between;padding:6px 8px;border-radius:5px;border:1px solid rgba(62,198,255,0.35);background:${turCost > 0 ? '#1b2f47' : '#1b222e'};color:#fff;font-size:10px;font-weight:800;cursor:${turCost > 0 ? 'pointer' : 'not-allowed'};">
              <span>${turCost > 0 ? `ULEPSZ -> ${TURBO_STAGE_NAMES[s.garageTurboLevel + 1]}` : 'MAKS BI-TURBO PRO'}</span>
              <span style="color:#3ec6ff;">${turCost > 0 ? `$${turCost}` : 'MAKS'}</span>
            </button>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:800;margin-bottom:3px;">
              <span style="color:#ff5ec4;">DOPALACZ NITRO • ${NITRO_STAGE_NAMES[nitroLv]}</span>
              <span style="color:#9ab0c9;">Poz.${nitroLv}/3</span>
            </div>
            <div style="display:flex;gap:3px;margin-bottom:5px;">${stagePips(nitroLv, 3, '#ff5ec4')}</div>
            <button data-gact="nitro" ${nitCost === 0 ? 'disabled' : ''} style="width:100%;display:flex;justify-content:space-between;padding:6px 8px;border-radius:5px;border:1px solid rgba(255,94,196,0.38);background:${nitCost > 0 ? '#2f1a38' : '#1b222e'};color:#fff;font-size:10px;font-weight:800;cursor:${nitCost > 0 ? 'pointer' : 'not-allowed'};">
              <span>${nitCost > 0 ? `ULEPSZ -> ${NITRO_STAGE_NAMES[nitroLv + 1]}` : 'MAKS HIPER CRYO N2O'}</span>
              <span style="color:#ff5ec4;">${nitCost > 0 ? `$${nitCost}` : 'MAKS'}</span>
            </button>
          </div>
          <div style="display:flex;gap:5px;">
            <button data-gact="dynorev" style="flex:1;padding:6px 8px;border-radius:5px;border:1px solid rgba(255,107,53,0.62);background:rgba(255,107,53,0.18);color:#ffad66;font-size:9.5px;font-weight:900;cursor:pointer;">🔥 TEST HAMOWNI</button>
            <button data-gact="repair" style="flex:1;display:flex;justify-content:space-between;padding:6px 8px;border-radius:5px;border:1px solid rgba(255,202,58,0.35);background:#29261b;color:#fff;font-size:9.5px;font-weight:800;cursor:pointer;">
              <span>NAPRAWA (${Math.round(s.vehicleHealth)}%)</span>
              <span style="color:#ffca3a;">$${repCost}</span>
            </button>
          </div>
        </div>
      `;
    } else {
      tabBody = s.garageSaved.length === 0
        ? `<div style="font-size:10px;color:#8c9cb2;text-align:center;padding:12px;background:rgba(20,26,38,0.85);border-radius:7px;">Brak zapisanych aut. Wsiądź do pojazdu i kliknij ZAPISZ.</div>`
        : `<div style="display:flex;flex-direction:column;gap:5px;">${s.garageSaved
            .map((sv) => {
              const bgCss =
                sv.paintFinish === 'dualtone' && sv.pearlColor !== undefined
                  ? `linear-gradient(135deg,#${sv.bodyColor.toString(16).padStart(6, '0')} 20%,#${sv.pearlColor.toString(16).padStart(6, '0')} 85%)`
                  : `#${sv.bodyColor.toString(16).padStart(6, '0')}`;
              const rimTag = sv.rimStyle && sv.rimStyle !== 'stock' ? ` • ${sv.rimStyle.toUpperCase()}` : '';
              const neonTag = sv.neonColor !== undefined && sv.neonColor !== null ? ' • NEON' : '';
              const nLv = sv.nitroLevel ?? 0;
              return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:rgba(24,30,44,0.92);border:1px solid rgba(255,255,255,0.12);border-radius:6px;padding:6px 8px;">
                <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                  <span style="width:14px;height:14px;border-radius:4px;background:${bgCss};flex-shrink:0;border:1px solid rgba(255,255,255,0.35);"></span>
                  <div style="min-width:0;">
                    <div style="font-size:10px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${sv.name}</div>
                    <div style="font-size:8.5px;color:#9ab0c9;">Silnik Poz.${sv.engineLevel} • Turbo Poz.${sv.turboLevel} • N2O Poz.${nLv}${rimTag}${neonTag}</div>
                  </div>
                </div>
                <div style="display:flex;gap:4px;flex-shrink:0;">
                  <button data-gact="spawn" data-gval="${sv.id}" style="padding:4px 7px;border-radius:4px;border:none;background:#ffad42;color:#111;font-size:9px;font-weight:900;cursor:pointer;">PRZYWOŁAJ</button>
                  <button data-gact="del" data-gval="${sv.id}" style="padding:4px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#ff8080;font-size:9px;font-weight:800;cursor:pointer;">✕</button>
                </div>
              </div>`;
            })
            .join('')}</div>`;
    }

    const bayLoc = s.nearGarageBayName ? GARAGE_LOCATIONS.find((g) => g.name === s.nearGarageBayName) : null;
    const isSprayBay = bayLoc?.kind === 'spray';
    const bayBanner = inBay
      ? `<div style="padding:5px 7px;border-radius:6px;background:${isSprayBay ? 'rgba(38,230,255,0.14)' : 'rgba(94,230,138,0.14)'};border:1px solid ${isSprayBay ? 'rgba(38,230,255,0.45)' : 'rgba(94,230,138,0.42)'};font-size:8.5px;font-weight:900;color:${isSprayBay ? '#5eeeff' : '#5ee68a'};letter-spacing:0.04em;text-align:center;">★ ${s.nearGarageBayName} • ${isSprayBay ? '-30% TANIEJ + ZERUJE ★' : '-20% TUNING I NADWOZIE'} ★</div>`
      : `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 7px;border-radius:6px;background:rgba(255,173,66,0.1);border:1px solid rgba(255,173,66,0.24);">
          <span style="font-size:8px;font-weight:800;color:#ffcf70;">MOBILNY GARAŻ • [G] WARSZTAT (-20%)</span>
          <button data-gact="gpsgarage" style="padding:2px 6px;border-radius:4px;border:1px solid rgba(255,202,58,0.55);background:#262b36;color:#ffd23f;font-size:8px;font-weight:900;cursor:pointer;flex-shrink:0;">📍 GPS GARAŻ</button>
        </div>`;

    const hpVal = stats.horsepower ?? Math.round(240 + stats.speed * 4.2 + stats.accel * 2.1);
    const zthVal = stats.zeroToHundred ?? Math.max(1.8, Number((6.4 - stats.accel * 0.042).toFixed(1)));
    const vmaxVal = stats.topSpeedKmh ?? Math.round(145 + stats.speed * 2.1);

    this.garageBodyEl.innerHTML = `
      ${bayBanner}
      <div style="background:rgba(19,25,36,0.92);border:1px solid rgba(255,173,66,0.28);border-radius:7px;padding:7px 8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
          <span style="font-size:11px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.inVehicle ? s.vehicleName : 'BRAK POJAZDU'}</span>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            <button data-gact="dynorev" ${s.inVehicle ? '' : 'disabled'} title="Przygazuj silnik na hamowni" style="padding:3px 6px;border-radius:4px;border:1px solid rgba(255,107,53,0.5);background:${s.inVehicle ? '#2f1c16' : '#1b222e'};color:${s.inVehicle ? '#ff9d5c' : '#6c7c91'};font-size:8.5px;font-weight:900;cursor:${s.inVehicle ? 'pointer' : 'not-allowed'};">🔥 GAZ</button>
            <button data-gact="repair" ${s.inVehicle ? '' : 'disabled'} title="Naprawa ($${bayPrice(REPAIR_PRICE)})" style="padding:3px 6px;border-radius:4px;border:1px solid rgba(255,202,58,0.45);background:${s.inVehicle ? '#2b2618' : '#1b222e'};color:${s.inVehicle ? '#ffca3a' : '#6c7c91'};font-size:8.5px;font-weight:800;cursor:${s.inVehicle ? 'pointer' : 'not-allowed'};">NAPRAW</button>
            <button data-gact="save" ${s.inVehicle ? '' : 'disabled'} style="padding:3px 7px;border-radius:4px;border:none;background:${s.inVehicle ? '#5ee68a' : '#334054'};color:#0b111a;font-size:8.5px;font-weight:900;cursor:${s.inVehicle ? 'pointer' : 'not-allowed'};">ZAPISZ</button>
          </div>
        </div>
        ${
          s.inVehicle
            ? `<div style="display:flex;justify-content:space-between;font-size:8.5px;font-weight:900;color:#6de8ff;background:rgba(38,230,255,0.08);border:1px solid rgba(38,230,255,0.2);border-radius:4px;padding:3px 6px;margin-bottom:5px;font-variant-numeric:tabular-nums;">
                <span>⚡ ${hpVal} KM</span>
                <span>0–100: ${zthVal.toFixed(1)}s</span>
                <span>V-MAX ${vmaxVal} KM/H</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:3px;">
                ${statRow('PRĘDKOŚĆ', stats.speed, '#ffad42')}
                ${statRow('PRZYSPIESZ.', stats.accel, '#5ee68a')}
                ${statRow('PRZYCZEPN.', stats.grip, '#3ec6ff')}
                ${statRow('NITRO N2O', stats.nitro, '#ff5ec4')}
              </div>`
            : ''
        }
      </div>
      <div style="display:flex;gap:3px;">${tabsHtml}</div>
      ${tabBody}
    `;
  }

  public toggleContractDrawer() {
    this.contractDrawerOpen = !this.contractDrawerOpen;
    this.contractDrawer.style.display = this.contractDrawerOpen ? 'block' : 'none';
    if (this.contractDrawerOpen) {
      this.garageDrawerOpen = false;
      this.garageDrawer.style.display = 'none';
      this.propsDrawerOpen = false;
      this.propsDrawer.style.display = 'none';
      this.mpDrawerOpen = false;
      this.mpDrawer.style.display = 'none';
      this.phoneDrawerOpen = false;
      this.phoneDrawer.style.display = 'none';
    }
  }

  public isPhoneDrawerOpen(): boolean {
    return this.phoneDrawerOpen;
  }

  public togglePhoneDrawer(force?: boolean) {
    this.phoneDrawerOpen = typeof force === 'boolean' ? force : !this.phoneDrawerOpen;
    this.phoneDrawer.style.display = this.phoneDrawerOpen ? 'block' : 'none';
    if (this.phoneDrawerOpen) {
      this.garageDrawerOpen = false;
      this.garageDrawer.style.display = 'none';
      this.contractDrawerOpen = false;
      this.contractDrawer.style.display = 'none';
      this.propsDrawerOpen = false;
      this.propsDrawer.style.display = 'none';
      this.mpDrawerOpen = false;
      this.mpDrawer.style.display = 'none';
      if (this.phoneTab === 'inbox') this.markPhoneReadCb?.();
      this.phoneRenderedHash = '';
      if (this.lastSnapshot) this.renderPhoneDrawer(this.lastSnapshot);
    }
  }

  private renderPhoneDrawer(s: HudSnapshot) {
    const aiAll = s.missionContracts.filter((c) => !!c.isGenerated);
    const phoneInbox = aiAll.filter((c) => c.channel !== 'street');
    const streetAi = aiAll.filter((c) => c.channel === 'street');

    const objLabels: Record<string, string> = {
      vault_breach: 'WŁAM DO SKARBCA',
      armored_convoy: 'PRZECHWYCENIE KONWOJU',
      cyber_extract: 'WYKRADZENIE DANYCH',
      vip_takedown: 'ELIMINACJA CELU',
      hot_courier: 'KURIER EKSPRESOWY',
    };
    const compLabels: Record<string, string> = {
      swat_response: 'ALARM SWAT (+1★)',
      tight_timer: 'KRÓTKI CZAS',
      stealth_escape: 'CZYSTA UCIECZKA',
      heavy_escort: 'CIĘŻKA ESKORTA',
      clean_car_bonus: 'PREMIA BEZ RYS',
    };

    const tabs: Array<{ id: GameHud['phoneTab']; label: string }> = [
      { id: 'inbox', label: `SMS (${phoneInbox.length})` },
      { id: 'contacts', label: 'KONTAKTY AI' },
      { id: 'street', label: `ULICA (${streetAi.length})` },
    ];
    const tabsHtml = tabs
      .map((t) => {
        const active = this.phoneTab === t.id;
        return `<button data-phact="tab" data-phval="${t.id}" style="flex:1;padding:6px 4px;border-radius:7px;border:1px solid ${active ? '#22d3ee' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(34,211,238,0.18)' : 'rgba(18,24,38,0.9)'};color:${active ? '#fff' : '#94a3b8'};font-size:9px;font-weight:900;cursor:pointer;">${t.label}</button>`;
      })
      .join('');

    const renderContractCard = (c: HudSnapshot['missionContracts'][number]) => {
      const isAct = s.missionActiveId === c.id;
      const objLabel = (c.heistObjectiveType && objLabels[c.heistObjectiveType]) || 'OPERACJA AI';
      const compLabel = (c.complicationModifier && compLabels[c.complicationModifier]) || '';
      const weaponDropTxt =
        c.rewardWeaponDrop && c.rewardWeaponDrop !== 'none'
          ? WEAPON_PRESETS[c.rewardWeaponDrop]?.shortName ?? c.rewardWeaponDrop.toUpperCase()
          : '';
      const multTxt =
        typeof c.bonusCashMultiplier === 'number' && c.bonusCashMultiplier > 1.02
          ? `x${c.bonusCashMultiplier.toFixed(2)}`
          : '';
      const objsHtml =
        c.randomizedObjectives && c.randomizedObjectives.length > 0
          ? `<div style="display:flex;flex-direction:column;gap:2px;margin-top:4px;padding:4px 6px;border-radius:5px;background:rgba(10,14,24,0.75);border:1px solid rgba(255,255,255,0.07);">
              ${c.randomizedObjectives.map((o, idx) => `<div style="font-size:8.5px;color:#cbd5e1;"><span style="color:#22d3ee;font-weight:900;">${idx + 1}.</span> ${o}</div>`).join('')}
            </div>`
          : '';
      return `<div style="background:rgba(20,27,42,0.95);border:1px solid ${isAct ? '#22d3ee' : c.phoneUnread ? 'rgba(34,211,238,0.62)' : 'rgba(168,85,247,0.38)'};border-radius:10px;padding:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-size:9px;font-weight:900;color:#22d3ee;">${c.channel === 'street' ? '📍 ULICA' : '📱 SMS'} • ${c.npcName} ${c.fixerPhone ? `(${c.fixerPhone})` : ''}</span>
          <div style="display:flex;align-items:center;gap:5px;">
            <span style="font-size:10.5px;font-weight:900;color:#5ee68a;">+$${c.reward.toLocaleString('pl-PL')}</span>
            <button type="button" data-phact="delete" data-phval="${c.id}" style="padding:1px 5px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#fca5a5;font-size:8.5px;font-weight:900;cursor:pointer;">✕</button>
          </div>
        </div>
        <div style="font-size:11px;font-weight:900;color:#fff;margin-top:2px;">${c.title}</div>
        ${c.streetAddress ? `<div style="font-size:8.5px;font-weight:800;color:#93c5fd;margin-top:2px;">📍 ${c.streetAddress}</div>` : ''}
        ${c.smsPreview ? `<div style="font-size:9.5px;color:#cbd5e1;font-style:italic;margin-top:3px;line-height:1.3;">"${c.smsPreview}"</div>` : ''}
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:5px;">
          <span style="font-size:8px;font-weight:900;padding:2px 5px;border-radius:4px;background:rgba(168,85,247,0.22);color:#e9d5ff;border:1px solid rgba(192,132,252,0.4);">${objLabel}</span>
          ${compLabel ? `<span style="font-size:8px;font-weight:900;padding:2px 5px;border-radius:4px;background:rgba(244,63,94,0.18);color:#fda4af;border:1px solid rgba(244,63,94,0.38);">⚠ ${compLabel}</span>` : ''}
          ${multTxt ? `<span style="font-size:8px;font-weight:900;padding:2px 5px;border-radius:4px;background:rgba(34,197,94,0.18);color:#86efac;border:1px solid rgba(34,197,94,0.38);">💰 ${multTxt}</span>` : ''}
          ${weaponDropTxt ? `<span style="font-size:8px;font-weight:900;padding:2px 5px;border-radius:4px;background:rgba(250,204,21,0.18);color:#fde047;border:1px solid rgba(250,204,21,0.4);">🎁 ${weaponDropTxt}</span>` : ''}
        </div>
        ${objsHtml}
        ${c.bonusLoot ? `<div style="font-size:8.5px;font-weight:800;color:#fbbf24;margin-top:4px;">★ ŁUP: ${c.bonusLoot}</div>` : ''}
        <div style="display:flex;gap:5px;margin-top:6px;">
          <button type="button" data-phact="accept" data-phval="${c.id}" style="flex:1;padding:6px;border-radius:6px;border:none;background:${isAct ? '#334155' : 'linear-gradient(135deg,#22d3ee,#3b82f6)'};color:${isAct ? '#cbd5e1' : '#06131f'};font-size:9.5px;font-weight:900;cursor:pointer;">${isAct ? 'AKTYWNA MISJA' : 'PRZYJMIJ I JEDŹ'}</button>
          <button type="button" data-phact="gps" data-phval="${c.startX},${c.startZ}" style="padding:6px 8px;border-radius:6px;border:1px solid rgba(255,202,58,0.45);background:#1f2737;color:#ffd23f;font-size:9px;font-weight:900;cursor:pointer;">GPS</button>
        </div>
      </div>`;
    };

    const diffRow = (['street', 'pro', 'legendary'] as const)
      .map((d) => {
        const active = this.phoneDiff === d;
        const lbl = d === 'street' ? 'ULICA ($)' : d === 'pro' ? 'PRO ($$)' : 'LEGENDA ($$$)';
        return `<button type="button" data-phact="diff" data-phval="${d}" style="flex:1;padding:4px 3px;border-radius:5px;border:1px solid ${active ? '#c084fc' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(168,85,247,0.28)' : 'rgba(18,24,38,0.9)'};color:${active ? '#f3e8ff' : '#94a3b8'};font-size:8px;font-weight:900;cursor:pointer;">${lbl}</button>`;
      })
      .join('');

    let bodyHtml = '';
    if (this.phoneTab === 'inbox') {
      const list = phoneInbox.length
        ? phoneInbox.map(renderContractCard).join('')
        : `<div style="padding:14px 10px;text-align:center;font-size:10px;color:#94a3b8;background:rgba(18,25,38,0.85);border-radius:10px;border:1px dashed rgba(34,211,238,0.28);">Brak wiadomości SMS.<br>Kliknij poniżej lub zadzwoń do zleceniodawcy w KONTAKTY AI!</div>`;
      bodyHtml = `
        <div style="display:flex;gap:5px;">
          <button type="button" data-phact="genPhone" ${this.phoneBusy ? 'disabled' : ''} style="flex:1;padding:7px 8px;border-radius:8px;border:none;background:linear-gradient(135deg,#22d3ee,#a855f7);color:#06121e;font-size:9.5px;font-weight:900;cursor:pointer;opacity:${this.phoneBusy ? '0.6' : '1'};">
            ${this.phoneBusy ? 'ŁĄCZENIE Z AI...' : '📲 NOWY KONTRAKT SMS (AI)'}
          </button>
          <button type="button" data-phact="genStreet" ${this.phoneBusy ? 'disabled' : ''} style="padding:7px 8px;border-radius:8px;border:1px solid rgba(250,204,21,0.5);background:rgba(34,28,16,0.9);color:#fde047;font-size:9px;font-weight:900;cursor:pointer;opacity:${this.phoneBusy ? '0.6' : '1'};">
            📍 ULICA AI
          </button>
        </div>
        <div style="display:flex;gap:4px;">${diffRow}</div>
        <div style="display:flex;flex-direction:column;gap:6px;">${list}</div>
      `;
    } else if (this.phoneTab === 'contacts') {
      const fixers = [
        { id: 'cipher', name: 'CIPHER', phone: '555-0194', tag: 'NAPADY I CYBER', col: '#22d3ee', desc: 'Losowe włamania do skarbców i wykradanie danych' },
        { id: 'vito', name: 'DON VITO', phone: '555-0148', tag: 'KONWOJE I CELE', col: '#ff3864', desc: 'Opancerzone konwoje syndykatu i eliminacja celów' },
        { id: 'kaze', name: 'KAZE', phone: '555-0177', tag: 'EKSPRES I DRIFT', col: '#10b981', desc: 'Szybkie dostawy kontrabandy na napiętym czasie' },
        { id: 'malik', name: 'MALIK', phone: '555-0123', tag: 'BROKER ULICZNY', col: '#a855f7', desc: 'Gorące zrzuty uliczne i zbrojne ucieczki' },
      ];
      const fixersHtml = fixers
        .map(
          (f) => `<div style="background:rgba(20,27,42,0.94);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="min-width:0;">
              <div style="font-size:10px;font-weight:900;color:${f.col};">${f.name} <span style="color:#94a3b8;font-weight:700;">• ${f.phone}</span></div>
              <div style="font-size:8.5px;font-weight:800;color:#e2e8f0;margin-top:1px;">${f.tag}</div>
              <div style="font-size:8.5px;color:#94a3b8;margin-top:2px;">${f.desc}</div>
            </div>
            <button type="button" data-phact="callFixer" data-phval="${f.id}" ${this.phoneBusy ? 'disabled' : ''} style="padding:6px 9px;border-radius:7px;border:none;background:${f.col};color:#07121d;font-size:9px;font-weight:900;cursor:pointer;flex-shrink:0;opacity:${this.phoneBusy ? '0.6' : '1'};">📞 ZADZWOŃ</button>
          </div>`,
        )
        .join('');
      bodyHtml = `
        <div style="display:flex;gap:4px;">${diffRow}</div>
        <input id="phone-hint-in" type="text" maxlength="100" value="${this.phoneHint.replace(/"/g, '&quot;')}" placeholder="Własny opis zlecenia (np. nocny konwój, granaty)..." style="width:100%;box-sizing:border-box;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);background:rgba(9,13,22,0.92);color:#f8fafc;font-size:9.5px;outline:none;" />
        <div style="display:flex;flex-direction:column;gap:6px;">${fixersHtml}</div>
      `;
    } else {
      const list = streetAi.length
        ? streetAi.map(renderContractCard).join('')
        : `<div style="padding:14px 10px;text-align:center;font-size:10px;color:#94a3b8;background:rgba(18,25,38,0.85);border-radius:10px;border:1px dashed rgba(250,204,21,0.35);">Brak aktywnych zleceń ulicznych AI.<br>Zeskanuj dzielnicę, aby wylosować zlecenie na mapie!</div>`;
      bodyHtml = `
        <div style="display:flex;gap:4px;">${diffRow}</div>
        <button type="button" data-phact="genStreet" ${this.phoneBusy ? 'disabled' : ''} style="width:100%;padding:7px 9px;border-radius:8px;border:none;background:linear-gradient(135deg,#fbbf24,#f97316);color:#140b02;font-size:9.5px;font-weight:900;cursor:pointer;opacity:${this.phoneBusy ? '0.6' : '1'};">
          ${this.phoneBusy ? 'SKANOWANIE ULIC...' : '📍 NOWE ZLECENIE ULICZNE AI'}
        </button>
        <div style="display:flex;flex-direction:column;gap:6px;">${list}</div>
      `;
    }

    this.phoneBodyEl.innerHTML = `<div style="display:flex;gap:4px;">${tabsHtml}</div>${bodyHtml}`;
  }

  public openWeaponWheel() {
    if (this.wheelOpen) return;
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore pointer lock release errors
      }
    }
    this.wheelOpen = true;
    this.wheelHovered = this.lastSnapshot?.weapon ?? 'pistol';
    this.wheelOverlay.style.display = 'flex';
    this.wheel3d?.setVisible(true);
    this.wheelOpenCb?.(true);
    this.applyWheelCustomLayout();
    requestAnimationFrame(() => {
      this.wheelBox.style.transform = 'scale(1)';
      this.wheelBox.style.opacity = '1';
      this.wheel3d?.resize();
    });
  }

  public closeWeaponWheel(applySelection: boolean) {
    if (!this.wheelOpen) return;
    this.wheelOpen = false;
    this.wheel3d?.setVisible(false);
    this.wheelBox.style.transform = 'scale(0.92)';
    this.wheelBox.style.opacity = '0';
    this.wheelOverlay.style.display = 'none';
    this.wheelOpenCb?.(false);
    if (applySelection) {
      this.wheelSelectCb(this.wheelHovered);
    }
  }

  public cycleWeaponWheel(dir: 1 | -1) {
    const activeList = this.wheelOrder.filter((id) => this.wheelEnabled.has(id));
    if (activeList.length === 0) return;
    const idx = Math.max(0, activeList.indexOf(this.wheelHovered));
    const next = (idx + dir + activeList.length) % activeList.length;
    this.setWheelHover(activeList[next]);
  }

  public selectWeaponWheelByAngle(angleRad: number) {
    const activeList = this.wheelOrder.filter((id) => this.wheelEnabled.has(id));
    if (activeList.length === 0) return;
    const norm = ((angleRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const step = (Math.PI * 2) / activeList.length;
    const idx = Math.round(norm / step) % activeList.length;
    this.setWheelHover(activeList[idx]);
  }

  private loadWheelCustomPrefs() {
    try {
      const raw = localStorage.getItem('gtxr_weapon_wheel_prefs_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { order?: WeaponId[]; enabled?: WeaponId[]; accent?: string | null };
      const allIds = WEAPON_WHEEL_SLOTS.map((s) => s.id);
      if (Array.isArray(parsed.order)) {
        const clean = parsed.order.filter((id): id is WeaponId => allIds.includes(id));
        const missing = allIds.filter((id) => !clean.includes(id));
        this.wheelOrder = [...clean, ...missing];
      }
      if (Array.isArray(parsed.enabled) && parsed.enabled.length >= 3) {
        const en = parsed.enabled.filter((id): id is WeaponId => allIds.includes(id));
        if (en.length >= 3) this.wheelEnabled = new Set(en);
      }
      if (typeof parsed.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accent)) {
        this.wheelCustomAccent = parsed.accent;
      }
    } catch {
      // ignore invalid storage
    }
  }

  private saveWheelCustomPrefs() {
    try {
      localStorage.setItem(
        'gtxr_weapon_wheel_prefs_v1',
        JSON.stringify({
          order: this.wheelOrder,
          enabled: Array.from(this.wheelEnabled),
          accent: this.wheelCustomAccent,
        }),
      );
    } catch {
      // ignore storage errors
    }
  }

  private moveHoveredWheelSlot(dir: -1 | 1) {
    const active = this.wheelOrder.filter((id) => this.wheelEnabled.has(id));
    const pos = active.indexOf(this.wheelHovered);
    if (pos < 0 || active.length < 2) return;
    const swapPos = (pos + dir + active.length) % active.length;
    const aId = active[pos];
    const bId = active[swapPos];
    const ia = this.wheelOrder.indexOf(aId);
    const ib = this.wheelOrder.indexOf(bId);
    if (ia >= 0 && ib >= 0) {
      this.wheelOrder[ia] = bId;
      this.wheelOrder[ib] = aId;
      this.applyWheelCustomLayout();
    }
  }

  private applyWheelCustomLayout() {
    const active = this.wheelOrder.filter((id) => this.wheelEnabled.has(id));
    const stepDeg = active.length > 0 ? 360 / active.length : 40;
    for (const sp of WEAPON_WHEEL_SLOTS) {
      const idx = active.indexOf(sp.id);
      const isVis = idx >= 0;
      const card = this.wheelCards[sp.id];
      const badge = this.wheelKeyBadges[sp.id];
      if (card) card.style.display = isVis ? 'flex' : 'none';
      if (badge) badge.style.display = isVis ? 'flex' : 'none';
      if (isVis) {
        const rad = ((-90 + idx * stepDeg) * Math.PI) / 180;
        if (card) {
          card.style.left = `${50 + Math.cos(rad) * 38.2}%`;
          card.style.top = `${50 + Math.sin(rad) * 38.2}%`;
        }
        if (badge) {
          badge.style.left = `${50 + Math.cos(rad) * 44.5}%`;
          badge.style.top = `${50 + Math.sin(rad) * 44.5}%`;
        }
      }
      const toggle = this.wheelSlotToggles[sp.id];
      if (toggle) {
        toggle.style.opacity = isVis ? '1' : '0.38';
        toggle.style.borderColor = isVis ? (this.wheelCustomAccent ?? sp.accent) : 'rgba(255,255,255,0.16)';
        toggle.style.background = isVis ? `${this.wheelCustomAccent ?? sp.accent}2c` : 'rgba(255,255,255,0.04)';
      }
    }
    const accentHex = this.wheelCustomAccent ? parseInt(this.wheelCustomAccent.slice(1), 16) : null;
    this.wheel3d?.setCustomConfig(this.wheelOrder, this.wheelEnabled, accentHex);
    this.saveWheelCustomPrefs();
    this.refreshWheelVisuals();
  }

  public toggleWeaponWheel() {
    if (this.wheelOpen) this.closeWeaponWheel(false);
    else this.openWeaponWheel();
  }

  public toggleRadioWheel(force?: boolean) {
    this.radioWheelOpen = typeof force === 'boolean' ? force : !this.radioWheelOpen;
    this.radioWheelOverlay.style.display = this.radioWheelOpen ? 'flex' : 'none';
    if (this.radioWheelOpen) {
      this.radioWheelHovered = this.lastSnapshot?.radioIndex ?? 0;
      this.radioTrackRenderedKey = '';
      this.refreshRadioWheel();
    }
  }

  public toggleAmmuNation(force?: boolean) {
    this.ammuOpen = typeof force === 'boolean' ? force : !this.ammuOpen;
    this.ammuOverlay.style.display = this.ammuOpen ? 'flex' : 'none';
    if (this.ammuOpen) this.ammuRenderedHash = '';
  }

  public isAmmuNationOpen(): boolean {
    return this.ammuOpen;
  }

  public toggleScannerExpanded(force?: boolean) {
    this.scannerExpanded = typeof force === 'boolean' ? force : !this.scannerExpanded;
    this.scannerRenderedHash = '';
  }

  public isRadioWheelOpen(): boolean {
    return this.radioWheelOpen;
  }

  public getRadioHoveredIndex(): number {
    return this.radioWheelHovered;
  }

  private refreshRadioWheel(activeIdx = this.lastSnapshot?.radioIndex ?? 0) {
    const snap = this.lastSnapshot;
    const activeSt = RADIO_STATIONS[activeIdx] ?? RADIO_STATIONS[0];
    const st = RADIO_STATIONS[this.radioWheelHovered] ?? activeSt;

    // Header accent & status badges
    this.radioWheelCard.style.borderColor = `${st.color}66`;
    this.radioWheelCard.style.boxShadow = `0 24px 64px rgba(0, 0, 0, 0.72), 0 0 36px ${st.color}24`;
    this.radioHeaderFreq.textContent = activeSt.frequency;
    this.radioHeaderFreq.style.color = activeSt.color;
    this.radioHeaderFreq.style.background = `${activeSt.color}26`;
    this.radioHeaderFreq.style.borderColor = `${activeSt.color}88`;
    this.radioOnAirPill.textContent = activeSt.isOff
      ? '● POZA ANTENĄ'
      : activeSt.isTalkRadio
        ? snap?.radioDjSpeaking
          ? '● ROZMOWA NA ŻYWO'
          : '● NA ANTENIE • ROZMOWA'
        : snap?.radioDjSpeaking
          ? '● DJ NA ŻYWO'
          : '● NA ANTENIE';
    this.radioOnAirPill.style.color = activeSt.isOff
      ? '#94a3b8'
      : activeSt.isTalkRadio
        ? activeSt.color
        : snap?.radioDjSpeaking
          ? '#ffca3a'
          : '#5ee68a';
    this.radioOnAirPill.style.borderColor = activeSt.isOff
      ? 'rgba(148,163,184,0.4)'
      : activeSt.isTalkRadio
        ? `${activeSt.color}88`
        : snap?.radioDjSpeaking
          ? 'rgba(255,202,58,0.6)'
          : 'rgba(94,230,138,0.48)';

    // Portable / spatial mode toggle & badge
    const portableOn = !!snap?.radioPortable;
    this.radioPortableBtn.textContent = portableOn ? '🎧 PIESZO 3D: WŁ' : '🔊 AUTO 3D AUDIO';
    this.radioPortableBtn.style.background = portableOn ? 'rgba(94, 230, 138, 0.18)' : 'rgba(255, 202, 58, 0.14)';
    this.radioPortableBtn.style.borderColor = portableOn ? '#5ee68a' : 'rgba(255, 202, 58, 0.52)';
    this.radioPortableBtn.style.color = portableOn ? '#8ff5ae' : '#ffe066';

    const spWheelMode = snap?.radioSpatialMode ?? 'dashboard';
    this.radioWheelSpatialPill.textContent =
      spWheelMode === 'dashboard'
        ? '🚗 KABINA 3D'
        : spWheelMode === 'car_exterior_3d'
          ? `🔊 ${snap?.radioSpatialHint || 'AUTO 3D AUDIO'}`
          : spWheelMode === 'portable_3d'
            ? '🎧 PIESZO 3D'
            : '📻 ULICA 3D';

    // Genre filter tabs
    this.radioGenreTabBtns.forEach((btn, grpId) => {
      const grp = RADIO_GENRE_GROUPS.find((g) => g.id === grpId);
      const isSel = grpId === this.radioGenreFilter;
      const col = grp?.color ?? '#e2e8f0';
      btn.style.background = isSel ? `${col}2e` : 'rgba(255,255,255,0.04)';
      btn.style.borderColor = isSel ? col : 'rgba(255,255,255,0.14)';
      btn.style.color = isSel ? '#fff' : '#94a3b8';
    });

    // Radial wheel sectors with genre dim filtering (including Synthwave & Hip-Hop spotlight filter)
    RADIO_STATIONS.forEach((s, idx) => {
      const path = this.radioWheelPaths[idx];
      const lbl = this.radioWheelLabels[idx];
      if (!path) return;
      const matches =
        this.radioGenreFilter === 'ALL' ||
        (this.radioGenreFilter === 'FEATURED' && !!s.isSpotlight) ||
        s.genreGroup === this.radioGenreFilter ||
        s.isOff;
      const isHov = idx === this.radioWheelHovered;
      const isAct = idx === activeIdx;
      path.setAttribute('fill', isHov ? `${s.color}48` : isAct ? `${s.color}2c` : s.isSpotlight ? `${s.color}12` : 'rgba(16, 22, 34, 0.92)');
      path.setAttribute('stroke', isHov || isAct ? s.color : s.isSpotlight ? `${s.color}70` : 'rgba(255,255,255,0.18)');
      path.setAttribute('stroke-width', isHov ? '3' : isAct ? '2.5' : s.isSpotlight ? '2' : '1.5');
      path.style.opacity = matches || isHov || isAct ? '1' : '0.24';
      if (lbl) lbl.style.opacity = matches || isHov || isAct ? '1' : '0.26';
    });

    // Hub text
    this.radioWheelHubFreq.textContent = st.frequency;
    this.radioWheelHubFreq.style.color = st.color;
    this.radioWheelHubTitle.textContent = st.name;
    this.radioWheelHubSub.textContent = st.isOff
      ? 'Tylko dźwięk silnika'
      : st.isTalkRadio
        ? `${st.genre} · ${st.tracks.length} ODCINKI`
        : `${st.genre} · ${st.bpm} BPM`;

    // Right pane deck header
    this.radioDeckAccent.style.background = st.color;
    this.radioDeckName.textContent = st.name;
    this.radioDeckFreq.textContent = st.frequency;
    this.radioDeckFreq.style.color = st.color;
    this.radioDeckGenre.textContent = st.isSpotlight ? `★ ${st.genre}` : st.genre;
    this.radioDeckBpm.textContent = st.isOff
      ? ''
      : st.isTalkRadio
        ? `· ${st.tracks.length} AUDYCJE`
        : `· ${st.bpm} BPM`;
    const spdPctDeck = Math.round((snap?.radioSpeedFx ?? 0) * 100);
    this.radioDeckAcousticEl.textContent = st.isOff
      ? ''
      : snap?.radioCabinBass
        ? spdPctDeck > 4
          ? `· Bas kabiny · Efekt prędkości +${spdPctDeck}%`
          : '· Bas kabiny'
        : snap?.radioActive && spdPctDeck > 4
          ? `· Efekt prędkości +${spdPctDeck}%`
          : '';

    // DJ Booth card
    const initials = st.djName
      .replace(/[^A-Za-z0-9 ]/g, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? '')
      .join('')
      .toUpperCase() || 'DJ';
    this.radioDjAvatar.textContent = st.isOff ? '—' : initials;
    this.radioDjAvatar.style.background = st.color;
    this.radioDjNameEl.textContent =
      st.isTalkRadio && this.radioWheelHovered === activeIdx && snap?.radioSpeaker
        ? snap.radioSpeaker
        : st.djName;
    this.radioDjTagEl.textContent = st.djTagline;
    const isSpeakingNow = this.radioWheelHovered === activeIdx && !!snap?.radioDjSpeaking;
    const quote =
      this.radioWheelHovered === activeIdx && snap?.radioDjLine
        ? snap.radioDjLine
        : st.isTalkRadio
          ? (st.tracks[0]?.talkScript?.[0]?.text ?? st.djSnippets[0])
          : st.djSnippets[0];
    this.radioDjQuoteEl.textContent = `"${quote}"`;
    this.radioDjCard.style.borderColor = isSpeakingNow ? st.color : 'rgba(255,255,255,0.12)';
    this.radioDjCard.style.boxShadow = isSpeakingNow ? `0 0 18px ${st.color}40` : 'none';
    this.radioDjSpeakBtn.style.borderColor = `${st.color}88`;
    this.radioDjSpeakBtn.style.background = isSpeakingNow ? `${st.color}44` : `${st.color}22`;
    this.radioDjSpeakBtn.textContent = st.isTalkRadio
      ? isSpeakingNow
        ? '📻 NAST.'
        : '📻 LINIA'
      : isSpeakingNow
        ? '🔊 NA ŻYWO'
        : '🎙 DJ';
    this.radioDjSpeakBtn.disabled = !!st.isOff;
    this.radioDjSpeakBtn.style.opacity = st.isOff ? '0.45' : '1';

    // Sync volume & FM frequency tuner dial
    if (typeof snap?.radioVolume === 'number' && document.activeElement !== this.radioVolSlider) {
      const pct = Math.round(snap.radioVolume * 100);
      this.radioVolSlider.value = String(pct);
      this.radioVolValEl.textContent = `${pct}%`;
    }
    this.radioVolSlider.style.accentColor = st.color;

    const sig = activeSt.isOff ? 0 : (snap?.radioSignal ?? 1);
    const tunedMhz = snap?.radioMhz && snap.radioMhz > 0 ? snap.radioMhz : (activeSt.freqMhz || 98.3);
    if (document.activeElement !== this.radioFmSlider) {
      this.radioFmSlider.value = tunedMhz.toFixed(1);
    }
    this.radioFmSlider.style.accentColor = activeSt.color;
    this.radioFmReadoutEl.textContent = activeSt.isOff
      ? 'POZA ANTENĄ'
      : `${tunedMhz.toFixed(1)} MHz • ${sig > 0.88 ? 'ZŁAPANO' : 'SZUMY'}`;
    this.radioFmReadoutEl.style.color = activeSt.isOff ? '#94a3b8' : sig > 0.88 ? activeSt.color : '#ffca3a';
    this.radioFmSignalFill.style.width = `${Math.round(sig * 100)}%`;
    this.radioFmSignalFill.style.background = sig > 0.85 ? '#5ee68a' : sig > 0.45 ? '#ffca3a' : '#ff4d4d';

    // Sync live mix sliders
    if (typeof snap?.radioMixBassBoostDb === 'number' && document.activeElement !== this.radioBassSlider) {
      this.radioBassSlider.value = snap.radioMixBassBoostDb.toFixed(1);
      this.radioBassVal.textContent = `${snap.radioMixBassBoostDb >= 0 ? '+' : ''}${snap.radioMixBassBoostDb.toFixed(1)} dB`;
    }
    if (typeof snap?.radioMixFilterCutoff === 'number' && document.activeElement !== this.radioCutoffSlider) {
      this.radioCutoffSlider.value = String(Math.round(snap.radioMixFilterCutoff));
      this.radioCutoffVal.textContent = `${(snap.radioMixFilterCutoff / 1000).toFixed(1)} kHz`;
    }

    // Interactive Tracklist (shows EP badges & script lines on Talk Radio + custom track Edit/Delete)
    const activeTrackIdx = this.radioWheelHovered === activeIdx ? (snap?.radioTrackIndex ?? 0) : -1;
    const renderKey = `${this.radioWheelHovered}:${activeTrackIdx}:${st.tracks.length}:${st.tracks.map((t) => `${t.id ?? ''}:${t.title}`).join(',')}`;
    if (renderKey !== this.radioTrackRenderedKey) {
      this.radioTrackRenderedKey = renderKey;
      this.radioTrackListEl.innerHTML = st.tracks
        .map((tr, tIdx) => {
          const isCur = tIdx === activeTrackIdx && !st.isOff;
          const durStr = `${Math.floor(tr.duration / 60)}:${String(tr.duration % 60).padStart(2, '0')}`;
          const styleTag = tr.audioUrl ? 'PLIK' : tr.isCustom ? 'WŁASNY' : '';
          const metaStr = st.isTalkRadio
            ? `${tr.artist}${tr.talkScript ? ` • ${tr.talkScript.length} kwestii` : ''}`
            : `${tr.artist}${tr.customBpm ? ` • ${tr.customBpm} BPM` : tr.year ? ` • ${tr.year}` : ''}`;
          const badge = isCur ? '▶' : st.isTalkRadio ? `ODC${tIdx + 1}` : String(tIdx + 1).padStart(2, '0');
          const safeTitle = tr.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          const safeMeta = metaStr.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          const tagHtml = styleTag
            ? `<span style="font-size:7.5px;font-weight:900;padding:1px 4px;border-radius:3px;background:${tr.audioUrl ? 'rgba(56,189,248,0.22)' : 'rgba(255,94,196,0.22)'};color:${tr.audioUrl ? '#7dd3fc' : '#f9a8d4'};letter-spacing:0.06em;flex-shrink:0;">${styleTag}</span>`
            : '';
          const actionBtns = tr.isCustom && tr.id
            ? `<div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                ${tr.audioUrl ? '' : `<button data-rt-edit="${tr.id}" title="Edytuj własny miks" style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);color:#e2e8f0;border-radius:4px;padding:2px 5px;font-size:9px;cursor:pointer;">✎</button>`}
                <button data-rt-del="${tr.id}" title="Usuń utwór" style="background:rgba(255,77,77,0.16);border:1px solid rgba(255,77,77,0.4);color:#fca5a5;border-radius:4px;padding:2px 5px;font-size:9px;cursor:pointer;">✕</button>
              </div>`
            : '';
          return `<div data-rt-idx="${tIdx}" style="
            display:flex;align-items:center;justify-content:space-between;gap:8px;
            width:100%;text-align:left;padding:6px 10px;border-radius:8px;cursor:pointer;box-sizing:border-box;
            border:1px solid ${isCur ? st.color : tr.isCustom ? `${st.color}66` : 'rgba(255,255,255,0.1)'};
            background:${isCur ? `${st.color}24` : 'rgba(255,255,255,0.03)'};
            color:#f1f5f9;transition:background 0.12s ease,border-color 0.12s ease;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
              <span style="font-size:9.5px;font-weight:900;color:${isCur ? st.color : '#64748b'};font-variant-numeric:tabular-nums;flex-shrink:0;">${badge}</span>
              <div style="min-width:0;flex:1;">
                <div style="display:flex;align-items:center;gap:5px;min-width:0;">
                  <span style="font-size:11px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:${isCur ? '#fff' : '#e2e8f0'};">${safeTitle}</span>
                  ${tagHtml}
                </div>
                <div style="font-size:9px;font-weight:600;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${safeMeta}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
              ${actionBtns}
              <span style="font-size:9px;font-weight:700;color:${isCur ? st.color : '#64748b'};font-variant-numeric:tabular-nums;">${st.isOff ? '—' : durStr}</span>
            </div>
          </div>`;
        })
        .join('');
    }
  }

  private toggleRadioStudio(force?: boolean) {
    this.radioStudioOpen = force !== undefined ? force : !this.radioStudioOpen;
    this.radioPlaylistWrap.style.display = this.radioStudioOpen ? 'none' : 'flex';
    this.radioStudioWrap.style.display = this.radioStudioOpen ? 'flex' : 'none';
    this.radioDeckTabBtn.textContent = this.radioStudioOpen ? '☰ PLAYLISTA' : '🎛 STUDIO MIKSU';
    this.radioDeckTabBtn.style.background = this.radioStudioOpen ? 'rgba(255, 94, 196, 0.22)' : 'rgba(56, 189, 248, 0.14)';
    this.radioDeckTabBtn.style.borderColor = this.radioStudioOpen ? 'rgba(255, 94, 196, 0.65)' : 'rgba(56, 189, 248, 0.55)';
    this.radioDeckTabBtn.style.color = this.radioStudioOpen ? '#f9a8d4' : '#7dd3fc';
    if (this.radioStudioOpen) {
      const hovSt = RADIO_STATIONS[this.radioWheelHovered];
      if (hovSt && (CUSTOM_STATION_IDS as readonly string[]).includes(hovSt.id) && !this.radioEditingTrackId) {
        this.radioStudioDraft.stationId = hovSt.id;
      }
      this.syncRadioStudioUi();
    }
  }

  private openCustomTrackEditor(trackId: string) {
    const cfg = this.radioGetCustomCb?.(trackId);
    if (!cfg) return;
    this.radioEditingTrackId = cfg.id;
    this.radioStudioDraft = {
      stationId: cfg.stationId,
      title: cfg.title,
      artist: cfg.artist,
      mood: cfg.mood,
      bpm: cfg.bpm,
      rootMidi: cfg.rootMidi,
      leadWave: cfg.leadWave,
      swing: cfg.swing,
      subGlide: cfg.subGlide,
      arpEnabled: cfg.arpEnabled,
      kickPattern: cfg.kickPattern.slice(),
      snarePattern: cfg.snarePattern.slice(),
      hatPattern: cfg.hatPattern.slice(),
      bassPattern: cfg.bassPattern.slice(),
      melody: cfg.melody.slice(),
      arpPattern: cfg.arpPattern?.slice(),
      progression: cfg.progression.slice(),
    };
    this.toggleRadioStudio(true);
  }

  private buildRadioStudioPanel(): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:none;flex-direction:column;gap:7px;max-height:262px;overflow-y:auto;padding:8px 9px;border-radius:10px;border:1px solid rgba(56,189,248,0.28);background:rgba(7,12,24,0.72);';
    wrap.addEventListener('click', (e) => e.stopPropagation());
    wrap.addEventListener('keydown', (e) => e.stopPropagation());

    // Live Master EQ row
    const eqRow = document.createElement('div');
    eqRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.08);';
    const makeEqCell = (label: string, min: number, max: number, step: number, val: number, accent: string, fmt: (v: number) => string, onChange: (v: number) => void) => {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
      const head = document.createElement('div');
      head.style.cssText = 'display:flex;justify-content:space-between;font-size:8.5px;font-weight:800;letter-spacing:0.08em;color:#94a3b8;';
      const lbl = document.createElement('span');
      lbl.textContent = label;
      const readout = document.createElement('span');
      readout.textContent = fmt(val);
      readout.style.cssText = `color:${accent};font-variant-numeric:tabular-nums;`;
      head.append(lbl, readout);
      const sl = document.createElement('input');
      sl.type = 'range';
      sl.min = String(min);
      sl.max = String(max);
      sl.step = String(step);
      sl.value = String(val);
      sl.style.cssText = `width:100%;accent-color:${accent};cursor:pointer;height:12px;`;
      sl.addEventListener('input', (e) => {
        e.stopPropagation();
        const nv = Number(sl.value);
        readout.textContent = fmt(nv);
        onChange(nv);
      });
      box.append(head, sl);
      return { box, sl, readout };
    };
    const bassEq = makeEqCell('808 BASS', -4, 10, 0.5, 1.5, '#ff5ec4', (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} dB`, (v) => this.radioSetMixCb?.({ bassBoostDb: v }));
    this.radioBassSlider = bassEq.sl;
    this.radioBassVal = bassEq.readout;
    const cutEq = makeEqCell('FILTR', 900, 12000, 100, 9500, '#38bdf8', (v) => `${(v / 1000).toFixed(1)} kHz`, (v) => this.radioSetMixCb?.({ filterCutoff: v }));
    this.radioCutoffSlider = cutEq.sl;
    this.radioCutoffVal = cutEq.readout;
    eqRow.append(bassEq.box, cutEq.box);
    wrap.appendChild(eqRow);

    // Station + Title + Artist
    const inputStyle = 'width:100%;box-sizing:border-box;background:rgba(15,23,42,0.9);border:1px solid rgba(255,255,255,0.16);border-radius:6px;padding:4px 7px;color:#f8fafc;font-size:10px;font-weight:700;outline:none;';
    const metaGrid = document.createElement('div');
    metaGrid.style.cssText = 'display:grid;grid-template-columns:1.05fr 1fr 0.85fr;gap:5px;';
    this.radioStudioStationSel = document.createElement('select');
    this.radioStudioStationSel.style.cssText = inputStyle;
    for (const sid of CUSTOM_STATION_IDS) {
      const st = RADIO_STATIONS.find((s) => s.id === sid);
      if (!st) continue;
      const opt = document.createElement('option');
      opt.value = st.id;
      opt.textContent = st.name;
      this.radioStudioStationSel.appendChild(opt);
    }
    this.radioStudioStationSel.addEventListener('change', () => {
      this.radioStudioDraft.stationId = this.radioStudioStationSel.value;
    });
    this.radioStudioTitleIn = document.createElement('input');
    this.radioStudioTitleIn.type = 'text';
    this.radioStudioTitleIn.placeholder = 'Tytuł utworu...';
    this.radioStudioTitleIn.maxLength = 48;
    this.radioStudioTitleIn.style.cssText = inputStyle;
    this.radioStudioTitleIn.addEventListener('input', () => {
      this.radioStudioDraft.title = this.radioStudioTitleIn.value;
    });
    this.radioStudioArtistIn = document.createElement('input');
    this.radioStudioArtistIn.type = 'text';
    this.radioStudioArtistIn.placeholder = 'Artysta...';
    this.radioStudioArtistIn.maxLength = 40;
    this.radioStudioArtistIn.style.cssText = inputStyle;
    this.radioStudioArtistIn.addEventListener('input', () => {
      this.radioStudioDraft.artist = this.radioStudioArtistIn.value;
    });
    metaGrid.append(this.radioStudioStationSel, this.radioStudioTitleIn, this.radioStudioArtistIn);
    wrap.appendChild(metaGrid);

    // Preset chips (Synthwave + Hip-Hop + Trap)
    const presetRow = document.createElement('div');
    presetRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;';
    for (const p of CUSTOM_MOOD_PRESETS) {
      const b = document.createElement('button');
      b.textContent = p.label;
      b.style.cssText = `font-size:8px;font-weight:800;letter-spacing:0.05em;padding:3px 6px;border-radius:5px;border:1px solid ${p.color}55;background:rgba(255,255,255,0.04);color:#cbd5e1;cursor:pointer;`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const pats = generateCustomPatterns(p.id, false);
        this.radioStudioDraft.mood = p.id;
        this.radioStudioDraft.bpm = p.bpm;
        this.radioStudioDraft.rootMidi = p.rootMidi;
        this.radioStudioDraft.leadWave = p.leadWave;
        this.radioStudioDraft.swing = p.swing;
        this.radioStudioDraft.subGlide = p.subGlide;
        this.radioStudioDraft.arpEnabled = p.arpEnabled;
        this.radioStudioDraft.kickPattern = pats.kickPattern;
        this.radioStudioDraft.snarePattern = pats.snarePattern;
        this.radioStudioDraft.hatPattern = pats.hatPattern;
        this.radioStudioDraft.bassPattern = pats.bassPattern;
        this.radioStudioDraft.melody = pats.melody;
        this.radioStudioDraft.arpPattern = pats.arpPattern;
        this.radioStudioDraft.progression = pats.progression;
        this.syncRadioStudioUi();
      });
      this.radioStudioPresetBtns.set(p.id, b);
      presetRow.appendChild(b);
    }
    wrap.appendChild(presetRow);

    // Key / Wave / BPM / Swing / Toggles
    const synthRow = document.createElement('div');
    synthRow.style.cssText = 'display:grid;grid-template-columns:0.55fr 0.78fr 1fr 0.9fr;gap:5px;align-items:center;';
    this.radioStudioKeySel = document.createElement('select');
    this.radioStudioKeySel.style.cssText = inputStyle;
    for (const k of KEY_OPTIONS) {
      const opt = document.createElement('option');
      opt.value = String(k.midi);
      opt.textContent = `${k.label}m`;
      this.radioStudioKeySel.appendChild(opt);
    }
    this.radioStudioKeySel.addEventListener('change', () => {
      this.radioStudioDraft.rootMidi = Number(this.radioStudioKeySel.value);
    });
    this.radioStudioWaveSel = document.createElement('select');
    this.radioStudioWaveSel.style.cssText = inputStyle;
    for (const w of ['sawtooth', 'square', 'triangle', 'sine'] as OscillatorType[]) {
      const opt = document.createElement('option');
      opt.value = w;
      opt.textContent = w.toUpperCase();
      this.radioStudioWaveSel.appendChild(opt);
    }
    this.radioStudioWaveSel.addEventListener('change', () => {
      this.radioStudioDraft.leadWave = this.radioStudioWaveSel.value as OscillatorType;
    });

    const bpmCell = document.createElement('div');
    bpmCell.style.cssText = 'display:flex;flex-direction:column;gap:1px;';
    const bpmLbl = document.createElement('div');
    bpmLbl.style.cssText = 'display:flex;justify-content:space-between;font-size:8px;font-weight:800;color:#94a3b8;';
    bpmLbl.textContent = 'BPM ';
    this.radioStudioBpmVal = document.createElement('span');
    this.radioStudioBpmVal.style.color = '#f9a8d4';
    bpmLbl.appendChild(this.radioStudioBpmVal);
    this.radioStudioBpmSlider = document.createElement('input');
    this.radioStudioBpmSlider.type = 'range';
    this.radioStudioBpmSlider.min = '72';
    this.radioStudioBpmSlider.max = '168';
    this.radioStudioBpmSlider.style.cssText = 'width:100%;accent-color:#ff5ec4;cursor:pointer;height:12px;';
    this.radioStudioBpmSlider.addEventListener('input', () => {
      this.radioStudioDraft.bpm = Number(this.radioStudioBpmSlider.value);
      this.radioStudioBpmVal.textContent = String(this.radioStudioDraft.bpm);
    });
    bpmCell.append(bpmLbl, this.radioStudioBpmSlider);

    const swCell = document.createElement('div');
    swCell.style.cssText = 'display:flex;flex-direction:column;gap:1px;';
    const swLbl = document.createElement('div');
    swLbl.style.cssText = 'display:flex;justify-content:space-between;font-size:8px;font-weight:800;color:#94a3b8;';
    swLbl.textContent = 'SWING ';
    this.radioStudioSwingVal = document.createElement('span');
    this.radioStudioSwingVal.style.color = '#fde047';
    swLbl.appendChild(this.radioStudioSwingVal);
    this.radioStudioSwingSlider = document.createElement('input');
    this.radioStudioSwingSlider.type = 'range';
    this.radioStudioSwingSlider.min = '0';
    this.radioStudioSwingSlider.max = '32';
    this.radioStudioSwingSlider.style.cssText = 'width:100%;accent-color:#ffb830;cursor:pointer;height:12px;';
    this.radioStudioSwingSlider.addEventListener('input', () => {
      this.radioStudioDraft.swing = Number(this.radioStudioSwingSlider.value) / 100;
      this.radioStudioSwingVal.textContent = `${this.radioStudioSwingSlider.value}%`;
    });
    swCell.append(swLbl, this.radioStudioSwingSlider);
    synthRow.append(this.radioStudioKeySel, this.radioStudioWaveSel, bpmCell, swCell);
    wrap.appendChild(synthRow);

    // Toggles + Randomize groove
    const toggleRow = document.createElement('div');
    toggleRow.style.cssText = 'display:flex;align-items:center;gap:5px;flex-wrap:wrap;';
    const makeTog = (label: string, onClick: () => void) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'font-size:8px;font-weight:900;letter-spacing:0.06em;padding:3px 7px;border-radius:5px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.05);color:#cbd5e1;cursor:pointer;';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      return b;
    };
    this.radioStudioGlideBtn = makeTog('808 GLIDE', () => {
      this.radioStudioDraft.subGlide = !this.radioStudioDraft.subGlide;
      this.syncRadioStudioUi();
    });
    this.radioStudioArpBtn = makeTog('SYNTH ARP', () => {
      this.radioStudioDraft.arpEnabled = !this.radioStudioDraft.arpEnabled;
      this.syncRadioStudioUi();
    });
    const randBtn = makeTog('🎲 LOSUJ RYTM', () => {
      const pats = generateCustomPatterns(this.radioStudioDraft.mood, true);
      this.radioStudioDraft.kickPattern = pats.kickPattern;
      this.radioStudioDraft.snarePattern = pats.snarePattern;
      this.radioStudioDraft.hatPattern = pats.hatPattern;
      this.radioStudioDraft.bassPattern = pats.bassPattern;
      this.radioStudioDraft.melody = pats.melody;
      this.radioStudioDraft.arpPattern = pats.arpPattern;
      this.radioStudioDraft.progression = pats.progression;
      this.renderStudioPads();
    });
    randBtn.style.borderColor = 'rgba(250,204,21,0.45)';
    randBtn.style.color = '#fde047';
    toggleRow.append(this.radioStudioGlideBtn, this.radioStudioArpBtn, randBtn);
    wrap.appendChild(toggleRow);

    // 16-Step Kick / Snare / Hi-Hat Pad Grid
    this.radioStudioPadGrid = document.createElement('div');
    this.radioStudioPadGrid.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
    wrap.appendChild(this.radioStudioPadGrid);

    // Save / Import Local Audio row
    const actionRow = document.createElement('div');
    actionRow.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding-top:4px;border-top:1px solid rgba(255,255,255,0.08);';
    this.radioStudioSaveBtn = document.createElement('button');
    this.radioStudioSaveBtn.textContent = '＋ ZAPISZ I GRAJ';
    this.radioStudioSaveBtn.style.cssText = 'font-size:9px;font-weight:900;letter-spacing:0.08em;padding:5px 10px;border-radius:6px;border:1px solid rgba(255,94,196,0.75);background:rgba(255,94,196,0.26);color:#fff;cursor:pointer;';
    this.radioStudioSaveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = this.radioStudioDraft;
      const preset = CUSTOM_MOOD_PRESETS.find((p) => p.id === d.mood) ?? CUSTOM_MOOD_PRESETS[0];
      const payload: Partial<CustomTrackConfig> & { stationId: string; title: string } = {
        stationId: d.stationId,
        title: d.title.trim() || `${preset.label} Miks`,
        artist: d.artist.trim() || 'Własny Miks',
        style: preset.style,
        mood: d.mood,
        bpm: d.bpm,
        rootMidi: d.rootMidi,
        leadWave: d.leadWave,
        swing: d.swing,
        subGlide: d.subGlide,
        arpEnabled: d.arpEnabled,
        kickPattern: d.kickPattern.slice(),
        snarePattern: d.snarePattern.slice(),
        hatPattern: d.hatPattern.slice(),
        bassPattern: d.bassPattern.slice(),
        melody: d.melody.slice(),
        arpPattern: d.arpPattern?.slice(),
        progression: d.progression.slice(),
      };
      if (this.radioEditingTrackId) {
        this.radioUpdateCustomCb?.(this.radioEditingTrackId, payload);
        this.radioEditingTrackId = null;
      } else {
        this.radioAddCustomCb?.(payload);
      }
      const stIdx = RADIO_STATIONS.findIndex((s) => s.id === d.stationId);
      if (stIdx >= 0) this.radioWheelHovered = stIdx;
      this.radioTrackRenderedKey = '';
      this.toggleRadioStudio(false);
      this.refreshRadioWheel(this.radioWheelHovered);
    });

    this.radioStudioCancelEditBtn = document.createElement('button');
    this.radioStudioCancelEditBtn.textContent = 'ANULUJ';
    this.radioStudioCancelEditBtn.style.cssText = 'display:none;font-size:8.5px;font-weight:800;padding:5px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.06);color:#cbd5e1;cursor:pointer;';
    this.radioStudioCancelEditBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.radioEditingTrackId = null;
      this.syncRadioStudioUi();
    });

    this.radioAudioFileIn = document.createElement('input');
    this.radioAudioFileIn.type = 'file';
    this.radioAudioFileIn.accept = 'audio/*';
    this.radioAudioFileIn.style.display = 'none';
    this.radioAudioFileIn.addEventListener('change', () => {
      const file = this.radioAudioFileIn.files?.[0];
      if (!file) return;
      this.radioImportAudioCb?.(
        file,
        this.radioStudioDraft.stationId,
        this.radioStudioDraft.title.trim() || undefined,
        this.radioStudioDraft.artist.trim() || undefined,
      );
      this.radioAudioFileIn.value = '';
      const stIdx = RADIO_STATIONS.findIndex((s) => s.id === this.radioStudioDraft.stationId);
      if (stIdx >= 0) this.radioWheelHovered = stIdx;
      this.radioTrackRenderedKey = '';
      this.toggleRadioStudio(false);
      this.refreshRadioWheel(this.radioWheelHovered);
    });

    const importBtn = document.createElement('button');
    importBtn.textContent = '📁 IMPORT MP3/WAV';
    importBtn.title = 'Dodaj lokalny plik audio do playlisty wybranej stacji radiowej';
    importBtn.style.cssText = 'font-size:8.5px;font-weight:900;letter-spacing:0.06em;padding:5px 9px;border-radius:6px;border:1px solid rgba(56,189,248,0.6);background:rgba(56,189,248,0.16);color:#bae6fd;cursor:pointer;margin-left:auto;';
    importBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.radioAudioFileIn.click();
    });

    actionRow.append(this.radioStudioSaveBtn, this.radioStudioCancelEditBtn, importBtn, this.radioAudioFileIn);
    wrap.appendChild(actionRow);

    this.syncRadioStudioUi();
    return wrap;
  }

  private syncRadioStudioUi() {
    const d = this.radioStudioDraft;
    this.radioStudioStationSel.value = d.stationId;
    this.radioStudioTitleIn.value = d.title;
    this.radioStudioArtistIn.value = d.artist;
    this.radioStudioKeySel.value = String(d.rootMidi);
    this.radioStudioWaveSel.value = d.leadWave;
    this.radioStudioBpmSlider.value = String(d.bpm);
    this.radioStudioBpmVal.textContent = String(d.bpm);
    const swPct = Math.round(d.swing * 100);
    this.radioStudioSwingSlider.value = String(swPct);
    this.radioStudioSwingVal.textContent = `${swPct}%`;

    this.radioStudioGlideBtn.style.background = d.subGlide ? 'rgba(168,85,247,0.34)' : 'rgba(255,255,255,0.05)';
    this.radioStudioGlideBtn.style.borderColor = d.subGlide ? '#c084fc' : 'rgba(255,255,255,0.2)';
    this.radioStudioGlideBtn.style.color = d.subGlide ? '#f3e8ff' : '#94a3b8';

    this.radioStudioArpBtn.style.background = d.arpEnabled ? 'rgba(255,94,196,0.32)' : 'rgba(255,255,255,0.05)';
    this.radioStudioArpBtn.style.borderColor = d.arpEnabled ? '#ff5ec4' : 'rgba(255,255,255,0.2)';
    this.radioStudioArpBtn.style.color = d.arpEnabled ? '#fdf2f8' : '#94a3b8';

    for (const p of CUSTOM_MOOD_PRESETS) {
      const btn = this.radioStudioPresetBtns.get(p.id);
      if (!btn) continue;
      const active = p.id === d.mood;
      btn.style.background = active ? `${p.color}38` : 'rgba(255,255,255,0.04)';
      btn.style.borderColor = active ? p.color : `${p.color}55`;
      btn.style.color = active ? '#fff' : '#cbd5e1';
    }

    this.radioStudioSaveBtn.textContent = this.radioEditingTrackId ? '✓ AKTUALIZUJ MIKS' : '＋ ZAPISZ I GRAJ';
    this.radioStudioCancelEditBtn.style.display = this.radioEditingTrackId ? 'inline-block' : 'none';
    this.renderStudioPads();
  }

  private renderStudioPads() {
    this.radioStudioPadGrid.innerHTML = '';
    const d = this.radioStudioDraft;
    const rows: Array<{ label: string; arr: number[]; color: string; isHat?: boolean }> = [
      { label: 'STOPA', arr: d.kickPattern, color: '#ff5ec4' },
      { label: 'WERBEL', arr: d.snarePattern, color: '#ffb830' },
      { label: 'HI-HAT', arr: d.hatPattern, color: '#38bdf8', isHat: true },
    ];
    for (const row of rows) {
      const line = document.createElement('div');
      line.style.cssText = 'display:grid;grid-template-columns:42px repeat(16, 1fr);gap:2px;align-items:center;';
      const lbl = document.createElement('span');
      lbl.textContent = row.label;
      lbl.style.cssText = `font-size:7.5px;font-weight:900;letter-spacing:0.06em;color:${row.color};`;
      line.appendChild(lbl);
      for (let i = 0; i < 16; i++) {
        const val = row.arr[i] ?? 0;
        const pad = document.createElement('button');
        pad.title = `${row.label} krok ${i + 1}${row.isHat ? ' (klik zmienia: brak / uderzenie / rola)' : ''}`;
        const isBeat = i % 4 === 0;
        const activeColor = val > 1.15 ? '#f43f5e' : row.color;
        pad.style.cssText = `height:14px;border-radius:3px;border:1px solid ${val > 0 ? activeColor : isBeat ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)'};background:${val > 0 ? `${activeColor}${val > 1.15 ? 'ee' : val >= 0.75 ? 'cc' : '77'}` : isBeat ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)'};cursor:pointer;padding:0;`;
        pad.addEventListener('click', (e) => {
          e.stopPropagation();
          if (row.isHat) {
            row.arr[i] = val === 0 ? 0.75 : val < 1.15 ? 1.5 : 0;
          } else {
            row.arr[i] = val > 0 ? 0 : 1.0;
          }
          this.renderStudioPads();
        });
        line.appendChild(pad);
      }
      this.radioStudioPadGrid.appendChild(line);
    }
  }

  public isWeaponWheelOpen(): boolean {
    return this.wheelOpen;
  }

  public getHoveredWeapon(): WeaponId {
    return this.wheelHovered;
  }

  private setWheelHover(wid: WeaponId) {
    if (this.wheelHovered === wid) return;
    this.wheelHovered = wid;
    this.wheelHoverCb?.(wid);
    this.refreshWheelVisuals();
  }

  private getWeaponAccent(wid: WeaponId): { cat: string; color: string } {
    if (wid === 'rpg') return { cat: 'WYRZUTNIA RAKIET • RAŻENIE 13,5M', color: '#ff4d5a' };
    if (wid === 'grenade') return { cat: 'WYBUCHOWE • RAŻENIE 11,5M', color: '#ff6b35' };
    if (wid === 'unarmed' || wid === 'bat' || wid === 'katana') {
      return { cat: 'BROŃ BIAŁA', color: wid === 'unarmed' ? '#5ee68a' : '#3ec6ff' };
    }
    if (wid === 'pistol') return { cat: 'PISTOLET', color: '#ffca3a' };
    if (wid === 'smg') return { cat: 'PM • AUTOMAT', color: '#ffca3a' };
    if (wid === 'shotgun') return { cat: 'STRZELBA', color: '#ff9f43' };
    return { cat: 'KARABIN • AUTOMAT', color: '#ff9f43' };
  }

  private refreshWheelVisuals() {
    const active = this.lastSnapshot?.weapon ?? 'pistol';
    const inCar = !!this.lastSnapshot?.inCar;
    const isReloading = !!this.lastSnapshot?.reloading;
    if (this.wheelModeBadge) {
      this.wheelModeBadge.textContent = inCar
        ? 'STRZELANIE Z AUTA • PISTOLET • PM • GRANAT'
        : 'ARSENAŁ PIESZY • PISTOLET • PM • RPG-7 • KIJ';
      this.wheelModeBadge.style.color = inCar ? '#5eead4' : '#ffca3a';
      this.wheelModeBadge.style.borderColor = inCar ? 'rgba(94, 234, 212, 0.55)' : 'rgba(255, 202, 58, 0.55)';
    }
    const ts = Math.max(0.1, Math.min(1, this.lastSnapshot?.timeScale ?? 0.18));
    if (this.wheelSlowMoText) {
      this.wheelSlowMoText.textContent = `SPOWOLNIENIE ${ts.toFixed(2)}×`;
    }
    if (this.wheelSlowMoFill) {
      this.wheelSlowMoFill.style.width = `${Math.round(ts * 100)}%`;
    }
    this.wheel3d?.setState(this.wheelHovered, active, inCar);
    for (const q of this.wheelQuickCatBtns) {
      const isMatch = q.wid === this.wheelHovered;
      const qAllowed = !inCar || !!WEAPON_PRESETS[q.wid].driveBy;
      q.btn.style.borderColor = !qAllowed ? 'rgba(148,163,184,0.2)' : isMatch ? q.accent : 'rgba(255,255,255,0.16)';
      q.btn.style.background = isMatch && qAllowed ? `${q.accent}28` : 'rgba(255,255,255,0.06)';
      q.btn.style.color = !qAllowed ? '#64748b' : isMatch ? q.accent : '#cbd5e1';
      q.btn.style.opacity = qAllowed ? '1' : '0.45';
    }
    if (this.wheelQuickSwapBtn) {
      const prev = this.lastSnapshot?.previousWeapon && this.lastSnapshot.previousWeapon !== active
        ? this.lastSnapshot.previousWeapon
        : (active === 'smg' ? 'pistol' : 'smg');
      this.wheelQuickSwapBtn.textContent = `⇄ ${WEAPON_PRESETS[prev].shortName} [\`]`;
    }
    ALL_WEAPONS.forEach((wid) => {
      const card = this.wheelCards[wid];
      const keyBadge = this.wheelKeyBadges[wid];
      const dbBadge = this.wheelDriveByBadges[wid];
      const acc = this.getWeaponAccent(wid);
      const isHov = wid === this.wheelHovered;
      const isAct = wid === active;
      const allowed = !inCar || !!WEAPON_PRESETS[wid].driveBy;
      if (keyBadge) {
        keyBadge.style.borderColor = !allowed ? 'rgba(148,163,184,0.28)' : isHov ? acc.color : `${acc.color}88`;
        keyBadge.style.background = isHov && allowed ? acc.color : 'rgba(8, 12, 20, 0.92)';
        keyBadge.style.color = isHov && allowed ? '#090d16' : acc.color;
        keyBadge.style.transform = isHov && allowed ? 'translate(-50%, -50%) scale(1.18)' : 'translate(-50%, -50%) scale(1)';
        keyBadge.style.opacity = allowed ? '1' : '0.4';
      }
      if (card) {
        card.style.color = !allowed ? '#64748b' : isHov ? '#ffffff' : isAct ? '#d8f1ff' : '#cbd5e1';
        card.style.borderColor = !allowed ? 'rgba(148,163,184,0.18)' : isHov ? acc.color : isAct ? '#3ec6ff' : 'rgba(255,255,255,0.14)';
        card.style.background = !allowed ? 'rgba(8, 12, 20, 0.52)' : isHov ? 'rgba(12, 18, 32, 0.94)' : 'rgba(8, 12, 22, 0.78)';
        card.style.transform = isHov && allowed ? 'translate(-50%, -50%) scale(1.12)' : 'translate(-50%, -50%) scale(1)';
        card.style.opacity = allowed ? '1' : '0.45';
      }
      if (dbBadge) {
        const isDb = !!WEAPON_PRESETS[wid].driveBy;
        if (isDb) {
          dbBadge.style.display = 'block';
          dbBadge.textContent = 'Z AUTA';
          dbBadge.style.color = '#5eead4';
          dbBadge.style.borderColor = 'rgba(52, 211, 153, 0.72)';
        } else if (inCar) {
          dbBadge.style.display = 'block';
          dbBadge.textContent = 'PIESZO';
          dbBadge.style.color = '#94a3b8';
          dbBadge.style.borderColor = 'rgba(148, 163, 184, 0.35)';
        } else {
          dbBadge.style.display = 'none';
        }
      }
    });
    const cfg = WEAPON_PRESETS[this.wheelHovered];
    const hovAcc = this.getWeaponAccent(this.wheelHovered);
    const hovAllowed = !inCar || !!cfg.driveBy;
    const ammoVal = this.lastSnapshot?.weaponAmmos?.[this.wheelHovered] ?? cfg.magSize;
    const maxAmmoVal = this.lastSnapshot?.weaponMaxAmmos?.[this.wheelHovered] ?? cfg.magSize;
    this.wheelHub.style.borderColor = hovAllowed ? hovAcc.color : '#64748b';
    this.wheelHub.style.boxShadow = `0 0 26px ${hovAllowed ? hovAcc.color : '#475569'}44, inset 0 0 18px rgba(0, 0, 0, 0.55)`;
    this.wheelHubCat.textContent = inCar
      ? (cfg.driveBy ? 'Z AUTA OK' : 'TYLKO PIESZO')
      : hovAcc.cat;
    this.wheelHubCat.style.color = inCar
      ? (cfg.driveBy ? '#5eead4' : '#f87171')
      : hovAcc.color;
    this.wheelHubName.textContent = cfg.name;
    this.wheelHubName.style.color = hovAllowed ? '#ffffff' : '#94a3b8';
    if (this.wheelReloadBtn) {
      const canReload = cfg.kind !== 'melee' && hovAllowed && ammoVal < maxAmmoVal;
      this.wheelReloadBtn.style.display = cfg.kind === 'melee' ? 'none' : 'inline-block';
      this.wheelReloadBtn.style.opacity = canReload ? '1' : '0.45';
    }
    if (cfg.kind === 'melee') {
      this.wheelHubAmmo.textContent = 'BROŃ BIAŁA • ∞';
      this.wheelHubAmmo.style.color = '#7dd3fc';
    } else if (isReloading && this.wheelHovered === active) {
      this.wheelHubAmmo.textContent = 'PRZEŁADOWANIE...';
      this.wheelHubAmmo.style.color = '#ff9f43';
    } else {
      const unitTxt = cfg.id === 'grenade' ? ' GRANATÓW' : cfg.id === 'rpg' ? ' RAKIET' : '';
      this.wheelHubAmmo.textContent = `AMUNICJA: ${ammoVal} / ${maxAmmoVal}${unitTxt}`;
      this.wheelHubAmmo.style.color = ammoVal <= 0 ? '#ff5c5c' : ammoVal / Math.max(1, maxAmmoVal) <= 0.25 ? '#ff9f43' : '#ffca3a';
    }
    const totalDmg = cfg.damage * (cfg.pellets ?? 1);
    this.wheelStatDmg.style.width = `${Math.min(100, (totalDmg / 140) * 100)}%`;
    this.wheelStatRate.style.width = `${Math.min(100, (cfg.fireRate / 15.5) * 100)}%`;
    this.wheelStatRng.style.width = `${Math.min(100, (cfg.range / 120) * 100)}%`;
    if (this.wheelStatDmgVal) this.wheelStatDmgVal.textContent = `${Math.round(totalDmg)}`;
    if (this.wheelStatRateVal) this.wheelStatRateVal.textContent = `${cfg.fireRate.toFixed(1)}`;
    if (this.wheelStatRngVal) this.wheelStatRngVal.textContent = `${Math.round(cfg.range)}m`;
  }

  public toggleMapExpanded() {
    this.mapExpanded = !this.mapExpanded;
    this.lastMapBezelMode = '';
    this.lastMapRadarText = '';
    this.lastMinimapDrawMs = 0;
    this.mapHoverWorld = null;
    this.mapHoverTipEl.style.display = 'none';
    if (this.mapExpanded) {
      this.mapWrap.style.width = '340px';
      this.mapWrap.style.height = '340px';
      this.mapWrap.style.borderRadius = '16px';
      this.mapOrientBtn.style.opacity = '0.45';
    } else {
      this.mapWrap.style.width = '204px';
      this.mapWrap.style.height = '204px';
      this.mapWrap.style.borderRadius = '50%';
      this.mapOrientBtn.style.opacity = '1';
    }
  }

  private drawGpsRoute(
    ctx: CanvasRenderingContext2D,
    playerX: number,
    playerZ: number,
    targetX: number,
    targetZ: number,
    scale: number,
    color: string,
    dashOffset: number,
  ): number {
    const route = computeGpsRoute(playerX, playerZ, targetX, targetZ);
    if (route.points.length < 2) return route.distanceMeters;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const trace = () => {
      ctx.beginPath();
      for (let i = 0; i < route.points.length; i++) {
        const px = (route.points[i].x - playerX) * scale;
        const pz = (route.points[i].z - playerZ) * scale;
        if (i === 0) ctx.moveTo(px, pz);
        else ctx.lineTo(px, pz);
      }
    };

    // Outer dark casing for high legibility over streets and buildings
    trace();
    ctx.strokeStyle = 'rgba(8, 12, 18, 0.92)';
    ctx.lineWidth = 9.5;
    ctx.stroke();

    // Saturated glowing road path core
    trace();
    ctx.strokeStyle = color;
    ctx.lineWidth = 5.2;
    ctx.stroke();

    // Subtle animated directional ticks moving toward destination
    trace();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 11]);
    ctx.lineDashOffset = -dashOffset;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    return route.distanceMeters;
  }

  private renderContractsDrawer(s: HudSnapshot) {
    const kindColor = (k: HudSnapshot['missionKind']) =>
      k === 'story' ? '#ff9f1c' :
      k === 'heist' ? '#ff42cb' :
      k === 'assassination' ? '#ff3864' :
      k === 'delivery' ? '#10b981' :
      k === 'getaway' ? '#a855f7' :
      k === 'taxi' ? '#ffca3a' :
      k === 'ambulance' ? '#ff4d5a' : '#26e6ff';
    const kindTag = (k: HudSnapshot['missionKind']) =>
      k === 'story' ? 'FABUŁA' :
      k === 'heist' ? 'NAPAD' :
      k === 'assassination' ? 'ZLECENIE' :
      k === 'delivery' ? 'DOSTAWA' :
      k === 'getaway' ? 'UCIECZKA' :
      k === 'taxi' ? 'TAXI' :
      k === 'ambulance' ? 'KARETKA' : 'WYŚCIG';

    const storyDone = s.storyCompletedCount ?? 0;
    const storyTotal = s.storyTotalCount ?? 4;
    if (this.contractFilter === 'all' || this.contractFilter === 'story') {
      this.contractProgressEl.style.display = 'block';
      this.contractProgressEl.textContent = `KAMPANIA FABULARNA: ${storyDone}/${storyTotal} ROZDZIAŁÓW UKOŃCZONO`;
    } else {
      this.contractProgressEl.style.display = 'none';
    }

    const filtered = s.missionContracts.filter((c) => {
      if (this.contractFilter === 'all') return true;
      if (this.contractFilter === 'side') return c.kind === 'taxi' || c.kind === 'ambulance';
      if (this.contractFilter === 'ai') return !!c.isGenerated;
      return c.kind === this.contractFilter;
    });

    const escCard = (val: string) =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    this.contractListEl.innerHTML =
      filtered.length === 0
        ? `<div style="padding:12px;text-align:center;font-size:10px;color:#94a3b8;background:rgba(20,26,38,0.85);border-radius:7px;">Brak misji w tej kategorii. Użyj generatora AI powyżej!</div>`
        : filtered
            .map((c) => {
              const isAct = s.missionActiveId === c.id;
              const col = kindColor(c.kind);
              const tag = kindTag(c.kind);
              const doneBadge =
                c.kind === 'story' && c.completed
                  ? `<span style="font-size:9px;font-weight:800;color:#5ee68a;background:rgba(94,230,138,0.14);border:1px solid rgba(94,230,138,0.35);padding:1px 5px;border-radius:4px;">UKOŃCZONO ✓</span>`
                  : c.isGenerated
                    ? `<span style="font-size:8.5px;font-weight:900;color:#e9d5ff;background:rgba(168,85,247,0.22);border:1px solid rgba(192,132,252,0.45);padding:1px 5px;border-radius:4px;">⚡ KONTRAKT AI${c.stageCount ? ` • ${c.stageCount} PKT` : ''}</span>`
                    : c.kind === 'story' && c.stageCount
                      ? `<span style="font-size:9px;font-weight:800;color:#ffcf70;">${c.stageCount} ETAPÓW</span>`
                      : '';
              const recHtml =
                c.kind === 'race' && typeof c.bestTimeSec === 'number'
                  ? `<div style="font-size:9px;font-weight:800;color:#26e6ff;margin-top:2px;">REKORD: ${c.bestTimeSec.toFixed(1)}s</div>`
                  : '';
              const dispatchMeta =
                c.streetAddress || c.targetName || c.dispatchCallsign || c.rewardSummary?.codename
                  ? `<div style="font-size:8.5px;font-weight:800;color:#67e8f9;margin-top:2px;">${[
                      c.streetAddress ? `📍 ${escCard(c.streetAddress)}` : '',
                      c.targetName ? `CEL: ${escCard(c.targetName)}` : '',
                      c.dispatchCallsign ? `📡 ${escCard(c.dispatchCallsign)}` : '',
                      c.rewardSummary?.codename ? `🏆 ${escCard(c.rewardSummary.codename)}` : '',
                    ]
                      .filter(Boolean)
                      .join('  •  ')}</div>`
                  : '';
              const weaponDropHtml =
                c.rewardWeaponDrop && c.rewardWeaponDrop !== 'none'
                  ? `<span style="font-size:8px;font-weight:900;color:#fde047;background:rgba(250,204,21,0.14);border:1px solid rgba(250,204,21,0.35);padding:1px 5px;border-radius:4px;">🎁 ${WEAPON_PRESETS[c.rewardWeaponDrop]?.shortName ?? c.rewardWeaponDrop.toUpperCase()}</span>`
                  : '';
              const bonusHtml =
                c.bonusLoot || weaponDropHtml
                  ? `<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:8.5px;font-weight:800;color:#fbbf24;margin-top:3px;">${c.bonusLoot ? `<span>★ ŁUP: ${escCard(c.bonusLoot)}</span>` : ''}${weaponDropHtml}</div>`
                  : '';
              const roleTxt = c.npcRole ? ` (${escCard(c.npcRole)})` : '';
              return `<div style="background:rgba(24,30,44,0.92);border:1px solid ${isAct ? col : c.isGenerated ? 'rgba(168,85,247,0.42)' : c.kind === 'story' ? 'rgba(255,159,28,0.32)' : 'rgba(255,255,255,0.14)'};border-radius:7px;padding:7px 8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <span style="font-size:10px;font-weight:800;color:${col};letter-spacing:0.05em;">${tag} • ${escCard(c.npcName)}${roleTxt}</span>
                  <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
                    <span style="font-size:11px;font-weight:800;color:#5ee68a;font-variant-numeric:tabular-nums;">+$${c.reward.toLocaleString('pl-PL')}</span>
                    ${c.isGenerated ? `<button type="button" data-del-cid="${escCard(c.id)}" title="Usuń kontrakt" style="padding:1px 5px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#fca5a5;font-size:9px;font-weight:900;cursor:pointer;">✕</button>` : ''}
                  </div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:2px;">
                  <span style="font-size:11px;font-weight:800;color:#fff;">${escCard(c.title)}</span>
                  ${doneBadge}
                </div>
                <div style="font-size:10px;color:#a7b4c8;margin-top:2px;line-height:1.25;">${escCard(c.description)}</div>
                ${dispatchMeta}
                ${recHtml}
                ${bonusHtml}
                <button data-cid="${escCard(c.id)}" style="margin-top:6px;width:100%;padding:5px 8px;border-radius:5px;border:none;background:${isAct ? '#3b4658' : col};color:${isAct ? '#dce4f0' : '#0b111a'};font-size:10px;font-weight:800;cursor:pointer;letter-spacing:0.06em;">
                  ${isAct ? 'AKTYWNA MISJA' : c.kind === 'story' ? (c.completed ? 'POWTÓRZ ROZDZIAŁ' : 'ROZPOCZNIJ MISJĘ') : 'PRZYJMIJ KONTRAKT'}
                </button>
              </div>`;
            })
            .join('');
  }

  private drawMissionIcon(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    kind: 'story' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway' | 'taxi' | 'ambulance',
    active: boolean,
    rotUndo: number,
    sizeScale = 1,
  ) {
    const col =
      kind === 'story' ? '#ff9f1c' :
      kind === 'heist' ? '#ff42cb' :
      kind === 'assassination' ? '#ff3864' :
      kind === 'delivery' ? '#10b981' :
      kind === 'getaway' ? '#a855f7' :
      kind === 'taxi' ? '#ffca3a' :
      kind === 'ambulance' ? '#ff4d5a' : '#26e6ff';
    const glyph =
      kind === 'story' ? '★' :
      kind === 'heist' ? 'H' :
      kind === 'assassination' ? '✕' :
      kind === 'delivery' ? 'D' :
      kind === 'getaway' ? 'G' :
      kind === 'taxi' ? 'T' :
      kind === 'ambulance' ? '+' : 'R';

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotUndo);
    ctx.scale(sizeScale, sizeScale);

    if (active) {
      const pulse = 1 + 0.18 * Math.sin(performance.now() * 0.0065);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(0, 0, 12.5 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = col;
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (kind === 'race' || kind === 'story' || kind === 'assassination') {
      const r = kind === 'story' ? 11.2 : 10.5;
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
    } else if (kind === 'taxi' || kind === 'delivery') {
      ctx.roundRect(-8.8, -8.8, 17.6, 17.6, 4);
    } else {
      ctx.arc(0, 0, 9.6, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = kind === 'taxi' || kind === 'race' || kind === 'story' || kind === 'delivery' ? '#0d131a' : '#ffffff';
    ctx.font = kind === 'ambulance' ? '900 15px Arial, sans-serif' : '900 11.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, 0, kind === 'ambulance' ? 0.5 : 0.6);
    ctx.restore();
  }

  private drawMinimap(s: HudSnapshot) {
    const nowMs = performance.now();
    // Cap Canvas2D radar redraws to ~15 Hz compact / ~20 Hz expanded (eliminates Canvas2D main-thread stutter)
    const minIntervalMs = this.mapExpanded || this.mapHoverWorld ? 50 : 66;
    if (this.mapSmoothedInit && nowMs - this.lastMinimapDrawMs < minIntervalMs) {
      return;
    }
    this.lastMinimapDrawMs = nowMs;

    const ctx = this.minimapCtx;
    const size = MINIMAP_LOGICAL_SIZE;
    const half = size / 2;
    const radarR = half - 2;
    const speedZoom = this.mapExpanded
      ? 1.0
      : Math.max(0.66, 1.0 - Math.min(1, s.speedKmh / 195) * 0.30);
    const scale = this.mapZoom * (this.mapExpanded ? 0.38 : 1.62 * speedZoom);

    // Smooth shortest-angle heading-up damping (locks North-Up when expanded or toggled)
    if (!this.mapSmoothedInit) {
      this.mapSmoothedYaw = s.playerYaw;
      this.mapSmoothedInit = true;
    } else {
      const yawDiff = ((s.playerYaw - this.mapSmoothedYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.mapSmoothedYaw += yawDiff * 0.32;
    }
    const isNorthLocked = this.mapExpanded || this.mapNorthUp;
    const rotRad = isNorthLocked ? 0 : this.mapSmoothedYaw - Math.PI;
    const rotUndo = -rotRad;
    const dashOffset = (nowMs * 0.028) % 16;

    // Vice City Neon Pink/Cyan Art Deco bezel, switching to LSPD red/blue strobe while wanted (lightweight shadow!)
    const bezelMode = s.wantedLevel > 0 ? (Math.floor(nowMs / 170) % 2 === 0 ? 'w_red' : 'w_blue') : 'calm';
    if (bezelMode !== this.lastMapBezelMode) {
      this.lastMapBezelMode = bezelMode;
      if (bezelMode === 'w_red') {
        this.mapWrap.style.borderColor = '#ff2a4b';
        this.mapWrap.style.boxShadow = '0 0 0 1.5px rgba(255, 42, 75, 0.72), 0 6px 14px rgba(0, 0, 0, 0.58)';
      } else if (bezelMode === 'w_blue') {
        this.mapWrap.style.borderColor = '#26b4ff';
        this.mapWrap.style.boxShadow = '0 0 0 1.5px rgba(38, 180, 255, 0.72), 0 6px 14px rgba(0, 0, 0, 0.58)';
      } else {
        this.mapWrap.style.borderColor = '#ff2ec4';
        this.mapWrap.style.boxShadow = '0 0 0 1.5px rgba(38, 230, 255, 0.72), 0 6px 14px rgba(0, 0, 0, 0.58)';
      }
    }

    // Highlight clear-GPS rim button whenever a manual waypoint is active
    const hasWp = Boolean(s.waypoint);
    if (hasWp !== this.lastMapGpsHasWp) {
      this.lastMapGpsHasWp = hasWp;
      this.mapClearGpsBtn.style.opacity = hasWp ? '1' : '0.35';
      this.mapClearGpsBtn.style.borderColor = hasWp ? 'rgba(255, 46, 196, 0.9)' : 'rgba(255, 46, 196, 0.45)';
      this.mapClearGpsBtn.style.color = hasWp ? '#ff7de0' : '#f8e8ff';
    }

    // Update Vice City neighborhood badge, street intersection & live radar telemetry (throttled + diffed)
    if (nowMs - this.lastMapRadarTickMs >= 200) {
      this.lastMapRadarTickMs = nowMs;
      const loc = getLocationInfo(s.playerX, s.playerZ);
      if (loc.districtName !== this.lastDistrictName) {
        const hadPrev = this.lastDistrictName !== '';
        this.lastDistrictName = loc.districtName;
        this.mapDistrictEl.textContent = loc.districtName;
        if (hadPrev) {
          this.districtBannerTitleEl.textContent = loc.districtName;
          this.districtBannerSubEl.textContent = loc.streetName;
          this.districtBannerEl.style.opacity = '1';
          this.districtBannerEl.style.transform = 'translateY(0)';
          if (this.districtBannerTimer !== null) {
            window.clearTimeout(this.districtBannerTimer);
          }
          this.districtBannerTimer = window.setTimeout(() => {
            this.districtBannerEl.style.opacity = '0';
            this.districtBannerEl.style.transform = 'translateY(8px)';
            this.districtBannerTimer = null;
          }, 2900);
        }
      }
      const streetTxt = `${loc.streetName} × ${loc.crossStreet}`;
      if (streetTxt !== this.lastMapStreetText) {
        this.lastMapStreetText = streetTxt;
        this.mapStreetEl.textContent = streetTxt;
        if (this.mapCaptionEl) {
          this.mapCaptionEl.style.borderLeftColor = loc.streetAccent || '#ff2ec4';
        }
      }

      if (this.mapRadarStatusEl) {
        let movingCivilian = 0;
        let parkedCivilian = 0;
        for (const c of s.carBlips) {
          if (c.isPolice) continue;
          const dx = c.x - s.playerX;
          const dz = c.z - s.playerZ;
          if (dx * dx + dz * dz <= 185 * 185) {
            if (c.isParked) parkedCivilian++;
            else movingCivilian++;
          }
        }
        let nearPolice = 0;
        let closestPoliceSq = Infinity;
        for (const cop of s.policeBlips) {
          const dx = cop.x - s.playerX;
          const dz = cop.z - s.playerZ;
          const dSq = dx * dx + dz * dz;
          if (dSq <= 220 * 220 || s.wantedLevel > 0) nearPolice++;
          if (dSq < closestPoliceSq) closestPoliceSq = dSq;
        }
        const closestPoliceM = Number.isFinite(closestPoliceSq) ? Math.sqrt(closestPoliceSq) : Infinity;
        const copDistTxt = Number.isFinite(closestPoliceM) ? ` ${Math.round(closestPoliceM)}m` : '';
        const modeHint = this.mapExpanded ? 'KLIKNIJ GPS · PPM USUŃ' : `${this.mapNorthUp ? 'PÓŁNOC' : 'KURS'} · M MAPA`;
        const radarTxt =
          s.wantedLevel > 0
            ? `POLICJA ${nearPolice}${copDistTxt} · ${movingCivilian} RUCH · ${modeHint}`
            : nearPolice > 0
              ? `${movingCivilian} RUCH · ${nearPolice} POLICJA${copDistTxt} · ${modeHint}`
              : `${movingCivilian} RUCH · ${parkedCivilian} ZAPARKOWANE · ${modeHint}`;
        if (radarTxt !== this.lastMapRadarText) {
          this.lastMapRadarText = radarTxt;
          this.mapRadarStatusEl.textContent = radarTxt;
        }
        const radarStyle =
          s.wantedLevel > 0
            ? Math.floor(nowMs / 170) % 2 === 0
              ? 'w_red'
              : 'w_blue'
            : nearPolice > 0 && closestPoliceM < 85
              ? 'near'
              : 'calm';
        if (radarStyle !== this.lastMapRadarStyle) {
          this.lastMapRadarStyle = radarStyle;
          if (radarStyle === 'w_red') {
            this.mapRadarStatusEl.style.color = '#ff6b8b';
          } else if (radarStyle === 'w_blue') {
            this.mapRadarStatusEl.style.color = '#5ce1ff';
          } else if (radarStyle === 'near') {
            this.mapRadarStatusEl.style.color = '#6df5ff';
          } else {
            this.mapRadarStatusEl.style.color = '#a99bc9';
          }
        }
      }
    }

    ctx.setTransform(MINIMAP_BACKING_SCALE, 0, 0, MINIMAP_BACKING_SCALE, 0, 0);
    ctx.save();
    ctx.beginPath();
    if (this.mapExpanded) {
      ctx.rect(0, 0, size, size);
    } else {
      ctx.arc(half, half, radarR, 0, Math.PI * 2);
    }
    ctx.clip();

    // Vice City twilight midnight-violet terrain backdrop (cached radial gradient)
    if (!this.cachedMinimapBgGrad) {
      const bgGrad = ctx.createRadialGradient(half, half, 12, half, half, radarR);
      bgGrad.addColorStop(0, '#1e1436');
      bgGrad.addColorStop(0.7, '#140d28');
      bgGrad.addColorStop(1, '#0b0718');
      this.cachedMinimapBgGrad = bgGrad;
    }
    ctx.fillStyle = this.cachedMinimapBgGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.translate(half, half);
    if (!isNorthLocked) {
      ctx.rotate(rotRad);
    }

    // Coastal tropical turquoise ocean (east), glowing aqua surf line, golden Vice Beach sand & 3 piers
    const oceanX = (BEACH_START_X + 12 - s.playerX) * scale;
    ctx.fillStyle = '#09597d';
    ctx.fillRect(oceanX, -3600, 3600, 7200);
    ctx.fillStyle = 'rgba(38, 230, 255, 0.36)';
    ctx.fillRect(oceanX, -3600, Math.max(3.5, 14 * scale), 7200);
    ctx.fillStyle = '#dfb984';
    ctx.fillRect((BEACH_START_X - s.playerX) * scale, -3600, 28 * scale, 7200);
    ctx.fillStyle = '#926d54';
    for (const pierZ of [-364, 0, 364]) {
      ctx.fillRect((BEACH_START_X + 10 - s.playerX) * scale, (pierZ - 7 - s.playerZ) * scale, 148 * scale, 14 * scale);
    }

    // Tropical palm parks across city districts
    const parks: Array<[number, number]> = [
      [26, -26], [-130, -78], [130, 130], [-78, 130],
      [-338, -234], [338, 286], [-286, 338], [-494, 130],
      [-442, -442], [442, 494], [26, 442], [-702, 546],
      [650, 598], [-702, -650], [598, -598], [-182, 702], [234, -650],
    ];
    for (const [px, pz] of parks) {
      const rx = (px - 19 - s.playerX) * scale;
      const rz = (pz - 19 - s.playerZ) * scale;
      const pw = 38 * scale;
      if (rx + pw < -360 || rx > 360 || rz + pw < -360 || rz > 360) continue;
      ctx.fillStyle = '#134d44';
      ctx.fillRect(rx, rz, pw, pw);
      if (pw > 10) {
        ctx.strokeStyle = 'rgba(45, 240, 196, 0.24)';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx + 1.5, rz + 1.5, pw - 3, pw - 3);
      }
    }

    // Gang Territory Capture Zones (colored circles pulsing when contested or under attack!)
    for (const tr of (s.territoryBlips ?? [])) {
      const tx = (tr.x - s.playerX) * scale;
      const tz = (tr.z - s.playerZ) * scale;
      const rad = Math.max(8, tr.radius * scale);
      ctx.save();
      const flashOn = Math.floor(nowMs / 210) % 2 === 0;
      const drawCol = tr.underAttack ? (flashOn ? '#ff2e44' : '#3dff9e') : tr.color;
      ctx.globalAlpha = tr.underAttack
        ? (flashOn ? 0.52 : 0.26)
        : tr.contested
          ? (flashOn ? 0.42 : 0.2)
          : tr.owned
            ? 0.18
            : 0.26;
      ctx.fillStyle = drawCol;
      ctx.beginPath();
      ctx.arc(tx, tz, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = drawCol;
      ctx.lineWidth = tr.contested || tr.underAttack ? 2.4 : 1.4;
      ctx.stroke();
      if (this.mapExpanded) {
        ctx.globalAlpha = 0.96;
        ctx.font = '800 8.5px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(tr.underAttack ? `OBROŃ: ${tr.name}` : tr.name, tx, tz - 5);
        ctx.font = '700 7.2px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = tr.owned ? '#7effbd' : '#ffdf7e';
        ctx.fillText(`${tr.perkIcon} ${tr.perkLabel}`, tx, tz + 6);
      }
      ctx.restore();
    }

    // Elevated interstate highway ring + 4 crosstown skyways (dark casing + concrete deck)
    const drawHighwayPaths = () => {
      ctx.beginPath();
      ctx.moveTo((1570 - s.playerX) * scale, (-1582 - s.playerZ) * scale);
      ctx.lineTo((-1582 - s.playerX) * scale, (-1582 - s.playerZ) * scale);
      ctx.lineTo((-1582 - s.playerX) * scale, (1582 - s.playerZ) * scale);
      ctx.lineTo((1570 - s.playerX) * scale, (1582 - s.playerZ) * scale);
      ctx.moveTo((-624 - s.playerX) * scale, (-1582 - s.playerZ) * scale);
      ctx.lineTo((-624 - s.playerX) * scale, (1582 - s.playerZ) * scale);
      ctx.moveTo((884 - s.playerX) * scale, (-1582 - s.playerZ) * scale);
      ctx.lineTo((884 - s.playerX) * scale, (1582 - s.playerZ) * scale);
      ctx.moveTo((-1582 - s.playerX) * scale, (-624 - s.playerZ) * scale);
      ctx.lineTo((1570 - s.playerX) * scale, (-624 - s.playerZ) * scale);
      ctx.moveTo((-1582 - s.playerX) * scale, (728 - s.playerZ) * scale);
      ctx.lineTo((1570 - s.playerX) * scale, (728 - s.playerZ) * scale);
    };
    ctx.strokeStyle = '#0c1118';
    ctx.lineWidth = Math.max(4.5, 16.5 * scale);
    drawHighwayPaths();
    ctx.stroke();
    ctx.strokeStyle = '#6c7a8e';
    ctx.lineWidth = Math.max(2.5, 13 * scale);
    drawHighwayPaths();
    ctx.stroke();

    // Tiered GTA city street grid (dark curb casing + major boulevard vs secondary avenue fill)
    const lastRoadX = ROAD_CENTERS[ROAD_CENTERS.length - 1];
    const visibleXRoads: number[] = [];
    const visibleZRoads: number[] = [];
    for (const rc of ROAD_CENTERS) {
      const rx = (rc - s.playerX) * scale;
      const rz = (rc - s.playerZ) * scale;
      const isMajor = rc % 104 === 0 || rc === lastRoadX;
      const rw = Math.max(2.8, (isMajor ? 15.2 : 13.4) * scale);
      if (Math.abs(rx) < 380) {
        visibleXRoads.push(rc);
        ctx.fillStyle = '#0e091d';
        ctx.fillRect(rx - rw / 2 - 1.5, -3600, rw + 3.0, 7200);
      }
      if (Math.abs(rz) < 380) {
        visibleZRoads.push(rc);
        ctx.fillStyle = '#0e091d';
        ctx.fillRect(-3600, rz - rw / 2 - 1.5, 7200, rw + 3.0);
      }
    }
    for (const rc of visibleXRoads) {
      const rx = (rc - s.playerX) * scale;
      const isMajor = rc % 104 === 0 || rc === lastRoadX;
      const rw = Math.max(2.2, (isMajor ? 15.2 : 13.4) * scale);
      ctx.fillStyle = rc === lastRoadX ? '#7b5b92' : isMajor ? '#5c4e7c' : '#453b60';
      ctx.fillRect(rx - rw / 2, -3600, rw, 7200);
    }
    for (const rc of visibleZRoads) {
      const rz = (rc - s.playerZ) * scale;
      const isMajor = rc % 104 === 0;
      const rw = Math.max(2.2, (isMajor ? 15.2 : 13.4) * scale);
      ctx.fillStyle = isMajor ? '#5c4e7c' : '#453b60';
      ctx.fillRect(-3600, rz - rw / 2, 7200, rw);
    }

    // Subtle neon sunset centerline dashes, crosswalk bars, and live intersection traffic signal pips when zoomed in
    if (scale > 0.72) {
      ctx.strokeStyle = 'rgba(255, 118, 220, 0.36)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([5, 7]);
      for (const rc of visibleXRoads) {
        const rx = (rc - s.playerX) * scale;
        ctx.beginPath();
        ctx.moveTo(rx, -360);
        ctx.lineTo(rx, 360);
        ctx.stroke();
      }
      for (const rc of visibleZRoads) {
        const rz = (rc - s.playerZ) * scale;
        ctx.beginPath();
        ctx.moveTo(-360, rz);
        ctx.lineTo(360, rz);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Intersection crosswalk ticks + live N-S / E-W traffic light indicators at downtown/midtown junctions
      const sigColorHex = (c: 'green' | 'amber' | 'red') =>
        c === 'green' ? '#22c55e' : c === 'amber' ? '#f59e0b' : '#ef4444';
      const nsCol = s.trafficSignals ? sigColorHex(s.trafficSignals.ns) : null;
      const ewCol = s.trafficSignals ? sigColorHex(s.trafficSignals.ew) : null;
      const stopOff = 8.2 * scale;
      for (const rxWorld of visibleXRoads) {
        const ix = (rxWorld - s.playerX) * scale;
        if (Math.abs(ix) > 220) continue;
        for (const rzWorld of visibleZRoads) {
          const iz = (rzWorld - s.playerZ) * scale;
          if (Math.abs(iz) > 220) continue;
          // Crisp intersection asphalt box so centerline dashes break cleanly inside the junction
          const boxHalf = 6.8 * scale;
          ctx.fillStyle = '#4e5b6e';
          ctx.fillRect(ix - boxHalf, iz - boxHalf, boxHalf * 2, boxHalf * 2);

          // Subtle white crosswalk stop lines
          if (scale > 0.92) {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.26)';
            ctx.fillRect(ix - boxHalf * 0.72, iz - stopOff, boxHalf * 1.44, 1.3);
            ctx.fillRect(ix - boxHalf * 0.72, iz + stopOff - 1.3, boxHalf * 1.44, 1.3);
            ctx.fillRect(ix - stopOff, iz - boxHalf * 0.72, 1.3, boxHalf * 1.44);
            ctx.fillRect(ix + stopOff - 1.3, iz - boxHalf * 0.72, 1.3, boxHalf * 1.44);
          }

          // Live traffic signal pips on signalized city-core intersections
          if (nsCol && ewCol && Math.abs(rxWorld) <= 420 && Math.abs(rzWorld) <= 420) {
            const pipR = Math.max(1.5, Math.min(2.3, 1.55 * scale));
            const pipOff = Math.max(5.5, 7.2 * scale);
            ctx.fillStyle = nsCol;
            ctx.beginPath();
            ctx.arc(ix + pipOff * 0.45, iz - pipOff, pipR, 0, Math.PI * 2);
            ctx.arc(ix - pipOff * 0.45, iz + pipOff, pipR, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = ewCol;
            ctx.beginPath();
            ctx.arc(ix - pipOff, iz - pipOff * 0.45, pipR, 0, Math.PI * 2);
            ctx.arc(ix + pipOff, iz + pipOff * 0.45, pipR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Spatial-hashed Vice City architectural building footprints (visits only nearby 200m cells — 30x faster!)
    ctx.fillStyle = '#241a3e';
    const viewWorldHalf = (half * 1.45) / Math.max(0.08, scale);
    const minGx = Math.floor((s.playerX - viewWorldHalf) / BUILDING_GRID_CELL);
    const maxGx = Math.floor((s.playerX + viewWorldHalf) / BUILDING_GRID_CELL);
    const minGz = Math.floor((s.playerZ - viewWorldHalf) / BUILDING_GRID_CELL);
    const maxGz = Math.floor((s.playerZ + viewWorldHalf) / BUILDING_GRID_CELL);
    for (let gx = minGx; gx <= maxGx; gx++) {
      const rowKey = (gx + 512) * 1024;
      for (let gz = minGz; gz <= maxGz; gz++) {
        const cell = this.buildingGrid.get(rowKey + (gz + 512));
        if (!cell) continue;
        for (let i = 0; i < cell.length; i++) {
          const b = cell[i];
          const bx = (b.x - b.w * 0.5 - s.playerX) * scale;
          const bz = (b.z - b.d * 0.5 - s.playerZ) * scale;
          const bw = b.w * scale;
          const bd = b.d * scale;
          if (bx + bw < -265 || bx > 265 || bz + bd < -265 || bz > 265) continue;
          ctx.fillRect(bx, bz, bw, bd);
        }
      }
    }

    // Upright street name tags anchored cleanly along nearby road corridors (fast rect + fillText, zero roundRect overhead)
    if (scale >= 0.72) {
      const snapRoad = (v: number) => Math.round(v / 52) * 52;
      const anchorZ = snapRoad(s.playerZ) + 26;
      const anchorX = snapRoad(s.playerX) + 26;
      ctx.save();
      ctx.font = '800 9.5px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const rl of ALL_ROAD_LABELS) {
        const worldOff = rl.axis === 'z' ? (rl.coord - s.playerX) * scale : (rl.coord - s.playerZ) * scale;
        if (Math.abs(worldOff) > 142) continue;

        const lx = rl.axis === 'z' ? (rl.coord - s.playerX) * scale : (anchorX - s.playerX) * scale;
        const lz = rl.axis === 'z' ? (anchorZ - s.playerZ) * scale : (rl.coord - s.playerZ) * scale;
        const distSq = lx * lx + lz * lz;
        const maxR = radarR - 18;
        if (distSq < 144 || distSq > maxR * maxR) continue;

        ctx.save();
        ctx.translate(lx, lz);
        ctx.rotate(rotUndo);
        const text = rl.shortName;
        const tw = text.length * 5.8 + 8;
        ctx.fillStyle = 'rgba(16, 10, 32, 0.86)';
        ctx.fillRect(-tw * 0.5, -6.5, tw, 13);
        ctx.fillStyle = '#dffaff';
        ctx.fillText(text, 0, 0.5);
        ctx.restore();
      }
      ctx.restore();
    }

    // Vice City upright on-map neighborhood labels (fast GPU-cached fillText with 1px drop shadow — zero strokeText!)
    {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = this.mapExpanded
        ? 'italic 900 10.5px "Segoe UI", Arial, sans-serif'
        : 'italic 900 10px "Segoe UI", Arial, sans-serif';
      const maxLabelR = this.mapExpanded ? 166 : radarR - 26;
      const maxLabelRSq = maxLabelR * maxLabelR;
      for (let i = 0; i < VICE_NEIGHBORHOODS.length; i++) {
        const [label, nx, nz, col] = VICE_NEIGHBORHOODS[i];
        const lx = (nx - s.playerX) * scale;
        const lz = (nz - s.playerZ) * scale;
        if (this.mapExpanded) {
          if (Math.abs(lx) > maxLabelR || Math.abs(lz) > maxLabelR) continue;
        } else {
          if (lx * lx + lz * lz > maxLabelRSq) continue;
        }
        ctx.save();
        ctx.translate(lx, lz);
        ctx.rotate(rotUndo);
        ctx.fillStyle = 'rgba(10, 5, 22, 0.92)';
        ctx.fillText(label, 1.2, 1.2);
        ctx.fillStyle = col;
        ctx.fillText(label, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    // Road-following GPS Route Plotting (user waypoint + active mission!)
    let activeGpsDist: number | null = null;
    let activeGpsLabel = '';
    let activeGpsColor = '#ff3cd2';

    if (s.waypoint) {
      const dist = this.drawGpsRoute(ctx, s.playerX, s.playerZ, s.waypoint.x, s.waypoint.z, scale, '#ff3cd2', dashOffset);
      activeGpsDist = dist;
      activeGpsLabel = 'GPS';
      activeGpsColor = '#ff3cd2';
    }
    if (s.missionTarget) {
      const mCol =
        s.missionKind === 'story' ? '#ff9f1c' :
        s.missionKind === 'heist' ? '#ff42cb' :
        s.missionKind === 'getaway' ? '#a855f7' :
        s.missionKind === 'taxi' ? '#ffca3a' :
        s.missionKind === 'ambulance' ? '#ff4d5a' : '#26e6ff';
      const dist = this.drawGpsRoute(ctx, s.playerX, s.playerZ, s.missionTarget.x, s.missionTarget.z, scale, mCol, dashOffset);
      activeGpsDist = dist;
      activeGpsLabel =
        s.missionKind === 'story' ? 'FABUŁA' :
        s.missionKind === 'heist' ? 'NAPAD' :
        s.missionKind === 'getaway' ? 'UCIECZKA' :
        s.missionKind === 'taxi' ? 'TAXI' :
        s.missionKind === 'ambulance' ? 'KARETKA' : 'WYŚCIG';
      activeGpsColor = mCol;
    }

    if (activeGpsDist !== null) {
      this.mapGpsEl.style.display = 'block';
      this.mapGpsEl.style.color = activeGpsColor;
      this.mapGpsEl.style.borderLeftColor = activeGpsColor;
      this.mapGpsEl.textContent = `${activeGpsLabel} · ${Math.round(activeGpsDist)} m`;
    } else {
      this.mapGpsEl.style.display = 'none';
    }

    // Shootable bullseye targets
    for (const t of s.targetBlips) {
      const tx = (t.x - s.playerX) * scale;
      const tz = (t.z - s.playerZ) * scale;
      ctx.fillStyle = '#ff7b29';
      ctx.beginPath();
      ctx.arc(tx, tz, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Pickup blips
    for (const p of s.pickupBlips) {
      const px = (p.x - s.playerX) * scale;
      const pz = (p.z - s.playerZ) * scale;
      if (p.kind === 'heist') {
        ctx.fillStyle = '#ff42cb';
        ctx.beginPath();
        ctx.arc(px, pz, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (p.kind === 'cash') {
        ctx.fillStyle = '#38e36f';
        ctx.fillRect(px - 3.8, pz - 3.8, 7.6, 7.6);
      } else if (p.kind === 'repair') {
        ctx.fillStyle = '#52c4ff';
        ctx.fillRect(px - 4.2, pz - 4.2, 8.4, 8.4);
      } else if (p.kind === 'armor') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(px, pz, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0c1f35';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (p.kind === 'weapon') {
        const pulse = 5.4 + Math.sin(nowMs * 0.01) * 1.4;
        ctx.save();
        ctx.translate(px, pz);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#ff4df0';
        ctx.fillRect(-pulse * 0.72, -pulse * 0.72, pulse * 1.44, pulse * 1.44);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-pulse * 0.72, -pulse * 0.72, pulse * 1.44, pulse * 1.44);
        ctx.restore();
      } else if (p.kind === 'ammo') {
        ctx.fillStyle = '#ffb830';
        ctx.beginPath();
        ctx.arc(px, pz, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#120b1f';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Nearby NPC / pedestrian blips (pulsing crimson diamonds for armed rivals, coral-pink for civilians)
    for (const npc of (s.npcBlips ?? [])) {
      const nx = (npc.x - s.playerX) * scale;
      const nz = (npc.z - s.playerZ) * scale;
      if (nx * nx + nz * nz > (radarR + 14) * (radarR + 14) && !this.mapExpanded) continue;
      ctx.save();
      ctx.translate(nx, nz);
      if (npc.rival) {
        const rp = (nowMs * 0.0034) % 1;
        ctx.strokeStyle = `rgba(255, 46, 85, ${(1 - rp) * 0.9})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 4.5 + rp * 7.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(rotUndo);
        ctx.fillStyle = '#ff2e55';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -5.2);
        ctx.lineTo(4.8, 0);
        ctx.lineTo(0, 5.2);
        ctx.lineTo(-4.8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (npc.fleeing) {
        const fp = (nowMs * 0.004) % 1;
        ctx.strokeStyle = `rgba(255, 110, 64, ${(1 - fp) * 0.85})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 4.0 + fp * 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ff9248';
        ctx.beginPath();
        ctx.arc(0, 0, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255, 94, 196, 0.34)';
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff6ec7';
        ctx.beginPath();
        ctx.arc(0, 0, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Nearby civilian vehicles rendered in two passes: parked slate silhouettes first, then active traffic on top
    const blinkerOn = Math.floor(nowMs / 280) % 2 === 0;
    const drawCivilianVehicle = (c: HudSnapshot['carBlips'][number]) => {
      const cx = (c.x - s.playerX) * scale;
      const cz = (c.z - s.playerZ) * scale;
      if (cx * cx + cz * cz > (radarR + 20) * (radarR + 20) && !this.mapExpanded && !c.isBus) return;

      const kind = c.kind ?? (c.isBus ? 'bus' : 'sports');
      const isTwoWheeler = kind === 'motorcycle' || kind === 'scooter' || kind === 'escooter';
      const isTaxi = kind === 'taxi';
      const isAmbulance = kind === 'ambulance';
      const isBus = c.isBus || kind === 'bus';
      const isParked = !!c.isParked;

      const bodyCol = isParked
        ? isTwoWheeler
          ? '#93c5fd'
          : '#7dd3fc'
        : isBus
          ? '#14b8a6'
          : isTaxi
            ? '#f5c518'
            : isAmbulance
              ? '#f8fafc'
              : isTwoWheeler
                ? '#cbd5e1'
                : '#f1f5f9';

      ctx.save();
      ctx.translate(cx, cz);

      // Expanding golden acoustic ping ring when a civilian driver honks
      if (c.honking && !isParked) {
        const hp = (nowMs * 0.0046) % 1;
        ctx.strokeStyle = `rgba(251, 191, 36, ${(1 - hp) * 0.9})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 5.5 + hp * 10.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (typeof c.yaw === 'number') {
        ctx.rotate(Math.PI - c.yaw);
        if (isBus) {
          ctx.fillStyle = 'rgba(9, 13, 20, 0.92)';
          ctx.fillRect(-4.4, -8.2, 8.8, 16.4);
          ctx.fillStyle = bodyCol;
          ctx.fillRect(-3.3, -7.1, 6.6, 14.2);
          ctx.fillStyle = '#0f2537';
          ctx.fillRect(-2.3, -5.2, 4.6, 2.3);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-1.0, -1.6, 2.0, 6.8);
          if (c.braking || c.waitingAtSignal) {
            ctx.fillStyle = '#ff3b4e';
            ctx.fillRect(-2.8, 6.2, 5.6, 1.4);
          }
        } else if (isTwoWheeler) {
          ctx.fillStyle = 'rgba(9, 13, 20, 0.9)';
          ctx.fillRect(-2.4, -4.8, 4.8, 9.6);
          ctx.fillStyle = bodyCol;
          ctx.fillRect(-1.5, -3.9, 3.0, 7.8);
          if (!isParked && (c.braking || c.waitingAtSignal)) {
            ctx.fillStyle = '#ff3b4e';
            ctx.fillRect(-1.2, 3.2, 2.4, 1.1);
          }
        } else {
          // Lightweight headlight wedge on moving civilian vehicles (zero per-car gradient allocation)
          if (!isParked) {
            ctx.fillStyle = c.waitingAtSignal ? 'rgba(255, 248, 214, 0.12)' : 'rgba(255, 248, 214, 0.20)';
            ctx.beginPath();
            ctx.moveTo(-2.0, -4.8);
            ctx.lineTo(-4.0, -10.8);
            ctx.lineTo(4.0, -10.8);
            ctx.lineTo(2.0, -4.8);
            ctx.closePath();
            ctx.fill();
          }

          // Dark obsidian casing + crisp miniature GTA car body (fast fillRect)
          ctx.fillStyle = 'rgba(9, 13, 20, 0.92)';
          ctx.fillRect(-3.8, -5.8, 7.6, 11.6);
          ctx.fillStyle = bodyCol;
          ctx.fillRect(-2.8, -4.8, 5.6, 9.6);

          // Windshield facing direction of travel
          ctx.fillStyle = isParked ? '#334155' : '#1e293b';
          ctx.fillRect(-2.0, -2.9, 4.0, 2.1);

          // Taxi cab roof sign or Ambulance red stripe
          if (isTaxi && !isParked) {
            ctx.fillStyle = '#111827';
            ctx.fillRect(-1.6, -0.1, 3.2, 1.2);
          } else if (isAmbulance) {
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(-2.2, 0.4, 4.4, 1.5);
            ctx.fillRect(-0.7, -0.7, 1.4, 3.7);
          }

          // Live brake lights (bright glowing crimson when braking or queued at red signal)
          if (!isParked) {
            const brakingNow = !!(c.braking || c.waitingAtSignal);
            if (brakingNow) {
              ctx.fillStyle = 'rgba(255, 59, 78, 0.36)';
              ctx.beginPath();
              ctx.arc(0, 4.9, 3.6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ff3b4e';
              ctx.fillRect(-2.5, 4.0, 5.0, 1.4);
            } else {
              ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
              ctx.fillRect(-2.2, 4.1, 4.4, 0.95);
            }

            // Live blinking amber turn signal pip on turning corner
            if (c.turnSignal && blinkerOn) {
              const sideX = c.turnSignal > 0 ? -2.7 : 2.7;
              ctx.fillStyle = '#fbbf24';
              ctx.beginPath();
              ctx.arc(sideX, -4.3, 1.35, 0, Math.PI * 2);
              ctx.arc(sideX, 4.3, 1.15, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      } else {
        ctx.fillStyle = bodyCol;
        ctx.fillRect(-2.8, -2.8, 5.6, 5.6);
      }
      ctx.restore();
    };

    for (const c of s.carBlips) {
      if (c.isPolice || !c.isParked) continue;
      drawCivilianVehicle(c);
    }
    for (const c of s.carBlips) {
      if (c.isPolice || c.isParked) continue;
      drawCivilianVehicle(c);
    }

    // Spray Shops (S) & Tuning Garages (G) across all city districts (upright!)
    for (const gar of GARAGE_LOCATIONS) {
      const gx = (gar.x - s.playerX) * scale;
      const gz = (gar.z - s.playerZ) * scale;
      ctx.save();
      ctx.translate(gx, gz);
      ctx.rotate(rotUndo);
      ctx.fillStyle = gar.kind === 'spray' ? `#${gar.accentHex.toString(16).padStart(6, '0')}` : '#ff9f1c';
      ctx.beginPath();
      ctx.roundRect(-8.5, -8.5, 17, 17, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#0d1117';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#0d1117';
      ctx.font = '900 11px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gar.kind === 'spray' ? 'S' : 'G', 0, 0.8);
      ctx.restore();
    }

    // Properties: safehouses (house), garages (G badge), and businesses ($ diamond)
    const incomePulse = Math.floor(nowMs / 360) % 2 === 0;
    for (const pr of (s.propertyBlips ?? [])) {
      const px = (pr.x - s.playerX) * scale;
      const pz = (pr.z - s.playerZ) * scale;
      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(rotUndo);
      if (pr.category === 'garage') {
        ctx.fillStyle = pr.owned ? '#ffca3a' : '#ff9f1c';
        ctx.beginPath();
        ctx.roundRect(-6.5, -6.5, 13, 13, 3);
        ctx.fill();
        ctx.strokeStyle = '#0a0f18';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#0a0f18';
        ctx.font = '900 8.5px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P', 0, 0.5);
      } else if (pr.category === 'business') {
        ctx.fillStyle = pr.owned ? '#ff42cb' : '#26e6ff';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(7.5, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-7.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0a0f18';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#071019';
        ctx.font = '900 8.5px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 0.6);
      } else {
        ctx.fillStyle = pr.owned ? '#ffca3a' : '#38e36f';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(7.5, -1);
        ctx.lineTo(5.5, -1);
        ctx.lineTo(5.5, 6.5);
        ctx.lineTo(-5.5, 6.5);
        ctx.lineTo(-5.5, -1);
        ctx.lineTo(-7.5, -1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0a0f18';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      if (pr.hasIncome) {
        ctx.fillStyle = incomePulse ? '#5ee68a' : '#ffffff';
        ctx.beginPath();
        ctx.arc(6.2, -6.2, 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Stunt jump ramps
    for (const sr of (s.stuntRampBlips ?? [])) {
      const rx = (sr.x - s.playerX) * scale;
      const rz = (sr.z - s.playerZ) * scale;
      ctx.save();
      ctx.translate(rx, rz);
      ctx.rotate(-sr.yaw + Math.PI);
      ctx.fillStyle = sr.completed ? '#5ee68a' : '#26e6ff';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(5.2, 5.5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-5.2, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09111a';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    }

    // Rooftop Heliport Elevator Badges ('H' civilian, blue/red 'P' police air unit) & Parked Helicopters
    for (const hp of (s.heliportBlips ?? [])) {
      const hx = (hp.x - s.playerX) * scale;
      const hz = (hp.z - s.playerZ) * scale;
      const isPol = !!hp.isPolice;
      ctx.save();
      ctx.translate(hx, hz);
      ctx.rotate(rotUndo);
      ctx.fillStyle = isPol ? '#0f1d3a' : '#14263b';
      ctx.beginPath();
      ctx.arc(0, 0, 8.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isPol ? (Math.floor(nowMs / 280) % 2 === 0 ? '#38bdf8' : '#ff3b4a') : '#26e6ff';
      ctx.lineWidth = 2.1;
      ctx.stroke();
      ctx.fillStyle = isPol ? '#bae6fd' : '#26e6ff';
      ctx.font = '900 9.5px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isPol ? 'P' : 'H', 0, 0.7);
      if (this.mapExpanded) {
        ctx.font = '800 7.2px Arial, sans-serif';
        ctx.fillStyle = isPol ? '#93c5fd' : '#9eeeff';
        ctx.fillText(hp.name, 0, 14);
      }
      ctx.restore();
    }
    for (const mv of (s.maverickBlips ?? [])) {
      if (mv.piloted) continue;
      const mx = (mv.x - s.playerX) * scale;
      const mz = (mv.z - s.playerZ) * scale;
      ctx.save();
      ctx.translate(mx, mz);
      ctx.rotate(rotUndo);
      ctx.fillStyle = mv.isPolice ? '#38bdf8' : '#eef7ff';
      ctx.beginPath();
      ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mv.isPolice ? '#ff3b4a' : '#0c1d30';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Active Aerial Pursuit target blip (pulsing red/gold ring)
    if (s.aerialPursuit?.active) {
      const tx = (s.aerialPursuit.x - s.playerX) * scale;
      const tz = (s.aerialPursuit.z - s.playerZ) * scale;
      const pr = 7 + 3 * Math.sin(nowMs * 0.012);
      ctx.save();
      ctx.translate(tx, tz);
      ctx.strokeStyle = s.aerialPursuit.lockedOn ? '#ffaa22' : '#ff3b4a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = s.aerialPursuit.lockedOn ? '#ffd14a' : '#ff3b4a';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ammu-Nation gun shop red 'A' blip
    if (s.ammunationBlip) {
      const ax = (s.ammunationBlip.x - s.playerX) * scale;
      const az = (s.ammunationBlip.z - s.playerZ) * scale;
      ctx.save();
      ctx.translate(ax, az);
      ctx.rotate(rotUndo);
      ctx.fillStyle = '#ff3b4a';
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeStyle = '#0d1117';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.fillStyle = '#fff';
      ctx.font = '900 9.5px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A', 0, 0.5);
      ctx.restore();
    }

    // Diamond Bank & Casino Heist diamond blip + escape pier target
    if (s.heistBlip) {
      const hb = s.heistBlip;
      const hx = (hb.x - s.playerX) * scale;
      const hz = (hb.z - s.playerZ) * scale;
      ctx.save();
      ctx.translate(hx, hz);
      ctx.rotate(rotUndo);
      ctx.fillStyle = hb.active ? '#ff4d5a' : '#ffcf48';
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0d1117';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#0d1117';
      ctx.font = '900 10px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0.8);
      ctx.restore();

      if (hb.phase === 'escape') {
        const ex = (hb.escapeX - s.playerX) * scale;
        const ez = (hb.escapeZ - s.playerZ) * scale;
        ctx.save();
        ctx.translate(ex, ez);
        ctx.fillStyle = '#3dff9e';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#06140c';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Helper to clamp important blips cleanly inside the compass rim
    const rimPad = radarR - 27;
    const clampToRim = (x: number, y: number, pad = rimPad): [number, number] => {
      if (this.mapExpanded) return [x, y];
      const d = Math.hypot(x, y);
      if (d <= pad) return [x, y];
      const ang = Math.atan2(y, x);
      return [Math.cos(ang) * pad, Math.sin(ang) * pad];
    };

    // Dynamic Open-World Event diamond blip (Armored Cash Convoy / Exotic Export)
    if (s.worldEvent) {
      const we = s.worldEvent;
      const ex = (we.x - s.playerX) * scale;
      const ez = (we.z - s.playerZ) * scale;
      const [bx, by] = clampToRim(ex, ez, rimPad);
      const pulse = (nowMs * 0.0028) % 1;
      ctx.save();
      ctx.translate(bx, by);
      ctx.strokeStyle = we.color;
      ctx.globalAlpha = (1 - pulse) * 0.85;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + pulse * 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.rotate(rotUndo);
      ctx.fillStyle = we.color;
      ctx.beginPath();
      ctx.moveTo(0, -8.5);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 8.5);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0a0f18';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#0a0f18';
      ctx.font = '900 9px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(we.kind === 'armored_truck' ? '$' : '★', 0, 0.5);
      ctx.restore();
    }

    // Mission offer blips (clamped gently inside circular edge so nearby & far jobs stay discoverable!)
    for (const mc of s.missionContracts) {
      if (s.missionActiveId === mc.id) continue;
      const mx = (mc.startX - s.playerX) * scale;
      const mz = (mc.startZ - s.playerZ) * scale;
      const [bx, by] = clampToRim(mx, mz, rimPad);
      const isOffEdge = !this.mapExpanded && Math.hypot(mx, mz) > rimPad;
      this.drawMissionIcon(ctx, bx, by, mc.kind, false, rotUndo, isOffEdge ? 0.78 : 1.0);
    }

    // City-wide Tram (T1/T2/T3) & Elevated Metro (M1/M2) loop outlines across the entire map
    const transitLoopsDef: Array<{ pts: Array<[number, number]>; color: string; dashed: boolean }> = [
      { pts: [[0, -104], [0, 104], [104, 104], [104, -104]], color: 'rgba(255, 79, 168, 0.5)', dashed: false },
      { pts: [[-520, -520], [-520, 520], [520, 520], [520, -520]], color: 'rgba(255, 159, 28, 0.45)', dashed: false },
      { pts: [[-884, -260], [-884, 260], [936, 260], [936, -260]], color: 'rgba(77, 255, 145, 0.45)', dashed: false },
      { pts: [[-52, -104], [52, -104], [52, 104], [-52, 104]], color: 'rgba(38, 230, 255, 0.52)', dashed: true },
      { pts: [[-624, -624], [624, -624], [624, 624], [-624, 624]], color: 'rgba(138, 112, 255, 0.48)', dashed: true },
    ];
    ctx.save();
    for (const lp of transitLoopsDef) {
      ctx.strokeStyle = lp.color;
      ctx.lineWidth = lp.dashed ? 1.7 : 1.5;
      ctx.setLineDash(lp.dashed ? [5, 4] : []);
      ctx.beginPath();
      lp.pts.forEach(([wx, wz], idx) => {
        const px = (wx - s.playerX) * scale;
        const pz = (wz - s.playerZ) * scale;
        if (idx === 0) ctx.moveTo(px, pz);
        else ctx.lineTo(px, pz);
      });
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();

    // Transit stations (Tram stops pink, Metro stations cyan)
    if (s.transitStationBlips) {
      for (const st of s.transitStationBlips) {
        const sx = (st.x - s.playerX) * scale;
        const sz = (st.z - s.playerZ) * scale;
        if (Math.hypot(sx, sz) > radarR - 14 && !this.mapExpanded) continue;
        ctx.save();
        ctx.translate(sx, sz);
        ctx.fillStyle = st.kind === 'tram' ? 'rgba(255,79,168,0.8)' : 'rgba(38,230,255,0.85)';
        ctx.fillRect(-3, -3, 6, 6);
        ctx.strokeStyle = '#090f1a';
        ctx.lineWidth = 1;
        ctx.strokeRect(-3, -3, 6, 6);
        ctx.restore();
      }
    }

    // Live moving Trams & Elevated Metro trains (oriented along travel yaw)
    if (s.transitBlips) {
      for (const tr of s.transitBlips) {
        const tx = (tr.x - s.playerX) * scale;
        const tz = (tr.z - s.playerZ) * scale;
        if (Math.hypot(tx, tz) > radarR - 12 && !this.mapExpanded) continue;
        ctx.save();
        ctx.translate(tx, tz);
        ctx.rotate(Math.PI - tr.yaw);
        ctx.fillStyle = tr.kind === 'tram' ? '#ff4fa8' : '#26e6ff';
        ctx.fillRect(-3.4, -7.5, 6.8, 15);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = tr.isPlayer ? 2.2 : 1.0;
        ctx.strokeRect(-3.4, -7.5, 6.8, 15);
        ctx.restore();
      }
    }

    // Multi-stage / Gemini AI dynamic checkpoint route & numbered pips on circular radar
    if (s.missionCheckpoints && s.missionCheckpoints.length > 0) {
      const cps = s.missionCheckpoints;
      const upcoming = cps.filter((cp) => !cp.done);
      if (upcoming.length >= 2) {
        ctx.save();
        ctx.strokeStyle = s.missionIsGenerated ? 'rgba(192, 132, 252, 0.62)' : 'rgba(255, 202, 58, 0.48)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (let i = 0; i < upcoming.length; i++) {
          const cx = (upcoming[i].x - s.playerX) * scale;
          const cz = (upcoming[i].z - s.playerZ) * scale;
          if (i === 0) ctx.moveTo(cx, cz);
          else ctx.lineTo(cx, cz);
        }
        ctx.stroke();
        ctx.restore();
      }
      for (let i = 0; i < cps.length; i++) {
        const cp = cps[i];
        if (cp.active) continue; // active checkpoint is rendered with full pulsing icon below
        const cx = (cp.x - s.playerX) * scale;
        const cz = (cp.z - s.playerZ) * scale;
        const distSq = cx * cx + cz * cz;
        if (!this.mapExpanded && distSq > (radarR - 14) * (radarR - 14)) continue;
        ctx.save();
        ctx.translate(cx, cz);
        ctx.rotate(rotUndo);
        ctx.fillStyle = cp.done ? 'rgba(34, 197, 94, 0.85)' : 'rgba(15, 23, 42, 0.92)';
        ctx.beginPath();
        ctx.arc(0, 0, cp.done ? 5.2 : 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = cp.done
          ? '#052e16'
          : s.missionIsGenerated
            ? '#c084fc'
            : '#ffcf48';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = cp.done ? '#052e16' : '#f8fafc';
        ctx.font = '900 7.8px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cp.done ? '✓' : String(i + 1), 0, 0.5);
        ctx.restore();
      }
    }

    // Next street-race checkpoint preview marker (subtle dashed magenta circle)
    if (s.missionNextTarget && s.missionKind === 'race') {
      const nx = (s.missionNextTarget.x - s.playerX) * scale;
      const nz = (s.missionNextTarget.z - s.playerZ) * scale;
      const [bx, by] = clampToRim(nx, nz, rimPad);
      ctx.save();
      ctx.translate(bx, by);
      ctx.strokeStyle = 'rgba(255, 66, 203, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Live AI street-race rival markers (oriented along travel yaw)
    if (s.raceState?.active) {
      for (const r of s.raceState.rivals) {
        const rx = (r.x - s.playerX) * scale;
        const rz = (r.z - s.playerZ) * scale;
        const [bx, by] = clampToRim(rx, rz, rimPad);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(Math.PI - r.yaw);
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(4.5, 5);
        ctx.lineTo(-4.5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#090e18';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Active mission objective target icon with pulsing Vice City radar halo (clamped to rim!)
    if (s.missionTarget && s.missionKind) {
      const tx = (s.missionTarget.x - s.playerX) * scale;
      const tz = (s.missionTarget.z - s.playerZ) * scale;
      const [bx, by] = clampToRim(tx, tz, rimPad);
      const pulse = (nowMs * 0.0022) % 1;
      ctx.save();
      ctx.translate(bx, by);
      ctx.strokeStyle = `rgba(255, 94, 196, ${(1 - pulse) * 0.85})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + pulse * 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      this.drawMissionIcon(ctx, bx, by, s.missionKind, true, rotUndo, 1.15);
    }

    // User GPS Waypoint pin (clamped to rim!)
    if (s.waypoint) {
      const wx = (s.waypoint.x - s.playerX) * scale;
      const wz = (s.waypoint.z - s.playerZ) * scale;
      const [bx, by] = clampToRim(wx, wz, rimPad);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rotUndo);
      ctx.fillStyle = '#ffca3a';
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(0, 0, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Shared Crew Waypoint (cyan beacon)
    if (s.mpSharedWaypoint) {
      const wx = (s.mpSharedWaypoint.x - s.playerX) * scale;
      const wz = (s.mpSharedWaypoint.z - s.playerZ) * scale;
      const [bx, by] = clampToRim(wx, wz, rimPad);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rotUndo);
      ctx.fillStyle = '#26e6ff';
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09111a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Synced Multiplayer Street Race Checkpoint
    if (s.mpRace && (s.mpRace.status === 'racing' || s.mpRace.status === 'countdown')) {
      const me = s.mpRace.participants.find((p) => p.id === s.mpSelfId);
      if (me && me.checkpointIndex < s.mpRace.checkpoints.length) {
        const cp = s.mpRace.checkpoints[me.checkpointIndex];
        const rx = (cp.x - s.playerX) * scale;
        const rz = (cp.z - s.playerZ) * scale;
        const [bx, by] = clampToRim(rx, rz, rimPad);
        ctx.save();
        ctx.translate(bx, by);
        ctx.strokeStyle = '#26e6ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Online Multiplayer Gang Turf Control Zones across City Districts
    for (const tz of (s.mpTurfZones ?? [])) {
      const tx = (tz.x - s.playerX) * scale;
      const tzPos = (tz.z - s.playerZ) * scale;
      const rad = Math.max(10, tz.radius * scale);
      const flashOn = Math.floor(nowMs / 220) % 2 === 0;
      const baseCol = tz.contested
        ? (flashOn ? '#ef4444' : '#f59e0b')
        : (tz.ownerGangColor ?? tz.capturingGangColor ?? '#38bdf8');
      ctx.save();
      ctx.globalAlpha = tz.contested ? (flashOn ? 0.36 : 0.16) : tz.ownerGangId ? 0.22 : 0.12;
      ctx.fillStyle = baseCol;
      ctx.beginPath();
      ctx.arc(tx, tzPos, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = tz.contested ? 2.4 : 1.5;
      ctx.setLineDash(tz.ownerGangId ? [] : [4, 3]);
      ctx.beginPath();
      ctx.arc(tx, tzPos, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (this.mapExpanded || tz.contested || tz.ownerGangTag) {
        ctx.translate(tx, tzPos);
        ctx.rotate(rotUndo);
        ctx.font = '900 8px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        const lbl = tz.contested ? '⚔️' : tz.ownerGangTag ? `[${tz.ownerGangTag}]` : tz.district.slice(0, 6);
        ctx.fillText(lbl, 0, 0);
      }
      ctx.restore();
    }

    // Synced Multiplayer Cooperative Bank Heist Stations (Terminal, Vault, Getaway Staging, Extraction)
    if (s.mpHeist && s.mpHeist.phase !== 'lobby' && s.mpHeist.phase !== 'completed') {
      const h = s.mpHeist;
      const drawStation = (pt: { x: number; z: number }, fill: string, icon: string) => {
        const hx = (pt.x - s.playerX) * scale;
        const hz = (pt.z - s.playerZ) * scale;
        const [bx, by] = clampToRim(hx, hz, rimPad);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rotUndo);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0a0f18';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0a0f18';
        ctx.font = '900 10px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(icon, 0, 0.5);
        ctx.restore();
      };
      if (h.phase === 'approach' || h.phase === 'hack_security') {
        drawStation(h.securityPos, '#38bdf8', 'H');
      }
      if (h.phase === 'drill_vault' || h.phase === 'breach' || h.phase === 'loot') {
        const jamFlash = h.drillJammed && Math.floor(nowMs / 200) % 2 === 0;
        drawStation(h.targetPos, jamFlash ? '#ef4444' : '#ffcf48', '$');
      }
      if (!h.getawayCarReady && (h.phase === 'approach' || h.phase === 'hack_security' || h.phase === 'drill_vault' || h.phase === 'loot')) {
        drawStation(h.getawayPos, '#4ade80', 'C');
      }
      if (h.phase === 'getaway' || h.phase === 'escape') {
        const hx = h.heliExtraction;
        if (hx && hx.active) {
          const lx = (hx.x - s.playerX) * scale;
          const lz = (hx.z - s.playerZ) * scale;
          const [bx, by] = clampToRim(lx, lz, rimPad);
          const urgent = hx.status === 'hovering' && hx.windowSec <= 8;
          const ringPulse = (nowMs * (urgent ? 0.004 : 0.0022)) % 1;
          const padCol = urgent ? '#f97316' : hx.status === 'inbound' ? '#38bdf8' : '#3dff9e';
          ctx.save();
          ctx.translate(bx, by);
          // Expanding extraction radar halo
          ctx.strokeStyle = padCol;
          ctx.globalAlpha = (1 - ringPulse) * 0.85;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, 10 + ringPulse * 14, 0, Math.PI * 2);
          ctx.stroke();
          // Helipad badge with bold "H"
          ctx.globalAlpha = 1;
          ctx.rotate(rotUndo);
          ctx.fillStyle = padCol;
          ctx.beginPath();
          ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#08121c';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = '#08121c';
          ctx.font = '900 11px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('H', 0, 0.5);
          ctx.restore();
        } else {
          drawStation(h.escapePos, '#3dff9e', 'E');
        }
      }
    }

    // Live Online Multiplayer Crew & Rival Blips
    for (const rp of (s.mpPlayers ?? [])) {
      const rx = (rp.x - s.playerX) * scale;
      const rz = (rp.z - s.playerZ) * scale;
      const [bx, by] = clampToRim(rx, rz, rimPad);
      ctx.save();
      ctx.translate(bx, by);
      ctx.save();
      ctx.rotate(Math.PI - rp.yaw);
      ctx.fillStyle = rp.activity === 'race' ? '#ff5ec4' : rp.activity === 'heist' ? '#ffcf48' : '#5ee68a';
      ctx.strokeStyle = '#08121c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -8.5);
      ctx.lineTo(6.5, 6.5);
      ctx.lineTo(0, 3);
      ctx.lineTo(-6.5, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.rotate(rotUndo);
      ctx.font = '800 8px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(rp.name, 0, -11);
      ctx.restore();
    }

    // Pulsing red/blue last-known police search zone while evading
    if (s.searchZone?.active && s.wantedLevel > 0) {
      const sz = s.searchZone;
      const sx = (sz.x - s.playerX) * scale;
      const szY = (sz.z - s.playerZ) * scale;
      const sr = sz.radius * scale;
      const szFlash = Math.floor(nowMs / 280) % 2 === 0;
      const szPulse = 0.94 + Math.sin(nowMs * 0.008) * 0.06;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, szY, Math.max(20, sr * szPulse), 0, Math.PI * 2);
      ctx.fillStyle = szFlash ? 'rgba(255, 50, 68, 0.14)' : 'rgba(52, 152, 255, 0.14)';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = szFlash ? 'rgba(255, 72, 88, 0.78)' : 'rgba(72, 168, 255, 0.78)';
      ctx.stroke();
      ctx.restore();
    }

    // Police roadblocks (heavy SWAT barricade cruisers & steel spike strips highlighted)
    for (const rb of (s.roadblockBlips ?? [])) {
      const rx = (rb.x - s.playerX) * scale;
      const rz = (rb.z - s.playerZ) * scale;
      ctx.save();
      ctx.translate(rx, rz);
      if (rb.axis === 'x') ctx.rotate(Math.PI / 2);
      if (rb.spikeOnly) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([2.5, 2.5]);
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#6cf0ff';
        ctx.fillRect(-11, -2.5, 3, 5);
        ctx.fillRect(8, -2.5, 3, 5);
      } else if (rb.heavy) {
        ctx.fillStyle = '#d92638';
        ctx.fillRect(-13, -4.4, 26, 8.8);
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(-5, -4.4, 10, 8.8);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.9;
        ctx.strokeRect(-13, -4.4, 26, 8.8);
      } else {
        ctx.fillStyle = '#ff5a1f';
        ctx.fillRect(-10, -3.2, 20, 6.4);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-10, -3.2, 20, 6.4);
      }
      if (rb.hasSpikes && !rb.spikeOnly) {
        ctx.strokeStyle = '#6cf0ff';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([2.2, 2.2]);
        ctx.beginPath();
        ctx.moveTo(-7, rb.heavy ? -7.0 : -5.5);
        ctx.lineTo(7, rb.heavy ? -7.0 : -5.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Flashing police units with forward vision cones (even on calm patrol!) & directional chevrons
    const flash = Math.floor(nowMs / 170) % 2 === 0;
    for (const cop of s.policeBlips) {
      const cx = (cop.x - s.playerX) * scale;
      const cz = (cop.z - s.playerZ) * scale;
      const distM = Math.hypot(cop.x - s.playerX, cop.z - s.playerZ);
      const distPx = Math.hypot(cx, cz);
      const onRadar = distPx <= rimPad + 6;
      if (!onRadar && s.wantedLevel === 0 && distM > 185 && !this.mapExpanded) continue;
      const [px, py] = clampToRim(cx, cz, rimPad);
      ctx.save();
      ctx.translate(px, py);

      // Vision / search sweep cone inside radar (blue on calm patrol, amber/blue while searching LKP, red/blue when spotted)
      if (onRadar) {
        ctx.save();
        ctx.rotate(Math.PI - cop.yaw);
        const coneRange = s.wantedLevel > 0 ? 52 : 38;
        const coneR = Math.max(22, coneRange * scale * 0.65);
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, coneR);
        if (s.wantedLevel === 0) {
          grad.addColorStop(0, 'rgba(77, 166, 255, 0.28)');
        } else if (cop.tactic === 'search') {
          grad.addColorStop(0, flash ? 'rgba(255, 196, 64, 0.38)' : 'rgba(64, 175, 255, 0.36)');
        } else {
          grad.addColorStop(0, flash ? 'rgba(255, 55, 75, 0.44)' : 'rgba(55, 160, 255, 0.44)');
        }
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, coneR, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (onRadar) {
        // Pulsing siren halo around active pursuing police cruisers
        if (s.wantedLevel > 0) {
          const haloPulse = 10 + ((nowMs * 0.025) % 9);
          ctx.strokeStyle = flash ? 'rgba(255, 51, 68, 0.65)' : 'rgba(51, 153, 255, 0.65)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, haloPulse, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Directional police chevron (calm patrol blue, SWAT dark-crimson armor, active hunt red/blue)
        ctx.rotate(Math.PI - cop.yaw);
        const sz = cop.isSwat ? 1.18 : 1.0;
        ctx.scale(sz, sz);
        ctx.fillStyle =
          s.wantedLevel > 0
            ? cop.isSwat
              ? flash
                ? '#ff2244'
                : '#192233'
              : flash
                ? '#ff3344'
                : '#3399ff'
            : '#4da6ff';
        ctx.strokeStyle = cop.isSwat ? '#ff9f43' : '#ffffff';
        ctx.lineWidth = cop.isSwat ? 2.1 : 1.9;
        ctx.beginPath();
        ctx.moveTo(0, -10.5);
        ctx.lineTo(8, 8.5);
        ctx.lineTo(0, 4.5);
        ctx.lineTo(-8, 8.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Off-radar police unit: subtle blue edge pip on calm patrol, red/blue strobe wedge when wanted
        ctx.rotate(Math.atan2(cz, cx) + Math.PI / 2);
        if (s.wantedLevel > 0) {
          ctx.fillStyle = flash ? '#ff3344' : '#3399ff';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, -9);
          ctx.lineTo(6.5, 5);
          ctx.lineTo(-6.5, 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(77, 166, 255, 0.85)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -6.5);
          ctx.lineTo(4.5, 3.5);
          ctx.lineTo(-4.5, 3.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Police helicopter blips (calm LSPD sky-patrol at 0-2★ vs flashing pursuit gunships at 3-5★)
    for (const heli of (s.helicopterBlips ?? [])) {
      const hx = (heli.x - s.playerX) * scale;
      const hz = (heli.z - s.playerZ) * scale;
      const distPx = Math.hypot(hx, hz);
      if (heli.patrol && distPx > rimPad + 14 && !this.mapExpanded) continue;
      const [px, py] = clampToRim(hx, hz, rimPad);
      ctx.save();
      ctx.translate(px, py);

      // Searchlight footprint indicator ahead of pursuit chopper
      if (!heli.patrol) {
        ctx.save();
        ctx.rotate(Math.PI - heli.yaw);
        const sGrad = ctx.createRadialGradient(0, -14, 2, 0, -14, 16);
        sGrad.addColorStop(0, 'rgba(255, 240, 175, 0.42)');
        sGrad.addColorStop(1, 'rgba(255, 240, 175, 0)');
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.arc(0, -14, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = heli.patrol ? 'rgba(130, 212, 255, 0.85)' : flash ? '#ffffff' : '#6ec6ff';
      ctx.lineWidth = heli.patrol ? 2.1 : 2.6;
      const spin = nowMs * 0.018;
      ctx.rotate(spin);
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 10);
      ctx.stroke();
      ctx.fillStyle = heli.patrol ? '#38bdf8' : flash ? '#ff2244' : '#2288ff';
      ctx.beginPath();
      ctx.arc(0, 0, heli.patrol ? 4.0 : 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090e16';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Interactive hover target reticle inside map when aiming GPS pointer
    if (this.mapHoverWorld) {
      const hx = (this.mapHoverWorld.x - s.playerX) * scale;
      const hz = (this.mapHoverWorld.z - s.playerZ) * scale;
      ctx.save();
      ctx.translate(hx, hz);
      ctx.strokeStyle = '#26e6ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.moveTo(-13, 0);
      ctx.lineTo(-5, 0);
      ctx.moveTo(5, 0);
      ctx.lineTo(13, 0);
      ctx.moveTo(0, -13);
      ctx.lineTo(0, -5);
      ctx.moveTo(0, 5);
      ctx.lineTo(0, 13);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // Subtle twilight edge vignette (cached radial gradient — zero per-frame allocation)
    ctx.save();
    ctx.beginPath();
    if (this.mapExpanded) {
      ctx.rect(0, 0, size, size);
    } else {
      ctx.arc(half, half, radarR, 0, Math.PI * 2);
    }
    ctx.clip();
    if (!this.cachedMinimapVigGrad) {
      const edgeVig = ctx.createRadialGradient(half, half, radarR * 0.62, half, half, radarR);
      edgeVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      edgeVig.addColorStop(1, 'rgba(10, 4, 24, 0.48)');
      this.cachedMinimapVigGrad = edgeVig;
    }
    ctx.fillStyle = this.cachedMinimapVigGrad;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();

    // Vice City circular radar rim: subtle radar pulse wave, curved Health/Armor arcs & neon Art Deco N badge
    if (!this.mapExpanded) {
      ctx.save();
      ctx.translate(half, half);

      // Subtle concentric Vice City radar range rings + gentle outward pulse ring
      ctx.strokeStyle = 'rgba(38, 230, 255, 0.16)';
      ctx.lineWidth = 1.0;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, radarR * 0.54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const pulsePhase = (nowMs % 2800) / 2800;
      const pulseR = 16 + pulsePhase * (radarR - 22);
      ctx.strokeStyle = `rgba(255, 46, 196, ${(1 - pulsePhase) * 0.22})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      // Curved GTA-style Health (bottom-left) & Armor (bottom-right) inner rim arcs
      const hpRatio = Math.max(0, Math.min(1, s.health / Math.max(1, s.maxHealth)));
      const armRatio = Math.max(0, Math.min(1, s.armor / 100));
      const arcR = radarR - 4.0;
      ctx.lineCap = 'round';
      ctx.lineWidth = 4.6;
      ctx.strokeStyle = 'rgba(10, 6, 22, 0.84)';
      ctx.beginPath();
      ctx.arc(0, 0, arcR, Math.PI * 0.57, Math.PI * 0.94);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, arcR, Math.PI * 0.06, Math.PI * 0.43);
      ctx.stroke();
      if (hpRatio > 0.01) {
        ctx.strokeStyle = hpRatio < 0.3 ? '#ff3366' : '#ff52c8';
        ctx.beginPath();
        ctx.arc(0, 0, arcR, Math.PI * 0.57, Math.PI * 0.57 + Math.PI * 0.37 * hpRatio);
        ctx.stroke();
      }
      if (armRatio > 0.01) {
        ctx.strokeStyle = '#26e6ff';
        ctx.beginPath();
        ctx.arc(0, 0, arcR, Math.PI * 0.43 - Math.PI * 0.37 * armRatio, Math.PI * 0.43);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';

      // Neon cyan inner bezel line & 30° compass ticks
      ctx.strokeStyle = 'rgba(38, 230, 255, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, radarR - 1.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 118, 220, 0.38)';
      ctx.lineWidth = 1.2;
      for (let deg = 0; deg < 360; deg += 30) {
        if (deg % 90 === 0) continue;
        const a = (deg * Math.PI) / 180 + rotRad;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (radarR - 9), Math.sin(a) * (radarR - 9));
        ctx.lineTo(Math.cos(a) * (radarR - 3.5), Math.sin(a) * (radarR - 3.5));
        ctx.stroke();
      }

      // Vice City neon pink/cyan rotating North medallion + E/S/W ticks
      const cardinals: Array<{ label: string; angle: number }> = [
        { label: 'N', angle: -Math.PI / 2 },
        { label: 'E', angle: 0 },
        { label: 'S', angle: Math.PI / 2 },
        { label: 'W', angle: Math.PI },
      ];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const c of cardinals) {
        const a = c.angle + rotRad;
        const cx = Math.cos(a) * (radarR - 13.5);
        const cy = Math.sin(a) * (radarR - 13.5);
        if (c.label === 'N') {
          ctx.fillStyle = '#140928';
          ctx.beginPath();
          ctx.arc(cx, cy, 11.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ff2ec4';
          ctx.lineWidth = 2.0;
          ctx.stroke();
          ctx.font = 'italic 900 12.5px "Segoe UI", Arial, sans-serif';
          ctx.fillStyle = '#6df5ff';
          ctx.fillText('N', cx, cy + 0.6);
        } else {
          ctx.fillStyle = 'rgba(18, 10, 36, 0.86)';
          ctx.beginPath();
          ctx.arc(cx, cy, 8.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(38, 230, 255, 0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.font = '800 9.5px "Segoe UI", Arial, sans-serif';
          ctx.fillStyle = 'rgba(220, 245, 255, 0.88)';
          ctx.fillText(c.label, cx, cy + 0.5);
        }
      }
      ctx.restore();
    }

    // Vice City neon cyan/pink player radar FOV cone (cached gradient) & crisp directional chevron
    ctx.save();
    ctx.translate(half, half);
    if (isNorthLocked) {
      ctx.rotate(Math.PI - s.playerYaw);
    }
    if (!this.cachedPlayerFovGrad) {
      const fovGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
      fovGrad.addColorStop(0, 'rgba(38, 230, 255, 0.36)');
      fovGrad.addColorStop(0.55, 'rgba(255, 46, 196, 0.14)');
      fovGrad.addColorStop(1, 'rgba(255, 46, 196, 0)');
      this.cachedPlayerFovGrad = fovGrad;
    }
    ctx.fillStyle = this.cachedPlayerFovGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 56, -Math.PI / 2 - 0.46, -Math.PI / 2 + 0.46);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ff2ec4';
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -14.8);
    ctx.lineTo(10.2, 10.5);
    ctx.lineTo(0, 5.2);
    ctx.lineTo(-10.2, 10.5);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  public setDirectorHidden(hidden: boolean) {
    this.root.style.visibility = hidden ? 'hidden' : 'visible';
  }

  public dispose() {
    if (this.districtBannerTimer !== null) {
      window.clearTimeout(this.districtBannerTimer);
      this.districtBannerTimer = null;
    }
    document.removeEventListener('click', this.onDocClickCloseMenu);
    this.wheel3d?.dispose();
    this.wheel3d = null;
    this.root.remove();
  }
}
