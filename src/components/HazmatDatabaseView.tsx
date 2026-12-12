import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  Droplets,
  ExternalLink,
  Flame,
  HeartPulse,
  Info,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import {
  ADR_CLASSES,
  GAMS_STEPS,
  HAZMAT_ENTRIES,
  decodeAdrKemlerCode,
} from '../data/hazmatDatabase';
import { HazmatEntry } from '../types';

const QUICK_UN_SHORTCUTS: { un: string; label: string }[] = [
  { un: '1202', label: 'UN 1202 Diesel' },
  { un: '1203', label: 'UN 1203 Benzin' },
  { un: '1965', label: 'UN 1965 Flüssiggas' },
  { un: '3480', label: 'UN 3480 Lithium-Akku' },
  { un: '1005', label: 'UN 1005 Ammoniak' },
  { un: '1789', label: 'UN 1789 Salzsäure' },
  { un: '1001', label: 'UN 1001 Acetylen' },
  { un: '1830', label: 'UN 1830 Schwefelsäure' },
];

function getClassMeta(adrClass: string) {
  const major = adrClass.trim().charAt(0);
  return (
    ADR_CLASSES.find((c) => c.code === major) || {
      code: major,
      title: `Klasse ${adrClass}`,
      shortTitle: `Kl. ${adrClass}`,
      colorClass: 'bg-slate-700/40 text-slate-200 border-slate-600/60',
      summary: 'Gefahrgut nach ADR',
    }
  );
}

function normalizeQuery(raw: string): string {
  return raw.trim().toLowerCase();
}

function extractUnDigits(raw: string): string {
  return raw.trim().toUpperCase().replace(/^UN\s*/i, '').replace(/\s+/g, '');
}

