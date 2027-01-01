"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Download,
  Music,
  MessageSquare,
  FileText,
  Globe,
  Code2,
  Mic,
  Swords,
  Search,
  Sparkles,
  Check,
  Clock,
} from "lucide-react";
import { InixaLogo } from "./Logos";

const AppComponent = React.lazy(() => import("../App"));

const bentoFeatures = [
  {
    num: "01",
    title: "Multi-model chat",
    desc: "Switch between 22 live models mid-conversation with Cmd+K. Full markdown, KaTeX math, Mermaid diagrams, and streaming code artifacts in one calm thread.",
    meta: "Streaming · Cmd+K picker · 22 models",
    icon: MessageSquare,
    span: "lg:col-span-2",
  },
  {
    num: "02",
    title: "Document intelligence",
    desc: "Drop PDF or Word files to chunk, index, and query them with grounded inline answers.",
    meta: "PDF · DOCX · Local RAG",
    icon: FileText,
    span: "lg:col-span-1",
  },
  {
    num: "03",
    title: "Dual-model Arena",
    desc: "Send a single prompt to two models side by side and compare clarity, depth, and speed.",
    meta: "Side-by-side compare",
    icon: Swords,
    span: "lg:col-span-1",
  },
  {
    num: "04",
    title: "Deep research & web",
    desc: "Multi-step search synthesis that gathers sources, cites references inline, and compiles structured briefs you can export directly from your workspace.",
    meta: "Web synthesis · Exportable briefs",
    icon: Globe,
    span: "lg:col-span-2",
  },
  {
    num: "05",
    title: "Note-IX & media studio",
    desc: "Organize source-grounded notebooks, generate slide decks, mind maps, images, short videos, and work hands-free with voice mode.",
    meta: "Notebooks · Image · Video · Voice",
    icon: Mic,
    span: "lg:col-span-2",
  },
  {
    num: "06",
    title: "Developer console",
    desc: "Generate API keys and integrate OpenAI-compatible streaming chat completions with ready-to-run snippets.",
    meta: "REST · Streaming SSE",
    icon: Code2,
    span: "lg:col-span-1",
  },
];

const providerDirectory = [
  {
    name: "OneSearch",
    count: "4",
    models: "Claude Sonnet 4.5 · Claude Opus 4.6 · Gemini 3 Flash · Gemini 3 Pro",
    note: "Verified",
  },
  {
    name: "GAI Gateway",
    count: "7",
    models: "GPT-6 Luna · Gemini 3.5 Flash Lite · DeepSeek V4 Flash · Claude Haiku 5.5 · Gemma 4 31B · Mistral NeMo",
    note: "Fast pool",
  },
  {
    name: "GPT & Luna",
    count: "3",
    models: "GPT-6 Astra (default) · GPT-6 Luna · GPT-5.6 Luna Mini",
    note: "Reasoning",
  },
  {
    name: "Lightning",
    count: "2",
    models: "Lightning Flash (GPT-OSS 20B) · Lightning 2.1 (Qwen 3.8 27B)",
    note: "Low latency",
  },
  {
    name: "Kilo Free",
    count: "4",
    models: "Auto Router · Nemotron 3.5 Lightning · Liquid LFM 3 1.7B · OpenRouter Free",
    note: "200K router",
  },
  {
    name: "Stealth",
    count: "2",
    models: "Space Bunny Alpha · Ox Alpha (1M context)",
    note: "Experimental",
  },
];

function LandingNav({ onLaunch }: { onLaunch: () => void }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
        scrolled
          ? "bg-[#09090C]/85 backdrop-blur-xl border-b border-white/[0.07]"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand */}
        <a href="#" className="flex items-center gap-2.5 shrink-0">
          <InixaLogo size={22} className="text-[#F4F4F6]" />
          <span className="text-[16px] font-semibold tracking-tight text-[#F4F4F6] whitespace-nowrap">
            Inixa
          </span>
        </a>

        {/* Zone 2: Nav Links */}
        <nav className="hidden md:flex items-center gap-8">
          <a
            href="#workspace"
            className="text-[13.5px] font-medium text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
          >
            Workspace
          </a>
          <a
            href="#features"
            className="text-[13.5px] font-medium text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
          >
            Features
          </a>
          <a
            href="#models"
            className="text-[13.5px] font-medium text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
          >
            Models
          </a>
          <a
            href="#apps"
            className="text-[13.5px] font-medium text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
          >
            Apps
          </a>
        </nav>

        {/* Zone 3: Single Primary CTA */}
        <button
          onClick={onLaunch}
          className="h-9 px-4 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-[0_0_24px_-6px_rgba(109,124,255,0.65)]"
        >
          Open Studio
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}

