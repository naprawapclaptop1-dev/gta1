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
  type NeonMode,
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
import { ALL_ROAD_LABELS, computeGpsRoute, getLocationInfo } from './streets';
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
  MP_HEIST_SCENARIOS,
  MP_RACE_TRACKS,
  type MpCrewRole,
} from './multiplayerProtocol';
import { WEAPON_WHEEL_SLOTS, WeaponWheel3D } from './weaponWheel3d';

const ALL_WEAPONS: WeaponId[] = ['unarmed', 'bat', 'katana', 'pistol', 'smg', 'shotgun', 'rifle', 'rpg', 'grenade'];

export interface HudCallbacks {
  onRestart: () => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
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
  onRadioTuneGenre?: (group: 'SYNTHWAVE' | 'HIP-HOP' | 'TRAP' | 'LATIN') => void;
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
    channel?: 'phone' | 'street';
    fixerId?: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    contractId?: string;
    title?: string;
    kind?: string;
    reward?: number;
    bonusCashMultiplier?: number;
    smsPreview?: string;
  }>;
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
  onGarageNitroFlame: (hex: number) => void;
  onGarageUpgradeEngine: () => void;
  onGarageUpgradeTurbo: () => void;
  onGarageUpgradeNitro?: () => void;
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
}

export class GameHud {
  private root: HTMLDivElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private starsEl: HTMLDivElement;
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
  private fpBtn: HTMLButtonElement;
  private mapWrap!: HTMLDivElement;
  private mapShell!: HTMLDivElement;
  private mapStreetEl!: HTMLDivElement;
  private mapRadarStatusEl!: HTMLDivElement;
  private lastMapBezelMode = '';
  private lastMapStreetText = '';
  private lastMapRadarText = '';
  private lastMapRadarStyle = '';
  private lastMapRadarTickMs = 0;
  private mapGpsEl!: HTMLDivElement;
  private mapExpanded = false;
  private mapZoom = 0.85;
  private mapHintEl!: HTMLDivElement;
  private lastSnapshot: HudSnapshot | null = null;
  private weaponWrap!: HTMLDivElement;
  private weaponBtns: Record<WeaponId, HTMLButtonElement> = {} as Record<WeaponId, HTMLButtonElement>;
  private ammoEl!: HTMLDivElement;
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
  private contractDrawer!: HTMLDivElement;
  private contractTabsEl!: HTMLDivElement;
  private contractProgressEl!: HTMLDivElement;
  private contractListEl!: HTMLDivElement;
  private contractDrawerOpen = false;
  private contractFilter: 'all' | 'story' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway' | 'side' | 'ai' = 'all';
  private contractRenderedHash = '';
  private aiGenKind: 'any' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway' = 'any';
  private aiGenDiff: 'street' | 'pro' | 'legendary' = 'pro';
  private aiGenBusy = false;
  private aiGenStatusEl!: HTMLDivElement;
  private aiGenInputEl!: HTMLInputElement;
  private aiGenBtn!: HTMLButtonElement;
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
  private missionObjEl!: HTMLDivElement;
  private missionStagesEl!: HTMLDivElement;
  private missionMetaEl!: HTMLDivElement;
  private missionBarWrap!: HTMLDivElement;
  private missionBarFill!: HTMLDivElement;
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
  private mpTab: 'cruise' | 'race' | 'heist' = 'cruise';
  private mpSelectedRole: MpCrewRole = 'KIEROWCA';
  private mpRenderedHash = '';
  private mpRacePill!: HTMLDivElement;
  private mpRacePillTitle!: HTMLDivElement;
  private mpRacePillSub!: HTMLDivElement;
  private mpRacePillFill!: HTMLDivElement;
  private mpHeistPill!: HTMLDivElement;
  private mpHeistPillTitle!: HTMLDivElement;
  private mpHeistPillSub!: HTMLDivElement;
  private mpHeistPillFill!: HTMLDivElement;
  private buildingFootprints: Array<{ x: number; z: number; w: number; d: number }>;
  private lastBanner = '';
  private gameplayLayer!: HTMLDivElement;
  private cinemaTop!: HTMLDivElement;
  private cinemaBot!: HTMLDivElement;
  private cinemaTag!: HTMLDivElement;
  private charBtn!: HTMLButtonElement;
  private charOverlay!: HTMLDivElement;
  private charHeroTitle!: HTMLDivElement;
  private charHeroSub!: HTMLDivElement;
  private charPanelBody!: HTMLDivElement;
  private currentCharCfg: CharacterCustomization;
  private charChangeCb: (cfg: CharacterCustomization) => void;
  private spawnCityCb: () => void;

