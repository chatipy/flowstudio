import React, { useState } from 'react';
import {
  VideoProject,
  Slide,
  Character,
  AudioReference,
  MusicTrack,
  SfxItem,
  GlobalEffects,
  CharacterConsistencyMode,
  AspectRatioType,
  MoodType,
  TransitionType,
  VocalGender,
  KineticEntranceType,
  KineticExitType,
} from './types';
import {
  MOOD_PRESETS,
  TRANSITIONS,
  MASTER_MODELS,
  VOCAL_GENDERS,
  VOICE_TONES,
} from './constants';
import {
  SectionLabel,
  FieldDropdown,
  SegmentedToggle,
  TextInput,
  RangeSlider,
  DragNumberField,
  PillButton,
} from './components/Primitives';
import { CharacterCast } from './components/CharacterCast';
import { VoiceLibrary } from './components/VoiceLibrary';
import { TypographyPanel } from './components/TypographyPanel';
import { GlobalEffectsPanel } from './components/GlobalEffectsPanel';
import { MusicSelector } from './components/MusicSelector';
import { SfxLibrary } from './components/SfxLibrary';
import { generateSubtitleFromVoiceover } from './utils/SubtitleEngine';
import {
  getContextualSfxForTransition,
  getTransitionSfxProfile,
  playTransitionSfx,
} from './utils/TransitionSfxEngine';

type TabKey = 'cast' | 'vocal' | 'type' | 'render' | 'audio';

interface SidebarEditorProps {
  project: VideoProject;
  activeSlide: Slide | undefined;
  onUpdateProject: (patch: Partial<VideoProject>) => void;
  onUpdateSlide: (patch: Partial<Slide>) => void;
  characters: Character[];
  onAddCharacterPhoto: () => void;
  onAddCharacterVideo: () => void;
  onGenerateCharacter: () => void;
  onRemoveCharacter: (id: string) => void;
  onAnalyzeCharacter: (id: string) => void;
  onAnchorCharacterAllShots: (id: string) => void;
  isAnalyzingChar: boolean;
  isGeneratingChar: boolean;
  voices: AudioReference[];
  selectedVoiceId: string | null;
  onSelectVoice: (id: string | null) => void;
  onImportVoice: (lang: string, accent: string) => void;
  onRecordVoice: (lang: string, accent: string) => void;
  onRemoveVoice: (id: string) => void;
  onAnalyzeVoice: (id: string) => void;
  isAnalyzingVoice: boolean;
  isRecordingVoice: boolean;
  musicTracks: MusicTrack[];
  selectedMusicId: string | null;
  onSelectMusic: (id: string | null) => void;
  onUploadMusic: () => void;
  onRemoveMusic: (id: string) => void;
  onGenerateMusic: (prompt: string, instrumental: boolean) => Promise<void>;
  isGeneratingMusic: boolean;
  musicVolume: number;
  onMusicVolumeChange: (v: number) => void;
  sfxList: SfxItem[];
  onUploadSfx: () => void;
  onRemoveSfx: (id: string) => void;
  globalEffects: GlobalEffects;
  onUpdateGlobalEffects: (e: GlobalEffects) => void;
  onOpenTimelapseModal: () => void;
  onAutoGenerateSubtitles: () => void;
  onApplyTransitionToAll: (transition: TransitionType, duration: number) => void;
  onAutoFlowTransitions: () => void;
  onSyncAllTransitionSfx: () => void;
  onPreviewKinetic: () => void;
  onApplyKineticToAll: (
    entrance: KineticEntranceType,
    exit: KineticExitType,
    duration: number,
  ) => void;
  onAutoFlowKinetic: () => void;
}

const TABS: Array<{ id: TabKey; label: string; icon: string }> = [
  { id: 'cast', label: 'Cast', icon: 'face' },
  { id: 'vocal', label: 'Vocal', icon: 'mic' },
  { id: 'type', label: 'Type', icon: 'title' },
  { id: 'render', label: 'Render', icon: 'tune' },
  { id: 'audio', label: 'Audio', icon: 'music_note' },
];

