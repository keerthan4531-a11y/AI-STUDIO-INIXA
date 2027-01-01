"use client";
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  Volume2,
  VolumeX,
  Loader2,
  X,
  Settings2,
  AlertCircle,
} from 'lucide-react';
import { aiChat, getSelectedModel, type AIModel } from '../../services/aiEngine';

const VOICES = [
  { id: 'nova', label: 'Nova', desc: 'Soft female · Tamil & English' },
  { id: 'alloy', label: 'Alloy', desc: 'Neutral & balanced' },
  { id: 'echo', label: 'Echo', desc: 'Warm male voice' },
];

const LANGUAGES = [
  { code: 'ta-IN', label: 'தமிழ் (Tamil)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'ml-IN', label: 'മലയാളം (Malayalam)' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)' },
];

interface VoiceMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  audioUrl?: string;
  timestamp: number;
}

let globalAudioCtx: AudioContext | null = null;

export default function VoiceAssistant({ currentModel: propModel }: { currentModel?: AIModel }) {
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [selectedVoice, setSelectedVoice] = useState('nova');
  const [selectedLang, setSelectedLang] = useState('ta-IN');
  const [sttModel, setSttModel] = useState('browser');
  const [showSettings, setShowSettings] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [pulseIntensity, setPulseIntensity] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const createdUrlsRef = useRef<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number>(0);
  const transcriptRef = useRef('');
  const isProcessingRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const messagesRef = useRef<VoiceMessage[]>([]);
  const activeModel = propModel || getSelectedModel();
  const activeModelRef = useRef<AIModel>(activeModel);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    activeModelRef.current = activeModel;
  }, [activeModel]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isProcessing]);

  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {}
      audioRef.current?.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
          mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
        } catch {}
      }
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const showError = useCallback((msg: string) => {
    setErrorBanner(msg);
    setTimeout(() => {
      setErrorBanner((prev) => (prev === msg ? null : prev));
    }, 5500);
  }, []);

  const fallbackSpeak = useCallback(
    (text: string) => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = selectedLang;
        utterance.rate = 1.0;
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      } else {
        setIsSpeaking(false);
      }
    },
    [selectedLang]
  );

  const speakText = useCallback(
    async (text: string, msg: VoiceMessage) => {
      setIsSpeaking(true);
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voice: selectedVoice,
            lang: selectedLang,
          }),
        });

        if (!res.ok) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          fallbackSpeak(text);
          return;
        }

        const audioBlob = await res.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        createdUrlsRef.current.push(audioUrl);

        const msgWithAudio = { ...msg, audioUrl };
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id)
            ? prev.map((m) => (m.id === msg.id ? msgWithAudio : m))
            : [...prev, msgWithAudio]
        );

        const audio = new Audio(audioUrl);
        audioRef.current = audio;

        audio.onended = () => {
          setIsSpeaking(false);
          setPulseIntensity(0);
          if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        };

        audio.onerror = () => {
          setIsSpeaking(false);
          setPulseIntensity(0);
          fallbackSpeak(text);
        };

        try {
          if (!globalAudioCtx) {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            if (Ctx) globalAudioCtx = new Ctx();
          }
          if (globalAudioCtx) {
            if (globalAudioCtx.state === 'suspended') {
              await globalAudioCtx.resume();
            }
            const source = globalAudioCtx.createMediaElementSource(audio);
            const analyser = globalAudioCtx.createAnalyser();
            analyser.fftSize = 128;
            source.connect(analyser);
            analyser.connect(globalAudioCtx.destination);
            analyserRef.current = analyser;

            const visualize = () => {
              const dataArray = new Uint8Array(analyser.frequencyBinCount);
              analyser.getByteFrequencyData(dataArray);
              const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
              setPulseIntensity(avg / 255);
              if (!audio.paused) {
                animFrameRef.current = requestAnimationFrame(visualize);
              }
            };
            audio.onplay = () => visualize();
          }
        } catch {
          // Visualization optional
        }

        await audio.play();
      } catch {
        setIsSpeaking(false);
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        fallbackSpeak(text);
      }
    },
    [selectedVoice, selectedLang, fallbackSpeak]
  );

  const handleSendMessage = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned || isProcessingRef.current) return;

      isProcessingRef.current = true;
      setIsProcessing(true);
      setErrorBanner(null);

      const userMsg: VoiceMessage = {
        id: Date.now().toString(),
        role: 'user',
        text: cleaned,
        timestamp: Date.now(),
      };

      const historySnapshot = [...messagesRef.current, userMsg];
      setMessages(historySnapshot);

      try {
        const allMsgs = historySnapshot.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.text,
        }));

        const systemMsg = {
          role: 'system' as const,
          content:
            'You are a friendly voice assistant. Keep replies concise (2-3 natural sentences max) since they are spoken aloud. Match the user language (Tamil, Tanglish, English, or Hindi) naturally.',
        };

        const result = await aiChat([systemMsg, ...allMsgs], undefined, activeModelRef.current);

        const assistantMsg: VoiceMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          text: result,
          timestamp: Date.now(),
        };

        if (autoSpeak && audioEnabled) {
          await speakText(result, assistantMsg);
        } else {
          setMessages((prev) => [...prev, assistantMsg]);
        }
      } catch (err: any) {
        const errText = err?.message || 'Unable to process your request right now.';
        showError(errText);
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            text: `Unable to respond: ${errText}`,
            timestamp: Date.now(),
          },
        ]);
      } finally {
        isProcessingRef.current = false;
        setIsProcessing(false);
      }
    },
    [autoSpeak, audioEnabled, speakText, showError]
  );

  const handleSendRef = useRef(handleSendMessage);
  useEffect(() => {
    handleSendRef.current = handleSendMessage;
  }, [handleSendMessage]);

  const startListening = useCallback(async () => {
    setErrorBanner(null);
    if (sttModel === 'browser') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        showError('Speech recognition is not supported in this browser. Try Chrome, Edge, or Safari.');
        return;
      }

      try {
        recognitionRef.current?.abort();
      } catch {}

      const recognition = new SpeechRecognition();
      recognition.lang = selectedLang;
      recognition.interimResults = true;
      recognition.continuous = true;

      recognition.onresult = (event: any) => {
        let fullTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          fullTranscript += event.results[i][0].transcript;
        }
        transcriptRef.current = fullTranscript;
        setTranscript(fullTranscript);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          showError(`Microphone error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      try {
        recognitionRef.current = recognition;
        transcriptRef.current = '';
        setTranscript('');
        recognition.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
        showError('Could not start speech recognition. Please try again.');
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        audioChunksRef.current = [];

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.start(100);
        mediaRecorderRef.current = mediaRecorder;
        transcriptRef.current = '';
        setTranscript('Recording audio...');
        setIsListening(true);
      } catch {
        showError('Microphone access was denied or unavailable.');
      }
    }
  }, [selectedLang, sttModel, showError]);

  const stopListening = useCallback(() => {
    setIsListening(false);

    if (sttModel === 'browser') {
      try {
        recognitionRef.current?.stop();
      } catch {}
      const textToSend = transcriptRef.current.trim();
      if (textToSend && !isProcessingRef.current) {
        handleSendRef.current(textToSend);
      }
      transcriptRef.current = '';
      setTranscript('');
    } else {
      const mediaRecorder = mediaRecorderRef.current;
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          mediaRecorder.stream.getTracks().forEach((track) => track.stop());

          setTranscript('Transcribing...');
          setIsProcessing(true);

          try {
            const formData = new FormData();
            formData.append('file', audioBlob, 'audio.webm');
            formData.append('model', 'whisper-large-v3-turbo');

            const res = await fetch('/api/transcribe', {
              method: 'POST',
              body: formData,
            });

            if (!res.ok) throw new Error('Transcription failed');
            const data = await res.json();

            setTranscript('');
            setIsProcessing(false);

            const textToSend = data.text?.trim() || '';
            if (textToSend && !isProcessingRef.current) {
              handleSendRef.current(textToSend);
            }
          } catch {
            showError('Audio transcription failed. Try Browser Built-in mode.');
            setTranscript('');
            setIsProcessing(false);
          }
        };
        mediaRecorder.stop();
      }
    }
  }, [sttModel, showError]);

  const stopSpeaking = () => {
    audioRef.current?.pause();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setPulseIntensity(0);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
  };

  const replayAudio = async (msg: VoiceMessage) => {
    if (msg.audioUrl) {
      stopSpeaking();
      const audio = new Audio(msg.audioUrl);
      audioRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      setIsSpeaking(true);
      await audio.play().catch(() => fallbackSpeak(msg.text));
    } else {
      await speakText(msg.text, msg);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/[0.065] bg-[#09090C]/80 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
            <Mic className="w-4 h-4 text-[#A5B0FF]" />
          </div>
          <div>
            <h1 className="text-[15px] font-semibold text-[#F4F4F6] tracking-tight">
              Voice Studio
            </h1>
            <p className="text-[12px] text-[#6E6E82]">
              {activeModel.label.split(' (')[0]}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {VOICES.find((v) => v.id === selectedVoice)?.label} voice
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAudioEnabled((v) => !v)}
            aria-label={audioEnabled ? 'Mute voice output' : 'Enable voice output'}
            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
              audioEnabled
                ? 'bg-[#6D7CFF]/12 border-[#6D7CFF]/25 text-[#A5B0FF]'
                : 'bg-[#15151B] border-white/[0.08] text-[#6E6E82]'
            }`}
          >
            {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-label="Voice settings"
            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
              showSettings
                ? 'bg-[#6D7CFF]/12 border-[#6D7CFF]/25 text-[#A5B0FF]'
                : 'bg-[#15151B] border-white/[0.08] text-[#A1A1B5] hover:text-[#F4F4F6]'
            }`}
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Settings Drawer */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="shrink-0 border-b border-white/[0.065] bg-[#0E0E12] overflow-hidden"
          >
            <div className="max-w-4xl mx-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="space-y-2">
                <p className="text-[12px] font-medium text-[#A1A1B5]">Voice</p>
                <div className="space-y-1.5">
                  {VOICES.map((voice) => (
                    <button
                      key={voice.id}
                      type="button"
                      onClick={() => setSelectedVoice(voice.id)}
                      className={`w-full px-3 py-2 rounded-lg text-left border transition-colors ${
                        selectedVoice === voice.id
                          ? 'bg-[#6D7CFF]/15 border-[#6D7CFF]/35 text-[#F4F4F6]'
                          : 'bg-[#15151B] border-white/[0.06] text-[#C8C8DA] hover:border-white/[0.14]'
                      }`}
                    >
                      <div className="text-[13px] font-medium">{voice.label}</div>
                      <div className="text-[11px] text-[#6E6E82]">{voice.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[12px] font-medium text-[#A1A1B5]">Language</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setSelectedLang(lang.code)}
                      className={`px-2.5 py-2 rounded-lg text-[12px] font-medium border transition-colors text-left truncate ${
                        selectedLang === lang.code
                          ? 'bg-[#6D7CFF]/15 border-[#6D7CFF]/35 text-[#F4F4F6]'
                          : 'bg-[#15151B] border-white/[0.06] text-[#C8C8DA] hover:border-white/[0.14]'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-[12px] font-medium text-[#A1A1B5]">Speech recognition</p>
                  {[
                    { id: 'browser', label: 'Browser Built-in' },
                    { id: 'whisper', label: 'Server Whisper' },
                  ].map((stt) => (
                    <button
                      key={stt.id}
                      type="button"
                      onClick={() => setSttModel(stt.id)}
                      className={`w-full px-3 py-2 rounded-lg text-[12.5px] font-medium border text-left transition-colors ${
                        sttModel === stt.id
                          ? 'bg-[#6D7CFF]/15 border-[#6D7CFF]/35 text-[#F4F4F6]'
                          : 'bg-[#15151B] border-white/[0.06] text-[#C8C8DA] hover:border-white/[0.14]'
                      }`}
                    >
                      {stt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                  <span className="text-[13px] text-[#C8C8DA]">Auto-speak replies</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoSpeak}
                    onClick={() => setAutoSpeak((v) => !v)}
                    className={`w-10 h-5 rounded-full transition-colors relative ${
                      autoSpeak ? 'bg-[#6D7CFF]' : 'bg-white/[0.12]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        autoSpeak ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error banner */}
      <AnimatePresence>
        {errorBanner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mx-4 sm:mx-6 mt-3 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/30 text-[#FECDD3] text-[12.5px]"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-[#FB7185] shrink-0" />
              <span className="truncate">{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="Dismiss error"
              className="p-1 text-[#FB7185] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-4 hide-scrollbar max-w-3xl w-full mx-auto">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center px-4 py-8">
            <h2 className="text-[clamp(1.6rem,3.2vw,2.2rem)] font-semibold tracking-[-0.025em] text-gradient-landing [text-wrap:balance]">
              Speak naturally in any language
            </h2>
            <p className="text-[14px] text-[#A1A1B5] max-w-sm mt-2 leading-relaxed">
              Hold the orb below to talk, or tap a starter phrase in Tamil or English.
            </p>
            <div className="flex flex-wrap gap-2 mt-6 justify-center">
              {['Hello!', 'Tell me a fun fact', 'எப்படி இருக்கீங்க?', 'Explain AI simply'].map(
                (suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleSendMessage(suggestion)}
                    className="px-3.5 py-2 rounded-lg surface-glass hover:border-[#6D7CFF]/35 text-[#E2E2EC] text-[13px] transition-colors"
                  >
                    {suggestion}
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className="max-w-[82%]">
              <div
                className={`px-4 py-3 rounded-2xl text-[14px] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#6D7CFF] text-[#09090C] font-medium rounded-br-md'
                    : 'surface-glass text-[#E2E2EC] rounded-bl-md'
                }`}
              >
                {msg.text}
              </div>
              <div className="flex items-center gap-2.5 mt-1.5 px-1 text-[11.5px] text-[#6E6E82] tabular-nums">
                <span>
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                {msg.role === 'assistant' && audioEnabled && (
                  <button
                    type="button"
                    onClick={() => replayAudio(msg)}
                    className="text-[#A5B0FF] hover:text-white transition-colors flex items-center gap-1"
                  >
                    <Volume2 className="w-3 h-3" /> Replay
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ))}

        {isProcessing && (
          <div className="flex justify-start">
            <div className="surface-glass px-4 py-3 rounded-2xl rounded-bl-md flex items-center gap-2 text-[13.5px] text-[#A1A1B5]">
              <Loader2 className="w-4 h-4 text-[#8491FF] animate-spin" />
              <span>Thinking...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Voice Orb Dock */}
      <div className="shrink-0 flex flex-col items-center justify-center pb-8 pt-3 px-4 relative border-t border-white/[0.06] bg-[#09090C]/80 backdrop-blur-xl">
        <div className="min-h-[32px] mb-4 text-center max-w-xl w-full">
          {transcript && (
            <p className="text-[15px] sm:text-[17px] font-medium text-[#F4F4F6] truncate">
              {transcript}
            </p>
          )}
        </div>

        <div className="relative flex items-center justify-center">
          {(isListening || isSpeaking) && (
            <div
              className="absolute rounded-full bg-[#6D7CFF]/20 blur-xl pointer-events-none transition-transform duration-100"
              style={{
                width: '132px',
                height: '132px',
                transform: `scale(${1 + pulseIntensity * 0.45})`,
              }}
            />
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              if (!isProcessing && !isListening) startListening();
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              if (isListening) stopListening();
            }}
            onPointerLeave={(e) => {
              e.preventDefault();
              if (isListening) stopListening();
            }}
            onContextMenu={(e) => e.preventDefault()}
            disabled={isProcessing}
            aria-label={isListening ? 'Release to send' : 'Hold to speak'}
            className={`relative z-10 w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center transition-all duration-150 touch-none border ${
              isProcessing
                ? 'bg-[#15151B] border-white/[0.1] opacity-60 cursor-not-allowed'
                : isListening
                  ? 'bg-[#6D7CFF] border-[#A5B0FF] scale-105 shadow-[0_0_40px_rgba(109,124,255,0.55)]'
                  : 'bg-[#6D7CFF]/18 hover:bg-[#6D7CFF]/28 border-[#6D7CFF]/45 shadow-[0_12px_32px_-12px_rgba(109,124,255,0.5)]'
            }`}
            style={{
              transform: isSpeaking ? `scale(${1 + pulseIntensity * 0.14})` : undefined,
            }}
          >
            {isProcessing ? (
              <Loader2 className="w-8 h-8 text-[#A1A1B5] animate-spin" />
            ) : (
              <Mic className={`w-8 h-8 ${isListening ? 'text-[#09090C]' : 'text-[#E2E5FF]'}`} />
            )}
          </button>
        </div>

        <p className="mt-4 text-[13px] text-[#A1A1B5]">
          {isProcessing
            ? 'Generating reply...'
            : isListening
              ? 'Listening — release to send'
              : isSpeaking
                ? 'Speaking...'
                : 'Hold to speak'}
        </p>

        {isSpeaking && (
          <button
            type="button"
            onClick={stopSpeaking}
            aria-label="Stop speaking"
            className="absolute right-6 bottom-8 h-10 px-3.5 rounded-lg bg-[#FB7185]/15 hover:bg-[#FB7185]/25 border border-[#FB7185]/35 text-[#FECDD3] text-[12.5px] font-medium flex items-center gap-1.5 transition-colors"
          >
            <X className="w-4 h-4" /> Stop
          </button>
        )}
      </div>
    </div>
  );
}
