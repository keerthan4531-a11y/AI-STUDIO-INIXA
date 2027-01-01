"use client";
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  FileText,
  ImageIcon,
  Video,
  Code,
  Search,
  Brain,
  Cpu,
  Shield,
  Download,
  Music,
  CheckCircle2,
  Smartphone,
  Mail,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Star,
} from 'lucide-react';
import { cn } from '../common/GlassCard';
import { InixaLogo } from '../common/Logos';
import { vibrate } from '../../utils/helpers';

export function AboutScreen() {
  const [downloadingInixa, setDownloadingInixa] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const handleInixaDownload = () => {
    vibrate(30);
    setDownloadingInixa(true);
    setTimeout(() => setDownloadingInixa(false), 3500);
  };

  const features = [
    { icon: MessageSquare, title: 'Multi-Model Chat', desc: 'Switch across 22 live models with streaming, math, diagrams, and code artifacts.' },
    { icon: FileText, title: 'PDF Intelligence', desc: 'Upload PDF and Word documents for chunked retrieval and grounded Q&A.' },
    { icon: ImageIcon, title: 'Image Studio', desc: 'Generate high-resolution 1024 × 1024 artwork from detailed text prompts.' },
    { icon: Video, title: 'Video Studio', desc: 'Turn text prompts or reference frames into short cinematic clips.' },
    { icon: Code, title: 'Code & Artifacts', desc: 'Inspect syntax-highlighted blocks and preview HTML or React snippets side by side.' },
    { icon: Search, title: 'Deep Research', desc: 'Multi-query web search, scraping, and cited Markdown or HTML reports.' },
    { icon: Brain, title: 'Step Reasoning', desc: 'Optional thinking traces for structured analysis and problem solving.' },
    { icon: Cpu, title: 'Model Arena', desc: 'Compare two models side by side on the exact same prompt with timing.' },
    { icon: Shield, title: 'Local-First Privacy', desc: 'Chat history and preferences stay inside your browser storage.' },
  ];

  const steps = [
    { title: 'Pick a workspace', desc: 'Switch between Chat, Arena, Deep Research, Note-IX, Image, Video, or Voice from the rail.' },
    { title: 'Choose your model', desc: 'Press Cmd+K (or Ctrl+K) anytime to filter and jump between all 22 live models.' },
    { title: 'Create and export', desc: 'Copy responses, download generated images or videos, and export research reports.' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex-1 overflow-y-auto hide-scrollbar p-4 sm:p-6 pb-24"
    >
      <div className="max-w-4xl mx-auto space-y-10">
        {/* Hero */}
        <div className="text-center space-y-3 pt-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/30 flex items-center justify-center shadow-[0_12px_36px_-12px_rgba(109,124,255,0.45)]">
            <InixaLogo size={28} className="text-[#A5B0FF]" />
          </div>
          <h1 className="text-[clamp(1.9rem,4vw,2.75rem)] font-semibold tracking-[-0.025em] text-gradient-landing">
            Inixa Studio
          </h1>
          <p className="text-[14.5px] text-[#A1A1B5] max-w-lg mx-auto leading-relaxed">
            Unified AI workspace bringing multi-model chat, research, creative studios, and native mobile downloads into one calm interface.
          </p>
        </div>

        {/* Android Downloads */}
        <section className="space-y-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#F4F4F6]">Android apps</h2>
            <p className="text-[13px] text-[#6E6E82]">Direct APK packages published for this workspace</p>
          </div>

          {/* Available: Inixa AI APK */}
          <div className="surface-refractive rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#6D7CFF]/15 border border-[#6D7CFF]/30 flex items-center justify-center shrink-0">
                <InixaLogo size={24} className="text-[#A5B0FF]" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[16px] font-semibold text-[#F4F4F6]">Inixa AI Companion</h3>
                <p className="text-[13px] text-[#A1A1B5] mt-0.5">
                  Android APK · 4.1 MB · Ready to download
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href="/downloads/Inixa-AI.apk"
                download="Inixa-AI.apk"
                onClick={handleInixaDownload}
                className={cn(
                  'h-10 px-5 rounded-xl text-[13px] font-semibold transition-colors flex items-center gap-2 whitespace-nowrap',
                  downloadingInixa
                    ? 'bg-[#34D399] text-[#09090C]'
                    : 'bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C]'
                )}
              >
                {downloadingInixa ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> Started
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" /> Download APK
                  </>
                )}
              </a>
              <button
                type="button"
                onClick={() => setShowInstallGuide((v) => !v)}
                className="h-10 px-3 rounded-xl surface-glass text-[12.5px] text-[#C8C8DA] hover:text-white flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                Guide {showInstallGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {showInstallGuide && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="surface-glass rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-[12.5px]">
                  {[
                    { n: '1. Download', d: 'Tap Download APK above on your Android device.' },
                    { n: '2. Open file', d: 'Launch the APK from notifications or Downloads.' },
                    { n: '3. Allow source', d: 'Enable install permissions for your browser if asked.' },
                    { n: '4. Install', d: 'Complete installation and open Inixa.' },
                  ].map((item) => (
                    <div key={item.n} className="space-y-1">
                      <span className="font-semibold text-[#F4F4F6] flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-[#8491FF]" />
                        {item.n}
                      </span>
                      <p className="text-[#A1A1B5] leading-snug">{item.d}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Echo Music: honest Coming Soon (APK missing on disk) */}
          <div className="surface-glass rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 opacity-90">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-white/[0.05] border border-white/[0.09] flex items-center justify-center shrink-0">
                <Music className="w-5 h-5 text-[#A1A1B5]" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[15.5px] font-semibold text-[#F4F4F6]">Echo Music</h3>
                <p className="text-[13px] text-[#6E6E82] mt-0.5">
                  Ad-free Android music player · APK upload pending
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled
              className="h-10 px-4 rounded-xl bg-white/[0.05] border border-white/[0.08] text-[12.5px] font-medium text-[#6E6E82] cursor-not-allowed whitespace-nowrap shrink-0"
            >
              APK coming soon
            </button>
          </div>
        </section>

        {/* Capabilities */}
        <section className="space-y-4">
          <h2 className="text-[16px] font-semibold text-[#F4F4F6]">Capabilities</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {features.map((f) => (
              <div key={f.title} className="surface-glass rounded-2xl p-5 space-y-2">
                <f.icon className="w-4 h-4 text-[#8491FF]" />
                <h3 className="text-[14px] font-semibold text-[#F4F4F6]">{f.title}</h3>
                <p className="text-[12.5px] text-[#A1A1B5] leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Getting Started */}
        <section className="space-y-3">
          <h2 className="text-[16px] font-semibold text-[#F4F4F6]">Quick start</h2>
          <div className="surface-glass rounded-2xl divide-y divide-white/[0.06]">
            {steps.map((s, i) => (
              <div key={s.title} className="p-4 flex items-start gap-3.5">
                <span className="w-6 h-6 rounded-md bg-[#6D7CFF]/15 border border-[#6D7CFF]/25 text-[#A5B0FF] font-mono text-[12px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[#F4F4F6]">{s.title}</h3>
                  <p className="text-[12.5px] text-[#A1A1B5] mt-0.5">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Contact */}
        <section className="space-y-3">
          <h2 className="text-[16px] font-semibold text-[#F4F4F6]">Connect</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <a
              href="https://instagram.com/dark.shadow_4531"
              target="_blank"
              rel="noopener noreferrer"
              className="surface-glass hover:border-[#6D7CFF]/35 rounded-2xl p-4 flex items-center gap-3.5 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
                <Star className="w-4 h-4 text-[#A5B0FF]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-[#6E6E82]">Instagram</p>
                <p className="text-[13.5px] font-medium text-[#F4F4F6] truncate">@dark.shadow_4531</p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6E6E82]" />
            </a>
            <a
              href="mailto:keerthan4531@gmail.com"
              className="surface-glass hover:border-[#6D7CFF]/35 rounded-2xl p-4 flex items-center gap-3.5 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4 text-[#A5B0FF]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-[#6E6E82]">Email</p>
                <p className="text-[13.5px] font-medium text-[#F4F4F6] truncate">keerthan4531@gmail.com</p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6E6E82]" />
            </a>
          </div>
        </section>
      </div>
    </motion.div>
  );
}
