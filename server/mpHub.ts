import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  MP_HEIST_SCENARIOS,
  MP_RACE_TRACKS,
  type ClientToServerMsg,
  type MpChatMessage,
  type MpCrewRole,
  type MpHeistState,
  type MpRaceState,
  type MpSharedWaypoint,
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
  return cleaned || 'los-santos-1';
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

  private getOrCreateRoom(roomId: string): RoomSession {
    let room = this.rooms.get(roomId);
    if (!room) {
      room = {
        id: roomId,
        clients: new Map(),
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
    this.broadcast(room, { type: 'mp:player_left', playerId: client.id, name: client.player.name });
    this.pushChat(room, 'sys', 'ONLINE', `${client.player.name} opuścił pokój.`, true);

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
        const nextRoomId = sanitizeRoomId(msg.roomId || 'los-santos-1');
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
          race: room.race,
          heist: room.heist,
          chat: room.chat,
          waypoint: room.waypoint,
        });

        this.broadcast(room, { type: 'mp:player_joined', player: initialPlayer }, id);
        this.pushChat(room, 'sys', 'ONLINE', `${safeName} dołączył do Los Santos (${nextRoomId}).`, true);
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
        this.pushChat(room, client.id, client.player.name, cleanText, false);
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

      // Synced Crew Heists
      if (msg.type === 'mp:heist_create') {
        if (room.heist && room.heist.phase !== 'completed') {
          this.send(ws, { type: 'mp:error', message: 'W tym pokoju trwa już napad ekipy! Dołącz do niego.' });
          return;
        }
        const scen = MP_HEIST_SCENARIOS.find((s) => s.id === msg.scenarioId) ?? MP_HEIST_SCENARIOS[0];
        const role: MpCrewRole = msg.role ?? 'HAKER';
        room.heist = {
          heistId: `mph_${Date.now()}`,
          scenarioId: scen.id,
          title: scen.title,
          subtitle: scen.subtitle,
          hostId: client.id,
          hostName: client.player.name,
          targetPos: { ...scen.targetPos },
          escapePos: { ...scen.escapePos },
          rewardPerPlayer: scen.rewardPerPlayer,
          phase: 'lobby',
          breachProgress: 0,
          lootBagsCollected: 0,
          lootBagsTotal: scen.lootBagsTotal,
          swatDefeated: 0,
          wantedStars: scen.wantedStars,
          members: [
            {
              id: client.id,
              name: client.player.name,
              role,
              ready: true,
              arrived: false,
              lootCarried: 0,
              escaped: false,
            },
          ],
        };
        this.broadcast(room, { type: 'mp:heist_state', heist: room.heist });
        this.pushChat(room, 'sys', 'NAPAD', `${client.player.name} planuje napad ekipy: ${scen.title}!`, true);
        return;
      }

      if (msg.type === 'mp:heist_join') {
        if (!room.heist || room.heist.phase === 'completed') {
          this.send(ws, { type: 'mp:error', message: 'Brak aktywnego napadu ekipy w tym pokoju.' });
          return;
        }
        if (!room.heist.members.some((m) => m.id === client!.id)) {
          const roles: MpCrewRole[] = ['HAKER', 'STRZELEC', 'KIEROWCA', 'DEMOLITION'];
          const fallbackRole = roles[room.heist.members.length % roles.length];
          room.heist.members.push({
            id: client.id,
            name: client.player.name,
            role: msg.role ?? fallbackRole,
            ready: true,
            arrived: false,
            lootCarried: 0,
            escaped: false,
          });
          this.broadcast(room, { type: 'mp:heist_state', heist: room.heist });
          this.pushChat(room, 'sys', 'NAPAD', `${client.player.name} dołączył do ekipy napadu!`, true);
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
        this.pushChat(room, 'sys', 'NAPAD', `🔥 EKIPA RUSZYŁA! Cel: ${room.heist.title}!`, true);
        return;
      }

      if (msg.type === 'mp:heist_action') {
        const h = room.heist;
        if (!h || h.heistId !== msg.heistId || h.phase === 'lobby' || h.phase === 'completed') return;
        const member = h.members.find((m) => m.id === client!.id);
        if (!member) return;

        if (msg.action === 'arrive' && h.phase === 'approach') {
          member.arrived = true;
          h.phase = 'breach';
          this.pushChat(room, 'sys', 'NAPAD', `${member.name} dotarł na miejsce! Rozpoczęto wiercenie skarbca.`, true);
        } else if (msg.action === 'breach_tick' && h.phase === 'breach') {
          const boost = member.role === 'HAKER' || member.role === 'DEMOLITION' ? 14 : 10;
          h.breachProgress = Math.min(100, h.breachProgress + boost);
          if (h.breachProgress >= 100) {
            h.phase = 'loot';
            this.pushChat(room, 'sys', 'NAPAD', `🔓 SKARBIEC OTWARTY! Zbierajcie worki ze złotem!`, true);
          }
        } else if (msg.action === 'collect_bag' && h.phase === 'loot') {
          if (h.lootBagsCollected < h.lootBagsTotal) {
            h.lootBagsCollected += 1;
            member.lootCarried += 1;
            if (h.lootBagsCollected >= h.lootBagsTotal) {
              h.phase = 'escape';
              this.pushChat(room, 'sys', 'NAPAD', `💰 CAŁE ZŁOTO ZEBRANE! Uciekajcie do punktu ewakuacji!`, true);
            }
          }
        } else if (msg.action === 'swat_kill') {
          h.swatDefeated += 1;
        } else if (msg.action === 'escaped' && h.phase === 'escape') {
          member.escaped = true;
          const allEscaped = h.members.every((m) => m.escaped);
          if (allEscaped) {
            h.phase = 'completed';
            const crewBonus = h.members.length > 1 ? 1 + (h.members.length - 1) * 0.15 : 1;
            const payout = Math.round(h.rewardPerPlayer * crewBonus);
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
            this.pushChat(
              room,
              'sys',
              'NAPAD',
              `🏆 NAPAD EKIPY ZAKOŃCZONY SUKCESEM! Wypłata +$${payout.toLocaleString('en-US')} na głowę!`,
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
    for (const room of this.rooms.values()) {
      if (room.raceTimer) clearInterval(room.raceTimer);
    }
    this.wss.close();
  }
}
