"use client";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Cpu,
  X,
  Search,
  Check,
  Bot,
  Zap as ZapIcon,
  Brain,
  Sparkles,
  Star,
  Boxes,
  Code,
  Terminal,
  Globe,
  Eye,
  Swords,
} from 'lucide-react';
import { cn } from '../../components/common/GlassCard';
import {
  OpenAILogo,
  GeminiLogo,
  GrokLogo,
  ClaudeLogo,
  MetaLogo,
  BaiduLogo,
  DeepSeekLogo,
  KimiLogo,
  ZaiLogo,
  QwenLogo,
  MiniMaxLogo,
} from '../../components/common/Logos';
import { AI_MODELS, type AIModel } from '../../services/aiEngine';
import { vibrate } from '../../utils/helpers';

export function ModelIcon({ model, active }: { model: AIModel; active: boolean }) {
  const size = 18;
  const color = active ? '#09090C' : model.iconColor || 'currentColor';
  const label = model.label.toLowerCase();

  if (label.includes('muse')) return <MetaLogo size={size} color={color} />;
  if (label.includes('grok')) return <GrokLogo size={size} color={color} />;
  if (label.includes('gemini')) return <GeminiLogo size={size} />;
  if (label.includes('claude')) return <ClaudeLogo size={size} color={color} />;
  if (label.includes('gpt') || label.includes('openai')) return <OpenAILogo size={size} color={color} />;
  if (label.includes('meta') || label.includes('llama') || label.includes('sam')) return <MetaLogo size={size} color={color} />;
  if (label.includes('baidu') || label.includes('ernie')) return <BaiduLogo size={size} color={color} />;
  if (label.includes('deepseek')) return <DeepSeekLogo size={size} color={color} />;
  if (label.includes('kimi')) return <KimiLogo size={size} />;
  if (label.includes('glm') || label.includes('zai')) return <ZaiLogo size={size} color={color} />;
  if (label.includes('qwen')) return <QwenLogo size={size} />;
  if (label.includes('minimax') || label.includes('hailuo')) return <MiniMaxLogo size={size} />;

  const iconCls = active ? 'text-[#09090C]' : 'text-[#C8C8DA]';
  switch (model.icon) {
    case 'Zap':
      return <ZapIcon size={size} className={iconCls} />;
    case 'Brain':
      return <Brain size={size} className={iconCls} />;
    case 'Sparkles':
      return <Sparkles size={size} className={iconCls} />;
    case 'Star':
      return <Star size={size} className={iconCls} />;
    case 'Boxes':
      return <Boxes size={size} className={iconCls} />;
    case 'Code':
      return <Code size={size} className={iconCls} />;
    case 'Terminal':
      return <Terminal size={size} className={iconCls} />;
    case 'Cpu':
      return <Cpu size={size} className={iconCls} />;
    case 'Globe':
      return <Globe size={size} className={iconCls} />;
    case 'Eye':
      return <Eye size={size} className={iconCls} />;
    case 'Swords':
      return <Swords size={size} className={iconCls} />;
    case 'Bot':
      return <Bot size={size} className={iconCls} />;
    default:
      return <Bot size={size} className={iconCls} />;
  }
}

type ProviderKey = 'all' | 'onesearch' | 'gai' | 'gpt' | 'lightning' | 'kilo' | 'stealth';

function getProviderMeta(model: AIModel): { key: Exclude<ProviderKey, 'all'>; name: string } {
  if (model.id.startsWith('onesearch-')) return { key: 'onesearch', name: 'OneSearch' };
  if (model.id.startsWith('gai-')) return { key: 'gai', name: 'GAI' };
  if (model.id.startsWith('gpt-')) return { key: 'gpt', name: 'GPT' };
  if (model.id.startsWith('lightning')) return { key: 'lightning', name: 'Lightning' };
  if (model.id.startsWith('kilo-')) return { key: 'kilo', name: 'Kilo Free' };
  return { key: 'stealth', name: 'Stealth' };
}

const PROVIDER_TABS: { id: ProviderKey; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'onesearch', label: 'OneSearch' },
  { id: 'gai', label: 'GAI' },
  { id: 'gpt', label: 'GPT' },
  { id: 'lightning', label: 'Lightning' },
  { id: 'kilo', label: 'Kilo' },
  { id: 'stealth', label: 'Stealth' },
];

