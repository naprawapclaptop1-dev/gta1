export type OutfitStyle = 'street' | 'jacket' | 'vest' | 'suit';
export type HatStyle = 'none' | 'cap' | 'beanie' | 'fedora';
export type BuildSize = 'slim' | 'standard' | 'heavy';

export interface CharacterCustomization {
  skinId: string;
  name: string;
  tagline: string;
  skinColor: number;
  outfitStyle: OutfitStyle;
  shirtColor: number;
  accentColor: number;
  pantsColor: number;
  hairColor: number;
  hatStyle: HatStyle;
  hatColor: number;
  hasSunglasses: boolean;
  hasBandana: boolean;
  bandanaColor: number;
  hasChain: boolean;
  hasBackpack: boolean;
  hasBeard: boolean;
  build: BuildSize;
}

export const SKIN_TONES = [0xf0cbb0, 0xd8a882, 0xc08860, 0x8f5b3a, 0x573623];

export const TOP_SWATCHES = [
  0x28b8c9, // Vice Teal
  0xe62e2d, // Rosso
  0x1d232f, // Obsidian
  0x2c6e49, // Grove Green
  0xff477e, // Neon Magenta
  0xf4f5f7, // Pearl White
  0xff8c1a, // Sunset Orange
  0x344966, // Steel Navy
];

export const PANTS_SWATCHES = [
  0x1e2430, // Dark Denim
  0xeef1f5, // White Linen
  0x364152, // Slate Cargo
  0x594a3c, // Khaki Brown
  0x18191d, // Pitch Black
  0x294466, // Blue Jeans
];

export const HAIR_SWATCHES = [
  0x17120e, // Jet Black
  0x3b281c, // Espresso
  0x6b4b2a, // Chestnut
  0xc9a05c, // Blonde
  0x9e3826, // Auburn
  0x8b909a, // Silver
];

export const CHARACTER_SKINS: CharacterCustomization[] = [
  {
    skinId: 'vice',
    name: 'VICE',
    tagline: 'Coastline, neon lights, and fast rides',
    skinColor: 0xd8a882,
    outfitStyle: 'jacket',
    shirtColor: 0x28b8c9,
    accentColor: 0xf4f5f7,
    pantsColor: 0xeef1f5,
    hairColor: 0x17120e,
    hatStyle: 'none',
    hatColor: 0x1d232f,
    hasSunglasses: true,
    hasBandana: false,
    bandanaColor: 0x28b8c9,
    hasChain: true,
    hasBackpack: false,
    hasBeard: false,
    build: 'standard',
  },
  {
    skinId: 'street',
    name: 'GROVE',
    tagline: 'Neighborhood classic with pure street style',
    skinColor: 0x8f5b3a,
    outfitStyle: 'street',
    shirtColor: 0x2c6e49,
    accentColor: 0xf4f5f7,
    pantsColor: 0x294466,
    hairColor: 0x17120e,
    hatStyle: 'cap',
    hatColor: 0x2c6e49,
    hasSunglasses: false,
    hasBandana: true,
    bandanaColor: 0x1f5938,
    hasChain: true,
    hasBackpack: true,
    hasBeard: false,
    build: 'standard',
  },
  {
    skinId: 'outlaw',
    name: 'OUTLAW',
    tagline: 'Heavy temper and zero rules',
    skinColor: 0xf0cbb0,
    outfitStyle: 'jacket',
    shirtColor: 0xb8292f,
    accentColor: 0x1f2228,
    pantsColor: 0x364152,
    hairColor: 0x6b4b2a,
    hatStyle: 'beanie',
    hatColor: 0x262930,
    hasSunglasses: false,
    hasBandana: false,
    bandanaColor: 0x18191d,
    hasChain: false,
    hasBackpack: false,
    hasBeard: true,
    build: 'heavy',
  },
  {
    skinId: 'don',
    name: 'EL DON',
    tagline: 'Tailored suit, ice cold, big heists',
    skinColor: 0xc08860,
    outfitStyle: 'suit',
    shirtColor: 0x1d232f,
    accentColor: 0xe62e2d,
    pantsColor: 0x18191d,
    hairColor: 0x8b909a,
    hatStyle: 'fedora',
    hatColor: 0x18191d,
    hasSunglasses: true,
    hasBandana: false,
    bandanaColor: 0xe62e2d,
    hasChain: false,
    hasBackpack: false,
    hasBeard: true,
    build: 'standard',
  },
  {
    skinId: 'tactical',
    name: 'NOOSE',
    tagline: 'Tactical vest and full combat readiness',
    skinColor: 0xd8a882,
    outfitStyle: 'vest',
    shirtColor: 0x2c3440,
    accentColor: 0x4b5668,
    pantsColor: 0x1e2430,
    hairColor: 0x3b281c,
    hatStyle: 'cap',
    hatColor: 0x1d232f,
    hasSunglasses: true,
    hasBandana: true,
    bandanaColor: 0x1b1e24,
    hasChain: false,
    hasBackpack: true,
    hasBeard: false,
    build: 'heavy',
  },
  {
    skinId: 'racer',
    name: 'DRIFT',
    tagline: 'Midnight racing and neon drift style',
    skinColor: 0xf0cbb0,
    outfitStyle: 'jacket',
    shirtColor: 0xff477e,
    accentColor: 0x26e6ff,
    pantsColor: 0x18191d,
    hairColor: 0xc9a05c,
    hatStyle: 'beanie',
    hatColor: 0x1d232f,
    hasSunglasses: true,
    hasBandana: false,
    bandanaColor: 0xff477e,
    hasChain: true,
    hasBackpack: false,
    hasBeard: false,
    build: 'slim',
  },
];

