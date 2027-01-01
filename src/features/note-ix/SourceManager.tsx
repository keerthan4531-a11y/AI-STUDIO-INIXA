"use client";
import React, { useState } from 'react';
import { Notebook, NoteSource } from './NoteIXTypes';
import { Plus, FileText, Globe, Image as ImageIcon, Music, Video, Book, AlertCircle, X, Trash2 } from 'lucide-react';
import { UploadSourcesModal } from './UploadSourcesModal';

export function SourceManager({ notebook, setNotebook }: { notebook: Notebook; setNotebook: React.Dispatch<React.SetStateAction<Notebook>> }) {
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    if (!file) return;

    setIsUploading(true);
    setErrorMsg(null);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = (reader.result as string).split(',')[1];
        try {
          let parsedText = '';

          if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
            const pdfjsLib = await import('pdfjs-dist');
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

            const pdfData = atob(base64Data);
            const uint8Array = new Uint8Array(pdfData.length);
            for (let i = 0; i < pdfData.length; i++) {
              uint8Array[i] = pdfData.charCodeAt(i);
            }

            const loadingTask = pdfjsLib.getDocument({
              data: uint8Array,
              cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/cmaps/`,
              cMapPacked: true,
              standardFontDataUrl: `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/standard_fonts/`
            });
            const pdf = await loadingTask.promise;

            for (let i = 1; i <= pdf.numPages; i++) {
              const page = await pdf.getPage(i);
              const textContent = await page.getTextContent();
              const pageText = textContent.items.map((item) => ('str' in item ? item.str : '')).join(' ');
              parsedText += pageText + '\n\n';
            }
          } else if (file.name.endsWith('.docx') || file.type.includes('wordprocessingml.document')) {
            const mammoth = await import('mammoth');
            const arrayBuffer = await file.arrayBuffer();
            const result = await mammoth.extractRawText({ arrayBuffer });
            parsedText = result.value;
          } else if (file.name.endsWith('.epub') || file.type === 'application/epub+zip') {
            const ePub = (await import('epubjs')).default;
            const book = ePub(await file.arrayBuffer());
            await book.ready;

            let fullText = '';
            const spineItems = (book.spine as unknown as { items: Array<{ href: string }> }).items || [];
            for (let i = 0; i < spineItems.length; i++) {
              try {
                const item = spineItems[i];
                const doc = await book.load(item.href);
                if (doc && (doc as Document).body) {
                  fullText += (doc as Document).body.textContent + '\n\n';
                }
              } catch {
                // Skip unreadable chapter
              }
            }
            parsedText = fullText;
          } else {
            const formData = new FormData();
            formData.append('file', file);

            const response = await fetch(`/api/parse-document`, {
              method: 'POST',
              body: formData,
            });
            const result = await response.json();
            if (!result.ok) throw new Error(result.error || 'Parsing failed');
            parsedText = result.text;
          }

          if (!parsedText || !parsedText.trim()) {
            parsedText = '(The contents of this document could not be read. It may be a scanned image or contain no readable text layer.)';
          }
          const newSource: NoteSource = {
            id: Math.random().toString(36).slice(2, 11),
            title: file.name,
            type: file.name.endsWith('.pdf')
              ? 'pdf'
              : file.name.endsWith('.docx')
                ? 'docx'
                : file.name.endsWith('.epub')
                  ? 'epub'
                  : file.type.includes('image')
                    ? 'image'
                    : 'text',
            content: parsedText,
            addedAt: Date.now()
          };

          setNotebook(prev => ({ ...prev, sources: [...prev.sources, newSource] }));
        } catch {
          setErrorMsg('Failed to extract text from that file. Please upload a readable document.');
        } finally {
          setIsUploading(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      };

      reader.onerror = () => {
        setErrorMsg('Failed to read the selected file.');
        setIsUploading(false);
      };

      reader.readAsDataURL(file);
    } catch {
      setErrorMsg('Unable to process file.');
      setIsUploading(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) await processFile(file);
  };

  const removeSource = (id: string) => {
    setNotebook(prev => ({ ...prev, sources: prev.sources.filter(s => s.id !== id) }));
  };

  const getSourceIcon = (type: string) => {
    switch (type) {
      case 'pdf': return <FileText className="w-4 h-4 text-rose-400" />;
      case 'docx': return <FileText className="w-4 h-4 text-[#8491FF]" />;
      case 'epub': return <Book className="w-4 h-4 text-amber-400" />;
      case 'youtube': return <Video className="w-4 h-4 text-red-400" />;
      case 'url': return <Globe className="w-4 h-4 text-[#8491FF]" />;
      case 'image': return <ImageIcon className="w-4 h-4 text-emerald-400" />;
      case 'audio': return <Music className="w-4 h-4 text-amber-400" />;
      case 'video': return <Video className="w-4 h-4 text-[#8491FF]" />;
      default: return <FileText className="w-4 h-4 text-[#A1A1B5]" />;
    }
  };

  return (
    <div className="flex-1 w-full flex flex-col h-full bg-transparent text-[#F4F4F6] relative z-10">
      <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#F4F4F6] flex items-center gap-2">
          <Book className="w-4 h-4 text-[#8491FF]" />
          Sources
        </h2>
        <span className="text-xs font-medium text-[#6E6E82] tabular-nums">{notebook.sources.length}</span>
      </div>

      <div className="p-4 border-b border-white/[0.07] space-y-2.5">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          className="hidden"
          accept=".pdf,.docx,.epub,.txt,.md,.png,.jpg,.jpeg"
        />
        <button
          onClick={() => setIsUploadModalOpen(true)}
          disabled={isUploading}
          className="w-full py-2.5 px-4 rounded-xl border border-white/[0.1] bg-[#15151B] hover:bg-white/[0.08] hover:border-[#6D7CFF]/40 transition-colors flex items-center justify-center gap-2 text-sm font-medium text-[#F4F4F6] disabled:opacity-50"
        >
          {isUploading ? (
            <>
              <div className="w-4 h-4 border-2 border-[#6D7CFF] border-t-transparent rounded-full animate-spin" />
              Extracting context...
            </>
          ) : (
            <>
              <Plus className="w-4 h-4 text-[#8491FF]" />
              Add source
            </>
          )}
        </button>

        {errorMsg && (
          <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300 flex items-start justify-between gap-2">
            <span className="flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </span>
            <button onClick={() => setErrorMsg(null)} className="text-red-300/70 hover:text-red-200" aria-label="Dismiss error">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2 hide-scrollbar">
        {notebook.sources.length === 0 ? (
          <div className="text-center text-[#6E6E82] text-xs py-12 px-4 leading-relaxed flex flex-col items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center">
              <FileText className="w-4 h-4 text-[#6E6E82]" />
            </div>
            Upload PDFs, docs, images, or notes to ground your workspace.
          </div>
        ) : (
          notebook.sources.map(src => (
            <div
              key={src.id}
              className="p-3 rounded-xl bg-[#15151B]/70 border border-white/[0.07] hover:border-white/[0.14] transition-colors flex items-center gap-3 group"
            >
              <div className="p-2 rounded-lg bg-white/[0.04] border border-white/[0.06] shrink-0">
                {getSourceIcon(src.type)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-[#F4F4F6] truncate">{src.title}</p>
                <p className="text-[11px] text-[#6E6E82] mt-0.5">
                  {src.type} · {new Date(src.addedAt).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => removeSource(src.id)}
                className="p-1.5 rounded-lg text-[#6E6E82] hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all"
                aria-label={`Remove ${src.title}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      <UploadSourcesModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        notebook={notebook}
        setNotebook={setNotebook}
        handleFileUpload={handleFileUpload}
        processFile={processFile}
        fileInputRef={fileInputRef}
        isUploading={isUploading}
      />
    </div>
  );
}