export function ModelSelector({
  currentModel,
  onSelect,
  onClose,
}: {
  currentModel: AIModel;
  onSelect: (m: AIModel) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState<ProviderKey>('all');
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const filteredModels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AI_MODELS.filter((m) => {
      const provider = getProviderMeta(m);
      if (filter !== 'all' && provider.key !== filter) return false;
      if (!q) return true;
      return (
        m.label.toLowerCase().includes(q) ||
        m.modelStr.toLowerCase().includes(q) ||
        provider.name.toLowerCase().includes(q) ||
        (m.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [filter, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filter, query]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredModels.length ? (prev + 1) % filteredModels.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredModels.length
            ? (prev - 1 + filteredModels.length) % filteredModels.length
            : 0
        );
      } else if (e.key === 'Enter' && filteredModels[activeIndex]) {
        e.preventDefault();
        onSelect(filteredModels[activeIndex]);
        vibrate(20);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    if (window.innerWidth >= 640) {
      setTimeout(() => searchRef.current?.focus(), 40);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onSelect, filteredModels, activeIndex]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center p-0 sm:p-6"
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-md"
      />
      <motion.div
        initial={{ y: 20, opacity: 0, scale: 0.985 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 14, opacity: 0, scale: 0.985 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full sm:max-w-xl max-h-[84vh] surface-refractive sm:rounded-2xl rounded-t-2xl flex flex-col overflow-hidden"
      >
        {/* Search header */}
        <div className="flex items-center gap-3 px-4 h-14 border-b border-white/[0.07] shrink-0">
          <Search className="w-4 h-4 text-[#8491FF] shrink-0" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search models or providers..."
            className="flex-1 bg-transparent text-[14px] text-[#F4F4F6] placeholder:text-[#6E6E82] focus:outline-none"
          />
          <button
            onClick={onClose}
            aria-label="Close model picker"
            className="p-1.5 rounded-lg text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Provider filter bar */}
        <div className="px-4 py-2.5 flex items-center gap-1 overflow-x-auto hide-scrollbar border-b border-white/[0.06] shrink-0">
          {PROVIDER_TABS.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setFilter(t.id);
                  vibrate(8);
                }}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors border',
                  active
                    ? 'bg-[#6D7CFF]/15 text-[#A5B0FF] border-[#6D7CFF]/30'
                    : 'text-[#A1A1B5] hover:text-[#F4F4F6] hover:bg-white/[0.04] border-transparent'
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Model list */}
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5 hide-scrollbar">
          {filteredModels.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-[#6E6E82]">
              No models match &ldquo;{query}&rdquo;
            </div>
          ) : (
            filteredModels.map((model, idx) => {
              const isSelected = currentModel.id === model.id;
              const isHighlighted = activeIndex === idx;
              const provider = getProviderMeta(model);
              return (
                <button
                  key={model.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelect(model);
                    vibrate(20);
                  }}
                  className={cn(
                    'w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-left transition-colors border',
                    isSelected
                      ? 'bg-[#6D7CFF]/12 text-[#F4F4F6] border-[#6D7CFF]/25'
                      : isHighlighted
                        ? 'bg-white/[0.055] text-[#F4F4F6] border-white/[0.06]'
                        : 'hover:bg-white/[0.04] text-[#E2E2EC] border-transparent'
                  )}
                >
                  <div
                    className={cn(
                      'w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border transition-colors',
                      isSelected
                        ? 'bg-[#6D7CFF] border-[#6D7CFF]'
                        : 'bg-[#15151B] border-white/[0.08]'
                    )}
                  >
                    <ModelIcon model={model} active={isSelected} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[13.5px] font-medium text-[#F4F4F6] truncate">
                        {model.label}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#6E6E82] truncate mt-0.5 font-mono">
                      {provider.name} · {model.modelStr}
                    </p>
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-[#8491FF] shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Quiet footer */}
        <div className="px-4 py-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11.5px] text-[#6E6E82] shrink-0">
          <span className="tabular-nums">
            {filteredModels.length} of {AI_MODELS.length} models
          </span>
          <span className="hidden sm:inline font-mono">↑↓ Navigate · Enter Select · Esc Close</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
