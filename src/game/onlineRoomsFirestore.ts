import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase/firebase';
import type {
  PublicRoomSummary,
  SquadChatMessage,
  SquadPlayerInfo,
  SquadRoomSnapshot,
} from './squadClient';

const ROOMS_COL = 'onlineRooms';
const MAX_PUBLIC_ROOMS = 30;
const MAX_ROOM_CHAT = 50;

function cleanStr(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

function cleanRoomCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteCount; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Minimal deterministic fallback (only used if SubtleCrypto is unavailable in insecure HTTP dev)
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export async function hashRoomPassword(password: string): Promise<{ salt: string; hash: string }> {
  const salt = randomHex(8);
  const hash = await sha256Hex(`${salt}:${password.trim().slice(0, 24)}`);
  return { salt, hash };
}

export async function verifyRoomPassword(
  password: string,
  salt: string,
  expectedHash: string,
): Promise<boolean> {
  if (!salt || !expectedHash) return true;
  const actual = await sha256Hex(`${salt}:${password.trim().slice(0, 24)}`);
  if (actual.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) {
    diff |= actual.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

function isoFromTimestamp(ts: unknown): string {
  if (ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function isCloudAuthReady(): boolean {
  return Boolean(auth.currentUser?.uid);
}

export function getCloudUserId(): string | null {
  return auth.currentUser?.uid ?? null;
}

export interface CloudRoomCreateParams {
  code: string;
  title: string;
  modeId: string;
  isPublic: boolean;
  password?: string;
  maxPlayers: number;
  hostName: string;
  skinId: string;
  level: number;
  matchSeed?: number;
}

export async function createCloudRoom(params: CloudRoomCreateParams): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  const code = cleanRoomCode(params.code);
  if (code.length < 4) return false;

  const hasPassword = Boolean(params.password && params.password.trim().length > 0);
  const pass = hasPassword
    ? await hashRoomPassword(params.password!)
    : { salt: '', hash: '' };
  const maxPlayers = Math.max(2, Math.min(24, Math.round(params.maxPlayers || 4)));
  const hostName = cleanStr(params.hostName, 'Player', 24);
  const title = cleanStr(params.title, `${hostName}'s Room`, 40);
  const modeId = cleanStr(params.modeId, 'squad', 32).replace(/[^a-zA-Z0-9_-]/g, '') || 'squad';
  const skinId = cleanStr(params.skinId, 'skin_nova_vibe', 64);
  const level = Math.max(1, Math.min(1000, Math.round(params.level || 1)));
  const matchSeed = Math.max(0, Math.min(10_000_000, Math.round(params.matchSeed ?? Math.random() * 1_000_000)));
  const wsOrigin = typeof window !== 'undefined' ? window.location.origin.slice(0, 160) : '';

  const roomRef = doc(db, ROOMS_COL, code);
  const memberRef = doc(db, ROOMS_COL, code, 'members', uid);
  const sysMsgId = `sys_${Date.now()}_${randomHex(2)}`;
  const chatRef = doc(db, ROOMS_COL, code, 'chat', sysMsgId);

  try {
    const batch = writeBatch(db);
    batch.set(roomRef, {
      code,
      title,
      hostId: uid,
      hostName,
      modeId,
      isPublic: params.isPublic !== false,
      hasPassword,
      passwordSalt: pass.salt,
      passwordHash: pass.hash,
      maxPlayers,
      playerCount: 1,
      inMatch: false,
      matchSeed,
      wsOrigin,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(memberRef, {
      id: uid,
      name: hostName,
      skinId,
      level,
      ready: true,
      isHost: true,
      inMatch: false,
      joinedAt: serverTimestamp(),
    });
    batch.set(chatRef, {
      id: sysMsgId,
      playerId: uid,
      sender: 'ROOM',
      text: `Room ${code} created by ${hostName}`,
      system: true,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ROOMS_COL}/${code}`);
  }
}

export type CloudJoinResult =
  | { ok: true; roomCode: string; wsOrigin: string }
  | {
      ok: false;
      code: 'NOT_SIGNED_IN' | 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'PASSWORD_REQUIRED' | 'WRONG_PASSWORD';
      message: string;
      roomCode?: string;
    };

export async function joinCloudRoom(params: {
  code: string;
  name: string;
  skinId: string;
  level: number;
  password?: string;
}): Promise<CloudJoinResult> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    return { ok: false, code: 'NOT_SIGNED_IN', message: 'Sign in with Google to join cross-link rooms' };
  }
  const code = cleanRoomCode(params.code);
  if (code.length < 4) {
    return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room code not found' };
  }

  const roomPath = `${ROOMS_COL}/${code}`;
  const roomRef = doc(db, ROOMS_COL, code);
  let snap;
  try {
    snap = await getDoc(roomRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, roomPath);
  }

  if (!snap.exists()) {
    return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room code not found' };
  }

  const data = snap.data() as Record<string, any>;
  const memberRef = doc(db, ROOMS_COL, code, 'members', uid);
  let alreadyMember = false;
  try {
    const existingMember = await getDoc(memberRef);
    alreadyMember = existingMember.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${roomPath}/members/${uid}`);
  }

  const maxPlayers = Math.max(2, Math.min(24, Number(data.maxPlayers) || 4));
  const currentCount = Math.max(0, Number(data.playerCount) || 0);
  if (!alreadyMember && currentCount >= maxPlayers) {
    return { ok: false, code: 'ROOM_FULL', message: `Room is full (${currentCount}/${maxPlayers})` };
  }

  if (!alreadyMember && data.hasPassword && data.passwordHash) {
    const supplied = typeof params.password === 'string' ? params.password.trim() : '';
    if (!supplied) {
      return {
        ok: false,
        code: 'PASSWORD_REQUIRED',
        message: 'Password required for this room',
        roomCode: code,
      };
    }
    const valid = await verifyRoomPassword(supplied, String(data.passwordSalt ?? ''), String(data.passwordHash));
    if (!valid) {
      return {
        ok: false,
        code: 'WRONG_PASSWORD',
        message: 'Incorrect room password',
        roomCode: code,
      };
    }
  }

  const cleanName = cleanStr(params.name, 'Friend', 24);
  const cleanSkin = cleanStr(params.skinId, 'skin_nox_core', 64);
  const cleanLevel = Math.max(1, Math.min(1000, Math.round(params.level || 1)));
  const isHost = data.hostId === uid;

  try {
    const batch = writeBatch(db);
    if (!alreadyMember) {
      batch.set(memberRef, {
        id: uid,
        name: cleanName,
        skinId: cleanSkin,
        level: cleanLevel,
        ready: isHost,
        isHost,
        inMatch: Boolean(data.inMatch),
        joinedAt: serverTimestamp(),
      });
      batch.update(roomRef, {
        playerCount: Math.min(24, currentCount + 1),
        updatedAt: serverTimestamp(),
      });
      const sysMsgId = `sys_${Date.now()}_${randomHex(2)}`;
      batch.set(doc(db, ROOMS_COL, code, 'chat', sysMsgId), {
        id: sysMsgId,
        playerId: uid,
        sender: 'ROOM',
        text: `${cleanName} joined the room!`,
        system: true,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(memberRef, {
        name: cleanName,
        skinId: cleanSkin,
        level: cleanLevel,
        inMatch: Boolean(data.inMatch),
        isHost,
      });
    }
    await batch.commit();
    return { ok: true, roomCode: code, wsOrigin: String(data.wsOrigin ?? '') };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, roomPath);
  }
}

export async function leaveCloudRoom(code: string, nextHost?: { id: string; name: string } | null): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const clean = cleanRoomCode(code);
  if (clean.length < 4) return;
  const roomRef = doc(db, ROOMS_COL, clean);
  const memberRef = doc(db, ROOMS_COL, clean, 'members', uid);
  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) return;
    const data = snap.data() as Record<string, any>;
    const count = Math.max(0, Number(data.playerCount) || 1);
    await deleteDoc(memberRef);
    if (count <= 1) {
      await deleteDoc(roomRef);
    } else {
      const updates: Record<string, any> = {
        playerCount: Math.max(0, count - 1),
        updatedAt: serverTimestamp(),
      };
      if (data.hostId === uid && nextHost && nextHost.id !== uid) {
        updates.hostId = nextHost.id;
        updates.hostName = cleanStr(nextHost.name, 'Host', 24);
      }
      await updateDoc(roomRef, updates);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ROOMS_COL}/${clean}`);
  }
}

export async function setCloudMemberReady(
  code: string,
  ready: boolean,
  profile?: { name?: string; skinId?: string },
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const clean = cleanRoomCode(code);
  if (clean.length < 4) return;
  const memberRef = doc(db, ROOMS_COL, clean, 'members', uid);
  const patch: Record<string, any> = { ready: Boolean(ready) };
  if (profile?.name) patch.name = cleanStr(profile.name, 'Player', 24);
  if (profile?.skinId) patch.skinId = cleanStr(profile.skinId, 'skin_nova_vibe', 64);
  try {
    await updateDoc(memberRef, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ROOMS_COL}/${clean}/members/${uid}`);
  }
}

export async function updateCloudRoomSettings(
  code: string,
  patch: {
    title?: string;
    modeId?: string;
    isPublic?: boolean;
    maxPlayers?: number;
    password?: string | null;
    inMatch?: boolean;
    matchSeed?: number;
  },
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const clean = cleanRoomCode(code);
  if (clean.length < 4) return;
  const roomRef = doc(db, ROOMS_COL, clean);
  const payload: Record<string, any> = { updatedAt: serverTimestamp() };
  if (typeof patch.title === 'string') payload.title = cleanStr(patch.title, 'Room', 40);
  if (typeof patch.modeId === 'string') {
    const modeClean = cleanStr(patch.modeId, 'squad', 32).replace(/[^a-zA-Z0-9_-]/g, '');
    if (modeClean) payload.modeId = modeClean;
  }
  if (typeof patch.isPublic === 'boolean') payload.isPublic = patch.isPublic;
  if (patch.maxPlayers !== undefined) {
    payload.maxPlayers = Math.max(2, Math.min(24, Math.round(patch.maxPlayers)));
  }
  if (typeof patch.inMatch === 'boolean') payload.inMatch = patch.inMatch;
  if (patch.matchSeed !== undefined) {
    payload.matchSeed = Math.max(0, Math.min(10_000_000, Math.round(patch.matchSeed)));
  }
  if (patch.password !== undefined) {
    if (patch.password === null || patch.password.trim() === '') {
      payload.hasPassword = false;
      payload.passwordSalt = '';
      payload.passwordHash = '';
    } else {
      const hashed = await hashRoomPassword(patch.password);
      payload.hasPassword = true;
      payload.passwordSalt = hashed.salt;
      payload.passwordHash = hashed.hash;
    }
  }
  try {
    await updateDoc(roomRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ROOMS_COL}/${clean}`);
  }
}

export async function kickCloudMember(code: string, targetUid: string, currentCount: number): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !targetUid || targetUid === uid) return;
  const clean = cleanRoomCode(code);
  try {
    await deleteDoc(doc(db, ROOMS_COL, clean, 'members', targetUid));
    await updateDoc(doc(db, ROOMS_COL, clean), {
      playerCount: Math.max(1, currentCount - 1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ROOMS_COL}/${clean}/members/${targetUid}`);
  }
}

export async function sendCloudRoomChat(code: string, sender: string, text: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const clean = cleanRoomCode(code);
  const cleanText = cleanStr(text, '', 180);
  if (!cleanText || clean.length < 4) return;
  const msgId = `msg_${Date.now()}_${randomHex(2)}`;
  try {
    await setDoc(doc(db, ROOMS_COL, clean, 'chat', msgId), {
      id: msgId,
      playerId: uid,
      sender: cleanStr(sender, 'Player', 24),
      text: cleanText,
      system: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${ROOMS_COL}/${clean}/chat/${msgId}`);
  }
}

export function subscribePublicCloudRooms(
  onUpdate: (rooms: PublicRoomSummary[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!auth.currentUser?.uid) return () => {};
  const q = query(
    collection(db, ROOMS_COL),
    where('isPublic', '==', true),
    limit(MAX_PUBLIC_ROOMS),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rooms: PublicRoomSummary[] = snapshot.docs
        .map((d) => {
          const data = d.data() as Record<string, any>;
          return {
            code: String(data.code || d.id),
            title: String(data.title || 'Room'),
            hostId: String(data.hostId || ''),
            hostName: String(data.hostName || 'Host'),
            modeId: String(data.modeId || 'squad'),
            playerCount: Math.max(0, Number(data.playerCount) || 0),
            maxPlayers: Math.max(2, Math.min(24, Number(data.maxPlayers) || 4)),
            inMatch: Boolean(data.inMatch),
            isPublic: data.isPublic !== false,
            hasPassword: Boolean(data.hasPassword),
            createdAt: isoFromTimestamp(data.createdAt),
          };
        })
        .filter((r) => r.playerCount > 0)
        .sort((a, b) => {
          if (a.inMatch !== b.inMatch) return a.inMatch ? 1 : -1;
          if (b.playerCount !== a.playerCount) return b.playerCount - a.playerCount;
          return b.createdAt.localeCompare(a.createdAt);
        });
      onUpdate(rooms);
    },
    (error) => {
      if (onError) onError(error);
      else console.warn('[onlineRooms] public list listener error:', error.message);
    },
  );
}

export function subscribeCloudRoom(
  code: string,
  callbacks: {
    onSnapshot: (room: SquadRoomSnapshot, wsOrigin: string) => void;
    onDeleted: () => void;
    onKicked?: () => void;
    onMatchStart?: (modeId: string, matchSeed: number, players: SquadPlayerInfo[]) => void;
  },
): Unsubscribe {
  const clean = cleanRoomCode(code);
  const uid = auth.currentUser?.uid;
  if (!uid || clean.length < 4) return () => {};

  let roomMeta: Record<string, any> | null = null;
  let members: SquadPlayerInfo[] = [];
  let chat: SquadChatMessage[] = [];
  let hadSelfMember = false;
  let lastInMatch = false;
  let lastMatchSeed = -1;

  const emitSnapshot = () => {
    if (!roomMeta) return;
    const hostId = String(roomMeta.hostId ?? '');
    const normalizedPlayers = members.map((m) => ({
      ...m,
      isHost: m.id === hostId,
    }));
    const snap: SquadRoomSnapshot = {
      code: String(roomMeta.code ?? clean),
      title: String(roomMeta.title ?? `Room ${clean}`),
      hostId,
      modeId: String(roomMeta.modeId ?? 'squad'),
      isPublic: roomMeta.isPublic !== false,
      hasPassword: Boolean(roomMeta.hasPassword),
      maxPlayers: Math.max(2, Math.min(24, Number(roomMeta.maxPlayers) || 4)),
      inMatch: Boolean(roomMeta.inMatch),
      matchSeed: Number(roomMeta.matchSeed) || 0,
      createdAt: isoFromTimestamp(roomMeta.createdAt),
      players: normalizedPlayers,
      chat,
      builds: [],
    };
    callbacks.onSnapshot(snap, String(roomMeta.wsOrigin ?? ''));

    const nowInMatch = Boolean(roomMeta.inMatch);
    const nowSeed = Number(roomMeta.matchSeed) || 0;
    if (nowInMatch && (!lastInMatch || nowSeed !== lastMatchSeed)) {
      lastInMatch = true;
      lastMatchSeed = nowSeed;
      callbacks.onMatchStart?.(snap.modeId, nowSeed, normalizedPlayers);
    } else if (!nowInMatch) {
      lastInMatch = false;
    }
  };

  const unsubRoom = onSnapshot(
    doc(db, ROOMS_COL, clean),
    (snap) => {
      if (!snap.exists()) {
        callbacks.onDeleted();
        return;
      }
      roomMeta = snap.data() as Record<string, any>;
      if (lastMatchSeed === -1) {
        lastInMatch = Boolean(roomMeta.inMatch);
        lastMatchSeed = Number(roomMeta.matchSeed) || 0;
      }
      emitSnapshot();
    },
    (error) => {
      console.warn('[onlineRooms] room listener error:', error.message);
    },
  );

  const unsubMembers = onSnapshot(
    query(collection(db, ROOMS_COL, clean, 'members'), limit(24)),
    (snap) => {
      members = snap.docs
        .map((d) => {
          const m = d.data() as Record<string, any>;
          return {
            id: String(m.id ?? d.id),
            name: String(m.name ?? 'Player'),
            skinId: String(m.skinId ?? 'skin_nova_vibe'),
            level: Math.max(1, Number(m.level) || 1),
            ready: Boolean(m.ready),
            isHost: Boolean(m.isHost),
            inMatch: Boolean(m.inMatch),
            connectedAt: isoFromTimestamp(m.joinedAt),
          };
        })
        .sort((a, b) => a.connectedAt.localeCompare(b.connectedAt));
      const hasSelf = members.some((m) => m.id === uid);
      if (hasSelf) {
        hadSelfMember = true;
      } else if (hadSelfMember && roomMeta) {
        callbacks.onKicked?.();
        return;
      }
      emitSnapshot();
    },
    (error) => {
      console.warn('[onlineRooms] members listener error:', error.message);
    },
  );

  const unsubChat = onSnapshot(
    query(collection(db, ROOMS_COL, clean, 'chat'), limit(MAX_ROOM_CHAT)),
    (snap) => {
      chat = snap.docs
        .map((d) => {
          const c = d.data() as Record<string, any>;
          return {
            id: String(c.id ?? d.id),
            playerId: String(c.playerId ?? ''),
            sender: String(c.sender ?? 'Player'),
            text: String(c.text ?? ''),
            at: isoFromTimestamp(c.createdAt),
            system: Boolean(c.system),
          };
        })
        .sort((a, b) => a.at.localeCompare(b.at));
      emitSnapshot();
    },
    (error) => {
      console.warn('[onlineRooms] chat listener error:', error.message);
    },
  );

  return () => {
    unsubRoom();
    unsubMembers();
    unsubChat();
  };
}
