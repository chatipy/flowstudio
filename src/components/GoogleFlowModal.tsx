import React, { useState, useEffect, useCallback } from 'react';
import { Flow } from 'flow-sdk';
import { ScriptScene, AspectRatioType, Character } from '../types';
import { PillButton, SectionLabel, SegmentedToggle } from './Primitives';

export const FLOW_TOOL_URL =
  'https://flow.google.com/shared/tool/f2234a12-ddca-42f8-a2a6-c2789aeb7539';

interface GoogleFlowModalProps {
  isOpen: boolean;
  onClose: () => void;
  scenes: ScriptScene[];
  initialIndex?: number;
  aspectRatio: AspectRatioType;
  stylePreset: string;
  characters?: Character[];
  onAttachMedia: (
    sceneId: string,
    media: { mediaId: string; base64: string; mimeType: string; name: string; type: 'image' | 'video' },
  ) => void;
}

type FlowRecipeMode = 'text_to_video' | 'frames_to_video' | 'ingredients_to_video';
type FlowWorkspaceTab = 'sync' | 'embed';

export const GoogleFlowModal: React.FC<GoogleFlowModalProps> = ({
  isOpen,
  onClose,
  scenes,
  initialIndex = 0,
  aspectRatio,
  stylePreset,
  characters = [],
  onAttachMedia,
}) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [workspaceTab, setWorkspaceTab] = useState<FlowWorkspaceTab>('sync');
  const [recipeMode, setRecipeMode] = useState<FlowRecipeMode>('text_to_video');
  const [optimizedPrompts, setOptimizedPrompts] = useState<Record<string, string>>({});
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'none' | 'prompt' | 'script'>('none');
  const [isDragging, setIsDragging] = useState(false);
  const [attachedNotice, setAttachedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(Math.max(0, Math.min(initialIndex, Math.max(0, scenes.length - 1))));
      setAttachedNotice(null);
      setCopiedMode('none');
    }
  }, [isOpen, initialIndex, scenes.length]);

  const activeScene = scenes[currentIndex];

  const buildBaseFlowPrompt = useCallback(
    (scene: ScriptScene): string => {
      const charList = characters
        .filter((c) => c.id === scene.characterId || c.id === scene.secondaryCharacterId)
        .map((c) => `${c.name} (${c.traits.join(', ')})`)
        .join(' and ');

      const parts = [
        scene.prompt,
        charList ? `Featured subject(s): ${charList}.` : '',
        scene.location ? `Setting: ${scene.location}.` : '',
        `Visual aesthetic: ${scene.visualStyle || stylePreset}.`,
        scene.cameraAngle ? `Camera framing: ${scene.cameraAngle}.` : '',
        scene.lighting ? `Lighting: ${scene.lighting}.` : '',
        scene.voiceover ? `Action synced to narration: "${scene.voiceover}".` : '',
        scene.onScreenText ? `Clean typography callout: "${scene.onScreenText}".` : '',
        `Aspect ratio ${aspectRatio}, ${scene.duration}s cinematic continuous shot, smooth motion, no artifacts.`,
      ];
      return parts.filter(Boolean).join(' ');
    },
    [aspectRatio, characters, stylePreset],
  );

  const currentPrompt = activeScene
    ? optimizedPrompts[activeScene.id] ?? buildBaseFlowPrompt(activeScene)
    : '';

  const copyTextToClipboard = async (text: string, mode: 'prompt' | 'script') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedMode(mode);
    window.setTimeout(() => setCopiedMode((cur) => (cur === mode ? 'none' : cur)), 2200);
  };

  const handleCopyFullScript = () => {
    const fullScript = scenes
      .map((s, idx) => {
        const prompt = optimizedPrompts[s.id] ?? buildBaseFlowPrompt(s);
        return [
          `SCENE ${idx + 1}: ${s.title} (${s.duration}s | ${aspectRatio})`,
          s.location ? `Location: ${s.location}` : '',
          `Visual Prompt: ${prompt}`,
          s.voiceover ? `Voiceover: ${s.voiceover}` : '',
          s.onScreenText ? `On-Screen Text: ${s.onScreenText}` : '',
        ]
          .filter(Boolean)
          .join('\n');
      })
      .join('\n\n---\n\n');
    copyTextToClipboard(fullScript, 'script');
  };

  const handleOptimizeWithGemini = async () => {
    if (!activeScene) return;
    setIsOptimizing(true);
    try {
      const modeLabel =
        recipeMode === 'frames_to_video'
          ? 'Frames-to-Video transition'
          : recipeMode === 'ingredients_to_video'
            ? 'Ingredients-to-Video with consistent cast/props'
            : 'Text-to-Video single take';

      const { text } = await Flow.generate.text(
        `Rewrite this storyboard beat into one high-precision Google Flow (Veo) video generation prompt (${modeLabel}).
Include exact camera lens/movement, lighting, atmosphere, subject action, and pacing for a ${activeScene.duration}-second ${aspectRatio} shot.
Output ONLY the final ready-to-paste prompt paragraph with no preamble or markdown.

Scene Title: ${activeScene.title}
Base Description: ${buildBaseFlowPrompt(activeScene)}`,
        { thinkingLevel: 'low' },
      );

      if (text.trim()) {
        setOptimizedPrompts((prev) => ({ ...prev, [activeScene.id]: text.trim() }));
      }
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleImportMediaFile = async (file?: File) => {
    if (!activeScene) return;
    try {
      let media: { mediaId: string; base64: string; mimeType: string; name: string; type: 'image' | 'video' };
      if (file) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
          reader.onerror = () => reject(new Error('Failed to read dropped file'));
          reader.readAsDataURL(file);
        });
        const mimeType = file.type || 'video/mp4';
        const uploaded = await Flow.upload({ base64, mimeType, name: file.name });
        media = {
          mediaId: uploaded.mediaId,
          base64,
          mimeType,
          name: uploaded.name,
          type: uploaded.type === 'video' ? 'video' : 'image',
        };
      } else {
        const selected = await Flow.media.select({ filter: 'all' });
        media = {
          mediaId: selected.mediaId,
          base64: selected.base64,
          mimeType: selected.mimeType,
          name: selected.name,
          type: selected.type === 'video' ? 'video' : 'image',
        };
      }

      onAttachMedia(activeScene.id, media);
      setAttachedNotice(`Attached "${media.name}" to ${activeScene.title}`);
    } catch {
      // canceled
    }
  };

  const handleDownloadBatchPrompts = () => {
    const content = scenes
      .map((s, idx) => {
        const p = optimizedPrompts[s.id] ?? buildBaseFlowPrompt(s);
        return `=== SCENE ${idx + 1}: ${s.title} (${s.duration}s • ${aspectRatio}) ===\n${p}\n`;
      })
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Google_Flow_Prompts_${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  if (!isOpen || !activeScene) return null;

  return (
    <div className="fixed inset-0 z-[150] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div
        className={`w-full ${
          workspaceTab === 'embed' ? 'max-w-6xl h-[92vh]' : 'max-w-3xl max-h-[90vh]'
        } rounded-2xl bg-[#0d0f17] border border-[#635bff]/45 shadow-2xl overflow-hidden flex flex-col transition-all`}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 bg-[#111322] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/45 flex items-center justify-center text-emerald-300 shrink-0">
              <span className="material-symbols-outlined text-[20px]">movie_filter</span>
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-white tracking-tight truncate">
                Google Flow Tool Bridge
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                Scene {currentIndex + 1} of {scenes.length}:{' '}
                <span className="text-zinc-200 font-semibold">{activeScene.title}</span> ({activeScene.duration}s •{' '}
                {aspectRatio})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Workspace View Switch */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-black/50 border border-white/10">
              <button
                type="button"
                onClick={() => setWorkspaceTab('sync')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  workspaceTab === 'sync' ? 'bg-[#635bff] text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Prompt &amp; Sync
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceTab('embed')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  workspaceTab === 'embed' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Live Tool View
              </button>
            </div>

            {scenes.length > 1 && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => {
                    setCurrentIndex((i) => Math.max(0, i - 1));
                    setAttachedNotice(null);
                  }}
                  className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
                  aria-label="Previous scene"
                >
                  <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                </button>
                <span className="font-mono text-[11px] text-zinc-300 px-1.5 tabular-nums">
                  {currentIndex + 1}/{scenes.length}
                </span>
                <button
                  type="button"
                  disabled={currentIndex >= scenes.length - 1}
                  onClick={() => {
                    setCurrentIndex((i) => Math.min(scenes.length - 1, i + 1));
                    setAttachedNotice(null);
                  }}
                  className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
                  aria-label="Next scene"
                >
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>
              </div>
            )}

            <a
              href={FLOW_TOOL_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => copyTextToClipboard(currentPrompt, 'prompt')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-extrabold text-white transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[15px]">open_in_new</span>
              <span>Open Flow Tool</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Close Google Flow modal"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </div>

        {/* Body */}
        {workspaceTab === 'sync' ? (
          <div className="p-6 overflow-y-auto dark-scrollbar flex flex-col gap-5 flex-1">
            {/* Step 1: Mode & Prompt Optimizer */}
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SectionLabel>1. Prepare Prompt or Script for Your Flow App</SectionLabel>
                <PillButton
                  variant="secondary"
                  icon={isOptimizing ? 'sync' : 'auto_awesome'}
                  disabled={isOptimizing}
                  onClick={handleOptimizeWithGemini}
                  className="!px-3 !py-1.5 !text-[11px]"
                >
                  {isOptimizing ? 'Optimizing Prompt...' : 'AI Enhance for Veo / Flow'}
                </PillButton>
              </div>

              <SegmentedToggle
                value={recipeMode}
                options={[
                  { label: 'Text to Video', value: 'text_to_video', icon: 'videocam' },
                  { label: 'Frames to Video', value: 'frames_to_video', icon: 'burst_mode' },
                  { label: 'Ingredients to Video', value: 'ingredients_to_video', icon: 'face' },
                ]}
                onChange={(v) => setRecipeMode(v as FlowRecipeMode)}
              />

              <textarea
                rows={5}
                value={currentPrompt}
                onChange={(e) =>
                  setOptimizedPrompts((prev) => ({
                    ...prev,
                    [activeScene.id]: e.target.value,
                  }))
                }
                className="w-full p-3.5 rounded-xl bg-[#131521] border border-white/15 focus:border-[#635bff] focus:outline-none text-xs text-zinc-100 leading-relaxed resize-y dark-scrollbar"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <PillButton
                    variant="primary"
                    icon={copiedMode === 'prompt' ? 'check' : 'content_copy'}
                    onClick={() => copyTextToClipboard(currentPrompt, 'prompt')}
                    className="!bg-[#635bff] hover:!bg-[#534be6]"
                  >
                    {copiedMode === 'prompt' ? 'Prompt Copied!' : 'Copy Scene Prompt'}
                  </PillButton>

                  <a
                    href={FLOW_TOOL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => copyTextToClipboard(currentPrompt, 'prompt')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 border border-emerald-500/40 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                    <span>Copy &amp; Launch Flow Tool</span>
                  </a>

                  {scenes.length > 1 && (
                    <PillButton
                      variant="secondary"
                      icon={copiedMode === 'script' ? 'check' : 'description'}
                      onClick={handleCopyFullScript}
                      className="!text-[11px]"
                    >
                      {copiedMode === 'script' ? 'Full Script Copied!' : `Copy Full Script (${scenes.length})`}
                    </PillButton>
                  )}
                </div>

                {scenes.length > 1 && (
                  <PillButton
                    variant="ghost"
                    icon="download"
                    onClick={handleDownloadBatchPrompts}
                    className="!text-[11px]"
                  >
                    Export .TXT
                  </PillButton>
                )}
              </div>
            </div>

            {/* Step 2: Drop / Import Generated Clip back onto the Scene */}
            <div className="flex flex-col gap-2.5 pt-2 border-t border-white/10">
              <SectionLabel>2. Import Rendered Clip From Your Flow App Into This Scene</SectionLabel>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) handleImportMediaFile(dropped);
                }}
                onClick={() => handleImportMediaFile()}
                className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all cursor-pointer flex flex-col items-center gap-2 ${
                  isDragging
                    ? 'border-[#635bff] bg-[#635bff]/15'
                    : 'border-white/15 hover:border-[#635bff]/60 bg-[#11131e]'
                }`}
              >
                <span className="material-symbols-outlined text-[28px] text-[#9b95ff]">cloud_upload</span>
                <span className="text-xs font-bold text-white">
                  Drop your rendered Flow App video/image here, or click to browse
                </span>
                <span className="text-[11px] text-zinc-400">
                  Supports MP4, WebM, MOV, PNG, JPG — attaches directly to “{activeScene.title}”
                </span>
              </div>

              {attachedNotice && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                    <span>{attachedNotice}</span>
                  </div>
                  {currentIndex < scenes.length - 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIndex((i) => i + 1);
                        setAttachedNotice(null);
                      }}
                      className="text-emerald-300 font-bold hover:underline cursor-pointer"
                    >
                      Next Scene →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Split-Pane Live Tool View (Embedded Frame + Companion Prompt/Import Rail) */
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* Left Companion Sync Rail */}
            <div className="w-full lg:w-[320px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0b0d15] p-4 flex flex-col gap-3 overflow-y-auto dark-scrollbar">
              <SectionLabel>Active Scene Prompt</SectionLabel>
              <textarea
                rows={5}
                value={currentPrompt}
                onChange={(e) =>
                  setOptimizedPrompts((prev) => ({
                    ...prev,
                    [activeScene.id]: e.target.value,
                  }))
                }
                className="w-full p-2.5 rounded-xl bg-[#131522] border border-white/15 focus:border-[#635bff] focus:outline-none text-[11px] text-zinc-100 leading-relaxed resize-none dark-scrollbar"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => copyTextToClipboard(currentPrompt, 'prompt')}
                  className="py-2 px-2.5 rounded-lg bg-[#635bff] hover:bg-[#534be6] text-[11px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    {copiedMode === 'prompt' ? 'check' : 'content_copy'}
                  </span>
                  <span>{copiedMode === 'prompt' ? 'Copied' : 'Copy Beat'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyFullScript}
                  className="py-2 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-bold text-zinc-100 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    {copiedMode === 'script' ? 'check' : 'description'}
                  </span>
                  <span>{copiedMode === 'script' ? 'Copied' : 'All Beats'}</span>
                </button>
              </div>

              <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                <SectionLabel>Drop Rendered Clip</SectionLabel>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const dropped = e.dataTransfer.files?.[0];
                    if (dropped) handleImportMediaFile(dropped);
                  }}
                  onClick={() => handleImportMediaFile()}
                  className={`rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-colors flex flex-col items-center gap-1.5 ${
                    isDragging
                      ? 'border-emerald-400 bg-emerald-500/15'
                      : 'border-white/15 hover:border-emerald-500/50 bg-[#121420]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[22px] text-emerald-400">cloud_upload</span>
                  <span className="text-[11px] font-bold text-zinc-200">Import Clip to Scene</span>
                  <span className="text-[10px] text-zinc-500">Drop MP4 / WebM / PNG</span>
                </div>
                {attachedNotice && (
                  <p className="text-[11px] text-emerald-300 font-medium">{attachedNotice}</p>
                )}
              </div>
            </div>

            {/* Right Embedded Flow Tool Frame */}
            <div className="flex-1 min-w-0 min-h-[360px] flex flex-col bg-[#06070c]">
              <div className="px-4 py-2 bg-[#111320] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-zinc-400">
                  If Google blocks embedded sign-in inside the frame, launch it in a dedicated tab:
                </span>
                <a
                  href={FLOW_TOOL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => copyTextToClipboard(currentPrompt, 'prompt')}
                  className="inline-flex items-center gap-1 font-bold text-emerald-300 hover:underline shrink-0"
                >
                  <span>Open Flow Tool in New Tab</span>
                  <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                </a>
              </div>
              <iframe
                src={FLOW_TOOL_URL}
                title="Google Flow Tool"
                className="w-full flex-1 border-0 bg-black"
                allow="clipboard-read; clipboard-write; microphone; camera; fullscreen"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 bg-[#0a0c13] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-zinc-500">
            Connected to your Google Flow Tool — copy prompts or script, render in Flow, then drop clips back into your storyboard.
          </span>
          <PillButton variant="secondary" onClick={onClose}>
            Done
          </PillButton>
        </div>
      </div>
    </div>
  );
};
