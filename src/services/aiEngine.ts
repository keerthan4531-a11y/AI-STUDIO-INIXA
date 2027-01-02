/* eslint-disable @typescript-eslint/no-explicit-any */
import { createSignedHeaders, sanitizeInput } from '../lib/security';

// ═══════════════════════════════════════════════════════════════════
// Inixa AI Engine — 9router (decolua) Backend
// ═══════════════════════════════════════════════════════════════════
// 9router is a local AI proxy that routes to 40+ free providers.
// No API key, no cookie, no login required.
// Endpoint: http://localhost:20128/v1 (local)
// For production: Deploy 9router on Render/Railway via Docker.
// ═══════════════════════════════════════════════════════════════════

// ─── Model Definition ─────────────────────────────────────────────
export interface AIModel {
  id: string;
  label: string;
  engine: string;
  modelStr: string;
  provider?: string;
  badge?: string;
  badgeColor?: string;
  icon?: string;
  iconColor?: string;
  description?: string;
}

// ─── Available Models ──────────────────────────────────────────────
// These models are routed through 9router.
// 9router auto-selects the best free provider for each model.
// Model strings follow the format used by 9router's provider system.
export const AI_MODELS: AIModel[] = [

  // ════════════════════════════════════════════════════════════════
  // 🚀 ONESEARCH BEGAMOB (Verified Working)
  // ════════════════════════════════════════════════════════════════
  {
    id: 'onesearch-claude-sonnet-4-5',
    label: 'Claude Sonnet 4.5',
    engine: 'custom',
    modelStr: 'onesearch/claude-sonnet-4.5',
    badge: 'SONNET 4.5',
    badgeColor: 'amber',
    icon: 'Sparkles',
    iconColor: '#f59e0b',
    description: 'Anthropic Claude Sonnet 4.5 next-gen high capability model'
  },
  {
    id: 'onesearch-claude-opus-4-6',
    label: 'Claude Opus 4.6',
    engine: 'custom',
    modelStr: 'onesearch/claude-opus-4.6',
    badge: 'OPUS 4.6',
    badgeColor: 'red',
    icon: 'Brain',
    iconColor: '#ef4444',
    description: 'Anthropic Claude Opus 4.6 maximum capability deep frontier thinker'
  },
  {
    id: 'onesearch-gemini-3-flash',
    label: 'Gemini 3 Flash (OneSearch)',
    engine: 'custom',
    modelStr: 'onesearch/gemini-3-flash',
    badge: 'GEMINI 3',
    badgeColor: 'cyan',
    icon: 'Zap',
    iconColor: '#06b6d4',
    description: 'Google Gemini 3 Flash frontier model with ultra-low latency'
  },
  {
    id: 'onesearch-gemini-3-pro',
    label: 'Gemini 3 Pro (OneSearch)',
    engine: 'custom',
    modelStr: 'onesearch/gemini-3-pro',
    badge: 'GEMINI PRO',
    badgeColor: 'blue',
    icon: 'Brain',
    iconColor: '#2563eb',
    description: 'Google Gemini 3 Pro high capability multimodal reasoning model'
  },

  // ════════════════════════════════════════════════════════════════
  // ⚡ CHATGAI UNLIMITED (Verified Free Working)
  // ════════════════════════════════════════════════════════════════
  {
    id: 'gai-gpt-6-luna',
    label: 'GPT-6 Luna (Frontier)',
    engine: 'custom',
    modelStr: 'gai/GPT:gpt-6-luna',
    badge: 'GPT-6 LUNA',
    badgeColor: 'purple',
    icon: 'Brain',
    iconColor: '#a855f7',
    description: 'GPT-6 Luna — Next-gen reasoning & frontier autonomous coding model'
  },
  {
    id: 'gai-gemini-3-5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    engine: 'custom',
    modelStr: 'gai/GEMINI:gemini-3.5-flash-lite',
    badge: 'GEMINI 3.5',
    badgeColor: 'cyan',
    icon: 'Zap',
    iconColor: '#06b6d4',
    description: 'Google Gemini 3.5 Flash Lite next-gen ultra-fast model'
  },
  {
    id: 'gai-deepseek-v4-flash',
    label: 'DeepSeek V4 Flash',
    engine: 'custom',
    modelStr: 'gai/DEEPSEEK_OFFICIAL:deepseek-v4-flash',
    badge: 'DEEPSEEK V4',
    badgeColor: 'emerald',
    icon: 'Zap',
    iconColor: '#10b981',
    description: 'DeepSeek V4 Flash next-gen high-speed frontier model'
  },
  {
    id: 'gai-claude-haiku-5-5',
    label: 'Claude Haiku 5.5',
    engine: 'custom',
    modelStr: 'gai/BOLATU:claude-haiku-5-5',
    badge: 'HAIKU 5.5',
    badgeColor: 'orange',
    icon: 'Sparkles',
    iconColor: '#f97316',
    description: 'Anthropic Claude Haiku 5.5 responsive high-intelligence assistant'
  },
  {
    id: 'gai-claude-haiku-4-5',
    label: 'Claude Haiku 4.5',
    engine: 'custom',
    modelStr: 'gai/BOLATU:claude-haiku-4-5-20251001',
    badge: 'HAIKU 4.5',
    badgeColor: 'orange',
    icon: 'Sparkles',
    iconColor: '#f97316',
    description: 'Anthropic Claude Haiku 4.5 fast coding model'
  },
  {
    id: 'gai-gemma-4-31b',
    label: 'Gemma 4 31B IT',
    engine: 'custom',
    modelStr: 'gai/OPEN_ROUTER:google/gemma-4-31b-it',
    badge: 'GEMMA 4',
    badgeColor: 'teal',
    icon: 'Cpu',
    iconColor: '#14b8a6',
    description: 'Google Gemma 4 31B instruction-tuned open weights model'
  },
  {
    id: 'gai-mistral-nemo',
    label: 'Mistral NeMo 12B',
    engine: 'custom',
    modelStr: 'gai/OPEN_ROUTER:mistralai/mistral-nemo',
    badge: 'NEMO 12B',
    badgeColor: 'rose',
    icon: 'Code',
    iconColor: '#f43f5e',
    description: 'Nvidia + Mistral NeMo 12B high-efficiency coding model'
  },

  // ════════════════════════════════════════════════════════════════
  // 🔥 GPT-6 ASTRA & LUNA (Verified Working)
  // ════════════════════════════════════════════════════════════════
  {
    id: 'gpt-6-astra',
    label: 'GPT-6 Astra',
    engine: 'custom',
    modelStr: 'gpt-6-astra',
    badge: '🔥 GPT-6 ASTRA',
    badgeColor: 'violet',
    icon: 'Sparkles',
    iconColor: '#a855f7',
    description: 'GPT-6 Astra — OpenAI Next-Gen Frontier Superintelligence & Deep Reasoning (100% Free, Zero-Auth)'
  },
  {
    id: 'gpt-6-luna',
    label: 'GPT-6 Luna',
    engine: 'custom',
    modelStr: 'gpt-5-6',
    badge: 'DEFAULT',
    badgeColor: 'violet',
    icon: 'Sparkles',
    iconColor: '#8b5cf6',
    description: 'GPT-5.6 Luna — OpenAI Frontier Reasoning & High-Order Intelligence'
  },
  {
    id: 'gpt-5.6-luna-mini',
    label: 'GPT-5.6 Luna Mini',
    engine: 'custom',
    modelStr: 'gpt-5-6-mini',
    badge: 'FAST',
    badgeColor: 'blue',
    icon: 'Zap',
    iconColor: '#3b82f6',
    description: 'GPT-5.6 Luna Mini — High-speed reasoning model'
  },

  // ════════════════════════════════════════════════════════════════
  // ⚡ SHARKTIDE LIGHTNING (Verified Working)
  // ════════════════════════════════════════════════════════════════
  {
    id: 'lightning',
    label: 'Lightning Flash (GPT-OSS 20B)',
    engine: 'custom',
    modelStr: 'lightning',
    badge: 'LIGHTNING',
    badgeColor: 'amber',
    icon: 'Zap',
    iconColor: '#f59e0b',
    description: 'Lightning Flash — Ultra-fast 1s frontier model (100% Free, Zero Auth)'
  },
  {
    id: 'lightning-text-v2.1',
    label: 'Lightning 2.1 (Qwen 3.8 27B)',
    engine: 'custom',
    modelStr: 'lightning-text-v2.1',
    badge: 'QWEN 3.8',
    badgeColor: 'blue',
    icon: 'Sparkles',
    iconColor: '#3b82f6',
    description: 'Lightning 2.1 — Qwen 3.8 27B high-speed reasoning intelligence (100% Free, Zero Auth)'
  },

  // ════════════════════════════════════════════════════════════════
  // ⚡ KILO GATEWAY FREE MODELS (Verified Working)
  // ════════════════════════════════════════════════════════════════
  {
    id: 'kilo-auto-free',
    label: 'Kilo Auto Router (Free Pool)',
    engine: 'custom',
    modelStr: 'kilo/kilo-auto/free',
    badge: 'AUTO FREE',
    badgeColor: 'emerald',
    icon: 'Sparkles',
    iconColor: '#10b981',
    description: 'Kilo Auto Router — Automatically routes to the fastest active free model'
  },
  {
    id: 'kilo-nemotron-3.5-lightning',
    label: 'Nemotron 3.5 Lightning (NVIDIA)',
    engine: 'custom',
    modelStr: 'kilo/nvidia/nemotron-3.5-lightning:free',
    badge: 'LIGHTNING',
    badgeColor: 'amber',
    icon: 'Zap',
    iconColor: '#f59e0b',
    description: 'NVIDIA Nemotron 3.5 Lightning — High-speed low-latency reasoning model (100% Free)'
  },
  {
    id: 'kilo-liquid-lfm-3',
    label: 'LFM 3 1.7B (Liquid AI)',
    engine: 'custom',
    modelStr: 'kilo/liquid/lfm-3-1.7b:free',
    badge: 'LIQUID LFM3',
    badgeColor: 'violet',
    icon: 'Brain',
    iconColor: '#8b5cf6',
    description: 'Liquid Neural Network (LFM 3) — Next-gen dynamic adaptive neural architecture (100% Free)'
  },
  {
    id: 'kilo-openrouter-free',
    label: 'OpenRouter Free Router (200K)',
    engine: 'custom',
    modelStr: 'kilo/openrouter/free',
    badge: 'OPENROUTER',
    badgeColor: 'blue',
    icon: 'Sparkles',
    iconColor: '#3b82f6',
    description: 'OpenRouter Free Models Router — Intelligently routes across available high-quality free models (200K context)'
  },

  // ════════════════════════════════════════════════════════════════
  // 🐰 SPACE BUNNY AI (Verified Working)
  // ════════════════════════════════════════════════════════════════
  {
    id: 'space-bunny-alpha',
    label: 'Space Bunny Alpha (Stealth)',
    engine: 'custom',
    modelStr: 'spacebunny/alpha',
    badge: 'TOP-CLASS',
    badgeColor: 'pink',
    icon: 'Sparkles',
    iconColor: '#ec4899',
    description: 'Space Bunny Alpha — Stealth Frontier Reasoning Model with Chain-of-Thought (100% Free)'
  },

  // ════════════════════════════════════════════════════════════════
  // 🔴 BAIDU ERNIE (Restored — Zero-Auth via CF Worker)
  // ════════════════════════════════════════════════════════════════
  {
    id: 'baidu-ernie-smart',
    label: 'Baidu ERNIE Smart',
    engine: 'custom',
    modelStr: 'ernie/smartMode',
    badge: 'BAIDU',
    badgeColor: 'red',
    icon: 'Brain',
    iconColor: '#ef4444',
    description: 'Baidu ERNIE Smart Mode — Zero-auth, live verified working via chat.baidu.com'
  },
  {
    id: 'baidu-ernie-5.1',
    label: 'Baidu ERNIE 5.1',
    engine: 'custom',
    modelStr: 'ernie/ERINE-5.1',
    badge: 'BAIDU 5.1',
    badgeColor: 'red',
    icon: 'Brain',
    iconColor: '#ef4444',
    description: 'Baidu ERNIE 5.1 — Direct unauthenticated SSE proxy (strict, no fallback)'
  },

  // ════════════════════════════════════════════════════════════════
  // 🟣 OX ALPHA (Stealth Reasoning Model — Strict Direct Route)
  // ════════════════════════════════════════════════════════════════
  {
    id: 'oxalpha-stealth',
    label: 'Ox Alpha',
    engine: 'custom',
    modelStr: 'oxalpha/ox-alpha',
    badge: 'OXALPHA',
    badgeColor: 'violet',
    icon: 'Brain',
    iconColor: '#6e56cf',
    description: 'Ox Alpha Stealth Reasoning Model — 1M context (strict direct, no fallback)'
  },

  // ════════════════════════════════════════════════════════════════
  // 🌐 DIRECT VERIFIED CLOUD PROVIDERS (37/38 Live Tested)
  // ════════════════════════════════════════════════════════════════
  // ChatGPT Proxy (gpt-6, gpt-6-mini; gpt-5-6 & gpt-5-6-mini already above)
  { id: 'cgp-gpt-6', label: 'GPT-6 (ChatGPT Proxy)', engine: 'custom', modelStr: 'gpt-6', badge: 'GPT-6', badgeColor: 'violet', icon: 'Sparkles', iconColor: '#8b5cf6', description: 'GPT-6 via ChatGPT Proxy (Zero-Auth, ~2.2s)' },
  { id: 'cgp-gpt-6-mini', label: 'GPT-6 Mini (ChatGPT Proxy)', engine: 'custom', modelStr: 'gpt-6-mini', badge: 'GPT-6 MINI', badgeColor: 'blue', icon: 'Zap', iconColor: '#3b82f6', description: 'GPT-6 Mini via ChatGPT Proxy (Zero-Auth, ~2.2s)' },

  // FLM Stonechat
  { id: 'flm-auto', label: 'FLM Auto (Stonechat)', engine: 'custom', modelStr: 'flm/auto', badge: 'AUTO', badgeColor: 'emerald', icon: 'Zap', iconColor: '#10b981', description: 'FLM Stonechat Auto-Router (Zero-Auth, ~2.1s)' },

  // ApiAiFree
  { id: 'apiaifree-free-ai', label: 'Free AI (ApiAiFree)', engine: 'custom', modelStr: 'apiaifree/free-ai', badge: 'FREE AI', badgeColor: 'cyan', icon: 'Sparkles', iconColor: '#06b6d4', description: 'ApiAiFree general assistant (Zero-Auth)' },

  // ScoutCode
  { id: 'scout-nemotron-3-ultra', label: 'Nemotron 3 Ultra (ScoutCode)', engine: 'custom', modelStr: 'scout/nemotron-3-ultra', badge: 'ULTRA', badgeColor: 'emerald', icon: 'Brain', iconColor: '#10b981', description: 'NVIDIA Nemotron 3 Ultra via ScoutCode (Zero-Auth, ~2s)' },
  { id: 'scout-nemotron-3-5-super-vl', label: 'Nemotron 3.5 Super VL (ScoutCode)', engine: 'custom', modelStr: 'scout/nemotron-3.5-super-vl', badge: 'SUPER VL', badgeColor: 'teal', icon: 'Brain', iconColor: '#14b8a6', description: 'NVIDIA Nemotron 3.5 Super VL via ScoutCode (Zero-Auth)' },
  { id: 'scout-agnes-3-0-flash', label: 'Agnes 3.0 Flash (ScoutCode)', engine: 'custom', modelStr: 'scout/agnes-3.0-flash', badge: 'AGNES 3', badgeColor: 'amber', icon: 'Zap', iconColor: '#f59e0b', description: 'Agnes 3.0 Flash via ScoutCode (Zero-Auth, ~1.9s)' },

  // Begamob v3 & v2
  { id: 'begamob-gpt-5', label: 'GPT-5 (Begamob v3)', engine: 'custom', modelStr: 'begamob/gpt-5', badge: 'GPT-5', badgeColor: 'emerald', icon: 'Sparkles', iconColor: '#10b981', description: 'GPT-5 via Begamob v3 (Zero-Auth JWT)' },
  { id: 'begamob-gpt-5-mini', label: 'GPT-5 Mini (Begamob v3)', engine: 'custom', modelStr: 'begamob/gpt-5-mini', badge: 'GPT-5 MINI', badgeColor: 'blue', icon: 'Zap', iconColor: '#3b82f6', description: 'GPT-5 Mini via Begamob v3 (Zero-Auth JWT)' },
  { id: 'begamob-gemini-2-5-flash', label: 'Gemini 2.5 Flash (Begamob v3)', engine: 'custom', modelStr: 'begamob/gemini-2.5-flash', badge: 'GEMINI 2.5', badgeColor: 'cyan', icon: 'Zap', iconColor: '#06b6d4', description: 'Gemini 2.5 Flash via Begamob v3 (Zero-Auth JWT)' },
  { id: 'begamob-gpt-4o-mini-search', label: 'GPT-4o Mini Search (Begamob v2)', engine: 'custom', modelStr: 'begamob/gpt-4o-mini-search', badge: 'SEARCH', badgeColor: 'amber', icon: 'Globe', iconColor: '#f59e0b', description: 'GPT-4o Mini with Web Search via Begamob v2' },

  // MiniMax Chat
  { id: 'minimax-chat', label: 'MiniMax (Direct)', engine: 'custom', modelStr: 'minimax', badge: 'MINIMAX', badgeColor: 'rose', icon: 'Sparkles', iconColor: '#f43f5e', description: 'MiniMax AI direct chat (Zero-Auth, ~2.9s)' },
  { id: 'minimax-m2', label: 'MiniMax M2 (Direct)', engine: 'custom', modelStr: 'minimax-m2', badge: 'M2', badgeColor: 'pink', icon: 'Zap', iconColor: '#ec4899', description: 'MiniMax M2 direct chat (Zero-Auth, ~2.9s)' },

  // Additional ChatGAI Stealth Models (remaining 15 not already above)
  { id: 'gai-gpt-5-6-luna', label: 'GPT-5.6 Luna (ChatGAI)', engine: 'custom', modelStr: 'gai/GPT:gpt-5.6-luna', badge: 'LUNA 5.6', badgeColor: 'violet', icon: 'Sparkles', iconColor: '#8b5cf6', description: 'GPT-5.6 Luna via ChatGAI Stealth' },
  { id: 'gai-gpt-5-6-luna-b', label: 'GPT-5.6 Luna B (ChatGAI)', engine: 'custom', modelStr: 'gai/BOLATU:gpt-5.6-luna', badge: 'LUNA-B', badgeColor: 'purple', icon: 'Zap', iconColor: '#a855f7', description: 'GPT-5.6 Luna Bolatu via ChatGAI Stealth' },
  { id: 'gai-gpt-6-luna-b', label: 'GPT-6 Luna B (ChatGAI)', engine: 'custom', modelStr: 'gai/BOLATU:gpt-6-luna', badge: 'GPT-6 B', badgeColor: 'purple', icon: 'Brain', iconColor: '#a855f7', description: 'GPT-6 Luna Bolatu via ChatGAI Stealth' },
  { id: 'gai-claude-haiku-5-5-or', label: 'Claude Haiku 5.5 OR (ChatGAI)', engine: 'custom', modelStr: 'gai/OPEN_ROUTER:anthropic/claude-haiku-5.5', badge: 'HAIKU OR', badgeColor: 'orange', icon: 'Sparkles', iconColor: '#f97316', description: 'Claude Haiku 5.5 via ChatGAI OpenRouter' },
  { id: 'gai-gemini-3-5-flash-lite-b', label: 'Gemini 3.5 Flash Lite B (ChatGAI)', engine: 'custom', modelStr: 'gai/BOLATU:gemini-3.5-flash-lite', badge: 'GEM 3.5B', badgeColor: 'cyan', icon: 'Zap', iconColor: '#06b6d4', description: 'Gemini 3.5 Flash Lite Bolatu via ChatGAI' },
  { id: 'gai-gemini-3-1-flash-lite-b', label: 'Gemini 3.1 Flash Lite B (ChatGAI)', engine: 'custom', modelStr: 'gai/BOLATU:gemini-3.1-flash-lite-preview', badge: 'GEM 3.1B', badgeColor: 'cyan', icon: 'Zap', iconColor: '#06b6d4', description: 'Gemini 3.1 Flash Lite Preview via ChatGAI' },
  { id: 'gai-gemini-3-flash-b', label: 'Gemini 3 Flash B (ChatGAI)', engine: 'custom', modelStr: 'gai/BOLATU:gemini-3-flash-preview', badge: 'GEM 3B', badgeColor: 'blue', icon: 'Zap', iconColor: '#3b82f6', description: 'Gemini 3 Flash Preview via ChatGAI' },
  { id: 'gai-gemini-2-0-flash-b', label: 'Gemini 2.0 Flash B (ChatGAI)', engine: 'custom', modelStr: 'gai/BOLATU:gemini-2.0-flash', badge: 'GEM 2.0B', badgeColor: 'blue', icon: 'Zap', iconColor: '#3b82f6', description: 'Gemini 2.0 Flash via ChatGAI' },
  { id: 'gai-deepseek-3', label: 'DeepSeek V3 (ChatGAI)', engine: 'custom', modelStr: 'gai/DEEPSEEK:v3', badge: 'DS V3', badgeColor: 'emerald', icon: 'Brain', iconColor: '#10b981', description: 'DeepSeek V3 via ChatGAI Stealth' },
  { id: 'gai-deepseek-3-0324', label: 'DeepSeek V3 0324 (ChatGAI)', engine: 'custom', modelStr: 'gai/DEEPSEEK:v3-0324', badge: 'DS 0324', badgeColor: 'emerald', icon: 'Brain', iconColor: '#10b981', description: 'DeepSeek V3-0324 via ChatGAI Stealth' },
  { id: 'gai-deepseek-3-1-250821', label: 'DeepSeek V3.1 (ChatGAI)', engine: 'custom', modelStr: 'gai/DEEPSEEK:v3-1-250821', badge: 'DS V3.1', badgeColor: 'teal', icon: 'Brain', iconColor: '#14b8a6', description: 'DeepSeek V3.1 via ChatGAI Stealth' },
  { id: 'gai-deepseek-3-2-no-thinking', label: 'DeepSeek V3.2 Fast (ChatGAI)', engine: 'custom', modelStr: 'gai/DEEPSEEK:v3.2-no-thinking', badge: 'DS V3.2', badgeColor: 'teal', icon: 'Zap', iconColor: '#14b8a6', description: 'DeepSeek V3.2 (No Thinking) via ChatGAI' },
  { id: 'gai-doubao-1-5-pro-32k', label: 'Doubao 1.5 Pro 32K (ChatGAI)', engine: 'custom', modelStr: 'gai/DOUBAO:doubao-1-5-pro-32k', badge: 'DOUBAO', badgeColor: 'blue', icon: 'Sparkles', iconColor: '#3b82f6', description: 'ByteDance Doubao 1.5 Pro 32K via ChatGAI' },
  { id: 'gai-step-3-5-flash', label: 'Step 3.5 Flash (ChatGAI)', engine: 'custom', modelStr: 'gai/OPEN_ROUTER:step-3.5-flash', badge: 'STEP 3.5', badgeColor: 'amber', icon: 'Zap', iconColor: '#f59e0b', description: 'StepFun 3.5 Flash via ChatGAI OpenRouter' },
  { id: 'gai-step-3-5-flash-free', label: 'Step 3.5 Flash Free (ChatGAI)', engine: 'custom', modelStr: 'gai/OPEN_ROUTER:step-3.5-flash-free', badge: 'STEP FREE', badgeColor: 'amber', icon: 'Zap', iconColor: '#f59e0b', description: 'StepFun 3.5 Flash Free via ChatGAI OpenRouter' },

];


