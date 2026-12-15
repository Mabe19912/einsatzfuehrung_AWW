import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, firebaseConfig, handleFirestoreError } from './firebase';
import { sanitizeVehicleImageUrl } from './vehicleImage';
import {
  DESIGNATED_ADMIN_BRIGADE_ID,
  DESIGNATED_BASTI_AUTH_EMAIL,
  DESIGNATED_BASTI_BRIGADE_ID,
  DESIGNATED_BASTI_NAME,
  DESIGNATED_BASTI_PASS_SHA256,
  isDesignatedBastiKohse,
  isDesignatedMartinBehrens,
} from '../data/warnowWest';
import { DEFAULT_TENANT_ID, getDefaultTenant, mergeTenantsWithOverrides } from '../data/tenants';
import {
  Announcement,
  BrigadeId,
  ChatMessage,
  CommandOrder,
  CommandPlan,
  CommandStructureItem,
  FmsEntry,
  IncidentReport,
  MapDrawing,
  MunicipalContact,
  OperationType,
  ScbaDeploymentRecord,
  TacticalMarker,
  TenantConfig,
  UserPresence,
  UserPrivateContact,
  UserProfile,
  Vehicle,
  WorkScope,
} from '../types';

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function clampString(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

function clampCoord(val: number, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function normalizeTenantId(raw?: string | null): string {
  const cleaned = (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || DEFAULT_TENANT_ID;
}

export function normalizeSharedTenantIds(
  ids?: string[] | null,
  ownerTenantId?: string
): string[] {
  if (!Array.isArray(ids)) return [];
  const owner = ownerTenantId ? normalizeTenantId(ownerTenantId) : '';
  const unique = new Set<string>();
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    if (!cleaned || cleaned === owner) continue;
    unique.add(cleaned);
    if (unique.size >= 15) break;
  }
  return Array.from(unique);
}

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val && typeof (val as { seconds: unknown }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
}

export function makeUsernameLookupId(brigadeId: BrigadeId, username: string): string {
  return `${brigadeId}__${normalizeUsername(username)}`;
}

export function makeTenantUsernameLookupId(
  tenantId: string,
  brigadeId: BrigadeId,
  username: string
): string {
  const cleanTenant = normalizeTenantId(tenantId);
  if (cleanTenant === DEFAULT_TENANT_ID) {
    return makeUsernameLookupId(brigadeId, username);
  }
  return `${cleanTenant}__${normalizeUsername(username)}`;
}

export function mapAuthErrorToGerman(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  const msg = error instanceof Error ? error.message : String(error);

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Die Anmeldung mit Benutzername/Passwort (E-Mail/Passwort) ist in der Firebase Console noch nicht aktiviert. Bitte aktivieren Sie unter Authentication → Sign-in method den Anbieter „E-Mail/Passwort“.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Benutzername, Feuerwehr oder Passwort sind nicht korrekt.';
    case 'auth/email-already-in-use':
      return 'Diese E-Mail-Adresse ist bereits registriert. Nutzen Sie die Anmeldung oder Passwort-Rücksetzung.';
    case 'auth/weak-password':
      return 'Das Passwort muss mindestens 6 Zeichen lang sein.';
    case 'auth/invalid-email':
      return 'Bitte geben Sie eine gültige E-Mail-Adresse zur Passwort-Rücksetzung ein.';
    case 'auth/too-many-requests':
      return 'Zu viele Fehlversuche. Bitte warten Sie kurz und versuchen Sie es erneut.';
    default:
      return msg || 'Anmeldung fehlgeschlagen. Bitte prüfen Sie Ihre Eingaben.';
  }
}

export async function isSystemBootstrapped(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system', 'bootstrap'));
    return snap.exists() && snap.data()?.initialized === true;
  } catch {
    return true;
  }
}

export async function isMartinBehrensAdminClaimed(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system', 'martinBehrensAdmin'));
    return snap.exists() && snap.data()?.initialized === true;
  } catch {
    return true;
  }
}

export async function isBastiKohseAdminClaimed(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system', 'bastiKohseAdmin'));
    return snap.exists() && snap.data()?.initialized === true;
  } catch {
    return true;
  }
}

export async function ensureMartinBehrensAdmin(
  profile: UserProfile,
  email?: string | null
): Promise<UserProfile> {
  const isMartin = isDesignatedMartinBehrens(profile.displayName, profile.username);
  const isBasti = isDesignatedBastiKohse(profile.displayName, profile.username);
  if (!isMartin && !isBasti) {
    return profile;
  }

  const targetBrigade: BrigadeId = isBasti
    ? DESIGNATED_BASTI_BRIGADE_ID
    : DESIGNATED_ADMIN_BRIGADE_ID;
  const sentinelDocId = isBasti ? 'bastiKohseAdmin' : 'martinBehrensAdmin';

  const needsRole = profile.role !== 'amtswehrfuehrer';
  const needsBrigade = profile.brigadeId !== targetBrigade;
  if (!needsRole && !needsBrigade) {
    return profile;
  }

  try {
    const ts = serverTimestamp();
    const batch = writeBatch(db);

    if (needsRole) {
      const alreadyClaimed = isBasti
        ? await isBastiKohseAdminClaimed()
        : await isMartinBehrensAdminClaimed();
      if (alreadyClaimed) {
        return profile;
      }
      batch.set(doc(db, 'system', sentinelDocId), {
        initialized: true,
        adminUid: profile.uid,
        createdAt: ts,
      });
      batch.update(doc(db, 'users', profile.uid), {
        role: 'amtswehrfuehrer',
        brigadeId: targetBrigade,
        updatedAt: ts,
      });
    } else if (needsBrigade) {
      batch.update(doc(db, 'users', profile.uid), {
        brigadeId: targetBrigade,
        updatedAt: ts,
      });
    }

    const cleanUser = normalizeUsername(profile.username || '');
    const cleanEmail = (email || '').trim().toLowerCase();
    if (needsBrigade && cleanUser.length >= 3 && cleanEmail.includes('@')) {
      const targetLookupId = makeUsernameLookupId(targetBrigade, cleanUser);
      const existingLookup = await getDoc(doc(db, 'usernames', targetLookupId));
      if (!existingLookup.exists()) {
        batch.set(doc(db, 'usernames', targetLookupId), {
          uid: profile.uid,
          username: cleanUser,
          brigadeId: targetBrigade,
          email: clampString(cleanEmail, 160),
          createdAt: ts,
        });
      }
    }

    await batch.commit();
    const fresh = await getDoc(doc(db, 'users', profile.uid));
    return fresh.exists()
      ? (fresh.data() as UserProfile)
      : { ...profile, role: 'amtswehrfuehrer', brigadeId: targetBrigade };
  } catch {
    return profile;
  }
}

const ALL_LOOKUP_BRIGADES: BrigadeId[] = [
  'staebelow',
  'amt',
  'kritzmow',
  'elmenhorst',
  'lambrechtshagen',
  'papendorf',
  'poelchow',
  'ziesendorf',
];

export async function resolveLoginEmail(
  brigadeId: BrigadeId,
  username: string,
  tenantId: string = DEFAULT_TENANT_ID
): Promise<string | null> {
  const cleanUser = normalizeUsername(username);
  if (cleanUser.length < 3) return null;
  const cleanTenant = normalizeTenantId(tenantId);

  if (cleanTenant !== DEFAULT_TENANT_ID) {
    const tenantLookup = await getDoc(
      doc(db, 'usernames', makeTenantUsernameLookupId(cleanTenant, brigadeId, cleanUser))
    );
    if (tenantLookup.exists()) {
      const data = tenantLookup.data() as { email?: string };
      if (data.email) return data.email;
    }
  }

  const primaryId = makeUsernameLookupId(brigadeId, cleanUser);
  const primarySnap = await getDoc(doc(db, 'usernames', primaryId));
  if (primarySnap.exists()) {
    const data = primarySnap.data() as { email?: string };
    if (data.email) return data.email;
  }

  // Fallback: handle users whose brigade was reassigned (e.g. Amt -> FF Stäbelow)
  for (const fallbackBrigade of ALL_LOOKUP_BRIGADES) {
    if (fallbackBrigade === brigadeId) continue;
    const altSnap = await getDoc(doc(db, 'usernames', makeUsernameLookupId(fallbackBrigade, cleanUser)));
    if (altSnap.exists()) {
      const data = altSnap.data() as { email?: string };
      if (data.email) return data.email;
    }
  }
  return null;
}

