// Persistent local state + live cross-window BroadcastChannel sync for ASÜ-Tafel (FwDV 7)
// Never writes timer ticks to Firestore (zero quota burn, instant 1s precision).

export type RegisTagColor = 'standard' | 'red' | 'yellow' | 'blue';

export type RegisAlarmState = 'none' | 'check_1_3' | 'check_2_3' | 'zero';

export interface RegisChannelState {
  channelIndex: 0 | 1 | 2;
  /** Target total deployment duration in minutes (default 30, presets: 25/30/45/60/120) */
  targetMinutes: number;
  /** Running / paused / idle / finished */
  status: 'idle' | 'running' | 'paused' | 'finished';
  /** Timestamp (ms) when current running segment started */
  startedAtMs: number | null;
  /** Elapsed seconds accumulated prior to current running segment */
  accumulatedElapsedSec: number;
  /** Active unacknowledged alarm */
  activeAlarm: RegisAlarmState;
  /** Whether 1/3 and 2/3 thresholds have already fired */
  triggeredOneThird: boolean;
  triggeredTwoThird: boolean;
  triggeredZero: boolean;
  /** Bottom carabiner tag color (PA equipment coding) */
  tagColor: RegisTagColor;
  /** Writable FwDV 7 protocol foil fields */
  squadName: string;
  radioCallSign: string;
  member1: string;
  member2: string;
  member3: string;
  missionArea: string;
  startTimeLabel: string;
  startPressureBar: string;
  targetReachedPressureBar: string;
  targetReachedTime: string;
  check1PressureBar: string;
  check1Time: string;
  check2PressureBar: string;
  check2Time: string;
  retreatTime: string;
  retreatPressureBar: string;
  endTimeLabel: string;
  endPressureBar: string;
  /** Gerätenummern (z.B. PA-01 / PA-02) für Fox.112-Dokumentation */
  deviceNumbers: string;
  /** Kurze Notiz / Vorkommnisse auf der Folie */
  notes: string;
}

export interface RegisBoardState {
  boardName: string;
  supervisorName: string;
  incidentId: string;
  backlightOn: boolean;
  clockModeOnChannel3: boolean;
  muted: boolean;
  selectedChannel: 0 | 1 | 2;
  channels: [RegisChannelState, RegisChannelState, RegisChannelState];
  updatedAtMs: number;
}

export const REGIS_TAG_PRESETS: Record<
  RegisTagColor,
  {
    label: string;
    shortLabel: string;
    defaultMinutes: number;
    description: string;
    tagBg: string;
    tagBorder: string;
    tagText: string;
    dotBg: string;
  }
> = {
  standard: {
    label: 'Standard PA (30 Min.)',
    shortLabel: '30 Min · PA',
    defaultMinutes: 30,
    description: '1-Flaschen-Pressluftatmer 300 bar (Standard nach FwDV 7)',
    tagBg: 'bg-slate-200',
    tagBorder: 'border-slate-400',
    tagText: 'text-slate-900',
    dotBg: 'bg-slate-300',
  },
  red: {
    label: 'Rot · Kurzzeit (25 Min.)',
    shortLabel: '25 Min · Kurz',
    defaultMinutes: 25,
    description: 'Kurzzeit-Pressluftatmer / 200 bar Normaldruck',
    tagBg: 'bg-red-600',
    tagBorder: 'border-red-400',
    tagText: 'text-white',
    dotBg: 'bg-red-500',
  },
  yellow: {
    label: 'Gelb · 2-Flaschen (60 Min.)',
    shortLabel: '60 Min · 2-Fl.',
    defaultMinutes: 60,
    description: 'Zweiflaschengerät (45–60 Min. Einsatzzeit)',
    tagBg: 'bg-amber-400',
    tagBorder: 'border-amber-200',
    tagText: 'text-slate-950',
    dotBg: 'bg-amber-400',
  },
  blue: {
    label: 'Blau · Langzeit / BG 4 (120 Min.)',
    shortLabel: '120 Min · BG4',
    defaultMinutes: 120,
    description: 'Kreislaufgerät / Langzeit-Atemschutz (PSS BG 4)',
    tagBg: 'bg-blue-600',
    tagBorder: 'border-blue-400',
    tagText: 'text-white',
    dotBg: 'bg-blue-500',
  },
};

