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
  selfId: string | null;
  room: SquadRoomSnapshot | null;
  lastError: string | null;
}

class SquadClient {
  private ws: WebSocket | null = null;
  private state: SquadClientState = {
    connected: false,
    connecting: false,
    selfId: null,
    room: null,
    lastError: null,
  };
  private listeners = new Set<(st: SquadClientState) => void>();
  private matchListeners = new Set<(ev: SquadMatchEvent) => void>();
  private pendingQueue: object[] = [];
  private reconnectTimer: number | null = null;
  private lastJoinMeta: { code: string; name: string; skinId: string; level: number } | null = null;
  private shouldReconnect = true;

  public getState(): SquadClientState {
    return this.state;
  }

  public getInviteUrl(code?: string): string {
    const c = code ?? this.state.room?.code;
    if (!c || typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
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

  public connect(): void {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.shouldReconnect = true;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/squad`;
    this.setState({ connecting: true, lastError: null });

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.setState({ connected: true, connecting: false, lastError: null });
        if (this.lastJoinMeta && !this.state.room) {
          this.sendRaw({ type: 'room:join', ...this.lastJoinMeta });
        }
        while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
          const item = this.pendingQueue.shift();
          if (item) ws.send(JSON.stringify(item));
        }
      };

      ws.onmessage = (evt) => {
        let msg: any;
        try {
          msg = JSON.parse(String(evt.data));
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'room:snapshot') {
          const room = msg.room as SquadRoomSnapshot;
          this.setState({ selfId: msg.selfId, room, lastError: null });
          if (this.lastJoinMeta && room?.code) {
            this.lastJoinMeta.code = room.code;
          }
          return;
        }
        if (msg.type === 'room:left') {
          this.lastJoinMeta = null;
          this.setState({ room: null, lastError: null });
          return;
        }
        if (msg.type === 'room:error') {
          this.setState({ lastError: msg.message || msg.code || 'Error' });
          return;
        }
        if (msg.type === 'room:chat' && this.state.room) {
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
        this.setState({ connected: false, connecting: false });
        if (this.shouldReconnect && this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            if (this.lastJoinMeta || this.state.room) {
              this.connect();
            }
          }, 2200);
        }
      };

      ws.onerror = () => {
        this.setState({ lastError: 'Connection error' });
      };
    } catch {
      this.setState({ connected: false, connecting: false, lastError: 'WebSocket unavailable' });
    }
  }

  private sendRaw(payload: object) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingQueue.push(payload);
      if (this.pendingQueue.length > 20) this.pendingQueue.shift();
      this.connect();
    }
  }

  public createRoom(meta: { name: string; skinId: string; level: number; modeId: string }) {
    this.connect();
    this.lastJoinMeta = { code: '', name: meta.name, skinId: meta.skinId, level: meta.level };
    this.sendRaw({ type: 'room:create', ...meta });
  }

  public joinRoom(meta: { code: string; name: string; skinId: string; level: number }) {
    const clean = meta.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    this.connect();
    this.lastJoinMeta = { code: clean, name: meta.name, skinId: meta.skinId, level: meta.level };
    this.sendRaw({ type: 'room:join', ...this.lastJoinMeta });
  }

  public leaveRoom() {
    this.lastJoinMeta = null;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.setState({ room: null, lastError: null });
  }

  public setReady(ready: boolean, profile?: { name?: string; skinId?: string }) {
    if (!this.state.room) return;
    this.sendRaw({ type: 'room:ready', ready, ...profile });
  }

  public setMode(modeId: string) {
    if (!this.state.room) return;
    this.sendRaw({ type: 'room:set_mode', modeId });
  }

  public sendChat(text: string) {
    if (!this.state.room || !text.trim()) return;
    this.sendRaw({ type: 'room:chat', text: text.trim() });
  }

  public startMatch(modeId: string) {
    if (!this.state.room) return;
    this.sendRaw({ type: 'room:start_match', modeId });
  }

  public sendMatchEnd() {
    if (!this.state.room) return;
    this.sendRaw({ type: 'match:end' });
  }

  public sendState(state: Omit<RemotePlayerState, 'name' | 'skinId'>) {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'match:state', ...state }));
  }

  public sendBuild(evt: SquadBuildEvent) {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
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
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'match:ping', x, z }));
  }

  public sendShot(fx: number, fy: number, fz: number, tx: number, ty: number, tz: number, color: string) {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'match:shot', fx, fy, fz, tx, ty, tz, color }));
  }

  public sendRevive(targetId: string, mode: 'revive' | 'reboot') {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'match:revive', targetId, mode }));
  }

  public sendKillfeed(killer: string, victim: string, weapon: string, headshot: boolean) {
    if (!this.state.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'match:killfeed', killer, victim, weapon, headshot }));
  }

  public dispose() {
    this.shouldReconnect = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}

export const squadClient = new SquadClient();
