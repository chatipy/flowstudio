import React, { useState } from 'react';
import { PillButton } from './Primitives';

interface OnboardingOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    icon: 'movie_filter',
    title: 'Welcome to VidCine Flow Studio',
    subtitle: 'End-to-End AI Video Direction & Storyboarding',
    body: 'Plan narrative arcs, lock character identity across scenes, orchestrate voiceovers, and assemble exportable master edits from a single darkroom workspace.',
  },
  {
    icon: 'auto_stories',
    title: 'Visual Storyboard & Script Director',
    subtitle: 'Brainstorm, Paste Script, or Parse Transcripts',
    body: 'Turn any one-line concept into a shot-by-shot blueprint with camera angles, lighting specs, durations, narration cues, and on-screen punchlines.',
  },
  {
    icon: 'face_retouching_natural',
    title: 'Character Cast & Continuity Lock',
    subtitle: 'Keep Subjects Consistent Across Every Beat',
    body: 'Import portraits or generate cast members in Character Studio, then enforce primary and secondary actor locks plus previous end-frame chaining.',
  },
  {
    icon: 'graphic_eq',
    title: 'Multilingual Voices, Music & SFX',
    subtitle: 'Full Studio Audio Architecture',
    body: 'Assign voice personas, record or import reference voices, preview narration directly on the timeline, and layer custom soundtracks with volume mixing.',
  },
  {
    icon: 'schedule',
    title: 'Dynamic Timelapse & Viral Typography',
    subtitle: 'Live HUD Overlays & Kinetic Captions',
    body: 'Add animated biological, historical, or 24-hour clock timelapse badges and crisp impact subtitles directly onto your preview canvas.',
  },
  {
    icon: 'video_file',
    title: 'One-Click Master Export & SRT',
    subtitle: 'Stitch Timeline + Download Subtitles',
    body: 'Render all timeline scenes into a single stitched master video file, save directly to your local media library, and export synchronized .SRT captions.',
  },
];

export const OnboardingOverlay: React.FC<OnboardingOverlayProps> = ({ isOpen, onClose }) => {
  const [step, setStep] = useState(0);
  if (!isOpen) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#11141c] border border-white/15 shadow-2xl overflow-hidden">
        <div className="p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-indigo-300 font-semibold">
              STEP {step + 1} / {STEPS.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Close tour"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center shrink-0 text-indigo-300">
              <span className="material-symbols-outlined text-[26px]">{current.icon}</span>
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-bold text-white tracking-tight">{current.title}</h2>
              <p className="text-xs font-semibold text-indigo-300">{current.subtitle}</p>
            </div>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">{current.body}</p>

          <div className="flex items-center gap-1.5 pt-1">
            {STEPS.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setStep(i)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === step ? 'w-7 bg-indigo-500' : 'w-2 bg-white/15 hover:bg-white/30'
                }`}
                aria-label={`Go to step ${i + 1}`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <PillButton variant="ghost" onClick={onClose}>
              Skip Tour
            </PillButton>
            <div className="flex items-center gap-2">
              {step > 0 && (
                <PillButton variant="secondary" onClick={() => setStep((s) => s - 1)}>
                  Back
                </PillButton>
              )}
              <PillButton
                variant="primary"
                icon={isLast ? 'check' : 'arrow_forward'}
                onClick={() => {
                  if (isLast) onClose();
                  else setStep((s) => s + 1);
                }}
              >
                {isLast ? 'Start Directing' : 'Next'}
              </PillButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