// Default to GPT-6 Astra
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('inixa_ai_model');
  } catch (e) { }
}

export const getSelectedModel = (): AIModel => {
  if (typeof window !== 'undefined') {
    try {
      const savedId = localStorage.getItem('inixa_ai_model');
      if (savedId) {
        const model = AI_MODELS.find(m => m.id === savedId);
        if (model) return model;
      }
    } catch (e) { }
  }
  return AI_MODELS.find(m => m.id === 'gpt-6-astra') || AI_MODELS[0];
};

export const setSelectedModel = (id: string) => {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('inixa_ai_model', id);
    } catch (e) { }
  }
};

// ΓöÇΓöÇΓöÇ Image Generation (Pollinations ΓÇö Free, no key) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
export type ImageModelType = 'muse-image' | 'agnes-image' | 'flux' | 'flux-realism' | 'any-dark' | 'flux-anime' | 'flux-3d' | 'turbo-v';

export const IMAGE_MODELS: { id: ImageModelType; label: string }[] = [
  { id: 'muse-image', label: 'Muse Image (Agentic Synthesis)' },
  { id: 'agnes-image', label: 'Agnes Image 2.5 Flash (HD 8K)' },
  { id: 'flux', label: 'FLUX.1 Pro (Ultimate)' },
  { id: 'flux-realism', label: 'FLUX.1 Realism (Ultra)' },
  { id: 'flux-anime', label: 'FLUX Anime (Stylized)' },
  { id: 'flux-3d', label: 'FLUX 3D (Rendered)' },
  { id: 'any-dark', label: 'Cinematic Dark (Elite)' },
  { id: 'turbo-v', label: 'DreamShaper Fast' },
];

