"use client";
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Image as ImageIcon,
  Video,
  Plus,
  X,
  Settings2,
  FileText,
  Trash2,
  Info,
  Code2,
  Mic,
  Globe,
  BookMarked,
  Swords,
  Layers,
  History,
  Command,
  Terminal,
} from 'lucide-react';
import { cn } from '../common/GlassCard';
import { InixaLogo } from '../common/Logos';
import { vibrate } from '../../utils/helpers';
import type { UserData } from '../../features/auth/AuthScreen';
import type { ChatSession } from '../../App';

export type TabType =
  | 'video'
  | 'image'
  | 'chat'
  | 'codex'
  | 'pdf'
  | 'profile'
  | 'about'
  | 'api'
  | 'voice'
  | 'deep-research'
  | 'note-ix'
  | 'arena'
  | 'workspace';

interface SidebarProps {
  user: UserData;
  activeTab: TabType;
  onTabChange: (t: TabType) => void;
  onNewChat: () => void;
  onSelectSession?: (id: string) => void;
  onDeleteSession?: (id: string) => void;
  chatSessions?: ChatSession[];
  activeSessionId?: string | null;
  onOpenModelSelector: () => void;
  chatKey: number;
  setChatKey: (fn: (prev: number) => number) => void;
}

interface NavGroup {
  label: string;
  items: { id: TabType; icon: React.ElementType; label: string }[];
}

const navGroups: NavGroup[] = [
  {
    label: 'Core',
    items: [
      { id: 'chat', icon: MessageSquare, label: 'Chat' },
      { id: 'arena', icon: Swords, label: 'Arena' },
      { id: 'deep-research', icon: Globe, label: 'Agents & Research' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { id: 'workspace', icon: Terminal, label: 'Coding Workspace' },
      { id: 'note-ix', icon: BookMarked, label: 'Library' },
      { id: 'pdf', icon: FileText, label: 'Documents' },
      { id: 'image', icon: ImageIcon, label: 'Image Studio' },
      { id: 'video', icon: Video, label: 'Video Studio' },
      { id: 'voice', icon: Mic, label: 'Voice Live' },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'api', icon: Code2, label: 'API Console' },
      { id: 'about', icon: Info, label: 'About & Apps' },
    ],
  },
];

const MEDIA_ITEMS: { id: TabType; icon: React.ElementType; label: string; desc: string }[] = [
  { id: 'image', icon: ImageIcon, label: 'Image Studio', desc: 'Generate visuals' },
  { id: 'video', icon: Video, label: 'Video Studio', desc: 'Motion clips' },
  { id: 'voice', icon: Mic, label: 'Voice Live', desc: 'Realtime speech' },
];

interface DockIconButtonProps {
  label: string;
  icon: React.ElementType;
  isActive?: boolean;
  accent?: boolean;
  onClick: () => void;
  ariaLabel?: string;
}

function DockIconButton({
  label,
  icon: Icon,
  isActive = false,
  accent = false,
  onClick,
  ariaLabel,
}: DockIconButtonProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="relative flex items-center justify-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <motion.button
        type="button"
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 460, damping: 28 }}
        onClick={onClick}
        aria-label={ariaLabel || label}
        className={cn(
          'relative w-10 h-10 rounded-xl flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D7CFF]/60',
          accent
            ? 'bg-[#6D7CFF] text-[#0B0C10] hover:bg-[#8491FF] shadow-[0_8px_20px_-6px_rgba(109,124,255,0.65)]'
            : isActive
              ? 'bg-[#6D7CFF]/18 text-[#C5CDFF] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_18px_-6px_rgba(109,124,255,0.55)]'
              : 'text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.06]'
        )}
      >
        <Icon className="w-[18px] h-[18px]" strokeWidth={isActive || accent ? 2.1 : 1.75} />
      </motion.button>

      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0, x: -4, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -4, scale: 0.96 }}
            transition={{ duration: 0.13 }}
            className="pointer-events-none absolute left-[calc(100%+12px)] z-[260] px-2.5 py-1.5 rounded-lg bg-[#1B1E28]/95 border border-white/[0.1] backdrop-blur-xl text-[12px] font-medium text-[#EAEAEA] whitespace-nowrap shadow-[0_12px_32px_-12px_rgba(0,0,0,0.85)]"
          >
            {label}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ============================
   Floating Liquid Glass Dock
   ============================ */

