"use client";
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Film,
  Smartphone,
  Monitor,
  Square,
  Image as ImageIcon,
  Wand2,
  Download,
  AlertCircle,
  RefreshCw,
  Upload,
  X,
  Loader2,
  Trash2,
} from 'lucide-react';
import { cn } from '../../components/common/GlassCard';
import { vibrate, saveMediaToGallery } from '../../utils/helpers';
import { generateVideo, AspectRatio, VideoModelType } from '../../services/veoApi';
import { aiChat, aiGenerateImageWithProgress, type ImageModelType, IMAGE_MODELS } from '../../services/aiEngine';

const OPTIMIZER_SYSTEM_PROMPT =
  "You are an expert cinematographer and prompt engineer. Take the user's prompt and expand it into a visually vivid, cinematic video prompt. Specify camera motion, depth of field, natural lighting, and texture. Keep it under 60 words. ONLY return the final prompt, nothing else.";

const STYLE_PRESETS = [
  { label: 'Cinematic', prompt: 'cinematic lighting, 35mm film, anamorphic bokeh, photorealistic' },
  { label: 'Moody Rain', prompt: 'atmospheric reflections, volumetric fog, soft rain, shallow depth of field' },
  { label: 'Anime', prompt: 'hand-painted anime background, expressive motion, radiant golden light' },
  { label: 'Drone Shot', prompt: 'smooth aerial drone flyover, sweeping panoramic view, golden hour' },
  { label: 'Slow Motion', prompt: 'ultra slow motion 120fps, crisp detail, fluid physical motion' },
];

const VIDEO_MODELS: { id: VideoModelType; label: string; desc: string; speed: string }[] = [
  {
    id: 'aritek-sora',
    label: 'Sora v1.9.3',
    desc: 'High-speed realistic video with smooth motion physics',
    speed: '~2.5s',
  },
  {
    id: 'aritek-cartoon-pet',
    label: 'Cartoon & 3D',
    desc: 'Stylized 3D animation, pets, and illustrated worlds',
    speed: '~3.5s',
  },
  {
    id: 'aritek-character-mix',
    label: 'Character Fusion',
    desc: 'Queued character blending and dynamic transitions',
    speed: '~100s',
  },
];

function MediaPlaceholder({
  icon: Icon,
  status,
  progress,
}: {
  icon: React.ElementType;
  status?: string;
  progress?: number;
}) {
  const pct = Math.max(progress || 5, 5);
  return (
    <div className="w-full h-full min-h-[340px] flex flex-col items-center justify-center p-8 gap-5 text-center">
      <div className="w-14 h-14 rounded-2xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/30 flex items-center justify-center shadow-[0_12px_36px_-12px_rgba(109,124,255,0.45)]">
        <Icon className="w-6 h-6 text-[#A5B0FF]" />
      </div>
      <div className="flex flex-col items-center gap-2.5 max-w-xs w-full">
        <span className="text-[13.5px] font-medium text-[#F4F4F6]">
          {status || 'Synthesizing frames...'}
        </span>
        <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
          <motion.div
            className="h-full bg-[#6D7CFF] rounded-full"
            animate={{ width: `${pct}%` }}
            transition={{ ease: 'easeOut', duration: 0.25 }}
          />
        </div>
        <span className="text-[12px] text-[#6E6E82] font-mono tabular-nums">
          {Math.round(pct)}% complete
        </span>
      </div>
    </div>
  );
}

