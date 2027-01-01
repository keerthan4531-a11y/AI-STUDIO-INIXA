"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Code2,
  CornerDownLeft,
  Download,
  FileText,
  Globe,
  MessageSquare,
  Mic,
  Music,
  Search,
  Sparkles,
  Swords,
} from "lucide-react";
import { InixaLogo } from "../common/Logos";
import { AI_MODELS, setSelectedModel as persistSelectedModel, type AIModel } from "../../services/aiEngine";

const AppComponent = React.lazy(() => import("../../App"));

type ShowcaseMode = "chat" | "arena" | "research" | "studio";
type ModelFilter = "all" | "reasoning" | "fast" | "context" | "router";

const STARTER_PROMPTS = [
  "Architect a zero-downtime Postgres migration plan",
  "Compare WebSockets vs SSE for live AI streaming",
  "Summarize a 40-page PDF into executive decisions",
  "Design a clean TypeScript state machine for retries",
];

const CAPABILITY_ROWS = [
  {
    index: "01",
    title: "Multi-model streaming chat",
    summary:
      "Switch between all 22 live models mid-thread with Cmd+K, preserving full Markdown, KaTeX math, Mermaid diagrams, and live code artifacts.",
    tag: "Chat · Cmd+K",
    icon: MessageSquare,
  },
  {
    index: "02",
    title: "Side-by-side Model Arena",
    summary:
      "Fire one prompt at two contrasting models simultaneously, inspect depth and latency side by side, and pick the strongest answer.",
    tag: "Arena · Compare",
    icon: Swords,
  },
  {
    index: "03",
    title: "Deep Research briefings",
    summary:
      "Run multi-step topic synthesis with structured reports, live activity logs, and clean sanitized HTML or Markdown exports.",
    tag: "Research · Export",
    icon: Globe,
  },
  {
    index: "04",
    title: "Note-IX & local document RAG",
    summary:
      "Upload PDF, DOCX, EPUB, or pasted notes to ask grounded questions and produce study guides, slide decks, flashcards, and mind maps.",
    tag: "PDF · Slides · Notes",
    icon: FileText,
  },
  {
    index: "05",
    title: "Media & hands-free voice studio",
    summary:
      "Generate images and short videos with cancellation control, or switch into natural voice conversations from the same calm shell.",
    tag: "Image · Video · Voice",
    icon: Mic,
  },
  {
    index: "06",
    title: "Developer API Console",
    summary:
      "Manage scoped keys and copy ready-to-run OpenAI-compatible streaming snippets targeting the live endpoints powering Inixa.",
    tag: "REST · SSE",
    icon: Code2,
  },
];

function classifyModel(model: AIModel): { category: ModelFilter; provider: string; hint: string } {
  const id = model.id.toLowerCase();
  const desc = (model.description || "").toLowerCase();

  let provider = "Gateway";
  if (id.startsWith("onesearch-")) provider = "OneSearch";
  else if (id.startsWith("gai-")) provider = "GAI Pool";
  else if (id.startsWith("gpt-")) provider = "GPT / Luna";
  else if (id.startsWith("lightning")) provider = "Lightning";
  else if (id.startsWith("kilo-")) provider = "Kilo Free";
  else if (id.includes("oxalpha") || id.includes("space-bunny")) provider = "Stealth";

  if (id.includes("oxalpha") || desc.includes("1m") || desc.includes("long")) {
    return { category: "context", provider, hint: "Long context" };
  }
  if (id.includes("auto") || id.includes("openrouter") || id.includes("kilo-")) {
    return { category: "router", provider, hint: "Auto / Free" };
  }
  if (id.includes("opus") || id.includes("astra") || id.includes("pro") || id.includes("sonnet")) {
    return { category: "reasoning", provider, hint: "Reasoning" };
  }
  return { category: "fast", provider, hint: "Fast" };
}

