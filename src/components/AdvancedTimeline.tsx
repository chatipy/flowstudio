import React, { useState, useEffect } from 'react';
import { VideoProject, Slide } from '../types';
import { formatProjectScript } from '../utils/ScriptExporter';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { resolveSlideSubtitleSource } from '../utils/SubtitleEngine';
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
  regeneratingIdx,
}) => {
  const [showScriptModal, setShowScriptModal] = useState(false);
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

        {/* Shot Strip */}
        <div className="flex items-stretch gap-2.5 overflow-x-auto dark-scrollbar pb-1">
          {project.slides.map((slide, idx) => {
            const active = idx === activeSlideIndex;
            const isRegen = regeneratingIdx === idx;
            return (
              <div
                key={slide.id}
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
                    #{idx + 1} • {slide.duration}s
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
            );
          })}
        </div>
      </div>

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