export const SidebarEditor: React.FC<SidebarEditorProps> = ({
  project,
  activeSlide,
  onUpdateProject,
  onUpdateSlide,
  characters,
  onAddCharacterPhoto,
  onAddCharacterVideo,
  onGenerateCharacter,
  onRemoveCharacter,
  onAnalyzeCharacter,
  onAnchorCharacterAllShots,
  isAnalyzingChar,
  isGeneratingChar,
  voices,
  selectedVoiceId,
  onSelectVoice,
  onImportVoice,
  onRecordVoice,
  onRemoveVoice,
  onAnalyzeVoice,
  isAnalyzingVoice,
  isRecordingVoice,
  musicTracks,
  selectedMusicId,
  onSelectMusic,
  onUploadMusic,
  onRemoveMusic,
  onGenerateMusic,
  isGeneratingMusic,
  musicVolume,
  onMusicVolumeChange,
  sfxList,
  onUploadSfx,
  onRemoveSfx,
  globalEffects,
  onUpdateGlobalEffects,
  onOpenTimelapseModal,
  onAutoGenerateSubtitles,
  onApplyTransitionToAll,
  onAutoFlowTransitions,
  onSyncAllTransitionSfx,
  onPreviewKinetic,
  onApplyKineticToAll,
  onAutoFlowKinetic,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('cast');

  const selectedCastIds = [project.primaryCharacterId, project.secondaryCharacterId].filter(Boolean) as string[];

  const handleToggleCast = (id: string) => {
    if (project.primaryCharacterId === id) {
      onUpdateProject({ primaryCharacterId: undefined });
    } else if (project.secondaryCharacterId === id) {
      onUpdateProject({ secondaryCharacterId: undefined });
    } else if (!project.primaryCharacterId) {
      onUpdateProject({ primaryCharacterId: id, characterConsistencyMode: 'primary' });
    } else {
      onUpdateProject({ secondaryCharacterId: id, characterConsistencyMode: 'both' });
    }
  };

  return (
    <aside className="w-full lg:w-[320px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0d1018] flex flex-col max-h-[44vh] lg:max-h-none">
      {/* Compact Tab Bar */}
      <nav className="grid grid-cols-5 border-b border-white/10 bg-[#0a0d14] shrink-0">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-2.5 flex flex-col items-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer border-b-2 ${
                active
                  ? 'border-indigo-500 text-white bg-white/[0.04]'
                  : 'border-transparent text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto dark-scrollbar p-4 flex flex-col gap-5">
        {activeTab === 'cast' && (
          <>
            {activeSlide && (
              <div className="flex flex-col gap-3 pb-4 border-b border-white/10">
                <TextInput
                  label="Active Shot Title"
                  value={activeSlide.title}
                  onChange={(title) => onUpdateSlide({ title })}
                />
                <TextInput
                  label="Visual Direction Prompt"
                  value={activeSlide.imagePrompt || activeSlide.videoPrompt || ''}
                  onChange={(v) => onUpdateSlide({ imagePrompt: v, videoPrompt: v })}
                  multiline
                  rows={3}
                />
                <DragNumberField
                  label="Shot Duration"
                  value={activeSlide.duration}
                  min={2}
                  max={20}
                  step={1}
                  suffix="s"
                  onChange={(duration) => onUpdateSlide({ duration })}
                />
                {characters.length > 0 && (
                  <FieldDropdown
                    label="Shot Character Anchor"
                    value={activeSlide.characterId || '__project__'}
                    options={[
                      { label: 'Follow Project Lead Lock', value: '__project__' },
                      { label: 'None (Environment Only)', value: '__none__' },
                      ...characters.map((c) => ({ label: `${c.name} (${c.role || 'cast'})`, value: c.id })),
                    ]}
                    onChange={(v) => {
                      if (v === '__project__') {
                        onUpdateSlide({ characterId: undefined, characterConsistencyMode: undefined });
                      } else if (v === '__none__') {
                        onUpdateSlide({ characterId: undefined, characterConsistencyMode: 'none' });
                      } else {
                        onUpdateSlide({ characterId: v, characterConsistencyMode: 'primary' });
                      }
                    }}
                  />
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <SectionLabel>Character Consistency Lock</SectionLabel>
              <SegmentedToggle
                value={project.characterConsistencyMode || 'none'}
                options={[
                  { label: 'Off', value: 'none' },
                  { label: 'Lead', value: 'primary' },
                  { label: 'Dual', value: 'both' },
                ]}
                onChange={(v) => onUpdateProject({ characterConsistencyMode: v as CharacterConsistencyMode })}
              />
              {(() => {
                const leadChar =
                  characters.find((c) => c.id === project.primaryCharacterId) || characters[0];
                if (!leadChar) return null;
                return (
                  <div className="mt-1 p-2.5 rounded-xl bg-[#131724] border border-indigo-400/20 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-zinc-100 truncate">
                        Lead Anchor: {leadChar.name}
                      </span>
                      <span className="font-mono text-[10px] text-indigo-300 shrink-0">
                        {leadChar.traits.length} traits
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-400 leading-relaxed line-clamp-2">
                      {leadChar.traits.join(' · ')}
                    </p>
                    <PillButton
                      variant="secondary"
                      icon="anchor"
                      onClick={() => onAnchorCharacterAllShots(leadChar.id)}
                      className="w-full justify-center !py-1.5 !text-[11px] !border-indigo-500/35 !text-indigo-200 hover:!bg-indigo-500/15"
                    >
                      Anchor {leadChar.name} Across All Shots
                    </PillButton>
                  </div>
                );
              })()}
            </div>

            <div className="flex flex-col gap-2">
              <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                <span>Chain From Previous End Frame</span>
                <input
                  type="checkbox"
                  checked={Boolean(project.chainFromPreviousEndFrame)}
                  onChange={(e) => onUpdateProject({ chainFromPreviousEndFrame: e.target.checked })}
                  className="accent-indigo-500"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                <span>Dynamic Location Variety</span>
                <input
                  type="checkbox"
                  checked={Boolean(project.decoupleEnvironment)}
                  onChange={(e) => onUpdateProject({ decoupleEnvironment: e.target.checked })}
                  className="accent-indigo-500"
                />
              </label>
            </div>

            <CharacterCast
              characters={characters}
              selectedIds={selectedCastIds}
              onToggleSelect={handleToggleCast}
              onAddImage={onAddCharacterPhoto}
              onAddVideo={onAddCharacterVideo}
              onGenerate={onGenerateCharacter}
              onRemove={onRemoveCharacter}
              onAnalyze={onAnalyzeCharacter}
              onAnchorAllShots={onAnchorCharacterAllShots}
              isAnalyzing={isAnalyzingChar}
              isGenerating={isGeneratingChar}
              compact
            />
          </>
        )}

        {activeTab === 'vocal' && (
          <>
            {activeSlide && (
              <div className="flex flex-col gap-3 pb-4 border-b border-white/10">
                <TextInput
                  label="Shot Narration (VO)"
                  value={activeSlide.voiceover || ''}
                  onChange={(voiceover) =>
                    onUpdateSlide({
                      voiceover,
                      subtitle: generateSubtitleFromVoiceover(voiceover),
                    })
                  }
                  placeholder="Enter spoken narrator dialogue..."
                  multiline
                  rows={4}
                />
                <div className="grid grid-cols-2 gap-2">
                  <FieldDropdown
                    label="Voice Gender"
                    value={activeSlide.voiceGender || 'Male'}
                    options={VOCAL_GENDERS}
                    onChange={(v) => onUpdateSlide({ voiceGender: v as VocalGender })}
                  />
                  <FieldDropdown
                    label="Delivery Tone"
                    value={activeSlide.voiceTone || VOICE_TONES[0]}
                    options={VOICE_TONES}
                    onChange={(voiceTone) => onUpdateSlide({ voiceTone })}
                  />
                </div>
              </div>
            )}

            <VoiceLibrary
              voices={voices}
              selectedId={selectedVoiceId}
              onSelect={onSelectVoice}
              onImport={onImportVoice}
              onRecord={onRecordVoice}
              onRemove={onRemoveVoice}
              onAnalyze={onAnalyzeVoice}
              isAnalyzing={isAnalyzingVoice}
              isRecording={isRecordingVoice}
            />
          </>
        )}

        {activeTab === 'type' && (
          <>
            {activeSlide && (
              <div className="pb-4 border-b border-white/10 flex flex-col gap-2">
                <TextInput
                  label="Shot On-Screen Headline"
                  value={activeSlide.onScreenText || ''}
                  onChange={(onScreenText) => onUpdateSlide({ onScreenText })}
                  placeholder="Punchy headline text overlaid on video..."
                />
              </div>
            )}
            <TypographyPanel
              settings={project.subtitleSettings}
              onChange={(subtitleSettings) => onUpdateProject({ subtitleSettings })}
              activeSlide={activeSlide}
              onUpdateActiveSlide={onUpdateSlide}
              onAutoGenerateAll={onAutoGenerateSubtitles}
              onPreviewKinetic={onPreviewKinetic}
              onApplyKineticToAll={onApplyKineticToAll}
              onAutoFlowKinetic={onAutoFlowKinetic}
            />
          </>
        )}

        {activeTab === 'render' && (
          <>
            <div className="p-3 rounded-xl bg-[#141824] border border-white/10 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">Dynamic Timelapse HUD</div>
                <div className="text-[10px] text-zinc-400">
                  {activeSlide?.timelapseEnabled
                    ? `Active: ${activeSlide.timelapseText || activeSlide.timelapseType}`
                    : 'Disabled on current shot'}
                </div>
              </div>
              <PillButton variant="secondary" icon="timelapse" onClick={onOpenTimelapseModal} className="!px-2.5 !py-1.5">
                Configure
              </PillButton>
            </div>

            <div className="flex flex-col gap-1.5">
              <SectionLabel>Frame Aspect Ratio</SectionLabel>
              <SegmentedToggle
                value={project.aspectRatio}
                options={[
                  { label: '16:9', value: '16:9' },
                  { label: '9:16', value: '9:16' },
                  { label: '1:1', value: '1:1' },
                  { label: '4:5', value: '4:5' },
                ]}
                onChange={(v) => onUpdateProject({ aspectRatio: v as AspectRatioType })}
              />
            </div>

            <FieldDropdown
              label="Director Mood Grade"
              value={project.mood}
              options={MOOD_PRESETS.map((m) => ({ label: m.label, value: m.id }))}
              onChange={(v) => onUpdateProject({ mood: v as MoodType })}
            />

            <div className="p-3 rounded-xl bg-[#141824] border border-white/10 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <SectionLabel>Cinematic Transitions</SectionLabel>
                <span className="font-mono text-[10px] text-indigo-300 tabular-nums">
                  {(activeSlide?.transitionDuration ?? project.globalTransitionDuration ?? 0.85).toFixed(2)}s
                </span>
              </div>

              {activeSlide && (
                <FieldDropdown
                  label="Active Shot Incoming Cut"
                  value={activeSlide.transition || project.globalTransition}
                  options={TRANSITIONS.map((t) => ({ label: t.label, value: t.id }))}
                  onChange={(v) => {
                    const nextType = v as TransitionType;
                    const patch: Partial<Slide> = { transition: nextType };
                    if (project.autoTransitionSfx) {
                      patch.sfx = getContextualSfxForTransition(nextType).id;
                      patch.sfxTriggerTime = 0;
                    }
                    onUpdateSlide(patch);
                  }}
                />
              )}

              <FieldDropdown
                label="Default Timeline Transition"
                value={project.globalTransition}
                options={TRANSITIONS.map((t) => ({ label: t.label, value: t.id }))}
                onChange={(v) => onUpdateProject({ globalTransition: v as TransitionType })}
              />

              <RangeSlider
                label="Transition Smoothness"
                value={Math.round(
                  (activeSlide?.transitionDuration ?? project.globalTransitionDuration ?? 0.85) * 100
                )}
                min={25}
                max={180}
                unit="cs"
                onChange={(v) => {
                  const sec = Math.round(v) / 100;
                  onUpdateProject({ globalTransitionDuration: sec });
                  if (activeSlide) onUpdateSlide({ transitionDuration: sec });
                }}
              />

              <label className="flex items-center justify-between gap-2 pt-1 text-xs text-zinc-200 cursor-pointer">
                <span className="truncate">Auto-Assign Contextual SFX</span>
                <input
                  type="checkbox"
                  checked={Boolean(project.autoTransitionSfx)}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    onUpdateProject({ autoTransitionSfx: enabled });
                    if (enabled) onSyncAllTransitionSfx();
                  }}
                  className="accent-indigo-500"
                />
              </label>

              {activeSlide && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0d111c] border border-white/[0.07] text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0 text-zinc-300">
                    <span className="material-symbols-outlined text-[14px] text-amber-300 shrink-0">
                      graphic_eq
                    </span>
                    <span className="truncate">
                      {
                        getTransitionSfxProfile(
                          activeSlide.sfx,
                          project.autoTransitionSfx
                            ? ((activeSlide.transition || project.globalTransition) as TransitionType)
                            : undefined
                        ).shortLabel
                      }
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const sfx = getTransitionSfxProfile(
                        activeSlide.sfx,
                        (activeSlide.transition || project.globalTransition) as TransitionType
                      );
                      if (sfx.id !== 'none') {
                        playTransitionSfx(
                          sfx.id,
                          activeSlide.transitionDuration ?? project.globalTransitionDuration ?? 0.85,
                          0.7
                        );
                      }
                    }}
                    className="text-[10px] font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Audition
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <PillButton
                  variant="secondary"
                  icon="done_all"
                  onClick={() =>
                    onApplyTransitionToAll(
                      (activeSlide?.transition || project.globalTransition) as TransitionType,
                      activeSlide?.transitionDuration ?? project.globalTransitionDuration ?? 0.85
                    )
                  }
                  className="!px-2 !py-1.5 justify-center"
                >
                  All Cuts
                </PillButton>
                <PillButton
                  variant="secondary"
                  icon="movie_filter"
                  onClick={onAutoFlowTransitions}
                  className="!px-2 !py-1.5 justify-center !border-indigo-500/35 !text-indigo-200"
                >
                  Auto-Flow
                </PillButton>
              </div>

              <PillButton
                variant="secondary"
                icon="graphic_eq"
                onClick={onSyncAllTransitionSfx}
                className="w-full justify-center !py-1.5 !border-amber-500/30 !text-amber-200 hover:!bg-amber-500/15"
              >
                Sync Contextual SFX to All Cuts
              </PillButton>
            </div>

            <FieldDropdown
              label="Production Engine"
              value={project.productionModel}
              options={MASTER_MODELS}
              onChange={(productionModel) => onUpdateProject({ productionModel })}
            />

            <div className="flex flex-col gap-2 py-2 border-y border-white/10">
              <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                <span>Anamorphic Letterbox Bars</span>
                <input
                  type="checkbox"
                  checked={project.showLetterbox}
                  onChange={(e) => onUpdateProject({ showLetterbox: e.target.checked })}
                  className="accent-indigo-500"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                <span>35mm Film Grain Texture</span>
                <input
                  type="checkbox"
                  checked={project.showFilmGrain}
                  onChange={(e) => onUpdateProject({ showFilmGrain: e.target.checked })}
                  className="accent-indigo-500"
                />
              </label>
            </div>

            <GlobalEffectsPanel
              effects={globalEffects}
              sfxList={sfxList}
              onChange={(next) => {
                onUpdateGlobalEffects(next);
                onUpdateProject({ globalVfx: next.masterVfx });
              }}
            />
          </>
        )}

        {activeTab === 'audio' && (
          <>
            <RangeSlider
              label="Soundtrack Mixer Level"
              value={Math.round(musicVolume * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onMusicVolumeChange(v / 100)}
            />
            <MusicSelector
              tracks={musicTracks}
              selectedId={selectedMusicId}
              onSelect={onSelectMusic}
              onUpload={onUploadMusic}
              onRemove={onRemoveMusic}
              onGenerateMusic={onGenerateMusic}
              isGenerating={isGeneratingMusic}
            />
            <div className="pt-4 border-t border-white/10">
              <SfxLibrary sfxList={sfxList} onUpload={onUploadSfx} onRemove={onRemoveSfx} />
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
