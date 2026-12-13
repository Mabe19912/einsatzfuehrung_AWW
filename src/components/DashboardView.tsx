import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Database,
  FileDown,
  FilePlus2,
  Flame,
  GitBranch,
  Map as MapIcon,
  MessageSquare,
  Plus,
  Printer,
  Radio,
  Trash2,
  Truck,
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
import { LiveChatPanel } from './LiveChatPanel';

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
  const tenantVehicles = useMemo(
    () => vehicles.filter((v) => (v.tenantId || DEFAULT_TENANT_ID) === activeTenant.id),
    [vehicles, activeTenant.id]
  );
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
    () => [...incidents].sort((a, b) => b.alarmTime.localeCompare(a.alarmTime)).slice(0, 5),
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

  const platformModules = [
    {
      id: 'fwdv100',
      title: 'Führungsvorgang (FwDV 100)',
      subtitle: `${commandStructures.length} EA/BR/SK · ${commandOrders.length} Befehle`,
      description:
        'Strukturierter Führungskreislauf mit 4A-1C-4E Gefahrenmatrix, Abschnitten, Bereitstellungsräumen, Schadenskonten und 5-Punkte-Befehlsbuch.',
      icon: GitBranch,
      accentClass: 'text-amber-400',
      actionLabel: 'Führung öffnen',
      onClick: () => onNavigate('fwdv100'),
    },
    {
      id: 'map',
      title: 'Digitale Lagekarte (DV 102)',
      subtitle: `${markers.length} Zeichen · ${drawings.length} Skizzen`,
      description:
        'Satelliten-, Straßen- und Weißes-Blatt-Ansicht mit DV-102-Symbolen, Freihand-Zeichnungen und direkter Kopplung an Einsatznotizen.',
      icon: MapIcon,
      accentClass: 'text-sky-400',
      actionLabel: 'Lagekarte öffnen',
      onClick: () => onNavigate('map'),
      secondaryAction: {
        label: 'MANV / RD',
        onClick: () => onNavigate('manvMap'),
      },
    },
    {
      id: 'chat',
      title: 'Echtzeit-Kommunikation',
      subtitle:
        urgentChatCount > 0
          ? `${chatMessages.length} Meldungen · ${urgentChatCount} dringend`
          : `${chatMessages.length} Meldungen im Direktkanal`,
      description:
        'Schriftlicher Just-in-Time-Austausch für alle angemeldeten Kräfte – gegliedert nach Führung, Lagekarte, Logistik und Dringend.',
      icon: MessageSquare,
      accentClass: 'text-emerald-400',
      actionLabel: 'Einsatz-Chat öffnen',
      onClick: () => onNavigate('chat'),
    },
    {
      id: 'vehicles',
      title: 'Fahrzeuge & Kräftebindung',
      subtitle: `${tenantVehicles.length} im Amt · ${boundVehicles.length} gebunden`,
      description:
        'Zentrale Fahrzeugverwaltung mit eigenen Fahrzeuggrafiken und automatischer Kennzeichnung, sobald ein Fahrzeug auf der Lagekarte gebunden ist.',
      icon: Truck,
      accentClass: 'text-blue-400',
      actionLabel: 'Fahrzeuge verwalten',
      onClick: () => onNavigate('vehicles'),
    },
    {
      id: 'fallback',
      title: 'Analog-Rückfall (Magnettafel & Folie)',
      subtitle: 'A4-Querformat · Suchraster A1–H6',
      description:
        'Sofortiger PDF-Export oder Direktdruck von Lagekarte, Zeichen-Index, FwDV-100-Gliederung und Befehlsbuch für den nahtlosen Übergang bei Technikausfall.',
      icon: FileDown,
      accentClass: 'text-rose-400',
      actionLabel: 'PDF-Lagekarte laden',
      onClick: () => onExportFallbackPdf(primaryIncidentId),
      secondaryAction: {
        label: 'Drucken',
        onClick: () => onPrintFallback(primaryIncidentId),
      },
    },
    {
      id: 'support',
      title: 'Einsatzunterstützung & Gefahrgut',
      subtitle: 'UN/ADR · Hydranten · Rettungskarten',
      description:
        'Schneller Zugriff auf Einsatzberichte-Notizen, Hydrantenkarte, BAM-Gefahrgutdatenbank sowie PKW- und E-Auto-Rettungskarten.',
      icon: Flame,
      accentClass: 'text-orange-400',
      actionLabel: 'Gefahrgut öffnen',
      onClick: () => onNavigate('hazmat'),
      secondaryAction: {
        label: 'Rettungskarten',
        onClick: () => onNavigate('rescueSheets'),
      },
    },
  ];

  return (
    <div className="space-y-7">
      {/* Modern Operational Platform Header */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b1328] via-[#091022] to-[#060b18] text-white border border-slate-800/90 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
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

            <div className="space-y-2 min-w-0">
              <div className="text-xs font-medium text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sky-400 font-semibold">{activeTenant.name}</span>
                <span aria-hidden="true">·</span>
                <span>{formattedDate}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-slate-300">KW {weekNumber}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Einsatzführung Online · {activeTenant.name}
              </h1>
              <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
                Digitale Führungs- und Lageplattform nach FwDV 100 &amp; DV 102: Lagekarte,
                Abschnittsgliederung, Fahrzeugbindung, schriftliche Echtzeit-Kommunikation und
                Analog-Rückfall per PDF oder Ausdruck.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
            <div className="sm:text-right sm:pr-5 sm:border-r border-slate-800">
              <div className="text-xs text-slate-400">Einsatzzeit</div>
              <div className="text-3xl font-bold tracking-tight text-sky-400 font-mono-tabular">
                {formattedTime}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <MapIcon className="w-4 h-4" />
                Lagekarte
              </button>
              <button
                type="button"
                onClick={() => onNavigate('fwdv100')}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-100 bg-[#080e1d] hover:bg-[#121d38] border border-slate-700/90 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <GitBranch className="w-4 h-4 text-amber-400" />
                FwDV 100
              </button>
              <button
                type="button"
                onClick={() => onExportFallbackPdf(primaryIncidentId)}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-100 bg-[#080e1d] hover:bg-[#121d38] border border-slate-700/90 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileDown className="w-4 h-4 text-rose-400" />
                PDF-Rückfall
              </button>
              <button
                type="button"
                onClick={() => onPrintFallback(primaryIncidentId)}
                title="Analog-Rückfallbogen direkt ausdrucken"
                className="inline-flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-slate-200 bg-[#080e1d] hover:bg-[#121d38] border border-slate-700/90 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4 text-slate-300" />
                Drucken
              </button>
            </div>
          </div>
        </div>

        {/* One-time Admin Baseline Data Setup Prompt (Amt Warnow-West) */}
        {isAdmin &&
          activeTenant.id === DEFAULT_TENANT_ID &&
          !baselineSeeded &&
          vehicles.length === 0 && (
          <div className="mt-6 pt-5 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-slate-300">
              <span className="font-semibold text-sky-400">
                Ersteinrichtung {activeTenant.name}:
              </span>{' '}
              Laden Sie einmalig Stammdaten (Fahrzeuge, Lagen, Taktische Zeichen und
              Ansprechpartner).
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

      {/* 4-Column Operational KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-[#0b1224] border border-slate-800/90 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90">
        <button
          type="button"
          onClick={() => onNavigate('incidents')}
          className="p-5 text-left hover:bg-[#101a31] transition-colors"
        >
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
        </button>

        <button
          type="button"
          onClick={() => onNavigate(boundVehicles.length > 0 ? 'vehicles' : 'map')}
          className={`p-5 text-left transition-colors ${
            boundVehicles.length > 0
              ? 'bg-amber-950/35 hover:bg-amber-950/55'
              : 'hover:bg-[#101a31]'
          }`}
        >
          <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            {boundVehicles.length > 0 && (
              <Radio className="w-3.5 h-3.5 text-amber-400 shrink-0" />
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
        </button>

        <button
          type="button"
          onClick={() => onNavigate('chat')}
          className="p-5 text-left hover:bg-[#101a31] transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Einsatz-Chat (Echtzeit)</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono-tabular text-emerald-400">
              {chatMessages.length}
            </span>
            <span className="text-xs text-slate-400">
              {urgentChatCount > 0 ? `${urgentChatCount} dringend` : 'Just-in-Time aktiv'}
            </span>
          </div>
        </button>
      </section>

      {/* What This Platform Does: Clean 6-Module Architecture Overview */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              Funktionsumfang · Einsatzführung Online
            </h2>
            <p className="text-xs text-slate-400">
              Alle Werkzeuge für strukturierte Einsatzleitung, digitale Lageführung,
              Sofortkommunikation und analogen Rückfall im Überblick
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewIncident}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            Neue Einsatznotiz
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:gap-px bg-slate-800/70">
          {platformModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.id}
                className="bg-[#0b1224] hover:bg-[#0e172d] transition-colors p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${mod.accentClass}`} />
                      <h3 className="text-sm font-semibold text-white truncate">{mod.title}</h3>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-400">
                    {mod.subtitle}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{mod.description}</p>
                </div>

                <div className="flex items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={mod.onClick}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
                  >
                    {mod.actionLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  {mod.secondaryAction && (
                    <button
                      type="button"
                      onClick={mod.secondaryAction.onClick}
                      className="text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap"
                    >
                      {mod.secondaryAction.label}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Hourly Live Weather & Regional Traffic Alerts */}
      <RegionalStatusPanel
        variant="dashboard"
        activeTenant={activeTenant}
        localTrafficNotices={trafficAnnouncements}
        onFocusCoordinates={onFocusCoordinates}
      />

      {/* Real-Time Communication (Left 7) + Aktuelles & Lagemeldungen (Right 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <LiveChatPanel
            currentUser={currentUser}
            activeTenant={activeTenant}
            incidents={incidents}
            messages={chatMessages}
            chatError={chatError}
            variant="compact"
            onExpandFull={() => onNavigate('chat')}
          />
        </div>

        <section className="lg:col-span-5 bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/90 flex items-center justify-between gap-3 bg-[#080e1d]">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                Aktuelles &amp; Lagemeldungen
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Hinweise, Verkehrsmeldungen &amp; Dienstbetrieb · {activeTenant.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewNotice((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-100 bg-[#0b1224] border border-slate-700/90 hover:bg-[#121d38] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-sky-400" />
              Meldung
            </button>
          </div>

          {showNewNotice && (
            <form
              onSubmit={handleCreateNotice}
              className="p-5 bg-[#080e1d] border-b border-slate-800/90 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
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
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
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
                <label className="block text-xs font-semibold text-slate-300 mb-1">Titel</label>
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
                <label className="block text-xs font-semibold text-slate-300 mb-1">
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
                          <span aria-hidden="true">·</span>
                          <span>{activeTenant.name}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-white leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-300 leading-relaxed">{item.body}</p>
                        <div className="text-[11px] text-slate-500 pt-0.5">
                          Erfasst von {maskOwnerNameForTenant(item.authorName, activeTenant.id)}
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
      </div>

      {/* Recent Einsatzberichte-Notizen */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/90 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">Letzte Einsatzberichte-Notizen</h2>
            <p className="text-xs text-slate-400">
              Gekoppelt mit Lagekarte, FwDV-100-Gliederung und direktem Analog-Rückfall-Export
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
              Noch keine Einsatzberichte-Notizen angelegt.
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
                  <th className="py-3 px-4">Stichwort &amp; Notiz</th>
                  <th className="py-3 px-4">Ort / Kopplung</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Aktionen</th>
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
                        <div className="font-semibold text-white flex flex-wrap items-center gap-2">
                          <span>{inc.title}</span>
                          {inc.tenantId && inc.tenantId !== activeTenant.id && (
                            <span className="text-[11px] font-medium text-amber-300">
                              · Amtshilfe
                            </span>
                          )}
                        </div>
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
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <span className={INCIDENT_STATUS_META[inc.status].textClass}>
                          {INCIDENT_STATUS_META[inc.status].label}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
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
                            title="Als PDF-Lagekarte (Analog-Rückfall) herunterladen"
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
    </div>
  );
};
