import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  ExternalLink,
  Layers,
  Maximize2,
  Minimize2,
  Shield,
  Truck,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  CommandStructureItem,
  IncidentReport,
  MapDrawing,
  TacticalMarker,
  TenantConfig,
  Vehicle,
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

interface ElwMonitorViewProps {
  activeTenant: TenantConfig;
  incidents: IncidentReport[];
  markers: TacticalMarker[];
  drawings: MapDrawing[];
  vehicles: Vehicle[];
  commandStructures: CommandStructureItem[];
  chatMessages: ChatMessage[];
  practiceMode?: boolean;
  standalone?: boolean;
  onClose?: () => void;
}

export const ElwMonitorView: React.FC<ElwMonitorViewProps> = ({
  activeTenant,
  incidents,
  markers,
  drawings,
  vehicles,
  commandStructures,
  chatMessages,
  practiceMode = false,
  standalone = false,
  onClose,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [mapTypeId, setMapTypeId] = useState<'hybrid' | 'roadmap'>('hybrid');
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [regisBoard, setRegisBoard] = useState<RegisBoardState>(() =>
    loadRegisBoard(activeTenant.id, practiceMode)
  );
  const pixelToLatLngRef = useRef<PixelToLatLngFn | null>(null);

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
  const secondMonitorUrl = `?popout=monitor&tenant=${encodeURIComponent(activeTenant.id)}${
    practiceMode ? '&practice=1' : ''
  }`;

  return (
    <div
      className={`${
        standalone ? 'min-h-screen' : 'fixed inset-0 z-50'
      } bg-[#050914] text-slate-100 flex flex-col`}
    >
      {/* Clean ELW Monitor Header */}
      <header className="px-5 py-3 bg-[#080e1d] border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-sky-400 font-semibold flex items-center gap-2">
              <span>ELW-Lagetafel · {activeTenant.name}</span>
              {practiceMode && <span className="text-amber-300 font-bold">· ÜBUNGSMODUS</span>}
            </div>
            <h1 className="text-base sm:text-lg font-bold text-white truncate">
              {activeIncident
                ? `${activeIncident.incidentNumber} · ${activeIncident.title}`
                : 'Allgemeine Lageübersicht'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Einsatzzeit</div>
            <div className="text-2xl font-bold font-mono-tabular text-white leading-none">
              {timeString}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            title="Vollbild für Beamer / TV im Gerätehaus umschalten"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0f1930] border border-slate-700 hover:bg-[#162544] rounded-lg whitespace-nowrap"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {isFullscreen ? 'Vollbild aus' : 'Vollbild'}
          </button>

          {!standalone && (
            <a
              href={secondMonitorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-200 bg-[#0f1930] border border-blue-500/40 hover:bg-[#162544] rounded-lg whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              2. Monitor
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

      {/* Main Split: Large Live Tactical Map (Left 8 cols) + Live Status Column (Right 4 cols) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Live Map Canvas */}
        <div className="lg:col-span-8 relative min-h-[420px] lg:min-h-0 border-b lg:border-b-0 lg:border-r border-slate-800">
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
            onMoveMarker={() => {}}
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

        {/* Right Side: Live REGIS 300 + Forces + Abschnitte + Urgent Messages */}
        <aside className="lg:col-span-4 bg-[#070d1d] flex flex-col divide-y divide-slate-800 overflow-y-auto">
          {/* 1. Live Dräger REGIS 300 Strip */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-sky-400">Atemschutz · Dräger REGIS 300</h2>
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
      </div>

      {standalone && (
        <div className="px-4 py-1.5 bg-[#080e1d] border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
          <span>Vollbild-Lagetafel (2. Monitor) · Synchronisiert live mit Einsatzführung Online</span>
          <button
            type="button"
            onClick={() => {
              if (!document.fullscreenElement) {
                void document.documentElement.requestFullscreen?.().catch(() => {});
              } else {
                void document.exitFullscreen?.().catch(() => {});
              }
            }}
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