export function buildScaleFromSize(build: BuildSize): number {
  if (build === 'slim') return 0.94;
  if (build === 'heavy') return 1.07;
  return 1.0;
}

export function cloneCharacterConfig(cfg: CharacterCustomization): CharacterCustomization {
  return { ...cfg };
}

export function randomizeCharacter(): CharacterCustomization {
  const base = CHARACTER_SKINS[Math.floor(Math.random() * CHARACTER_SKINS.length)];
  const outfits: OutfitStyle[] = ['street', 'jacket', 'vest', 'suit'];
  const hats: HatStyle[] = ['none', 'cap', 'beanie', 'fedora'];
  const builds: BuildSize[] = ['slim', 'standard', 'heavy'];
  const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
  const shirt = pick(TOP_SWATCHES);
  return {
    skinId: 'custom',
    name: base.name,
    tagline: 'Custom Los Santos street style',
    skinColor: pick(SKIN_TONES),
    outfitStyle: pick(outfits),
    shirtColor: shirt,
    accentColor: pick(TOP_SWATCHES),
    pantsColor: pick(PANTS_SWATCHES),
    hairColor: pick(HAIR_SWATCHES),
    hatStyle: pick(hats),
    hatColor: Math.random() > 0.4 ? shirt : 0x1d232f,
    hasSunglasses: Math.random() > 0.35,
    hasBandana: Math.random() > 0.65,
    bandanaColor: shirt,
    hasChain: Math.random() > 0.5,
    hasBackpack: Math.random() > 0.55,
    hasBeard: Math.random() > 0.6,
    build: pick(builds),
  };
}

const STORAGE_KEY = 'gtxr_character_v1';

export function loadCharacterConfig(): CharacterCustomization {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CharacterCustomization>;
      if (parsed && typeof parsed.shirtColor === 'number' && typeof parsed.skinColor === 'number') {
        return {
          ...cloneCharacterConfig(CHARACTER_SKINS[0]),
          ...parsed,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return cloneCharacterConfig(CHARACTER_SKINS[0]);
}

export function saveCharacterConfig(cfg: CharacterCustomization) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}
