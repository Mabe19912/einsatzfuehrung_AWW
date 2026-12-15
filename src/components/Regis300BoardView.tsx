import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bell,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  FolderArchive,
  Lightbulb,
  Printer,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BrigadeId,
  IncidentReport,
  ScbaDeploymentKind,
  ScbaDeploymentRecord,
  TenantConfig,
  UserProfile,
  WorkScope,
} from '../types';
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
  activeBrigadeId: BrigadeId;
  workMode: WorkScope;
  incidents: IncidentReport[];
  practiceMode?: boolean;
  onPracticeLogIncident?: (incidentId: string, appendedText: string) => void;
  onArchiveTrupp?: (
    record: Omit<ScbaDeploymentRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onOpenArchive?: () => void;
  onRefresh: () => Promise<void>;
  onOpenIncidentNote?: (incidentId: string) => void;
}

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
  const onColor = backlit ? '#132010' : '#172017';
  const offColor = backlit ? 'rgba(19, 32, 16, 0.10)' : 'rgba(23, 32, 23, 0.10)';
  const dims = size === 'lg' ? 'w-7 h-12 sm:w-8 sm:h-14' : 'w-5 h-9 sm:w-6 sm:h-11';

  return (
    <svg viewBox="0 0 40 72" className={`${dims} shrink-0 select-none`} aria-hidden="true">
      <polygon points="7,3 33,3 29,9 11,9" fill={segs[0] ? onColor : offColor} />
      <polygon points="34,5 37,9 35,33 30,30 31,10" fill={segs[1] ? onColor : offColor} />
      <polygon points="35,39 33,63 29,67 27,61 29,42" fill={segs[2] ? onColor : offColor} />
      <polygon points="7,69 31,69 27,63 11,63" fill={segs[3] ? onColor : offColor} />
      <polygon points="5,39 10,42 9,61 4,66 3,62" fill={segs[4] ? onColor : offColor} />
      <polygon points="6,6 11,10 10,30 5,33 4,9" fill={segs[5] ? onColor : offColor} />
      <polygon points="7,36 11,32 29,32 33,36 29,40 11,40" fill={segs[6] ? onColor : offColor} />
    </svg>
  );
};

// Two-firefighter SCBA pair silhouette icon printed beside the red [1] [2] [3] buttons
const ScbaPairIcon: React.FC = () => (
  <svg viewBox="0 0 36 32" className="w-7 h-7 text-slate-600/80 shrink-0 select-none" aria-hidden="true">
    <circle cx="11" cy="7" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    <path d="M6 12.5c0-1.4 1.5-2.3 5-2.3s5 .9 5 2.3V21h-2.5v8.5h-5V21H6v-8.5z" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <rect x="4" y="12.5" width="2.2" height="7" rx="1" fill="currentColor" opacity="0.65" />
    <circle cx="24" cy="7" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    <path d="M19 12.5c0-1.4 1.5-2.3 5-2.3s5 .9 5 2.3V21h-2.5v8.5h-5V21H19v-8.5z" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <rect x="29.8" y="12.5" width="2.2" height="7" rx="1" fill="currentColor" opacity="0.65" />
  </svg>
);

// Small 1/3 and 2/3 pie symbols for the left yellow index tabs
const PieFractionIcon: React.FC<{ fraction: '1/3' | '2/3' | 'stop' }> = ({ fraction }) => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" fill="#fef08a" stroke="#991b1b" strokeWidth="2" />
    {fraction === '1/3' && (
      <path d="M12,12 L12,2.5 A9.5,9.5 0 0,1 20.2,16.7 Z" fill="#991b1b" />
    )}
    {fraction === '2/3' && (
      <path d="M12,12 L12,2.5 A9.5,9.5 0 1,1 3.8,16.7 Z" fill="#991b1b" />
    )}
    {fraction === 'stop' && <circle cx="12" cy="12" r="5" fill="#991b1b" />}
  </svg>
);

function appendBoundedSummary(existing: string, block: string): string {
  const next = existing ? `${existing}\n${block}` : block;
  if (next.length <= 2950) return next;
  return `…\n${next.slice(next.length - 2940)}`;
}

