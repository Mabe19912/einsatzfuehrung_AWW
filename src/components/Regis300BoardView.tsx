import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  Lightbulb,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { IncidentReport, TenantConfig, UserProfile } from '../types';
import { updateIncident } from '../lib/firestoreService';
import { getScopedOperatorIdentity } from '../lib/operatorIdentity';
import {
  REGIS_CODING_PLUG_MINUTES,
  REGIS_TAG_PRESETS,
  RegisBoardState,
  RegisChannelState,
  RegisTagColor,
  buildRegisProtocolSummary,
  createDefaultChannel,
  createDefaultRegisBoard,
  formatClockHm,
  getChannelElapsedSec,
  getChannelRemainingSec,
  loadRegisBoard,
  saveRegisBoard,
  subscribeRegisBoardSync,
} from '../lib/regisStore';
import {
  playRegisAlarmTone,
  playRegisKeyClick,
  unlockRegisAudio,
} from '../lib/regisAudio';
import { PageHeader } from './PageHeader';

interface Regis300BoardViewProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  incidents: IncidentReport[];
  practiceMode?: boolean;
  onPracticeLogIncident?: (incidentId: string, appendedText: string) => void;
  onRefresh: () => Promise<void>;
  onOpenIncidentNote?: (incidentId: string) => void;
}

// Crisp authentic 7-segment LCD digit (renders real LCD segments + faint ghost unlit segments)
const SEGMENT_MAP: Record<string, [boolean, boolean, boolean, boolean, boolean, boolean, boolean]> = {
  '0': [true, true, true, true, true, true, false],
  '1': [false, true, true, false, false, false, false],
  '2': [true, true, false, true, true, false, true],
  '3': [true, true, true, true, false, false, true],
  '4': [false, true, true, false, false, true, true],
  '5': [true, false, true, true, false, true, true],
  '6': [true, false, true, true, true, true, true],
  '7': [true, true, true, false, false, false, false],
  '8': [true, true, true, true, true, true, true],
  '9': [true, true, true, true, false, true, true],
  '-': [false, false, false, false, false, false, true],
  ' ': [false, false, false, false, false, false, false],
};

const LcdDigit: React.FC<{ char: string; backlit: boolean; size?: 'lg' | 'md' }> = ({
  char,
  backlit,
  size = 'lg',
}) => {
  const segs = SEGMENT_MAP[char] || SEGMENT_MAP[' '];
  const onColor = backlit ? '#132010' : '#182217';
  const offColor = backlit ? 'rgba(19, 32, 16, 0.09)' : 'rgba(24, 34, 23, 0.08)';
  const dims = size === 'lg' ? 'w-9 h-16 sm:w-11 sm:h-[74px]' : 'w-6 h-11 sm:w-7 sm:h-12';

  return (
    <svg
      viewBox="0 0 40 72"
      className={`${dims} shrink-0 select-none`}
      aria-hidden="true"
    >
      {/* A - top */}
      <polygon points="7,3 33,3 29,9 11,9" fill={segs[0] ? onColor : offColor} />
      {/* B - top right */}
      <polygon points="34,5 37,9 35,33 30,30 31,10" fill={segs[1] ? onColor : offColor} />
      {/* C - bottom right */}
      <polygon points="35,39 33,63 29,67 27,61 29,42" fill={segs[2] ? onColor : offColor} />
      {/* D - bottom */}
      <polygon points="7,69 31,69 27,63 11,63" fill={segs[3] ? onColor : offColor} />
      {/* E - bottom left */}
      <polygon points="5,39 10,42 9,61 4,66 3,62" fill={segs[4] ? onColor : offColor} />
      {/* F - top left */}
      <polygon points="6,6 11,10 10,30 5,33 4,9" fill={segs[5] ? onColor : offColor} />
      {/* G - middle */}
      <polygon points="7,36 11,32 29,32 33,36 29,40 11,40" fill={segs[6] ? onColor : offColor} />
    </svg>
  );
};

function appendBoundedSummary(existing: string, block: string): string {
  const next = existing ? `${existing}\n${block}` : block;
  if (next.length <= 2950) return next;
  return `…\n${next.slice(next.length - 2940)}`;
}

