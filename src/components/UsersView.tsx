import React, { useEffect, useState } from 'react';
import { KeyRound, Save, Search, Shield, UserCheck, UserX } from 'lucide-react';
import {
  BRIGADES,
  DESIGNATED_ADMIN_NAME,
  FIRE_RANKS,
  ROLE_LABELS,
  getBrigadeById,
  isBrigadeLeaderRole,
  isDesignatedMartinBehrens,
} from '../data/warnowWest';
import {
  getPrivateContact,
  mapAuthErrorToGerman,
  requestPasswordReset,
  savePrivateContact,
  updateUserProfileRecord,
} from '../lib/firestoreService';
import { BrigadeId, UserProfile, UserRole } from '../types';

interface UsersViewProps {
  currentUser: UserProfile;
  currentEmail: string;
  users: UserProfile[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onProfileUpdated: () => Promise<void>;
}

export const UsersView: React.FC<UsersViewProps> = ({
  currentUser,
  currentEmail,
  users,
  loading,
  onRefresh,
  onProfileUpdated,
}) => {
  const isAdmin = currentUser.role === 'amtswehrfuehrer';
  const isLeader = isBrigadeLeaderRole(currentUser.role);

  const [searchTerm, setSearchTerm] = useState('');
  const [brigadeFilter, setBrigadeFilter] = useState<string>('all');
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [sendingReset, setSendingReset] = useState(false);

  // Personal Profile & isolated private PII
  const [myName, setMyName] = useState(currentUser.displayName);
  const [myRank, setMyRank] = useState(currentUser.rank);
  const [myPhone, setMyPhone] = useState('');
  const [savingSelf, setSavingSelf] = useState(false);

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

  const filteredUsers = users.filter((u) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      u.displayName.toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      u.rank.toLowerCase().includes(q) ||
      getBrigadeById(u.brigadeId).name.toLowerCase().includes(q);
    const matchesBrigade = brigadeFilter === 'all' || u.brigadeId === brigadeFilter;
    return matchesSearch && matchesBrigade;
  });

  const fieldClass =
    'w-full px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Benutzerverwaltung & Rollen
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Zugriffsrechte für Administrator ({DESIGNATED_ADMIN_NAME}, FF Stäbelow),
            Wehrführungen und Einsatzkräfte im Amt Warnow-West.
          </p>
        </div>
        <div className="text-xs font-medium text-sky-400">
          {isAdmin
            ? 'Amtsweiter Zugriff · Alle 7 Ortsfeuerwehren'
            : `Zuständigkeit · ${getBrigadeById(currentUser.brigadeId).name}`}
        </div>
      </div>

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
              {currentUser.username && (
                <>
                  <span className="font-mono-tabular font-semibold text-sky-300">
                    @{currentUser.username}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{getBrigadeById(currentUser.brigadeId).name}</span>
              <span aria-hidden="true">·</span>
              <span className={isAdmin ? 'text-sky-400 font-semibold' : 'text-slate-300'}>
                {ROLE_LABELS[currentUser.role]}
              </span>
              {currentEmail && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Reset-E-Mail: {currentEmail}</span>
                </>
              )}
            </p>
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

      {/* Member Directory & RBAC Table */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Name, Benutzername, Dienstgrad oder Wehr suchen..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          {isAdmin && (
            <select
              value={brigadeFilter}
              onChange={(e) => setBrigadeFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Alle Wehren im Amt Warnow-West</option>
              {BRIGADES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-11 bg-slate-800/60 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Keine registrierten Einsatzkräfte für diese Auswahl gefunden.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080e1d] text-xs font-semibold text-slate-400">
                  <th className="py-3 px-5">Name, Benutzername & Dienstgrad</th>
                  <th className="py-3 px-4">Ortsfeuerwehr</th>
                  <th className="py-3 px-4">Funktion / Rolle</th>
                  <th className="py-3 px-4">Status</th>
                  {(isAdmin || isLeader) && <th className="py-3 px-5 text-right">Aktion</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {filteredUsers.map((u) => {
                  const isDesignatedAdmin = isDesignatedMartinBehrens(u.displayName, u.username);
                  const canEditRow =
                    u.uid !== currentUser.uid &&
                    (isAdmin ||
                      (isLeader &&
                        u.brigadeId === currentUser.brigadeId &&
                        u.role !== 'amtswehrfuehrer'));

                  return (
                    <tr key={u.uid} className="hover:bg-[#101a31] transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-white flex items-center gap-2">
                          <span>{u.displayName}</span>
                          {isDesignatedAdmin && (
                            <Shield
                              className="w-3.5 h-3.5 text-sky-400 shrink-0"
                              aria-label="Administrator"
                            />
                          )}
                          {u.uid === currentUser.uid && (
                            <span className="text-xs font-normal text-slate-400">(Sie)</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-x-2">
                          {u.username && (
                            <>
                              <span className="font-mono-tabular text-sky-300">@{u.username}</span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{u.rank}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {isAdmin && u.uid !== currentUser.uid ? (
                          <select
                            disabled={savingUid === u.uid}
                            value={u.brigadeId}
                            onChange={(e) =>
                              void handleBrigadeChange(u, e.target.value as BrigadeId)
                            }
                            className="px-2.5 py-1.5 text-xs border border-slate-700/90 rounded-md bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
                          >
                            {BRIGADES.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-200">{getBrigadeById(u.brigadeId).name}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {canEditRow ? (
                          <select
                            disabled={savingUid === u.uid}
                            value={u.role}
                            onChange={(e) => void handleRoleChange(u, e.target.value as UserRole)}
                            className="px-2.5 py-1.5 text-xs border border-slate-700/90 rounded-md bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
                          >
                            {isAdmin && (
                              <option value="amtswehrfuehrer">Amtswehrführung (Admin)</option>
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
                            {ROLE_LABELS[u.role]}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={
                            u.status === 'active'
                              ? 'text-xs font-semibold text-emerald-400'
                              : 'text-xs font-semibold text-red-400'
                          }
                        >
                          {u.status === 'active' ? 'Aktiv freigeschaltet' : 'Gesperrt'}
                        </span>
                      </td>

                      {(isAdmin || isLeader) && (
                        <td className="py-3.5 px-5 text-right">
                          {canEditRow ? (
                            <button
                              type="button"
                              disabled={savingUid === u.uid}
                              onClick={() => void handleToggleStatus(u)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#080e1d] border border-slate-700/80 rounded-md hover:bg-[#121d38] text-slate-200 transition-colors whitespace-nowrap"
                            >
                              {u.status === 'active' ? (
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
