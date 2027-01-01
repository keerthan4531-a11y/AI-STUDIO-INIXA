'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Paperclip,
  Globe,
  BrainCog,
  ChevronDown,
  ArrowUp,
  Square,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Check,
  Zap,
  AudioLines,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../common/GlassCard';

export const VOICE_OPTIONS = [
  { id: 'nova', name: 'Nova', desc: 'Soft female voice (Tamil & English)', gender: 'Female' },
  { id: 'alloy', name: 'Alloy', desc: 'Neutral, balanced & versatile', gender: 'Neutral' },
  { id: 'echo', name: 'Echo', desc: 'Warm, calm & natural male', gender: 'Male' },
  { id: 'shimmer', name: 'Shimmer', desc: 'Bright, energetic & clear female', gender: 'Female' },
  { id: 'onyx', name: 'Onyx', desc: 'Deep, resonant & authoritative male', gender: 'Male' },
  { id: 'coral', name: 'Coral', desc: 'Warm, cheerful & engaging', gender: 'Female' },
  { id: 'verse', name: 'Verse', desc: 'Dynamic, expressive & articulate', gender: 'Neutral' },
  { id: 'sage', name: 'Sage', desc: 'Calm, thoughtful & intellectual', gender: 'Female' },
  { id: 'fable', name: 'Fable', desc: 'Warm, expressive storyteller', gender: 'Male' },
  { id: 'calm', name: 'Calm', desc: 'Gentle, soothing & empathetic', gender: 'Neutral' },
];

interface BoltStyleChatInputProps {
  onSend?: (message: string, files?: File[]) => void;
  isLoading?: boolean;
  placeholder?: string;
  className?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  showSearch?: boolean;
  showThink?: boolean;
  showCanvas?: boolean;
  showAgent?: boolean;
  onToggleSearch?: () => void;
  onToggleThink?: () => void;
  onToggleCanvas?: () => void;
  onToggleAgent?: () => void;
  onFileUploadClick?: () => void;
  currentModelName?: string;
  onModelSelectorClick?: () => void;
  isVoiceActive?: boolean;
  onToggleVoice?: () => void;
  isListening?: boolean;
  onToggleMic?: () => void;
  selectedVoice?: string;
  onSelectVoice?: (voice: string) => void;
  isSpeaking?: boolean;
  onStopSpeaking?: () => void;
}

interface SlashCommand {
  id: string;
  cmd: string;
  label: string;
  desc: string;
  action: 'toggle-search' | 'toggle-think' | 'toggle-agent' | 'insert';
  insertText?: string;
}

const SLASH_COMMANDS: SlashCommand[] = [
  { id: 'search', cmd: '/search', label: 'Web search', desc: 'Ground answer with live sources', action: 'toggle-search' },
  { id: 'think', cmd: '/think', label: 'Deep think', desc: 'Enable step-by-step reasoning', action: 'toggle-think' },
  { id: 'agent', cmd: '/agent', label: 'Agent mode', desc: 'Run multi-step autonomous tasks', action: 'toggle-agent' },
  { id: 'code', cmd: '/code', label: 'Code architect', desc: 'Draft clean production code', action: 'insert', insertText: 'Design and write production-ready code for: ' },
  { id: 'summarize', cmd: '/summarize', label: 'Summarize & map', desc: 'Key points + Mermaid mind map', action: 'insert', insertText: 'Summarize this text into key takeaways and a Mermaid mind map:\n\n' },
  { id: 'explain', cmd: '/explain', label: 'Explain simply', desc: 'Clear analogies without jargon', action: 'insert', insertText: 'Explain this concept clearly using simple analogies: ' },
];