  constructor(
    buildingFootprints: Array<{ x: number; z: number; w: number; d: number }>,
    callbacks: HudCallbacks,
    initialCharacter: CharacterCustomization,
  ) {
    this.currentCharCfg = cloneCharacterConfig(initialCharacter);
    this.charChangeCb = callbacks.onCharacterChange;
    this.spawnCityCb = callbacks.onSpawnIntoCity;
    this.buildingFootprints = buildingFootprints;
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
    this.fpBtn = this.makeMiniBtn('1P / 3P', () => callbacks.onToggleFirstPerson?.());
    this.fpBtn.style.borderColor = 'rgba(38, 230, 255, 0.55)';
    this.fpBtn.style.color = '#6de8ff';
    this.muteBtn = this.makeMiniBtn('DŹWIĘK', callbacks.onToggleMute);
    this.timeBtn = this.makeMiniBtn('17:30 [U]', callbacks.onCycleTime);
    this.weatherBtn = this.makeMiniBtn('POGODNIE [V]', callbacks.onCycleWeather);
    this.perfBtn = this.makeMiniBtn('PERF: BAL', () => callbacks.onCyclePerfMode?.());
    this.perfBtn.title = 'Tryb wydajności: ECO (słabsze PC) / BAL / HIGH';
    this.perfBtn.style.borderColor = 'rgba(56, 189, 248, 0.65)';
    this.perfBtn.style.color = '#7dd3fc';
    this.contractsBtn = this.makeMiniBtn('KONTRAKTY [J]', () => this.toggleContractDrawer());
    this.contractsBtn.style.borderColor = 'rgba(255, 202, 58, 0.55)';
    this.contractsBtn.style.color = '#ffd23f';
    this.phoneBtn = this.makeMiniBtn('TELEFON [F3]', () => this.togglePhoneDrawer());
    this.phoneBtn.style.borderColor = 'rgba(34, 211, 238, 0.72)';
    this.phoneBtn.style.color = '#67e8f9';
    this.garageBtn = this.makeMiniBtn('GARAŻ [L]', () => this.toggleGarageDrawer());
    this.garageBtn.style.borderColor = 'rgba(255, 140, 26, 0.6)';
    this.garageBtn.style.color = '#ffad42';
    const fleetBtn = this.makeMiniBtn('TRAM/BUS', () => this.openGarageTab('transit'));
    fleetBtn.style.borderColor = 'rgba(38, 230, 255, 0.62)';
    fleetBtn.style.color = '#5ee6ff';
    this.propsBtn = this.makeMiniBtn('NIERUCHOMOŚCI [P]', () => this.togglePropertiesDrawer());
    this.propsBtn.style.borderColor = 'rgba(94, 230, 138, 0.55)';
    this.propsBtn.style.color = '#5ee68a';
    this.charBtn = this.makeMiniBtn('POSTAĆ [K]', () => callbacks.onOpenCharacterMenu());
    this.charBtn.style.borderColor = 'rgba(56, 200, 255, 0.55)';
    this.charBtn.style.color = '#67d6ff';
    this.radioBtn = this.makeMiniBtn('RADIO [Y]', () => this.toggleRadioWheel());
    this.radioBtn.style.borderColor = 'rgba(255, 94, 196, 0.62)';
    this.radioBtn.style.color = '#ff8ed4';
    const replayBtn = this.makeMiniBtn('POWTÓRKA [I]', () => callbacks.onOpenReplay?.());
    replayBtn.style.borderColor = 'rgba(255, 72, 118, 0.66)';
    replayBtn.style.color = '#ff8ca8';
    const droneBtn = this.makeMiniBtn('DRON [F2]', () => callbacks.onToggleDrone?.());
    droneBtn.style.borderColor = 'rgba(56, 210, 255, 0.66)';
    droneBtn.style.color = '#7ae4ff';
    this.mpBtn = this.makeMiniBtn('ONLINE (1) [F4]', () => this.toggleMultiplayerDrawer());
    this.mpBtn.style.borderColor = 'rgba(94, 230, 138, 0.68)';
    this.mpBtn.style.color = '#5ee68a';
    topLeft.append(brand, this.mpBtn, this.camBtn, this.fpBtn, replayBtn, droneBtn, this.muteBtn, this.perfBtn, this.timeBtn, this.weatherBtn, this.phoneBtn, this.contractsBtn, this.garageBtn, fleetBtn, this.propsBtn, this.charBtn, this.radioBtn);
    this.root.appendChild(topLeft);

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
        callbacks.onMpUpdateProfile?.(nameEl?.value ?? 'GRACZ', roomEl?.value ?? 'los-santos-1');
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
        } else if (tgt && (tgt.id === 'mp-name-in' || tgt.id === 'mp-room-in')) {
          const nameEl = this.mpBodyEl.querySelector('#mp-name-in') as HTMLInputElement | null;
          const roomEl = this.mpBodyEl.querySelector('#mp-room-in') as HTMLInputElement | null;
          callbacks.onMpUpdateProfile?.(nameEl?.value ?? 'GRACZ', roomEl?.value ?? 'los-santos-1');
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
    gTitle.textContent = 'LS CUSTOMS — WARSZTAT TUNINGOWY';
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
      else if (act === 'nitroflame') callbacks.onGarageNitroFlame(Number(val));
      else if (act === 'engine') callbacks.onGarageUpgradeEngine();
      else if (act === 'turbo') callbacks.onGarageUpgradeTurbo();
      else if (act === 'nitro') callbacks.onGarageUpgradeNitro?.();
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
      <span style="font-size:10px;font-weight:900;color:#d8b4fe;letter-spacing:0.06em;">⚡ GENERATOR MISJI GEMINI</span>
      <span style="font-size:8px;font-weight:800;color:#22d3ee;background:rgba(34,211,238,0.12);border:1px solid rgba(34,211,238,0.35);padding:1px 5px;border-radius:4px;">LIVE DISPATCH</span>
    `;

    const aiKindRow = document.createElement('div');
    aiKindRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:3px;';
    const aiKindDefs: Array<{ id: GameHud['aiGenKind']; label: string }> = [
      { id: 'any', label: 'LOSOWY' },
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
      { id: 'street', label: 'STREET ($)', col: '#5ee68a' },
      { id: 'pro', label: 'PRO ($$)', col: '#38bdf8' },
      { id: 'legendary', label: 'LEGENDARY ($$$)', col: '#f472b6' },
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

    const aiPromptRow = document.createElement('div');
    aiPromptRow.style.cssText = 'display:flex;gap:4px;';
    this.aiGenInputEl = document.createElement('input');
    this.aiGenInputEl.type = 'text';
    this.aiGenInputEl.maxLength = 100;
    this.aiGenInputEl.placeholder = 'Motyw (np. napad na konwój, wyścig nocny, ekspres dostawa)...';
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
    this.aiGenBtn.textContent = 'GENERUJ';
    this.aiGenBtn.style.cssText = `
      padding: 5px 9px;
      border-radius: 5px;
      border: none;
      background: linear-gradient(135deg, #a855f7, #ec4899);
      color: #ffffff;
      font-size: 9.5px;
      font-weight: 900;
      letter-spacing: 0.05em;
      cursor: pointer;
      flex-shrink: 0;
    `;
    aiPromptRow.append(this.aiGenInputEl, this.aiGenBtn);

    this.aiGenStatusEl = document.createElement('div');
    this.aiGenStatusEl.style.cssText = 'display:none;font-size:9.5px;line-height:1.35;border-radius:5px;padding:5px 7px;';

    const triggerGenerate = async () => {
      if (this.aiGenBusy || !callbacks.onGenerateGeminiMission) return;
      this.aiGenBusy = true;
      this.aiGenBtn.disabled = true;
      this.aiGenBtn.style.opacity = '0.6';
      this.aiGenBtn.textContent = '...';
      this.aiGenStatusEl.style.display = 'block';
      this.aiGenStatusEl.style.background = 'rgba(168, 85, 247, 0.16)';
      this.aiGenStatusEl.style.border = '1px solid rgba(168, 85, 247, 0.45)';
      this.aiGenStatusEl.style.color = '#e9d5ff';
      this.aiGenStatusEl.textContent = 'Generowanie unikalnego kontraktu przez Gemini...';
      try {
        const res = await callbacks.onGenerateGeminiMission({
          kind: this.aiGenKind,
          difficulty: this.aiGenDiff,
          themeHint: this.aiGenInputEl.value.trim(),
        });
        const escHtml = (val: string) =>
          val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        if (!res.ok) {
          this.aiGenStatusEl.style.background = 'rgba(239, 68, 68, 0.16)';
          this.aiGenStatusEl.style.border = '1px solid rgba(239, 68, 68, 0.5)';
          this.aiGenStatusEl.style.color = '#fecaca';
          this.aiGenStatusEl.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span>${escHtml(res.error ?? 'Nie udało się wygenerować misji.')}</span>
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
          const kindLabels: Record<string, string> = {
            heist: 'NAPAD',
            race: 'WYŚCIG',
            delivery: 'DOSTAWA',
            assassination: 'ZLECENIE',
            getaway: 'UCIECZKA',
          };
          const kindLabel = kindLabels[res.kind ?? ''] ?? 'MISJA';
          const titleLabel = escHtml(res.title ?? 'Nowy kontrakt');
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
              <span>✓ [${kindLabel}] ${titleLabel}${rewardLabel}${multLabel}</span>
              ${res.contractId ? `<button type="button" data-aiaccept="${escHtml(res.contractId)}" style="padding:3px 7px;border-radius:4px;border:none;background:#22c55e;color:#052e16;font-size:8.5px;font-weight:900;cursor:pointer;flex-shrink:0;">START</button>` : ''}
            </div>`;
        }
      } finally {
        this.aiGenBusy = false;
        this.aiGenBtn.disabled = false;
        this.aiGenBtn.style.opacity = '1';
        this.aiGenBtn.textContent = 'GENERUJ';
      }
    };
    this.aiGenBtn.addEventListener('click', () => {
      void triggerGenerate();
    });
    this.aiGenInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void triggerGenerate();
      }
    });
    this.aiGenStatusEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('button[data-airetry]')) {
        void triggerGenerate();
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

    aiBox.append(aiHead, aiKindRow, aiDiffRow, aiPromptRow, this.aiGenStatusEl);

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
      <span style="font-size:8.5px;font-weight:800;color:#5ee68a;">5G • SZYFR</span>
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
          : `📞 Szyfrowane połączenie z ${opts.fixerId ? opts.fixerId.toUpperCase() : 'FIXEREM'} (Gemini AI)...`;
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
              <span>${res.error ?? 'Błąd połączenia z fixerem.'}</span>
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
              ${res.contractId ? `<button type="button" data-phaccept="${res.contractId}" style="padding:3px 8px;border-radius:5px;border:none;background:#22c55e;color:#052e16;font-size:8.5px;font-weight:900;cursor:pointer;flex-shrink:0;">ODBIERZ</button>` : ''}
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
      background: rgba(12, 16, 24, 0.88);
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 10px;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.48);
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
    this.radioGenreEl.style.cssText = 'font-size: 9px; font-weight: 700; color: #9ab0c9; letter-spacing: 0.06em; flex-shrink: 0;';
    this.radioGenreEl.textContent = 'SYNTHWAVE';
    radioLeft.style.cursor = 'pointer';
    radioLeft.title = 'Open Vice City Radio selector [Y]';
    radioLeft.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleRadioWheel();
    });
    radioLeft.append(this.radioDot, this.radioStationEl);

    const radioTopRight = document.createElement('div');
    radioTopRight.style.cssText = 'display: flex; align-items: center; gap: 7px; flex-shrink: 0;';
    const sigWrap = document.createElement('div');
    sigWrap.title = 'FM Signal Strength';
    sigWrap.style.cssText = 'display: flex; align-items: flex-end; gap: 1.5px; height: 10px;';
    for (let i = 0; i < 4; i++) {
      const sd = document.createElement('div');
      sd.style.cssText = `width: 2.5px; height: ${3 + i * 2}px; border-radius: 1px; background: #5ee68a;`;
      this.radioSignalDots.push(sd);
      sigWrap.appendChild(sd);
    }
    const eqWrap = document.createElement('div');
    eqWrap.style.cssText = 'display: flex; align-items: flex-end; gap: 2px; height: 12px; flex-shrink: 0;';
    for (let i = 0; i < 4; i++) {
      const bar = document.createElement('div');
      bar.style.cssText = 'width: 3px; height: 3px; border-radius: 1.5px; background: #ff5ec4; transition: height 0.06s linear;';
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
    this.radioTrackEl.textContent = 'Sunset Highway';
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
    this.radioMiniVolSlider.title = 'Radio volume';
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
    this.radioSpatialPillBtn.title = 'Przełącz tryb przestrzenny 3D (Słuchawki pieszo / Dźwięk z zaparkowanego auta)';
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
      'Otwórz pełny tuner FM, Synthwave/Hip-Hop i listę utworów [Y]',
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

    this.radioWrap.append(radioTop, presetRow, radioMid, this.radioTrackPillsEl, radioFoot, miniVolRow, this.radioDjTickerEl);
    this.radioWrap.style.width = '306px';
    this.radioWrap.title = 'Kółko myszy: strojenie FM • [Q]/[[]/[]] stacja • [T] zmiana utworu • [Y] pełny tuner';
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
    const scScanBtn = makeScBtn('SKAN', 'Wyślij meldunek lokalizacji dyspozytora', callbacks.onScannerCheckIn);
    this.scannerVoiceBtn = makeScBtn('🎙', 'Włącz/wycisz głos dyspozytora', callbacks.onScannerToggleVoice);
    this.scannerPwrBtn = makeScBtn('WŁ.', 'Przełącz zasilanie skanera', callbacks.onScannerToggle);
    this.scannerExpandBtn = makeScBtn('▾', 'Expand/collapse dispatch log [N]', () => this.toggleScannerExpanded());
    scBtns.append(scScanBtn, this.scannerVoiceBtn, this.scannerPwrBtn, this.scannerExpandBtn);
    scTop.append(scLeft, scBtns);

    this.scannerWaveCanvas = document.createElement('canvas');
    this.scannerWaveCanvas.width = 258;
    this.scannerWaveCanvas.height = 24;
    this.scannerWaveCanvas.style.cssText = 'width:100%;height:24px;border-radius:4px;background:rgba(2,6,14,0.75);border:1px solid rgba(56,189,248,0.18);display:block;';
    this.scannerWaveCtx = this.scannerWaveCanvas.getContext('2d')!;

    this.scannerActiveEl = document.createElement('div');
    this.scannerActiveEl.style.cssText = 'font-size:9px;font-weight:700;color:#cbd5e1;line-height:1.3;min-height:12px;';
    this.scannerActiveEl.textContent = 'DISPATCH: Monitoring Los Santos channels.';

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
      <div style="font-size:9.5px;font-weight:700;color:#ffbe3b;letter-spacing:0.08em;">TACTICAL ATTACHMENTS &amp; ARMORY</div>`;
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
    this.radioOnAirPill.textContent = '● NA ŻYWO';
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
    this.radioWheelSpatialPill.textContent = '3D SPATIAL';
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
          if (!curSt || curSt.genreGroup !== grp.id) {
            const firstMatch = RADIO_STATIONS.findIndex((s) => s.genreGroup === grp.id);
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
    this.radioPortableBtn.textContent = '🎧 PORTABLE';
    this.radioPortableBtn.title = 'Keep playing radio outside vehicles';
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
    rClose.title = 'Close [Y / ESC]';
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
      lbl.innerHTML = `<div style="font-size:6.5px;font-weight:900;color:${st.color};letter-spacing:0.05em;margin-bottom:1px;">${st.frequency}</div>
        <div style="font-size:6.8px;font-weight:900;color:#fff;letter-spacing:0.02em;line-height:1.1;">${st.name}</div>
        <div style="font-size:6px;font-weight:700;color:#94a3b8;margin-top:1px;">${st.genre}</div>`;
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
    specWrap.style.cssText = 'display:flex;align-items:flex-end;justify-content:center;gap:2.5px;height:20px;margin-top:3px;';
    for (let i = 0; i < 10; i++) {
      const sb = document.createElement('div');
      sb.style.cssText = 'width:4px;height:3px;border-radius:2px;background:#ff5ec4;transition:height 0.06s linear;';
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
    this.radioDeckGenre.style.cssText = 'font-size:9px;font-weight:800;padding:1px 6px;border-radius:4px;background:rgba(255,255,255,0.08);color:#e2e8f0;letter-spacing:0.06em;';
    this.radioDeckBpm = document.createElement('span');
    this.radioDeckBpm.style.cssText = 'font-size:9px;font-weight:700;color:#94a3b8;';
    deckMeta.append(this.radioDeckFreq, this.radioDeckGenre, this.radioDeckBpm);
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
    this.radioDeckTabBtn.textContent = '🎛 MIX STUDIO';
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
    this.radioDjSpeakBtn.title = 'Play DJ voice snippet [D]';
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
    volIcon.textContent = 'VOL';
    volIcon.title = 'Mute / unmute radio';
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
      gap: 5px;
      font-size: 22px;
      line-height: 1;
      text-shadow: 0 2px 6px rgba(0,0,0,0.85);
    `;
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
    this.wantedBarLabel.textContent = 'POŚCIG LSPD';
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
      width: 240px;
      background: rgba(12, 16, 24, 0.92);
      border: 1px solid rgba(255, 202, 58, 0.45);
      border-radius: 8px;
      padding: 8px 10px;
      pointer-events: auto;
      box-shadow: 0 6px 20px rgba(0,0,0,0.48);
    `;
    const mHead = document.createElement('div');
    mHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;';
    this.missionTitleEl = document.createElement('div');
    this.missionTitleEl.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:0.06em;color:#ffd23f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    const mCancel = this.makeMiniBtn('✕', callbacks.onCancelContract);
    mCancel.title = 'Anuluj kontrakt';
    mCancel.style.padding = '1px 5px';
    mCancel.style.fontSize = '9px';
    mHead.append(this.missionTitleEl, mCancel);
    this.missionObjEl = document.createElement('div');
    this.missionObjEl.style.cssText = 'font-size:11px;font-weight:600;color:#eef2f7;margin-top:3px;line-height:1.28;';
    this.missionStagesEl = document.createElement('div');
    this.missionStagesEl.style.cssText = 'display:none;flex-direction:column;gap:2px;margin-top:6px;padding-top:5px;border-top:1px solid rgba(255,255,255,0.1);';
    this.missionMetaEl = document.createElement('div');
    this.missionMetaEl.style.cssText = 'font-size:11px;font-weight:800;color:#5ee68a;margin-top:4px;font-variant-numeric:tabular-nums;';
    const [mTrack, mFill] = this.makeBar('#ff42cb', '#2a1830', 5);
    this.missionBarWrap = mTrack;
    this.missionBarFill = mFill;
    this.missionBarWrap.style.marginTop = '5px';
    this.missionBarWrap.style.display = 'none';
    this.missionCard.append(mHead, this.missionObjEl, this.missionStagesEl, this.missionMetaEl, this.missionBarWrap);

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

    topRight.append(this.starsEl, this.cashEl, barsBox, this.stuntBadgeEl, this.wantedBarWrap, this.missionCard);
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
    const mpHeistBar = document.createElement('div');
    mpHeistBar.style.cssText = 'height:5px;border-radius:3px;background:#1a2232;overflow:hidden;margin-top:5px;';
    this.mpHeistPillFill = document.createElement('div');
    this.mpHeistPillFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#ffcf48,#3dff9e);';
    mpHeistBar.appendChild(this.mpHeistPillFill);
    this.mpHeistPill.append(this.mpHeistPillTitle, this.mpHeistPillSub, mpHeistBar);
    this.root.appendChild(this.mpHeistPill);

    // BOTTOM-LEFT: Interactive Circular Radar Minimap (street names, compass ring, mission blips & GPS routing)
    this.mapShell = document.createElement('div');
    this.mapShell.style.cssText = `
      position: absolute;
      bottom: 14px;
      left: 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      pointer-events: none;
    `;

    this.mapGpsEl = document.createElement('div');
    this.mapGpsEl.style.cssText = `
      display: none;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #ffca3a;
      background: rgba(10, 14, 22, 0.9);
      border: 1px solid rgba(255, 202, 58, 0.55);
      padding: 2px 9px;
      border-radius: 999px;
      white-space: nowrap;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.55);
      font-variant-numeric: tabular-nums;
    `;

    this.mapWrap = document.createElement('div');
    this.mapWrap.style.cssText = `
      position: relative;
      width: 188px;
      height: 188px;
      border-radius: 50%;
      overflow: hidden;
      border: 3px solid rgba(255, 94, 196, 0.92);
      box-shadow: 0 0 0 2px rgba(14, 10, 26, 0.94), 0 0 18px rgba(255, 46, 166, 0.34), 0 0 26px rgba(29, 242, 255, 0.22), 0 8px 26px rgba(0, 0, 0, 0.74), inset 0 0 22px rgba(16, 6, 30, 0.65);
      background: #1b162e;
      pointer-events: auto;
      cursor: pointer;
      transition: width 0.18s ease, height 0.18s ease, border-radius 0.18s ease;
    `;
    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.width = 360;
    this.minimapCanvas.height = 360;
    this.minimapCanvas.style.cssText = 'width: 100%; height: 100%; display: block;';
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.mapWrap.append(this.minimapCanvas);

    this.mapHintEl = document.createElement('div');
    this.mapHintEl.textContent = 'RADAR [M] • SCROLL: ZOOM';
    this.mapHintEl.style.cssText = `
      font-size: 7.5px;
      font-weight: 900;
      letter-spacing: 0.1em;
      color: #6ff5ff;
      background: rgba(14, 10, 26, 0.88);
      border: 1px solid rgba(29, 242, 255, 0.34);
      padding: 1.5px 7px;
      border-radius: 4px;
      white-space: nowrap;
      pointer-events: none;
    `;

    this.mapStreetEl = document.createElement('div');
    this.mapStreetEl.textContent = 'OCEAN DRIVE • VICE BEACH';
    this.mapStreetEl.style.cssText = `
      font-size: 9.5px;
      font-weight: 900;
      letter-spacing: 0.08em;
      color: #ffe3f4;
      text-shadow: 0 0 8px rgba(255, 94, 196, 0.55);
      background: rgba(14, 10, 26, 0.90);
      border: 1px solid rgba(255, 94, 196, 0.38);
      padding: 2px 10px;
      border-radius: 6px;
      white-space: nowrap;
      box-shadow: 0 0 12px rgba(255, 46, 166, 0.16), 0 3px 10px rgba(0, 0, 0, 0.52);
    `;

    this.mapRadarStatusEl = document.createElement('div');
    this.mapRadarStatusEl.textContent = 'AUTA: 0 • LSPD: 0';
    this.mapRadarStatusEl.style.cssText = `
      font-size: 8px;
      font-weight: 900;
      letter-spacing: 0.08em;
      color: #c8faff;
      background: rgba(10, 14, 26, 0.88);
      border: 1px solid rgba(29, 242, 255, 0.34);
      padding: 1.5px 8px;
      border-radius: 5px;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      pointer-events: none;
    `;

    const mapLegendEl = document.createElement('div');
    mapLegendEl.style.cssText = `
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 7.5px;
      font-weight: 900;
      letter-spacing: 0.08em;
      color: #d8d0f2;
      background: rgba(12, 8, 22, 0.80);
      border: 1px solid rgba(29, 242, 255, 0.24);
      padding: 1.5px 8px;
      border-radius: 5px;
      white-space: nowrap;
      pointer-events: none;
    `;
    const legendItems: Array<[string, string]> = [
      ['#1df2ff', '▲ TY'],
      ['#c8faff', '■ AUTA'],
      ['#ff4055', '▲ LSPD'],
      ['#ffe066', '■ PARK'],
      ['#ff9f1c', '◆ CEL'],
    ];
    for (const [col, txt] of legendItems) {
      const sp = document.createElement('span');
      sp.textContent = txt;
      sp.style.color = col;
      sp.style.textShadow = `0 0 6px ${col}66`;
      mapLegendEl.appendChild(sp);
    }

    this.mapShell.append(this.mapGpsEl, this.mapWrap, this.mapStreetEl, this.mapRadarStatusEl, mapLegendEl, this.mapHintEl);

    this.mapWrap.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.mapExpanded) {
        this.toggleMapExpanded();
        return;
      }
      // Inside expanded north-up tactical radar: snap to mission blip or drop/clear GPS waypoint!
      const s = this.lastSnapshot;
      if (!s) return;
      const rect = this.mapWrap.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const nz = (e.clientY - rect.top) / rect.height - 0.5;
      const worldSpan = 360 / (this.mapZoom * (this.mapExpanded ? 0.38 : 1.62));
      const wx = s.playerX + nx * worldSpan;
      const wz = s.playerZ + nz * worldSpan;

      // Snap cleanly onto nearby mission marker when clicked directly
      for (const mc of s.missionContracts) {
        if (Math.hypot(mc.startX - wx, mc.startZ - wz) < 22) {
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
      if (s.waypoint && Math.hypot(s.waypoint.x - wx, s.waypoint.z - wz) < 20) {
        callbacks.onSetWaypoint(null);
      } else {
        callbacks.onSetWaypoint({ x: wx, z: wz });
      }
    });
    this.mapWrap.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.toggleMapExpanded();
    });
    this.mapWrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.mapZoom = Math.max(0.18, Math.min(1.8, this.mapZoom - e.deltaY * 0.0008));
    }, { passive: false });
    this.root.appendChild(this.mapShell);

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

    // Weapon Inventory Bar (bottom-right, right above speedometer!)
    this.weaponWrap = document.createElement('div');
    this.weaponWrap.style.cssText = `
      position: absolute;
      bottom: 184px;
      right: 14px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      background: rgba(12, 16, 24, 0.86);
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 10px;
      padding: 7px 9px;
      min-width: 296px;
      max-width: 406px;
      pointer-events: auto;
      box-shadow: 0 6px 20px rgba(0,0,0,0.45);
    `;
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
    this.ammoEl = document.createElement('div');
    this.ammoEl.style.cssText = `font-size:11px;font-weight:800;color:#ffca3a;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
    this.ammoEl.textContent = 'PIĘŚCI';
    const wActWrap = document.createElement('div');
    wActWrap.style.cssText = 'display:flex;gap:4px;align-items:center;flex-shrink:0;';
    const swapBtn = document.createElement('button');
    this.quickSwapBtn = swapBtn;
    swapBtn.textContent = '⇄ [`]';
    swapBtn.title = 'Szybka zmiana na poprzednią broń [` / ŚPM]';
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
    wheelBtn.textContent = '3D [TAB]';
    wheelBtn.title = 'Otwórz interaktywne koło broni 3D [TAB]';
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
    wheelBtn.textContent = 'KOŁO [TAB]';
    wheelBtn.title = 'Koło wyboru broni [TAB] (Pistolet, SMG, RPG-7)';
    wheelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      (e.currentTarget as HTMLButtonElement | null)?.blur();
      this.toggleWeaponWheel();
    });
    const relBtn = document.createElement('button');
    relBtn.textContent = 'R';
    relBtn.title = 'Przeładuj / Uzupełnij [R]';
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
    ammoRow.append(this.ammoEl, wActWrap);
    const [rTrack, rFill] = this.makeBar('#ffca3a', '#1e2736', 4);
    this.reloadTrack = rTrack;
    this.reloadFill = rFill;
    this.reloadTrack.style.display = 'none';
    this.weaponWrap.append(wRow, ammoRow, this.reloadTrack);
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
    wheelModeBadge.textContent = 'ARSENAŁ PIESZO • PISTOLET • SMG • RPG-7 • KIJ';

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
      { label: 'DRIVE-BY', ids: ['pistol', 'smg', 'grenade'] },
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
    moveLeftBtn.title = 'Przesuń wybraną broń w lewo na kole';
    moveLeftBtn.style.cssText = 'margin-left:auto;font-size:9px;font-weight:900;padding:2px 7px;border-radius:4px;border:1px solid rgba(56,189,248,0.5);background:rgba(56,189,248,0.14);color:#7dd3fc;cursor:pointer;';
    moveLeftBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.moveHoveredWheelSlot(-1);
    });
    const moveRightBtn = document.createElement('button');
    moveRightBtn.textContent = '►';
    moveRightBtn.title = 'Przesuń wybraną broń w prawo na kole';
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
    resetWheelBtn.textContent = 'RESET';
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
      dbBadge.textContent = isDriveBy ? 'DRIVE-BY' : 'PIESZO';
      this.wheelAmmoEls[spec.id] = ammoTxt;
      this.wheelAmmoFills[spec.id] = ammoBarFill;
      this.wheelDriveByBadges[spec.id] = dbBadge;
      this.wheelCards[spec.id] = card;
      card.append(catTag, lbl, ammoTxt, ammoBarTrack, dbBadge);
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
      { label: 'PISTOL [4]', wid: 'pistol', accent: '#ffca3a' },
      { label: 'SMG [5]', wid: 'smg', accent: '#ffca3a' },
      { label: 'SHOTGUN [6]', wid: 'shotgun', accent: '#ff9f43' },
      { label: 'RIFLE [7]', wid: 'rifle', accent: '#ff9f43' },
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
    this.wheelQuickSwapBtn.textContent = '⇄ SWAP [`]';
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
    previewSfxBtn.textContent = '🔊 TEST AUDIO';
    previewSfxBtn.title = 'Odsłuchaj dźwięk wybranej broni';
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
    reloadWheelBtn.textContent = '↻ RELOAD [R]';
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
    equipBtn.textContent = 'EQUIP [ENTER]';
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
    const [dmgRow, dmgFill, dmgVal] = makeStatLine('DMG', '#ff6b6b');
    const [rateRow, rateFill, rateVal] = makeStatLine('ROF', '#ffca3a');
    const [rngRow, rngFill, rngVal] = makeStatLine('RNG', '#3ec6ff');
    this.wheelStatDmg = dmgFill;
    this.wheelStatRate = rateFill;
    this.wheelStatRng = rngFill;
    this.wheelStatDmgVal = dmgVal;
    this.wheelStatRateVal = rateVal;
    this.wheelStatRngVal = rngVal;
    statsRow.append(dmgRow, rateRow, rngRow);

    const wheelHint = document.createElement('div');
    wheelHint.textContent = 'PRZYTRZYMAJ / STUKNIJ [TAB] • SCROLL / WASD / [1–9] • KLIK LUB PUŚĆ [TAB] • [`] SWAP • [R] PRZEŁADUJ';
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
    this.speedWrap.append(speedTop, this.carNameEl, rpmTrack, nitroLabel, nRow);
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
    bustTitle.textContent = 'POLICJA CIĘ ZATRZYMUJE!';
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
    hLbl.textContent = 'TEMPERATURA WIERTŁA ([R]/[E] CHŁODŹ)';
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
    hints.textContent = 'WASD Ruch • E/F Wsiądź/Wyjdź • 1-8 / TAB Broń • C Kamera (1P/3P) • LPM Strzał • PPM / X Namierzanie • R Przeładuj • Q Radio • M Mapa';
    bottomCenter.append(this.promptEl, hints);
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
    this.cinemaTag.style.cssText = `
      position: fixed;
      right: 22px;
      bottom: calc(7.2vh + 10px);
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.16em;
      color: #ffd23f;
      background: rgba(8, 12, 18, 0.78);
      border: 1px solid rgba(255, 210, 63, 0.45);
      padding: 4px 10px;
      border-radius: 4px;
      opacity: 0;
      transition: opacity 0.25s ease;
      pointer-events: none;
      z-index: 45;
    `;
    this.root.append(this.cinemaTop, this.cinemaBot, this.cinemaTag);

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
    heroEyebrow.textContent = 'GRAND THEFT XR • MIASTO NEONÓW 1986';
    heroEyebrow.style.cssText = 'font-size:11px;font-weight:900;letter-spacing:0.22em;color:#ff5ec4;text-shadow:0 0 12px rgba(255,94,196,0.75), 0 2px 10px rgba(0,0,0,0.9);';
    this.charHeroTitle = document.createElement('div');
    this.charHeroTitle.style.cssText = 'font-size:48px;font-weight:900;line-height:0.95;letter-spacing:0.06em;color:#fff;text-shadow:0 0 18px rgba(255,154,60,0.45), 0 6px 24px rgba(0,0,0,0.85);';
    this.charHeroSub = document.createElement('div');
    this.charHeroSub.style.cssText = 'font-size:14px;font-weight:600;color:#dbe7f7;text-shadow:0 2px 10px rgba(0,0,0,0.9);margin-top:2px;';
    const dragHint = document.createElement('div');
    dragHint.textContent = 'Przeciągnij myszką, aby obrócić podgląd postaci';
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
      { id: 'street', label: 'STREET' },
      { id: 'jacket', label: 'KURTKA' },
      { id: 'vest', label: 'KAMIZ.' },
      { id: 'suit', label: 'GARN.' },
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
      { id: 'fedora', label: 'FEDORA' },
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
      { id: 'slim', label: 'SMUKŁA' },
      { id: 'standard', label: 'STANDARD' },
      { id: 'heavy', label: 'DUŻA' },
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

    const showBars = !isSelect && !!s.cinematicBars;
    this.cinemaTop.style.transform = showBars ? 'translateY(0)' : 'translateY(-100%)';
    this.cinemaBot.style.transform = showBars ? 'translateY(0)' : 'translateY(100%)';
    if (showBars && s.cinematicLabel) {
      this.cinemaTag.textContent = s.cinematicLabel;
      this.cinemaTag.style.opacity = '1';
      this.cinemaTag.style.borderColor = s.slowMoActive ? 'rgba(62,198,255,0.65)' : 'rgba(255,210,63,0.45)';
      this.cinemaTag.style.color = s.slowMoActive ? '#67d6ff' : '#ffd23f';
    } else {
      this.cinemaTag.style.opacity = '0';
    }
    if (isSelect) return;

    // Wanted stars with crisp glow & alternating red/blue flash pulse while evading
    const starsHtml: string[] = [];
    const nowMsStars = performance.now();
    const flashBlue = Math.floor(nowMsStars / 155) % 2 === 0;
    const evadeBlink = Math.floor(nowMsStars / 240) % 2 === 0;
    const pulseScale = s.wantedLevel > 0 ? 1 + Math.sin(nowMsStars * 0.012) * 0.075 : 1;
    const curHeat = s.crimeHeat ?? 0;
    for (let i = 1; i <= 5; i++) {
      let col = 'rgba(255,255,255,0.18)';
      let shadow = 'none';
      let extra = '';
      if (i <= s.wantedLevel) {
        if (s.wantedFlashing) {
          col = evadeBlink ? '#ffd23f' : 'rgba(255, 210, 63, 0.28)';
          shadow = evadeBlink ? '0 0 8px rgba(255,210,63,0.72), 0 1px 2px rgba(0,0,0,0.85)' : 'none';
          extra = `display:inline-block;transform:scale(${pulseScale.toFixed(3)});`;
        } else {
          col = flashBlue ? '#48a6ff' : '#ff4040';
          shadow = flashBlue
            ? '0 0 11px rgba(72,166,255,0.92), 0 0 2px #fff'
            : '0 0 11px rgba(255,64,64,0.92), 0 0 2px #fff';
          extra = `display:inline-block;transform:scale(${pulseScale.toFixed(3)});`;
        }
      } else if (i === s.wantedLevel + 1 && curHeat > 15) {
        const alpha = (0.25 + (curHeat / 100) * 0.45).toFixed(2);
        col = `rgba(255, 168, 56, ${alpha})`;
      }
      starsHtml.push(`<span style="color:${col};text-shadow:${shadow};${extra}">★</span>`);
    }
    this.starsEl.innerHTML = starsHtml.join('');

    this.cashEl.textContent = `$${Math.floor(s.cash).toLocaleString('en-US')}`;
    this.healthFill.style.width = `${Math.max(0, Math.min(100, (s.health / s.maxHealth) * 100))}%`;
    this.healthFill.style.background = s.health < 30 ? '#ff4747' : '#3ad167';
    this.armorFill.style.width = `${Math.max(0, Math.min(100, s.armor))}%`;

    // Wanted Pursuit Status & Crime Heat / Evasion Card
    if (s.mode === 'playing' && (s.wantedLevel > 0 || curHeat >= 18)) {
      this.wantedBarWrap.style.display = 'block';
      const tierLabels = [
        'RYZYKO POŚCIGU',
        '★ PATROL LSPD',
        '★★ BLOKADY DROGOWE',
        '★★★ KOLCZATKI & ŚMIGŁOWIEC',
        '★★★★ CIĘŻKIE BLOKADY SWAT',
        '★★★★★ PEŁNA OBŁAWA',
      ];
      this.wantedBarLabel.textContent = tierLabels[Math.min(5, Math.max(0, s.wantedLevel))];
      if (s.wantedLevel === 0) {
        this.wantedBarWrap.style.borderColor = 'rgba(255, 173, 66, 0.45)';
        this.wantedBarLabel.style.color = '#ffbe3b';
        this.wantedBadgeEl.textContent = 'OSTRZEŻENIE LSPD';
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
        this.wantedBadgeEl.textContent = 'GUBISZ POŚCIG...';
        this.wantedBadgeEl.style.color = '#7dd3fc';
        this.wantedBadgeEl.style.background = 'rgba(56, 189, 248, 0.18)';
        this.wantedBadgeEl.style.borderColor = 'rgba(56, 189, 248, 0.5)';
        const units = `🚓 ${s.wantedCruiserCount ?? 0}  •  🚧 ${s.wantedRoadblockCount ?? 0}  •  🚁 ${s.wantedHeliCount ?? 0}`;
        this.wantedUnitsEl.textContent = `${units} • ${s.wantedTacticalNote ?? 'Ukryj się poza strefą'}`;
        this.wantedBarFill.style.background = '#56c8ff';
        this.wantedBarFill.style.width = `${Math.min(100, Math.max(4, s.evadeProgress * 100))}%`;
      } else {
        const spottedCol = s.wantedSpotted ? '#ff4d5a' : '#ff9f43';
        this.wantedBarWrap.style.borderColor = `${spottedCol}77`;
        this.wantedBarLabel.style.color = '#fca5a5';
        this.wantedBadgeEl.textContent = s.wantedSpotted ? 'NAMIERZONY' : 'POSZUKIWANY';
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
        this.driftBadgeEl.textContent = `+${s.driftBanked} DRIFT BOOST!`;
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
    } else {
      this.speedWrap.style.opacity = '0.35';
      this.speedNum.textContent = '—';
      this.gearEl.textContent = '';
      this.carNameEl.textContent = 'PIESZO';
      this.rpmFill.style.width = '0%';
      this.rpmFill.style.boxShadow = 'none';
      this.nitroFill.style.width = '0%';
      this.driftBadgeEl.style.display = 'none';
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

    // Turf war capture / defense bar
    if (s.activeTurfWar && s.mode === 'playing') {
      const tw = s.activeTurfWar;
      const pct = Math.round(tw.progress * 100);
      this.turfWarWrap.style.display = 'flex';
      this.turfWarWrap.style.borderColor = tw.underAttack ? '#ff2e44' : tw.color;
      this.turfWarTitleEl.textContent = tw.underAttack
        ? `OBRONA: ${tw.name} (${tw.faction})!`
        : `WOJNA: ${tw.name} (${tw.faction})`;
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
        ? 'BROŃ TERYTORIUM, ABY ZACHOWAĆ PERK I HARACZ!'
        : `PERK: ${tw.perkLabel ?? ''}  •  ZRZUT: ${dropName}  •  +$${(tw.reward ?? 0).toLocaleString('en-US')}`;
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
        const spotTxt = s.heliSpotlightOn ? 'REFLEKTOR: WŁ.' : 'REFLEKTOR: WYŁ.';
        const ap = s.aerialPursuit;
        if (ap && ap.active) {
          const pct = Math.round(ap.lockProgress * 100);
          const lockLabel = ap.lockedOn ? `NAMIERZANIE ${pct}%` : `SZUKAJ CELU (${pct}%)`;
          this.skyBadgeEl.textContent = `${s.inPoliceHeli ? 'POLICE AIR' : 'MAVERICK'} • ${alt}m • ${ap.targetName} ${ap.distM}m • ${lockLabel} • ${ap.timeLeft}s  |  [L] ${spotTxt} • [O] ANULUJ`;
          this.skyBadgeEl.style.borderColor = ap.lockedOn ? 'rgba(255, 107, 53, 0.9)' : 'rgba(56, 189, 248, 0.8)';
          this.skyBadgeEl.style.color = ap.lockedOn ? '#ffb385' : '#9ee8ff';
        } else {
          this.skyBadgeEl.textContent = `${s.inPoliceHeli ? 'POLICE AIR UNIT' : 'MAVERICK'} • ${alt}m  |  [L] ${spotTxt} • [O] POŚCIG POWIETRZNY • [F] SPADOCHRON`;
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
        this.skyBadgeEl.textContent = `HELIPORT • ${alt}m${chuteLabel}`;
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
      this.scannerPwrBtn.textContent = sc.enabled ? 'WŁ.' : 'WYŁ.';
      this.scannerPwrBtn.style.color = sc.enabled ? '#5ee68a' : '#94a3b8';
      this.scannerVoiceBtn.textContent = sc.voiceEnabled ? '🎙' : '🔇';
      this.scannerVoiceBtn.style.opacity = sc.voiceEnabled ? '1' : '0.5';

      this.scannerActiveEl.textContent = sc.enabled
        ? `[${sc.activeCode}] ${sc.activeCallsign}: ${sc.activeTranscript}`
        : 'SKANER WYŁĄCZONY';
      this.scannerActiveEl.style.color = sc.transmitting ? '#f8fafc' : '#94a3b8';

      // Draw live radio oscilloscope waveform
      const wCtx = this.scannerWaveCtx;
      const cw = this.scannerWaveCanvas.width;
      const ch = this.scannerWaveCanvas.height;
      wCtx.clearRect(0, 0, cw, ch);
      wCtx.strokeStyle = sc.transmitting ? statusCol : sc.enabled ? 'rgba(56,189,248,0.45)' : 'rgba(100,116,139,0.3)';
      wCtx.lineWidth = sc.transmitting ? 1.8 : 1.1;
      wCtx.beginPath();
      const wt = performance.now() * 0.018;
      const amp = sc.enabled ? (sc.transmitting ? 3.5 + sc.signalLevel * 6.5 : 1.2) : 0.3;
      for (let x = 0; x <= cw; x += 3) {
        const mod = Math.sin(x * 0.08 + wt * 1.4) * 0.6 + Math.sin(x * 0.23 - wt * 2.1) * 0.4;
        const env = Math.sin((x / cw) * Math.PI);
        const y = ch / 2 + mod * amp * env;
        if (x === 0) wCtx.moveTo(x, y);
        else wCtx.lineTo(x, y);
      }
      wCtx.stroke();

      // Auto-expand dispatch log slightly only if toggled via [N]
      this.scannerBodyEl.style.display = this.scannerExpanded ? 'flex' : 'none';
      this.scannerExpandBtn.textContent = this.scannerExpanded ? '▴' : '▾';
      if (this.scannerExpanded) {
        this.scannerUnitsEl.textContent = `UNITS: ${sc.policeCount}  •  AIR: ${sc.heliCount}  •  BLOCKS: ${sc.roadblockCount}`;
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
        : `AIR TIME • ${sp.camAngleLabel}`;
      this.stuntPopupTitle.style.color = col;
      this.stuntPopupTitle.style.textShadow = `0 0 12px ${col}70`;
      this.stuntPopupSub.textContent = sp.landed
        ? sp.isUnique
          ? `★ UNIQUE STUNT BONUS  •  ${sp.flipLabel || 'CLEAN LANDING'}`
          : sp.flipLabel || 'CLEAN LANDING'
        : 'W/S: FLIP  •  A/D: BARREL ROLL';
      const cell = (lbl: string, val: string, accent = '#f8fafc') =>
        `<div style="text-align:center;">
          <div style="font-size:8px;font-weight:800;letter-spacing:0.1em;color:#94a3b8;">${lbl}</div>
          <div style="font-size:13px;font-weight:900;color:${accent};font-variant-numeric:tabular-nums;">${val}</div>
        </div>`;
      const flipCount = sp.flips + sp.rolls;
      this.stuntPopupStats.innerHTML =
        cell('AIRTIME', `${sp.airtime.toFixed(1)}s`, '#67e8f9') +
        cell('DIST', `${sp.distance.toFixed(1)}m`, '#fde047') +
        cell('HEIGHT', `${sp.height.toFixed(1)}m`, '#c084fc') +
        cell('FLIPS', `${flipCount}×`, flipCount > 0 ? '#ff6ec7' : '#e2e8f0');
      this.stuntPopupReward.textContent = sp.landed
        ? `+${sp.score.toLocaleString()} PTS   •   +$${sp.cash.toLocaleString()}`
        : `EST. +${sp.score.toLocaleString()} PTS   •   +$${sp.cash.toLocaleString()}`;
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
            <button data-ammu="${a.id}" ${has ? 'disabled' : ''} style="flex-shrink:0;padding:6px 10px;border-radius:6px;font-size:10px;font-weight:900;cursor:${has ? 'default' : 'pointer'};border:1px solid ${has ? a.accent : canAfford ? '#ffbe3b' : '#475569'};background:${has ? `${a.accent}26` : canAfford ? 'rgba(255,190,59,0.2)' : 'rgba(51,65,85,0.4)'};color:${has ? a.accent : canAfford ? '#ffd97a' : '#64748b'};">${has ? 'INSTALLED' : `$${a.price}`}</button>
          </div>`;
        }).join('');
        const supplies = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:4px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.1);">
          <button data-ammu="ammo" style="padding:8px;border-radius:8px;font-size:10.5px;font-weight:900;cursor:pointer;border:1px solid rgba(255,190,59,0.55);background:rgba(255,190,59,0.14);color:#ffd97a;">REFILL ALL AMMO — $${AMMO_REFILL_PRICE}</button>
          <button data-ammu="armor" style="padding:8px;border-radius:8px;font-size:10.5px;font-weight:900;cursor:pointer;border:1px solid rgba(56,189,248,0.55);background:rgba(56,189,248,0.14);color:#7dd3fc;">BODY ARMOR 100% — $${ARMOR_VEST_PRICE}</button>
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
      top: 'GÓRA [C]',
      cinematic: 'KINOWA [C]',
    };
    this.camBtn.textContent = camNames[s.cameraMode];
    const inFirstPerson = s.cameraMode === 'fps' || s.cameraMode === 'cockpit';
    this.fpBtn.textContent = inFirstPerson ? 'WIDOK: 1P' : 'WIDOK: 3P';
    this.fpBtn.style.background = inFirstPerson ? 'rgba(38, 230, 255, 0.22)' : 'rgba(14, 18, 26, 0.86)';

    // Busted / Wasted Overlay
    if (s.mode === 'busted') {
      this.overlayEl.style.display = 'flex';
      this.overlayTitle.textContent = 'ARESZTOWANY';
      this.overlayTitle.style.color = '#48a6ff';
      this.overlaySub.textContent = `Mandat zapłacony • Napady: ${s.heistsDone} • Wynik: ${s.score}`;
    } else if (s.mode === 'wasted') {
      this.overlayEl.style.display = 'flex';
      this.overlayTitle.textContent = 'ZGON';
      this.overlayTitle.style.color = '#ff3b3b';
      this.overlaySub.textContent = `Szpital obciążył konto • Napady: ${s.heistsDone} • Wynik: ${s.score}`;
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
    if (activeCfg.kind === 'melee') {
      this.ammoEl.textContent = `${activeCfg.name} • WRĘCZ`;
      this.ammoEl.style.color = s.weapon === 'unarmed' ? '#9aa8bd' : '#ffca3a';
      this.reloadTrack.style.display = 'none';
    } else {
      const dbTag = s.inCar && s.driveByActive ? ` • DRIVE-BY [${s.driveBySide ?? 'R'}]` : s.inCar && activeCfg.driveBy ? ' • DRIVE-BY' : '';
      const unitLabel = activeCfg.id === 'grenade' ? ' GRANATY' : '';
      this.ammoEl.textContent = s.reloading
        ? `${activeCfg.id === 'grenade' ? 'UZUPEŁNIANIE' : 'PRZEŁADOWANIE'}...${dbTag}`
        : `${activeCfg.name}  ${s.ammo}/${s.magSize}${unitLabel}${dbTag}`;
      this.ammoEl.style.color = s.reloading ? '#ff9f43' : (s.ammo === 0 ? '#ff4747' : s.driveByActive ? '#5eead4' : activeCfg.kind === 'explosive' ? '#ff6b35' : '#ffca3a');
      this.reloadTrack.style.display = s.reloading ? 'block' : 'none';
      this.reloadFill.style.width = `${Math.round(s.reloadProgress * 100)}%`;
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
            ammoEl.textContent = 'ŁADOW...';
            ammoEl.style.color = '#ff9f43';
          } else if (curAmmo <= 0) {
            ammoEl.textContent = `0/${maxAmmo} PUSTO`;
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
    this.radioStationEl.textContent = !s.radioOff && sig < 0.72 ? `TUNING • ${s.radioStation}` : s.radioStation;
    this.radioFreqEl.textContent = mhzStr;
    this.radioFreqEl.style.color = s.radioColor;
    const spMode = s.radioSpatialMode ?? (s.radioActive ? 'dashboard' : s.radioPortable ? 'portable_3d' : 'off');
    this.radioGenreEl.textContent = s.radioOff
      ? s.radioGenre
      : sig < 0.72
        ? 'STATIC'
        : spMode === 'car_exterior_3d'
          ? `${s.radioGenre} • Z AUTA 3D`
          : s.radioActive
            ? `${s.radioGenre} • ${s.radioTrackIndexLabel}`
            : s.radioPortable
              ? `${s.radioGenre} • PIESZO 3D`
              : `${s.radioGenre} • [Y]`;
    this.radioTrackEl.textContent = !s.radioOff && sig < 0.45 ? 'Searching FM carrier...' : s.radioTrack;
    this.radioArtistEl.textContent = !s.radioOff && sig < 0.45 ? 'Scroll or press [-] / [+] / [Y] to lock' : s.radioArtist;
    this.radioDot.style.background = s.radioColor;
    this.radioDot.style.boxShadow = s.radioOff ? 'none' : `0 0 8px ${s.radioColor}`;
    for (let i = 0; i < this.radioSignalDots.length; i++) {
      const thresh = (i + 1) * 0.23;
      this.radioSignalDots[i].style.background = !s.radioOff && sig >= thresh ? (sig > 0.85 ? '#5ee68a' : '#ffca3a') : 'rgba(255,255,255,0.16)';
    }
    this.radioProgressFill.style.background = s.radioColor;
    this.radioProgressFill.style.width = `${Math.round(s.radioProgress * 100)}%`;

    if (spMode === 'dashboard') {
      this.radioSpatialPillBtn.textContent = '🚗 3D KABINA';
      this.radioSpatialPillBtn.style.borderColor = 'rgba(56, 189, 248, 0.55)';
      this.radioSpatialPillBtn.style.background = 'rgba(56, 189, 248, 0.16)';
      this.radioSpatialPillBtn.style.color = '#7dd3fc';
    } else if (spMode === 'car_exterior_3d') {
      this.radioSpatialPillBtn.textContent = s.radioSpatialHint || '🔊 Z AUTA 3D';
      this.radioSpatialPillBtn.style.borderColor = 'rgba(255, 202, 58, 0.65)';
      this.radioSpatialPillBtn.style.background = 'rgba(255, 202, 58, 0.18)';
      this.radioSpatialPillBtn.style.color = '#ffe066';
    } else if (s.radioPortable) {
      this.radioSpatialPillBtn.textContent = '🎧 3D PIESZO';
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
    const eqMult = (s.radioActive || s.radioPortable) && !s.radioOff && !s.muted ? s.radioBeat * Math.max(0.2, sig) : 0;
    const tNow = performance.now() * 0.012;
    for (let i = 0; i < this.radioEqBars.length; i++) {
      const bar = this.radioEqBars[i];
      bar.style.background = s.radioColor;
      const wave = 0.5 + 0.5 * Math.sin(tNow + i * 1.4);
      const h = eqMult > 0.04 ? Math.max(3, Math.round(3 + (eqMult * 0.65 + wave * eqMult * 0.55) * 9)) : 2;
      bar.style.height = `${Math.min(12, h)}px`;
    }
    if (this.radioWheelOpen) {
      this.refreshRadioWheel(s.radioIndex);
      const [bass = 0, mid = 0, high = 0] = s.radioBands ?? [s.radioBeat, s.radioBeat * 0.8, s.radioBeat * 0.6];
      const activeAudio = !s.radioOff && !s.muted;
      const actColor = RADIO_STATIONS[this.radioWheelHovered]?.color ?? s.radioColor;
      for (let i = 0; i < this.radioSpecBars.length; i++) {
        const sb = this.radioSpecBars[i];
        sb.style.background = actColor;
        const band = i < 3 ? bass : i < 7 ? mid : high;
        const shimmer = 0.65 + 0.35 * Math.sin(tNow * 1.1 + i * 0.9);
        const h = activeAudio ? Math.max(3, Math.round(3 + band * shimmer * 17)) : 3;
        sb.style.height = `${Math.min(20, h)}px`;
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
        this.perfBtn.textContent = 'PERF: ECO';
        this.perfBtn.style.borderColor = 'rgba(74, 222, 128, 0.75)';
        this.perfBtn.style.color = '#86efac';
      } else if (pMode === 'high') {
        this.perfBtn.textContent = 'PERF: HIGH';
        this.perfBtn.style.borderColor = 'rgba(251, 191, 36, 0.75)';
        this.perfBtn.style.color = '#fde68a';
      } else {
        this.perfBtn.textContent = 'PERF: BAL';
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
    this.contractsBtn.textContent = storyTotal > 0 ? `FABUŁA ${storyDone}/${storyTotal} [J]` : 'KONTRAKTY [J]';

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
          ic.kind === 'heist' ? 'NAPAD HEIST' :
          ic.kind === 'getaway' ? 'UCIECZKA GETAWAY' :
          ic.kind === 'assassination' ? 'LIKWIDACJA HVT' :
          ic.kind === 'delivery' ? 'KONTRABANDA' : 'WYŚCIG';
        this.incomingCallBodyEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div style="font-size:9.5px;font-weight:900;letter-spacing:0.06em;color:${ic.fixerColor};">
              ${ic.channel === 'street' ? 'KONTAKT ULICZNY' : 'POŁĄCZENIE'} • ${ic.fixerName} (${ic.fixerPhone})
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
      const bestTxt = typeof rs.bestTimeSec === 'number' ? `REK: ${rs.bestTimeSec.toFixed(1)}s` : 'REK: --.-s';
      this.raceMetaEl.textContent = `CZAS: ${rs.elapsed.toFixed(1)}s   •   ${bestTxt}`;
      const pct = Math.min(100, Math.max(0, ((rs.checkpoint - 1) / Math.max(1, rs.totalCheckpoints)) * 100));
      this.raceProgressFill.style.width = `${pct.toFixed(1)}%`;
      this.raceProgressFill.style.background = lowTime ? '#ff4d5a' : 'linear-gradient(90deg, #26e6ff, #ff42cb)';

      if (rs.splitBonusTimer > 0 && rs.splitBonusFlash > 0) {
        this.raceSplitBadgeEl.style.display = 'block';
        this.raceSplitBadgeEl.textContent = `+${rs.splitBonusFlash.toFixed(0)}s CZASU BONUSOWEGO!`;
      } else {
        this.raceSplitBadgeEl.style.display = 'none';
      }

      if (rs.countdownLabel) {
        this.raceCountdownEl.style.display = 'block';
        this.raceCountdownEl.textContent = rs.countdownLabel;
        this.raceCountdownEl.style.color = rs.countdownLabel === 'START!' ? '#5ee68a' : '#ffcf48';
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
          ? `  •  [O] DRZWI: ${ts.doorsOpen ? 'OTWARTE' : 'ZAMKN.'}  •  [H] DZWONEK`
          : '';
      this.transitSpeedEl.textContent = `${ts.speedKmh} km/h  •  [W/S] PRĘDKOŚĆ${doorHint}  •  [E] WYSIĄDŹ`;
    } else {
      this.transitHudWrap.style.display = 'none';
    }

    if (s.missionActiveId && s.mode === 'playing' && !(rs && rs.active)) {
      this.missionCard.style.display = 'block';
      const col = kindColor(s.missionKind);
      this.missionCard.style.borderColor = col;
      this.missionTitleEl.style.color = col;
      this.missionTitleEl.textContent = s.missionTitle;
      this.missionObjEl.textContent = s.missionObjective;
      if (s.storyStages && s.storyStages.length > 0) {
        this.missionStagesEl.style.display = 'flex';
        this.missionStagesEl.innerHTML = s.storyStages
          .map((st) => {
            const icon = st.done ? '✓' : st.active ? '▶' : '○';
            const stCol = st.done ? '#5ee68a' : st.active ? '#ffcf70' : '#7a879d';
            const deco = st.done ? 'line-through' : 'none';
            return `<div style="font-size:10px;font-weight:${st.active ? 800 : 600};color:${stCol};text-decoration:${deco};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${icon} ${st.label}</div>`;
          })
          .join('');
      } else {
        this.missionStagesEl.style.display = 'none';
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

    // Cinematic Story Radio / Live Tactical Dispatch Banner
    if (s.storyDialogue && s.mode === 'playing') {
      this.storyDialogueWrap.style.display = 'block';
      if (s.storyDialogue.isDispatch) {
        const callsign = s.storyDialogue.callsign || s.storyDialogue.speaker;
        const codeTag = s.storyDialogue.code ? ` • ${s.storyDialogue.code}` : '';
        this.storyDialogueWrap.style.borderColor = 'rgba(34, 211, 238, 0.55)';
        this.storyDialogueWrap.style.borderLeftColor = '#22d3ee';
        this.storyDialogueSpeakerEl.style.color = '#22d3ee';
        this.storyDialogueSpeakerEl.textContent = `📡 LIVE DISPATCH [${callsign}${codeTag}] — ${s.storyDialogue.speaker}`;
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
      ? `${s.garageStats.speed},${s.garageStats.accel},${s.garageStats.grip},${s.garageStats.nitro}`
      : '0';
    const gHash = `${this.garageTab}|${s.inVehicle ? 1 : 0}|${s.vehicleName}|${Math.round(s.vehicleHealth)}|${s.garageBodyColor}|${s.garagePaintFinish}|${s.garagePearlColor ?? ''}|${s.garageRimStyle}|${s.garageRimColor}|${s.garageSpoilerStyle}|${s.garageNeonColor ?? 'off'}|${s.garageNeonMode ?? 'steady'}|${s.garageNitroFlameColor ?? 'def'}|${s.garageEngineLevel}|${s.garageTurboLevel}|${s.garageNitroLevel ?? 0}|${s.nearGarageBayName ?? ''}|${statsKey}|${Math.floor(s.cash / 50)}|${s.wantedLevel}|${s.garageSaved.map((c) => c.id).join(',')}`;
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
            ? `<span style="font-size:9px;font-weight:800;color:#ffca3a;letter-spacing:0.06em;">TIER ${p.level}/${p.maxLevel}</span>`
            : `<span style="font-size:10px;font-weight:800;color:${canAfford ? '#5ee68a' : '#ff8080'};">$${p.price.toLocaleString('en-US')}</span>`;

          const canUpgrade = p.owned && p.nextUpgradeCost !== null && s.cash >= p.nextUpgradeCost;
          const upgradeBtn =
            p.owned && p.nextUpgradeCost !== null
              ? `<button data-pact="upgrade" data-pval="${p.id}" ${canUpgrade ? '' : 'disabled'} style="padding:4px 6px;border-radius:4px;border:1px solid ${canUpgrade ? 'rgba(38,230,255,0.5)' : 'rgba(255,255,255,0.12)'};background:${canUpgrade ? 'rgba(38,230,255,0.16)' : '#1a2230'};color:${canUpgrade ? '#26e6ff' : '#6c7c91'};font-size:9px;font-weight:800;cursor:${canUpgrade ? 'pointer' : 'not-allowed'};">ULEPSZ $${p.nextUpgradeCost.toLocaleString('en-US')}</button>`
              : p.owned
                ? `<span style="padding:4px 6px;border-radius:4px;border:1px solid rgba(255,202,58,0.3);background:rgba(255,202,58,0.1);color:#ffca3a;font-size:8.5px;font-weight:800;">MAX TIER</span>`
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
              <span style="color:#8cf0b2;font-weight:700;">+$${p.effectiveDailyIncome.toLocaleString('en-US')}/dzień • ${p.carSlots} msc</span>
            </div>
            <div style="font-size:8.5px;color:#b7c6db;margin-top:2px;">${p.perkLabel}</div>
            <div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;">${actionBtns}</div>
          </div>`;
        })
        .join('');

      const perkBadges = [
        emp && emp.garageDiscountPct > 0 ? `-${emp.garageDiscountPct}% LS CUSTOMS` : '',
        emp && emp.heistBonusPct > 0 ? `+${emp.heistBonusPct}% NAPADY/DOSTAWY` : '',
        `MIEJSCA FLOTY: ${s.garageSaved.length}/${emp?.garageCapacity ?? 6}`,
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
              <span>Następna wypłata dzienna ${s.propertiesOwnedCount > 0 ? `za ${emp?.secondsLeft ?? 28}s` : '(kup nieruchomość)'}</span>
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
            ? `META! ZAJĘTO ${myMpRacer.rank}. MIEJSCE`
            : `BRAMKA ${Math.min(doneCps + 1, totalCps)}/${totalCps} • PULA $${mpRace.rewardPool.toLocaleString('en-US')}`;
      this.mpRacePillFill.style.width = `${Math.round((doneCps / Math.max(1, totalCps)) * 100)}%`;
    } else {
      this.mpRacePill.style.display = 'none';
    }

    const mpHeist = s.mpHeist;
    const inMpHeist = !!(mpHeist && mpHeist.members.some((m) => m.id === s.mpSelfId));
    if (mpHeist && inMpHeist && s.mode === 'playing' && mpHeist.phase !== 'lobby' && mpHeist.phase !== 'completed') {
      this.mpHeistPill.style.display = 'block';
      const phaseLabels: Record<string, string> = {
        approach: 'JEDŹ POD SKARBIEC EKIPY',
        breach: `WIERCENIE SKARBCA (${Math.round(mpHeist.breachProgress)}%) — TRZYMAJ POZYCJĘ`,
        loot: `ZBIERAJ WORKI ZŁOTA (${mpHeist.lootBagsCollected}/${mpHeist.lootBagsTotal}) — [E]`,
        escape: 'UCIEKAJ DO ZIELONEGO PUNKTU EWAKUACJI!',
      };
      this.mpHeistPillTitle.innerHTML = `<span>💰 ${mpHeist.title}</span><span>+$${mpHeist.rewardPerPlayer.toLocaleString('en-US')}</span>`;
      this.mpHeistPillSub.textContent = phaseLabels[mpHeist.phase] ?? mpHeist.phase.toUpperCase();
      const pct =
        mpHeist.phase === 'approach'
          ? 12
          : mpHeist.phase === 'breach'
            ? 15 + mpHeist.breachProgress * 0.45
            : mpHeist.phase === 'loot'
              ? 60 + (mpHeist.lootBagsCollected / Math.max(1, mpHeist.lootBagsTotal)) * 28
              : 92;
      this.mpHeistPillFill.style.width = `${Math.round(pct)}%`;
    } else {
      this.mpHeistPill.style.display = 'none';
    }

    const mpHash = `${this.mpTab}|${this.mpSelectedRole}|${mpConn ? 1 : 0}|${s.mpRoomId ?? ''}|${s.mpSelfName ?? ''}|${(s.mpPlayers ?? []).map((p) => `${p.id}:${p.distM}:${p.activity}:${p.vehicleName}`).join(',')}|${(s.mpChat ?? []).length}|${mpRace ? `${mpRace.raceId}:${mpRace.status}:${mpRace.countdownSec}:${mpRace.participants.map((p) => `${p.id}:${p.checkpointIndex}:${p.rank ?? ''}`).join(',')}` : 'noR'}|${mpHeist ? `${mpHeist.heistId}:${mpHeist.phase}:${Math.round(mpHeist.breachProgress)}:${mpHeist.lootBagsCollected}:${mpHeist.members.map((m) => `${m.id}:${m.role}:${m.ready ? 1 : 0}`).join(',')}` : 'noH'}|${s.mpSharedWaypoint ? `${s.mpSharedWaypoint.x},${s.mpSharedWaypoint.z}` : ''}`;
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

  private renderMultiplayerDrawer(s: HudSnapshot) {
    const players = s.mpPlayers ?? [];
    const tabs: Array<{ id: GameHud['mpTab']; label: string }> = [
      { id: 'cruise', label: `REJS (${players.length + 1})` },
      { id: 'race', label: s.mpRace ? 'WYŚCIG • LIVE' : 'WYŚCIGI' },
      { id: 'heist', label: s.mpHeist ? 'NAPAD • LIVE' : 'NAPADY EKIPY' },
    ];
    const tabsHtml = tabs
      .map((t) => {
        const active = this.mpTab === t.id;
        return `<button data-mpact="tab" data-mpval="${t.id}" style="flex:1;padding:5px 4px;border-radius:5px;border:1px solid ${active ? '#26e6ff' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(38,230,255,0.18)' : 'rgba(18,24,36,0.9)'};color:${active ? '#fff' : '#8ea2bd'};font-size:9px;font-weight:900;cursor:pointer;">${t.label}</button>`;
      })
      .join('');

    let bodyHtml = '';
    if (this.mpTab === 'cruise') {
      const playersHtml =
        players.length === 0
          ? `<div style="font-size:10px;color:#8fa6c2;padding:8px;text-align:center;background:rgba(18,24,36,0.7);border-radius:6px;">Brak innych graczy w pokoju <b>${s.mpRoomId ?? 'los-santos-1'}</b>.<br>Skopiuj link zaproszenia i otwórz drugą kartę lub wyślij znajomemu!</div>`
          : players
              .map(
                (p) => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;background:rgba(20,27,40,0.9);border:1px solid rgba(38,230,255,0.28);border-radius:6px;padding:6px 8px;">
                <div style="min-width:0;">
                  <div style="font-size:10.5px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name} ${p.wantedLevel > 0 ? `<span style="color:#ffcf48;">★${p.wantedLevel}</span>` : ''}</div>
                  <div style="font-size:9px;color:#9ab0c9;">${p.vehicleName} • ${p.speedKmh} km/h • ${p.distM} m</div>
                </div>
                <button data-mpact="gps" data-mpval="${p.x},${p.z}" style="padding:4px 7px;border-radius:4px;border:1px solid rgba(38,230,255,0.5);background:#152a38;color:#6de8ff;font-size:9px;font-weight:800;cursor:pointer;flex-shrink:0;">GPS</button>
              </div>`,
              )
              .join('');

      const chatHtml = (s.mpChat ?? [])
        .slice(-14)
        .map((m) =>
          m.system
            ? `<div style="font-size:9.5px;color:#ffcf48;padding:1px 0;">• ${m.text}</div>`
            : `<div style="font-size:9.5px;color:#e2e8f0;padding:1px 0;"><b style="color:#26e6ff;">${m.senderName}:</b> ${m.text}</div>`,
        )
        .join('');

      bodyHtml = `
        <div style="background:rgba(16,22,34,0.92);border:1px solid rgba(255,255,255,0.12);border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;gap:5px;">
            <input id="mp-name-in" type="text" maxlength="18" value="${(s.mpSelfName ?? 'GRACZ').replace(/"/g, '&quot;')}" placeholder="Twój nick" style="flex:1;min-width:0;padding:4px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:#0c111b;color:#fff;font-size:10px;font-weight:700;" />
            <input id="mp-room-in" type="text" maxlength="28" value="${(s.mpRoomId ?? 'los-santos-1').replace(/"/g, '&quot;')}" placeholder="Pokój" style="flex:1;min-width:0;padding:4px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:#0c111b;color:#6de8ff;font-size:10px;font-weight:700;" />
            <button data-mpact="applyProfile" style="padding:4px 8px;border-radius:4px;border:none;background:#26e6ff;color:#08121c;font-size:9px;font-weight:900;cursor:pointer;">POŁĄCZ</button>
          </div>
          <div style="display:flex;gap:5px;">
            <button data-mpact="copyInvite" style="flex:1;padding:5px 7px;border-radius:5px;border:1px solid rgba(94,230,138,0.45);background:rgba(94,230,138,0.14);color:#5ee68a;font-size:9px;font-weight:900;cursor:pointer;">🔗 KOPIUJ LINK POKOJU</button>
            <button data-mpact="shareWp" style="flex:1;padding:5px 7px;border-radius:5px;border:1px solid rgba(255,202,58,0.45);background:rgba(255,202,58,0.14);color:#ffcf48;font-size:9px;font-weight:900;cursor:pointer;">📍 WYŚLIJ GPS EKIPY</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:4px;">${playersHtml}</div>
        <div style="background:rgba(12,17,27,0.92);border:1px solid rgba(255,255,255,0.12);border-radius:7px;padding:7px;display:flex;flex-direction:column;gap:5px;">
          <div style="font-size:9px;font-weight:900;color:#9ab0c9;letter-spacing:0.06em;">CZAT EKIPY</div>
          <div style="max-height:118px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;">${chatHtml || '<div style="font-size:9px;color:#64748b;">Brak wiadomości...</div>'}</div>
          <div style="display:flex;gap:4px;">
            <input id="mp-chat-in" type="text" maxlength="160" placeholder="Napisz do ekipy..." style="flex:1;min-width:0;padding:4px 7px;border-radius:4px;border:1px solid rgba(255,255,255,0.18);background:#090d16;color:#fff;font-size:10px;" />
            <button data-mpact="sendChat" style="padding:4px 9px;border-radius:4px;border:none;background:#ff5ec4;color:#fff;font-size:9px;font-weight:900;cursor:pointer;">WYŚLIJ</button>
          </div>
        </div>
      `;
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
              <span>${idx + 1}. <b>${p.name}</b> (${p.vehicleName})</span>
              <span style="color:${p.rank !== null ? '#ffcf48' : '#26e6ff'};">${p.rank !== null ? `#${p.rank} META` : `${p.checkpointIndex}/${r.checkpoints.length}`}</span>
            </div>`,
          )
          .join('');
        bodyHtml = `
          <div style="background:rgba(16,28,42,0.95);border:1px solid #26e6ff;border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;font-weight:900;color:#26e6ff;">🏁 ${r.title}</span>
              <span style="font-size:9px;font-weight:900;color:#ffcf48;">${r.status.toUpperCase()}</span>
            </div>
            <div style="font-size:9px;color:#cbd5e1;">Host: ${r.hostName} • Pula: $${r.rewardPool.toLocaleString('en-US')}</div>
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
      const rolesHtml = MP_CREW_ROLES.map((role) => {
        const active = this.mpSelectedRole === role;
        return `<button data-mpact="role" data-mpval="${role}" style="flex:1;padding:4px 3px;border-radius:4px;border:1px solid ${active ? '#ffcf48' : 'rgba(255,255,255,0.16)'};background:${active ? 'rgba(255,207,72,0.2)' : '#121824'};color:${active ? '#ffcf48' : '#94a3b8'};font-size:8px;font-weight:900;cursor:pointer;">${role}</button>`;
      }).join('');

      const scenariosHtml = MP_HEIST_SCENARIOS.map(
        (sc) => `
          <div style="background:rgba(24,20,34,0.9);border:1px solid rgba(255,207,72,0.3);border-radius:7px;padding:7px 8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:10.5px;font-weight:900;color:#fff;">💰 ${sc.title}</span>
              <span style="font-size:9.5px;font-weight:900;color:#5ee68a;">+$${sc.rewardPerPlayer.toLocaleString('en-US')}/os</span>
            </div>
            <div style="font-size:9px;color:#9ab0c9;margin:2px 0 6px;">${sc.subtitle}</div>
            <button data-mpact="heistCreate" data-mpval="${sc.id}" style="width:100%;padding:5px;border-radius:5px;border:none;background:#ffcf48;color:#111;font-size:9.5px;font-weight:900;cursor:pointer;">ZAŁÓŻ EKIPĘ NAPADU</button>
          </div>`,
      ).join('');

      if (h) {
        const me = h.members.find((m) => m.id === s.mpSelfId);
        const isHost = h.hostId === s.mpSelfId;
        const memHtml = h.members
          .map(
            (m) => `
            <div style="display:flex;justify-content:space-between;font-size:9.5px;color:#e2e8f0;padding:3px 6px;background:rgba(255,255,255,0.05);border-radius:4px;">
              <span><b>${m.name}</b> • <span style="color:#ffcf48;">${m.role}</span></span>
              <span style="color:${m.escaped || m.ready ? '#5ee68a' : '#94a3b8'};">${h.phase === 'lobby' ? (m.ready ? 'GOTOWY' : 'CZEKA') : m.escaped ? 'EWAKUOWANY' : m.arrived ? 'NA MIEJSCU' : 'W DRODZE'}</span>
            </div>`,
          )
          .join('');
        bodyHtml = `
          <div style="display:flex;gap:4px;">${rolesHtml}</div>
          <div style="background:rgba(28,22,16,0.95);border:1px solid #ffcf48;border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;font-weight:900;color:#ffcf48;">💰 ${h.title}</span>
              <span style="font-size:9px;font-weight:900;color:#5ee68a;">${h.phase.toUpperCase()}</span>
            </div>
            <div style="font-size:9px;color:#cbd5e1;">Skarbiec: ${Math.round(h.breachProgress)}% • Złoto: ${h.lootBagsCollected}/${h.lootBagsTotal}</div>
            <div style="display:flex;flex-direction:column;gap:3px;">${memHtml}</div>
            <div style="display:flex;gap:5px;">
              ${!me && h.phase === 'lobby' ? `<button data-mpact="heistJoin" style="flex:1;padding:6px;border-radius:5px;border:none;background:#5ee68a;color:#08121c;font-size:9.5px;font-weight:900;cursor:pointer;">DOŁĄCZ</button>` : ''}
              ${me && h.phase === 'lobby' ? `<button data-mpact="heistReady" style="flex:1;padding:6px;border-radius:5px;border:none;background:${me.ready ? '#334155' : '#5ee68a'};color:${me.ready ? '#fff' : '#08121c'};font-size:9.5px;font-weight:900;cursor:pointer;">${me.ready ? 'ANULUJ GOTOWOŚĆ' : 'GOTOWY!'}</button>` : ''}
              ${me ? `<button data-mpact="heistLeave" style="padding:6px 8px;border-radius:5px;border:1px solid rgba(255,92,92,0.5);background:rgba(255,92,92,0.16);color:#ff8c8c;font-size:9.5px;font-weight:900;cursor:pointer;">OPUŚĆ</button>` : ''}
              ${isHost && h.phase === 'lobby' ? `<button data-mpact="heistStart" style="flex:1;padding:6px;border-radius:5px;border:none;background:#ffcf48;color:#111;font-size:9.5px;font-weight:900;cursor:pointer;">ROZPOCZNIJ NAPAD!</button>` : ''}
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
      { id: 'neon', label: 'NEONY' },
      { id: 'perf', label: 'OSIĄGI' },
      { id: 'transit', label: 'TRAM/BUS' },
      { id: 'saved', label: `ZAPIS (${s.garageSaved.length})` },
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
        Wsiądź do dowolnego pojazdu <strong style="color:#ffca3a;">[E]</strong> lub wybierz szybki tramwaj / metro / autobus z zakładki <strong style="color:#5ee6ff;">TRAM/BUS</strong>.
      </div>`;
    } else if (this.garageTab === 'transit') {
      const tramRoutes = [
        { id: 'T1', label: 'T1 CENTRUM LOOP', stops: '4 przyst.', color: '#ff4fa8' },
        { id: 'T2', label: 'T2 OUTER RING', stops: '8 przyst.', color: '#ff9f1c' },
        { id: 'T3', label: 'T3 COAST–WEST', stops: '8 przyst.', color: '#4dff91' },
        { id: 'T4', label: 'T4 PERIMETER', stops: '8 przyst.', color: '#38bdf8' },
        { id: 'T5', label: 'T5 CORAL MARINA', stops: '6 przyst.', color: '#ff6b8b' },
        { id: 'T6', label: 'T6 N–S EXPRESS', stops: '6 przyst.', color: '#ff2e55' },
        { id: 'T7', label: 'T7 NEON MIDTOWN', stops: '6 przyst.', color: '#a855f7' },
        { id: 'M1', label: 'M1 SKY-RAIL CORE', stops: '4 stacje', color: '#26e6ff' },
        { id: 'M2', label: 'M2 GRAND METRO', stops: '4 stacje', color: '#8a70ff' },
        { id: 'M3', label: 'M3 MIDTOWN HYPER', stops: '4 stacje', color: '#ff5ec4' },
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
          sub: 'Ekspresowe Srebrne • 202 km/h',
          spd: '202 KM/H',
          css: 'linear-gradient(135deg,#d8e4f2,#26e6ff)',
        },
        {
          id: 'hyper_violet',
          label: 'METRO HYPER M2/M3',
          sub: 'Fioletowy Hyper-Rail • 245 km/h',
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
          <div style="font-size:9px;font-weight:800;color:#ffca3a;margin-bottom:1px;">TRASY TRAMWAJOWE I METRA (T1–T7 • M1–M3)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
            ${routeButtons}
          </div>
          <div style="font-size:9px;font-weight:800;color:#5ee6ff;margin-top:4px;margin-bottom:1px;">WYBIERZ TRAMWAJ (8 MODELI)</div>
          ${tramCards}
          <div style="font-size:9px;font-weight:800;color:#d68eff;margin-top:4px;margin-bottom:1px;">METRO WYSOKIEJ PRĘDKOŚCI (2 KLASY)</div>
          ${metroCards}
          <div style="font-size:9px;font-weight:800;color:#5ee68a;margin-top:4px;margin-bottom:1px;">SZYBKI AUTOBUS (TUNINGOWALNY)</div>
          <button data-gact="transit" data-gval="bus:express" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:6px;border:1px solid rgba(94,230,138,0.35);background:#152826;color:#fff;text-align:left;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="width:18px;height:18px;border-radius:4px;background:linear-gradient(135deg,#0ec4b8,#3ef2ff);border:1px solid rgba(255,255,255,0.35);flex-shrink:0;"></span>
              <div>
                <div style="font-size:9px;font-weight:900;color:#fff;">AUTOBUS EXPRESS 102</div>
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
            ${s.wantedLevel > 0 ? `<span style="font-size:8px;font-weight:800;color:#5ee68a;">PAY 'N' SPRAY: -2 ★</span>` : ''}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:4.5px;margin-bottom:8px;">${swatches}</div>
          <div style="font-size:9px;font-weight:800;color:#9ab0c9;margin-bottom:4px;">WYKOŃCZENIE POWŁOKI</div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-bottom:8px;">${finishBtns}</div>
          <div style="font-size:9px;font-weight:800;color:#9ab0c9;margin-bottom:4px;">PAKIET DUAL-TONE PERŁA ($${pCost})</div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:8px;">${dualToneSwatches}</div>
          <div style="border-top:1px solid rgba(255,255,255,0.1);padding-top:7px;display:flex;flex-direction:column;gap:5px;">
            <div style="font-size:9px;font-weight:800;color:#ffad42;">LAKIER CUSTOM RGB + PERŁA ($${pCost})</div>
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
          <span style="font-size:9px;font-weight:800;color:${active ? '#ffca3a' : '#5ee68a'};">${active ? 'ZAŁOŻONE' : rc > 0 ? `$${rc}` : 'GRATIS'}</span>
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
          <span style="font-size:9px;font-weight:800;color:${active ? '#3ec6ff' : '#5ee68a'};">${active ? 'AKTYWNY' : sc > 0 ? `$${sc}` : 'SERIA'}</span>
        </button>`;
      }).join('');
      tabBody = `
        <div style="background:rgba(20,26,38,0.92);border:1px solid rgba(255,255,255,0.12);border-radius:7px;padding:8px;display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:9px;font-weight:800;color:#ffad42;">WZÓR FELG 3D</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">${rimCards}</div>
          <div style="font-size:9px;font-weight:800;color:#9ab0c9;margin-top:2px;">WYKOŃCZENIE FELG</div>
          <div style="display:flex;gap:4px;">${rimCols}</div>
          <div style="font-size:9px;font-weight:800;color:#3ec6ff;margin-top:2px;">SPOJLER & DOCISK AERO</div>
          <div style="display:flex;flex-direction:column;gap:4px;">${spoilerCards}</div>
        </div>
      `;
    } else if (this.garageTab === 'neon') {
      const curNeonMode: NeonMode = s.garageNeonMode ?? 'steady';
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
          <span style="font-size:8.5px;font-weight:800;color:${active ? '#ff5ec4' : '#5ee68a'};flex-shrink:0;">${active ? 'WŁ.' : nc > 0 ? `$${nc}` : 'WYŁ.'}</span>
        </button>`;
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
          <span style="font-size:8.5px;font-weight:800;color:${active ? '#38d8ff' : '#5ee68a'};flex-shrink:0;">${active ? 'WŁ.' : fc > 0 ? `$${fc}` : 'STD'}</span>
        </button>`;
      }).join('');
      tabBody = `
        <div style="display:flex;flex-direction:column;gap:7px;">
          <div style="background:rgba(20,26,38,0.92);border:1px solid rgba(255,94,196,0.28);border-radius:7px;padding:8px;">
            <div style="font-size:9px;font-weight:800;color:#ff5ec4;margin-bottom:6px;">OŚWIETLENIE PODWOZIA LED (HDR BLOOM)</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:7px;">${neonBtns}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.08);">
              <span style="font-size:8.5px;font-weight:800;color:#cbd5e1;">WŁASNY RGB ($${bayPrice(380)}):</span>
              <div style="display:flex;align-items:center;gap:5px;">
                <input type="color" data-gpick="neon" value="${curNeonPicker}" style="width:28px;height:22px;border:none;border-radius:4px;background:transparent;cursor:pointer;" />
                <button data-gact="customneon" style="padding:4px 8px;border-radius:4px;border:none;background:#ff5ec4;color:#111;font-size:8.5px;font-weight:900;cursor:pointer;">USTAW</button>
              </div>
            </div>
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
              <span style="color:#9ab0c9;">Lv.${s.garageEngineLevel}/4</span>
            </div>
            <div style="display:flex;gap:3px;margin-bottom:5px;">${stagePips(s.garageEngineLevel, 4, '#5ee68a')}</div>
            <button data-gact="engine" ${engCost === 0 ? 'disabled' : ''} style="width:100%;display:flex;justify-content:space-between;padding:6px 8px;border-radius:5px;border:1px solid rgba(94,230,138,0.35);background:${engCost > 0 ? '#1d332d' : '#1b222e'};color:#fff;font-size:10px;font-weight:800;cursor:${engCost > 0 ? 'pointer' : 'not-allowed'};">
              <span>${engCost > 0 ? `ULEPSZ -> ${ENGINE_STAGE_NAMES[s.garageEngineLevel + 1]}` : 'MAKSYMALNY POZIOM SILNIKA'}</span>
              <span style="color:#5ee68a;">${engCost > 0 ? `$${engCost}` : 'MAX'}</span>
            </button>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:800;margin-bottom:3px;">
              <span style="color:#3ec6ff;">DOŁADOWANIE • ${TURBO_STAGE_NAMES[s.garageTurboLevel]}</span>
              <span style="color:#9ab0c9;">Lv.${s.garageTurboLevel}/3</span>
            </div>
            <div style="display:flex;gap:3px;margin-bottom:5px;">${stagePips(s.garageTurboLevel, 3, '#3ec6ff')}</div>
            <button data-gact="turbo" ${turCost === 0 ? 'disabled' : ''} style="width:100%;display:flex;justify-content:space-between;padding:6px 8px;border-radius:5px;border:1px solid rgba(62,198,255,0.35);background:${turCost > 0 ? '#1b2f47' : '#1b222e'};color:#fff;font-size:10px;font-weight:800;cursor:${turCost > 0 ? 'pointer' : 'not-allowed'};">
              <span>${turCost > 0 ? `ULEPSZ -> ${TURBO_STAGE_NAMES[s.garageTurboLevel + 1]}` : 'MAKSYMALNE BI-TURBO PRO'}</span>
              <span style="color:#3ec6ff;">${turCost > 0 ? `$${turCost}` : 'MAX'}</span>
            </button>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:800;margin-bottom:3px;">
              <span style="color:#ff5ec4;">NITRO BOOSTER • ${NITRO_STAGE_NAMES[nitroLv]}</span>
              <span style="color:#9ab0c9;">Lv.${nitroLv}/3</span>
            </div>
            <div style="display:flex;gap:3px;margin-bottom:5px;">${stagePips(nitroLv, 3, '#ff5ec4')}</div>
            <button data-gact="nitro" ${nitCost === 0 ? 'disabled' : ''} style="width:100%;display:flex;justify-content:space-between;padding:6px 8px;border-radius:5px;border:1px solid rgba(255,94,196,0.38);background:${nitCost > 0 ? '#2f1a38' : '#1b222e'};color:#fff;font-size:10px;font-weight:800;cursor:${nitCost > 0 ? 'pointer' : 'not-allowed'};">
              <span>${nitCost > 0 ? `ULEPSZ -> ${NITRO_STAGE_NAMES[nitroLv + 1]}` : 'MAKSYMALNY HIPER CRYO N2O'}</span>
              <span style="color:#ff5ec4;">${nitCost > 0 ? `$${nitCost}` : 'MAX'}</span>
            </button>
          </div>
          <button data-gact="repair" style="display:flex;justify-content:space-between;padding:6px 8px;border-radius:5px;border:1px solid rgba(255,202,58,0.35);background:#29261b;color:#fff;font-size:10px;font-weight:800;cursor:pointer;">
            <span>NAPRAWA NADWOZIA (${Math.round(s.vehicleHealth)}%)</span>
            <span style="color:#ffca3a;">$${repCost}</span>
          </button>
        </div>
      `;
    } else {
      tabBody = s.garageSaved.length === 0
        ? `<div style="font-size:10px;color:#8c9cb2;text-align:center;padding:12px;background:rgba(20,26,38,0.85);border-radius:7px;">Brak zapisanych aut. Wsiądź do pojazdu i kliknij ZAPISZ AUTO.</div>`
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
                    <div style="font-size:8.5px;color:#9ab0c9;">Silnik Lv.${sv.engineLevel} • Turbo Lv.${sv.turboLevel} • N2O Lv.${nLv}${rimTag}${neonTag}</div>
                  </div>
                </div>
                <div style="display:flex;gap:4px;flex-shrink:0;">
                  <button data-gact="spawn" data-gval="${sv.id}" style="padding:4px 7px;border-radius:4px;border:none;background:#ffad42;color:#111;font-size:9px;font-weight:900;cursor:pointer;">WYJEDŹ</button>
                  <button data-gact="del" data-gval="${sv.id}" style="padding:4px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#ff8080;font-size:9px;font-weight:800;cursor:pointer;">✕</button>
                </div>
              </div>`;
            })
            .join('')}</div>`;
    }

    const bayLoc = s.nearGarageBayName ? GARAGE_LOCATIONS.find((g) => g.name === s.nearGarageBayName) : null;
    const isSprayBay = bayLoc?.kind === 'spray';
    const bayBanner = inBay
      ? `<div style="padding:5px 7px;border-radius:6px;background:${isSprayBay ? 'rgba(38,230,255,0.14)' : 'rgba(94,230,138,0.14)'};border:1px solid ${isSprayBay ? 'rgba(38,230,255,0.45)' : 'rgba(94,230,138,0.42)'};font-size:8.5px;font-weight:900;color:${isSprayBay ? '#5eeeff' : '#5ee68a'};letter-spacing:0.04em;text-align:center;">★ ${s.nearGarageBayName} • ${isSprayBay ? 'RABAT -30% + ZERUJE ★' : 'RABAT -20% TUNING & BODY'} ★</div>`
      : `<div style="padding:4px 7px;border-radius:6px;background:rgba(255,173,66,0.1);border:1px solid rgba(255,173,66,0.24);font-size:8px;font-weight:800;color:#ffcf70;text-align:center;">MOBILNY WARSZTAT • [S] LAKIERNIA (-30% / 0★) • [G] TUNING (-20%)</div>`;

    this.garageBodyEl.innerHTML = `
      ${bayBanner}
      <div style="background:rgba(19,25,36,0.92);border:1px solid rgba(255,173,66,0.28);border-radius:7px;padding:7px 8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
          <span style="font-size:11px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.inVehicle ? s.vehicleName : 'BRAK POJAZDU'}</span>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            <button data-gact="repair" ${s.inVehicle ? '' : 'disabled'} title="Napraw ($${bayPrice(REPAIR_PRICE)})" style="padding:3px 6px;border-radius:4px;border:1px solid rgba(255,202,58,0.45);background:${s.inVehicle ? '#2b2618' : '#1b222e'};color:${s.inVehicle ? '#ffca3a' : '#6c7c91'};font-size:8.5px;font-weight:800;cursor:${s.inVehicle ? 'pointer' : 'not-allowed'};">NAPRAW</button>
            <button data-gact="save" ${s.inVehicle ? '' : 'disabled'} style="padding:3px 7px;border-radius:4px;border:none;background:${s.inVehicle ? '#5ee68a' : '#334054'};color:#0b111a;font-size:8.5px;font-weight:900;cursor:${s.inVehicle ? 'pointer' : 'not-allowed'};">ZAPISZ</button>
          </div>
        </div>
        ${
          s.inVehicle
            ? `<div style="display:flex;flex-direction:column;gap:3px;">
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
      vault_breach: 'WŁAMANIE DO SKARBCA',
      armored_convoy: 'PRZECHWYT KONWOJU',
      cyber_extract: 'EKSTRAKCJA DANYCH',
      vip_takedown: 'LIKWIDACJA HVT',
      hot_courier: 'EKSPRES KURIER',
    };
    const compLabels: Record<string, string> = {
      swat_response: 'ALARM SWAT (+1★)',
      tight_timer: 'KRÓTKI ZEGAR',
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
            <span style="font-size:10.5px;font-weight:900;color:#5ee68a;">+$${c.reward.toLocaleString('en-US')}</span>
            <button type="button" data-phact="delete" data-phval="${c.id}" style="padding:1px 5px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#fca5a5;font-size:8.5px;font-weight:900;cursor:pointer;">✕</button>
          </div>
        </div>
        <div style="font-size:11px;font-weight:900;color:#fff;margin-top:2px;">${c.title}</div>
        ${c.smsPreview ? `<div style="font-size:9.5px;color:#cbd5e1;font-style:italic;margin-top:3px;line-height:1.3;">„${c.smsPreview}”</div>` : ''}
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:5px;">
          <span style="font-size:8px;font-weight:900;padding:2px 5px;border-radius:4px;background:rgba(168,85,247,0.22);color:#e9d5ff;border:1px solid rgba(192,132,252,0.4);">${objLabel}</span>
          ${compLabel ? `<span style="font-size:8px;font-weight:900;padding:2px 5px;border-radius:4px;background:rgba(244,63,94,0.18);color:#fda4af;border:1px solid rgba(244,63,94,0.38);">⚠ ${compLabel}</span>` : ''}
          ${multTxt ? `<span style="font-size:8px;font-weight:900;padding:2px 5px;border-radius:4px;background:rgba(34,197,94,0.18);color:#86efac;border:1px solid rgba(34,197,94,0.38);">💰 ${multTxt}</span>` : ''}
          ${weaponDropTxt ? `<span style="font-size:8px;font-weight:900;padding:2px 5px;border-radius:4px;background:rgba(250,204,21,0.18);color:#fde047;border:1px solid rgba(250,204,21,0.4);">🎁 ${weaponDropTxt}</span>` : ''}
        </div>
        ${objsHtml}
        ${c.bonusLoot ? `<div style="font-size:8.5px;font-weight:800;color:#fbbf24;margin-top:4px;">★ ŁUP: ${c.bonusLoot}</div>` : ''}
        <div style="display:flex;gap:5px;margin-top:6px;">
          <button type="button" data-phact="accept" data-phval="${c.id}" style="flex:1;padding:6px;border-radius:6px;border:none;background:${isAct ? '#334155' : 'linear-gradient(135deg,#22d3ee,#3b82f6)'};color:${isAct ? '#cbd5e1' : '#06131f'};font-size:9.5px;font-weight:900;cursor:pointer;">${isAct ? 'AKTYWNA MISJA' : 'ODBIERZ I JEDŹ'}</button>
          <button type="button" data-phact="gps" data-phval="${c.startX},${c.startZ}" style="padding:6px 8px;border-radius:6px;border:1px solid rgba(255,202,58,0.45);background:#1f2737;color:#ffd23f;font-size:9px;font-weight:900;cursor:pointer;">GPS</button>
        </div>
      </div>`;
    };

    const diffRow = (['street', 'pro', 'legendary'] as const)
      .map((d) => {
        const active = this.phoneDiff === d;
        const lbl = d === 'street' ? 'STREET ($)' : d === 'pro' ? 'PRO ($$)' : 'LEGEND ($$$)';
        return `<button type="button" data-phact="diff" data-phval="${d}" style="flex:1;padding:4px 3px;border-radius:5px;border:1px solid ${active ? '#c084fc' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(168,85,247,0.28)' : 'rgba(18,24,38,0.9)'};color:${active ? '#f3e8ff' : '#94a3b8'};font-size:8px;font-weight:900;cursor:pointer;">${lbl}</button>`;
      })
      .join('');

    let bodyHtml = '';
    if (this.phoneTab === 'inbox') {
      const list = phoneInbox.length
        ? phoneInbox.map(renderContractCard).join('')
        : `<div style="padding:14px 10px;text-align:center;font-size:10px;color:#94a3b8;background:rgba(18,25,38,0.85);border-radius:10px;border:1px dashed rgba(34,211,238,0.28);">Brak wiadomości SMS na telefonie.<br>Kliknij poniżej lub zadzwoń do Fixera w zakładce KONTAKTY AI!</div>`;
      bodyHtml = `
        <div style="display:flex;gap:5px;">
          <button type="button" data-phact="genPhone" ${this.phoneBusy ? 'disabled' : ''} style="flex:1;padding:7px 8px;border-radius:8px;border:none;background:linear-gradient(135deg,#22d3ee,#a855f7);color:#06121e;font-size:9.5px;font-weight:900;cursor:pointer;opacity:${this.phoneBusy ? '0.6' : '1'};">
            ${this.phoneBusy ? 'ŁĄCZENIE AI...' : '📲 NOWY SMS KONTRAKT (AI)'}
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
        { id: 'cipher', name: 'CIPHER', phone: '555-0194', tag: 'SKOKI & CYBER', col: '#22d3ee', desc: 'Losowe napady na skarbce i ekstrakcje danych' },
        { id: 'vito', name: 'DON VITO', phone: '555-0148', tag: 'KONWOJE & HVT', col: '#ff3864', desc: 'Pancerne konwoje syndykatu i likwidacje VIP' },
        { id: 'kaze', name: 'KAZE', phone: '555-0177', tag: 'EKSPRES & DRIFT', col: '#10b981', desc: 'Szybkie dostawy kontrabandy pod presją czasu' },
        { id: 'malik', name: 'MALIK', phone: '555-0123', tag: 'ULICZNY BROKER', col: '#a855f7', desc: 'Gorące zrzuty na ulicach i ucieczki z bronią' },
      ];
      const fixersHtml = fixers
        .map(
          (f) => `<div style="background:rgba(20,27,42,0.94);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="min-width:0;">
              <div style="font-size:10px;font-weight:900;color:${f.col};">${f.name} <span style="color:#94a3b8;font-weight:700;">• ${f.phone}</span></div>
              <div style="font-size:8.5px;font-weight:800;color:#e2e8f0;margin-top:1px;">${f.tag}</div>
              <div style="font-size:8.5px;color:#94a3b8;margin-top:2px;">${f.desc}</div>
            </div>
            <button type="button" data-phact="callFixer" data-phval="${f.id}" ${this.phoneBusy ? 'disabled' : ''} style="padding:6px 9px;border-radius:7px;border:none;background:${f.col};color:#07121d;font-size:9px;font-weight:900;cursor:pointer;flex-shrink:0;opacity:${this.phoneBusy ? '0.6' : '1'};">📞 DZWOŃ</button>
          </div>`,
        )
        .join('');
      bodyHtml = `
        <div style="display:flex;gap:4px;">${diffRow}</div>
        <input id="phone-hint-in" type="text" maxlength="100" value="${this.phoneHint.replace(/"/g, '&quot;')}" placeholder="Własny warunek zlecenia (np. konwój nocą, granaty)..." style="width:100%;box-sizing:border-box;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);background:rgba(9,13,22,0.92);color:#f8fafc;font-size:9.5px;outline:none;" />
        <div style="display:flex;flex-direction:column;gap:6px;">${fixersHtml}</div>
      `;
    } else {
      const list = streetAi.length
        ? streetAi.map(renderContractCard).join('')
        : `<div style="padding:14px 10px;text-align:center;font-size:10px;color:#94a3b8;background:rgba(18,25,38,0.85);border-radius:10px;border:1px dashed rgba(250,204,21,0.35);">Brak aktywnych misji ulicznych AI.<br>Zeskanuj dzielnicę, aby rozstawić losową misję z automatem telefonicznym na mapie!</div>`;
      bodyHtml = `
        <div style="display:flex;gap:4px;">${diffRow}</div>
        <button type="button" data-phact="genStreet" ${this.phoneBusy ? 'disabled' : ''} style="width:100%;padding:7px 9px;border-radius:8px;border:none;background:linear-gradient(135deg,#fbbf24,#f97316);color:#140b02;font-size:9.5px;font-weight:900;cursor:pointer;opacity:${this.phoneBusy ? '0.6' : '1'};">
          ${this.phoneBusy ? 'SKANOWANIE ULIC...' : '📍 ROZSTAW MISJĘ ULICZNĄ GEMINI AI'}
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
          : '● NA ŻYWO • TALK'
        : snap?.radioDjSpeaking
          ? '● DJ NA ŻYWO'
          : '● NA ŻYWO';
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
    this.radioPortableBtn.textContent = portableOn ? '🎧 3D PIESZO: WŁ.' : '🔊 Z AUTA 3D';
    this.radioPortableBtn.style.background = portableOn ? 'rgba(94, 230, 138, 0.18)' : 'rgba(255, 202, 58, 0.14)';
    this.radioPortableBtn.style.borderColor = portableOn ? '#5ee68a' : 'rgba(255, 202, 58, 0.52)';
    this.radioPortableBtn.style.color = portableOn ? '#8ff5ae' : '#ffe066';

    const spWheelMode = snap?.radioSpatialMode ?? 'dashboard';
    this.radioWheelSpatialPill.textContent =
      spWheelMode === 'dashboard'
        ? '🚗 3D KABINA'
        : spWheelMode === 'car_exterior_3d'
          ? `🔊 ${snap?.radioSpatialHint || 'Z AUTA 3D'}`
          : spWheelMode === 'portable_3d'
            ? '🎧 3D PIESZO'
            : '📻 3D STREET';

    // Genre filter tabs
    this.radioGenreTabBtns.forEach((btn, grpId) => {
      const grp = RADIO_GENRE_GROUPS.find((g) => g.id === grpId);
      const isSel = grpId === this.radioGenreFilter;
      const col = grp?.color ?? '#e2e8f0';
      btn.style.background = isSel ? `${col}2e` : 'rgba(255,255,255,0.04)';
      btn.style.borderColor = isSel ? col : 'rgba(255,255,255,0.14)';
      btn.style.color = isSel ? '#fff' : '#94a3b8';
    });

    // Radial wheel sectors with genre dim filtering
    RADIO_STATIONS.forEach((s, idx) => {
      const path = this.radioWheelPaths[idx];
      const lbl = this.radioWheelLabels[idx];
      if (!path) return;
      const matches = this.radioGenreFilter === 'ALL' || s.genreGroup === this.radioGenreFilter || s.isOff;
      const isHov = idx === this.radioWheelHovered;
      const isAct = idx === activeIdx;
      path.setAttribute('fill', isHov ? `${s.color}48` : isAct ? `${s.color}2c` : 'rgba(16, 22, 34, 0.92)');
      path.setAttribute('stroke', isHov || isAct ? s.color : 'rgba(255,255,255,0.18)');
      path.setAttribute('stroke-width', isHov ? '3' : isAct ? '2.5' : '1.5');
      path.style.opacity = matches || isHov || isAct ? '1' : '0.26';
      if (lbl) lbl.style.opacity = matches || isHov || isAct ? '1' : '0.28';
    });

    // Hub text
    this.radioWheelHubFreq.textContent = st.frequency;
    this.radioWheelHubFreq.style.color = st.color;
    this.radioWheelHubTitle.textContent = st.name;
    this.radioWheelHubSub.textContent = st.isOff
      ? 'Engine sound only'
      : st.isTalkRadio
        ? `${st.genre} • ${st.tracks.length} EPISODES`
        : `${st.genre} • ${st.bpm} BPM`;

    // Right pane deck header
    this.radioDeckAccent.style.background = st.color;
    this.radioDeckName.textContent = st.name;
    this.radioDeckFreq.textContent = st.frequency;
    this.radioDeckFreq.style.color = st.color;
    this.radioDeckGenre.textContent = st.genre;
    this.radioDeckBpm.textContent = st.isOff
      ? ''
      : st.isTalkRadio
        ? `${st.tracks.length} SHOWS`
        : `${st.bpm} BPM`;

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
        ? '📻 NEXT'
        : '📻 LINE'
      : isSpeakingNow
        ? '🔊 LIVE'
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
      ? 'OFF AIR'
      : `${tunedMhz.toFixed(1)} MHz • ${sig > 0.88 ? 'LOCKED' : 'STATIC'}`;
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
          const styleTag = tr.audioUrl ? 'FILE' : tr.isCustom ? 'CUSTOM' : '';
          const metaStr = st.isTalkRadio
            ? `${tr.artist}${tr.talkScript ? ` • ${tr.talkScript.length} lines` : ''}`
            : `${tr.artist}${tr.customBpm ? ` • ${tr.customBpm} BPM` : tr.year ? ` • ${tr.year}` : ''}`;
          const badge = isCur ? '▶' : st.isTalkRadio ? `EP${tIdx + 1}` : String(tIdx + 1).padStart(2, '0');
          const safeTitle = tr.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          const safeMeta = metaStr.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          const tagHtml = styleTag
            ? `<span style="font-size:7.5px;font-weight:900;padding:1px 4px;border-radius:3px;background:${tr.audioUrl ? 'rgba(56,189,248,0.22)' : 'rgba(255,94,196,0.22)'};color:${tr.audioUrl ? '#7dd3fc' : '#f9a8d4'};letter-spacing:0.06em;flex-shrink:0;">${styleTag}</span>`
            : '';
          const actionBtns = tr.isCustom && tr.id
            ? `<div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                ${tr.audioUrl ? '' : `<button data-rt-edit="${tr.id}" title="Edit custom mix" style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);color:#e2e8f0;border-radius:4px;padding:2px 5px;font-size:9px;cursor:pointer;">✎</button>`}
                <button data-rt-del="${tr.id}" title="Delete track" style="background:rgba(255,77,77,0.16);border:1px solid rgba(255,77,77,0.4);color:#fca5a5;border-radius:4px;padding:2px 5px;font-size:9px;cursor:pointer;">✕</button>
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
    this.radioDeckTabBtn.textContent = this.radioStudioOpen ? '☰ PLAYLISTA' : '🎛 MIX STUDIO';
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
    const cutEq = makeEqCell('FILTER', 900, 12000, 100, 9500, '#38bdf8', (v) => `${(v / 1000).toFixed(1)} kHz`, (v) => this.radioSetMixCb?.({ filterCutoff: v }));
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
    this.radioStudioTitleIn.placeholder = 'Track title...';
    this.radioStudioTitleIn.maxLength = 48;
    this.radioStudioTitleIn.style.cssText = inputStyle;
    this.radioStudioTitleIn.addEventListener('input', () => {
      this.radioStudioDraft.title = this.radioStudioTitleIn.value;
    });
    this.radioStudioArtistIn = document.createElement('input');
    this.radioStudioArtistIn.type = 'text';
    this.radioStudioArtistIn.placeholder = 'Artist...';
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
    const randBtn = makeTog('🎲 RANDOMIZE GROOVE', () => {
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
    this.radioStudioSaveBtn.textContent = '＋ SAVE & PLAY';
    this.radioStudioSaveBtn.style.cssText = 'font-size:9px;font-weight:900;letter-spacing:0.08em;padding:5px 10px;border-radius:6px;border:1px solid rgba(255,94,196,0.75);background:rgba(255,94,196,0.26);color:#fff;cursor:pointer;';
    this.radioStudioSaveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = this.radioStudioDraft;
      const preset = CUSTOM_MOOD_PRESETS.find((p) => p.id === d.mood) ?? CUSTOM_MOOD_PRESETS[0];
      const payload: Partial<CustomTrackConfig> & { stationId: string; title: string } = {
        stationId: d.stationId,
        title: d.title.trim() || `${preset.label} Mix`,
        artist: d.artist.trim() || 'Custom Mix',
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
    this.radioStudioCancelEditBtn.textContent = 'CANCEL';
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
    importBtn.title = 'Add a local audio file to the selected radio station playlist';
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

    this.radioStudioSaveBtn.textContent = this.radioEditingTrackId ? '✓ UPDATE MIX' : '＋ SAVE & PLAY';
    this.radioStudioCancelEditBtn.style.display = this.radioEditingTrackId ? 'inline-block' : 'none';
    this.renderStudioPads();
  }

  private renderStudioPads() {
    this.radioStudioPadGrid.innerHTML = '';
    const d = this.radioStudioDraft;
    const rows: Array<{ label: string; arr: number[]; color: string; isHat?: boolean }> = [
      { label: 'KICK', arr: d.kickPattern, color: '#ff5ec4' },
      { label: 'SNARE', arr: d.snarePattern, color: '#ffb830' },
      { label: 'HAT', arr: d.hatPattern, color: '#38bdf8', isHat: true },
    ];
    for (const row of rows) {
      const line = document.createElement('div');
      line.style.cssText = 'display:grid;grid-template-columns:36px repeat(16, 1fr);gap:2px;align-items:center;';
      const lbl = document.createElement('span');
      lbl.textContent = row.label;
      lbl.style.cssText = `font-size:7.5px;font-weight:900;letter-spacing:0.06em;color:${row.color};`;
      line.appendChild(lbl);
      for (let i = 0; i < 16; i++) {
        const val = row.arr[i] ?? 0;
        const pad = document.createElement('button');
        pad.title = `${row.label} step ${i + 1}${row.isHat ? ' (click cycles: off / hit / roll)' : ''}`;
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
    if (wid === 'rpg') return { cat: 'ROCKET LAUNCHER • BLAST 13.5M', color: '#ff4d5a' };
    if (wid === 'grenade') return { cat: 'EXPLOSIVE • BLAST 11.5M', color: '#ff6b35' };
    if (wid === 'unarmed' || wid === 'bat' || wid === 'katana') {
      return { cat: 'MELEE', color: wid === 'unarmed' ? '#5ee68a' : '#3ec6ff' };
    }
    if (wid === 'pistol') return { cat: 'PISTOL', color: '#ffca3a' };
    if (wid === 'smg') return { cat: 'SMG • FULL-AUTO', color: '#ffca3a' };
    if (wid === 'shotgun') return { cat: 'SHOTGUN', color: '#ff9f43' };
    return { cat: 'RIFLE • FULL-AUTO', color: '#ff9f43' };
  }

  private refreshWheelVisuals() {
    const active = this.lastSnapshot?.weapon ?? 'pistol';
    const inCar = !!this.lastSnapshot?.inCar;
    const isReloading = !!this.lastSnapshot?.reloading;
    if (this.wheelModeBadge) {
      this.wheelModeBadge.textContent = inCar
        ? 'DRIVE-BY (W AUCIE) • PISTOLET • SMG • GRANAT'
        : 'ARSENAŁ PIESZO • PISTOLET • SMG • RPG-7 • KIJ';
      this.wheelModeBadge.style.color = inCar ? '#5eead4' : '#ffca3a';
      this.wheelModeBadge.style.borderColor = inCar ? 'rgba(94, 234, 212, 0.55)' : 'rgba(255, 202, 58, 0.55)';
    }
    const ts = Math.max(0.1, Math.min(1, this.lastSnapshot?.timeScale ?? 0.18));
    if (this.wheelSlowMoText) {
      this.wheelSlowMoText.textContent = `BULLET-TIME ${ts.toFixed(2)}×`;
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
          dbBadge.textContent = 'DRIVE-BY';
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
      ? (cfg.driveBy ? 'DRIVE-BY OK' : 'TYLKO PIESZO')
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
      this.wheelHubAmmo.textContent = 'WRĘCZ • ∞';
      this.wheelHubAmmo.style.color = '#7dd3fc';
    } else if (isReloading && this.wheelHovered === active) {
      this.wheelHubAmmo.textContent = 'PRZEŁADOWANIE...';
      this.wheelHubAmmo.style.color = '#ff9f43';
    } else {
      const unitTxt = cfg.id === 'grenade' ? ' GRANATÓW' : cfg.id === 'rpg' ? ' RAKIETY' : '';
      this.wheelHubAmmo.textContent = `AMMO: ${ammoVal} / ${maxAmmoVal}${unitTxt}`;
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
    if (this.mapExpanded) {
      this.mapWrap.style.width = '324px';
      this.mapWrap.style.height = '324px';
      this.mapWrap.style.borderRadius = '18px';
      this.mapHintEl.textContent = 'KLIK: TRASA GPS • PPM / [M]: ZWIŃ RADAR';
    } else {
      this.mapWrap.style.width = '188px';
      this.mapWrap.style.height = '188px';
      this.mapWrap.style.borderRadius = '50%';
      this.mapHintEl.textContent = 'RADAR [M] • SCROLL: ZOOM';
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

    this.contractListEl.innerHTML =
      filtered.length === 0
        ? `<div style="padding:12px;text-align:center;font-size:10px;color:#94a3b8;background:rgba(20,26,38,0.85);border-radius:7px;">Brak misji w tej kategorii. Użyj generatora AI Gemini powyżej!</div>`
        : filtered
            .map((c) => {
              const isAct = s.missionActiveId === c.id;
              const col = kindColor(c.kind);
              const tag = kindTag(c.kind);
              const doneBadge =
                c.kind === 'story' && c.completed
                  ? `<span style="font-size:9px;font-weight:800;color:#5ee68a;background:rgba(94,230,138,0.14);border:1px solid rgba(94,230,138,0.35);padding:1px 5px;border-radius:4px;">UKOŃCZONO ✓</span>`
                  : c.isGenerated
                    ? `<span style="font-size:8.5px;font-weight:900;color:#e9d5ff;background:rgba(168,85,247,0.22);border:1px solid rgba(192,132,252,0.45);padding:1px 5px;border-radius:4px;">⚡ GEMINI AI</span>`
                    : c.kind === 'story' && c.stageCount
                      ? `<span style="font-size:9px;font-weight:800;color:#ffcf70;">${c.stageCount} ETAPY</span>`
                      : '';
              const recHtml =
                c.kind === 'race' && typeof c.bestTimeSec === 'number'
                  ? `<div style="font-size:9px;font-weight:800;color:#26e6ff;margin-top:2px;">REKORD: ${c.bestTimeSec.toFixed(1)}s</div>`
                  : '';
              const dispatchMeta =
                c.targetName || c.dispatchCallsign
                  ? `<div style="font-size:8.5px;font-weight:800;color:#67e8f9;margin-top:2px;">${c.targetName ? `CEL: ${c.targetName}` : ''}${c.targetName && c.dispatchCallsign ? '  •  ' : ''}${c.dispatchCallsign ? `📡 ${c.dispatchCallsign}` : ''}</div>`
                  : '';
              const weaponDropHtml =
                c.rewardWeaponDrop && c.rewardWeaponDrop !== 'none'
                  ? `<span style="font-size:8px;font-weight:900;color:#fde047;background:rgba(250,204,21,0.14);border:1px solid rgba(250,204,21,0.35);padding:1px 5px;border-radius:4px;">🎁 ${WEAPON_PRESETS[c.rewardWeaponDrop]?.shortName ?? c.rewardWeaponDrop.toUpperCase()}</span>`
                  : '';
              const bonusHtml =
                c.bonusLoot || weaponDropHtml
                  ? `<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:8.5px;font-weight:800;color:#fbbf24;margin-top:3px;">${c.bonusLoot ? `<span>★ ŁUP: ${c.bonusLoot}</span>` : ''}${weaponDropHtml}</div>`
                  : '';
              const roleTxt = c.npcRole ? ` (${c.npcRole})` : '';
              return `<div style="background:rgba(24,30,44,0.92);border:1px solid ${isAct ? col : c.isGenerated ? 'rgba(168,85,247,0.42)' : c.kind === 'story' ? 'rgba(255,159,28,0.32)' : 'rgba(255,255,255,0.14)'};border-radius:7px;padding:7px 8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <span style="font-size:10px;font-weight:800;color:${col};letter-spacing:0.05em;">${tag} • ${c.npcName}${roleTxt}</span>
                  <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
                    <span style="font-size:11px;font-weight:800;color:#5ee68a;">+$${c.reward.toLocaleString('en-US')}</span>
                    ${c.isGenerated ? `<button type="button" data-del-cid="${c.id}" title="Usuń kontrakt" style="padding:1px 5px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#fca5a5;font-size:9px;font-weight:900;cursor:pointer;">✕</button>` : ''}
                  </div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:2px;">
                  <span style="font-size:11px;font-weight:800;color:#fff;">${c.title}</span>
                  ${doneBadge}
                </div>
                <div style="font-size:10px;color:#a7b4c8;margin-top:2px;line-height:1.25;">${c.description}</div>
                ${dispatchMeta}
                ${recHtml}
                ${bonusHtml}
                <button data-cid="${c.id}" style="margin-top:6px;width:100%;padding:5px 8px;border-radius:5px;border:none;background:${isAct ? '#3b4658' : col};color:${isAct ? '#dce4f0' : '#0b111a'};font-size:10px;font-weight:800;cursor:pointer;letter-spacing:0.06em;">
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
    const ctx = this.minimapCtx;
    const size = 360;
    const half = size / 2;
    const radarR = half - 2;
    const speedZoom = this.mapExpanded
      ? 1.0
      : Math.max(0.68, 1.0 - Math.min(1, s.speedKmh / 190) * 0.28);
    const scale = this.mapZoom * (this.mapExpanded ? 0.38 : 1.62 * speedZoom);
    const rotRad = this.mapExpanded ? 0 : s.playerYaw - Math.PI;
    const rotUndo = -rotRad;
    const nowMs = performance.now();
    const dashOffset = (nowMs * 0.028) % 16;

    // Alternating red/blue strobe bezel glow on circular radar while wanted (write DOM only on state change)
    if (!this.mapExpanded) {
      const bezelMode = s.wantedLevel > 0 ? (Math.floor(nowMs / 170) % 2 === 0 ? 'w_red' : 'w_blue') : 'calm';
      if (bezelMode !== this.lastMapBezelMode) {
        this.lastMapBezelMode = bezelMode;
        if (bezelMode === 'w_red') {
          this.mapWrap.style.borderColor = 'rgba(255, 68, 86, 0.96)';
          this.mapWrap.style.boxShadow =
            '0 0 0 2px rgba(10, 14, 22, 0.9), 0 0 22px rgba(255, 42, 64, 0.55), 0 8px 26px rgba(0, 0, 0, 0.72), inset 0 0 18px rgba(0, 0, 0, 0.48)';
        } else if (bezelMode === 'w_blue') {
          this.mapWrap.style.borderColor = 'rgba(66, 158, 255, 0.96)';
          this.mapWrap.style.boxShadow =
            '0 0 0 2px rgba(10, 14, 22, 0.9), 0 0 22px rgba(42, 138, 255, 0.55), 0 8px 26px rgba(0, 0, 0, 0.72), inset 0 0 18px rgba(0, 0, 0, 0.48)';
        } else {
          this.mapWrap.style.borderColor = 'rgba(255, 94, 196, 0.92)';
          this.mapWrap.style.boxShadow =
            '0 0 0 2px rgba(14, 10, 26, 0.92), 0 0 18px rgba(255, 46, 166, 0.32), 0 0 24px rgba(29, 242, 255, 0.18), 0 8px 26px rgba(0, 0, 0, 0.72), inset 0 0 20px rgba(20, 8, 36, 0.6)';
        }
      }
    }

    // Update current street, nearest cross-street & district badge beneath circular radar (throttled + diffed)
    if (nowMs - this.lastMapRadarTickMs >= 220) {
      this.lastMapRadarTickMs = nowMs;
      const loc = getLocationInfo(s.playerX, s.playerZ);
      const stylePart = loc.streetStyle ? ` • ${loc.streetStyle}` : '';
      const streetTxt = `${loc.streetName} × ${loc.crossStreet} • ${loc.districtName}${stylePart}`;
      if (streetTxt !== this.lastMapStreetText) {
        this.lastMapStreetText = streetTxt;
        this.mapStreetEl.textContent = streetTxt;
        if (loc.streetAccent) {
          this.mapStreetEl.style.borderColor = `${loc.streetAccent}88`;
        }
      }

      if (this.mapRadarStatusEl) {
        let nearVehicles = 0;
        for (const c of s.carBlips) {
          if (c.isPolice) continue;
          const dx = c.x - s.playerX;
          const dz = c.z - s.playerZ;
          if (dx * dx + dz * dz <= 170 * 170) nearVehicles++;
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
        const copDistTxt = Number.isFinite(closestPoliceM) ? ` • ${Math.round(closestPoliceM)}m` : '';
        const radarTxt =
          s.wantedLevel > 0
            ? `LSPD POŚCIG: ${nearPolice}${copDistTxt} • AUTA: ${nearVehicles}`
            : nearPolice > 0
              ? `AUTA: ${nearVehicles} • PATROL LSPD: ${nearPolice}${copDistTxt}`
              : `AUTA W POBLIŻU: ${nearVehicles} • SEKTOR CZYSTY`;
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
            this.mapRadarStatusEl.style.color = '#ff6b7a';
            this.mapRadarStatusEl.style.borderColor = 'rgba(255, 68, 86, 0.72)';
          } else if (radarStyle === 'w_blue') {
            this.mapRadarStatusEl.style.color = '#6ec6ff';
            this.mapRadarStatusEl.style.borderColor = 'rgba(66, 158, 255, 0.72)';
          } else if (radarStyle === 'near') {
            this.mapRadarStatusEl.style.color = '#7dd3fc';
            this.mapRadarStatusEl.style.borderColor = 'rgba(77, 166, 255, 0.6)';
          } else {
            this.mapRadarStatusEl.style.color = '#c8faff';
            this.mapRadarStatusEl.style.borderColor = 'rgba(29, 242, 255, 0.34)';
          }
        }
      }
    }

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    if (this.mapExpanded) {
      ctx.rect(0, 0, size, size);
    } else {
      ctx.arc(half, half, radarR, 0, Math.PI * 2);
    }
    ctx.clip();

    // Retro 80s neon synthwave twilight radar backdrop
    const bgGrad = ctx.createRadialGradient(half, half, 12, half, half, radarR);
    bgGrad.addColorStop(0, '#23163d');
    bgGrad.addColorStop(0.68, '#160e2a');
    bgGrad.addColorStop(1, '#0d071b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.translate(half, half);
    if (!this.mapExpanded) {
      ctx.rotate(rotRad);
    }

    // Tropical turquoise ocean (east), glowing shallow-water ribbon & warm coral-gold Miami Beach strip + 3 piers
    const oceanX = (BEACH_START_X + 12 - s.playerX) * scale;
    ctx.fillStyle = '#0d6f8f';
    ctx.fillRect(oceanX, -3600, 3600, 7200);
    ctx.fillStyle = 'rgba(29, 224, 242, 0.42)';
    ctx.fillRect(oceanX, -3600, Math.max(4, 16 * scale), 7200);
    ctx.fillStyle = '#e7b87d';
    ctx.fillRect((BEACH_START_X - s.playerX) * scale, -3600, 28 * scale, 7200);
    ctx.fillStyle = '#9c6e4e';
    for (const pierZ of [-364, 0, 364]) {
      ctx.fillRect((BEACH_START_X + 10 - s.playerX) * scale, (pierZ - 7 - s.playerZ) * scale, 148 * scale, 14 * scale);
    }

    // Lush palm-park blocks tint across the 44x44 map for instant spatial landmarks
    ctx.fillStyle = '#1c5448';
    const parks: Array<[number, number]> = [
      [26, -26], [-130, -78], [130, 130], [-78, 130],
      [-338, -234], [338, 286], [-286, 338], [-494, 130],
      [-442, -442], [442, 494], [26, 442], [-702, 546],
      [650, 598], [-702, -650], [598, -598], [-182, 702], [234, -650],
    ];
    for (const [px, pz] of parks) {
      ctx.fillRect((px - 19 - s.playerX) * scale, (pz - 19 - s.playerZ) * scale, 38 * scale, 38 * scale);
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
        ? (flashOn ? 0.56 : 0.28)
        : tr.contested
          ? (flashOn ? 0.46 : 0.22)
          : tr.owned
            ? 0.2
            : 0.3;
      ctx.fillStyle = drawCol;
      ctx.beginPath();
      ctx.arc(tx, tz, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = drawCol;
      ctx.lineWidth = tr.contested || tr.underAttack ? 2.5 : 1.5;
      ctx.stroke();
      if (this.mapExpanded) {
        ctx.globalAlpha = 0.96;
        ctx.font = '800 8.5px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(tr.underAttack ? `OBRONA: ${tr.name}` : tr.name, tx, tz - 5);
        ctx.font = '700 7.2px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = tr.owned ? '#7effbd' : '#ffdf7e';
        ctx.fillText(`${tr.perkIcon} ${tr.perkLabel}`, tx, tz + 6);
      }
      ctx.restore();
    }

    // Elevated interstate highway ring + 4 crosstown straddling skyways
    ctx.strokeStyle = '#687484';
    ctx.lineWidth = Math.max(2.5, 14 * scale);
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
    ctx.stroke();

    // City road grid (deep violet curb border + crisp GTA asphalt fill + neon Ocean Drive accent)
    const lastRoadX = ROAD_CENTERS[ROAD_CENTERS.length - 1];
    for (const rc of ROAD_CENTERS) {
      const rx = (rc - s.playerX) * scale;
      const rz = (rc - s.playerZ) * scale;
      const rw = Math.max(3, 14 * scale);
      ctx.fillStyle = rc === lastRoadX ? 'rgba(255, 62, 178, 0.55)' : '#2c2246';
      ctx.fillRect(rx - rw / 2 - 1.2, -3600, rw + 2.4, 7200);
      ctx.fillStyle = '#2c2246';
      ctx.fillRect(-3600, rz - rw / 2 - 1.2, 7200, rw + 2.4);
    }
    for (const rc of ROAD_CENTERS) {
      const rx = (rc - s.playerX) * scale;
      const rz = (rc - s.playerZ) * scale;
      const rw = Math.max(2.2, 14 * scale);
      ctx.fillStyle = rc === lastRoadX ? '#846598' : '#655e85';
      ctx.fillRect(rx - rw / 2, -3600, rw, 7200);
      ctx.fillStyle = '#655e85';
      ctx.fillRect(-3600, rz - rw / 2, 7200, rw);
    }

    // Subtle center lane dashes along nearby avenues when zoomed in enough
    if (scale > 0.72) {
      ctx.strokeStyle = 'rgba(255, 204, 78, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 7]);
      for (const rc of ROAD_CENTERS) {
        const rx = (rc - s.playerX) * scale;
        const rz = (rc - s.playerZ) * scale;
        if (Math.abs(rx) < 360) {
          ctx.beginPath(); ctx.moveTo(rx, -360); ctx.lineTo(rx, 360); ctx.stroke();
        }
        if (Math.abs(rz) < 360) {
          ctx.beginPath(); ctx.moveTo(-360, rz); ctx.lineTo(360, rz); ctx.stroke();
        }
      }
      ctx.setLineDash([]);
    }

    // Building footprints
    ctx.fillStyle = '#18212b';
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (const b of this.buildingFootprints) {
      const bx = (b.x - b.w / 2 - s.playerX) * scale;
      const bz = (b.z - b.d / 2 - s.playerZ) * scale;
      const bw = b.w * scale;
      const bd = b.d * scale;
      if (bx + bw < -400 || bx > 400 || bz + bd < -400 || bz > 400) continue;
      ctx.fillRect(bx, bz, bw, bd);
    }

    // Upright street name labels anchored cleanly along nearby road corridors (clear of intersections & player)
    if (scale >= 0.65) {
      const snapRoad = (v: number) => Math.round(v / 52) * 52;
      const anchorZ = snapRoad(s.playerZ) + 26;
      const anchorX = snapRoad(s.playerX) + 26;
      ctx.save();
      ctx.font = '800 10px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const rl of ALL_ROAD_LABELS) {
        const worldOff = rl.axis === 'z' ? (rl.coord - s.playerX) * scale : (rl.coord - s.playerZ) * scale;
        if (Math.abs(worldOff) > 150) continue;

        const lx = rl.axis === 'z' ? (rl.coord - s.playerX) * scale : (anchorX - s.playerX) * scale;
        const lz = rl.axis === 'z' ? (anchorZ - s.playerZ) * scale : (rl.coord - s.playerZ) * scale;
        const distPx = Math.hypot(lx, lz);
        if (distPx < 16 || distPx > 144) continue;

        ctx.save();
        ctx.translate(lx, lz);
        ctx.rotate(rotUndo);
        const text = rl.shortName;
        const tw = ctx.measureText(text).width + 8;
        ctx.fillStyle = 'rgba(10, 12, 24, 0.82)';
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -7, tw, 14, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(111, 245, 255, 0.24)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.fillStyle = '#e2edf8';
        ctx.fillText(text, 0, 0.5);
        ctx.restore();
      }
      ctx.restore();
    }

    // Road-following GPS Route Plotting (user waypoint + active mission!)
    let activeGpsDist: number | null = null;
    let activeGpsLabel = '';
    let activeGpsColor = '#ffca3a';

    if (s.waypoint) {
      const dist = this.drawGpsRoute(ctx, s.playerX, s.playerZ, s.waypoint.x, s.waypoint.z, scale, '#ffca3a', dashOffset);
      activeGpsDist = dist;
      activeGpsLabel = 'GPS';
      activeGpsColor = '#ffca3a';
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
      this.mapGpsEl.style.borderColor = activeGpsColor;
      this.mapGpsEl.textContent = `${activeGpsLabel} • ${Math.round(activeGpsDist)} m`;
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

    // Nearby civilian vehicles & city buses rendered as oriented neon mini-cars / transit coaches
    for (const c of s.carBlips) {
      if (c.isPolice) continue;
      const cx = (c.x - s.playerX) * scale;
      const cz = (c.z - s.playerZ) * scale;
      if (cx * cx + cz * cz > (radarR + 20) * (radarR + 20) && !this.mapExpanded && !c.isBus) continue;
      const bodyCol = c.isBus ? '#0ec4b8' : c.isParked ? '#ffe066' : '#c8faff';
      const glowCol = c.isBus ? 'rgba(14, 196, 184, 0.38)' : c.isParked ? 'rgba(255, 210, 64, 0.35)' : 'rgba(29, 242, 255, 0.32)';
      ctx.save();
      ctx.translate(cx, cz);
      if (typeof c.yaw === 'number') {
        ctx.rotate(Math.PI - c.yaw);
        if (c.isBus) {
          ctx.fillStyle = glowCol;
          ctx.beginPath();
          ctx.roundRect(-5.2, -9.2, 10.4, 18.4, 2.4);
          ctx.fill();
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.roundRect(-3.4, -7.2, 6.8, 14.4, 1.4);
          ctx.fill();
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 1.0;
          ctx.stroke();
          ctx.fillStyle = '#0f2537';
          ctx.fillRect(-2.4, -5.0, 4.8, 2.4);
        } else {
          // Subtle forward headlight beam + rear taillights on moving vehicles so traffic direction reads instantly
          if (!c.isParked) {
            const hlGrad = ctx.createRadialGradient(0, -5.2, 0.6, 0, -9.5, 8.5);
            hlGrad.addColorStop(0, 'rgba(255, 250, 210, 0.42)');
            hlGrad.addColorStop(1, 'rgba(255, 250, 210, 0)');
            ctx.fillStyle = hlGrad;
            ctx.beginPath();
            ctx.moveTo(-2.2, -5.0);
            ctx.lineTo(-4.8, -12.5);
            ctx.lineTo(4.8, -12.5);
            ctx.lineTo(2.2, -5.0);
            ctx.closePath();
            ctx.fill();
          }
          ctx.fillStyle = glowCol;
          ctx.beginPath();
          ctx.roundRect(-5.0, -7.2, 10.0, 14.4, 2.6);
          ctx.fill();
          ctx.fillStyle = 'rgba(10, 6, 20, 0.94)';
          ctx.beginPath();
          ctx.roundRect(-3.9, -6.1, 7.8, 12.2, 2.0);
          ctx.fill();
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.roundRect(-2.8, -4.9, 5.6, 9.8, 1.3);
          ctx.fill();
          // Aqua-tinted windshield facing heading direction & red rear brake-light bar
          ctx.fillStyle = c.isParked ? '#382a54' : '#0fa3c9';
          ctx.fillRect(-2.0, -3.0, 4.0, 2.3);
          if (!c.isParked) {
            ctx.fillStyle = '#ff4d5a';
            ctx.fillRect(-2.1, 4.1, 4.2, 1.1);
          }
        }
      } else {
        ctx.fillStyle = bodyCol;
        ctx.fillRect(-3.0, -3.0, 6.0, 6.0);
      }
      ctx.restore();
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

    // Synced Multiplayer Crew Heist Objective
    if (s.mpHeist && s.mpHeist.phase !== 'lobby' && s.mpHeist.phase !== 'completed') {
      const pt = s.mpHeist.phase === 'escape' ? s.mpHeist.escapePos : s.mpHeist.targetPos;
      const hx = (pt.x - s.playerX) * scale;
      const hz = (pt.z - s.playerZ) * scale;
      const [bx, by] = clampToRim(hx, hz, rimPad);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rotUndo);
      ctx.fillStyle = s.mpHeist.phase === 'escape' ? '#3dff9e' : '#ffcf48';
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
      ctx.fillText(s.mpHeist.phase === 'escape' ? 'E' : '$', 0, 0.5);
      ctx.restore();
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

    ctx.restore();

    // Retro 80s neon CRT scanline shimmer & rotating radar sweep wedge over clipped face
    ctx.save();
    ctx.beginPath();
    if (this.mapExpanded) {
      ctx.rect(0, 0, size, size);
    } else {
      ctx.arc(half, half, radarR, 0, Math.PI * 2);
    }
    ctx.clip();

    // Rotating synthwave radar sweep beam (cyan leading edge fading to magenta)
    const sweepAng = (nowMs * 0.00145) % (Math.PI * 2);
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(sweepAng);
    const sweepGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, radarR);
    sweepGrad.addColorStop(0, 'rgba(29, 242, 255, 0.02)');
    sweepGrad.addColorStop(0.75, 'rgba(29, 242, 255, 0.14)');
    sweepGrad.addColorStop(1, 'rgba(255, 94, 196, 0.22)');
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radarR, -0.52, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(111, 245, 255, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(radarR, 0);
    ctx.stroke();
    ctx.restore();

    // Subtle 80s CRT horizontal scanlines + outer glass edge vignette
    ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
    for (let y = 0; y < size; y += 6) {
      ctx.fillRect(0, y, size, 1.5);
    }
    const edgeVig = ctx.createRadialGradient(half, half, radarR * 0.56, half, half, radarR);
    edgeVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    edgeVig.addColorStop(1, 'rgba(8, 3, 18, 0.44)');
    ctx.fillStyle = edgeVig;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();

    // Circular GTA-style range rings, curved Health/Armor bezel arcs, 30° compass ticks & rotating cardinals (N, E, S, W)
    if (!this.mapExpanded) {
      ctx.save();
      ctx.translate(half, half);

      // Subtle inner neon crosshair + concentric distance rings
      ctx.strokeStyle = 'rgba(29, 242, 255, 0.16)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-radarR, 0);
      ctx.lineTo(radarR, 0);
      ctx.moveTo(0, -radarR);
      ctx.lineTo(0, radarR);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(29, 242, 255, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, radarR * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 94, 196, 0.20)';
      ctx.beginPath();
      ctx.arc(0, 0, radarR * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Curved GTA-style Health (bottom-left) & Armor (bottom-right) outer rim arcs
      const hpRatio = Math.max(0, Math.min(1, s.health / Math.max(1, s.maxHealth)));
      const armRatio = Math.max(0, Math.min(1, s.armor / 100));
      const arcR = radarR - 3.5;
      ctx.lineCap = 'round';
      ctx.lineWidth = 4.2;
      // Track backgrounds
      ctx.strokeStyle = 'rgba(8, 12, 20, 0.75)';
      ctx.beginPath();
      ctx.arc(0, 0, arcR, Math.PI * 0.58, Math.PI * 0.94);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, arcR, Math.PI * 0.06, Math.PI * 0.42);
      ctx.stroke();
      // Active Health fill
      if (hpRatio > 0.01) {
        ctx.strokeStyle = hpRatio < 0.3 ? '#ff4757' : '#3ad167';
        ctx.beginPath();
        ctx.arc(0, 0, arcR, Math.PI * 0.58, Math.PI * 0.58 + Math.PI * 0.36 * hpRatio);
        ctx.stroke();
      }
      // Active Armor fill
      if (armRatio > 0.01) {
        ctx.strokeStyle = '#3ec6ff';
        ctx.beginPath();
        ctx.arc(0, 0, arcR, Math.PI * 0.42 - Math.PI * 0.36 * armRatio, Math.PI * 0.42);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';

      // Outer compass ring
      ctx.strokeStyle = 'rgba(255, 94, 196, 0.44)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, radarR - 1.5, 0, Math.PI * 2);
      ctx.stroke();

      // 30° rotating bezel ticks
      ctx.strokeStyle = 'rgba(111, 245, 255, 0.46)';
      ctx.lineWidth = 1.4;
      for (let deg = 0; deg < 360; deg += 30) {
        if (deg % 90 === 0) continue;
        const a = (deg * Math.PI) / 180 + rotRad;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (radarR - 10), Math.sin(a) * (radarR - 10));
        ctx.lineTo(Math.cos(a) * (radarR - 4), Math.sin(a) * (radarR - 4));
        ctx.stroke();
      }

      const cardinals: Array<{ label: string; angle: number; color: string }> = [
        { label: 'N', angle: -Math.PI / 2, color: '#ff5ec4' },
        { label: 'E', angle: 0, color: '#6ff5ff' },
        { label: 'S', angle: Math.PI / 2, color: 'rgba(240,235,255,0.88)' },
        { label: 'W', angle: Math.PI, color: 'rgba(240,235,255,0.88)' },
      ];
      ctx.font = '900 12px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const c of cardinals) {
        const a = c.angle + rotRad;
        const cx = Math.cos(a) * (radarR - 14);
        const cy = Math.sin(a) * (radarR - 14);
        ctx.fillStyle = c.label === 'N' ? 'rgba(28, 12, 42, 0.96)' : 'rgba(14, 10, 26, 0.90)';
        ctx.beginPath();
        ctx.arc(cx, cy, c.label === 'N' ? 10.5 : 9.0, 0, Math.PI * 2);
        ctx.fill();
        if (c.label === 'N') {
          ctx.strokeStyle = 'rgba(255, 94, 196, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.fillStyle = c.color;
        ctx.fillText(c.label, cx, cy + 0.5);
      }
      ctx.restore();
    }

    // Player directional chevron in center with forward field-of-view cone & electric-aqua rim
    ctx.save();
    ctx.translate(half, half);
    if (this.mapExpanded) {
      ctx.rotate(Math.PI - s.playerYaw);
    }
    const fovGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
    fovGrad.addColorStop(0, 'rgba(29, 242, 255, 0.30)');
    fovGrad.addColorStop(1, 'rgba(29, 242, 255, 0)');
    ctx.fillStyle = fovGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 52, -Math.PI / 2 - 0.44, -Math.PI / 2 + 0.44);
    ctx.closePath();
    ctx.fill();

    // Subtle pulsing cyan player position halo ring
    const pPulse = 15 + Math.sin(nowMs * 0.0055) * 2.2;
    ctx.strokeStyle = 'rgba(29, 242, 255, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, pPulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1df2ff';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, -14.5);
    ctx.lineTo(10.5, 11);
    ctx.lineTo(0, 5.5);
    ctx.lineTo(-10.5, 11);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#0e0a1a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  public setDirectorHidden(hidden: boolean) {
    this.root.style.visibility = hidden ? 'hidden' : 'visible';
  }

  public dispose() {
    this.wheel3d?.dispose();
    this.wheel3d = null;
    this.root.remove();
  }
}
