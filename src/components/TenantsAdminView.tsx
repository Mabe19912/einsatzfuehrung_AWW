import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Edit3,
  Eye,
  Lock,
  MapPin,
  Plus,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  DEFAULT_TENANT_ID,
  PREPARED_TENANTS,
  TENANT_STATUS_META,
  TENANT_TYPE_LABELS,
} from '../data/tenants';
import { deleteCustomTenant, sanitizeTenantId, saveTenantConfig } from '../lib/firestoreService';
import { TenantConfig, TenantStatus, TenantType, UserProfile } from '../types';
import { PageHeader } from './PageHeader';

interface TenantsAdminViewProps {
  currentUser: UserProfile;
  tenants: TenantConfig[];
  activeTenantId: string;
  loading: boolean;
  onSelectPreviewTenant: (tenant: TenantConfig, jumpTo?: 'dashboard' | 'map') => void;
  onRefreshTenants: () => Promise<void>;
}

type FilterMode = 'all' | 'active' | 'prepared' | 'locked' | 'amt' | 'kommune';

interface TenantFormState {
  id: string;
  name: string;
  shortName: string;
  type: TenantType;
  status: TenantStatus;
  publicOnLogin: boolean;
  seat: string;
  address: string;
  regionLabel: string;
  centerLat: string;
  centerLng: string;
  defaultZoom: string;
  radioPrefix: string;
  brigadeCount: string;
  municipalitiesText: string;
  keyRisksText: string;
  crestUrl: string;
  contactPerson: string;
  notes: string;
}

const EMPTY_FORM: TenantFormState = {
  id: '',
  name: '',
  shortName: '',
  type: 'amt',
  status: 'prepared',
  publicOnLogin: false,
  seat: '',
  address: '',
  regionLabel: '',
  centerLat: '54.0500',
  centerLng: '12.1000',
  defaultZoom: '11',
  radioPrefix: 'Florian',
  brigadeCount: '4',
  municipalitiesText: '',
  keyRisksText: '',
  crestUrl: '',
  contactPerson: '',
  notes: '',
};

const BUILTIN_IDS = new Set(PREPARED_TENANTS.map((t) => t.id));

function tenantToForm(t: TenantConfig): TenantFormState {
  return {
    id: t.id,
    name: t.name,
    shortName: t.shortName,
    type: t.type,
    status: t.status,
    publicOnLogin: t.publicOnLogin,
    seat: t.seat,
    address: t.address,
    regionLabel: t.regionLabel,
    centerLat: String(t.centerLat),
    centerLng: String(t.centerLng),
    defaultZoom: String(t.defaultZoom),
    radioPrefix: t.radioPrefix,
    brigadeCount: String(t.brigadeCount),
    municipalitiesText: t.municipalities.join(', '),
    keyRisksText: t.keyRisks.join(', '),
    crestUrl: t.crestUrl,
    contactPerson: t.contactPerson,
    notes: t.notes,
  };
}

