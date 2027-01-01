"use client";
import React from 'react';
import { motion } from 'framer-motion';
import {
  Brain,
  Lightbulb,
  Zap,
  MessageSquare,
  Search,
  PenTool,
  Code2,
  Bug,
  Compass,
  GitBranch,
  ArrowUpRight,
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

export type StarterHint = 'search' | 'think' | 'agent';

interface BentoCardItem {
  title: string;
  subtitle: string;
  icon: React.ElementType;
  badge: string;
  prompt: string;
  action: 'send' | 'fill';
  hint?: StarterHint;
  featured?: boolean;
}

const BENTO_STARTERS: BentoCardItem[] = [
  {
    title: 'Architect TypeScript API',
    subtitle: 'Zod validation, error boundaries & SSE streaming',
    icon: Code2,
    badge: 'Think',
    prompt: 'Design a clean Next.js App Router API route in TypeScript with Zod validation and SSE streaming.',
    action: 'send',
    hint: 'think',
  },
  {
    title: 'Debug React Hydration',
    subtitle: 'Trace state mismatches or infinite effect loops',
    icon: Bug,
    badge: 'Code',
    prompt: 'Help me debug a React hydration or effect issue — here is the component and error:\n\n',
    action: 'fill',
  },
  {
    title: 'Compare Open Models',
    subtitle: 'Benchmark speed, context & coding strengths',
    icon: Compass,
    badge: 'Search',
    prompt: 'Compare the strongest open-weight coding models with latency, context window, and best use cases.',
    action: 'send',
    hint: 'search',
  },
  {
    title: 'Plan Autonomous Task',
    subtitle: 'Break down multi-step research & build workflows',
    icon: Zap,
    badge: 'Agent',
    prompt: 'Act as an engineering agent and create a step-by-step execution plan with deliverables for: ',
    action: 'fill',
    hint: 'agent',
  },
  {
    title: 'Summarize & Mind Map',
    subtitle: 'Turn raw notes into key takeaways & diagrams',
    icon: GitBranch,
    badge: 'Think',
    prompt: 'Summarize this text into concise takeaways and generate a clean Mermaid mind map:\n\n',
    action: 'fill',
    hint: 'think',
  },
  {
    title: 'Draft Launch Brief',
    subtitle: 'Shape rough bullets into crisp product copy',
    icon: PenTool,
    badge: 'Write',
    prompt: 'Turn these rough notes into a crisp, high-clarity product launch update:\n\n',
    action: 'fill',
  },
];

interface QuickStarterShelfProps {
  onSelect: (prompt: string, action?: 'send' | 'fill', hint?: StarterHint) => void;
}

export function QuickStarterShelf({ onSelect }: QuickStarterShelfProps) {
  return (
    <div className="w-full max-w-3xl mx-auto">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {BENTO_STARTERS.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.button
              key={card.title}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                type: 'spring',
                stiffness: 380,
                damping: 30,
                delay: idx * 0.035,
              }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => onSelect(card.prompt, card.action, card.hint)}
              className={cn(
                'group relative flex flex-col justify-between p-4 rounded-2xl text-left transition-colors',
                'bg-[#14161D]/90 hover:bg-[#1B1E28] border border-white/[0.055] hover:border-[#6D7CFF]/35',
                'shadow-[inset_0_1px_0_rgba(255,255,255,0.045)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_16px_36px_-18px_rgba(0,0,0,0.75)]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D7CFF]/60'
              )}
            >
              <div className="flex items-start justify-between gap-2 w-full mb-3">
                <div className="w-8 h-8 rounded-xl bg-[#1B1E28] group-hover:bg-[#6D7CFF]/15 flex items-center justify-center transition-colors">
                  <Icon className="w-4 h-4 text-[#8E95A5] group-hover:text-[#A5B0FF] transition-colors" strokeWidth={1.85} />
                </div>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/[0.045] group-hover:bg-[#6D7CFF]/15 text-[10.5px] font-medium text-[#8E95A5] group-hover:text-[#C5CDFF] transition-colors">
                  {card.badge}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-[#EAEAEA] leading-snug">
                    {card.title}
                  </h3>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#8E95A5]/0 group-hover:text-[#8491FF] transition-all shrink-0 -translate-x-1 translate-y-1 group-hover:translate-x-0 group-hover:translate-y-0" />
                </div>
                <p className="text-[12px] text-[#8E95A5] leading-relaxed line-clamp-2">
                  {card.subtitle}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

interface StudentToolkitProps {
  onSelect: (prompt: string) => void;
}

export function StudentToolkit({ onSelect }: StudentToolkitProps) {
  return <QuickStarterShelf onSelect={(prompt) => onSelect(prompt)} />;
}