export const Regis300BoardView: React.FC<Regis300BoardViewProps> = ({
  currentUser,
  activeTenant,
  incidents,
  practiceMode = false,
  onPracticeLogIncident,
  onRefresh,
  onOpenIncidentNote,
}) => {
  const defaultSupervisor = getScopedOperatorIdentity(currentUser, activeTenant).displayName;

  const [board, setBoard] = useState<RegisBoardState>(() =>
    loadRegisBoard(activeTenant.id, practiceMode, defaultSupervisor)
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [savingProtocol, setSavingProtocol] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const lastAlarmBeepMsRef = useRef<number>(0);

  // Reload board when switching tenant or live/practice mode
  useEffect(() => {
    setBoard(loadRegisBoard(activeTenant.id, practiceMode, defaultSupervisor));
  }, [activeTenant.id, practiceMode, defaultSupervisor]);

  // Live cross-window sync (e.g. ELW-Monitor or second tab)
  useEffect(() => {
    return subscribeRegisBoardSync(activeTenant.id, practiceMode, (incoming) => {
      setBoard((prev) => (incoming.updatedAtMs > prev.updatedAtMs ? incoming : prev));
    });
  }, [activeTenant.id, practiceMode]);

  const commitBoard = useCallback(
    (updater: (prev: RegisBoardState) => RegisBoardState) => {
      setBoard((prev) => {
        const next: RegisBoardState = {
          ...updater(prev),
          updatedAtMs: Date.now(),
        };
        saveRegisBoard(activeTenant.id, practiceMode, next);
        return next;
      });
    },
    [activeTenant.id, practiceMode]
  );

  // Auto-select most recent active incident if none selected yet
  useEffect(() => {
    if (board.incidentId && incidents.some((i) => i.id === board.incidentId)) return;
    const active = incidents.find((i) => i.status === 'aktiv') || incidents[0];
    if (active && !board.incidentId) {
      commitBoard((prev) => ({ ...prev, incidentId: active.id }));
    }
  }, [incidents, board.incidentId, commitBoard]);

  // 1-second precision clock + automatic 1/3, 2/3 & 0-min threshold alarm triggers (FwDV 7)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const tick = Date.now();
      setNowMs(tick);

      setBoard((prev) => {
        let changed = false;
        let triggeredAlarmLevel: 'check_1_3' | 'check_2_3' | 'zero' | null = null;

        const nextChannels = prev.channels.map((ch) => {
          if (ch.status !== 'running') return ch;
          const totalSec = ch.targetMinutes * 60;
          const elapsed = getChannelElapsedSec(ch, tick);
          const oneThirdSec = Math.floor(totalSec / 3);
          const twoThirdSec = Math.floor((totalSec * 2) / 3);

          let updated = ch;
          if (!ch.triggeredZero && elapsed >= totalSec) {
            changed = true;
            triggeredAlarmLevel = 'zero';
            updated = {
              ...updated,
              triggeredOneThird: true,
              triggeredTwoThird: true,
              triggeredZero: true,
              activeAlarm: 'zero',
            };
          } else if (!ch.triggeredTwoThird && elapsed >= twoThirdSec) {
            changed = true;
            if (!triggeredAlarmLevel) triggeredAlarmLevel = 'check_2_3';
            updated = {
              ...updated,
              triggeredOneThird: true,
              triggeredTwoThird: true,
              activeAlarm: 'check_2_3',
            };
          } else if (!ch.triggeredOneThird && elapsed >= oneThirdSec) {
            changed = true;
            if (!triggeredAlarmLevel) triggeredAlarmLevel = 'check_1_3';
            updated = {
              ...updated,
              triggeredOneThird: true,
              activeAlarm: 'check_1_3',
            };
          }
          return updated;
        }) as [RegisChannelState, RegisChannelState, RegisChannelState];

        // Repeat acoustic warning every 3 seconds while any channel has an unacknowledged alarm
        const highestUnacked = nextChannels.some((c) => c.activeAlarm === 'zero')
          ? 'zero'
          : nextChannels.some((c) => c.activeAlarm === 'check_2_3')
            ? 'check_2_3'
            : nextChannels.some((c) => c.activeAlarm === 'check_1_3')
              ? 'check_1_3'
              : null;

        if (triggeredAlarmLevel) {
          lastAlarmBeepMsRef.current = tick;
          playRegisAlarmTone(triggeredAlarmLevel, prev.muted);
        } else if (highestUnacked && tick - lastAlarmBeepMsRef.current >= 3200) {
          lastAlarmBeepMsRef.current = tick;
          playRegisAlarmTone(highestUnacked, prev.muted);
        }

        if (!changed) return prev;
        const nextBoard: RegisBoardState = {
          ...prev,
          channels: nextChannels,
          updatedAtMs: tick,
        };
        saveRegisBoard(activeTenant.id, practiceMode, nextBoard);
        return nextBoard;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeTenant.id, practiceMode]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const t = window.setTimeout(() => setFeedbackMsg(null), 4500);
    return () => window.clearTimeout(t);
  }, [feedbackMsg]);

  const updateChannel = useCallback(
    (idx: 0 | 1 | 2, patch: Partial<RegisChannelState>) => {
      commitBoard((prev) => {
        const nextChannels = prev.channels.map((c, i) =>
          i === idx ? { ...c, ...patch } : c
        ) as [RegisChannelState, RegisChannelState, RegisChannelState];
        return { ...prev, channels: nextChannels };
      });
    },
    [commitBoard]
  );

  // Authentic red channel push-button behavior:
  // 1) If an alarm is active -> Acknowledge (Quittieren) + stamp check time!
  // 2) If idle or paused -> Start countdown + auto-stamp Startzeit!
  // 3) If running normally -> Pause countdown (user can resume or press Ende/Stop).
  const handleRedChannelButton = (idx: 0 | 1 | 2) => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    const ch = board.channels[idx];
    const clockNow = formatClockHm(new Date());

    if (ch.activeAlarm !== 'none') {
      const patch: Partial<RegisChannelState> = { activeAlarm: 'none' };
      if (ch.activeAlarm === 'check_1_3' && !ch.check1Time) {
        patch.check1Time = clockNow;
      } else if (ch.activeAlarm === 'check_2_3' && !ch.check2Time) {
        patch.check2Time = clockNow;
      }
      updateChannel(idx, patch);
      setFeedbackMsg(`Trupp ${idx + 1}: Alarm quittiert (${clockNow} Uhr).`);
      return;
    }

    if (ch.status === 'idle' || ch.status === 'finished') {
      updateChannel(idx, {
        status: 'running',
        startedAtMs: Date.now(),
        accumulatedElapsedSec: 0,
        activeAlarm: 'none',
        triggeredOneThird: false,
        triggeredTwoThird: false,
        triggeredZero: false,
        startTimeLabel: ch.startTimeLabel || clockNow,
        endTimeLabel: '',
      });
      setFeedbackMsg(`Trupp ${idx + 1} (${ch.squadName || `Kanal ${idx + 1}`}) gestartet (${ch.targetMinutes} Min.).`);
      return;
    }

    if (ch.status === 'paused') {
      updateChannel(idx, {
        status: 'running',
        startedAtMs: Date.now(),
      });
      return;
    }

    // Running -> Pause
    const elapsed = getChannelElapsedSec(ch, Date.now());
    updateChannel(idx, {
      status: 'paused',
      startedAtMs: null,
      accumulatedElapsedSec: elapsed,
    });
  };

  const handleFinishChannel = (idx: 0 | 1 | 2) => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    const ch = board.channels[idx];
    const elapsed = getChannelElapsedSec(ch, Date.now());
    const clockNow = formatClockHm(new Date());
    updateChannel(idx, {
      status: 'finished',
      startedAtMs: null,
      accumulatedElapsedSec: elapsed,
      activeAlarm: 'none',
      endTimeLabel: ch.endTimeLabel || clockNow,
    });
    setFeedbackMsg(`Trupp ${idx + 1} beendet (${clockNow} Uhr).`);
  };

  const handleResetChannel = (idx: 0 | 1 | 2) => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    const fresh = createDefaultChannel(idx);
    updateChannel(idx, fresh);
  };

  const handleAdjustSelectedTime = (deltaMin: number) => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    const idx = board.selectedChannel;
    const ch = board.channels[idx];
    const nextMin = Math.max(10, Math.min(180, ch.targetMinutes + deltaMin));
    updateChannel(idx, { targetMinutes: nextMin });
  };

  const handleSelectTagColor = (idx: 0 | 1 | 2, color: RegisTagColor) => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    const ch = board.channels[idx];
    const preset = REGIS_TAG_PRESETS[color];
    const patch: Partial<RegisChannelState> = { tagColor: color };
    if (ch.status === 'idle') {
      patch.targetMinutes = preset.defaultMinutes;
    }
    updateChannel(idx, patch);
  };

  const handleSetCodingPlug = (idx: 0 | 1 | 2, minutes: number) => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    const tagColor: RegisTagColor =
      minutes <= 25 ? 'red' : minutes >= 120 ? 'blue' : minutes >= 45 ? 'yellow' : 'standard';
    updateChannel(idx, {
      targetMinutes: minutes,
      tagColor,
    });
  };

  const handleLogToIncident = async () => {
    const targetInc = incidents.find((i) => i.id === board.incidentId);
    if (!targetInc) {
      setFeedbackMsg('Bitte zuerst oben eine Einsatznotiz zum Protokollieren auswählen.');
      return;
    }
    setSavingProtocol(true);
    try {
      const protocolBlock = buildRegisProtocolSummary(board, Date.now());
      if (practiceMode && onPracticeLogIncident) {
        onPracticeLogIncident(targetInc.id, protocolBlock);
      } else {
        const nextSummary = appendBoundedSummary(targetInc.summary || '', protocolBlock);
        await updateIncident(targetInc.id, { summary: nextSummary });
        await onRefresh();
      }
      setFeedbackMsg(
        `FwDV-7-Atemschutzprotokoll in Einsatznotiz ${targetInc.incidentNumber} gespeichert.`
      );
    } finally {
      setSavingProtocol(false);
    }
  };

  const handleResetEntireBoard = () => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    commitBoard((prev) => ({
      ...createDefaultRegisBoard(prev.supervisorName || defaultSupervisor),
      incidentId: prev.incidentId,
      backlightOn: prev.backlightOn,
      muted: prev.muted,
    }));
    setResetConfirmOpen(false);
    setFeedbackMsg('Alle 3 Kanäle und die Beschriftungsfolie wurden zurückgesetzt.');
  };

  const activeSquadsCount = useMemo(
    () => board.channels.filter((c) => c.status === 'running').length,
    [board.channels]
  );
  const activeAlarmsCount = useMemo(
    () => board.channels.filter((c) => c.activeAlarm !== 'none').length,
    [board.channels]
  );
  const selectedIncident = incidents.find((i) => i.id === board.incidentId) || null;
  const currentClock = formatClockHm(new Date(nowMs));
  const blinkOn = Math.floor(nowMs / 1000) % 2 === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        kicker={`Atemschutzüberwachung (FwDV 7) · ${activeTenant.name}`}
        title="Atemschutzüberwachungstafel (FwDV 7)"
        subtitle="Digitale 3-Trupp-Überwachungstafel nach FwDV 7 mit 1/3- & 2/3-Alarm, LCD-Beleuchtung, Beschriftungsfolie und Protokoll-Übernahme."
        guideTitle="Bedienung ASÜ-Tafel"
        guideSteps={[
          {
            title: 'Trupp & Anfangsdruck eintragen',
            detail:
              'Tragen Sie Truppnamen, Geräteträger und Anfangsdruck direkt in die weiße Beschriftungsfolie ein und wählen Sie unten ggf. die Namensschild-Farbe (25 / 30 / 60 / 120 Min.).',
          },
          {
            title: 'Roten Kanal-Taster drücken',
            detail:
              'Ein Klick auf den roten Taster unter dem LCD startet den Countdown und trägt automatisch die Startzeit ein. Bei 1/3-, 2/3- oder 0-Min-Alarm blinkt die rote LED mit Piezo-Ton.',
          },
          {
            title: 'Quittieren & in Einsatznotiz sichern',
            detail:
              'Drücken Sie bei Alarm den roten Taster zum Quittieren (Zeitstempel wird gesetzt). Über „In Einsatznotiz speichern“ landet das komplette FwDV-7-Protokoll im Einsatzbericht.',
          },
        ]}
        actions={
          <>
            <button
              type="button"
              disabled={savingProtocol || !selectedIncident}
              onClick={() => void handleLogToIncident()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors whitespace-nowrap"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              {savingProtocol ? 'Speichere...' : 'In Einsatznotiz speichern'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0b1224] text-slate-100 border border-slate-800 hover:border-slate-700 hover:bg-[#121d38] transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-slate-300" />
              Folie drucken
            </button>
          </>
        }
      />

      {/* Operational Coupling & Sound Controls Bar */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="regis-incident-select" className="text-xs font-medium text-slate-400">
              Einsatznotiz:
            </label>
            <select
              id="regis-incident-select"
              value={board.incidentId}
              onChange={(e) => commitBoard((prev) => ({ ...prev, incidentId: e.target.value }))}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#060b16] text-slate-100 focus:outline-none focus:border-blue-500 max-w-[280px]"
            >
              <option value="">— Keine Einsatznotiz gekoppelt —</option>
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.incidentNumber}: {inc.title.slice(0, 42)}
                </option>
              ))}
            </select>
            {selectedIncident && onOpenIncidentNote && (
              <button
                type="button"
                onClick={() => onOpenIncidentNote(selectedIncident.id)}
                className="text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
              >
                Notiz öffnen
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="regis-supervisor" className="text-xs font-medium text-slate-400">
              Überwacher (ASÜ):
            </label>
            <input
              id="regis-supervisor"
              type="text"
              maxLength={80}
              value={board.supervisorName}
              onChange={(e) =>
                commitBoard((prev) => ({ ...prev, supervisorName: e.target.value }))
              }
              placeholder="Name Überwacher"
              className="px-2.5 py-1.5 text-xs border border-slate-700/90 rounded-lg bg-[#060b16] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 w-44"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono-tabular text-slate-300 mr-1">
            Aktiv: <strong className="text-white">{activeSquadsCount}/3</strong>
            {activeAlarmsCount > 0 && (
              <span className="text-red-400 font-bold ml-2">
                · {activeAlarmsCount} Alarm{activeAlarmsCount > 1 ? 'e' : ''} offen
              </span>
            )}
          </span>

          <button
            type="button"
            onClick={() => {
              unlockRegisAudio();
              playRegisAlarmTone('check_1_3', false);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#060b16] text-slate-200 border border-slate-800 hover:border-slate-700 transition-colors whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 text-amber-400" />
            Piezo-Test
          </button>

          <button
            type="button"
            onClick={() => {
              unlockRegisAudio();
              commitBoard((prev) => ({ ...prev, muted: !prev.muted }));
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              board.muted
                ? 'bg-amber-950/50 text-amber-300 border-amber-500/50'
                : 'bg-[#060b16] text-slate-200 border-slate-800 hover:border-slate-700'
            }`}
          >
            {board.muted ? (
              <VolumeX className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
            {board.muted ? 'Ton aus' : 'Ton aktiv'}
          </button>

          <button
            type="button"
            onClick={() => setResetConfirmOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#060b16] text-red-300 border border-slate-800 hover:border-red-500/50 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Tafel leeren
          </button>
        </div>
      </div>

      {/* Inline Reset Confirmation */}
      {resetConfirmOpen && (
        <div className="bg-[#160b12] border border-red-500/50 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-red-200 font-medium">
            Alle 3 Timer stoppen und sämtliche Einträge auf der Beschriftungsfolie löschen?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetEntireBoard}
              className="px-3 py-1.5 font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg whitespace-nowrap"
            >
              Ja, Tafel komplett leeren
            </button>
            <button
              type="button"
              onClick={() => setResetConfirmOpen(false)}
              className="px-3 py-1.5 font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg whitespace-nowrap"
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {/* Feedback Toast */}
      {feedbackMsg && (
        <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-lg px-4 py-2.5 text-xs text-emerald-300 font-medium flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedbackMsg}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-emerald-200 hover:text-white text-xs"
          >
            Schließen
          </button>
        </div>
      )}

      {/* =====================================================================
          SIGNAL-YELLOW ATEMSCHUTZÜBERWACHUNGSTAFEL (FwDV 7)
         ===================================================================== */}
      <section
        aria-label="Atemschutzüberwachungstafel nach FwDV 7"
        className="mx-auto max-w-[1160px] rounded-2xl bg-gradient-to-b from-[#facc15] via-[#eab308] to-[#ca8a04] border-2 border-[#fef08a]/80 shadow-2xl overflow-hidden"
      >
        {/* 1. TOP SIGNAL-YELLOW HEADER STRIP & STAINLESS CLIP RAIL (KLEMMLEISTE) */}
        <div className="relative bg-gradient-to-r from-[#eab308] via-[#facc15] to-[#eab308] px-5 sm:px-7 py-3.5 border-b-2 border-[#854d0e] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="px-3 py-1.5 rounded bg-slate-950 text-[#facc15] font-extrabold text-sm sm:text-base tracking-wider leading-none shadow-sm select-none">
              ASÜ
            </div>
            <div className="h-6 w-px bg-slate-950/25 hidden sm:block" aria-hidden="true" />
            <div className="text-slate-950">
              <div className="text-sm sm:text-base font-extrabold tracking-wide leading-tight uppercase">
                Atemschutzüberwachung
              </div>
              <div className="text-[11px] font-semibold text-slate-900/80 leading-tight">
                3-Trupp-Überwachungstafel · FwDV 7
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-950">
            <span className="font-mono-tabular font-bold bg-slate-950 text-[#fde047] border border-slate-800 px-2.5 py-1 rounded shadow-xs">
              Uhrzeit {currentClock}
            </span>
            <span className="hidden md:inline text-[11px] font-semibold text-slate-900/85">
              1/3- · 2/3- · 0-Min-Überwachung
            </span>
          </div>
        </div>

        {/* Metallic Spring-Clip Bar (Edelstahl-Klemmleiste) */}
        <div className="h-2.5 bg-gradient-to-b from-[#cbd5e1] via-[#e2e8f0] to-[#64748b] border-b border-[#713f12] flex items-center justify-around px-12">
          <span className="w-16 h-1 rounded-full bg-slate-600/60" />
          <span className="w-24 h-1 rounded-full bg-slate-600/60" />
          <span className="w-16 h-1 rounded-full bg-slate-600/60" />
        </div>

        {/* 2. UPPER ELECTRONIC TIMER HOUSING (YELLOW CHASSIS + RECESSED DARK MODULES) */}
        <div className="p-4 sm:p-6 bg-[#eab308] border-b-2 border-[#a16207]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT: Membrane Control Keypad */}
            <div className="lg:col-span-3 rounded-xl bg-[#1f242c] border-2 border-[#713f12] p-3.5 flex flex-col justify-between gap-3 shadow-md">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300 border-b border-[#333c4a] pb-2">
                  <span>Steuerfeld</span>
                  <span className="font-mono-tabular text-[#fde047]">
                    Kanal {board.selectedChannel + 1}
                  </span>
                </div>

                {/* Lampen-Taste & Uhr-Taste */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      unlockRegisAudio();
                      playRegisKeyClick(board.muted);
                      commitBoard((prev) => ({ ...prev, backlightOn: !prev.backlightOn }));
                    }}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-lg border-2 text-[11px] font-semibold transition-all active:scale-95 ${
                      board.backlightOn
                        ? 'bg-[#2a3f22] border-[#84cc16] text-[#d9f99d] shadow-inner'
                        : 'bg-[#191e26] border-[#454f5e] text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <Lightbulb className="w-4 h-4" />
                    <span>Licht</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      unlockRegisAudio();
                      playRegisKeyClick(board.muted);
                      commitBoard((prev) => ({
                        ...prev,
                        clockModeOnChannel3: !prev.clockModeOnChannel3,
                      }));
                    }}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-lg border-2 text-[11px] font-semibold transition-all active:scale-95 ${
                      board.clockModeOnChannel3
                        ? 'bg-[#eab308] border-[#fef08a] text-slate-950 shadow-inner'
                        : 'bg-[#191e26] border-[#454f5e] text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>Uhr (K3)</span>
                  </button>
                </div>

                {/* + / - Einsatzzeit Adjustment for Selected Channel */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Zeit Kanal {board.selectedChannel + 1}</span>
                    <span className="font-mono-tabular font-bold text-[#fde047]">
                      {board.channels[board.selectedChannel].targetMinutes} Min.
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleAdjustSelectedTime(-5)}
                      aria-label="Einsatzzeit um 5 Minuten verringern"
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#191e26] border-2 border-[#454f5e] hover:border-[#facc15] text-white font-bold text-sm active:scale-95 transition-all"
                    >
                      <Minus className="w-4 h-4" />
                      <span className="font-mono-tabular text-xs">5&apos;</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustSelectedTime(5)}
                      aria-label="Einsatzzeit um 5 Minuten erhöhen"
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#191e26] border-2 border-[#454f5e] hover:border-[#facc15] text-white font-bold text-sm active:scale-95 transition-all"
                    >
                      <Plus className="w-4 h-4" />
                      <span className="font-mono-tabular text-xs">5&apos;</span>
                    </button>
                  </div>
                </div>

                {/* Quick Coding-Plug Presets (Kodierstecker: 25 / 30 / 45 / 60 / 120 Min.) */}
                <div className="space-y-1">
                  <div className="text-[11px] text-slate-400">Zeit-Vorgabe (Min.)</div>
                  <div className="grid grid-cols-5 gap-1">
                    {REGIS_CODING_PLUG_MINUTES.map((mins) => {
                      const active =
                        board.channels[board.selectedChannel].targetMinutes === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => handleSetCodingPlug(board.selectedChannel, mins)}
                          className={`py-1 rounded text-[11px] font-mono-tabular font-bold border transition-colors ${
                            active
                              ? 'bg-[#facc15] border-[#fef08a] text-slate-950'
                              : 'bg-[#171c23] border-[#3a4352] text-slate-300 hover:text-white'
                          }`}
                        >
                          {mins}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Authentic Piezo Speaker Grille */}
              <div className="pt-2 border-t border-[#333c4a] flex items-center justify-between gap-2">
                <div className="flex flex-col gap-1 flex-1" aria-hidden="true">
                  <div className="h-1 rounded-full bg-[#101318] border-b border-white/10" />
                  <div className="h-1 rounded-full bg-[#101318] border-b border-white/10" />
                  <div className="h-1 rounded-full bg-[#101318] border-b border-white/10" />
                </div>
                <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                  {board.muted ? 'TON AUS' : 'PIEZO 90 dB'}
                </span>
              </div>
            </div>

            {/* RIGHT: 3 SIDE-BY-SIDE LCD TIMER MODULES (TRUPP 1, 2, 3) */}
            <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {board.channels.map((ch, rawIdx) => {
                const idx = rawIdx as 0 | 1 | 2;
                const remainingSec = getChannelRemainingSec(ch, nowMs);
                const remainingMin = Math.ceil(remainingSec / 60);
                const remSecsPart = remainingSec % 60;
                const showClock = idx === 2 && board.clockModeOnChannel3;
                const isSelectedChannel = board.selectedChannel === idx;
                const isAlarm = ch.activeAlarm !== 'none';
                const ledLit = isAlarm && blinkOn;
                const totalSec = ch.targetMinutes * 60;
                const elapsedSec = getChannelElapsedSec(ch, nowMs);
                const progressPct = Math.min(100, Math.round((elapsedSec / Math.max(1, totalSec)) * 100));

                const displayChars = showClock
                  ? [currentClock[0], currentClock[1], ':', currentClock[3], currentClock[4]]
                  : String(Math.min(999, remainingMin)).padStart(2, '0').split('');

                const alarmLabel =
                  ch.activeAlarm === 'zero'
                    ? '0-MIN-ALARM! SOFORT QUITT.'
                    : ch.activeAlarm === 'check_2_3'
                      ? '2/3-KONTROLLE FÄLLIG'
                      : ch.activeAlarm === 'check_1_3'
                        ? '1/3-KONTROLLE FÄLLIG'
                        : ch.status === 'running'
                          ? 'Im Einsatz (Countdown)'
                          : ch.status === 'paused'
                            ? 'Pausiert'
                            : ch.status === 'finished'
                              ? 'Einsatz beendet'
                              : `Bereit (${ch.targetMinutes} Min.)`;

                return (
                  <div
                    key={idx}
                    onClick={() =>
                      commitBoard((prev) =>
                        prev.selectedChannel === idx ? prev : { ...prev, selectedChannel: idx }
                      )
                    }
                    className={`rounded-xl bg-[#1f242c] border-2 p-3.5 flex flex-col justify-between gap-3 transition-colors cursor-pointer shadow-md ${
                      isAlarm
                        ? 'border-red-500 shadow-[0_0_24px_rgba(239,68,68,0.4)]'
                        : isSelectedChannel
                          ? 'border-[#fef08a] ring-2 ring-slate-950/40'
                          : 'border-[#713f12] hover:border-[#fef08a]/70'
                    }`}
                  >
                    {/* Channel Header: Red Alarm LED + Channel Number + Tag Preset */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {/* Authentic Red LED Lens */}
                        <span
                          aria-label={isAlarm ? 'Alarm aktiv' : 'Kein Alarm'}
                          className={`w-4 h-4 rounded-full border-2 transition-all ${
                            ledLit
                              ? 'bg-[#ff2b2b] border-[#fca5a5] shadow-[0_0_14px_4px_rgba(255,43,43,0.85)]'
                              : isAlarm
                                ? 'bg-[#7f1d1d] border-red-400'
                                : ch.status === 'running'
                                  ? 'bg-[#451313] border-[#6b2121]'
                                  : 'bg-[#2a1215] border-[#4b2327]'
                          }`}
                        />
                        <span className="text-xs font-bold text-white tracking-wide">
                          TRUPP {idx + 1}
                        </span>
                      </div>

                      <span className="text-[11px] font-mono-tabular text-slate-300">
                        {REGIS_TAG_PRESETS[ch.tagColor].shortLabel}
                      </span>
                    </div>

                    {/* Recessed Authentic Segmented LCD Window */}
                    <div className="rounded-lg bg-[#0d1115] p-2 border-2 border-[#394250] shadow-inner">
                      <div
                        className={`rounded px-3 py-2.5 flex items-center justify-between gap-2 border transition-colors ${
                          board.backlightOn
                            ? 'bg-gradient-to-b from-[#cde884] to-[#b5d664] border-[#8eb13e] shadow-[inset_0_2px_10px_rgba(0,0,0,0.22)]'
                            : 'bg-gradient-to-b from-[#9aa791] to-[#88967f] border-[#6b7863] shadow-[inset_0_2px_8px_rgba(0,0,0,0.28)]'
                        }`}
                      >
                        {/* Left LCD Activity Bars (authentic blinking vertical segments) */}
                        <div className="flex flex-col items-center justify-between h-14 w-3 py-0.5 shrink-0">
                          <span
                            className={`w-2 h-3 rounded-[1px] ${
                              ch.status === 'running' && blinkOn
                                ? 'bg-[#152212]'
                                : 'bg-[#152212]/15'
                            }`}
                          />
                          <span
                            className={`w-2 h-3 rounded-[1px] ${
                              ch.status === 'running'
                                ? 'bg-[#152212]'
                                : ch.status === 'paused'
                                  ? 'bg-[#152212]/50'
                                  : 'bg-[#152212]/15'
                            }`}
                          />
                          <span
                            className={`w-2 h-3 rounded-[1px] ${
                              ch.activeAlarm !== 'none' && blinkOn
                                ? 'bg-[#152212]'
                                : ch.status === 'running'
                                  ? 'bg-[#152212]'
                                  : 'bg-[#152212]/15'
                            }`}
                          />
                        </div>

                        {/* Giant 7-Segment Countdown Digits (or Clock on Channel 3) */}
                        <div className="flex items-center justify-center gap-1 flex-1">
                          {showClock ? (
                            displayChars.map((c, cIdx) =>
                              c === ':' ? (
                                <span
                                  key={cIdx}
                                  className={`text-2xl font-mono font-black leading-none px-0.5 ${
                                    blinkOn ? 'text-[#132010]' : 'text-[#132010]/20'
                                  }`}
                                >
                                  :
                                </span>
                              ) : (
                                <LcdDigit
                                  key={cIdx}
                                  char={c}
                                  backlit={board.backlightOn}
                                  size="md"
                                />
                              )
                            )
                          ) : (
                            <>
                              {displayChars.map((c, cIdx) => (
                                <LcdDigit
                                  key={cIdx}
                                  char={c}
                                  backlit={board.backlightOn}
                                  size={displayChars.length > 2 ? 'md' : 'lg'}
                                />
                              ))}
                              <div className="flex flex-col items-end justify-between h-14 pl-1 select-none">
                                <span className="text-[10px] font-mono-tabular font-extrabold text-[#162413]/80 uppercase">
                                  min
                                </span>
                                <span className="text-xs font-mono-tabular font-bold text-[#162413]/75">
                                  :{String(remSecsPart).padStart(2, '0')}
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Subtle 1/3 · 2/3 Progress Rail below LCD */}
                      <div className="mt-1.5 h-1.5 bg-[#1a2029] rounded-full overflow-hidden relative">
                        <div
                          className={`h-full transition-all duration-500 ${
                            ch.activeAlarm === 'zero' || progressPct >= 100
                              ? 'bg-red-500'
                              : progressPct >= 66
                                ? 'bg-orange-500'
                                : progressPct >= 33
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-500'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                        <span
                          className="absolute top-0 bottom-0 left-1/3 w-px bg-white/40"
                          title="1/3-Marke"
                        />
                        <span
                          className="absolute top-0 bottom-0 left-2/3 w-px bg-white/40"
                          title="2/3-Marke"
                        />
                      </div>
                    </div>

                    {/* Explicit Status Readout (Never Color-Only) */}
                    <div
                      className={`text-[11px] font-semibold flex items-center justify-between gap-1.5 px-1 ${
                        isAlarm
                          ? 'text-red-300'
                          : ch.status === 'running'
                            ? 'text-emerald-300'
                            : ch.status === 'paused'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                      }`}
                    >
                      <span className="truncate flex items-center gap-1">
                        {isAlarm && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                        {alarmLabel}
                      </span>
                      <span className="font-mono-tabular shrink-0">{progressPct}%</span>
                    </div>

                    {/* Authentic Large Red Tactile Push-Button + Micro Ende/Reset Controls */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRedChannelButton(idx);
                        }}
                        className={`flex-1 py-2.5 px-3 rounded-lg font-bold text-xs tracking-wide border-2 shadow-md active:translate-y-px transition-all whitespace-nowrap ${
                          isAlarm
                            ? 'bg-red-600 hover:bg-red-500 border-red-200 text-white animate-pulse'
                            : ch.status === 'running'
                              ? 'bg-[#b91c1c] hover:bg-[#dc2626] border-[#f87171]/60 text-white'
                              : 'bg-[#dc2626] hover:bg-[#ef4444] border-[#fca5a5]/70 text-white'
                        }`}
                      >
                        {isAlarm
                          ? 'ALARM QUITTIEREN'
                          : ch.status === 'running'
                            ? 'PAUSE'
                            : ch.status === 'paused'
                              ? 'WEITER'
                              : 'START'}
                      </button>

                      {ch.status !== 'idle' && ch.status !== 'finished' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleFinishChannel(idx);
                          }}
                          title="Einsatz dieses Trupps beenden und Endzeit eintragen"
                          className="px-2.5 py-2.5 rounded-lg bg-[#161b22] border border-[#454f5e] hover:border-emerald-400 text-emerald-300 text-xs font-semibold whitespace-nowrap"
                        >
                          Ende
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResetChannel(idx);
                        }}
                        title={`Kanal ${idx + 1} zurücksetzen`}
                        aria-label={`Kanal ${idx + 1} zurücksetzen`}
                        className="p-2.5 rounded-lg bg-[#161b22] border border-[#454f5e] hover:border-slate-300 text-slate-300 hover:text-white"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. MIDDLE WRITABLE PROTOCOL FOIL (LAMINIERTE BESCHRIFTUNGSFOLIE NACH FwDV 7) */}
        <div className="p-4 sm:p-6 bg-[#eab308]">
          <div className="rounded-lg bg-[#f8fafc] text-slate-900 border-2 border-[#854d0e] shadow-md overflow-x-auto">
            {/* Foil Top Header */}
            <div className="px-4 py-2 bg-[#fef08a] border-b border-[#ca8a04] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-950">
                Beschriftungsfolie · Atemschutzüberwachung nach FwDV 7
              </span>
              <span className="text-[11px] text-slate-800 font-mono-tabular font-medium">
                {activeTenant.name} · Überwacher: {board.supervisorName || '—'}
              </span>
            </div>

            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead>
                <tr className="bg-[#e8edf3] border-b border-slate-400 text-slate-800">
                  <th className="py-2 px-3 text-left font-bold border-r border-slate-300 w-[195px]">
                    Protokollfeld (FwDV 7)
                  </th>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    return (
                      <th
                        key={idx}
                        className={`py-2 px-3 text-left font-bold border-r last:border-r-0 border-slate-300 ${
                          ch.activeAlarm !== 'none' ? 'bg-red-100 text-red-900' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>Trupp {idx + 1}</span>
                          <span className="font-mono-tabular font-normal text-[11px] text-slate-600">
                            Soll {ch.targetMinutes} Min.
                          </span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {/* Row 1: Trupp-Bezeichnung & Funk */}
                <tr>
                  <td className="py-2 px-3 font-semibold bg-[#edf1f5] border-r border-slate-300 text-slate-700">
                    Trupp / Funkrufname
                  </td>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    return (
                      <td key={idx} className="p-1.5 border-r last:border-r-0 border-slate-300">
                        <div className="grid grid-cols-5 gap-1.5">
                          <input
                            type="text"
                            maxLength={40}
                            value={ch.squadName}
                            onChange={(e) => updateChannel(idx, { squadName: e.target.value })}
                            placeholder="z. B. Angriffstrupp"
                            className="col-span-3 px-2 py-1 text-xs font-semibold bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <input
                            type="text"
                            maxLength={25}
                            value={ch.radioCallSign}
                            onChange={(e) => updateChannel(idx, { radioCallSign: e.target.value })}
                            placeholder="Funk (42/1)"
                            className="col-span-2 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Row 2: Geräteträger 1–3 */}
                <tr>
                  <td className="py-2 px-3 font-semibold bg-[#edf1f5] border-r border-slate-300 text-slate-700">
                    Geräteträger (Name 1 / 2 / 3)
                  </td>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    return (
                      <td key={idx} className="p-1.5 border-r last:border-r-0 border-slate-300">
                        <div className="space-y-1">
                          <input
                            type="text"
                            maxLength={45}
                            value={ch.member1}
                            onChange={(e) => updateChannel(idx, { member1: e.target.value })}
                            placeholder="1. Truppführer (Name)"
                            className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <div className="grid grid-cols-2 gap-1">
                            <input
                              type="text"
                              maxLength={45}
                              value={ch.member2}
                              onChange={(e) => updateChannel(idx, { member2: e.target.value })}
                              placeholder="2. Truppmann"
                              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                            />
                            <input
                              type="text"
                              maxLength={45}
                              value={ch.member3}
                              onChange={(e) => updateChannel(idx, { member3: e.target.value })}
                              placeholder="3. Träger (opt.)"
                              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                            />
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Row 3: Einsatzort / Auftrag */}
                <tr>
                  <td className="py-2 px-3 font-semibold bg-[#edf1f5] border-r border-slate-300 text-slate-700">
                    Einsatzort / Auftrag
                  </td>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    return (
                      <td key={idx} className="p-1.5 border-r last:border-r-0 border-slate-300">
                        <input
                          type="text"
                          maxLength={80}
                          value={ch.missionArea}
                          onChange={(e) => updateChannel(idx, { missionArea: e.target.value })}
                          placeholder="z. B. 1. OG links · Menschenrettung"
                          className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                        />
                      </td>
                    );
                  })}
                </tr>

                {/* Row 4: Einsatzbeginn & Anfangsdruck */}
                <tr>
                  <td className="py-2 px-3 font-semibold bg-[#edf1f5] border-r border-slate-300 text-slate-700">
                    Startzeit / Anfangsdruck (bar)
                  </td>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    return (
                      <td key={idx} className="p-1.5 border-r last:border-r-0 border-slate-300">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={8}
                            value={ch.startTimeLabel}
                            onChange={(e) => updateChannel(idx, { startTimeLabel: e.target.value })}
                            placeholder="HH:MM"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <input
                            type="text"
                            maxLength={6}
                            value={ch.startPressureBar}
                            onChange={(e) =>
                              updateChannel(idx, { startPressureBar: e.target.value })
                            }
                            placeholder="300"
                            className="w-16 px-2 py-1 text-xs font-mono-tabular font-bold bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <span className="text-[11px] text-slate-500">bar</span>
                          <div className="ml-auto flex items-center gap-0.5">
                            {(['300', '280', '200'] as const).map((bar) => (
                              <button
                                key={bar}
                                type="button"
                                onClick={() => updateChannel(idx, { startPressureBar: bar })}
                                className="px-1.5 py-0.5 text-[10px] font-mono-tabular bg-slate-200 hover:bg-slate-300 text-slate-800 rounded"
                              >
                                {bar}
                              </button>
                            ))}
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Row 5: Ziel erreicht */}
                <tr>
                  <td className="py-2 px-3 font-semibold bg-[#edf1f5] border-r border-slate-300 text-slate-700">
                    Ziel erreicht (Zeit / bar)
                  </td>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    return (
                      <td key={idx} className="p-1.5 border-r last:border-r-0 border-slate-300">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={8}
                            value={ch.targetReachedTime}
                            onChange={(e) =>
                              updateChannel(idx, { targetReachedTime: e.target.value })
                            }
                            placeholder="HH:MM"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <input
                            type="text"
                            maxLength={6}
                            value={ch.targetReachedPressureBar}
                            onChange={(e) =>
                              updateChannel(idx, { targetReachedPressureBar: e.target.value })
                            }
                            placeholder="bar"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateChannel(idx, { targetReachedTime: formatClockHm() })
                            }
                            className="ml-auto px-2 py-1 text-[10px] font-semibold bg-slate-200 hover:bg-slate-300 text-slate-800 rounded whitespace-nowrap"
                          >
                            Jetzt
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Row 6: 1/3 Kontrolle */}
                <tr>
                  <td className="py-2 px-3 font-semibold bg-amber-50 border-r border-slate-300 text-amber-950">
                    1/3 Druckkontrolle
                  </td>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    const highlight = ch.activeAlarm === 'check_1_3';
                    return (
                      <td
                        key={idx}
                        className={`p-1.5 border-r last:border-r-0 border-slate-300 ${
                          highlight ? 'bg-amber-200/80' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={8}
                            value={ch.check1Time}
                            onChange={(e) => updateChannel(idx, { check1Time: e.target.value })}
                            placeholder="HH:MM"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <input
                            type="text"
                            maxLength={6}
                            value={ch.check1PressureBar}
                            onChange={(e) =>
                              updateChannel(idx, { check1PressureBar: e.target.value })
                            }
                            placeholder="z. B. 210"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular font-semibold bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateChannel(idx, {
                                check1Time: formatClockHm(),
                                activeAlarm:
                                  ch.activeAlarm === 'check_1_3' ? 'none' : ch.activeAlarm,
                              })
                            }
                            className={`ml-auto px-2 py-1 text-[10px] font-semibold rounded whitespace-nowrap ${
                              highlight
                                ? 'bg-amber-600 text-white hover:bg-amber-700'
                                : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                            }`}
                          >
                            {highlight ? 'Quitt. + Zeit' : 'Zeit'}
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Row 7: 2/3 Kontrolle */}
                <tr>
                  <td className="py-2 px-3 font-semibold bg-orange-50 border-r border-slate-300 text-orange-950">
                    2/3 Druckkontrolle
                  </td>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    const highlight = ch.activeAlarm === 'check_2_3';
                    return (
                      <td
                        key={idx}
                        className={`p-1.5 border-r last:border-r-0 border-slate-300 ${
                          highlight ? 'bg-orange-200/80' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={8}
                            value={ch.check2Time}
                            onChange={(e) => updateChannel(idx, { check2Time: e.target.value })}
                            placeholder="HH:MM"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <input
                            type="text"
                            maxLength={6}
                            value={ch.check2PressureBar}
                            onChange={(e) =>
                              updateChannel(idx, { check2PressureBar: e.target.value })
                            }
                            placeholder="z. B. 130"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular font-semibold bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateChannel(idx, {
                                check2Time: formatClockHm(),
                                activeAlarm:
                                  ch.activeAlarm === 'check_2_3' ? 'none' : ch.activeAlarm,
                              })
                            }
                            className={`ml-auto px-2 py-1 text-[10px] font-semibold rounded whitespace-nowrap ${
                              highlight
                                ? 'bg-orange-600 text-white hover:bg-orange-700'
                                : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                            }`}
                          >
                            {highlight ? 'Quitt. + Zeit' : 'Zeit'}
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Row 8: Rückzug angetreten */}
                <tr>
                  <td className="py-2 px-3 font-semibold bg-[#edf1f5] border-r border-slate-300 text-slate-700">
                    Rückzug (Zeit / bar)
                  </td>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    return (
                      <td key={idx} className="p-1.5 border-r last:border-r-0 border-slate-300">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={8}
                            value={ch.retreatTime}
                            onChange={(e) => updateChannel(idx, { retreatTime: e.target.value })}
                            placeholder="HH:MM"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <input
                            type="text"
                            maxLength={6}
                            value={ch.retreatPressureBar}
                            onChange={(e) =>
                              updateChannel(idx, { retreatPressureBar: e.target.value })
                            }
                            placeholder="z. B. 100"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <button
                            type="button"
                            onClick={() => updateChannel(idx, { retreatTime: formatClockHm() })}
                            className="ml-auto px-2 py-1 text-[10px] font-semibold bg-slate-200 hover:bg-slate-300 text-slate-800 rounded whitespace-nowrap"
                          >
                            Rückzug
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Row 9: Einsatzende / Restdruck */}
                <tr>
                  <td className="py-2 px-3 font-semibold bg-emerald-50 border-r border-slate-300 text-emerald-950">
                    Einsatzende / Restdruck
                  </td>
                  {board.channels.map((ch, rawIdx) => {
                    const idx = rawIdx as 0 | 1 | 2;
                    return (
                      <td key={idx} className="p-1.5 border-r last:border-r-0 border-slate-300">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={8}
                            value={ch.endTimeLabel}
                            onChange={(e) => updateChannel(idx, { endTimeLabel: e.target.value })}
                            placeholder="HH:MM"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <input
                            type="text"
                            maxLength={6}
                            value={ch.endPressureBar}
                            onChange={(e) => updateChannel(idx, { endPressureBar: e.target.value })}
                            placeholder="Rest bar"
                            className="w-20 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#0067b1]"
                          />
                          <button
                            type="button"
                            onClick={() => handleFinishChannel(idx)}
                            className="ml-auto px-2 py-1 text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded whitespace-nowrap"
                          >
                            Beenden
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. BOTTOM CARABINER NAMEPLATE RAIL (NAMENSSCHILDER / TALLIES) */}
        <div className="px-4 sm:px-6 pb-5 pt-3 bg-[#ca8a04] border-t-2 border-[#854d0e]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold text-slate-950">
              Karabiner-Namensschilder (Farbcodierung nach Gerätetyp)
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-950">
              {(Object.keys(REGIS_TAG_PRESETS) as RegisTagColor[]).map((color) => (
                <span key={color} className="inline-flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full border border-slate-950/30 ${REGIS_TAG_PRESETS[color].dotBg}`} />
                  <span>{REGIS_TAG_PRESETS[color].shortLabel}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {board.channels.map((ch, rawIdx) => {
              const idx = rawIdx as 0 | 1 | 2;
              const tagStyle = REGIS_TAG_PRESETS[ch.tagColor];
              const names = [ch.member1, ch.member2, ch.member3]
                .map((s) => s.trim())
                .filter(Boolean);
              return (
                <div
                  key={idx}
                  className="rounded-xl bg-[#1f242c] border-2 border-[#713f12] p-3 space-y-2.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Hakenleiste Trupp {idx + 1}
                    </span>
                    <div className="flex items-center gap-1.5" role="group" aria-label={`Farbcodierung Trupp ${idx + 1}`}>
                      {(Object.keys(REGIS_TAG_PRESETS) as RegisTagColor[]).map((color) => {
                        const active = ch.tagColor === color;
                        return (
                          <button
                            key={color}
                            type="button"
                            onClick={() => handleSelectTagColor(idx, color)}
                            title={REGIS_TAG_PRESETS[color].label}
                            aria-label={REGIS_TAG_PRESETS[color].label}
                            className={`w-4 h-4 rounded-full transition-transform ${
                              REGIS_TAG_PRESETS[color].dotBg
                            } ${
                              active
                                ? 'ring-2 ring-white ring-offset-2 ring-offset-[#202630] scale-110'
                                : 'opacity-65 hover:opacity-100'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Clipped Physical Tallies */}
                  <div className="flex flex-wrap gap-2">
                    {(names.length > 0 ? names : ['Träger 1 (frei)', 'Träger 2 (frei)']).map(
                      (person, pIdx) => (
                        <div
                          key={pIdx}
                          className={`flex-1 min-w-[110px] rounded-md border px-2.5 py-1.5 shadow-sm flex items-center gap-2 ${tagStyle.tagBg} ${tagStyle.tagBorder} ${tagStyle.tagText}`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-[#161a21] border border-black/30 shrink-0"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold truncate leading-tight">
                              {person}
                            </div>
                            <div className="text-[10px] opacity-80 font-mono-tabular leading-tight">
                              {ch.startPressureBar || '300'} bar · {ch.targetMinutes}&apos;
                            </div>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FwDV 7 Safety Reference Note */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-sky-400 shrink-0" />
          <span>
            <strong className="text-slate-200">Hinweis nach FwDV 7:</strong> Rückzug spätestens
            beim doppelten des für den Hinweg benötigten Luftverbrauchs (Richtwert 1/3 Hinweg,
            1/3 Einsatz, 1/3 Rückzug). Sicherheitstrupp stets ab erstem vorgehenden Trupp stellen.
          </span>
        </div>
      </div>
    </div>
  );
};
