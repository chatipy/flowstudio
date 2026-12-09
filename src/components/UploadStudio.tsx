import React, { useState } from 'react';
import { Flow } from 'flow-sdk';
import { HistoryItem, VideoProject, Slide } from '../types';
import { SectionLabel, PillButton } from './Primitives';

interface UploadStudioProps {
  onCapture: (item: HistoryItem) => void;
  onProjectReady: (project: VideoProject) => void;
  onClose: () => void;
}

export const UploadStudio: React.FC<UploadStudioProps> = ({ onCapture, onProjectReady, onClose }) => {
  const [sourceMedia, setSourceMedia] = useState<{ mediaId: string; base64: string; mimeType: string; name: string } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const handleSelectVideo = async () => {
    try {
      const media = await Flow.media.select({ filter: 'video' });
      setSourceMedia(media);
    } catch {
      // canceled
    }
  };

  const handleAutoEdit = async () => {
    if (!sourceMedia) return;
    setIsAnalyzing(true);
    setStatus('Deconstructing video narrative and identifying cinematic anchor points...');
    try {
      const { text } = await Flow.generate.text(
        `Analyze this uploaded video clip ("${sourceMedia.name}") and break it into 4 logical cinematic scenes.
Return ONLY a valid JSON array of 4 objects with keys: title, voiceover (literal spoken words for a narrator), onScreenText (short punchy overlay), duration (number 4-8).`,
        {
          thinkingLevel: 'medium',
          videos:
            sourceMedia.base64.length < 2_500_000
              ? [{ base64: sourceMedia.base64, mimeType: sourceMedia.mimeType }]
              : undefined,
        },
      );
      const match = text.match(/\[[\s\S]*\]/);
      const parsed = match ? JSON.parse(match[0]) : [];
      const srcDataUrl = `data:${sourceMedia.mimeType};base64,${sourceMedia.base64}`;

      const item: HistoryItem = {
        id: crypto.randomUUID(),
        name: sourceMedia.name,
        mediaId: sourceMedia.mediaId,
        base64: sourceMedia.base64,
        mimeType: sourceMedia.mimeType,
        type: 'video',
        prompt: sourceMedia.name,
        mode: 'upload',
        duration: 8,
        timestamp: Date.now(),
      };
      onCapture(item);

      const scenesRaw =
        Array.isArray(parsed) && parsed.length > 0
          ? parsed
          : [
              { title: 'Opening Hook', voiceover: 'Watch closely as the story unfolds.', onScreenText: 'WATCH THIS', duration: 5 },
              { title: 'Key Moment', voiceover: 'Here is the turning point that changes everything.', onScreenText: 'KEY MOMENT', duration: 6 },
            ];

      const slides: Slide[] = scenesRaw.map((s: any, i: number) => ({
        id: crypto.randomUUID(),
        title: String(s.title || `Scene ${i + 1}`),
        mediaId: sourceMedia.mediaId,
        imageSrc: srcDataUrl,
        videoPrompt: sourceMedia.name,
        duration: Number(s.duration) || 5,
        voiceover: String(s.voiceover || ''),
        subtitle: String(s.voiceover || s.onScreenText || ''),
        onScreenText: String(s.onScreenText || ''),
        filter: 'none',
        transition: 'fade',
        transitionDuration: 0.4,
        sfx: 'none',
        sfxTriggerTime: 0,
      }));

      onProjectReady({
        title: sourceMedia.name.replace(/\.[^.]+$/, '') || 'Uploaded Edit',
        soundtrack: 'none',
        accentFont: 'Plus Jakarta Sans',
        stylePreset: 'Cinematic Realistic',
        aspectRatio: '16:9',
        targetPlatform: 'YouTube',
        uploadedVideoUrl: srcDataUrl,
        isUploadedVideoProject: true,
        autoSyncDurations: true,
        globalVfx: 'none',
        globalTransition: 'fade',
        globalTransitionDuration: 0.4,
        autoTransitionSfx: false,
        slides,
        mood: 'Cinematic',
        productionModel: 'Gemini 4 Hydrogen + Flow Motion',
        showFilmGrain: false,
        showLetterbox: false,
        subtitleSettings: {
          enabled: true,
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 22,
          fontColor: '#ffffff',
          alignment: 'center',
          verticalMargin: 10,
          viralPreset: 'bold_impact',
        },
      });
      onClose();
    } finally {
      setIsAnalyzing(false);
      setStatus(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] bg-[#07090e] text-zinc-100 flex flex-col">
      <header className="h-14 px-5 border-b border-white/10 bg-[#0d1018] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-indigo-400">upload_file</span>
          <h2 className="text-sm font-bold text-white">Video Auto-Editor</h2>
        </div>
        <PillButton variant="secondary" icon="close" onClick={onClose}>
          Close
        </PillButton>
      </header>

      <main className="flex-1 p-6 flex items-center justify-center">
        <div className="w-full max-w-xl p-6 rounded-2xl bg-[#10141e] border border-white/10 flex flex-col gap-5">
          <SectionLabel>Source Footage</SectionLabel>
          {sourceMedia ? (
            <div className="flex flex-col gap-3">
              <video
                src={`data:${sourceMedia.mimeType};base64,${sourceMedia.base64}`}
                controls
                className="w-full aspect-video rounded-xl bg-black border border-white/10"
              />
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="truncate">{sourceMedia.name}</span>
                <button type="button" onClick={handleSelectVideo} className="text-indigo-300 hover:underline cursor-pointer">
                  Replace File
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSelectVideo}
              className="w-full py-12 rounded-2xl border-2 border-dashed border-white/15 hover:border-indigo-400/50 bg-white/[0.02] flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-zinc-400 text-[34px]">video_file</span>
              <span className="text-sm font-semibold text-white">Select Raw Video Footage</span>
              <span className="text-xs text-zinc-500">MP4, WebM, or MOV</span>
            </button>
          )}

          {status && <p className="text-xs text-indigo-300">{status}</p>}

          <PillButton
            variant="primary"
            icon={isAnalyzing ? 'sync' : 'auto_fix_high'}
            disabled={!sourceMedia || isAnalyzing}
            onClick={handleAutoEdit}
            className="w-full !py-2.5"
          >
            {isAnalyzing ? 'Analyzing & Structuring Scenes...' : 'Auto-Deconstruct Into Timeline'}
          </PillButton>
        </div>
      </main>
    </div>
  );
};
