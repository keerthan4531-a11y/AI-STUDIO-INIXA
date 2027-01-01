"use client";
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  Lightbulb,
  Zap,
  MessageSquare,
  Search,
  PenTool,
  Code2,
  ArrowUpRight,
  Compass,
  BookOpen,
} from 'lucide-react';
import { cn } from '../../components/common/GlassCard';

export interface ToolkitItem {
  title: string;
  description: string;
  icon: React.ElementType;
  color: string;
  prompt: string;
  category: 'study' | 'creation' | 'research';
}

export const TOOLKIT_ITEMS: ToolkitItem[] = [
  {
    title: 'Summarize & Mind Map',
    description: 'Convert long text into structured mind maps and key takeaways.',
    icon: Brain,
    color: '#6D7CFF',
    prompt: 'Summarize this text and create a clear Mermaid mind map: ',
    category: 'study',
  },
  {
    title: 'Quiz Me',
    description: 'Generate interactive quizzes to test your knowledge on any topic.',
    icon: Zap,
    color: '#8491FF',
    prompt: 'Create an interactive 5-question quiz on: ',
    category: 'study',
  },
  {
    title: 'Flashcards',
    description: 'Create memory cards for quick revision and memorization.',
    icon: Lightbulb,
    color: '#8491FF',
    prompt: 'Create 5 concise revision flashcards for: ',
    category: 'study',
  },
  {
    title: 'Research Assistant',
    description: 'Deep dive into topics with web citations and detailed analysis.',
    icon: Search,
    color: '#8491FF',
    prompt: 'Research this topic deeply and return a structured brief with sources: ',
    category: 'research',
  },
  {
    title: 'Explain simply',
    description: 'Simplify complex concepts into intuitive analogies.',
    icon: MessageSquare,
    color: '#8491FF',
    prompt: 'Explain this concept clearly using everyday analogies: ',
    category: 'study',
  },
  {
    title: 'Write an Essay',
    description: 'Draft well-structured essays with clear arguments.',
    icon: PenTool,
    color: '#8491FF',
    prompt: 'Draft a crisp, well-structured essay on: ',
    category: 'creation',
  },
];

interface StarterPrompt {
  label: string;
  prompt: string;
  action?: 'send' | 'fill';
  hint?: 'search' | 'think' | 'agent';
}

interface StarterCategory {
  id: 'code' | 'research' | 'write' | 'learn';
  label: string;
  icon: React.ElementType;
  prompts: StarterPrompt[];
}

const STARTER_CATEGORIES: StarterCategory[] = [
  {
    id: 'code',
    label: 'Code',
    icon: Code2,
    prompts: [
      {
        label: 'Architect a clean TypeScript API route with Zod validation and streaming SSE',
        prompt: 'Design a clean Next.js App Router API route in TypeScript with Zod validation and SSE streaming.',
        action: 'send',
        hint: 'think',
      },
      {
        label: 'Debug a React hydration mismatch or infinite useEffect loop in my component',
        prompt: 'Help me debug a React error — here is the component code and message: ',
        action: 'fill',
      },
      {
        label: 'Build a responsive interactive dashboard widget with Tailwind and Framer Motion',
        prompt: 'Build a sleek responsive analytics card widget using React, Tailwind CSS, and Framer Motion.',
        action: 'send',
      },
    ],
  },
  {
    id: 'research',
    label: 'Research',
    icon: Compass,
    prompts: [
      {
        label: 'Compare the strongest open-weight coding models released this year',
        prompt: 'Compare the top open-weight coding models with strengths, latency, context window, and best use cases.',
        action: 'send',
        hint: 'search',
      },
      {
        label: 'Break down a complex topic into a structured brief with verified citations',
        prompt: 'Research this topic deeply and provide a structured brief with sources: ',
        action: 'fill',
        hint: 'search',
      },
      {
        label: 'Analyze trade-offs between PostgreSQL, SQLite, and Firestore for a new SaaS',
        prompt: 'Give a crisp decision matrix comparing PostgreSQL, SQLite, and Firestore for an early-stage web app.',
        action: 'send',
        hint: 'think',
      },
    ],
  },
  {
    id: 'write',
    label: 'Write',
    icon: PenTool,
    prompts: [
      {
        label: 'Turn rough bullet notes into a clear executive summary or launch update',
        prompt: 'Turn these rough bullet notes into a crisp, natural launch update:\n\n',
        action: 'fill',
      },
      {
        label: 'Rewrite a technical explanation so non-engineers immediately understand it',
        prompt: 'Rewrite this technical explanation in plain, clear language for a product team:\n\n',
        action: 'fill',
      },
      {
        label: 'Draft a landing page hero headline, subheadline, and crisp CTA variations',
        prompt: 'Draft 5 sharp landing page hero headlines, subheadlines, and CTAs for: ',
        action: 'fill',
      },
    ],
  },
  {
    id: 'learn',
    label: 'Learn',
    icon: BookOpen,
    prompts: [
      {
        label: 'Summarize long text into key takeaways plus a visual Mermaid mind map',
        prompt: 'Summarize this text into key takeaways and create a clean Mermaid mind map:\n\n',
        action: 'fill',
      },
      {
        label: 'Create a 5-question interactive quiz to test my understanding fast',
        prompt: 'Create an interactive 5-question quiz with explanations on: ',
        action: 'fill',
      },
      {
        label: 'Build a 7-day focused study roadmap with daily hands-on milestones',
        prompt: 'Create a practical 7-day study roadmap with daily milestones to master: ',
        action: 'fill',
      },
    ],
  },
];

