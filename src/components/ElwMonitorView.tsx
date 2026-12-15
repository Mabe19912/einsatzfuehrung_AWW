import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  Edit3,
  ExternalLink,
  Eye,
  GripVertical,
  HeartPulse,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Shield,
  Truck,
  X,
} from 'lucide-react';
import { buildPopoutUrl, handlePopoutLinkDragStart } from '../lib/popoutWindow';
import {
  BrigadeId,
  ChatMessage,
  CommandStructureItem,
  IncidentReport,
  MapDrawing,
  TacticalMarker,
  TenantConfig,
  UserProfile,
  Vehicle,
  WorkScope,
} from '../types';
import { getStationsForTenant } from '../data/fireStationsCatalog';
import { buildBoundMarkersMap, getVehiclePrimaryTitle } from '../lib/vehicleBinding';
import {
  RegisBoardState,
  getChannelRemainingSec,
  loadRegisBoard,
  subscribeRegisBoardSync,
} from '../lib/regisStore';
import { LeafletTacticalMapCanvas, PixelToLatLngFn } from './LeafletTacticalMapCanvas';
import { TacticalMapPracticeHandlers, TacticalMapView } from './TacticalMapView';
import { updateIncident, updateTacticalMarker } from '../lib/firestoreService';

interface ElwMonitorViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  workMode: WorkScope;
  activeBrigadeId: BrigadeId;
  incidents: IncidentReport[];
  markers: TacticalMarker[];
  drawings: MapDrawing[];
  vehicles: Vehicle[];
  commandStructures: CommandStructureItem[];
  chatMessages: ChatMessage[];
  onRefresh: () => Promise<void>;
  practiceMode?: boolean;
  practiceHandlers?: TacticalMapPracticeHandlers;
  onOpenHandoverBriefing?: (incidentId?: string) => void;
  onOpenRegis300?: () => void;
  onOptimisticMoveMarker?: (markerId: string, lat: number, lng: number) => void;
  onBroadcastSync?: () => void;
  standalone?: boolean;
  onClose?: () => void;
}

