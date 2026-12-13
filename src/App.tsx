import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Flow, synthesizeProceduralWavBase64 } from 'flow-sdk';
import {
  VideoProject,
  Slide,
  StudioMode,
  Character,
  AudioReference,
  MusicTrack,
  SfxItem,
  HistoryItem,
  GlobalEffects,
  TimelapseType,
  ScriptScene,
  TransitionType,
  KineticEntranceType,
  KineticExitType,
} from './types';
import {
  STUDIO_BACKDROPS,
  STOCK_MUSIC_LIBRARY,
  MASTER_MODELS,
  snapDuration,
} from './constants';
import { useFlowState } from './hooks/useFlowState';
import { extractAndUploadLastFrame } from './utils/VideoFrameExtractor';
import {
  generateSubtitleFromVoiceover,
  syncSlidesSubtitlesFromVoiceover,
} from './utils/SubtitleEngine';
import { withBasePath } from './utils/basePath';
import {
  CINEMATIC_TRANSITION_SEQUENCE,
  DEFAULT_TRANSITION_DURATION,
  DEFAULT_TRANSITION_TYPE,
  getTransitionMeta,
} from './utils/TransitionEngine';
import {
  assignContextualSfxToSlides,
  getContextualSfxForTransition,
} from './utils/TransitionSfxEngine';
import {
  assignKineticPresetsToSlides,
  getFlowKineticPresetForIndex,
} from './utils/KineticTypographyEngine';
import {
  buildCharacterContinuityPrefix,
  DEFAULT_RECURRING_CHARACTERS,
  MARA_VANCE_ID,
  resolveAnchoredCharactersForSlide,
} from './utils/CharacterContinuity';

import { WelcomeScreen, StoryboardLaunchPreset } from './components/WelcomeScreen';
import { CanvasPlayer, TransitionPreviewRequest } from './components/CanvasPlayer';
import { AdvancedTimeline } from './components/AdvancedTimeline';
import { SidebarEditor } from './SidebarEditor';
import { StoryboardStudio } from './StoryboardStudio';
import { BatchProductionModal } from './components/BatchProductionModal';
import { ExportModal } from './components/ExportModal';
import { TimelapseModal } from './components/TimelapseModal';
import { GoogleFlowModal } from './components/GoogleFlowModal';
import { AgentConnectorsHub } from './components/AgentConnectorsHub';
import { OnboardingOverlay } from './components/OnboardingOverlay';
import { NotificationToast } from './components/NotificationToast';
import { HistoryPanel } from './components/HistoryPanel';
import { PillButton } from './components/Primitives';

import { CameraRecorder } from './components/CameraRecorder';
import { CharacterStudio } from './components/CharacterStudio';
import { StockStudio } from './components/StockStudio';
import { HookStudio } from './components/HookStudio';
import { UploadStudio } from './components/UploadStudio';
import { VoiceoverStudio } from './components/VoiceoverStudio';
import { ViralBrollStudio } from './components/ViralBrollStudio';
import { ReplicateStudio } from './components/ReplicateStudio';

const DEFAULT_PROJECT: VideoProject = {
  title: 'VidCine Director Cut',
  soundtrack: 'none',
  accentFont: 'Plus Jakarta Sans',
  stylePreset: 'Cinematic Realistic',
  aspectRatio: '16:9',
  targetPlatform: 'YouTube',
  isUploadedVideoProject: false,
  autoSyncDurations: true,
  globalVfx: 'none',
  globalTransition: DEFAULT_TRANSITION_TYPE,
  globalTransitionDuration: DEFAULT_TRANSITION_DURATION,
  autoTransitionSfx: true,
  mood: 'Cinematic',
  productionModel: MASTER_MODELS[0],
  showFilmGrain: false,
  showLetterbox: true,
  characterConsistencyMode: 'primary',
  primaryCharacterId: MARA_VANCE_ID,
  subtitleSettings: {
    enabled: true,
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 22,
    fontColor: '#ffffff',
    alignment: 'center',
    verticalMargin: 10,
    viralPreset: 'bold_impact',
  },
  slides: [
    {
      id: 'init_shot_1',
      title: 'Opening Soundstage',
      imageSrc: STUDIO_BACKDROPS[0].url,
      imagePrompt: 'Anamorphic establishing shot of Mara Vance walking across a dark film soundstage with warm tungsten beams',
      videoPrompt: 'Anamorphic establishing shot of Mara Vance walking across a dark film soundstage with warm tungsten beams',
      duration: 6,
      voiceover: 'Every unforgettable story begins with a single intentional frame.',
      subtitle: 'Every unforgettable story begins with a single intentional frame.',
      onScreenText: 'EVERY FRAME COUNTS',
      onScreenTextAnimation: 'slide-up',
      onScreenTextExitAnimation: 'slide-down',
      onScreenTextKineticDuration: 0.55,
      onScreenTextStart: 0.1,
      onScreenTextEnd: 5.9,
      characterId: MARA_VANCE_ID,
      characterConsistencyMode: 'primary',
      filter: 'none',
      transition: 'dissolve',
      transitionDuration: 0.85,
      sfx: 'none',
      sfxTriggerTime: 0,
    },
    {
      id: 'init_shot_2',
      title: 'Midnight Horizon',
      imageSrc: STUDIO_BACKDROPS[3].url,
      imagePrompt: 'Medium tracking shot of Mara Vance on a rain-slicked midnight avenue illuminated by amber and cyan cinema reflections',
      videoPrompt: 'Medium tracking shot of Mara Vance on a rain-slicked midnight avenue illuminated by amber and cyan cinema reflections',
      duration: 6,
      voiceover: 'Build tension through pacing, contrast, and seamless visual continuity.',
      subtitle: 'Build tension through pacing, contrast, and seamless visual continuity.',
      onScreenText: 'MASTER THE RHYTHM',
      onScreenTextAnimation: 'mask-reveal',
      onScreenTextExitAnimation: 'mask-collapse',
      onScreenTextKineticDuration: 0.6,
      onScreenTextStart: 0.1,
      onScreenTextEnd: 5.9,
      characterId: MARA_VANCE_ID,
      characterConsistencyMode: 'primary',
      filter: 'none',
      transition: 'light_leak',
      transitionDuration: 0.85,
      sfx: 'celluloid_film_burn',
      sfxTriggerTime: 0,
    },
  ],
};

