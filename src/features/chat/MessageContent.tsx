"use client";
import React, { useRef, useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { atomDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { FileCode, Maximize2, Minimize2, Copy, Check, ImageOff } from 'lucide-react';
import mermaid from 'mermaid';
import { DataChartAgent } from '../agents/DataChartAgent';
import { MathSolverAgent } from '../agents/MathSolverAgent';
import { FlashcardAgent } from '../agents/FlashcardAgent';
import { QuizAgent } from '../agents/QuizAgent';
import { ArenaCodeBlock, parseFilesFromMarkdown, hasMultiFileCode } from './ArenaCodeBlock';
import { ArenaBattleCard, parseArenaBattle } from './ArenaBattleCard';

mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  securityLevel: 'strict',
  fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
  flowchart: { useMaxWidth: false, htmlLabels: false, curve: 'basis' },
  mindmap: { useMaxWidth: false },
  sequence: { useMaxWidth: false },
  gantt: { useMaxWidth: false },
  state: { useMaxWidth: false },
});

function Mermaid({ chart }: { chart: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!ref.current || !chart) return;

    const cleanChart = chart.replace(/\[(.*?)"(.*?)"(.*?)\]/g, '[$1&quot;$2&quot;$3]');
    const id = `mermaid-${Math.random().toString(36).slice(2, 11)}`;

    mermaid
      .render(id, cleanChart)
      .then((res) => {
        if (cancelled || !ref.current) return;
        ref.current.innerHTML = res.svg;
        const svg = ref.current.querySelector('svg');
        if (svg) {
          svg.style.maxWidth = isFullscreen ? '100%' : 'none';
          svg.style.height = 'auto';
          svg.style.display = 'block';
          svg.style.margin = '0 auto';
          if (!isFullscreen && typeof window !== 'undefined' && window.innerWidth < 640) {
            svg.style.minWidth = '540px';
          }
        }
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || 'Unable to render diagram');
      });

    return () => {
      cancelled = true;
    };
  }, [chart, isFullscreen]);

  return (
    <div
      className={`relative surface-glass p-4 sm:p-6 rounded-2xl my-6 group/mermaid transition-all duration-200 ${
        isFullscreen
          ? 'fixed inset-0 z-[9999] bg-[#09090C]/98 rounded-none p-6 sm:p-10 overflow-auto flex flex-col items-center'
          : 'overflow-x-auto min-h-[100px] flex flex-col items-center'
      }`}
    >
      <div
        className={`flex gap-2 transition-opacity ${
          isFullscreen
            ? 'fixed top-5 right-5 z-[10000]'
            : 'absolute top-3 right-3 opacity-0 group-hover/mermaid:opacity-100 focus-within:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsFullscreen((prev) => !prev)}
          className="p-2 rounded-lg bg-[#15151B] hover:bg-white/[0.1] border border-white/[0.1] text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors"
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen view'}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen view'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      <div
        ref={ref}
        className={`${error ? 'hidden' : 'block'} w-full ${isFullscreen ? 'max-w-6xl mx-auto my-auto' : ''}`}
      />

      {error && (
        <div className="w-full text-[#FB7185] text-[12px] font-mono bg-[#FB7185]/10 p-3.5 rounded-xl border border-[#FB7185]/25 max-w-md">
          <span className="font-semibold block mb-1">Diagram preview pending</span>
          <span className="text-[#FB7185]/80">{error.split('\n')[0]}</span>
        </div>
      )}

      {!error && !isFullscreen && (
        <div className="mt-3 text-[11px] text-[#6E6E82] sm:hidden">
          Swipe horizontally to view full diagram
        </div>
      )}
    </div>
  );
}

function CodeBlockHeader({
  lang,
  codeString,
  onOpenArtifact,
}: {
  lang: string;
  codeString: string;
  onOpenArtifact?: (type: string, data: string, title: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(codeString).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  return (
    <div className="px-4 py-2.5 bg-[#121218] border-b border-white/[0.07] flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <FileCode className="w-3.5 h-3.5 text-[#6D7CFF] shrink-0" />
        <span className="text-[12px] font-mono text-[#A1A1B5] truncate">{lang || 'text'}</span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-white/[0.07] text-[12px] font-medium text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        {onOpenArtifact && (
          <button
            type="button"
            onClick={() => onOpenArtifact(lang || 'text', codeString, `${lang || 'Code'} Artifact`)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-white/[0.07] text-[12px] font-medium text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Open
          </button>
        )}
      </div>
    </div>
  );
}

function SafeMarkdownImage({ src, alt }: { src?: string; alt?: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="my-4 flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#13131A] px-4 py-3 text-[13px] text-[#A1A1B5] max-w-sm">
        <ImageOff className="w-4 h-4 text-[#6E6E82] shrink-0" />
        <span className="truncate">{alt || 'Image unavailable'}</span>
      </div>
    );
  }

  return (
    <div className="my-4 relative group rounded-2xl overflow-hidden max-w-sm sm:max-w-md border border-white/[0.08] bg-[#0E0E12]">
      <img
        src={src}
        alt={alt || 'Generated image'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-auto object-cover transition-transform duration-300 group-hover:scale-[1.015]"
      />
    </div>
  );
}

export function MessageContent({
  content,
  isCodex: _isCodex,
  onOpenArtifact,
}: {
  content: string;
  isCodex: boolean;
  onOpenArtifact?: (type: string, data: string, title: string) => void;
}) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const update = () => setIsMobile(window.innerWidth < 640);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const cleanContent = useMemo(() => {
    if (content.includes('[SEARCH_MODE_ACTIVE]')) {
      return content.split('\n\n').slice(1).join('\n\n') || content;
    }
    return content;
  }, [content]);

  // All hooks must run unconditionally before any early return
  const arenaFiles = useMemo(() => {
    if (hasMultiFileCode(cleanContent)) {
      const files = parseFilesFromMarkdown(cleanContent);
      return files.length >= 2 ? files : null;
    }
    return null;
  }, [cleanContent]);

  const battle = useMemo(() => parseArenaBattle(cleanContent), [cleanContent]);

  const processedContent = useMemo(() => {
    return cleanContent
      .replace(/\\\[([\s\S]*?)\\\]/g, '$$$$\n$1\n$$$$')
      .replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$')
      .replace(/^\[([\s\S]*?)\]$/gm, (match, p1) => {
        if (p1.includes('\\') || p1.includes('_') || p1.includes('^')) {
          return `$$$$\n${p1}\n$$$$`;
        }
        return match;
      });
  }, [cleanContent]);

  if (arenaFiles) {
    const textOnly = cleanContent.replace(/```[\s\S]*?```/g, '').trim();
    return (
      <div className="text-[14.5px] sm:text-[15px] leading-[1.7] markdown-content text-[#E2E2EC] break-words">
        {textOnly && (
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex]}
            components={{
              a: ({ href, children }: any) => (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#8491FF] hover:text-[#A5B0FF] underline underline-offset-4 decoration-[#6D7CFF]/35 transition-colors font-medium"
                >
                  {children}
                </a>
              ),
              p: ({ children }: any) => <p className="mb-3 last:mb-0 leading-[1.7]">{children}</p>,
              strong: ({ children }: any) => <strong className="font-semibold text-[#F4F4F6]">{children}</strong>,
              code: ({ children, ...props }: any) => (
                <code
                  className="bg-white/[0.07] px-1.5 py-0.5 rounded-md text-[#C7CEFF] font-mono text-[13px] border border-white/[0.06]"
                  {...props}
                >
                  {children}
                </code>
              ),
            }}
          >
            {textOnly}
          </ReactMarkdown>
        )}
        <ArenaCodeBlock files={arenaFiles} />
      </div>
    );
  }

  if (battle.isBattle) {
    return (
      <div className="text-[14.5px] sm:text-[15px] leading-[1.7] markdown-content text-[#E2E2EC] break-words">
        <ArenaBattleCard contentA={battle.modelA} contentB={battle.modelB} />
      </div>
    );
  }

  return (
    <div className="text-[14.5px] sm:text-[15px] leading-[1.72] markdown-content text-[#E2E2EC] break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          code({ className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            const lang = match ? match[1] : '';
            const codeString = String(children).replace(/\n$/, '');

            if (lang === 'mermaid') {
              return <Mermaid chart={codeString} />;
            }

            const isPotentialJson =
              lang === 'json' ||
              (codeString.trim().startsWith('{') && codeString.trim().endsWith('}'));

            if (isPotentialJson) {
              try {
                const cleanJson = codeString.trim().replace(/^json\s+/, '').trim();
                const parsed = JSON.parse(cleanJson);

                if (
                  parsed &&
                  (parsed.type === 'line' ||
                    parsed.type === 'bar' ||
                    parsed.type === 'pie' ||
                    parsed.type === 'scatter')
                ) {
                  return (
                    <div className="my-5 w-full max-w-full overflow-hidden">
                      <DataChartAgent {...parsed} />
                    </div>
                  );
                }

                if (parsed && parsed.type === 'math-solver') {
                  return (
                    <div className="my-5 w-full max-w-full overflow-hidden">
                      <MathSolverAgent {...(parsed.data || parsed)} />
                    </div>
                  );
                }

                if (parsed && parsed.type === 'flashcards') {
                  return (
                    <div className="my-5 w-full max-w-full overflow-hidden">
                      <FlashcardAgent {...parsed} />
                    </div>
                  );
                }

                if (parsed && parsed.type === 'quiz') {
                  return (
                    <div className="my-5 w-full max-w-full overflow-hidden">
                      <QuizAgent {...parsed} />
                    </div>
                  );
                }
              } catch {
                // Fall through to standard code block
              }
            }

            if (match || codeString.includes('\n')) {
              return (
                <div className="my-5 rounded-xl overflow-hidden bg-[#0D0D12] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                  <CodeBlockHeader
                    lang={lang}
                    codeString={codeString}
                    onOpenArtifact={onOpenArtifact}
                  />
                  <SyntaxHighlighter
                    language={lang || 'text'}
                    style={atomDark}
                    customStyle={{
                      margin: 0,
                      padding: isMobile ? '14px' : '18px',
                      background: 'transparent',
                      fontSize: isMobile ? '12.5px' : '13.5px',
                      lineHeight: '1.68',
                    }}
                    codeTagProps={{ style: { fontFamily: 'var(--font-mono), "JetBrains Mono", monospace' } }}
                  >
                    {codeString}
                  </SyntaxHighlighter>
                </div>
              );
            }
            return (
              <code
                className="bg-white/[0.07] px-1.5 py-0.5 rounded-md text-[#C7CEFF] font-mono text-[13px] border border-white/[0.06]"
                {...props}
              >
                {children}
              </code>
            );
          },
          a: ({ href, children }: any) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-[#8491FF] hover:text-[#A5B0FF] underline underline-offset-4 decoration-[#6D7CFF]/35 transition-colors font-medium"
            >
              {children}
            </a>
          ),
          p: ({ children }: any) => <p className="mb-3.5 last:mb-0 leading-[1.72]">{children}</p>,
          ul: ({ children }: any) => (
            <ul className="list-disc pl-5 sm:pl-6 mb-4 space-y-1.5 marker:text-[#6D7CFF]/60">
              {children}
            </ul>
          ),
          ol: ({ children }: any) => (
            <ol className="list-decimal pl-5 sm:pl-6 mb-4 space-y-1.5 marker:text-[#A1A1B5]">
              {children}
            </ol>
          ),
          li: ({ children }: any) => <li className="pl-0.5">{children}</li>,
          strong: ({ children }: any) => (
            <strong className="font-semibold text-[#F4F4F6]">{children}</strong>
          ),
          blockquote: ({ children }: any) => (
            <blockquote className="rounded-xl border border-white/[0.08] bg-[#13131A] px-5 py-4 my-5 text-[#C8C8DA] text-[14.5px] leading-relaxed">
              {children}
            </blockquote>
          ),
          h1: ({ children }: any) => (
            <h1 className="text-xl sm:text-2xl font-semibold mt-7 mb-3.5 text-[#F4F4F6] tracking-[-0.02em] border-b border-white/[0.07] pb-2">
              {children}
            </h1>
          ),
          h2: ({ children }: any) => (
            <h2 className="text-lg sm:text-xl font-semibold mt-6 mb-3 text-[#F4F4F6] tracking-[-0.015em]">
              {children}
            </h2>
          ),
          h3: ({ children }: any) => (
            <h3 className="text-[15.5px] sm:text-[16.5px] font-semibold mt-5 mb-2.5 text-[#F4F4F6]">
              {children}
            </h3>
          ),
          table: ({ children }: any) => (
            <div className="overflow-x-auto my-6 rounded-xl border border-white/[0.08] bg-[#0E0E13]">
              <table className="w-full border-collapse text-[13px] sm:text-[13.5px] tabular-nums">
                {children}
              </table>
            </div>
          ),
          th: ({ children }: any) => (
            <th className="border-b border-r last:border-r-0 border-white/[0.08] bg-[#14141B] px-3.5 py-2.5 sm:px-4 sm:py-3 text-left font-medium text-[12.5px] text-[#A1A1B5]">
              {children}
            </th>
          ),
          td: ({ children }: any) => (
            <td className="border-b border-r last:border-r-0 last:border-b-0 border-white/[0.06] px-3.5 py-2.5 sm:px-4 sm:py-3 text-[#E2E2EC]">
              {children}
            </td>
          ),
          img: ({ src, alt }: any) => <SafeMarkdownImage src={src} alt={alt} />,
        }}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
}
