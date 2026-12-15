import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  Clock,
  Droplets,
  FileText,
  Printer,
  Shield,
  Truck,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  CommandOrder,
  CommandPlan,
  CommandStructureItem,
  GefahrenMatrixKey,
  IncidentReport,
  TacticalMarker,
  TenantConfig,
  Vehicle,
} from '../types';
import { buildBoundMarkersMap, getVehiclePrimaryTitle } from '../lib/vehicleBinding';
import {
  RegisBoardState,
  formatClockHm,
  getChannelRemainingSec,
  loadRegisBoard,
  subscribeRegisBoardSync,
} from '../lib/regisStore';

interface HandoverBriefingModalProps {
  open: boolean;
  onClose: () => void;
  activeTenant: TenantConfig;
  incidents: IncidentReport[];
  vehicles: Vehicle[];
  markers: TacticalMarker[];
  commandPlans: CommandPlan[];
  commandStructures: CommandStructureItem[];
  commandOrders: CommandOrder[];
  chatMessages: ChatMessage[];
  practiceMode?: boolean;
  initialIncidentId?: string;
  onPrintBriefing?: (incidentId?: string) => void;
}

const GEFAHREN_LABELS: Record<GefahrenMatrixKey, string> = {
  atemgifte: 'Atemgifte',
  angstreaktion: 'Angstreaktion',
  ausbreitung: 'Ausbreitung',
  atomar: 'Atomare Gefahren',
  chemisch: 'Chemische Stoffe',
  erkrankung: 'Erkrankung / Verletzung',
  explosion: 'Explosion',
  einsturz: 'Einsturz / Absturz',
  elektrizitaet: 'Elektrizität',
};

