import React, { useState, useMemo } from 'react';
import { ScriptScene } from '../types';

interface SceneDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  scenes: ScriptScene[];
  defaultStylePreset?: string;
  onProduceScene?: (sceneId: string) => void;
  onOpenGoogleFlow?: (sceneId: string) => void;
}

export const SceneDetailsModal: React.FC<SceneDetailsModalProps> = ({
  isOpen,
  onClose,
  scenes,
  defaultStylePreset = 'Cinematic Realistic',
  onProduceScene,
  onOpenGoogleFlow,
}) => {
  const [filter, setFilter] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return scenes;
    return scenes.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.location || '').toLowerCase().includes(q) ||
        s.prompt.toLowerCase().includes(q) ||
        (s.voiceover || '').toLowerCase().includes(q) ||
        (s.onScreenText || '').toLowerCase().includes(q) ||
        (s.cameraAngle || '').toLowerCase().includes(q) ||
        (s.lighting || '').toLowerCase().includes(q) ||
        (s.visualStyle || '').toLowerCase().includes(q),
    );
  }, [scenes, filter]);

  if (!isOpen) return null;

  const copyPrompt = async (scene: ScriptScene) => {
    try {
      await navigator.clipboard.writeText(scene.prompt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = scene.prompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(scene.id);
    window.setTimeout(() => setCopiedId((cur) => (cur === scene.id ? null : cur)), 1600);
  };

  return (
    <div className="fixed inset-0 z-[140] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] rounded-[28px] bg-[#09090f] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-6 pt-6 pb-4 border-b border-white/[0.08] flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#131426] border border-[#5b52ff]/45 flex items-center justify-center text-[#948dff] shrink-0 shadow-[0_0_24px_rgba(99,91,255,0.2)]">
              <span className="material-symbols-outlined text-[22px]">visibility</span>
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg sm:text-2xl font-black italic uppercase tracking-tight text-white leading-none">
                  Orchestrated Scene Details &amp; Blueprint
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#191a38] border border-[#5b52ff]/40 text-[10px] font-extrabold uppercase tracking-wider text-[#9c96ff] font-mono tabular-nums whitespace-nowrap shrink-0">
                  {scenes.length} {scenes.length === 1 ? 'BEAT' : 'BEATS'}
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-500">
                Inspect visual directions, camera angles, lighting, and narration scripts before generating footage
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close blueprint modal"
            className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Search / Filter Strip */}
        <div className="px-6 py-4 border-b border-white/[0.06] flex flex-wrap items-center gap-4 shrink-0 bg-[#08080d]">
          <div className="flex-1 min-w-[220px] flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#040407] border border-white/10 focus-within:border-[#635bff]/60 transition-colors">
            <span className="material-symbols-outlined text-[18px] text-zinc-500">search</span>
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter by keyword, location, or prompt..."
              className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
            {filter && (
              <button
                type="button"
                onClick={() => setFilter('')}
                className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
                aria-label="Clear filter"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            )}
          </div>

          <span className="text-xs font-mono tabular-nums text-zinc-400 whitespace-nowrap shrink-0">
            Showing {filtered.length} of {scenes.length}
          </span>
        </div>

        {/* Scrollable Beats List */}
        <div className="flex-1 overflow-y-auto dark-scrollbar px-6 py-5 flex flex-col gap-5">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0e0f17] p-10 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-[28px] text-zinc-600">search_off</span>
              <p className="text-sm font-bold text-zinc-300">No blueprint beats match “{filter}”</p>
              <button
                type="button"
                onClick={() => setFilter('')}
                className="text-xs font-bold text-[#9a93ff] hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            filtered.map((scene) => {
              const beatNumber = scenes.findIndex((s) => s.id === scene.id) + 1;
              const narratorLabel =
                scene.vocalEnabled === false
                  ? 'Muted'
                  : `${scene.voiceGender || 'Male'} (${scene.voicePersona || 'Atlas'})`;

              return (
                <article
                  key={scene.id}
                  className="rounded-2xl bg-[#0e0f18] border border-white/[0.09] p-5 flex flex-col gap-4"
                >
                  {/* Row 1: Beat Number, Title, Duration + Location Badge & Produce CTA */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#181736] border border-[#5b52ff]/45 text-[#9c96ff] text-xs font-extrabold font-mono tabular-nums flex items-center justify-center shrink-0">
                        {beatNumber}
                      </span>
                      <h3 className="text-sm sm:text-base font-black uppercase tracking-tight text-white">
                        {scene.title}
                      </h3>
                      <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/10 font-mono text-[11px] font-bold text-zinc-300 tabular-nums shrink-0">
                        {scene.duration}s
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {scene.location && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#071d17] border border-emerald-500/40 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 max-w-[340px]">
                          <span className="material-symbols-outlined text-[15px] shrink-0">landscape</span>
                          <span className="truncate">{scene.location}</span>
                        </span>
                      )}

                      {onProduceScene && (
                        <button
                          type="button"
                          onClick={() => onProduceScene(scene.id)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#635bff] hover:bg-[#534be6] text-white text-[11px] font-extrabold uppercase tracking-wider shadow-lg shadow-indigo-950/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">movie_filter</span>
                          <span>Produce This Scene</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Visual Direction (Prompt for Generation) */}
                  <div className="rounded-2xl bg-[#06060a] border border-white/[0.07] p-4 flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-[#948dff]">
                        <span className="material-symbols-outlined text-[17px]">videocam</span>
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.08em]">
                          Visual Direction (Prompt for Generation)
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {onOpenGoogleFlow && (
                          <button
                            type="button"
                            onClick={() => onOpenGoogleFlow(scene.id)}
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                            <span>Google Flow</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => copyPrompt(scene)}
                          className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 hover:text-white transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            {copiedId === scene.id ? 'check' : 'content_copy'}
                          </span>
                          <span>{copiedId === scene.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    <p className="text-[13px] leading-relaxed text-zinc-200">
                      &ldquo;{scene.prompt}&rdquo;
                    </p>
                  </div>

                  {/* Row 3: 4-Column Spec Tiles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <div className="rounded-xl bg-[#11121c] border border-white/[0.08] px-3.5 py-2.5 flex flex-col gap-1 min-w-0">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Camera Angle
                      </span>
                      <span className="text-xs font-bold text-white truncate" title={scene.cameraAngle || 'Frontal Medium Shot'}>
                        {scene.cameraAngle || 'Frontal Medium Shot'}
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#11121c] border border-white/[0.08] px-3.5 py-2.5 flex flex-col gap-1 min-w-0">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Lighting
                      </span>
                      <span className="text-xs font-bold text-white truncate" title={scene.lighting || 'Volumetric Rim Key'}>
                        {scene.lighting || 'Volumetric Rim Key'}
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#11121c] border border-white/[0.08] px-3.5 py-2.5 flex flex-col gap-1 min-w-0">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Style Preset
                      </span>
                      <span className="text-xs font-bold text-[#9c96ff] truncate" title={scene.visualStyle || defaultStylePreset}>
                        {scene.visualStyle || defaultStylePreset}
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#11121c] border border-white/[0.08] px-3.5 py-2.5 flex flex-col gap-1 min-w-0">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Vocal Narrator
                      </span>
                      <span className="text-xs font-bold text-emerald-400 truncate" title={narratorLabel}>
                        {narratorLabel}
                      </span>
                    </div>
                  </div>

                  {/* Row 4: Narration (VO) & On-Screen Typography */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[#071713] border border-emerald-500/30 p-4 flex flex-col gap-2">
                      <div className="inline-flex items-center gap-1.5 text-emerald-400">
                        <span className="material-symbols-outlined text-[16px]">mic</span>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider">
                          Narration (VO)
                        </span>
                      </div>
                      <p className="text-xs italic leading-relaxed text-zinc-200">
                        &ldquo;{scene.voiceover || 'Atmospheric visual beat with ambient audio.'}&rdquo;
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#120d22] border border-[#635bff]/35 p-4 flex flex-col gap-2">
                      <div className="inline-flex items-center gap-1.5 text-[#a69eff]">
                        <span className="text-xs font-black">Aa</span>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider">
                          On-Screen Typography
                        </span>
                      </div>
                      <p className="text-xs font-black uppercase tracking-wide text-amber-300">
                        {scene.onScreenText ? `"${scene.onScreenText}"` : 'NO OVERLAY TEXT'}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Sticky Bottom Footer */}
        <div className="px-6 py-4 border-t border-white/[0.08] bg-[#09090f] flex flex-wrap items-center justify-between gap-4 shrink-0">
          <span className="text-xs text-zinc-400">
            Reviewing plans helps ensure visual accuracy before GPU rendering.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-3 rounded-2xl bg-white hover:bg-zinc-200 text-[#09090f] text-xs font-black uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Done Reviewing
          </button>
        </div>
      </div>
    </div>
  );
};