interface QuickStarterShelfProps {
  onSelect: (prompt: string, action?: 'send' | 'fill', hint?: 'search' | 'think' | 'agent') => void;
}

export function QuickStarterShelf({ onSelect }: QuickStarterShelfProps) {
  const [activeCategoryId, setActiveCategoryId] = useState<StarterCategory['id']>('code');
  const activeCategory =
    STARTER_CATEGORIES.find((c) => c.id === activeCategoryId) || STARTER_CATEGORIES[0];

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Lightweight category tabs */}
      <div
        role="tablist"
        aria-label="Starter categories"
        className="flex items-center justify-center sm:justify-start gap-1 border-b border-white/[0.06] mb-1.5"
      >
        {STARTER_CATEGORIES.map((category) => {
          const isActive = category.id === activeCategoryId;
          const Icon = category.icon;
          return (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveCategoryId(category.id)}
              className={cn(
                'relative flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium transition-colors rounded-t-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#6D7CFF]/60',
                isActive ? 'text-[#F4F4F6]' : 'text-[#7F7F94] hover:text-[#C8C8DA]'
              )}
            >
              <Icon className={cn('w-3.5 h-3.5', isActive ? 'text-[#8491FF]' : 'text-[#6E6E82]')} />
              <span>{category.label}</span>
              {isActive && (
                <motion.span
                  layoutId="starter-tab-underline"
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute bottom-0 left-2 right-2 h-[1.5px] bg-[#6D7CFF] rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Hairline-ruled single-line prompt rows (no truncated boxes) */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeCategory.id}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.14 }}
          className="divide-y divide-white/[0.05]"
        >
          {activeCategory.prompts.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onSelect(item.prompt, item.action, item.hint)}
              className="group w-full flex items-center justify-between gap-4 py-2.5 px-2 text-left rounded-md hover:bg-white/[0.03] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#6D7CFF]/60"
            >
              <span className="text-[13.5px] text-[#A9A9BC] group-hover:text-[#F4F4F6] transition-colors leading-snug">
                {item.label}
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {item.hint && (
                  <span className="hidden sm:inline font-mono text-[10.5px] text-[#6E6E82] group-hover:text-[#96A0FF] transition-colors">
                    {item.hint === 'search' ? 'web' : item.hint}
                  </span>
                )}
                <ArrowUpRight className="w-3.5 h-3.5 text-[#56566A] group-hover:text-[#8491FF] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </span>
            </button>
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

interface StudentToolkitProps {
  onSelect: (prompt: string) => void;
}

export function StudentToolkit({ onSelect }: StudentToolkitProps) {
  return (
    <QuickStarterShelf
      onSelect={(prompt) => onSelect(prompt)}
    />
  );
}
