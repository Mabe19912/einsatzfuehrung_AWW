import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  MessageSquare,
  Search,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_TENANT_ID } from '../data/tenants';
import { getBrigadeById } from '../data/warnowWest';
import { getScopedOperatorIdentity } from '../lib/operatorIdentity';
import { MergedMemberPresence, formatLastSeen } from '../lib/presenceUtils';
import { TenantConfig, UserProfile } from '../types';

interface PresenceDrawerProps {
  open: boolean;
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  members: MergedMemberPresence[];
  nowMs: number;
  presenceError?: string | null;
  onClose: () => void;
  onOpenChat: () => void;
  onOpenUsers: () => void;
}

type ScopeFilter = 'amt' | 'own';
type StatusFilter = 'all' | 'online' | 'offline';

export const PresenceDrawer: React.FC<PresenceDrawerProps> = ({
  open,
  currentUser,
  activeTenant,
  members,
  nowMs,
  presenceError,
  onClose,
  onOpenChat,
  onOpenUsers,
}) => {
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('amt');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const isWarnowWest = activeTenant.id === DEFAULT_TENANT_ID;
  const ownBrigade = getBrigadeById(currentUser.brigadeId);
  const ownUnitLabel =
    currentUser.departmentName || (isWarnowWest ? ownBrigade.shortName : activeTenant.shortName);
  const canFilterOwnUnit = isWarnowWest || Boolean(currentUser.departmentName);

  const getMemberUnitLabel = (m: MergedMemberPresence) =>
    m.departmentName || (isWarnowWest ? getBrigadeById(m.brigadeId).name : activeTenant.name);

  const isMemberInOwnUnit = (m: MergedMemberPresence) => {
    if (isWarnowWest) return m.brigadeId === currentUser.brigadeId;
    if (currentUser.departmentName) return m.departmentName === currentUser.departmentName;
    return true;
  };

  const scopedMembers = useMemo(() => {
    if (scopeFilter === 'own' && canFilterOwnUnit) {
      return members.filter((m) => isMemberInOwnUnit(m));
    }
    return members;
  }, [members, scopeFilter, canFilterOwnUnit, isWarnowWest, currentUser.brigadeId, currentUser.departmentName]);

  const counts = useMemo(() => {
    let online = 0;
    let offline = 0;
    for (const m of scopedMembers) {
      if (m.isOnline) online += 1;
      else offline += 1;
    }
    return { total: scopedMembers.length, online, offline };
  }, [scopedMembers]);

  const ownBrigadeOnlineCount = useMemo(
    () => members.filter((m) => isMemberInOwnUnit(m) && m.isOnline).length,
    [members, isWarnowWest, currentUser.brigadeId, currentUser.departmentName]
  );

  const amtOnlineCount = useMemo(
    () => members.filter((m) => m.isOnline).length,
    [members]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedMembers.filter((m) => {
      if (statusFilter === 'online' && !m.isOnline) return false;
      if (statusFilter === 'offline' && m.isOnline) return false;
      if (!q) return true;
      const id = getScopedOperatorIdentity(m, activeTenant);
      return (
        id.displayName.toLowerCase().includes(q) ||
        id.rank.toLowerCase().includes(q) ||
        id.unitLabel.toLowerCase().includes(q) ||
        id.roleLabel.toLowerCase().includes(q)
      );
    });
  }, [scopedMembers, statusFilter, searchTerm, activeTenant]);

  const onlineMembers = useMemo(() => filtered.filter((m) => m.isOnline), [filtered]);
  const offlineMembers = useMemo(() => filtered.filter((m) => !m.isOnline), [filtered]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-label="Anwesenheit Online und Offline">
      <div
        className="flex-1 bg-black/55"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="w-full max-w-[430px] h-full bg-[#080e1d] border-l border-slate-800 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/90 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                Anwesenheit · Online / Offline
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 truncate font-mono-tabular">
              {activeTenant.name} · {counts.online} online · {counts.offline} offline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Anwesenheitsliste schließen"
            className="p-1.5 text-slate-400 hover:text-white rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scope & Status Controls */}
        <div className="p-4 border-b border-slate-800/80 bg-[#070d1d] space-y-3">
          {/* Scope Toggle: Gesamtes Amt vs. Meine Wehr */}
          {canFilterOwnUnit && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#050914] border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setScopeFilter('amt')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                  scopeFilter === 'amt'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>Gesamtes Amt</span>
                <span className="font-mono-tabular text-[11px] opacity-85">({amtOnlineCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('own')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 truncate ${
                  scopeFilter === 'own'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span className="truncate">Meine Wehr ({ownUnitLabel})</span>
                <span className="font-mono-tabular text-[11px] opacity-85 shrink-0">
                  ({ownBrigadeOnlineCount})
                </span>
              </button>
            </div>
          )}

          {/* Status Filter + Search */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: `Alle (${counts.total})` },
                  { id: 'online', label: `Online (${counts.online})` },
                  { id: 'offline', label: `Offline (${counts.offline})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap font-mono-tabular ${
                    statusFilter === tab.id
                      ? 'bg-[#121d38] text-white border border-slate-700'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Name, Dienstgrad oder Feuerwehr suchen..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-700/90 rounded-lg bg-[#050914] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Presence Error Notice */}
        {presenceError && (
          <div className="px-4 py-2 bg-red-950/60 border-b border-red-500/40 text-xs text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span className="truncate">{presenceError}</span>
          </div>
        )}

        {/* Member Lists */}
        <div className="flex-1 overflow-y-auto bg-[#050914]/60 divide-y divide-slate-800/80">
          {filtered.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <Users className="w-6 h-6 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">
                Keine Mitglieder in dieser Ansicht
              </div>
              <p className="text-xs text-slate-500">
                Sobald sich weitere Mitglieder anmelden, erscheinen sie hier automatisch in Echtzeit.
              </p>
            </div>
          ) : (
            <>
              {/* Online Group */}
              {onlineMembers.length > 0 && (
                <div>
                  <div className="px-4 py-2 bg-[#070d1d] border-b border-slate-800/80 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      Online · Aktiv verbunden
                    </span>
                    <span className="font-mono-tabular text-[11px] font-semibold text-emerald-400">
                      {onlineMembers.length}
                    </span>
                  </div>
                  <ul className="divide-y divide-slate-800/70">
                    {onlineMembers.map((m) => {
                      const isSelf = m.uid === currentUser.uid;
                      const isSameBrigade = isMemberInOwnUnit(m);
                      const id = getScopedOperatorIdentity(m, activeTenant);
                      return (
                        <li
                          key={m.uid}
                          className="px-4 py-3 hover:bg-[#0d162c] transition-colors flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="text-sm font-semibold text-white truncate">
                                {id.displayName}
                              </span>
                              {isSelf && (
                                <span className="text-[11px] text-sky-400 font-medium shrink-0">
                                  (Sie)
                                </span>
                              )}
                            </div>
                            {!id.isMaskedForTenant && (
                              <div className="text-xs text-slate-400 mt-0.5 pl-4 truncate">
                                <span className={isSameBrigade ? 'text-slate-200 font-medium' : ''}>
                                  {id.unitLabel}
                                </span>
                                <span aria-hidden="true"> · </span>
                                <span>{id.rank}</span>
                              </div>
                            )}
                            {m.activeSection && (
                              <div className="text-[11px] text-sky-400/90 mt-0.5 pl-4 truncate">
                                Ansicht: {m.activeSection}
                              </div>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-400 whitespace-nowrap shrink-0 mt-0.5">
                            Online
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Offline Group */}
              {offlineMembers.length > 0 && (
                <div>
                  <div className="px-4 py-2 bg-[#070d1d] border-b border-slate-800/80 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Offline · Derzeit nicht angemeldet
                    </span>
                    <span className="font-mono-tabular text-[11px] font-semibold text-slate-400">
                      {offlineMembers.length}
                    </span>
                  </div>
                  <ul className="divide-y divide-slate-800/70">
                    {offlineMembers.map((m) => {
                      const isSameBrigade = isMemberInOwnUnit(m);
                      const id = getScopedOperatorIdentity(m, activeTenant);
                      return (
                        <li
                          key={m.uid}
                          className="px-4 py-3 hover:bg-[#0d162c] transition-colors flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full bg-slate-600 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="text-sm font-medium text-slate-300 truncate">
                                {id.displayName}
                              </span>
                            </div>
                            {!id.isMaskedForTenant && (
                              <div className="text-xs text-slate-500 mt-0.5 pl-4 truncate">
                                <span className={isSameBrigade ? 'text-slate-300' : ''}>
                                  {id.unitLabel}
                                </span>
                                <span aria-hidden="true"> · </span>
                                <span>{id.rank}</span>
                              </div>
                            )}
                            <div className="text-[11px] text-slate-500 mt-0.5 pl-4 font-mono-tabular">
                              {formatLastSeen(m.lastSeenMs, false, m.hasLoggedIn, nowMs)}
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0 mt-0.5">
                            Offline
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-slate-800/90 bg-[#070d1d] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenChat();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#0b1224] border border-slate-700/80 hover:bg-[#121d38] rounded-lg transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            Einsatz-Chat
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenUsers();
            }}
            className="px-3 py-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap"
          >
            Alle Benutzer anzeigen
          </button>
        </div>
      </aside>
    </div>
  );
};
