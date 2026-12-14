import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  Database,
  Droplets,
  ExternalLink,
  Flame,
  Globe,
  HeartPulse,
  Info,
  Loader2,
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
import {
  ResolvedHazmatSheet,
  fetchBamSubstanceDetail,
  getBamDirectSearchUrl,
  resolveBamSubstanceToSheet,
  searchBamDgg,
} from '../data/bamDggClient';
import { BamSearchItem, BamSearchResponse, HazmatEntry } from '../types';
import { PageHeader } from './PageHeader';

const QUICK_UN_SHORTCUTS: { query: string; un: string; label: string }[] = [
  { query: '1202', un: '1202', label: 'UN 1202 Diesel' },
  { query: '1203', un: '1203', label: 'UN 1203 Benzin' },
  { query: '1965', un: '1965', label: 'UN 1965 Flüssiggas' },
  { query: '3480', un: '3480', label: 'UN 3480 Lithium-Akku' },
  { query: '1005', un: '1005', label: 'UN 1005 Ammoniak' },
  { query: '1789', un: '1789', label: 'UN 1789 Salzsäure' },
  { query: '1001', un: '1001', label: 'UN 1001 Acetylen' },
  { query: '1830', un: '1830', label: 'UN 1830 Schwefelsäure' },
];

function getClassMeta(adrClass: string) {
  const major = adrClass.trim().charAt(0);
  if (major === '1') {
    return {
      code: '1',
      title: 'Klasse 1 · Explosive Stoffe',
      shortTitle: 'Kl. 1 Explosiv',
      colorClass: 'bg-orange-600/20 text-orange-300 border-orange-500/50',
      summary: 'Explosive Stoffe und Gegenstände mit Explosivstoff.',
    };
  }
  if (major === '7') {
    return {
      code: '7',
      title: 'Klasse 7 · Radioaktive Stoffe',
      shortTitle: 'Kl. 7 Radioaktiv',
      colorClass: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/50',
      summary: 'Radioaktive Stoffe (A-Einsatz).',
    };
  }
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

function extractUnDigits(raw: string): string {
  return raw.trim().toUpperCase().replace(/^UN\s*/i, '').replace(/\s+/g, '');
}

export const HazmatDatabaseView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [bamResultMode, setBamResultMode] = useState<'all' | 'dglist'>('all');

  // Interactive orange ADR placard (Warntafel) inputs
  const [placardAdrInput, setPlacardAdrInput] = useState('');
  const [placardUnInput, setPlacardUnInput] = useState('');

  // Live BAM DGG-Info search state
  const [bamSearchResponse, setBamSearchResponse] = useState<BamSearchResponse | null>(null);
  const [bamSearching, setBamSearching] = useState(false);
  const [bamSearchError, setBamSearchError] = useState<string | null>(null);

  // Selected item state (either live BAM substance or offline quick-catalog entry)
  const [selectedBamId, setSelectedBamId] = useState<string | null>(null);
  const [selectedOfflineUn, setSelectedOfflineUn] = useState<string>('1202');
  const [loadingBamDetail, setLoadingBamDetail] = useState(false);
  const [bamDetailError, setBamDetailError] = useState<string | null>(null);
  const [resolvedBamSheet, setResolvedBamSheet] = useState<ResolvedHazmatSheet | null>(null);

  // Inline UI states
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showGams, setShowGams] = useState(false);

  const detailAbortRef = useRef<AbortController | null>(null);

  const effectiveQuery = useMemo(() => {
    const unPart = extractUnDigits(placardUnInput);
    if (unPart.length >= 2) return unPart;
    return searchQuery.trim();
  }, [placardUnInput, searchQuery]);

  // Detect if user entered a pure ADR Kemler code (2-3 digits or X + 2-3 digits)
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

  // Should we query BAM DGG-Info live?
  // Query BAM whenever the user enters >= 2 chars (UN-Nr., Stoffname, Synonym, CAS-Nr., Formel)
  // except when it's strictly a 2-3 digit Kemler code without placard UN input.
  const isPureKemlerSearch = useMemo(() => {
    if (placardUnInput.trim().length >= 2) return false;
    const cleaned = searchQuery.trim().toUpperCase().replace(/^ADR\s*/i, '').replace(/\s+/g, '');
    return /^X?[2-9][0-9]{1,2}$/.test(cleaned);
  }, [searchQuery, placardUnInput]);

  const shouldQueryBam = effectiveQuery.length >= 2 && !isPureKemlerSearch;

  // Debounced live BAM DGG-Info search
  useEffect(() => {
    if (!shouldQueryBam) {
      setBamSearchResponse(null);
      setBamSearchError(null);
      setBamSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setBamSearching(true);
      setBamSearchError(null);
      try {
        const data = await searchBamDgg(effectiveQuery, bamResultMode, controller.signal);
        setBamSearchResponse(data);
        // Auto-select first matching result (prefer exact UN match if available)
        if (data.results.length > 0) {
          const digits = extractUnDigits(effectiveQuery);
          const preferred =
            data.results.find((r) => r.unNumber === digits) || data.results[0];
          setSelectedBamId(preferred.dggId);
        } else {
          setSelectedBamId(null);
          setResolvedBamSheet(null);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setBamSearchError(
          err instanceof Error ? err.message : 'BAM DGG-Info konnte nicht erreicht werden.'
        );
        setBamSearchResponse(null);
      } finally {
        if (!controller.signal.aborted) {
          setBamSearching(false);
        }
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [effectiveQuery, bamResultMode, shouldQueryBam]);

  // Fetch full BAM substance detail whenever selectedBamId changes
  useEffect(() => {
    if (!selectedBamId) {
      setResolvedBamSheet(null);
      setBamDetailError(null);
      setLoadingBamDetail(false);
      return;
    }

    if (detailAbortRef.current) {
      detailAbortRef.current.abort();
    }
    const controller = new AbortController();
    detailAbortRef.current = controller;

    setLoadingBamDetail(true);
    setBamDetailError(null);

    void fetchBamSubstanceDetail(selectedBamId, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        setResolvedBamSheet(resolveBamSubstanceToSheet(detail));
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        setBamDetailError(
          err instanceof Error ? err.message : 'BAM Stoffdetails konnten nicht geladen werden.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingBamDetail(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [selectedBamId]);

  // Filter live BAM results by selected ADR class if chosen
  const filteredBamResults: BamSearchItem[] = useMemo(() => {
    const raw = bamSearchResponse?.results || [];
    if (selectedClass === 'ALL') return raw;
    return raw.filter((item) => item.adrClass.trim().charAt(0) === selectedClass);
  }, [bamSearchResponse, selectedClass]);

  // Offline quick catalog filtering (used when search bar is empty, pure ADR Kemler search, or BAM offline fallback)
  const filteredOfflineEntries: HazmatEntry[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const digits = extractUnDigits(searchQuery);
    const placardUnDigits = extractUnDigits(placardUnInput);

    return HAZMAT_ENTRIES.filter((entry) => {
      if (selectedClass !== 'ALL' && entry.adrClass.charAt(0) !== selectedClass) {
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
      if (!q) return true;
      const adrClean = q.replace(/^adr\s*/i, '').replace(/\s+/g, '');
      return (
        entry.unNumber.toLowerCase().includes(digits.toLowerCase()) ||
        `un${entry.unNumber}`.includes(q.replace(/\s+/g, '')) ||
        entry.adrCode.toLowerCase().includes(adrClean) ||
        entry.name.toLowerCase().includes(q) ||
        entry.aliases.some((a) => a.toLowerCase().includes(q)) ||
        entry.adrClass.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedClass, placardUnInput, placardAdrInput]);

  // Determine active sheet to render on the right
  const activeSheet: ResolvedHazmatSheet | null = useMemo(() => {
    if (shouldQueryBam && !bamSearchError) {
      if (resolvedBamSheet) return resolvedBamSheet;
      return null;
    }
    if (filteredOfflineEntries.length === 0) return null;
    const match =
      filteredOfflineEntries.find((e) => e.unNumber === selectedOfflineUn) ||
      filteredOfflineEntries[0];
    return {
      source: 'offline_catalog',
      entry: match,
    };
  }, [shouldQueryBam, bamSearchError, resolvedBamSheet, filteredOfflineEntries, selectedOfflineUn]);

  const activeEntry = activeSheet?.entry || null;
  const activeBamDetail = activeSheet?.bamDetail || null;

  const activeDecodedAdr = useMemo(
    () => (activeEntry?.adrCode ? decodeAdrKemlerCode(activeEntry.adrCode) : null),
    [activeEntry]
  );

  const handleQuickShortcut = (query: string, un: string) => {
    setSelectedClass('ALL');
    setPlacardAdrInput('');
    setPlacardUnInput('');
    setSelectedOfflineUn(un);
    setSearchQuery(query);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedClass('ALL');
    setPlacardAdrInput('');
    setPlacardUnInput('');
    setSelectedBamId(null);
    setResolvedBamSheet(null);
    setBamSearchResponse(null);
    setBamSearchError(null);
  };

  const handleCopyBriefing = async (sheet: ResolvedHazmatSheet) => {
    const { entry, bamDetail } = sheet;
    const lines = [
      `GEFAHRGUT-KURZINFO (BAM DGG-Info): UN ${entry.unNumber} – ${entry.name}`,
      `ADR-Gefahrnummer: ${entry.adrCode} | Klasse: ${entry.adrClass} (${entry.classificationCode}) | VG: ${entry.packingGroup}`,
      ...(bamDetail?.casNumber ? [`CAS-Nr.: ${bamDetail.casNumber} | BAM-Nr.: ${bamDetail.bamNumber || '-'}`] : []),
      ...(bamDetail?.tunnelRestrictionCode
        ? [`Tunnelbeschränkungscode: ${bamDetail.tunnelRestrictionCode}`]
        : []),
      `Absperrradius: ${entry.isolationRadiusM}`,
      `PSA: ${entry.ppe}`,
      `Wasserreaktion: ${entry.waterReaction}`,
      `Dekontamination: ${entry.decontamination}`,
      `Hauptgefahren: ${entry.hazards.join(' | ')}`,
      `Brandbekämpfung: ${entry.firefightingMeasures.join(' | ')}`,
      `Austritt / Leckage: ${entry.spillMeasures.join(' | ')}`,
      `Erste Hilfe: ${entry.firstAid.join(' | ')}`,
      `Quelle: ${bamDetail?.sourceUrl || 'https://www.dgg.bam.de/dgginfo/'}`,
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(bamDetail?.dggId || entry.unNumber);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === (bamDetail?.dggId || entry.unNumber) ? null : prev));
      }, 2200);
    } catch {
      // Clipboard unavailable
    }
  };

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    selectedClass !== 'ALL' ||
    Boolean(placardAdrInput.trim()) ||
    Boolean(placardUnInput.trim());

  const isWaterDanger = (entry: HazmatEntry) =>
    entry.waterReaction === 'Reagiert gefährlich mit Wasser (X)' ||
    entry.adrCode.toUpperCase().startsWith('X');

  const showingBamList = shouldQueryBam && !bamSearchError;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="BAM Datenbank Gefahrgut (DGG-Info · ADR)"
        title="Gefahrgutdatenbank"
        subtitle="Suchen Sie Gefahrstoffe über UN-Nummer, Stoffname, CAS-Nummer oder die orangefarbene Warntafel und lesen Sie Schutzmaßnahmen sofort ab."
        guideSteps={[
          {
            title: 'Warntafel oder Stoff eingeben',
            detail: 'Tragen Sie die obere Gefahrnummer (Kemler) und untere UN-Nummer in die Warntafel ein oder suchen Sie direkt nach einem Stoffnamen.',
          },
          {
            title: 'Treffer auswählen',
            detail: 'Wählen Sie links den passenden Eintrag aus der Live-Suche der BAM oder aus den häufigsten Einsatzstoffen.',
          },
          {
            title: 'Maßnahmen & GAMS prüfen',
            detail: 'Rechts erscheinen Absperrradius, PSA, Löschmittel und Erste Hilfe. Die GAMS-Regel lässt sich jederzeit oben einblenden.',
          },
        ]}
        actions={
          <>
            <a
              href={getBamDirectSearchUrl(effectiveQuery)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0b1224] border border-slate-800 text-sky-300 hover:border-slate-700 hover:bg-[#121d38] transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              BAM DGG-Info
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => setShowGams((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showGams
                  ? 'bg-[#111c36] border-blue-500/50 text-sky-300'
                  : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              GAMS-Regel {showGams ? 'ausblenden' : 'anzeigen'}
            </button>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0b1224] border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                Zurücksetzen
              </button>
            )}
          </>
        }
      />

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
        {/* Left: Unified BAM Live Search & Class Filters */}
        <div className="xl:col-span-8 bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="hazmat-search" className="text-xs font-semibold text-slate-300">
                BAM DGG-Info Live-Suche: UN-Nummer, Stoffname, CAS-Nr., Formel oder ADR-Code
              </label>
              <div className="inline-flex items-center p-0.5 rounded-md bg-[#050914] border border-slate-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => setBamResultMode('all')}
                  className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                    bamResultMode === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Alle BAM-Stoffe
                </button>
                <button
                  type="button"
                  onClick={() => setBamResultMode('dglist')}
                  className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                    bamResultMode === 'dglist'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Nur ADR-Tabelle A
                </button>
              </div>
            </div>

            <div className="relative">
              {bamSearching ? (
                <Loader2 className="w-4 h-4 text-sky-400 animate-spin absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              ) : (
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
              <input
                id="hazmat-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Beliebigen Gefahrstoff eingeben: z. B. 1203, UN 1965, Peressigsäure, 7647-01-0, H2SO4, Chlor, 268, X88 ..."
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
              {QUICK_UN_SHORTCUTS.map((item) => (
                <button
                  key={item.un}
                  type="button"
                  onClick={() => handleQuickShortcut(item.query, item.un)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                    searchQuery.trim() === item.query
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#080e1d] border-slate-700/80 text-slate-300 hover:border-sky-500/60 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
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
                Alle Klassen
              </button>
              <button
                type="button"
                onClick={() => setSelectedClass('1')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                  selectedClass === '1'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#080e1d] border-slate-700/80 text-slate-300 hover:text-white'
                }`}
              >
                Kl. 1 Explosiv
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
                  {cls.shortTitle}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedClass('7')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                  selectedClass === '7'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#080e1d] border-slate-700/80 text-slate-300 hover:text-white'
                }`}
              >
                Kl. 7 Radioaktiv
              </button>
            </div>
          </div>
        </div>

        {/* Right: Interactive Orange Warntafel & Live ADR Kemler Decoder */}
        <div className="xl:col-span-4 bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-white">Warntafel-Direkteingabe</div>
              <div className="text-[11px] text-slate-400">
                Gefahrnummer (oben) &amp; UN-Nummer (unten) direkt abfragen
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
                  placeholder={activeEntry?.adrCode && activeEntry.adrCode !== '--' ? activeEntry.adrCode : '33'}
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
                  Geben Sie unten eine beliebige 4-stellige{' '}
                  <strong className="text-slate-200">UN-Nummer</strong> für die direkte BAM-Abfrage
                  ein oder oben die <strong className="text-slate-200">Gefahrnummer</strong> (z. B.{' '}
                  <span className="font-mono text-amber-300">268</span>,{' '}
                  <span className="font-mono text-red-300">X88</span>).
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* BAM Connection Notice on Error (automatic fallback to offline quick-catalog) */}
      {bamSearchError && (
        <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-200">
          <div>
            <strong className="font-bold">BAM Live-Abfrage vorübergehend nicht erreichbar: </strong>
            {bamSearchError} – Offline-Schnellkatalog ist aktiv.
          </div>
          <a
            href={getBamDirectSearchUrl(effectiveQuery)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-amber-100 underline whitespace-nowrap"
          >
            Direkt bei dgg.bam.de suchen
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Main Split-Pane Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List: Live BAM Results OR Offline Quick-Access Catalog */}
        <div className="lg:col-span-4 bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800/90 bg-[#080e1d] flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              {showingBamList ? (
                <>
                  <Globe className="w-3.5 h-3.5 text-sky-400" />
                  BAM DGG-Info Treffer ({filteredBamResults.length}
                  {bamSearchResponse && bamSearchResponse.allCount > filteredBamResults.length
                    ? ` von ${bamSearchResponse.allCount}`
                    : ''}
                  )
                </>
              ) : (
                <>
                  <Database className="w-3.5 h-3.5 text-amber-400" />
                  Einsatz-Schnellkatalog ({filteredOfflineEntries.length})
                </>
              )}
            </span>
            {showingBamList && (
              <span className="text-[10px] font-semibold text-emerald-400">Live BAM</span>
            )}
          </div>

          {showingBamList ? (
            bamSearching ? (
              <div className="p-8 text-center space-y-2">
                <Loader2 className="w-6 h-6 text-sky-400 animate-spin mx-auto" />
                <div className="text-xs font-semibold text-white">
                  Durchsuche BAM Datenbank GEFAHRGUT...
                </div>
                <div className="text-[11px] text-slate-400">
                  Abfrage an dgg.bam.de für „{effectiveQuery}“
                </div>
              </div>
            ) : filteredBamResults.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
                <div className="text-xs font-semibold text-white">
                  Keine BAM-Treffer für „{effectiveQuery}“
                  {selectedClass !== 'ALL' ? ` in Klasse ${selectedClass}` : ''}
                </div>
                <p className="text-[11px] text-slate-400">
                  Prüfen Sie die Schreibweise, entfernen Sie den Klassenfilter oder suchen Sie nach
                  einer 4-stelligen UN-Nummer.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
                >
                  Filter zurücksetzen
                </button>
              </div>
            ) : (
              <div className="max-h-[780px] overflow-y-auto divide-y divide-slate-800/70">
                {filteredBamResults.map((item) => {
                  const isSelected = selectedBamId === item.dggId;
                  const clsMeta = getClassMeta(item.adrClass || '?');
                  return (
                    <button
                      key={item.dggId}
                      type="button"
                      onClick={() => setSelectedBamId(item.dggId)}
                      className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors ${
                        isSelected
                          ? 'bg-blue-600/20 border-l-4 border-l-blue-500'
                          : 'hover:bg-[#111b33]/70 border-l-4 border-l-transparent'
                      }`}
                    >
                      {/* Mini Orange UN Tag */}
                      <div className="w-14 shrink-0 bg-orange-500 border-2 border-black rounded text-center font-mono font-black text-black leading-none overflow-hidden shadow-sm">
                        <div className="border-b-2 border-black py-0.5 text-[10px]">
                          UN
                        </div>
                        <div className="py-0.5 text-[11px]">{item.unNumber || '----'}</div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-xs font-bold text-white leading-snug line-clamp-2">
                          {item.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.adrClass && (
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border ${clsMeta.colorClass}`}
                            >
                              Kl. {item.adrClass}
                            </span>
                          )}
                          {item.packingGroup && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-[#050914] border border-slate-700 text-slate-300">
                              VG {item.packingGroup}
                            </span>
                          )}
                          {item.casNumber && (
                            <span className="text-[10px] font-mono text-slate-400 truncate">
                              CAS {item.casNumber}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : filteredOfflineEntries.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
              <div className="text-xs font-semibold text-white">
                Kein Treffer im Schnellkatalog
              </div>
              <p className="text-[11px] text-slate-400">
                Geben Sie eine UN-Nummer oder einen Stoffnamen ein, um alle registrierten Stoffe
                direkt über BAM DGG-Info abzurufen.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
              >
                Alle zurücksetzen
              </button>
            </div>
          ) : (
            <div className="max-h-[780px] overflow-y-auto divide-y divide-slate-800/70">
              {filteredOfflineEntries.map((entry) => {
                const isSelected = activeEntry?.unNumber === entry.unNumber && !activeBamDetail;
                const clsMeta = getClassMeta(entry.adrClass);
                const waterAlert = isWaterDanger(entry);
                return (
                  <button
                    key={entry.unNumber}
                    type="button"
                    onClick={() => {
                      setSelectedOfflineUn(entry.unNumber);
                      setSelectedBamId(null);
                    }}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors ${
                      isSelected
                        ? 'bg-blue-600/20 border-l-4 border-l-blue-500'
                        : 'hover:bg-[#111b33]/70 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="w-14 shrink-0 bg-orange-500 border-2 border-black rounded text-center font-mono font-black text-black leading-none overflow-hidden shadow-sm">
                      <div className="border-b-2 border-black py-0.5 text-[11px]">
                        {entry.adrCode}
                      </div>
                      <div className="py-0.5 text-[11px]">{entry.unNumber}</div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-xs font-bold text-white leading-snug line-clamp-2">
                        {entry.name}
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

        {/* Right Detail View: Official BAM DGG-Info Data + Full Firefighter Protective Measures */}
        <div className="lg:col-span-8 space-y-4">
          {loadingBamDetail ? (
            <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-12 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-sky-400 animate-spin mx-auto" />
              <div className="text-sm font-bold text-white">
                Lade offizielle ADR-Gefahrgutdaten von BAM DGG-Info...
              </div>
              <p className="text-xs text-slate-400">
                Gefahrnummer, Gefahrzettel, Klassifizierungscode, Tunnelbeschränkungscode und
                Feuerwehr-Schutzmaßnahmen werden aufbereitet.
              </p>
            </div>
          ) : bamDetailError ? (
            <div className="bg-[#0b1224] border border-red-500/40 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-red-300">
                <AlertTriangle className="w-5 h-5" />
                Stoffdetails konnten nicht geladen werden
              </div>
              <p className="text-xs text-slate-300">{bamDetailError}</p>
              <a
                href={getBamDirectSearchUrl(effectiveQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500"
              >
                Direkt bei BAM DGG-Info öffnen
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : activeSheet && activeEntry ? (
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
                        {activeBamDetail ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                            <Globe className="w-3 h-3" />
                            BAM DGG-Info ({activeBamDetail.regulation})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded bg-blue-500/15 border border-blue-500/40 text-sky-300">
                            Schnellkatalog · ADR
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-xs font-bold rounded border ${
                            getClassMeta(activeEntry.adrClass).colorClass
                          }`}
                        >
                          ADR Klasse {activeEntry.adrClass}
                        </span>
                        {activeEntry.classificationCode && activeEntry.classificationCode !== '-' && (
                          <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded bg-[#050914] border border-slate-700 text-slate-300">
                            Code: {activeEntry.classificationCode}
                          </span>
                        )}
                        {activeEntry.packingGroup && activeEntry.packingGroup !== '-' && (
                          <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded bg-[#050914] border border-slate-700 text-slate-300">
                            VG: {activeEntry.packingGroup}
                          </span>
                        )}
                        {activeBamDetail?.tunnelRestrictionCode && (
                          <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded bg-[#050914] border border-amber-500/40 text-amber-300">
                            Tunnel: {activeBamDetail.tunnelRestrictionCode}
                          </span>
                        )}
                      </div>

                      <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight">
                        UN {activeEntry.unNumber} · {activeEntry.name}
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                        {activeBamDetail?.casNumber && (
                          <span>
                            <strong className="text-slate-300">CAS-Nr.:</strong>{' '}
                            <span className="font-mono text-slate-200">
                              {activeBamDetail.casNumber}
                            </span>
                          </span>
                        )}
                        {activeBamDetail?.bamNumber && (
                          <span>
                            <strong className="text-slate-300">BAM-Nr.:</strong>{' '}
                            <span className="font-mono text-slate-200">
                              {activeBamDetail.bamNumber}
                            </span>
                          </span>
                        )}
                        {activeBamDetail?.environmentallyHazardous &&
                          activeBamDetail.environmentallyHazardous !== 'unbekannt' && (
                            <span>
                              <strong className="text-slate-300">Umweltgefährdend:</strong>{' '}
                              <span
                                className={
                                  activeBamDetail.environmentallyHazardous === 'ja'
                                    ? 'font-bold text-amber-300'
                                    : 'text-slate-300'
                                }
                              >
                                {activeBamDetail.environmentallyHazardous === 'ja' ? 'Ja' : 'Nein'}
                              </span>
                            </span>
                          )}
                      </div>

                      {/* Official BAM Gefahrzettel Images + Text Labels */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {activeBamDetail?.dangerLabelImages &&
                        activeBamDetail.dangerLabelImages.length > 0 ? (
                          activeBamDetail.dangerLabelImages.map((img) => (
                            <div
                              key={img.url}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#050914] border border-slate-700/80"
                              title={img.caption}
                            >
                              <img
                                src={img.url}
                                alt={img.caption}
                                className="w-7 h-7 object-contain"
                                loading="lazy"
                              />
                              <span className="text-[11px] font-semibold text-slate-200">
                                {img.caption.replace(/^Gefahrzettel für\s*/i, '')}
                              </span>
                            </div>
                          ))
                        ) : (
                          <>
                            <span className="text-[11px] font-semibold text-slate-400">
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
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Copy & BAM Direct Actions */}
                  <div className="flex flex-wrap sm:flex-col items-stretch gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyBriefing(activeSheet)}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
                    >
                      {copiedId === (activeBamDetail?.dggId || activeEntry.unNumber) ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Kopiert für Notiz
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Kurzinfo kopieren
                        </>
                      )}
                    </button>
                    {activeBamDetail && (
                      <a
                        href={activeBamDetail.detailUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#050914] border border-slate-700 hover:border-sky-500 text-sky-300 transition-colors whitespace-nowrap"
                      >
                        BAM Detailinfo
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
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

              {/* Decoded Kemler + Official BAM Classification Strip */}
              {(activeDecodedAdr ||
                activeBamDetail?.classificationDescription ||
                activeBamDetail?.tunnelRestrictionDescription) && (
                <div className="px-5 py-3.5 border-b border-slate-800/90 bg-[#0d152a] space-y-1.5 text-xs">
                  {activeDecodedAdr && (
                    <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-amber-300 whitespace-nowrap">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        ADR-Gefahrnummer {activeDecodedAdr.raw}:
                      </span>
                      <span className="text-slate-200">{activeDecodedAdr.summary}</span>
                    </div>
                  )}
                  {activeBamDetail?.classificationDescription && (
                    <div className="text-slate-300">
                      <strong className="text-sky-300">
                        BAM Klassifizierung ({activeBamDetail.classificationCode}):
                      </strong>{' '}
                      {activeBamDetail.classificationDescription}
                    </div>
                  )}
                  {activeBamDetail?.tunnelRestrictionDescription && (
                    <div className="text-slate-300">
                      <strong className="text-amber-300">
                        Tunnelbeschränkung ({activeBamDetail.tunnelRestrictionCode}):
                      </strong>{' '}
                      {activeBamDetail.tunnelRestrictionDescription}
                    </div>
                  )}
                  {activeBamDetail?.specialProvisions &&
                    activeBamDetail.specialProvisions.length > 0 && (
                      <div className="text-slate-400">
                        <strong className="text-slate-300">ADR-Sondervorschriften:</strong>{' '}
                        {activeBamDetail.specialProvisions.join(', ')}
                      </div>
                    )}
                </div>
              )}

              {/* 4 Detailed Firefighter Measure Sections */}
              <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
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
            /* Empty / Live Kemler Decoder Fallback */
            <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
                  <Search className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-white">
                    Stoff aus der BAM-Ergebnisliste auswählen oder neu suchen
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Geben Sie eine beliebige UN-Nummer, Stoffbezeichnung, CAS-Nummer oder Formel in
                    das Suchfeld ein – die Datenbank fragt live alle Einträge der BAM Datenbank
                    GEFAHRGUT ab.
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
                  <div className="pt-2 border-t border-slate-800 text-xs text-sky-300 font-medium">
                    <strong>Soforthinweis:</strong> {decodedLiveKemler.gamsHint}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Official Attribution & Specialist Links (BAM DGG-Info dl-de/by-2-0 + GESTIS + ERI-Cards) */}
          <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-sky-300 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  Datenquelle: BAM Datenbank GEFAHRGUT (DGG-Info) · dl-de/by-2-0
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  Gefahrgutdaten der Bundesanstalt für Materialforschung und -prüfung (BAM). Ergänzend
                  direkt erreichbar: IFA GESTIS und CEFIC ERI-Cards.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={activeBamDetail?.sourceUrl || getBamDirectSearchUrl(effectiveQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
              >
                BAM DGG-Info
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href="https://gestis.dguv.de/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#080e1d] border border-slate-700 hover:border-blue-500 rounded-lg transition-colors whitespace-nowrap"
              >
                IFA GESTIS
                <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
              </a>
              <a
                href="https://www.ericards.net/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#080e1d] border border-slate-700 hover:border-amber-500 rounded-lg transition-colors whitespace-nowrap"
              >
                ERI-Cards
                <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