export const HazmatDatabaseView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [selectedUn, setSelectedUn] = useState<string>('1202');

  // Interactive orange ADR placard (Warntafel) inputs
  const [placardAdrInput, setPlacardAdrInput] = useState('');
  const [placardUnInput, setPlacardUnInput] = useState('');

  // Inline UI states
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showGams, setShowGams] = useState(true);

  const normalizedSearch = normalizeQuery(searchQuery);
  const searchDigits = extractUnDigits(searchQuery);
  const placardUnDigits = extractUnDigits(placardUnInput);

  // Determine active Kemler code to decode live
  const liveKemlerQuery = useMemo(() => {
    if (placardAdrInput.trim()) return placardAdrInput.trim();
    const cleanedSearch = searchQuery.trim().toUpperCase().replace(/^ADR\s*/i, '').replace(/\s+/g, '');
    if (/^X?[2-9][0-9]{1,2}$/.test(cleanedSearch)) {
      return cleanedSearch;
    }
    return '';
  }, [placardAdrInput, searchQuery]);

  const decodedLiveKemler = useMemo(
    () => (liveKemlerQuery ? decodeAdrKemlerCode(liveKemlerQuery) : null),
    [liveKemlerQuery]
  );

  // Filter catalog entries by UN number, Stoffname/aliases, ADR code, danger labels, and ADR class
  const filteredEntries = useMemo(() => {
    return HAZMAT_ENTRIES.filter((entry) => {
      const majorClass = entry.adrClass.charAt(0);
      if (selectedClass !== 'ALL' && majorClass !== selectedClass) {
        return false;
      }

      if (placardUnDigits && !entry.unNumber.includes(placardUnDigits)) {
        return false;
      }

      if (placardAdrInput.trim()) {
        const cleanedAdr = placardAdrInput.trim().toUpperCase().replace(/\s+/g, '');
        if (!entry.adrCode.toUpperCase().includes(cleanedAdr)) {
          return false;
        }
      }

      if (!normalizedSearch) return true;

      const adrNorm = entry.adrCode.toLowerCase();
      const unNorm = entry.unNumber.toLowerCase();
      const nameNorm = entry.name.toLowerCase();
      const aliasMatch = entry.aliases.some((a) => a.toLowerCase().includes(normalizedSearch));
      const classMatch = entry.adrClass.toLowerCase().includes(normalizedSearch);
      const labelMatch = entry.dangerLabels.some((l) => l.toLowerCase().includes(normalizedSearch));

      return (
        unNorm.includes(searchDigits.toLowerCase()) ||
        `un${unNorm}`.includes(normalizedSearch.replace(/\s+/g, '')) ||
        adrNorm === normalizedSearch.replace(/^adr\s*/i, '').replace(/\s+/g, '') ||
        adrNorm.includes(normalizedSearch.replace(/^adr\s*/i, '').replace(/\s+/g, '')) ||
        nameNorm.includes(normalizedSearch) ||
        aliasMatch ||
        classMatch ||
        labelMatch
      );
    });
  }, [normalizedSearch, searchDigits, selectedClass, placardUnDigits, placardAdrInput]);

  // Resolve currently displayed entry
  const activeEntry: HazmatEntry | null = useMemo(() => {
    if (filteredEntries.length === 0) return null;
    const exact = filteredEntries.find((e) => e.unNumber === selectedUn);
    return exact || filteredEntries[0];
  }, [filteredEntries, selectedUn]);

  // Class counts for filter pills
  const classCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: HAZMAT_ENTRIES.length };
    for (const entry of HAZMAT_ENTRIES) {
      const major = entry.adrClass.charAt(0);
      counts[major] = (counts[major] || 0) + 1;
    }
    return counts;
  }, []);

  const activeDecodedAdr = useMemo(
    () => (activeEntry ? decodeAdrKemlerCode(activeEntry.adrCode) : null),
    [activeEntry]
  );

  const handleQuickSelect = (un: string) => {
    setSearchQuery('');
    setSelectedClass('ALL');
    setPlacardAdrInput('');
    setPlacardUnInput('');
    setSelectedUn(un);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedClass('ALL');
    setPlacardAdrInput('');
    setPlacardUnInput('');
  };

  const handleCopyBriefing = async (entry: HazmatEntry) => {
    const text = [
      `GEFAHRGUT-KURZINFO: UN ${entry.unNumber} – ${entry.name}`,
      `ADR-Gefahrnummer: ${entry.adrCode} | Klasse: ${entry.adrClass} (${entry.classificationCode}) | VG: ${entry.packingGroup}`,
      `Absperrradius: ${entry.isolationRadiusM}`,
      `PSA: ${entry.ppe}`,
      `Wasserreaktion: ${entry.waterReaction}`,
      `Dekontamination: ${entry.decontamination}`,
      `Hauptgefahren: ${entry.hazards.join(' | ')}`,
      `Brandbekämpfung: ${entry.firefightingMeasures.join(' | ')}`,
      `Austritt / Leckage: ${entry.spillMeasures.join(' | ')}`,
      `Erste Hilfe: ${entry.firstAid.join(' | ')}`,
      `Referenz: ${entry.eriReference}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(entry.unNumber);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === entry.unNumber ? null : prev));
      }, 2200);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    selectedClass !== 'ALL' ||
    Boolean(placardAdrInput.trim()) ||
    Boolean(placardUnInput.trim());

  const queriedUnForExternal =
    placardUnDigits.match(/^\d{4}$/)?.[0] ||
    searchDigits.match(/^\d{4}$/)?.[0] ||
    activeEntry?.unNumber ||
    '';

  const isWaterDanger = (entry: HazmatEntry) =>
    entry.waterReaction === 'Reagiert gefährlich mit Wasser (X)' ||
    entry.adrCode.toUpperCase().startsWith('X');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
            <Flame className="w-4 h-4" />
            Einsatz-Nachschlagewerk · ADR / UN / GAMS
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Gefahrgutdatenbank
          </h1>
          <p className="text-sm text-slate-400 max-w-3xl">
            Sofortsuche nach UN-Nummer, Stoffname oder ADR-Gefahrnummer (Kemler-Zahl) mit
            Absperrradien, Schutzausrüstung, Löschmitteln, Leckagemaßnahmen und Erster Hilfe für den
            Feuerwehreinsatz.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setShowGams((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              showGams
                ? 'bg-blue-600/20 border-blue-500/50 text-sky-300'
                : 'bg-[#0b1224] border-slate-700/80 text-slate-300 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            GAMS-Regel {showGams ? 'ausblenden' : 'anzeigen'}
          </button>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0b1224] border border-slate-700/80 text-slate-300 hover:text-white hover:border-slate-500 transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Filter zurücksetzen
            </button>
          )}
        </div>
      </div>

      {/* GAMS-Regel Tactical Bar */}
      {showGams && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {GAMS_STEPS.map((step) => (
            <div
              key={step.letter}
              className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-3.5 flex items-start gap-3"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-black text-base flex items-center justify-center shrink-0">
                {step.letter}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">{step.title}</div>
                <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">{step.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Search + Interactive Orange Warntafel Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Unified Search & Class Filters */}
        <div className="xl:col-span-8 bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="hazmat-search"
              className="block text-xs font-semibold text-slate-300"
            >
              Suche nach UN-Nummer, Stoffname / Synonym oder ADR-Code (Kemler-Zahl)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="hazmat-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="z. B. 1202, UN 1965, Diesel, Ammoniak, Salzsäure, Lithium, 33, 268, X88 ..."
                className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#050914] border border-slate-700/90 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Suche leeren"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Quick-access common road/A20/B103 substances */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-400">
              Schnellzugriff häufige Einsatzstoffe (A20 / B103 / Gewerbe):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_UN_SHORTCUTS.map((item) => {
                const isSelected = activeEntry?.unNumber === item.un && !hasActiveFilter;
                return (
                  <button
                    key={item.un}
                    type="button"
                    onClick={() => handleQuickSelect(item.un)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                      isSelected
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#080e1d] border-slate-700/80 text-slate-300 hover:border-sky-500/60 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ADR Class Filter Buttons */}
          <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
            <div className="text-[11px] font-semibold text-slate-400">Nach ADR-Klasse filtern:</div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedClass('ALL')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                  selectedClass === 'ALL'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#080e1d] border-slate-700/80 text-slate-300 hover:text-white'
                }`}
              >
                Alle Klassen ({classCounts.ALL || 0})
              </button>
              {ADR_CLASSES.map((cls) => (
                <button
                  key={cls.code}
                  type="button"
                  onClick={() => setSelectedClass(cls.code)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                    selectedClass === cls.code
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#080e1d] border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  {cls.shortTitle} ({classCounts[cls.code] || 0})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Interactive Orange Warntafel & Live ADR Kemler Decoder */}
        <div className="xl:col-span-4 bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-white">Warntafel-Direkteingabe</div>
              <div className="text-[11px] text-slate-400">
                Gefahrnummer (oben) &amp; UN-Nummer (unten) direkt ablesen
              </div>
            </div>
            {(placardAdrInput || placardUnInput) && (
              <button
                type="button"
                onClick={() => {
                  setPlacardAdrInput('');
                  setPlacardUnInput('');
                }}
                className="text-[11px] font-semibold text-sky-400 hover:text-sky-300"
              >
                Leeren
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            {/* Authentic Orange ADR Placard */}
            <div className="w-40 shrink-0 bg-orange-500 border-4 border-black rounded-md shadow-md overflow-hidden select-none">
              <div className="border-b-4 border-black px-2 py-1.5">
                <input
                  type="text"
                  value={placardAdrInput}
                  onChange={(e) => setPlacardAdrInput(e.target.value.toUpperCase().slice(0, 4))}
                  placeholder={activeEntry?.adrCode || '33'}
                  aria-label="ADR Gefahrnummer (oben)"
                  className="w-full bg-transparent text-center font-mono font-black text-2xl tracking-wider text-black placeholder-black/40 focus:outline-none"
                />
              </div>
              <div className="px-2 py-1.5">
                <input
                  type="text"
                  value={placardUnInput}
                  onChange={(e) =>
                    setPlacardUnInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                  }
                  placeholder={activeEntry?.unNumber || '1203'}
                  aria-label="UN-Nummer (unten)"
                  className="w-full bg-transparent text-center font-mono font-black text-2xl tracking-wider text-black placeholder-black/40 focus:outline-none"
                />
              </div>
            </div>

            {/* Live Decoded Kemler Explanation */}
            <div className="flex-1 min-w-0 space-y-1.5">
              {decodedLiveKemler ? (
                <>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    ADR-Code {decodedLiveKemler.raw} entschlüsselt
                  </div>
                  <p className="text-xs font-semibold text-white leading-snug">
                    {decodedLiveKemler.summary}
                  </p>
                  {decodedLiveKemler.waterProhibited && (
                    <div className="text-[11px] font-bold text-red-300 bg-red-950/60 border border-red-500/50 rounded px-2 py-1">
                      KEIN WASSER! Gefährliche Reaktion mit Wasser (X).
                    </div>
                  )}
                </>
              ) : (
                <div className="text-xs text-slate-400 leading-relaxed">
                  Tragen Sie oben die <strong className="text-slate-200">Gefahrnummer</strong> (z.
                  B. <span className="font-mono text-amber-300">33</span>,{' '}
                  <span className="font-mono text-amber-300">268</span>,{' '}
                  <span className="font-mono text-red-300">X88</span>) ein, um jeden beliebigen
                  ADR-Code sofort zu entschlüsseln.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split-Pane Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List of Matching Substances */}
        <div className="lg:col-span-4 bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800/90 bg-[#080e1d] flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white">
              Gefundene Gefahrstoffe ({filteredEntries.length})
            </span>
            <span className="text-[11px] text-slate-400">
              Katalog: {HAZMAT_ENTRIES.length} Stoffe
            </span>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
              <div className="text-sm font-semibold text-white">
                Kein direkter Treffer im Schnellkatalog
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Nutzen Sie rechts den Live-ADR-Decoder sowie die Direktlinks zu GESTIS &amp; CEFIC
                ERI-Cards für seltene UN-Nummern.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
              >
                Alle Stoffe wieder anzeigen
              </button>
            </div>
          ) : (
            <div className="max-h-[760px] overflow-y-auto divide-y divide-slate-800/70">
              {filteredEntries.map((entry) => {
                const isSelected = activeEntry?.unNumber === entry.unNumber;
                const clsMeta = getClassMeta(entry.adrClass);
                const waterAlert = isWaterDanger(entry);
                return (
                  <button
                    key={entry.unNumber}
                    type="button"
                    onClick={() => setSelectedUn(entry.unNumber)}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors ${
                      isSelected
                        ? 'bg-blue-600/20 border-l-4 border-l-blue-500'
                        : 'hover:bg-[#111b33]/70 border-l-4 border-l-transparent'
                    }`}
                  >
                    {/* Mini Orange Warntafel */}
                    <div className="w-14 shrink-0 bg-orange-500 border-2 border-black rounded text-center font-mono font-black text-black leading-none overflow-hidden shadow-sm">
                      <div className="border-b-2 border-black py-0.5 text-[11px]">
                        {entry.adrCode}
                      </div>
                      <div className="py-0.5 text-[11px]">{entry.unNumber}</div>
                    </div>

                    {/* Text Meta */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-white leading-snug line-clamp-2">
                          {entry.name}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border ${clsMeta.colorClass}`}
                        >
                          Kl. {entry.adrClass}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate">
                          {entry.aliases.slice(0, 2).join(', ')}
                        </span>
                      </div>
                      {waterAlert && (
                        <div className="text-[10px] font-bold text-red-400">
                          Achtung X: Reagiert gefährlich mit Wasser
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail View: Full Firefighter Protective Measures Sheet OR Fallback Decoder */}
        <div className="lg:col-span-8 space-y-4">
          {activeEntry ? (
            <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
              {/* Top Substance Identity Header */}
              <div className="p-5 sm:p-6 border-b border-slate-800/90 bg-gradient-to-r from-[#0d172e] to-[#0b1224]">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    {/* Large Authentic Orange Warntafel */}
                    <div className="w-24 sm:w-28 shrink-0 bg-orange-500 border-4 border-black rounded-md text-center font-mono font-black text-black shadow-lg select-none overflow-hidden">
                      <div className="border-b-4 border-black py-1.5 text-xl sm:text-2xl tracking-wider">
                        {activeEntry.adrCode}
                      </div>
                      <div className="py-1.5 text-xl sm:text-2xl tracking-wider">
                        {activeEntry.unNumber}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-xs font-bold rounded border ${
                            getClassMeta(activeEntry.adrClass).colorClass
                          }`}
                        >
                          ADR Klasse {activeEntry.adrClass}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded bg-[#050914] border border-slate-700 text-slate-300">
                          Code: {activeEntry.classificationCode}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded bg-[#050914] border border-slate-700 text-slate-300">
                          VG: {activeEntry.packingGroup}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded bg-[#050914] border border-slate-700 text-sky-300">
                          {activeEntry.state}
                        </span>
                      </div>

                      <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight">
                        UN {activeEntry.unNumber} · {activeEntry.name}
                      </h2>

                      {activeEntry.aliases.length > 0 && (
                        <div className="text-xs text-slate-400">
                          <span className="font-semibold text-slate-300">Synonyme: </span>
                          {activeEntry.aliases.join(' · ')}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] font-semibold text-slate-400 mr-1">
                          Gefahrzettel:
                        </span>
                        {activeEntry.dangerLabels.map((lbl) => (
                          <span
                            key={lbl}
                            className="px-2 py-0.5 text-[11px] font-bold rounded bg-amber-500/15 border border-amber-500/40 text-amber-200"
                          >
                            {lbl}
                          </span>
                        ))}
                        <span className="ml-auto text-[11px] font-mono text-slate-400">
                          {activeEntry.eriReference}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Copy Briefing Action */}
                  <button
                    type="button"
                    onClick={() => void handleCopyBriefing(activeEntry)}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 self-start"
                  >
                    {copiedId === activeEntry.unNumber ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Kopiert für Einsatznotiz
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Kurzinfo kopieren
                      </>
                    )}
                  </button>
                </div>

                {/* Critical Water Warning Banner if X / Water Reactive */}
                {isWaterDanger(activeEntry) && (
                  <div className="mt-4 p-3.5 rounded-lg bg-red-950/70 border border-red-500/60 flex items-start gap-3">
                    <AlertOctagon className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-red-100 leading-relaxed">
                      <strong className="font-bold text-red-300 uppercase">
                        Warnung – Gefährliche Reaktion mit Wasser (X):{' '}
                      </strong>
                      Keinen unkontrollierten Wasserstrahl einsetzen! Heftige Reaktion, Hitze- oder
                      Gasentwicklung möglich. Nur zugelassene Trockenlöschmittel oder Freigabe durch
                      Fachberater Chemie verwenden.
                    </div>
                  </div>
                )}
              </div>

              {/* 3 Critical Immediate-Action Callouts */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-5 border-b border-slate-800/90 bg-[#080e1d]">
                <div className="bg-[#0b1224] border border-red-500/30 rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-300">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    Erstabsperrung / Radius
                  </div>
                  <p className="text-xs text-slate-100 font-semibold leading-relaxed">
                    {activeEntry.isolationRadiusM}
                  </p>
                </div>

                <div className="bg-[#0b1224] border border-sky-500/30 rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    Schutzausrüstung (PSA)
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{activeEntry.ppe}</p>
                </div>

                <div className="bg-[#0b1224] border border-amber-500/30 rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Waves className="w-4 h-4 shrink-0" />
                    Dekontamination &amp; Wasser
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    <span className="font-semibold text-white">{activeEntry.waterReaction}.</span>{' '}
                    {activeEntry.decontamination}
                  </p>
                </div>
              </div>

              {/* Decoded Kemler Explanation Strip */}
              {activeDecodedAdr && (
                <div className="px-5 py-3.5 border-b border-slate-800/90 bg-[#0d152a] flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 whitespace-nowrap">
                    <Info className="w-4 h-4 shrink-0" />
                    ADR-Gefahrnummer {activeDecodedAdr.raw}:
                  </div>
                  <div className="text-xs text-slate-200 leading-relaxed">
                    {activeDecodedAdr.summary}
                  </div>
                </div>
              )}

              {/* 4 Detailed Firefighter Measure Sections */}
              <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. Hazards */}
                <section className="bg-[#080e1d] border border-slate-800/90 rounded-xl p-4 space-y-2.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Hauptgefahren (Mensch &amp; Einsatzkräfte)
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-200 leading-relaxed">
                    {activeEntry.hazards.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* 2. Firefighting */}
                <section className="bg-[#080e1d] border border-slate-800/90 rounded-xl p-4 space-y-2.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-red-400">
                    <Flame className="w-4 h-4 shrink-0" />
                    Brandbekämpfung &amp; Löschmittel
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-200 leading-relaxed">
                    {activeEntry.firefightingMeasures.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* 3. Spill & Environment */}
                <section className="bg-[#080e1d] border border-slate-800/90 rounded-xl p-4 space-y-2.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-sky-400">
                    <Droplets className="w-4 h-4 shrink-0" />
                    Maßnahmen bei Austritt / Leckage
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-200 leading-relaxed">
                    {activeEntry.spillMeasures.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* 4. First Aid */}
                <section className="bg-[#080e1d] border border-slate-800/90 rounded-xl p-4 space-y-2.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-400">
                    <HeartPulse className="w-4 h-4 shrink-0" />
                    Erste Hilfe &amp; Patientenversorgung
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-200 leading-relaxed">
                    {activeEntry.firstAid.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          ) : (
            /* Fallback Panel when Searching an Unlisted UN Number / Exotic Substance */
            <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-white">
                    {queriedUnForExternal
                      ? `UN ${queriedUnForExternal} nicht im Offline-Schnellkatalog`
                      : 'Stoff nicht im lokalen Schnellkatalog gefunden'}
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Wenden Sie bei unbekannten Stoffen immer die GAMS-Regel an, halten Sie mindestens
                    50–100 m Abstand mit dem Wind und nutzen Sie die amtlichen Fachdatenbanken unten
                    oder fordern Sie über die Leitstelle den Gefahrgutzug / Fachberater Chemie an.
                  </p>
                </div>
              </div>

              {decodedLiveKemler && (
                <div className="p-4 rounded-xl bg-[#080e1d] border border-amber-500/40 space-y-2">
                  <div className="text-xs font-bold text-amber-300">
                    Live-Auswertung ADR-Gefahrnummer {decodedLiveKemler.raw}
                  </div>
                  <div className="text-sm font-bold text-white">{decodedLiveKemler.summary}</div>
                  <div className="text-xs text-slate-300">
                    <strong>Hauptgefahr:</strong> {decodedLiveKemler.primaryMeaning}
                  </div>
                  {decodedLiveKemler.secondaryMeanings.length > 0 && (
                    <div className="text-xs text-slate-300">
                      <strong>Zusatzgefahren:</strong>{' '}
                      {decodedLiveKemler.secondaryMeanings.join(' · ')}
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-800 text-xs text-sky-300 font-medium">
                    <strong>Soforthinweis:</strong> {decodedLiveKemler.gamsHint}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Official External Specialist Reference Links (GESTIS & CEFIC ERI-Cards) */}
          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-sky-300 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  Amtliche Voll-Datenbanken für alle UN-Nummern (3.000+ Stoffe)
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  Für seltene Spezialchemikalien, detaillierte Grenzwerte (AEGL/ETW) oder
                  vollständige Sicherheitsdatenblätter direkt bei IFA GESTIS oder CEFIC ERI-Cards
                  nachschlagen.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href="https://gestis.dguv.de/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#080e1d] border border-slate-700 hover:border-blue-500 rounded-lg transition-colors whitespace-nowrap"
              >
                IFA GESTIS öffnen
                <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
              </a>
              <a
                href="https://www.ericards.net/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#080e1d] border border-slate-700 hover:border-amber-500 rounded-lg transition-colors whitespace-nowrap"
              >
                CEFIC ERI-Cards
                <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
