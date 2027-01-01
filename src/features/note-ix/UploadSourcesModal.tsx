import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, Sparkles, Upload, Link as LinkIcon, Video, Cloud, Clipboard, ArrowLeft, Plus, AlertCircle, Loader2 } from 'lucide-react';
import { Notebook, NoteSource } from './NoteIXTypes';
import { aiChat } from '../../services/aiEngine';

interface UploadSourcesModalProps {
  isOpen: boolean;
  onClose: () => void;
  notebook: Notebook;
  setNotebook: React.Dispatch<React.SetStateAction<Notebook>>;
  handleFileUpload: (event: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  processFile: (file: File) => Promise<void>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  isUploading: boolean;
}

export function UploadSourcesModal({ isOpen, onClose, notebook, setNotebook, processFile, fileInputRef, isUploading }: UploadSourcesModalProps) {
  const [activeView, setActiveView] = useState<'main' | 'text' | 'website'>('main');
  const [textInput, setTextInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [searchStatus, setSearchStatus] = useState<'idle' | 'searching' | 'completed'>('idle');
  const [searchResults, setSearchResults] = useState<Array<{ title: string; url: string; description: string; sourceName?: string }>>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!isOpen || !mounted) return null;

  const handleAddText = () => {
    if (!textInput.trim()) return;
    const newSource: NoteSource = {
      id: Math.random().toString(36).slice(2, 11),
      title: 'Pasted text note',
      type: 'text',
      content: textInput.trim(),
      addedAt: Date.now()
    };
    setNotebook(prev => ({ ...prev, sources: [...prev.sources, newSource] }));
    setTextInput('');
    setErrorMsg(null);
    setActiveView('main');
    onClose();
  };

  const handleAddWebsite = async () => {
    if (!urlInput.trim()) return;
    setIsFetchingUrl(true);
    setErrorMsg(null);

    try {
      const url = urlInput.trim();
      let resultText = '';
      const isYoutube = url.includes('youtube.com') || url.includes('youtu.be');

      if (isYoutube) {
        const prompt = `Summarize the likely topics and create a structured study note outline for this YouTube URL: ${url}.`;
        resultText = await aiChat([{ role: 'user', content: prompt, id: 'yt', timestamp: 1 }]);
      } else {
        const response = await fetch(`/api/parse-document`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url })
        });
        const result = await response.json();
        if (!response.ok || !result.text) {
          throw new Error(result.error || 'Could not extract readable content from that URL.');
        }
        resultText = result.text;
      }