export const REGIS_CODING_PLUG_MINUTES = [25, 30, 45, 60, 120] as const;

export function createDefaultChannel(channelIndex: 0 | 1 | 2): RegisChannelState {
  const defaultSquad =
    channelIndex === 0 ? 'Angriffstrupp' : channelIndex === 1 ? 'Wassertrupp' : 'Sicherheitstrupp';
  return {
    channelIndex,
    targetMinutes: 30,
    status: 'idle',
    startedAtMs: null,
    accumulatedElapsedSec: 0,
    activeAlarm: 'none',
    triggeredOneThird: false,
    triggeredTwoThird: false,
    triggeredZero: false,
    tagColor: 'standard',
    squadName: defaultSquad,
    radioCallSign: '',
    member1: '',
    member2: '',
    member3: '',
    missionArea: '',
    startTimeLabel: '',
    startPressureBar: '300',
    targetReachedPressureBar: '',
    targetReachedTime: '',
    check1PressureBar: '',
    check1Time: '',
    check2PressureBar: '',
    check2Time: '',
    retreatTime: '',
    retreatPressureBar: '',
    endTimeLabel: '',
    endPressureBar: '',
    deviceNumbers: '',
    notes: '',
  };
}

export function createDefaultRegisBoard(supervisorName = ''): RegisBoardState {
  return {
    boardName: 'ASÜ-Tafel 1 (FwDV 7)',
    supervisorName,
    incidentId: '',
    backlightOn: true,
    clockModeOnChannel3: false,
    muted: false,
    selectedChannel: 0,
    channels: [createDefaultChannel(0), createDefaultChannel(1), createDefaultChannel(2)],
    updatedAtMs: Date.now(),
  };
}

export function getRegisStorageKey(tenantId: string, practiceMode: boolean): string {
  return `einsatzfuehrung_regis300_${tenantId}_${practiceMode ? 'practice' : 'live'}`;
}

export function getChannelElapsedSec(ch: RegisChannelState, nowMs: number): number {
  if (ch.status === 'running' && ch.startedAtMs !== null) {
    return ch.accumulatedElapsedSec + Math.max(0, Math.floor((nowMs - ch.startedAtMs) / 1000));
  }
  return ch.accumulatedElapsedSec;
}

export function getChannelRemainingSec(ch: RegisChannelState, nowMs: number): number {
  const totalSec = ch.targetMinutes * 60;
  const elapsed = getChannelElapsedSec(ch, nowMs);
  return Math.max(0, totalSec - elapsed);
}

