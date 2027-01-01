"use client";
import React, { useState } from 'react';
import { Notebook } from './NoteIXTypes';
import { SourceManager } from './SourceManager';
import { NoteIXChat } from './NoteIXChat';
import { StudioPanel } from './StudioPanel';
import { type AIModel } from '../../services/aiEngine';
import { BookMarked, MessageSquare, Book, LayoutDashboard, ChevronDown } from 'lucide-react';

export function NoteIXLayout({
  currentModel,
  setShowModelSelector,
}: {
  currentModel: AIModel;
  setShowModelSelector: (s: boolean) => void;
}) {
  const [mobileTab, setMobileTab] = useState<'sources' | 'chat' | 'studio'>('chat');

  const [notebook, setNotebook] = useState<Notebook>({
    id: '1',
    title: 'Untitled Notebook',
    sources: [],
    chatHistory: [],
    artifacts: [],
    lastAccessed: Date.now(),
  });

  return (
    <div className="absolute inset-0 w-full flex flex-col overflow-hidden bg-[#09090C] lg:p-5 lg:gap-4">
      <div className="pointer-events-none fixed inset-0 aurora-spotlight opacity-50" aria-hidden="true" />

      {/* Header */}
      <div className="flex items-center justify-between gap-3 shrink-0 px-4 py-3 lg:px-1 lg:py-0 relative z-10 border-b border-white/[0.065] lg:border-none bg-[#09090C]/85 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
            <BookMarked className="w-4 h-4 text-[#A5B0FF]" />
          </div>
          <div className="min-w-0">
            <input
              type="text"
              value={notebook.title}
              onChange={(e) =>
                setNotebook((prev) => ({
                  ...prev,
                  title: e.target.value || 'Untitled Notebook',
                  lastAccessed: Date.now(),
                }))
              }
              aria-label="Notebook title"
              className="bg-transparent text-[15px] font-semibold text-[#F4F4F6] tracking-tight focus:outline-none focus:underline decoration-[#6D7CFF]/50 truncate max-w-[180px] sm:max-w-[280px]"
            />
            <p className="text-[11.5px] text-[#6E6E82] tabular-nums">
              {notebook.sources.length} {notebook.sources.length === 1 ? 'source' : 'sources'} · Note-IX
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowModelSelector(true)}
          className="h-9 px-3 rounded-lg surface-glass hover:border-[#6D7CFF]/35 text-[12.5px] font-medium text-[#E2E2EC] flex items-center gap-1.5 transition-colors max-w-[180px] shrink-0"
        >
          <span className="truncate">{currentModel.label.split(' (')[0]}</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#6E6E82] shrink-0" />
        </button>
      </div>

      {/* 3-Column Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row gap-4 overflow-hidden relative z-10 pb-16 lg:pb-0">
        <div
          className={`w-full lg:w-[290px] shrink-0 flex-col min-h-0 lg:surface-glass lg:rounded-2xl overflow-hidden ${
            mobileTab === 'sources' ? 'flex h-full' : 'hidden lg:flex lg:h-full'
          }`}
        >
          <SourceManager notebook={notebook} setNotebook={setNotebook} />
        </div>

        <div
          className={`flex-1 flex-col min-h-0 lg:surface-glass lg:rounded-2xl overflow-hidden relative ${
            mobileTab === 'chat' ? 'flex h-full' : 'hidden lg:flex lg:h-full'
          }`}
        >
          <NoteIXChat notebook={notebook} setNotebook={setNotebook} currentModel={currentModel} />
        </div>

        <div
          className={`w-full lg:w-[330px] shrink-0 flex-col min-h-0 lg:surface-glass lg:rounded-2xl overflow-hidden ${
            mobileTab === 'studio' ? 'flex h-full' : 'hidden lg:flex lg:h-full'
          }`}
        >
          <StudioPanel notebook={notebook} setNotebook={setNotebook} currentModel={currentModel} />
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <div className="lg:hidden absolute bottom-0 left-0 right-0 h-14 bg-[#0E0E12]/95 backdrop-blur-xl border-t border-white/[0.08] z-50 flex items-center justify-around px-2">
        {[
          { id: 'sources' as const, icon: Book, label: 'Sources' },
          { id: 'chat' as const, icon: MessageSquare, label: 'Chat' },
          { id: 'studio' as const, icon: LayoutDashboard, label: 'Studio' },
        ].map((item) => {
          const active = mobileTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMobileTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 w-20 h-full transition-colors ${
                active ? 'text-[#8491FF]' : 'text-[#A1A1B5]'
              }`}
            >
              <item.icon className="w-4 h-4" />
              <span className="text-[11px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
