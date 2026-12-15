// Cross-tab & cross-window real-time sync bus for tactical map updates
// Complements Firestore onSnapshot so moving/editing vehicles across 2nd-monitor
// windows (?popout=monitor, ?popout=map, ?popout=manvMap) and the main app updates instantaneously.

export interface TacticalSyncEvent {
  tenantId: string;
  kind: 'marker_move' | 'refresh';
  markerId?: string;
  lat?: number;
  lng?: number;
  senderId: string;
  ts: number;
}

const SYNC_CHANNEL_NAME = 'einsatzfuehrung_tactical_live_sync_v1';
const SYNC_STORAGE_KEY = 'einsatzfuehrung_tactical_live_ping_v1';

const WINDOW_SENDER_ID = `win_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export function broadcastTacticalSync(
  payload: Omit<TacticalSyncEvent, 'senderId' | 'ts'>
): void {
  const event: TacticalSyncEvent = {
    ...payload,
    senderId: WINDOW_SENDER_ID,
    ts: Date.now(),
  };

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
      bc.postMessage(event);
      bc.close();
    }
  } catch {
    // Ignore BroadcastChannel unavailability
  }

  try {
    window.localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(event));
  } catch {
    // Ignore localStorage quota/private-mode errors
  }
}

export function subscribeTacticalSync(
  tenantId: string,
  onEvent: (event: TacticalSyncEvent) => void
): () => void {
  const lastHandledTsRef = { current: 0 };

  const handleIncoming = (raw: unknown) => {
    if (!raw || typeof raw !== 'object') return;
    const ev = raw as Partial<TacticalSyncEvent>;
    if (!ev.tenantId || ev.tenantId !== tenantId) return;
    if (ev.senderId === WINDOW_SENDER_ID) return;
    if (typeof ev.ts !== 'number' || ev.ts <= lastHandledTsRef.current) return;
    if (ev.kind !== 'marker_move' && ev.kind !== 'refresh') return;
    lastHandledTsRef.current = ev.ts;
    onEvent(ev as TacticalSyncEvent);
  };

  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
      bc.onmessage = (msg: MessageEvent) => handleIncoming(msg.data);
    }
  } catch {
    bc = null;
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key !== SYNC_STORAGE_KEY || !e.newValue) return;
    try {
      handleIncoming(JSON.parse(e.newValue));
    } catch {
      // Ignore malformed JSON
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener('storage', onStorage);
    bc?.close();
  };
}