export async function loginWithUsernameAndPassword(
  brigadeId: BrigadeId,
  username: string,
  password: string,
  tenantId: string = DEFAULT_TENANT_ID
): Promise<void> {
  const trimmed = username.trim();
  const cleanTenant = normalizeTenantId(tenantId);
  const isDirectEmail = trimmed.includes('@');
  let emailToUse: string | null = null;

  if (isDirectEmail) {
    emailToUse = trimmed.toLowerCase();
  } else {
    emailToUse = await resolveLoginEmail(brigadeId, trimmed, cleanTenant);
    if (!emailToUse && isDesignatedBastiKohse('', trimmed)) {
      const digest = await sha256Hex(password);
      if (digest === DESIGNATED_BASTI_PASS_SHA256) {
        const bastiUsername = 'basti_kohse';
        const bastiEmail = DESIGNATED_BASTI_AUTH_EMAIL;
        const bastiLookupId = makeUsernameLookupId(DESIGNATED_BASTI_BRIGADE_ID, bastiUsername);
        let uid = '';
        try {
          const created = await createUserWithEmailAndPassword(auth, bastiEmail, password);
          uid = created.user.uid;
        } catch (createErr) {
          const code = (createErr as { code?: string })?.code || '';
          if (code === 'auth/email-already-in-use') {
            const signedIn = await signInWithEmailAndPassword(auth, bastiEmail, password);
            uid = signedIn.user.uid;
          } else {
            throw new Error(mapAuthErrorToGerman(createErr));
          }
        }

        const existingProf = await getUserProfile(uid);
        if (!existingProf) {
          const claimed = await isBastiKohseAdminClaimed();
          const ts = serverTimestamp();
          const batch = writeBatch(db);
          if (!claimed) {
            batch.set(doc(db, 'system', 'bastiKohseAdmin'), {
              initialized: true,
              adminUid: uid,
              createdAt: ts,
            });
          }
          batch.set(doc(db, 'users', uid), {
            uid,
            username: bastiUsername,
            displayName: DESIGNATED_BASTI_NAME,
            rank: 'Oberbrandmeister',
            brigadeId: DESIGNATED_BASTI_BRIGADE_ID,
            tenantId: DEFAULT_TENANT_ID,
            role: !claimed ? 'amtswehrfuehrer' : 'einsatzkraft',
            status: 'active',
            createdAt: ts,
            updatedAt: ts,
          });
          batch.set(doc(db, 'users', uid, 'private', 'contact'), {
            uid,
            email: bastiEmail,
            phone: '',
            updatedAt: ts,
          });
          const existingLookup = await getDoc(doc(db, 'usernames', bastiLookupId));
          if (!existingLookup.exists()) {
            batch.set(doc(db, 'usernames', bastiLookupId), {
              uid,
              username: bastiUsername,
              brigadeId: DESIGNATED_BASTI_BRIGADE_ID,
              email: bastiEmail,
              createdAt: ts,
            });
          }
          await batch.commit();
        }
        return;
      }
    }
    if (!emailToUse) {
      throw new Error(
        'Kein Konto mit diesem Benutzernamen im ausgewählten Amt bzw. der ausgewählten Feuerwehr gefunden.'
      );
    }
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
    const prof = await getUserProfile(cred.user.uid);
    if (prof) {
      const profTenantId = normalizeTenantId(prof.tenantId);
      if (prof.role !== 'amtswehrfuehrer') {
        if (!isDirectEmail && profTenantId !== cleanTenant) {
          await auth.signOut();
          throw new Error(
            'Dieses Konto gehört zu einem anderen Amt bzw. einer anderen Kommune. Bitte wählen Sie Ihr zuständiges Amt aus.'
          );
        }
        if (
          !isDirectEmail &&
          cleanTenant === DEFAULT_TENANT_ID &&
          brigadeId !== 'amt' &&
          prof.brigadeId !== brigadeId
        ) {
          await auth.signOut();
          throw new Error(
            'Dieses Konto gehört zu einer anderen Feuerwehr. Bitte wählen Sie Ihre Heimatwehr aus.'
          );
        }
      }
      // Backfill legacy Warnow-West profile missing tenantId so tenant-scoped queries work immediately
      if (!prof.tenantId) {
        try {
          await updateDoc(doc(db, 'users', cred.user.uid), {
            tenantId: DEFAULT_TENANT_ID,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking self-backfill
        }
      }
    }
  } catch (error) {
    if (error instanceof Error && !('code' in error)) {
      throw error;
    }
    throw new Error(mapAuthErrorToGerman(error));
  }
}

export async function registerWithUsernameAndPassword(params: {
  username: string;
  displayName: string;
  rank: string;
  brigadeId: BrigadeId;
  tenantId?: string;
  departmentName?: string;
  email: string;
  phone: string;
  password: string;
}): Promise<UserProfile> {
  const cleanUsername = normalizeUsername(params.username);
  if (cleanUsername.length < 3 || cleanUsername.length > 40) {
    throw new Error(
      'Der Benutzername muss 3 bis 40 Zeichen lang sein (Buchstaben, Ziffern, Punkt, Bindestrich, Unterstrich).'
    );
  }

  const cleanEmail = params.email.trim().toLowerCase();
  const isMartin = isDesignatedMartinBehrens(params.displayName, cleanUsername);
  const isBasti = isDesignatedBastiKohse(params.displayName, cleanUsername);
  const effectiveTenantId =
    isMartin || isBasti ? DEFAULT_TENANT_ID : normalizeTenantId(params.tenantId);
  const effectiveBrigadeId: BrigadeId = isMartin
    ? DESIGNATED_ADMIN_BRIGADE_ID
    : isBasti
      ? DESIGNATED_BASTI_BRIGADE_ID
      : effectiveTenantId === DEFAULT_TENANT_ID
        ? params.brigadeId
        : 'amt';
  const lookupId = makeTenantUsernameLookupId(effectiveTenantId, effectiveBrigadeId, cleanUsername);

  // Check if username is already taken in this tenant/brigade
  const existingLookup = await getDoc(doc(db, 'usernames', lookupId));
  if (existingLookup.exists()) {
    throw new Error('Dieser Benutzername ist in diesem Bereich bereits vergeben.');
  }

  const [alreadyBootstrapped, martinClaimed, bastiClaimed] = await Promise.all([
    isSystemBootstrapped(),
    isMartinBehrensAdminClaimed(),
    isBastiKohseAdminClaimed(),
  ]);
  const canGrantAdmin =
    !alreadyBootstrapped || (isMartin && !martinClaimed) || (isBasti && !bastiClaimed);

  if (!canGrantAdmin && effectiveTenantId === DEFAULT_TENANT_ID && effectiveBrigadeId === 'amt') {
    throw new Error(
      'Bitte wählen Sie Ihre zuständige Ortsfeuerwehr aus.'
    );
  }

  let uid = '';
  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
    uid = cred.user.uid;
  } catch (error) {
    throw new Error(mapAuthErrorToGerman(error));
  }

  const ts = serverTimestamp();
  const role: UserProfile['role'] = canGrantAdmin ? 'amtswehrfuehrer' : 'einsatzkraft';
  const cleanDepartment = clampString(params.departmentName || '', 100);

  try {
    const batch = writeBatch(db);
    if (!alreadyBootstrapped) {
      batch.set(doc(db, 'system', 'bootstrap'), {
        initialized: true,
        adminUid: uid,
        createdAt: ts,
      });
    }
    if (isMartin && !martinClaimed) {
      batch.set(doc(db, 'system', 'martinBehrensAdmin'), {
        initialized: true,
        adminUid: uid,
        createdAt: ts,
      });
    }
    if (isBasti && !bastiClaimed) {
      batch.set(doc(db, 'system', 'bastiKohseAdmin'), {
        initialized: true,
        adminUid: uid,
        createdAt: ts,
      });
    }

    const userPayload: Record<string, unknown> = {
      uid,
      username: cleanUsername,
      displayName: clampString(params.displayName, 100) || cleanUsername,
      rank: clampString(params.rank, 60) || 'Feuerwehrmann / -frau',
      brigadeId: effectiveBrigadeId,
      tenantId: effectiveTenantId,
      role,
      status: 'active',
      createdAt: ts,
      updatedAt: ts,
    };
    if (cleanDepartment) {
      userPayload.departmentName = cleanDepartment;
    }

    batch.set(doc(db, 'users', uid), userPayload);

    batch.set(doc(db, 'users', uid, 'private', 'contact'), {
      uid,
      email: clampString(cleanEmail, 160),
      phone: clampString(params.phone, 40),
      updatedAt: ts,
    });

    batch.set(doc(db, 'usernames', lookupId), {
      uid,
      username: cleanUsername,
      brigadeId: effectiveBrigadeId,
      email: clampString(cleanEmail, 160),
      createdAt: ts,
    });

    await batch.commit();
    const fresh = await getDoc(doc(db, 'users', uid));
    return fresh.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }
}

export async function requestPasswordReset(params: {
  email?: string;
  brigadeId?: BrigadeId;
  tenantId?: string;
  username?: string;
}): Promise<string> {
  let targetEmail = (params.email || '').trim().toLowerCase();

  if (!targetEmail && params.username) {
    const resolved = await resolveLoginEmail(
      params.brigadeId || 'amt',
      params.username,
      params.tenantId || DEFAULT_TENANT_ID
    );
    if (!resolved) {
      throw new Error(
        'Für diese Kombination aus Amt/Feuerwehr und Benutzername wurde keine hinterlegte E-Mail-Adresse gefunden.'
      );
    }
    targetEmail = resolved;
  }

  if (!targetEmail || !targetEmail.includes('@')) {
    throw new Error('Bitte geben Sie Ihre hinterlegte E-Mail-Adresse oder Ihren Benutzernamen ein.');
  }

  try {
    await sendPasswordResetEmail(auth, targetEmail);
    return targetEmail;
  } catch (error) {
    throw new Error(mapAuthErrorToGerman(error));
  }
}

/**
 * Fetches documents from a tenant-isolated collection obeying Firestore Pillar 8 security rules
 * with zero composite indexes required:
 * - Strictly filters to `activeTenantId` (own tenant) plus, when `supportsSharing` is true,
 *   documents explicitly shared with `activeTenantId` via `sharedTenantIds` (Amtshilfe).
 * - Applies Autark (single brigade) / Amtsverbund scope filtering client-side on own-tenant docs.
 */
async function fetchScopedCollection<
  T extends {
    id: string;
    brigadeId?: BrigadeId;
    scope?: WorkScope;
    tenantId?: string;
    sharedTenantIds?: string[];
  },
>(
  collectionName: string,
  profile: UserProfile,
  workMode: WorkScope,
  selectedBrigadeId: BrigadeId,
  activeTenantId: string = DEFAULT_TENANT_ID,
  supportsSharing = false,
  maxItems = 80
): Promise<T[]> {
  const isAdmin = profile.role === 'amtswehrfuehrer';
  const targetTenantId = isAdmin
    ? normalizeTenantId(activeTenantId)
    : normalizeTenantId(profile.tenantId);
  const colRef = collection(db, collectionName);

  const applyLocalModeFilter = (items: T[]): T[] => {
    const targetBrigade = isAdmin ? selectedBrigadeId : profile.brigadeId;
    return items.filter((item) => {
      const itemTenant = normalizeTenantId(item.tenantId);
      const isSharedForeign =
        supportsSharing &&
        itemTenant !== targetTenantId &&
        Array.isArray(item.sharedTenantIds) &&
        item.sharedTenantIds.includes(targetTenantId);

      if (isSharedForeign) {
        // Always display incidents & tactical items shared for Amtshilfe
        return true;
      }
      if (itemTenant !== targetTenantId) {
        return false;
      }

      if (workMode === 'brigade' && targetTenantId === DEFAULT_TENANT_ID) {
        return item.brigadeId === targetBrigade;
      }
      if (isAdmin) {
        return true;
      }
      return item.scope === 'amt' || item.brigadeId === profile.brigadeId;
    });
  };

  try {
    if (isAdmin) {
      const q = query(colRef, limit(Math.max(maxItems, 200)));
      const snap = await getDocs(q);
      const all = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
      return applyLocalModeFilter(all);
    }

    const qTenant = query(colRef, where('tenantId', '==', targetTenantId), limit(maxItems));
    if (!supportsSharing) {
      const snap = await getDocs(qTenant);
      const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
      return applyLocalModeFilter(docs);
    }

    const qShared = query(
      colRef,
      where('sharedTenantIds', 'array-contains', targetTenantId),
      limit(maxItems)
    );
    const [snapTenant, snapShared] = await Promise.all([getDocs(qTenant), getDocs(qShared)]);
    const merged: Record<string, T> = {};
    for (const d of snapTenant.docs) {
      merged[d.id] = { id: d.id, ...(d.data() as Omit<T, 'id'>) } as T;
    }
    for (const d of snapShared.docs) {
      merged[d.id] = { id: d.id, ...(d.data() as Omit<T, 'id'>) } as T;
    }
    return applyLocalModeFilter(Object.values(merged));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

/**
 * One-time idempotent Admin backfill: stamps `tenantId: 'amt-warnow-west'`
 * (and `sharedTenantIds: []` on sharing-capable collections) onto any legacy
 * documents created prior to multi-tenant isolation.
 */
export async function ensureLegacyTenantMetadata(profile: UserProfile): Promise<void> {
  if (profile.role !== 'amtswehrfuehrer') return;

  const sharedCollections = [
    'incidents',
    'tacticalMarkers',
    'mapDrawings',
    'commandPlans',
    'commandOrders',
    'commandStructures',
  ];
  const strictCollections = ['contacts', 'announcements', 'users'];

  try {
    const ts = serverTimestamp();
    const batch = writeBatch(db);
    let pendingOps = 0;

    for (const colName of sharedCollections) {
      const snap = await getDocs(query(collection(db, colName), limit(150)));
      for (const d of snap.docs) {
        const data = d.data();
        const updates: Record<string, unknown> = {};
        if (!data.tenantId) updates.tenantId = DEFAULT_TENANT_ID;
        if (!Array.isArray(data.sharedTenantIds)) updates.sharedTenantIds = [];
        if (Object.keys(updates).length > 0) {
          batch.update(d.ref, { ...updates, updatedAt: ts });
          pendingOps += 1;
        }
      }
    }

    for (const colName of strictCollections) {
      const snap = await getDocs(query(collection(db, colName), limit(150)));
      for (const d of snap.docs) {
        const data = d.data();
        if (!data.tenantId) {
          batch.update(d.ref, { tenantId: DEFAULT_TENANT_ID, updatedAt: ts });
          pendingOps += 1;
        }
      }
    }

    if (pendingOps > 0 && pendingOps <= 450) {
      await batch.commit();
    }
  } catch {
    // Non-blocking background migration
  }
}

// =============================================================================
// Users & Private Contact
// =============================================================================
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getPrivateContact(uid: string): Promise<UserPrivateContact | null> {
  const path = `users/${uid}/private/contact`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'contact'));
    if (!snap.exists()) return null;
    return snap.data() as UserPrivateContact;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePrivateContact(
  uid: string,
  email: string,
  phone: string
): Promise<void> {
  const path = `users/${uid}/private/contact`;
  try {
    await setDoc(doc(db, 'users', uid, 'private', 'contact'), {
      uid,
      email: clampString(email, 160),
      phone: clampString(phone, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUsers(
  profile: UserProfile,
  activeTenantId: string = DEFAULT_TENANT_ID
): Promise<UserProfile[]> {
  const path = 'users';
  const isAdmin = profile.role === 'amtswehrfuehrer';
  const targetTenantId = isAdmin
    ? normalizeTenantId(activeTenantId)
    : normalizeTenantId(profile.tenantId);

  try {
    const colRef = collection(db, 'users');
    if (isAdmin) {
      const q = query(colRef, limit(500));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as UserProfile);
    }

    const q = query(colRef, where('tenantId', '==', targetTenantId), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeUsers(
  profile: UserProfile,
  onData: (users: UserProfile[]) => void,
  onError?: (error: Error) => void
): () => void {
  const path = 'users';
  const isAdmin = profile.role === 'amtswehrfuehrer';
  const colRef = collection(db, path);
  const q = isAdmin
    ? query(colRef, limit(500))
    : query(colRef, where('tenantId', '==', normalizeTenantId(profile.tenantId)), limit(250));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as UserProfile);
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function updateUserProfileRecord(
  uid: string,
  updates: Partial<
    Pick<UserProfile, 'displayName' | 'rank' | 'brigadeId' | 'tenantId' | 'departmentName' | 'role' | 'status'>
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) clean.displayName = clampString(updates.displayName, 100);
    if (updates.rank !== undefined) clean.rank = clampString(updates.rank, 60);
    if (updates.brigadeId !== undefined) clean.brigadeId = updates.brigadeId;
    if (updates.tenantId !== undefined) clean.tenantId = normalizeTenantId(updates.tenantId);
    if (updates.departmentName !== undefined) clean.departmentName = clampString(updates.departmentName, 100);
    if (updates.role !== undefined) clean.role = updates.role;
    if (updates.status !== undefined) clean.status = updates.status;
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =============================================================================
// Vehicles
// =============================================================================
export async function listVehicles(
  profile: UserProfile,
  _workMode: WorkScope,
  _selectedBrigadeId: BrigadeId
): Promise<Vehicle[]> {
  const path = 'vehicles';
  const colRef = collection(db, path);
  const isAdmin = profile.role === 'amtswehrfuehrer';
  try {
    if (isAdmin) {
      const q = query(colRef, limit(500));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }) as Vehicle);
    }

    const qAmt = query(colRef, where('scope', '==', 'amt'), limit(500));
    const qOwn = query(colRef, where('brigadeId', '==', profile.brigadeId), limit(500));
    const [snapAmt, snapOwn] = await Promise.all([getDocs(qAmt), getDocs(qOwn)]);
    const merged: Record<string, Vehicle> = {};
    for (const d of snapAmt.docs) {
      merged[d.id] = { id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) } as Vehicle;
    }
    for (const d of snapOwn.docs) {
      merged[d.id] = { id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) } as Vehicle;
    }
    return Object.values(merged);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function buildSanitizedVehiclePayload(
  data: Omit<Vehicle, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isCatalog'>
) {
  const payload: Record<string, unknown> = {
    callSign: clampString(data.callSign, 80),
    vehicleType: clampString(data.vehicleType, 60) || 'Einsatzfahrzeug',
    licensePlate: clampString(data.licensePlate, 30),
    brigadeId: data.brigadeId,
    scope: data.scope,
    fmsStatus: data.fmsStatus || '2',
    crewSize: clampString(data.crewSize, 20),
    waterLiters: Math.min(30000, Math.max(0, Number(data.waterLiters) || 0)),
    foamLiters: Math.min(5000, Math.max(0, Number(data.foamLiters) || 0)),
    equipment: clampString(data.equipment, 400),
    notes: clampString(data.notes, 500),
  };

  if (data.tenantId !== undefined) payload.tenantId = clampString(data.tenantId, 64);
  if (data.amtName !== undefined) payload.amtName = clampString(data.amtName, 120);
  if (data.municipality !== undefined) payload.municipality = clampString(data.municipality, 100);
  if (data.fireDepartment !== undefined) payload.fireDepartment = clampString(data.fireDepartment, 120);
  if (data.buildYear !== undefined) payload.buildYear = clampString(data.buildYear, 10);
  if (data.paCount !== undefined) payload.paCount = Math.min(30, Math.max(0, Number(data.paCount) || 0));
  if (data.imageUrl !== undefined) payload.imageUrl = sanitizeVehicleImageUrl(data.imageUrl);
  if (data.deleted !== undefined) payload.deleted = Boolean(data.deleted);

  return payload;
}

export async function createVehicle(
  uid: string,
  data: Omit<Vehicle, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isCatalog'>
): Promise<string> {
  const path = 'vehicles';
  try {
    const ref = await addDoc(collection(db, path), {
      ...buildSanitizedVehiclePayload(data),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVehicle(
  id: string,
  updates: Partial<Omit<Vehicle, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isCatalog'>>
): Promise<void> {
  const path = `vehicles/${id}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.callSign !== undefined) clean.callSign = clampString(updates.callSign, 80);
    if (updates.vehicleType !== undefined) clean.vehicleType = clampString(updates.vehicleType, 60);
    if (updates.licensePlate !== undefined) clean.licensePlate = clampString(updates.licensePlate, 30);
    if (updates.brigadeId !== undefined) clean.brigadeId = updates.brigadeId;
    if (updates.scope !== undefined) clean.scope = updates.scope;
    if (updates.fmsStatus !== undefined) clean.fmsStatus = updates.fmsStatus;
    if (updates.crewSize !== undefined) clean.crewSize = clampString(updates.crewSize, 20);
    if (updates.waterLiters !== undefined)
      clean.waterLiters = Math.min(30000, Math.max(0, Number(updates.waterLiters) || 0));
    if (updates.foamLiters !== undefined)
      clean.foamLiters = Math.min(5000, Math.max(0, Number(updates.foamLiters) || 0));
    if (updates.equipment !== undefined) clean.equipment = clampString(updates.equipment, 400);
    if (updates.notes !== undefined) clean.notes = clampString(updates.notes, 500);
    if (updates.tenantId !== undefined) clean.tenantId = clampString(updates.tenantId, 64);
    if (updates.amtName !== undefined) clean.amtName = clampString(updates.amtName, 120);
    if (updates.municipality !== undefined) clean.municipality = clampString(updates.municipality, 100);
    if (updates.fireDepartment !== undefined) clean.fireDepartment = clampString(updates.fireDepartment, 120);
    if (updates.buildYear !== undefined) clean.buildYear = clampString(updates.buildYear, 10);
    if (updates.paCount !== undefined)
      clean.paCount = Math.min(30, Math.max(0, Number(updates.paCount) || 0));
    if (updates.imageUrl !== undefined)
      clean.imageUrl = sanitizeVehicleImageUrl(updates.imageUrl);
    if (updates.deleted !== undefined) clean.deleted = Boolean(updates.deleted);
    await updateDoc(doc(db, 'vehicles', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Persists edits to either an existing Firestore vehicle OR a catalog vehicle
 * (creating its Firestore override document with the same ID if not yet present).
 */
export async function upsertVehicle(
  uid: string,
  vehicleId: string,
  data: Omit<Vehicle, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isCatalog'>
): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    const docRef = doc(db, 'vehicles', vehicleId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateVehicle(vehicleId, data);
    } else {
      await setDoc(docRef, {
        ...buildSanitizedVehiclePayload(data),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteVehicle(id: string): Promise<void> {
  const path = `vehicles/${id}`;
  try {
    await deleteDoc(doc(db, 'vehicles', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteOrHideVehicle(uid: string, vehicle: Vehicle): Promise<void> {
  if (vehicle.isCatalog) {
    await upsertVehicle(uid, vehicle.id, {
      callSign: vehicle.callSign,
      vehicleType: vehicle.vehicleType,
      licensePlate: vehicle.licensePlate || '',
      brigadeId: vehicle.brigadeId,
      scope: vehicle.scope,
      fmsStatus: '2',
      crewSize: vehicle.crewSize || '',
      waterLiters: vehicle.waterLiters || 0,
      foamLiters: vehicle.foamLiters || 0,
      equipment: vehicle.equipment || '',
      notes: vehicle.notes || '',
      tenantId: vehicle.tenantId,
      amtName: vehicle.amtName,
      municipality: vehicle.municipality,
      fireDepartment: vehicle.fireDepartment,
      buildYear: vehicle.buildYear,
      paCount: vehicle.paCount,
      imageUrl: '',
      deleted: true,
    });
  } else {
    await deleteVehicle(vehicle.id);
  }
}

// =============================================================================
// Incident Reports (Einsatzberichte) + Mutual-Aid (Amtshilfe) Sharing
// =============================================================================
export async function listIncidents(
  profile: UserProfile,
  workMode: WorkScope,
  selectedBrigadeId: BrigadeId,
  activeTenantId: string = DEFAULT_TENANT_ID
): Promise<IncidentReport[]> {
  return fetchScopedCollection<IncidentReport>(
    'incidents',
    profile,
    workMode,
    selectedBrigadeId,
    activeTenantId,
    true,
    80
  );
}

export async function createIncident(
  uid: string,
  data: Omit<IncidentReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'incidents';
  const ownerTenantId = normalizeTenantId(data.tenantId);
  const sharedTenantIds = normalizeSharedTenantIds(data.sharedTenantIds, ownerTenantId);
  try {
    const ref = await addDoc(collection(db, path), {
      incidentNumber: clampString(data.incidentNumber, 40),
      keyword: clampString(data.keyword, 80),
      title: clampString(data.title, 160),
      location: clampString(data.location, 200),
      municipality: clampString(data.municipality, 80),
      corridorTag: clampString(data.corridorTag, 60),
      brigadeId: data.brigadeId,
      scope: data.scope,
      tenantId: ownerTenantId,
      sharedTenantIds,
      status: data.status,
      alarmTime: clampString(data.alarmTime, 40),
      endTime: clampString(data.endTime, 40),
      commander: clampString(data.commander, 100),
      personnelCount: Math.min(500, Math.max(0, Number(data.personnelCount) || 0)),
      involvedVehicles: (data.involvedVehicles || []).slice(0, 30).map((v) => clampString(v, 80)),
      involvedBrigades: (data.involvedBrigades || []).slice(0, 10).map((b) => clampString(b, 40)),
      summary: clampString(data.summary, 3000),
      lat: clampCoord(data.lat, 47.0, 55.5, 54.055),
      lng: clampCoord(data.lng, 5.5, 15.5, 12.062),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateIncident(
  id: string,
  updates: Partial<Omit<IncidentReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `incidents/${id}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.incidentNumber !== undefined) clean.incidentNumber = clampString(updates.incidentNumber, 40);
    if (updates.keyword !== undefined) clean.keyword = clampString(updates.keyword, 80);
    if (updates.title !== undefined) clean.title = clampString(updates.title, 160);
    if (updates.location !== undefined) clean.location = clampString(updates.location, 200);
    if (updates.municipality !== undefined) clean.municipality = clampString(updates.municipality, 80);
    if (updates.corridorTag !== undefined) clean.corridorTag = clampString(updates.corridorTag, 60);
    if (updates.brigadeId !== undefined) clean.brigadeId = updates.brigadeId;
    if (updates.scope !== undefined) clean.scope = updates.scope;
    if (updates.tenantId !== undefined) clean.tenantId = normalizeTenantId(updates.tenantId);
    if (updates.sharedTenantIds !== undefined) {
      clean.sharedTenantIds = normalizeSharedTenantIds(updates.sharedTenantIds, updates.tenantId);
    }
    if (updates.status !== undefined) clean.status = updates.status;
    if (updates.alarmTime !== undefined) clean.alarmTime = clampString(updates.alarmTime, 40);
    if (updates.endTime !== undefined) clean.endTime = clampString(updates.endTime, 40);
    if (updates.commander !== undefined) clean.commander = clampString(updates.commander, 100);
    if (updates.personnelCount !== undefined)
      clean.personnelCount = Math.min(500, Math.max(0, Number(updates.personnelCount) || 0));
    if (updates.involvedVehicles !== undefined)
      clean.involvedVehicles = updates.involvedVehicles.slice(0, 30).map((v) => clampString(v, 80));
    if (updates.involvedBrigades !== undefined)
      clean.involvedBrigades = updates.involvedBrigades.slice(0, 10).map((b) => clampString(b, 40));
    if (updates.summary !== undefined) clean.summary = clampString(updates.summary, 3000);
    if (updates.lat !== undefined) clean.lat = clampCoord(updates.lat, 47.0, 55.5, 54.055);
    if (updates.lng !== undefined) clean.lng = clampCoord(updates.lng, 5.5, 15.5, 12.062);
    await updateDoc(doc(db, 'incidents', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Updates `sharedTenantIds` on an incident AND cascades the exact same sharing list to all
 * linked markers, drawings, and FwDV 100 records belonging to the incident's owning Amt so
 * assisting Ämter immediately see the complete Lagekarte & Führungsvorgang (zero composite indexes).
 */
export async function syncIncidentSharedTenants(
  incidentId: string,
  ownerTenantId: string,
  sharedTenantIds: string[]
): Promise<void> {
  const cleanOwner = normalizeTenantId(ownerTenantId);
  const cleanShared = normalizeSharedTenantIds(sharedTenantIds, cleanOwner);
  const ts = serverTimestamp();

  try {
    await updateDoc(doc(db, 'incidents', incidentId), {
      sharedTenantIds: cleanShared,
      updatedAt: ts,
    });

    const linkedCollections = [
      'tacticalMarkers',
      'mapDrawings',
      'commandPlans',
      'commandOrders',
      'commandStructures',
    ];
    const batch = writeBatch(db);
    let ops = 0;

    for (const colName of linkedCollections) {
      try {
        const snap = await getDocs(
          query(collection(db, colName), where('tenantId', '==', cleanOwner), limit(150))
        );
        for (const d of snap.docs) {
          if (d.data().incidentId === incidentId) {
            batch.update(d.ref, { sharedTenantIds: cleanShared, updatedAt: ts });
            ops += 1;
          }
        }
      } catch {
        // Non-blocking if a linked collection has no matching items or restricted access
      }
    }

    if (ops > 0 && ops <= 450) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `incidents/${incidentId}`);
  }
}

export async function deleteIncident(id: string): Promise<void> {
  const path = `incidents/${id}`;
  try {
    await deleteDoc(doc(db, 'incidents', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// Tactical Markers (Taktische Zeichen)
// =============================================================================
export async function listTacticalMarkers(
  profile: UserProfile,
  workMode: WorkScope,
  selectedBrigadeId: BrigadeId,
  activeTenantId: string = DEFAULT_TENANT_ID
): Promise<TacticalMarker[]> {
  return fetchScopedCollection<TacticalMarker>(
    'tacticalMarkers',
    profile,
    workMode,
    selectedBrigadeId,
    activeTenantId,
    true,
    120
  );
}

export async function createTacticalMarker(
  uid: string,
  data: Omit<TacticalMarker, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'tacticalMarkers';
  const ownerTenantId = normalizeTenantId(data.tenantId);
  const sharedTenantIds = normalizeSharedTenantIds(data.sharedTenantIds, ownerTenantId);
  try {
    const ref = await addDoc(collection(db, path), {
      symbolType: clampString(data.symbolType, 50),
      category: data.category,
      label: clampString(data.label, 100) || 'Taktisches Zeichen',
      callSign: clampString(data.callSign, 80),
      notes: clampString(data.notes, 500),
      lat: clampCoord(data.lat, 47.0, 55.5, 54.055),
      lng: clampCoord(data.lng, 5.5, 15.5, 12.062),
      rotation: Math.min(360, Math.max(0, Number(data.rotation) || 0)),
      brigadeId: data.brigadeId,
      scope: data.scope,
      tenantId: ownerTenantId,
      sharedTenantIds,
      incidentId: clampString(data.incidentId, 128),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTacticalMarker(
  id: string,
  updates: Partial<Omit<TacticalMarker, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `tacticalMarkers/${id}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.symbolType !== undefined) clean.symbolType = clampString(updates.symbolType, 50);
    if (updates.category !== undefined) clean.category = updates.category;
    if (updates.label !== undefined) clean.label = clampString(updates.label, 100);
    if (updates.callSign !== undefined) clean.callSign = clampString(updates.callSign, 80);
    if (updates.notes !== undefined) clean.notes = clampString(updates.notes, 500);
    if (updates.lat !== undefined) clean.lat = clampCoord(updates.lat, 47.0, 55.5, 54.055);
    if (updates.lng !== undefined) clean.lng = clampCoord(updates.lng, 5.5, 15.5, 12.062);
    if (updates.rotation !== undefined)
      clean.rotation = Math.min(360, Math.max(0, Number(updates.rotation) || 0));
    if (updates.scope !== undefined) clean.scope = updates.scope;
    if (updates.sharedTenantIds !== undefined) {
      clean.sharedTenantIds = normalizeSharedTenantIds(updates.sharedTenantIds, updates.tenantId);
    }
    if (updates.incidentId !== undefined) clean.incidentId = clampString(updates.incidentId, 128);
    await updateDoc(doc(db, 'tacticalMarkers', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTacticalMarker(id: string): Promise<void> {
  const path = `tacticalMarkers/${id}`;
  try {
    await deleteDoc(doc(db, 'tacticalMarkers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// Map Drawings (Zeichenstift auf Lagekarte)
// =============================================================================
export async function listMapDrawings(
  profile: UserProfile,
  workMode: WorkScope,
  selectedBrigadeId: BrigadeId,
  activeTenantId: string = DEFAULT_TENANT_ID
): Promise<MapDrawing[]> {
  return fetchScopedCollection<MapDrawing>(
    'mapDrawings',
    profile,
    workMode,
    selectedBrigadeId,
    activeTenantId,
    true,
    120
  );
}

export async function createMapDrawing(
  uid: string,
  data: Omit<MapDrawing, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'mapDrawings';
  const ownerTenantId = normalizeTenantId(data.tenantId);
  const sharedTenantIds = normalizeSharedTenantIds(data.sharedTenantIds, ownerTenantId);
  const clampedPoints = data.points.slice(0, 150).map((p) => ({
    lat: Number(clampCoord(p.lat, 47.0, 55.5, 54.055).toFixed(6)),
    lng: Number(clampCoord(p.lng, 5.5, 15.5, 12.062).toFixed(6)),
  }));
  if (clampedPoints.length < 2) {
    throw new Error('Zeichnung benötigt mindestens zwei Punkte.');
  }
  try {
    const ref = await addDoc(collection(db, path), {
      points: clampedPoints,
      color: data.color,
      strokeWeight: Math.min(12, Math.max(2, Number(data.strokeWeight) || 4)),
      label: clampString(data.label, 100),
      brigadeId: data.brigadeId,
      scope: data.scope,
      tenantId: ownerTenantId,
      sharedTenantIds,
      incidentId: clampString(data.incidentId, 128),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMapDrawing(id: string): Promise<void> {
  const path = `mapDrawings/${id}`;
  try {
    await deleteDoc(doc(db, 'mapDrawings', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// Municipal Contacts (Ansprechpartner)
// =============================================================================
export async function listContacts(
  profile: UserProfile,
  workMode: WorkScope,
  selectedBrigadeId: BrigadeId,
  activeTenantId: string = DEFAULT_TENANT_ID
): Promise<MunicipalContact[]> {
  return fetchScopedCollection<MunicipalContact>(
    'contacts',
    profile,
    workMode,
    selectedBrigadeId,
    activeTenantId,
    false,
    100
  );
}

export async function createContact(
  uid: string,
  data: Omit<MunicipalContact, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'contacts';
  try {
    const ref = await addDoc(collection(db, path), {
      name: clampString(data.name, 100),
      roleTitle: clampString(data.roleTitle, 100),
      category: data.category,
      municipality: clampString(data.municipality, 80),
      brigadeId: data.brigadeId,
      scope: data.scope,
      tenantId: normalizeTenantId(data.tenantId),
      phone: clampString(data.phone, 50),
      emergencyPhone: clampString(data.emergencyPhone, 50),
      email: clampString(data.email, 160),
      availability: clampString(data.availability, 120),
      notes: clampString(data.notes, 500),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContact(
  id: string,
  updates: Partial<Omit<MunicipalContact, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `contacts/${id}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) clean.name = clampString(updates.name, 100);
    if (updates.roleTitle !== undefined) clean.roleTitle = clampString(updates.roleTitle, 100);
    if (updates.category !== undefined) clean.category = updates.category;
    if (updates.municipality !== undefined) clean.municipality = clampString(updates.municipality, 80);
    if (updates.brigadeId !== undefined) clean.brigadeId = updates.brigadeId;
    if (updates.scope !== undefined) clean.scope = updates.scope;
    if (updates.phone !== undefined) clean.phone = clampString(updates.phone, 50);
    if (updates.emergencyPhone !== undefined) clean.emergencyPhone = clampString(updates.emergencyPhone, 50);
    if (updates.email !== undefined) clean.email = clampString(updates.email, 160);
    if (updates.availability !== undefined) clean.availability = clampString(updates.availability, 120);
    if (updates.notes !== undefined) clean.notes = clampString(updates.notes, 500);
    await updateDoc(doc(db, 'contacts', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContact(id: string): Promise<void> {
  const path = `contacts/${id}`;
  try {
    await deleteDoc(doc(db, 'contacts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// Announcements (Aktuelles)
// =============================================================================
export async function listAnnouncements(
  profile: UserProfile,
  workMode: WorkScope,
  selectedBrigadeId: BrigadeId,
  activeTenantId: string = DEFAULT_TENANT_ID
): Promise<Announcement[]> {
  return fetchScopedCollection<Announcement>(
    'announcements',
    profile,
    workMode,
    selectedBrigadeId,
    activeTenantId,
    false,
    50
  );
}

export async function createAnnouncement(
  uid: string,
  data: Omit<Announcement, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'announcements';
  try {
    const ref = await addDoc(collection(db, path), {
      title: clampString(data.title, 160),
      body: clampString(data.body, 2000),
      category: data.category,
      priority: data.priority,
      brigadeId: data.brigadeId,
      scope: data.scope,
      tenantId: normalizeTenantId(data.tenantId),
      authorName: clampString(data.authorName, 100),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// One-Time Explicit Admin Baseline Seeding (Amt Warnow-West Demo Data)
// =============================================================================
export async function isBaselineSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system', 'seedStatus'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch {
    return false;
  }
}

export async function seedAmtWarnowWestBaseline(uid: string, authorName: string): Promise<void> {
  const already = await isBaselineSeeded();
  if (already) return;

  try {
    const batch = writeBatch(db);
    const ts = serverTimestamp();

    // 7 Representative Vehicles across Amt Warnow-West brigades
    const vehiclesData = [
      {
        id: 'veh_kritzmow_hlf20',
        callSign: 'Florian Rostock 11/46-01',
        vehicleType: 'HLF 20',
        licensePlate: 'LRO-FW 1146',
        brigadeId: 'kritzmow',
        scope: 'amt',
        fmsStatus: '2',
        crewSize: '1/8',
        waterLiters: 2000,
        foamLiters: 200,
        equipment: 'Hydr. Rettungssatz (A20/B103), WBK, 4x PA, Verkehrssicherungssatz',
        notes: 'Erstangriff B103 & A20 AS Rostock-West',
      },
      {
        id: 'veh_kritzmow_elw1',
        callSign: 'Florian Rostock 11/11-01',
        vehicleType: 'ELW 1',
        licensePlate: 'LRO-FW 1111',
        brigadeId: 'kritzmow',
        scope: 'amt',
        fmsStatus: '2',
        crewSize: '1/3',
        waterLiters: 0,
        foamLiters: 0,
        equipment: 'Digitalfunk-Führungsstelle, Lagekarten-Ausstattung, Amtsführung',
        notes: 'Führungsfahrzeug für amtsweite Lagen im Amt Warnow-West',
      },
      {
        id: 'veh_elmenhorst_lf20',
        callSign: 'Florian Rostock 12/44-01',
        vehicleType: 'LF 20',
        licensePlate: 'LRO-FW 1244',
        brigadeId: 'elmenhorst',
        scope: 'amt',
        fmsStatus: '2',
        crewSize: '1/8',
        waterLiters: 2400,
        foamLiters: 120,
        equipment: '4x PA, Kettensägen-Satz Küstenwald, Tauchpumpe, Schnellangriff',
        notes: 'Schwerpunkt B103 Nord & Küstenbereich Lichtenhagen/Elmenhorst',
      },
      {
        id: 'veh_lambrechtshagen_tlf4000',
        callSign: 'Florian Rostock 13/24-01',
        vehicleType: 'TLF 4000',
        licensePlate: 'LRO-FW 1324',
        brigadeId: 'lambrechtshagen',
        scope: 'amt',
        fmsStatus: '2',
        crewSize: '1/2',
        waterLiters: 4500,
        foamLiters: 500,
        equipment: 'Dachwerfer, Schaumzumischanlage, Wasserversorgung A20 & Ostsee-Park',
        notes: 'Wasserreserve für BAB A20 Pendelverkehr und Gewerbegebiet Sievershagen',
      },
      {
        id: 'veh_papendorf_hlf10',
        callSign: 'Florian Rostock 14/43-01',
        vehicleType: 'HLF 10',
        licensePlate: 'LRO-FW 1443',
        brigadeId: 'papendorf',
        scope: 'amt',
        fmsStatus: '3',
        crewSize: '1/8',
        waterLiters: 1600,
        foamLiters: 120,
        equipment: 'Rettungssatz, Eis-/Wasserrettungsausrüstung Warnow, Lichtmast',
        notes: 'Schwerpunkt BAB A20 AS Rostock-Süd & Warnow-Abschnitt',
      },
      {
        id: 'veh_poelchow_tsfw',
        callSign: 'Florian Rostock 15/48-01',
        vehicleType: 'TSF-W',
        licensePlate: 'LRO-FW 1548',
        brigadeId: 'poelchow',
        scope: 'amt',
        fmsStatus: '2',
        crewSize: '1/5',
        waterLiters: 750,
        foamLiters: 40,
        equipment: 'Tragkraftspritze PFPN 10-1000, B-Schlauchmaterial für Warnow-Entnahme',
        notes: 'Wasserförderung lange Wegstrecke aus Warnow',
      },
      {
        id: 'veh_staebelow_lf10',
        callSign: 'Florian Rostock 16/42-01',
        vehicleType: 'LF 10',
        licensePlate: 'LRO-FW 1642',
        brigadeId: 'staebelow',
        scope: 'amt',
        fmsStatus: '2',
        crewSize: '1/8',
        waterLiters: 1200,
        foamLiters: 60,
        equipment: 'Waldbrand-Rucksäcke, 4x PA, Stromerzeuger 9 kVA',
        notes: 'Einsatzbereich L10, Bliesekow & Windparks',
      },
      {
        id: 'veh_ziesendorf_tlf3000',
        callSign: 'Florian Rostock 17/23-01',
        vehicleType: 'TLF 3000',
        licensePlate: 'LRO-FW 1723',
        brigadeId: 'ziesendorf',
        scope: 'amt',
        fmsStatus: '2',
        crewSize: '1/5',
        waterLiters: 3000,
        foamLiters: 200,
        equipment: 'Allrad-Fahrgestell Vegetationsbrand, Wärmebildkamera, Motorsäge',
        notes: 'A20 Südwest & Wald-/Flächenbrände Buchholz/Fahrenholz',
      },
    ];

    for (const v of vehiclesData) {
      const { id, ...rest } = v;
      batch.set(doc(db, 'vehicles', id), {
        ...rest,
        createdBy: uid,
        createdAt: ts,
        updatedAt: ts,
      });
    }

    // 3 Realistic Incidents in Amt Warnow-West
    const incidentsData = [
      {
        id: 'inc_2026_ww_014',
        incidentNumber: '2026-WW-014',
        keyword: 'H2 - VU eingeklemmte Person (A20 / B103)',
        title: 'Verkehrsunfall PKW/Kleintransporter BAB A20 Fahrtrichtung Lübeck',
        location: 'BAB A20 km 116,4 zwischen AS Rostock-Süd und AS Rostock-West',
        municipality: 'Papendorf',
        corridorTag: 'BAB A20',
        brigadeId: 'papendorf',
        scope: 'amt',
        status: 'aktiv',
        alarmTime: '2026-12-10T14:18',
        endTime: '',
        commander: 'OBM M. Schröder (FF Papendorf)',
        personnelCount: 24,
        involvedVehicles: [
          'Florian Rostock 14/43-01',
          'Florian Rostock 11/46-01',
          'Florian Rostock 13/24-01',
        ],
        involvedBrigades: ['papendorf', 'kritzmow', 'lambrechtshagen'],
        summary:
          'Auffahrunfall auf dem rechten Fahrstreifen in Fahrtrichtung Lübeck. Vollsperrung durch Autobahnpolizei eingeleitet, Brandschutz über TLF 4000 sichergestellt, technische Rettung läuft in Abstimmung mit Rettungsdienst Landkreis Rostock.',
        lat: 54.0412,
        lng: 12.1045,
      },
      {
        id: 'inc_2026_ww_013',
        incidentNumber: '2026-WW-013',
        keyword: 'BMA - Brandmeldeanlage',
        title: 'Ausgelöste BMA Ostsee-Park Sievershagen (Nordflügel)',
        location: 'Ostsee-Park-Straße 3, 18069 Lambrechtshagen',
        municipality: 'Lambrechtshagen',
        corridorTag: 'Ostsee-Park / Gewerbe',
        brigadeId: 'lambrechtshagen',
        scope: 'amt',
        status: 'abgeschlossen',
        alarmTime: '2026-12-08T10:42',
        endTime: '2026-12-08T11:25',
        commander: 'HLM T. Neumann (FF Lambrechtshagen)',
        personnelCount: 16,
        involvedVehicles: ['Florian Rostock 13/24-01', 'Florian Rostock 11/46-01'],
        involvedBrigades: ['lambrechtshagen', 'kritzmow'],
        summary:
          'Meldergruppe 14/03 im Lagerbereich ausgelöst. Erkundung unter PA ergab Wasserdampfaustritt bei Reinigungsarbeiten. Kein Schadensfeuer, Anlage zurückgestellt und an Betreiber übergeben.',
        lat: 54.0955,
        lng: 12.0442,
      },
      {
        id: 'inc_2026_ww_012',
        incidentNumber: '2026-WW-012',
        keyword: 'H1 - Hilfeleistung Klein / Baum auf Straße',
        title: 'Umgestürzter Baum blockiert Fahrspur B103 Auffahrt Kritzmow',
        location: 'B103 Anschlussstelle Kritzmow Richtung Lichtenhagen',
        municipality: 'Kritzmow',
        corridorTag: 'B103 Schnellstraße',
        brigadeId: 'kritzmow',
        scope: 'brigade',
        status: 'abgeschlossen',
        alarmTime: '2026-12-05T19:12',
        endTime: '2026-12-05T20:05',
        commander: 'BM K. Albrecht (FF Kritzmow)',
        personnelCount: 9,
        involvedVehicles: ['Florian Rostock 11/46-01'],
        involvedBrigades: ['kritzmow'],
        summary:
          'Nach stürmischen Böen blockierte eine umgestürzte Birke die Auffahrt zur B103. Einsatzstelle ausgeleuchtet, Verkehr abgesichert, Baum mittels Motorkettensäge zerlegt und Fahrbahn gereinigt.',
        lat: 54.0638,
        lng: 12.0672,
      },
    ];

    for (const inc of incidentsData) {
      const { id, ...rest } = inc;
      batch.set(doc(db, 'incidents', id), {
        ...rest,
        tenantId: DEFAULT_TENANT_ID,
        sharedTenantIds: [],
        createdBy: uid,
        createdAt: ts,
        updatedAt: ts,
      });
    }

    // 6 Realistic Tactical Markers for Amt Warnow-West
    const markersData = [
      {
        id: 'tm_a20_thl',
        symbolType: 'THL',
        category: 'gefahren',
        label: 'VU A20 km 116,4',
        callSign: 'Schadensstelle',
        notes: 'Rechter Fahrstreifen Richtung Lübeck, 2 Fahrzeuge beteiligt',
        lat: 54.0412,
        lng: 12.1045,
        rotation: 0,
        brigadeId: 'papendorf',
        scope: 'amt',
        incidentId: 'inc_2026_ww_014',
      },
      {
        id: 'tm_a20_el',
        symbolType: 'EL',
        category: 'fuehrung',
        label: 'Einsatzleitung A20',
        callSign: 'Florian Rostock 11/11-01',
        notes: 'Führungsstelle am Standstreifen 120m vor Unfallstelle',
        lat: 54.0398,
        lng: 12.1095,
        rotation: 0,
        brigadeId: 'kritzmow',
        scope: 'amt',
        incidentId: 'inc_2026_ww_014',
      },
      {
        id: 'tm_a20_sperrung',
        symbolType: 'SPERRUNG',
        category: 'verkehr',
        label: 'Vollsperrung A20 West',
        callSign: 'Autobahnpolizei',
        notes: 'Ableitung Verkehr an AS Rostock-Süd',
        lat: 54.0315,
        lng: 12.1312,
        rotation: 0,
        brigadeId: 'papendorf',
        scope: 'amt',
        incidentId: 'inc_2026_ww_014',
      },
      {
        id: 'tm_a20_tlf',
        symbolType: 'TLF',
        category: 'einheiten',
        label: 'TLF 4000 Brandschutz',
        callSign: 'Florian Rostock 13/24-01',
        notes: 'Sicherstellung Löschwasser 4.500 L auf BAB A20',
        lat: 54.0422,
        lng: 12.1018,
        rotation: 0,
        brigadeId: 'lambrechtshagen',
        scope: 'amt',
        incidentId: 'inc_2026_ww_014',
      },
      {
        id: 'tm_warnow_ow',
        symbolType: 'OW',
        category: 'wasser',
        label: 'Entnahmestelle Warnow-Brücke',
        callSign: 'Saugstelle OW-01',
        notes: 'Befestigte Zufahrt für LF/TLF, ganzjährig nutzbar',
        lat: 54.0278,
        lng: 12.1398,
        rotation: 0,
        brigadeId: 'papendorf',
        scope: 'amt',
        incidentId: '',
      },
      {
        id: 'tm_b103_br',
        symbolType: 'BR',
        category: 'fuehrung',
        label: 'Bereitstellungsraum B103/Ostsee-Park',
        callSign: 'BR Nord-West',
        notes: 'Großparkplatz Ostsee-Park Nord für überörtliche Kräfte',
        lat: 54.0972,
        lng: 12.0435,
        rotation: 0,
        brigadeId: 'lambrechtshagen',
        scope: 'amt',
        incidentId: '',
      },
    ];

    for (const m of markersData) {
      const { id, ...rest } = m;
      batch.set(doc(db, 'tacticalMarkers', id), {
        ...rest,
        tenantId: DEFAULT_TENANT_ID,
        sharedTenantIds: [],
        createdBy: uid,
        createdAt: ts,
        updatedAt: ts,
      });
    }

    // 6 Realistic Municipal Contacts
    const contactsData = [
      {
        id: 'cnt_amt_ordnungsamt',
        name: 'Fachbereich Ordnung & Brandschutz',
        roleTitle: 'Ordnungsamt / Amtsverwaltung Warnow-West',
        category: 'ordnungsamt',
        municipality: 'Amt Warnow-West (Kritzmow)',
        brigadeId: 'amt',
        scope: 'amt',
        phone: '038207 633-0',
        emergencyPhone: '0171 5550112',
        email: 'ordnungsamt@amt-warnow-west.example.de',
        availability: 'Mo–Fr 08:00–16:00 · Rufbereitschaft 24/7',
        notes: 'Schulweg 1a, Kritzmow — Zuständig für Gefahrenabwehr, Evakuierung und Unterbringung.',
      },
      {
        id: 'cnt_kritzmow_bg',
        name: 'Gemeindevertretung Kritzmow',
        roleTitle: 'Bürgermeister / Bauhof-Bereitschaft',
        category: 'gemeinde',
        municipality: 'Kritzmow',
        brigadeId: 'kritzmow',
        scope: 'amt',
        phone: '038207 633-21',
        emergencyPhone: '0172 5550201',
        email: 'buergermeister@kritzmow.example.de',
        availability: '24/7 bei Schadenslagen in Kritzmow',
        notes: 'Schlüsselgewalt Gemeindehäuser & Turnhalle als Notunterkunft.',
      },
      {
        id: 'cnt_papendorf_bg',
        name: 'Gemeinde Papendorf',
        roleTitle: 'Bürgermeister / Hochwasserschutz Warnow',
        category: 'gemeinde',
        municipality: 'Papendorf',
        brigadeId: 'papendorf',
        scope: 'amt',
        phone: '0381 4401-10',
        emergencyPhone: '0173 5550304',
        email: 'gemeinde@papendorf.example.de',
        availability: 'Täglich erreichbar bei Warnow-Hochwasser & A20-Lagen',
        notes: 'Koordination Sandsacklager und kommunale Zufahrten zur Warnow.',
      },
      {
        id: 'cnt_elmenhorst_bg',
        name: 'Gemeinde Elmenhorst/Lichtenhagen',
        roleTitle: 'Bürgermeister / Bauhof Küstenraum',
        category: 'gemeinde',
        municipality: 'Elmenhorst/Lichtenhagen',
        brigadeId: 'elmenhorst',
        scope: 'amt',
        phone: '0381 7690-15',
        emergencyPhone: '0174 5550408',
        email: 'buergermeister@elmenhorst-lichtenhagen.example.de',
        availability: 'Bereitschaft bei Sturm- und Küstenlagen',
        notes: 'Abstimmung Sperrungen L12 und Zugänge Küstenwald Stoltera.',
      },
      {
        id: 'cnt_a20_meisterei',
        name: 'Autobahnmeisterei Dummerstorf / Kavelstorf',
        roleTitle: 'Betriebsdienst BAB A20 & B103',
        category: 'infrastruktur',
        municipality: 'Landkreis Rostock (BAB A20 / B103)',
        brigadeId: 'amt',
        scope: 'amt',
        phone: '038208 609-0',
        emergencyPhone: '038208 609-99',
        email: 'am-a20@autobahn-nord.example.de',
        availability: '24/7 Leitstelle & Absicherungsfahrzeuge (VSA)',
        notes: 'Anforderung Vorwarnanhänger, Ölspurbeseitigung und Vollsperrungen BAB A20.',
      },
      {
        id: 'cnt_leitstelle_lro',
        name: 'Integrierte Leitstelle Landkreis Rostock',
        roleTitle: 'Rettungs- & Feuerwehrleitstelle (Bad Doberan)',
        category: 'leitstelle',
        municipality: 'Landkreis Rostock',
        brigadeId: 'amt',
        scope: 'amt',
        phone: '038203 19222',
        emergencyPhone: '112',
        email: 'leitstelle@lkros.example.de',
        availability: '24/7 dauerbesetzt',
        notes: 'Nachalarmierung überörtliche Kräfte, Drehleitern, GW-Gefahrgut und Rettungshubschrauber.',
      },
    ];

    for (const c of contactsData) {
      const { id, ...rest } = c;
      batch.set(doc(db, 'contacts', id), {
        ...rest,
        tenantId: DEFAULT_TENANT_ID,
        createdBy: uid,
        createdAt: ts,
        updatedAt: ts,
      });
    }

    // 3 Realistic Announcements
    const announcementsData = [
      {
        id: 'ann_b103_baustelle',
        title: 'Verkehrshinweis B103: Einspurige Verkehrsführung Höhe Kritzmow / Schwaß',
        body: 'Aufgrund von Fahrbahnmarkierungs- und Entwässerungsarbeiten ist die B103 zwischen Anschluss Kritzmow und Abzweig Lambrechtshagen tagsüber einspurig verengt. Bei Anfahrten im Berufsverkehr bitte Rettungsgasse frühzeitig beachten und ggf. Ausweichroute über L10 prüfen.',
        category: 'verkehr',
        priority: 'wichtig',
        brigadeId: 'amt',
        scope: 'amt',
        authorName,
      },
      {
        id: 'ann_a20_uebung',
        title: 'Amtsausbildung Technische Hilfeleistung BAB A20 — Gemeinsame Übung',
        body: 'Nächster gemeinsamer Ausbildungsdienst der Wehren Kritzmow, Papendorf, Lambrechtshagen und Ziesendorf am Samstag um 09:00 Uhr am Gerätehaus Kritzmow. Schwerpunkte: Absicherung Schnellstraße/Autobahn, Wasserversorgung im Pendelverkehr (TLF 4000/3000) und digitale Lagekarte.',
        category: 'ausbildung',
        priority: 'normal',
        brigadeId: 'amt',
        scope: 'amt',
        authorName,
      },
      {
        id: 'ann_hydranten_winter',
        title: 'Hydrantenkontrolle vor Frostperiode in allen 7 Gemeinden',
        body: 'Bitte alle Unterflurhydranten in den Ortsteilen auf Freigängigkeit und Frostsicherheit prüfen und eventuelle Mängel direkt über die Lagekarte (Taktisches Zeichen UH + Notiz) sowie dem zuständigen Gemeinde-Ansprechpartner melden.',
        category: 'amt',
        priority: 'normal',
        brigadeId: 'amt',
        scope: 'amt',
        authorName,
      },
    ];

    for (const a of announcementsData) {
      const { id, ...rest } = a;
      batch.set(doc(db, 'announcements', id), {
        ...rest,
        tenantId: DEFAULT_TENANT_ID,
        createdBy: uid,
        createdAt: ts,
        updatedAt: ts,
      });
    }

    batch.set(doc(db, 'system', 'seedStatus'), {
      seeded: true,
      seededBy: uid,
      seededAt: ts,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'baseline_seed');
  }
}

// =============================================================================
// Managed Tenants (Ämter, Städte & Gemeinden — Admin-gesteuerte Freigaben)
// =============================================================================
export function sanitizeTenantId(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/**
 * Loads publicly released Ämter/Kommunen for the landing and login screen.
 * Only returns tenants with status === 'active' && publicOnLogin === true.
 * Falls back gracefully to Amt Warnow-West if Firestore has no tenant docs yet.
 */
export async function listPublicActiveTenants(): Promise<TenantConfig[]> {
  try {
    const q = query(
      collection(db, 'tenants'),
      where('status', '==', 'active'),
      where('publicOnLogin', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    const remote = snap.docs.map((d) => d.data() as TenantConfig);
    const hasDefault = remote.some((t) => t.id === DEFAULT_TENANT_ID);
    const combined = hasDefault ? remote : [getDefaultTenant(), ...remote];
    return combined.sort((a, b) => {
      if (a.id === DEFAULT_TENANT_ID) return -1;
      if (b.id === DEFAULT_TENANT_ID) return 1;
      return a.name.localeCompare(b.name, 'de');
    });
  } catch {
    return [getDefaultTenant()];
  }
}

/**
 * Admin-only loader: fetches all saved tenant overrides from Firestore and merges
 * them with the complete prepared background catalog so the Admin can inspect and
 * release any Amt/Kommune individually.
 */
export async function listAllTenantsForAdmin(): Promise<TenantConfig[]> {
  try {
    const q = query(collection(db, 'tenants'), limit(100));
    const snap = await getDocs(q);
    const remote = snap.docs.map((d) => d.data() as TenantConfig);
    return mergeTenantsWithOverrides(remote);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tenants');
  }
}

export async function saveTenantConfig(uid: string, tenant: TenantConfig): Promise<TenantConfig> {
  const safeId = sanitizeTenantId(tenant.id || tenant.name);
  if (safeId.length < 2) {
    throw new Error('Ungültige Mandanten-Kennung (mindestens 2 Zeichen erforderlich).');
  }
  const path = `tenants/${safeId}`;
  const cleanMunicipalities = (tenant.municipalities || [])
    .map((m) => clampString(m, 80))
    .filter((m) => m.length > 0)
    .slice(0, 30);
  const cleanRisks = (tenant.keyRisks || [])
    .map((r) => clampString(r, 100))
    .filter((r) => r.length > 0)
    .slice(0, 12);

  const payload = {
    id: safeId,
    name: clampString(tenant.name, 120) || safeId,
    shortName: clampString(tenant.shortName || tenant.name, 60) || safeId,
    type: tenant.type,
    status: tenant.status,
    publicOnLogin: tenant.status === 'active' ? Boolean(tenant.publicOnLogin) : false,
    seat: clampString(tenant.seat, 100) || 'Hauptsitz',
    address: clampString(tenant.address, 200),
    regionLabel: clampString(tenant.regionLabel, 80),
    centerLat: Number(clampCoord(Number(tenant.centerLat), 47.0, 55.5, 54.065).toFixed(5)),
    centerLng: Number(clampCoord(Number(tenant.centerLng), 5.5, 15.5, 12.055).toFixed(5)),
    defaultZoom: Math.min(17, Math.max(8, Math.round(Number(tenant.defaultZoom) || 11))),
    radioPrefix: clampString(tenant.radioPrefix, 60),
    brigadeCount: Math.min(60, Math.max(1, Math.round(Number(tenant.brigadeCount) || cleanMunicipalities.length || 1))),
    municipalities: cleanMunicipalities,
    keyRisks: cleanRisks,
    crestUrl: clampString(tenant.crestUrl, 300),
    contactPerson: clampString(tenant.contactPerson, 120),
    notes: clampString(tenant.notes, 1000),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'tenants', safeId), payload);
    return {
      ...payload,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomTenant(tenantId: string): Promise<void> {
  if (tenantId === DEFAULT_TENANT_ID) {
    throw new Error('Der Referenzmandant Amt Warnow-West kann nicht gelöscht werden.');
  }
  const path = `tenants/${tenantId}`;
  try {
    await deleteDoc(doc(db, 'tenants', tenantId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// FwDV 100 – Command Plans (Führungsvorgang), Orders & Structures (EA/UA/BR/SK)
// =============================================================================
const ALLOWED_GEFAHREN_KEYS = new Set([
  'atemgifte',
  'angstreaktion',
  'ausbreitung',
  'atomar',
  'chemisch',
  'erkrankung',
  'explosion',
  'einsturz',
  'elektrizitaet',
]);

export async function listCommandPlans(
  profile: UserProfile,
  workMode: WorkScope,
  selectedBrigadeId: BrigadeId,
  activeTenantId: string = DEFAULT_TENANT_ID
): Promise<CommandPlan[]> {
  return fetchScopedCollection<CommandPlan>(
    'commandPlans',
    profile,
    workMode,
    selectedBrigadeId,
    activeTenantId,
    true,
    60
  );
}

export async function createCommandPlan(
  uid: string,
  data: Omit<CommandPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'commandPlans';
  const ownerTenantId = normalizeTenantId(data.tenantId);
  const sharedTenantIds = normalizeSharedTenantIds(data.sharedTenantIds, ownerTenantId);
  try {
    const safeGefahren = (data.lageGefahren || [])
      .filter((k) => ALLOWED_GEFAHREN_KEYS.has(k))
      .slice(0, 10);
    const ref = await addDoc(collection(db, path), {
      incidentId: clampString(data.incidentId, 128),
      title: clampString(data.title, 140) || 'Führungsvorgang FwDV 100',
      fuehrungsstufe: data.fuehrungsstufe,
      einsatzleiter: clampString(data.einsatzleiter, 100),
      fuehrungsassistent: clampString(data.fuehrungsassistent, 100),
      s1Personal: clampString(data.s1Personal, 120),
      s2Lage: clampString(data.s2Lage, 120),
      s3Einsatz: clampString(data.s3Einsatz, 120),
      s4Versorgung: clampString(data.s4Versorgung, 120),
      s5Presse: clampString(data.s5Presse, 120),
      s6Iuk: clampString(data.s6Iuk, 120),
      currentPhase: data.currentPhase,
      lageSchaden: clampString(data.lageSchaden, 1500),
      lageGefahren: safeGefahren,
      lageKraefte: clampString(data.lageKraefte, 1000),
      lageUmfeld: clampString(data.lageUmfeld, 1000),
      beurteilungEntwicklung: clampString(data.beurteilungEntwicklung, 1500),
      beurteilungOptionen: clampString(data.beurteilungOptionen, 1500),
      entschlussZiel: clampString(data.entschlussZiel, 1500),
      entschlussMassnahmen: clampString(data.entschlussMassnahmen, 1500),
      brigadeId: data.brigadeId,
      scope: data.scope,
      tenantId: ownerTenantId,
      sharedTenantIds,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCommandPlan(
  id: string,
  updates: Partial<Omit<CommandPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `commandPlans/${id}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) clean.title = clampString(updates.title, 140) || 'Führungsvorgang';
    if (updates.fuehrungsstufe !== undefined) clean.fuehrungsstufe = updates.fuehrungsstufe;
    if (updates.einsatzleiter !== undefined) clean.einsatzleiter = clampString(updates.einsatzleiter, 100);
    if (updates.fuehrungsassistent !== undefined)
      clean.fuehrungsassistent = clampString(updates.fuehrungsassistent, 100);
    if (updates.s1Personal !== undefined) clean.s1Personal = clampString(updates.s1Personal, 120);
    if (updates.s2Lage !== undefined) clean.s2Lage = clampString(updates.s2Lage, 120);
    if (updates.s3Einsatz !== undefined) clean.s3Einsatz = clampString(updates.s3Einsatz, 120);
    if (updates.s4Versorgung !== undefined) clean.s4Versorgung = clampString(updates.s4Versorgung, 120);
    if (updates.s5Presse !== undefined) clean.s5Presse = clampString(updates.s5Presse, 120);
    if (updates.s6Iuk !== undefined) clean.s6Iuk = clampString(updates.s6Iuk, 120);
    if (updates.currentPhase !== undefined) clean.currentPhase = updates.currentPhase;
    if (updates.lageSchaden !== undefined) clean.lageSchaden = clampString(updates.lageSchaden, 1500);
    if (updates.lageGefahren !== undefined) {
      clean.lageGefahren = updates.lageGefahren
        .filter((k) => ALLOWED_GEFAHREN_KEYS.has(k))
        .slice(0, 10);
    }
    if (updates.lageKraefte !== undefined) clean.lageKraefte = clampString(updates.lageKraefte, 1000);
    if (updates.lageUmfeld !== undefined) clean.lageUmfeld = clampString(updates.lageUmfeld, 1000);
    if (updates.beurteilungEntwicklung !== undefined)
      clean.beurteilungEntwicklung = clampString(updates.beurteilungEntwicklung, 1500);
    if (updates.beurteilungOptionen !== undefined)
      clean.beurteilungOptionen = clampString(updates.beurteilungOptionen, 1500);
    if (updates.entschlussZiel !== undefined) clean.entschlussZiel = clampString(updates.entschlussZiel, 1500);
    if (updates.entschlussMassnahmen !== undefined)
      clean.entschlussMassnahmen = clampString(updates.entschlussMassnahmen, 1500);
    if (updates.scope !== undefined) clean.scope = updates.scope;
    if (updates.sharedTenantIds !== undefined) {
      clean.sharedTenantIds = normalizeSharedTenantIds(updates.sharedTenantIds, updates.tenantId);
    }
    await updateDoc(doc(db, 'commandPlans', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listCommandOrders(
  profile: UserProfile,
  workMode: WorkScope,
  selectedBrigadeId: BrigadeId,
  activeTenantId: string = DEFAULT_TENANT_ID
): Promise<CommandOrder[]> {
  return fetchScopedCollection<CommandOrder>(
    'commandOrders',
    profile,
    workMode,
    selectedBrigadeId,
    activeTenantId,
    true,
    120
  );
}

export async function createCommandOrder(
  uid: string,
  data: Omit<CommandOrder, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'commandOrders';
  const ownerTenantId = normalizeTenantId(data.tenantId);
  const sharedTenantIds = normalizeSharedTenantIds(data.sharedTenantIds, ownerTenantId);
  try {
    const ref = await addDoc(collection(db, path), {
      planId: clampString(data.planId, 128),
      incidentId: clampString(data.incidentId, 128),
      einheit: clampString(data.einheit, 120) || 'Einheit',
      auftrag: clampString(data.auftrag, 400) || 'Auftrag',
      mittel: clampString(data.mittel, 200),
      ziel: clampString(data.ziel, 200),
      weg: clampString(data.weg, 200),
      status: data.status,
      feedback: clampString(data.feedback, 400),
      issuedAt: clampString(data.issuedAt, 40) || new Date().toISOString().slice(0, 16),
      issuedBy: clampString(data.issuedBy, 100) || 'Einsatzleitung',
      brigadeId: data.brigadeId,
      scope: data.scope,
      tenantId: ownerTenantId,
      sharedTenantIds,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCommandOrder(
  id: string,
  updates: Partial<Omit<CommandOrder, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `commandOrders/${id}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.einheit !== undefined) clean.einheit = clampString(updates.einheit, 120) || 'Einheit';
    if (updates.auftrag !== undefined) clean.auftrag = clampString(updates.auftrag, 400) || 'Auftrag';
    if (updates.mittel !== undefined) clean.mittel = clampString(updates.mittel, 200);
    if (updates.ziel !== undefined) clean.ziel = clampString(updates.ziel, 200);
    if (updates.weg !== undefined) clean.weg = clampString(updates.weg, 200);
    if (updates.status !== undefined) clean.status = updates.status;
    if (updates.feedback !== undefined) clean.feedback = clampString(updates.feedback, 400);
    if (updates.scope !== undefined) clean.scope = updates.scope;
    if (updates.sharedTenantIds !== undefined) {
      clean.sharedTenantIds = normalizeSharedTenantIds(updates.sharedTenantIds, updates.tenantId);
    }
    await updateDoc(doc(db, 'commandOrders', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommandOrder(id: string): Promise<void> {
  const path = `commandOrders/${id}`;
  try {
    await deleteDoc(doc(db, 'commandOrders', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listCommandStructures(
  profile: UserProfile,
  workMode: WorkScope,
  selectedBrigadeId: BrigadeId,
  activeTenantId: string = DEFAULT_TENANT_ID
): Promise<CommandStructureItem[]> {
  return fetchScopedCollection<CommandStructureItem>(
    'commandStructures',
    profile,
    workMode,
    selectedBrigadeId,
    activeTenantId,
    true,
    150
  );
}

export async function createCommandStructure(
  uid: string,
  data: Omit<CommandStructureItem, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'commandStructures';
  const ownerTenantId = normalizeTenantId(data.tenantId);
  const sharedTenantIds = normalizeSharedTenantIds(data.sharedTenantIds, ownerTenantId);
  try {
    const safeVehicles = (data.assignedVehicles || [])
      .map((v) => clampString(v, 80))
      .filter((v) => v.length > 0)
      .slice(0, 30);
    const ref = await addDoc(collection(db, path), {
      incidentId: clampString(data.incidentId, 128),
      kind: data.kind,
      code: clampString(data.code, 24) || 'EA',
      name: clampString(data.name, 120) || 'Einsatzabschnitt',
      parentId: clampString(data.parentId, 128),
      leader: clampString(data.leader, 100),
      radioChannel: clampString(data.radioChannel, 60),
      location: clampString(data.location, 180),
      mission: clampString(data.mission, 600),
      priority: data.priority,
      status: data.status,
      strength: clampString(data.strength, 30),
      capacity: Math.min(200, Math.max(0, Math.round(Number(data.capacity) || 0))),
      assignedVehicles: safeVehicles,
      brigadeId: data.brigadeId,
      scope: data.scope,
      tenantId: ownerTenantId,
      sharedTenantIds,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCommandStructure(
  id: string,
  updates: Partial<Omit<CommandStructureItem, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `commandStructures/${id}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.kind !== undefined) clean.kind = updates.kind;
    if (updates.code !== undefined) clean.code = clampString(updates.code, 24) || 'EA';
    if (updates.name !== undefined) clean.name = clampString(updates.name, 120) || 'Einsatzabschnitt';
    if (updates.parentId !== undefined) clean.parentId = clampString(updates.parentId, 128);
    if (updates.leader !== undefined) clean.leader = clampString(updates.leader, 100);
    if (updates.radioChannel !== undefined) clean.radioChannel = clampString(updates.radioChannel, 60);
    if (updates.location !== undefined) clean.location = clampString(updates.location, 180);
    if (updates.mission !== undefined) clean.mission = clampString(updates.mission, 600);
    if (updates.priority !== undefined) clean.priority = updates.priority;
    if (updates.status !== undefined) clean.status = updates.status;
    if (updates.strength !== undefined) clean.strength = clampString(updates.strength, 30);
    if (updates.capacity !== undefined)
      clean.capacity = Math.min(200, Math.max(0, Math.round(Number(updates.capacity) || 0)));
    if (updates.assignedVehicles !== undefined) {
      clean.assignedVehicles = updates.assignedVehicles
        .map((v) => clampString(v, 80))
        .filter((v) => v.length > 0)
        .slice(0, 30);
    }
    if (updates.scope !== undefined) clean.scope = updates.scope;
    if (updates.sharedTenantIds !== undefined) {
      clean.sharedTenantIds = normalizeSharedTenantIds(updates.sharedTenantIds, updates.tenantId);
    }
    await updateDoc(doc(db, 'commandStructures', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommandStructure(id: string): Promise<void> {
  const path = `commandStructures/${id}`;
  try {
    await deleteDoc(doc(db, 'commandStructures', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// Echtzeit-Einsatzkommunikation (Just-in-Time Chat per Amt + Amtshilfe)
// =============================================================================
export function subscribeChatMessages(
  activeTenantId: string,
  isAdmin: boolean,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'chatMessages';
  const targetTenantId = normalizeTenantId(activeTenantId);
  const colRef = collection(db, path);

  const reportError = (error: unknown) => {
    if (onError) {
      onError(error instanceof Error ? error : new Error(String(error)));
    } else {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  if (isAdmin) {
    const q = query(colRef, orderBy('createdAt', 'desc'), limit(200));
    return onSnapshot(
      q,
      (snap) => {
        const items: ChatMessage[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
          .filter(
            (m) =>
              normalizeTenantId(m.tenantId) === targetTenantId ||
              (Array.isArray(m.sharedTenantIds) && m.sharedTenantIds.includes(targetTenantId))
          )
          .reverse();
        onUpdate(items);
      },
      reportError
    );
  }

  let ownMap: Record<string, ChatMessage> = {};
  let sharedMap: Record<string, ChatMessage> = {};

  const emitMerged = () => {
    const merged: Record<string, ChatMessage> = { ...sharedMap, ...ownMap };
    const sorted = Object.values(merged).sort(
      (a, b) => toTimestampMs(a.createdAt) - toTimestampMs(b.createdAt)
    );
    onUpdate(sorted.slice(-140));
  };

  const unsubOwn = onSnapshot(
    query(colRef, where('tenantId', '==', targetTenantId), limit(120)),
    (snap) => {
      const next: Record<string, ChatMessage> = {};
      for (const d of snap.docs) {
        next[d.id] = { id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) };
      }
      ownMap = next;
      emitMerged();
    },
    reportError
  );

  const unsubShared = onSnapshot(
    query(colRef, where('sharedTenantIds', 'array-contains', targetTenantId), limit(80)),
    (snap) => {
      const next: Record<string, ChatMessage> = {};
      for (const d of snap.docs) {
        next[d.id] = { id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) };
      }
      sharedMap = next;
      emitMerged();
    },
    reportError
  );

  return () => {
    unsubOwn();
    unsubShared();
  };
}

export async function sendChatMessage(
  uid: string,
  data: Omit<ChatMessage, 'id' | 'createdBy' | 'createdAt'>
): Promise<string> {
  const path = 'chatMessages';
  try {
    const cleanText = clampString(data.text, 1000);
    if (!cleanText) {
      throw new Error('Nachricht darf nicht leer sein.');
    }
    const ownerTenantId = normalizeTenantId(data.tenantId);
    const sharedTenantIds = normalizeSharedTenantIds(data.sharedTenantIds, ownerTenantId);
    const ref = await addDoc(collection(db, path), {
      channel: data.channel,
      priority: data.priority,
      text: cleanText,
      senderName: clampString(data.senderName, 100) || 'Führungskraft',
      senderRole: clampString(data.senderRole, 80),
      incidentId: clampString(data.incidentId, 128),
      tenantId: ownerTenantId,
      sharedTenantIds,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteChatMessage(id: string): Promise<void> {
  const path = `chatMessages/${id}`;
  try {
    await deleteDoc(doc(db, 'chatMessages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// Real-Time Member Online / Offline Presence (Zero PII, scoped per Amt)
// =============================================================================
export async function upsertUserPresence(
  profile: UserProfile,
  tenantId: string,
  isOnline: boolean,
  activeSection: string
): Promise<void> {
  const path = `userPresence/${profile.uid}`;
  try {
    const cleanTenant =
      profile.role === 'amtswehrfuehrer'
        ? normalizeTenantId(tenantId)
        : normalizeTenantId(profile.tenantId);
    const isOwnerOutsideHome =
      (profile.role === 'amtswehrfuehrer' ||
        isDesignatedMartinBehrens(profile.displayName, profile.username)) &&
      cleanTenant !== DEFAULT_TENANT_ID;

    const cleanName = isOwnerOutsideHome
      ? 'Administrator'
      : clampString(profile.displayName, 100);
    const cleanRank = isOwnerOutsideHome
      ? 'Administrator'
      : clampString(profile.rank, 60) || 'Feuerwehrmann';
    const cleanBrigadeId: BrigadeId = isOwnerOutsideHome ? 'amt' : profile.brigadeId;
    const cleanSection = clampString(activeSection, 60);
    await setDoc(doc(db, 'userPresence', profile.uid), {
      uid: profile.uid,
      displayName: cleanName.length >= 2 ? cleanName : 'Einsatzkraft',
      rank: cleanRank,
      brigadeId: cleanBrigadeId,
      role: profile.role,
      tenantId: cleanTenant,
      isOnline: Boolean(isOnline),
      activeSection: isOnline ? cleanSection : '',
      lastSeenAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking heartbeat/logout update: never crash operational views on transient offline errors
  }
}

export function subscribeUserPresence(
  activeTenantId: string,
  isAdmin: boolean,
  onUpdate: (entries: UserPresence[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'userPresence';
  const targetTenantId = normalizeTenantId(activeTenantId);
  const colRef = collection(db, path);
  const q = isAdmin
    ? query(colRef, limit(250))
    : query(colRef, where('tenantId', '==', targetTenantId), limit(150));

  return onSnapshot(
    q,
    (snap) => {
      const items: UserPresence[] = snap.docs
        .map((d) => {
          const raw = d.data() as Omit<UserPresence, 'uid'> & { uid?: string };
          return {
            ...raw,
            uid: raw.uid || d.id,
          };
        })
        .filter((entry) => normalizeTenantId(entry.tenantId) === targetTenantId);
      onUpdate(items);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

// =============================================================================
// Admin User Provisioning (Secondary Firebase App so active Admin stays signed in)
// =============================================================================
export async function adminCreateUserAccount(params: {
  username: string;
  displayName: string;
  rank: string;
  brigadeId: BrigadeId;
  tenantId: string;
  departmentName?: string;
  role: UserProfile['role'];
  email?: string;
  phone?: string;
  password: string;
}): Promise<UserProfile> {
  const cleanUsername = normalizeUsername(params.username);
  if (cleanUsername.length < 3 || cleanUsername.length > 40) {
    throw new Error('Benutzername muss 3–40 Zeichen lang sein (Buchstaben, Ziffern, . _ -).');
  }
  if ((params.password || '').length < 6) {
    throw new Error('Das Passwort muss mindestens 6 Zeichen lang sein.');
  }

  const effectiveTenantId = normalizeTenantId(params.tenantId);
  const effectiveBrigadeId: BrigadeId =
    effectiveTenantId === DEFAULT_TENANT_ID ? params.brigadeId : 'amt';
  const lookupId = makeTenantUsernameLookupId(effectiveTenantId, effectiveBrigadeId, cleanUsername);

  const existingLookup = await getDoc(doc(db, 'usernames', lookupId));
  if (existingLookup.exists()) {
    throw new Error('Dieser Benutzername ist in diesem Bereich bereits vergeben.');
  }

  const cleanEmail = (params.email || '').trim().toLowerCase()
    || `${cleanUsername}@${effectiveTenantId}.einsatzfuehrung.local`;

  const secondaryAppName = `admin-user-create-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
  const secondaryAuth = getAuth(secondaryApp);
  let newUid = '';

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, params.password);
    newUid = cred.user.uid;
    await signOut(secondaryAuth);
  } catch (error) {
    throw new Error(mapAuthErrorToGerman(error));
  } finally {
    await deleteApp(secondaryApp).catch(() => undefined);
  }

  const ts = serverTimestamp();
  const cleanDepartment = clampString(params.departmentName || '', 100);
  const userPayload: Record<string, unknown> = {
    uid: newUid,
    username: cleanUsername,
    displayName: clampString(params.displayName, 100) || cleanUsername,
    rank: clampString(params.rank, 60) || 'Feuerwehrmann / -frau',
    brigadeId: effectiveBrigadeId,
    tenantId: effectiveTenantId,
    role: params.role,
    status: 'active',
    createdAt: ts,
    updatedAt: ts,
  };
  if (cleanDepartment) {
    userPayload.departmentName = cleanDepartment;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', newUid), userPayload);
    batch.set(doc(db, 'users', newUid, 'private', 'contact'), {
      uid: newUid,
      email: clampString(cleanEmail, 160),
      phone: clampString(params.phone || '', 40),
      updatedAt: ts,
    });
    batch.set(doc(db, 'usernames', lookupId), {
      uid: newUid,
      username: cleanUsername,
      brigadeId: effectiveBrigadeId,
      email: clampString(cleanEmail, 160),
      createdAt: ts,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${newUid}`);
  }

  return {
    uid: newUid,
    username: cleanUsername,
    displayName: clampString(params.displayName, 100) || cleanUsername,
    rank: clampString(params.rank, 60) || 'Feuerwehrmann / -frau',
    brigadeId: effectiveBrigadeId,
    tenantId: effectiveTenantId,
    departmentName: cleanDepartment || undefined,
    role: params.role,
    status: 'active',
  };
}

// =============================================================================
// Echtzeit-Lagekarten-Synchronisation (ELW-Ansicht <-> alle Lagekartenführer)
// =============================================================================
export function subscribeTacticalMarkers(
  activeTenantId: string,
  isAdmin: boolean,
  onUpdate: (markers: TacticalMarker[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'tacticalMarkers';
  const targetTenantId = normalizeTenantId(activeTenantId);
  const colRef = collection(db, path);
  const reportError = (error: unknown) => {
    if (onError) onError(error instanceof Error ? error : new Error(String(error)));
    else handleFirestoreError(error, OperationType.LIST, path);
  };

  if (isAdmin) {
    return onSnapshot(
      query(colRef, limit(250)),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<TacticalMarker, 'id'>) }))
          .filter(
            (m) =>
              normalizeTenantId(m.tenantId) === targetTenantId ||
              (Array.isArray(m.sharedTenantIds) && m.sharedTenantIds.includes(targetTenantId))
          );
        onUpdate(items);
      },
      reportError
    );
  }

  let ownMap: Record<string, TacticalMarker> = {};
  let sharedMap: Record<string, TacticalMarker> = {};
  const emit = () => onUpdate(Object.values({ ...sharedMap, ...ownMap }));

  const unsubOwn = onSnapshot(
    query(colRef, where('tenantId', '==', targetTenantId), limit(180)),
    (snap) => {
      const next: Record<string, TacticalMarker> = {};
      for (const d of snap.docs) {
        next[d.id] = { id: d.id, ...(d.data() as Omit<TacticalMarker, 'id'>) };
      }
      ownMap = next;
      emit();
    },
    reportError
  );
  const unsubShared = onSnapshot(
    query(colRef, where('sharedTenantIds', 'array-contains', targetTenantId), limit(80)),
    (snap) => {
      const next: Record<string, TacticalMarker> = {};
      for (const d of snap.docs) {
        next[d.id] = { id: d.id, ...(d.data() as Omit<TacticalMarker, 'id'>) };
      }
      sharedMap = next;
      emit();
    },
    reportError
  );

  return () => {
    unsubOwn();
    unsubShared();
  };
}

export function subscribeMapDrawings(
  activeTenantId: string,
  isAdmin: boolean,
  onUpdate: (drawings: MapDrawing[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'mapDrawings';
  const targetTenantId = normalizeTenantId(activeTenantId);
  const colRef = collection(db, path);
  const reportError = (error: unknown) => {
    if (onError) onError(error instanceof Error ? error : new Error(String(error)));
    else handleFirestoreError(error, OperationType.LIST, path);
  };

  if (isAdmin) {
    return onSnapshot(
      query(colRef, limit(200)),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MapDrawing, 'id'>) }))
          .filter(
            (m) =>
              normalizeTenantId(m.tenantId) === targetTenantId ||
              (Array.isArray(m.sharedTenantIds) && m.sharedTenantIds.includes(targetTenantId))
          );
        onUpdate(items);
      },
      reportError
    );
  }

  let ownMap: Record<string, MapDrawing> = {};
  let sharedMap: Record<string, MapDrawing> = {};
  const emit = () => onUpdate(Object.values({ ...sharedMap, ...ownMap }));

  const unsubOwn = onSnapshot(
    query(colRef, where('tenantId', '==', targetTenantId), limit(150)),
    (snap) => {
      const next: Record<string, MapDrawing> = {};
      for (const d of snap.docs) {
        next[d.id] = { id: d.id, ...(d.data() as Omit<MapDrawing, 'id'>) };
      }
      ownMap = next;
      emit();
    },
    reportError
  );
  const unsubShared = onSnapshot(
    query(colRef, where('sharedTenantIds', 'array-contains', targetTenantId), limit(60)),
    (snap) => {
      const next: Record<string, MapDrawing> = {};
      for (const d of snap.docs) {
        next[d.id] = { id: d.id, ...(d.data() as Omit<MapDrawing, 'id'>) };
      }
      sharedMap = next;
      emit();
    },
    reportError
  );

  return () => {
    unsubOwn();
    unsubShared();
  };
}

export function subscribeIncidents(
  activeTenantId: string,
  isAdmin: boolean,
  onUpdate: (incidents: IncidentReport[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'incidents';
  const targetTenantId = normalizeTenantId(activeTenantId);
  const colRef = collection(db, path);
  const reportError = (error: unknown) => {
    if (onError) onError(error instanceof Error ? error : new Error(String(error)));
    else handleFirestoreError(error, OperationType.LIST, path);
  };
  const sortIncidents = (list: IncidentReport[]) =>
    list.sort((a, b) => (b.alarmTime || '').localeCompare(a.alarmTime || ''));

  if (isAdmin) {
    return onSnapshot(
      query(colRef, limit(160)),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<IncidentReport, 'id'>) }))
          .filter(
            (i) =>
              normalizeTenantId(i.tenantId) === targetTenantId ||
              (Array.isArray(i.sharedTenantIds) && i.sharedTenantIds.includes(targetTenantId))
          );
        onUpdate(sortIncidents(items));
      },
      reportError
    );
  }

  let ownMap: Record<string, IncidentReport> = {};
  let sharedMap: Record<string, IncidentReport> = {};
  const emit = () => onUpdate(sortIncidents(Object.values({ ...sharedMap, ...ownMap })));

  const unsubOwn = onSnapshot(
    query(colRef, where('tenantId', '==', targetTenantId), limit(120)),
    (snap) => {
      const next: Record<string, IncidentReport> = {};
      for (const d of snap.docs) {
        next[d.id] = { id: d.id, ...(d.data() as Omit<IncidentReport, 'id'>) };
      }
      ownMap = next;
      emit();
    },
    reportError
  );
  const unsubShared = onSnapshot(
    query(colRef, where('sharedTenantIds', 'array-contains', targetTenantId), limit(50)),
    (snap) => {
      const next: Record<string, IncidentReport> = {};
      for (const d of snap.docs) {
        next[d.id] = { id: d.id, ...(d.data() as Omit<IncidentReport, 'id'>) };
      }
      sharedMap = next;
      emit();
    },
    reportError
  );

  return () => {
    unsubOwn();
    unsubShared();
  };
}

// =============================================================================
// Atemschutzablage (FwDV 7 / Fox.112 Export) — Collection: scbaLogs
// =============================================================================
export async function listScbaLogs(
  activeTenantId: string,
  isAdmin: boolean
): Promise<ScbaDeploymentRecord[]> {
  const path = 'scbaLogs';
  const targetTenantId = normalizeTenantId(activeTenantId);
  try {
    const colRef = collection(db, path);
    const q = isAdmin
      ? query(colRef, limit(250))
      : query(colRef, where('tenantId', '==', targetTenantId), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ScbaDeploymentRecord, 'id'>) }))
      .filter((r) => normalizeTenantId(r.tenantId) === targetTenantId)
      .sort((a, b) => {
        const cmp = (b.deploymentDate || '').localeCompare(a.deploymentDate || '');
        if (cmp !== 0) return cmp;
        return toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createScbaLog(
  uid: string,
  data: Omit<ScbaDeploymentRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'scbaLogs';
  try {
    const ref = await addDoc(collection(db, path), {
      tenantId: normalizeTenantId(data.tenantId),
      brigadeId: data.brigadeId,
      scope: data.scope,
      incidentId: clampString(data.incidentId, 128),
      incidentNumber: clampString(data.incidentNumber, 60),
      incidentTitle: clampString(data.incidentTitle, 160),
      deploymentDate: clampString(data.deploymentDate, 20) || new Date().toISOString().slice(0, 10),
      deploymentKind: data.deploymentKind,
      squadName: clampString(data.squadName, 80) || 'Trupp',
      radioCallSign: clampString(data.radioCallSign, 80),
      channelNumber: Math.min(9, Math.max(1, Math.round(Number(data.channelNumber) || 1))),
      supervisorName: clampString(data.supervisorName, 100),
      deviceType: clampString(data.deviceType, 80),
      deviceNumbers: clampString(data.deviceNumbers, 120),
      member1: clampString(data.member1, 100),
      member2: clampString(data.member2, 100),
      member3: clampString(data.member3, 100),
      missionArea: clampString(data.missionArea, 160),
      startTime: clampString(data.startTime, 20),
      startPressureBar: clampString(data.startPressureBar, 20),
      targetReachedTime: clampString(data.targetReachedTime, 20),
      targetReachedPressureBar: clampString(data.targetReachedPressureBar, 20),
      check1Time: clampString(data.check1Time, 20),
      check1PressureBar: clampString(data.check1PressureBar, 20),
      check2Time: clampString(data.check2Time, 20),
      check2PressureBar: clampString(data.check2PressureBar, 20),
      retreatTime: clampString(data.retreatTime, 20),
      retreatPressureBar: clampString(data.retreatPressureBar, 20),
      endTime: clampString(data.endTime, 20),
      endPressureBar: clampString(data.endPressureBar, 20),
      durationMinutes: Math.min(600, Math.max(0, Math.round(Number(data.durationMinutes) || 0))),
      notes: clampString(data.notes, 600),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteScbaLog(id: string): Promise<void> {
  const path = `scbaLogs/${id}`;
  try {
    await deleteDoc(doc(db, 'scbaLogs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// Digitalisierter Führungsmittelsatz Landkreis Rostock (FMS LRO) — fmsEntries
// =============================================================================
export async function listFmsEntries(
  activeTenantId: string,
  isAdmin: boolean
): Promise<FmsEntry[]> {
  const path = 'fmsEntries';
  const targetTenantId = normalizeTenantId(activeTenantId);
  try {
    const colRef = collection(db, path);
    const q = isAdmin
      ? query(colRef, limit(400))
      : query(colRef, where('tenantId', '==', targetTenantId), limit(350));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FmsEntry, 'id'>) }))
      .filter((e) => normalizeTenantId(e.tenantId) === targetTenantId)
      .sort((a, b) => a.sortOrder - b.sortOrder || toTimestampMs(a.createdAt) - toTimestampMs(b.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeFmsEntries(
  activeTenantId: string,
  isAdmin: boolean,
  onData: (entries: FmsEntry[]) => void,
  onError?: (error: Error) => void
): () => void {
  const path = 'fmsEntries';
  const targetTenantId = normalizeTenantId(activeTenantId);
  const colRef = collection(db, path);
  const q = isAdmin
    ? query(colRef, limit(400))
    : query(colRef, where('tenantId', '==', targetTenantId), limit(350));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<FmsEntry, 'id'>) }))
        .filter((e) => normalizeTenantId(e.tenantId) === targetTenantId)
        .sort((a, b) => a.sortOrder - b.sortOrder || toTimestampMs(a.createdAt) - toTimestampMs(b.createdAt));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createFmsEntry(
  uid: string,
  data: Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'fmsEntries';
  try {
    const ref = await addDoc(collection(db, path), {
      tenantId: normalizeTenantId(data.tenantId),
      brigadeId: data.brigadeId,
      scope: data.scope,
      incidentId: clampString(data.incidentId, 128),
      sheetType: data.sheetType,
      sortOrder: Math.min(100000, Math.max(0, Math.round(Number(data.sortOrder) || 0))),
      timeLabel: clampString(data.timeLabel, 30),
      originalTimeLabel: clampString(data.originalTimeLabel, 30),
      isBackdated: Boolean(data.isBackdated),
      priority: clampString(data.priority, 30),
      status: clampString(data.status, 40),
      code: clampString(data.code, 60),
      orgType: clampString(data.orgType, 40),
      title: clampString(data.title, 200),
      subtitle: clampString(data.subtitle, 240),
      assignedTo: clampString(data.assignedTo, 160),
      radioChannel: clampString(data.radioChannel, 60),
      phone: clampString(data.phone, 60),
      strengthSoll: Math.min(500, Math.max(0, Math.round(Number(data.strengthSoll) || 0))),
      strengthIst: Math.min(500, Math.max(0, Math.round(Number(data.strengthIst) || 0))),
      strengthPa: Math.min(200, Math.max(0, Math.round(Number(data.strengthPa) || 0))),
      s3Time: clampString(data.s3Time, 20),
      s4Time: clampString(data.s4Time, 20),
      s1Time: clampString(data.s1Time, 20),
      s2Time: clampString(data.s2Time, 20),
      s6Time: clampString(data.s6Time, 20),
      doneTime: clampString(data.doneTime, 20),
      category: clampString(data.category, 40),
      gender: clampString(data.gender, 16),
      birthDate: clampString(data.birthDate, 30),
      transportVehicle: clampString(data.transportVehicle, 120),
      transportTarget: clampString(data.transportTarget, 160),
      notes: clampString(data.notes, 1500),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFmsEntry(
  id: string,
  updates: Partial<Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `fmsEntries/${id}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.incidentId !== undefined) clean.incidentId = clampString(updates.incidentId, 128);
    if (updates.sortOrder !== undefined)
      clean.sortOrder = Math.min(100000, Math.max(0, Math.round(Number(updates.sortOrder) || 0)));
    if (updates.timeLabel !== undefined) clean.timeLabel = clampString(updates.timeLabel, 30);
    if (updates.originalTimeLabel !== undefined)
      clean.originalTimeLabel = clampString(updates.originalTimeLabel, 30);
    if (updates.isBackdated !== undefined) clean.isBackdated = Boolean(updates.isBackdated);
    if (updates.priority !== undefined) clean.priority = clampString(updates.priority, 30);
    if (updates.status !== undefined) clean.status = clampString(updates.status, 40);
    if (updates.code !== undefined) clean.code = clampString(updates.code, 60);
    if (updates.orgType !== undefined) clean.orgType = clampString(updates.orgType, 40);
    if (updates.title !== undefined) clean.title = clampString(updates.title, 200);
    if (updates.subtitle !== undefined) clean.subtitle = clampString(updates.subtitle, 240);
    if (updates.assignedTo !== undefined) clean.assignedTo = clampString(updates.assignedTo, 160);
    if (updates.radioChannel !== undefined) clean.radioChannel = clampString(updates.radioChannel, 60);
    if (updates.phone !== undefined) clean.phone = clampString(updates.phone, 60);
    if (updates.strengthSoll !== undefined)
      clean.strengthSoll = Math.min(500, Math.max(0, Math.round(Number(updates.strengthSoll) || 0)));
    if (updates.strengthIst !== undefined)
      clean.strengthIst = Math.min(500, Math.max(0, Math.round(Number(updates.strengthIst) || 0)));
    if (updates.strengthPa !== undefined)
      clean.strengthPa = Math.min(200, Math.max(0, Math.round(Number(updates.strengthPa) || 0)));
    if (updates.s3Time !== undefined) clean.s3Time = clampString(updates.s3Time, 20);
    if (updates.s4Time !== undefined) clean.s4Time = clampString(updates.s4Time, 20);
    if (updates.s1Time !== undefined) clean.s1Time = clampString(updates.s1Time, 20);
    if (updates.s2Time !== undefined) clean.s2Time = clampString(updates.s2Time, 20);
    if (updates.s6Time !== undefined) clean.s6Time = clampString(updates.s6Time, 20);
    if (updates.doneTime !== undefined) clean.doneTime = clampString(updates.doneTime, 20);
    if (updates.category !== undefined) clean.category = clampString(updates.category, 40);
    if (updates.gender !== undefined) clean.gender = clampString(updates.gender, 16);
    if (updates.birthDate !== undefined) clean.birthDate = clampString(updates.birthDate, 30);
    if (updates.transportVehicle !== undefined)
      clean.transportVehicle = clampString(updates.transportVehicle, 120);
    if (updates.transportTarget !== undefined)
      clean.transportTarget = clampString(updates.transportTarget, 160);
    if (updates.notes !== undefined) clean.notes = clampString(updates.notes, 1500);
    if (updates.scope !== undefined) clean.scope = updates.scope;
    await updateDoc(doc(db, 'fmsEntries', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFmsEntry(id: string): Promise<void> {
  const path = `fmsEntries/${id}`;
  try {
    await deleteDoc(doc(db, 'fmsEntries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}