export function VideoGenerator() {
  const [prompt, setPrompt] = useState(() => {
    try {
      return localStorage.getItem('inixa_video_last_prompt') || '';
    } catch {
      return '';
    }
  });
  const [aspect, setAspect] = useState<AspectRatio>(() => {
    try {
      return (localStorage.getItem('inixa_video_aspect') as AspectRatio) || 'VIDEO_ASPECT_RATIO_PORTRAIT';
    } catch {
      return 'VIDEO_ASPECT_RATIO_PORTRAIT';
    }
  });
  const [model, setModel] = useState<VideoModelType>('aritek-sora');
  const [duration, setDuration] = useState<number>(2);
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem('inixa_video_last_url');
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [referenceImg, setReferenceImg] = useState<string | null>(null);
  const [engineUsed, setEngineUsed] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    vibrate(20);
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setReferenceImg(reader.result);
      }
      vibrate(20);
    };
    reader.onerror = () => {
      setErrorMsg('Unable to read reference image file.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyPreset = (presetPrompt: string) => {
    vibrate(12);
    setPrompt((prev) => (prev.trim() ? `${prev.trim()}, ${presetPrompt}` : presetPrompt));
  };

  const handleOptimize = async () => {
    if (!prompt.trim() || loading || optimizing) return;
    vibrate(15);
    setOptimizing(true);
    setErrorMsg(null);
    try {
      const result = await aiChat([
        { role: 'system', content: OPTIMIZER_SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ]);
      if (result) setPrompt(result.trim());
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to optimize prompt right now.');
    } finally {
      setOptimizing(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setStatus('');
    setProgress(0);
  };

  const handleGenerate = async () => {
    vibrate();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setVideoUrl(null);
    setErrorMsg(null);
    setEngineUsed(null);
    setStatus('Connecting to video engine...');
    setProgress(5);
    try {
      localStorage.setItem('inixa_video_last_prompt', prompt);
    } catch {}

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await generateVideo(
        prompt,
        aspect,
        1,
        (msg) => setStatus(msg),
        (pct) => setProgress(pct),
        controller.signal,
        { model, referenceImg, duration }
      );
      if (controller.signal.aborted) return;
      setVideoUrl(result.url);
      setEngineUsed(result.engineUsed || model);
      try {
        localStorage.setItem('inixa_video_last_url', result.url);
      } catch {}
      setStatus('Complete');
      saveMediaToGallery({ id: Date.now(), type: 'video', prompt, blob: result.url });
    } catch (err: any) {
      if (controller.signal.aborted) return;
      setErrorMsg(err?.message || 'Video generation failed. Please try again.');
      setStatus('Failed');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  };

  const getVideoAspectClass = () => {
    if (aspect === 'VIDEO_ASPECT_RATIO_LANDSCAPE') return 'aspect-video w-full';
    if (aspect === 'VIDEO_ASPECT_RATIO_SQUARE') return 'aspect-square max-h-[540px] mx-auto';
    return 'aspect-[9/16] max-h-[560px] mx-auto';
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex-1 overflow-y-auto hide-scrollbar p-4 sm:p-6 pb-20"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
              <Film className="w-4 h-4 text-[#A5B0FF]" />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold text-[#F4F4F6] tracking-tight">
                Video Studio
              </h1>
              <p className="text-[12px] text-[#6E6E82]">
                Text-to-video and image-to-video synthesis
                {engineUsed && (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>Last engine: {engineUsed}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              handleCancel();
              setPrompt('');
              setVideoUrl(null);
              setReferenceImg(null);
              setErrorMsg(null);
              vibrate(25);
            }}
            className="h-9 px-3 rounded-lg surface-glass hover:border-white/[0.18] text-[12.5px] text-[#A1A1B5] hover:text-[#F4F4F6] flex items-center gap-1.5 transition-colors"
            title="Reset workspace"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>

        {/* 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[410px_1fr] gap-5 items-stretch">
          {/* Controls Column */}
          <div className="surface-glass rounded-2xl p-5 space-y-5 flex flex-col">
            {/* Prompt */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[12.5px] font-medium text-[#E2E2EC]">Prompt</label>
                <button
                  type="button"
                  onClick={handleOptimize}
                  disabled={loading || optimizing || !prompt.trim()}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#6D7CFF]/12 hover:bg-[#6D7CFF]/20 border border-[#6D7CFF]/25 text-[12px] font-medium text-[#A5B0FF] disabled:opacity-40 transition-colors"
                >
                  {optimizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                  {optimizing ? 'Refining...' : 'Enhance'}
                </button>
              </div>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={loading}
                placeholder="Describe your scene, camera movement, and lighting..."
                className="w-full bg-[#0E0E12] border border-white/[0.08] rounded-xl p-3.5 text-[13.5px] text-[#F4F4F6] placeholder:text-[#6E6E82] h-28 focus:outline-none focus:border-[#6D7CFF]/45 transition-colors resize-none disabled:opacity-60"
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {STYLE_PRESETS.map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    disabled={loading}
                    onClick={() => handleApplyPreset(st.prompt)}
                    className="px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-[11.5px] text-[#C8C8DA] hover:text-[#F4F4F6] transition-colors disabled:opacity-40"
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Engine selection */}
            <div className="space-y-2">
              <span className="text-[12.5px] font-medium text-[#E2E2EC] block">Engine</span>
              <div className="space-y-2">
                {VIDEO_MODELS.map((m) => {
                  const active = model === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setModel(m.id);
                        vibrate(15);
                      }}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors disabled:opacity-60',
                        active
                          ? 'bg-[#6D7CFF]/12 border-[#6D7CFF]/35 text-[#F4F4F6]'
                          : 'bg-[#0E0E12] border-white/[0.07] text-[#C8C8DA] hover:border-white/[0.14]'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium">{m.label}</div>
                        <div className="text-[11.5px] text-[#6E6E82] truncate">{m.desc}</div>
                      </div>
                      <span className="text-[11.5px] font-mono tabular-nums text-[#A1A1B5] shrink-0">
                        {m.speed}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect & Duration */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <span className="text-[12.5px] font-medium text-[#E2E2EC] block">Aspect</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'VIDEO_ASPECT_RATIO_PORTRAIT', icon: Smartphone, label: '9:16' },
                    { id: 'VIDEO_ASPECT_RATIO_LANDSCAPE', icon: Monitor, label: '16:9' },
                    { id: 'VIDEO_ASPECT_RATIO_SQUARE', icon: Square, label: '1:1' },
                  ].map((item) => {
                    const active = aspect === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setAspect(item.id as AspectRatio);
                          try {
                            localStorage.setItem('inixa_video_aspect', item.id);
                          } catch {}
                          vibrate(12);
                        }}
                        className={cn(
                          'flex flex-col items-center justify-center gap-1 py-2.5 rounded-lg border text-[11px] font-mono transition-colors disabled:opacity-60',
                          active
                            ? 'bg-[#6D7CFF]/15 border-[#6D7CFF]/40 text-[#F4F4F6]'
                            : 'bg-[#0E0E12] border-white/[0.07] text-[#A1A1B5] hover:border-white/[0.15]'
                        )}
                      >
                        <item.icon className="w-3.5 h-3.5" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[12.5px] font-medium text-[#E2E2EC] block">Duration</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[2, 3, 4].map((sec) => {
                    const active = duration === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setDuration(sec);
                          vibrate(12);
                        }}
                        className={cn(
                          'py-2.5 rounded-lg border text-[12px] font-mono tabular-nums transition-colors disabled:opacity-60',
                          active
                            ? 'bg-[#6D7CFF]/15 border-[#6D7CFF]/40 text-[#F4F4F6]'
                            : 'bg-[#0E0E12] border-white/[0.07] text-[#A1A1B5] hover:border-white/[0.15]'
                        )}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Reference Image */}
            <div className="space-y-2">
              <span className="text-[12.5px] font-medium text-[#E2E2EC] block">
                Reference image <span className="text-[#6E6E82] font-normal">(optional)</span>
              </span>
              <input ref={fileInputRef} type="file" onChange={handleFileUpload} accept="image/*" className="hidden" />
              {referenceImg ? (
                <div className="flex items-center gap-3 p-2 rounded-xl bg-[#0E0E12] border border-white/[0.08]">
                  <img src={referenceImg} alt="Reference frame" className="w-14 h-14 object-cover rounded-lg border border-white/[0.1]" />
                  <span className="flex-1 text-[12.5px] text-[#E2E2EC] truncate">Image attached</span>
                  <button
                    type="button"
                    onClick={() => setReferenceImg(null)}
                    aria-label="Remove reference image"
                    className="p-2 text-[#A1A1B5] hover:text-[#FB7185] rounded-lg"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-11 rounded-xl border border-dashed border-white/[0.14] hover:border-[#6D7CFF]/40 bg-[#0E0E12] text-[12.5px] text-[#A1A1B5] hover:text-[#F4F4F6] flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" />
                  Upload image for image-to-video
                </button>
              )}
            </div>

            {/* Generate / Cancel actions */}
            <div className="pt-1 mt-auto flex gap-2">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading || !prompt.trim()}
                className="flex-1 h-11 rounded-xl bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-[#09090C] font-semibold text-[13.5px] flex items-center justify-center gap-2 transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Film className="w-4 h-4" />
                    Generate video
                  </>
                )}
              </button>
              {loading && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="h-11 px-4 rounded-xl bg-[#FB7185]/15 hover:bg-[#FB7185]/25 border border-[#FB7185]/35 text-[#FECDD3] text-[13px] font-medium transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* Live Canvas Column */}
          <div className="surface-glass rounded-2xl p-4 sm:p-5 flex flex-col justify-center min-h-[420px] relative overflow-hidden">
            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <MediaPlaceholder icon={Film} status={status} progress={progress} />
                </motion.div>
              ) : errorMsg ? (
                <motion.div
                  key="error"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center text-center gap-3 p-8"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#FB7185]/15 border border-[#FB7185]/30 flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-[#FB7185]" />
                  </div>
                  <h3 className="text-[14.5px] font-semibold text-[#F4F4F6]">Generation failed</h3>
                  <p className="text-[13px] text-[#A1A1B5] max-w-sm leading-relaxed">{errorMsg}</p>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="mt-1 h-9 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F6] text-[12.5px] font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Try again
                  </button>
                </motion.div>
              ) : videoUrl ? (
                <motion.div key="video" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3 w-full">
                  <div className="relative rounded-xl overflow-hidden bg-black border border-white/[0.08]">
                    <video
                      src={videoUrl}
                      controls
                      loop
                      autoPlay
                      playsInline
                      className={cn('object-cover', getVideoAspectClass())}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 px-1">
                    <p className="text-[12.5px] text-[#A1A1B5] truncate">{prompt || 'Generated video'}</p>
                    <a
                      href={videoUrl}
                      download="inixa-video.mp4"
                      className="h-9 px-3.5 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C] text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" /> Download MP4
                    </a>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center text-center gap-3 p-8 text-[#6E6E82]"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center">
                    <Film className="w-5 h-5 text-[#A1A1B5]" />
                  </div>
                  <p className="text-[14px] font-medium text-[#E2E2EC]">Preview canvas</p>
                  <p className="text-[13px] max-w-xs leading-relaxed">
                    Configure your prompt and engine on the left, then generate to preview your video here.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function ImageGenerator() {
  const [prompt, setPrompt] = useState(() => {
    try {
      return localStorage.getItem('inixa_image_last_prompt') || '';
    } catch {
      return '';
    }
  });
  const [loading, setLoading] = useState(false);
  const [imgReady, setImgReady] = useState(true);
  const [progress, setProgress] = useState(0);
  const [imageUrl, setImageUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem('inixa_image_last_url');
    } catch {
      return null;
    }
  });
  const [selectedModel, setSelectedModel] = useState<ImageModelType>('flux');
  const [imageError, setImageError] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (imageUrl && imgRef.current?.complete && imgRef.current?.naturalWidth > 0) {
      setImgReady(true);
      setLoading(false);
    }
  }, [imageUrl]);

  const handleGenerate = async () => {
    vibrate();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setImgReady(false);
    setProgress(5);
    setImageError(null);
    try {
      localStorage.setItem('inixa_image_last_prompt', prompt);
    } catch {}

    try {
      const url = await aiGenerateImageWithProgress(prompt, (p) => setProgress(p), {
        width: 1024,
        height: 1024,
        model: selectedModel,
      });
      setImageUrl(url);
      try {
        localStorage.setItem('inixa_image_last_url', url);
      } catch {}
      saveMediaToGallery({ id: Date.now(), type: 'image', prompt, blob: url });
      setProgress(100);
      setImgReady(true);
      setLoading(false);
    } catch (e: any) {
      setImageError(e?.message || 'Image generation failed. Please try again.');
      setLoading(false);
      setImgReady(true);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex-1 overflow-y-auto hide-scrollbar p-4 sm:p-6 pb-20"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#6D7CFF]/12 border border-[#6D7CFF]/25 flex items-center justify-center shrink-0">
            <ImageIcon className="w-4 h-4 text-[#A5B0FF]" />
          </div>
          <div>
            <h1 className="text-[15px] font-semibold text-[#F4F4F6] tracking-tight">
              Image Studio
            </h1>
            <p className="text-[12px] text-[#6E6E82]">
              Generate high-resolution visuals at 1024 × 1024
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[410px_1fr] gap-5 items-stretch">
          {/* Controls */}
          <div className="surface-glass rounded-2xl p-5 space-y-5 flex flex-col">
            <div className="space-y-2">
              <label className="text-[12.5px] font-medium text-[#E2E2EC] block">Prompt</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={loading}
                placeholder="Describe subject, composition, lighting, and texture..."
                className="w-full bg-[#0E0E12] border border-white/[0.08] rounded-xl p-3.5 text-[13.5px] text-[#F4F4F6] placeholder:text-[#6E6E82] h-32 focus:outline-none focus:border-[#6D7CFF]/45 transition-colors resize-none disabled:opacity-60"
              />
            </div>

            <div className="space-y-2">
              <span className="text-[12.5px] font-medium text-[#E2E2EC] block">Model</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                {IMAGE_MODELS.map((m) => {
                  const active = selectedModel === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setSelectedModel(m.id);
                        vibrate(15);
                      }}
                      className={cn(
                        'flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors disabled:opacity-60',
                        active
                          ? 'bg-[#6D7CFF]/12 border-[#6D7CFF]/35 text-[#F4F4F6]'
                          : 'bg-[#0E0E12] border-white/[0.07] text-[#C8C8DA] hover:border-white/[0.15]'
                      )}
                    >
                      <span className="text-[13px] font-medium">{m.label}</span>
                      {active && <span className="text-[11.5px] text-[#8491FF]">Active</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || !prompt.trim()}
              className="mt-auto w-full h-11 rounded-xl bg-[#6D7CFF] hover:bg-[#8491FF] disabled:opacity-40 text-[#09090C] font-semibold text-[13.5px] flex items-center justify-center gap-2 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4" />
                  Generate image
                </>
              )}
            </button>
          </div>

          {/* Live Canvas */}
          <div className="surface-glass rounded-2xl p-4 sm:p-5 flex flex-col justify-center min-h-[420px]">
            {loading ? (
              <MediaPlaceholder icon={ImageIcon} status="Rendering image..." progress={progress} />
            ) : imageError ? (
              <div className="flex flex-col items-center justify-center text-center gap-3 p-8">
                <div className="w-11 h-11 rounded-xl bg-[#FB7185]/15 border border-[#FB7185]/30 flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-[#FB7185]" />
                </div>
                <h3 className="text-[14.5px] font-semibold text-[#F4F4F6]">Generation failed</h3>
                <p className="text-[13px] text-[#A1A1B5] max-w-sm leading-relaxed">{imageError}</p>
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="mt-1 h-9 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F6] text-[12.5px] font-medium flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Try again
                </button>
              </div>
            ) : imageUrl ? (
              <div className="space-y-3 w-full">
                <div className="rounded-xl overflow-hidden bg-[#0E0E12] border border-white/[0.08] flex items-center justify-center">
                  <img
                    ref={imgRef}
                    src={imageUrl}
                    alt={prompt || 'Generated artwork'}
                    referrerPolicy="no-referrer"
                    onLoad={() => setImgReady(true)}
                    onError={() => {
                      setImageError('Failed to load generated image.');
                      setLoading(false);
                    }}
                    className={cn(
                      'w-full max-h-[560px] object-contain transition-opacity duration-200',
                      imgReady ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 px-1">
                  <p className="text-[12.5px] text-[#A1A1B5] truncate">{prompt || 'Generated image'}</p>
                  <a
                    href={imageUrl}
                    download="inixa-image.png"
                    className="h-9 px-3.5 rounded-lg bg-[#6D7CFF] hover:bg-[#8491FF] text-[#09090C] text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center gap-3 p-8 text-[#6E6E82]">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center">
                  <ImageIcon className="w-5 h-5 text-[#A1A1B5]" />
                </div>
                <p className="text-[14px] font-medium text-[#E2E2EC]">Preview canvas</p>
                <p className="text-[13px] max-w-xs leading-relaxed">
                  Enter a detailed visual prompt and choose a model to render your artwork here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
