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

type LosSantosDistrictHint =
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

interface AiCheckpointDef {
  name: string;
  districtHint: LosSantosDistrictHint;
  action: 'goto' | 'hold' | 'steal_car' | 'assassinate' | 'evade_wanted' | 'deliver_car';
  objective: string;
  dialogue: string;
  timeBonusSec: number;
  cashBonus: number;
  holdSeconds?: number;
  wantedTrigger?: number;
}

interface RewardSummaryDef {
  codename: string;
  reputationBonus: number;
  armorRefill: boolean;
  nitroRefill: boolean;
  bonusCondition: string;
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
  routeStyle: 'downtown' | 'vinewood' | 'coastal' | 'industrial' | 'cross_city';
  heistObjectiveType: HeistObjectiveType;
  complicationModifier: ComplicationModifier;
  randomizedObjectives: string[];
  checkpoints: AiCheckpointDef[];
  wantedStars: number;
  timeLimitSec: number;
  baseReward: number;
  bonusCashMultiplier: number;
  rewardWeaponDrop: RewardWeaponDrop;
  bonusLoot: BonusLootKind;
  rewardSummary: RewardSummaryDef;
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
      description: 'Punchy short mission title in uppercase, max 42 chars.',
    },
    npcName: {
      type: 'string',
      description: 'Short alias/name of the fixer or contact (e.g. CIPHER, DON VITO, KAZE, MALIK).',
    },
    npcRole: {
      type: 'string',
      description: 'Short role tag (e.g. NETRUNNER, SYNDICATE, VIP COURIER, BROKER).',
    },
    smsPreview: {
      type: 'string',
      description: 'Short urgent encrypted message teaser sent to the player burner phone (max 110 chars).',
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
      enum: ['downtown', 'vinewood', 'coastal', 'industrial', 'cross_city'],
      description: 'Los Santos district routing theme across the open-world grid.',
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
      description: '3 to 4 crisp tactical sub-objective strings describing each step.',
    },
    checkpoints: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Short tactical Los Santos checkpoint name (max 34 chars, e.g. "Vinewood Vault Terminal", "Ocean Drive Gate").',
          },
          districtHint: {
            type: 'string',
            enum: [
              'downtown',
              'vinewood',
              'coastal',
              'marina',
              'industrial',
              'chinatown',
              'cyber_strip',
              'arts_district',
              'midtown',
              'suburbs',
              'skyport',
            ],
            description: 'Los Santos city zone where this checkpoint should be placed.',
          },
          action: {
            type: 'string',
            enum: ['goto', 'hold', 'steal_car', 'assassinate', 'evade_wanted', 'deliver_car'],
            description: 'Gameplay action required to clear this checkpoint.',
          },
          objective: {
            type: 'string',
            description: 'Clear 1-line live HUD objective instruction for the player.',
          },
          dialogue: {
            type: 'string',
            description: 'Short fixer radio transmission when this checkpoint starts.',
          },
          timeBonusSec: {
            type: 'integer',
            description: 'Bonus seconds granted when clearing this checkpoint (10 to 35).',
          },
          cashBonus: {
            type: 'integer',
            description: 'Instant cash bonus awarded on clearing this checkpoint (150 to 950).',
          },
          holdSeconds: {
            type: 'number',
            description: 'Seconds to hold position for hold checkpoints (1.2 to 2.8, or 0 for non-hold).',
          },
          wantedTrigger: {
            type: 'integer',
            description: 'Wanted stars triggered at this checkpoint (0 to 4).',
          },
        },
        required: ['name', 'districtHint', 'action', 'objective', 'dialogue', 'timeBonusSec', 'cashBonus'],
      },
      description: '3 to 5 sequential AI-generated mission checkpoints with distinct actions, locations, and payouts.',
    },
    wantedStars: {
      type: 'integer',
      description: 'Police wanted level heat (1 to 4).',
    },
    timeLimitSec: {
      type: 'integer',
      description: 'Mission countdown in seconds (50 to 150).',
    },
    baseReward: {
      type: 'integer',
      description: 'Base cash reward in USD between 1800 and 9500.',
    },
    bonusCashMultiplier: {
      type: 'number',
      description: 'Bonus payout multiplier (1.15 to 1.55) awarded for beating the complication or timer.',
    },
    rewardWeaponDrop: {
      type: 'string',
      enum: ['none', 'grenade', 'rpg', 'rifle', 'smg', 'shotgun'],
      description: 'Bonus weapon crate granted on completion.',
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
      description: 'Bonus reward drop granted on completion.',
    },
    rewardSummary: {
      type: 'object',
      properties: {
        codename: {
          type: 'string',
          description: 'Short stylish payout package label (e.g. "BLACK-OPS WIRE", "CARTEL BOUNTY", "APEX PURSE").',
        },
        reputationBonus: {
          type: 'integer',
          description: 'Reputation/score points awarded on completion (500 to 2500).',
        },
        armorRefill: {
          type: 'boolean',
          description: 'Whether completion refills player armor.',
        },
        nitroRefill: {
          type: 'boolean',
          description: 'Whether completion refills vehicle nitro.',
        },
        bonusCondition: {
          type: 'string',
          description: 'Short bonus payout condition displayed on HUD (max 48 chars).',
        },
      },
      required: ['codename', 'reputationBonus', 'armorRefill', 'nitroRefill', 'bonusCondition'],
    },
    targetName: {
      type: 'string',
      description: 'Codename or name of the HVT target, armored convoy, server vault, or high-value cargo.',
    },
    targetRole: {
      type: 'string',
      description: 'Short tactical descriptor of the target/cargo.',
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
        midpoint: { type: 'string', description: 'Live dispatch mid-mission update.' },
        escalation: { type: 'string', description: 'Live dispatch tactical warning when police heat spikes.' },
        extraction: { type: 'string', description: 'Live dispatch final dropoff instruction.' },
        complete: { type: 'string', description: 'Live dispatch debrief confirming wire payout.' },
      },
      required: ['intro', 'midpoint', 'escalation', 'extraction', 'complete'],
    },
    stageLines: {
      type: 'array',
      items: { type: 'string' },
      description: '3 to 4 short tactical dialogue lines for stages/checkpoints.',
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
    'checkpoints',
    'wantedStars',
    'timeLimitSec',
    'baseReward',
    'bonusCashMultiplier',
    'rewardWeaponDrop',
    'bonusLoot',
    'rewardSummary',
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
      role: 'NETRUNNER & HEISTS',
      phone: '555-0194',
      specialty: 'encrypted bank vaults, server breaches & cyber extractions',
      preferredKind: 'heist',
    },
    vito: {
      name: 'DON VITO',
      role: 'SYNDICATE BOSS',
      phone: '555-0148',
      specialty: 'armored convoy hijackings & high-profile HVT takedowns',
      preferredKind: 'assassination',
    },
    kaze: {
      name: 'KAZE',
      role: 'EXPRESS & DRIFT',
      phone: '555-0177',
      specialty: 'turbo contraband deliveries & midnight street sprints',
      preferredKind: 'delivery',
    },
    malik: {
      name: 'MALIK',
      role: 'STREET BROKER',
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
    streetName?: string;
    targetDistrict?: string;
    wantedLevel?: number;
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
    const district = typeof body.district === 'string' ? body.district.trim().slice(0, 60) : 'Centrum Finansowe (Los Santos Blvd)';
    const streetName = typeof body.streetName === 'string' ? body.streetName.trim().slice(0, 60) : 'LOS SANTOS BLVD';
    const targetDistrict = typeof body.targetDistrict === 'string' ? body.targetDistrict.trim().toLowerCase() : 'any';
    const currentWanted = Math.max(0, Math.min(5, Math.round(Number(body.wantedLevel) || 0)));

    const resolvedKindNote =
      reqKind === 'any'
        ? 'Pick one mission kind — prioritize "heist", "race", or "delivery" (~80% chance), or "assassination" / "getaway".'
        : `Must use kind "${reqKind}".`;

    const districtAnchorMap: Record<string, string> = {
      downtown: 'Focus routeStyle "downtown" and checkpoints in "downtown" / "cyber_strip" / "midtown" (Los Santos Blvd, Financial Core, Neon Cyber St).',
      vinewood: 'Focus routeStyle "vinewood" and checkpoints in "vinewood" / "midtown" (Vinewood Hills Way, Mulholland Vista, Sunset Ave).',
      coastal: 'Focus routeStyle "coastal" and checkpoints in "coastal" / "marina" (Ocean Drive, Coral Palms, Grand Marina Yacht Club).',
      industrial: 'Focus routeStyle "industrial" and checkpoints in "industrial" / "skyport" (Port Przemyslowy, Cargo Terminal, Aerospace Skyport).',
      cyber_strip: 'Focus routeStyle "downtown" and checkpoints in "cyber_strip" / "downtown" (Cyber Strip Blvd, Neon Cyber St, Hollywood Ave).',
      chinatown: 'Focus routeStyle "cross_city" and checkpoints in "chinatown" / "arts_district" / "downtown" (Dragon Gate Ave, Little Tokyo, Jade Pavilion).',
    };
    const districtInstruction =
      districtAnchorMap[targetDistrict] ??
      'Span iconic Los Santos districts (Centrum Finansowe, Cyber Strip, Vinewood Hills, Ocean Drive, Grand Marina, Chinatown, Port Przemyslowy, Sunset Arts District, Skyport).';

    const diffRanges: Record<RequestedDifficulty, { minPay: number; maxPay: number; stars: string; cpPayMax: number }> = {
      street: { minPay: 2200, maxPay: 4000, stars: '1 or 2', cpPayMax: 450 },
      pro: { minPay: 3800, maxPay: 6600, stars: '2 or 3', cpPayMax: 700 },
      legendary: { minPay: 6400, maxPay: 9500, stars: '3 or 4', cpPayMax: 950 },
    };
    const tier = diffRanges[difficulty];
    const entropySeed = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const archetypes: HeistObjectiveType[] =
      reqKind === 'race' || reqKind === 'delivery'
        ? ['hot_courier']
        : ['vault_breach', 'armored_convoy', 'cyber_extract', 'vip_takedown'];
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
      `Design a dynamic, replayable Los Santos open-world ${channel === 'phone' ? 'ENCRYPTED BURNER PHONE CONTRACT' : 'STREET DEAD-DROP MISSION'} for Grand Theft XR.`,
      resolvedKindNote,
      fixer
        ? `Fixer contact: "${fixer.name}" (${fixer.role}), specializing in ${fixer.specialty}. Use "${fixer.name}" as npcName and "${fixer.role}" as npcRole.`
        : 'Invent a memorable Los Santos underground fixer name and role.',
      `Difficulty tier: "${difficulty}" (baseReward $${tier.minPay}-$${tier.maxPay}, per-checkpoint cashBonus $150-$${tier.cpPayMax}, wantedStars ${tier.stars}).`,
      `Player current Los Santos location: ${district} near ${streetName} (current wanted level: ${currentWanted}★).`,
      districtInstruction,
      `Suggested heistObjectiveType: "${suggestedObjective}". Suggested complicationModifier: "${suggestedComplication}".`,
      themeHint ? `Player custom scenario twist: "${themeHint}". Always write ALL titles, descriptions, roles, objectives, dialogues, and bonus conditions in natural, punchy Polish (język polski).` : 'Use crisp, punchy GTA-style Polish (język polski) for ALL mission copy, titles, objectives, dialogues, and fixer lines.',
      `Entropy seed: ${entropySeed}.`,
      `CRITICAL: Generate 3 to 5 sequential, playable "checkpoints" in the checkpoints array:`,
      `- For "heist" (vault_breach/cyber_extract): e.g. [hold (breach bank/server vault), goto (relay/getaway checkpoint), evade_wanted (shake LSPD heat), goto (safehouse dropoff)].`,
      `- For "heist" (armored_convoy): e.g. [steal_car (hijack armored convoy), evade_wanted (lose pursuit), deliver_car (deliver convoy to chop shop)]. Only use "deliver_car" if an earlier checkpoint is "steal_car".`,
      `- For "assassination": e.g. [goto (scout vantage / intercept), assassinate (eliminate HVT & guards), evade_wanted (shake heat), goto (extraction wire drop)].`,
      `- For "delivery": e.g. [hold (load contraband crate), goto (express relay 1), goto (express relay 2), goto (final drop zone in Los Santos)].`,
      `- For "getaway": e.g. [hold (grab crew bag), evade_wanted (lose police pursuit), goto (checkpoint rally), goto (safehouse extraction)].`,
      `- For "race": 4 to 5 "goto" checkpoints across distinct Los Santos districts forming a high-speed illegal street circuit.`,
      `Give every checkpoint a unique Los Santos landmark/street name, matching districtHint, crisp 1-line objective in Polish, radio dialogue in Polish, timeBonusSec (10-30), and cashBonus ($150-$${tier.cpPayMax}).`,
      `Fill rewardSummary with a stylish Polish codename, reputationBonus (600-2400), armorRefill/nitroRefill booleans, and a clear bonusCondition in Polish.`,
    ].join('\n');

    let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: prompt,
          system_instruction:
            'You are a Los Santos open-world crime mission director generating structured multi-checkpoint GTA contracts in Polish (język polski). All user-visible strings (title, npcRole, brief, description, objectives, dialogues, codename, bonusCondition) MUST be in Polish. Output strictly valid JSON matching the schema.',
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
        break;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        // Do not retry auth/quota/invalid-argument client errors
        if (/400|401|403|404|429|API_KEY_INVALID|PERMISSION_DENIED|RESOURCE_EXHAUSTED/i.test(msg)) {
          throw err;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }
    }
    if (!interaction) {
      throw lastErr ?? new Error('EMPTY_RESPONSE');
    }

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('EMPTY_RESPONSE');
    }
    const cleanJsonText = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    const parsed = JSON.parse(cleanJsonText) as Partial<GeneratedMissionPayload>;
    const validKinds: GeneratedKind[] = ['heist', 'assassination', 'delivery', 'race', 'getaway'];
    const primaryPool: GeneratedKind[] = ['heist', 'race', 'delivery'];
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
            : Math.random() < 0.4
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

    const jitterMult = 0.92 + Math.random() * 0.22;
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
      parsed.routeStyle === 'vinewood' ||
      parsed.routeStyle === 'coastal' ||
      parsed.routeStyle === 'industrial' ||
      parsed.routeStyle === 'cross_city'
        ? parsed.routeStyle
        : targetDistrict === 'vinewood' || targetDistrict === 'coastal' || targetDistrict === 'industrial' || targetDistrict === 'downtown'
          ? (targetDistrict as GeneratedMissionPayload['routeStyle'])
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
      ? parsed.stageLines.map((l) => String(l).trim().slice(0, 160)).filter(Boolean).slice(0, 4)
      : [];
    const dispatchDialogues: DispatchDialogues = {
      intro: String(rawDD.intro || stageArr[0] || parsed.npcBrief || 'Encrypted line open — move to the first checkpoint!')
        .trim()
        .slice(0, 180),
      midpoint: String(rawDD.midpoint || stageArr[1] || 'Checkpoint locked — keep your foot down!')
        .trim()
        .slice(0, 180),
      escalation: String(rawDD.escalation || 'Heads up! Police units are converging on your signal!')
        .trim()
        .slice(0, 180),
      extraction: String(rawDD.extraction || stageArr[2] || 'Final stretch! Hit the extraction checkpoint to cash out!')
        .trim()
        .slice(0, 180),
      complete: String(rawDD.complete || 'Contract cleared. Wire payout confirmed in your account!')
        .trim()
        .slice(0, 180),
    };

    // Validate and sanitize Gemini's structured multi-stage checkpoints
    const validDistricts: LosSantosDistrictHint[] = [
      'downtown',
      'vinewood',
      'coastal',
      'marina',
      'industrial',
      'chinatown',
      'cyber_strip',
      'arts_district',
      'midtown',
      'suburbs',
      'skyport',
    ];
    const validActions: AiCheckpointDef['action'][] = ['goto', 'hold', 'steal_car', 'assassinate', 'evade_wanted', 'deliver_car'];
    const rawTime = Math.max(50, Math.min(150, Math.round(Number(parsed.timeLimitSec) || 90)));
    const adjustedTime = complicationModifier === 'tight_timer' ? Math.max(45, Math.round(rawTime * 0.84)) : rawTime;
    const rawStars = Math.max(1, Math.min(4, Math.round(Number(parsed.wantedStars) || 2)));
    const adjustedStars = complicationModifier === 'swat_response' ? Math.min(4, rawStars + 1) : rawStars;

    let seenStealCar = false;
    let seenAssassinate = false;
    const sanitizedCheckpoints: AiCheckpointDef[] = [];
    if (Array.isArray(parsed.checkpoints)) {
      for (const rawCp of parsed.checkpoints.slice(0, 5)) {
        if (!rawCp || typeof rawCp !== 'object') continue;
        const cpObj = rawCp as Partial<AiCheckpointDef>;
        let action: AiCheckpointDef['action'] = validActions.includes(cpObj.action as AiCheckpointDef['action'])
          ? (cpObj.action as AiCheckpointDef['action'])
          : 'goto';
        if (safeKind === 'race') {
          action = 'goto';
        } else {
          // Ensure deliver_car only runs if steal_car already occurred, and prevent duplicate unique scenario spawns
          if (action === 'deliver_car' && !seenStealCar) action = 'goto';
          if (action === 'steal_car') {
            if (seenStealCar) action = 'goto';
            else seenStealCar = true;
          }
          if (action === 'assassinate') {
            if (seenAssassinate) action = 'goto';
            else seenAssassinate = true;
          }
        }
        const fallbackDistrict: LosSantosDistrictHint = validDistricts.includes(targetDistrict as LosSantosDistrictHint)
          ? (targetDistrict as LosSantosDistrictHint)
          : safeRoute === 'cross_city'
            ? validDistricts[sanitizedCheckpoints.length % validDistricts.length]
            : (safeRoute as LosSantosDistrictHint);
        const districtHint: LosSantosDistrictHint = validDistricts.includes(
          cpObj.districtHint as LosSantosDistrictHint,
        )
          ? (cpObj.districtHint as LosSantosDistrictHint)
          : fallbackDistrict;

        const cashBonusRaw = Number(cpObj.cashBonus);
        const cashBonus = Math.round(
          Math.max(150, Math.min(tier.cpPayMax, Number.isFinite(cashBonusRaw) ? cashBonusRaw : 300)) / 25,
        ) * 25;
        const timeBonusRaw = Number(cpObj.timeBonusSec);
        const timeBonusSec = Math.max(8, Math.min(35, Math.round(Number.isFinite(timeBonusRaw) ? timeBonusRaw : 16)));
        const holdRaw = Number(cpObj.holdSeconds);
        const holdSeconds =
          action === 'hold'
            ? Math.max(1.2, Math.min(2.8, Number.isFinite(holdRaw) && holdRaw > 0 ? holdRaw : 1.7))
            : undefined;
        const wtRaw = Number(cpObj.wantedTrigger);
        const wantedTrigger =
          action === 'evade_wanted'
            ? Math.max(1, Math.min(4, Math.round(Number.isFinite(wtRaw) && wtRaw > 0 ? wtRaw : adjustedStars)))
            : Number.isFinite(wtRaw) && wtRaw > 0
              ? Math.min(4, Math.round(wtRaw))
              : undefined;

        sanitizedCheckpoints.push({
          name: String(cpObj.name || `Checkpoint ${sanitizedCheckpoints.length + 1}`).trim().slice(0, 38),
          districtHint,
          action,
          objective: String(cpObj.objective || `Advance to ${cpObj.name || 'next checkpoint'}`).trim().slice(0, 120),
          dialogue: String(cpObj.dialogue || dispatchDialogues.midpoint).trim().slice(0, 175),
          timeBonusSec,
          cashBonus,
          holdSeconds,
          wantedTrigger,
        });
      }
    }

    const objArr =
      sanitizedCheckpoints.length >= 2
        ? sanitizedCheckpoints.map((cp) => cp.name)
        : Array.isArray(parsed.randomizedObjectives)
          ? parsed.randomizedObjectives.map((o) => String(o).trim().slice(0, 96)).filter(Boolean).slice(0, 4)
          : [];

    const rawRS = (parsed.rewardSummary ?? {}) as Partial<RewardSummaryDef>;
    const rewardSummary: RewardSummaryDef = {
      codename: String(rawRS.codename || `${difficulty.toUpperCase()} PAYOUT`).trim().toUpperCase().slice(0, 28),
      reputationBonus: Math.round(
        Math.max(500, Math.min(2600, Number(rawRS.reputationBonus) || (difficulty === 'legendary' ? 1800 : difficulty === 'pro' ? 1200 : 800))) / 50,
      ) * 50,
      armorRefill: typeof rawRS.armorRefill === 'boolean' ? rawRS.armorRefill : difficulty !== 'street',
      nitroRefill: typeof rawRS.nitroRefill === 'boolean' ? rawRS.nitroRefill : true,
      bonusCondition: String(
        rawRS.bonusCondition ||
          (complicationModifier === 'clean_car_bonus'
            ? 'Finish with vehicle health ≥ 76%'
            : complicationModifier === 'tight_timer'
              ? 'Beat the express countdown timer'
              : 'Clear all AI checkpoints before expiry'),
      )
        .trim()
        .slice(0, 56),
    };

    const phoneNum = fixer?.phone ?? `555-01${Math.floor(10 + Math.random() * 89)}`;
    const resolvedNpcName = fixer?.name ?? String(parsed.npcName || 'FIXER').trim().slice(0, 22);
    const resolvedNpcRole = fixer?.role ?? String(parsed.npcRole || 'SYNDICATE').trim().slice(0, 24);

    return {
      kind: safeKind,
      channel,
      fixerId: fixerKey || undefined,
      fixerPhone: phoneNum,
      smsPreview: String(
        parsed.smsPreview ||
          parsed.npcBrief ||
          `Hot contract active in ${district}. Payout $${finalReward}. Are you in?`,
      )
        .trim()
        .slice(0, 130),
      title: String(parsed.title || `${safeKind.toUpperCase()} CONTRACT`).trim().slice(0, 46),
      npcName: resolvedNpcName,
      npcRole: resolvedNpcRole,
      npcBrief: String(parsed.npcBrief || dispatchDialogues.intro).trim().slice(0, 180),
      description: String(parsed.description || 'Dynamic multi-checkpoint contract generated by Gemini.').trim().slice(0, 180),
      routeStyle: safeRoute,
      heistObjectiveType,
      complicationModifier,
      randomizedObjectives:
        objArr.length >= 2
          ? objArr
          : [
              `Breach ${String(parsed.targetName || 'OBJECTIVE').trim().slice(0, 28)}`,
              `Shake pursuit (${adjustedStars}★)`,
              'Reach extraction checkpoint',
            ],
      checkpoints: sanitizedCheckpoints,
      wantedStars: adjustedStars,
      timeLimitSec: adjustedTime,
      baseReward: finalReward,
      bonusCashMultiplier,
      rewardWeaponDrop,
      bonusLoot,
      rewardSummary,
      targetName: String(
        parsed.targetName ||
          (safeKind === 'assassination' ? 'EL VERDUGO' : safeKind === 'delivery' ? 'CRYPTO-CASE' : 'VAULT'),
      )
        .trim()
        .slice(0, 32),
      targetRole: String(
        parsed.targetRole ||
          (heistObjectiveType === 'armored_convoy'
            ? 'ARMORED CONVOY'
            : safeKind === 'assassination'
              ? 'HIGH-VALUE TARGET'
              : 'SYNDICATE VAULT'),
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
        error: 'Gemini returned an empty mission payload. Please try again.',
        code: 'EMPTY_RESPONSE',
      });
      return;
    }
    const isAuthErr = /403|PERMISSION_DENIED|400|API_KEY_INVALID/i.test(msg);
    const isQuotaErr = /429|RESOURCE_EXHAUSTED/i.test(msg);
    const status = /403|PERMISSION_DENIED/i.test(msg)
      ? 403
      : isQuotaErr
        ? 429
        : /400|API_KEY_INVALID/i.test(msg)
          ? 400
          : 502;
    const friendlyError = isAuthErr
      ? 'Gemini API key was rejected. Please check GEMINI_API_KEY in Settings > Secrets.'
      : isQuotaErr
        ? 'Gemini API rate limit reached (429). Wait a moment or upgrade your key in Settings > Secrets.'
        : msg || 'Failed to generate mission via Gemini API.';
    res.status(status).json({
      error: friendlyError,
      code: isAuthErr ? 'API_KEY_ERROR' : isQuotaErr ? 'RATE_LIMITED' : 'GEMINI_UPSTREAM_ERROR',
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
