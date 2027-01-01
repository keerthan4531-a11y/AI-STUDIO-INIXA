"use client";
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Globe,
  Search,
  BookOpen,
  Loader2,
  FileText,
  CheckCircle2,
  RefreshCw,
  ChevronDown,
  Download,
  Copy,
  Check,
  ArrowRight,
  AlertCircle,
  X,
  PenLine,
} from 'lucide-react';
import { aiChat, aiWebSearch, aiWebScrape, type AIModel } from '../../services/aiEngine';
import { MessageContent } from '../chat/MessageContent';

interface ResearchLog {
  time: string;
  msg: string;
  type: 'info' | 'success' | 'warn' | 'error';
}

interface ResearchSource {
  title: string;
  url: string;
  domain: string;
  favicon: string;
  status: 'searching' | 'found' | 'reading' | 'done' | 'failed';
}

interface DeepResearchProps {
  currentModel: AIModel;
  setShowModelSelector: (v: boolean) => void;
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFavicon(url: string): string {
  try {
    return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=32`;
  } catch {
    return '';
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const STARTER_TOPICS = [
  'Impact of solid-state batteries on EV range and cost by 2030',
  'How local-first web architectures compare to cloud-only apps',
  'Latest breakthroughs in open-weight multimodal AI models',
];

export function DeepResearchAgent({ currentModel, setShowModelSelector }: DeepResearchProps) {
  const [topic, setTopic] = useState('');
  const [status, setStatus] = useState<'idle' | 'planning' | 'searching' | 'scraping' | 'generating' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<ResearchLog[]>([]);
  const [report, setReport] = useState('');
  const [sources, setSources] = useState<ResearchSource[]>([]);
  const [copied, setCopied] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [editPrompt, setEditPrompt] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [showEditBox, setShowEditBox] = useState(false);

  const logsEndRef = useRef<HTMLDivElement>(null);

  const handleCopy = () => {
    navigator.clipboard.writeText(report).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  const handleDownload = (format: 'md' | 'txt' | 'html') => {
    let content = report;
    let mimeType = 'text/plain;charset=utf-8';

    if (format === 'html') {
      mimeType = 'text/html;charset=utf-8';
      const safeTitle = escapeHtml(topic || 'Research Report');
      const safeJsonReport = JSON.stringify(report).replace(/</g, '\\u003c');
      content = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safeTitle} - Deep Research</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; line-height: 1.68; max-width: 820px; margin: 0 auto; padding: 48px 24px; color: #18181b; background: #fff; }
  pre { background: #f4f4f5; padding: 14px; border-radius: 8px; overflow-x: auto; }
  h1, h2, h3 { letter-spacing: -0.02em; }
  a { color: #4f46e5; }
</style>
<script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js"></script>
</head>
<body>
  <div id="content">Loading report...</div>
  <script>
    const rawMarkdown = ${safeJsonReport};
    const rendered = marked.parse(rawMarkdown);
    document.getElementById('content').innerHTML = window.DOMPurify ? DOMPurify.sanitize(rendered) : rendered;
  </script>
</body>
</html>`;
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DeepResearch_${(topic || 'report').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32)}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const addLog = (msg: string, type: ResearchLog['type'] = 'info') => {
    setLogs((prev) => [...prev, { time: new Date().toLocaleTimeString(), msg, type }]);
  };

  const addSource = (title: string, url: string, sourceStatus: ResearchSource['status'] = 'found') => {
    setSources((prev) => {
      if (prev.find((s) => s.url === url)) {
        return prev.map((s) => (s.url === url ? { ...s, status: sourceStatus } : s));
      }
      return [...prev, { title, url, domain: getDomain(url), favicon: getFavicon(url), status: sourceStatus }];
    });
  };

  const updateSourceStatus = (url: string, newStatus: ResearchSource['status']) => {
    setSources((prev) => prev.map((s) => (s.url === url ? { ...s, status: newStatus } : s)));
  };

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs.length]);

  const startResearch = async (overrideTopic?: string) => {
    const activeTopic = (overrideTopic ?? topic).trim();
    if (!activeTopic || (status !== 'idle' && status !== 'done')) return;

    if (overrideTopic) setTopic(overrideTopic);
    setErrorBanner(null);
    setStatus('planning');
    setProgress(5);
    setLogs([]);
    setReport('');
    setSources([]);

    addLog(`Starting research on: "${activeTopic}"`, 'info');

    try {
      addLog('Generating targeted search queries...', 'info');
      const queryPrompt = `Generate 3 distinct search queries to thoroughly research the following topic: "${activeTopic}". Return ONLY the queries separated by newlines. No quotes, no numbers.`;
      const queriesRes = await aiChat([{ role: 'user', content: queryPrompt }], undefined, currentModel);
      const queries = queriesRes
        .split('\n')
        .map((q) => q.trim().replace(/^[-*0-9.]+\s*/, ''))
        .filter((q) => q.length > 5)
        .slice(0, 3);

      addLog(`Generated ${queries.length} queries.`, 'success');
      setProgress(15);

      setStatus('searching');
      const allLinks = new Map<string, { title: string; url: string }>();

      for (const query of queries) {
        addLog(`Searching: ${query}`, 'info');
        const results = await aiWebSearch(query);
        results.forEach((r: any) => {
          if (!allLinks.has(r.link)) {
            allLinks.set(r.link, { title: r.title, url: r.link });
            addSource(r.title, r.link, 'found');
          }
        });
        setProgress((prev) => Math.min(prev + 8, 45));
      }

      const targetLinks = Array.from(allLinks.values()).slice(0, 10);
      addLog(`Found ${targetLinks.length} unique sources.`, 'success');

      setStatus('scraping');
      let successCount = 0;

      const scrapePromises = targetLinks.map(async (link) => {
        updateSourceStatus(link.url, 'reading');
        addLog(`Reading: ${link.title.slice(0, 44)}...`, 'info');
        const text = await aiWebScrape(link.url);
        if (text && text.length > 200) {
          successCount++;
          updateSourceStatus(link.url, 'done');
          addLog(`Extracted ${(text.length / 1024).toFixed(1)} KB from ${getDomain(link.url)}`, 'success');
          return `\n\n--- Source: ${link.url} ---\n${text.slice(0, 8000)}`;
        }
        updateSourceStatus(link.url, 'failed');
        addLog(`Skipped ${getDomain(link.url)} (insufficient readable text)`, 'warn');
        return '';
      });

      const scrapedResults = await Promise.all(scrapePromises);
      const scrapedData = scrapedResults.join('\n');

      setProgress(76);
      addLog(`Analyzed ${successCount} sources (${(scrapedData.length / 1024).toFixed(1)} KB).`, 'success');

      if (successCount === 0) {
        addLog('Could not extract enough readable content from sources.', 'error');
        setErrorBanner('No readable sources were extracted. Try rephrasing your topic.');
        setStatus('idle');
        return;
      }

      setStatus('generating');
      setProgress(86);
      addLog('Synthesizing structured research report...', 'info');

      const reportPrompt = `You are a research analyst. I have compiled raw data from multiple websites regarding the topic: "${activeTopic}".

Please write a detailed, well-structured Markdown research report based on the data below.
Use clear headings, concise bullet points, and cite sources using the URLs provided.
Ensure the entire report is complete and properly closed.

RAW EXTRACTED DATA:
${scrapedData.slice(0, 60000)}

Topic: ${activeTopic}`;

      const finalReport = await aiChat(
        [{ role: 'user', content: reportPrompt }],
        (chunk) => setReport(chunk),
        currentModel
      );

      setReport(finalReport);
      setStatus('done');
      setProgress(100);
      addLog('Research complete.', 'success');
    } catch (e: any) {
      const msg = e?.message || 'Unexpected error during research.';
      addLog(`Error: ${msg}`, 'error');
      setErrorBanner(msg);
      setStatus('idle');
    }
  };

  const handleEditReport = async () => {
    if (!editPrompt.trim() || isEditing) return;
    setIsEditing(true);
    setErrorBanner(null);
    addLog(`Applying revision: "${editPrompt}"`, 'info');
    try {
      const prompt = `You are a research analyst. Revise this existing Markdown report on "${topic}" using the user's instructions: "${editPrompt}". Keep all citations intact and complete every section.

EXISTING REPORT:
${report}`;

      const updatedReport = await aiChat(
        [{ role: 'user', content: prompt }],
        (chunk) => setReport(chunk),
        currentModel
      );
      setReport(updatedReport);
      setEditPrompt('');
      setShowEditBox(false);
      addLog('Report updated.', 'success');
    } catch (e: any) {
      const msg = e?.message || 'Failed to update report.';
      addLog(`Edit failed: ${msg}`, 'error');
      setErrorBanner(msg);
    } finally {
      setIsEditing(false);
    }
  };

  const resetResearch = () => {
    setStatus('idle');
    setTopic('');
    setReport('');
    setSources([]);
    setLogs([]);
    setProgress(0);
    setErrorBanner(null);
    setShowEditBox(false);
  };

  const getLogColor = (type: ResearchLog['type']) => {
    switch (type) {
      case 'info': return 'text-[#A5B0FF]';
      case 'success': return 'text-[#34D399]';
      case 'warn': return 'text-[#FBBF24]';
      case 'error': return 'text-[#FB7185]';
      default: return 'text-[#A1A1B5]';
    }
  };

  const getSourceStatusIcon = (s: ResearchSource['status']) => {
    switch (s) {
      case 'searching':
      case 'reading':
        return <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8491FF]" />;
      case 'done':
        return <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />;
      case 'failed':
        return <AlertCircle className="w-3.5 h-3.5 text-[#FB7185]" />;
      default:
        return <Globe className="w-3.5 h-3.5 text-[#6E6E82]" />;
    }
  };

  const showWorkspace = status !== 'idle' || !!report || logs.length > 0;
  const isRunning = status !== 'idle' && status !== 'done';

  return (
    <div className="flex flex-col h-full overflow-hidden p-4 sm:p-6 gap-4 sm:gap-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 shrink-0 max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4 text-[#A5B0FF]" />
          </div>
          <div>
            <h1 className="text-[15px] font-semibold text-[#F4F4F6] tracking-tight">
              Deep Research
            </h1>
            <p className="text-[12px] text-[#6E6E82]">
              Multi-source web synthesis and cited reports
            </p>
          </div>
        </div>
        {showWorkspace && (
          <button
            type="button"
            onClick={resetResearch}
            className="h-9 px-3.5 rounded-lg surface-glass hover:border-white/[0.18] text-[12.5px] font-medium text-[#E2E2EC] flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            New topic
          </button>
        )}
      </div>

      {/* Inline error banner */}
      <AnimatePresence>
        {errorBanner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/30 text-[#FECDD3] text-[13px] shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-[#FB7185] shrink-0" />
              <span className="truncate">{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="Dismiss error"
              className="p-1 text-[#FB7185] hover:text-white rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Landing state */}
      {!showWorkspace && (
        <div className="flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full gap-5 py-8">
          <div className="w-12 h-12 rounded-2xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/30 flex items-center justify-center shadow-[0_12px_32px_-12px_rgba(109,124,255,0.45)]">
            <Search className="w-5 h-5 text-[#A5B0FF]" />
          </div>
          <h2 className="text-[clamp(1.75rem,3.6vw,2.5rem)] font-semibold tracking-[-0.025em] text-gradient-landing text-center leading-[1.15] [text-wrap:balance]">
            What would you like to investigate?
          </h2>

          <div className="w-full surface-refractive iris-ring rounded-2xl p-2 transition-all duration-150">
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  startResearch();
                }
              }}
              placeholder="Enter a research question or topic..."
              className="w-full bg-transparent outline-none text-[#F4F4F6] p-3.5 resize-none min-h-[112px] placeholder:text-[#6E6E82] text-[15px] leading-relaxed"
            />
            <div className="flex items-center justify-between gap-2 px-2 pb-1">
              <button
                type="button"
                onClick={() => setShowModelSelector(true)}
                className="flex items-center gap-1.5 h-9 px-3 rounded-lg hover:bg-white/[0.06] text-[12.5px] font-medium text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors max-w-[200px]"
              >
                <span className="truncate">{currentModel.label.split(' (')[0]}</span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" />
              </button>
              <button
                type="button"
                onClick={() => startResearch()}
                disabled={!topic.trim()}
                className="h-9 px-4 bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-[#09090C] font-semibold rounded-lg flex items-center gap-1.5 text-[13px] transition-colors whitespace-nowrap"
              >
                Start research <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full pt-2">
            {STARTER_TOPICS.map((t, i) => (
              <button
                key={i}
                type="button"
                onClick={() => startResearch(t)}
                className="surface-glass hover:border-[#6D7CFF]/35 rounded-xl p-3.5 text-left text-[12.5px] leading-snug text-[#C8C8DA] hover:text-[#F4F4F6] transition-colors"
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Active / Completed workspace */}
      {showWorkspace && (
        <div className="flex-1 flex flex-col lg:flex-row gap-4 max-w-6xl w-full mx-auto overflow-y-auto lg:overflow-hidden min-h-0">
          {/* Left rail: Sources & Run Activity */}
          <div className="flex flex-col gap-4 w-full lg:w-[320px] shrink-0 lg:overflow-hidden">
            {sources.length > 0 && (
              <div className="surface-glass rounded-2xl flex flex-col overflow-hidden max-h-[48%]">
                <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-[#F4F4F6] flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-[#8491FF]" /> Sources
                  </span>
                  <span className="font-mono text-[12px] text-[#6E6E82] tabular-nums">
                    {sources.length}
                  </span>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05] hide-scrollbar">
                  {sources.map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.04] transition-colors group"
                    >
                      <div className="w-6 h-6 bg-white/[0.06] rounded-md flex items-center justify-center shrink-0 overflow-hidden">
                        <img
                          src={src.favicon}
                          alt=""
                          className="w-4 h-4"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12.5px] font-medium text-[#E2E2EC] truncate group-hover:text-[#A5B0FF] transition-colors">
                          {src.title}
                        </p>
                        <p className="text-[11px] text-[#6E6E82] truncate">{src.domain}</p>
                      </div>
                      <div className="shrink-0">{getSourceStatusIcon(src.status)}</div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="h-[220px] shrink-0 lg:h-auto lg:flex-1 surface-glass rounded-2xl flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between text-[12.5px]">
                <span className="font-medium text-[#F4F4F6] flex items-center gap-2">
                  {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8491FF]" />}
                  {isRunning ? 'Researching' : status === 'done' ? 'Completed' : 'Run log'}
                </span>
                <span className="font-mono text-[12px] text-[#6E6E82] tabular-nums">{progress}%</span>
              </div>
              <div className="w-full h-1 bg-white/[0.05]">
                <div
                  className="h-full bg-[#6D7CFF] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex-1 overflow-y-auto p-3.5 font-mono text-[11.5px] leading-relaxed hide-scrollbar space-y-2">
                {logs.map((log, i) => (
                  <div key={i} className="flex gap-2.5">
                    <span className="text-[#6E6E82] shrink-0 tabular-nums">{log.time}</span>
                    <span className={getLogColor(log.type)}>{log.msg}</span>
                  </div>
                ))}
                <div ref={logsEndRef} />
              </div>
            </div>
          </div>

          {/* Right canvas: Report */}
          <div className="min-h-[460px] shrink-0 lg:min-h-0 lg:flex-1 surface-glass rounded-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.07] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-[#8491FF] shrink-0" />
                <span className="text-[13.5px] font-semibold text-[#F4F4F6] truncate">
                  {topic || 'Research report'}
                </span>
              </div>

              {report && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="p-2 rounded-lg hover:bg-white/[0.07] text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors"
                    title="Copy markdown"
                    aria-label="Copy markdown"
                  >
                    {copied ? <Check className="w-4 h-4 text-[#34D399]" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <div className="hidden sm:flex items-center gap-0.5 bg-[#0E0E12] border border-white/[0.07] p-0.5 rounded-lg">
                    {(['md', 'txt', 'html'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => handleDownload(fmt)}
                        className="px-2.5 py-1 text-[11.5px] font-mono text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.06] rounded-md transition-colors"
                      >
                        .{fmt}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownload('md')}
                    className="sm:hidden p-2 rounded-lg hover:bg-white/[0.07] text-[#A1A1B5]"
                    title="Download Markdown"
                    aria-label="Download Markdown"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  {status === 'done' && (
                    <button
                      type="button"
                      onClick={() => setShowEditBox((v) => !v)}
                      className={`h-8 px-3 text-[12px] font-medium rounded-lg transition-colors flex items-center gap-1.5 border ${
                        showEditBox
                          ? 'bg-[#6D7CFF] text-[#09090C] border-[#6D7CFF]'
                          : 'bg-[#6D7CFF]/12 text-[#A5B0FF] border-[#6D7CFF]/25 hover:bg-[#6D7CFF]/20'
                      }`}
                    >
                      <PenLine className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Revise</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-8 hide-scrollbar">
              {report ? (
                <MessageContent content={report} isCodex={false} />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-[#6E6E82] gap-3 py-16">
                  <BookOpen className="w-10 h-10 opacity-40" />
                  <p className="text-[13.5px]">Waiting for source synthesis...</p>
                </div>
              )}
            </div>

            <AnimatePresence>
              {showEditBox && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  className="p-3.5 border-t border-white/[0.07] bg-[#0E0E12]/90"
                >
                  <div className="flex items-center gap-2 max-w-3xl mx-auto">
                    <input
                      type="text"
                      value={editPrompt}
                      onChange={(e) => setEditPrompt(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleEditReport()}
                      disabled={isEditing}
                      placeholder="Ask for revisions (e.g. shorten intro, add cost table)..."
                      className="flex-1 bg-[#15151B] border border-white/[0.09] rounded-lg px-3.5 py-2.5 text-[13.5px] text-[#F4F4F6] placeholder:text-[#6E6E82] outline-none focus:border-[#6D7CFF]/50 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={handleEditReport}
                      disabled={!editPrompt.trim() || isEditing}
                      className="h-10 px-4 bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-[#09090C] rounded-lg transition-colors font-semibold text-[13px] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {isEditing ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Apply'}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
}
