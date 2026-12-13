import { DEFAULT_TENANT_ID } from '../data/tenants';
import { isPlatformOwner } from './operatorIdentity';
import { BrigadeId, UserPresence, UserProfile, UserRole } from '../types';

/**
 * Members whose heartbeat is older than 2.5 minutes are treated as offline even if their
 * browser tab closed abruptly without completing the unload offline write.
 */
export const PRESENCE_ONLINE_TTL_MS = 150_000;

export interface MergedMemberPresence {
  uid: string;
  displayName: string;
  username?: string;
  rank: string;
  brigadeId: BrigadeId;
  departmentName?: string;
  role: UserRole;
  isOnline: boolean;
  activeSection: string;
  lastSeenMs: number | null;
  hasLoggedIn: boolean;
  accountStatus?: 'active' | 'disabled';
}

export function toTimestampMillis(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object') {
    if ('toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
      try {
        return (value as { toMillis: () => number }).toMillis();
      } catch {
        return null;
      }
    }
    if ('toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
      try {
        return (value as { toDate: () => Date }).toDate().getTime();
      } catch {
        return null;
      }
    }
    if ('seconds' in value && typeof (value as { seconds: unknown }).seconds === 'number') {
      return (value as { seconds: number }).seconds * 1000;
    }
  }
  return null;
}

export function isPresenceEntryOnline(entry: UserPresence, nowMs: number): boolean {
  if (!entry.isOnline) return false;
  const lastSeenMs = toTimestampMillis(entry.lastSeenAt);
  // Local optimistic write before serverTimestamp resolves still has isOnline = true
  if (lastSeenMs === null) return true;
  return nowMs - lastSeenMs <= PRESENCE_ONLINE_TTL_MS;
}

export function mergePresenceWithUsers(
  presenceList: UserPresence[],
  users: UserProfile[],
  currentUser: UserProfile | null,
  nowMs: number,
  activeTenantId: string = DEFAULT_TENANT_ID
): MergedMemberPresence[] {
  const byUid = new Map<string, MergedMemberPresence>();
  const maskOwners = activeTenantId !== DEFAULT_TENANT_ID;

  // 1. Seed from user profiles (includes registered members who have never opened a session yet)
  for (const user of users) {
    const masked = maskOwners && isPlatformOwner(user);
    byUid.set(user.uid, {
      uid: user.uid,
      displayName: masked ? 'Administrator' : user.displayName,
      username: masked ? undefined : user.username,
      rank: masked ? 'Administrator' : user.rank,
      brigadeId: masked ? 'amt' : user.brigadeId,
      departmentName: masked ? 'Administrator' : user.departmentName,
      role: user.role,
      isOnline: false,
      activeSection: '',
      lastSeenMs: null,
      hasLoggedIn: false,
      accountStatus: user.status,
    });
  }

  // 2. Overlay real-time presence documents from all Amtsangehörige
  for (const entry of presenceList) {
    const existing = byUid.get(entry.uid);
    const lastSeenMs = toTimestampMillis(entry.lastSeenAt);
    const online = isPresenceEntryOnline(entry, nowMs);
    const masked =
      maskOwners &&
      isPlatformOwner({
        role: existing?.role || entry.role,
        displayName: existing?.displayName || entry.displayName,
        username: existing?.username,
      });

    byUid.set(entry.uid, {
      uid: entry.uid,
      displayName: masked ? 'Administrator' : existing?.displayName || entry.displayName,
      username: masked ? undefined : existing?.username,
      rank: masked ? 'Administrator' : existing?.rank || entry.rank,
      brigadeId: masked ? 'amt' : existing?.brigadeId || entry.brigadeId,
      departmentName: masked ? 'Administrator' : existing?.departmentName,
      role: existing?.role || entry.role,
      isOnline: online,
      activeSection: online ? entry.activeSection || '' : '',
      lastSeenMs,
      hasLoggedIn: true,
      accountStatus: existing?.accountStatus ?? 'active',
    });
  }

  // 3. Ensure current signed-in user always appears immediately as online
  if (currentUser && currentUser.status === 'active') {
    const existing = byUid.get(currentUser.uid);
    const masked = maskOwners && isPlatformOwner(currentUser);
    byUid.set(currentUser.uid, {
      uid: currentUser.uid,
      displayName: masked ? 'Administrator' : currentUser.displayName,
      username: masked ? undefined : currentUser.username,
      rank: masked ? 'Administrator' : currentUser.rank,
      brigadeId: masked ? 'amt' : currentUser.brigadeId,
      departmentName: masked
        ? 'Administrator'
        : currentUser.departmentName || existing?.departmentName,
      role: currentUser.role,
      isOnline: true,
      activeSection: existing?.activeSection || '',
      lastSeenMs: existing?.lastSeenMs ?? nowMs,
      hasLoggedIn: true,
      accountStatus: currentUser.status,
    });
  }

  const ownBrigade = currentUser?.brigadeId;

  return Array.from(byUid.values())
    .filter((m) => m.accountStatus !== 'disabled')
    .sort((a, b) => {
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      const aOwn = ownBrigade ? a.brigadeId === ownBrigade : false;
      const bOwn = ownBrigade ? b.brigadeId === ownBrigade : false;
      if (aOwn !== bOwn) return aOwn ? -1 : 1;
      return a.displayName.localeCompare(b.displayName, 'de');
    });
}

export function formatLastSeen(
  lastSeenMs: number | null,
  isOnline: boolean,
  hasLoggedIn: boolean,
  nowMs: number
): string {
  if (isOnline) return 'Jetzt aktiv';
  if (!hasLoggedIn || lastSeenMs === null) return 'Noch nicht angemeldet';

  const diffSec = Math.max(0, Math.floor((nowMs - lastSeenMs) / 1000));
  if (diffSec < 60) return 'Gerade abgemeldet';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Zuletzt vor ${diffMin} Min.`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return `Zuletzt vor ${diffHours} Std.`;
  }

  const d = new Date(lastSeenMs);
  return `Zuletzt am ${new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)} Uhr`;
}
