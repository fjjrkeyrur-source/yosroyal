import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

export interface SquadPlayerInfo {
  id: string;
  name: string;
  skinId: string;
  level: number;
  ready: boolean;
  isHost: boolean;
  inMatch: boolean;
  connectedAt: string;
}

export interface SquadChatMessage {
  id: string;
  playerId: string;
  sender: string;
  text: string;
  at: string;
  system?: boolean;
}

export interface SquadBuildEvent {
  op: 'place' | 'edit' | 'repair' | 'destroy' | 'reset';
  id: string;
  type: string;
  material: string;
  edit: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp?: number;
}

export interface SquadRoomSnapshot {
  code: string;
  hostId: string;
  modeId: string;
  inMatch: boolean;
  matchSeed: number;
  players: SquadPlayerInfo[];
  chat: SquadChatMessage[];
  builds: SquadBuildEvent[];
}

interface InternalClient {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  alive: boolean;
  info: SquadPlayerInfo;
  lastStateAt: number;
  lastChatAt: number;
}

interface InternalRoom {
  code: string;
  hostId: string;
  modeId: string;
  inMatch: boolean;
  matchSeed: number;
  clients: Map<string, InternalClient>;
  chat: SquadChatMessage[];
  builds: Map<string, SquadBuildEvent>;
}

const MAX_ROOM_PLAYERS = 4;
const MAX_CHAT_HISTORY = 80;
const MAX_BUILDS = 260;
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeRoomCode(existing: Map<string, InternalRoom>): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CHARS[crypto.randomInt(0, ROOM_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `Y${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

function cleanStr(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

function num(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function serializeRoom(room: InternalRoom): SquadRoomSnapshot {
  return {
    code: room.code,
    hostId: room.hostId,
    modeId: room.modeId,
    inMatch: room.inMatch,
    matchSeed: room.matchSeed,
    players: Array.from(room.clients.values()).map((c) => ({
      ...c.info,
      isHost: c.id === room.hostId,
    })),
    chat: room.chat.slice(-40),
    builds: Array.from(room.builds.values()).slice(-180),
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: InternalRoom, payload: unknown, exceptId?: string) {
  const raw = JSON.stringify(payload);
  for (const client of room.clients.values()) {
    if (exceptId && client.id === exceptId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
}

function addSystemChat(room: InternalRoom, text: string) {
  const msg: SquadChatMessage = {
    id: `sys_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    playerId: 'system',
    sender: 'SQUAD',
    text,
    at: new Date().toISOString(),
    system: true,
  };
  room.chat.push(msg);
  if (room.chat.length > MAX_CHAT_HISTORY) room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
  broadcastRoom(room, { type: 'room:chat', msg });
}