export const aiGenerateImageWithProgress = async (
  prompt: string,
  onProgress?: (pct: number) => void,
  options?: { width?: number; height?: number; seed?: number; model?: ImageModelType }
): Promise<string> => {
  // Simulate progress
  if (onProgress) {
    let p = 0;
    const interval = setInterval(() => {
      p += 15;
      if (p >= 90) clearInterval(interval);
      onProgress(Math.min(p, 90));
    }, 500);
  }

  const { width = 1024, height = 1024, seed = Math.floor(Math.random() * 99999), model = 'flux' } = options || {};

  const response = await fetch(`${CF_WORKER_URL}/api/generate-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, model, width, height, seed })
  });

  if (!response.ok) {
    let errorMsg = 'Image generation failed';
    try {
      const errData = await response.json();
      if (errData.error) errorMsg = errData.error;
    } catch (e) {
      // Ignore parse error
    }
    throw new Error(errorMsg);
  }

  const blob = await response.blob();
  if (onProgress) onProgress(100);

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

// ΓöÇΓöÇΓöÇ Cloudflare Worker URL ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
export const CF_WORKER_URL = 'https://divine-leaf-d1cf.antigravity4531.workers.dev';


// ΓöÇΓöÇΓöÇ Direct Pollinations API (OpenAI-compatible) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
// text.pollinations.ai/openai ΓÇö free, no key, CORS-enabled
// Works directly from browser!
async function callPollinationsDirect(
  messages: any[],
  modelName: string,
  onChunk?: (c: string, citations?: string[]) => void
): Promise<string> {
  console.log(`[Pollinations] Routing to CF Worker /pollinations with model: ${modelName}`);

  try {
    const res = await fetch(`${CF_WORKER_URL}/pollinations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelName,
        messages,
      }),
    });

    const data = await res.json();
    if (data.ok && data.content) {
      console.log(`[Pollinations] Success! Tier used: ${data.tier}`);
      if (onChunk) onChunk(data.content);
      return data.content;
    }

    console.warn('[Pollinations] CF Worker returned error:', data.error);
    return `ΓÜá∩╕Å Pollinations error: ${data.error || 'Empty response'}`;
  } catch (e) {
    console.error('[Pollinations] Fetch error:', e);
    return 'ΓÜá∩╕Å Failed to reach Pollinations CF Worker. Check your connection.';
  }
}

