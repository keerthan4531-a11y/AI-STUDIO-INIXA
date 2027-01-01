"use client";
import React, { useState } from 'react';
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
  MoreHorizontal,
  Globe,
  BookMarked,
  Swords,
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
  | 'arena';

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

const sidebarVariants = {
  open: { width: '252px' },
  closed: { width: '62px' },
};

const labelVariants = {
  open: { opacity: 1, x: 0, display: 'block' },
  closed: { opacity: 0, x: -6, transitionEnd: { display: 'none' } },
};

const sidebarTransition = {
  type: 'tween',
  ease: [0.16, 1, 0.3, 1],
  duration: 0.18,
} as const;

interface NavGroup {
  label: string;
  items: { id: TabType; icon: React.ElementType; label: string }[];
}

const navGroups: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { id: 'chat', icon: MessageSquare, label: 'Chat' },
      { id: 'arena', icon: Swords, label: 'Arena' },
      { id: 'deep-research', icon: Globe, label: 'Deep Research' },
      { id: 'pdf', icon: FileText, label: 'PDF Chat' },
    ],
  },
  {
    label: 'Studio',
    items: [
      { id: 'note-ix', icon: BookMarked, label: 'Note-IX' },
      { id: 'image', icon: ImageIcon, label: 'Image' },
      { id: 'video', icon: Video, label: 'Video' },
      { id: 'voice', icon: Mic, label: 'Voice' },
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

/* ============================
   Desktop Collapsible Rail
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
  const [isCollapsed, setIsCollapsed] = useState(true);

  if (activeTab === 'note-ix') {
    return (
      <aside className="hidden lg:flex flex-col w-[62px] items-center bg-[#0E0E12] border-r border-white/[0.06] sticky top-0 z-[100] h-screen shrink-0 py-4">
        <button
          onClick={() => onTabChange('chat')}
          className="w-9 h-9 rounded-lg hover:bg-white/[0.06] flex items-center justify-center transition-colors"
          title="Back to Chat"
          aria-label="Back to Chat"
        >
          <InixaLogo size={20} className="text-[#F4F4F6]" />
        </button>
        <button
          onClick={() => onTabChange('chat')}
          className="mt-auto w-9 h-9 rounded-lg text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.06] flex items-center justify-center transition-colors"
          title="Open Workspace Menu"
          aria-label="Open Workspace Menu"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <motion.aside
      className="hidden lg:flex flex-col h-screen sticky top-0 z-[100] shrink-0 bg-[#0E0E12] border-r border-white/[0.065] overflow-hidden"
      initial="closed"
      animate={isCollapsed ? 'closed' : 'open'}
      variants={sidebarVariants}
      transition={sidebarTransition}
      onMouseEnter={() => setIsCollapsed(false)}
      onMouseLeave={() => setIsCollapsed(true)}
    >
      {/* Brand */}
      <div className="flex items-center gap-3 h-14 px-3.5 border-b border-white/[0.06] shrink-0">
        <div className="w-8 h-8 shrink-0 flex items-center justify-center rounded-lg bg-[#6D7CFF]/12 border border-[#6D7CFF]/25">
          <InixaLogo size={18} className="text-[#A5B0FF]" />
        </div>
        <motion.span
          variants={labelVariants}
          className="text-[15px] font-semibold tracking-[-0.015em] text-[#F4F4F6] whitespace-nowrap"
        >
          Inixa
        </motion.span>
      </div>

      {/* Primary action */}
      <div className="px-2.5 pt-3 pb-2 shrink-0">
        <button
          onClick={() => {
            onNewChat();
            vibrate(25);
          }}
          title="New chat"
          className={cn(
            'flex items-center w-full h-9 rounded-lg transition-colors duration-150',
            isCollapsed
              ? 'justify-center bg-[#6D7CFF]/15 hover:bg-[#6D7CFF]/25 text-[#A5B0FF] border border-[#6D7CFF]/30'
              : 'gap-2 px-3 bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C] font-semibold shadow-[0_8px_20px_-8px_rgba(109,124,255,0.65)]'
          )}
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={2.2} />
          <motion.span
            variants={labelVariants}
            className="text-[13px] whitespace-nowrap"
          >
            New chat
          </motion.span>
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 min-h-0 overflow-y-auto hide-scrollbar px-2.5 py-2 space-y-3">
        {navGroups.map((group, groupIdx) => (
          <div
            key={group.label}
            className={cn(
              'space-y-0.5',
              isCollapsed && groupIdx > 0 && 'pt-2.5 border-t border-white/[0.06]'
            )}
          >
            {!isCollapsed && (
              <p className="px-2.5 pb-1 text-[11px] font-medium text-[#6E6E82] whitespace-nowrap">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onTabChange(item.id);
                    vibrate(15);
                  }}
                  title={isCollapsed ? item.label : undefined}
                  aria-label={item.label}
                  className={cn(
                    'relative flex items-center w-full h-9 rounded-lg transition-colors duration-150 border',
                    isCollapsed ? 'justify-center' : 'gap-2.5 px-2.5',
                    isActive
                      ? 'bg-[#6D7CFF]/12 text-[#F4F4F6] border-[#6D7CFF]/25'
                      : 'text-[#8F8FA5] hover:text-[#F4F4F6] hover:bg-white/[0.045] border-transparent'
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-bar"
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[2.5px] h-4 rounded-r-full bg-[#8491FF]"
                    />
                  )}
                  <item.icon
                    className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#A5B0FF]' : '')}
                    strokeWidth={isActive ? 2 : 1.7}
                  />
                  <motion.span
                    variants={labelVariants}
                    className={cn(
                      'text-[13px] whitespace-nowrap',
                      isActive ? 'font-medium' : 'font-normal'
                    )}
                  >
                    {item.label}
                  </motion.span>
                </button>
              );
            })}
          </div>
        ))}

        {/* Recent chats (expanded only) */}
        <AnimatePresence>
          {!isCollapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="pt-3 border-t border-white/[0.06]"
            >
              <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[#6E6E82] whitespace-nowrap">
                Recent
              </p>
              <div className="space-y-0.5 max-h-[22vh] overflow-y-auto hide-scrollbar">
                {chatSessions.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-[12px] text-[#6E6E82]">
                    No conversations yet
                  </p>
                ) : (
                  chatSessions.slice(0, 10).map((session) => (
                    <div key={session.id} className="group/item relative">
                      <button
                        onClick={() => {
                          onSelectSession?.(session.id);
                          vibrate(10);
                        }}
                        className={cn(
                          'w-full px-2.5 py-1.5 pr-7 text-[12.5px] rounded-lg text-left truncate transition-colors',
                          activeSessionId === session.id
                            ? 'bg-white/[0.07] text-[#F4F4F6]'
                            : 'text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.04]'
                        )}
                      >
                        {session.title || 'New conversation'}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession?.(session.id);
                          vibrate(25);
                        }}
                        aria-label="Delete conversation"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[#6E6E82] opacity-0 group-hover/item:opacity-100 hover:text-[#FB7185] transition-all rounded"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Account footer */}
      <div className="mt-auto border-t border-white/[0.06] px-2.5 py-2.5 shrink-0">
        <div
          className={cn(
            'flex items-center rounded-lg transition-colors',
            isCollapsed ? 'justify-center' : 'justify-between gap-2'
          )}
        >
          <button
            onClick={() => {
              onTabChange('profile');
              vibrate(15);
            }}
            title={isCollapsed ? user.name : undefined}
            className={cn(
              'flex items-center gap-2.5 min-w-0 rounded-lg py-1.5 transition-colors hover:bg-white/[0.045]',
              isCollapsed ? 'justify-center px-1.5' : 'flex-1 px-2'
            )}
          >
            <div className="w-7 h-7 rounded-md bg-[#1B1B24] border border-white/[0.09] flex items-center justify-center text-[12px] font-semibold text-[#F4F4F6] shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <motion.div
              variants={labelVariants}
              className="flex flex-col items-start min-w-0 overflow-hidden"
            >
              <span className="text-[13px] font-medium text-[#F4F4F6] truncate w-full">
                {user.name}
              </span>
              <span className="text-[11px] text-[#6E6E82] truncate w-full">
                Profile & history
              </span>
            </motion.div>
          </button>
          {!isCollapsed && (
            <button
              onClick={onOpenModelSelector}
              title="Switch model (Cmd+K)"
              aria-label="Switch model"
              className="p-2 rounded-lg text-[#6E6E82] hover:text-[#F4F4F6] hover:bg-white/[0.05] transition-colors shrink-0"
            >
              <Settings2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </motion.aside>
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
        className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm lg:hidden"
      />
      <motion.aside
        initial={{ x: '-100%' }}
        animate={{ x: 0 }}
        exit={{ x: '-100%' }}
        transition={{ type: 'tween', ease: [0.16, 1, 0.3, 1], duration: 0.22 }}
        className="fixed top-0 left-0 bottom-0 z-[200] w-[284px] bg-[#0E0E12] border-r border-white/[0.08] p-4 flex flex-col gap-4 lg:hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center">
              <InixaLogo size={18} className="text-[#A5B0FF]" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-[#F4F4F6]">
              Inixa
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="p-2 text-[#A1A1B5] hover:text-[#F4F4F6] rounded-lg hover:bg-white/[0.05] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* New chat */}
        <button
          onClick={() => {
            onNewChat();
            onClose();
          }}
          className="flex items-center justify-center gap-2 w-full h-10 bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C] rounded-lg transition-colors text-[13px] font-semibold shadow-[0_8px_20px_-8px_rgba(109,124,255,0.65)]"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} /> New chat
        </button>

        {/* Nav */}
        <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar space-y-5">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-0.5">
              <p className="px-2.5 pb-1 text-[11px] font-medium text-[#6E6E82]">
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
                      'flex items-center gap-2.5 w-full px-2.5 py-2.5 rounded-lg transition-colors text-[13.5px] border',
                      isActive
                        ? 'bg-[#6D7CFF]/12 text-[#F4F4F6] border-[#6D7CFF]/25 font-medium'
                        : 'text-[#A1A1B5] hover:bg-white/[0.045] hover:text-[#F4F4F6] border-transparent'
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

          {/* Recent sessions */}
          <div className="pt-3 border-t border-white/[0.06] space-y-1">
            <p className="px-2.5 pb-1 text-[11px] font-medium text-[#6E6E82]">
              Recent
            </p>
            {visibleSessions.length === 0 ? (
              <p className="px-2.5 py-1.5 text-[12px] text-[#6E6E82]">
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
                      'w-full px-2.5 py-2 pr-9 text-[13px] rounded-lg text-left truncate transition-colors',
                      activeSessionId === session.id
                        ? 'bg-white/[0.07] text-[#F4F4F6] font-medium'
                        : 'text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.04]'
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
                    className="absolute right-1.5 p-1.5 text-[#6E6E82] hover:text-[#FB7185] transition-colors rounded"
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
                    className="flex items-center gap-2 px-2.5 py-2 text-[12px] text-[#6E6E82] hover:text-[#FB7185] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear all history
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#FB7185]/10 border border-[#FB7185]/25">
                    <span className="text-[12px] text-[#FECDD3]">Delete all?</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setConfirmClear(false)}
                        className="text-[12px] text-[#A1A1B5] hover:text-[#F4F4F6]"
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

        {/* Profile footer */}
        <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
          <button
            onClick={() => {
              onTabChange('profile');
              onClose();
            }}
            className="flex items-center gap-2.5 min-w-0 hover:opacity-90 transition-opacity"
          >
            <div className="w-8 h-8 rounded-md bg-[#1B1B24] border border-white/[0.09] flex items-center justify-center text-[12px] font-semibold text-[#F4F4F6] shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex flex-col items-start min-w-0">
              <span className="text-[13px] font-medium text-[#F4F4F6] truncate">
                {user.name}
              </span>
              <span className="text-[11px] text-[#6E6E82]">Profile & history</span>
            </div>
          </button>
          <button
            onClick={() => {
              onOpenModelSelector();
              onClose();
            }}
            aria-label="Switch model"
            className="p-2 rounded-lg text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.05] transition-colors"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </motion.aside>
    </>
  );
}
