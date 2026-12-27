import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { MultiplayerHub } from './server/mpHub.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

type RequestedMissionKind = 'any' | 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway';
type GeneratedKind = 'heist' | 'assassination' | 'delivery' | 'race' | 'getaway';
type RequestedDifficulty = 'street' | 'pro' | 'legendary';
type MissionChannel = 'phone' | 'street';
type HeistObjectiveType = 'vault_breach' | 'armored_convoy' | 'cyber_extract' | 'vip_takedown' | 'hot_courier';
type ComplicationModifier = 'swat_response' | 'tight_timer' | 'stealth_escape' | 'heavy_escort' | 'clean_car_bonus';
type RewardWeaponDrop = 'none' | 'grenade' | 'rpg' | 'rifle' | 'smg' | 'shotgun';
type BonusLootKind =
  | 'FULL ARMOR + NITRO'
  | 'HEAVY AMMO CRATE'
  | 'VIP CASH STASH'
  | '2X STUNT BONUS'
  | 'GRENADE + RPG PACK'
  | 'SYNDICATE PAYOUT x1.5';

interface DispatchDialogues {
  intro: string;
  midpoint: string;
  escalation: string;
  extraction: string;
  complete: string;
}

interface GeneratedMissionPayload {
  kind: GeneratedKind;
  channel: MissionChannel;
  fixerId?: string;
  fixerPhone: string;
  smsPreview: string;
  title: string;
  npcName: string;
  npcRole: string;
  npcBrief: string;
  description: string;
  routeStyle: 'downtown' | 'coastal' | 'industrial' | 'cross_city';
  heistObjectiveType: HeistObjectiveType;
  complicationModifier: ComplicationModifier;
  randomizedObjectives: string[];
  wantedStars: number;
  timeLimitSec: number;
  baseReward: number;
  bonusCashMultiplier: number;
  rewardWeaponDrop: RewardWeaponDrop;
  bonusLoot: BonusLootKind;
  targetName: string;
  targetRole: string;
  guardCount: number;
  dispatchCallsign: string;
  dispatchDialogues: DispatchDialogues;
  stageLines: string[];
}

