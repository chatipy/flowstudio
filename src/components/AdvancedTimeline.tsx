import React, { useState, useEffect } from 'react';
import { VideoProject, Slide, TransitionType } from '../types';
import { TRANSITIONS } from '../constants';
import { formatProjectScript } from '../utils/ScriptExporter';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { resolveSlideSubtitleSource } from '../utils/SubtitleEngine';
import { getTransitionMeta, resolveSlideTransition } from '../utils/TransitionEngine';
import {
  TRANSITION_SFX_PROFILES,
  getContextualSfxForTransition,
  playTransitionSfx,
  resolveSlideTransitionSfx,
} from '../utils/TransitionSfxEngine';
import { PillButton } from './Primitives';

interface AdvancedTimelineProps {
  project: VideoProject;
  activeSlideIndex: number;
  onSelectSlide: (idx: number) => void;
  onGoHome: () => void;
  onOpenStoryboard: () => void;
  onBatchProduce: () => void;
  onExportMaster: () => void;
  onRegenerateSlide: (idx: number) => void;
  onAddSlide: () => void;
  onDeleteSlide: (idx: number) => void;
  onUpdateSlideTransition: (slideIdx: number, transition: TransitionType, duration: number) => void;
  onUpdateSlideSfx: (slideIdx: number, sfxId: string) => void;
  onApplyTransitionToAll: (transition: TransitionType, duration: number) => void;
  onAutoFlowTransitions: () => void;
  onPreviewTransition: (fromIdx: number, toIdx: number) => void;
  regeneratingIdx: number | null;
}

const SlideThumb: React.FC<{ slide: Slide }> = ({ slide }) => {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let active = true;
    if (slide.imageSrc) {
      setUrl(slide.imageSrc);
      return;
    }
    if (slide.mediaId) {
      resolveMediaUrl(slide.mediaId)
        .then((u) => {
          if (active) setUrl(u);
        })
        .catch(() => {});
    } else {
      setUrl('');
    }
    return () => {
      active = false;
    };
  }, [slide.imageSrc, slide.mediaId]);

  if (!url) {
    return (
      <div className="w-full h-full bg-[#181c28] flex items-center justify-center text-zinc-500">
        <span className="material-symbols-outlined text-[20px]">movie</span>
      </div>
    );
  }
  if (url.startsWith('data:video/') || url.endsWith('.webm') || url.endsWith('.mp4')) {
    return <video src={url} className="w-full h-full object-cover" muted playsInline />;
  }
  return <img src={url} alt={slide.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />;
};

