import React, { useState } from 'react';
import { Mail, Pencil, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import { DEFAULT_TENANT_ID } from '../data/tenants';
import {
  BRIGADES,
  LOCAL_BRIGADES,
  getBrigadeById,
  isBrigadeLeaderRole,
} from '../data/warnowWest';
import { createContact, deleteContact, updateContact } from '../lib/firestoreService';
import {
  BrigadeId,
  ContactCategory,
  MunicipalContact,
  TenantConfig,
  UserProfile,
  WorkScope,
} from '../types';
import { PageHeader } from './PageHeader';

interface ContactsViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  workMode: WorkScope;
  activeBrigadeId: BrigadeId;
  contacts: MunicipalContact[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const CONTACT_CATEGORY_LABELS: Record<ContactCategory, string> = {
  gemeinde: 'Gemeinde / Bürgermeister',
  wehrfuehrung: 'Wehrführung',
  infrastruktur: 'Bauhof / Infrastruktur / Wasser',
  ordnungsamt: 'Ordnungsamt / Krisenstab',
  leitstelle: 'Leitstelle / Polizei',
};

export const ContactsView: React.FC<ContactsViewProps> = ({
  currentUser,
  activeTenant,
  workMode,
  activeBrigadeId,
  contacts,
  loading,
  onRefresh,
}) => {
  const isAdmin = currentUser.role === 'amtswehrfuehrer';
  const canCreate = isAdmin || isBrigadeLeaderRole(currentUser.role);
  const isWarnowWest = activeTenant.id === DEFAULT_TENANT_ID;
  const defaultMunicipality =
    activeTenant.municipalities[0] || activeTenant.seat || activeTenant.name;

  const [searchTerm, setSearchTerm] = useState('');
  const [municipalityFilter, setMunicipalityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MunicipalContact | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [category, setCategory] = useState<ContactCategory>('gemeinde');
  const [municipality, setMunicipality] = useState(defaultMunicipality);
  const [brigadeId, setBrigadeId] = useState<BrigadeId>(
    currentUser.brigadeId === 'amt' ? 'amt' : currentUser.brigadeId
  );
  const [scope, setScope] = useState<WorkScope>('amt');
  const [phone, setPhone] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [email, setEmail] = useState('');
  const [availability, setAvailability] = useState('');
  const [notes, setNotes] = useState('');

  const openCreateModal = () => {
    const defaultBrigade: BrigadeId = isWarnowWest
      ? isAdmin && activeBrigadeId !== 'amt'
        ? activeBrigadeId
        : currentUser.brigadeId
      : 'amt';
    const bMeta = getBrigadeById(defaultBrigade);

    setEditing(null);
    setName('');
    setRoleTitle('');
    setCategory('gemeinde');
    setMunicipality(isWarnowWest ? bMeta.municipality : defaultMunicipality);
    setBrigadeId(defaultBrigade);
    setScope(isWarnowWest ? workMode : 'amt');
    setPhone('');
    setEmergencyPhone('');
    setEmail('');
    setAvailability('24/7 Rufbereitschaft bei Schadenslagen');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (c: MunicipalContact) => {
    setEditing(c);
    setName(c.name);
    setRoleTitle(c.roleTitle);
    setCategory(c.category);
    setMunicipality(c.municipality);
    setBrigadeId(c.brigadeId);
    setScope(c.scope);
    setPhone(c.phone);
    setEmergencyPhone(c.emergencyPhone);
    setEmail(c.email);
    setAvailability(c.availability);
    setNotes(c.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateContact(editing.id, {
          name,
          roleTitle,
          category,
          municipality,
          brigadeId: isAdmin ? brigadeId : editing.brigadeId,
          scope,
          phone,
          emergencyPhone,
          email,
          availability,
          notes,
        });
      } else {
        await createContact(currentUser.uid, {
          name,
          roleTitle,
          category,
          municipality,
          brigadeId: isWarnowWest ? (isAdmin ? brigadeId : currentUser.brigadeId) : 'amt',
          scope: isWarnowWest ? scope : 'amt',
          tenantId: activeTenant.id,
          phone,
          emergencyPhone,
          email,
          availability,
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
    await deleteContact(id);
    await onRefresh();
  };

  const municipalities = Array.from(
    new Set([
      `${activeTenant.name}${activeTenant.seat ? ` (${activeTenant.seat})` : ''}`,
      ...(isWarnowWest ? LOCAL_BRIGADES.map((b) => b.municipality) : activeTenant.municipalities),
      'Leitstelle / Überörtlich',
      ...contacts.map((c) => c.municipality),
    ])
  ).filter(Boolean);

  const filtered = contacts.filter((c) => {
    const q = searchTerm.toLowerCase();
    const matchSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.roleTitle.toLowerCase().includes(q) ||
      c.municipality.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.notes.toLowerCase().includes(q);
    const matchMuni = municipalityFilter === 'all' || c.municipality === municipalityFilter;
    const matchCat = categoryFilter === 'all' || c.category === categoryFilter;
    return matchSearch && matchMuni && matchCat;
  });

  const fieldClass =
    'w-full px-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`Verzeichnis · ${activeTenant.name}`}
        title={`Ansprechpartner · ${activeTenant.name}`}
        subtitle="Wichtige Rufnummern und Bereitschaften für Bürgermeister, Bauhöfe, Ordnungsamt, Wasserversorgung und Leitstelle."
        guideSteps={[
          {
            title: 'Schnell finden',
            detail: 'Nutzen Sie Suche, Gemeinde- oder Bereichsfilter, um im Einsatz direkt den passenden Ansprechpartner anzuzeigen.',
          },
          {
            title: 'Direkt anrufen',
            detail: 'Bereitschafts- und Dienstnummern stehen klar getrennt bereit und lassen sich mobil mit einem Tipp wählen.',
          },
          {
            title: 'Kontakte pflegen',
            detail: 'Führungskräfte können jederzeit neue Ansprechpartner ergänzen oder bestehende Rufnummern aktualisieren.',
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
              Ansprechpartner anlegen
            </button>
          ) : undefined
        }
      />

      {/* Filters */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Suche nach Name, Gemeinde, Funktion, Telefonnummer..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={municipalityFilter}
            onChange={(e) => setMunicipalityFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <option value="all">Alle Gemeinden & Stellen</option>
            {municipalities.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#080e1d] text-slate-100 focus:outline-none focus:border-blue-500"
          >
            <option value="all">Alle Bereiche</option>
            {(Object.keys(CONTACT_CATEGORY_LABELS) as ContactCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CONTACT_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Contacts Directory */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-800/60 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-400">
              Keine Ansprechpartner für diese Auswahl vorhanden.
            </p>
            {canCreate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Ersten Ansprechpartner erfassen
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {filtered.map((c) => {
              const canManageRow =
                isAdmin ||
                (isBrigadeLeaderRole(currentUser.role) && currentUser.brigadeId === c.brigadeId);

              return (
                <div
                  key={c.id}
                  className="p-6 hover:bg-[#101a31] transition-colors flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-sky-300">{c.municipality}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CONTACT_CATEGORY_LABELS[c.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {c.scope === 'amt' || !isWarnowWest
                          ? `Sichtbar in ${activeTenant.shortName}`
                          : `Autark · ${getBrigadeById(c.brigadeId).name}`}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-white">{c.name}</h3>
                    <div className="text-sm text-slate-300">{c.roleTitle}</div>

                    {c.notes && (
                      <p className="text-xs text-slate-400 leading-relaxed pt-1">{c.notes}</p>
                    )}

                    {c.availability && (
                      <div className="text-xs text-slate-500 pt-0.5">
                        Erreichbarkeit: {c.availability}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2 shrink-0">
                    <div className="space-y-1 text-right">
                      <a
                        href={`tel:${c.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-2 text-sm font-mono-tabular font-semibold text-white hover:text-sky-400"
                      >
                        <Phone className="w-3.5 h-3.5 text-sky-400" />
                        {c.phone}
                      </a>
                      {c.emergencyPhone && (
                        <div className="text-xs font-mono-tabular font-semibold text-red-400">
                          Notfall / 24h: {c.emergencyPhone}
                        </div>
                      )}
                      {c.email && (
                        <a
                          href={`mailto:${c.email}`}
                          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
                        >
                          <Mail className="w-3.5 h-3.5 text-slate-500" />
                          {c.email}
                        </a>
                      )}
                    </div>

                    {canManageRow && (
                      <div className="inline-flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          className="p-1.5 text-slate-300 hover:text-white bg-[#080e1d] border border-slate-700/80 hover:bg-[#121d38] rounded-md"
                          title="Ansprechpartner bearbeiten"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(c.id)}
                          className="p-1.5 text-slate-400 hover:text-red-400 bg-[#080e1d] border border-slate-700/80 hover:border-red-500/40 rounded-md"
                          title="Ansprechpartner löschen"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Contact Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1224] border border-slate-700/90 rounded-xl w-full max-w-2xl my-8 overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-[#070d1d] border-b border-slate-800 text-white flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editing ? 'Ansprechpartner bearbeiten' : 'Neuen Ansprechpartner anlegen'}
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
                    Name / Stelle
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="z. B. Bauhof Gemeinde"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Funktion / Zuständigkeit
                  </label>
                  <input
                    type="text"
                    required
                    list="contact-role-suggestions"
                    maxLength={100}
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="z. B. Gemeindewehrführer / Ortswehrführer / Bürgermeister"
                    className={fieldClass}
                  />
                  <datalist id="contact-role-suggestions">
                    <option value="Gemeindewehrführer" />
                    <option value="Stv. Gemeindewehrführer" />
                    <option value="Ortswehrführer" />
                    <option value="Stv. Ortswehrführer" />
                    <option value="Amtswehrführer" />
                    <option value="Stv. Amtswehrführer" />
                    <option value="Bürgermeister" />
                    <option value="Hydrantenwart / Wasserversorgung" />
                    <option value="Ordnungsamt" />
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Gemeinde / Behörde
                  </label>
                  <input
                    type="text"
                    required
                    list="contact-municipality-suggestions"
                    maxLength={80}
                    value={municipality}
                    onChange={(e) => setMunicipality(e.target.value)}
                    placeholder={`z. B. ${defaultMunicipality}`}
                    className={fieldClass}
                  />
                  <datalist id="contact-municipality-suggestions">
                    {municipalities.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Kategorie
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ContactCategory)}
                    className={fieldClass}
                  >
                    {(Object.keys(CONTACT_CATEGORY_LABELS) as ContactCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CONTACT_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Sichtbarkeit
                  </label>
                  <select
                    value={isWarnowWest ? scope : 'amt'}
                    disabled={!isWarnowWest}
                    onChange={(e) => setScope(e.target.value as WorkScope)}
                    className={`${fieldClass} disabled:opacity-75`}
                  >
                    <option value="amt">Amtsverbund ({activeTenant.shortName})</option>
                    {isWarnowWest && <option value="brigade">Autark (Nur eigene Wehr)</option>}
                  </select>
                </div>
              </div>

              {isAdmin && isWarnowWest && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Zugeordnete Feuerwehr / Stelle
                  </label>
                  <select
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
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Telefon (Dienstlich)
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={50}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="038..."
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    24h Notfall-Nummer
                  </label>
                  <input
                    type="tel"
                    maxLength={50}
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    placeholder="0171 ..."
                    className={`${fieldClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    E-Mail (optional)
                  </label>
                  <input
                    type="email"
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="kontakt@gemeinde.de"
                    className={fieldClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Erreichbarkeit
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  placeholder="z. B. Mo–Fr 08:00–16:00 · Bereitschaft bei Großschadenslagen"
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Hinweise (z. B. Schlüsselgewalt, Notunterkunft, Sandsacklager)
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
                  {saving ? 'Wird gespeichert...' : editing ? 'Änderungen speichern' : 'Ansprechpartner speichern'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
