import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  Flame,
  Gauge,
  Map as MapIcon,
  Ruler,
  Save,
  ShieldCheck,
  Truck,
  Wind,
} from 'lucide-react';
import { IncidentReport, TacticalMarker, TenantConfig, UserProfile, Vehicle } from '../types';
import { PageHeader } from './PageHeader';
import { updateIncident } from '../lib/firestoreService';
import {
  buildBoundMarkersMap,
  getVehicleDepartmentLabel,
  getVehiclePrimaryTitle,
} from '../lib/vehicleBinding';

interface WaterCalculatorViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  incidents: IncidentReport[];
  vehicles: Vehicle[];
  markers: TacticalMarker[];
  practiceMode?: boolean;
  onPracticeLogIncident?: (incidentId: string, logLine: string) => void;
  onRefresh: () => Promise<void>;
  onOpenMapMeasure: () => void;
  onOpenHydrants: () => void;
  onOpenAsue: () => void;
}

type FlowRateOption = 400 | 800 | 1200;

const FLOW_RATE_META: Record<
  FlowRateOption,
  { label: string; frictionBarPer100m: number; description: string }
> = {
  400: {
    label: '400 L/min',
    frictionBarPer100m: 0.3,
    description: '2× C-Rohr oder 1× B-Rohr (kleiner/mittlerer Brand)',
  },
  800: {
    label: '800 L/min',
    frictionBarPer100m: 1.1,
    description: 'Standard-Förderstrecke (z. B. 1× B-Rohr + 2× C-Rohr)',
  },
  1200: {
    label: '1.200 L/min',
    frictionBarPer100m: 2.4,
    description: 'Hohe Wasserabgabe (Doppel-B-Leitung empfohlen)',
  },
};

const DISTANCE_PRESETS = [100, 200, 300, 500, 800, 1000];

