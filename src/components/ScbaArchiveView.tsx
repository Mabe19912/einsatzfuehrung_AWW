import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  BrigadeId,
  IncidentReport,
  ScbaDeploymentKind,
  ScbaDeploymentRecord,
  TenantConfig,
  UserProfile,
  WorkScope,
} from '../types';
import { getScopedOperatorIdentity } from '../lib/operatorIdentity';
import { PageHeader } from './PageHeader';

interface ScbaArchiveViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  activeBrigadeId: BrigadeId;
  workMode: WorkScope;
  records: ScbaDeploymentRecord[];
  incidents: IncidentReport[];
  practiceMode?: boolean;
  onCreateRecord: (
    payload: Omit<ScbaDeploymentRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
  onOpenBoard: () => void;
}

const KIND_LABELS: Record<ScbaDeploymentKind, string> = {
  einsatz: 'Einsatz',
  uebung: 'Übung',
  belastungsuebung: 'Belastungsübung',
};

function formatGermanDate(iso: string): string {
  if (!iso || !iso.includes('-')) return iso || '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y}`;
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ').trim();
  if (s.includes(';') || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Generates a Fox.112-compatible CSV export (UTF-8 with BOM, semicolon-delimited, German dates).
 * One row per Atemschutzgeräteträger (AGT) so every individual carrier can be imported/copied into Fox.112.
 */
function buildFox112Csv(records: ScbaDeploymentRecord[]): string {
  const headers = [
    'Datum',
    'Einsatzart',
    'Einsatznummer',
    'Einsatz_Stichwort',
    'Geraetetraeger',
    'Funktion_Trupp',
    'Funkrufname',
    'Taetigkeit_Abschnitt',
    'Geraetetyp',
    'Geraetenummern',
    'Startzeit',
    'Endzeit',
    'Dauer_Minuten',
    'Anfangsdruck_bar',
    'Druck_1_3_bar',
    'Druck_2_3_bar',
    'Enddruck_bar',
    'Ueberwacher_ASUE',
    'Bemerkung',
  ];

  const rows: string[] = [headers.join(';')];

  for (const r of records) {
    const members = [
      { name: r.member1?.trim(), role: `${r.squadName} (Truppführer)` },
      { name: r.member2?.trim(), role: `${r.squadName} (Truppmann)` },
      { name: r.member3?.trim(), role: `${r.squadName} (3. Mann)` },
    ].filter((m) => Boolean(m.name));

    const effectiveRows =
      members.length > 0 ? members : [{ name: '(Geräteträger offen)', role: r.squadName }];

    for (const m of effectiveRows) {
      rows.push(
        [
          formatGermanDate(r.deploymentDate),
          KIND_LABELS[r.deploymentKind] || 'Einsatz',
          r.incidentNumber || '',
          r.incidentTitle || '',
          m.name,
          m.role,
          r.radioCallSign || '',
          r.missionArea || '',
          r.deviceType || 'PA 300 bar',
          r.deviceNumbers || '',
          r.startTime || '',
          r.endTime || '',
          r.durationMinutes || 0,
          r.startPressureBar || '',
          r.check1PressureBar || '',
          r.check2PressureBar || '',
          r.endPressureBar || '',
          r.supervisorName || '',
          r.notes || '',
        ]
          .map(escapeCsvCell)
          .join(';')
      );
    }
  }

  return `\uFEFF${rows.join('\r\n')}`;
}

export const ScbaArchiveView: React.FC<ScbaArchiveViewProps> = ({
  currentUser,
  activeTenant,
  activeBrigadeId,
  workMode,
  records,
  incidents,
  practiceMode = false,
  onCreateRecord,
  onDeleteRecord,
  onOpenBoard,
}) => {
  const defaultSupervisor = getScopedOperatorIdentity(currentUser, activeTenant).displayName;

  const [searchTerm, setSearchTerm] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ScbaDeploymentKind>('all');
  const [incidentFilter, setIncidentFilter] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Manual Entry Form State
  const [deploymentDate, setDeploymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [deploymentKind, setDeploymentKind] = useState<ScbaDeploymentKind>(() =>
    practiceMode ? 'uebung' : 'einsatz'
  );
  const [incidentId, setIncidentId] = useState('');
  const [squadName, setSquadName] = useState('Angriffstrupp');
  const [radioCallSign, setRadioCallSign] = useState('');
  const [deviceType, setDeviceType] = useState('Standard PA (30 Min.)');
  const [deviceNumbers, setDeviceNumbers] = useState('');
  const [member1, setMember1] = useState('');
  const [member2, setMember2] = useState('');
  const [member3, setMember3] = useState('');
  const [missionArea, setMissionArea] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [startPressureBar, setStartPressureBar] = useState('300');
  const [endPressureBar, setEndPressureBar] = useState('80');
  const [notes, setNotes] = useState('');

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((r) => {
      if (kindFilter !== 'all' && r.deploymentKind !== kindFilter) return false;
      if (incidentFilter !== 'all' && r.incidentId !== incidentFilter) return false;
      if (!q) return true;
      return (
        (r.squadName || '').toLowerCase().includes(q) ||
        (r.member1 || '').toLowerCase().includes(q) ||
        (r.member2 || '').toLowerCase().includes(q) ||
        (r.member3 || '').toLowerCase().includes(q) ||
        (r.incidentNumber || '').toLowerCase().includes(q) ||
        (r.incidentTitle || '').toLowerCase().includes(q) ||
        (r.missionArea || '').toLowerCase().includes(q) ||
        (r.deviceNumbers || '').toLowerCase().includes(q)
      );
    });
  }, [records, kindFilter, incidentFilter, searchTerm]);

  const stats = useMemo(() => {
    let totalCarriers = 0;
    let totalMinutes = 0;
    for (const r of filteredRecords) {
      const c = [r.member1, r.member2, r.member3].filter((m) => m?.trim()).length;
      totalCarriers += c || 2;
      totalMinutes += Number(r.durationMinutes) || 0;
    }
    return { count: filteredRecords.length, totalCarriers, totalMinutes };
  }, [filteredRecords]);

  const handleExportFox112Csv = () => {
    const csv = buildFox112Csv(filteredRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Atemschutzablage_Fox112_${activeTenant.shortName.replace(/\s+/g, '_')}_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyForFox112 = async (r: ScbaDeploymentRecord) => {
    const members = [r.member1, r.member2, r.member3].filter((m) => m?.trim()).join(', ');
    const summary = [
      `Datum: ${formatGermanDate(r.deploymentDate)} | Art: ${KIND_LABELS[r.deploymentKind]}`,
      r.incidentNumber || r.incidentTitle
        ? `Einsatz: ${r.incidentNumber} ${r.incidentTitle}`.trim()
        : '',
      `Trupp: ${r.squadName}${r.radioCallSign ? ` (${r.radioCallSign})` : ''}`,
      `Geräteträger: ${members || '—'}`,
      `Gerät: ${r.deviceType}${r.deviceNumbers ? ` · Nr. ${r.deviceNumbers}` : ''}`,
      `Zeit: ${r.startTime || '--'}–${r.endTime || '--'} (${r.durationMinutes} Min.)`,
      `Druck: Start ${r.startPressureBar || '?'} bar | 1/3 ${r.check1PressureBar || '-'} | 2/3 ${r.check2PressureBar || '-'} | Ende ${r.endPressureBar || '?'} bar`,
      `Tätigkeit: ${r.missionArea || '—'} | ASÜ: ${r.supervisorName || '—'}`,
      r.notes ? `Bemerkung: ${r.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedId(r.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === r.id ? null : prev)), 2500);
    } catch {
      // Clipboard blocked in iframe fallback ignored silently
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const inc = incidents.find((i) => i.id === incidentId);
      await onCreateRecord({
        tenantId: activeTenant.id,
        brigadeId: activeBrigadeId,
        scope: workMode,
        incidentId: inc?.id || '',
        incidentNumber: inc?.incidentNumber || '',
        incidentTitle: inc?.title || '',
        deploymentDate,
        deploymentKind,
        squadName: squadName || 'Trupp',
        radioCallSign,
        channelNumber: 1,
        supervisorName: defaultSupervisor,
        deviceType,
        deviceNumbers,
        member1,
        member2,
        member3,
        missionArea,
        startTime,
        startPressureBar,
        targetReachedTime: '',
        targetReachedPressureBar: '',
        check1Time: '',
        check1PressureBar: '',
        check2Time: '',
        check2PressureBar: '',
        retreatTime: '',
        retreatPressureBar: '',
        endTime,
        endPressureBar,
        durationMinutes: Number(durationMinutes) || 0,
        notes,
      });
      setMember1('');
      setMember2('');
      setMember3('');
      setDeviceNumbers('');
      setMissionArea('');
      setNotes('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  };

  const fieldClass =
    'w-full px-3 py-2 text-xs border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`Atemschutz-Nachweis (FwDV 7) · ${activeTenant.name}`}
        title="Atemschutzablage (Fox.112)"
        subtitle="Alle dokumentierten Atemschutztrupps aus der ASÜ-Tafel auf einen Blick – direkt aufbereitet für die Übernahme nach Fox.112 (CSV-Export, Einzelkopie & Druckbogen)."
        guideTitle="Übernahme in Fox.112"
        guideSteps={[
          {
            title: 'Automatische Ablage aus der ASÜ-Tafel',
            detail:
              'Jeder Trupp, der auf der gelben Atemschutztafel beendet („Ende“) oder über „Ablage“ gesichert wird, erscheint sofort hier mit Einsatzzeit, Drücken und Gerätenummern.',
          },
          {
            title: 'Fox.112-CSV mit einer Zeile pro Geräteträger',
            detail:
              'Der Export „Fox.112 CSV“ erzeugt eine semikolon-getrennte Tabelle (UTF-8) mit je einer Zeile pro Atemschutzgeräteträger – direkt weiterverarbeitbar für Atemschutznachweise.',
          },
          {
            title: '1-Klick-Kopie für einzelne Trupps',
            detail:
              'Über das Kopieren-Symbol in jeder Zeile übernehmen Sie alle Daten eines Trupps direkt in die Zwischenablage für den Fox.112-Eintrag.',
          },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={onOpenBoard}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0b1224] text-yellow-300 border border-yellow-500/40 hover:bg-yellow-950/30 whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Zur ASÜ-Tafel
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0b1224] text-slate-100 border border-slate-700 hover:bg-[#121d38] whitespace-nowrap"
            >
              {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {showAddForm ? 'Schließen' : 'Trupp nachtragen'}
            </button>
            <button
              type="button"
              disabled={filteredRecords.length === 0}
              onClick={handleExportFox112Csv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Fox.112 CSV ({filteredRecords.length})
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0b1224] text-slate-200 border border-slate-800 hover:bg-[#121d38] whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Drucken
            </button>
          </>
        }
      />

      {/* Compact Metrics Row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4">
          <div className="text-xs text-slate-400">Dokumentierte Trupps</div>
          <div className="text-2xl font-bold font-mono-tabular text-white mt-1">{stats.count}</div>
        </div>
        <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4">
          <div className="text-xs text-slate-400">Erfasste Geräteträger (AGT)</div>
          <div className="text-2xl font-bold font-mono-tabular text-yellow-300 mt-1">
            {stats.totalCarriers}
          </div>
        </div>
        <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4">
          <div className="text-xs text-slate-400">Gesamte PA-Einsatzzeit</div>
          <div className="text-2xl font-bold font-mono-tabular text-sky-300 mt-1">
            {stats.totalMinutes} Min.
          </div>
        </div>
      </div>

      {/* Optional Manual Entry Form */}
      {showAddForm && (
        <form
          onSubmit={handleManualSubmit}
          className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-white">
              Atemschutztrupp manuell für Fox.112 nachtragen
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Abbrechen
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Datum</label>
              <input
                type="date"
                required
                value={deploymentDate}
                onChange={(e) => setDeploymentDate(e.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Einsatzart (Fox.112)
              </label>
              <select
                value={deploymentKind}
                onChange={(e) => setDeploymentKind(e.target.value as ScbaDeploymentKind)}
                className={fieldClass}
              >
                <option value="einsatz">Einsatz</option>
                <option value="uebung">Übung / Dienst</option>
                <option value="belastungsuebung">Belastungsübung</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Einsatznotiz (optional)
              </label>
              <select
                value={incidentId}
                onChange={(e) => setIncidentId(e.target.value)}
                className={fieldClass}
              >
                <option value="">— Ohne Zuordnung —</option>
                {incidents.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.incidentNumber}: {i.title.slice(0, 34)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Trupp</label>
              <input
                type="text"
                required
                value={squadName}
                onChange={(e) => setSquadName(e.target.value)}
                placeholder="z.B. Angriffstrupp"
                className={fieldClass}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Truppführer (Name)
              </label>
              <input
                type="text"
                value={member1}
                onChange={(e) => setMember1(e.target.value)}
                placeholder="Vorname Nachname"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Truppmann (Name)
              </label>
              <input
                type="text"
                value={member2}
                onChange={(e) => setMember2(e.target.value)}
                placeholder="Vorname Nachname"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                3. Mann (optional)
              </label>
              <input
                type="text"
                value={member3}
                onChange={(e) => setMember3(e.target.value)}
                placeholder="Optional"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Gerätenummern (PA-Nr.)
              </label>
              <input
                type="text"
                value={deviceNumbers}
                onChange={(e) => setDeviceNumbers(e.target.value)}
                placeholder="z.B. PA-01 / PA-02"
                className={fieldClass}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Funkrufname / Fahrzeug
              </label>
              <input
                type="text"
                value={radioCallSign}
                onChange={(e) => setRadioCallSign(e.target.value)}
                placeholder="z.B. Fl. Ros 17/23-01"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Tätigkeit / Einsatzbereich
              </label>
              <input
                type="text"
                value={missionArea}
                onChange={(e) => setMissionArea(e.target.value)}
                placeholder="z.B. Innenangriff / Brandbekämpfung"
                className={fieldClass}
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Start</label>
                <input
                  type="text"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  placeholder="14:10"
                  className={`${fieldClass} font-mono-tabular`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Ende</label>
                <input
                  type="text"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  placeholder="14:35"
                  className={`${fieldClass} font-mono-tabular`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Min.</label>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 0)}
                  className={`${fieldClass} font-mono-tabular`}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Start bar
                </label>
                <input
                  type="text"
                  value={startPressureBar}
                  onChange={(e) => setStartPressureBar(e.target.value)}
                  className={`${fieldClass} font-mono-tabular`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Ende bar
                </label>
                <input
                  type="text"
                  value={endPressureBar}
                  onChange={(e) => setEndPressureBar(e.target.value)}
                  className={`${fieldClass} font-mono-tabular`}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Gerätetyp
              </label>
              <input
                type="text"
                value={deviceType}
                onChange={(e) => setDeviceType(e.target.value)}
                className={fieldClass}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Bemerkungen
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Besonderheiten, Atemschutzstrecke, etc."
                className={fieldClass}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? 'Speichere...' : 'In Ablage speichern'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar + Archive Table */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'Alle Arten' },
                { id: 'einsatz', label: 'Einsatz' },
                { id: 'uebung', label: 'Übung' },
                { id: 'belastungsuebung', label: 'Belastungsübung' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKindFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                  kindFilter === tab.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#080e1d] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <select
              value={incidentFilter}
              onChange={(e) => setIncidentFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100"
            >
              <option value="all">Alle Einsätze</option>
              {incidents.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.incidentNumber}: {i.title.slice(0, 32)}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Geräteträger, PA-Nr., Einsatz..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-sm font-medium text-slate-300">
              Noch keine Atemschutztrupps in der Ablage dokumentiert.
            </div>
            <div className="text-xs text-slate-500">
              Beenden Sie einen Trupp auf der ASÜ-Tafel („Ende“) oder tragen Sie oben manuell einen Trupp nach.
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080e1d] border-b border-slate-800 text-slate-400 font-semibold">
                  <th className="py-3 px-4">Datum / Art</th>
                  <th className="py-3 px-3">Einsatz / Bereich</th>
                  <th className="py-3 px-3">Trupp &amp; Geräteträger</th>
                  <th className="py-3 px-3">Gerät / PA-Nr.</th>
                  <th className="py-3 px-3">Zeit &amp; Dauer</th>
                  <th className="py-3 px-3">Drücke (bar)</th>
                  <th className="py-3 px-4 text-right">Fox.112</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredRecords.map((r) => {
                  const members = [r.member1, r.member2, r.member3].filter((m) => m?.trim());
                  return (
                    <tr key={r.id} className="hover:bg-[#101a31] transition-colors align-top">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono-tabular font-semibold text-white">
                          {formatGermanDate(r.deploymentDate)}
                        </div>
                        <div
                          className={`text-[11px] font-semibold mt-0.5 ${
                            r.deploymentKind === 'einsatz'
                              ? 'text-red-400'
                              : r.deploymentKind === 'belastungsuebung'
                                ? 'text-amber-400'
                                : 'text-sky-400'
                          }`}
                        >
                          {KIND_LABELS[r.deploymentKind] || 'Einsatz'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-100">
                          {r.incidentNumber || 'Ohne Nr.'}
                          {r.incidentTitle ? ` · ${r.incidentTitle}` : ''}
                        </div>
                        <div className="text-slate-400 mt-0.5">
                          {r.missionArea || 'Auftrag nicht eingetragen'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-white">
                          {r.squadName}
                          {r.radioCallSign && (
                            <span className="text-sky-300 font-mono-tabular font-normal ml-1.5">
                              [{r.radioCallSign}]
                            </span>
                          )}
                        </div>
                        <div className="text-slate-300 mt-0.5">
                          {members.length > 0 ? members.join(' · ') : 'Keine Namen eingetragen'}
                        </div>
                        {r.supervisorName && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            ASÜ: {r.supervisorName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-200">{r.deviceType || 'PA 300 bar'}</div>
                        {r.deviceNumbers && (
                          <div className="font-mono-tabular text-amber-300 mt-0.5">
                            Nr. {r.deviceNumbers}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular whitespace-nowrap">
                        <div className="text-white font-semibold">{r.durationMinutes} Min.</div>
                        <div className="text-[11px] text-slate-400">
                          {r.startTime || '--'} – {r.endTime || '--'}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-[11px] text-slate-300">
                        <div>
                          Start: <strong className="text-white">{r.startPressureBar || '—'}</strong>{' '}
                          · Ende: <strong className="text-white">{r.endPressureBar || '—'}</strong>
                        </div>
                        {(r.check1PressureBar || r.check2PressureBar) && (
                          <div className="text-slate-400">
                            1/3: {r.check1PressureBar || '—'} · 2/3: {r.check2PressureBar || '—'}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyForFox112(r)}
                            title="Truppdaten für Fox.112 kopieren"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#080e1d] border border-slate-700 hover:border-emerald-500/60 text-slate-200 hover:text-emerald-300 transition-colors"
                          >
                            {copiedId === r.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                Kopiert
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Kopieren
                              </>
                            )}
                          </button>

                          {confirmDeleteId === r.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void onDeleteRecord(r.id);
                              }}
                              className="px-2 py-1.5 rounded-md bg-red-600 hover:bg-red-500 text-white font-semibold"
                            >
                              Löschen?
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(r.id)}
                              title="Eintrag entfernen"
                              aria-label="Eintrag entfernen"
                              className="p-1.5 rounded-md bg-[#080e1d] border border-slate-800 hover:border-red-500/50 text-slate-400 hover:text-red-400"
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
    </div>
  );
};