export function attachSquadWebSocketServer(httpServer: HttpServer) {
  const rooms = new Map<string, InternalRoom>();
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/squad' });

  const removeClientFromRoom = (client: InternalClient) => {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    client.roomCode = null;
    if (!room) return;

    const departingName = client.info.name;
    room.clients.delete(client.id);

    if (room.clients.size === 0) {
      rooms.delete(room.code);
      return;
    }

    if (room.hostId === client.id) {
      const nextHost = room.clients.values().next().value;
      if (nextHost) {
        room.hostId = nextHost.id;
        nextHost.info.isHost = true;
      }
    }

    addSystemChat(room, `${departingName} left the squad`);
    const snapshot = serializeRoom(room);
    for (const c of room.clients.values()) {
      sendJson(c.ws, { type: 'room:snapshot', selfId: c.id, room: snapshot });
    }
  };

  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const client of room.clients.values()) {
        if (!client.alive) {
          client.ws.terminate();
          removeClientFromRoom(client);
          continue;
        }
        client.alive = false;
        client.ws.ping();
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  wss.on('connection', (ws) => {
    const client: InternalClient = {
      id: `p_${crypto.randomBytes(4).toString('hex')}`,
      ws,
      roomCode: null,
      alive: true,
      lastStateAt: 0,
      lastChatAt: 0,
      info: {
        id: '',
        name: 'Player',
        skinId: 'skin_nova_vibe',
        level: 1,
        ready: false,
        isHost: false,
        inMatch: false,
        connectedAt: new Date().toISOString(),
      },
    };
    client.info.id = client.id;

    ws.on('pong', () => {
      client.alive = true;
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
    });

    ws.on('error', () => {
      removeClientFromRoom(client);
    });

    ws.on('message', (rawBuf) => {
      let msg: Record<string, any>;
      try {
        msg = JSON.parse(String(rawBuf));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'room:create': {
          removeClientFromRoom(client);
          const code = makeRoomCode(rooms);
          client.info.name = cleanStr(msg.name, 'Player', 24);
          client.info.skinId = cleanStr(msg.skinId, 'skin_nova_vibe', 48);
          client.info.level = Math.max(1, Math.min(999, Math.round(num(msg.level, 1))));
          client.info.ready = true;
          client.info.isHost = true;
          client.info.inMatch = false;

          const room: InternalRoom = {
            code,
            hostId: client.id,
            modeId: cleanStr(msg.modeId, 'squad', 32),
            inMatch: false,
            matchSeed: Math.floor(Math.random() * 1_000_000),
            clients: new Map([[client.id, client]]),
            chat: [],
            builds: new Map(),
          };
          rooms.set(code, room);
          client.roomCode = code;
          sendJson(ws, { type: 'room:snapshot', selfId: client.id, room: serializeRoom(room) });
          addSystemChat(room, `Room ${code} created by ${client.info.name}`);
          break;
        }

        case 'room:join': {
          const code = cleanStr(msg.code, '', 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, { type: 'room:error', code: 'ROOM_NOT_FOUND', message: 'Room code not found' });
            return;
          }
          if (room.clients.size >= MAX_ROOM_PLAYERS && !room.clients.has(client.id)) {
            sendJson(ws, { type: 'room:error', code: 'ROOM_FULL', message: 'Squad room is full (4/4)' });
            return;
          }
          removeClientFromRoom(client);
          client.info.name = cleanStr(msg.name, 'Friend', 24);
          client.info.skinId = cleanStr(msg.skinId, 'skin_nox_core', 48);
          client.info.level = Math.max(1, Math.min(999, Math.round(num(msg.level, 1))));
          client.info.ready = false;
          client.info.isHost = false;
          client.info.inMatch = room.inMatch;
          room.clients.set(client.id, client);
          client.roomCode = code;

          const snapshot = serializeRoom(room);
          for (const c of room.clients.values()) {
            sendJson(c.ws, { type: 'room:snapshot', selfId: c.id, room: snapshot });
          }
          addSystemChat(room, `${client.info.name} joined the squad!`);
          break;
        }

        case 'room:leave': {
          removeClientFromRoom(client);
          sendJson(ws, { type: 'room:left' });
          break;
        }

        case 'room:ready': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          client.info.ready = Boolean(msg.ready);
          if (typeof msg.skinId === 'string') client.info.skinId = cleanStr(msg.skinId, client.info.skinId, 48);
          if (typeof msg.name === 'string') client.info.name = cleanStr(msg.name, client.info.name, 24);
          const snapshot = serializeRoom(room);
          for (const c of room.clients.values()) {
            sendJson(c.ws, { type: 'room:snapshot', selfId: c.id, room: snapshot });
          }
          break;
        }

        case 'room:set_mode': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || room.hostId !== client.id) return;
          room.modeId = cleanStr(msg.modeId, room.modeId, 32);
          const snapshot = serializeRoom(room);
          for (const c of room.clients.values()) {
            sendJson(c.ws, { type: 'room:snapshot', selfId: c.id, room: snapshot });
          }
          break;
        }

        case 'room:chat': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const now = Date.now();
          if (now - client.lastChatAt < 350) return;
          client.lastChatAt = now;
          const text = cleanStr(msg.text, '', 180);
          if (!text) return;
          const chatMsg: SquadChatMessage = {
            id: `msg_${now}_${crypto.randomBytes(2).toString('hex')}`,
            playerId: client.id,
            sender: client.info.name,
            text,
            at: new Date().toISOString(),
          };
          room.chat.push(chatMsg);
          if (room.chat.length > MAX_CHAT_HISTORY) room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
          broadcastRoom(room, { type: 'room:chat', msg: chatMsg });
          break;
        }

        case 'room:start_match': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || room.hostId !== client.id) return;
          const allowedModes = new Set([
            'zero_build',
            'classic',
            'solo',
            'duo',
            'trio',
            'squad',
            'tdm',
            'ranked',
            'ltm',
            'box_fights',
            'zone_wars',
            'duel_2v2',
            'sniper_arena',
            'cyber_wars',
            'gun_game',
            'one_shot',
            'sniper_battle',
            'headshot_only',
            'blitz_royale',
            'chrono_tactical',
            'creative',
            'training',
          ]);
          const requestedMode = cleanStr(msg.modeId, room.modeId || 'squad', 32);
          room.modeId = allowedModes.has(requestedMode) ? requestedMode : 'squad';
          room.inMatch = true;
          room.matchSeed = Math.floor(Math.random() * 1_000_000);
          room.builds.clear();
          for (const c of room.clients.values()) c.info.inMatch = true;
          const players = serializeRoom(room).players;
          broadcastRoom(room, {
            type: 'match:start',
            modeId: room.modeId,
            matchSeed: room.matchSeed,
            players,
          });
          addSystemChat(room, `Match started (${room.modeId})`);
          break;
        }

        case 'match:end': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          client.info.inMatch = false;
          const anyInMatch = Array.from(room.clients.values()).some((c) => c.info.inMatch);
          if (!anyInMatch) {
            room.inMatch = false;
            room.builds.clear();
          }
          const snapshot = serializeRoom(room);
          for (const c of room.clients.values()) {
            sendJson(c.ws, { type: 'room:snapshot', selfId: c.id, room: snapshot });
          }
          break;
        }

        case 'match:state': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const now = Date.now();
          if (now - client.lastStateAt < 45) return; // ~22Hz max throttle
          client.lastStateAt = now;
          const state = {
            name: client.info.name,
            skinId: client.info.skinId,
            x: num(msg.x),
            y: num(msg.y),
            z: num(msg.z),
            yaw: num(msg.yaw),
            speed: num(msg.speed),
            hp: Math.max(0, Math.min(200, num(msg.hp, 100))),
            shield: Math.max(0, Math.min(200, num(msg.shield, 0))),
            alive: msg.alive !== false,
            downed: Boolean(msg.downed),
            gliding: Boolean(msg.gliding),
            stance: cleanStr(msg.stance, 'stand', 12),
            weaponId: cleanStr(msg.weaponId, 'ar_pulse_rare', 48),
            emote: typeof msg.emote === 'string' ? msg.emote.slice(0, 48) : null,
            inVehicle: Boolean(msg.inVehicle),
          };
          broadcastRoom(room, { type: 'match:state', playerId: client.id, state }, client.id);
          break;
        }

        case 'match:build': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const opRaw = cleanStr(msg.op, 'place', 12);
          if (opRaw === 'clear' && room.hostId === client.id) {
            room.builds.clear();
            broadcastRoom(room, { type: 'match:build_clear', playerId: client.id }, client.id);
            break;
          }
          const id = cleanStr(msg.id, '', 64);
          if (!id) return;
          const op = (['place', 'edit', 'repair', 'destroy', 'reset'].includes(opRaw)
            ? opRaw
            : 'place') as SquadBuildEvent['op'];
          const evt: SquadBuildEvent = {
            op,
            id,
            type: cleanStr(msg.buildType, 'wall', 12),
            material: cleanStr(msg.material, 'wood', 12),
            edit: cleanStr(msg.edit, 'solid', 12),
            x: num(msg.x),
            y: num(msg.y),
            z: num(msg.z),
            rotY: num(msg.rotY),
            hp: msg.hp !== undefined ? num(msg.hp) : undefined,
          };
          if (op === 'destroy') {
            room.builds.delete(id);
          } else {
            if (!room.builds.has(id) && room.builds.size >= MAX_BUILDS) {
              const firstKey = room.builds.keys().next().value;
              if (firstKey) room.builds.delete(firstKey);
            }
            room.builds.set(id, evt);
          }
          broadcastRoom(room, { type: 'match:build', playerId: client.id, payload: evt }, client.id);
          break;
        }

        case 'net:ping': {
          sendJson(client.ws, { type: 'net:pong', t: num(msg.t), serverTime: Date.now() });
          break;
        }

        case 'match:ping': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          broadcastRoom(
            room,
            { type: 'match:ping', playerId: client.id, x: num(msg.x), z: num(msg.z) },
            client.id,
          );
          break;
        }

        case 'match:shot': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          broadcastRoom(
            room,
            {
              type: 'match:shot',
              playerId: client.id,
              payload: {
                fx: num(msg.fx),
                fy: num(msg.fy),
                fz: num(msg.fz),
                tx: num(msg.tx),
                ty: num(msg.ty),
                tz: num(msg.tz),
                color: cleanStr(msg.color, '#38bdf8', 16),
              },
            },
            client.id,
          );
          break;
        }

        case 'match:revive': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const targetId = cleanStr(msg.targetId, '', 32);
          const target = room.clients.get(targetId);
          if (!target) return;
          const mode = msg.mode === 'reboot' ? 'reboot' : 'revive';
          sendJson(target.ws, {
            type: 'match:revive',
            fromId: client.id,
            fromName: client.info.name,
            targetId,
            mode,
          });
          broadcastRoom(
            room,
            {
              type: 'match:revive',
              fromId: client.id,
              fromName: client.info.name,
              targetId,
              mode,
            },
            targetId,
          );
          break;
        }

        case 'match:killfeed': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          broadcastRoom(
            room,
            {
              type: 'match:killfeed',
              killer: cleanStr(msg.killer, client.info.name, 24),
              victim: cleanStr(msg.victim, 'Enemy', 24),
              weapon: cleanStr(msg.weapon, 'Rifle', 24),
              headshot: Boolean(msg.headshot),
            },
            client.id,
          );
          break;
        }

        default:
          break;
      }
    });
  });

  console.log('Real-time Squad WebSocket server attached at /ws/squad');
  return wss;
}