export const AdvancedTimeline: React.FC<AdvancedTimelineProps> = ({
  project,
  activeSlideIndex,
  onSelectSlide,
  onGoHome,
  onOpenStoryboard,
  onBatchProduce,
  onExportMaster,
  onRegenerateSlide,
  onAddSlide,
  onDeleteSlide,
  onUpdateSlideTransition,
  onUpdateSlideSfx,
  onApplyTransitionToAll,
  onAutoFlowTransitions,
  onPreviewTransition,
  regeneratingIdx,
}) => {
  const [showScriptModal, setShowScriptModal] = useState(false);
  const [editingCutIdx, setEditingCutIdx] = useState<number | null>(null);
  const [speakingSlideId, setSpeakingSlideId] = useState<string | null>(null);

  const handleDownloadScript = () => {
    const content = formatProjectScript(project);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project.title || 'VidCine_Script').replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const toggleListen = (e: React.MouseEvent, slide: Slide) => {
    e.stopPropagation();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingSlideId === slide.id) {
      window.speechSynthesis.cancel();
      setSpeakingSlideId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const text = slide.voiceover || slide.subtitle || slide.title;
    if (!text) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.onend = () => setSpeakingSlideId(null);
    utter.onerror = () => setSpeakingSlideId(null);
    setSpeakingSlideId(slide.id);
    window.speechSynthesis.speak(utter);
  };

  const editingIncomingSlide =
    editingCutIdx !== null ? project.slides[editingCutIdx] : undefined;
  const editingOutgoingSlide =
    editingCutIdx !== null && editingCutIdx > 0 ? project.slides[editingCutIdx - 1] : undefined;
  const editingCutSpec = editingIncomingSlide
    ? resolveSlideTransition(editingIncomingSlide, project)
    : null;
  const editingCutSfx =
    editingCutIdx !== null && editingIncomingSlide
      ? resolveSlideTransitionSfx(editingIncomingSlide, editingCutIdx, project)
      : null;

  return (
    <>
      <div className="border-t border-white/10 bg-[#0d1017] px-4 py-3 flex flex-col gap-3 shrink-0">
        {/* Timeline Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <PillButton variant="secondary" icon="home" onClick={onGoHome} className="!px-2.5 !py-1.5">
              Hub
            </PillButton>
            <PillButton variant="secondary" icon="auto_stories" onClick={onOpenStoryboard} className="!px-2.5 !py-1.5">
              Storyboard
            </PillButton>
            <PillButton variant="secondary" icon="description" onClick={() => setShowScriptModal(true)} className="!px-2.5 !py-1.5">
              Script
            </PillButton>
            <PillButton variant="secondary" icon="add" onClick={onAddSlide} className="!px-2.5 !py-1.5">
              Add Shot
            </PillButton>
            {project.slides.length > 1 && (
              <PillButton
                variant="secondary"
                icon="movie_filter"
                onClick={onAutoFlowTransitions}
                className="!px-2.5 !py-1.5 !border-indigo-500/35 !text-indigo-200 hover:!bg-indigo-500/15"
              >
                Auto-Flow Cuts
              </PillButton>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PillButton variant="secondary" icon="auto_awesome_motion" onClick={onBatchProduce} className="!px-3 !py-1.5">
              Batch Produce
            </PillButton>
            <PillButton variant="primary" icon="video_file" onClick={onExportMaster} className="!px-3.5 !py-1.5">
              Export Master
            </PillButton>
          </div>
        </div>

        {/* Shot Strip with Interactive Cinematic Transition Connectors */}
        <div className="flex items-stretch gap-1 overflow-x-auto dark-scrollbar pb-1">
          {project.slides.map((slide, idx) => {
            const active = idx === activeSlideIndex;
            const isRegen = regeneratingIdx === idx;
            const incomingSpec = idx > 0 ? resolveSlideTransition(slide, project) : null;
            const incomingMeta = incomingSpec ? getTransitionMeta(incomingSpec.type) : null;
            const incomingSfx =
              idx > 0 ? resolveSlideTransitionSfx(slide, idx, project) : null;

            return (
              <React.Fragment key={slide.id}>
                {/* Cut Transition Connector between Shot #(idx) -> Shot #(idx+1) */}
                {idx > 0 && incomingSpec && incomingMeta && (
                  <div className="shrink-0 flex flex-col items-center justify-center px-0.5 self-stretch">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingCutIdx(idx);
                      }}
                      title={`Cut #${idx} → #${idx + 1}: ${incomingMeta.label} (${incomingSpec.duration.toFixed(1)}s)${
                        incomingSfx && incomingSfx.id !== 'none' ? ` · SFX: ${incomingSfx.label}` : ''
                      } — Click to customize`}
                      aria-label={`Customize transition and SFX between Shot ${idx} and Shot ${idx + 1}`}
                      className={`group/cut flex flex-col items-center justify-center gap-1 w-11 py-2.5 rounded-xl border transition-all cursor-pointer ${
                        editingCutIdx === idx
                          ? 'bg-indigo-600/30 border-indigo-400 text-white shadow-md'
                          : incomingSpec.type === 'none'
                            ? 'bg-white/[0.02] hover:bg-white/[0.08] border-white/[0.08] text-zinc-500 hover:text-zinc-200'
                            : 'bg-[#131828] hover:bg-indigo-500/20 border-indigo-500/30 hover:border-indigo-400/70 text-indigo-300 hover:text-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px] leading-none">
                        {incomingMeta.icon}
                      </span>
                      <span className="text-[9px] font-medium leading-none truncate max-w-[38px]">
                        {incomingMeta.shortLabel.split(' ')[0]}
                      </span>
                      {incomingSpec.type !== 'none' && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[8px] text-zinc-400 group-hover/cut:text-indigo-200 tabular-nums leading-none">
                          <span>{incomingSpec.duration.toFixed(1)}s</span>
                          {incomingSfx && incomingSfx.id !== 'none' && (
                            <span
                              className="material-symbols-outlined text-[9px] text-amber-300"
                              aria-hidden="true"
                            >
                              graphic_eq
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  </div>
                )}

                {/* Shot Card */}
                <div
                  onClick={() => onSelectSlide(idx)}
                  className={`group shrink-0 w-48 rounded-xl border p-2 transition-all cursor-pointer flex flex-col gap-2 ${
                    active
                      ? 'bg-indigo-500/15 border-indigo-400/60 shadow-lg'
                      : 'bg-[#131722] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-black/50 border border-white/10">
                    <SlideThumb slide={slide} />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 font-mono text-[9px] text-white tabular-nums">
                      #{idx + 1} · {slide.duration}s
                    </span>
                    {project.subtitleSettings.enabled && !slide.hideSubtitle && resolveSlideSubtitleSource(slide) && (
                      <span
                        className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-indigo-600/90 font-mono text-[8px] font-bold tracking-wider text-white shadow"
                        title="Auto-generated voiceover subtitles active"
                      >
                        CC
                      </span>
                    )}
                    <div className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        disabled={isRegen}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRegenerateSlide(idx);
                        }}
                        className="w-6 h-6 rounded bg-black/80 hover:bg-indigo-600 text-white flex items-center justify-center cursor-pointer"
                        title="Regenerate visual"
                      >
                        <span className={`material-symbols-outlined text-[13px] ${isRegen ? 'animate-spin' : ''}`}>
                          refresh
                        </span>
                      </button>
                      {project.slides.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSlide(idx);
                          }}
                          className="w-6 h-6 rounded bg-black/80 hover:bg-red-600 text-white flex items-center justify-center cursor-pointer"
                          title="Delete shot"
                        >
                          <span className="material-symbols-outlined text-[13px]">close</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-zinc-100 truncate">{slide.title}</span>
                    {slide.voiceover && (
                      <button
                        type="button"
                        onClick={(e) => toggleListen(e, slide)}
                        className={`p-1 rounded hover:bg-white/10 cursor-pointer ${
                          speakingSlideId === slide.id ? 'text-amber-300' : 'text-zinc-400'
                        }`}
                        title="Listen to voiceover"
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          {speakingSlideId === slide.id ? 'volume_up' : 'record_voice_over'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Interactive Cut Transition Picker Modal */}
      {editingCutIdx !== null && editingIncomingSlide && editingOutgoingSlide && editingCutSpec && (
        <div
          onClick={() => setEditingCutIdx(null)}
          className="fixed inset-0 z-[145] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-[#0f131d] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
                  <span>Cut #{editingCutIdx} → #{editingCutIdx + 1}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{editingOutgoingSlide.title} → {editingIncomingSlide.title}</span>
                </div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  Cinematic Cut Transition
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCutIdx(null)}
                className="w-8 h-8 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="Close transition picker"
              >
                <span className="material-symbols-outlined text-[19px]">close</span>
              </button>
            </div>

            <div className="p-5 overflow-y-auto dark-scrollbar flex flex-col gap-5">
              {/* Transition Effect Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {TRANSITIONS.map((t) => {
                  const selected = editingCutSpec.type === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        onUpdateSlideTransition(editingCutIdx, t.id, editingCutSpec.duration)
                      }
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                        selected
                          ? 'bg-indigo-600/20 border-indigo-400 text-white shadow-sm'
                          : 'bg-[#141926] hover:bg-[#192030] border-white/[0.08] hover:border-white/20 text-zinc-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`material-symbols-outlined text-[18px] ${
                            selected ? 'text-indigo-300' : 'text-zinc-400'
                          }`}
                        >
                          {t.icon}
                        </span>
                        {selected && (
                          <span className="material-symbols-outlined text-[15px] text-indigo-300">
                            check_circle
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-bold leading-tight">{t.label}</span>
                      <span className="text-[10px] text-zinc-400 leading-snug line-clamp-2">
                        {t.description}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Duration Slider */}
              <div className="p-4 rounded-xl bg-[#141926] border border-white/[0.08] flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-200">Transition Duration</span>
                  <span className="font-mono font-semibold text-indigo-300 tabular-nums">
                    {editingCutSpec.duration.toFixed(2)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={1.8}
                  step={0.05}
                  value={editingCutSpec.duration}
                  disabled={editingCutSpec.type === 'none'}
                  onChange={(e) =>
                    onUpdateSlideTransition(
                      editingCutIdx,
                      editingCutSpec.type,
                      parseFloat(e.target.value),
                    )
                  }
                  className="w-full"
                />
                <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                  <span>0.25s Snappy</span>
                  <span>0.85s Cinema</span>
                  <span>1.80s Lyrical</span>
                </div>
              </div>

              {/* Contextual Matched Transition SFX */}
              {editingCutSfx && (
                <div className="p-4 rounded-xl bg-[#141926] border border-amber-500/25 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-[18px] text-amber-300 shrink-0">
                        graphic_eq
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold text-white truncate">
                          Contextual Cut SFX · {editingCutSfx.label}
                        </span>
                        <span className="text-[11px] text-zinc-400 truncate">
                          {editingCutSfx.description}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={editingCutSfx.id === 'none'}
                      onClick={() => playTransitionSfx(editingCutSfx.id, editingCutSpec.duration, 0.72)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-400/35 text-xs font-semibold text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">volume_up</span>
                      <span>Audition</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={editingIncomingSlide.sfx || 'none'}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        onUpdateSlideSfx(editingCutIdx, nextId);
                        if (nextId !== 'none') {
                          playTransitionSfx(nextId, editingCutSpec.duration, 0.72);
                        }
                      }}
                      className="flex-1 min-w-[180px] rounded-lg bg-[#0d111c] border border-white/10 px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-indigo-400"
                    >
                      <option value="none">Silent Cut (No SFX)</option>
                      {TRANSITION_SFX_PROFILES.map((sfx) => (
                        <option key={sfx.id} value={sfx.id}>
                          {sfx.label}
                          {sfx.id === getContextualSfxForTransition(editingCutSpec.type).id
                            ? ' (Auto-Matched)'
                            : ''}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        const matched = getContextualSfxForTransition(editingCutSpec.type);
                        onUpdateSlideSfx(editingCutIdx, matched.id);
                        if (matched.id !== 'none') {
                          playTransitionSfx(matched.id, editingCutSpec.duration, 0.72);
                        }
                      }}
                      className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Auto-Match SFX
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 bg-[#0b0e16] flex flex-wrap items-center justify-between gap-2">
              <PillButton
                variant="secondary"
                icon="done_all"
                onClick={() => {
                  onApplyTransitionToAll(editingCutSpec.type, editingCutSpec.duration);
                  setEditingCutIdx(null);
                }}
              >
                Apply to All Cuts
              </PillButton>

              <div className="flex items-center gap-2">
                <PillButton
                  variant="secondary"
                  icon="play_circle"
                  onClick={() => {
                    onPreviewTransition(editingCutIdx - 1, editingCutIdx);
                    setEditingCutIdx(null);
                  }}
                >
                  Preview Cut
                </PillButton>
                <PillButton variant="primary" onClick={() => setEditingCutIdx(null)}>
                  Done
                </PillButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Script Preview Modal */}
      {showScriptModal && (
        <div className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl bg-[#10131b] border border-white/15 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Production Master Script</h3>
              <button type="button" onClick={() => setShowScriptModal(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                <span className="material-symbols-outlined text-[19px]">close</span>
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-zinc-300 whitespace-pre-wrap overflow-y-auto dark-scrollbar flex-1">
              {formatProjectScript(project)}
            </pre>
            <div className="px-5 py-3.5 border-t border-white/10 flex justify-end gap-2 bg-[#0c0f15]">
              <PillButton variant="secondary" onClick={() => setShowScriptModal(false)}>
                Close
              </PillButton>
              <PillButton variant="primary" icon="download" onClick={handleDownloadScript}>
                Download .TXT
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
