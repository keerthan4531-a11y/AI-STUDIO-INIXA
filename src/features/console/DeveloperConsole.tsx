"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Terminal,
  Key,
  Plus,
  Trash2,
  Copy,
  Check,
  Code2,
  ShieldCheck,
  Globe,
  Cpu,
  AlertCircle,
  X,
} from 'lucide-react';
import { generateApiKey, getApiKeys, deleteApiKey, type InixaApiKey } from '../../services/apiService';
import { AI_MODELS } from '../../services/aiEngine';
import { vibrate } from '../../utils/helpers';

export function DeveloperConsole() {
  const [keys, setKeys] = useState<InixaApiKey[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newlyGeneratedKey, setNewlyGeneratedKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'keys' | 'docs'>('keys');
  const [isGenerating, setIsGenerating] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const refreshKeys = async () => {
    try {
      const freshKeys = await getApiKeys();
      setKeys(freshKeys);
    } catch {
      setErrorBanner('Unable to load API keys right now.');
    }
  };

  useEffect(() => {
    refreshKeys();
  }, []);

  const handleAddKey = async () => {
    if (!newKeyName.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorBanner(null);
    vibrate(30);
    try {
      const result = await generateApiKey(newKeyName.trim());
      setNewlyGeneratedKey(result.rawKey);
      await refreshKeys();
      setNewKeyName('');
      setShowAddModal(false);
    } catch (e: any) {
      setErrorBanner(e?.message || 'Failed to create API key.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteKey = async (keyHash: string) => {
    setErrorBanner(null);
    vibrate(50);
    try {
      await deleteApiKey(keyHash);
      setConfirmDeleteKey(null);
      await refreshKeys();
    } catch (e: any) {
      setErrorBanner(e?.message || 'Failed to delete API key.');
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedId(id);
        vibrate(20);
        setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
      })
      .catch(() => {});
  };

  const totalRequests = keys.reduce((sum, k) => sum + (k.totalRequests || 0), 0);
  const endpointUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/v1/chat/completions`
      : 'https://your-domain.com/api/v1/chat/completions';

  const jsSnippet = `const res = await fetch('${endpointUrl}', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_INIXA_KEY'
  },
  body: JSON.stringify({
    model: 'gpt-6-astra',
    messages: [{ role: 'user', content: 'Hello!' }]
  })
});

const data = await res.json();
console.log(data.choices[0].message.content);`;

  const pySnippet = `import requests

url = "${endpointUrl}"
headers = {
    "Authorization": "Bearer YOUR_INIXA_KEY",
    "Content-Type": "application/json"
}
data = {
    "model": "onesearch/claude-sonnet-4.5",
    "messages": [{"role": "user", "content": "Hello!"}]
}

response = requests.post(url, headers=headers, json=data)
print(response.json()["choices"][0]["message"]["content"])`;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Header */}
      <div className="shrink-0 px-4 sm:px-6 py-5 border-b border-white/[0.065] bg-[#09090C]/80 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
              <Terminal className="w-5 h-5 text-[#A5B0FF]" />
            </div>
            <div>
              <h1 className="text-[18px] font-semibold tracking-tight text-[#F4F4F6]">
                API Console
              </h1>
              <p className="text-[12.5px] text-[#6E6E82] tabular-nums">
                {keys.length} active {keys.length === 1 ? 'key' : 'keys'}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {totalRequests.toLocaleString()} total requests
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0E0E12] border border-white/[0.08] w-fit">
            {[
              { id: 'keys' as const, label: 'API Keys' },
              { id: 'docs' as const, label: 'Quickstart' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                  activeTab === t.id
                    ? 'bg-[#6D7CFF]/18 text-[#F4F4F6]'
                    : 'text-[#A1A1B5] hover:text-[#F4F4F6]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-20 hide-scrollbar">
        <div className="max-w-5xl mx-auto space-y-6">
          <AnimatePresence>
            {errorBanner && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/30 text-[#FECDD3] text-[13px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-[#FB7185] shrink-0" />
                  <span className="truncate">{errorBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  aria-label="Dismiss error"
                  className="p-1 text-[#FB7185] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {activeTab === 'keys' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#F4F4F6]">Access keys</h2>
                  <p className="text-[13px] text-[#6E6E82] mt-0.5">
                    Create and revoke bearer tokens for external applications.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="h-9 px-4 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C] text-[13px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.2} />
                  Create key
                </button>
              </div>

              {keys.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 rounded-2xl border border-dashed border-white/[0.1] bg-[#0E0E12]/50 text-center px-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center mb-3">
                    <Key className="w-5 h-5 text-[#A5B0FF]" />
                  </div>
                  <h3 className="text-[15px] font-semibold text-[#F4F4F6]">No API keys yet</h3>
                  <p className="text-[13px] text-[#6E6E82] max-w-xs mt-1 mb-5">
                    Generate your first key to authenticate requests against the completions endpoint.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    className="h-9 px-4 rounded-lg surface-glass hover:border-[#6D7CFF]/35 text-[13px] font-medium text-[#E2E2EC] transition-colors"
                  >
                    Generate first key
                  </button>
                </div>
              ) : (
                <div className="surface-glass rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
                  {keys.map((k, idx) => {
                    const id = k.key || k.keyPrefix || `${k.name}-${idx}`;
                    const isConfirming = confirmDeleteKey === id;
                    return (
                      <div
                        key={id}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-4 h-4 text-[#A5B0FF]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[14px] font-medium text-[#F4F4F6] truncate">
                              {k.name}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap text-[12px] text-[#6E6E82] mt-0.5 tabular-nums">
                              <code className="font-mono text-[#A1A1B5]">
                                {k.keyPrefix}••••••••
                              </code>
                              <span aria-hidden="true">·</span>
                              <span>Created {new Date(k.createdAt).toLocaleDateString()}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{(k.totalRequests || 0).toLocaleString()} req</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          {isConfirming ? (
                            <div className="flex items-center gap-2 bg-[#FB7185]/10 border border-[#FB7185]/30 px-3 py-1.5 rounded-lg text-[12px]">
                              <span className="text-[#FECDD3]">Revoke?</span>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="text-[#A1A1B5] hover:text-white"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => k.key && handleDeleteKey(k.key)}
                                className="text-[#FB7185] font-semibold hover:text-[#FDA4AF]"
                              >
                                Delete
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(id)}
                              aria-label={`Delete key ${k.name}`}
                              className="h-8 px-3 rounded-lg border border-white/[0.08] hover:border-[#FB7185]/40 hover:bg-[#FB7185]/10 text-[#A1A1B5] hover:text-[#FB7185] text-[12px] flex items-center gap-1.5 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Revoke
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'docs' && (
            <div className="space-y-8">
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#8491FF]" />
                  <h2 className="text-[15.5px] font-semibold text-[#F4F4F6]">Endpoint</h2>
                </div>
                <div className="surface-glass rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <code className="text-[13px] font-mono text-[#E2E2EC] break-all">
                    {endpointUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(endpointUrl, 'endpoint')}
                    className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#E2E2EC] text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedId === 'endpoint' ? (
                      <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === 'endpoint' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[#8491FF]" />
                  <h2 className="text-[15.5px] font-semibold text-[#F4F4F6]">Examples</h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {[
                    { id: 'js', label: 'JavaScript / TypeScript', code: jsSnippet },
                    { id: 'py', label: 'Python', code: pySnippet },
                  ].map((ex) => (
                    <div key={ex.id} className="rounded-xl overflow-hidden border border-white/[0.08] bg-[#0D0D12]">
                      <div className="px-4 py-2.5 bg-[#121218] border-b border-white/[0.07] flex items-center justify-between">
                        <span className="text-[12px] font-medium text-[#A1A1B5]">{ex.label}</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(ex.code, ex.id)}
                          className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-white/[0.07] text-[12px] text-[#A1A1B5] hover:text-[#F4F4F6] transition-colors"
                        >
                          {copiedId === ex.id ? (
                            <Check className="w-3.5 h-3.5 text-[#34D399]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === ex.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <pre className="p-4 text-[12px] leading-relaxed font-mono text-[#E2E2EC] overflow-x-auto">
                        {ex.code}
                      </pre>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#8491FF]" />
                  <h2 className="text-[15.5px] font-semibold text-[#F4F4F6]">
                    Available model IDs
                  </h2>
                </div>
                <div className="surface-glass rounded-2xl divide-y divide-white/[0.05] overflow-hidden">
                  {AI_MODELS.filter((m) => m.id !== 'auto').map((m) => (
                    <div
                      key={m.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 text-[13px]"
                    >
                      <span className="text-[#F4F4F6] font-medium truncate">{m.label}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(m.modelStr, m.id)}
                        className="font-mono text-[12px] text-[#A1A1B5] hover:text-[#A5B0FF] transition-colors flex items-center gap-1.5 shrink-0"
                        title="Copy model ID"
                      >
                        <span className="truncate max-w-[200px] sm:max-w-none">{m.modelStr}</span>
                        {copiedId === m.id ? (
                          <Check className="w-3.5 h-3.5 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-60" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Add Key Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="absolute inset-0 bg-black/75 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.16 }}
              className="w-full max-w-md surface-refractive rounded-2xl p-6 relative z-10 space-y-5"
            >
              <div>
                <h3 className="text-[18px] font-semibold text-[#F4F4F6]">Create API key</h3>
                <p className="text-[13px] text-[#A1A1B5] mt-1">
                  Give this key a descriptive name so you can identify it later.
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-[#C8C8DA] block">Key name</label>
                <input
                  autoFocus
                  type="text"
                  placeholder="e.g. Production Web App"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddKey()}
                  className="w-full h-11 bg-[#0E0E12] border border-white/[0.1] rounded-xl px-3.5 text-[14px] text-[#F4F4F6] placeholder:text-[#6E6E82] focus:outline-none focus:border-[#6D7CFF]/50"
                />
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 h-10 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#E2E2EC] text-[13px] font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddKey}
                  disabled={!newKeyName.trim() || isGenerating}
                  className="flex-1 h-10 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-[#09090C] text-[13px] font-semibold transition-colors"
                >
                  {isGenerating ? 'Creating...' : 'Create key'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Newly Generated Key Modal */}
      <AnimatePresence>
        {newlyGeneratedKey && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 10 }}
              className="surface-refractive p-6 rounded-2xl w-full max-w-lg space-y-4"
            >
              <div>
                <h2 className="text-[18px] font-semibold text-[#F4F4F6]">Save your API key</h2>
                <p className="text-[13px] text-[#A1A1B5] mt-1">
                  Copy this key now. For security reasons it will not be shown again.
                </p>
              </div>
              <div className="bg-[#09090C] px-3.5 py-3 rounded-xl border border-white/[0.08] flex items-center justify-between gap-3">
                <code className="text-[#34D399] font-mono text-[13px] truncate">
                  {newlyGeneratedKey}
                </code>
                <button
                  type="button"
                  onClick={() => copyToClipboard(newlyGeneratedKey, 'new')}
                  className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#F4F4F6] shrink-0"
                  aria-label="Copy API key"
                >
                  {copiedId === 'new' ? (
                    <Check className="w-4 h-4 text-[#34D399]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setNewlyGeneratedKey(null)}
                  className="h-10 px-5 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C] text-[13px] font-semibold transition-colors"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