export function DesktopSidebar({
  user,
  activeTab,
  onTabChange,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  chatSessions = [],
  activeSessionId,
  onOpenModelSelector,
}: SidebarProps) {
  const [openMenu, setOpenMenu] = useState<'media' | 'history' | 'settings' | null>(null);
  const dockRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    if (openMenu) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleKey);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenu]);

  const isMediaActive = activeTab === 'image' || activeTab === 'video' || activeTab === 'voice';
  const isSettingsActive = activeTab === 'api' || activeTab === 'about';

  // Compact return dock for Note-IX immersive workspace
  if (activeTab === 'note-ix') {
    return (
      <aside className="hidden lg:flex flex-col m-3 h-[calc(100dvh-1.5rem)] w-[58px] items-center justify-between py-3 rounded-2xl liquid-glass sticky top-3 z-[120] shrink-0">
        <DockIconButton
          label="Back to Chat"
          icon={MessageSquare}
          onClick={() => onTabChange('chat')}
        />
        <DockIconButton
          label="Library (active)"
          icon={BookMarked}
          isActive
          onClick={() => onTabChange('chat')}
        />
        <DockIconButton
          label="Switch model"
          icon={Command}
          onClick={onOpenModelSelector}
        />
      </aside>
    );
  }

  return (
    <aside
      ref={dockRef}
      className="hidden lg:flex flex-col items-center justify-between m-3 mr-0 h-[calc(100dvh-1.5rem)] w-[62px] py-3 rounded-2xl liquid-glass relative z-[140] shrink-0 select-none"
    >
      {/* Top section: Brand + Core */}
      <div className="flex flex-col items-center gap-2 w-full px-2">
        <button
          type="button"
          onClick={() => {
            onTabChange('chat');
            setOpenMenu(null);
          }}
          aria-label="Inixa Home"
          className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-white/[0.06] transition-colors mb-1"
        >
          <InixaLogo size={20} className="text-[#EAEAEA]" />
        </button>

        {/* Section 1: Core */}
        <DockIconButton
          label="New chat"
          icon={Plus}
          accent
          onClick={() => {
            onNewChat();
            setOpenMenu(null);
            vibrate(25);
          }}
        />
        <DockIconButton
          label="Chat"
          icon={MessageSquare}
          isActive={activeTab === 'chat' || activeTab === 'codex'}
          onClick={() => {
            onTabChange('chat');
            setOpenMenu(null);
            vibrate(15);
          }}
        />
        <DockIconButton
          label="Agents & Research"
          icon={Globe}
          isActive={activeTab === 'deep-research'}
          onClick={() => {
            onTabChange('deep-research');
            setOpenMenu(null);
            vibrate(15);
          }}
        />
        <DockIconButton
          label="Arena"
          icon={Swords}
          isActive={activeTab === 'arena'}
          onClick={() => {
            onTabChange('arena');
            setOpenMenu(null);
            vibrate(15);
          }}
        />

        {/* Divider */}
        <div className="w-7 h-px bg-white/[0.08] my-1.5" />

        {/* Section 2: Tools */}
        <DockIconButton
          label="Coding Workspace"
          icon={Terminal}
          isActive={activeTab === 'workspace'}
          onClick={() => {
            onTabChange('workspace');
            setOpenMenu(null);
            vibrate(15);
          }}
        />
        <DockIconButton
          label="Library"
          icon={BookMarked}
          onClick={() => {
            onTabChange('note-ix');
            setOpenMenu(null);
            vibrate(15);
          }}
        />
        <DockIconButton
          label="Canvas & Docs"
          icon={FileText}
          isActive={activeTab === 'pdf'}
          onClick={() => {
            onTabChange('pdf');
            setOpenMenu(null);
            vibrate(15);
          }}
        />

        {/* Media Studio popover trigger */}
        <div className="relative">
          <DockIconButton
            label="Media Studios"
            icon={Layers}
            isActive={isMediaActive || openMenu === 'media'}
            onClick={() => setOpenMenu((prev) => (prev === 'media' ? null : 'media'))}
          />
          <AnimatePresence>
            {openMenu === 'media' && (
              <motion.div
                initial={{ opacity: 0, x: -8, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -8, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className="absolute left-[calc(100%+16px)] top-0 w-56 p-1.5 rounded-2xl bg-[#14161D]/95 border border-white/[0.09] backdrop-blur-2xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] z-[280]"
              >
                <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#8E95A5]">
                  Create & Media
                </div>
                {MEDIA_ITEMS.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onTabChange(item.id);
                        setOpenMenu(null);
                        vibrate(15);
                      }}
                      className={cn(
                        'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors',
                        active
                          ? 'bg-[#6D7CFF]/15 text-[#EAEAEA]'
                          : 'text-[#B6BCC8] hover:bg-white/[0.06] hover:text-[#EAEAEA]'
                      )}
                    >
                      <item.icon className={cn('w-4 h-4 shrink-0', active ? 'text-[#8491FF]' : 'text-[#8E95A5]')} />
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium leading-tight">{item.label}</div>
                        <div className="text-[11px] text-[#8E95A5]">{item.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* History popover trigger */}
        <div className="relative">
          <DockIconButton
            label="Recent Chats"
            icon={History}
            isActive={openMenu === 'history'}
            onClick={() => setOpenMenu((prev) => (prev === 'history' ? null : 'history'))}
          />
          <AnimatePresence>
            {openMenu === 'history' && (
              <motion.div
                initial={{ opacity: 0, x: -8, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -8, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className="absolute left-[calc(100%+16px)] -top-8 w-64 p-1.5 rounded-2xl bg-[#14161D]/95 border border-white/[0.09] backdrop-blur-2xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] z-[280]"
              >
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[11px] font-medium text-[#8E95A5]">Recent conversations</span>
                  <span className="font-mono text-[10.5px] text-[#8E95A5] tabular-nums">{chatSessions.length}</span>
                </div>
                <div className="max-h-64 overflow-y-auto hide-scrollbar space-y-0.5">
                  {chatSessions.length === 0 ? (
                    <p className="px-2.5 py-3 text-[12px] text-[#8E95A5] text-center">
                      No conversations yet
                    </p>
                  ) : (
                    chatSessions.slice(0, 12).map((session) => (
                      <div key={session.id} className="group/item relative flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSession?.(session.id);
                            setOpenMenu(null);
                            vibrate(10);
                          }}
                          className={cn(
                            'w-full px-2.5 py-2 pr-8 text-[12.5px] rounded-xl text-left truncate transition-colors',
                            activeSessionId === session.id
                              ? 'bg-[#1B1E28] text-[#EAEAEA] font-medium'
                              : 'text-[#B6BCC8] hover:text-[#EAEAEA] hover:bg-white/[0.05]'
                          )}
                        >
                          {session.title || 'New conversation'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSession?.(session.id);
                            vibrate(20);
                          }}
                          aria-label="Delete conversation"
                          className="absolute right-1.5 p-1 text-[#8E95A5] opacity-0 group-hover/item:opacity-100 hover:text-[#FB7185] transition-all rounded-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Section 3: Bottom (Settings & Profile) */}
      <div className="flex flex-col items-center gap-2 w-full px-2 pt-2 border-t border-white/[0.06]">
        <div className="relative">
          <DockIconButton
            label="Settings"
            icon={Settings2}
            isActive={isSettingsActive || openMenu === 'settings'}
            onClick={() => setOpenMenu((prev) => (prev === 'settings' ? null : 'settings'))}
          />
          <AnimatePresence>
            {openMenu === 'settings' && (
              <motion.div
                initial={{ opacity: 0, x: -8, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -8, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className="absolute left-[calc(100%+16px)] bottom-0 w-56 p-1.5 rounded-2xl bg-[#14161D]/95 border border-white/[0.09] backdrop-blur-2xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] z-[280]"
              >
                <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#8E95A5]">
                  Workspace
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenModelSelector();
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13px] text-[#B6BCC8] hover:text-[#EAEAEA] hover:bg-white/[0.06] transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Command className="w-4 h-4 text-[#8E95A5]" />
                    Switch model
                  </span>
                  <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#8E95A5]">
                    ⌘K
                  </kbd>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('api');
                    setOpenMenu(null);
                  }}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] transition-colors',
                    activeTab === 'api'
                      ? 'bg-[#6D7CFF]/15 text-[#EAEAEA]'
                      : 'text-[#B6BCC8] hover:text-[#EAEAEA] hover:bg-white/[0.06]'
                  )}
                >
                  <Code2 className="w-4 h-4 text-[#8E95A5]" />
                  API Console
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('about');
                    setOpenMenu(null);
                  }}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] transition-colors',
                    activeTab === 'about'
                      ? 'bg-[#6D7CFF]/15 text-[#EAEAEA]'
                      : 'text-[#B6BCC8] hover:text-[#EAEAEA] hover:bg-white/[0.06]'
                  )}
                >
                  <Info className="w-4 h-4 text-[#8E95A5]" />
                  About & Apps
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* User profile avatar */}
        <button
          type="button"
          onClick={() => {
            onTabChange('profile');
            setOpenMenu(null);
            vibrate(15);
          }}
          title={user.name}
          aria-label="User Profile"
          className={cn(
            'w-9 h-9 rounded-xl flex items-center justify-center text-[13px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D7CFF]/60',
            activeTab === 'profile'
              ? 'bg-[#6D7CFF]/20 text-[#EAEAEA] ring-1 ring-[#6D7CFF]/50'
              : 'bg-[#1B1E28] text-[#EAEAEA] hover:bg-[#222634]'
          )}
        >
          {(user.name || 'I').charAt(0).toUpperCase()}
        </button>
      </div>
    </aside>
  );
}

/* ============================
   Mobile Slide-Out Drawer
   ============================ */

export function MobileSidebar({
  user,
  activeTab,
  onTabChange,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  chatSessions = [],
  activeSessionId,
  onOpenModelSelector,
  onClose,
}: SidebarProps & { onClose: () => void }) {
  const [confirmClear, setConfirmClear] = useState(false);

  const visibleSessions = chatSessions.filter((s) =>
    activeTab === 'pdf' ? s.type === 'pdf' : !s.type || s.type === 'chat'
  );

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
        className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-sm lg:hidden"
      />
      <motion.aside
        initial={{ x: '-100%' }}
        animate={{ x: 0 }}
        exit={{ x: '-100%' }}
        transition={{ type: 'spring', stiffness: 360, damping: 34 }}
        className="fixed top-2 left-2 bottom-2 z-[200] w-[280px] rounded-2xl liquid-glass p-4 flex flex-col gap-4 lg:hidden"
      >
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <InixaLogo size={19} className="text-[#EAEAEA]" />
            <span className="text-[15px] font-semibold tracking-tight text-[#EAEAEA]">
              Inixa
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="p-2 text-[#8E95A5] hover:text-[#EAEAEA] rounded-lg hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          onClick={() => {
            onNewChat();
            onClose();
          }}
          className="flex items-center justify-center gap-2 w-full h-10 bg-[#6D7CFF] hover:bg-[#8491FF] text-[#0B0C10] rounded-xl transition-colors text-[13px] font-semibold shadow-[0_8px_20px_-8px_rgba(109,124,255,0.65)]"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} /> New chat
        </button>

        <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar space-y-5">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-0.5">
              <p className="px-2.5 pb-1 text-[11px] font-medium text-[#8E95A5]">
                {group.label}
              </p>
              {group.items.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onTabChange(item.id);
                      onClose();
                    }}
                    className={cn(
                      'flex items-center gap-2.5 w-full px-2.5 py-2.5 rounded-xl transition-colors text-[13.5px]',
                      isActive
                        ? 'bg-[#6D7CFF]/15 text-[#EAEAEA] font-medium'
                        : 'text-[#8E95A5] hover:bg-white/[0.05] hover:text-[#EAEAEA]'
                    )}
                  >
                    <item.icon
                      className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#8491FF]' : '')}
                      strokeWidth={isActive ? 2 : 1.75}
                    />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}

          <div className="pt-3 border-t border-white/[0.06] space-y-1">
            <p className="px-2.5 pb-1 text-[11px] font-medium text-[#8E95A5]">
              Recent
            </p>
            {visibleSessions.length === 0 ? (
              <p className="px-2.5 py-1.5 text-[12px] text-[#8E95A5]">
                No conversations yet
              </p>
            ) : (
              visibleSessions.map((session) => (
                <div key={session.id} className="relative flex items-center">
                  <button
                    onClick={() => {
                      onSelectSession?.(session.id);
                      onClose();
                    }}
                    className={cn(
                      'w-full px-2.5 py-2 pr-9 text-[13px] rounded-xl text-left truncate transition-colors',
                      activeSessionId === session.id
                        ? 'bg-[#1B1E28] text-[#EAEAEA] font-medium'
                        : 'text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.05]'
                    )}
                  >
                    {session.title || 'New conversation'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession?.(session.id);
                    }}
                    aria-label="Delete conversation"
                    className="absolute right-1.5 p-1.5 text-[#8E95A5] hover:text-[#FB7185] transition-colors rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
            {chatSessions.length > 0 && (
              <div className="pt-2">
                {!confirmClear ? (
                  <button
                    onClick={() => setConfirmClear(true)}
                    className="flex items-center gap-2 px-2.5 py-2 text-[12px] text-[#8E95A5] hover:text-[#FB7185] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear all history
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#FB7185]/10 border border-[#FB7185]/25">
                    <span className="text-[12px] text-[#FECDD3]">Delete all?</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setConfirmClear(false)}
                        className="text-[12px] text-[#8E95A5] hover:text-[#EAEAEA]"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          try {
                            const sessions: ChatSession[] = JSON.parse(
                              localStorage.getItem('inixa_chat_sessions') || '[]'
                            );
                            sessions.forEach((s) => localStorage.removeItem(`inixa_chat_${s.id}`));
                          } catch {}
                          localStorage.removeItem('inixa_chat_sessions');
                          localStorage.removeItem('inixa_chat_messages');
                          window.location.reload();
                        }}
                        className="text-[12px] font-medium text-[#FB7185] hover:text-[#FDA4AF]"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
          <button
            onClick={() => {
              onTabChange('profile');
              onClose();
            }}
            className="flex items-center gap-2.5 min-w-0 hover:opacity-90 transition-opacity"
          >
            <div className="w-8 h-8 rounded-xl bg-[#1B1E28] flex items-center justify-center text-[12px] font-semibold text-[#EAEAEA] shrink-0">
              {(user.name || 'I').charAt(0).toUpperCase()}
            </div>
            <div className="flex flex-col items-start min-w-0">
              <span className="text-[13px] font-medium text-[#EAEAEA] truncate">
                {user.name}
              </span>
              <span className="text-[11px] text-[#8E95A5]">Profile & history</span>
            </div>
          </button>
          <button
            onClick={() => {
              onOpenModelSelector();
              onClose();
            }}
            aria-label="Switch model"
            className="p-2 rounded-lg text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.06] transition-colors"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </motion.aside>
    </>
  );
}
