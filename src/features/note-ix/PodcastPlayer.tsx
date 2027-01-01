import React, { useState, useEffect } from 'react';
import { Play, Pause, Square, User, Mic, Loader2, AlertCircle, X } from 'lucide-react';
import { aiChat, type AIModel } from '../../services/aiEngine';
import { Notebook, NoteIXMessage } from './NoteIXTypes';

interface Turn {
  host: string;
  text: string;
}

interface PodcastPlayerProps {
  content: string;
  currentModel: AIModel;
  setNotebook?: React.Dispatch<React.SetStateAction<Notebook>>;
}

export function PodcastPlayer({ content, currentModel, setNotebook }: PodcastPlayerProps) {
  const [extraScript, setExtraScript] = useState<Turn[] | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTurnIndex, setCurrentTurnIndex] = useState(-1);
  const [interactiveMode, setInteractiveMode] = useState(false);
  const [question, setQuestion] = useState('');
  const [isGeneratingTangent, setIsGeneratingTangent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const getSynth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

  const parsedScript = React.useMemo<Turn[]>(() => {
    try {
      const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
      const rawJson = jsonMatch ? jsonMatch[1] : content.replace(/```json|```/g, '');
      const parsed = JSON.parse(rawJson);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [content]);

  const script = extraScript ?? parsedScript;

  const speakTurnRef = React.useRef<(index: number, turns: Turn[]) => void>(() => {});
  useEffect(() => {
    speakTurnRef.current = (index: number, turns: Turn[]) => {
      const synth = getSynth();
      if (!synth || index >= turns.length) {
        setIsPlaying(false);
        setCurrentTurnIndex(-1);
        return;
      }

      setCurrentTurnIndex(index);
      const turn = turns[index];
      const utterance = new SpeechSynthesisUtterance(turn.text);

      const voices = synth.getVoices();
      if (turn.host === '1' || turn.host?.toLowerCase() === 'host 1') {
        utterance.voice = voices.find(v => v.name.includes('Male') || v.name.includes('Google UK English Male')) || voices[0];
        utterance.pitch = 0.92;
      } else {
        utterance.voice = voices.find(v => v.name.includes('Female') || v.name.includes('Google UK English Female')) || voices[0];
        utterance.pitch = 1.08;
      }

      utterance.onend = () => {
        speakTurnRef.current(index + 1, turns);
      };

      synth.speak(utterance);
    };
  }, []);

  const handlePlayPause = () => {
    const synth = getSynth();
    if (!synth) {
      setErrorMsg('Speech playback is not supported in this browser.');
      return;
    }
    setErrorMsg(null);
    if (isPlaying) {
      synth.pause();
      setIsPlaying(false);
    } else if (synth.paused) {
      synth.resume();
      setIsPlaying(true);
    } else {
      setIsPlaying(true);
      speakTurnRef.current(0, script);
    }
  };

  const handleStop = () => {
    getSynth()?.cancel();
    setIsPlaying(false);
    setCurrentTurnIndex(-1);
  };

  const askQuestion = async () => {
    if (!question.trim()) return;

    getSynth()?.pause();
    setIsPlaying(false);
    setIsGeneratingTangent(true);
    setErrorMsg(null);

    try {
      const prompt = `You are two podcast hosts (Host 1 and Host 2) currently discussing a topic. The user has interrupted the podcast to ask a question: "${question}".

Please generate a 2-turn tangent addressing the question directly to the user in a conversational, podcast tone, then transition back to the main topic.

Format your response as a JSON array of dialogue turns:
[
  { "host": "1", "text": "Great question from the listener! ..." },
  { "host": "2", "text": "Exactly. And to add to that..." }
]`;

      const response = await aiChat([{ role: 'user', content: prompt }], undefined, currentModel);

      const jsonMatch = response.match(/```json\n([\s\S]*?)\n```/);
      const rawJson = jsonMatch ? jsonMatch[1] : response.replace(/```json|```/g, '');
      const parsedTangent = JSON.parse(rawJson);

      if (Array.isArray(parsedTangent)) {
        const insertIndex = currentTurnIndex + 1;
        const newScript = [...script];
        newScript.splice(insertIndex, 0, ...parsedTangent);
        setExtraScript(newScript);

        if (setNotebook) {
          const userMsg: NoteIXMessage = { id: Math.random().toString(36).slice(2), role: 'user', content: question, timestamp: Date.now() };
          const aiMsgContent = parsedTangent.map(t => `**Host ${t.host}:** ${t.text}`).join('\n\n');
          const aiMsg: NoteIXMessage = { id: Math.random().toString(36).slice(2), role: 'assistant', content: aiMsgContent, timestamp: Date.now() + 1 };

          setNotebook(prev => ({
            ...prev,
            chatHistory: [...prev.chatHistory, userMsg, aiMsg]
          }));
        }

        setInteractiveMode(false);
        setQuestion('');
        setIsPlaying(true);
        speakTurnRef.current(insertIndex, newScript);
      }
    } catch {
      setErrorMsg('Could not generate a response for that question. Try again.');
    } finally {
      setIsGeneratingTangent(false);
    }
  };

  useEffect(() => {
    return () => {
      getSynth()?.cancel();
    };
  }, []);

  if (script.length === 0) {
    return <div className="text-[#A1A1B5] text-xs p-4 text-center">Could not parse audio overview script.</div>;
  }

  return (
    <div className="flex flex-col h-full bg-[#0E0E12] border border-white/[0.08] rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-3 bg-[#15151B]/80 border-b border-white/[0.07]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#6D7CFF]/15 border border-[#6D7CFF]/25 flex items-center justify-center">
            <Mic className="w-4 h-4 text-[#8491FF]" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-[#F4F4F6]">Audio Overview</h4>
            <p className="text-[11px] text-[#6E6E82]">{script.length} dialogue turns</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setInteractiveMode(!interactiveMode);
              if (isPlaying) handlePlayPause();
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
              interactiveMode
                ? 'bg-[#6D7CFF] text-white'
                : 'bg-white/[0.04] text-[#A1A1B5] hover:bg-white/[0.08] hover:text-[#F4F4F6] border border-white/[0.07]'
            }`}
          >
            Ask
          </button>
          <button
            onClick={handlePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center transition-colors text-[#F4F4F6]"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            onClick={handleStop}
            aria-label="Stop"
            className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 flex items-center justify-center transition-colors text-red-400"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2 bg-red-500/10 border-b border-red-500/20 flex items-center justify-between gap-2 text-xs text-red-300">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {errorMsg}
          </span>
          <button onClick={() => setErrorMsg(null)} className="text-red-300/70 hover:text-red-200" aria-label="Dismiss error">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {interactiveMode && (
        <div className="p-3 bg-[#6D7CFF]/[0.07] border-b border-[#6D7CFF]/20 flex gap-2">
          <input
            type="text"
            placeholder="Interrupt and ask a question..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && askQuestion()}
            disabled={isGeneratingTangent}
            className="flex-1 bg-[#09090C] border border-white/[0.1] rounded-lg px-3 py-1.5 text-xs text-[#F4F4F6] placeholder-[#6E6E82] focus:outline-none focus:border-[#6D7CFF]/50"
          />
          <button
            onClick={askQuestion}
            disabled={isGeneratingTangent || !question.trim()}
            className="px-3 py-1.5 bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-white font-medium rounded-lg text-xs flex items-center gap-1.5 transition-colors"
          >
            {isGeneratingTangent ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Ask'}
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 hide-scrollbar">
        {script.map((turn, i) => (
          <div
            key={i}
            className={`flex gap-2.5 transition-opacity duration-200 ${
              currentTurnIndex === i ? 'opacity-100' : currentTurnIndex === -1 ? 'opacity-90' : 'opacity-45'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center border ${
                turn.host === '1'
                  ? 'bg-[#6D7CFF]/12 border-[#6D7CFF]/25 text-[#8491FF]'
                  : 'bg-white/[0.05] border-white/[0.08] text-[#A1A1B5]'
              }`}
            >
              <User className="w-3.5 h-3.5" />
            </div>
            <div
              className={`flex-1 px-3 py-2 rounded-xl border ${
                currentTurnIndex === i
                  ? 'bg-[#6D7CFF]/[0.08] border-[#6D7CFF]/30'
                  : 'bg-[#15151B]/60 border-white/[0.06]'
              }`}
            >
              <span className="text-[11px] font-medium block mb-0.5 text-[#6E6E82]">
                Host {turn.host}
              </span>
              <p className="text-xs text-[#E4E4EA] leading-relaxed">
                {turn.text}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