export function formatMmSs(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatClockHm(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function loadRegisBoard(
  tenantId: string,
  practiceMode: boolean,
  fallbackSupervisor = ''
): RegisBoardState {
  try {
    const raw = window.localStorage.getItem(getRegisStorageKey(tenantId, practiceMode));
    if (!raw) return createDefaultRegisBoard(fallbackSupervisor);
    const parsed = JSON.parse(raw) as Partial<RegisBoardState>;
    if (!parsed.channels || !Array.isArray(parsed.channels) || parsed.channels.length !== 3) {
      return createDefaultRegisBoard(fallbackSupervisor);
    }
    return {
      ...createDefaultRegisBoard(fallbackSupervisor),
      ...parsed,
      channels: [
        { ...createDefaultChannel(0), ...parsed.channels[0], channelIndex: 0 },
        { ...createDefaultChannel(1), ...parsed.channels[1], channelIndex: 1 },
        { ...createDefaultChannel(2), ...parsed.channels[2], channelIndex: 2 },
      ],
    };
  } catch {
    return createDefaultRegisBoard(fallbackSupervisor);
  }
}

const REGIS_BC_NAME = 'einsatzfuehrung_regis300_sync';

export function saveRegisBoard(
  tenantId: string,
  practiceMode: boolean,
  board: RegisBoardState
): void {
  const key = getRegisStorageKey(tenantId, practiceMode);
  try {
    window.localStorage.setItem(key, JSON.stringify(board));
  } catch {
    // Ignore storage quota errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(REGIS_BC_NAME);
      bc.postMessage({ key, board });
      bc.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function subscribeRegisBoardSync(
  tenantId: string,
  practiceMode: boolean,
  onUpdate: (board: RegisBoardState) => void
): () => void {
  const key = getRegisStorageKey(tenantId, practiceMode);
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === key && ev.newValue) {
      try {
        const parsed = JSON.parse(ev.newValue) as RegisBoardState;
        onUpdate(parsed);
      } catch {
        // Ignore parse error
      }
    }
  };
  window.addEventListener('storage', onStorage);

  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(REGIS_BC_NAME);
      bc.onmessage = (ev: MessageEvent<{ key?: string; board?: RegisBoardState }>) => {
        if (ev.data?.key === key && ev.data.board) {
          onUpdate(ev.data.board);
        }
      };
    }
  } catch {
    bc = null;
  }

  return () => {
    window.removeEventListener('storage', onStorage);
    bc?.close();
  };
}

/**
 * Formats an FwDV 7 compliant Atemschutzüberwachung protocol summary for logging into an IncidentReport.
 */
export function buildRegisProtocolSummary(board: RegisBoardState, nowMs: number): string {
  const lines: string[] = [
    `[ASÜ-Tafel · FwDV 7] Überwacher: ${board.supervisorName || 'nicht eingetragen'} (${formatClockHm()} Uhr)`,
  ];

  board.channels.forEach((ch, idx) => {
    const hasData =
      ch.status !== 'idle' ||
      ch.member1.trim() ||
      ch.member2.trim() ||
      ch.missionArea.trim() ||
      ch.radioCallSign.trim();
    if (!hasData) return;

    const remMin = Math.ceil(getChannelRemainingSec(ch, nowMs) / 60);
    const members = [ch.member1, ch.member2, ch.member3]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
    const statusLabel =
      ch.status === 'running'
        ? `im Einsatz (Rest ${remMin} Min.)`
        : ch.status === 'paused'
          ? `pausiert (Rest ${remMin} Min.)`
          : ch.status === 'finished'
            ? 'Einsatz beendet'
            : 'bereit';

    const parts = [
      `Trupp ${idx + 1}: ${ch.squadName || `Trupp ${idx + 1}`}${ch.radioCallSign ? ` [${ch.radioCallSign}]` : ''}`,
      members ? `Träger: ${members}` : '',
      ch.missionArea ? `Auftrag: ${ch.missionArea}` : '',
      `Status: ${statusLabel}`,
      ch.startTimeLabel ? `Start ${ch.startTimeLabel} (${ch.startPressureBar || '300'} bar)` : '',
      ch.check1Time || ch.check1PressureBar
        ? `1/3: ${ch.check1PressureBar || '?'} bar${ch.check1Time ? ` (${ch.check1Time})` : ''}`
        : '',
      ch.check2Time || ch.check2PressureBar
        ? `2/3: ${ch.check2PressureBar || '?'} bar${ch.check2Time ? ` (${ch.check2Time})` : ''}`
        : '',
      ch.retreatTime ? `Rückzug ${ch.retreatTime}` : '',
      ch.endTimeLabel
        ? `Ende ${ch.endTimeLabel}${ch.endPressureBar ? ` (${ch.endPressureBar} bar)` : ''}`
        : '',
    ].filter(Boolean);

    lines.push(`• ${parts.join(' · ')}`);
  });

  if (lines.length === 1) {
    lines.push('• Keine aktiven oder ausgefüllten Trupps erfasst.');
  }

  return lines.join('\n');
}
