import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellOff,
  Check,
  ExternalLink,
  FileText,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  RegisBoardState,
  RegisChannelState,
  buildRegisProtocolSummary,
  createDefaultChannel,
  formatClockHm,
  formatMmSs,
  getChannelElapsedSec,
  getChannelRemainingSec,
  loadRegisBoard,
  saveRegisBoard,
  subscribeRegisBoardSync,
} from '../lib/regisStore';
import { playRegisAlarmTone, playRegisKeyClick } from '../lib/regisAudio';

interface InlineRegisAsueBarProps {
  tenantId: string;
  supervisorName: string;
  practiceMode: boolean;
  onLogToIncident: (protocolText: string) => Promise<void>;
  onOpenFullRegis?: () => void;
  onClose: () => void;
}

export const InlineRegisAsueBar: React.FC<InlineRegisAsueBarProps> = ({
  tenantId,
  supervisorName,
  practiceMode,
  onLogToIncident,
  onOpenFullRegis,
  onClose,
}) => {
  const [board, setBoard] = useState<RegisBoardState>(() =>
    loadRegisBoard(tenantId, practiceMode, supervisorName)
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [logging, setLogging] = useState(false);
  const [loggedFeedback, setLoggedFeedback] = useState(false);

  useEffect(() => {
    setBoard(loadRegisBoard(tenantId, practiceMode, supervisorName));
    return subscribeRegisBoardSync(tenantId, practiceMode, setBoard);
  }, [tenantId, practiceMode, supervisorName]);

  const persist = useCallback(
    (updater: (prev: RegisBoardState) => RegisBoardState) => {
      setBoard((prev) => {
        const next: RegisBoardState = { ...updater(prev), updatedAtMs: Date.now() };
        saveRegisBoard(tenantId, practiceMode, next);
        return next;
      });
    },
    [tenantId, practiceMode]
  );

  // 1-second timer tick + automatic 1/3, 2/3, and 0-min threshold alarms
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setBoard((prev) => {
        let changed = false;
        let alarmToPlay: 'check_1_3' | 'check_2_3' | 'zero' | null = null;
        const nextChannels = prev.channels.map((ch) => {
          if (ch.status !== 'running') return ch;
          const totalSec = ch.targetMinutes * 60;
          const elapsed = getChannelElapsedSec(ch, now);
          const remaining = Math.max(0, totalSec - elapsed);
          let nextCh = ch;

          if (!ch.triggeredZero && remaining <= 0) {
            nextCh = {
              ...nextCh,
              triggeredZero: true,
              triggeredTwoThird: true,
              triggeredOneThird: true,
              activeAlarm: 'zero',
            };
            alarmToPlay = 'zero';
            changed = true;
          } else if (!ch.triggeredTwoThird && elapsed >= Math.floor((totalSec * 2) / 3)) {
            nextCh = {
              ...nextCh,
              triggeredTwoThird: true,
              triggeredOneThird: true,
              activeAlarm: 'check_2_3',
            };
            if (!alarmToPlay) alarmToPlay = 'check_2_3';
            changed = true;
          } else if (!ch.triggeredOneThird && elapsed >= Math.floor(totalSec / 3)) {
            nextCh = {
              ...nextCh,
              triggeredOneThird: true,
              activeAlarm: 'check_1_3',
            };
            if (!alarmToPlay) alarmToPlay = 'check_1_3';
            changed = true;
          }
          return nextCh;
        }) as [RegisChannelState, RegisChannelState, RegisChannelState];

        if (!changed) return prev;
        if (alarmToPlay) {
          playRegisAlarmTone(alarmToPlay, prev.muted);
        }
        const nextBoard: RegisBoardState = {
          ...prev,
          channels: nextChannels,
          updatedAtMs: now,
        };
        saveRegisBoard(tenantId, practiceMode, nextBoard);
        return nextBoard;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [tenantId, practiceMode]);

  const updateChannel = (
    idx: 0 | 1 | 2,
    updater: (ch: RegisChannelState) => RegisChannelState
  ) => {
    persist((prev) => {
      const nextChannels = prev.channels.map((c, i) =>
        i === idx ? updater(c) : c
      ) as [RegisChannelState, RegisChannelState, RegisChannelState];
      return { ...prev, channels: nextChannels };
    });
  };

  const handleToggleStartOrAck = (idx: 0 | 1 | 2) => {
    const ch = board.channels[idx];
    playRegisKeyClick(board.muted);
    if (ch.activeAlarm !== 'none') {
      const nowHm = formatClockHm();
      updateChannel(idx, (c) => ({
        ...c,
        activeAlarm: 'none',
        ...(c.activeAlarm === 'check_1_3' && !c.check1Time ? { check1Time: nowHm } : {}),
        ...(c.activeAlarm === 'check_2_3' && !c.check2Time ? { check2Time: nowHm } : {}),
        ...(c.activeAlarm === 'zero' && !c.retreatTime ? { retreatTime: nowHm } : {}),
      }));
      return;
    }

    const now = Date.now();
    if (ch.status === 'running') {
      const elapsed = getChannelElapsedSec(ch, now);
      updateChannel(idx, (c) => ({
        ...c,
        status: 'paused',
        accumulatedElapsedSec: elapsed,
        startedAtMs: null,
      }));
    } else {
      updateChannel(idx, (c) => ({
        ...c,
        status: 'running',
        startedAtMs: now,
        startTimeLabel: c.startTimeLabel || formatClockHm(),
      }));
    }
  };

  const handleResetChannel = (idx: 0 | 1 | 2) => {
    playRegisKeyClick(board.muted);
    updateChannel(idx, () => createDefaultChannel(idx));
  };

  const handleLog = async () => {
    setLogging(true);
    try {
      const summary = buildRegisProtocolSummary(board, nowMs);
      await onLogToIncident(summary);
      setLoggedFeedback(true);
      window.setTimeout(() => setLoggedFeedback(false), 2600);
    } finally {
      setLogging(false);
    }
  };

  return (
    <section
      aria-label="Atemschutzüberwachung direkt an der Lagekarte (FwDV 7)"
      className="bg-[#eab308] border-2 border-[#fef08a]/80 rounded-xl overflow-hidden shadow-lg"
    >
      {/* Signal-Yellow Top Strip */}
      <div className="px-4 py-2 bg-gradient-to-r from-[#eab308] via-[#facc15] to-[#eab308] border-b border-[#854d0e] text-slate-950 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2 py-0.5 rounded bg-slate-950 text-[#facc15] font-extrabold tracking-wider text-xs">
            ASÜ
          </span>
          <span className="text-xs font-extrabold tracking-wide uppercase text-slate-950">
            Atemschutzüberwachung · FwDV 7
          </span>
          <span className="hidden sm:inline text-[11px] font-medium text-slate-900/80">
            Live gekoppelt mit Volltafel &amp; ELW-Monitor
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => persist((prev) => ({ ...prev, muted: !prev.muted }))}
            title={board.muted ? 'Piezo-Warnton einschalten' : 'Piezo-Warnton stumm schalten'}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-slate-950/15 hover:bg-slate-950/25 rounded text-slate-950"
          >
            {board.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            {board.muted ? 'Stumm' : 'Ton an'}
          </button>

          <button
            type="button"
            disabled={logging}
            onClick={() => void handleLog()}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-slate-950 text-[#fde047] hover:bg-slate-800 rounded whitespace-nowrap disabled:opacity-60"
          >
            {loggedFeedback ? <Check className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
            {loggedFeedback ? 'In Notiz protokolliert' : 'In Einsatznotiz eintragen'}
          </button>

          {onOpenFullRegis && (
            <button
              type="button"
              onClick={onOpenFullRegis}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-950/15 hover:bg-slate-950/25 rounded text-slate-950 whitespace-nowrap"
            >
              <ExternalLink className="w-3 h-3" />
              Volltafel
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="ASÜ-Schnellleiste schließen"
            className="p-1 hover:bg-slate-950/20 rounded text-slate-950"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3 Compact ASÜ Squad Channels on Signal-Yellow Housing */}
      <div className="p-3 grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#eab308]">
        {board.channels.map((ch) => {
          const remSec = getChannelRemainingSec(ch, nowMs);
          const isAlarm = ch.activeAlarm !== 'none';
          const alarmText =
            ch.activeAlarm === 'zero'
              ? '0-MIN-ALARM · RÜCKZUG!'
              : ch.activeAlarm === 'check_2_3'
                ? '2/3 DRUCKABFRAGE!'
                : ch.activeAlarm === 'check_1_3'
                  ? '1/3 DRUCKABFRAGE!'
                  : null;

          return (
            <div
              key={ch.channelIndex}
              className={`rounded-lg border p-2.5 space-y-2 transition-colors ${
                isAlarm
                  ? 'bg-red-950/55 border-red-500 shadow-[0_0_16px_rgba(239,68,68,0.28)]'
                  : ch.status === 'running'
                    ? 'bg-[#1c2432] border-emerald-500/50'
                    : 'bg-[#1a212e] border-slate-700/80'
              }`}
            >
              {/* Top Row: Squad Name + Alarm LED + Reset */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      isAlarm
                        ? 'bg-red-500 animate-ping'
                        : ch.status === 'running'
                          ? 'bg-emerald-400'
                          : 'bg-slate-600'
                    }`}
                  />
                  <input
                    type="text"
                    value={ch.squadName}
                    onChange={(e) =>
                      updateChannel(ch.channelIndex, (c) => ({ ...c, squadName: e.target.value }))
                    }
                    aria-label={`Trupp ${ch.channelIndex + 1} Bezeichnung`}
                    className="w-full min-w-0 bg-transparent text-xs font-bold text-white border-b border-transparent focus:border-sky-400 focus:outline-none truncate"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleResetChannel(ch.channelIndex)}
                  title="Kanal zurücksetzen"
                  className="p-1 text-slate-400 hover:text-white shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>

              {/* LCD Display + Start/Pause/Ack Button */}
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex-1 rounded px-2.5 py-1.5 border font-mono-tabular flex items-baseline justify-between ${
                    board.backlightOn
                      ? 'bg-[#b9d964] border-[#89a73b] text-[#142008]'
                      : 'bg-[#949d88] border-[#6b7361] text-[#171d12]'
                  }`}
                >
                  <span className="text-lg font-extrabold tracking-tight leading-none">
                    {formatMmSs(remSec)}
                  </span>
                  <span className="text-[10px] font-bold opacity-80">
                    /{ch.targetMinutes}&apos;
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleStartOrAck(ch.channelIndex)}
                  className={`inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-bold rounded text-white whitespace-nowrap shrink-0 transition-colors ${
                    isAlarm
                      ? 'bg-red-600 hover:bg-red-500 animate-pulse'
                      : ch.status === 'running'
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-[#c42525] hover:bg-[#dc2626]'
                  }`}
                >
                  {isAlarm ? (
                    <>
                      <BellOff className="w-3.5 h-3.5" />
                      Quittieren
                    </>
                  ) : ch.status === 'running' ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Start
                    </>
                  )}
                </button>
              </div>

              {alarmText && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-red-200 bg-red-900/60 border border-red-500/60 rounded px-2 py-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span>{alarmText}</span>
                </div>
              )}

              {/* Direct 1/3 & 2/3 Pressure Inputs + Auftrag */}
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <label className="space-y-0.5">
                  <span className="text-[10px] text-slate-400 block">Start (bar)</span>
                  <input
                    type="text"
                    value={ch.startPressureBar}
                    onChange={(e) =>
                      updateChannel(ch.channelIndex, (c) => ({
                        ...c,
                        startPressureBar: e.target.value,
                      }))
                    }
                    placeholder="300"
                    className="w-full px-1.5 py-1 bg-[#0b1224] border border-slate-700 rounded text-white font-mono-tabular text-[11px] focus:outline-none focus:border-sky-400"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-amber-300 block">1/3 (bar)</span>
                  <input
                    type="text"
                    value={ch.check1PressureBar}
                    onChange={(e) =>
                      updateChannel(ch.channelIndex, (c) => ({
                        ...c,
                        check1PressureBar: e.target.value,
                        check1Time: e.target.value ? c.check1Time || formatClockHm() : c.check1Time,
                      }))
                    }
                    placeholder="z.B. 210"
                    className="w-full px-1.5 py-1 bg-[#0b1224] border border-slate-700 rounded text-white font-mono-tabular text-[11px] focus:outline-none focus:border-amber-400"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-rose-300 block">2/3 (bar)</span>
                  <input
                    type="text"
                    value={ch.check2PressureBar}
                    onChange={(e) =>
                      updateChannel(ch.channelIndex, (c) => ({
                        ...c,
                        check2PressureBar: e.target.value,
                        check2Time: e.target.value ? c.check2Time || formatClockHm() : c.check2Time,
                      }))
                    }
                    placeholder="z.B. 130"
                    className="w-full px-1.5 py-1 bg-[#0b1224] border border-slate-700 rounded text-white font-mono-tabular text-[11px] focus:outline-none focus:border-rose-400"
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
