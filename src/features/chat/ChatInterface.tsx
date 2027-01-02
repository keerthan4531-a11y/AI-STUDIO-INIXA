"use client";
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ArrowDown, Plus, X, Copy, Check, RefreshCw, Paintbrush, Brain, Code, Sparkles, Coffee, FileText, Image as ImageIcon, Wand2, Settings, BookOpen, TrendingUp, Volume2, VolumeX, Mic, AlertCircle, Zap, PanelRight, Command } from 'lucide-react';
import { cn } from '../../components/common/GlassCard';
import { ModelProviderLogo } from '../../components/common/Logos';
import { MessageContent } from './MessageContent';
import { TypingCursor } from '../../components/common/StreamingText';
import { DeepThinkPanel, DeepThinkToggle, isDeepThinkModel } from './DeepThinkPanel';
import { WebSearchPanel, WebSearchToggle, type SearchSource } from './WebSearchPanel';
import { extractTextFromDoc, chunkText, findRelevantChunks } from '../../utils/docReader';
import { ContextMenu, getMessageContextItems, useContextMenu } from '../../components/common/ContextMenu';
import { vibrate } from '../../utils/helpers';
import { aiChat, aiWebSearch, type AIModel } from '../../services/aiEngine';
import { ArtifactsPreview } from '../../components/common/ArtifactsPreview';
import { DataChartAgent } from '../agents/DataChartAgent';
import { QuickStarterShelf } from './StudentToolkit';
import { BoltStyleChatInput } from '../../components/ui/bolt-style-chat';
import { ThinkingAuraBar } from '../agents/AgentMotionStates';
import { AgentTimeline } from '../agents/AgentTimeline';
import { AgentStep, AgentArtifact } from '@/lib/mcp/types';

interface ChatInterfaceProps {
  isCodex?: boolean;
  isPdfMode?: boolean;
  sessionId?: string | null;
  onUpdateSessionTitle?: (title: string) => void;
  userName?: string;
  currentModel: AIModel;
  setShowModelSelector: (v: boolean) => void;
}

// Read file content as text for AI context
async function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result.startsWith('data:image')) { resolve(result); return; }
      if (result.startsWith('data:')) {
        try { resolve(atob(result.split(',')[1])); } catch { resolve(result); }
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.onabort = () => reject(new Error(`Reading ${file.name} was aborted`));
    if (file.type.startsWith('image/')) reader.readAsDataURL(file);
    else reader.readAsText(file);
  });
}

const downscaleImage = (dataUrl: string, maxWidth = 800): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let w = img.width; let h = img.height;
      if (w > maxWidth) { h = Math.round((h * maxWidth) / w); w = maxWidth; }
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

const getTextContent = (content: any): string => {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n');
  return '';
};

