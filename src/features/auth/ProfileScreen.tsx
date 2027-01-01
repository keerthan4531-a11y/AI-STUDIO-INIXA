"use client";
import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  User,
  Film,
  Image as ImageIcon,
  XCircle,
  Loader2,
  History,
  Activity,
  Trash2,
  Settings,
  Check,
} from 'lucide-react';
import { cn } from '../../components/common/GlassCard';
import { vibrate } from '../../utils/helpers';
import type { UserData } from './AuthScreen';
import localforage from 'localforage';

function CustomInstructionsEditor() {
  const [instructions, setInstructions] = useState(() => {
    try {
      return localStorage.getItem('inixa_custom_instructions') || '';
    } catch {
      return '';
    }
  });
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    try {
      localStorage.setItem('inixa_custom_instructions', instructions);
    } catch {}
    setSaved(true);
    vibrate(20);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <section className="surface-glass rounded-2xl p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Settings className="w-4 h-4 text-[#8491FF]" />
        <h3 className="text-[15px] font-semibold text-[#F4F4F6]">Custom instructions</h3>
      </div>
      <p className="text-[13px] text-[#A1A1B5] leading-relaxed">
        Share context or response preferences applied across conversations.
      </p>
      <textarea
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
        placeholder="Example: Prefer concise explanations and TypeScript code examples."
        className="w-full h-28 bg-[#0E0E12] border border-white/[0.08] rounded-xl p-3.5 text-[13.5px] text-[#F4F4F6] placeholder:text-[#6E6E82] resize-none focus:outline-none focus:border-[#6D7CFF]/45 transition-colors"
      />
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          className={cn(
            'h-9 px-4 rounded-lg text-[13px] font-semibold transition-colors flex items-center gap-1.5',
            saved
              ? 'bg-[#34D399]/18 border border-[#34D399]/35 text-[#34D399]'
              : 'bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C]'
          )}
        >
          {saved && <Check className="w-3.5 h-3.5" />}
          {saved ? 'Saved' : 'Save instructions'}
        </button>
      </div>
    </section>
  );
}

function HistoryGallery() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = (await localforage.getItem<any[]>('inixa_gallery')) || [];
        if (!active) return;
        const created: string[] = [];
        const rendered = data.map((item) => {
          if (typeof item.blob === 'string') {
            return { ...item, renderUrl: item.blob };
          }
          const url = URL.createObjectURL(item.blob);
          created.push(url);
          return { ...item, renderUrl: url };
        });
        urlsRef.current = created;
        setItems(rendered);
      } catch {
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      urlsRef.current = [];
    };
  }, []);

  const deleteItem = async (id: number) => {
    vibrate(30);
    const target = items.find((i) => i.id === id);
    if (target && typeof target.blob !== 'string' && target.renderUrl) {
      URL.revokeObjectURL(target.renderUrl);
    }
    const newItems = items.filter((item) => item.id !== id);
    setItems(newItems);
    const dbItems = newItems.map(({ renderUrl: _r, ...rest }) => rest);
    await localforage.setItem('inixa_gallery', dbItems);
  };

  if (loading) {
    return (
      <div className="flex justify-center p-10">
        <Loader2 className="w-5 h-5 text-[#8491FF] animate-spin" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-10 text-center gap-2 surface-glass rounded-2xl text-[#6E6E82]">
        <History className="w-7 h-7 opacity-50 mb-1" />
        <p className="text-[14px] font-medium text-[#E2E2EC]">No saved creations</p>
        <p className="text-[12.5px]">Images and videos you generate will appear here.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {items.map((item) => (
        <div key={item.id} className="surface-glass rounded-2xl overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {item.type === 'video' ? (
                <Film className="w-4 h-4 text-[#A5B0FF] shrink-0" />
              ) : (
                <ImageIcon className="w-4 h-4 text-[#A5B0FF] shrink-0" />
              )}
              <span className="text-[12.5px] font-medium text-[#E2E2EC] truncate">
                {item.prompt || 'Untitled'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => deleteItem(item.id)}
              aria-label="Delete item"
              className="p-1 text-[#6E6E82] hover:text-[#FB7185] transition-colors shrink-0"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>
          {item.type === 'video' ? (
            <video src={item.renderUrl} controls className="w-full max-h-[260px] bg-black object-cover" />
          ) : (
            <img
              src={item.renderUrl}
              alt={item.prompt || 'Saved creation'}
              className="w-full h-56 object-cover bg-[#0E0E12]"
            />
          )}
        </div>
      ))}
    </div>
  );
}

