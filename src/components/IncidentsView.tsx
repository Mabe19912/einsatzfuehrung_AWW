import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  FilePlus2,
  Link2,
  MapPin,
  Pencil,
  Plus,
  Radio,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  APP_BRAND_NAME,
  BRIGADES,
  CORRIDOR_TAGS,
  INCIDENT_KEYWORDS,
  INCIDENT_STATUS_META,
  LOCAL_BRIGADES,
  VEHICLE_TYPE_GROUPS,
  getBrigadeById,
  isBrigadeLeaderRole,
} from '../data/warnowWest';
import { DEFAULT_TENANT_ID, PREPARED_TENANTS, getTenantById } from '../data/tenants';
import {
  createIncident,
  createTacticalMarker,
  deleteIncident,
  normalizeSharedTenantIds,
  normalizeTenantId,
  syncIncidentSharedTenants,
  updateIncident,
} from '../lib/firestoreService';
import { getScopedOperatorIdentity, maskOwnerNameForTenant } from '../lib/operatorIdentity';
import {
  buildBoundMarkersMap,
  buildMarkerVehicleMap,
  encodeVehicleIdTag,
  getVehicleAmtLabel,
  getVehicleDepartmentLabel,
  getVehicleIncidentToken,
  getVehiclePrimaryTitle,
  stripVehicleIdTag,
} from '../lib/vehicleBinding';
import {
  BrigadeId,
  IncidentReport,
  IncidentStatus,
  MapDrawing,
  TacticalCategory,
  TacticalMarker,
  TenantConfig,
  UserProfile,
  Vehicle,
  WorkScope,
} from '../types';
import {
  TACTICAL_CATEGORY_LABELS,
  TACTICAL_SYMBOLS,
  getTacticalSymbol,
  mapVehicleTypeToTacticalSymbol,
} from './TacticalSymbolSvg';
import { VehicleVisual } from './VehicleVisual';
import { PageHeader } from './PageHeader';

