import React, { useEffect, useState } from 'react';
import { ClipboardCheck, Minus, Plus, RotateCcw } from 'lucide-react';

export interface ManvTriageCounts {
  sk1: number;
  sk2: number;
  sk3: number;
  sk4: number;
  black: number;
  uninjured: number;
  transported: number;
}

const EMPTY_COUNTS: ManvTriageCounts = {
  sk1: 0,
  sk2: 0,
  sk3: 0,
  sk4: 0,
  black: 0,
  uninjured: 0,
  transported: 0,
};

interface ManvTriageBarProps {
  storageKey: string;
  activeIncidentNumber?: string;
  onLogTriageSummary: (summaryLine: string) => Promise<void>;
}

const TRIAGE_COLUMNS: {
  key: keyof ManvTriageCounts;
  code: string;
  label: string;
  dotClass: string;
  valueClass: string;
}[] = [
  {
    key: 'sk1',
    code: 'SK I',
    label: 'Rot · Sofort',
    dotClass: 'bg-red-500',
    valueClass: 'text-red-400',
  },
  {
    key: 'sk2',
    code: 'SK II',
    label: 'Gelb · Dringend',
    dotClass: 'bg-amber-400',
    valueClass: 'text-amber-300',
  },
  {
    key: 'sk3',
    code: 'SK III',
    label: 'Grün · Leicht',
    dotClass: 'bg-emerald-500',
    valueClass: 'text-emerald-400',
  },
  {
    key: 'sk4',
    code: 'SK IV',
    label: 'Blau · Abwartend',
    dotClass: 'bg-blue-500',
    valueClass: 'text-blue-400',
  },
  {
    key: 'black',
    code: 'EX / †',
    label: 'Schwarz',
    dotClass: 'bg-slate-400',
    valueClass: 'text-slate-200',
  },
  {
    key: 'uninjured',
    code: 'Betr.',
    label: 'Unverletzt',
    dotClass: 'bg-slate-500',
    valueClass: 'text-slate-300',
  },
  {
    key: 'transported',
    code: 'Abtr.',
    label: 'Abtransportiert',
    dotClass: 'bg-sky-400',
    valueClass: 'text-sky-300',
  },
];

function loadCounts(storageKey: string): ManvTriageCounts {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return EMPTY_COUNTS;
    const parsed = JSON.parse(raw) as Partial<ManvTriageCounts>;
    return {
      sk1: Math.max(0, Number(parsed.sk1) || 0),
      sk2: Math.max(0, Number(parsed.sk2) || 0),
      sk3: Math.max(0, Number(parsed.sk3) || 0),
      sk4: Math.max(0, Number(parsed.sk4) || 0),
      black: Math.max(0, Number(parsed.black) || 0),
      uninjured: Math.max(0, Number(parsed.uninjured) || 0),
      transported: Math.max(0, Number(parsed.transported) || 0),
    };
  } catch {
    return EMPTY_COUNTS;
  }
}

export const ManvTriageBar: React.FC<ManvTriageBarProps> = ({
  storageKey,
  activeIncidentNumber,
  onLogTriageSummary,
}) => {
  const [counts, setCounts] = useState<ManvTriageCounts>(() => loadCounts(storageKey));
  const [logging, setLogging] = useState(false);

  useEffect(() => {
    setCounts(loadCounts(storageKey));
  }, [storageKey]);

  const updateKey = (key: keyof ManvTriageCounts, delta: number) => {
    setCounts((prev) => {
      const next: ManvTriageCounts = {
        ...prev,
        [key]: Math.max(0, prev[key] + delta),
      };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const handleReset = () => {
    setCounts(EMPTY_COUNTS);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(EMPTY_COUNTS));
    } catch {
      // Ignore storage quota issues
    }
  };

  const totalInjured = counts.sk1 + counts.sk2 + counts.sk3 + counts.sk4 + counts.black;
  const totalAffected = totalInjured + counts.uninjured;
  const remainingOnSite = Math.max(0, totalInjured - counts.transported);

  const handleLog = async () => {
    setLogging(true);
    try {
      const line = `[MANV-Sichtung] Verletzte gesamt: ${totalInjured} (vor Ort: ${remainingOnSite}) · SK I Rot: ${counts.sk1} · SK II Gelb: ${counts.sk2} · SK III Grün: ${counts.sk3} · SK IV Blau: ${counts.sk4} · Schwarz: ${counts.black} · Unverletzte/Betroffene: ${counts.uninjured} · Abtransportiert: ${counts.transported}`;
      await onLogTriageSummary(line);
    } finally {
      setLogging(false);
    }
  };

  return (
    <section
      aria-label="MANV-Sichtungstafel"
      className="bg-[#0b1224] border border-slate-800 rounded-xl overflow-hidden"
    >
      <div className="px-4 py-2.5 border-b border-slate-800 bg-[#080e1d] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span className="font-bold text-white tracking-tight">
            MANV-Sichtungstafel (SK I–IV)
          </span>
          <span className="text-slate-400 font-mono-tabular">
            Verletzte: <strong className="text-white">{totalInjured}</strong>
          </span>
          <span className="text-slate-400 font-mono-tabular">
            Vor Ort: <strong className="text-amber-300">{remainingOnSite}</strong>
          </span>
          <span className="text-slate-400 font-mono-tabular">
            Betroffene gesamt: <strong className="text-slate-200">{totalAffected}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            disabled={totalAffected === 0 && counts.transported === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-[#0f1930] border border-slate-700 hover:border-slate-500 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Zurücksetzen
          </button>
          <button
            type="button"
            onClick={() => void handleLog()}
            disabled={logging}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            {logging
              ? 'Protokolliere...'
              : activeIncidentNumber
                ? `Sichtung in ${activeIncidentNumber}`
                : 'Sichtung in Einsatznotiz'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-800">
        {TRIAGE_COLUMNS.map((col) => (
          <div
            key={col.key}
            className="px-3 py-2.5 flex flex-col justify-between gap-2 bg-[#0b1224]"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-200 whitespace-nowrap">
                <span className={`w-2 h-2 rounded-full shrink-0 ${col.dotClass}`} />
                {col.code}
              </span>
              <span className="text-[10px] text-slate-400 truncate">{col.label}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label={`${col.code} verringern`}
                onClick={() => updateKey(col.key, -1)}
                disabled={counts[col.key] === 0}
                className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-700 bg-[#080e1d] text-slate-300 hover:text-white hover:border-slate-500 disabled:opacity-35 transition-colors shrink-0"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span
                className={`text-lg font-bold font-mono-tabular leading-none ${col.valueClass}`}
              >
                {counts[col.key]}
              </span>
              <button
                type="button"
                aria-label={`${col.code} erhöhen`}
                onClick={() => updateKey(col.key, 1)}
                className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-700 bg-[#080e1d] text-slate-200 hover:text-white hover:border-blue-500 transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
