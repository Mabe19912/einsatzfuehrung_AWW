import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  GripVertical,
  Printer,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  BrigadeId,
  FmsEntry,
  IncidentReport,
  TenantConfig,
  Vehicle,
  WorkScope,
} from '../types';
import { buildPopoutUrl, handlePopoutLinkDragStart } from '../lib/popoutWindow';

interface FueSkiDiagramProps {
  activeTenant: TenantConfig;
  activeBrigadeId: BrigadeId;
  workMode: WorkScope;
  selectedIncidentId: string;
  incidents: IncidentReport[];
  entries: FmsEntry[];
  vehicles: Vehicle[];
  practiceMode?: boolean;
  standaloneMode?: boolean;
  onSelectIncident?: (incidentId: string) => void;
  onCreateEntry: (
    payload: Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateEntry: (
    id: string,
    patch: Partial<Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

interface EaColumnDraft {
  header: string;
  alNr: string;
  name: string;
  aufgabe: string;
  rufgruppe: string;
  telefon: string;
  units: string[];
}

interface FacilityDraft {
  label: string;
  name: string;
  rufgruppe: string;
}

interface FueSkiBoardState {
  datum: string;
  seite: string;
  fachberater: string;
  eltrName: string;
  eltrRufgruppe: string;
  fuegrName: string;
  fuegrRufgruppe: string;
  columns: EaColumnDraft[];
  facilities: FacilityDraft[];
}

const UNIT_ROWS_PER_COLUMN = 8;

const DEFAULT_FACILITY_PLACEHOLDERS = [
  'Bereitstellungsraum (BR)',
  'Behandlungsplatz (BHP)',
  'Patientenablage',
  'HLP / Sammelplatz',
];

function todayGermanDate(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

function createEmptyBoard(): FueSkiBoardState {
  return {
    datum: todayGermanDate(),
    seite: '1',
    fachberater: '',
    eltrName: '',
    eltrRufgruppe: '',
    fuegrName: '',
    fuegrRufgruppe: '',
    columns: Array.from({ length: 5 }, (_, idx) => ({
      header: `EA ${idx + 1}`,
      alNr: `AL ${idx + 1}`,
      name: '',
      aufgabe: '',
      rufgruppe: '',
      telefon: '',
      units: Array.from({ length: UNIT_ROWS_PER_COLUMN }, () => ''),
    })),
    facilities: Array.from({ length: 4 }, () => ({
      label: '',
      name: '',
      rufgruppe: '',
    })),
  };
}

function parseUnitLines(notes: string): string[] {
  const raw = (notes || '').split('\n');
  return Array.from({ length: UNIT_ROWS_PER_COLUMN }, (_, idx) => raw[idx] || '');
}

function hydrateBoardFromEntries(entries: FmsEntry[]): FueSkiBoardState {
  const board = createEmptyBoard();
  const byCode = new Map<string, FmsEntry>();
  for (const e of entries) {
    if (e.sheetType === 'fueski_slot' && e.code) {
      byCode.set(e.code, e);
    }
  }

  const meta = byCode.get('fueski:meta');
  if (meta) {
    if (meta.subtitle) board.datum = meta.subtitle;
    if (meta.category) board.seite = meta.category;
    board.fachberater = meta.notes || '';
  }

  const eltr = byCode.get('fueski:eltr');
  if (eltr) {
    board.eltrName = eltr.title || '';
    board.eltrRufgruppe = eltr.radioChannel || '';
  }

  const fuegr = byCode.get('fueski:fuegr');
  if (fuegr) {
    board.fuegrName = fuegr.title || '';
    board.fuegrRufgruppe = fuegr.radioChannel || '';
  }

  for (let i = 0; i < 5; i++) {
    const colEntry = byCode.get(`fueski:ea${i + 1}`);
    if (colEntry) {
      board.columns[i] = {
        header: colEntry.subtitle || `EA ${i + 1}`,
        alNr: colEntry.category || `AL ${i + 1}`,
        name: colEntry.title || '',
        aufgabe: colEntry.assignedTo || '',
        rufgruppe: colEntry.radioChannel || '',
        telefon: colEntry.phone || '',
        units: parseUnitLines(colEntry.notes || ''),
      };
    }
  }

  for (let i = 0; i < 4; i++) {
    const facEntry = byCode.get(`fueski:platz${i + 1}`);
    if (facEntry) {
      board.facilities[i] = {
        label: facEntry.subtitle || '',
        name: facEntry.title || '',
        rufgruppe: facEntry.radioChannel || '',
      };
    }
  }

  return board;
}

const FUESKI_SYNC_CHANNEL = 'warnow_west_fueski_sync_v1';

export const FueSkiDiagram: React.FC<FueSkiDiagramProps> = ({
  activeTenant,
  activeBrigadeId,
  workMode,
  selectedIncidentId,
  incidents,
  entries,
  vehicles,
  practiceMode = false,
  standaloneMode = false,
  onSelectIncident,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
}) => {
  const scopedFueskiEntries = useMemo(() => {
    return entries.filter((e) => {
      if (e.sheetType !== 'fueski_slot') return false;
      if (!selectedIncidentId) return true;
      return !e.incidentId || e.incidentId === selectedIncidentId;
    });
  }, [entries, selectedIncidentId]);

  const legacyEntries = useMemo(
    () => scopedFueskiEntries.filter((e) => !e.code?.startsWith('fueski:')),
    [scopedFueskiEntries]
  );

  const entryMapByCode = useMemo(() => {
    const map = new Map<string, FmsEntry>();
    for (const e of scopedFueskiEntries) {
      if (e.code?.startsWith('fueski:')) {
        map.set(e.code, e);
      }
    }
    return map;
  }, [scopedFueskiEntries]);

  const [board, setBoard] = useState<FueSkiBoardState>(() =>
    hydrateBoardFromEntries(scopedFueskiEntries)
  );
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [copiedLink, setCopiedLink] = useState(false);

  const dirtySlotsRef = useRef<Set<string>>(new Set());
  const saveTimerRef = useRef<number | null>(null);
  const boardRef = useRef<FueSkiBoardState>(board);
  const entryMapRef = useRef<Map<string, FmsEntry>>(entryMapByCode);

  boardRef.current = board;
  entryMapRef.current = entryMapByCode;

  // Hydrate when remote Firestore entries or incident filter change (without overwriting unsaved local edits)
  useEffect(() => {
    if (dirtySlotsRef.current.size > 0) return;
    setBoard(hydrateBoardFromEntries(scopedFueskiEntries));
  }, [scopedFueskiEntries, selectedIncidentId]);

  // Instant cross-window BroadcastChannel sync between main app and popped-out browser window
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(FUESKI_SYNC_CHANNEL);
    bc.onmessage = (ev) => {
      const msg = ev.data as { tenantId?: string; incidentId?: string; board?: FueSkiBoardState };
      if (
        msg &&
        msg.tenantId === activeTenant.id &&
        (msg.incidentId || '') === (selectedIncidentId || '') &&
        msg.board &&
        dirtySlotsRef.current.size === 0
      ) {
        setBoard(msg.board);
      }
    };
    return () => bc.close();
  }, [activeTenant.id, selectedIncidentId]);

  const broadcastDraft = useCallback(
    (nextBoard: FueSkiBoardState) => {
      if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
      try {
        const bc = new BroadcastChannel(FUESKI_SYNC_CHANNEL);
        bc.postMessage({
          tenantId: activeTenant.id,
          incidentId: selectedIncidentId || '',
          board: nextBoard,
        });
        bc.close();
      } catch {
        // Ignore broadcast restrictions
      }
    },
    [activeTenant.id, selectedIncidentId]
  );

  const buildPayloadForSlot = useCallback(
    (
      slotCode: string,
      currentBoard: FueSkiBoardState
    ): Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'> => {
      const base: Omit<FmsEntry, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'> = {
        tenantId: activeTenant.id,
        brigadeId: activeBrigadeId,
        scope: workMode,
        incidentId: selectedIncidentId,
        sheetType: 'fueski_slot',
        sortOrder: 0,
        timeLabel: '',
        originalTimeLabel: '',
        isBackdated: false,
        priority: '',
        status: 'aktiv',
        code: slotCode,
        orgType: 'F',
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
      };

      if (slotCode === 'fueski:meta') {
        return {
          ...base,
          sortOrder: 1,
          title: 'Führungsskizze Kopfdaten',
          subtitle: currentBoard.datum.slice(0, 60),
          category: currentBoard.seite.slice(0, 20),
          notes: currentBoard.fachberater.slice(0, 1400),
        };
      }
      if (slotCode === 'fueski:eltr') {
        return {
          ...base,
          sortOrder: 2,
          title: currentBoard.eltrName.slice(0, 160),
          radioChannel: currentBoard.eltrRufgruppe.slice(0, 60),
          category: 'ELtr',
        };
      }
      if (slotCode === 'fueski:fuegr') {
        return {
          ...base,
          sortOrder: 3,
          title: currentBoard.fuegrName.slice(0, 160),
          radioChannel: currentBoard.fuegrRufgruppe.slice(0, 60),
          category: 'FüGr',
        };
      }
      if (slotCode.startsWith('fueski:ea')) {
        const idx = Number(slotCode.replace('fueski:ea', '')) - 1;
        const col = currentBoard.columns[idx] || createEmptyBoard().columns[0];
        return {
          ...base,
          sortOrder: 10 + idx,
          subtitle: col.header.slice(0, 100),
          category: col.alNr.slice(0, 30),
          title: col.name.slice(0, 160),
          assignedTo: col.aufgabe.slice(0, 160),
          radioChannel: col.rufgruppe.slice(0, 60),
          phone: col.telefon.slice(0, 60),
          notes: col.units.join('\n').slice(0, 1450),
        };
      }
      if (slotCode.startsWith('fueski:platz')) {
        const idx = Number(slotCode.replace('fueski:platz', '')) - 1;
        const fac = currentBoard.facilities[idx] || { label: '', name: '', rufgruppe: '' };
        return {
          ...base,
          sortOrder: 20 + idx,
          subtitle: fac.label.slice(0, 120),
          title: fac.name.slice(0, 160),
          radioChannel: fac.rufgruppe.slice(0, 60),
          category: 'Sammelstelle',
        };
      }
      return base;
    },
    [activeTenant.id, activeBrigadeId, workMode, selectedIncidentId]
  );