// ΓöÇΓöÇΓöÇ Direct DDG via CF Worker ΓåÆ Pollinations fallback ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
async function callDDGDirect(
  messages: any[],
  modelName: string,
  onChunk?: (c: string) => void
): Promise<string> {
  console.log(`[DDG Direct] Trying CF Worker /ddg with model: ${modelName}`);

  // Try CF Worker /ddg endpoint first
  try {
    const res = await fetch(`${CF_WORKER_URL}/ddg`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modelName, messages }),
    });

    const data = await res.json();
    if (data.ok && data.content) {
      console.log('[DDG Direct] CF Worker /ddg succeeded!');
      if (onChunk) onChunk(data.content);
      return data.content;
    }
    console.warn('[DDG Direct] CF Worker /ddg failed:', data.error);
  } catch (e) {
    console.warn('[DDG Direct] CF Worker /ddg error:', e);
  }

  // Fallback: Try CF Worker /pollinations (which has DDG as a tier)
  console.log('[DDG Direct] Falling back to CF Worker /pollinations');
  try {
    const res = await fetch(`${CF_WORKER_URL}/pollinations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modelName, messages }),
    });

    const data = await res.json();
    if (data.ok && data.content) {
      console.log('[DDG Direct] CF Worker /pollinations succeeded! Tier:', data.tier);
      if (onChunk) onChunk(data.content);
      return data.content;
    }
    console.warn('[DDG Direct] CF Worker /pollinations also failed:', data.error);
  } catch (e) {
    console.warn('[DDG Direct] CF Worker /pollinations error:', e);
  }

  // Final fallback: Pollinations direct API
  console.log('[DDG Direct] Final fallback to text.pollinations.ai');
  return callPollinationsDirect(messages, 'openai', onChunk);
}

// ΓöÇΓöÇΓöÇ Helper: Handle SSE Streaming ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
async function handleSSEStream(res: Response, onChunk: (c: string, citations?: string[]) => void): Promise<string> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder('utf-8');
  let fullReply = '';
  let buffer = '';
  let citations: string[] | undefined = undefined;
  let isReasoningActive = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let changed = false;
    let boundary = buffer.indexOf('\n');
    while (boundary !== -1) {
      const line = buffer.slice(0, boundary).trim();
      buffer = buffer.slice(boundary + 1);

      if (line.startsWith('data: ')) {
        const dataStr = line.slice(6).trim();
        if (dataStr === '[DONE]') continue;
        try {
          const parsed = JSON.parse(dataStr);
          if (parsed.citations && Array.isArray(parsed.citations)) citations = parsed.citations;

          // Universal content extractor for OpenAI, Anthropic, Perplexity, OverChat, Pollinations, ChatX
          const content =
            parsed.delta ||
            parsed.choices?.[0]?.delta?.content ||
            parsed.choices?.[0]?.text ||
            parsed.data?.answer ||
            parsed.data?.text ||
            parsed.data?.content ||
            parsed.message ||
            (typeof parsed.content === 'string' ? parsed.content : '') ||
            parsed.text ||
            parsed.response ||
            '';

          const reasoning =
            parsed.choices?.[0]?.delta?.reasoning_content ||
            parsed.choices?.[0]?.delta?.reasoning ||
            parsed.data?.reasoning ||
            '';

          if (reasoning) {
            if (!isReasoningActive) {
              if (!fullReply.includes('<think>')) {
                fullReply += '<think>\n';
              }
              isReasoningActive = true;
            }
            fullReply += reasoning;
            changed = true;
          }

          if (content) {
            if (isReasoningActive) {
              if (!fullReply.includes('</think>')) {
                fullReply += '\n</think>\n\n';
              }
              isReasoningActive = false;
            }
            fullReply += content;
            changed = true;
          }
        } catch (e) {
          // If raw text chunk (not JSON)
          if (dataStr && !dataStr.startsWith('{') && !dataStr.startsWith('[')) {
            fullReply += dataStr;
            changed = true;
          }
        }
      }
      boundary = buffer.indexOf('\n');
    }

    if (changed) {
      onChunk(fullReply, citations);
    }
  }

  if (isReasoningActive && !fullReply.includes('</think>')) {
    fullReply += '\n</think>\n\n';
    onChunk(fullReply, citations);
  }

  return fullReply || 'No response received from the AI model.';
}

// ΓöÇΓöÇΓöÇ Provider Rate Limit Cache Helpers ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function setProviderLimit(provider: string) {
  try {
    localStorage.setItem(`inixa_rate_limit_${provider}`, Date.now().toString());
  } catch (e) {
    // Ignore localStorage errors
  }
}

function checkProviderLimit(provider: string): boolean {
  try {
    const stored = localStorage.getItem(`inixa_rate_limit_${provider}`);
    if (!stored) return false;

    const timestamp = parseInt(stored, 10);
    const TWO_MINUTES = 2 * 60 * 1000;

    if (Date.now() - timestamp < TWO_MINUTES) {
      return true; // Limit is active
    } else {
      localStorage.removeItem(`inixa_rate_limit_${provider}`); // Expired
      return false;
    }
  } catch (e) {
    return false;
  }
}

// ΓöÇΓöÇΓöÇ Main Chat Engine ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
// All requests go through our Next.js API route (/api/chat)
export const aiChat = async (
  messages: any[],
  onChunk?: (c: string, citations?: string[]) => void,
  modelOverride?: any
): Promise<string> => {
  try {
    const model = modelOverride || getSelectedModel();

    // Extract the text content from the last message
    const lastMessage = messages[messages.length - 1];
    const messageText = typeof lastMessage.content === 'string'
      ? lastMessage.content
      : Array.isArray(lastMessage.content)
        ? lastMessage.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n')
        : String(lastMessage.content);

    // Build full conversation history for context
    const conversationHistory = messages.map(m => ({
      role: m.role as string,
      content: typeof m.content === 'string'
        ? m.content
        : Array.isArray(m.content)
          ? m.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n')
          : String(m.content)
    }));

    const modelStr = model.modelStr;
    console.log(`[aiChat] Model: ${model.label}, Engine: ${model.engine}, ModelStr: ${modelStr}, Provider: ${model.provider || 'default'}`);

    const API_BASE = ''; // Always use relative URLs to prevent CORS issues on Vercel

    // Route based on engine type
    let endpointPath: string;
    let fetchUrl: string;

    if (model.engine === 'direct') {
      // Direct models go through our INIXA AI Gateway CF Worker
      // This hits Pollinations/DDG directly - no G4F, no proxies!
      fetchUrl = `${CF_WORKER_URL}/v1/chat/completions`;
      console.log(`[aiChat] Direct routing via CF Worker: ${fetchUrl}`);
    } else if (model.engine === 'g4f') {
      // ΓöÇΓöÇ Client-Side Direct Fetch Attempt (User IP) ΓöÇΓöÇ
      let directEndpoint = '';
      let directModelStr = '';

      let customDirectHeaders: Record<string, string> | null = null;
      let customDirectBody: string | null = null;
      let provider = 'g4f';

      if (modelStr.startsWith('deepinfra/')) {
        directModelStr = modelStr.replace('deepinfra/', '');
        directEndpoint = 'https://api.deepinfra.com/v1/openai/chat/completions';
        provider = 'deepinfra';
      } else if (modelStr.startsWith('qwen_worker/')) {
        directModelStr = modelStr.replace('qwen_worker/', '');
        directEndpoint = 'https://ultimate-ai-worker.keerthan4531.workers.dev/v1/chat/completions';
        provider = 'qwen_worker';
      } else if (modelStr.startsWith('updf')) {
        directEndpoint = 'https://ultimate-ai-worker.keerthan4531.workers.dev/v1/chat/completions';
        provider = 'updf';
      } else if (modelStr.startsWith('overchat/')) {
        directModelStr = modelStr;
        directEndpoint = ''; // Skip direct fetch to avoid browser CORS; let /api/chat/g4f handle server fetch
        provider = 'overchat';
      } else if (modelStr.startsWith('g4f/')) {
        directModelStr = modelStr.replace('g4f/', '');
        directEndpoint = 'https://g4f.space/v1/chat/completions';
        provider = 'g4f';
      } else {
        directModelStr = modelStr.replace('g4f/', '');
        directEndpoint = 'https://g4f.space/v1/chat/completions';
        provider = 'g4f';
      }

      if (!directEndpoint) {
        console.log(`[Frontend Fetch] Direct endpoint disabled for ${provider}. Routing via Backend Proxy Pool...`);
      } else if (checkProviderLimit(provider)) {
        console.log(`[Frontend Fetch] User IP rate limited for ${provider}. Skipping direct fetch for 2 minutes.`);
      } else {
        console.log(`[Frontend Fetch] Attempting to hit ${directEndpoint} from User IP...`);
        try {
          const directRes = await fetch(directEndpoint, {
            method: 'POST',
            headers: customDirectHeaders || {
              'Content-Type': 'application/json',
              'Accept': onChunk ? 'text/event-stream' : 'application/json'
            },
            body: customDirectBody || JSON.stringify({
              messages: conversationHistory,
              model: directModelStr,
              stream: !!onChunk,
              max_tokens: 8192
            })
          });

          if (directRes.ok) {
            console.log(`[Frontend Fetch] Success from User IP!`);
            if (onChunk && directRes.body) {
              const resText = await handleSSEStream(directRes, onChunk);
              if (resText && resText !== 'No response received from the AI model.') {
                return resText;
              }
              console.warn(`[Frontend Fetch] Direct endpoint returned empty stream (0 bytes). Falling back to Backend Proxy Pool...`);
            } else {
              const data = await directRes.json();
              const content = data.choices?.[0]?.message?.content || data.reply || '';
              const reasoning = data.choices?.[0]?.message?.reasoning_content || data.choices?.[0]?.message?.reasoning || '';
              let reply = content;
              if (reasoning) {
                reply = `<think>\n${reasoning}\n</think>\n${content}`;
              }
              if (reply) return reply;
            }
          } else {
            const status = directRes.status;
            console.warn(`[Frontend Fetch] Failed with status ${status}. Falling back to Backend Proxy Pool...`);
            setProviderLimit(provider);
          }
        } catch (err) {
          console.warn(`[Frontend Fetch] Network error: ${err}. Falling back to Backend Proxy Pool...`);
          setProviderLimit(provider);
        }
      } // End of else block for checkProviderLimit

      endpointPath = '/api/chat/g4f';
      fetchUrl = `${API_BASE}${endpointPath}`;
    } else if (model.provider === 'chatx' || modelStr.startsWith('chatx/') || modelStr.toLowerCase().includes('grok')) {
      // ═══════════════════════════════════════════════════════════════════
      // ⚡ ChatX.ai Direct Route — STRICT: NO FALLBACK, SHOW REAL ERRORS
      // ═══════════════════════════════════════════════════════════════════
      const targetModel = modelStr.replace('chatx/', '');
      const lastUserMsg = [...conversationHistory].reverse().find(m => m.role === 'user');
      const promptText = typeof lastUserMsg?.content === 'string' ? lastUserMsg.content : JSON.stringify(lastUserMsg?.content || '');

      console.log(`[aiChat ChatX] Direct invocation for ${modelStr} (Strict mode, no fallback)...`);

      try {
        const res = await fetch(`${API_BASE}/api/chat/chatx`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptText,
            model: targetModel,
            turnstileToken: ''
          })
        });

        if (!res.ok) {
          let errDetail = `HTTP ${res.status}: ${res.statusText}`;
          try {
            const data = await res.json();
            if (data.error) errDetail = data.error;
          } catch {
            try {
              const text = await res.text();
              if (text) errDetail = text;
            } catch { }
          }
          const errorMsg = `\n\n❌ [ChatX Error - ${targetModel}]: ${errDetail}`;
          if (onChunk) onChunk(errorMsg);
          return errorMsg;
        }

        // Handle streaming response directly from ChatX
        if (onChunk && res.body) {
          const sseReply = await handleSSEStream(res, onChunk);
          if (sseReply && sseReply !== 'No response received from the AI model.') {
            return sseReply;
          }
          const emptyMsg = `\n\n❌ [ChatX Error - ${targetModel}]: No response received or model restricted.`;
          onChunk(emptyMsg);
          return emptyMsg;
        } else {
          const data = await res.json();
          const content = data.reply || data.choices?.[0]?.message?.content || '';
          if (content) {
            if (onChunk) onChunk(content);
            return content;
          }
          const emptyMsg = `\n\n❌ [ChatX Error - ${targetModel}]: No response received from ChatX engine.`;
          if (onChunk) onChunk(emptyMsg);
          return emptyMsg;
        }
      } catch (err: any) {
        console.error(`[aiChat ChatX Error]:`, err);
        const netErrorMsg = `\n\n❌ [ChatX Connection Error - ${targetModel}]: ${err.message || 'Failed to connect to /api/chat/chatx'}`;
        if (onChunk) onChunk(netErrorMsg);
        return netErrorMsg;
      }
    } else if (model.id === 'gpt-6-astra' || modelStr === 'gpt-6-astra' || modelStr === 'gpt-6' || modelStr.startsWith('gpt-6-astra')) {
      // ═══════════════════════════════════════════════════════════════════
      // 🔥 GPT-6 ASTRA — FRONTIER SUPERINTELLIGENCE (MULTI-ROUTE FALLBACK)
      // ═══════════════════════════════════════════════════════════════════
      const lastUserMsg = [...conversationHistory].reverse().find(m => m.role === 'user');
      const promptText = typeof lastUserMsg?.content === 'string' ? lastUserMsg.content : JSON.stringify(lastUserMsg?.content || '');

      console.log(`[aiChat GPT-6 Astra] Direct invocation for ${modelStr}...`);

      const primaryEndpoint = `${API_BASE}/api/chat/gpt6`;
      const fallbackEndpoint = `${API_BASE}/api/gpt6`;

      try {
        let res = await fetch(primaryEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptText,
            messages: conversationHistory,
            stream: !!onChunk
          })
        });

        if (!res.ok && (res.status === 401 || res.status === 404)) {
          console.warn(`[aiChat GPT-6 Astra] ${primaryEndpoint} returned ${res.status}. Trying fallback: ${fallbackEndpoint}...`);
          res = await fetch(fallbackEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: promptText,
              messages: conversationHistory,
              stream: !!onChunk
            })
          });
        }

        if (!res.ok) {
          let errDetail = `HTTP ${res.status}: ${res.statusText}`;
          try {
            const data = await res.json();
            if (data.error) errDetail = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
            else if (data.message) errDetail = data.message;
          } catch {
            try {
              const text = await res.text();
              if (text) errDetail = text;
            } catch { }
          }
          const errorMsg = `\n\n❌ [GPT-6 Astra Error]: ${errDetail}`;
          if (onChunk) onChunk(errorMsg);
          return errorMsg;
        }

        if (onChunk && res.body) {
          const sseReply = await handleSSEStream(res, onChunk);
          if (sseReply && sseReply !== 'No response received from the AI model.') {
            return sseReply;
          }
          const emptyMsg = `\n\n❌ [GPT-6 Astra Error]: No response received from GPT-6 Astra engine.`;
          onChunk(emptyMsg);
          return emptyMsg;
        } else {
          const data = await res.json();
          const content = data.reply || data.choices?.[0]?.message?.content || '';
          if (content) {
            if (onChunk) onChunk(content);
            return content;
          }
          const emptyMsg = `\n\n❌ [GPT-6 Astra Error]: Empty response received from engine.`;
          if (onChunk) onChunk(emptyMsg);
          return emptyMsg;
        }
      } catch (err: any) {
        console.error(`[aiChat GPT-6 Astra Error]:`, err);
        const netErrorMsg = `\n\n❌ [GPT-6 Astra Connection Error]: ${err.message || 'Failed to connect to GPT-6 endpoint'}`;
        if (onChunk) onChunk(netErrorMsg);
        return netErrorMsg;
      }
    } else if (model.provider === 'perplexity' || modelStr.startsWith('pplx/') || modelStr.startsWith('perplexity/')) {
      // ═══════════════════════════════════════════════════════════════════
      // 🌐 PERPLEXITY AI — REAL-TIME WEB SEARCH & CITATIONS (NO FALLBACK)
      // ═══════════════════════════════════════════════════════════════════
      const targetModel = modelStr.replace(/^(pplx\/|perplexity\/)/, '');
      const lastUserMsg = [...conversationHistory].reverse().find(m => m.role === 'user');
      const promptText = typeof lastUserMsg?.content === 'string' ? lastUserMsg.content : JSON.stringify(lastUserMsg?.content || '');

      console.log(`[aiChat Perplexity] Direct invocation for ${modelStr} (Strict mode, no fallback)...`);

      const primaryEndpoint = `${API_BASE}/api/chat/perplexity`;
      const fallbackEndpoint = `${API_BASE}/api/pplx`;

      try {
        let res = await fetch(primaryEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptText,
            messages: conversationHistory,
            model: targetModel,
            stream: !!onChunk
          })
        });

        // If primary returned 401 (Vercel deployment protection) or 404, try secondary endpoint
        if (!res.ok && (res.status === 401 || res.status === 404)) {
          console.warn(`[aiChat Perplexity] ${primaryEndpoint} returned ${res.status}. Trying fallback: ${fallbackEndpoint}...`);
          res = await fetch(fallbackEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: promptText,
              messages: conversationHistory,
              model: targetModel,
              stream: !!onChunk
            })
          });
        }

        if (!res.ok) {
          let errDetail = `HTTP ${res.status}: ${res.statusText}`;
          try {
            const data = await res.json();
            if (data.error) errDetail = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
            else if (data.message) errDetail = data.message;
          } catch {
            try {
              const text = await res.text();
              if (text) errDetail = text;
            } catch { }
          }
          const errorMsg = `\n\n❌ [Perplexity Error - ${targetModel}]: ${errDetail}`;
          if (onChunk) onChunk(errorMsg);
          return errorMsg;
        }

        if (onChunk && res.body) {
          const sseReply = await handleSSEStream(res, onChunk);
          if (sseReply && sseReply !== 'No response received from the AI model.') {
            return sseReply;
          }
          const emptyMsg = `\n\n❌ [Perplexity Error - ${targetModel}]: No response received from Perplexity engine.`;
          onChunk(emptyMsg);
          return emptyMsg;
        } else {
          const data = await res.json();
          const content = data.reply || data.choices?.[0]?.message?.content || '';
          if (content) {
            if (onChunk) onChunk(content);
            return content;
          }
          const emptyMsg = `\n\n❌ [Perplexity Error - ${targetModel}]: Empty response received from Perplexity engine.`;
          if (onChunk) onChunk(emptyMsg);
          return emptyMsg;
        }
      } catch (err: any) {
        console.error(`[aiChat Perplexity Error]:`, err);
        const netErrorMsg = `\n\n❌ [Perplexity Connection Error - ${targetModel}]: ${err.message || 'Failed to connect to /api/chat/perplexity'}`;
        if (onChunk) onChunk(netErrorMsg);
        return netErrorMsg;
      }
    } else if (model.provider === 'kilo' || modelStr.startsWith('kilo/')) {
      // ═══════════════════════════════════════════════════════════════════
      // ⚡ KILO AI GATEWAY — 100% FREE, ULTRA-FAST LIQUID/COHERE/QWEN (NO FALLBACK)
      // ═══════════════════════════════════════════════════════════════════
      const targetModel = modelStr.replace(/^kilo\//, '');
      const lastUserMsg = [...conversationHistory].reverse().find(m => m.role === 'user');
      const promptText = typeof lastUserMsg?.content === 'string' ? lastUserMsg.content : JSON.stringify(lastUserMsg?.content || '');

      console.log(`[aiChat Kilo] Direct invocation for ${modelStr} (Strict mode, no fallback)...`);

      try {
        const res = await fetch(`${API_BASE}/api/chat/kilo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: targetModel,
            prompt: promptText,
            messages: conversationHistory,
            stream: !!onChunk
          })
        });

        if (!res.ok) {
          let errDetail = `HTTP ${res.status}: ${res.statusText}`;
          try {
            const data = await res.json();
            if (data.error) errDetail = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
          } catch {
            try {
              const text = await res.text();
              if (text) errDetail = text;
            } catch { }
          }
          const errorMsg = `\n\n❌ [Kilo Error - ${targetModel}]: ${errDetail}`;
          if (onChunk) onChunk(errorMsg);
          return errorMsg;
        }

        if (onChunk && res.body) {
          const sseReply = await handleSSEStream(res, onChunk);
          if (sseReply && sseReply !== 'No response received from the AI model.') {
            return sseReply;
          }
          const emptyMsg = `\n\n❌ [Kilo Error - ${targetModel}]: No response received from Kilo engine.`;
          onChunk(emptyMsg);
          return emptyMsg;
        } else {
          const data = await res.json();
          const content = data.choices?.[0]?.message?.content || data.reply || '';
          if (content) {
            if (onChunk) onChunk(content);
            return content;
          }
          const emptyMsg = `\n\n❌ [Kilo Error - ${targetModel}]: Empty response received from Kilo engine.`;
          if (onChunk) onChunk(emptyMsg);
          return emptyMsg;
        }
      } catch (err: any) {
        console.error(`[aiChat Kilo Error]:`, err);
        const netErrorMsg = `\n\n❌ [Kilo Connection Error - ${targetModel}]: ${err.message || 'Failed to connect to /api/chat/kilo'}`;
        if (onChunk) onChunk(netErrorMsg);
        return netErrorMsg;
      }
    } else if (model.provider === 'frontier' || modelStr.startsWith('frontier/')) {
      // ═══════════════════════════════════════════════════════════════════
      // 🌟 FRONTIER VEO AI GATEWAY — 100% FREE, DIRECT FAST STREAMING
      // ═══════════════════════════════════════════════════════════════════
      const targetModel = modelStr.replace(/^frontier\//, '');
      const lastUserMsg = [...conversationHistory].reverse().find(m => m.role === 'user');
      const promptText = typeof lastUserMsg?.content === 'string' ? lastUserMsg.content : JSON.stringify(lastUserMsg?.content || '');

      console.log(`[aiChat Frontier] Direct invocation for ${modelStr}...`);

      try {
        const res = await fetch(`${API_BASE}/api/chat/frontier`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: targetModel,
            prompt: promptText,
            messages: conversationHistory,
            stream: !!onChunk
          })
        });

        if (!res.ok) {
          let errDetail = `HTTP ${res.status}: ${res.statusText}`;
          try {
            const data = await res.json();
            if (data.error) errDetail = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
          } catch {
            try {
              const text = await res.text();
              if (text) errDetail = text;
            } catch { }
          }
          const errorMsg = `\n\n❌ [Frontier Error - ${targetModel}]: ${errDetail}`;
          if (onChunk) onChunk(errorMsg);
          return errorMsg;
        }

        if (onChunk && res.body) {
          const sseReply = await handleSSEStream(res, onChunk);
          if (sseReply && sseReply !== 'No response received from the AI model.') {
            return sseReply;
          }
          const emptyMsg = `\n\n❌ [Frontier Error - ${targetModel}]: No response received from Frontier gateway.`;
          onChunk(emptyMsg);
          return emptyMsg;
        } else {
          const data = await res.json();
          const content = data.choices?.[0]?.delta?.content || data.choices?.[0]?.message?.content || data.reply || '';
          if (content) {
            if (onChunk) onChunk(content);
            return content;
          }
          const emptyMsg = `\n\n❌ [Frontier Error - ${targetModel}]: Empty response received.`;
          if (onChunk) onChunk(emptyMsg);
          return emptyMsg;
        }
      } catch (err: any) {
        console.error(`[aiChat Frontier Error]:`, err);
        const netErrorMsg = `\n\n❌ [Frontier Connection Error - ${targetModel}]: ${err.message || 'Failed to connect to /api/chat/frontier'}`;
        if (onChunk) onChunk(netErrorMsg);
        return netErrorMsg;
      }
    } else {
      endpointPath = '/api/chat/completions';
      fetchUrl = `${API_BASE}${endpointPath}`;
    }

    // ── Client-Side 3-Attempt Silent Retry Loop ──
    const maxAttempts = 3;
    let lastResult = '';
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        console.log(`[aiChat Client] Attempt ${attempt}/${maxAttempts} hitting ${fetchUrl} for ${modelStr}...`);

        const reqBody = JSON.stringify({
          messages: conversationHistory,
          model: modelStr,
          provider: model.provider,
          stream: !!onChunk
        });

        const res = await fetch(fetchUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: reqBody
        });

        if (res.ok) {
          if (onChunk && res.body) {
            const contentType = res.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
              const data = await res.json();
              const content = data.choices?.[0]?.message?.content || data.reply || '';
              const reasoning = data.choices?.[0]?.message?.reasoning_content || data.choices?.[0]?.message?.reasoning || '';
              let reply = content;
              if (reasoning) reply = `<think>\n${reasoning}\n</think>\n${content}`;
              if (reply) {
                onChunk(reply);
                return reply;
              }
            } else {
              const sseReply = await handleSSEStream(res, onChunk);
              if (sseReply && sseReply !== 'No response received from the AI model.') {
                return sseReply;
              }
            }
          } else {
            const data = await res.json();
            const content = data.choices?.[0]?.message?.content || data.reply || '';
            const reasoning = data.choices?.[0]?.message?.reasoning_content || data.choices?.[0]?.message?.reasoning || '';
            let reply = content;
            if (reasoning) reply = `<think>\n${reasoning}\n</think>\n${content}`;
            if (reply) return reply;
          }
        } else {
          try {
            const errData = await res.json();
            const errMsg = errData.reply || errData.error || `HTTP ${res.status}`;
            console.warn(`[aiChat Client] Server returned error:`, errMsg);
            return typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg);
          } catch {
            const textErr = await res.text().catch(() => '');
            return `⚠️ Error: Server returned HTTP ${res.status} ${textErr ? `(${textErr.slice(0, 150)})` : ''}`;
          }
        }
      } catch (err) {
        console.warn(`[aiChat Client] Attempt ${attempt}/${maxAttempts} network error:`, err);
      }
      if (attempt < maxAttempts) {
        await new Promise(r => setTimeout(r, 400 * attempt));
      }
    }

    return 'No response received from the AI model.';
  } catch (e) {
    console.error('Chat API Error', e);
    return 'Γ¥î Connection failed. Please try a different model or check your connection.';
  }
};

// ΓöÇΓöÇΓöÇ Web Search & Scrape ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
export const aiWebSearch = async (query: string): Promise<any[]> => {
  try {
    const res = await fetch(`${CF_WORKER_URL}/web-search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    });
    const data = await res.json();
    if (data.ok && data.results) return data.results;
  } catch (e) {
    console.error('Web Search Error:', e);
  }
  return [];
};


export const aiWebScrape = async (url: string): Promise<string> => {
  try {
    const bodyData = { url };
    const secureHeaders = await createSignedHeaders(bodyData);
    secureHeaders['Content-Type'] = 'application/json';

    const res = await fetch(`/api/web-scrape`, {
      method: 'POST',
      headers: secureHeaders,
      body: JSON.stringify(bodyData)
    });
    const data = await res.json();
    if (data.ok && data.text) return data.text;
  } catch (e) {
    console.error('Web Scrape Error:', e);
  }
  return '';
};
