import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  Download,
  HeartPulse,
  ListChecks,
  Network,
  Plus,
  Printer,
  Radio,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  BrigadeId,
  FmsEntry,
  FmsSheetType,
  IncidentReport,
  TenantConfig,
  UserProfile,
  Vehicle,
  WorkScope,
} from '../types';
import { ROSTOCK_VEHICLES_CATALOG } from '../data/rostockVehiclesCatalog';
import { PageHeader } from './PageHeader';

interface FmsLroWorkspaceViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  activeBrigadeId: BrigadeId;
  workMode: WorkScope;
  entries: FmsEntry[];
  incidents: IncidentReport[];
  vehicles: Vehicle[];
  practiceMode?: boolean;
  onCreateEntry: (
    payload: Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateEntry: (
    id: string,
    patch: Partial<Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

type FmsTabId = 'fueski' | 'kraefte' | 'extern' | 'einsatzstellen' | 'tagebuch' | 'patienten';

const BOS_ORG_OPTIONS = [
  { code: 'F', label: 'F · Feuerwehr', color: 'text-red-400' },
  { code: 'R', label: 'R · Rettungsdienst / SEG / MTF', color: 'text-amber-300' },
  { code: 'T', label: 'T · THW', color: 'text-blue-400' },
  { code: 'D', label: 'D · DLRG / Wasserrettung', color: 'text-yellow-300' },
  { code: 'P', label: 'P · Polizei', color: 'text-emerald-400' },
] as const;

const FUESKI_SLOT_ROLES = [
  'Einsatzleiter (ELtr)',
  'Führungsgruppe (FüGr)',
  'Fachberater (FB)',
  'Abschnitt 1 (EA 1)',
  'Abschnitt 2 (EA 2)',
  'Abschnitt 3 (EA 3)',
  'Abschnitt 4 (EA 4)',
  'Abschnitt 5 (EA 5)',
  'Bereitstellungsraum (BR)',
  'Behandlungsplatz (BHP)',
  'Patientenablage',
  'Hubschrauberlandeplatz (HLP)',
  'Sammelplatz Unverletzte',
] as const;

const BOS_ABBREVIATIONS = [
  { abbr: 'ELtr', meaning: 'Einsatzleiter' },
  { abbr: 'EA', meaning: 'Einsatzabschnitt' },
  { abbr: 'FüGr', meaning: 'Führungsgruppe' },
  { abbr: 'BR', meaning: 'Bereitstellungsraum' },
  { abbr: 'BHP', meaning: 'Behandlungsplatz' },
  { abbr: 'LNA', meaning: 'Leitender Notarzt' },
  { abbr: 'OrgL', meaning: 'Org. Leiter RD' },
  { abbr: 'S3/S4', meaning: 'Anfahrt / Am EO' },
  { abbr: 'S1/S2', meaning: 'Frei Funk / Wache' },
  { abbr: 'PA', meaning: 'Pressluftatmer' },
];

function clockNowHm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function escapeCsv(v: string | number | boolean): string {
  const s = String(v ?? '').replace(/\r?\n/g, ' ').trim();
  return s.includes(';') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
}

function inferOrgCodeFromVehicle(v: Vehicle): string {
  const txt = `${v.amtName || ''} ${v.fireDepartment || ''} ${v.vehicleType || ''}`.toLowerCase();
  if (txt.includes('thw') || txt.includes('heros')) return 'T';
  if (txt.includes('dlrg') || txt.includes('wasserwacht') || txt.includes('pelikan')) return 'D';
  if (txt.includes('polizei') || txt.includes('fustw') || txt.includes('wsp')) return 'P';
  if (
    txt.includes('rettung') ||
    txt.includes('rtw') ||
    txt.includes('nef') ||
    txt.includes('ktw') ||
    txt.includes('seg') ||
    txt.includes('lna') ||
    txt.includes('orgl') ||
    txt.includes('mtf') ||
    txt.includes('rth') ||
    txt.includes('drk') ||
    txt.includes('asb')
  ) {
    return 'R';
  }
  return 'F';
}

function parseCrewSoll(crewSize: string): number {
  const m = (crewSize || '').match(/(\d+)\s*\/\s*(\d+)/);
  if (!m) return 2;
  return (Number(m[1]) || 0) + (Number(m[2]) || 0);
}

export const FmsLroWorkspaceView: React.FC<FmsLroWorkspaceViewProps> = ({
  activeTenant,
  activeBrigadeId,
  workMode,
  entries,
  incidents,
  vehicles,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
}) => {
  const [activeTab, setActiveTab] = useState<FmsTabId>('fueski');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [saving, setSaving] = useState(false);

  // Combined BOS Fleet (Tenant + All LRO Non-Fire BOS Catalog units)
  const bosFleetOptions = useMemo(() => {
    const map = new Map<string, Vehicle>();
    for (const v of vehicles) map.set(v.id, v);
    for (const v of ROSTOCK_VEHICLES_CATALOG) {
      if (v.tenantId?.startsWith('bos-') || v.tenantId === activeTenant.id) {
        if (!map.has(v.id)) map.set(v.id, v);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      `${inferOrgCodeFromVehicle(a)} ${a.fireDepartment || ''} ${a.vehicleType}`.localeCompare(
        `${inferOrgCodeFromVehicle(b)} ${b.fireDepartment || ''} ${b.vehicleType}`,
        'de'
      )
    );
  }, [vehicles, activeTenant.id]);

  // Filter entries by selected incident if chosen
  const scopedEntries = useMemo(() => {
    if (!selectedIncidentId) return entries;
    return entries.filter((e) => !e.incidentId || e.incidentId === selectedIncidentId);
  }, [entries, selectedIncidentId]);

  const fueskiEntries = useMemo(
    () => scopedEntries.filter((e) => e.sheetType === 'fueski_slot'),
    [scopedEntries]
  );
  const kraefteEntries = useMemo(
    () => scopedEntries.filter((e) => e.sheetType === 'kraft'),
    [scopedEntries]
  );
  const externEntries = useMemo(
    () => scopedEntries.filter((e) => e.sheetType === 'extern'),
    [scopedEntries]
  );
  const einsatzstellenOpen = useMemo(() => {
    return scopedEntries
      .filter((e) => e.sheetType === 'einsatzstelle' && e.status !== 'erledigt')
      .sort((a, b) => {
        const pa = Number(a.priority) || 9;
        const pb = Number(b.priority) || 9;
        if (pa !== pb) return pa - pb;
        return (a.timeLabel || '').localeCompare(b.timeLabel || '');
      });
  }, [scopedEntries]);
  const einsatzstellenDone = useMemo(
    () =>
      scopedEntries.filter((e) => e.sheetType === 'einsatzstelle' && e.status === 'erledigt'),
    [scopedEntries]
  );
  const tagebuchEntries = useMemo(
    () =>
      scopedEntries
        .filter((e) => e.sheetType === 'tagebuch' || e.sheetType === 'meldung')
        .sort((a, b) => (a.timeLabel || '').localeCompare(b.timeLabel || '')),
    [scopedEntries]
  );
  const patientEntries = useMemo(
    () => scopedEntries.filter((e) => e.sheetType === 'patient'),
    [scopedEntries]
  );

  // Totals for Kräftenachweis
  const kraefteTotals = useMemo(
    () =>
      kraefteEntries.reduce(
        (acc, e) => ({
          soll: acc.soll + (Number(e.strengthSoll) || 0),
          ist: acc.ist + (Number(e.strengthIst) || 0),
          pa: acc.pa + (Number(e.strengthPa) || 0),
        }),
        { soll: 0, ist: 0, pa: 0 }
      ),
    [kraefteEntries]
  );

  // Live Sichtungskategorie counts (V3)
  const triageTotals = useMemo(() => {
    const counts: Record<string, number> = { I: 0, II: 0, III: 0, IV: 0, V: 0, B: 0 };
    for (const p of patientEntries) {
      if (p.category in counts) counts[p.category] += 1;
    }
    return counts;
  }, [patientEntries]);

  // --- Form states per tab ---
  // 1. FüSki
  const [fSlotRole, setFSlotRole] = useState<string>('Abschnitt 1 (EA 1)');
  const [fStrengthLevel, setFStrengthLevel] = useState('Zug');
  const [fLeader, setFLeader] = useState('');
  const [fTask, setFTask] = useState('');
  const [fRadio, setFRadio] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fVehicles, setFVehicles] = useState('');

  // 2. Kräftenachweis
  const [kVehiclePick, setKVehiclePick] = useState('');
  const [kOrgType, setKOrgType] = useState('F');
  const [kCode, setKCode] = useState('');
  const [kOrtOrg, setKOrtOrg] = useState('');
  const [kTyp, setKTyp] = useState('');
  const [kSoll, setKSoll] = useState(6);
  const [kIst, setKIst] = useState(6);
  const [kPa, setKPa] = useState(4);
  const [kSection, setKSection] = useState('');
  const [kNotes, setKNotes] = useState('');

  // 3. Externe Kräfte
  const [xFirma, setXFirma] = useState('');
  const [xTyp, setXTyp] = useState('');
  const [xIst, setXIst] = useState(1);
  const [xPhone, setXPhone] = useState('');
  const [xSection, setXSection] = useState('');
  const [xNotes, setXNotes] = useState('');

  // 4. Einsatzstellen (Flächenlage V5b)
  const [ePriority, setEPriority] = useState<'1' | '2' | '3'>('2');
  const [eAddress, setEAddress] = useState('');
  const [eSituation, setESituation] = useState('');
  const [eAssigned, setEAssigned] = useState('');
  const [eNotes, setENotes] = useState('');

  // 5. Tagebuch / Fernmeldevordruck (V1 / V1.1)
  const [tMode, setTMode] = useState<'tagebuch' | 'meldung'>('tagebuch');
  const [tTime, setTTime] = useState(() => clockNowHm());
  const [tChannel, setTChannel] = useState('Fu');
  const [tPriority, setTPriority] = useState('Normal');
  const [tFrom, setTFrom] = useState('');
  const [tTo, setTTo] = useState('');
  const [tText, setTText] = useState('');

  // 6. Patientenregistrierung (V3)
  const [pName, setPName] = useState('');
  const [pBirth, setPBirth] = useState('');
  const [pGender, setPGender] = useState<'♂' | '♀' | 'd'>('♂');
  const [pCategory, setPCategory] = useState<'I' | 'II' | 'III' | 'IV' | 'V' | 'B'>('II');
  const [pDiagnosis, setPDiagnosis] = useState('');
  const [pTransportVeh, setPTransportVeh] = useState('');
  const [pTarget, setPTarget] = useState('');

  const buildBasePayload = (sheetType: FmsSheetType) => ({
    tenantId: activeTenant.id,
    brigadeId: activeBrigadeId,
    scope: workMode,
    incidentId: selectedIncidentId,
    sheetType,
    sortOrder: entries.length + 1,
    timeLabel: clockNowHm(),
    originalTimeLabel: clockNowHm(),
    isBackdated: false,
    priority: '',
    status: 'aktiv',
    code: '',
    orgType: '',
    title: '',
    subtitle: '',
    assignedTo: '',
    radioChannel: '',
    phone: '',
    strengthSoll: 0,
    strengthIst: 0,
    strengthPa: 0,
    s3Time: '',
    s4Time: '',
    s1Time: '',
    s2Time: '',
    s6Time: '',
    doneTime: '',
    category: '',
    gender: '',
    birthDate: '',
    transportVehicle: '',
    transportTarget: '',
    notes: '',
  });

  const handlePickBosVehicle = (vehId: string) => {
    setKVehiclePick(vehId);
    const v = bosFleetOptions.find((item) => item.id === vehId);
    if (!v) return;
    setKOrgType(inferOrgCodeFromVehicle(v));
    setKCode(v.callSign || '');
    setKOrtOrg(v.fireDepartment || v.municipality || v.amtName || '');
    setKTyp(v.vehicleType || '');
    const soll = parseCrewSoll(v.crewSize);
    setKSoll(soll);
    setKIst(soll);
    setKPa(Number(v.paCount) || 0);
  };

  const handleAddFueski = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateEntry({
        ...buildBasePayload('fueski_slot'),
        code: fSlotRole,
        category: fStrengthLevel,
        title: fLeader || 'Leiter offen',
        subtitle: fTask,
        radioChannel: fRadio,
        phone: fPhone,
        assignedTo: fVehicles,
      });
      setFLeader('');
      setFTask('');
      setFRadio('');
      setFPhone('');
      setFVehicles('');
    } finally {
      setSaving(false);
    }
  };

  const handleAddKraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateEntry({
        ...buildBasePayload('kraft'),
        orgType: kOrgType,
        code: kCode,
        title: kOrtOrg || 'Einheit',
        subtitle: kTyp,
        strengthSoll: Number(kSoll) || 0,
        strengthIst: Number(kIst) || 0,
        strengthPa: Number(kPa) || 0,
        assignedTo: kSection,
        notes: kNotes,
      });
      setKVehiclePick('');
      setKCode('');
      setKOrtOrg('');
      setKTyp('');
      setKNotes('');
    } finally {
      setSaving(false);
    }
  };

  const handleAddExtern = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateEntry({
        ...buildBasePayload('extern'),
        orgType: 'EXT',
        title: xFirma,
        subtitle: xTyp,
        strengthIst: Number(xIst) || 1,
        phone: xPhone,
        assignedTo: xSection,
        notes: xNotes,
      });
      setXFirma('');
      setXTyp('');
      setXPhone('');
      setXSection('');
      setXNotes('');
    } finally {
      setSaving(false);
    }
  };

  const handleAddEinsatzstelle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateEntry({
        ...buildBasePayload('einsatzstelle'),
        priority: ePriority,
        status: 'offen',
        title: eAddress,
        subtitle: eSituation,
        assignedTo: eAssigned,
        notes: eNotes,
      });
      setEAddress('');
      setESituation('');
      setEAssigned('');
      setENotes('');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTagebuch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const nowHm = clockNowHm();
      const enteredHm = (tTime || nowHm).trim();
      const isBackdated = enteredHm < nowHm;
      await onCreateEntry({
        ...buildBasePayload(tMode),
        timeLabel: enteredHm,
        originalTimeLabel: nowHm,
        isBackdated,
        category: tChannel,
        priority: tPriority,
        title: tFrom || 'EL / FüGr',
        assignedTo: tTo || 'Alle / Tagebuch',
        notes: tText,
      });
      setTTime(clockNowHm());
      setTText('');
    } finally {
      setSaving(false);
    }
  };

  const handleAddPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateEntry({
        ...buildBasePayload('patient'),
        code: `PAT-${String(patientEntries.length + 1).padStart(2, '0')}`,
        title: pName || `Verletztenkarte #${patientEntries.length + 1}`,
        birthDate: pBirth,
        gender: pGender,
        category: pCategory,
        subtitle: pDiagnosis,
        transportVehicle: pTransportVeh,
        transportTarget: pTarget,
      });
      setPName('');
      setPBirth('');
      setPDiagnosis('');
      setPTransportVeh('');
      setPTarget('');
    } finally {
      setSaving(false);
    }
  };

  const handleExportActiveTabCsv = () => {
    const rows: string[] = [];
    if (activeTab === 'fueski') {
      rows.push(['Position', 'Stufe', 'Leiter', 'Aufgabe', 'Rufgruppe', 'Telefon', 'Fahrzeuge'].join(';'));
      fueskiEntries.forEach((e) =>
        rows.push(
          [e.code, e.category, e.title, e.subtitle, e.radioChannel, e.phone, e.assignedTo]
            .map(escapeCsv)
            .join(';')
        )
      );
    } else if (activeTab === 'kraefte') {
      rows.push(['Org', 'Kenner', 'Ort/Org', 'Typ', 'Ankunft', 'Soll', 'Ist', 'PA', 'Abschnitt', 'Notiz'].join(';'));
      kraefteEntries.forEach((e) =>
        rows.push(
          [e.orgType, e.code, e.title, e.subtitle, e.timeLabel, e.strengthSoll, e.strengthIst, e.strengthPa, e.assignedTo, e.notes]
            .map(escapeCsv)
            .join(';')
        )
      );
    } else if (activeTab === 'extern') {
      rows.push(['Firma/Name', 'Fahrzeug/Gerät', 'Ankunft', 'Personal', 'Telefon', 'Abschnitt', 'Notiz'].join(';'));
      externEntries.forEach((e) =>
        rows.push(
          [e.title, e.subtitle, e.timeLabel, e.strengthIst, e.phone, e.assignedTo, e.notes]
            .map(escapeCsv)
            .join(';')
        )
      );
    } else if (activeTab === 'einsatzstellen') {
      rows.push(['Priorität', 'Zeit', 'Status', 'Einsatzstelle', 'Schaden', 'Fahrzeuge', 'S3', 'S4', 'Erledigt'].join(';'));
      [...einsatzstellenOpen, ...einsatzstellenDone].forEach((e) =>
        rows.push(
          [e.priority, e.timeLabel, e.status, e.title, e.subtitle, e.assignedTo, e.s3Time, e.s4Time, e.doneTime]
            .map(escapeCsv)
            .join(';')
        )
      );
    } else if (activeTab === 'tagebuch') {
      rows.push(['Zeit', 'Nachtrag', 'Art', 'Weg', 'Vorrang', 'Von', 'An', 'Inhalt'].join(';'));
      tagebuchEntries.forEach((e) =>
        rows.push(
          [
            e.timeLabel,
            e.isBackdated ? `Nachtrag (erfasst ${e.originalTimeLabel})` : '',
            e.sheetType,
            e.category,
            e.priority,
            e.title,
            e.assignedTo,
            e.notes,
          ]
            .map(escapeCsv)
            .join(';')
        )
      );
    } else {
      rows.push(['Nr', 'Zeit', 'Name/Karte', 'Geb.-Datum', 'Geschlecht', 'SK', 'Diagnose/Fundort', 'Transport', 'Ziel'].join(';'));
      patientEntries.forEach((e) =>
        rows.push(
          [e.code, e.timeLabel, e.title, e.birthDate, e.gender, e.category, e.subtitle, e.transportVehicle, e.transportTarget]
            .map(escapeCsv)
            .join(';')
        )
      );
    }
    const blob = new Blob([`\uFEFF${rows.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FMS_LRO_${activeTab}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const fieldClass =
    'w-full px-2.5 py-1.5 text-xs border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500';

  const tabs: { id: FmsTabId; label: string; count: number; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'fueski', label: 'Führungsskizze (FüSki)', count: fueskiEntries.length, icon: Network },
    { id: 'kraefte', label: 'Einsatz- & Kräftenachweis', count: kraefteEntries.length, icon: Truck },
    { id: 'extern', label: 'Externe Kräfte', count: externEntries.length, icon: Building2 },
    { id: 'einsatzstellen', label: 'Einsatzstellen (V5b)', count: einsatzstellenOpen.length, icon: ListChecks },
    { id: 'tagebuch', label: 'Tagebuch & Meldung (V1)', count: tagebuchEntries.length, icon: BookOpen },
    { id: 'patienten', label: 'Patienten (V3)', count: patientEntries.length, icon: HeartPulse },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`Führungsmittelsatz Landkreis Rostock (FMS LRO) · ${activeTenant.name}`}
        title="Führungsmittel (FMS LRO)"
        subtitle="Digitalisierter Führungsmittelsatz für ELW 1/2 und OrgL: Führungsskizze (FüSki), BOS-Kräftenachweis inkl. RD/THW/DLRG/Polizei, Externe Kräfte, Flächenlagen, Einsatztagebuch & Patientenregistrierung."
        actions={
          <>
            <select
              value={selectedIncidentId}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-700/90 rounded-lg bg-[#0b1224] text-slate-100 max-w-[230px]"
            >
              <option value="">Alle Einsätze (Gesamtansicht)</option>
              {incidents.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.incidentNumber}: {i.title.slice(0, 30)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportActiveTabCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              CSV-Export
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0b1224] text-slate-200 border border-slate-800 hover:bg-[#121d38] whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Druckbogen
            </button>
          </>
        }
      />

      {/* 6 FMS LRO Sheet Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              <span
                className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded ${
                  active ? 'bg-blue-700 text-white' : 'bg-[#080e1d] text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: FÜHRUNGSSKIZZE (FüSki · V5)                                */}
      {/* ================================================================= */}
      {activeTab === 'fueski' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddFueski}
            className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 lg:grid-cols-7 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Position / Abschnitt
              </label>
              <select value={fSlotRole} onChange={(e) => setFSlotRole(e.target.value)} className={fieldClass}>
                {FUESKI_SLOT_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Taktische Stufe
              </label>
              <select
                value={fStrengthLevel}
                onChange={(e) => setFStrengthLevel(e.target.value)}
                className={fieldClass}
              >
                <option value="Verband">Verband (•••)</option>
                <option value="Zug">Zug (••)</option>
                <option value="Gruppe">Gruppe (•)</option>
                <option value="Staffel">Staffel</option>
                <option value="Trupp">Trupp</option>
                <option value="Einrichtung">Einrichtung / Platz</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Leiter / Name
              </label>
              <input
                type="text"
                required
                value={fLeader}
                onChange={(e) => setFLeader(e.target.value)}
                placeholder="z.B. OBM Kohse"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Aufgabe / Bereich
              </label>
              <input
                type="text"
                value={fTask}
                onChange={(e) => setFTask(e.target.value)}
                placeholder="z.B. Brandbekämpfung Nord"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Rufgruppe (DMO/TMO)
              </label>
              <input
                type="text"
                value={fRadio}
                onChange={(e) => setFRadio(e.target.value)}
                placeholder="z.B. 312 F"
                className={`${fieldClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Telefon / Fahrzeuge
              </label>
              <div className="grid grid-cols-2 gap-1">
                <input
                  type="text"
                  value={fPhone}
                  onChange={(e) => setFPhone(e.target.value)}
                  placeholder="Tel."
                  className={fieldClass}
                />
                <input
                  type="text"
                  value={fVehicles}
                  onChange={(e) => setFVehicles(e.target.value)}
                  placeholder="Fzg."
                  className={fieldClass}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Eintragen
            </button>
          </form>

          {fueskiEntries.length === 0 ? (
            <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
              Noch keine Führungsskizze angelegt. Tragen Sie oben Einsatzleitung, Führungsgruppe, Einsatzabschnitte (EA 1–5) oder Sammelplätze ein.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {fueskiEntries.map((slot) => {
                const isLead = slot.code.startsWith('Einsatzleiter') || slot.code.startsWith('Führungsgruppe');
                return (
                  <div
                    key={slot.id}
                    className={`rounded-xl border p-4 space-y-2 ${
                      isLead
                        ? 'bg-[#101c38] border-blue-500/50'
                        : 'bg-[#0b1224] border-slate-800/90'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-sky-400 uppercase tracking-wide">
                          {slot.code} · {slot.category}
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5">{slot.title}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteEntry(slot.id)}
                        className="p-1 text-slate-500 hover:text-red-400"
                        aria-label="Position löschen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {slot.subtitle && <div className="text-xs text-slate-300">{slot.subtitle}</div>}
                    <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-slate-400">
                      {slot.radioChannel && (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Radio className="w-3 h-3" /> {slot.radioChannel}
                        </span>
                      )}
                      {slot.phone && <span>Tel: {slot.phone}</span>}
                      {slot.assignedTo && <span className="text-slate-300">Kräfte: {slot.assignedTo}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: EINSATZ- & KRÄFTENACHWEIS (V11 · ALLE BOS INKL. RD/THW)    */}
      {/* ================================================================= */}
      {activeTab === 'kraefte' && (
        <div className="space-y-4">
          {/* Live Strength Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-400">Gebundene BOS-Fahrzeuge</div>
              <div className="text-xl font-bold font-mono-tabular text-white">{kraefteEntries.length}</div>
            </div>
            <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-400">Personal Soll</div>
              <div className="text-xl font-bold font-mono-tabular text-slate-200">{kraefteTotals.soll}</div>
            </div>
            <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-400">Personal Ist (Gesamt)</div>
              <div className="text-xl font-bold font-mono-tabular text-sky-300">{kraefteTotals.ist}</div>
            </div>
            <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-400">Atemschutzgeräteträger (PA)</div>
              <div className="text-xl font-bold font-mono-tabular text-yellow-300">{kraefteTotals.pa}</div>
            </div>
          </div>

          <form
            onSubmit={handleAddKraft}
            className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Schnellauswahl aus BOS-Fahrzeugbestand (Feuerwehr, Rettungsdienst/SEG/MTF, THW, DLRG, Polizei)
                </label>
                <select
                  value={kVehiclePick}
                  onChange={(e) => handlePickBosVehicle(e.target.value)}
                  className={fieldClass}
                >
                  <option value="">— Fahrzeug aus LRO-Bestand übernehmen (optional) —</option>
                  {bosFleetOptions.map((v) => (
                    <option key={v.id} value={v.id}>
                      [{inferOrgCodeFromVehicle(v)}] {v.fireDepartment || v.amtName} · {v.vehicleType}{' '}
                      {v.callSign ? `(${v.callSign})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Organisation (F/R/T/D/P)
                </label>
                <select value={kOrgType} onChange={(e) => setKOrgType(e.target.value)} className={fieldClass}>
                  {BOS_ORG_OPTIONS.map((o) => (
                    <option key={o.code} value={o.code}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-8 gap-2.5 items-end">
              <div className="col-span-1">
                <label className="block text-[11px] text-slate-400 mb-1">Kenner / Funk</label>
                <input
                  type="text"
                  value={kCode}
                  onChange={(e) => setKCode(e.target.value)}
                  placeholder="006-1-11-1"
                  className={`${fieldClass} font-mono-tabular`}
                />
              </div>
              <div className="col-span-1 md:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">Ort / Organisation *</label>
                <input
                  type="text"
                  required
                  value={kOrtOrg}
                  onChange={(e) => setKOrtOrg(e.target.value)}
                  placeholder="z.B. THW OV Kägsdorf"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Typ</label>
                <input
                  type="text"
                  value={kTyp}
                  onChange={(e) => setKTyp(e.target.value)}
                  placeholder="GKW 1 / NEF"
                  className={fieldClass}
                />
              </div>
              <div className="grid grid-cols-3 gap-1 col-span-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Soll</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={kSoll}
                    onChange={(e) => setKSoll(Number(e.target.value) || 0)}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Ist</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={kIst}
                    onChange={(e) => setKIst(Number(e.target.value) || 0)}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">PA</label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={kPa}
                    onChange={(e) => setKPa(Number(e.target.value) || 0)}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Abschnitt</label>
                <input
                  type="text"
                  value={kSection}
                  onChange={(e) => setKSection(e.target.value)}
                  placeholder="EA 1 / BR"
                  className={fieldClass}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Hinzufügen
              </button>
            </div>
          </form>

          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080e1d] border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 px-3">Org</th>
                  <th className="py-2.5 px-3">Kenner / Funk</th>
                  <th className="py-2.5 px-3">Ort / Organisation</th>
                  <th className="py-2.5 px-3">Typ</th>
                  <th className="py-2.5 px-3">Ankunft</th>
                  <th className="py-2.5 px-3 text-right">Soll / Ist / PA</th>
                  <th className="py-2.5 px-3">Abschnitt / Status</th>
                  <th className="py-2.5 px-3 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {kraefteEntries.map((k) => (
                  <tr key={k.id} className="hover:bg-[#101a31]">
                    <td className="py-2.5 px-3 font-mono-tabular font-bold text-sky-300">
                      {k.orgType || 'F'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-200">{k.code || '—'}</td>
                    <td className="py-2.5 px-3 font-semibold text-white">{k.title}</td>
                    <td className="py-2.5 px-3 text-slate-300">{k.subtitle}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-400">{k.timeLabel}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-200">
                      {k.strengthSoll} / <strong className="text-sky-300">{k.strengthIst}</strong> /{' '}
                      <span className="text-yellow-300">{k.strengthPa}</span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{k.assignedTo || 'Bereitstellung'}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteEntry(k.id)}
                        className="p-1 text-slate-500 hover:text-red-400"
                        aria-label="Kraft entfernen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {kraefteEntries.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      Noch keine BOS-Kräfte im Kräftenachweis eingetragen.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: EXTERNE KRÄFTE (NICHT-BOS: FIRMEN, RADLADER, BAUHOF)       */}
      {/* ================================================================= */}
      {activeTab === 'extern' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddExtern}
            className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Firma / Betrieb *</label>
              <input
                type="text"
                required
                value={xFirma}
                onChange={(e) => setXFirma(e.target.value)}
                placeholder="z.B. Agrar GmbH / Bauhof"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Fahrzeug / Gerät</label>
              <input
                type="text"
                value={xTyp}
                onChange={(e) => setXTyp(e.target.value)}
                placeholder="Radlader / Güllefass / Kran"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Personal Ist</label>
              <input
                type="number"
                min={0}
                max={100}
                value={xIst}
                onChange={(e) => setXIst(Number(e.target.value) || 0)}
                className={`${fieldClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Telefon</label>
              <input
                type="text"
                value={xPhone}
                onChange={(e) => setXPhone(e.target.value)}
                placeholder="0171 ..."
                className={`${fieldClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Abschnitt / Einsatzort</label>
              <input
                type="text"
                value={xSection}
                onChange={(e) => setXSection(e.target.value)}
                placeholder="EA 2 / Saugstelle"
                className={fieldClass}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Erfassen
            </button>
          </form>

          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080e1d] border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 px-3">Firma / Name</th>
                  <th className="py-2.5 px-3">Fahrzeug / Gerät</th>
                  <th className="py-2.5 px-3">Ankunft</th>
                  <th className="py-2.5 px-3">Personal</th>
                  <th className="py-2.5 px-3">Telefon</th>
                  <th className="py-2.5 px-3">Abschnitt</th>
                  <th className="py-2.5 px-3 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {externEntries.map((x) => (
                  <tr key={x.id} className="hover:bg-[#101a31]">
                    <td className="py-2.5 px-3 font-semibold text-white">{x.title}</td>
                    <td className="py-2.5 px-3 text-slate-300">{x.subtitle || '—'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-400">{x.timeLabel}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-sky-300">{x.strengthIst}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-300">{x.phone || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-300">{x.assignedTo || '—'}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteEntry(x.id)}
                        className="p-1 text-slate-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {externEntries.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Keine externen Nicht-BOS-Kräfte (Firmen, Landwirte, Bauhof, Energieversorger) eingetragen.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: EINSATZSTELLEN / FLÄCHENLAGE (V5b · AUTO-PRIORISIERT)      */}
      {/* ================================================================= */}
      {activeTab === 'einsatzstellen' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddEinsatzstelle}
            className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Priorität (V5b)</label>
              <select
                value={ePriority}
                onChange={(e) => setEPriority(e.target.value as '1' | '2' | '3')}
                className={fieldClass}
              >
                <option value="1">1 · Lebensgefahr (Sofort)</option>
                <option value="2">2 · Sachwerte / Gefahr</option>
                <option value="3">3 · Keine Eile</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Einsatzstelle / Adresse *</label>
              <input
                type="text"
                required
                value={eAddress}
                onChange={(e) => setEAddress(e.target.value)}
                placeholder="z.B. Dorfstraße 14, Ziesendorf"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Schaden / Stichwort</label>
              <input
                type="text"
                value={eSituation}
                onChange={(e) => setESituation(e.target.value)}
                placeholder="Keller unter Wasser / Baum"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Eingesetzte Fahrzeuge</label>
              <input
                type="text"
                value={eAssigned}
                onChange={(e) => setEAssigned(e.target.value)}
                placeholder="z.B. LF 10, TSF-W"
                className={fieldClass}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Anlegen
            </button>
          </form>

          {/* Open Incidents sorted by Priority 1 -> 2 -> 3 */}
          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-x-auto">
            <div className="px-4 py-2.5 border-b border-slate-800 text-xs font-semibold text-white">
              Offene Einsatzstellen ({einsatzstellenOpen.length}) – automatisch nach Priorität sortiert
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080e1d] border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 px-3">Prio</th>
                  <th className="py-2.5 px-3">Eingang</th>
                  <th className="py-2.5 px-3">Einsatzstelle &amp; Lage</th>
                  <th className="py-2.5 px-3">Fahrzeuge</th>
                  <th className="py-2.5 px-3">FMS-Zeitstempel</th>
                  <th className="py-2.5 px-3 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {einsatzstellenOpen.map((item) => {
                  const rowTint =
                    item.priority === '1'
                      ? 'bg-red-950/30'
                      : item.priority === '2'
                        ? 'bg-amber-950/20'
                        : '';
                  return (
                    <tr key={item.id} className={`${rowTint} hover:bg-[#101a31]`}>
                      <td className="py-2.5 px-3 font-mono-tabular font-bold">
                        <span
                          className={
                            item.priority === '1'
                              ? 'text-red-400'
                              : item.priority === '2'
                                ? 'text-amber-300'
                                : 'text-slate-400'
                          }
                        >
                          P{item.priority || '3'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-300">{item.timeLabel}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white">{item.title}</div>
                        <div className="text-slate-400">{item.subtitle}</div>
                      </td>
                      <td className="py-2.5 px-3 text-sky-300 font-mono-tabular">
                        {item.assignedTo || 'Offen'}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap gap-1">
                          {(
                            [
                              { key: 's3Time', label: 'S3' },
                              { key: 's4Time', label: 'S4' },
                              { key: 's1Time', label: 'S1' },
                            ] as const
                          ).map((btn) => (
                            <button
                              key={btn.key}
                              type="button"
                              onClick={() =>
                                void onUpdateEntry(item.id, { [btn.key]: clockNowHm() })
                              }
                              className={`px-2 py-0.5 rounded font-mono-tabular text-[11px] border ${
                                item[btn.key]
                                  ? 'bg-sky-950/60 border-sky-500/50 text-sky-200'
                                  : 'bg-[#080e1d] border-slate-700 text-slate-400 hover:text-white'
                              }`}
                            >
                              {btn.label}
                              {item[btn.key] ? ` ${item[btn.key]}` : ''}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateEntry(item.id, {
                              status: 'erledigt',
                              doneTime: clockNowHm(),
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 font-semibold mr-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Erledigt
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteEntry(item.id)}
                          className="p-1 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {einsatzstellenOpen.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Keine offenen Einsatzstellen für Flächenlagen angelegt.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {einsatzstellenDone.length > 0 && (
            <div className="bg-[#080e1d] border border-slate-800/80 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold text-emerald-400">
                Erledigte Einsatzstellen ({einsatzstellenDone.length})
              </div>
              <div className="divide-y divide-slate-800/70 text-xs">
                {einsatzstellenDone.map((d) => (
                  <div key={d.id} className="py-2 flex items-center justify-between gap-2 text-slate-400">
                    <span>
                      <strong className="text-slate-200">{d.title}</strong> · {d.subtitle} ({d.assignedTo || '—'})
                    </span>
                    <span className="font-mono-tabular text-emerald-400">Erledigt {d.doneTime}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: EINSATZTAGEBUCH & FERNMELDEVORDRUCK (V1 / V1.1)            */}
      {/* ================================================================= */}
      {activeTab === 'tagebuch' && (
        <div className="space-y-4">
          {/* Quick BOS Abbreviations Legend */}
          <div className="bg-[#080e1d] border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
            <span className="font-semibold text-sky-400">BOS-Abkürzungen:</span>
            {BOS_ABBREVIATIONS.map((a) => (
              <span key={a.abbr}>
                <strong className="text-slate-200 font-mono-tabular">{a.abbr}</strong> = {a.meaning}
              </span>
            ))}
          </div>

          <form
            onSubmit={handleAddTagebuch}
            className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 space-y-3"
          >
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Dokument-Art</label>
                <select
                  value={tMode}
                  onChange={(e) => setTMode(e.target.value as 'tagebuch' | 'meldung')}
                  className={fieldClass}
                >
                  <option value="tagebuch">Einsatztagebuch (V1)</option>
                  <option value="meldung">4-fach Meldevordruck (V1.1)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Uhrzeit (Nachtrag prüft)</label>
                <input
                  type="text"
                  value={tTime}
                  onChange={(e) => setTTime(e.target.value)}
                  className={`${fieldClass} font-mono-tabular`}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Weg (Fe/Fu/Me)</label>
                <select value={tChannel} onChange={(e) => setTChannel(e.target.value)} className={fieldClass}>
                  <option value="Fu">Fu (Funk)</option>
                  <option value="Fe">Fe (Telefon)</option>
                  <option value="Me">Me (Melder)</option>
                  <option value="Fax">Fax</option>
                  <option value="@">@ (E-Mail/Digital)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Vorrang</label>
                <select value={tPriority} onChange={(e) => setTPriority(e.target.value)} className={fieldClass}>
                  <option value="Normal">Normal</option>
                  <option value="Sofort">Sofort</option>
                  <option value="Blitz">Blitz</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Absender / Von</label>
                <input
                  type="text"
                  value={tFrom}
                  onChange={(e) => setTFrom(e.target.value)}
                  placeholder="z.B. Leitstelle / EA 1"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Anschrift / An</label>
                <input
                  type="text"
                  value={tTo}
                  onChange={(e) => setTTo(e.target.value)}
                  placeholder="z.B. ELtr / FüGr"
                  className={fieldClass}
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                required
                value={tText}
                onChange={(e) => setTText(e.target.value)}
                placeholder="Meldung, Lagefeststellung, Befehl oder Rückmeldung eintragen..."
                className={`${fieldClass} flex-1`}
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Eintrag sichern
              </button>
            </div>
          </form>

          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080e1d] border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 px-3">Uhrzeit</th>
                  <th className="py-2.5 px-3">Art / Weg</th>
                  <th className="py-2.5 px-3">Von → An</th>
                  <th className="py-2.5 px-3">Eintrag / Meldungstext</th>
                  <th className="py-2.5 px-3 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {tagebuchEntries.map((t) => (
                  <tr key={t.id} className="hover:bg-[#101a31]">
                    <td className="py-2.5 px-3 font-mono-tabular whitespace-nowrap">
                      <span className="font-semibold text-white">{t.timeLabel}</span>
                      {t.isBackdated && (
                        <span
                          title={`Nachträglicher Eintrag (tatsächlich erfasst um ${t.originalTimeLabel} Uhr)`}
                          className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-red-400"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          Nachtrag ({t.originalTimeLabel})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="text-sky-300 font-semibold">
                        {t.sheetType === 'meldung' ? 'V1.1 Meldung' : 'V1 Tagebuch'}
                      </span>
                      <span className="text-slate-400 ml-1.5 font-mono-tabular">[{t.category}]</span>
                      {t.priority && t.priority !== 'Normal' && (
                        <span className="ml-1.5 text-red-400 font-bold">{t.priority}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                      {t.title} → {t.assignedTo}
                    </td>
                    <td className="py-2.5 px-3 text-slate-100">{t.notes}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteEntry(t.id)}
                        className="p-1 text-slate-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {tagebuchEntries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Noch keine Tagebuch- oder Meldevordruck-Einträge vorhanden.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 6: PATIENTENREGISTRIERUNG (V3 · MANV / SICHTUNGSKATEGORIEN)   */}
      {/* ================================================================= */}
      {activeTab === 'patienten' && (
        <div className="space-y-4">
          {/* Live Sichtungskategorie Totals */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-center">
            {[
              { k: 'I', label: 'SK I (Rot)', cls: 'border-red-500/60 text-red-300' },
              { k: 'II', label: 'SK II (Gelb)', cls: 'border-yellow-500/60 text-yellow-300' },
              { k: 'III', label: 'SK III (Grün)', cls: 'border-emerald-500/60 text-emerald-300' },
              { k: 'IV', label: 'SK IV (Blau)', cls: 'border-blue-500/60 text-blue-300' },
              { k: 'V', label: 'SK V (Tot)', cls: 'border-slate-500/60 text-slate-300' },
              { k: 'B', label: 'Betroffene', cls: 'border-sky-500/50 text-sky-200' },
            ].map((sk) => (
              <div key={sk.k} className={`bg-[#0b1224] border rounded-xl p-3 ${sk.cls}`}>
                <div className="text-[11px] font-semibold">{sk.label}</div>
                <div className="text-xl font-bold font-mono-tabular mt-0.5">
                  {triageTotals[sk.k] || 0}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddPatient}
            className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 lg:grid-cols-8 gap-2.5 items-end"
          >
            <div className="lg:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Name / Anhängekarte-Nr.</label>
              <input
                type="text"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="Name oder VAK-Nr."
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Geb.-Datum</label>
              <input
                type="text"
                value={pBirth}
                onChange={(e) => setPBirth(e.target.value)}
                placeholder="TT.MM.JJJJ"
                className={`${fieldClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Geschlecht &amp; SK</label>
              <div className="grid grid-cols-2 gap-1">
                <select
                  value={pGender}
                  onChange={(e) => setPGender(e.target.value as '♂' | '♀' | 'd')}
                  className={fieldClass}
                >
                  <option value="♂">♂</option>
                  <option value="♀">♀</option>
                  <option value="d">d</option>
                </select>
                <select
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value as 'I' | 'II' | 'III' | 'IV' | 'V' | 'B')}
                  className={fieldClass}
                >
                  <option value="I">I (Rot)</option>
                  <option value="II">II (Gelb)</option>
                  <option value="III">III (Grün)</option>
                  <option value="IV">IV (Blau)</option>
                  <option value="V">V (Tot)</option>
                  <option value="B">B (Betr.)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Diagnose / Fundort</label>
              <input
                type="text"
                value={pDiagnosis}
                onChange={(e) => setPDiagnosis(e.target.value)}
                placeholder="Rauchgas / Fraktur"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Transportfahrzeug</label>
              <input
                type="text"
                value={pTransportVeh}
                onChange={(e) => setPTransportVeh(e.target.value)}
                placeholder="RTW 008-1-83-1"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Transportziel (Klinik)</label>
              <input
                type="text"
                value={pTarget}
                onChange={(e) => setPTarget(e.target.value)}
                placeholder="UMR Rostock / Südstadt"
                className={fieldClass}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Registrieren
            </button>
          </form>

          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080e1d] border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 px-3">Lfd. Nr.</th>
                  <th className="py-2.5 px-3">Zeit</th>
                  <th className="py-2.5 px-3">Name / VAK</th>
                  <th className="py-2.5 px-3">Geb. / ♂♀</th>
                  <th className="py-2.5 px-3">SK</th>
                  <th className="py-2.5 px-3">Diagnose / Fundort</th>
                  <th className="py-2.5 px-3">Transport &amp; Ziel</th>
                  <th className="py-2.5 px-3 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {patientEntries.map((p) => (
                  <tr key={p.id} className="hover:bg-[#101a31]">
                    <td className="py-2.5 px-3 font-mono-tabular font-semibold text-sky-300">
                      {p.code}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-400">{p.timeLabel}</td>
                    <td className="py-2.5 px-3 font-semibold text-white">{p.title}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-300">
                      {p.birthDate || '—'} · {p.gender}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular font-bold text-amber-300">
                      SK {p.category}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200">{p.subtitle || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {p.transportVehicle || 'Offen'}
                      {p.transportTarget ? ` → ${p.transportTarget}` : ''}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteEntry(p.id)}
                        className="p-1 text-slate-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {patientEntries.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      Noch keine Patienten im Vordruck V3 registriert.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
