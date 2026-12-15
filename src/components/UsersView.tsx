import React, { useEffect, useMemo, useState } from 'react';
import { KeyRound, RefreshCw, Save, Search, Shield, UserCheck, UserPlus, UserX, X } from 'lucide-react';
import { DEFAULT_TENANT_ID, getTenantById } from '../data/tenants';
import {
  BRIGADES,
  DESIGNATED_BASTI_BRIGADE_ID,
  DESIGNATED_BASTI_NAME,
  FIRE_RANKS,
  ROLE_LABELS,
  getBrigadeById,
  isBrigadeLeaderRole,
  isDesignatedBastiKohse,
} from '../data/warnowWest';
import {
  adminCreateUserAccount,
  getPrivateContact,
  mapAuthErrorToGerman,
  normalizeTenantId,
  requestPasswordReset,
  savePrivateContact,
  updateUserProfileRecord,
} from '../lib/firestoreService';
import { getScopedOperatorIdentity, isPlatformOwner } from '../lib/operatorIdentity';
import { MergedMemberPresence, formatLastSeen, toTimestampMillis } from '../lib/presenceUtils';
import { BrigadeId, TenantConfig, UserProfile, UserRole } from '../types';
import { PageHeader } from './PageHeader';

interface UsersViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  allTenants?: TenantConfig[];
  currentEmail: string;
  users: UserProfile[];
  presenceList?: MergedMemberPresence[];
  presenceNowMs?: number;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onProfileUpdated: () => Promise<void>;
}

interface DirectoryRow {
  uid: string;
  displayName: string;
  username?: string;
  rank: string;
  brigadeId: BrigadeId;
  tenantId: string;
  departmentName?: string;
  role: UserRole;
  createdAtMs: number | null;
  managedProfile?: UserProfile;
  isOnline: boolean;
  activeSection: string;
  lastSeenMs: number | null;
  hasLoggedIn: boolean;
}