function formatClockNow(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export const WaterCalculatorView: React.FC<WaterCalculatorViewProps> = ({
  activeTenant,
  incidents,
  vehicles,
  markers,
  practiceMode = false,
  onPracticeLogIncident,
  onRefresh,
  onOpenMapMeasure,
  onOpenHydrants,
  onOpenAsue,
}) => {
  const [distanceMeters, setDistanceMeters] = useState<number>(300);
  const [elevationDiffMeters, setElevationDiffMeters] = useState<number>(0);
  const [flowRate, setFlowRate] = useState<FlowRateOption>(800);
  const [linesCount, setLinesCount] = useState<1 | 2>(1);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [savingNote, setSavingNote] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const activeIncidents = useMemo(
    () => incidents.filter((i) => i.status !== 'abgeschlossen'),
    [incidents]
  );

  const targetIncident = useMemo(() => {
    if (selectedIncidentId) {
      return incidents.find((i) => i.id === selectedIncidentId) || null;
    }
    return activeIncidents[0] || incidents[0] || null;
  }, [activeIncidents, incidents, selectedIncidentId]);

  // Hydraulics calculation (DIN / FwDV approximation for B-75 hose lines)
  const calc = useMemo(() => {
    const safeDist = Math.max(0, Math.min(5000, distanceMeters));
    const perLineFlow: FlowRateOption =
      linesCount === 2 ? (flowRate === 1200 ? 800 : 400) : flowRate;
    const frictionPer100 = FLOW_RATE_META[perLineFlow].frictionBarPer100m;
    const frictionBar = Number(((safeDist / 100) * frictionPer100).toFixed(1));
    const geodeticBar = Number((elevationDiffMeters * 0.1).toFixed(1));
    const totalLossBar = Number(Math.max(0, frictionBar + geodeticBar).toFixed(1));
    const hosesPerLineBase = Math.ceil(safeDist / 20);
    const hosesPerLineWithReserve = Math.ceil(hosesPerLineBase * 1.1);
    const totalBHoses = hosesPerLineWithReserve * linesCount;
    // Standard pump output ~8 bar, minimum entrance pressure 1.5 bar -> ~6.5 bar usable head per pump
    const pumpsNeeded = Math.max(1, Math.ceil((totalLossBar + 2) / 6.5));
    const boosterPumps = Math.max(0, pumpsNeeded - 1);
    const recommendedPumpSpacingMeters =
      boosterPumps > 0 ? Math.round(safeDist / pumpsNeeded) : safeDist;

    return {
      safeDist,
      frictionBar,
      geodeticBar,
      totalLossBar,
      hosesPerLineBase,
      hosesPerLineWithReserve,
      totalBHoses,
      pumpsNeeded,
      boosterPumps,
      recommendedPumpSpacingMeters,
    };
  }, [distanceMeters, elevationDiffMeters, flowRate, linesCount]);

  // Live water, foam, and PA balance of all vehicles currently bound on the Lagekarte
  const boundSummary = useMemo(() => {
    const boundMap = buildBoundMarkersMap(vehicles, markers);
    const boundVehicles = vehicles.filter((v) => boundMap.has(v.id));
    let totalWaterLiters = 0;
    let totalFoamLiters = 0;
    let totalPaCount = 0;

    for (const v of boundVehicles) {
      totalWaterLiters += Number(v.waterLiters || 0);
      totalFoamLiters += Number(v.foamLiters || 0);
      totalPaCount += Number(v.paCount || 0);
    }

    return {
      boundVehicles,
      totalWaterLiters,
      totalFoamLiters,
      totalPaCount,
      minutesAt400: totalWaterLiters > 0 ? Math.floor(totalWaterLiters / 400) : 0,
      minutesAt800: totalWaterLiters > 0 ? Math.floor(totalWaterLiters / 800) : 0,
    };
  }, [markers, vehicles]);

  const handleSaveToIncident = async () => {
    if (!targetIncident) return;
    setSavingNote(true);
    setSaveFeedback(null);
    const line = `[${formatClockNow()} · Wasserrechner] Förderstrecke ${calc.safeDist} m (${linesCount}× B-Leitung, ${flowRate} L/min, Höhe ${
      elevationDiffMeters >= 0 ? `+${elevationDiffMeters}` : elevationDiffMeters
    } m): ${calc.totalBHoses} B-Schläuche (inkl. 10 % Res.), Druckverlust ${calc.totalLossBar.toFixed(
      1
    )} bar, Pumpen gesamt: ${calc.pumpsNeeded} (${calc.boosterPumps} Verstärker). Gebundener Wasservorrat auf Karte: ${boundSummary.totalWaterLiters.toLocaleString(
      'de-DE'
    )} L (${boundSummary.boundVehicles.length} Fzg.).`;

    try {
      if (practiceMode && onPracticeLogIncident) {
        onPracticeLogIncident(targetIncident.id, line);
      } else {
        const nextSummary = targetIncident.summary
          ? `${targetIncident.summary}\n${line}`
          : line;
        await updateIncident(targetIncident.id, {
          summary: nextSummary.slice(-2950),
        });
        await onRefresh();
      }
      setSaveFeedback(`Berechnung in Einsatznotiz „${targetIncident.incidentNumber}“ gespeichert.`);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`Wasserversorgung · ${activeTenant.shortName}`}
        title="Wasser- & Förderstrecken-Rechner"
        subtitle="B-Schlauchbedarf, Druckverlust, Verstärkerpumpen und den gesamten gebundenen Löschwasservorrat in Sekunden ermitteln."
        guideTitle="So nutzen Sie den Wasserrechner"
        guideSteps={[
          {
            title: 'Strecke & Werte wählen',
            detail:
              'Entfernung, Höhenunterschied und Förderstrom unten einstellen oder direkt auf der Lagekarte ausmessen.',
          },
          {
            title: 'Bedarf sofort ablesen',
            detail:
              'Benötigte B-Schläuche (inkl. 10 % Reserve), Druckverlust in bar und Verstärkerpumpen werden live berechnet.',
          },
          {
            title: 'In Einsatznotiz sichern',
            detail:
              'Ergebnis mit einem Klick in die aktive Einsatznotiz übernehmen oder Hydranten in der Nähe prüfen.',
          },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenMapMeasure}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Ruler className="w-3.5 h-3.5" />
              Strecke auf Lagekarte messen
            </button>
            <button
              type="button"
              onClick={onOpenHydrants}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-sky-200 bg-[#0b1224] border border-sky-500/40 hover:bg-[#111c36] rounded-lg transition-colors whitespace-nowrap"
            >
              <Droplets className="w-3.5 h-3.5 text-sky-400" />
              Hydrantenkarte
            </button>
            <button
              type="button"
              onClick={onOpenAsue}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-950 bg-yellow-400 hover:bg-yellow-300 rounded-lg transition-colors whitespace-nowrap"
            >
              <Gauge className="w-3.5 h-3.5" />
              Atemschutztafel (FwDV 7)
            </button>
          </div>
        }
      />

      {/* Top Live KPI Strip from Lagekarte */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Löschwasser auf Lagekarte</span>
            <Droplets className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-white">
            {boundSummary.totalWaterLiters.toLocaleString('de-DE')} L
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {boundSummary.totalWaterLiters > 0
              ? `~${boundSummary.minutesAt400} Min @ 400 L/min · ~${boundSummary.minutesAt800} Min @ 800 L/min`
              : 'Noch keine Tankfahrzeuge auf der Lagekarte gebunden'}
          </div>
        </div>

        <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Gebundene Fahrzeuge</span>
            <Truck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-white">
            {boundSummary.boundVehicles.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Automatisch aus der aktuellen Lagekarte addiert
          </div>
        </div>

        <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Schaummittel gebunden</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-white">
            {boundSummary.totalFoamLiters.toLocaleString('de-DE')} L
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Mitgeführter Vorrat der gebundenen Kräfte
          </div>
        </div>

        <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>PA-Geräte an der Einsatzstelle</span>
            <Wind className="w-4 h-4 text-yellow-400" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-white">
            {boundSummary.totalPaCount} PA
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Verfügbare Atemschutzgeräte laut Fahrzeugbestand
          </div>
        </div>
      </div>

      {/* Main 2-Column Calculator + Live Vehicle Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Interactive Förderstrecken-Rechner */}
        <section className="xl:col-span-7 bg-[#0b1224] border border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Ruler className="w-4 h-4 text-sky-400" />
                Förderstrecke &amp; Druckverlust berechnen (B-75)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Richtwerte nach FwDV / DIN bei 8 bar Pumpenausgangsdruck und min. 1,5 bar
                Eingangsdruck.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenMapMeasure}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-200 bg-sky-500/15 border border-sky-500/40 hover:bg-sky-500/25 rounded-lg whitespace-nowrap"
            >
              <MapIcon className="w-3.5 h-3.5" />
              Auf Karte abstecken
            </button>
          </div>

          {/* Distance Control */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="water-calc-distance"
                className="text-xs font-semibold text-slate-200"
              >
                Förderstrecke (Entfernung Wasserentnahme → Brandstelle)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="water-calc-distance"
                  type="number"
                  min={0}
                  max={5000}
                  step={10}
                  value={distanceMeters}
                  onChange={(e) => setDistanceMeters(Math.max(0, Number(e.target.value) || 0))}
                  className="w-24 px-2.5 py-1 text-right text-sm font-bold font-mono-tabular text-white bg-[#050914] border border-slate-700 rounded-md focus:outline-none focus:border-blue-500"
                />
                <span className="text-xs text-slate-400 font-semibold">m</span>
              </div>
            </div>
            <input
              type="range"
              min={20}
              max={2000}
              step={20}
              value={Math.min(2000, distanceMeters)}
              onChange={(e) => setDistanceMeters(Number(e.target.value))}
              className="w-full accent-blue-500 cursor-pointer"
              aria-label="Entfernung in Metern"
            />
            <div className="flex flex-wrap gap-1.5">
              {DISTANCE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDistanceMeters(preset)}
                  className={`px-2.5 py-1 text-xs font-mono-tabular font-medium rounded-md border transition-colors ${
                    distanceMeters === preset
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#050914] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {preset} m
                </button>
              ))}
            </div>
          </div>

          {/* Elevation & Flow Rate & Parallel Lines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 bg-[#070d1c] border border-slate-800/90 rounded-lg p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="water-calc-elevation"
                  className="text-xs font-semibold text-slate-200"
                >
                  Höhenunterschied
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id="water-calc-elevation"
                    type="number"
                    min={-100}
                    max={250}
                    step={1}
                    value={elevationDiffMeters}
                    onChange={(e) => setElevationDiffMeters(Number(e.target.value) || 0)}
                    className="w-20 px-2 py-1 text-right text-xs font-bold font-mono-tabular text-white bg-[#050914] border border-slate-700 rounded-md focus:outline-none focus:border-blue-500"
                  />
                  <span className="text-xs text-slate-400">m</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                Steigung (+) erhöht den Druckbedarf um 1 bar je 10 m Höhe; Gefälle (–) entlastet.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[-10, 0, 10, 20, 40].map((elev) => (
                  <button
                    key={elev}
                    type="button"
                    onClick={() => setElevationDiffMeters(elev)}
                    className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded border ${
                      elevationDiffMeters === elev
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#050914] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {elev > 0 ? `+${elev} m` : `${elev} m`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 bg-[#070d1c] border border-slate-800/90 rounded-lg p-3.5">
              <div className="text-xs font-semibold text-slate-200">Leitungsaufbau</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLinesCount(1)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-colors ${
                    linesCount === 1
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#050914] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div>1× B-Leitung</div>
                  <div className="text-[10px] opacity-80 font-normal">Standard</div>
                </button>
                <button
                  type="button"
                  onClick={() => setLinesCount(2)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-colors ${
                    linesCount === 2
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#050914] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div>2× B-Leitung</div>
                  <div className="text-[10px] opacity-80 font-normal">Doppelleitung</div>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Eine Doppelleitung senkt den Reibungsverlust bei großen Wassermengen deutlich.
              </p>
            </div>
          </div>

          {/* Flow Rate Selection */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-200">Gewünschter Förderstrom</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {([400, 800, 1200] as FlowRateOption[]).map((rate) => {
                const meta = FLOW_RATE_META[rate];
                const active = flowRate === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setFlowRate(rate)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-[#070d1c] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-sm font-bold font-mono-tabular">{meta.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{meta.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Result Panel */}
          <div className="bg-[#060c1b] border border-sky-500/35 rounded-xl p-4 space-y-4">
            <div className="text-xs font-bold text-sky-300 uppercase tracking-wide">
              Ergebnis für {calc.safeDist} m · {linesCount}× B-Leitung · {flowRate} L/min
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-[#0b1224] border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">B-Schläuche (20 m)</div>
                <div className="text-xl font-bold font-mono-tabular text-white mt-0.5">
                  {calc.totalBHoses} Stk.
                </div>
                <div className="text-[10px] text-slate-400">inkl. 10 % Reserve</div>
              </div>
              <div className="bg-[#0b1224] border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">Druckverlust gesamt</div>
                <div className="text-xl font-bold font-mono-tabular text-amber-300 mt-0.5">
                  {calc.totalLossBar.toFixed(1)} bar
                </div>
                <div className="text-[10px] text-slate-400">
                  Reibung {calc.frictionBar.toFixed(1)} · Höhe{' '}
                  {calc.geodeticBar >= 0 ? `+${calc.geodeticBar.toFixed(1)}` : calc.geodeticBar.toFixed(1)}
                </div>
              </div>
              <div className="bg-[#0b1224] border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">Pumpen gesamt</div>
                <div className="text-xl font-bold font-mono-tabular text-emerald-300 mt-0.5">
                  {calc.pumpsNeeded}
                </div>
                <div className="text-[10px] text-slate-400">
                  davon {calc.boosterPumps} Verstärker
                </div>
              </div>
              <div className="bg-[#0b1224] border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">Pumpen-Abstand</div>
                <div className="text-xl font-bold font-mono-tabular text-sky-300 mt-0.5">
                  ~{calc.recommendedPumpSpacingMeters} m
                </div>
                <div className="text-[10px] text-slate-400">
                  {calc.boosterPumps === 0 ? '1 Pumpe ausreichend' : 'empf. Abstand'}
                </div>
              </div>
            </div>

            {/* Save directly into Einsatznotiz */}
            <div className="pt-3 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <select
                  value={targetIncident?.id || ''}
                  onChange={(e) => setSelectedIncidentId(e.target.value)}
                  aria-label="Ziel-Einsatznotiz auswählen"
                  className="flex-1 px-2.5 py-1.5 text-xs bg-[#0b1224] border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  {incidents.length === 0 ? (
                    <option value="">Keine Einsatznotiz vorhanden</option>
                  ) : (
                    incidents.map((inc) => (
                      <option key={inc.id} value={inc.id}>
                        {inc.incidentNumber} · {inc.title}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <button
                type="button"
                disabled={!targetIncident || savingNote}
                onClick={() => void handleSaveToIncident()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {savingNote ? 'Speichert...' : 'In Einsatznotiz speichern'}
              </button>
            </div>

            {saveFeedback && (
              <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 rounded-lg px-3 py-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{saveFeedback}</span>
              </div>
            )}
          </div>
        </section>

        {/* Right: Bound Vehicles Water & PA Breakdown */}
        <section className="xl:col-span-5 bg-[#0b1224] border border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="pb-3 border-b border-slate-800">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Gebundener Wasservorrat &amp; PA auf Lagekarte
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Jedes Fahrzeug, das auf der Lagekarte platziert ist, wird hier live summiert.
            </p>
          </div>

          {boundSummary.boundVehicles.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-[#070d1c] border border-dashed border-slate-800 rounded-xl space-y-3">
              <Truck className="w-8 h-8 text-slate-500" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-200">
                  Noch keine Fahrzeuge auf der Lagekarte gebunden
                </div>
                <p className="text-xs text-slate-400 max-w-xs">
                  Ziehen Sie Fahrzeuge auf die Lagekarte, um den gesamten Löschwasser-, Schaum- und
                  Atemschutzvorrat automatisch zu berechnen.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenMapMeasure}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
              >
                Zur Lagekarte wechseln
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto max-h-[430px] pr-1">
              {boundSummary.boundVehicles.map((v) => (
                <div
                  key={v.id}
                  className="bg-[#070d1c] border border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {getVehiclePrimaryTitle(v)}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {getVehicleDepartmentLabel(v)} · {v.callSign}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-right font-mono-tabular">
                    <div className="px-2 py-1 rounded bg-sky-500/15 border border-sky-500/30 text-[11px] font-semibold text-sky-200">
                      {(v.waterLiters || 0).toLocaleString('de-DE')} L
                    </div>
                    {Number(v.paCount || 0) > 0 && (
                      <div className="px-2 py-1 rounded bg-yellow-400/15 border border-yellow-400/35 text-[11px] font-semibold text-yellow-200">
                        {v.paCount} PA
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Reference Box for Beginners */}
          <div className="mt-auto bg-[#070d1c] border border-slate-800 rounded-lg p-3.5 space-y-1.5 text-[11px] text-slate-300">
            <div className="font-bold text-slate-200">Kurz-Merkregel (B-75-Leitung):</div>
            <div>• 1 B-Schlauch = 20 m Länge (immer ~10 % Reserve einplanen).</div>
            <div>• 10 m Höhenunterschied bergauf = +1,0 bar Druckverlust.</div>
            <div>• 800 L/min in 1× B-Leitung ≈ 1,1 bar Reibungsverlust je 100 m.</div>
          </div>
        </section>
      </div>
    </div>
  );
};