  const flushPendingSaves = useCallback(async () => {
    const slots = Array.from(dirtySlotsRef.current);
    if (slots.length === 0) return;
    dirtySlotsRef.current.clear();
    setSaveState('saving');

    try {
      const snapshotBoard = boardRef.current;
      const currentMap = entryMapRef.current;
      for (const slotCode of slots) {
        const payload = buildPayloadForSlot(slotCode, snapshotBoard);
        const existing = currentMap.get(slotCode);
        if (existing) {
          await onUpdateEntry(existing.id, {
            title: payload.title,
            subtitle: payload.subtitle,
            category: payload.category,
            assignedTo: payload.assignedTo,
            radioChannel: payload.radioChannel,
            phone: payload.phone,
            notes: payload.notes,
          });
        } else {
          await onCreateEntry(payload);
        }
      }
      setSaveState('saved');
    } catch {
      setSaveState('idle');
    }
  }, [buildPayloadForSlot, onCreateEntry, onUpdateEntry]);

  const scheduleSlotSave = useCallback(
    (slotCode: string, nextBoard: FueSkiBoardState) => {
      dirtySlotsRef.current.add(slotCode);
      broadcastDraft(nextBoard);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushPendingSaves();
      }, 650);
    },
    [broadcastDraft, flushPendingSaves]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const updateMeta = (patch: Partial<Pick<FueSkiBoardState, 'datum' | 'seite' | 'fachberater'>>) => {
    setBoard((prev) => {
      const next = { ...prev, ...patch };
      scheduleSlotSave('fueski:meta', next);
      return next;
    });
  };

  const updateEltr = (patch: Partial<Pick<FueSkiBoardState, 'eltrName' | 'eltrRufgruppe'>>) => {
    setBoard((prev) => {
      const next = { ...prev, ...patch };
      scheduleSlotSave('fueski:eltr', next);
      return next;
    });
  };

  const updateFuegr = (patch: Partial<Pick<FueSkiBoardState, 'fuegrName' | 'fuegrRufgruppe'>>) => {
    setBoard((prev) => {
      const next = { ...prev, ...patch };
      scheduleSlotSave('fueski:fuegr', next);
      return next;
    });
  };

  const updateColumn = (colIdx: number, patch: Partial<EaColumnDraft>) => {
    setBoard((prev) => {
      const nextCols = prev.columns.map((c, i) => (i === colIdx ? { ...c, ...patch } : c));
      const next = { ...prev, columns: nextCols };
      scheduleSlotSave(`fueski:ea${colIdx + 1}`, next);
      return next;
    });
  };

  const updateColumnUnit = (colIdx: number, rowIdx: number, val: string) => {
    setBoard((prev) => {
      const nextCols = prev.columns.map((c, i) => {
        if (i !== colIdx) return c;
        const nextUnits = c.units.map((u, r) => (r === rowIdx ? val : u));
        return { ...c, units: nextUnits };
      });
      const next = { ...prev, columns: nextCols };
      scheduleSlotSave(`fueski:ea${colIdx + 1}`, next);
      return next;
    });
  };

  const quickAssignVehicleToColumn = (colIdx: number, vehicleLabel: string) => {
    if (!vehicleLabel) return;
    setBoard((prev) => {
      const col = prev.columns[colIdx];
      const emptyIdx = col.units.findIndex((u) => !u.trim());
      const targetIdx = emptyIdx >= 0 ? emptyIdx : col.units.length - 1;
      const nextUnits = col.units.map((u, idx) => (idx === targetIdx ? vehicleLabel : u));
      const nextCols = prev.columns.map((c, i) =>
        i === colIdx ? { ...c, units: nextUnits } : c
      );
      const next = { ...prev, columns: nextCols };
      scheduleSlotSave(`fueski:ea${colIdx + 1}`, next);
      return next;
    });
  };

  const updateFacility = (facIdx: number, patch: Partial<FacilityDraft>) => {
    setBoard((prev) => {
      const nextFacilities = prev.facilities.map((f, i) =>
        i === facIdx ? { ...f, ...patch } : f
      );
      const next = { ...prev, facilities: nextFacilities };
      scheduleSlotSave(`fueski:platz${facIdx + 1}`, next);
      return next;
    });
  };

  const handleResetSheet = async () => {
    const empty = createEmptyBoard();
    setBoard(empty);
    broadcastDraft(empty);
    const allCodes = [
      'fueski:meta',
      'fueski:eltr',
      'fueski:fuegr',
      'fueski:ea1',
      'fueski:ea2',
      'fueski:ea3',
      'fueski:ea4',
      'fueski:ea5',
      'fueski:platz1',
      'fueski:platz2',
      'fueski:platz3',
      'fueski:platz4',
    ];
    for (const c of allCodes) {
      if (entryMapByCode.has(c)) {
        dirtySlotsRef.current.add(c);
      }
    }
    await flushPendingSaves();
  };

  const popoutUrl = useMemo(
    () =>
      buildPopoutUrl({
        mode: 'fueski',
        tenantId: activeTenant.id,
        practiceMode,
        incidentId: selectedIncidentId || undefined,
      }),
    [activeTenant.id, practiceMode, selectedIncidentId]
  );

  const handleCopyPopoutLink = async () => {
    try {
      await navigator.clipboard.writeText(popoutUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const vehicleSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const v of vehicles) {
      const label = v.callSign ? `${v.vehicleType} (${v.callSign})` : v.vehicleType;
      if (label && !seen.has(label)) {
        seen.add(label);
        list.push(label);
      }
      if (list.length >= 60) break;
    }
    return list;
  }, [vehicles]);

  const inlineInput =
    'w-full bg-transparent text-slate-100 placeholder:text-slate-600 focus:outline-none focus:bg-sky-500/10 rounded px-1.5 py-0.5 transition-colors';

  return (
    <div className="space-y-4">
      {/* Compact Action Strip (hidden on print) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-2.5 bg-[#0b1224] border border-slate-800/90 rounded-xl px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
          <span className="font-semibold text-white">Führungsskizze (FüSki)</span>
          <span aria-hidden="true">·</span>
          <span>Direkt in die Felder klicken zum Ausfüllen</span>
          {saveState === 'saving' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-sky-400 font-medium">Speichert...</span>
            </>
          )}
          {saveState === 'saved' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-medium">Live synchronisiert</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {standaloneMode && onSelectIncident && (
            <select
              value={selectedIncidentId}
              onChange={(e) => onSelectIncident(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-700/90 rounded-lg bg-[#070d1d] text-slate-100 max-w-[220px]"
            >
              <option value="">Alle Einsätze (Gesamt)</option>
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.incidentNumber}: {inc.title.slice(0, 26)}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => void flushPendingSaves()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#080e1d] border border-slate-700/90 text-slate-200 hover:bg-[#121d38] transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-sky-400" />
            Speichern
          </button>

          {!standaloneMode && (
            <>
              <a
                href={popoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                draggable={true}
                onDragStart={(e) =>
                  handlePopoutLinkDragStart(e, popoutUrl, `Führungsskizze · ${activeTenant.shortName}`)
                }
                title="Klicken zum Öffnen in eigenem Browser-Fenster/Tab oder direkt in ein anderes Browser-Fenster bzw. auf den 2. Monitor ziehen"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap cursor-grab active:cursor-grabbing"
              >
                <GripVertical className="w-3.5 h-3.5 text-sky-200" />
                <ExternalLink className="w-3.5 h-3.5" />
                Extra Browser-Fenster
              </a>
              <button
                type="button"
                onClick={() => void handleCopyPopoutLink()}
                title="Direktlink für ein anderes Browser-Fenster kopieren"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#080e1d] border border-slate-700/90 text-slate-300 hover:text-white hover:bg-[#121d38] transition-colors whitespace-nowrap"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Kopiert
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                    Link
                  </>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#080e1d] border border-slate-700/90 text-slate-200 hover:bg-[#121d38] transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 text-slate-300" />
            Drucken
          </button>

          <button
            type="button"
            onClick={() => void handleResetSheet()}
            title="Alle Felder der Führungsskizze leeren"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#080e1d] border border-slate-800 text-slate-400 hover:text-red-300 hover:border-red-500/40 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Leeren
          </button>
        </div>
      </div>

      {/* Main Tactical FüSki Sheet Canvas (horizontal scroll safeguard for smaller screens) */}
      <div className="bg-[#080e1d] border border-slate-800/95 rounded-xl p-4 sm:p-6 overflow-x-auto print:bg-white print:text-slate-900 print:border-slate-300">
        <div className="min-w-[1120px] space-y-2">
          {/* =============================================================== */}
          {/* ROW 1: Datum | Fachberater / Verbindungspersonal | Seite        */}
          {/* =============================================================== */}
          <div className="grid grid-cols-[180px_1fr_180px] gap-4 items-start">
            {/* Datum */}
            <div className="flex items-stretch border border-slate-700/90 rounded-lg overflow-hidden bg-[#0b1326]">
              <span className="px-2.5 py-2 text-xs font-semibold text-slate-200 border-r border-slate-700/90 flex items-center shrink-0">
                Datum:
              </span>
              <input
                type="text"
                value={board.datum}
                onChange={(e) => updateMeta({ datum: e.target.value })}
                onBlur={() => void flushPendingSaves()}
                placeholder="TT.MM.JJJJ"
                className="w-full px-2.5 py-2 text-xs font-mono-tabular bg-sky-950/50 text-sky-100 placeholder:text-slate-500 focus:outline-none focus:bg-sky-900/50"
              />
            </div>

            {/* Fachberater / Verbindungspersonal */}
            <div className="max-w-[460px] w-full mx-auto">
              <div className="text-center text-xs font-bold tracking-tight text-slate-200 mb-1.5">
                Fachberater / Verbindungspersonal
              </div>
              <textarea
                rows={2}
                value={board.fachberater}
                onChange={(e) => updateMeta({ fachberater: e.target.value })}
                onBlur={() => void flushPendingSaves()}
                placeholder="Fachberater (z. B. THW, Polizei, Energie, Werkfeuerwehr) & Verbindungspersonal..."
                className="w-full px-3 py-2 text-xs bg-[#0b1326] border border-slate-600/90 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-none leading-relaxed"
              />
            </div>

            {/* Seite */}
            <div className="flex items-stretch border border-slate-700/90 rounded-lg overflow-hidden bg-[#0b1326] justify-self-end w-[140px]">
              <span className="px-2.5 py-2 text-xs font-semibold text-slate-200 border-r border-slate-700/90 flex items-center shrink-0">
                Seite:
              </span>
              <input
                type="text"
                value={board.seite}
                onChange={(e) => updateMeta({ seite: e.target.value })}
                onBlur={() => void flushPendingSaves()}
                placeholder="1"
                className="w-full px-2.5 py-2 text-xs font-mono-tabular text-center bg-sky-950/50 text-sky-100 placeholder:text-slate-500 focus:outline-none focus:bg-sky-900/50"
              />
            </div>
          </div>

          {/* =============================================================== */}
          {/* ROW 2 + 3: Tactical Diagram Grid (Left: ELtr + 5 EAs | Right: Sammelstelle/Plätze) */}
          {/* =============================================================== */}
          <div className="grid grid-cols-[1fr_290px] gap-0 pt-2">
            {/* LEFT SECTION: ELtr -> FüGr + 5 Einsatzabschnitte */}
            <div className="flex flex-col">
              {/* Upper Command Bar: ELtr Diamond + Horizontal Link + FüGr Box + Right Rail */}
              <div className="relative flex flex-col items-center">
                {/* Command Row: ELtr Diamond centered, FüGr to its right, rail continuing to Sammelstelle */}
                <div className="w-full grid grid-cols-5 items-center relative">
                  {/* Left spacer columns 1-2 */}
                  <div className="col-span-2" />

                  {/* Column 3: Official DV 102 ELtr Diamond */}
                  <div className="relative flex justify-center items-center py-2">
                    <div className="relative w-16 h-16 flex items-center justify-center z-10">
                      <svg
                        viewBox="0 0 80 80"
                        className="w-16 h-16 drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
                        aria-hidden="true"
                      >
                        {/* Diamond body */}
                        <polygon
                          points="40,4 76,40 40,76 4,40"
                          className="fill-[#0d1830] stroke-sky-400"
                          strokeWidth="2.4"
                        />
                        {/* Filled top peak (DV 102 Führungszeichen) */}
                        <polygon points="40,4 52,16 28,16" className="fill-sky-400" />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold tracking-tight text-white">
                        ELtr
                      </span>
                    </div>

                    {/* Horizontal connector line from ELtr right tip to FüGr */}
                    <div
                      aria-hidden="true"
                      className="absolute left-[calc(50%+30px)] right-0 top-1/2 -translate-y-1/2 h-[2px] bg-slate-500/85"
                    />
                  </div>

                  {/* Column 4-5: FüGr Tactical Box + Rail continuing to right column */}
                  <div className="col-span-2 relative flex items-center pl-4">
                    {/* Incoming horizontal connector line */}
                    <div
                      aria-hidden="true"
                      className="absolute left-0 w-4 top-1/2 -translate-y-1/2 h-[2px] bg-slate-500/85"
                    />

                    {/* Official DV 102 FüGr Box (thick top leadership bar) */}
                    <div className="relative z-10 w-[164px] bg-[#0d1830] border border-sky-400/80 border-t-[6px] border-t-sky-400 rounded-md overflow-hidden shadow-md">
                      <div className="px-2 pt-1 pb-0.5 text-center text-xs font-extrabold text-white tracking-wide">
                        FüGr
                      </div>
                      <div className="grid grid-cols-[1.2fr_1fr] border-t border-dashed border-slate-700 text-[11px]">
                        <input
                          type="text"
                          value={board.fuegrName}
                          onChange={(e) => updateFuegr({ fuegrName: e.target.value })}
                          onBlur={() => void flushPendingSaves()}
                          placeholder="Leitung"
                          className={`${inlineInput} text-[11px] py-1 border-r border-dashed border-slate-700 rounded-none`}
                        />
                        <input
                          type="text"
                          value={board.fuegrRufgruppe}
                          onChange={(e) => updateFuegr({ fuegrRufgruppe: e.target.value })}
                          onBlur={() => void flushPendingSaves()}
                          placeholder="Rufgr."
                          className={`${inlineInput} text-[11px] font-mono-tabular py-1 rounded-none text-amber-200`}
                        />
                      </div>
                    </div>

                    {/* Continuing horizontal rail to Sammelstelle / Plätze */}
                    <div
                      aria-hidden="true"
                      className="flex-1 h-[2px] bg-slate-500/85"
                    />
                  </div>
                </div>

                {/* Directly below ELtr Diamond: Split Box (ELtr Name | Rufgruppe) */}
                <div className="relative flex items-center justify-center mt-1">
                  <div className="w-[340px] grid grid-cols-[1.5fr_1fr] border border-slate-600/90 rounded-lg bg-[#0b1326] overflow-hidden">
                    <input
                      type="text"
                      value={board.eltrName}
                      onChange={(e) => updateEltr({ eltrName: e.target.value })}
                      onBlur={() => void flushPendingSaves()}
                      placeholder="Name Einsatzleiter (ELtr)"
                      className="px-3 py-2 text-xs font-medium bg-transparent text-white placeholder:text-slate-500 border-r border-dashed border-slate-600 focus:outline-none focus:bg-sky-500/10"
                    />
                    <input
                      type="text"
                      value={board.eltrRufgruppe}
                      onChange={(e) => updateEltr({ eltrRufgruppe: e.target.value })}
                      onBlur={() => void flushPendingSaves()}
                      placeholder="z. B. 312 F"
                      className="px-3 py-2 text-xs font-mono-tabular bg-transparent text-amber-200 placeholder:text-slate-500 focus:outline-none focus:bg-sky-500/10"
                    />
                  </div>
                  <span className="ml-2.5 text-xs font-semibold text-slate-300 whitespace-nowrap">
                    Rufgruppe
                  </span>
                </div>

                {/* Orthogonal Command Tree Connector from ELtr Box to all 5 EA Columns */}
                <div className="w-full h-9 relative" aria-hidden="true">
                  {/* Vertical trunk down from ELtr */}
                  <div className="absolute left-1/2 -translate-x-1/2 top-0 h-4 w-[2px] bg-slate-500/85" />
                  {/* Horizontal bus spanning center of col 1 (10%) to center of col 5 (90%) */}
                  <div className="absolute left-[10%] right-[10%] top-4 h-[2px] bg-slate-500/85" />
                  {/* 5 vertical drops to each EA column */}
                  {[10, 30, 50, 70, 90].map((pct) => (
                    <div
                      key={pct}
                      style={{ left: `${pct}%` }}
                      className="absolute -translate-x-1/2 top-4 h-5 w-[2px] bg-slate-500/85"
                    />
                  ))}
                </div>
              </div>

              {/* 5 Parallel Einsatzabschnitt (EA) Columns */}
              <div className="grid grid-cols-5">
                {board.columns.map((col, colIdx) => {
                  const isLastCol = colIdx === 4;
                  return (
                    <div
                      key={colIdx}
                      className={`px-2.5 pb-2 flex flex-col ${
                        !isLastCol ? 'border-r border-slate-700/80' : ''
                      }`}
                    >
                      {/* Top Shaded Abschnitt Header Strip */}
                      <input
                        type="text"
                        value={col.header}
                        onChange={(e) => updateColumn(colIdx, { header: e.target.value })}
                        onBlur={() => void flushPendingSaves()}
                        placeholder={`EA ${colIdx + 1}`}
                        className="w-full px-2 py-1.5 text-xs font-bold text-center bg-sky-950/60 border border-sky-500/35 rounded-md text-sky-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                      />

                      {/* Tactical AL Diamond */}
                      <div className="relative flex items-center justify-center py-3">
                        <div className="relative w-14 h-14 flex items-center justify-center">
                          <svg
                            viewBox="0 0 80 80"
                            className="w-14 h-14"
                            aria-hidden="true"
                          >
                            <polygon
                              points="40,4 76,40 40,76 4,40"
                              className="fill-[#0c162c] stroke-slate-400"
                              strokeWidth="2.2"
                            />
                            <polygon points="40,4 52,16 28,16" className="fill-sky-400" />
                          </svg>
                          <input
                            type="text"
                            value={col.alNr}
                            onChange={(e) => updateColumn(colIdx, { alNr: e.target.value })}
                            onBlur={() => void flushPendingSaves()}
                            aria-label={`Abschnittsleiter Nummer Spalte ${colIdx + 1}`}
                            placeholder={`AL ${colIdx + 1}`}
                            className="absolute inset-x-2 text-center bg-transparent text-[11px] font-bold font-mono-tabular text-white placeholder:text-slate-500 focus:outline-none"
                          />
                        </div>
                        {isLastCol && (
                          <span className="absolute right-0 text-[11px] font-semibold text-slate-400 pointer-events-none">
                            AL Nr.
                          </span>
                        )}
                      </div>

                      {/* Name Box */}
                      <div className="mb-2">
                        <div className="text-[10px] font-medium text-slate-500 mb-0.5 flex items-center justify-between">
                          <span>Name</span>
                        </div>
                        <input
                          type="text"
                          value={col.name}
                          onChange={(e) => updateColumn(colIdx, { name: e.target.value })}
                          onBlur={() => void flushPendingSaves()}
                          placeholder="Name Abschnittsleiter"
                          className="w-full px-2 py-1.5 text-xs font-medium bg-[#0b1326] border border-slate-600/90 rounded-md text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                        />
                      </div>

                      {/* 3-Row Stacked Box: Aufgabe (shaded) / Rufgruppe / Telefon Nr. */}
                      <div className="border border-slate-600/90 rounded-md overflow-hidden bg-[#0b1326] mb-3">
                        <div className="bg-sky-950/45 border-b border-dashed border-slate-700 px-2 py-1">
                          <div className="text-[10px] text-sky-300/80 font-medium">Aufgabe</div>
                          <input
                            type="text"
                            value={col.aufgabe}
                            onChange={(e) => updateColumn(colIdx, { aufgabe: e.target.value })}
                            onBlur={() => void flushPendingSaves()}
                            placeholder="Einsatzauftrag..."
                            className={`${inlineInput} text-xs px-0 py-0.5`}
                          />
                        </div>
                        <div className="border-b border-dashed border-slate-700 px-2 py-1">
                          <div className="text-[10px] text-slate-500 font-medium">Rufgruppe</div>
                          <input
                            type="text"
                            value={col.rufgruppe}
                            onChange={(e) => updateColumn(colIdx, { rufgruppe: e.target.value })}
                            onBlur={() => void flushPendingSaves()}
                            placeholder="DMO / TMO"
                            className={`${inlineInput} text-xs font-mono-tabular text-amber-200 px-0 py-0.5`}
                          />
                        </div>
                        <div className="px-2 py-1">
                          <div className="text-[10px] text-slate-500 font-medium">Telefon Nr.</div>
                          <input
                            type="text"
                            value={col.telefon}
                            onChange={(e) => updateColumn(colIdx, { telefon: e.target.value })}
                            onBlur={() => void flushPendingSaves()}
                            placeholder="017..."
                            className={`${inlineInput} text-xs font-mono-tabular px-0 py-0.5`}
                          />
                        </div>
                      </div>

                      {/* Unterstellte Einheiten / Kräfte (alternating shaded pairs like original sheet) */}
                      <div className="space-y-1 flex-1">
                        {col.units.map((unitText, rowIdx) => {
                          const shadedGroup = Math.floor(rowIdx / 2) % 2 === 0;
                          return (
                            <input
                              key={rowIdx}
                              type="text"
                              value={unitText}
                              onChange={(e) =>
                                updateColumnUnit(colIdx, rowIdx, e.target.value)
                              }
                              onBlur={() => void flushPendingSaves()}
                              placeholder={rowIdx === 0 ? 'Fahrzeug / Einheit...' : ''}
                              className={`w-full px-2 py-1.5 text-xs font-mono-tabular border-b border-slate-700/90 focus:outline-none focus:border-sky-400 transition-colors ${
                                shadedGroup
                                  ? 'bg-sky-950/35 text-slate-100 placeholder:text-slate-600 rounded-t-sm'
                                  : 'bg-transparent text-slate-200 placeholder:text-slate-700'
                              }`}
                            />
                          );
                        })}
                      </div>

                      {/* Quick Vehicle / BOS Unit Picker (hidden on print) */}
                      {vehicleSuggestions.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            quickAssignVehicleToColumn(colIdx, e.target.value);
                            e.currentTarget.value = '';
                          }}
                          className="print:hidden mt-2 w-full px-2 py-1 text-[11px] border border-slate-800 rounded-md bg-[#060b16] text-slate-400 hover:text-slate-200 focus:outline-none focus:border-sky-500"
                        >
                          <option value="">+ Fahrzeug zuordnen...</option>
                          {vehicleSuggestions.map((label) => (
                            <option key={label} value={label}>
                              {label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT SECTION: Sammelstelle / Plätze (4 stacked boxes connected to top rail) */}
            <div className="pl-4 flex flex-col">
              {/* Top Rail with Label „Sammelstelle / Plätze“ */}
              <div className="pt-[22px]">
                <div className="text-center text-xs font-bold text-slate-200 pb-1.5">
                  Sammelstelle / Plätze
                </div>
                <div className="relative h-[2px] bg-slate-500/85 -ml-4">
                  {/* 4 vertical feeder ticks descending into the stacked boxes */}
                  <div className="absolute left-[46%] top-0 w-[2px] h-7 bg-slate-500/85" />
                  <div className="absolute left-[54%] top-0 w-[2px] h-7 bg-slate-500/85" />
                </div>
              </div>

              {/* 4 Stacked Facility Boxes (Bereitstellungsraum, BHP, Patientenablage, HLP/Sammelplatz) */}
              <div className="mt-6 space-y-5 flex flex-col items-center">
                {board.facilities.map((fac, idx) => (
                  <div key={idx} className="w-full relative">
                    {/* Vertical connector from previous box */}
                    {idx > 0 && (
                      <div
                        aria-hidden="true"
                        className="absolute -top-5 left-1/2 -translate-x-1/2 w-[2px] h-5 bg-slate-500/75"
                      />
                    )}
                    <div className="border border-slate-600/90 rounded-lg overflow-hidden bg-[#0b1326]">
                      {/* Top Tinted Header Row: Platz / Einrichtung */}
                      <input
                        type="text"
                        value={fac.label}
                        onChange={(e) => updateFacility(idx, { label: e.target.value })}
                        onBlur={() => void flushPendingSaves()}
                        placeholder={DEFAULT_FACILITY_PLACEHOLDERS[idx]}
                        className="w-full px-2.5 py-2 text-xs font-semibold bg-sky-950/55 border-b border-dashed border-slate-700 text-sky-100 placeholder:text-slate-500 focus:outline-none focus:bg-sky-900/50"
                      />
                      {/* Bottom Split Row: Name | Rufgr. */}
                      <div className="grid grid-cols-[1.5fr_1fr]">
                        <div className="px-2 py-1.5 border-r border-dashed border-slate-700">
                          <div className="text-[10px] text-slate-500">Name</div>
                          <input
                            type="text"
                            value={fac.name}
                            onChange={(e) => updateFacility(idx, { name: e.target.value })}
                            onBlur={() => void flushPendingSaves()}
                            placeholder="Leitung / Ort"
                            className={`${inlineInput} text-xs px-0 py-0.5`}
                          />
                        </div>
                        <div className="px-2 py-1.5">
                          <div className="text-[10px] text-slate-500">Rufgr.</div>
                          <input
                            type="text"
                            value={fac.rufgruppe}
                            onChange={(e) => updateFacility(idx, { rufgruppe: e.target.value })}
                            onBlur={() => void flushPendingSaves()}
                            placeholder="Kanal"
                            className={`${inlineInput} text-xs font-mono-tabular text-amber-200 px-0 py-0.5`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Legacy list entries (only shown if older non-diagram slots exist so zero data is lost) */}
      {legacyEntries.length > 0 && (
        <div className="print:hidden bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-300">
            Weitere bisherige FüSki-Einträge ({legacyEntries.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {legacyEntries.map((slot) => (
              <div
                key={slot.id}
                className="flex items-start justify-between gap-2 p-3 rounded-lg bg-[#080e1d] border border-slate-800 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sky-300 truncate">
                    {slot.code} · {slot.title}
                  </div>
                  {slot.subtitle && <div className="text-slate-400 truncate">{slot.subtitle}</div>}
                  {slot.radioChannel && (
                    <div className="text-[11px] font-mono-tabular text-amber-300">
                      Rufgr.: {slot.radioChannel}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteEntry(slot.id)}
                  className="p-1 text-slate-500 hover:text-red-400 shrink-0"
                  aria-label="Eintrag löschen"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