export const UsersView: React.FC<UsersViewProps> = ({
  currentUser,
  activeTenant,
  allTenants = [],
  currentEmail,
  users,
  presenceList = [],
  presenceNowMs = Date.now(),
  loading,
  onRefresh,
  onProfileUpdated,
}) => {
  const isAdmin = currentUser.role === 'amtswehrfuehrer';
  const isLeader = isBrigadeLeaderRole(currentUser.role);
  const isWarnowWest = activeTenant.id === DEFAULT_TENANT_ID;
  const ownBrigade = getBrigadeById(currentUser.brigadeId);
  const myIdentity = getScopedOperatorIdentity(currentUser, activeTenant);
  const ownUnitLabel =
    currentUser.departmentName || (isWarnowWest ? ownBrigade.shortName : activeTenant.shortName);
  const canFilterOwnUnit = isWarnowWest || Boolean(currentUser.departmentName);

  const [searchTerm, setSearchTerm] = useState('');
  const [scopeTab, setScopeTab] = useState<'all' | 'amt' | 'own'>(isAdmin ? 'all' : 'amt');
  const [presenceFilter, setPresenceFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [brigadeFilter, setBrigadeFilter] = useState<string>('all');
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [sendingReset, setSendingReset] = useState(false);

  // Personal Profile & isolated private PII
  const [myName, setMyName] = useState(currentUser.displayName);
  const [myRank, setMyRank] = useState(currentUser.rank);
  const [myPhone, setMyPhone] = useState('');
  const [savingSelf, setSavingSelf] = useState(false);

  // Admin: Create new user directly
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRank, setNewRank] = useState('Oberbrandmeister');
  const [newBrigadeId, setNewBrigadeId] = useState<BrigadeId>('ziesendorf');
  const [newRole, setNewRole] = useState<UserRole>('einsatzkraft');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    setMyName(currentUser.displayName);
    setMyRank(currentUser.rank);
    void (async () => {
      try {
        const contact = await getPrivateContact(currentUser.uid);
        if (contact) setMyPhone(contact.phone || '');
      } catch {
        // Ignore if not yet created
      }
    })();
  }, [currentUser]);

  const handleSaveSelf = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSelf(true);
    setFeedback(null);
    try {
      await updateUserProfileRecord(currentUser.uid, {
        displayName: myName,
        rank: myRank,
      });
      await savePrivateContact(currentUser.uid, currentEmail, myPhone);
      await onProfileUpdated();
      await onRefresh();
      setFeedback({ type: 'info', text: 'Ihr persönliches Profil wurde aktualisiert.' });
    } finally {
      setSavingSelf(false);
    }
  };

  const handleSendOwnPasswordReset = async () => {
    if (!currentEmail) return;
    setSendingReset(true);
    setFeedback(null);
    try {
      await requestPasswordReset({ email: currentEmail });
      setFeedback({
        type: 'info',
        text: `Ein Link zur Passwort-Rücksetzung wurde an ${currentEmail} gesendet.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: mapAuthErrorToGerman(err) });
    } finally {
      setSendingReset(false);
    }
  };

  const handleRoleChange = async (target: UserProfile, nextRole: UserRole) => {
    setSavingUid(target.uid);
    setFeedback(null);
    try {
      await updateUserProfileRecord(target.uid, { role: nextRole });
      await onRefresh();
      setFeedback({
        type: 'info',
        text: `Rolle für ${target.displayName} wurde auf „${ROLE_LABELS[nextRole]}“ geändert.`,
      });
    } finally {
      setSavingUid(null);
    }
  };

  const handleBrigadeChange = async (target: UserProfile, nextBrigade: BrigadeId) => {
    setSavingUid(target.uid);
    setFeedback(null);
    try {
      await updateUserProfileRecord(target.uid, { brigadeId: nextBrigade });
      await onRefresh();
      setFeedback({
        type: 'info',
        text: `Wehrzuordnung für ${target.displayName} aktualisiert.`,
      });
    } finally {
      setSavingUid(null);
    }
  };

  const handleToggleStatus = async (target: UserProfile) => {
    if (target.uid === currentUser.uid) return;
    setSavingUid(target.uid);
    setFeedback(null);
    const nextStatus = target.status === 'active' ? 'disabled' : 'active';
    try {
      await updateUserProfileRecord(target.uid, { status: nextStatus });
      await onRefresh();
      setFeedback({
        type: 'info',
        text: `${target.displayName} wurde ${nextStatus === 'active' ? 'freigeschaltet' : 'gesperrt'}.`,
      });
    } finally {
      setSavingUid(null);
    }
  };

  const handleAdminCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setCreatingUser(true);
    setFeedback(null);
    try {
      const created = await adminCreateUserAccount({
        username: newUsername,
        displayName: newDisplayName || newUsername,
        rank: newRank,
        brigadeId: isWarnowWest ? newBrigadeId : 'amt',
        tenantId: activeTenant.id,
        role: newRole,
        email: newEmail || undefined,
        password: newPassword,
      });
      await onRefresh();
      setFeedback({
        type: 'info',
        text: `Benutzer „${created.displayName}“ (@${created.username}) wurde als ${ROLE_LABELS[created.role]} angelegt.`,
      });
      setNewUsername('');
      setNewDisplayName('');
      setNewEmail('');
      setNewPassword('');
      setShowCreateUser(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : mapAuthErrorToGerman(err),
      });
    } finally {
      setCreatingUser(false);
    }
  };

  const resolveTenantMeta = (tenantId: string): TenantConfig => {
    const normalized = normalizeTenantId(tenantId);
    return (
      allTenants.find((t) => t.id === normalized) ||
      (activeTenant.id === normalized ? activeTenant : getTenantById(normalized))
    );
  };

  const hasBastiAccount = useMemo(
    () => users.some((u) => isDesignatedBastiKohse(u.displayName, u.username)),
    [users]
  );

  const handlePrefillBasti = () => {
    setNewUsername('Basti_Kohse');
    setNewDisplayName(DESIGNATED_BASTI_NAME);
    setNewRank('Oberbrandmeister');
    setNewBrigadeId(DESIGNATED_BASTI_BRIGADE_ID);
    setNewRole('amtswehrfuehrer');
    setNewEmail('');
    setNewPassword('');
    setShowCreateUser(true);
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const directoryRows = useMemo<DirectoryRow[]>(() => {
    const byUid = new Map<string, DirectoryRow>();
    const presenceByUid = new Map<string, MergedMemberPresence>();
    for (const p of presenceList) {
      presenceByUid.set(p.uid, p);
    }

    // 1. All registered user profiles (all Ämter for Admin, own Amt for members/leaders)
    for (const u of users) {
      const p = presenceByUid.get(u.uid);
      byUid.set(u.uid, {
        uid: u.uid,
        displayName: u.displayName,
        username: u.username,
        rank: u.rank,
        brigadeId: u.brigadeId,
        tenantId: normalizeTenantId(u.tenantId),
        departmentName: u.departmentName,
        role: u.role,
        createdAtMs: toTimestampMillis(u.createdAt),
        managedProfile: u,
        isOnline: p?.isOnline ?? false,
        activeSection: p?.activeSection ?? '',
        lastSeenMs: p?.lastSeenMs ?? null,
        hasLoggedIn: p?.hasLoggedIn ?? false,
      });
    }

    // 2. Include Amt-wide members from presenceList if not already present in profiles
    for (const p of presenceList) {
      if (!byUid.has(p.uid)) {
        byUid.set(p.uid, {
          uid: p.uid,
          displayName: p.displayName,
          username: p.username,
          rank: p.rank,
          brigadeId: p.brigadeId,
          tenantId: normalizeTenantId(activeTenant.id),
          departmentName: p.departmentName,
          role: p.role,
          createdAtMs: null,
          managedProfile: undefined,
          isOnline: p.isOnline,
          activeSection: p.activeSection,
          lastSeenMs: p.lastSeenMs,
          hasLoggedIn: p.hasLoggedIn,
        });
      }
    }

    return Array.from(byUid.values()).sort((a, b) => {
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      // Show newly registered accounts cleanly at top among offline accounts
      const aTime = a.createdAtMs ?? 0;
      const bTime = b.createdAtMs ?? 0;
      if (aTime !== bTime && !a.hasLoggedIn && !b.hasLoggedIn) {
        return bTime - aTime;
      }
      const aOwn = isWarnowWest
        ? a.brigadeId === currentUser.brigadeId
        : Boolean(currentUser.departmentName && a.departmentName === currentUser.departmentName);
      const bOwn = isWarnowWest
        ? b.brigadeId === currentUser.brigadeId
        : Boolean(currentUser.departmentName && b.departmentName === currentUser.departmentName);
      if (aOwn !== bOwn) return aOwn ? -1 : 1;
      return a.displayName.localeCompare(b.displayName, 'de');
    });
  }, [
    users,
    presenceList,
    activeTenant.id,
    isWarnowWest,
    currentUser.brigadeId,
    currentUser.departmentName,
  ]);

  const scopedRows = useMemo(() => {
    const activeTenantNormalized = normalizeTenantId(activeTenant.id);
    return directoryRows.filter((row) => {
      if (scopeTab === 'amt') {
        if (row.tenantId !== activeTenantNormalized) return false;
      }
      if (scopeTab === 'own' && canFilterOwnUnit) {
        if (row.tenantId !== activeTenantNormalized) return false;
        if (isWarnowWest && row.brigadeId !== currentUser.brigadeId) return false;
        if (
          !isWarnowWest &&
          currentUser.departmentName &&
          row.departmentName !== currentUser.departmentName
        ) {
          return false;
        }
      }
      if (
        isWarnowWest &&
        (scopeTab === 'amt' || scopeTab === 'all') &&
        brigadeFilter !== 'all' &&
        row.brigadeId !== brigadeFilter
      ) {
        return false;
      }
      return true;
    });
  }, [
    directoryRows,
    scopeTab,
    activeTenant.id,
    canFilterOwnUnit,
    isWarnowWest,
    brigadeFilter,
    currentUser.brigadeId,
    currentUser.departmentName,
  ]);

  const presenceCounts = useMemo(() => {
    let online = 0;
    let offline = 0;
    for (const row of scopedRows) {
      if (row.isOnline) online += 1;
      else offline += 1;
    }
    return { total: scopedRows.length, online, offline };
  }, [scopedRows]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedRows.filter((u) => {
      if (presenceFilter === 'online' && !u.isOnline) return false;
      if (presenceFilter === 'offline' && u.isOnline) return false;
      if (!q) return true;
      const rowTenant = resolveTenantMeta(u.tenantId);
      const rowId = getScopedOperatorIdentity(u, rowTenant);
      return (
        rowId.displayName.toLowerCase().includes(q) ||
        (rowId.username || '').toLowerCase().includes(q) ||
        rowId.rank.toLowerCase().includes(q) ||
        rowId.unitLabel.toLowerCase().includes(q) ||
        rowTenant.name.toLowerCase().includes(q) ||
        rowId.roleLabel.toLowerCase().includes(q)
      );
    });
  }, [scopedRows, presenceFilter, searchTerm, allTenants, activeTenant]);

  const fieldClass =
    'w-full px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-8">
      <PageHeader
        kicker={
          isAdmin
            ? `Organisation · ${activeTenant.name}`
            : `Zuständigkeit · ${ownUnitLabel}`
        }
        title="Benutzer & Rollen"
        subtitle={`Eigenes Profil pflegen, Online-Status der Kameraden prüfen und Zugriffsrechte in ${activeTenant.name} verwalten.`}
        guideSteps={[
          {
            title: 'Eigenes Profil aktuell halten',
            detail: 'Passen Sie oben Ihren Anzeigenamen, Dienstgrad oder Ihre Rufnummer an und fordern Sie bei Bedarf einen Passwort-Link an.',
          },
          {
            title: 'Online-Status einsehen',
            detail: 'In der Liste unten sehen Sie sofort, welche Kameraden der eigenen Wehr oder des Amtes aktuell online sind.',
          },
          {
            title: 'Rollen verwalten',
            detail: 'Wehrführungen und Administration können Berechtigungen zuweisen oder Konten bei Bedarf sperren.',
          },
        ]}
      />

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            feedback.type === 'error'
              ? 'border-red-500/40 bg-red-950/40 text-red-200'
              : 'border-blue-500/40 bg-blue-950/40 text-sky-100'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Personal Profile Settings */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-white">Eigenes Einsatzprofil</h2>
            <p className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {!myIdentity.isMaskedForTenant && myIdentity.username && (
                <>
                  <span className="font-mono-tabular font-semibold text-sky-300">
                    @{myIdentity.username}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>
                {myIdentity.isMaskedForTenant ? 'Auftreten in diesem Amt: Administrator' : myIdentity.unitLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className={isAdmin ? 'text-sky-400 font-semibold' : 'text-slate-300'}>
                {myIdentity.isOwner ? 'Inhaber' : ROLE_LABELS[currentUser.role]}
              </span>
              {currentEmail && !myIdentity.isMaskedForTenant && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Reset-E-Mail: {currentEmail}</span>
                </>
              )}
            </p>
            {myIdentity.isMaskedForTenant && (
              <p className="text-[11px] text-slate-500 mt-1">
                Ihre persönlichen Daten werden ausschließlich im Amt Warnow-West angezeigt; in allen anderen Ämtern erscheinen Sie nur als „Administrator“.
              </p>
            )}
          </div>

          {currentEmail && (
            <button
              type="button"
              disabled={sendingReset}
              onClick={() => void handleSendOwnPasswordReset()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-100 bg-[#080e1d] hover:bg-[#121d38] border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5 text-sky-400" />
              {sendingReset ? 'Wird gesendet...' : 'Passwort-Reset-Link senden'}
            </button>
          )}
        </div>

        <form onSubmit={handleSaveSelf} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Anzeigename
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Dienstgrad / Funktion
            </label>
            <select
              value={myRank}
              onChange={(e) => setMyRank(e.target.value)}
              className={fieldClass}
            >
              {FIRE_RANKS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Dienstliche Rufnummer (privat)
            </label>
            <input
              type="tel"
              maxLength={40}
              value={myPhone}
              onChange={(e) => setMyPhone(e.target.value)}
              placeholder="0171 ..."
              className={`${fieldClass} font-mono-tabular`}
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={savingSelf}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {savingSelf ? 'Speichert...' : 'Profil speichern'}
            </button>
          </div>
        </form>
      </section>

      {/* Admin: Direkt neuen Benutzer anlegen */}
      {isAdmin && (
        <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Benutzerkonto direkt anlegen</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Legen Sie neue Einsatzkräfte, Wehrführer oder weitere Administratoren für {activeTenant.name} direkt an. Alle neu registrierten Konten erscheinen live in der Liste unten.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleManualRefresh()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#080e1d] border border-slate-700 text-slate-200 hover:bg-[#121d38] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                Aktualisieren
              </button>
              <button
                type="button"
                onClick={() => setShowCreateUser((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  showCreateUser
                    ? 'bg-[#080e1d] border border-slate-700 text-slate-200 hover:bg-[#121d38]'
                    : 'bg-blue-600 hover:bg-blue-500 text-white'
                }`}
              >
                {showCreateUser ? <X className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                {showCreateUser ? 'Formular schließen' : 'Neuen Benutzer anlegen'}
              </button>
            </div>
          </div>

          {!hasBastiAccount && (
            <div className="p-3.5 rounded-lg border border-sky-500/30 bg-sky-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-300 leading-relaxed">
                <span className="font-semibold text-sky-300">Hinweis zu @Basti_Kohse:</span> Der vorgemerkte Admin-Zugang (FF Ziesendorf) wird automatisch beim ersten Login angelegt und erscheint dann sofort in der Liste — oder Sie können ihn direkt hier anlegen.
              </div>
              <button
                type="button"
                onClick={handlePrefillBasti}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-100 bg-sky-600/80 hover:bg-sky-500 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Für Basti_Kohse vorausfüllen
              </button>
            </div>
          )}

          {showCreateUser && (
            <form
              onSubmit={handleAdminCreateUser}
              className="mt-4 pt-4 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Benutzername *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={40}
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="z.B. Basti_Kohse"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Anzeigename *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="z.B. Basti Kohse"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Passwort *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mind. 6 Zeichen"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Rolle / Berechtigung *
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className={fieldClass}
                >
                  <option value="amtswehrfuehrer">Administrator (Alle Funktionen)</option>
                  <option value="gemeindewehrfuehrer">Gemeindewehrführer</option>
                  <option value="stv_gemeindewehrfuehrer">Stv. Gemeindewehrführer</option>
                  <option value="ortswehrfuehrer">Ortswehrführer</option>
                  <option value="stv_ortswehrfuehrer">Stv. Ortswehrführer</option>
                  <option value="wehrfuehrer">Wehrführung (Allgemein)</option>
                  <option value="einsatzkraft">Einsatzkraft</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Dienstgrad
                </label>
                <select
                  value={newRank}
                  onChange={(e) => setNewRank(e.target.value)}
                  className={fieldClass}
                >
                  {FIRE_RANKS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              {isWarnowWest && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Ortsfeuerwehr
                  </label>
                  <select
                    value={newBrigadeId}
                    onChange={(e) => setNewBrigadeId(e.target.value as BrigadeId)}
                    className={fieldClass}
                  >
                    {BRIGADES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  E-Mail (optional für Passwort-Reset)
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Optional (wird sonst intern vergeben)"
                  className={fieldClass}
                />
              </div>
              <div>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  {creatingUser ? 'Wird angelegt...' : 'Konto anlegen'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Member Directory, Presence & RBAC Table */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Scope Toggle: Alle Registrierten (Admin) vs. Aktuelles Amt vs. Meine Wehr */}
            <div className="flex flex-wrap items-center gap-2">
              {(isAdmin || canFilterOwnUnit) && (
                <div className="inline-flex p-1 bg-[#080e1d] border border-slate-800 rounded-lg">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setScopeTab('all')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        scopeTab === 'all'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Alle Registrierten ({directoryRows.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setScopeTab('amt')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      scopeTab === 'amt'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {activeTenant.shortName}
                  </button>
                  {canFilterOwnUnit && (
                    <button
                      type="button"
                      onClick={() => setScopeTab('own')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        scopeTab === 'own'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Meine Wehr ({ownUnitLabel})
                    </button>
                  )}
                </div>
              )}

              {/* Online / Offline Filter */}
              <div className="inline-flex items-center gap-1">
                {(
                  [
                    { id: 'all', label: `Alle (${presenceCounts.total})` },
                    { id: 'online', label: `Online (${presenceCounts.online})` },
                    { id: 'offline', label: `Offline (${presenceCounts.offline})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPresenceFilter(tab.id)}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap font-mono-tabular ${
                      presenceFilter === tab.id
                        ? 'bg-[#121d38] border-slate-600 text-white'
                        : 'bg-[#080e1d] border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search & Optional Brigade Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Name, @Benutzer, Amt oder Wehr..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              {isWarnowWest && (scopeTab === 'amt' || scopeTab === 'all') && (
                <select
                  value={brigadeFilter}
                  onChange={(e) => setBrigadeFilter(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="all">Alle Wehren ({scopeTab === 'all' ? 'gesamt' : activeTenant.name})</option>
                  {BRIGADES.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-11 bg-slate-800/60 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Keine Einsatzkräfte für diese Auswahl gefunden.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080e1d] text-xs font-semibold text-slate-400">
                  <th className="py-3 px-5">Name, Benutzername & Dienstgrad</th>
                  <th className="py-3 px-4">Amt / Ortsfeuerwehr</th>
                  <th className="py-3 px-4">Online-Status</th>
                  <th className="py-3 px-4">Funktion / Rolle</th>
                  <th className="py-3 px-4">Konto</th>
                  {(isAdmin || isLeader) && <th className="py-3 px-5 text-right">Aktion</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {filteredUsers.map((u) => {
                  const managed = u.managedProfile;
                  const rowTenant = resolveTenantMeta(u.tenantId);
                  const isRowWarnowWest = rowTenant.id === DEFAULT_TENANT_ID;
                  const rowId = getScopedOperatorIdentity(u, isAdmin ? rowTenant : activeTenant);
                  const isOwnerRow = isPlatformOwner(u);
                  const canEditRow =
                    Boolean(managed) &&
                    u.uid !== currentUser.uid &&
                    (isAdmin ||
                      (isLeader &&
                        u.brigadeId === currentUser.brigadeId &&
                        u.role !== 'amtswehrfuehrer'));

                  return (
                    <tr key={u.uid} className="hover:bg-[#101a31] transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-white flex items-center gap-2">
                          <span>{rowId.displayName}</span>
                          {isOwnerRow && (
                            <Shield
                              className="w-3.5 h-3.5 text-sky-400 shrink-0"
                              aria-label={rowId.isMaskedForTenant ? 'Administrator' : 'Inhaber'}
                            />
                          )}
                          {u.uid === currentUser.uid && (
                            <span className="text-xs font-normal text-slate-400">(Sie)</span>
                          )}
                        </div>
                        {!rowId.isMaskedForTenant && (
                          <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2">
                            {rowId.username && (
                              <>
                                <span className="font-mono-tabular text-sky-300">
                                  @{rowId.username}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span>{rowId.rank}</span>
                            {u.createdAtMs && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-slate-500 font-mono-tabular">
                                  Reg. {new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(u.createdAtMs))}
                                </span>
                              </>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {isAdmin && isRowWarnowWest && managed && u.uid !== currentUser.uid ? (
                          <div className="space-y-1">
                            <select
                              disabled={savingUid === u.uid}
                              value={u.brigadeId}
                              onChange={(e) =>
                                void handleBrigadeChange(managed, e.target.value as BrigadeId)
                              }
                              className="px-2.5 py-1.5 text-xs border border-slate-700/90 rounded-md bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
                            >
                              {BRIGADES.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                            </select>
                            {scopeTab === 'all' && (
                              <div className="text-[11px] text-slate-500">{rowTenant.shortName}</div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <div className="text-slate-200">
                              {rowId.isMaskedForTenant ? '—' : rowId.unitLabel}
                            </div>
                            {!rowId.isMaskedForTenant && !isRowWarnowWest && (
                              <div className="text-[11px] text-slate-500">{rowTenant.name}</div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {u.isOnline ? (
                          <div>
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                              <span
                                className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Online</span>
                            </div>
                            {u.activeSection && (
                              <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                                {u.activeSection}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                              <span
                                className="w-2 h-2 rounded-full bg-slate-600 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Offline</span>
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono-tabular">
                              {formatLastSeen(u.lastSeenMs, false, u.hasLoggedIn, presenceNowMs)}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {canEditRow && managed ? (
                          <select
                            disabled={savingUid === u.uid}
                            value={u.role}
                            onChange={(e) =>
                              void handleRoleChange(managed, e.target.value as UserRole)
                            }
                            className="px-2.5 py-1.5 text-xs border border-slate-700/90 rounded-md bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
                          >
                            {isAdmin && (
                              <option value="amtswehrfuehrer">Inhaber</option>
                            )}
                            <option value="gemeindewehrfuehrer">Gemeindewehrführer</option>
                            <option value="stv_gemeindewehrfuehrer">
                              Stv. Gemeindewehrführer
                            </option>
                            <option value="ortswehrfuehrer">Ortswehrführer</option>
                            <option value="stv_ortswehrfuehrer">Stv. Ortswehrführer</option>
                            <option value="wehrfuehrer">Wehrführung (Allgemein)</option>
                            <option value="einsatzkraft">Einsatzkraft</option>
                          </select>
                        ) : (
                          <span
                            className={
                              u.role === 'amtswehrfuehrer'
                                ? 'text-sky-400 font-semibold'
                                : isBrigadeLeaderRole(u.role)
                                  ? 'text-blue-300 font-medium'
                                  : 'text-slate-200'
                            }
                          >
                            {rowId.roleLabel}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {managed ? (
                          <span
                            className={
                              managed.status === 'active'
                                ? 'text-xs font-semibold text-emerald-400'
                                : 'text-xs font-semibold text-red-400'
                            }
                          >
                            {managed.status === 'active' ? 'Aktiv freigeschaltet' : 'Gesperrt'}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Amtsangehörig</span>
                        )}
                      </td>

                      {(isAdmin || isLeader) && (
                        <td className="py-3.5 px-5 text-right">
                          {canEditRow && managed ? (
                            <button
                              type="button"
                              disabled={savingUid === u.uid}
                              onClick={() => void handleToggleStatus(managed)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#080e1d] border border-slate-700/80 rounded-md hover:bg-[#121d38] text-slate-200 transition-colors whitespace-nowrap"
                            >
                              {managed.status === 'active' ? (
                                <>
                                  <UserX className="w-3.5 h-3.5 text-red-400" />
                                  Sperren
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                                  Freischalten
                                </>
                              )}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
