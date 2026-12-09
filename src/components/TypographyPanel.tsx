import React, { useMemo } from 'react';
import { SubtitleSettings, OverlayPreset, Slide } from '../types';
import {
  buildTimedSubtitleCues,
  generateSubtitleFromVoiceover,
  resolveSlideSubtitleSource,
} from '../utils/SubtitleEngine';
import { SectionLabel, FieldDropdown, RangeSlider, SegmentedToggle, PillButton, TextInput } from './Primitives';

interface TypographyPanelProps {
  settings: SubtitleSettings;
  onChange: (settings: SubtitleSettings) => void;
  activeSlide?: Slide;
  onUpdateActiveSlide?: (patch: Partial<Slide>) => void;
  onAutoGenerateAll?: () => void;
}

const VIRAL_PRESETS: { id: OverlayPreset; label: string; icon: string }[] = [
  { id: 'none', label: 'Classic', icon: 'notes' },
  { id: 'mrbeast', label: 'Impact', icon: 'bolt' },
  { id: 'bold_impact', label: 'Bold', icon: 'format_bold' },
  { id: 'minimalist', label: 'Minimal', icon: 'minimize' },
  { id: 'neon_vibe', label: 'Neon', icon: 'vibration' },
];

const FONT_FAMILIES = [
  'Plus Jakarta Sans',
  'Oswald',
  'DM Sans',
  'Playfair Display',
  'JetBrains Mono',
];

const SWATCHES = ['#ffffff', '#fde047', '#38bdf8', '#fb7185', '#a3e635', '#f97316'];

export const TypographyPanel: React.FC<TypographyPanelProps> = ({
  settings,
  onChange,
  activeSlide,
  onUpdateActiveSlide,
  onAutoGenerateAll,
}) => {
  const update = (patch: Partial<SubtitleSettings>) => onChange({ ...settings, ...patch });

  const voiceoverSubtitle = generateSubtitleFromVoiceover(activeSlide?.voiceover);
  const effectiveSource = resolveSlideSubtitleSource(activeSlide);
  const timedCues = useMemo(
    () => buildTimedSubtitleCues(effectiveSource, activeSlide?.duration || 5, settings.viralPreset),
    [effectiveSource, activeSlide?.duration, settings.viralPreset],
  );

  const isCustomOverride =
    Boolean(activeSlide?.subtitle?.trim()) &&
    Boolean(voiceoverSubtitle) &&
    activeSlide?.subtitle?.trim() !== voiceoverSubtitle;

  return (
    <div className="flex flex-col gap-5 w-full">
      <div className="flex items-center justify-between">
        <SectionLabel>Auto Subtitles & Typography</SectionLabel>
        <button
          type="button"
          onClick={() => update({ enabled: !settings.enabled })}
          className={`w-10 h-5 rounded-full transition-all relative cursor-pointer ${
            settings.enabled ? 'bg-indigo-500' : 'bg-white/15'
          }`}
          aria-label="Toggle subtitles"
        >
          <span
            className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${
              settings.enabled ? 'left-6' : 'left-1'
            }`}
          />
        </button>
      </div>

      {/* Auto-Generate Subtitles from Voiceover */}
      {onAutoGenerateAll && (
        <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-400/25 flex flex-col gap-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[15px] text-indigo-300">subtitles</span>
                <span>Voiceover Auto-Subtitles</span>
              </div>
              <p className="text-[10px] text-zinc-400 mt-0.5 leading-relaxed">
                Automatically segments each slide&apos;s voiceover into timed captions overlaid with your active style.
              </p>
            </div>
          </div>
          <PillButton
            variant="primary"
            icon="auto_awesome"
            onClick={onAutoGenerateAll}
            className="w-full justify-center !py-2 !text-[11px]"
          >
            Generate Subtitles From Voiceover
          </PillButton>
        </div>
      )}

      {/* Active Shot Subtitle Controls */}
      {activeSlide && onUpdateActiveSlide && (
        <div className="flex flex-col gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center justify-between">
            <SectionLabel>Active Shot Caption</SectionLabel>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!activeSlide.hideSubtitle}
                onChange={(e) => onUpdateActiveSlide({ hideSubtitle: !e.target.checked })}
                className="accent-indigo-500"
              />
              <span>Show on Shot</span>
            </label>
          </div>

          <TextInput
            label="Subtitle Text (Auto-Synced from Voiceover)"
            value={activeSlide.subtitle || voiceoverSubtitle}
            onChange={(subtitle) => onUpdateActiveSlide({ subtitle })}
            placeholder="Add voiceover in Vocal tab or type caption text..."
            multiline
            rows={2}
          />

          {isCustomOverride && (
            <button
              type="button"
              onClick={() => onUpdateActiveSlide({ subtitle: voiceoverSubtitle, hideSubtitle: false })}
              className="self-start text-[10px] font-semibold text-indigo-300 hover:text-indigo-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[13px]">sync</span>
              <span>Resync from Voiceover</span>
            </button>
          )}

          {timedCues.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                <span className="font-semibold uppercase tracking-wider">Timed Cues ({timedCues.length})</span>
                <span className="font-mono tabular-nums">{activeSlide.duration || 5}s total</span>
              </div>
              <div className="flex flex-col gap-1 max-h-28 overflow-y-auto dark-scrollbar pr-1">
                {timedCues.map((cue) => (
                  <div
                    key={cue.index}
                    className="px-2 py-1 rounded-lg bg-[#141720] border border-white/5 flex items-center gap-2 text-[10px]"
                  >
                    <span className="font-mono text-indigo-300 shrink-0 tabular-nums">
                      {cue.startSec.toFixed(1)}s–{cue.endSec.toFixed(1)}s
                    </span>
                    <span className="text-zinc-200 truncate">{cue.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className={`flex flex-col gap-4 transition-opacity ${settings.enabled ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
        <div className="flex flex-col gap-2">
          <SectionLabel>Preset Style</SectionLabel>
          <div className="grid grid-cols-3 gap-1.5">
            {VIRAL_PRESETS.map((preset) => {
              const active = settings.viralPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => update({ viralPreset: preset.id })}
                  className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border text-[10px] font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                      : 'bg-[#141720] border-white/10 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">{preset.icon}</span>
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <FieldDropdown
          label="Font Family"
          value={settings.fontFamily}
          options={FONT_FAMILIES}
          onChange={(fontFamily) => update({ fontFamily })}
        />

        <RangeSlider
          label="Font Size"
          value={settings.fontSize}
          min={14}
          max={48}
          unit="px"
          onChange={(fontSize) => update({ fontSize })}
        />

        <RangeSlider
          label="Bottom Margin"
          value={settings.verticalMargin}
          min={4}
          max={40}
          unit="%"
          onChange={(verticalMargin) => update({ verticalMargin })}
        />

        <div className="flex flex-col gap-1.5">
          <SectionLabel>Alignment</SectionLabel>
          <SegmentedToggle
            value={settings.alignment}
            options={[
              { label: 'Left', value: 'left', icon: 'format_align_left' },
              { label: 'Center', value: 'center', icon: 'format_align_center' },
              { label: 'Right', value: 'right', icon: 'format_align_right' },
            ]}
            onChange={(alignment) => update({ alignment: alignment as SubtitleSettings['alignment'] })}
          />
        </div>

        <div className="flex flex-col gap-2">
          <SectionLabel>Accent Ink</SectionLabel>
          <div className="flex items-center gap-2">
            {SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => update({ fontColor: hex })}
                className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                  settings.fontColor === hex ? 'border-white scale-110' : 'border-white/15'
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Select color ${hex}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