function TopNav({ onLaunch }: { onLaunch: () => void }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-200 ${
        scrolled
          ? "bg-[#09090C]/85 backdrop-blur-xl border-b border-white/[0.08]"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
        <a href="#" className="flex items-center gap-2.5 shrink-0">
          <InixaLogo size={22} className="text-[#F4F4F6]" />
          <span className="text-[16px] font-semibold tracking-tight text-[#F4F4F6]">
            Inixa
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-9 text-[13.5px] font-medium text-[#A1A1B5]">
          <a href="#workspace" className="hover:text-[#F4F4F6] transition-colors">
            Workspace
          </a>
          <a href="#capabilities" className="hover:text-[#F4F4F6] transition-colors">
            Capabilities
          </a>
          <a href="#models" className="hover:text-[#F4F4F6] transition-colors">
            Models
          </a>
          <a href="#apps" className="hover:text-[#F4F4F6] transition-colors">
            Android
          </a>
        </nav>

        <button
          onClick={onLaunch}
          className="h-9 px-4 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors shrink-0 shadow-[0_0_24px_-6px_rgba(109,124,255,0.7)]"
        >
          Open Studio
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}

function StudioShowcase() {
  const [mode, setMode] = useState<ShowcaseMode>("chat");
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "center center"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [0.96, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.5], [0.72, 1]);

  const modes: Array<{
    id: ShowcaseMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "chat", label: "Chat", icon: MessageSquare },
    { id: "arena", label: "Arena", icon: Swords },
    { id: "research", label: "Research", icon: Globe },
    { id: "studio", label: "Note-IX", icon: FileText },
  ];

  return (
    <motion.div ref={containerRef} style={{ scale, opacity }} className="max-w-6xl mx-auto">
      <div className="surface-refractive iris-ring rounded-2xl overflow-hidden shadow-[0_48px_120px_-32px_rgba(0,0,0,0.95)]">
        {/* Top bar */}
        <div className="h-13 px-4 sm:px-5 py-2.5 border-b border-white/[0.07] bg-[#0E0E12]/90 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-white/[0.14]" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/[0.14]" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/[0.14]" />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#09090C] border border-white/[0.07]">
            {modes.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`px-3 py-1.5 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  mode === m.id
                    ? "bg-[#6D7CFF]/18 text-[#F4F4F6] border border-[#6D7CFF]/35"
                    : "text-[#A1A1B5] hover:text-[#F4F4F6] border border-transparent"
                }`}
              >
                <m.icon className="w-3.5 h-3.5" />
                {m.label}
              </button>
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-[11.5px] font-mono text-[#6E6E82]">
            <Search className="w-3 h-3" />
            <span>Cmd+K</span>
          </div>
        </div>

        {/* Viewport body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px] bg-[#09090C]">
          {/* Left rail */}
          <div className="hidden lg:flex lg:col-span-3 flex-col justify-between border-r border-white/[0.07] p-4 bg-[#0E0E12]/70">
            <div className="space-y-1">
              <p className="text-[11px] font-mono text-[#6E6E82] px-2.5 pb-2">
                Active workspace
              </p>
              {[
                { label: "Multi-model chat", id: "chat" as ShowcaseMode },
                { label: "Dual-model Arena", id: "arena" as ShowcaseMode },
                { label: "Deep Research", id: "research" as ShowcaseMode },
                { label: "Note-IX Studio", id: "studio" as ShowcaseMode },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setMode(item.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-[13px] transition-colors ${
                    mode === item.id
                      ? "bg-[#6D7CFF]/14 text-[#F4F4F6] font-medium"
                      : "text-[#A1A1B5] hover:bg-white/[0.04] hover:text-[#F4F4F6]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-4 border-t border-white/[0.07] text-[12px] text-[#6E6E82] px-2">
              <p className="font-mono text-[#A1A1B5] tabular-nums">{AI_MODELS.length} models online</p>
              <p className="mt-1">Zero setup · Local history</p>
            </div>
          </div>

          {/* Stage */}
          <div className="lg:col-span-9 p-6 sm:p-8 flex flex-col justify-between">
            {mode === "chat" && (
              <div className="space-y-6">
                <div className="flex justify-end">
                  <div className="max-w-lg px-4 py-3 rounded-2xl rounded-br-sm bg-[#15151B] border border-white/[0.08] text-[14px] text-[#F4F4F6]">
                    Design a resilient SSE retry loop in TypeScript with exponential backoff.
                  </div>
                </div>
                <div className="space-y-3 max-w-2xl">
                  <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#A1A1B5]">
                    <Sparkles className="w-3.5 h-3.5 text-[#8491FF]" />
                    <span>GPT-6 Astra</span>
                  </div>
                  <p className="text-[14px] leading-relaxed text-[#E4E4EA]">
                    Use an <code className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[12.5px]">AbortController</code>{" "}
                    with bounded jitter so reconnecting clients never hammer your edge workers simultaneously.
                  </p>
                  <pre className="p-4 rounded-xl bg-[#0E0E12] border border-white/[0.08] text-[12.5px] font-mono text-[#D6DAFF] overflow-x-auto leading-relaxed">
{`const delay = Math.min(1000 * 2 ** attempt, 15000);
const jitter = Math.random() * 400;
await new Promise((r) => setTimeout(r, delay + jitter));`}
                  </pre>
                </div>
              </div>
            )}

            {mode === "arena" && (
              <div className="space-y-4">
                <div className="px-4 py-3 rounded-xl bg-[#15151B] border border-white/[0.08] text-[13.5px] text-[#F4F4F6]">
                  Compare edge caching strategies for a global multi-tenant SaaS dashboard.
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-[#0E0E12] border border-[#6D7CFF]/30 p-5 space-y-2.5">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="font-semibold text-[#F4F4F6]">GPT-6 Astra</span>
                      <span className="font-mono text-[#8491FF]">Model A</span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#A1A1B5]">
                      Key cached payloads by tenant ID + schema version. Serve stale reads for 30s while revalidating asynchronously at the nearest POP.
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#0E0E12] border border-white/[0.08] p-5 space-y-2.5">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="font-semibold text-[#F4F4F6]">Claude Sonnet 4.5</span>
                      <span className="font-mono text-[#6E6E82]">Model B</span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#A1A1B5]">
                      Pair a short 10s L1 in-memory LRU per worker with tag-based invalidation events on mutations so reads stay fast without stale billing state.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {mode === "research" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                  <h4 className="text-[15px] font-semibold text-[#F4F4F6]">
                    Solid-state battery manufacturing yield (2027 brief)
                  </h4>
                  <span className="font-mono text-[12px] text-[#8491FF]">Report ready</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[
                    { k: "01", t: "Electrolyte purity", d: "Sulfide dry-room sensitivity drives pilot cost variance." },
                    { k: "02", t: "Cell density", d: "Leading automotive packs target 400–450 Wh/kg." },
                    { k: "03", t: "Export options", d: "Download clean sanitized HTML or raw Markdown." },
                  ].map((b) => (
                    <div key={b.k} className="p-4 rounded-xl bg-[#0E0E12] border border-white/[0.07]">
                      <span className="font-mono text-[11.5px] text-[#6E6E82]">{b.k}</span>
                      <p className="mt-1.5 text-[13.5px] font-medium text-[#F4F4F6]">{b.t}</p>
                      <p className="mt-1 text-[12.5px] text-[#A1A1B5] leading-relaxed">{b.d}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {mode === "studio" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-full">
                <div className="p-4 rounded-xl bg-[#0E0E12] border border-white/[0.07] space-y-2.5">
                  <p className="text-[12px] font-semibold text-[#F4F4F6]">Sources</p>
                  {["Q1_Architecture_RFC.pdf", "Inference_Benchmarks.docx", "API_Notes.md"].map((f) => (
                    <div key={f} className="px-3 py-2 rounded-lg bg-[#15151B] border border-white/[0.06] text-[12px] text-[#A1A1B5] truncate">
                      {f}
                    </div>
                  ))}
                </div>
                <div className="p-4 rounded-xl bg-[#0E0E12] border border-[#6D7CFF]/25 space-y-2.5 md:col-span-2">
                  <p className="text-[12px] font-semibold text-[#F4F4F6]">Studio artifacts</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {["Executive briefing", "Slide deck (PPTX)", "Audio overview", "Mermaid mind map"].map((a) => (
                      <div key={a} className="p-3 rounded-lg bg-[#15151B] border border-white/[0.07] text-[12.5px] text-[#E4E4EA]">
                        {a}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-white/[0.07] flex items-center justify-between text-[12px] text-[#6E6E82]">
              <span>Keyboard-first workflow · Dark refractive shell</span>
              <span className="font-mono text-[#A1A1B5]">Streaming SSE</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function LandingPage() {
  const [heroPrompt, setHeroPrompt] = useState("");
  const [heroModelId, setHeroModelId] = useState("gpt-6-astra");
  const [modelFilter, setModelFilter] = useState<ModelFilter>("all");
  const [modelQuery, setModelQuery] = useState("");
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

  const launchStudio = (promptText?: string, modelId?: string) => {
    if (typeof window !== "undefined") {
      if (modelId) {
        persistSelectedModel(modelId);
      }
      if (promptText && promptText.trim()) {
        localStorage.setItem("inixa_initial_prompt", promptText.trim());
      }
    }
    setShowApp(true);
  };

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    launchStudio(heroPrompt, heroModelId);
  };

  const enrichedModels = useMemo(
    () =>
      AI_MODELS.map((m) => ({
        model: m,
        ...classifyModel(m),
      })),
    []
  );

  const filteredModels = useMemo(() => {
    const q = modelQuery.trim().toLowerCase();
    return enrichedModels.filter((entry) => {
      const matchFilter = modelFilter === "all" || entry.category === modelFilter;
      const matchQuery =
        !q ||
        entry.model.label.toLowerCase().includes(q) ||
        entry.provider.toLowerCase().includes(q) ||
        (entry.model.description || "").toLowerCase().includes(q);
      return matchFilter && matchQuery;
    });
  }, [enrichedModels, modelFilter, modelQuery]);

  if (showApp) {
    return (
      <React.Suspense
        fallback={
          <div className="h-screen bg-[#09090C] flex flex-col items-center justify-center gap-4">
            <InixaLogo size={32} className="text-[#F4F4F6]" />
            <div className="w-6 h-6 border-2 border-white/10 border-t-[#6D7CFF] rounded-full animate-spin" />
          </div>
        }
      >
        <AppComponent />
      </React.Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090C] text-[#F4F4F6] overflow-x-hidden selection:bg-[#6D7CFF]/30">
      <TopNav onLaunch={() => launchStudio()} />

      {/* ===== EDITORIAL ASYMMETRIC HERO ===== */}
      <section className="relative pt-28 pb-20 lg:pt-36 lg:pb-24 px-6 border-b border-white/[0.06]">
        <div className="absolute inset-0 architectural-grid opacity-[0.3] pointer-events-none" />
        <div className="aurora-spotlight pointer-events-none" />

        <div className="relative max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-end">
          {/* Left: Bold Editorial Headline + Live Prompt Launcher */}
          <div className="lg:col-span-8">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="font-mono text-[12px] text-[#8491FF] mb-6"
            >
              Inixa AI Workspace · {AI_MODELS.length} live models
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="text-[clamp(2.75rem,6.4vw,5.4rem)] font-semibold tracking-[-0.04em] leading-[0.98] text-[#F4F4F6] [text-wrap:balance]"
            >
              Think, build, and compare across{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8491FF] via-[#B4BDFF] to-[#F4F4F6]">
                every frontier model
              </span>
              .
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.08 }}
              className="mt-6 text-[16.5px] sm:text-[18px] leading-relaxed text-[#A1A1B5] max-w-2xl"
            >
              One calm, keyboard-first command studio combining streaming chat, dual-model Arena, deep research, PDF notebooks, and voice &amp; media tools.
            </motion.p>

            {/* Real Try-in-Hero Prompt Bar */}
            <motion.form
              onSubmit={handleHeroSubmit}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.14 }}
              className="mt-9 max-w-2xl surface-refractive iris-ring rounded-2xl p-2 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.85)]"
            >
              <div className="flex items-center gap-2 px-3 pt-1 pb-2">
                <input
                  type="text"
                  value={heroPrompt}
                  onChange={(e) => setHeroPrompt(e.target.value)}
                  placeholder="Ask anything to jump straight into Studio..."
                  className="flex-1 bg-transparent text-[15px] text-[#F4F4F6] placeholder-[#6E6E82] outline-none py-2.5"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#6D7CFF] hover:bg-[#8491FF] text-white text-[13.5px] font-medium inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <span>Start</span>
                  <CornerDownLeft className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2 pb-1 border-t border-white/[0.06]">
                <select
                  aria-label="Choose starting model"
                  value={heroModelId}
                  onChange={(e) => setHeroModelId(e.target.value)}
                  className="bg-[#09090C] border border-white/[0.09] rounded-lg px-2.5 py-1 text-[12px] font-mono text-[#E4E4EA] outline-none focus:border-[#6D7CFF]/60"
                >
                  {AI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <span className="text-[11.5px] text-[#6E6E82]">
                  Opens Studio with your prompt ready
                </span>
              </div>
            </motion.form>

            {/* Quick prompt triggers */}
            <div className="mt-4 flex flex-wrap gap-2 max-w-2xl">
              {STARTER_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => launchStudio(sample, heroModelId)}
                  className="text-left text-[12px] text-[#A1A1B5] hover:text-[#F4F4F6] px-3 py-1.5 rounded-lg border border-white/[0.07] hover:border-[#6D7CFF]/35 bg-[#0E0E12]/60 transition-colors"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Editorial Quick Stats / Live Anchor Column */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.2 }}
            className="lg:col-span-4 lg:border-l lg:border-white/[0.08] lg:pl-8 space-y-6 pb-2"
          >
            <div className="space-y-4">
              {[
                { label: "Live verified models", value: String(AI_MODELS.length) },
                { label: "Integrated modes", value: "6 workspaces" },
                { label: "Setup required", value: "Zero keys" },
              ].map((stat) => (
                <div key={stat.label} className="pb-4 border-b border-white/[0.07] flex items-baseline justify-between gap-4">
                  <span className="text-[13px] text-[#A1A1B5]">{stat.label}</span>
                  <span className="font-mono text-[15px] font-semibold text-[#F4F4F6] tabular-nums">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => launchStudio()}
                className="text-[13.5px] font-medium text-[#8491FF] hover:text-[#B4BDFF] inline-flex items-center gap-1 transition-colors"
              >
                Enter empty workspace
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ===== SCROLL-LINKED WORKSPACE SHOWCASE ===== */}
      <section id="workspace" className="py-20 sm:py-28 px-6 scroll-mt-16">
        <div className="max-w-6xl mx-auto mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[12px] text-[#8491FF] mb-2">Interactive preview</p>
            <h2 className="text-[clamp(1.75rem,3vw,2.6rem)] font-semibold tracking-tight text-[#F4F4F6]">
              Four workflows, one interface
            </h2>
          </div>
          <p className="text-[14.5px] text-[#A1A1B5] max-w-md">
            Switch tabs below to preview Chat, Arena, Research, and Note-IX Studio.
          </p>
        </div>
        <StudioShowcase />
      </section>

      {/* ===== EDITORIAL CAPABILITIES INDEX ===== */}
      <section id="capabilities" className="py-20 sm:py-28 px-6 border-t border-white/[0.07] scroll-mt-16">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-14">
            <div className="lg:col-span-5">
              <p className="font-mono text-[12px] text-[#8491FF] mb-3">Capabilities</p>
              <h2 className="text-[clamp(1.85rem,3.4vw,2.85rem)] font-semibold tracking-tight leading-[1.08] text-[#F4F4F6]">
                Every tool engineered for daily speed
              </h2>
            </div>
            <div className="lg:col-span-7 flex items-end">
              <p className="text-[15.5px] leading-relaxed text-[#A1A1B5] max-w-xl">
                No cluttered dashboards or fake telemetry. Each workspace opens directly onto the task with shared keyboard navigation, session storage, and model switching.
              </p>
            </div>
          </div>

          <div className="border-t border-white/[0.08]">
            {CAPABILITY_ROWS.map((row) => (
              <div
                key={row.index}
                className="group grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 py-7 border-b border-white/[0.07] items-start hover:bg-white/[0.015] transition-colors px-2 -mx-2 rounded-lg"
              >
                <div className="md:col-span-1 font-mono text-[13px] text-[#6E6E82] group-hover:text-[#8491FF] transition-colors pt-0.5 tabular-nums">
                  {row.index}
                </div>
                <div className="md:col-span-4 flex items-center gap-3">
                  <row.icon className="w-4 h-4 text-[#8491FF] shrink-0" />
                  <h3 className="text-[18px] font-semibold tracking-tight text-[#F4F4F6]">
                    {row.title}
                  </h3>
                </div>
                <p className="md:col-span-5 text-[14.5px] leading-relaxed text-[#A1A1B5]">
                  {row.summary}
                </p>
                <div className="md:col-span-2 md:text-right font-mono text-[12px] text-[#6E6E82] pt-1">
                  {row.tag}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== LIVE FILTERABLE MODEL MATRIX ===== */}
      <section id="models" className="py-20 sm:py-28 px-6 border-t border-white/[0.07] scroll-mt-16">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <p className="font-mono text-[12px] text-[#8491FF] mb-2">Live registry</p>
              <h2 className="text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold tracking-tight text-[#F4F4F6]">
                {AI_MODELS.length} verified models — click to launch
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#6E6E82] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={modelQuery}
                  onChange={(e) => setModelQuery(e.target.value)}
                  placeholder="Filter models..."
                  className="h-9 pl-8 pr-3 w-44 sm:w-52 rounded-lg bg-[#0E0E12] border border-white/[0.09] text-[13px] text-[#F4F4F6] placeholder-[#6E6E82] outline-none focus:border-[#6D7CFF]/55"
                />
              </div>
              {(
                [
                  { id: "all", label: "All" },
                  { id: "reasoning", label: "Reasoning" },
                  { id: "fast", label: "Fast" },
                  { id: "context", label: "Long context" },
                  { id: "router", label: "Router" },
                ] as Array<{ id: ModelFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setModelFilter(f.id)}
                  className={`h-9 px-3 rounded-lg text-[12.5px] font-medium transition-colors ${
                    modelFilter === f.id
                      ? "bg-[#6D7CFF] text-white"
                      : "bg-[#0E0E12] border border-white/[0.08] text-[#A1A1B5] hover:text-[#F4F4F6]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredModels.map(({ model, provider, hint }) => (
              <button
                key={model.id}
                onClick={() => launchStudio(undefined, model.id)}
                className="text-left p-5 rounded-xl bg-[#0E0E12]/90 border border-white/[0.07] hover:border-[#6D7CFF]/45 hover:bg-[#15151B] transition-all group flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-mono text-[#6E6E82]">{provider}</span>
                    <span className="text-[11.5px] font-mono text-[#8491FF]">{hint}</span>
                  </div>
                  <h3 className="mt-2 text-[15.5px] font-semibold text-[#F4F4F6] group-hover:text-white flex items-center justify-between gap-2">
                    <span className="truncate">{model.label}</span>
                    <ArrowUpRight className="w-4 h-4 text-[#6E6E82] group-hover:text-[#8491FF] shrink-0 transition-colors" />
                  </h3>
                  <p className="mt-1.5 text-[12.5px] text-[#A1A1B5] line-clamp-2 leading-relaxed">
                    {model.description || model.modelStr}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-[11.5px] font-mono text-[#6E6E82]">
                  <span className="truncate">{model.modelStr}</span>
                  {heroModelId === model.id && <Check className="w-3.5 h-3.5 text-[#8491FF] shrink-0" />}
                </div>
              </button>
            ))}
          </div>

          {filteredModels.length === 0 && (
            <p className="text-center text-sm text-[#6E6E82] py-12">
              No models match &ldquo;{modelQuery}&rdquo;.
            </p>
          )}
        </div>
      </section>

      {/* ===== COMPANION APPS ===== */}
      <section id="apps" className="py-20 sm:py-24 px-6 border-t border-white/[0.07] scroll-mt-16">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4">
            <p className="font-mono text-[12px] text-[#8491FF] mb-2">Mobile</p>
            <h2 className="text-[28px] font-semibold tracking-tight text-[#F4F4F6]">
              Take Inixa to Android
            </h2>
            <p className="mt-2.5 text-[14.5px] text-[#A1A1B5] leading-relaxed">
              Lightweight direct APK build with quick model switching and voice support.
            </p>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="surface-glass rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-[#15151B] border border-white/[0.08] flex items-center justify-center shrink-0">
                  <InixaLogo size={22} className="text-[#F4F4F6]" />
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold text-[#F4F4F6]">Inixa AI Android</h3>
                  <p className="text-[12px] font-mono text-[#6E6E82] mt-0.5 tabular-nums">APK · 4.1 MB</p>
                  <p className="text-[13.5px] text-[#A1A1B5] mt-2 leading-relaxed">
                    Full chat, model switcher, and voice experience packaged for Android.
                  </p>
                </div>
              </div>
              <a
                href="/downloads/Inixa-AI.apk"
                download="Inixa-AI.apk"
                className="h-10 px-4 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-white text-[13px] font-medium inline-flex items-center gap-2 transition-colors w-fit"
              >
                <Download className="w-4 h-4" />
                Download APK
              </a>
            </div>

            <div className="surface-glass rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-[#15151B] border border-white/[0.08] overflow-hidden flex items-center justify-center shrink-0">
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
                  <h3 className="text-[16px] font-semibold text-[#F4F4F6]">Echo Music</h3>
                  <p className="text-[12px] font-mono text-[#6E6E82] mt-0.5">Android · ARM64</p>
                  <p className="text-[13.5px] text-[#A1A1B5] mt-2 leading-relaxed">
                    Ad-free hi-res audio streaming companion by the same creator.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled
                className="h-10 px-4 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[#6E6E82] text-[13px] font-medium inline-flex items-center gap-2 w-fit cursor-not-allowed"
              >
                <Clock className="w-4 h-4" />
                APK coming soon
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ===== CLOSING CTA & FOOTER ===== */}
      <section className="py-24 sm:py-32 px-6 border-t border-white/[0.07]">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-8">
          <h2 className="text-[clamp(2rem,4.2vw,3.5rem)] font-semibold tracking-[-0.03em] leading-[1.04] text-[#F4F4F6]">
            Ready when your next idea hits.
          </h2>
          <button
            onClick={() => launchStudio()}
            className="h-12 px-7 rounded-xl bg-[#6D7CFF] hover:bg-[#8491FF] text-white font-medium text-[14.5px] inline-flex items-center gap-2 transition-colors shrink-0 shadow-[0_0_32px_-6px_rgba(109,124,255,0.7)] w-fit"
          >
            Open Studio
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <footer className="border-t border-white/[0.07] py-10 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[#6E6E82]">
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
            <a href="mailto:keerthan4531@gmail.com" className="hover:text-[#F4F4F6] transition-colors">
              Contact
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