type PreviewTab = "chat" | "arena" | "research";

function WorkspacePreview() {
  const [selectedModel, setSelectedModel] = useState("GPT-6 Astra");
  const [activeTab, setActiveTab] = useState<PreviewTab>("chat");

  const tabs: Array<{ id: PreviewTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "chat", label: "Chat", icon: MessageSquare },
    { id: "arena", label: "Arena", icon: Swords },
    { id: "research", label: "Deep Research", icon: Globe },
  ];

  return (
    <div className="surface-refractive iris-ring rounded-2xl overflow-hidden shadow-[0_40px_100px_-28px_rgba(0,0,0,0.9)]">
      {/* Window chrome */}
      <div className="h-12 px-4 border-b border-white/[0.07] flex items-center justify-between gap-4 bg-[#0E0E12]/90">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#09090C]/80 border border-white/[0.07]">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 sm:px-3 py-1 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#6D7CFF]/15 text-[#F4F4F6] border border-[#6D7CFF]/30"
                    : "text-[#A1A1B5] hover:text-[#F4F4F6] border border-transparent"
                }`}
              >
                <tab.icon className="w-3 h-3" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#15151B] border border-white/[0.07] text-[11.5px] text-[#A1A1B5]">
          <Search className="w-3 h-3 text-[#6E6E82]" />
          <span className="font-mono">Cmd+K</span>
        </div>
      </div>

      {/* App body */}
      <div className="grid grid-cols-1 md:grid-cols-12 min-h-[360px]">
        {/* Mini rail */}
        <div className="hidden md:flex md:col-span-3 flex-col border-r border-white/[0.07] p-3 gap-1 bg-[#0E0E12]">
          <div className="px-2.5 py-2 mb-1 rounded-lg bg-[#6D7CFF] text-white text-[12.5px] font-medium">
            + New chat
          </div>
          {["Chat", "Arena", "Deep Research", "Note-IX", "Studio", "API Console"].map(
            (item, idx) => {
              const isHighlighted =
                (activeTab === "chat" && idx === 0) ||
                (activeTab === "arena" && idx === 1) ||
                (activeTab === "research" && idx === 2);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    if (idx === 0) setActiveTab("chat");
                    if (idx === 1) setActiveTab("arena");
                    if (idx === 2) setActiveTab("research");
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-[12.5px] transition-colors ${
                    isHighlighted
                      ? "bg-[#6D7CFF]/12 text-[#F4F4F6] font-medium"
                      : "text-[#A1A1B5] hover:text-[#F4F4F6]"
                  }`}
                >
                  {item}
                </button>
              );
            }
          )}
          <div className="mt-auto pt-3 border-t border-white/[0.07] px-2.5 space-y-1.5">
            <p className="text-[11px] text-[#6E6E82]">Quick switch</p>
            {["GPT-6 Astra", "Claude Opus 4.6", "DeepSeek V4 Flash"].map((m) => (
              <button
                key={m}
                onClick={() => {
                  setSelectedModel(m);
                  setActiveTab("chat");
                }}
                className={`w-full flex items-center justify-between text-left text-[12px] py-1 transition-colors ${
                  selectedModel === m
                    ? "text-[#F4F4F6] font-medium"
                    : "text-[#6E6E82] hover:text-[#A1A1B5]"
                }`}
              >
                <span className="truncate">{m}</span>
                {selectedModel === m && <Check className="w-3 h-3 text-[#8491FF] shrink-0" />}
              </button>
            ))}
          </div>
        </div>

        {/* Main stage */}
        <div className="md:col-span-9 p-5 sm:p-7 flex flex-col justify-between bg-[#09090C]/90">
          {activeTab === "chat" && (
            <>
              <div className="space-y-5 max-w-xl">
                <div className="flex justify-end">
                  <div className="px-4 py-2.5 rounded-2xl rounded-br-md bg-[#15151B] border border-white/[0.08] text-[13.5px] text-[#F4F4F6]">
                    Compare route handlers vs server actions for streaming AI chat in Next.js.
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#A1A1B5]">
                    <span className="w-5 h-5 rounded-md bg-[#6D7CFF]/15 border border-[#6D7CFF]/30 inline-flex items-center justify-center">
                      <Sparkles className="w-3 h-3 text-[#8491FF]" />
                    </span>
                    {selectedModel}
                  </div>
                  <p className="pl-7 text-[13.5px] leading-relaxed text-[#E4E4EA]">
                    For token-by-token streaming, use a{" "}
                    <code className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[#F4F4F6] text-[12px]">
                      Route Handler
                    </code>{" "}
                    returning a{" "}
                    <code className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[#F4F4F6] text-[12px]">
                      ReadableStream
                    </code>
                    . It gives direct control over SSE headers, abort signals, and status codes
                    without serializing React flight payloads.
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-xl bg-[#15151B] border border-white/[0.09] px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-[13px] text-[#6E6E82] truncate">
                  Ask a follow-up question...
                </span>
                <span className="text-[11.5px] font-mono text-[#6E6E82] shrink-0">
                  Search · Think · Voice
                </span>
              </div>
            </>
          )}

          {activeTab === "arena" && (
            <div className="flex-1 flex flex-col gap-4">
              <div className="px-3.5 py-2.5 rounded-xl bg-[#15151B] border border-white/[0.08] text-[13px] text-[#F4F4F6]">
                Write a concise caching strategy for a multi-region API gateway.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                <div className="rounded-xl bg-[#0E0E12] border border-[#6D7CFF]/25 p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#F4F4F6]">GPT-6 Astra</span>
                    <span className="font-mono text-[#8491FF]">A</span>
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-[#A1A1B5]">
                    Combine edge stale-while-revalidate headers with regional KV reads. Key entries
                    by tenant + version tag so invalidations propagate without flushing global cache.
                  </p>
                </div>
                <div className="rounded-xl bg-[#0E0E12] border border-white/[0.08] p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#F4F4F6]">Claude Sonnet 4.5</span>
                    <span className="font-mono text-[#6E6E82]">B</span>
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-[#A1A1B5]">
                    Split hot read paths into L1 in-memory LRU (15s TTL) and L2 distributed cache
                    with soft expiry. Add jitter to prevent thundering herds during deploys.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "research" && (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[12px] text-[#A1A1B5]">
                  <span className="font-medium text-[#F4F4F6]">Solid-state battery timelines (2027)</span>
                  <span className="font-mono text-[#8491FF]">Compiled</span>
                </div>
                <div className="space-y-2">
                  {[
                    "1. Electrolyte scaling — sulfide vs oxide manufacturing yield trade-offs.",
                    "2. Automotive pilots — target energy density thresholds above 400 Wh/kg.",
                    "3. Supply chain readiness — dry-room coating cost reductions across Tier-1 lines.",
                  ].map((line) => (
                    <div
                      key={line}
                      className="px-3.5 py-2.5 rounded-lg bg-[#15151B]/70 border border-white/[0.07] text-[12.5px] text-[#E4E4EA]"
                    >
                      {line}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-white/[0.07] text-[12px] text-[#6E6E82]">
                <span>Structured briefing · Ready to export</span>
                <span className="font-mono text-[#A1A1B5]">HTML / Markdown</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const [echoIconOk, setEchoIconOk] = useState(true);
  const [showApp, setShowApp] = useState(() => {
    if (typeof window !== "undefined") {
      const savedUser = localStorage.getItem("inixa_user");
      if (savedUser) {
        try {
          const user = JSON.parse(savedUser);
          if (user && user.name) return true;
        } catch {}
      }
    }
    return false;
  });

  const handleLaunch = () => setShowApp(true);

  if (showApp) {
    return (
      <React.Suspense
        fallback={
          <div className="h-screen bg-[#09090C] flex flex-col items-center justify-center gap-4">
            <InixaLogo size={32} className="text-[#F4F4F6]" />
            <div className="loader" />
          </div>
        }
      >
        <AppComponent />
      </React.Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090C] text-[#F4F4F6] overflow-x-hidden selection:bg-[#6D7CFF]/30">
      <LandingNav onLaunch={handleLaunch} />

      {/* ===== HERO ===== */}
      <section className="relative pt-32 pb-20 sm:pt-40 sm:pb-28 px-6">
        <div className="absolute inset-0 architectural-grid opacity-[0.35] pointer-events-none" />
        <div className="aurora-spotlight pointer-events-none" />

        <div className="relative max-w-4xl mx-auto text-center">
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="text-[clamp(2.35rem,5vw,4rem)] font-semibold tracking-tight leading-[1.06] text-gradient-landing [text-wrap:balance]"
          >
            One sharp workspace for every AI model you use
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 text-[16px] sm:text-[17.5px] leading-relaxed text-[#A1A1B5] max-w-2xl mx-auto"
          >
            Chat, analyze documents, compare answers side by side, run deep research,
            and switch across 22 verified models without leaving the page.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.12 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <button
              onClick={handleLaunch}
              className="h-11 px-6 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-white font-medium text-[14px] inline-flex items-center gap-2 transition-colors shadow-[0_0_32px_-8px_rgba(109,124,255,0.7)]"
            >
              Open Studio
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#features"
              className="h-11 px-6 rounded-lg surface-glass hover:border-white/[0.16] text-[#F4F4F6] font-medium text-[14px] inline-flex items-center gap-2 transition-colors"
            >
              Explore features
            </a>
          </motion.div>

          <p className="mt-5 text-[12.5px] text-[#6E6E82] tabular-nums">
            22 live models · Web, mobile &amp; Android · No setup required
          </p>
        </div>

        {/* Workspace Preview */}
        <motion.div
          id="workspace"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="relative max-w-5xl mx-auto mt-16 sm:mt-20 scroll-mt-24"
        >
          <WorkspacePreview />
        </motion.div>
      </section>

      {/* ===== FEATURES BENTO ===== */}
      <section id="features" className="py-20 sm:py-28 px-6 border-t border-white/[0.07]">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-12 sm:mb-14">
            <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-tight leading-[1.12] text-[#F4F4F6] [text-wrap:balance]">
              Built for focused work across chat, documents, and code
            </h2>
            <p className="mt-3 text-[15px] text-[#A1A1B5] leading-relaxed">
              Every workspace tool shares the same keyboard-first shell, session history, and
              model switcher.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bentoFeatures.map((feature) => (
              <div
                key={feature.num}
                className={`${feature.span} surface-glass hover:border-[#6D7CFF]/35 rounded-2xl p-6 sm:p-7 transition-colors flex flex-col justify-between min-h-[200px]`}
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-[12px] text-[#6E6E82] tabular-nums">
                      {feature.num}.
                    </span>
                    <feature.icon className="w-4 h-4 text-[#8491FF]" strokeWidth={1.75} />
                  </div>
                  <h3 className="text-[18px] font-semibold tracking-tight text-[#F4F4F6]">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#A1A1B5]">
                    {feature.desc}
                  </p>
                </div>
                <p className="mt-6 text-[12px] font-mono text-[#6E6E82]">
                  {feature.meta}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== MODELS DIRECTORY ===== */}
      <section id="models" className="py-20 sm:py-28 px-6 border-t border-white/[0.07]">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-xl">
              <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-tight leading-[1.12] text-[#F4F4F6]">
                22 live models, ready to switch
              </h2>
              <p className="mt-3 text-[15px] text-[#A1A1B5]">
                Curated directly from active gateways. Dead and locked endpoints are
                removed.
              </p>
            </div>
            <button
              onClick={handleLaunch}
              className="text-[13.5px] font-medium text-[#8491FF] hover:text-[#A5B0FF] inline-flex items-center gap-1 transition-colors self-start sm:self-auto"
            >
              Open model picker
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="border-t border-white/[0.07]">
            {providerDirectory.map((provider) => (
              <div
                key={provider.name}
                className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 py-5 border-b border-white/[0.07] items-baseline"
              >
                <div className="md:col-span-3 flex items-baseline gap-2.5">
                  <span className="text-[15px] font-semibold text-[#F4F4F6]">
                    {provider.name}
                  </span>
                  <span className="font-mono text-[12px] text-[#8491FF] tabular-nums">
                    {provider.count}
                  </span>
                </div>
                <p className="md:col-span-7 text-[13.5px] text-[#A1A1B5] leading-relaxed">
                  {provider.models}
                </p>
                <span className="md:col-span-2 md:text-right font-mono text-[12px] text-[#6E6E82]">
                  {provider.note}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== APPS ===== */}
      <section id="apps" className="py-20 sm:py-28 px-6 border-t border-white/[0.07]">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-xl mb-12">
            <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-tight leading-[1.12] text-[#F4F4F6]">
              Companion apps
            </h2>
            <p className="mt-3 text-[15px] text-[#A1A1B5]">
              Install directly on Android for faster mobile access.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Inixa Android */}
            <div className="surface-glass rounded-2xl p-7 flex flex-col justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#15151B] border border-white/[0.08] flex items-center justify-center shrink-0">
                  <InixaLogo size={24} className="text-[#F4F4F6]" />
                </div>
                <div>
                  <h3 className="text-[18px] font-semibold text-[#F4F4F6]">
                    Inixa AI Android
                  </h3>
                  <p className="text-[12px] font-mono text-[#6E6E82] mt-0.5 tabular-nums">
                    APK · 4.1 MB
                  </p>
                  <p className="text-[14px] text-[#A1A1B5] leading-relaxed mt-3">
                    Full Inixa workspace wrapped for Android with quick model switching,
                    chat history, and voice support.
                  </p>
                </div>
              </div>
              <a
                href="/downloads/Inixa-AI.apk"
                download="Inixa-AI.apk"
                className="h-10 px-4 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors w-fit"
              >
                <Download className="w-4 h-4" />
                Download APK
              </a>
            </div>

            {/* Echo Music */}
            <div className="surface-glass rounded-2xl p-7 flex flex-col justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#15151B] border border-white/[0.08] overflow-hidden flex items-center justify-center shrink-0">
                  {echoIconOk ? (
                    <img
                      src="/echo-music-icon.png"
                      alt="Echo Music"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={() => setEchoIconOk(false)}
                    />
                  ) : (
                    <Music className="w-5 h-5 text-[#A1A1B5]" />
                  )}
                </div>
                <div>
                  <h3 className="text-[18px] font-semibold text-[#F4F4F6]">
                    Echo Music
                  </h3>
                  <p className="text-[12px] font-mono text-[#6E6E82] mt-0.5 tabular-nums">
                    Android · ARM64
                  </p>
                  <p className="text-[14px] text-[#A1A1B5] leading-relaxed mt-3">
                    Ad-free audio streaming and offline playback companion built by the same
                    creator.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled
                className="h-10 px-4 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[#6E6E82] text-[13px] font-medium inline-flex items-center justify-center gap-2 w-fit cursor-not-allowed"
              >
                <Clock className="w-4 h-4" />
                APK coming soon
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="py-24 sm:py-32 px-6 border-t border-white/[0.07]">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-[clamp(1.85rem,3.5vw,2.75rem)] font-semibold tracking-tight leading-[1.1] text-[#F4F4F6] [text-wrap:balance]">
            Start a conversation in seconds
          </h2>
          <p className="mt-4 text-[15px] text-[#A1A1B5]">
            Jump straight into the studio. No subscriptions or API keys required to get
            started.
          </p>
          <button
            onClick={handleLaunch}
            className="mt-8 h-11 px-7 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-white font-medium text-[14px] inline-flex items-center gap-2 transition-colors shadow-[0_0_32px_-8px_rgba(109,124,255,0.7)]"
          >
            Open Studio
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="border-t border-white/[0.07] py-10 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[#6E6E82]">
          <div className="flex items-center gap-2.5">
            <InixaLogo size={18} className="text-[#F4F4F6]" />
            <span className="text-[#F4F4F6] font-medium">Inixa</span>
            <span>· © 2027</span>
          </div>
          <div className="flex items-center gap-6">
            <a
              href="https://instagram.com/dark.shadow_4531"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#F4F4F6] transition-colors"
            >
              Instagram
            </a>
            <a
              href="mailto:keerthan4531@gmail.com"
              className="hover:text-[#F4F4F6] transition-colors"
            >
              Contact
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
