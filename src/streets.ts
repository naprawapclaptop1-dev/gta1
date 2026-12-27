import { BEACH_START_X, CELL_STRIDE, ROAD_CENTERS } from './city';

export interface RoadLabel {
  coord: number;
  axis: 'x' | 'z';
  name: string;
  shortName: string;
}

export interface GpsRoute {
  points: Array<{ x: number; z: number }>;
  distanceMeters: number;
}

export interface LocationInfo {
  streetName: string;
  crossStreet: string;
  districtName: string;
  streetStyle?: string;
  streetAccent?: string;
}

// Named North-South avenues (fixed X, running along Z) matching ROAD_CENTERS (-1560..1560)
export const AVENUE_NAMES: Record<number, { name: string; shortName: string }> = {
  [-1560]: { name: 'WEST FRONTIER PKWY', shortName: 'FRONTIER' },
  [-1508]: { name: 'RED MESA LOOP', shortName: 'RED MESA' },
  [-1456]: { name: 'SONORA BADLANDS RD', shortName: 'SONORA' },
  [-1404]: { name: 'DESERT WIND HWY', shortName: 'DESERT HWY' },
  [-1352]: { name: 'SOLAR HORIZON BLVD', shortName: 'SOLAR BLVD' },
  [-1300]: { name: 'GOLD CANYON DR', shortName: 'GOLD CANYON' },
  [-1248]: { name: 'WEST INTERSTATE 95', shortName: 'I-95 WEST' },
  [-1196]: { name: 'MOJAVE OUTLOOK BLVD', shortName: 'MOJAVE' },
  [-1144]: { name: 'SOLAR RIDGE FWY', shortName: 'SOLAR FWY' },
  [-1092]: { name: 'RED ROCK CANYON RD', shortName: 'RED ROCK' },
  [-1040]: { name: 'MIRAGE FLATS BLVD', shortName: 'MIRAGE' },
  [-988]: { name: 'SIERRA MESA AVE', shortName: 'SIERRA MESA' },
  [-936]: { name: 'PACIFIC CLIFF HWY', shortName: 'PACIFIC HWY' },
  [-884]: { name: 'CANYON SUMMIT DR', shortName: 'SUMMIT DR' },
  [-832]: { name: 'REDWOOD CREST', shortName: 'REDWOOD' },
  [-780]: { name: 'OAKLAND RIDGE BLVD', shortName: 'OAKLAND' },
  [-728]: { name: 'RICHMAN ESTATES DR', shortName: 'RICHMAN' },
  [-676]: { name: 'VINEWOOD HILLS WAY', shortName: 'VINEWOOD H.' },
  [-624]: { name: 'MULHOLLAND VISTA', shortName: 'MULHOLLAND' },
  [-572]: { name: 'SUNSET CREST AVE', shortName: 'CREST AVE' },
  [-520]: { name: 'WEST VALLEY HWY', shortName: 'WEST VALLEY' },
  [-468]: { name: 'CANYON RIDGE DR', shortName: 'CANYON DR' },
  [-416]: { name: 'SANTA MONICA PKWY', shortName: 'S. MONICA' },
  [-364]: { name: 'BEL AIR BLVD', shortName: 'BEL AIR' },
  [-312]: { name: 'BEVERLY CREST', shortName: 'BEVERLY' },
  [-260]: { name: 'WESTSIDE PKWY', shortName: 'WESTSIDE' },
  [-208]: { name: 'SUNSET AVE', shortName: 'SUNSET AVE' },
  [-156]: { name: 'HOLLYWOOD AVE', shortName: 'HOLLYWOOD' },
  [-104]: { name: 'PALM GROVE AVE', shortName: 'PALM GROVE' },
  [-52]: { name: 'CYBER STRIP BLVD', shortName: 'CYBER BLVD' },
  [0]: { name: 'LOS SANTOS BLVD', shortName: 'LS BLVD' },
  [52]: { name: 'VICE CENTRAL AVE', shortName: 'VICE AVE' },
  [104]: { name: 'HARBOR BLVD', shortName: 'HARBOR' },
  [156]: { name: 'DRAGON GATE AVE', shortName: 'DRAGON AVE' },
  [208]: { name: 'CHINATOWN WAY', shortName: 'CHINATOWN' },
  [260]: { name: 'MIDTOWN BAY DR', shortName: 'MIDTOWN BAY' },
  [312]: { name: 'JADE PAVILION AVE', shortName: 'JADE AVE' },
  [364]: { name: 'SAKURA BLVD', shortName: 'SAKURA' },
  [416]: { name: 'PARADISE BLVD', shortName: 'PARADISE' },
  [468]: { name: 'SHIPYARD EXPRESS', shortName: 'SHIPYARD' },
  [520]: { name: 'EAST HARBOR PKWY', shortName: 'E. HARBOR' },
  [572]: { name: 'CORAL PALMS AVE', shortName: 'CORAL PALMS' },
  [624]: { name: 'BISCAYNE WAY', shortName: 'BISCAYNE' },
  [676]: { name: 'DIABLO FLATS BLVD', shortName: 'DIABLO' },
  [728]: { name: 'EMERALD COAST AVE', shortName: 'EMERALD' },
  [780]: { name: 'ART DECO ROW', shortName: 'DECO ROW' },
  [832]: { name: 'PROMENADE WAY', shortName: 'PROMENADE' },
  [884]: { name: 'SUNCOAST BLVD', shortName: 'SUNCOAST' },
  [936]: { name: 'BAYSHORE PROMENADE', shortName: 'BAYSHORE' },
  [988]: { name: 'YACHT CLUB WAY', shortName: 'YACHT CLUB' },
  [1040]: { name: 'REGATTA BOULEVARD', shortName: 'REGATTA' },
  [1092]: { name: 'LIGHTHOUSE AVE', shortName: 'LIGHTHOUSE' },
  [1144]: { name: 'OCEAN DRIVE', shortName: 'OCEAN DR' },
  [1196]: { name: 'SUNSET BOARDWALK', shortName: 'BOARDWALK' },
  [1248]: { name: 'ATLANTIC CORNICHE', shortName: 'ATLANTIC' },
  [1300]: { name: 'MARINA VISTA WAY', shortName: 'MARINA V.' },
  [1352]: { name: 'PALM ISLAND BLVD', shortName: 'PALM ISL.' },
  [1404]: { name: 'EMERALD SURF DR', shortName: 'SURF DR' },
  [1456]: { name: 'PELICAN COVE AVE', shortName: 'PELICAN' },
  [1508]: { name: 'BOARDWALK PROMENADE', shortName: 'BOARDWALK' },
  [1560]: { name: 'PACIFIC ESPLANADE', shortName: 'ESPLANADE' },
};

