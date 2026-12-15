import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileDown,
  GitBranch,
  Layers,
  MapPin,
  Plus,
  Printer,
  Radio,
  RefreshCw,
  Save,
  Send,
  Shield,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { getBrigadeById } from '../data/warnowWest';
import { DEFAULT_TENANT_ID } from '../data/tenants';
import {
  createCommandOrder,
  createCommandPlan,
  createCommandStructure,
  deleteCommandOrder,
  deleteCommandStructure,
  normalizeSharedTenantIds,
  normalizeTenantId,
  updateCommandOrder,
  updateCommandPlan,
  updateCommandStructure,
  updateIncident,
} from '../lib/firestoreService';
import { getScopedOperatorIdentity, maskOwnerNameForTenant } from '../lib/operatorIdentity';
import { buildBoundMarkersMap, getVehiclePrimaryTitle } from '../lib/vehicleBinding';
import {
  BrigadeId,
  CommandOrder,
  CommandOrderStatus,
  CommandPlan,
  CommandStructureItem,
  CommandStructureKind,
  CommandStructurePriority,
  CommandStructureStatus,
  FuehrungsPhase,
  Fuehrungsstufe,
  GefahrenMatrixKey,
  IncidentReport,
  TacticalMarker,
  TenantConfig,
  UserProfile,
  Vehicle,
  WorkScope,
} from '../types';
import { TacticalSymbolSvg } from './TacticalSymbolSvg';
import { PageHeader } from './PageHeader';

