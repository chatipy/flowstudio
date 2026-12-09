import React, { useState } from 'react';
import { Flow } from 'flow-sdk';
import { AspectRatioType, VideoProject, Slide } from '../types';
import { SectionLabel, PillButton, TextInput, FieldDropdown, SegmentedToggle } from './Primitives';

export interface NicheStudioConfig {
  title: string;
  subtitle: string;
  icon: string;
  accentColor: string;
  conceptLabel: string;
  conceptPlaceholder: string;
  secondaryLabel: string;
  secondaryPlaceholder: string;
  presetLabel: string;
  presets: string[];
  defaultAspectRatio: AspectRatioType;
  stylePreset: string;
  systemDirective: string;
}

interface NicheBeat {
  id: string;
  title: string;
  badge: string;
  prompt: string;
  voiceover: string;
  onScreenText: string;
  duration: number;
}

interface NicheStudioShellProps {
  config: NicheStudioConfig;
  onClose: () => void;
  onProjectReady: (project: VideoProject) => void;
}

export const NicheStudioShell: React.FC<NicheStudioShellProps> = ({ config, onClose, onProjectReady }) => {
  const [concept, setConcept] = useState('');
  const [secondary, setSecondary] = useState('');
  const [preset, setPreset] = useState(config.presets[0]);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioType>(config.defaultAspectRatio);
  const [beats, setBeats] = useState<NicheBeat[]>([]);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isProducing, setIsProducing] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);

  const handlePlan = async () => {
    if (!concept.trim()) return;
    setIsPlanning(true);
    try {
      const { text } = await Flow.generate.text(
        `${config.systemDirective}
Primary concept: "${concept.trim()}"
Additional details: "${secondary.trim() || 'None'}"
Creative direction / format: "${preset}"
Return ONLY a valid JSON array of 4 scenes with keys: title, badge (short 1-2 word stage label), prompt (cinematic camera/lighting visual description), voiceover (spoken line), onScreenText (short punchy overlay), duration (number 4-8).`,
        { thinkingLevel: 'medium' },
      );
      const match = text.match(/\[[\s\S]*\]/);
      const parsed = match ? JSON.parse(match[0]) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        setBeats(
          parsed.map((b: any, i: number) => ({
            id: crypto.randomUUID(),
            title: String(b.title || `Beat ${i + 1}`),
            badge: String(b.badge || `STAGE ${i + 1}`),
            prompt: String(b.prompt || concept),
            voiceover: String(b.voiceover || ''),
            onScreenText: String(b.onScreenText || ''),
            duration: Number(b.duration) || 6,
          })),
        );
      }
    } finally {
      setIsPlanning(false);
    }
  };

  const handleProduceAll = async () => {
    if (beats.length === 0) return;
    setIsProducing(true);
    try {
      const slides: Slide[] = [];
      for (let i = 0; i < beats.length; i++) {
        const beat = beats[i];
        setProgressText(`Rendering beat ${i + 1} of ${beats.length}: ${beat.title}...`);
        const clip = await Flow.generate.video({
          prompt: `${beat.prompt}. Style: ${config.stylePreset}. ${beat.onScreenText ? `Bake text: "${beat.onScreenText}"` : ''}`,
          aspectRatio,
          durationSeconds: beat.duration,
        });
        slides.push({
          id: beat.id,
          title: beat.title,
          mediaId: clip.mediaId,
          imageSrc: `data:${clip.mimeType};base64,${clip.base64}`,
          imagePrompt: beat.prompt,
          videoPrompt: beat.prompt,
          duration: beat.duration,
          voiceover: beat.voiceover,
          subtitle: beat.voiceover || beat.onScreenText,
          onScreenText: beat.onScreenText,
          filter: 'none',
          transition: 'fade',
          transitionDuration: 0.4,
          sfx: 'none',
          sfxTriggerTime: 0,
          visualStyle: config.stylePreset,
        });
      }

      onProjectReady({
        title: `${concept.trim().slice(0, 34)} (${config.title})`,
        soundtrack: 'none',
        accentFont: 'Plus Jakarta Sans',
        stylePreset: config.stylePreset,
        aspectRatio,
        targetPlatform: aspectRatio === '9:16' ? 'Reels / Shorts' : 'YouTube',
        isUploadedVideoProject: false,
        autoSyncDurations: true,
        globalVfx: 'none',
        globalTransition: 'fade',
        globalTransitionDuration: 0.4,
        autoTransitionSfx: false,
        slides,
        mood: 'Cinematic',
        productionModel: 'Gemini 4 Hydrogen + Flow Motion',
        showFilmGrain: false,
        showLetterbox: aspectRatio === '16:9',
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
      setIsProducing(false);
      setProgressText(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] bg-[#07090e] text-zinc-100 flex flex-col">
      <header className="h-14 px-5 border-b border-white/10 bg-[#0d1018] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className={`material-symbols-outlined ${config.accentColor}`}>{config.icon}</span>
          <div>
            <h2 className="text-sm font-bold text-white leading-none">{config.title}</h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">{config.subtitle}</p>
          </div>
        </div>
        <PillButton variant="secondary" icon="close" onClick={onClose}>
          Close
        </PillButton>
      </header>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <aside className="w-full lg:w-96 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0d1018] p-5 overflow-y-auto dark-scrollbar flex flex-col gap-4">
          <TextInput
            label={config.conceptLabel}
            value={concept}
            onChange={setConcept}
            placeholder={config.conceptPlaceholder}
            multiline
            rows={3}
          />
          <TextInput
            label={config.secondaryLabel}
            value={secondary}
            onChange={setSecondary}
            placeholder={config.secondaryPlaceholder}
            multiline
            rows={2}
          />
          <FieldDropdown
            label={config.presetLabel}
            value={preset}
            options={config.presets}
            onChange={setPreset}
          />
          <div className="flex flex-col gap-1.5">
            <SectionLabel>Aspect Ratio</SectionLabel>
            <SegmentedToggle
              value={aspectRatio}
              options={[
                { label: '16:9', value: '16:9' },
                { label: '9:16', value: '9:16' },
                { label: '1:1', value: '1:1' },
              ]}
              onChange={(v) => setAspectRatio(v as AspectRatioType)}
            />
          </div>
          <PillButton
            variant="primary"
            icon={isPlanning ? 'sync' : 'auto_awesome'}
            disabled={isPlanning || !concept.trim()}
            onClick={handlePlan}
            className="w-full !py-2.5"
          >
            {isPlanning ? 'Orchestrating Beats...' : 'Generate Shot Blueprint'}
          </PillButton>
        </aside>

        <main className="flex-1 p-6 overflow-y-auto dark-scrollbar flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionLabel>Orchestrated Sequence ({beats.length})</SectionLabel>
            {beats.length > 0 && (
              <PillButton
                variant="primary"
                icon={isProducing ? 'sync' : 'movie'}
                disabled={isProducing}
                onClick={handleProduceAll}
              >
                {isProducing ? 'Producing Sequence...' : 'Produce All & Load Timeline'}
              </PillButton>
            )}
          </div>

          {progressText && (
            <div className="px-4 py-2.5 rounded-xl bg-indigo-500/15 border border-indigo-400/30 text-xs text-indigo-200">
              {progressText}
            </div>
          )}

          {beats.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center text-xs text-zinc-500 border border-dashed border-white/10 rounded-2xl p-10">
              Fill out the production brief on the left to build your specialized shot sequence.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {beats.map((b, idx) => (
                <div key={b.id} className="p-4 rounded-xl bg-[#111520] border border-white/10 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">
                      {idx + 1}. {b.title}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/[0.06] font-mono text-[10px] text-amber-300">
                      {b.badge} • {b.duration}s
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">{b.prompt}</p>
                  {b.voiceover && (
                    <p className="text-xs text-zinc-200 italic border-t border-white/5 pt-2">“{b.voiceover}”</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
