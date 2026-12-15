import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  MessageSquare,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteChatMessage,
  normalizeSharedTenantIds,
  normalizeTenantId,
  sendChatMessage,
} from '../lib/firestoreService';
import {
  getScopedOperatorIdentity,
  maskOwnerNameForTenant,
  normalizeDisplayedRoleLabel,
} from '../lib/operatorIdentity';
import {
  ChatChannel,
  ChatMessage,
  ChatPriority,
  IncidentReport,
  TenantConfig,
  UserProfile,
} from '../types';

export const CHAT_CHANNEL_META: Record<ChatChannel, { label: string; shortLabel: string }> = {
  fuehrung: { label: 'Führung & Koordination', shortLabel: 'Führung' },
  lagekarte: { label: 'Lagekarte & Abschnitte', shortLabel: 'Lagekarte' },
  logistik: { label: 'Kräfte & Logistik', shortLabel: 'Logistik' },
  dringend: { label: 'Dringende Meldungen', shortLabel: 'Dringend' },
};

const QUICK_TEMPLATES: { label: string; text: string; channel: ChatChannel; priority: ChatPriority }[] = [
  {
    label: 'Lagemeldung',
    text: 'Bitte aktuelle Lagemeldung aus dem Abschnitt durchgeben.',
    channel: 'fuehrung',
    priority: 'normal',
  },
  {
    label: 'Lagekarte aktualisiert',
    text: 'Lagekarte und taktische Zeichen wurden aktualisiert – bitte kurz abgleichen.',
    channel: 'lagekarte',
    priority: 'normal',
  },
  {
    label: 'Kräfte benötigt',
    text: 'Nachforderung: Weitere Einsatzmittel / Reserve aus Bereitstellungsraum erforderlich.',
    channel: 'logistik',
    priority: 'dringend',
  },
  {
    label: 'Analog-Rückfall',
    text: 'PDF-Rückfallkarte wurde erstellt – Übergabe an Magnettafel/Folie vorbereitet.',
    channel: 'fuehrung',
    priority: 'dringend',
  },
];

