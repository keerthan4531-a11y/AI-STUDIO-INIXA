"use client";
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, User } from 'lucide-react';
import { InixaLogo } from '../../components/common/Logos';

export type UserData = { name: string; email: string; joined: string };

export function AuthScreen({ onLogin }: { onLogin: (d: UserData) => void }) {
  const [isLogin, setIsLogin] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    await new Promise((r) => setTimeout(r, 300));

    if (isLogin) {
      onLogin({
        name: email.split('@')[0] || 'User',
        email,
        joined: new Date().toLocaleDateString(),
      });
    } else {
      if (!name.trim() || !email.trim()) {
        setIsLoading(false);
        return;
      }
      onLogin({
        name: name.trim(),
        email: email.trim(),
        joined: new Date().toLocaleDateString(),
      });
    }
  };

  return (
    <div className="relative min-h-[100dvh] flex items-center justify-center bg-[#09090C] px-4 py-12 overflow-hidden">
      <div className="fixed inset-0 architectural-grid opacity-[0.35] pointer-events-none" />
      <div className="aurora-spotlight pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[400px]"
      >
        <div className="surface-refractive iris-ring rounded-2xl p-7 sm:p-8 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.85)]">
          {/* Brand */}
          <div className="flex items-center justify-center gap-2.5 mb-7">
            <InixaLogo size={24} className="text-[#F4F4F6]" />
            <span className="text-[17px] font-semibold tracking-tight text-[#F4F4F6]">
              Inixa
            </span>
          </div>

          <div className="text-center mb-7">
            <h1 className="text-[22px] font-semibold tracking-tight text-[#F4F4F6]">
              {isLogin ? 'Welcome back' : 'Create your workspace'}
            </h1>
            <p className="text-[13.5px] text-[#A1A1B5] mt-1.5">
              {isLogin
                ? 'Sign in to continue your conversations'
                : 'Start chatting across 22 live models in seconds'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <AnimatePresence initial={false}>
              {!isLogin && (
                <motion.div
                  key="name-field"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <label className="block text-[12px] font-medium text-[#A1A1B5] mb-1.5">
                    Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full h-11 bg-[#09090C]/80 border border-white/[0.09] rounded-lg px-3.5 text-[14px] text-[#F4F4F6] placeholder:text-[#6E6E82] focus:outline-none focus:border-[#6D7CFF]/60 transition-colors"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label className="block text-[12px] font-medium text-[#A1A1B5] mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 bg-[#09090C]/80 border border-white/[0.09] rounded-lg px-3.5 text-[14px] text-[#F4F4F6] placeholder:text-[#6E6E82] focus:outline-none focus:border-[#6D7CFF]/60 transition-colors"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#A1A1B5] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 bg-[#09090C]/80 border border-white/[0.09] rounded-lg px-3.5 pr-11 text-[14px] text-[#F4F4F6] placeholder:text-[#6E6E82] focus:outline-none focus:border-[#6D7CFF]/60 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6E6E82] hover:text-[#F4F4F6] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 mt-2 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-white font-medium text-[14px] flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shadow-[0_0_24px_-6px_rgba(109,124,255,0.65)]"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>{isLogin ? 'Sign in' : 'Continue'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px bg-white/[0.07]" />
            <span className="text-[11.5px] text-[#6E6E82]">or</span>
            <div className="flex-1 h-px bg-white/[0.07]" />
          </div>

          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setTimeout(() => {
                onLogin({
                  name: 'Guest',
                  email: 'guest@inixa.ai',
                  joined: new Date().toLocaleDateString(),
                });
              }, 200);
            }}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-lg bg-[#15151B] border border-white/[0.09] hover:border-white/[0.18] text-[13.5px] font-medium text-[#F4F4F6] transition-colors"
          >
            <User className="w-4 h-4 text-[#A1A1B5]" />
            <span>Continue as Guest</span>
          </button>

          <p className="text-center mt-5 text-[12.5px] text-[#6E6E82]">
            {isLogin ? 'New to Inixa?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setIsLogin((prev) => !prev);
                setName('');
                setEmail('');
                setPassword('');
              }}
              className="text-[#8491FF] hover:text-[#A5B0FF] font-medium transition-colors"
            >
              {isLogin ? 'Create one' : 'Sign in'}
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