export const TenantsAdminView: React.FC<TenantsAdminViewProps> = ({
  currentUser,
  tenants,
  activeTenantId,
  loading,
  onSelectPreviewTenant,
  onRefreshTenants,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Modal state for creating or editing an Amt / Kommune
  const [modalOpen, setModalOpen] = useState(false);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [form, setForm] = useState<TenantFormState>(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);

  const stats = useMemo(() => {
    const activeCount = tenants.filter((t) => t.status === 'active').length;
    const preparedCount = tenants.filter((t) => t.status === 'prepared').length;
    const lockedCount = tenants.filter((t) => t.status === 'locked').length;
    const totalBrigades = tenants.reduce((sum, t) => sum + (t.brigadeCount || 0), 0);
    return { activeCount, preparedCount, lockedCount, totalBrigades };
  }, [tenants]);

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tenants.filter((t) => {
      if (filterMode === 'active' && t.status !== 'active') return false;
      if (filterMode === 'prepared' && t.status !== 'prepared') return false;
      if (filterMode === 'locked' && t.status !== 'locked') return false;
      if (filterMode === 'amt' && t.type !== 'amt') return false;
      if (filterMode === 'kommune' && t.type === 'amt') return false;

      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.seat.toLowerCase().includes(q) ||
        t.regionLabel.toLowerCase().includes(q) ||
        t.municipalities.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [tenants, searchQuery, filterMode]);

  const handleToggleRelease = async (tenant: TenantConfig) => {
    if (tenant.id === DEFAULT_TENANT_ID && tenant.status === 'active') {
      setFeedback({
        type: 'error',
        text: 'Amt Warnow-West ist der aktive Referenzmandant und bleibt freigegeben.',
      });
      return;
    }

    const nextStatus: TenantStatus = tenant.status === 'active' ? 'prepared' : 'active';
    setBusyId(tenant.id);
    setFeedback(null);
    try {
      await saveTenantConfig(currentUser.uid, {
        ...tenant,
        status: nextStatus,
        publicOnLogin: nextStatus === 'active',
      });
      await onRefreshTenants();
      setFeedback({
        type: 'success',
        text:
          nextStatus === 'active'
            ? `${tenant.name} wurde freigegeben und erscheint jetzt auf der Start- und Anmeldeseite.`
            : `${tenant.name} wurde wieder in den internen Vorbereitungsmodus (nur Inhaber) versetzt.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Status konnte nicht gespeichert werden.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleLockTenant = async (tenant: TenantConfig) => {
    if (tenant.id === DEFAULT_TENANT_ID) return;
    const nextStatus: TenantStatus = tenant.status === 'locked' ? 'prepared' : 'locked';
    setBusyId(tenant.id);
    setFeedback(null);
    try {
      await saveTenantConfig(currentUser.uid, {
        ...tenant,
        status: nextStatus,
        publicOnLogin: false,
      });
      await onRefreshTenants();
      setFeedback({
        type: 'success',
        text:
          nextStatus === 'locked'
            ? `${tenant.name} wurde gesperrt.`
            : `${tenant.name} ist wieder im Vorbereitungsstatus.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Aktion fehlgeschlagen.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteTenant = async (tenant: TenantConfig) => {
    if (tenant.id === DEFAULT_TENANT_ID || BUILTIN_IDS.has(tenant.id)) return;
    setBusyId(tenant.id);
    setFeedback(null);
    try {
      await deleteCustomTenant(tenant.id);
      await onRefreshTenants();
      setFeedback({
        type: 'success',
        text: `${tenant.name} wurde entfernt.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Eintrag konnte nicht gelöscht werden.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyDirectLink = async (tenantId: string) => {
    const url = `${window.location.origin}${window.location.pathname}?amt=${encodeURIComponent(
      tenantId
    )}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(tenantId);
      window.setTimeout(() => setCopiedId((prev) => (prev === tenantId ? null : prev)), 2000);
    } catch {
      setFeedback({ type: 'error', text: `Direktlink: ${url}` });
    }
  };

  const openCreateModal = () => {
    setIsEditingExisting(false);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (tenant: TenantConfig) => {
    setIsEditingExisting(true);
    setForm(tenantToForm(tenant));
    setModalOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    setFeedback(null);
    try {
      const safeId = isEditingExisting
        ? form.id
        : sanitizeTenantId(form.id.trim() || form.name.trim());
      if (safeId.length < 2) {
        throw new Error('Bitte geben Sie einen gültigen Namen oder eine Kennung an.');
      }

      const municipalities = form.municipalitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const keyRisks = form.keyRisksText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload: TenantConfig = {
        id: safeId,
        name: form.name.trim(),
        shortName: (form.shortName || form.name).trim(),
        type: form.type,
        status: form.id === DEFAULT_TENANT_ID ? 'active' : form.status,
        publicOnLogin: form.id === DEFAULT_TENANT_ID ? true : form.status === 'active',
        seat: form.seat.trim() || form.name.trim(),
        address: form.address.trim(),
        regionLabel: form.regionLabel.trim() || TENANT_TYPE_LABELS[form.type],
        centerLat: Number(form.centerLat) || 54.05,
        centerLng: Number(form.centerLng) || 12.1,
        defaultZoom: Number(form.defaultZoom) || 11,
        radioPrefix: form.radioPrefix.trim() || 'Florian',
        brigadeCount: Number(form.brigadeCount) || Math.max(1, municipalities.length),
        municipalities,
        keyRisks,
        crestUrl: form.crestUrl.trim(),
        contactPerson: form.contactPerson.trim(),
        notes: form.notes.trim(),
      };

      await saveTenantConfig(currentUser.uid, payload);
      await onRefreshTenants();
      setModalOpen(false);
      setFeedback({
        type: 'success',
        text: isEditingExisting
          ? `${payload.name} wurde aktualisiert.`
          : `${payload.name} wurde angelegt (${TENANT_STATUS_META[payload.status].shortLabel}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Speichern fehlgeschlagen.',
      });
    } finally {
      setSavingForm(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Inhaber-Steuerung · Einsatzführung Online"
        title="Ämter & Freigaben"
        subtitle="Verwalten Sie alle Ämter, Städte und Gemeinden. Nur explizit freigegebene Bereiche erscheinen auf der Anmeldeseite."
        guideSteps={[
          {
            title: 'Bereich prüfen (Vorschau)',
            detail: 'Öffnen Sie jedes vorbereitete Amt in der Inhaber-Vorschau, um Karte, Hydranten und Daten vorab zu prüfen.',
          },
          {
            title: 'Gezielt freigeben',
            detail: 'Mit „Freigeben“ wird das Amt öffentlich auf der Anmeldeseite auswählbar; mit „Sperren“ bleibt es intern.',
          },
          {
            title: 'Weitere Kommunen anlegen',
            detail: 'Über „Neues Amt / Kommune“ ergänzen Sie jederzeit zusätzliche Mandanten mit eigenem Kartenmittelpunkt.',
          },
        ]}
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Neues Amt / Kommune
          </button>
        }
      />

      {feedback && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs sm:text-sm flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/40 border-red-500/40 text-red-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-white shrink-0"
            aria-label="Hinweis schließen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4-Column Flat KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-[#0b1224] border border-slate-800/90 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Öffentlich freigegeben</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono-tabular text-emerald-400">
              {stats.activeCount}
            </span>
            <span className="text-xs text-slate-400">auf Startseite aktiv</span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Im Hintergrund vorbereitet</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono-tabular text-sky-400">
              {stats.preparedCount}
            </span>
            <span className="text-xs text-slate-400">nur für Inhaber sichtbar</span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Gesperrt / Pausiert</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono-tabular text-amber-400">
              {stats.lockedCount}
            </span>
            <span className="text-xs text-slate-400">inaktiv</span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Vorbereitete Wehren / Orte</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono-tabular text-white">
              {stats.totalBrigades}
            </span>
            <span className="text-xs text-slate-400">über {tenants.length} Bereiche</span>
          </div>
        </div>
      </section>

      {/* Search & Filter Controls */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-800/90 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Nach Amt, Stadt, Gemeinde oder Sitz suchen..."
              className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#050914] border border-slate-800 rounded-lg">
            {(
              [
                ['all', `Alle (${tenants.length})`],
                ['active', `Freigegeben (${stats.activeCount})`],
                ['prepared', `Vorbereitet (${stats.preparedCount})`],
                ['locked', `Gesperrt (${stats.lockedCount})`],
                ['amt', 'Ämter'],
                ['kommune', 'Städte & Gemeinden'],
              ] as [FilterMode, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterMode(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  filterMode === key
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading && tenants.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Mandanten-Katalog wird geladen...
          </div>
        ) : filteredTenants.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Keine Ämter oder Kommunen für diese Filterauswahl gefunden.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080e1d] text-xs font-semibold text-slate-400">
                  <th className="py-3 px-5">Amt / Kommune</th>
                  <th className="py-3 px-4">Typ &amp; Sitz</th>
                  <th className="py-3 px-4">Gemeinden / Wehren</th>
                  <th className="py-3 px-4">Freigabe-Status</th>
                  <th className="py-3 px-5 text-right">Aktionen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {filteredTenants.map((t) => {
                  const statusMeta = TENANT_STATUS_META[t.status];
                  const isBusy = busyId === t.id;
                  const isCurrentPreview = activeTenantId === t.id;
                  const isDefault = t.id === DEFAULT_TENANT_ID;
                  const isCustom = !BUILTIN_IDS.has(t.id);

                  return (
                    <tr
                      key={t.id}
                      className={`transition-colors ${
                        isCurrentPreview ? 'bg-blue-950/25' : 'hover:bg-[#101a31]'
                      }`}
                    >
                      <td className="py-3.5 px-5 align-top">
                        <div className="flex items-start gap-3 min-w-[210px]">
                          {t.crestUrl ? (
                            <img
                              src={t.crestUrl}
                              alt={`Wappen ${t.name}`}
                              referrerPolicy="no-referrer"
                              className="w-8 h-9 object-contain shrink-0 mt-0.5"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-[#080e1d] border border-slate-700/80 flex items-center justify-center shrink-0 mt-0.5">
                              <Building2 className="w-4 h-4 text-slate-400" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-white flex items-center gap-2">
                              <span>{t.name}</span>
                              {isCurrentPreview && (
                                <span className="text-[11px] font-medium text-sky-400">
                                  · Aktive Ansicht
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {t.regionLabel || TENANT_TYPE_LABELS[t.type]}
                              {t.contactPerson ? ` · ${t.contactPerson}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-xs text-slate-300 whitespace-nowrap">
                        <div className="font-medium text-slate-200">{TENANT_TYPE_LABELS[t.type]}</div>
                        <div className="text-slate-400 mt-0.5">{t.seat}</div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-xs text-slate-400 max-w-xs">
                        <div className="font-mono-tabular font-semibold text-slate-200">
                          {t.brigadeCount} {t.brigadeCount === 1 ? 'Wehr / Ort' : 'Wehren / Orte'}
                        </div>
                        <div className="truncate mt-0.5" title={t.municipalities.join(', ')}>
                          {t.municipalities.slice(0, 4).join(', ')}
                          {t.municipalities.length > 4
                            ? ` +${t.municipalities.length - 4} weitere`
                            : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-xs whitespace-nowrap">
                        <div className={`font-semibold ${statusMeta.textClass}`}>
                          {statusMeta.label}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {t.status === 'active' && t.publicOnLogin
                            ? 'Auf Start- & Anmeldeseite sichtbar'
                            : 'Für Dritte unsichtbar'}
                        </div>
                      </td>

                      <td className="py-3.5 px-5 align-top text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectPreviewTenant(t, 'dashboard')}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#080e1d] border border-slate-700/80 hover:bg-[#121d38] rounded-md transition-colors whitespace-nowrap"
                            title="Als Inhaber in diese Ansicht wechseln"
                          >
                            <Eye className="w-3.5 h-3.5 text-sky-400" />
                            Ansicht
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectPreviewTenant(t, 'map')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#080e1d] border border-slate-700/80 hover:bg-[#121d38] rounded-md transition-colors whitespace-nowrap"
                            title="Lagekarte auf dieses Gebiet zentrieren"
                          >
                            <MapPin className="w-3.5 h-3.5 text-sky-400" />
                            Karte
                          </button>

                          {!isDefault && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleRelease(t)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap disabled:opacity-60 ${
                                t.status === 'active'
                                  ? 'bg-[#080e1d] text-amber-300 border border-amber-500/40 hover:bg-amber-950/30'
                                  : 'bg-blue-600 text-white hover:bg-blue-500'
                              }`}
                            >
                              {t.status === 'active' ? (
                                <>
                                  <Lock className="w-3.5 h-3.5" />
                                  Zurückziehen
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3.5 h-3.5" />
                                  Freigeben
                                </>
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void handleCopyDirectLink(t.id)}
                            className="p-1.5 text-slate-400 hover:text-white bg-[#080e1d] border border-slate-700/80 rounded-md transition-colors"
                            title="Direktlink für dieses Amt kopieren"
                          >
                            {copiedId === t.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(t)}
                            className="p-1.5 text-slate-400 hover:text-white bg-[#080e1d] border border-slate-700/80 rounded-md transition-colors"
                            title="Stammdaten bearbeiten"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {!isDefault && t.status !== 'active' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleLockTenant(t)}
                              className="px-2 py-1.5 text-xs text-slate-400 hover:text-amber-300 bg-[#080e1d] border border-slate-700/80 rounded-md transition-colors whitespace-nowrap"
                              title={t.status === 'locked' ? 'Sperre aufheben' : 'Dauerhaft sperren'}
                            >
                              {t.status === 'locked' ? 'Entsperren' : 'Sperren'}
                            </button>
                          )}

                          {isCustom && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteTenant(t)}
                              className="p-1.5 text-slate-500 hover:text-red-400 bg-[#080e1d] border border-slate-700/80 rounded-md transition-colors"
                              title="Eigenen Eintrag löschen"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1224] border border-slate-800 rounded-xl max-w-2xl w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {isEditingExisting ? `${form.name} bearbeiten` : 'Neues Amt / Kommune anlegen'}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Konfigurieren Sie Gebiet, Gemeinden, Kartenmittelpunkt und Freigabe-Status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
                aria-label="Dialog schließen"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Name des Amtes / der Kommune
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="z. B. Amt Bad Doberan-Land"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Kurzname (Navigation)
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={form.shortName}
                    onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                    placeholder="z. B. Bad Doberan-Land"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Typ</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as TenantType })}
                    className={inputClass}
                  >
                    <option value="amt">Amt</option>
                    <option value="stadt">Amtsfreie Stadt</option>
                    <option value="gemeinde">Amtsfreie Gemeinde</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Freigabe-Status
                  </label>
                  <select
                    value={form.status}
                    disabled={form.id === DEFAULT_TENANT_ID}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as TenantStatus,
                        publicOnLogin: e.target.value === 'active',
                      })
                    }
                    className={`${inputClass} disabled:opacity-70`}
                  >
                    <option value="prepared">Vorbereitet (Nur Inhaber)</option>
                    <option value="active">Freigegeben (Öffentlich)</option>
                    <option value="locked">Gesperrt</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Sitz / Hauptort
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={form.seat}
                    onChange={(e) => setForm({ ...form, seat: e.target.value })}
                    placeholder="z. B. Kritzmow"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Karten-Breitengrad (Lat)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={form.centerLat}
                    onChange={(e) => setForm({ ...form, centerLat: e.target.value })}
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Karten-Längengrad (Lng)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={form.centerLng}
                    onChange={(e) => setForm({ ...form, centerLng: e.target.value })}
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Anzahl Wehren / Orte
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={form.brigadeCount}
                    onChange={(e) => setForm({ ...form, brigadeCount: e.target.value })}
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Ansprechpartner / Wehrleitung (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                    placeholder="Name & Funktion"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Anschrift Verwaltung / Gerätehaus
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Straße, PLZ Ort"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Zugehörige Gemeinden / Ortsteile (kommagetrennt)
                </label>
                <input
                  type="text"
                  value={form.municipalitiesText}
                  onChange={(e) => setForm({ ...form, municipalitiesText: e.target.value })}
                  placeholder="z. B. Broderstorf, Poppendorf, Roggentin, Thulendorf"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Einsatzschwerpunkte (kommagetrennt)
                </label>
                <input
                  type="text"
                  value={form.keyRisksText}
                  onChange={(e) => setForm({ ...form, keyRisksText: e.target.value })}
                  placeholder="z. B. BAB A20, B105, Gewerbegebiet, Waldflächen"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Interne Inhaber-Notiz
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Status der Abstimmung, geplanter Starttermin, Besonderheiten..."
                  className={inputClass}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  {savingForm ? 'Wird gespeichert...' : 'Speichern'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