export function ChatInterface({ isCodex, isPdfMode, sessionId, onUpdateSessionTitle, userName, currentModel, setShowModelSelector }: ChatInterfaceProps) {
  const storageKey = sessionId 
    ? (isCodex ? `inixa_codex_${sessionId}` : `inixa_chat_${sessionId}`) 
    : (isCodex ? 'inixa_codex_messages' : 'inixa_chat_messages');
    
  const defaultMsg = { role: 'assistant', content: isPdfMode ? 'Upload a PDF to analyze it.' : 'How can I help you today?' };

  const [messages, setMessages] = useState<{ 
    role: string; 
    content: any; 
    thinking?: string; 
    sources?: SearchSource[];
    agentSteps?: AgentStep[];
    agentArtifacts?: AgentArtifact[];
    modelLabel?: string;
  }[]>(() => {
    try { const s = localStorage.getItem(storageKey); if (s) { const p = JSON.parse(s); if (Array.isArray(p) && p.length > 0) return p; } } catch {}
    return [defaultMsg];
  });

  const [isAgentMode, setIsAgentMode] = useState(false);
  const [autoAgentActive, setAutoAgentActive] = useState(false);
  const [liveAgentSteps, setLiveAgentSteps] = useState<AgentStep[]>([]);
  const [liveArtifacts, setLiveArtifacts] = useState<AgentArtifact[]>([]);
  const [liveAgentStatus, setLiveAgentStatus] = useState<string>('');

  // Sync messages when session ID changes (for new chat -> saved chat transition)
  useEffect(() => {
    try {
      const s = localStorage.getItem(storageKey);
      if (s) {
        const p = JSON.parse(s);
        if (Array.isArray(p) && p.length > 0) {
          setMessages(p);
          return;
        }
      }
    } catch {}
    setMessages([defaultMsg]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, isCodex, isPdfMode]);

  const [input, setInput] = useState(() => {
    if (typeof window !== 'undefined') {
      const initial = localStorage.getItem('inixa_initial_prompt');
      if (initial) {
        localStorage.removeItem('inixa_initial_prompt');
        return initial;
      }
    }
    return '';
  });
  const [loading, setLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<{ file: File; preview?: string; textContent?: string }[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [deepThinkEnabled, setDeepThinkEnabled] = useState(false);
  const [thinkingContent, setThinkingContent] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchSources, setSearchSources] = useState<SearchSource[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeArtifact, setActiveArtifact] = useState<{ type: string; data: string; title?: string } | null>(null);
  const [isArtifactExpanded, setIsArtifactExpanded] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { contextMenu, showMenu, hideMenu } = useContextMenu();

  const [pdfChunks, setPdfChunks] = useState<string[]>([]);
  const [isProcessingPdf, setIsProcessingPdf] = useState(false);
  const [suggestedFollowups, setSuggestedFollowups] = useState<string[]>([]);
  const [isEnhancing, setIsEnhancing] = useState(false);

  // ── Voice Assistant & Speech Integration ──
  const VOICE_PROFILES: Record<string, { pitch: number; rate: number; gender: 'male' | 'female' | 'neutral' }> = {
    alloy: { pitch: 1.0, rate: 1.0, gender: 'neutral' },
    echo: { pitch: 0.85, rate: 0.95, gender: 'male' },
    nova: { pitch: 1.15, rate: 1.05, gender: 'female' },
    shimmer: { pitch: 1.25, rate: 1.1, gender: 'female' },
    onyx: { pitch: 0.72, rate: 0.9, gender: 'male' },
    coral: { pitch: 1.2, rate: 1.02, gender: 'female' },
    verse: { pitch: 1.0, rate: 1.1, gender: 'neutral' },
    sage: { pitch: 0.95, rate: 0.92, gender: 'female' },
    fable: { pitch: 0.9, rate: 0.95, gender: 'male' },
    calm: { pitch: 0.88, rate: 0.85, gender: 'neutral' },
  };

  const [selectedVoice, setSelectedVoice] = useState<string>(() => {
    try {
      return localStorage.getItem('inixa_selected_voice') || 'nova';
    } catch {
      return 'nova';
    }
  });
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMsgIdx, setSpeakingMsgIdx] = useState<number | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const isVoiceActiveRef = useRef(false);
  const recognitionRef = useRef<any>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    isVoiceActiveRef.current = isVoiceActive;
  }, [isVoiceActive]);

  // Preload system voices for instant natural synthesis
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      const onVoices = () => { window.speechSynthesis.getVoices(); };
      window.speechSynthesis.onvoiceschanged = onVoices;
      return () => {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.onvoiceschanged = null;
        }
      };
    }
  }, []);

  const triggerVoiceError = (msg: string) => {
    console.error('[Voice Assistant]', msg);
    setVoiceError(msg);
    setIsSpeaking(false);
    setSpeakingMsgIdx(null);
    setTimeout(() => {
      setVoiceError(prev => prev === msg ? null : prev);
    }, 6000);
  };

  const handleSelectVoice = (voiceId: string) => {
    setSelectedVoice(voiceId);
    setVoiceError(null);
    try {
      localStorage.setItem('inixa_selected_voice', voiceId);
    } catch {}
    vibrate(15);
  };

  const audioUrlRef = useRef<string | null>(null);

  const stopSpeaking = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingMsgIdx(null);
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
        recognitionRef.current = null;
      }
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [storageKey]);

  const fallbackBrowserSpeech = (cleanText: string, lang: string, continueVoiceLoop: boolean) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      triggerVoiceError(`Speech synthesis is not supported on this browser or device.`);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = lang;

      const profile = VOICE_PROFILES[selectedVoice] || VOICE_PROFILES.nova;
      utterance.pitch = profile.pitch;
      utterance.rate = profile.rate;

      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const isTamil = /[\u0B80-\u0BFF]/.test(cleanText);
        if (isTamil) {
          const taVoice = voices.find(v => v.lang.startsWith('ta'));
          if (taVoice) utterance.voice = taVoice;
        } else {
          const isMale = profile.gender === 'male';
          const isFemale = profile.gender === 'female';
          const matchVoice = voices.find(v => {
            const name = v.name.toLowerCase();
            if (isMale) return name.includes('male') || name.includes('david') || name.includes('guy') || name.includes('george') || name.includes('natural');
            if (isFemale) return name.includes('female') || name.includes('zira') || name.includes('jenny') || name.includes('aria') || name.includes('samantha');
            return true;
          });
          if (matchVoice) utterance.voice = matchVoice;
        }
      }

      utterance.onend = () => {
        setIsSpeaking(false);
        setSpeakingMsgIdx(null);
        if (continueVoiceLoop && isVoiceActiveRef.current) {
          setTimeout(() => startSpeechRecognition(true), 400);
        }
      };

      utterance.onerror = (e) => {
        setIsSpeaking(false);
        setSpeakingMsgIdx(null);
        if (e.error !== 'interrupted' && e.error !== 'canceled') {
          triggerVoiceError(`Voice playback error for "${selectedVoice}" (${e.error || 'speech failed'}). Check audio permissions.`);
        }
      };

      window.speechSynthesis.speak(utterance);
    } catch (err: any) {
      triggerVoiceError(`Voice synthesis failed: ${err?.message || 'Audio initialization error'}`);
    }
  };

  const speakModelResponse = async (text: string, msgIdx?: number) => {
    if (!text) return;
    stopSpeaking();
    setVoiceError(null);
    setIsSpeaking(true);
    if (msgIdx !== undefined) setSpeakingMsgIdx(msgIdx);

    // Strip thinking tags, code blocks, URLs, markdown formatting for smooth natural speech
    const cleanText = text
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/```[\s\S]*?```/g, 'Code block omitted.')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[#*_~>\[\]\(\)]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanText) {
      setIsSpeaking(false);
      setSpeakingMsgIdx(null);
      return;
    }

    const isTamil = /[\u0B80-\u0BFF]/.test(cleanText);
    const lang = isTamil ? 'ta-IN' : 'en-US';

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText.slice(0, 1500),
          voice: selectedVoice,
          lang
        })
      });

      if (res.ok) {
        const blob = await res.blob();
        const audioUrl = URL.createObjectURL(blob);
        audioUrlRef.current = audioUrl;
        const audio = new Audio(audioUrl);
        audioPlayerRef.current = audio;

        const profile = VOICE_PROFILES[selectedVoice];
        if (profile) {
          audio.playbackRate = profile.rate;
        }

        audio.onended = () => {
          if (audioUrlRef.current === audioUrl) {
            URL.revokeObjectURL(audioUrl);
            audioUrlRef.current = null;
          }
          setIsSpeaking(false);
          setSpeakingMsgIdx(null);
          if (isVoiceActiveRef.current) {
            setTimeout(() => startSpeechRecognition(true), 400);
          }
        };

        audio.onerror = () => {
          if (audioUrlRef.current === audioUrl) {
            URL.revokeObjectURL(audioUrl);
            audioUrlRef.current = null;
          }
          fallbackBrowserSpeech(cleanText, lang, isVoiceActiveRef.current);
        };

        try {
          await audio.play();
          return;
        } catch (playErr: any) {
          console.warn('Audio play() failed, falling back to browser synthesis:', playErr);
          fallbackBrowserSpeech(cleanText, lang, isVoiceActiveRef.current);
          return;
        }
      } else {
        const errorData = await res.json().catch(() => ({}));
        console.warn('TTS API error response:', errorData);
      }
    } catch (err: any) {
      console.warn('TTS API fetch failed, falling back to browser synthesis:', err);
    }

    fallbackBrowserSpeech(cleanText, lang, isVoiceActiveRef.current);
  };

  const startSpeechRecognition = (autoSend = false) => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      triggerVoiceError('Speech Recognition is not supported in this browser. Please use Chrome, Edge, or Safari.');
      setIsVoiceActive(false);
      return;
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setIsListening(true);
        vibrate(20);
      };

      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setInput(transcript);
        }
      };

      rec.onerror = (e: any) => {
        console.warn('Speech recognition error:', e.error);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
        if (autoSend && isVoiceActiveRef.current) {
          setTimeout(() => {
            setInput(currentVal => {
              if (currentVal.trim()) {
                handleSend(currentVal.trim());
                return '';
              }
              return currentVal;
            });
          }, 350);
        }
      };

      rec.start();
      recognitionRef.current = rec;
    } catch (e) {
      console.error('Failed to start speech recognition:', e);
      setIsListening(false);
    }
  };

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const toggleMicDictation = () => {
    vibrate(25);
    if (isListening) {
      stopSpeechRecognition();
    } else {
      startSpeechRecognition(false);
    }
  };

  const toggleVoiceMode = () => {
    vibrate(30);
    if (isVoiceActive) {
      setIsVoiceActive(false);
      stopSpeechRecognition();
      stopSpeaking();
    } else {
      setIsVoiceActive(true);
      startSpeechRecognition(true);
    }
  };

  // Handle file selection - images, PDFs, code files, text
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    vibrate(20);
    const newFiles: typeof selectedFiles = [];
    for (const file of files) {
      const entry: typeof selectedFiles[0] = { file };
      const extension = file.name.split('.').pop()?.toLowerCase();

      if (file.type.startsWith('image/')) {
        try {
          const rawData = await readFileAsText(file);
          entry.preview = await downscaleImage(rawData, 800);
        } catch (err) {
          console.error('Image read error:', err);
          continue;
        }
      }
      
      // Document processing (PDF, Word, Text)
      if (!file.type.startsWith('image/')) {
        const isDoc = ['pdf', 'docx'].includes(extension || '');
        if (isDoc) {
           setIsProcessingPdf(true);
           try {
              const text = await extractTextFromDoc(file);
              if (text === "[SCANNED_OR_EMPTY]") {
                 entry.textContent = `[Warning: ${file.name} appears to be a scanned image or empty. No text could be extracted for AI analysis.]`;
              } else {
                 const chunks = chunkText(text, 1200, 200);
                 setPdfChunks(prev => [...prev, ...chunks]);
                 entry.textContent = `[${extension?.toUpperCase()} Document Loaded: ${file.name} (${chunks.length} text chunks extracted for intelligent search)]`;
              }
           } catch(e: any) {
              console.error("Doc Error", e);
              entry.textContent = `[Error parsing ${extension?.toUpperCase()}: ${file.name}]`;
           }
           setIsProcessingPdf(false);
        } else {
           try { entry.textContent = await readFileAsText(file); } catch {}
        }
      }
      newFiles.push(entry);
    }
    setSelectedFiles(prev => [...prev, ...newFiles]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (idx: number) => { setSelectedFiles(prev => prev.filter((_, i) => i !== idx)); };

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages));
    } catch {}
  }, [messages, storageKey]);

  // Smooth scroll on discrete message updates, instant near-bottom scroll during streaming
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom < 260 || !isStreaming) {
      endRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth', block: 'end' });
    }
  }, [messages.length, loading, streamingText, isStreaming]);

  // Simulate streaming
  const simulateStreaming = async (fullText: string, thinkText?: string) => {
    if (thinkText) {
      setIsThinking(true); setThinkingContent('');
      for (let i = 0; i < thinkText.length; i += Math.floor(Math.random() * 4) + 2) {
        setThinkingContent(thinkText.slice(0, i + 2));
        await new Promise(r => setTimeout(r, 8));
      }
      setThinkingContent(thinkText); setIsThinking(false);
    }
    setIsStreaming(true); setStreamingText('');
    for (let i = 0; i < fullText.length; i += Math.floor(Math.random() * 4) + 2) {
      setStreamingText(fullText.slice(0, i + 2));
      await new Promise(r => setTimeout(r, 10));
    }
    setStreamingText(''); setIsStreaming(false);
    return fullText;
  };

  // Web search Grok-style
  const performWebSearch = async (query: string) => {
    setIsSearching(true); setSearchSources([]); setSearchQuery(query);
    try {
      const results = await aiWebSearch(query);
      if (results?.length) {
        // Stagger the presentation of results for Grok animation
        for (let i = 0; i < results.length; i++) {
          await new Promise(r => setTimeout(r, 400));
          setSearchSources(prev => [...prev, { title: results[i].title, link: results[i].link, snippet: results[i].snippet, status: 'found' }]);
        }
        await new Promise(r => setTimeout(r, 500));
        const finalSources = results.map(r => ({ title: r.title, link: r.link, snippet: r.snippet, status: 'done' as const }));
        setSearchSources(finalSources);
        const ctx = "Web Search Results:\n" + results.map((r, i) => `[${i+1}] ${r.title} (${r.link})\n${r.snippet || ''}`).join('\n') + "\n\nUsing the above search results, provide a comprehensive answer with inline citations like [1], [2]. Question: " + query;
        return { ctx, sources: finalSources };
      }
    } catch (e) { console.error("Search Error:", e); }
    return null;
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text && !selectedFiles.length) return;
    if (loading) return;
    vibrate();

    if (messages.length === 1 && onUpdateSessionTitle) {
      const generatedTitle = text.slice(0, 30) + (text.length > 30 ? '...' : '');
      onUpdateSessionTitle(generatedTitle);
    }

    // Build content with files (Claude-style)
    let content: any = text;
    const hasImages = selectedFiles.some(f => f.file.type.startsWith('image/'));
    const hasTextFiles = selectedFiles.some(f => f.textContent);

    if (hasImages) {
      const parts: any[] = [];
      if (hasTextFiles) {
        const fileContext = selectedFiles.filter(f => f.textContent).map(f => `--- File: ${f.file.name} ---\n${f.textContent!.slice(0, 10000)}`).join('\n\n');
        parts.push({ type: "text", text: (text || "Analyze this") + "\n\n" + fileContext });
      } else {
        parts.push({ type: "text", text: text || "What is in this image?" });
      }
      for (const f of selectedFiles.filter(f => f.preview)) {
        parts.push({ type: "image_url", image_url: { url: f.preview } });
      }
      content = parts;
    } else if (hasTextFiles) {
      const normalFiles = selectedFiles.filter(f => f.textContent && !f.textContent.includes('[PDF Document Loaded'));
      const fileContext = normalFiles.map(f => `--- File: ${f.file.name} ---\n${f.textContent!.slice(0, 15000)}`).join('\n\n');
      const pdfFiles = selectedFiles.filter(f => f.textContent?.includes('[PDF Document Loaded'));
      const pdfContext = pdfFiles.map(f => `[Attached Document: ${f.file.name}]`).join('\n');
      
      content = (text || (pdfFiles.length > 0 ? "Please provide a comprehensive summary of this document." : "Analyze these files")) + 
                (fileContext ? "\n\n" + fileContext : "") + 
                (pdfContext ? "\n\n" + pdfContext : "");
    }

    const userMsg = { role: 'user', content };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setSelectedFiles([]);
    setLoading(true);
    setThinkingContent('');
    setStreamingText('');
    setSearchSources([]);
    setSuggestedFollowups([]);

    try {
      let finalQuery = text;
      let localSearchSources: any[] = [];
      if (webSearchEnabled) {
        const result = await performWebSearch(text);
        if (result) {
          finalQuery = result.ctx;
          localSearchSources = result.sources;
        }
      }
      setIsSearching(false);

      if (deepThinkEnabled && isDeepThinkModel(currentModel.id)) {
        finalQuery = "Please think step-by-step and wrap your thoughts in <think> tags. Then answer: " + finalQuery;
      }

      let msgsForAI = [...newMessages];

      if (finalQuery !== text) {
        const lastMsg = msgsForAI[msgsForAI.length - 1];
        if (typeof lastMsg.content === 'string') {
          msgsForAI[msgsForAI.length - 1] = { ...lastMsg, content: finalQuery };
        } else if (Array.isArray(lastMsg.content)) {
          // If it's an array (images + text), replace the text part with finalQuery
          const newContent = lastMsg.content.map((c: any) => c.type === 'text' ? { ...c, text: finalQuery } : c);
          msgsForAI[msgsForAI.length - 1] = { ...lastMsg, content: newContent };
        }
      }

      if (pdfChunks.length > 0) {
        setIsSearching(true);
        const queryToSearch = text || "Please provide a comprehensive summary of this document.";
        const relevantChunks = findRelevantChunks(queryToSearch, pdfChunks, 4);
        
        const ragContext = "=== EXTRACTED DOCUMENT TEXT ===\n" + relevantChunks.join('\n\n...\n\n') + "\n================================\nUse the above document context to accurately answer the query.";
        
        const lastMsg = msgsForAI[msgsForAI.length - 1];
        if (typeof lastMsg.content === 'string') {
           msgsForAI[msgsForAI.length - 1] = { ...lastMsg, content: lastMsg.content + "\n\n" + ragContext };
        } else {
           msgsForAI[msgsForAI.length - 1] = { ...lastMsg, content: [...(lastMsg.content as any[]), { type: "text", text: "\n\n" + ragContext }] };
        }
        setIsSearching(false);
      }

      // ── AUTONOMOUS AGENT MODE (MCP Tools Execution Loop) ──
      // Also auto-route explicit tool/code execution prompts so users never hit "I don't have a code execution environment"
      const shouldAutoAgent =
        /\b(code_interpreter|github_explore|web_search|fetch_web_page|data_visualizer|file_generator)\b/i.test(text) ||
        /\b(run|execute)\s+(?:this\s+|the\s+|some\s+)?(?:javascript|js|node|code|script)\b/i.test(text) ||
        (/\bhttps?:\/\/github\.com\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+/i.test(text) &&
          /\b(explore|inspect|read|list|analyze|check|summary|summarize|folder|file|repo)\b/i.test(text));
      const useAgentForRun = isAgentMode || shouldAutoAgent;

      if (useAgentForRun) {
        if (shouldAutoAgent && !isAgentMode) {
          setAutoAgentActive(true);
        }
        setLiveAgentSteps([]);
        setLiveArtifacts([]);
        setIsStreaming(true);

        const agentRes = await fetch('/api/agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: text,
            model: currentModel.modelStr || currentModel.id,
            chatHistory: newMessages
              .map(m => ({ role: m.role, content: getTextContent(m.content) }))
              .filter(m => {
                if (m.role !== 'assistant') return true;
                const l = m.content.toLowerCase();
                return !(
                  l.includes("don't have a code execution environment") ||
                  l.includes('no code_interpreter') ||
                  l.includes('no `code_interpreter`') ||
                  l.includes('not attached in this conversation') ||
                  l.includes('not attached to this conversation')
                );
              }),
          }),
        });

        if (!agentRes.ok) {
          setAutoAgentActive(false);
          throw new Error(`Agent request failed with status ${agentRes.status}`);
        }

        const reader = agentRes.body?.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentSteps: AgentStep[] = [];
        let currentArtifacts: AgentArtifact[] = [];
        let finalAgentAnswer = '';

        const upsertStep = (incoming: AgentStep) => {
          const exists = currentSteps.some(s => s.id === incoming.id);
          currentSteps = exists
            ? currentSteps.map(s => (s.id === incoming.id ? incoming : s))
            : [...currentSteps, incoming];
          setLiveAgentSteps(currentSteps);
        };

        if (reader) {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const blocks = buffer.split('\n\n');
            buffer = blocks.pop() || '';

            for (const block of blocks) {
              const lines = block.split('\n');
              let currentEventType = '';
              let dataLine = '';
              for (const line of lines) {
                if (line.startsWith('event:')) {
                  currentEventType = line.slice(6).trim();
                } else if (line.startsWith('data:')) {
                  dataLine += line.slice(5).trim();
                }
              }
              if (!currentEventType || !dataLine) continue;
              try {
                const data = JSON.parse(dataLine);
                if (currentEventType === 'agent_status' && data?.message) {
                  setLiveAgentStatus(String(data.message));
                } else if (
                  currentEventType === 'agent_plan' ||
                  currentEventType === 'agent_thought' ||
                  currentEventType === 'agent_retry' ||
                  currentEventType === 'tool_call_start' ||
                  currentEventType === 'tool_call_result' ||
                  currentEventType === 'step_error'
                ) {
                  if (currentEventType === 'tool_call_start' && data?.toolName) {
                    setLiveAgentStatus(`Running ${String(data.toolName)}…`);
                  }
                  upsertStep(data);
                } else if (currentEventType === 'artifact_created') {
                  currentArtifacts = [...currentArtifacts, data];
                  setLiveArtifacts(currentArtifacts);
                } else if (currentEventType === 'step_completed') {
                  upsertStep(data);
                  if (data.type === 'answer') {
                    finalAgentAnswer = data.content || '';
                    setStreamingText(finalAgentAnswer);
                  }
                } else if (currentEventType === 'agent_done') {
                  setLiveAgentStatus('');
                  if (data.finalAnswer) finalAgentAnswer = data.finalAnswer;
                  if (Array.isArray(data.steps)) currentSteps = data.steps;
                  if (Array.isArray(data.artifacts)) currentArtifacts = data.artifacts;
                }
              } catch {}
            }
          }
        }

        setIsStreaming(false);
        setAutoAgentActive(false);
        setMessages([...newMessages, {
          role: 'assistant',
          content: finalAgentAnswer || 'Task completed.',
          agentSteps: currentSteps,
          agentArtifacts: currentArtifacts,
          modelLabel: currentModel.label,
        }]);
        setLoading(false);
        return;
      }

      let thinkContent = '';
      let answerContent = '';

      let receivedSources: string[] = [];

      const result = await aiChat(msgsForAI, (chunk, citations) => {
         if (citations && citations.length > 0) {
            receivedSources = citations;
            // Map to SearchSource format
            const mappedSources: SearchSource[] = citations.map((url, i) => {
               try {
                  const domain = new URL(url).hostname.replace('www.', '');
                  return { title: domain, link: url, snippet: '', status: 'done' };
               } catch {
                  return { title: `Source ${i+1}`, link: url, snippet: '', status: 'done' };
               }
            });
            setSearchSources(mappedSources);
            
            // Also append to the last message real-time
            setMessages(prev => {
               const newMsgs = [...prev];
               newMsgs[newMsgs.length - 1] = {
                  ...newMsgs[newMsgs.length - 1],
                  sources: mappedSources
               };
               return newMsgs;
            });
         }

         setIsStreaming(true);
         
         // ── Robust <think> tag parser ──
         // Handles: partial tags during streaming, models that always think,
         // and accumulated fullText chunks from handleSSEStream
         const hasThinkOpen = chunk.includes('<think>');
         const hasThinkClose = chunk.includes('</think>');
         
         if (hasThinkOpen) {
            const firstThinkIdx = chunk.indexOf('<think>');
            if (hasThinkClose) {
               const lastThinkCloseIdx = chunk.lastIndexOf('</think>');
               thinkContent = chunk.substring(firstThinkIdx + 7, lastThinkCloseIdx).replace(/<\/?think>/g, '').trim();
               setThinkingContent(thinkContent);
               setIsThinking(false);
               answerContent = chunk.substring(lastThinkCloseIdx + 8).replace(/<\/?think>/g, '').trimStart();
            } else {
               thinkContent = chunk.substring(firstThinkIdx + 7).replace(/<\/?think>/g, '').trim();
               setThinkingContent(thinkContent);
               setIsThinking(true);
               answerContent = '';
            }
         } else if (hasThinkClose) {
            const lastThinkCloseIdx = chunk.lastIndexOf('</think>');
            setIsThinking(false);
            answerContent = chunk.substring(lastThinkCloseIdx + 8).replace(/<\/?think>/g, '').trimStart();
         } else if (chunk.startsWith('<') && chunk.length < 8 && !chunk.includes(' ')) {
            answerContent = '';
         } else {
            answerContent = chunk.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/<\/?think>/g, '').trimStart();
         }
         
         setStreamingText(answerContent);
      });
      
      setIsStreaming(false);
      setIsThinking(false);

      let finalAnswer = result;
      let finalThinking = thinkContent;

      if (result.includes('<think>')) {
         const firstOpen = result.indexOf('<think>');
         const lastClose = result.lastIndexOf('</think>');
         if (lastClose !== -1 && lastClose > firstOpen) {
            finalThinking = result.substring(firstOpen + 7, lastClose).replace(/<\/?think>/g, '').trim();
            finalAnswer = result.substring(lastClose + 8);
         } else {
            finalThinking = result.substring(firstOpen + 7).replace(/<\/?think>/g, '').trim();
            finalAnswer = '';
         }
      }
      finalAnswer = finalAnswer.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/<\/?think>/g, '').trim();
      
      setMessages([...newMessages, { 
         role: 'assistant', 
         content: finalAnswer, 
         modelLabel: currentModel.label,
         ...(finalThinking ? { thinking: finalThinking } : {}),
         ...(localSearchSources.length > 0 ? { sources: localSearchSources } : {}) 
      }]);

      // Automatically speak AI reply if Voice Assistant mode is active
      if (isVoiceActiveRef.current) {
        speakModelResponse(finalAnswer);
      }

      // Generate follow-up suggestions from the AI response
      const cleanedResult = (finalAnswer || '').trim();
      if (cleanedResult.length > 50) {
        const followups: string[] = [];
        if (cleanedResult.length > 200) followups.push('Explain this in more detail');
        if (cleanedResult.includes('```')) followups.push('Explain this code');
        if (!cleanedResult.includes('```')) followups.push('Give me an example');
        followups.push('Summarize key points');
        setSuggestedFollowups(followups.slice(0, 3));
      }
    } catch (err: any) {
      if (messages.length === 1 && onUpdateSessionTitle) {
         const generatedTitle = text.slice(0, 30) + (text.length > 30 ? '...' : '');
         onUpdateSessionTitle(generatedTitle);
      }
      const errMsg = err?.message ? String(err.message) : 'Request failed. Please try again.';
      setMessages(prev => [...prev, { role: 'assistant', content: `Unable to complete request: ${errMsg}`, modelLabel: currentModel.label }]);
    }
    setAutoAgentActive(false);
    setLoading(false);
  };

  const copyToClipboard = (t: string, i: number) => {
    navigator.clipboard.writeText(t).then(() => { setCopiedIdx(i); vibrate(15); setTimeout(() => setCopiedIdx(null), 2000); });
  };
  const deleteMessage = (idx: number) => { vibrate(30); setMessages(prev => prev.filter((_, i) => i !== idx)); };
  const regenerateMessage = async (idx: number) => {
    vibrate(30);
    const msgsUpTo = messages.slice(0, idx);
    setMessages(msgsUpTo); setLoading(true); setIsStreaming(false); setStreamingText(''); setThinkingContent('');
    let answerContent = '';
    let regenThinkContent = '';
    try { 
      const r = await aiChat(msgsUpTo, (chunk, citations) => {
        if (citations && citations.length > 0) {
          const mappedSources: SearchSource[] = citations.map((url, i) => {
             try {
                const domain = new URL(url).hostname.replace('www.', '');
                return { title: domain, link: url, snippet: '', status: 'done' };
             } catch {
                return { title: `Source ${i+1}`, link: url, snippet: '', status: 'done' };
             }
          });
          setSearchSources(mappedSources);
          setMessages(prev => {
             const newMsgs = [...prev];
             newMsgs[newMsgs.length - 1] = {
                ...newMsgs[newMsgs.length - 1],
                sources: mappedSources
             };
             return newMsgs;
          });
        }
        setIsStreaming(true);
        
        // Parse thinking content in regenerated responses too
        const hasThinkOpen = chunk.includes('<think>');
        const hasThinkClose = chunk.includes('</think>');
        
        if (hasThinkOpen) {
          const firstThinkIdx = chunk.indexOf('<think>');
          if (hasThinkClose) {
            const lastThinkCloseIdx = chunk.lastIndexOf('</think>');
            regenThinkContent = chunk.substring(firstThinkIdx + 7, lastThinkCloseIdx).replace(/<\/?think>/g, '').trim();
            setThinkingContent(regenThinkContent);
            setIsThinking(false);
            answerContent = chunk.substring(lastThinkCloseIdx + 8).replace(/<\/?think>/g, '').trimStart();
          } else {
            regenThinkContent = chunk.substring(firstThinkIdx + 7).replace(/<\/?think>/g, '').trim();
            setThinkingContent(regenThinkContent);
            setIsThinking(true);
            answerContent = '';
          }
        } else if (hasThinkClose) {
          const lastThinkCloseIdx = chunk.lastIndexOf('</think>');
          setIsThinking(false);
          answerContent = chunk.substring(lastThinkCloseIdx + 8).replace(/<\/?think>/g, '').trimStart();
        } else if (chunk.startsWith('<') && chunk.length < 8 && !chunk.includes(' ')) {
          answerContent = '';
        } else {
          answerContent = chunk.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/<\/?think>/g, '').trimStart();
        }
        setStreamingText(answerContent);
      }); 
      setIsStreaming(false);
      setIsThinking(false);

      let finalAnswer = r;
      let finalThinking = regenThinkContent;

      if (r.includes('<think>')) {
        const firstOpen = r.indexOf('<think>');
        const lastClose = r.lastIndexOf('</think>');
        if (lastClose !== -1 && lastClose > firstOpen) {
          finalThinking = r.substring(firstOpen + 7, lastClose).replace(/<\/?think>/g, '').trim();
          finalAnswer = r.substring(lastClose + 8);
        } else {
          finalThinking = r.substring(firstOpen + 7).replace(/<\/?think>/g, '').trim();
          finalAnswer = '';
        }
      }
      finalAnswer = finalAnswer.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/<\/?think>/g, '').trim();

      setMessages([...msgsUpTo, { 
        role: 'assistant', 
        content: finalAnswer,
        modelLabel: currentModel.label,
        ...(finalThinking ? { thinking: finalThinking } : {})
      }]); 
    }
    catch (err: any) {
      const errMsg = err?.message ? String(err.message) : 'Request failed. Please try again.';
      setMessages([...msgsUpTo, { role: 'assistant', content: `Unable to regenerate: ${errMsg}`, modelLabel: currentModel.label }]);
    }
    setLoading(false);
  };

  const showDeepThink = isDeepThinkModel(currentModel.id);
  const isLanding = messages.length === 1;
  const isPdfActive = isPdfMode || pdfChunks.length > 0;
  const cleanFirstName =
    userName && !/^(user|guest|anonymous|there)$/i.test(userName.trim())
      ? userName.trim().split(/\s+/)[0]
      : '';

  return (
    <div className="flex w-full h-full overflow-hidden relative">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className={cn(
          "flex flex-col h-full relative transition-all duration-300",
          isLanding ? "justify-center overflow-y-auto hide-scrollbar py-8 sm:py-12" : "overflow-hidden",
          activeArtifact ? (isArtifactExpanded ? "w-0 hidden lg:hidden" : "w-full lg:w-1/2 border-r border-white/10 hidden lg:flex") : "flex-1"
        )}
      >
        {/* Subtle radial ambient glow behind hero/composer */}
        {isLanding && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div className="absolute inset-0 ambient-hero-glow" />
          </div>
        )}

        {/* Minimal Floating Header Strip (desktop): Model Pill left + Cmd+K & Canvas right */}
        {!isPdfActive && (
          <div className="hidden lg:flex items-center justify-between px-5 pt-4 pb-2 absolute top-0 left-0 right-0 z-30 pointer-events-none">
            <button
              type="button"
              onClick={() => setShowModelSelector(true)}
              className="pointer-events-auto liquid-glass hover:bg-[#1B1E28]/85 h-9 pl-3 pr-2.5 rounded-full flex items-center gap-2 text-[12.5px] font-medium text-[#EAEAEA] transition-all max-w-[240px]"
              title="Switch active model"
            >
              <span className="w-2 h-2 rounded-full bg-[#6D7CFF] shadow-[0_0_10px_rgba(109,124,255,0.85)] shrink-0" />
              <span className="truncate">{currentModel.label.split(' (')[0]}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#8E95A5] shrink-0" />
            </button>

            <div className="pointer-events-auto flex items-center gap-2">
              {activeArtifact && (
                <button
                  type="button"
                  onClick={() => setIsArtifactExpanded((prev) => !prev)}
                  className="liquid-glass h-9 px-3 rounded-full flex items-center gap-1.5 text-[12px] font-medium text-[#EAEAEA] hover:bg-[#1B1E28]/85 transition-colors"
                >
                  <PanelRight className="w-3.5 h-3.5 text-[#8491FF]" />
                  <span>{isArtifactExpanded ? 'Split view' : 'Expand canvas'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowModelSelector(true)}
                className="liquid-glass h-9 px-3 rounded-full flex items-center gap-1.5 text-[12px] font-medium text-[#8E95A5] hover:text-[#EAEAEA] transition-colors"
                title="Open command switcher"
              >
                <Command className="w-3.5 h-3.5" />
                <span className="font-mono text-[11px]">⌘K</span>
              </button>
            </div>
          </div>
        )}

        {/* Messages */}
        {/* Header for PDF mode */}
        {isPdfActive && (
          <div className="absolute top-0 left-0 right-0 h-12 px-4 bg-[#0B0C10]/85 border-b border-white/[0.06] backdrop-blur-xl z-10 flex items-center justify-center gap-2 text-[#EAEAEA]">
            <FileText className="w-3.5 h-3.5 text-[#8491FF]" />
            <span className="text-[12.5px] font-medium">Document intelligence active</span>
          </div>
        )}

      <div
        ref={scrollContainerRef}
        className={cn(
          "relative z-10 px-3.5 sm:px-6 overflow-x-hidden",
          isLanding ? "shrink-0 w-full pt-4 sm:pt-8 lg:pt-12" : "flex-1 overflow-y-auto hide-scrollbar pt-4 lg:pt-16 pb-4",
          isPdfActive && "pt-14 sm:pt-16"
        )}
      >
        
        {/* Landing Hero Heading */}
        {isLanding && !isPdfMode && (
          <div className="flex flex-col items-center text-center mb-6 max-w-2xl mx-auto px-2">
            <motion.h2
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="text-[clamp(2rem,4.1vw,3.15rem)] font-semibold tracking-[-0.034em] text-[#EAEAEA] leading-[1.08] [text-wrap:balance]"
            >
              {cleanFirstName ? `What are we building, ${cleanFirstName}?` : 'What are we building?'}
            </motion.h2>
            <motion.p
              initial={{ y: 6, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.22, delay: 0.05 }}
              className="mt-2.5 text-[14px] text-[#8E95A5] max-w-md"
            >
              Drop files, enable modes, or press <kbd className="font-mono text-[11.5px] px-1.5 py-0.5 rounded-md bg-[#14161D] text-[#B6BCC8]">/</kbd> for quick commands.
            </motion.p>
          </div>
        )}

        {isLanding && isPdfMode && (
          <div className="flex flex-col items-center justify-center text-center mb-6 space-y-3.5 max-w-xl mx-auto px-4">
             <div className="w-11 h-11 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/30 flex items-center justify-center">
               <FileText className="w-5 h-5 text-[#A5B0FF]" />
             </div>
             <h2 className="text-[clamp(1.75rem,3.2vw,2.35rem)] font-semibold tracking-[-0.025em] text-[#F4F4F6] [text-wrap:balance]">
               Document Intelligence
             </h2>
             <p className="text-[14.5px] text-[#8E8EA4] leading-relaxed">
               Upload PDF or Word files to extract, index, and ask grounded questions directly from your documents.
             </p>
             <button
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 h-10 px-5 bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C] rounded-xl flex items-center gap-2 text-[13.5px] font-semibold transition-colors shadow-[0_10px_24px_-10px_rgba(109,124,255,0.65)]"
             >
                <Plus className="w-4 h-4" strokeWidth={2.2} />
                Upload document
             </button>
          </div>
        )}

        {/* Messages */}
        <div className="max-w-3xl mx-auto w-full space-y-7">
          {messages.map((m, i) => {
            if (i === 0 && m.role === 'assistant' && isLanding) return null;
            const isUser = m.role === 'user';
            const textContent = getTextContent(m.content);
            if (isUser && textContent.includes('Web Search Results:')) return null;
            const displayModelLabel = m.modelLabel || currentModel.label;

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                onContextMenu={(e) => { if (!isUser) showMenu(e, getMessageContextItems(textContent, () => copyToClipboard(textContent, i), () => regenerateMessage(i), () => deleteMessage(i))); }}
                className="w-full"
              >
                {/* User message */}
                {isUser && (
                  <div className="flex justify-end mb-1">
                    <div className="max-w-[85%] sm:max-w-[75%]">
                      {Array.isArray(m.content) && m.content.some((c: any) => c.type === 'image_url') && (
                        <div className="flex justify-end mb-2 gap-2 flex-wrap">
                          {m.content.filter((c: any) => c.type === 'image_url').map((c: any, idx: number) => (
                            <img key={idx} src={c.image_url.url} alt="Uploaded attachment" className="max-h-[160px] w-auto rounded-2xl border border-white/10 shadow-lg" />
                          ))}
                        </div>
                      )}
                      <div className="surface-glass text-[#F4F4F6] px-4 py-3 rounded-2xl rounded-br-md">
                        <div className="user-message-markdown">
                          <MessageContent content={textContent.split('\n--- File:')[0].trim()} isCodex={!!isCodex} onOpenArtifact={(type, data, title) => setActiveArtifact({type, data, title})} />
                        </div>
                        {textContent.includes('--- File:') && (
                          <div className="mt-2 pt-2 border-t border-white/[0.08] flex flex-wrap gap-2">
                            {textContent.match(/--- File: (.+?) ---/g)?.map((match, idx) => (
                              <span key={idx} className="text-[11.5px] text-[#A1A1B5] flex items-center gap-1">
                                <FileText className="w-3 h-3" />{match.replace(/--- File: | ---/g, '')}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* AI message - editorial prose */}
                {!isUser && (
                  <div className="w-full min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <ModelProviderLogo modelLabel={displayModelLabel} size={15} />
                      <span className="text-[12.5px] font-medium text-[#B6BCC8] truncate">{displayModelLabel}</span>
                    </div>

                    {m.sources && m.sources.length > 0 && (
                      <div className="pl-0 sm:pl-6 mb-3 pr-0 sm:pr-2">
                        <WebSearchPanel isSearching={false} sources={m.sources} query="" />
                      </div>
                    )}

                    {m.agentSteps && m.agentSteps.length > 0 && (
                      <div className="pl-0 sm:pl-6 mb-3">
                        <AgentTimeline steps={m.agentSteps} artifacts={m.agentArtifacts} />
                      </div>
                    )}

                    {m.thinking && <DeepThinkPanel thinkingContent={m.thinking} isThinking={false} modelName={displayModelLabel} />}

                    <div className="pl-0 sm:pl-6 min-w-0 overflow-x-hidden">
                      <MessageContent content={textContent} isCodex={!!isCodex} onOpenArtifact={(type, data, title) => setActiveArtifact({type, data, title})} />
                    </div>

                    {/* Actions */}
                    <div className="pl-0 sm:pl-6 flex items-center gap-1 mt-2">
                      <button onClick={() => copyToClipboard(textContent, i)} className="p-1.5 rounded-md hover:bg-white/[0.05] text-zinc-500 hover:text-zinc-200 transition-colors" title="Copy">
                        {copiedIdx === i ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button onClick={() => regenerateMessage(i)} className="p-1.5 rounded-md hover:bg-white/[0.05] text-zinc-500 hover:text-zinc-200 transition-colors" title="Regenerate">
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => speakingMsgIdx === i ? stopSpeaking() : speakModelResponse(textContent, i)} 
                        className={cn(
                          "p-1.5 rounded-md transition-colors",
                          speakingMsgIdx === i ? "bg-white/[0.1] text-zinc-100" : "hover:bg-white/[0.05] text-zinc-500 hover:text-zinc-200"
                        )} 
                        title={speakingMsgIdx === i ? "Stop speaking" : `Read aloud with ${selectedVoice}`}
                      >
                        {speakingMsgIdx === i ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}

          {/* Suggested Follow-ups */}
          {!loading && suggestedFollowups.length > 0 && messages.length > 1 && (
            <motion.div 
              initial={{ opacity: 0, y: 6 }} 
              animate={{ opacity: 1, y: 0 }} 
              transition={{ duration: 0.16 }}
              className="flex flex-wrap gap-2 pl-0 sm:pl-6 mt-2"
            >
              {suggestedFollowups.map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => { setSuggestedFollowups([]); handleSend(s); }}
                  className="px-3 py-1.5 text-[12px] sm:text-[12.5px] font-medium text-zinc-300 bg-[#17171A] border border-white/[0.08] rounded-lg hover:border-white/[0.18] hover:text-zinc-100 transition-colors"
                >
                  {s}
                </button>
              ))}
            </motion.div>
          )}

          {/* Web search panel */}
          <AnimatePresence>
            {isSearching && <WebSearchPanel isSearching={isSearching} sources={searchSources} query={searchQuery} />}
          </AnimatePresence>

          {/* Thinking while loading */}
          {loading && isThinking && <DeepThinkPanel thinkingContent={thinkingContent} isThinking={true} modelName={currentModel.label} />}

          {/* Live Agent Timeline while running (Claude-style real-time stream) */}
          {loading && (isAgentMode || autoAgentActive) && (
            <div className="w-full min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <ModelProviderLogo modelLabel={currentModel.label} size={15} />
                <span className="text-[12.5px] font-medium text-[#B6BCC8] truncate">{currentModel.label}</span>
              </div>
              <div className="pl-0 sm:pl-6 mb-3">
                <AgentTimeline
                  steps={liveAgentSteps}
                  artifacts={liveArtifacts}
                  isStreaming={true}
                  liveStatus={liveAgentStatus}
                />
              </div>
            </div>
          )}

          {/* Streaming */}
          {loading && isStreaming && streamingText && (
            <div className="w-full min-w-0">
              {!(isAgentMode || autoAgentActive) && (
                <div className="flex items-center gap-2 mb-2">
                  <ModelProviderLogo modelLabel={currentModel.label} size={15} />
                  <span className="text-[12.5px] font-medium text-[#B6BCC8] truncate">{currentModel.label}</span>
                </div>
              )}
              {searchSources.length > 0 && (
                <div className="pl-0 sm:pl-6 mb-3">
                  <WebSearchPanel isSearching={false} sources={searchSources} query="" />
                </div>
              )}
              <div className="pl-0 sm:pl-6 min-w-0 overflow-x-hidden">
                <MessageContent content={streamingText} isCodex={!!isCodex} onOpenArtifact={(type, data, title) => setActiveArtifact({type, data, title})} />
                <motion.span animate={{ opacity: [1, 0] }} transition={{ duration: 0.55, repeat: Infinity }} className="inline-block w-[2px] h-4 bg-[#8491FF] ml-0.5 align-middle" />
              </div>
            </div>
          )}

          {/* Loading state */}
          {loading && !isStreaming && !isThinking && !isAgentMode && !autoAgentActive && (
            <div className="flex flex-col gap-3 w-full">
              <div className="flex items-center gap-2 w-full">
                <ModelProviderLogo modelLabel={currentModel.label} size={15} />
                <ThinkingAuraBar
                  compact
                  active
                  phases={['Thinking', 'Synthesizing', 'Refining answer']}
                  showTimer
                />
              </div>
              
              {searchSources.length > 0 && (
                <div className="pl-0 sm:pl-6 w-full">
                  <WebSearchPanel isSearching={isSearching} sources={searchSources} query="" />
                </div>
              )}
            </div>
          )}
        </div>
        {!isLanding && <div ref={endRef} className="h-[230px] lg:h-[220px] w-full shrink-0" />}
      </div>

      {/* Input area */}
      <div className={cn(
        "z-[300] pointer-events-none transition-all",
        isLanding
          ? "relative w-full max-w-3xl mx-auto px-3.5 sm:px-6 shrink-0 pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0"
          : "absolute bottom-0 left-0 right-0"
      )}>
        <div className={cn(
          "max-w-3xl mx-auto flex flex-col items-center gap-2.5",
          !isLanding && "px-3 sm:px-4 pb-[calc(4.6rem+env(safe-area-inset-bottom))] lg:pb-6 pt-8 sm:pt-10 bg-gradient-to-t from-[#0B0C10] via-[#0B0C10]/94 to-transparent"
        )}>
          <div className="w-full pointer-events-auto flex flex-col gap-2.5">
            <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept="image/*,.pdf,.docx,.txt,.csv,.json,.md,.py,.js,.ts,.jsx,.tsx,.html,.css,.xml,.yaml,.yml,.toml,.log,.sql,.sh,.bat,.c,.cpp,.h,.java,.go,.rs,.rb,.php,.swift,.kt" className="hidden" multiple />
            
            {/* File previews */}
            {selectedFiles.length > 0 && (
              <div className="px-2 pt-2 flex flex-wrap gap-2">
                {selectedFiles.map((f, idx) => (
                  <div key={idx} className="relative inline-flex items-center gap-2 surface-glass rounded-xl px-2.5 py-2 group">
                    {f.preview ? (
                      <img src={f.preview} alt="Preview" className="h-14 w-auto rounded-lg border border-white/15" />
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className="w-9 h-9 rounded-lg bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center">
                          <FileText className="w-4 h-4 text-[#8491FF]" />
                        </div>
                        <div>
                          <p className="text-[12px] font-medium text-[#E2E2EC] truncate max-w-[140px]">{f.file.name}</p>
                          <p className="text-[11px] font-mono text-[#6E6E82] tabular-nums">{(f.file.size / 1024).toFixed(1)} KB</p>
                        </div>
                      </div>
                    )}
                    <button onClick={() => removeFile(idx)} aria-label="Remove file" className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#15151B] border border-white/20 text-[#F4F4F6] flex items-center justify-center hover:bg-[#FB7185] hover:text-[#09090C] transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Processing Indicator */}
            {isProcessingPdf && (
              <div className="px-4 py-2 text-[12px] text-[#A5B0FF] font-medium surface-glass rounded-xl">
                Indexing document for semantic search...
              </div>
            )}

            {/* Voice Error Notification */}
            <AnimatePresence>
              {voiceError && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.96 }}
                  className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/35 text-[#FECDD3] text-[12.5px] backdrop-blur-md"
                >
                  <div className="flex items-center gap-2 overflow-hidden">
                    <AlertCircle className="w-4 h-4 text-[#FB7185] shrink-0" />
                    <span className="font-medium truncate">{voiceError}</span>
                  </div>
                  <button 
                    onClick={() => setVoiceError(null)} 
                    className="p-1 hover:text-white rounded text-[#FB7185] transition-colors shrink-0"
                    title="Dismiss"
                    aria-label="Dismiss error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Agentic UX Layer: Live Run / Active Tasks Strip */}
            <AnimatePresence>
              {isAgentMode && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.985 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#14161D]/92 border border-[#6D7CFF]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_28px_-18px_rgba(109,124,255,0.45)] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-[#6D7CFF]/18 flex items-center justify-center shrink-0">
                      <Zap className="w-3.5 h-3.5 text-[#A5B0FF]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[#EAEAEA] truncate">
                        {loading
                          ? `Agent running · ${liveAgentSteps.length} task${liveAgentSteps.length === 1 ? '' : 's'} active`
                          : 'Agent mode ready'}
                      </div>
                      <div className="text-[11px] text-[#8E95A5] truncate">
                        {loading
                          ? 'Coordinating tools and streaming intermediate artifacts…'
                          : 'Multi-step planning, web grounding & artifact previews enabled'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!loading && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setInput('Plan and implement a clean solution with verification steps for: ');
                            inputRef.current?.focus();
                          }}
                          className="h-7 px-2.5 rounded-full bg-[#1B1E28] hover:bg-[#222634] text-[11px] font-medium text-[#EAEAEA] transition-colors"
                        >
                          Code Plan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setInput('Run deep research and produce a structured executive brief with citations on: ');
                            inputRef.current?.focus();
                          }}
                          className="h-7 px-2.5 rounded-full bg-[#1B1E28] hover:bg-[#222634] text-[11px] font-medium text-[#EAEAEA] transition-colors"
                        >
                          Research Brief
                        </button>
                      </>
                    )}
                    {liveArtifacts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const latest = liveArtifacts[liveArtifacts.length - 1];
                          setActiveArtifact({
                            type: latest.type || 'html',
                            data: latest.content || '',
                            title: latest.title || 'Agent Artifact',
                          });
                        }}
                        className="h-7 px-2.5 rounded-full bg-[#6D7CFF]/18 text-[#C5CDFF] hover:bg-[#6D7CFF]/28 text-[11px] font-medium flex items-center gap-1 transition-colors"
                      >
                        <PanelRight className="w-3 h-3" />
                        Canvas
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <BoltStyleChatInput 
              ref={inputRef as any}
              value={input}
              onValueChange={setInput}
              isLoading={loading}
              placeholder={isAgentMode ? "Describe an autonomous task..." : "Ask anything..."}
              showSearch={webSearchEnabled}
              onToggleSearch={() => { setWebSearchEnabled(!webSearchEnabled); vibrate(20); }}
              showThink={deepThinkEnabled}
              onToggleThink={() => { setDeepThinkEnabled(!deepThinkEnabled); vibrate(20); }}
              showAgent={isAgentMode}
              onToggleAgent={() => { setIsAgentMode(!isAgentMode); vibrate(20); }}
              onFileUploadClick={() => fileInputRef.current?.click()}
              onSend={(msg) => handleSend(msg)}
              currentModelName={currentModel.label}
              onModelSelectorClick={() => setShowModelSelector(true)}
              isVoiceActive={isVoiceActive}
              onToggleVoice={toggleVoiceMode}
              isListening={isListening}
              onToggleMic={toggleMicDictation}
              selectedVoice={selectedVoice}
              onSelectVoice={handleSelectVoice}
              isSpeaking={isSpeaking}
              onStopSpeaking={stopSpeaking}
            />

            {/* Modern category tabs + hairline prompt rows on empty state */}
            {isLanding && !isPdfMode && (
              <div className="mt-4 w-full">
                <QuickStarterShelf
                  onSelect={(prompt, action, hint) => {
                    if (hint === 'search') setWebSearchEnabled(true);
                    if (hint === 'think') setDeepThinkEnabled(true);
                    if (hint === 'agent') setIsAgentMode(true);
                    if (action === 'send') {
                      handleSend(prompt);
                    } else {
                      setInput(prompt);
                      inputRef.current?.focus();
                    }
                  }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Context Menu */}
      <AnimatePresence>{contextMenu && <ContextMenu x={contextMenu.x} y={contextMenu.y} items={contextMenu.items} onClose={hideMenu} />}</AnimatePresence>
      </motion.div>

      {/* Artifacts Split Screen */}
      <AnimatePresence>
        {activeArtifact && (
          <motion.div 
            initial={{ opacity: 0, x: 50 }} 
            animate={{ opacity: 1, x: 0 }} 
            exit={{ opacity: 0, x: 50 }} 
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className={cn(
              "h-full bg-[#050505] flex flex-col absolute lg:relative z-50 right-0 top-0 bottom-0 shadow-2xl transition-all duration-500",
              isArtifactExpanded ? "w-full lg:w-full" : "w-full lg:w-1/2"
            )}
          >
             <div className="h-full overflow-hidden flex flex-col">
               {activeArtifact.type.toLowerCase() === 'html' || activeArtifact.type.toLowerCase() === 'tsx' || activeArtifact.type.toLowerCase() === 'jsx' || activeArtifact.type.toLowerCase() === 'react' ? (
                 <ArtifactsPreview 
                   code={activeArtifact.data} 
                   language={activeArtifact.type} 
                   title={activeArtifact.title} 
                   onClose={() => { setActiveArtifact(null); setIsArtifactExpanded(false); }} 
                   isExpanded={isArtifactExpanded}
                   onToggleExpand={() => setIsArtifactExpanded(!isArtifactExpanded)}
                 />
               ) : activeArtifact.type.toLowerCase() === 'json' ? (
                 (() => {
                   try {
                     const parsed = JSON.parse(activeArtifact.data);
                     if (parsed.type && parsed.data) {
                       return <DataChartAgent {...parsed} onClose={() => setActiveArtifact(null)} />;
                     }
                   } catch(e) {}
                   return (
                     <div className="text-white/60 p-8 text-center flex flex-col items-center justify-center h-full">
                       <p className="mb-4 text-sm">Valid Chart JSON structure required (type, title, data, dataKeys).</p>
                       <button onClick={() => setActiveArtifact(null)} className="px-4 py-2 bg-white/10 rounded-lg hover:bg-white/20 text-sm">Close Panel</button>
                     </div>
                   );
                 })()
               ) : (
                 <div className="text-white/60 p-8 text-center flex flex-col items-center justify-center h-full">
                   <p className="mb-4 text-sm">No interactive preview available for .{activeArtifact.type}</p>
                   <button onClick={() => setActiveArtifact(null)} className="px-4 py-2 bg-white/10 rounded-lg hover:bg-white/20 text-sm">Close Panel</button>
                 </div>
               )}
             </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

