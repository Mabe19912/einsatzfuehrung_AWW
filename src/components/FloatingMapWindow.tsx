import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  GripHorizontal,
  GripVertical,
  Maximize2,
  Minimize2,
  Minus,
  PictureInPicture2,
  X,
} from 'lucide-react';
import { handlePopoutLinkDragStart } from '../lib/popoutWindow';

interface FloatingMapWindowProps {
  title: string;
  subtitle?: string;
  secondMonitorHref: string;
  onDockBack: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Freely draggable, resizable, minimizable, and maximizable floating window
 * for the Standard Lagekarte or MANV-Lagekarte. Works 100% reliably inside
 * iframes while also offering a native <a target="_blank"> link to open on a
 * physical 2nd monitor / browser window.
 */
export const FloatingMapWindow: React.FC<FloatingMapWindowProps> = ({
  title,
  subtitle,
  secondMonitorHref,
  onDockBack,
  onClose,
  children,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const absoluteSecondMonitorUrl = useMemo(() => {
    if (typeof window === 'undefined') return secondMonitorHref;
    try {
      return new URL(secondMonitorHref, window.location.href).toString();
    } catch {
      return secondMonitorHref;
    }
  }, [secondMonitorHref]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(absoluteSecondMonitorUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard restrictions
    }
  };
  const [bounds, setBounds] = useState(() => {
    const w = typeof window !== 'undefined' ? Math.min(980, Math.max(640, window.innerWidth - 140)) : 880;
    const h = typeof window !== 'undefined' ? Math.min(680, Math.max(460, window.innerHeight - 130)) : 600;
    const x = typeof window !== 'undefined' ? Math.max(24, window.innerWidth - w - 36) : 60;
    const y = 72;
    return { x, y, w, h };
  });

  const dragStateRef = useRef<{
    mode: 'drag' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const st = dragStateRef.current;
      if (!st) return;
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      if (st.mode === 'drag') {
        const nextX = Math.max(8, Math.min(window.innerWidth - 180, st.origX + dx));
        const nextY = Math.max(8, Math.min(window.innerHeight - 64, st.origY + dy));
        setBounds((b) => ({ ...b, x: nextX, y: nextY }));
      } else {
        const nextW = Math.max(480, Math.min(window.innerWidth - st.origX - 12, st.origW + dx));
        const nextH = Math.max(360, Math.min(window.innerHeight - st.origY - 12, st.origH + dy));
        setBounds((b) => ({ ...b, w: nextW, h: nextH }));
      }
    };

    const handlePointerUp = () => {
      if (dragStateRef.current) {
        dragStateRef.current = null;
        // Let Leaflet recalculate tile dimensions after resize
        window.dispatchEvent(new Event('resize'));
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
    return () => window.clearTimeout(t);
  }, [maximized, minimized]);

  if (minimized) {
    return (
      <div className="fixed bottom-4 right-4 z-50 bg-[#0b1224] border border-blue-500/60 rounded-xl shadow-2xl px-4 py-2.5 flex items-center gap-3">
        <PictureInPicture2 className="w-4 h-4 text-sky-400 shrink-0" />
        <div className="text-xs">
          <div className="font-bold text-white">{title}</div>
          <div className="text-[11px] text-slate-400">Minimiertes Lagekarten-Fenster</div>
        </div>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md whitespace-nowrap"
        >
          Wiederherstellen
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fenster schließen"
          className="p-1 text-slate-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const windowStyle: React.CSSProperties = maximized
    ? { left: 16, top: 16, width: 'calc(100vw - 32px)', height: 'calc(100vh - 32px)' }
    : { left: bounds.x, top: bounds.y, width: bounds.w, height: bounds.h };

  return (
    <div
      style={windowStyle}
      className="fixed z-40 bg-[#070d1d] border-2 border-blue-500/60 rounded-xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
    >
      {/* Draggable Window Title Bar */}
      <div
        onPointerDown={(e) => {
          if (maximized) return;
          if ((e.target as HTMLElement).closest('button, a')) return;
          dragStateRef.current = {
            mode: 'drag',
            startX: e.clientX,
            startY: e.clientY,
            origX: bounds.x,
            origY: bounds.y,
            origW: bounds.w,
            origH: bounds.h,
          };
        }}
        className={`px-3.5 py-2.5 bg-[#0b1224] border-b border-slate-800 flex items-center justify-between gap-3 select-none shrink-0 ${
          maximized ? '' : 'cursor-move'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-4 h-4 text-sky-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{title}</div>
            {subtitle && <div className="text-[11px] text-slate-400 truncate">{subtitle}</div>}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={absoluteSecondMonitorUrl}
            target="_blank"
            rel="noopener noreferrer"
            draggable={true}
            onDragStart={(e) => handlePopoutLinkDragStart(e, absoluteSecondMonitorUrl, title)}
            title="Klicken zum Öffnen als eigenes Browser-Fenster/Tab oder direkt in ein anderes Browser-Fenster / auf den 2. Monitor ziehen"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md whitespace-nowrap cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="w-3 h-3 text-sky-200" />
            <ExternalLink className="w-3 h-3" />
            In Browser-Fenster
          </a>
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            title="Direktlink für ein separates Browser-Fenster kopieren"
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-300 bg-[#0f1930] border border-slate-700 hover:text-white rounded-md whitespace-nowrap"
          >
            {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copiedLink ? 'Kopiert' : 'Link'}
          </button>
          <button
            type="button"
            onClick={onDockBack}
            className="px-2.5 py-1 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md whitespace-nowrap"
          >
            Wieder andocken
          </button>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            title="Minimieren"
            aria-label="Fenster minimieren"
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setMaximized((m) => !m)}
            title={maximized ? 'Verkleinern' : 'Maximieren'}
            aria-label={maximized ? 'Verkleinern' : 'Maximieren'}
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
          >
            {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Fenster schließen"
            aria-label="Fenster schließen"
            className="p-1 text-slate-400 hover:text-red-400 rounded hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Inner Map Workspace */}
      <div className="flex-1 overflow-y-auto p-3 bg-[#050914]">{children}</div>

      {/* Bottom-Right Resize Handle */}
      {!maximized && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            dragStateRef.current = {
              mode: 'resize',
              startX: e.clientX,
              startY: e.clientY,
              origX: bounds.x,
              origY: bounds.y,
              origW: bounds.w,
              origH: bounds.h,
            };
          }}
          title="Fenstergröße ziehen"
          className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-1 select-none"
        >
          <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-sky-400/70 rounded-br-[2px]" />
        </div>
      )}
    </div>
  );
};
