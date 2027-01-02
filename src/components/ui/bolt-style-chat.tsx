'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Paperclip,
  Globe,
  BrainCog,
  ArrowUp,
  Square,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Check,
  Zap,
  AudioLines,
  ChevronDown,
  X,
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
      placeholder = 'Ask anything, or press / for commands…',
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
    const [voiceBarOpen, setVoiceBarOpen] = useState(false);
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
    const isVoiceExpanded = voiceBarOpen || isListening || isVoiceActive;

    return (
      <div className={cn('relative w-full max-w-3xl mx-auto', className)}>
        {/* Slash command menu */}
        <AnimatePresence>
          {isSlashOpen && filteredSlashCommands.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.99 }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="absolute bottom-full left-0 right-0 mb-2.5 bg-[#14161D]/95 border border-white/[0.08] backdrop-blur-2xl rounded-2xl p-1.5 z-50 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]"
            >
              <div className="px-2.5 py-1 text-[11px] font-medium text-[#8E95A5]">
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
                        'flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left transition-colors',
                        isHighlighted
                          ? 'bg-[#6D7CFF]/16 text-[#EAEAEA]'
                          : 'text-[#B6BCC8] hover:bg-white/[0.04]'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12px] text-[#96A0FF]">{cmd.cmd}</span>
                          <span className="text-[12.5px] font-medium truncate">{cmd.label}</span>
                        </div>
                        <div className="text-[11px] text-[#8E95A5] truncate mt-0.5">{cmd.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Liquid Glass Composer Shell */}
        <div className="relative liquid-glass composer-focus rounded-[20px] sm:rounded-[22px] transition-all duration-200">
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
              placeholder={isListening ? 'Listening… speak now' : placeholder}
              className={cn(
                'w-full resize-none bg-transparent text-[16px] sm:text-[15px] leading-relaxed text-[#EAEAEA] placeholder:text-[#8E95A5]/75 px-4 sm:px-5 pt-3.5 sm:pt-4 pb-2 focus:outline-none min-h-[54px] sm:min-h-[64px] max-h-[196px]',
                isListening && 'placeholder:text-[#96A0FF]'
              )}
              rows={1}
            />

            {isSpeaking && (
              <div className="absolute top-3 right-3 flex items-center gap-2 bg-[#1B1E28] px-2.5 py-1 rounded-full text-[12px] text-[#EAEAEA]">
                <Volume2 className="w-3.5 h-3.5 text-[#8491FF]" />
                <span className="whitespace-nowrap">Speaking · {currentVoiceObj.name}</span>
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="text-[#8E95A5] hover:text-[#EAEAEA] p-0.5"
                  title="Stop speaking"
                  aria-label="Stop speaking"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Expandable Live Voice Bar (merged Voice selector + Mic + Waveform) */}
          <AnimatePresence>
            {isVoiceExpanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="overflow-hidden"
              >
                <div className="mx-3 mb-2 px-3 py-2 rounded-xl bg-[#1B1E28]/85 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onToggleMic}
                      className={cn(
                        'h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-[12px] font-medium transition-colors',
                        isListening
                          ? 'bg-[#FB7185]/20 text-[#FECDD3]'
                          : 'bg-white/[0.06] text-[#EAEAEA] hover:bg-white/[0.11]'
                      )}
                    >
                      {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      {isListening ? 'Stop dictation' : 'Dictate'}
                    </button>

                    <div className="relative" ref={voiceMenuRef}>
                      <button
                        type="button"
                        onClick={() => setShowVoiceMenu((prev) => !prev)}
                        className="h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-[12px] font-medium bg-white/[0.05] hover:bg-white/[0.1] text-[#EAEAEA] transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#8E95A5]" />
                        <span>{currentVoiceObj.name}</span>
                        <ChevronDown className="w-3 h-3 text-[#8E95A5]" />
                      </button>

                      <AnimatePresence>
                        {showVoiceMenu && (
                          <motion.div
                            initial={{ opacity: 0, y: 6, scale: 0.97 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 6, scale: 0.97 }}
                            transition={{ duration: 0.13 }}
                            className="absolute bottom-9 left-0 w-60 bg-[#1B1E28] border border-white/[0.09] rounded-xl p-1.5 z-50 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.9)]"
                          >
                            <div className="px-2.5 py-1 text-[11px] font-medium text-[#8E95A5]">
                              Speech voice
                            </div>
                            <div className="max-h-52 overflow-y-auto space-y-0.5 hide-scrollbar">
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
                                        ? 'bg-[#6D7CFF]/16 text-[#EAEAEA]'
                                        : 'text-[#B6BCC8] hover:bg-white/[0.06]'
                                    )}
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[12.5px] font-medium">{v.name}</div>
                                      <div className="text-[11px] text-[#8E95A5] truncate">{v.desc}</div>
                                    </div>
                                    {isSelected && <Check className="w-3.5 h-3.5 text-[#8491FF] shrink-0" />}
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
                      onClick={onToggleVoice}
                      className={cn(
                        'h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-[12px] font-medium transition-colors',
                        isVoiceActive
                          ? 'bg-[#6D7CFF] text-[#0B0C10]'
                          : 'bg-[#6D7CFF]/15 text-[#C5CDFF] hover:bg-[#6D7CFF]/25'
                      )}
                    >
                      <AudioLines className="w-3.5 h-3.5" />
                      {isVoiceActive ? 'End live voice' : 'Start live voice'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setVoiceBarOpen(false);
                      setShowVoiceMenu(false);
                      if (isListening) onToggleMic?.();
                      if (isVoiceActive) onToggleVoice?.();
                    }}
                    aria-label="Close voice bar"
                    className="p-1 rounded-md text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.06] transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Decluttered Toolbar */}
          <div className="flex items-center justify-between gap-2 px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-1">
            {/* Left controls: Attach + Smart Mode Pills (single-line scrollable on narrow phones) */}
            <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap overflow-x-auto hide-scrollbar min-w-0">
              <button
                type="button"
                onClick={onFileUploadClick}
                className="flex items-center justify-center w-8 h-8 rounded-full text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.07] transition-colors shrink-0"
                title="Attach files"
                aria-label="Attach files"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleSearch}
                aria-pressed={Boolean(showSearch)}
                className={cn(
                  'h-8 rounded-full flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 text-[11.5px] sm:text-[12px] font-medium transition-all whitespace-nowrap shrink-0',
                  showSearch
                    ? 'bg-[#6D7CFF]/18 text-[#C9D0FF] shadow-[0_0_18px_-4px_rgba(109,124,255,0.55),inset_0_1px_0_rgba(255,255,255,0.14)]'
                    : 'bg-white/[0.03] text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.065]'
                )}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Search</span>
              </button>

              <button
                type="button"
                onClick={onToggleThink}
                aria-pressed={Boolean(showThink)}
                className={cn(
                  'h-8 rounded-full flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 text-[11.5px] sm:text-[12px] font-medium transition-all whitespace-nowrap shrink-0',
                  showThink
                    ? 'bg-[#6D7CFF]/18 text-[#C9D0FF] shadow-[0_0_18px_-4px_rgba(109,124,255,0.55),inset_0_1px_0_rgba(255,255,255,0.14)]'
                    : 'bg-white/[0.03] text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.065]'
                )}
              >
                <BrainCog className="w-3.5 h-3.5" />
                <span>Think</span>
              </button>

              <button
                type="button"
                onClick={onToggleAgent}
                aria-pressed={Boolean(showAgent)}
                className={cn(
                  'h-8 rounded-full flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 text-[11.5px] sm:text-[12px] font-medium transition-all whitespace-nowrap shrink-0',
                  showAgent
                    ? 'bg-[#6D7CFF]/20 text-[#D0D6FF] shadow-[0_0_20px_-4px_rgba(109,124,255,0.6),inset_0_1px_0_rgba(255,255,255,0.16)]'
                    : 'bg-white/[0.03] text-[#8E95A5] hover:text-[#EAEAEA] hover:bg-white/[0.065]'
                )}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Agent</span>
              </button>
            </div>

            {/* Right controls: Single unified Voice Mode button OR Send button */}
            <div className="flex items-center gap-1.5 shrink-0">
              {input.trim() ? (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={handleSubmit}
                  disabled={isLoading}
                  className="flex items-center justify-center w-9 h-9 rounded-full bg-[#6D7CFF] hover:bg-[#8491FF] text-[#0B0C10] transition-colors disabled:opacity-40 shadow-[0_8px_22px_-6px_rgba(109,124,255,0.75)]"
                  title="Send message"
                  aria-label="Send message"
                >
                  {isLoading ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <ArrowUp className="w-4 h-4" strokeWidth={2.5} />
                  )}
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setVoiceBarOpen((prev) => !prev)}
                  className={cn(
                    'flex items-center gap-1.5 h-9 px-3 rounded-full text-[12px] font-medium transition-all',
                    isVoiceExpanded
                      ? 'bg-[#6D7CFF] text-[#0B0C10] shadow-[0_8px_22px_-6px_rgba(109,124,255,0.75)]'
                      : 'bg-[#1B1E28] hover:bg-[#222634] text-[#EAEAEA] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                  )}
                  title="Voice Mode"
                  aria-label="Voice Mode"
                >
                  <AudioLines className="w-4 h-4" />
                  <span className="hidden sm:inline">Voice</span>
                </motion.button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }
);

BoltStyleChatInput.displayName = 'BoltStyleChatInput';
