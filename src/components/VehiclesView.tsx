import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Map as MapIcon,
  MapPin,
  Pencil,
  Plus,
  Radio,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BRIGADES,
  VEHICLE_TYPES,
  VEHICLE_TYPE_GROUPS,
  getBrigadeById,
  isBrigadeLeaderRole,
} from '../data/warnowWest';
import { DEFAULT_TENANT_ID, PREPARED_TENANTS } from '../data/tenants';
import { ROSTOCK_AMT_GROUPS } from '../data/rostockVehiclesCatalog';
import {
  createVehicle,
  deleteOrHideVehicle,
  upsertVehicle,
} from '../lib/firestoreService';
import {
  buildBoundMarkersMap,
  getVehicleAmtLabel,
  getVehicleDepartmentLabel,
} from '../lib/vehicleBinding';
import {
  isSafeVehicleImageUrl,
  processVehicleImageFile,
} from '../lib/vehicleImage';
import {
  BrigadeId,
  TacticalMarker,
  TenantConfig,
  UserProfile,
  Vehicle,
  WorkScope,
} from '../types';
import { VehicleVisual } from './VehicleVisual';
import { PageHeader } from './PageHeader';

interface VehiclesViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  workMode: WorkScope;
  activeBrigadeId: BrigadeId;
  vehicles: Vehicle[];
  markers: TacticalMarker[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onFocusMarker?: (marker: TacticalMarker) => void;
  onPlaceOnMap?: (vehicle: Vehicle) => void;
}

const ALL_KNOWN_VEHICLE_TYPES = Array.from(
  new Set([
    ...VEHICLE_TYPES,
    'LF 8',
    'LF 8/6',
    'LF 10/6',
    'LF 16/12',
    'LF 20/16',
    'LF 16-TS',
    'LF KatS',
    'HLF 10/6',
    'HLF 20/16',
    'TLF 16',
    'TLF 16/25',
    'TLF-W M-V',
    'GTLF',
    'KTLF',
    'KLF',
    'DLK 18-12',
    'TMB F32 TLK',
    'MTW (MTF)',
    'MZF',
    'RW 1',
    'RW 2 - Kran',
    'GW-G 2',
    'GW-Dekon P',
    'GW-Öl',
    'GW-KatS',
    'SW 2000 (Tr.)',
    'CBRN-ErkW',
    'First Responder',
    'Amphibienfahrzeug',
    'Quad',
    'Krad',
    'RTB 1',
    'RTB 2',
    'Schlauchboot',
    'FwA Schlauch',
    'FwA TS (TSA)',
    'FwA Rettungsboot',
    'FwA Öl',
    'FwA Ölskimmer',
    'FwA Logistik',
    'FwA Technische Hilfeleistung',
    'FwA Rüstsatz Bahn',
    'FwA Schaummittel',
    'FwA Pulver',
    'FwA CO2',
    'FwA NEA',
    'FwA Stromerzeuger 50KVA',
    'FwA JF',
    'FwA (sonst.)',
    'FKH (Feldkochherd)',
    'STA',
    'Ölwehr-Bootstrailer',
    'Anhänger (einachsig)',
    'Anhänger (zweiachsig)',
    'sonstige KFZ',
  ])
);

const INITIAL_VISIBLE_COUNT = 60;

function inferBrigadeIdFromDept(tenantId: string, dept: string): BrigadeId {
  if (tenantId !== DEFAULT_TENANT_ID) return 'amt';
  const lower = dept.toLowerCase();
  if (lower.includes('elmenhorst') || lower.includes('lichtenhagen')) return 'elmenhorst';
  if (lower.includes('kritzmow') || lower.includes('schwaß') || lower.includes('schwass'))
    return 'kritzmow';
  if (lower.includes('lambrechtshagen')) return 'lambrechtshagen';
  if (lower.includes('papendorf')) return 'papendorf';
  if (lower.includes('pölchow') || lower.includes('poelchow')) return 'poelchow';
  if (lower.includes('stäbelow') || lower.includes('staebelow')) return 'staebelow';
  if (lower.includes('ziesendorf')) return 'ziesendorf';
  return 'amt';
}