      const newSource: NoteSource = {
        id: Math.random().toString(36).slice(2, 11),
        title: isYoutube ? `YouTube: ${url}` : url,
        type: isYoutube ? 'youtube' : 'url',
        content: resultText,
        addedAt: Date.now()
      };
      setNotebook(prev => ({ ...prev, sources: [...prev.sources, newSource] }));
      setUrlInput('');
      setActiveView('main');
      onClose();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to extract content from that URL.');
    } finally {
      setIsFetchingUrl(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearchStatus('searching');
    setErrorMsg(null);

    try {
      const prompt = `Suggest 3 useful research angles/sources for the topic: "${searchQuery}".
Return ONLY a valid JSON array of objects with no markdown formatting:
[
  { "title": "Example Title | Org", "url": "https://example.com/page", "description": "A short 1-sentence description.", "sourceName": "Example" }
]`;

      const response = await aiChat([{ role: 'user', content: prompt, id: '1', timestamp: 1 }]);
      const cleanJson = response.replace(/```json/g, '').replace(/```/g, '').trim();
      const results = JSON.parse(cleanJson);
      setSearchResults(Array.isArray(results) ? results.slice(0, 3) : []);
      setSearchStatus('completed');
    } catch {
      setSearchStatus('idle');
      setErrorMsg('Could not compile research suggestions right now. Please try again.');
    }
  };

  const handleImportSearch = async () => {
    setIsImporting(true);
    setErrorMsg(null);

    try {
      const prompt = `Write concise, structured research briefings for each of these topics:
${searchResults.map(r => `- ${r.title}: ${r.description}`).join('\n')}

Format each section with:
---
TITLE: [Title]
CONTENT:
[Structured briefing...]`;

      const compiledContent = await aiChat([{ role: 'user', content: prompt, id: 'scrape', timestamp: 1 }]);

      const newSource: NoteSource = {
        id: Math.random().toString(36).slice(2, 11),
        title: `Research: ${searchQuery}`,
        type: 'url',
        content: compiledContent,
        addedAt: Date.now()
      };
      setNotebook(prev => ({ ...prev, sources: [...prev.sources, newSource] }));
      setSearchQuery('');
      setSearchStatus('idle');
      setSearchResults([]);
      onClose();
    } catch {
      setErrorMsg('Failed to import research notes. Please try again.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleDeleteSearch = () => {
    setSearchQuery('');
    setSearchStatus('idle');
    setSearchResults([]);
    setErrorMsg(null);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
      onClose();
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl surface-refractive rounded-2xl flex flex-col relative overflow-hidden max-h-[85vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.07]">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F6]">Add sources</h2>
            <p className="text-xs text-[#6E6E82] mt-0.5">Ground your workspace with documents, URLs, or notes.</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors rounded-lg hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 hide-scrollbar">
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

          {activeView === 'main' ? (
            <div className="space-y-5">
              {/* Research input */}
              <div className="bg-[#09090C] border border-white/[0.1] focus-within:border-[#6D7CFF]/50 rounded-xl p-1.5 flex items-center gap-2 transition-colors">
                <input
                  type="text"
                  placeholder="Compile a research briefing on a topic..."
                  className="flex-1 bg-transparent text-[#F4F4F6] placeholder-[#6E6E82] outline-none text-sm px-3 py-2"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSearch()}
                />
                <button
                  onClick={handleSearch}
                  disabled={!searchQuery.trim() || searchStatus === 'searching'}
                  aria-label="Search topic"
                  className="h-9 px-3.5 bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Search className="w-3.5 h-3.5" />
                  Research
                </button>
              </div>

              {searchStatus === 'idle' ? (
                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
                  onDrop={handleDrop}
                  className={`rounded-2xl border border-dashed p-10 flex flex-col items-center justify-center text-center transition-colors ${
                    isDragging
                      ? 'border-[#6D7CFF] bg-[#6D7CFF]/[0.08]'
                      : 'border-white/[0.12] bg-[#09090C]/60'
                  }`}
                >
                  <div className="w-11 h-11 rounded-xl bg-[#15151B] border border-white/[0.08] flex items-center justify-center mb-4">
                    <Upload className="w-5 h-5 text-[#8491FF]" />
                  </div>
                  <h3 className="text-sm font-semibold text-[#F4F4F6]">Drop files to upload</h3>
                  <p className="text-xs text-[#6E6E82] mt-1 mb-6">PDF, DOCX, EPUB, TXT, Markdown, or images</p>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="flex items-center gap-2 px-4 py-2 bg-[#6D7CFF] hover:bg-[#8491FF] rounded-lg text-xs font-medium text-white transition-colors disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload file
                    </button>

                    <button
                      onClick={() => { setErrorMsg(null); setActiveView('website'); }}
                      className="flex items-center gap-2 px-4 py-2 bg-[#15151B] hover:bg-white/[0.08] border border-white/[0.1] rounded-lg text-xs font-medium text-[#F4F4F6] transition-colors"
                    >
                      <LinkIcon className="w-3.5 h-3.5 text-[#A1A1B5]" />
                      <Video className="w-3.5 h-3.5 text-[#A1A1B5]" />
                      Website / URL
                    </button>

                    <button
                      onClick={() => { setErrorMsg(null); setActiveView('text'); }}
                      className="flex items-center gap-2 px-4 py-2 bg-[#15151B] hover:bg-white/[0.08] border border-white/[0.1] rounded-lg text-xs font-medium text-[#F4F4F6] transition-colors"
                    >
                      <Clipboard className="w-3.5 h-3.5 text-[#A1A1B5]" />
                      Paste text
                    </button>

                    <button
                      disabled
                      title="Google Drive sync is not connected yet"
                      className="flex items-center gap-2 px-4 py-2 bg-white/[0.02] border border-white/[0.06] rounded-lg text-xs font-medium text-[#6E6E82] cursor-not-allowed"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      Drive (soon)
                    </button>
                  </div>
                </div>
              ) : searchStatus === 'searching' ? (
                <div className="bg-[#09090C]/70 rounded-2xl p-10 border border-white/[0.07] flex flex-col items-center justify-center">
                  <Loader2 className="w-6 h-6 text-[#8491FF] animate-spin mb-3" />
                  <h3 className="text-sm font-medium text-[#F4F4F6]">Gathering research angles...</h3>
                  <p className="text-xs text-[#6E6E82] mt-1">Preparing suggested topics to import.</p>
                </div>
              ) : (
                <div className="bg-[#09090C]/80 rounded-2xl p-5 border border-white/[0.08] space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F4F6]">
                    <Sparkles className="w-4 h-4 text-[#8491FF]" />
                    Suggested research topics
                  </div>
                  <div className="space-y-3">
                    {searchResults.map((result, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[#15151B]/70 border border-white/[0.06]">
                        <h4 className="text-sm font-medium text-[#F4F4F6]">{result.title}</h4>
                        <p className="text-xs text-[#A1A1B5] mt-1 leading-relaxed">{result.description}</p>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.07]">
                    <button
                      onClick={handleDeleteSearch}
                      className="text-xs font-medium text-[#A1A1B5] hover:text-[#F4F4F6] px-3 py-2 rounded-lg transition-colors"
                    >
                      Discard
                    </button>
                    <button
                      onClick={handleImportSearch}
                      disabled={isImporting}
                      className="bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-50 text-white font-medium text-xs px-4 py-2 rounded-lg transition-colors flex items-center gap-1.5"
                    >
                      {isImporting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Importing...
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          Import notes
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <button
                onClick={() => { setErrorMsg(null); setActiveView('main'); }}
                className="flex items-center gap-1.5 text-[#A1A1B5] hover:text-[#F4F4F6] text-xs font-medium transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>

              {activeView === 'text' && (
                <div className="flex flex-col gap-3">
                  <h3 className="text-sm font-semibold text-[#F4F4F6]">Paste text</h3>
                  <textarea
                    className="w-full h-56 bg-[#09090C] border border-white/[0.1] rounded-xl p-3.5 text-sm text-[#F4F4F6] placeholder-[#6E6E82] resize-none outline-none focus:border-[#6D7CFF]/50 transition-colors"
                    placeholder="Paste your copied notes or article text here..."
                    value={textInput}
                    onChange={e => setTextInput(e.target.value)}
                  />
                  <button
                    onClick={handleAddText}
                    disabled={!textInput.trim()}
                    className="self-end px-4 py-2 bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-white text-xs font-medium rounded-lg transition-colors"
                  >
                    Add note source
                  </button>
                </div>
              )}

              {activeView === 'website' && (
                <div className="flex flex-col gap-3">
                  <h3 className="text-sm font-semibold text-[#F4F4F6]">Add a website or YouTube URL</h3>
                  <input
                    type="url"
                    className="w-full bg-[#09090C] border border-white/[0.1] rounded-xl p-3.5 text-sm text-[#F4F4F6] placeholder-[#6E6E82] outline-none focus:border-[#6D7CFF]/50 transition-colors"
                    placeholder="https://example.com/article"
                    value={urlInput}
                    onChange={e => setUrlInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddWebsite()}
                  />
                  <button
                    onClick={handleAddWebsite}
                    disabled={!urlInput.trim() || isFetchingUrl}
                    className="self-end px-4 py-2 bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors"
                  >
                    {isFetchingUrl && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {isFetchingUrl ? 'Fetching...' : 'Fetch content'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-white/[0.07] bg-[#0E0E12] flex items-center gap-4">
          <div className="flex-1 bg-white/[0.08] h-1 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#6D7CFF] transition-all duration-300 rounded-full"
              style={{ width: `${Math.min(100, (notebook.sources.length / 300) * 100)}%` }}
            />
          </div>
          <span className="text-[11px] font-medium text-[#6E6E82] tabular-nums">
            {notebook.sources.length} / 300 sources
          </span>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