export const ElwMonitorView: React.FC<ElwMonitorViewProps> = ({
  currentUser,
  activeTenant,
  workMode,
  activeBrigadeId,
  incidents,
  markers,
  drawings,
  vehicles,
  commandStructures,
  chatMessages,
  onRefresh,
  practiceMode = false,
  practiceHandlers,
  onOpenHandoverBriefing,
  onOpenRegis300,
  onOptimisticMoveMarker,
  onBroadcastSync,
  standalone = false,
  onClose,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [mapTypeId, setMapTypeId] = useState<'hybrid' | 'roadmap'>('hybrid');
  const [interactiveMode, setInteractiveMode] = useState<boolean>(true);
  const [mapVariant, setMapVariant] = useState<'standard' | 'manv'>('standard');
  const [showSidebar, setShowSidebar] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [monitorNotice, setMonitorNotice] = useState<{ text: string; isError?: boolean } | null>(
    null
  );
  const [regisBoard, setRegisBoard] = useState<RegisBoardState>(() =>
    loadRegisBoard(activeTenant.id, practiceMode)
  );
  const pixelToLatLngRef = useRef<PixelToLatLngFn | null>(null);

  useEffect(() => {
    if (!monitorNotice) return;
    const t = window.setTimeout(() => setMonitorNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [monitorNotice]);

  const handleMonitorMoveMarker = async (
    marker: TacticalMarker,
    nextLat: number,
    nextLng: number
  ) => {
    try {
      if (practiceMode && practiceHandlers) {
        practiceHandlers.updateMarker(marker.id, { lat: nextLat, lng: nextLng });
        setMonitorNotice({
          text: `„${marker.label}“ verschoben & im Übungsmodus an alle Lagekarten übermittelt.`,
        });
        return;
      }

      onOptimisticMoveMarker?.(marker.id, nextLat, nextLng);
      await updateTacticalMarker(marker.id, { lat: nextLat, lng: nextLng });
      onBroadcastSync?.();

      if (marker.incidentId) {
        const linked = incidents.find((i) => i.id === marker.incidentId);
        if (linked) {
          try {
            const d = new Date();
            const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(
              d.getMinutes()
            ).padStart(2, '0')}`;
            const line = `[${hhmm}] [ELW-Monitor · Verschoben] ${marker.label}${
              marker.callSign ? ` (${marker.callSign})` : ''
            } → neue Position ${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`;
            const existingSummary = linked.summary || '';
            const combined = existingSummary ? `${existingSummary}\n${line}` : line;
            const bounded =
              combined.length <= 2950 ? combined : `…\n${combined.slice(combined.length - 2940)}`;
            await updateIncident(linked.id, { summary: bounded });
          } catch {
            // Non-blocking: marker position was already persisted
          }
        }
      }

      setMonitorNotice({
        text: `„${marker.label}“ verschoben & live an alle Lagekarten übermittelt.`,
      });
      await onRefresh();
    } catch (err) {
      setMonitorNotice({
        text: `Position von „${marker.label}“ konnte nicht gespeichert werden: ${
          err instanceof Error ? err.message : 'Bitte Berechtigung prüfen.'
        }`,
        isError: true,
      });
      if (!practiceMode) await onRefresh();
    }
  };

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  useEffect(() => {
    setRegisBoard(loadRegisBoard(activeTenant.id, practiceMode));
    return subscribeRegisBoardSync(activeTenant.id, practiceMode, setRegisBoard);
  }, [activeTenant.id, practiceMode]);

  const { ownStations, surroundingStations } = useMemo(
    () => getStationsForTenant(activeTenant, 15),
    [activeTenant]
  );

  const activeIncident = useMemo(
    () => incidents.find((i) => i.status === 'aktiv') || incidents[0] || null,
    [incidents]
  );

  const boundMap = useMemo(() => buildBoundMarkersMap(vehicles, markers), [vehicles, markers]);
  const boundVehicles = useMemo(
    () => vehicles.filter((v) => boundMap.has(v.id)),
    [vehicles, boundMap]
  );

  const totalWaterLiters = useMemo(
    () => boundVehicles.reduce((sum, v) => sum + (Number(v.waterLiters) || 0), 0),
    [boundVehicles]
  );

  const totalPaCount = useMemo(
    () => boundVehicles.reduce((sum, v) => sum + (Number(v.paCount) || 0), 0),
    [boundVehicles]
  );

  const timeString = new Intl.DateTimeFormat('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(now);

  const nowMs = now.getTime();
  const secondMonitorUrl = useMemo(
    () =>
      buildPopoutUrl({
        mode: 'monitor',
        tenantId: activeTenant.id,
        practiceMode,
      }),
    [activeTenant.id, practiceMode]
  );

  return (
    <div
      className={`${
        standalone ? 'h-screen' : 'fixed inset-0 z-50'
      } bg-[#050914] text-slate-100 flex flex-col overflow-hidden`}
    >
      {/* ELW-Ansicht Header mit Modus-Umschalter (Lagekarte führen vs. Monitor-Ansicht) */}
      <header className="px-4 py-2.5 bg-[#080e1d] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-sky-400 font-semibold flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>ELW-Lagetafel · {activeTenant.name}</span>
              <span className="text-emerald-400 font-medium">
                · Live-Sync mit allen Lagekartenführern
              </span>
              {practiceMode && <span className="text-amber-300 font-bold">· ÜBUNGSMODUS</span>}
            </div>
            <h1 className="text-sm sm:text-base font-bold text-white truncate">
              {activeIncident
                ? `${activeIncident.incidentNumber} · ${activeIncident.title}`
                : 'Allgemeine Lageübersicht'}
            </h1>
          </div>
        </div>

        {/* Mode Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Interactive vs Read-only Beamer toggle */}
          <div className="inline-flex p-0.5 bg-[#050914] border border-slate-700/80 rounded-lg">
            <button
              type="button"
              onClick={() => setInteractiveMode(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                interactiveMode
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              Lagekarte führen
            </button>
            <button
              type="button"
              onClick={() => setInteractiveMode(false)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                !interactiveMode
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Monitor-Ansicht
            </button>
          </div>

          {/* Standard vs MANV switcher when editing */}
          {interactiveMode && (
            <div className="inline-flex p-0.5 bg-[#050914] border border-slate-700/80 rounded-lg">
              <button
                type="button"
                onClick={() => setMapVariant('standard')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mapVariant === 'standard'
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                Feuerwehr
              </button>
              <button
                type="button"
                onClick={() => setMapVariant('manv')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mapVariant === 'manv'
                    ? 'bg-red-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <HeartPulse className="w-3.5 h-3.5" />
                MANV / RD
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowSidebar((v) => !v)}
            title={showSidebar ? 'ELW-Statusleiste ausblenden' : 'ELW-Statusleiste einblenden'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#0f1930] border border-slate-700 hover:bg-[#162544] rounded-lg whitespace-nowrap"
          >
            {showSidebar ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5" />
            )}
            <span className="hidden xl:inline">{showSidebar ? 'Leiste aus' : 'Leiste an'}</span>
          </button>

          <div className="hidden sm:block text-right pl-1">
            <div className="text-[10px] text-slate-400 leading-none">Einsatzzeit</div>
            <div className="text-lg font-bold font-mono-tabular text-white leading-tight">
              {timeString}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            title="Vollbild für Beamer / TV im Gerätehaus umschalten"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#0f1930] border border-slate-700 hover:bg-[#162544] rounded-lg whitespace-nowrap"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isFullscreen ? 'Vollbild aus' : 'Vollbild'}</span>
          </button>

          {!standalone && (
            <a
              href={secondMonitorUrl}
              target="_blank"
              rel="noopener noreferrer"
              draggable={true}
              onDragStart={(e) =>
                handlePopoutLinkDragStart(e, secondMonitorUrl, `ELW-Lagetafel · ${activeTenant.shortName}`)
              }
              title="Klicken zum Öffnen als eigenes Browser-Fenster/Tab oder direkt in ein anderes Browser-Fenster ziehen"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-sky-200 bg-[#0f1930] border border-blue-500/40 hover:bg-[#162544] rounded-lg whitespace-nowrap cursor-grab active:cursor-grabbing"
            >
              <GripVertical className="w-3.5 h-3.5 text-sky-400" />
              <ExternalLink className="w-3.5 h-3.5" />
              Browser-Fenster
            </a>
          )}

          {onClose && !standalone && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-lg whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              Schließen
            </button>
          )}
        </div>
      </header>

      {/* Main Split: Interactive / Monitor Tactical Map (Left) + Live ELW Status Column (Right) */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Map Area */}
        <div className="flex-1 relative min-h-[420px] lg:min-h-0 flex flex-col overflow-hidden bg-[#050914] border-b lg:border-b-0 lg:border-r border-slate-800">
          {interactiveMode ? (
            <div className="p-2 flex-1 min-h-0 flex flex-col overflow-y-auto xl:overflow-hidden">
              <TacticalMapView
                mapVariant={mapVariant}
                currentUser={currentUser}
                activeTenant={activeTenant}
                workMode={workMode}
                activeBrigadeId={activeBrigadeId}
                markers={markers}
                drawings={drawings}
                incidents={incidents}
                vehicles={vehicles}
                commandStructures={commandStructures}
                focusTarget={null}
                onRefresh={onRefresh}
                practiceMode={practiceMode}
                practiceHandlers={practiceHandlers}
                floatingMode={true}
                elwMode={true}
                onOpenHandoverBriefing={onOpenHandoverBriefing}
                onOpenRegis300={onOpenRegis300}
                onOptimisticMoveMarker={onOptimisticMoveMarker}
                onBroadcastSync={onBroadcastSync}
              />
            </div>
          ) : (
            <div className="relative w-full h-full flex-1 min-h-[420px]">
              {monitorNotice && (
                <div
                  className={`absolute top-3 left-1/2 -translate-x-1/2 z-[450] px-3.5 py-2 rounded-lg border text-xs font-semibold shadow-lg backdrop-blur-sm max-w-[90%] truncate ${
                    monitorNotice.isError
                      ? 'bg-red-950/90 border-red-500/70 text-red-200'
                      : 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200'
                  }`}
                >
                  {monitorNotice.text}
                </div>
              )}
              <LeafletTacticalMapCanvas
                surfaceMode="map"
                mapTypeId={mapTypeId}
                initialCenter={
                  activeIncident
                    ? [activeIncident.lat, activeIncident.lng]
                    : [activeTenant.centerLat, activeTenant.centerLng]
                }
                initialZoom={activeIncident ? 14 : activeTenant.defaultZoom}
                penMode={false}
                cameraTarget={null}
                pixelToLatLngRef={pixelToLatLngRef}
                drawings={drawings}
                selectedDrawingId={null}
                markers={markers}
                vehicles={vehicles}
                selectedMarkerId={null}
                ownStations={ownStations}
                surroundingStations={surroundingStations}
                showStations={true}
                showSurroundingStations={true}
                onMapClickCoords={() => {}}
                onSelectDrawing={() => {}}
                onSelectMarker={() => {}}
                onMoveMarker={(m, lat, lng) => void handleMonitorMoveMarker(m, lat, lng)}
              />
              <div className="absolute bottom-3 left-3 z-[400] flex items-center gap-2">
                <div className="bg-[#080e1d]/90 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono-tabular flex items-center gap-3 pointer-events-none">
                  <span>{markers.length} Zeichen</span>
                  <span>·</span>
                  <span>{drawings.length} Skizzen</span>
                  <span>·</span>
                  <span>{boundVehicles.length} Fzg. gebunden</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMapTypeId((t) => (t === 'hybrid' ? 'roadmap' : 'hybrid'))}
                  className="inline-flex items-center gap-1.5 bg-[#080e1d]/90 hover:bg-[#101c38] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-medium text-sky-300"
                >
                  <Layers className="w-3.5 h-3.5" />
                  {mapTypeId === 'hybrid' ? 'Straßenkarte' : 'Satellit'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Live ASÜ-Tafel + Forces + Abschnitte + Urgent Messages */}
        {showSidebar && (
          <aside className="w-full lg:w-[330px] xl:w-[370px] shrink-0 bg-[#070d1d] flex flex-col divide-y divide-slate-800 overflow-y-auto">
            {/* 1. Live ASÜ-Tafel Strip */}
            <div className="p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-yellow-400">
                  Atemschutz · ASÜ-Tafel (FwDV 7)
                </h2>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  {regisBoard.channels.filter((c) => c.status === 'running').length}/3 aktiv
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {regisBoard.channels.map((ch) => {
                  const remMin = Math.ceil(getChannelRemainingSec(ch, nowMs) / 60);
                  const isAlarm = ch.activeAlarm !== 'none';
                  return (
                    <div
                      key={ch.channelIndex}
                      className={`rounded-lg p-2.5 border ${
                        isAlarm
                          ? 'bg-red-950/70 border-red-500 text-red-100'
                          : ch.status === 'running'
                            ? 'bg-[#0b1224] border-emerald-500/50 text-white'
                            : 'bg-[#0b1224] border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="text-[10px] font-semibold truncate">
                        T{ch.channelIndex + 1} · {ch.squadName || 'Frei'}
                      </div>
                      <div className="text-xl font-bold font-mono-tabular mt-0.5 flex items-center gap-1">
                        {isAlarm && <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />}
                        <span>{ch.status === 'idle' ? '--' : `${remMin}'`}</span>
                      </div>
                      <div className="text-[10px] truncate opacity-80">
                        {isAlarm
                          ? ch.activeAlarm === 'zero'
                            ? '0-MIN-ALARM'
                            : ch.activeAlarm === 'check_2_3'
                              ? '2/3 KONTROLLE'
                              : '1/3 KONTROLLE'
                          : ch.status === 'running'
                            ? ch.missionArea || 'Im Einsatz'
                            : 'Bereit'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Kräfte & Löschwasser */}
            <div className="p-4 space-y-2.5">
              <h2 className="text-xs font-bold text-sky-400">Kräfte- &amp; Löschwasserbilanz</h2>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#0b1224] border border-slate-800 rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                    <Truck className="w-3 h-3 text-amber-400" />
                    Fahrzeuge
                  </div>
                  <div className="text-lg font-bold font-mono-tabular text-white mt-0.5">
                    {boundVehicles.length}
                  </div>
                </div>
                <div className="bg-[#0b1224] border border-slate-800 rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                    <Droplets className="w-3 h-3 text-sky-400" />
                    Wasser
                  </div>
                  <div className="text-lg font-bold font-mono-tabular text-sky-300 mt-0.5">
                    {totalWaterLiters.toLocaleString('de-DE')} L
                  </div>
                </div>
                <div className="bg-[#0b1224] border border-slate-800 rounded-lg p-2.5">
                  <div className="text-[10px] text-slate-400">PA gesamt</div>
                  <div className="text-lg font-bold font-mono-tabular text-emerald-300 mt-0.5">
                    {totalPaCount}
                  </div>
                </div>
              </div>
              {boundVehicles.length > 0 && (
                <div className="text-xs text-slate-300 font-mono-tabular leading-relaxed">
                  {boundVehicles
                    .slice(0, 8)
                    .map((v) => v.callSign || getVehiclePrimaryTitle(v))
                    .join(' · ')}
                </div>
              )}
            </div>

            {/* 3. Einsatzabschnitte */}
            <div className="p-4 space-y-2">
              <h2 className="text-xs font-bold text-sky-400">
                Einsatzabschnitte ({commandStructures.length})
              </h2>
              {commandStructures.length === 0 ? (
                <div className="text-xs text-slate-500">Keine Abschnitte angelegt.</div>
              ) : (
                <div className="space-y-1.5">
                  {commandStructures.slice(0, 5).map((st) => (
                    <div
                      key={st.id}
                      className="bg-[#0b1224] border border-slate-800 rounded-lg px-3 py-2 text-xs"
                    >
                      <div className="font-semibold text-white">
                        {st.code} · {st.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {st.leader || 'Leiter offen'}
                        {st.radioChannel ? ` · ${st.radioChannel}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Aktuelle Meldungen */}
            <div className="p-4 space-y-2 flex-1">
              <h2 className="text-xs font-bold text-sky-400">Aktuelle Meldungen</h2>
              {chatMessages.length === 0 ? (
                <div className="text-xs text-slate-500">Noch keine Meldungen im Einsatz-Chat.</div>
              ) : (
                <div className="space-y-2">
                  {chatMessages
                    .slice(-5)
                    .reverse()
                    .map((m) => (
                      <div
                        key={m.id}
                        className={`p-2.5 rounded-lg border text-xs ${
                          m.priority === 'dringend' || m.channel === 'dringend'
                            ? 'bg-red-950/40 border-red-500/50 text-red-100'
                            : 'bg-[#0b1224] border-slate-800 text-slate-200'
                        }`}
                      >
                        <div className="font-semibold text-[11px] text-sky-300 mb-0.5">
                          {m.senderName}
                        </div>
                        <div className="leading-snug">{m.text}</div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {standalone && (
        <div className="px-4 py-1.5 bg-[#080e1d] border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between shrink-0">
          <span>
            ELW-Lagetafel (2. Monitor) · Alle Änderungen an der Lagekarte werden direkt live an alle Lagekartenführer übernommen
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-medium"
          >
            <Maximize2 className="w-3 h-3" />
            Vollbild (F11)
          </button>
        </div>
      )}
    </div>
  );
};