export interface IncidentsPracticeHandlers {
  createIncident: (
    payload: Omit<IncidentReport, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => string;
  updateIncident: (id: string, patch: Partial<IncidentReport>) => void;
  deleteIncident: (id: string) => void;
  createMarker: (
    payload: Omit<TacticalMarker, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => string;
}

interface IncidentsViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  allTenants?: TenantConfig[];
  workMode: WorkScope;
  activeBrigadeId: BrigadeId;
  incidents: IncidentReport[];
  vehicles: Vehicle[];
  markers: TacticalMarker[];
  drawings: MapDrawing[];
  loading: boolean;
  practiceMode?: boolean;
  practiceHandlers?: IncidentsPracticeHandlers;
  initialOpenCreate: boolean;
  focusedIncidentId: string | null;
  onConsumeOpenCreate: () => void;
  onClearFocusedIncident: () => void;
  onRefresh: () => Promise<void>;
  onOpenOnMap: (incident: IncidentReport) => void;
}

function nowLocalInputValue(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatNowClock(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function mapVehicleTypeToSymbol(vehicleType: string): string {
  return mapVehicleTypeToTacticalSymbol(vehicleType);
}

function mapKeywordToDamageSymbol(keyword: string): {
  symbolType: string;
  category: TacticalCategory;
} {
  const lower = keyword.toLowerCase();
  if (lower.includes('feuer') || lower.includes('brand') || lower.includes('bma')) {
    return { symbolType: 'BRAND', category: 'gefahren' };
  }
  if (lower.includes('gefahrgut') || lower.includes('abc')) {
    return { symbolType: 'ABC', category: 'gefahren' };
  }
  return { symbolType: 'THL', category: 'gefahren' };
}

function computeOffsetCoords(
  baseLat: number,
  baseLng: number,
  index: number
): { lat: number; lng: number } {
  if (index === 0) {
    return { lat: Number(baseLat.toFixed(6)), lng: Number(baseLng.toFixed(6)) };
  }
  const angle = (index * 62 * Math.PI) / 180;
  const radius = 0.00055 + Math.floor(index / 6) * 0.00045;
  return {
    lat: Number((baseLat + Math.sin(angle) * radius).toFixed(6)),
    lng: Number((baseLng + Math.cos(angle) * radius * 1.65).toFixed(6)),
  };
}

export const IncidentsView: React.FC<IncidentsViewProps> = ({
  currentUser,
  activeTenant,
  allTenants,
  workMode,
  activeBrigadeId,
  incidents,
  vehicles,
  markers,
  drawings,
  loading,
  practiceMode = false,
  practiceHandlers,
  initialOpenCreate,
  focusedIncidentId,
  onConsumeOpenCreate,
  onClearFocusedIncident,
  onRefresh,
  onOpenOnMap,
}) => {
  const isAdmin = currentUser.role === 'amtswehrfuehrer';
  const isWarnowWest = activeTenant.id === DEFAULT_TENANT_ID;
  const tenantList = useMemo(
    () => (allTenants && allTenants.length > 0 ? allTenants : PREPARED_TENANTS),
    [allTenants]
  );
  const otherTenants = useMemo(
    () => tenantList.filter((t) => t.id !== activeTenant.id),
    [tenantList, activeTenant.id]
  );
  const getTenantLabel = (tid: string): string => {
    const found = tenantList.find((t) => t.id === tid);
    return found ? found.name : getTenantById(tid).name;
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | IncidentStatus>('all');
  const [corridorFilter, setCorridorFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IncidentReport | null>(null);
  const [saving, setSaving] = useState(false);

  // Quick-couple inline form state (per incident card)
  const [quickAddIncidentId, setQuickAddIncidentId] = useState<string | null>(null);
  const [quickSymbolType, setQuickSymbolType] = useState<string>('EL');
  const [quickVehicleId, setQuickVehicleId] = useState<string>('');
  const [quickLabel, setQuickLabel] = useState<string>('');
  const [quickNote, setQuickNote] = useState<string>('');
  const [quickPlaceOnMap, setQuickPlaceOnMap] = useState<boolean>(true);
  const [quickSavingId, setQuickSavingId] = useState<string | null>(null);
  const [syncingNoteId, setSyncingNoteId] = useState<string | null>(null);

  // Form fields
  const [incidentNumber, setIncidentNumber] = useState('');
  const [keyword, setKeyword] = useState(INCIDENT_KEYWORDS[0]);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [municipality, setMunicipality] = useState(
    activeTenant.municipalities[0] || activeTenant.seat
  );
  const [corridorTag, setCorridorTag] = useState(
    isWarnowWest ? 'BAB A20' : 'Ortslage / Wohngebiet'
  );
  const [brigadeId, setBrigadeId] = useState<BrigadeId>(
    currentUser.brigadeId === 'amt' && isWarnowWest ? 'staebelow' : currentUser.brigadeId
  );
  const [scope, setScope] = useState<WorkScope>(workMode);
  const [status, setStatus] = useState<IncidentStatus>('aktiv');
  const [alarmTime, setAlarmTime] = useState(nowLocalInputValue());
  const [endTime, setEndTime] = useState('');
  const [commander, setCommander] = useState(
    () => getScopedOperatorIdentity(currentUser, activeTenant).commanderLine
  );
  const [personnelCount, setPersonnelCount] = useState(9);
  const [involvedVehicles, setInvolvedVehicles] = useState<string[]>([]);
  const [involvedBrigades, setInvolvedBrigades] = useState<string[]>([]);
  const [sharedTenantIds, setSharedTenantIds] = useState<string[]>([]);
  const [summary, setSummary] = useState('');
  const [lat, setLat] = useState(activeTenant.centerLat);
  const [lng, setLng] = useState(activeTenant.centerLng);
  const [autoSeedMapSymbols, setAutoSeedMapSymbols] = useState(true);
  const [modalVehicleSearch, setModalVehicleSearch] = useState('');

  const detectExternalVehicleTenants = (
    vehicleTokens: string[],
    ownerTenantId: string
  ): string[] => {
    const ext = new Set<string>();
    for (const token of vehicleTokens) {
      const matched = vehicles.find(
        (v) => getVehicleIncidentToken(v) === token || (v.callSign && v.callSign === token)
      );
      if (matched) {
        const vTenant = normalizeTenantId(matched.tenantId);
        if (vTenant !== ownerTenantId) {
          ext.add(vTenant);
        }
      }
    }
    return Array.from(ext);
  };

  const boundMap = useMemo(() => buildBoundMarkersMap(vehicles, markers), [vehicles, markers]);
  const markerVehicleMap = useMemo(
    () => buildMarkerVehicleMap(markers, vehicles),
    [markers, vehicles]
  );

  const tenantFirstVehicles = useMemo(() => {
    return [...vehicles].sort((a, b) => {
      const aHome = normalizeTenantId(a.tenantId) === activeTenant.id ? 0 : 1;
      const bHome = normalizeTenantId(b.tenantId) === activeTenant.id ? 0 : 1;
      if (aHome !== bHome) return aHome - bHome;
      const aBound = boundMap.has(a.id) ? 0 : 1;
      const bBound = boundMap.has(b.id) ? 0 : 1;
      if (aBound !== bBound) return aBound - bBound;
      const da = getVehicleDepartmentLabel(a);
      const db = getVehicleDepartmentLabel(b);
      if (da !== db) return da.localeCompare(db, 'de');
      return a.vehicleType.localeCompare(b.vehicleType, 'de');
    });
  }, [vehicles, boundMap, activeTenant.id]);

  const modalFilteredVehicles = useMemo(() => {
    const q = modalVehicleSearch.trim().toLowerCase();
    if (!q) return tenantFirstVehicles.slice(0, 60);
    return tenantFirstVehicles
      .filter(
        (v) =>
          v.callSign.toLowerCase().includes(q) ||
          v.vehicleType.toLowerCase().includes(q) ||
          getVehicleDepartmentLabel(v).toLowerCase().includes(q) ||
          getVehicleAmtLabel(v).toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [tenantFirstVehicles, modalVehicleSearch]);

  const markersByIncident = useMemo(() => {
    const map: Record<string, TacticalMarker[]> = {};
    for (const m of markers) {
      if (!m.incidentId) continue;
      if (!map[m.incidentId]) map[m.incidentId] = [];
      map[m.incidentId].push(m);
    }
    return map;
  }, [markers]);

  const drawingsByIncident = useMemo(() => {
    const map: Record<string, MapDrawing[]> = {};
    for (const d of drawings) {
      if (!d.incidentId) continue;
      if (!map[d.incidentId]) map[d.incidentId] = [];
      map[d.incidentId].push(d);
    }
    return map;
  }, [drawings]);

  const openCreateModal = () => {
    const defaultBrigade: BrigadeId = isWarnowWest
      ? activeBrigadeId === 'amt'
        ? currentUser.brigadeId === 'amt'
          ? 'staebelow'
          : currentUser.brigadeId
        : activeBrigadeId
      : currentUser.brigadeId;
    const bMeta = getBrigadeById(defaultBrigade);
    const numPrefix = isWarnowWest
      ? 'WW'
      : activeTenant.shortName
          .replace(/[^A-Za-z0-9]/g, '')
          .slice(0, 3)
          .toUpperCase() || 'EF';
    const nextNum = `${new Date().getFullYear()}-${numPrefix}-${String(incidents.length + 1).padStart(3, '0')}`;
    const defaultMuni = isWarnowWest
      ? bMeta.municipality
      : activeTenant.municipalities[0] || activeTenant.seat;

    setEditing(null);
    setIncidentNumber(nextNum);
    setKeyword(INCIDENT_KEYWORDS[6]);
    setTitle('');
    setLocation('');
    setMunicipality(defaultMuni);
    setCorridorTag(isWarnowWest ? 'BAB A20' : 'Ortslage / Wohngebiet');
    setBrigadeId(defaultBrigade);
    setScope(isWarnowWest ? workMode : 'amt');
    setStatus('aktiv');
    setAlarmTime(nowLocalInputValue());
    setEndTime('');
    setCommander(getScopedOperatorIdentity(currentUser, activeTenant).commanderLine);
    setPersonnelCount(9);
    setInvolvedVehicles([]);
    setInvolvedBrigades(isWarnowWest ? [defaultBrigade] : [defaultMuni]);
    setSharedTenantIds([]);
    setSummary('');
    setLat(isWarnowWest ? bMeta.lat : activeTenant.centerLat);
    setLng(isWarnowWest ? bMeta.lng : activeTenant.centerLng);
    setAutoSeedMapSymbols(true);
    setModalVehicleSearch('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (initialOpenCreate) {
      openCreateModal();
      onConsumeOpenCreate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOpenCreate]);

  const openEditModal = (inc: IncidentReport) => {
    setEditing(inc);
    setIncidentNumber(inc.incidentNumber);
    setKeyword(inc.keyword);
    setTitle(inc.title);
    setLocation(inc.location);
    setMunicipality(inc.municipality);
    setCorridorTag(inc.corridorTag);
    setBrigadeId(inc.brigadeId);
    setScope(inc.scope);
    setStatus(inc.status);
    setAlarmTime(inc.alarmTime);
    setEndTime(inc.endTime);
    setCommander(inc.commander);
    setPersonnelCount(inc.personnelCount);
    setInvolvedVehicles(inc.involvedVehicles || []);
    setInvolvedBrigades(inc.involvedBrigades || []);
    setSharedTenantIds(inc.sharedTenantIds || []);
    setSummary(inc.summary);
    setLat(inc.lat);
    setLng(inc.lng);
    setAutoSeedMapSymbols(false);
    setModalVehicleSearch('');
    setModalOpen(true);
  };

  const toggleVehicle = (callSign: string) => {
    const ownerTenantId = editing ? normalizeTenantId(editing.tenantId) : activeTenant.id;
    setInvolvedVehicles((prev) => {
      const exists = prev.includes(callSign);
      const next = exists ? prev.filter((v) => v !== callSign) : [...prev, callSign];
      if (!exists) {
        const matched = vehicles.find(
          (v) => getVehicleIncidentToken(v) === callSign || (v.callSign && v.callSign === callSign)
        );
        if (matched) {
          const vehTenant = normalizeTenantId(matched.tenantId);
          if (vehTenant !== ownerTenantId) {
            setSharedTenantIds((cur) =>
              normalizeSharedTenantIds([...cur, vehTenant], ownerTenantId)
            );
          }
        }
      }
      return next;
    });
  };

  const toggleSharedTenant = (tid: string) => {
    const ownerTenantId = editing ? normalizeTenantId(editing.tenantId) : activeTenant.id;
    setSharedTenantIds((prev) =>
      prev.includes(tid)
        ? prev.filter((id) => id !== tid)
        : normalizeSharedTenantIds([...prev, tid], ownerTenantId)
    );
  };

  const toggleBrigade = (id: string) => {
    setInvolvedBrigades((prev) =>
      prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]
    );
  };

  const handleMunicipalityChange = (nextMuni: string) => {
    setMunicipality(nextMuni);
    if (isWarnowWest) {
      const match = LOCAL_BRIGADES.find((b) => b.municipality === nextMuni);
      if (match && !editing) {
        setLat(match.lat);
        setLng(match.lng);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const ownerTenantId = normalizeTenantId(editing.tenantId);
        const canManageSharing = isAdmin || ownerTenantId === activeTenant.id;
        const detectedExternal = detectExternalVehicleTenants(involvedVehicles, ownerTenantId);
        const mergedShared = normalizeSharedTenantIds(
          [...sharedTenantIds, ...detectedExternal],
          ownerTenantId
        );
        const isLeader =
          isAdmin ||
          (isBrigadeLeaderRole(currentUser.role) &&
            ownerTenantId === activeTenant.id &&
            (currentUser.brigadeId === editing.brigadeId || !isWarnowWest));
        const leaderPatch = {
          keyword,
          title,
          location,
          municipality,
          corridorTag,
          scope,
          status,
          alarmTime,
          endTime,
          commander,
          personnelCount,
          involvedVehicles,
          involvedBrigades,
          ...(canManageSharing ? { sharedTenantIds: mergedShared } : {}),
          summary,
          lat,
          lng,
        };
        const memberPatch = {
          status,
          endTime,
          commander,
          personnelCount,
          involvedVehicles,
          involvedBrigades,
          ...(canManageSharing ? { sharedTenantIds: mergedShared } : {}),
          summary,
        };
        if (practiceMode && practiceHandlers) {
          practiceHandlers.updateIncident(editing.id, isLeader ? leaderPatch : memberPatch);
        } else {
          await updateIncident(editing.id, isLeader ? leaderPatch : memberPatch);
          if (canManageSharing) {
            await syncIncidentSharedTenants(editing.id, ownerTenantId, mergedShared);
          }
        }
      } else {
        const targetBrigade = isAdmin ? brigadeId : currentUser.brigadeId;
        const ownerTenantId = activeTenant.id;
        const detectedExternal = detectExternalVehicleTenants(involvedVehicles, ownerTenantId);
        const mergedShared = normalizeSharedTenantIds(
          [...sharedTenantIds, ...detectedExternal],
          ownerTenantId
        );
        const newPayload = {
          incidentNumber,
          keyword,
          title,
          location,
          municipality,
          corridorTag,
          brigadeId: targetBrigade,
          scope,
          status,
          alarmTime,
          endTime,
          commander,
          personnelCount,
          involvedVehicles,
          involvedBrigades: involvedBrigades.length > 0 ? involvedBrigades : [targetBrigade],
          summary,
          lat,
          lng,
          tenantId: ownerTenantId,
          sharedTenantIds: mergedShared,
        };
        const newIncidentId =
          practiceMode && practiceHandlers
            ? practiceHandlers.createIncident(newPayload)
            : await createIncident(currentUser.uid, newPayload);

        // Automatically couple initial tactical symbols on the Lagekarte
        if (autoSeedMapSymbols && newIncidentId) {
          const damage = mapKeywordToDamageSymbol(keyword);
          const damageMarkerPayload = {
            symbolType: damage.symbolType,
            category: damage.category,
            label: title.slice(0, 80) || keyword,
            callSign: incidentNumber,
            notes: `${keyword} · ${location}`,
            lat,
            lng,
            rotation: 0,
            brigadeId: targetBrigade,
            scope,
            incidentId: newIncidentId,
            tenantId: ownerTenantId,
            sharedTenantIds: mergedShared,
          };

          const vehicleMarkerPayloads = involvedVehicles.slice(0, 6).map((token, idx) => {
            const matchedVeh = vehicles.find(
              (v) => getVehicleIncidentToken(v) === token || (v.callSign && v.callSign === token)
            );
            const symType = matchedVeh ? mapVehicleTypeToSymbol(matchedVeh.vehicleType) : 'HLF';
            const pt = computeOffsetCoords(lat, lng, idx + 1);
            const baseNote = `Eingesetztes Mittel aus Einsatznotiz ${incidentNumber}`;
            const markerNote = matchedVeh
              ? `${baseNote} ${encodeVehicleIdTag(matchedVeh.id)}`
              : baseNote;
            return {
              symbolType: symType,
              category: 'einheiten' as TacticalCategory,
              label: matchedVeh ? getVehiclePrimaryTitle(matchedVeh) : token,
              callSign: matchedVeh ? matchedVeh.callSign : token,
              notes: markerNote,
              lat: pt.lat,
              lng: pt.lng,
              rotation: 0,
              brigadeId: targetBrigade,
              scope,
              incidentId: newIncidentId,
              tenantId: ownerTenantId,
              sharedTenantIds: mergedShared,
            };
          });

          if (practiceMode && practiceHandlers) {
            practiceHandlers.createMarker(damageMarkerPayload);
            vehicleMarkerPayloads.forEach((p) => practiceHandlers.createMarker(p));
          } else {
            await Promise.all([
              createTacticalMarker(currentUser.uid, damageMarkerPayload),
              ...vehicleMarkerPayloads.map((p) => createTacticalMarker(currentUser.uid, p)),
            ]);
          }
        }
      }
      setModalOpen(false);
      if (!practiceMode) await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (inc: IncidentReport) => {
    if (practiceMode && practiceHandlers) {
      practiceHandlers.deleteIncident(inc.id);
    } else {
      await deleteIncident(inc.id);
    }
    if (focusedIncidentId === inc.id) {
      onClearFocusedIncident();
    }
    if (!practiceMode) await onRefresh();
  };

  const openQuickAdd = (incId: string) => {
    if (quickAddIncidentId === incId) {
      setQuickAddIncidentId(null);
      return;
    }
    setQuickAddIncidentId(incId);
    setQuickSymbolType('EL');
    setQuickVehicleId('');
    setQuickLabel('');
    setQuickNote('');
    setQuickPlaceOnMap(true);
  };

  const handleQuickVehicleSelect = (selection: string) => {
    setQuickVehicleId(selection);
    if (!selection) return;
    if (selection.startsWith('catalog::')) {
      const catalogType = selection.slice('catalog::'.length);
      setQuickSymbolType(mapVehicleTypeToSymbol(catalogType));
      setQuickLabel(catalogType);
      return;
    }
    const veh = vehicles.find((v) => v.id === selection);
    if (!veh) return;
    setQuickSymbolType(mapVehicleTypeToSymbol(veh.vehicleType));
    setQuickLabel(getVehiclePrimaryTitle(veh));
  };

  const handleQuickCoupleSubmit = async (e: React.FormEvent, inc: IncidentReport) => {
    e.preventDefault();
    const symDef = getTacticalSymbol(quickSymbolType);
    const isCatalog = quickVehicleId.startsWith('catalog::');
    const catalogType = isCatalog ? quickVehicleId.slice('catalog::'.length) : '';
    const chosenVehicle = !isCatalog ? vehicles.find((v) => v.id === quickVehicleId) || null : null;
    const finalLabel = quickLabel.trim() || catalogType || symDef.defaultLabel;
    const finalNote = quickNote.trim();

    setQuickSavingId(inc.id);
    try {
      const targetBrigade = isAdmin ? inc.brigadeId : currentUser.brigadeId;
      const existingCount = (markersByIncident[inc.id] || []).length;
      const ownerTenantId = normalizeTenantId(inc.tenantId);
      const currentShared = normalizeSharedTenantIds(inc.sharedTenantIds, ownerTenantId);
      const chosenTenantId = chosenVehicle ? normalizeTenantId(chosenVehicle.tenantId) : null;
      const nextShared =
        chosenTenantId && chosenTenantId !== ownerTenantId
          ? normalizeSharedTenantIds([...currentShared, chosenTenantId], ownerTenantId)
          : currentShared;
      const sharedGrew = nextShared.length > currentShared.length;
      const markerShared = normalizeSharedTenantIds(
        [ownerTenantId, ...nextShared],
        activeTenant.id
      );

      if (quickPlaceOnMap) {
        const pt = computeOffsetCoords(inc.lat, inc.lng, existingCount + 1);
        const baseNote = finalNote || `Eingefügt über Einsatznotiz ${inc.incidentNumber}`;
        const markerNotes = chosenVehicle
          ? `${baseNote} ${encodeVehicleIdTag(chosenVehicle.id)}`.slice(0, 500)
          : baseNote.slice(0, 500);
        const quickMarkerPayload = {
          symbolType: symDef.type,
          category: symDef.category,
          label: finalLabel,
          callSign: chosenVehicle?.callSign || '',
          notes: markerNotes,
          lat: pt.lat,
          lng: pt.lng,
          rotation: 0,
          brigadeId: targetBrigade,
          scope: inc.scope,
          incidentId: inc.id,
          tenantId: activeTenant.id,
          sharedTenantIds: markerShared,
        };
        if (practiceMode && practiceHandlers) {
          practiceHandlers.createMarker(quickMarkerPayload);
        } else {
          await createTacticalMarker(currentUser.uid, quickMarkerPayload);
        }
      }

      const timestamp = formatNowClock();
      const mapTag = quickPlaceOnMap ? ' [Lagekarte]' : '';
      const entryLine = `[${timestamp}]${mapTag} ${finalLabel}${
        finalNote ? ` – ${finalNote}` : ''
      }`;
      const nextSummary = inc.summary ? `${inc.summary}\n${entryLine}` : entryLine;

      const nextVehicles = [...(inc.involvedVehicles || [])];
      const vehicleEntry = chosenVehicle ? getVehicleIncidentToken(chosenVehicle) : catalogType;
      if (vehicleEntry && !nextVehicles.includes(vehicleEntry) && nextVehicles.length < 30) {
        nextVehicles.push(vehicleEntry);
      }

      const incPatch = {
        summary: nextSummary,
        involvedVehicles: nextVehicles,
        ...(sharedGrew && (ownerTenantId === activeTenant.id || isAdmin)
          ? { sharedTenantIds: nextShared }
          : {}),
      };
      if (practiceMode && practiceHandlers) {
        practiceHandlers.updateIncident(inc.id, incPatch);
      } else {
        await updateIncident(inc.id, incPatch);
        if (sharedGrew && (ownerTenantId === activeTenant.id || isAdmin)) {
          await syncIncidentSharedTenants(inc.id, ownerTenantId, nextShared);
        }
      }

      setQuickAddIncidentId(null);
      setQuickVehicleId('');
      setQuickLabel('');
      setQuickNote('');
      if (!practiceMode) await onRefresh();
    } finally {
      setQuickSavingId(null);
    }
  };

  const handleSyncMapSnapshotToNote = async (inc: IncidentReport) => {
    const linkedMarkers = markersByIncident[inc.id] || [];
    const linkedDrawings = drawingsByIncident[inc.id] || [];
    if (linkedMarkers.length === 0 && linkedDrawings.length === 0) return;

    setSyncingNoteId(inc.id);
    try {
      const timestamp = formatNowClock();
      const parts: string[] = [];
      if (linkedMarkers.length > 0) {
        const items = linkedMarkers.map((m) => {
          const cleanNote = stripVehicleIdTag(m.notes);
          return `${m.label}${m.callSign ? ` (${m.callSign})` : ''}${
            cleanNote ? `: ${cleanNote}` : ''
          }`;
        });
        parts.push(`Zeichen/Mittel: ${items.join('; ')}`);
      }
      if (linkedDrawings.length > 0) {
        parts.push(
          `Skizzen: ${linkedDrawings
            .map((d) => d.label || 'Linie')
            .slice(0, 8)
            .join(', ')}`
        );
      }
      const line = `[${timestamp}] Lagekarten-Übernahme – ${parts.join(' | ')}`;
      const nextSummary = inc.summary ? `${inc.summary}\n${line}` : line;
      if (practiceMode && practiceHandlers) {
        practiceHandlers.updateIncident(inc.id, { summary: nextSummary });
      } else {
        await updateIncident(inc.id, { summary: nextSummary });
        await onRefresh();
      }
    } finally {
      setSyncingNoteId(null);
    }
  };

  const focusedIncident = focusedIncidentId
    ? incidents.find((i) => i.id === focusedIncidentId) || null
    : null;

  const filtered = [...incidents]
    .filter((inc) => {
      if (focusedIncidentId && focusedIncident) {
        return inc.id === focusedIncidentId;
      }
      const q = searchTerm.toLowerCase();
      const matchSearch =
        !q ||
        inc.title.toLowerCase().includes(q) ||
        inc.incidentNumber.toLowerCase().includes(q) ||
        inc.location.toLowerCase().includes(q) ||
        inc.municipality.toLowerCase().includes(q) ||
        inc.keyword.toLowerCase().includes(q) ||
        inc.summary.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'all' || inc.status === statusFilter;
      const matchCorridor = corridorFilter === 'all' || inc.corridorTag === corridorFilter;
      return matchSearch && matchStatus && matchCorridor;
    })
    .sort((a, b) => b.alarmTime.localeCompare(a.alarmTime));

  const fieldClass =
    'w-full px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 disabled:opacity-50 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`Einsatzdokumentation · ${activeTenant.name}`}
        title="Einsatznotizen"
        subtitle="Einsätze erfassen, Einheiten zuordnen und direkt mit der Lagekarte verknüpfen. Laufende Einsätze bleiben bis zur Amtshilfe-Freigabe intern."
        guideSteps={[
          {
            title: 'Einsatz anlegen',
            detail: 'Klicken Sie oben rechts auf „Neue Einsatznotiz“, wählen Sie Stichwort, Ort und Alarmzeit.',
          },
          {
            title: 'Mit Lagekarte koppeln',
            detail: 'Jede Notiz lässt sich direkt auf der Lagekarte öffnen. Platzierte Zeichen werden automatisch übernommen.',
          },
          {
            title: 'Amtshilfe steuern',
            detail: 'Kommen Kräfte aus einem anderen Amt hinzu, teilen Sie die Lage gezielt über die Amtshilfe-Auswahl.',
          },
        ]}
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-4 h-4" />
            Neue Einsatznotiz
          </button>
        }
      />

      {/* Focused Incident Banner (when navigated from Lagekarte) */}
      {focusedIncident && (
        <div className="bg-blue-950/50 border border-blue-500/40 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-sky-200">
            <Link2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              Aus der Lagekarte geöffnet:{' '}
              <strong className="text-white font-semibold">
                {focusedIncident.incidentNumber} · {focusedIncident.title}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={onClearFocusedIncident}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md whitespace-nowrap"
          >
            Alle Einsatznotizen anzeigen
          </button>
        </div>
      )}

      {/* Filters Toolbar */}
      {!focusedIncident && (
        <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Suche nach Einsatz-Nr., Stichwort, Maßnahme, A20, B103..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-[#050914] border border-slate-800 rounded-lg">
              {(
                [
                  ['all', 'Alle'],
                  ['aktiv', 'Aktiv'],
                  ['in_bearbeitung', 'Offen'],
                  ['abgeschlossen', 'Abgeschlossen'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === val
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={corridorFilter}
              onChange={(e) => setCorridorFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Alle Schwerpunkte / Achsen</option>
              {CORRIDOR_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Einsatznotizen List */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-slate-800/60 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-400">
              Keine Einsatzberichte-Notizen für diese Filterkriterien gefunden.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Einsatznotiz anlegen
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {filtered.map((inc) => {
              const ownerTenantId = normalizeTenantId(inc.tenantId);
              const isExternalMutualAid = ownerTenantId !== activeTenant.id;
              const incShared = normalizeSharedTenantIds(inc.sharedTenantIds, ownerTenantId);
              const isLeader =
                isAdmin ||
                (!isExternalMutualAid &&
                  isBrigadeLeaderRole(currentUser.role) &&
                  (currentUser.brigadeId === inc.brigadeId || !isWarnowWest));
              const canEdit = isLeader || inc.status !== 'abgeschlossen';
              const linkedMarkers = markersByIncident[inc.id] || [];
              const linkedDrawings = drawingsByIncident[inc.id] || [];
              const isQuickOpen = quickAddIncidentId === inc.id;

              return (
                <article key={inc.id} className="p-6 hover:bg-[#0e172d] transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono-tabular font-semibold text-sky-300">
                          {inc.incidentNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={INCIDENT_STATUS_META[inc.status].textClass}>
                          {INCIDENT_STATUS_META[inc.status].label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-300">{inc.keyword}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isExternalMutualAid ? (
                            <span className="text-amber-300 font-semibold">
                              Amtshilfe · {getTenantLabel(ownerTenantId)}
                            </span>
                          ) : incShared.length > 0 ? (
                            <span className="text-sky-300">
                              Freigegeben für Amtshilfe:{' '}
                              {incShared.map(getTenantLabel).join(', ')}
                            </span>
                          ) : isWarnowWest ? (
                            inc.scope === 'amt'
                              ? `Nur eigenes Amt (${activeTenant.shortName})`
                              : `Autark · ${getBrigadeById(inc.brigadeId).name}`
                          ) : (
                            `Nur eigenes Amt (${activeTenant.shortName})`
                          )}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-white">{inc.title}</h3>

                      <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          <strong className="font-semibold text-slate-200">Ort:</strong>{' '}
                          {inc.location} ({inc.municipality})
                        </span>
                        {inc.corridorTag && (
                          <span>
                            <strong className="font-semibold text-slate-200">Schwerpunkt:</strong>{' '}
                            {inc.corridorTag}
                          </span>
                        )}
                        <span className="font-mono-tabular">
                          <strong className="font-semibold text-slate-200 font-sans">Alarm:</strong>{' '}
                          {inc.alarmTime.replace('T', ' ')}
                          {inc.endTime ? ` – ${inc.endTime.replace('T', ' ')}` : ''}
                        </span>
                      </div>

                      {inc.summary && (
                        <div className="mt-2 p-3 rounded-lg bg-[#080e1d] border border-slate-800/80 text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                          {inc.summary}
                        </div>
                      )}

                      <div className="text-xs text-slate-400 pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        <span>
                          Einsatzleiter: {maskOwnerNameForTenant(inc.commander, activeTenant.id)}
                        </span>
                        <span className="font-mono-tabular">
                          Kräfte: {inc.personnelCount} Einsatzkräfte
                        </span>
                        {inc.involvedVehicles?.length > 0 && (
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <span>Eingesetzte Mittel:</span>
                            {inc.involvedVehicles.map((entry, idx) => {
                              const matchedVeh = vehicles.find(
                                (v) => v.callSign.toLowerCase() === entry.toLowerCase()
                              );
                              return (
                                <span
                                  key={`${entry}_${idx}`}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#071126] border border-sky-500/40 text-[11px] font-mono-tabular text-sky-300"
                                >
                                  {matchedVeh
                                    ? `${matchedVeh.callSign} (${matchedVeh.vehicleType})`
                                    : entry}
                                </span>
                              );
                            })}
                          </span>
                        )}
                      </div>

                      {/* Bidirectional Lagekarte Coupling Panel */}
                      <div className="mt-3 p-3.5 rounded-lg bg-[#080e1d] border border-slate-800/90 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs">
                            <Link2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            <span className="font-semibold text-white">
                              Lagekarten-Kopplung (Mittel, Maßnahmen & Skizzen)
                            </span>
                            <span className="text-slate-400 font-mono-tabular">
                              · {linkedMarkers.length} Zeichen · {linkedDrawings.length} Skizzen
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openQuickAdd(inc.id)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap ${
                                  isQuickOpen
                                    ? 'bg-blue-600 text-white border-blue-500'
                                    : 'bg-[#0f1930] text-sky-300 border-blue-500/40 hover:bg-[#162544]'
                                }`}
                              >
                                <Plus className="w-3 h-3" />
                                Mittel / Maßnahme hinzufügen
                              </button>
                            )}
                            {canEdit &&
                              (linkedMarkers.length > 0 || linkedDrawings.length > 0) && (
                                <button
                                  type="button"
                                  disabled={syncingNoteId === inc.id}
                                  onClick={() => void handleSyncMapSnapshotToNote(inc)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-200 bg-[#0f1930] border border-slate-700 hover:border-blue-500/50 rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
                                >
                                  <ClipboardCheck className="w-3 h-3 text-sky-400" />
                                  {syncingNoteId === inc.id
                                    ? 'Übernehme...'
                                    : 'Kartenstand in Notiz übernehmen'}
                                </button>
                              )}
                          </div>
                        </div>

                        {/* Linked Tactical Markers & Drawings */}
                        {linkedMarkers.length === 0 && linkedDrawings.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            Noch keine Taktischen Zeichen oder Zeichnungen mit dieser Einsatznotiz
                            verknüpft. Fügen Sie oben Mittel/Maßnahmen hinzu oder wählen Sie diese
                            Notiz auf der Lagekarte als aktive Ebene aus.
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {linkedMarkers.length > 0 && (
                              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                                {linkedMarkers.map((m) => {
                                  const rawCallSign = (m.callSign || '').trim();
                                  const showCallSign =
                                    rawCallSign &&
                                    (rawCallSign.toLowerCase() !== m.label.trim().toLowerCase() ||
                                      vehicles.some(
                                        (v) =>
                                          v.callSign.trim().toLowerCase() ===
                                          rawCallSign.toLowerCase()
                                      ));
                                  return (
                                    <div
                                      key={m.id}
                                      className="flex items-start gap-2.5 p-2 rounded-md bg-[#0b1224] border border-slate-800/90"
                                    >
                                      <div className="shrink-0 flex flex-col items-center">
                                        {showCallSign && (
                                          <div className="mb-0.5 px-1 py-0.25 rounded bg-[#071126] border border-sky-400/70 text-[9px] font-mono-tabular font-bold text-sky-300 max-w-[105px] truncate">
                                            {rawCallSign}
                                          </div>
                                        )}
                                        <VehicleVisual
                                          vehicleType={
                                            markerVehicleMap.get(m.id)?.vehicleType || m.label
                                          }
                                          symbolType={m.symbolType}
                                          imageUrl={markerVehicleMap.get(m.id)?.imageUrl}
                                          badgeText={m.label}
                                          size={26}
                                          rotation={m.rotation}
                                          variant="list"
                                        />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        {showCallSign && (
                                          <div className="text-[11px] font-mono-tabular font-bold text-sky-300 truncate">
                                            Funkkenner: {rawCallSign}
                                          </div>
                                        )}
                                        <div className="text-xs font-semibold text-white truncate">
                                          {m.label}
                                        </div>
                                        <div className="text-[11px] text-slate-400 truncate">
                                          {TACTICAL_CATEGORY_LABELS[m.category]}
                                        </div>
                                        {stripVehicleIdTag(m.notes) && (
                                          <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
                                            {stripVehicleIdTag(m.notes)}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {linkedDrawings.length > 0 && (
                              <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-800/70 text-[11px] text-slate-300">
                                <span className="font-semibold text-slate-400">
                                  Lagekarten-Skizzen:
                                </span>
                                {linkedDrawings.map((d) => (
                                  <span key={d.id} className="inline-flex items-center gap-1.5">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-slate-600"
                                      style={{ backgroundColor: d.color }}
                                    />
                                    <span>{d.label || 'Zeichnung'}</span>
                                    <span className="text-slate-500 font-mono-tabular">
                                      ({d.points.length} Pkt.)
                                    </span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Inline Quick-Add Mittel / Maßnahme -> Lagekarte + Notiz */}
                        {isQuickOpen && (
                          <form
                            onSubmit={(e) => void handleQuickCoupleSubmit(e, inc)}
                            className="pt-3 border-t border-slate-800 space-y-3"
                          >
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                                  Fahrzeug / Fachdienst (LK Rostock, RD, KatS …)
                                </label>
                                <select
                                  value={quickVehicleId}
                                  onChange={(e) => handleQuickVehicleSelect(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-700 rounded-md bg-[#0b1224] text-slate-100 focus:outline-none focus:border-blue-500"
                                >
                                  <option value="">Freie Maßnahme / Manuell wählen</option>
                                  <optgroup label={activeTenant.name}>
                                    {tenantFirstVehicles
                                      .filter((v) => normalizeTenantId(v.tenantId) === activeTenant.id)
                                      .map((v) => (
                                        <option key={v.id} value={v.id}>
                                          {boundMap.has(v.id) ? '● [Im Einsatz gebunden] ' : ''}
                                          {v.vehicleType}
                                          {v.callSign ? ` · ${v.callSign}` : ''} ({getVehicleDepartmentLabel(v)})
                                        </option>
                                      ))}
                                  </optgroup>
                                  <optgroup label="Nachbarschaftshilfe / Weitere Ämter (löst Amtshilfe aus)">
                                    {tenantFirstVehicles
                                      .filter(
                                        (v) =>
                                          normalizeTenantId(v.tenantId) !== activeTenant.id &&
                                          Boolean(v.callSign)
                                      )
                                      .map((v) => (
                                        <option key={v.id} value={v.id}>
                                          {boundMap.has(v.id) ? '● [Im Einsatz gebunden] ' : ''}
                                          {v.vehicleType} · {v.callSign} ({getVehicleDepartmentLabel(v)} · {getVehicleAmtLabel(v)})
                                        </option>
                                      ))}
                                  </optgroup>
                                  {VEHICLE_TYPE_GROUPS.map((grp) => (
                                    <optgroup key={grp.group} label={grp.group}>
                                      {grp.types.map((t) => (
                                        <option key={`${grp.group}_${t}`} value={`catalog::${t}`}>
                                          {t}
                                        </option>
                                      ))}
                                    </optgroup>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                                  Taktisches Zeichen (DV 102)
                                </label>
                                <select
                                  value={quickSymbolType}
                                  onChange={(e) => setQuickSymbolType(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-700 rounded-md bg-[#0b1224] text-slate-100 focus:outline-none focus:border-blue-500"
                                >
                                  {TACTICAL_SYMBOLS.map((sym) => (
                                    <option key={sym.type} value={sym.type}>
                                      {sym.shortCode} · {sym.label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                                  Mittel / Maßnahme (Kurztext)
                                </label>
                                <input
                                  type="text"
                                  required
                                  maxLength={100}
                                  value={quickLabel}
                                  onChange={(e) => setQuickLabel(e.target.value)}
                                  placeholder="z. B. Vollsperrung A20, 1. C-Rohr, EA Wasser"
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-700 rounded-md bg-[#0b1224] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                                />
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <input
                                type="text"
                                maxLength={300}
                                value={quickNote}
                                onChange={(e) => setQuickNote(e.target.value)}
                                placeholder="Detailnotiz / Auftrag (wird in Einsatznotiz & Kartenzeichen übernommen)..."
                                className="flex-1 px-2.5 py-1.5 text-xs border border-slate-700 rounded-md bg-[#0b1224] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                              />
                              <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer whitespace-nowrap">
                                <input
                                  type="checkbox"
                                  checked={quickPlaceOnMap}
                                  onChange={(e) => setQuickPlaceOnMap(e.target.checked)}
                                  className="rounded border-slate-600 accent-blue-500"
                                />
                                <span>Auf Lagekarte setzen</span>
                              </label>
                              <button
                                type="submit"
                                disabled={quickSavingId === inc.id}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-md whitespace-nowrap"
                              >
                                {quickSavingId === inc.id ? 'Speichere...' : 'Eintragen & koppeln'}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenOnMap(inc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-[#080e1d] border border-slate-700/80 hover:bg-[#121d38] rounded-md whitespace-nowrap"
                      >
                        <MapPin className="w-3.5 h-3.5 text-sky-400" />
                        Lagekarte
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(inc)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#080e1d] border border-slate-700/80 hover:bg-[#121d38] rounded-md whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Bearbeiten
                        </button>
                      )}
                      {isLeader && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(inc)}
                          title="Einsatznotiz löschen"
                          className="p-1.5 text-slate-400 hover:text-red-400 bg-[#080e1d] border border-slate-700/80 hover:border-red-500/40 rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1224] border border-slate-700/90 rounded-xl w-full max-w-3xl my-8 overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-[#070d1d] border-b border-slate-800 text-white flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {editing ? 'Einsatznotiz bearbeiten' : 'Neue Einsatznotiz anlegen'}
                </h2>
                <p className="text-xs text-slate-400">
                  {APP_BRAND_NAME} · Gekoppelt mit Lagekarte, Mitteln & Maßnahmen
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Einsatznummer
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editing)}
                    maxLength={40}
                    value={incidentNumber}
                    onChange={(e) => setIncidentNumber(e.target.value)}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as IncidentStatus)}
                    className={fieldClass}
                  >
                    <option value="aktiv">Aktiv im Einsatz</option>
                    <option value="in_bearbeitung">In Nachbearbeitung</option>
                    <option value="abgeschlossen">Abgeschlossen</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Arbeitsmodus / Sichtbarkeit
                  </label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as WorkScope)}
                    className={fieldClass}
                  >
                    <option value="amt">Amtsverbund (Gemeinsam)</option>
                    <option value="brigade">Autark (Nur eigene Wehr)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Einsatzstichwort
                  </label>
                  <select
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    className={fieldClass}
                  >
                    {INCIDENT_KEYWORDS.map((kw) => (
                      <option key={kw} value={kw}>
                        {kw}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Schwerpunkt / Verkehrsachse
                  </label>
                  <select
                    value={corridorTag}
                    onChange={(e) => setCorridorTag(e.target.value)}
                    className={fieldClass}
                  >
                    {CORRIDOR_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Kurzbezeichnung / Einsatzmeldung
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="z. B. Verkehrsunfall PKW auf BAB A20 Fahrtrichtung Rostock"
                  className={fieldClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Einsatzort / Straße / Autobahn-km
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="z. B. BAB A20 km 115,2 AS Rostock-West"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Gemeinde / Ortsteil
                  </label>
                  {isWarnowWest ? (
                    <select
                      value={municipality}
                      onChange={(e) => handleMunicipalityChange(e.target.value)}
                      className={fieldClass}
                    >
                      {LOCAL_BRIGADES.map((b) => (
                        <option key={b.id} value={b.municipality}>
                          {b.municipality}
                        </option>
                      ))}
                    </select>
                  ) : activeTenant.municipalities.length > 0 ? (
                    <select
                      value={municipality}
                      onChange={(e) => handleMunicipalityChange(e.target.value)}
                      className={fieldClass}
                    >
                      {!activeTenant.municipalities.includes(municipality) && municipality && (
                        <option value={municipality}>{municipality}</option>
                      )}
                      {activeTenant.municipalities.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={municipality}
                      onChange={(e) => setMunicipality(e.target.value)}
                      className={fieldClass}
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Alarmierungszeit
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={alarmTime}
                    onChange={(e) => setAlarmTime(e.target.value)}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Einsatzende (optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Federführende Wehr
                  </label>
                  <select
                    disabled={!isAdmin || Boolean(editing)}
                    value={brigadeId}
                    onChange={(e) => setBrigadeId(e.target.value as BrigadeId)}
                    className={fieldClass}
                  >
                    {BRIGADES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Einsatzleiter
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={commander}
                    onChange={(e) => setCommander(e.target.value)}
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Mannschaftsstärke
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={personnelCount}
                    onChange={(e) => setPersonnelCount(Number(e.target.value))}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
              </div>

              {/* Beteiligte Wehren & Fahrzeuge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {isWarnowWest
                      ? 'Beteiligte Ortsfeuerwehren'
                      : `Beteiligte Gemeinden / Einheiten (${activeTenant.shortName})`}
                  </label>
                  <div className="border border-slate-700/90 bg-[#080e1d] rounded-lg p-3 max-h-36 overflow-y-auto space-y-1.5">
                    {isWarnowWest
                      ? LOCAL_BRIGADES.map((b) => (
                          <label
                            key={b.id}
                            className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={involvedBrigades.includes(b.id)}
                              onChange={() => toggleBrigade(b.id)}
                              className="rounded border-slate-600 accent-blue-500"
                            />
                            <span>{b.name}</span>
                          </label>
                        ))
                      : (activeTenant.municipalities.length > 0
                          ? activeTenant.municipalities
                          : [activeTenant.seat]
                        ).map((m) => (
                          <label
                            key={m}
                            className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={involvedBrigades.includes(m)}
                              onChange={() => toggleBrigade(m)}
                              className="rounded border-slate-600 accent-blue-500"
                            />
                            <span>FF {m}</span>
                          </label>
                        ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Eingesetzte Fahrzeuge / Mittel ({involvedVehicles.length} gewählt)
                  </label>
                  <div className="border border-slate-700/90 bg-[#080e1d] rounded-lg overflow-hidden">
                    <div className="p-2 border-b border-slate-800">
                      <input
                        type="text"
                        value={modalVehicleSearch}
                        onChange={(e) => setModalVehicleSearch(e.target.value)}
                        placeholder="Landkreis Rostock suchen (Feuerwehr, Funkruf, Typ)..."
                        className="w-full px-2.5 py-1 text-xs border border-slate-700 rounded bg-[#0b1224] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="p-2.5 max-h-36 overflow-y-auto space-y-1.5">
                      {modalFilteredVehicles.length === 0 ? (
                        <div className="text-xs text-slate-500">
                          Keine passenden Fahrzeuge gefunden.
                        </div>
                      ) : (
                        modalFilteredVehicles.map((v) => {
                          const token = getVehicleIncidentToken(v);
                          const isBound = boundMap.has(v.id);
                          return (
                            <label
                              key={v.id}
                              className={`flex items-center gap-2 text-xs cursor-pointer px-1.5 py-1 rounded ${
                                isBound
                                  ? 'bg-amber-950/55 border border-amber-500/45 text-amber-100'
                                  : 'text-slate-200 hover:bg-slate-800/40'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={involvedVehicles.includes(token)}
                                onChange={() => toggleVehicle(token)}
                                className="rounded border-slate-600 accent-blue-500 shrink-0"
                              />
                              <VehicleVisual
                                vehicleType={v.vehicleType}
                                imageUrl={v.imageUrl}
                                badgeText={v.vehicleType}
                                size={20}
                                variant="list"
                              />
                              <span className="truncate flex-1">
                                <span
                                  className={`font-mono-tabular font-semibold ${
                                    isBound ? 'text-amber-300' : 'text-sky-300'
                                  }`}
                                >
                                  {v.callSign || v.vehicleType}
                                </span>{' '}
                                <span className="text-slate-400">
                                  ({v.vehicleType} · {getVehicleDepartmentLabel(v)})
                                </span>
                              </span>
                              {isBound && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 shrink-0">
                                  <Radio className="w-3 h-3" />
                                  Gebunden
                                </span>
                              )}
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Nachbarschaftshilfe / Amtshilfe Freigabe */}
              {(!editing ||
                isAdmin ||
                normalizeTenantId(editing.tenantId) === activeTenant.id) && (
                <div className="p-3.5 rounded-lg bg-[#080e1d] border border-slate-700/90 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Nachbarschaftshilfe / Amtshilfe (Beteiligte Ämter freigeben)
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Standardmäßig sehen nur Kräfte aus {activeTenant.name} diesen Einsatz.
                        Wählen Sie Nachbarämter aus – oder ein Fahrzeug aus einem anderen Amt – um
                        Einsatz, Lagekarte &amp; FwDV 100 gemeinsam freizugeben.
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-tabular text-sky-300 shrink-0">
                      {sharedTenantIds.length === 0
                        ? 'Privat (eigenes Amt)'
                        : `${sharedTenantIds.length} Amt/Ämter freigegeben`}
                    </span>
                  </div>
                  <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 pt-1">
                    {otherTenants.map((t) => {
                      const active = sharedTenantIds.includes(t.id);
                      return (
                        <label
                          key={t.id}
                          className={`flex items-center gap-2 px-2 py-1.5 rounded border text-xs cursor-pointer transition-colors ${
                            active
                              ? 'bg-blue-950/50 border-blue-500/60 text-sky-200'
                              : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleSharedTenant(t.id)}
                            className="rounded border-slate-600 accent-blue-500 shrink-0"
                          />
                          <span className="truncate">{t.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Coordinates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Breitengrad (Lagekarte)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min={47.0}
                    max={55.5}
                    value={lat}
                    onChange={(e) => setLat(Number(e.target.value))}
                    className={`${fieldClass} text-xs font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Längengrad (Lagekarte)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min={5.5}
                    max={15.5}
                    value={lng}
                    onChange={(e) => setLng(Number(e.target.value))}
                    className={`${fieldClass} text-xs font-mono-tabular`}
                  />
                </div>
              </div>

              {!editing && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-950/35 border border-blue-500/30 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSeedMapSymbols}
                    onChange={(e) => setAutoSeedMapSymbols(e.target.checked)}
                    className="mt-0.5 rounded border-slate-600 accent-blue-500"
                  />
                  <span>
                    <strong className="text-white">Direkt mit Lagekarte koppeln:</strong>{' '}
                    Schadensstelle und ausgewählte Fahrzeuge automatisch als verknüpfte Taktische
                    Zeichen (DV 102) auf der Lagekarte anlegen.
                  </span>
                </label>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Einsatznotizen, Mittel & durchgeführte Maßnahmen
                </label>
                <textarea
                  rows={5}
                  maxLength={3000}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Erkundungsergebnis, eingesetzte Mittel, eingeleitete Maßnahmen, Besonderheiten (z. B. Wasserversorgung A20, Übergabe an Polizei/Eigentümer)..."
                  className={fieldClass}
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  {saving
                    ? 'Wird gespeichert...'
                    : editing
                    ? 'Änderungen speichern'
                    : 'Einsatznotiz speichern'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
