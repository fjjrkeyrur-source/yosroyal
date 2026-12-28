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
  title: string;
  hostId: string;
  modeId: string;
  isPublic: boolean;
  hasPassword: boolean;
  maxPlayers: number;
  inMatch: boolean;
  matchSeed: number;
  createdAt: string;
  players: SquadPlayerInfo[];
  chat: SquadChatMessage[];
  builds: SquadBuildEvent[];
}

export interface PublicRoomSummary {
  code: string;
  title: string;
  hostId: string;
  hostName: string;
  modeId: string;
  playerCount: number;
  maxPlayers: number;
  inMatch: boolean;
  isPublic: boolean;
  hasPassword: boolean;
  createdAt: string;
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
  title: string;
  hostId: string;
  modeId: string;
  isPublic: boolean;
  passwordSalt: string | null;
  passwordHash: string | null;
  maxPlayers: number;
  inMatch: boolean;
  matchSeed: number;
  createdAt: string;
  clients: Map<string, InternalClient>;
  chat: SquadChatMessage[];
  builds: Map<string, SquadBuildEvent>;
}

const DEFAULT_MAX_ROOM_PLAYERS = 4;
const MIN_ROOM_PLAYERS = 2;
const MAX_ALLOWED_ROOM_PLAYERS = 24;
const MAX_CHAT_HISTORY = 80;
const MAX_BUILDS = 260;
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const ALLOWED_MODES = new Set([
  'zero_build',
  'classic',
  'solo',
  'duo',
  'trio',
  'squad',
  'clash_squad',
  'tdm',
  'ranked',
  'ltm',
  'time_heist',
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

function clampMaxPlayers(val: unknown, fallback = DEFAULT_MAX_ROOM_PLAYERS): number {
  const n = Math.round(num(val, fallback));
  return Math.max(MIN_ROOM_PLAYERS, Math.min(MAX_ALLOWED_ROOM_PLAYERS, n));
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(8).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  try {
    const actual = crypto.scryptSync(password, salt, 32);
    const expected = Buffer.from(expectedHash, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function serializeRoom(room: InternalRoom): SquadRoomSnapshot {
  return {
    code: room.code,
    title: room.title,
    hostId: room.hostId,
    modeId: room.modeId,
    isPublic: room.isPublic,
    hasPassword: Boolean(room.passwordHash),
    maxPlayers: room.maxPlayers,
    inMatch: room.inMatch,
    matchSeed: room.matchSeed,
    createdAt: room.createdAt,
    players: Array.from(room.clients.values()).map((c) => ({
      ...c.info,
      isHost: c.id === room.hostId,
    })),
    chat: room.chat.slice(-40),
    builds: Array.from(room.builds.values()).slice(-180),
  };
}

function serializeRoomSummary(room: InternalRoom): PublicRoomSummary {
  const host = room.clients.get(room.hostId);
  return {
    code: room.code,
    title: room.title,
    hostId: room.hostId,
    hostName: host?.info.name ?? 'Host',
    modeId: room.modeId,
    playerCount: room.clients.size,
    maxPlayers: room.maxPlayers,
    inMatch: room.inMatch,
    isPublic: room.isPublic,
    hasPassword: Boolean(room.passwordHash),
    createdAt: room.createdAt,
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
    sender: 'ROOM',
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
  const allClients = new Set<InternalClient>();
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/squad' });

  const listPublicRooms = (): PublicRoomSummary[] => {
    const out: PublicRoomSummary[] = [];
    for (const room of rooms.values()) {
      if (!room.isPublic) continue;
      out.push(serializeRoomSummary(room));
    }
    out.sort((a, b) => {
      if (a.inMatch !== b.inMatch) return a.inMatch ? 1 : -1;
      if (b.playerCount !== a.playerCount) return b.playerCount - a.playerCount;
      return b.createdAt.localeCompare(a.createdAt);
    });
    return out;
  };

  let roomsBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleRoomsBroadcast = () => {
    if (roomsBroadcastTimer) return;
    roomsBroadcastTimer = setTimeout(() => {
      roomsBroadcastTimer = null;
      const payload = JSON.stringify({
        type: 'rooms:list',
        rooms: listPublicRooms(),
        onlineCount: allClients.size,
      });
      for (const client of allClients) {
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.send(payload);
        }
      }
    }, 120);
  };

  const broadcastRoomSnapshot = (room: InternalRoom) => {
    const snapshot = serializeRoom(room);
    for (const c of room.clients.values()) {
      sendJson(c.ws, { type: 'room:snapshot', selfId: c.id, room: snapshot });
    }
  };

  const removeClientFromRoom = (client: InternalClient, reason: 'left' | 'kicked' = 'left') => {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    client.roomCode = null;
    if (!room) return;

    const departingName = client.info.name;
    room.clients.delete(client.id);

    if (room.clients.size === 0) {
      rooms.delete(room.code);
      scheduleRoomsBroadcast();
      return;
    }

    if (room.hostId === client.id) {
      const nextHost = room.clients.values().next().value;
      if (nextHost) {
        room.hostId = nextHost.id;
        nextHost.info.isHost = true;
      }
    }

    addSystemChat(
      room,
      reason === 'kicked' ? `${departingName} was kicked from the room` : `${departingName} left the room`,
    );
    broadcastRoomSnapshot(room);
    scheduleRoomsBroadcast();
  };

  const heartbeat = setInterval(() => {
    for (const client of Array.from(allClients)) {
      if (!client.alive) {
        allClients.delete(client);
        client.ws.terminate();
        removeClientFromRoom(client);
        continue;
      }
      client.alive = false;
      client.ws.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
    if (roomsBroadcastTimer) {
      clearTimeout(roomsBroadcastTimer);
      roomsBroadcastTimer = null;
    }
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
    allClients.add(client);

    // Send current live public rooms immediately upon connection
    sendJson(ws, {
      type: 'rooms:list',
      rooms: listPublicRooms(),
      onlineCount: allClients.size,
    });
    scheduleRoomsBroadcast();

    ws.on('pong', () => {
      client.alive = true;
    });

    ws.on('close', () => {
      allClients.delete(client);
      removeClientFromRoom(client);
      scheduleRoomsBroadcast();
    });

    ws.on('error', () => {
      allClients.delete(client);
      removeClientFromRoom(client);
      scheduleRoomsBroadcast();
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
        case 'room:list': {
          sendJson(ws, {
            type: 'rooms:list',
            rooms: listPublicRooms(),
            onlineCount: allClients.size,
          });
          break;
        }

        case 'room:create': {
          removeClientFromRoom(client);
          const code = makeRoomCode(rooms);
          client.info.name = cleanStr(msg.name, 'Player', 24);
          client.info.skinId = cleanStr(msg.skinId, 'skin_nova_vibe', 48);
          client.info.level = Math.max(1, Math.min(999, Math.round(num(msg.level, 1))));
          client.info.ready = true;
          client.info.isHost = true;
          client.info.inMatch = false;

          const requestedMode = cleanStr(msg.modeId, 'squad', 32);
          const modeId = ALLOWED_MODES.has(requestedMode) ? requestedMode : 'squad';
          const rawPass = typeof msg.password === 'string' ? msg.password.trim().slice(0, 24) : '';
          const passData = rawPass.length > 0 ? hashPassword(rawPass) : null;
          const defaultTitle = `${client.info.name}'s Room`;

          const room: InternalRoom = {
            code,
            title: cleanStr(msg.title, defaultTitle, 40),
            hostId: client.id,
            modeId,
            isPublic: msg.isPublic !== false,
            passwordSalt: passData?.salt ?? null,
            passwordHash: passData?.hash ?? null,
            maxPlayers: clampMaxPlayers(msg.maxPlayers, DEFAULT_MAX_ROOM_PLAYERS),
            inMatch: false,
            matchSeed: Math.floor(Math.random() * 1_000_000),
            createdAt: new Date().toISOString(),
            clients: new Map([[client.id, client]]),
            chat: [],
            builds: new Map(),
          };
          rooms.set(code, room);
          client.roomCode = code;
          sendJson(ws, { type: 'room:snapshot', selfId: client.id, room: serializeRoom(room) });
          addSystemChat(room, `Room ${code} created by ${client.info.name}`);
          scheduleRoomsBroadcast();
          break;
        }

        case 'room:join': {
          const code = cleanStr(msg.code, '', 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, { type: 'room:error', code: 'ROOM_NOT_FOUND', message: 'Room code not found' });
            return;
          }
          if (room.clients.size >= room.maxPlayers && !room.clients.has(client.id)) {
            sendJson(ws, {
              type: 'room:error',
              code: 'ROOM_FULL',
              message: `Room is full (${room.clients.size}/${room.maxPlayers})`,
            });
            return;
          }
          if (room.passwordHash && room.passwordSalt && !room.clients.has(client.id)) {
            const supplied = typeof msg.password === 'string' ? msg.password.trim() : '';
            if (!supplied) {
              sendJson(ws, {
                type: 'room:error',
                code: 'PASSWORD_REQUIRED',
                message: 'Password required for this room',
                roomCode: room.code,
              });
              return;
            }
            if (!verifyPassword(supplied, room.passwordSalt, room.passwordHash)) {
              sendJson(ws, {
                type: 'room:error',
                code: 'WRONG_PASSWORD',
                message: 'Incorrect room password',
                roomCode: room.code,
              });
              return;
            }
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

          broadcastRoomSnapshot(room);
          addSystemChat(room, `${client.info.name} joined the room!`);
          scheduleRoomsBroadcast();
          break;
        }

        case 'room:leave': {
          removeClientFromRoom(client);
          sendJson(ws, { type: 'room:left' });
          break;
        }

        case 'room:kick': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || room.hostId !== client.id) return;
          const targetId = cleanStr(msg.targetId, '', 32);
          if (!targetId || targetId === client.id) return;
          const target = room.clients.get(targetId);
          if (!target) return;
          sendJson(target.ws, {
            type: 'room:kicked',
            code: room.code,
            by: client.info.name,
          });
          removeClientFromRoom(target, 'kicked');
          break;
        }

        case 'room:update_settings': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || room.hostId !== client.id) return;
          if (typeof msg.title === 'string') {
            room.title = cleanStr(msg.title, room.title, 40);
          }
          if (typeof msg.modeId === 'string') {
            const nextMode = cleanStr(msg.modeId, room.modeId, 32);
            if (ALLOWED_MODES.has(nextMode)) room.modeId = nextMode;
          }
          if (typeof msg.isPublic === 'boolean') {
            room.isPublic = msg.isPublic;
          }
          if (msg.maxPlayers !== undefined) {
            const nextMax = clampMaxPlayers(msg.maxPlayers, room.maxPlayers);
            room.maxPlayers = Math.max(room.clients.size, nextMax);
          }
          if (msg.password !== undefined) {
            if (msg.password === null || (typeof msg.password === 'string' && msg.password.trim() === '')) {
              room.passwordSalt = null;
              room.passwordHash = null;
            } else if (typeof msg.password === 'string') {
              const passData = hashPassword(msg.password.trim().slice(0, 24));
              room.passwordSalt = passData.salt;
              room.passwordHash = passData.hash;
            }
          }
          broadcastRoomSnapshot(room);
          scheduleRoomsBroadcast();
          break;
        }

        case 'room:ready': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          client.info.ready = Boolean(msg.ready);
          if (typeof msg.skinId === 'string') client.info.skinId = cleanStr(msg.skinId, client.info.skinId, 48);
          if (typeof msg.name === 'string') client.info.name = cleanStr(msg.name, client.info.name, 24);
          broadcastRoomSnapshot(room);
          break;
        }

        case 'room:set_mode': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || room.hostId !== client.id) return;
          const nextMode = cleanStr(msg.modeId, room.modeId, 32);
          if (ALLOWED_MODES.has(nextMode)) {
            room.modeId = nextMode;
          }
          broadcastRoomSnapshot(room);
          scheduleRoomsBroadcast();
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
          const requestedMode = cleanStr(msg.modeId, room.modeId || 'squad', 32);
          room.modeId = ALLOWED_MODES.has(requestedMode) ? requestedMode : 'squad';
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
          scheduleRoomsBroadcast();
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
          broadcastRoomSnapshot(room);
          scheduleRoomsBroadcast();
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
