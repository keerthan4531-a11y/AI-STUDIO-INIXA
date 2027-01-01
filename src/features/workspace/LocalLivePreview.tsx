'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Smartphone, Monitor, AlertTriangle, Loader2 } from 'lucide-react';
import type { VirtualFileMap } from '@/lib/workspace/vfs';

export interface PreviewConsoleEntry {
  id: number;
  level: 'log' | 'info' | 'warn' | 'error';
  message: string;
}

interface LocalLivePreviewProps {
  files: VirtualFileMap;
  reloadKey: number;
  onConsoleEntry?: (entry: PreviewConsoleEntry) => void;
  onClearConsole?: () => void;
}

export function LocalLivePreview({
  files,
  reloadKey,
  onConsoleEntry,
  onClearConsole,
}: LocalLivePreviewProps) {
  const [srcDoc, setSrcDoc] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [manualTick, setManualTick] = useState(0);
  const [readyEntry, setReadyEntry] = useState<string>('');

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const logSeqRef = useRef(0);

  const compilePreview = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setCompileError(null);
      onClearConsole?.();
      try {
        const res = await fetch('/api/workspace/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({ files }),
        });
        const data = (await res.json()) as {
          html?: string;
          errors?: Array<{ file: string; message: string }>;
          entryFile?: string;
          error?: string;
        };
        if (!res.ok || !data.html) {
          setCompileError(data.error || `Preview build failed (HTTP ${res.status}).`);
          return;
        }
        setSrcDoc(data.html);
        setReadyEntry(data.entryFile || '/App.tsx');
        if (data.errors && data.errors.length > 0) {
          setCompileError(data.errors.map((e) => `${e.file}: ${e.message}`).join('\n'));
        }
      } catch (err) {
        if (!signal.aborted) {
          setCompileError(err instanceof Error ? err.message : 'Preview request failed.');
        }
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [files, onClearConsole]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void compilePreview(controller.signal);
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [compilePreview, reloadKey, manualTick]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data as {
        source?: string;
        type?: string;
        level?: 'log' | 'info' | 'warn' | 'error';
        args?: string[];
        entry?: string;
      } | null;
      if (!data || data.source !== 'inixa-preview') return;

      if (data.type === 'ready' && data.entry) {
        setReadyEntry(data.entry);
      } else if (data.type === 'console' && Array.isArray(data.args)) {
        logSeqRef.current += 1;
        onConsoleEntry?.({
          id: logSeqRef.current,
          level: data.level || 'log',
          message: data.args.join(' '),
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onConsoleEntry]);

  return (
    <div className="flex h-full w-full flex-col bg-[#0B0C10]">
      {/* Compact Browser Bar */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-white/[0.06] bg-[#14161D]/80 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setManualTick((t) => t + 1)}
            title="Reload preview"
            aria-label="Reload preview"
            className="flex h-6 w-6 items-center justify-center rounded-md text-[#8E95A5] transition hover:bg-white/[0.08] hover:text-[#EAEAEA]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <span className="truncate rounded-md bg-[#0B0C10]/80 px-2.5 py-0.5 font-mono text-[11px] text-[#8E95A5]">
            local://preview{readyEntry || '/App.tsx'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            aria-label="Desktop preview"
            className={`flex h-6 w-6 items-center justify-center rounded-md transition ${
              viewport === 'desktop'
                ? 'bg-white/[0.1] text-[#EAEAEA]'
                : 'text-[#8E95A5] hover:text-[#EAEAEA]'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewport('mobile')}
            aria-label="Mobile preview"
            className={`flex h-6 w-6 items-center justify-center rounded-md transition ${
              viewport === 'mobile'
                ? 'bg-white/[0.1] text-[#EAEAEA]'
                : 'text-[#8E95A5] hover:text-[#EAEAEA]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Preview Canvas */}
      <div className="relative flex flex-1 min-h-0 items-stretch justify-center overflow-auto bg-[#08090D]">
        {loading && !srcDoc ? (
          <div className="flex items-center gap-2 self-center text-xs text-[#8E95A5]">
            <Loader2 className="h-4 w-4 animate-spin text-[#6D7CFF]" />
            Compiling preview locally...
          </div>
        ) : (
          <div
            className={`flex h-full min-h-0 flex-1 justify-center transition-all ${
              viewport === 'mobile' ? 'py-4' : ''
            }`}
          >
            <iframe
              ref={iframeRef}
              key={`lp-${reloadKey}-${manualTick}`}
              title="Inixa Live Preview"
              sandbox="allow-scripts"
              srcDoc={srcDoc}
              className={`h-full border-0 bg-[#0B0C10] ${
                viewport === 'mobile'
                  ? 'w-[390px] max-w-full rounded-2xl border border-white/10 shadow-2xl'
                  : 'w-full'
              }`}
            />
          </div>
        )}

        {compileError && (
          <div className="pointer-events-auto absolute bottom-3 left-3 right-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-[#1B1510]/95 px-3 py-2 text-[11px] font-mono text-amber-200 shadow-lg backdrop-blur-md">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="max-h-20 overflow-auto whitespace-pre-wrap">{compileError}</span>
          </div>
        )}
      </div>
    </div>
  );
}