export const Regis300BoardView: React.FC<Regis300BoardViewProps> = ({
  currentUser,
  activeTenant,
  activeBrigadeId,
  workMode,
  incidents,
  practiceMode = false,
  onPracticeLogIncident,
  onArchiveTrupp,
  onOpenArchive,
  onRefresh,
  onOpenIncidentNote,
}) => {
  const defaultSupervisor = getScopedOperatorIdentity(currentUser, activeTenant).displayName;

  const [board, setBoard] = useState<RegisBoardState>(() =>
    loadRegisBoard(activeTenant.id, practiceMode, defaultSupervisor)
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [savingProtocol, setSavingProtocol] = useState(false);
  const [archivingIdx, setArchivingIdx] = useState<number | null>(null);
  const [deploymentKind, setDeploymentKind] = useState<ScbaDeploymentKind>(() =>
    practiceMode ? 'uebung' : 'einsatz'
  );
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const lastAlarmBeepMsRef = useRef<number>(0);

  useEffect(() => {
    setBoard(loadRegisBoard(activeTenant.id, practiceMode, defaultSupervisor));
    setDeploymentKind(practiceMode ? 'uebung' : 'einsatz');
  }, [activeTenant.id, practiceMode, defaultSupervisor]);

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

  useEffect(() => {
    if (board.incidentId && incidents.some((i) => i.id === board.incidentId)) return;
    const active = incidents.find((i) => i.status === 'aktiv') || incidents[0];
    if (active && !board.incidentId) {
      commitBoard((prev) => ({ ...prev, incidentId: active.id }));
    }
  }, [incidents, board.incidentId, commitBoard]);

  // 1-second timer & FwDV 7 1/3, 2/3 & 0-min alarms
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
    const t = window.setTimeout(() => setFeedbackMsg(null), 5000);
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

  const selectedIncident = incidents.find((i) => i.id === board.incidentId) || null;

  const archiveChannelRecord = useCallback(
    async (ch: RegisChannelState, overrideEndTime?: string, elapsedOverrideSec?: number) => {
      if (!onArchiveTrupp) return;
      const elapsedSec =
        elapsedOverrideSec !== undefined ? elapsedOverrideSec : getChannelElapsedSec(ch, Date.now());
      const durationMinutes = Math.max(1, Math.round(elapsedSec / 60));
      const todayIso = new Date().toISOString().slice(0, 10);
      await onArchiveTrupp({
        tenantId: activeTenant.id,
        brigadeId: activeBrigadeId,
        scope: workMode,
        incidentId: selectedIncident?.id || '',
        incidentNumber: selectedIncident?.incidentNumber || '',
        incidentTitle: selectedIncident?.title || '',
        deploymentDate: todayIso,
        deploymentKind,
        squadName: ch.squadName || `Trupp ${ch.channelIndex + 1}`,
        radioCallSign: ch.radioCallSign || '',
        channelNumber: ch.channelIndex + 1,
        supervisorName: board.supervisorName || defaultSupervisor,
        deviceType: REGIS_TAG_PRESETS[ch.tagColor].label,
        deviceNumbers: ch.deviceNumbers || '',
        member1: ch.member1 || '',
        member2: ch.member2 || '',
        member3: ch.member3 || '',
        missionArea: ch.missionArea || '',
        startTime: ch.startTimeLabel || '',
        startPressureBar: ch.startPressureBar || '300',
        targetReachedTime: ch.targetReachedTime || '',
        targetReachedPressureBar: ch.targetReachedPressureBar || '',
        check1Time: ch.check1Time || '',
        check1PressureBar: ch.check1PressureBar || '',
        check2Time: ch.check2Time || '',
        check2PressureBar: ch.check2PressureBar || '',
        retreatTime: ch.retreatTime || '',
        retreatPressureBar: ch.retreatPressureBar || '',
        endTime: overrideEndTime || ch.endTimeLabel || formatClockHm(new Date()),
        endPressureBar: ch.endPressureBar || '',
        durationMinutes,
        notes: ch.notes || '',
      });
    },
    [
      onArchiveTrupp,
      activeTenant.id,
      activeBrigadeId,
      workMode,
      selectedIncident,
      deploymentKind,
      board.supervisorName,
      defaultSupervisor,
    ]
  );

  const handleRedChannelButton = (idx: 0 | 1 | 2) => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    const ch = board.channels[idx];
    const clockNow = formatClockHm(new Date());

    commitBoard((prev) => ({ ...prev, selectedChannel: idx }));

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
      setFeedbackMsg(
        `Trupp ${idx + 1} (${ch.squadName || `Kanal ${idx + 1}`}) gestartet (${ch.targetMinutes} Min.).`
      );
      return;
    }

    if (ch.status === 'paused') {
      updateChannel(idx, {
        status: 'running',
        startedAtMs: Date.now(),
      });
      return;
    }

    const elapsed = getChannelElapsedSec(ch, Date.now());
    updateChannel(idx, {
      status: 'paused',
      startedAtMs: null,
      accumulatedElapsedSec: elapsed,
    });
  };

  const handleFinishChannel = async (idx: 0 | 1 | 2) => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    const ch = board.channels[idx];
    const elapsed = getChannelElapsedSec(ch, Date.now());
    const clockNow = formatClockHm(new Date());
    const endLabel = ch.endTimeLabel || clockNow;
    updateChannel(idx, {
      status: 'finished',
      startedAtMs: null,
      accumulatedElapsedSec: elapsed,
      activeAlarm: 'none',
      endTimeLabel: endLabel,
    });

    if (onArchiveTrupp) {
      setArchivingIdx(idx);
      try {
        await archiveChannelRecord(ch, endLabel, elapsed);
        setFeedbackMsg(
          `Trupp ${idx + 1} beendet (${endLabel} Uhr) und automatisch in der Atemschutzablage (Fox.112) dokumentiert.`
        );
      } catch {
        setFeedbackMsg(`Trupp ${idx + 1} beendet (${endLabel} Uhr).`);
      } finally {
        setArchivingIdx(null);
      }
    } else {
      setFeedbackMsg(`Trupp ${idx + 1} beendet (${endLabel} Uhr).`);
    }
  };

  const handleManualArchiveChannel = async (idx: 0 | 1 | 2) => {
    if (!onArchiveTrupp) return;
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    const ch = board.channels[idx];
    setArchivingIdx(idx);
    try {
      await archiveChannelRecord(ch);
      setFeedbackMsg(
        `Trupp ${idx + 1} (${ch.squadName || `Kanal ${idx + 1}`}) in der Atemschutzablage (Fox.112) gespeichert.`
      );
    } finally {
      setArchivingIdx(null);
    }
  };

  const handleResetChannel = (idx: 0 | 1 | 2) => {
    unlockRegisAudio();
    playRegisKeyClick(board.muted);
    updateChannel(idx, createDefaultChannel(idx));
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
    updateChannel(idx, { targetMinutes: minutes, tagColor });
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
  const currentClock = formatClockHm(new Date(nowMs));
  const blinkOn = Math.floor(nowMs / 1000) % 2 === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        kicker={`Atemschutzüberwachung (FwDV 7) · ${activeTenant.name}`}
        title="Atemschutzüberwachungstafel (FwDV 7)"
        subtitle="Gelbe 3-Trupp-Überwachungstafel nach FwDV 7 mit automatischer 1/3- & 2/3-Warnung, Beschriftungsfolie und direkter Übergabe in die Atemschutzablage für Fox.112."
        guideTitle="Bedienung ASÜ-Tafel"
        guideSteps={[
          {
            title: 'Trupp, Träger & Gerätenummern eintragen',
            detail:
              'Tragen Sie Truppname, Geräteträger, Gerätenummern und Anfangsdruck direkt in die weiße Beschriftungsfolie ein.',
          },
          {
            title: 'Roten Taster [1] [2] [3] drücken',
            detail:
              'Ein Druck auf den roten Kanal-Taster startet den Countdown und setzt automatisch die Startzeit. Bei 1/3-, 2/3- oder 0-Min-Alarm blinkt die LED über dem LCD mit Piezo-Ton.',
          },
          {
            title: 'Automatische Fox.112-Dokumentation',
            detail:
              'Beim Beenden eines Trupps („Ende“) oder per „In Ablage sichern“ wird jeder Trupp automatisch in der Atemschutzablage (Fox.112) gespeichert.',
          },
        ]}
        actions={
          <>
            {onOpenArchive && (
              <button
                type="button"
                onClick={onOpenArchive}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0b1224] text-amber-300 border border-amber-500/40 hover:bg-amber-950/40 transition-colors whitespace-nowrap"
              >
                <FolderArchive className="w-3.5 h-3.5" />
                Atemschutzablage (Fox.112)
              </button>
            )}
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

      {/* Operational Coupling & Audio Control Strip */}
      <div className="bg-[#0b1224] border border-slate-800/90 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="asue-incident-select" className="text-xs font-medium text-slate-400">
              Einsatz:
            </label>
            <select
              id="asue-incident-select"
              value={board.incidentId}
              onChange={(e) => commitBoard((prev) => ({ ...prev, incidentId: e.target.value }))}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#060b16] text-slate-100 focus:outline-none focus:border-blue-500 max-w-[230px]"
            >
              <option value="">— Ohne Einsatznotiz —</option>
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.incidentNumber}: {inc.title.slice(0, 36)}
                </option>
              ))}
            </select>
            {selectedIncident && onOpenIncidentNote && (
              <button
                type="button"
                onClick={() => onOpenIncidentNote(selectedIncident.id)}
                className="text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
              >
                Notiz
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="asue-kind-select" className="text-xs font-medium text-slate-400">
              Art (Fox.112):
            </label>
            <select
              id="asue-kind-select"
              value={deploymentKind}
              onChange={(e) => setDeploymentKind(e.target.value as ScbaDeploymentKind)}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-700/90 rounded-lg bg-[#060b16] text-slate-100 focus:outline-none focus:border-blue-500"
            >
              <option value="einsatz">Einsatz</option>
              <option value="uebung">Übung / Dienst</option>
              <option value="belastungsuebung">Belastungsübung (Strecke)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="asue-supervisor" className="text-xs font-medium text-slate-400">
              ASÜ:
            </label>
            <input
              id="asue-supervisor"
              type="text"
              maxLength={80}
              value={board.supervisorName}
              onChange={(e) =>
                commitBoard((prev) => ({ ...prev, supervisorName: e.target.value }))
              }
              placeholder="Überwacher"
              className="px-2.5 py-1.5 text-xs border border-slate-700/90 rounded-lg bg-[#060b16] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 w-36"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Quick Time Presets for Selected Channel */}
          <div className="flex items-center gap-1 bg-[#060b16] border border-slate-800 rounded-lg px-2 py-1">
            <span className="text-[11px] text-slate-400 mr-1">
              K{board.selectedChannel + 1}:
            </span>
            {REGIS_CODING_PLUG_MINUTES.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => handleSetCodingPlug(board.selectedChannel, mins)}
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono-tabular font-bold transition-colors ${
                  board.channels[board.selectedChannel].targetMinutes === mins
                    ? 'bg-yellow-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {mins}&apos;
              </button>
            ))}
          </div>

          <span className="font-mono-tabular text-slate-300">
            Aktiv: <strong className="text-white">{activeSquadsCount}/3</strong>
            {activeAlarmsCount > 0 && (
              <span className="text-red-400 font-bold ml-1.5">· {activeAlarmsCount} Alarm</span>
            )}
          </span>

          <button
            type="button"
            onClick={() => {
              unlockRegisAudio();
              playRegisAlarmTone('check_1_3', false);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#060b16] text-slate-200 border border-slate-800 hover:border-slate-700 whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 text-amber-400" />
            Testton
          </button>

          <button
            type="button"
            onClick={() => {
              unlockRegisAudio();
              commitBoard((prev) => ({ ...prev, muted: !prev.muted }));
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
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
            {board.muted ? 'Stumm' : 'Ton an'}
          </button>

          <button
            type="button"
            onClick={() => setResetConfirmOpen((o) => !o)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#060b16] text-red-300 border border-slate-800 hover:border-red-500/50 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Leeren
          </button>
        </div>
      </div>

      {resetConfirmOpen && (
        <div className="bg-[#160b12] border border-red-500/50 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-red-200 font-medium">
            Alle 3 Kanäle stoppen und Beschriftungsfolie komplett leeren? (Archivierte Einträge in der Atemschutzablage bleiben erhalten.)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetEntireBoard}
              className="px-3 py-1.5 font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg whitespace-nowrap"
            >
              Ja, Tafel leeren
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
          AUTHENTISCHE GELBE ASÜ-TAFEL IM BEISPIELBILD-DESIGN (OHNE MARKENNAMEN)
         ===================================================================== */}
      <div className="mx-auto max-w-[1060px] pt-1">
        {/* TOP INTEGRATED CARRY HANDLE (Gelber Tragegriff) */}
        <div className="flex justify-center">
          <div className="w-56 sm:w-64 h-11 bg-gradient-to-b from-[#f7e233] to-[#ebd21a] rounded-t-3xl border-t-2 border-x-2 border-[#c8ae0e] flex items-center justify-center shadow-md">
            <div className="w-36 sm:w-40 h-5 rounded-full bg-[#060a14] border-2 border-[#b59d0c] shadow-inner" />
          </div>
        </div>

        {/* MAIN SIGNAL-YELLOW CHASSIS WITH 4 BLACK RUBBER CORNER BUMPERS */}
        <section
          aria-label="Gelbe Atemschutzüberwachungstafel nach FwDV 7"
          className="relative rounded-2xl bg-gradient-to-b from-[#f5df2b] via-[#ebd21a] to-[#dfc310] border-2 border-[#c7ac0c] shadow-[0_24px_60px_rgba(0,0,0,0.65)] px-3.5 sm:px-6 pt-4 pb-3"
        >
          {/* 4 HEAVY-DUTY MATTE-BLACK RUBBER CORNER BUMPERS */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 -left-1.5 w-11 h-11 border-t-[10px] border-l-[10px] border-[#15181e] rounded-tl-2xl shadow-md z-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 -right-1.5 w-11 h-11 border-t-[10px] border-r-[10px] border-[#15181e] rounded-tr-2xl shadow-md z-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1.5 -left-1.5 w-11 h-11 border-b-[10px] border-l-[10px] border-[#15181e] rounded-bl-2xl shadow-md z-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1.5 -right-1.5 w-11 h-11 border-b-[10px] border-r-[10px] border-[#15181e] rounded-br-2xl shadow-md z-20"
          />

          {/* 1. UPPER RECESSED SILVER-GREY ELECTRONIC FACEPLATE */}
          <div className="rounded-xl bg-gradient-to-b from-[#dde2e8] via-[#cfd6de] to-[#bcc5cf] border-2 border-[#949fab] shadow-[inset_0_2px_6px_rgba(255,255,255,0.65),0_2px_4px_rgba(0,0,0,0.2)] px-3 sm:px-5 py-3">
            {/* Top Faceplate Neutral Markings (No Trademarks) */}
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-xs sm:text-sm font-black tracking-tight text-[#1e3a8a] select-none">
                ASÜ · FwDV 7
              </span>
              <span className="text-[11px] font-mono-tabular font-semibold text-slate-600">
                Uhrzeit {currentClock}
              </span>
              <span className="text-xs sm:text-sm font-extrabold tracking-wide text-slate-800 select-none">
                ASÜ-TAFEL 3-KANAL
              </span>
            </div>

            {/* Faceplate Core Row: Left ▲/▼ Rocker | Center 3 LCD Channels | Right Clock & Light Buttons */}
            <div className="grid grid-cols-1 lg:grid-cols-[54px_1fr_54px] gap-3 items-center">
              {/* LEFT: Vertical Red/Burgundy ▲ / ▼ Rocker Button */}
              <div className="flex lg:flex-col items-center justify-center gap-1.5">
                <div className="inline-flex lg:flex-col items-center bg-[#6f1d28] p-1 rounded-full border-2 border-[#4a1018] shadow-md">
                  <button
                    type="button"
                    onClick={() => handleAdjustSelectedTime(5)}
                    title={`Kanal ${board.selectedChannel + 1}: +5 Minuten`}
                    aria-label="Einsatzzeit plus 5 Minuten"
                    className="w-8 h-8 rounded-full bg-gradient-to-b from-[#b91c1c] to-[#881337] hover:from-[#dc2626] hover:to-[#9f1239] text-white font-black text-xs flex items-center justify-center active:scale-95 transition-transform"
                  >
                    ▲
                  </button>
                  <span className="text-[9px] font-mono-tabular font-bold text-rose-100 px-1 py-0.5 select-none">
                    ±5&apos;
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAdjustSelectedTime(-5)}
                    title={`Kanal ${board.selectedChannel + 1}: -5 Minuten`}
                    aria-label="Einsatzzeit minus 5 Minuten"
                    className="w-8 h-8 rounded-full bg-gradient-to-b from-[#b91c1c] to-[#881337] hover:from-[#dc2626] hover:to-[#9f1239] text-white font-black text-xs flex items-center justify-center active:scale-95 transition-transform"
                  >
                    ▼
                  </button>
                </div>
                <span className="text-[10px] font-mono-tabular font-bold text-slate-700">
                  K{board.selectedChannel + 1}
                </span>
              </div>

              {/* CENTER: 3 SIDE-BY-SIDE SILVER CHANNEL SLOTS */}
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-500/35">
                {board.channels.map((ch, rawIdx) => {
                  const idx = rawIdx as 0 | 1 | 2;
                  const remainingSec = getChannelRemainingSec(ch, nowMs);
                  const remainingMin = Math.ceil(remainingSec / 60);
                  const remSecsPart = remainingSec % 60;
                  const showClock = idx === 2 && board.clockModeOnChannel3;
                  const isSelected = board.selectedChannel === idx;
                  const isAlarm = ch.activeAlarm !== 'none';
                  const ledLit = isAlarm && blinkOn;
                  const totalSec = ch.targetMinutes * 60;
                  const elapsedSec = getChannelElapsedSec(ch, nowMs);
                  const progressPct = Math.min(
                    100,
                    Math.round((elapsedSec / Math.max(1, totalSec)) * 100)
                  );

                  const displayChars = showClock
                    ? [currentClock[0], currentClock[1], ':', currentClock[3], currentClock[4]]
                    : String(Math.min(999, remainingMin)).padStart(2, '0').split('');

                  return (
                    <div
                      key={idx}
                      onClick={() =>
                        commitBoard((prev) =>
                          prev.selectedChannel === idx ? prev : { ...prev, selectedChannel: idx }
                        )
                      }
                      className={`px-3 py-2 flex flex-col items-center gap-2 cursor-pointer transition-colors rounded-lg ${
                        isAlarm
                          ? 'bg-red-500/15 ring-2 ring-red-500/70'
                          : isSelected
                            ? 'bg-white/35 ring-1 ring-slate-600/40'
                            : 'hover:bg-white/20'
                      }`}
                    >
                      {/* Small Round Red Alarm LED centered above LCD */}
                      <div className="flex items-center justify-center gap-2 w-full">
                        <span
                          aria-label={isAlarm ? 'Alarm aktiv' : 'Kein Alarm'}
                          className={`w-3 h-3 rounded-full border transition-all ${
                            ledLit
                              ? 'bg-[#ff1e1e] border-red-200 shadow-[0_0_12px_4px_rgba(255,30,30,0.9)]'
                              : isAlarm
                                ? 'bg-[#991b1b] border-red-400'
                                : ch.status === 'running'
                                  ? 'bg-[#451313] border-slate-600'
                                  : 'bg-[#1e242c] border-slate-500'
                          }`}
                        />
                        {isAlarm && (
                          <span className="text-[10px] font-black text-red-700 uppercase tracking-tight flex items-center gap-0.5">
                            <AlertTriangle className="w-3 h-3" />
                            {ch.activeAlarm === 'zero'
                              ? '0-MIN-ALARM'
                              : ch.activeAlarm === 'check_2_3'
                                ? '2/3 PRÜFEN'
                                : '1/3 PRÜFEN'}
                          </span>
                        )}
                      </div>

                      {/* Dark-Grey Rectangular Recessed LCD Window */}
                      <div className="w-full max-w-[210px] rounded bg-[#363d44] p-1.5 border-2 border-[#646e78] shadow-inner">
                        <div
                          className={`rounded-sm px-2.5 py-1.5 flex items-center justify-center gap-1 border transition-colors ${
                            board.backlightOn
                              ? 'bg-gradient-to-b from-[#cbe685] to-[#b1cf62] border-[#829f3c] shadow-[inset_0_2px_6px_rgba(0,0,0,0.22)]'
                              : 'bg-gradient-to-b from-[#899487] to-[#748073] border-[#525c51] shadow-[inset_0_2px_6px_rgba(0,0,0,0.28)]'
                          }`}
                        >
                          {showClock ? (
                            displayChars.map((c, cIdx) =>
                              c === ':' ? (
                                <span
                                  key={cIdx}
                                  className={`text-xl font-mono font-black leading-none ${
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
                              <div className="flex flex-col items-end justify-between h-11 pl-1 select-none">
                                <span className="text-[9px] font-mono-tabular font-black text-[#132010]/80">
                                  min
                                </span>
                                <span className="text-[11px] font-mono-tabular font-bold text-[#132010]/75">
                                  :{String(remSecsPart).padStart(2, '0')}
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                        {/* Subtle 1/3 · 2/3 Progress Bar */}
                        <div className="mt-1 h-1 bg-[#1e2329] rounded-full overflow-hidden relative">
                          <div
                            className={`h-full transition-all duration-500 ${
                              ch.activeAlarm === 'zero' || progressPct >= 100
                                ? 'bg-red-500'
                                : progressPct >= 66
                                  ? 'bg-orange-400'
                                  : progressPct >= 33
                                    ? 'bg-amber-300'
                                    : 'bg-emerald-400'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                          <span className="absolute top-0 bottom-0 left-1/3 w-px bg-white/40" />
                          <span className="absolute top-0 bottom-0 left-2/3 w-px bg-white/40" />
                        </div>
                      </div>

                      {/* Below LCD: 2-Firefighter Icon + Square Red Tactile [1] [2] [3] Button + Ende/Reset */}
                      <div className="flex items-center justify-center gap-2.5 w-full">
                        <ScbaPairIcon />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRedChannelButton(idx);
                          }}
                          title={
                            isAlarm
                              ? 'Alarm quittieren'
                              : ch.status === 'running'
                                ? 'Timer pausieren'
                                : 'Trupp starten'
                          }
                          className={`min-w-[44px] h-9 px-3 rounded border-2 font-mono-tabular font-black text-sm shadow-md active:translate-y-px transition-all flex items-center justify-center gap-1.5 ${
                            isAlarm
                              ? 'bg-red-600 hover:bg-red-500 border-red-100 text-white animate-pulse'
                              : ch.status === 'running'
                                ? 'bg-[#991b1b] hover:bg-[#b91c1c] border-[#f87171] text-white'
                                : 'bg-[#b91c1c] hover:bg-[#dc2626] border-[#7f1d1d] text-white'
                          }`}
                        >
                          <span>{idx + 1}</span>
                          <span className="text-[10px] font-bold uppercase tracking-tight">
                            {isAlarm
                              ? 'OK'
                              : ch.status === 'running'
                                ? 'Pause'
                                : ch.status === 'paused'
                                  ? 'Weiter'
                                  : 'Start'}
                          </span>
                        </button>

                        {ch.status !== 'idle' && ch.status !== 'finished' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleFinishChannel(idx);
                            }}
                            disabled={archivingIdx === idx}
                            title="Trupp beenden & automatisch in Atemschutzablage (Fox.112) sichern"
                            className="px-2 py-1.5 rounded bg-slate-800 hover:bg-emerald-700 text-emerald-300 hover:text-white text-[10px] font-bold border border-slate-600 whitespace-nowrap"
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
                          className="p-1.5 rounded bg-slate-200/80 hover:bg-slate-300 text-slate-700 border border-slate-400"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* RIGHT: 2 Vertical Square Silver Buttons (Uhr & Licht) */}
              <div className="flex lg:flex-col items-center justify-center gap-2">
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
                  title="Uhrzeit auf Anzeige 3 ein-/ausblenden"
                  aria-label="Uhrzeit-Taste"
                  className={`w-10 h-10 rounded-md border-2 flex flex-col items-center justify-center transition-all shadow-sm active:scale-95 ${
                    board.clockModeOnChannel3
                      ? 'bg-[#facc15] border-slate-800 text-slate-950'
                      : 'bg-[#e5e9ee] border-slate-500 text-slate-700 hover:bg-white'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span className="text-[8px] font-bold leading-none mt-0.5">UHR</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockRegisAudio();
                    playRegisKeyClick(board.muted);
                    commitBoard((prev) => ({ ...prev, backlightOn: !prev.backlightOn }));
                  }}
                  title="Display-Hintergrundbeleuchtung umschalten"
                  aria-label="Beleuchtung-Taste"
                  className={`w-10 h-10 rounded-md border-2 flex flex-col items-center justify-center transition-all shadow-sm active:scale-95 ${
                    board.backlightOn
                      ? 'bg-[#bef264] border-[#4d7c0f] text-[#1a2e05]'
                      : 'bg-[#e5e9ee] border-slate-500 text-slate-700 hover:bg-white'
                  }`}
                >
                  <Lightbulb className="w-4 h-4" />
                  <span className="text-[8px] font-bold leading-none mt-0.5">LICHT</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2. FULL-WIDTH MATTE-BLACK SPRING CLIPBOARD CLAMP WITH CENTER THUMB-NOTCH */}
          <div className="relative mt-3 h-7 rounded-t-md bg-gradient-to-b from-[#2b3038] via-[#171b22] to-[#0f1217] border border-black shadow-lg flex items-end justify-center z-10">
            <div className="w-24 h-2.5 rounded-t-full bg-[#383f4a] border-t border-x border-slate-600/60" />
          </div>

          {/* 3. WHITE LAMINATED FwDV 7 FOIL WITH LEFT/RIGHT YELLOW INDEX TABS & CLIPPED BLACK MARKER */}
          <div className="relative flex items-stretch gap-2">
            {/* Foil Sheet Container */}
            <div className="flex-1 bg-[#f8fafc] text-slate-900 border-2 border-[#a18c0b] border-t-0 rounded-b-lg shadow-inner overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#eef2f7] border-b-2 border-[#94a3b8]">
                    <th className="w-20 p-1.5 text-center font-bold text-[10px] text-slate-600 border-r border-[#94a3b8] uppercase">
                      FwDV 7
                    </th>
                    {board.channels.map((ch, rawIdx) => {
                      const idx = rawIdx as 0 | 1 | 2;
                      return (
                        <th
                          key={idx}
                          className="p-2 text-left border-r border-[#94a3b8] last:border-r-0 align-top"
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-[10px] font-black text-slate-500 uppercase">
                              Trupp {idx + 1} · {ch.targetMinutes} Min.
                            </span>
                            {onArchiveTrupp && (
                              <button
                                type="button"
                                disabled={archivingIdx === idx}
                                onClick={() => void handleManualArchiveChannel(idx)}
                                title="Diesen Trupp in der Atemschutzablage für Fox.112 dokumentieren"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 border border-amber-400 text-[10px] font-bold text-amber-950 transition-colors"
                              >
                                <Archive className="w-2.5 h-2.5" />
                                {archivingIdx === idx ? '...' : 'Ablage'}
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            <input
                              type="text"
                              maxLength={40}
                              value={ch.squadName}
                              onChange={(e) => updateChannel(idx, { squadName: e.target.value })}
                              placeholder={`Trupp ${idx + 1}`}
                              className="w-full px-1.5 py-1 text-xs font-bold bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                            />
                            <input
                              type="text"
                              maxLength={40}
                              value={ch.radioCallSign}
                              onChange={(e) =>
                                updateChannel(idx, { radioCallSign: e.target.value })
                              }
                              placeholder="Funkrufname / Fzg."
                              className="w-full px-1.5 py-1 text-xs bg-white border border-slate-300 rounded text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                            />
                          </div>
                        </th>
                      );
                    })}
                    <th className="w-7 bg-[#f2dc24]/70 border-l border-[#94a3b8]" aria-hidden="true" />
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#cbd5e1]">
                  {/* ROW: Geräteträger & Gerätenummern */}
                  <tr>
                    <td className="p-1.5 bg-[#f2dc24] border-r-2 border-[#b59d0c] text-center font-extrabold text-[10px] text-slate-900 leading-tight">
                      TRÄGER
                      <div className="text-[9px] font-semibold text-slate-700 mt-0.5">
                        &amp; PA-Nr.
                      </div>
                    </td>
                    {board.channels.map((ch, rawIdx) => {
                      const idx = rawIdx as 0 | 1 | 2;
                      return (
                        <td
                          key={idx}
                          className="p-1.5 border-r border-[#cbd5e1] space-y-1 align-top"
                        >
                          <div className="grid grid-cols-2 gap-1">
                            <input
                              type="text"
                              maxLength={60}
                              value={ch.member1}
                              onChange={(e) => updateChannel(idx, { member1: e.target.value })}
                              placeholder="Truppführer (Name)"
                              className="w-full px-1.5 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                            />
                            <input
                              type="text"
                              maxLength={60}
                              value={ch.member2}
                              onChange={(e) => updateChannel(idx, { member2: e.target.value })}
                              placeholder="Truppmann (Name)"
                              className="w-full px-1.5 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            <input
                              type="text"
                              maxLength={60}
                              value={ch.member3}
                              onChange={(e) => updateChannel(idx, { member3: e.target.value })}
                              placeholder="3. Mann (optional)"
                              className="w-full px-1.5 py-1 text-xs bg-white border border-slate-300 rounded text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                            />
                            <input
                              type="text"
                              maxLength={80}
                              value={ch.deviceNumbers || ''}
                              onChange={(e) =>
                                updateChannel(idx, { deviceNumbers: e.target.value })
                              }
                              placeholder="Geräte-Nr. (Fox.112)"
                              className="w-full px-1.5 py-1 text-xs font-mono-tabular bg-amber-50/60 border border-amber-300 rounded text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                            />
                          </div>
                          <input
                            type="text"
                            maxLength={100}
                            value={ch.missionArea}
                            onChange={(e) => updateChannel(idx, { missionArea: e.target.value })}
                            placeholder="Auftrag / Einsatzabschnitt (z.B. 1. OG Menschenrettung)"
                            className="w-full px-1.5 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                          />
                        </td>
                      );
                    })}
                    <td className="bg-[#f2dc24] border-l border-[#b59d0c] text-center text-[10px] text-slate-700">
                      ✎
                    </td>
                  </tr>

                  {/* ROW: START (Yellow Left Tab) */}
                  <tr>
                    <td className="p-1.5 bg-[#f2dc24] border-r-2 border-[#b59d0c] text-center font-black text-[10px] text-slate-950">
                      <div className="flex flex-col items-center gap-0.5">
                        <span>START</span>
                        <Clock className="w-3.5 h-3.5 text-slate-900" />
                      </div>
                    </td>
                    {board.channels.map((ch, rawIdx) => {
                      const idx = rawIdx as 0 | 1 | 2;
                      return (
                        <td key={idx} className="p-1.5 border-r border-[#cbd5e1]">
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.startTimeLabel}
                              onChange={(e) =>
                                updateChannel(idx, { startTimeLabel: e.target.value })
                              }
                              placeholder="Startzeit"
                              className="w-full px-1.5 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400"
                            />
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.startPressureBar}
                              onChange={(e) =>
                                updateChannel(idx, { startPressureBar: e.target.value })
                              }
                              placeholder="300 bar"
                              className="w-full px-1.5 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400"
                            />
                          </div>
                        </td>
                      );
                    })}
                    <td className="bg-[#f2dc24] border-l border-[#b59d0c] text-center text-[10px] text-slate-700">
                      ✎
                    </td>
                  </tr>

                  {/* ROW: 1/3 KONTROLLE + EINSATZZIEL (Yellow Left Tab with 1/3 Pie) */}
                  <tr>
                    <td className="p-1.5 bg-[#f2dc24] border-r-2 border-[#b59d0c] text-center font-black text-[10px] text-slate-950">
                      <div className="flex flex-col items-center gap-0.5">
                        <PieFractionIcon fraction="1/3" />
                        <span>1/3</span>
                      </div>
                    </td>
                    {board.channels.map((ch, rawIdx) => {
                      const idx = rawIdx as 0 | 1 | 2;
                      return (
                        <td key={idx} className="p-1.5 border-r border-[#cbd5e1] space-y-1">
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.check1Time}
                              onChange={(e) => updateChannel(idx, { check1Time: e.target.value })}
                              placeholder="1/3 Zeit"
                              className="w-full px-1.5 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400"
                            />
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.check1PressureBar}
                              onChange={(e) =>
                                updateChannel(idx, { check1PressureBar: e.target.value })
                              }
                              placeholder="1/3 bar"
                              className="w-full px-1.5 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.targetReachedTime}
                              onChange={(e) =>
                                updateChannel(idx, { targetReachedTime: e.target.value })
                              }
                              placeholder="Ziel err. Zeit"
                              className="w-full px-1.5 py-0.5 text-[11px] font-mono-tabular bg-slate-50 border border-slate-200 rounded text-slate-700 placeholder:text-slate-400"
                            />
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.targetReachedPressureBar}
                              onChange={(e) =>
                                updateChannel(idx, { targetReachedPressureBar: e.target.value })
                              }
                              placeholder="Ziel bar"
                              className="w-full px-1.5 py-0.5 text-[11px] font-mono-tabular bg-slate-50 border border-slate-200 rounded text-slate-700 placeholder:text-slate-400"
                            />
                          </div>
                        </td>
                      );
                    })}
                    <td className="bg-[#f2dc24] border-l border-[#b59d0c] text-center text-[10px] text-slate-700">
                      ✎
                    </td>
                  </tr>

                  {/* ROW: 2/3 KONTROLLE (Yellow Left Tab with 2/3 Pie) */}
                  <tr>
                    <td className="p-1.5 bg-[#f2dc24] border-r-2 border-[#b59d0c] text-center font-black text-[10px] text-slate-950">
                      <div className="flex flex-col items-center gap-0.5">
                        <PieFractionIcon fraction="2/3" />
                        <span>2/3</span>
                      </div>
                    </td>
                    {board.channels.map((ch, rawIdx) => {
                      const idx = rawIdx as 0 | 1 | 2;
                      return (
                        <td key={idx} className="p-1.5 border-r border-[#cbd5e1]">
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.check2Time}
                              onChange={(e) => updateChannel(idx, { check2Time: e.target.value })}
                              placeholder="2/3 Zeit"
                              className="w-full px-1.5 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400"
                            />
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.check2PressureBar}
                              onChange={(e) =>
                                updateChannel(idx, { check2PressureBar: e.target.value })
                              }
                              placeholder="2/3 bar"
                              className="w-full px-1.5 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400"
                            />
                          </div>
                        </td>
                      );
                    })}
                    <td className="bg-[#f2dc24] border-l border-[#b59d0c] text-center text-[10px] text-slate-700">
                      ✎
                    </td>
                  </tr>

                  {/* ROW: STOP / RÜCKZUG / ENDE (Yellow Left Tab with Stop Circle) */}
                  <tr>
                    <td className="p-1.5 bg-[#f2dc24] border-r-2 border-[#b59d0c] text-center font-black text-[10px] text-slate-950">
                      <div className="flex flex-col items-center gap-0.5">
                        <PieFractionIcon fraction="stop" />
                        <span>STOP</span>
                      </div>
                    </td>
                    {board.channels.map((ch, rawIdx) => {
                      const idx = rawIdx as 0 | 1 | 2;
                      return (
                        <td key={idx} className="p-1.5 border-r border-[#cbd5e1] space-y-1">
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.retreatTime}
                              onChange={(e) => updateChannel(idx, { retreatTime: e.target.value })}
                              placeholder="Rückzug Zeit"
                              className="w-full px-1.5 py-0.5 text-[11px] font-mono-tabular bg-slate-50 border border-slate-200 rounded text-slate-700 placeholder:text-slate-400"
                            />
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.retreatPressureBar}
                              onChange={(e) =>
                                updateChannel(idx, { retreatPressureBar: e.target.value })
                              }
                              placeholder="Rückzug bar"
                              className="w-full px-1.5 py-0.5 text-[11px] font-mono-tabular bg-slate-50 border border-slate-200 rounded text-slate-700 placeholder:text-slate-400"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.endTimeLabel}
                              onChange={(e) => updateChannel(idx, { endTimeLabel: e.target.value })}
                              placeholder="Endzeit"
                              className="w-full px-1.5 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400"
                            />
                            <input
                              type="text"
                              maxLength={12}
                              value={ch.endPressureBar}
                              onChange={(e) =>
                                updateChannel(idx, { endPressureBar: e.target.value })
                              }
                              placeholder="Enddruck bar"
                              className="w-full px-1.5 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400"
                            />
                          </div>
                        </td>
                      );
                    })}
                    <td className="bg-[#f2dc24] border-l border-[#b59d0c] text-center text-[10px] text-slate-700">
                      ✎
                    </td>
                  </tr>

                  {/* ROW: NOTIZEN (Yellow Left Tab with Notepad Icon) */}
                  <tr>
                    <td className="p-1.5 bg-[#f2dc24] border-r-2 border-[#b59d0c] text-center font-black text-[10px] text-slate-950">
                      NOTIZ
                    </td>
                    {board.channels.map((ch, rawIdx) => {
                      const idx = rawIdx as 0 | 1 | 2;
                      return (
                        <td key={idx} className="p-1.5 border-r border-[#cbd5e1]">
                          <textarea
                            rows={2}
                            maxLength={300}
                            value={ch.notes || ''}
                            onChange={(e) => updateChannel(idx, { notes: e.target.value })}
                            placeholder="Vorkommnisse, Luftverbrauch, Übergabe..."
                            className="w-full px-1.5 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none focus:border-blue-600"
                          />
                        </td>
                      );
                    })}
                    <td className="bg-[#f2dc24] border-l border-[#b59d0c] text-center text-[10px] text-slate-700">
                      ✎
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* RIGHT-SIDE CLIPPED BLACK WHITEBOARD MARKER PEN (wie auf dem Beispielbild) */}
            <div
              aria-hidden="true"
              className="hidden sm:flex flex-col items-center justify-center w-5 shrink-0 select-none"
            >
              <div className="w-3.5 h-44 rounded-full bg-gradient-to-r from-[#23272f] via-[#111318] to-[#2c313b] border border-black shadow-lg relative flex flex-col items-center justify-between py-2">
                <div className="w-4 h-7 rounded-t bg-[#0b0d11] -mt-3 border border-slate-700" />
                <div className="w-full h-2 bg-slate-200/80" />
                <span className="text-[7px] font-bold text-slate-400 [writing-mode:vertical-rl] tracking-widest">
                  MARKER
                </span>
                <div className="w-2 h-3 rounded-b-full bg-black" />
              </div>
            </div>
          </div>

          {/* 4. BOTTOM YELLOW EDGE WITH 6 CARABINER HOLES (2 per Trupp column) & PA CODING TAGS */}
          <div className="mt-3 pt-1 px-6 sm:px-14 grid grid-cols-3 gap-4 items-center">
            {board.channels.map((ch, rawIdx) => {
              const idx = rawIdx as 0 | 1 | 2;
              return (
                <div key={idx} className="flex flex-col items-center gap-1.5">
                  {/* 2 Authentic Circular Carabiner Holes per Trupp */}
                  <div className="flex items-center justify-center gap-6 sm:gap-10">
                    <span
                      aria-hidden="true"
                      className="w-4 h-4 rounded-full bg-[#060a14] border-2 border-[#a88e0a] shadow-inner"
                    />
                    <span
                      aria-hidden="true"
                      className="w-4 h-4 rounded-full bg-[#060a14] border-2 border-[#a88e0a] shadow-inner"
                    />
                  </div>
                  {/* Compact Clip-In PA Tag Color Selector */}
                  <div className="flex items-center gap-1">
                    {(['standard', 'red', 'yellow', 'blue'] as RegisTagColor[]).map((color) => {
                      const preset = REGIS_TAG_PRESETS[color];
                      const active = ch.tagColor === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => handleSelectTagColor(idx, color)}
                          title={`${preset.label} – ${preset.description}`}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-all ${
                            active
                              ? `${preset.tagBg} ${preset.tagText} border-slate-950 shadow-sm scale-105`
                              : 'bg-slate-900/20 text-slate-900 border-slate-900/30 hover:bg-slate-900/35'
                          }`}
                        >
                          {preset.defaultMinutes}&apos;
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
