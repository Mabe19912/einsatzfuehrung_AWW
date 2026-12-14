import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Car,
  ExternalLink,
  FileText,
  Info,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  ADAC_RESCUE_URL,
  EURO_RESCUE_URL,
  EV_VU_CHECKLIST,
  ISO_17840_LEGEND,
  RESCUE_CATEGORY_LABELS,
  RESCUE_SHEET_BRANDS,
} from '../data/rescueSheetsDatabase';
import { RescueSheetBrand, RescueVehicleCategory } from '../types';
import { PageHeader } from './PageHeader';

const TOP_BRAND_IDS = [
  'vw',
  'mercedes',
  'bmw',
  'audi',
  'opel',
  'ford',
  'skoda',
  'hyundai',
  'renault',
  'tesla',
];

const CATEGORY_OPTIONS: { id: 'ALL' | RescueVehicleCategory; label: string }[] = [
  { id: 'ALL', label: 'Alle Fahrzeugtypen' },
  { id: 'pkw', label: 'PKW & SUV' },
  { id: 'ev_hybrid', label: 'Elektro & Hybrid (HV)' },
  { id: 'transporter', label: 'Transporter / LKW' },
  { id: 'wohnmobil', label: 'Wohnmobile / Camper' },
];

export const RescueSheetsView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | RescueVehicleCategory>('ALL');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [selectedBrandId, setSelectedBrandId] = useState<string>('vw');
  const [showIsoLegend, setShowIsoLegend] = useState(false);

  const sortedBrands = useMemo(
    () => [...RESCUE_SHEET_BRANDS].sort((a, b) => a.brand.localeCompare(b.brand, 'de')),
    []
  );

  const availableLetters = useMemo(() => {
    const letters = new Set<string>();
    for (const b of sortedBrands) {
      const ch = b.brand.trim().charAt(0).toUpperCase().replace('Š', 'S');
      letters.add(ch);
    }
    return Array.from(letters).sort((a, b) => a.localeCompare(b, 'de'));
  }, [sortedBrands]);

  const filteredBrands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return sortedBrands.filter((b) => {
      if (selectedCategory !== 'ALL' && !b.categories.includes(selectedCategory)) {
        return false;
      }

      if (selectedLetter !== 'ALL') {
        const first = b.brand.trim().charAt(0).toUpperCase().replace('Š', 'S');
        if (first !== selectedLetter) return false;
      }

      if (!q) return true;

      return (
        b.brand.toLowerCase().includes(q) ||
        b.country.toLowerCase().includes(q) ||
        b.popularModels.some((m) => m.toLowerCase().includes(q)) ||
        b.categories.some((c) => RESCUE_CATEGORY_LABELS[c].toLowerCase().includes(q)) ||
        b.hvDisconnectHint.toLowerCase().includes(q) ||
        b.battery12vHint.toLowerCase().includes(q)
      );
    });
  }, [sortedBrands, searchQuery, selectedCategory, selectedLetter]);

  const activeBrand: RescueSheetBrand | null = useMemo(() => {
    if (filteredBrands.length === 0) return null;
    return filteredBrands.find((b) => b.id === selectedBrandId) || filteredBrands[0];
  }, [filteredBrands, selectedBrandId]);

  const topBrands = useMemo(
    () =>
      TOP_BRAND_IDS.map((id) => RESCUE_SHEET_BRANDS.find((b) => b.id === id)).filter(
        (b): b is RescueSheetBrand => Boolean(b)
      ),
    []
  );

  const hasActiveFilter =
    Boolean(searchQuery.trim()) || selectedCategory !== 'ALL' || selectedLetter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedLetter('ALL');
  };

  const handleQuickBrand = (id: string) => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedLetter('ALL');
    setSelectedBrandId(id);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Technische Hilfeleistung (VU) · ISO 17840"
        title="Rettungskarten"
        subtitle="Finden Sie offizielle Hersteller-Rettungskarten nach Marke, Modell oder Antriebsart inklusive 12V- und Hochvolt-Trennstellen."
        guideSteps={[
          {
            title: 'Fahrzeug suchen',
            detail: 'Geben Sie Marke oder Modell ein oder nutzen Sie die Schnellauswahl für PKW, Elektro/Hybrid, Transporter und Wohnmobile.',
          },
          {
            title: 'Trennstellen prüfen',
            detail: 'Lesen Sie rechts sofort die wichtigsten Hinweise zu 12V-Batterie, Hochvolt-Abschaltung und Karosserie-Besonderheiten ab.',
          },
          {
            title: 'Rettungskarte öffnen',
            detail: 'Öffnen Sie direkt das offizielle Herstellerportal, Euro NCAP Rescue oder die ADAC-Übersicht.',
          },
        ]}
        actions={
          <>
            <a
              href={EURO_RESCUE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
            >
              Euro NCAP Rescue
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={ADAC_RESCUE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0b1224] border border-slate-800 text-sky-300 hover:border-slate-700 hover:bg-[#121d38] transition-colors whitespace-nowrap"
            >
              ADAC Übersicht
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setShowIsoLegend((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showIsoLegend
                  ? 'bg-[#111c36] border-blue-500/50 text-sky-300'
                  : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
              }`}
            >
              <Info className="w-3.5 h-3.5 text-sky-400" />
              ISO-Legende {showIsoLegend ? 'ausblenden' : 'anzeigen'}
            </button>
          </>
        }
      />

      {/* EV / VU 4-Step Quick Tactical Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {EV_VU_CHECKLIST.map((item) => (
          <div
            key={item.step}
            className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-3.5 flex items-start gap-3"
          >
            <div className="w-7 h-7 rounded-lg bg-orange-500/15 border border-orange-500/40 text-orange-300 font-black text-xs flex items-center justify-center shrink-0">
              {item.step}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">{item.title}</div>
              <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">{item.detail}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Search, Top Brands, Category & A-Z Filter Panel */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-7 space-y-1.5">
            <label htmlFor="rescue-sheet-search" className="block text-xs font-semibold text-slate-300">
              Suche nach Fahrzeugmarke, Modell oder Fahrzeugtyp
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="rescue-sheet-search"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (selectedLetter !== 'ALL') setSelectedLetter('ALL');
                }}
                placeholder="z. B. Volkswagen, Golf, ID.4, Mercedes Sprinter, Tesla Model Y, BMW, Ducato, Wohnmobil ..."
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

          <div className="lg:col-span-5 flex flex-wrap items-center gap-1.5">
            {CATEGORY_OPTIONS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#080e1d] border-slate-700/80 text-slate-300 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Top 10 Quick Access Brands */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-400">
            Häufigste Marken im Einsatzgebiet (Schnellzugriff):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {topBrands.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => handleQuickBrand(b.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                  activeBrand?.id === b.id && !hasActiveFilter
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#080e1d] border-slate-700/80 text-slate-200 hover:border-sky-500/60 hover:text-white'
                }`}
              >
                {b.brand}
              </button>
            ))}
          </div>
        </div>

        {/* A-Z Index Bar */}
        <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setSelectedLetter('ALL')}
            className={`px-2 py-1 text-[11px] font-bold rounded transition-colors ${
              selectedLetter === 'ALL'
                ? 'bg-blue-600 text-white'
                : 'bg-[#080e1d] text-slate-400 hover:text-white'
            }`}
          >
            A–Z ({sortedBrands.length})
          </button>
          {availableLetters.map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => setSelectedLetter(letter)}
              className={`w-7 h-7 text-xs font-bold rounded transition-colors ${
                selectedLetter === letter
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#080e1d] text-slate-300 hover:bg-[#14203d] hover:text-white'
              }`}
            >
              {letter}
            </button>
          ))}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
              Filter zurücksetzen
            </button>
          )}
        </div>
      </div>

      {/* Main Split-Pane: Left Brand Directory / Right Brand Rescue Sheet & THL Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Brand List */}
        <div className="lg:col-span-4 bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800/90 bg-[#080e1d] flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              Fahrzeugmarken ({filteredBrands.length})
            </span>
            <span className="text-[11px] text-slate-400">Klick für Details &amp; PDF</span>
          </div>

          {filteredBrands.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
              <div className="text-xs font-semibold text-white">
                Keine Marke für „{searchQuery}“ gefunden
              </div>
              <p className="text-[11px] text-slate-400">
                Für seltene Kleinserien oder Sondermodelle nutzen Sie direkt das Euro NCAP
                Euro-Rescue-Portal.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500"
                >
                  Alle Marken anzeigen
                </button>
                <a
                  href={EURO_RESCUE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#080e1d] border border-slate-700 text-sky-300 rounded-lg hover:border-sky-500"
                >
                  Euro Rescue
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="max-h-[720px] overflow-y-auto divide-y divide-slate-800/70">
              {filteredBrands.map((b) => {
                const isSelected = activeBrand?.id === b.id;
                const hasEv = b.categories.includes('ev_hybrid');
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBrandId(b.id)}
                    className={`w-full text-left px-4 py-3 flex items-start justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'bg-blue-600/20 border-l-4 border-l-blue-500'
                        : 'hover:bg-[#111b33]/70 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">{b.brand}</span>
                        {hasEv && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-orange-500/15 border border-orange-500/40 text-orange-300 shrink-0">
                            HV/E
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {b.popularModels.slice(0, 4).join(' · ')}
                      </div>
                    </div>
                    <FileText
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isSelected ? 'text-sky-300' : 'text-slate-500'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Manufacturer Rescue Sheet Portal + VU / THL Guidance */}
        <div className="lg:col-span-8 space-y-4">
          {activeBrand && (
            <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden">
              {/* Top Manufacturer Header & Big Open Rescue Sheet CTA */}
              <div className="p-5 sm:p-6 border-b border-slate-800/90 bg-gradient-to-r from-[#0d172e] to-[#0b1224] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeBrand.categories.map((cat) => (
                        <span
                          key={cat}
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                            cat === 'ev_hybrid'
                              ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
                              : cat === 'wohnmobil'
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                : 'bg-[#050914] border-slate-700 text-sky-300'
                          }`}
                        >
                          {RESCUE_CATEGORY_LABELS[cat]}
                        </span>
                      ))}
                      <span className="text-xs text-slate-400 ml-1">{activeBrand.country}</span>
                    </div>

                    <h2 className="text-2xl font-bold text-white leading-tight">
                      {activeBrand.brand}
                    </h2>

                    {activeBrand.hasQrStickers && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-emerald-300 font-medium">
                        <QrCode className="w-3.5 h-3.5 shrink-0" />
                        {activeBrand.hasQrStickers}
                      </div>
                    )}
                  </div>

                  {/* Primary Direct Action: Open Official Rescue Sheet Portal */}
                  <a
                    href={activeBrand.officialPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold rounded-xl bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-950/50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-4 h-4" />
                    Rettungskarten öffnen
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>

                {/* Official Source Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#050914] border border-slate-800 text-xs">
                  <span className="text-slate-300">
                    <strong className="text-white">Offizielle Quelle:</strong>{' '}
                    {activeBrand.portalLabel}
                  </span>
                  <a
                    href={activeBrand.officialPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-400 hover:text-sky-300 font-semibold inline-flex items-center gap-1"
                  >
                    Direktlink starten
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Popular Models List */}
              <div className="px-5 sm:px-6 py-4 border-b border-slate-800/90 bg-[#080e1d] space-y-2">
                <div className="text-xs font-bold text-slate-300">
                  Typische Modelle &amp; Baureihen ({activeBrand.brand}):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeBrand.popularModels.map((model) => (
                    <span
                      key={model}
                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-[#0b1224] border border-slate-700/80 text-slate-200"
                    >
                      {model}
                    </span>
                  ))}
                </div>
              </div>

              {/* Critical THL / Electrical Safety Cards */}
              <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#080e1d] border border-emerald-500/30 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <BatteryCharging className="w-4 h-4 shrink-0" />
                    12V-Bordnetzbatterie (Typischer Einbauort)
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {activeBrand.battery12vHint}
                  </p>
                </div>

                <div className="bg-[#080e1d] border border-orange-500/40 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-orange-300">
                    <Zap className="w-4 h-4 shrink-0" />
                    Hochvolt-Trennstelle (E-Auto / Hybrid)
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {activeBrand.hvDisconnectHint}
                  </p>
                </div>

                <div className="md:col-span-2 bg-[#080e1d] border border-slate-800/90 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                    <Wrench className="w-4 h-4 shrink-0" />
                    Hinweise für Technische Hilfeleistung (Schere / Spreizer / Brand)
                  </div>
                  <ul className="space-y-2 text-xs text-slate-200 leading-relaxed">
                    {activeBrand.extricationNotes.map((note, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 shrink-0" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-slate-800/80 text-[11px] text-amber-300 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Verbindlich ist im Einsatz immer das modell- und baujahrgenaue PDF aus dem
                      offiziellen Hersteller-Portal oben (Karosserieform, Türanzahl &amp; Antrieb
                      exakt abgleichen).
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ISO 17840 Color & Symbol Reading Guide */}
          {showIsoLegend && (
            <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-sky-400" />
                  <h3 className="text-sm font-bold text-white">
                    ISO 17840 Farblegende – Rettungskarte im Einsatz richtig lesen
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">Einheitlicher Standard</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ISO_17840_LEGEND.map((item) => (
                  <div
                    key={item.label}
                    className="p-3 rounded-lg bg-[#080e1d] border border-slate-800/90 space-y-1.5"
                  >
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-bold rounded border ${item.colorClass}`}
                    >
                      {item.label}
                    </span>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{item.meaning}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
