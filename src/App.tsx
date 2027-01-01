"use client";
import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X, ChevronDown } from 'lucide-react';
import { ChatInterface } from './features/chat/ChatInterface';
import { VideoGenerator, ImageGenerator } from './features/media/Generators';
import { ProfileScreen } from './features/auth/ProfileScreen';
import { AboutScreen } from './components/layout/AboutScreen';
import { AuthScreen, type UserData } from './features/auth/AuthScreen';
import { ModelSelector } from './features/chat/ModelSelector';
import { DesktopSidebar, MobileSidebar, type TabType } from './components/layout/Sidebar';
import { InixaLogo } from './components/common/Logos';
import { vibrate } from './utils/helpers';
import { getSelectedModel, setSelectedModel } from './services/aiEngine';
import { DeveloperConsole } from './features/console/DeveloperConsole';
import VoiceAssistant from './features/media/VoiceAssistant';
import { DeepResearchAgent } from './features/agents/DeepResearchAgent';
import { NoteIXLayout } from './features/note-ix/NoteIXLayout';
import { DualLLMChat } from './features/chat/DualLLMChat';

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: number;
  type?: 'chat' | 'pdf';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('chat');
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [currentModel, setCurrentModel] = useState(getSelectedModel());
  const [user, setUser] = useState<UserData | null>(() => {
    try {
      const saved = localStorage.getItem('inixa_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.name) return parsed;
      }
    } catch {}
    return null;
  });

  const [showSidebar, setShowSidebar] = useState(false);
  const [chatKey, setChatKey] = useState(0);

  const [chatSessions, setChatSessions] = useState<ChatSession[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('inixa_chat_sessions') || '[]');
    } catch {
      return [];
    }
  });
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    try {
      const s = localStorage.getItem('inixa_chat_sessions');
      if (s) {
        const p = JSON.parse(s);
        if (p.length > 0) return p[0].id;
      }
    } catch {}
    return null;
  });

  // Global Cmd+K / Ctrl+K shortcut to switch models quickly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (user) setShowModelSelector((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user]);

  const toggleSidebar = () => {
    vibrate(30);
    setShowSidebar((prev) => !prev);
  };

  const handleNewChat = () => {
    vibrate(40);
    const newId = Date.now().toString();
    const sessionType: 'chat' | 'pdf' = activeTab === 'pdf' ? 'pdf' : 'chat';
    const newSession: ChatSession = {
      id: newId,
      title: 'New conversation',
      updatedAt: Date.now(),
      type: sessionType,
    };
    const updated = [newSession, ...chatSessions];
    setChatSessions(updated);
    localStorage.setItem('inixa_chat_sessions', JSON.stringify(updated));
    setActiveSessionId(newId);
    setChatKey((prev) => prev + 1);
    setShowSidebar(false);
  };

  const handleDeleteSession = (id: string) => {
    vibrate(60);
    const updated = chatSessions.filter((s) => s.id !== id);
    setChatSessions(updated);
    localStorage.setItem('inixa_chat_sessions', JSON.stringify(updated));
    localStorage.removeItem(`inixa_chat_${id}`);

    if (activeSessionId === id) {
      setActiveSessionId(null);
      setChatKey((prev) => prev + 1);
    }
  };

  const handleSelectSession = (id: string) => {
    vibrate(25);
    const session = chatSessions.find((s) => s.id === id);
    setActiveTab(session?.type === 'pdf' ? 'pdf' : 'chat');
    setActiveSessionId(id);
    setChatKey((prev) => prev + 1);
    setShowSidebar(false);
  };

  const handleLogin = (data: UserData) => {
    localStorage.setItem('inixa_user', JSON.stringify(data));
    setUser(data);
    vibrate(40);
  };
  const handleLogout = () => {
    localStorage.removeItem('inixa_user');
    setUser(null);
    vibrate(60);
  };
  const handleTabChange = (t: TabType) => {
    vibrate(20);
    if (activeTab !== t && (t === 'chat' || t === 'pdf')) {
      setActiveSessionId(null);
      setChatKey((prev) => prev + 1);
    }
    setActiveTab(t);
  };

  const sidebarProps = {
    user: user!,
    activeTab,
    onTabChange: handleTabChange,
    onNewChat: handleNewChat,
    onSelectSession: handleSelectSession,
    onDeleteSession: handleDeleteSession,
    chatSessions,
    activeSessionId,
    onOpenModelSelector: () => setShowModelSelector(true),
    chatKey,
    setChatKey,
  };

  return (
    <div className="h-[100dvh] bg-[#09090C] text-[#F4F4F6] flex relative overflow-hidden font-sans">
      {/* Subtle ambient iris spotlight */}
      <div className="pointer-events-none fixed inset-0 aurora-spotlight opacity-70" aria-hidden="true" />

      {/* Desktop Sidebar */}
      {user && <DesktopSidebar {...sidebarProps} />}

      <div className="flex-1 flex flex-col min-w-0 relative h-[100dvh] bg-transparent z-10">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-50 flex items-center justify-between h-14 px-4 bg-[#09090C]/85 backdrop-blur-xl border-b border-white/[0.065] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {user && (
              <button
                onClick={toggleSidebar}
                aria-label="Toggle menu"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.06] transition-colors shrink-0"
              >
                {showSidebar ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            )}
            <InixaLogo size={19} className="text-[#A5B0FF] shrink-0" />
            <span className="text-[15px] font-semibold tracking-tight text-[#F4F4F6] whitespace-nowrap">
              Inixa
            </span>
          </div>
          {user && (
            <button
              onClick={() => setShowModelSelector(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#15151B] border border-white/[0.09] text-[12px] font-medium text-[#C8C8DA] hover:text-[#F4F4F6] transition-colors max-w-[165px]"
            >
              <span className="truncate">{currentModel.label.split(' (')[0]}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6E6E82] shrink-0" />
            </button>
          )}
        </header>

        {/* Main Content */}
        <main
          className={`relative flex-1 flex flex-col h-full hide-scrollbar ${
            activeTab === 'note-ix' ? 'overflow-hidden' : 'overflow-y-auto'
          }`}
        >
          {!user ? (
            <AuthScreen onLogin={handleLogin} />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 flex flex-col h-full min-h-full w-full"
              >
                {activeTab === 'chat' && (
                  <ChatInterface
                    key={`chat-${chatKey}`}
                    isCodex={false}
                    sessionId={activeSessionId}
                    onUpdateSessionTitle={(title) => {
                      let updated = [...chatSessions];
                      if (activeSessionId) {
                        if (!updated.find((s) => s.id === activeSessionId)) {
                          updated.unshift({
                            id: activeSessionId,
                            title,
                            updatedAt: Date.now(),
                            type: 'chat',
                          });
                        } else {
                          updated = updated.map((s) =>
                            s.id === activeSessionId
                              ? { ...s, title, updatedAt: Date.now(), type: 'chat' }
                              : s
                          );
                        }
                      } else {
                        const newId = Date.now().toString();
                        const oldMsgs = localStorage.getItem('inixa_chat_messages');
                        if (oldMsgs) localStorage.setItem(`inixa_chat_${newId}`, oldMsgs);
                        updated.unshift({
                          id: newId,
                          title,
                          updatedAt: Date.now(),
                          type: 'chat',
                        });
                        setActiveSessionId(newId);
                      }
                      setChatSessions(updated);
                      localStorage.setItem('inixa_chat_sessions', JSON.stringify(updated));
                    }}
                    userName={user?.name}
                    currentModel={currentModel}
                    setShowModelSelector={setShowModelSelector}
                  />
                )}
                {activeTab === 'codex' && (
                  <ChatInterface
                    key={`codex-${chatKey}`}
                    isCodex={true}
                    userName={user?.name}
                    currentModel={currentModel}
                    setShowModelSelector={setShowModelSelector}
                  />
                )}
                {activeTab === 'pdf' && (
                  <ChatInterface
                    key={`pdf-${chatKey}`}
                    isCodex={false}
                    isPdfMode={true}
                    sessionId={activeSessionId}
                    onUpdateSessionTitle={(title) => {
                      let updated = [...chatSessions];
                      if (activeSessionId) {
                        if (!updated.find((s) => s.id === activeSessionId)) {
                          updated.unshift({
                            id: activeSessionId,
                            title,
                            updatedAt: Date.now(),
                            type: 'pdf',
                          });
                        } else {
                          updated = updated.map((s) =>
                            s.id === activeSessionId
                              ? { ...s, title, updatedAt: Date.now(), type: 'pdf' }
                              : s
                          );
                        }
                      } else {
                        const newId = Date.now().toString();
                        updated.unshift({
                          id: newId,
                          title,
                          updatedAt: Date.now(),
                          type: 'pdf',
                        });
                        setActiveSessionId(newId);
                      }
                      setChatSessions(updated);
                      localStorage.setItem('inixa_chat_sessions', JSON.stringify(updated));
                    }}
                    userName={user?.name}
                    currentModel={currentModel}
                    setShowModelSelector={setShowModelSelector}
                  />
                )}
                {activeTab === 'note-ix' && (
                  <NoteIXLayout
                    currentModel={currentModel}
                    setShowModelSelector={setShowModelSelector}
                  />
                )}
                {activeTab === 'image' && <ImageGenerator />}
                {activeTab === 'video' && <VideoGenerator />}
                {activeTab === 'profile' && (
                  <ProfileScreen user={user} onLogout={handleLogout} />
                )}
                {activeTab === 'about' && <AboutScreen />}
                {activeTab === 'api' && <DeveloperConsole />}
                {activeTab === 'voice' && <VoiceAssistant currentModel={currentModel} />}
                {activeTab === 'deep-research' && (
                  <DeepResearchAgent
                    currentModel={currentModel}
                    setShowModelSelector={setShowModelSelector}
                  />
                )}
                {activeTab === 'arena' && (
                  <DualLLMChat
                    currentModel={currentModel}
                    setShowModelSelector={setShowModelSelector}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Model Selector Modal */}
      <AnimatePresence>
        {showModelSelector && (
          <ModelSelector
            currentModel={currentModel}
            onSelect={(m) => {
              setSelectedModel(m.id);
              setCurrentModel(m);
              setShowModelSelector(false);
            }}
            onClose={() => setShowModelSelector(false)}
          />
        )}
      </AnimatePresence>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {user && showSidebar && (
          <MobileSidebar {...sidebarProps} onClose={() => setShowSidebar(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