export interface Fwdv100PracticeHandlers {
  createPlan: (
    payload: Omit<CommandPlan, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => string;
  updatePlan: (id: string, patch: Partial<CommandPlan>) => void;
  createStructure: (
    payload: Omit<CommandStructureItem, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => string;
  updateStructure: (id: string, patch: Partial<CommandStructureItem>) => void;
  deleteStructure: (id: string) => void;
  createOrder: (
    payload: Omit<CommandOrder, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => string;
  updateOrder: (id: string, patch: Partial<CommandOrder>) => void;
  deleteOrder: (id: string) => void;
  updateIncident: (id: string, patch: Partial<IncidentReport>) => void;
}

interface Fwdv100ViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  workMode: WorkScope;
  activeBrigadeId: BrigadeId;
  incidents: IncidentReport[];
  vehicles: Vehicle[];
  markers: TacticalMarker[];
  commandPlans: CommandPlan[];
  commandOrders: CommandOrder[];
  commandStructures: CommandStructureItem[];
  loading: boolean;
  practiceMode?: boolean;
  practiceHandlers?: Fwdv100PracticeHandlers;
  onRefresh: () => Promise<void>;
  onPlaceStructureOnMap: (item: CommandStructureItem) => void;
  onOpenIncidentOnMap: (incident: IncidentReport) => void;
  onExportFallbackPdf?: (incidentId?: string) => void;
  onPrintFallback?: (incidentId?: string) => void;
}

type FwdvSubTab = 'kreislauf' | 'abschnitte' | 'raeume_konten' | 'befehle_organigramm';

const FUEHRUNGSSTUFEN: {
  id: Fuehrungsstufe;
  title: string;
  subtitle: string;
  orgHint: string;
}[] = [
  {
    id: 'A',
    title: 'Stufe A',
    subtitle: 'Führen ohne Führungseinheit',
    orgHint: 'Bis zu 2 taktische Einheiten (Staffel / Gruppe) · Einsatzleiter vor Ort',
  },
  {
    id: 'B',
    title: 'Stufe B',
    subtitle: 'Führen mit örtlichen Führungseinheiten',
    orgHint: 'Zug / mehrere Gruppen · Einsatzleiter mit Führungsassistent / ELW 1',
  },
  {
    id: 'C',
    title: 'Stufe C',
    subtitle: 'Führen mit einer Führungsgruppe',
    orgHint: 'Verband / mehrere Abschnitte · FüGr mit Sachgebieten S1–S6',
  },
  {
    id: 'D',
    title: 'Stufe D',
    subtitle: 'Führen mit einer Führungsstaffel / Stab',
    orgHint: 'Großschadenslage / Flächenlage · Vollständige Stabsorganisation (S1–S6)',
  },
];

const FUEHRUNGSPHASEN: {
  id: FuehrungsPhase;
  step: number;
  label: string;
  shortDesc: string;
}[] = [
  {
    id: 'lagefeststellung',
    step: 1,
    label: 'Lagefeststellung',
    shortDesc: 'Erkundung, 4A-1C-4E Gefahren, Kräfte & Umfeld',
  },
  {
    id: 'beurteilung',
    step: 2,
    label: 'Beurteilung',
    shortDesc: 'Schadensentwicklung & Handlungsoptionen abwägen',
  },
  {
    id: 'entschluss',
    step: 3,
    label: 'Entschluss',
    shortDesc: 'Taktisches Ziel, Schwerpunkte & Maßnahmen',
  },
  {
    id: 'befehlsgebung',
    step: 4,
    label: 'Befehlsgebung',
    shortDesc: '5-Punkte-Schema (Einheit, Auftrag, Mittel, Ziel, Weg)',
  },
  {
    id: 'kontrolle',
    step: 5,
    label: 'Kontrolle',
    shortDesc: 'Wirkung prüfen & Rückkopplung in Lagefeststellung',
  },
];

const GEFAHREN_MATRIX: {
  key: GefahrenMatrixKey;
  code: string;
  label: string;
  hint: string;
}[] = [
  { key: 'atemgifte', code: 'A', label: 'Atemgifte', hint: 'Brandrauch, CO, Gase, Sauerstoffmangel' },
  { key: 'angstreaktion', code: 'A', label: 'Angstreaktion', hint: 'Panik, unkontrolliertes Verhalten Betroffener' },
  { key: 'ausbreitung', code: 'A', label: 'Ausbreitung', hint: 'Brandüberschlag, Wind, Gefahrstoffwolke' },
  { key: 'atomar', code: 'A', label: 'Atomare Gefahren', hint: 'Ionisierende Strahlung / Strahler' },
  { key: 'chemisch', code: 'C', label: 'Chemische Stoffe', hint: 'Säuren, Laugen, Kraftstoffe, Gefahrstoffe' },
  { key: 'erkrankung', code: 'E', label: 'Erkrankung / Verletzung', hint: 'Biologische Gefahren, Infektion, Trauma' },
  { key: 'explosion', code: 'E', label: 'Explosion', hint: 'Gas, Druckbehälter, Rauchgasdurchzündung' },
  { key: 'einsturz', code: 'E', label: 'Einsturz / Absturz', hint: 'Tragwerk, Dachstuhl, Graben, Höhe' },
  { key: 'elektrizitaet', code: 'E', label: 'Elektrizität', hint: 'Nieder-/Hochspannung, PV-Anlage, HV-KFZ' },
];

const ORDER_STATUS_META: Record<CommandOrderStatus, { label: string; textClass: string }> = {
  erteilt: { label: 'Erteilt', textClass: 'text-sky-400 font-semibold' },
  in_ausfuehrung: { label: 'In Ausführung', textClass: 'text-amber-400 font-semibold' },
  erledigt: { label: 'Erledigt', textClass: 'text-emerald-400 font-semibold' },
  korrektur: { label: 'Korrektur erforderlich', textClass: 'text-red-400 font-semibold' },
};

const STRUCTURE_STATUS_META: Record<CommandStructureStatus, { label: string; textClass: string }> = {
  geplant: { label: 'Geplant', textClass: 'text-slate-400' },
  aktiv: { label: 'Aktiv', textClass: 'text-emerald-400 font-semibold' },
  abgeschlossen: { label: 'Abgearbeitet', textClass: 'text-sky-400' },
};

const PRIORITY_META: Record<CommandStructurePriority, { label: string; textClass: string }> = {
  hoch: { label: 'Priorität Hoch', textClass: 'text-red-400 font-semibold' },
  mittel: { label: 'Priorität Mittel', textClass: 'text-amber-400 font-semibold' },
  niedrig: { label: 'Priorität Niedrig', textClass: 'text-slate-400' },
};

function formatClockNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function getSymbolTypeForStructure(kind: CommandStructureKind): string {
  switch (kind) {
    case 'abschnitt':
      return 'EAL';
    case 'unterabschnitt':
      return 'UA';
    case 'bereitstellungsraum':
      return 'BR';
    case 'schadenskonto':
      return 'SK';
  }
}

export const Fwdv100View: React.FC<Fwdv100ViewProps> = ({
  currentUser,
  activeTenant,
  workMode,
  activeBrigadeId,
  incidents,
  vehicles,
  markers,
  commandPlans,
  commandOrders,
  commandStructures,
  loading,
  practiceMode = false,
  practiceHandlers,
  onRefresh,
  onPlaceStructureOnMap,
  onOpenIncidentOnMap,
  onExportFallbackPdf,
  onPrintFallback,
}) => {
  const isAdmin = currentUser.role === 'amtswehrfuehrer';
  const defaultBrigadeId: BrigadeId =
    isAdmin && activeBrigadeId !== 'amt' ? activeBrigadeId : currentUser.brigadeId;

  const sortedIncidents = useMemo(
    () =>
      [...incidents].sort((a, b) => {
        if (a.status === 'aktiv' && b.status !== 'aktiv') return -1;
        if (b.status === 'aktiv' && a.status !== 'aktiv') return 1;
        return b.alarmTime.localeCompare(a.alarmTime);
      }),
    [incidents]
  );

  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(() => {
    const firstActive = sortedIncidents.find((i) => i.status === 'aktiv');
    return firstActive ? firstActive.id : sortedIncidents[0]?.id || '';
  });

  useEffect(() => {
    if (selectedIncidentId && incidents.some((i) => i.id === selectedIncidentId)) return;
    const firstActive = sortedIncidents.find((i) => i.status === 'aktiv');
    setSelectedIncidentId(firstActive ? firstActive.id : sortedIncidents[0]?.id || '');
  }, [incidents, sortedIncidents, selectedIncidentId]);
  const [subTab, setSubTab] = useState<FwdvSubTab>('kreislauf');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!feedbackBanner) return;
    const t = window.setTimeout(() => setFeedbackBanner(null), 4000);
    return () => window.clearTimeout(t);
  }, [feedbackBanner]);

  const activeIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) || null,
    [incidents, selectedIncidentId]
  );

  const existingPlan = useMemo(
    () => commandPlans.find((p) => (p.incidentId || '') === selectedIncidentId) || null,
    [commandPlans, selectedIncidentId]
  );

  // Plan form state
  const [planTitle, setPlanTitle] = useState('Führungsvorgang FwDV 100');
  const [fuehrungsstufe, setFuehrungsstufe] = useState<Fuehrungsstufe>('B');
  const [einsatzleiter, setEinsatzleiter] = useState(
    () => getScopedOperatorIdentity(currentUser, activeTenant).commanderLine
  );
  const [fuehrungsassistent, setFuehrungsassistent] = useState('');
  const [s1Personal, setS1Personal] = useState('');
  const [s2Lage, setS2Lage] = useState('');
  const [s3Einsatz, setS3Einsatz] = useState('');
  const [s4Versorgung, setS4Versorgung] = useState('');
  const [s5Presse, setS5Presse] = useState('');
  const [s6Iuk, setS6Iuk] = useState('');
  const [currentPhase, setCurrentPhase] = useState<FuehrungsPhase>('lagefeststellung');
  const [lageSchaden, setLageSchaden] = useState('');
  const [lageGefahren, setLageGefahren] = useState<GefahrenMatrixKey[]>([]);
  const [lageKraefte, setLageKraefte] = useState('');
  const [lageUmfeld, setLageUmfeld] = useState('');
  const [beurteilungEntwicklung, setBeurteilungEntwicklung] = useState('');
  const [beurteilungOptionen, setBeurteilungOptionen] = useState('');
  const [entschlussZiel, setEntschlussZiel] = useState('');
  const [entschlussMassnahmen, setEntschlussMassnahmen] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [syncingToIncident, setSyncingToIncident] = useState(false);

  useEffect(() => {
    if (existingPlan) {
      setPlanTitle(existingPlan.title);
      setFuehrungsstufe(existingPlan.fuehrungsstufe);
      setEinsatzleiter(existingPlan.einsatzleiter);
      setFuehrungsassistent(existingPlan.fuehrungsassistent);
      setS1Personal(existingPlan.s1Personal);
      setS2Lage(existingPlan.s2Lage);
      setS3Einsatz(existingPlan.s3Einsatz);
      setS4Versorgung(existingPlan.s4Versorgung);
      setS5Presse(existingPlan.s5Presse);
      setS6Iuk(existingPlan.s6Iuk);
      setCurrentPhase(existingPlan.currentPhase);
      setLageSchaden(existingPlan.lageSchaden);
      setLageGefahren(existingPlan.lageGefahren || []);
      setLageKraefte(existingPlan.lageKraefte);
      setLageUmfeld(existingPlan.lageUmfeld);
      setBeurteilungEntwicklung(existingPlan.beurteilungEntwicklung);
      setBeurteilungOptionen(existingPlan.beurteilungOptionen);
      setEntschlussZiel(existingPlan.entschlussZiel);
      setEntschlussMassnahmen(existingPlan.entschlussMassnahmen);
    } else {
      setPlanTitle(
        activeIncident
          ? `Führungsvorgang ${activeIncident.incidentNumber} – ${activeIncident.keyword}`
          : `Führungsvorgang ${activeTenant.shortName}`
      );
      setFuehrungsstufe('B');
      setEinsatzleiter(
        activeIncident?.commander
          ? maskOwnerNameForTenant(activeIncident.commander, activeTenant.id)
          : getScopedOperatorIdentity(currentUser, activeTenant).commanderLine
      );
      setFuehrungsassistent('');
      setS1Personal('');
      setS2Lage('');
      setS3Einsatz('');
      setS4Versorgung('');
      setS5Presse('');
      setS6Iuk('');
      setCurrentPhase('lagefeststellung');
      setLageSchaden(activeIncident ? `${activeIncident.keyword}: ${activeIncident.title} (${activeIncident.location})` : '');
      setLageGefahren([]);
      setLageKraefte('');
      setLageUmfeld(activeIncident?.corridorTag || '');
      setBeurteilungEntwicklung('');
      setBeurteilungOptionen('');
      setEntschlussZiel('');
      setEntschlussMassnahmen('');
    }
  }, [
    existingPlan,
    activeIncident,
    activeTenant,
    currentUser,
  ]);

  const currentDocTenantId = activeTenant.id;
  const currentDocSharedTenantIds = useMemo(() => {
    if (!activeIncident) return [] as string[];
    const ownerTenant = normalizeTenantId(activeIncident.tenantId);
    return normalizeSharedTenantIds(
      [ownerTenant, ...(activeIncident.sharedTenantIds || [])],
      currentDocTenantId
    );
  }, [activeIncident, currentDocTenantId]);

  // Scoped structures & orders for selected incident
  const incidentStructures = useMemo(
    () =>
      commandStructures
        .filter((s) => (s.incidentId || '') === selectedIncidentId)
        .sort((a, b) => a.code.localeCompare(b.code, 'de')),
    [commandStructures, selectedIncidentId]
  );

  const abschnitte = useMemo(
    () => incidentStructures.filter((s) => s.kind === 'abschnitt'),
    [incidentStructures]
  );
  const unterabschnitte = useMemo(
    () => incidentStructures.filter((s) => s.kind === 'unterabschnitt'),
    [incidentStructures]
  );
  const bereitstellungsraeume = useMemo(
    () => incidentStructures.filter((s) => s.kind === 'bereitstellungsraum'),
    [incidentStructures]
  );
  const schadenskonten = useMemo(
    () => incidentStructures.filter((s) => s.kind === 'schadenskonto'),
    [incidentStructures]
  );

  const incidentOrders = useMemo(
    () =>
      commandOrders
        .filter((o) => (o.incidentId || '') === selectedIncidentId)
        .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)),
    [commandOrders, selectedIncidentId]
  );

  // Live tactical map metrics for selected incident
  const incidentMarkers = useMemo(
    () => (selectedIncidentId ? markers.filter((m) => m.incidentId === selectedIncidentId) : markers),
    [markers, selectedIncidentId]
  );
  const boundMap = useMemo(
    () => buildBoundMarkersMap(vehicles, incidentMarkers),
    [vehicles, incidentMarkers]
  );
  const boundVehicles = useMemo(
    () => vehicles.filter((v) => boundMap.has(v.id)),
    [vehicles, boundMap]
  );
  const boundWaterTotal = useMemo(
    () => boundVehicles.reduce((sum, v) => sum + (v.waterLiters || 0), 0),
    [boundVehicles]
  );
  const boundPaTotal = useMemo(
    () => boundVehicles.reduce((sum, v) => sum + (v.paCount || 0), 0),
    [boundVehicles]
  );

  // Vehicles prioritized for current tenant first
  const selectableVehicles = useMemo(() => {
    const tenantList = vehicles.filter(
      (v) => (v.tenantId || DEFAULT_TENANT_ID) === activeTenant.id
    );
    const otherList = vehicles.filter(
      (v) => (v.tenantId || DEFAULT_TENANT_ID) !== activeTenant.id
    );
    return [...tenantList, ...otherList];
  }, [vehicles, activeTenant.id]);

  // Structure Create / Edit Form State
  const [structureModalKind, setStructureModalKind] = useState<CommandStructureKind | null>(null);
  const [editingStructure, setEditingStructure] = useState<CommandStructureItem | null>(null);
  const [stCode, setStCode] = useState('');
  const [stName, setStName] = useState('');
  const [stParentId, setStParentId] = useState('');
  const [stLeader, setStLeader] = useState('');
  const [stRadio, setStRadio] = useState('');
  const [stLocation, setStLocation] = useState('');
  const [stMission, setStMission] = useState('');
  const [stPriority, setStPriority] = useState<CommandStructurePriority>('mittel');
  const [stStatus, setStStatus] = useState<CommandStructureStatus>('aktiv');
  const [stStrength, setStStrength] = useState('');
  const [stCapacity, setStCapacity] = useState(6);
  const [stVehicles, setStVehicles] = useState<string[]>([]);
  const [stVehiclePick, setStVehiclePick] = useState('');
  const [savingStructure, setSavingStructure] = useState(false);

  // BR -> EA transfer state
  const [transferSelection, setTransferSelection] = useState<Record<string, string>>({});
  const [transferringVehicleKey, setTransferringVehicleKey] = useState<string | null>(null);

  // 5-Point Command Order Form State
  const [ordEinheit, setOrdEinheit] = useState('');
  const [ordAuftrag, setOrdAuftrag] = useState('');
  const [ordMittel, setOrdMittel] = useState('');
  const [ordZiel, setOrdZiel] = useState('');
  const [ordWeg, setOrdWeg] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);
  const [editingFeedbackId, setEditingFeedbackId] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState('');

  const openCreateStructure = (kind: CommandStructureKind) => {
    setEditingStructure(null);
    setStructureModalKind(kind);
    const nextIdx =
      kind === 'abschnitt'
        ? abschnitte.length + 1
        : kind === 'unterabschnitt'
          ? unterabschnitte.length + 1
          : kind === 'bereitstellungsraum'
            ? bereitstellungsraeume.length + 1
            : schadenskonten.length + 1;
    const defaultCode =
      kind === 'abschnitt'
        ? `EA ${nextIdx}`
        : kind === 'unterabschnitt'
          ? `UA ${Math.max(1, abschnitte.length)}.${nextIdx}`
          : kind === 'bereitstellungsraum'
            ? `BR ${nextIdx}`
            : `SK ${String(nextIdx).padStart(2, '0')}`;
    setStCode(defaultCode);
    setStName('');
    setStParentId(
      kind === 'unterabschnitt' || kind === 'schadenskonto' ? abschnitte[0]?.id || '' : ''
    );
    setStLeader('');
    setStRadio(kind === 'bereitstellungsraum' ? 'DMO 310 / Meldekopf' : 'DMO 311');
    setStLocation('');
    setStMission('');
    setStPriority(kind === 'schadenskonto' ? 'hoch' : 'mittel');
    setStStatus('aktiv');
    setStStrength('');
    setStCapacity(kind === 'bereitstellungsraum' ? 8 : 0);
    setStVehicles([]);
    setStVehiclePick('');
  };

  const openEditStructure = (item: CommandStructureItem) => {
    setEditingStructure(item);
    setStructureModalKind(item.kind);
    setStCode(item.code);
    setStName(item.name);
    setStParentId(item.parentId || '');
    setStLeader(item.leader || '');
    setStRadio(item.radioChannel || '');
    setStLocation(item.location || '');
    setStMission(item.mission || '');
    setStPriority(item.priority);
    setStStatus(item.status);
    setStStrength(item.strength || '');
    setStCapacity(item.capacity || 0);
    setStVehicles(item.assignedVehicles || []);
    setStVehiclePick('');
  };

  const closeStructureForm = () => {
    setStructureModalKind(null);
    setEditingStructure(null);
  };

  const toggleGefahr = (key: GefahrenMatrixKey) => {
    setLageGefahren((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSavePlan = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingPlan(true);
    setErrorBanner(null);
    try {
      const payload = {
        incidentId: selectedIncidentId,
        title: planTitle.trim() || 'Führungsvorgang FwDV 100',
        fuehrungsstufe,
        einsatzleiter: einsatzleiter.trim(),
        fuehrungsassistent: fuehrungsassistent.trim(),
        s1Personal: s1Personal.trim(),
        s2Lage: s2Lage.trim(),
        s3Einsatz: s3Einsatz.trim(),
        s4Versorgung: s4Versorgung.trim(),
        s5Presse: s5Presse.trim(),
        s6Iuk: s6Iuk.trim(),
        currentPhase,
        lageSchaden: lageSchaden.trim(),
        lageGefahren,
        lageKraefte: lageKraefte.trim(),
        lageUmfeld: lageUmfeld.trim(),
        beurteilungEntwicklung: beurteilungEntwicklung.trim(),
        beurteilungOptionen: beurteilungOptionen.trim(),
        entschlussZiel: entschlussZiel.trim(),
        entschlussMassnahmen: entschlussMassnahmen.trim(),
        brigadeId: defaultBrigadeId,
        scope: workMode,
        tenantId: currentDocTenantId,
        sharedTenantIds: currentDocSharedTenantIds,
      };
      if (practiceMode && practiceHandlers) {
        if (existingPlan) {
          practiceHandlers.updatePlan(existingPlan.id, payload);
        } else {
          practiceHandlers.createPlan(payload);
        }
      } else {
        if (existingPlan) {
          await updateCommandPlan(existingPlan.id, payload);
        } else {
          await createCommandPlan(currentUser.uid, payload);
        }
        await onRefresh();
      }
      setFeedbackBanner('Führungsvorgang nach FwDV 100 wurde gespeichert.');
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Führungsvorgang konnte nicht gespeichert werden.'
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const handleSyncPlanToIncident = async () => {
    if (!activeIncident) return;
    setSyncingToIncident(true);
    setErrorBanner(null);
    try {
      const hazardLabels = lageGefahren
        .map((k) => GEFAHREN_MATRIX.find((g) => g.key === k)?.label)
        .filter(Boolean)
        .join(', ');
      const block = [
        `[${formatClockNow()} · FwDV 100 Stufe ${fuehrungsstufe}] EL: ${einsatzleiter || '–'}`,
        hazardLabels ? `Gefahren (4A-1C-4E): ${hazardLabels}` : '',
        entschlussZiel ? `Entschluss/Ziel: ${entschlussZiel}` : '',
        `Gliederung: ${abschnitte.length} EA, ${unterabschnitte.length} UA, ${bereitstellungsraeume.length} BR, ${schadenskonten.length} SK`,
      ]
        .filter(Boolean)
        .join(' | ');
      const nextSummary = activeIncident.summary
        ? `${activeIncident.summary}\n${block}`.slice(-2950)
        : block;
      if (practiceMode && practiceHandlers) {
        practiceHandlers.updateIncident(activeIncident.id, { summary: nextSummary });
      } else {
        await updateIncident(activeIncident.id, { summary: nextSummary });
        await onRefresh();
      }
      setFeedbackBanner(`FwDV-100-Stand in Einsatznotiz ${activeIncident.incidentNumber} übernommen.`);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Übernahme in Einsatznotiz fehlgeschlagen.'
      );
    } finally {
      setSyncingToIncident(false);
    }
  };

  const handleSaveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!structureModalKind || !stCode.trim() || !stName.trim()) return;
    setSavingStructure(true);
    setErrorBanner(null);
    try {
      const payload = {
        incidentId: selectedIncidentId,
        kind: structureModalKind,
        code: stCode.trim(),
        name: stName.trim(),
        parentId: stParentId,
        leader: stLeader.trim(),
        radioChannel: stRadio.trim(),
        location: stLocation.trim(),
        mission: stMission.trim(),
        priority: stPriority,
        status: stStatus,
        strength: stStrength.trim(),
        capacity: structureModalKind === 'bereitstellungsraum' ? stCapacity : 0,
        assignedVehicles: stVehicles,
        brigadeId: defaultBrigadeId,
        scope: workMode,
        tenantId: currentDocTenantId,
        sharedTenantIds: currentDocSharedTenantIds,
      };
      if (practiceMode && practiceHandlers) {
        if (editingStructure) {
          practiceHandlers.updateStructure(editingStructure.id, payload);
          setFeedbackBanner(`${stCode.trim()} – ${stName.trim()} aktualisiert (Übung).`);
        } else {
          practiceHandlers.createStructure(payload);
          setFeedbackBanner(`${stCode.trim()} – ${stName.trim()} angelegt (Übung).`);
        }
      } else {
        if (editingStructure) {
          await updateCommandStructure(editingStructure.id, payload);
          setFeedbackBanner(`${stCode.trim()} – ${stName.trim()} aktualisiert.`);
        } else {
          await createCommandStructure(currentUser.uid, payload);
          setFeedbackBanner(`${stCode.trim()} – ${stName.trim()} angelegt.`);
        }
        await onRefresh();
      }
      closeStructureForm();
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Eintrag konnte nicht gespeichert werden.'
      );
    } finally {
      setSavingStructure(false);
    }
  };

  const handleDeleteStructure = async (item: CommandStructureItem) => {
    setErrorBanner(null);
    try {
      if (practiceMode && practiceHandlers) {
        practiceHandlers.deleteStructure(item.id);
      } else {
        await deleteCommandStructure(item.id);
        await onRefresh();
      }
      setFeedbackBanner(`${item.code} wurde entfernt.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.');
    }
  };

  const handleCycleStructureStatus = async (item: CommandStructureItem) => {
    const nextStatus: CommandStructureStatus =
      item.status === 'geplant'
        ? 'aktiv'
        : item.status === 'aktiv'
          ? 'abgeschlossen'
          : 'aktiv';
    try {
      if (practiceMode && practiceHandlers) {
        practiceHandlers.updateStructure(item.id, { status: nextStatus });
      } else {
        await updateCommandStructure(item.id, { status: nextStatus });
        await onRefresh();
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Status konnte nicht geändert werden.');
    }
  };

  const handleTransferFromBrToEa = async (
    br: CommandStructureItem,
    vehicleLabel: string,
    targetEaId: string
  ) => {
    const targetEa = abschnitte.find((a) => a.id === targetEaId);
    if (!targetEa) return;
    const key = `${br.id}::${vehicleLabel}`;
    setTransferringVehicleKey(key);
    setErrorBanner(null);
    try {
      const nextBrVehicles = br.assignedVehicles.filter((v) => v !== vehicleLabel);
      const nextEaVehicles = targetEa.assignedVehicles.includes(vehicleLabel)
        ? targetEa.assignedVehicles
        : [...targetEa.assignedVehicles, vehicleLabel];
      if (practiceMode && practiceHandlers) {
        practiceHandlers.updateStructure(br.id, { assignedVehicles: nextBrVehicles });
        practiceHandlers.updateStructure(targetEa.id, { assignedVehicles: nextEaVehicles });
      } else {
        await Promise.all([
          updateCommandStructure(br.id, { assignedVehicles: nextBrVehicles }),
          updateCommandStructure(targetEa.id, { assignedVehicles: nextEaVehicles }),
        ]);
        await onRefresh();
      }
      setFeedbackBanner(
        `${vehicleLabel} aus ${br.code} in ${targetEa.code} (${targetEa.name}) verlegt.`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Verlegung fehlgeschlagen.');
    } finally {
      setTransferringVehicleKey(null);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ordEinheit.trim() || !ordAuftrag.trim()) return;
    setSavingOrder(true);
    setErrorBanner(null);
    try {
      const orderPayload = {
        planId: existingPlan?.id || '',
        incidentId: selectedIncidentId,
        einheit: ordEinheit.trim(),
        auftrag: ordAuftrag.trim(),
        mittel: ordMittel.trim(),
        ziel: ordZiel.trim(),
        weg: ordWeg.trim(),
        status: 'erteilt' as const,
        feedback: '',
        issuedAt: `${new Date().toISOString().slice(0, 10)} ${formatClockNow()}`,
        issuedBy:
          einsatzleiter.trim() ||
          getScopedOperatorIdentity(currentUser, activeTenant).displayName,
        brigadeId: defaultBrigadeId,
        scope: workMode,
        tenantId: currentDocTenantId,
        sharedTenantIds: currentDocSharedTenantIds,
      };
      if (practiceMode && practiceHandlers) {
        practiceHandlers.createOrder(orderPayload);
      } else {
        await createCommandOrder(currentUser.uid, orderPayload);
        await onRefresh();
      }
      setOrdEinheit('');
      setOrdAuftrag('');
      setOrdMittel('');
      setOrdZiel('');
      setOrdWeg('');
      setFeedbackBanner('5-Punkte-Befehl nach FwDV 100 erteilt und im Befehlsbuch dokumentiert.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Befehl konnte nicht erteilt werden.');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleUpdateOrderStatus = async (order: CommandOrder, nextStatus: CommandOrderStatus) => {
    try {
      if (practiceMode && practiceHandlers) {
        practiceHandlers.updateOrder(order.id, { status: nextStatus });
      } else {
        await updateCommandOrder(order.id, { status: nextStatus });
        await onRefresh();
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Befehlsstatus konnte nicht geändert werden.');
    }
  };

  const handleSaveOrderFeedback = async (orderId: string) => {
    try {
      if (practiceMode && practiceHandlers) {
        practiceHandlers.updateOrder(orderId, { feedback: feedbackDraft.trim() });
      } else {
        await updateCommandOrder(orderId, { feedback: feedbackDraft.trim() });
        await onRefresh();
      }
      setEditingFeedbackId(null);
      setFeedbackDraft('');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Rückmeldung konnte nicht gespeichert werden.');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      if (practiceMode && practiceHandlers) {
        practiceHandlers.deleteOrder(orderId);
      } else {
        await deleteCommandOrder(orderId);
        await onRefresh();
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Befehl konnte nicht gelöscht werden.');
    }
  };

  const openSchadenskontenCount = schadenskonten.filter((s) => s.status !== 'abgeschlossen').length;
  const reserveVehiclesCount = bereitstellungsraeume.reduce(
    (sum, br) => sum + (br.assignedVehicles?.length || 0),
    0
  );
  const currentStufeMeta =
    FUEHRUNGSSTUFEN.find((s) => s.id === fuehrungsstufe) || FUEHRUNGSSTUFEN[1];

  const renderStructureModal = () => {
    if (!structureModalKind) return null;
    const kindLabels: Record<CommandStructureKind, string> = {
      abschnitt: 'Einsatzabschnitt (EA)',
      unterabschnitt: 'Unterabschnitt (UA)',
      bereitstellungsraum: 'Bereitstellungsraum (BR)',
      schadenskonto: 'Schadenskonto (SK)',
    };
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="bg-[#0b1224] border border-slate-700 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <TacticalSymbolSvg
                symbolType={getSymbolTypeForStructure(structureModalKind)}
                size={34}
              />
              <div>
                <h3 className="text-base font-bold text-white">
                  {editingStructure
                    ? `${kindLabels[structureModalKind]} bearbeiten`
                    : `${kindLabels[structureModalKind]} anlegen`}
                </h3>
                <p className="text-xs text-slate-400">
                  Strukturelement nach FwDV 100 · direkt auf die Lagekarte übernehmbar
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeStructureForm}
              className="p-1.5 text-slate-400 hover:text-white"
              aria-label="Schließen"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveStructure} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Kennung *
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={stCode}
                  onChange={(e) => setStCode(e.target.value)}
                  placeholder="z. B. EA 1 / BR 1 / SK 01"
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Bezeichnung *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={stName}
                  onChange={(e) => setStName(e.target.value)}
                  placeholder={
                    structureModalKind === 'bereitstellungsraum'
                      ? 'z. B. Parkplatz Gewerbegebiet Nord / Festplatz'
                      : structureModalKind === 'schadenskonto'
                        ? 'z. B. Dachstuhlbrand Hauptstraße 14'
                        : 'z. B. Brandbekämpfung Nord / Wasserversorgung'
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {(structureModalKind === 'unterabschnitt' ||
              structureModalKind === 'schadenskonto') && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Zugeordneter Einsatzabschnitt (EA)
                </label>
                <select
                  value={stParentId}
                  onChange={(e) => setStParentId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="">Direkt der Einsatzleitung (EL) unterstellt</option>
                  {abschnitte.map((ea) => (
                    <option key={ea.id} value={ea.id}>
                      {ea.code} – {ea.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {structureModalKind === 'bereitstellungsraum'
                    ? 'Leiter Bereitstellungsraum / Meldekopf'
                    : structureModalKind === 'schadenskonto'
                      ? 'Zuständiger Einheitsführer'
                      : 'Abschnittsleiter (EAL / UAL)'}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={stLeader}
                  onChange={(e) => setStLeader(e.target.value)}
                  placeholder="Name / Funktion"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Funkgruppe / Kanal (DMO / TMO)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={stRadio}
                  onChange={(e) => setStRadio(e.target.value)}
                  placeholder="z. B. DMO 311 / 312 F"
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Standort / Adresse / Zufahrt
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={stLocation}
                  onChange={(e) => setStLocation(e.target.value)}
                  placeholder="z. B. Zufahrt über L10 Nord / Parkplatz Süd"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              {structureModalKind === 'bereitstellungsraum' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Stellplatz-Kapazität (Fzg.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={stCapacity}
                    onChange={(e) => setStCapacity(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Stärkemeldung (z. B. 1/3/18/22)
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={stStrength}
                    onChange={(e) => setStStrength(e.target.value)}
                    placeholder="0/1/8/9"
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Priorität</label>
                <select
                  value={stPriority}
                  onChange={(e) => setStPriority(e.target.value as CommandStructurePriority)}
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="hoch">Hoch (Sofortmaßnahme)</option>
                  <option value="mittel">Mittel (Regelbetrieb)</option>
                  <option value="niedrig">Niedrig (Nachrangig)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Status</label>
                <select
                  value={stStatus}
                  onChange={(e) => setStStatus(e.target.value as CommandStructureStatus)}
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="geplant">Geplant / In Vorbereitung</option>
                  <option value="aktiv">Aktiv im Einsatz</option>
                  <option value="abgeschlossen">Abgearbeitet / Aufgelöst</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Auftrag / Schwerpunkt / Hinweise
              </label>
              <textarea
                rows={3}
                maxLength={600}
                value={stMission}
                onChange={(e) => setStMission(e.target.value)}
                placeholder="Auftrag des Abschnitts, Schadensbild oder Anfahrtsregelung für den Bereitstellungsraum..."
                className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Vehicle Assignment */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <label className="block text-xs font-semibold text-slate-300">
                {structureModalKind === 'bereitstellungsraum'
                  ? 'Fahrzeuge in Reserve (im Bereitstellungsraum)'
                  : 'Zugeordnete Einsatzfahrzeuge'}
              </label>
              <div className="flex gap-2">
                <select
                  value={stVehiclePick}
                  onChange={(e) => setStVehiclePick(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="">Fahrzeug aus Flotte wählen...</option>
                  {selectableVehicles.slice(0, 180).map((v) => {
                    const label = v.callSign
                      ? `${v.vehicleType} (${v.callSign})`
                      : getVehiclePrimaryTitle(v);
                    return (
                      <option key={v.id} value={label}>
                        {label} · {v.fireDepartment || getBrigadeById(v.brigadeId).shortName}
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!stVehiclePick || stVehicles.includes(stVehiclePick)) return;
                    setStVehicles((prev) => [...prev, stVehiclePick]);
                    setStVehiclePick('');
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap"
                >
                  Hinzufügen
                </button>
              </div>
              {stVehicles.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {stVehicles.map((vLabel) => (
                    <span
                      key={vLabel}
                      className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-mono-tabular bg-[#050914] border border-slate-700 rounded-md text-slate-200"
                    >
                      <span>{vLabel}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setStVehicles((prev) => prev.filter((item) => item !== vLabel))
                        }
                        className="text-slate-400 hover:text-red-400"
                        aria-label={`${vLabel} entfernen`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={closeStructureForm}
                className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={savingStructure}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {savingStructure ? 'Wird gespeichert...' : 'Speichern'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`Führung und Leitung · ${activeTenant.name}`}
        title="Führungsvorgang (FwDV 100)"
        subtitle="Führen Sie Einsätze Schritt für Schritt: Lage beurteilen, Abschnitte bilden, Bereitstellungsräume planen und Befehle dokumentieren."
        guideSteps={[
          {
            title: 'Einsatzlage wählen',
            detail: 'Wählen Sie oben links den laufenden Einsatz oder arbeiten Sie im allgemeinen Führungsvorgang.',
          },
          {
            title: 'Schritte 1 bis 4 abarbeiten',
            detail: 'Gehen Sie der Reihe nach durch Führungskreislauf, Abschnitte (EA/UA), Bereitstellungsräume und 5-Punkte-Befehle.',
          },
          {
            title: 'Auf Karte & PDF übertragen',
            detail: 'Jeder Abschnitt und Bereitstellungsraum lässt sich mit einem Klick auf die Lagekarte setzen oder als PDF ausgeben.',
          },
        ]}
        actions={
          <>
            {activeIncident && (
              <button
                type="button"
                onClick={() => onOpenIncidentOnMap(activeIncident)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-100 bg-[#0b1224] border border-slate-800 hover:bg-[#121d38] hover:border-slate-700 rounded-lg whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-sky-400" />
                Lagekarte
              </button>
            )}
            {onExportFallbackPdf && (
              <button
                type="button"
                onClick={() => onExportFallbackPdf(selectedIncidentId || undefined)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-100 bg-[#0b1224] border border-slate-800 hover:bg-[#121d38] hover:border-slate-700 rounded-lg whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5 text-rose-400" />
                PDF-Export
              </button>
            )}
            {onPrintFallback && (
              <button
                type="button"
                onClick={() => onPrintFallback(selectedIncidentId || undefined)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-100 bg-[#0b1224] border border-slate-800 hover:bg-[#121d38] hover:border-slate-700 rounded-lg whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-slate-300" />
                Drucken
              </button>
            )}
          </>
        }
      />

      {/* Command Context & Steps Bar */}
      <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-medium text-slate-400">Aktive Einsatzlage</div>
          <select
            value={selectedIncidentId}
            onChange={(e) => setSelectedIncidentId(e.target.value)}
            aria-label="Einsatzlage auswählen"
            className="px-3 py-2 text-xs sm:text-sm font-medium border border-slate-700/90 rounded-lg bg-[#060b16] text-slate-100 focus:outline-none focus:border-blue-500 min-w-[260px] max-w-full"
          >
            <option value="">Allgemeiner Führungsvorgang ({activeTenant.shortName})</option>
            {sortedIncidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.incidentNumber} · {inc.keyword} – {inc.title} ({inc.status})
              </option>
            ))}
          </select>
        </div>

        {/* Metrics Strip (Flat hairline dividers) */}
        <div className="grid grid-cols-2 lg:grid-cols-5 bg-[#070d1d] border border-slate-800 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
          <div className="p-3.5">
            <div className="text-[11px] text-slate-400">Führungsstufe</div>
            <div className="mt-1 text-lg font-bold font-mono-tabular text-amber-400">
              {currentStufeMeta.title}
            </div>
            <div className="text-[11px] text-slate-400 truncate">{currentStufeMeta.subtitle}</div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-slate-400">Abschnitte (EA / UA)</div>
            <div className="mt-1 text-lg font-bold font-mono-tabular text-white">
              {abschnitte.length}{' '}
              <span className="text-xs font-normal text-slate-400">EA · {unterabschnitte.length} UA</span>
            </div>
            <div className="text-[11px] text-slate-400">Räumlich / sachlich gegliedert</div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-slate-400">Bereitstellungsräume</div>
            <div className="mt-1 text-lg font-bold font-mono-tabular text-sky-400">
              {bereitstellungsraeume.length}{' '}
              <span className="text-xs font-normal text-slate-400">BR · {reserveVehiclesCount} Res.</span>
            </div>
            <div className="text-[11px] text-slate-400">Kräftereserve abrufbereit</div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-slate-400">Schadenskonten</div>
            <div className="mt-1 text-lg font-bold font-mono-tabular text-red-400">
              {openSchadenskontenCount}{' '}
              <span className="text-xs font-normal text-slate-400">
                offen / {schadenskonten.length} ges.
              </span>
            </div>
            <div className="text-[11px] text-slate-400">Einzelstellen nach Priorität</div>
          </div>
          <div className="p-3.5 col-span-2 lg:col-span-1">
            <div className="text-[11px] text-slate-400">Gebundene Kräfte (Karte)</div>
            <div className="mt-1 text-lg font-bold font-mono-tabular text-emerald-400">
              {boundVehicles.length}{' '}
              <span className="text-xs font-normal text-slate-400">Fzg.</span>
            </div>
            <div className="text-[11px] font-mono-tabular text-slate-400 truncate">
              {boundWaterTotal.toLocaleString('de-DE')} L · {boundPaTotal} PA
            </div>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-4">
          {(
            [
              { id: 'kreislauf', label: '1. Führungsvorgang (Kreislauf)', icon: RefreshCw },
              {
                id: 'abschnitte',
                label: `2. Abschnitte & Unterabschnitte (${abschnitte.length + unterabschnitte.length})`,
                icon: Layers,
              },
              {
                id: 'raeume_konten',
                label: `3. Bereitstellungsräume & Schadenskonten (${bereitstellungsraeume.length + schadenskonten.length})`,
                icon: Shield,
              },
              {
                id: 'befehle_organigramm',
                label: `4. 5-Punkte-Befehle & Organigramm (${incidentOrders.length})`,
                icon: GitBranch,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#070d1d] text-slate-300 border border-slate-800 hover:bg-[#111b33] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Feedback / Error banners */}
      {feedbackBanner && (
        <div className="px-4 py-3 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-medium flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            {feedbackBanner}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-emerald-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorBanner && (
        <div className="px-4 py-3 rounded-lg bg-red-950/60 border border-red-500/40 text-red-200 text-xs font-medium flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            {errorBanner}
          </span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-red-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading && commandPlans.length === 0 && commandStructures.length === 0 && (
        <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-8 text-center text-sm text-slate-400">
          FwDV-100-Führungsdaten werden geladen...
        </div>
      )}

      {/* =====================================================================
          TAB 1: FÜHRUNGSVORGANG (KREISLAUF + FÜHRUNGSSTUFE + 4A-1C-4E)
      ====================================================================== */}
      {subTab === 'kreislauf' && (
        <form onSubmit={handleSavePlan} className="space-y-6">
          {/* Interactive 5-Step FwDV 100 Cycle Stepper */}
          <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Führungskreislauf nach FwDV 100
                </h2>
                <p className="text-xs text-slate-400">
                  Aktuelle Phase im Führungsvorgang markieren – Kreislauf wiederholt sich laufend
                  durch Kontrolle & Rückkopplung
                </p>
              </div>
              <div className="text-xs font-mono-tabular text-sky-400">
                Aktive Phase: Schritt{' '}
                {FUEHRUNGSPHASEN.find((p) => p.id === currentPhase)?.step || 1} / 5
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {FUEHRUNGSPHASEN.map((phase) => {
                const active = currentPhase === phase.id;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => setCurrentPhase(phase.id)}
                    className={`p-3.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-[#070d1d] border-slate-800 text-slate-300 hover:bg-[#111b33]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-mono-tabular font-bold ${
                          active ? 'text-sky-300' : 'text-slate-500'
                        }`}
                      >
                        0{phase.step}
                      </span>
                      {phase.step < 5 && (
                        <ArrowRight className="w-3.5 h-3.5 text-slate-600 hidden sm:block" />
                      )}
                      {phase.step === 5 && (
                        <RefreshCw className="w-3.5 h-3.5 text-sky-400 hidden sm:block" />
                      )}
                    </div>
                    <div className="mt-1.5 text-xs font-bold">{phase.label}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                      {phase.shortDesc}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Führungsstufe & Führungsorganisation */}
          <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Führungsstufe & Führungsorganisation
                </h2>
                <p className="text-xs text-slate-400">
                  Skalierbar von Stufe A (Trupp/Gruppe) bis Stufe D (Stabsorganisation S1–S6)
                </p>
              </div>
              <input
                type="text"
                maxLength={140}
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                aria-label="Bezeichnung des Führungsvorgangs"
                className="px-3 py-1.5 text-xs font-medium border border-slate-700 rounded-lg bg-[#050914] text-slate-200 focus:outline-none focus:border-blue-500 sm:w-80"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {FUEHRUNGSSTUFEN.map((st) => {
                const selected = fuehrungsstufe === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setFuehrungsstufe(st.id)}
                    className={`p-3.5 rounded-lg border text-left transition-colors ${
                      selected
                        ? 'bg-amber-950/35 border-amber-500/70 text-white'
                        : 'bg-[#070d1d] border-slate-800 text-slate-300 hover:bg-[#111b33]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-sm font-bold font-mono-tabular ${
                          selected ? 'text-amber-400' : 'text-white'
                        }`}
                      >
                        {st.title}
                      </span>
                      <span className="text-[11px] text-slate-400">{st.subtitle}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-400 leading-snug">{st.orgHint}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Einsatzleiter (EL)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={einsatzleiter}
                  onChange={(e) => setEinsatzleiter(e.target.value)}
                  placeholder="Name / Dienstgrad Einsatzleiter"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Führungsassistent / Leiter FüSt (ab Stufe B)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={fuehrungsassistent}
                  onChange={(e) => setFuehrungsassistent(e.target.value)}
                  placeholder="Name / ELW-Besatzung"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {(fuehrungsstufe === 'C' || fuehrungsstufe === 'D') && (
              <div className="pt-4 border-t border-slate-800 space-y-3">
                <div className="text-xs font-semibold text-sky-400">
                  Sachgebiete der Führungsgruppe / des Führungsstabes (S1–S6)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[
                    {
                      label: 'S1 – Personal / Innerer Dienst',
                      val: s1Personal,
                      set: setS1Personal,
                      ph: 'Kräfteübersicht, Ablösung, Stärke',
                    },
                    {
                      label: 'S2 – Lage',
                      val: s2Lage,
                      set: setS2Lage,
                      ph: 'Lagekarte, Erkundung, Einsatztagebuch',
                    },
                    {
                      label: 'S3 – Einsatz',
                      val: s3Einsatz,
                      set: setS3Einsatz,
                      ph: 'Einsatzplanung, Abschnitte, Befehle',
                    },
                    {
                      label: 'S4 – Versorgung',
                      val: s4Versorgung,
                      set: setS4Versorgung,
                      ph: 'Löschmittel, Kraftstoff, Verpflegung, PA',
                    },
                    {
                      label: 'S5 – Presse- & Medienarbeit',
                      val: s5Presse,
                      set: setS5Presse,
                      ph: 'Warnung Bevölkerung, Medienkontakt',
                    },
                    {
                      label: 'S6 – Information & Kommunikation',
                      val: s6Iuk,
                      set: setS6Iuk,
                      ph: 'Funkkonzept DMO/TMO, Leitstelle, IT',
                    },
                  ].map((sg) => (
                    <div key={sg.label}>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        {sg.label}
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={sg.val}
                        onChange={(e) => sg.set(e.target.value)}
                        placeholder={sg.ph}
                        className="w-full px-3 py-2 text-xs border border-slate-700 rounded-lg bg-[#050914] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 4A-1C-4E Gefahrenmatrix & Lagefeststellung */}
          <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-white">
                1. Lagefeststellung & Gefahrenmatrix (4A – 1C – 4E)
              </h2>
              <p className="text-xs text-slate-400">
                Systematische Erkundung aller Gefahren der Einsatzstelle nach FwDV 100
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {GEFAHREN_MATRIX.map((g) => {
                const active = lageGefahren.includes(g.key);
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => toggleGefahr(g.key)}
                    className={`p-3 rounded-lg border text-left transition-colors flex items-start gap-3 ${
                      active
                        ? 'bg-red-950/50 border-red-500/70 text-white'
                        : 'bg-[#070d1d] border-slate-800 text-slate-300 hover:bg-[#111b33]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold font-mono-tabular shrink-0 ${
                        active ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {g.code}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{g.label}</div>
                      <div className="text-[11px] text-slate-400 leading-snug">{g.hint}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Schadenslage & betroffene Personen / Objekte
                </label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={lageSchaden}
                  onChange={(e) => setLageSchaden(e.target.value)}
                  placeholder="Schadensausmaß, vermisste/verletzte Personen, betroffene Gebäude oder Fahrzeuge..."
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Eigene Kräfte, Mittel & Wasserversorgung
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={lageKraefte}
                  onChange={(e) => setLageKraefte(e.target.value)}
                  placeholder="Eingetroffene Kräfte, Nachalarmierung, Hydranten / offenes Gewässer / Pendelverkehr..."
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Umfeld, Wetter, Windrichtung & Verkehrswege (A20 / B103 / Zufahrten)
              </label>
              <input
                type="text"
                maxLength={1000}
                value={lageUmfeld}
                onChange={(e) => setLageUmfeld(e.target.value)}
                placeholder="z. B. Wind aus West, enge Ortslage, Anfahrt nur aus Richtung Süd möglich"
                className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </section>

          {/* Beurteilung & Entschluss */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-white">2. Beurteilung der Lage</h2>
                <p className="text-xs text-slate-400">
                  Gefahren bewerten, Entwicklung prognostizieren & Möglichkeiten abwägen
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Erwartete Schadensentwicklung & akute Gefahren
                </label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={beurteilungEntwicklung}
                  onChange={(e) => setBeurteilungEntwicklung(e.target.value)}
                  placeholder="Ausbreitungstendenz, zeitkritische Menschenrettung, Gefährdung Nachbargebäude..."
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Handlungsmöglichkeiten & Kräfteabgleich
                </label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={beurteilungOptionen}
                  onChange={(e) => setBeurteilungOptionen(e.target.value)}
                  placeholder="Innen- vs. Außenangriff, Riegelstellung, Bedarf weiterer Züge / DLK / TLF..."
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-white">3. Entschluss</h2>
                <p className="text-xs text-slate-400">
                  Verbindliches taktisches Ziel und abgeleitete Maßnahmen festlegen
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Taktisches Ziel & Schwerpunktbildung
                </label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={entschlussZiel}
                  onChange={(e) => setEntschlussZiel(e.target.value)}
                  placeholder="z. B. 1. Menschenrettung OG Nord, 2. Riegelstellung zum Nachbargebäude, 3. Wasserversorgung..."
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Geplante Maßnahmen & Abschnittsgliederung
                </label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={entschlussMassnahmen}
                  onChange={(e) => setEntschlussMassnahmen(e.target.value)}
                  placeholder="Bildung EA 1 Brandbekämpfung, EA 2 Wasserversorgung, BR am Parkplatz Süd..."
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </section>

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b1224] border border-slate-800/90 rounded-xl p-4">
            <div className="text-xs text-slate-400">
              {existingPlan
                ? 'Führungsvorgang ist in Firestore gespeichert und für die ausgewählte Lage synchronisiert.'
                : 'Noch nicht gespeichert – speichern Sie den Führungsvorgang für die laufende Lage.'}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {activeIncident && (
                <button
                  type="button"
                  disabled={syncingToIncident}
                  onClick={() => void handleSyncPlanToIncident()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-100 bg-[#080e1d] border border-slate-700 hover:bg-[#121d38] disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  <ClipboardCheck className="w-4 h-4 text-sky-400" />
                  {syncingToIncident ? 'Wird übernommen...' : 'In Einsatznotiz dokumentieren'}
                </button>
              )}
              <button
                type="submit"
                disabled={savingPlan}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                {savingPlan ? 'Wird gespeichert...' : 'Führungsvorgang speichern'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* =====================================================================
          TAB 2: EINSATZABSCHNITTE (EA) & UNTERABSCHNITTE (UA)
      ====================================================================== */}
      {subTab === 'abschnitte' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Einsatzabschnitte (EA) & Unterabschnitte (UA)
              </h2>
              <p className="text-xs text-slate-400">
                Räumliche oder sachliche Gliederung nach FwDV 100 – direkt mit DV-102-Symbol auf
                die Lagekarte platzierbar
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openCreateStructure('abschnitt')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Einsatzabschnitt (EA) anlegen
              </button>
              <button
                type="button"
                onClick={() => openCreateStructure('unterabschnitt')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-100 bg-[#0b1224] border border-slate-700 hover:bg-[#121d38] rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-sky-400" />
                Unterabschnitt (UA) anlegen
              </button>
            </div>
          </div>

          {abschnitte.length === 0 && unterabschnitte.length === 0 ? (
            <div className="bg-[#0b1224] border border-slate-800 rounded-xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-lg bg-[#050914] border border-slate-800 flex items-center justify-center mx-auto">
                <TacticalSymbolSvg symbolType="EAL" size={34} />
              </div>
              <div className="text-sm font-semibold text-white">
                Noch keine Einsatzabschnitte angelegt
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Legen Sie z. B. „EA 1 – Brandbekämpfung“, „EA 2 – Wasserversorgung“ oder „EA 3 –
                Technische Hilfeleistung“ an und setzen Sie diese direkt auf die Lagekarte.
              </p>
              <button
                type="button"
                onClick={() => openCreateStructure('abschnitt')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Ersten Einsatzabschnitt anlegen
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {abschnitte.map((ea) => {
                const childUas = unterabschnitte.filter((u) => u.parentId === ea.id);
                const childSks = schadenskonten.filter((sk) => sk.parentId === ea.id);
                return (
                  <article
                    key={ea.id}
                    className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="shrink-0 p-1.5 rounded-lg bg-[#050914] border border-slate-800">
                          <TacticalSymbolSvg symbolType="EAL" size={34} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono-tabular font-bold text-amber-400">
                              {ea.code}
                            </span>
                            <span className={STRUCTURE_STATUS_META[ea.status].textClass}>
                              {STRUCTURE_STATUS_META[ea.status].label}
                            </span>
                            {ea.strength && (
                              <span className="font-mono-tabular text-slate-400">
                                Stärke {ea.strength}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-white truncate">{ea.name}</h3>
                          <div className="text-xs text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                            {ea.leader && (
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3 h-3 text-slate-500" />
                                EAL: {ea.leader}
                              </span>
                            )}
                            {ea.radioChannel && (
                              <span className="inline-flex items-center gap-1 font-mono-tabular text-sky-300">
                                <Radio className="w-3 h-3" />
                                {ea.radioChannel}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onPlaceStructureOnMap(ea)}
                          title="Auf Lagekarte platzieren"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 bg-[#070d1d] border border-slate-700 hover:bg-[#121d38] rounded-md whitespace-nowrap"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Auf Karte
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditStructure(ea)}
                          title="Bearbeiten"
                          className="p-1.5 text-slate-400 hover:text-white rounded-md"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteStructure(ea)}
                          title="Löschen"
                          className="p-1.5 text-slate-500 hover:text-red-400 rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {(ea.location || ea.mission) && (
                      <div className="space-y-1 text-xs text-slate-300 bg-[#070d1d] border border-slate-800/80 rounded-lg p-3">
                        {ea.location && (
                          <div className="text-slate-400">
                            <span className="font-semibold text-slate-300">Bereich:</span>{' '}
                            {ea.location}
                          </div>
                        )}
                        {ea.mission && <div className="leading-relaxed">{ea.mission}</div>}
                      </div>
                    )}

                    {/* Assigned Vehicles */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-slate-500" />
                        Zugeordnete Fahrzeuge ({ea.assignedVehicles.length})
                      </div>
                      {ea.assignedVehicles.length === 0 ? (
                        <div className="text-xs text-slate-500">
                          Keine Fahrzeuge zugeordnet (über Bearbeiten oder aus BR verlegen)
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {ea.assignedVehicles.map((v) => (
                            <span
                              key={v}
                              className="px-2 py-0.5 text-[11px] font-mono-tabular bg-[#070d1d] border border-slate-700/80 rounded text-slate-200"
                            >
                              {v}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Nested Unterabschnitte & Schadenskonten */}
                    {(childUas.length > 0 || childSks.length > 0) && (
                      <div className="pt-3 border-t border-slate-800/80 space-y-2">
                        {childUas.map((ua) => (
                          <div
                            key={ua.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#070d1d] border border-slate-800 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <TacticalSymbolSvg symbolType="UA" size={22} />
                              <span className="font-mono-tabular font-bold text-amber-300">
                                {ua.code}
                              </span>
                              <span className="text-slate-200 truncate">{ua.name}</span>
                              {ua.leader && (
                                <span className="text-slate-500 truncate">· {ua.leader}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onPlaceStructureOnMap(ua)}
                                className="p-1 text-sky-400 hover:text-sky-300"
                                title="UA auf Lagekarte setzen"
                              >
                                <MapPin className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditStructure(ua)}
                                className="p-1 text-slate-400 hover:text-white"
                                title="Bearbeiten"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteStructure(ua)}
                                className="p-1 text-slate-500 hover:text-red-400"
                                title="Löschen"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                        {childSks.map((sk) => (
                          <div
                            key={sk.id}
                            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-red-950/20 border border-red-900/40 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <TacticalSymbolSvg symbolType="SK" size={20} />
                              <span className="font-mono-tabular font-bold text-red-400">
                                {sk.code}
                              </span>
                              <span className="text-slate-200 truncate">{sk.name}</span>
                            </div>
                            <span className={STRUCTURE_STATUS_META[sk.status].textClass}>
                              {STRUCTURE_STATUS_META[sk.status].label}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}

              {/* Standalone Unterabschnitte without parent EA */}
              {unterabschnitte
                .filter((u) => !abschnitte.some((ea) => ea.id === u.parentId))
                .map((ua) => (
                  <article
                    key={ua.id}
                    className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="p-1.5 rounded-lg bg-[#050914] border border-slate-800">
                          <TacticalSymbolSvg symbolType="UA" size={32} />
                        </div>
                        <div>
                          <div className="text-xs font-mono-tabular font-bold text-amber-300">
                            {ua.code} · Direkt unter EL
                          </div>
                          <h3 className="text-base font-bold text-white">{ua.name}</h3>
                          <div className="text-xs text-slate-400">
                            {ua.leader && `UAL: ${ua.leader}`}{' '}
                            {ua.radioChannel && `· ${ua.radioChannel}`}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPlaceStructureOnMap(ua)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 bg-[#070d1d] border border-slate-700 hover:bg-[#121d38] rounded-md"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Auf Karte
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditStructure(ua)}
                          className="p-1.5 text-slate-400 hover:text-white"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteStructure(ua)}
                          className="p-1.5 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {ua.mission && <p className="text-xs text-slate-300">{ua.mission}</p>}
                  </article>
                ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: BEREITSTELLUNGSRÄUME (BR) & SCHADENSKONTEN (SK)
      ====================================================================== */}
      {subTab === 'raeume_konten' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          {/* Bereitstellungsräume */}
          <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TacticalSymbolSvg symbolType="BR" size={32} />
                <div>
                  <h2 className="text-base font-semibold text-white">Bereitstellungsräume (BR)</h2>
                  <p className="text-xs text-slate-400">
                    Sammel- & Reserveräume mit direkter Kräfteverlegung in Einsatzabschnitte
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openCreateStructure('bereitstellungsraum')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                BR anlegen
              </button>
            </div>

            {bereitstellungsraeume.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                <p>Noch kein Bereitstellungsraum für diese Einsatzlage eingerichtet.</p>
                <button
                  type="button"
                  onClick={() => openCreateStructure('bereitstellungsraum')}
                  className="text-sky-400 hover:text-sky-300 font-semibold"
                >
                  + Bereitstellungsraum einrichten
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {bereitstellungsraeume.map((br) => (
                  <div key={br.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono-tabular font-bold text-sky-400">{br.code}</span>
                          <span className={STRUCTURE_STATUS_META[br.status].textClass}>
                            {STRUCTURE_STATUS_META[br.status].label}
                          </span>
                          {br.capacity > 0 && (
                            <span className="font-mono-tabular text-slate-400">
                              Belegung {br.assignedVehicles.length} / {br.capacity} Fzg.
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-white">{br.name}</h3>
                        <div className="text-xs text-slate-400 flex flex-wrap gap-x-3 mt-0.5">
                          {br.location && <span>Standort: {br.location}</span>}
                          {br.leader && <span>Ltr. BR: {br.leader}</span>}
                          {br.radioChannel && (
                            <span className="font-mono-tabular text-sky-300">{br.radioChannel}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onPlaceStructureOnMap(br)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 bg-[#070d1d] border border-slate-700 hover:bg-[#121d38] rounded-md"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Auf Karte
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditStructure(br)}
                          className="p-1.5 text-slate-400 hover:text-white"
                          title="Bearbeiten"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteStructure(br)}
                          className="p-1.5 text-slate-500 hover:text-red-400"
                          title="Löschen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {br.mission && <p className="text-xs text-slate-300">{br.mission}</p>}

                    {/* Reserve Vehicles + 1-Click Dispatch into EA */}
                    <div className="space-y-2 bg-[#070d1d] border border-slate-800 rounded-lg p-3">
                      <div className="text-[11px] font-semibold text-slate-400">
                        Reservefahrzeuge im {br.code} ({br.assignedVehicles.length})
                      </div>
                      {br.assignedVehicles.length === 0 ? (
                        <div className="text-xs text-slate-500">
                          Derzeit keine Reservefahrzeuge im Bereitstellungsraum gemeldet.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {br.assignedVehicles.map((vLabel) => {
                            const key = `${br.id}::${vLabel}`;
                            const selectedEaId = transferSelection[key] || abschnitte[0]?.id || '';
                            const busy = transferringVehicleKey === key;
                            return (
                              <div
                                key={key}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#0b1224] border border-slate-800 rounded-md px-2.5 py-2"
                              >
                                <span className="font-mono-tabular font-semibold text-slate-100">
                                  {vLabel}
                                </span>
                                {abschnitte.length > 0 ? (
                                  <div className="flex items-center gap-1.5">
                                    <select
                                      value={selectedEaId}
                                      onChange={(e) =>
                                        setTransferSelection((prev) => ({
                                          ...prev,
                                          [key]: e.target.value,
                                        }))
                                      }
                                      className="px-2 py-1 text-[11px] border border-slate-700 rounded bg-[#050914] text-slate-200"
                                    >
                                      {abschnitte.map((ea) => (
                                        <option key={ea.id} value={ea.id}>
                                          → {ea.code} ({ea.name})
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      disabled={busy || !selectedEaId}
                                      onClick={() =>
                                        void handleTransferFromBrToEa(br, vLabel, selectedEaId)
                                      }
                                      className="px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded whitespace-nowrap"
                                    >
                                      {busy ? '...' : 'Verlegen'}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-500">
                                    Erst EA anlegen zum Verlegen
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Schadenskonten */}
          <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TacticalSymbolSvg symbolType="SK" size={32} />
                <div>
                  <h2 className="text-base font-semibold text-white">Schadenskonten (SK)</h2>
                  <p className="text-xs text-slate-400">
                    Priorisierte Einzelstellen & Flächenlagen-Abwicklung nach FwDV 100
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openCreateStructure('schadenskonto')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                SK anlegen
              </button>
            </div>

            {schadenskonten.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                <p>Noch keine Schadenskonten erfasst (ideal bei Unwetter-, Sturm- oder Flächenlagen).</p>
                <button
                  type="button"
                  onClick={() => openCreateStructure('schadenskonto')}
                  className="text-sky-400 hover:text-sky-300 font-semibold"
                >
                  + Erstes Schadenskonto erfassen
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {schadenskonten.map((sk) => {
                  const parentEa = abschnitte.find((ea) => ea.id === sk.parentId);
                  return (
                    <div key={sk.id} className="p-5 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono-tabular font-bold text-red-400">
                              {sk.code}
                            </span>
                            <span className={PRIORITY_META[sk.priority].textClass}>
                              {PRIORITY_META[sk.priority].label}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCycleStructureStatus(sk)}
                              className={`underline-offset-2 hover:underline ${STRUCTURE_STATUS_META[sk.status].textClass}`}
                              title="Klicken zum Statuswechsel"
                            >
                              {STRUCTURE_STATUS_META[sk.status].label}
                            </button>
                          </div>
                          <h3 className="text-sm font-bold text-white">{sk.name}</h3>
                          <div className="text-xs text-slate-400 flex flex-wrap gap-x-3 mt-0.5">
                            {sk.location && <span>Ort: {sk.location}</span>}
                            {parentEa && (
                              <span className="text-amber-300 font-medium">
                                Zuordnung: {parentEa.code}
                              </span>
                            )}
                            {sk.leader && <span>Führer: {sk.leader}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPlaceStructureOnMap(sk)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 bg-[#070d1d] border border-slate-700 hover:bg-[#121d38] rounded-md"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            Auf Karte
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditStructure(sk)}
                            className="p-1.5 text-slate-400 hover:text-white"
                            title="Bearbeiten"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteStructure(sk)}
                            className="p-1.5 text-slate-500 hover:text-red-400"
                            title="Löschen"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {sk.mission && <p className="text-xs text-slate-300">{sk.mission}</p>}

                      {sk.assignedVehicles.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {sk.assignedVehicles.map((v) => (
                            <span
                              key={v}
                              className="px-2 py-0.5 text-[11px] font-mono-tabular bg-[#070d1d] border border-slate-700/80 rounded text-slate-200"
                            >
                              {v}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 4: 5-PUNKTE-BEFEHLE & FwDV-100 ORGANIGRAMM
      ====================================================================== */}
      {subTab === 'befehle_organigramm' && (
        <div className="space-y-6">
          {/* Organigramm */}
          <section className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Einsatz-Organigramm (FwDV 100 / DV 102)
                </h2>
                <p className="text-xs text-slate-400">
                  Hierarchische Führungsstruktur aus Einsatzleitung, Sachgebieten, Abschnitten,
                  Schadenskonten und Bereitstellungsräumen
                </p>
              </div>
              <span className="text-xs font-mono-tabular text-amber-400 font-semibold">
                {currentStufeMeta.title} · {currentStufeMeta.subtitle}
              </span>
            </div>

            {/* Root EL Node */}
            <div className="flex flex-col items-center">
              <div className="w-full max-w-xl bg-[#070d1d] border border-amber-500/60 rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <TacticalSymbolSvg
                    symbolType={fuehrungsstufe === 'C' || fuehrungsstufe === 'D' ? 'FUE_ST' : 'EL'}
                    size={40}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-mono-tabular text-amber-400 font-bold">
                      EINSATZLEITUNG (EL) · STUFE {fuehrungsstufe}
                    </div>
                    <div className="text-sm font-bold text-white truncate">
                      {einsatzleiter || 'Noch nicht benannt'}
                    </div>
                    {fuehrungsassistent && (
                      <div className="text-xs text-slate-400 truncate">
                        Führungsassistent / FüSt: {fuehrungsassistent}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right text-xs font-mono-tabular text-slate-400 shrink-0">
                  <div>{abschnitte.length} EA</div>
                  <div>{bereitstellungsraeume.length} BR</div>
                </div>
              </div>

              {/* Staff Bar (S1-S6) if Stufe C/D or filled */}
              {(s1Personal || s2Lage || s3Einsatz || s4Versorgung || s5Presse || s6Iuk) && (
                <div className="mt-3 w-full max-w-4xl grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {[
                    { code: 'S1', name: s1Personal },
                    { code: 'S2', name: s2Lage },
                    { code: 'S3', name: s3Einsatz },
                    { code: 'S4', name: s4Versorgung },
                    { code: 'S5', name: s5Presse },
                    { code: 'S6', name: s6Iuk },
                  ].map((s) => (
                    <div
                      key={s.code}
                      className="px-2.5 py-2 rounded-lg bg-[#070d1d] border border-slate-800 text-xs"
                    >
                      <div className="font-mono-tabular font-bold text-sky-400">{s.code}</div>
                      <div className="text-slate-300 truncate">{s.name || '–'}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Connector */}
              {(abschnitte.length > 0 || bereitstellungsraeume.length > 0) && (
                <div className="w-px h-5 bg-slate-700" aria-hidden="true" />
              )}

              {/* Branches: Abschnitte + Bereitstellungsräume */}
              <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {abschnitte.map((ea) => {
                  const childUas = unterabschnitte.filter((u) => u.parentId === ea.id);
                  const childSks = schadenskonten.filter((sk) => sk.parentId === ea.id);
                  return (
                    <div
                      key={ea.id}
                      className="bg-[#070d1d] border border-slate-700/80 rounded-xl p-4 space-y-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <TacticalSymbolSvg symbolType="EAL" size={28} />
                        <div className="min-w-0">
                          <div className="text-xs font-mono-tabular font-bold text-amber-400">
                            {ea.code} {ea.radioChannel ? `· ${ea.radioChannel}` : ''}
                          </div>
                          <div className="text-sm font-semibold text-white truncate">{ea.name}</div>
                        </div>
                      </div>
                      <div className="text-xs text-slate-400">
                        EAL: {ea.leader || '–'} {ea.strength ? `· Stärke ${ea.strength}` : ''}
                      </div>
                      {ea.assignedVehicles.length > 0 && (
                        <div className="text-[11px] font-mono-tabular text-sky-300">
                          {ea.assignedVehicles.join(', ')}
                        </div>
                      )}
                      {(childUas.length > 0 || childSks.length > 0) && (
                        <div className="pt-2 border-t border-slate-800 space-y-1">
                          {childUas.map((ua) => (
                            <div
                              key={ua.id}
                              className="text-xs text-slate-300 flex items-center gap-1.5"
                            >
                              <span className="font-mono-tabular text-amber-300 font-semibold">
                                {ua.code}
                              </span>
                              <span className="truncate">{ua.name}</span>
                            </div>
                          ))}
                          {childSks.map((sk) => (
                            <div
                              key={sk.id}
                              className="text-xs text-slate-300 flex items-center gap-1.5"
                            >
                              <span className="font-mono-tabular text-red-400 font-semibold">
                                {sk.code}
                              </span>
                              <span className="truncate">{sk.name}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {bereitstellungsraeume.map((br) => (
                  <div
                    key={br.id}
                    className="bg-[#070d1d] border border-sky-700/50 rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <TacticalSymbolSvg symbolType="BR" size={28} />
                      <div className="min-w-0">
                        <div className="text-xs font-mono-tabular font-bold text-sky-400">
                          {br.code} · RESERVE
                        </div>
                        <div className="text-sm font-semibold text-white truncate">{br.name}</div>
                      </div>
                    </div>
                    <div className="text-xs text-slate-400">
                      Ltr.: {br.leader || '–'} · {br.assignedVehicles.length} Fzg. in Reserve
                    </div>
                    {br.assignedVehicles.length > 0 && (
                      <div className="text-[11px] font-mono-tabular text-slate-300">
                        {br.assignedVehicles.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 5-Punkte-Befehlsgebung & Befehlsbuch */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* 5-Point Form */}
            <form
              onSubmit={handleCreateOrder}
              className="lg:col-span-5 bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-3.5"
            >
              <div>
                <h2 className="text-base font-semibold text-white">
                  5-Punkte-Befehl nach FwDV 100
                </h2>
                <p className="text-xs text-slate-400">
                  Verbindliches Befehlsschema: Einheit – Auftrag – Mittel – Ziel – Weg
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  1. Einheit *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  list="fwdv-einheiten-suggestions"
                  value={ordEinheit}
                  onChange={(e) => setOrdEinheit(e.target.value)}
                  placeholder="z. B. Angriffstrupp HLF 20 / EA 1"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
                <datalist id="fwdv-einheiten-suggestions">
                  {abschnitte.map((ea) => (
                    <option key={ea.id} value={`${ea.code} – ${ea.name}`} />
                  ))}
                  {unterabschnitte.map((ua) => (
                    <option key={ua.id} value={`${ua.code} – ${ua.name}`} />
                  ))}
                  {boundVehicles.map((v) => (
                    <option
                      key={v.id}
                      value={v.callSign ? `${v.vehicleType} (${v.callSign})` : getVehiclePrimaryTitle(v)}
                    />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  2. Auftrag *
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={400}
                  value={ordAuftrag}
                  onChange={(e) => setOrdAuftrag(e.target.value)}
                  placeholder="z. B. zur Menschenrettung und Brandbekämpfung"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  3. Mittel
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={ordMittel}
                  onChange={(e) => setOrdMittel(e.target.value)}
                  placeholder="z. B. mit 1. C-Rohr, PA, Wärmebildkamera & Fluchthaube"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  4. Ziel
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={ordZiel}
                  onChange={(e) => setOrdZiel(e.target.value)}
                  placeholder="z. B. 1. Obergeschoss, Wohnung links"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  5. Weg
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={ordWeg}
                  onChange={(e) => setOrdWeg(e.target.value)}
                  placeholder="z. B. über den Haupteingang und das Treppenhaus – vor!"
                  className="w-full px-3 py-2 text-sm border border-slate-700 rounded-lg bg-[#050914] text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={savingOrder}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg"
              >
                <Send className="w-3.5 h-3.5" />
                {savingOrder ? 'Befehl wird dokumentiert...' : 'Befehl erteilen & dokumentieren'}
              </button>
            </form>

            {/* Befehlsbuch & Kontrolle / Rückkopplung */}
            <section className="lg:col-span-7 bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Befehlsbuch & Wirkungskontrolle
                  </h2>
                  <p className="text-xs text-slate-400">
                    Dokumentierte Einzelbefehle mit Status und Rückmeldung aus den Abschnitten
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-slate-400">
                  {incidentOrders.length} Befehle
                </span>
              </div>

              {incidentOrders.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Noch keine 5-Punkte-Befehle für diese Einsatzlage erteilt.
                </div>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {incidentOrders.map((ord) => (
                    <div key={ord.id} className="p-5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono-tabular text-slate-400">{ord.issuedAt}</span>
                          <span className="font-bold text-white">{ord.einheit}</span>
                          <span className={ORDER_STATUS_META[ord.status].textClass}>
                            · {ORDER_STATUS_META[ord.status].label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={ord.status}
                            onChange={(e) =>
                              void handleUpdateOrderStatus(
                                ord,
                                e.target.value as CommandOrderStatus
                              )
                            }
                            aria-label="Befehlsstatus ändern"
                            className="px-2 py-1 text-[11px] border border-slate-700 rounded bg-[#050914] text-slate-200"
                          >
                            <option value="erteilt">Erteilt</option>
                            <option value="in_ausfuehrung">In Ausführung</option>
                            <option value="erledigt">Erledigt</option>
                            <option value="korrektur">Korrektur nötig</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleDeleteOrder(ord.id)}
                            className="p-1 text-slate-500 hover:text-red-400"
                            title="Befehl löschen"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs bg-[#070d1d] border border-slate-800 rounded-lg p-3">
                        <div className="sm:col-span-2">
                          <span className="text-slate-400 font-semibold">Auftrag:</span>{' '}
                          <span className="text-slate-100">{ord.auftrag}</span>
                        </div>
                        {ord.mittel && (
                          <div>
                            <span className="text-slate-400 font-semibold">Mittel:</span>{' '}
                            <span className="text-slate-200">{ord.mittel}</span>
                          </div>
                        )}
                        {ord.ziel && (
                          <div>
                            <span className="text-slate-400 font-semibold">Ziel:</span>{' '}
                            <span className="text-slate-200">{ord.ziel}</span>
                          </div>
                        )}
                        {ord.weg && (
                          <div className="sm:col-span-2">
                            <span className="text-slate-400 font-semibold">Weg:</span>{' '}
                            <span className="text-slate-200">{ord.weg}</span>
                          </div>
                        )}
                      </div>

                      {/* Kontrolle / Rückmeldung */}
                      {editingFeedbackId === ord.id ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={400}
                            value={feedbackDraft}
                            onChange={(e) => setFeedbackDraft(e.target.value)}
                            placeholder="Rückmeldung / Kontrolle erfassen..."
                            className="flex-1 px-2.5 py-1.5 text-xs border border-slate-700 rounded bg-[#050914] text-white"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveOrderFeedback(ord.id)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded"
                          >
                            Speichern
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingFeedbackId(null)}
                            className="px-2 py-1.5 text-xs text-slate-400 hover:text-white"
                          >
                            Abbrechen
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="text-slate-400">
                            <span className="font-semibold text-slate-300">
                              Kontrolle / Rückmeldung:
                            </span>{' '}
                            {ord.feedback || 'Noch keine Rückmeldung erfasst'}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFeedbackId(ord.id);
                              setFeedbackDraft(ord.feedback || '');
                            }}
                            className="text-sky-400 hover:text-sky-300 font-medium whitespace-nowrap"
                          >
                            Rückmeldung bearbeiten
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {renderStructureModal()}
    </div>
  );
};
