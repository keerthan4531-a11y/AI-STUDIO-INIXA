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

export const BoltStyleChatInput = React.forwardRef(
  (props: BoltStyleChatInputProps, ref: React.Ref<HTMLTextAreaElement>) => {
    const {
      onSend = () => {},
      isLoading = false,
      placeholder = 'Ask anything...',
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
    const input = value !== undefined ? value : internalInput;
    const setInput = onValueChange !== undefined ? onValueChange : setInternalInput;

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const voiceMenuRef = useRef<HTMLDivElement>(null);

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
        <div className="surface-refractive iris-ring rounded-2xl transition-all duration-150">
          {/* Textarea */}
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isListening ? 'Listening... speak now' : placeholder}
              className={cn(
                'w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#F4F4F6] placeholder:text-[#6E6E82] px-4 pt-4 pb-2 focus:outline-none min-h-[60px] max-h-[196px]',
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
          <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
            {/* Left controls */}
            <div className="flex items-center gap-1 flex-wrap min-w-0">
              <button
                type="button"
                onClick={onFileUploadClick}
                className="flex items-center justify-center w-8 h-8 rounded-lg text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.06] transition-colors"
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
                    ? 'bg-[#6D7CFF]/15 text-[#A5B0FF] border border-[#6D7CFF]/30'
                    : 'text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
                )}
                title="Toggle web search"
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
                    ? 'bg-[#6D7CFF]/15 text-[#A5B0FF] border border-[#6D7CFF]/30'
                    : 'text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
                )}
                title="Toggle step-by-step reasoning"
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
                    ? 'bg-[#6D7CFF]/15 text-[#A5B0FF] border border-[#6D7CFF]/30'
                    : 'text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.05] border border-transparent'
                )}
                title="Autonomous Agent Mode"
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Agent</span>
              </button>

              <div className="hidden sm:block h-4 w-px bg-white/[0.08] mx-1" />

              <button
                type="button"
                onClick={onModelSelectorClick}
                className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12.5px] font-medium text-[#C8C8DA] hover:text-[#F4F4F6] hover:bg-white/[0.05] transition-colors max-w-[195px]"
                title="Switch model (Cmd+K)"
              >
                <span className="truncate">{shortModelName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#6E6E82] shrink-0" />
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
