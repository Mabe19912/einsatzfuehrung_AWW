import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Database,
  FileDown,
  FilePlus2,
  Map as MapIcon,
  Plus,
  Printer,
  Radio,
  Trash2,
} from 'lucide-react';
import {
  INCIDENT_STATUS_META,
  getGermanWeekNumber,
  isBrigadeLeaderRole,
} from '../data/warnowWest';
import { createAnnouncement, deleteAnnouncement } from '../lib/firestoreService';
import { getScopedOperatorIdentity, maskOwnerNameForTenant } from '../lib/operatorIdentity';
import { buildBoundMarkersMap, getVehiclePrimaryTitle } from '../lib/vehicleBinding';
import {
  Announcement,
  AnnouncementCategory,
  AnnouncementPriority,
  AppSection,
  BrigadeId,
  ChatMessage,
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
import { DEFAULT_TENANT_ID } from '../data/tenants';
import { RegionalStatusPanel } from './RegionalStatusPanel';
import { ChatPracticeHandlers, LiveChatPanel } from './LiveChatPanel';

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
  chatMessages: ChatMessage[];
  chatError?: string | null;
  commandStructures?: CommandStructureItem[];
  commandOrders?: CommandOrder[];
  baselineSeeded: boolean;
  seeding: boolean;
  onSeedBaseline: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNavigate: (section: AppSection) => void;
  onOpenNewIncident: () => void;
  onFocusCoordinates: (lat: number, lng: number, zoom?: number) => void;
  onOpenIncidentOnMap: (incident: IncidentReport) => void;
  onExportFallbackPdf: (incidentId?: string) => void;
  onPrintFallback: (incidentId?: string) => void;
  onOpenHandoverBriefing?: (incidentId?: string) => void;
  onOpenElwMonitor?: () => void;
  practiceMode?: boolean;
  chatPracticeHandlers?: ChatPracticeHandlers;
}

const CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  einsatzinfo: 'Einsatzinfo',
  verkehr: 'Verkehr & Straßenlage',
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
  chatMessages,
  chatError,
  commandStructures = [],
  commandOrders = [],
  baselineSeeded,
  seeding,
  onSeedBaseline,
  onRefresh,
  onNavigate,
  onOpenNewIncident,
  onFocusCoordinates,
  onOpenIncidentOnMap,
  onExportFallbackPdf,
  onPrintFallback,
  onOpenHandoverBriefing,
  onOpenElwMonitor,
  practiceMode = false,
  chatPracticeHandlers,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [showNewNotice, setShowNewNotice] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<AnnouncementCategory>('einsatzinfo');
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

  const activeIncidents = useMemo(
    () => incidents.filter((i) => i.status === 'aktiv'),
    [incidents]
  );
  const boundMap = useMemo(() => buildBoundMarkersMap(vehicles, markers), [vehicles, markers]);
  const boundVehicles = useMemo(
    () => vehicles.filter((v) => boundMap.has(v.id)),
    [vehicles, boundMap]
  );
  const urgentChatCount = useMemo(
    () => chatMessages.filter((m) => m.priority === 'dringend' || m.channel === 'dringend').length,
    [chatMessages]
  );

  const trafficAnnouncements = useMemo(
    () => announcements.filter((a) => a.category === 'verkehr'),
    [announcements]
  );

  const sortedIncidents = useMemo(
    () => [...incidents].sort((a, b) => b.alarmTime.localeCompare(a.alarmTime)).slice(0, 6),
    [incidents]
  );

  const primaryIncidentId = activeIncidents[0]?.id || sortedIncidents[0]?.id;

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
        authorName: getScopedOperatorIdentity(currentUser, activeTenant).displayName,
        tenantId: activeTenant.id,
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

  return (
    <div className="space-y-6">
      {/* 1. Calm Operational Header */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            {activeTenant.crestUrl ? (
              <img
                src={activeTenant.crestUrl}
                alt={`Wappen ${activeTenant.name}`}
                referrerPolicy="no-referrer"
                className="w-12 h-14 object-contain shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-[#060b16] border border-slate-800 flex items-center justify-center shrink-0 text-sm font-bold text-sky-400">
                {activeTenant.shortName.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="space-y-1 min-w-0">
              <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-sky-400 font-medium">{activeTenant.name}</span>
                <span aria-hidden="true">·</span>
                <span>{formattedDate}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">KW {weekNumber}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
                Startseite &amp; Lageübersicht
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="sm:text-right sm:pr-4 sm:border-r border-slate-800">
              <div className="text-[11px] text-slate-400">Einsatzzeit</div>
              <div className="text-2xl font-bold tracking-tight text-white font-mono-tabular">
                {formattedTime}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenNewIncident}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-4 h-4" />
                Neue Einsatznotiz
              </button>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-100 bg-[#080e1d] hover:bg-[#121d38] border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <MapIcon className="w-4 h-4 text-sky-400" />
                Lagekarte öffnen
              </button>
            </div>
          </div>
        </div>

        {/* One-time Admin Baseline Data Setup Prompt (Amt Warnow-West) */}
        {isAdmin &&
          activeTenant.id === DEFAULT_TENANT_ID &&
          !baselineSeeded &&
          vehicles.length === 0 && (
            <div className="mt-5 pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-slate-300">
                <span className="font-semibold text-sky-400">
                  Ersteinrichtung {activeTenant.name}:
                </span>{' '}
                Stammdaten (Fahrzeuge, Lagen, Zeichen und Ansprechpartner) einmalig anlegen.
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void onSeedBaseline()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Daten werden angelegt...' : `${activeTenant.name} Stammdaten laden`}
              </button>
            </div>
          )}
      </section>

      {/* 2. Flat 4-Column Operational Status Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-[#0b1224] border border-slate-800/90 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90">
        <button
          type="button"
          onClick={() => onNavigate('incidents')}
          className="p-4 sm:p-5 text-left hover:bg-[#101a31] transition-colors"
        >
          <div className="text-xs text-slate-400">Aktive Einsätze</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-2xl sm:text-3xl font-bold font-mono-tabular ${
                activeIncidents.length > 0 ? 'text-red-400' : 'text-white'
              }`}
            >
              {activeIncidents.length}
            </span>
            <span className="text-xs text-slate-400">von {incidents.length} gesamt</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(boundVehicles.length > 0 ? 'vehicles' : 'map')}
          className={`p-4 sm:p-5 text-left transition-colors ${
            boundVehicles.length > 0
              ? 'bg-amber-950/25 hover:bg-amber-950/40'
              : 'hover:bg-[#101a31]'
          }`}
        >
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            {boundVehicles.length > 0 && (
              <Radio className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            <span className={boundVehicles.length > 0 ? 'text-amber-200 font-medium' : ''}>
              Gebundene Fahrzeuge
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-2xl sm:text-3xl font-bold font-mono-tabular ${
                boundVehicles.length > 0 ? 'text-amber-400' : 'text-slate-200'
              }`}
            >
              {boundVehicles.length}
            </span>
            <span className="text-xs text-slate-400">auf Lagekarte</span>
          </div>
          {boundVehicles.length > 0 && (
            <div className="mt-1 text-[11px] font-mono-tabular text-amber-300/90 truncate">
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
          className="p-4 sm:p-5 text-left hover:bg-[#101a31] transition-colors"
        >
          <div className="text-xs text-slate-400">Führung (FwDV 100)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono-tabular text-sky-400">
              {commandStructures.length}
            </span>
            <span className="text-xs text-slate-400">
              Abschnitte · {commandOrders.length} Befehle
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('chat')}
          className="p-4 sm:p-5 text-left hover:bg-[#101a31] transition-colors"
        >
          <div className="text-xs text-slate-400">Einsatz-Chat</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono-tabular text-emerald-400">
              {chatMessages.length}
            </span>
            <span className="text-xs text-slate-400">
              {urgentChatCount > 0 ? `${urgentChatCount} dringend` : 'Meldungen'}
            </span>
          </div>
        </button>
      </section>

      {/* 3. Beginner-Friendly Guided 4-Step Quickstart */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/80 bg-[#080e1d] flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">Schnelleinstieg</h2>
          <span className="text-xs text-slate-400">
            Schritt für Schritt zum wichtigsten Werkzeug
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800/80">
          <div className="p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-mono-tabular font-semibold text-sky-400">01</div>
              <div className="text-sm font-semibold text-white">Einsatz erfassen</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Neue Einsatznotiz anlegen oder laufende Einsätze dokumentieren.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={onOpenNewIncident}
                className="inline-flex items-center gap-1 font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
              >
                Notiz anlegen
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('fwdv100')}
                className="text-slate-400 hover:text-white whitespace-nowrap"
              >
                FwDV 100
              </button>
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-mono-tabular font-semibold text-sky-400">02</div>
              <div className="text-sm font-semibold text-white">Lage darstellen</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Fahrzeuge, Abschnitte und Zeichen auf Karte oder Weißem Blatt setzen.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-1 font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
              >
                Lagekarte
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('manvMap')}
                className="text-slate-400 hover:text-white whitespace-nowrap"
              >
                MANV / RD
              </button>
              <button
                type="button"
                onClick={() => onNavigate('asue')}
                className="text-slate-400 hover:text-white whitespace-nowrap"
              >
                ASÜ-Tafel
              </button>
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-mono-tabular font-semibold text-sky-400">03</div>
              <div className="text-sm font-semibold text-white">Nachschlagen</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Löschwasser, Gefahrstoffe und Fahrzeug-Rettungskarten sofort abrufen.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('hydrants')}
                className="font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
              >
                Hydranten
              </button>
              <button
                type="button"
                onClick={() => onNavigate('hazmat')}
                className="text-slate-300 hover:text-white whitespace-nowrap"
              >
                Gefahrgut
              </button>
              <button
                type="button"
                onClick={() => onNavigate('rescueSheets')}
                className="text-slate-300 hover:text-white whitespace-nowrap"
              >
                Rettungskarten
              </button>
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-mono-tabular font-semibold text-sky-400">04</div>
              <div className="text-sm font-semibold text-white">Übergabe &amp; ELW</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                60-Sek.-Übergabe-Briefing, ELW-Monitor oder druckfertiges PDF abrufen.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {onOpenHandoverBriefing && (
                <button
                  type="button"
                  onClick={() => onOpenHandoverBriefing(primaryIncidentId)}
                  className="font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
                >
                  Übergabe
                </button>
              )}
              {onOpenElwMonitor && (
                <button
                  type="button"
                  onClick={onOpenElwMonitor}
                  className="text-slate-300 hover:text-white whitespace-nowrap"
                >
                  ELW-Monitor
                </button>
              )}
              <button
                type="button"
                onClick={() => onExportFallbackPdf(primaryIncidentId)}
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => onPrintFallback(primaryIncidentId)}
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Drucken
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Laufende & letzte Einsätze (Primary Operational Table) */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/80 bg-[#080e1d] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-white">
              Laufende &amp; letzte Einsätze
            </h2>
            <p className="text-xs text-slate-400">
              Direkt mit Lagekarte und Einsatzdokumentation verknüpft
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('incidents')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
          >
            Alle Notizen
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {sortedIncidents.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-400">
              Derzeit sind noch keine Einsatznotizen angelegt.
            </p>
            <button
              type="button"
              onClick={onOpenNewIncident}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Erste Einsatznotiz anlegen
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#070d1d] text-xs font-medium text-slate-400">
                  <th className="py-3 px-5">Nr.</th>
                  <th className="py-3 px-4">Einsatz &amp; Stichwort</th>
                  <th className="py-3 px-4">Ort &amp; Mittel</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Aktionen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {sortedIncidents.map((inc) => {
                  const linkedMarkersCount = markers.filter((m) => m.incidentId === inc.id).length;
                  const linkedDrawingsCount = drawings.filter((d) => d.incidentId === inc.id).length;
                  return (
                    <tr key={inc.id} className="hover:bg-[#101a31] transition-colors">
                      <td className="py-3.5 px-5 font-mono-tabular text-xs font-semibold text-sky-300 whitespace-nowrap">
                        {inc.incidentNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white flex flex-wrap items-center gap-2">
                          <span>{inc.title}</span>
                          {inc.tenantId && inc.tenantId !== activeTenant.id && (
                            <span className="text-[11px] font-medium text-amber-300">
                              · Amtshilfe
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {inc.keyword} · {inc.alarmTime.replace('T', ' ')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        <div className="font-medium text-slate-200">{inc.municipality}</div>
                        <div className="font-mono-tabular">
                          {linkedMarkersCount} Zeichen · {linkedDrawingsCount} Skizzen ·{' '}
                          {inc.involvedVehicles?.length || 0} Fzg.
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <span className={INCIDENT_STATUS_META[inc.status].textClass}>
                          {INCIDENT_STATUS_META[inc.status].label}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenIncidentOnMap(inc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#080e1d] border border-slate-700/80 hover:bg-[#121d38] rounded-md whitespace-nowrap"
                          >
                            <MapIcon className="w-3.5 h-3.5 text-sky-400" />
                            Karte
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportFallbackPdf(inc.id)}
                            title="Als PDF-Lagekarte herunterladen"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#080e1d] border border-slate-700/80 hover:bg-[#121d38] rounded-md whitespace-nowrap"
                          >
                            <FileDown className="w-3.5 h-3.5 text-rose-400" />
                            PDF
                          </button>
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

      {/* 5. Balanced 2-Column Row: Aktuelles & Lagemeldungen + Einsatz-Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-3 bg-[#080e1d]">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                Aktuelles &amp; Hinweise
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Sperrungen, Dienstbetrieb &amp; Mitteilungen · {activeTenant.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewNotice((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-100 bg-[#0b1224] border border-slate-700/80 hover:bg-[#121d38] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-sky-400" />
              Meldung
            </button>
          </div>

          {showNewNotice && (
            <form
              onSubmit={handleCreateNotice}
              className="p-5 bg-[#080e1d] border-b border-slate-800/80 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Kategorie
                  </label>
                  <select
                    value={noticeCategory}
                    onChange={(e) => setNoticeCategory(e.target.value as AnnouncementCategory)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-700 rounded-lg bg-[#0b1224] text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Priorität
                  </label>
                  <select
                    value={noticePriority}
                    onChange={(e) => setNoticePriority(e.target.value as AnnouncementPriority)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-700 rounded-lg bg-[#0b1224] text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="normal">Hinweis</option>
                    <option value="wichtig">Wichtig</option>
                    <option value="eilmeldung">Eilmeldung</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Titel</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="z. B. Vollsperrung Hauptstraße oder Hinweis zur Wasserversorgung"
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-700 rounded-lg bg-[#0b1224] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Meldungstext
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={2000}
                  value={noticeBody}
                  onChange={(e) => setNoticeBody(e.target.value)}
                  placeholder="Details zu Sperrungen, Einsatzschwerpunkten oder Organisation..."
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-700 rounded-lg bg-[#0b1224] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewNotice(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  disabled={savingNotice}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  {savingNotice ? 'Wird gespeichert...' : 'Veröffentlichen'}
                </button>
              </div>
            </form>
          )}

          {announcements.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Derzeit liegen keine aktuellen Meldungen vor.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80 max-h-[430px] overflow-y-auto">
              {announcements.map((item) => {
                const canDelete =
                  isAdmin ||
                  item.createdBy === currentUser.uid ||
                  (isBrigadeLeaderRole(currentUser.role) &&
                    item.brigadeId === currentUser.brigadeId);
                return (
                  <article key={item.id} className="p-4 sm:p-5 hover:bg-[#101a31] transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className={PRIORITY_LABELS[item.priority].className}>
                            {PRIORITY_LABELS[item.priority].label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{CATEGORY_LABELS[item.category]}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-white leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-300 leading-relaxed">{item.body}</p>
                        <div className="text-[11px] text-slate-500 pt-0.5">
                          {maskOwnerNameForTenant(item.authorName, activeTenant.id)}
                        </div>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteNotice(item.id)}
                          title="Meldung löschen"
                          className="p-1 text-slate-500 hover:text-red-400 rounded-md transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <div className="lg:col-span-6">
          <LiveChatPanel
            currentUser={currentUser}
            activeTenant={activeTenant}
            incidents={incidents}
            messages={chatMessages}
            chatError={chatError}
            variant="compact"
            practiceMode={practiceMode}
            practiceHandlers={chatPracticeHandlers}
            onExpandFull={() => onNavigate('chat')}
          />
        </div>
      </div>

      {/* 6. Regional Weather & Traffic Alerts */}
      <RegionalStatusPanel
        variant="dashboard"
        activeTenant={activeTenant}
        localTrafficNotices={trafficAnnouncements}
        onFocusCoordinates={onFocusCoordinates}
      />
    </div>
  );
};
