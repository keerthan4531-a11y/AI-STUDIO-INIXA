"use client";
import React, { useState } from 'react';
import { Notebook, StudioArtifact, NoteIXMessage } from './NoteIXTypes';
import { aiChat, type AIModel } from '../../services/aiEngine';
import { Sparkles, Headphones, Layers, LineChart, Network, Mic, LayoutDashboard, GraduationCap, List, FileText, Loader2, X, Globe, AlertCircle } from 'lucide-react';
import { PodcastPlayer } from './PodcastPlayer';
import { SlideDeckViewer } from './SlideDeckViewer';
import { MessageContent } from '../chat/MessageContent';

export function StudioPanel({ notebook, setNotebook, currentModel }: { notebook: Notebook; setNotebook: React.Dispatch<React.SetStateAction<Notebook>>; currentModel: AIModel; }) {
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isGeneratingTool, setIsGeneratingTool] = useState<string | null>(null);
  const [researchQuery, setResearchQuery] = useState('');
  const [isResearching, setIsResearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDeepResearch = async () => {
    if (!researchQuery.trim()) return;
    setIsResearching(true);
    setErrorMsg(null);
    try {
      const searchPrompt = `Generate 3 realistic web search results for the query: "${researchQuery}".
Format as JSON array with { "title": "...", "url": "https://...", "description": "..." }. Return ONLY JSON.`;
      const searchResponse = await aiChat([{ role: 'user', content: searchPrompt, id: 's', timestamp: 1 }]);
      let results: Array<{ title: string; description: string }> = [];
      try {
        results = JSON.parse(searchResponse.replace(/```json/g, '').replace(/```/g, '').trim());
      } catch {
        throw new Error('Failed to parse search results');
      }

      const scrapePrompt = `You are a research summarizer. For each of the following topics, write a detailed 500-word briefing report rich in clear explanations and structured facts.
Topics:
${results.map(r => `- ${r.title}: ${r.description}`).join('\n')}

Format your response like this:
---
TITLE: [Title 1]
URL: [URL 1]
CONTENT:
[Detailed report...]`;
      const simulatedContent = await aiChat([{ role: 'user', content: scrapePrompt, id: 'scrape', timestamp: 1 }]);

      const newSource = {
        id: Math.random().toString(36).slice(2, 11),
        title: `Research: ${researchQuery}`,
        type: 'url' as const,
        content: simulatedContent,
        addedAt: Date.now()
      };

      setNotebook(prev => ({ ...prev, sources: [...prev.sources, newSource] }));
      setResearchQuery('');
    } catch {
      setErrorMsg('Deep research failed. Please try again with a different topic.');
    } finally {
      setIsResearching(false);
    }
  };

  const generateAudioOverview = async () => {
    setIsGeneratingAudio(true);
    setErrorMsg(null);
    try {
      const sourceTexts = notebook.sources.map((s, i) => `[Source ${i + 1}: ${s.title}]\n${s.content}`).join('\n\n');
      const prompt = `You are an expert podcast producer. Based on the following sources, write a compelling, conversational 2-person podcast script (Host 1 and Host 2). The hosts should discuss the key themes, ask each other questions, and make it engaging.

Format your response as a JSON array of dialogue turns:
[
  { "host": "1", "text": "Welcome to our deep dive..." },
  { "host": "2", "text": "That's right! Today we're looking at..." }
]

Sources:
${sourceTexts}`;

      const response = await aiChat([{ role: 'user', content: prompt }], undefined, currentModel);

      const newArtifact: StudioArtifact = {
        id: Math.random().toString(36).slice(2, 11),
        type: 'audio_overview',
        title: 'Audio Overview',
        content: response,
        createdAt: Date.now()
      };

      setNotebook(prev => ({ ...prev, artifacts: [newArtifact, ...prev.artifacts] }));
    } catch {
      setErrorMsg('Failed to generate Audio Overview. Check your active model and try again.');
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const generateStudyTool = async (typeId: string, label: string) => {
    setIsGeneratingTool(typeId);
    setErrorMsg(null);
    try {
      const sourceTexts = notebook.sources.map((s, i) => `[Source ${i + 1}: ${s.title}]\n${s.content}`).join('\n\n');

      let prompt = `Based on the following sources, generate a ${label}.\n\nSources:\n${sourceTexts}`;
      if (typeId === 'summary') prompt = `Write a comprehensive executive briefing document summarizing the key points from the following sources. Use markdown formatting.\n\nSources:\n${sourceTexts}`;
      if (typeId === 'faq') prompt = `Generate a list of Frequently Asked Questions (FAQ) with detailed answers based on the following sources. Use markdown formatting.\n\nSources:\n${sourceTexts}`;
      if (typeId === 'timeline') prompt = `Extract a chronological timeline of events, processes, or historical points from the following sources. Use markdown formatting.\n\nSources:\n${sourceTexts}`;
      if (typeId === 'study') prompt = `Create a comprehensive Study Guide from the following sources. Include key terms, concepts, and a quick summary. Use markdown formatting.\n\nSources:\n${sourceTexts}`;
      if (typeId === 'mind_map') prompt = `Generate a comprehensive mind map representing the core concepts and their relationships from the following sources. Output ONLY valid Mermaid.js 'graph TD' syntax. Do not wrap in markdown code blocks.\n\nSources:\n${sourceTexts}`;
      if (typeId === 'flashcards') prompt = `Create an interactive flashcard deck from the following sources. Output ONLY a valid JSON array of objects with "q" (question) and "a" (answer). Do not wrap in markdown blocks. Generate at least 10 cards.\n\nSources:\n${sourceTexts}`;
      if (typeId === 'slide_deck') prompt = `You are an expert Presentation Designer creating a modern presentation deck.
Based on the following sources, create a clean presentation deck using fluid cards.

Format your response STRICTLY as a raw JSON object (without markdown blocks) matching this schema:
{
  "theme": "obsidian_aurora",
  "cards": [
    {
      "layout": "hero",
      "title": "Main Title",
      "subtitle": "Optional subtitle",
      "content": "Paragraph text (used for split layouts)",
      "bullets": ["Point 1", "Point 2"],
      "image_prompt": "A minimal architectural editorial visual..."
    }
  ]
}

Generate 5-8 engaging cards.
Sources:
${sourceTexts}`;

      const response = await aiChat([{ role: 'user', content: prompt }], undefined, currentModel);

      const typeMap: Record<string, StudioArtifact['type']> = {
        summary: 'briefing_doc',
        faq: 'faq',
        timeline: 'timeline',
        study: 'study_guide',
        slide_deck: 'slide_deck',
        mind_map: 'mind_map',
        flashcards: 'flashcards'
      };

      const newArtifact: StudioArtifact = {
        id: Math.random().toString(36).slice(2, 11),
        type: typeMap[typeId],
        title: label,
        content: response,
        createdAt: Date.now()
      };

      setNotebook(prev => {
        const userMsg: NoteIXMessage = {
          id: Math.random().toString(36).slice(2, 11),
          role: 'user',
          content: `Generate a ${label}`,
          timestamp: Date.now()
        };
        const aiMsg: NoteIXMessage = {
          id: Math.random().toString(36).slice(2, 11),
          role: 'assistant',
          content: ['slide_deck', 'mind_map', 'flashcards'].includes(typeId)
            ? `I have created the ${label}.`
            : response,
          artifactId: ['slide_deck', 'mind_map', 'flashcards'].includes(typeId) ? newArtifact.id : undefined,
          timestamp: Date.now() + 1
        };

        return {
          ...prev,
          artifacts: [newArtifact, ...prev.artifacts],
          chatHistory: [...prev.chatHistory, userMsg, aiMsg]
        };
      });
    } catch {
      setErrorMsg(`Failed to generate ${label}. Please try again.`);
    } finally {
      setIsGeneratingTool(null);
    }
  };

  return (
    <div className="flex-1 w-full flex flex-col h-full bg-transparent relative z-10">
      <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#F4F4F6] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#8491FF]" />
          Studio
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 hide-scrollbar">
        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300 flex items-start justify-between gap-2">
            <span className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </span>
            <button onClick={() => setErrorMsg(null)} className="text-red-300/70 hover:text-red-200" aria-label="Dismiss error">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Audio Overview Card */}
        <div className="bg-[#15151B]/80 border border-white/[0.08] rounded-2xl p-4 relative overflow-hidden">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#F4F4F6]">Audio Overview</h3>
              <p className="text-xs text-[#A1A1B5] mt-1 leading-relaxed">
                Two-host podcast script synthesized from your sources.
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4 text-[#8491FF]" />
            </div>
          </div>

          <button
            onClick={generateAudioOverview}
            disabled={isGeneratingAudio || notebook.sources.length === 0}
            className="w-full py-2.5 px-4 rounded-xl bg-[#6D7CFF] hover:bg-[#8491FF] disabled:bg-white/[0.05] disabled:text-[#6E6E82] text-white transition-colors flex items-center justify-center gap-2 text-sm font-medium"
          >
            {isGeneratingAudio ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Writing script...
              </>
            ) : (
              <>
                <Headphones className="w-4 h-4" />
                Generate podcast
              </>
            )}
          </button>
        </div>

        {/* Research Card */}
        <div className="bg-[#15151B]/60 border border-white/[0.07] rounded-2xl p-4">
          <h3 className="text-xs font-semibold text-[#F4F4F6] mb-1 flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-[#8491FF]" />
            Quick research note
          </h3>
          <p className="text-xs text-[#6E6E82] mb-3">
            Compile a briefing on any topic and attach it as a source.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={researchQuery}
              onChange={e => setResearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleDeepResearch()}
              disabled={isResearching}
              placeholder="Solid state batteries"
              className="flex-1 bg-[#09090C] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-[#F4F4F6] placeholder:text-[#6E6E82] outline-none focus:border-[#6D7CFF]/50"
            />
            <button
              onClick={handleDeepResearch}
              disabled={!researchQuery.trim() || isResearching}
              aria-label="Run research"
              className="bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-white px-3 rounded-xl transition-colors flex items-center justify-center"
            >
              {isResearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Study Tools Grid */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-medium text-[#6E6E82] px-1">Study tools</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'summary', icon: FileText, label: 'Briefing doc' },
              { id: 'faq', icon: List, label: 'FAQ' },
              { id: 'timeline', icon: LayoutDashboard, label: 'Timeline' },
              { id: 'study', icon: GraduationCap, label: 'Study guide' },
              { id: 'slide_deck', icon: LineChart, label: 'Slide deck' },
              { id: 'flashcards', icon: Layers, label: 'Flashcards' },
              { id: 'mind_map', icon: Network, label: 'Mind map' }
            ].map(action => (
              <button
                key={action.id}
                onClick={() => generateStudyTool(action.id, action.label)}
                disabled={isGeneratingTool !== null || notebook.sources.length === 0}
                className="p-3 rounded-xl bg-[#15151B]/60 border border-white/[0.07] hover:bg-[#15151B] hover:border-[#6D7CFF]/35 transition-colors flex flex-col items-start gap-2 text-left disabled:opacity-35"
              >
                <div className="p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06]">
                  {isGeneratingTool === action.id ? (
                    <Loader2 className="w-4 h-4 text-[#8491FF] animate-spin" />
                  ) : (
                    <action.icon className="w-4 h-4 text-[#A1A1B5]" />
                  )}
                </div>
                <span className="text-xs font-medium text-[#E4E4EA]">
                  {isGeneratingTool === action.id ? 'Generating...' : action.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Artifacts */}
        {notebook.artifacts.length > 0 && (
          <div className="pt-2 space-y-3">
            <h3 className="text-xs font-medium text-[#6E6E82] px-1">Artifacts</h3>
            <div className="space-y-3">
              {notebook.artifacts.filter(a => a.type !== 'slide_deck').map(artifact => (
                <div key={artifact.id} className="bg-[#15151B]/70 border border-white/[0.07] rounded-xl p-3.5 relative group">
                  <button
                    onClick={() => setNotebook(prev => ({ ...prev, artifacts: prev.artifacts.filter(a => a.id !== artifact.id) }))}
                    className="absolute top-3 right-3 text-[#6E6E82] hover:text-red-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all"
                    aria-label={`Delete ${artifact.title}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <div className="mb-3 pr-6">
                    <h4 className="text-xs font-semibold text-[#F4F4F6] flex items-center gap-2">
                      {artifact.type === 'audio_overview' ? (
                        <Headphones className="w-3.5 h-3.5 text-[#8491FF]" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-[#A1A1B5]" />
                      )}
                      {artifact.title}
                    </h4>
                    <span className="text-[11px] text-[#6E6E82] mt-0.5 block">
                      {new Date(artifact.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {artifact.type === 'audio_overview' ? (
                    <div className="h-[300px]">
                      <PodcastPlayer content={artifact.content} currentModel={currentModel} setNotebook={setNotebook} />
                    </div>
                  ) : artifact.type === 'slide_deck' ? (
                    <SlideDeckViewer content={artifact.content} title={artifact.title} />
                  ) : (
                    <div className="max-h-[360px] overflow-y-auto bg-[#09090C] p-3 rounded-lg border border-white/[0.06]">
                      <MessageContent content={artifact.content} isCodex={false} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
