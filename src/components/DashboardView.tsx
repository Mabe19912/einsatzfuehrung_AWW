import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Database,
  FilePlus2,
  GitBranch,
  Map as MapIcon,
  Plus,
  Radio,
  Trash2,
} from 'lucide-react';
import {
  INCIDENT_STATUS_META,
  REGIONAL_HIGHLIGHTS,
  getBrigadeById,
  getGermanWeekNumber,
  isBrigadeLeaderRole,
} from '../data/warnowWest';
import { createAnnouncement, deleteAnnouncement } from '../lib/firestoreService';
import { buildBoundMarkersMap, getVehiclePrimaryTitle } from '../lib/vehicleBinding';
import {
  Announcement,
  AnnouncementCategory,
  AnnouncementPriority,
  AppSection,
  BrigadeId,
  CommandOrder,
  CommandStructureItem,
  IncidentReport,
  MapDrawing,
  TacticalMarker,
  TenantConfig,
  UserProfile,
  Vehicle,
  WorkScope,
} from '../types';
import { DEFAULT_TENANT_ID, TENANT_TYPE_LABELS } from '../data/tenants';
import { RegionalStatusPanel } from './RegionalStatusPanel';

interface DashboardViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  workMode: WorkScope;
  activeBrigadeId: BrigadeId;
  incidents: IncidentReport[];
  vehicles: Vehicle[];
  markers: TacticalMarker[];
  drawings: MapDrawing[];
  announcements: Announcement[];
  commandStructures?: CommandStructureItem[];
  commandOrders?: CommandOrder[];
  baselineSeeded: boolean;
  seeding: boolean;
  onSeedBaseline: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNavigate: (section: AppSection) => void;
  onOpenNewIncident: () => void;
  onJumpToHotspot: (hotspotId: string) => void;
  onFocusCoordinates: (lat: number, lng: number, zoom?: number) => void;
  onOpenIncidentOnMap: (incident: IncidentReport) => void;
}

const CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  einsatzinfo: 'Einsatzinfo',
  verkehr: 'Verkehr A20 / B103',
  ausbildung: 'Ausbildung',
  amt: 'Amtsmitteilung',
  warnung: 'Wetter / Warnung',
};