export const BoltStyleChatInput = React.forwardRef(
  (props: BoltStyleChatInputProps, ref: React.Ref<HTMLTextAreaElement>) => {
    const {
      onSend = () => {},
      isLoading = false,
      placeholder = 'Ask anything, or type / for commands...',
      className,
      value,
      onValueChange,
      showSearch,
      showThink,
      showAgent,
      onToggleSearch,
      onToggleThink,
      onToggleAgent,
      onFileUploadClick,
      currentModelName = 'Select model',
      onModelSelectorClick,
      isVoiceActive = false,
      onToggleVoice,
      isListening = false,
      onToggleMic,
      selectedVoice = 'nova',
      onSelectVoice,
      isSpeaking = false,
      onStopSpeaking,
    } = props;

    const [internalInput, setInternalInput] = useState('');
    const [showVoiceMenu, setShowVoiceMenu] = useState(false);
    const [slashIndex, setSlashIndex] = useState(0);
    const input = value !== undefined ? value : internalInput;
    const setInput = onValueChange !== undefined ? onValueChange : setInternalInput;

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const voiceMenuRef = useRef<HTMLDivElement>(null);

    const isSlashOpen = input.startsWith('/') && !input.includes(' ') && !input.includes('\n');
    const slashQuery = isSlashOpen ? input.slice(1).toLowerCase() : '';
    const filteredSlashCommands = isSlashOpen
      ? SLASH_COMMANDS.filter(
          (c) =>
            c.cmd.slice(1).includes(slashQuery) ||
            c.label.toLowerCase().includes(slashQuery)
        )
      : [];

    const executeSlashCommand = (command: SlashCommand) => {
      if (command.action === 'toggle-search') {
        onToggleSearch?.();
        setInput('');
      } else if (command.action === 'toggle-think') {
        onToggleThink?.();
        setInput('');
      } else if (command.action === 'toggle-agent') {
        onToggleAgent?.();
        setInput('');
      } else if (command.insertText) {
        setInput(command.insertText);
      }
      setSlashIndex(0);
      textareaRef.current?.focus();
    };

    useEffect(() => {
      if (typeof ref === 'function') ref(textareaRef.current);
      else if (ref) (ref as React.MutableRefObject<HTMLTextAreaElement | null>).current = textareaRef.current;
    }, [ref]);

    useEffect(() => {
      const textarea = textareaRef.current;
      if (textarea) {
        textarea.style.height = 'auto';
        textarea.style.height = `${Math.min(textarea.scrollHeight, 196)}px`;
      }
    }, [input]);

    useEffect(() => {
      const handleOutsideClick = (e: MouseEvent) => {
        if (voiceMenuRef.current && !voiceMenuRef.current.contains(e.target as Node)) {
          setShowVoiceMenu(false);
        }
      };
      if (showVoiceMenu) {
        document.addEventListener('mousedown', handleOutsideClick);
      }
      return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [showVoiceMenu]);

    const handleSubmit = () => {
      if (input.trim() && !isLoading) {
        onSend(input);
        setInput('');
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (isSlashOpen && filteredSlashCommands.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSlashIndex((prev) => (prev + 1) % filteredSlashCommands.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSlashIndex((prev) => (prev - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          executeSlashCommand(filteredSlashCommands[slashIndex] || filteredSlashCommands[0]);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setInput('');
          return;
        }
      }

      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    };

    const currentVoiceObj =
      VOICE_OPTIONS.find((v) => v.id === selectedVoice) || VOICE_OPTIONS[0];
    const shortModelName = currentModelName.split(' (')[0];

    return (
      <div className={cn('relative w-full max-w-3xl mx-auto', className)}>
        {/* Slash command menu */}
        <AnimatePresence>
          {isSlashOpen && filteredSlashCommands.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.99 }}
              transition={{ duration: 0.13 }}
              className="absolute bottom-full left-0 right-0 mb-2 surface-refractive rounded-xl p-1.5 z-50 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]"
            >
              <div className="px-2.5 py-1 text-[11px] font-medium text-[#6E6E82]">
                Quick commands
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-0.5">
                {filteredSlashCommands.map((cmd, idx) => {
                  const isHighlighted = idx === slashIndex;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onMouseEnter={() => setSlashIndex(idx)}
                      onClick={() => executeSlashCommand(cmd)}
                      className={cn(
                        'flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left transition-colors',
                        isHighlighted
                          ? 'bg-[#6D7CFF]/15 text-[#F4F4F6]'
                          : 'text-[#C8C8DA] hover:bg-white/[0.04]'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12px] text-[#96A0FF]">{cmd.cmd}</span>
                          <span className="text-[12.5px] font-medium truncate">{cmd.label}</span>
                        </div>
                        <div className="text-[11px] text-[#6E6E82] truncate mt-0.5">{cmd.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative bg-[#111117]/95 border border-white/[0.09] hover:border-white/[0.14] focus-within:border-[#6D7CFF]/55 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_26px_64px_-28px_rgba(0,0,0,0.92)] backdrop-blur-xl transition-all duration-150">
          {/* Textarea */}
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setSlashIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder={isListening ? 'Listening... speak now' : placeholder}
              className={cn(
                'w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#F4F4F6] placeholder:text-[#66667A] px-4 sm:px-5 pt-4 pb-2.5 focus:outline-none min-h-[64px] max-h-[196px]',
                isListening && 'placeholder:text-[#8491FF]'
              )}
              rows={1}
            />

            {isSpeaking && (
              <div className="absolute top-3 right-3 flex items-center gap-2 bg-[#0E0E12] border border-[#6D7CFF]/30 px-2.5 py-1 rounded-lg text-[12px] text-[#E2E2EC]">
                <Volume2 className="w-3.5 h-3.5 text-[#8491FF]" />
                <span className="whitespace-nowrap">Speaking · {currentVoiceObj.name}</span>
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="text-[#A1A1B5] hover:text-[#F4F4F6] p-0.5"
                  title="Stop speaking"
                  aria-label="Stop speaking"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Toolbar */}
          <div className="flex items-center justify-between gap-2 px-2.5 sm:px-3 pb-2.5 pt-1 border-t border-white/[0.045]">
            {/* Left controls */}
            <div className="flex items-center gap-1 flex-wrap min-w-0">
              <button
                type="button"
                onClick={onFileUploadClick}
                className="flex items-center justify-center w-8 h-8 rounded-lg text-[#9A9AB0] hover:text-[#F4F4F6] hover:bg-white/[0.06] transition-colors"
                title="Attach files"
                aria-label="Attach files"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleSearch}
                className={cn(
                  'h-8 rounded-lg flex items-center gap-1.5 px-2.5 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0',
                  showSearch
                    ? 'bg-[#6D7CFF]/15 text-[#A5B0FF] border border-[#6D7CFF]/35'
                    : 'text-[#9A9AB0] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
                )}
                title="Toggle web search (/search)"
              >
                <Globe className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Search</span>
              </button>

              <button
                type="button"
                onClick={onToggleThink}
                className={cn(
                  'h-8 rounded-lg flex items-center gap-1.5 px-2.5 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0',
                  showThink
                    ? 'bg-[#6D7CFF]/15 text-[#A5B0FF] border border-[#6D7CFF]/35'
                    : 'text-[#9A9AB0] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
                )}
                title="Toggle step-by-step reasoning (/think)"
              >
                <BrainCog className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Think</span>
              </button>

              <button
                type="button"
                onClick={onToggleAgent}
                className={cn(
                  'h-8 rounded-lg flex items-center gap-1.5 px-2.5 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0',
                  showAgent
                    ? 'bg-[#6D7CFF]/15 text-[#A5B0FF] border border-[#6D7CFF]/35'
                    : 'text-[#9A9AB0] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
                )}
                title="Autonomous Agent Mode (/agent)"
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Agent</span>
              </button>

              <div className="hidden sm:block h-4 w-px bg-white/[0.08] mx-1" />

              <button
                type="button"
                onClick={onModelSelectorClick}
                className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12.5px] font-medium text-[#D6D6E4] hover:text-white hover:bg-white/[0.05] transition-colors max-w-[235px]"
                title="Switch model (Cmd+K)"
              >
                <span className="truncate">{shortModelName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#6E6E82] shrink-0" />
                <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] font-mono text-[10px] text-[#7A7A90] ml-0.5">
                  ⌘K
                </kbd>
              </button>
            </div>

            {/* Right controls */}
            <div className="flex items-center gap-1 shrink-0 relative">
              <div className="relative" ref={voiceMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowVoiceMenu((prev) => !prev)}
                  className={cn(
                    'flex items-center gap-1 h-8 px-2 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap',
                    showVoiceMenu
                      ? 'bg-[#6D7CFF]/15 text-[#A5B0FF]'
                      : 'text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.05]'
                  )}
                  title="Select reply voice"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{currentVoiceObj.name}</span>
                </button>

                <AnimatePresence>
                  {showVoiceMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.14 }}
                      className="absolute bottom-10 right-0 w-60 surface-refractive rounded-xl p-1.5 z-50"
                    >
                      <div className="px-2.5 py-1.5 text-[12px] font-medium text-[#6E6E82] border-b border-white/[0.07] mb-1">
                        Speech voice
                      </div>
                      <div className="max-h-56 overflow-y-auto space-y-0.5 hide-scrollbar">
                        {VOICE_OPTIONS.map((v) => {
                          const isSelected = selectedVoice === v.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => {
                                onSelectVoice?.(v.id);
                                setShowVoiceMenu(false);
                              }}
                              className={cn(
                                'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors',
                                isSelected
                                  ? 'bg-[#6D7CFF]/15 text-[#F4F4F6]'
                                  : 'text-[#C8C8DA] hover:bg-white/[0.05]'
                              )}
                            >
                              <div className="min-w-0">
                                <div className="text-[13px] font-medium">{v.name}</div>
                                <div className="text-[11px] text-[#6E6E82] truncate">
                                  {v.desc}
                                </div>
                              </div>
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-[#8491FF] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button
                type="button"
                onClick={onToggleMic}
                className={cn(
                  'flex items-center justify-center w-8 h-8 rounded-lg transition-colors',
                  isListening
                    ? 'bg-[#FB7185]/15 text-[#FB7185] border border-[#FB7185]/35'
                    : 'text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.06]'
                )}
                title={isListening ? 'Stop dictation' : 'Voice dictation'}
                aria-label={isListening ? 'Stop dictation' : 'Voice dictation'}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              {input.trim() ? (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isLoading}
                  className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C] transition-colors disabled:opacity-40 shadow-[0_6px_18px_-6px_rgba(109,124,255,0.6)]"
                  title="Send message"
                  aria-label="Send message"
                >
                  {isLoading ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <ArrowUp className="w-4 h-4" strokeWidth={2.4} />
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onToggleVoice}
                  className={cn(
                    'flex items-center justify-center w-8 h-8 rounded-lg transition-colors',
                    isVoiceActive
                      ? 'bg-[#6D7CFF] text-[#09090C]'
                      : 'bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F6]'
                  )}
                  title={isVoiceActive ? 'Stop voice conversation' : 'Start voice conversation'}
                  aria-label={isVoiceActive ? 'Stop voice conversation' : 'Start voice conversation'}
                >
                  <AudioLines className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }
);

BoltStyleChatInput.displayName = 'BoltStyleChatInput';