export function ProfileScreen({ user, onLogout }: { user: UserData; onLogout: () => void }) {
  const [lowPower, setLowPower] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('inixa_low_power');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [confirmClear, setConfirmClear] = useState(false);

  const toggleLowPower = () => {
    const next = !lowPower;
    setLowPower(next);
    try {
      localStorage.setItem('inixa_low_power', String(next));
    } catch {}
    vibrate(15);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 overflow-y-auto hide-scrollbar p-4 sm:p-6 pb-20"
    >
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Profile Header */}
        <div className="surface-glass rounded-2xl p-5 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#6D7CFF]/15 border border-[#6D7CFF]/30 flex items-center justify-center shrink-0">
            <User className="w-6 h-6 text-[#A5B0FF]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-[20px] font-semibold text-[#F4F4F6] tracking-tight truncate">
              {user.name}
            </h1>
            <p className="text-[13px] text-[#A1A1B5] truncate">{user.email}</p>
            <p className="text-[12px] text-[#6E6E82] mt-0.5 tabular-nums">
              Local workspace · Joined {user.joined}
            </p>
          </div>
        </div>

        {/* Custom Instructions */}
        <CustomInstructionsEditor />

        {/* Saved Creations */}
        <section className="space-y-3">
          <h3 className="text-[15px] font-semibold text-[#F4F4F6] px-1">Saved creations</h3>
          <HistoryGallery />
        </section>

        {/* Preferences & Data */}
        <section className="space-y-3 pt-2">
          <h3 className="text-[15px] font-semibold text-[#F4F4F6] px-1">Preferences & data</h3>

          <button
            type="button"
            onClick={toggleLowPower}
            className="w-full surface-glass rounded-2xl p-4 flex items-center justify-between gap-4 hover:border-white/[0.14] transition-colors"
          >
            <div className="flex items-center gap-3 text-left">
              <Activity className="w-4 h-4 text-[#A5B0FF]" />
              <div>
                <p className="text-[13.5px] font-medium text-[#F4F4F6]">Reduced motion mode</p>
                <p className="text-[12px] text-[#6E6E82]">Limit heavy background animations</p>
              </div>
            </div>
            <span
              className={cn(
                'w-10 h-5 rounded-full relative transition-colors shrink-0',
                lowPower ? 'bg-[#6D7CFF]' : 'bg-white/[0.14]'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform',
                  lowPower ? 'translate-x-5' : 'translate-x-0.5'
                )}
              />
            </span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="w-full surface-glass rounded-2xl p-4 flex items-center gap-3 text-left hover:border-[#FB7185]/35 transition-colors group"
            >
              <Trash2 className="w-4 h-4 text-[#A1A1B5] group-hover:text-[#FB7185]" />
              <div>
                <p className="text-[13.5px] font-medium text-[#F4F4F6] group-hover:text-[#FECDD3]">
                  Clear local data
                </p>
                <p className="text-[12px] text-[#6E6E82]">
                  Remove saved chats, preferences, and local session
                </p>
              </div>
            </button>
          ) : (
            <div className="rounded-2xl p-4 bg-[#FB7185]/10 border border-[#FB7185]/30 flex items-center justify-between gap-3">
              <span className="text-[13px] text-[#FECDD3]">
                Delete all local chat history and settings?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-8 px-3 rounded-lg text-[12.5px] text-[#C8C8DA] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.clear();
                    window.location.reload();
                  }}
                  className="h-8 px-3 rounded-lg bg-[#FB7185] text-[#09090C] text-[12.5px] font-semibold hover:bg-[#FDA4AF]"
                >
                  Clear all
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="w-full h-11 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-[13.5px] font-medium text-[#E2E2EC] transition-colors mt-2"
          >
            Sign out
          </button>
        </section>
      </div>
    </motion.div>
  );
}