export const HandoverBriefingModal: React.FC<HandoverBriefingModalProps> = ({
  open,
  onClose,
  activeTenant,
  incidents,
  vehicles,
  markers,
  commandPlans,
  commandStructures,
  commandOrders,
  chatMessages,
  practiceMode = false,
  initialIncidentId,
  onPrintBriefing,
}) => {
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [regisBoard, setRegisBoard] = useState<RegisBoardState>(() =>
    loadRegisBoard(activeTenant.id, practiceMode)
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setRegisBoard(loadRegisBoard(activeTenant.id, practiceMode));
    const unsub = subscribeRegisBoardSync(activeTenant.id, practiceMode, setRegisBoard);
    const t = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => {
      unsub();
      window.clearInterval(t);
    };
  }, [open, activeTenant.id, practiceMode]);

  useEffect(() => {
    if (!open) return;
    if (initialIncidentId && incidents.some((i) => i.id === initialIncidentId)) {
      setSelectedIncidentId(initialIncidentId);
      return;
    }
    const active = incidents.find((i) => i.status === 'aktiv') || incidents[0];
    setSelectedIncidentId(active?.id || '');
  }, [open, initialIncidentId, incidents]);

  const incident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) || null,
    [incidents, selectedIncidentId]
  );

  const plan = useMemo(
    () =>
      incident
        ? commandPlans.find((p) => p.incidentId === incident.id) || null
        : commandPlans[0] || null,
    [commandPlans, incident]
  );

  const scopedStructures = useMemo(
    () =>
      incident
        ? commandStructures.filter((s) => s.incidentId === incident.id)
        : commandStructures,
    [commandStructures, incident]
  );

  const scopedOrders = useMemo(
    () =>
      incident
        ? commandOrders.filter((o) => o.incidentId === incident.id && o.status !== 'erledigt')
        : commandOrders.filter((o) => o.status !== 'erledigt'),
    [commandOrders, incident]
  );

  const scopedMarkers = useMemo(
    () =>
      incident ? markers.filter((m) => m.incidentId === incident.id) : markers,
    [markers, incident]
  );

  const boundVehicles = useMemo(() => {
    const map = buildBoundMarkersMap(vehicles, scopedMarkers);
    return vehicles.filter((v) => map.has(v.id));
  }, [vehicles, scopedMarkers]);

  const resourceTotals = useMemo(() => {
    return boundVehicles.reduce(
      (acc, v) => ({
        waterLiters: acc.waterLiters + (Number(v.waterLiters) || 0),
        foamLiters: acc.foamLiters + (Number(v.foamLiters) || 0),
        paCount: acc.paCount + (Number(v.paCount) || 0),
      }),
      { waterLiters: 0, foamLiters: 0, paCount: 0 }
    );
  }, [boundVehicles]);

  const activeRegisSquads = useMemo(() => {
    return regisBoard.channels
      .filter((ch) => ch.status === 'running' || ch.status === 'paused')
      .map((ch) => ({
        ...ch,
        remMin: Math.ceil(getChannelRemainingSec(ch, nowMs) / 60),
      }));
  }, [regisBoard, nowMs]);

  const urgentMessages = useMemo(() => {
    const filtered = incident
      ? chatMessages.filter((m) => !m.incidentId || m.incidentId === incident.id)
      : chatMessages;
    const urgent = filtered.filter((m) => m.priority === 'dringend' || m.channel === 'dringend');
    return (urgent.length > 0 ? urgent : filtered).slice(-4).reverse();
  }, [chatMessages, incident]);

  const plainTextBriefing = useMemo(() => {
    const lines: string[] = [
      `60-SEKUNDEN-ÜBERGABE-BRIEFING · ${activeTenant.name}${practiceMode ? ' [ÜBUNG]' : ''}`,
      `Stand: ${formatClockHm()} Uhr`,
      '',
    ];
    if (incident) {
      lines.push(`1. LAGE: ${incident.incidentNumber} · ${incident.keyword}`);
      lines.push(`   Titel: ${incident.title}`);
      lines.push(`   Ort: ${incident.location} (${incident.municipality})`);
      lines.push(`   Bisheriger EL: ${plan?.einsatzleiter || incident.commander || '—'}`);
      if (plan?.fuehrungsstufe) lines.push(`   Führungsstufe: ${plan.fuehrungsstufe}`);
    } else {
      lines.push('1. LAGE: Allgemeine Übersicht (kein Einzeleinsatz gewählt)');
    }

    if (plan?.lageGefahren && plan.lageGefahren.length > 0) {
      lines.push(
        `2. GEFAHREN (4A-1C-4E): ${plan.lageGefahren.map((k) => GEFAHREN_LABELS[k]).join(', ')}`
      );
    }
    if (plan?.entschlussZiel) {
      lines.push(`3. ENTSCHLUSS / ZIEL: ${plan.entschlussZiel}`);
    }
    lines.push(
      `4. KRÄFTE & LÖSCHWASSER: ${boundVehicles.length} gebundene Fahrzeuge · ${resourceTotals.waterLiters.toLocaleString('de-DE')} L Wasser · ${resourceTotals.foamLiters.toLocaleString('de-DE')} L Schaum · ${resourceTotals.paCount} PA`
    );
    if (scopedStructures.length > 0) {
      lines.push(
        `5. ABSCHNITTE (${scopedStructures.length}): ${scopedStructures
          .map((s) => `${s.code} ${s.name}${s.leader ? ` (${s.leader})` : ''}`)
          .join(' | ')}`
      );
    }
    if (activeRegisSquads.length > 0) {
      lines.push(
        `6. ATEMSCHUTZ (REGIS 300): ${activeRegisSquads
          .map((t) => `${t.squadName} (Rest ${t.remMin} Min.${t.missionArea ? ` · ${t.missionArea}` : ''})`)
          .join(' | ')}`
      );
    }
    if (scopedOrders.length > 0) {
      lines.push(`7. OFFENE BEFEHLE (${scopedOrders.length}):`);
      scopedOrders.slice(0, 5).forEach((o) => {
        lines.push(`   - ${o.einheit}: ${o.auftrag} -> ${o.ziel}`);
      });
    }
    return lines.join('\n');
  }, [
    activeTenant.name,
    practiceMode,
    incident,
    plan,
    boundVehicles.length,
    resourceTotals,
    scopedStructures,
    activeRegisSquads,
    scopedOrders,
  ]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainTextBriefing);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard not permitted
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="60-Sekunden-Übergabe-Briefing"
    >
      <div className="bg-[#0b1224] border border-slate-700 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 bg-[#080e1d] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">
                60-Sekunden-Übergabe-Briefing (Einsatzleitungswechsel)
              </h2>
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <span>{activeTenant.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">Stand {formatClockHm()} Uhr</span>
                {practiceMode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-semibold">Übungsmodus</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
              {copied ? 'Kopiert' : 'Text kopieren'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (onPrintBriefing) {
                  onPrintBriefing(selectedIncidentId || undefined);
                } else {
                  window.print();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0f1930] border border-slate-700 hover:bg-[#162544] rounded-lg whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Druckbogen drucken
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Übergabe-Briefing schließen"
              className="p-1.5 text-slate-400 hover:text-white rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Incident Selector */}
        {incidents.length > 0 && (
          <div className="px-5 py-2.5 bg-[#070d1d] border-b border-slate-800/80 flex flex-wrap items-center gap-3 text-xs">
            <label htmlFor="handover-inc-select" className="text-slate-400 font-medium">
              Einsatz wählen:
            </label>
            <select
              id="handover-inc-select"
              value={selectedIncidentId}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              className="px-2.5 py-1 text-xs font-medium bg-[#0b1224] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-blue-500 max-w-md"
            >
              {incidents.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.incidentNumber}: {i.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Structured Briefing Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1. Kernlage & Kräfte-/Löschwasserbilanz */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-[#080e1d] border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold text-sky-400">01. Lage &amp; Einsatzleitung</div>
              {incident ? (
                <>
                  <div className="text-base font-bold text-white leading-snug">
                    {incident.title}
                  </div>
                  <div className="text-xs text-slate-300 space-y-1">
                    <div>
                      <span className="text-slate-400">Stichwort:</span>{' '}
                      <strong className="text-white">{incident.keyword}</strong> ·{' '}
                      <span className="font-mono-tabular text-sky-300">
                        {incident.incidentNumber}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Einsatzort:</span> {incident.location}
                    </div>
                    <div>
                      <span className="text-slate-400">Einsatzleiter:</span>{' '}
                      {plan?.einsatzleiter || incident.commander || 'nicht eingetragen'}
                      {plan?.fuehrungsstufe && ` · Führungsstufe ${plan.fuehrungsstufe}`}
                    </div>
                  </div>
                  {plan?.entschlussZiel && (
                    <div className="pt-2 border-t border-slate-800 text-xs text-slate-200">
                      <span className="text-slate-400">Aktueller Entschluss: </span>
                      {plan.entschlussZiel}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  Noch keine aktive Einsatznotiz angelegt. Das Briefing fasst alle aktuellen Kräfte
                  und ASÜ-Trupps zusammen.
                </p>
              )}
            </div>

            <div className="lg:col-span-5 bg-[#080e1d] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div className="text-xs font-semibold text-sky-400">
                02. Kräfte- &amp; Löschwasserbilanz (auf Lagekarte)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-amber-400" />
                    Gebundene Fzg.
                  </div>
                  <div className="text-xl font-bold text-white font-mono-tabular mt-0.5">
                    {boundVehicles.length}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-sky-400" />
                    Tankwasser gesamt
                  </div>
                  <div className="text-xl font-bold text-sky-300 font-mono-tabular mt-0.5">
                    {resourceTotals.waterLiters.toLocaleString('de-DE')} L
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Schaummittel</div>
                  <div className="text-base font-bold text-slate-200 font-mono-tabular">
                    {resourceTotals.foamLiters.toLocaleString('de-DE')} L
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Atemschutzgeräte (PA)</div>
                  <div className="text-base font-bold text-slate-200 font-mono-tabular">
                    {resourceTotals.paCount} PA
                  </div>
                </div>
              </div>
              {boundVehicles.length > 0 && (
                <div className="text-[11px] text-slate-400 font-mono-tabular truncate pt-2 border-t border-slate-800">
                  {boundVehicles.map((v) => v.callSign || getVehiclePrimaryTitle(v)).join(' · ')}
                </div>
              )}
            </div>
          </div>

          {/* 2. Gefahrenmatrix (4A-1C-4E) + Aktive REGIS 300 Trupps */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#080e1d] border border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-red-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                03. Erkannte Gefahren (4A-1C-4E)
              </div>
              {plan?.lageGefahren && plan.lageGefahren.length > 0 ? (
                <div className="text-xs text-slate-200 leading-relaxed">
                  {plan.lageGefahren.map((g) => GEFAHREN_LABELS[g]).join(' · ')}
                </div>
              ) : (
                <div className="text-xs text-slate-500">
                  Keine Gefahren in der FwDV-100-Matrix markiert.
                </div>
              )}
              {plan?.beurteilungEntwicklung && (
                <div className="pt-2 border-t border-slate-800 text-xs text-slate-300">
                  <span className="text-slate-400">Schadensentwicklung: </span>
                  {plan.beurteilungEntwicklung}
                </div>
              )}
            </div>

            <div className="bg-[#080e1d] border border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                04. Atemschutzüberwachung (Dräger REGIS 300)
              </div>
              {activeRegisSquads.length === 0 ? (
                <div className="text-xs text-slate-500">
                  Derzeit keine laufenden Trupps auf der REGIS 300 Tafel.
                </div>
              ) : (
                <div className="divide-y divide-slate-800/80 text-xs">
                  {activeRegisSquads.map((t) => (
                    <div key={t.channelIndex} className="py-1.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-semibold text-white">
                          Trupp {t.channelIndex + 1}: {t.squadName}
                        </span>
                        {t.missionArea && (
                          <span className="text-slate-400"> · {t.missionArea}</span>
                        )}
                      </div>
                      <span
                        className={`font-mono-tabular font-bold shrink-0 ${
                          t.activeAlarm !== 'none' || t.remMin <= 5
                            ? 'text-red-400'
                            : 'text-emerald-300'
                        }`}
                      >
                        Rest {t.remMin} Min.
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 3. Einsatzabschnitte & Offene Befehle */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#080e1d] border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold text-sky-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                05. Gliederung / Abschnitte ({scopedStructures.length})
              </div>
              {scopedStructures.length === 0 ? (
                <div className="text-xs text-slate-500">Noch keine Abschnitte angelegt.</div>
              ) : (
                <div className="divide-y divide-slate-800/80 text-xs">
                  {scopedStructures.map((st) => (
                    <div key={st.id} className="py-2">
                      <div className="font-semibold text-white">
                        {st.code} · {st.name}
                      </div>
                      <div className="text-slate-400">
                        {st.leader ? `Führung: ${st.leader}` : 'Führung offen'}
                        {st.radioChannel ? ` · Funk: ${st.radioChannel}` : ''}
                        {st.strength ? ` · Stärke: ${st.strength}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#080e1d] border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold text-amber-400">
                06. Offene Befehle ({scopedOrders.length}) &amp; letzte Meldungen
              </div>
              {scopedOrders.length > 0 ? (
                <div className="divide-y divide-slate-800/80 text-xs">
                  {scopedOrders.slice(0, 4).map((ord) => (
                    <div key={ord.id} className="py-1.5">
                      <div className="font-semibold text-white">{ord.einheit}</div>
                      <div className="text-slate-300">
                        {ord.auftrag} {ord.ziel ? `→ ${ord.ziel}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500">Keine offenen Befehle dokumentiert.</div>
              )}

              {urgentMessages.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400">Letzte Meldungen</div>
                  {urgentMessages.map((m) => (
                    <div key={m.id} className="text-xs text-slate-300">
                      <span
                        className={
                          m.priority === 'dringend' ? 'text-red-400 font-semibold' : 'text-sky-300'
                        }
                      >
                        {m.senderName}:
                      </span>{' '}
                      {m.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface HandoverPrintSheetProps {
  activeTenant: TenantConfig;
  incident: IncidentReport | null;
  vehicles: Vehicle[];
  markers: TacticalMarker[];
  commandPlan: CommandPlan | null;
  commandStructures: CommandStructureItem[];
  commandOrders: CommandOrder[];
  chatMessages: ChatMessage[];
  practiceMode?: boolean;
}

export const HandoverPrintSheet: React.FC<HandoverPrintSheetProps> = ({
  activeTenant,
  incident,
  vehicles,
  markers,
  commandPlan,
  commandStructures,
  commandOrders,
  chatMessages,
  practiceMode = false,
}) => {
  const scopedMarkers = incident ? markers.filter((m) => m.incidentId === incident.id) : markers;
  const boundMap = buildBoundMarkersMap(vehicles, scopedMarkers);
  const boundVehicles = vehicles.filter((v) => boundMap.has(v.id));
  const totalWater = boundVehicles.reduce((s, v) => s + (Number(v.waterLiters) || 0), 0);
  const totalFoam = boundVehicles.reduce((s, v) => s + (Number(v.foamLiters) || 0), 0);
  const totalPa = boundVehicles.reduce((s, v) => s + (Number(v.paCount) || 0), 0);

  const scopedStructures = incident
    ? commandStructures.filter((s) => s.incidentId === incident.id)
    : commandStructures;
  const openOrders = (
    incident ? commandOrders.filter((o) => o.incidentId === incident.id) : commandOrders
  ).filter((o) => o.status !== 'erledigt');

  const regis = loadRegisBoard(activeTenant.id, practiceMode);
  const nowMs = Date.now();
  const activeSquads = regis.channels
    .filter((ch) => ch.status === 'running' || ch.status === 'paused')
    .map((ch) => ({
      ...ch,
      remMin: Math.ceil(getChannelRemainingSec(ch, nowMs) / 60),
    }));

  const urgentMsgs = (
    incident
      ? chatMessages.filter((m) => !m.incidentId || m.incidentId === incident.id)
      : chatMessages
  )
    .slice(-5)
    .reverse();

  return (
    <div className="hidden print-only-sheet bg-white text-slate-900 p-6 font-sans text-xs">
      <div className="border-b-2 border-slate-900 pb-3 mb-4 flex items-start justify-between gap-4">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
            60-Sekunden-Übergabe-Briefing · Einsatzleitungswechsel (FwDV 100)
            {practiceMode ? ' · ÜBUNGSMODUS' : ''}
          </div>
          <h1 className="text-xl font-extrabold text-slate-950 mt-0.5">
            {incident
              ? `${incident.incidentNumber} · ${incident.title}`
              : `Allgemeine Lageübersicht · ${activeTenant.name}`}
          </h1>
          <div className="text-slate-600 mt-0.5">
            {activeTenant.name}
            {incident ? ` · Stichwort: ${incident.keyword} · Ort: ${incident.location}` : ''}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[10px] text-slate-500">Druckzeitpunkt</div>
          <div className="text-base font-bold font-mono-tabular">
            {new Intl.DateTimeFormat('de-DE', {
              dateStyle: 'short',
              timeStyle: 'short',
            }).format(new Date())}{' '}
            Uhr
          </div>
          <div className="text-[11px] text-slate-700 mt-0.5">
            Bisheriger EL: <strong>{commandPlan?.einsatzleiter || incident?.commander || '—'}</strong>
          </div>
        </div>
      </div>

      {/* Top Metrics Row */}
      <div className="grid grid-cols-4 gap-3 mb-4">
        <div className="border border-slate-300 rounded p-2.5">
          <div className="text-[10px] text-slate-500 uppercase">Gebundene Fahrzeuge</div>
          <div className="text-lg font-extrabold font-mono-tabular">{boundVehicles.length}</div>
        </div>
        <div className="border border-slate-300 rounded p-2.5">
          <div className="text-[10px] text-slate-500 uppercase">Tankwasser gesamt</div>
          <div className="text-lg font-extrabold font-mono-tabular">
            {totalWater.toLocaleString('de-DE')} L
          </div>
        </div>
        <div className="border border-slate-300 rounded p-2.5">
          <div className="text-[10px] text-slate-500 uppercase">Schaummittel</div>
          <div className="text-lg font-extrabold font-mono-tabular">
            {totalFoam.toLocaleString('de-DE')} L
          </div>
        </div>
        <div className="border border-slate-300 rounded p-2.5">
          <div className="text-[10px] text-slate-500 uppercase">Atemschutz (PA)</div>
          <div className="text-lg font-extrabold font-mono-tabular">{totalPa} PA</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Gefahren & Entschluss */}
        <div className="border border-slate-300 rounded p-3 space-y-2">
          <h2 className="font-bold text-slate-900 uppercase text-[11px] border-b border-slate-200 pb-1">
            1. Gefahren (4A-1C-4E) &amp; Entschluss
          </h2>
          <div>
            <strong>Gefahren: </strong>
            {commandPlan?.lageGefahren && commandPlan.lageGefahren.length > 0
              ? commandPlan.lageGefahren.map((g) => GEFAHREN_LABELS[g]).join(', ')
              : 'Keine markiert'}
          </div>
          {commandPlan?.entschlussZiel && (
            <div>
              <strong>Entschluss / Ziel: </strong>
              {commandPlan.entschlussZiel}
            </div>
          )}
          {commandPlan?.beurteilungEntwicklung && (
            <div>
              <strong>Entwicklung: </strong>
              {commandPlan.beurteilungEntwicklung}
            </div>
          )}
          {boundVehicles.length > 0 && (
            <div className="pt-1 border-t border-slate-200 text-[11px]">
              <strong>Gebundene Mittel: </strong>
              {boundVehicles.map((v) => v.callSign || getVehiclePrimaryTitle(v)).join(' · ')}
            </div>
          )}
        </div>

        {/* Atemschutz REGIS 300 */}
        <div className="border border-slate-300 rounded p-3 space-y-2">
          <h2 className="font-bold text-slate-900 uppercase text-[11px] border-b border-slate-200 pb-1">
            2. Atemschutzüberwachung (Dräger REGIS 300)
          </h2>
          {activeSquads.length === 0 ? (
            <div className="text-slate-500">Keine laufenden PA-Trupps auf der Tafel.</div>
          ) : (
            <div className="space-y-1.5">
              {activeSquads.map((t) => (
                <div key={t.channelIndex} className="flex items-center justify-between border-b border-slate-100 pb-1">
                  <div>
                    <strong>
                      Trupp {t.channelIndex + 1} ({t.squadName})
                    </strong>
                    {t.missionArea ? ` · ${t.missionArea}` : ''}
                    {t.check1PressureBar ? ` · 1/3: ${t.check1PressureBar} bar` : ''}
                    {t.check2PressureBar ? ` · 2/3: ${t.check2PressureBar} bar` : ''}
                  </div>
                  <strong className="font-mono-tabular">Rest {t.remMin} Min.</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Abschnitte */}
        <div className="border border-slate-300 rounded p-3 space-y-1.5">
          <h2 className="font-bold text-slate-900 uppercase text-[11px] border-b border-slate-200 pb-1">
            3. Gliederung / Einsatzabschnitte ({scopedStructures.length})
          </h2>
          {scopedStructures.length === 0 ? (
            <div className="text-slate-500">Keine Abschnitte angelegt.</div>
          ) : (
            scopedStructures.map((st) => (
              <div key={st.id} className="border-b border-slate-100 pb-1">
                <strong>
                  {st.code} · {st.name}
                </strong>{' '}
                — Führung: {st.leader || 'offen'}
                {st.radioChannel ? ` · Funk: ${st.radioChannel}` : ''}
                {st.strength ? ` · Stärke: ${st.strength}` : ''}
              </div>
            ))
          )}
        </div>

        {/* Offene Befehle & Meldungen */}
        <div className="border border-slate-300 rounded p-3 space-y-1.5">
          <h2 className="font-bold text-slate-900 uppercase text-[11px] border-b border-slate-200 pb-1">
            4. Offene Befehle ({openOrders.length}) &amp; letzte Meldungen
          </h2>
          {openOrders.length === 0 ? (
            <div className="text-slate-500">Keine offenen Befehle.</div>
          ) : (
            openOrders.slice(0, 5).map((o) => (
              <div key={o.id} className="border-b border-slate-100 pb-1">
                <strong>{o.einheit}:</strong> {o.auftrag} {o.ziel ? `→ ${o.ziel}` : ''}
              </div>
            ))
          )}
          {urgentMsgs.length > 0 && (
            <div className="pt-1 border-t border-slate-200 space-y-1">
              <div className="font-bold text-[10px] uppercase text-slate-600">Letzte Meldungen</div>
              {urgentMsgs.map((m) => (
                <div key={m.id}>
                  <strong>{m.senderName}:</strong> {m.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Handover signature line */}
      <div className="mt-5 pt-3 border-t border-slate-400 grid grid-cols-3 gap-6 text-[11px] text-slate-600">
        <div>
          <div className="h-6 border-b border-slate-400" />
          <div className="mt-1">Übergeben durch (bisheriger EL)</div>
        </div>
        <div>
          <div className="h-6 border-b border-slate-400" />
          <div className="mt-1">Übernommen durch (neuer EL)</div>
        </div>
        <div>
          <div className="h-6 border-b border-slate-400" />
          <div className="mt-1">Uhrzeit der Übergabe</div>
        </div>
      </div>
    </div>
  );
};