// Named East-West streets (fixed Z, running along X) matching ROAD_CENTERS (-1560..1560)
export const STREET_NAMES: Record<number, { name: string; shortName: string }> = {
  [-1560]: { name: 'NORTH FRONTIER SKYWAY', shortName: 'N. FRONTIER' },
  [-1508]: { name: 'TITAN AEROSPACE RD', shortName: 'TITAN RD' },
  [-1456]: { name: 'VALKYRIE RUNWAY BLVD', shortName: 'VALKYRIE' },
  [-1404]: { name: 'HIGH RIDGE EXPRESS', shortName: 'HIGH RIDGE' },
  [-1352]: { name: 'GLACIER PEAK WAY', shortName: 'GLACIER' },
  [-1300]: { name: 'NORTH INTERSTATE 10', shortName: 'I-10 NORTH' },
  [-1248]: { name: 'NORTH ORBITAL EXPRESS', shortName: 'N. ORBITAL' },
  [-1196]: { name: 'AIRPORT PERIMETER RD', shortName: 'PERIMETER' },
  [-1144]: { name: 'NORTH FREEWAY LOOP', shortName: 'N. FREEWAY' },
  [-1092]: { name: 'SKYPORT RUNWAY RD', shortName: 'RUNWAY RD' },
  [-1040]: { name: 'ORBITAL HANGAR WAY', shortName: 'ORBITAL' },
  [-988]: { name: 'AEROSPACE PKWY', shortName: 'AEROSPACE' },
  [-936]: { name: 'NORTH CANYON LOOP', shortName: 'N. CANYON' },
  [-884]: { name: 'OBSERVATORY RD', shortName: 'OBSERVATORY' },
  [-832]: { name: 'HIGHLAND TERRACE', shortName: 'HIGHLAND' },
  [-780]: { name: 'REFINERY GATEWAY', shortName: 'REFINERY' },
  [-728]: { name: 'NORTH RIDGE PKWY', shortName: 'N. RIDGE' },
  [-676]: { name: 'CONTAINER ROW', shortName: 'CONTAINERS' },
  [-624]: { name: 'STEELWORKS RD', shortName: 'STEELWORKS' },
  [-572]: { name: 'NORTH VALLEY ST', shortName: 'N. VALLEY' },
  [-520]: { name: 'NORTH COAST HWY', shortName: 'N. COAST' },
  [-468]: { name: 'SHIPYARD PKWY', shortName: 'SHIPYARD' },
  [-416]: { name: 'CARGO TERMINAL ST', shortName: 'CARGO ST' },
  [-364]: { name: 'FOUNDRY WAY', shortName: 'FOUNDRY' },
  [-312]: { name: 'HARBOR CROSSING', shortName: 'HARBOR X' },
  [-260]: { name: 'NORTH BAY HWY', shortName: 'NORTH BAY' },
  [-208]: { name: 'DOCKSIDE ST', shortName: 'DOCKSIDE' },
  [-156]: { name: 'PORT INDUSTRIAL ST', shortName: 'PORT ST' },
  [-104]: { name: 'VINEWOOD ST', shortName: 'VINEWOOD' },
  [-52]: { name: 'NEON CYBER ST', shortName: 'NEON ST' },
  [0]: { name: 'CENTRAL CROSS ST', shortName: 'CENTRAL ST' },
  [52]: { name: 'BROWNSTONE ST', shortName: 'BROWNSTONE' },
  [104]: { name: 'MIRAMAR BLVD', shortName: 'MIRAMAR' },
  [156]: { name: 'SOUTH BEACH ST', shortName: 'S. BEACH' },
  [208]: { name: 'TROPICANA ST', shortName: 'TROPICANA' },
  [260]: { name: 'PALM SPRINGS RD', shortName: 'PALM SPR.' },
  [312]: { name: 'LAGUNA BLVD', shortName: 'LAGUNA' },
  [364]: { name: 'FLAMINGO AVE', shortName: 'FLAMINGO' },
  [416]: { name: 'VISTA MAR ST', shortName: 'VISTA MAR' },
  [468]: { name: 'BAYVIEW PKWY', shortName: 'BAYVIEW' },
  [520]: { name: 'RANCHO BLVD', shortName: 'RANCHO' },
  [572]: { name: 'AZTECA CROSSING', shortName: 'AZTECA' },
  [624]: { name: 'CYPRESS HILLS ST', shortName: 'CYPRESS' },
  [676]: { name: 'SAN ANDREAS AVE', shortName: 'S. ANDREAS' },
  [728]: { name: 'VERDANT MEADOWS', shortName: 'VERDANT' },
  [780]: { name: 'SOUTH PALMS ST', shortName: 'S. PALMS' },
  [832]: { name: 'MARINA CRESCENT', shortName: 'MARINA' },
  [884]: { name: 'HARBOR SOUTH BLVD', shortName: 'S. HARBOR' },
  [936]: { name: 'SOUTH PALMS LOOP', shortName: 'S. PALMS' },
  [988]: { name: 'BOTANICAL GARDENS RD', shortName: 'BOTANICAL' },
  [1040]: { name: 'EMERALD TERRACE', shortName: 'EMERALD T.' },
  [1092]: { name: 'HARBORVIEW MARINA ST', shortName: 'HARBORVIEW' },
  [1144]: { name: 'SOUTH COAST LOOP', shortName: 'COAST LOOP' },
  [1196]: { name: 'CORAL REEF PKWY', shortName: 'CORAL REEF' },
  [1248]: { name: 'CAPE HORIZON BLVD', shortName: 'HORIZON' },
  [1300]: { name: 'LAGOON HARBOR WAY', shortName: 'LAGOON' },
  [1352]: { name: 'SOUTH COVE PKWY', shortName: 'S. COVE' },
  [1404]: { name: 'TROPIC BAY ST', shortName: 'TROPIC BAY' },
  [1456]: { name: 'ANCHOR POINT RD', shortName: 'ANCHOR' },
  [1508]: { name: 'SOUTH INTERSTATE 10', shortName: 'I-10 SOUTH' },
  [1560]: { name: 'SUNSET CAPE CORNICHE', shortName: 'SUNSET CAPE' },
};