export const VehiclesView: React.FC<VehiclesViewProps> = ({
  currentUser,
  activeTenant,
  workMode,
  activeBrigadeId,
  vehicles,
  markers,
  loading,
  onRefresh,
  onFocusMarker,
  onPlaceOnMap,
}) => {
  const isAdmin = currentUser.role === 'amtswehrfuehrer';
  const canCreate = isAdmin || isBrigadeLeaderRole(currentUser.role);

  const [fleetScope, setFleetScope] = useState<'tenant' | 'all'>('tenant');
  const [amtFilter, setAmtFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [onlyBound, setOnlyBound] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_COUNT);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadingRowId, setUploadingRowId] = useState<string | null>(null);
  const [rowUploadError, setRowUploadError] = useState<string | null>(null);
  const quickUploadTargetRef = useRef<Vehicle | null>(null);
  const quickFileInputRef = useRef<HTMLInputElement | null>(null);
  const modalFileInputRef = useRef<HTMLInputElement | null>(null);

  // Form fields (NO FMS anywhere)
  const [formTenantId, setFormTenantId] = useState<string>(activeTenant.id);
  const [formAmtName, setFormAmtName] = useState<string>(activeTenant.name);
  const [formMunicipality, setFormMunicipality] = useState<string>(activeTenant.seat);
  const [formFireDepartment, setFormFireDepartment] = useState<string>('');
  const [callSign, setCallSign] = useState('');
  const [vehicleType, setVehicleType] = useState('HLF 20');
  const [buildYear, setBuildYear] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [brigadeId, setBrigadeId] = useState<BrigadeId>(
    currentUser.brigadeId === 'amt' ? 'staebelow' : currentUser.brigadeId
  );
  const [scope, setScope] = useState<WorkScope>('amt');
  const [crewSize, setCrewSize] = useState('1/8');
  const [waterLiters, setWaterLiters] = useState(2000);
  const [paCount, setPaCount] = useState(4);
  const [foamLiters, setFoamLiters] = useState(0);
  const [equipment, setEquipment] = useState('');
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [processingImage, setProcessingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  // Keep vehicle list anchored to logged-in Amt on tenant switch (user can still open Landkreis Amtshilfe anytime)
  useEffect(() => {
    setFleetScope('tenant');
    setAmtFilter('all');
    setDepartmentFilter('all');
  }, [activeTenant.id]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleLimit(INITIAL_VISIBLE_COUNT);
  }, [fleetScope, amtFilter, departmentFilter, onlyBound, searchTerm]);

  // Reset department filter when Amt changes
  useEffect(() => {
    setDepartmentFilter('all');
  }, [fleetScope, amtFilter]);

  // Live mapping: vehicle.id -> TacticalMarker currently placed on the Lagekarte
  const boundMap = useMemo(() => buildBoundMarkersMap(vehicles, markers), [vehicles, markers]);

  // All Ämter options (catalog + any custom)
  const amtOptions = useMemo(() => {
    const map = new Map<string, { tenantId: string; amtName: string; count: number }>();
    for (const grp of ROSTOCK_AMT_GROUPS) {
      map.set(grp.tenantId, {
        tenantId: grp.tenantId,
        amtName: grp.amtName,
        count: 0,
      });
    }
    for (const v of vehicles) {
      const tid = v.tenantId || DEFAULT_TENANT_ID;
      const existing = map.get(tid) || {
        tenantId: tid,
        amtName: getVehicleAmtLabel(v),
        count: 0,
      };
      existing.count += 1;
      map.set(tid, existing);
    }
    return Array.from(map.values())
      .filter((a) => a.count > 0)
      .sort((a, b) => {
        if (a.tenantId === activeTenant.id) return -1;
        if (b.tenantId === activeTenant.id) return 1;
        if (a.tenantId === DEFAULT_TENANT_ID) return -1;
        if (b.tenantId === DEFAULT_TENANT_ID) return 1;
        return a.amtName.localeCompare(b.amtName, 'de');
      });
  }, [vehicles, activeTenant.id]);

  // Vehicles scoped to current Amt or full Landkreis Rostock
  const scopedVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      const vTenant = v.tenantId || DEFAULT_TENANT_ID;
      if (fleetScope === 'tenant') {
        if (vTenant !== activeTenant.id) return false;
        if (
          activeTenant.id === DEFAULT_TENANT_ID &&
          workMode === 'brigade' &&
          activeBrigadeId !== 'amt'
        ) {
          return v.brigadeId === activeBrigadeId;
        }
        return true;
      }
      if (amtFilter !== 'all' && vTenant !== amtFilter) return false;
      return true;
    });
  }, [vehicles, fleetScope, activeTenant.id, workMode, activeBrigadeId, amtFilter]);

  // Department options within current Amt/scope
  const departmentOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of scopedVehicles) {
      const dept = getVehicleDepartmentLabel(v);
      counts.set(dept, (counts.get(dept) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }, [scopedVehicles]);

  // Final filtered & sorted list (bound vehicles first when helpful, otherwise sorted cleanly by Amt -> Feuerwehr -> Typ)
  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = scopedVehicles.filter((v) => {
      if (departmentFilter !== 'all' && getVehicleDepartmentLabel(v) !== departmentFilter) {
        return false;
      }
      if (onlyBound && !boundMap.has(v.id)) {
        return false;
      }
      if (!q) return true;
      const dept = getVehicleDepartmentLabel(v).toLowerCase();
      const amt = getVehicleAmtLabel(v).toLowerCase();
      return (
        v.callSign.toLowerCase().includes(q) ||
        v.vehicleType.toLowerCase().includes(q) ||
        dept.includes(q) ||
        amt.includes(q) ||
        (v.municipality || '').toLowerCase().includes(q) ||
        (v.buildYear || '').toLowerCase().includes(q) ||
        v.licensePlate.toLowerCase().includes(q) ||
        v.equipment.toLowerCase().includes(q) ||
        v.notes.toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      // Bound vehicles float to top so dispatchers immediately spot active resources
      const aBound = boundMap.has(a.id) ? 0 : 1;
      const bBound = boundMap.has(b.id) ? 0 : 1;
      if (aBound !== bBound) return aBound - bBound;

      const amtA = getVehicleAmtLabel(a);
      const amtB = getVehicleAmtLabel(b);
      if (amtA !== amtB) {
        if (a.tenantId === activeTenant.id) return -1;
        if (b.tenantId === activeTenant.id) return 1;
        return amtA.localeCompare(amtB, 'de');
      }
      const deptA = getVehicleDepartmentLabel(a);
      const deptB = getVehicleDepartmentLabel(b);
      if (deptA !== deptB) return deptA.localeCompare(deptB, 'de');
      return a.vehicleType.localeCompare(b.vehicleType, 'de');
    });
  }, [scopedVehicles, departmentFilter, onlyBound, searchTerm, boundMap, activeTenant.id]);

  // KPI metrics (Zero FMS!)
  const boundInScopeCount = useMemo(
    () => scopedVehicles.filter((v) => boundMap.has(v.id)).length,
    [scopedVehicles, boundMap]
  );
  const totalBoundAllCount = useMemo(
    () => vehicles.filter((v) => boundMap.has(v.id)).length,
    [vehicles, boundMap]
  );
  const totalWaterFiltered = useMemo(
    () => filtered.reduce((sum, v) => sum + (v.waterLiters || 0), 0),
    [filtered]
  );
  const totalPaFiltered = useMemo(
    () => filtered.reduce((sum, v) => sum + (v.paCount || 0), 0),
    [filtered]
  );

  const tenantVehicleCount = useMemo(
    () => vehicles.filter((v) => (v.tenantId || DEFAULT_TENANT_ID) === activeTenant.id).length,
    [vehicles, activeTenant.id]
  );

  const visibleRows = filtered.slice(0, visibleLimit);

  const openCreateModal = () => {
    const selectedTenantId =
      fleetScope === 'all' && amtFilter !== 'all' ? amtFilter : activeTenant.id;
    const tenantMeta =
      PREPARED_TENANTS.find((t) => t.id === selectedTenantId) || activeTenant;

    const defaultBrigade: BrigadeId =
      selectedTenantId === DEFAULT_TENANT_ID
        ? isAdmin && activeBrigadeId !== 'amt'
          ? activeBrigadeId
          : currentUser.brigadeId === 'amt'
            ? 'staebelow'
            : currentUser.brigadeId
        : 'amt';
    const bMeta = getBrigadeById(defaultBrigade);

    setEditing(null);
    setFormTenantId(tenantMeta.id);
    setFormAmtName(tenantMeta.name);
    setFormMunicipality(
      selectedTenantId === DEFAULT_TENANT_ID ? bMeta.municipality : tenantMeta.seat
    );
    setFormFireDepartment(
      selectedTenantId === DEFAULT_TENANT_ID ? bMeta.name : `FF ${tenantMeta.seat}`
    );
    setCallSign('');
    setVehicleType('HLF 20');
    setBuildYear(String(new Date().getFullYear()));
    setLicensePlate('');
    setBrigadeId(defaultBrigade);
    setScope(workMode);
    setCrewSize('1/8');
    setWaterLiters(2000);
    setPaCount(4);
    setFoamLiters(0);
    setEquipment('');
    setNotes('');
    setImageUrl('');
    setImageUrlInput('');
    setImageError(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (v: Vehicle) => {
    const tid = v.tenantId || DEFAULT_TENANT_ID;
    const tenantMeta = PREPARED_TENANTS.find((t) => t.id === tid);

    setEditing(v);
    setFormTenantId(tid);
    setFormAmtName(v.amtName || tenantMeta?.name || 'Amt Warnow-West');
    setFormMunicipality(v.municipality || tenantMeta?.seat || '');
    setFormFireDepartment(getVehicleDepartmentLabel(v));
    setCallSign(v.callSign || '');
    setVehicleType(v.vehicleType);
    setBuildYear(v.buildYear || '');
    setLicensePlate(v.licensePlate || '');
    setBrigadeId(v.brigadeId);
    setScope(v.scope);
    setCrewSize(v.crewSize || '1/8');
    setWaterLiters(v.waterLiters || 0);
    setPaCount(v.paCount || 0);
    setFoamLiters(v.foamLiters || 0);
    setEquipment(v.equipment || '');
    setNotes(v.notes || '');
    const existingImg = isSafeVehicleImageUrl(v.imageUrl) ? v.imageUrl : '';
    setImageUrl(existingImg);
    setImageUrlInput(existingImg.startsWith('https://') ? existingImg : '');
    setImageError(null);
    setFormError(null);
    setModalOpen(true);
  };

  const handleModalImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessingImage(true);
    setImageError(null);
    try {
      const processed = await processVehicleImageFile(file);
      setImageUrl(processed);
      setImageUrlInput('');
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Fahrzeuggrafik konnte nicht verarbeitet werden.'
      );
    } finally {
      setProcessingImage(false);
    }
  };

  const handleApplyExternalImageUrl = (raw: string) => {
    setImageUrlInput(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setImageError(null);
      if (imageUrl.startsWith('https://')) setImageUrl('');
      return;
    }
    if (isSafeVehicleImageUrl(trimmed) && trimmed.startsWith('https://')) {
      setImageUrl(trimmed);
      setImageError(null);
    } else {
      setImageError('Bitte eine gültige Bild-URL beginnend mit https:// eingeben.');
    }
  };

  const triggerQuickRowImageUpload = (v: Vehicle) => {
    setRowUploadError(null);
    quickUploadTargetRef.current = v;
    quickFileInputRef.current?.click();
  };

  const handleQuickRowFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const target = quickUploadTargetRef.current;
    quickUploadTargetRef.current = null;
    if (!file || !target) return;

    setUploadingRowId(target.id);
    setRowUploadError(null);
    try {
      const processed = await processVehicleImageFile(file);
      await upsertVehicle(currentUser.uid, target.id, {
        callSign: target.callSign,
        vehicleType: target.vehicleType,
        licensePlate: target.licensePlate || '',
        brigadeId: target.brigadeId,
        scope: target.scope,
        fmsStatus: '2',
        crewSize: target.crewSize || '—',
        waterLiters: target.waterLiters || 0,
        foamLiters: target.foamLiters || 0,
        equipment: target.equipment || '',
        notes: target.notes || '',
        tenantId: target.tenantId,
        amtName: target.amtName,
        municipality: target.municipality,
        fireDepartment: getVehicleDepartmentLabel(target),
        buildYear: target.buildYear || '',
        paCount: target.paCount || 0,
        imageUrl: processed,
        deleted: false,
      });
      await onRefresh();
      setSaveNotice(
        `Fahrzeuggrafik für „${target.vehicleType}${target.callSign ? ` (${target.callSign})` : ''}“ gespeichert — wird automatisch auf der Lagekarte verwendet.`
      );
    } catch (err) {
      setRowUploadError(
        err instanceof Error
          ? err.message
          : 'Fahrzeuggrafik konnte nicht gespeichert werden.'
      );
    } finally {
      setUploadingRowId(null);
    }
  };

  const handleTenantChangeInModal = (nextTenantId: string) => {
    setFormTenantId(nextTenantId);
    const meta = PREPARED_TENANTS.find((t) => t.id === nextTenantId);
    if (meta) {
      setFormAmtName(meta.name);
      setFormMunicipality(meta.seat);
      if (nextTenantId === DEFAULT_TENANT_ID) {
        const nextB: BrigadeId = brigadeId === 'amt' ? 'staebelow' : brigadeId;
        setBrigadeId(nextB);
        setFormFireDepartment(getBrigadeById(nextB).name);
      } else {
        setBrigadeId('amt');
        if (!editing) {
          setFormFireDepartment(`FF ${meta.seat}`);
        }
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const effectiveTenantId = isAdmin ? formTenantId : editing?.tenantId || DEFAULT_TENANT_ID;
      const effectiveTenantMeta = PREPARED_TENANTS.find((t) => t.id === effectiveTenantId);
      const effectiveAmtName =
        effectiveTenantMeta?.name || formAmtName.trim() || 'Amt Warnow-West';
      const effectiveDept = formFireDepartment.trim() || getBrigadeById(brigadeId).name;
      const effectiveBrigade: BrigadeId = isAdmin
        ? effectiveTenantId === DEFAULT_TENANT_ID
          ? brigadeId !== 'amt'
            ? brigadeId
            : inferBrigadeIdFromDept(effectiveTenantId, effectiveDept)
          : 'amt'
        : editing
          ? editing.brigadeId
          : currentUser.brigadeId;

      const safeImage = isSafeVehicleImageUrl(imageUrl) ? imageUrl : '';
      const payload: Omit<Vehicle, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'> = {
        callSign: callSign.trim(),
        vehicleType: vehicleType.trim() || 'HLF 20',
        licensePlate: licensePlate.trim(),
        brigadeId: effectiveBrigade,
        scope,
        fmsStatus: '2', // Internal schema default; FMS is not used or shown in the UI
        crewSize: crewSize.trim() || '—',
        waterLiters: Math.max(0, Math.min(30000, Number(waterLiters) || 0)),
        foamLiters: Math.max(0, Math.min(5000, Number(foamLiters) || 0)),
        paCount: Math.max(0, Math.min(20, Number(paCount) || 0)),
        equipment: equipment.trim(),
        notes: notes.trim(),
        tenantId: effectiveTenantId,
        amtName: effectiveAmtName,
        municipality: formMunicipality.trim() || effectiveTenantMeta?.seat || '',
        fireDepartment: effectiveDept,
        buildYear: buildYear.trim(),
        imageUrl: safeImage,
        deleted: false,
      };

      if (editing) {
        await upsertVehicle(currentUser.uid, editing.id, payload);
      } else {
        await createVehicle(currentUser.uid, payload);
      }
      setModalOpen(false);
      await onRefresh();
      setSaveNotice(
        safeImage
          ? `Fahrzeug „${payload.vehicleType}${payload.callSign ? ` (${payload.callSign})` : ''}“ inkl. Fahrzeuggrafik gespeichert — auf der Lagekarte aktiv.`
          : `Fahrzeug „${payload.vehicleType}${payload.callSign ? ` (${payload.callSign})` : ''}“ gespeichert.`
      );
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Änderungen konnten nicht gespeichert werden. Bitte erneut versuchen.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (v: Vehicle) => {
    setDeletingId(v.id);
    try {
      await deleteOrHideVehicle(currentUser.uid, v);
      await onRefresh();
    } finally {
      setDeletingId(null);
    }
  };

  const fieldClass =
    'w-full px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 disabled:opacity-50 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-6">
      {/* Hidden Quick-Upload File Input for 1-click Vehicle Graphic Upload per Row */}
      <input
        ref={quickFileInputRef}
        type="file"
        accept="image/png,image/webp,image/jpeg,image/gif,image/svg+xml,.png,.webp,.jpg,.jpeg,.gif,.svg"
        onChange={(e) => void handleQuickRowFileSelected(e)}
        className="hidden"
      />

      <PageHeader
        kicker={`Fahrzeuge & Einsatzmittel · ${activeTenant.name}`}
        title={`Fahrzeuge · ${activeTenant.name}`}
        subtitle="Verwalten Sie die Fahrzeuge Ihres Amtes oder greifen Sie bei Amtshilfe auf weitere Wehren zu. Gebundene Fahrzeuge auf der Lagekarte werden automatisch hervorgehoben."
        guideSteps={[
          {
            title: 'Bereich wählen & suchen',
            detail: 'Standardmäßig sehen Sie die Fahrzeuge Ihres Amtes. Über den Umschalter öffnen Sie bei Bedarf weitere Wehren zur Amtshilfe.',
          },
          {
            title: 'Fahrzeuggrafik hinterlegen',
            detail: 'Laden Sie pro Fahrzeug ein eigenes Bild hoch — es erscheint automatisch auf der Lagekarte statt des Standardsymbols.',
          },
          {
            title: 'Auf Lagekarte setzen',
            detail: 'Mit „Auf Karte“ platzieren Sie ein Fahrzeug direkt im Einsatz. Es wechselt automatisch auf „Im Einsatz gebunden“.',
          },
        ]}
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Fahrzeug anlegen
            </button>
          ) : undefined
        }
      />

      {rowUploadError && (
        <div className="px-4 py-3 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 flex items-center justify-between gap-3">
          <span>{rowUploadError}</span>
          <button
            type="button"
            onClick={() => setRowUploadError(null)}
            className="text-red-300 hover:text-white"
            aria-label="Hinweis schließen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {saveNotice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-xs text-emerald-200 flex items-center justify-between gap-3">
          <span>{saveNotice}</span>
          <button
            type="button"
            onClick={() => setSaveNotice(null)}
            className="text-emerald-300 hover:text-white"
            aria-label="Meldung schließen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4-Column Flat Operational Summary Strip (Zero FMS) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-[#0b1224] border border-slate-800/90 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-400">Fahrzeuge in Auswahl</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono-tabular text-white">
              {filtered.length}
            </span>
            <span className="text-xs text-slate-400">von {vehicles.length} gesamt</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOnlyBound((v) => !v)}
          className={`p-4 sm:p-5 text-left transition-colors ${
            onlyBound
              ? 'bg-amber-950/60'
              : totalBoundAllCount > 0
                ? 'hover:bg-amber-950/30'
                : 'hover:bg-[#101a31]'
          }`}
        >
          <div className="text-xs font-medium text-slate-400 flex items-center justify-between gap-2">
            <span>Im Einsatz gebunden</span>
            {onlyBound && (
              <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wide">
                Filter aktiv
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-2xl sm:text-3xl font-bold font-mono-tabular ${
                boundInScopeCount > 0 ? 'text-amber-400' : 'text-slate-300'
              }`}
            >
              {boundInScopeCount}
            </span>
            <span className="text-xs text-slate-400">
              auf Lagekarte{totalBoundAllCount !== boundInScopeCount ? ` (${totalBoundAllCount} LK)` : ''}
            </span>
          </div>
        </button>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-400">Löschwasser (Auswahl)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono-tabular text-sky-400">
              {totalWaterFiltered.toLocaleString('de-DE')}
            </span>
            <span className="text-xs text-slate-400">Liter</span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-400">PA-Geräte (Auswahl)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono-tabular text-emerald-400">
              {totalPaFiltered.toLocaleString('de-DE')}
            </span>
            <span className="text-xs text-slate-400">Stück</span>
          </div>
        </div>
      </section>

      {/* Filters Toolbar */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Scope Toggle */}
          <div className="inline-flex items-center p-1 bg-[#050914] border border-slate-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setFleetScope('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                fleetScope === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Gesamter Landkreis Rostock ({vehicles.length})
            </button>
            <button
              type="button"
              onClick={() => setFleetScope('tenant')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                fleetScope === 'tenant'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {activeTenant.shortName} ({tenantVehicleCount})
            </button>
          </div>

          {/* Live Bound Filter Toggle */}
          <button
            type="button"
            onClick={() => setOnlyBound((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap self-start lg:self-auto ${
              onlyBound
                ? 'bg-amber-500/20 text-amber-200 border-amber-500'
                : boundInScopeCount > 0
                  ? 'bg-amber-950/35 text-amber-300 border-amber-500/45 hover:bg-amber-950/60'
                  : 'bg-[#080e1d] text-slate-300 border-slate-700/90 hover:text-white'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                boundInScopeCount > 0 ? 'bg-amber-400 animate-pulse' : 'bg-slate-600'
              }`}
            />
            Nur im Einsatz gebunden ({boundInScopeCount})
          </button>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Suche nach Funkruf (z. B. 098/01/42/01), Feuerwehr, Typ (HLF, DLK, TLF), Amt, Baujahr..."
              className="w-full pl-9 pr-8 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                aria-label="Suche leeren"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {fleetScope === 'all' && (
            <select
              value={amtFilter}
              onChange={(e) => setAmtFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Alle Ämter & Städte ({amtOptions.length})</option>
              {amtOptions.map((a) => (
                <option key={a.tenantId} value={a.tenantId}>
                  {a.amtName} ({a.count})
                </option>
              ))}
            </select>
          )}

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500 max-w-full lg:max-w-[260px]"
          >
            <option value="all">Alle Feuerwehren ({departmentOptions.length})</option>
            {departmentOptions.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name} ({d.count})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Fleet Table */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 bg-slate-800/60 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-400">
              {onlyBound
                ? 'Derzeit ist kein Fahrzeug aus dieser Auswahl auf der Lagekarte platziert.'
                : 'Keine Fahrzeuge für diese Filterkriterien gefunden.'}
            </p>
            <div className="flex items-center justify-center gap-2">
              {(onlyBound || searchTerm || amtFilter !== 'all' || departmentFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setOnlyBound(false);
                    setSearchTerm('');
                    setAmtFilter('all');
                    setDepartmentFilter('all');
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#080e1d] border border-slate-700 hover:bg-[#121d38] rounded-lg"
                >
                  Filter zurücksetzen
                </button>
              )}
              {canCreate && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Fahrzeug anlegen
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#080e1d] text-xs font-semibold text-slate-400">
                    <th className="py-3 px-5">Fahrzeug & Funkruf</th>
                    <th className="py-3 px-4">Feuerwehr & Amt</th>
                    <th className="py-3 px-4 whitespace-nowrap">Baujahr</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Löschwasser / PA</th>
                    <th className="py-3 px-4 whitespace-nowrap">Lagekarte</th>
                    <th className="py-3 px-5 text-right whitespace-nowrap">Aktionen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {visibleRows.map((v) => {
                    const boundMarker = boundMap.get(v.id);
                    const isBound = Boolean(boundMarker);
                    const deptLabel = getVehicleDepartmentLabel(v);
                    const amtLabel = getVehicleAmtLabel(v);
                    const canManageRow =
                      isAdmin ||
                      (isBrigadeLeaderRole(currentUser.role) &&
                        (v.tenantId || DEFAULT_TENANT_ID) === DEFAULT_TENANT_ID &&
                        currentUser.brigadeId === v.brigadeId);

                    return (
                      <tr
                        key={v.id}
                        className={`transition-colors align-top ${
                          isBound
                            ? 'bg-amber-950/55 hover:bg-amber-950/75 border-l-4 border-l-amber-500'
                            : 'hover:bg-[#101a31]'
                        }`}
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-start gap-3">
                            <div className="shrink-0 flex flex-col items-center min-w-[58px]">
                              {v.callSign && (
                                <div
                                  className={`mb-0.5 px-1.5 py-0.25 rounded text-[9px] font-mono-tabular font-bold max-w-[130px] truncate border ${
                                    isBound
                                      ? 'bg-amber-950 border-amber-400/80 text-amber-200'
                                      : 'bg-[#071126] border-sky-400/70 text-sky-300'
                                  }`}
                                >
                                  {v.callSign}
                                </div>
                              )}
                              <VehicleVisual
                                vehicleType={v.vehicleType}
                                imageUrl={v.imageUrl}
                                badgeText={v.vehicleType}
                                size={36}
                                variant="list"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`font-bold text-sm ${
                                    isBound ? 'text-amber-100' : 'text-white'
                                  }`}
                                >
                                  {v.vehicleType}
                                </span>
                                {v.callSign ? (
                                  <span
                                    className={`font-mono-tabular text-xs font-semibold ${
                                      isBound ? 'text-amber-300' : 'text-sky-300'
                                    }`}
                                  >
                                    {v.callSign}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-slate-500">ohne Funkruf</span>
                                )}
                                {isSafeVehicleImageUrl(v.imageUrl) && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                                    <ImageIcon className="w-3 h-3" />
                                    Fahrzeuggrafik
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                {v.crewSize && v.crewSize !== '—' && (
                                  <span className="font-mono-tabular">Stärke {v.crewSize}</span>
                                )}
                                {v.licensePlate && (
                                  <span className="font-mono-tabular">· {v.licensePlate}</span>
                                )}
                                {v.notes && (
                                  <span className="text-slate-400">· {v.notes}</span>
                                )}
                              </div>
                              {v.equipment && (
                                <div className="text-[11px] text-slate-400 mt-0.5 max-w-md truncate">
                                  {v.equipment}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div
                            className={`text-sm font-semibold ${
                              isBound ? 'text-amber-100' : 'text-slate-100'
                            }`}
                          >
                            {deptLabel}
                          </div>
                          <div className="text-xs text-slate-400">
                            {amtLabel}
                            {v.municipality && v.municipality !== amtLabel
                              ? ` · ${v.municipality}`
                              : ''}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-mono-tabular text-xs text-slate-300 whitespace-nowrap">
                          {v.buildYear || '—'}
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono-tabular text-xs whitespace-nowrap">
                          <div
                            className={`font-semibold ${
                              v.waterLiters > 0 ? 'text-sky-300' : 'text-slate-500'
                            }`}
                          >
                            {v.waterLiters > 0
                              ? `${v.waterLiters.toLocaleString('de-DE')} L`
                              : '—'}
                          </div>
                          <div className="text-slate-400 mt-0.5">
                            {v.paCount && v.paCount > 0 ? `${v.paCount} Stück PA` : '—'}
                            {v.foamLiters > 0 ? ` · ${v.foamLiters} L Schaum` : ''}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isBound && boundMarker ? (
                            <div className="space-y-1">
                              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                                <Radio className="w-3.5 h-3.5 text-amber-400 animate-pulse shrink-0" />
                                <span>Im Einsatz gebunden</span>
                              </div>
                              {onFocusMarker && (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => onFocusMarker(boundMarker)}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-200 hover:text-white underline underline-offset-2"
                                  >
                                    <MapPin className="w-3 h-3" />
                                    Auf Karte zeigen
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <div className="text-xs text-slate-500">Nicht auf Lagekarte</div>
                              {onPlaceOnMap && (
                                <button
                                  type="button"
                                  onClick={() => onPlaceOnMap(v)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300"
                                >
                                  <MapIcon className="w-3 h-3" />
                                  Auf Lagekarte setzen
                                </button>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {canManageRow ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={uploadingRowId === v.id}
                                onClick={() => triggerQuickRowImageUpload(v)}
                                className={`p-1.5 border rounded-md transition-colors disabled:opacity-50 ${
                                  isSafeVehicleImageUrl(v.imageUrl)
                                    ? 'text-emerald-300 bg-emerald-950/50 border-emerald-500/50 hover:bg-emerald-900/60'
                                    : 'text-sky-300 bg-[#080e1d] border-slate-700/80 hover:border-sky-500/60 hover:bg-[#121d38]'
                                }`}
                                title={
                                  isSafeVehicleImageUrl(v.imageUrl)
                                    ? 'Fahrzeuggrafik ersetzen'
                                    : 'Fahrzeuggrafik hochladen'
                                }
                              >
                                {uploadingRowId === v.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <ImagePlus className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(v)}
                                className="p-1.5 text-slate-300 hover:text-white bg-[#080e1d] border border-slate-700/80 hover:bg-[#121d38] rounded-md"
                                title="Fahrzeug bearbeiten"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === v.id}
                                onClick={() => void handleDelete(v)}
                                className="p-1.5 text-slate-400 hover:text-red-400 bg-[#080e1d] border border-slate-700/80 hover:border-red-500/40 rounded-md disabled:opacity-40"
                                title="Fahrzeug entfernen"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filtered.length > visibleLimit && (
              <div className="px-5 py-3.5 border-t border-slate-800 bg-[#080e1d] flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-slate-400 font-mono-tabular">
                  Zeige {visibleRows.length} von {filtered.length} Fahrzeugen
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + 100)}
                    className="px-3 py-1.5 font-semibold text-sky-300 bg-[#0f1930] border border-blue-500/40 hover:bg-[#162544] rounded-md"
                  >
                    + 100 weitere anzeigen
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filtered.length)}
                    className="px-3 py-1.5 font-medium text-slate-300 hover:text-white border border-slate-700 rounded-md"
                  >
                    Alle {filtered.length} anzeigen
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create / Edit Vehicle Modal (Zero FMS) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1224] border border-slate-700/90 rounded-xl w-full max-w-2xl my-8 overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-[#070d1d] border-b border-slate-800 text-white flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {editing ? 'Fahrzeug bearbeiten' : 'Neues Fahrzeug anlegen'}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Änderungen werden dauerhaft gespeichert und stehen sofort auf der Lagekarte bereit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {/* Amt / Kommune + Feuerwehr */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Amt / Amtsfreie Stadt oder Gemeinde
                  </label>
                  <select
                    disabled={!isAdmin}
                    value={formTenantId}
                    onChange={(e) => handleTenantChangeInModal(e.target.value)}
                    className={fieldClass}
                  >
                    {PREPARED_TENANTS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Feuerwehr / Einheit
                  </label>
                  {formTenantId === DEFAULT_TENANT_ID ? (
                    <div className="space-y-1.5">
                      <select
                        disabled={!isAdmin}
                        value={brigadeId}
                        onChange={(e) => {
                          const nextB = e.target.value as BrigadeId;
                          setBrigadeId(nextB);
                          const bMeta = getBrigadeById(nextB);
                          setFormFireDepartment(bMeta.name);
                          setFormMunicipality(bMeta.municipality);
                        }}
                        className={fieldClass}
                      >
                        {BRIGADES.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        maxLength={100}
                        value={formFireDepartment}
                        onChange={(e) => setFormFireDepartment(e.target.value)}
                        placeholder="z. B. FF Stäbelow oder FF Schwaß"
                        className={`${fieldClass} text-xs`}
                      />
                    </div>
                  ) : (
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={formFireDepartment}
                      onChange={(e) => setFormFireDepartment(e.target.value)}
                      placeholder="z. B. FF Bützow, FF Barlachstadt Güstrow"
                      className={fieldClass}
                    />
                  )}
                </div>
              </div>

              {/* Fahrzeugtyp + Funkruf */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Fahrzeug- / Einsatzmitteltyp
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    list="lro-vehicle-types"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    placeholder="z. B. HLF 20, TLF 3000, DLK 23-12, Anhänger"
                    className={fieldClass}
                  />
                  <datalist id="lro-vehicle-types">
                    {ALL_KNOWN_VEHICLE_TYPES.map((t) => (
                      <option key={t} value={t} />
                    ))}
                    {VEHICLE_TYPE_GROUPS.flatMap((g) => g.types).map((t) => (
                      <option key={`grp_${t}`} value={t} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Funkruf / Funkkenner (BOS, optional bei Anhängern)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={callSign}
                    onChange={(e) => setCallSign(e.target.value)}
                    placeholder="z. B. Flo. 098/01/42/01"
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
              </div>

              {/* Fahrzeuggrafik Upload & Live Map Preview */}
              <div className="rounded-xl bg-[#080e1d] border border-blue-500/35 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="shrink-0 flex flex-col items-center justify-center min-w-[144px] min-h-[86px] px-3 py-2 rounded-lg bg-[#050914] border border-slate-800">
                    {callSign.trim() && (
                      <div className="mb-1 px-1.5 py-0.25 rounded bg-[#071126] border border-sky-400/75 text-[10px] font-mono-tabular font-bold text-sky-300 max-w-[136px] truncate">
                        {callSign.trim()}
                      </div>
                    )}
                    <VehicleVisual
                      vehicleType={vehicleType}
                      imageUrl={imageUrl}
                      badgeText={vehicleType}
                      size={42}
                      variant="preview"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Fahrzeuggrafik für Lagekarte & Fahrzeugliste</span>
                        {isSafeVehicleImageUrl(imageUrl) ? (
                          <span className="text-[10px] font-semibold text-emerald-300">
                            ● Grafik aktiv
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">
                            Standard-Symbol
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                        {isSafeVehicleImageUrl(imageUrl)
                          ? 'Diese Fahrzeuggrafik wird auf der Lagekarte (Google Maps & Weißes Blatt) direkt anstelle des Taktischen Zeichens angezeigt.'
                          : 'Laden Sie eine Fahrzeuggrafik hoch (PNG/WebP mit transparentem Hintergrund empfohlen, auch JPG/SVG). Sobald ein Bild hinterlegt ist, erscheint dieses statt des Symbolbilds.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={modalFileInputRef}
                        type="file"
                        accept="image/png,image/webp,image/jpeg,image/gif,image/svg+xml,.png,.webp,.jpg,.jpeg,.gif,.svg"
                        onChange={(e) => void handleModalImageFileChange(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={processingImage}
                        onClick={() => modalFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors"
                      >
                        {processingImage ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        {processingImage
                          ? 'Optimiere Grafik...'
                          : isSafeVehicleImageUrl(imageUrl)
                            ? 'Andere Grafik wählen'
                            : 'Fahrzeuggrafik hochladen'}
                      </button>

                      {isSafeVehicleImageUrl(imageUrl) && (
                        <button
                          type="button"
                          onClick={() => {
                            setImageUrl('');
                            setImageUrlInput('');
                            setImageError(null);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-300 bg-red-950/40 border border-red-500/40 hover:bg-red-950/70 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Grafik entfernen
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Alternativ: Direkte Bild-URL einfügen (https://...)
                  </label>
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => handleApplyExternalImageUrl(e.target.value)}
                    placeholder="https://beispiel.de/grafiken/hlf20.png"
                    className={`${fieldClass} text-xs`}
                  />
                </div>

                {imageError && (
                  <div className="text-xs text-red-300 bg-red-950/50 border border-red-500/40 rounded-lg px-3 py-2">
                    {imageError}
                  </div>
                )}
              </div>

              {/* Baujahr, Gemeinde, Kennzeichen, Sichtbarkeit */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Baujahr</label>
                  <input
                    type="text"
                    maxLength={20}
                    value={buildYear}
                    onChange={(e) => setBuildYear(e.target.value)}
                    placeholder="z. B. 2024"
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Gemeinde / Ort
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formMunicipality}
                    onChange={(e) => setFormMunicipality(e.target.value)}
                    placeholder="z. B. Stäbelow"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Kennzeichen
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={licensePlate}
                    onChange={(e) => setLicensePlate(e.target.value)}
                    placeholder="optional"
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Sichtbarkeit
                  </label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as WorkScope)}
                    className={fieldClass}
                  >
                    <option value="amt">Amtsverbund</option>
                    <option value="brigade">Autark (Wehr)</option>
                  </select>
                </div>
              </div>

              {/* Besatzung, Löschwasser, PA-Geräte, Schaum */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Besatzung
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={crewSize}
                    onChange={(e) => setCrewSize(e.target.value)}
                    placeholder="1/8"
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Löschwasser (L)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30000}
                    value={waterLiters}
                    onChange={(e) => setWaterLiters(Number(e.target.value))}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    PA-Geräte (Stück)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={paCount}
                    onChange={(e) => setPaCount(Number(e.target.value))}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Schaum (L)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={foamLiters}
                    onChange={(e) => setFoamLiters(Number(e.target.value))}
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Ausstattung / Beladungsschwerpunkt
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  placeholder="z. B. Hydraulischer Rettungssatz, Wärmebildkamera, 4 Stück PA-Geräte"
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Hinweise / Bemerkungen
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="z. B. Auch FüGr, Sonderbeladung, Standort-Hinweis"
                  className={fieldClass}
                />
              </div>

              {formError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-red-950/70 border border-red-500/60 text-xs text-red-200">
                  {formError}
                </div>
              )}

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
                      : 'Fahrzeug anlegen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