const PRIORITY_LABELS: Record<AnnouncementPriority, { label: string; className: string }> = {
  normal: { label: 'Hinweis', className: 'text-slate-400' },
  wichtig: { label: 'Wichtig', className: 'text-amber-400 font-semibold' },
  eilmeldung: { label: 'Eilmeldung', className: 'text-red-400 font-bold' },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  currentUser,
  activeTenant,
  workMode,
  activeBrigadeId,
  incidents,
  vehicles,
  markers,
  drawings,
  announcements,
  commandStructures = [],
  commandOrders = [],
  baselineSeeded,
  seeding,
  onSeedBaseline,
  onRefresh,
  onNavigate,
  onOpenNewIncident,
  onJumpToHotspot,
  onFocusCoordinates,
  onOpenIncidentOnMap,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [showNewNotice, setShowNewNotice] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<AnnouncementCategory>('verkehr');
  const [noticePriority, setNoticePriority] = useState<AnnouncementPriority>('normal');
  const [noticeScope, setNoticeScope] = useState<WorkScope>(workMode);
  const [savingNotice, setSavingNotice] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setNoticeScope(workMode);
  }, [workMode]);

  const formattedDate = new Intl.DateTimeFormat('de-DE', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const formattedTime = new Intl.DateTimeFormat('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(now);

  const weekNumber = getGermanWeekNumber(now);
  const activeBrigade = getBrigadeById(activeBrigadeId);

  const activeIncidents = incidents.filter((i) => i.status === 'aktiv');
  const boundMap = useMemo(() => buildBoundMarkersMap(vehicles, markers), [vehicles, markers]);
  const tenantVehicles = useMemo(
    () => vehicles.filter((v) => (v.tenantId || DEFAULT_TENANT_ID) === activeTenant.id),
    [vehicles, activeTenant.id]
  );
  const boundVehicles = useMemo(
    () => vehicles.filter((v) => boundMap.has(v.id)),
    [vehicles, boundMap]
  );
  const totalWaterLiters = useMemo(
    () => tenantVehicles.reduce((sum, v) => sum + (v.waterLiters || 0), 0),
    [tenantVehicles]
  );

  const trafficAnnouncements = announcements.filter((a) => a.category === 'verkehr');

  const sortedIncidents = [...incidents]
    .sort((a, b) => b.alarmTime.localeCompare(a.alarmTime))
    .slice(0, 5);

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (noticeTitle.trim().length < 3 || noticeBody.trim().length < 3) return;
    setSavingNotice(true);
    try {
      const targetBrigade =
        currentUser.role === 'amtswehrfuehrer' && noticeScope === 'amt'
          ? 'amt'
          : currentUser.role === 'amtswehrfuehrer'
            ? activeBrigadeId
            : currentUser.brigadeId;
      await createAnnouncement(currentUser.uid, {
        title: noticeTitle.trim(),
        body: noticeBody.trim(),
        category: noticeCategory,
        priority: noticePriority,
        brigadeId: targetBrigade,
        scope: noticeScope,
        authorName: `${currentUser.displayName} (${getBrigadeById(currentUser.brigadeId).shortName})`,
      });
      setNoticeTitle('');
      setNoticeBody('');
      setShowNewNotice(false);
      await onRefresh();
    } finally {
      setSavingNotice(false);
    }
  };

  const handleDeleteNotice = async (id: string) => {
    await deleteAnnouncement(id);
    await onRefresh();
  };

  const isAdmin = currentUser.role === 'amtswehrfuehrer';
  const isWarnowWest = activeTenant.id === DEFAULT_TENANT_ID;

  return (
    <div className="space-y-7">
      {/* Operational Command Header */}
      <section className="bg-[#0b1224] text-white border border-slate-800/90 rounded-xl p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
            {activeTenant.crestUrl ? (
              <img
                src={activeTenant.crestUrl}
                alt={`Wappen ${activeTenant.name}`}
                referrerPolicy="no-referrer"
                className="w-14 h-16 sm:w-16 sm:h-20 object-contain shrink-0 drop-shadow-lg"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#050914] border border-slate-700/80 flex items-center justify-center shrink-0 text-lg font-bold text-sky-400">
                {activeTenant.shortName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs font-medium text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{formattedDate}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-slate-300">KW {weekNumber}</span>
                <span aria-hidden="true">·</span>
                <span className="text-sky-400 font-semibold">
                  {isWarnowWest
                    ? workMode === 'amt'
                      ? `Amtsverbund ${activeTenant.name} (${activeTenant.brigadeCount} Ortsfeuerwehren)`
                      : `Autark-Modus · ${activeBrigade.name}`
                    : `${TENANT_TYPE_LABELS[activeTenant.type]} · Sitz ${activeTenant.seat} (${activeTenant.brigadeCount} Wehren/Orte)`}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {isWarnowWest
                  ? workMode === 'amt'
                    ? `Einsatzführung ${activeTenant.name}`
                    : `Einsatzführung ${activeBrigade.name}`
                  : `Einsatzführung ${activeTenant.name}`}
              </h1>
              <p className="text-sm text-slate-400 max-w-2xl">
                {activeTenant.keyRisks.length > 0
                  ? `Schwerpunkte: ${activeTenant.keyRisks.join(' · ')}`
                  : `${activeTenant.address || activeTenant.seat}`}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
            <div className="sm:text-right sm:pr-4 sm:border-r border-slate-800">
              <div className="text-xs text-slate-400">Ortszeit</div>
              <div className="text-3xl font-bold tracking-tight text-sky-400 font-mono-tabular">
                {formattedTime}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenNewIncident}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-4 h-4" />
                Einsatznotiz anlegen
              </button>
              <button
                type="button"
                onClick={() => onNavigate('fwdv100')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-100 bg-[#080e1d] hover:bg-[#121d38] border border-slate-700/90 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <GitBranch className="w-4 h-4 text-amber-400" />
                FwDV 100
              </button>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-100 bg-[#080e1d] hover:bg-[#121d38] border border-slate-700/90 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <MapIcon className="w-4 h-4 text-sky-400" />
                Lagekarte
              </button>
            </div>
          </div>
        </div>

        {/* One-time Admin Baseline Data Setup Prompt */}
        {isAdmin && !baselineSeeded && vehicles.length === 0 && (
          <div className="mt-6 pt-5 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-slate-300">
              <span className="font-semibold text-sky-400">Ersteinrichtung Amt Warnow-West:</span>{' '}
              Laden Sie einmalig realistische Stammdaten (Fahrzeuge aller 7 Wehren, A20/B103-Lagen,
              Taktische Zeichen und Gemeinde-Ansprechpartner).
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void onSeedBaseline()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Daten werden angelegt...' : 'Amt Warnow-West Stammdaten laden'}
            </button>
          </div>
        )}
      </section>

      {/* 4-Column Operational Metrics Strip (Single Flat Elevation, Hairline Dividers) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-[#0b1224] border border-slate-800/90 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Aktive Einsätze</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-3xl font-bold font-mono-tabular ${
                activeIncidents.length > 0 ? 'text-red-400' : 'text-white'
              }`}
            >
              {activeIncidents.length}
            </span>
            <span className="text-xs text-slate-400">von {incidents.length} Notizen</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('vehicles')}
          className="p-5 text-left hover:bg-[#101a31] transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">
            Fahrzeuge ({activeTenant.shortName})
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono-tabular text-emerald-400">
              {tenantVehicles.length}
            </span>
            <span className="text-xs text-slate-400">LK Rostock: {vehicles.length}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(boundVehicles.length > 0 ? 'vehicles' : 'map')}
          className={`p-5 text-left transition-colors ${
            boundVehicles.length > 0
              ? 'bg-amber-950/45 hover:bg-amber-950/65'
              : 'hover:bg-[#101a31]'
          }`}
        >
          <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            {boundVehicles.length > 0 && (
              <Radio className="w-3.5 h-3.5 text-amber-400 animate-pulse shrink-0" />
            )}
            <span className={boundVehicles.length > 0 ? 'text-amber-200 font-semibold' : ''}>
              Im Einsatz gebunden
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-3xl font-bold font-mono-tabular ${
                boundVehicles.length > 0 ? 'text-amber-400' : 'text-slate-300'
              }`}
            >
              {boundVehicles.length}
            </span>
            <span className="text-xs text-slate-400">auf Lagekarte platziert</span>
          </div>
          {boundVehicles.length > 0 && (
            <div className="mt-1.5 text-[11px] font-mono-tabular text-amber-300 truncate">
              {boundVehicles
                .slice(0, 2)
                .map((v) => v.callSign || getVehiclePrimaryTitle(v))
                .join(' · ')}
              {boundVehicles.length > 2 ? ` +${boundVehicles.length - 2}` : ''}
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('fwdv100')}
          className="p-5 text-left hover:bg-[#101a31] transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Führung (FwDV 100)</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono-tabular text-sky-400">
              {commandStructures.length}
            </span>
            <span className="text-xs text-slate-400">
              EA/BR/SK · {commandOrders.length} Befehle
            </span>
          </div>
          <div className="mt-1 text-[11px] font-mono-tabular text-slate-500 truncate">
            Löschwasser: {totalWaterLiters.toLocaleString('de-DE')} L ({activeTenant.shortName})
          </div>
        </button>
      </section>

      {/* Hourly Live Weather (Kritzmow Central) & Traffic Alerts (Amt Warnow-West) */}
      <RegionalStatusPanel
        variant="dashboard"
        localTrafficNotices={trafficAnnouncements}
        onFocusCoordinates={onFocusCoordinates}
      />

      {/* Main Two-Column Content: Aktuelles (Left 7) + Einsatzschwerpunkte Warnow-West (Right 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Aktuelles & Meldungen */}
        <section className="lg:col-span-7 bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800/90 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Aktuelles & Lagemeldungen
              </h2>
              <p className="text-xs text-slate-400">
                Verkehrshinweise (A20/B103), Dienstbetrieb und wichtige Amtsmeldungen
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewNotice((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-100 bg-[#080e1d] border border-slate-700/90 hover:bg-[#121d38] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-sky-400" />
              Meldung erfassen
            </button>
          </div>

          {showNewNotice && (
            <form
              onSubmit={handleCreateNotice}
              className="p-6 bg-[#080e1d] border-b border-slate-800/90 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Kategorie
                  </label>
                  <select
                    value={noticeCategory}
                    onChange={(e) => setNoticeCategory(e.target.value as AnnouncementCategory)}
                    className="w-full px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#0b1224] text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Priorität
                  </label>
                  <select
                    value={noticePriority}
                    onChange={(e) => setNoticePriority(e.target.value as AnnouncementPriority)}
                    className="w-full px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#0b1224] text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="normal">Hinweis</option>
                    <option value="wichtig">Wichtig</option>
                    <option value="eilmeldung">Eilmeldung</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Sichtbarkeit
                  </label>
                  <select
                    value={noticeScope}
                    onChange={(e) => setNoticeScope(e.target.value as WorkScope)}
                    className="w-full px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#0b1224] text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="amt">Amtsweit (Alle 7 Wehren)</option>
                    <option value="brigade">Nur eigene Wehr (Autark)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Titel</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="z. B. Vollsperrung L10 zwischen Lambrechtshagen und Stäbelow"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#0b1224] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Meldungstext
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={2000}
                  value={noticeBody}
                  onChange={(e) => setNoticeBody(e.target.value)}
                  placeholder="Details zu Umleitungen, Wasserversorgung, Ausbildungszeiten..."
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#0b1224] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewNotice(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  disabled={savingNotice}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  {savingNotice ? 'Wird veröffentlicht...' : 'Veröffentlichen'}
                </button>
              </div>
            </form>
          )}

          {announcements.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Derzeit liegen keine aktuellen Meldungen vor.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {announcements.map((item) => {
                const canDelete =
                  isAdmin ||
                  item.createdBy === currentUser.uid ||
                  (isBrigadeLeaderRole(currentUser.role) &&
                    item.brigadeId === currentUser.brigadeId);
                return (
                  <article key={item.id} className="p-6 hover:bg-[#101a31] transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className={PRIORITY_LABELS[item.priority].className}>
                            {PRIORITY_LABELS[item.priority].label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{CATEGORY_LABELS[item.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {item.scope === 'amt'
                              ? 'Amt Warnow-West'
                              : getBrigadeById(item.brigadeId).name}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-white leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-300 leading-relaxed">{item.body}</p>
                        <div className="text-xs text-slate-500 pt-1">
                          Erfasst von {item.authorName}
                        </div>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteNotice(item.id)}
                          title="Meldung löschen"
                          className="p-1.5 text-slate-500 hover:text-red-400 rounded-md transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Regional Schwerpunkte */}
        <section className="lg:col-span-5 bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800/90">
            <h2 className="text-base font-semibold text-white">
              {isWarnowWest
                ? 'Einsatzschwerpunkte Amt Warnow-West'
                : `Gebietsprofil ${activeTenant.name}`}
            </h2>
            <p className="text-xs text-slate-400">
              {isWarnowWest
                ? 'Direktzugriff auf kritische Verkehrsachsen und Risikobereiche'
                : 'Vorbereitete Gemeinden, Schwerpunkte und Kartenmittelpunkt'}
            </p>
          </div>
          {isWarnowWest ? (
            <div className="divide-y divide-slate-800/80">
              {REGIONAL_HIGHLIGHTS.map((item) => (
                <div
                  key={item.id}
                  className="p-5 flex items-start justify-between gap-4 hover:bg-[#101a31] transition-colors"
                >
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToHotspot(item.hotspotId)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0 pt-0.5"
                  >
                    Karte
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5 space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-400 mb-1.5">
                  Zugehörige Gemeinden / Ortsteile ({activeTenant.municipalities.length})
                </div>
                <div className="text-sm text-slate-200 leading-relaxed">
                  {activeTenant.municipalities.join(' · ') || activeTenant.seat}
                </div>
              </div>
              {activeTenant.keyRisks.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-400 mb-1.5">
                    Vorbereitete Schwerpunkte
                  </div>
                  <div className="text-sm text-slate-300 leading-relaxed">
                    {activeTenant.keyRisks.join(' · ')}
                  </div>
                </div>
              )}
              <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-800/80">
                <span className="text-xs font-mono-tabular text-slate-400">
                  {activeTenant.centerLat.toFixed(4)}, {activeTenant.centerLng.toFixed(4)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onFocusCoordinates(
                      activeTenant.centerLat,
                      activeTenant.centerLng,
                      activeTenant.defaultZoom
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
                >
                  Gebiet auf Lagekarte öffnen
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Recent Einsatzberichte-Notizen */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/90 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Letzte Einsatzberichte-Notizen
            </h2>
            <p className="text-xs text-slate-400">
              Gekoppelt mit Lagekarte, eingesetzten Mitteln und dokumentierten Maßnahmen
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('incidents')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
          >
            Alle Notizen öffnen
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {sortedIncidents.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-400">
              Noch keine Einsatzberichte-Notizen im aktuellen Modus erfasst.
            </p>
            <button
              type="button"
              onClick={onOpenNewIncident}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Erste Einsatznotiz anlegen
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080e1d] text-xs font-semibold text-slate-400">
                  <th className="py-3 px-6">Einsatz-Nr.</th>
                  <th className="py-3 px-4">Stichwort & Notiz</th>
                  <th className="py-3 px-4">Gemeinde / Kopplung</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Lagekarte</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {sortedIncidents.map((inc) => {
                  const linkedMarkersCount = markers.filter((m) => m.incidentId === inc.id).length;
                  const linkedDrawingsCount = drawings.filter((d) => d.incidentId === inc.id).length;
                  return (
                    <tr key={inc.id} className="hover:bg-[#101a31] transition-colors">
                      <td className="py-3.5 px-6 font-mono-tabular text-xs font-semibold text-sky-300 whitespace-nowrap">
                        {inc.incidentNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">{inc.title}</div>
                        <div className="text-xs text-slate-400">
                          {inc.keyword} · Alarm {inc.alarmTime.replace('T', ' ')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        <div className="font-medium text-slate-200">{inc.municipality}</div>
                        <div className="font-mono-tabular">
                          {linkedMarkersCount} Zeichen · {linkedDrawingsCount} Linien ·{' '}
                          {inc.involvedVehicles?.length || 0} Fzg.
                        </div>
                        {inc.involvedVehicles?.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {inc.involvedVehicles.slice(0, 3).map((entry, idx) => (
                              <span
                                key={`${entry}_${idx}`}
                                className="px-1.5 py-0.25 rounded bg-[#071126] border border-sky-500/40 text-[10px] font-mono-tabular text-sky-300 max-w-[160px] truncate"
                              >
                                {entry}
                              </span>
                            ))}
                            {inc.involvedVehicles.length > 3 && (
                              <span className="text-[10px] text-slate-400 font-mono-tabular">
                                +{inc.involvedVehicles.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <span className={INCIDENT_STATUS_META[inc.status].textClass}>
                          {INCIDENT_STATUS_META[inc.status].label}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenIncidentOnMap(inc)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#080e1d] border border-slate-700/80 hover:bg-[#121d38] rounded-md whitespace-nowrap"
                        >
                          <MapIcon className="w-3.5 h-3.5 text-sky-400" />
                          Auf Karte
                        </button>
                      </td>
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