export const ALL_ROAD_LABELS: RoadLabel[] = [
  ...ROAD_CENTERS.map((coord) => ({
    coord,
    axis: 'z' as const,
    name: AVENUE_NAMES[coord]?.name ?? `AVE ${coord}`,
    shortName: AVENUE_NAMES[coord]?.shortName ?? 'AVE',
  })),
  ...ROAD_CENTERS.map((coord) => ({
    coord,
    axis: 'x' as const,
    name: STREET_NAMES[coord]?.name ?? `ST ${coord}`,
    shortName: STREET_NAMES[coord]?.shortName ?? 'ST',
  })),
];

function nearestRoadCoord(v: number): number {
  let best = ROAD_CENTERS[0];
  let bestDist = Math.abs(v - best);
  for (let i = 1; i < ROAD_CENTERS.length; i++) {
    const d = Math.abs(v - ROAD_CENTERS[i]);
    if (d < bestDist) {
      bestDist = d;
      best = ROAD_CENTERS[i];
    }
  }
  return best;
}

function nearestRoadIndex(v: number): number {
  let bestIdx = 0;
  let bestDist = Math.abs(v - ROAD_CENTERS[0]);
  for (let i = 1; i < ROAD_CENTERS.length; i++) {
    const d = Math.abs(v - ROAD_CENTERS[i]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function getDistrictName(x: number, z: number): string {
  if (x > BEACH_START_X + 10) return 'PLAŻA / PROMENADA MORSKA';
  if (x > BEACH_START_X - 110) return 'OCEAN DRIVE (ART DECO)';
  const bx = Math.floor(x / CELL_STRIDE);
  const bz = Math.floor(z / CELL_STRIDE);
  if (bx >= 20 && bz >= 14) return 'CORAL LAGOON MARINA';
  if (bx >= 20 && bz <= -16) return 'AEROSPACE SKYPORT';
  if (bx <= -21 && bz <= -14) return 'SOLAR BADLANDS';
  if (bx <= -21 && bz >= 14) return 'EMERALD CANYON ESTATES';
  if (bx >= 14 && bz >= 10) return 'GRAND MARINA';
  if (bx <= -16 && bz <= -10) return 'PUSTYNNE KANIONY';
  if (bx <= -15 && bz >= 10) return 'ZIELONE DOLINY';
  if (bx >= 12 && bz <= -12) return 'SKYPORT LOGISTYKA';
  if (bx >= 6 && bx <= 13 && bz >= 1 && bz <= 9) return 'SUNSET ARTS DISTRICT';
  if (bx >= -10 && bx <= -5 && bz >= -10 && bz <= -3) return 'NEO-BRUTALIST QUARTER';
  if (bx >= -10 && bx <= -4 && bz >= 4 && bz <= 10) return 'OLD TOWN COURTYARDS';
  if (bx <= -11 || (bz <= -11 && bx < 2)) return 'WZGÓRZA VINEWOOD';
  if (bx >= 4 && bz <= -4) return 'PORT PRZEMYSŁOWY';
  if (bx >= 2 && bx <= 7 && bz >= -3 && bz <= 0) return 'CHINATOWN / LITTLE TOKYO';
  if (bx === -2 || bx === -1 || bz === -2) return 'CYBER STRIP';
  if (bz === 1 || bz === 2 || bx === -3 || bx === -4) return 'MIDTOWN LOFTS';
  if (bx <= -6 || bz >= 8 || (bx >= 9 && bz >= 4)) return 'PRZEDMIEŚCIA RANCHO';
  if (Math.abs(bx + 0.5) <= 2.6 && Math.abs(bz + 0.5) <= 2.6) return 'CENTRUM FINANSOWE';
  if (bz < -1) return 'ŚRÓDMIEŚCIE';
  return 'ZATOKA PALM';
}

const STREET_STYLES: Array<{ label: string; accent: string }> = [
  { label: 'CYBER NEON • 90 KM/H', accent: '#26e6ff' },
  { label: 'ŚCIEŻKA ROWEROWA • 50 KM/H', accent: '#22c55e' },
  { label: 'BUS-PAS EKSPRES • 70 KM/H', accent: '#f43f5e' },
  { label: 'ALEJA ART DECO • 60 KM/H', accent: '#fbbf24' },
  { label: 'BULWAR MIAMI • 65 KM/H', accent: '#ff5ec4' },
  { label: 'SZLAK KANIONU • 100 KM/H', accent: '#fb923c' },
  { label: 'PROMENADA ARTS • 45 KM/H', accent: '#a855f7' },
  { label: 'KORYTARZ TRAMWAJOWY • 60 KM/H', accent: '#38bdf8' },
];

export function getStreetTheme(coord: number, axis: 'x' | 'z'): { label: string; accent: string; index: number } {
  const hash = Math.abs(Math.round(coord / 52) * 37 + (axis === 'z' ? 11 : 23));
  const index = hash % STREET_STYLES.length;
  return { ...STREET_STYLES[index], index };
}

export function getLocationInfo(x: number, z: number): LocationInfo {
  const aveCoord = nearestRoadCoord(x);
  const stCoord = nearestRoadCoord(z);
  const dAve = Math.abs(x - aveCoord);
  const dSt = Math.abs(z - stCoord);
  const aveName = AVENUE_NAMES[aveCoord]?.name ?? 'LOS SANTOS BLVD';
  const stName = STREET_NAMES[stCoord]?.name ?? 'CENTRAL CROSS ST';

  const onAve = dAve <= dSt;
  const theme = getStreetTheme(onAve ? aveCoord : stCoord, onAve ? 'z' : 'x');
  return {
    streetName: onAve ? aveName : stName,
    crossStreet: onAve ? stName : aveName,
    districtName: getDistrictName(x, z),
    streetStyle: theme.label,
    streetAccent: theme.accent,
  };
}

/**
 * Computes a realistic road-following GPS route between (sx, sz) and (tx, tz)
 * snapped to the 44x44 city street grid (avoids cutting diagonally through skyscrapers).
 */
export function computeGpsRoute(sx: number, sz: number, tx: number, tz: number): GpsRoute {
  const rawDist = Math.hypot(tx - sx, tz - sz);
  if (rawDist < 12) {
    return {
      points: [
        { x: sx, z: sz },
        { x: tx, z: tz },
      ],
      distanceMeters: rawDist,
    };
  }

  // Clamp beach/pier endpoints smoothly onto nearest coastal street intersection
  const nearSxIdx = nearestRoadIndex(sx);
  const nearSzIdx = nearestRoadIndex(sz);
  const nearTxIdx = nearestRoadIndex(tx);
  const nearTzIdx = nearestRoadIndex(tz);

  const sAve = ROAD_CENTERS[nearSxIdx];
  const sSt = ROAD_CENTERS[nearSzIdx];
  const tAve = ROAD_CENTERS[nearTxIdx];
  const tSt = ROAD_CENTERS[nearTzIdx];

  const onStartAve = Math.abs(sx - sAve) <= Math.abs(sz - sSt);
  const onEndAve = Math.abs(tx - tAve) <= Math.abs(tz - tSt);

  // Build candidate Manhattan road routes and pick shortest realistic path
  const clampRoad = (v: number) => Math.max(ROAD_CENTERS[0], Math.min(ROAD_CENTERS[ROAD_CENTERS.length - 1], v));

  const startSnap = onStartAve
    ? { x: sAve, z: clampRoad(sz) }
    : { x: clampRoad(sx), z: sSt };
  const endSnap = onEndAve
    ? { x: tAve, z: clampRoad(tz) }
    : { x: clampRoad(tx), z: tSt };

  const candidates: Array<Array<{ x: number; z: number }>> = [];

  // Option A: Start along nearest avenue -> turn onto target street -> turn onto target avenue
  if (Math.abs(startSnap.x - endSnap.x) > 1 && Math.abs(startSnap.z - endSnap.z) > 1) {
    const midSt = onStartAve ? tSt : sSt;
    const midAve = onStartAve ? sAve : tAve;
    candidates.push([
      { x: sx, z: sz },
      startSnap,
      { x: midAve, z: midSt },
      { x: endSnap.x, z: onEndAve ? midSt : endSnap.z },
      endSnap,
      { x: tx, z: tz },
    ]);

    // Option B: First reach start intersection, then proceed horizontally then vertically
    candidates.push([
      { x: sx, z: sz },
      startSnap,
      { x: sAve, z: sSt },
      { x: tAve, z: sSt },
      { x: tAve, z: tSt },
      endSnap,
      { x: tx, z: tz },
    ]);

    // Option C: First reach start intersection, then proceed vertically then horizontally
    candidates.push([
      { x: sx, z: sz },
      startSnap,
      { x: sAve, z: sSt },
      { x: sAve, z: tSt },
      { x: tAve, z: tSt },
      endSnap,
      { x: tx, z: tz },
    ]);

    // Option D: Direct L-bend on current road -> target street
    candidates.push([
      { x: sx, z: sz },
      startSnap,
      { x: startSnap.x, z: endSnap.z },
      endSnap,
      { x: tx, z: tz },
    ]);
    candidates.push([
      { x: sx, z: sz },
      startSnap,
      { x: endSnap.x, z: startSnap.z },
      endSnap,
      { x: tx, z: tz },
    ]);
  } else {
    candidates.push([
      { x: sx, z: sz },
      startSnap,
      endSnap,
      { x: tx, z: tz },
    ]);
  }

  // Filter out candidates whose interior segment does NOT lie strictly on a road centerline (except very short start/end snaps)
  const isOnRoad = (p1: { x: number; z: number }, p2: { x: number; z: number }) => {
    const dx = Math.abs(p1.x - p2.x);
    const dz = Math.abs(p1.z - p2.z);
    if (dx < 0.8) {
      return ROAD_CENTERS.some((rc) => Math.abs(p1.x - rc) < 1.2);
    }
    if (dz < 0.8) {
      return ROAD_CENTERS.some((rc) => Math.abs(p1.z - rc) < 1.2);
    }
    return false;
  };

  let bestPts = candidates[0];
  let bestLen = Infinity;

  for (const rawPts of candidates) {
    // Deduplicate adjacent identical points
    const pts: Array<{ x: number; z: number }> = [rawPts[0]];
    for (let i = 1; i < rawPts.length; i++) {
      const prev = pts[pts.length - 1];
      if (Math.hypot(rawPts[i].x - prev.x, rawPts[i].z - prev.z) > 1.2) {
        pts.push(rawPts[i]);
      }
    }
    // Check interior segments strictly follow roads
    let valid = true;
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const segLen = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
      total += segLen;
      if (i > 0 && i < pts.length - 2 && segLen > 4 && !isOnRoad(pts[i], pts[i + 1])) {
        valid = false;
        break;
      }
    }
    if (valid && total < bestLen) {
      bestLen = total;
      bestPts = pts;
    }
  }

  // Fallback length computation if needed
  if (!Number.isFinite(bestLen)) {
    bestLen = 0;
    for (let i = 0; i < bestPts.length - 1; i++) {
      bestLen += Math.hypot(bestPts[i + 1].x - bestPts[i].x, bestPts[i + 1].z - bestPts[i].z);
    }
  }

  return { points: bestPts, distanceMeters: bestLen };
}
