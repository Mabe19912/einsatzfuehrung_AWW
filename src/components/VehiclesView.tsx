import React, { useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  BRIGADES,
  FMS_STATUS_META,
  LOCAL_BRIGADES,
  VEHICLE_TYPES,
  VEHICLE_TYPE_GROUPS,
  getBrigadeById,
  isBrigadeLeaderRole,
} from '../data/warnowWest';
import { createVehicle, deleteVehicle, updateVehicle } from '../lib/firestoreService';
import { BrigadeId, FmsStatus, UserProfile, Vehicle, WorkScope } from '../types';
import { TacticalSymbolSvg, mapVehicleTypeToTacticalSymbol } from './TacticalSymbolSvg';

interface VehiclesViewProps {
  currentUser: UserProfile;
  workMode: WorkScope;
  activeBrigadeId: BrigadeId;
  vehicles: Vehicle[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const FMS_CODES: FmsStatus[] = ['1', '2', '3', '4', '6'];

export const VehiclesView: React.FC<VehiclesViewProps> = ({
  currentUser,
  workMode,
  activeBrigadeId,
  vehicles,
  loading,
  onRefresh,
}) => {
  const isAdmin = currentUser.role === 'amtswehrfuehrer';
  const canCreate = isAdmin || isBrigadeLeaderRole(currentUser.role);

  const [searchTerm, setSearchTerm] = useState('');
  const [brigadeFilter, setBrigadeFilter] = useState<string>('all');
  const [fmsFilter, setFmsFilter] = useState<string>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [callSign, setCallSign] = useState('');
  const [vehicleType, setVehicleType] = useState(VEHICLE_TYPES[0]);
  const [licensePlate, setLicensePlate] = useState('LRO-FW ');
  const [brigadeId, setBrigadeId] = useState<BrigadeId>(
    currentUser.brigadeId === 'amt' ? 'kritzmow' : currentUser.brigadeId
  );
  const [scope, setScope] = useState<WorkScope>('amt');
  const [fmsStatus, setFmsStatus] = useState<FmsStatus>('2');
  const [crewSize, setCrewSize] = useState('1/8');
  const [waterLiters, setWaterLiters] = useState(2000);
  const [foamLiters, setFoamLiters] = useState(120);
  const [equipment, setEquipment] = useState('');
  const [notes, setNotes] = useState('');

  const openCreateModal = () => {
    const defaultBrigade =
      isAdmin && activeBrigadeId !== 'amt'
        ? activeBrigadeId
        : currentUser.brigadeId === 'amt'
          ? 'kritzmow'
          : currentUser.brigadeId;
    const bMeta = getBrigadeById(defaultBrigade);

    setEditing(null);
    setCallSign(`${bMeta.radioPrefix}/44-01`);
    setVehicleType('HLF 20');
    setLicensePlate('LRO-FW ');
    setBrigadeId(defaultBrigade);
    setScope(workMode);
    setFmsStatus('2');
    setCrewSize('1/8');
    setWaterLiters(2000);
    setFoamLiters(120);
    setEquipment('');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (v: Vehicle) => {
    setEditing(v);
    setCallSign(v.callSign);
    setVehicleType(v.vehicleType);
    setLicensePlate(v.licensePlate);
    setBrigadeId(v.brigadeId);
    setScope(v.scope);
    setFmsStatus(v.fmsStatus);
    setCrewSize(v.crewSize);
    setWaterLiters(v.waterLiters);
    setFoamLiters(v.foamLiters);
    setEquipment(v.equipment);
    setNotes(v.notes);
    setModalOpen(true);
  };

  const handleQuickFms = async (v: Vehicle, nextFms: FmsStatus) => {
    if (v.fmsStatus === nextFms) return;
    setUpdatingId(v.id);
    try {
      await updateVehicle(v.id, { fmsStatus: nextFms });
      await onRefresh();
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateVehicle(editing.id, {
          callSign,
          vehicleType,
          licensePlate,
          brigadeId: isAdmin ? brigadeId : editing.brigadeId,
          scope,
          fmsStatus,
          crewSize,
          waterLiters,
          foamLiters,
          equipment,
          notes,
        });
      } else {
        await createVehicle(currentUser.uid, {
          callSign,
          vehicleType,
          licensePlate,
          brigadeId: isAdmin ? brigadeId : currentUser.brigadeId,
          scope,
          fmsStatus,
          crewSize,
          waterLiters,
          foamLiters,
          equipment,
          notes,
        });
      }
      setModalOpen(false);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteVehicle(id);
    await onRefresh();
  };

  const filtered = vehicles.filter((v) => {
    const q = searchTerm.toLowerCase();
    const matchSearch =
      !q ||
      v.callSign.toLowerCase().includes(q) ||
      v.vehicleType.toLowerCase().includes(q) ||
      v.licensePlate.toLowerCase().includes(q) ||
      v.equipment.toLowerCase().includes(q) ||
      getBrigadeById(v.brigadeId).name.toLowerCase().includes(q);
    const matchBrigade = brigadeFilter === 'all' || v.brigadeId === brigadeFilter;
    const matchFms = fmsFilter === 'all' || v.fmsStatus === fmsFilter;
    return matchSearch && matchBrigade && matchFms;
  });

  const fieldClass =
    'w-full px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 disabled:opacity-50 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Fahrzeugverwaltung & FMS-Status
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Einsatzfahrzeuge der Feuerwehren, Rettungsdienst, Katastrophenschutz, THW, Polizei sowie
            Bestatter & Fachdienste mit BOS-Funkrufnamen und FMS-Status.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Fahrzeug anlegen
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Suche nach Funkrufname, Typ (HLF, TLF), Kennzeichen, Beladung..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {workMode === 'amt' && (
            <select
              value={brigadeFilter}
              onChange={(e) => setBrigadeFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Alle Wehren</option>
              {LOCAL_BRIGADES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={fmsFilter}
            onChange={(e) => setFmsFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <option value="all">Alle FMS-Status</option>
            {FMS_CODES.map((code) => (
              <option key={code} value={code}>
                {FMS_STATUS_META[code].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Fleet Table */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-800/60 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-400">
              Keine Fahrzeuge für diese Auswahl hinterlegt.
            </p>
            {canCreate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Erstes Fahrzeug anlegen
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080e1d] text-xs font-semibold text-slate-400">
                  <th className="py-3 px-5">Funkkenner & Fahrzeugtyp</th>
                  <th className="py-3 px-4">Ortsfeuerwehr</th>
                  <th className="py-3 px-4 text-right">Besatzung / Wasser</th>
                  <th className="py-3 px-4">FMS-Status (Direktwahl)</th>
                  <th className="py-3 px-5 text-right">Verwaltung</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {filtered.map((v) => {
                  const canManageRow =
                    isAdmin ||
                    (isBrigadeLeaderRole(currentUser.role) &&
                      currentUser.brigadeId === v.brigadeId);
                  const canChangeFms =
                    canManageRow || currentUser.brigadeId === v.brigadeId;
                  const fmsMeta = FMS_STATUS_META[v.fmsStatus];

                  return (
                    <tr key={v.id} className="hover:bg-[#101a31] transition-colors align-top">
                      <td className="py-4 px-5">
                        <div className="flex items-start gap-3">
                          <div className="shrink-0 flex flex-col items-center">
                            {v.callSign && (
                              <div className="mb-0.5 px-1.5 py-0.25 rounded bg-[#071126] border border-sky-400/70 text-[9px] font-mono-tabular font-bold text-sky-300 max-w-[130px] truncate">
                                {v.callSign}
                              </div>
                            )}
                            <TacticalSymbolSvg
                              symbolType={mapVehicleTypeToTacticalSymbol(v.vehicleType)}
                              badgeText={v.vehicleType}
                              size={36}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-white font-mono-tabular text-xs sm:text-sm">
                              {v.callSign}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              <span className="font-semibold text-sky-300">{v.vehicleType}</span> ·{' '}
                              <span className="font-mono-tabular">{v.licensePlate}</span>
                            </div>
                            {v.equipment && (
                              <div className="text-xs text-slate-400 mt-1 max-w-md">
                                {v.equipment}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="text-sm font-medium text-slate-100">
                          {getBrigadeById(v.brigadeId).name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {v.scope === 'amt' ? 'Amtsverbund' : 'Nur eigene Wehr'}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right font-mono-tabular text-xs whitespace-nowrap">
                        <div className="font-semibold text-white">{v.crewSize}</div>
                        <div className="text-slate-400 mt-0.5">
                          {v.waterLiters > 0 ? `${v.waterLiters.toLocaleString('de-DE')} L Wasser` : 'Kein Tank'}
                          {v.foamLiters > 0 ? ` · ${v.foamLiters} L Schaum` : ''}
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="text-xs font-semibold mb-1.5">
                          <span className={fmsMeta.textClass}>{fmsMeta.label}</span>
                        </div>
                        <div className="inline-flex items-center gap-1">
                          {FMS_CODES.map((code) => {
                            const active = v.fmsStatus === code;
                            return (
                              <button
                                key={code}
                                type="button"
                                disabled={!canChangeFms || updatingId === v.id}
                                onClick={() => void handleQuickFms(v, code)}
                                title={FMS_STATUS_META[code].label}
                                className={`w-7 h-7 text-xs font-mono-tabular font-bold rounded border transition-colors ${
                                  active
                                    ? 'bg-blue-600 text-white border-blue-500'
                                    : 'bg-[#080e1d] text-slate-300 border-slate-700/80 hover:bg-[#121d38] disabled:opacity-40'
                                }`}
                              >
                                {code}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        {canManageRow ? (
                          <div className="inline-flex items-center gap-1.5">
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
                              onClick={() => void handleDelete(v.id)}
                              className="p-1.5 text-slate-400 hover:text-red-400 bg-[#080e1d] border border-slate-700/80 hover:border-red-500/40 rounded-md"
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
        )}
      </div>

      {/* Create / Edit Vehicle Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1224] border border-slate-700/90 rounded-xl w-full max-w-2xl my-8 overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-[#070d1d] border-b border-slate-800 text-white flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editing ? 'Fahrzeug bearbeiten' : 'Neues Fahrzeug anlegen'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Funkkenner / Funkrufname (BOS)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={callSign}
                    onChange={(e) => setCallSign(e.target.value)}
                    placeholder="z. B. Florian Rostock 11/46-01"
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Fahrzeug- / Einsatzmitteltyp
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className={fieldClass}
                  >
                    {VEHICLE_TYPE_GROUPS.map((grp) => (
                      <optgroup key={grp.group} label={grp.group}>
                        {grp.types.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#080e1d] border border-blue-500/30">
                <div className="shrink-0 flex flex-col items-center">
                  {callSign.trim() && (
                    <div className="mb-0.5 px-1.5 py-0.25 rounded bg-[#071126] border border-sky-400/75 text-[10px] font-mono-tabular font-bold text-sky-300 max-w-[150px] truncate">
                      {callSign.trim()}
                    </div>
                  )}
                  <TacticalSymbolSvg
                    symbolType={mapVehicleTypeToTacticalSymbol(vehicleType)}
                    badgeText={vehicleType}
                    size={38}
                  />
                </div>
                <div className="text-xs text-slate-300">
                  <div className="font-semibold text-white">
                    Automatisches Taktisches Zeichen: {vehicleType}
                    {callSign.trim() ? ` · ${callSign.trim()}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Der Funkkenner wird automatisch über dem Symbol auf der Lagekarte sowie in allen
                    Übersichten und Einsatzberichten-Notizen mit angezeigt.
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Kennzeichen
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    value={licensePlate}
                    onChange={(e) => setLicensePlate(e.target.value)}
                    placeholder="LRO-FW 1146"
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Ortsfeuerwehr
                  </label>
                  <select
                    disabled={!isAdmin}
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
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Sichtbarkeit
                  </label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as WorkScope)}
                    className={fieldClass}
                  >
                    <option value="amt">Amtsverbund (Alle Wehren)</option>
                    <option value="brigade">Autark (Nur eigene Wehr)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    FMS-Status
                  </label>
                  <select
                    value={fmsStatus}
                    onChange={(e) => setFmsStatus(e.target.value as FmsStatus)}
                    className={fieldClass}
                  >
                    {FMS_CODES.map((c) => (
                      <option key={c} value={c}>
                        {FMS_STATUS_META[c].label}
                      </option>
                    ))}
                  </select>
                </div>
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
                    Wasser (Liter)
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
                    Schaum (Liter)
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
                  placeholder="z. B. Hydraulischer Rettungssatz A20, Wärmebildkamera, 4x PA, Verkehrssicherung"
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Interne Hinweise (z. B. Prüftermine, Einsatzschwerpunkt)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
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
                  {saving ? 'Wird gespeichert...' : editing ? 'Änderungen speichern' : 'Fahrzeug anlegen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
