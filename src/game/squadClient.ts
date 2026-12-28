import {
  createCloudRoom,
  getCloudUserId,
  isCloudAuthReady,
  joinCloudRoom,
  kickCloudMember,
  leaveCloudRoom,
  sendCloudRoomChat,
  setCloudMemberReady,
  subscribeCloudRoom,
  subscribePublicCloudRooms,
  updateCloudRoomSettings,
} from './onlineRoomsFirestore';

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
  title?: string;
  hostId: string;
  modeId: string;
  isPublic?: boolean;
  hasPassword?: boolean;
  maxPlayers?: number;
  inMatch: boolean;
  matchSeed: number;
  createdAt?: string;
  cloudSynced?: boolean;
  wsOrigin?: string;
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
  cloudSynced?: boolean;
}

export interface CreateRoomOptions {
  name: string;
  skinId: string;
  level: number;
  modeId: string;
  title?: string;
  isPublic?: boolean;
  password?: string;
  maxPlayers?: number;
}

export interface JoinRoomOptions {
  code: string;
  name: string;
  skinId: string;
  level: number;
  password?: string;
}

export interface UpdateRoomSettingsOptions {
  title?: string;
  modeId?: string;
  isPublic?: boolean;
  maxPlayers?: number;
  password?: string | null;
}

export interface RemotePlayerState {
  name: string;
  skinId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  hp: number;
  shield: number;
  alive: boolean;
  downed: boolean;
  gliding: boolean;
  stance: 'stand' | 'crouch' | 'prone' | 'slide' | 'swim' | 'mantle';
  weaponId: string;
  emote: string | null;
  inVehicle: boolean;
}

export type SquadMatchEvent =
  | { type: 'match:start'; modeId: string; matchSeed: number; players: SquadPlayerInfo[] }
  | { type: 'match:state'; playerId: string; state: RemotePlayerState }
  | { type: 'match:build'; playerId: string; payload: SquadBuildEvent }
  | { type: 'match:ping'; playerId: string; x: number; z: number }
  | {
      type: 'match:shot';
      playerId: string;
      payload: { fx: number; fy: number; fz: number; tx: number; ty: number; tz: number; color: string };
    }
  | { type: 'match:revive'; fromId: string; fromName: string; targetId: string; mode: 'revive' | 'reboot' }
  | { type: 'match:killfeed'; killer: string; victim: string; weapon: string; headshot: boolean };

