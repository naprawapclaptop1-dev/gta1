import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  MP_GANG_COLORS,
  MP_GLOBAL_ROOM_ID,
  MP_HELI_EXTRACTION_LZS,
  MP_HEIST_SCENARIOS,
  MP_RACE_TRACKS,
  MP_TURF_ZONES,
  type ClientToServerMsg,
  type MpChatMessage,
  type MpCrewRole,
  type MpGangState,
  type MpHeliLzDef,
  type MpHeistState,
  type MpRaceState,
  type MpSharedWaypoint,
  type MpTurfPresentGang,
  type MpTurfZoneState,
  type RemotePlayerState,
  type ServerToClientMsg,
} from '../src/multiplayerProtocol.ts';

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomId: string;
  player: RemotePlayerState;
  alive: boolean;
}

interface RoomSession {
  id: string;
  clients: Map<string, ConnectedClient>;
  gangs: Map<string, MpGangState>;
  turfZones: MpTurfZoneState[];
  turfPayoutCountdown: number;
  race: MpRaceState | null;
  raceTimer: NodeJS.Timeout | null;
  heist: MpHeistState | null;
  chat: MpChatMessage[];
  waypoint: MpSharedWaypoint | null;
}

function sanitizeRoomId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 28);
  return cleaned || MP_GLOBAL_ROOM_ID;
}