function formatMessageTime(createdAt: unknown): string {
  try {
    let date: Date | null = null;
    if (
      createdAt &&
      typeof createdAt === 'object' &&
      'toDate' in createdAt &&
      typeof (createdAt as { toDate: () => Date }).toDate === 'function'
    ) {
      date = (createdAt as { toDate: () => Date }).toDate();
    } else if (createdAt instanceof Date) {
      date = createdAt;
    }
    if (!date) return 'Gerade eben';
    return new Intl.DateTimeFormat('de-DE', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(date);
  } catch {
    return 'Gerade eben';
  }
}

export interface ChatPracticeHandlers {
  sendMessage: (
    payload: Omit<ChatMessage, 'id' | 'createdBy' | 'createdAt'>
  ) => void;
  deleteMessage: (id: string) => void;
}

interface LiveChatPanelProps {
  currentUser: UserProfile;
  activeTenant: TenantConfig;
  incidents: IncidentReport[];
  messages: ChatMessage[];
  chatError?: string | null;
  variant?: 'full' | 'drawer' | 'compact';
  onlineCount?: number;
  practiceMode?: boolean;
  practiceHandlers?: ChatPracticeHandlers;
  onOpenPresence?: () => void;
  onClose?: () => void;
  onExpandFull?: () => void;
}

export const LiveChatPanel: React.FC<LiveChatPanelProps> = ({
  currentUser,
  activeTenant,
  incidents,
  messages,
  chatError,
  variant = 'full',
  onlineCount,
  practiceMode = false,
  practiceHandlers,
  onOpenPresence,
  onClose,
  onExpandFull,
}) => {
  const [filterChannel, setFilterChannel] = useState<'all' | ChatChannel>('all');
  const [composeChannel, setComposeChannel] = useState<ChatChannel>('fuehrung');
  const [priority, setPriority] = useState<ChatPriority>('normal');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const isAdmin = currentUser.role === 'amtswehrfuehrer';

  const filteredMessages = useMemo(() => {
    const base =
      filterChannel === 'all'
        ? messages
        : messages.filter(
            (m) =>
              m.channel === filterChannel ||
              (filterChannel === 'dringend' && m.priority === 'dringend')
          );
    return variant === 'compact' ? base.slice(-25) : base;
  }, [messages, filterChannel, variant]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [filteredMessages.length]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const effectiveChannel: ChatChannel =
        priority === 'dringend' && composeChannel === 'fuehrung' ? 'dringend' : composeChannel;
      const linkedInc = selectedIncidentId
        ? incidents.find((i) => i.id === selectedIncidentId)
        : null;
      const sharedTenantIds = linkedInc
        ? normalizeSharedTenantIds(
            [normalizeTenantId(linkedInc.tenantId), ...(linkedInc.sharedTenantIds || [])],
            activeTenant.id
          )
        : [];
      const senderIdentity = getScopedOperatorIdentity(currentUser, activeTenant);
      const payload = {
        channel: effectiveChannel,
        priority,
        text: trimmed,
        senderName: senderIdentity.displayName,
        senderRole: senderIdentity.isMaskedForTenant ? '' : senderIdentity.roleLabel,
        incidentId: selectedIncidentId,
        tenantId: activeTenant.id,
        sharedTenantIds,
      };
      if (practiceMode && practiceHandlers) {
        practiceHandlers.sendMessage(payload);
      } else {
        await sendChatMessage(currentUser.uid, payload);
      }
      setText('');
      setPriority('normal');
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'Nachricht konnte nicht gesendet werden.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      if (practiceMode && practiceHandlers) {
        practiceHandlers.deleteMessage(id);
      } else {
        await deleteChatMessage(id);
      }
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Nachricht konnte nicht gelöscht werden.');
    }
  };

  const containerHeightClass =
    variant === 'drawer'
      ? 'h-full flex flex-col bg-[#080e1d]'
      : variant === 'compact'
        ? 'flex flex-col bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden h-[500px]'
        : 'flex flex-col bg-[#0b1224] border border-slate-800/90 rounded-xl overflow-hidden h-[calc(100vh-140px)] min-h-[540px]';

  return (
    <section className={containerHeightClass} aria-label="Echtzeit-Einsatzkommunikation">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-slate-800/90 flex items-center justify-between gap-3 bg-[#080e1d]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold text-white truncate">
              {practiceMode ? 'Übungs-Chat (Dienstabend · lokal)' : 'Einsatz-Chat (Echtzeit)'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 truncate">
            {practiceMode
              ? `Strikt getrennter Übungskanal · ${activeTenant.name}`
              : `Schriftlicher Sofortaustausch aller angemeldeten Kräfte · ${activeTenant.name}`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {variant !== 'compact' && onOpenPresence && typeof onlineCount === 'number' && (
            <button
              type="button"
              onClick={onOpenPresence}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-[#0b1224] border border-slate-700/80 hover:bg-[#121d38] rounded-md transition-colors whitespace-nowrap"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
              <span>Online</span>
              <span className="font-mono-tabular text-emerald-300">({onlineCount})</span>
            </button>
          )}
          {variant === 'compact' && onExpandFull && (
            <button
              type="button"
              onClick={onExpandFull}
              className="px-2.5 py-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              Vollansicht
            </button>
          )}
          {variant === 'drawer' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Chat schließen"
              className="p-1.5 text-slate-400 hover:text-white rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Channel Filter Bar */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#070d1d] flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setFilterChannel('all')}
          className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
            filterChannel === 'all'
              ? 'bg-blue-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-[#111b33]'
          }`}
        >
          Alle ({messages.length})
        </button>
        {(Object.keys(CHAT_CHANNEL_META) as ChatChannel[]).map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => {
              setFilterChannel(ch);
              setComposeChannel(ch);
            }}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filterChannel === ch
                ? ch === 'dringend'
                  ? 'bg-red-600 text-white'
                  : 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-[#111b33]'
            }`}
          >
            {CHAT_CHANNEL_META[ch].shortLabel}
          </button>
        ))}
      </div>

      {/* Errors */}
      {(chatError || sendError) && (
        <div className="px-4 py-2 bg-red-950/60 border-b border-red-500/40 text-xs text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <span className="truncate">{sendError || chatError}</span>
        </div>
      )}

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#050914]/60">
        {filteredMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
            <MessageSquare className="w-7 h-7 text-slate-600" />
            <div className="text-sm font-semibold text-slate-300">
              Noch keine Nachrichten in diesem Kanal
            </div>
            <p className="text-xs text-slate-500 max-w-xs">
              Senden Sie eine Kurzmeldung, Rückmeldung oder Koordination – alle angemeldeten
              Führungskräfte erhalten sie unmittelbar in Echtzeit.
            </p>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const isOwn = msg.createdBy === currentUser.uid;
            const isUrgent = msg.priority === 'dringend' || msg.channel === 'dringend';
            const linkedInc = msg.incidentId
              ? incidents.find((i) => i.id === msg.incidentId)
              : null;
            const shownSenderName = maskOwnerNameForTenant(msg.senderName, activeTenant.id);
            const shownSenderRole = normalizeDisplayedRoleLabel(
              msg.senderRole || '',
              activeTenant.id
            );
            const showRoleBadge =
              Boolean(shownSenderRole) &&
              shownSenderRole.toLowerCase() !== shownSenderName.toLowerCase();
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-lg px-3.5 py-2.5 border text-xs space-y-1 ${
                    isUrgent
                      ? 'bg-red-950/45 border-red-500/50 text-red-50'
                      : isOwn
                        ? 'bg-blue-950/45 border-blue-500/40 text-slate-100'
                        : 'bg-[#0b1224] border-slate-800 text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-1.5 text-slate-400">
                      <span className="font-semibold text-white">{shownSenderName}</span>
                      {showRoleBadge && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{shownSenderRole}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className={isUrgent ? 'text-red-400 font-semibold' : 'text-sky-400'}>
                        {isUrgent ? 'Dringend' : CHAT_CHANNEL_META[msg.channel]?.shortLabel || 'Führung'}
                      </span>
                      {msg.tenantId && msg.tenantId !== activeTenant.id && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300 font-semibold">Amtshilfe</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono-tabular text-[10px] text-slate-500">
                        {formatMessageTime(msg.createdAt)}
                      </span>
                      {(isOwn || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(msg.id)}
                          aria-label="Nachricht löschen"
                          className="text-slate-500 hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {linkedInc && (
                    <div className="text-[10px] font-mono-tabular text-amber-300">
                      Bezug: {linkedInc.incidentNumber} · {linkedInc.keyword}
                    </div>
                  )}

                  <p className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                    {msg.text}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Quick Templates (only in full & drawer mode) */}
      {variant !== 'compact' && (
        <div className="px-4 py-2 border-t border-slate-800/80 bg-[#070d1d] flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
            Schnellmeldung:
          </span>
          {QUICK_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => {
                setText(tpl.text);
                setComposeChannel(tpl.channel);
                setPriority(tpl.priority);
              }}
              className="px-2 py-1 text-[11px] font-medium text-slate-300 bg-[#0b1224] border border-slate-800 hover:border-slate-600 hover:text-white rounded whitespace-nowrap shrink-0"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="p-3.5 border-t border-slate-800/90 bg-[#080e1d] space-y-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={composeChannel}
            onChange={(e) => setComposeChannel(e.target.value as ChatChannel)}
            aria-label="Kanal wählen"
            className="px-2.5 py-1.5 text-xs border border-slate-700 rounded-md bg-[#050914] text-slate-200 focus:outline-none focus:border-blue-500"
          >
            {(Object.keys(CHAT_CHANNEL_META) as ChatChannel[]).map((ch) => (
              <option key={ch} value={ch}>
                Kanal: {CHAT_CHANNEL_META[ch].shortLabel}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setPriority((p) => (p === 'normal' ? 'dringend' : 'normal'))}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
              priority === 'dringend'
                ? 'bg-red-600/20 border-red-500 text-red-300'
                : 'bg-[#050914] border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            {priority === 'dringend' ? 'Priorität: Dringend' : 'Priorität: Normal'}
          </button>

          {variant !== 'compact' && incidents.length > 0 && (
            <select
              value={selectedIncidentId}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              aria-label="Einsatzbezug optional"
              className="px-2.5 py-1.5 text-xs border border-slate-700 rounded-md bg-[#050914] text-slate-300 focus:outline-none focus:border-blue-500 max-w-[200px]"
            >
              <option value="">Ohne Einsatzbezug</option>
              {incidents.slice(0, 15).map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.incidentNumber} · {inc.keyword}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-end gap-2">
          <textarea
            rows={variant === 'compact' ? 1 : 2}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Nachricht in Echtzeit an alle Kräfte senden... (Enter zum Senden)"
            className="flex-1 px-3 py-2 text-xs sm:text-sm border border-slate-700 rounded-lg bg-[#050914] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            Senden
          </button>
        </div>
      </form>
    </section>
  );
};