const MISSION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    kind: {
      type: 'string',
      enum: ['heist', 'assassination', 'delivery', 'race', 'getaway'],
      description: 'Mission category: heist, assassination, delivery, race, or getaway.',
    },
    title: {
      type: 'string',
      description: 'Punchy short mission title in uppercase Polish or English, max 42 chars.',
    },
    npcName: {
      type: 'string',
      description: 'Short alias/name of the fixer or contact (e.g. CIPHER, DON VITO, KAZE, MALIK).',
    },
    npcRole: {
      type: 'string',
      description: 'Short role tag (e.g. NETRUNNER, SYNDYKAT, KURIER VIP, BROKER).',
    },
    smsPreview: {
      type: 'string',
      description: 'Short, urgent encrypted SMS message teaser sent to the player burner phone (max 110 chars).',
    },
    npcBrief: {
      type: 'string',
      description: '1-2 sentence atmospheric fixer briefing for the player.',
    },
    description: {
      type: 'string',
      description: '1 sentence concise contract summary for the phone inbox & contracts board.',
    },
    routeStyle: {
      type: 'string',
      enum: ['downtown', 'coastal', 'industrial', 'cross_city'],
      description: 'District routing theme across the open-world grid.',
    },
    heistObjectiveType: {
      type: 'string',
      enum: ['vault_breach', 'armored_convoy', 'cyber_extract', 'vip_takedown', 'hot_courier'],
      description: 'Primary randomized tactical heist/street objective mechanic.',
    },
    complicationModifier: {
      type: 'string',
      enum: ['swat_response', 'tight_timer', 'stealth_escape', 'heavy_escort', 'clean_car_bonus'],
      description: 'Randomized risk twist / payout modifier for this contract.',
    },
    randomizedObjectives: {
      type: 'array',
      items: { type: 'string' },
      description: '2 or 3 crisp tactical sub-objective strings describing each randomized step.',
    },
    wantedStars: {
      type: 'integer',
      description: 'Police wanted level heat (1 to 4).',
    },
    timeLimitSec: {
      type: 'integer',
      description: 'Mission countdown in seconds (45 to 145).',
    },
    baseReward: {
      type: 'integer',
      description: 'Cash reward in USD between 1600 and 9200.',
    },
    bonusCashMultiplier: {
      type: 'number',
      description: 'Optional bonus payout multiplier (1.1 to 1.5) awarded for beating complication or timer.',
    },
    rewardWeaponDrop: {
      type: 'string',
      enum: ['none', 'grenade', 'rpg', 'rifle', 'smg', 'shotgun'],
      description: 'Randomized bonus weapon crate granted on completion (pick grenade, rpg, rifle, smg, shotgun, or none).',
    },
    bonusLoot: {
      type: 'string',
      enum: [
        'FULL ARMOR + NITRO',
        'HEAVY AMMO CRATE',
        'VIP CASH STASH',
        '2X STUNT BONUS',
        'GRENADE + RPG PACK',
        'SYNDICATE PAYOUT x1.5',
      ],
      description: 'Randomized bonus reward drop granted on completion.',
    },
    targetName: {
      type: 'string',
      description: 'Codename or name of the HVT target, armored convoy, server vault, or high-value cargo.',
    },
    targetRole: {
      type: 'string',
      description: 'Short tactical descriptor of the target/cargo (e.g. KONWÓJ PANCERNY, SKARBIEC, KAPSULA KRYPTO).',
    },
    guardCount: {
      type: 'integer',
      description: 'Number of armed guards/bodyguards (2-4 for assassination/convoy, 1-3 for heist, 0 for delivery/race).',
    },
    dispatchCallsign: {
      type: 'string',
      description: 'Encrypted live radio dispatch callsign (e.g. SHADOW-NET, VICE-LINK, APEX-TAC).',
    },
    dispatchDialogues: {
      type: 'object',
      properties: {
        intro: { type: 'string', description: 'Live dispatch opening transmission as contract starts.' },
        midpoint: { type: 'string', description: 'Live dispatch mid-mission update (vault breached, convoy hijacked, or express halfway callout).' },
        escalation: { type: 'string', description: 'Live dispatch tactical warning when police heat or danger spikes.' },
        extraction: { type: 'string', description: 'Live dispatch final stretch/dropoff instruction.' },
        complete: { type: 'string', description: 'Live dispatch debrief confirming wire payout.' },
      },
      required: ['intro', 'midpoint', 'escalation', 'extraction', 'complete'],
    },
    stageLines: {
      type: 'array',
      items: { type: 'string' },
      description: '3 short tactical dialogue lines for stages/checkpoints.',
    },
  },
  required: [
    'kind',
    'title',
    'npcName',
    'npcRole',
    'smsPreview',
    'npcBrief',
    'description',
    'routeStyle',
    'heistObjectiveType',
    'complicationModifier',
    'randomizedObjectives',
    'wantedStars',
    'timeLimitSec',
    'baseReward',
    'bonusCashMultiplier',
    'rewardWeaponDrop',
    'bonusLoot',
    'targetName',
    'targetRole',
    'guardCount',
    'dispatchCallsign',
    'dispatchDialogues',
    'stageLines',
  ],
};

const DISPATCH_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    code: {
      type: 'string',
      description: 'Short encrypted tactical code (e.g. TAC-04, CODE-RED, VIP-DOWN, BOOST-MAX).',
    },
    line: {
      type: 'string',
      description: 'Punchy 1-sentence live radio dispatch callout reacting to player telemetry.',
    },
  },
  required: ['code', 'line'],
};

function createAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const mpHub = new MultiplayerHub(httpServer);
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/api/multiplayer/rooms', (_req, res) => {
    res.json({ rooms: mpHub.getRoomsSummary() });
  });

  const FIXER_PERSONAS: Record<
    string,
    { name: string; role: string; phone: string; specialty: string; preferredKind: RequestedMissionKind }
  > = {
    cipher: {
      name: 'CIPHER',
      role: 'NETRUNNER & SKOKI',
      phone: '555-0194',
      specialty: 'encrypted bank vaults, server breaches & cyber extractions',
      preferredKind: 'heist',
    },
    vito: {
      name: 'DON VITO',
      role: 'SYNDYKAT ZBROJNIOWY',
      phone: '555-0148',
      specialty: 'armored convoy hijackings & high-profile HVT takedowns',
      preferredKind: 'assassination',
    },
    kaze: {
      name: 'KAZE',
      role: 'EKSPRES & DRIFT',
      phone: '555-0177',
      specialty: 'turbo contraband deliveries & midnight street sprints',
      preferredKind: 'delivery',
    },
    malik: {
      name: 'MALIK',
      role: 'BROKER ULICZNY',
      phone: '555-0123',
      specialty: 'chaotic street drops, smash-and-grab getaways & heavy loot crates',
      preferredKind: 'getaway',
    },
  };

  interface GenerateMissionBody {
    kind?: RequestedMissionKind;
    difficulty?: RequestedDifficulty;
    themeHint?: string;
    district?: string;
    channel?: MissionChannel;
    fixerId?: string;
    cash?: number;
  }

  async function generateMissionViaGemini(ai: GoogleGenAI, body: GenerateMissionBody): Promise<GeneratedMissionPayload> {
    const channel: MissionChannel = body.channel === 'street' ? 'street' : 'phone';
    const fixerKey = typeof body.fixerId === 'string' ? body.fixerId.trim().toLowerCase() : '';
    const fixer = FIXER_PERSONAS[fixerKey];
    const reqKind: RequestedMissionKind =
      body.kind === 'heist' ||
      body.kind === 'assassination' ||
      body.kind === 'delivery' ||
      body.kind === 'race' ||
      body.kind === 'getaway'
        ? body.kind
        : fixer?.preferredKind ?? 'any';
    const difficulty: RequestedDifficulty =
      body.difficulty === 'street' || body.difficulty === 'legendary' ? body.difficulty : 'pro';
    const themeHint = typeof body.themeHint === 'string' ? body.themeHint.trim().slice(0, 140) : '';
    const district = typeof body.district === 'string' ? body.district.trim().slice(0, 60) : 'Downtown Los Santos';

    const resolvedKindNote =
      reqKind === 'any'
        ? 'Randomly pick one of: "heist", "race", "delivery", "assassination", or "getaway" (strongly favor randomized heists, street races, and delivery quests with cash rewards).'
        : `Must use kind "${reqKind}".`;

    const diffRanges: Record<RequestedDifficulty, { minPay: number; maxPay: number; stars: string }> = {
      street: { minPay: 2100, maxPay: 3900, stars: '1 or 2' },
      pro: { minPay: 3700, maxPay: 6500, stars: '2 or 3' },
      legendary: { minPay: 6200, maxPay: 9400, stars: '3 or 4' },
    };
    const tier = diffRanges[difficulty];
    const entropySeed = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const archetypes: HeistObjectiveType[] = [
      'vault_breach',
      'armored_convoy',
      'cyber_extract',
      'vip_takedown',
      'hot_courier',
    ];
    const suggestedObjective = archetypes[Math.floor(Math.random() * archetypes.length)];
    const complications: ComplicationModifier[] = [
      'swat_response',
      'tight_timer',
      'stealth_escape',
      'heavy_escort',
      'clean_car_bonus',
    ];
    const suggestedComplication = complications[Math.floor(Math.random() * complications.length)];

    const prompt = [
      `Generate a unique open-world ${channel === 'phone' ? 'ENCRYPTED BURNER PHONE CONTRACT' : 'STREET PAYPHONE / DEAD-DROP MISSION'} for Grand Theft XR (Los Santos / Vice City inspired city).`,
      resolvedKindNote,
      fixer
        ? `Contacting Fixer "${fixer.name}" (${fixer.role}), known for ${fixer.specialty}. Use "${fixer.name}" as npcName and "${fixer.role}" as npcRole.`
        : 'Invent a gritty underground fixer name and role.',
      `Difficulty tier: "${difficulty}" (reward range $${tier.minPay}-$${tier.maxPay}, wantedStars ${tier.stars}).`,
      `Player current district: ${district}.`,
      `Suggested heistObjectiveType: "${suggestedObjective}" (or match kind appropriately: vault_breach / armored_convoy / cyber_extract / vip_takedown / hot_courier).`,
      `Suggested complicationModifier: "${suggestedComplication}".`,
      themeHint ? `Player custom twist/request: "${themeHint}".` : 'Invent a fresh, high-octane randomized heist objective & street payout.',
      `Entropy seed for novelty: ${entropySeed}.`,
      `Make titles, smsPreview, randomizedObjectives, targetName, dispatchDialogues, and stageLines punchy in Polish with GTA-style underground slang (or match the language of the custom twist).`,
      `For "armored_convoy": target is an armored syndicate sports/muscle car guarded by crew — steal the vehicle & deliver it to the dropoff.`,
      `For "vault_breach" / "cyber_extract": armed guards protect a vault or server terminal — breach it (hold position), lose police heat, and extract.`,
      `For "vip_takedown" / "assassination": eliminate HVT protected by 2-4 bodyguards, shake pursuit, and extract.`,
      `For "hot_courier" / "delivery": grab hot cargo, blast through cross-city checkpoints under timer pressure, and deliver for cash.`,
      `For "race": underground street race across city avenues through timed checkpoints against rival racers for a big cash payout.`,
      `Randomize rewardWeaponDrop ("grenade", "rpg", "rifle", "smg", "shotgun", or "none") and bonusCashMultiplier (1.15 - 1.50).`,
      `Fill all 5 dispatchDialogues fields (intro, midpoint, escalation, extraction, complete) and 2-3 randomizedObjectives items.`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are an underground crime fixer & encrypted burner-phone broker designing dynamic street missions and heists with randomized objectives and rewards. Output strictly valid JSON matching the schema.',
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: MISSION_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('EMPTY_RESPONSE');
    }

    const parsed = JSON.parse(rawText) as Partial<GeneratedMissionPayload>;
    const validKinds: GeneratedKind[] = ['heist', 'assassination', 'delivery', 'race', 'getaway'];
    const primaryPool: GeneratedKind[] = ['heist', 'race', 'delivery', 'assassination', 'getaway'];
    const safeKind: GeneratedKind = validKinds.includes(parsed.kind as GeneratedKind)
      ? (parsed.kind as GeneratedKind)
      : reqKind === 'any'
        ? primaryPool[Math.floor(Math.random() * primaryPool.length)]
        : reqKind;

    const validObjTypes: HeistObjectiveType[] = [
      'vault_breach',
      'armored_convoy',
      'cyber_extract',
      'vip_takedown',
      'hot_courier',
    ];
    const defaultObjType: HeistObjectiveType =
      safeKind === 'assassination'
        ? 'vip_takedown'
        : safeKind === 'delivery' || safeKind === 'race'
          ? 'hot_courier'
          : safeKind === 'getaway'
            ? 'cyber_extract'
            : Math.random() < 0.45
              ? 'armored_convoy'
              : 'vault_breach';
    const heistObjectiveType: HeistObjectiveType = validObjTypes.includes(
      parsed.heistObjectiveType as HeistObjectiveType,
    )
      ? (parsed.heistObjectiveType as HeistObjectiveType)
      : defaultObjType;

    const validComps: ComplicationModifier[] = [
      'swat_response',
      'tight_timer',
      'stealth_escape',
      'heavy_escort',
      'clean_car_bonus',
    ];
    const complicationModifier: ComplicationModifier = validComps.includes(
      parsed.complicationModifier as ComplicationModifier,
    )
      ? (parsed.complicationModifier as ComplicationModifier)
      : suggestedComplication;

    const jitterMult = 0.88 + Math.random() * 0.34;
    const clampedBase = Math.max(tier.minPay, Math.min(tier.maxPay, Number(parsed.baseReward) || tier.minPay));
    const finalReward = Math.round((clampedBase * jitterMult) / 50) * 50;

    const rawMult = Number(parsed.bonusCashMultiplier);
    const bonusCashMultiplier =
      Number.isFinite(rawMult) && rawMult >= 1.05 && rawMult <= 1.65
        ? Math.round(rawMult * 100) / 100
        : Math.round((1.15 + Math.random() * 0.3) * 100) / 100;

    const weaponPool: RewardWeaponDrop[] = ['grenade', 'rpg', 'rifle', 'smg', 'shotgun', 'none'];
    const rewardWeaponDrop: RewardWeaponDrop = weaponPool.includes(parsed.rewardWeaponDrop as RewardWeaponDrop)
      ? (parsed.rewardWeaponDrop as RewardWeaponDrop)
      : weaponPool[Math.floor(Math.random() * (weaponPool.length - 1))];

    const lootPool: BonusLootKind[] = [
      'FULL ARMOR + NITRO',
      'HEAVY AMMO CRATE',
      'VIP CASH STASH',
      '2X STUNT BONUS',
      'GRENADE + RPG PACK',
      'SYNDICATE PAYOUT x1.5',
    ];
    const bonusLoot = lootPool.includes(parsed.bonusLoot as BonusLootKind)
      ? (parsed.bonusLoot as BonusLootKind)
      : lootPool[Math.floor(Math.random() * lootPool.length)];

    const safeRoute: GeneratedMissionPayload['routeStyle'] =
      parsed.routeStyle === 'downtown' ||
      parsed.routeStyle === 'coastal' ||
      parsed.routeStyle === 'industrial' ||
      parsed.routeStyle === 'cross_city'
        ? parsed.routeStyle
        : 'cross_city';

    const needsGuards =
      safeKind === 'assassination' ||
      safeKind === 'heist' ||
      heistObjectiveType === 'armored_convoy' ||
      heistObjectiveType === 'vip_takedown';
    const baseGuardDefault =
      safeKind === 'assassination' || heistObjectiveType === 'vip_takedown' ? 3 : needsGuards ? 2 : 0;
    const guardBoost = complicationModifier === 'heavy_escort' && needsGuards ? 1 : 0;
    const guardCount = needsGuards
      ? Math.max(1, Math.min(4, (Math.round(Number(parsed.guardCount)) || baseGuardDefault) + guardBoost))
      : 0;

    const rawDD = (parsed.dispatchDialogues ?? {}) as Partial<DispatchDialogues>;
    const stageArr = Array.isArray(parsed.stageLines)
      ? parsed.stageLines.map((l) => String(l).trim().slice(0, 160)).filter(Boolean).slice(0, 3)
      : [];
    const dispatchDialogues: DispatchDialogues = {
      intro: String(rawDD.intro || stageArr[0] || parsed.npcBrief || 'Kanał szyfrowany otwarty — ruszaj do celu!')
        .trim()
        .slice(0, 180),
      midpoint: String(rawDD.midpoint || stageArr[1] || 'Cel namierzony — przejmujemy fanty!')
        .trim()
        .slice(0, 180),
      escalation: String(rawDD.escalation || 'Uwaga! Służby namierzyły sygnał — gaz do dechy!')
        .trim()
        .slice(0, 180),
      extraction: String(rawDD.extraction || stageArr[2] || 'Dobra robota! Pędź na punkt ewakuacji po wypłatę!')
        .trim()
        .slice(0, 180),
      complete: String(rawDD.complete || 'Kontrakt zaliczony. Przelew krypto zaksięgowany na koncie!')
        .trim()
        .slice(0, 180),
    };

    const objArr = Array.isArray(parsed.randomizedObjectives)
      ? parsed.randomizedObjectives.map((o) => String(o).trim().slice(0, 96)).filter(Boolean).slice(0, 3)
      : [];

    const phoneNum =
      fixer?.phone ?? `555-01${Math.floor(10 + Math.random() * 89)}`;
    const resolvedNpcName = fixer?.name ?? String(parsed.npcName || 'FIXER').trim().slice(0, 22);
    const resolvedNpcRole = fixer?.role ?? String(parsed.npcRole || 'SYNDYKAT').trim().slice(0, 24);
    const rawTime = Math.max(45, Math.min(150, Math.round(Number(parsed.timeLimitSec) || 85)));
    const adjustedTime = complicationModifier === 'tight_timer' ? Math.max(42, Math.round(rawTime * 0.82)) : rawTime;
    const rawStars = Math.max(1, Math.min(4, Math.round(Number(parsed.wantedStars) || 2)));
    const adjustedStars = complicationModifier === 'swat_response' ? Math.min(4, rawStars + 1) : rawStars;

    return {
      kind: safeKind,
      channel,
      fixerId: fixerKey || undefined,
      fixerPhone: phoneNum,
      smsPreview: String(
        parsed.smsPreview ||
          parsed.npcBrief ||
          `Mam gorące zlecenie w sektorze ${district}. Wypłata $${finalReward}. Bierzesz?`,
      )
        .trim()
        .slice(0, 130),
      title: String(parsed.title || `${safeKind.toUpperCase()} CONTRACT`).trim().slice(0, 46),
      npcName: resolvedNpcName,
      npcRole: resolvedNpcRole,
      npcBrief: String(parsed.npcBrief || dispatchDialogues.intro).trim().slice(0, 180),
      description: String(parsed.description || 'Dynamiczny kontrakt wygenerowany przez sieć podziemia.')
        .trim()
        .slice(0, 180),
      routeStyle: safeRoute,
      heistObjectiveType,
      complicationModifier,
      randomizedObjectives:
        objArr.length >= 2
          ? objArr
          : [
              `Przełam cel: ${String(parsed.targetName || 'OBIEKT').trim().slice(0, 28)}`,
              `Zgub obławę (${adjustedStars}★)`,
              'Dostarcz łup na punkt zrzutu',
            ],
      wantedStars: adjustedStars,
      timeLimitSec: adjustedTime,
      baseReward: finalReward,
      bonusCashMultiplier,
      rewardWeaponDrop,
      bonusLoot,
      targetName: String(
        parsed.targetName ||
          (safeKind === 'assassination' ? 'EL VERDUGO' : safeKind === 'delivery' ? 'KRYPTO-KASETA' : 'SKARBIEC'),
      )
        .trim()
        .slice(0, 32),
      targetRole: String(
        parsed.targetRole ||
          (heistObjectiveType === 'armored_convoy'
            ? 'KONWÓJ PANCERNY'
            : safeKind === 'assassination'
              ? 'CEL WYSOKIEGO RYZYKA'
              : 'SEJF SYNDYKATU'),
      )
        .trim()
        .slice(0, 34),
      guardCount,
      dispatchCallsign: String(parsed.dispatchCallsign || 'VICE-LINK').trim().slice(0, 20),
      dispatchDialogues,
      stageLines:
        stageArr.length >= 2
          ? stageArr
          : [dispatchDialogues.intro, dispatchDialogues.midpoint, dispatchDialogues.extraction],
    };
  }

  function handleGeminiError(err: unknown, res: express.Response) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === 'EMPTY_RESPONSE') {
      res.status(502).json({
        error: 'Gemini returned an empty response. Please try generating again.',
        code: 'EMPTY_RESPONSE',
      });
      return;
    }
    const status =
      /403|PERMISSION_DENIED/i.test(msg)
        ? 403
        : /429|RESOURCE_EXHAUSTED/i.test(msg)
          ? 429
          : /400|API_KEY_INVALID/i.test(msg)
            ? 400
            : 502;
    res.status(status).json({
      error: msg || 'Failed to generate mission via Gemini API.',
      code: 'GEMINI_UPSTREAM_ERROR',
    });
  }

  app.post('/api/missions/generate', async (req, res) => {
    const ai = createAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server (GEMINI_API_KEY). Add it in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }
    try {
      const mission = await generateMissionViaGemini(ai, (req.body ?? {}) as GenerateMissionBody);
      res.json({ ok: true, mission });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  app.post('/api/missions/phone-contract', async (req, res) => {
    const ai = createAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server (GEMINI_API_KEY). Add it in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }
    try {
      const body = (req.body ?? {}) as GenerateMissionBody;
      const mission = await generateMissionViaGemini(ai, {
        ...body,
        channel: body.channel === 'street' ? 'street' : 'phone',
      });
      res.json({ ok: true, mission });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  app.post('/api/missions/dispatch', async (req, res) => {
    const ai = createAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server (GEMINI_API_KEY).',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      title?: string;
      kind?: string;
      event?: string;
      district?: string;
      wantedLevel?: number;
      speedKmh?: number;
      timeLeftSec?: number;
      targetName?: string;
      dispatchCallsign?: string;
    };

    const title = String(body.title || 'OPERACJA').trim().slice(0, 50);
    const kind = String(body.kind || 'heist').trim().slice(0, 20);
    const event = String(body.event || 'midpoint').trim().slice(0, 40);
    const district = String(body.district || 'Los Santos').trim().slice(0, 48);
    const wanted = Math.max(0, Math.min(5, Math.round(Number(body.wantedLevel) || 0)));
    const speedKmh = Math.max(0, Math.round(Number(body.speedKmh) || 0));
    const timeLeft = Math.max(0, Math.round(Number(body.timeLeftSec) || 0));
    const targetName = String(body.targetName || 'CEL').trim().slice(0, 32);
    const callsign = String(body.dispatchCallsign || 'VICE-LINK').trim().slice(0, 20);

    const prompt = [
      `Write one urgent, atmospheric live tactical radio dispatch line in Polish for an open-world action mission.`,
      `Mission: "${title}" (type: ${kind}, target: "${targetName}", callsign: ${callsign}).`,
      `Live trigger event: ${event}.`,
      `Telemetry: district=${district}, wantedStars=${wanted}, speed=${speedKmh}km/h, timeLeft=${timeLeft}s.`,
      `Keep it crisp, urgent, max 16 words, grounded in what is happening right now.`,
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are an underground tactical radio operator giving real-time street dispatch callouts. Output strictly valid JSON matching the schema.',
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DISPATCH_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty dispatch response.', code: 'EMPTY_RESPONSE' });
        return;
      }
      const parsed = JSON.parse(rawText) as { code?: string; line?: string };
      res.json({
        ok: true,
        callsign,
        code: String(parsed.code || 'TAC-LIVE').trim().slice(0, 16),
        line: String(parsed.line || 'Kontynuuj natarcie — monitorujemy kanał!').trim().slice(0, 180),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(502).json({ error: msg || 'Dispatch generation failed.', code: 'GEMINI_UPSTREAM_ERROR' });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const useBuiltBundle = IS_PROD || fs.existsSync(distIndex);

  if (useBuiltBundle) {
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      }),
    );
    app.use('/assets', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.status(404).type('text/plain').send('Asset not found');
    });
    app.use(express.static(distDir, { index: false }));
    app.get('/{*splat}', (_req, res) => {
      if (fs.existsSync(distIndex)) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.sendFile(distIndex);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    // Fallback to Vite dev middleware only when dist/ has not been built yet.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(
        [
          'const sheetsMap = new Map();',
          'export function updateStyle(id, content) {',
          '  let style = sheetsMap.get(id);',
          '  if (!style) {',
          '    style = document.createElement("style");',
          '    style.setAttribute("type", "text/css");',
          '    style.setAttribute("data-vite-dev-id", id);',
          '    document.head.appendChild(style);',
          '    sheetsMap.set(id, style);',
          '  }',
          '  style.textContent = content;',
          '}',
          'export function removeStyle(id) {',
          '  const style = sheetsMap.get(id);',
          '  if (style) { style.remove(); sheetsMap.delete(id); }',
          '}',
          'export function createHotContext() {',
          '  return { data: {}, accept() {}, acceptExports() {}, dispose() {}, prune() {}, decline() {}, invalidate() {}, on() {}, off() {}, send() {} };',
          '}',
          'export function injectQuery(url) { return url; }',
        ].join('\n'),
      );
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Grand Theft XR HTTP + WebSocket server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