export default function App() {
  const [view, setView] = useState<'welcome' | 'editor'>('welcome');
  const [studioMode, setStudioMode] = useState<StudioMode | null>(null);
  const [pendingStyle, setPendingStyle] = useState<string | undefined>(undefined);
  const [pendingPrompt, setPendingPrompt] = useState<string>('');
  const [pendingStoryboardPreset, setPendingStoryboardPreset] = useState<StoryboardLaunchPreset | undefined>(undefined);

  const isProjectValid = (raw: unknown): raw is VideoProject =>
    Boolean(raw && typeof raw === 'object' && Array.isArray((raw as VideoProject).slides));
  const isArrayValid = <T,>(raw: unknown): raw is T[] => Array.isArray(raw);

  const [project, setProject] = useFlowState<VideoProject>('vidcine_active_project', DEFAULT_PROJECT, isProjectValid);
  const [characters, setCharacters] = useFlowState<Character[]>(
    'vidcine_characters',
    DEFAULT_RECURRING_CHARACTERS,
    isArrayValid<Character>,
  );
  const [voices, setVoices] = useFlowState<AudioReference[]>('vidcine_voices', [], isArrayValid<AudioReference>);
  const [customMusic, setCustomMusic] = useFlowState<MusicTrack[]>('vidcine_music', [], isArrayValid<MusicTrack>);
  const [sfxList, setSfxList] = useFlowState<SfxItem[]>('vidcine_sfx', [], isArrayValid<SfxItem>);
  const [history, setHistory] = useFlowState<HistoryItem[]>('vidcine_history', [], isArrayValid<HistoryItem>);
  const [showVault, setShowVault] = useState(false);
  const [showGoogleFlowModal, setShowGoogleFlowModal] = useState(false);
  const [showAgentHub, setShowAgentHub] = useState(false);
  const [transitionPreviewRequest, setTransitionPreviewRequest] =
    useState<TransitionPreviewRequest | null>(null);
  const [kineticPreviewNonce, setKineticPreviewNonce] = useState(0);
  const [mcpBridgeConnected, setMcpBridgeConnected] = useState(false);
  const skipNextSyncRef = useRef(false);
  const projectRef = useRef(project);
  projectRef.current = project;

  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null);
  const [selectedMusicId, setSelectedMusicId] = useState<string | null>(null);
  const [musicVolume, setMusicVolume] = useState(0.45);
  const [globalEffects, setGlobalEffects] = useState<GlobalEffects>({
    masterVfx: 'none',
    ambientSfxId: null,
    ambientVolume: 0.3,
  });

  const [isQuickGenerating, setIsQuickGenerating] = useState(false);
  const [regeneratingIdx, setRegeneratingIdx] = useState<number | null>(null);
  const [isAnalyzingChar, setIsAnalyzingChar] = useState(false);
  const [isGeneratingChar, setIsGeneratingChar] = useState(false);
  const [isAnalyzingVoice, setIsAnalyzingVoice] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isGeneratingMusic, setIsGeneratingMusic] = useState(false);

  // Batch modal state
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [batchStep, setBatchStep] = useState('');
  const [batchCompleted, setBatchCompleted] = useState(0);
  const [batchResults, setBatchResults] = useState<HistoryItem[]>([]);
  const [batchComplete, setBatchComplete] = useState(false);
  const batchAbortRef = useRef(false);

  // Overlays & Toasts
  const [showExportModal, setShowExportModal] = useState(false);
  const [showTimelapseModal, setShowTimelapseModal] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'info' | 'success' | 'error' } | null>(null);

  const notify = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, type });
    window.setTimeout(() => setToast((cur) => (cur?.message === message ? null : cur)), 4200);
  }, []);

  const allMusicTracks = [...STOCK_MUSIC_LIBRARY, ...customMusic];
  const activeSlide = project.slides[activeSlideIndex] || project.slides[0];

  const updateProject = useCallback(
    (patch: Partial<VideoProject>) => {
      setProject((prev) => ({ ...prev, ...patch }));
    },
    [setProject],
  );

  const updateActiveSlide = useCallback(
    (patch: Partial<Slide>) => {
      setProject((prev) => ({
        ...prev,
        slides: prev.slides.map((s, idx) => (idx === activeSlideIndex ? { ...s, ...patch } : s)),
      }));
    },
    [activeSlideIndex, setProject],
  );

  const handleAutoGenerateSubtitles = useCallback(() => {
    const syncedCount = project.slides.reduce(
      (count, slide) => (generateSubtitleFromVoiceover(slide.voiceover) ? count + 1 : count),
      0,
    );
    setProject((prev) => ({
      ...prev,
      subtitleSettings: {
        ...prev.subtitleSettings,
        enabled: true,
      },
      slides: syncSlidesSubtitlesFromVoiceover(prev.slides, true),
    }));
    if (syncedCount > 0) {
      notify(
        `Generated timed voiceover subtitles for ${syncedCount} shot${syncedCount === 1 ? '' : 's'}.`,
        'success',
      );
    } else {
      notify('Add narration in the Vocal tab to auto-generate subtitles from voiceover.', 'info');
    }
  }, [project.slides, setProject, notify]);

  // Sync active project state to the MCP workspace store so connected external agents always see current beats
  useEffect(() => {
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      fetch(withBasePath('/api/workspace/active'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'active_workspace',
          title: project.title,
          aspectRatio: project.aspectRatio,
          stylePreset: project.stylePreset,
          mood: project.mood,
          subtitleSettings: project.subtitleSettings,
          beats: project.slides.map((s) => ({
            id: s.id,
            title: s.title,
            location: s.location,
            prompt: s.videoPrompt || s.imagePrompt || s.title,
            voiceover: s.voiceover,
            subtitle: s.subtitle,
            onScreenText: s.onScreenText,
            cameraAngle: s.cameraAngle,
            lighting: s.lighting,
            duration: s.duration,
            visualStyle: s.visualStyle || project.stylePreset,
            status: s.mediaId || s.imageSrc ? 'done' : 'idle',
            mediaId: s.mediaId,
            hasMedia: Boolean(s.mediaId || s.imageSrc),
            hideSubtitle: Boolean(s.hideSubtitle),
          })),
        }),
      }).catch(() => {});
    }, 550);
    return () => window.clearTimeout(timer);
  }, [project]);

  // Subscribe to real-time MCP workspace events (external agent storyboard edits & render requests)
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource(withBasePath('/api/workspace/events'));

    const mapWorkspaceToProject = (sb: any, current: VideoProject): VideoProject => {
      const existingById = new Map(current.slides.map((s) => [s.id, s]));
      const nextSlides: Slide[] = (Array.isArray(sb.beats) ? sb.beats : []).map((b: any, idx: number) => {
        const prevSlide = existingById.get(b.id);
        const vo = String(b.voiceover || '');
        const kineticPreset = getFlowKineticPresetForIndex(idx);
        const dur = snapDuration(Number(b.duration) || 6);
        return {
          id: b.id || crypto.randomUUID(),
          title: String(b.title || `Shot ${idx + 1}`),
          location: b.location,
          mediaId: prevSlide?.mediaId || b.mediaId,
          imageSrc: prevSlide?.imageSrc || STUDIO_BACKDROPS[idx % STUDIO_BACKDROPS.length].url,
          imagePrompt: String(b.prompt || prevSlide?.imagePrompt || ''),
          videoPrompt: String(b.prompt || prevSlide?.videoPrompt || ''),
          duration: dur,
          voiceover: vo,
          subtitle: generateSubtitleFromVoiceover(b.subtitle || vo),
          onScreenText: b.onScreenText,
          onScreenTextAnimation: prevSlide?.onScreenTextAnimation || kineticPreset.entrance,
          onScreenTextExitAnimation: prevSlide?.onScreenTextExitAnimation || kineticPreset.exit,
          onScreenTextKineticDuration:
            prevSlide?.onScreenTextKineticDuration || kineticPreset.duration,
          onScreenTextStart: prevSlide?.onScreenTextStart ?? 0.1,
          onScreenTextEnd: prevSlide?.onScreenTextEnd ?? Number(Math.max(1.2, dur - 0.1).toFixed(2)),
          cameraAngle: b.cameraAngle,
          lighting: b.lighting,
          visualStyle: b.visualStyle || sb.stylePreset || current.stylePreset,
          hideSubtitle: Boolean(b.hideSubtitle),
          filter: prevSlide?.filter || 'none',
          transition:
            prevSlide?.transition ||
            CINEMATIC_TRANSITION_SEQUENCE[idx % CINEMATIC_TRANSITION_SEQUENCE.length],
          transitionDuration: prevSlide?.transitionDuration || DEFAULT_TRANSITION_DURATION,
          sfx:
            prevSlide?.sfx && prevSlide.sfx !== 'none'
              ? prevSlide.sfx
              : idx === 0
                ? 'none'
                : getContextualSfxForTransition(
                    prevSlide?.transition ||
                      CINEMATIC_TRANSITION_SEQUENCE[idx % CINEMATIC_TRANSITION_SEQUENCE.length],
                  ).id,
          sfxTriggerTime: prevSlide?.sfxTriggerTime || 0,
        };
      });

      return {
        ...current,
        title: sb.title || current.title,
        aspectRatio: sb.aspectRatio || current.aspectRatio,
        stylePreset: sb.stylePreset || current.stylePreset,
        mood: sb.mood || current.mood,
        subtitleSettings: sb.subtitleSettings
          ? { ...current.subtitleSettings, ...sb.subtitleSettings }
          : current.subtitleSettings,
        slides: nextSlides.length > 0 ? nextSlides : current.slides,
      };
    };

    es.addEventListener('connected', () => {
      setMcpBridgeConnected(true);
    });

    es.addEventListener('storyboard.updated', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data);
        if (!payload?.storyboard) return;
        skipNextSyncRef.current = true;
        setProject((prev) => mapWorkspaceToProject(payload.storyboard, prev));
        setActiveSlideIndex(0);
        notify(
          `${payload.tokenName || 'External Agent'} synced "${payload.storyboard.title}" (${payload.storyboard.beats?.length || 0} beats).`,
          'success',
        );
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener('render.requested', async (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data);
        const job = payload?.job;
        const sb = payload?.storyboard;
        if (!job?.jobId || !sb) return;

        skipNextSyncRef.current = true;
        const targetProject = mapWorkspaceToProject(sb, projectRef.current);
        setProject(targetProject);
        setView('editor');

        const beatSet = new Set<string>(Array.isArray(job.beatIds) ? job.beatIds : []);
        const targetIndices = targetProject.slides
          .map((s, idx) => (beatSet.size === 0 || beatSet.has(s.id) ? idx : -1))
          .filter((idx) => idx >= 0);

        notify(
          `Rendering ${targetIndices.length} shot${targetIndices.length === 1 ? '' : 's'} requested by ${job.tokenName || job.requestedByAgent}...`,
          'info',
        );

        await fetch(withBasePath(`/api/workspace/jobs/${encodeURIComponent(job.jobId)}`), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'rendering',
            progress: 5,
            completedCount: 0,
            summary: `Rendering ${targetIndices.length} beat(s) with synced voiceover subtitles...`,
          }),
        }).catch(() => {});

        const updatedSlides = [...targetProject.slides];
        let completed = 0;

        for (const slideIdx of targetIndices) {
          const slide = updatedSlides[slideIdx];
          if (!slide) continue;
          try {
            const prompt = `${slide.videoPrompt || slide.imagePrompt || slide.title}. Mood: ${targetProject.mood}.`;
            const vid = await Flow.generate.video({
              prompt,
              aspectRatio: targetProject.aspectRatio,
              durationSeconds: slide.duration,
            });
            const autoSub = generateSubtitleFromVoiceover(slide.voiceover);
            updatedSlides[slideIdx] = {
              ...slide,
              mediaId: vid.mediaId,
              imageSrc: `data:${vid.mimeType};base64,${vid.base64}`,
              subtitle: slide.subtitle?.trim() ? slide.subtitle : autoSub,
            };
            completed += 1;
            const pct = Math.round((completed / Math.max(1, targetIndices.length)) * 100);
            skipNextSyncRef.current = true;
            setProject((prev) => ({
              ...prev,
              subtitleSettings: job.subtitleOverlayEnabled
                ? { ...prev.subtitleSettings, enabled: true }
                : prev.subtitleSettings,
              slides: [...updatedSlides],
            }));
            await fetch(withBasePath(`/api/workspace/jobs/${encodeURIComponent(job.jobId)}`), {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                status: completed === targetIndices.length ? 'completed' : 'rendering',
                progress: pct,
                completedCount: completed,
                summary:
                  completed === targetIndices.length
                    ? `Rendered ${completed} video beat(s) with voiceover subtitles overlaid.`
                    : `Rendered ${completed} of ${targetIndices.length} beats...`,
              }),
            }).catch(() => {});
          } catch {
            // continue remaining beats
          }
        }

        if (completed < targetIndices.length) {
          await fetch(withBasePath(`/api/workspace/jobs/${encodeURIComponent(job.jobId)}`), {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              status: completed > 0 ? 'completed' : 'failed',
              progress: 100,
              completedCount: completed,
              summary: `Completed ${completed} of ${targetIndices.length} requested beat(s).`,
            }),
          }).catch(() => {});
        }
        notify(`Agent render job completed (${completed}/${targetIndices.length} beats).`, 'success');
      } catch {
        // ignore parse errors
      }
    });

    es.onerror = () => {
      setMcpBridgeConnected(false);
    };

    return () => {
      es.close();
      setMcpBridgeConnected(false);
    };
  }, [setProject, notify]);

  // Quick Director Plan from Welcome Screen
  const handleQuickGenerate = async (prompt: string) => {
    setIsQuickGenerating(true);
    try {
      const { text } = await Flow.generate.text(
        `Create a 4-shot cinematic video plan for: "${prompt}".
Return ONLY a valid JSON array of 4 objects with keys: title, prompt (visual direction), voiceover, onScreenText, duration (4, 6, or 8).`,
        { thinkingLevel: 'medium' },
      );
      const match = text.match(/\[[\s\S]*\]/);
      const parsed = match ? JSON.parse(match[0]) : [];
      const fallbackSlides: Slide[] = (
        Array.isArray(parsed) && parsed.length > 0
          ? parsed
          : [
              { title: 'Opening Hook', prompt, voiceover: prompt, onScreenText: 'WATCH THIS', duration: 6 },
              { title: 'Visual Reveal', prompt: `${prompt}, dramatic golden hour reveal`, voiceover: 'See the full picture unfold.', onScreenText: 'THE REVEAL', duration: 6 },
            ]
      ).map((item: any, idx: number) => {
        const dur = snapDuration(Number(item.duration) || 6);
        const kineticPreset = getFlowKineticPresetForIndex(idx);
        return {
          id: crypto.randomUUID(),
          title: String(item.title || `Shot ${idx + 1}`),
          imageSrc: STUDIO_BACKDROPS[idx % STUDIO_BACKDROPS.length].url,
          imagePrompt: String(item.prompt || prompt),
          videoPrompt: String(item.prompt || prompt),
          duration: dur,
          voiceover: String(item.voiceover || ''),
          subtitle: generateSubtitleFromVoiceover(String(item.voiceover || '')),
          onScreenText: String(item.onScreenText || ''),
          onScreenTextAnimation: kineticPreset.entrance,
          onScreenTextExitAnimation: kineticPreset.exit,
          onScreenTextKineticDuration: kineticPreset.duration,
          onScreenTextStart: 0.1,
          onScreenTextEnd: Number(Math.max(1.2, dur - 0.1).toFixed(2)),
          filter: 'none',
          transition: CINEMATIC_TRANSITION_SEQUENCE[idx % CINEMATIC_TRANSITION_SEQUENCE.length],
          transitionDuration: DEFAULT_TRANSITION_DURATION,
          sfx:
            idx === 0
              ? 'none'
              : getContextualSfxForTransition(
                  CINEMATIC_TRANSITION_SEQUENCE[idx % CINEMATIC_TRANSITION_SEQUENCE.length],
                ).id,
          sfxTriggerTime: 0,
        };
      });

      setProject({
        ...DEFAULT_PROJECT,
        title: prompt.slice(0, 42),
        slides: fallbackSlides,
      });
      setActiveSlideIndex(0);
      setView('editor');
      notify('Director plan generated. Click Batch Produce to render motion clips.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Failed to generate plan.', 'error');
    } finally {
      setIsQuickGenerating(false);
    }
  };

  // Single Slide Regeneration
  const handleRegenerateSlide = async (idx: number) => {
    const slide = project.slides[idx];
    if (!slide) return;
    setRegeneratingIdx(idx);
    try {
      const anchoredChars = resolveAnchoredCharactersForSlide(slide, project, characters);
      const charPrefix = buildCharacterContinuityPrefix(anchoredChars);
      const refMediaIds = anchoredChars
        .map((c) => c.mediaId)
        .filter((id): id is string => Boolean(id));
      const prompt = `${charPrefix}${slide.videoPrompt || slide.imagePrompt || slide.title}. Mood: ${project.mood}. ${slide.onScreenText ? `Bake text: "${slide.onScreenText}"` : ''}`;
      const vid = await Flow.generate.video({
        prompt,
        aspectRatio: project.aspectRatio,
        durationSeconds: slide.duration,
        referenceImageMediaIds: refMediaIds.length > 0 ? refMediaIds : undefined,
      });

      const dataUrl = `data:${vid.mimeType};base64,${vid.base64}`;
      setProject((prev) => ({
        ...prev,
        slides: prev.slides.map((s, i) => {
          if (i !== idx) return s;
          const autoSub = generateSubtitleFromVoiceover(s.voiceover);
          return {
            ...s,
            mediaId: vid.mediaId,
            imageSrc: dataUrl,
            subtitle: s.subtitle?.trim() ? s.subtitle : autoSub,
          };
        }),
      }));
      setHistory((prev) => [
        {
          id: crypto.randomUUID(),
          name: slide.title,
          mediaId: vid.mediaId,
          base64: '',
          mimeType: vid.mimeType,
          type: vid.type === 'video' ? 'video' : 'image',
          prompt,
          mode: 'regen',
          duration: slide.duration,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 29),
      ]);
      notify(`Rendered fresh clip for "${slide.title}"`, 'success');
    } catch (err: any) {
      notify(err?.message || 'Shot regeneration failed.', 'error');
    } finally {
      setRegeneratingIdx(null);
    }
  };

  // Batch Produce All Timeline Slides
  const handleBatchProduceTimeline = async () => {
    if (project.slides.length === 0) return;
    batchAbortRef.current = false;
    setBatchOpen(true);
    setBatchComplete(false);
    setBatchProgress(0);
    setBatchCompleted(0);
    setBatchResults([]);

    const updatedSlides = [...project.slides];
    const results: HistoryItem[] = [];
    let lastFrameMediaId: string | undefined;

    for (let i = 0; i < updatedSlides.length; i++) {
      if (batchAbortRef.current) break;
      const slide = updatedSlides[i];
      setBatchStep(`Synthesizing shot ${i + 1} of ${updatedSlides.length}: ${slide.title}...`);

      const anchoredChars = resolveAnchoredCharactersForSlide(slide, project, characters);
      const charPrefix = buildCharacterContinuityPrefix(anchoredChars);
      const refMediaIds = anchoredChars
        .map((c) => c.mediaId)
        .filter((id): id is string => Boolean(id));
      const prompt = `${charPrefix}${slide.videoPrompt || slide.imagePrompt || slide.title}. Mood: ${project.mood}. ${slide.onScreenText ? `Bake text: "${slide.onScreenText}"` : ''}`;

      try {
        const vid = await Flow.generate.video({
          prompt,
          aspectRatio: project.aspectRatio,
          durationSeconds: slide.duration,
          firstFrameImageMediaId: project.chainFromPreviousEndFrame ? lastFrameMediaId : undefined,
          referenceImageMediaIds: refMediaIds.length > 0 ? refMediaIds : undefined,
        });

        const autoSub = generateSubtitleFromVoiceover(slide.voiceover);
        updatedSlides[i] = {
          ...slide,
          mediaId: vid.mediaId,
          imageSrc: `data:${vid.mimeType};base64,${vid.base64}`,
          subtitle: slide.subtitle?.trim() ? slide.subtitle : autoSub,
        };

        const hItem: HistoryItem = {
          id: crypto.randomUUID(),
          name: slide.title,
          mediaId: vid.mediaId,
          base64: vid.base64,
          mimeType: vid.mimeType,
          type: vid.type === 'video' ? 'video' : 'image',
          prompt,
          mode: 'batch',
          duration: slide.duration,
          timestamp: Date.now(),
        };
        results.push(hItem);
        setBatchResults([...results]);

        if (project.chainFromPreviousEndFrame && vid.type === 'video') {
          const frame = await extractAndUploadLastFrame(vid.base64, vid.mimeType);
          if (frame?.mediaId) lastFrameMediaId = frame.mediaId;
        }
      } catch {
        // continue with remaining slides
      }

      setBatchCompleted(i + 1);
      setBatchProgress(Math.round(((i + 1) / updatedSlides.length) * 100));
    }

    setProject((prev) => ({ ...prev, slides: updatedSlides }));
    setBatchStep(batchAbortRef.current ? 'Pipeline aborted.' : 'All shots rendered and synced.');
    setBatchComplete(true);
  };

  // Cast helpers
  const handleAddCharacterMedia = async (filter: 'image' | 'video') => {
    try {
      const media = await Flow.media.select({ filter });
      const newChar: Character = {
        id: crypto.randomUUID(),
        name: media.name.replace(/\.[^.]+$/, '') || 'Cast Actor',
        mediaId: media.mediaId,
        base64: media.base64,
        mimeType: media.mimeType,
        type: filter,
        traits: ['Studio Continuity'],
        role: characters.length === 0 ? 'primary' : 'secondary',
      };
      setCharacters((prev) => [...prev, newChar]);
      notify(`Added "${newChar.name}" to cast roster.`, 'success');
    } catch {
      // canceled
    }
  };

  const handleGenerateCharacter = async () => {
    setIsGeneratingChar(true);
    try {
      const img = await Flow.generate.image({
        prompt: 'Editorial 35mm portrait of a charismatic documentary host in warm tungsten key light',
        aspectRatio: '1:1',
      });
      const newChar: Character = {
        id: crypto.randomUUID(),
        name: `Actor ${characters.length + 1}`,
        mediaId: img.mediaId,
        base64: img.base64,
        mimeType: img.mimeType,
        type: 'image',
        traits: ['Warm Key Light', '35mm Portrait'],
        role: characters.length === 0 ? 'primary' : 'secondary',
      };
      setCharacters((prev) => [...prev, newChar]);
      notify('Generated AI cast portrait.', 'success');
    } finally {
      setIsGeneratingChar(false);
    }
  };

  const handleAnalyzeCharacter = async (id: string) => {
    const target = characters.find((c) => c.id === id);
    if (!target) return;
    setIsAnalyzingChar(true);
    try {
      const { text } = await Flow.generate.text(
        `List 4 concise visual consistency traits separated by commas for cast member "${target.name}".`,
        { thinkingLevel: 'low' },
      );
      const traits = text.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 4);
      if (traits.length > 0) {
        setCharacters((prev) => prev.map((c) => (c.id === id ? { ...c, traits } : c)));
      }
    } finally {
      setIsAnalyzingChar(false);
    }
  };

  // Voice helpers
  const handleImportVoice = async (language: string, accent: string) => {
    try {
      const media = await Flow.media.select({ filter: 'audio' });
      setVoices((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          name: media.name.replace(/\.[^.]+$/, ''),
          mediaId: media.mediaId,
          base64: media.base64,
          mimeType: media.mimeType,
          language,
          accent,
        },
      ]);
      notify('Voice sample imported.', 'success');
    } catch {
      // canceled
    }
  };

  const handleRecordVoice = async (language: string, accent: string) => {
    setIsRecordingVoice(true);
    try {
      const rec = await Flow.microphone.record({ durationMs: 4000 });
      const uploaded = await Flow.upload({
        base64: rec.base64,
        mimeType: rec.mimeType,
        name: `Voice_Sample_${Date.now()}.webm`,
      });
      setVoices((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          name: `Mic Sample ${prev.length + 1}`,
          mediaId: uploaded.mediaId,
          base64: rec.base64,
          mimeType: rec.mimeType,
          language,
          accent,
        },
      ]);
      notify('4-second voice reference recorded.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Microphone access unavailable.', 'error');
    } finally {
      setIsRecordingVoice(false);
    }
  };

  const handleAnalyzeVoice = async (id: string) => {
    const target = voices.find((v) => v.id === id);
    if (!target) return;
    setIsAnalyzingVoice(true);
    try {
      const { text } = await Flow.generate.text(
        `Write a 1-sentence vocal timbre and pacing description for a ${target.language} (${target.accent}) narrator named "${target.name}".`,
        { thinkingLevel: 'low' },
      );
      setVoices((prev) => prev.map((v) => (v.id === id ? { ...v, toneDescription: text.trim() } : v)));
    } finally {
      setIsAnalyzingVoice(false);
    }
  };

  // Music & SFX helpers
  const handleUploadMusic = async () => {
    try {
      const media = await Flow.media.select({ filter: 'audio' });
      const track: MusicTrack = {
        id: crypto.randomUUID(),
        name: media.name.replace(/\.[^.]+$/, ''),
        artist: 'Imported Audio',
        base64: media.base64,
        mimeType: media.mimeType,
        isInstrumental: true,
      };
      setCustomMusic((prev) => [track, ...prev]);
      setSelectedMusicId(track.id);
      notify(`Loaded soundtrack "${track.name}".`, 'success');
    } catch {
      // canceled
    }
  };

  const handleGenerateMusic = async (prompt: string, instrumental: boolean) => {
    setIsGeneratingMusic(true);
    try {
      const wavBase64 = synthesizeProceduralWavBase64(prompt, 8, instrumental);
      const track: MusicTrack = {
        id: crypto.randomUUID(),
        name: prompt.slice(0, 28),
        artist: 'VidCine Synth',
        base64: wavBase64,
        mimeType: 'audio/wav',
        isInstrumental: instrumental,
      };
      setCustomMusic((prev) => [track, ...prev]);
      setSelectedMusicId(track.id);
      notify(`Composed "${track.name}" studio score.`, 'success');
    } finally {
      setIsGeneratingMusic(false);
    }
  };

  const handleUploadSfx = async () => {
    try {
      const media = await Flow.media.select({ filter: 'audio' });
      setSfxList((prev) => [
        { id: crypto.randomUUID(), name: media.name.replace(/\.[^.]+$/, ''), base64: media.base64, mimeType: media.mimeType },
        ...prev,
      ]);
      notify('SFX clip added to vault.', 'success');
    } catch {
      // canceled
    }
  };

  // Insert asset helper from studios
  const insertAssetAsSlide = (item: HistoryItem, prepend = false) => {
    const dur = item.duration || 6;
    const kineticPreset = getFlowKineticPresetForIndex(prepend ? 0 : project.slides.length);
    const newSlide: Slide = {
      id: crypto.randomUUID(),
      title: item.name,
      mediaId: item.mediaId,
      imageSrc: item.base64 ? `data:${item.mimeType};base64,${item.base64}` : undefined,
      imagePrompt: item.prompt,
      videoPrompt: item.prompt,
      duration: dur,
      voiceover: '',
      subtitle: item.onScreenText || '',
      onScreenText: item.onScreenText,
      onScreenTextAnimation: kineticPreset.entrance,
      onScreenTextExitAnimation: kineticPreset.exit,
      onScreenTextKineticDuration: kineticPreset.duration,
      onScreenTextStart: 0.1,
      onScreenTextEnd: Number(Math.max(1.2, dur - 0.1).toFixed(2)),
      filter: 'none',
      transition: project.globalTransition || DEFAULT_TRANSITION_TYPE,
      transitionDuration: project.globalTransitionDuration || DEFAULT_TRANSITION_DURATION,
      sfx:
        prepend || project.slides.length === 0
          ? 'none'
          : project.autoTransitionSfx
            ? getContextualSfxForTransition(project.globalTransition || DEFAULT_TRANSITION_TYPE).id
            : 'none',
      sfxTriggerTime: 0,
    };
    setProject((prev) => ({
      ...prev,
      slides: prepend ? [newSlide, ...prev.slides] : [...prev.slides, newSlide],
    }));
    setHistory((prev) => [{ ...item, base64: '' }, ...prev.slice(0, 29)]);
    setView('editor');
    setActiveSlideIndex(prepend ? 0 : project.slides.length);
    notify(`Inserted "${item.name}" into timeline.`, 'success');
  };

  // Auto-sync contextual transition SFX, kinetic typography, & default recurring character anchor on first load
  const didInitSfxSyncRef = useRef(false);
  useEffect(() => {
    if (didInitSfxSyncRef.current) return;
    didInitSfxSyncRef.current = true;
    if (characters.length === 0) {
      setCharacters(DEFAULT_RECURRING_CHARACTERS);
    }
    const hasCuts = project.slides.length > 1;
    const allCutsSilent = project.slides.slice(1).every((s) => !s.sfx || s.sfx === 'none');
    const missingKinetic = project.slides.some(
      (s) => !s.onScreenTextAnimation || !s.onScreenTextExitAnimation,
    );
    const missingLeadAnchor = !project.primaryCharacterId && characters.length === 0;
    if ((hasCuts && allCutsSilent) || missingKinetic || missingLeadAnchor) {
      setProject((prev) => {
        let nextSlides = prev.slides;
        if (hasCuts && allCutsSilent) {
          nextSlides = assignContextualSfxToSlides(nextSlides, prev);
        }
        if (missingKinetic) {
          nextSlides = assignKineticPresetsToSlides(nextSlides, false);
        }
        if (missingLeadAnchor) {
          nextSlides = nextSlides.map((s) => ({
            ...s,
            characterId: s.characterId || MARA_VANCE_ID,
            characterConsistencyMode: s.characterConsistencyMode || 'primary',
          }));
        }
        return {
          ...prev,
          autoTransitionSfx: hasCuts && allCutsSilent ? true : prev.autoTransitionSfx,
          primaryCharacterId: missingLeadAnchor ? MARA_VANCE_ID : prev.primaryCharacterId,
          characterConsistencyMode: missingLeadAnchor
            ? 'primary'
            : prev.characterConsistencyMode,
          slides: nextSlides,
        };
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAnchorCharacterAllShots = useCallback(
    (characterId: string) => {
      const target = characters.find((c) => c.id === characterId);
      setProject((prev) => ({
        ...prev,
        primaryCharacterId: characterId,
        characterConsistencyMode:
          prev.characterConsistencyMode === 'both' ? 'both' : 'primary',
        slides: prev.slides.map((s) => ({
          ...s,
          characterId,
          characterConsistencyMode:
            prev.characterConsistencyMode === 'both' ? 'both' : 'primary',
        })),
      }));
      notify(
        `Anchored "${target?.name || 'Recurring Lead'}" with ${target?.traits.length || 0} locked visual traits across all ${project.slides.length} shots.`,
        'success',
      );
    },
    [characters, project.slides.length, setProject, notify],
  );

  const handleUpdateSlideTransition = (
    slideIdx: number,
    transition: TransitionType,
    duration: number,
  ) => {
    setProject((prev) => ({
      ...prev,
      slides: prev.slides.map((s, idx) => {
        if (idx !== slideIdx) return s;
        const nextSfx =
          prev.autoTransitionSfx && idx > 0
            ? getContextualSfxForTransition(transition).id
            : s.sfx;
        return {
          ...s,
          transition,
          transitionDuration: duration,
          sfx: nextSfx,
          sfxTriggerTime: 0,
        };
      }),
    }));
  };

  const handleUpdateSlideSfx = (slideIdx: number, sfxId: string) => {
    setProject((prev) => ({
      ...prev,
      slides: prev.slides.map((s, idx) =>
        idx === slideIdx ? { ...s, sfx: sfxId, sfxTriggerTime: 0 } : s,
      ),
    }));
  };

  const handleSyncAllTransitionSfx = () => {
    setProject((prev) => ({
      ...prev,
      autoTransitionSfx: true,
      slides: assignContextualSfxToSlides(prev.slides, prev),
    }));
    notify('Assigned contextual sound effects to match every timeline transition.', 'success');
  };

  const handleApplyTransitionToAll = (transition: TransitionType, duration: number) => {
    const meta = getTransitionMeta(transition);
    const matchedSfx = getContextualSfxForTransition(transition);
    setProject((prev) => ({
      ...prev,
      globalTransition: transition,
      globalTransitionDuration: duration,
      slides: prev.slides.map((s, idx) => ({
        ...s,
        transition,
        transitionDuration: duration,
        sfx: prev.autoTransitionSfx ? (idx === 0 ? 'none' : matchedSfx.id) : s.sfx,
        sfxTriggerTime: 0,
      })),
    }));
    notify(
      `Applied "${meta.label}" (${duration.toFixed(2)}s)${
        project.autoTransitionSfx && matchedSfx.id !== 'none'
          ? ` + "${matchedSfx.label}" SFX`
          : ''
      } across all cuts.`,
      'success',
    );
  };

  const handleAutoFlowTransitions = () => {
    setProject((prev) => {
      const flowedSlides = prev.slides.map((s, idx) => {
        const nextTransition =
          CINEMATIC_TRANSITION_SEQUENCE[idx % CINEMATIC_TRANSITION_SEQUENCE.length];
        return {
          ...s,
          transition: nextTransition,
          transitionDuration: DEFAULT_TRANSITION_DURATION,
          sfx: idx === 0 ? 'none' : getContextualSfxForTransition(nextTransition).id,
          sfxTriggerTime: 0,
        };
      });
      return {
        ...prev,
        globalTransition: 'dissolve',
        globalTransitionDuration: DEFAULT_TRANSITION_DURATION,
        autoTransitionSfx: true,
        slides: flowedSlides,
      };
    });
    notify('Applied smooth cinematic transitions & matched contextual SFX across all timeline slides.', 'success');
  };

  const handlePreviewTransition = (fromIdx: number, toIdx: number) => {
    setIsPlaying(false);
    setActiveSlideIndex(toIdx);
    setTransitionPreviewRequest({
      fromIndex: fromIdx,
      toIndex: toIdx,
      nonce: Date.now(),
    });
  };

  const handlePreviewKinetic = useCallback(() => {
    setIsPlaying(false);
    setKineticPreviewNonce((n) => n + 1);
  }, []);

  const handleApplyKineticToAll = useCallback(
    (entrance: KineticEntranceType, exit: KineticExitType, duration: number) => {
      setProject((prev) => ({
        ...prev,
        slides: prev.slides.map((s) => {
          const slideDur = Math.max(2, s.duration || 6);
          return {
            ...s,
            onScreenTextAnimation: entrance,
            onScreenTextExitAnimation: exit,
            onScreenTextKineticDuration: duration,
            onScreenTextStart: typeof s.onScreenTextStart === 'number' ? s.onScreenTextStart : 0.1,
            onScreenTextEnd:
              typeof s.onScreenTextEnd === 'number'
                ? Math.min(slideDur, s.onScreenTextEnd)
                : Number(Math.max(1.2, slideDur - 0.1).toFixed(2)),
          };
        }),
      }));
      setIsPlaying(false);
      setKineticPreviewNonce((n) => n + 1);
      notify('Applied entrance & exit kinetic typography preset across all timeline slides.', 'success');
    },
    [setProject, notify],
  );

  const handleAutoFlowKinetic = useCallback(() => {
    setProject((prev) => ({
      ...prev,
      slides: assignKineticPresetsToSlides(prev.slides, true),
    }));
    setIsPlaying(false);
    setKineticPreviewNonce((n) => n + 1);
    notify('Assigned curated entrance & exit kinetic typography presets across all slides.', 'success');
  }, [setProject, notify]);

  const loadNewProject = (newProj: VideoProject) => {
    const syncedSlides = assignKineticPresetsToSlides(
      syncSlidesSubtitlesFromVoiceover(newProj.slides, false).map((s, idx) => {
        const transition =
          s.transition && s.transition !== 'fade'
            ? s.transition
            : CINEMATIC_TRANSITION_SEQUENCE[idx % CINEMATIC_TRANSITION_SEQUENCE.length];
        return {
          ...s,
          transition,
          transitionDuration:
            s.transitionDuration && s.transitionDuration !== 0.4
              ? s.transitionDuration
              : DEFAULT_TRANSITION_DURATION,
          sfx:
            s.sfx && s.sfx !== 'none'
              ? s.sfx
              : idx === 0
                ? 'none'
                : getContextualSfxForTransition(transition).id,
          sfxTriggerTime: 0,
        };
      }),
      false,
    );
    setProject({
      ...newProj,
      autoTransitionSfx: true,
      globalTransition:
        newProj.globalTransition && newProj.globalTransition !== 'fade'
          ? newProj.globalTransition
          : DEFAULT_TRANSITION_TYPE,
      globalTransitionDuration:
        newProj.globalTransitionDuration && newProj.globalTransitionDuration !== 0.4
          ? newProj.globalTransitionDuration
          : DEFAULT_TRANSITION_DURATION,
      slides: syncedSlides,
    });
    setActiveSlideIndex(0);
    setView('editor');
    notify(`Loaded "${newProj.title}" (${syncedSlides.length} shots with transitions, SFX & kinetic typography).`, 'success');
  };

  return (
    <div className="min-h-screen bg-[#07090d] text-zinc-100">
      {view === 'welcome' ? (
        <WelcomeScreen
          onGenerate={handleQuickGenerate}
          onOpenStudio={(mode, style, preset) => {
            if (mode === 'agent') {
              setShowAgentHub(true);
              return;
            }
            setPendingStyle(style);
            setPendingPrompt('');
            setPendingStoryboardPreset(preset);
            setStudioMode(mode);
          }}
          onOpenEditor={() => setView('editor')}
          onOpenGoogleFlow={() => setShowGoogleFlowModal(true)}
          onOpenAgentHub={() => setShowAgentHub(true)}
          onStartTour={() => setShowOnboarding(true)}
          hasExistingProject={project.slides.length > 0}
          isGenerating={isQuickGenerating}
          projectTitle={project.title}
          slideCount={project.slides.length}
          aspectRatio={project.aspectRatio}
          vaultCount={history.length}
        />
      ) : (
        <div className="h-screen flex flex-col overflow-hidden bg-[#07090d]">
          {/* Editor Top Navigation Bar */}
          <header className="h-14 px-4 border-b border-white/10 bg-[#0c0f17] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setView('welcome')}
                className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-amber-500 flex items-center justify-center shrink-0 cursor-pointer"
                title="Back to VidCine Hub"
              >
                <span className="material-symbols-outlined text-white text-[18px]">movie_filter</span>
              </button>
              <input
                type="text"
                value={project.title}
                onChange={(e) => updateProject({ title: e.target.value })}
                className="bg-transparent text-sm font-bold text-white focus:outline-none border-b border-transparent focus:border-indigo-500 truncate max-w-[200px] sm:max-w-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto dark-scrollbar">
              <a
                href="https://vidcine.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">language</span>
                <span>VidCine</span>
              </a>
              <PillButton variant="ghost" icon="bolt" onClick={() => setStudioMode('hooks')} className="!px-2.5 !py-1.5">
                Hooks
              </PillButton>
              <PillButton variant="ghost" icon="auto_awesome_motion" onClick={() => setStudioMode('broll')} className="!px-2.5 !py-1.5">
                B-Roll
              </PillButton>
              <PillButton variant="ghost" icon="face_retouching_natural" onClick={() => setStudioMode('characters')} className="!px-2.5 !py-1.5">
                Cast
              </PillButton>
              <PillButton variant="ghost" icon="photo_camera_front" onClick={() => setStudioMode('record')} className="!px-2.5 !py-1.5">
                Cam
              </PillButton>
              <PillButton
                variant="secondary"
                icon="hub"
                onClick={() => setShowAgentHub(true)}
                className="!px-2.5 !py-1.5 !bg-indigo-600/20 hover:!bg-indigo-600/35 !border-indigo-500/40 !text-indigo-200"
              >
                Agents & MCP
              </PillButton>
              <PillButton
                variant="secondary"
                icon="movie_filter"
                onClick={() => setShowGoogleFlowModal(true)}
                className="!px-2.5 !py-1.5 !bg-emerald-600/20 hover:!bg-emerald-600/35 !border-emerald-500/40 !text-emerald-200"
              >
                Google Flow
              </PillButton>
              <PillButton variant="ghost" icon="folder_open" onClick={() => setShowVault(true)} className="!px-2.5 !py-1.5">
                Vault ({history.length})
              </PillButton>
              <PillButton variant="ghost" icon="help_outline" onClick={() => setShowOnboarding(true)} className="!px-2 !py-1.5">
                Tour
              </PillButton>
            </div>
          </header>

          {/* Main Workspace: Sidebar + Stage */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            <SidebarEditor
              project={project}
              activeSlide={activeSlide}
              onUpdateProject={updateProject}
              onUpdateSlide={updateActiveSlide}
              characters={characters}
              onAddCharacterPhoto={() => handleAddCharacterMedia('image')}
              onAddCharacterVideo={() => handleAddCharacterMedia('video')}
              onGenerateCharacter={handleGenerateCharacter}
              onRemoveCharacter={(id) => setCharacters((prev) => prev.filter((c) => c.id !== id))}
              onAnalyzeCharacter={handleAnalyzeCharacter}
              onAnchorCharacterAllShots={handleAnchorCharacterAllShots}
              isAnalyzingChar={isAnalyzingChar}
              isGeneratingChar={isGeneratingChar}
              voices={voices}
              selectedVoiceId={selectedVoiceId}
              onSelectVoice={setSelectedVoiceId}
              onImportVoice={handleImportVoice}
              onRecordVoice={handleRecordVoice}
              onRemoveVoice={(id) => setVoices((prev) => prev.filter((v) => v.id !== id))}
              onAnalyzeVoice={handleAnalyzeVoice}
              isAnalyzingVoice={isAnalyzingVoice}
              isRecordingVoice={isRecordingVoice}
              musicTracks={allMusicTracks}
              selectedMusicId={selectedMusicId}
              onSelectMusic={setSelectedMusicId}
              onUploadMusic={handleUploadMusic}
              onRemoveMusic={(id) => setCustomMusic((prev) => prev.filter((m) => m.id !== id))}
              onGenerateMusic={handleGenerateMusic}
              isGeneratingMusic={isGeneratingMusic}
              musicVolume={musicVolume}
              onMusicVolumeChange={setMusicVolume}
              sfxList={sfxList}
              onUploadSfx={handleUploadSfx}
              onRemoveSfx={(id) => setSfxList((prev) => prev.filter((s) => s.id !== id))}
              globalEffects={globalEffects}
              onUpdateGlobalEffects={setGlobalEffects}
              onOpenTimelapseModal={() => setShowTimelapseModal(true)}
              onAutoGenerateSubtitles={handleAutoGenerateSubtitles}
              onApplyTransitionToAll={handleApplyTransitionToAll}
              onAutoFlowTransitions={handleAutoFlowTransitions}
              onSyncAllTransitionSfx={handleSyncAllTransitionSfx}
              onPreviewKinetic={handlePreviewKinetic}
              onApplyKineticToAll={handleApplyKineticToAll}
              onAutoFlowKinetic={handleAutoFlowKinetic}
            />

            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {project.exportedMasterVideo && (
                <div className="px-4 py-2 bg-emerald-950/50 border-b border-emerald-500/25 flex items-center justify-between gap-2 text-xs text-emerald-200">
                  <div className="flex items-center gap-2 truncate">
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                    <span className="truncate">
                      Master video saved ({new Date(project.exportedMasterVideo.timestamp).toLocaleTimeString()})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowExportModal(true)}
                    className="text-emerald-300 font-semibold hover:underline shrink-0 cursor-pointer"
                  >
                    Open Master
                  </button>
                </div>
              )}

              <CanvasPlayer
                project={project}
                activeSlideIndex={activeSlideIndex}
                onSelectSlide={setActiveSlideIndex}
                isPlaying={isPlaying}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                musicTracks={allMusicTracks}
                selectedMusicId={selectedMusicId}
                musicVolume={musicVolume}
                transitionPreviewRequest={transitionPreviewRequest}
                kineticPreviewNonce={kineticPreviewNonce}
              />

              <AdvancedTimeline
                project={project}
                activeSlideIndex={activeSlideIndex}
                onSelectSlide={setActiveSlideIndex}
                onGoHome={() => {
                  setIsPlaying(false);
                  setView('welcome');
                }}
                onOpenStoryboard={() => setStudioMode('storyboard')}
                onBatchProduce={handleBatchProduceTimeline}
                onExportMaster={() => {
                  setIsPlaying(false);
                  setShowExportModal(true);
                }}
                onRegenerateSlide={handleRegenerateSlide}
                onAddSlide={() => {
                  const nextIdx = project.slides.length;
                  const nextTransition =
                    CINEMATIC_TRANSITION_SEQUENCE[nextIdx % CINEMATIC_TRANSITION_SEQUENCE.length];
                  const kineticPreset = getFlowKineticPresetForIndex(nextIdx);
                  setProject((prev) => ({
                    ...prev,
                    slides: [
                      ...prev.slides,
                      {
                        id: crypto.randomUUID(),
                        title: `Shot ${nextIdx + 1}`,
                        imagePrompt: 'Cinematic establishing angle with natural studio lighting',
                        videoPrompt: 'Cinematic establishing angle with natural studio lighting',
                        duration: 6,
                        voiceover: '',
                        subtitle: '',
                        onScreenText: `SCENE ${String(nextIdx + 1).padStart(2, '0')}`,
                        onScreenTextAnimation: kineticPreset.entrance,
                        onScreenTextExitAnimation: kineticPreset.exit,
                        onScreenTextKineticDuration: kineticPreset.duration,
                        onScreenTextStart: 0.1,
                        onScreenTextEnd: 5.9,
                        characterId: prev.primaryCharacterId,
                        characterConsistencyMode: prev.characterConsistencyMode,
                        filter: 'none',
                        transition: nextTransition,
                        transitionDuration:
                          prev.globalTransitionDuration || DEFAULT_TRANSITION_DURATION,
                        sfx:
                          nextIdx === 0 || !prev.autoTransitionSfx
                            ? 'none'
                            : getContextualSfxForTransition(nextTransition).id,
                        sfxTriggerTime: 0,
                      },
                    ],
                  }));
                  setActiveSlideIndex(nextIdx);
                }}
                onDeleteSlide={(idx) => {
                  if (project.slides.length <= 1) return;
                  setProject((prev) => ({
                    ...prev,
                    slides: prev.slides.filter((_, i) => i !== idx),
                  }));
                  setActiveSlideIndex((cur) => Math.max(0, Math.min(cur, project.slides.length - 2)));
                }}
                onUpdateSlideTransition={handleUpdateSlideTransition}
                onUpdateSlideSfx={handleUpdateSlideSfx}
                onApplyTransitionToAll={handleApplyTransitionToAll}
                onAutoFlowTransitions={handleAutoFlowTransitions}
                onPreviewTransition={handlePreviewTransition}
                regeneratingIdx={regeneratingIdx}
              />
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Studio Overlays */}
      {studioMode === 'storyboard' && (
        <StoryboardStudio
          onClose={() => setStudioMode(null)}
          onImportProject={loadNewProject}
          onOpenAgentHub={() => setShowAgentHub(true)}
          characters={characters}
          onAddCharacterPhoto={() => handleAddCharacterMedia('image')}
          onAddCharacterVideo={() => handleAddCharacterMedia('video')}
          onGenerateCharacter={handleGenerateCharacter}
          onRemoveCharacter={(id) => setCharacters((prev) => prev.filter((c) => c.id !== id))}
          isGeneratingChar={isGeneratingChar}
          musicTracks={allMusicTracks}
          selectedMusicId={selectedMusicId}
          onSelectMusic={setSelectedMusicId}
          onUploadMusic={handleUploadMusic}
          onGenerateMusic={handleGenerateMusic}
          isGeneratingMusic={isGeneratingMusic}
          initialStyle={pendingStyle}
          initialPrompt={pendingPrompt}
          initialCategory={pendingStoryboardPreset?.category}
          initialCategoryPreset={pendingStoryboardPreset?.categoryPreset}
          initialFieldSelection={pendingStoryboardPreset?.fieldSelection}
        />
      )}
      {studioMode === 'hooks' && (
        <HookStudio
          onClose={() => setStudioMode(null)}
          onApplyHook={(item) => insertAssetAsSlide(item, true)}
        />
      )}
      {studioMode === 'characters' && (
        <CharacterStudio
          characters={characters}
          onAddCharacter={(c) => setCharacters((prev) => [...prev, c])}
          onRemoveCharacter={(id) => setCharacters((prev) => prev.filter((c) => c.id !== id))}
          onUpdateCharacter={(id, patch) =>
            setCharacters((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
          }
          onAnchorAllShots={handleAnchorCharacterAllShots}
          onClose={() => setStudioMode(null)}
        />
      )}
      {studioMode === 'voiceover' && (
        <VoiceoverStudio
          voices={voices}
          selectedVoiceId={selectedVoiceId}
          onSelectVoice={setSelectedVoiceId}
          onImportVoice={handleImportVoice}
          onRecordVoice={handleRecordVoice}
          onRemoveVoice={(id) => setVoices((prev) => prev.filter((v) => v.id !== id))}
          onAnalyzeVoice={handleAnalyzeVoice}
          isAnalyzing={isAnalyzingVoice}
          isRecording={isRecordingVoice}
          onApplyNarration={(script) => {
            const generatedSub = generateSubtitleFromVoiceover(script);
            updateActiveSlide({ voiceover: script, subtitle: generatedSub, hideSubtitle: false });
            updateProject({
              subtitleSettings: {
                ...project.subtitleSettings,
                enabled: true,
              },
            });
            setView('editor');
            notify('Applied voiceover script & auto-generated subtitles for active shot.', 'success');
          }}
          onClose={() => setStudioMode(null)}
        />
      )}
      {studioMode === 'stock' && (
        <StockStudio
          onClose={() => setStudioMode(null)}
          onSelectAsset={(item) => insertAssetAsSlide(item)}
        />
      )}
      {studioMode === 'record' && (
        <CameraRecorder
          onClose={() => setStudioMode(null)}
          onCapture={(item) => insertAssetAsSlide(item)}
        />
      )}
      {studioMode === 'upload' && (
        <UploadStudio
          onClose={() => setStudioMode(null)}
          onCapture={(item) => setHistory((prev) => [{ ...item, base64: '' }, ...prev.slice(0, 29)])}
          onProjectReady={loadNewProject}
        />
      )}
      {studioMode === 'broll' && (
        <ViralBrollStudio
          onClose={() => setStudioMode(null)}
          projectPrompt={project.title}
          sequence={project.slides.map((s, i) => ({
            instanceId: s.id,
            trackId: 1,
            type: 'video',
            startTime: i * 6,
            duration: s.duration,
            trimStart: 0,
            trimEnd: s.duration,
            name: s.title,
            mimeType: 'video/webm',
            base64: '',
            prompt: s.videoPrompt || s.imagePrompt || s.title,
          }))}
          onApplyBroll={(item) => insertAssetAsSlide(item)}
        />
      )}
      {studioMode === 'replicate' && (
        <ReplicateStudio onClose={() => setStudioMode(null)} onProjectReady={loadNewProject} />
      )}

      {/* Modals & Overlays */}
      <BatchProductionModal
        isOpen={batchOpen}
        progress={batchProgress}
        currentStep={batchStep}
        totalSlides={project.slides.length}
        completedSlides={batchCompleted}
        results={batchResults}
        isComplete={batchComplete}
        onCancel={() => {
          batchAbortRef.current = true;
        }}
        onFinish={() => setBatchOpen(false)}
      />

      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        project={project}
        onToggleUpscale4K={(export4KUpscale) => updateProject({ export4KUpscale })}
        onMasterSaved={(master) => {
          updateProject({
            exportedMasterVideo: {
              base64: '',
              mediaId: master.mediaId,
              mimeType: master.mimeType,
              timestamp: master.timestamp,
              fingerprint: master.fingerprint,
            },
          });
          notify('Master video stitched & saved to library.', 'success');
        }}
      />

      <TimelapseModal
        isOpen={showTimelapseModal}
        onClose={() => setShowTimelapseModal(false)}
        enabled={Boolean(activeSlide?.timelapseEnabled)}
        type={(activeSlide?.timelapseType as TimelapseType) || 'day'}
        text={activeSlide?.timelapseText || 'Day 1'}
        onSave={(enabled, type, text) =>
          updateActiveSlide({ timelapseEnabled: enabled, timelapseType: type, timelapseText: text })
        }
      />

      <GoogleFlowModal
        isOpen={showGoogleFlowModal}
        onClose={() => setShowGoogleFlowModal(false)}
        scenes={project.slides.map(
          (s): ScriptScene => ({
            id: s.id,
            title: s.title,
            prompt: s.videoPrompt || s.imagePrompt || s.title,
            voiceover: s.voiceover,
            onScreenText: s.onScreenText,
            duration: s.duration,
            visualStyle: project.stylePreset,
            status: 'idle',
          }),
        )}
        initialIndex={activeSlideIndex}
        aspectRatio={project.aspectRatio}
        stylePreset={project.stylePreset}
        characters={characters}
        onAttachMedia={(sceneId, media) => {
          const dataUrl = `data:${media.mimeType};base64,${media.base64}`;
          setProject((prev) => ({
            ...prev,
            slides: prev.slides.map((s) =>
              s.id === sceneId
                ? {
                    ...s,
                    mediaId: media.mediaId,
                    imageSrc: dataUrl,
                  }
                : s,
            ),
          }));
          setHistory((prev) => [
            {
              id: crypto.randomUUID(),
              name: media.name,
              mediaId: media.mediaId,
              base64: '',
              mimeType: media.mimeType,
              type: media.type,
              prompt: activeSlide?.videoPrompt || activeSlide?.imagePrompt || project.title,
              mode: 'google_flow',
              duration: activeSlide?.duration || 6,
              timestamp: Date.now(),
            },
            ...prev.slice(0, 29),
          ]);
          notify(`Imported Google Flow clip "${media.name}" into timeline.`, 'success');
        }}
      />

      <AgentConnectorsHub
        isOpen={showAgentHub}
        onClose={() => setShowAgentHub(false)}
        project={project}
        onLoadProject={(nextProj) => {
          loadNewProject(nextProj);
        }}
        liveConnected={mcpBridgeConnected}
      />

      <OnboardingOverlay isOpen={showOnboarding} onClose={() => setShowOnboarding(false)} />

      {showVault && (
        <div className="fixed inset-0 z-[140] bg-black/75 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md h-full bg-[#0d1018] border-l border-white/15 p-5 flex flex-col gap-4 overflow-y-auto dark-scrollbar">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Studio Media Vault</h3>
              <button type="button" onClick={() => setShowVault(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <HistoryPanel
              items={history}
              onSelect={(item) => {
                insertAssetAsSlide(item);
                setShowVault(false);
              }}
              onRemove={(id) => setHistory((prev) => prev.filter((i) => i.id !== id))}
            />
          </div>
        </div>
      )}

      {toast && <NotificationToast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