function sanitizeName(raw: string): string {
  const cleaned = raw
    .replace(/[<>&"'`]/g, '')
    .trim()
    .slice(0, 18);
  return cleaned || `GRACZ-${Math.floor(100 + Math.random() * 899)}`;
}

export class MultiplayerHub {
  private wss: WebSocketServer;
  private rooms = new Map<string, RoomSession>();
  private heartbeatTimer: NodeJS.Timeout;
  private turfTimer: NodeJS.Timeout;

  constructor(httpServer: http.Server) {
    this.wss = new WebSocketServer({ server: httpServer, path: '/ws' });
    this.wss.on('connection', (ws) => this.handleConnection(ws));

    this.heartbeatTimer = setInterval(() => {
      for (const room of this.rooms.values()) {
        for (const client of room.clients.values()) {
          if (!client.alive) {
            client.ws.terminate();
            continue;
          }
          client.alive = false;
          client.ws.ping();
        }
      }
    }, 15000);

    this.turfTimer = setInterval(() => {
      for (const room of this.rooms.values()) {
        if (room.clients.size > 0) {
          this.tickRoomTurfZones(room);
          this.tickRoomHeistExtraction(room);
        }
      }
    }, 1000);
  }

  private computeHeistCrewHeat(room: RoomSession, h: MpHeistState): number {
    let maxHeat = Math.max(3, h.wantedStars || 3);
    for (const m of h.members) {
      const c = room.clients.get(m.id);
      if (c && c.player.wantedLevel > maxHeat) {
        maxHeat = c.player.wantedLevel;
      }
    }
    return Math.min(5, Math.max(1, Math.round(maxHeat)));
  }

  private pickDynamicExtractionLz(room: RoomSession, h: MpHeistState, excludeLzId?: string): MpHeliLzDef {
    const candidates = MP_HELI_EXTRACTION_LZS.filter((lz) => lz.lzId !== excludeLzId);
    let cx = h.targetPos.x;
    let cz = h.targetPos.z;
    let count = 0;
    for (const m of h.members) {
      const c = room.clients.get(m.id);
      if (c && !m.escaped) {
        cx += c.player.x;
        cz += c.player.z;
        count += 1;
      }
    }
    if (count > 0) {
      cx = (cx - h.targetPos.x) / count;
      cz = (cz - h.targetPos.z) / count;
    }

    let bestLz = candidates[0] ?? MP_HELI_EXTRACTION_LZS[0];
    let bestScore = -Infinity;
    for (const lz of candidates) {
      const distVault = Math.hypot(lz.x - h.targetPos.x, lz.z - h.targetPos.z);
      const distCrew = Math.hypot(lz.x - cx, lz.z - cz);
      let score = 0;
      // Strongly prefer LZs outside the immediate bank cordon
      score += distVault >= 115 ? 45 : -30;
      // Sweet spot distance from fleeing crew (120m..320m)
      score += Math.max(0, 40 - Math.abs(distCrew - 210) * 0.18);
      // Friendly gang-controlled turf airspace bonus!
      if (h.gangId && lz.turfZoneId) {
        const tz = room.turfZones.find((z) => z.zoneId === lz.turfZoneId);
        if (tz && tz.ownerGangId === h.gangId && !tz.contested) {
          score += 55;
        }
      }
      score += Math.random() * 28;
      if (score > bestScore) {
        bestScore = score;
        bestLz = lz;
      }
    }
    return bestLz;
  }

  private dispatchHeistChopper(room: RoomSession, h: MpHeistState, isRelocation: boolean, reason?: string) {
    const heat = this.computeHeistCrewHeat(room, h);
    const lz = this.pickDynamicExtractionLz(room, h, h.heliExtraction?.lzId);
    const maxWin = heat >= 5 ? 26 : heat === 4 ? 32 : 38;
    const relocations = isRelocation ? (h.heliExtraction?.relocations ?? 0) + 1 : 0;
    const boardedIds = h.members.filter((m) => m.escaped).map((m) => m.id);
    const gangAirspace =
      !!(h.gangId && lz.turfZoneId && room.turfZones.some((z) => z.zoneId === lz.turfZoneId && z.ownerGangId === h.gangId && !z.contested));

    h.heliExtraction = {
      active: true,
      status: 'inbound',
      lzId: lz.lzId,
      lzName: lz.lzName,
      district: lz.district,
      x: lz.x,
      z: lz.z,
      radius: lz.radius,
      etaSec: isRelocation ? 7 : 8,
      windowSec: maxWin,
      maxWindowSec: maxWin,
      heatLevel: heat,
      relocations,
      flareLit: false,
      flareByName: null,
      bonusPct: (heat >= 4 ? 30 : 25) + (gangAirspace ? 5 : 0),
      boardedMemberIds: boardedIds,
    };
    h.escapePos = { x: lz.x, z: lz.z };

    const msgText = isRelocation
      ? `⚠️ ${reason ?? 'ZBYT GORĄCO!'} Śmigłowiec przenosi się na ${lz.lzName} (${lz.district}) — DOLOT ${h.heliExtraction.etaSec}s!`
      : `🚁 EKSTRAKCJA POWIETRZNA ★${heat}! Śmigłowiec leci na ${lz.lzName} (${lz.district})${gangAirspace ? ' [STREFA GANGU +5%]' : ''} — DOLOT ${h.heliExtraction.etaSec}s!`;

    this.broadcast(room, {
      type: 'mp:heist_heli_event',
      heistId: h.heistId,
      kind: isRelocation ? 'relocated' : 'dispatched',
      lzName: lz.lzName,
      district: lz.district,
      x: lz.x,
      z: lz.z,
      message: msgText,
    });
    this.pushChat(room, 'sys', 'EKSTRAKCJA', msgText, true);
  }

  private tickRoomHeistExtraction(room: RoomSession) {
    const h = room.heist;
    if (!h || (h.phase !== 'getaway' && h.phase !== 'escape')) return;

    if (!h.heliExtraction) {
      this.dispatchHeistChopper(room, h, false);
      this.broadcast(room, { type: 'mp:heist_state', heist: h });
      return;
    }

    const hx = h.heliExtraction;
    if (!hx.active || hx.status === 'departed') return;
    hx.heatLevel = this.computeHeistCrewHeat(room, h);

    if (hx.status === 'inbound') {
      const step = hx.flareLit ? 2 : 1;
      hx.etaSec = Math.max(0, hx.etaSec - step);
      if (hx.etaSec <= 0) {
        hx.status = 'hovering';
        const msgText = `🚁 ŚMIGŁOWIEC NA POZYCJI: ${hx.lzName}! Wbijajcie na LZ i naciśnijcie [E] (${hx.windowSec}s przed relokacją)!`;
        this.broadcast(room, {
          type: 'mp:heist_heli_event',
          heistId: h.heistId,
          kind: 'arrived',
          lzName: hx.lzName,
          district: hx.district,
          x: hx.x,
          z: hx.z,
          message: msgText,
        });
        this.pushChat(room, 'sys', 'EKSTRAKCJA', msgText, true);
      }
      this.broadcast(room, { type: 'mp:heist_state', heist: h });
    } else if (hx.status === 'hovering') {
      hx.windowSec = Math.max(0, hx.windowSec - 1);
      if (hx.windowSec <= 0) {
        this.dispatchHeistChopper(
          room,
          h,
          true,
          `POLICJA ★${hx.heatLevel} NAMIERZYŁA ${hx.lzName}!`,
        );
      }
      this.broadcast(room, { type: 'mp:heist_state', heist: h });
    }
  }

  public getRoomsSummary(): Array<{
    roomId: string;
    players: number;
    hasRace: boolean;
    hasHeist: boolean;
  }> {
    const out: Array<{ roomId: string; players: number; hasRace: boolean; hasHeist: boolean }> = [];
    for (const room of this.rooms.values()) {
      if (room.clients.size === 0) continue;
      out.push({
        roomId: room.id,
        players: room.clients.size,
        hasRace: !!room.race,
        hasHeist: !!room.heist,
      });
    }
    return out.sort((a, b) => b.players - a.players);
  }

  private createInitialTurfZones(): MpTurfZoneState[] {
    return MP_TURF_ZONES.map((z) => ({
      ...z,
      ownerGangId: null,
      ownerGangTag: null,
      ownerGangName: null,
      ownerGangColor: null,
      capturingGangId: null,
      capturingGangTag: null,
      capturingGangColor: null,
      captureProgress: 0,
      contested: false,
      safehouseDominated: false,
      presentGangs: [],
      nextPayoutSec: 15,
    }));
  }

  private getOrCreateRoom(roomId: string): RoomSession {
    let room = this.rooms.get(roomId);
    if (!room) {
      room = {
        id: roomId,
        clients: new Map(),
        gangs: new Map(),
        turfZones: this.createInitialTurfZones(),
        turfPayoutCountdown: 15,
        race: null,
        raceTimer: null,
        heist: null,
        chat: [],
        waypoint: null,
      };
      this.rooms.set(roomId, room);
    }
    return room;
  }

  private tickRoomTurfZones(room: RoomSession) {
    let changed = false;
    room.turfPayoutCountdown = Math.max(0, room.turfPayoutCountdown - 1);

    for (const z of room.turfZones) {
      const gangCounts = new Map<string, MpTurfPresentGang>();
      for (const c of room.clients.values()) {
        if (!c.player.gangId) continue;
        const g = room.gangs.get(c.player.gangId);
        if (!g) continue;
        const dist = Math.hypot(c.player.x - z.x, c.player.z - z.z);
        if (dist <= z.radius) {
          const prev = gangCounts.get(g.gangId);
          if (prev) prev.count += 1;
          else gangCounts.set(g.gangId, { gangId: g.gangId, tag: g.tag, color: g.color, count: 1 });
        }
      }

      const present = Array.from(gangCounts.values()).sort((a, b) => b.count - a.count);
      const prevPresentKey = z.presentGangs.map((p) => `${p.gangId}:${p.count}`).join(',');
      const nextPresentKey = present.map((p) => `${p.gangId}:${p.count}`).join(',');
      if (prevPresentKey !== nextPresentKey) changed = true;
      z.presentGangs = present;

      if (z.nextPayoutSec !== room.turfPayoutCountdown) {
        z.nextPayoutSec = room.turfPayoutCountdown;
        if (room.turfPayoutCountdown % 3 === 0 || room.turfPayoutCountdown === 0) changed = true;
      }

      if (present.length >= 2) {
        if (!z.contested) {
          z.contested = true;
          changed = true;
          this.pushChat(
            room,
            'sys',
            'WOJNA GANGÓW',
            `⚔️ STARCIE O STREFĘ ${z.name}: [${present[0].tag}] vs [${present[1].tag}]!`,
            true,
          );
        }
      } else if (present.length === 1) {
        const gInfo = present[0];
        if (z.contested) {
          z.contested = false;
          changed = true;
        }
        const rate = 11 + (gInfo.count - 1) * 5;
        if (z.ownerGangId === gInfo.gangId) {
          if (z.captureProgress < 100 || z.capturingGangId !== null) {
            z.captureProgress = Math.min(100, z.captureProgress + rate);
            z.capturingGangId = null;
            z.capturingGangTag = null;
            z.capturingGangColor = null;
            changed = true;
          }
        } else {
          if (z.capturingGangId !== gInfo.gangId) {
            // Rival crew starts neutralizing/capturing
            z.capturingGangId = gInfo.gangId;
            z.capturingGangTag = gInfo.tag;
            z.capturingGangColor = gInfo.color;
            z.captureProgress = z.ownerGangId ? Math.max(0, 100 - rate) : rate;
            changed = true;
          } else if (z.ownerGangId && z.captureProgress > 0) {
            // Drain rival owner control to 0 first, then claim!
            z.captureProgress = Math.max(0, z.captureProgress - rate * 1.15);
            if (z.captureProgress <= 0) {
              z.ownerGangId = null;
              z.ownerGangTag = null;
              z.ownerGangName = null;
              z.ownerGangColor = null;
              z.safehouseDominated = false;
            }
            changed = true;
          } else {
            z.captureProgress = Math.min(100, z.captureProgress + rate);
            changed = true;
            if (z.captureProgress >= 100) {
              const fullGang = room.gangs.get(gInfo.gangId);
              if (fullGang) {
                z.ownerGangId = fullGang.gangId;
                z.ownerGangTag = fullGang.tag;
                z.ownerGangName = fullGang.name;
                z.ownerGangColor = fullGang.color;
                z.capturingGangId = null;
                z.capturingGangTag = null;
                z.capturingGangColor = null;
                z.safehouseDominated = true;
                this.broadcast(room, {
                  type: 'mp:turf_captured',
                  zoneId: z.zoneId,
                  zoneName: z.name,
                  gangTag: fullGang.tag,
                  gangName: fullGang.name,
                  gangColor: fullGang.color,
                });
                this.pushChat(
                  room,
                  'sys',
                  'TERYTORIUM',
                  `🏴 [${fullGang.tag}] ${fullGang.name} przejął dzielnicę ${z.name} (+ Kryjówka ${z.safehouseName})!`,
                  true,
                );
              }
            }
          }
        }
      } else {
        if (z.contested) {
          z.contested = false;
          changed = true;
        }
        if (z.capturingGangId) {
          if (z.ownerGangId) {
            z.captureProgress = Math.min(100, z.captureProgress + 6);
            if (z.captureProgress >= 100) {
              z.capturingGangId = null;
              z.capturingGangTag = null;
              z.capturingGangColor = null;
            }
          } else {
            z.captureProgress = Math.max(0, z.captureProgress - 6);
            if (z.captureProgress <= 0) {
              z.capturingGangId = null;
              z.capturingGangTag = null;
              z.capturingGangColor = null;
            }
          }
          changed = true;
        }
      }
    }

    // Territory Income & Safehouse Domination Payout every 15 seconds
    if (room.turfPayoutCountdown <= 0) {
      room.turfPayoutCountdown = 15;
      for (const z of room.turfZones) z.nextPayoutSec = 15;
      changed = true;

      for (const gang of room.gangs.values()) {
        const owned = room.turfZones.filter((z) => z.ownerGangId === gang.gangId && !z.contested);
        if (owned.length === 0) continue;
        const baseSum = owned.reduce((acc, z) => acc + z.incomePerTick, 0);
        const dominationBonus = owned.length >= 2;
        const mult = owned.length >= 4 ? 1.5 : owned.length >= 2 ? 1.25 : 1.0;
        const amount = Math.round(baseSum * mult);
        const summary = owned.map((z) => z.district).join(', ');
        for (const m of gang.members) {
          const tc = room.clients.get(m.id);
          if (tc) {
            this.send(tc.ws, {
              type: 'mp:turf_payout',
              amount,
              ownedCount: owned.length,
              dominationBonus,
              districtSummary: summary,
            });
          }
        }
      }
    }

    if (changed) {
      this.broadcast(room, { type: 'mp:turf_state', zones: room.turfZones });
    }
  }

  private getRoomGangsList(room: RoomSession): MpGangState[] {
    return Array.from(room.gangs.values()).sort((a, b) => b.members.length - a.members.length || a.createdAt - b.createdAt);
  }

  private detachClientFromGang(room: RoomSession, client: ConnectedClient, announce = true): boolean {
    const prevGangId = client.player.gangId;
    if (!prevGangId) return false;
    const gang = room.gangs.get(prevGangId);
    client.player.gangId = null;
    client.player.gangTag = null;
    client.player.gangColor = null;
    if (!gang) return true;
    const before = gang.members.length;
    gang.members = gang.members.filter((m) => m.id !== client.id);
    if (gang.members.length === before) return false;
    if (gang.members.length === 0) {
      room.gangs.delete(gang.gangId);
      let turfChanged = false;
      for (const z of room.turfZones) {
        if (z.ownerGangId === gang.gangId) {
          z.ownerGangId = null;
          z.ownerGangTag = null;
          z.ownerGangName = null;
          z.ownerGangColor = null;
          z.safehouseDominated = false;
          z.captureProgress = 0;
          turfChanged = true;
        }
        if (z.capturingGangId === gang.gangId) {
          z.capturingGangId = null;
          z.capturingGangTag = null;
          z.capturingGangColor = null;
          turfChanged = true;
        }
      }
      if (turfChanged) {
        this.broadcast(room, { type: 'mp:turf_state', zones: room.turfZones });
      }
      if (announce) {
        this.pushChat(room, 'sys', 'GANG', `Gang [${gang.tag}] ${gang.name} został rozwiązany.`, true);
      }
    } else if (gang.leaderId === client.id) {
      gang.leaderId = gang.members[0].id;
      gang.leaderName = gang.members[0].name;
      gang.members[0].role = 'BOSS';
      if (announce) {
        this.pushChat(room, 'sys', 'GANG', `${gang.leaderName} przejął dowodzenie w gangu [${gang.tag}] ${gang.name}!`, true);
      }
    } else if (announce) {
      this.pushChat(room, 'sys', 'GANG', `${client.player.name} opuścił gang [${gang.tag}] ${gang.name}.`, true);
    }
    this.broadcast(room, { type: 'mp:gangs_state', gangs: this.getRoomGangsList(room) });
    this.broadcast(room, { type: 'mp:player_state', player: client.player }, client.id);
    return true;
  }

  private send(ws: WebSocket, msg: ServerToClientMsg) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private broadcast(room: RoomSession, msg: ServerToClientMsg, excludeId?: string) {
    const raw = JSON.stringify(msg);
    for (const [cid, client] of room.clients) {
      if (cid === excludeId) continue;
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(raw);
      }
    }
  }

  private pushChat(room: RoomSession, senderId: string, senderName: string, text: string, system = false) {
    const msg: MpChatMessage = {
      id: `m_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      senderId,
      senderName,
      text: text.slice(0, 180),
      system,
      ts: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > 30) room.chat.shift();
    this.broadcast(room, { type: 'mp:chat', message: msg });
  }

  private removeClientFromRoom(client: ConnectedClient) {
    const room = this.rooms.get(client.roomId);
    if (!room) return;
    room.clients.delete(client.id);
    this.detachClientFromGang(room, client, true);
    this.broadcast(room, { type: 'mp:player_left', playerId: client.id, name: client.player.name });
    this.pushChat(room, 'sys', 'ONLINE', `${client.player.name} opuścił miasto.`, true);

    if (room.race) {
      const idx = room.race.participants.findIndex((p) => p.id === client.id);
      if (idx !== -1) {
        room.race.participants.splice(idx, 1);
        if (room.race.participants.length === 0) {
          if (room.raceTimer) {
            clearInterval(room.raceTimer);
            room.raceTimer = null;
          }
          room.race = null;
        } else if (room.race.hostId === client.id) {
          room.race.hostId = room.race.participants[0].id;
          room.race.hostName = room.race.participants[0].name;
        }
        this.broadcast(room, { type: 'mp:race_state', race: room.race });
      }
    }

    if (room.heist) {
      const idx = room.heist.members.findIndex((m) => m.id === client.id);
      if (idx !== -1) {
        room.heist.members.splice(idx, 1);
        if (room.heist.members.length === 0) {
          room.heist = null;
        } else if (room.heist.hostId === client.id) {
          room.heist.hostId = room.heist.members[0].id;
          room.heist.hostName = room.heist.members[0].name;
        }
        this.broadcast(room, { type: 'mp:heist_state', heist: room.heist });
      }
    }

    if (room.clients.size === 0) {
      if (room.raceTimer) {
        clearInterval(room.raceTimer);
        room.raceTimer = null;
      }
      this.rooms.delete(room.id);
    }
  }

  private handleConnection(ws: WebSocket) {
    const id = `p_${crypto.randomUUID().slice(0, 8)}`;
    let client: ConnectedClient | null = null;

    ws.on('pong', () => {
      if (client) client.alive = true;
    });

    ws.on('message', (rawData) => {
      let msg: ClientToServerMsg;
      try {
        msg = JSON.parse(String(rawData)) as ClientToServerMsg;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'mp:join') {
        const nextRoomId = sanitizeRoomId(msg.roomId || MP_GLOBAL_ROOM_ID);
        const safeName = sanitizeName(msg.name || '');

        if (client) {
          this.removeClientFromRoom(client);
        }

        const room = this.getOrCreateRoom(nextRoomId);
        const initialPlayer: RemotePlayerState = {
          id,
          name: safeName,
          roomId: nextRoomId,
          x: 52,
          y: 0,
          z: 0,
          yaw: 0,
          vx: 0,
          vz: 0,
          speed: 0,
          mode: 'foot',
          wantedLevel: 0,
          activity: 'cruise',
          gangId: null,
          gangTag: null,
          gangColor: null,
          character: msg.character,
          updatedAt: Date.now(),
        };

        client = {
          id,
          ws,
          roomId: nextRoomId,
          player: initialPlayer,
          alive: true,
        };
        room.clients.set(id, client);

        const others = Array.from(room.clients.values())
          .filter((c) => c.id !== id)
          .map((c) => c.player);

        this.send(ws, {
          type: 'mp:welcome',
          selfId: id,
          roomId: nextRoomId,
          players: others,
          gangs: this.getRoomGangsList(room),
          turf: room.turfZones,
          race: room.race,
          heist: room.heist,
          chat: room.chat,
          waypoint: room.waypoint,
        });

        this.broadcast(room, { type: 'mp:player_joined', player: initialPlayer }, id);
        this.pushChat(room, 'sys', 'ONLINE', `${safeName} dołączył na żywo do miasta (${nextRoomId}).`, true);
        return;
      }

      if (!client) return;
      const room = this.rooms.get(client.roomId);
      if (!room) return;

      if (msg.type === 'mp:state' && msg.state) {
        const s = msg.state;
        if (!Number.isFinite(s.x) || !Number.isFinite(s.y) || !Number.isFinite(s.z)) return;
        client.player = {
          ...client.player,
          x: s.x,
          y: s.y,
          z: s.z,
          yaw: Number.isFinite(s.yaw) ? s.yaw : client.player.yaw,
          vx: Number.isFinite(s.vx) ? s.vx : 0,
          vz: Number.isFinite(s.vz) ? s.vz : 0,
          speed: Number.isFinite(s.speed) ? s.speed : 0,
          mode: s.mode === 'car' || s.mode === 'heli' ? s.mode : 'foot',
          vehicleKind: s.vehicleKind,
          vehicleName: s.vehicleName?.slice(0, 28),
          bodyColor: s.bodyColor,
          paintFinish: s.paintFinish,
          pearlColor: s.pearlColor,
          rimStyle: s.rimStyle,
          rimColor: s.rimColor,
          spoilerStyle: s.spoilerStyle,
          neonColor: s.neonColor,
          neonMode: s.neonMode,
          nitroActive: !!s.nitroActive,
          nitroFlameColor: s.nitroFlameColor,
          honking: !!s.honking,
          firing: !!s.firing,
          character: s.character ?? client.player.character,
          wantedLevel: Math.max(0, Math.min(5, Number(s.wantedLevel) || 0)),
          activity: s.activity === 'race' || s.activity === 'heist' ? s.activity : 'cruise',
          updatedAt: Date.now(),
        };
        this.broadcast(room, { type: 'mp:player_state', player: client.player }, client.id);
        return;
      }

      if (msg.type === 'mp:chat') {
        const cleanText = String(msg.text ?? '')
          .replace(/[<>\r\n]/g, ' ')
          .trim()
          .slice(0, 160);
        if (!cleanText) return;
        const senderLabel = client.player.gangTag ? `[${client.player.gangTag}] ${client.player.name}` : client.player.name;
        this.pushChat(room, client.id, senderLabel, cleanText, false);
        return;
      }

      // Live Online Player Gangs (create / join / leave / rally / gang radio chat)
      if (msg.type === 'mp:gang_create') {
        const cleanName = String(msg.name ?? '').replace(/[<>&"'`\r\n]/g, '').trim().slice(0, 22);
        const cleanTag = String(msg.tag ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
        const validColor = MP_GANG_COLORS.some((c) => c.css === msg.color) ? msg.color : MP_GANG_COLORS[0].css;
        if (!cleanName || cleanName.length < 2) {
          this.send(ws, { type: 'mp:error', message: 'Podaj nazwę gangu (min. 2 znaki).' });
          return;
        }
        const finalTag = cleanTag.length >= 2 ? cleanTag : cleanName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 3) || 'GNG';
        this.detachClientFromGang(room, client, false);
        const gangId = `gang_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;
        const gang: MpGangState = {
          gangId,
          name: cleanName,
          tag: finalTag,
          color: validColor,
          leaderId: client.id,
          leaderName: client.player.name,
          members: [
            {
              id: client.id,
              name: client.player.name,
              role: 'BOSS',
              joinedAt: Date.now(),
            },
          ],
          rallyPoint: null,
          createdAt: Date.now(),
        };
        room.gangs.set(gangId, gang);
        client.player.gangId = gangId;
        client.player.gangTag = finalTag;
        client.player.gangColor = validColor;
        this.broadcast(room, { type: 'mp:gangs_state', gangs: this.getRoomGangsList(room) });
        this.broadcast(room, { type: 'mp:player_state', player: client.player }, client.id);
        this.pushChat(room, 'sys', 'GANG', `🔥 ${client.player.name} założył gang [${finalTag}] ${cleanName}! Dołącz w zakładce GANGI!`, true);
        return;
      }

      if (msg.type === 'mp:gang_join') {
        const gang = room.gangs.get(msg.gangId);
        if (!gang) {
          this.send(ws, { type: 'mp:error', message: 'Ten gang już nie istnieje.' });
          return;
        }
        if (client.player.gangId === gang.gangId) return;
        this.detachClientFromGang(room, client, false);
        if (!gang.members.some((m) => m.id === client!.id)) {
          gang.members.push({
            id: client.id,
            name: client.player.name,
            role: 'CZŁONEK',
            joinedAt: Date.now(),
          });
        }
        client.player.gangId = gang.gangId;
        client.player.gangTag = gang.tag;
        client.player.gangColor = gang.color;
        this.broadcast(room, { type: 'mp:gangs_state', gangs: this.getRoomGangsList(room) });
        this.broadcast(room, { type: 'mp:player_state', player: client.player }, client.id);
        this.pushChat(room, 'sys', 'GANG', `🤝 ${client.player.name} dołączył do gangu [${gang.tag}] ${gang.name}!`, true);
        return;
      }

      if (msg.type === 'mp:gang_leave') {
        this.detachClientFromGang(room, client, true);
        return;
      }

      if (msg.type === 'mp:gang_rally') {
        if (!client.player.gangId || !Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
        const gang = room.gangs.get(client.player.gangId);
        if (!gang) return;
        const label = (msg.label || `ZBIÓRKA [${gang.tag}] (${client.player.name})`).slice(0, 48);
        gang.rallyPoint = { x: msg.x, z: msg.z, label };
        this.broadcast(room, { type: 'mp:gangs_state', gangs: this.getRoomGangsList(room) });
        for (const m of gang.members) {
          const tc = room.clients.get(m.id);
          if (tc) {
            this.send(tc.ws, {
              type: 'mp:waypoint',
              waypoint: { x: msg.x, z: msg.z, senderName: `[${gang.tag}] ${client.player.name}`, label },
            });
          }
        }
        return;
      }

      if (msg.type === 'mp:gang_chat') {
        if (!client.player.gangId) return;
        const gang = room.gangs.get(client.player.gangId);
        if (!gang) return;
        const cleanText = String(msg.text ?? '').replace(/[<>\r\n]/g, ' ').trim().slice(0, 160);
        if (!cleanText) return;
        const chatMsg: MpChatMessage = {
          id: `gm_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
          senderId: client.id,
          senderName: client.player.name,
          text: cleanText,
          gangTag: gang.tag,
          gangColor: gang.color,
          gangOnly: true,
          ts: Date.now(),
        };
        for (const m of gang.members) {
          const tc = room.clients.get(m.id);
          if (tc) this.send(tc.ws, { type: 'mp:chat', message: chatMsg });
        }
        return;
      }

      if (msg.type === 'mp:share_waypoint') {
        if (!Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
        room.waypoint = {
          x: msg.x,
          z: msg.z,
          senderName: client.player.name,
          label: (msg.label || `PUNKT ZBIÓRKI (${client.player.name})`).slice(0, 48),
        };
        this.broadcast(room, { type: 'mp:waypoint', waypoint: room.waypoint });
        this.pushChat(room, 'sys', 'GPS', `${client.player.name} udostępnił punkt zbiórki na radarze!`, true);
        return;
      }

      // Synced Street Races
      if (msg.type === 'mp:race_create') {
        if (room.race && room.race.status !== 'finished') {
          this.send(ws, { type: 'mp:error', message: 'W tym pokoju trwa już wyścig! Dołącz do niego.' });
          return;
        }
        const track = MP_RACE_TRACKS.find((t) => t.id === msg.trackId) ?? MP_RACE_TRACKS[0];
        if (room.raceTimer) {
          clearInterval(room.raceTimer);
          room.raceTimer = null;
        }
        room.race = {
          raceId: `mpr_${Date.now()}`,
          trackId: track.id,
          title: track.title,
          subtitle: track.subtitle,
          hostId: client.id,
          hostName: client.player.name,
          rewardPool: track.rewardPool,
          status: 'lobby',
          countdownSec: 3,
          startedAt: null,
          checkpoints: track.checkpoints,
          participants: [
            {
              id: client.id,
              name: client.player.name,
              vehicleName: client.player.vehicleName ?? 'PIESZO',
              checkpointIndex: 0,
              finishedAtMs: null,
              rank: null,
            },
          ],
        };
        this.broadcast(room, { type: 'mp:race_state', race: room.race });
        this.pushChat(room, 'sys', 'WYŚCIG', `${client.player.name} otworzył lobby wyścigu: ${track.title}!`, true);
        return;
      }

      if (msg.type === 'mp:race_join') {
        if (!room.race || room.race.status === 'finished') {
          this.send(ws, { type: 'mp:error', message: 'Brak aktywnego lobby wyścigu w tym pokoju.' });
          return;
        }
        if (room.race.status === 'racing') {
          this.send(ws, { type: 'mp:error', message: 'Wyścig już wystartował! Poczekaj na kolejną rundę.' });
          return;
        }
        if (!room.race.participants.some((p) => p.id === client!.id)) {
          room.race.participants.push({
            id: client.id,
            name: client.player.name,
            vehicleName: client.player.vehicleName ?? 'POJAZD',
            checkpointIndex: 0,
            finishedAtMs: null,
            rank: null,
          });
          this.broadcast(room, { type: 'mp:race_state', race: room.race });
          this.pushChat(room, 'sys', 'WYŚCIG', `${client.player.name} ustawił się na starcie!`, true);
        }
        return;
      }

      if (msg.type === 'mp:race_leave') {
        if (!room.race) return;
        room.race.participants = room.race.participants.filter((p) => p.id !== client!.id);
        if (room.race.participants.length === 0) {
          if (room.raceTimer) {
            clearInterval(room.raceTimer);
            room.raceTimer = null;
          }
          room.race = null;
        } else if (room.race.hostId === client.id) {
          room.race.hostId = room.race.participants[0].id;
          room.race.hostName = room.race.participants[0].name;
        }
        this.broadcast(room, { type: 'mp:race_state', race: room.race });
        return;
      }

      if (msg.type === 'mp:race_start') {
        if (!room.race || room.race.hostId !== client.id || room.race.status !== 'lobby') return;
        room.race.status = 'countdown';
        room.race.countdownSec = 3;
        this.broadcast(room, { type: 'mp:race_state', race: room.race });
        if (room.raceTimer) clearInterval(room.raceTimer);
        room.raceTimer = setInterval(() => {
          if (!room.race) {
            if (room.raceTimer) {
              clearInterval(room.raceTimer);
              room.raceTimer = null;
            }
            return;
          }
          room.race.countdownSec -= 1;
          if (room.race.countdownSec <= 0) {
            room.race.status = 'racing';
            room.race.countdownSec = 0;
            room.race.startedAt = Date.now();
            if (room.raceTimer) {
              clearInterval(room.raceTimer);
              room.raceTimer = null;
            }
            this.pushChat(room, 'sys', 'WYŚCIG', `START! ${room.race.title} rozpoczęty!`, true);
          }
          this.broadcast(room, { type: 'mp:race_state', race: room.race });
        }, 1000);
        return;
      }

      if (msg.type === 'mp:race_checkpoint') {
        const race = room.race;
        if (!race || race.raceId !== msg.raceId || race.status !== 'racing') return;
        const part = race.participants.find((p) => p.id === client!.id);
        if (!part || part.finishedAtMs !== null) return;
        if (msg.index !== part.checkpointIndex) return;

        part.checkpointIndex += 1;
        if (part.checkpointIndex >= race.checkpoints.length) {
          part.finishedAtMs = Date.now() - (race.startedAt ?? Date.now());
          const finishedCount = race.participants.filter((p) => p.finishedAtMs !== null).length;
          part.rank = finishedCount;
          const mult = finishedCount === 1 ? 1.0 : finishedCount === 2 ? 0.65 : 0.42;
          const payout = Math.round(race.rewardPool * mult);
          this.send(ws, {
            type: 'mp:race_payout',
            raceId: race.raceId,
            rank: finishedCount,
            payout,
            title: race.title,
          });
          this.pushChat(
            room,
            'sys',
            'WYŚCIG',
            `🏁 ${part.name} ukończył wyścig na ${finishedCount}. miejscu (${(part.finishedAtMs / 1000).toFixed(1)}s)!`,
            true,
          );
          const allDone = race.participants.every((p) => p.finishedAtMs !== null);
          if (allDone) {
            race.status = 'finished';
          }
        }
        this.broadcast(room, { type: 'mp:race_state', race });
        return;
      }

      // Synced Multi-Stage Cooperative Bank Heists (Hack Security -> Drill Vault -> Loot -> Coordinated Getaway)
      if (msg.type === 'mp:heist_create') {
        if (room.heist && room.heist.phase !== 'completed') {
          this.send(ws, { type: 'mp:error', message: 'W tym pokoju trwa już napad ekipy! Dołącz do niego.' });
          return;
        }
        const scen = MP_HEIST_SCENARIOS.find((s) => s.id === msg.scenarioId) ?? MP_HEIST_SCENARIOS[0];
        const role: MpCrewRole = msg.role ?? 'HAKER';
        const hostGang = client.player.gangId ? room.gangs.get(client.player.gangId) ?? null : null;
        room.heist = {
          heistId: `mph_${Date.now()}`,
          scenarioId: scen.id,
          title: scen.title,
          subtitle: scen.subtitle,
          hostId: client.id,
          hostName: client.player.name,
          gangId: hostGang?.gangId ?? null,
          gangTag: hostGang?.tag ?? null,
          gangColor: hostGang?.color ?? null,
          securityPos: { ...scen.securityPos },
          targetPos: { ...scen.targetPos },
          getawayPos: { ...scen.getawayPos },
          escapePos: { ...scen.escapePos },
          rewardPerPlayer: scen.rewardPerPlayer,
          phase: 'lobby',
          securityHackProgress: 0,
          securityDisabled: false,
          drillProgress: 0,
          drillHeat: 0,
          drillJammed: false,
          breachProgress: 0,
          getawayCarReady: false,
          getawayDriverName: null,
          lootBagsCollected: 0,
          lootBagsTotal: scen.lootBagsTotal,
          swatDefeated: 0,
          wantedStars: scen.wantedStars,
          heliExtraction: null,
          members: [
            {
              id: client.id,
              name: client.player.name,
              role,
              ready: true,
              arrived: false,
              inGetawayZone: false,
              lootCarried: 0,
              escaped: false,
            },
          ],
        };
        this.broadcast(room, { type: 'mp:heist_state', heist: room.heist });
        const gangPrefix = hostGang ? `[${hostGang.tag}] ` : '';
        this.pushChat(room, 'sys', 'NAPAD', `${gangPrefix}${client.player.name} otworzył napad bankowy: ${scen.title}!`, true);
        return;
      }

      if (msg.type === 'mp:heist_join') {
        if (!room.heist || room.heist.phase === 'completed') {
          this.send(ws, { type: 'mp:error', message: 'Brak aktywnego napadu ekipy w tym pokoju.' });
          return;
        }
        if (!room.heist.members.some((m) => m.id === client!.id)) {
          const roles: MpCrewRole[] = ['HAKER', 'DEMOLITION', 'KIEROWCA', 'STRZELEC'];
          const usedRoles = new Set(room.heist.members.map((m) => m.role));
          const fallbackRole = roles.find((r) => !usedRoles.has(r)) ?? roles[room.heist.members.length % roles.length];
          const chosenRole = msg.role ?? fallbackRole;
          room.heist.members.push({
            id: client.id,
            name: client.player.name,
            role: chosenRole,
            ready: true,
            arrived: false,
            inGetawayZone: false,
            lootCarried: 0,
            escaped: false,
          });
          this.broadcast(room, { type: 'mp:heist_state', heist: room.heist });
          this.pushChat(room, 'sys', 'NAPAD', `${client.player.name} dołączył do napadu jako ${chosenRole}!`, true);
        }
        return;
      }

      if (msg.type === 'mp:heist_leave') {
        if (!room.heist) return;
        room.heist.members = room.heist.members.filter((m) => m.id !== client!.id);
        if (room.heist.members.length === 0) {
          room.heist = null;
        } else if (room.heist.hostId === client.id) {
          room.heist.hostId = room.heist.members[0].id;
          room.heist.hostName = room.heist.members[0].name;
        }
        this.broadcast(room, { type: 'mp:heist_state', heist: room.heist });
        return;
      }

      if (msg.type === 'mp:heist_ready') {
        if (!room.heist || room.heist.phase !== 'lobby') return;
        const m = room.heist.members.find((x) => x.id === client!.id);
        if (!m) return;
        if (typeof msg.ready === 'boolean') m.ready = msg.ready;
        else m.ready = !m.ready;
        if (msg.role) m.role = msg.role;
        this.broadcast(room, { type: 'mp:heist_state', heist: room.heist });
        return;
      }

      if (msg.type === 'mp:heist_start') {
        if (!room.heist || room.heist.hostId !== client.id || room.heist.phase !== 'lobby') return;
        room.heist.phase = 'approach';
        this.broadcast(room, { type: 'mp:heist_state', heist: room.heist });
        this.pushChat(
          room,
          'sys',
          'NAPAD',
          `🔥 NAPAD NA ${room.heist.title} RUSZYŁ! 1) Zhakuj zabezpieczenia 2) Przewierć skarbiec 3) Wóz ucieczkowy!`,
          true,
        );
        return;
      }

      if (msg.type === 'mp:heist_action') {
        const h = room.heist;
        if (!h || h.heistId !== msg.heistId || h.phase === 'lobby' || h.phase === 'completed') return;
        const member = h.members.find((m) => m.id === client!.id);
        if (!member) return;

        if (msg.action === 'arrive' && h.phase === 'approach') {
          member.arrived = true;
          h.phase = 'hack_security';
          this.pushChat(
            room,
            'sys',
            'NAPAD',
            `💻 ${member.name} pod bankiem! Haker przy terminalu (CYAN) • Kierowca podstawia wóz (ZIELONA STREFA)!`,
            true,
          );
        } else if (msg.action === 'getaway_ready' && (h.phase === 'hack_security' || h.phase === 'drill_vault' || h.phase === 'loot')) {
          member.inGetawayZone = true;
          if (!h.getawayCarReady) {
            h.getawayCarReady = true;
            h.getawayDriverName = member.name;
            this.pushChat(
              room,
              'sys',
              'NAPAD',
              `🚗 WÓZ UCIECZKOWY GOTOWY! ${member.name} czeka przed bankiem (+20% premii za koordynację)!`,
              true,
            );
          }
        } else if (msg.action === 'hack_tick' && h.phase === 'hack_security') {
          member.arrived = true;
          const boost = member.role === 'HAKER' ? 16 : 9;
          h.securityHackProgress = Math.min(100, h.securityHackProgress + boost);
          if (h.securityHackProgress >= 100) {
            h.securityDisabled = true;
            h.phase = 'drill_vault';
            this.pushChat(
              room,
              'sys',
              'NAPAD',
              `⚡ ZABEZPIECZENIA ZŁAMANE! Rozpoczynamy wiercenie pancernego skarbca (strefa ZŁOTA)!`,
              true,
            );
          }
        } else if ((msg.action === 'drill_tick' || msg.action === 'breach_tick') && (h.phase === 'drill_vault' || h.phase === 'breach')) {
          member.arrived = true;
          if (h.drillJammed) {
            // Auto-assist unjam if someone keeps working at the vault
            h.drillJammed = false;
            h.drillHeat = Math.max(25, h.drillHeat - 35);
            this.pushChat(room, 'sys', 'NAPAD', `🔧 ${member.name} odblokował wiertło termiczne!`, true);
          } else {
            const roleBoost = member.role === 'DEMOLITION' ? 15 : member.role === 'HAKER' ? 11 : 9;
            const secBonus = h.securityDisabled ? 3 : 0;
            const prevDrill = h.drillProgress;
            h.drillProgress = Math.min(100, h.drillProgress + roleBoost + secBonus);
            h.breachProgress = h.drillProgress;
            h.drillHeat = Math.min(100, h.drillHeat + 14);
            // Trigger one dramatic mid-drill jam around 55% for teamwork!
            if (prevDrill < 55 && h.drillProgress >= 55 && !h.drillJammed) {
              h.drillJammed = true;
              this.pushChat(room, 'sys', 'NAPAD', `⚠️ WIERTŁO SIĘ ZACIĘŁO (55%)! Naciśnij [E] przy skarbcu aby odblokować!`, true);
            }
            if (h.drillProgress >= 100) {
              h.drillJammed = false;
              h.phase = 'loot';
              this.pushChat(room, 'sys', 'NAPAD', `🔓 SKARBIEC PRZEWIERCONY! Zbierajcie worki ze złotem!`, true);
            }
          }
        } else if (msg.action === 'unjam_drill' && (h.phase === 'drill_vault' || h.phase === 'breach')) {
          if (h.drillJammed) {
            h.drillJammed = false;
            h.drillHeat = 25;
            h.drillProgress = Math.min(100, h.drillProgress + 6);
            h.breachProgress = h.drillProgress;
            this.pushChat(room, 'sys', 'NAPAD', `🔧 ${member.name} błyskawicznie odblokował wiertło! (+6%)`, true);
          }
        } else if (msg.action === 'collect_bag' && h.phase === 'loot') {
          if (h.lootBagsCollected < h.lootBagsTotal) {
            h.lootBagsCollected += 1;
            member.lootCarried += 1;
            if (h.lootBagsCollected >= h.lootBagsTotal) {
              h.phase = 'getaway';
              this.pushChat(
                room,
                'sys',
                'NAPAD',
                h.getawayCarReady
                  ? `💰 ZŁOTO ZEBRANE! Wskakujcie do wozu (${h.getawayDriverName}) — wyznaczamy strefę ekstrakcji śmigłowcem!`
                  : `💰 ZŁOTO ZEBRANE! Koordynujcie ucieczkę ekipy do dynamicznej strefy śmigłowca!`,
                true,
              );
              this.dispatchHeistChopper(room, h, false);
            }
          }
        } else if (msg.action === 'pop_flare' && (h.phase === 'getaway' || h.phase === 'escape')) {
          const hx = h.heliExtraction;
          if (hx && hx.active && hx.status !== 'departed' && !hx.flareLit) {
            hx.flareLit = true;
            hx.flareByName = member.name;
            hx.bonusPct = Math.min(45, hx.bonusPct + 10);
            if (hx.status === 'inbound') {
              hx.etaSec = Math.min(hx.etaSec, 2);
            }
            hx.windowSec = Math.min(hx.maxWindowSec + 10, hx.windowSec + 10);
            const msgText = `🟢 ${member.name} ODPALIŁ FLARĘ NA ${hx.lzName}! (+10% BONUS & +10s OKNA EKSTRAKCJI)`;
            this.broadcast(room, {
              type: 'mp:heist_heli_event',
              heistId: h.heistId,
              kind: 'flare',
              lzName: hx.lzName,
              district: hx.district,
              x: hx.x,
              z: hx.z,
              message: msgText,
            });
            this.pushChat(room, 'sys', 'EKSTRAKCJA', msgText, true);
          }
        } else if (msg.action === 'request_relocate' && (h.phase === 'getaway' || h.phase === 'escape')) {
          const hx = h.heliExtraction;
          if (hx && hx.active && hx.status !== 'departed') {
            this.dispatchHeistChopper(room, h, true, `${member.name} zmienił punkt ewakuacji!`);
          }
        } else if (msg.action === 'swat_kill') {
          h.swatDefeated += 1;
        } else if ((msg.action === 'board_heli' || msg.action === 'escaped') && (h.phase === 'getaway' || h.phase === 'escape')) {
          const hx = h.heliExtraction;
          if (hx && hx.active && hx.status !== 'hovering') {
            // Chopper hasn't arrived on station yet; wait for touchdown!
            this.broadcast(room, { type: 'mp:heist_state', heist: h });
            return;
          }
          if (!member.escaped) {
            member.escaped = true;
            if (hx && !hx.boardedMemberIds.includes(member.id)) {
              hx.boardedMemberIds.push(member.id);
              const remaining = h.members.filter((m) => !m.escaped).length;
              const boardMsg =
                remaining > 0
                  ? `🚁 ${member.name} wszedł na pokład śmigłowca! Czekamy na ${remaining} członków ekipy...`
                  : `🚁 ${member.name} jako ostatni na pokładzie — ODLOT EKIPY!`;
              this.broadcast(room, {
                type: 'mp:heist_heli_event',
                heistId: h.heistId,
                kind: 'boarded',
                lzName: hx.lzName,
                district: hx.district,
                x: hx.x,
                z: hx.z,
                message: boardMsg,
              });
            }
          }
          const allEscaped = h.members.every((m) => m.escaped);
          if (allEscaped) {
            h.phase = 'completed';
            if (hx) {
              hx.status = 'departed';
              this.broadcast(room, {
                type: 'mp:heist_heli_event',
                heistId: h.heistId,
                kind: 'liftoff',
                lzName: hx.lzName,
                district: hx.district,
                x: hx.x,
                z: hx.z,
                message: `🚁 ODLOT Z ${hx.lzName}! CAŁA EKIPA BEZPIECZNA (+${hx.bonusPct}% PREMII POWIETRZNEJ)!`,
              });
            }
            const crewMult = h.members.length > 1 ? 1 + (h.members.length - 1) * 0.15 : 1;
            const getawayMult = h.getawayCarReady ? 1.2 : 1.0;
            const gangMult = h.gangId ? 1.15 : 1.0;
            const heliMult = hx ? 1 + hx.bonusPct / 100 : 1.0;
            const payout = Math.round(h.rewardPerPlayer * crewMult * getawayMult * gangMult * heliMult);
            for (const cm of h.members) {
              const targetClient = room.clients.get(cm.id);
              if (targetClient) {
                this.send(targetClient.ws, {
                  type: 'mp:heist_payout',
                  heistId: h.heistId,
                  payout,
                  title: h.title,
                });
              }
            }
            const bonusTags = [
              hx ? `ŚMIGŁOWIEC +${hx.bonusPct}%` : '',
              h.getawayCarReady ? 'WÓZ +20%' : '',
              h.gangTag ? `GANG [${h.gangTag}] +15%` : '',
            ]
              .filter(Boolean)
              .join(' • ');
            this.pushChat(
              room,
              'sys',
              'NAPAD',
              `🏆 NAPAD BANKOWY ZAKOŃCZONY! +$${payout.toLocaleString('en-US')}/os${bonusTags ? ` (${bonusTags})` : ''}!`,
              true,
            );
          }
        }
        this.broadcast(room, { type: 'mp:heist_state', heist: h });
      }
    });

    ws.on('close', () => {
      if (client) this.removeClientFromRoom(client);
    });
    ws.on('error', () => {
      if (client) this.removeClientFromRoom(client);
    });
  }

  public dispose() {
    clearInterval(this.heartbeatTimer);
    clearInterval(this.turfTimer);
    for (const room of this.rooms.values()) {
      if (room.raceTimer) clearInterval(room.raceTimer);
    }
    this.wss.close();
  }
}
