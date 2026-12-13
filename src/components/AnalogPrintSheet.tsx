import React from 'react';
import {
  CommandOrder,
  CommandPlan,
  CommandStructureItem,
  IncidentReport,
  MapDrawing,
  TacticalMarker,
  TenantConfig,
  Vehicle,
} from '../types';
import { computeTacticalMapGrid } from '../lib/tacticalExport';
import { buildBoundMarkersMap, getVehiclePrimaryTitle, stripVehicleIdTag } from '../lib/vehicleBinding';

interface AnalogPrintSheetProps {
  tenant: TenantConfig;
  incident: IncidentReport | null;
  markers: TacticalMarker[];
  drawings: MapDrawing[];
  vehicles: Vehicle[];
  commandPlan: CommandPlan | null;
  commandStructures: CommandStructureItem[];
  commandOrders: CommandOrder[];
}

export const AnalogPrintSheet: React.FC<AnalogPrintSheetProps> = ({
  tenant,
  incident,
  markers,
  drawings,
  vehicles,
  commandPlan,
  commandStructures,
  commandOrders,
}) => {
  const nowStr = new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const grid = computeTacticalMapGrid(
    markers,
    drawings,
    incident?.lat ?? tenant.centerLat,
    incident?.lng ?? tenant.centerLng
  );
  const boundMap = buildBoundMarkersMap(vehicles, markers);
  const boundVehicles = vehicles.filter((v) => boundMap.has(v.id));

  return (
    <div className="print-only-sheet hidden print:block bg-white text-slate-950 p-4 text-xs">
      {/* Page 1: Analog Magnetic Board Tactical Map */}
      <div className="print-page-break-after">
        <div className="flex items-center justify-between border-b-2 border-slate-900 pb-2 mb-3">
          <div>
            <div className="text-base font-bold">Einsatzführung Online · {tenant.name}</div>
            <div className="text-[11px] text-slate-700">
              Analog-Rückfallbogen · Taktische Lagekarte (Raster A1–H6 für Magnettafel / Folie)
            </div>
          </div>
          <div className="text-right font-mono-tabular">
            <div className="font-bold">
              {incident ? `${incident.incidentNumber} · ${incident.keyword}` : 'Gesamtlage'}
            </div>
            <div>Stand: {nowStr} Uhr</div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3 items-start">
          {/* Vector Tactical Grid */}
          <div className="col-span-8">
            <svg
              viewBox="0 0 800 560"
              className="w-full h-auto border-2 border-slate-900 bg-white"
            >
              {/* Grid lines */}
              {grid.cols.map((col, idx) => {
                const x = (idx / grid.cols.length) * 800;
                return (
                  <g key={col}>
                    {idx > 0 && (
                      <line x1={x} y1={0} x2={x} y2={560} stroke="#CBD5E1" strokeWidth={1} />
                    )}
                    <text
                      x={x + 800 / grid.cols.length / 2}
                      y={16}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill="#475569"
                    >
                      {col}
                    </text>
                  </g>
                );
              })}
              {grid.rows.map((row, idx) => {
                const y = (idx / grid.rows.length) * 560;
                return (
                  <g key={row}>
                    {idx > 0 && (
                      <line x1={0} y1={y} x2={800} y2={y} stroke="#CBD5E1" strokeWidth={1} />
                    )}
                    <text
                      x={12}
                      y={y + 560 / grid.rows.length / 2 + 4}
                      fontSize="12"
                      fontWeight="700"
                      fill="#475569"
                    >
                      {row}
                    </text>
                  </g>
                );
              })}

              {/* Drawings */}
              {drawings.map((drw) => {
                if (!drw.points || drw.points.length < 2) return null;
                const pts = drw.points
                  .map((p) => {
                    const pr = grid.project(p.lat, p.lng);
                    return `${(pr.nx * 800).toFixed(1)},${(pr.ny * 560).toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <polyline
                    key={drw.id}
                    points={pts}
                    fill="none"
                    stroke={drw.color === '#ffffff' ? '#334155' : drw.color}
                    strokeWidth={Math.max(2, drw.strokeWeight || 4)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })}

              {/* Markers */}
              {markers.map((m, i) => {
                const pr = grid.project(m.lat, m.lng);
                const cx = pr.nx * 800;
                const cy = pr.ny * 560;
                const fill =
                  m.category === 'fuehrung' || m.symbolType === 'ELW'
                    ? '#CA8A04'
                    : m.category === 'wasser'
                      ? '#0284C7'
                      : m.category === 'einheiten'
                        ? '#DC2626'
                        : '#1E293B';
                return (
                  <g key={m.id}>
                    <rect
                      x={cx - 14}
                      y={cy - 10}
                      width={28}
                      height={20}
                      rx={3}
                      fill={fill}
                      stroke="#0F172A"
                      strokeWidth={1.6}
                    />
                    <text
                      x={cx}
                      y={cy + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="800"
                      fill="#FFFFFF"
                    >
                      {i + 1}
                    </text>
                    <text
                      x={cx}
                      y={cy + 22}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#0F172A"
                    >
                      {(m.callSign || m.label).slice(0, 18)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Index Legend */}
          <div className="col-span-4 border border-slate-900 p-2.5">
            <div className="font-bold border-b border-slate-400 pb-1 mb-1.5">
              Zeichen-Index ({markers.length})
            </div>
            {markers.length === 0 ? (
              <div className="text-slate-600">Keine Taktischen Zeichen vorhanden.</div>
            ) : (
              <div className="space-y-1">
                {markers.slice(0, 26).map((m, idx) => {
                  const pr = grid.project(m.lat, m.lng);
                  return (
                    <div key={m.id} className="text-[10px] leading-tight border-b border-slate-200 pb-0.5">
                      <span className="font-bold font-mono-tabular">
                        #{idx + 1} [{pr.gridRef}] {m.symbolType}:
                      </span>{' '}
                      <span>{m.label}</span>
                      {m.callSign ? ` (${m.callSign})` : ''}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Page 2: FwDV 100 Structures, Vehicles & Orders */}
      <div className="space-y-4">
        <div className="border-b-2 border-slate-900 pb-1.5 flex justify-between">
          <span className="font-bold text-sm">
            FwDV 100 Rückfallbogen · {tenant.name}
          </span>
          <span className="font-mono-tabular">
            Stufe {commandPlan?.fuehrungsstufe || '–'} · EL: {commandPlan?.einsatzleiter || incident?.commander || '–'}
          </span>
        </div>

        <div>
          <div className="font-bold mb-1">
            Abschnitte (EA/UA), Bereitstellungsräume (BR) & Schadenskonten (SK) ({commandStructures.length})
          </div>
          <table className="w-full border-collapse border border-slate-700 text-[10px]">
            <thead>
              <tr className="bg-slate-200">
                <th className="border border-slate-700 p-1 text-left">Kennung</th>
                <th className="border border-slate-700 p-1 text-left">Bezeichnung</th>
                <th className="border border-slate-700 p-1 text-left">Leitung / Funk</th>
                <th className="border border-slate-700 p-1 text-left">Fahrzeuge / Reserve</th>
              </tr>
            </thead>
            <tbody>
              {commandStructures.map((st) => (
                <tr key={st.id}>
                  <td className="border border-slate-400 p-1 font-bold font-mono-tabular">{st.code}</td>
                  <td className="border border-slate-400 p-1">{st.name}</td>
                  <td className="border border-slate-400 p-1">
                    {st.leader || '–'} {st.radioChannel ? `(${st.radioChannel})` : ''}
                  </td>
                  <td className="border border-slate-400 p-1">
                    {(st.assignedVehicles || []).join(', ') || '–'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <div className="font-bold mb-1">
            Gebundene Einsatzfahrzeuge ({boundVehicles.length})
          </div>
          <table className="w-full border-collapse border border-slate-700 text-[10px]">
            <thead>
              <tr className="bg-slate-200">
                <th className="border border-slate-700 p-1 text-left">Funkrufname</th>
                <th className="border border-slate-700 p-1 text-left">Typ</th>
                <th className="border border-slate-700 p-1 text-left">Wasser / PA</th>
                <th className="border border-slate-700 p-1 text-left">Notiz</th>
              </tr>
            </thead>
            <tbody>
              {boundVehicles.map((v) => {
                const mk = boundMap.get(v.id);
                return (
                  <tr key={v.id}>
                    <td className="border border-slate-400 p-1 font-bold font-mono-tabular">
                      {v.callSign || getVehiclePrimaryTitle(v)}
                    </td>
                    <td className="border border-slate-400 p-1">{v.vehicleType}</td>
                    <td className="border border-slate-400 p-1 font-mono-tabular">
                      {v.waterLiters || 0} L / {v.paCount || 0} PA
                    </td>
                    <td className="border border-slate-400 p-1">
                      {stripVehicleIdTag(mk?.notes || '') || '–'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {commandOrders.length > 0 && (
          <div>
            <div className="font-bold mb-1">5-Punkte-Befehlsbuch ({commandOrders.length})</div>
            <table className="w-full border-collapse border border-slate-700 text-[10px]">
              <thead>
                <tr className="bg-slate-200">
                  <th className="border border-slate-700 p-1 text-left">Zeit</th>
                  <th className="border border-slate-700 p-1 text-left">Einheit</th>
                  <th className="border border-slate-700 p-1 text-left">Auftrag / Mittel / Ziel / Weg</th>
                  <th className="border border-slate-700 p-1 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {commandOrders.slice(0, 14).map((ord) => (
                  <tr key={ord.id}>
                    <td className="border border-slate-400 p-1 font-mono-tabular">{ord.issuedAt}</td>
                    <td className="border border-slate-400 p-1 font-bold">{ord.einheit}</td>
                    <td className="border border-slate-400 p-1">
                      {ord.auftrag}
                      {ord.mittel ? ` · Mittel: ${ord.mittel}` : ''}
                      {ord.ziel ? ` · Ziel: ${ord.ziel}` : ''}
                      {ord.weg ? ` · Weg: ${ord.weg}` : ''}
                    </td>
                    <td className="border border-slate-400 p-1">{ord.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