export interface SquadClientState {
  connected: boolean;
  connecting: boolean;
  cloudSynced: boolean;
  selfId: string | null;
  room: SquadRoomSnapshot | null;
  publicRooms: PublicRoomSummary[];
  onlineCount: number;
  lastError: string | null;
  lastErrorCode: string | null;
  lastErrorRoomCode: string | null;
  kickedNotice: { code: string; by: string } | null;
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeLocalRoomCode(): string {
  let code = '';
  const buf = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < 6; i++) code += ROOM_CHARS[buf[i] % ROOM_CHARS.length];
  } else {
    for (let i = 0; i < 6; i++) code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

class SquadClient {
  private ws: WebSocket | null = null;
  private state: SquadClientState = {
    connected: false,
    connecting: false,
    cloudSynced: false,
    selfId: null,
    room: null,
    publicRooms: [],
    onlineCount: 0,
    lastError: null,
    lastErrorCode: null,
    lastErrorRoomCode: null,
    kickedNotice: null,
  };
  private wsPublicRooms: PublicRoomSummary[] = [];
  private cloudPublicRooms: PublicRoomSummary[] = [];
  private listeners = new Set<(st: SquadClientState) => void>();
  private matchListeners = new Set<(ev: SquadMatchEvent) => void>();
  private pendingQueue: Array<Record<string, any>> = [];
  private reconnectTimer: number | null = null;
  private lastJoinMeta: JoinRoomOptions | null = null;
  private pendingCloudCreate: CreateRoomOptions | null = null;
  private pendingCloudJoin: JoinRoomOptions | null = null;
  private pendingAuthRetryJoin: JoinRoomOptions | null = null;
  private cloudRoomCode: string | null = null;
  private cloudOnlyRoom = false;
  private cloudRoomUnsub: (() => void) | null = null;
  private cloudListUnsub: (() => void) | null = null;
  private wsRoomActive = false;
  private shouldReconnect = true;
  private browserActive = false;
  private lastProfileName = 'Player';

  public getState(): SquadClientState {
    return this.state;
  }

  public getSharedAppOrigin(): string {
    if (typeof window === 'undefined') return '';
    const { protocol, host, hostname } = window.location;
    if (hostname.startsWith('ais-dev-')) {
      return `${protocol}//${host.replace(/^ais-dev-/, 'ais-pre-')}`;
    }
    return window.location.origin;
  }

  public isOwnerOnlyDevPreview(): boolean {
    if (typeof window === 'undefined') return false;
    return window.location.hostname.startsWith('ais-dev-');
  }

  public getInviteUrl(code?: string): string {
    const c = code ?? this.state.room?.code;
    if (!c || typeof window === 'undefined') return '';
    const url = new URL(`${this.getSharedAppOrigin()}/`);
    url.searchParams.set('room', c);
    return url.toString();
  }

  public subscribe(fn: (st: SquadClientState) => void): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  public onMatchEvent(fn: (ev: SquadMatchEvent) => void): () => void {
    this.matchListeners.add(fn);
    return () => this.matchListeners.delete(fn);
  }

  private mergePublicRooms(): PublicRoomSummary[] {
    const map = new Map<string, PublicRoomSummary>();
    for (const r of this.wsPublicRooms) {
      map.set(r.code, r);
    }
    for (const r of this.cloudPublicRooms) {
      const existing = map.get(r.code);
      if (!existing) {
        map.set(r.code, { ...r, cloudSynced: true });
      } else {
        map.set(r.code, {
          ...existing,
          playerCount: Math.max(existing.playerCount, r.playerCount),
          cloudSynced: true,
        });
      }
    }
    const merged = Array.from(map.values());
    merged.sort((a, b) => {
      if (a.inMatch !== b.inMatch) return a.inMatch ? 1 : -1;
      if (b.playerCount !== a.playerCount) return b.playerCount - a.playerCount;
      return b.createdAt.localeCompare(a.createdAt);
    });
    return merged;
  }

  private updateCloudListSubscription() {
    if (!this.browserActive || !isCloudAuthReady()) {
      if (this.cloudListUnsub) {
        this.cloudListUnsub();
        this.cloudListUnsub = null;
      }
      if (!isCloudAuthReady() && this.cloudPublicRooms.length > 0) {
        this.cloudPublicRooms = [];
        this.setState({ publicRooms: this.mergePublicRooms(), cloudSynced: false });
      }
      return;
    }
    if (this.cloudListUnsub) return;
    this.setState({ cloudSynced: true });
    this.cloudListUnsub = subscribePublicCloudRooms(
      (rooms) => {
        this.cloudPublicRooms = rooms;
        this.setState({ publicRooms: this.mergePublicRooms(), cloudSynced: true });
      },
      () => {
        this.setState({ cloudSynced: false });
      },
    );
  }

  public refreshCloudSync(): void {
    this.updateCloudListSubscription();
    if (isCloudAuthReady() && this.pendingAuthRetryJoin && !this.state.room) {
      const retryMeta = this.pendingAuthRetryJoin;
      this.pendingAuthRetryJoin = null;
      void this.tryCloudJoinFallback(retryMeta);
    }
  }

  public setBrowserActive(active: boolean): void {
    this.browserActive = active;
    if (active) {
      this.connect();
      this.updateCloudListSubscription();
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.requestRoomList();
      }
    } else {
      this.updateCloudListSubscription();
    }
  }

  public clearError(): void {
    this.setState({ lastError: null, lastErrorCode: null, lastErrorRoomCode: null });
  }

  public clearKickedNotice(): void {
    this.setState({ kickedNotice: null });
  }

  private emit() {
    for (const fn of this.listeners) fn(this.state);
  }

  private emitMatch(ev: SquadMatchEvent) {
    for (const fn of this.matchListeners) fn(ev);
  }

  private setState(patch: Partial<SquadClientState>) {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  private stopCloudRoomSubscription() {
    if (this.cloudRoomUnsub) {
      this.cloudRoomUnsub();
      this.cloudRoomUnsub = null;
    }
    this.cloudRoomCode = null;
    this.cloudOnlyRoom = false;
  }

  private startCloudRoomSubscription(code: string, cloudOnly: boolean) {
    if (!isCloudAuthReady()) return;
    if (this.cloudRoomCode === code && this.cloudRoomUnsub) {
      this.cloudOnlyRoom = cloudOnly;
      return;
    }
    this.stopCloudRoomSubscription();
    this.cloudRoomCode = code;
    this.cloudOnlyRoom = cloudOnly;
    const uid = getCloudUserId();

    this.cloudRoomUnsub = subscribeCloudRoom(code, {
      onSnapshot: (cloudSnap, wsOrigin) => {
        if (!this.cloudOnlyRoom && this.wsRoomActive && this.state.room?.code === cloudSnap.code) {
          // Keep WS snapshot as primary when both players are on same WS server,
          // just flag cloudSynced & keep cloud chat/count synced if needed
          this.setState({
            cloudSynced: true,
            room: { ...this.state.room, cloudSynced: true, wsOrigin },
          });
          return;
        }
        this.setState({
          selfId: uid ?? this.state.selfId,
          cloudSynced: true,
          room: {
            ...cloudSnap,
            cloudSynced: true,
            wsOrigin,
          },
          lastError: null,
          lastErrorCode: null,
          lastErrorRoomCode: null,
          kickedNotice: null,
        });
      },
      onDeleted: () => {
        if (this.cloudOnlyRoom) {
          this.stopCloudRoomSubscription();
          this.lastJoinMeta = null;
          this.setState({ room: null });
        }
      },
      onKicked: () => {
        if (this.cloudOnlyRoom) {
          const prevCode = this.cloudRoomCode ?? '';
          this.stopCloudRoomSubscription();
          this.lastJoinMeta = null;
          this.setState({
            room: null,
            kickedNotice: { code: prevCode, by: 'Host' },
          });
        }
      },
      onMatchStart: (modeId, matchSeed, players) => {
        if (this.cloudOnlyRoom) {
          this.emitMatch({ type: 'match:start', modeId, matchSeed, players });
        }
      },
    });
  }

  private async tryCloudJoinFallback(meta: JoinRoomOptions): Promise<boolean> {
    if (!isCloudAuthReady()) {
      this.pendingAuthRetryJoin = meta;
      this.setState({
        lastError: 'Room code not found on this server. Sign in with Google to sync rooms across links.',
        lastErrorCode: 'ROOM_NOT_FOUND_SIGN_IN',
        lastErrorRoomCode: meta.code,
      });
      return false;
    }
    this.pendingAuthRetryJoin = null;
    try {
      const res = await joinCloudRoom({
        code: meta.code,
        name: meta.name,
        skinId: meta.skinId,
        level: meta.level,
        password: meta.password,
      });
      if (!res.ok) {
        this.lastJoinMeta = null;
        this.setState({
          lastError: res.message,
          lastErrorCode: res.code,
          lastErrorRoomCode: res.roomCode ?? meta.code,
        });
        return false;
      }
      this.wsRoomActive = false;
      this.startCloudRoomSubscription(res.roomCode, true);
      return true;
    } catch {
      this.lastJoinMeta = null;
      this.setState({
        lastError: 'Unable to join cloud room',
        lastErrorCode: 'CLOUD_JOIN_ERROR',
        lastErrorRoomCode: meta.code,
      });
      return false;
    }
  }

  public connect(): void {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.shouldReconnect = true;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/squad`;
    this.setState({ connecting: true, lastError: null, lastErrorCode: null, lastErrorRoomCode: null });

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.setState({
          connected: true,
          connecting: false,
          lastError: null,
          lastErrorCode: null,
          lastErrorRoomCode: null,
        });
        // Prevent duplicate room:join when pendingQueue already contains one
        const hasQueuedJoin = this.pendingQueue.some((item) => item.type === 'room:join');
        if (!hasQueuedJoin && this.lastJoinMeta && this.lastJoinMeta.code && !this.state.room && !this.cloudOnlyRoom) {
          this.sendRaw({ type: 'room:join', ...this.lastJoinMeta });
        }
        while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
          const item = this.pendingQueue.shift();
          if (item) ws.send(JSON.stringify(item));
        }
        this.sendRaw({ type: 'room:list' });
        this.updateCloudListSubscription();
      };

      ws.onmessage = (evt) => {
        let msg: any;
        try {
          msg = JSON.parse(String(evt.data));
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'rooms:list') {
          this.wsPublicRooms = Array.isArray(msg.rooms) ? (msg.rooms as PublicRoomSummary[]) : [];
          this.setState({
            publicRooms: this.mergePublicRooms(),
            onlineCount: typeof msg.onlineCount === 'number' ? msg.onlineCount : this.state.onlineCount,
          });
          return;
        }
        if (msg.type === 'room:snapshot') {
          const room = msg.room as SquadRoomSnapshot;
          this.wsRoomActive = true;
          this.pendingCloudJoin = null;
          this.setState({
            selfId: msg.selfId,
            room: { ...room, cloudSynced: Boolean(this.cloudRoomCode === room.code) },
            lastError: null,
            lastErrorCode: null,
            lastErrorRoomCode: null,
            kickedNotice: null,
          });
          if (this.lastJoinMeta && room?.code) {
            this.lastJoinMeta.code = room.code;
          }
          // Mirror freshly created WS room into Firestore so other server instances (ais-pre / ais-dev) can join it!
          if (this.pendingCloudCreate && room?.code && isCloudAuthReady()) {
            const createOpts = this.pendingCloudCreate;
            this.pendingCloudCreate = null;
            createCloudRoom({
              code: room.code,
              title: room.title ?? createOpts.title ?? `${createOpts.name}'s Room`,
              modeId: room.modeId ?? createOpts.modeId,
              isPublic: room.isPublic !== false,
              password: createOpts.password,
              maxPlayers: room.maxPlayers ?? createOpts.maxPlayers ?? 4,
              hostName: createOpts.name,
              skinId: createOpts.skinId,
              level: createOpts.level,
              matchSeed: room.matchSeed,
            })
              .then((ok) => {
                if (ok && this.state.room?.code === room.code) {
                  this.startCloudRoomSubscription(room.code, false);
                }
              })
              .catch((err) => {
                console.warn('[squadClient] failed to mirror room to Firestore:', err);
              });
          } else {
            this.pendingCloudCreate = null;
          }
          return;
        }
        if (msg.type === 'room:left') {
          this.wsRoomActive = false;
          this.lastJoinMeta = null;
          this.pendingCloudJoin = null;
          if (!this.cloudOnlyRoom) {
            this.setState({ room: null, lastError: null, lastErrorCode: null, lastErrorRoomCode: null });
          }
          return;
        }
        if (msg.type === 'room:kicked') {
          this.wsRoomActive = false;
          this.lastJoinMeta = null;
          this.pendingCloudJoin = null;
          this.stopCloudRoomSubscription();
          this.setState({
            room: null,
            kickedNotice: { code: String(msg.code ?? ''), by: String(msg.by ?? 'Host') },
            lastError: null,
            lastErrorCode: null,
            lastErrorRoomCode: null,
          });
          return;
        }
        if (msg.type === 'room:error') {
          // If WS says ROOM_NOT_FOUND, seamlessly fall back to Firestore so rooms on ais-dev <-> ais-pre work!
          if (msg.code === 'ROOM_NOT_FOUND' && this.pendingCloudJoin) {
            const fallbackMeta = this.pendingCloudJoin;
            this.pendingCloudJoin = null;
            void this.tryCloudJoinFallback(fallbackMeta);
            return;
          }
          this.pendingCloudJoin = null;
          if (
            msg.code === 'WRONG_PASSWORD' ||
            msg.code === 'PASSWORD_REQUIRED' ||
            msg.code === 'ROOM_NOT_FOUND' ||
            msg.code === 'ROOM_FULL'
          ) {
            this.lastJoinMeta = null;
          }
          this.setState({
            lastError: msg.message || msg.code || 'Error',
            lastErrorCode: typeof msg.code === 'string' ? msg.code : null,
            lastErrorRoomCode: typeof msg.roomCode === 'string' ? msg.roomCode : null,
          });
          return;
        }
        if (msg.type === 'room:chat' && this.state.room && !this.cloudOnlyRoom) {
          const exists = this.state.room.chat.some((c) => c.id === msg.msg?.id);
          if (!exists && msg.msg) {
            this.setState({
              room: {
                ...this.state.room,
                chat: [...this.state.room.chat.slice(-79), msg.msg],
              },
            });
          }
          return;
        }
        if (msg.type === 'match:start') {
          if (this.state.room) {
            this.setState({
              room: {
                ...this.state.room,
                modeId: msg.modeId,
                inMatch: true,
                matchSeed: msg.matchSeed,
                players: msg.players ?? this.state.room.players,
              },
            });
          }
          this.emitMatch(msg as SquadMatchEvent);
          return;
        }
        if (msg.type.startsWith('match:')) {
          this.emitMatch(msg as SquadMatchEvent);
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.wsRoomActive = false;
        this.setState({ connected: false, connecting: false });
        if (this.shouldReconnect && this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            if (this.browserActive || this.lastJoinMeta || this.state.room) {
              this.connect();
            }
          }, 2200);
        }
      };

      ws.onerror = () => {
        this.setState({ lastError: 'Connection error', lastErrorCode: 'CONNECTION_ERROR' });
      };
    } catch {
      this.setState({ connected: false, connecting: false, lastError: 'WebSocket unavailable', lastErrorCode: 'WS_UNAVAILABLE' });
    }
  }

  private sendRaw(payload: Record<string, any>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingQueue.push(payload);
      if (this.pendingQueue.length > 20) this.pendingQueue.shift();
      this.connect();
    }
  }

  public requestRoomList() {
    this.connect();
    this.updateCloudListSubscription();
    this.sendRaw({ type: 'room:list' });
  }

  public createRoom(meta: CreateRoomOptions) {
    this.lastProfileName = meta.name;
    this.stopCloudRoomSubscription();
    this.pendingCloudCreate = meta;
    this.lastJoinMeta = { code: '', name: meta.name, skinId: meta.skinId, level: meta.level, password: meta.password };
    this.setState({ lastError: null, lastErrorCode: null, lastErrorRoomCode: null, kickedNotice: null });

    // If WS is unreachable/blocked and user is signed in, create directly in Firestore
    if (!this.state.connected && isCloudAuthReady() && typeof WebSocket === 'undefined') {
      const code = makeLocalRoomCode();
      this.pendingCloudCreate = null;
      void createCloudRoom({
        code,
        title: meta.title ?? `${meta.name}'s Room`,
        modeId: meta.modeId,
        isPublic: meta.isPublic !== false,
        password: meta.password,
        maxPlayers: meta.maxPlayers ?? 4,
        hostName: meta.name,
        skinId: meta.skinId,
        level: meta.level,
      }).then((ok) => {
        if (ok) this.startCloudRoomSubscription(code, true);
      });
      return;
    }

    this.connect();
    this.sendRaw({ type: 'room:create', ...meta });
  }

  public joinRoom(meta: JoinRoomOptions) {
    const clean = meta.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    this.lastProfileName = meta.name;
    this.stopCloudRoomSubscription();
    this.pendingCloudJoin = { ...meta, code: clean };
    this.lastJoinMeta = {
      code: clean,
      name: meta.name,
      skinId: meta.skinId,
      level: meta.level,
      password: meta.password,
    };
    this.setState({ lastError: null, lastErrorCode: null, lastErrorRoomCode: null, kickedNotice: null });
    this.connect();
    this.sendRaw({ type: 'room:join', ...this.lastJoinMeta });
  }

  public leaveRoom() {
    const prevCloudCode = this.cloudRoomCode;
    const prevPlayers = this.state.room?.players ?? [];
    const selfId = this.state.selfId;
    const nextMate = prevPlayers.find((p) => p.id !== selfId) ?? null;

    this.lastJoinMeta = null;
    this.pendingCloudCreate = null;
    this.pendingCloudJoin = null;
    this.wsRoomActive = false;
    this.stopCloudRoomSubscription();

    if (prevCloudCode && isCloudAuthReady()) {
      void leaveCloudRoom(prevCloudCode, nextMate ? { id: nextMate.id, name: nextMate.name } : null).catch(() => {});
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.setState({ room: null, lastError: null, lastErrorCode: null, lastErrorRoomCode: null });
  }

  public kickPlayer(targetId: string) {
    if (!this.state.room || !targetId) return;
    if (this.cloudRoomCode && isCloudAuthReady()) {
      void kickCloudMember(this.cloudRoomCode, targetId, this.state.room.players.length).catch(() => {});
    }
    if (!this.cloudOnlyRoom) {
      this.sendRaw({ type: 'room:kick', targetId });
    }
  }

  public updateRoomSettings(patch: UpdateRoomSettingsOptions) {
    if (!this.state.room) return;
    if (this.cloudRoomCode && isCloudAuthReady()) {
      void updateCloudRoomSettings(this.cloudRoomCode, patch).catch(() => {});
    }
    if (!this.cloudOnlyRoom) {
      this.sendRaw({ type: 'room:update_settings', ...patch });
    }
  }

  public setReady(ready: boolean, profile?: { name?: string; skinId?: string }) {
    if (!this.state.room) return;
    if (profile?.name) this.lastProfileName = profile.name;
    if (this.cloudRoomCode && isCloudAuthReady()) {
      void setCloudMemberReady(this.cloudRoomCode, ready, profile).catch(() => {});
    }
    if (!this.cloudOnlyRoom) {
      this.sendRaw({ type: 'room:ready', ready, ...profile });
    }
  }

  public setMode(modeId: string) {
    if (!this.state.room) return;
    if (this.cloudRoomCode && isCloudAuthReady()) {
      void updateCloudRoomSettings(this.cloudRoomCode, { modeId }).catch(() => {});
    }
    if (!this.cloudOnlyRoom) {
      this.sendRaw({ type: 'room:set_mode', modeId });
    }
  }

  public sendChat(text: string) {
    const clean = text.trim();
    if (!this.state.room || !clean) return;
    if (this.cloudRoomCode && isCloudAuthReady()) {
      void sendCloudRoomChat(this.cloudRoomCode, this.lastProfileName, clean).catch(() => {});
    }
    if (!this.cloudOnlyRoom) {
      this.sendRaw({ type: 'room:chat', text: clean });
    }
  }

  public startMatch(modeId: string) {
    if (!this.state.room) return;
    const matchSeed = Math.floor(Math.random() * 1_000_000);
    if (this.cloudRoomCode && isCloudAuthReady()) {
      void updateCloudRoomSettings(this.cloudRoomCode, { modeId, inMatch: true, matchSeed }).catch(() => {});
    }
    if (!this.cloudOnlyRoom) {
      this.sendRaw({ type: 'room:start_match', modeId });
    }
  }

  public sendMatchEnd() {
    if (!this.state.room) return;
    if (this.cloudRoomCode && isCloudAuthReady()) {
      void updateCloudRoomSettings(this.cloudRoomCode, { inMatch: false }).catch(() => {});
    }
    if (!this.cloudOnlyRoom) {
      this.sendRaw({ type: 'match:end' });
    }
  }

  public sendState(state: Omit<RemotePlayerState, 'name' | 'skinId'>) {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN || this.cloudOnlyRoom) return;
    this.ws.send(JSON.stringify({ type: 'match:state', ...state }));
  }

  public sendBuild(evt: SquadBuildEvent) {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN || this.cloudOnlyRoom) return;
    this.ws.send(
      JSON.stringify({
        type: 'match:build',
        op: evt.op,
        id: evt.id,
        buildType: evt.type,
        material: evt.material,
        edit: evt.edit,
        x: evt.x,
        y: evt.y,
        z: evt.z,
        rotY: evt.rotY,
        hp: evt.hp,
      }),
    );
  }

  public sendPing(x: number, z: number) {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN || this.cloudOnlyRoom) return;
    this.ws.send(JSON.stringify({ type: 'match:ping', x, z }));
  }

  public sendShot(fx: number, fy: number, fz: number, tx: number, ty: number, tz: number, color: string) {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN || this.cloudOnlyRoom) return;
    this.ws.send(JSON.stringify({ type: 'match:shot', fx, fy, fz, tx, ty, tz, color }));
  }

  public sendRevive(targetId: string, mode: 'revive' | 'reboot') {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN || this.cloudOnlyRoom) return;
    this.ws.send(JSON.stringify({ type: 'match:revive', targetId, mode }));
  }

  public sendKillfeed(killer: string, victim: string, weapon: string, headshot: boolean) {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN || this.cloudOnlyRoom) return;
    this.ws.send(JSON.stringify({ type: 'match:killfeed', killer, victim, weapon, headshot }));
  }

  public dispose() {
    this.shouldReconnect = false;
    this.stopCloudRoomSubscription();
    if (this.cloudListUnsub) {
      this.cloudListUnsub();
      this.cloudListUnsub = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}

export const squadClient = new SquadClient();
